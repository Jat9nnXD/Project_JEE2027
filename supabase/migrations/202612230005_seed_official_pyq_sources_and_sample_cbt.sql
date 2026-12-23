-- JEE CBT: Official NTA PYQ Sources (15 Papers with Credits) & Sample Interactive CBT Test

-- 1. Seed 15 Official NTA JEE Main Paper 1 (B.E./B.Tech.) Exams
INSERT INTO public.exams (code, name, year, session, exam_date, shift, official_bulletin_url) VALUES
  ('JEE-2026-APR-02-S1', 'JEE (Main) 2026 — 2 Apr Shift 1 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-02', 'Shift 1', 'https://jeemain.nta.nic.in/'),
  ('JEE-2026-APR-02-S2', 'JEE (Main) 2026 — 2 Apr Shift 2 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-02', 'Shift 2', 'https://jeemain.nta.nic.in/'),
  ('JEE-2026-APR-04-S1', 'JEE (Main) 2026 — 4 Apr Shift 1 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-04', 'Shift 1', 'https://jeemain.nta.nic.in/'),
  ('JEE-2026-APR-04-S2', 'JEE (Main) 2026 — 4 Apr Shift 2 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-04', 'Shift 2', 'https://jeemain.nta.nic.in/'),
  ('JEE-2026-APR-05-S1', 'JEE (Main) 2026 — 5 Apr Shift 1 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-05', 'Shift 1', 'https://jeemain.nta.nic.in/'),
  ('JEE-2026-APR-05-S2', 'JEE (Main) 2026 — 5 Apr Shift 2 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-05', 'Shift 2', 'https://jeemain.nta.nic.in/'),
  ('JEE-2026-APR-06-S1', 'JEE (Main) 2026 — 6 Apr Shift 1 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-06', 'Shift 1', 'https://jeemain.nta.nic.in/'),
  ('JEE-2026-APR-06-S2', 'JEE (Main) 2026 — 6 Apr Shift 2 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-06', 'Shift 2', 'https://jeemain.nta.nic.in/'),
  ('JEE-2026-APR-08-S2', 'JEE (Main) 2026 — 8 Apr Shift 2 (B.E./B.Tech.)', 2026, 'Session 2 (April)', '2026-04-08', 'Shift 2', 'https://jeemain.nta.nic.in/'),
  ('JEE-2025-JAN-23-S2', 'JEE (Main) 2025 — 23 Jan Shift 2 (B.E./B.Tech.)', 2025, 'Session 1 (January)', '2025-01-23', 'Shift 2', 'https://jeemain.nta.nic.in/question-papers-2025/'),
  ('JEE-2025-JAN-28-S1', 'JEE (Main) 2025 — 28 Jan Shift 1 (B.E./B.Tech.)', 2025, 'Session 1 (January)', '2025-01-28', 'Shift 1', 'https://jeemain.nta.nic.in/question-papers-2025/'),
  ('JEE-2025-APR-02-S1', 'JEE (Main) 2025 — 2 Apr Shift 1 (B.E./B.Tech.)', 2025, 'Session 2 (April)', '2025-04-02', 'Shift 1', 'https://jeemain.nta.nic.in/question-papers-2025/'),
  ('JEE-2025-APR-02-S2', 'JEE (Main) 2025 — 2 Apr Shift 2 (B.E./B.Tech.)', 2025, 'Session 2 (April)', '2025-04-02', 'Shift 2', 'https://jeemain.nta.nic.in/question-papers-2025/'),
  ('JEE-2025-APR-03-S1', 'JEE (Main) 2025 — 3 Apr Shift 1 (B.E./B.Tech.)', 2025, 'Session 2 (April)', '2025-04-03', 'Shift 1', 'https://jeemain.nta.nic.in/question-papers-2025/'),
  ('JEE-2025-APR-04-S1', 'JEE (Main) 2025 — 4 Apr Shift 1 (B.E./B.Tech.)', 2025, 'Session 2 (April)', '2025-04-04', 'Shift 1', 'https://jeemain.nta.nic.in/question-papers-2025/')
ON CONFLICT (code) DO NOTHING;

