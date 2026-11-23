import { computed, effect, signal } from '@preact/signals';
import { BRAAK_TEXT, atrophy } from '../sim/alzheimer';
import { FOCI, pinkNoise } from '../sim/epilepsy';
import type { PovTag, Symptom } from '../sim/lesion';
import { conduction, MS_TRACTS } from '../sim/ms';
import { parkinson } from '../sim/parkinson';
import { TIME_MAX, coreCount } from '../sim/stroke';
import type { DisorderData, Evaluation } from './disorder-data';
import {
  braak,
  dbs,
  disorder,
  focus,
  generalise,
  lesions,
  levodopa,
  mode,
  msSeverity,
  msTarget,
  pdLoss,
  seizureOn,
  strokeRunning,
  strokeTime,
  territory,
  treatedAt,
  warm,
} from './state';

export const data = signal<DisorderData | null>(null);
export const dataStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
export const recruitedIds = signal<string[]>([]);

/** Minutes of stroke time per second of real time while the clock runs. */
export const STROKE_RATE = 8;
export const EEG_HZ = 120;
export const EEG_SAMPLES = EEG_HZ * 5;
export const EEG_CHANNELS = 8;
/** Ring buffer of EEG samples, channel-major. */
export const eeg = { data: new Float32Array(EEG_CHANNELS * EEG_SAMPLES), head: 0 };

export function loadDisorderData(): void {
  if (dataStatus.peek() !== 'idle') return;
  dataStatus.value = 'loading';
  import('./disorder-data')
    .then(({ buildDisorderData }) => buildDisorderData(document.baseURI))
    .then((d) => {
      data.value = d;
      dataStatus.value = 'ready';
    })
    .catch((error: unknown) => {
      console.error(error);
      dataStatus.value = 'error';
    });
}

function memo<K, V>(fn: (key: K) => V): (key: K, id: string) => V {
  let lastId = '';
  let last: V | undefined;
  return (key, id) => {
    if (id !== lastId || last === undefined) {
      last = fn(key);
      lastId = id;
    }
    return last;
  };
}

const strokeEval = memo(({ d, mask }: { d: DisorderData; mask: () => Uint8Array }) =>
  d.evaluate(mask()),
);
const lesionEval = memo(({ d, mask }: { d: DisorderData; mask: () => Uint8Array }) =>
  d.evaluate(mask()),
);

/** Rule-based symptoms for the stroke territory: the whole territory until treated, then the core. */
export const strokeReport = computed<Evaluation | null>(() => {
  const d = data.value;
  if (!d || disorder.value !== 'stroke') return null;
  const terr = territory.value;
  const order = d.order(terr);
  const treated = treatedAt.value;
  const n = treated === null ? order.length : coreCount(order.length, strokeTime.value, treated);
  return strokeEval(
    {
      d,
      mask: () => {
        const mask = new Uint8Array(d.vol.labels.length);
        for (let i = 0; i < n; i++) mask[order[i]!] = 1;
        return mask;
      },
    },
    `${terr}|${n}`,
  );
});

export const lesionReport = computed<Evaluation | null>(() => {
  const d = data.value;
  const list = lesions.value;
  if (!d || disorder.value !== 'lesion') return null;
  return lesionEval({ d, mask: () => d.lesionMask(list) }, JSON.stringify(list));
});

const sym = (id: string, label: string, body: string, pov: PovTag[] = []): Symptom => ({
  id,
  label,
  body,
  pov,
});

function parkinsonSymptoms(): Symptom[] {
  const s = parkinson({ loss: pdLoss.value, levodopa: levodopa.value, dbs: dbs.value });
  const out: Symptom[] = [];
  if (s.movement > 0.85 && s.tremor < 0.15) {
    out.push(
      sym(
        'pd_silent',
        'No movement symptoms yet',
        'The brain makes up for the loss until about 60 to 80% of the dopamine cells in the substantia nigra are gone.',
      ),
    );
  }
  if (s.movement <= 0.85)
    out.push(
      sym(
        'pd_slow',
        'Slow, small movements',
        'With less dopamine the indirect pathway wins and the basal ganglia hold the thalamus back, so every movement takes more effort. Handwriting gets smaller.',
        ['parkinsonism'],
      ),
    );
  if (s.movement <= 0.55)
    out.push(
      sym(
        'pd_rigid',
        'Stiff muscles and a shuffling walk',
        'Steps get short, arms stop swinging and turning around takes several small steps.',
      ),
    );
  if (s.tremor >= 0.15)
    out.push(
      sym(
        'pd_tremor',
        'Tremor at rest, about 5 per second',
        'The hand shakes most when it is still and settles during a purposeful movement.',
        ['parkinsonism'],
      ),
    );
  return out;
}

