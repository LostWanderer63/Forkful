const { z, optionalText, paginationFields } = require('./common');
const { USER_ROLES, USER_STATUSES, RECIPE_STATUSES } = require('../config/constants');

module.exports = {
  userListQuerySchema: z.object({
    search: z.string().trim().max(100).optional(),
    status: z.enum(USER_STATUSES).optional(),
    role: z.enum(USER_ROLES).optional(),
    ...paginationFields,
  }),
  recipeListQuerySchema: z.object({
    search: z.string().trim().max(100).optional(),
    status: z.enum(RECIPE_STATUSES).optional(),
    ...paginationFields,
  }),
  userStatusSchema: z.object({ status: z.enum(USER_STATUSES), reason: optionalText(500) }),
  userRoleSchema: z.object({ role: z.enum(USER_ROLES) }),
  recipeStatusSchema: z.object({ status: z.enum(RECIPE_STATUSES), reason: optionalText(500) }),
};
