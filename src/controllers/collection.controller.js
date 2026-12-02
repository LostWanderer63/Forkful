const { Op, literal } = require('sequelize');
const { Collection, CollectionRecipe, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { parseId } = require('../utils/helpers');
const { findRecipeCards, findVisibleRecipe } = require('../services/recipe.service');

const recipeCountColumn = [
  literal(`(SELECT COUNT(*)::int FROM collection_recipes cr WHERE cr.collection_id = "Collection".id)`),
  'recipeCount',
];

const coverImageColumn = [
  literal(`(SELECT r.image_url FROM collection_recipes cr JOIN recipes r ON r.id = cr.recipe_id
            WHERE cr.collection_id = "Collection".id AND r.image_url IS NOT NULL AND r.status = 'published'
            ORDER BY cr.created_at DESC LIMIT 1)`),
  'coverImageUrl',
];

async function findCollection(id, user, { mustOwn = false } = {}) {
  const collection = await Collection.findByPk(id);
  const isOwner = Boolean(user && collection && collection.userId === user.id);
  if (!collection || (!collection.isPublic && !isOwner)) throw ApiError.notFound('Collection not found');
  if (mustOwn && !isOwner) throw ApiError.forbidden('You can only modify your own collections');
  return collection;
}

async function listMyCollections(req, res) {
  const recipeId = req.query.recipeId ? parseId(req.query.recipeId, 'recipeId') : null;
  const extraColumns = recipeId
    ? [[literal(`EXISTS (SELECT 1 FROM collection_recipes cr WHERE cr.collection_id = "Collection".id AND cr.recipe_id = ${recipeId})`), 'containsRecipe']]
    : [];

  const collections = await Collection.findAll({
    where: { userId: req.user.id },
    attributes: { include: [recipeCountColumn, coverImageColumn, ...extraColumns] },
    order: [['createdAt', 'DESC']],
  });
  res.json({ success: true, data: collections });
}

async function createCollection(req, res) {
  const collection = await Collection.create({ ...req.body, userId: req.user.id }).catch((err) => {
    if (err.name === 'SequelizeUniqueConstraintError') throw ApiError.conflict('You already have a collection with this name');
    throw err;
  });
  res.status(201).json({ success: true, data: { ...collection.toJSON(), recipeCount: 0 } });
}

async function getCollection(req, res) {
  const { id } = await findCollection(parseId(req.params.id), req.user);
  const collection = await Collection.findByPk(id, {
    attributes: { include: [recipeCountColumn] },
    include: [{ model: User, as: 'owner', attributes: User.PUBLIC_FIELDS }],
  });
  const { rows: recipes } = await findRecipeCards({
    where: { id: { [Op.in]: literal(`(SELECT recipe_id FROM collection_recipes WHERE collection_id = ${id})`) } },
    viewerId: req.user?.id,
  });
  res.json({ success: true, data: { ...collection.toJSON(), recipes } });
}

async function updateCollection(req, res) {
  const collection = await findCollection(parseId(req.params.id), req.user, { mustOwn: true });
  await collection.update(req.body).catch((err) => {
    if (err.name === 'SequelizeUniqueConstraintError') throw ApiError.conflict('You already have a collection with this name');
    throw err;
  });
  res.json({ success: true, data: collection });
}

async function deleteCollection(req, res) {
  const collection = await findCollection(parseId(req.params.id), req.user, { mustOwn: true });
  await collection.destroy();
  res.json({ success: true, message: 'Collection deleted' });
}

async function addRecipe(req, res) {
  const collection = await findCollection(parseId(req.params.id), req.user, { mustOwn: true });
  const recipe = await findVisibleRecipe(req.body.recipeId, req.user);

  const [, created] = await CollectionRecipe.findOrCreate({ where: { collectionId: collection.id, recipeId: recipe.id } });
  if (!created) throw ApiError.conflict('Recipe is already in this collection');
  res.status(201).json({ success: true, message: `Added to "${collection.name}"` });
}

async function removeRecipe(req, res) {
  const collection = await findCollection(parseId(req.params.id), req.user, { mustOwn: true });
  const recipeId = parseId(req.params.recipeId, 'recipeId');
  const deleted = await CollectionRecipe.destroy({ where: { collectionId: collection.id, recipeId } });
  if (!deleted) throw ApiError.notFound('Recipe is not in this collection');
  res.json({ success: true, message: 'Removed from collection' });
}

module.exports = {
  recipeCountColumn, coverImageColumn,
  listMyCollections, createCollection, getCollection, updateCollection, deleteCollection, addRecipe, removeRecipe,
};
