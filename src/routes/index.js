const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const { paginationQuery } = require('../validators/common');
const { getFeed } = require('../controllers/feed.controller');
const { getMeta } = require('../controllers/category.controller');

router.get('/health', (req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));
router.get('/meta', getMeta);
router.get('/feed', authenticate, validate({ query: paginationQuery }), getFeed);

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/recipes', require('./recipe.routes'));
router.use('/reviews', require('./review.routes'));
router.use('/favorites', require('./favorite.routes'));
router.use('/collections', require('./collection.routes'));
router.use('/categories', require('./category.routes'));
router.use('/admin', require('./admin.routes'));

module.exports = router;
