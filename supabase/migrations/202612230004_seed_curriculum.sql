-- JEE CBT: Seed Curriculum (Subjects & JEE Main Paper 1 Chapters)

INSERT INTO public.subjects (code, name, display_order) VALUES
  ('PHY', 'Physics', 1),
  ('CHEM', 'Chemistry', 2),
  ('MATH', 'Mathematics', 3)
ON CONFLICT (code) DO NOTHING;

-- Physics Chapters
INSERT INTO public.chapters (subject_id, name, slug, display_order)
SELECT s.id, c.name, c.slug, c.ord
FROM public.subjects s
CROSS JOIN (VALUES
  ('Units and Measurements', 'units-and-measurements', 1),
  ('Kinematics', 'kinematics', 2),
  ('Laws of Motion', 'laws-of-motion', 3),
  ('Work, Energy and Power', 'work-energy-power', 4),
  ('Rotational Motion', 'rotational-motion', 5),
  ('Gravitation', 'gravitation', 6),
  ('Properties of Solids and Liquids', 'properties-of-matter', 7),
  ('Thermodynamics & Kinetic Theory', 'thermodynamics-ktg', 8),
  ('Oscillations and Waves', 'oscillations-waves', 9),
  ('Electrostatics', 'electrostatics', 10),
  ('Current Electricity', 'current-electricity', 11),
  ('Magnetic Effects of Current and Magnetism', 'magnetism', 12),
  ('Electromagnetic Induction and Alternating Currents', 'emi-ac', 13),
  ('Optics', 'optics', 14),
  ('Dual Nature, Atoms and Nuclei', 'modern-physics', 15),
  ('Electronic Devices', 'electronic-devices', 16)
) AS c(name, slug, ord)
WHERE s.code = 'PHY'
ON CONFLICT (subject_id, slug) DO NOTHING;

-- Chemistry Chapters
INSERT INTO public.chapters (subject_id, name, slug, display_order)
SELECT s.id, c.name, c.slug, c.ord
FROM public.subjects s
CROSS JOIN (VALUES
  ('Some Basic Concepts of Chemistry', 'basic-concepts', 1),
  ('Atomic Structure', 'atomic-structure', 2),
  ('Chemical Bonding and Molecular Structure', 'chemical-bonding', 3),
  ('Chemical Thermodynamics', 'chemical-thermodynamics', 4),
  ('Solutions', 'solutions', 5),
  ('Equilibrium', 'equilibrium', 6),
  ('Redox Reactions and Electrochemistry', 'electrochemistry', 7),
  ('Chemical Kinetics', 'chemical-kinetics', 8),
  ('Classification of Elements and Periodicity', 'periodicity', 9),
  ('p-Block, d- and f-Block Elements', 'block-chemistry', 10),
  ('Coordination Compounds', 'coordination-compounds', 11),
  ('Organic Chemistry: Basic Principles', 'goc', 12),
  ('Hydrocarbons', 'hydrocarbons', 13),
  ('Organic Compounds Containing Halogens & Oxygen', 'halogens-oxygen', 14),
  ('Organic Compounds Containing Nitrogen & Biomolecules', 'nitrogen-biomolecules', 15)
) AS c(name, slug, ord)
WHERE s.code = 'CHEM'
ON CONFLICT (subject_id, slug) DO NOTHING;

-- Mathematics Chapters
INSERT INTO public.chapters (subject_id, name, slug, display_order)
SELECT s.id, c.name, c.slug, c.ord
FROM public.subjects s
CROSS JOIN (VALUES
  ('Sets, Relations and Functions', 'sets-relations-functions', 1),
  ('Complex Numbers and Quadratic Equations', 'complex-quadratic', 2),
  ('Matrices and Determinants', 'matrices-determinants', 3),
  ('Permutations and Combinations', 'permutations-combinations', 4),
  ('Binomial Theorem', 'binomial-theorem', 5),
  ('Sequence and Series', 'sequence-series', 6),
  ('Limit, Continuity and Differentiability', 'limits-continuity-differentiability', 7),
  ('Integral Calculus', 'integral-calculus', 8),
  ('Differential Equations', 'differential-equations', 9),
  ('Coordinate Geometry', 'coordinate-geometry', 10),
  ('Three Dimensional Geometry', '3d-geometry', 11),
  ('Vector Algebra', 'vector-algebra', 12),
  ('Statistics and Probability', 'statistics-probability', 13),
  ('Trigonometry', 'trigonometry', 14)
) AS c(name, slug, ord)
WHERE s.code = 'MATH'
ON CONFLICT (subject_id, slug) DO NOTHING;
