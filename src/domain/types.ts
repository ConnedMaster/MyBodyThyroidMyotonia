export type Severity =
  | 'unafflicted'
  | 'very_slight'
  | 'slight'
  | 'moderate'
  | 'severe';

export type Progression =
  | 'new'
  | 'carry_over'
  | 'worsened'
  | 'improving'
  | 'unafflicted';

export type TimeMode = 'exact' | 'range' | 'approximate';

export type ApproximateTime =
  | 'early_morning'
  | 'morning'
  | 'afternoon'
  | 'evening'
  | 'all_day';

export type DurationMode = 'milestone' | 'ongoing';

export type BodySide = 'left' | 'right' | 'both';

export interface EpisodeBodyRegion {
  region: string;
  side?: BodySide;
  symptomNote?: string;
}

export interface Environment {
  place?: string;
  exposures: string[];
  detail?: string;
}

export type DietaryFactorValence = 'helpful' | 'caution';

export interface DietaryFactor {
  label: string;
  valence: DietaryFactorValence;
}

export type RecoveryLevel = 'none' | 'worsened' | 'slight' | 'major' | 'full';

export interface Recovery {
  level: RecoveryLevel;
  environment?: Environment;
  notes?: string;
}

export interface RescueMedication {
  name: string;
  dose?: string;
  takenAt?: string;
}

export interface Episode {
  id: string;
  createdAt: string;
  updatedAt: string;
  isDraft: boolean;
  presetLabel?: string;
  date: string;
  timeMode: TimeMode;
  startTime?: string;
  endTime?: string;
  approximateTime?: ApproximateTime;
  durationMode: DurationMode;
  durationLabel?: string;
  isOngoing: boolean;
  endedAt?: string;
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
  rescueMeds: RescueMedication[];
  notes?: string;
}

export interface Preset {
  id: string;
  label: string;
  order: number;
  defaultSeverity: Severity;
  defaultProgression: Progression;
  defaultDurationMode: DurationMode;
  defaultDurationLabel?: string;
  defaultBodyRegions: EpisodeBodyRegion[];
  defaultTriggers: string[];
  defaultEnvironment?: Environment;
  defaultRecoveryLevel?: RecoveryLevel;
}

export type BodyProfileFrequency =
  | 'most_often'
  | 'often'
  | 'situational'
  | 'less_often'
  | 'rare'
  | 'one_time';

export interface BodyProfileEntry {
  id: string;
  region: string;
  context: string;
  onsetAndTrigger: string;
  frequency: BodyProfileFrequency;
  updatedAt: string;
}

export interface VocabularySettings {
  id: 'default';
  bodyRegions: string[];
  environmentPlaces: string[];
  environmentExposures: string[];
  triggers: string[];
  functionalImpacts: string[];
  helpfulDietaryFactors: string[];
  cautionDietaryFactors: string[];
}

export interface AppMetadata {
  id: 'app';
  seededAt: string;
  lastModifiedAt?: string;
  lastBackupAt?: string;
}

export interface SeverityDisplay {
  label: string;
  badgeClasses: string;
  accentClasses: string;
}

export const SEVERITY_DISPLAY: Record<Severity, SeverityDisplay> = {
  unafflicted: {
    label: 'Unafflicted',
    badgeClasses:
      'bg-emerald-100 text-emerald-950 border-emerald-400 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700',
    accentClasses: 'border-l-emerald-600 dark:border-l-emerald-400',
  },
  very_slight: {
    label: 'Very Slight',
    badgeClasses:
      'bg-sky-100 text-sky-950 border-sky-400 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-700',
    accentClasses: 'border-l-sky-600 dark:border-l-sky-400',
  },
  slight: {
    label: 'Slight',
    badgeClasses:
      'bg-amber-100 text-amber-950 border-amber-400 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700',
    accentClasses: 'border-l-amber-500 dark:border-l-amber-400',
  },
  moderate: {
    label: 'Moderate',
    badgeClasses:
      'bg-orange-100 text-orange-950 border-orange-400 dark:bg-orange-950/70 dark:text-orange-200 dark:border-orange-700',
    accentClasses: 'border-l-orange-600 dark:border-l-orange-400',
  },
  severe: {
    label: 'Severe',
    badgeClasses:
      'bg-rose-100 text-rose-950 border-rose-400 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700',
    accentClasses: 'border-l-rose-600 dark:border-l-rose-400',
  },
};
