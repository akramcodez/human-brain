export type Side = 'l' | 'r';
export type Range = [number, number];

export interface StageDef {
  id: string;
  label: string;
  kind: 'structure' | 'tract';
  targets: string[];
  durMs?: Range;
  velocity?: Range;
  lengthMm?: number;
  after?: string[];
  synapse?: boolean;
  reverse?: boolean;
  body: string;
}

export interface PathwayDef {
  name: string;
  verb: string;
  sides: 'choice' | 'left';
  sideLabels?: Record<Side, string>;
  preset: string;
  summary: string;
  note?: string;
  stages: StageDef[];
}

export interface SimEvent {
  stage: string;
  label: string;
  kind: StageDef['kind'];
  start: number;
  end: number;
  targets: string[];
  reverse: boolean;
}

export interface Schedule {
  events: SimEvent[];
  total: number;
}

export interface CompileOptions {
  side: Side;
  seed?: number;
  tractLengths?: Record<string, number>;
}

const DEFAULT_LENGTH_MM = 60;
const SYNAPSE: Range = [0.5, 1];

export function mirror(side: Side): Side {
  return side === 'l' ? 'r' : 'l';
}

export function resolveTarget(token: string, side: Side): string[] {
  const m = /^(.*)_([icb])$/.exec(token);
  if (!m) return [token];
  const base = m[1]!;
  switch (m[2]) {
    case 'i':
      return [`${base}_${side}`];
    case 'c':
      return [`${base}_${mirror(side)}`];
    default:
      return [`${base}_l`, `${base}_r`];
  }
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sample(range: Range, rand: () => number): number {
  return range[0] + (range[1] - range[0]) * rand();
}

export function stageDuration(
  stage: StageDef,
  targets: string[],
  rand: () => number,
  tractLengths: Record<string, number>,
): number {
  if (stage.kind === 'structure') {
    const base = stage.durMs ? sample(stage.durMs, rand) : 1;
    return base + (stage.synapse === false ? 0 : sample(SYNAPSE, rand));
  }
  const length =
    stage.lengthMm ??
    Math.max(DEFAULT_LENGTH_MM * 0.2, ...targets.map((t) => tractLengths[t] ?? DEFAULT_LENGTH_MM));
  const velocity = sample(stage.velocity ?? [20, 40], rand);
  return length / velocity;
}

export function compile(pathway: PathwayDef, options: CompileOptions): Schedule {
  const side = pathway.sides === 'left' ? 'l' : options.side;
  const lengths = options.tractLengths ?? {};
  const seed = options.seed ?? 1;
  const ends = new Map<string, number>();
  const events: SimEvent[] = [];
  let previous: string | null = null;
  for (const stage of pathway.stages) {
    const deps = stage.after ?? (previous ? [previous] : []);
    let start = 0;
    for (const dep of deps) {
      const end = ends.get(dep);
      if (end === undefined) throw new Error(`${stage.id}: unknown or later dependency ${dep}`);
      start = Math.max(start, end);
    }
    const targets = stage.targets.flatMap((t) => resolveTarget(t, side));
    const rand = seeded(seed ^ hash(`${stage.id}|${side}`));
    const end = start + stageDuration(stage, targets, rand, lengths);
    ends.set(stage.id, end);
    events.push({
      stage: stage.id,
      label: stage.label,
      kind: stage.kind,
      start,
      end,
      targets,
      reverse: stage.reverse ?? false,
    });
    previous = stage.id;
  }
  const total = events.reduce((max, e) => Math.max(max, e.end), 0);
  return { events, total };
}

export function activeAt(schedule: Schedule, time: number): SimEvent | null {
  let current: SimEvent | null = null;
  for (const e of schedule.events) {
    if (e.start <= time && (!current || e.start >= current.start)) current = e;
  }
  return current;
}

export function arrival(schedule: Schedule, stageId: string): number | undefined {
  return schedule.events.find((e) => e.stage === stageId)?.start;
}
