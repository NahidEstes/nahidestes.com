import mongoose from "mongoose";
import { diagnostic } from "@/lib/diagnostics";

declare global { var mongooseCache: { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null } | undefined; }

const cache = global.mongooseCache ?? { conn: null, promise: null };
global.mongooseCache = cache;

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  if (cache.conn && cache.conn.connection.readyState === 1) return cache.conn;
  try {
    cache.promise ??= mongoose.connect(uri, { bufferCommands: false, autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 5000 });
    cache.conn = await cache.promise;
    return cache.conn;
  } catch {
    diagnostic("DATABASE_UNAVAILABLE");
    cache.conn = null;
    cache.promise = null;
    return null;
  }
}
