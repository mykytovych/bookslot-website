import path from 'node:path';
import express from 'express';
import { loadUser } from './auth.js';
import { config } from './config.js';
import { errorHandler, notFound } from './errors.js';
import { apiDocsRouter } from './routes/api-docs.js';
import { authRouter } from './routes/auth.js';
import { bookingsRouter } from './routes/bookings.js';
import { mastersRouter } from './routes/masters.js';
import { profileRouter } from './routes/profile.js';
import { promoCodesRouter } from './routes/promo-codes.js';
import { servicesRouter } from './routes/services.js';

export const app = express();

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:",
  });
  next();
});
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', loadUser);
app.use('/api/auth', authRouter);
app.use('/api/profile', profileRouter);
app.use('/api/services', servicesRouter);
app.use('/api/masters', mastersRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/promo-codes', promoCodesRouter);

app.use('/api', () => {
  throw notFound('API endpoint');
});

app.use('/api-docs', apiDocsRouter);
app.use(express.static(path.join(config.root, 'public'), { extensions: ['html'] }));
app.use(errorHandler);
