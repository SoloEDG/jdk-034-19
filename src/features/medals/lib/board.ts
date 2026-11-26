import type { Attempt, Route } from '../../../shared/types';
import { compareAttempts, selfChainReport, type TechniqueReport } from './equivalence';

export type MedalTier = 'gold' | 'silver' | 'bronze' | 'certified';

export interface MedalTechniqueGroup {
  id: string;
  eventKey: string;
  routeId: string;
  rank: number;
  tier: MedalTier;
  medal: string;
  medalLabel: string;
  confirmed: boolean;
  attempts: Attempt[];
  representative: Attempt;
  reports: TechniqueReport[];
  bestReport: TechniqueReport | null;
  selfReport: TechniqueReport;
}

export function isMedalAttempt(attempt: Attempt) {
  return attempt.mode === 'medal';
}

export function isClassicAttempt(attempt: Attempt) {
  return attempt.mode !== 'medal';
}

function rankAttempt(a: Attempt, b: Attempt) {
  const energyA = a.remainingEnergy ?? a.moves[a.moves.length - 1]?.energyAfter ?? 0;
  const energyB = b.remainingEnergy ?? b.moves[b.moves.length - 1]?.energyAfter ?? 0;
  return energyB - energyA
    || a.moves.length - b.moves.length
    || a.at - b.at;
}

export function buildMedalGroups(input: {
  eventKey: string;
  attempts: Attempt[];
  route: Route;
}): MedalTechniqueGroup[] {
  const records = input.attempts
    .filter(item => item.mode === 'medal'
      && item.eventKey === input.eventKey
      && item.result === 'success'
      && item.qualified !== false)
    .sort((a, b) => a.at - b.at);

  const parent = new Map<string, string>();
  records.forEach(item => parent.set(item.id, item.id));
  const find = (id: string): string => {
    const root = parent.get(id) ?? id;
    if (root === id) return id;
    const next = find(root);
    parent.set(id, next);
    return next;
  };
  const union = (a: string, b: string) => parent.set(find(a), find(b));

  const reports = new Map<string, TechniqueReport>();
  for (let i = 0; i < records.length; i += 1) {
    for (let j = i + 1; j < records.length; j += 1) {
      const report = compareAttempts(records[i], records[j], input.route);
      reports.set(`${records[i].id}__${records[j].id}`, report);
      if (report.equivalent) union(records[i].id, records[j].id);
    }
  }

  const grouped = new Map<string, Attempt[]>();
  records.forEach(item => {
    const root = find(item.id);
    grouped.set(root, [...(grouped.get(root) ?? []), item]);
  });

  const groups = [...grouped.values()].map((attempts, index) => {
    const sorted = [...attempts].sort(rankAttempt);
    const representative = sorted[0];
    const groupReports: TechniqueReport[] = [];
    for (let i = 0; i < attempts.length; i += 1) {
      for (let j = i + 1; j < attempts.length; j += 1) {
        const report = reports.get(`${attempts[i].id}__${attempts[j].id}`)
          ?? reports.get(`${attempts[j].id}__${attempts[i].id}`);
        if (report) groupReports.push(report);
      }
    }
    const bestReport = groupReports.find(report => report.equivalent && report.steps.length > 0)
      ?? groupReports.find(report => report.equivalent)
      ?? null;
    const selfReport = selfChainReport(representative, input.route);
    return {
      id: `technique-${index + 1}-${representative.id}`,
      eventKey: input.eventKey,
      routeId: input.route.id,
      rank: 0,
      tier: 'certified' as MedalTier,
      medal: '🏅',
      medalLabel: '确认手法奖牌',
      confirmed: true,
      attempts: sorted,
      representative,
      reports: groupReports,
      bestReport,
      selfReport,
    } satisfies MedalTechniqueGroup;
  });

  groups.sort((a, b) => b.attempts.length - a.attempts.length || rankAttempt(a.representative, b.representative));
  return groups.map((group, index) => {
    const rank = index + 1;
    if (rank === 1) return { ...group, rank, tier: 'gold', medal: '🥇', medalLabel: '金牌手法组' };
    if (rank === 2) return { ...group, rank, tier: 'silver', medal: '🥈', medalLabel: '银牌手法组' };
    if (rank === 3) return { ...group, rank, tier: 'bronze', medal: '🥉', medalLabel: '铜牌手法组' };
    return { ...group, rank, tier: 'certified', medal: '🏅', medalLabel: '确认手法组' };
  });
}
