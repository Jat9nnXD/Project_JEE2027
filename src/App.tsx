import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { I18nProvider } from './i18n';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';

// Public Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { TermsPage } from './pages/TermsPage';

// Student Pages
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { MockTestLibraryPage } from './pages/MockTestLibraryPage';
import { PreviousYearPapersPage } from './pages/PreviousYearPapersPage';
import { SubjectPracticePage } from './pages/SubjectPracticePage';
import { ChapterPracticePage } from './pages/ChapterPracticePage';
import { BookmarksPage } from './pages/BookmarksPage';
import { ExamInstructionsPage } from './pages/ExamInstructionsPage';
import { ActiveExamPage } from './pages/ActiveExamPage';
import { ExamResultsPage } from './pages/ExamResultsPage';
import { PerformanceAnalysisPage } from './pages/PerformanceAnalysisPage';
import { TestHistoryPage } from './pages/TestHistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import { StudyPlannerPage } from './pages/StudyPlannerPage';
import { LeaderboardPage } from './pages/LeaderboardPage';

// Admin Pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { QuestionBankPage } from './pages/admin/QuestionBankPage';
import { QuestionFormPage } from './pages/admin/QuestionFormPage';
import { BulkImportPage } from './pages/admin/BulkImportPage';
import { TestManagementPage } from './pages/admin/TestManagementPage';
import { AnswerKeyManagementPage } from './pages/admin/AnswerKeyManagementPage';
import { QuestionVerificationPage } from './pages/admin/QuestionVerificationPage';
import { AdminStatsPage } from './pages/admin/AdminStatsPage';
import { PercentileManagementPage } from './pages/admin/PercentileManagementPage';

const WithLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Layout>{children}</Layout>
);

export function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<WithLayout><LandingPage /></WithLayout>} />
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
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default App;
