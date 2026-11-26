export { createMedalConfig, medalEventKey, defaultCheckpointIds, defaultMinMargin } from './lib/config';
export { auditRegistration, createRegistration, registrationIssueText } from './lib/registration';
export type { RegistrationEligibility } from './lib/registration';
export { checkpointStatuses } from './lib/checkpoints';
export type { CheckpointStatus, CheckpointVisualState } from './lib/checkpoints';
export {
  compareAttempts,
  probeSwapAt,
  reviewAttempt,
  selfChainReport,
  simulateSequence,
  sameContacts,
  moveIdentity,
  identifyMoves,
} from './lib/equivalence';
export type {
  ChainStep,
  SwapProbe,
  TechniqueReport,
  AttemptReview,
  RegistrationDifference,
} from './lib/equivalence';
export { buildMedalGroups, isMedalAttempt, isClassicAttempt } from './lib/board';
export type { MedalTechniqueGroup, MedalTier } from './lib/board';
export { footSwapExampleReport } from './lib/example';
export { default as MedalSetup } from './ui/MedalSetup.vue';
export { default as RegistrationPanel } from './ui/RegistrationPanel.vue';
export { default as MedalReview } from './ui/MedalReview.vue';
export { default as MedalBoard } from './ui/MedalBoard.vue';
export { default as TechniqueChain } from './ui/TechniqueChain.vue';
export { default as DifferenceCard } from './ui/DifferenceCard.vue';
