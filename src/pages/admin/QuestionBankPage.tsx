import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Upload, Edit, Archive } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../context/ToastContext';
import type { Question } from '../../types/database';

export const QuestionBankPage: React.FC = () => {
  const { showToast } = useToast();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadQuestions = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('questions')
      .select('*, subject:subjects(name)')
      .order('created_at', { ascending: false })
      .limit(100);
    setQuestions((data as Question[]) ?? []);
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

  const filtered = questions.filter((q) =>
    search.trim()
      ? q.statement_en.toLowerCase().includes(search.trim().toLowerCase()) ||
        q.source_reference.toLowerCase().includes(search.trim().toLowerCase())
      : true
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1>Question Bank Management</h1>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to="/admin/questions/import" className="btn btn-secondary btn-sm">
            <Upload size={15} /> Bulk Import
          </Link>
          <Link to="/admin/questions/new" className="btn btn-primary btn-sm">
            <Plus size={15} /> Add Question
          </Link>
        </div>
      </div>

      <div className="card">
        <input
          type="text"
          className="form-input"
          placeholder="Search question statement or source reference..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="card"><div className="skeleton" style={{ height: '2rem', width: '50%' }} /></div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Type</th>
                  <th>Statement</th>
                  <th>Year / Source</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => (
                  <tr key={q.id} style={{ opacity: q.is_archived ? 0.55 : 1 }}>
                    <td>{q.subject?.name ?? '—'}</td>
                    <td>{q.question_type}</td>
                    <td style={{ maxWidth: '340px' }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {q.statement_en}
                      </div>
                    </td>
                    <td>{q.exam_year ?? '—'} • {q.source_reference || '—'}</td>
                    <td><span className="badge badge-neutral">{q.verification_status}</span></td>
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
