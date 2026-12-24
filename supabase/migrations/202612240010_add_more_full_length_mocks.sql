-- Easy Learns: Add 12 More Full-Length 300-Mark 180-Minute JEE Main Paper 1 Mock Tests (Mock Test 2 through Mock Test 13)

DO $$
DECLARE
  v_phy uuid;
  v_chem uuid;
  v_math uuid;
  v_tid uuid;
  v_rec RECORD;
  v_ord integer;
  v_slug text;
  v_title text;
  i integer;
BEGIN
  SELECT id INTO v_phy FROM public.subjects WHERE code = 'PHY';
  SELECT id INTO v_chem FROM public.subjects WHERE code = 'CHEM';
  SELECT id INTO v_math FROM public.subjects WHERE code = 'MATH';

  FOR i IN 2..13 LOOP
    v_slug := 'jee-main-full-length-mock-300-' || i;
    v_title := 'JEE Main Paper 1 — Full-Length Mock Test ' || i || ' (75 Qs • 300 Marks)';

    INSERT INTO public.tests (
      title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions,
      subject_distribution, marking_scheme, is_published
    )
    VALUES (
      v_title,
      v_slug,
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
      v_ord := 1;

      -- Physics: 20 Section A MCQs + 5 Section B Numericals (shuffled per paper)
      FOR v_rec IN
        SELECT id, subject_id FROM public.questions
        WHERE subject_id = v_phy AND question_type <> 'numerical' AND is_archived = false
        ORDER BY random() LIMIT 20
      LOOP
        INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
        VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
        v_ord := v_ord + 1;
      END LOOP;

      FOR v_rec IN
        SELECT id, subject_id FROM public.questions
        WHERE subject_id = v_phy AND question_type = 'numerical' AND is_archived = false
        ORDER BY random() LIMIT 5
      LOOP
        INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
        VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section B', v_ord, 4, -1);
        v_ord := v_ord + 1;
      END LOOP;

      -- Chemistry: 20 Section A MCQs + 5 Section B Numericals
      FOR v_rec IN
        SELECT id, subject_id FROM public.questions
        WHERE subject_id = v_chem AND question_type <> 'numerical' AND is_archived = false
        ORDER BY random() LIMIT 20
      LOOP
        INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
        VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
        v_ord := v_ord + 1;
      END LOOP;

      FOR v_rec IN
        SELECT id, subject_id FROM public.questions
        WHERE subject_id = v_chem AND question_type = 'numerical' AND is_archived = false
        ORDER BY random() LIMIT 5
      LOOP
        INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
        VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section B', v_ord, 4, -1);
        v_ord := v_ord + 1;
      END LOOP;

      -- Mathematics: 20 Section A MCQs + 5 Section B Numericals
      FOR v_rec IN
        SELECT id, subject_id FROM public.questions
        WHERE subject_id = v_math AND question_type <> 'numerical' AND is_archived = false
        ORDER BY random() LIMIT 20
      LOOP
        INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
        VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section A', v_ord, 4, -1);
        v_ord := v_ord + 1;
      END LOOP;

      FOR v_rec IN
        SELECT id, subject_id FROM public.questions
        WHERE subject_id = v_math AND question_type = 'numerical' AND is_archived = false
        ORDER BY random() LIMIT 5
      LOOP
        INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
        VALUES (v_tid, v_rec.id, v_rec.subject_id, 'Section B', v_ord, 4, -1);
        v_ord := v_ord + 1;
      END LOOP;

      UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_tid;
    END IF;
  END LOOP;
END $$;
