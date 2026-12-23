import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

interface TopTestRow {
  title: string;
  attemptCount: number;
}

export const AdminStatsPage: React.FC = () => {
  const [topTests, setTopTests] = useState<TopTestRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from('attempts')
      .select('test_id, test:tests(title)')
      .limit(500)
      .then(({ data }) => {
        const counts = new Map<string, number>();
        for (const row of (data as unknown as Array<{ test?: { title: string } | null }>) ?? []) {
          const tTitle = row.test?.title ?? 'Unknown Test';
          counts.set(tTitle, (counts.get(tTitle) ?? 0) + 1);
        }
        const sorted = Array.from(counts.entries())
          .map(([title, attemptCount]) => ({ title, attemptCount }))
          .sort((a, b) => b.attemptCount - a.attemptCount);
        setTopTests(sorted);
        setLoading(false);
      });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1>Student &amp; Usage Statistics</h1>
      <div className="card">
        <h3>Most Attempted Tests</h3>
        {loading ? (
          <div className="skeleton" style={{ height: '2rem', width: '50%', marginTop: '0.75rem' }} />
        ) : topTests.length === 0 ? (
          <p style={{ marginTop: '0.75rem', marginBottom: 0 }}>No attempts recorded yet.</p>
        ) : (
          <div className="table-wrap" style={{ marginTop: '0.75rem' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Test Name</th>
                  <th>Attempts</th>
                </tr>
              </thead>
              <tbody>
                {topTests.map((t) => (
                  <tr key={t.title}>
                    <td><strong>{t.title}</strong></td>
                    <td>{t.attemptCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
