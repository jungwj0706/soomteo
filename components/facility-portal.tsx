"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { StatusMark } from "@/components/status-mark";
import type { ScoreBreakdown } from "@/lib/compensation";
import {
  ACCESS_LABEL,
  CAPACITY_LABEL,
  COOLING_LABEL,
  OPERATION_LABEL,
  PAUSE_LABEL,
  POLICY_LABEL,
  verifiedLabel,
} from "@/lib/labels";
import { deriveStatus } from "@/lib/status";
import { seoulStamp } from "@/lib/time";
import type { AccessPolicy, AccessibilityKind, CapacityBand, CoolingStatus, OperationState, PauseReason, Shelter, ShelterStatus, StatusEvent } from "@/lib/types";

type Payload = {
  meta: { referenceLabel: string; freshnessMinutes: number; originLabel: string };
  shelter: Shelter;
  status: ShelterStatus;
  events: StatusEvent[];
  score: ScoreBreakdown | null;
};

const operations: OperationState[] = ["open", "paused", "closed"];
const coolings: CoolingStatus[] = ["on", "off", "unknown"];
const capacities: CapacityBand[] = ["ample", "limited", "tight"];

export function useFacility() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    const response = await fetch("/api/facility/me", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) {
      setError(json.error ?? "불러오지 못했습니다.");
      setData(null);
      return;
    }
    setError("");
    setData(json as Payload);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, reload };
}

