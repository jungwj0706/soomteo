import { previewEstimates, toEstimateRecord } from "./compensation";
import { analyzeCoverage, evaluateSelection, recommendSites, walkMinutes } from "./engine";
import { STATUS_LABEL, verifiedLabel } from "./labels";
import { deriveStatus } from "./status";
import { isOpenAt, referenceClock, seoulClock } from "./time";
import type { AppState, StatusKind, User } from "./types";

const OPERATORS = new Set(["municipal_operator", "org_admin", "platform_admin"]);

export function isOperator(user: User | null): user is User {
  return Boolean(user && OPERATORS.has(user.role));
}

export function isOrgAdmin(user: User | null): user is User {
  return Boolean(user && (user.role === "org_admin" || user.role === "platform_admin"));
}

function percent(ratio: number): string {
  return `${(Math.round(ratio * 1000) / 10).toFixed(1)}%`;
}

function rows(state: AppState, now: Date) {
  const at = referenceClock(now, state.policy).at;
  return state.shelters.map((shelter) => {
    const status = state.statuses.find((item) => item.shelterId === shelter.id);
    const kind: StatusKind = status ? deriveStatus(status, at, state.policy.freshnessMinutes) : "needs_check";
    const ageMin = status ? (at.getTime() - new Date(status.lastVerifiedAt).getTime()) / 60000 : 9999;
    return {
      id: shelter.id,
      name: shelter.name,
      facilityType: shelter.facilityType,
      regionId: shelter.regionId,
      regionName: state.regions.find((region) => region.id === shelter.regionId)?.name ?? "",
      kind,
      statusLabel: STATUS_LABEL[kind],
      open: isOpenAt(shelter.openingHours, at),
      fresh: ageMin <= state.policy.freshnessMinutes,
      verifiedText: status ? verifiedLabel(status.lastVerifiedAt, at, state.policy.freshnessMinutes) : "확인 기록 없음",
      lastVerifiedAt: status?.lastVerifiedAt ?? "",
      source: status?.source ?? "facility_self_report",
      point: shelter.point,
      internalNote: shelter.internalNote,
      cooling: status?.cooling ?? "unknown",
      capacity: status?.capacity ?? "tight",
      operation: status?.operation ?? "closed",
    };
  });
}

export function buildOverview(state: AppState, now: Date) {
  const list = rows(state, now);
  const coverage = analyzeCoverage(state, {
    maxMinutes: 10,
    at: referenceClock(now, state.policy).at,
    includeLimited: false,
    includeNeedsCheck: false,
  });
  const available = list.filter((item) => item.kind === "available" && item.open).length;
  const needsCheck = list.filter((item) => item.kind === "needs_check").length;
  const unavailable = list.filter((item) => item.kind === "unavailable").length;
  const fresh = list.filter((item) => item.fresh).length;
  const regions = state.regions
    .filter((region) => region.parentId)
    .map((region) => {
      const items = list.filter((item) => item.regionId === region.id);
      return {
        id: region.id,
        name: region.name,
        total: items.length,
        available: items.filter((item) => item.kind === "available" && item.open).length,
        needsCheck: items.filter((item) => item.kind === "needs_check").length,
        unavailable: items.filter((item) => item.kind === "unavailable").length,
      };
    });
  const clock = seoulClock(now);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getTime() - (6 - index) * 86400000);
    const key = seoulClock(date);
    const label = `${key.month}/${key.day}`;
    const count = state.statusEvents.filter((event) => {
      const at = seoulClock(new Date(event.createdAt));
      return at.year === key.year && at.month === key.month && at.day === key.day;
    }).length;
    return { label, count };
  });
  return {
    kpis: [
      { label: "등록 시설", value: String(list.length), hint: "해온시 시연 데이터에 등록된 시설 수" },
      { label: "이용 가능", value: String(available), hint: "운영 중이고 확인 시각이 기준 안인 시설" },
      { label: "확인 필요", value: String(needsCheck), hint: `마지막 확인이 ${state.policy.freshnessMinutes}분을 넘긴 시설` },
      { label: "이용 불가", value: String(unavailable), hint: "임시 중단, 운영 종료, 냉방 중단, 공간 부족" },
      { label: "10분 접근", value: percent(coverage.ratio), hint: "이용 가능 시설, 근사 보행 10분, 시연용 가중치" },
      { label: "정보 최신성", value: percent(fresh / list.length), hint: "기준 시간 안에 갱신된 시설 / 전체 시설" },
    ],
    alerts: list
      .filter((item) => item.kind === "needs_check" || item.kind === "unavailable")
      .slice(0, 8),
    regions,
    days,
    cells: coverage.cells.map((item) => ({
      id: item.cell.id,
      name: item.cell.name,
      x: item.cell.x,
      y: item.cell.y,
      weight: item.cell.vulnerablePop,
      covered: item.covered,
    })),
    pins: list.flatMap((item) => (item.point ? [{ id: item.id, name: item.name, x: item.point.x, y: item.point.y, kind: item.kind }] : [])),
    referenceDay: `${clock.month}/${clock.day}`,
    coveredWeight: coverage.coveredWeight,
    totalWeight: coverage.totalWeight,
  };
}

