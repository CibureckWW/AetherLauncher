// Mirrors the fixed XP table in `src-tauri/src/db.rs` so showcases and the
// overlay can show the same `+50 XP` badge the HUD notification uses.
export const XP_PER_LEVEL = 100;

export function xpForRarity(rarity: number | null | undefined): number {
  const value = typeof rarity === "number" && Number.isFinite(rarity) ? rarity : 0;
  if (value <= 0) return 15;
  if (value < 25) return 100;
  if (value < 50) return 50;
  if (value < 75) return 35;
  return 15;
}

export function levelFromXp(totalXp: number): number {
  return 1 + Math.floor(Math.max(0, totalXp) / XP_PER_LEVEL);
}

export function levelProgressFromXp(totalXp: number): number {
  return Math.max(0, totalXp) % XP_PER_LEVEL;
}
