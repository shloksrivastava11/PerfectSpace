import { Server } from 'socket.io'
import { userFromToken } from './middleware/auth.js'
// Live push to browsers. Messages are SENT over normal REST calls (same login checks as everything else);
// the socket only delivers them instantly to the other person. Each logged-in user joins a private room "user:<id>".
let io
export function initRealtime(httpServer, origin) {
  io = new Server(httpServer, { cors: { origin } })
  io.use(async (socket, next) => {
    const u = await userFromToken(socket.handshake.auth?.token)
    if (!u) return next(new Error('unauthorized'))
    socket.data.userId = String(u._id); next()
  })
  io.on('connection', (socket) => socket.join('user:' + socket.data.userId))
}
export const emitToUser = (userId, event, payload) => io?.to('user:' + String(userId)).emit(event, payload) // no-op if sockets are not running
export const disconnectUser = (userId) => io?.in('user:' + String(userId)).disconnectSockets(true)
