import raw from './pathways.json';
import type { PathwayDef } from '../sim/scheduler';

export const PATHWAYS = raw as unknown as Record<string, PathwayDef>;
export const PATHWAY_IDS = Object.keys(PATHWAYS);
