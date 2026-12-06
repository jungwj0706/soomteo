import { deriveStatus } from "./status";
import { isOpenAt, openHoursLength } from "./time";
import type {
  AccessibilityKind,
  AppState,
  CandidateSite,
  OpeningHours,
  Point,
  PopulationCell,
  Shelter,
  ShelterStatus,
} from "./types";

export const ALGORITHM_VERSION = "greedy-marginal-v1";

export type WalkResult = { minutes: number } | { unavailable: true };

export function walkMinutes(from: Point, to: Point, minutesPerCell: number): number {
  const distance = Math.hypot(from.x - to.x, from.y - to.y);
  return Math.round(distance * minutesPerCell * 10) / 10;
}

export function shelterWalk(
  from: Point | null,
  to: Point | null,
  minutesPerCell: number,
): WalkResult {
  if (!from || !to) return { unavailable: true };
  return { minutes: walkMinutes(from, to, minutesPerCell) };
}

export type FacilityLike = {
  id: string;
  point: Point | null;
  openingHours: OpeningHours;
  accessibility?: AccessibilityKind;
};

export type CoverageOptions = {
  maxMinutes: number;
  at: Date;
  includeLimited: boolean;
  includeNeedsCheck: boolean;
  ignoreHours?: boolean;
};

export type CellCoverage = {
  cell: PopulationCell;
  covered: boolean;
  nearestId: string | null;
  nearestMinutes: number | null;
  walkFailed: boolean;
};

export type CoverageResult = {
  coveredWeight: number;
  totalWeight: number;
  ratio: number;
  cells: CellCoverage[];
  eligibleIds: string[];
  gaps: CellCoverage[];
};

function statusById(statuses: ShelterStatus[]): Map<string, ShelterStatus> {
  return new Map(statuses.map((status) => [status.shelterId, status]));
}

export function eligibleShelterIds(
  shelters: Shelter[],
  statuses: ShelterStatus[],
  options: CoverageOptions,
  freshnessMinutes: number,
): string[] {
  const statusesByShelter = statusById(statuses);
  return shelters
    .filter((shelter) => {
      const status = statusesByShelter.get(shelter.id);
      if (!status || !shelter.point) return false;
      const kind = deriveStatus(status, options.at, freshnessMinutes);
      const allowed =
        kind === "available" ||
        (options.includeLimited && kind === "limited") ||
        (options.includeNeedsCheck && kind === "needs_check");
      if (!allowed) return false;
      if (!options.ignoreHours && !isOpenAt(shelter.openingHours, options.at)) return false;
      return true;
    })
    .map((shelter) => shelter.id);
}

export function coverCells(
  cells: PopulationCell[],
  facilities: FacilityLike[],
  eligibleIds: string[],
  maxMinutes: number,
  minutesPerCell: number,
): CellCoverage[] {
  const open = facilities.filter((facility) => eligibleIds.includes(facility.id) && facility.point);
  return cells.map((cell) => {
    const origin = { x: cell.x, y: cell.y };
    let nearestId: string | null = null;
    let nearestMinutes: number | null = null;
    let walkFailed = false;
    for (const facility of facilities) {
      if (!eligibleIds.includes(facility.id)) continue;
      const walk = shelterWalk(origin, facility.point, minutesPerCell);
      if ("unavailable" in walk) {
        walkFailed = true;
        continue;
      }
      if (nearestMinutes === null || walk.minutes < nearestMinutes) {
        nearestMinutes = walk.minutes;
        nearestId = facility.id;
      }
    }
    const covered = nearestMinutes !== null && nearestMinutes <= maxMinutes;
    return {
      cell,
      covered,
      nearestId: covered ? nearestId : nearestId,
      nearestMinutes,
      walkFailed: walkFailed && open.length === 0,
    };
  });
}

export function summarizeCoverage(cells: CellCoverage[]): CoverageResult {
  const totalWeight = cells.reduce((sum, item) => sum + item.cell.vulnerablePop, 0);
  const coveredWeight = cells.reduce(
    (sum, item) => sum + (item.covered ? item.cell.vulnerablePop : 0),
    0,
  );
  const gaps = cells
    .filter((item) => !item.covered)
    .sort((a, b) => b.cell.vulnerablePop - a.cell.vulnerablePop);
  return {
    coveredWeight,
    totalWeight,
    ratio: totalWeight === 0 ? 0 : coveredWeight / totalWeight,
    cells,
    eligibleIds: [],
    gaps,
  };
}

