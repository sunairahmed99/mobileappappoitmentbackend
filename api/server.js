import http from 'node:http';
import app from '../app.js';
import { setupSocket } from '../socket.js';
import connectDB from '../Config/db.js';

// Socket.IO is attached to the Vercel function server. WebSocket transport
// avoids Engine.IO polling sessions, which are not sticky across invocations.
const server = http.createServer(app);
setupSocket(server, { beforeAuthenticate: connectDB });

export default server;
