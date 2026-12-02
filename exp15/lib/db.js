// Database + secrets
// - MONGODB_URI set (MongoDB Atlas in the cloud) → connect to it
// - not set (local development) → start a local MongoDB that keeps data in ./.data/db
// - production REQUIRES both MONGODB_URI and JWT_SECRET
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isProd = process.env.NODE_ENV === 'production';
let localServer = null;

export async function connectDB() {
  let uri = process.env.MONGODB_URI;
  if (!uri) {
    if (isProd) throw new Error('MONGODB_URI is required in production (MongoDB Atlas connection string)');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.join(ROOT, '.data', 'db');
    fs.mkdirSync(dbPath, { recursive: true });
    localServer = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger', port: Number(process.env.LOCAL_MONGO_PORT || 27115) },
    });
    uri = localServer.getUri('wdigai');
    console.log(`[db] MONGODB_URI not set → local MongoDB (data in ${dbPath})`);
  }
  await mongoose.connect(uri, { dbName: 'wdigai', serverSelectionTimeoutMS: 15000 });
  console.log(`[db] connected to ${mongoose.connection.name}${process.env.MONGODB_URI ? ' (remote)' : ''}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (localServer) await localServer.stop({ doCleanup: false });
}

export function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (isProd) throw new Error('JWT_SECRET must be set in production');
  const file = path.join(ROOT, '.data', 'jwt-secret');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, crypto.randomBytes(48).toString('hex'));
  }
  return fs.readFileSync(file, 'utf8').trim();
}
