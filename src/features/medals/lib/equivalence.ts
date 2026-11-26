import type {
  Attempt, Contacts, Move, MoveRecord, RegistrationRecord, Route,
} from '../../../shared/types';
import { evaluate } from '../../actions/lib/evaluate';
import { isHand, loadReport } from '../../limbs';

const ENERGY_EPS = 0.05;
const MARGIN_EPS = 0.05;

export interface IdentifiedMove extends MoveRecord {
  uid: string;
}

export interface Simulation {
  legal: boolean;
  failedIndex: number | null;
  failure: string | null;
  contacts: Contacts;
  energy: number;
  states: Contacts[];
  registrationSnapshots: RegistrationRecord[];
}

export interface LoadChange {
  holdId: string;
  from: number;
  to: number;
  delta: number;
}

export interface RegistrationDifference {
  registrationId: string;
  checkpointId: string | null;
  afterMove: number;
  supportChanged: boolean;
  marginFrom: number;
  marginTo: number;
  energyChanged: boolean;
  energyFrom: number;
  energyTo: number;
  checkpointContactChanged: boolean;
  checkpointPresentFrom: boolean;
  checkpointPresentTo: boolean;
  bearingFrom: string[];
  bearingTo: string[];
  loadChanges: LoadChange[];
  footSwap?: boolean;
  from: RegistrationRecord;
  to: RegistrationRecord;
  message: string;
}

export interface SwapProbe {
  index: number;
  left: Move;
  right: Move;
  footSwap: boolean;
  /** The reordered moves are executable and reach the same contacts. */
  commutable: boolean;
  terminalSame: boolean;
  energySame: boolean;
  registrationsPreserved: boolean;
  equivalent: boolean;
  reasons: string[];
  differences: RegistrationDifference[];
  baseline: Simulation;
  candidate: Simulation;
}

export interface ChainStep {
  /** Adjacent index in the sequence before this swap. */
  index: number;
  probe: SwapProbe;
  applied: boolean;
  title: string;
}

export interface TechniqueReport {
  equivalent: boolean;
  routeId: string;
  summary: string;
  steps: ChainStep[];
  differences: RegistrationDifference[];
  reason?: string;
}

export function cloneContacts(contacts: Contacts): Contacts {
  return { ...contacts };
}

export function sameContacts(a: Contacts, b: Contacts) {
  return (['lh', 'rh', 'lf', 'rf'] as const).every(limb => a?.[limb] === b?.[limb]);
}

export function moveIdentity(move: Move) {
  return `${move.limb}:${move.target}`;
}

export function identifyMoves(moves: MoveRecord[]): IdentifiedMove[] {
  return moves.map((move, index) => ({
    ...move,
    uid: move.uid ?? `move-${index + 1}-${moveIdentity(move.move)}`,
  }));
}

export function initialStateOf(attempt: Attempt, route: Route) {
  return {
    contacts: cloneContacts(attempt.moves[0]?.before ?? route.start),
    energy: route.energy,
  };
}

export function simulateSequence(
  route: Route,
  moves: Array<MoveRecord | IdentifiedMove>,
  registrations: RegistrationRecord[] = [],
  options: {
    initialContacts?: Contacts;
    initialEnergy?: number;
    minMargin?: number;
  } = {},
): Simulation {
  let contacts = cloneContacts(options.initialContacts ?? route.start);
  let energy = options.initialEnergy ?? route.energy;
  const minMargin = options.minMargin ?? Number.NEGATIVE_INFINITY;
  const states: Contacts[] = [cloneContacts(contacts)];
  const sortedRegistrations = [...registrations].sort((a, b) => a.afterMove - b.afterMove);
  const snapshots: RegistrationRecord[] = [];
  let registrationIndex = 0;

  for (let completed = 0; completed <= moves.length; completed += 1) {
    while (
      registrationIndex < sortedRegistrations.length
      && sortedRegistrations[registrationIndex].afterMove === completed
    ) {
      const source = sortedRegistrations[registrationIndex];
      const support = loadReport(route, contacts);
      const cost = support.staminaCost;
      const energyBefore = energy;
      energy -= cost;
      snapshots.push({
        ...source,
        contacts: cloneContacts(contacts),
        support,
        cost,
        energyBefore: Math.round(energyBefore * 10) / 10,
        energyAfter: Math.round(energy * 10) / 10,
      });
      registrationIndex += 1;
    }

    if (completed === moves.length) break;

    const record = moves[completed];
    const preview = evaluate(route, contacts, record.move, energy);
    if (!preview || preview.failure) {
      return {
        legal: false,
        failedIndex: completed,
        failure: preview?.failure ?? 'invalid-target',
        contacts: cloneContacts(contacts),
        energy: Math.round(energy * 10) / 10,
        states,
        registrationSnapshots: snapshots,
      };
    }
    energy -= preview.cost;
    contacts = cloneContacts(preview.next);
    states.push(cloneContacts(contacts));
  }

  // Registrations outside the move timeline cannot be audited.
  const orphan = sortedRegistrations.find(reg => reg.afterMove < 0 || reg.afterMove > moves.length);
  const marginFailure = snapshots.find(reg => reg.support.margin + MARGIN_EPS < minMargin);
  const energyFailure = snapshots.find(reg => reg.energyAfter < -ENERGY_EPS);
  const legal = !orphan && !marginFailure && !energyFailure;

  return {
    legal,
    failedIndex: orphan ? orphan.afterMove : null,
    failure: orphan ? 'orphan-registration' : marginFailure ? 'support-margin' : energyFailure ? 'energy' : null,
    contacts: cloneContacts(contacts),
    energy: Math.round(energy * 10) / 10,
    states,
    registrationSnapshots: snapshots,
  };
}

