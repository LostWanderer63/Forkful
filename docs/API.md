# Recipe Platform — API Reference

Base URL: `http://localhost:3000/api`

## Conventions

**Authentication** — send the JWT from register/login in every protected request:

```
Authorization: Bearer <token>
```

| Symbol | Meaning |
| --- | --- |
| 🔓 | Public |
| 👤 | Optional auth (response has extra fields when logged in) |
| 🔐 | Login required |
| 🛡️ | Admin only |

**Success response**

```json
{ "success": true, "data": { ... } }
```

**Paginated response** — every list accepts `?page=1&limit=12` (max `limit` 100)

```json
{ "success": true, "data": [ ... ], "pagination": { "page": 1, "limit": 12, "total": 40, "totalPages": 4 } }
```

**Error response**

```json
{ "success": false, "error": { "message": "Validation failed", "details": [ { "field": "title", "message": "Too small: expected string to have >=3 characters" } ] } }
```

| Status | When |
| --- | --- |
| 400 | Invalid input (see `details`) |
| 401 | Missing / invalid / expired token |
| 403 | Logged in but not allowed (not the owner, not admin, banned, pending) |
| 404 | Not found (also used for hidden content: removed recipes, private collections, banned users) |
| 409 | Duplicate (email taken, already favorited, already reviewed, …) |

---

## Contents

