import { z } from 'zod';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { ApiError, asyncHandler } from '../middleware/error.js';
import { addUsersToConversationRoom, emitToConversation, onlineUserIds } from '../socket.js';

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');

export const conversationSchema = z.union([
  z.object({ userId: objectId }),
  z.object({ name: z.string().min(2).max(60), participants: z.array(objectId).min(2).max(50) }),
]);

export const messageSchema = z.object({ text: z.string().trim().min(1).max(4000) });

const populateConv = (q) =>
  q.populate('participants', 'name email').populate({ path: 'lastMessage', populate: { path: 'sender', select: 'name' } });

export const searchUsers = asyncHandler(async (req, res) => {
  const q = String(req.query.search || '').trim();
  const filter = { _id: { $ne: req.user._id } };
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  res.json(await User.find(filter).select('name email').limit(20));
});

export const online = asyncHandler(async (_req, res) => {
  res.json(onlineUserIds());
});

// List my conversations, newest activity first, with unread counts
export const listConversations = asyncHandler(async (req, res) => {
  const convs = await populateConv(Conversation.find({ participants: req.user._id }).sort({ updatedAt: -1 })).lean();
  const unread = await Message.aggregate([
    { $match: { conversation: { $in: convs.map((c) => c._id) }, readBy: { $ne: req.user._id } } },
    { $group: { _id: '$conversation', n: { $sum: 1 } } },
  ]);
  const map = Object.fromEntries(unread.map((u) => [u._id.toString(), u.n]));
  res.json(convs.map((c) => ({ ...c, unread: map[c._id.toString()] || 0 })));
});

export const createConversation = asyncHandler(async (req, res) => {
  const me = req.user._id;

  if ('userId' in req.body) {
    if (me.equals(req.body.userId)) throw new ApiError(400, "You can't chat with yourself");
    if (!(await User.exists({ _id: req.body.userId }))) throw new ApiError(404, 'User not found');
    const existing = await populateConv(
      Conversation.findOne({ isGroup: false, participants: { $all: [me, req.body.userId], $size: 2 } })
    );
    if (existing) return res.json(existing);
    const conv = await Conversation.create({ participants: [me, req.body.userId] });
    const full = await populateConv(Conversation.findById(conv._id));
    addUsersToConversationRoom([me, req.body.userId], conv.id, full);
    return res.status(201).json(full);
  }

  const ids = [...new Set([me.toString(), ...req.body.participants])];
  const count = await User.countDocuments({ _id: { $in: ids } });
  if (count !== ids.length) throw new ApiError(400, 'Some users were not found');
  const conv = await Conversation.create({ participants: ids, isGroup: true, name: req.body.name, admin: me });
  const full = await populateConv(Conversation.findById(conv._id));
  addUsersToConversationRoom(ids, conv.id, full);
  res.status(201).json(full);
});

async function myConversation(req) {
  const conv = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
  if (!conv) throw new ApiError(404, 'Conversation not found');
  return conv;
}

// Cursor pagination: ?before=<ISO date> returns the 30 messages older than that
export const getMessages = asyncHandler(async (req, res) => {
  const conv = await myConversation(req);
  const filter = { conversation: conv._id };
  if (req.query.before) filter.createdAt = { $lt: new Date(req.query.before) };
  const limit = 30;
  const messages = await Message.find(filter).sort({ createdAt: -1 }).limit(limit + 1).populate('sender', 'name');
  const hasMore = messages.length > limit;
  res.json({ messages: messages.slice(0, limit).reverse(), hasMore });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const conv = await myConversation(req);
  const message = await Message.create({
    conversation: conv._id,
    sender: req.user._id,
    text: req.body.text,
    readBy: [req.user._id],
  });
  conv.lastMessage = message._id;
  await conv.save(); // bumps updatedAt so the conversation moves to the top
  const full = await message.populate('sender', 'name');
  emitToConversation(conv.id, 'message:new', full);
  res.status(201).json(full);
});

export const markRead = asyncHandler(async (req, res) => {
  const conv = await myConversation(req);
  const result = await Message.updateMany(
    { conversation: conv._id, readBy: { $ne: req.user._id } },
    { $addToSet: { readBy: req.user._id } }
  );
  if (result.modifiedCount) emitToConversation(conv.id, 'message:read', { conversationId: conv.id, userId: req.user.id });
  res.json({ updated: result.modifiedCount });
});
