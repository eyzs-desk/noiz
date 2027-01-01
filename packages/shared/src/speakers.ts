/**
 * Helpers for initial-based speaker badges and placeholder names
 * (e.g. "Pembicara 1" -> "P1", "Pak Budi Santoso" -> "BS", "Mbah Roo" -> "MR").
 */

export const SPEAKER_PALETTE = [
  { bg: '#FF6B9D', text: '#2B0D17' },
  { bg: '#FFE66D', text: '#2B2300' },
  { bg: '#4D96FF', text: '#0A1E3D' },
  { bg: '#6BCB77', text: '#0C2B14' },
  { bg: '#FF8C42', text: '#2E1300' },
  { bg: '#C5B3E6', text: '#241838' },
  { bg: '#63C5DA', text: '#0A272E' },
  { bg: '#0A0A0A', text: '#FFFFFF' },
] as const;

export function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'P?';

  // Matches placeholder labels like "Pembicara 1", "Speaker 2", "Orang 3"
  const placeholder = clean.match(/^(?:pembicara|speaker|orang|peserta)\s*(\d+)$/i);
  if (placeholder) {
    return `P${placeholder[1]}`;
  }

  // Matches "AI" / "NOIZ AI"
  if (/^noiz\s*ai$/i.test(clean) || /^ai$/i.test(clean)) {
    return 'AI';
  }

  const parts = clean
    .replace(/\(.*?\)/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function getSpeakerColor(seed: string): { bg: string; text: string } {
  // Deterministic index from speakerId or name
  const numMatch = seed.match(/(\d+)$/);
  if (numMatch && /^(?:speaker|pembicara|p)/i.test(seed.trim())) {
    const idx = Math.max(0, parseInt(numMatch[1], 10) - 1);
    return SPEAKER_PALETTE[idx % SPEAKER_PALETTE.length];
  }
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return SPEAKER_PALETTE[hash % SPEAKER_PALETTE.length];
}
