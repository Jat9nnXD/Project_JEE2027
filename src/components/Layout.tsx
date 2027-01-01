import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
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
  Bell,
  CalendarCheck,
  Trophy,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  RotateCcw,
  MonitorDown,
  Palette,
  Check,
  Flame,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme, THEME_PALETTES } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { useToast } from '../context/ToastContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { supabase } from '../lib/supabase';
import { computeStreak, fetchUserActivityDates, type StreakSummary } from '../lib/streak';
import { preloadRoute, preloadStudentRoutesOnIdle } from '../lib/routePreload';
import styles from './Layout.module.css';

interface LayoutProps {
  children: React.ReactNode;
}

interface PlannerTaskPreview {
  id: string;
  title: string;
  completed: boolean;
}

interface SearchHit {
  label: string;
  subtitle: string;
  to: string;
  category: 'Page' | 'Chapter' | 'Mock Test';
}

const SIDEBAR_STORAGE_KEY = 'easy_learns_sidebar_collapsed';

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/tests': 'Mock Tests',
  '/pyqs': 'PYQ Papers',
  '/practice/subject': 'Practice Questions',
  '/practice/chapter': 'Chapter-wise PYQs',
  '/revision': 'Revision Centre',
  '/bookmarks': 'Bookmarks',
  '/analytics': 'Performance Analytics',
  '/planner': 'Study Planner',
  '/leaderboard': 'Leaderboard',
  '/history': 'Test History',
  '/profile': 'My Profile',
  '/settings': 'Account Settings',
  '/admin': 'Admin Dashboard',
  '/admin/questions': 'Question Bank',
  '/admin/tests': 'Test Management',
};

