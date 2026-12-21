import { SEVERITY_DISPLAY, type Severity } from '../domain/types';

interface SeverityBadgeProps {
  severity: Severity;
}

export function SeverityBadge({ severity }: SeverityBadgeProps) {
  const { label, badgeClasses } = SEVERITY_DISPLAY[severity];

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${badgeClasses}`}
    >
      {label}
    </span>
  );
}
