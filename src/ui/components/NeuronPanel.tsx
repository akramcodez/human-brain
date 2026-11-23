import { useEffect, useRef } from 'preact/hooks';
import { setDrug, setTransmitter } from '../../app/actions';
import { readout, sim } from '../../app/neuron-state';
import {
  TEMP_RANGE,
  drug,
  myelin,
  neuronScene,
  releaseP,
  showGates,
  stimAmp,
  stimDur,
  tempC,
  transmitter,
} from '../../app/state';
import { DRUGS, PHASE_LABELS, type Drug } from '../../sim/hh';
import { POST, TRANSMITTERS, TRANSMITTER_INFO, type Transmitter } from '../../sim/synapse';
import type { Trace } from '../../sim/neuron-sim';
import './NeuronPanel.css';

const DRUG_LABELS: Record<Drug, string> = {
  none: 'No drug',
  ttx: 'TTX (blocks Na+)',
  lidocaine: 'Lidocaine (use-dependent)',
  tea: 'TEA (blocks K+)',
  ssri: 'SSRI (slows 5-HT reuptake)',
};

const V_MIN = -90;
const V_MAX = 50;

function cssVar(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

function drawTrace(
  ctx: CanvasRenderingContext2D,
  trace: Trace,
  w: number,
  h: number,
  map: (v: number) => number,
) {
  const n = trace.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * w;
    const y = h - map(trace.at(i)) * h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function Scope() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const volts = (v: number) => (v - V_MIN) / (V_MAX - V_MIN);
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const ink2 = cssVar(canvas, '--ink-2');
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = ink2;
      ctx.globalAlpha = 0.6;
      for (const level of [POST.threshold, POST.rest]) {
        const y = h - volts(level) * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (showGates.peek()) {
        ctx.lineWidth = 1.25;
        const gate = (g: number) => g;
        ctx.strokeStyle = cssVar(canvas, '--warn');
        drawTrace(ctx, sim.gm, w, h, gate);
        ctx.strokeStyle = cssVar(canvas, '--good');
        drawTrace(ctx, sim.gh, w, h, gate);
        ctx.strokeStyle = cssVar(canvas, '--ink-2');
        drawTrace(ctx, sim.gn, w, h, gate);
      }
      if (neuronScene.peek() === 'synapse') {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = cssVar(canvas, '--bad');
        drawTrace(ctx, sim.post, w, h, volts);
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = cssVar(canvas, '--accent');
      drawTrace(ctx, sim.soma, w, h, volts);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <canvas
      ref={ref}
      class="np-scope"
      role="img"
      aria-label="Membrane voltage over the last 60 milliseconds of model time"
    />
  );
}

export function NeuronPanel() {
  const r = readout.value;
  const scene = neuronScene.value;
  const tx = transmitter.value;
  const info = TRANSMITTER_INFO[tx];
  const hot = tempC.value > 20;
  return (
    <aside class="neuron-panel glass" aria-label="Neuron model">
      <p class="stage-card__kicker">Hodgkin-Huxley model</p>
      <h2 class="np-phase" aria-live="polite">
        {PHASE_LABELS[r.phase]}
      </h2>
      <Scope />
      <p class="np-legend">
        <span class="np-key np-key--soma">soma</span>
        {scene === 'synapse' && <span class="np-key np-key--post">target cell</span>}
        <span>dashed: threshold -55, rest -70 mV</span>
      </p>
      <dl class="np-readouts">
        <div>
          <dt>Spikes</dt>
          <dd>{r.spikes}</dd>
        </div>
        <div>
          <dt>Rate</dt>
          <dd>{Math.round(r.rateHz)} Hz</dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd>{r.velocity === null ? 'n/a' : `${r.velocity.toFixed(1)} m/s`}</dd>
        </div>
        {scene === 'synapse' && (
          <>
            <div>
              <dt>Released</dt>
              <dd>{r.released}</dd>
            </div>
            <div>
              <dt>Docked</dt>
              <dd>{r.pool.toFixed(1)}</dd>
            </div>
            <div>
              <dt>Target spikes</dt>
              <dd>{r.postSpikes}</dd>
            </div>
          </>
        )}
      </dl>

      <div class="np-controls">
        <label class="np-row">
          <span>Stimulus</span>
          <input
            class="range"
            type="range"
            min={0}
            max={30}
            step={0.5}
            value={stimAmp.value}
            aria-valuetext={`${stimAmp.value} microamps per square centimetre`}
            onInput={(e) => {
              stimAmp.value = Number(e.currentTarget.value);
            }}
          />
          <output>{stimAmp.value} µA/cm²</output>
        </label>
        <label class="np-row">
          <span>Pulse</span>
          <input
            class="range"
            type="range"
            min={0.2}
            max={5}
            step={0.1}
            value={stimDur.value}
            aria-valuetext={`${stimDur.value} milliseconds`}
            onInput={(e) => {
              stimDur.value = Number(e.currentTarget.value);
            }}
          />
          <output>{stimDur.value.toFixed(1)} ms</output>
        </label>
        <label class="np-row">
          <span>Temperature</span>
          <input
            class="range"
            type="range"
            min={TEMP_RANGE[0]}
            max={TEMP_RANGE[1]}
            step={0.1}
            value={tempC.value}
            aria-valuetext={`${tempC.value.toFixed(1)} degrees Celsius`}
            onInput={(e) => {
              tempC.value = Number(e.currentTarget.value);
            }}
          />
          <output>{tempC.value.toFixed(1)} °C</output>
        </label>
        {hot && (
          <p class="stage-card__note">
            Squid axon kinetics speed up with heat. Past about 20 °C the spike gets too brief to
            charge the next stretch of axon and conduction fails (heat block).
          </p>
        )}
        <label class="np-row np-check">
          <input
            type="checkbox"
            checked={myelin.value}
            onChange={(e) => {
              myelin.value = e.currentTarget.checked;
            }}
          />
          <span>Myelin sheath</span>
        </label>
        <label class="np-row np-check">
          <input
            type="checkbox"
            checked={showGates.value}
            onChange={(e) => {
              showGates.value = e.currentTarget.checked;
            }}
          />
          <span>Show gates (m, h, n)</span>
        </label>
        <label class="np-row">
          <span>Drug</span>
          <select
            class="select"
            value={drug.value}
            onChange={(e) => setDrug(e.currentTarget.value as Drug)}
          >
            {DRUGS.map((d) => (
              <option key={d} value={d}>
                {DRUG_LABELS[d]}
              </option>
            ))}
          </select>
        </label>
        {scene === 'synapse' && (
          <>
            <label class="np-row">
              <span>Transmitter</span>
              <select
                class="select"
                value={tx}
                onChange={(e) => setTransmitter(e.currentTarget.value as Transmitter)}
              >
                {TRANSMITTERS.map((t) => (
                  <option key={t} value={t}>
                    {TRANSMITTER_INFO[t].label}
                  </option>
                ))}
              </select>
            </label>
            <label class="np-row">
              <span>Release p</span>
              <input
                class="range"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={releaseP.value}
                onInput={(e) => {
                  releaseP.value = Number(e.currentTarget.value);
                }}
              />
              <output>{releaseP.value.toFixed(2)}</output>
            </label>
            <p class="np-receptor">
              {info.label} acts on {info.receptor} receptors
              {info.modulatory ? ', a slow modulatory effect.' : '.'}
            </p>
          </>
        )}
      </div>
    </aside>
  );
}
