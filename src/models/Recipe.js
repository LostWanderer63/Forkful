const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const { DIFFICULTIES, RECIPE_STATUSES } = require('../config/constants');

const Recipe = sequelize.define('Recipe', {
  title: { type: DataTypes.STRING(150), allowNull: false },
  description: DataTypes.TEXT,
  instructions: { type: DataTypes.ARRAY(DataTypes.TEXT), allowNull: false, defaultValue: [] },
  prepTimeMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  cookTimeMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  totalTimeMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  servings: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  difficulty: { type: DataTypes.ENUM(...DIFFICULTIES), allowNull: false, defaultValue: 'easy' },
  cuisine: DataTypes.STRING(60),
  dietaryTags: { type: DataTypes.ARRAY(DataTypes.STRING), allowNull: false, defaultValue: [] },
  imageUrl: DataTypes.TEXT,
  imageKey: DataTypes.TEXT,
  status: { type: DataTypes.ENUM(...RECIPE_STATUSES), allowNull: false, defaultValue: 'published' },
  statusReason: DataTypes.TEXT,

  avgRating: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
  ratingCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  favoriteCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, {
  tableName: 'recipes',
  indexes: [{ fields: ['status', 'created_at'] }, { fields: ['user_id'] }],
  hooks: {
    beforeSave(recipe) {
      recipe.totalTimeMinutes = recipe.prepTimeMinutes + recipe.cookTimeMinutes;
    },
  },
});

Recipe.prototype.toJSON = function toJSON() {
  const { imageKey, ...rest } = this.get();
  return rest;
};

module.exports = Recipe;
