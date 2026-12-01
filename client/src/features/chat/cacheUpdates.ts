import type { Conversation, Message } from './types';

// Pure helpers used to patch the RTK Query cache when socket events arrive.
// Kept framework-free so they are easy to unit test.

export function appendMessage(messages: Message[], msg: Message) {
  if (!messages.some((m) => m._id === msg._id)) messages.push(msg);
}

export function applyNewMessageToList(
  list: Conversation[],
  msg: Message,
  opts: { meId: string; activeId: string | null }
): boolean {
  const idx = list.findIndex((c) => c._id === msg.conversation);
  if (idx === -1) return false; // unknown conversation → caller should refetch
  const [conv] = list.splice(idx, 1);
  conv.lastMessage = msg;
  conv.updatedAt = msg.createdAt;
  if (msg.sender._id !== opts.meId && opts.activeId !== conv._id) conv.unread = (conv.unread || 0) + 1;
  list.unshift(conv);
  return true;
}

export function markAllRead(messages: Message[], userId: string) {
  messages.forEach((m) => {
    if (!m.readBy.includes(userId)) m.readBy.push(userId);
  });
}
