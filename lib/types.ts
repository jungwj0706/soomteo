export type Role =
  | "resident"
  | "facility_manager"
  | "municipal_operator"
  | "org_admin"
  | "platform_admin";

export type OperationState = "open" | "paused" | "closed";
export type CoolingStatus = "on" | "off" | "unknown";
export type CapacityBand = "ample" | "limited" | "tight";
export type StatusKind = "available" | "limited" | "unavailable" | "needs_check";
export type AccessibilityKind = "step_free" | "ramp" | "stairs" | "unverified";
export type AccessPolicy = "public" | "staff_guide" | "designated" | "other";
export type VerificationSource = "facility_self_report" | "municipal_check";
export type ShelterSourceType = "public_registry" | "partner_facility";
export type PauseReason = "inspection" | "event" | "crowded" | "cooling" | "other";

export type Point = { x: number; y: number };

export type OpeningHours = {
  start: string;
  end: string;
  closedDays: number[];
};

export type Organization = {
  id: string;
  name: string;
  type: "municipality" | "facility" | "platform";
  regionId: string;
};

export type User = {
  id: string;
  name: string;
  role: Role;
  organizationId: string;
  shelterId: string | null;
  status: "active";
};

export type Region = {
  id: string;
  parentId: string | null;
  code: string;
  name: string;
};

export type PopulationCell = {
  id: string;
  regionId: string;
  x: number;
  y: number;
  name: string;
  totalPop: number;
  vulnerablePop: number;
  year: number;
  source: string;
};

export type ShelterAccessibility = {
  kind: AccessibilityKind;
  notes: string;
  verifiedAt: string | null;
};

export type Shelter = {
  id: string;
  organizationId: string;
  regionId: string;
  name: string;
  facilityType: string;
  address: string;
  phone: string | null;
  point: Point | null;
  openingHours: OpeningHours;
  sourceType: ShelterSourceType;
  sourceLabel: string;
  accessPolicy: AccessPolicy;
  accessNote: string;
  managerUserId: string | null;
  internalNote: string | null;
  accessibility: ShelterAccessibility;
};

export type ShelterStatus = {
  shelterId: string;
  operation: OperationState;
  cooling: CoolingStatus;
  capacity: CapacityBand;
  closePlanned: string | null;
  note: string;
  pauseReason: PauseReason | null;
  updatedBy: string;
  updatedAt: string;
  lastVerifiedAt: string;
  source: VerificationSource;
};

export type StatusEvent = {
  id: string;
  shelterId: string;
  before: ShelterStatus | null;
  after: ShelterStatus;
  actorId: string;
  actorRole: Role;
  createdAt: string;
  reason: string;
};

export type CandidateSite = {
  id: string;
  name: string;
  facilityType: string;
  regionId: string;
  point: Point;
  estimatedCost: number;
  openingHours: OpeningHours;
  accessibility: AccessibilityKind;
  buildingGroup: string;
  reviewStatus: "candidate";
  note: string;
};

export type UsageEvent = {
  id: string;
  shelterId: string;
  anonymousToken: string;
  eventType: "qr_checkin";
  occurredAt: string;
  validationStatus: "valid" | "duplicate";
};

export type SupportRule = {
  id: string;
  organizationId: string;
  version: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  unitPriceKrw: number;
  duplicateWindowMinutes: number;
  basePoints: number;
  pointsPerVerifiedHour: number;
  pointsPerVisit: number;
  accessibilityBonus: number;
  heatwaveBonus: number;
  verificationFailPenalty: number;
  parametersNote: string;
};

export type SupportEstimate = {
  id: string;
  shelterId: string;
  period: string;
  score: number;
  amountEstimate: number;
  ruleVersion: string;
  status: "preview";
  validVisits: number;
  excludedVisits: number;
  createdAt: string;
};

export type WeatherEvent = {
  id: string;
  source: string;
  eventType: "heatwave_demo";
  regionId: string;
  startedAt: string;
  endedAt: string | null;
  rawReference: string;
  note: string;
};

export type AuditLog = {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  summary: string;
};

export type HeatCheck = {
  shelterId: string;
  requestedAt: string;
  respondedAt: string | null;
  assignee: string;
  memo: string;
};

export type HeatwaveState = {
  active: boolean;
  startedAt: string | null;
  endedAt: string | null;
  activatedBy: string | null;
  checks: HeatCheck[];
};

export type AnalysisRun = {
  id: string;
  regionId: string;
  parameters: Record<string, string | number | boolean>;
  dataVersions: Record<string, string>;
  resultSummary: Record<string, number>;
  createdBy: string;
  createdAt: string;
};

export type OptimizationReview = {
  id: string;
  createdBy: string;
  createdAt: string;
  status: "in_review";
  comment: string;
  algorithmVersion: string;
  parameters: Record<string, string | number | boolean | null>;
  selectedIds: string[];
  beforeRatio: number;
  afterRatio: number;
};

export type Policy = {
  freshnessMinutes: number;
  preferLiveClock: boolean;
  dataOrigin: "demo";
  areaName: string;
  minutesPerCell: number;
  walkProvider: "approximate_grid";
  seedVersion: string;
  profileEditsRequireApproval: boolean;
};

export type AppState = {
  seededAt: string;
  organizations: Organization[];
  users: User[];
  regions: Region[];
  cells: PopulationCell[];
  shelters: Shelter[];
  statuses: ShelterStatus[];
  statusEvents: StatusEvent[];
  candidates: CandidateSite[];
  usageEvents: UsageEvent[];
  supportRules: SupportRule[];
  supportEstimates: SupportEstimate[];
  weatherEvents: WeatherEvent[];
  auditLogs: AuditLog[];
  heatwave: HeatwaveState;
  analysisRuns: AnalysisRun[];
  optimizationReviews: OptimizationReview[];
  policy: Policy;
};
