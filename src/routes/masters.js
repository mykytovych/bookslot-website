import { Router } from 'express';
import { db } from '../db.js';
import { notFound } from '../errors.js';
import { freeSlots } from '../schedule.js';
import { date, idParam, idText, optional, validate } from '../validate.js';

export const mastersRouter = Router();

mastersRouter.get('/', (req, res) => {
  const hours = db
    .prepare(
      `SELECT master_id AS masterId, weekday, start_time AS start, end_time AS end
       FROM working_hours ORDER BY master_id, weekday`,
    )
    .all();
  const masters = db.prepare('SELECT id, name, bio FROM masters ORDER BY id').all();
  res.json(
    masters.map((master) => ({
      ...master,
      schedule: hours
        .filter((h) => h.masterId === master.id)
        .map(({ weekday, start, end }) => ({ weekday, start, end })),
    })),
  );
});

mastersRouter.get('/:id/slots', (req, res) => {
  const masterId = idParam(req);
  const query = validate(req.query, {
    date,
    serviceId: idText,
    // Set while rescheduling, so the booking does not block its own time
    exceptBookingId: optional(idText),
  });
  if (!db.prepare('SELECT 1 FROM masters WHERE id = ?').get(masterId)) throw notFound('Master');
  const service = db
    .prepare('SELECT duration_min AS duration FROM services WHERE id = ?')
    .get(query.serviceId);
  if (!service) throw notFound('Service');

  res.json({
    date: query.date,
    slots: freeSlots({
      masterId,
      date: query.date,
      duration: service.duration,
      exceptBookingId: query.exceptBookingId,
    }),
  });
});
