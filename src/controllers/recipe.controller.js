const { Op, literal } = require('sequelize');
const { sequelize, Recipe, Ingredient, Category, Favorite, Review } = require('../models');
const ApiError = require('../utils/ApiError');
const { parseId } = require('../utils/helpers');
const { getPaging, sendPage } = require('../utils/pagination');
const storage = require('../services/storage.service');
const {
  recipeCardInclude, findRecipeCards, findVisibleRecipe, ensureOwnerOrAdmin, recordActivity,
} = require('../services/recipe.service');

const SORT_ORDERS = {
  newest: [['createdAt', 'DESC']],
  oldest: [['createdAt', 'ASC']],
  rating: [['avgRating', 'DESC'], ['ratingCount', 'DESC']],
  popular: [['favoriteCount', 'DESC'], ['ratingCount', 'DESC']],
  quickest: [['totalTimeMinutes', 'ASC'], ['createdAt', 'DESC']],
};

async function listRecipes(req, res) {
  const f = req.validQuery;
  const conditions = [];
  const escapeLike = (value) => sequelize.escape(`%${value}%`);

  if (f.q) {
    conditions.push({
      [Op.or]: [
        { title: { [Op.iLike]: `%${f.q}%` } },
        { description: { [Op.iLike]: `%${f.q}%` } },
        { cuisine: { [Op.iLike]: `%${f.q}%` } },
        literal(`EXISTS (SELECT 1 FROM ingredients i WHERE i.recipe_id = "Recipe".id AND i.name ILIKE ${escapeLike(f.q)})`),
      ],
    });
  }
  for (const name of f.ingredients || []) {
    conditions.push(literal(`EXISTS (SELECT 1 FROM ingredients i WHERE i.recipe_id = "Recipe".id AND i.name ILIKE ${escapeLike(name)})`));
  }
  if (f.category?.length) {
    const slugs = f.category.map((s) => sequelize.escape(s)).join(',');
    conditions.push({
      id: { [Op.in]: literal(`(SELECT rc.recipe_id FROM recipe_categories rc JOIN categories c ON c.id = rc.category_id WHERE c.slug IN (${slugs}))`) },
    });
  }
  if (f.diet?.length) conditions.push({ dietaryTags: { [Op.contains]: f.diet } });
  if (f.difficulty?.length) conditions.push({ difficulty: { [Op.in]: f.difficulty } });
  if (f.maxPrepTime !== undefined) conditions.push({ prepTimeMinutes: { [Op.lte]: f.maxPrepTime } });
  if (f.maxTotalTime !== undefined) conditions.push({ totalTimeMinutes: { [Op.lte]: f.maxTotalTime } });
  if (f.minRating !== undefined) conditions.push({ avgRating: { [Op.gte]: f.minRating } });
  if (f.cuisine) conditions.push({ cuisine: { [Op.iLike]: f.cuisine } });
  if (f.author) conditions.push({ userId: f.author });

  const result = await findRecipeCards({
    where: { [Op.and]: conditions },
    order: SORT_ORDERS[f.sort],
    ...getPaging(f),
    viewerId: req.user?.id,
  });
  sendPage(res, result, f);
}

async function getRecipeDetails(id, viewerId) {
  const recipe = await Recipe.findByPk(id, {
    include: [...recipeCardInclude, { model: Ingredient, as: 'ingredients', attributes: ['id', 'name', 'quantity', 'unit'] }],
    order: [[{ model: Ingredient, as: 'ingredients' }, 'position', 'ASC']],
  });
  const [favorite, myReview] = viewerId
    ? await Promise.all([
      Favorite.findOne({ where: { userId: viewerId, recipeId: id } }),
      Review.findOne({ where: { userId: viewerId, recipeId: id }, attributes: ['id', 'rating', 'comment'] }),
    ])
    : [null, null];

  return { ...recipe.toJSON(), isFavorited: Boolean(favorite), myReview };
}

async function saveIngredients(recipeId, ingredients, transaction) {
  await Ingredient.destroy({ where: { recipeId }, transaction });
  await Ingredient.bulkCreate(
    ingredients.map((item, index) => ({ ...item, recipeId, position: index })),
    { transaction }
  );
}

