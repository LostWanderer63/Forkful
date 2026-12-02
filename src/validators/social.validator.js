const { z, text, optionalText } = require('./common');

module.exports = {
  reviewSchema: z.object({
    rating: z.coerce.number().int().min(1).max(5),
    comment: optionalText(2000),
  }),
  updateReviewSchema: z.object({
    rating: z.coerce.number().int().min(1).max(5).optional(),
    comment: optionalText(2000),
  }),

  collectionSchema: z.object({
    name: text(1, 80),
    description: optionalText(500),
    isPublic: z.boolean().default(true),
  }),
  updateCollectionSchema: z.object({
    name: text(1, 80).optional(),
    description: optionalText(500),
    isPublic: z.boolean().optional(),
  }),
  addRecipeToCollectionSchema: z.object({ recipeId: z.coerce.number().int().positive() }),
};
