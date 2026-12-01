import { useEffect, useState } from 'react';
import { useCreateConversationMutation, useSearchUsersQuery } from '../features/chat/chatApi';
import type { ChatUser } from '../features/chat/types';
import { errorMessage } from '../app/api';
import Avatar from './Avatar';

export default function NewChatModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [selected, setSelected] = useState<ChatUser[]>([]);
  const [groupName, setGroupName] = useState('');
  const [error, setError] = useState('');
  const { data: users = [], isFetching } = useSearchUsersQuery(debounced);
  const [create, { isLoading }] = useCreateConversationMutation();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const toggle = (u: ChatUser) =>
    setSelected((s) => (s.some((x) => x._id === u._id) ? s.filter((x) => x._id !== u._id) : [...s, u]));

  async function start() {
    setError('');
    try {
      const conv =
        selected.length === 1
          ? await create({ userId: selected[0]._id }).unwrap()
          : await create({ name: groupName.trim(), participants: selected.map((u) => u._id) }).unwrap();
      onCreated(conv._id);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const isGroup = selected.length > 1;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal stack" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2>New chat</h2>
          <button className="btn sm" onClick={onClose}>✕</button>
        </div>
        <input placeholder="Search people by name or email" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
        {selected.length > 0 && (
          <div className="row">
            {selected.map((u) => (
              <button key={u._id} className="chip" onClick={() => toggle(u)}>{u.name} ✕</button>
            ))}
          </div>
        )}
        {isGroup && <input placeholder="Group name" value={groupName} onChange={(e) => setGroupName(e.target.value)} />}
        <ul className="user-list">
          {isFetching && users.length === 0 && <li className="muted">Searching…</li>}
          {!isFetching && users.length === 0 && <li className="muted">No users found</li>}
          {users.map((u) => {
            const checked = selected.some((x) => x._id === u._id);
            return (
              <li key={u._id}>
                <label className="user-item">
                  <input type="checkbox" checked={checked} onChange={() => toggle(u)} />
                  <Avatar id={u._id} name={u.name} size={34} />
                  <span className="stack0">
                    <strong>{u.name}</strong>
                    <small className="muted">{u.email}</small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {error && <p className="error">{error}</p>}
        <button
          className="btn primary"
          disabled={selected.length === 0 || (isGroup && groupName.trim().length < 2) || isLoading}
          onClick={start}
        >
          {isGroup ? `Create group (${selected.length + 1} people)` : 'Start chat'}
        </button>
        <small className="muted">Select one person for a direct chat, or several to create a group.</small>
      </div>
    </div>
  );
}