export function FacilityFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const links = [
    ["/facility", "오늘 상태"],
    ["/facility/info", "시설 정보"],
    ["/facility/records", "운영 기록"],
  ];
  return (
    <div className="mx-auto max-w-[760px] px-4 py-5 sm:px-5">
      <nav className="mb-4 flex gap-4 border-b border-line text-[15px]">
        {links.map(([href, label]) => {
          const active = pathname === href;
          return (
            <Link key={href} href={href} className={`border-b-2 pb-2 ${active ? "border-ink font-semibold" : "border-transparent text-muted"}`}>
              {label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}

export function FacilityToday() {
  const { data, error, reload } = useFacility();
  const [form, setForm] = useState<ShelterStatus | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(data.status);
  }, [data]);

  if (error) return <FacilityFrame><Notice text={error} /></FacilityFrame>;
  if (!data || !form) return <FacilityFrame><p className="text-muted">불러오는 중</p></FacilityFrame>;

  const kind = deriveStatus(form, new Date(), data.meta.freshnessMinutes);

  async function save() {
    if (!data || !form) return;
    setSaving(true);
    const response = await fetch(`/api/facility/shelters/${data.shelter.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: form.operation,
        cooling: form.cooling,
        capacity: form.capacity,
        closePlanned: form.closePlanned,
        note: form.note,
        pauseReason: form.operation === "paused" ? form.pauseReason : null,
      }),
    });
    const json = await response.json();
    setSaving(false);
    if (!response.ok) {
      setMessage(json.error ?? "저장하지 못했습니다.");
      return;
    }
    setMessage(json.duplicate ? "같은 내용이 방금 저장되어 새 이력은 만들지 않았습니다." : "저장했습니다. 확인 시각이 갱신되었습니다.");
    await reload();
  }

  return (
    <FacilityFrame>
      <header>
        <p className="text-[13px] text-muted">{data.meta.originLabel} · {data.meta.referenceLabel}</p>
        <h1 className="mt-1 text-[26px] font-semibold tracking-tight">{data.shelter.name}</h1>
        <p className="mt-1 text-[14px] text-ink-soft">
          마지막 기록 {verifiedLabel(data.status.lastVerifiedAt, new Date(), data.meta.freshnessMinutes)}
        </p>
      </header>
      <div className="mt-4">
        <StatusMark kind={kind} />
      </div>
      <Choice label="운영" value={form.operation} options={operations.map((value) => ({ value, label: OPERATION_LABEL[value] }))} onChange={(operation) => setForm({ ...form, operation })} />
      <Choice label="냉방" value={form.cooling} options={coolings.map((value) => ({ value, label: COOLING_LABEL[value] }))} onChange={(cooling) => setForm({ ...form, cooling })} />
      <Choice label="공간 여유" value={form.capacity} options={capacities.map((value) => ({ value, label: CAPACITY_LABEL[value] }))} onChange={(capacity) => setForm({ ...form, capacity })} />
      {form.operation === "paused" ? (
        <label className="mt-4 block text-[14px]">
          중단 사유
          <select
            className="mt-1 h-11 w-full rounded-md border border-line bg-white px-3"
            value={form.pauseReason ?? "other"}
            onChange={(event) => setForm({ ...form, pauseReason: event.target.value as PauseReason })}
          >
            {(Object.keys(PAUSE_LABEL) as PauseReason[]).map((key) => (
              <option key={key} value={key}>{PAUSE_LABEL[key]}</option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="mt-4 block text-[14px]">
        운영 종료 예정
        <input
          type="time"
          className="mt-1 h-11 w-full rounded-md border border-line bg-white px-3"
          value={form.closePlanned ?? ""}
          onChange={(event) => setForm({ ...form, closePlanned: event.target.value })}
        />
      </label>
      <label className="mt-4 block text-[14px]">
        메모 (선택)
        <textarea
          className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2"
          rows={2}
          value={form.note}
          onChange={(event) => setForm({ ...form, note: event.target.value })}
        />
      </label>
      <button type="button" disabled={saving} onClick={() => void save()} className="mt-5 h-12 w-full rounded-md bg-ink font-semibold text-white">
        {saving ? "저장 중" : "상태 저장"}
      </button>
      {message ? <p className="mt-3 text-[14px]">{message}</p> : null}
      <section className="mt-8">
        <h2 className="text-[15px] font-semibold">최근 변경</h2>
        <ul className="mt-2 divide-y divide-line border-y border-line text-[14px]">
          {data.events.slice(0, 5).map((event) => (
            <li key={event.id} className="py-2">
              <span className="text-muted">{seoulStamp(event.createdAt)}</span> · {event.reason}
            </li>
          ))}
        </ul>
      </section>
    </FacilityFrame>
  );
}

export function FacilityInfo() {
  const { data, error, reload } = useFacility();
  const [message, setMessage] = useState("");
  const [form, setForm] = useState<{
    start: string;
    end: string;
    accessibility: AccessibilityKind;
    accessNote: string;
    accessPolicy: AccessPolicy;
    phone: string;
    internalNote: string;
  } | null>(null);

  useEffect(() => {
    if (!data) return;
    setForm({
      start: data.shelter.openingHours.start,
      end: data.shelter.openingHours.end,
      accessibility: data.shelter.accessibility.kind,
      accessNote: data.shelter.accessNote,
      accessPolicy: data.shelter.accessPolicy,
      phone: data.shelter.phone ?? "",
      internalNote: data.shelter.internalNote ?? "",
    });
  }, [data]);

  if (error) return <FacilityFrame><Notice text={error} /></FacilityFrame>;
  if (!data || !form) return <FacilityFrame><p className="text-muted">불러오는 중</p></FacilityFrame>;

  async function save() {
    if (!data || !form) return;
    const response = await fetch(`/api/facility/shelters/${data.shelter.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        openingHours: { start: form.start, end: form.end, closedDays: data.shelter.openingHours.closedDays },
        accessibility: form.accessibility,
        accessNote: form.accessNote,
        accessPolicy: form.accessPolicy,
        phone: form.phone || null,
        internalNote: form.internalNote,
      }),
    });
    const json = await response.json();
    setMessage(response.ok ? "시설 정보를 저장했습니다." : json.error);
    if (response.ok) await reload();
  }

  return (
    <FacilityFrame>
      <h1 className="text-[26px] font-semibold tracking-tight">시설 정보</h1>
      <p className="mt-1 text-[14px] text-muted">{data.shelter.address}</p>
      <p className="mt-2 text-[13px] text-ink-soft">이 시연에서는 운영시간·출입 정보가 바로 반영됩니다. 승인 필요 설정이 켜지면 관리자만 바꿀 수 있습니다.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="시작" value={form.start} onChange={(start) => setForm({ ...form, start })} type="time" />
        <Field label="종료" value={form.end} onChange={(end) => setForm({ ...form, end })} type="time" />
      </div>
      <label className="mt-4 block text-[14px]">
        접근성
        <select className="mt-1 h-11 w-full rounded-md border border-line bg-white px-3" value={form.accessibility} onChange={(event) => setForm({ ...form, accessibility: event.target.value as AccessibilityKind })}>
          {(Object.keys(ACCESS_LABEL) as AccessibilityKind[]).map((key) => (
            <option key={key} value={key}>{ACCESS_LABEL[key]}</option>
          ))}
        </select>
      </label>
      <label className="mt-4 block text-[14px]">
        이용 조건
        <select className="mt-1 h-11 w-full rounded-md border border-line bg-white px-3" value={form.accessPolicy} onChange={(event) => setForm({ ...form, accessPolicy: event.target.value as AccessPolicy })}>
          {(Object.keys(POLICY_LABEL) as AccessPolicy[]).map((key) => (
            <option key={key} value={key}>{POLICY_LABEL[key]}</option>
          ))}
        </select>
      </label>
      <Field label="출입 안내" value={form.accessNote} onChange={(accessNote) => setForm({ ...form, accessNote })} />
      <Field label="전화" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />
      <label className="mt-4 block text-[14px]">
        내부 메모 (주민에게 보이지 않음)
        <textarea className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2" rows={3} value={form.internalNote} onChange={(event) => setForm({ ...form, internalNote: event.target.value })} />
      </label>
      <button type="button" onClick={() => void save()} className="mt-5 h-12 w-full rounded-md bg-ink font-semibold text-white">정보 저장</button>
      {message ? <p className="mt-3 text-[14px]">{message}</p> : null}
    </FacilityFrame>
  );
}

export function FacilityRecords() {
  const { data, error } = useFacility();
  if (error) return <FacilityFrame><Notice text={error} /></FacilityFrame>;
  if (!data) return <FacilityFrame><p className="text-muted">불러오는 중</p></FacilityFrame>;
  const score = data.score;
  return (
    <FacilityFrame>
      <h1 className="text-[26px] font-semibold tracking-tight">운영 기록</h1>
      <p className="mt-1 text-[13px] text-muted">{data.meta.originLabel} · 산정 미리보기이며 확정 지급액이 아닙니다.</p>
      {score ? (
        <dl className="mt-4 grid grid-cols-2 gap-px border border-line bg-line text-[14px] sm:grid-cols-3">
          <Stat label="지원점수" value={String(score.score)} />
          <Stat label="예시 금액" value={`${score.amountEstimate.toLocaleString("ko-KR")}원`} />
          <Stat label="규칙" value={score.ruleVersion} />
          <Stat label="유효 이용" value={String(score.validVisits)} />
          <Stat label="제외 이용" value={String(score.excludedVisits)} />
          <Stat label="단가" value={`${score.unitPriceKrw.toLocaleString("ko-KR")}원`} />
        </dl>
      ) : (
        <p className="mt-4 text-[14px] text-muted">공공 등록 시설은 참여시설 산정 대상이 아닙니다.</p>
      )}
      {score ? <p className="mt-3 text-[13px] leading-relaxed text-muted">{score.note} 기본 {score.base} · 확인시간 {score.verifiedHours} · 이용 {score.visits} · 접근성 {score.accessibility} · 특보 {score.heatwave} · 감점 {score.penalty}</p> : null}
      <h2 className="mt-8 text-[15px] font-semibold">상태 이력</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line text-[14px]">
        {data.events.map((event) => (
          <li key={event.id} className="py-2">
            {seoulStamp(event.createdAt)} · {event.reason} · {event.actorRole === "facility_manager" ? "시설 관리자" : "지자체"}
          </li>
        ))}
      </ul>
    </FacilityFrame>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-[14px] font-medium">{label}</legend>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`min-h-12 rounded-md border px-2 text-[14px] ${value === option.value ? "border-ink bg-ink text-white" : "border-line bg-white"}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return (
    <label className="mt-4 block text-[14px]">
      {label}
      <input type={type} className="mt-1 h-11 w-full rounded-md border border-line bg-white px-3" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3 py-3">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="num text-[18px] font-semibold">{value}</dd>
    </div>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-line bg-white p-5">
      <p>{text}</p>
      <p className="mt-2 text-[14px] text-muted">상단의 시연 계정에서 김서연 또는 박도윤을 선택하세요.</p>
    </div>
  );
}
