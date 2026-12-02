require('dotenv').config({ quiet: true });

const isTest = process.env.NODE_ENV === 'test';
const isProduction = process.env.NODE_ENV === 'production';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest,
  isProduction,
  port: Number(process.env.PORT) || 3000,
  corsOrigin: process.env.CORS_ORIGIN || '*',

  databaseUrl: isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL,
  dbSsl: process.env.DB_SSL === 'true',

  jwtSecret: process.env.JWT_SECRET || (isTest ? 'test-secret' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  requireUserApproval: process.env.REQUIRE_USER_APPROVAL === 'true',
  httpsOnly: process.env.HTTPS_ONLY === 'true',

  aws: {
    region: process.env.AWS_REGION || 'ap-south-1',
    bucket: isTest ? '' : process.env.AWS_S3_BUCKET || '',
    publicUrl: process.env.AWS_S3_PUBLIC_URL || '',
  },

  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@recipes.local',
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
  },
};

if (!env.databaseUrl) throw new Error(`${isTest ? 'TEST_DATABASE_URL' : 'DATABASE_URL'} is not set (see .env.example)`);
if (!env.jwtSecret) throw new Error('JWT_SECRET is not set (see .env.example)');
if (isProduction && (env.jwtSecret.length < 32 || env.jwtSecret.startsWith('change-me'))) {
  throw new Error('JWT_SECRET must be a random string of at least 32 characters in production');
}

module.exports = env;
