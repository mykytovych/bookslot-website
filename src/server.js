import { app } from './app.js';
import { config } from './config.js';
import { seedIfEmpty } from './seed.js';

await seedIfEmpty();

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
