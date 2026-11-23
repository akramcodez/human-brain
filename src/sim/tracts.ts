import type { TractLines } from './lesion';

export interface FibreHeader {
  min: [number, number, number];
  max: [number, number, number];
  lines: number;
  points: number;
  tracts: { id: string; firstLine: number; lines: number }[];
}

/** Dequantises fibres.bin into per-tract streamlines in scene metres. */
export function decodeTractLines(meta: FibreHeader, bin: ArrayBuffer): TractLines[] {
  const starts = new Uint32Array(bin, 0, meta.lines + 1);
  const pos = new Uint16Array(bin, (meta.lines + 1) * 4, meta.points * 3);
  const scale = meta.max.map((v, a) => (v - meta.min[a]!) / 65535);
  return meta.tracts.map((t) => {
    const lines: Float32Array[] = [];
    for (let l = t.firstLine; l < t.firstLine + t.lines; l++) {
      const s = starts[l]!;
      const n = starts[l + 1]! - s;
      const out = new Float32Array(n * 3);
      for (let k = 0; k < n * 3; k++) out[k] = meta.min[k % 3]! + pos[s * 3 + k]! * scale[k % 3]!;
      lines.push(out);
    }
    return { id: t.id, lines };
  });
}

/** Mean of the middle point of each streamline, a stable spot to place a lesion or plaque. */
export function tractMidpoint(t: TractLines, at = 0.5): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  for (const line of t.lines) {
    const k = Math.min(line.length / 3 - 1, Math.round((line.length / 3 - 1) * at)) * 3;
    out[0] += line[k]!;
    out[1] += line[k + 1]!;
    out[2] += line[k + 2]!;
  }
  const n = t.lines.length || 1;
  return [out[0] / n, out[1] / n, out[2] / n];
}
