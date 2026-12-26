import { Activity, CheckCircle2, Square, TrendingUp } from 'lucide-react';
import {
  formatEpisodeTiming,
  getCalendarDaySpan,
  getEpisodeCardTitle,
} from '../domain/episodes';
import { formatBodyRegions, type Episode } from '../domain/types';
import type { OngoingEpisodeAction } from '../store/localStore';
import { ProgressionBadge } from './ProgressionBadge';
import { SeverityBadge } from './SeverityBadge';

interface OngoingFlaresBannerProps {
  ongoingEpisodes: Episode[];
  todayDateKey: string;
  busyEpisodeId: string | null;
  onAction: (episodeId: string, action: OngoingEpisodeAction) => void;
  onEditEpisode: (episode: Episode) => void;
}

export function OngoingFlaresBanner({
  ongoingEpisodes,
  todayDateKey,
  busyEpisodeId,
  onAction,
  onEditEpisode,
}: OngoingFlaresBannerProps) {
  if (ongoingEpisodes.length === 0) {
    return null;
  }

  const heading =
    ongoingEpisodes.length === 1
      ? 'Active Ongoing Flare'
      : `Active Ongoing Flares (${ongoingEpisodes.length})`;

  return (
    <section
      aria-labelledby="ongoing-flares-heading"
      className="space-y-3 rounded-2xl border-2 border-amber-500 bg-amber-50/80 p-4 dark:border-amber-500/80 dark:bg-amber-950/35"
    >
      <div className="flex items-center gap-2">
        <Activity
          aria-hidden="true"
          className="h-5 w-5 shrink-0 text-amber-800 dark:text-amber-300"
        />
        <h2
          id="ongoing-flares-heading"
          className="text-base font-bold text-amber-950 dark:text-amber-100"
        >
          {heading}
        </h2>
      </div>

      <ul className="space-y-3">
        {ongoingEpisodes.map((episode) => {
          const cardTitle = getEpisodeCardTitle(episode);
          const timing = formatEpisodeTiming(episode);
          const regions = formatBodyRegions(episode.bodyRegions);
          const showBodyRegionsLine =
            regions.length > 0 && cardTitle !== regions;
          const showPresetSubtitle =
            !episode.isDraft &&
            Boolean(episode.presetLabel) &&
            episode.presetLabel !== cardTitle;
          const daySpan =
            todayDateKey > episode.date
              ? getCalendarDaySpan(episode.date, todayDateKey)
              : 1;
          const isBusy = busyEpisodeId === episode.id;
          const isWorsened = episode.progression === 'worsened';

          return (
            <li
              key={episode.id}
              className="app-surface-card space-y-3 rounded-xl border border-amber-400 p-3.5 shadow-xs dark:border-amber-700"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold leading-snug">
                    <button
                      type="button"
                      onClick={() => onEditEpisode(episode)}
                      className="inline-flex min-h-12 cursor-pointer items-center text-left underline decoration-amber-600/60 underline-offset-2 transition hover:decoration-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                    >
                      {cardTitle}
                    </button>
                  </h3>
                  {showPresetSubtitle && (
                    <p className="text-xs font-medium app-text-secondary">
                      Preset: {episode.presetLabel}
                    </p>
                  )}
                  <p className="text-xs app-text-secondary">
                    Started {episode.date}
                    {timing ? ` · ${timing}` : ''}
                    {daySpan > 1 ? ` · Day ${daySpan}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-950 dark:border-amber-600 dark:bg-amber-950/80 dark:text-amber-200">
                    <Activity aria-hidden="true" className="h-3.5 w-3.5" />
                    Ongoing
                  </span>
                  <SeverityBadge severity={episode.severity} />
                  <ProgressionBadge progression={episode.progression} />
                </div>
              </div>

              {showBodyRegionsLine && (
                <p className="text-sm app-text-secondary">
                  <span className="font-medium">Body Regions:</span> {regions}
                </p>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  aria-pressed={isWorsened}
                  onClick={() => onAction(episode.id, 'worsened')}
                  className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 text-xs font-semibold transition disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:text-sm ${
                    isWorsened
                      ? 'border-red-700 bg-red-700 text-white dark:border-red-400 dark:bg-red-400 dark:text-slate-950'
                      : 'border-red-400 bg-red-50 text-red-950 hover:bg-red-100 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-950/80'
                  }`}
                >
                  <TrendingUp
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0"
                  />
                  <span>
                    Worsened
                    <span className="sr-only"> — {cardTitle}</span>
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onAction(episode.id, 'ended')}
                  className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-500 bg-slate-100 px-2 text-xs font-semibold text-slate-950 transition hover:bg-slate-200 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:text-sm dark:border-slate-500 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Square aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Ended
                    <span className="sr-only"> — {cardTitle}</span>
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onAction(episode.id, 'recovered')}
                  className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-1 rounded-xl border border-emerald-600 bg-emerald-50 px-2 text-xs font-semibold text-emerald-950 transition hover:bg-emerald-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:text-sm dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-950/80"
                >
                  <CheckCircle2
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0"
                  />
                  <span>
                    Recovered
                    <span className="sr-only"> — {cardTitle}</span>
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
