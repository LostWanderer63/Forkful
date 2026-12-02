const request = require('supertest');
const app = require('../src/app');
const { sequelize, User } = require('../src/models');
const syncDatabase = require('../src/database/sync');

const api = request(app);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const recipePayload = (overrides = {}) => ({
  title: 'Garlic Butter Pasta',
  description: 'Quick weeknight pasta with garlic and parmesan',
  ingredients: [{ name: 'spaghetti', quantity: 200, unit: 'g' }, { name: 'garlic', quantity: '4', unit: 'cloves' }, 'butter'],
  instructions: ['Boil pasta', 'Melt butter with garlic', 'Toss together'],
  prepTimeMinutes: 5,
  cookTimeMinutes: 15,
  servings: 2,
  difficulty: 'easy',
  cuisine: 'Italian',
  dietaryTags: ['vegetarian'],
  ...overrides,
});

let alice; let bob; let admin; let categoryId;
const auth = (user) => ({ Authorization: `Bearer ${user.token}` });

async function registerUser(username) {
  const res = await api.post('/api/auth/register').send({ username, email: `${username}@test.com`, password: 'Password123', fullName: username });
  expect(res.status).toBe(201);
  return { ...res.body.data.user, token: res.body.data.token };
}

beforeAll(async () => {
  await syncDatabase({ reset: true });
  alice = await registerUser('alice');
  bob = await registerUser('bob');
  await User.create({ username: 'root', email: 'root@test.com', password: 'AdminPass1', role: 'admin' });
  const res = await api.post('/api/auth/login').send({ email: 'root@test.com', password: 'AdminPass1' });
  admin = { ...res.body.data.user, token: res.body.data.token };
});

afterAll(() => sequelize.close());

