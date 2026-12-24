const NAME_KEY = 'mygeneology:search-name';
const NAME_CHANGED = 'mygeneology:search-name-changed';

/**
 * The name last searched in this tab, so Back to Search shows the same
 * results. It stays out of the address, so no name reaches request logs or
 * browser history (review decision, 2026-12-24).
 */
export function readSearchName(): string {
  return window.sessionStorage.getItem(NAME_KEY) ?? '';
}

export function saveSearchName(name: string): void {
  if (name) {
    window.sessionStorage.setItem(NAME_KEY, name);
  } else {
    window.sessionStorage.removeItem(NAME_KEY);
  }
  window.dispatchEvent(new Event(NAME_CHANGED));
}

/** Calls onChange whenever the saved name changes; returns the unsubscribe. */
export function subscribeSearchName(onChange: () => void): () => void {
  window.addEventListener(NAME_CHANGED, onChange);
  return () => window.removeEventListener(NAME_CHANGED, onChange);
}
