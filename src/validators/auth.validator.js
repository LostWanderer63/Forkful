const { z, text, optionalText } = require('./common');

const username = text(3, 30).regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers and underscores');
const email = z.email().trim().toLowerCase();
const password = z.string().min(8, 'Password must be at least 8 characters').max(100);

module.exports = {
  registerSchema: z.object({ username, email, password, fullName: optionalText(100) }),

  loginSchema: z.object({ email: text(1, 255).toLowerCase(), password: z.string().min(1) }),

  updateProfileSchema: z.object({
    username: username.optional(),
    email: email.optional(),
    fullName: optionalText(100),
    bio: optionalText(500),
    location: optionalText(100),
  }).strict(),

  changePasswordSchema: z.object({ currentPassword: z.string().min(1), newPassword: password }),
};
