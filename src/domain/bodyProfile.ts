import type { BodyProfileEntry, BodyProfileFrequency } from './types';

export const BODY_PROFILE_FREQUENCY_ORDER: BodyProfileFrequency[] = [
  'most_often',
  'often',
  'situational',
  'less_often',
  'rare',
  'one_time',
];

export const BODY_PROFILE_FREQUENCY_LABELS: Record<
  BodyProfileFrequency,
  string
> = {
  most_often: 'Most Often',
  often: 'Often',
  situational: 'Situational',
  less_often: 'Less Often',
  rare: 'Rare',
  one_time: 'One Time',
};

export interface BodyProfileEntryInput {
  region: string;
  context: string;
  onsetAndTrigger: string;
  frequency: BodyProfileFrequency;
}

export function normalizeBodyProfileEntryInput(
  input: BodyProfileEntryInput,
): BodyProfileEntryInput {
  return {
    region: input.region.trim(),
    context: input.context.trim(),
    onsetAndTrigger: input.onsetAndTrigger.trim(),
    frequency: input.frequency,
  };
}

export function createDefaultBodyProfileEntryInput(): BodyProfileEntryInput {
  return {
    region: '',
    context: '',
    onsetAndTrigger: '',
    frequency: 'situational',
  };
}

export function createBodyProfileEntryInputFromEntry(
  entry: BodyProfileEntry,
): BodyProfileEntryInput {
  return normalizeBodyProfileEntryInput({
    region: entry.region,
    context: entry.context,
    onsetAndTrigger: entry.onsetAndTrigger,
    frequency: entry.frequency,
  });
}

export function compareBodyProfileEntries(
  a: BodyProfileEntry,
  b: BodyProfileEntry,
  orderedRegions: string[],
): number {
  const rankMap = new Map<string, number>();
  orderedRegions.forEach((region, index) => {
    const key = region.trim().toLowerCase();
    if (key && !rankMap.has(key)) {
      rankMap.set(key, index);
    }
  });

  const keyA = a.region.trim().toLowerCase();
  const keyB = b.region.trim().toLowerCase();
  const rankA = rankMap.get(keyA) ?? Number.MAX_SAFE_INTEGER;
  const rankB = rankMap.get(keyB) ?? Number.MAX_SAFE_INTEGER;

  if (rankA !== rankB) {
    return rankA - rankB;
  }

  const regionCompare = a.region.localeCompare(b.region, undefined, {
    sensitivity: 'base',
  });
  if (regionCompare !== 0) {
    return regionCompare;
  }

  const freqDiff =
    BODY_PROFILE_FREQUENCY_ORDER.indexOf(a.frequency) -
    BODY_PROFILE_FREQUENCY_ORDER.indexOf(b.frequency);
  if (freqDiff !== 0) {
    return freqDiff;
  }

  const updatedCompare = b.updatedAt.localeCompare(a.updatedAt);
  if (updatedCompare !== 0) {
    return updatedCompare;
  }

  return a.id.localeCompare(b.id);
}
