const env = require('../config/env');
const { sequelize } = require('../models');

async function syncDatabase({ reset = false } = {}) {
  if (reset) await sequelize.drop({ cascade: true });
  await sequelize.sync({ force: reset, alter: !reset });
}

module.exports = syncDatabase;

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  if (reset && env.isProduction && !process.argv.includes('--force')) {
    console.error('Refusing to reset a production database. Add --force if you really mean it.');
    process.exit(1);
  }
  syncDatabase({ reset })
    .then(() => console.log(reset ? 'Database reset.' : 'Database synced.'))
    .catch((err) => { console.error('Sync failed:', err.message); process.exitCode = 1; })
    .finally(() => sequelize.close());
}
