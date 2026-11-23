import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { partForContent } from '../../src/content/resolve';
import { SOURCES, STRUCTURES, contentIdFor } from '../../src/content/structures';

function meshNames(): string[] {
  const buf = readFileSync(resolve(process.cwd(), 'public/assets/brain.glb'));
  const len = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + len).toString('utf8')) as {
    meshes: Array<{ name: string }>;
  };
  return json.meshes.map((m) => m.name);
}

describe('structure content', () => {
  const names = meshNames();

  it('covers every mesh in the model', () => {
    const missing = names.filter((n) => !STRUCTURES[contentIdFor(n)]);
    expect(missing).toEqual([]);
  });

  it('only links to entries that exist', () => {
    for (const [id, entry] of Object.entries(STRUCTURES)) {
      for (const c of entry.connects ?? []) expect(STRUCTURES[c], `${id} -> ${c}`).toBeDefined();
    }
  });

  it('cites known sources', () => {
    for (const [id, entry] of Object.entries(STRUCTURES)) {
      if (entry.metric) expect(SOURCES[entry.metric.source], id).toBeDefined();
    }
  });

  it('resolves connections to the same side first', () => {
    expect(partForContent('thalamus', 'hippocampus_r', names)).toBe('thalamus_r');
    expect(partForContent('fornix', 'hippocampus_l', names)).toBe('fornix');
    expect(partForContent('wernicke_area', 'insula_r', names)).toBe('wernicke_area_l');
  });
});
