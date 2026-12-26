import { formatDateKey, formatTimeHHMM } from './clock';
import {
  formatBodyRegions,
  type ApproximateTime,
  type DietaryFactor,
  type Environment,
  type Episode,
  type EpisodeBodyRegion,
  type Progression,
  type Recovery,
  type RecoveryLevel,
  type Severity,
  type TimeMode,
} from './types';

export interface EpisodeDetailsInput {
  date: string;
  timeMode: TimeMode;
  startTime?: string;
  endTime?: string;
  approximateTime?: ApproximateTime;
  severity: Severity;
  progression: Progression;
  bodyRegions: EpisodeBodyRegion[];
  environment?: Environment;
  triggers: string[];
  functionalImpacts: string[];
  functionalNotes?: string;
  dietaryFactors: DietaryFactor[];
  foodNotes?: string;
  recovery?: Recovery;
  notes?: string;
}

export const SEVERITY_ORDER: Severity[] = [
  'unafflicted',
  'very_slight',
  'slight',
  'moderate',
  'severe',
];

export const PROGRESSION_ORDER: Progression[] = [
  'new',
  'carry_over',
  'worsened',
  'improving',
  'unafflicted',
];

export const APPROXIMATE_TIME_ORDER: ApproximateTime[] = [
  'early_morning',
  'morning',
  'afternoon',
  'evening',
  'all_day',
];

export const APPROXIMATE_TIME_LABELS: Record<ApproximateTime, string> = {
  early_morning: 'Early Morning',
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  all_day: 'All Day',
};

const APPROXIMATE_TIME_SORT_ANCHORS: Record<ApproximateTime, string> = {
  early_morning: '06:00',
  morning: '09:00',
  afternoon: '14:00',
  evening: '19:00',
  all_day: '24:00',
};

export const RECOVERY_LEVEL_ORDER: RecoveryLevel[] = [
  'none',
  'worsened',
  'slight',
  'major',
  'full',
];

export const RECOVERY_LABELS: Record<RecoveryLevel, string> = {
  none: 'None',
  worsened: 'Worsened',
  slight: 'Slight',
  major: 'Major',
  full: 'Full Recovery',
};

export interface TimedRecord {
  date: string;
  timeMode: TimeMode;
  startTime?: string;
  approximateTime?: ApproximateTime;
  createdAt: string;
}

function getRecordSortTime(record: TimedRecord): string {
  if (record.timeMode === 'approximate') {
    return record.approximateTime
      ? APPROXIMATE_TIME_SORT_ANCHORS[record.approximateTime]
      : '';
  }
  return record.startTime ?? '';
}

export function compareRecordsReverseChronological(
  a: TimedRecord,
  b: TimedRecord,
): number {
  if (a.date !== b.date) {
    return b.date.localeCompare(a.date);
  }
  const timeA = getRecordSortTime(a);
  const timeB = getRecordSortTime(b);
  if (timeA !== timeB) {
    return timeB.localeCompare(timeA);
  }
  return b.createdAt.localeCompare(a.createdAt);
}

export function compareEpisodesReverseChronological(
  a: Episode,
  b: Episode,
): number {
  return compareRecordsReverseChronological(a, b);
}

export function isOvernightRange(
  startTime: string | undefined,
  endTime: string | undefined,
): boolean {
  return Boolean(startTime && endTime && endTime < startTime);
}

export function formatEpisodeTiming(
  episode: Pick<Episode, 'timeMode' | 'startTime' | 'endTime' | 'approximateTime'>,
): string {
  if (episode.timeMode === 'approximate') {
    return episode.approximateTime
      ? APPROXIMATE_TIME_LABELS[episode.approximateTime]
      : '';
  }
  if (episode.timeMode === 'range') {
    if (episode.startTime && episode.endTime) {
      const suffix = isOvernightRange(episode.startTime, episode.endTime)
        ? ' (next day)'
        : '';
      return `${episode.startTime}–${episode.endTime}${suffix}`;
    }
    if (episode.startTime) {
      return `${episode.startTime}–`;
    }
    return episode.endTime ? `–${episode.endTime}` : '';
  }
  return episode.startTime ?? '';
}

export function formatEnvironmentSummary(
  environment: Environment | undefined,
): string {
  if (!environment) {
    return '';
  }
  const mainParts: string[] = [];
  if (environment.place) {
    mainParts.push(environment.place);
  }
  if (environment.exposures.length > 0) {
    mainParts.push(environment.exposures.join(', '));
  }
  const base = mainParts.join(' — ');
  if (environment.detail) {
    return base ? `${base} (${environment.detail})` : environment.detail;
  }
  return base;
}

export function getEpisodeCardTitle(episode: Episode): string {
  if (episode.isDraft && episode.presetLabel) {
    return episode.presetLabel;
  }
  const regions = formatBodyRegions(episode.bodyRegions);
  if (regions.length > 0) {
    return regions;
  }
  if (episode.severity === 'unafflicted') {
    return 'Unafflicted Check-in';
  }
  return episode.presetLabel ?? 'Episode';
}

