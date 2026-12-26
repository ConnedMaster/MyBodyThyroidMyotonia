import { Trash2, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  mergeUniqueCaseInsensitive,
  PROGRESSION_ORDER,
  RECOVERY_LABELS,
  RECOVERY_LEVEL_ORDER,
  SEVERITY_ORDER,
} from '../domain/episodes';
import {
  createDefaultPresetInput,
  createPresetInputFromPreset,
  DURATION_MILESTONE_SUGGESTIONS,
  normalizePresetInput,
  type PresetInput,
} from '../domain/presets';
import type {
  DurationMode,
  Preset,
  RecoveryLevel,
  VocabularySettings,
} from '../domain/types';
import { ConfirmDialog } from './ConfirmDialog';
import { EnvironmentPicker } from './EnvironmentPicker';
import { PROGRESSION_DISPLAY } from './ProgressionBadge';
import { SEVERITY_DISPLAY } from './SeverityBadge';

interface PresetEditorDialogProps {
  mode: 'create' | 'edit';
  preset?: Preset;
  vocabulary: VocabularySettings;
  saveError: string | null;
  onClearError: () => void;
  onSave: (input: PresetInput) => Promise<void>;
  onDelete?: (presetId: string) => Promise<void>;
  onClose: () => void;
}

export function PresetEditorDialog({
  mode,
  preset,
  vocabulary,
  saveError,
  onClearError,
  onSave,
  onDelete,
  onClose,
}: PresetEditorDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const formId = useId();
  const labelInputId = useId();
  const durationInputId = useId();

  const [initialInput] = useState<PresetInput>(() =>
    preset ? createPresetInputFromPreset(preset) : createDefaultPresetInput(),
  );
  const initialSnapshot = useMemo(
    () => JSON.stringify(normalizePresetInput(initialInput)),
    [initialInput],
  );

  const [draft, setDraft] = useState<PresetInput>(initialInput);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const isDirty =
    JSON.stringify(normalizePresetInput(draft)) !== initialSnapshot;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    dialog.setAttribute('closedby', 'closerequest');
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  const handleRequestClose = () => {
    if (isSubmitting) {
      return;
    }
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const handleSave = async () => {
    if (isSubmitting) {
      return;
    }
    const normalized = normalizePresetInput(draft);
    if (!normalized.label) {
      setValidationError('Please enter a label for this Preset.');
      return;
    }
    setValidationError(null);
    onClearError();
    setIsSubmitting(true);
    try {
      await onSave(normalized);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!preset || !onDelete || isSubmitting) {
      return;
    }
    setShowDeleteConfirm(false);
    setValidationError(null);
    onClearError();
    setIsSubmitting(true);
    try {
      await onDelete(preset.id);
    } finally {
      setIsSubmitting(false);
    }
  };

  const regionOptions = mergeUniqueCaseInsensitive(
    vocabulary.bodyRegions,
    draft.defaultBodyRegions.map((item) => item.region),
  );
  const triggerOptions = mergeUniqueCaseInsensitive(
    vocabulary.triggers,
    draft.defaultTriggers,
  );

  const toggleRegion = (region: string) => {
    setDraft((prev) => {
      const exists = prev.defaultBodyRegions.some(
        (item) => item.region.toLowerCase() === region.toLowerCase(),
      );
      if (exists) {
        return {
          ...prev,
          defaultBodyRegions: prev.defaultBodyRegions.filter(
            (item) => item.region.toLowerCase() !== region.toLowerCase(),
          ),
        };
      }
      return {
        ...prev,
        defaultBodyRegions: [...prev.defaultBodyRegions, { region }],
      };
    });
  };

  const toggleTrigger = (trigger: string) => {
    setDraft((prev) => {
      const exists = prev.defaultTriggers.some(
        (item) => item.toLowerCase() === trigger.toLowerCase(),
      );
      return {
        ...prev,
        defaultTriggers: exists
          ? prev.defaultTriggers.filter(
              (item) => item.toLowerCase() !== trigger.toLowerCase(),
            )
          : [...prev.defaultTriggers, trigger],
      };
    });
  };

  const setDurationMode = (nextMode: DurationMode) => {
    setDraft((prev) => ({
      ...prev,
      defaultDurationMode: nextMode,
    }));
  };

  const toggleRecoveryLevel = (level: RecoveryLevel) => {
    setDraft((prev) => ({
      ...prev,
      defaultRecoveryLevel:
        prev.defaultRecoveryLevel === level ? undefined : level,
    }));
  };

  const chipClasses = (selected: boolean) =>
    `min-h-12 min-w-12 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      selected
        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
        : 'app-surface-card hover:opacity-90'
    }`;

  const heading = mode === 'create' ? 'New Preset' : 'Edit Preset';
  const activeError = validationError ?? saveError;

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          handleRequestClose();
        }}
        className="episode-editor-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-[var(--surface-page)] p-0 text-[var(--text-primary)]"
      >
        <div className="app-surface-card pt-safe sticky top-0 z-10 border-b px-4 py-2.5">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleRequestClose}
              className="inline-flex min-h-12 cursor-pointer items-center gap-1 rounded-xl px-3 text-sm font-semibold app-text-secondary transition hover:opacity-80 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              <X aria-hidden="true" className="h-4 w-4" />
              Cancel
            </button>
            <h1 id={titleId} className="text-base font-bold">
              {heading}
            </h1>
            <button
              type="submit"
              form={formId}
              disabled={isSubmitting}
              className="inline-flex min-h-12 cursor-pointer items-center rounded-xl bg-teal-700 px-4 text-sm font-bold text-white transition hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
            >
              {isSubmitting ? 'Saving…' : 'Save'}
            </button>
          </div>
          {activeError && (
            <div
              role="alert"
              className="mx-auto mt-2 max-w-2xl rounded-xl border border-rose-500 bg-rose-50 p-3 text-sm font-medium text-rose-950 dark:border-rose-600 dark:bg-rose-950/60 dark:text-rose-100"
            >
              {activeError}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-[max(3rem,env(safe-area-inset-bottom))]">
          <form
            id={formId}
            onSubmit={(event) => {
              event.preventDefault();
              void handleSave();
            }}
            className="mx-auto max-w-2xl space-y-6"
          >
            <section className="app-surface-card space-y-2 rounded-2xl border p-4">
              <label
                htmlFor={labelInputId}
                className="block text-sm font-bold tracking-wide uppercase app-text-secondary"
              >
                Preset Label
              </label>
              <input
                id={labelInputId}
                type="text"
                value={draft.label}
                onChange={(event) => {
                  const nextLabel = event.target.value;
                  setDraft((prev) => ({ ...prev, label: nextLabel }));
                  if (validationError && nextLabel.trim().length > 0) {
                    setValidationError(null);
                  }
                }}
                placeholder="e.g., Cold Commute Stiffness"
                className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
              />
              <p className="text-xs app-text-secondary">
                Changes apply only to future Draft Episodes captured from this
                Preset.
              </p>
            </section>

            <section className="app-surface-card space-y-5 rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Default Severity
                </legend>
                <div className="flex flex-wrap gap-2">
                  {SEVERITY_ORDER.map((severity) => {
                    const selected = draft.defaultSeverity === severity;
                    const display = SEVERITY_DISPLAY[severity];
                    return (
                      <button
                        key={severity}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            defaultSeverity: severity,
                          }))
                        }
                        className={`min-h-12 cursor-pointer rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                          selected
                            ? `${display.badgeClasses} ring-2 ring-teal-600 ring-offset-1 dark:ring-teal-300`
                            : 'app-surface-card hover:opacity-90'
                        }`}
                      >
                        {display.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Default Progression
                </legend>
                <div className="flex flex-wrap gap-2">
                  {PROGRESSION_ORDER.map((progression) => {
                    const selected = draft.defaultProgression === progression;
                    const display = PROGRESSION_DISPLAY[progression];
                    return (
                      <button
                        key={progression}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            defaultProgression: progression,
                          }))
                        }
                        className={`min-h-12 cursor-pointer rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                          selected
                            ? `${display.badgeClasses} ring-2 ring-teal-600 ring-offset-1 dark:ring-teal-300`
                            : 'app-surface-card hover:opacity-90'
                        }`}
                      >
                        {display.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </section>

            <section className="app-surface-card space-y-4 rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Default Duration
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={draft.defaultDurationMode === 'milestone'}
                    onClick={() => setDurationMode('milestone')}
                    className={chipClasses(
                      draft.defaultDurationMode === 'milestone',
                    )}
                  >
                    Milestone
                  </button>
                  <button
                    type="button"
                    aria-pressed={draft.defaultDurationMode === 'ongoing'}
                    onClick={() => setDurationMode('ongoing')}
                    className={chipClasses(
                      draft.defaultDurationMode === 'ongoing',
                    )}
                  >
                    Ongoing
                  </button>
                </div>
              </fieldset>

              {draft.defaultDurationMode === 'milestone' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {DURATION_MILESTONE_SUGGESTIONS.map((milestone) => {
                      const selected =
                        draft.defaultDurationLabel === milestone;
                      return (
                        <button
                          key={milestone}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              defaultDurationLabel: selected
                                ? undefined
                                : milestone,
                            }))
                          }
                          className={chipClasses(selected)}
                        >
                          {milestone}
                        </button>
                      );
                    })}
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={durationInputId}
                      className="block text-xs font-medium app-text-secondary"
                    >
                      Custom milestone label (optional)
                    </label>
                    <input
                      id={durationInputId}
                      type="text"
                      value={draft.defaultDurationLabel ?? ''}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          defaultDurationLabel: event.target.value,
                        }))
                      }
                      placeholder="e.g., Until seated warmly"
                      className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                    />
                  </div>
                </div>
              )}
            </section>

            <section className="app-surface-card rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Default Body Regions
                </legend>
                <div className="flex flex-wrap gap-2">
                  {regionOptions.map((region) => {
                    const selected = draft.defaultBodyRegions.some(
                      (item) =>
                        item.region.toLowerCase() === region.toLowerCase(),
                    );
                    return (
                      <button
                        key={region}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleRegion(region)}
                        className={chipClasses(selected)}
                      >
                        {region}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </section>

            <section className="app-surface-card rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Default Triggers
                </legend>
                <div className="flex flex-wrap gap-2">
                  {triggerOptions.map((trigger) => {
                    const selected = draft.defaultTriggers.some(
                      (item) => item.toLowerCase() === trigger.toLowerCase(),
                    );
                    return (
                      <button
                        key={trigger}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleTrigger(trigger)}
                        className={chipClasses(selected)}
                      >
                        {trigger}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </section>

            <section className="app-surface-card rounded-2xl border p-4">
              <EnvironmentPicker
                idPrefix="preset-env"
                legend="Default Environment (optional)"
                places={vocabulary.environmentPlaces}
                exposures={vocabulary.environmentExposures}
                value={draft.defaultEnvironment}
                onChange={(defaultEnvironment) =>
                  setDraft((prev) => ({ ...prev, defaultEnvironment }))
                }
              />
            </section>

            <section className="app-surface-card rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Default Recovery Level (optional)
                </legend>
                <div className="flex flex-wrap gap-2">
                  {RECOVERY_LEVEL_ORDER.map((level) => {
                    const selected = draft.defaultRecoveryLevel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleRecoveryLevel(level)}
                        className={chipClasses(selected)}
                      >
                        {RECOVERY_LABELS[level]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </section>

            {mode === 'edit' && preset && onDelete && (
              <div className="pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500 px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-rose-600 dark:text-rose-300 dark:hover:bg-rose-950/50"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                  Delete Preset
                </button>
              </div>
            )}
          </form>
        </div>
      </dialog>

      <ConfirmDialog
        open={showDiscardConfirm}
        title="Discard unsaved Preset changes?"
        description="Your edits to this Preset have not been saved yet."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onClose();
        }}
        onCancel={() => setShowDiscardConfirm(false)}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Delete this Preset?"
        description={
          preset
            ? `Delete "${preset.label}"? Past Episodes created from this Preset will stay unchanged.`
            : 'Past Episodes created from this Preset will stay unchanged.'
        }
        confirmLabel="Delete Preset"
        cancelLabel="Cancel"
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  );
}