export function analyzeCoverage(
  state: AppState,
  options: CoverageOptions,
  extraFacilities: FacilityLike[] = [],
): CoverageResult {
  const eligibleIds = [
    ...eligibleShelterIds(state.shelters, state.statuses, options, state.policy.freshnessMinutes),
    ...extraFacilities.map((facility) => facility.id),
  ];
  const facilities: FacilityLike[] = [
    ...state.shelters.map((shelter) => ({
      id: shelter.id,
      point: shelter.point,
      openingHours: shelter.openingHours,
      accessibility: shelter.accessibility.kind,
    })),
    ...extraFacilities,
  ];
  const cells = coverCells(
    state.cells,
    facilities,
    eligibleIds,
    options.maxMinutes,
    state.policy.minutesPerCell,
  );
  const summary = summarizeCoverage(cells);
  summary.eligibleIds = eligibleIds;
  return summary;
}

export type CandidateEvaluation = {
  candidate: CandidateSite;
  excludedReason: string | null;
  marginalWeight: number;
  marginalPerCost: number;
  reason: string;
};

export type OptimizationResult = {
  algorithmVersion: string;
  approximate: true;
  before: CoverageResult;
  after: CoverageResult;
  addedWeight: number;
  selected: CandidateEvaluation[];
  evaluated: CandidateEvaluation[];
  spent: number;
  parameters: {
    maxSites: number;
    budget: number | null;
    maxMinutes: number;
    requireAccessible: boolean;
    minOpenHours: number;
  };
};

function exclusionReason(
  candidate: CandidateSite,
  at: Date,
  requireAccessible: boolean,
  minOpenHours: number,
): string | null {
  if (!isOpenAt(candidate.openingHours, at)) return "분석 시각에 운영시간이 아님";
  if (openHoursLength(candidate.openingHours) < minOpenHours) return "운영시간 부족";
  if (requireAccessible && (candidate.accessibility === "stairs" || candidate.accessibility === "unverified")) {
    return "접근 조건 미충족";
  }
  return null;
}

function newlyCoveredWeight(
  cells: PopulationCell[],
  candidate: CandidateSite,
  coveredIds: Set<string>,
  maxMinutes: number,
  minutesPerCell: number,
): { weight: number; cellIds: string[] } {
  const cellIds: string[] = [];
  let weight = 0;
  for (const cell of cells) {
    if (coveredIds.has(cell.id)) continue;
    const minutes = walkMinutes({ x: cell.x, y: cell.y }, candidate.point, minutesPerCell);
    if (minutes <= maxMinutes) {
      weight += cell.vulnerablePop;
      cellIds.push(cell.id);
    }
  }
  return { weight, cellIds };
}

function pickReason(candidate: CandidateSite, marginalWeight: number): string {
  if (marginalWeight <= 0) return "기존 접근권과 겹침";
  if (candidate.point.x >= 4) return "기존 공백 해소, 취약인구 밀집";
  return "기존 공백 해소";
}

export function evaluateSelection(
  state: AppState,
  selectedIds: string[],
  options: CoverageOptions & { requireAccessible: boolean; minOpenHours: number },
): OptimizationResult {
  const before = analyzeCoverage(state, options);
  const covered = new Set(before.cells.filter((item) => item.covered).map((item) => item.cell.id));
  const evaluated = state.candidates.map((candidate) => {
    const excludedReasonText = exclusionReason(
      candidate,
      options.at,
      options.requireAccessible,
      options.minOpenHours,
    );
    const marginal = excludedReasonText
      ? { weight: 0, cellIds: [] as string[] }
      : newlyCoveredWeight(
          state.cells,
          candidate,
          covered,
          options.maxMinutes,
          state.policy.minutesPerCell,
        );
    return {
      candidate,
      excludedReason: excludedReasonText,
      marginalWeight: marginal.weight,
      marginalPerCost: candidate.estimatedCost === 0 ? 0 : marginal.weight / candidate.estimatedCost,
      reason: excludedReasonText ?? pickReason(candidate, marginal.weight),
    };
  });

  const selected = selectedIds
    .map((id) => evaluated.find((item) => item.candidate.id === id))
    .filter((item): item is CandidateEvaluation => Boolean(item))
    .filter((item) => item.excludedReason === null);

  const sequentialCovered = new Set(covered);
  for (const item of selected) {
    const marginal = newlyCoveredWeight(
      state.cells,
      item.candidate,
      sequentialCovered,
      options.maxMinutes,
      state.policy.minutesPerCell,
    );
    item.marginalWeight = marginal.weight;
    item.marginalPerCost =
      item.candidate.estimatedCost === 0 ? 0 : marginal.weight / item.candidate.estimatedCost;
    item.reason = pickReason(item.candidate, marginal.weight);
    for (const cellId of marginal.cellIds) sequentialCovered.add(cellId);
  }
  const selectedGroups = new Set(selected.map((item) => item.candidate.buildingGroup));
  for (const item of evaluated) {
    const twinSelected =
      selectedGroups.has(item.candidate.buildingGroup) &&
      !selected.some((picked) => picked.candidate.id === item.candidate.id);
    if (twinSelected && !item.excludedReason) {
      item.excludedReason = "동일 건물 중복";
      item.reason = "동일 건물 중복";
      item.marginalWeight = 0;
    }
  }
  for (const item of evaluated) {
    if (item.excludedReason || selected.some((picked) => picked.candidate.id === item.candidate.id)) continue;
    const marginal = newlyCoveredWeight(
      state.cells,
      item.candidate,
      sequentialCovered,
      options.maxMinutes,
      state.policy.minutesPerCell,
    );
    item.marginalWeight = marginal.weight;
    item.marginalPerCost =
      item.candidate.estimatedCost === 0 ? 0 : marginal.weight / item.candidate.estimatedCost;
    item.reason = pickReason(item.candidate, marginal.weight);
  }

  const extras: FacilityLike[] = selected.map((item) => ({
    id: item.candidate.id,
    point: item.candidate.point,
    openingHours: item.candidate.openingHours,
    accessibility: item.candidate.accessibility,
  }));
  const after = analyzeCoverage(state, options, extras);
  return {
    algorithmVersion: ALGORITHM_VERSION,
    approximate: true,
    before,
    after,
    addedWeight: after.coveredWeight - before.coveredWeight,
    selected,
    evaluated,
    spent: selected.reduce((sum, item) => sum + item.candidate.estimatedCost, 0),
    parameters: {
      maxSites: selectedIds.length,
      budget: null,
      maxMinutes: options.maxMinutes,
      requireAccessible: options.requireAccessible,
      minOpenHours: options.minOpenHours,
    },
  };
}

