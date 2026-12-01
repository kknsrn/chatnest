import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../app/store';
import {
  chatApi,
  useGetConversationsQuery,
  useGetMessagesQuery,
  useLazyGetOlderMessagesQuery,
  useMarkReadMutation,
  useSendMessageMutation,
} from '../features/chat/chatApi';
import { getSocket } from '../features/chat/useChatSocket';
import { conversationTitle, formatTime, otherParticipant, type Message } from '../features/chat/types';
import Avatar from './Avatar';

export default function ChatWindow({ id, onBack }: { id: string; onBack: () => void }) {
  const me = useAppSelector((s) => s.auth.user!);
  const { online, typing } = useAppSelector((s) => s.chat);
  const { data: conversations = [] } = useGetConversationsQuery();
  const conv = conversations.find((c) => c._id === id);
  const { data, isLoading } = useGetMessagesQuery(id);
  const [loadOlder, olderState] = useLazyGetOlderMessagesQuery();
  const [older, setOlder] = useState<Message[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState<boolean | null>(null);
  const [text, setText] = useState('');
  const [send, sendState] = useSendMessageMutation();
  const [markRead] = useMarkReadMutation();
  const dispatch = useAppDispatch();
  const listRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>();
  const keepScroll = useRef<number | null>(null);

  const messages = [...older, ...(data?.messages || [])];
  const hasMore = hasMoreOlder ?? data?.hasMore ?? false;

  // Reset local pagination + mark as read when switching conversations
  useEffect(() => {
    setOlder([]);
    setHasMoreOlder(null);
    setText('');
    markRead(id).then(() => {
      dispatch(
        chatApi.util.updateQueryData('getConversations', undefined, (list) => {
          const c = list.find((x) => x._id === id);
          if (c) c.unread = 0;
        })
      );
    });
  }, [id, markRead, dispatch]);

  // Stick to bottom on new messages; preserve position when loading older ones
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (keepScroll.current !== null) {
      el.scrollTop = el.scrollHeight - keepScroll.current;
      keepScroll.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, typing[id]?.length]);

  async function fetchOlder() {
    if (!messages.length) return;
    keepScroll.current = listRef.current ? listRef.current.scrollHeight - listRef.current.scrollTop : null;
    const res = await loadOlder({ id, before: messages[0].createdAt }).unwrap();
    setOlder((prev) => [...res.messages, ...prev]);
    setHasMoreOlder(res.hasMore);
  }

  function emitTyping(isTyping: boolean) {
    getSocket()?.emit('typing', { conversationId: id, isTyping });
  }

  function onChange(v: string) {
    setText(v);
    emitTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitTyping(false), 1500);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText('');
    clearTimeout(typingTimer.current);
    emitTyping(false);
    const msg = await send({ id, text: value }).unwrap();
    // The socket also delivers it; appending here makes the UI instant even if the socket is slow
    dispatch(
      chatApi.util.updateQueryData('getMessages', id, (d) => {
        if (!d.messages.some((m) => m._id === msg._id)) d.messages.push(msg);
      })
    );
  }

  if (!conv) return <section className="chat empty-chat muted">Loading conversation…</section>;

  const other = otherParticipant(conv, me._id);
  const title = conversationTitle(conv, me._id);
  const typers = (typing[id] || []).filter((t) => t.userId !== me._id);
  const status = typers.length
    ? `${conv.isGroup ? typers.map((t) => t.name.split(' ')[0]).join(', ') + ' ' : ''}typing…`
    : conv.isGroup
      ? `${conv.participants.length} members · ${conv.participants.filter((p) => online.includes(p._id)).length} online`
      : other && online.includes(other._id)
        ? 'Online'
        : 'Offline';

  // Index of my last message that the other side has read (for the "Seen" marker)
  const lastSeenIdx = messages.reduce(
    (acc, m, i) => (m.sender._id === me._id && m.readBy.some((u) => u !== me._id) ? i : acc),
    -1
  );

  return (
    <section className="chat">
      <header className="chat-head">
        <button className="btn sm back" onClick={onBack} aria-label="Back">←</button>
        <Avatar id={other?._id || conv._id} name={title} online={other ? online.includes(other._id) : false} size={38} />
        <div>
          <strong>{title}</strong>
          <div className={`small ${typers.length ? 'typing' : 'muted'}`}>{status}</div>
        </div>
      </header>

      <div className="messages" ref={listRef}>
        {hasMore && (
          <button className="btn sm load-older" onClick={fetchOlder} disabled={olderState.isFetching}>
            {olderState.isFetching ? 'Loading…' : 'Load older messages'}
          </button>
        )}
        {isLoading && <p className="muted center">Loading messages…</p>}
        {!isLoading && messages.length === 0 && <p className="muted center">Say hello 👋</p>}
        {messages.map((m, i) => {
          const mine = m.sender._id === me._id;
          const showName = conv.isGroup && !mine && messages[i - 1]?.sender._id !== m.sender._id;
          return (
            <div key={m._id} className={`bubble-row ${mine ? 'mine' : ''}`}>
              <div className="bubble">
                {showName && <div className="sender">{m.sender.name}</div>}
                <span className="text">{m.text}</span>
                <span className="time">{formatTime(m.createdAt)}</span>
              </div>
              {i === lastSeenIdx && <div className="seen">Seen ✓✓</div>}
            </div>
          );
        })}
        {typers.length > 0 && (
          <div className="bubble-row">
            <div className="bubble typing-bubble"><span /><span /><span /></div>
          </div>
        )}
      </div>

      <form className="composer" onSubmit={onSubmit}>
        <input
          value={text}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type a message"
          aria-label="Message"
          maxLength={4000}
          autoFocus
        />
        <button className="btn primary" disabled={!text.trim() || sendState.isLoading}>Send</button>
      </form>
    </section>
  );
}
