import http from 'http';
import { app, server } from './app.js';
import { startReminderScheduler } from './scheduler.js';

const PORT = process.env.PORT || 9000;

// Start reminder email scheduler
startReminderScheduler();

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
