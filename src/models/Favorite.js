const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Favorite = sequelize.define('Favorite', {
  userId: { type: DataTypes.INTEGER, primaryKey: true },
  recipeId: { type: DataTypes.INTEGER, primaryKey: true },
}, { tableName: 'favorites', updatedAt: false });

module.exports = Favorite;
