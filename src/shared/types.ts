export type Limb = 'lh' | 'rh' | 'lf' | 'rf';
export type Contacts = Record<Limb, string>;
export type HoldKind = 'jug' | 'edge' | 'slope' | 'step';

export interface Point {
  x: number;
  y: number;
}

export interface Hold extends Point {
  id: string;
  kind: HoldKind;
  angle: number;
}

export interface Route {
  id: string;
  name: string;
  grade: string;
  color: string;
  tilt: number;
  energy: number;
  start: Contacts;
  finish: string;
  holds: Hold[];
}

export interface Move {
  limb: Limb;
  target: string;
}

export interface Balance {
  margin: number;
  span: number;
}

export type Failure = 'reach' | 'support' | 'energy';

export interface Preview {
  move: Move;
  next: Contacts;
  cost: number;
  distance: number;
  reach: number;
  support: Balance;
  landing: Balance;
  failure: Failure | null;
}

export interface MoveRecord extends Preview {
  uid?: string;
  before: Contacts;
  energyBefore: number;
  energyAfter: number;
}

export interface Attempt {
  id: string;
  routeId: string;
  result: 'success' | 'fall';
  moves: MoveRecord[];
  at: number;
  mode?: CompetitionMode;
  eventKey?: string;
  config?: MedalConfig;
  registrations?: RegistrationRecord[];
  qualified?: boolean;
  missingCheckpointIds?: string[];
  remainingEnergy?: number;
}

export type CompetitionMode = 'classic' | 'medal';

export interface LoadReport extends Balance {
  /** Vertical load share, rounded percentage points. */
  forces: Record<Limb, number>;
  /** Stamina drain allocated to each limb, rounded to one decimal. */
  loads: Record<Limb, number>;
  holdForces: Record<string, number>;
  holdLoads: Record<string, number>;
  primaryHolds: string[];
  staminaCost: number;
  allContact: boolean;
  signature: string;
}

export interface MedalConfig {
  eventKey: string;
  routeId: string;
  checkpointIds: string[];
  minMargin: number;
  createdAt: number;
}

export interface RegistrationRecord {
  id: string;
  /** Number of executed moves before this stop. */
  afterMove: number;
  checkpointId: string | null;
  contacts: Contacts;
  support: LoadReport;
  cost: number;
  energyBefore: number;
  energyAfter: number;
  at: number;
}
