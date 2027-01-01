import { supabase } from './supabase';

export interface StreakDayItem {
  dateKey: string;
  label: string;
  active: boolean;
  isToday: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  activeToday: boolean;
  totalActiveDays: number;
  last7Days: StreakDayItem[];
}

const STREAK_STORAGE_PREFIX = 'easy_learns_streak_';
const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function toLocalDateKey(input: Date | string | number): string {
  const date = input instanceof Date ? input : new Date(input);
  if (!Number.isFinite(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addLocalDays(date: Date, delta: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

export function getStoredActivityDates(userId: string): string[] {
  try {
    const raw = localStorage.getItem(`${STREAK_STORAGE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
  } catch {
    return [];
  }
}

export function recordDailyActivity(userId: string, now: Date = new Date()): string[] {
  const todayKey = toLocalDateKey(now);
  if (!todayKey) return getStoredActivityDates(userId);
  const existing = new Set(getStoredActivityDates(userId));
  if (!existing.has(todayKey)) {
    existing.add(todayKey);
    const sorted = Array.from(existing).sort();
    try {
      localStorage.setItem(`${STREAK_STORAGE_PREFIX}${userId}`, JSON.stringify(sorted.slice(-365)));
    } catch {
      // Ignore storage quota errors
    }
    return sorted;
  }
  return Array.from(existing).sort();
}

export function computeStreak(activityDates: string[], now: Date = new Date()): StreakSummary {
  const daySet = new Set(
    activityDates
      .map((d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : toLocalDateKey(d)))
      .filter(Boolean)
  );

  const todayKey = toLocalDateKey(now);
  const yesterdayKey = toLocalDateKey(addLocalDays(now, -1));
  const activeToday = daySet.has(todayKey);

  // Current streak: consecutive days ending today, or ending yesterday (grace window)
  let currentStreak = 0;
  let cursorOffset: number | null = activeToday ? 0 : daySet.has(yesterdayKey) ? -1 : null;
  if (cursorOffset !== null) {
    while (daySet.has(toLocalDateKey(addLocalDays(now, cursorOffset)))) {
      currentStreak += 1;
      cursorOffset -= 1;
    }
  }

  // Longest streak across all recorded dates
  const sortedDates = Array.from(daySet).sort();
  let longestStreak = 0;
  let run = 0;
  let prevDate: Date | null = null;

  for (const key of sortedDates) {
    const [y, m, d] = key.split('-').map(Number);
    const currentDate = new Date(y, m - 1, d);
    if (prevDate) {
      const diffDays = Math.round(
        (currentDate.getTime() - prevDate.getTime()) / (24 * 60 * 60 * 1000)
      );
      run = diffDays === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = currentDate;
  }

  // Last 7 rolling days (oldest -> today)
  const last7Days: StreakDayItem[] = [];
  for (let i = -6; i <= 0; i += 1) {
    const d = addLocalDays(now, i);
    const key = toLocalDateKey(d);
    last7Days.push({
      dateKey: key,
      label: DAY_LABELS[d.getDay()],
      active: daySet.has(key),
      isToday: i === 0,
    });
  }

  return {
    currentStreak,
    longestStreak,
    activeToday,
    totalActiveDays: daySet.size,
    last7Days,
  };
}

export async function fetchUserActivityDates(userId: string): Promise<string[]> {
  const localDates = recordDailyActivity(userId);
  const merged = new Set(localDates);

  if (!supabase) return Array.from(merged).sort();

  try {
    const [resResp, practiceResp] = await Promise.all([
      supabase.from('results').select('created_at').eq('user_id', userId).limit(200),
      supabase
        .from('practice_sessions')
        .select('completed_at')
        .eq('user_id', userId)
        .not('completed_at', 'is', null)
        .limit(200),
    ]);

    for (const row of (resResp.data as Array<{ created_at?: string | null }> | null) ?? []) {
      if (row.created_at) {
        const key = toLocalDateKey(row.created_at);
        if (key) merged.add(key);
      }
    }

    for (const row of (practiceResp.data as Array<{ completed_at?: string | null }> | null) ?? []) {
      if (row.completed_at) {
        const key = toLocalDateKey(row.completed_at);
        if (key) merged.add(key);
      }
    }
  } catch {
    // Gracefully fall back to local dates if remote query fails
  }

  const finalDates = Array.from(merged).sort();
  try {
    localStorage.setItem(`${STREAK_STORAGE_PREFIX}${userId}`, JSON.stringify(finalDates.slice(-365)));
  } catch {
    // Ignore storage quota errors
  }
  return finalDates;
}
