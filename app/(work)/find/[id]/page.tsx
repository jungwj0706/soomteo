"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { StatusMark } from "@/components/status-mark";
import type { PublicShelter } from "@/lib/present";

export default function ShelterPage() {
  const params = useParams<{ id: string }>();
  const [shelter, setShelter] = useState<PublicShelter | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let stop = false;
    async function load() {
      const response = await fetch(`/api/shelters/${params.id}`, { cache: "no-store" });
      if (!response.ok) {
        if (!stop) setMissing(true);
        return;
      }
      const json = (await response.json()) as { shelter: PublicShelter };
      if (!stop) setShelter(json.shelter);
    }
    void load();
    const timer = setInterval(() => void load(), 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [params.id]);

  if (missing) {
    return (
      <main className="mx-auto max-w-[720px] px-5 py-10">
        <p>시설을 찾지 못했습니다.</p>
        <Link href="/find" className="mt-3 inline-block text-accent">
          목록으로
        </Link>
      </main>
    );
  }

  if (!shelter) return <main className="px-5 py-10 text-muted">불러오는 중</main>;

  return (
    <main className="mx-auto max-w-[720px] px-5 py-8">
      <Link href="/find" className="text-[14px] text-muted">
        목록
      </Link>
      <div className="mt-3 flex items-start justify-between gap-3">
        <h1 className="text-[30px] font-semibold tracking-tight">{shelter.name}</h1>
        <StatusMark kind={shelter.status} />
      </div>
      <p className="mt-1 text-muted">
        {shelter.facilityType} · {shelter.regionName} · {shelter.verifiedText}
      </p>
      <dl className="mt-6 divide-y divide-line border-y border-line text-[16px]">
        {(
          [
            ["냉방", shelter.coolingLabel],
            ["공간", shelter.capacityLabel],
            ["운영", `${shelter.operationLabel} · ${shelter.hoursLabel}`],
            ["출입", `${shelter.accessibilityLabel}. ${shelter.accessibilityNote}`],
            ["이용 조건", `${shelter.accessPolicyLabel}. ${shelter.accessNote}`],
            ["주소", shelter.address],
            ["전화", shelter.phone ?? "공개된 번호 없음"],
            ["걸어서", shelter.walkLabel],
            ["출처", `${shelter.registryLabel} / ${shelter.sourceText}`],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="grid grid-cols-[96px_1fr] gap-3 py-3">
            <dt className="text-muted">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {shelter.publicNote ? <p className="mt-4 text-ink-soft">{shelter.publicNote}</p> : null}
      {!shelter.point ? <p className="mt-3 text-warn">좌표가 확인되지 않아 경로 계산 불가입니다.</p> : null}
      <a
        className="mt-6 inline-flex h-12 items-center rounded-md bg-accent px-4 font-semibold text-white"
        href={`https://map.kakao.com/link/search/${encodeURIComponent(shelter.address)}`}
        target="_blank"
        rel="noreferrer"
      >
        외부 지도에서 주소 검색
      </a>
      <p className="mt-6 text-[13px] leading-relaxed text-muted">
        숨터의 운영 상태는 시설 관리자 또는 확인 담당자가 갱신한 정보입니다. 방문 전 마지막 확인 시각과 이용 조건을 확인해 주세요.
      </p>
    </main>
  );
}
