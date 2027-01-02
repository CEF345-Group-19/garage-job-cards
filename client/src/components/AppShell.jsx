import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { API_MODE } from '../api/index.js';
import { useAuth } from '../lib/AuthContext.jsx';
import { useI18n } from '../lib/I18nContext.jsx';
import { getNavItemsForRole } from '../lib/permissions.js';
import { Icon, LogoMark } from './Icons.jsx';

export function AppShell() {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const navItems = getNavItemsForRole(user?.role);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      {!online && (
        <div className="offline-strip" role="alert">
          {t('app.offline')}
        </div>
      )}

      <header className="topbar">
        <div className="topbar__inner">
          <NavLink to="/" className="brand" aria-label={t('app.name')}>
            <LogoMark size={34} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="brand__word">{t('app.name')}</span>
              <span className="brand__tag">{t('app.tagline')}</span>
            </div>
          </NavLink>

          <div className="topbar__right">
            {API_MODE === 'mock' && <span className="mode-tag">{t('app.mockBadge')}</span>}

            <div className="lang-toggle" role="group" aria-label="Language">
              <button
                type="button"
                className={lang === 'en' ? 'is-active' : ''}
                onClick={() => setLang('en')}
              >
                EN
              </button>
              <button
                type="button"
                className={lang === 'fr' ? 'is-active' : ''}
                onClick={() => setLang('fr')}
              >
                FR
              </button>
            </div>

            <div className="user-pill">
              <span className="user-pill__name">{user?.fullName}</span>
              <span className="user-pill__role">{t(`role.${user?.role}`)}</span>
            </div>

            <button
              type="button"
              className="btn btn--ghost-light btn--sm"
              onClick={handleLogout}
              aria-label={t('app.signOut')}
            >
              <Icon name="logout" />
              <span className="brand__tag" style={{ color: '#fff', fontSize: '0.78rem' }}>
                {t('app.signOut')}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="shell__body">
        <aside className="sidebar" aria-label="Primary">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `navlink${isActive ? ' is-active' : ''}`}
            >
              <Icon name={item.icon} />
              <span>{t(item.key)}</span>
            </NavLink>
          ))}
        </aside>

        <main id="main-content" className="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <nav className="bottomnav" aria-label="Mobile">
        {navItems.slice(0, 5).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) => `navlink${isActive ? ' is-active' : ''}`}
          >
            <Icon name={item.icon} />
            <span>{t(item.key)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
