import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../context/ToastContext';
import type { QuestionDifficulty, Subject } from '../../types/database';

interface ParsedRow {
  rowNumber: number;
  statement_en: string;
  question_type: 'mcq_single' | 'mcq_multi' | 'numerical';
  difficulty: QuestionDifficulty | null;
  topic: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation_en: string;
  source_reference: string;
  exam_year: number | null;
  error?: string;
}

export const BulkImportPage: React.FC = () => {
  const { showToast } = useToast();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawRecords, setRawRecords] = useState<Record<string, string>[]>([]);
  const [colMap, setColMap] = useState({
    statement_en: '',
    question_type: '',
    difficulty: '',
    topic: '',
    option_a: '',
    option_b: '',
    option_c: '',
    option_d: '',
    correct_answer: '',
    explanation_en: '',
    source_reference: '',
    exam_year: '',
  });
  const [validatedRows, setValidatedRows] = useState<ParsedRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<{ inserted: number; errors: number } | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('subjects')
      .select('*')
      .order('display_order')
      .then(({ data }) => {
        const list = (data as Subject[]) ?? [];
        setSubjects(list);
        if (list.length > 0) setSubjectId(list[0].id);
      });
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSummary(null);
    setValidatedRows([]);

    const MAX_FILE_BYTES = 5 * 1024 * 1024;
    const MAX_ROWS = 500;
    const ALLOWED_EXT = /\.(csv|xlsx|xls)$/i;
    const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

    if (!ALLOWED_EXT.test(file.name)) {
      showToast('Only .csv, .xlsx, or .xls files are allowed.', 'error');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      showToast('File too large. Maximum allowed size is 5 MB.', 'error');
      return;
    }

    let json: Record<string, unknown>[];
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', cellFormula: false, cellHTML: false });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      json = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
    } catch {
      showToast('Could not safely parse spreadsheet file.', 'error');
      return;
    }

    if (json.length === 0) {
      showToast('The uploaded file contains no rows.', 'error');
      return;
    }

    if (json.length > MAX_ROWS) {
      showToast(`Too many rows (${json.length}). Maximum ${MAX_ROWS} rows per import.`, 'error');
      return;
    }

    const headers = Object.keys(json[0]).filter((h) => !FORBIDDEN_KEYS.has(h));
    setRawHeaders(headers);
    setRawRecords(
      json.map((r) => {
        const out: Record<string, string> = {};
        for (const k of headers) {
          out[k] = Object.prototype.hasOwnProperty.call(r, k) ? String(r[k] ?? '').trim() : '';
        }
        return out;
      })
    );

    const guess = (candidates: string[]) =>
      headers.find((h) => candidates.some((c) => h.toLowerCase().includes(c))) ?? '';

    setColMap({
      statement_en: guess(['statement', 'question']),
      question_type: guess(['type']),
      difficulty: guess(['difficulty', 'level']),
      topic: guess(['topic']),
      option_a: guess(['option_a', 'opt_a', 'a']),
      option_b: guess(['option_b', 'opt_b', 'b']),
      option_c: guess(['option_c', 'opt_c', 'c']),
      option_d: guess(['option_d', 'opt_d', 'd']),
      correct_answer: guess(['correct', 'answer']),
      explanation_en: guess(['explanation', 'solution']),
      source_reference: guess(['source', 'reference']),
      exam_year: guess(['year']),
    });
  };

  const handleValidatePreview = () => {
    const seenStatements = new Set<string>();
    const rows: ParsedRow[] = rawRecords.map((rec, idx) => {
      const statement_en = colMap.statement_en ? rec[colMap.statement_en] || '' : '';
      const qTypeRaw = colMap.question_type ? (rec[colMap.question_type] || 'mcq_single').toLowerCase() : 'mcq_single';
      const question_type: 'mcq_single' | 'mcq_multi' | 'numerical' =
        qTypeRaw === 'numerical' || qTypeRaw === 'mcq_multi' ? qTypeRaw : 'mcq_single';

      const diffRaw = colMap.difficulty ? (rec[colMap.difficulty] || '').toLowerCase() : '';
      let difficulty: QuestionDifficulty | null = null;
      let diffInvalid = false;
      if (diffRaw) {
        if (diffRaw === 'easy' || diffRaw === 'medium' || diffRaw === 'hard') {
          difficulty = diffRaw;
        } else {
          diffInvalid = true;
        }
      }

      const topic = colMap.topic ? rec[colMap.topic] || '' : '';
      const correct_answer = colMap.correct_answer ? rec[colMap.correct_answer] || '' : '';
      const source_reference = colMap.source_reference ? rec[colMap.source_reference] || '' : '';
      const yearStr = colMap.exam_year ? rec[colMap.exam_year] : '';
      const exam_year = yearStr && !Number.isNaN(Number(yearStr)) ? Number(yearStr) : null;

      let error: string | undefined;
      if (!statement_en) error = 'Missing question statement';
      else if (!correct_answer) error = 'Missing correct answer';
      else if (!source_reference) error = 'Missing source reference';
      else if (diffInvalid) error = `Invalid difficulty "${diffRaw}" (must be easy, medium, or hard)`;
      else if (seenStatements.has(statement_en.toLowerCase())) error = 'Duplicate statement in file';
      seenStatements.add(statement_en.toLowerCase());

      return {
        rowNumber: idx + 1,
        statement_en,
        question_type,
        difficulty,
        topic,
        option_a: colMap.option_a ? rec[colMap.option_a] || '' : '',
        option_b: colMap.option_b ? rec[colMap.option_b] || '' : '',
        option_c: colMap.option_c ? rec[colMap.option_c] || '' : '',
        option_d: colMap.option_d ? rec[colMap.option_d] || '' : '',
        correct_answer,
        explanation_en: colMap.explanation_en ? rec[colMap.explanation_en] || '' : '',
        source_reference,
        exam_year,
        error,
      };
    });
    setValidatedRows(rows);
  };

  const handleConfirmImport = async () => {
    if (!supabase || !subjectId) return;
    const valid = validatedRows.filter((r) => !r.error);
    if (valid.length === 0) {
      showToast('No valid rows to import.', 'error');
      return;
    }
    setImporting(true);

    const payloadRows = valid.map((r) => ({
      subject_id: subjectId,
      question_type: r.question_type,
      difficulty: r.difficulty,
      topic: r.topic,
      statement_en: r.statement_en,
      option_a: r.option_a,
      option_b: r.option_b,
      option_c: r.option_c,
      option_d: r.option_d,
      correct_option_labels:
        r.question_type === 'numerical'
          ? []
          : r.correct_answer.split(',').map((s) => s.trim().toUpperCase()),
      numerical_answer: r.question_type === 'numerical' ? Number(r.correct_answer) : null,
      explanation_en: r.explanation_en,
      source_reference: r.source_reference,
      exam_year: r.exam_year,
    }));

    const { data, error } = await supabase.functions.invoke('admin-bulk-import', {
      body: { rows: payloadRows },
    });

    setImporting(false);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    const res = data as { insertedCount: number; errors: unknown[] };
    setSummary({
      inserted: res.insertedCount,
      errors: validatedRows.filter((r) => r.error).length + (res.errors?.length ?? 0),
    });
    showToast(`Imported ${res.insertedCount} questions`, 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1>Bulk Question Import (CSV / XLSX)</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Upload a CSV or Excel workbook with optional difficulty (easy/medium/hard) and topic tags, validate rows, and import.
        </p>
      </div>

      <div className="card">
        <div className="grid-2">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Target Subject</label>
            <select className="form-select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Upload .csv or .xlsx File</label>
            <input type="file" accept=".csv,.xlsx,.xls" className="form-input" onChange={handleFileChange} />
          </div>
        </div>
      </div>

      {rawHeaders.length > 0 && (
        <div className="card">
          <h3>Column Mapping ({rawRecords.length} rows detected)</h3>
          <div className="grid-3" style={{ marginTop: '0.75rem' }}>
            {Object.entries(colMap).map(([field, val]) => (
              <div key={field} className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">{field}</label>
                <select
                  className="form-select"
                  value={val}
                  onChange={(e) => setColMap((prev) => ({ ...prev, [field]: e.target.value }))}
                >
                  <option value="">-- Unmapped --</option>
                  {rawHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '1rem' }}>
            <button type="button" className="btn btn-secondary" onClick={handleValidatePreview}>
              Validate &amp; Preview Rows
            </button>
          </div>
        </div>
      )}

      {validatedRows.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>Validation Preview</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleConfirmImport} disabled={importing}>
              <Upload size={14} /> {importing ? 'Importing...' : 'Confirm Import Valid Rows'}
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Type / Difficulty</th>
                  <th>Topic</th>
                  <th>Statement</th>
                  <th>Validation</th>
                </tr>
              </thead>
              <tbody>
                {validatedRows.slice(0, 50).map((r) => (
                  <tr key={r.rowNumber}>
                    <td>{r.rowNumber}</td>
                    <td>{r.question_type} • {r.difficulty ?? 'untagged'}</td>
                    <td>{r.topic || '—'}</td>
                    <td style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.statement_en || '—'}
                    </td>
                    <td>
                      {r.error ? (
                        <span className="badge badge-danger"><AlertCircle size={12} /> {r.error}</span>
                      ) : (
                        <span className="badge badge-success"><CheckCircle2 size={12} /> Valid</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {summary && (
        <div className="alert alert-info">
          <span>
            Import completed: <strong>{summary.inserted}</strong> inserted,{' '}
            <strong>{summary.errors}</strong> skipped due to validation errors.
          </span>
        </div>
      )}
    </div>
  );
};
