const { z, text, optionalText, csvList, paginationFields } = require('./common');
const { DIETARY_TAGS, DIFFICULTIES, RECIPE_SORTS } = require('../config/constants');

const ingredient = z.union([
  text(1, 120).transform((name) => ({ name })),
  z.object({
    name: text(1, 120),
    quantity: z.union([z.string(), z.number()]).transform((v) => String(v).trim()).optional().nullable(),
    unit: optionalText(30),
  }),
]);

const recipeFields = {
  title: text(3, 150),
  description: optionalText(2000),
  ingredients: z.array(ingredient).min(1, 'Add at least one ingredient').max(100),
  instructions: z.array(text(1, 2000)).min(1, 'Add at least one step').max(100),
  prepTimeMinutes: z.coerce.number().int().min(0).max(10000),
  cookTimeMinutes: z.coerce.number().int().min(0).max(10000),
  servings: z.coerce.number().int().min(1).max(500),
  difficulty: z.enum(DIFFICULTIES),
  cuisine: optionalText(60),
  dietaryTags: z.array(z.enum(DIETARY_TAGS)),
  categoryIds: z.array(z.coerce.number().int().positive()).max(10),
};

module.exports = {
  createRecipeSchema: z.object({
    ...recipeFields,
    dietaryTags: recipeFields.dietaryTags.default([]),
    categoryIds: recipeFields.categoryIds.default([]),
  }),

  updateRecipeSchema: z.object(recipeFields).partial().extend({
    removeImage: z.union([z.boolean(), z.enum(['true', 'false'])]).transform((v) => v === true || v === 'true').optional(),
  }),

  recipeQuerySchema: z.object({
    q: z.string().trim().max(100).optional(),
    ingredients: csvList.optional(),
    category: csvList.optional(),
    diet: csvList.pipe(z.array(z.enum(DIETARY_TAGS))).optional(),
    difficulty: csvList.pipe(z.array(z.enum(DIFFICULTIES))).optional(),
    maxPrepTime: z.coerce.number().int().min(0).optional(),
    maxTotalTime: z.coerce.number().int().min(0).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    cuisine: z.string().trim().max(60).optional(),
    author: z.coerce.number().int().positive().optional(),
    sort: z.enum(RECIPE_SORTS).default('newest'),
    ...paginationFields,
  }),

  categorySchema: z.object({ name: text(2, 60), description: optionalText(500) }),
};