export function normalizeOptionalText(
  value: string | undefined,
): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function mergeUniqueCaseInsensitive(
  base: string[],
  extra: string[],
): string[] {
  const seen = new Set(base.map((item) => item.toLowerCase()));
  const merged = [...base];
  for (const item of extra) {
    const key = item.toLowerCase();
    if (item && !seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

export function normalizeStringList(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length > 0 && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function normalizeBodyRegions(
  regions: EpisodeBodyRegion[],
): EpisodeBodyRegion[] {
  const seen = new Set<string>();
  const result: EpisodeBodyRegion[] = [];
  for (const item of regions) {
    const region = item.region.trim();
    if (!region || seen.has(region.toLowerCase())) {
      continue;
    }
    seen.add(region.toLowerCase());
    const symptomNote = normalizeOptionalText(item.symptomNote);
    const normalized: EpisodeBodyRegion = { region };
    if (item.side) {
      normalized.side = item.side;
    }
    if (symptomNote) {
      normalized.symptomNote = symptomNote;
    }
    result.push(normalized);
  }
  return result;
}

export function normalizeDietaryFactors(
  factors: DietaryFactor[],
): DietaryFactor[] {
  const seen = new Set<string>();
  const result: DietaryFactor[] = [];
  for (const item of factors) {
    const label = item.label.trim();
    if (!label) {
      continue;
    }
    const key = `${item.valence}:${label.toLowerCase()}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push({ label, valence: item.valence });
  }
  return result;
}

export function normalizeEnvironment(
  environment: Environment | undefined,
): Environment | undefined {
  if (!environment) {
    return undefined;
  }
  const place = normalizeOptionalText(environment.place);
  const exposures = normalizeStringList(environment.exposures);
  const detail = normalizeOptionalText(environment.detail);
  if (!place && exposures.length === 0 && !detail) {
    return undefined;
  }
  const normalized: Environment = { exposures };
  if (place) {
    normalized.place = place;
  }
  if (detail) {
    normalized.detail = detail;
  }
  return normalized;
}

function normalizeRecovery(
  recovery: Recovery | undefined,
): Recovery | undefined {
  if (!recovery) {
    return undefined;
  }
  const normalized: Recovery = { level: recovery.level };
  const environment = normalizeEnvironment(recovery.environment);
  if (environment) {
    normalized.environment = environment;
  }
  const notes = normalizeOptionalText(recovery.notes);
  if (notes) {
    normalized.notes = notes;
  }
  return normalized;
}

export function normalizeEpisodeDetailsInput(
  input: EpisodeDetailsInput,
): EpisodeDetailsInput {
  const normalized: EpisodeDetailsInput = {
    date: input.date.trim(),
    timeMode: input.timeMode,
    severity: input.severity,
    progression: input.progression,
    bodyRegions: normalizeBodyRegions(input.bodyRegions),
    triggers: normalizeStringList(input.triggers),
    functionalImpacts: normalizeStringList(input.functionalImpacts),
    dietaryFactors: normalizeDietaryFactors(input.dietaryFactors),
  };

  if (input.timeMode === 'exact') {
    const startTime = normalizeOptionalText(input.startTime);
    if (startTime) {
      normalized.startTime = startTime;
    }
  } else if (input.timeMode === 'range') {
    const startTime = normalizeOptionalText(input.startTime);
    const endTime = normalizeOptionalText(input.endTime);
    if (startTime) {
      normalized.startTime = startTime;
    }
    if (endTime) {
      normalized.endTime = endTime;
    }
  } else if (input.approximateTime) {
    normalized.approximateTime = input.approximateTime;
  }

  const environment = normalizeEnvironment(input.environment);
  if (environment) {
    normalized.environment = environment;
  }
  const functionalNotes = normalizeOptionalText(input.functionalNotes);
  if (functionalNotes) {
    normalized.functionalNotes = functionalNotes;
  }
  const foodNotes = normalizeOptionalText(input.foodNotes);
  if (foodNotes) {
    normalized.foodNotes = foodNotes;
  }
  const recovery = normalizeRecovery(input.recovery);
  if (recovery) {
    normalized.recovery = recovery;
  }
  const notes = normalizeOptionalText(input.notes);
  if (notes) {
    normalized.notes = notes;
  }

  return normalized;
}

export function createDefaultEpisodeDetails(now: Date): EpisodeDetailsInput {
  return {
    date: formatDateKey(now),
    timeMode: 'exact',
    startTime: formatTimeHHMM(now),
    severity: 'moderate',
    progression: 'new',
    bodyRegions: [],
    triggers: [],
    functionalImpacts: [],
    dietaryFactors: [],
  };
}

export function createEpisodeDetailsFromEpisode(
  episode: Episode,
): EpisodeDetailsInput {
  return normalizeEpisodeDetailsInput({
    date: episode.date,
    timeMode: episode.timeMode,
    startTime: episode.startTime,
    endTime: episode.endTime,
    approximateTime: episode.approximateTime,
    severity: episode.severity,
    progression: episode.progression,
    bodyRegions: episode.bodyRegions,
    environment: episode.environment,
    triggers: episode.triggers,
    functionalImpacts: episode.functionalImpacts,
    functionalNotes: episode.functionalNotes,
    dietaryFactors: episode.dietaryFactors,
    foodNotes: episode.foodNotes,
    recovery: episode.recovery,
    notes: episode.notes,
  });
}
