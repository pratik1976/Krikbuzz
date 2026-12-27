import { useEffect, useRef, useState } from 'react';

const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();

export default function ProfileMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef(null);
  const avatar = useRef(null);
  const logoutButton = useRef(null);

  useEffect(() => {
    if (!open) return;
    logoutButton.current?.focus();

    const outside = (event) => {
      if (!wrapper.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        avatar.current?.focus();
      }
    };

    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const toggle = () => setOpen((current) => !current);

  const logout = () => {
    setOpen(false);
    onLogout();
  };

  return (
    <div className="profile-menu" ref={wrapper}>
      <button
        ref={avatar}
        type="button"
        className="avatar"
        aria-label={`Account menu for ${user.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        {initials(user.name)}
      </button>
      {open && (
        <div className="profile-dropdown" role="menu" aria-label={`Account menu for ${user.name}`}>
          <div className="profile-details">
            <strong className="profile-name">{user.name}</strong>
            {user.email && <span className="profile-email">{user.email}</span>}
          </div>
          <div className="profile-divider" aria-hidden="true" />
          <button ref={logoutButton} type="button" className="profile-logout" role="menuitem" onClick={logout}>
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
