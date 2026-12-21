import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

export const config = {
  root,
  host: '127.0.0.1',
  port: Number(process.env.PORT) || 3000,
  dataDir: path.resolve(root, process.env.DATA_DIR || 'data'),
  timeZone: 'Europe/Kyiv',
  slotStepMinutes: 30,
  changeDeadlineHours: 2,
  sessionDays: 7,
};
