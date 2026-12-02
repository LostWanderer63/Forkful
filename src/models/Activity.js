const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const { ACTIVITY_TYPES } = require('../config/constants');

const Activity = sequelize.define('Activity', {
  type: { type: DataTypes.ENUM(...ACTIVITY_TYPES), allowNull: false },
}, {
  tableName: 'activities',
  updatedAt: false,
  indexes: [{ fields: ['user_id', 'created_at'] }],
});

module.exports = Activity;
