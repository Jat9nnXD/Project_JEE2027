-- Easy Learns: Complete Interactive Question Papers (pyq_paper), Chapter Practice Papers (chapter_practice), and remaining chapter questions

CREATE OR REPLACE FUNCTION pg_temp.seed_mcq2(
  p_subj_code text,
  p_chap_slug text,
  p_topic text,
  p_stmt text,
  p_a text,
  p_b text,
  p_c text,
  p_d text,
  p_correct text,
  p_expl text,
  p_year integer,
  p_src text
) RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_subj uuid;
  v_chap uuid;
  v_qid uuid;
BEGIN
  SELECT id INTO v_subj FROM public.subjects WHERE code = p_subj_code;
  SELECT id INTO v_chap FROM public.chapters WHERE subject_id = v_subj AND slug = p_chap_slug;

  IF EXISTS (SELECT 1 FROM public.questions WHERE statement_en = p_stmt) THEN
    SELECT id INTO v_qid FROM public.questions WHERE statement_en = p_stmt LIMIT 1;
    RETURN v_qid;
  END IF;

  INSERT INTO public.questions (subject_id, chapter_id, topic, question_type, statement_en, exam_year, source_reference, verification_status)
  VALUES (v_subj, v_chap, p_topic, 'mcq_single', p_stmt, p_year, p_src, 'independently_reviewed')
  RETURNING id INTO v_qid;

  INSERT INTO public.question_options (question_id, option_label, option_text_en, display_order) VALUES
    (v_qid, 'A', p_a, 1),
    (v_qid, 'B', p_b, 2),
    (v_qid, 'C', p_c, 3),
    (v_qid, 'D', p_d, 4);

  INSERT INTO public.answer_keys (question_id, revision_number, correct_option_labels, explanation_en, source_reference, is_current)
  VALUES (v_qid, 1, ARRAY[p_correct], p_expl, p_src, true);

  RETURN v_qid;
END;
$$;

