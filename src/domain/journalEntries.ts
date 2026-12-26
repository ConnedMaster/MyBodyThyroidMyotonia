import { formatDateKey, formatTimeHHMM } from './clock';
import {
  compareRecordsReverseChronological,
  normalizeDietaryFactors,
  normalizeOptionalText,
} from './episodes';
import type {
  ApproximateTime,
  DietaryFactor,
  Episode,
  JournalEntry,
  JournalTimeMode,
} from './types';

export interface JournalEntryInput {
  date: string;
  timeMode: JournalTimeMode;
  startTime?: string;
  approximateTime?: ApproximateTime;
  dietaryFactors: DietaryFactor[];
  foodNotes?: string;
  content: string;
}

export type TimelineItem =
  | { kind: 'episode'; record: Episode }
  | { kind: 'journal'; record: JournalEntry };

export function normalizeJournalEntryInput(
  input: JournalEntryInput,
): JournalEntryInput {
  const normalized: JournalEntryInput = {
    date: input.date.trim(),
    timeMode: input.timeMode,
    dietaryFactors: normalizeDietaryFactors(input.dietaryFactors),
    content: input.content.trim(),
  };

  if (input.timeMode === 'exact') {
    const startTime = normalizeOptionalText(input.startTime);
    if (startTime) {
      normalized.startTime = startTime;
    }
  } else if (input.approximateTime) {
    normalized.approximateTime = input.approximateTime;
  }

  const foodNotes = normalizeOptionalText(input.foodNotes);
  if (foodNotes) {
    normalized.foodNotes = foodNotes;
  }

  return normalized;
}

export function createDefaultJournalEntryInput(now: Date): JournalEntryInput {
  return {
    date: formatDateKey(now),
    timeMode: 'exact',
    startTime: formatTimeHHMM(now),
    dietaryFactors: [],
    content: '',
  };
}

export function createJournalEntryInputFromEntry(
  entry: JournalEntry,
): JournalEntryInput {
  return normalizeJournalEntryInput({
    date: entry.date,
    timeMode: entry.timeMode,
    startTime: entry.startTime,
    approximateTime: entry.approximateTime,
    dietaryFactors: entry.dietaryFactors,
    foodNotes: entry.foodNotes,
    content: entry.content,
  });
}

export function mergeTimelineItems(
  episodes: Episode[],
  journalEntries: JournalEntry[],
): TimelineItem[] {
  const items: TimelineItem[] = [
    ...episodes.map((record): TimelineItem => ({ kind: 'episode', record })),
    ...journalEntries.map(
      (record): TimelineItem => ({ kind: 'journal', record }),
    ),
  ];

  return items.sort((a, b) =>
    compareRecordsReverseChronological(a.record, b.record),
  );
}
