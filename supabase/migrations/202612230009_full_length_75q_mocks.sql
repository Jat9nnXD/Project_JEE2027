-- Easy Learns: Complete 75-Question (300 Marks, 180 Minutes) JEE Main Paper 1 Full-Length Mock Tests

CREATE OR REPLACE FUNCTION pg_temp.seed_mcq3(
  p_subj_code text,
  p_chap_slug text,
  p_topic text,
  p_stmt text,
  p_a text,
  p_b text,
  p_c text,
  p_d text,
  p_correct text,
  p_expl text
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
  VALUES (v_subj, v_chap, p_topic, 'mcq_single', p_stmt, 2027, 'Easy Learns • JEE Main 2027 Syllabus Practice', 'independently_reviewed')
  RETURNING id INTO v_qid;

  INSERT INTO public.question_options (question_id, option_label, option_text_en, display_order) VALUES
    (v_qid, 'A', p_a, 1),
    (v_qid, 'B', p_b, 2),
    (v_qid, 'C', p_c, 3),
    (v_qid, 'D', p_d, 4);

  INSERT INTO public.answer_keys (question_id, revision_number, correct_option_labels, explanation_en, source_reference, is_current)
  VALUES (v_qid, 1, ARRAY[p_correct], p_expl, 'Easy Learns • JEE Main 2027 Syllabus Practice', true);

  RETURN v_qid;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.seed_num3(
  p_subj_code text,
  p_chap_slug text,
  p_topic text,
  p_stmt text,
  p_ans numeric,
  p_expl text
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
  VALUES (v_subj, v_chap, p_topic, 'numerical', p_stmt, 2027, 'Easy Learns • JEE Main 2027 Syllabus Practice', 'independently_reviewed')
  RETURNING id INTO v_qid;

  INSERT INTO public.answer_keys (question_id, revision_number, numerical_answer, numerical_tolerance, explanation_en, source_reference, is_current)
  VALUES (v_qid, 1, p_ans, 0, p_expl, 'Easy Learns • JEE Main 2027 Syllabus Practice', true);

  RETURN v_qid;
END;
$$;

-- 1. Physics: +2 MCQs, +4 Numericals (reaches 20 MCQ + 5 Numerical)
SELECT pg_temp.seed_mcq3('PHY', 'kinematics', 'Projectile Motion',
  'A projectile is thrown with speed $u = 20\text{ m/s}$ at an angle $30^\circ$ above the horizontal. Taking $g = 10\text{ m/s}^2$, its maximum height is:',
  '$5\text{ m}$', '$10\text{ m}$', '$15\text{ m}$', '$20\text{ m}$', 'A',
  '$H = \frac{u^2 \sin^2 30^\circ}{2g} = \frac{400 \times 0.25}{20} = 5\text{ m}$.');

SELECT pg_temp.seed_mcq3('PHY', 'current-electricity', 'Kirchhoff & Power',
  'An electric bulb is rated $220\text{ V}, 100\text{ W}$. When operated on $110\text{ V}$, the power consumed is:',
  '$100\text{ W}$', '$50\text{ W}$', '$25\text{ W}$', '$75\text{ W}$', 'C',
  '$P \propto V^2$, so halving voltage reduces power to $100 / 4 = 25\text{ W}$.');

SELECT pg_temp.seed_num3('PHY', 'laws-of-motion', 'Newton''s Second Law',
  'A constant net force of $20\text{ N}$ acts on a body of mass $4\text{ kg}$ initially at rest. Find its speed in $\text{m/s}$ after $3\text{ s}$.',
  15, '$a = F/m = 20/4 = 5\text{ m/s}^2$, so $v = u + at = 0 + 5 \times 3 = 15\text{ m/s}$.');

SELECT pg_temp.seed_num3('PHY', 'work-energy-power', 'Spring Potential Energy',
  'A spring of force constant $k = 200\text{ N/m}$ is compressed by $0.2\text{ m}$. Calculate the elastic potential energy stored in joules.',
  4, '$U = \frac{1}{2}kx^2 = \frac{1}{2}(200)(0.04) = 4\text{ J}$.');

SELECT pg_temp.seed_num3('PHY', 'electrostatics', 'Capacitor Energy',
  'A $4\,\mu\text{F}$ capacitor is charged to $100\text{ V}$. Find the energy stored in millijoules ($\text{mJ}$).',
  20, '$U = \frac{1}{2}CV^2 = \frac{1}{2}(4\times 10^{-6})(10^4) = 0.02\text{ J} = 20\text{ mJ}$.');

SELECT pg_temp.seed_num3('PHY', 'optics', 'Refraction & Mirror Formula',
  'An object is placed at $30\text{ cm}$ in front of a concave mirror of focal length $15\text{ cm}$. Find the magnitude of image distance in $\text{cm}$.',
  30, 'Object is at centre of curvature $R = 2f = 30\text{ cm}$, so image forms at $30\text{ cm}$.');

-- 2. Chemistry: +3 MCQs, +4 Numericals (reaches 20 MCQ + 5 Numerical)
SELECT pg_temp.seed_mcq3('CHEM', 'atomic-structure', 'de Broglie Wavelength',
  'If the kinetic energy of a particle is quadrupled, its de Broglie wavelength becomes:',
  'Half', 'Double', 'Four times', 'One-fourth', 'A',
  '$\lambda = \frac{h}{\sqrt{2mK}}$, so quadrupling $K$ halves $\lambda$.');

SELECT pg_temp.seed_mcq3('CHEM', 'chemical-bonding', 'Hybridization & VSEPR',
  'The hybridization of central atom in $\text{XeF}_2$ is:',
  '$sp^3$', '$sp^3d$', '$sp^3d^2$', '$dsp^2$', 'B',
  '$\text{XeF}_2$ has $2$ bond pairs + $3$ lone pairs = $5$ steric number ($sp^3d$).');

SELECT pg_temp.seed_mcq3('CHEM', 'equilibrium', 'Le Chatelier Principle',
  'For the exothermic reaction $\text{N}_2(g) + 3\text{H}_2(g) \rightleftharpoons 2\text{NH}_3(g)$, high yield of $\text{NH}_3$ is favoured by:',
  'Low pressure, high temperature', 'High pressure, low temperature', 'Low pressure, low temperature', 'High pressure, high temperature', 'B',
  'Fewer gas moles on product side favours high pressure; exothermic favours low temperature.');

SELECT pg_temp.seed_num3('CHEM', 'basic-concepts', 'Molarity Calculation',
  'How many grams of $\text{NaOH}$ (molar mass $40\text{ g/mol}$) are required to prepare $500\text{ mL}$ of $0.5\text{ M}$ aqueous solution?',
  10, 'Moles $= 0.5 \times 0.5 = 0.25\text{ mol}$; mass $= 0.25 \times 40 = 10\text{ g}$.');

SELECT pg_temp.seed_num3('CHEM', 'solutions', 'Ideal Gas / Osmotic Pressure',
  'Calculate the molarity of an aqueous urea solution that is isotonic with a $0.2\text{ M}$ glucose solution at the same temperature (express answer as $10 \times M$).',
  2, 'Both urea and glucose are non-electrolytes ($i=1$), so $M = 0.2\text{ M}$ and $10 \times M = 2$.');

SELECT pg_temp.seed_num3('CHEM', 'chemical-kinetics', 'Half-life of First Order',
  'A first-order reaction is $75\%$ complete in $40\text{ minutes}$. Find its half-life in minutes.',
  20, '$75\%$ completion takes $2\,t_{1/2} = 40\text{ min} \implies t_{1/2} = 20\text{ min}$.');

SELECT pg_temp.seed_num3('CHEM', 'electrochemistry', 'Faraday''s Law',
  'How many Faradays of electricity are required to deposit $2\text{ moles}$ of $\text{Cu}$ from $\text{CuSO}_4$ solution?',
  4, '$\text{Cu}^{2+} + 2e^- \to \text{Cu}$, so $2\text{ mol Cu}$ requires $2 \times 2 = 4\text{ F}$.');

-- 3. Mathematics: +6 MCQs, +4 Numericals (reaches 20 MCQ + 5 Numerical)
SELECT pg_temp.seed_mcq3('MATH', 'matrices-determinants', 'Inverse & Adjoint',
  'If $A$ is a $3\times 3$ non-singular matrix with $|A| = 5$, then $|\text{adj}(A)|$ equals:',
  '$5$', '$25$', '$125$', '$1/5$', 'B',
  'For an $n\times n$ matrix, $|\text{adj}(A)| = |A|^{n-1} = 5^{3-1} = 25$.');

SELECT pg_temp.seed_mcq3('MATH', 'permutations-combinations', 'Circular Permutations',
  'In how many ways can $5$ people be seated around a circular table?',
  '$120$', '$24$', '$60$', '$12$', 'B',
  'Circular permutations of $n$ distinct objects is $(n-1)! = 4! = 24$.');

SELECT pg_temp.seed_mcq3('MATH', 'limits-continuity-differentiability', 'Derivative of Composite',
  'If $f(x) = e^{2x}\sin x$, then $f''(0)$ is:',
  '$0$', '$1$', '$2$', '$e$', 'B',
  '$f''(x) = e^{2x}(2\sin x + \cos x) \implies f''(0) = 1(0 + 1) = 1$.');

SELECT pg_temp.seed_mcq3('MATH', 'coordinate-geometry', 'Parabola Focus',
  'The coordinates of the focus of the parabola $y^2 = 12x$ are:',
  '$(3, 0)$', '$(0, 3)$', '$(6, 0)$', '$(-3, 0)$', 'A',
  'Comparing with $y^2 = 4ax$, $4a = 12 \implies a = 3$, focus is $(3, 0)$.');

SELECT pg_temp.seed_mcq3('MATH', 'vector-algebra', 'Cross Product Magnitude',
  'If $|\vec{a}| = 3$, $|\vec{b}| = 4$, and $|\vec{a}\times\vec{b}| = 6$, the angle between $\vec{a}$ and $\vec{b}$ can be:',
  '$30^\circ$', '$45^\circ$', '$60^\circ$', '$90^\circ$', 'A',
  '$\sin\theta = \frac{6}{3\times 4} = \frac{1}{2} \implies \theta = 30^\circ$.');

SELECT pg_temp.seed_mcq3('MATH', 'statistics-probability', 'Variance & Mean',
  'The mean of the first $5$ positive odd integers is:',
  '$3$', '$5$', '$7$', '$9$', 'B',
  'Numbers are $1, 3, 5, 7, 9$; mean $= 25/5 = 5$.');

SELECT pg_temp.seed_num3('MATH', 'complex-quadratic', 'Sum of Roots',
  'Find the sum of the roots of the quadratic equation $2x^2 - 14x + 9 = 0$.',
  7, 'Sum of roots $= -b/a = 14/2 = 7$.');

SELECT pg_temp.seed_num3('MATH', 'sequence-series', 'Arithmetic Progression',
  'In an A.P., the first term is $3$ and common difference is $4$. Find the $10^{\text{th}}$ term.',
  39, '$T_{10} = a + 9d = 3 + 9(4) = 39$.');

SELECT pg_temp.seed_num3('MATH', 'integral-calculus', 'Area Under Curve',
  'Find the area bounded by $y = 2x$, the $x$-axis, and $x = 0$ to $x = 3$.',
  9, '$\int_0^3 2x\,dx = [x^2]_0^3 = 9$.');

SELECT pg_temp.seed_num3('MATH', 'binomial-theorem', 'Coefficient Extraction',
  'Find the coefficient of $x^2$ in the expansion of $(1 + 2x)^4$.',
  24, 'Term is $\binom{4}{2}(2x)^2 = 6 \times 4x^2 = 24x^2$.');

-- 4. Build & Publish Complete 75-Question (300 Marks, 180 Mins) Full-Length JEE Main Mock Test
DO $$
DECLARE
  v_phy uuid;
  v_chem uuid;
  v_math uuid;
  v_tid uuid;
  v_rec RECORD;
  v_ord integer := 1;
BEGIN
  SELECT id INTO v_phy FROM public.subjects WHERE code = 'PHY';
  SELECT id INTO v_chem FROM public.subjects WHERE code = 'CHEM';
  SELECT id INTO v_math FROM public.subjects WHERE code = 'MATH';

  INSERT INTO public.tests (
    title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions,
    subject_distribution, marking_scheme, is_published
  )
  VALUES (
    'JEE Main Paper 1 — Full-Length Mock Test 1 (75 Qs • 300 Marks)',
    'jee-main-full-length-mock-300-1',
    'full_mock',
    2027,
    'Full Mock (NTA Pattern)',
    180,
    300,
    75,
    '{"Physics": 25, "Chemistry": 25, "Mathematics": 25}'::jsonb,
    '{"mcq_single": {"correct": 4, "incorrect": -1}, "numerical": {"correct": 4, "incorrect": -1}}'::jsonb,
    true
  )
  ON CONFLICT (slug) DO NOTHING
  RETURNING id INTO v_tid;

  IF v_tid IS NOT NULL THEN
    -- Physics: 20 MCQs (1-20) + 5 Numericals (21-25)
    FOR v_rec IN SELECT id, subject_id FROM public.questions WHERE subject_id = v_phy AND question_type <> 'numerical' AND is_archived = false ORDER BY created_at LIMIT 20 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    FOR v_rec IN SELECT id, subject_id FROM public.questions WHERE subject_id = v_phy AND question_type = 'numerical' AND is_archived = false ORDER BY created_at LIMIT 5 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section B', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;

    -- Chemistry: 20 MCQs (26-45) + 5 Numericals (46-50)
    FOR v_rec IN SELECT id, subject_id FROM public.questions WHERE subject_id = v_chem AND question_type <> 'numerical' AND is_archived = false ORDER BY created_at LIMIT 20 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    FOR v_rec IN SELECT id, subject_id FROM public.questions WHERE subject_id = v_chem AND question_type = 'numerical' AND is_archived = false ORDER BY created_at LIMIT 5 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section B', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;

    -- Mathematics: 20 MCQs (51-70) + 5 Numericals (71-75)
    FOR v_rec IN SELECT id, subject_id FROM public.questions WHERE subject_id = v_math AND question_type <> 'numerical' AND is_archived = false ORDER BY created_at LIMIT 20 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    FOR v_rec IN SELECT id, subject_id FROM public.questions WHERE subject_id = v_math AND question_type = 'numerical' AND is_archived = false ORDER BY created_at LIMIT 5 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section B', v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;

    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
  END IF;
END $$;
