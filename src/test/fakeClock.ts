import type { Clock } from '../domain/clock';
import { formatDateKey, formatTimeHHMM } from '../domain/clock';

interface ScheduledTask {
  id: number;
  runAtMs: number;
  callback: () => void;
}

export interface FakeClock extends Clock {
  advanceBy(ms: number): void;
  setNow(isoString: string): void;
}

export function createFakeClock(initialIso = '2026-11-09T15:30:00'): FakeClock {
  let currentMs = new Date(initialIso).getTime();
  let nextTaskId = 1;
  let tasks: ScheduledTask[] = [];

  return {
    now(): Date {
      return new Date(currentMs);
    },
    todayDateKey(): string {
      return formatDateKey(new Date(currentMs));
    },
    currentTimeHHMM(): string {
      return formatTimeHHMM(new Date(currentMs));
    },
    schedule(callback: () => void, delayMs: number): () => void {
      const id = nextTaskId++;
      tasks.push({ id, runAtMs: currentMs + delayMs, callback });
      return () => {
        tasks = tasks.filter((task) => task.id !== id);
      };
    },
    advanceBy(ms: number): void {
      const targetMs = currentMs + ms;
      while (true) {
        const due = tasks
          .filter((task) => task.runAtMs <= targetMs)
          .sort((a, b) => a.runAtMs - b.runAtMs)[0];
        if (!due) {
          break;
        }
        tasks = tasks.filter((task) => task.id !== due.id);
        currentMs = due.runAtMs;
        due.callback();
      }
      currentMs = targetMs;
    },
    setNow(isoString: string): void {
      currentMs = new Date(isoString).getTime();
    },
  };
}
