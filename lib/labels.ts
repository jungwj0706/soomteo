import type {
  AccessibilityKind,
  AccessPolicy,
  CapacityBand,
  CoolingStatus,
  OperationState,
  PauseReason,
  StatusKind,
  VerificationSource,
} from "./types";

export const STATUS_LABEL: Record<StatusKind, string> = {
  available: "이용 가능",
  limited: "제한적 이용",
  unavailable: "이용 불가",
  needs_check: "확인 필요",
};

export const COOLING_LABEL: Record<CoolingStatus, string> = {
  on: "냉방 운영",
  off: "냉방 미운영",
  unknown: "냉방 확인 필요",
};

export const CAPACITY_LABEL: Record<CapacityBand, string> = {
  ample: "여유 있음",
  limited: "제한적",
  tight: "이용 어려움",
};

export const OPERATION_LABEL: Record<OperationState, string> = {
  open: "운영 중",
  paused: "임시 중단",
  closed: "운영 종료",
};

export const ACCESS_LABEL: Record<AccessibilityKind, string> = {
  step_free: "계단 없는 진입",
  ramp: "경사로",
  stairs: "계단 있음",
  unverified: "휠체어 접근 확인 필요",
};

export const POLICY_LABEL: Record<AccessPolicy, string> = {
  public: "누구나 이용 가능",
  staff_guide: "운영자 안내 필요",
  designated: "지정 이용 대상",
  other: "기타 조건",
};

export const SOURCE_LABEL: Record<VerificationSource, string> = {
  facility_self_report: "시설 관리자 업데이트",
  municipal_check: "지자체 현장 확인",
};

export const PAUSE_LABEL: Record<PauseReason, string> = {
  inspection: "시설 점검",
  event: "행사",
  crowded: "혼잡",
  cooling: "냉방 문제",
  other: "기타",
};

export function verifiedLabel(iso: string, now: Date, freshnessMinutes: number): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes >= freshnessMinutes) return "1시간 이상 확인되지 않음";
  if (minutes < 1) return "방금 확인";
  if (minutes < 60) return `${minutes}분 전 확인`;
  return `${Math.floor(minutes / 60)}시간 전 확인`;
}
