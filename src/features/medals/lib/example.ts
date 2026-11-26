import type { MoveRecord, Route } from '../../../shared/types';
import { evaluate } from '../../actions/lib/evaluate';
import { routes } from '../../wall';
import { createRegistration } from './registration';
import { probeSwapAt, type TechniqueReport } from './equivalence';

/**
 * A deterministic, non-persisted illustration of the subtle foot-swap case:
 * the two foot moves commute and finish in the same pose, but a registration
 * between them is loaded through different holds after reordering.
 */
export function footSwapExampleReport(preferredRoute?: Route): TechniqueReport {
  const route = routes.find(item => item.id === 'cedar') ?? preferredRoute ?? routes[0];
  const pair = [
    { limb: 'lf' as const, target: '06' },
    { limb: 'rf' as const, target: '17' },
  ];

  let contacts = { ...route.start };
  let energy = route.energy;
  const moves: MoveRecord[] = [];
  for (let index = 0; index < pair.length; index += 1) {
    const preview = evaluate(route, contacts, pair[index], energy);
    if (!preview || preview.failure) throw new Error('foot swap example is not legal on this route');
    moves.push({
      ...preview,
      uid: `foot-example-${index}`,
      before: { ...contacts },
      energyBefore: energy,
      energyAfter: energy - preview.cost,
    });
    energy -= preview.cost;
    contacts = { ...preview.next };
  }

  const first = moves[0];
  const registration = createRegistration({
    route,
    contacts: first.next,
    minMargin: 4,
    energyBefore: first.energyAfter,
    afterMove: 1,
    checkpointId: '06',
    id: 'foot-swap-example-registration',
  }).registration;

  const probe = probeSwapAt(route, moves, [registration], 0, {
    contacts: { ...route.start },
    energy: route.energy,
  }, 4);

  return {
    equivalent: false,
    routeId: route.id,
    summary: '两个换脚动作本身可合法交换、终态相同；但中间的停稳登记在调序后由不同支点承重，因此不能判为同一手法。',
    steps: [{
      index: 0,
      probe,
      applied: false,
      title: '试交换第 1、2 个相邻换脚动作',
    }],
    differences: probe.differences,
    reason: 'registration-changed',
  };
}
