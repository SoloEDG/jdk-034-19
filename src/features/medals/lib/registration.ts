import type { Contacts, RegistrationRecord, Route } from '../../../shared/types';
import { loadReport } from '../../limbs';

export type RegistrationIssue = 'incomplete-contact' | 'duplicate-contact' | 'support-margin' | 'energy';

export interface RegistrationEligibility {
  eligible: boolean;
  issues: RegistrationIssue[];
  report: ReturnType<typeof loadReport>;
}

export function auditRegistration(
  route: Route,
  contacts: Contacts,
  minMargin: number,
  energy: number,
): RegistrationEligibility {
  const report = loadReport(route, contacts);
  const ids = Object.values(contacts ?? {});
  const issues: RegistrationIssue[] = [];
  if (!report.allContact) issues.push('incomplete-contact');
  if (new Set(ids).size !== ids.length) issues.push('duplicate-contact');
  if (report.margin + 0.05 < minMargin) issues.push('support-margin');
  if (energy + 0.01 < report.staminaCost) issues.push('energy');
  return { eligible: issues.length === 0, issues, report };
}

export function createRegistration(input: {
  route: Route;
  contacts: Contacts;
  minMargin: number;
  energyBefore: number;
  afterMove: number;
  checkpointId?: string | null;
  id?: string;
  at?: number;
}): { registration: RegistrationRecord; eligibility: RegistrationEligibility } {
  const eligibility = auditRegistration(input.route, input.contacts, input.minMargin, input.energyBefore);
  const { report } = eligibility;
  const registration: RegistrationRecord = {
    id: input.id ?? `reg-${input.afterMove}-${input.checkpointId ?? 'free'}-${Math.round(input.at ?? Date.now())}`,
    afterMove: input.afterMove,
    checkpointId: input.checkpointId ?? null,
    contacts: { ...input.contacts },
    support: report,
    cost: report.staminaCost,
    energyBefore: Math.round(input.energyBefore * 10) / 10,
    energyAfter: Math.max(0, Math.round((input.energyBefore - report.staminaCost) * 10) / 10),
    at: input.at ?? Date.now(),
  };
  return { registration, eligibility };
}

export const registrationIssueText: Record<RegistrationIssue, string> = {
  'incomplete-contact': '停稳登记需要四肢实际接触岩点',
  'duplicate-contact': '四肢不能重叠在同一个支点',
  'support-margin': '支撑余量未达到本场最低要求',
  energy: '剩余体力不足以承担停稳负荷',
};
