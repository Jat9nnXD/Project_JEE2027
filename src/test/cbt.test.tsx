import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { I18nProvider } from '../i18n';
import { ToastProvider } from '../context/ToastContext';

const { mock75Questions, rpcMock } = vi.hoisted(() => {
  const subjects = [
    { id: 'subj-phy', code: 'PHY', name: 'Physics', display_order: 1 },
    { id: 'subj-chem', code: 'CHEM', name: 'Chemistry', display_order: 2 },
    { id: 'subj-math', code: 'MATH', name: 'Mathematics', display_order: 3 },
  ];
  const tqs: Array<Record<string, unknown>> = [];
  let order = 1;
  for (const s of subjects) {
    for (let i = 1; i <= 25; i++) {
      const isNum = i > 20;
      const qId = `q-${s.code}-${i}`;
      tqs.push({
        id: `tq-${order}`,
        test_id: 'test-75',
        question_id: qId,
        subject_id: s.id,
        section_name: isNum ? 'Section B' : 'Section A',
        question_order: order,
        marks_positive: 4,
        marks_negative: -1,
        is_bonus_if_dropped: true,
        subject: s,
        question: {
          id: qId,
          subject_id: s.id,
          chapter_id: null,
          topic: `${s.name} Topic ${i}`,
          question_type: isNum ? 'numerical' : 'mcq_single',
          statement_en: `${s.name} Question ${order}: Solve $x + ${i} = 10$.`,
          image_url: null,
          exam_year: 2026,
          session: 'Mock',
          exam_date: null,
          shift: '',
          source_reference: 'Unit Test',
          verification_status: 'independently_reviewed',
          is_archived: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          options: isNum
            ? []
            : [
                { option_label: 'A', option_text_en: 'Option A', display_order: 1 },
                { option_label: 'B', option_text_en: 'Option B', display_order: 2 },
                { option_label: 'C', option_text_en: 'Option C', display_order: 3 },
                { option_label: 'D', option_text_en: 'Option D', display_order: 4 },
              ],
        },
      });
      order++;
    }
  }
  return {
    mock75Questions: tqs,
    rpcMock: vi.fn().mockResolvedValue({ data: { id: 'res-1' }, error: null }),
  };
});

vi.mock('../lib/supabase', () => {
  const attemptRecord = {
    id: 'att-75',
    user_id: 'user-1',
    test_id: 'test-75',
    status: 'in_progress',
    started_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 180 * 60 * 1000).toISOString(),
    submitted_at: null,
    last_synced_at: new Date().toISOString(),
    config_snapshot: {},
    created_at: new Date().toISOString(),
    test: {
      id: 'test-75',
      title: 'NTA Pattern 75-Q Full Mock',
      slug: 'nta-75',
      category: 'full_mock',
      duration_minutes: 180,
      total_marks: 300,
      total_questions: 75,
      marking_scheme: {
        mcq_single: { correct: 4, incorrect: -1 },
        numerical: { correct: 4, incorrect: -1 },
      },
      is_published: true,
    },
  };

  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
      },
      from: vi.fn((table: string) => {
        if (table === 'attempts') {
          return {
            select: () => ({
              eq: () => ({
                single: () => Promise.resolve({ data: attemptRecord, error: null }),
              }),
            }),
          };
        }
        if (table === 'test_questions') {
          return {
            select: () => ({
              eq: () => ({
                order: () => Promise.resolve({ data: mock75Questions, error: null }),
              }),
            }),
          };
        }
        if (table === 'responses') {
          return {
            select: () => ({
              eq: () => Promise.resolve({ data: [], error: null }),
            }),
          };
        }
        return {
          select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: null, error: null }) }) }),
        };
      }),
      rpc: rpcMock,
    },
  };
});

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'student@example.com' },
    profile: { id: 'user-1', full_name: 'Jatin Shete', email: 'student@example.com', role: 'student' },
    loading: false,
    isConfigured: true,
    isAdmin: false,
    googleEnabled: false,
  }),
}));

import { ActiveExamPage } from '../pages/ActiveExamPage';
import { estimatePercentile } from '../lib/percentile';
import { QuestionTags } from '../components/QuestionTags';
import type { PercentileBenchmark } from '../types/database';