export function buildOperations(state: AppState, now: Date) {
  return rows(state, now);
}

export function verifyShelter(state: AppState, user: User, shelterId: string, now: Date) {
  const shelter = state.shelters.find((item) => item.id === shelterId);
  const status = state.statuses.find((item) => item.shelterId === shelterId);
  if (!shelter || !status) return { ok: false as const, error: "시설을 찾지 못했습니다.", status: 404 };
  if (user.role !== "platform_admin" && user.organizationId !== shelter.organizationId) {
    return { ok: false as const, error: "다른 기관의 시설입니다.", status: 403 };
  }
  const next = {
    ...status,
    updatedBy: user.id,
    updatedAt: now.toISOString(),
    lastVerifiedAt: now.toISOString(),
    source: "municipal_check" as const,
  };
  const index = state.statuses.findIndex((item) => item.shelterId === shelterId);
  state.statuses[index] = next;
  state.statusEvents.unshift({
    id: `ev-check-${now.getTime()}`,
    shelterId,
    before: status,
    after: next,
    actorId: user.id,
    actorRole: user.role,
    createdAt: now.toISOString(),
    reason: "현장 확인",
  });
  state.auditLogs.unshift({
    id: `audit-check-${now.getTime()}`,
    actorId: user.id,
    action: "municipal_check",
    entityType: "shelter_status",
    entityId: shelterId,
    createdAt: now.toISOString(),
    summary: `${user.name} 현장 확인`,
  });
  return { ok: true as const };
}

export type AnalysisInput = {
  maxMinutes: number;
  includeLimited: boolean;
  includeNeedsCheck: boolean;
  regionId: string;
};

export function runAnalysis(state: AppState, user: User, input: AnalysisInput, now: Date) {
  const at = referenceClock(now, state.policy).at;
  const options = {
    maxMinutes: input.maxMinutes,
    at,
    includeLimited: input.includeLimited,
    includeNeedsCheck: input.includeNeedsCheck,
  };
  const result = analyzeCoverage(state, options);
  const gaps = result.gaps.filter((gap) => input.regionId === "all" || gap.cell.regionId === input.regionId);
  const summary = {
    coveredWeight: result.coveredWeight,
    totalWeight: result.totalWeight,
    ratio: result.ratio,
    eligible: result.eligibleIds.length,
    gapCount: gaps.length,
  };
  state.analysisRuns.unshift({
    id: `an-${now.getTime()}`,
    regionId: input.regionId,
    parameters: {
      maxMinutes: input.maxMinutes,
      includeLimited: input.includeLimited,
      includeNeedsCheck: input.includeNeedsCheck,
      approximate: true,
    },
    dataVersions: {
      population: "시연용 가중치 2026",
      walk: state.policy.walkProvider,
      seed: state.policy.seedVersion,
    },
    resultSummary: summary,
    createdBy: user.id,
    createdAt: now.toISOString(),
  });
  state.analysisRuns = state.analysisRuns.slice(0, 30);
  return {
    summary,
    percent: percent(result.ratio),
    statement: `현재 설정한 시연용 취약인구 가중치와 ${input.maxMinutes}분 근사 보행 기준에서 접근 공백이 큰 격자입니다. 의료적 위험이나 개인 질환 가능성을 뜻하지 않습니다.`,
    gaps: gaps.slice(0, 8).map((gap) => ({
      id: gap.cell.id,
      name: gap.cell.name,
      weight: gap.cell.vulnerablePop,
      totalPop: gap.cell.totalPop,
      nearestMinutes: gap.nearestMinutes,
      source: gap.cell.source,
    })),
    cells: result.cells.map((item) => ({
      id: item.cell.id,
      name: item.cell.name,
      x: item.cell.x,
      y: item.cell.y,
      weight: item.cell.vulnerablePop,
      covered: item.covered,
      regionId: item.cell.regionId,
      totalPop: item.cell.totalPop,
      nearestMinutes: item.nearestMinutes,
      nearestId: item.nearestId,
      source: item.cell.source,
    })),
    shelters: state.shelters.flatMap((shelter) => {
      const status = state.statuses.find((item) => item.shelterId === shelter.id);
      if (!shelter.point || !status) return [];
      return [{
        id: shelter.id,
        name: shelter.name,
        x: shelter.point.x,
        y: shelter.point.y,
        kind: deriveStatus(status, at, state.policy.freshnessMinutes),
      }];
    }),
    run: state.analysisRuns[0],
  };
}

