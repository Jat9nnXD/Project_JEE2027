// Centralized lazy route loaders & idle/hover prefetching for instant section switching.

export const routeLoaders = {
  dashboard: () => import('../pages/StudentDashboardPage'),
  tests: () => import('../pages/MockTestLibraryPage'),
  pyqs: () => import('../pages/PreviousYearPapersPage'),
  subjectPractice: () => import('../pages/SubjectPracticePage'),
  chapterPractice: () => import('../pages/ChapterPracticePage'),
  revision: () => import('../pages/RevisionCentrePage'),
  bookmarks: () => import('../pages/BookmarksPage'),
  analytics: () => import('../pages/PerformanceAnalysisPage'),
  history: () => import('../pages/TestHistoryPage'),
  planner: () => import('../pages/StudyPlannerPage'),
  leaderboard: () => import('../pages/LeaderboardPage'),
  profile: () => import('../pages/ProfilePage'),
  settings: () => import('../pages/AccountSettingsPage'),
  admin: () => import('../pages/admin/AdminDashboardPage'),
} as const;

const PATH_TO_LOADER: Record<string, () => Promise<unknown>> = {
  '/dashboard': routeLoaders.dashboard,
  '/tests': routeLoaders.tests,
  '/pyqs': routeLoaders.pyqs,
  '/practice/subject': routeLoaders.subjectPractice,
  '/practice/chapter': routeLoaders.chapterPractice,
  '/revision': routeLoaders.revision,
  '/bookmarks': routeLoaders.bookmarks,
  '/analytics': routeLoaders.analytics,
  '/history': routeLoaders.history,
  '/planner': routeLoaders.planner,
  '/leaderboard': routeLoaders.leaderboard,
  '/profile': routeLoaders.profile,
  '/settings': routeLoaders.settings,
  '/admin': routeLoaders.admin,
};

const prefetched = new Set<string>();

export function preloadRoute(path: string): void {
  const loader = PATH_TO_LOADER[path];
  if (!loader || prefetched.has(path)) return;
  prefetched.add(path);
  loader().catch(() => {
    prefetched.delete(path);
  });
}

let idlePreloadStarted = false;

export function preloadStudentRoutesOnIdle(): void {
  if (idlePreloadStarted || typeof window === 'undefined') return;
  idlePreloadStarted = true;

  const corePaths = [
    '/dashboard',
    '/tests',
    '/pyqs',
    '/practice/subject',
    '/practice/chapter',
    '/revision',
    '/bookmarks',
    '/analytics',
    '/planner',
    '/leaderboard',
    '/history',
  ];

  const run = () => {
    corePaths.forEach((path, idx) => {
      window.setTimeout(() => preloadRoute(path), idx * 90);
    });
  };

  const idleWindow = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof idleWindow.requestIdleCallback === 'function') {
    idleWindow.requestIdleCallback(run, { timeout: 1800 });
  } else {
    globalThis.setTimeout(run, 800);
  }
}
