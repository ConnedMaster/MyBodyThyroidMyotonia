import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createLocalStore, type LocalStore } from './store/localStore';
import { createFakeClock } from './test/fakeClock';

let activeStores: LocalStore[] = [];

function createTestStore(clock = createFakeClock('2026-11-16T09:00:00')) {
  const dbName = `test-db-${crypto.randomUUID()}`;
  const store = createLocalStore({ dbName, clock });
  activeStores.push(store);
  return { store, clock, dbName };
}

afterEach(async () => {
  await Promise.all(activeStores.map((store) => store.destroy()));
  activeStores = [];
});

async function openSettingsTab(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
      'button',
      { name: /settings & data/i },
    ),
  );
}

describe('Lifetime Body Profile editor (#6)', () => {
  it('starts empty with guided prompts, validates required fields, orders entries consistently across Body Regions, and persists across reload', async () => {
    const clock = createFakeClock('2026-11-16T09:30:00');
    const { store, dbName } = createTestStore(clock);
    const user = userEvent.setup();

    const { unmount } = render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });
    await openSettingsTab(user);

    const profileSection = await screen.findByRole('region', {
      name: /^body profile$/i,
    });
    expect(profileSection).toHaveTextContent(/no body profile entries yet/i);
    expect(profileSection).toHaveTextContent(/lifetime baseline/i);
    expect(await store.listBodyProfile()).toEqual([]);

    // Add Throat entry first (later in configured Body Region order)
    await user.click(
      within(profileSection).getByRole('button', {
        name: /add body profile entry/i,
      }),
    );
    let editor = await screen.findByRole('dialog', {
      name: /new body profile entry/i,
    });

    // Validation requires Body Region and Manifestation / Context
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    expect(await within(editor).findByRole('alert')).toHaveTextContent(
      /select a body region/i,
    );

    await user.selectOptions(
      within(editor).getByLabelText(/^body region$/i),
      'Throat',
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    expect(await within(editor).findByRole('alert')).toHaveTextContent(
      /manifestation or context/i,
    );

    await user.type(
      within(editor).getByLabelText(/manifestation \/ context/i),
      'Brief tightness while swallowing cold drinks',
    );
    await user.type(
      within(editor).getByLabelText(/onset & typical trigger/i),
      'Starts right after iced beverages',
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /frequency tier/i }),
      ).getByRole('button', { name: /^rare$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Add Legs entry second (earlier in configured Body Region order)
    await user.click(
      within(profileSection).getByRole('button', {
        name: /add body profile entry/i,
      }),
    );
    editor = await screen.findByRole('dialog', {
      name: /new body profile entry/i,
    });
    await user.selectOptions(
      within(editor).getByLabelText(/^body region$/i),
      'Legs',
    );
    await user.type(
      within(editor).getByLabelText(/manifestation \/ context/i),
      'Stiffness and heaviness after sitting in cool rooms',
    );
    await user.type(
      within(editor).getByLabelText(/onset & typical trigger/i),
      'Standing up after prolonged sitting in A/C',
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /frequency tier/i }),
      ).getByRole('button', { name: /^most often$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Add Eyelids entry third (between Legs and Throat; optional trigger omitted)
    await user.click(
      within(profileSection).getByRole('button', {
        name: /add body profile entry/i,
      }),
    );
    editor = await screen.findByRole('dialog', {
      name: /new body profile entry/i,
    });
    await user.selectOptions(
      within(editor).getByLabelText(/^body region$/i),
      'Eyelids',
    );
    await user.type(
      within(editor).getByLabelText(/manifestation \/ context/i),
      'Brief eyelid lag after squeezing eyes shut',
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /frequency tier/i }),
      ).getByRole('button', { name: /^often$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Consistent ordering across Body Regions: Legs → Eyelids → Throat
    const items = within(profileSection).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(
      items.map((item) => within(item).getByRole('heading').textContent),
    ).toEqual(['Legs', 'Eyelids', 'Throat']);

    expect(items[0]).toHaveTextContent(/most often/i);
    expect(items[0]).toHaveTextContent(
      /stiffness and heaviness after sitting in cool rooms/i,
    );
    expect(items[0]).toHaveTextContent(
      /standing up after prolonged sitting in a\/c/i,
    );
    expect(items[1]).toHaveTextContent(/often/i);
    expect(items[1]).toHaveTextContent(
      /brief eyelid lag after squeezing eyes shut/i,
    );
    expect(items[2]).toHaveTextContent(/rare/i);

    // Simulate reload and confirm persistence + ordering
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
    await openSettingsTab(user);

    const reloadedSection = await screen.findByRole('region', {
      name: /^body profile$/i,
    });
    const reloadedItems = await within(reloadedSection).findAllByRole(
      'listitem',
    );
    expect(
      reloadedItems.map(
        (item) => within(item).getByRole('heading').textContent,
      ),
    ).toEqual(['Legs', 'Eyelids', 'Throat']);
  }, 15000);

  it('edits entries with unsaved-change protection and deletes entries only after confirmation (from row and editor)', async () => {
    const clock = createFakeClock('2026-11-16T10:15:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    await store.initialize();
    await store.createBodyProfileEntry({
      region: 'Hands',
      context: 'Slow grip release in cold rooms',
      onsetAndTrigger: 'Holding cold objects',
      frequency: 'situational',
    });
    await store.createBodyProfileEntry({
      region: 'Toes',
      context: 'Occasional curling stiffness at night',
      onsetAndTrigger: '',
      frequency: 'one_time',
    });

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });
    await openSettingsTab(user);

    const profileSection = await screen.findByRole('region', {
      name: /^body profile$/i,
    });
    expect(within(profileSection).getAllByRole('listitem')).toHaveLength(2);

    // Edit Hands entry
    await user.click(
      within(profileSection).getByRole('button', {
        name: /edit hands body profile entry/i,
      }),
    );
    const editor = await screen.findByRole('dialog', {
      name: /edit body profile entry/i,
    });
    const contextInput = within(editor).getByLabelText(
      /manifestation \/ context/i,
    );
    await user.clear(contextInput);
    await user.type(contextInput, 'Strong grip lock lasting 1–3 minutes');
    await user.click(
      within(
        within(editor).getByRole('group', { name: /frequency tier/i }),
      ).getByRole('button', { name: /^less often$/i }),
    );

    // Dirty Escape triggers discard confirmation with Keep editing focused
    await user.keyboard('{Escape}');
    const discardDialog = await screen.findByRole('dialog', {
      name: /discard unsaved body profile changes\?/i,
    });
    expect(
      within(discardDialog).getByRole('button', { name: /keep editing/i }),
    ).toHaveFocus();
    await user.click(
      within(discardDialog).getByRole('button', { name: /keep editing/i }),
    );
    expect(contextInput).toHaveValue('Strong grip lock lasting 1–3 minutes');

    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const updatedHands = (await store.listBodyProfile()).find(
      (entry) => entry.region === 'Hands',
    );
    expect(updatedHands).toMatchObject({
      region: 'Hands',
      context: 'Strong grip lock lasting 1–3 minutes',
      onsetAndTrigger: 'Holding cold objects',
      frequency: 'less_often',
    });

    // Delete Toes entry from row — Cancel keeps it, Confirm deletes it
    await user.click(
      within(profileSection).getByRole('button', {
        name: /delete toes body profile entry/i,
      }),
    );
    let deleteDialog = await screen.findByRole('dialog', {
      name: /delete this body profile entry\?/i,
    });
    expect(
      within(deleteDialog).getByRole('button', { name: /^cancel$/i }),
    ).toHaveFocus();
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^cancel$/i }),
    );
    expect(await store.listBodyProfile()).toHaveLength(2);

    await user.click(
      within(profileSection).getByRole('button', {
        name: /delete toes body profile entry/i,
      }),
    );
    deleteDialog = await screen.findByRole('dialog', {
      name: /delete this body profile entry\?/i,
    });
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^delete entry$/i }),
    );
    await waitFor(async () => {
      expect(await store.listBodyProfile()).toHaveLength(1);
    });

    // Delete remaining Hands entry from inside the editor dialog
    await user.click(
      within(profileSection).getByRole('button', {
        name: /edit hands body profile entry/i,
      }),
    );
    const reopen = await screen.findByRole('dialog', {
      name: /edit body profile entry/i,
    });
    await user.click(
      within(reopen).getByRole('button', { name: /^delete entry$/i }),
    );
    deleteDialog = await screen.findByRole('dialog', {
      name: /delete this body profile entry\?/i,
    });
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^delete entry$/i }),
    );
    expect(
      await within(profileSection).findByText(/no body profile entries yet/i),
    ).toBeInTheDocument();
    expect(await store.listBodyProfile()).toEqual([]);
  }, 15000);

  it('supports custom Body Regions, preserves removed regions on saved entries, and sorts removed regions after configured ones', async () => {
    const clock = createFakeClock('2026-11-16T11:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    await store.initialize();
    const vocab = await store.getVocabulary();
    await store.updateVocabulary({
      ...vocab,
      bodyRegions: [...vocab.bodyRegions, 'Neck'],
    });
    await store.createBodyProfileEntry({
      region: 'Legs',
      context: 'Baseline stiffness after sitting',
      onsetAndTrigger: '',
      frequency: 'often',
    });

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });
    await openSettingsTab(user);

    const profileSection = await screen.findByRole('region', {
      name: /^body profile$/i,
    });

    // Add entry for custom region "Neck"
    await user.click(
      within(profileSection).getByRole('button', {
        name: /add body profile entry/i,
      }),
    );
    const editor = await screen.findByRole('dialog', {
      name: /new body profile entry/i,
    });
    await user.selectOptions(
      within(editor).getByLabelText(/^body region$/i),
      'Neck',
    );
    await user.type(
      within(editor).getByLabelText(/manifestation \/ context/i),
      'Brief tightness when turning quickly in the cold',
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Remove "Neck" from Custom Vocabularies
    await user.click(
      screen.getByRole('button', {
        name: 'Remove Neck from Body Regions',
      }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {
          name: 'Remove Neck from Body Regions',
        }),
      ).not.toBeInTheDocument();
    });

    // Saved entry stays intact and sorts after configured region "Legs"
    const items = within(profileSection).getAllByRole('listitem');
    expect(
      items.map((item) => within(item).getByRole('heading').textContent),
    ).toEqual(['Legs', 'Neck']);

    // Re-opening editor keeps "Neck" selected and available
    await user.click(
      within(profileSection).getByRole('button', {
        name: /edit neck body profile entry/i,
      }),
    );
    const reopened = await screen.findByRole('dialog', {
      name: /edit body profile entry/i,
    });
    expect(within(reopened).getByLabelText(/^body region$/i)).toHaveValue(
      'Neck',
    );
  }, 15000);

  it('surfaces inline error alerts when saving or deleting a Body Profile entry fails', async () => {
    const clock = createFakeClock('2026-11-16T12:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    await store.initialize();
    await store.createBodyProfileEntry({
      region: 'Arms',
      context: 'Fatigue after lifting',
      onsetAndTrigger: '',
      frequency: 'situational',
    });

    vi.spyOn(store, 'createBodyProfileEntry').mockRejectedValueOnce(
      new Error('QuotaExceededError: storage full'),
    );
    vi.spyOn(store, 'deleteBodyProfileEntry').mockRejectedValueOnce(
      new Error('IndexedDB delete blocked'),
    );

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });
    await openSettingsTab(user);

    const profileSection = await screen.findByRole('region', {
      name: /^body profile$/i,
    });

    // Trigger save failure
    await user.click(
      within(profileSection).getByRole('button', {
        name: /add body profile entry/i,
      }),
    );
    const editor = await screen.findByRole('dialog', {
      name: /new body profile entry/i,
    });
    await user.selectOptions(
      within(editor).getByLabelText(/^body region$/i),
      'Legs',
    );
    await user.type(
      within(editor).getByLabelText(/manifestation \/ context/i),
      'Morning heaviness',
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));

    const alert = await within(editor).findByRole('alert');
    expect(alert).toHaveTextContent(/could not save body profile entry/i);
    expect(alert).toHaveTextContent(/storage full/i);
    expect(
      within(editor).getByLabelText(/manifestation \/ context/i),
    ).toHaveValue('Morning heaviness');

    await user.click(within(editor).getByRole('button', { name: /^cancel$/i }));
    await user.click(
      within(
        await screen.findByRole('dialog', {
          name: /discard unsaved body profile changes\?/i,
        }),
      ).getByRole('button', { name: /discard changes/i }),
    );

    // Trigger delete failure from row
    await user.click(
      within(profileSection).getByRole('button', {
        name: /delete arms body profile entry/i,
      }),
    );
    await user.click(
      within(
        await screen.findByRole('dialog', {
          name: /delete this body profile entry\?/i,
        }),
      ).getByRole('button', { name: /^delete entry$/i }),
    );

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(/could not delete body profile entry/i);
    expect(banner).toHaveTextContent(/indexeddb delete blocked/i);
    expect(await store.listBodyProfile()).toHaveLength(1);
  }, 15000);
});
