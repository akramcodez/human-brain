export const TRANSMITTERS = ['glutamate', 'gaba', 'dopamine', 'serotonin'] as const;
export type Transmitter = (typeof TRANSMITTERS)[number];

export interface TransmitterInfo {
  label: string;
  receptor: string;
  clearMs: number;
  tauMs: number;
  /** Reversal potential in display mV. */
  eRev: number;
  weight: number;
  modulatory: boolean;
}

export const TRANSMITTER_INFO: Record<Transmitter, TransmitterInfo> = {
  glutamate: {
    label: 'Glutamate',
    receptor: 'AMPA',
    clearMs: 1,
    tauMs: 1.5,
    eRev: 0,
    weight: 0.004,
    modulatory: false,
  },
  gaba: {
    label: 'GABA',
    receptor: 'GABA-A',
    clearMs: 2,
    tauMs: 7,
    eRev: -78,
    weight: 0.004,
    modulatory: false,
  },
  dopamine: {
    label: 'Dopamine',
    receptor: 'D1',
    clearMs: 75,
    tauMs: 40,
    eRev: -20,
    weight: 0.00004,
    modulatory: true,
  },
  serotonin: {
    label: 'Serotonin',
    receptor: '5-HT',
    clearMs: 25,
    tauMs: 40,
    eRev: -20,
    weight: 0.00007,
    modulatory: true,
  },
};

export const SYNAPSE = {
  caTauMs: 10,
  caK: 1.2,
  pool: 12,
  refillTauMs: 500,
  delayMs: 0.5,
  ssriClearance: 4,
} as const;

export const POST = {
  rest: -70,
  threshold: -55,
  reset: -72,
  tauMs: 15,
  refractoryMs: 2,
} as const;

/** Small seeded generator so release is random but reproducible. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function releaseProbability(ca: number, pMax: number): number {
  const c4 = ca ** 4;
  return (pMax * c4) / (c4 + SYNAPSE.caK ** 4);
}

export interface SynapseOptions {
  transmitter: Transmitter;
  pMax: number;
  ssri?: boolean;
  seed?: number;
}

/** Presynaptic calcium, a depleting vesicle pool, cleft clearance and a leaky integrate-and-fire target. */
export class Synapse {
  ca = 0;
  pool: number = SYNAPSE.pool;
  cleft = 0;
  x = 0;
  g = 0;
  v: number = POST.rest;
  postSpikes = 0;
  lastRelease = 0;
  totalReleased = 0;
  private refractory = 0;
  private pending: number[] = [];
  private time = 0;
  private readonly rand: () => number;
  opts: SynapseOptions;

  constructor(opts: SynapseOptions) {
    this.opts = { ...opts };
    this.rand = mulberry32(opts.seed ?? 1);
  }

  get info(): TransmitterInfo {
    return TRANSMITTER_INFO[this.opts.transmitter];
  }

  get clearMs(): number {
    const base = this.info.clearMs;
    return this.opts.ssri && this.opts.transmitter === 'serotonin'
      ? base * SYNAPSE.ssriClearance
      : base;
  }

  /** A presynaptic spike reaches the bouton; release follows after the synaptic delay. */
  spike(): void {
    this.pending.push(this.time + SYNAPSE.delayMs);
  }

  private release(): number {
    this.ca += 1;
    const p = releaseProbability(this.ca, this.opts.pMax);
    const ready = Math.floor(this.pool);
    let n = 0;
    for (let i = 0; i < ready; i++) if (this.rand() < p) n++;
    this.pool -= n;
    this.cleft += n;
    this.lastRelease = n;
    this.totalReleased += n;
    return n;
  }

  /** Advances by dt ms and returns the number of vesicles released in the step. */
  step(dt: number): number {
    this.time += dt;
    let released = 0;
    while (this.pending.length && this.pending[0]! <= this.time) {
      this.pending.shift();
      released += this.release();
    }
    const info = this.info;
    this.ca *= Math.exp(-dt / SYNAPSE.caTauMs);
    this.pool += ((SYNAPSE.pool - this.pool) * dt) / SYNAPSE.refillTauMs;
    const input = this.cleft * info.weight;
    this.cleft *= Math.exp(-dt / this.clearMs);
    const decay = Math.exp(-dt / info.tauMs);
    this.x = this.x * decay + input * dt;
    this.g = this.g * decay + (this.x * dt) / info.tauMs;
    if (this.refractory > 0) {
      this.refractory -= dt;
      this.v = POST.reset;
      return released;
    }
    this.v += dt * ((POST.rest - this.v) / POST.tauMs + this.g * (info.eRev - this.v) * 10);
    if (this.v >= POST.threshold) {
      this.postSpikes += 1;
      this.v = POST.reset;
      this.refractory = POST.refractoryMs;
    }
    return released;
  }
}