describe('Auth', () => {
  test('rejects duplicate email and invalid input', async () => {
    expect((await api.post('/api/auth/register').send({ username: 'alice2', email: 'alice@test.com', password: 'Password123' })).status).toBe(409);
    const bad = await api.post('/api/auth/register').send({ username: 'x', email: 'nope', password: '1' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.length).toBeGreaterThan(0);
  });

  test('logs in with email or username; wrong password fails', async () => {
    expect((await api.post('/api/auth/login').send({ email: 'alice', password: 'Password123' })).status).toBe(200);
    expect((await api.post('/api/auth/login').send({ email: 'ALICE@test.com', password: 'Password123' })).status).toBe(200);
    expect((await api.post('/api/auth/login').send({ email: 'alice@test.com', password: 'wrong' })).status).toBe(401);
  });

  test('protected routes need a valid token and never expose the password', async () => {
    expect((await api.get('/api/auth/me')).status).toBe(401);
    expect((await api.get('/api/auth/me').set('Authorization', 'Bearer junk')).status).toBe(401);
    const me = await api.get('/api/auth/me').set(auth(alice));
    expect(me.body.data.username).toBe('alice');
    expect(me.body.data.password).toBeUndefined();
  });
});

describe('Profiles', () => {
  test('update profile, change password, upload avatar', async () => {
    const updated = await api.patch('/api/users/me').set(auth(alice)).send({ bio: 'I love cooking', location: 'Pune' });
    expect(updated.body.data.bio).toBe('I love cooking');
    expect((await api.patch('/api/users/me').set(auth(alice)).send({ role: 'admin' })).status).toBe(400);

    expect((await api.patch('/api/users/me/password').set(auth(alice)).send({ currentPassword: 'bad', newPassword: 'NewPassword1' })).status).toBe(400);
    expect((await api.patch('/api/users/me/password').set(auth(alice)).send({ currentPassword: 'Password123', newPassword: 'Password123' })).status).toBe(200);

    const avatar = await api.post('/api/users/me/avatar').set(auth(alice)).attach('avatar', PNG, 'a.png');
    expect(avatar.body.data.avatarUrl).toMatch(/^\/uploads\/avatars\//);
    expect((await api.post('/api/users/me/avatar').set(auth(alice)).attach('avatar', Buffer.from('hi'), 'a.txt')).status).toBe(400);
  });
});

describe('Categories', () => {
  test('only admins can create categories', async () => {
    expect((await api.post('/api/categories').set(auth(alice)).send({ name: 'Dinner' })).status).toBe(403);
    const res = await api.post('/api/categories').set(auth(admin)).send({ name: 'Weeknight Dinner' });
    expect(res.status).toBe(201);
    expect(res.body.data.slug).toBe('weeknight-dinner');
    categoryId = res.body.data.id;
    await api.post('/api/categories').set(auth(admin)).send({ name: 'Desserts' });
    expect((await api.get('/api/categories')).body.data).toHaveLength(2);
  });
});

describe('Recipe CRUD', () => {
  let recipeId;

  test('create with JSON', async () => {
    const res = await api.post('/api/recipes').set(auth(alice)).send(recipePayload({ categoryIds: [categoryId] }));
    expect(res.status).toBe(201);
    recipeId = res.body.data.id;
    expect(res.body.data.ingredients[0]).toMatchObject({ name: 'spaghetti', quantity: '200', unit: 'g' });
    expect(res.body.data.ingredients).toHaveLength(3);
    expect(res.body.data.totalTimeMinutes).toBe(20);
    expect(res.body.data.categories[0].slug).toBe('weeknight-dinner');
    expect(res.body.data.author.username).toBe('alice');
  });

  test('create with multipart form + image', async () => {
    const fields = recipePayload({
      title: 'Vegan Chocolate Cake', difficulty: 'medium', dietaryTags: ['vegan', 'vegetarian'], cookTimeMinutes: 45, cuisine: 'American',
      ingredients: [{ name: 'flour' }, { name: 'cocoa powder' }, { name: 'sugar' }],
    });
    const req = api.post('/api/recipes').set(auth(bob)).attach('image', PNG, 'cake.png');
    for (const [key, value] of Object.entries(fields)) req.field(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
    const res = await req;
    expect(res.status).toBe(201);
    expect(res.body.data.imageUrl).toMatch(/^\/uploads\/recipes\/.+\.png$/);
  });

  test('validation errors', async () => {
    expect((await api.post('/api/recipes').set(auth(alice)).send({ title: 'x', ingredients: [], instructions: [] })).status).toBe(400);
    expect((await api.post('/api/recipes').set(auth(alice)).send(recipePayload({ categoryIds: [9999] }))).status).toBe(400);
    expect((await api.post('/api/recipes').set(auth(alice)).send(recipePayload({ dietaryTags: ['carnivore'] }))).status).toBe(400);
  });

  test('only the owner (or admin) can edit; partial update keeps other fields', async () => {
    expect((await api.patch(`/api/recipes/${recipeId}`).set(auth(bob)).send({ title: 'Hacked' })).status).toBe(403);
    const res = await api.patch(`/api/recipes/${recipeId}`).set(auth(alice)).send({ title: 'Garlic Butter Spaghetti', ingredients: ['spaghetti', 'garlic', 'butter', 'parmesan'] });
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Garlic Butter Spaghetti');
    expect(res.body.data.ingredients).toHaveLength(4);
    expect(res.body.data.categories).toHaveLength(1);
    expect(res.body.data.dietaryTags).toEqual(['vegetarian']);

    const image = await api.put(`/api/recipes/${recipeId}/image`).set(auth(alice)).attach('image', PNG, 'x.png');
    expect(image.body.data.imageUrl).toMatch(/^\/uploads\//);
    expect((await api.delete(`/api/recipes/${recipeId}/image`).set(auth(alice))).status).toBe(200);
  });

  test('delete', async () => {
    const { body } = await api.post('/api/recipes').set(auth(alice)).send(recipePayload({ title: 'Temp recipe' }));
    expect((await api.delete(`/api/recipes/${body.data.id}`).set(auth(bob))).status).toBe(403);
    expect((await api.delete(`/api/recipes/${body.data.id}`).set(auth(alice))).status).toBe(200);
    expect((await api.get(`/api/recipes/${body.data.id}`)).status).toBe(404);
  });
});

describe('Browse, search and filter', () => {
  beforeAll(async () => {
    await api.post('/api/recipes').set(auth(bob)).send(recipePayload({
      title: 'Chicken Tikka', cuisine: 'Indian', difficulty: 'hard', prepTimeMinutes: 60, cookTimeMinutes: 30,
      dietaryTags: ['gluten-free'], ingredients: ['chicken', 'yogurt', 'garam masala'], categoryIds: [categoryId],
    }));
  });

  const list = async (query) => {
    const res = await api.get(`/api/recipes${query}`);
    expect(res.status).toBe(200);
    return res.body;
  };
  const titles = (body) => body.data.map((r) => r.title);

  test('pagination', async () => {
    const body = await list('?limit=2&page=1');
    expect(body.data).toHaveLength(2);
    expect(body.pagination).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });
  });

  test('keyword search covers title, partial words and ingredients', async () => {
    expect(titles(await list('?q=chocolate'))).toEqual(['Vegan Chocolate Cake']);
    expect(titles(await list('?q=spag'))).toEqual(['Garlic Butter Spaghetti']);
    expect(titles(await list('?q=yogurt'))).toEqual(['Chicken Tikka']);
  });

  test('ingredient search requires every listed ingredient', async () => {
    expect((await list('?ingredients=garlic,butter')).data).toHaveLength(1);
    expect((await list('?ingredients=garlic,chicken')).data).toHaveLength(0);
  });

  test('category, diet, difficulty, time, cuisine filters and sorting', async () => {
    expect((await list('?category=weeknight-dinner')).data).toHaveLength(2);
    expect(titles(await list('?diet=vegan'))).toEqual(['Vegan Chocolate Cake']);
    expect((await list('?diet=vegetarian,vegan')).data).toHaveLength(1);
    expect((await list('?difficulty=easy,medium')).data).toHaveLength(2);
    expect((await list('?maxPrepTime=10')).data).toHaveLength(2);
    expect((await list('?maxTotalTime=25')).data).toHaveLength(1);
    expect((await list('?cuisine=indian')).data).toHaveLength(1);
    expect((await list('?sort=quickest')).data[0].totalTimeMinutes).toBe(20);
    expect((await api.get('/api/recipes?diet=meaty')).status).toBe(400);
  });
});

describe('Ratings and reviews', () => {
  let recipeId; let reviewId;
  beforeAll(async () => {
    recipeId = (await api.get('/api/recipes?q=spaghetti')).body.data[0].id;
  });

  test('cannot review own recipe; one review per user', async () => {
    expect((await api.post(`/api/recipes/${recipeId}/reviews`).set(auth(alice)).send({ rating: 5 })).status).toBe(400);
    const res = await api.post(`/api/recipes/${recipeId}/reviews`).set(auth(bob)).send({ rating: 4, comment: 'Tasty, add chili flakes!' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.username).toBe('bob');
    reviewId = res.body.data.id;
    expect((await api.post(`/api/recipes/${recipeId}/reviews`).set(auth(bob)).send({ rating: 3 })).status).toBe(409);
    expect((await api.post(`/api/recipes/${recipeId}/reviews`).set(auth(admin)).send({ rating: 9 })).status).toBe(400);
  });

  test('ratings are aggregated on the recipe', async () => {
    await api.post(`/api/recipes/${recipeId}/reviews`).set(auth(admin)).send({ rating: 1 });
    let recipe = (await api.get(`/api/recipes/${recipeId}`).set(auth(bob))).body.data;
    expect(recipe).toMatchObject({ avgRating: 2.5, ratingCount: 2 });
    expect(recipe.myReview.rating).toBe(4);

    expect((await api.patch(`/api/reviews/${reviewId}`).set(auth(alice)).send({ rating: 1 })).status).toBe(403);
    await api.patch(`/api/reviews/${reviewId}`).set(auth(bob)).send({ rating: 5 });
    recipe = (await api.get(`/api/recipes/${recipeId}`)).body.data;
    expect(recipe.avgRating).toBe(3);

    const reviews = await api.get(`/api/recipes/${recipeId}/reviews`);
    expect(reviews.body.data).toHaveLength(2);
    expect(reviews.body.summary.distribution).toEqual({ 1: 1, 5: 1 });
    expect((await api.get('/api/recipes?minRating=3')).body.data.map((r) => r.id)).toContain(recipeId);
  });
});

describe('Favorites and collections', () => {
  let recipeId; let collectionId;
  beforeAll(async () => {
    recipeId = (await api.get('/api/recipes?q=chocolate')).body.data[0].id;
  });

  test('favorite and unfavorite', async () => {
    expect((await api.post(`/api/favorites/${recipeId}`).set(auth(alice))).status).toBe(201);
    expect((await api.post(`/api/favorites/${recipeId}`).set(auth(alice))).status).toBe(409);
    expect((await api.get('/api/favorites').set(auth(alice))).body.data.map((r) => r.id)).toEqual([recipeId]);
    expect((await api.get(`/api/recipes/${recipeId}`).set(auth(alice))).body.data).toMatchObject({ isFavorited: true, favoriteCount: 1 });
    expect((await api.get(`/api/users/${alice.id}/favorites`)).body.data).toHaveLength(1);

    expect((await api.delete(`/api/favorites/${recipeId}`).set(auth(alice))).status).toBe(200);
    expect((await api.delete(`/api/favorites/${recipeId}`).set(auth(alice))).status).toBe(404);
    await api.post(`/api/favorites/${recipeId}`).set(auth(alice));
  });

  test('collections CRUD and privacy', async () => {
    const created = await api.post('/api/collections').set(auth(alice)).send({ name: 'Desserts', description: 'Sweet stuff' });
    expect(created.status).toBe(201);
    collectionId = created.body.data.id;
    expect((await api.post('/api/collections').set(auth(alice)).send({ name: 'Desserts' })).status).toBe(409);

    expect((await api.post(`/api/collections/${collectionId}/recipes`).set(auth(alice)).send({ recipeId })).status).toBe(201);
    expect((await api.post(`/api/collections/${collectionId}/recipes`).set(auth(alice)).send({ recipeId })).status).toBe(409);
    expect((await api.post(`/api/collections/${collectionId}/recipes`).set(auth(bob)).send({ recipeId })).status).toBe(403);

    const collection = (await api.get(`/api/collections/${collectionId}`)).body.data;
    expect(collection.recipes).toHaveLength(1);
    expect(collection.owner.username).toBe('alice');
    expect((await api.get(`/api/collections?recipeId=${recipeId}`).set(auth(alice))).body.data[0].containsRecipe).toBe(true);

    await api.patch(`/api/collections/${collectionId}`).set(auth(alice)).send({ isPublic: false });
    expect((await api.get(`/api/collections/${collectionId}`).set(auth(bob))).status).toBe(404);
    expect((await api.get(`/api/users/${alice.id}/collections`).set(auth(bob))).body.data).toHaveLength(0);
    expect((await api.get(`/api/users/${alice.id}/collections`).set(auth(alice))).body.data).toHaveLength(1);

    expect((await api.delete(`/api/collections/${collectionId}/recipes/${recipeId}`).set(auth(alice))).status).toBe(200);
    expect((await api.delete(`/api/collections/${collectionId}`).set(auth(alice))).status).toBe(200);
  });
});

describe('Follow and activity feed', () => {
  test('follow, counts, feed, unfollow', async () => {
    expect((await api.post(`/api/users/${alice.id}/follow`).set(auth(alice))).status).toBe(400);
    expect((await api.post(`/api/users/${alice.id}/follow`).set(auth(bob))).status).toBe(201);
    expect((await api.post(`/api/users/${alice.id}/follow`).set(auth(bob))).status).toBe(409);

    const profile = (await api.get(`/api/users/${alice.id}`).set(auth(bob))).body.data;
    expect(profile).toMatchObject({ followerCount: 1, isFollowing: true, followsYou: false });
    expect((await api.get(`/api/users/${alice.id}/followers`)).body.data[0].username).toBe('bob');
    expect((await api.get(`/api/users/${bob.id}/following`)).body.data[0].username).toBe('alice');

    const feed = (await api.get('/api/feed').set(auth(bob))).body.data;
    const types = feed.map((a) => a.type);
    expect(types).toContain('recipe_created');
    expect(types).toContain('recipe_favorited');
    expect(feed.every((a) => a.actor.username === 'alice')).toBe(true);
    expect((await api.get('/api/feed').set(auth(alice))).body.data).toHaveLength(0);

    expect((await api.get(`/api/users/${alice.id}/activity`)).body.data.length).toBeGreaterThan(0);
    expect((await api.delete(`/api/users/${alice.id}/follow`).set(auth(bob))).status).toBe(200);
    expect((await api.get('/api/feed').set(auth(bob))).body.data).toHaveLength(0);
  });
});

describe('Admin', () => {
  test('non-admins are blocked', async () => {
    expect((await api.get('/api/admin/stats').set(auth(alice))).status).toBe(403);
  });

  test('stats and user search', async () => {
    expect((await api.get('/api/admin/stats').set(auth(admin))).body.data).toMatchObject({ totalUsers: 3, storageDriver: 'local' });
    expect((await api.get('/api/admin/users?search=ali').set(auth(admin))).body.data.map((u) => u.username)).toEqual(['alice']);
  });

  test('ban hides content and blocks access; unban restores it', async () => {
    expect((await api.post(`/api/admin/users/${admin.id}/ban`).set(auth(admin))).status).toBe(400);
    const ban = await api.post(`/api/admin/users/${bob.id}/ban`).set(auth(admin)).send({ reason: 'spam' });
    expect(ban.body.data).toMatchObject({ status: 'banned', statusReason: 'spam' });

    expect((await api.get('/api/auth/me').set(auth(bob))).status).toBe(403);
    const login = await api.post('/api/auth/login').send({ email: 'bob@test.com', password: 'Password123' });
    expect(login.status).toBe(403);
    expect(login.body.error.message).toMatch(/spam/);
    expect((await api.get('/api/recipes')).body.data.every((r) => r.author.username !== 'bob')).toBe(true);
    expect((await api.get(`/api/users/${bob.id}`)).status).toBe(404);

    await api.post(`/api/admin/users/${bob.id}/unban`).set(auth(admin));
    expect((await api.get('/api/auth/me').set(auth(bob))).status).toBe(200);
  });

  test('pending users must be approved', async () => {
    await User.update({ status: 'pending' }, { where: { id: bob.id } });
    expect((await api.post('/api/auth/login').send({ email: 'bob@test.com', password: 'Password123' })).status).toBe(403);
    expect((await api.get('/api/admin/users?status=pending').set(auth(admin))).body.data.map((u) => u.id)).toEqual([bob.id]);
    await api.post(`/api/admin/users/${bob.id}/approve`).set(auth(admin));
    expect((await api.post('/api/auth/login').send({ email: 'bob@test.com', password: 'Password123' })).status).toBe(200);
  });

  test('promote and demote', async () => {
    expect((await api.patch(`/api/admin/users/${bob.id}/role`).set(auth(admin)).send({ role: 'admin' })).body.data.role).toBe('admin');
    expect((await api.get('/api/admin/stats').set(auth(bob))).status).toBe(200);
    await api.patch(`/api/admin/users/${bob.id}/role`).set(auth(admin)).send({ role: 'user' });
    expect((await api.get('/api/admin/stats').set(auth(bob))).status).toBe(403);
  });

  test('remove, restore and delete recipes', async () => {
    const recipe = (await api.get('/api/recipes?q=chocolate')).body.data[0];
    const removed = await api.patch(`/api/admin/recipes/${recipe.id}/status`).set(auth(admin)).send({ status: 'removed', reason: 'Inappropriate' });
    expect(removed.body.data.status).toBe('removed');
    expect((await api.get(`/api/recipes/${recipe.id}`)).status).toBe(404);
    expect((await api.get(`/api/recipes/${recipe.id}`).set(auth(bob))).body.data).toMatchObject({ status: 'removed', statusReason: 'Inappropriate' });
    expect((await api.get('/api/admin/recipes?status=removed').set(auth(admin))).body.data).toHaveLength(1);
    expect((await api.get('/api/favorites').set(auth(alice))).body.data).toHaveLength(0);

    await api.patch(`/api/admin/recipes/${recipe.id}/status`).set(auth(admin)).send({ status: 'published' });
    expect((await api.get(`/api/recipes/${recipe.id}`)).status).toBe(200);

    expect((await api.delete(`/api/admin/recipes/${recipe.id}`).set(auth(admin))).status).toBe(200);
    expect((await api.get(`/api/recipes/${recipe.id}`).set(auth(admin))).status).toBe(404);
  });

  test('admin can search recipes by author and delete reviews and users', async () => {
    expect((await api.get('/api/admin/recipes?search=bob').set(auth(admin))).body.data.map((r) => r.title)).toEqual(['Chicken Tikka']);
    const bobReview = (await api.get('/api/admin/reviews').set(auth(admin))).body.data.find((r) => r.user.username === 'bob');
    expect((await api.delete(`/api/reviews/${bobReview.id}`).set(auth(admin))).status).toBe(200);

    expect((await api.delete(`/api/admin/users/${bob.id}`).set(auth(admin))).status).toBe(200);
    expect(await User.findByPk(bob.id)).toBeNull();
  });
});

describe('Misc', () => {
  test('health, meta and unknown routes', async () => {
    expect((await api.get('/api/health')).body.status).toBe('ok');
    const meta = (await api.get('/api/meta')).body.data;
    expect(meta.dietaryTags).toContain('vegan');
    expect(meta.cuisines).toContain('Italian');
    expect((await api.get('/api/nope')).status).toBe(404);
    expect((await api.get('/api/recipes/abc')).status).toBe(400);
  });
});