-- 2. Record Official NTA Question Sources with Attribution & Redistribution Policy
INSERT INTO public.question_sources (exam_id, source_name, official_url, license_note, redistribution_permitted)
SELECT e.id, s.source_name, s.official_url, 'Content owned and maintained by National Testing Agency (NTA), Ministry of Education, Govt. of India. Linked via official NTA URL.', false
FROM public.exams e
JOIN (VALUES
  ('JEE-2026-APR-02-S1', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/202604092096865379.pdf'),
  ('JEE-2026-APR-02-S2', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/20260409481957146.pdf'),
  ('JEE-2026-APR-04-S1', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/202604091916616339.pdf'),
  ('JEE-2026-APR-04-S2', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/20260409432593766.pdf'),
  ('JEE-2026-APR-05-S1', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/20260409828731207.pdf'),
  ('JEE-2026-APR-05-S2', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/20260409829414602.pdf'),
  ('JEE-2026-APR-06-S1', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/202604092007095665.pdf'),
  ('JEE-2026-APR-06-S2', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/20260409725707538.pdf'),
  ('JEE-2026-APR-08-S2', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/04/20260409932754345.pdf'),
  ('JEE-2025-JAN-23-S2', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/20261120569639672.pdf'),
  ('JEE-2025-JAN-28-S1', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201173848642.pdf'),
  ('JEE-2025-APR-02-S1', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/11/2026112046597796.pdf'),
  ('JEE-2025-APR-02-S2', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201861541815.pdf'),
  ('JEE-2025-APR-03-S1', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/11/202611201343557125.pdf'),
  ('JEE-2025-APR-04-S1', 'National Testing Agency (NTA) — Official Paper', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/2026112022376238.pdf')
) AS s(code, source_name, official_url) ON e.code = s.code
WHERE NOT EXISTS (
  SELECT 1 FROM public.question_sources qs WHERE qs.official_url = s.official_url
);

-- 3. Seed 1 Interactive Practice Mini-Mock Test (9 Original JEE-Pattern Questions: 3 PHY, 3 CHEM, 3 MATH)
-- Clearly labeled as original practice content (not official NTA PYQ) so students can test the full CBT engine immediately.
DO $$
DECLARE
  v_phy uuid;
  v_chem uuid;
  v_math uuid;
  v_test_id uuid;
  v_q uuid;
BEGIN
  SELECT id INTO v_phy FROM public.subjects WHERE code = 'PHY';
  SELECT id INTO v_chem FROM public.subjects WHERE code = 'CHEM';
  SELECT id INTO v_math FROM public.subjects WHERE code = 'MATH';

  INSERT INTO public.tests (
    title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions,
    subject_distribution, is_published
  )
  VALUES (
    'JEE Main Paper 1 — Diagnostic CBT Mini-Mock (Sample)',
    'jee-main-diagnostic-mini-mock-1',
    'full_mock',
    2026,
    'Practice Set',
    30,
    36,
    9,
    '{"Physics": 3, "Chemistry": 3, "Mathematics": 3}'::jsonb,
    true
  )
  ON CONFLICT (slug) DO NOTHING
  RETURNING id INTO v_test_id;

  IF v_test_id IS NULL THEN
    RETURN;
  END IF;

  -- Q1 (Physics MCQ)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_phy, 'Kinematics', 'mcq_single', 'A particle starts from rest with constant acceleration $a = 4\text{ m/s}^2$. What is the distance travelled by the particle in the $3^{\text{rd}}$ second?', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.question_options (question_id, option_label, option_text_en, display_order) VALUES
    (v_q, 'A', '$10\text{ m}$', 1), (v_q, 'B', '$12\text{ m}$', 2), (v_q, 'C', '$18\text{ m}$', 3), (v_q, 'D', '$8\text{ m}$', 4);
  INSERT INTO public.answer_keys (question_id, revision_number, correct_option_labels, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, ARRAY['A'], 'Using $s_n = u + \frac{a}{2}(2n - 1) = 0 + \frac{4}{2}(2\cdot 3 - 1) = 10\text{ m}$.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_phy, 'Section A', 1, 4, -1);

  -- Q2 (Physics MCQ)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_phy, 'Electrostatics', 'mcq_single', 'Two point charges $+q$ and $+4q$ are separated by distance $d$. At what distance from $+q$ on the line joining them is the net electric field zero?', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.question_options (question_id, option_label, option_text_en, display_order) VALUES
    (v_q, 'A', '$d/2$', 1), (v_q, 'B', '$d/3$', 2), (v_q, 'C', '$d/4$', 3), (v_q, 'D', '$2d/3$', 4);
  INSERT INTO public.answer_keys (question_id, revision_number, correct_option_labels, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, ARRAY['B'], '$\frac{q}{x^2} = \frac{4q}{(d-x)^2} \implies d - x = 2x \implies x = d/3$.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_phy, 'Section A', 2, 4, -1);

  -- Q3 (Physics Numerical)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_phy, 'Current Electricity', 'numerical', 'Three resistors of $6\,\Omega$, $6\,\Omega$, and $6\,\Omega$ are connected in parallel. Find the equivalent resistance in ohms ($\Omega$).', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.answer_keys (question_id, revision_number, numerical_answer, numerical_tolerance, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, 2, 0, '$\frac{1}{R_{\text{eq}}} = \frac{1}{6} + \frac{1}{6} + \frac{1}{6} = \frac{1}{2} \implies R_{\text{eq}} = 2\,\Omega$.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_phy, 'Section B', 3, 4, -1);

  -- Q4 (Chemistry MCQ)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_chem, 'Atomic Structure', 'mcq_single', 'What is the maximum number of electrons that can have $n = 3$ and $m_s = +\frac{1}{2}$ in an atom?', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.question_options (question_id, option_label, option_text_en, display_order) VALUES
    (v_q, 'A', '$9$', 1), (v_q, 'B', '$18$', 2), (v_q, 'C', '$6$', 3), (v_q, 'D', '$3$', 4);
  INSERT INTO public.answer_keys (question_id, revision_number, correct_option_labels, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, ARRAY['A'], 'For $n=3$, there are $n^2 = 9$ orbitals, each holding one electron with $m_s = +1/2$.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_chem, 'Section A', 4, 4, -1);

  -- Q5 (Chemistry MCQ)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_chem, 'Chemical Bonding', 'mcq_single', 'Which of the following species has a tetrahedral geometry?', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.question_options (question_id, option_label, option_text_en, display_order) VALUES
    (v_q, 'A', '$\text{SF}_4$', 1), (v_q, 'B', '$\text{XeF}_4$', 2), (v_q, 'C', '$\text{NH}_4^+$', 3), (v_q, 'D', '$\text{BrF}_5$', 4);
  INSERT INTO public.answer_keys (question_id, revision_number, correct_option_labels, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, ARRAY['C'], '$\text{NH}_4^+$ has 4 bond pairs and 0 lone pairs ($sp^3$), giving tetrahedral geometry.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_chem, 'Section A', 5, 4, -1);

  -- Q6 (Chemistry Numerical)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_chem, 'Equilibrium', 'numerical', 'Calculate the $\text{pH}$ of a $10^{-3}\text{ M}$ aqueous $\text{HCl}$ solution at $298\text{ K}$.', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.answer_keys (question_id, revision_number, numerical_answer, numerical_tolerance, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, 3, 0, '$\text{pH} = -\log_{10}(10^{-3}) = 3$.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_chem, 'Section B', 6, 4, -1);

  -- Q7 (Mathematics MCQ)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_math, 'Integral Calculus', 'mcq_single', 'Evaluate the definite integral $I = \int_0^1 x^2\,dx$.', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.question_options (question_id, option_label, option_text_en, display_order) VALUES
    (v_q, 'A', '$\frac{1}{3}$', 1), (v_q, 'B', '$\frac{1}{2}$', 2), (v_q, 'C', '$\frac{2}{3}$', 3), (v_q, 'D', '$1$', 4);
  INSERT INTO public.answer_keys (question_id, revision_number, correct_option_labels, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, ARRAY['A'], '$\left[\frac{x^3}{3}\right]_0^1 = \frac{1}{3}$.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_math, 'Section A', 7, 4, -1);

  -- Q8 (Mathematics MCQ)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_math, 'Matrices & Determinants', 'mcq_single', 'If $A = \begin{pmatrix} 2 & 1 \\ 3 & 4 \end{pmatrix}$, find $\det(A)$.', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.question_options (question_id, option_label, option_text_en, display_order) VALUES
    (v_q, 'A', '$11$', 1), (v_q, 'B', '$5$', 2), (v_q, 'C', '$8$', 3), (v_q, 'D', '$-5$', 4);
  INSERT INTO public.answer_keys (question_id, revision_number, correct_option_labels, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, ARRAY['B'], '$\det(A) = (2)(4) - (1)(3) = 8 - 3 = 5$.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_math, 'Section A', 8, 4, -1);

  -- Q9 (Mathematics Numerical)
  INSERT INTO public.questions (subject_id, topic, question_type, statement_en, source_reference, verification_status)
  VALUES (v_math, 'Permutations & Combinations', 'numerical', 'Find the value of $\binom{6}{2}$.', 'JEE CBT Original Practice Set', 'independently_reviewed')
  RETURNING id INTO v_q;
  INSERT INTO public.answer_keys (question_id, revision_number, numerical_answer, numerical_tolerance, explanation_en, source_reference, is_current)
  VALUES (v_q, 1, 15, 0, '$\binom{6}{2} = \frac{6 \times 5}{2} = 15$.', 'JEE CBT Original Practice Set', true);
  INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
  VALUES (v_test_id, v_q, v_math, 'Section B', 9, 4, -1);
END $$;
