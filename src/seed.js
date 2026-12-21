import fs from 'node:fs';
import { config } from './config.js';
import { db, resetSchema, transaction } from './db.js';
import { hashPassword } from './password.js';
import { applyDiscount } from './promo.js';
import { addDays, localNow, toMinutes, toTime, weekdayOf } from './time.js';

// Demo accounts for local testing only
const users = [
  { name: 'Shop Admin', email: 'admin@bookslot.test', phone: '+380500000001', password: 'Admin123!', role: 'admin' },
  { name: 'Ivan Petrenko', email: 'client@bookslot.test', phone: '+380500000002', password: 'Client123!', role: 'client' },
  { name: 'Марія Коваленко', email: 'maria@bookslot.test', phone: '+380500000003', password: 'Client123!', role: 'client' },
];

const services = [
  { name: 'Haircut', description: 'Consultation, wash, cut and styling', duration: 60, price: 500 },
  { name: 'Beard trim', description: 'Shaping, trimming and beard oil', duration: 30, price: 300 },
  { name: 'Haircut and beard', description: 'Full service in one visit', duration: 90, price: 700 },
  { name: 'Hot towel shave', description: 'Classic straight razor shave', duration: 45, price: 400 },
  { name: 'Kids haircut', description: 'For children under 12', duration: 45, price: 350 },
];

const masters = [
  { name: 'Andrii Koval', bio: 'Classic cuts and fades', days: [1, 2, 3, 4, 5], hours: ['10:00', '19:00'] },
  { name: 'Maksym Bondar', bio: 'Beards and straight razor shaves', days: [2, 3, 4, 5, 6], hours: ['11:00', '20:00'] },
  { name: 'Olena Shevchuk', bio: 'Modern styles and kids haircuts', days: [3, 4, 5, 6, 7], hours: ['10:00', '18:00'] },
];

// The second code is expired, the third one is used up by booking 1
const promoCodes = [
  { code: 'WELCOME10', discount: 10, expiresInDays: 90, maxUses: 100 },
  { code: 'SUMMER20', discount: 20, expiresInDays: -1, maxUses: 50 },
  { code: 'LAST15', discount: 15, expiresInDays: 30, maxUses: 1 },
];

// Dates are relative to the day of seeding: the nth next or previous working day of that master
const bookings = [
  { client: 2, master: 1, service: 1, workday: 1, time: '12:00', status: 'created', promo: 3 },
  { client: 2, master: 2, service: 2, workday: 2, time: '15:00', status: 'cancelled' },
  { client: 3, master: 1, service: 3, workday: 1, time: '14:00', status: 'created' },
  { client: 3, master: 3, service: 4, workday: 2, time: '11:30', status: 'confirmed' },
  { client: 2, master: 1, service: 1, workday: -1, time: '11:00', status: 'completed' },
  { client: 2, master: 2, service: 2, workday: -2, time: '12:00', status: 'completed' },
  { client: 3, master: 3, service: 5, workday: -1, time: '13:00', status: 'completed' },
  { client: 3, master: 1, service: 2, workday: -2, time: '10:00', status: 'cancelled' },
  { client: 2, master: 3, service: 5, workday: -3, time: '15:00', status: 'completed' },
  { client: 3, master: 2, service: 3, workday: -1, time: '16:00', status: 'confirmed' },
  { client: 2, master: 2, service: 4, workday: 3, time: '13:00', status: 'confirmed' },
  { client: 3, master: 3, service: 1, workday: 3, time: '10:00', status: 'created' },
  { client: 2, master: 1, service: 2, workday: 4, time: '17:00', status: 'created' },
  { client: 3, master: 2, service: 1, workday: 4, time: '18:00', status: 'confirmed' },
];

function workdayDate({ days }, n) {
  const step = Math.sign(n);
  let date = localNow().date;
  for (let left = Math.abs(n); left > 0; ) {
    date = addDays(date, step);
    if (days.includes(weekdayOf(date))) left -= 1;
  }
  return date;
}

export async function seed() {
  const hashes = await Promise.all(users.map((user) => hashPassword(user.password)));
  const now = new Date().toISOString();

  transaction(() => {
    const addUser = db.prepare(
      'INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    );
    users.forEach((u, i) => addUser.run(u.name, u.email, u.phone, hashes[i], u.role, now));

    const addService = db.prepare(
      'INSERT INTO services (name, description, duration_min, price) VALUES (?, ?, ?, ?)',
    );
    for (const s of services) addService.run(s.name, s.description, s.duration, s.price);

    const addMaster = db.prepare('INSERT INTO masters (name, bio) VALUES (?, ?)');
    const addHours = db.prepare('INSERT INTO working_hours VALUES (?, ?, ?, ?)');
    for (const m of masters) {
      const { lastInsertRowid } = addMaster.run(m.name, m.bio);
      for (const day of m.days) addHours.run(lastInsertRowid, day, ...m.hours);
    }

    const addPromo = db.prepare(
      'INSERT INTO promo_codes (code, discount_percent, expires_on, max_uses) VALUES (?, ?, ?, ?)',
    );
    for (const p of promoCodes) {
      addPromo.run(p.code, p.discount, addDays(localNow().date, p.expiresInDays), p.maxUses);
    }

    const addBooking = db.prepare(
      `INSERT INTO bookings
         (client_id, master_id, service_id, date, start_time, end_time,
          price, promo_code_id, final_price, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const b of bookings) {
      const service = services[b.service - 1];
      const end = toTime(toMinutes(b.time) + service.duration);
      const date = workdayDate(masters[b.master - 1], b.workday);
      const createdAt = b.workday < 0 ? `${addDays(date, -2)}T09:00:00.000Z` : now;
      const discount = b.promo ? promoCodes[b.promo - 1].discount : 0;
      addBooking.run(
        b.client, b.master, b.service, date, b.time, end,
        service.price, b.promo ?? null, applyDiscount(service.price, discount), b.status, createdAt,
      );
    }
  });
}

export async function seedIfEmpty() {
  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
    await seed();
    console.log('Demo data added');
  }
}

if (import.meta.main) {
  resetSchema();
  fs.rmSync(config.uploadsDir, { recursive: true, force: true });
  await seed();
  console.log(`Database in ${config.dataDir} was reset to demo data`);
}
