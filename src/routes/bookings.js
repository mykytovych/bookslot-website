import { Router } from 'express';
import { requireRole, requireUser } from '../auth.js';
import { config } from '../config.js';
import { db, transaction } from '../db.js';
import { ApiError, conflict, forbidden, notFound } from '../errors.js';
import { applyDiscount, getUsablePromo } from '../promo.js';
import { checkSlot, freeSlots } from '../schedule.js';
import { localToEpoch, toMinutes } from '../time.js';
import {
  date, id, idParam, idText, integerText, oneOf, optional, promoCode, slotTime, text, validate,
} from '../validate.js';

export const bookingsRouter = Router();
bookingsRouter.use(requireUser);

const allowedStatusChanges = {
  created: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};
const statuses = Object.keys(allowedStatusChanges);

const fromBookings = `
  FROM bookings b
  JOIN users c ON c.id = b.client_id
  JOIN masters m ON m.id = b.master_id
  JOIN services s ON s.id = b.service_id
  LEFT JOIN promo_codes p ON p.id = b.promo_code_id`;

const selectBookings = `
  SELECT b.id, b.status, b.date, b.start_time, b.end_time, b.price, b.final_price, b.created_at,
         c.id AS client_id, c.name AS client_name, c.email AS client_email, c.phone AS client_phone,
         m.id AS master_id, m.name AS master_name,
         s.id AS service_id, s.name AS service_name,
         p.code AS promo_code
  ${fromBookings}`;

const toBooking = (row) => ({
  id: row.id,
  status: row.status,
  date: row.date,
  startTime: row.start_time,
  endTime: row.end_time,
  price: row.price,
  promoCode: row.promo_code,
  finalPrice: row.final_price,
  createdAt: row.created_at,
  client: {
    id: row.client_id,
    name: row.client_name,
    email: row.client_email,
    phone: row.client_phone,
  },
  master: { id: row.master_id, name: row.master_name },
  service: { id: row.service_id, name: row.service_name },
});

const durationOf = (booking) => toMinutes(booking.endTime) - toMinutes(booking.startTime);

/** Clients can open only their own bookings, the admin can open any. */
function getBooking(user, bookingId) {
  const row = db.prepare(`${selectBookings} WHERE b.id = ?`).get(bookingId);
  if (!row) throw notFound('Booking');
  if (user.role !== 'admin' && row.client_id !== user.id) throw forbidden();
  return toBooking(row);
}

const msBefore = (booking) => localToEpoch(booking.date, booking.startTime) - Date.now();

/** Time rules shared by rescheduling and cancelling. */
function checkCanChange(user, booking) {
  const msLeft = msBefore(booking);
  if (msLeft <= 0) {
    throw conflict('BOOKING_STARTED', 'This visit has already started');
  }
  if (user.role !== 'admin' && msLeft < config.changeDeadlineHours * 60 * 60 * 1000) {
    throw conflict(
      'TOO_LATE_TO_CHANGE',
      `A booking can be changed no later than ${config.changeDeadlineHours} hours before the visit`,
    );
  }
}

function changeStatus(user, bookingId, status) {
  transaction(() => {
    const booking = getBooking(user, bookingId);
    if (!allowedStatusChanges[booking.status].includes(status)) {
      throw conflict(
        'INVALID_STATUS_CHANGE',
        `A ${booking.status} booking cannot become ${status}`,
      );
    }
    if (status === 'cancelled') checkCanChange(user, booking);
    if (status === 'completed' && msBefore(booking) > 0) {
      throw conflict('VISIT_NOT_STARTED', 'A visit can be completed only after it starts');
    }
    db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, bookingId);
  });
  return getBooking(user, bookingId);
}

