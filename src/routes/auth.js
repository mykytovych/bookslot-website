import { Router } from 'express';
import { endSession, requireUser, startSession, toPublicUser } from '../auth.js';
import { db } from '../db.js';
import { conflict, unauthorized } from '../errors.js';
import { hashPassword, verifyPassword } from '../password.js';
import { email, newPassword, phone, text, validate } from '../validate.js';

export const authRouter = Router();

const selectUser = db.prepare('SELECT id, name, email, phone, role, photo FROM users WHERE id = ?');

// Compared when the email is unknown, so both failures take the same time
const dummyHash = await hashPassword('no such user');

authRouter.post('/register', async (req, res) => {
  const input = validate(req.body, {
    name: text({ min: 2, max: 50 }),
    email,
    phone,
    password: newPassword,
  });
  const passwordHash = await hashPassword(input.password);

  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(input.email)) {
    throw conflict('EMAIL_TAKEN', 'This email is already registered');
  }
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO users (name, email, phone, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, 'client', ?)`,
    )
    .run(input.name, input.email, input.phone, passwordHash, new Date().toISOString());

  startSession(res, lastInsertRowid);
  res.status(201).json(toPublicUser(selectUser.get(lastInsertRowid)));
});

authRouter.post('/login', async (req, res) => {
  const input = validate(req.body, {
    email: text({ min: 1, max: 254 }),
    password: (value) => {
      if (typeof value !== 'string' || value === '') throw 'is required';
      if (value.length > 72) throw 'is too long';
      return value;
    },
  });
  const user = db
    .prepare('SELECT id, password_hash FROM users WHERE email = ?')
    .get(input.email.toLowerCase());
  const matches = await verifyPassword(input.password, user?.password_hash ?? dummyHash);
  if (!user || !matches) throw unauthorized('Wrong email or password');

  startSession(res, user.id);
  res.json(toPublicUser(selectUser.get(user.id)));
});

authRouter.post('/logout', (req, res) => {
  endSession(req, res);
  res.status(204).end();
});

authRouter.get('/me', requireUser, (req, res) => {
  res.json(toPublicUser(req.user));
});