function alzheimerSymptoms(): Symptom[] {
  const stage = braak.value;
  const out: Symptom[] = [];
  if (atrophy('hippocampus', stage) < 0.3)
    out.push(sym('ad_silent', 'No clear symptoms yet', BRAAK_TEXT[stage]!));
  else
    out.push(
      sym(
        'ad_memory',
        'New memories fade',
        'The hippocampus binds a day into lasting memory. As it shrinks, recent events and conversations slip away while old memories stay.',
        ['amnesia'],
      ),
    );
  if (stage >= 4)
    out.push(
      sym(
        'ad_words',
        'Losing words, dates and names',
        'Temporal association cortex holds meanings and names, so finding the right word gets harder.',
      ),
    );
  if (stage >= 5)
    out.push(
      sym(
        'ad_way',
        'Getting lost and trouble planning',
        'Parietal and frontal association cortex handle space, sequence and judgement.',
      ),
    );
  if (stage >= 6)
    out.push(
      sym(
        'ad_daily',
        'Needs help with daily life',
        'Dressing, washing and eating need support. Movement and vision areas are among the last to go.',
      ),
    );
  return out;
}

function epilepsySymptoms(): Symptom[] {
  if (!seizureOn.value)
    return [
      sym(
        'ep_idle',
        'Between seizures',
        'Most of the time the cortex works normally. Start a seizure to watch it begin at the focus and spread.',
      ),
    ];
  const ids = recruitedIds.value;
  const out: Symptom[] = [];
  const f = focus.value;
  if (f === 'temporal_l' || f === 'hippocampus_l') {
    out.push(
      sym(
        'ep_aura',
        'A rising feeling, deja vu or a strange smell',
        'A focal aware seizure in the temporal lobe. The person knows it is happening.',
      ),
    );
    if (ids.length >= 4)
      out.push(
        sym(
          'ep_impaired',
          'Staring, lip smacking, not answering',
          'As the discharge spreads through the temporal lobe and limbic system, awareness is lost. Memory of the seizure is patchy afterwards.',
          ['amnesia'],
        ),
      );
  } else if (f === 'frontal_r') {
    out.push(
      sym(
        'ep_motor',
        'Jerking of the left arm',
        'The right motor areas move the left side. Jerks can march from the hand up the arm as the discharge spreads along the motor strip.',
        ['weak_l'],
      ),
    );
  } else {
    out.push(
      sym(
        'ep_visual',
        'Flashing coloured lights on the left',
        'The right occipital lobe sees the left half of the world, so the lights appear there.',
      ),
    );
  }
  const right = ids.filter((id) => id.endsWith('_r')).length;
  const left = ids.length - right;
  if (left > 2 && right > 2)
    out.push(
      sym(
        'ep_tonic_clonic',
        'Loss of consciousness, stiffening then jerking',
        'Once both hemispheres are involved the seizure becomes bilateral tonic-clonic.',
      ),
    );
  return out;
}

function msSymptoms(): Symptom[] {
  const c = conduction(msSeverity.value, warm.value);
  const target = msTarget.value;
  const out: Symptom[] = [];
  if (c > 0.92) {
    out.push(
      sym(
        'ms_mild',
        'Little or nothing noticeable',
        'Most signals still get through the plaque, only a little slower.',
      ),
    );
  } else if (target === 'optic') {
    out.push(
      sym(
        'ms_optic',
        'Blurred, washed out vision in the left eye',
        'Optic neuritis. Colours look faded, and moving the eye can hurt. Vision usually recovers over weeks.',
        ['eye_l_blind'],
      ),
    );
  } else {
    out.push(
      sym(
        'ms_motor',
        'Weak, stiff right leg that tires quickly',
        'Signals from the left motor cortex slow and drop out at the plaque, so walking gets heavy.',
        ['weak_r'],
      ),
    );
  }
  if (warm.value)
    out.push(
      sym(
        'ms_uhthoff',
        'Worse when hot',
        'Heat makes a damaged stretch of nerve fail more often (Uhthoff phenomenon). Symptoms ease again on cooling down.',
      ),
    );
  return out;
}

export const symptoms = computed<Symptom[]>(() => {
  switch (disorder.value) {
    case 'stroke':
      return strokeReport.value?.symptoms ?? [];
    case 'lesion':
      return lesionReport.value?.symptoms ?? [];
    case 'parkinson':
      return parkinsonSymptoms();
    case 'alzheimer':
      return alzheimerSymptoms();
    case 'epilepsy':
      return epilepsySymptoms();
    case 'ms':
      return msSymptoms();
  }
});

export type VisionLoss = 'l_hemi' | 'r_hemi' | 'bitemporal' | 'eye_l' | 'eye_r';

export type PovScene =
  | { kind: 'vision'; loss: VisionLoss[]; blur: number }
  | { kind: 'motor'; hand: 'l' | 'r'; weak: number; tremor: number; ataxia: number }
  | { kind: 'speech'; type: 'broca' | 'wernicke' | 'conduction' | 'global' }
  | { kind: 'memory'; stage: number }
  | { kind: 'neglect' }
  | { kind: 'eeg' };

export const POV_TITLES: Record<PovScene['kind'], string> = {
  vision: 'What they see',
  motor: 'Tracing a spiral',
  speech: 'What they say',
  memory: 'Remembering five words',
  neglect: 'Drawing a clock',
  eeg: 'EEG, 8 channels',
};

