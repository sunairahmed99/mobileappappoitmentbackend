import http from 'node:http';
import app from '../app.js';
import { setupSocket } from '../socket.js';

// Vercel invokes this exported HTTP server. Attaching Socket.IO here allows
// the /socket.io path to be handled by the same server as the Express API.
const server = http.createServer(app);
setupSocket(server);

export default server;