1. [Auth](#1-auth)
2. [Users & profiles](#2-users--profiles)
3. [Recipes](#3-recipes)
4. [Search & filters](#4-search--filters)
5. [Reviews & ratings](#5-reviews--ratings)
6. [Favorites](#6-favorites)
7. [Collections](#7-collections)
8. [Follow & activity feed](#8-follow--activity-feed)
9. [Categories & meta](#9-categories--meta)
10. [Admin](#10-admin)

---

## 1. Auth

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | 🔓 | Create account |
| POST | `/auth/login` | 🔓 | Log in, get JWT |
| GET | `/auth/me` | 🔐 | Current account |

Both register and login are rate-limited to 50 requests / 15 min per IP.

### POST `/auth/register`

```json
{ "username": "chef_anna", "email": "anna@example.com", "password": "Password123", "fullName": "Anna Smith" }
```

- `username` 3–30 chars, letters/numbers/underscore — unique
- `email` valid email — unique
- `password` min 8 chars
- `fullName` optional

**201**

```json
{ "success": true, "data": { "user": { "id": 6, "username": "chef_anna", "email": "anna@example.com", "role": "user", "status": "active", ... }, "token": "eyJhbGciOi..." } }
```

If `REQUIRE_USER_APPROVAL=true`, the user is created with `status: "pending"`, **no token** is returned, and login is blocked until an admin approves the account.

### POST `/auth/login`

```json
{ "email": "anna@example.com", "password": "Password123" }
```

`email` also accepts the username. Returns `{ user, token }`. Banned users get **403** with the ban reason; pending users get **403**.

### GET `/auth/me` 🔐

Returns the logged-in user (password is never included in any response).

---

## 2. Users & profiles

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/users/me` | 🔐 | My profile + stats |
| PATCH | `/users/me` | 🔐 | Update personal info |
| PATCH | `/users/me/password` | 🔐 | Change password |
| POST | `/users/me/avatar` | 🔐 | Upload avatar (multipart) |
| GET | `/users?search=` | 🔓 | Find cooks |
| GET | `/users/:id` | 👤 | Public profile |
| GET | `/users/:id/recipes` | 👤 | Recipes they contributed |
| GET | `/users/:id/favorites` | 🔓 | Recipes they saved |
| GET | `/users/:id/collections` | 👤 | Their collections |
| GET | `/users/:id/followers` | 🔓 | Followers |
| GET | `/users/:id/following` | 🔓 | Who they follow |
| GET | `/users/:id/activity` | 🔓 | Their activity |
| POST | `/users/:id/follow` | 🔐 | Follow |
| DELETE | `/users/:id/follow` | 🔐 | Unfollow |

### GET `/users/me` 🔐

```json
{
  "success": true,
  "data": {
    "id": 2, "username": "chef_maria", "email": "maria@example.com", "fullName": "Maria Rossi",
    "bio": "Italian home cook.", "location": "Bologna", "avatarUrl": null, "role": "user", "status": "active",
    "recipeCount": 3, "followerCount": 3, "followingCount": 3, "favoriteCount": 4,
    "createdAt": "2026-12-02T07:00:00.000Z", "updatedAt": "2026-12-02T07:00:00.000Z"
  }
}
```

### PATCH `/users/me` 🔐

Any subset of `username`, `email`, `fullName`, `bio` (≤500), `location`. Unknown fields (e.g. `role`) are rejected with 400.

### PATCH `/users/me/password` 🔐

```json
{ "currentPassword": "Password123", "newPassword": "NewPassword456" }
```

### POST `/users/me/avatar` 🔐

`multipart/form-data` with field **`avatar`** (JPEG/PNG/WEBP/GIF, ≤5 MB). Returns the updated user with `avatarUrl`. The old avatar file is deleted.

### GET `/users/:id` 👤

Public profile with `recipeCount`, `followerCount`, `followingCount`, `favoriteCount`. When logged in, also `isFollowing` (you follow them) and `followsYou`.

### GET `/users/:id/recipes` 👤

Paginated recipe cards. The owner and admins also see the user's **removed** recipes (`status: "removed"`).

### GET `/users/:id/collections` 👤

Public collections only — the owner also sees private ones. Each has `recipeCount` and `coverImageUrl` (also on `GET /collections`).

### GET `/users/:id/followers` · `/users/:id/following`

```json
{ "data": [ { "id": 3, "username": "spicy_raj", "fullName": "Raj Patel", "avatarUrl": null, "bio": "...", "followedAt": "..." } ], "pagination": { ... } }
```

### POST `/users/:id/follow` 🔐

**201** `{ "success": true, "message": "You are now following spicy_raj" }` · **400** following yourself · **409** already following.

### DELETE `/users/:id/follow` 🔐

**200** unfollowed · **404** not following.

---

## 3. Recipes

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/recipes` | 🔓 | Browse / search / filter (see §4) |
| GET | `/recipes/:id` | 👤 | Recipe details |
| POST | `/recipes` | 🔐 | Create (JSON or multipart with image) |
| PATCH | `/recipes/:id` | 🔐 owner/admin | Partial update |
| DELETE | `/recipes/:id` | 🔐 owner/admin | Delete |
| PUT | `/recipes/:id/image` | 🔐 owner/admin | Upload / replace image |
| DELETE | `/recipes/:id/image` | 🔐 owner/admin | Remove image |

### Recipe fields

| Field | Type | Rules |
| --- | --- | --- |
| `title` | string | 3–150, required |
| `description` | string | ≤2000 |
| `ingredients` | array | ≥1. Each item `"butter"` **or** `{ "name": "spaghetti", "quantity": "200", "unit": "g" }` |
| `instructions` | string[] | ≥1 ordered steps |
| `prepTimeMinutes` | int | ≥0, required |
| `cookTimeMinutes` | int | ≥0, required |
| `servings` | int | ≥1, required |
| `difficulty` | enum | `easy` · `medium` · `hard` |
| `cuisine` | string | ≤60 |
| `dietaryTags` | enum[] | `vegetarian`, `vegan`, `gluten-free`, `dairy-free`, `nut-free`, `keto`, `low-carb`, `high-protein`, `pescatarian`, `halal` |
| `categoryIds` | int[] | ≤10, must exist (see `GET /categories`) |

`totalTimeMinutes` is calculated automatically (prep + cook).

### POST `/recipes` 🔐 — JSON

```json
{
  "title": "Garlic Butter Pasta",
  "description": "Quick weeknight pasta",
  "ingredients": [{ "name": "spaghetti", "quantity": "200", "unit": "g" }, { "name": "garlic", "quantity": "4", "unit": "cloves" }, "butter"],
  "instructions": ["Boil pasta", "Melt butter with garlic", "Toss together"],
  "prepTimeMinutes": 5,
  "cookTimeMinutes": 15,
  "servings": 2,
  "difficulty": "easy",
  "cuisine": "Italian",
  "dietaryTags": ["vegetarian"],
  "categoryIds": [3]
}
```

### POST `/recipes` 🔐 — multipart (with image)

Send the same fields as form fields plus an **`image`** file. Array fields (`ingredients`, `instructions`, `dietaryTags`, `categoryIds`) must be **JSON strings**:

```bash
curl -X POST http://localhost:3000/api/recipes \
  -H "Authorization: Bearer $TOKEN" \
  -F title="Garlic Butter Pasta" -F prepTimeMinutes=5 -F cookTimeMinutes=15 -F servings=2 -F difficulty=easy \
  -F 'ingredients=["spaghetti","garlic","butter"]' \
  -F 'instructions=["Boil pasta","Toss with garlic butter"]' \
  -F 'dietaryTags=["vegetarian"]' \
  -F image=@pasta.jpg
```

**201** — full recipe (same shape as `GET /recipes/:id`).

### GET `/recipes/:id` 👤

```json
{
  "success": true,
  "data": {
    "id": 1, "title": "Classic Spaghetti Carbonara", "description": "...",
    "instructions": ["Boil the spaghetti...", "..."],
    "prepTimeMinutes": 10, "cookTimeMinutes": 15, "totalTimeMinutes": 25, "servings": 4,
    "difficulty": "medium", "cuisine": "Italian", "dietaryTags": [],
    "imageUrl": "https://my-bucket.s3.ap-south-1.amazonaws.com/recipes/1733123-ab12.jpg",
    "status": "published", "statusReason": null,
    "avgRating": 4.5, "ratingCount": 2, "favoriteCount": 2,
    "userId": 2,
    "author": { "id": 2, "username": "chef_maria", "fullName": "Maria Rossi", "avatarUrl": null },
    "categories": [{ "id": 3, "name": "Dinner", "slug": "dinner" }],
    "ingredients": [{ "id": 1, "name": "spaghetti", "quantity": "400", "unit": "g" }],
    "isFavorited": false,
    "myReview": null,
    "createdAt": "...", "updatedAt": "..."
  }
}
```

`isFavorited` and `myReview` are filled when logged in. Removed recipes return **404** to everyone except the author and admins.

### PATCH `/recipes/:id` 🔐

Send only fields you want to change — omitted fields stay the same. Sending `ingredients` or `categoryIds` replaces the whole list. Multipart with a new `image` replaces the photo; `removeImage: true` deletes it.

### DELETE `/recipes/:id` 🔐

Deletes the recipe with its ingredients, reviews, favorites, collection entries and image.

### PUT `/recipes/:id/image` 🔐

Multipart field **`image`**. Returns `{ "imageUrl": "..." }`.

---

## 4. Search & filters

`GET /recipes` — all parameters are optional and can be combined.

| Param | Example | Behaviour |
| --- | --- | --- |
| `q` | `q=pasta` | Keyword: case-insensitive partial match on title, description, cuisine **and ingredient names** |
| `ingredients` | `ingredients=garlic,butter` | Recipe must contain **all** listed ingredients |
| `category` | `category=desserts,baking` | Category slugs — **any** match |
| `diet` | `diet=vegan,gluten-free` | Recipe must have **all** tags |
| `difficulty` | `difficulty=easy,medium` | Any of the listed levels |
| `maxPrepTime` | `maxPrepTime=15` | Prep time ≤ N minutes |
| `maxTotalTime` | `maxTotalTime=30` | Prep + cook ≤ N minutes |
| `minRating` | `minRating=4` | Average rating ≥ N |
| `cuisine` | `cuisine=italian` | Exact cuisine (case-insensitive) |
| `author` | `author=2` | Recipes by user id |
| `sort` | `sort=rating` | `newest` (default) · `oldest` · `rating` · `popular` (favorites) · `quickest` |
| `page`, `limit` | `page=2&limit=12` | Pagination |

Only published recipes from non-banned users are returned. When a token is sent, each card also includes `isFavorited` (same for user recipe/favorite lists and collections).

```
GET /api/recipes?q=curry&diet=vegan&maxTotalTime=45&sort=rating
```

```json
{
  "success": true,
  "data": [
    {
      "id": 4, "title": "Chana Masala", "description": "...", "imageUrl": null,
      "prepTimeMinutes": 10, "cookTimeMinutes": 30, "totalTimeMinutes": 40, "servings": 4,
      "difficulty": "easy", "cuisine": "Indian", "dietaryTags": ["vegetarian", "vegan", "gluten-free", "dairy-free"],
      "avgRating": 4.5, "ratingCount": 2, "favoriteCount": 2, "status": "published",
      "author": { "id": 3, "username": "spicy_raj", "fullName": "Raj Patel", "avatarUrl": null },
      "categories": [{ "id": 2, "name": "Lunch", "slug": "lunch" }, { "id": 3, "name": "Dinner", "slug": "dinner" }]
    }
  ],
  "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

---

## 5. Reviews & ratings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/recipes/:id/reviews` | 👤 | Reviews + rating breakdown |
| POST | `/recipes/:id/reviews` | 🔐 | Rate & review |
| PATCH | `/reviews/:id` | 🔐 author/admin | Edit review |
| DELETE | `/reviews/:id` | 🔐 author/admin | Delete review |

Rules: one review per user per recipe (409 otherwise); you can't review your own recipe (400). Every change recalculates the recipe's `avgRating` and `ratingCount`.

### POST `/recipes/:id/reviews` 🔐

```json
{ "rating": 5, "comment": "Added chili flakes — amazing!" }
```

`rating` 1–5 required, `comment` optional (≤2000).

**201**

```json
{ "success": true, "data": { "id": 12, "recipeId": 4, "userId": 2, "rating": 5, "comment": "...", "user": { "id": 2, "username": "chef_maria", "fullName": "Maria Rossi", "avatarUrl": null }, "createdAt": "..." } }
```

### GET `/recipes/:id/reviews`

```json
{
  "success": true,
  "data": [ { "id": 12, "rating": 5, "comment": "...", "user": { ... }, "createdAt": "..." } ],
  "summary": { "avgRating": 4.5, "ratingCount": 2, "distribution": { "4": 1, "5": 1 } },
  "pagination": { ... }
}
```

---

## 6. Favorites

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/favorites` | 🔐 | My saved recipes (newest saved first) |
| POST | `/favorites/:recipeId` | 🔐 | Save |
| DELETE | `/favorites/:recipeId` | 🔐 | Unsave |

`POST` → **201** · **409** if already saved. `DELETE` → **404** if not saved. Updates `favoriteCount` on the recipe.

---

## 7. Collections

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/collections` | 🔐 | My collections (`?recipeId=` adds `containsRecipe`) |
| POST | `/collections` | 🔐 | Create |
| GET | `/collections/:id` | 👤 | Collection with recipes |
| PATCH | `/collections/:id` | 🔐 owner | Update |
| DELETE | `/collections/:id` | 🔐 owner | Delete (recipes are kept) |
| POST | `/collections/:id/recipes` | 🔐 owner | Add recipe |
| DELETE | `/collections/:id/recipes/:recipeId` | 🔐 owner | Remove recipe |

### POST `/collections` 🔐

```json
{ "name": "Weeknight Dinners", "description": "Fast and easy", "isPublic": true }
```

Names are unique per user (409). Private collections (`isPublic: false`) return 404 to everyone but the owner.

### POST `/collections/:id/recipes` 🔐

```json
{ "recipeId": 4 }
```

### GET `/collections/:id`

```json
{
  "success": true,
  "data": {
    "id": 1, "name": "Weeknight Dinners", "description": "...", "isPublic": true, "userId": 4, "recipeCount": 2,
    "owner": { "id": 4, "username": "green_bowl", "fullName": "Lena Green", "avatarUrl": null },
    "recipes": [ { "...recipe card..." } ]
  }
}
```

---

## 8. Follow & activity feed

Follow / unfollow endpoints are in [§2](#2-users--profiles).

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/feed` | 🔐 | Activity from users I follow |
| GET | `/users/:id/activity` | 🔓 | One user's activity |

Activity types:

| `type` | Filled fields |
| --- | --- |
| `recipe_created` | `recipe` |
| `review_created` | `recipe`, `review` |
| `recipe_favorited` | `recipe` |
| `user_followed` | `targetUser` |

```json
{
  "success": true,
  "data": [
    {
      "id": 88, "type": "review_created", "createdAt": "...",
      "actor": { "id": 3, "username": "spicy_raj", "fullName": "Raj Patel", "avatarUrl": null },
      "recipe": { "id": 12, "title": "Gluten-Free Banana Bread", "imageUrl": null, "totalTimeMinutes": 65, "difficulty": "easy", "avgRating": 4, "ratingCount": 2, "status": "published" },
      "review": { "id": 20, "rating": 4, "comment": "Turned out perfectly." },
      "targetUser": null
    }
  ],
  "pagination": { ... }
}
```

Activities by banned users and about removed recipes are hidden. Unfavoriting or unfollowing removes the matching activity.

---

## 9. Categories & meta

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/categories` | 🔓 | All categories with `recipeCount` |
| POST | `/categories` | 🛡️ | Create `{ name, description? }` (slug auto-generated) |
| PATCH | `/categories/:id` | 🛡️ | Update |
| DELETE | `/categories/:id` | 🛡️ | Delete |
| GET | `/meta` | 🔓 | Everything needed to build filter UIs |
| GET | `/health` | 🔓 | Health check (for AWS load balancer) |

### GET `/meta`

```json
{
  "success": true,
  "data": {
    "categories": [{ "id": 1, "name": "Breakfast", "slug": "breakfast", "recipeCount": 2 }],
    "dietaryTags": ["vegetarian", "vegan", "gluten-free", "..."],
    "difficulties": ["easy", "medium", "hard"],
    "sorts": ["newest", "oldest", "rating", "popular", "quickest"],
    "cuisines": ["American", "French", "Indian", "Italian"]
  }
}
```

---

## 10. Admin

All endpoints require an **admin** token. Admins can't change their own account through these endpoints (prevents locking yourself out).

### Dashboard

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/stats` | Counts: users (total / pending / banned / new this week), recipes (published / removed / new), reviews, collections, storage driver |

### User management

| Method | Endpoint | Body | Description |
| --- | --- | --- | --- |
| GET | `/admin/users` | — | List. Query: `search`, `status` (`pending`/`active`/`banned`), `role`, `page`, `limit`. Pending users first |
| POST | `/admin/users/:id/approve` | — | Approve a pending user |
| POST | `/admin/users/:id/ban` | `{ "reason": "spam" }` (optional) | Ban — token stops working immediately, content hidden |
| POST | `/admin/users/:id/unban` | — | Restore |
| PATCH | `/admin/users/:id/status` | `{ "status": "banned", "reason": "..." }` | Set any status |
| PATCH | `/admin/users/:id/role` | `{ "role": "admin" }` | Promote / demote |
| DELETE | `/admin/users/:id` | — | Permanently delete user and all their content |

### Content moderation

| Method | Endpoint | Body | Description |
| --- | --- | --- | --- |
| GET | `/admin/recipes` | — | All recipes incl. removed. Query: `search` (title or author username), `status` |
| PATCH | `/admin/recipes/:id/status` | `{ "status": "removed", "reason": "Inappropriate" }` | Hide (author still sees it with the reason) — or `"published"` to restore |
| DELETE | `/admin/recipes/:id` | — | Permanently delete |
| GET | `/admin/reviews` | — | Latest reviews for moderation |
| DELETE | `/reviews/:id` | — | Admins may delete any review |
