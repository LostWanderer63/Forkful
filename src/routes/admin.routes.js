const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate, requireAdmin } = require('../middlewares/auth');
const { paginationQuery } = require('../validators/common');
const v = require('../validators/admin.validator');
const admin = require('../controllers/admin.controller');

router.use(authenticate, requireAdmin);

router.get('/stats', admin.getStats);

router.get('/users', validate({ query: v.userListQuerySchema }), admin.listUsers);
router.patch('/users/:id/status', validate({ body: v.userStatusSchema }), admin.setUserStatus);
router.post('/users/:id/approve', admin.approveUser);
router.post('/users/:id/ban', admin.banUser);
router.post('/users/:id/unban', admin.unbanUser);
router.patch('/users/:id/role', validate({ body: v.userRoleSchema }), admin.setUserRole);
router.delete('/users/:id', admin.deleteUser);

router.get('/recipes', validate({ query: v.recipeListQuerySchema }), admin.listRecipes);
router.patch('/recipes/:id/status', validate({ body: v.recipeStatusSchema }), admin.setRecipeStatus);
router.delete('/recipes/:id', admin.deleteRecipe);
router.get('/reviews', validate({ query: paginationQuery }), admin.listReviews);

module.exports = router;
