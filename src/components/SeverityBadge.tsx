import type { Severity } from '../domain/types';

export interface SeverityDisplay {
  label: string;
  badgeClasses: string;
  accentClasses: string;
}

export const SEVERITY_DISPLAY: Record<Severity, SeverityDisplay> = {
  unafflicted: {
    label: 'Unafflicted',
    badgeClasses:
      'bg-emerald-100 text-emerald-950 border-emerald-400 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700',
    accentClasses: 'border-l-emerald-600 dark:border-l-emerald-400',
  },
  very_slight: {
    label: 'Very Slight',
    badgeClasses:
      'bg-sky-100 text-sky-950 border-sky-400 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-700',
    accentClasses: 'border-l-sky-600 dark:border-l-sky-400',
  },
  slight: {
    label: 'Slight',
    badgeClasses:
      'bg-amber-100 text-amber-950 border-amber-400 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700',
    accentClasses: 'border-l-amber-500 dark:border-l-amber-400',
  },
  moderate: {
    label: 'Moderate',
    badgeClasses:
      'bg-orange-100 text-orange-950 border-orange-400 dark:bg-orange-950/70 dark:text-orange-200 dark:border-orange-700',
    accentClasses: 'border-l-orange-600 dark:border-l-orange-400',
  },
  severe: {
    label: 'Severe',
    badgeClasses:
      'bg-rose-100 text-rose-950 border-rose-400 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700',
    accentClasses: 'border-l-rose-600 dark:border-l-rose-400',
  },
};

interface SeverityBadgeProps {
  severity: Severity;
}

export function SeverityBadge({ severity }: SeverityBadgeProps) {
  const { label, badgeClasses } = SEVERITY_DISPLAY[severity];

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${badgeClasses}`}
    >
      <span className="sr-only">Severity: </span>
      <span>{label}</span>
    </span>
  );
}
