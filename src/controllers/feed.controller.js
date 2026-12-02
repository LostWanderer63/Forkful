const { Op, literal } = require('sequelize');
const { Activity, User, Recipe, Review } = require('../models');
const { getPaging, sendPage } = require('../utils/pagination');

function findActivities(where, paging) {
  return Activity.findAndCountAll({
    where: {
      ...where,
      [Op.or]: [{ recipeId: null }, { '$recipe.status$': 'published' }],
    },
    attributes: ['id', 'type', 'createdAt'],
    include: [
      { model: User, as: 'actor', attributes: User.PUBLIC_FIELDS, where: { status: 'active' } },
      { model: User, as: 'targetUser', attributes: User.PUBLIC_FIELDS },
      {
        model: Recipe,
        as: 'recipe',
        attributes: ['id', 'title', 'imageUrl', 'description', 'totalTimeMinutes', 'difficulty', 'avgRating', 'ratingCount', 'status'],
      },
      { model: Review, as: 'review', attributes: ['id', 'rating', 'comment'] },
    ],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    ...getPaging(paging),
  });
}

async function getFeed(req, res) {
  const result = await findActivities(
    { userId: { [Op.in]: literal(`(SELECT following_id FROM follows WHERE follower_id = ${req.user.id})`) } },
    req.validQuery
  );
  sendPage(res, result, req.validQuery);
}

module.exports = { getFeed, findActivities };
