import { describe, expect, it } from 'vitest';
import { calculateExamReadiness, READINESS_WEIGHTS } from '../lib/readiness';
import type { PracticeResponse, PracticeSession, Result } from '../types/database';

describe('Exam Readiness Score Engine', () => {
  it('uses centralized weights summing to 1.0', () => {
    const sum = Object.values(READINESS_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0, 6);
  });

  it('returns insufficient_data state with null score when no attempts exist', () => {
    const report = calculateExamReadiness({
      results: [],
      practiceSessions: [],
      practiceResponses: [],
      chapters: [
        { id: 'c1', name: 'Kinematics', subjectName: 'Physics', totalQuestions: 10 },
      ],
      questionMeta: {},
    });

    expect(report.stage).toBe('insufficient_data');
    expect(report.overallScore).toBeNull();
    expect(report.dataCoveragePercent).toBe(0);
    expect(report.requiredNext.mocksNeeded).toBe(3);
    expect(report.requiredNext.questionsNeeded).toBe(50);
  });

  it('redistributes weights proportionally when only practice data exists (no mocks)', () => {
    const now = new Date('2026-12-24T00:00:00Z').getTime();
    const responses: PracticeResponse[] = Array.from({ length: 12 }, (_, i) => ({
      id: `pr-${i}`,
      practice_session_id: 'ps-1',
      user_id: 'u1',
      question_id: `q-${i}`,
      selected_options: ['A'],
      numerical_response: null,
      evaluation_status: i < 9 ? 'correct' : 'incorrect', // 75% accuracy
      marks_awarded: i < 9 ? 4 : -1,
      time_spent_seconds: 60,
      created_at: new Date(now).toISOString(),
    }));
    const sessions: PracticeSession[] = [
      {
        id: 'ps-1',
        user_id: 'u1',
        subject_id: 's1',
        chapter_id: 'c1',
        total_questions: 12,
        attempted_count: 12,
        correct_count: 9,
        incorrect_count: 3,
        unattempted_count: 0,
        total_score: 33,
        max_marks: 48,
        accuracy_percent: 75,
        duration_seconds: 720,
        difficulty_filter: 'all',
        practice_mode: 'learn',
        filters_snapshot: {},
        started_at: new Date(now).toISOString(),
        completed_at: new Date(now).toISOString(),
      },
    ];
    const questionMeta = Object.fromEntries(
      responses.map((r) => [
        r.question_id,
        {
          id: r.question_id,
          subjectName: 'Physics',
          chapterId: 'c1',
          chapterName: 'Kinematics',
          difficulty: 'medium' as const,
        },
      ])
    );

    const report = calculateExamReadiness({
      results: [],
      practiceSessions: sessions,
      practiceResponses: responses,
      chapters: [
        { id: 'c1', name: 'Kinematics', subjectName: 'Physics', totalQuestions: 10 },
      ],
      questionMeta,
      nowMs: now,
    });

    expect(report.stage).toBe('beginner');
    expect(report.overallScore).not.toBeNull();
    // Mock test component must be ineligible and redistributed
    const mockComp = report.components.find((c) => c.key === 'mockTests')!;
    expect(mockComp.eligible).toBe(false);
    expect(mockComp.effectiveWeight).toBe(0);
    const effectiveSum = report.components.reduce((s, c) => s + c.effectiveWeight, 0);
    expect(effectiveSum).toBeCloseTo(1.0, 6);
    // Unattempted hard questions must NOT penalize accuracy
    const hardDiff = report.difficultyReadiness.find((d) => d.difficulty === 'hard')!;
    expect(hardDiff.accuracy).toBeNull();
  });

  it('reaches established stage with 3+ mocks and 50+ questions across 3+ chapters', () => {
    const now = new Date('2026-12-24T00:00:00Z').getTime();
    const mkResult = (idx: number, score: number): Result => ({
      id: `r-${idx}`,
      attempt_id: `a-${idx}`,
      user_id: 'u1',
      test_id: `t-${idx}`,
      total_score: score,
      max_marks: 300,
      correct_count: 15,
      incorrect_count: 5,
      unattempted_count: 55,
      dropped_count: 0,
      accuracy_percent: 75,
      time_spent_seconds: 3600,
      subject_breakdown: {},
      question_results: Array.from({ length: 20 }, (_, i) => ({
        question_id: `mq-${idx}-${i}`,
        question_order: i + 1,
        subject_name: i % 3 === 0 ? 'Physics' : i % 3 === 1 ? 'Chemistry' : 'Mathematics',
        status: i < 15 ? 'correct' : 'incorrect',
        marks_awarded: i < 15 ? 4 : -1,
        selected_options: ['A'],
        numerical_response: null,
        time_spent_seconds: 60,
      })),
      scoring_config_snapshot: {},
      answer_key_revisions: {},
      created_at: new Date(now - (3 - idx) * 86400000).toISOString(),
    });

    const results = [mkResult(1, 150), mkResult(2, 180), mkResult(3, 210)];
    const questionMeta: Record<string, { id: string; subjectName: string; chapterId: string; chapterName: string; difficulty: 'easy' | 'medium' | 'hard' }> = {};
    results.forEach((r) =>
      r.question_results.forEach((qr, i) => {
        const chapIdx = i % 3;
        questionMeta[qr.question_id] = {
          id: qr.question_id,
          subjectName: qr.subject_name,
          chapterId: `c${chapIdx}`,
          chapterName: `Chapter ${chapIdx}`,
          difficulty: i % 2 === 0 ? 'easy' : 'medium',
        };
      })
    );

    const report = calculateExamReadiness({
      results,
      practiceSessions: [],
      practiceResponses: [],
      chapters: [
        { id: 'c0', name: 'Chapter 0', subjectName: 'Physics', totalQuestions: 10 },
        { id: 'c1', name: 'Chapter 1', subjectName: 'Chemistry', totalQuestions: 10 },
        { id: 'c2', name: 'Chapter 2', subjectName: 'Mathematics', totalQuestions: 10 },
      ],
      questionMeta,
      nowMs: now,
    });

    expect(report.stage).toBe('established');
    expect(report.confidence).toBe('High');
    expect(report.overallScore).not.toBeNull();
    expect(report.totalQuestionsAttempted).toBe(60);
    expect(report.trend.length).toBe(3);
  });
});
