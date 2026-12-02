const app = require('./src/app');
const env = require('./src/config/env');
const { sequelize } = require('./src/models');
const storage = require('./src/services/storage.service');

async function start() {
  await sequelize.authenticate();
  await sequelize.sync();

  const server = app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}  (API: /api, images: ${storage.driver})`);
    if (env.isProduction && storage.driver === 'local') {
      console.warn('Warning: images are saved on local disk. Set AWS_S3_BUCKET so uploads survive redeploys.');
    }
  });

  const shutdown = () => server.close(() => sequelize.close().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
