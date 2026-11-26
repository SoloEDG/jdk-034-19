import { computed, ref } from 'vue';
import type { CompetitionMode, Limb, MedalConfig, RegistrationRecord } from '../shared/types';
import { holdAt, routes, useWall } from '../features/wall';
import { balance, loadReport, useLimbs } from '../features/limbs';
import { useStamina } from '../features/stamina';
import { useActions } from '../features/actions';
import { useRecords } from '../features/records';
import {
  buildMedalGroups,
  checkpointStatuses,
  createMedalConfig,
  createRegistration,
  defaultCheckpointIds,
  defaultMinMargin,
  isClassicAttempt,
  reviewAttempt,
} from '../features/medals';

export function useChallenge() {
  const wall = useWall();
  const limbs = useLimbs(wall.route.value.start);
  const stamina = useStamina(wall.route.value.energy);
  const actions = useActions(wall.route, limbs.contacts, limbs.selected, stamina.remaining);
  const records = useRecords();

  const mode = ref<CompetitionMode>('classic');
  const medalEvent = ref<MedalConfig | null>(null);
  const lastMedalConfig = ref<MedalConfig | null>(null);
  const draftCheckpointIds = ref<string[]>([...defaultCheckpointIds]);
  const draftMinMargin = ref(defaultMinMargin);
  const registrations = ref<RegistrationRecord[]>([]);
  const finalized = ref(false);
  const registerError = ref('');
  const focusRegistrationId = ref<string | null>(null);

  const shownRoute = computed(() => routes.find(item => item.id === records.active.value?.routeId) ?? wall.route.value);
  const medalConfigForView = computed<MedalConfig | null>(() => records.active.value?.config ?? medalEvent.value);
  const shownRegistrations = computed<RegistrationRecord[]>(() => {
    if (records.active.value?.registrations) return records.active.value.registrations;
    return registrations.value;
  });
  const focusRegistration = computed(() =>
    shownRegistrations.value.find(item => item.id === focusRegistrationId.value) ?? null);

  const shownContacts = computed(() => {
    if (focusRegistration.value) return focusRegistration.value.contacts;
    const frame = records.frame.value;
    return frame ? (frame.failure ? frame.before : frame.next) : limbs.contacts.value;
  });
  const shownLoad = computed(() => loadReport(shownRoute.value, shownContacts.value));
  const shownBalance = computed(() => balance(shownRoute.value, shownContacts.value));
  const targetMark = computed(() => {
    if (focusRegistration.value) return null;
    const target = records.frame.value?.move.target ?? actions.target.value;
    return target ? holdAt(shownRoute.value, target) : null;
  });

  const checkpointStatus = computed(() => {
    const config = medalConfigForView.value;
    if (!config || config.routeId !== shownRoute.value.id) return [];
    const energy = records.active.value
      ? (focusRegistration.value?.energyAfter
        ?? records.frame.value?.energyAfter
        ?? shownRoute.value.energy)
      : stamina.remaining.value;
    return checkpointStatuses({
      route: shownRoute.value,
      contacts: shownContacts.value,
      config,
      registrations: shownRegistrations.value,
      energy,
    });
  });

  const shownStates = computed(() => {
    if (mode.value === 'medal' && !medalEvent.value && !records.active.value) {
      return Object.fromEntries(shownRoute.value.holds.map(hold => [
        hold.id,
        draftCheckpointIds.value.includes(hold.id) ? 'checkpoint checkpoint-picked setup-point' : 'setup-idle',
      ]));
    }

    const states: Record<string, string> = records.active.value
      ? {
          ...Object.fromEntries(Object.values(shownContacts.value).map(id => [id, 'occupied'])),
          ...(targetMark.value ? { [targetMark.value.id]: 'target' } : {}),
        }
      : { ...actions.states.value };

    for (const status of checkpointStatus.value) {
      states[status.id] = [states[status.id] ?? '', 'checkpoint', status.state].filter(Boolean).join(' ');
    }
    return states;
  });

  const pendingFinish = computed(() =>
    mode.value === 'medal' && actions.result.value === 'success' && !finalized.value);
  const locked = computed(() =>
    Boolean(records.active.value)
    || finalized.value
    || (mode.value === 'classic' && Boolean(actions.result.value)));

  const liveEligibility = computed(() => {
    if (mode.value !== 'medal' || !medalEvent.value) return null;
    const report = shownLoad.value;
    const issues: string[] = [];
    if (!report.allContact) issues.push('需要四肢实际接触');
    if (report.margin + 0.05 < medalEvent.value.minMargin) issues.push('支撑余量不足');
    if (stamina.remaining.value + 0.01 < report.staminaCost) issues.push('体力不足以承担负荷');
    return { eligible: issues.length === 0, issues, report };
  });

  const currentDraftConfig = computed<MedalConfig | null>(() => {
    if (medalEvent.value) return medalEvent.value;
    if (!draftCheckpointIds.value.length) return null;
    return createMedalConfig({
      routeId: wall.route.value.id,
      checkpointIds: draftCheckpointIds.value,
      minMargin: draftMinMargin.value,
      createdAt: 0,
    });
  });
  const boardConfig = computed(() => medalEvent.value ?? lastMedalConfig.value ?? currentDraftConfig.value);

  const medalGroups = computed(() => {
    const config = boardConfig.value;
    if (!config || config.routeId !== wall.route.value.id) return [];
    return buildMedalGroups({
      eventKey: config.eventKey,
      attempts: records.attempts.value,
      route: wall.route.value,
    });
  });
  const eventAttempts = computed(() => {
    const key = boardConfig.value?.eventKey;
    return records.attempts.value.filter(item => item.mode === 'medal' && item.eventKey === key);
  });
  const classicAttempts = computed(() => records.attempts.value.filter(isClassicAttempt));
  const activeReview = computed(() => {
    if (records.active.value?.mode !== 'medal') return null;
    try {
      return reviewAttempt(records.active.value, shownRoute.value);
    } catch {
      return null;
    }
  });

  function resetClimb() {
    records.close();
    focusRegistrationId.value = null;
    limbs.reset(wall.route.value.start);
    stamina.reset(wall.route.value.energy);
    actions.reset();
    registrations.value = [];
    finalized.value = false;
    registerError.value = '';
  }

  function chooseRoute(id: string) {
    records.close();
    focusRegistrationId.value = null;
    wall.choose(id);
    medalEvent.value = null;
    lastMedalConfig.value = null;
    draftCheckpointIds.value = defaultCheckpointIds.filter(holdId =>
      wall.route.value.holds.some(hold => hold.id === holdId));
    draftMinMargin.value = defaultMinMargin;
    limbs.reset(wall.route.value.start);
    stamina.reset(wall.route.value.energy);
    actions.reset();
    registrations.value = [];
    finalized.value = false;
    registerError.value = '';
  }

  function start(id: string) {
    chooseRoute(id);
  }

  function restart() {
    if (mode.value === 'medal' && medalEvent.value) {
      resetClimb();
      return;
    }
    chooseRoute(wall.routeId.value);
  }

  function setMode(next: CompetitionMode) {
    if (next === mode.value) return;
    mode.value = next;
    chooseRoute(wall.routeId.value);
  }

  function toggleDraftCheckpoint(holdId: string) {
    if (medalEvent.value) return;
    const selected = new Set(draftCheckpointIds.value);
    if (selected.has(holdId)) selected.delete(holdId);
    else selected.add(holdId);
    draftCheckpointIds.value = [...selected].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }

  function startMedal() {
    if (!draftCheckpointIds.value.length) {
      registerError.value = '请先选择至少一个规定停稳点';
      return false;
    }
    const config = createMedalConfig({
      routeId: wall.route.value.id,
      checkpointIds: draftCheckpointIds.value,
      minMargin: draftMinMargin.value,
    });
    medalEvent.value = config;
    lastMedalConfig.value = config;
    resetClimb();
    return true;
  }

  function editMedalSetup() {
    if (medalEvent.value) {
      draftCheckpointIds.value = [...medalEvent.value.checkpointIds];
      draftMinMargin.value = medalEvent.value.minMargin;
    }
    medalEvent.value = null;
    resetClimb();
  }

  function registerHere(checkpointId: string | null = null) {
    if (locked.value) return null;
    if (mode.value !== 'medal' || !medalEvent.value) return null;
    if (checkpointId && registrations.value.some(item => item.checkpointId === checkpointId)) {
      registerError.value = '该规定停稳点已经登记';
      return null;
    }
    const { registration, eligibility } = createRegistration({
      route: wall.route.value,
      contacts: limbs.contacts.value,
      minMargin: medalEvent.value.minMargin,
      energyBefore: stamina.remaining.value,
      afterMove: actions.moves.value.length,
      checkpointId,
      id: crypto.randomUUID(),
    });
    if (!eligibility.eligible) {
      registerError.value = eligibility.issues.map(issue => {
        if (issue === 'incomplete-contact') return '登记必须四肢实际接触';
        if (issue === 'duplicate-contact') return '四肢不能重叠在同一支点';
        if (issue === 'support-margin') return `支撑余量需至少 ${medalEvent.value?.minMargin}`;
        return '体力不足以承担登记负荷';
      }).join('；');
      return null;
    }
    registrations.value.push(registration);
    stamina.spend(registration.cost);
    registerError.value = '';
    return registration;
  }

  function chooseLimb(limb: Limb) {
    if (locked.value) return;
    limbs.selected.value = limb;
    actions.target.value = null;
  }

  function chooseHold(holdId: string) {
    if (records.active.value) return;
    if (mode.value === 'medal' && !medalEvent.value) {
      toggleDraftCheckpoint(holdId);
      return;
    }
    if (mode.value === 'medal' && medalEvent.value && !finalized.value) {
      const status = checkpointStatus.value.find(item => item.id === holdId);
      if (status?.state === 'registerable') {
        registerHere(holdId);
        return;
      }
    }
    actions.choose(holdId);
  }

  function medalExtra(result: 'success' | 'fall') {
    const config = medalEvent.value!;
    const registered = new Set(registrations.value.map(item => item.checkpointId).filter(Boolean));
    const missingCheckpointIds = config.checkpointIds.filter(id => !registered.has(id));
    return {
      mode: 'medal' as const,
      eventKey: config.eventKey,
      config,
      registrations: registrations.value.map(item => ({ ...item, contacts: { ...item.contacts } })),
      qualified: result === 'success' && missingCheckpointIds.length === 0,
      missingCheckpointIds,
      remainingEnergy: stamina.remaining.value,
    };
  }

  function execute() {
    if (locked.value) return;
    const move = actions.execute();
    if (!move) return;
    move.uid = crypto.randomUUID();
    stamina.spend(move.cost);
    if (!move.failure) limbs.land(move.next);

    if (actions.result.value === 'fall') {
      if (mode.value === 'medal' && medalEvent.value) {
        finalized.value = true;
        records.add(wall.route.value.id, 'fall', actions.moves.value, medalExtra('fall'));
      } else {
        records.add(wall.route.value.id, 'fall', actions.moves.value);
      }
    } else if (actions.result.value === 'success' && mode.value !== 'medal') {
      records.add(wall.route.value.id, 'success', actions.moves.value, { mode: 'classic' });
    }
  }

  function confirmMedalFinish() {
    if (!pendingFinish.value || !medalEvent.value) return null;
    const extra = medalExtra('success');
    if (!extra.qualified) {
      registerError.value = `还有规定停稳点未登记：${extra.missingCheckpointIds.join('、')}`;
      return null;
    }
    finalized.value = true;
    return records.add(wall.route.value.id, 'success', actions.moves.value, extra);
  }

  function openRecord(item: Parameters<typeof records.open>[0]) {
    focusRegistrationId.value = null;
    records.open(item);
  }

  function closeReview() {
    focusRegistrationId.value = null;
    records.close();
  }

  function inspectRegistration(registration: RegistrationRecord) {
    if (!records.active.value) return;
    focusRegistrationId.value = registration.id;
    const index = Math.max(0, Math.min(records.active.value.moves.length - 1, registration.afterMove - 1));
    records.jump(index);
  }

  function jumpFrame(index: number) {
    focusRegistrationId.value = null;
    records.jump(index);
  }

  return {
    ...wall, ...limbs, ...stamina, ...actions, ...records,
    mode, medalEvent, draftCheckpointIds, draftMinMargin, registrations, finalized,
    pendingFinish, registerError, focusRegistrationId, focusRegistration,
    shownRoute, shownContacts, shownLoad, shownBalance, shownStates, targetMark, locked,
    medalConfigForView, shownRegistrations, checkpointStatus, liveEligibility,
    currentDraftConfig, boardConfig, medalGroups, eventAttempts, classicAttempts, activeReview,
    start, restart, chooseRoute, setMode, toggleDraftCheckpoint, startMedal, editMedalSetup,
    registerHere, confirmMedalFinish, chooseLimb, execute, chooseHold,
    openRecord, closeReview, inspectRegistration, jumpFrame,
  };
}
