import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { I18nProvider } from './i18n';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { routeLoaders } from './lib/routePreload';

// Eager landing page for instant first paint
import { LandingPage } from './pages/LandingPage';

// Lazy-loaded Public Pages
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })));
const DemoExamPage = lazy(() => import('./pages/DemoExamPage').then((m) => ({ default: m.DemoExamPage })));
const PercentileCalculatorPage = lazy(() =>
  import('./pages/PercentileCalculatorPage').then((m) => ({ default: m.PercentileCalculatorPage }))
);

// Lazy-loaded Student Pages (shared with hover/idle prefetcher for instant switching)
const StudentDashboardPage = lazy(() => routeLoaders.dashboard().then((m) => ({ default: m.StudentDashboardPage })));
const MockTestLibraryPage = lazy(() => routeLoaders.tests().then((m) => ({ default: m.MockTestLibraryPage })));
const PreviousYearPapersPage = lazy(() => routeLoaders.pyqs().then((m) => ({ default: m.PreviousYearPapersPage })));
const SubjectPracticePage = lazy(() => routeLoaders.subjectPractice().then((m) => ({ default: m.SubjectPracticePage })));
const ChapterPracticePage = lazy(() => routeLoaders.chapterPractice().then((m) => ({ default: m.ChapterPracticePage })));
const BookmarksPage = lazy(() => routeLoaders.bookmarks().then((m) => ({ default: m.BookmarksPage })));
const RevisionCentrePage = lazy(() => routeLoaders.revision().then((m) => ({ default: m.RevisionCentrePage })));
const ExamInstructionsPage = lazy(() => import('./pages/ExamInstructionsPage').then((m) => ({ default: m.ExamInstructionsPage })));
const ActiveExamPage = lazy(() => import('./pages/ActiveExamPage').then((m) => ({ default: m.ActiveExamPage })));
const ExamResultsPage = lazy(() => import('./pages/ExamResultsPage').then((m) => ({ default: m.ExamResultsPage })));
const PerformanceAnalysisPage = lazy(() => routeLoaders.analytics().then((m) => ({ default: m.PerformanceAnalysisPage })));
const TestHistoryPage = lazy(() => routeLoaders.history().then((m) => ({ default: m.TestHistoryPage })));
const ProfilePage = lazy(() => routeLoaders.profile().then((m) => ({ default: m.ProfilePage })));
const AccountSettingsPage = lazy(() => routeLoaders.settings().then((m) => ({ default: m.AccountSettingsPage })));
const StudyPlannerPage = lazy(() => routeLoaders.planner().then((m) => ({ default: m.StudyPlannerPage })));
const LeaderboardPage = lazy(() => routeLoaders.leaderboard().then((m) => ({ default: m.LeaderboardPage })));

// Lazy-loaded Admin Pages (keeps heavy libs like xlsx out of student bundle)
const AdminDashboardPage = lazy(() => routeLoaders.admin().then((m) => ({ default: m.AdminDashboardPage })));
const QuestionBankPage = lazy(() => import('./pages/admin/QuestionBankPage').then((m) => ({ default: m.QuestionBankPage })));
const QuestionFormPage = lazy(() => import('./pages/admin/QuestionFormPage').then((m) => ({ default: m.QuestionFormPage })));
const BulkImportPage = lazy(() => import('./pages/admin/BulkImportPage').then((m) => ({ default: m.BulkImportPage })));
const TestManagementPage = lazy(() => import('./pages/admin/TestManagementPage').then((m) => ({ default: m.TestManagementPage })));
const AnswerKeyManagementPage = lazy(() => import('./pages/admin/AnswerKeyManagementPage').then((m) => ({ default: m.AnswerKeyManagementPage })));
const QuestionVerificationPage = lazy(() => import('./pages/admin/QuestionVerificationPage').then((m) => ({ default: m.QuestionVerificationPage })));
const AdminStatsPage = lazy(() => import('./pages/admin/AdminStatsPage').then((m) => ({ default: m.AdminStatsPage })));
const PercentileManagementPage = lazy(() => import('./pages/admin/PercentileManagementPage').then((m) => ({ default: m.PercentileManagementPage })));

