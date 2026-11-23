import { Cable, DEFAULT_AXON, velocity } from './cable';
import { HH, drugScale, phaseOf, type Drug, type Phase } from './hh';
import { Synapse, type Transmitter } from './synapse';

export interface NeuronParams {
  stimAmp: number;
  stimDur: number;
  continuous: boolean;
  myelin: boolean;
  tempC: number;
  drug: Drug;
  transmitter: Transmitter;
  pMax: number;
}

export const NEURON_DEFAULTS: NeuronParams = {
  stimAmp: 10,
  stimDur: 1,
  continuous: false,
  myelin: true,
  tempC: 6.3,
  drug: 'none',
  transmitter: 'glutamate',
  pMax: 0.4,
};

export const DT = 0.01;
export const SAMPLE_MS = 0.05;
export const HISTORY_MS = 60;
const HISTORY = Math.round(HISTORY_MS / SAMPLE_MS);
const MAX_STEPS = 4000;
const USE_BLOCK_STEP = 0.25;
const USE_BLOCK_TAU = 3000;

/** Fixed-length ring of samples, read oldest first. */
export class Trace {
  readonly data = new Float32Array(HISTORY);
  head = 0;
  constructor(fill: number) {
    this.data.fill(fill);
  }
  push(v: number): void {
    this.data[this.head] = v;
    this.head = (this.head + 1) % HISTORY;
  }
  at(i: number): number {
    return this.data[(this.head + i) % HISTORY]!;
  }
  get length(): number {
    return HISTORY;
  }
}

export interface Readout {
  phase: Phase;
  spikes: number;
  rateHz: number;
  velocity: number | null;
  postSpikes: number;
  released: number;
  pool: number;
}

/** Soma, axon and one output synapse stepped together in model time (ms). */
export class NeuronSim {
  params: NeuronParams;
  cable: Cable;
  synapse: Synapse;
  time = 0;
  spikes = 0;
  lastVelocity: number | null = null;
  readonly soma = new Trace(HH.rest + HH.displayShift);
  readonly post: Trace;
  readonly gm = new Trace(0);
  readonly gh = new Trace(0);
  readonly gn = new Trace(0);
  readonly spikeTimes: number[] = [];
  private pulseEnd = -1;
  private sampleAcc = 0;
  private useBlock = 0;
  private somaAbove = false;
  private endAbove = false;
  private crossA = -1;
  private crossB = -1;
  private lastPeak = -1e9;
  private prevV: number = HH.rest;
  private dvdt = 0;
  probeA: number;
  probeB: number;
  private carry = 0;

  constructor(params: Partial<NeuronParams> = {}) {
    this.params = { ...NEURON_DEFAULTS, ...params };
    this.cable = new Cable({ ...DEFAULT_AXON, myelin: this.params.myelin });
    this.probeA = this.cable.indexAt(0.25);
    this.probeB = this.cable.indexAt(0.85);
    this.synapse = this.makeSynapse();
    this.post = new Trace(this.synapse.v);
  }

  private makeSynapse(): Synapse {
    const p = this.params;
    return new Synapse({
      transmitter: p.transmitter,
      pMax: p.pMax,
      ssri: p.drug === 'ssri',
      seed: 7,
    });
  }

  setParams(next: Partial<NeuronParams>): void {
    const prev = this.params;
    this.params = { ...prev, ...next };
    const p = this.params;
    if (p.myelin !== prev.myelin) {
      this.cable = new Cable({ ...DEFAULT_AXON, myelin: p.myelin });
      this.probeA = this.cable.indexAt(0.25);
      this.probeB = this.cable.indexAt(0.85);
      this.lastVelocity = null;
      this.crossA = this.crossB = -1;
    }
    if (p.transmitter !== prev.transmitter) {
      this.synapse = this.makeSynapse();
    } else {
      this.synapse.opts.pMax = p.pMax;
      this.synapse.opts.ssri = p.drug === 'ssri';
    }
    if (p.drug !== prev.drug) this.useBlock = 0;
  }

  fire(): void {
    this.pulseEnd = this.time + this.params.stimDur;
  }

  get stimulating(): boolean {
    return this.params.continuous || this.time < this.pulseEnd;
  }

  get useDependentBlock(): number {
    return this.useBlock;
  }

  /** Advances by up to ms of model time. Returns the number of vesicles released. */
  advance(ms: number): number {
    const want = (ms + this.carry) / DT;
    const steps = Math.min(MAX_STEPS, Math.floor(want));
    this.carry = steps < MAX_STEPS ? (want - steps) * DT : 0;
    let released = 0;
    const p = this.params;
    const cable = this.cable;
    const last = cable.n - 1;
    for (let s = 0; s < steps; s++) {
      const scale = drugScale(p.drug, this.useBlock);
      cable.step(DT, this.stimulating ? p.stimAmp : 0, { tempC: p.tempC, scale });
      this.time += DT;
      const v0 = cable.v[0]!;
      this.dvdt = (v0 - this.prevV) / DT;
      this.prevV = v0;
      if (!this.somaAbove && v0 > 0) {
        this.spikes += 1;
        this.spikeTimes.push(this.time);
        this.lastPeak = this.time;
        if (p.drug === 'lidocaine') this.useBlock = Math.min(1, this.useBlock + USE_BLOCK_STEP);
        this.crossA = this.crossB = -1;
      }
      this.somaAbove = v0 > 0;
      if (this.crossA < 0 && cable.v[this.probeA]! > -20) this.crossA = this.time;
      if (this.crossA >= 0 && this.crossB < 0 && cable.v[this.probeB]! > -20) {
        this.crossB = this.time;
        this.lastVelocity = velocity(
          cable.comps[this.probeA]!.x,
          this.crossA,
          cable.comps[this.probeB]!.x,
          this.crossB,
        );
      }
      const vEnd = cable.v[last]!;
      if (!this.endAbove && vEnd > -20) this.synapse.spike();
      this.endAbove = vEnd > -20;
      released += this.synapse.step(DT);
      this.useBlock *= Math.exp(-DT / USE_BLOCK_TAU);
      this.sampleAcc += DT;
      if (this.sampleAcc >= SAMPLE_MS - 1e-9) {
        this.sampleAcc -= SAMPLE_MS;
        this.soma.push(v0 + HH.displayShift);
        this.post.push(this.synapse.v);
        this.gm.push(cable.m[0]!);
        this.gh.push(cable.h[0]!);
        this.gn.push(cable.nGate[0]!);
      }
    }
    while (this.spikeTimes.length && this.spikeTimes[0]! < this.time - 1000)
      this.spikeTimes.shift();
    return released;
  }

  readout(): Readout {
    const window = Math.min(1000, Math.max(this.time, 1));
    return {
      phase: phaseOf(this.cable.v[0]!, this.dvdt, this.time - this.lastPeak),
      spikes: this.spikes,
      rateHz: (this.spikeTimes.length / window) * 1000,
      velocity: this.lastVelocity,
      postSpikes: this.synapse.postSpikes,
      released: this.synapse.totalReleased,
      pool: this.synapse.pool,
    };
  }

  /** Gates of the node of Ranvier nearest the middle of the axon, for the membrane view. */
  midGates(): { m: number; h: number; n: number; v: number } {
    const i = this.cable.indexAt(0.5);
    const c = this.cable;
    return { m: c.m[i]!, h: c.h[i]!, n: c.nGate[i]!, v: c.v[i]! };
  }
}
