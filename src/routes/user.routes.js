const router = require('express').Router();
const validate = require('../middlewares/validate');
const { authenticate, optionalAuth } = require('../middlewares/auth');
const { upload } = require('../middlewares/upload');
const { updateProfileSchema, changePasswordSchema } = require('../validators/auth.validator');
const { z, paginationQuery, paginationFields } = require('../validators/common');
const users = require('../controllers/user.controller');

const paged = validate({ query: paginationQuery });

router.get('/me', authenticate, users.getMyProfile);
router.patch('/me', authenticate, validate({ body: updateProfileSchema }), users.updateMyProfile);
router.patch('/me/password', authenticate, validate({ body: changePasswordSchema }), users.changePassword);
router.post('/me/avatar', authenticate, upload.single('avatar'), users.uploadAvatar);

router.get('/', validate({ query: z.object({ search: z.string().trim().max(50).optional(), ...paginationFields }) }), users.searchUsers);
router.get('/:id', optionalAuth, users.getUserProfile);
router.get('/:id/recipes', optionalAuth, paged, users.getUserRecipes);
router.get('/:id/favorites', optionalAuth, paged, users.getUserFavorites);
router.get('/:id/collections', optionalAuth, users.getUserCollections);
router.get('/:id/followers', paged, users.getFollowers);
router.get('/:id/following', paged, users.getFollowing);
router.get('/:id/activity', paged, users.getUserActivity);

router.post('/:id/follow', authenticate, users.followUser);
router.delete('/:id/follow', authenticate, users.unfollowUser);

module.exports = router;
