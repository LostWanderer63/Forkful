require('dotenv').config({ quiet: true });
const { Client } = require('pg');

async function createDatabase(url) {
  if (!url) return;
  const dbName = new URL(url).pathname.slice(1);
  const serverUrl = new URL(url);
  serverUrl.pathname = '/postgres';

  const client = new Client({ connectionString: serverUrl.toString() });
  await client.connect();
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (!rowCount) await client.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
  console.log(rowCount ? `Database "${dbName}" already exists` : `Created database "${dbName}"`);
  await client.end();
}

(async () => {
  await createDatabase(process.env.DATABASE_URL);
  await createDatabase(process.env.TEST_DATABASE_URL);
})().catch((err) => { console.error(err.message); process.exitCode = 1; });