-- 1. Fill remaining 2 Chemistry chapters + add high-weightage questions
SELECT pg_temp.seed_mcq2('CHEM', 'practical-chemistry', 'Salt Analysis & Flame Test',
  'Which cation imparts a brick-red colour to the non-luminous Bunsen flame?',
  '$\text{Ba}^{2+}$', '$\text{Ca}^{2+}$', '$\text{Sr}^{2+}$', '$\text{K}^+$', 'B',
  'Calcium ($\text{Ca}^{2+}$) gives a brick-red flame; $\text{Ba}^{2+}$ gives apple green and $\text{Sr}^{2+}$ gives crimson red.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq2('CHEM', 'purification-organic', 'Lassaigne''s Test & Chromatography',
  'In Lassaigne''s test for nitrogen, the Prussian blue colour is due to the formation of:',
  '$\text{Na}_4[\text{Fe(CN)}_6]$', '$\text{Fe}_4[\text{Fe(CN)}_6]_3$', '$\text{Fe(SCN)}_3$', '$\text{Na}_2[\text{Fe(CN)}_5\text{NO}]$', 'B',
  'Prussian blue is ferric ferrocyanide, $\text{Fe}_4[\text{Fe(CN)}_6]_3$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq2('PHY', 'electrostatics', 'Gauss''s Law & Capacitance',
  'A parallel plate capacitor has capacitance $C$. If a dielectric slab of dielectric constant $K = 4$ completely fills the space between the plates, the new capacitance becomes:',
  '$C/4$', '$4C$', '$2C$', '$16C$', 'B',
  'With a dielectric filling the gap, $C'' = K C = 4C$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq2('MATH', 'integral-calculus', 'Definite Integration Properties',
  'Evaluate $\int_{-\pi/2}^{\pi/2} \sin^3 x \, dx$.',
  '$0$', '$2$', '$1$', '$-1$', 'A',
  'Since $\sin^3 x$ is an odd function, its integral over the symmetric interval $[-\pi/2, \pi/2]$ is $0$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

-- 2. Seed 5 Interactive CBT Previous Year Pattern Question Papers (category = 'pyq_paper')
DO $$
DECLARE
  v_phy uuid;
  v_chem uuid;
  v_math uuid;
  v_tid uuid;
  v_rec RECORD;
  v_ord integer;
  v_papers text[][] := ARRAY[
    ARRAY['JEE Main 2026 Apr Shift 1 — Interactive CBT Paper', 'pyq-cbt-2026-apr-s1', '2026', 'Session 2 (April)', 'Shift 1'],
    ARRAY['JEE Main 2026 Apr Shift 2 — Interactive CBT Paper', 'pyq-cbt-2026-apr-s2', '2026', 'Session 2 (April)', 'Shift 2'],
    ARRAY['JEE Main 2025 Jan Shift 1 — Interactive CBT Paper', 'pyq-cbt-2025-jan-s1', '2025', 'Session 1 (January)', 'Shift 1'],
    ARRAY['JEE Main 2025 Apr Shift 1 — Interactive CBT Paper', 'pyq-cbt-2025-apr-s1', '2025', 'Session 2 (April)', 'Shift 1'],
    ARRAY['JEE Main 2025 Apr Shift 2 — Interactive CBT Paper', 'pyq-cbt-2025-apr-s2', '2025', 'Session 2 (April)', 'Shift 2']
  ];
  i integer;
BEGIN
  SELECT id INTO v_phy FROM public.subjects WHERE code = 'PHY';
  SELECT id INTO v_chem FROM public.subjects WHERE code = 'CHEM';
  SELECT id INTO v_math FROM public.subjects WHERE code = 'MATH';

  FOR i IN 1..array_length(v_papers, 1) LOOP
    INSERT INTO public.tests (
      title, slug, category, exam_year, session, shift, duration_minutes, total_marks, total_questions, is_published
    )
    VALUES (
      v_papers[i][1], v_papers[i][2], 'pyq_paper', v_papers[i][3]::integer, v_papers[i][4], v_papers[i][5],
      45, 60, 15, true
    )
    ON CONFLICT (slug) DO NOTHING
    RETURNING id INTO v_tid;

    IF v_tid IS NOT NULL THEN
      v_ord := 1;
      FOR v_rec IN (
        (SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_phy AND is_archived = false ORDER BY random() LIMIT 5)
        UNION ALL
        (SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_chem AND is_archived = false ORDER BY random() LIMIT 5)
        UNION ALL
        (SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_math AND is_archived = false ORDER BY random() LIMIT 5)
      ) LOOP
        INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
        VALUES (v_tid, v_rec.id, v_rec.subject_id, CASE WHEN v_rec.question_type = 'numerical' THEN 'Section B' ELSE 'Section A' END, v_ord, 4, -1);
        v_ord := v_ord + 1;
      END LOOP;
      UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
    END IF;
  END LOOP;
END $$;

-- 3. Seed 6 Interactive Chapter Practice Papers (category = 'chapter_practice')
DO $$
DECLARE
  v_phy uuid;
  v_chem uuid;
  v_math uuid;
  v_tid uuid;
  v_rec RECORD;
  v_ord integer;
BEGIN
  SELECT id INTO v_phy FROM public.subjects WHERE code = 'PHY';
  SELECT id INTO v_chem FROM public.subjects WHERE code = 'CHEM';
  SELECT id INTO v_math FROM public.subjects WHERE code = 'MATH';

  -- Physics Mechanics & Electromagnetism Practice Papers
  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Physics Mechanics & Gravitation Chapter Test', 'chap-phy-mechanics', 'chapter_practice', 2027, 'Chapter Drill', 20, 24, 6, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_tid;
  IF v_tid IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT q.id, q.subject_id, q.question_type FROM public.questions q JOIN public.chapters c ON c.id = q.chapter_id WHERE q.subject_id = v_phy AND c.slug IN ('units-and-measurements','kinematics','laws-of-motion','work-energy-power','rotational-motion','gravitation') LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
  END IF;

  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Physics Electricity, Magnetism & Optics Chapter Test', 'chap-phy-em-optics', 'chapter_practice', 2027, 'Chapter Drill', 20, 28, 7, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_tid;
  IF v_tid IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT q.id, q.subject_id, q.question_type FROM public.questions q JOIN public.chapters c ON c.id = q.chapter_id WHERE q.subject_id = v_phy AND c.slug IN ('electrostatics','current-electricity','magnetism','emi-ac','optics','modern-physics') LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, CASE WHEN v_rec.question_type = 'numerical' THEN 'Section B' ELSE 'Section A' END, v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
  END IF;

  -- Chemistry Physical & Organic Practice Papers
  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Physical Chemistry Core Chapters Test', 'chap-chem-physical', 'chapter_practice', 2027, 'Chapter Drill', 20, 24, 6, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_tid;
  IF v_tid IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT q.id, q.subject_id, q.question_type FROM public.questions q JOIN public.chapters c ON c.id = q.chapter_id WHERE q.subject_id = v_chem AND c.slug IN ('basic-concepts','atomic-structure','chemical-thermodynamics','solutions','equilibrium','electrochemistry','chemical-kinetics') LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, CASE WHEN v_rec.question_type = 'numerical' THEN 'Section B' ELSE 'Section A' END, v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
  END IF;

  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Organic & Practical Chemistry Chapter Test', 'chap-chem-organic', 'chapter_practice', 2027, 'Chapter Drill', 20, 28, 7, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_tid;
  IF v_tid IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT q.id, q.subject_id, q.question_type FROM public.questions q JOIN public.chapters c ON c.id = q.chapter_id WHERE q.subject_id = v_chem AND c.slug IN ('goc','hydrocarbons','halogens-oxygen','nitrogen-biomolecules','aldehydes-ketones','purification-organic','practical-chemistry') LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
  END IF;

  -- Mathematics Algebra & Calculus Practice Papers
  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Mathematics Algebra & Matrices Chapter Test', 'chap-math-algebra', 'chapter_practice', 2027, 'Chapter Drill', 20, 20, 5, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_tid;
  IF v_tid IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT q.id, q.subject_id, q.question_type FROM public.questions q JOIN public.chapters c ON c.id = q.chapter_id WHERE q.subject_id = v_math AND c.slug IN ('sets-relations-functions','complex-quadratic','matrices-determinants','permutations-combinations','binomial-theorem','sequence-series') LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, CASE WHEN v_rec.question_type = 'numerical' THEN 'Section B' ELSE 'Section A' END, v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
  END IF;

  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Mathematics Calculus & Vectors Chapter Test', 'chap-math-calculus', 'chapter_practice', 2027, 'Chapter Drill', 20, 24, 6, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_tid;
  IF v_tid IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT q.id, q.subject_id, q.question_type FROM public.questions q JOIN public.chapters c ON c.id = q.chapter_id WHERE q.subject_id = v_math AND c.slug IN ('limits-continuity-differentiability','integral-calculus','differential-equations','coordinate-geometry','3d-geometry','vector-algebra') LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
  END IF;
END $$;