function compareRegistrations(
  baseline: Simulation,
  candidate: Simulation,
  sources: RegistrationRecord[],
): RegistrationDifference[] {
  return sources.map((source, index) => {
    const from = baseline.registrationSnapshots[index] ?? source;
    const to = candidate.registrationSnapshots[index] ?? source;
    const holdIds = new Set([
      ...Object.keys(from.support.holdForces ?? {}),
      ...Object.keys(to.support.holdForces ?? {}),
    ]);
    const loadChanges = [...holdIds].map(holdId => {
      const fromLoad = from.support.holdForces?.[holdId] ?? 0;
      const toLoad = to.support.holdForces?.[holdId] ?? 0;
      return { holdId, from: fromLoad, to: toLoad, delta: Math.round((toLoad - fromLoad) * 10) / 10 };
    }).filter(change => Math.abs(change.delta) > 0.05)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

    const supportChanged = from.support.signature !== to.support.signature
      || Math.abs(from.support.margin - to.support.margin) > MARGIN_EPS;
    const energyChanged = Math.abs(from.energyBefore - to.energyBefore) > ENERGY_EPS
      || Math.abs(from.energyAfter - to.energyAfter) > ENERGY_EPS;
    const checkpointId = source.checkpointId;
    const checkpointPresentFrom = Boolean(checkpointId && Object.values(from.contacts).includes(checkpointId));
    const checkpointPresentTo = Boolean(checkpointId && Object.values(to.contacts).includes(checkpointId));
    const checkpointContactChanged = checkpointPresentFrom !== checkpointPresentTo;
    const bearingFrom = from.support.primaryHolds ?? [];
    const bearingTo = to.support.primaryHolds ?? [];
    const bearingChanged = bearingFrom.join(',') !== bearingTo.join(',');

    const reasons: string[] = [];
    if (bearingChanged || loadChanges.length) {
      reasons.push(`承重支点由 ${bearingFrom.join('、') || '—'} 变为 ${bearingTo.join('、') || '—'}`);
    }
    if (Math.abs(from.support.margin - to.support.margin) > MARGIN_EPS) {
      reasons.push(`支撑余量 ${from.support.margin.toFixed(1)} → ${to.support.margin.toFixed(1)}`);
    }
    if (energyChanged) {
      reasons.push(`登记体力 ${from.energyBefore}→${from.energyAfter} 变为 ${to.energyBefore}→${to.energyAfter}`);
    }
    if (checkpointContactChanged && checkpointId) {
      reasons.push(`规定点 ${checkpointId} 在调序后${checkpointPresentTo ? '重新进入' : '不再处于'}四肢接触姿态`);
    }

    return {
      registrationId: source.id,
      checkpointId,
      afterMove: source.afterMove,
      supportChanged,
      marginFrom: from.support.margin,
      marginTo: to.support.margin,
      energyChanged,
      energyFrom: from.energyAfter,
      energyTo: to.energyAfter,
      checkpointContactChanged,
      checkpointPresentFrom,
      checkpointPresentTo,
      bearingFrom,
      bearingTo,
      loadChanges,
      from,
      to,
      message: reasons.join('；') || '登记支撑结果一致',
    };
  }).filter(diff => diff.supportChanged || diff.energyChanged || diff.checkpointContactChanged);
}

