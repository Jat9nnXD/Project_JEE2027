import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, ShieldCheck, Calendar, Search, BookOpen, Filter } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { MockTestLibraryPage } from './MockTestLibraryPage';
import { PracticeEngine } from '../components/PracticeEngine';
import type { Chapter, Question, Subject } from '../types/database';

interface OfficialExamRow {
  id: string;
  code: string;
  name: string;
  year: number;
  session: string;
  exam_date: string | null;
  shift: string;
  official_bulletin_url: string | null;
  question_sources?: Array<{
    source_name: string;
    official_url: string | null;
    license_note: string | null;
  }>;
}

export const PreviousYearPapersPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'papers' | 'bank'>('papers');

  // Official PYQ Papers state
  const [exams, setExams] = useState<OfficialExamRow[]>([]);
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [loading, setLoading] = useState(() => Boolean(supabase));

  // Searchable Question Bank state
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [bankQuestions, setBankQuestions] = useState<Question[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [bankLoading, setBankLoading] = useState(false);
  const [bankLoaded, setBankLoaded] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [chapterFilter, setChapterFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('');
  const [qYearFilter, setQYearFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    client
      .from('exams')
      .select('*, question_sources(source_name, official_url, license_note)')
      .order('year', { ascending: false })
      .order('exam_date', { ascending: false })
      .then(({ data }) => {
        setExams((data as OfficialExamRow[]) ?? []);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (activeTab !== 'bank' || bankLoaded) return;
    const client = supabase;
    if (!client) return;

    const queries = [
      client.from('subjects').select('*').order('display_order'),
      client.from('chapters').select('*').order('display_order'),
      client
        .from('questions')
        .select('*, subject:subjects(name), chapter:chapters(name), options:question_options(*)')
        .eq('is_archived', false)
        .order('created_at', { ascending: false })
        .limit(200),
    ];

    Promise.all(queries).then(async ([subRes, chapRes, qRes]) => {
      setSubjects((subRes.data as Subject[]) ?? []);
      setChapters((chapRes.data as Chapter[]) ?? []);
      setBankQuestions((qRes.data as Question[]) ?? []);

      if (user) {
        const { data: bmData } = await client
          .from('bookmarks')
          .select('question_id')
          .eq('user_id', user.id);
        setBookmarkedIds(new Set(((bmData as Array<{ question_id: string }>) ?? []).map((b) => b.question_id)));
      }
      setBankLoaded(true);
      setBankLoading(false);
    });
  }, [activeTab, bankLoaded, user]);

  const years = Array.from(new Set(exams.map((e) => e.year))).sort((a, b) => b - a);
  const filteredExams =
    yearFilter === 'all' ? exams : exams.filter((e) => String(e.year) === yearFilter);

  const availableChapters = useMemo(() => {
    if (subjectFilter === 'all') return chapters;
    return chapters.filter((c) => c.subject_id === subjectFilter);
  }, [chapters, subjectFilter]);

  const availableYears = useMemo(() => {
    const yrs = new Set<number>();
    for (const q of bankQuestions) {
      if (q.exam_year) yrs.add(q.exam_year);
    }
    return Array.from(yrs).sort((a, b) => b - a);
  }, [bankQuestions]);

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const topicQ = topicFilter.trim().toLowerCase();

    return bankQuestions.filter((q) => {
      if (subjectFilter !== 'all' && q.subject_id !== subjectFilter) return false;
      if (chapterFilter !== 'all' && q.chapter_id !== chapterFilter) return false;
      if (qYearFilter !== 'all' && String(q.exam_year ?? '') !== qYearFilter) return false;
      if (typeFilter !== 'all' && q.question_type !== typeFilter) return false;
      if (difficultyFilter !== 'all' && (q.difficulty ?? 'medium') !== difficultyFilter) return false;
      if (bookmarkedOnly && !bookmarkedIds.has(q.id)) return false;
      if (topicQ && !(q.topic ?? '').toLowerCase().includes(topicQ)) return false;
      if (query) {
        const hay = `${q.statement_en} ${q.topic ?? ''} ${q.source_reference ?? ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [
    bankQuestions,
    subjectFilter,
    chapterFilter,
    qYearFilter,
    typeFilter,
    difficultyFilter,
    bookmarkedOnly,
    bookmarkedIds,
    topicFilter,
    searchQuery,
  ]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Section Tabs */}
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn ${activeTab === 'papers' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('papers')}
        >
          <FileText size={16} />
          <span>PYQ Papers &amp; Official Archive</span>
        </button>
        <button
          type="button"
          className={`btn ${activeTab === 'bank' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => {
            if (!bankLoaded && supabase) setBankLoading(true);
            setActiveTab('bank');
          }}
        >
          <BookOpen size={16} />
          <span>Searchable Question Bank</span>
        </button>
      </div>

      {activeTab === 'papers' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Official NTA Archive with Credits */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h1>Previous Year JEE Main Papers ({exams.length} Official Papers)</h1>
                <p style={{ margin: 0, fontSize: '0.92rem' }}>
                  Official JEE Main Paper 1 (B.E./B.Tech.) question papers linked directly from the
                  National Testing Agency (NTA) archive.
                </p>
              </div>
              <select
                className="form-select"
                style={{ width: 'auto', minWidth: '140px' }}
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                aria-label="Filter official papers by year"
              >
                <option value="all">All Years ({exams.length})</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Source & Credits Attribution Banner */}
            <div className="alert alert-info" style={{ alignItems: 'center' }}>
              <ShieldCheck size={18} style={{ flexShrink: 0 }} />
              <div style={{ fontSize: '0.86rem' }}>
                <strong>Credits &amp; Official Source Attribution:</strong> All official question paper
                PDFs below are owned, published, and maintained by the{' '}
                <strong>National Testing Agency (NTA)</strong>, Ministry of Education, Government of India (
                <a href="https://jeemain.nta.nic.in/" target="_blank" rel="noopener noreferrer">
                  jeemain.nta.nic.in
                </a>
                ). In accordance with NTA&apos;s copyright &amp; redistribution policy, JEE CBT links
                directly to the official NTA-hosted PDFs rather than re-hosting them.
              </div>
            </div>

            {loading ? (
              <div className="card">
                <div className="skeleton" style={{ height: '2rem', width: '50%' }} />
              </div>
            ) : filteredExams.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
                <p style={{ margin: 0 }}>No official papers found for the selected year.</p>
              </div>
            ) : (
              <div className="grid-3">
                {filteredExams.map((exam) => {
                  const primarySource = exam.question_sources?.[0];
                  return (
                    <div
                      key={exam.id}
                      className="card"
                      style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.45rem' }}>
                          <span className="badge badge-accent">{exam.year}</span>
                          <span className="badge badge-neutral" style={{ fontSize: '0.72rem' }}>
                            {exam.session}
                          </span>
                        </div>
                        <h3 style={{ fontSize: '1rem', marginBottom: '0.35rem' }}>{exam.name}</h3>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Calendar size={13} />
                          <span>
                            {exam.exam_date ? new Date(exam.exam_date).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : `${exam.year}`} • {exam.shift}
                          </span>
                        </div>
                        {primarySource && (
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
                            Source: {primarySource.source_name}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {exam.official_bulletin_url && /^https?:\/\//i.test(exam.official_bulletin_url) && (
                          <a
                            href={exam.official_bulletin_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-sm"
                            style={{ flex: 1 }}
                          >
                            <FileText size={14} />
                            <span>Official PDF</span>
                            <ExternalLink size={13} />
                          </a>
                        )}
                        {primarySource?.official_url &&
                          /^https?:\/\//i.test(primarySource.official_url) &&
                          primarySource.official_url !== exam.official_bulletin_url && (
                          <a
                            href={primarySource.official_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            NTA Portal
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Interactive CBT PYQs section */}
          <section>
            <MockTestLibraryPage
              defaultCategory="pyq_paper"
              pageTitle="Interactive CBT Previous Year Papers"
            />
          </section>
        </div>
      ) : (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <h1>Searchable Question Bank &amp; PYQs</h1>
            <p style={{ margin: 0, fontSize: '0.92rem' }}>
              Search and practice verified questions by subject, chapter, topic, year, difficulty, and bookmarks.
            </p>
          </div>

          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
              <Filter size={16} style={{ color: 'var(--accent-primary)' }} />
              <strong style={{ fontSize: '0.92rem' }}>Filters</strong>
              <span className="badge badge-neutral" style={{ marginLeft: 'auto' }}>
                {filteredQuestions.length} matching questions
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div>
                <label className="form-label" htmlFor="qb-search">Search Statement</label>
                <div style={{ position: 'relative' }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '0.7rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    id="qb-search"
                    className="form-input"
                    style={{ paddingLeft: '2.1rem' }}
                    placeholder="Keyword or formula..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="form-label" htmlFor="qb-subject">Subject</label>
                <select
                  id="qb-subject"
                  className="form-select"
                  value={subjectFilter}
                  onChange={(e) => {
                    setSubjectFilter(e.target.value);
                    setChapterFilter('all');
                  }}
                >
                  <option value="all">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="qb-chapter">Chapter</label>
                <select
                  id="qb-chapter"
                  className="form-select"
                  value={chapterFilter}
                  onChange={(e) => setChapterFilter(e.target.value)}
                >
                  <option value="all">All Chapters</option>
                  {availableChapters.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="qb-topic">Topic</label>
                <input
                  id="qb-topic"
                  className="form-input"
                  placeholder="e.g. Mole Concept"
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" htmlFor="qb-year">Exam Year</label>
                <select
                  id="qb-year"
                  className="form-select"
                  value={qYearFilter}
                  onChange={(e) => setQYearFilter(e.target.value)}
                >
                  <option value="all">All Years</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={String(yr)}>{yr}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="qb-type">Question Type</label>
                <select
                  id="qb-type"
                  className="form-select"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="all">All Types</option>
                  <option value="mcq_single">MCQ (Single Correct)</option>
                  <option value="numerical">Numerical Value</option>
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="qb-diff">Difficulty</label>
                <select
                  id="qb-diff"
                  className="form-select"
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value)}
                >
                  <option value="all">All Difficulties</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '0.35rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={bookmarkedOnly}
                    onChange={(e) => setBookmarkedOnly(e.target.checked)}
                  />
                  <span>Bookmarked only</span>
                </label>
              </div>
            </div>
          </div>

          <PracticeEngine
            questions={filteredQuestions}
            loading={bankLoading}
            emptyMessage="No questions match the selected filters. Try clearing one or more filters."
          />
        </section>
      )}
    </div>
  );
};
