const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Ingredient = sequelize.define('Ingredient', {
  name: { type: DataTypes.STRING(120), allowNull: false },
  quantity: DataTypes.STRING(30),
  unit: DataTypes.STRING(30),
  position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, { tableName: 'ingredients', timestamps: false });

module.exports = Ingredient;
