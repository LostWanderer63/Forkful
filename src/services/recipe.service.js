const { Op, literal } = require('sequelize');
const { sequelize, User, Category, Recipe, Review, Activity } = require('../models');
const ApiError = require('../utils/ApiError');

const recipeCardInclude = [
  { model: User, as: 'author', attributes: User.PUBLIC_FIELDS },
  { model: Category, as: 'categories', attributes: ['id', 'name', 'slug'], through: { attributes: [] } },
];

const recipeCardAttributes = { exclude: ['instructions', 'imageKey'] };

const visibleRecipeWhere = () => ({
  status: 'published',
  userId: { [Op.notIn]: literal(`(SELECT id FROM users WHERE status = 'banned')`) },
});

async function findVisibleRecipe(id, viewer) {
  const recipe = await Recipe.findByPk(id, {
    include: [{ model: User, as: 'author', attributes: ['id', 'status'] }],
  });
  if (!recipe) throw ApiError.notFound('Recipe not found');

  const isHidden = recipe.status !== 'published' || recipe.author.status === 'banned';
  const canSeeHidden = viewer && (viewer.id === recipe.userId || viewer.role === 'admin');
  if (isHidden && !canSeeHidden) throw ApiError.notFound('Recipe not found');

  return recipe;
}

function ensureOwnerOrAdmin(resource, user) {
  if (resource.userId !== user.id && user.role !== 'admin') {
    throw ApiError.forbidden('You can only modify your own content');
  }
}

async function updateRecipeRating(recipeId, transaction) {
  const stats = await Review.findOne({
    where: { recipeId },
    attributes: [
      [sequelize.fn('AVG', sequelize.col('rating')), 'average'],
      [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
    ],
    raw: true,
    transaction,
  });
  await Recipe.update(
    { avgRating: Number(Number(stats.average || 0).toFixed(2)), ratingCount: Number(stats.count) },
    { where: { id: recipeId }, transaction, hooks: false }
  );
}

function recordActivity({ userId, type, recipeId, reviewId, targetUserId }, transaction) {
  return Activity.create({ userId, type, recipeId, reviewId, targetUserId }, { transaction });
}

function findRecipeCards({ where = {}, order = [['createdAt', 'DESC']], limit, offset, includeHidden = false, viewerId }) {
  const attributes = { ...recipeCardAttributes };
  if (viewerId) {
    attributes.include = [[
      literal(`EXISTS (SELECT 1 FROM favorites f WHERE f.recipe_id = "Recipe"."id" AND f.user_id = ${Number(viewerId)})`),
      'isFavorited',
    ]];
  }

  return Recipe.findAndCountAll({
    where: includeHidden ? where : { [Op.and]: [visibleRecipeWhere(), where] },
    attributes,
    include: recipeCardInclude,
    order,
    limit,
    offset,
    distinct: true,
  });
}

module.exports = {
  recipeCardInclude, recipeCardAttributes, visibleRecipeWhere, findRecipeCards,
  findVisibleRecipe, ensureOwnerOrAdmin, updateRecipeRating, recordActivity,
};
