import { db } from './db.js';
import { conflict, notFound } from './errors.js';
import { localNow } from './time.js';

// Uses are counted from bookings, so cancelling a booking gives its use back
export const usedCount = `
  (SELECT COUNT(*) FROM bookings b WHERE b.promo_code_id = p.id AND b.status <> 'cancelled')`;

const selectPromo = `
  SELECT p.id, p.code, p.discount_percent AS discountPercent, p.expires_on AS expiresOn,
         p.max_uses AS maxUses, ${usedCount} AS used
  FROM promo_codes p WHERE p.code = ? AND p.is_active = 1`;

/** Returns a promo code that can be used right now or throws the reason why it cannot. */
export function getUsablePromo(code) {
  const promo = db.prepare(selectPromo).get(code);
  if (!promo) throw notFound('Promo code');
  if (promo.expiresOn < localNow().date) {
    throw conflict('PROMO_EXPIRED', 'This promo code has expired');
  }
  if (promo.used >= promo.maxUses) {
    throw conflict('PROMO_LIMIT_REACHED', 'This promo code has already been used up');
  }
  return promo;
}

export const applyDiscount = (price, percent) => Math.round((price * (100 - percent)) / 100);
