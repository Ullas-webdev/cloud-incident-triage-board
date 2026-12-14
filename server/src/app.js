import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import incidentRoutes from './routes/incidents.js';

const defaultOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173'
];

export function createApp({ getReadyState = () => mongoose.connection.readyState } = {}) {
  const app = express();
  const allowedOrigins = process.env.CLIENT_ORIGIN
    ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : defaultOrigins;

  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (_req, res) => {
    const connected = getReadyState() === 1;
    res.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'degraded',
      database: connected ? 'connected' : 'disconnected'
    });
  });

  app.use('/api/incidents', incidentRoutes);

  app.use((error, _req, res, _next) => {
    console.error(error.message);

    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Malformed JSON request body.' });
    }

    if (error.type === 'entity.too.large') {
      return res.status(413).json({ message: 'Request payload is too large.' });
    }

    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors || {})[0]?.message;
      return res.status(400).json({
        message: firstMessage || 'One or more incident fields are invalid.'
      });
    }

    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid incident field value.' });
    }

    return res.status(500).json({ message: 'Something went wrong. Please try again.' });
  });

  return app;
}
