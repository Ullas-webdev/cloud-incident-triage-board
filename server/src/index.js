import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import incidentRoutes from './routes/incidents.js';

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});
app.use('/api/incidents', incidentRoutes);
app.use((error, _req, res, _next) => {
  console.error(error.message);

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      message: 'One or more incident fields are invalid.'
    });
  }

  return res.status(500).json({
    message: 'Something went wrong. Please try again.'
  });
});

async function start() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing. Copy server/.env.example to server/.env.');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  app.listen(port, () => console.log(`SignalDesk API listening on http://localhost:${port}`));
}

start().catch((error) => {
  console.error(`Could not start API: ${error.message}`);
  process.exit(1);
});
