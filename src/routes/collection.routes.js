const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate, optionalAuth } = require('../middlewares/auth');
const { collectionSchema, updateCollectionSchema, addRecipeToCollectionSchema } = require('../validators/social.validator');
const collections = require('../controllers/collection.controller');

router.get('/', authenticate, collections.listMyCollections);
router.post('/', authenticate, validate({ body: collectionSchema }), collections.createCollection);
router.get('/:id', optionalAuth, collections.getCollection);
router.patch('/:id', authenticate, validate({ body: updateCollectionSchema }), collections.updateCollection);
router.delete('/:id', authenticate, collections.deleteCollection);

router.post('/:id/recipes', authenticate, validate({ body: addRecipeToCollectionSchema }), collections.addRecipe);
router.delete('/:id/recipes/:recipeId', authenticate, collections.removeRecipe);

module.exports = router;
