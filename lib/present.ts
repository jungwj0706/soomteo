import { analyzeCoverage, shelterWalk } from "./engine";
import {
  ACCESS_LABEL,
  CAPACITY_LABEL,
  COOLING_LABEL,
  OPERATION_LABEL,
  PAUSE_LABEL,
  POLICY_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  verifiedLabel,
} from "./labels";
import { deriveStatus } from "./status";
import { isOpenAt, referenceClock } from "./time";
import type { AppState, Point, PopulationCell, Shelter, StatusKind } from "./types";

export type PublicShelter = {
  id: string;
  name: string;
  facilityType: string;
  regionId: string;
  regionName: string;
  address: string;
  phone: string | null;
  point: Point | null;
  status: StatusKind;
  statusLabel: string;
  operationLabel: string;
  coolingLabel: string;
  capacityLabel: string;
  coolingOn: boolean;
  stepFree: boolean;
  accessibilityLabel: string;
  accessibilityNote: string;
  accessPolicyLabel: string;
  accessNote: string;
  hoursLabel: string;
  openNow: boolean;
  closePlanned: string | null;
  verifiedText: string;
  lastVerifiedAt: string;
  sourceText: string;
  registryLabel: string;
  publicNote: string;
  pauseLabel: string | null;
  walkMinutes: number | null;
  walkLabel: string;
  dataOrigin: "demo";
};

export type ShelterQuery = {
  q?: string;
  regionId?: string;
  availableOnly?: boolean;
  coolingOnly?: boolean;
  stepFreeOnly?: boolean;
  walkOnly?: boolean;
  originCellId?: string;
  maxWalk?: number;
};

function regionName(state: AppState, id: string): string {
  return state.regions.find((region) => region.id === id)?.name ?? id;
}

function hoursLabel(shelter: Shelter): string {
  const days = shelter.openingHours.closedDays;
  const closed = days.length ? ` · 휴무 ${days.map((day) => "일월화수목금토"[day]).join("")}` : "";
  return `${shelter.openingHours.start}–${shelter.openingHours.end}${closed}`;
}

export function toPublicShelter(
  state: AppState,
  shelter: Shelter,
  now: Date,
  origin: Point | null,
): PublicShelter {
  const status = state.statuses.find((item) => item.shelterId === shelter.id);
  const at = referenceClock(now, state.policy).at;
  const kind = status ? deriveStatus(status, at, state.policy.freshnessMinutes) : "needs_check";
  const openNow = isOpenAt(shelter.openingHours, at);
  const walk = shelterWalk(origin, shelter.point, state.policy.minutesPerCell);
  const walkMinutes = "minutes" in walk ? walk.minutes : null;
  const walkLabel = !origin
    ? "동네를 선택하면 근사 보행시간을 계산합니다"
    : "unavailable" in walk
      ? "경로 계산 불가"
      : `약 ${walk.minutes}분`;
  return {
    id: shelter.id,
    name: shelter.name,
    facilityType: shelter.facilityType,
    regionId: shelter.regionId,
    regionName: regionName(state, shelter.regionId),
    address: shelter.address,
    phone: shelter.phone,
    point: shelter.point,
    status: kind,
    statusLabel: STATUS_LABEL[kind],
    operationLabel: status ? OPERATION_LABEL[status.operation] : "확인 필요",
    coolingLabel: status ? COOLING_LABEL[status.cooling] : "냉방 확인 필요",
    capacityLabel: status ? CAPACITY_LABEL[status.capacity] : "확인 필요",
    coolingOn: status?.cooling === "on",
    stepFree: shelter.accessibility.kind === "step_free" || shelter.accessibility.kind === "ramp",
    accessibilityLabel: ACCESS_LABEL[shelter.accessibility.kind],
    accessibilityNote: shelter.accessibility.notes,
    accessPolicyLabel: POLICY_LABEL[shelter.accessPolicy],
    accessNote: shelter.accessNote,
    hoursLabel: hoursLabel(shelter),
    openNow,
    closePlanned: status?.closePlanned ?? shelter.openingHours.end,
    verifiedText: status
      ? verifiedLabel(status.lastVerifiedAt, at, state.policy.freshnessMinutes)
      : "확인 기록 없음",
    lastVerifiedAt: status?.lastVerifiedAt ?? "",
    sourceText: status ? SOURCE_LABEL[status.source] : "정보 없음",
    registryLabel: shelter.sourceLabel,
    publicNote: status?.note ?? "",
    pauseLabel: status?.pauseReason ? PAUSE_LABEL[status.pauseReason] : null,
    walkMinutes,
    walkLabel,
    dataOrigin: "demo",
  };
}

export function listPublicShelters(state: AppState, now: Date, query: ShelterQuery): PublicShelter[] {
  const originCell = state.cells.find((cell) => cell.id === query.originCellId);
  const regionCells =
    query.regionId && query.regionId !== "all"
      ? state.cells.filter((cell) => cell.regionId === query.regionId)
      : [];
  const origin = originCell
    ? { x: originCell.x, y: originCell.y }
    : regionCells.length
      ? {
          x: regionCells.reduce((sum, cell) => sum + cell.x, 0) / regionCells.length,
          y: regionCells.reduce((sum, cell) => sum + cell.y, 0) / regionCells.length,
        }
      : null;
  const maxWalk = query.maxWalk ?? 10;
  const keyword = query.q?.trim().toLowerCase();
  return state.shelters
    .map((shelter) => toPublicShelter(state, shelter, now, origin))
    .filter((shelter) => {
      if (keyword && !`${shelter.name} ${shelter.address} ${shelter.regionName}`.toLowerCase().includes(keyword)) {
        return false;
      }
      if (query.regionId && query.regionId !== "all" && shelter.regionId !== query.regionId) return false;
      if (query.availableOnly && shelter.status !== "available") return false;
      if (query.coolingOnly && !shelter.coolingOn) return false;
      if (query.stepFreeOnly && !shelter.stepFree) return false;
      if (query.availableOnly && !shelter.openNow) return false;
      if (query.walkOnly) {
        if (shelter.walkMinutes === null || shelter.walkMinutes > maxWalk) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const rank = (status: StatusKind) => (status === "available" ? 0 : status === "limited" ? 1 : status === "needs_check" ? 2 : 3);
      const byStatus = rank(a.status) - rank(b.status);
      if (byStatus !== 0) return byStatus;
      if (a.walkMinutes !== null && b.walkMinutes !== null) return a.walkMinutes - b.walkMinutes;
      return a.name.localeCompare(b.name, "ko");
    });
}

export function datasetMeta(state: AppState, now: Date) {
  const clock = referenceClock(now, state.policy);
  return {
    dataOrigin: "demo" as const,
    originLabel: "시연용 가상 데이터",
    areaLabel: "예시 생활권",
    areaName: state.policy.areaName,
    referenceLabel: clock.label,
    scenario: clock.scenario,
    freshnessMinutes: state.policy.freshnessMinutes,
    walkNote: `격자 1칸을 약 ${state.policy.minutesPerCell}분으로 둔 근사 보행시간입니다. 실제 보행 네트워크가 아닙니다.`,
    populationNote: "시연용 가중치. 실제 행정 통계가 아닙니다.",
    clockAt: clock.at.toISOString(),
  };
}

export function coverageSnapshot(state: AppState, now: Date, maxMinutes: number) {
  const at = referenceClock(now, state.policy).at;
  return analyzeCoverage(state, {
    maxMinutes,
    at,
    includeLimited: false,
    includeNeedsCheck: false,
  });
}

export function cellOrigin(cell: PopulationCell): Point {
  return { x: cell.x, y: cell.y };
}
