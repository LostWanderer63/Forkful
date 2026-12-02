const { Op } = require('sequelize');
const { User } = require('../models');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { generateToken } = require('../middlewares/auth');

async function register(req, res) {
  const { username, email, password, fullName } = req.body;
  const user = await User.create({
    username,
    email,
    password,
    fullName,
    status: env.requireUserApproval ? 'pending' : 'active',
  });

  if (user.status === 'pending') {
    return res.status(201).json({
      success: true,
      message: 'Registration successful. Your account is awaiting admin approval.',
      data: { user },
    });
  }
  res.status(201).json({ success: true, data: { user, token: generateToken(user) } });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ where: { [Op.or]: [{ email }, { username: { [Op.iLike]: email } }] } });

  if (!user || !(await user.checkPassword(password))) {
    throw ApiError.unauthorized('Invalid email/username or password');
  }
  if (user.status === 'banned') {
    throw ApiError.forbidden(`Your account has been banned${user.statusReason ? `: ${user.statusReason}` : ''}`);
  }
  if (user.status === 'pending') throw ApiError.forbidden('Your account is awaiting admin approval');

  res.json({ success: true, data: { user, token: generateToken(user) } });
}

async function getMe(req, res) {
  const user = await User.findByPk(req.user.id);
  res.json({ success: true, data: user });
}

module.exports = { register, login, getMe };
