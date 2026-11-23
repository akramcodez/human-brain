import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PATHWAYS } from '../../src/content/pathways';
import { activeAt, arrival, compile, resolveTarget, type Side } from '../../src/sim/scheduler';

const fibres = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/assets/fibres.json'), 'utf8'),
) as { tracts: Array<{ id: string; lengthMm: number }> };
const tractLengths = Object.fromEntries(fibres.tracts.map((t) => [t.id, t.lengthMm]));

const glb = readFileSync(resolve(process.cwd(), 'public/assets/brain.glb'));
const jsonLength = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength).toString()) as {
  meshes: Array<{ name: string }>;
};
const meshIds = new Set(gltf.meshes.map((m) => m.name));

const SIDES: Side[] = ['l', 'r'];
const run = (id: string, side: Side = 'l') =>
  compile(PATHWAYS[id]!, { side, tractLengths, seed: 7 });

describe('scheduler', () => {
  it('resolves side tokens', () => {
    expect(resolveTarget('lgn_i', 'l')).toEqual(['lgn_l']);
    expect(resolveTarget('lgn_c', 'l')).toEqual(['lgn_r']);
    expect(resolveTarget('mgn_b', 'r')).toEqual(['mgn_l', 'mgn_r']);
    expect(resolveTarget('medulla', 'r')).toEqual(['medulla']);
  });

  it('has all nine pathways', () => {
    expect(Object.keys(PATHWAYS).sort()).toEqual(
      ['fear', 'feel', 'hear', 'move', 'reflex', 'remember', 'reward', 'see', 'speak'].sort(),
    );
  });

  it('only targets meshes and tracts that exist', () => {
    for (const [id, p] of Object.entries(PATHWAYS)) {
      for (const side of SIDES) {
        for (const e of compile(p, { side, tractLengths }).events) {
          const pool = e.kind === 'tract' ? tractLengths : null;
          for (const t of e.targets) {
            const ok = pool ? t in pool : meshIds.has(t);
            expect(ok, `${id}/${e.stage}/${t}`).toBe(true);
          }
        }
      }
    }
  });

  it('is deterministic for a seed and orders dependencies', () => {
    for (const id of Object.keys(PATHWAYS)) {
      const a = run(id);
      expect(run(id)).toEqual(a);
      for (const e of a.events) {
        expect(e.end).toBeGreaterThan(e.start);
        expect(e.start).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('mirrors sides', () => {
    const l = run('see', 'l');
    const r = run('see', 'r');
    expect(l.events.find((e) => e.stage === 'v1')!.targets).toEqual(['occipital_lobe_r']);
    expect(r.events.find((e) => e.stage === 'v1')!.targets).toEqual(['occipital_lobe_l']);
    expect(run('move', 'l').events.find((e) => e.stage === 'm1')!.targets).toEqual([
      'precentral_gyrus_r',
    ]);
    expect(run('speak', 'r').events[1]!.targets).toEqual(['wernicke_area_l']);
  });

  it('runs parallel stages together', () => {
    const s = run('see');
    expect(arrival(s, 'dorsal')).toBe(arrival(s, 'ventral'));
    const f = run('fear');
    expect(arrival(f, 'low')).toBe(arrival(f, 'high'));
    expect(arrival(f, 'amygdala_fast')!).toBeLessThan(arrival(f, 'amygdala_slow')!);
  });

  it('matches published latencies across seeds and sides', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const side of SIDES) {
        const opts = { side, tractLengths, seed };
        const see = compile(PATHWAYS.see!, opts);
        expect(arrival(see, 'lgn')!).toBeGreaterThanOrEqual(25);
        expect(arrival(see, 'lgn')!).toBeLessThanOrEqual(55);
        expect(arrival(see, 'v1')!).toBeGreaterThanOrEqual(35);
        expect(arrival(see, 'v1')!).toBeLessThanOrEqual(75);
        expect(arrival(see, 'temporal')!).toBeLessThanOrEqual(160);

        const move = compile(PATHWAYS.move!, opts);
        const fromM1 = arrival(move, 'muscle')! - arrival(move, 'm1')!;
        expect(fromM1).toBeGreaterThanOrEqual(15);
        expect(fromM1).toBeLessThanOrEqual(25);

        const feel = compile(PATHWAYS.feel!, opts);
        expect(arrival(feel, 's1')!).toBeGreaterThanOrEqual(17);
        expect(arrival(feel, 's1')!).toBeLessThanOrEqual(28);

        const hear = compile(PATHWAYS.hear!, opts);
        expect(arrival(hear, 'ic')!).toBeLessThanOrEqual(8);
        expect(arrival(hear, 'a1')!).toBeGreaterThanOrEqual(10);
        expect(arrival(hear, 'a1')!).toBeLessThanOrEqual(22);

        const reflex = compile(PATHWAYS.reflex!, opts);
        expect(reflex.total).toBeGreaterThanOrEqual(14);
        expect(reflex.total).toBeLessThanOrEqual(26);
      }
    }
  });

  it('reports the active stage at a time', () => {
    const s = run('see');
    expect(activeAt(s, -1)).toBeNull();
    expect(activeAt(s, 0)!.stage).toBe('retina');
    expect(activeAt(s, arrival(s, 'v1')! + 0.01)!.stage).toBe('v1');
  });
});
