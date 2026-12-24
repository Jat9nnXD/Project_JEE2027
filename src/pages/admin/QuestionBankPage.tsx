import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Upload, Edit, Archive } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../context/ToastContext';
import { QuestionTags } from '../../components/QuestionTags';
import type { Chapter, Question, QuestionDifficulty, Subject } from '../../types/database';

export const QuestionBankPage: React.FC = () => {
  const { showToast } = useToast();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [chapterFilter, setChapterFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [missingFilter, setMissingFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDifficulty, setBulkDifficulty] = useState<QuestionDifficulty>('medium');
  const [bulkChapterId, setBulkChapterId] = useState('');
  const [loading, setLoading] = useState(true);

  const loadQuestions = async () => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [{ data: qData }, { data: sData }, { data: cData }] = await Promise.all([
      client
        .from('questions')
        .select('*, subject:subjects(name), chapter:chapters(name)')
        .order('created_at', { ascending: false })
        .limit(300),
      client.from('subjects').select('*').order('display_order'),
      client.from('chapters').select('*').order('display_order'),
    ]);
    setQuestions((qData as Question[]) ?? []);
    setSubjects((sData as Subject[]) ?? []);
    setChapters((cData as Chapter[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadQuestions();
  }, []);

  const toggleArchive = async (q: Question) => {
    if (!supabase) return;
    const { error } = await supabase
      .from('questions')
      .update({ is_archived: !q.is_archived })
      .eq('id', q.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(q.is_archived ? 'Question restored' : 'Question archived', 'success');
    loadQuestions();
  };

  const handleBulkUpdate = async () => {
    if (!supabase || selectedIds.length === 0) return;
    const updatePayload: Record<string, unknown> = { difficulty: bulkDifficulty };
    if (bulkChapterId) updatePayload.chapter_id = bulkChapterId;

    const { error } = await supabase
      .from('questions')
      .update(updatePayload)
      .in('id', selectedIds);

    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(`Updated metadata for ${selectedIds.length} questions`, 'success');
    setSelectedIds([]);
    loadQuestions();
  };

  const dist = useMemo(() => {
    const active = questions.filter((q) => !q.is_archived);
    return {
      easy: active.filter((q) => q.difficulty === 'easy').length,
      medium: active.filter((q) => q.difficulty === 'medium').length,
      hard: active.filter((q) => q.difficulty === 'hard').length,
      untagged: active.filter((q) => !q.difficulty || !q.chapter_id || !q.topic).length,
    };
  }, [questions]);

  const availableChapters =
    subjectFilter === 'all'
      ? chapters
      : chapters.filter((c) => c.subject_id === subjectFilter);

  const filtered = questions.filter((q) => {
    if (subjectFilter !== 'all' && q.subject_id !== subjectFilter) return false;
    if (chapterFilter !== 'all' && q.chapter_id !== chapterFilter) return false;
    if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
    if (missingFilter === 'missing_difficulty' && q.difficulty) return false;
    if (missingFilter === 'missing_chapter' && q.chapter_id) return false;
    if (missingFilter === 'missing_topic' && q.topic?.trim()) return false;
    if (
      missingFilter === 'any_missing' &&
      q.difficulty &&
      q.chapter_id &&
      q.topic?.trim()
    ) {
      return false;
    }
    if (search.trim()) {
      const s = search.trim().toLowerCase();
      return (
        q.statement_en.toLowerCase().includes(s) ||
        (q.topic || '').toLowerCase().includes(s) ||
        q.source_reference.toLowerCase().includes(s)
      );
    }
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Question Bank Management</h1>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className="badge badge-easy">Easy: {dist.easy}</span>
            <span className="badge badge-medium">Medium: {dist.medium}</span>
            <span className="badge badge-hard">Hard: {dist.hard}</span>
            <span className="badge badge-neutral">Missing Metadata: {dist.untagged}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to="/admin/questions/import" className="btn btn-secondary btn-sm">
            <Upload size={15} /> Bulk Import
          </Link>
          <Link to="/admin/questions/new" className="btn btn-primary btn-sm">
            <Plus size={15} /> Add Question
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid-4">
          <input
            type="text"
            className="form-input"
            placeholder="Search statement, topic, source..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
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
          <select
            className="form-select"
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
          >
            <option value="all">All Chapters</option>
            {availableChapters.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <select
              className="form-select"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <select
              className="form-select"
              value={missingFilter}
              onChange={(e) => setMissingFilter(e.target.value)}
            >
              <option value="all">Metadata: All</option>
              <option value="any_missing">Any Missing</option>
              <option value="missing_difficulty">No Difficulty</option>
              <option value="missing_chapter">No Chapter</option>
              <option value="missing_topic">No Topic</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Update Metadata Bar */}
      {selectedIds.length > 0 && (
        <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'var(--bg-surface)' }}>
          <strong>{selectedIds.length} selected</strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <select
              className="form-select"
              style={{ width: 'auto' }}
              value={bulkDifficulty}
              onChange={(e) => setBulkDifficulty(e.target.value as QuestionDifficulty)}
            >
              <option value="easy">Set Easy</option>
              <option value="medium">Set Medium</option>
              <option value="hard">Set Hard</option>
            </select>
            <select
              className="form-select"
              style={{ width: 'auto', maxWidth: '220px' }}
              value={bulkChapterId}
              onChange={(e) => setBulkChapterId(e.target.value)}
            >
              <option value="">Keep Chapter</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleBulkUpdate}>
              Bulk Update Tags
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card"><div className="skeleton" style={{ height: '2rem', width: '50%' }} /></div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '36px' }}>
                    <input
                      type="checkbox"
                      aria-label="Select all filtered"
                      checked={filtered.length > 0 && selectedIds.length === filtered.length}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? filtered.map((q) => q.id) : [])
                      }
                    />
                  </th>
                  <th>Tags</th>
                  <th>Statement</th>
                  <th>Year / Source</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => (
                  <tr key={q.id} style={{ opacity: q.is_archived ? 0.55 : 1 }}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(q.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(q.id) ? prev.filter((x) => x !== q.id) : [...prev, q.id]
                          )
                        }
                      />
                    </td>
                    <td style={{ minWidth: '240px' }}>
                      <QuestionTags
                        subjectName={q.subject?.name}
                        chapterName={q.chapter?.name}
                        topic={q.topic}
                        difficulty={q.difficulty}
                        questionType={q.question_type}
                      />
                    </td>
                    <td style={{ maxWidth: '340px' }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {q.statement_en}
                      </div>
                    </td>
                    <td>{q.exam_year ?? '—'} • {q.source_reference || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <Link to={`/admin/questions/${q.id}/edit`} className="btn btn-secondary btn-sm">
                          <Edit size={14} />
                        </Link>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => toggleArchive(q)}
                          title={q.is_archived ? 'Restore' : 'Archive'}
                        >
                          <Archive size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
