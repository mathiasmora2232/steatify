/**
 * Volume-weighted momentum scoring and return probability helpers for Trends.
 * Prevents tiny-sample spikes (e.g. 1 → 3 = +200%) from outranking substantial
 * surges (e.g. 40 → 80 = +100%).
 */

export function momentumScore(recent: number, prior: number): number {
  if (recent <= 0 && prior <= 0) return 0;
  // Smoothed relative ratio scaled by log volume of the recent window.
  const ratio = (recent + 2) / (prior + 2);
  const delta = recent - prior;
  const weight = Math.log10(recent + prior + 2);
  return Number(((ratio - 1) * weight * 100 + delta * 0.5).toFixed(2));
}

/**
 * Heuristic probability (5–95%) that a dormant track will return to rotation.
 * Combines:
 *  - total plays (affinity)
 *  - spanDays (durability across time — staples return far more often than flings)
 *  - peakPlays (peak obsession intensity)
 *  - daysSince (recency decay)
 */
export function estimateReturnProb(
  plays: number,
  daysSince: number,
  spanDays = 0,
  peakPlays = plays,
): number {
  const affinity = Math.min(24, Math.log10(Math.max(1, plays) + 1) * 13);
  const durability = Math.min(20, (Math.max(0, spanDays) / 240) * 20);
  const peakBonus = Math.min(8, Math.log10(Math.max(1, peakPlays) + 1) * 4);
  // Decay gently at first, steeper past 180–365 days.
  const decay = Math.min(48, Math.max(0, daysSince) * 0.095);
  return Math.max(5, Math.min(95, Math.round(45 + affinity + durability + peakBonus - decay)));
}
