import type { Progression } from '../domain/types';

export interface ProgressionDisplay {
  label: string;
  badgeClasses: string;
}

export const PROGRESSION_DISPLAY: Record<Progression, ProgressionDisplay> = {
  new: {
    label: 'New',
    badgeClasses:
      'bg-slate-100 text-slate-900 border-slate-400 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-500',
  },
  carry_over: {
    label: 'Carry-over',
    badgeClasses:
      'bg-purple-100 text-purple-950 border-purple-400 dark:bg-purple-950/70 dark:text-purple-200 dark:border-purple-600',
  },
  worsened: {
    label: 'Worsened',
    badgeClasses:
      'bg-red-100 text-red-950 border-red-400 dark:bg-red-950/70 dark:text-red-200 dark:border-red-600',
  },
  improving: {
    label: 'Improving',
    badgeClasses:
      'bg-teal-100 text-teal-950 border-teal-400 dark:bg-teal-950/70 dark:text-teal-200 dark:border-teal-600',
  },
  unafflicted: {
    label: 'Unafflicted',
    badgeClasses:
      'bg-emerald-100 text-emerald-950 border-emerald-400 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700',
  },
};

interface ProgressionBadgeProps {
  progression: Progression;
}

export function ProgressionBadge({ progression }: ProgressionBadgeProps) {
  const { label, badgeClasses } = PROGRESSION_DISPLAY[progression];

  return (
    <span
      className={`inline-flex items-center rounded-md border border-dashed px-2.5 py-0.5 text-xs font-semibold tracking-wide ${badgeClasses}`}
    >
      <span className="sr-only">Progression: </span>
      <span>{label}</span>
    </span>
  );
}
