import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Clock, FileText, Play } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import type { Test } from '../types/database';

export const ExamInstructionsPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase || !testId) {
      setLoading(false);
      return;
    }
    supabase
      .from('tests')
      .select('*')
      .eq('id', testId)
      .eq('is_published', true)
      .single()
      .then(({ data, error }) => {
        if (error || !data) {
          setErrorMsg('Test not found or not published.');
        } else {
          setTest(data as Test);
        }
        setLoading(false);
      });
  }, [testId]);

  const handleBeginExam = async () => {
    if (!supabase || !testId) return;
    setStarting(true);
    try {
      if (
        typeof document.documentElement.requestFullscreen === 'function' &&
        !document.fullscreenElement
      ) {
        await document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Fallback handled by ActiveExamPage fullscreen overlay
    }
    const { data, error } = await supabase.rpc('start_test_attempt', {
      p_test_id: testId,
    });
    setStarting(false);

    if (error || !data) {
      showToast(error?.message || 'Unable to start examination', 'error');
      return;
    }

    navigate(`/exam/attempt/${data.id}`, { replace: true });
  };

  if (loading) {
    return (
      <div className="container" style={{ maxWidth: '860px', padding: '2rem 1rem' }}>
        <div className="card">
          <div className="skeleton" style={{ height: '1.5rem', width: '55%', marginBottom: '1rem' }} />
          <div className="skeleton" style={{ height: '6rem', width: '100%' }} />
        </div>
      </div>
    );
  }

  if (errorMsg || !test) {
    return (
      <div className="container" style={{ maxWidth: '860px', padding: '2rem 1rem' }}>
        <div className="alert alert-danger">
          <AlertCircle size={18} />
          <span>{errorMsg ?? 'Unable to load test instructions.'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: '860px', padding: '1.5rem 1rem' }}>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <span className="badge badge-info" style={{ marginBottom: '0.35rem' }}>
              General Examination Instructions
            </span>
            <h1 style={{ margin: 0, fontSize: '1.45rem' }}>{test.title}</h1>
          </div>
          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Clock size={16} /> {test.duration_minutes} mins
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <FileText size={16} /> {test.total_questions} Qs • {test.total_marks} Marks
            </span>
          </div>
        </div>

        <div>
          <h3>1. Examination Timing &amp; Server Clock</h3>
          <p>
            The countdown timer at the top right is synchronized with the server. When the timer
            reaches zero, the examination will automatically submit and lock your responses.
            Refreshing the browser will restore your active session and remaining time.
          </p>
        </div>

        <div>
          <h3>2. Question Palette Legend</h3>
          <div className="grid-2" style={{ gap: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ width: 26, height: 26, borderRadius: 4, backgroundColor: 'var(--cbt-not-visited-bg)', color: 'var(--cbt-not-visited-text)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.8rem' }}>1</span>
              <span>You have not visited the question yet.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ width: 26, height: 26, borderRadius: 4, backgroundColor: 'var(--cbt-not-answered-bg)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.8rem' }}>2</span>
              <span>You have visited but not answered the question.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ width: 26, height: 26, borderRadius: 4, backgroundColor: 'var(--cbt-answered-bg)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.8rem' }}>3</span>
              <span>You have answered the question.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ width: 26, height: 26, borderRadius: '50%', backgroundColor: 'var(--cbt-marked-bg)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.8rem' }}>4</span>
              <span>Marked for Review (not yet answered).</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ width: 26, height: 26, borderRadius: '50%', backgroundColor: 'var(--cbt-marked-bg)', color: '#fff', border: '2px solid var(--cbt-answered-bg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.8rem' }}>5</span>
              <span>Answered &amp; Marked for Review (evaluated if not cleared).</span>
            </div>
          </div>
        </div>

        <div>
          <h3>3. Marking Scheme</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Question Type</th>
                  <th>Correct Answer</th>
                  <th>Incorrect Answer</th>
                  <th>Unattempted</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(test.marking_scheme || {}).map(([qType, rule]) => (
                  <tr key={qType}>
                    <td style={{ textTransform: 'uppercase', fontWeight: 500 }}>{qType.replace('_', ' ')}</td>
                    <td style={{ color: 'var(--status-success)', fontWeight: 600 }}>+{rule.correct}</td>
                    <td style={{ color: 'var(--status-danger)', fontWeight: 600 }}>{rule.incorrect}</td>
                    <td>0</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', cursor: 'pointer', padding: '0.85rem', backgroundColor: 'var(--bg-surface)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            style={{ marginTop: '0.2rem' }}
          />
          <span style={{ fontSize: '0.9rem' }}>
            I have read and understood the examination instructions, marking scheme, and navigation
            rules. I am ready to begin the timed examination.
          </span>
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!agreed || starting}
            onClick={handleBeginExam}
          >
            <Play size={16} />
            <span>{starting ? 'Initializing Examination...' : 'I am ready to begin'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