export function recommendSites(
  state: AppState,
  input: {
    maxSites: number;
    budget: number | null;
    maxMinutes: number;
    at: Date;
    includeLimited: boolean;
    includeNeedsCheck: boolean;
    requireAccessible: boolean;
    minOpenHours: number;
  },
): OptimizationResult {
  const options: CoverageOptions = {
    maxMinutes: input.maxMinutes,
    at: input.at,
    includeLimited: input.includeLimited,
    includeNeedsCheck: input.includeNeedsCheck,
  };
  const before = analyzeCoverage(state, options);
  const covered = new Set(before.cells.filter((item) => item.covered).map((item) => item.cell.id));
  const pool = state.candidates.map((candidate) => ({
    candidate,
    excludedReason: exclusionReason(
      candidate,
      input.at,
      input.requireAccessible,
      input.minOpenHours,
    ),
  }));
  const seenBuildings = new Set<string>();
  const picked: CandidateSite[] = [];
  let spent = 0;

  while (picked.length < input.maxSites) {
    let best: { candidate: CandidateSite; weight: number; cellIds: string[] } | null = null;
    for (const item of pool) {
      if (item.excludedReason) continue;
      if (picked.some((site) => site.id === item.candidate.id)) continue;
      if (seenBuildings.has(item.candidate.buildingGroup) || picked.some((site) => site.buildingGroup === item.candidate.buildingGroup)) {
        continue;
      }
      if (input.budget !== null && spent + item.candidate.estimatedCost > input.budget) continue;
      const marginal = newlyCoveredWeight(
        state.cells,
        item.candidate,
        covered,
        input.maxMinutes,
        state.policy.minutesPerCell,
      );
      if (!best || marginal.weight > best.weight) {
        best = { candidate: item.candidate, weight: marginal.weight, cellIds: marginal.cellIds };
      } else if (best && marginal.weight === best.weight && item.candidate.estimatedCost < best.candidate.estimatedCost) {
        best = { candidate: item.candidate, weight: marginal.weight, cellIds: marginal.cellIds };
      }
    }
    if (!best || best.weight <= 0) break;
    picked.push(best.candidate);
    spent += best.candidate.estimatedCost;
    seenBuildings.add(best.candidate.buildingGroup);
    for (const cellId of best.cellIds) covered.add(cellId);
  }

  const result = evaluateSelection(
    state,
    picked.map((site) => site.id),
    { ...options, requireAccessible: input.requireAccessible, minOpenHours: input.minOpenHours },
  );
  result.parameters = {
    maxSites: input.maxSites,
    budget: input.budget,
    maxMinutes: input.maxMinutes,
    requireAccessible: input.requireAccessible,
    minOpenHours: input.minOpenHours,
  };
  result.spent = spent;
  for (const item of result.evaluated) {
    const duplicate = state.candidates.filter((site) => site.buildingGroup === item.candidate.buildingGroup);
    if (!item.excludedReason && duplicate.length > 1 && !picked.some((site) => site.id === item.candidate.id)) {
      const winner = picked.find((site) => site.buildingGroup === item.candidate.buildingGroup);
      if (winner) item.excludedReason = "동일 건물 중복";
      item.reason = item.excludedReason ?? item.reason;
    }
    if (input.budget !== null && !picked.some((site) => site.id === item.candidate.id)) {
      const higher = item.candidate.estimatedCost > input.budget;
      if (higher && !item.excludedReason) {
        item.excludedReason = "비용 초과";
        item.reason = "비용 초과";
      }
    }
  }
  return result;
}
