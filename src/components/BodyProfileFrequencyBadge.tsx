import { BODY_PROFILE_FREQUENCY_LABELS } from '../domain/bodyProfile';
import type { BodyProfileFrequency } from '../domain/types';

const BODY_PROFILE_FREQUENCY_CLASSES: Record<
  BodyProfileFrequency,
  string
> = {
  most_often:
    'border-rose-400 bg-rose-100 text-rose-950 dark:border-rose-700 dark:bg-rose-950/70 dark:text-rose-200',
  often:
    'border-orange-400 bg-orange-100 text-orange-950 dark:border-orange-700 dark:bg-orange-950/70 dark:text-orange-200',
  situational:
    'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200',
  less_often:
    'border-sky-400 bg-sky-100 text-sky-950 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-200',
  rare: 'border-slate-400 bg-slate-100 text-slate-900 dark:border-slate-500 dark:bg-slate-800 dark:text-slate-100',
  one_time:
    'border-emerald-400 bg-emerald-100 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200',
};

interface BodyProfileFrequencyBadgeProps {
  frequency: BodyProfileFrequency;
}

export function BodyProfileFrequencyBadge({
  frequency,
}: BodyProfileFrequencyBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${BODY_PROFILE_FREQUENCY_CLASSES[frequency]}`}
    >
      <span className="sr-only">Frequency: </span>
      <span>{BODY_PROFILE_FREQUENCY_LABELS[frequency]}</span>
    </span>
  );
}
