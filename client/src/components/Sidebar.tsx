import { useState } from 'react';
import { useAppSelector } from '../app/store';
import { useGetConversationsQuery } from '../features/chat/chatApi';
import { conversationTitle, formatTime, otherParticipant } from '../features/chat/types';
import Avatar from './Avatar';

export default function Sidebar({ onSelect, onNew }: { onSelect: (id: string) => void; onNew: () => void }) {
  const me = useAppSelector((s) => s.auth.user!);
  const { activeId, online, typing } = useAppSelector((s) => s.chat);
  const { data: conversations = [], isLoading } = useGetConversationsQuery();
  const [filter, setFilter] = useState('');

  const visible = conversations.filter((c) => conversationTitle(c, me._id).toLowerCase().includes(filter.toLowerCase()));

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <h2>Chats</h2>
        <button className="btn sm primary" onClick={onNew}>+ New</button>
      </div>
      <input className="sidebar-search" placeholder="Search chats…" value={filter} onChange={(e) => setFilter(e.target.value)} />
      <ul className="conv-list">
        {isLoading && <li className="muted pad">Loading…</li>}
        {!isLoading && visible.length === 0 && <li className="muted pad">No conversations yet. Start one with “+ New”.</li>}
        {visible.map((c) => {
          const other = otherParticipant(c, me._id);
          const title = conversationTitle(c, me._id);
          const typers = typing[c._id] || [];
          const last = c.lastMessage;
          return (
            <li key={c._id}>
              <button className={`conv ${activeId === c._id ? 'active' : ''}`} onClick={() => onSelect(c._id)}>
                <Avatar id={other?._id || c._id} name={title} online={other ? online.includes(other._id) : false} />
                <div className="conv-body">
                  <div className="row between">
                    <strong className="ellipsis">{c.isGroup ? `👥 ${title}` : title}</strong>
                    {last && <small className="muted">{formatTime(last.createdAt)}</small>}
                  </div>
                  <div className="row between">
                    <span className={`ellipsis small ${typers.length ? 'typing' : 'muted'}`}>
                      {typers.length
                        ? 'typing…'
                        : last
                          ? `${last.sender._id === me._id ? 'You' : c.isGroup ? last.sender.name.split(' ')[0] : ''}${last.sender._id === me._id || c.isGroup ? ': ' : ''}${last.text}`
                          : 'No messages yet'}
                    </span>
                    {!!c.unread && <span className="unread">{c.unread}</span>}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
