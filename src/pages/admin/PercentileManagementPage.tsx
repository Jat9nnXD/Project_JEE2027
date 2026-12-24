import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { PercentileBenchmark } from '../../types/database';

export const PercentileManagementPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [rows, setRows] = useState<PercentileBenchmark[]>([]);
  const [loading, setLoading] = useState(true);

  const [datasetName, setDatasetName] = useState('JEE Main Shift-Specific Benchmark');
  const [examYear, setExamYear] = useState('2026');
  const [shift, setShift] = useState('');
  const [minScore, setMinScore] = useState('200');
  const [maxScore, setMaxScore] = useState('219');
  const [pMin, setPMin] = useState('99.10');
  const [pMax, setPMax] = useState('99.64');
  const [rMin, setRMin] = useState('4900');
  const [rMax, setRMax] = useState('12600');

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('percentile_benchmarks')
      .select('*')
      .order('dataset_name')
      .order('min_score', { ascending: false });
    setRows((data as PercentileBenchmark[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user) return;
    const { error } = await supabase.from('percentile_benchmarks').insert({
      dataset_name: datasetName.trim(),
      exam_year: examYear ? Number(examYear) : null,
      session: shift ? 'Shift-Specific' : 'Aggregate',
      shift: shift.trim(),
      min_score: Number(minScore),
      max_score: Number(maxScore),
      percentile_min: Number(pMin),
      percentile_max: Number(pMax),
      rank_min: rMin ? Number(rMin) : null,
      rank_max: rMax ? Number(rMax) : null,
      source_note: 'Admin-uploaded historical score-vs-percentile benchmark.',
      is_active: true,
      created_by: user.id,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('Percentile benchmark band added', 'success');
    load();
  };

  const handleDelete = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('percentile_benchmarks').delete().eq('id', id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('Benchmark row removed', 'info');
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1>Historical Score vs Percentile Benchmarks</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Manage historical JEE Main score-vs-percentile bands used to compute Estimated Percentile &amp; Expected Rank Range.
        </p>
      </div>

      <form onSubmit={handleAdd} className="card">
        <h3>Add Benchmark Score Band</h3>
        <div className="grid-4" style={{ marginTop: '0.75rem' }}>
          <div className="form-group">
            <label className="form-label">Dataset Name</label>
            <input className="form-input" value={datasetName} onChange={(e) => setDatasetName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Year &amp; Shift (optional)</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input className="form-input" type="number" value={examYear} onChange={(e) => setExamYear(e.target.value)} />
              <input className="form-input" value={shift} onChange={(e) => setShift(e.target.value)} placeholder="Shift 1" />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Score Band (Min / Max)</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input className="form-input" type="number" value={minScore} onChange={(e) => setMinScore(e.target.value)} required />
              <input className="form-input" type="number" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Percentile (Min / Max)</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input className="form-input" type="number" step="0.01" value={pMin} onChange={(e) => setPMin(e.target.value)} required />
              <input className="form-input" type="number" step="0.01" value={pMax} onChange={(e) => setPMax(e.target.value)} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Rank Range (Min / Max)</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input className="form-input" type="number" value={rMin} onChange={(e) => setRMin(e.target.value)} />
              <input className="form-input" type="number" value={rMax} onChange={(e) => setRMax(e.target.value)} />
            </div>
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-sm">Add Score Band</button>
      </form>

      <div className="card">
        <h3>Configured Benchmarks ({rows.length})</h3>
        {loading ? (
          <div className="skeleton" style={{ height: '2rem', width: '50%' }} />
        ) : (
          <div className="table-wrap" style={{ marginTop: '0.75rem' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dataset</th>
                  <th>Shift</th>
                  <th>Score Band</th>
                  <th>Percentile Range</th>
                  <th>Rank Range</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.dataset_name}</strong></td>
                    <td>{r.shift || 'All Shifts'}</td>
                    <td>{r.min_score} – {r.max_score}</td>
                    <td>{r.percentile_min}% – {r.percentile_max}%</td>
                    <td>{r.rank_min && r.rank_max ? `${r.rank_min.toLocaleString()} – ${r.rank_max.toLocaleString()}` : '—'}</td>
                    <td>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDelete(r.id)} aria-label="Delete band">
                        <Trash2 size={15} color="var(--status-danger)" />
                      </button>
                    </td>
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