async function saveCategories(recipe, categoryIds, transaction) {
  const uniqueIds = [...new Set(categoryIds)];
  const found = await Category.count({ where: { id: uniqueIds }, transaction });
  if (found !== uniqueIds.length) throw ApiError.badRequest('One or more categoryIds do not exist');
  await recipe.setCategories(uniqueIds, { transaction });
}

async function getRecipe(req, res) {
  const recipe = await findVisibleRecipe(parseId(req.params.id), req.user);
  res.json({ success: true, data: await getRecipeDetails(recipe.id, req.user?.id) });
}

async function createRecipe(req, res) {
  const { ingredients, categoryIds, ...fields } = req.body;
  const image = req.file ? await storage.uploadImage(req.file, 'recipes') : null;

  try {
    const recipe = await sequelize.transaction(async (transaction) => {
      const created = await Recipe.create(
        { ...fields, userId: req.user.id, imageUrl: image?.url, imageKey: image?.key },
        { transaction }
      );
      await saveIngredients(created.id, ingredients, transaction);
      await saveCategories(created, categoryIds, transaction);
      await recordActivity({ userId: req.user.id, type: 'recipe_created', recipeId: created.id }, transaction);
      return created;
    });
    res.status(201).json({ success: true, data: await getRecipeDetails(recipe.id, req.user.id) });
  } catch (err) {
    await storage.deleteImage(image?.key);
    throw err;
  }
}

async function updateRecipe(req, res) {
  const recipe = await findVisibleRecipe(parseId(req.params.id), req.user);
  ensureOwnerOrAdmin(recipe, req.user);

  const { ingredients, categoryIds, removeImage, ...fields } = req.body;
  const oldImageKey = recipe.imageKey;
  const newImage = req.file ? await storage.uploadImage(req.file, 'recipes') : null;
  if (newImage) Object.assign(fields, { imageUrl: newImage.url, imageKey: newImage.key });
  else if (removeImage) Object.assign(fields, { imageUrl: null, imageKey: null });

  try {
    await sequelize.transaction(async (transaction) => {
      await recipe.update(fields, { transaction });
      if (ingredients) await saveIngredients(recipe.id, ingredients, transaction);
      if (categoryIds) await saveCategories(recipe, categoryIds, transaction);
    });
  } catch (err) {
    await storage.deleteImage(newImage?.key);
    throw err;
  }

  if (newImage || removeImage) await storage.deleteImage(oldImageKey);
  res.json({ success: true, data: await getRecipeDetails(recipe.id, req.user.id) });
}

async function deleteRecipe(req, res) {
  const recipe = await findVisibleRecipe(parseId(req.params.id), req.user);
  ensureOwnerOrAdmin(recipe, req.user);
  await recipe.destroy();
  await storage.deleteImage(recipe.imageKey);
  res.json({ success: true, message: 'Recipe deleted' });
}

async function uploadRecipeImage(req, res) {
  const recipe = await findVisibleRecipe(parseId(req.params.id), req.user);
  ensureOwnerOrAdmin(recipe, req.user);
  if (!req.file) throw ApiError.badRequest('Attach an image in the "image" field');

  const oldKey = recipe.imageKey;
  const { url, key } = await storage.uploadImage(req.file, 'recipes');
  await recipe.update({ imageUrl: url, imageKey: key });
  await storage.deleteImage(oldKey);
  res.json({ success: true, data: { imageUrl: url } });
}

async function deleteRecipeImage(req, res) {
  const recipe = await findVisibleRecipe(parseId(req.params.id), req.user);
  ensureOwnerOrAdmin(recipe, req.user);
  const oldKey = recipe.imageKey;
  await recipe.update({ imageUrl: null, imageKey: null });
  await storage.deleteImage(oldKey);
  res.json({ success: true, message: 'Image removed' });
}

module.exports = {
  listRecipes, getRecipe, createRecipe, updateRecipe, deleteRecipe, uploadRecipeImage, deleteRecipeImage,
};