/** Turns the list query into SQL conditions with their values. */
function buildFilter(user, query) {
  const conditions = [];
  const values = [];
  const add = (condition, ...params) => {
    conditions.push(condition);
    values.push(...params);
  };

  if (user.role !== 'admin') add('b.client_id = ?', user.id);
  if (query.status) add('b.status = ?', query.status);
  if (query.masterId) add('b.master_id = ?', query.masterId);
  if (query.serviceId) add('b.service_id = ?', query.serviceId);
  if (query.dateFrom) add('b.date >= ?', query.dateFrom);
  if (query.dateTo) add('b.date <= ?', query.dateTo);
  if (query.search) {
    const columns = ['c.name', 'c.email', 'c.phone', 'm.name', 's.name'];
    add(
      `(${columns.map((column) => `contains_text(${column}, ?)`).join(' OR ')})`,
      ...columns.map(() => query.search),
    );
  }
  return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

bookingsRouter.get('/', (req, res) => {
  const query = validate(req.query, {
    search: optional(text({ max: 100 })),
    status: optional(oneOf(statuses)),
    masterId: optional(idText),
    serviceId: optional(idText),
    dateFrom: optional(date),
    dateTo: optional(date),
    page: optional(integerText({ min: 1, max: 1000000 })),
    limit: optional(integerText({ min: 1, max: 50 })),
  });
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Some fields are not valid', [
      { field: 'dateTo', message: 'must not be earlier than dateFrom' },
    ]);
  }
  const { page = 1, limit = 10 } = query;
  const { where, values } = buildFilter(req.user, query);

  const { total } = db.prepare(`SELECT COUNT(*) AS total ${fromBookings} ${where}`).get(...values);
  const rows = db
    .prepare(
      `${selectBookings} ${where}
       ORDER BY b.date DESC, b.start_time DESC, b.id DESC LIMIT ? OFFSET ?`,
    )
    .all(...values, limit, (page - 1) * limit);
  res.json({
    items: rows.map(toBooking),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

bookingsRouter.post('/', requireRole('client'), (req, res) => {
  const input = validate(req.body, {
    serviceId: id,
    masterId: id,
    date,
    time: slotTime,
    promoCode: optional(promoCode),
  });

  const bookingId = transaction(() => {
    const service = db
      .prepare('SELECT duration_min AS duration, price FROM services WHERE id = ? AND is_active = 1')
      .get(input.serviceId);
    if (!service) throw notFound('Service');
    if (!db.prepare('SELECT 1 FROM masters WHERE id = ?').get(input.masterId)) {
      throw notFound('Master');
    }
    const endTime = checkSlot({ ...input, duration: service.duration });
    const promo = input.promoCode ? getUsablePromo(input.promoCode) : null;
    return db
      .prepare(
        `INSERT INTO bookings
           (client_id, master_id, service_id, date, start_time, end_time,
            price, promo_code_id, final_price, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        req.user.id,
        input.masterId,
        input.serviceId,
        input.date,
        input.time,
        endTime,
        service.price,
        promo?.id ?? null,
        applyDiscount(service.price, promo?.discountPercent ?? 0),
        new Date().toISOString(),
      ).lastInsertRowid;
  });
  res.status(201).json(getBooking(req.user, bookingId));
});

bookingsRouter.get('/:id', (req, res) => {
  res.json(getBooking(req.user, idParam(req)));
});

// Free time for moving this booking: it does not block its own slot
bookingsRouter.get('/:id/slots', (req, res) => {
  const booking = getBooking(req.user, idParam(req));
  const query = validate(req.query, { date });
  res.json({
    date: query.date,
    slots: freeSlots({
      masterId: booking.master.id,
      date: query.date,
      duration: durationOf(booking),
      exceptBookingId: booking.id,
    }),
  });
});

bookingsRouter.post('/:id/reschedule', (req, res) => {
  const bookingId = idParam(req);
  const input = validate(req.body, { date, time: slotTime });

  transaction(() => {
    const booking = getBooking(req.user, bookingId);
    if (allowedStatusChanges[booking.status].length === 0) {
      throw conflict('BOOKING_CLOSED', `A ${booking.status} booking cannot be moved`);
    }
    checkCanChange(req.user, booking);
    const endTime = checkSlot({
      ...input,
      masterId: booking.master.id,
      duration: durationOf(booking),
      exceptBookingId: bookingId,
    });
    // The new time has to be confirmed again
    db.prepare(
      `UPDATE bookings SET date = ?, start_time = ?, end_time = ?, status = 'created' WHERE id = ?`,
    ).run(input.date, input.time, endTime, bookingId);
  });
  res.json(getBooking(req.user, bookingId));
});

bookingsRouter.post('/:id/cancel', (req, res) => {
  res.json(changeStatus(req.user, idParam(req), 'cancelled'));
});

bookingsRouter.patch('/:id/status', requireRole('admin'), (req, res) => {
  const bookingId = idParam(req);
  const { status } = validate(req.body, { status: oneOf(statuses) });
  res.json(changeStatus(req.user, bookingId, status));
});
