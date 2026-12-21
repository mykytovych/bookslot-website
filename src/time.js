import { config } from './config.js';

const localFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: config.timeZone,
  dateStyle: 'short',
  timeStyle: 'medium',
});

/** Current barbershop date and time, whatever the server's own time zone is. */
export function localNow(epoch = Date.now()) {
  const [date, time] = localFormat.format(epoch).split(' ');
  return { date, time: time.slice(0, 5) };
}

/** Converts a barbershop date and time to epoch milliseconds, including DST. */
export function localToEpoch(date, time) {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  const offsetAt = (epoch) =>
    Date.parse(`${localFormat.format(epoch).replace(' ', 'T')}Z`) - epoch;
  return asUtc - offsetAt(asUtc - offsetAt(asUtc));
}

export function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export const isValidTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** 1 = Monday ... 7 = Sunday */
export const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

export function addDays(date, days) {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
