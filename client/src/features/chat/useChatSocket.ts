import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { store, useAppDispatch, useAppSelector } from '../../app/store';
import { chatApi } from './chatApi';
import { setConnected, setOnline, setTyping } from './chatSlice';
import { appendMessage, applyNewMessageToList, markAllRead } from './cacheUpdates';
import type { Message } from './types';

let socket: Socket | null = null;
export const getSocket = () => socket;

// Opens one authenticated socket for the logged-in user and keeps the
// RTK Query cache in sync with server-pushed events.
export function useChatSocket() {
  const token = useAppSelector((s) => s.auth.token);
  const meId = useAppSelector((s) => s.auth.user?._id);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!token || !meId) return;
    const s = io({ auth: { token } });
    socket = s;

    s.on('connect', () => dispatch(setConnected(true)));
    s.on('disconnect', () => dispatch(setConnected(false)));
    s.on('presence', (ids: string[]) => dispatch(setOnline(ids)));
    s.on('typing', (p) => dispatch(setTyping(p)));
    s.on('conversation:new', () => dispatch(chatApi.util.invalidateTags(['Conversation'])));

    s.on('message:new', (msg: Message) => {
      const activeId = store.getState().chat.activeId;
      dispatch(chatApi.util.updateQueryData('getMessages', msg.conversation, (d) => appendMessage(d.messages, msg)));
      let known = true;
      dispatch(
        chatApi.util.updateQueryData('getConversations', undefined, (list) => {
          known = applyNewMessageToList(list, msg, { meId, activeId });
        })
      );
      if (!known) dispatch(chatApi.util.invalidateTags(['Conversation']));
      dispatch(setTyping({ conversationId: msg.conversation, userId: msg.sender._id, name: msg.sender.name, isTyping: false }));
      // Viewing this conversation right now → mark as read immediately
      if (activeId === msg.conversation && msg.sender._id !== meId && document.visibilityState === 'visible') {
        dispatch(chatApi.endpoints.markRead.initiate(msg.conversation));
      }
    });

    s.on('message:read', ({ conversationId, userId }: { conversationId: string; userId: string }) => {
      dispatch(chatApi.util.updateQueryData('getMessages', conversationId, (d) => markAllRead(d.messages, userId)));
    });

    return () => {
      s.close();
      socket = null;
      dispatch(setConnected(false));
    };
  }, [token, meId, dispatch]);
}
