import type { OpeningHours, Policy } from "./types";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type SeoulClock = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
  label: string;
};

export function seoulClock(date: Date): SeoulClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  let hour = Number(read("hour"));
  if (hour === 24) hour = 0;
  const minute = Number(read("minute"));
  const month = Number(read("month"));
  const day = Number(read("day"));
  return {
    year: Number(read("year")),
    month,
    day,
    hour,
    minute,
    weekday: WEEKDAYS.indexOf(read("weekday")),
    label: `${month}월 ${day}일 ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

export function parseClock(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function isOpenAt(hours: OpeningHours, at: Date): boolean {
  const clock = seoulClock(at);
  if (hours.closedDays.includes(clock.weekday)) return false;
  const minutes = clock.hour * 60 + clock.minute;
  const start = parseClock(hours.start);
  const end = parseClock(hours.end);
  return minutes >= start && minutes < end;
}

export function openHoursLength(hours: OpeningHours): number {
  return (parseClock(hours.end) - parseClock(hours.start)) / 60;
}

export type ReferenceClock = {
  at: Date;
  label: string;
  scenario: boolean;
};

// 밤 시간에는 대부분 시설이 닫혀 시연이 끊기므로, 오후 2시를 기준 시각으로 둔다.
export function seoulStamp(iso: string): string {
  const clock = seoulClock(new Date(iso));
  return `${clock.month}/${clock.day} ${String(clock.hour).padStart(2, "0")}:${String(clock.minute).padStart(2, "0")}`;
}

export function seoulMonthKey(date: Date): string {
  const clock = seoulClock(date);
  return `${clock.year}-${String(clock.month).padStart(2, "0")}`;
}

export function referenceClock(now: Date, policy: Policy): ReferenceClock {
  const clock = seoulClock(now);
  const liveOk = clock.hour >= 8 && clock.hour < 19;
  if (policy.preferLiveClock && liveOk) {
    return { at: now, label: `현재 시각 ${clock.label}`, scenario: false };
  }
  const at = new Date(
    `${clock.year}-${String(clock.month).padStart(2, "0")}-${String(clock.day).padStart(2, "0")}T14:00:00+09:00`,
  );
  return {
    at,
    label: "시연 기준 시각 14:00",
    scenario: true,
  };
}
