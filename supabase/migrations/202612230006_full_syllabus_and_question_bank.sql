-- Easy Learns: Complete JEE Main 2027 Optimized Syllabus (54 Units) + Chapter-wise Question Bank + Subject & Full Mocks

-- 1. Ensure all 20 Physics, 20 Chemistry, and 14 Mathematics JEE Main 2027 Units exist
INSERT INTO public.chapters (subject_id, name, slug, display_order)
SELECT s.id, c.name, c.slug, c.ord
FROM public.subjects s
CROSS JOIN (VALUES
  ('Electromagnetic Waves', 'electromagnetic-waves', 17),
  ('Experimental Skills', 'experimental-skills', 18)
) AS c(name, slug, ord)
WHERE s.code = 'PHY'
ON CONFLICT (subject_id, slug) DO NOTHING;

INSERT INTO public.chapters (subject_id, name, slug, display_order)
SELECT s.id, c.name, c.slug, c.ord
FROM public.subjects s
CROSS JOIN (VALUES
  ('Purification and Characterisation of Organic Compounds', 'purification-organic', 16),
  ('Principles Related to Practical Chemistry', 'practical-chemistry', 17),
  ('Aldehydes, Ketones and Carboxylic Acids', 'aldehydes-ketones', 18)
) AS c(name, slug, ord)
WHERE s.code = 'CHEM'
ON CONFLICT (subject_id, slug) DO NOTHING;

-- 2. Link any existing questions without chapter_id to matching chapters
UPDATE public.questions q
SET chapter_id = c.id
FROM public.chapters c
WHERE q.chapter_id IS NULL
  AND q.subject_id = c.subject_id
  AND lower(c.name) LIKE '%' || lower(split_part(q.topic, ' ', 1)) || '%';

