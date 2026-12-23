import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface AnswerKeyRow {
  id: string;
  question_id: string;
  revision_number: number;
  correct_option_labels: string[];
  numerical_answer: number | null;
  is_dropped: boolean;
  drop_rule: string;
  source_reference: string;
  is_current: boolean;
  question?: { statement_en: string; question_type: string } | null;
}

export const AnswerKeyManagementPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [keys, setKeys] = useState<AnswerKeyRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadKeys = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('answer_keys')
      .select('*, question:questions(statement_en, question_type)')
      .eq('is_current', true)
      .order('created_at', { ascending: false })
      .limit(100);
    setKeys((data as AnswerKeyRow[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadKeys();
  }, []);

  const handleToggleDropped = async (row: AnswerKeyRow) => {
    if (!supabase || !user) return;
    await supabase.from('answer_keys').update({ is_current: false }).eq('id', row.id);
    const { error } = await supabase.from('answer_keys').insert({
      question_id: row.question_id,
      revision_number: row.revision_number + 1,
      correct_option_labels: row.correct_option_labels,
      numerical_answer: row.numerical_answer,
      is_dropped: !row.is_dropped,
      drop_rule: row.drop_rule,
      source_reference: row.source_reference,
      is_current: true,
      created_by: user.id,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    await supabase.from('admin_audit_logs').insert({
      admin_id: user.id,
      action: 'REVISE_ANSWER_KEY',
      target_table: 'answer_keys',
      target_id: row.question_id,
      details: { revision: row.revision_number + 1, is_dropped: !row.is_dropped },
    });
    showToast('Answer key revision saved', 'success');
    loadKeys();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1>Answer Key Management</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Manage versioned answer keys, dropped-question rules, and source references with full audit history.
        </p>
      </div>

      {loading ? (
        <div className="card"><div className="skeleton" style={{ height: '2rem', width: '50%' }} /></div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Rev</th>
                  <th>Current Key</th>
                  <th>Dropped</th>
                  <th>Source</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {k.question?.statement_en ?? k.question_id}
                    </td>
                    <td>v{k.revision_number}</td>
                    <td>
                      {k.question?.question_type === 'numerical'
                        ? k.numerical_answer ?? '—'
                        : k.correct_option_labels.join(', ') || '—'}
                    </td>
                    <td>
                      <span className={`badge ${k.is_dropped ? 'badge-warning' : 'badge-neutral'}`}>
                        {k.is_dropped ? `Dropped (${k.drop_rule})` : 'Active'}
                      </span>
                    </td>
                    <td>{k.source_reference || '—'}</td>
                    <td>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleToggleDropped(k)}>
                        {k.is_dropped ? 'Mark Active (New Rev)' : 'Mark Dropped (New Rev)'}
                      </button>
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
