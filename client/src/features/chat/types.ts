export interface ChatUser {
  _id: string;
  name: string;
  email: string;
}

export interface Message {
  _id: string;
  conversation: string;
  sender: { _id: string; name: string };
  text: string;
  readBy: string[];
  createdAt: string;
}

export interface Conversation {
  _id: string;
  participants: ChatUser[];
  isGroup: boolean;
  name?: string;
  admin?: string;
  lastMessage?: Message;
  unread?: number;
  updatedAt: string;
}

export function conversationTitle(c: Conversation, meId: string) {
  if (c.isGroup) return c.name || 'Group';
  return c.participants.find((p) => p._id !== meId)?.name || 'Unknown';
}

export function otherParticipant(c: Conversation, meId: string) {
  return c.isGroup ? undefined : c.participants.find((p) => p._id !== meId);
}

export function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const COLORS = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#ca8a04'];
export function avatarColor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function formatTime(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
