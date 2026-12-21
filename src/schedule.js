import { config } from './config.js';
import { db } from './db.js';
import { ApiError, conflict } from './errors.js';
import { localToEpoch, toMinutes, toTime, weekdayOf } from './time.js';

const selectHours = db.prepare(
  'SELECT start_time AS start, end_time AS end FROM working_hours WHERE master_id = ? AND weekday = ?',
);
const selectBusy = db.prepare(
  `SELECT start_time AS start, end_time AS end FROM bookings
   WHERE master_id = ? AND date = ? AND status <> 'cancelled' AND id <> ?`,
);

const overlaps = (a, b) => a.start < b.end && b.start < a.end;

/** Start times at which the visit fits into working hours and does not touch other bookings. */
export function freeSlots({ masterId, date, duration, exceptBookingId = 0 }) {
  const hours = selectHours.get(masterId, weekdayOf(date));
  if (!hours) return [];
  const busy = selectBusy.all(masterId, date, exceptBookingId);
  const slots = [];
  const lastStart = toMinutes(hours.end) - duration;
  for (let at = toMinutes(hours.start); at <= lastStart; at += config.slotStepMinutes) {
    const slot = { start: toTime(at), end: toTime(at + duration) };
    const isFuture = localToEpoch(date, slot.start) > Date.now();
    if (isFuture && !busy.some((booking) => overlaps(slot, booking))) slots.push(slot.start);
  }
  return slots;
}

/** Throws the exact reason why the slot cannot be booked, returns its end time otherwise. */
export function checkSlot({ masterId, date, time, duration, exceptBookingId = 0 }) {
  if (localToEpoch(date, time) <= Date.now()) {
    throw new ApiError(400, 'BOOKING_IN_PAST', 'You cannot book a time in the past');
  }
  const hours = selectHours.get(masterId, weekdayOf(date));
  const start = toMinutes(time);
  const end = start + duration;
  if (!hours || start < toMinutes(hours.start) || end > toMinutes(hours.end)) {
    throw conflict('OUTSIDE_WORKING_HOURS', 'The master does not work at this time');
  }
  const slot = { start: time, end: toTime(end) };
  if (selectBusy.all(masterId, date, exceptBookingId).some((booking) => overlaps(slot, booking))) {
    throw conflict('SLOT_TAKEN', 'This time is already booked');
  }
  return slot.end;
}
