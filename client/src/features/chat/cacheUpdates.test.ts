import { appendMessage, applyNewMessageToList, markAllRead } from './cacheUpdates';
import type { Conversation, Message } from './types';

const msg = (id: string, conv: string, sender = 'u2'): Message => ({
  _id: id,
  conversation: conv,
  sender: { _id: sender, name: 'Bob' },
  text: 'hi',
  readBy: [sender],
  createdAt: new Date().toISOString(),
});

const conv = (id: string): Conversation => ({ _id: id, participants: [], isGroup: false, unread: 0, updatedAt: '' });

describe('chat cache updates', () => {
  it('does not duplicate messages', () => {
    const list = [msg('m1', 'c1')];
    appendMessage(list, msg('m1', 'c1'));
    appendMessage(list, msg('m2', 'c1'));
    expect(list.map((m) => m._id)).toEqual(['m1', 'm2']);
  });

  it('moves conversation to top and increments unread when not active', () => {
    const list = [conv('c1'), conv('c2')];
    applyNewMessageToList(list, msg('m1', 'c2'), { meId: 'u1', activeId: 'c1' });
    expect(list[0]._id).toBe('c2');
    expect(list[0].unread).toBe(1);
  });

  it('does not increment unread for the active conversation or own messages', () => {
    const list = [conv('c1')];
    applyNewMessageToList(list, msg('m1', 'c1'), { meId: 'u1', activeId: 'c1' });
    applyNewMessageToList(list, msg('m2', 'c1', 'u1'), { meId: 'u1', activeId: null });
    expect(list[0].unread).toBe(0);
  });

  it('reports unknown conversations', () => {
    expect(applyNewMessageToList([], msg('m1', 'cX'), { meId: 'u1', activeId: null })).toBe(false);
  });

  it('marks messages as read by a user', () => {
    const list = [msg('m1', 'c1'), msg('m2', 'c1')];
    markAllRead(list, 'u1');
    expect(list.every((m) => m.readBy.includes('u1'))).toBe(true);
  });
});
