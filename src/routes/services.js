import { Router } from 'express';
import { requireRole } from '../auth.js';
import { db } from '../db.js';
import { conflict, notFound } from '../errors.js';
import { boolean, idParam, integer, optional, text, validate } from '../validate.js';

export const servicesRouter = Router();

const columns = `id, name, description, duration_min AS durationMin, price, is_active AS isActive`;
const toService = (row) => ({ ...row, isActive: row.isActive === 1 });

const rules = {
  name: text({ min: 2, max: 60 }),
  description: optional(text({ max: 300 })),
  durationMin: integer({ min: 15, max: 240 }),
  price: integer({ min: 0, max: 100000 }),
};

function getService(id) {
  const row = db.prepare(`SELECT ${columns} FROM services WHERE id = ?`).get(id);
  if (!row) throw notFound('Service');
  return toService(row);
}

function checkNameIsFree(name, exceptId = 0) {
  if (db.prepare('SELECT 1 FROM services WHERE name = ? AND id <> ?').get(name, exceptId)) {
    throw conflict('SERVICE_NAME_TAKEN', 'A service with this name already exists');
  }
}

// Hidden services are listed for the admin only
servicesRouter.get('/', (req, res) => {
  const where = req.user?.role === 'admin' ? '' : 'WHERE is_active = 1';
  res.json(db.prepare(`SELECT ${columns} FROM services ${where} ORDER BY id`).all().map(toService));
});

servicesRouter.post('/', requireRole('admin'), (req, res) => {
  const input = validate(req.body, rules);
  checkNameIsFree(input.name);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO services (name, description, duration_min, price) VALUES (?, ?, ?, ?)')
    .run(input.name, input.description ?? '', input.durationMin, input.price);
  res.status(201).json(getService(lastInsertRowid));
});

servicesRouter.patch('/:id', requireRole('admin'), (req, res) => {
  const current = getService(idParam(req));
  const input = validate(req.body, {
    name: optional(rules.name),
    description: rules.description,
    durationMin: optional(rules.durationMin),
    price: optional(rules.price),
    isActive: optional(boolean),
  });
  const next = { ...current, ...input };
  checkNameIsFree(next.name, current.id);
  db.prepare(
    `UPDATE services SET name = ?, description = ?, duration_min = ?, price = ?, is_active = ?
     WHERE id = ?`,
  ).run(next.name, next.description, next.durationMin, next.price, Number(next.isActive), next.id);
  res.json(next);
});

// Existing bookings refer to the service, so it is hidden instead of removed
servicesRouter.delete('/:id', requireRole('admin'), (req, res) => {
  const { id } = getService(idParam(req));
  db.prepare('UPDATE services SET is_active = 0 WHERE id = ?').run(id);
  res.status(204).end();
});
