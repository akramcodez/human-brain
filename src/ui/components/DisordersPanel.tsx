import { useEffect, useRef, useState } from 'preact/hooks';
import {
  POV_TITLES,
  dataStatus,
  lesionReport,
  msLabel,
  povScenes,
  recruitedIds,
  strokeReport,
  symptoms,
  type PovScene,
} from '../../app/disorder-state';
import {
  LESION_RADIUS,
  braak,
  dbs,
  disorder,
  focus,
  generalise,
  lesionRadius,
  lesionTool,
  lesions,
  levodopa,
  msSeverity,
  msTarget,
  pdLoss,
  povOpen,
  seizureOn,
  strokeTime,
  territory,
  treatedAt,
  warm,
} from '../../app/state';
import { BRAAK_TEXT } from '../../sim/alzheimer';
import { FOCUS_LABELS, type Focus } from '../../sim/epilepsy';
import { MS_TRACTS, conduction, type MsTarget } from '../../sim/ms';
import { parkinson } from '../../sim/parkinson';
import {
  TERRITORIES,
  TERRITORY_LABELS,
  TIME_MAX,
  coreFraction,
  effectiveMinutes,
  MAX_CORE,
  neuronsLost,
  type Territory,
} from '../../sim/stroke';
import { drawPov, type Ink } from '../pov';
import { resetStroke, toggleSeizure } from '../../app/disorder-actions';
import './NeuronPanel.css';
import './DisordersPanel.css';

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI'];

function cssVar(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

function clockText(min: number): string {
  const m = Math.floor(min);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

function neurons(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} billion`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} million`;
  return n.toLocaleString();
}

function Pov({ scene }: { scene: PovScene }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    const start = performance.now();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ink: Ink = {
        ink: cssVar(canvas, '--ink'),
        ink2: cssVar(canvas, '--ink-2'),
        accent: cssVar(canvas, '--accent'),
        bad: cssVar(canvas, '--bad'),
        warn: cssVar(canvas, '--warn'),
        good: cssVar(canvas, '--good'),
        paper: cssVar(canvas, '--bg'),
      };
      const s = sceneRef.current;
      drawPov(ctx, w, h, s, ink, reduce && s.kind !== 'eeg' ? 1e3 : (now - start) / 1000);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} class="dp-pov" role="img" aria-label={POV_TITLES[scene.kind]} />;
}

function StrokeSection() {
  const terr = territory.value;
  const t = strokeTime.value;
  const treated = treatedAt.value;
  const report = strokeReport.value;
  const core = MAX_CORE * coreFraction(effectiveMinutes(t, treated));
  return (
    <>
      <label class="np-row">
        <span>Artery</span>
        <select
          class="select"
          value={terr}
          onChange={(e) => {
            territory.value = e.currentTarget.value as Territory;
            resetStroke();
          }}
        >
          {TERRITORIES.map((x) => (
            <option key={x} value={x}>
              {TERRITORY_LABELS[x]}
            </option>
          ))}
        </select>
      </label>
      <label class="np-row">
        <span>Time</span>
        <input
          class="range"
          type="range"
          min={0}
          max={TIME_MAX}
          step={1}
          value={t}
          aria-valuetext={`${Math.round(t)} minutes since the stroke began`}
          onInput={(e) => {
            const v = Number(e.currentTarget.value);
            strokeTime.value = v;
            if (treated !== null && v < treated) treatedAt.value = null;
          }}
        />
        <output>{clockText(t)}</output>
      </label>
      <div class="dp-actions">
        <button
          type="button"
          class="chip"
          disabled={treated !== null || t <= 0}
          onClick={() => (treatedAt.value = strokeTime.value)}
        >
          {treated === null ? 'Open the artery now' : `Treated at ${clockText(treated)}`}
        </button>
      </div>
      <dl class="np-readouts">
        <div>
          <dt>Neurons lost</dt>
          <dd>{neurons(neuronsLost(terr, t, treated))}</dd>
        </div>
        <div>
          <dt>Core</dt>
          <dd>{Math.round(core * 100)}%</dd>
        </div>
        <div>
          <dt>{treated === null ? 'At risk' : 'Infarct'}</dt>
          <dd>{report ? `${Math.round(report.ml)} ml` : '...'}</dd>
        </div>
      </dl>
      <p class="dp-legend">
        <span class="dp-key dp-key--core">core, already dead</span>
        <span class="dp-key dp-key--pen">penumbra, can still be saved</span>
      </p>
    </>
  );
}