export type OptimizeInput = {
  mode: "recommend" | "evaluate";
  maxSites: number;
  budget: number | null;
  maxMinutes: number;
  includeLimited: boolean;
  includeNeedsCheck: boolean;
  requireAccessible: boolean;
  minOpenHours: number;
  selectedIds: string[];
};

export function runOptimization(state: AppState, input: OptimizeInput, now: Date) {
  const at = referenceClock(now, state.policy).at;
  const common = {
    maxMinutes: input.maxMinutes,
    at,
    includeLimited: input.includeLimited,
    includeNeedsCheck: input.includeNeedsCheck,
    requireAccessible: input.requireAccessible,
    minOpenHours: input.minOpenHours,
  };
  const result =
    input.mode === "evaluate"
      ? evaluateSelection(state, input.selectedIds, common)
      : recommendSites(state, { ...common, maxSites: input.maxSites, budget: input.budget });
  return {
    algorithmVersion: result.algorithmVersion,
    note: "탐욕 알고리즘의 추천 조합입니다. 모든 제약에서 전역 최적임을 보장하지 않습니다.",
    beforePercent: percent(result.before.ratio),
    afterPercent: percent(result.after.ratio),
    beforeRatio: result.before.ratio,
    afterRatio: result.after.ratio,
    beforeWeight: result.before.coveredWeight,
    afterWeight: result.after.coveredWeight,
    totalWeight: result.after.totalWeight,
    addedWeight: result.addedWeight,
    spent: result.spent,
    parameters: result.parameters,
    selectedIds: result.selected.map((item) => item.candidate.id),
    candidates: result.evaluated.map((item) => ({
      id: item.candidate.id,
      name: item.candidate.name,
      facilityType: item.candidate.facilityType,
      regionId: item.candidate.regionId,
      x: item.candidate.point.x,
      y: item.candidate.point.y,
      cost: item.candidate.estimatedCost,
      marginalWeight: item.marginalWeight,
      marginalPerCost: Math.round(item.marginalPerCost * 10) / 10,
      excludedReason: item.excludedReason,
      reason: item.reason,
      note: item.candidate.note,
      selected: result.selected.some((picked) => picked.candidate.id === item.candidate.id),
    })),
    cells: result.after.cells.map((item) => ({
      id: item.cell.id,
      name: item.cell.name,
      x: item.cell.x,
      y: item.cell.y,
      weight: item.cell.vulnerablePop,
      covered: item.covered,
    })),
    reviews: state.optimizationReviews.slice(0, 8),
    referenceAt: at.toISOString(),
    dataOrigin: "demo" as const,
  };
}

export function saveOptimizationReview(
  state: AppState,
  user: User,
  input: { selectedIds: string[]; comment: string; parameters: OptimizeInput },
  now: Date,
) {
  const evaluated = runOptimization(state, { ...input.parameters, mode: "evaluate", selectedIds: input.selectedIds }, now);
  const review = {
    id: `opt-${now.getTime()}`,
    createdBy: user.id,
    createdAt: now.toISOString(),
    status: "in_review" as const,
    comment: input.comment,
    algorithmVersion: evaluated.algorithmVersion,
    parameters: {
      maxSites: input.parameters.maxSites,
      budget: input.parameters.budget,
      maxMinutes: input.parameters.maxMinutes,
    },
    selectedIds: input.selectedIds,
    beforeRatio: evaluated.beforeRatio,
    afterRatio: evaluated.afterRatio,
  };
  state.optimizationReviews.unshift(review);
  state.auditLogs.unshift({
    id: `audit-opt-${now.getTime()}`,
    actorId: user.id,
    action: "save_review",
    entityType: "optimization_review",
    entityId: review.id,
    createdAt: now.toISOString(),
    summary: "입지 추천안을 검토 중으로 저장",
  });
  return review;
}

