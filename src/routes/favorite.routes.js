const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const { paginationQuery } = require('../validators/common');
const favorites = require('../controllers/favorite.controller');

router.use(authenticate);

router.get('/', validate({ query: paginationQuery }), favorites.listFavorites);
router.post('/:recipeId', favorites.addFavorite);
router.delete('/:recipeId', favorites.removeFavorite);

module.exports = router;
