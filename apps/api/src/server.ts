import { startServer } from './index.js';

startServer().catch((err) => {
  console.error('✖ Failed to start API server:', err);
  process.exit(1);
});
