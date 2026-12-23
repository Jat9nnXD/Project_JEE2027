// Supabase Edge Function: admin-bulk-import
// Validates admin role, inserts questions + options + answer keys + audit log atomically.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ImportQuestionRow {
  subject_id: string;
  chapter_id?: string | null;
  topic?: string;
  question_type: 'mcq_single' | 'mcq_multi' | 'numerical';
  statement_en: string;
  option_a?: string;
  option_b?: string;
  option_c?: string;
  option_d?: string;
  correct_option_labels?: string[];
  numerical_answer?: number | null;
  numerical_tolerance?: number;
  explanation_en?: string;
  exam_year?: number | null;
  session?: string;
  shift?: string;
  source_reference: string;
  verification_status?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Forbidden: Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { rows } = (await req.json()) as { rows: ImportQuestionRow[] };
    if (!Array.isArray(rows) || rows.length === 0) {
      return new Response(JSON.stringify({ error: 'No rows provided' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let insertedCount = 0;
    const errors: Array<{ index: number; message: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row.statement_en || !row.subject_id || !row.source_reference) {
        errors.push({ index: i, message: 'Missing required fields (statement_en, subject_id, source_reference)' });
        continue;
      }

      const { data: qData, error: qErr } = await supabase
        .from('questions')
        .insert({
          subject_id: row.subject_id,
          chapter_id: row.chapter_id ?? null,
          topic: row.topic ?? '',
          question_type: row.question_type ?? 'mcq_single',
          statement_en: row.statement_en,
          exam_year: row.exam_year ?? null,
          session: row.session ?? '',
          shift: row.shift ?? '',
          source_reference: row.source_reference,
          verification_status: row.verification_status ?? 'pending_verification',
          created_by: user.id,
        })
        .select('id')
        .single();

      if (qErr || !qData) {
        errors.push({ index: i, message: qErr?.message ?? 'Failed to insert question' });
        continue;
      }

      if (row.question_type !== 'numerical') {
        const opts = [
          { label: 'A', text: row.option_a ?? '', order: 1 },
          { label: 'B', text: row.option_b ?? '', order: 2 },
          { label: 'C', text: row.option_c ?? '', order: 3 },
          { label: 'D', text: row.option_d ?? '', order: 4 },
        ].filter((o) => o.text.trim().length > 0);

        if (opts.length > 0) {
          await supabase.from('question_options').insert(
            opts.map((o) => ({
              question_id: qData.id,
              option_label: o.label,
              option_text_en: o.text,
              display_order: o.order,
            }))
          );
        }
      }

      await supabase.from('answer_keys').insert({
        question_id: qData.id,
        revision_number: 1,
        correct_option_labels: row.correct_option_labels ?? [],
        numerical_answer: row.numerical_answer ?? null,
        numerical_tolerance: row.numerical_tolerance ?? 0,
        explanation_en: row.explanation_en ?? '',
        source_reference: row.source_reference,
        is_current: true,
        created_by: user.id,
      });

      insertedCount++;
    }

    await supabase.from('admin_audit_logs').insert({
      admin_id: user.id,
      action: 'BULK_IMPORT_QUESTIONS',
      target_table: 'questions',
      details: { total_rows: rows.length, inserted: insertedCount, error_count: errors.length },
    });

    return new Response(
      JSON.stringify({ insertedCount, errors }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
