import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText, ShieldCheck, Calendar } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { MockTestLibraryPage } from './MockTestLibraryPage';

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
  const [exams, setExams] = useState<OfficialExamRow[]>([]);
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }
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

  const years = Array.from(new Set(exams.map((e) => e.year))).sort((a, b) => b - a);
  const filtered =
    yearFilter === 'all' ? exams : exams.filter((e) => String(e.year) === yearFilter);

  return (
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
        ) : filtered.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
            <p style={{ margin: 0 }}>No official papers found for the selected year.</p>
          </div>
        ) : (
          <div className="grid-3">
            {filtered.map((exam) => {
              const src = exam.question_sources?.[0];
              return (
                <div
                  key={exam.id}
                  className="card"
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="badge badge-success">Officially Published</span>
                    <span className="badge badge-neutral">{exam.year}</span>
                  </div>

                  <h3 style={{ margin: 0, fontSize: '1rem' }}>{exam.name}</h3>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                    <span>{exam.session}</span>
                    {exam.exam_date && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Calendar size={13} /> {exam.exam_date}
                      </span>
                    )}
                    <span>{exam.shift}</span>
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Credit: {src?.source_name ?? 'National Testing Agency (NTA)'}
                  </div>

                  <div style={{ marginTop: 'auto', paddingTop: '0.65rem', borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {src?.official_url && (
                      <a
                        href={src.official_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1 }}
                      >
                        <FileText size={14} />
                        <span>Official Paper PDF</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                    {exam.official_bulletin_url && (
                      <a
                        href={exam.official_bulletin_url}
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
  );
};
