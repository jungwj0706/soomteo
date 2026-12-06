"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SchematicMap } from "@/components/schematic-map";
import { StatusMark } from "@/components/status-mark";
import type { PublicShelter } from "@/lib/present";
import type { StatusKind } from "@/lib/types";

type Payload = {
  meta: {
    areaName: string;
    referenceLabel: string;
    scenario: boolean;
    walkNote: string;
    originLabel: string;
  };
  regions: { id: string; name: string }[];
  shelters: PublicShelter[];
};

const filters = [
  ["availableOnly", "이용 가능"],
  ["cooling", "냉방 운영"],
  ["stepFree", "계단 없는 진입"],
  ["walk", "도보 10분"],
] as const;

export function Finder({ initialShelterId }: { initialShelterId?: string }) {
  const [region, setRegion] = useState("all");
  const [query, setQuery] = useState("");
  const [flags, setFlags] = useState({ availableOnly: true, cooling: false, stepFree: false, walk: false });
  const [view, setView] = useState<"split" | "map" | "list">("split");
  const [payload, setPayload] = useState<Payload | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialShelterId ?? null);
  const [error, setError] = useState("");

  const search = useMemo(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (region !== "all") params.set("region", region);
    if (flags.availableOnly) params.set("availableOnly", "1");
    if (flags.cooling) params.set("cooling", "1");
    if (flags.stepFree) params.set("stepFree", "1");
    if (flags.walk && region !== "all") params.set("walk", "1");
    params.set("maxWalk", "10");
    return params.toString();
  }, [flags, query, region]);

  useEffect(() => {
    let stop = false;
    async function load() {
      const response = await fetch(`/api/shelters?${search}`, { cache: "no-store" });
      const json = (await response.json()) as Payload;
      if (stop) return;
      if (!response.ok) {
        setError("시설 목록을 불러오지 못했습니다.");
        return;
      }
      setPayload(json);
      setError("");
    }
    void load();
    const timer = setInterval(() => void load(), 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [search]);

  const shelters = payload?.shelters ?? [];
  const selected = shelters.find((shelter) => shelter.id === selectedId) ?? null;

  function toggle(key: (typeof filters)[number][0]) {
    if (key === "walk" && region === "all") {
      setRegion("r-jung");
      setFlags((prev) => ({ ...prev, walk: true }));
      return;
    }
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">지금 이용할 수 있는 쉼터</h1>
          <p className="mt-1 text-[14px] text-muted">
            {payload ? `${payload.meta.areaName} · ${payload.meta.referenceLabel}` : "불러오는 중"}
            {payload?.meta.scenario ? " · 현재 시각이 운영시간 밖이라 오후 2시 기준으로 봅니다" : ""}
          </p>
        </div>
        <div className="flex rounded-md border border-line bg-white p-0.5 text-[13px]">
          {(
            [
              ["split", "지도+목록"],
              ["map", "지도"],
              ["list", "목록"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              className={`rounded px-3 py-1.5 ${view === key ? "bg-ink text-white" : "text-ink-soft"}`}
              onClick={() => setView(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="시설명, 주소, 동네"
          className="h-11 w-full rounded-md border border-line bg-white px-3 sm:w-64"
        />
        <select
          value={region}
          onChange={(event) => setRegion(event.target.value)}
          className="h-11 rounded-md border border-line bg-white px-3"
          aria-label="동네"
        >
          <option value="all">동네 전체</option>
          {(payload?.regions ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        {filters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={flags[key]}
            onClick={() => toggle(key)}
            className={`h-11 rounded-md border px-3 ${flags[key] ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[13px] text-muted">
        {payload?.meta.walkNote} 선택한 동네는 이 화면에만 쓰이며 서버에 저장하지 않습니다.
      </p>

      {error ? <p className="mt-4 text-danger">{error}</p> : null}

      <div className={`mt-4 grid gap-4 ${view === "split" ? "lg:grid-cols-[1.25fr_0.9fr]" : ""}`}>
        {view !== "list" ? (
          <SchematicMap
            pins={shelters.flatMap((shelter) =>
              shelter.point
                ? [{ id: shelter.id, name: shelter.name, x: shelter.point.x, y: shelter.point.y, kind: shelter.status as StatusKind }]
                : [],
            )}
            selectedId={selectedId}
            onSelectPin={setSelectedId}
          />
        ) : null}
        {view !== "map" ? (
          <div className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="border-b border-line px-4 py-2 text-[13px] text-muted">
              {shelters.length}곳 · {payload?.meta.originLabel}
            </div>
            <ul className="max-h-[640px] divide-y divide-line overflow-auto">
              {!payload ? (
                <li className="px-4 py-8 text-[15px] text-muted">시설 목록을 불러오는 중입니다.</li>
              ) : shelters.length === 0 ? (
                <li className="px-4 py-8 text-[15px] text-ink-soft">
                  조건에 맞는 시설이 없습니다. 동네를 바꾸거나 이용 가능 필터를 해제해 보세요. 공식 쉼터 안내는 지자체 안내를 따릅니다.
                </li>
              ) : (
                shelters.map((shelter) => (
                  <li key={shelter.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(shelter.id)}
                      className={`block w-full px-4 py-3 text-left ${selectedId === shelter.id ? "bg-[#f3f7f6]" : "hover:bg-[#f7f8f8]"}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[16px] font-semibold">{shelter.name}</div>
                          <div className="text-[13px] text-muted">
                            {shelter.regionName} · {shelter.facilityType}
                          </div>
                        </div>
                        <StatusMark kind={shelter.status} />
                      </div>
                      <div className="mt-1 text-[14px] text-ink-soft">
                        {shelter.verifiedText} · {shelter.coolingLabel} · {shelter.accessibilityLabel}
                        {shelter.walkMinutes !== null ? ` · ${shelter.walkLabel}` : ""}
                      </div>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : null}
      </div>

      {selected ? (
        <article className="mt-4 rounded-xl border border-line bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-semibold">{selected.name}</h2>
              <p className="text-[14px] text-muted">
                {selected.facilityType} · {selected.regionName}
              </p>
            </div>
            <StatusMark kind={selected.status} />
          </div>
          <dl className="mt-4 grid gap-3 text-[15px] sm:grid-cols-2">
            <Item label="확인" value={`${selected.verifiedText} · ${selected.sourceText}`} />
            <Item label="냉방 / 공간" value={`${selected.coolingLabel} · ${selected.capacityLabel}`} />
            <Item label="운영시간" value={`${selected.hoursLabel}${selected.openNow ? "" : " · 지금 기준 운영시간 아님"}`} />
            <Item label="종료 예정" value={selected.closePlanned ?? "없음"} />
            <Item label="출입" value={`${selected.accessibilityLabel}. ${selected.accessibilityNote}`} />
            <Item label="이용 조건" value={`${selected.accessPolicyLabel}. ${selected.accessNote}`} />
            <Item label="주소" value={selected.address} />
            <Item label="전화" value={selected.phone ?? "공개된 번호 없음"} />
            <Item label="걸어서" value={selected.walkLabel} />
            <Item label="정보 출처" value={`${selected.registryLabel} / ${selected.sourceText}`} />
          </dl>
          {selected.publicNote ? <p className="mt-3 text-[14px] text-ink-soft">안내: {selected.publicNote}</p> : null}
          {selected.pauseLabel ? <p className="mt-1 text-[14px] text-danger">중단 사유: {selected.pauseLabel}</p> : null}
          {!selected.point ? <p className="mt-2 text-[14px] text-warn">좌표가 없어 경로 계산 불가입니다.</p> : null}
          <div className="mt-4 flex flex-wrap gap-3 text-[14px]">
            <a
              className="inline-flex h-11 items-center rounded-md bg-accent px-4 font-semibold text-white"
              href={`https://map.kakao.com/link/search/${encodeURIComponent(selected.address)}`}
              target="_blank"
              rel="noreferrer"
            >
              외부 지도에서 주소 검색
            </a>
            <Link href={`/find/${selected.id}`} className="inline-flex h-11 items-center text-ink-soft">
              상세 화면
            </Link>
          </div>
        </article>
      ) : null}

      <p className="mt-6 text-[13px] leading-relaxed text-muted">
        상태는 시설 운영자가 갱신한 정보이며, 방문 전 마지막 확인 시각을 확인하세요. 숨터는 긴급 구조·의료 서비스를 대체하지 않습니다.
      </p>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
