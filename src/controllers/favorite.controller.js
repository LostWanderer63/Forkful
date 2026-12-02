const { Op, literal } = require('sequelize');
const { sequelize, Favorite, Recipe, Activity } = require('../models');
const ApiError = require('../utils/ApiError');
const { parseId } = require('../utils/helpers');
const { getPaging, sendPage } = require('../utils/pagination');
const { findRecipeCards, findVisibleRecipe, recordActivity } = require('../services/recipe.service');

async function listFavorites(req, res) {
  const userId = req.user.id;
  const result = await findRecipeCards({
    where: { id: { [Op.in]: literal(`(SELECT recipe_id FROM favorites WHERE user_id = ${userId})`) } },
    order: [[literal(`(SELECT created_at FROM favorites f WHERE f.recipe_id = "Recipe".id AND f.user_id = ${userId})`), 'DESC']],
    ...getPaging(req.validQuery),
    viewerId: userId,
  });
  sendPage(res, result, req.validQuery);
}

async function addFavorite(req, res) {
  const recipe = await findVisibleRecipe(parseId(req.params.recipeId, 'recipeId'), req.user);
  if (recipe.status !== 'published') throw ApiError.badRequest('This recipe cannot be saved');

  await sequelize.transaction(async (transaction) => {
    const [, created] = await Favorite.findOrCreate({ where: { userId: req.user.id, recipeId: recipe.id }, transaction });
    if (!created) throw ApiError.conflict('Recipe is already in your favorites');
    await recipe.increment('favoriteCount', { transaction });
    await recordActivity({ userId: req.user.id, type: 'recipe_favorited', recipeId: recipe.id }, transaction);
  });
  res.status(201).json({ success: true, message: 'Added to favorites' });
}

async function removeFavorite(req, res) {
  const recipeId = parseId(req.params.recipeId, 'recipeId');
  await sequelize.transaction(async (transaction) => {
    const deleted = await Favorite.destroy({ where: { userId: req.user.id, recipeId }, transaction });
    if (!deleted) throw ApiError.notFound('Recipe is not in your favorites');
    await Recipe.decrement('favoriteCount', { where: { id: recipeId }, transaction });
    await Activity.destroy({ where: { userId: req.user.id, type: 'recipe_favorited', recipeId }, transaction });
  });
  res.json({ success: true, message: 'Removed from favorites' });
}

module.exports = { listFavorites, addFavorite, removeFavorite };