export function buildSettlements(state: AppState, now: Date) {
  const scores = previewEstimates(state, now);
  const records = scores.map((score) => toEstimateRecord(score, now));
  state.supportEstimates = records;
  return scores.map((score) => ({
    ...score,
    name: state.shelters.find((shelter) => shelter.id === score.shelterId)?.name ?? score.shelterId,
    regionName:
      state.regions.find(
        (region) => region.id === state.shelters.find((shelter) => shelter.id === score.shelterId)?.regionId,
      )?.name ?? "",
  }));
}

export function setHeatwave(state: AppState, user: User, active: boolean, now: Date) {
  if (active) {
    const at = referenceClock(now, state.policy).at;
    state.heatwave = {
      active: true,
      startedAt: now.toISOString(),
      endedAt: null,
      activatedBy: user.id,
      checks: state.shelters.map((shelter) => {
        const status = state.statuses.find((item) => item.shelterId === shelter.id);
        const age = status ? (at.getTime() - new Date(status.lastVerifiedAt).getTime()) / 60000 : 999;
        return {
          shelterId: shelter.id,
          requestedAt: now.toISOString(),
          respondedAt: status && age <= 30 ? status.lastVerifiedAt : null,
          assignee: "",
          memo: "",
        };
      }),
    };
    state.weatherEvents.unshift({
      id: `wx-${now.getTime()}`,
      source: "담당자 수동 발동",
      eventType: "heatwave_demo",
      regionId: "r-city",
      startedAt: now.toISOString(),
      endedAt: null,
      rawReference: "공식 특보 연동 아님",
      note: "데모 버튼으로 켠 폭염 모드",
    });
  } else {
    state.heatwave.active = false;
    state.heatwave.endedAt = now.toISOString();
    const open = state.weatherEvents.find((event) => event.endedAt === null);
    if (open) open.endedAt = now.toISOString();
  }
  state.auditLogs.unshift({
    id: `audit-heat-${now.getTime()}`,
    actorId: user.id,
    action: active ? "heatwave_start" : "heatwave_stop",
    entityType: "heatwave",
    entityId: "haeon",
    createdAt: now.toISOString(),
    summary: active ? "폭염 모드 시작" : "폭염 모드 종료",
  });
}

export function updateHeatCheck(
  state: AppState,
  shelterId: string,
  input: { assignee: string; memo: string },
  now: Date,
) {
  const check = state.heatwave.checks.find((item) => item.shelterId === shelterId);
  if (!check) return;
  check.assignee = input.assignee;
  check.memo = input.memo;
  check.respondedAt = now.toISOString();
}

export function buildHeatwave(state: AppState, now: Date) {
  const at = referenceClock(now, state.policy).at;
  const list = rows(state, now);
  const unavailable = list.filter((item) => item.kind !== "available" || !item.open);
  const available = list.filter((item) => item.kind === "available" && item.open && item.point);
  const alternatives = unavailable.flatMap((item) => {
    if (!item.point) return [{ fromId: item.id, fromName: item.name, toName: "경로 계산 불가", minutes: null }];
    let best: { name: string; minutes: number } | null = null;
    for (const candidate of available) {
      if (!candidate.point || candidate.id === item.id) continue;
      const minutes = walkMinutes(item.point, candidate.point, state.policy.minutesPerCell);
      if (!best || minutes < best.minutes) best = { name: candidate.name, minutes };
    }
    return [{ fromId: item.id, fromName: item.name, toName: best?.name ?? "대체 시설 없음", minutes: best?.minutes ?? null }];
  });
  const coverage = analyzeCoverage(state, { maxMinutes: 10, at, includeLimited: false, includeNeedsCheck: false });
  return {
    active: state.heatwave.active,
    startedAt: state.heatwave.startedAt,
    endedAt: state.heatwave.endedAt,
    checks: state.heatwave.checks.map((check) => {
      const row = list.find((item) => item.id === check.shelterId);
      return { ...check, name: row?.name ?? check.shelterId, statusLabel: row?.statusLabel ?? "", verifiedText: row?.verifiedText ?? "" };
    }),
    alternatives,
    gaps: coverage.gaps.slice(0, 5).map((gap) => ({ name: gap.cell.name, weight: gap.cell.vulnerablePop })),
    note: "공식 특보와 같은 행정 명령이 아닙니다. 담당자가 시연용으로 켠 운영 모드입니다.",
  };
}
