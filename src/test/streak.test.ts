import { describe, it, expect, beforeEach } from 'vitest';
import { computeStreak, recordDailyActivity, toLocalDateKey } from '../lib/streak';

describe('streak utility', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('computes zero streak when there is no activity', () => {
    const summary = computeStreak([], new Date(2027, 0, 10));
    expect(summary.currentStreak).toBe(0);
    expect(summary.longestStreak).toBe(0);
    expect(summary.activeToday).toBe(false);
    expect(summary.totalActiveDays).toBe(0);
    expect(summary.last7Days).toHaveLength(7);
    expect(summary.last7Days[6].isToday).toBe(true);
  });

  it('calculates consecutive current and longest streak ending today', () => {
    const now = new Date(2027, 0, 10);
    const dates = ['2027-01-08', '2027-01-09', '2027-01-10', '2027-01-01', '2027-01-02'];
    const summary = computeStreak(dates, now);
    expect(summary.currentStreak).toBe(3);
    expect(summary.longestStreak).toBe(3);
    expect(summary.activeToday).toBe(true);
    expect(summary.totalActiveDays).toBe(5);
  });

  it('preserves streak with yesterday grace window when today is not yet active', () => {
    const now = new Date(2027, 0, 10);
    const dates = ['2027-01-07', '2027-01-08', '2027-01-09'];
    const summary = computeStreak(dates, now);
    expect(summary.currentStreak).toBe(3);
    expect(summary.longestStreak).toBe(3);
    expect(summary.activeToday).toBe(false);
  });

  it('resets current streak after a missed day while keeping longest streak', () => {
    const now = new Date(2027, 0, 10);
    const dates = ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-08'];
    const summary = computeStreak(dates, now);
    expect(summary.currentStreak).toBe(0);
    expect(summary.longestStreak).toBe(4);
  });

  it('records daily activity in localStorage without duplicates', () => {
    const now = new Date(2027, 0, 10);
    const expectedKey = toLocalDateKey(now);
    const first = recordDailyActivity('user-1', now);
    const second = recordDailyActivity('user-1', now);
    expect(first).toEqual([expectedKey]);
    expect(second).toEqual([expectedKey]);
  });
});
