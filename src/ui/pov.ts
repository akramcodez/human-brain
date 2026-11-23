import { EEG_CHANNELS, EEG_SAMPLES, eeg, type PovScene } from '../app/disorder-state';
import { recall } from '../sim/alzheimer';
import { tremorAt } from '../sim/parkinson';

export interface Ink {
  ink: string;
  ink2: string;
  accent: string;
  bad: string;
  warn: string;
  good: string;
  paper: string;
}

const EEG_NAMES = ['Fp1', 'Fp2', 'C3', 'C4', 'T3', 'T4', 'O1', 'O2'];
const WORDS = ['apple', 'river', 'button', 'garden', 'violin'];
const DELAYS = [1, 10, 30];

const SPEECH: Record<Extract<PovScene, { kind: 'speech' }>['type'], [string, string]> = {
  broca: [
    'Walk... dog. Park... yes. Dog... walk.',
    'Understands well, but words come out slowly and with effort.',
  ],
  wernicke: [
    'Well I went to the parsen and the flinder said the morning was all tables, you know.',
    'Fluent and easy, but the words lose their meaning. Hard to understand others too.',
  ],
  conduction: [
    'Say "red barn". "The bed... red darn... barn, no."',
    'Understands and speaks, but repeating words back is hard.',
  ],
  global: ['... yes ... yes ... oh ...', 'Very little speech and little understanding.'],
};

function scene(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: Ink) {
  ctx.fillStyle = c.paper;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.fillStyle = c.accent;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(x - r, y + r * 0.25, 2 * r, r);
  ctx.globalAlpha = 1;
  ctx.fillStyle = c.warn;
  ctx.beginPath();
  ctx.arc(x + r * 0.45, y - r * 0.45, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.ink;
  ctx.fillRect(x - r * 0.55, y - r * 0.1, r * 0.5, r * 0.35);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y - r * 0.1);
  ctx.lineTo(x - r * 0.3, y - r * 0.4);
  ctx.lineTo(x + r * 0.02, y - r * 0.1);
  ctx.fill();
  ctx.fillStyle = c.good;
  ctx.beginPath();
  ctx.arc(x + r * 0.25, y + r * 0.05, r * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + r * 0.23, y + r * 0.05, r * 0.04, r * 0.22);
}