const VISION_TAGS: Partial<Record<PovTag, VisionLoss>> = {
  field_l_hemi: 'l_hemi',
  field_r_hemi: 'r_hemi',
  field_bitemporal: 'bitemporal',
  eye_l_blind: 'eye_l',
  eye_r_blind: 'eye_r',
};

function scenesFromTags(tags: Set<PovTag>): PovScene[] {
  const out: PovScene[] = [];
  const loss = [...tags].flatMap((t) => VISION_TAGS[t] ?? []);
  if (loss.length) out.push({ kind: 'vision', loss, blur: 0 });
  const weakL = tags.has('weak_l');
  const weakR = tags.has('weak_r');
  const ataxL = tags.has('ataxia_l');
  const ataxR = tags.has('ataxia_r');
  if (weakL || weakR || ataxL || ataxR || tags.has('parkinsonism')) {
    const hand = weakR || ataxR ? 'r' : 'l';
    out.push({
      kind: 'motor',
      hand: weakL || weakR || ataxL || ataxR ? hand : 'r',
      weak: weakL || weakR ? 0.7 : 0,
      tremor: tags.has('parkinsonism') ? 0.6 : 0,
      ataxia: ataxL || ataxR ? 0.8 : 0,
    });
  }
  const speech = tags.has('global_aphasia')
    ? 'global'
    : tags.has('wernicke')
      ? 'wernicke'
      : tags.has('broca')
        ? 'broca'
        : tags.has('conduction')
          ? 'conduction'
          : null;
  if (speech) out.push({ kind: 'speech', type: speech });
  if (tags.has('neglect_l')) out.push({ kind: 'neglect' });
  if (tags.has('amnesia')) out.push({ kind: 'memory', stage: 6 });
  return out;
}

export const povScenes = computed<PovScene[]>(() => {
  const tags = new Set(symptoms.value.flatMap((s) => s.pov));
  switch (disorder.value) {
    case 'epilepsy':
      return [{ kind: 'eeg' }];
    case 'alzheimer':
      return [{ kind: 'memory', stage: braak.value }];
    case 'parkinson': {
      const s = parkinson({ loss: pdLoss.value, levodopa: levodopa.value, dbs: dbs.value });
      return [{ kind: 'motor', hand: 'r', weak: 1 - s.movement, tremor: s.tremor, ataxia: 0 }];
    }
    case 'ms': {
      const loss = 1 - conduction(msSeverity.value, warm.value);
      return msTarget.value === 'optic'
        ? [{ kind: 'vision', loss: [], blur: Math.min(1, loss * 1.6) }]
        : [{ kind: 'motor', hand: 'r', weak: Math.min(1, loss * 1.4), tremor: 0, ataxia: 0 }];
    }
    default:
      return scenesFromTags(tags);
  }
});

export const msLabel = computed(() => MS_TRACTS[msTarget.value].label);

/** Runs the stroke clock and the seizure field while Disorders mode is open. */
export function installDisorderDriver(): () => void {
  const stopLoad = effect(() => {
    if (mode.value === 'disorders') loadDisorderData();
  });

  const stopField = effect(() => {
    const d = data.value;
    if (!d) return;
    d.field.setFocus(FOCI[focus.value]);
    d.field.setGeneralise(generalise.value);
  });

  const stopReset = effect(() => {
    const d = data.value;
    if (!d) return;
    void focus.value;
    if (seizureOn.value) d.field.reset();
  });

  let raf = 0;
  let last = 0;
  let sinceList = 0;
  const tick = (now: number) => {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const which = disorder.peek();
    if (which === 'stroke' && strokeRunning.peek()) {
      const next = strokeTime.peek() + dt * STROKE_RATE;
      if (next >= TIME_MAX) {
        strokeTime.value = TIME_MAX;
        strokeRunning.value = false;
      } else strokeTime.value = next;
    }
    const d = data.peek();
    if (d && which === 'epilepsy') {
      const f = d.field;
      f.running = seizureOn.peek();
      const steps = Math.round(dt * EEG_HZ);
      for (let s = 0; s < steps; s++) {
        f.step(1 / EEG_HZ);
        const sample = f.eeg(noise);
        for (let c = 0; c < EEG_CHANNELS; c++) eeg.data[c * EEG_SAMPLES + eeg.head] = sample[c]!;
        eeg.head = (eeg.head + 1) % EEG_SAMPLES;
      }
      sinceList += dt;
      if (sinceList > 0.25) {
        sinceList = 0;
        const ids = f.recruited().map((i) => f.nodes[i]!.id);
        if (ids.join() !== recruitedIds.peek().join()) recruitedIds.value = ids;
      }
    }
    raf = requestAnimationFrame(tick);
  };

  const noise = pinkNoise();
  const stopLoop = effect(() => {
    cancelAnimationFrame(raf);
    last = 0;
    if (mode.value === 'disorders') {
      if (!data.value) return;
      raf = requestAnimationFrame(tick);
    } else {
      strokeRunning.value = false;
    }
  });

  return () => {
    stopLoad();
    stopField();
    stopReset();
    stopLoop();
    cancelAnimationFrame(raf);
  };
}
