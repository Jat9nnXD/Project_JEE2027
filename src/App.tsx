import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { I18nProvider } from './i18n';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';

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

// Lazy-loaded Student Pages
const StudentDashboardPage = lazy(() => import('./pages/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage })));
const MockTestLibraryPage = lazy(() => import('./pages/MockTestLibraryPage').then((m) => ({ default: m.MockTestLibraryPage })));
const PreviousYearPapersPage = lazy(() => import('./pages/PreviousYearPapersPage').then((m) => ({ default: m.PreviousYearPapersPage })));
const SubjectPracticePage = lazy(() => import('./pages/SubjectPracticePage').then((m) => ({ default: m.SubjectPracticePage })));
const ChapterPracticePage = lazy(() => import('./pages/ChapterPracticePage').then((m) => ({ default: m.ChapterPracticePage })));
const BookmarksPage = lazy(() => import('./pages/BookmarksPage').then((m) => ({ default: m.BookmarksPage })));
const RevisionCentrePage = lazy(() => import('./pages/RevisionCentrePage').then((m) => ({ default: m.RevisionCentrePage })));
const ExamInstructionsPage = lazy(() => import('./pages/ExamInstructionsPage').then((m) => ({ default: m.ExamInstructionsPage })));
const ActiveExamPage = lazy(() => import('./pages/ActiveExamPage').then((m) => ({ default: m.ActiveExamPage })));
const ExamResultsPage = lazy(() => import('./pages/ExamResultsPage').then((m) => ({ default: m.ExamResultsPage })));
const PerformanceAnalysisPage = lazy(() => import('./pages/PerformanceAnalysisPage').then((m) => ({ default: m.PerformanceAnalysisPage })));
const TestHistoryPage = lazy(() => import('./pages/TestHistoryPage').then((m) => ({ default: m.TestHistoryPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const AccountSettingsPage = lazy(() => import('./pages/AccountSettingsPage').then((m) => ({ default: m.AccountSettingsPage })));
const StudyPlannerPage = lazy(() => import('./pages/StudyPlannerPage').then((m) => ({ default: m.StudyPlannerPage })));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })));

// Lazy-loaded Admin Pages (keeps heavy libs like xlsx out of student bundle)
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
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

const WithLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Layout>
    <Suspense fallback={<RouteFallback />}>
      {children}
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
                  {/* Public Routes */}
                  <Route path="/" element={<Layout><LandingPage /></Layout>} />
                  <Route path="/demo" element={<DemoExamPage />} />
                  <Route path="/percentile-calculator" element={<WithLayout><PercentileCalculatorPage /></WithLayout>} />
                  <Route path="/login" element={<WithLayout><LoginPage /></WithLayout>} />
                  <Route path="/register" element={<WithLayout><RegisterPage /></WithLayout>} />
                  <Route path="/forgot-password" element={<WithLayout><ForgotPasswordPage /></WithLayout>} />
                  <Route path="/reset-password" element={<WithLayout><ResetPasswordPage /></WithLayout>} />
                  <Route path="/privacy" element={<WithLayout><PrivacyPolicyPage /></WithLayout>} />
                  <Route path="/terms" element={<WithLayout><TermsPage /></WithLayout>} />

                  {/* Protected Student Routes */}
                  <Route path="/dashboard" element={<ProtectedRoute><WithLayout><StudentDashboardPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/tests" element={<ProtectedRoute><WithLayout><MockTestLibraryPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/pyqs" element={<ProtectedRoute><WithLayout><PreviousYearPapersPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/practice/subject" element={<ProtectedRoute><WithLayout><SubjectPracticePage /></WithLayout></ProtectedRoute>} />
                  <Route path="/practice/chapter" element={<ProtectedRoute><WithLayout><ChapterPracticePage /></WithLayout></ProtectedRoute>} />
                  <Route path="/revision" element={<ProtectedRoute><WithLayout><RevisionCentrePage /></WithLayout></ProtectedRoute>} />
                  <Route path="/bookmarks" element={<ProtectedRoute><WithLayout><BookmarksPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/exam/:testId/instructions" element={<ProtectedRoute><WithLayout><ExamInstructionsPage /></WithLayout></ProtectedRoute>} />

                  {/* Distraction-free NTA CBT Examination Interface */}
                  <Route path="/exam/attempt/:attemptId" element={<ProtectedRoute><ActiveExamPage /></ProtectedRoute>} />

                  <Route path="/results/:attemptId" element={<ProtectedRoute><WithLayout><ExamResultsPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/analytics" element={<ProtectedRoute><WithLayout><PerformanceAnalysisPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/history" element={<ProtectedRoute><WithLayout><TestHistoryPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/planner" element={<ProtectedRoute><WithLayout><StudyPlannerPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/leaderboard" element={<ProtectedRoute><WithLayout><LeaderboardPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/profile" element={<ProtectedRoute><WithLayout><ProfilePage /></WithLayout></ProtectedRoute>} />
                  <Route path="/settings" element={<ProtectedRoute><WithLayout><AccountSettingsPage /></WithLayout></ProtectedRoute>} />

                  {/* Protected Admin Routes */}
                  <Route path="/admin" element={<ProtectedRoute requireAdmin><WithLayout><AdminDashboardPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/questions" element={<ProtectedRoute requireAdmin><WithLayout><QuestionBankPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/questions/new" element={<ProtectedRoute requireAdmin><WithLayout><QuestionFormPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/questions/:id/edit" element={<ProtectedRoute requireAdmin><WithLayout><QuestionFormPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/questions/import" element={<ProtectedRoute requireAdmin><WithLayout><BulkImportPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/tests" element={<ProtectedRoute requireAdmin><WithLayout><TestManagementPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/answer-keys" element={<ProtectedRoute requireAdmin><WithLayout><AnswerKeyManagementPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/verification" element={<ProtectedRoute requireAdmin><WithLayout><QuestionVerificationPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/stats" element={<ProtectedRoute requireAdmin><WithLayout><AdminStatsPage /></WithLayout></ProtectedRoute>} />
                  <Route path="/admin/percentiles" element={<ProtectedRoute requireAdmin><WithLayout><PercentileManagementPage /></WithLayout></ProtectedRoute>} />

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
