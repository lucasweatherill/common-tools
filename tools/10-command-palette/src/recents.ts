/** Minimal storage shape (localStorage fits). Injected so the model has no browser dependency and tests need no DOM. */
export interface KeyValueStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }

export interface Recents {
  list(): string[];
  record(id: string): string[];
  clear(): void;
}

/**
 * Most-recently-used ids, newest first. Local to this browser; never sent anywhere.
 * `scope` (the signed-in identity) is part of the key so one person's history is never shown to the next person
 * on a shared device. Pass the identity from the validated session, not from the URL.
 */
export function createRecents(storage: KeyValueStorage, scope: string, options: { prefix?: string; max?: number } = {}): Recents {
  const key = `${options.prefix ?? 'palette_recent'}:${scope}`;
  const max = options.max ?? 6;
  const read = (): string[] => {
    try { const v = JSON.parse(storage.getItem(key) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; }
    catch { return []; }
  };
  const write = (ids: string[]) => { try { storage.setItem(key, JSON.stringify(ids)); } catch { /* private mode or quota: recents just do not persist */ } };
  return {
    list: read,
    record(id) { const next = [id, ...read().filter(x => x !== id)].slice(0, max); write(next); return next; },
    clear() { write([]); },
  };
}
