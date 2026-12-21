export type PersistenceStatus = 'pending' | 'granted' | 'denied' | 'unsupported';

export type PersistenceRequester = () => Promise<PersistenceStatus>;

export async function requestPersistentStorage(): Promise<PersistenceStatus> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.persist !== 'function'
  ) {
    return 'unsupported';
  }

  try {
    const granted = await navigator.storage.persist();
    return granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}
