const multer = require('multer');
const { ZodError } = require('zod');
const { UniqueConstraintError, ValidationError, ForeignKeyConstraintError } = require('sequelize');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  let details;

  if (err instanceof ZodError) {
    status = 400;
    message = 'Validation failed';
    details = err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
  } else if (err instanceof UniqueConstraintError) {
    status = 409;
    message = `${Object.keys(err.fields || {}).join(', ') || 'Value'} already in use`;
  } else if (err instanceof ForeignKeyConstraintError) {
    status = 400;
    message = 'Referenced resource does not exist';
  } else if (err instanceof ValidationError) {
    status = 400;
    message = 'Validation failed';
    details = err.errors.map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5 MB or smaller' : err.message;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body';
  } else if (status === 500) {
    if (!env.isTest) console.error(err);
    message = 'Internal server error';
  }

  res.status(status).json({ success: false, error: { message, ...(details && { details }) } });
}

module.exports = { notFound, errorHandler };
