import assert from "node:assert/strict";
import test from "node:test";
import { updateFacilityStatus } from "./facility-update";
import { createSeed } from "./seed";

test("a manager cannot change another facility", () => {
  const state = createSeed(new Date("2026-12-06T14:00:00+09:00"));
  const kim = state.users.find((user) => user.id === "u-kim");
  assert.ok(kim);
  const denied = updateFacilityStatus(
    state,
    kim,
    "s-coast",
    {
      operation: "closed",
      cooling: "off",
      capacity: "tight",
      closePlanned: "18:00",
      note: "",
      pauseReason: null,
    },
    new Date("2026-12-06T14:00:00+09:00"),
  );
  assert.equal(denied.ok, false);
  const allowed = updateFacilityStatus(
    state,
    kim,
    "s-pharmacy",
    {
      operation: "paused",
      cooling: "on",
      capacity: "ample",
      closePlanned: "18:00",
      note: "",
      pauseReason: "inspection",
    },
    new Date("2026-12-06T14:05:00+09:00"),
  );
  assert.equal(allowed.ok, true);
  assert.equal(state.statuses.find((item) => item.shelterId === "s-pharmacy")?.operation, "paused");
});
