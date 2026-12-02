const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');

const generateToken = (user) => jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

async function getUserFromToken(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return null;

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }

  const user = await User.findByPk(payload.id, { attributes: ['id', 'username', 'role', 'status'] });
  if (!user) throw ApiError.unauthorized('User no longer exists');
  if (user.status === 'banned') throw ApiError.forbidden('Your account has been banned');
  if (user.status === 'pending') throw ApiError.forbidden('Your account is awaiting admin approval');
  return user;
}

async function authenticate(req, res, next) {
  req.user = await getUserFromToken(req);
  if (!req.user) throw ApiError.unauthorized();
  next();
}

async function optionalAuth(req, res, next) {
  req.user = await getUserFromToken(req).catch(() => null);
  next();
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') throw ApiError.forbidden('Admin access required');
  next();
}

module.exports = { generateToken, authenticate, optionalAuth, requireAdmin };
