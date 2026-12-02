import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import Icon from './Icon';

export default function Header() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="logo" aria-label="Forkful home">
          <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#f2b230" /><path d="M11 7v8a3 3 0 0 0 2 2.8V25h2v-7.2A3 3 0 0 0 17 15V7h-1.5v6h-1V7h-1v6h-1V7zM21 7c-1.7 0-3 2.5-3 6 0 2 1 3 2 3.4V25h2V7z" fill="#22432f" /></svg>
          <span>Forkful</span>
        </Link>

        <button type="button" className="menu-btn" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
          <Icon name={open ? 'x' : 'menu'} size={22} /><span className="sr-only">Menu</span>
        </button>

        <nav id="main-nav" className={`main-nav ${open ? 'open' : ''}`}>
          <NavLink to="/" end>Recipes</NavLink>
          {user && <NavLink to="/feed">Following</NavLink>}
          <NavLink to="/cooks">Cooks</NavLink>
          {user && <NavLink to="/collections">Collections</NavLink>}
          {isAdmin && <NavLink to="/admin">Admin</NavLink>}

          <span className="nav-spacer" />

          {user ? (
            <>
              <Link to="/recipes/new" className="btn btn-accent btn-small"><Icon name="plus" size={16} /> Share a recipe</Link>
              <NavLink to={`/users/${user.id}`} className="nav-me" title="Your profile">
                <Avatar user={user} size={32} /><span className="nav-me-name">{user.username}</span>
              </NavLink>
              <NavLink to="/settings" className="nav-text">Settings</NavLink>
              <button type="button" className="nav-text nav-logout" onClick={handleLogout}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login" className="nav-text">Log in</NavLink>
              <Link to="/register" className="btn btn-accent btn-small">Join Forkful</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
