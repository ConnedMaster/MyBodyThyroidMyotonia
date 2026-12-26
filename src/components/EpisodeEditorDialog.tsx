import { Plus, Trash2, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatDateKey, formatTimeHHMM, type Clock } from '../domain/clock';
import {
  APPROXIMATE_TIME_LABELS,
  APPROXIMATE_TIME_ORDER,
  composeEndedAt,
  createDefaultEpisodeDetails,
  createEpisodeDetailsFromEpisode,
  DURATION_MILESTONE_SUGGESTIONS,
  getCalendarDaySpan,
  isOvernightRange,
  mergeUniqueCaseInsensitive,
  normalizeEpisodeDetailsInput,
  parseEndedAt,
  PROGRESSION_ORDER,
  RECOVERY_LABELS,
  RECOVERY_LEVEL_ORDER,
  SEVERITY_ORDER,
  type EpisodeDetailsInput,
} from '../domain/episodes';
import {
  BODY_SIDE_LABELS,
  type BodySide,
  type DietaryFactorValence,
  type DurationMode,
  type Episode,
  type RecoveryLevel,
  type TimeMode,
  type VocabularySettings,
} from '../domain/types';
import { ConfirmDialog } from './ConfirmDialog';
import { EnvironmentPicker } from './EnvironmentPicker';
import { PROGRESSION_DISPLAY } from './ProgressionBadge';
import { SEVERITY_DISPLAY } from './SeverityBadge';

const BODY_SIDES: BodySide[] = ['left', 'right', 'both'];

const TIME_MODES: Array<{ value: TimeMode; label: string }> = [
  { value: 'exact', label: 'Exact' },
  { value: 'range', label: 'Range' },
  { value: 'approximate', label: 'Approximate' },
];

interface EpisodeEditorDialogProps {
  mode: 'create' | 'edit';
  episode?: Episode;
  vocabulary: VocabularySettings;
  clock: Clock;
  saveError: string | null;
  onClearError: () => void;
  onSave: (input: EpisodeDetailsInput) => Promise<void>;
  onDelete?: (episodeId: string) => Promise<void>;
  onClose: () => void;
}

