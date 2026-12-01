import { avatarColor, initials } from '../features/chat/types';

export default function Avatar({ id, name, online, size = 42 }: { id: string; name: string; online?: boolean; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, background: avatarColor(id), fontSize: size * 0.38 }}>
      {initials(name)}
      {online && <span className="online-dot" aria-label="online" />}
    </span>
  );
}
