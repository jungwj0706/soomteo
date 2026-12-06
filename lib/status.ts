import type { Role, ShelterStatus, StatusEvent, StatusKind } from "./types";

export function deriveStatus(status: ShelterStatus, now: Date, freshnessMinutes: number): StatusKind {
  const ageMin = (now.getTime() - new Date(status.lastVerifiedAt).getTime()) / 60000;
  const stale = ageMin > freshnessMinutes;
  const closed =
    status.operation !== "open" || status.cooling === "off" || status.capacity === "tight";

  if (closed) return "unavailable";
  if (stale || status.cooling === "unknown") return "needs_check";
  if (status.capacity === "limited") return "limited";
  return "available";
}

export function statusSnapshot(status: ShelterStatus): ShelterStatus {
  return { ...status };
}

export function nextStatusEvent(input: {
  prev: ShelterStatus;
  next: ShelterStatus;
  actorId: string;
  actorRole: Role;
  now: Date;
  reason: string;
}): { status: ShelterStatus; event: StatusEvent | null; duplicate: boolean } {
  const same =
    input.prev.operation === input.next.operation &&
    input.prev.cooling === input.next.cooling &&
    input.prev.capacity === input.next.capacity &&
    input.prev.note === input.next.note &&
    input.prev.pauseReason === input.next.pauseReason &&
    input.prev.closePlanned === input.next.closePlanned;
  const elapsed = input.now.getTime() - new Date(input.prev.updatedAt).getTime();
  if (same && elapsed < 60_000) {
    return { status: input.prev, event: null, duplicate: true };
  }

  const event: StatusEvent = {
    id: `ev-${input.now.getTime()}-${input.next.shelterId}`,
    shelterId: input.next.shelterId,
    before: statusSnapshot(input.prev),
    after: statusSnapshot(input.next),
    actorId: input.actorId,
    actorRole: input.actorRole,
    createdAt: input.now.toISOString(),
    reason: input.reason,
  };
  return { status: input.next, event, duplicate: false };
}
