import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Target,
  BookMarked,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { supabase } from '../lib/supabase';
import {
  HoldToConfirmButton,
  ParticleBurst,
  StepProgress,
} from '../components/motion';
import type { StepItem } from '../components/motion';

interface PlannerTask {
  id: string;
  title: string;
  subject: 'Physics' | 'Chemistry' | 'Mathematics' | 'General';
  dueDate: string;
  kind: 'daily' | 'revision';
  completed: boolean;
}

interface SubjectGoals {
  Physics: number;
  Chemistry: number;
  Mathematics: number;
}

interface PlannerStorage {
  tasks: PlannerTask[];
  goals: SubjectGoals;
}

interface UpcomingTestRow {
  id: string;
  title: string;
  category: string;
  duration_minutes: number;
  total_marks: number;
  total_questions: number;
}

const DEFAULT_GOALS: SubjectGoals = {
  Physics: 30,
  Chemistry: 30,
  Mathematics: 30,
};

function readPlannerStorage(storageKey: string | null): PlannerStorage {
  if (!storageKey) return { tasks: [], goals: DEFAULT_GOALS };
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { tasks: [], goals: DEFAULT_GOALS };
    const parsed = JSON.parse(raw) as Partial<PlannerStorage>;
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      goals: parsed.goals
        ? {
            Physics: Number(parsed.goals.Physics) || 30,
            Chemistry: Number(parsed.goals.Chemistry) || 30,
            Mathematics: Number(parsed.goals.Mathematics) || 30,
          }
        : DEFAULT_GOALS,
    };
  } catch {
    return { tasks: [], goals: DEFAULT_GOALS };
  }
}

