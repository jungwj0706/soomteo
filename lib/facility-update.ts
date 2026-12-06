import { scoreShelter } from "./compensation";
import { nextStatusEvent } from "./status";
import type {
  AccessPolicy,
  AccessibilityKind,
  AppState,
  CapacityBand,
  CoolingStatus,
  OpeningHours,
  OperationState,
  PauseReason,
  Role,
  User,
} from "./types";

export type StatusInput = {
  operation: OperationState;
  cooling: CoolingStatus;
  capacity: CapacityBand;
  closePlanned: string | null;
  note: string;
  pauseReason: PauseReason | null;
};

export function updateFacilityStatus(
  state: AppState,
  user: User,
  shelterId: string,
  input: StatusInput,
  now: Date,
): { ok: true; duplicate: boolean } | { ok: false; error: string; status: number } {
  if (user.role !== "facility_manager" || user.shelterId !== shelterId) {
    return { ok: false, error: "이 시설의 상태를 바꿀 권한이 없습니다.", status: 403 };
  }
  const current = state.statuses.find((item) => item.shelterId === shelterId);
  if (!current) return { ok: false, error: "시설 상태가 없습니다.", status: 404 };
  const next = {
    ...current,
    ...input,
    updatedBy: user.id,
    updatedAt: now.toISOString(),
    lastVerifiedAt: now.toISOString(),
    source: "facility_self_report" as const,
  };
  const result = nextStatusEvent({
    prev: current,
    next,
    actorId: user.id,
    actorRole: user.role,
    now,
    reason: input.operation === current.operation ? "상태 확인" : "상태 변경",
  });
  if (result.duplicate) return { ok: true, duplicate: true };
  const index = state.statuses.findIndex((item) => item.shelterId === shelterId);
  state.statuses[index] = result.status;
  if (result.event) state.statusEvents.unshift(result.event);
  state.auditLogs.unshift({
    id: `audit-${now.getTime()}`,
    actorId: user.id,
    action: "status_update",
    entityType: "shelter_status",
    entityId: shelterId,
    createdAt: now.toISOString(),
    summary: `${user.name} 상태 갱신`,
  });
  return { ok: true, duplicate: false };
}

export function updateFacilityProfile(
  state: AppState,
  user: User,
  shelterId: string,
  input: {
    openingHours: OpeningHours;
    accessibility: AccessibilityKind;
    accessNote: string;
    accessPolicy: AccessPolicy;
    phone: string | null;
    internalNote: string;
  },
  now: Date,
): { ok: true } | { ok: false; error: string; status: number } {
  const manager = user.role === "facility_manager" && user.shelterId === shelterId;
  const admin = user.role === "org_admin" || user.role === "platform_admin";
  if (!manager && !admin) return { ok: false, error: "이 시설 정보를 수정할 권한이 없습니다.", status: 403 };
  if (manager && state.policy.profileEditsRequireApproval) {
    return { ok: false, error: "시설 정보 수정은 기관 승인이 필요합니다. 상태 갱신만 바로 반영됩니다.", status: 403 };
  }
  const shelter = state.shelters.find((item) => item.id === shelterId);
  if (!shelter) return { ok: false, error: "시설을 찾지 못했습니다.", status: 404 };
  shelter.openingHours = input.openingHours;
  shelter.accessibility = {
    kind: input.accessibility,
    notes: input.accessNote,
    verifiedAt: input.accessibility === "unverified" ? null : now.toISOString(),
  };
  shelter.accessNote = input.accessNote;
  shelter.accessPolicy = input.accessPolicy;
  shelter.phone = input.phone;
  shelter.internalNote = input.internalNote;
  state.auditLogs.unshift({
    id: `audit-profile-${now.getTime()}`,
    actorId: user.id,
    action: "profile_update",
    entityType: "shelter",
    entityId: shelterId,
    createdAt: now.toISOString(),
    summary: `${user.name} 시설 정보 수정`,
  });
  return { ok: true };
}

export function facilityDashboard(state: AppState, user: User, now: Date) {
  if (user.role !== "facility_manager" || !user.shelterId) return null;
  const shelter = state.shelters.find((item) => item.id === user.shelterId);
  const status = state.statuses.find((item) => item.shelterId === user.shelterId);
  if (!shelter || !status) return null;
  const events = state.statusEvents.filter((event) => event.shelterId === shelter.id).slice(0, 30);
  const rule = state.supportRules[0];
  const score = rule && shelter.sourceType === "partner_facility" ? scoreShelter(state, shelter.id, rule, now) : null;
  return { shelter, status, events, score, role: user.role as Role };
}
