import { Router } from 'express';
import { requireRole } from '../auth.js';
import { db } from '../db.js';
import { conflict, notFound } from '../errors.js';
import { applyDiscount, getUsablePromo, usedCount } from '../promo.js';
import { localNow } from '../time.js';
import { date, id, idParam, integer, promoCode, validate } from '../validate.js';

export const promoCodesRouter = Router();

const selectPromos = `
  SELECT p.id, p.code, p.discount_percent AS discountPercent, p.expires_on AS expiresOn,
         p.max_uses AS maxUses, ${usedCount} AS used, p.is_active AS isActive
  FROM promo_codes p`;
const toPromo = (row) => ({ ...row, isActive: row.isActive === 1 });

promoCodesRouter.get('/', requireRole('admin'), (req, res) => {
  res.json(db.prepare(`${selectPromos} ORDER BY p.id`).all().map(toPromo));
});

promoCodesRouter.post('/', requireRole('admin'), (req, res) => {
  const input = validate(req.body, {
    code: promoCode,
    discountPercent: integer({ min: 1, max: 100 }),
    expiresOn: (value) => {
      if (date(value) < localNow().date) throw 'must not be in the past';
      return value;
    },
    maxUses: integer({ min: 1, max: 100000 }),
  });
  if (db.prepare('SELECT 1 FROM promo_codes WHERE code = ?').get(input.code)) {
    throw conflict('PROMO_CODE_TAKEN', 'This promo code already exists');
  }
  const { lastInsertRowid } = db
    .prepare(
      'INSERT INTO promo_codes (code, discount_percent, expires_on, max_uses) VALUES (?, ?, ?, ?)',
    )
    .run(input.code, input.discountPercent, input.expiresOn, input.maxUses);
  res.status(201).json(toPromo(db.prepare(`${selectPromos} WHERE p.id = ?`).get(lastInsertRowid)));
});

// Shows the price with a discount before booking, does not use the code up
promoCodesRouter.post('/check', requireRole('client'), (req, res) => {
  const input = validate(req.body, { code: promoCode, serviceId: id });
  const service = db
    .prepare('SELECT price FROM services WHERE id = ? AND is_active = 1')
    .get(input.serviceId);
  if (!service) throw notFound('Service');
  const { code, discountPercent } = getUsablePromo(input.code);
  res.json({
    code,
    discountPercent,
    price: service.price,
    finalPrice: applyDiscount(service.price, discountPercent),
  });
});

// Existing bookings refer to the code, so it is disabled instead of removed
promoCodesRouter.delete('/:id', requireRole('admin'), (req, res) => {
  const { changes } = db
    .prepare('UPDATE promo_codes SET is_active = 0 WHERE id = ?')
    .run(idParam(req));
  if (changes === 0) throw notFound('Promo code');
  res.status(204).end();
});