export function EpisodeEditorDialog({
  mode,
  episode,
  vocabulary,
  clock,
  saveError,
  onClearError,
  onSave,
  onDelete,
  onClose,
}: EpisodeEditorDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const formId = useId();
  const alertId = useId();
  const durationInputId = useId();
  const endDateInputId = useId();
  const endTimeInputId = useId();
  const [initialDetails] = useState<EpisodeDetailsInput>(() =>
    episode
      ? createEpisodeDetailsFromEpisode(episode)
      : createDefaultEpisodeDetails(clock.now()),
  );
  const [initialEndParts] = useState<{ date: string; time: string }>(() => {
    const parsed = parseEndedAt(initialDetails.endedAt);
    return { date: parsed?.date ?? '', time: parsed?.time ?? '' };
  });
  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        details: normalizeEpisodeDetailsInput(initialDetails),
        endDate: initialEndParts.date,
        endTime: initialEndParts.time,
      }),
    [initialDetails, initialEndParts],
  );

  const [details, setDetails] = useState<EpisodeDetailsInput>(initialDetails);
  const [endDate, setEndDate] = useState(initialEndParts.date);
  const [endTime, setEndTime] = useState(initialEndParts.time);
  const [customRegion, setCustomRegion] = useState('');
  const [validationError, setValidationError] = useState<{
    field: 'date' | 'endDate' | 'endTime';
    message: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const durationMode: DurationMode = details.durationMode ?? 'milestone';
  const isOngoing =
    durationMode === 'ongoing' ? (details.isOngoing ?? true) : false;
  const isEndedOngoing = durationMode === 'ongoing' && !isOngoing;

  const effectiveDetailsInput = useMemo<EpisodeDetailsInput>(
    () => ({
      ...details,
      endedAt: isEndedOngoing ? composeEndedAt(endDate, endTime) : undefined,
    }),
    [details, isEndedOngoing, endDate, endTime],
  );

  const isDirty =
    customRegion.trim().length > 0 ||
    JSON.stringify({
      details: normalizeEpisodeDetailsInput(effectiveDetailsInput),
      endDate: isEndedOngoing ? endDate.trim() : '',
      endTime: isEndedOngoing ? endTime.trim() : '',
    }) !== initialSnapshot;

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
    const normalized = normalizeEpisodeDetailsInput(effectiveDetailsInput);
    if (!normalized.date) {
      setValidationError({
        field: 'date',
        message: 'Please select a date for this Episode.',
      });
      return;
    }

    if (normalized.durationMode === 'ongoing' && !normalized.isOngoing) {
      const trimmedEndDate = endDate.trim();
      const trimmedEndTime = endTime.trim();
      if (!trimmedEndDate && trimmedEndTime) {
        setValidationError({
          field: 'endDate',
          message: 'Please select an end date for the end time.',
        });
        return;
      }
      if (trimmedEndDate && trimmedEndDate < normalized.date) {
        setValidationError({
          field: 'endDate',
          message: 'End date cannot be earlier than the Episode start date.',
        });
        return;
      }
      if (
        trimmedEndDate &&
        trimmedEndDate === normalized.date &&
        normalized.timeMode === 'exact' &&
        normalized.startTime &&
        trimmedEndTime &&
        trimmedEndTime < normalized.startTime
      ) {
        setValidationError({
          field: 'endTime',
          message: 'End time cannot be earlier than the Episode start time.',
        });
        return;
      }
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
    if (!episode || !onDelete || isSubmitting) {
      return;
    }
    setShowDeleteConfirm(false);
    setValidationError(null);
    onClearError();
    setIsSubmitting(true);
    try {
      await onDelete(episode.id);
    } finally {
      setIsSubmitting(false);
    }
  };

  const regionOptions = mergeUniqueCaseInsensitive(
    vocabulary.bodyRegions,
    details.bodyRegions.map((item) => item.region),
  );
  const triggerOptions = mergeUniqueCaseInsensitive(
    vocabulary.triggers,
    details.triggers,
  );
  const impactOptions = mergeUniqueCaseInsensitive(
    vocabulary.functionalImpacts,
    details.functionalImpacts,
  );
  const helpfulDietOptions = mergeUniqueCaseInsensitive(
    vocabulary.helpfulDietaryFactors,
    details.dietaryFactors
      .filter((item) => item.valence === 'helpful')
      .map((item) => item.label),
  );
  const cautionDietOptions = mergeUniqueCaseInsensitive(
    vocabulary.cautionDietaryFactors,
    details.dietaryFactors
      .filter((item) => item.valence === 'caution')
      .map((item) => item.label),
  );

  const setTimeMode = (nextMode: TimeMode) => {
    setValidationError((current) =>
      current?.field === 'endTime' ? null : current,
    );
    setDetails((prev) => {
      if (nextMode === 'approximate') {
        return {
          ...prev,
          timeMode: nextMode,
          approximateTime: prev.approximateTime ?? 'morning',
        };
      }
      return {
        ...prev,
        timeMode: nextMode,
        startTime: prev.startTime ?? formatTimeHHMM(clock.now()),
      };
    });
  };

  const setDurationMode = (nextMode: DurationMode) => {
    setValidationError((current) =>
      current && (current.field === 'endDate' || current.field === 'endTime')
        ? null
        : current,
    );
    if (nextMode === 'ongoing') {
      setDetails((prev) => ({
        ...prev,
        durationMode: 'ongoing',
        isOngoing: true,
        durationLabel: undefined,
      }));
    } else {
      setDetails((prev) => ({
        ...prev,
        durationMode: 'milestone',
        isOngoing: false,
      }));
    }
    setEndDate('');
    setEndTime('');
  };

  const setOngoingStatus = (stillOngoing: boolean) => {
    setValidationError((current) =>
      current && (current.field === 'endDate' || current.field === 'endTime')
        ? null
        : current,
    );
    if (stillOngoing) {
      setDetails((prev) => ({ ...prev, isOngoing: true }));
      setEndDate('');
      setEndTime('');
    } else {
      setDetails((prev) => ({ ...prev, isOngoing: false }));
      if (!endDate.trim()) {
        const now = clock.now();
        setEndDate(formatDateKey(now));
        setEndTime(formatTimeHHMM(now));
      }
    }
  };

  const toggleBodyRegion = (region: string) => {
    setDetails((prev) => {
      const exists = prev.bodyRegions.some(
        (item) => item.region.toLowerCase() === region.toLowerCase(),
      );
      if (exists) {
        return {
          ...prev,
          bodyRegions: prev.bodyRegions.filter(
            (item) => item.region.toLowerCase() !== region.toLowerCase(),
          ),
        };
      }
      return {
        ...prev,
        bodyRegions: [...prev.bodyRegions, { region }],
      };
    });
  };

  const handleAddCustomRegion = () => {
    const trimmed = customRegion.trim();
    if (!trimmed) {
      return;
    }
    const canonical =
      vocabulary.bodyRegions.find(
        (item) => item.toLowerCase() === trimmed.toLowerCase(),
      ) ?? trimmed;
    setDetails((prev) => {
      const exists = prev.bodyRegions.some(
        (item) => item.region.toLowerCase() === canonical.toLowerCase(),
      );
      if (exists) {
        return prev;
      }
      return {
        ...prev,
        bodyRegions: [...prev.bodyRegions, { region: canonical }],
      };
    });
    setCustomRegion('');
  };

  const updateBodyRegionSide = (region: string, side: BodySide) => {
    setDetails((prev) => ({
      ...prev,
      bodyRegions: prev.bodyRegions.map((item) => {
        if (item.region !== region) {
          return item;
        }
        return {
          ...item,
          side: item.side === side ? undefined : side,
        };
      }),
    }));
  };

  const updateBodyRegionNote = (region: string, symptomNote: string) => {
    setDetails((prev) => ({
      ...prev,
      bodyRegions: prev.bodyRegions.map((item) =>
        item.region === region ? { ...item, symptomNote } : item,
      ),
    }));
  };

  const toggleStringInList = (
    key: 'triggers' | 'functionalImpacts',
    value: string,
  ) => {
    setDetails((prev) => {
      const current = prev[key];
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [key]: next };
    });
  };

  const hasDietaryFactor = (label: string, valence: DietaryFactorValence) =>
    details.dietaryFactors.some(
      (item) => item.valence === valence && item.label === label,
    );

  const toggleDietaryFactor = (label: string, valence: DietaryFactorValence) => {
    setDetails((prev) => {
      const exists = prev.dietaryFactors.some(
        (item) => item.valence === valence && item.label === label,
      );
      return {
        ...prev,
        dietaryFactors: exists
          ? prev.dietaryFactors.filter(
              (item) => !(item.valence === valence && item.label === label),
            )
          : [...prev.dietaryFactors, { label, valence }],
      };
    });
  };

  const selectRecoveryLevel = (level: RecoveryLevel) => {
    setDetails((prev) => {
      if (prev.recovery?.level === level) {
        return { ...prev, recovery: undefined };
      }
      return {
        ...prev,
        recovery: {
          level,
          environment: prev.recovery?.environment,
          notes: prev.recovery?.notes,
        },
      };
    });
  };

  const chipClasses = (selected: boolean) =>
    `min-h-12 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      selected
        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
        : 'app-surface-card hover:opacity-90'
    }`;

  const cautionChipClasses = (selected: boolean) =>
    `min-h-12 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      selected
        ? 'border-orange-700 bg-orange-700 text-white dark:border-orange-400 dark:bg-orange-400 dark:text-slate-950'
        : 'app-surface-card hover:opacity-90'
    }`;

  const helpfulChipClasses = (selected: boolean) =>
    `min-h-12 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      selected
        ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-slate-950'
        : 'app-surface-card hover:opacity-90'
    }`;

  const heading = mode === 'create' ? 'New Episode' : 'Edit Episode';
  const activeError = validationError?.message ?? saveError;
  const isMultiDayPreview =
    isEndedOngoing &&
    Boolean(details.date && endDate.trim() && endDate.trim() > details.date);
  const previewDaySpan = isMultiDayPreview
    ? getCalendarDaySpan(details.date, endDate.trim())
    : 1;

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
              id={alertId}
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

            {episode?.presetLabel && (
              <p className="text-xs font-medium app-text-secondary">
                From Preset: <span className="font-semibold">{episode.presetLabel}</span>
              </p>
            )}

            <section className="app-surface-card space-y-4 rounded-2xl border p-4">
              <h2 className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                Timing
              </h2>

              <div className="space-y-1">
                <label htmlFor="episode-date" className="block text-sm font-semibold">
                  Date
                </label>
                <input
                  id="episode-date"
                  type="date"
                  value={details.date}
                  aria-invalid={validationError?.field === 'date' ? true : undefined}
                  aria-describedby={
                    validationError?.field === 'date' ? alertId : undefined
                  }
                  onChange={(event) => {
                    const nextDate = event.target.value;
                    setDetails((prev) => ({ ...prev, date: nextDate }));
                    if (
                      validationError?.field === 'date' ||
                      validationError?.field === 'endDate' ||
                      validationError?.field === 'endTime'
                    ) {
                      setValidationError(null);
                    }
                  }}
                  className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">Time mode</legend>
                <div className="grid grid-cols-3 gap-2">
                  {TIME_MODES.map((option) => {
                    const selected = details.timeMode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setTimeMode(option.value)}
                        className={chipClasses(selected)}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {details.timeMode === 'exact' && (
                <div className="space-y-1">
                  <label
                    htmlFor="episode-start-time"
                    className="block text-sm font-semibold"
                  >
                    Time
                  </label>
                  <input
                    id="episode-start-time"
                    type="time"
                    value={details.startTime ?? ''}
                    onChange={(event) => {
                      setDetails((prev) => ({
                        ...prev,
                        startTime: event.target.value,
                      }));
                      if (validationError?.field === 'endTime') {
                        setValidationError(null);
                      }
                    }}
                    className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                  />
                </div>
              )}

              {details.timeMode === 'range' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="episode-range-start"
                        className="block text-sm font-semibold"
                      >
                        Start time
                      </label>
                      <input
                        id="episode-range-start"
                        type="time"
                        value={details.startTime ?? ''}
                        onChange={(event) =>
                          setDetails((prev) => ({
                            ...prev,
                            startTime: event.target.value,
                          }))
                        }
                        className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="episode-range-end"
                        className="block text-sm font-semibold"
                      >
                        End time
                      </label>
                      <input
                        id="episode-range-end"
                        type="time"
                        value={details.endTime ?? ''}
                        onChange={(event) =>
                          setDetails((prev) => ({
                            ...prev,
                            endTime: event.target.value,
                          }))
                        }
                        className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                      />
                    </div>
                  </div>
                  {isOvernightRange(details.startTime, details.endTime) && (
                    <p className="text-xs font-medium app-text-secondary">
                      Ends next day (overnight range).
                    </p>
                  )}
                </div>
              )}

              {details.timeMode === 'approximate' && (
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold">
                    Approximate time of day
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {APPROXIMATE_TIME_ORDER.map((timeKey) => {
                      const selected = details.approximateTime === timeKey;
                      return (
                        <button
                          key={timeKey}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setDetails((prev) => ({
                              ...prev,
                              approximateTime: timeKey,
                            }))
                          }
                          className={chipClasses(selected)}
                        >
                          {APPROXIMATE_TIME_LABELS[timeKey]}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </section>

            <section className="app-surface-card space-y-4 rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Duration
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={durationMode === 'milestone'}
                    onClick={() => setDurationMode('milestone')}
                    className={chipClasses(durationMode === 'milestone')}
                  >
                    Milestone
                  </button>
                  <button
                    type="button"
                    aria-pressed={durationMode === 'ongoing'}
                    onClick={() => setDurationMode('ongoing')}
                    className={chipClasses(durationMode === 'ongoing')}
                  >
                    Ongoing
                  </button>
                </div>
              </fieldset>

              {durationMode === 'milestone' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {DURATION_MILESTONE_SUGGESTIONS.map((milestone) => {
                      const selected = details.durationLabel === milestone;
                      return (
                        <button
                          key={milestone}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setDetails((prev) => ({
                              ...prev,
                              durationLabel: selected ? undefined : milestone,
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
                      Custom duration milestone (optional)
                    </label>
                    <input
                      id={durationInputId}
                      type="text"
                      value={details.durationLabel ?? ''}
                      onChange={(event) =>
                        setDetails((prev) => ({
                          ...prev,
                          durationLabel: event.target.value,
                        }))
                      }
                      placeholder="e.g., Until seated warmly"
                      className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-semibold">
                      Ongoing status
                    </legend>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        aria-pressed={isOngoing}
                        onClick={() => setOngoingStatus(true)}
                        className={chipClasses(isOngoing)}
                      >
                        Still Ongoing
                      </button>
                      <button
                        type="button"
                        aria-pressed={!isOngoing}
                        onClick={() => setOngoingStatus(false)}
                        className={chipClasses(!isOngoing)}
                      >
                        Ended
                      </button>
                    </div>
                  </fieldset>

                  {isOngoing ? (
                    <p className="text-xs app-text-secondary">
                      Appears in the active Ongoing flare banner on Home until
                      marked Ended or Recovered.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <label
                            htmlFor={endDateInputId}
                            className="block text-sm font-semibold"
                          >
                            End date
                          </label>
                          <input
                            id={endDateInputId}
                            type="date"
                            value={endDate}
                            aria-invalid={
                              validationError?.field === 'endDate'
                                ? true
                                : undefined
                            }
                            aria-describedby={
                              validationError?.field === 'endDate'
                                ? alertId
                                : undefined
                            }
                            onChange={(event) => {
                              setEndDate(event.target.value);
                              if (
                                validationError?.field === 'endDate' ||
                                validationError?.field === 'endTime'
                              ) {
                                setValidationError(null);
                              }
                            }}
                            className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={endTimeInputId}
                            className="block text-sm font-semibold"
                          >
                            End time
                          </label>
                          <input
                            id={endTimeInputId}
                            type="time"
                            value={endTime}
                            aria-invalid={
                              validationError?.field === 'endTime'
                                ? true
                                : undefined
                            }
                            aria-describedby={
                              validationError?.field === 'endTime'
                                ? alertId
                                : undefined
                            }
                            onChange={(event) => {
                              setEndTime(event.target.value);
                              if (
                                validationError?.field === 'endTime' ||
                                validationError?.field === 'endDate'
                              ) {
                                setValidationError(null);
                              }
                            }}
                            className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                          />
                        </div>
                      </div>
                      {isMultiDayPreview && (
                        <p className="text-xs font-medium app-text-secondary">
                          Spans {previewDaySpan} days ({details.date} →{' '}
                          {endDate.trim()})
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="app-surface-card space-y-5 rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Severity
                </legend>
                <div className="flex flex-wrap gap-2">
                  {SEVERITY_ORDER.map((severity) => {
                    const selected = details.severity === severity;
                    const display = SEVERITY_DISPLAY[severity];
                    return (
                      <button
                        key={severity}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setDetails((prev) => ({ ...prev, severity }))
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
                  Progression
                </legend>
                <div className="flex flex-wrap gap-2">
                  {PROGRESSION_ORDER.map((progression) => {
                    const selected = details.progression === progression;
                    const display = PROGRESSION_DISPLAY[progression];
                    return (
                      <button
                        key={progression}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setDetails((prev) => ({ ...prev, progression }))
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
                  Body Regions
                </legend>
                <div className="flex flex-wrap gap-2">
                  {regionOptions.map((region) => {
                    const selected = details.bodyRegions.some(
                      (item) => item.region.toLowerCase() === region.toLowerCase(),
                    );
                    return (
                      <button
                        key={region}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleBodyRegion(region)}
                        className={chipClasses(selected)}
                      >
                        {region}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Other Body Region"
                  value={customRegion}
                  onChange={(event) => setCustomRegion(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleAddCustomRegion();
                    }
                  }}
                  placeholder="+ Other region (e.g., Neck)"
                  className="app-surface-card min-h-12 flex-1 rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                />
                <button
                  type="button"
                  onClick={handleAddCustomRegion}
                  className="app-surface-card inline-flex min-h-12 cursor-pointer items-center gap-1 rounded-xl border px-4 text-sm font-semibold transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Add
                </button>
              </div>

              {details.bodyRegions.length > 0 && (
                <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                  {details.bodyRegions.map((item) => (
                    <div
                      key={item.region}
                      className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">
                          {item.region}
                        </span>
                        <div
                          className="flex gap-1.5"
                          role="group"
                          aria-label={`${item.region} side`}
                        >
                          {BODY_SIDES.map((side) => {
                            const selected = item.side === side;
                            return (
                              <button
                                key={side}
                                type="button"
                                aria-pressed={selected}
                                onClick={() =>
                                  updateBodyRegionSide(item.region, side)
                                }
                                className={`min-h-12 min-w-12 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 ${
                                  selected
                                    ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                                    : 'app-surface-card hover:opacity-90'
                                }`}
                              >
                                {BODY_SIDE_LABELS[side]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <input
                        type="text"
                        aria-label={`${item.region} symptom note`}
                        value={item.symptomNote ?? ''}
                        onChange={(event) =>
                          updateBodyRegionNote(item.region, event.target.value)
                        }
                        placeholder={`Short note for ${item.region} (optional)`}
                        className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="app-surface-card rounded-2xl border p-4">
              <EnvironmentPicker
                idPrefix="episode-env"
                legend="Environment"
                places={vocabulary.environmentPlaces}
                exposures={vocabulary.environmentExposures}
                value={details.environment}
                onChange={(environment) =>
                  setDetails((prev) => ({ ...prev, environment }))
                }
              />
            </section>

            <section className="app-surface-card rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Triggers
                </legend>
                <div className="flex flex-wrap gap-2">
                  {triggerOptions.map((trigger) => {
                    const selected = details.triggers.includes(trigger);
                    return (
                      <button
                        key={trigger}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleStringInList('triggers', trigger)}
                        className={chipClasses(selected)}
                      >
                        {trigger}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </section>

            <section className="app-surface-card space-y-3 rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Functional Impact
                </legend>
                <div className="flex flex-wrap gap-2">
                  {impactOptions.map((impact) => {
                    const selected = details.functionalImpacts.includes(impact);
                    return (
                      <button
                        key={impact}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          toggleStringInList('functionalImpacts', impact)
                        }
                        className={chipClasses(selected)}
                      >
                        {impact}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="space-y-1">
                <label
                  htmlFor="episode-functional-notes"
                  className="block text-xs font-medium app-text-secondary"
                >
                  Functional Impact notes (optional)
                </label>
                <textarea
                  id="episode-functional-notes"
                  rows={2}
                  value={details.functionalNotes ?? ''}
                  onChange={(event) =>
                    setDetails((prev) => ({
                      ...prev,
                      functionalNotes: event.target.value,
                    }))
                  }
                  placeholder="Describe concrete limitations (e.g., needed handrail on stairs)"
                  className="app-surface-card w-full rounded-xl border px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                />
              </div>
            </section>

            <section className="app-surface-card space-y-4 rounded-2xl border p-4">
              <h2 className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                Dietary Factors
              </h2>

              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Helpful Dietary Factors
                </legend>
                <div className="flex flex-wrap gap-2">
                  {helpfulDietOptions.map((factor) => {
                    const selected = hasDietaryFactor(factor, 'helpful');
                    return (
                      <button
                        key={factor}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDietaryFactor(factor, 'helpful')}
                        className={helpfulChipClasses(selected)}
                      >
                        {factor}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-orange-800 dark:text-orange-300">
                  Caution Dietary Factors
                </legend>
                <div className="flex flex-wrap gap-2">
                  {cautionDietOptions.map((factor) => {
                    const selected = hasDietaryFactor(factor, 'caution');
                    return (
                      <button
                        key={factor}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDietaryFactor(factor, 'caution')}
                        className={cautionChipClasses(selected)}
                      >
                        {factor}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="space-y-1">
                <label
                  htmlFor="episode-food-notes"
                  className="block text-xs font-medium app-text-secondary"
                >
                  Dietary notes (optional)
                </label>
                <textarea
                  id="episode-food-notes"
                  rows={2}
                  value={details.foodNotes ?? ''}
                  onChange={(event) =>
                    setDetails((prev) => ({
                      ...prev,
                      foodNotes: event.target.value,
                    }))
                  }
                  placeholder="Food, drinks, or timing around this Episode"
                  className="app-surface-card w-full rounded-xl border px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                />
              </div>
            </section>

            <section className="app-surface-card space-y-4 rounded-2xl border p-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                  Recovery
                </legend>
                <div className="flex flex-wrap gap-2">
                  {RECOVERY_LEVEL_ORDER.map((level) => {
                    const selected = details.recovery?.level === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => selectRecoveryLevel(level)}
                        className={chipClasses(selected)}
                      >
                        {RECOVERY_LABELS[level]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {details.recovery && (
                <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
                  <EnvironmentPicker
                    idPrefix="recovery-env"
                    legend="Recovery Environment"
                    places={vocabulary.environmentPlaces}
                    exposures={vocabulary.environmentExposures}
                    value={details.recovery.environment}
                    onChange={(environment) =>
                      setDetails((prev) =>
                        prev.recovery
                          ? {
                              ...prev,
                              recovery: { ...prev.recovery, environment },
                            }
                          : prev,
                      )
                    }
                  />

                  <div className="space-y-1">
                    <label
                      htmlFor="episode-recovery-notes"
                      className="block text-xs font-medium app-text-secondary"
                    >
                      Recovery notes (optional)
                    </label>
                    <textarea
                      id="episode-recovery-notes"
                      rows={2}
                      value={details.recovery.notes ?? ''}
                      onChange={(event) =>
                        setDetails((prev) =>
                          prev.recovery
                            ? {
                                ...prev,
                                recovery: {
                                  ...prev.recovery,
                                  notes: event.target.value,
                                },
                              }
                            : prev,
                        )
                      }
                      placeholder="What helped symptoms ease (e.g., sleep, warm-up movement)"
                      className="app-surface-card w-full rounded-xl border px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                    />
                  </div>
                </div>
              )}
            </section>

            <section className="app-surface-card space-y-1.5 rounded-2xl border p-4">
              <label
                htmlFor="episode-private-notes"
                className="block text-sm font-bold tracking-wide uppercase app-text-secondary"
              >
                Private Notes
              </label>
              <p className="text-xs app-text-secondary">
                Hidden from Clinical Reports by default.
              </p>
              <textarea
                id="episode-private-notes"
                rows={3}
                value={details.notes ?? ''}
                onChange={(event) =>
                  setDetails((prev) => ({ ...prev, notes: event.target.value }))
                }
                placeholder="Additional context or personal observations"
                className="app-surface-card w-full rounded-xl border px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
              />
            </section>

            {mode === 'edit' && episode && onDelete && (
              <div className="pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500 px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-rose-600 dark:text-rose-300 dark:hover:bg-rose-950/50"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                  Delete Episode
                </button>
              </div>
            )}
          </form>
        </div>
      </dialog>

      <ConfirmDialog
        open={showDiscardConfirm}
        title="Discard unsaved changes?"
        description="Your edits to this Episode have not been saved yet."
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
        title="Delete this Episode permanently?"
        description="This will remove the Episode from your local device storage."
        confirmLabel="Delete Episode"
        cancelLabel="Cancel"
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  );
}
