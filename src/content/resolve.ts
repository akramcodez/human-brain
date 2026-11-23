import { sideOfPart } from './structures';

export function partForContent(
  contentId: string,
  fromPart: string,
  ids: readonly string[],
): string | null {
  const has = (id: string) => ids.includes(id);
  const side = sideOfPart(fromPart);
  const candidates = [
    side === 'left' ? `${contentId}_l` : side === 'right' ? `${contentId}_r` : null,
    contentId,
    `${contentId}_l`,
    `${contentId}_r`,
  ];
  for (const c of candidates) if (c && has(c)) return c;
  return null;
}
