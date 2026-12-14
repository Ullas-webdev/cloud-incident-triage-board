import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';

const app = createApp();
const port = Number(process.env.PORT) || 5000;

async function start() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing. Copy server/.env.example to server/.env.');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  app.listen(port, () => console.log(`SignalDesk API listening on http://localhost:${port}`));
}

start().catch((error) => {
  console.error(`Could not start API: ${error.message}`);
  process.exit(1);
});
