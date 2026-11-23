import rawStructures from './structures.json';
import rawSources from './sources.json';

export interface Metric {
  label: string;
  value: string;
  source: string;
}

export interface StructureEntry {
  name: string;
  label: string;
  tag: string;
  body: string;
  aliases?: string[];
  metric?: Metric;
  connects?: string[];
  examTrap?: string;
  pathways?: string[];
}

export const STRUCTURES = rawStructures as Record<string, StructureEntry>;
export const SOURCES = rawSources as Record<string, string>;

const MESH_ALIASES: Record<string, string> = {
  posterior_superior_temporal_gyrus_r: 'superior_temporal_gyrus',
};

export type SideName = 'left' | 'right' | null;

export function contentIdFor(partId: string): string {
  return MESH_ALIASES[partId] ?? partId.replace(/_(l|r)$/, '');
}

export function sideOfPart(partId: string): SideName {
  if (partId.endsWith('_l')) return 'left';
  if (partId.endsWith('_r')) return 'right';
  return null;
}

export function structureFor(partId: string): StructureEntry | undefined {
  return STRUCTURES[contentIdFor(partId)];
}

export function displayName(partId: string): string {
  const entry = structureFor(partId);
  const side = sideOfPart(partId);
  const name = entry?.name ?? partId.replace(/_/g, ' ');
  return side ? `${name} (${side})` : name;
}

export function matchesQuery(entry: StructureEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (entry.name.toLowerCase().includes(q) || entry.tag.toLowerCase().includes(q)) return true;
  return (entry.aliases ?? []).some((a) => a.toLowerCase().includes(q));
}
