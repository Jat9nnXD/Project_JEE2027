import type { PracticeResponse, PracticeSession, QuestionDifficulty, Result } from '../types/database';

/**
 * Centralized, configurable weights for the EasyLearns Exam Readiness Score (0–100).
 * NOTE: This is an internal preparation metric, NOT an official JEE percentile or rank.
 */
export const READINESS_WEIGHTS = {
  mockTests: 0.35,
  chapterAccuracy: 0.25,
  syllabusCoverage: 0.20,
  consistency: 0.10,
  difficultyPerformance: 0.10,
} as const;

export type ReadinessWeightKey = keyof typeof READINESS_WEIGHTS;

export type ReadinessStage =
  | 'insufficient_data'
  | 'beginner'
  | 'developing'
  | 'established';

export interface ChapterMetaInput {
  id: string;
  name: string;
  subjectName: string;
  totalQuestions: number;
}

export interface QuestionMetaInput {
  id: string;
  subjectName: string;
  chapterId: string | null;
  chapterName: string;
  difficulty: QuestionDifficulty | null;
}

export interface ReadinessComponentScore {
  key: ReadinessWeightKey;
  label: string;
  baseWeight: number;
  effectiveWeight: number;
  rawScore: number | null; // 0–100, null when insufficient data
  eligible: boolean;
  reason: string;
}

export interface ChapterReadinessItem {
  chapterId: string;
  chapterName: string;
  subjectName: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  meaningfullyPracticed: boolean;
}

export interface SubjectReadinessItem {
  subject: string;
  score: number | null;
  accuracy: number | null;
  attempted: number;
  correct: number;
  incorrect: number;
}

export interface DifficultyReadinessItem {
  difficulty: QuestionDifficulty;
  attempted: number;
  correct: number;
  incorrect: number;
  accuracy: number | null;
}

export interface ReadinessReport {
  overallScore: number | null;
  stage: ReadinessStage;
  stageLabel: string;
  confidence: 'Low' | 'Medium' | 'High';
  dataCoveragePercent: number;
  mockTestsCount: number;
  practiceSessionsCount: number;
  totalQuestionsAttempted: number;
  uniqueChaptersPracticed: number;
  activeDaysLast28: number;
  requiredNext: {
    mocksNeeded: number;
    questionsNeeded: number;
  };
  components: ReadinessComponentScore[];
  subjectReadiness: SubjectReadinessItem[];
  difficultyReadiness: DifficultyReadinessItem[];
  strongChapters: ChapterReadinessItem[];
  weakChapters: ChapterReadinessItem[];
  recommendedNextChapter: ChapterReadinessItem | null;
  recommendations: string[];
  trend: Array<{ label: string; score: number; date: string }>;
}

const MIN_CHAPTER_MEANINGFUL_ATTEMPTS = 3;

