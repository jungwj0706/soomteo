"use client";

import { useEffect, useState } from "react";
import { SchematicMap, type MapCell, type MapPin } from "@/components/schematic-map";
import { StatusMark } from "@/components/status-mark";
import { CAPACITY_LABEL, COOLING_LABEL, SOURCE_LABEL } from "@/lib/labels";
import type { CapacityBand, CoolingStatus, StatusKind, VerificationSource } from "@/lib/types";

type Meta = { originLabel: string; referenceLabel: string; walkNote: string; areaName: string; scenario: boolean };

function useLoad<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    let stop = false;
    fetch(url, { cache: "no-store" })
      .then(async (response) => {
        const json = await response.json();
        if (stop) return;
        if (!response.ok) setError(json.error ?? "권한이 없습니다.");
        else {
          setError("");
          setData(json as T);
        }
      })
      .catch(() => {
        if (!stop) setError("불러오지 못했습니다.");
      });
    return () => {
      stop = true;
    };
  }, [url, tick]);
  return { data, error, reload: () => setTick((value) => value + 1) };
}

function Frame({ title, meta, children }: { title: string; meta?: Meta | null; children: React.ReactNode }) {
  return (
    <div className="px-4 py-5 sm:px-6">
      <p className="text-[12px] text-muted">
        {meta ? `${meta.originLabel} · ${meta.areaName} · ${meta.referenceLabel}` : "시연용 가상 데이터"}
        {meta?.scenario ? " · 오후 2시 기준" : ""}
      </p>
      <h1 className="mt-1 text-[24px] font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  );
}

function Blocked({ text }: { text: string }) {
  return <p className="mt-6 max-w-xl text-[15px] text-ink-soft">{text} 상단에서 이지원 또는 최민재 계정을 선택하세요.</p>;
}

export function OverviewScreen() {
  const { data, error } = useLoad<{
    meta: Meta;
    kpis: { label: string; value: string; hint: string }[];
    alerts: { id: string; name: string; statusLabel: string; verifiedText: string; kind: StatusKind }[];
    regions: { id: string; name: string; total: number; available: number; needsCheck: number; unavailable: number }[];
    days: { label: string; count: number }[];
    cells: MapCell[];
    pins: MapPin[];
    coveredWeight: number;
    totalWeight: number;
  }>("/api/municipal/overview");
  if (error) return <Frame title="통합 현황"><Blocked text={error} /></Frame>;
  if (!data) return <Frame title="통합 현황"><p className="mt-4 text-muted">불러오는 중</p></Frame>;
  const max = Math.max(...data.days.map((day) => day.count), 1);
  return (
    <Frame title="통합 현황" meta={data.meta}>
      <div className="mt-4 grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-3 xl:grid-cols-6">
        {data.kpis.map((kpi) => (
          <div key={kpi.label} className="bg-white px-3 py-3">
            <div className="text-[12px] text-muted">{kpi.label}</div>
            <div className="num text-[26px] font-semibold leading-tight">{kpi.value}</div>
            <div className="mt-1 text-[12px] leading-snug text-faint">{kpi.hint}</div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_0.7fr]">
        <section className="rounded-xl border border-line bg-white p-3">
          <h2 className="mb-2 text-[14px] font-semibold">시설과 10분 접근</h2>
          <SchematicMap pins={data.pins} cells={data.cells} />
          <p className="mt-2 text-[12px] text-muted">
            격자 숫자는 시연용 취약인구 가중치입니다. 색이 진할수록 가중치가 크고, 주황 점선은 10분 안에 이용 가능 시설이 없는 격자입니다. 커버 {data.coveredWeight.toLocaleString("ko-KR")} / {data.totalWeight.toLocaleString("ko-KR")}
          </p>
        </section>
        <aside className="rounded-xl border border-line bg-white p-4">
          <h2 className="text-[14px] font-semibold">확인이 필요한 시설</h2>
          <ul className="mt-3 divide-y divide-line text-[14px]">
            {data.alerts.map((item) => (
              <li key={item.id} className="py-2">
                <div className="font-medium">{item.name}</div>
                <div className="text-[13px] text-muted">{item.statusLabel} · {item.verifiedText}</div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <table className="w-full border border-line bg-white text-[14px]">
          <thead className="text-left text-[12px] text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">동네</th>
              <th className="px-3 py-2 font-medium">등록</th>
              <th className="px-3 py-2 font-medium">이용 가능</th>
              <th className="px-3 py-2 font-medium">확인 필요</th>
              <th className="px-3 py-2 font-medium">이용 불가</th>
            </tr>
          </thead>
          <tbody>
            {data.regions.map((region) => (
              <tr key={region.id} className="border-t border-line">
                <td className="px-3 py-2">{region.name}</td>
                <td className="num px-3 py-2">{region.total}</td>
                <td className="num px-3 py-2">{region.available}</td>
                <td className="num px-3 py-2">{region.needsCheck}</td>
                <td className="num px-3 py-2">{region.unavailable}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <section className="border border-line bg-white p-4">
          <h2 className="text-[14px] font-semibold">최근 7일 상태 기록</h2>
          <div className="mt-4 flex h-28 items-end gap-2">
            {data.days.map((day) => (
              <div key={day.label} className="flex flex-1 flex-col items-center gap-1">
                <div className="num text-[11px] text-muted">{day.count}</div>
                <div className="w-full bg-[#d7ebe6]" style={{ height: `${Math.max(4, (day.count / max) * 72)}px` }} />
                <div className="text-[11px] text-muted">{day.label}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Frame>
  );
}

type OperationRow = {
  id: string;
  name: string;
  regionName: string;
  kind: StatusKind;
  statusLabel: string;
  verifiedText: string;
  open: boolean;
  cooling: CoolingStatus;
  capacity: CapacityBand;
  source: VerificationSource;
  internalNote: string | null;
};

export function OperationsScreen() {
  const { data, error, reload } = useLoad<{ meta: Meta; shelters: OperationRow[] }>("/api/municipal/operations");
  const [message, setMessage] = useState("");
  if (error) return <Frame title="시설 운영"><Blocked text={error} /></Frame>;
  if (!data) return <Frame title="시설 운영"><p className="mt-4 text-muted">불러오는 중</p></Frame>;

  async function verify(id: string) {
    const response = await fetch(`/api/municipal/shelters/${id}/verify`, { method: "POST" });
    const json = await response.json();
    setMessage(response.ok ? "현장 확인을 기록했습니다." : json.error);
    reload();
  }

  return (
    <Frame title="시설 운영" meta={data.meta}>
      <p className="mt-2 max-w-3xl text-[14px] text-ink-soft">내부 메모는 주민 화면에 나가지 않습니다. 현장 확인은 확인 시각과 출처만 갱신하고, 운영·냉방 값을 바꾸지 않습니다.</p>
      {message ? <p className="mt-2 text-[14px]">{message}</p> : null}
      <div className="mt-4 overflow-x-auto border border-line bg-white">
        <table className="w-full min-w-[760px] text-left text-[14px]">
          <thead className="text-[12px] text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">시설명</th>
              <th className="px-3 py-2 font-medium">상태</th>
              <th className="px-3 py-2 font-medium">확인</th>
              <th className="px-3 py-2 font-medium">냉방 / 공간</th>
              <th className="px-3 py-2 font-medium">출처</th>
              <th className="px-3 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {data.shelters.map((shelter) => (
              <tr key={shelter.id} className="border-t border-line align-top">
                <td className="px-3 py-2">
                  <div className="font-medium">{shelter.name}</div>
                  <div className="text-[12px] text-muted">{shelter.regionName}{shelter.open ? "" : " · 운영시간 아님"}</div>
                  {shelter.internalNote ? <div className="mt-1 text-[12px] text-ink-soft">내부: {shelter.internalNote}</div> : null}
                </td>
                <td className="px-3 py-2"><StatusMark kind={shelter.kind} /></td>
                <td className="px-3 py-2 text-[13px]">{shelter.verifiedText}</td>
                <td className="px-3 py-2 text-[13px]">{COOLING_LABEL[shelter.cooling]} · {CAPACITY_LABEL[shelter.capacity]}</td>
                <td className="px-3 py-2 text-[13px]">{SOURCE_LABEL[shelter.source]}</td>
                <td className="px-3 py-2">
                  <button type="button" className="text-[13px] font-medium text-accent" onClick={() => void verify(shelter.id)}>현장 확인</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Frame>
  );
}

type AnalysisBody = {
  meta: Meta;
  percent: string;
  statement: string;
  summary: { coveredWeight: number; totalWeight: number; eligible: number; gapCount: number };
  gaps: { id: string; name: string; weight: number; totalPop: number; nearestMinutes: number | null; source: string }[];
  cells: (MapCell & { regionId: string; totalPop: number; nearestMinutes: number | null; nearestId: string | null; source: string })[];
  shelters: MapPin[];
  run: { id: string; dataVersions: Record<string, string>; parameters: Record<string, string | number | boolean> };
};

export function AnalysisScreen() {
  const [minutes, setMinutes] = useState(10);
  const [includeLimited, setIncludeLimited] = useState(false);
  const [includeNeedsCheck, setIncludeNeedsCheck] = useState(false);
  const [regionId, setRegionId] = useState("all");
  const [data, setData] = useState<AnalysisBody | null>(null);
  const [error, setError] = useState("");
  const [cellId, setCellId] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    fetch("/api/municipal/analysis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maxMinutes: minutes, includeLimited, includeNeedsCheck, regionId }),
    })
      .then(async (response) => {
        const json = await response.json();
        if (stop) return;
        if (!response.ok) setError(json.error ?? "분석 권한이 없습니다.");
        else setData(json);
      })
      .catch(() => setError("분석을 실행하지 못했습니다."));
    return () => {
      stop = true;
    };
  }, [minutes, includeLimited, includeNeedsCheck, regionId]);

  const cell = data?.cells.find((item) => item.id === cellId) ?? null;
  if (error) return <Frame title="접근성 분석"><Blocked text={error} /></Frame>;
  return (
    <Frame title="접근성 분석" meta={data?.meta}>
      <div className="mt-4 grid gap-4 xl:grid-cols-[220px_1fr_260px]">
        <form className="space-y-4 border border-line bg-white p-4 text-[14px]" onSubmit={(event) => event.preventDefault()}>
          <label className="block">
            동네
            <select className="mt-1 h-10 w-full border border-line px-2" value={regionId} onChange={(event) => setRegionId(event.target.value)}>
              <option value="all">생활권 전체</option>
              <option value="r-seo">서림동</option>
              <option value="r-jung">중앙동</option>
              <option value="r-hae">해안동</option>
            </select>
          </label>
          <div>
            <div>접근 기준</div>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {[10, 15].map((value) => (
                <button key={value} type="button" aria-pressed={minutes === value} className={`h-10 border ${minutes === value ? "border-ink bg-ink text-white" : "border-line"}`} onClick={() => setMinutes(value)}>
                  {value}분
                </button>
              ))}
            </div>
          </div>
          <label className="flex gap-2"><input type="checkbox" checked={includeLimited} onChange={(event) => setIncludeLimited(event.target.checked)} />제한적 이용 포함</label>
          <label className="flex gap-2"><input type="checkbox" checked={includeNeedsCheck} onChange={(event) => setIncludeNeedsCheck(event.target.checked)} />확인 필요 포함</label>
          <p className="text-[12px] leading-relaxed text-muted">기본 분석은 이용 가능이고 운영시간 중인 시설만 넣습니다. 직선거리로 바꾸지 않고, 격자 근사 시간이라고 표시합니다.</p>
        </form>
        <div>
          {data ? <SchematicMap pins={data.shelters} cells={data.cells} selectedId={cell?.nearestId} onSelectCell={setCellId} /> : <p className="text-muted">계산 중</p>}
        </div>
        <aside className="border border-line bg-white p-4">
          <div className="text-[13px] text-muted">취약인구 접근 비율</div>
          <div className="num text-[36px] font-semibold">{data?.percent ?? "–"}</div>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{data?.statement}</p>
          {data ? (
            <dl className="mt-4 space-y-2 text-[14px]">
              <div className="flex justify-between"><dt>접근 가중치</dt><dd className="num">{data.summary.coveredWeight.toLocaleString("ko-KR")}</dd></div>
              <div className="flex justify-between"><dt>전체 가중치</dt><dd className="num">{data.summary.totalWeight.toLocaleString("ko-KR")}</dd></div>
              <div className="flex justify-between"><dt>포함 시설</dt><dd className="num">{data.summary.eligible}</dd></div>
              <div className="flex justify-between"><dt>공백 격자</dt><dd className="num">{data.summary.gapCount}</dd></div>
            </dl>
          ) : null}
          {cell ? (
            <div className="mt-4 border-t border-line pt-3 text-[13px]">
              <div className="font-semibold">{cell.name}</div>
              <p>가중치 {cell.weight} · 가상 인구 {cell.totalPop}</p>
              <p>{cell.covered ? "기준 시간 안에 이용 가능 시설이 있습니다." : "이 기준에서는 접근 공백입니다."}</p>
              <p>{cell.nearestMinutes === null ? "가까운 시설 없음" : `가장 가까운 계산 ${cell.nearestMinutes}분`}</p>
              <p className="text-muted">{cell.source}</p>
            </div>
          ) : (
            <p className="mt-4 text-[13px] text-muted">격자를 누르면 인구 가중치와 가까운 시설 시간을 봅니다.</p>
          )}
        </aside>
      </div>
      <section className="mt-4 border border-line bg-white">
        <h2 className="px-4 py-3 text-[14px] font-semibold">접근 공백이 큰 격자</h2>
        <table className="w-full text-left text-[14px]">
          <tbody>
            {data?.gaps.map((gap) => (
              <tr key={gap.id} className="border-t border-line">
                <td className="px-4 py-2">{gap.name}</td>
                <td className="num px-4 py-2">가중치 {gap.weight}</td>
                <td className="px-4 py-2 text-muted">{gap.nearestMinutes === null ? "경로 계산 불가" : `최근접 ${gap.nearestMinutes}분`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {data ? (
        <p className="mt-3 text-[12px] text-muted">
          분석 기록 {data.run.id} · 인구 {data.run.dataVersions.population} · 보행 {data.run.dataVersions.walk} · 기준 {String(data.run.parameters.maxMinutes)}분
        </p>
      ) : null}
    </Frame>
  );
}