export function probeSwapAt(
  route: Route,
  moves: Array<MoveRecord | IdentifiedMove>,
  registrations: RegistrationRecord[],
  index: number,
  initial: { contacts: Contacts; energy: number },
  minMargin = Number.NEGATIVE_INFINITY,
): SwapProbe {
  const leftRecord = moves[index];
  const rightRecord = moves[index + 1];
  const left = leftRecord.move;
  const right = rightRecord.move;
  const swapped = [...moves];
  [swapped[index], swapped[index + 1]] = [swapped[index + 1], swapped[index]];

  const baseline = simulateSequence(route, moves, registrations, {
    initialContacts: initial.contacts,
    initialEnergy: initial.energy,
    minMargin,
  });
  const candidate = simulateSequence(route, swapped, registrations, {
    initialContacts: initial.contacts,
    initialEnergy: initial.energy,
    minMargin,
  });

  const terminalSame = sameContacts(baseline.contacts, candidate.contacts);
  const energySame = Math.abs(baseline.energy - candidate.energy) <= ENERGY_EPS;
  const footSwap = !isHand(left.limb) && !isHand(right.limb);
  const differences = compareRegistrations(baseline, candidate, registrations)
    .map(difference => ({ ...difference, footSwap }));
  const registrationsPreserved = differences.length === 0;
  const commutable = candidate.legal && terminalSame;
  const equivalent = commutable && energySame && registrationsPreserved;
  const reasons: string[] = [];
  if (!candidate.legal) reasons.push(`调序后动作不合法（${candidate.failure ?? '未知原因'}，第 ${(candidate.failedIndex ?? 0) + 1} 个动作）`);
  if (!terminalSame) reasons.push('调序后终态接触不同');
  if (!energySame) reasons.push(`总体力由 ${baseline.energy} 变为 ${candidate.energy}`);
  if (!registrationsPreserved) reasons.push('登记时的支撑或体力结果发生变化');

  return {
    index,
    left,
    right,
    footSwap,
    commutable,
    terminalSame,
    energySame,
    registrationsPreserved,
    equivalent,
    reasons,
    differences,
    baseline,
    candidate,
  };
}

function noChainReport(routeId: string, summary: string, reason: string): TechniqueReport {
  return { equivalent: false, routeId, summary, steps: [], differences: [], reason };
}

/**
 * Finds a reviewable adjacent-swap chain from attempt A's move order to B's.
 * Every swap is replayed against the route and must preserve registration
 * support/load maps, registration energy and the terminal pose.
 */
function compareAttemptsUnsafe(a: Attempt, b: Attempt, route: Route): TechniqueReport {
  if (a.routeId !== route.id || b.routeId !== route.id) {
    return noChainReport(route.id, '路线不一致，不能归入同一奖牌赛', 'route-mismatch');
  }
  if (a.result !== 'success' || b.result !== 'success') {
    return noChainReport(route.id, '只有完攀记录才能比对手法', 'not-success');
  }
  if (a.moves.length !== b.moves.length) {
    return noChainReport(route.id, '动作数不同，不能仅由相邻交换得到同一手法', 'length-mismatch');
  }

  const taggedA = identifyMoves(a.moves);
  const available = [...taggedA];
  const targetUids: string[] = [];
  for (const move of b.moves) {
    const foundIndex = available.findIndex(item => moveIdentity(item.move) === moveIdentity(move.move));
    if (foundIndex < 0) {
      return noChainReport(route.id, '动作集合不同，不能仅由相邻交换得到同一手法', 'move-multiset-mismatch');
    }
    targetUids.push(available[foundIndex].uid);
    available.splice(foundIndex, 1);
  }

  const minMargin = a.config?.minMargin ?? Number.NEGATIVE_INFINITY;
  const initial = initialStateOf(a, route);
  const registrations = a.registrations ?? [];
  const current = [...taggedA];
  const steps: ChainStep[] = [];
  const allDifferences: RegistrationDifference[] = [];

  for (let targetIndex = 0; targetIndex < targetUids.length; targetIndex += 1) {
    const desiredUid = targetUids[targetIndex];
    let currentIndex = current.findIndex(move => move.uid === desiredUid);
    while (currentIndex > targetIndex) {
      const swapIndex = currentIndex - 1;
      const probe = probeSwapAt(route, current, registrations, swapIndex, initial, minMargin);
      const title = `交换第 ${swapIndex + 1}、${swapIndex + 2} 个相邻动作`;
      if (!probe.equivalent) {
        steps.push({ index: swapIndex, probe, applied: false, title });
        allDifferences.push(...probe.differences);
        return {
          equivalent: false,
          routeId: route.id,
          summary: probe.commutable
            ? '动作本身可交换，但会改变登记支撑/体力，不能确认同一手法'
            : '相邻动作不能合法交换，不能确认同一手法',
          steps,
          differences: allDifferences,
          reason: probe.commutable ? 'registration-changed' : 'illegal-swap',
        };
      }
      steps.push({ index: swapIndex, probe, applied: true, title });
      [current[swapIndex], current[swapIndex + 1]] = [current[swapIndex + 1], current[swapIndex]];
      currentIndex -= 1;
    }
  }

  const finalSimulation = simulateSequence(route, current, registrations, {
    initialContacts: initial.contacts,
    initialEnergy: initial.energy,
    minMargin,
  });
  const bSimulation = simulateSequence(route, b.moves, b.registrations ?? [], {
    initialContacts: cloneContacts(b.moves[0]?.before ?? route.start),
    initialEnergy: route.energy,
    minMargin: b.config?.minMargin ?? minMargin,
  });

  const terminalSame = sameContacts(finalSimulation.contacts, b.moves[b.moves.length - 1]?.next ?? bSimulation.contacts);
  const energySame = Math.abs(finalSimulation.energy - bSimulation.energy) <= ENERGY_EPS;
  const aRegs = finalSimulation.registrationSnapshots;
  const bRegs = bSimulation.registrationSnapshots;
  const registrationMismatches: RegistrationDifference[] = [];

  if (aRegs.length !== bRegs.length) {
    return {
      equivalent: false, routeId: route.id, steps, differences: allDifferences,
      summary: '登记次数不同，不能确认同一手法', reason: 'registration-count',
    };
  }
  for (let i = 0; i < aRegs.length; i += 1) {
    const ar = aRegs[i];
    const br = bRegs[i];
    const aligned = ar.afterMove === br.afterMove && ar.checkpointId === br.checkpointId;
    const same = aligned && ar.support.signature === br.support.signature
      && Math.abs(ar.support.margin - br.support.margin) <= MARGIN_EPS
      && Math.abs(ar.energyAfter - br.energyAfter) <= ENERGY_EPS;
    if (!same) {
      const diff = compareRegistrations(
        { registrationSnapshots: [ar] } as Simulation,
        { registrationSnapshots: [br] } as Simulation,
        [{ ...ar, id: ar.id || br.id }],
      );
      registrationMismatches.push(...diff);
      allDifferences.push(...diff);
    }
  }

  const equivalent = terminalSame && energySame && registrationMismatches.length === 0;
  return {
    equivalent,
    routeId: route.id,
    steps,
    differences: allDifferences,
    summary: equivalent
      ? `已通过 ${steps.length} 次相邻交换复核，登记支撑、体力和终态均不变`
      : '交换链虽可执行，但两份记录的登记位置、支撑或体力不一致',
    reason: equivalent ? undefined : 'record-alignment',
  };
}

