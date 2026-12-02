const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Category = sequelize.define('Category', {
  name: { type: DataTypes.STRING(60), allowNull: false, unique: true },
  slug: { type: DataTypes.STRING(60), allowNull: false, unique: true },
  description: DataTypes.TEXT,
}, { tableName: 'categories', timestamps: false });

module.exports = Category;
