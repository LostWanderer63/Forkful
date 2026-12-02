# Forkful — Recipe Management & Sharing Platform

A REST API where people create, share and discover recipes — with search & filters, favorites,
collections, ratings & reviews, follows with an activity feed, and an admin dashboard.
A React frontend (Vite) is included to use every API feature in a browser.

**Stack:** Node.js · Express 5 · PostgreSQL · Sequelize · JWT · AWS S3 · Zod · Jest · React 19 + Vite

📖 **Full API reference: [docs/API.md](docs/API.md)**

---

## Features

| Area | What you can do |
| --- | --- |
| Auth & profiles | Register / log in (JWT), edit profile, avatar upload, change password, view anyone's recipes / favorites / collections |
| Recipes | Create with ingredients, steps, times, servings, difficulty, dietary tags, categories and a photo; edit / delete your own |
| Browse & search | Keyword search (title, description, cuisine, ingredients), "what's in my fridge" ingredient search, filters for category, diet, difficulty, prep / total time, rating; 5 sort orders; pagination |
| Favorites & collections | Save recipes; group them into public or private collections |
| Ratings & reviews | 1–5 stars + comment, one per user per recipe; averages kept up to date |
| Social | Follow cooks; feed of their new recipes, reviews, favorites and follows |
| Admin | Stats, approve / ban / unban / promote / delete users, remove / restore / delete recipes, moderate reviews, manage categories |

---

## Quick start

Requirements: **Node 18+** and **PostgreSQL 14+** running locally.

```bash
npm install
cp .env.example .env          # defaults work for a local Postgres
npm run db:create             # creates recipe_platform + recipe_platform_test
npm run db:seed               # tables + demo data with photos (resets the DB!)
npm run build                 # installs + builds the React app into client/dist
npm run dev                   # http://localhost:3000  (not 5000: macOS AirPlay uses it)
```

Open **http://localhost:3000** for the app. Demo accounts after seeding (in development the login page also has one-click demo buttons; build with `VITE_DEMO_LOGINS=true` to show them in production):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@recipes.local` | `Admin@12345` |
| Cook | `maria@example.com` (also `raj@`, `lena@`, `tom@`) | `Password123` |

Run the test suite (27 end-to-end API tests against the test database):

```bash
npm test
```

### Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Start with auto-reload (nodemon) |
| `npm start` | Start for production |
| `npm run build` | Build the React frontend into `client/dist` (served by Express) |
| `npm run client:dev` | React dev server with hot reload on http://localhost:5173 (proxies `/api` to :3000; run `npm run dev` too) |
| `npm run db:create` | Create the app and test databases |
| `npm run db:sync` | Create / alter tables to match the models (keeps data) |
| `npm run db:reset` | Drop and recreate all tables (**deletes data**) |
| `npm run db:seed` | Reset + load demo data |
| `npm test` | Run the API tests |

---

## Project structure

```
server.js                    entry point: connect DB, start server
src/
  app.js                     express app: security, routes, serves client/dist, error handler
  config/
    env.js                   all environment variables in one place
    database.js              Sequelize connection
    constants.js             dietary tags, difficulties, statuses ...
  models/                    one file per table + index.js with all relationships
  routes/                    URL -> middlewares -> controller   (one file per feature)
  controllers/               request handlers (one file per feature)
  validators/                zod schemas for request bodies / query strings
  middlewares/
    auth.js                  authenticate / optionalAuth / requireAdmin (JWT)
    validate.js              runs a zod schema on req.body / req.query
    upload.js                multer image upload + JSON field parsing for multipart
    errorHandler.js          turns any error into { success:false, error }
  services/
    storage.service.js       upload/delete images on S3 (or ./uploads in dev)
    recipe.service.js        shared recipe logic: visibility, ratings, activity feed
  utils/                     ApiError, pagination, small helpers
  database/                  create / sync / seed scripts
client/                      React frontend (Vite)
  src/api.js                 fetch wrapper: adds the JWT, throws API errors
  src/hooks.js               useApi(path, query) data-loading hook
  src/context/               AuthContext (logged-in user), ToastContext (messages)
  src/components/            RecipeCard, Stars, Modal, CollectionPicker, Header ...
  src/pages/                 one file per screen (Browse, RecipeDetail, RecipeForm, Profile, Admin ...)
  src/styles.css             all styles: design tokens at the top
  dist/                      production build (generated, not committed)
src/database/seed-images/    demo recipe photos (Wikimedia Commons, sources listed inside)
tests/api.test.js            end-to-end tests (Jest + Supertest)
docs/API.md                  API reference
```

**How a request flows** — e.g. `POST /api/recipes`:

```
routes/recipe.routes.js
  authenticate            -> verifies JWT, loads req.user
  upload.single('image')  -> multer reads the photo into memory
  parseJsonFields(...)    -> decodes JSON-string arrays from multipart forms
  validate({ body })      -> zod checks & cleans req.body (400 on failure)
  recipe.controller.createRecipe
      storage.uploadImage -> S3
      transaction: Recipe + Ingredients + categories + activity
errors at any step -> middlewares/errorHandler.js -> JSON error
```

---

## Database

