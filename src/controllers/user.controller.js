const { Op, literal } = require('sequelize');
const { sequelize, User, Follow, Collection, Activity } = require('../models');
const ApiError = require('../utils/ApiError');
const { parseId } = require('../utils/helpers');
const { getPaging, sendPage } = require('../utils/pagination');
const storage = require('../services/storage.service');
const { findRecipeCards, recordActivity } = require('../services/recipe.service');
const { recipeCountColumn, coverImageColumn } = require('./collection.controller');
const { findActivities } = require('./feed.controller');

const profileStats = [
  [literal(`(SELECT COUNT(*)::int FROM recipes r WHERE r.user_id = "User".id AND r.status = 'published')`), 'recipeCount'],
  [literal(`(SELECT COUNT(*)::int FROM follows f WHERE f.following_id = "User".id)`), 'followerCount'],
  [literal(`(SELECT COUNT(*)::int FROM follows f WHERE f.follower_id = "User".id)`), 'followingCount'],
  [literal(`(SELECT COUNT(*)::int FROM favorites f WHERE f.user_id = "User".id)`), 'favoriteCount'],
];

async function findVisibleUser(id) {
  const user = await User.findByPk(id);
  if (!user || user.status === 'banned') throw ApiError.notFound('User not found');
  return user;
}

async function getMyProfile(req, res) {
  const user = await User.findByPk(req.user.id, { attributes: { include: profileStats } });
  res.json({ success: true, data: user });
}

async function updateMyProfile(req, res) {
  if (!Object.keys(req.body).length) throw ApiError.badRequest('No fields to update');
  const user = await User.findByPk(req.user.id);
  await user.update(req.body);
  res.json({ success: true, data: user });
}

async function changePassword(req, res) {
  const user = await User.findByPk(req.user.id);
  if (!(await user.checkPassword(req.body.currentPassword))) throw ApiError.badRequest('Current password is incorrect');
  await user.update({ password: req.body.newPassword });
  res.json({ success: true, message: 'Password updated' });
}

async function uploadAvatar(req, res) {
  if (!req.file) throw ApiError.badRequest('Attach an image in the "avatar" field');
  const user = await User.findByPk(req.user.id);
  const oldKey = user.avatarKey;

  const { url, key } = await storage.uploadImage(req.file, 'avatars');
  await user.update({ avatarUrl: url, avatarKey: key });
  await storage.deleteImage(oldKey);

  res.json({ success: true, data: user });
}

async function searchUsers(req, res) {
  const { search, ...paging } = req.validQuery;
  const where = { status: 'active' };
  if (search) where[Op.or] = [{ username: { [Op.iLike]: `%${search}%` } }, { fullName: { [Op.iLike]: `%${search}%` } }];

  const result = await User.findAndCountAll({
    where,
    attributes: [...User.PUBLIC_FIELDS, 'bio', ...profileStats],
    order: [[literal('"followerCount"'), 'DESC'], ['username', 'ASC']],
    ...getPaging(paging),
  });
  sendPage(res, result, paging);
}

async function getUserProfile(req, res) {
  const id = parseId(req.params.id);
  const viewerId = Number(req.user?.id) || 0;

  const user = await User.findOne({
    where: { id, status: { [Op.ne]: 'banned' } },
    attributes: [
      ...User.PUBLIC_FIELDS, 'bio', 'location', 'role', 'createdAt', ...profileStats,
      [literal(`EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ${viewerId} AND f.following_id = "User".id)`), 'isFollowing'],
      [literal(`EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = "User".id AND f.following_id = ${viewerId})`), 'followsYou'],
    ],
  });
  if (!user) throw ApiError.notFound('User not found');
  res.json({ success: true, data: user });
}

async function getUserRecipes(req, res) {
  const id = parseId(req.params.id);
  await findVisibleUser(id);
  const canSeeRemoved = req.user && (req.user.id === id || req.user.role === 'admin');

  const result = await findRecipeCards({
    where: { userId: id },
    includeHidden: canSeeRemoved,
    ...getPaging(req.validQuery),
    viewerId: req.user?.id,
  });
  sendPage(res, result, req.validQuery);
}

async function getUserFavorites(req, res) {
  const id = parseId(req.params.id);
  await findVisibleUser(id);
  const result = await findRecipeCards({
    where: { id: { [Op.in]: literal(`(SELECT recipe_id FROM favorites WHERE user_id = ${id})`) } },
    order: [[literal(`(SELECT created_at FROM favorites f WHERE f.recipe_id = "Recipe".id AND f.user_id = ${id})`), 'DESC']],
    ...getPaging(req.validQuery),
    viewerId: req.user?.id,
  });
  sendPage(res, result, req.validQuery);
}

async function getUserCollections(req, res) {
  const id = parseId(req.params.id);
  await findVisibleUser(id);
  const isOwner = req.user?.id === id;

  const collections = await Collection.findAll({
    where: { userId: id, ...(isOwner ? {} : { isPublic: true }) },
    attributes: {
      include: [recipeCountColumn, coverImageColumn],
    },
    order: [['createdAt', 'DESC']],
  });
  res.json({ success: true, data: collections });
}

const listFollows = (direction) => async (req, res) => {
  const id = parseId(req.params.id);
  await findVisibleUser(id);
  const paging = req.validQuery;

  const [filterKey, userAlias] = direction === 'followers' ? ['followingId', 'follower'] : ['followerId', 'followed'];
  const { rows, count } = await Follow.findAndCountAll({
    where: { [filterKey]: id },
    include: [{ model: User, as: userAlias, where: { status: 'active' }, attributes: [...User.PUBLIC_FIELDS, 'bio'] }],
    order: [['createdAt', 'DESC']],
    ...getPaging(paging),
  });

  const users = rows.map((follow) => ({ ...follow[userAlias].toJSON(), followedAt: follow.createdAt }));
  sendPage(res, { rows: users, count }, paging);
};

async function followUser(req, res) {
  const id = parseId(req.params.id);
  if (id === req.user.id) throw ApiError.badRequest('You cannot follow yourself');
  const target = await User.findByPk(id);
  if (!target || target.status !== 'active') throw ApiError.notFound('User not found');

  await sequelize.transaction(async (transaction) => {
    const [, created] = await Follow.findOrCreate({ where: { followerId: req.user.id, followingId: id }, transaction });
    if (!created) throw ApiError.conflict('You already follow this user');
    await recordActivity({ userId: req.user.id, type: 'user_followed', targetUserId: id }, transaction);
  });
  res.status(201).json({ success: true, message: `You are now following ${target.username}` });
}

async function unfollowUser(req, res) {
  const id = parseId(req.params.id);
  const deleted = await Follow.destroy({ where: { followerId: req.user.id, followingId: id } });
  if (!deleted) throw ApiError.notFound('You are not following this user');
  await Activity.destroy({ where: { userId: req.user.id, type: 'user_followed', targetUserId: id } });
  res.json({ success: true, message: 'Unfollowed' });
}

async function getUserActivity(req, res) {
  const id = parseId(req.params.id);
  await findVisibleUser(id);
  const result = await findActivities({ userId: id }, req.validQuery);
  sendPage(res, result, req.validQuery);
}

module.exports = {
  getMyProfile, updateMyProfile, changePassword, uploadAvatar, searchUsers, getUserProfile,
  getUserRecipes, getUserFavorites, getUserCollections,
  getFollowers: listFollows('followers'), getFollowing: listFollows('following'),
  followUser, unfollowUser, getUserActivity,
};
