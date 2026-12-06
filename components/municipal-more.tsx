"use client";

import { useEffect, useState } from "react";
import { SchematicMap } from "@/components/schematic-map";
import { seoulStamp } from "@/lib/time";

type Meta = { originLabel: string; referenceLabel: string; areaName: string; scenario: boolean };

type OptimizeControls = {
  maxSites: number;
  budget: string;
  maxMinutes: number;
  requireAccessible: boolean;
  minOpenHours: number;
};

type CandidateRow = {
  id: string;
  name: string;
  facilityType: string;
  cost: number;
  marginalWeight: number;
  marginalPerCost: number;
  excludedReason: string | null;
  reason: string;
  note: string;
  selected: boolean;
  x: number;
  y: number;
};

type OptimizeResult = {
  meta: Meta;
  note: string;
  algorithmVersion: string;
  beforePercent: string;
  afterPercent: string;
  beforeWeight: number;
  afterWeight: number;
  totalWeight: number;
  addedWeight: number;
  spent: number;
  selectedIds: string[];
  candidates: CandidateRow[];
  cells: { id: string; name: string; x: number; y: number; weight: number; covered: boolean }[];
  reviews: { id: string; status: string; comment: string; beforeRatio: number; afterRatio: number; createdAt: string }[];
};

const initialControls: OptimizeControls = {
  maxSites: 5,
  budget: "",
  maxMinutes: 10,
  requireAccessible: true,
  minOpenHours: 4,
};

