export interface DnaScoreInput {
  plays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  activeDays: number;
  nightRatio: number; // 22:00–05:59 local share (0..1)
  top5Share: number; // share of plays to top 5 artists (0..1)
  recentArtistDiversity: number; // unique artists / plays in recent window (0..1)
  newArtists30d: number;
  avgTrackAgeYears: number | null;
  churnShare: number; // month-to-month #1 artist change rate (0..1)
  tracksPerAlbum: number; // avg distinct tracks per multi-track album
  morningRatio?: number; // 06:00–11:59 local share (0..1)
  top1ArtistShare?: number; // share of plays going to #1 artist (0..1)
  coreTrackShare?: number; // share of plays going to top 20 tracks (0..1)
  revivedCount90d?: number; // tracks revived in last 30d after >=90d silence
}

export interface RawDnaScore {
  key:
    | 'explorer'
    | 'loyal'
    | 'nocturnal'
    | 'obsessive'
    | 'nostalgic'
    | 'marathoner'
    | 'chaotic'
    | 'collector'
    | 'earlybird'
    | 'revivalist'
    | 'minimalist'
    | 'eclectic';
  label: string;
  emoji: string;
  score: number; // 0..1 calibrated
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** Smooth saturating curve: 0 -> 0, half -> 0.5, high -> approaches 1. */
const sat = (value: number, halfPoint: number): number => {
  if (value <= 0 || halfPoint <= 0) return 0;
  return clamp01(value / (value + halfPoint));
};

/**
 * Calibrated 8-archetype music DNA scorer. Uses smooth saturation curves and
 * sample-size-invariant signals so long histories (50k+ plays) don't collapse
 * `explorer` to zero while short histories don't slam every score to 1.0.
 */
export function scoreMusicDna(input: DnaScoreInput): RawDnaScore[] {
  const plays = Math.max(1, input.plays);
  const repeatPerTrack = plays / Math.max(1, input.uniqueTracks);
  const playsPerDay = input.activeDays > 0 ? plays / input.activeDays : plays;

  // Scale-invariant exploration: blend recent artist diversity with discovery
  // velocity (new artists in 30d), softened by sample confidence.
  const confidence = Math.min(1, Math.log10(plays + 1) / Math.log10(150));
  const discoveryScore = sat(input.newArtists30d, 18);
  const overallVariety = sat(input.uniqueArtists / Math.sqrt(plays), 4.5);
  const explorerRaw =
    input.recentArtistDiversity > 0
      ? 0.45 * overallVariety + 0.3 * clamp01(input.recentArtistDiversity * 1.4) + 0.25 * discoveryScore
      : 0.65 * overallVariety + 0.35 * discoveryScore;

  // Loyalty adjusted gently for tiny histories where top-5 naturally covers all.
  const loyaltyConfidence = input.uniqueArtists >= 10 ? 1 : Math.max(0.4, input.uniqueArtists / 10);
  const loyalScore = clamp01(input.top5Share * loyaltyConfidence);

  // Night ratio (22:00–05:59 local): typical listener ~30-35%, owl ~55%+.
  const nocturnalScore = sat(Math.max(0, input.nightRatio - 0.12), 0.28);

  // Obsessive repetition: 1.0 = never repeats, ~3.5 = strong repeater, 6+ = extreme.
  const obsessiveScore = sat(Math.max(0, repeatPerTrack - 1.15), 2.2);

  // Vintage taste: half-point at 8 years old.
  const nostalgicScore = input.avgTrackAgeYears != null ? sat(Math.max(0, input.avgTrackAgeYears - 1), 8) : 0;

  // Marathoner: half-point at 28 plays per active day.
  const marathonerScore = sat(playsPerDay, 28);

  // Chaotic: how often #1 artist switches month-to-month.
  const chaoticScore = sat(Math.max(0, input.churnShare - 0.15), 0.4);

  // Collector: distinct tracks explored per real multi-track album (>=4 tracks).
  const collectorScore = sat(Math.max(0, input.tracksPerAlbum - 1.2), 3.0);

  // Earlybird (Alondra): morning listening share (06:00–11:59 local).
  const morningRatio = input.morningRatio ?? 0;
  const earlybirdScore = sat(Math.max(0, morningRatio - 0.14), 0.24);

  // Revivalist: recently revived dormant tracks (>=90d silence).
  const revivedScore = sat(input.revivedCount90d ?? 0, 8);

  // Minimalist: tight core rotation (share of plays held by top 20 tracks).
  const coreShare = input.coreTrackShare ?? 0;
  const trackConf = input.uniqueTracks >= 40 ? 1 : Math.max(0.35, input.uniqueTracks / 40);
  const minimalistScore = clamp01(coreShare * trackConf);

  // Eclectic: broad spread with no single #1 artist monopolizing plays.
  const top1Share = input.top1ArtistShare ?? 0;
  const eclecticBase = input.top1ArtistShare != null ? clamp01(1 - top1Share * 2.1) : 0;
  const eclecticScore = clamp01(eclecticBase * (0.5 + 0.5 * sat(input.uniqueArtists, 45)));

  return [
    { key: 'explorer', label: 'Explorador', emoji: '🧭', score: clamp01(explorerRaw * (0.7 + 0.3 * confidence)) },
    { key: 'loyal', label: 'Fiel', emoji: '👑', score: loyalScore },
    { key: 'nocturnal', label: 'Nocturno', emoji: '🌙', score: nocturnalScore },
    { key: 'obsessive', label: 'Obsesivo', emoji: '🔁', score: obsessiveScore },
    { key: 'nostalgic', label: 'Nostálgico', emoji: '🕰️', score: nostalgicScore },
    { key: 'marathoner', label: 'Maratonista', emoji: '🎧', score: marathonerScore },
    { key: 'chaotic', label: 'Caótico', emoji: '🌀', score: chaoticScore },
    { key: 'collector', label: 'Coleccionista', emoji: '💿', score: collectorScore },
    { key: 'earlybird', label: 'Alondra', emoji: '🌅', score: earlybirdScore },
    { key: 'revivalist', label: 'Revivalista', emoji: '♻️', score: revivedScore },
    { key: 'minimalist', label: 'Minimalista', emoji: '🎯', score: minimalistScore },
    { key: 'eclectic', label: 'Ecléctico', emoji: '✨', score: eclecticScore },
  ];
}
