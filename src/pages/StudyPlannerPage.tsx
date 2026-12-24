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

export const StudyPlannerPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const storageKey = user ? `easy_learns_planner_${user.id}` : null;

  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [goals, setGoals] = useState<SubjectGoals>(DEFAULT_GOALS);
  const [upcomingTests, setUpcomingTests] = useState<UpcomingTestRow[]>([]);
  const [loadingTests, setLoadingTests] = useState(true);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<PlannerTask['subject']>('Physics');
  const [kind, setKind] = useState<PlannerTask['kind']>('daily');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PlannerStorage>;
        setTasks(Array.isArray(parsed.tasks) ? parsed.tasks : []);
        if (parsed.goals) {
          setGoals({
            Physics: Number(parsed.goals.Physics) || 30,
            Chemistry: Number(parsed.goals.Chemistry) || 30,
            Mathematics: Number(parsed.goals.Mathematics) || 30,
          });
        }
      }
    } catch {
      // Ignore malformed local storage
    }
  }, [storageKey]);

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
      if (!client) {
        setLoadingTests(false);
        return;
      }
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
    const nextTasks = tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t));
    setTasks(nextTasks);
    persist(nextTasks, goals);
  };

  const deleteTask = (id: string) => {
    const nextTasks = tasks.filter((t) => t.id !== id);
    setTasks(nextTasks);
    persist(nextTasks, goals);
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Study Planner</h1>
          <p className="page-subtitle">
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
            <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Study Progress Overview</h2>
          </div>
          <span className="badge badge-accent">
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
              width: `${progressPct}%`,
              backgroundColor: 'var(--accent-primary)',
              transition: 'width 200ms ease',
            }}
          />
        </div>
      </div>

      {/* Subject-wise Daily Question Goals */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
          <Target size={18} style={{ color: 'var(--accent-primary)' }} />
          <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Subject-wise Daily Question Goals</h2>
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
                <label className="label" htmlFor={`goal-${sub}`} style={{ fontSize: '0.78rem' }}>
                  Target questions / day
                </label>
                <input
                  id={`goal-${sub}`}
                  type="number"
                  min={0}
                  max={200}
                  className="input"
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
            <label className="label" htmlFor="planner-title">
              Task or Chapter Topic
            </label>
            <input
              id="planner-title"
              className="input"
              placeholder="e.g. Solve 25 Electrostatics PYQs"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="planner-subject">
              Subject
            </label>
            <select
              id="planner-subject"
              className="select"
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
            <label className="label" htmlFor="planner-kind">
              Category
            </label>
            <select
              id="planner-kind"
              className="select"
              value={kind}
              onChange={(e) => setKind(e.target.value as PlannerTask['kind'])}
            >
              <option value="daily">Daily Target</option>
              <option value="revision">Revision Schedule</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="planner-date">
              Target Date
            </label>
            <input
              id="planner-date"
              type="date"
              className="input"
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
            <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Daily Study Targets</h2>
            <span className="badge badge-neutral">{dailyTasks.length}</span>
          </div>
          {dailyTasks.length === 0 ? (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              No daily targets yet. Add your first study target above.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {dailyTasks.map((task) => (
                <div
                  key={task.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: task.completed ? 'var(--bg-muted)' : 'var(--bg-surface)',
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
                    {task.completed ? (
                      <CheckCircle2 size={18} style={{ color: 'var(--success-text)', flexShrink: 0 }} />
                    ) : (
                      <Circle size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    )}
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
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => deleteTask(task.id)}
                    aria-label="Delete task"
                  >
                    <Trash2 size={15} />
                  </button>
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
              <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Revision Schedule</h2>
            </div>
            <span className="badge badge-neutral">{revisionTasks.length}</span>
          </div>
          {revisionTasks.length === 0 ? (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              No revision topics scheduled. Switch Category to &ldquo;Revision Schedule&rdquo; to plan chapter revisions.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {revisionTasks.map((task) => (
                <div
                  key={task.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: task.completed ? 'var(--bg-muted)' : 'var(--bg-surface)',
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
                    {task.completed ? (
                      <CheckCircle2 size={18} style={{ color: 'var(--success-text)', flexShrink: 0 }} />
                    ) : (
                      <Circle size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    )}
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
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => deleteTask(task.id)}
                    aria-label="Delete revision item"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Published Mock Tests */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 600 }}>Recommended Upcoming Tests</h2>
          <Link to="/tests" style={{ fontSize: '0.85rem', fontWeight: 500 }}>
            View All Tests
          </Link>
        </div>
        {loadingTests ? (
          <div className="skeleton" style={{ height: 72 }} />
        ) : upcomingTests.length === 0 ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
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
