const { sequelize, Review, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { parseId } = require('../utils/helpers');
const { getPaging } = require('../utils/pagination');
const { findVisibleRecipe, ensureOwnerOrAdmin, updateRecipeRating, recordActivity } = require('../services/recipe.service');

const includeReviewer = [{ model: User, as: 'user', attributes: User.PUBLIC_FIELDS }];

async function listReviews(req, res) {
  const recipe = await findVisibleRecipe(parseId(req.params.id), req.user);
  const paging = req.validQuery;

  const [result, breakdown] = await Promise.all([
    Review.findAndCountAll({
      where: { recipeId: recipe.id },
      include: includeReviewer,
      order: [['createdAt', 'DESC']],
      ...getPaging(paging),
    }),
    Review.findAll({
      where: { recipeId: recipe.id },
      attributes: ['rating', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
      group: ['rating'],
      raw: true,
    }),
  ]);

  res.json({
    success: true,
    data: result.rows,
    summary: {
      avgRating: recipe.avgRating,
      ratingCount: recipe.ratingCount,
      distribution: Object.fromEntries(breakdown.map((row) => [row.rating, Number(row.count)])),
    },
    pagination: { ...paging, total: result.count, totalPages: Math.max(1, Math.ceil(result.count / paging.limit)) },
  });
}

async function createReview(req, res) {
  const recipe = await findVisibleRecipe(parseId(req.params.id), req.user);
  if (recipe.status !== 'published') throw ApiError.badRequest('This recipe is not accepting reviews');
  if (recipe.userId === req.user.id) throw ApiError.badRequest('You cannot review your own recipe');

  const existing = await Review.findOne({ where: { recipeId: recipe.id, userId: req.user.id } });
  if (existing) throw ApiError.conflict('You already reviewed this recipe — edit your review instead');

  const review = await sequelize.transaction(async (transaction) => {
    const created = await Review.create({ ...req.body, recipeId: recipe.id, userId: req.user.id }, { transaction });
    await updateRecipeRating(recipe.id, transaction);
    await recordActivity({ userId: req.user.id, type: 'review_created', recipeId: recipe.id, reviewId: created.id }, transaction);
    return created;
  });

  await review.reload({ include: includeReviewer });
  res.status(201).json({ success: true, data: review });
}

async function findEditableReview(req) {
  const review = await Review.findByPk(parseId(req.params.id));
  if (!review) throw ApiError.notFound('Review not found');
  ensureOwnerOrAdmin(review, req.user);
  return review;
}

async function updateReview(req, res) {
  const review = await findEditableReview(req);
  if (!Object.keys(req.body).length) throw ApiError.badRequest('No fields to update');

  await sequelize.transaction(async (transaction) => {
    await review.update(req.body, { transaction });
    await updateRecipeRating(review.recipeId, transaction);
  });
  await review.reload({ include: includeReviewer });
  res.json({ success: true, data: review });
}

async function deleteReview(req, res) {
  const review = await findEditableReview(req);
  await sequelize.transaction(async (transaction) => {
    await review.destroy({ transaction });
    await updateRecipeRating(review.recipeId, transaction);
  });
  res.json({ success: true, message: 'Review deleted' });
}

module.exports = { listReviews, createReview, updateReview, deleteReview };
