const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate, requireAdmin } = require('../middlewares/auth');
const { categorySchema } = require('../validators/recipe.validator');
const categories = require('../controllers/category.controller');

router.get('/', categories.listCategories);
router.post('/', authenticate, requireAdmin, validate({ body: categorySchema }), categories.createCategory);
router.patch('/:id', authenticate, requireAdmin, validate({ body: categorySchema.partial() }), categories.updateCategory);
router.delete('/:id', authenticate, requireAdmin, categories.deleteCategory);

module.exports = router;