export function calculateExamReadiness(input: {
  results: Result[];
  practiceSessions: PracticeSession[];
  practiceResponses: PracticeResponse[];
  chapters: ChapterMetaInput[];
  questionMeta: Record<string, QuestionMetaInput>;
  bookmarkedIncorrectCount?: number;
  nowMs?: number;
}): ReadinessReport {
  const {
    results,
    practiceSessions,
    practiceResponses,
    chapters,
    questionMeta,
    bookmarkedIncorrectCount = 0,
    nowMs = Date.now(),
  } = input;

  // 1. Aggregate all valid attempts (mock tests + chapter practice) without double-counting unattempted
  const chapterAgg = new Map<string, { correct: number; incorrect: number; qIds: Set<string> }>();
  const subjectAgg = new Map<string, { correct: number; incorrect: number }>();
  const diffAgg: Record<QuestionDifficulty, { correct: number; incorrect: number }> = {
    easy: { correct: 0, incorrect: 0 },
    medium: { correct: 0, incorrect: 0 },
    hard: { correct: 0, incorrect: 0 },
  };
  const activeDaySet = new Set<string>();
  const twentyEightDaysAgo = nowMs - 28 * 24 * 60 * 60 * 1000;

  const recordActivityDate = (iso: string | null | undefined) => {
    if (!iso) return;
    const ms = new Date(iso).getTime();
    if (!Number.isFinite(ms) || ms < twentyEightDaysAgo) return;
    activeDaySet.add(new Date(ms).toISOString().slice(0, 10));
  };

  const recordAnswer = (
    qId: string,
    status: 'correct' | 'incorrect' | 'unattempted' | 'dropped',
    fallbackSubject?: string
  ) => {
    if (status !== 'correct' && status !== 'incorrect') return;
    const meta = questionMeta[qId];
    const subjectName = meta?.subjectName || fallbackSubject || 'General';
    if (!subjectAgg.has(subjectName)) subjectAgg.set(subjectName, { correct: 0, incorrect: 0 });
    const sItem = subjectAgg.get(subjectName)!;
    if (status === 'correct') sItem.correct += 1;
    else sItem.incorrect += 1;

    if (meta?.chapterId) {
      if (!chapterAgg.has(meta.chapterId)) {
        chapterAgg.set(meta.chapterId, { correct: 0, incorrect: 0, qIds: new Set() });
      }
      const cItem = chapterAgg.get(meta.chapterId)!;
      cItem.qIds.add(qId);
      if (status === 'correct') cItem.correct += 1;
      else cItem.incorrect += 1;
    }

    if (meta?.difficulty && diffAgg[meta.difficulty]) {
      if (status === 'correct') diffAgg[meta.difficulty].correct += 1;
      else diffAgg[meta.difficulty].incorrect += 1;
    }
  };

  for (const r of results) {
    recordActivityDate(r.created_at);
    for (const qr of r.question_results ?? []) {
      recordAnswer(qr.question_id, qr.status, qr.subject_name);
    }
  }

  for (const ps of practiceSessions) {
    if (ps.completed_at) recordActivityDate(ps.completed_at);
  }

  for (const pr of practiceResponses) {
    recordAnswer(pr.question_id, pr.evaluation_status);
  }

  const totalQuestionsAttempted = Array.from(subjectAgg.values()).reduce(
    (s, d) => s + d.correct + d.incorrect,
    0
  );
  const totalCorrect = Array.from(subjectAgg.values()).reduce((s, d) => s + d.correct, 0);
  const overallAccuracy =
    totalQuestionsAttempted > 0 ? (totalCorrect / totalQuestionsAttempted) * 100 : null;

  // 2. Build chapter list
  const chapterReadiness: ChapterReadinessItem[] = chapters.map((ch) => {
    const agg = chapterAgg.get(ch.id);
    const correct = agg?.correct ?? 0;
    const incorrect = agg?.incorrect ?? 0;
    const attempted = correct + incorrect;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 1000) / 10 : 0;
    const minNeeded = Math.min(MIN_CHAPTER_MEANINGFUL_ATTEMPTS, Math.max(1, ch.totalQuestions));
    return {
      chapterId: ch.id,
      chapterName: ch.name,
      subjectName: ch.subjectName,
      totalQuestions: ch.totalQuestions,
      attempted,
      correct,
      incorrect,
      accuracy,
      meaningfullyPracticed: ch.totalQuestions > 0 && (agg?.qIds.size ?? 0) >= minNeeded,
    };
  });

  const chaptersWithQuestions = chapterReadiness.filter((c) => c.totalQuestions > 0);
  const uniqueChaptersPracticed = chapterReadiness.filter((c) => c.attempted > 0).length;
  const meaningfullyCoveredCount = chaptersWithQuestions.filter((c) => c.meaningfullyPracticed).length;

  // 3. Evaluate each of the 5 readiness components
  // Component A: Mock Test Performance (35%)
  const sortedResults = [...results].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  let mockScore: number | null = null;
  if (sortedResults.length >= 1) {
    const pctScores = sortedResults.map((r) => {
      const max = Number(r.max_marks) > 0 ? Number(r.max_marks) : 300;
      return Math.max(0, Math.min(100, (Number(r.total_score) / max) * 100));
    });
    const avgPct = pctScores.reduce((s, v) => s + v, 0) / pctScores.length;
    const recentSlice = pctScores.slice(-3);
    const recentAvg = recentSlice.reduce((s, v) => s + v, 0) / recentSlice.length;
    mockScore = Math.round((avgPct * 0.45 + recentAvg * 0.55) * 10) / 10;
  }

  // Component B: Chapter-wise Accuracy (25%)
  const chapterAccScore: number | null =
    totalQuestionsAttempted >= 5 && overallAccuracy !== null
      ? Math.round(overallAccuracy * 10) / 10
      : null;

  // Component C: Syllabus Coverage (20%)
  const syllabusScore: number | null =
    chaptersWithQuestions.length > 0 && totalQuestionsAttempted >= 3
      ? Math.round((meaningfullyCoveredCount / chaptersWithQuestions.length) * 1000) / 10
      : null;

  // Component D: Consistency over last 28 days (10%)
  const activeDaysLast28 = activeDaySet.size;
  const consistencyScore: number | null =
    results.length + practiceSessions.length >= 2
      ? Math.min(100, Math.round((activeDaysLast28 / 12) * 100))
      : null;

  // Component E: Difficulty-wise Performance (10%) — never penalize unattempted hard questions
  const eligibleDiffs: Array<{ weight: number; acc: number }> = [];
  if (diffAgg.easy.correct + diffAgg.easy.incorrect >= 2) {
    eligibleDiffs.push({
      weight: 0.25,
      acc: (diffAgg.easy.correct / (diffAgg.easy.correct + diffAgg.easy.incorrect)) * 100,
    });
  }
  if (diffAgg.medium.correct + diffAgg.medium.incorrect >= 2) {
    eligibleDiffs.push({
      weight: 0.45,
      acc: (diffAgg.medium.correct / (diffAgg.medium.correct + diffAgg.medium.incorrect)) * 100,
    });
  }
  if (diffAgg.hard.correct + diffAgg.hard.incorrect >= 2) {
    eligibleDiffs.push({
      weight: 0.30,
      acc: (diffAgg.hard.correct / (diffAgg.hard.correct + diffAgg.hard.incorrect)) * 100,
    });
  }
  const diffTotalWeight = eligibleDiffs.reduce((s, d) => s + d.weight, 0);
  const diffScore: number | null =
    diffTotalWeight > 0
      ? Math.round((eligibleDiffs.reduce((s, d) => s + d.acc * d.weight, 0) / diffTotalWeight) * 10) / 10
      : null;

  const rawComponents: Array<{
    key: ReadinessWeightKey;
    label: string;
    baseWeight: number;
    rawScore: number | null;
    reason: string;
  }> = [
    {
      key: 'mockTests',
      label: 'Mock Test Performance',
      baseWeight: READINESS_WEIGHTS.mockTests,
      rawScore: mockScore,
      reason:
        mockScore !== null
          ? `Based on ${sortedResults.length} completed mock test${sortedResults.length === 1 ? '' : 's'} (weighted 55% recent, 45% average).`
          : 'Complete at least 1 mock test to unlock this component.',
    },
    {
      key: 'chapterAccuracy',
      label: 'Chapter-wise Accuracy',
      baseWeight: READINESS_WEIGHTS.chapterAccuracy,
      rawScore: chapterAccScore,
      reason:
        chapterAccScore !== null
          ? `Computed from ${totalCorrect} correct / ${totalQuestionsAttempted} attempted questions (unattempted excluded).`
          : 'Attempt at least 5 questions to calculate meaningful accuracy.',
    },
    {
      key: 'syllabusCoverage',
      label: 'Syllabus Coverage',
      baseWeight: READINESS_WEIGHTS.syllabusCoverage,
      rawScore: syllabusScore,
      reason:
        syllabusScore !== null
          ? `${meaningfullyCoveredCount} of ${chaptersWithQuestions.length} active chapters meaningfully practiced.`
          : 'Practice at least 3 questions across syllabus chapters.',
    },
    {
      key: 'consistency',
      label: 'Study Consistency',
      baseWeight: READINESS_WEIGHTS.consistency,
      rawScore: consistencyScore,
      reason:
        consistencyScore !== null
          ? `${activeDaysLast28} active study day${activeDaysLast28 === 1 ? '' : 's'} recorded in the past 28 days.`
          : 'Complete at least 2 sessions (mock or chapter practice) to measure consistency.',
    },
    {
      key: 'difficultyPerformance',
      label: 'Difficulty Performance',
      baseWeight: READINESS_WEIGHTS.difficultyPerformance,
      rawScore: diffScore,
      reason:
        diffScore !== null
          ? `Weighted across difficulty levels with ≥2 attempts (unattempted tiers are never penalized).`
          : 'Attempt at least 2 questions within Easy, Medium, or Hard tiers.',
    },
  ];

  // 4. Proportional weight redistribution among eligible components
  const eligibleBaseSum = rawComponents
    .filter((c) => c.rawScore !== null)
    .reduce((s, c) => s + c.baseWeight, 0);

  const components: ReadinessComponentScore[] = rawComponents.map((c) => {
    const eligible = c.rawScore !== null && eligibleBaseSum > 0;
    const effectiveWeight = eligible ? c.baseWeight / eligibleBaseSum : 0;
    return {
      key: c.key,
      label: c.label,
      baseWeight: c.baseWeight,
      effectiveWeight,
      rawScore: c.rawScore,
      eligible,
      reason: c.reason,
    };
  });

  // 5. Data sufficiency stage & confidence
  let stage: ReadinessStage = 'insufficient_data';
  let stageLabel = 'Not enough data';
  let confidence: 'Low' | 'Medium' | 'High' = 'Low';

  if (results.length >= 3 && totalQuestionsAttempted >= 50 && uniqueChaptersPracticed >= 3) {
    stage = 'established';
    stageLabel = 'Established Readiness';
    confidence = 'High';
  } else if (results.length >= 2 || totalQuestionsAttempted >= 30) {
    stage = 'developing';
    stageLabel = 'Developing';
    confidence = 'Medium';
  } else if (results.length >= 1 || totalQuestionsAttempted >= 10) {
    stage = 'beginner';
    stageLabel = 'Beginner';
    confidence = 'Low';
  }

  const overallScore =
    stage === 'insufficient_data' || eligibleBaseSum === 0
      ? null
      : Math.round(
          components.reduce((sum, c) => sum + (c.rawScore ?? 0) * c.effectiveWeight, 0) * 10
        ) / 10;

  const dataCoveragePercent = Math.round(eligibleBaseSum * 100);

  // 6. Subject readiness
  const subjectNames = ['Physics', 'Chemistry', 'Mathematics'];
  const subjectReadiness: SubjectReadinessItem[] = subjectNames.map((subj) => {
    const d = subjectAgg.get(subj);
    const correct = d?.correct ?? 0;
    const incorrect = d?.incorrect ?? 0;
    const attempted = correct + incorrect;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 1000) / 10 : null;
    return {
      subject: subj,
      score: accuracy,
      accuracy,
      attempted,
      correct,
      incorrect,
    };
  });

  // 7. Difficulty readiness
  const difficultyReadiness: DifficultyReadinessItem[] = (['easy', 'medium', 'hard'] as const).map(
    (diff) => {
      const d = diffAgg[diff];
      const attempted = d.correct + d.incorrect;
      return {
        difficulty: diff,
        attempted,
        correct: d.correct,
        incorrect: d.incorrect,
        accuracy: attempted > 0 ? Math.round((d.correct / attempted) * 1000) / 10 : null,
      };
    }
  );

  // 8. Strong / Weak / Recommended Next Chapter
  const attemptedChapters = chapterReadiness.filter((c) => c.attempted >= 2);
  const strongChapters = attemptedChapters
    .filter((c) => c.accuracy >= 75)
    .sort((a, b) => b.accuracy - a.accuracy)
    .slice(0, 5);
  const weakChapters = attemptedChapters
    .filter((c) => c.accuracy < 60)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  const recommendedNextChapter =
    weakChapters[0] ??
    chaptersWithQuestions.find((c) => !c.meaningfullyPracticed) ??
    chaptersWithQuestions[0] ??
    null;

  // 9. Data-driven Recommendations (zero random/generic fluff)
  const recommendations: string[] = [];
  if (weakChapters.length > 0) {
    recommendations.push(
      `Revise "${weakChapters[0].chapterName}" (${weakChapters[0].subjectName}) — currently at ${weakChapters[0].accuracy}% accuracy across ${weakChapters[0].attempted} attempts.`
    );
  }
  const medDiff = difficultyReadiness.find((d) => d.difficulty === 'medium');
  if (medDiff && medDiff.attempted < 10) {
    recommendations.push(
      'Practice more Medium-difficulty chapter PYQs to strengthen core JEE Main scoring stability.'
    );
  } else if (medDiff && medDiff.accuracy !== null && medDiff.accuracy < 65) {
    recommendations.push(
      `Focus on Medium-difficulty problems — your current accuracy is ${medDiff.accuracy}%.`
    );
  }
  const lowestSubject = [...subjectReadiness]
    .filter((s) => s.accuracy !== null && s.attempted >= 3)
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))[0];
  if (lowestSubject && (lowestSubject.accuracy ?? 100) < 70) {
    recommendations.push(
      `Prioritize ${lowestSubject.subject} practice — it currently trails at ${lowestSubject.accuracy}% accuracy.`
    );
  }
  if (bookmarkedIncorrectCount > 0) {
    recommendations.push(
      `Reattempt your ${bookmarkedIncorrectCount} bookmarked question${bookmarkedIncorrectCount === 1 ? '' : 's'} to turn weak concepts into strengths.`
    );
  }
  if (results.length < 3) {
    recommendations.push(
      `Take ${3 - results.length} more full-length mock test${3 - results.length === 1 ? '' : 's'} to unlock Established Readiness confidence.`
    );
  }
  if (activeDaysLast28 < 5) {
    recommendations.push(
      'Build consistency with short 10–15 question chapter sessions across multiple days each week.'
    );
  }

  // 10. Score trend from completed mock tests
  const trend = sortedResults.slice(-8).map((r, i) => ({
    label: `Mock ${i + 1}`,
    score:
      Number(r.max_marks) > 0
        ? Math.round((Number(r.total_score) / Number(r.max_marks)) * 1000) / 10
        : 0,
    date: r.created_at,
  }));

  return {
    overallScore,
    stage,
    stageLabel,
    confidence,
    dataCoveragePercent,
    mockTestsCount: results.length,
    practiceSessionsCount: practiceSessions.length,
    totalQuestionsAttempted,
    uniqueChaptersPracticed,
    activeDaysLast28,
    requiredNext: {
      mocksNeeded: Math.max(0, 3 - results.length),
      questionsNeeded: Math.max(0, 50 - totalQuestionsAttempted),
    },
    components,
    subjectReadiness,
    difficultyReadiness,
    strongChapters,
    weakChapters,
    recommendedNextChapter,
    recommendations,
    trend,
  };
}
