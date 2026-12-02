const { Op, literal } = require('sequelize');
const { sequelize, User, Recipe, Review, Collection } = require('../models');
const ApiError = require('../utils/ApiError');
const { parseId } = require('../utils/helpers');
const { getPaging, sendPage } = require('../utils/pagination');
const storage = require('../services/storage.service');
const { findRecipeCards } = require('../services/recipe.service');

async function getStats(req, res) {
  const lastWeek = { createdAt: { [Op.gte]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } };
  const [totalUsers, pendingUsers, bannedUsers, publishedRecipes, removedRecipes, totalReviews, totalCollections, newUsers7d, newRecipes7d] =
    await Promise.all([
      User.count(),
      User.count({ where: { status: 'pending' } }),
      User.count({ where: { status: 'banned' } }),
      Recipe.count({ where: { status: 'published' } }),
      Recipe.count({ where: { status: 'removed' } }),
      Review.count(),
      Collection.count(),
      User.count({ where: lastWeek }),
      Recipe.count({ where: lastWeek }),
    ]);

  res.json({
    success: true,
    data: {
      totalUsers, pendingUsers, bannedUsers, publishedRecipes, removedRecipes,
      totalReviews, totalCollections, newUsers7d, newRecipes7d, storageDriver: storage.driver,
    },
  });
}

async function listUsers(req, res) {
  const { search, status, role, ...paging } = req.validQuery;
  const where = {};
  if (status) where.status = status;
  if (role) where.role = role;
  if (search) {
    where[Op.or] = ['username', 'email', 'fullName'].map((field) => ({ [field]: { [Op.iLike]: `%${search}%` } }));
  }

  const result = await User.findAndCountAll({
    where,
    attributes: {
      include: [
        [literal(`(SELECT COUNT(*)::int FROM recipes r WHERE r.user_id = "User".id)`), 'recipeCount'],
        [literal(`(SELECT COUNT(*)::int FROM reviews rv WHERE rv.user_id = "User".id)`), 'reviewCount'],
      ],
    },
    order: [[literal(`"User".status = 'pending'`), 'DESC'], ['createdAt', 'DESC']],
    ...getPaging(paging),
  });
  sendPage(res, result, paging);
}

async function findOtherUser(req) {
  const id = parseId(req.params.id);
  if (id === req.user.id) throw ApiError.badRequest('You cannot change your own account from the admin panel');
  const user = await User.findByPk(id);
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

async function setUserStatus(req, res) {
  const user = await findOtherUser(req);
  const { status, reason } = req.body;
  await user.update({ status, statusReason: status === 'active' ? null : reason || null });
  res.json({ success: true, data: user });
}

const statusShortcut = (status) => async (req, res) => {
  const user = await findOtherUser(req);
  await user.update({ status, statusReason: status === 'banned' ? req.body?.reason || null : null });
  res.json({ success: true, data: user });
};

async function setUserRole(req, res) {
  const user = await findOtherUser(req);
  await user.update({ role: req.body.role });
  res.json({ success: true, data: user });
}

async function deleteUser(req, res) {
  const user = await findOtherUser(req);
  const recipes = await Recipe.findAll({ where: { userId: user.id }, attributes: ['imageKey'] });
  const imageKeys = [user.avatarKey, ...recipes.map((r) => r.imageKey)];

  await user.destroy();
  await sequelize.query(`
    UPDATE recipes r SET
      avg_rating     = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews WHERE recipe_id = r.id), 0),
      rating_count   = (SELECT COUNT(*) FROM reviews WHERE recipe_id = r.id),
      favorite_count = (SELECT COUNT(*) FROM favorites WHERE recipe_id = r.id)`);
  await Promise.all(imageKeys.map((key) => storage.deleteImage(key)));

  res.json({ success: true, message: 'User and their content deleted' });
}

async function listRecipes(req, res) {
  const { search, status, ...paging } = req.validQuery;
  const where = {};
  if (status) where.status = status;
  if (search) {
    const pattern = sequelize.escape(`%${search}%`);
    where[Op.or] = [
      { title: { [Op.iLike]: `%${search}%` } },
      { userId: { [Op.in]: literal(`(SELECT id FROM users WHERE username ILIKE ${pattern})`) } },
    ];
  }
  const result = await findRecipeCards({ where, includeHidden: true, ...getPaging(paging) });
  sendPage(res, result, paging);
}

async function setRecipeStatus(req, res) {
  const recipe = await Recipe.findByPk(parseId(req.params.id));
  if (!recipe) throw ApiError.notFound('Recipe not found');
  const { status, reason } = req.body;
  await recipe.update({ status, statusReason: status === 'removed' ? reason || 'Removed by a moderator' : null });
  res.json({ success: true, data: recipe });
}

async function deleteRecipe(req, res) {
  const recipe = await Recipe.findByPk(parseId(req.params.id));
  if (!recipe) throw ApiError.notFound('Recipe not found');
  await recipe.destroy();
  await storage.deleteImage(recipe.imageKey);
  res.json({ success: true, message: 'Recipe permanently deleted' });
}

async function listReviews(req, res) {
  const result = await Review.findAndCountAll({
    include: [
      { model: User, as: 'user', attributes: User.PUBLIC_FIELDS },
      { model: Recipe, as: 'recipe', attributes: ['id', 'title'] },
    ],
    order: [['createdAt', 'DESC']],
    ...getPaging(req.validQuery),
  });
  sendPage(res, result, req.validQuery);
}

module.exports = {
  getStats, listUsers, setUserStatus, setUserRole, deleteUser,
  approveUser: statusShortcut('active'), banUser: statusShortcut('banned'), unbanUser: statusShortcut('active'),
  listRecipes, setRecipeStatus, deleteRecipe, listReviews,
};
