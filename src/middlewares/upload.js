const multer = require('multer');
const ApiError = require('../utils/ApiError');

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(ApiError.badRequest('Only JPEG, PNG, WEBP or GIF images are allowed'));
  },
});

const parseJsonFields = (...fields) => (req, res, next) => {
  if (!req.is('multipart/form-data')) return next();
  for (const field of fields) {
    const value = req.body?.[field];
    if (typeof value !== 'string' || !value.trim()) continue;
    try {
      req.body[field] = JSON.parse(value);
    } catch {
      return next(ApiError.badRequest(`Field "${field}" must be valid JSON`));
    }
  }
  next();
};

module.exports = { upload, parseJsonFields };
