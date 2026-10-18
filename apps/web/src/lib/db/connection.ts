import 'server-only';
import mongoose from 'mongoose';
import { env } from '../env';
const state = globalThis as typeof globalThis & { scottDb?: Promise<typeof mongoose> };
export async function connectDb() {
  if (!state.scottDb)
    state.scottDb = mongoose
      .connect(env().MONGODB_URI, {
        maxPoolSize: 10,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 3000,
        socketTimeoutMS: 5000,
        autoIndex: env().NODE_ENV !== 'production',
        bufferCommands: false,
      })
      .catch(() => {
        state.scottDb = undefined;
        throw new Error('DATABASE_UNAVAILABLE');
      });
  return state.scottDb;
}
