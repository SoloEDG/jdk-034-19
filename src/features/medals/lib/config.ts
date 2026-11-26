import type { MedalConfig } from '../../../shared/types';

export const defaultCheckpointIds = ['08', '12', '16'];
export const defaultMinMargin = 4;

export function medalEventKey(routeId: string, checkpointIds: string[], minMargin: number) {
  const points = [...new Set(checkpointIds)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join('-');
  const margin = Math.round(minMargin * 10) / 10;
  return `${routeId}::cp:${points || 'none'}::margin:${margin}`;
}

export function createMedalConfig(input: {
  routeId: string;
  checkpointIds: string[];
  minMargin: number;
  createdAt?: number;
}): MedalConfig {
  const checkpointIds = [...new Set(input.checkpointIds)];
  const minMargin = Math.round(input.minMargin * 10) / 10;
  return {
    eventKey: medalEventKey(input.routeId, checkpointIds, minMargin),
    routeId: input.routeId,
    checkpointIds,
    minMargin,
    createdAt: input.createdAt ?? Date.now(),
  };
}
