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
  rescueMedications: RescueMedication[];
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

export function formatBodyRegions(regions: EpisodeBodyRegion[]): string {
  return regions.map((item) => item.region).join(', ');
}
