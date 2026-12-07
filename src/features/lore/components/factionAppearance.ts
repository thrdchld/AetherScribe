import { FACTION_PALETTE, factionHue } from '@/src/lib/atlasColors';
import type { Faction } from '@/src/lib/factions';

function colorDistance(first: string, second: string): number {
  const a = Number.parseInt(first.slice(1), 16);
  const b = Number.parseInt(second.slice(1), 16);
  return Math.hypot((a >> 16) - (b >> 16), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
}

/** Keep colors stable when renaming a faction or appending a new one. */
export function buildFactionColors(factions: Faction[]): Map<number, string> {
  const colors = new Map<number, string>();
  const used = new Set<string>();
  for (const faction of [...factions].sort((a, b) => a.id - b.id)) {
    const preferred = factionHue(faction.tag);
    const candidates = [preferred, ...FACTION_PALETTE];
    const assigned = [...used];
    const color = candidates.find(candidate => assigned.every(current => colorDistance(candidate, current) >= 90))
      ?? candidates.find(candidate => !used.has(candidate))
      ?? preferred;
    colors.set(faction.id, color);
    used.add(color);
  }
  return colors;
}