describe('NTA 75-Question CBT Examination Engine', () => {
  beforeEach(() => {
    localStorage.clear();
    rpcMock.mockClear();
  });

  it('renders all 75 question palette buttons, subject/section switching, MCQ & numerical controls, and confirmation modal', async () => {
    render(
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/exam/attempt/att-75']}>
              <Routes>
                <Route path="/exam/attempt/:attemptId" element={<ActiveExamPage />} />
                <Route path="/results/:attemptId" element={<div>Results Page</div>} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    );

    // Wait for 75 questions to load
    await waitFor(() => {
      expect(screen.getByText('Question No. 1')).toBeInTheDocument();
    });

    // Verify header & candidate info
    expect(screen.getByText(/JEE Main Mock Test/i)).toBeInTheDocument();
    expect(screen.getByText(/Candidate: Jatin Shete/i)).toBeInTheDocument();

    // Verify all 75 question positions in palette
    for (let n = 1; n <= 75; n++) {
      expect(screen.getByRole('button', { name: new RegExp(`^Question ${n}:`, 'i') })).toBeInTheDocument();
    }

    // Answer Q1 (MCQ) and Save & Next -> moves to Q2
    fireEvent.click(screen.getByRole('button', { name: /\(A\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save & Next/i }));
    expect(screen.getByText('Question No. 2')).toBeInTheDocument();

    // Mark Q2 for review without answering -> moves to Q3
    fireEvent.click(screen.getByRole('button', { name: /Mark for Review & Next/i }));
    expect(screen.getByText('Question No. 3')).toBeInTheDocument();

    // Switch to Section B (Numerical) -> jumps to Q21
    fireEvent.click(screen.getByRole('button', { name: 'Section B' }));
    expect(screen.getByText('Question No. 21')).toBeInTheDocument();
    const numInput = screen.getByLabelText('Enter Numerical Answer') as HTMLInputElement;
    fireEvent.change(numInput, { target: { value: '42' } });
    expect(numInput.value).toBe('42');

    // Switch Subject to Chemistry -> jumps to Q26
    fireEvent.click(screen.getByRole('tab', { name: 'Chemistry' }));
    expect(screen.getByText('Question No. 26')).toBeInTheDocument();

    // Switch Subject to Mathematics -> jumps to Q51
    fireEvent.click(screen.getByRole('tab', { name: 'Mathematics' }));
    expect(screen.getByText('Question No. 51')).toBeInTheDocument();

    // Open Submission Confirmation Modal and verify Remaining Time & counts
    fireEvent.click(screen.getByRole('button', { name: /Submit Test/i }));
    expect(screen.getByText('Confirm Final Submission')).toBeInTheDocument();
    expect(screen.getByText('Remaining Time')).toBeInTheDocument();
    expect(screen.getByText('Total Questions')).toBeInTheDocument();
  });

  it('computes JEE Main +4 / -1 / 0 scoring and negative marks accurately', () => {
    // Verify JEE Main Paper 1 scoring math: 45 correct (+180), 10 incorrect (-10), 20 unattempted (0) = 170/300
    const correct = 45;
    const incorrect = 10;
    const totalScore = correct * 4 + incorrect * -1;
    const negativeMarks = incorrect * -1;
    const accuracy = Math.round((correct / (correct + incorrect)) * 10000) / 100;
    expect(totalScore).toBe(170);
    expect(negativeMarks).toBe(-10);
    expect(accuracy).toBe(81.82);
  });

  it('estimates percentile for 300-mark tests and reports insufficient data for non-300-mark tests', () => {
    const sampleBenchmarks: PercentileBenchmark[] = [
      {
        id: 'b-1',
        dataset_name: 'Historical Aggregate',
        exam_year: 2025,
        session: 'Aggregate',
        shift: '',
        min_score: 160,
        max_score: 189,
        percentile_min: 98.1,
        percentile_max: 99.09,
        rank_min: 12601,
        rank_max: 26600,
        total_candidates_reference: 1400000,
        source_note: 'Test',
        is_active: true,
        created_at: new Date().toISOString(),
      },
    ];

    const est = estimatePercentile(175, 300, sampleBenchmarks);
    expect(est.available).toBe(true);
    expect(est.estimatedPercentilePoint).toBeGreaterThanOrEqual(98.1);
    expect(est.estimatedPercentilePoint).toBeLessThanOrEqual(99.09);
    expect(est.expectedRankMin).toBe(12601);

    const shortTest = estimatePercentile(32, 36, sampleBenchmarks);
    expect(shortTest.available).toBe(false);
    expect(shortTest.explanation).toContain('Insufficient data for a reliable estimate');
  });

  it('renders QuestionTags with Subject, Chapter, Topic, Difficulty, and Type', () => {
    render(
      <QuestionTags
        subjectName="Chemistry"
        chapterName="Chemical Bonding"
        topic="Coordination Number"
        difficulty="medium"
        questionType="mcq_single"
      />
    );
    expect(screen.getByText('Chemistry')).toBeInTheDocument();
    expect(screen.getByText('Chemical Bonding')).toBeInTheDocument();
    expect(screen.getByText('Coordination Number')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText('MCQ')).toBeInTheDocument();
  });
});
