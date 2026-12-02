const fs = require('fs/promises');
const path = require('path');
const env = require('../config/env');
const syncDatabase = require('./sync');
const {
  sequelize, User, Category, Recipe, Ingredient, Review, Favorite, Follow, Collection, CollectionRecipe,
} = require('../models');
const { recordActivity, updateRecipeRating } = require('../services/recipe.service');
const { slugify } = require('../utils/helpers');
const storage = require('../services/storage.service');

const IMAGE_DIR = path.join(__dirname, 'seed-images');
async function uploadSeedImage(fileName) {
  if (!fileName) return {};
  const buffer = await fs.readFile(path.join(IMAGE_DIR, fileName));
  const { url, key } = await storage.uploadImage({ buffer, mimetype: 'image/jpeg' }, 'recipes');
  return { imageUrl: url, imageKey: key };
}

const CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Desserts', 'Appetizers', 'Soups', 'Salads', 'Beverages', 'Baking', 'Snacks'];

const COOKS = [
  { username: 'chef_maria', email: 'maria@example.com', fullName: 'Maria Rossi', bio: 'Italian home cook. Pasta is life.', location: 'Bologna' },
  { username: 'spicy_raj', email: 'raj@example.com', fullName: 'Raj Patel', bio: 'Indian street food and curries.', location: 'Mumbai' },
  { username: 'green_bowl', email: 'lena@example.com', fullName: 'Lena Green', bio: 'Plant-based recipes for busy people.', location: 'Berlin' },
  { username: 'bake_with_tom', email: 'tom@example.com', fullName: 'Tom Baker', bio: 'Sourdough nerd and pastry fan.', location: 'London' },
];

const parseIngredients = (text) => text.split('|').map((line) => {
  const [quantity, unit, name] = line.split(';');
  return { quantity: quantity || null, unit: unit || null, name };
});

