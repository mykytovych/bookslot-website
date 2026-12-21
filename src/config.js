import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

const dataDir = path.resolve(root, process.env.DATA_DIR || 'data');

export const config = {
  root,
  host: '127.0.0.1',
  port: Number(process.env.PORT) || 3000,
  dataDir,
  uploadsDir: path.join(dataDir, 'uploads'),
  maxPhotoBytes: 2 * 1024 * 1024,
  timeZone: 'Europe/Kyiv',
  slotStepMinutes: 30,
  changeDeadlineHours: 2,
  sessionDays: 7,
};
