const sequelize = require('../config/database');
const User = require('./User');
const Recipe = require('./Recipe');
const Ingredient = require('./Ingredient');
const Category = require('./Category');
const Review = require('./Review');
const Favorite = require('./Favorite');
const { Collection, CollectionRecipe } = require('./Collection');
const Follow = require('./Follow');
const Activity = require('./Activity');

const CASCADE = { onDelete: 'CASCADE' };

User.hasMany(Recipe, { foreignKey: { name: 'userId', allowNull: false }, ...CASCADE });
Recipe.belongsTo(User, { as: 'author', foreignKey: 'userId' });

Recipe.hasMany(Ingredient, { as: 'ingredients', foreignKey: { name: 'recipeId', allowNull: false }, ...CASCADE });

Recipe.belongsToMany(Category, { through: 'recipe_categories', as: 'categories', foreignKey: 'recipeId', otherKey: 'categoryId', timestamps: false });
Category.belongsToMany(Recipe, { through: 'recipe_categories', as: 'recipes', foreignKey: 'categoryId', otherKey: 'recipeId', timestamps: false });

User.belongsToMany(Recipe, { through: Favorite, as: 'favoriteRecipes', foreignKey: 'userId', otherKey: 'recipeId' });
Recipe.belongsToMany(User, { through: Favorite, as: 'favoritedBy', foreignKey: 'recipeId', otherKey: 'userId' });
Favorite.belongsTo(Recipe, { as: 'recipe', foreignKey: 'recipeId' });

User.hasMany(Collection, { foreignKey: { name: 'userId', allowNull: false }, ...CASCADE });
Collection.belongsTo(User, { as: 'owner', foreignKey: 'userId' });
Collection.belongsToMany(Recipe, { through: CollectionRecipe, as: 'recipes', foreignKey: 'collectionId', otherKey: 'recipeId' });
Recipe.belongsToMany(Collection, { through: CollectionRecipe, as: 'collections', foreignKey: 'recipeId', otherKey: 'collectionId' });

User.hasMany(Review, { foreignKey: { name: 'userId', allowNull: false }, ...CASCADE });
Recipe.hasMany(Review, { as: 'reviews', foreignKey: { name: 'recipeId', allowNull: false }, ...CASCADE });
Review.belongsTo(User, { as: 'user', foreignKey: 'userId' });
Review.belongsTo(Recipe, { as: 'recipe', foreignKey: 'recipeId' });

User.belongsToMany(User, { through: Follow, as: 'followers', foreignKey: 'followingId', otherKey: 'followerId' });
User.belongsToMany(User, { through: Follow, as: 'following', foreignKey: 'followerId', otherKey: 'followingId' });
Follow.belongsTo(User, { as: 'follower', foreignKey: 'followerId' });
Follow.belongsTo(User, { as: 'followed', foreignKey: 'followingId' });

User.hasMany(Activity, { foreignKey: { name: 'userId', allowNull: false }, ...CASCADE });
User.hasMany(Activity, { foreignKey: 'targetUserId', ...CASCADE });
Recipe.hasMany(Activity, { foreignKey: 'recipeId', ...CASCADE });
Review.hasMany(Activity, { foreignKey: 'reviewId', ...CASCADE });
Activity.belongsTo(User, { as: 'actor', foreignKey: 'userId' });
Activity.belongsTo(User, { as: 'targetUser', foreignKey: 'targetUserId' });
Activity.belongsTo(Recipe, { as: 'recipe', foreignKey: 'recipeId' });
Activity.belongsTo(Review, { as: 'review', foreignKey: 'reviewId' });

module.exports = {
  sequelize, User, Recipe, Ingredient, Category, Review, Favorite, Collection, CollectionRecipe, Follow, Activity,
};