-- 3. Helper function to insert a practice question + options + answer key cleanly
CREATE OR REPLACE FUNCTION pg_temp.seed_mcq(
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

-- 4. Seed Physics Questions across all major JEE Main 2027 Chapters
SELECT pg_temp.seed_mcq('PHY', 'units-and-measurements', 'Dimensional Analysis',
  'The dimensional formula of Planck''s constant $h$ is:',
  '$[ML^2T^{-1}]$', '$[ML^2T^{-2}]$', '$[MLT^{-1}]$', '$[M^2L^2T^{-1}]$', 'A',
  'From $E = h\nu$, $[h] = [E]/[\nu] = [ML^2T^{-2}]/[T^{-1}] = [ML^2T^{-1}]$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'laws-of-motion', 'Friction & Inclined Plane',
  'A block of mass $2\text{ kg}$ rests on a rough horizontal surface ($\mu_s = 0.4$). What minimum horizontal force is needed to just start its motion? ($g = 10\text{ m/s}^2$)',
  '$4\text{ N}$', '$8\text{ N}$', '$10\text{ N}$', '$20\text{ N}$', 'B',
  'Limiting friction $f_{\max} = \mu_s N = 0.4 \times 2 \times 10 = 8\text{ N}$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'work-energy-power', 'Work-Energy Theorem',
  'A body of mass $4\text{ kg}$ moves with velocity $5\text{ m/s}$. What work must be done to bring it to rest?',
  '$-25\text{ J}$', '$-50\text{ J}$', '$50\text{ J}$', '$-100\text{ J}$', 'B',
  '$W = \Delta K = 0 - \frac{1}{2}(4)(5^2) = -50\text{ J}$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'rotational-motion', 'Moment of Inertia',
  'The moment of inertia of a uniform solid sphere of mass $M$ and radius $R$ about its diameter is:',
  '$\frac{2}{5}MR^2$', '$\frac{2}{3}MR^2$', '$\frac{1}{2}MR^2$', '$\frac{7}{5}MR^2$', 'A',
  'Standard result for a solid sphere about any diameter is $I = \frac{2}{5}MR^2$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'gravitation', 'Escape Velocity',
  'If the radius of Earth were to shrink by $1\%$ while its mass remained the same, the acceleration due to gravity on the surface would:',
  'Decrease by $2\%$', 'Increase by $2\%$', 'Increase by $1\%$', 'Remain unchanged', 'B',
  'Since $g = GM/R^2$, $\frac{\Delta g}{g} = -2\frac{\Delta R}{R} = +2\%$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'properties-of-matter', 'Bernoulli & Fluid Mechanics',
  'According to Bernoulli''s theorem, for an ideal incompressible fluid in steady streamline flow, which quantity remains constant along a streamline?',
  '$P + \rho v^2 + \rho g h$', '$P + \frac{1}{2}\rho v^2 + \rho g h$', '$P + \frac{1}{2}\rho v^2 - \rho g h$', '$\frac{1}{2}\rho v^2 + \rho g h$', 'B',
  'Bernoulli''s equation states $P + \frac{1}{2}\rho v^2 + \rho g h = \text{constant}$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'thermodynamics-ktg', 'First Law of Thermodynamics',
  'In an adiabatic expansion of an ideal gas, $50\text{ J}$ of work is done by the gas. The change in internal energy $\Delta U$ is:',
  '$+50\text{ J}$', '$-50\text{ J}$', '$0\text{ J}$', '$+25\text{ J}$', 'B',
  'For adiabatic process $Q = 0$, so $\Delta U = -W = -50\text{ J}$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'oscillations-waves', 'Simple Harmonic Motion',
  'A simple pendulum has time period $T$ on Earth. If taken to a planet where $g'' = g/4$, its new time period becomes:',
  '$T/2$', '$2T$', '$4T$', '$T/4$', 'B',
  '$T = 2\pi\sqrt{L/g} \implies T'' = 2\pi\sqrt{L/(g/4)} = 2T$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'magnetism', 'Lorentz Force',
  'A proton enters a uniform magnetic field $\vec{B}$ perpendicular to its velocity $\vec{v}$. The path of the proton is a:',
  'Parabola', 'Straight line', 'Circle', 'Hyperbola', 'C',
  'Magnetic force $\vec{F} = q(\vec{v}\times\vec{B})$ is always perpendicular to $\vec{v}$, producing uniform circular motion.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'emi-ac', 'AC Circuits & Resonance',
  'At resonance in a series $LCR$ circuit, the phase difference between applied voltage and current is:',
  '$0$', '$\pi/2$', '$\pi$', '$\pi/4$', 'A',
  'At resonance $X_L = X_C$, so impedance $Z = R$ is purely resistive and phase difference is $0$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'optics', 'Lens Maker & Power',
  'Two thin lenses of powers $+5\text{ D}$ and $-2\text{ D}$ are placed in contact. The focal length of the combination is:',
  '$+33.3\text{ cm}$', '$-33.3\text{ cm}$', '$+30\text{ cm}$', '$+14.3\text{ cm}$', 'A',
  '$P = P_1 + P_2 = 5 - 2 = +3\text{ D}$, so $f = 1/3\text{ m} \approx +33.3\text{ cm}$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'modern-physics', 'Photoelectric Effect',
  'The work function of a metal is $2.5\text{ eV}$. If light of photon energy $4.0\text{ eV}$ is incident on it, the maximum kinetic energy of photoelectrons is:',
  '$6.5\text{ eV}$', '$1.5\text{ eV}$', '$2.5\text{ eV}$', '$1.6\text{ eV}$', 'B',
  'By Einstein''s equation, $K_{\max} = h\nu - \phi_0 = 4.0 - 2.5 = 1.5\text{ eV}$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'electronic-devices', 'Logic Gates',
  'Which logic gate gives a LOW (0) output only when all its inputs are HIGH (1)?',
  'OR', 'AND', 'NAND', 'NOR', 'C',
  'A NAND gate outputs $\overline{A \cdot B}$, which is $0$ only when $A = 1$ and $B = 1$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'electromagnetic-waves', 'EM Spectrum',
  'In an electromagnetic wave in vacuum, the ratio of electric field amplitude $E_0$ to magnetic field amplitude $B_0$ equals:',
  '$c$', '$1/c$', '$c^2$', '$\sqrt{c}$', 'A',
  'In vacuum, $E_0 / B_0 = c$ (speed of light).', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('PHY', 'experimental-skills', 'Vernier Callipers',
  'If $10$ Vernier scale divisions coincide with $9$ main scale divisions ($1\text{ MSD} = 1\text{ mm}$), the least count of the Vernier callipers is:',
  '$0.01\text{ mm}$', '$0.1\text{ mm}$', '$0.2\text{ mm}$', '$0.05\text{ mm}$', 'B',
  '$\text{LC} = 1\text{ MSD} - 1\text{ VSD} = 1 - 0.9 = 0.1\text{ mm}$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

-- 5. Seed Chemistry Questions across JEE Main 2027 Chapters
SELECT pg_temp.seed_mcq('CHEM', 'basic-concepts', 'Mole Concept & Molarity',
  'How many moles of $\text{CO}_2$ are produced when $2\text{ moles}$ of $\text{CH}_4$ are completely combusted in excess $\text{O}_2$?',
  '$1$', '$2$', '$4$', '$0.5$', 'B',
  '$\text{CH}_4 + 2\text{O}_2 \to \text{CO}_2 + 2\text{H}_2\text{O}$, so $2\text{ mol CH}_4$ gives $2\text{ mol CO}_2$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'chemical-thermodynamics', 'Enthalpy & Spontaneity',
  'A reaction is spontaneous at all temperatures when:',
  '$\Delta H > 0, \Delta S < 0$', '$\Delta H < 0, \Delta S > 0$', '$\Delta H < 0, \Delta S < 0$', '$\Delta H > 0, \Delta S > 0$', 'B',
  '$\Delta G = \Delta H - T\Delta S$ is always negative when $\Delta H < 0$ and $\Delta S > 0$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'solutions', 'Colligative Properties',
  'What is the van''t Hoff factor $i$ for completely dissociated $\text{K}_2\text{SO}_4$ in dilute aqueous solution?',
  '$1$', '$2$', '$3$', '$4$', 'C',
  '$\text{K}_2\text{SO}_4 \to 2\text{K}^+ + \text{SO}_4^{2-}$, producing $3$ ions per formula unit ($i = 3$).', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'electrochemistry', 'Nernst Equation & Conductance',
  'For the cell reaction $\text{Zn}(s) + \text{Cu}^{2+}(aq) \to \text{Zn}^{2+}(aq) + \text{Cu}(s)$, the number of electrons $n$ transferred is:',
  '$1$', '$2$', '$3$', '$4$', 'B',
  'Zn is oxidized to $\text{Zn}^{2+}$ ($2e^-$) and $\text{Cu}^{2+}$ is reduced to Cu ($2e^-$), so $n = 2$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'chemical-kinetics', 'First Order Kinetics',
  'The half-life of a first-order reaction is $69.3\text{ s}$. Its rate constant $k$ is:',
  '$0.01\text{ s}^{-1}$', '$0.1\text{ s}^{-1}$', '$1.0\text{ s}^{-1}$', '$0.001\text{ s}^{-1}$', 'A',
  '$k = \frac{0.693}{t_{1/2}} = \frac{0.693}{69.3} = 0.01\text{ s}^{-1}$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'periodicity', 'Ionization Enthalpy',
  'Among $\text{B}, \text{C}, \text{N}, \text{O}$, which element has the highest first ionization enthalpy?',
  '$\text{B}$', '$\text{C}$', '$\text{N}$', '$\text{O}$', 'C',
  'Nitrogen has a stable half-filled $2p^3$ configuration, giving it higher $\text{IE}_1$ than Oxygen.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'block-chemistry', 'd-Block Transition Elements',
  'Which of the following ions is colourless in aqueous solution?',
  '$\text{Ti}^{3+}$', '$\text{V}^{3+}$', '$\text{Zn}^{2+}$', '$\text{Cu}^{2+}$', 'C',
  '$\text{Zn}^{2+}$ has a completely filled $3d^{10}$ configuration with zero unpaired electrons.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'coordination-compounds', 'IUPAC & Crystal Field',
  'The coordination number of $\text{Fe}$ in $[\text{Fe}(\text{C}_2\text{O}_4)_3]^{3-}$ is:',
  '$3$', '$4$', '$6$', '$2$', 'C',
  'Oxalate ($\text{C}_2\text{O}_4^{2-}$) is a bidentate ligand; $3$ bidentate ligands give coordination number $6$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'goc', 'Stability of Carbocations',
  'Which carbocation is the most stable?',
  '$\text{CH}_3^+$', '$\text{CH}_3\text{CH}_2^+$', '$(\text{CH}_3)_2\text{CH}^+$', '$(\text{CH}_3)_3\text{C}^+$', 'D',
  'tert-Butyl carbocation $(\text{CH}_3)_3\text{C}^+$ is stabilized by $9$ $\alpha$-hydrogens via hyperconjugation.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'hydrocarbons', 'Alkenes & Ozonolysis',
  'Reductive ozonolysis of ethene ($\text{CH}_2=\text{CH}_2$) yields:',
  'Ethanal', 'Methanal', 'Propanone', 'Ethanoic acid', 'B',
  'Cleavage of $\text{CH}_2=\text{CH}_2$ gives $2$ moles of $\text{HCHO}$ (methanal).', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'halogens-oxygen', 'SN1 vs SN2 Reactivity',
  'Which alkyl halide undergoes $\text{S}_\text{N}2$ reaction fastest with $\text{OH}^-$?',
  '$\text{CH}_3\text{Br}$', '$\text{CH}_3\text{CH}_2\text{Br}$', '$(\text{CH}_3)_2\text{CHBr}$', '$(\text{CH}_3)_3\text{CBr}$', 'A',
  '$\text{S}_\text{N}2$ rate decreases with steric hindrance: $\text{CH}_3\text{Br} > 1^\circ > 2^\circ > 3^\circ$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'nitrogen-biomolecules', 'Basicity of Amines',
  'Which of the following is the strongest base in aqueous solution?',
  '$\text{NH}_3$', '$\text{CH}_3\text{NH}_2$', '$(\text{CH}_3)_2\text{NH}$', '$(\text{CH}_3)_3\text{N}$', 'C',
  'In aqueous solution, secondary amine $(\text{CH}_3)_2\text{NH}$ is the strongest base due to inductive + solvation effects.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('CHEM', 'aldehydes-ketones', 'Aldol & Cannizzaro',
  'Which aldehyde undergoes the Cannizzaro reaction on heating with concentrated $\text{NaOH}$?',
  'Acetaldehyde', 'Propanal', 'Formaldehyde', 'Butanal', 'C',
  'Formaldehyde ($\text{HCHO}$) has no $\alpha$-hydrogen, so it undergoes Cannizzaro disproportionation.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

-- 6. Seed Mathematics Questions across JEE Main 2027 Chapters
SELECT pg_temp.seed_mcq('MATH', 'sets-relations-functions', 'Number of Relations',
  'If set $A$ has $3$ elements and set $B$ has $2$ elements, the total number of relations from $A$ to $B$ is:',
  '$6$', '$32$', '$64$', '$8$', 'C',
  'Number of subsets of $A \times B$ is $2^{3 \times 2} = 2^6 = 64$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'complex-quadratic', 'Modulus & Conjugate',
  'If $z = 3 + 4i$, then $|z|^2$ is equal to:',
  '$7$', '$25$', '$5$', '$12$', 'B',
  '$|z|^2 = 3^2 + 4^2 = 9 + 16 = 25$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'binomial-theorem', 'General Term & Sum',
  'The sum of all binomial coefficients in the expansion of $(1 + x)^8$ is:',
  '$128$', '$256$', '$512$', '$64$', 'B',
  'Putting $x = 1$ gives $2^8 = 256$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'sequence-series', 'Arithmetic & Geometric Mean',
  'The sum of the infinite geometric series $1 + \frac{1}{2} + \frac{1}{4} + \frac{1}{8} + \dots$ is:',
  '$1$', '$2$', '$4$', '$\infty$', 'B',
  '$S_\infty = \frac{a}{1 - r} = \frac{1}{1 - 1/2} = 2$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'limits-continuity-differentiability', 'Standard Limits',
  'The value of $\lim_{x \to 0} \frac{\sin 5x}{x}$ is:',
  '$0$', '$1$', '$5$', '$1/5$', 'C',
  '$\lim_{x \to 0} \frac{\sin 5x}{5x} \cdot 5 = 1 \cdot 5 = 5$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'differential-equations', 'Order and Degree',
  'The order and degree of the differential equation $\left(\frac{d^2y}{dx^2}\right)^3 + \left(\frac{dy}{dx}\right)^4 + y = 0$ are respectively:',
  '$2, 3$', '$3, 2$', '$2, 4$', '$1, 4$', 'A',
  'Highest derivative is $d^2y/dx^2$ (order $2$) raised to power $3$ (degree $3$).', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'coordinate-geometry', 'Circle & Tangents',
  'The radius of the circle $x^2 + y^2 - 6x + 8y - 11 = 0$ is:',
  '$6$', '$5$', '$4$', '$36$', 'A',
  '$r = \sqrt{g^2 + f^2 - c} = \sqrt{9 + 16 - (-11)} = \sqrt{36} = 6$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', '3d-geometry', 'Direction Cosines (Lines Only)',
  'If a line makes angles $90^\circ, 135^\circ, 45^\circ$ with the positive $x, y, z$ axes respectively, its direction cosines are:',
  '$0, -\frac{1}{\sqrt{2}}, \frac{1}{\sqrt{2}}$', '$1, -\frac{1}{\sqrt{2}}, \frac{1}{\sqrt{2}}$', '$0, \frac{1}{\sqrt{2}}, \frac{1}{\sqrt{2}}$', '$0, -\frac{1}{2}, \frac{1}{2}$', 'A',
  '$(\cos 90^\circ, \cos 135^\circ, \cos 45^\circ) = (0, -1/\sqrt{2}, 1/\sqrt{2})$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'vector-algebra', 'Dot Product',
  'If $\vec{a} = \hat{i} + 2\hat{j} - 3\hat{k}$ and $\vec{b} = 3\hat{i} - \hat{j} + \lambda\hat{k}$ are perpendicular, then $\lambda$ equals:',
  '$1$', '$1/3$', '$-1/3$', '$3$', 'B',
  '$\vec{a}\cdot\vec{b} = 3 - 2 - 3\lambda = 0 \implies \lambda = 1/3$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'statistics-probability', 'Conditional Probability',
  'A fair die is rolled once. What is the probability of getting an even number given that the outcome is greater than $2$?',
  '$1/2$', '$1/3$', '$2/3$', '$1/4$', 'A',
  'Sample space $>2$ is $\{3,4,5,6\}$; even outcomes are $\{4,6\}$, so $P = 2/4 = 1/2$.', 2025, 'Easy Learns • JEE Main Syllabus Practice');

SELECT pg_temp.seed_mcq('MATH', 'trigonometry', 'Trigonometric Identities',
  'The value of $\sin^2 15^\circ + \cos^2 15^\circ$ is:',
  '$0$', '$1/2$', '$1$', '$\sqrt{3}/2$', 'C',
  'By the fundamental identity, $\sin^2\theta + \cos^2\theta = 1$ for all $\theta$.', 2024, 'Easy Learns • JEE Main Syllabus Practice');

-- 7. Create Subject-wise Mock Tests & Full Practice Mock Test
DO $$
DECLARE
  v_phy uuid;
  v_chem uuid;
  v_math uuid;
  v_t_phy uuid;
  v_t_chem uuid;
  v_t_math uuid;
  v_t_full uuid;
  v_rec RECORD;
  v_ord integer;
BEGIN
  SELECT id INTO v_phy FROM public.subjects WHERE code = 'PHY';
  SELECT id INTO v_chem FROM public.subjects WHERE code = 'CHEM';
  SELECT id INTO v_math FROM public.subjects WHERE code = 'MATH';

  -- Physics Subject Test
  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Physics Full Syllabus Drill (15 Qs)', 'physics-full-syllabus-drill-1', 'subject_practice', 2026, 'Subject Test', 35, 60, 15, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_t_phy;
  IF v_t_phy IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_phy AND is_archived = false LIMIT 15 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_t_phy, v_rec.id, v_rec.subject_id, CASE WHEN v_rec.question_type = 'numerical' THEN 'Section B' ELSE 'Section A' END, v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_t_phy;
  END IF;

  -- Chemistry Subject Test
  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Chemistry Full Syllabus Drill (15 Qs)', 'chemistry-full-syllabus-drill-1', 'subject_practice', 2026, 'Subject Test', 30, 60, 15, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_t_chem;
  IF v_t_chem IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_chem AND is_archived = false LIMIT 15 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_t_chem, v_rec.id, v_rec.subject_id, CASE WHEN v_rec.question_type = 'numerical' THEN 'Section B' ELSE 'Section A' END, v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_t_chem;
  END IF;

  -- Mathematics Subject Test
  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Mathematics Full Syllabus Drill (14 Qs)', 'mathematics-full-syllabus-drill-1', 'subject_practice', 2026, 'Subject Test', 40, 56, 14, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_t_math;
  IF v_t_math IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_math AND is_archived = false LIMIT 15 LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_t_math, v_rec.id, v_rec.subject_id, CASE WHEN v_rec.question_type = 'numerical' THEN 'Section B' ELSE 'Section A' END, v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_t_math;
  END IF;

  -- Combined JEE Main Paper 1 Practice Mock (30 Qs: 10 PHY + 10 CHEM + 10 MATH)
  INSERT INTO public.tests (title, slug, category, exam_year, session, duration_minutes, total_marks, total_questions, is_published)
  VALUES ('Easy Learns JEE Main 2027 Practice Mock — Set 1 (30 Qs)', 'easy-learns-mock-set-1', 'full_mock', 2027, 'Full Mock', 75, 120, 30, true)
  ON CONFLICT (slug) DO NOTHING RETURNING id INTO v_t_full;
  IF v_t_full IS NOT NULL THEN
    v_ord := 1;
    FOR v_rec IN (
      (SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_phy AND is_archived = false LIMIT 10)
      UNION ALL
      (SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_chem AND is_archived = false LIMIT 10)
      UNION ALL
      (SELECT id, subject_id, question_type FROM public.questions WHERE subject_id = v_math AND is_archived = false LIMIT 10)
    ) LOOP
      INSERT INTO public.test_questions (test_id, question_id, subject_id, section_name, question_order, marks_positive, marks_negative)
      VALUES (v_t_full, v_rec.id, v_rec.subject_id, CASE WHEN v_rec.question_type = 'numerical' THEN 'Section B' ELSE 'Section A' END, v_ord, 4, -1);
      v_ord := v_ord + 1;
    END LOOP;
    UPDATE public.tests SET total_questions = v_ord - 1, total_marks = (v_ord - 1) * 4 WHERE id = v_t_full;
  END IF;
END $$;
