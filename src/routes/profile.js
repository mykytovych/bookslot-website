import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { requireUser, toPublicUser } from '../auth.js';
import { config } from '../config.js';
import { db } from '../db.js';
import { ApiError, notFound } from '../errors.js';
import { optional, phone, text, validate } from '../validate.js';

export const profileRouter = Router();
profileRouter.use(requireUser);

const parseUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxPhotoBytes, files: 1 },
}).single('photo');

function readPhoto(req, res, next) {
  parseUpload(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new ApiError(413, 'FILE_TOO_LARGE', 'The photo must be 2 MB or smaller'));
    }
    next(new ApiError(400, 'INVALID_UPLOAD', 'Send one file in the "photo" field'));
  });
}

// The file name and Content-Type come from the user, so only the content is trusted
function detectType(buffer) {
  if (buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  if (buffer.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg';
  return null;
}

const photoPath = (name) => path.join(config.uploadsDir, name);

function setPhoto(user, name) {
  db.prepare('UPDATE users SET photo = ? WHERE id = ?').run(name, user.id);
  if (user.photo) fs.rmSync(photoPath(user.photo), { force: true });
}

profileRouter.patch('/', (req, res) => {
  const input = validate(req.body, {
    name: optional(text({ min: 2, max: 50 })),
    phone: optional(phone),
  });
  const next = { ...req.user, ...input };
  db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(next.name, next.phone, next.id);
  res.json(toPublicUser(next));
});

profileRouter.put('/photo', readPhoto, (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'INVALID_UPLOAD', 'Send one file in the "photo" field');
  }
  const type = detectType(req.file.buffer);
  if (!type) throw new ApiError(415, 'UNSUPPORTED_FILE_TYPE', 'The photo must be a JPG or PNG file');

  const name = `${randomUUID()}.${type}`;
  fs.mkdirSync(config.uploadsDir, { recursive: true });
  fs.writeFileSync(photoPath(name), req.file.buffer);
  setPhoto(req.user, name);
  res.json(toPublicUser({ ...req.user, photo: name }));
});

profileRouter.get('/photo', (req, res, next) => {
  if (!req.user.photo) throw notFound('Photo');
  res.set('Cache-Control', 'private, no-cache');
  res.sendFile(req.user.photo, { root: config.uploadsDir }, (err) => {
    if (err && !res.headersSent) next(err.status === 404 ? notFound('Photo') : err);
  });
});

profileRouter.delete('/photo', (req, res) => {
  if (!req.user.photo) throw notFound('Photo');
  setPhoto(req.user, null);
  res.status(204).end();
});
