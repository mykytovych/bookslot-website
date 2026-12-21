-- BookSlot data checks. Open data/bookslot.db in DB Browser for SQLite
-- (or any SQLite client) and run the queries one by one.


-- ---------- Look at the data ----------

-- 1. Users and their roles
SELECT id, name, email, phone, role, created_at
FROM users
ORDER BY id;

-- 2. All bookings with names instead of IDs
SELECT b.id, b.date, b.start_time, b.end_time, b.status, b.price, b.final_price,
       c.name AS client, m.name AS master, s.name AS service
FROM bookings b
JOIN users c ON c.id = b.client_id
JOIN masters m ON m.id = b.master_id
JOIN services s ON s.id = b.service_id
ORDER BY b.date, b.start_time;

-- 3. Bookings of one client: change the email
SELECT b.*
FROM bookings b
JOIN users c ON c.id = b.client_id
WHERE c.email = 'client@bookslot.test'
ORDER BY b.date, b.start_time;

-- 4. Working hours of every master (1 = Monday, 7 = Sunday)
SELECT m.name, h.weekday, h.start_time, h.end_time
FROM masters m
LEFT JOIN working_hours h ON h.master_id = m.id
ORDER BY m.id, h.weekday;

-- 5. Number of bookings by status
SELECT status, COUNT(*) AS bookings
FROM bookings
GROUP BY status;

-- 6. Services that have never been booked
SELECT s.id, s.name
FROM services s
LEFT JOIN bookings b ON b.service_id = s.id
WHERE b.id IS NULL;

-- 7. Promo codes and how many times each one is used
SELECT p.code, p.discount_percent, p.expires_on, p.max_uses, p.is_active, COUNT(b.id) AS used
FROM promo_codes p
LEFT JOIN bookings b ON b.promo_code_id = p.id AND b.status <> 'cancelled'
GROUP BY p.id;


-- ---------- Check the rules: every query below must return no rows ----------

-- 8. REQ-BOOK-02: overlapping active bookings of one master
SELECT a.id AS first_id, b.id AS second_id, a.master_id, a.date,
       a.start_time, a.end_time, b.start_time AS second_start, b.end_time AS second_end
FROM bookings a
JOIN bookings b
  ON b.master_id = a.master_id
 AND b.date = a.date
 AND b.id > a.id
 AND a.start_time < b.end_time
 AND b.start_time < a.end_time
WHERE a.status <> 'cancelled' AND b.status <> 'cancelled';

-- 9. REQ-BOOK-01: bookings outside working hours
SELECT b.id, b.master_id, b.date, b.start_time, b.end_time
FROM bookings b
LEFT JOIN working_hours h
  ON h.master_id = b.master_id
 AND h.weekday = (strftime('%w', b.date) + 6) % 7 + 1
WHERE h.master_id IS NULL OR b.start_time < h.start_time OR b.end_time > h.end_time;

-- 10. REQ-AUTH-04: passwords that are not stored as a hash
SELECT id, email
FROM users
WHERE password_hash NOT LIKE 'scrypt:%';

-- 11. REQ-AUTH-01: the same email in different letter case
SELECT LOWER(email) AS email, COUNT(*) AS accounts
FROM users
GROUP BY LOWER(email)
HAVING COUNT(*) > 1;

-- 12. REQ-AUTH-03: bookings that belong to an admin
SELECT b.id, u.email
FROM bookings b
JOIN users u ON u.id = b.client_id
WHERE u.role <> 'client';

-- 13. REQ-BOOK-07: completed visits that are still in the future (compares dates only)
SELECT id, date, start_time
FROM bookings
WHERE status = 'completed' AND date > DATE('now', 'localtime');

-- 14. REQ-PROMO-02: wrong final price
SELECT b.id, b.price, p.discount_percent, b.final_price
FROM bookings b
LEFT JOIN promo_codes p ON p.id = b.promo_code_id
WHERE b.final_price <> ROUND(b.price * (100 - COALESCE(p.discount_percent, 0)) / 100.0);

-- 15. REQ-PROMO-03: promo codes used more times than allowed
SELECT p.code, p.max_uses, COUNT(*) AS used
FROM promo_codes p
JOIN bookings b ON b.promo_code_id = p.id AND b.status <> 'cancelled'
GROUP BY p.id
HAVING COUNT(*) > p.max_uses;
