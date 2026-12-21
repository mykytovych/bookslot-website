import { config } from './config.js';
import { ApiError } from './errors.js';
import { isValidDate, isValidTime, toMinutes } from './time.js';

/**
 * Checks every field in `rules` and reports all problems at once.
 * A rule returns the clean value or throws a string with the reason.
 */
export function validate(source, rules) {
  const input = source && typeof source === 'object' ? source : {};
  const result = {};
  const details = [];
  for (const [field, rule] of Object.entries(rules)) {
    try {
      const value = rule(Object.hasOwn(input, field) ? input[field] : undefined);
      if (value !== undefined) result[field] = value;
    } catch (reason) {
      if (typeof reason !== 'string') throw reason;
      details.push({ field, message: reason });
    }
  }
  if (details.length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Some fields are not valid', details);
  }
  return result;
}

export const optional = (rule) => (value) => (value === undefined ? undefined : rule(value));

export const text = ({ min = 0, max }) => (value) => {
  if (value === undefined) throw 'is required';
  if (typeof value !== 'string') throw 'must be a string';
  const trimmed = value.trim();
  if (min > 0 && trimmed === '') throw 'is required';
  if (trimmed.length < min || trimmed.length > max) {
    throw `must be ${min}-${max} characters long`;
  }
  return trimmed;
};

export const integer = ({ min, max }) => (value) => {
  if (value === undefined) throw 'is required';
  if (!Number.isInteger(value) || value < min || value > max) {
    throw `must be a whole number from ${min} to ${max}`;
  }
  return value;
};

/** Whole number that arrives as text: a path or query parameter. */
export const integerText = (limits) => (value) => {
  if (value === undefined) throw 'is required';
  return integer(limits)(/^\d+$/.test(value) ? Number(value) : NaN);
};

export const boolean = (value) => {
  if (typeof value !== 'boolean') throw 'must be true or false';
  return value;
};

export const oneOf = (allowed) => (value) => {
  if (!allowed.includes(value)) throw `must be one of: ${allowed.join(', ')}`;
  return value;
};

export const email = (value) => {
  const clean = text({ min: 3, max: 254 })(value).toLowerCase();
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(clean)) throw 'must be a valid email address';
  return clean;
};

export const phone = (value) => {
  const clean = text({ min: 1, max: 20 })(value);
  if (!/^\+380\d{9}$/.test(clean)) throw 'must look like +380XXXXXXXXX';
  return clean;
};

export const promoCode = (value) => {
  const clean = text({ min: 3, max: 20 })(value).toUpperCase();
  if (!/^[A-Z0-9]+$/.test(clean)) throw 'must contain only Latin letters and digits';
  return clean;
};

export const newPassword = (value) => {
  if (value === undefined || value === '') throw 'is required';
  if (typeof value !== 'string') throw 'must be a string';
  if (value.length < 8 || value.length > 72) throw 'must be 8-72 characters long';
  if (!/\p{L}/u.test(value) || !/\d/.test(value)) {
    throw 'must contain at least one letter and one digit';
  }
  return value;
};

export const date = (value) => {
  if (value === undefined) throw 'is required';
  if (typeof value !== 'string' || !isValidDate(value)) throw 'must be a real date, YYYY-MM-DD';
  return value;
};

/** Visit start time: only the steps of the booking grid are allowed. */
export const slotTime = (value) => {
  if (value === undefined) throw 'is required';
  if (typeof value !== 'string' || !isValidTime(value)) throw 'must be a time, HH:MM';
  if (toMinutes(value) % config.slotStepMinutes !== 0) {
    throw `must be a multiple of ${config.slotStepMinutes} minutes`;
  }
  return value;
};

const maxId = Number.MAX_SAFE_INTEGER;
export const id = integer({ min: 1, max: maxId });
export const idText = integerText({ min: 1, max: maxId });
export const idParam = (req) => validate(req.params, { id: idText }).id;
