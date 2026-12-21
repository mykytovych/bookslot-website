import { createHash, randomBytes } from 'node:crypto';
import { config } from './config.js';
import { db } from './db.js';
import { forbidden, unauthorized } from './errors.js';

const cookieName = 'bookslot_session';
const cookieOptions = { httpOnly: true, sameSite: 'strict', path: '/' };
const sessionMs = config.sessionDays * 24 * 60 * 60 * 1000;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function readToken(req) {
  const cookies = (req.headers.cookie ?? '').split(/;\s*/);
  return cookies.find((c) => c.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
}

/** The user as the API shows it: the stored file name stays on the server. */
export const toPublicUser = ({ id, name, email, phone, role, photo }) => ({
  id,
  name,
  email,
  phone,
  role,
  // The version changes with every upload, so the browser does not show an old photo
  photoUrl: photo ? `/api/profile/photo?v=${photo.slice(0, 8)}` : null,
});

export function startSession(res, userId) {
  const token = randomBytes(32).toString('hex');
  const now = new Date();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString());
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    userId,
    new Date(now.getTime() + sessionMs).toISOString(),
  );
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionMs });
}

export function endSession(req, res) {
  const token = readToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  res.clearCookie(cookieName, cookieOptions);
}

export function loadUser(req, res, next) {
  const token = readToken(req);
  if (token) {
    req.user = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.phone, u.role, u.photo
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`,
      )
      .get(hashToken(token), new Date().toISOString());
  }
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) throw unauthorized();
  next();
}

export const requireRole = (role) => (req, res, next) => {
  if (!req.user) throw unauthorized();
  if (req.user.role !== role) throw forbidden();
  next();
};
