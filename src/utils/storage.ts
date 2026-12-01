import { AttemptRecord } from '../types/exam';

const HISTORY_KEY = 'certbench_attempt_history_v1';

export function loadAttemptHistory(): AttemptRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AttemptRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveAttemptHistory(attempts: AttemptRecord[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(attempts));
  } catch {
    // Ignore quota errors in restricted frames
  }
}

export function addAttemptRecord(attempt: AttemptRecord): AttemptRecord[] {
  const existing = loadAttemptHistory();
  const next = [attempt, ...existing];
  saveAttemptHistory(next);
  return next;
}

export function deleteAttemptRecord(attemptId: string): AttemptRecord[] {
  const existing = loadAttemptHistory();
  const next = existing.filter((a) => a.id !== attemptId);
  saveAttemptHistory(next);
  return next;
}

export function clearAttemptHistory(): AttemptRecord[] {
  saveAttemptHistory([]);
  return [];
}
