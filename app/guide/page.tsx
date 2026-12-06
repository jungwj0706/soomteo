import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export default function GuidePage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-[760px] items-center px-5">
          <Wordmark />
        </div>
      </header>
      <main className="mx-auto max-w-[760px] px-5 py-10">
        <h1 className="text-[28px] font-semibold tracking-tight">이용 안내</h1>
        <div className="mt-6 space-y-4 text-[16px] leading-relaxed text-ink-soft">
          <p>
            숨터의 운영 상태는 시설 관리자 또는 확인 담당자가 갱신한 정보입니다. 방문 전 마지막 확인
            시각과 시설의 이용 조건을 확인해 주세요. 숨터는 긴급 구조·의료 서비스를 대체하지 않습니다.
            긴급한 상황에서는 관계기관의 공식 안내를 따르세요.
          </p>
          <p>
            이 배포본의 시설, 인구 가중치, 보행시간, 지원 단가는 모두 시연용 가상 데이터입니다. 예시
            생활권 해온시의 수치를 실제 지역의 성과로 읽지 않습니다.
          </p>
          <p>
            보행시간은 격자 거리로 계산한 근사값입니다. 실제 보행 네트워크가 연결되기 전에는 경로 안내를
            확정값으로 표시하지 않습니다.
          </p>
        </div>
        <Link href="/find" className="mt-8 inline-block text-[15px] font-medium text-accent">
          쉼터 찾기로 이동
        </Link>
      </main>
    </div>
  );
}
