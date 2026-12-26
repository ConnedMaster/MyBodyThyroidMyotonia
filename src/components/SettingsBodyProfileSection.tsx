import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import type { BodyProfileEntry } from '../domain/types';
import { BodyProfileFrequencyBadge } from './BodyProfileFrequencyBadge';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsBodyProfileSectionProps {
  entries: BodyProfileEntry[];
  disabled: boolean;
  onCreateEntry: () => void;
  onEditEntry: (entry: BodyProfileEntry) => void;
  onDeleteEntry: (entryId: string) => void;
}

export function SettingsBodyProfileSection({
  entries,
  disabled,
  onCreateEntry,
  onEditEntry,
  onDeleteEntry,
}: SettingsBodyProfileSectionProps) {
  const headingId = useId();
  const [pendingDelete, setPendingDelete] = useState<BodyProfileEntry | null>(
    null,
  );

  const duplicateRegions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      const key = entry.region.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [entries]);

  const describeEntry = (entry: BodyProfileEntry) => {
    const isDuplicate =
      (duplicateRegions.get(entry.region.trim().toLowerCase()) ?? 0) > 1;
    if (!isDuplicate) {
      return entry.region;
    }
    const snippet = entry.context.trim().slice(0, 28);
    return snippet ? `${entry.region} (${snippet})` : entry.region;
  };

  return (
    <>
      <section
        aria-labelledby={headingId}
        className="app-surface-card space-y-3 rounded-xl border p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 id={headingId} className="text-sm font-semibold">
              Body Profile
            </h3>
            <p className="text-xs app-text-secondary">
              Your lifetime baseline summary per Body Region for Clinical Report
              context alongside dated Episodes.
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={onCreateEntry}
            className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-xl border border-teal-700 bg-teal-50 px-3.5 text-sm font-semibold text-teal-900 transition hover:bg-teal-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200 dark:hover:bg-teal-950/80"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add Body Profile Entry
          </button>
        </div>

        {entries.length === 0 ? (
          <div className="space-y-2 rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-sm app-text-secondary">
            <p className="font-medium text-[var(--text-primary)]">
              No Body Profile entries yet.
            </p>
            <p className="text-xs">
              This summary starts empty for privacy. Add entries by Body Region
              to capture your lifetime baseline:
            </p>
            <ul className="list-disc space-y-1 pl-5 text-xs">
              <li>Typical manifestation or symptom context</li>
              <li>How it usually starts and any recurring Triggers</li>
              <li>
                How often it occurs (Most Often, Often, Situational, Less Often,
                Rare, or One Time)
              </li>
            </ul>
          </div>
        ) : (
          <ol className="space-y-2.5">
            {entries.map((entry) => {
              const entryLabel = describeEntry(entry);
              return (
                <li
                  key={entry.id}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold">
                          {entry.region}
                        </h4>
                        <BodyProfileFrequencyBadge
                          frequency={entry.frequency}
                        />
                      </div>
                      <p className="text-sm">{entry.context}</p>
                      {entry.onsetAndTrigger && (
                        <p className="text-xs app-text-secondary">
                          <span className="font-semibold">
                            Onset &amp; Trigger:
                          </span>{' '}
                          {entry.onsetAndTrigger}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit ${entryLabel} Body Profile entry`}
                        disabled={disabled}
                        onClick={() => onEditEntry(entry)}
                        className="app-surface-card inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-xl border transition hover:opacity-90 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        <Pencil aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${entryLabel} Body Profile entry`}
                        disabled={disabled}
                        onClick={() => setPendingDelete(entry)}
                        className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-xl border border-rose-400 text-rose-700 transition hover:bg-rose-50 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-rose-700 dark:text-rose-300 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this Body Profile entry?"
        description={
          pendingDelete
            ? `Delete the "${pendingDelete.region}" Body Profile entry from your local device storage?`
            : ''
        }
        confirmLabel="Delete Entry"
        cancelLabel="Cancel"
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteEntry(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
