import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppLauncher from './AppLauncher';
import { canUseAdmin } from '../config/access';
import './Header.css';

const initials = (user) =>
  (user?.name || user?.email || '?')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');

const GearIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const LogoutIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

const Header = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const goSettings = () => {
    setOpen(false);
    navigate('/profile');
  };

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate('/login?platform=lackoff');
  };

  return (
    <header className="header">
      <div className="header-content">
        <div className="logo" onClick={() => navigate('/')}>
          <img src="/lackoff.svg" alt="Lackoff Logo" className="logo-icon" />
          <h2>Lackoff</h2>
        </div>

        <div className="header-right">
          {isAuthenticated ? (
            <>
              <AppLauncher />
              <div className="account" ref={ref}>
                <button className="account__avatar" onClick={() => setOpen((o) => !o)} aria-label="Account" aria-expanded={open}>
                  {initials(user)}
                </button>

                {open && (
                  <div className="account__menu" role="menu">
                    <div className="account__head">
                      <div className="account__avatar account__avatar--lg">{initials(user)}</div>
                      <div className="account__who">
                        <strong>{user?.name || 'Account'}</strong>
                        <span>{user?.email || ''}</span>
                      </div>
                    </div>
                    <div className="account__sep" />
                    <button role="menuitem" className="account__item" onClick={goSettings}>
                      <GearIcon /> Settings
                    </button>
                    {canUseAdmin(user) && (
                      <button role="menuitem" className="account__item" onClick={() => { setOpen(false); navigate('/admin'); }}>
                        <ShieldIcon /> Admin panel
                      </button>
                    )}
                    <button role="menuitem" className="account__item" onClick={handleLogout}>
                      <LogoutIcon /> Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <button className="login-btn" onClick={() => navigate('/login?platform=lackoff')}>
              Login / Signup
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
