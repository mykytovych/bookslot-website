import { config } from './config.js';
import { createSchema } from './db.js';
import { seedIfEmpty } from './seed.js';

createSchema();
await seedIfEmpty();

// Route modules prepare statements while loading, so the tables must already exist
const { app } = await import('./app.js');

const server = app.listen(config.port, config.host, (err) => {
  if (err) {
    console.error(
      err.code === 'EADDRINUSE'
        ? `Port ${config.port} is already in use. Set another PORT in .env`
        : err,
    );
    process.exit(1);
  }
  console.log(`BookSlot is running at http://localhost:${server.address().port}`);
});
