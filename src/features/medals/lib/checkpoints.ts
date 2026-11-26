import type { Contacts, MedalConfig, RegistrationRecord, Route } from '../../../shared/types';
import { auditRegistration, registrationIssueText } from './registration';

export type CheckpointVisualState = 'registered' | 'registerable' | 'reposition';

export interface CheckpointStatus {
  id: string;
  state: CheckpointVisualState;
  current: boolean;
  reason: string;
  registration: RegistrationRecord | null;
}

export function checkpointStatuses(input: {
  route: Route;
  contacts: Contacts;
  config: MedalConfig;
  registrations: RegistrationRecord[];
  energy: number;
}): CheckpointStatus[] {
  const eligibility = auditRegistration(input.route, input.contacts, input.config.minMargin, input.energy);
  return input.config.checkpointIds.map(id => {
    const registration = input.registrations.find(item => item.checkpointId === id) ?? null;
    const current = Object.values(input.contacts).includes(id);
    if (registration) {
      return { id, state: 'registered', current, reason: '已停稳登记', registration };
    }
    if (current && eligibility.eligible) {
      return { id, state: 'registerable', current, reason: '四肢接触且余量达标，可登记', registration: null };
    }
    const reason = !current
      ? '仍需换位，使四肢实际接触该停稳点'
      : eligibility.issues.length
        ? eligibility.issues.map(issue => registrationIssueText[issue]).join('；')
        : '仍需调整支撑姿态';
    return { id, state: 'reposition', current, reason, registration: null };
  });
}
