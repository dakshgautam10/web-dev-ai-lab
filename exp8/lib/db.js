// Database connection shared by Daksh's MongoDB experiments.
// - MONGODB_URI set (MongoDB Atlas) → connect to it, using this app's own database name
// - not set (local development) → start a local MongoDB that keeps data in ./.data/db
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let localServer = null;

export async function connectDB({ dbName, localPort }) {
  let uri = process.env.MONGODB_URI;
  if (!uri) {
    if (process.env.NODE_ENV === 'production') throw new Error('MONGODB_URI is required in production');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.join(ROOT, '.data', 'db');
    fs.mkdirSync(dbPath, { recursive: true });
    localServer = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', port: Number(process.env.LOCAL_MONGO_PORT || localPort) } });
    uri = localServer.getUri(dbName);
    console.log(`[db] MONGODB_URI not set → local MongoDB (data in ${dbPath})`);
  }
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 15000 });
  console.log(`[db] connected to ${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (localServer) await localServer.stop({ doCleanup: false });
}
