// Pure, browser-style navigation stack used by the header back/forward
// buttons and the mouse/keyboard shortcuts. Kept framework-free so it can be
// unit-tested directly.

export const MAX_NAV_ENTRIES = 80;

export interface NavHistoryState {
  entries: string[];
  index: number;
}

export function createNavHistory(current: string): NavHistoryState {
  return { entries: [current], index: 0 };
}

/**
 * Record a location change. Returns the exact same object when nothing
 * changed:
 * - `expected` matches the new path → the change came from back/forward,
 *   which already moved `index` onto the right entry;
 * - the new path equals the active entry (duplicate navigation).
 *
 * Otherwise the forward branch is dropped and the new path is appended.
 */
export function recordNavEntry(
  state: NavHistoryState,
  current: string,
  expected: string | null = null,
): NavHistoryState {
  if (expected !== null && expected === current) return state;
  if (state.entries[state.index] === current) return state;
  const entries = [...state.entries.slice(0, state.index + 1), current];
  const trimmed =
    entries.length > MAX_NAV_ENTRIES ? entries.slice(entries.length - MAX_NAV_ENTRIES) : entries;
  return { entries: trimmed, index: trimmed.length - 1 };
}

/** Step one entry back. `target` is null when there is nowhere to go. */
export function stepBack(state: NavHistoryState): { state: NavHistoryState; target: string | null } {
  if (state.index <= 0) return { state, target: null };
  const index = state.index - 1;
  return { state: { entries: state.entries, index }, target: state.entries[index] };
}

/** Step one entry forward. `target` is null when there is nowhere to go. */
export function stepForward(state: NavHistoryState): { state: NavHistoryState; target: string | null } {
  if (state.index >= state.entries.length - 1) return { state, target: null };
  const index = state.index + 1;
  return { state: { entries: state.entries, index }, target: state.entries[index] };
}

export function canGoBack(state: NavHistoryState): boolean {
  return state.index > 0;
}

export function canGoForward(state: NavHistoryState): boolean {
  return state.index < state.entries.length - 1;
}
