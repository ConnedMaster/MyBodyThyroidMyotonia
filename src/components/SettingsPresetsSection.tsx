import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatBodyRegions, type Preset } from '../domain/types';
import { ConfirmDialog } from './ConfirmDialog';
import { ProgressionBadge } from './ProgressionBadge';
import { SeverityBadge } from './SeverityBadge';

interface SettingsPresetsSectionProps {
  presets: Preset[];
  disabled: boolean;
  onCreatePreset: () => void;
  onEditPreset: (preset: Preset) => void;
  onReorderPresets: (orderedIds: string[]) => Promise<void>;
  onDeletePreset: (presetId: string) => void;
}

export function SettingsPresetsSection({
  presets,
  disabled,
  onCreatePreset,
  onEditPreset,
  onReorderPresets,
  onDeletePreset,
}: SettingsPresetsSectionProps) {
  const [pendingDelete, setPendingDelete] = useState<Preset | null>(null);
  const [isReordering, setIsReordering] = useState(false);

  const movePreset = (index: number, delta: -1 | 1) => {
    if (disabled || isReordering) {
      return;
    }
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= presets.length) {
      return;
    }
    const orderedIds = presets.map((preset) => preset.id);
    const [moved] = orderedIds.splice(index, 1);
    orderedIds.splice(targetIndex, 0, moved);
    setIsReordering(true);
    void onReorderPresets(orderedIds).finally(() => {
      setIsReordering(false);
    });
  };

  return (
    <>
      <article className="app-surface-card space-y-3 rounded-xl border p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Quick-Capture Presets</h3>
            <p className="text-xs app-text-secondary">
              Changes only affect future taps — past Episodes stay unchanged.
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={onCreatePreset}
            className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-xl border border-teal-700 bg-teal-50 px-3.5 text-sm font-semibold text-teal-900 transition hover:bg-teal-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200 dark:hover:bg-teal-950/80"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            New Preset
          </button>
        </div>

        {presets.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-sm app-text-secondary">
            No Presets yet. Create a Preset to restore one-tap Draft capture on
            Home.
          </p>
        ) : (
          <ol className="space-y-2.5">
            {presets.map((preset, index) => {
              const regions = formatBodyRegions(preset.defaultBodyRegions);
              const durationText =
                preset.defaultDurationMode === 'ongoing'
                  ? 'Ongoing'
                  : preset.defaultDurationLabel;

              return (
                <li
                  key={preset.id}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold">{preset.label}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SeverityBadge severity={preset.defaultSeverity} />
                        <ProgressionBadge
                          progression={preset.defaultProgression}
                        />
                      </div>
                      {(regions || durationText) && (
                        <p className="text-xs app-text-secondary">
                          {[regions, durationText].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Move ${preset.label} up`}
                        disabled={disabled || isReordering || index === 0}
                        onClick={() => movePreset(index, -1)}
                        className="app-surface-card inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-xl border transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        <ArrowUp aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${preset.label} down`}
                        disabled={
                          disabled ||
                          isReordering ||
                          index === presets.length - 1
                        }
                        onClick={() => movePreset(index, 1)}
                        className="app-surface-card inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-xl border transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        <ArrowDown aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${preset.label}`}
                        disabled={disabled}
                        onClick={() => onEditPreset(preset)}
                        className="app-surface-card inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-xl border transition hover:opacity-90 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        <Pencil aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${preset.label}`}
                        disabled={disabled}
                        onClick={() => setPendingDelete(preset)}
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
      </article>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this Preset?"
        description={
          pendingDelete
            ? `Delete "${pendingDelete.label}"? Past Episodes created from this Preset will stay unchanged.`
            : ''
        }
        confirmLabel="Delete Preset"
        cancelLabel="Cancel"
        onConfirm={() => {
          if (pendingDelete) {
            onDeletePreset(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
