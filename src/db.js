import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(config.dataDir, 'bookslot.db'));
db.exec('PRAGMA busy_timeout = 3000');

const schema = fs.readFileSync(path.join(import.meta.dirname, 'schema.sql'), 'utf8');

// SQLite ignores letter case only for Latin letters, so Cyrillic search needs its own function
db.function('contains_text', { deterministic: true }, (text, part) =>
  Number(text.toLowerCase().includes(part.toLowerCase())),
);

// Route modules prepare statements while loading, so the tables must already exist
db.exec(schema);

export function resetSchema() {
  const tables = db
    .prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all();
  db.exec('PRAGMA foreign_keys = OFF');
  for (const { name } of tables) db.exec(`DROP TABLE "${name}"`);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(schema);
}

// Takes the write lock first, so a check followed by a write cannot be interleaved
export function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
