import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/store';
import { setActive } from '../features/chat/chatSlice';
import { useChatSocket } from '../features/chat/useChatSocket';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';
import NewChatModal from '../components/NewChatModal';

export default function ChatPage() {
  useChatSocket();
  const activeId = useAppSelector((s) => s.chat.activeId);
  const connected = useAppSelector((s) => s.chat.connected);
  const dispatch = useAppDispatch();
  const [showNew, setShowNew] = useState(false);

  const select = (id: string | null) => dispatch(setActive(id));

  return (
    <div className={`chat-layout ${activeId ? 'has-active' : ''}`}>
      {!connected && <div className="conn-banner">Connecting to chat server…</div>}
      <Sidebar onSelect={select} onNew={() => setShowNew(true)} />
      {activeId ? (
        <ChatWindow id={activeId} onBack={() => select(null)} />
      ) : (
        <section className="chat empty-chat">
          <div className="center">
            <div className="big-emoji">💬</div>
            <h2>Welcome to ChatNest</h2>
            <p className="muted">Pick a conversation or start a new one.</p>
          </div>
        </section>
      )}
      {showNew && (
        <NewChatModal
          onClose={() => setShowNew(false)}
          onCreated={(id) => {
            setShowNew(false);
            select(id);
          }}
        />
      )}
    </div>
  );
}
