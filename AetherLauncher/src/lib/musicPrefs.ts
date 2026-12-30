import { useSyncExternalStore } from "react";

export interface MusicPrefs {
  /** 0..1 */
  volume: number;
  muted: boolean;
}

const STORAGE_KEY = "aether.music.prefs";
const DEFAULT_PREFS: MusicPrefs = { volume: 0.5, muted: false };

function clampVolume(value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_PREFS.volume;
  return Math.min(1, Math.max(0, numeric));
}

function loadPrefs(): MusicPrefs {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<MusicPrefs> | null;
    return {
      volume: clampVolume(parsed?.volume ?? DEFAULT_PREFS.volume),
      muted: Boolean(parsed?.muted),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

let current: MusicPrefs = loadPrefs();
const listeners = new Set<() => void>();

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    /* storage can be unavailable; the session value still applies */
  }
}

function emit(): void {
  for (const listener of Array.from(listeners)) listener();
}

function commit(next: MusicPrefs): void {
  if (next.volume === current.volume && next.muted === current.muted) return;
  current = next;
  persist();
  emit();
}

export function getMusicPrefs(): MusicPrefs {
  return current;
}

export function subscribeMusicPrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Global player volume (0..1). Raising it above zero also unmutes. */
export function setMusicVolume(value: number): void {
  const volume = clampVolume(value);
  commit({ volume, muted: volume > 0 ? false : current.muted });
}

/** Left-click on the speaker: toggle mute without losing the volume level. */
export function toggleMusicMuted(): void {
  commit({ ...current, muted: !current.muted });
}

/** Apply the shared preferences to a media element. */
export function applyMusicPrefs(audio: HTMLAudioElement, prefs: MusicPrefs = current): void {
  audio.volume = prefs.volume;
  audio.muted = prefs.muted;
}

/** True when sound would actually be audible. */
export function isMusicAudible(prefs: MusicPrefs = current): boolean {
  return !prefs.muted && prefs.volume > 0;
}

export function useMusicPrefs(): MusicPrefs {
  return useSyncExternalStore(subscribeMusicPrefs, getMusicPrefs, getMusicPrefs);
}

// Keep every open window / webview in sync when localStorage changes.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = loadPrefs();
    if (next.volume !== current.volume || next.muted !== current.muted) {
      current = next;
      emit();
    }
  });
}
