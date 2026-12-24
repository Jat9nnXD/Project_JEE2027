export type UserRole = 'student' | 'admin';

export type QuestionType = 'mcq_single' | 'mcq_multi' | 'numerical';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

export type VerificationStatus =
  | 'officially_verified'
  | 'independently_reviewed'
  | 'pending_verification'
  | 'disputed'
  | 'dropped';

export type TestCategory =
  | 'full_mock'
  | 'pyq_paper'
  | 'subject_practice'
  | 'chapter_practice';

export type AttemptStatus =
  | 'in_progress'
  | 'submitted'
  | 'expired_auto_submitted';

export type PaletteStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_for_review'
  | 'answered_and_marked';

export type AccountStatus = 'active' | 'inactive' | 'suspended';

export interface StudentPrepPreferences {
  daily_study_hours?: number;
  preferred_shift?: 'morning' | 'afternoon' | 'evening' | 'night';
  exam_session_target?: 'jan_2027' | 'apr_2027' | 'both';
  focus_subject?: 'Physics' | 'Chemistry' | 'Mathematics' | 'Balanced';
  study_mode?: 'self_study' | 'coaching' | 'hybrid';
}

export interface Profile {
  id: string;
  student_id?: string | null;
  full_name: string;
  email: string;
  role: UserRole;
  target_exam?: string;
  target_year: number | null;
  target_percentile?: number | null;
  preferred_language: 'en' | 'hi';
  avatar_url: string | null;
  prep_preferences?: StudentPrepPreferences | null;
  account_status?: AccountStatus;
  profile_completed?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  display_order: number;
}

export interface Chapter {
  id: string;
  subject_id: string;
  name: string;
  slug: string;
  display_order: number;
}

export interface QuestionOption {
  id?: string;
  question_id?: string;
  option_label: 'A' | 'B' | 'C' | 'D';
  option_text_en: string;
  option_text_hi?: string | null;
  image_url?: string | null;
  display_order: number;
}

export interface Question {
  id: string;
  subject_id: string;
  chapter_id: string | null;
  topic: string;
  difficulty: QuestionDifficulty | null;
  question_type: QuestionType;
  statement_en: string;
  statement_hi?: string | null;
  image_url: string | null;
  exam_year: number | null;
  session: string;
  exam_date: string | null;
  shift: string;
  source_reference: string;
  verification_status: VerificationStatus;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  subject?: Subject;
  chapter?: Chapter;
  options?: QuestionOption[];
}

export interface MarkingSchemeRule {
  correct: number;
  incorrect: number;
}

export interface Test {
  id: string;
  exam_id: string | null;
  title: string;
  slug: string;
  category: TestCategory;
  exam_year: number | null;
  session: string;
  exam_date: string | null;
  shift: string;
  duration_minutes: number;
  total_marks: number;
  total_questions: number;
  subject_distribution: Record<string, number>;
  section_rules: Record<string, unknown>;
  marking_scheme: Record<string, MarkingSchemeRule>;
  language_availability: string[];
  navigation_rules: {
    allow_section_switch?: boolean;
    allow_revisit?: boolean;
  };
  allow_retake: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface TestQuestion {
  id: string;
  test_id: string;
  question_id: string;
  subject_id: string;
  section_name: string;
  question_order: number;
  marks_positive: number;
  marks_negative: number;
  is_bonus_if_dropped: boolean;
  subject?: Subject;
  question?: Question;
}

export interface Attempt {
  id: string;
  user_id: string;
  test_id: string;
  status: AttemptStatus;
  started_at: string;
  expires_at: string;
  submitted_at: string | null;
  last_synced_at: string;
  config_snapshot: Record<string, unknown>;
  created_at: string;
  test?: Test;
}

export interface ExamResponse {
  id?: string;
  attempt_id: string;
  question_id: string;
  selected_options: string[];
  numerical_response: string | null;
  palette_status: PaletteStatus;
  time_spent_seconds: number;
  client_updated_at: string;
  server_updated_at?: string;
}

export interface SubjectBreakdownItem {
  score: number;
  max_marks: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  dropped: number;
  time_spent_seconds: number;
}

export interface QuestionResultItem {
  question_id: string;
  question_order: number;
  subject_name: string;
  status: 'correct' | 'incorrect' | 'unattempted' | 'dropped';
  marks_awarded: number;
  selected_options: string[];
  numerical_response: string | null;
  time_spent_seconds: number;
}

export interface Result {
  id: string;
  attempt_id: string;
  user_id: string;
  test_id: string;
  total_score: number;
  max_marks: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  dropped_count: number;
  accuracy_percent: number;
  time_spent_seconds: number;
  subject_breakdown: Record<string, SubjectBreakdownItem>;
  question_results: QuestionResultItem[];
  scoring_config_snapshot: Record<string, unknown>;
  answer_key_revisions: Record<string, number>;
  created_at: string;
  test?: Test;
}

export interface AttemptReviewItem {
  question_id: string;
  question_order: number;
  subject_name: string;
  chapter_name: string;
  topic: string;
  difficulty: QuestionDifficulty | null;
  question_type: QuestionType;
  statement_en: string;
  image_url: string | null;
  verification_status: VerificationStatus;
  source_reference: string;
  options: QuestionOption[];
  correct_option_labels: string[];
  numerical_answer: number | null;
  explanation_en: string;
  selected_options: string[];
  numerical_response: string | null;
  time_spent_seconds: number;
}

export interface PercentileBenchmark {
  id: string;
  dataset_name: string;
  exam_year: number | null;
  session: string;
  shift: string;
  min_score: number;
  max_score: number;
  percentile_min: number;
  percentile_max: number;
  rank_min: number | null;
  rank_max: number | null;
  total_candidates_reference: number | null;
  source_note: string;
  is_active: boolean;
  created_at: string;
}

export interface Bookmark {
  id: string;
  user_id: string;
  question_id: string;
  note: string;
  created_at: string;
  question?: Question;
}

export type PracticeMode = 'learn' | 'test' | 'weak' | 'pyq';

export interface PracticeSession {
  id: string;
  user_id: string;
  subject_id: string | null;
  chapter_id: string | null;
  total_questions: number;
  attempted_count: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  total_score: number;
  max_marks: number;
  accuracy_percent: number;
  duration_seconds: number;
  difficulty_filter: string;
  practice_mode: PracticeMode;
  filters_snapshot: Record<string, unknown>;
  started_at: string;
  completed_at: string | null;
}

export interface PracticeResponse {
  id: string;
  practice_session_id: string;
  user_id: string;
  question_id: string;
  selected_options: string[];
  numerical_response: string | null;
  evaluation_status: 'correct' | 'incorrect' | 'unattempted' | 'dropped';
  marks_awarded: number;
  time_spent_seconds: number;
  created_at: string;
}

export interface PracticeSessionReviewItem {
  question_id: string;
  status: 'correct' | 'incorrect' | 'unattempted' | 'dropped';
  marks_awarded: number;
  correct_option_labels: string[];
  numerical_answer: number | null;
  explanation_en: string;
  is_dropped: boolean;
  source_reference: string;
  difficulty: QuestionDifficulty | null;
  topic: string;
  selected_options: string[];
  numerical_response: string | null;
  time_spent_seconds: number;
}

export interface PracticeSessionResult {
  session_id: string;
  total_questions: number;
  attempted_count: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  total_score: number;
  max_marks: number;
  accuracy_percent: number;
  duration_seconds: number;
  reviews: PracticeSessionReviewItem[];
}