const QUICK_NAV_ITEMS: SearchHit[] = [
  { label: 'Overview Dashboard', subtitle: 'Stats, Readiness Score & weekly activity', to: '/dashboard', category: 'Page' },
  { label: 'Practice Questions', subtitle: 'Subject-wise Physics, Chemistry & Maths', to: '/practice/subject', category: 'Page' },
  { label: 'Chapter-wise PYQs', subtitle: 'Filtered PYQ practice & Learn/Test modes', to: '/practice/chapter', category: 'Page' },
  { label: 'Mock Test Centre', subtitle: 'Full-length NTA CBT examinations', to: '/tests', category: 'Page' },
  { label: 'Performance Analytics', subtitle: 'Exam Readiness Score & topic breakdown', to: '/analytics', category: 'Page' },
  { label: 'Revision Centre', subtitle: 'Incorrect, bookmarked & marked-for-review Qs', to: '/revision', category: 'Page' },
  { label: 'Bookmarks', subtitle: 'Saved questions for quick revision', to: '/bookmarks', category: 'Page' },
  { label: 'My Profile', subtitle: 'Avatar, Student ID, target percentile & stats', to: '/profile', category: 'Page' },
  { label: 'Study Planner', subtitle: 'Daily targets & revision checklist', to: '/planner', category: 'Page' },
  { label: 'Leaderboard', subtitle: 'Community mock test rankings', to: '/leaderboard', category: 'Page' },
];

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, profile, isAdmin, isConfigured, signOut } = useAuth();
  const { theme, palette, toggleTheme, setPalette } = useTheme();
  const { t, locale, setLocale } = useI18n();
  const { showToast } = useToast();
  const { canInstall, promptInstall } = usePwaInstall();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);
  const [streak, setStreak] = useState<StreakSummary>(() => computeStreak([]));
  const [pendingPlannerTasks, setPendingPlannerTasks] = useState<PlannerTaskPreview[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [remoteHits, setRemoteHits] = useState<SearchHit[]>([]);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<HTMLDivElement | null>(null);
  const streakRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setThemeMenuOpen(false);
        setStreakOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen || !supabase) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      return;
    }
    let cancelled = false;
    const id = window.setTimeout(async () => {
      if (!supabase) return;
      const [{ data: chapData }, { data: testData }] = await Promise.all([
        supabase
          .from('chapters')
          .select('name, subject:subjects(name)')
          .ilike('name', `%${q}%`)
          .limit(5),
        supabase
          .from('tests')
          .select('id, title, total_questions')
          .eq('is_published', true)
          .ilike('title', `%${q}%`)
          .limit(5),
      ]);
      if (cancelled) return;
      const hits: SearchHit[] = [];
      for (const c of (chapData as unknown as Array<{ name: string; subject?: { name: string } | null }>) ?? []) {
        hits.push({
          label: c.name,
          subtitle: c.subject?.name ? `${c.subject.name} chapter` : 'Chapter-wise PYQs',
          to: '/practice/chapter',
          category: 'Chapter',
        });
      }
      for (const test of (testData as Array<{ id: string; title: string; total_questions: number }>) ?? []) {
        hits.push({
          label: test.title,
          subtitle: `${test.total_questions} Questions • Mock Test`,
          to: `/exam/${test.id}/instructions`,
          category: 'Mock Test',
        });
      }
      setRemoteHits(hits);
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [searchOpen, searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(target)) {
        setThemeMenuOpen(false);
      }
      if (streakRef.current && !streakRef.current.contains(target)) {
        setStreakOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchUserActivityDates(user.id).then((dates) => {
      if (!cancelled) {
        setStreak(computeStreak(dates));
      }
    });
    preloadStudentRoutesOnIdle();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!user) return;
    const id = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(`easy_learns_planner_${user.id}`);
        if (!raw) {
          setPendingPlannerTasks([]);
          return;
        }
        const parsed = JSON.parse(raw) as { tasks?: PlannerTaskPreview[] };
        const pending = (parsed.tasks ?? []).filter((item) => !item.completed).slice(0, 3);
        setPendingPlannerTasks(pending);
      } catch {
        setPendingPlannerTasks([]);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [user, notifOpen]);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setDrawerOpen(false);
    await signOut();
    navigate('/login');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `${styles.navItem} ${isActive ? styles.navItemActive : ''}`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `${styles.mobileBottomItem} ${isActive ? styles.mobileBottomItemActive : ''}`;

  const closeDrawer = () => setDrawerOpen(false);

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Student';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('') || 'S';

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.topbarLeft}>
          {user && (
            <>
              <button
                type="button"
                className={`btn btn-ghost btn-sm ${styles.menuToggle}`}
                onClick={() => setDrawerOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
              >
                {drawerOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              <button
                type="button"
                className={`btn btn-ghost btn-sm ${styles.desktopCollapseBtn}`}
                onClick={toggleSidebarCollapse}
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
              </button>
            </>
          )}
          <Link to={user ? '/dashboard' : '/'} className={styles.brandLink}>
            <span className={styles.brandMark}>EL</span>
            <span>{t.brand.name}</span>
          </Link>
          {ROUTE_TITLES[location.pathname] && (
            <span className={styles.pageTitlePill}>{ROUTE_TITLES[location.pathname]}</span>
          )}
        </div>

        <div className={styles.topbarRight}>
          {user && (
            <button
              type="button"
              className={styles.searchTrigger}
              onClick={() => {
                setSearchQuery('');
                setRemoteHits([]);
                setSearchOpen(true);
              }}
              aria-label="Global search"
              title="Search pages, chapters & mock tests (Ctrl+K)"
            >
              <Search size={15} />
              <span className={styles.searchLabel}>Search</span>
              <span className={styles.searchKbd}>Ctrl K</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}
            title="Switch interface language"
            aria-label="Switch interface language"
          >
            <Globe size={16} />
            <span className={styles.langLabel}>{locale.toUpperCase()}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={(e) => toggleTheme(e)}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>

          <div className={styles.popoverWrap} ref={themeRef}>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => {
                setThemeMenuOpen((prev) => !prev);
                setStreakOpen(false);
                setNotifOpen(false);
                setProfileMenuOpen(false);
              }}
              aria-label="Change theme"
              aria-expanded={themeMenuOpen}
              title="Themes & Appearance"
            >
              <Palette size={17} />
            </button>

            {themeMenuOpen && (
              <div className={`${styles.dropdownMenu} ${styles.themeMenu}`} role="dialog" aria-label="Theme changer">
                <div className={styles.dropdownHeader}>
                  <strong>Theme &amp; Appearance</strong>
                </div>
                <div className={styles.themeModeRow}>
                  <button
                    type="button"
                    className={`${styles.themeModeBtn} ${theme === 'light' ? styles.themeModeBtnActive : ''}`}
                    onClick={(e) => {
                      if (theme !== 'light') toggleTheme(e);
                    }}
                  >
                    <Sun size={14} />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    className={`${styles.themeModeBtn} ${theme === 'dark' ? styles.themeModeBtnActive : ''}`}
                    onClick={(e) => {
                      if (theme !== 'dark') toggleTheme(e);
                    }}
                  >
                    <Moon size={14} />
                    <span>Dark</span>
                  </button>
                </div>
                <div className={styles.dropdownDivider} />
                <div className={styles.paletteList} role="group" aria-label="Color theme">
                  {THEME_PALETTES.map((item) => {
                    const isActive = palette === item.id;
                    const color = theme === 'dark' ? item.darkSwatch : item.swatch;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`${styles.paletteItem} ${isActive ? styles.paletteItemActive : ''}`}
                        onClick={() => setPalette(item.id)}
                        aria-pressed={isActive}
                      >
                        <span className={styles.paletteSwatchRow}>
                          <span className={styles.paletteSwatch} style={{ backgroundColor: color }} />
                          <span>{item.label}</span>
                        </span>
                        {isActive && <Check size={14} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {canInstall && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={async () => {
                const result = await promptInstall();
                if (result === 'accepted') {
                  showToast('Easy Learns has been installed.', 'success');
                } else if (result === 'ios') {
                  showToast('Tap Share, then "Add to Home Screen" to install Easy Learns.', 'info');
                }
              }}
              title="Install Easy Learns app"
              aria-label="Install app"
            >
              <MonitorDown size={16} />
              <span className={styles.installLabel}>Install</span>
            </button>
          )}

          {user ? (
            <>
              <div className={styles.popoverWrap} ref={streakRef}>
                <button
                  type="button"
                  className={`${styles.streakBtn} ${streak.currentStreak > 0 ? styles.streakBtnActive : ''}`}
                  onClick={() => {
                    setStreakOpen((prev) => !prev);
                    setThemeMenuOpen(false);
                    setNotifOpen(false);
                    setProfileMenuOpen(false);
                  }}
                  aria-label={`Study streak: ${streak.currentStreak} days`}
                  aria-expanded={streakOpen}
                  title="Daily Study Streak"
                >
                  <Flame size={15} />
                  <span>{streak.currentStreak}d</span>
                </button>

                {streakOpen && (
                  <div className={`${styles.dropdownMenu} ${styles.streakMenu}`} role="dialog" aria-label="Study streak">
                    <div className={styles.dropdownHeader}>
                      <strong>Study Streak</strong>
                    </div>
                    <div className={styles.streakHero}>
                      <div>
                        <div className={styles.streakCount}>
                          {streak.currentStreak} {streak.currentStreak === 1 ? 'day' : 'days'}
                        </div>
                        <div className={styles.streakSub}>
                          Longest: {streak.longestStreak} {streak.longestStreak === 1 ? 'day' : 'days'} · Total: {streak.totalActiveDays}
                        </div>
                      </div>
                      {streak.activeToday && <span className={styles.streakBadge}>Active today</span>}
                    </div>
                    <div className={styles.streakWeekRow}>
                      {streak.last7Days.map((day) => (
                        <div key={day.dateKey} className={styles.streakDayCell} title={day.dateKey}>
                          <span
                            className={`${styles.streakDot} ${day.active ? styles.streakDotActive : ''} ${day.isToday ? styles.streakDotToday : ''}`}
                          >
                            {day.active && <Flame size={11} />}
                          </span>
                          <span>{day.label}</span>
                        </div>
                      ))}
                    </div>
                    <div className={styles.dropdownDivider} />
                    <Link
                      to="/dashboard"
                      className={styles.dropdownItem}
                      style={{ color: 'var(--accent-text)', fontWeight: 500 }}
                      onClick={() => setStreakOpen(false)}
                    >
                      View progress on Dashboard
                    </Link>
                  </div>
                )}
              </div>

              <div className={styles.popoverWrap} ref={notifRef}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    setProfileMenuOpen(false);
                    setThemeMenuOpen(false);
                    setStreakOpen(false);
                  }}
                  aria-label="Notifications"
                  title="Notifications"
                >
                  <Bell size={18} />
                  {pendingPlannerTasks.length > 0 && <span className={styles.notifDot} />}
                </button>

                {notifOpen && (
                  <div className={`${styles.dropdownMenu} ${styles.notifMenu}`} role="dialog" aria-label="Notifications">
                    <div className={styles.dropdownHeader}>
                      <strong>Study Reminders</strong>
                    </div>
                    {pendingPlannerTasks.length === 0 ? (
                      <div style={{ padding: '0.85rem 0.9rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        No pending study tasks. Add daily targets in the Study Planner to see reminders here.
                      </div>
                    ) : (
                      <div>
                        {pendingPlannerTasks.map((task) => (
                          <Link
                            key={task.id}
                            to="/planner"
                            className={styles.dropdownItem}
                            onClick={() => setNotifOpen(false)}
                          >
                            <CalendarCheck size={15} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {task.title}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                    <div className={styles.dropdownDivider} />
                    <Link
                      to="/planner"
                      className={styles.dropdownItem}
                      style={{ color: 'var(--accent-text)', fontWeight: 500 }}
                      onClick={() => setNotifOpen(false)}
                    >
                      Open Study Planner
                    </Link>
                  </div>
                )}
              </div>

              <div className={styles.popoverWrap} ref={profileRef}>
                <button
                  type="button"
                  className={styles.profileTrigger}
                  onClick={() => {
                    setProfileMenuOpen((prev) => !prev);
                    setNotifOpen(false);
                    setThemeMenuOpen(false);
                    setStreakOpen(false);
                  }}
                  aria-label="Account menu"
                >
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={displayName}
                      className={styles.avatarCircle}
                      style={{ objectFit: 'cover' }}
                    />
                  ) : (
                    <span className={styles.avatarCircle}>{initials}</span>
                  )}
                  <span className={styles.profileName}>{displayName}</span>
                  <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
                </button>

                {profileMenuOpen && (
                  <div className={styles.dropdownMenu} role="menu">
                    <div className={styles.dropdownHeader}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{displayName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {profile?.email || user.email}
                      </div>
                    </div>
                    <Link to="/profile" className={styles.dropdownItem} onClick={() => setProfileMenuOpen(false)}>
                      <User size={15} />
                      <span>{t.nav.profile}</span>
                    </Link>
                    <Link to="/settings" className={styles.dropdownItem} onClick={() => setProfileMenuOpen(false)}>
                      <Settings size={15} />
                      <span>{t.nav.settings}</span>
                    </Link>
                    {isAdmin && (
                      <Link to="/admin" className={styles.dropdownItem} onClick={() => setProfileMenuOpen(false)}>
                        <ShieldCheck size={15} />
                        <span>{t.nav.admin}</span>
                      </Link>
                    )}
                    <div className={styles.dropdownDivider} />
                    <button
                      type="button"
                      className={styles.dropdownItem}
                      style={{ color: 'var(--status-danger)' }}
                      onClick={handleLogout}
                    >
                      <LogOut size={15} />
                      <span>{t.nav.logout}</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                {t.nav.login}
              </Link>
              <Link to="/register" className="btn btn-outline btn-sm">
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
              className={`${styles.sidebar} ${sidebarCollapsed ? styles.sidebarCollapsed : ''} ${
                drawerOpen ? styles.sidebarOpen : ''
              }`}
              aria-label="Main navigation"
            >
              <div className={styles.navSectionLabel}>Practice</div>
              <NavLink to="/dashboard" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/dashboard')} onFocus={() => preloadRoute('/dashboard')} onTouchStart={() => preloadRoute('/dashboard')} title={t.nav.dashboard}>
                <LayoutDashboard size={17} />
                <span className={styles.navLabel}>{t.nav.dashboard}</span>
              </NavLink>
              <NavLink to="/tests" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/tests')} onFocus={() => preloadRoute('/tests')} onTouchStart={() => preloadRoute('/tests')} title={t.nav.mockTests}>
                <FileText size={17} />
                <span className={styles.navLabel}>{t.nav.mockTests}</span>
              </NavLink>
              <NavLink to="/pyqs" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/pyqs')} onFocus={() => preloadRoute('/pyqs')} onTouchStart={() => preloadRoute('/pyqs')} title="Question Bank / PYQs">
                <BookOpen size={17} />
                <span className={styles.navLabel}>Question Bank / PYQs</span>
              </NavLink>
              <NavLink to="/practice/subject" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/practice/subject')} onFocus={() => preloadRoute('/practice/subject')} onTouchStart={() => preloadRoute('/practice/subject')} title={t.nav.subjectPractice}>
                <Layers size={17} />
                <span className={styles.navLabel}>{t.nav.subjectPractice}</span>
              </NavLink>
              <NavLink to="/practice/chapter" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/practice/chapter')} onFocus={() => preloadRoute('/practice/chapter')} onTouchStart={() => preloadRoute('/practice/chapter')} title={t.nav.chapterPractice}>
                <Layers size={17} />
                <span className={styles.navLabel}>{t.nav.chapterPractice}</span>
              </NavLink>
              <NavLink to="/revision" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/revision')} onFocus={() => preloadRoute('/revision')} onTouchStart={() => preloadRoute('/revision')} title="Revision Centre">
                <RotateCcw size={17} />
                <span className={styles.navLabel}>Revision Centre</span>
              </NavLink>
              <NavLink to="/bookmarks" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/bookmarks')} onFocus={() => preloadRoute('/bookmarks')} onTouchStart={() => preloadRoute('/bookmarks')} title={t.nav.bookmarks}>
                <Bookmark size={17} />
                <span className={styles.navLabel}>{t.nav.bookmarks}</span>
              </NavLink>

              <div className={styles.navSectionLabel}>Insights &amp; Plan</div>
              <NavLink to="/analytics" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/analytics')} onFocus={() => preloadRoute('/analytics')} onTouchStart={() => preloadRoute('/analytics')} title={t.nav.analytics}>
                <BarChart3 size={17} />
                <span className={styles.navLabel}>{t.nav.analytics}</span>
              </NavLink>
              <NavLink to="/planner" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/planner')} onFocus={() => preloadRoute('/planner')} onTouchStart={() => preloadRoute('/planner')} title="Study Planner">
                <CalendarCheck size={17} />
                <span className={styles.navLabel}>Study Planner</span>
              </NavLink>
              <NavLink to="/leaderboard" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/leaderboard')} onFocus={() => preloadRoute('/leaderboard')} onTouchStart={() => preloadRoute('/leaderboard')} title="Leaderboard">
                <Trophy size={17} />
                <span className={styles.navLabel}>Leaderboard</span>
              </NavLink>
              <NavLink to="/history" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/history')} onFocus={() => preloadRoute('/history')} onTouchStart={() => preloadRoute('/history')} title={t.nav.history}>
                <History size={17} />
                <span className={styles.navLabel}>{t.nav.history}</span>
              </NavLink>

              <div className={styles.navSectionLabel}>Account</div>
              <NavLink to="/profile" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/profile')} onFocus={() => preloadRoute('/profile')} onTouchStart={() => preloadRoute('/profile')} title={t.nav.profile}>
                <User size={17} />
                <span className={styles.navLabel}>{t.nav.profile}</span>
              </NavLink>
              <NavLink to="/settings" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/settings')} onFocus={() => preloadRoute('/settings')} onTouchStart={() => preloadRoute('/settings')} title={t.nav.settings}>
                <Settings size={17} />
                <span className={styles.navLabel}>{t.nav.settings}</span>
              </NavLink>

              {isAdmin && (
                <>
                  <div className={styles.navSectionLabel}>Administration</div>
                  <NavLink to="/admin" className={navClass} onClick={closeDrawer} onMouseEnter={() => preloadRoute('/admin')} onFocus={() => preloadRoute('/admin')} onTouchStart={() => preloadRoute('/admin')} title={t.nav.admin}>
                    <ShieldCheck size={17} />
                    <span className={styles.navLabel}>{t.nav.admin}</span>
                  </NavLink>
                </>
              )}

              {profile && (
                <div className={styles.sidebarFooter}>
                  {profile.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={displayName}
                      className={styles.avatarCircle}
                      style={{ objectFit: 'cover' }}
                    />
                  ) : (
                    <span className={styles.avatarCircle}>{initials}</span>
                  )}
                  <div className={styles.sidebarUserText} style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {profile.full_name || profile.email}
                    </div>
                    <div style={{ textTransform: 'capitalize' }}>{profile.role}</div>
                  </div>
                </div>
              )}
            </aside>
          </>
        )}

        <main className={`${styles.mainContent} ${user ? styles.mainContentWithBottomNav : ''}`}>
          <div key={location.pathname} className="page-enter">
            {children}
          </div>
        </main>
      </div>

      {user && (
        <nav className={styles.mobileBottomNav} aria-label="Mobile quick navigation">
          <NavLink to="/dashboard" className={mobileNavClass} onTouchStart={() => preloadRoute('/dashboard')}>
            <LayoutDashboard size={18} />
            <span>Home</span>
          </NavLink>
          <NavLink to="/tests" className={mobileNavClass} onTouchStart={() => preloadRoute('/tests')}>
            <FileText size={18} />
            <span>Tests</span>
          </NavLink>
          <NavLink to="/pyqs" className={mobileNavClass} onTouchStart={() => preloadRoute('/pyqs')}>
            <BookOpen size={18} />
            <span>PYQs</span>
          </NavLink>
          <NavLink to="/planner" className={mobileNavClass} onTouchStart={() => preloadRoute('/planner')}>
            <CalendarCheck size={18} />
            <span>Planner</span>
          </NavLink>
          <NavLink to="/analytics" className={mobileNavClass} onTouchStart={() => preloadRoute('/analytics')}>
            <BarChart3 size={18} />
            <span>Analytics</span>
          </NavLink>
        </nav>
      )}

      {searchOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Global search"
          onClick={() => setSearchOpen(false)}
          style={{ alignItems: 'flex-start', paddingTop: '10vh' }}
        >
          <div
            className="modal-dialog"
            style={{ maxWidth: '560px', padding: 0, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1rem', borderBottom: '1px solid var(--border-subtle)' }}>
              <Search size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <input
                type="text"
                autoFocus
                className="form-input"
                placeholder="Search pages, chapters, or tests"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ border: 'none', padding: '0.2rem 0', backgroundColor: 'transparent', outline: 'none', boxShadow: 'none' }}
              />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSearchOpen(false)}>
                Esc
              </button>
            </div>
            <div className="elastic-scroll" style={{ maxHeight: '340px', overflowY: 'auto', padding: '0.5rem' }}>
              {[
                ...QUICK_NAV_ITEMS.filter(
                  (item) =>
                    !searchQuery.trim() ||
                    item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
                    item.subtitle.toLowerCase().includes(searchQuery.trim().toLowerCase())
                ),
                ...(searchQuery.trim().length >= 2 ? remoteHits : []),
              ].map((hit) => (
                <Link
                  key={`${hit.category}-${hit.to}-${hit.label}`}
                  to={hit.to}
                  onClick={() => setSearchOpen(false)}
                  className={styles.dropdownItem}
                  style={{ borderRadius: 'var(--radius-sm)', justifyContent: 'space-between' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{hit.label}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {hit.subtitle}
                    </div>
                  </div>
                  <span className="badge badge-neutral" style={{ flexShrink: 0 }}>{hit.category}</span>
                </Link>
              ))}
              {searchQuery.trim().length >= 2 &&
                remoteHits.length === 0 &&
                QUICK_NAV_ITEMS.filter(
                  (i) =>
                    i.label.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
                    i.subtitle.toLowerCase().includes(searchQuery.trim().toLowerCase())
                ).length === 0 && (
                  <div style={{ padding: '1.25rem', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    No matching pages, chapters, or mock tests found.
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