export function OptimizerScreen() {
  const [controls, setControls] = useState(initialControls);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [error, setError] = useState("");
  const [comment, setComment] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    let stop = false;
    const budget = controls.budget.trim() === "" ? null : Number(controls.budget);
    fetch("/api/municipal/optimization", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: picked === null ? "recommend" : "evaluate",
        ...controls,
        budget: Number.isFinite(budget) ? budget : null,
        includeLimited: false,
        includeNeedsCheck: false,
        selectedIds: picked ?? [],
      }),
    })
      .then(async (response) => {
        const json = await response.json();
        if (stop) return;
        if (!response.ok) {
          setError(json.error ?? "권한이 없습니다.");
          return;
        }
        setResult(json);
        setError("");
        if (picked === null) setPicked(json.selectedIds);
      })
      .catch(() => setError("입지 계산을 실행하지 못했습니다."));
    return () => {
      stop = true;
    };
  }, [controls, picked]);

  function changeControls(next: Partial<OptimizeControls>) {
    setControls((prev) => ({ ...prev, ...next }));
    setPicked(null);
    setSaved("");
  }

  function toggle(id: string, disabled: boolean) {
    if (disabled) return;
    setPicked((current) => {
      const list = current ?? result?.selectedIds ?? [];
      return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
    });
  }

  async function save() {
    if (!result || !picked) return;
    const budget = controls.budget.trim() === "" ? null : Number(controls.budget);
    const response = await fetch("/api/municipal/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selectedIds: picked,
        comment,
        parameters: {
          mode: "evaluate",
          ...controls,
          budget,
          includeLimited: false,
          includeNeedsCheck: false,
          selectedIds: picked,
        },
      }),
    });
    const json = await response.json();
    if (!response.ok) {
      setSaved(json.error ?? "저장하지 못했습니다.");
      return;
    }
    setSaved(`검토 중으로 저장했습니다. 자동 확정하지 않습니다. (${json.review.id})`);
    setPicked(null);
  }

  if (error) {
    return (
      <div className="px-6 py-5">
        <h1 className="text-[24px] font-semibold">신규 입지</h1>
        <p className="mt-4 text-ink-soft">{error} 이지원 계정을 선택하세요.</p>
      </div>
    );
  }

  return (
    <div className="px-4 py-5 sm:px-6">
      <p className="text-[12px] text-muted">{result ? `${result.meta.originLabel} · ${result.meta.referenceLabel}` : "시연용 가상 데이터"}</p>
      <h1 className="mt-1 text-[24px] font-semibold tracking-tight">신규 입지</h1>
      <p className="mt-2 max-w-3xl text-[14px] text-ink-soft">이미 닿는 인구는 새 성과로 세지 않습니다. 추천은 검토 중이며, 담당자 승인 없이 시설을 지정하지 않습니다.</p>
      <div className="mt-4 flex flex-wrap items-end gap-3 text-[14px]">
        <label>
          최대 시설 수
          <input type="number" min={1} max={8} className="mt-1 block h-10 w-24 border border-line px-2" value={controls.maxSites} onChange={(event) => changeControls({ maxSites: Number(event.target.value) })} />
        </label>
        <label>
          예산 한도 (비우면 제한 없음)
          <input className="mt-1 block h-10 w-40 border border-line px-2" value={controls.budget} onChange={(event) => changeControls({ budget: event.target.value })} />
        </label>
        <label>
          보행 기준
          <select className="mt-1 block h-10 border border-line px-2" value={controls.maxMinutes} onChange={(event) => changeControls({ maxMinutes: Number(event.target.value) })}>
            <option value={10}>10분</option>
            <option value={15}>15분</option>
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2">
          <input type="checkbox" checked={controls.requireAccessible} onChange={(event) => changeControls({ requireAccessible: event.target.checked })} />
          계단·미확인 제외
        </label>
      </div>
      {result ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="border border-line bg-white">
            <div className="grid grid-cols-[28px_1fr_90px_90px] px-3 py-2 text-[12px] text-muted">
              <span></span><span>후보</span><span>신규 커버</span><span>비용</span>
            </div>
            {result.candidates.map((candidate) => (
              <label key={candidate.id} className={`grid grid-cols-[28px_1fr_90px_90px] items-start border-t border-line px-3 py-2 text-[14px] ${candidate.excludedReason ? "text-muted" : ""}`}>
                <input type="checkbox" className="mt-1" disabled={Boolean(candidate.excludedReason)} checked={Boolean(picked?.includes(candidate.id))} onChange={() => toggle(candidate.id, Boolean(candidate.excludedReason))} />
                <span>
                  <span className="font-medium">{candidate.name}</span>
                  <span className="mt-0.5 block text-[12px] text-muted">
                    {candidate.excludedReason ?? candidate.reason} · {candidate.note}
                  </span>
                </span>
                <span className="num">{candidate.marginalWeight.toLocaleString("ko-KR")}</span>
                <span className="num">{candidate.cost.toLocaleString("ko-KR")}</span>
              </label>
            ))}
          </div>
          <aside className="border border-line bg-white p-4">
            <div className="text-[13px] text-muted">선택 전 → 후</div>
            <div className="num mt-1 text-[28px] font-semibold">{result.beforePercent} → {result.afterPercent}</div>
            <dl className="mt-3 space-y-1 text-[14px]">
              <div className="flex justify-between"><dt>기존 커버</dt><dd className="num">{result.beforeWeight.toLocaleString("ko-KR")}</dd></div>
              <div className="flex justify-between"><dt>선택 후</dt><dd className="num">{result.afterWeight.toLocaleString("ko-KR")}</dd></div>
              <div className="flex justify-between"><dt>신규 커버</dt><dd className="num">{result.addedWeight.toLocaleString("ko-KR")}</dd></div>
              <div className="flex justify-between"><dt>전체 가중치</dt><dd className="num">{result.totalWeight.toLocaleString("ko-KR")}</dd></div>
              <div className="flex justify-between"><dt>비용 합</dt><dd className="num">{result.spent.toLocaleString("ko-KR")}</dd></div>
            </dl>
            <p className="mt-3 text-[12px] leading-relaxed text-muted">{result.note} 알고리즘 {result.algorithmVersion}. 근사 보행시간.</p>
            <textarea className="mt-3 w-full border border-line px-2 py-2 text-[14px]" rows={3} placeholder="검토 의견" value={comment} onChange={(event) => setComment(event.target.value)} />
            <button type="button" className="mt-2 h-10 w-full bg-ink text-[14px] font-semibold text-white" onClick={() => void save()}>검토안으로 저장</button>
            {saved ? <p className="mt-2 text-[13px]">{saved}</p> : null}
          </aside>
        </div>
      ) : (
        <p className="mt-4 text-muted">계산 중</p>
      )}
      {result ? (
        <div className="mt-4">
          <SchematicMap
            pins={[]}
            cells={result.cells}
            candidates={result.candidates.map((candidate) => ({
              id: candidate.id,
              name: candidate.name,
              x: candidate.x,
              y: candidate.y,
              selected: Boolean(picked?.includes(candidate.id)),
              excluded: Boolean(candidate.excludedReason),
            }))}
          />
        </div>
      ) : null}
      {result && result.reviews.length > 0 ? (
        <section className="mt-4 border border-line bg-white">
          <h2 className="px-4 py-3 text-[14px] font-semibold">저장된 검토안</h2>
          <ul className="divide-y divide-line text-[14px]">
            {result.reviews.map((review) => (
              <li key={review.id} className="px-4 py-2">
                검토 중 · {(review.beforeRatio * 100).toFixed(1)}% → {(review.afterRatio * 100).toFixed(1)}% · {review.comment || "의견 없음"}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

type Score = {
  shelterId: string;
  name: string;
  regionName: string;
  period: string;
  ruleVersion: string;
  score: number;
  amountEstimate: number;
  validVisits: number;
  excludedVisits: number;
  base: number;
  verifiedHours: number;
  visits: number;
  accessibility: number;
  heatwave: number;
  penalty: number;
  note: string;
};

export function SettlementScreen() {
  const [data, setData] = useState<{ meta: Meta; settlements: Score[]; rule: { version: string; parametersNote: string; unitPriceKrw: number } | null } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/municipal/settlements", { cache: "no-store" })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) setError(json.error);
        else setData(json);
      })
      .catch(() => setError("정산 미리보기를 불러오지 못했습니다."));
  }, []);
  if (error) return <div className="px-6 py-5"><h1 className="text-[24px] font-semibold">지원 산정</h1><p className="mt-4">{error}</p></div>;
  if (!data) return <div className="px-6 py-5 text-muted">불러오는 중</div>;
  return (
    <div className="px-4 py-5 sm:px-6">
      <p className="text-[12px] text-muted">{data.meta.originLabel} · {data.meta.referenceLabel}</p>
      <h1 className="mt-1 text-[24px] font-semibold tracking-tight">지원 산정 미리보기</h1>
      <p className="mt-2 max-w-3xl text-[14px] text-ink-soft">확정 지급액이 아닙니다. {data.rule?.parametersNote} 규칙 {data.rule?.version}, 예시 단가 {data.rule?.unitPriceKrw.toLocaleString("ko-KR")}원.</p>
      <a className="mt-3 inline-block text-[14px] font-medium text-accent" href="/api/municipal/reports/settlements">CSV 내려받기</a>
      <div className="mt-4 overflow-x-auto border border-line bg-white">
        <table className="w-full min-w-[860px] text-left text-[14px]">
          <thead className="text-[12px] text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">시설</th>
              <th className="px-3 py-2 font-medium">점수</th>
              <th className="px-3 py-2 font-medium">예시 금액</th>
              <th className="px-3 py-2 font-medium">기본</th>
              <th className="px-3 py-2 font-medium">시간</th>
              <th className="px-3 py-2 font-medium">이용</th>
              <th className="px-3 py-2 font-medium">접근</th>
              <th className="px-3 py-2 font-medium">특보</th>
              <th className="px-3 py-2 font-medium">감점</th>
              <th className="px-3 py-2 font-medium">제외 이용</th>
            </tr>
          </thead>
          <tbody>
            {data.settlements.map((row) => (
              <tr key={row.shelterId} className="border-t border-line">
                <td className="px-3 py-2">{row.name}<div className="text-[12px] text-muted">{row.regionName} · {row.period}</div></td>
                <td className="num px-3 py-2">{row.score}</td>
                <td className="num px-3 py-2">{row.amountEstimate.toLocaleString("ko-KR")}</td>
                <td className="num px-3 py-2">{row.base}</td>
                <td className="num px-3 py-2">{row.verifiedHours}</td>
                <td className="num px-3 py-2">{row.visits}</td>
                <td className="num px-3 py-2">{row.accessibility}</td>
                <td className="num px-3 py-2">{row.heatwave}</td>
                <td className="num px-3 py-2">{row.penalty}</td>
                <td className="num px-3 py-2">{row.excludedVisits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type HeatPayload = {
  meta: Meta;
  active: boolean;
  startedAt: string | null;
  endedAt: string | null;
  note: string;
  checks: { shelterId: string; name: string; statusLabel: string; verifiedText: string; respondedAt: string | null; assignee: string; memo: string }[];
  alternatives: { fromId: string; fromName: string; toName: string; minutes: number | null }[];
  gaps: { name: string; weight: number }[];
};

export function HeatwaveScreen() {
  const [data, setData] = useState<HeatPayload | null>(null);
  const [error, setError] = useState("");
  const [memo, setMemo] = useState<Record<string, string>>({});

  async function load() {
    const response = await fetch("/api/municipal/heatwave-mode", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) setError(json.error);
    else setData(json);
  }
  useEffect(() => {
    void load();
  }, []);

  async function send(body: object) {
    const response = await fetch("/api/municipal/heatwave-mode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await response.json();
    if (!response.ok) setError(json.error);
    else setData(json);
  }

  if (error) return <div className="px-6 py-5"><h1 className="text-[24px] font-semibold">폭염 대응</h1><p className="mt-4">{error}</p></div>;
  if (!data) return <div className="px-6 py-5 text-muted">불러오는 중</div>;
  const pending = data.checks.filter((check) => !check.respondedAt);
  return (
    <div className="px-4 py-5 sm:px-6">
      <p className="text-[12px] text-muted">{data.meta.originLabel} · {data.meta.referenceLabel}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-semibold tracking-tight">폭염 대응</h1>
        <button type="button" className="h-10 bg-ink px-4 text-[14px] font-semibold text-white" onClick={() => void send({ active: !data.active })}>
          {data.active ? "폭염 모드 종료" : "폭염 모드 시작"}
        </button>
      </div>
      <p className="mt-2 max-w-3xl text-[14px] text-ink-soft">{data.note} {data.active && data.startedAt ? `시작 ${seoulStamp(data.startedAt)}` : data.endedAt ? `종료 ${seoulStamp(data.endedAt)} · 이력은 남습니다.` : "지금은 평시입니다."}</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="border border-line bg-white">
          <h2 className="px-4 py-3 text-[14px] font-semibold">상태 확인 요청 · 미응답 {pending.length}</h2>
          <ul className="divide-y divide-line text-[14px]">
            {data.checks.map((check) => (
              <li key={check.shelterId} className="px-4 py-3">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{check.name}</span>
                  <span className="text-[13px] text-muted">{check.respondedAt ? "응답" : "미응답"} · {check.statusLabel}</span>
                </div>
                <div className="text-[12px] text-muted">{check.verifiedText}</div>
                <div className="mt-2 flex gap-2">
                  <input className="h-9 flex-1 border border-line px-2 text-[13px]" placeholder="확인 메모" value={memo[check.shelterId] ?? check.memo} onChange={(event) => setMemo({ ...memo, [check.shelterId]: event.target.value })} />
                  <button type="button" className="h-9 border border-line px-3 text-[13px]" onClick={() => void send({ shelterId: check.shelterId, assignee: "당직", memo: memo[check.shelterId] ?? check.memo })}>확인</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <div className="space-y-4">
          <section className="border border-line bg-white p-4">
            <h2 className="text-[14px] font-semibold">이용이 어려운 시설의 대체</h2>
            <ul className="mt-2 divide-y divide-line text-[14px]">
              {data.alternatives.map((item) => (
                <li key={item.fromId} className="py-2">{item.fromName} → {item.toName}{item.minutes !== null ? ` · 약 ${item.minutes}분` : ""}</li>
              ))}
            </ul>
          </section>
          <section className="border border-line bg-white p-4">
            <h2 className="text-[14px] font-semibold">10분 접근 공백</h2>
            <ul className="mt-2 text-[14px]">
              {data.gaps.map((gap) => (
                <li key={`${gap.name}-${gap.weight}`}>{gap.name} · 가중치 {gap.weight}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

export function ReportsScreen() {
  const [data, setData] = useState<{ meta: Meta; kpis: { label: string; value: string; hint: string }[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/municipal/overview", { cache: "no-store" })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) setError(json.error);
        else setData(json);
      })
      .catch(() => setError("보고서를 만들지 못했습니다."));
  }, []);
  if (error) return <div className="px-6 py-5">{error}</div>;
  if (!data) return <div className="px-6 py-5 text-muted">불러오는 중</div>;
  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="no-print flex flex-wrap gap-3 text-[14px]">
        <a className="font-medium text-accent" href="/api/municipal/reports/operations">운영 현황 CSV</a>
        <a className="font-medium text-accent" href="/api/municipal/reports/settlements">정산 미리보기 CSV</a>
        <button type="button" className="font-medium text-ink" onClick={() => window.print()}>인쇄 / PDF 저장</button>
      </div>
      <article className="mt-4 max-w-3xl bg-white p-6">
        <p className="text-[12px] text-muted">{data.meta.originLabel} · 예시 생활권 {data.meta.areaName}</p>
        <h1 className="mt-2 text-[28px] font-semibold">운영 요약</h1>
        <p className="mt-2 text-[14px] text-ink-soft">{data.meta.referenceLabel}. 아래 수치는 시연용 가상 데이터로 계산한 값이며 실제 행정 실적이 아닙니다.</p>
        <dl className="mt-6 divide-y divide-line border-y border-line">
          {data.kpis.map((kpi) => (
            <div key={kpi.label} className="grid grid-cols-[140px_100px_1fr] gap-3 py-3 text-[15px]">
              <dt>{kpi.label}</dt>
              <dd className="num font-semibold">{kpi.value}</dd>
              <dd className="text-[13px] text-muted">{kpi.hint}</dd>
            </div>
          ))}
        </dl>
      </article>
    </div>
  );
}

type AdminPayload = {
  users: { id: string; name: string; role: string; shelterId: string | null }[];
  policy: { freshnessMinutes: number; preferLiveClock: boolean; profileEditsRequireApproval: boolean; seedVersion: string };
  logs: { id: string; createdAt: string; summary: string; action: string }[];
  sources: { name: string; detail: string }[];
};

export function AdminScreen() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [freshness, setFreshness] = useState(60);
  const [live, setLive] = useState(true);
  const [approval, setApproval] = useState(false);

  async function load() {
    const response = await fetch("/api/admin/audit", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) {
      setError(json.error);
      return;
    }
    setData(json);
    setFreshness(json.policy.freshnessMinutes);
    setLive(json.policy.preferLiveClock);
    setApproval(json.policy.profileEditsRequireApproval);
  }
  useEffect(() => {
    void load();
  }, []);

  async function savePolicy() {
    const response = await fetch("/api/admin/policy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ freshnessMinutes: freshness, preferLiveClock: live, profileEditsRequireApproval: approval }),
    });
    const json = await response.json();
    setMessage(response.ok ? "기준을 저장했습니다." : json.error);
    if (response.ok) await load();
  }

  async function reset() {
    if (!window.confirm("시연 데이터를 처음 상태로 되돌립니다. 상태 변경과 검토안이 지워집니다.")) return;
    const response = await fetch("/api/admin/reset", { method: "POST" });
    const json = await response.json();
    setMessage(response.ok ? "시연 데이터를 복원했습니다." : json.error);
    if (response.ok) await load();
  }

  if (error) return <div className="px-6 py-5"><h1 className="text-[24px] font-semibold">관리</h1><p className="mt-4">{error} 최민재 계정을 선택하세요.</p></div>;
  if (!data) return <div className="px-6 py-5 text-muted">불러오는 중</div>;
  return (
    <div className="px-4 py-5 sm:px-6">
      <h1 className="text-[24px] font-semibold tracking-tight">관리</h1>
      <p className="mt-2 text-[14px] text-ink-soft">데이터 버전 {data.policy.seedVersion}. 계정 비밀번호는 없고, 시연 전환만 됩니다.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="border border-line bg-white p-4 text-[14px]">
          <h2 className="font-semibold">운영 기준</h2>
          <label className="mt-3 block">
            상태 신선도 (분)
            <input type="number" className="mt-1 h-10 w-28 border border-line px-2" value={freshness} onChange={(event) => setFreshness(Number(event.target.value))} />
          </label>
          <label className="mt-3 flex gap-2"><input type="checkbox" checked={live} onChange={(event) => setLive(event.target.checked)} />낮 시간에는 현재 시각으로 운영시간을 판단</label>
          <label className="mt-2 flex gap-2"><input type="checkbox" checked={approval} onChange={(event) => setApproval(event.target.checked)} />시설 정보 수정은 기관 관리자만</label>
          <button type="button" className="mt-4 h-10 bg-ink px-4 font-semibold text-white" onClick={() => void savePolicy()}>기준 저장</button>
          <button type="button" className="ml-2 h-10 border border-line px-4" onClick={() => void reset()}>시연 데이터 복원</button>
          {message ? <p className="mt-3">{message}</p> : null}
        </section>
        <section className="border border-line bg-white p-4 text-[14px]">
          <h2 className="font-semibold">데이터 출처</h2>
          <ul className="mt-3 space-y-2">
            {data.sources.map((source) => (
              <li key={source.name}><span className="font-medium">{source.name}</span> · {source.detail}</li>
            ))}
          </ul>
          <h2 className="mt-5 font-semibold">계정</h2>
          <ul className="mt-2">
            {data.users.map((user) => (
              <li key={user.id}>{user.name} · {user.role}{user.shelterId ? ` · ${user.shelterId}` : ""}</li>
            ))}
          </ul>
        </section>
      </div>
      <section className="mt-4 border border-line bg-white">
        <h2 className="px-4 py-3 text-[14px] font-semibold">감사 로그</h2>
        <ul className="divide-y divide-line text-[14px]">
          {data.logs.map((log) => (
            <li key={log.id} className="px-4 py-2">{seoulStamp(log.createdAt)} · {log.summary}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