function vision(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Extract<PovScene, { kind: 'vision' }>,
  c: Ink,
) {
  const r = Math.min(w / 4.6, h / 2.6);
  const eyes: Array<['l' | 'r', number]> = [
    ['l', w / 2 - r * 1.15],
    ['r', w / 2 + r * 1.15],
  ];
  const y = h / 2 - 6;
  for (const [eye, x] of eyes) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    if (eye === 'l' && s.blur > 0) ctx.filter = `blur(${(s.blur * r * 0.12).toFixed(1)}px)`;
    scene(ctx, x, y, r, c);
    ctx.filter = 'none';
    if (eye === 'l' && s.blur > 0) {
      ctx.fillStyle = c.paper;
      ctx.globalAlpha = s.blur * 0.55;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = c.ink;
    for (const loss of s.loss) {
      if (loss === 'l_hemi') ctx.fillRect(x - r, y - r, r, 2 * r);
      if (loss === 'r_hemi') ctx.fillRect(x, y - r, r, 2 * r);
      if (loss === 'bitemporal') ctx.fillRect(eye === 'l' ? x - r : x, y - r, r, 2 * r);
      if (loss === `eye_${eye}`) ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
    ctx.strokeStyle = c.ink2;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = c.ink2;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(eye === 'l' ? 'left eye' : 'right eye', x, y + r + 14);
  }
}

function motor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Extract<PovScene, { kind: 'motor' }>,
  c: Ink,
  t: number,
) {
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) * 0.42;
  const turns = 3;
  const at = (u: number) => {
    const a = u * turns * Math.PI * 2;
    return [cx + Math.cos(a) * R * u, cy + Math.sin(a) * R * u] as const;
  };
  ctx.strokeStyle = c.ink2;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 300; i++) {
    const [x, y] = at(i / 300);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  const period = 6 + 6 * s.weak;
  const reach = 1 - 0.55 * s.weak;
  const progress = Math.min(1, ((t % (period + 1.5)) / period) * reach);
  const steps = Math.max(2, Math.round(progress * 400));
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 2 - s.weak;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * progress;
    const tt = (u / Math.max(0.01, reach)) * period;
    let [x, y] = at(u);
    const [tx, ty] = tremorAt(s.tremor * R * 0.06, tt);
    x += tx;
    y += ty;
    if (s.ataxia > 0) {
      x += Math.sin(tt * 2.3) * s.ataxia * R * 0.08 * (0.4 + u);
      y += Math.cos(tt * 1.7) * s.ataxia * R * 0.08 * (0.4 + u);
    }
    x += Math.sin(tt * 0.6) * s.weak * R * 0.04;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = c.ink2;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${s.hand === 'r' ? 'right' : 'left'} hand`, 8, h - 8);
}

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  max: number,
  lh: number,
) {
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      ctx.fillText(line, x, y);
      y += lh;
      line = word;
    } else line = next;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}

function speech(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Extract<PovScene, { kind: 'speech' }>,
  c: Ink,
  t: number,
) {
  const [said, note] = SPEECH[s.type];
  const shown = said.slice(0, Math.floor((t * 14) % (said.length + 30)));
  ctx.textAlign = 'left';
  ctx.fillStyle = c.ink;
  ctx.font = '20px "Patrick Hand", system-ui, sans-serif';
  const y = wrap(ctx, `"${shown}"`, 14, 34, w - 28, 26);
  ctx.fillStyle = c.ink2;
  ctx.font = '12px system-ui, sans-serif';
  wrap(ctx, note, 14, Math.max(y + 8, h - 40), w - 28, 16);
}

function memory(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Extract<PovScene, { kind: 'memory' }>,
  c: Ink,
) {
  ctx.textAlign = 'left';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = c.ink2;
  ctx.fillText('Words to remember:', 12, 20);
  ctx.fillStyle = c.ink;
  ctx.font = '16px "Patrick Hand", system-ui, sans-serif';
  ctx.fillText(WORDS.join(', '), 12, 40);
  const colW = (w - 24) / DELAYS.length;
  DELAYS.forEach((m, k) => {
    const n = Math.round(5 * recall(s.stage, m));
    const x = 12 + k * colW;
    ctx.fillStyle = c.ink2;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`after ${m} min`, x, 66);
    ctx.font = '15px "Patrick Hand", system-ui, sans-serif';
    WORDS.forEach((word, i) => {
      const kept = i < n;
      ctx.fillStyle = kept ? c.ink : c.ink2;
      ctx.globalAlpha = kept ? 1 : 0.35;
      ctx.fillText(kept ? word : '?', x, 88 + i * 20);
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = n >= 3 ? c.good : n >= 1 ? c.warn : c.bad;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${n} of 5`, x, h - 10);
  });
}

function neglect(ctx: CanvasRenderingContext2D, w: number, h: number, c: Ink) {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.4;
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = c.ink;
  ctx.font = '15px "Patrick Hand", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let n = 1; n <= 12; n++) {
    const a = -Math.PI / 2 + ((n - 0.5) / 12) * Math.PI;
    ctx.fillText(String(n), cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8 + 5);
  }
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.45, cy - r * 0.2);
  ctx.stroke();
  ctx.fillStyle = c.ink2;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('All twelve numbers end up on the right.', 8, h - 8);
}

function eegScene(ctx: CanvasRenderingContext2D, w: number, h: number, c: Ink) {
  const left = 30;
  const lane = h / EEG_CHANNELS;
  const plotW = w - left - 4;
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'left';
  for (let ch = 0; ch < EEG_CHANNELS; ch++) {
    const mid = lane * (ch + 0.5);
    ctx.fillStyle = c.ink2;
    ctx.fillText(EEG_NAMES[ch] ?? '', 2, mid + 3);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < EEG_SAMPLES; i++) {
      const v = eeg.data[ch * EEG_SAMPLES + ((eeg.head + i) % EEG_SAMPLES)]!;
      const x = left + (i / (EEG_SAMPLES - 1)) * plotW;
      const y = mid - Math.max(-1.6, Math.min(1.6, v)) * lane * 0.3;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

export function drawPov(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: PovScene,
  c: Ink,
  t: number,
) {
  ctx.clearRect(0, 0, w, h);
  switch (s.kind) {
    case 'vision':
      return vision(ctx, w, h, s, c);
    case 'motor':
      return motor(ctx, w, h, s, c, t);
    case 'speech':
      return speech(ctx, w, h, s, c, t);
    case 'memory':
      return memory(ctx, w, h, s, c);
    case 'neglect':
      return neglect(ctx, w, h, c);
    case 'eeg':
      return eegScene(ctx, w, h, c);
  }
}
