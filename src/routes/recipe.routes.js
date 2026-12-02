const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate, optionalAuth } = require('../middlewares/auth');
const { upload, parseJsonFields } = require('../middlewares/upload');
const { createRecipeSchema, updateRecipeSchema, recipeQuerySchema } = require('../validators/recipe.validator');
const { reviewSchema } = require('../validators/social.validator');
const { paginationQuery } = require('../validators/common');
const recipes = require('../controllers/recipe.controller');
const reviews = require('../controllers/review.controller');

const recipeForm = [upload.single('image'), parseJsonFields('ingredients', 'instructions', 'dietaryTags', 'categoryIds')];

router.get('/', optionalAuth, validate({ query: recipeQuerySchema }), recipes.listRecipes);
router.post('/', authenticate, ...recipeForm, validate({ body: createRecipeSchema }), recipes.createRecipe);
router.get('/:id', optionalAuth, recipes.getRecipe);
router.patch('/:id', authenticate, ...recipeForm, validate({ body: updateRecipeSchema }), recipes.updateRecipe);
router.delete('/:id', authenticate, recipes.deleteRecipe);

router.put('/:id/image', authenticate, upload.single('image'), recipes.uploadRecipeImage);
router.delete('/:id/image', authenticate, recipes.deleteRecipeImage);

router.get('/:id/reviews', optionalAuth, validate({ query: paginationQuery }), reviews.listReviews);
router.post('/:id/reviews', authenticate, validate({ body: reviewSchema }), reviews.createReview);

module.exports = router;