function ParkinsonSection() {
  const loss = pdLoss.value;
  const s = parkinson({ loss, levodopa: levodopa.value, dbs: dbs.value });
  return (
    <>
      <label class="np-row">
        <span>Cells lost</span>
        <input
          class="range"
          type="range"
          min={0}
          max={0.9}
          step={0.01}
          value={loss}
          aria-valuetext={`${Math.round(loss * 100)} percent of dopamine neurons lost`}
          onInput={(e) => (pdLoss.value = Number(e.currentTarget.value))}
        />
        <output>{Math.round(loss * 100)}%</output>
      </label>
      <label class="np-row np-check">
        <input
          type="checkbox"
          checked={levodopa.value}
          onChange={(e) => (levodopa.value = e.currentTarget.checked)}
        />
        <span>Levodopa (replaces dopamine)</span>
      </label>
      <label class="np-row np-check">
        <input
          type="checkbox"
          checked={dbs.value}
          onChange={(e) => (dbs.value = e.currentTarget.checked)}
        />
        <span>Deep brain stimulation (subthalamic nucleus)</span>
      </label>
      <dl class="np-readouts">
        <div>
          <dt>Dopamine</dt>
          <dd>{Math.round(s.dopamine * 100)}%</dd>
        </div>
        <div>
          <dt>Movement</dt>
          <dd>{Math.round(s.movement * 100)}%</dd>
        </div>
        <div>
          <dt>Tremor</dt>
          <dd>{Math.round(s.tremor * 100)}%</dd>
        </div>
      </dl>
    </>
  );
}

function AlzheimerSection() {
  const stage = braak.value;
  return (
    <>
      <label class="np-row">
        <span>Braak stage</span>
        <input
          class="range"
          type="range"
          min={0}
          max={6}
          step={1}
          value={stage}
          aria-valuetext={`Braak stage ${ROMAN[stage]}`}
          onInput={(e) => (braak.value = Number(e.currentTarget.value))}
        />
        <output>{ROMAN[stage]}</output>
      </label>
      <p class="dp-text">{BRAAK_TEXT[stage]}</p>
      <p class="dp-legend">
        <span class="dp-key dp-key--tangle">tau tangles</span>
        <span>shrinking parts are drawn smaller and greyer</span>
      </p>
    </>
  );
}

function EpilepsySection() {
  const n = recruitedIds.value.length;
  return (
    <>
      <label class="np-row">
        <span>Focus</span>
        <select
          class="select"
          value={focus.value}
          onChange={(e) => (focus.value = e.currentTarget.value as Focus)}
        >
          {(Object.keys(FOCUS_LABELS) as Focus[]).map((f) => (
            <option key={f} value={f}>
              {FOCUS_LABELS[f]}
            </option>
          ))}
        </select>
      </label>
      <label class="np-row np-check">
        <input
          type="checkbox"
          checked={generalise.value}
          onChange={(e) => (generalise.value = e.currentTarget.checked)}
        />
        <span>Let it cross the corpus callosum</span>
      </label>
      <div class="dp-actions">
        <button type="button" class="chip" onClick={toggleSeizure}>
          {seizureOn.value ? 'Stop the seizure' : 'Start a seizure'}
        </button>
        <span class="dp-count">{seizureOn.value ? `${n} regions involved` : ''}</span>
      </div>
    </>
  );
}

function MsSection() {
  const sev = msSeverity.value;
  const c = conduction(sev, warm.value);
  return (
    <>
      <label class="np-row">
        <span>Plaque in</span>
        <select
          class="select"
          value={msTarget.value}
          onChange={(e) => (msTarget.value = e.currentTarget.value as MsTarget)}
        >
          {(Object.keys(MS_TRACTS) as MsTarget[]).map((k) => (
            <option key={k} value={k}>
              {MS_TRACTS[k].label}
            </option>
          ))}
        </select>
      </label>
      <label class="np-row">
        <span>Damage</span>
        <input
          class="range"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={sev}
          aria-valuetext={`${Math.round(sev * 100)} percent myelin loss`}
          onInput={(e) => (msSeverity.value = Number(e.currentTarget.value))}
        />
        <output>{Math.round(sev * 100)}%</output>
      </label>
      <label class="np-row np-check">
        <input
          type="checkbox"
          checked={warm.value}
          onChange={(e) => (warm.value = e.currentTarget.checked)}
        />
        <span>Hot bath or fever</span>
      </label>
      <dl class="np-readouts">
        <div>
          <dt>Gets through</dt>
          <dd>{Math.round(c * 100)}%</dd>
        </div>
        <div class="dp-wide">
          <dt>Where</dt>
          <dd>{msLabel.value}</dd>
        </div>
      </dl>
    </>
  );
}

