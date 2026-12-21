CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  phone         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'admin')),
  photo         TEXT,
  created_at    TEXT NOT NULL
) STRICT;

-- Only the SHA-256 of the session token is stored
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS services (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  description  TEXT NOT NULL DEFAULT '',
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  price        INTEGER NOT NULL CHECK (price >= 0),
  is_active    INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
) STRICT;

CREATE TABLE IF NOT EXISTS masters (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  bio  TEXT NOT NULL DEFAULT ''
) STRICT;

-- weekday: 1 = Monday ... 7 = Sunday; a missing row is a day off
CREATE TABLE IF NOT EXISTS working_hours (
  master_id  INTEGER NOT NULL REFERENCES masters (id),
  weekday    INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time TEXT NOT NULL,
  end_time   TEXT NOT NULL,
  PRIMARY KEY (master_id, weekday),
  CHECK (start_time < end_time)
) STRICT;

-- expires_on is the last day when the code works; codes are stored in upper case
CREATE TABLE IF NOT EXISTS promo_codes (
  id               INTEGER PRIMARY KEY,
  code             TEXT NOT NULL UNIQUE,
  discount_percent INTEGER NOT NULL CHECK (discount_percent BETWEEN 1 AND 100),
  expires_on       TEXT NOT NULL,
  max_uses         INTEGER NOT NULL CHECK (max_uses > 0),
  is_active        INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
) STRICT;

-- date and times are local to the barbershop (Europe/Kyiv)
CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY,
  client_id     INTEGER NOT NULL REFERENCES users (id),
  master_id     INTEGER NOT NULL REFERENCES masters (id),
  service_id    INTEGER NOT NULL REFERENCES services (id),
  date          TEXT NOT NULL,
  start_time    TEXT NOT NULL,
  end_time      TEXT NOT NULL,
  price         INTEGER NOT NULL,
  promo_code_id INTEGER REFERENCES promo_codes (id),
  final_price   INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'created'
                CHECK (status IN ('created', 'confirmed', 'completed', 'cancelled')),
  created_at    TEXT NOT NULL,
  CHECK (start_time < end_time)
) STRICT;

CREATE INDEX IF NOT EXISTS bookings_client ON bookings (client_id);
CREATE INDEX IF NOT EXISTS bookings_promo ON bookings (promo_code_id);

-- Second line of defence against double booking, after the overlap check in code
CREATE UNIQUE INDEX IF NOT EXISTS bookings_active_slot
  ON bookings (master_id, date, start_time) WHERE status <> 'cancelled';
