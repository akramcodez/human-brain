import rulesJson from '../content/symptoms.json';
import { SeizureField, isCortexNode } from '../sim/epilepsy';
import {
  RuleEngine,
  analyse,
  rasterSpheres,
  type Rule,
  type Symptom,
  type TractLines,
} from '../sim/lesion';
import { buildArteryMap, territoryOrder, type Territory } from '../sim/stroke';
import { decodeTractLines, type FibreHeader } from '../sim/tracts';
import { Volume, type VolumeMeta } from '../sim/volume';
import type { LesionMm } from './state';

export interface Evaluation {
  symptoms: Symptom[];
  ml: number;
}

export interface DisorderData {
  vol: Volume;
  tracts: Map<string, TractLines>;
  centroids: Map<string, [number, number, number]>;
  field: SeizureField;
  order(terr: Territory): Int32Array;
  evaluate(mask: Uint8Array): Evaluation;
  lesionMask(list: readonly LesionMm[]): Uint8Array;
}

async function fetchOk(url: URL): Promise<Response> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url.pathname} ${r.status}`);
  return r;
}

export async function buildDisorderData(base: string): Promise<DisorderData> {
  const at = (name: string) => new URL(`assets/${name}`, base);
  const [meta, bin, fibreMeta, fibreBin] = await Promise.all([
    fetchOk(at('labels.json')).then((r) => r.json() as Promise<VolumeMeta>),
    fetchOk(at('labels.bin')).then((r) => r.arrayBuffer()),
    fetchOk(at('fibres.json')).then((r) => r.json() as Promise<FibreHeader>),
    fetchOk(at('fibres.bin')).then((r) => r.arrayBuffer()),
  ]);
  const vol = new Volume(meta, new Uint8Array(bin));
  const list = decodeTractLines(fibreMeta, fibreBin);
  const tracts = new Map(list.map((t) => [t.id, t]));
  const rules = new RuleEngine(vol, rulesJson.rules as Rule[]);
  const centroids = vol.centroids();
  const nodes = [...centroids].filter(([id]) => isCortexNode(id)).map(([id, c]) => ({ id, c }));
  const field = new SeizureField(nodes);
  let arteries: Uint8Array | null = null;
  const orders = new Map<Territory, Int32Array>();

  return {
    vol,
    tracts,
    centroids,
    field,
    order(terr) {
      let o = orders.get(terr);
      if (!o) {
        arteries ??= buildArteryMap(vol);
        o = territoryOrder(vol, arteries, terr);
        orders.set(terr, o);
      }
      return o;
    },
    evaluate(mask) {
      const res = analyse(vol, mask, list);
      return { symptoms: rules.evaluate(mask, res), ml: res.ml };
    },
    lesionMask(spheres) {
      return rasterSpheres(
        vol,
        spheres.map((s) => ({
          c: [s.c[0] / 1000, s.c[1] / 1000, s.c[2] / 1000] as const,
          r: s.r / 1000,
        })),
      );
    },
  };
}
