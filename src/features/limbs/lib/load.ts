import { clamp, distance } from '../../../shared/geometry';
import type { Contacts, Limb, LoadReport, Route } from '../../../shared/types';
import { grip, holdAt } from '../../wall';
import { balance, body, limbs } from './support';

const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Deterministic load allocation for a fully contacted pose.
 * The percentages are deliberately geometry/capacity based so a reordered
 * intermediate stop produces an auditable change in loaded holds even when
 * the scalar balance margin happens to be similar.
 */
export function loadReport(route: Route, contacts: Contacts): LoadReport {
  const support = balance(route, contacts);
  const center = body(route, contacts);
  const allContact = limbs.every(limb => {
    const id = contacts?.[limb];
    return typeof id === 'string' && route.holds.some(hold => hold.id === id);
  }) && new Set(limbs.map(limb => contacts[limb])).size === 4;

  const raw = limbs.map(limb => {
    const hold = holdAt(route, contacts[limb]);
    const span = Math.max(distance(center, hold), 28);
    // Holds below the centre carry more gravitational load; far and weak
    // contacts need more muscular strain to use as supports.
    const vertical = clamp((hold.y - center.y + 78) / 116, 0.18, 1.7);
    const proximity = clamp(104 / span, 0.55, 1.75);
    const capacity = 0.72 + grip[hold.kind].support / 5;
    return vertical * proximity * capacity;
  });
  const rawTotal = raw.reduce((sum, value) => sum + value, 0) || 1;
  const exactForces = raw.map(value => value / rawTotal * 100);
  const forces = Object.fromEntries(limbs.map((limb, index) => [limb, Math.round(exactForces[index])])) as Record<Limb, number>;

  // Repair accumulated rounding so reports can be checked as a complete load map.
  const forceDelta = 100 - limbs.reduce((sum, limb) => sum + forces[limb], 0);
  if (forceDelta !== 0) {
    const adjustLimb = limbs.reduce((best, limb) => forces[limb] > forces[best] ? limb : best, limbs[0]);
    forces[adjustLimb] += forceDelta;
  }

  const strain = Math.max(0, 2.4 - support.margin);
  const staminaCost = clamp(Math.round(6.4 + route.tilt * 0.075 + strain * 1.15), 1, 24);
  const loads = Object.fromEntries(limbs.map(limb => [limb, round1(forces[limb] / 100 * staminaCost)])) as Record<Limb, number>;
  const holdForces: Record<string, number> = {};
  const holdLoads: Record<string, number> = {};
  for (const limb of limbs) {
    const holdId = contacts[limb];
    holdForces[holdId] = round1((holdForces[holdId] ?? 0) + forces[limb]);
    holdLoads[holdId] = round1((holdLoads[holdId] ?? 0) + loads[limb]);
  }

  const peakForce = Math.max(...limbs.map(limb => forces[limb]));
  const primaryHolds = [...new Set(limbs
    .filter(limb => forces[limb] >= peakForce - 4)
    .map(limb => contacts[limb]))];
  const signature = limbs
    .map(limb => `${limb}:${contacts[limb]}@${Math.round(forces[limb])}`)
    .join('|');

  return {
    ...support,
    forces,
    loads,
    holdForces,
    holdLoads,
    primaryHolds,
    staminaCost,
    allContact,
    signature,
  };
}