export function compareAttempts(a: Attempt, b: Attempt, route: Route): TechniqueReport {
  try {
    return compareAttemptsUnsafe(a, b, route);
  } catch (error) {
    return {
      equivalent: false,
      routeId: route.id,
      summary: '记录包含无法重放的支点或接触数据，不能确认同一手法',
      steps: [],
      differences: [],
      reason: error instanceof Error ? error.message : 'invalid-record',
    };
  }
}

export interface AttemptReview {
  simulation: Simulation;
  adjacent: SwapProbe[];
  commutableButChanged: SwapProbe[];
  allowedSwaps: SwapProbe[];
}

/** Replays one stored record and probes every adjacent pair for the audit UI. */
export function reviewAttempt(attempt: Attempt, route: Route): AttemptReview {
  const initial = initialStateOf(attempt, route);
  const minMargin = attempt.config?.minMargin ?? Number.NEGATIVE_INFINITY;
  const simulation = simulateSequence(route, attempt.moves, attempt.registrations ?? [], {
    ...initial,
    minMargin,
  });
  const adjacent = attempt.moves.slice(0, -1).map((_, index) =>
    probeSwapAt(route, attempt.moves, attempt.registrations ?? [], index, initial, minMargin));
  return {
    simulation,
    adjacent,
    commutableButChanged: adjacent.filter(probe => probe.commutable && !probe.registrationsPreserved),
    allowedSwaps: adjacent.filter(probe => probe.equivalent),
  };
}

export function selfChainReport(attempt: Attempt, route: Route): TechniqueReport {
  try {
    const review = reviewAttempt(attempt, route);
    const changed = review.commutableButChanged.length;
    const allowed = review.allowedSwaps.length;
    return {
      equivalent: review.simulation.legal,
      routeId: route.id,
      summary: review.simulation.legal
        ? `记录重放通过。${allowed} 个相邻动作可直接等价交换；${changed} 个动作本身可交换，但会改变登记承重或体力，已在下方展示差别。`
        : '记录重放未通过完整合法性复核，不能作为确认手法组的依据。',
      steps: [],
      differences: review.adjacent.flatMap(probe => probe.differences),
      reason: review.simulation.legal ? undefined : review.simulation.failure ?? 'replay-invalid',
    };
  } catch {
    return {
      equivalent: false,
      routeId: route.id,
      summary: '记录包含无法重放的数据，不能生成交换链。',
      steps: [],
      differences: [],
      reason: 'invalid-record',
    };
  }
}
