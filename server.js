import http from 'http';
import app from './app.js';
import { setupSocket } from './socket.js';
import { startReminderScheduler } from './scheduler.js';

const PORT = process.env.PORT || 9000;
const server = http.createServer(app);

// Setup Socket.IO for the standalone Node server.
setupSocket(server);

// Start reminder email scheduler
startReminderScheduler();

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
