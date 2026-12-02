const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const sequelize = require('../config/database');
const { USER_ROLES, USER_STATUSES } = require('../config/constants');

const User = sequelize.define('User', {
  username: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
  fullName: DataTypes.STRING(100),
  bio: DataTypes.TEXT,
  location: DataTypes.STRING(100),
  avatarUrl: DataTypes.TEXT,
  avatarKey: DataTypes.TEXT,
  role: { type: DataTypes.ENUM(...USER_ROLES), allowNull: false, defaultValue: 'user' },
  status: { type: DataTypes.ENUM(...USER_STATUSES), allowNull: false, defaultValue: 'active' },
  statusReason: DataTypes.TEXT,
}, {
  tableName: 'users',
  hooks: {
    async beforeSave(user) {
      if (user.changed('password')) user.password = await bcrypt.hash(user.password, 10);
    },
  },
});

User.prototype.checkPassword = function checkPassword(plain) {
  return bcrypt.compare(plain, this.password);
};

User.prototype.toJSON = function toJSON() {
  const { password, avatarKey, ...safe } = this.get();
  return safe;
};

User.PUBLIC_FIELDS = ['id', 'username', 'fullName', 'avatarUrl'];

module.exports = User;
