import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, Plus, Upload, FileText, KeyRound, CheckSquare, BarChart } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export const AdminDashboardPage: React.FC = () => {
  const [counts, setCounts] = useState({
    students: 0,
    attempts: 0,
    publishedTests: 0,
    questions: 0,
  });

  useEffect(() => {
    if (!supabase) return;
    Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
      supabase.from('attempts').select('id', { count: 'exact', head: true }),
      supabase.from('tests').select('id', { count: 'exact', head: true }).eq('is_published', true),
      supabase.from('questions').select('id', { count: 'exact', head: true }).eq('is_archived', false),
    ]).then(([s, a, t, q]) => {
      setCounts({
        students: s.count ?? 0,
        attempts: a.count ?? 0,
        publishedTests: t.count ?? 0,
        questions: q.count ?? 0,
      });
    });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1>Admin Dashboard</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Manage question bank, bulk imports, tests, answer keys, and verification workflows.
        </p>
      </div>

      <div className="grid-4">
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Registered Students</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{counts.students}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Attempts</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{counts.attempts}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Published Tests</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{counts.publishedTests}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Active Questions</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{counts.questions}</div>
        </div>
      </div>

      <div className="grid-3">
        <Link to="/admin/questions" className="card" style={{ textDecoration: 'none' }}>
          <Database size={20} color="var(--accent-primary)" style={{ marginBottom: '0.5rem' }} />
          <h3>Question Bank</h3>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>Search, filter, edit, and archive questions.</p>
        </Link>
        <Link to="/admin/questions/new" className="card" style={{ textDecoration: 'none' }}>
          <Plus size={20} color="var(--accent-primary)" style={{ marginBottom: '0.5rem' }} />
          <h3>Add Question</h3>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>Create question with KaTeX, image upload, and answer key.</p>
        </Link>
        <Link to="/admin/questions/import" className="card" style={{ textDecoration: 'none' }}>
          <Upload size={20} color="var(--accent-primary)" style={{ marginBottom: '0.5rem' }} />
          <h3>Bulk Import (CSV / XLSX)</h3>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>Map columns, validate rows, and import in bulk.</p>
        </Link>
        <Link to="/admin/tests" className="card" style={{ textDecoration: 'none' }}>
          <FileText size={20} color="var(--accent-primary)" style={{ marginBottom: '0.5rem' }} />
          <h3>Test Management</h3>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>Configure tests, attach questions, and publish.</p>
        </Link>
        <Link to="/admin/answer-keys" className="card" style={{ textDecoration: 'none' }}>
          <KeyRound size={20} color="var(--accent-primary)" style={{ marginBottom: '0.5rem' }} />
          <h3>Answer Key Management</h3>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>Revise keys, track sources, and configure dropped rules.</p>
        </Link>
        <Link to="/admin/verification" className="card" style={{ textDecoration: 'none' }}>
          <CheckSquare size={20} color="var(--accent-primary)" style={{ marginBottom: '0.5rem' }} />
          <h3>Question Verification</h3>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>Update official verification &amp; dispute statuses.</p>
        </Link>
        <Link to="/admin/stats" className="card" style={{ textDecoration: 'none' }}>
          <BarChart size={20} color="var(--accent-primary)" style={{ marginBottom: '0.5rem' }} />
          <h3>Usage Statistics</h3>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>View most attempted tests and platform metrics.</p>
        </Link>
        <Link to="/admin/percentiles" className="card" style={{ textDecoration: 'none' }}>
          <BarChart size={20} color="var(--accent-primary)" style={{ marginBottom: '0.5rem' }} />
          <h3>Percentile Benchmarks</h3>
          <p style={{ fontSize: '0.88rem', margin: 0 }}>Upload &amp; manage historical score-vs-percentile bands.</p>
        </Link>
      </div>
    </div>
  );
};