const RECIPES = [
  { author: 'chef_maria', title: 'Classic Spaghetti Carbonara', image: 'carbonara.jpg', cuisine: 'Italian', difficulty: 'medium', prep: 10, cook: 15, servings: 4, categories: ['Dinner'], diet: [],
    description: 'Creamy Roman pasta with eggs, pecorino, guanciale and black pepper — no cream needed.',
    ingredients: '400;g;spaghetti|150;g;guanciale|4;;egg yolks|1;;whole egg|80;g;pecorino romano|;;black pepper',
    steps: ['Boil the spaghetti in well-salted water.', 'Crisp the guanciale in a pan.', 'Whisk yolks, egg and pecorino with lots of pepper.', 'Toss pasta with guanciale off the heat, stir in the egg mix with a splash of pasta water.'] },
  { author: 'chef_maria', title: 'Margherita Pizza', image: 'margherita-pizza.jpg', cuisine: 'Italian', difficulty: 'hard', prep: 120, cook: 10, servings: 2, categories: ['Dinner', 'Baking'], diet: ['vegetarian'],
    description: 'Neapolitan-style pizza with San Marzano tomatoes, mozzarella and basil.',
    ingredients: '500;g;00 flour|325;ml;water|10;g;salt|3;g;dry yeast|400;g;san marzano tomatoes|250;g;fresh mozzarella|;;fresh basil',
    steps: ['Mix flour, water, salt and yeast; knead 10 minutes.', 'Let rise 2 hours, divide into balls.', 'Stretch, top with tomatoes and mozzarella.', 'Bake on a very hot stone 6–8 minutes, finish with basil.'] },
  { author: 'chef_maria', title: 'Tiramisu', image: 'tiramisu.jpg', cuisine: 'Italian', difficulty: 'medium', prep: 30, cook: 0, servings: 8, categories: ['Desserts'], diet: ['vegetarian'],
    description: 'Coffee-soaked ladyfingers layered with mascarpone cream.',
    ingredients: '500;g;mascarpone|4;;eggs|100;g;sugar|300;ml;strong coffee|24;;ladyfingers|;;cocoa powder',
    steps: ['Beat yolks with sugar, fold in mascarpone.', 'Whip whites and fold in.', 'Dip ladyfingers in coffee and layer with cream.', 'Dust with cocoa, chill 4 hours.'] },
  { author: 'spicy_raj', title: 'Chana Masala', image: 'chana-masala.jpg', cuisine: 'Indian', difficulty: 'easy', prep: 10, cook: 30, servings: 4, categories: ['Dinner', 'Lunch'], diet: ['vegetarian', 'vegan', 'gluten-free', 'dairy-free'],
    description: 'Tangy, spiced chickpea curry — a weeknight staple.',
    ingredients: '2;cans;chickpeas|1;;onion|2;;tomatoes|1;tbsp;ginger garlic paste|2;tsp;chana masala spice|1;tsp;cumin seeds|;;fresh coriander',
    steps: ['Toast cumin, add onion and cook until golden.', 'Add ginger garlic paste and spices.', 'Add tomatoes and cook down.', 'Add chickpeas and water, simmer 15 minutes.'] },
  { author: 'spicy_raj', title: 'Butter Chicken', image: 'butter-chicken.jpg', cuisine: 'Indian', difficulty: 'medium', prep: 20, cook: 40, servings: 4, categories: ['Dinner'], diet: ['gluten-free', 'high-protein'],
    description: 'Tender chicken in a rich, buttery tomato sauce.',
    ingredients: '700;g;chicken thighs|200;g;yogurt|2;tbsp;garam masala|400;g;tomato puree|100;ml;cream|50;g;butter',
    steps: ['Marinate chicken in yogurt and spices 1 hour.', 'Sear the chicken until charred.', 'Simmer tomato puree with butter 15 minutes.', 'Add chicken and cream, simmer 10 minutes.'] },
  { author: 'spicy_raj', title: 'Masala Chai', image: 'masala-chai.jpg', cuisine: 'Indian', difficulty: 'easy', prep: 2, cook: 8, servings: 2, categories: ['Beverages'], diet: ['vegetarian', 'gluten-free'],
    description: 'Spiced milk tea with ginger and cardamom.',
    ingredients: '2;cups;milk|1;cup;water|2;tsp;black tea|1;inch;ginger|3;;cardamom pods|2;tsp;sugar',
    steps: ['Boil water with ginger and cardamom.', 'Add tea, simmer 2 minutes.', 'Add milk and sugar, boil twice.', 'Strain and serve.'] },
  { author: 'green_bowl', title: 'Rainbow Buddha Bowl', image: 'buddha-bowl.jpg', cuisine: 'Fusion', difficulty: 'easy', prep: 15, cook: 20, servings: 2, categories: ['Lunch', 'Salads'], diet: ['vegetarian', 'vegan', 'gluten-free', 'dairy-free'],
    description: 'Quinoa, roasted veggies, avocado and creamy tahini dressing.',
    ingredients: '1;cup;quinoa|1;;sweet potato|1;can;chickpeas|1;;avocado|2;cups;spinach|3;tbsp;tahini|1;;lemon',
    steps: ['Cook quinoa.', 'Roast sweet potato and chickpeas at 200°C for 20 minutes.', 'Whisk tahini, lemon and water.', 'Assemble and drizzle.'] },
  { author: 'green_bowl', title: 'Overnight Oats', image: 'overnight-oats.jpg', cuisine: 'American', difficulty: 'easy', prep: 5, cook: 0, servings: 1, categories: ['Breakfast'], diet: ['vegetarian', 'vegan', 'dairy-free'],
    description: 'No-cook breakfast you prep the night before.',
    ingredients: '1/2;cup;rolled oats|1/2;cup;almond milk|1;tbsp;chia seeds|1;tsp;maple syrup|;;berries',
    steps: ['Combine everything except berries in a jar.', 'Refrigerate overnight.', 'Top with berries.'] },
  { author: 'green_bowl', title: 'Red Lentil Soup', image: 'lentil-soup.jpg', cuisine: 'Mediterranean', difficulty: 'easy', prep: 10, cook: 35, servings: 6, categories: ['Soups', 'Dinner'], diet: ['vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'high-protein'],
    description: 'Hearty red lentil soup with cumin and lemon.',
    ingredients: '2;cups;red lentils|1;;onion|2;;carrots|3;cloves;garlic|1;tsp;cumin|6;cups;vegetable broth|1;;lemon',
    steps: ['Sauté onion, carrot and garlic.', 'Add cumin, lentils and broth.', 'Simmer 30 minutes.', 'Blend partly, finish with lemon.'] },
  { author: 'bake_with_tom', title: 'Sourdough Bread', image: 'sourdough.jpg', cuisine: 'French', difficulty: 'hard', prep: 60, cook: 45, servings: 10, categories: ['Baking'], diet: ['vegetarian', 'vegan', 'dairy-free'],
    description: 'Crusty, open-crumb loaf with a long cold ferment.',
    ingredients: '500;g;bread flour|375;g;water|100;g;sourdough starter|10;g;salt',
    steps: ['Mix flour and water, rest 1 hour.', 'Add starter and salt; stretch-and-fold for 2 hours.', 'Shape and proof overnight in the fridge.', 'Bake in a Dutch oven at 250°C.'] },
  { author: 'bake_with_tom', title: 'Chocolate Chip Cookies', image: 'cookies.jpg', cuisine: 'American', difficulty: 'easy', prep: 15, cook: 12, servings: 24, categories: ['Desserts', 'Baking', 'Snacks'], diet: ['vegetarian'],
    description: 'Chewy centres, crisp edges, pools of chocolate.',
    ingredients: '225;g;butter|200;g;brown sugar|100;g;white sugar|2;;eggs|300;g;flour|1;tsp;baking soda|300;g;chocolate chips',
    steps: ['Cream butter and sugars, beat in eggs.', 'Mix in flour and baking soda.', 'Fold in chocolate, chill 30 minutes.', 'Bake at 180°C for 10–12 minutes.'] },
  { author: 'bake_with_tom', title: 'Gluten-Free Banana Bread', image: 'banana-bread.jpg', cuisine: 'American', difficulty: 'easy', prep: 10, cook: 55, servings: 8, categories: ['Baking', 'Breakfast'], diet: ['vegetarian', 'gluten-free'],
    description: 'Moist banana bread made with almond and oat flour.',
    ingredients: '3;;ripe bananas|2;;eggs|200;g;almond flour|100;g;gluten-free oat flour|60;ml;maple syrup|1;tsp;baking soda',
    steps: ['Mash bananas with eggs and maple syrup.', 'Stir in flours and baking soda.', 'Pour into a lined loaf tin.', 'Bake at 175°C for 55 minutes.'] },
];

const COMMENTS = ['Absolutely delicious!', 'Made this twice already, family loved it.', 'Great recipe, I added extra garlic.', 'Turned out perfectly.', 'Good, but needed a bit more salt.', 'My new go-to recipe!'];

async function seed() {
  if (env.isProduction && !process.argv.includes('--force')) {
    throw new Error('Refusing to reset a production database. Run "npm run db:seed -- --force" if you really mean it.');
  }
  await syncDatabase({ reset: true });
  if (storage.driver === 'local') await fs.rm(path.join(__dirname, '..', '..', 'uploads', 'recipes'), { recursive: true, force: true });

  const categories = await Category.bulkCreate(CATEGORIES.map((name) => ({ name, slug: slugify(name) })));
  const categoryByName = Object.fromEntries(categories.map((c) => [c.name, c]));

  await User.create({ username: 'admin', email: env.admin.email, password: env.admin.password, fullName: 'Platform Admin', role: 'admin' });

  const cooks = {};
  for (const cook of COOKS) cooks[cook.username] = await User.create({ ...cook, password: 'Password123' });
  const cookList = Object.values(cooks);

  const recipes = [];
  for (const r of RECIPES) {
    const recipe = await Recipe.create({
      userId: cooks[r.author].id, title: r.title, description: r.description, instructions: r.steps,
      prepTimeMinutes: r.prep, cookTimeMinutes: r.cook, servings: r.servings, difficulty: r.difficulty,
      cuisine: r.cuisine, dietaryTags: r.diet,
      ...(await uploadSeedImage(r.image)),
    });
    await Ingredient.bulkCreate(parseIngredients(r.ingredients).map((ing, position) => ({ ...ing, position, recipeId: recipe.id })));
    await recipe.setCategories(r.categories.map((name) => categoryByName[name]));
    await recordActivity({ userId: recipe.userId, type: 'recipe_created', recipeId: recipe.id });
    recipes.push(recipe);
  }

  for (const follower of cookList) {
    for (const followed of cookList) {
      if (follower.id === followed.id) continue;
      await Follow.create({ followerId: follower.id, followingId: followed.id });
      await recordActivity({ userId: follower.id, type: 'user_followed', targetUserId: followed.id });
    }
  }

  let n = 0;
  for (const recipe of recipes) {
    for (const cook of cookList) {
      if (cook.id === recipe.userId || (recipe.id + cook.id) % 2 === 0) continue;
      const review = await Review.create({ recipeId: recipe.id, userId: cook.id, rating: 3 + ((recipe.id + cook.id) % 3), comment: COMMENTS[n++ % COMMENTS.length] });
      await recordActivity({ userId: cook.id, type: 'review_created', recipeId: recipe.id, reviewId: review.id });
      await Favorite.create({ userId: cook.id, recipeId: recipe.id });
      await recipe.increment('favoriteCount');
      await recordActivity({ userId: cook.id, type: 'recipe_favorited', recipeId: recipe.id });
    }
    await updateRecipeRating(recipe.id);
  }

  const collection = await Collection.create({ userId: cooks.green_bowl.id, name: 'Weeknight Dinners', description: 'Quick and easy meals' });
  for (const recipe of recipes.filter((r) => ['Chana Masala', 'Classic Spaghetti Carbonara'].includes(r.title))) {
    await CollectionRecipe.create({ collectionId: collection.id, recipeId: recipe.id });
  }

  console.log(`Seeded ${cookList.length} cooks, ${recipes.length} recipes, ${categories.length} categories.`);
  console.log(`Admin:  ${env.admin.email} / ${env.admin.password}`);
  console.log('Cooks:  maria@example.com, raj@example.com, lena@example.com, tom@example.com  (password: Password123)');
}

seed()
  .catch((err) => { console.error('Seed failed:', err); process.exitCode = 1; })
  .finally(() => sequelize.close());
