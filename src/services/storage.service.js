const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const env = require('../config/env');

const useS3 = Boolean(env.aws.bucket);
const s3 = useS3 ? new S3Client({ region: env.aws.region }) : null;
const LOCAL_DIR = path.join(__dirname, '..', '..', 'uploads');
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

function s3PublicUrl(key) {
  if (env.aws.publicUrl) return `${env.aws.publicUrl.replace(/\/$/, '')}/${key}`;
  return `https://${env.aws.bucket}.s3.${env.aws.region}.amazonaws.com/${key}`;
}

async function uploadImage(file, folder) {
  const key = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${EXTENSIONS[file.mimetype]}`;

  if (useS3) {
    await s3.send(new PutObjectCommand({
      Bucket: env.aws.bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
    }));
    return { key, url: s3PublicUrl(key) };
  }

  const filePath = path.join(LOCAL_DIR, key);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, file.buffer);
  return { key, url: `/uploads/${key}` };
}

async function deleteImage(key) {
  if (!key) return;
  try {
    if (useS3) await s3.send(new DeleteObjectCommand({ Bucket: env.aws.bucket, Key: key }));
    else await fs.unlink(path.join(LOCAL_DIR, key));
  } catch (err) {
    if (!env.isTest) console.warn(`Could not delete image ${key}: ${err.message}`);
  }
}

module.exports = { uploadImage, deleteImage, driver: useS3 ? 's3' : 'local' };
