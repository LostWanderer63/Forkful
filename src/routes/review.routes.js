const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const { updateReviewSchema } = require('../validators/social.validator');
const reviews = require('../controllers/review.controller');

router.patch('/:id', authenticate, validate({ body: updateReviewSchema }), reviews.updateReview);
router.delete('/:id', authenticate, reviews.deleteReview);

module.exports = router;
