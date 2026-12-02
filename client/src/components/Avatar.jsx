import { displayName } from '../utils';

const TINTS = ['#cfe0d3', '#f5dfa8', '#e9d3cf', '#d6dbe8', '#e2e6c9'];

export default function Avatar({ user, size = 36 }) {
  const name = displayName(user);
  const initials = name.split(/[\s_]+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const style = { width: size, height: size, fontSize: size * 0.38 };

  if (user?.avatarUrl) return <img className="avatar" src={user.avatarUrl} alt="" style={style} />;
  return (
    <span className="avatar avatar-initials" style={{ ...style, background: TINTS[(user?.id || 0) % TINTS.length] }} aria-hidden="true">
      {initials}
    </span>
  );
}
