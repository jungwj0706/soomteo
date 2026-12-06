import { deriveStatus } from "./status";
import { isOpenAt, seoulClock, seoulMonthKey } from "./time";
import type { AppState, SupportEstimate, SupportRule } from "./types";

export type ScoreBreakdown = {
  shelterId: string;
  ruleVersion: string;
  period: string;
  base: number;
  verifiedHours: number;
  visits: number;
  accessibility: number;
  heatwave: number;
  penalty: number;
  score: number;
  amountEstimate: number;
  validVisits: number;
  excludedVisits: number;
  unitPriceKrw: number;
  note: string;
};

function monthKey(date: Date): string {
  return seoulMonthKey(date);
}

export function scoreShelter(
  state: AppState,
  shelterId: string,
  rule: SupportRule,
  now: Date,
): ScoreBreakdown {
  const shelter = state.shelters.find((item) => item.id === shelterId);
  const status = state.statuses.find((item) => item.shelterId === shelterId);
  const period = monthKey(now);
  const events = state.statusEvents.filter(
    (event) => event.shelterId === shelterId && monthKey(new Date(event.createdAt)) === period,
  );
  const verifiedHours = new Set(
    events
      .filter((event) => {
        const kind = deriveStatus(event.after, new Date(event.createdAt), state.policy.freshnessMinutes);
        return kind === "available" || kind === "limited";
      })
      .map((event) => seoulClock(new Date(event.createdAt)).hour),
  ).size;

  const usage = state.usageEvents.filter(
    (event) => event.shelterId === shelterId && monthKey(new Date(event.occurredAt)) === period,
  );
  const validVisits = usage.filter((event) => event.validationStatus === "valid").length;
  const excludedVisits = usage.filter((event) => event.validationStatus === "duplicate").length;

  const openNow = shelter ? isOpenAt(shelter.openingHours, now) : false;
  const kind = status ? deriveStatus(status, now, state.policy.freshnessMinutes) : "needs_check";
  const base = events.length > 0 && (kind === "available" || kind === "limited" || openNow) ? rule.basePoints : 0;
  const accessibility =
    shelter &&
    shelter.accessibility.verifiedAt &&
    (shelter.accessibility.kind === "step_free" || shelter.accessibility.kind === "ramp")
      ? rule.accessibilityBonus
      : 0;

  const heatwaveHit = state.weatherEvents.some((event) => {
    const start = new Date(event.startedAt).getTime();
    const end = event.endedAt ? new Date(event.endedAt).getTime() : now.getTime();
    return events.some((statusEvent) => {
      const at = new Date(statusEvent.createdAt).getTime();
      return at >= start && at <= end;
    });
  });
  const heatwave = heatwaveHit ? rule.heatwaveBonus : 0;
  const failed = events.some((event) => event.reason.includes("정정"));
  const penalty = failed ? rule.verificationFailPenalty : 0;
  const score = Math.max(
    0,
    base +
      verifiedHours * rule.pointsPerVerifiedHour +
      validVisits * rule.pointsPerVisit +
      accessibility +
      heatwave -
      penalty,
  );

  return {
    shelterId,
    ruleVersion: rule.version,
    period,
    base,
    verifiedHours: verifiedHours * rule.pointsPerVerifiedHour,
    visits: validVisits * rule.pointsPerVisit,
    accessibility,
    heatwave,
    penalty,
    score,
    amountEstimate: score * rule.unitPriceKrw,
    validVisits,
    excludedVisits,
    unitPriceKrw: rule.unitPriceKrw,
    note: rule.parametersNote,
  };
}

export function previewEstimates(state: AppState, now: Date): ScoreBreakdown[] {
  const rule = state.supportRules[0];
  if (!rule) return [];
  return state.shelters
    .filter((shelter) => shelter.sourceType === "partner_facility")
    .map((shelter) => scoreShelter(state, shelter.id, rule, now));
}

export function toEstimateRecord(score: ScoreBreakdown, now: Date): SupportEstimate {
  return {
    id: `est-${score.shelterId}-${score.period}`,
    shelterId: score.shelterId,
    period: score.period,
    score: score.score,
    amountEstimate: score.amountEstimate,
    ruleVersion: score.ruleVersion,
    status: "preview",
    validVisits: score.validVisits,
    excludedVisits: score.excludedVisits,
    createdAt: now.toISOString(),
  };
}

export function markDuplicateUsage<T extends { shelterId: string; anonymousToken: string; occurredAt: string }>(
  events: T[],
  windowMinutes: number,
): ("valid" | "duplicate")[] {
  const lastSeen = new Map<string, number>();
  return events.map((event) => {
    const key = `${event.shelterId}:${event.anonymousToken}`;
    const at = new Date(event.occurredAt).getTime();
    const prev = lastSeen.get(key);
    lastSeen.set(key, at);
    if (prev !== undefined && Math.abs(at - prev) <= windowMinutes * 60000) return "duplicate";
    return "valid";
  });
}
