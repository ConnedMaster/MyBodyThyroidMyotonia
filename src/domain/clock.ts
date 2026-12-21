export interface Clock {
  now(): Date;
  todayDateKey(): string;
  currentTimeHHMM(): string;
  schedule(callback: () => void, delayMs: number): () => void;
}

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimeHHMM(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export const systemClock: Clock = {
  now(): Date {
    return new Date();
  },
  todayDateKey(): string {
    return formatDateKey(new Date());
  },
  currentTimeHHMM(): string {
    return formatTimeHHMM(new Date());
  },
  schedule(callback: () => void, delayMs: number): () => void {
    const id = window.setTimeout(callback, delayMs);
    return () => window.clearTimeout(id);
  },
};