```mermaid
erDiagram
  users ||--o{ recipes : writes
  users ||--o{ reviews : writes
  users ||--o{ collections : owns
  users ||--o{ favorites : saves
  users ||--o{ follows : "follower / following"
  users ||--o{ activities : does
  recipes ||--o{ ingredients : has
  recipes ||--o{ reviews : receives
  recipes }o--o{ categories : recipe_categories
  recipes ||--o{ favorites : ""
  collections }o--o{ recipes : collection_recipes
```

Design notes:

- **Counters on `recipes`** (`avg_rating`, `rating_count`, `favorite_count`) are updated when reviews / favorites change, so listing and sorting never needs aggregates.
- **Soft moderation**: admins set `recipes.status = 'removed'` instead of deleting, so the author can see why. Banned users' content is hidden everywhere by query filters.
- **Activity feed** is a table of events written at action time (`recipe_created`, `review_created`, `recipe_favorited`, `user_followed`). The feed is one indexed query: activities whose `user_id` is in the people I follow.
- Tables are created from the Sequelize models with `sequelize.sync()` — no migration files to keep the project simple. For a long-lived production DB, switch to `sequelize-cli` migrations.

---

## Image storage (AWS S3)

`src/services/storage.service.js` picks the driver from the environment:

- `AWS_S3_BUCKET` **set** → images are uploaded to S3 and the public S3 (or `AWS_S3_PUBLIC_URL` / CloudFront) URL is saved.
- `AWS_S3_BUCKET` **empty** → images are written to `./uploads` and served at `/uploads/...` (local dev, tests).

S3 setup:

1. Create a bucket (e.g. `forkful-images`) in your region.
2. Allow public reads for images only — a bucket policy for `s3:GetObject` on `arn:aws:s3:::forkful-images/recipes/*` and `arn:aws:s3:::forkful-images/avatars/*` (listing the bucket stays private). Or keep the bucket private behind CloudFront and set `AWS_S3_PUBLIC_URL`.
3. Give the app `s3:PutObject` and `s3:DeleteObject`. Preferred: create an IAM role for EC2 and attach it to the instance (EC2 → Actions → Security → Modify IAM role). The AWS SDK picks up the role automatically, so no access keys are stored anywhere. Access keys (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`) also work but are not needed on EC2.
4. Set `AWS_REGION` and `AWS_S3_BUCKET` in the environment.

---

## Deploying to AWS

### Option A: single EC2 instance with Docker Compose (what the live demo uses)

The app and PostgreSQL run as two containers on one instance (`docker-compose.yml`).

```bash
# on the instance (Amazon Linux 2023)
sudo dnf install -y docker git && sudo systemctl enable --now docker
sudo mkdir -p /usr/local/lib/docker/cli-plugins
sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 -o /usr/local/lib/docker/cli-plugins/docker-compose
sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
git clone https://github.com/LostWanderer63/Forkful.git && cd Forkful
cat > .env <<'ENV'
POSTGRES_PASSWORD=<random>
JWT_SECRET=<64+ random characters>
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=<strong password>
ENV
sudo docker compose up -d --build
sudo docker compose exec app node src/database/seed.js --force   # optional demo data (resets the DB)
```

Caddy sits in front of the app. With no `SITE_ADDRESS` it serves plain HTTP on port 80. For HTTPS, add to `.env`:

```
SITE_ADDRESS=3-25-152-249.sslip.io   # or your own domain pointing at the instance
HTTPS_ONLY=true
```

Caddy then gets and renews a Let's Encrypt certificate automatically (no domain purchase needed with sslip.io).
Open ports 80 and 443 in the instance's security group. To update: `git pull && sudo docker compose up -d --build`.

### Option B: Elastic Beanstalk + RDS

A simple, production-ready setup: **Elastic Beanstalk** (app) + **RDS PostgreSQL** (database) + **S3** (images).

1. **RDS** — create a PostgreSQL instance; note the endpoint. Allow inbound 5432 from the Beanstalk security group.
2. **S3** — create the bucket as described above.
3. **Elastic Beanstalk** — create a *Node.js* (or *Docker*, using the included `Dockerfile`) environment and deploy:
   ```bash
   eb init -p node.js forkful && eb create forkful-prod
   eb deploy
   ```
4. **Environment variables** (EB → Configuration → Software):
   ```
   NODE_ENV=production
   PORT=8080                      # EB's nginx proxies to 8080 on the Node platform
   DATABASE_URL=postgres://USER:PASSWORD@your-rds-endpoint:5432/recipe_platform
   DB_SSL=true
   JWT_SECRET=<long random string>
   AWS_REGION=ap-south-1
   AWS_S3_BUCKET=forkful-images
   CORS_ORIGIN=https://your-domain.com
   ```
5. Attach an instance role with S3 put/delete permissions on the bucket.
6. Health check path: `/api/health`.
7. Seed once if you want demo data: `eb ssh`, then `npm run db:seed` (this resets the DB).

Alternative: a single **EC2** instance running `node server.js` under `pm2` behind nginx works the same way with the variables above.

---

## Security

- Passwords hashed with bcrypt (model hook); never returned by the API.
- JWT auth; the user is re-loaded on every request so bans and role changes apply instantly.
- All input validated with zod; profile updates reject unknown fields (no self-promotion to admin).
- Helmet security headers, CORS allow-list, rate limiting on login / register.
- Upload type (JPEG / PNG / WEBP / GIF) and size (5 MB) limits.
- Hidden content (removed recipes, private collections, banned users) returns 404, not 403, so it can't be probed.
