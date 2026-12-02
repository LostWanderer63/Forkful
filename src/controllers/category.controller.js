const { literal } = require('sequelize');
const { Category, Recipe } = require('../models');
const ApiError = require('../utils/ApiError');
const { parseId, slugify } = require('../utils/helpers');
const { DIETARY_TAGS, DIFFICULTIES, RECIPE_SORTS } = require('../config/constants');

const findCategoriesWithCounts = () =>
  Category.findAll({
    attributes: {
      include: [[literal(`(SELECT COUNT(*)::int FROM recipe_categories rc JOIN recipes r ON r.id = rc.recipe_id
                           WHERE rc.category_id = "Category".id AND r.status = 'published')`), 'recipeCount']],
    },
    order: [['name', 'ASC']],
  });

async function listCategories(req, res) {
  res.json({ success: true, data: await findCategoriesWithCounts() });
}

async function createCategory(req, res) {
  const category = await Category.create({ ...req.body, slug: slugify(req.body.name) });
  res.status(201).json({ success: true, data: category });
}

async function updateCategory(req, res) {
  const category = await Category.findByPk(parseId(req.params.id));
  if (!category) throw ApiError.notFound('Category not found');
  await category.update({ ...req.body, ...(req.body.name && { slug: slugify(req.body.name) }) });
  res.json({ success: true, data: category });
}

async function deleteCategory(req, res) {
  const deleted = await Category.destroy({ where: { id: parseId(req.params.id) } });
  if (!deleted) throw ApiError.notFound('Category not found');
  res.json({ success: true, message: 'Category deleted' });
}

async function getMeta(req, res) {
  const cuisines = await Recipe.findAll({
    attributes: [[literal('DISTINCT cuisine'), 'cuisine']],
    where: { status: 'published' },
    order: [[literal('cuisine'), 'ASC']],
    raw: true,
  });
  res.json({
    success: true,
    data: {
      categories: await findCategoriesWithCounts(),
      dietaryTags: DIETARY_TAGS,
      difficulties: DIFFICULTIES,
      sorts: RECIPE_SORTS,
      cuisines: cuisines.map((row) => row.cuisine).filter(Boolean),
    },
  });
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory, getMeta };
