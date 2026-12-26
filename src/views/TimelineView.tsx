import { Activity, BookOpen, Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ProgressionBadge } from '../components/ProgressionBadge';
import { SEVERITY_DISPLAY, SeverityBadge } from '../components/SeverityBadge';
import {
  formatEnvironmentSummary,
  formatEpisodeDurationSummary,
  formatEpisodeTiming,
  getEpisodeCardTitle,
  isActiveOngoingEpisode,
  isMultiDayEpisode,
  RECOVERY_LABELS,
} from '../domain/episodes';
import { mergeTimelineItems } from '../domain/journalEntries';
import {
  formatBodyRegions,
  type DietaryFactor,
  type Episode,
  type JournalEntry,
} from '../domain/types';

function DietaryFactorBadges({ factors }: { factors: DietaryFactor[] }) {
  if (factors.length === 0) {
    return null;
  }
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {factors.map((factor) => {
        const isHelpful = factor.valence === 'helpful';
        return (
          <span
            key={`${factor.valence}-${factor.label}`}
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              isHelpful
                ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-orange-400 bg-orange-50 text-orange-900 dark:border-orange-700 dark:bg-orange-950/60 dark:text-orange-200'
            }`}
          >
            {isHelpful ? 'Helpful' : 'Caution'}: {factor.label}
          </span>
        );
      })}
    </div>
  );
}

type TimelineFilter = 'all' | 'episodes' | 'journal' | 'drafts';

interface TimelineViewProps {
  episodes: Episode[];
  journalEntries: JournalEntry[];
  todayDateKey: string;
  isLoading: boolean;
  canCreateJournal: boolean;
  onEditEpisode: (episode: Episode) => void;
  onMarkReviewed: (episodeId: string) => void;
  onCreateJournalEntry: () => void;
  onEditJournalEntry: (entry: JournalEntry) => void;
}

export function TimelineView({
  episodes,
  journalEntries,
  todayDateKey,
  isLoading,
  canCreateJournal,
  onEditEpisode,
  onMarkReviewed,
  onCreateJournalEntry,
  onEditJournalEntry,
}: TimelineViewProps) {
  const [filter, setFilter] = useState<TimelineFilter>('all');

  const draftCount = useMemo(
    () => episodes.filter((episode) => episode.isDraft).length,
    [episodes],
  );
  const allItems = useMemo(
    () => mergeTimelineItems(episodes, journalEntries),
    [episodes, journalEntries],
  );
  const visibleItems = useMemo(() => {
    switch (filter) {
      case 'episodes':
        return allItems.filter((item) => item.kind === 'episode');
      case 'journal':
        return allItems.filter((item) => item.kind === 'journal');
      case 'drafts':
        return allItems.filter(
          (item) => item.kind === 'episode' && item.record.isDraft,
        );
      default:
        return allItems;
    }
  }, [allItems, filter]);

  const filterButtonClasses = (active: boolean) =>
    `min-h-12 min-w-12 cursor-pointer rounded-xl border px-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      active
        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
        : 'app-surface-card app-text-secondary hover:opacity-90'
    }`;

  const emptyMessage =
    filter === 'drafts'
      ? 'All caught up — no Draft Episodes need details.'
      : filter === 'episodes'
        ? 'No Episodes recorded yet.'
        : filter === 'journal'
          ? 'No Journal Entries recorded yet.'
          : 'No Episodes recorded yet. Tap a Preset on Home to capture your first Draft Episode, or add a Journal Entry.';

  return (
    <section aria-labelledby="timeline-heading" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="timeline-heading" className="text-base font-semibold">
            Timeline
          </h2>
          <p className="text-sm app-text-secondary">
            Chronological record of Episodes and Journal Entries. Tap any card
            to edit.
          </p>
        </div>

        <button
          type="button"
          disabled={!canCreateJournal}
          onClick={onCreateJournalEntry}
          className="inline-flex min-h-12 min-w-12 cursor-pointer items-center gap-1.5 rounded-xl border border-sky-700 bg-sky-50 px-3.5 text-sm font-semibold text-sky-900 transition hover:bg-sky-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-sky-400 dark:bg-sky-950/50 dark:text-sky-200 dark:hover:bg-sky-950/80"
        >
          <BookOpen aria-hidden="true" className="h-4 w-4" />
          New Journal Entry
        </button>
      </div>

      {!isLoading && allItems.length > 0 && (
        <div
          role="group"
          aria-label="Timeline filter"
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          <button
            type="button"
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
            className={filterButtonClasses(filter === 'all')}
          >
            All ({allItems.length})
          </button>
          <button
            type="button"
            aria-pressed={filter === 'episodes'}
            onClick={() => setFilter('episodes')}
            className={filterButtonClasses(filter === 'episodes')}
          >
            Episodes ({episodes.length})
          </button>
          <button
            type="button"
            aria-pressed={filter === 'journal'}
            onClick={() => setFilter('journal')}
            className={filterButtonClasses(filter === 'journal')}
          >
            Journal ({journalEntries.length})
          </button>
          <button
            type="button"
            aria-pressed={filter === 'drafts'}
            onClick={() => setFilter('drafts')}
            className={filterButtonClasses(filter === 'drafts')}
          >
            Needs details ({draftCount})
          </button>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm app-text-secondary">Loading timeline…</p>
      ) : allItems.length === 0 || visibleItems.length === 0 ? (
        <div className="app-surface-card rounded-xl border p-5 text-sm app-text-secondary">
          {emptyMessage}
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleItems.map((item) => {
            if (item.kind === 'journal') {
              const entry = item.record;
              const timing = formatEpisodeTiming(entry);

              return (
                <li
                  key={`journal-${entry.id}`}
                  className="app-surface-card relative overflow-hidden rounded-xl border border-l-4 border-l-sky-600 shadow-xs transition hover:bg-slate-50/70 dark:border-l-sky-400 dark:hover:bg-slate-800/40"
                >
                  <div className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="text-base font-semibold leading-snug">
                          <button
                            type="button"
                            onClick={() => onEditJournalEntry(entry)}
                            className="cursor-pointer text-left after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                          >
                            Journal Entry
                            <span className="sr-only">
                              {' '}
                              — {entry.date}
                              {timing ? `, ${timing}` : ''}
                            </span>
                          </button>
                        </h3>
                        <p className="text-xs app-text-secondary">
                          <span>{entry.date}</span>
                          {timing ? <span> · {timing}</span> : null}
                        </p>
                      </div>

                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-400 bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-950 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-200">
                        <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
                        Journal
                      </span>
                    </div>

                    <p className="mt-2 whitespace-pre-line break-words text-sm">
                      {entry.content}
                    </p>

                    <DietaryFactorBadges factors={entry.dietaryFactors} />

                    {entry.foodNotes && (
                      <p className="mt-1.5 text-xs app-text-secondary">
                        <span className="font-medium">Dietary notes:</span>{' '}
                        {entry.foodNotes}
                      </p>
                    )}
                  </div>
                </li>
              );
            }

            const episode = item.record;
            const accent = SEVERITY_DISPLAY[episode.severity].accentClasses;
            const regions = formatBodyRegions(episode.bodyRegions);
            const heading = getEpisodeCardTitle(episode);
            const timing = formatEpisodeTiming(episode);
            const durationSummary = formatEpisodeDurationSummary(
              episode,
              todayDateKey,
            );
            const isActiveOngoing = isActiveOngoingEpisode(episode);
            const isMultiDay = isMultiDayEpisode(episode, todayDateKey);
            const environmentSummary = formatEnvironmentSummary(
              episode.environment,
            );
            const recoveryEnvironmentSummary = formatEnvironmentSummary(
              episode.recovery?.environment,
            );
            const showPresetSubtitle =
              !episode.isDraft &&
              Boolean(episode.presetLabel) &&
              episode.presetLabel !== heading;
            const showBodyRegionsLine =
              regions.length > 0 && heading !== regions;

            return (
              <li
                key={`episode-${episode.id}`}
                className={`app-surface-card relative overflow-hidden rounded-xl border border-l-4 ${accent} ${
                  isActiveOngoing
                    ? 'ring-1 ring-amber-400/70 dark:ring-amber-500/60'
                    : ''
                } shadow-xs transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40`}
              >
                <div className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold leading-snug">
                        <button
                          type="button"
                          onClick={() => onEditEpisode(episode)}
                          className="cursor-pointer text-left after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                        >
                          {heading}
                        </button>
                      </h3>
                      {showPresetSubtitle && (
                        <p className="text-xs font-medium app-text-secondary">
                          Preset: {episode.presetLabel}
                        </p>
                      )}
                      <p className="text-xs app-text-secondary">
                        <span>{episode.date}</span>
                        {timing ? <span> · {timing}</span> : null}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {episode.isDraft && (
                        <span className="inline-flex items-center rounded-full border border-indigo-400 bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-950 dark:border-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200">
                          Needs details
                        </span>
                      )}
                      {isActiveOngoing && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-950 dark:border-amber-600 dark:bg-amber-950/80 dark:text-amber-200">
                          <Activity aria-hidden="true" className="h-3.5 w-3.5" />
                          Ongoing
                        </span>
                      )}
                      {isMultiDay && (
                        <span className="inline-flex items-center rounded-full border border-amber-400 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                          Multi-day
                        </span>
                      )}
                      <SeverityBadge severity={episode.severity} />
                      <ProgressionBadge progression={episode.progression} />
                    </div>
                  </div>

                  {durationSummary && (
                    <p className="mt-2 text-sm app-text-secondary">
                      <span className="font-medium">Duration:</span>{' '}
                      {durationSummary}
                    </p>
                  )}

                  {showBodyRegionsLine && (
                    <p className="mt-1 text-sm app-text-secondary">
                      <span className="font-medium">Body Regions:</span>{' '}
                      {regions}
                    </p>
                  )}

                  {environmentSummary && (
                    <p className="mt-1 text-sm app-text-secondary">
                      <span className="font-medium">Environment:</span>{' '}
                      {environmentSummary}
                    </p>
                  )}

                  {episode.triggers.length > 0 && (
                    <p className="mt-1 text-sm app-text-secondary">
                      <span className="font-medium">Triggers:</span>{' '}
                      {episode.triggers.join(', ')}
                    </p>
                  )}

                  <DietaryFactorBadges factors={episode.dietaryFactors} />

                  {episode.recovery && (
                    <p className="mt-1.5 text-sm app-text-secondary">
                      <span className="font-medium">Recovery:</span>{' '}
                      {RECOVERY_LABELS[episode.recovery.level]}
                      {recoveryEnvironmentSummary
                        ? ` — ${recoveryEnvironmentSummary}`
                        : ''}
                    </p>
                  )}
                </div>

                {episode.isDraft && (
                  <div className="relative z-10 border-t border-[var(--border-subtle)] px-4 py-2">
                    <button
                      type="button"
                      onClick={() => onMarkReviewed(episode.id)}
                      className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-400 bg-indigo-50 px-3.5 text-sm font-semibold text-indigo-950 transition hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200 dark:hover:bg-indigo-950/80"
                    >
                      <Check aria-hidden="true" className="h-4 w-4" />
                      Mark reviewed
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
