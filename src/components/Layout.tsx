import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  BookOpen,
  Layers,
  Bookmark,
  BarChart3,
  History,
  User,
  Settings,
  ShieldCheck,
  Sun,
  Moon,
  Menu,
  X,
  LogOut,
  AlertTriangle,
  Globe,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import styles from './Layout.module.css';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, profile, isAdmin, isConfigured, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t, locale, setLocale } = useI18n();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `${styles.navItem} ${isActive ? styles.navItemActive : ''}`;

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.topbarLeft}>
          {user && (
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${styles.menuToggle}`}
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              {drawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          )}
          <Link to={user ? '/dashboard' : '/'} className={styles.brandLink}>
            <span className={styles.brandMark}>JC</span>
            <span>{t.brand.name}</span>
          </Link>
        </div>

        <div className={styles.topbarRight}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}
            title="Switch interface language"
            aria-label="Switch interface language"
          >
            <Globe size={16} />
            <span>{locale.toUpperCase()}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>

          {user ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
            >
              <LogOut size={15} />
              <span>{t.nav.logout}</span>
            </button>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                {t.nav.login}
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                {t.nav.register}
              </Link>
            </>
          )}
        </div>
      </header>

      {!isConfigured && !bannerDismissed && (
        <div
          className="alert alert-warning"
          style={{
            borderRadius: 0,
            borderLeft: 0,
            borderRight: 0,
            borderTop: 0,
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.6rem 1rem',
            fontSize: '0.84rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <div>
              <strong>{t.common.supabaseMissingTitle}:</strong>{' '}
              <span>{t.common.supabaseMissingBody}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss configuration notice"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className={styles.bodyWrap}>
        {user && (
          <>
            {drawerOpen && (
              <div className={styles.drawerBackdrop} onClick={closeDrawer} />
            )}
            <aside
              className={`${styles.sidebar} ${drawerOpen ? styles.sidebarOpen : ''}`}
              aria-label="Main navigation"
            >
              <div className={styles.navSectionLabel}>Student</div>
              <NavLink to="/dashboard" className={navClass} onClick={closeDrawer}>
                <LayoutDashboard size={17} />
                <span>{t.nav.dashboard}</span>
              </NavLink>
              <NavLink to="/tests" className={navClass} onClick={closeDrawer}>
                <FileText size={17} />
                <span>{t.nav.mockTests}</span>
              </NavLink>
              <NavLink to="/pyqs" className={navClass} onClick={closeDrawer}>
                <BookOpen size={17} />
                <span>{t.nav.pyqPapers}</span>
              </NavLink>
              <NavLink to="/practice/subject" className={navClass} onClick={closeDrawer}>
                <Layers size={17} />
                <span>{t.nav.subjectPractice}</span>
              </NavLink>
              <NavLink to="/practice/chapter" className={navClass} onClick={closeDrawer}>
                <Layers size={17} />
                <span>{t.nav.chapterPractice}</span>
              </NavLink>
              <NavLink to="/bookmarks" className={navClass} onClick={closeDrawer}>
                <Bookmark size={17} />
                <span>{t.nav.bookmarks}</span>
              </NavLink>

              <div className={styles.navSectionLabel}>Performance</div>
              <NavLink to="/analytics" className={navClass} onClick={closeDrawer}>
                <BarChart3 size={17} />
                <span>{t.nav.analytics}</span>
              </NavLink>
              <NavLink to="/history" className={navClass} onClick={closeDrawer}>
                <History size={17} />
                <span>{t.nav.history}</span>
              </NavLink>

              <div className={styles.navSectionLabel}>Account</div>
              <NavLink to="/profile" className={navClass} onClick={closeDrawer}>
                <User size={17} />
                <span>{t.nav.profile}</span>
              </NavLink>
              <NavLink to="/settings" className={navClass} onClick={closeDrawer}>
                <Settings size={17} />
                <span>{t.nav.settings}</span>
              </NavLink>

              {isAdmin && (
                <>
                  <div className={styles.navSectionLabel}>Administration</div>
                  <NavLink to="/admin" className={navClass} onClick={closeDrawer}>
                    <ShieldCheck size={17} />
                    <span>{t.nav.admin}</span>
                  </NavLink>
                </>
              )}

              {profile && (
                <div
                  style={{
                    marginTop: 'auto',
                    padding: '0.75rem',
                    borderTop: '1px solid var(--border-subtle)',
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                    {profile.full_name || profile.email}
                  </div>
                  <div>Role: {profile.role}</div>
                </div>
              )}
            </aside>
          </>
        )}

        <main className={styles.mainContent}>{children}</main>
      </div>
    </div>
  );
};
