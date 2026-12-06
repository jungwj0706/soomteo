import assert from "node:assert/strict";
import test from "node:test";
import { previewEstimates } from "./compensation";
import { analyzeCoverage, recommendSites } from "./engine";
import { createSeed } from "./seed";
import { deriveStatus, nextStatusEvent } from "./status";

const at = new Date("2026-12-06T14:10:00+09:00");

function demo() {
  return createSeed(at);
}

test("stale available shelters are not treated as open", () => {
  const state = demo();
  const stale = state.statuses.find((item) => item.shelterId === "s-conven");
  assert.ok(stale);
  assert.equal(deriveStatus(stale, at, 60), "needs_check");
  const coverage = analyzeCoverage(state, {
    maxMinutes: 10,
    at,
    includeLimited: false,
    includeNeedsCheck: false,
  });
  assert.equal(coverage.eligibleIds.includes("s-conven"), false);
});

test("closed hours stay out of the default coverage", () => {
  const state = demo();
  const coverage = analyzeCoverage(state, {
    maxMinutes: 10,
    at,
    includeLimited: false,
    includeNeedsCheck: false,
  });
  assert.equal(coverage.eligibleIds.includes("s-clinic"), false);
});

test("missing coordinates are not given a fake walk time", () => {
  const state = demo();
  const coverage = analyzeCoverage(state, {
    maxMinutes: 10,
    at,
    includeLimited: false,
    includeNeedsCheck: false,
  });
  assert.equal(coverage.eligibleIds.includes("s-unknown"), false);
});

test("baseline coverage is partial and optimizer adds only new weight", () => {
  const state = demo();
  const options = {
    maxMinutes: 10,
    at,
    includeLimited: false,
    includeNeedsCheck: false,
    requireAccessible: true,
    minOpenHours: 4,
  };
  const before = analyzeCoverage(state, options);
  assert.ok(before.ratio > 0.25 && before.ratio < 0.5, `ratio ${before.ratio}`);
  const recommended = recommendSites(state, { ...options, maxSites: 5, budget: null });
  assert.equal(recommended.selected.length, 5);
  assert.ok(recommended.addedWeight > 0);
  const summed = recommended.selected.reduce((sum, item) => sum + item.marginalWeight, 0);
  assert.equal(summed, recommended.addedWeight);
  assert.ok(recommended.after.ratio > before.ratio);
  assert.equal(recommended.algorithmVersion, "greedy-marginal-v1");
});

test("same building is not selected twice", () => {
  const state = demo();
  const recommended = recommendSites(state, {
    maxSites: 5,
    budget: null,
    maxMinutes: 10,
    at,
    includeLimited: false,
    includeNeedsCheck: false,
    requireAccessible: true,
    minOpenHours: 4,
  });
  const groups = recommended.selected.map((item) => item.candidate.buildingGroup);
  assert.equal(new Set(groups).size, groups.length);
});

test("identical status saves inside a minute do not duplicate", () => {
  const state = demo();
  const prev = state.statuses[0];
  const first = nextStatusEvent({
    prev,
    next: { ...prev, updatedAt: at.toISOString(), lastVerifiedAt: at.toISOString() },
    actorId: "u-kim",
    actorRole: "facility_manager",
    now: at,
    reason: "확인",
  });
  assert.equal(first.duplicate, false);
  const second = nextStatusEvent({
    prev: first.status,
    next: { ...first.status },
    actorId: "u-kim",
    actorRole: "facility_manager",
    now: new Date(at.getTime() + 10_000),
    reason: "확인",
  });
  assert.equal(second.duplicate, true);
  assert.equal(second.event, null);
});

test("duplicate check-ins are excluded from the preview score", () => {
  const state = demo();
  const scores = previewEstimates(state, at);
  const pharmacy = scores.find((item) => item.shelterId === "s-pharmacy");
  assert.ok(pharmacy);
  assert.ok(pharmacy.excludedVisits >= 1);
  assert.equal(pharmacy.ruleVersion, "demo-2026.1");
  assert.ok(pharmacy.amountEstimate === pharmacy.score * 1200);
});