function LesionSection() {
  const list = lesions.value;
  const report = lesionReport.value;
  return (
    <>
      <label class="np-row">
        <span>Size</span>
        <input
          class="range"
          type="range"
          min={LESION_RADIUS[0]}
          max={LESION_RADIUS[1]}
          step={1}
          value={lesionRadius.value}
          aria-valuetext={`${lesionRadius.value} millimetre radius`}
          onInput={(e) => (lesionRadius.value = Number(e.currentTarget.value))}
        />
        <output>{lesionRadius.value} mm</output>
      </label>
      <div class="dp-actions">
        <button
          type="button"
          class="chip"
          aria-pressed={lesionTool.value}
          onClick={() => (lesionTool.value = !lesionTool.value)}
        >
          {lesionTool.value ? 'Done placing' : 'Place a lesion'}
        </button>
        <button
          type="button"
          class="chip"
          disabled={!list.length}
          onClick={() => (lesions.value = list.slice(0, -1))}
        >
          Undo
        </button>
        <button
          type="button"
          class="chip"
          disabled={!list.length}
          onClick={() => (lesions.value = [])}
        >
          Clear
        </button>
      </div>
      <p class="dp-text">
        {lesionTool.value
          ? 'Click the brain to place a lesion. Drag still turns it.'
          : list.length
            ? `${list.length} lesion${list.length > 1 ? 's' : ''}, ${report ? Math.round(report.ml) : '...'} ml of tissue.`
            : 'Place lesions anywhere to see which functions fail.'}
      </p>
    </>
  );
}

const SECTIONS = {
  stroke: StrokeSection,
  parkinson: ParkinsonSection,
  alzheimer: AlzheimerSection,
  epilepsy: EpilepsySection,
  ms: MsSection,
  lesion: LesionSection,
};

const KICKERS = {
  stroke: 'Ischaemic stroke',
  parkinson: "Person with Parkinson's",
  alzheimer: "Alzheimer's disease",
  epilepsy: 'Focal epilepsy',
  ms: 'Multiple sclerosis',
  lesion: 'Lesion tool',
};

export function DisordersPanel() {
  const which = disorder.value;
  const Section = SECTIONS[which];
  const list = symptoms.value;
  const scenes = povScenes.value;
  const [tab, setTab] = useState(0);
  const scene = scenes[Math.min(tab, scenes.length - 1)];
  const status = dataStatus.value;
  return (
    <aside class="neuron-panel disorders-panel glass" aria-label="Disorder model">
      <p class="stage-card__kicker">{KICKERS[which]}</p>
      <div class="np-controls">
        <Section />
      </div>

      <h3 class="dp-head">What changes</h3>
      {status === 'loading' && <p class="dp-text">Loading the brain atlas...</p>}
      {status === 'error' && <p class="dp-text">The brain atlas did not load. Try reloading.</p>}
      <ul class="dp-symptoms" aria-live="polite">
        {list.map((s) => (
          <li key={s.id}>
            <strong>{s.label}</strong>
            <span>{s.body}</span>
          </li>
        ))}
        {status === 'ready' && !list.length && (
          <li>
            <strong>Nothing obvious</strong>
            <span>This damage does not hit a region the model links to a clear symptom.</span>
          </li>
        )}
      </ul>

      {scene && (
        <section class="dp-pov-wrap">
          <div class="dp-pov-head">
            <h3 class="dp-head">{POV_TITLES[scene.kind]}</h3>
            <button
              type="button"
              class="chip"
              aria-expanded={povOpen.value}
              onClick={() => (povOpen.value = !povOpen.value)}
            >
              {povOpen.value ? 'Hide' : 'Show'}
            </button>
          </div>
          {scenes.length > 1 && (
            <div class="dp-tabs" role="group" aria-label="Point of view">
              {scenes.map((s, i) => (
                <button
                  key={s.kind}
                  type="button"
                  class="seg"
                  aria-pressed={s === scene}
                  onClick={() => setTab(i)}
                >
                  {POV_TITLES[s.kind]}
                </button>
              ))}
            </div>
          )}
          {povOpen.value && <Pov scene={scene} />}
        </section>
      )}

      {which === 'stroke' && (
        <div class="dp-fast">
          <strong>Spot a stroke: FAST</strong>
          <span>
            <b>F</b>ace drooping, <b>A</b>rm weakness, <b>S</b>peech difficulty, <b>T</b>ime to call
            emergency services.
          </span>
        </div>
      )}
      <p class="dp-safety">
        Educational simulation. Not medical advice. If you think someone is having a stroke, call
        emergency services.
      </p>
    </aside>
  );
}
