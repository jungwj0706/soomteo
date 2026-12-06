import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { coverageSnapshot } from "@/lib/present";
import { readState } from "@/lib/store";
import { deriveStatus } from "@/lib/status";
import { isOpenAt, referenceClock } from "@/lib/time";

export const dynamic = "force-dynamic";

const entries = [
  {
    href: "/find",
    title: "쉼터 찾기",
    who: "주민",
    text: "지금 이용 가능한 곳, 마지막 확인 시각, 들어가는 방법을 봅니다. 회원가입은 필요 없습니다.",
  },
  {
    href: "/facility",
    title: "시설 운영",
    who: "참여시설",
    text: "운영·냉방·공간 여유를 한 화면에서 갱신하고, 운영 기록과 산정 미리보기를 확인합니다.",
  },
  {
    href: "/console",
    title: "지자체 현황",
    who: "운영 담당",
    text: "이용 가능 현황, 취약인구 접근 공백, 후보시설 비교, 정산 근거를 한 흐름에서 봅니다.",
  },
];

const questions = [
  ["지금 이용할 수 있는가", "등록 주소가 아니라 운영·냉방·공간 상태와 확인 시각을 같이 봅니다."],
  ["걸어갈 수 있는가", "취약인구 가중치와 근사 보행시간으로 10분·15분 접근 비율을 계산합니다."],
  ["어디에 더 필요한가", "이미 닿는 인구는 빼고, 새로 닿는 인구가 큰 후보를 추천합니다."],
  ["운영을 어떻게 기록하는가", "확정 지급이 아닌, 규칙 버전이 붙은 산정 미리보기만 만듭니다."],
];

export default async function HomePage() {
  const state = await readState();
  const now = new Date();
  const clock = referenceClock(now, state.policy);
  const at = clock.at;
  const available = state.shelters.filter((shelter) => {
    const status = state.statuses.find((item) => item.shelterId === shelter.id);
    if (!status) return false;
    return deriveStatus(status, at, state.policy.freshnessMinutes) === "available" && isOpenAt(shelter.openingHours, at);
  }).length;
  const needsCheck = state.statuses.filter(
    (status) => deriveStatus(status, at, state.policy.freshnessMinutes) === "needs_check",
  ).length;
  const coverage = Math.round(coverageSnapshot(state, now, 10).ratio * 1000) / 10;

  return (
    <div className="min-h-screen">
      <div className="border-b border-[#eadfc4] bg-[#fbf6ea] text-[13px] text-[#6d5a32]">
        <p className="mx-auto max-w-[1080px] px-5 py-2">
          시연용 가상 데이터 · 예시 생활권 해온시 · 실제 행정 통계와 협약 기관이 아닙니다.
        </p>
      </div>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-[1080px] items-center justify-between px-5">
          <Wordmark />
          <nav className="flex items-center gap-5 text-[14px]">
            <Link href="/find" className="text-ink-soft hover:text-ink">
              쉼터 찾기
            </Link>
            <Link href="/guide" className="text-ink-soft hover:text-ink">
              이용 안내
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1080px] px-5 pb-20 pt-12">
        <p className="text-[13px] text-muted">Neighborhood Climate Safety Network</p>
        <h1 className="mt-3 max-w-[16ch] text-[36px] font-semibold leading-[1.25] tracking-tight sm:text-[44px]">
          쉴 곳의 위치를 넘어, 쉴 수 있는 상태까지.
        </h1>
        <p className="mt-5 max-w-[62ch] text-[17px] leading-relaxed text-ink-soft">
          숨터는 무더위쉼터 지도를 새로 그리는 서비스가 아닙니다. 시설이 지금 열려 있는지 확인하고,
          취약인구가 걸어갈 수 있는 범위를 계산하고, 부족한 곳에 어떤 시설을 더하면 나은지 비교합니다.
        </p>
        <dl className="mt-6 flex flex-wrap gap-2 text-[13px]">
          {[
            ["이용 가능", `${available}곳`],
            ["확인 필요", `${needsCheck}곳`],
            ["10분 접근", `${coverage}%`],
          ].map(([label, value]) => (
            <div key={label} className="panel flex items-baseline gap-2 rounded-full px-3 py-1.5 shadow-none">
              <dt className="text-muted">{label}</dt>
              <dd className="num font-semibold">{value}</dd>
            </div>
          ))}
          <div className="self-center text-muted">{clock.label} · 시연용 가상 데이터</div>
        </dl>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {entries.map((item) => (
            <Link key={item.href} href={item.href} className="panel block p-5 hover:border-[#c5d5d2]">
              <span className="text-[12px] font-semibold text-accent">{item.who}</span>
              <span className="mt-2 block text-[18px] font-semibold">{item.title}</span>
              <span className="mt-2 block text-[14px] leading-relaxed text-ink-soft">{item.text}</span>
            </Link>
          ))}
        </div>
        <section className="panel mt-8 grid gap-6 p-5 sm:grid-cols-[180px_1fr] sm:p-6">
          <h2 className="text-[15px] font-semibold">이 시제품이 계산하는 것</h2>
          <dl className="divide-y divide-line">
            {questions.map(([title, text]) => (
              <div key={title} className="grid gap-1 py-4 sm:grid-cols-[200px_1fr] sm:gap-8">
                <dt className="font-medium">{title}</dt>
                <dd className="text-[15px] text-ink-soft">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <p className="mt-10 max-w-[70ch] text-[13px] leading-relaxed text-muted">
          운영 상태는 시설 관리자 또는 확인 담당자가 갱신한 정보입니다. 숨터는 긴급 구조·의료 서비스를
          대체하지 않으며, 시설 지정과 지원금 지급을 자동으로 결정하지 않습니다.
        </p>
      </main>
    </div>
  );
}
