const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Review = sequelize.define('Review', {
  rating: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1, max: 5 } },
  comment: DataTypes.TEXT,
}, {
  tableName: 'reviews',
  indexes: [{ unique: true, fields: ['recipe_id', 'user_id'] }],
});

module.exports = Review;