export const StudyPlannerPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const storageKey = user ? `easy_learns_planner_${user.id}` : null;

  const [tasks, setTasks] = useState<PlannerTask[]>(() => readPlannerStorage(storageKey).tasks);
  const [goals, setGoals] = useState<SubjectGoals>(() => readPlannerStorage(storageKey).goals);
  const [upcomingTests, setUpcomingTests] = useState<UpcomingTestRow[]>([]);
  const [loadingTests, setLoadingTests] = useState(() => Boolean(supabase));

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<PlannerTask['subject']>('Physics');
  const [kind, setKind] = useState<PlannerTask['kind']>('daily');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const persist = (nextTasks: PlannerTask[], nextGoals: SubjectGoals) => {
    if (!storageKey) return;
    try {
      const payload: PlannerStorage = { tasks: nextTasks, goals: nextGoals };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    const loadTests = async () => {
      const client = supabase;
      if (!client) return;
      const { data } = await client
        .from('tests')
        .select('id, title, category, duration_minutes, total_marks, total_questions')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(4);
      setUpcomingTests((data as UpcomingTestRow[] | null) ?? []);
      setLoadingTests(false);
    };
    loadTests();
  }, []);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      showToast('Enter a study task or revision topic.', 'warning');
      return;
    }
    const newTask: PlannerTask = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed,
      subject,
      dueDate,
      kind,
      completed: false,
    };
    const nextTasks = [newTask, ...tasks];
    setTasks(nextTasks);
    persist(nextTasks, goals);
    setTitle('');
    showToast('Added to study planner.', 'success');
  };

  const toggleTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    const completing = target ? !target.completed : false;
    const nextTasks = tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t));
    setTasks(nextTasks);
    persist(nextTasks, goals);
    if (completing) {
      setCelebratingId(id);
      window.setTimeout(() => {
        setCelebratingId((curr) => (curr === id ? null : curr));
      }, 420);
    }
  };

  const deleteTask = (id: string) => {
    setRemovingId(id);
    window.setTimeout(() => {
      setTasks((prev) => {
        const nextTasks = prev.filter((t) => t.id !== id);
        persist(nextTasks, goals);
        return nextTasks;
      });
      setRemovingId((curr) => (curr === id ? null : curr));
    }, 200);
  };

  const updateGoal = (sub: keyof SubjectGoals, value: number) => {
    const clamped = Math.max(0, Math.min(200, Number.isFinite(value) ? value : 0));
    const nextGoals = { ...goals, [sub]: clamped };
    setGoals(nextGoals);
    persist(tasks, nextGoals);
  };

  const dailyTasks = useMemo(() => tasks.filter((t) => t.kind === 'daily'), [tasks]);
  const revisionTasks = useMemo(() => tasks.filter((t) => t.kind === 'revision'), [tasks]);
  const completedCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const milestoneSteps: StepItem[] = [
    { id: 'plan', title: 'Plan targets', subtitle: `${tasks.length} added` },
    { id: 'momentum', title: 'Halfway mark', subtitle: '50%+ done' },
    { id: 'complete', title: 'All caught up', subtitle: '100% done' },
  ];
  const milestoneDone =
    tasks.length === 0 ? 0 : progressPct >= 100 ? 3 : progressPct >= 50 ? 2 : 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Study Planner</h1>
          <p style={{ margin: 0, fontSize: '0.92rem' }}>
            Organize daily JEE Main targets, subject question goals, and chapter revisions.
          </p>
        </div>
        <Link to="/tests" className="btn btn-primary">
          <Clock size={16} />
          <span>Take Mock Test</span>
        </Link>
      </div>

      {/* Study Progress Overview */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
            marginBottom: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <CalendarCheck size={18} style={{ color: 'var(--accent-primary)' }} />
            <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>Study Progress Overview</h2>
          </div>
          <span className="badge badge-info">
            {completedCount} / {tasks.length} tasks completed ({progressPct}%)
          </span>
        </div>
        <div
          style={{
            height: 10,
            borderRadius: 999,
            backgroundColor: 'var(--bg-muted)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: '100%',
              backgroundColor: 'var(--accent-primary)',
              transformOrigin: 'left center',
              transform: `scaleX(${Math.max(0, Math.min(1, progressPct / 100))}) translateZ(0)`,
              transition: 'transform var(--dur-normal) var(--ease-snappy)',
              willChange: 'transform',
            }}
          />
        </div>
        <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: '1px solid var(--border-subtle)' }}>
          <StepProgress steps={milestoneSteps} completedCount={milestoneDone} orientation="horizontal" />
        </div>
      </div>

      {/* Subject-wise Daily Question Goals */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
          <Target size={18} style={{ color: 'var(--accent-primary)' }} />
          <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>Subject-wise Daily Question Goals</h2>
        </div>
        <div className="grid-3">
          {(['Physics', 'Chemistry', 'Mathematics'] as const).map((sub) => {
            const subTasks = tasks.filter((t) => t.subject === sub);
            const subDone = subTasks.filter((t) => t.completed).length;
            return (
              <div
                key={sub}
                style={{
                  padding: '0.9rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-muted)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <strong style={{ fontSize: '0.94rem' }}>{sub}</strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {subDone}/{subTasks.length} tasks
                  </span>
                </div>
                <label className="form-label" htmlFor={`goal-${sub}`} style={{ fontSize: '0.78rem', display: 'block', marginBottom: '0.35rem' }}>
                  Target questions / day
                </label>
                <input
                  id={`goal-${sub}`}
                  type="number"
                  min={0}
                  max={200}
                  className="form-input"
                  value={goals[sub]}
                  onChange={(e) => updateGoal(sub, Number(e.target.value))}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Add New Target Form */}
      <div className="card">
        <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.9rem' }}>
          Add Daily Target or Revision Item
        </h2>
        <form
          onSubmit={handleAddTask}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '0.75rem',
            alignItems: 'end',
          }}
        >
          <div style={{ gridColumn: 'span 2 / auto' }}>
            <label className="form-label" htmlFor="planner-title" style={{ display: 'block', marginBottom: '0.35rem' }}>
              Task or Chapter Topic
            </label>
            <input
              id="planner-title"
              className="form-input"
              placeholder="e.g. Solve 25 Electrostatics PYQs"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label" htmlFor="planner-subject" style={{ display: 'block', marginBottom: '0.35rem' }}>
              Subject
            </label>
            <select
              id="planner-subject"
              className="form-select"
              value={subject}
              onChange={(e) => setSubject(e.target.value as PlannerTask['subject'])}
            >
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Mathematics">Mathematics</option>
              <option value="General">General</option>
            </select>
          </div>
          <div>
            <label className="form-label" htmlFor="planner-kind" style={{ display: 'block', marginBottom: '0.35rem' }}>
              Category
            </label>
            <select
              id="planner-kind"
              className="form-select"
              value={kind}
              onChange={(e) => setKind(e.target.value as PlannerTask['kind'])}
            >
              <option value="daily">Daily Target</option>
              <option value="revision">Revision Schedule</option>
            </select>
          </div>
          <div>
            <label className="form-label" htmlFor="planner-date" style={{ display: 'block', marginBottom: '0.35rem' }}>
              Target Date
            </label>
            <input
              id="planner-date"
              type="date"
              className="form-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            <Plus size={16} />
            <span>Add Task</span>
          </button>
        </form>
      </div>

      <div className="grid-2">
        {/* Daily Targets */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>Daily Study Targets</h2>
            <span className="badge badge-neutral">{dailyTasks.length}</span>
          </div>
          {dailyTasks.length === 0 ? (
            <div className="modern-empty-card empty-state-rise">
              <span className="modern-empty-icon" aria-hidden="true">
                <CalendarCheck size={18} />
              </span>
              <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                You&apos;re all caught up
              </strong>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                No daily targets yet. Add your first study target above.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {dailyTasks.map((task) => (
                <div
                  key={task.id}
                  className={removingId === task.id ? 'item-collapsing' : ''}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: task.completed ? 'var(--bg-muted)' : 'var(--bg-surface)',
                    transition: 'background-color 180ms var(--ease-standard), border-color 180ms var(--ease-standard)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      background: 'none',
                      border: 0,
                      padding: 0,
                      color: 'inherit',
                      cursor: 'pointer',
                      textAlign: 'left',
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <span className="particle-anchor">
                      {task.completed ? (
                        <CheckCircle2 size={18} style={{ color: 'var(--status-success)', flexShrink: 0 }} />
                      ) : (
                        <Circle size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      )}
                      <ParticleBurst active={celebratingId === task.id} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 500,
                          fontSize: '0.9rem',
                          textDecoration: task.completed ? 'line-through' : 'none',
                          color: task.completed ? 'var(--text-muted)' : 'var(--text-primary)',
                        }}
                      >
                        {task.title}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {task.subject} &middot; {task.dueDate}
                      </div>
                    </div>
                  </button>
                  <HoldToConfirmButton
                    durationMs={800}
                    holdingLabel="Hold"
                    ariaLabel="Hold to delete task"
                    title="Hold to delete task"
                    onConfirm={() => deleteTask(task.id)}
                  >
                    <Trash2 size={15} />
                  </HoldToConfirmButton>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Revision Schedule */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <BookMarked size={17} style={{ color: 'var(--accent-primary)' }} />
              <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>Revision Schedule</h2>
            </div>
            <span className="badge badge-neutral">{revisionTasks.length}</span>
          </div>
          {revisionTasks.length === 0 ? (
            <div className="modern-empty-card empty-state-rise">
              <span className="modern-empty-icon" aria-hidden="true">
                <BookMarked size={18} />
              </span>
              <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                No revisions pending
              </strong>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                Switch Category to &ldquo;Revision Schedule&rdquo; to plan chapter revisions.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {revisionTasks.map((task) => (
                <div
                  key={task.id}
                  className={removingId === task.id ? 'item-collapsing' : ''}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: task.completed ? 'var(--bg-muted)' : 'var(--bg-surface)',
                    transition: 'background-color 180ms var(--ease-standard), border-color 180ms var(--ease-standard)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      background: 'none',
                      border: 0,
                      padding: 0,
                      color: 'inherit',
                      cursor: 'pointer',
                      textAlign: 'left',
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <span className="particle-anchor">
                      {task.completed ? (
                        <CheckCircle2 size={18} style={{ color: 'var(--status-success)', flexShrink: 0 }} />
                      ) : (
                        <Circle size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      )}
                      <ParticleBurst active={celebratingId === task.id} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 500,
                          fontSize: '0.9rem',
                          textDecoration: task.completed ? 'line-through' : 'none',
                          color: task.completed ? 'var(--text-muted)' : 'var(--text-primary)',
                        }}
                      >
                        {task.title}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {task.subject} &middot; Scheduled {task.dueDate}
                      </div>
                    </div>
                  </button>
                  <HoldToConfirmButton
                    durationMs={800}
                    holdingLabel="Hold"
                    ariaLabel="Hold to delete revision item"
                    title="Hold to delete revision item"
                    onConfirm={() => deleteTask(task.id)}
                  >
                    <Trash2 size={15} />
                  </HoldToConfirmButton>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Published Mock Tests */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>Recommended Upcoming Tests</h2>
          <Link to="/tests" style={{ fontSize: '0.85rem', fontWeight: 500 }}>
            View All Tests
          </Link>
        </div>
        {loadingTests ? (
          <div className="skeleton" style={{ height: 72 }} />
        ) : upcomingTests.length === 0 ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
            No published tests found in the database yet.
          </p>
        ) : (
          <div className="grid-2">
            {upcomingTests.map((test) => (
              <div
                key={test.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.85rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{test.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {test.total_questions} Qs &middot; {test.total_marks} Marks &middot; {test.duration_minutes} min
                  </div>
                </div>
                <Link to={`/exam/${test.id}/instructions`} className="btn btn-secondary btn-sm">
                  <span>Start</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
