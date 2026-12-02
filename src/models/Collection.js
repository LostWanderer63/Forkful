const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Collection = sequelize.define('Collection', {
  name: { type: DataTypes.STRING(80), allowNull: false },
  description: DataTypes.TEXT,
  isPublic: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: 'collections',
  indexes: [{ unique: true, fields: ['user_id', 'name'] }],
});

const CollectionRecipe = sequelize.define('CollectionRecipe', {}, { tableName: 'collection_recipes', updatedAt: false });

module.exports = { Collection, CollectionRecipe };
