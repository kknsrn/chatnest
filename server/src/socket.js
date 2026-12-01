import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Conversation from './models/Conversation.js';

let io = null;
// userId -> number of open sockets (a user can have several tabs open)
const online = new Map();

export const userRoom = (id) => `user:${id}`;
export const convRoom = (id) => `conv:${id}`;
export const getIO = () => io;
export const onlineUserIds = () => [...online.keys()];

export function initSocket(server) {
  io = new Server(server, { cors: { origin: process.env.CLIENT_URL || true } });

  // Authenticate every socket connection with the same JWT used by the REST API
  io.use(async (socket, next) => {
    try {
      const { id } = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
      const user = await User.findById(id);
      if (!user) return next(new Error('Unauthorized'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user.id;
    socket.join(userRoom(userId));
    const convs = await Conversation.find({ participants: userId }).select('_id');
    convs.forEach((c) => socket.join(convRoom(c.id)));

    online.set(userId, (online.get(userId) || 0) + 1);
    io.emit('presence', onlineUserIds());

    socket.on('conversation:join', async (conversationId) => {
      const ok = await Conversation.exists({ _id: conversationId, participants: userId });
      if (ok) socket.join(convRoom(conversationId));
    });

    socket.on('typing', ({ conversationId, isTyping }) => {
      if (!socket.rooms.has(convRoom(conversationId))) return;
      socket.to(convRoom(conversationId)).emit('typing', { conversationId, userId, name: socket.user.name, isTyping });
    });

    socket.on('disconnect', () => {
      const n = (online.get(userId) || 1) - 1;
      if (n <= 0) online.delete(userId);
      else online.set(userId, n);
      io.emit('presence', onlineUserIds());
    });
  });

  return io;
}

// Helpers used by REST controllers so HTTP actions are broadcast in real time
export function emitToConversation(conversationId, event, payload) {
  io?.to(convRoom(conversationId)).emit(event, payload);
}

export function addUsersToConversationRoom(userIds, conversationId, payload) {
  if (!io) return;
  userIds.forEach((uid) => {
    io.in(userRoom(uid)).socketsJoin(convRoom(conversationId));
    io.to(userRoom(uid)).emit('conversation:new', payload);
  });
}
