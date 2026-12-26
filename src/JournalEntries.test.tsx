import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createLocalStore, type LocalStore } from './store/localStore';
import { createFakeClock } from './test/fakeClock';

let activeStores: LocalStore[] = [];

function createTestStore(clock = createFakeClock('2026-11-15T10:00:00')) {
  const dbName = `test-db-${crypto.randomUUID()}`;
  const store = createLocalStore({ dbName, clock });
  activeStores.push(store);
  return { store, clock, dbName };
}

afterEach(async () => {
  await Promise.all(activeStores.map((store) => store.destroy()));
  activeStores = [];
});

async function openTab(
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp,
) {
  await user.click(
    within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
      'button',
      { name: label },
    ),
  );
}

describe('Standalone Journal Entries on the Timeline (#4)', () => {
  it('creates, reloads, edits a Journal Entry with Helpful/Caution Dietary Factors and preserves removed custom options', async () => {
    const clock = createFakeClock('2026-11-15T09:20:00');
    const { store, dbName } = createTestStore(clock);
    const user = userEvent.setup();

    const { unmount } = render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    // Add a custom Helpful Dietary Factor in Settings first
    await screen.findByRole('button', { name: /weakened legs/i });
    await openTab(user, /settings & data/i);
    const helpfulInput = await screen.findByLabelText(
      'Add Helpful Dietary Factors option',
    );
    await user.type(helpfulInput, 'Warm Ginger Tea');
    await user.click(
      within(helpfulInput.closest('form')!).getByRole('button', {
        name: /^add$/i,
      }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Remove Warm Ginger Tea from Helpful Dietary Factors',
        }),
      ).toBeInTheDocument();
    });

    // Create a Journal Entry from Home
    await openTab(user, /home/i);
    await user.click(screen.getByRole('button', { name: /^journal entry$/i }));
    const editor = await screen.findByRole('dialog', {
      name: /new journal entry/i,
    });

    // Defaults to current Clock date and Exact time
    expect(within(editor).getByLabelText(/^date$/i)).toHaveValue('2026-11-15');
    expect(within(editor).getByLabelText(/^time$/i)).toHaveValue('09:20');

    // Empty reflection triggers validation alert and clears once user types
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    expect(await within(editor).findByRole('alert')).toHaveTextContent(
      /write your reflection/i,
    );

    const reflectionInput = within(editor).getByLabelText(
      /journal reflection/i,
    );
    await user.type(
      reflectionInput,
      'Quiet morning after good sleep; energy feels steady.',
    );
    expect(within(editor).queryByRole('alert')).not.toBeInTheDocument();

    // Select Helpful (including custom) and Caution Dietary Factors + dietary notes
    await user.click(
      within(
        within(editor).getByRole('group', {
          name: /helpful dietary factors/i,
        }),
      ).getByRole('button', { name: /^selenium-rich$/i }),
    );
    await user.click(
      within(
        within(editor).getByRole('group', {
          name: /helpful dietary factors/i,
        }),
      ).getByRole('button', { name: /^warm ginger tea$/i }),
    );
    await user.click(
      within(
        within(editor).getByRole('group', {
          name: /caution dietary factors/i,
        }),
      ).getByRole('button', { name: /^high sodium$/i }),
    );
    await user.type(
      within(editor).getByLabelText(/dietary notes/i),
      'Had Brazil nuts and warm ginger tea at breakfast.',
    );

    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Remove the custom Helpful Dietary Factor from Settings
    await openTab(user, /settings & data/i);
    await user.click(
      screen.getByRole('button', {
        name: 'Remove Warm Ginger Tea from Helpful Dietary Factors',
      }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {
          name: 'Remove Warm Ginger Tea from Helpful Dietary Factors',
        }),
      ).not.toBeInTheDocument();
    });

    // Reload from IndexedDB and verify Timeline rendering + preserved removed factor
    unmount();
    const reloadedStore = createLocalStore({ dbName, clock });
    activeStores.push(reloadedStore);

    render(
      <App
        store={reloadedStore}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );
    await screen.findByRole('button', { name: /weakened legs/i });
    await openTab(user, /timeline/i);

    const card = await screen.findByRole('listitem');
    expect(
      within(card).getByRole('heading', { name: /journal entry/i }),
    ).toBeInTheDocument();
    expect(within(card).getByText('Journal')).toBeInTheDocument();
    expect(
      within(card).getByText(
        /quiet morning after good sleep; energy feels steady\./i,
      ),
    ).toBeInTheDocument();
    expect(
      within(card).getByText(/helpful: warm ginger tea/i),
    ).toBeInTheDocument();
    expect(within(card).getByText(/helpful: selenium-rich/i)).toBeInTheDocument();
    expect(within(card).getByText(/caution: high sodium/i)).toBeInTheDocument();
    expect(card).toHaveTextContent(
      /dietary notes:\s*had brazil nuts and warm ginger tea at breakfast\./i,
    );
    expect(
      within(card).queryByText(/needs details/i),
    ).not.toBeInTheDocument();

    // Edit entry: removed custom factor remains selected and reflection updates persist
    await user.click(
      within(card).getByRole('button', { name: /journal entry/i }),
    );
    const editDialog = await screen.findByRole('dialog', {
      name: /edit journal entry/i,
    });
    expect(
      within(
        within(editDialog).getByRole('group', {
          name: /helpful dietary factors/i,
        }),
      ).getByRole('button', { name: /^warm ginger tea$/i }),
    ).toHaveAttribute('aria-pressed', 'true');

    const editReflection = within(editDialog).getByLabelText(
      /journal reflection/i,
    );
    await user.clear(editReflection);
    await user.type(editReflection, 'Updated reflection after lab results.');
    await user.click(
      within(editDialog).getByRole('button', { name: /^save$/i }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const [savedEntry] = await reloadedStore.listJournalEntries();
    expect(savedEntry).toMatchObject({
      date: '2026-11-15',
      timeMode: 'exact',
      startTime: '09:20',
      content: 'Updated reflection after lab results.',
      foodNotes: 'Had Brazil nuts and warm ginger tea at breakfast.',
      dietaryFactors: [
        { label: 'Selenium-rich', valence: 'helpful' },
        { label: 'Warm Ginger Tea', valence: 'helpful' },
        { label: 'High Sodium', valence: 'caution' },
      ],
    });
  }, 15000);

  it('merges Episodes and Journal Entries chronologically with backdating and Approximate times, and filters All / Episodes / Journal / Needs details accurately', async () => {
    const clock = createFakeClock('2026-11-15T10:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    // 1. Draft Episode on 2026-11-15 at 10:00
    await user.click(
      await screen.findByRole('button', { name: /weakened legs/i }),
    );
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(1);
    });

    // 2. Detailed Episode on 2026-11-15 at 15:30
    clock.setNow('2026-11-15T15:30:00');
    await user.click(
      screen.getByRole('button', { name: /^detailed episode$/i }),
    );
    const epEditor = await screen.findByRole('dialog', { name: /new episode/i });
    await user.click(
      within(
        within(epEditor).getByRole('group', { name: /^body regions$/i }),
      ).getByRole('button', { name: /^hands$/i }),
    );
    await user.click(within(epEditor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 3. Backdated All Day Journal Entry on 2026-11-14 from Home
    await user.click(screen.getByRole('button', { name: /^journal entry$/i }));
    const journal1 = await screen.findByRole('dialog', {
      name: /new journal entry/i,
    });
    const date1 = within(journal1).getByLabelText(/^date$/i);
    await user.clear(date1);
    await user.type(date1, '2026-11-14');
    await user.click(
      within(
        within(journal1).getByRole('group', { name: /time mode/i }),
      ).getByRole('button', { name: /^approximate$/i }),
    );
    await user.click(
      within(
        within(journal1).getByRole('group', {
          name: /approximate time of day/i,
        }),
      ).getByRole('button', { name: /^all day$/i }),
    );
    await user.type(
      within(journal1).getByLabelText(/journal reflection/i),
      'Calm symptom-free Saturday.',
    );
    await user.click(within(journal1).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 4. Approximate Evening Journal Entry on 2026-11-15 from Timeline button
    await openTab(user, /timeline/i);
    await user.click(
      await screen.findByRole('button', { name: /new journal entry/i }),
    );
    const journal2 = await screen.findByRole('dialog', {
      name: /new journal entry/i,
    });
    await user.click(
      within(
        within(journal2).getByRole('group', { name: /time mode/i }),
      ).getByRole('button', { name: /^approximate$/i }),
    );
    await user.click(
      within(
        within(journal2).getByRole('group', {
          name: /approximate time of day/i,
        }),
      ).getByRole('button', { name: /^evening$/i }),
    );
    await user.type(
      within(journal2).getByLabelText(/journal reflection/i),
      'Evening wind-down reflection.',
    );
    await user.click(within(journal2).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const filterGroup = screen.getByRole('group', { name: /timeline filter/i });
    expect(
      within(filterGroup).getByRole('button', { name: /^all \(4\)$/i }),
    ).toBeInTheDocument();
    expect(
      within(filterGroup).getByRole('button', { name: /^episodes \(2\)$/i }),
    ).toBeInTheDocument();
    expect(
      within(filterGroup).getByRole('button', { name: /^journal \(2\)$/i }),
    ).toBeInTheDocument();
    expect(
      within(filterGroup).getByRole('button', { name: /needs details \(1\)/i }),
    ).toBeInTheDocument();

    // Reverse-chronological order across mixed Episodes and Journal Entries
    const allCards = screen.getAllByRole('listitem');
    expect(allCards).toHaveLength(4);
    expect(allCards[0]).toHaveTextContent(/evening wind-down reflection/i);
    expect(allCards[1]).toHaveTextContent(/15:30/);
    expect(allCards[2]).toHaveTextContent(/weakened legs/i);
    expect(allCards[3]).toHaveTextContent(/calm symptom-free saturday/i);
    expect(allCards[3]).toHaveTextContent(/all day/i);

    // Episodes filter shows only Episodes
    await user.click(
      within(filterGroup).getByRole('button', { name: /^episodes \(2\)$/i }),
    );
    const episodesList = screen.getByRole('list');
    expect(within(episodesList).getAllByRole('listitem')).toHaveLength(2);
    expect(
      within(episodesList).queryByText(/evening wind-down reflection/i),
    ).not.toBeInTheDocument();

    // Journal filter shows only Journal Entries
    await user.click(
      within(filterGroup).getByRole('button', { name: /^journal \(2\)$/i }),
    );
    const journalList = screen.getByRole('list');
    expect(within(journalList).getAllByRole('listitem')).toHaveLength(2);
    expect(
      within(journalList).queryByText(/weakened legs/i),
    ).not.toBeInTheDocument();

    // Needs details filter shows only Draft Episode (never Journal Entries)
    await user.click(
      within(filterGroup).getByRole('button', { name: /needs details \(1\)/i }),
    );
    const draftCards = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(draftCards).toHaveLength(1);
    expect(draftCards[0]).toHaveTextContent(/weakened legs/i);
    expect(
      within(screen.getByRole('list')).queryByText(
        /evening wind-down reflection/i,
      ),
    ).not.toBeInTheDocument();
  }, 15000);

  it('protects unsaved edits on Cancel/Escape, keeps editor open on write error, and requires confirmation before deleting a Journal Entry', async () => {
    const clock = createFakeClock('2026-11-15T18:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    vi.spyOn(store, 'updateJournalEntry').mockRejectedValueOnce(
      new Error('QuotaExceededError: storage full'),
    );

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });
    await openTab(user, /timeline/i);

    await user.click(
      await screen.findByRole('button', { name: /new journal entry/i }),
    );
    let editor = await screen.findByRole('dialog', {
      name: /new journal entry/i,
    });
    await user.type(
      within(editor).getByLabelText(/journal reflection/i),
      'Saved reflection',
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Clean Cancel closes immediately with no prompt
    const card = await screen.findByRole('listitem');
    await user.click(
      within(card).getByRole('button', { name: /journal entry/i }),
    );
    editor = await screen.findByRole('dialog', { name: /edit journal entry/i });
    await user.click(within(editor).getByRole('button', { name: /^cancel$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Dirty Escape prompts before discarding; Keep editing keeps text
    await user.click(
      within(card).getByRole('button', { name: /journal entry/i }),
    );
    editor = await screen.findByRole('dialog', { name: /edit journal entry/i });
    const reflection = within(editor).getByLabelText(/journal reflection/i);
    await user.type(reflection, ' — draft edit');
    await user.keyboard('{Escape}');

    const discardDialog = await screen.findByRole('dialog', {
      name: /discard unsaved journal entry changes\?/i,
    });
    expect(
      within(discardDialog).getByRole('button', { name: /keep editing/i }),
    ).toHaveFocus();
    await user.click(
      within(discardDialog).getByRole('button', { name: /keep editing/i }),
    );
    expect(reflection).toHaveValue('Saved reflection — draft edit');

    // Write failure keeps dialog open with inline alert and preserves input
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    const alert = await within(editor).findByRole('alert');
    expect(alert).toHaveTextContent(/could not save journal entry/i);
    expect(alert).toHaveTextContent(/storage full/i);
    expect(reflection).toHaveValue('Saved reflection — draft edit');

    // Delete requires explicit confirmation; Cancel keeps entry, Confirm deletes it
    await user.click(
      within(editor).getByRole('button', { name: /delete journal entry/i }),
    );
    let deleteDialog = await screen.findByRole('dialog', {
      name: /delete this journal entry permanently\?/i,
    });
    expect(
      within(deleteDialog).getByRole('button', { name: /^cancel$/i }),
    ).toHaveFocus();
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^cancel$/i }),
    );
    expect(await store.listJournalEntries()).toHaveLength(1);

    await user.click(
      within(editor).getByRole('button', { name: /delete journal entry/i }),
    );
    deleteDialog = await screen.findByRole('dialog', {
      name: /delete this journal entry permanently\?/i,
    });
    await user.click(
      within(deleteDialog).getByRole('button', {
        name: /^delete journal entry$/i,
      }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await store.listJournalEntries()).toHaveLength(0);
    expect(screen.getByText(/no episodes recorded yet/i)).toBeInTheDocument();
  }, 15000);
});
