import { Check } from 'lucide-react';
import { useState } from 'react';
import { ProgressionBadge } from '../components/ProgressionBadge';
import { SEVERITY_DISPLAY, SeverityBadge } from '../components/SeverityBadge';
import {
  formatEnvironmentSummary,
  formatEpisodeTiming,
  getEpisodeCardTitle,
  RECOVERY_LABELS,
} from '../domain/episodes';
import { formatBodyRegions, type Episode } from '../domain/types';

type TimelineFilter = 'all' | 'drafts';

interface TimelineViewProps {
  episodes: Episode[];
  isLoading: boolean;
  onEditEpisode: (episode: Episode) => void;
  onMarkReviewed: (episodeId: string) => void;
}

export function TimelineView({
  episodes,
  isLoading,
  onEditEpisode,
  onMarkReviewed,
}: TimelineViewProps) {
  const [filter, setFilter] = useState<TimelineFilter>('all');

  const draftCount = episodes.filter((episode) => episode.isDraft).length;
  const visibleEpisodes =
    filter === 'drafts'
      ? episodes.filter((episode) => episode.isDraft)
      : episodes;

  const filterButtonClasses = (active: boolean) =>
    `min-h-12 flex-1 cursor-pointer rounded-xl border px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      active
        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
        : 'app-surface-card app-text-secondary hover:opacity-90'
    }`;

  return (
    <section aria-labelledby="timeline-heading" className="space-y-4">
      <div>
        <h2 id="timeline-heading" className="text-base font-semibold">
          Timeline
        </h2>
        <p className="text-sm app-text-secondary">
          Chronological record of captured Episodes. Tap an Episode to edit
          details.
        </p>
      </div>

      {!isLoading && episodes.length > 0 && (
        <div
          role="group"
          aria-label="Timeline filter"
          className="flex gap-2"
        >
          <button
            type="button"
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
            className={filterButtonClasses(filter === 'all')}
          >
            All ({episodes.length})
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
      ) : episodes.length === 0 ? (
        <div className="app-surface-card rounded-xl border p-5 text-sm app-text-secondary">
          No Episodes recorded yet. Tap a Preset on Home to capture your first
          Draft Episode.
        </div>
      ) : visibleEpisodes.length === 0 ? (
        <div className="app-surface-card rounded-xl border p-5 text-sm app-text-secondary">
          All caught up — no Draft Episodes need details.
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleEpisodes.map((episode) => {
            const accent = SEVERITY_DISPLAY[episode.severity].accentClasses;
            const regions = formatBodyRegions(episode.bodyRegions);
            const heading = getEpisodeCardTitle(episode);
            const timing = formatEpisodeTiming(episode);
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
                key={episode.id}
                className={`app-surface-card relative overflow-hidden rounded-xl border border-l-4 ${accent} shadow-xs transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40`}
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
                      <SeverityBadge severity={episode.severity} />
                      <ProgressionBadge progression={episode.progression} />
                    </div>
                  </div>

                  {showBodyRegionsLine && (
                    <p className="mt-2 text-sm app-text-secondary">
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

                  {episode.dietaryFactors.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {episode.dietaryFactors.map((factor) => {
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
                  )}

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
