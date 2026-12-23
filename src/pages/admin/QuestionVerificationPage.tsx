import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { Question, VerificationStatus } from '../../types/database';

export const QuestionVerificationPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('questions')
      .select('*, subject:subjects(name)')
      .eq('is_archived', false)
      .order('updated_at', { ascending: false })
      .limit(100);
    setQuestions((data as Question[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (qId: string, status: VerificationStatus) => {
    if (!supabase || !user) return;
    const { error } = await supabase
      .from('questions')
      .update({ verification_status: status })
      .eq('id', qId);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    await supabase.from('admin_audit_logs').insert({
      admin_id: user.id,
      action: 'UPDATE_VERIFICATION_STATUS',
      target_table: 'questions',
      target_id: qId,
      details: { verification_status: status },
    });
    showToast('Verification status updated', 'success');
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1>Question Verification</h1>
      {loading ? (
        <div className="card"><div className="skeleton" style={{ height: '2rem', width: '50%' }} /></div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Statement</th>
                  <th>Source Reference</th>
                  <th>Verification Status</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q) => (
                  <tr key={q.id}>
                    <td>{q.subject?.name ?? '—'}</td>
                    <td style={{ maxWidth: '320px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {q.statement_en}
                    </td>
                    <td>{q.source_reference || '—'}</td>
                    <td>
                      <select
                        className="form-select"
                        value={q.verification_status}
                        onChange={(e) => updateStatus(q.id, e.target.value as VerificationStatus)}
                      >
                        <option value="officially_verified">Officially Verified</option>
                        <option value="independently_reviewed">Independently Reviewed</option>
                        <option value="pending_verification">Pending Verification</option>
                        <option value="disputed">Disputed</option>
                        <option value="dropped">Dropped</option>
                      </select>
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