const RouteFallback: React.FC = () => (
  <div className="route-loader" aria-label="Loading page" />
);

/** Persistent shell so topbar, sidebar, streak, and theme menus never unmount on route switches. */
const PersistentLayout: React.FC = () => (
  <Layout>
    <Suspense fallback={<RouteFallback />}>
      <Outlet />
    </Suspense>
  </Layout>
);

export function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {/* Standalone Distraction-free Routes */}
                  <Route path="/demo" element={<DemoExamPage />} />
                  <Route path="/exam/attempt/:attemptId" element={<ProtectedRoute><ActiveExamPage /></ProtectedRoute>} />

                  {/* Single Persistent Layout Shell across Public, Student & Admin pages */}
                  <Route element={<PersistentLayout />}>
                    {/* Public Routes */}
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/percentile-calculator" element={<PercentileCalculatorPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/privacy" element={<PrivacyPolicyPage />} />
                    <Route path="/terms" element={<TermsPage />} />

                    {/* Protected Student Routes */}
                    <Route path="/dashboard" element={<ProtectedRoute><StudentDashboardPage /></ProtectedRoute>} />
                    <Route path="/tests" element={<ProtectedRoute><MockTestLibraryPage /></ProtectedRoute>} />
                    <Route path="/pyqs" element={<ProtectedRoute><PreviousYearPapersPage /></ProtectedRoute>} />
                    <Route path="/practice/subject" element={<ProtectedRoute><SubjectPracticePage /></ProtectedRoute>} />
                    <Route path="/practice/chapter" element={<ProtectedRoute><ChapterPracticePage /></ProtectedRoute>} />
                    <Route path="/revision" element={<ProtectedRoute><RevisionCentrePage /></ProtectedRoute>} />
                    <Route path="/bookmarks" element={<ProtectedRoute><BookmarksPage /></ProtectedRoute>} />
                    <Route path="/exam/:testId/instructions" element={<ProtectedRoute><ExamInstructionsPage /></ProtectedRoute>} />
                    <Route path="/results/:attemptId" element={<ProtectedRoute><ExamResultsPage /></ProtectedRoute>} />
                    <Route path="/analytics" element={<ProtectedRoute><PerformanceAnalysisPage /></ProtectedRoute>} />
                    <Route path="/history" element={<ProtectedRoute><TestHistoryPage /></ProtectedRoute>} />
                    <Route path="/planner" element={<ProtectedRoute><StudyPlannerPage /></ProtectedRoute>} />
                    <Route path="/leaderboard" element={<ProtectedRoute><LeaderboardPage /></ProtectedRoute>} />
                    <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                    <Route path="/settings" element={<ProtectedRoute><AccountSettingsPage /></ProtectedRoute>} />

                    {/* Protected Admin Routes */}
                    <Route path="/admin" element={<ProtectedRoute requireAdmin><AdminDashboardPage /></ProtectedRoute>} />
                    <Route path="/admin/questions" element={<ProtectedRoute requireAdmin><QuestionBankPage /></ProtectedRoute>} />
                    <Route path="/admin/questions/new" element={<ProtectedRoute requireAdmin><QuestionFormPage /></ProtectedRoute>} />
                    <Route path="/admin/questions/:id/edit" element={<ProtectedRoute requireAdmin><QuestionFormPage /></ProtectedRoute>} />
                    <Route path="/admin/questions/import" element={<ProtectedRoute requireAdmin><BulkImportPage /></ProtectedRoute>} />
                    <Route path="/admin/tests" element={<ProtectedRoute requireAdmin><TestManagementPage /></ProtectedRoute>} />
                    <Route path="/admin/answer-keys" element={<ProtectedRoute requireAdmin><AnswerKeyManagementPage /></ProtectedRoute>} />
                    <Route path="/admin/verification" element={<ProtectedRoute requireAdmin><QuestionVerificationPage /></ProtectedRoute>} />
                    <Route path="/admin/stats" element={<ProtectedRoute requireAdmin><AdminStatsPage /></ProtectedRoute>} />
                    <Route path="/admin/percentiles" element={<ProtectedRoute requireAdmin><PercentileManagementPage /></ProtectedRoute>} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default App;

