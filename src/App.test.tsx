import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createLocalStore, type LocalStore } from './store/localStore';
import { createFakeClock } from './test/fakeClock';

let activeStores: LocalStore[] = [];

function createTestStore(clock = createFakeClock()) {
  const dbName = `test-db-${crypto.randomUUID()}`;
  const store = createLocalStore({ dbName, clock });
  activeStores.push(store);
  return { store, clock, dbName };
}

afterEach(async () => {
  await Promise.all(activeStores.map((store) => store.destroy()));
  activeStores = [];
});

describe('MyBodyThyroidMyotonia — App shell, Local Store & one-tap Preset Draft capture', () => {
  it('boots with 4-tab navigation, seeds 6 starter Presets and all starter vocabularies once without duplicating on reload, leaves Body Profile empty, and does not block on persistence request', async () => {
    const { store, clock, dbName } = createTestStore();
    // Never-resolving promise proves persistent storage request never blocks initial rendering
    const requestPersistence = vi.fn(() => new Promise<never>(() => {}));

    const { unmount } = render(
      <App store={store} clock={clock} requestPersistence={requestPersistence} />,
    );

    const nav = screen.getByRole('navigation', { name: /primary/i });
    expect(within(nav).getByRole('button', { name: /home/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('button', { name: /timeline/i })).toBeInTheDocument();
    expect(
      within(nav).getByRole('button', { name: /clinical report/i }),
    ).toBeInTheDocument();
    expect(
      within(nav).getByRole('button', { name: /settings & data/i }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('button', { name: /weakened legs/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /severe weakness: arms \+ legs/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /hand \/ grip stiffness/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /eyelids \/ face stuck/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /throat \/ tongue — cold/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /unafflicted \/ recovered/i }),
    ).toBeInTheDocument();

    expect(requestPersistence).toHaveBeenCalledTimes(1);
    expect(await store.listBodyProfile()).toEqual([]);

    const vocab = await store.getVocabulary();
    expect(vocab.bodyRegions).toHaveLength(10);
    expect(vocab.environmentPlaces).toContain('Classroom');
    expect(vocab.environmentExposures).toContain('Direct A/C');
    expect(vocab.triggers).toContain('Cold Liquids');
    expect(vocab.functionalImpacts).toContain('Slow Walking');
    expect(vocab.helpfulDietaryFactors).toContain('Selenium-rich');
    expect(vocab.cautionDietaryFactors).toContain('High Carbs');

    // Simulate reload against the same IndexedDB database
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

    expect(
      await screen.findByRole('button', { name: /weakened legs/i }),
    ).toBeInTheDocument();
    expect(await reloadedStore.listPresets()).toHaveLength(6);
    expect(await reloadedStore.getVocabulary()).toEqual(vocab);
    expect(await reloadedStore.listBodyProfile()).toEqual([]);

    const user = userEvent.setup();
    await user.click(
      within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
        'button',
        { name: /clinical report/i },
      ),
    );
    expect(
      screen.getByRole('heading', { name: /clinical report/i }),
    ).toBeInTheDocument();
  });

  it('saves a Draft Episode immediately on one-tap Preset capture with zero modal and lists Drafts chronologically on the Timeline', async () => {
    const clock = createFakeClock('2026-11-09T15:30:00');
    const { store } = createTestStore(clock);
    const requestPersistence = vi.fn().mockResolvedValue('granted');
    const user = userEvent.setup();

    render(
      <App store={store} clock={clock} requestPersistence={requestPersistence} />,
    );

    const firstPreset = await screen.findByRole('button', {
      name: /weakened legs/i,
    });
    await user.click(firstPreset);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(1);
    });

    clock.setNow('2026-11-09T20:00:00');
    const secondPreset = screen.getByRole('button', {
      name: /severe weakness: arms \+ legs/i,
    });
    await user.click(secondPreset);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(2);
    });

    const persisted = await store.listEpisodes();
    expect(persisted).toHaveLength(2);
    expect(persisted[0]).toMatchObject({
      isDraft: true,
      presetLabel: 'Severe Weakness: Arms + Legs',
      date: '2026-11-09',
      startTime: '20:00',
      severity: 'severe',
      progression: 'worsened',
      bodyRegions: [{ region: 'Arms' }, { region: 'Legs' }],
    });
    expect(persisted[1]).toMatchObject({
      isDraft: true,
      presetLabel: 'Weakened Legs',
      date: '2026-11-09',
      startTime: '15:30',
      severity: 'moderate',
      bodyRegions: [{ region: 'Legs' }],
    });

    await user.click(
      within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
        'button',
        { name: /timeline/i },
      ),
    );

    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(2);

    expect(within(items[0]).getByText(/needs details/i)).toBeInTheDocument();
    expect(within(items[0]).getByText('Severe')).toBeInTheDocument();
    expect(
      within(items[0]).getByText(/severe weakness: arms \+ legs/i),
    ).toBeInTheDocument();
    expect(within(items[0]).getByText(/2026-11-09/)).toBeInTheDocument();
    expect(within(items[0]).getByText(/20:00/)).toBeInTheDocument();
    expect(within(items[0]).getByText(/arms, legs/i)).toBeInTheDocument();

    expect(within(items[1]).getByText(/needs details/i)).toBeInTheDocument();
    expect(within(items[1]).getByText('Moderate')).toBeInTheDocument();
    expect(within(items[1]).getByText(/15:30/)).toBeInTheDocument();
  });

  it('shows a 5-second Undo toast after Preset tap, deletes the Draft on Undo, and still auto-dismisses subsequent toasts at 5 seconds', async () => {
    const clock = createFakeClock('2026-11-10T07:30:00');
    const { store } = createTestStore(clock);
    const requestPersistence = vi.fn().mockResolvedValue('granted');
    const user = userEvent.setup();

    render(
      <App store={store} clock={clock} requestPersistence={requestPersistence} />,
    );

    const presetButton = await screen.findByRole('button', {
      name: /hand \/ grip stiffness/i,
    });
    await user.click(presetButton);

    const notifications = screen.getByRole('region', {
      name: /notifications/i,
    });
    expect(
      await within(notifications).findByText(/hand \/ grip stiffness/i),
    ).toBeInTheDocument();
    const undoButton = within(notifications).getByRole('button', {
      name: /undo/i,
    });
    expect(presetButton).toHaveFocus();

    act(() => {
      clock.advanceBy(4999);
    });
    expect(
      within(notifications).getByRole('button', { name: /undo/i }),
    ).toBeInTheDocument();

    await user.click(undoButton);

    await waitFor(() => {
      expect(
        within(notifications).queryByRole('button', { name: /undo/i }),
      ).not.toBeInTheDocument();
    });
    expect(await store.listEpisodes()).toHaveLength(0);

    // Capturing a second Preset after clicking Undo must still auto-dismiss at 5s
    await user.click(
      screen.getByRole('button', { name: /eyelids \/ face stuck/i }),
    );
    expect(
      await within(notifications).findByRole('button', { name: /undo/i }),
    ).toBeInTheDocument();

    act(() => {
      clock.advanceBy(5000);
    });
    expect(
      within(notifications).queryByRole('button', { name: /undo/i }),
    ).not.toBeInTheDocument();
    expect(await store.listEpisodes()).toHaveLength(1);

    await user.click(
      within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
        'button',
        { name: /timeline/i },
      ),
    );
    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(within(items[0]).getByText(/eyelids \/ face stuck/i)).toBeInTheDocument();
    expect(within(items[0]).getByText(/needs details/i)).toBeInTheDocument();
    expect(within(items[0]).getByText('Slight')).toBeInTheDocument();
  });

  it('shows iOS Add to Home Screen guidance and persistent storage status in Settings & Data', async () => {
    const { store, clock } = createTestStore();
    const requestPersistence = vi.fn().mockResolvedValue('granted');
    const user = userEvent.setup();

    render(
      <App store={store} clock={clock} requestPersistence={requestPersistence} />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });

    await user.click(
      within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
        'button',
        { name: /settings & data/i },
      ),
    );

    expect(
      screen.getByRole('heading', { name: /add to home screen/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/open this app in safari on your iphone/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/persistent storage enabled/i),
    ).toBeInTheDocument();
  });

  it('surfaces a visible inline error alert when IndexedDB fails to open or write instead of silently dropping entries', async () => {
    const { store, clock } = createTestStore();
    const user = userEvent.setup();

    const failingOpenStore: LocalStore = {
      ...store,
      initialize: vi
        .fn()
        .mockRejectedValue(new Error('IndexedDB is disabled in private mode')),
    };

    const { unmount } = render(
      <App
        store={failingOpenStore}
        clock={clock}
        requestPersistence={vi.fn().mockRejectedValue(new Error('unavailable'))}
      />,
    );

    const openAlert = await screen.findByRole('alert');
    expect(openAlert).toHaveTextContent(/could not load local records/i);
    expect(openAlert).toHaveTextContent(/disabled in private mode/i);
    unmount();

    const failingWriteStore: LocalStore = {
      ...store,
      createDraftFromPreset: vi
        .fn()
        .mockRejectedValue(new Error('QuotaExceededError: storage is full')),
    };

    render(
      <App
        store={failingWriteStore}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('denied')}
      />,
    );

    await user.click(
      await screen.findByRole('button', { name: /weakened legs/i }),
    );

    const writeAlert = await screen.findByRole('alert');
    expect(writeAlert).toHaveTextContent(/could not save/i);
    expect(writeAlert).toHaveTextContent(/storage is full/i);

    const notifications = screen.getByRole('region', {
      name: /notifications/i,
    });
    expect(
      within(notifications).queryByRole('button', { name: /undo/i }),
    ).not.toBeInTheDocument();

    await user.click(
      within(writeAlert).getByRole('button', { name: /dismiss/i }),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
