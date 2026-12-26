import {
  normalizeBodyRegions,
  normalizeEnvironment,
  normalizeStringList,
} from './episodes';
import type {
  DurationMode,
  Environment,
  EpisodeBodyRegion,
  Preset,
  Progression,
  RecoveryLevel,
  Severity,
  VocabularySettings,
} from './types';

export interface PresetInput {
  label: string;
  defaultSeverity: Severity;
  defaultProgression: Progression;
  defaultDurationMode: DurationMode;
  defaultDurationLabel?: string;
  defaultBodyRegions: EpisodeBodyRegion[];
  defaultTriggers: string[];
  defaultEnvironment?: Environment;
  defaultRecoveryLevel?: RecoveryLevel;
}

export const DURATION_MILESTONE_SUGGESTIONS: string[] = [
  '<1 min',
  '1–5 min',
  '5–30 min',
  'Until back home',
  'Until sleep',
  'Until wake up / morning',
  'Worsened',
];

export type VocabularyCategory =
  | 'bodyRegions'
  | 'environmentPlaces'
  | 'environmentExposures'
  | 'triggers'
  | 'functionalImpacts'
  | 'helpfulDietaryFactors'
  | 'cautionDietaryFactors';

interface VocabularyCategoryMeta {
  key: VocabularyCategory;
  label: string;
  placeholder: string;
}

export const VOCABULARY_CATEGORIES: VocabularyCategoryMeta[] = [
  {
    key: 'bodyRegions',
    label: 'Body Regions',
    placeholder: 'e.g., Neck',
  },
  {
    key: 'environmentPlaces',
    label: 'Environment Places',
    placeholder: 'e.g., Library',
  },
  {
    key: 'environmentExposures',
    label: 'Environment Exposure Conditions',
    placeholder: 'e.g., Humid / Overheated',
  },
  {
    key: 'triggers',
    label: 'Triggers',
    placeholder: 'e.g., Skipped Warm-up',
  },
  {
    key: 'functionalImpacts',
    label: 'Functional Impacts',
    placeholder: 'e.g., Hard to Climb Bus Steps',
  },
  {
    key: 'helpfulDietaryFactors',
    label: 'Helpful Dietary Factors',
    placeholder: 'e.g., Warm Broth',
  },
  {
    key: 'cautionDietaryFactors',
    label: 'Caution Dietary Factors',
    placeholder: 'e.g., Excessive Caffeine',
  },
];

export function normalizePresetInput(input: PresetInput): PresetInput {
  const normalized: PresetInput = {
    label: input.label.trim(),
    defaultSeverity: input.defaultSeverity,
    defaultProgression: input.defaultProgression,
    defaultDurationMode: input.defaultDurationMode,
    defaultBodyRegions: normalizeBodyRegions(input.defaultBodyRegions),
    defaultTriggers: normalizeStringList(input.defaultTriggers),
  };

  if (input.defaultDurationMode === 'milestone') {
    const trimmedDuration = input.defaultDurationLabel?.trim();
    if (trimmedDuration) {
      normalized.defaultDurationLabel = trimmedDuration;
    }
  }

  const environment = normalizeEnvironment(input.defaultEnvironment);
  if (environment) {
    normalized.defaultEnvironment = environment;
  }

  if (input.defaultRecoveryLevel) {
    normalized.defaultRecoveryLevel = input.defaultRecoveryLevel;
  }

  return normalized;
}

export function createDefaultPresetInput(): PresetInput {
  return {
    label: '',
    defaultSeverity: 'moderate',
    defaultProgression: 'new',
    defaultDurationMode: 'milestone',
    defaultBodyRegions: [],
    defaultTriggers: [],
  };
}

export function createPresetInputFromPreset(preset: Preset): PresetInput {
  return normalizePresetInput({
    label: preset.label,
    defaultSeverity: preset.defaultSeverity,
    defaultProgression: preset.defaultProgression,
    defaultDurationMode: preset.defaultDurationMode,
    defaultDurationLabel: preset.defaultDurationLabel,
    defaultBodyRegions: preset.defaultBodyRegions,
    defaultTriggers: preset.defaultTriggers,
    defaultEnvironment: preset.defaultEnvironment,
    defaultRecoveryLevel: preset.defaultRecoveryLevel,
  });
}

interface AddVocabularyResult {
  next: VocabularySettings;
  added: boolean;
  error?: string;
}

export function addVocabularyItem(
  vocabulary: VocabularySettings,
  category: VocabularyCategory,
  rawValue: string,
): AddVocabularyResult {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return {
      next: vocabulary,
      added: false,
      error: 'Enter an option name before adding.',
    };
  }

  const existing = vocabulary[category];
  const exists = existing.some(
    (item) => item.toLowerCase() === trimmed.toLowerCase(),
  );
  if (exists) {
    return {
      next: vocabulary,
      added: false,
      error: `"${trimmed}" is already in this list.`,
    };
  }

  return {
    next: {
      ...vocabulary,
      [category]: [...existing, trimmed],
    },
    added: true,
  };
}

export function removeVocabularyItem(
  vocabulary: VocabularySettings,
  category: VocabularyCategory,
  itemToRemove: string,
): VocabularySettings {
  return {
    ...vocabulary,
    [category]: vocabulary[category].filter((item) => item !== itemToRemove),
  };
}
