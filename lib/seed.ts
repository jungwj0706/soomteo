import { markDuplicateUsage } from "./compensation";
import type {
  AppState,
  CandidateSite,
  OpeningHours,
  PauseReason,
  PopulationCell,
  Shelter,
  ShelterStatus,
  StatusEvent,
  UsageEvent,
} from "./types";

export const SEED_VERSION = "2026-12-06.4";

const ORG = "org-haeon";
const DAY: OpeningHours = { start: "08:00", end: "20:00", closedDays: [] };
const MORNING: OpeningHours = { start: "09:00", end: "12:00", closedDays: [] };
const SHORT: OpeningHours = { start: "10:00", end: "12:00", closedDays: [] };

const VULN: number[][] = [
  [28, 36, 42, 30],
  [34, 48, 55, 40],
  [40, 52, 46, 38],
  [36, 44, 50, 33],
  [70, 96, 110, 84],
  [88, 120, 130, 102],
];

const BAND = ["남측", "중남", "중북", "북측"];

function ago(now: Date, minutes: number): string {
  return new Date(now.getTime() - minutes * 60000).toISOString();
}

function regionId(x: number): string {
  if (x <= 1) return "r-seo";
  if (x <= 3) return "r-jung";
  return "r-hae";
}

function regionName(id: string): string {
  if (id === "r-seo") return "서림동";
  if (id === "r-jung") return "중앙동";
  return "해안동";
}

type ShelterDraft = {
  id: string;
  name: string;
  facilityType: string;
  x: number | null;
  y: number | null;
  source: "public_registry" | "partner_facility";
  hours?: OpeningHours;
  access: Shelter["accessibility"]["kind"];
  accessNote: string;
  policy?: Shelter["accessPolicy"];
  managerUserId?: string;
  internalNote?: string;
  phone?: string | null;
  verifiedMin: number;
  operation?: ShelterStatus["operation"];
  cooling?: ShelterStatus["cooling"];
  capacity?: ShelterStatus["capacity"];
  sourceCheck?: ShelterStatus["source"];
  pauseReason?: PauseReason;
  note?: string;
};

const SHELTERS: ShelterDraft[] = [
  { id: "s-west-welfare", name: "서림복지관", facilityType: "복지관", x: 0.5, y: 1.5, source: "public_registry", access: "step_free", accessNote: "정문 평지", verifiedMin: 12, phone: "061-900-1001" },
  { id: "s-west-church", name: "서림교회쉼터", facilityType: "종교시설", x: 0.5, y: 3.5, source: "partner_facility", access: "ramp", accessNote: "측면 경사로", verifiedMin: 20, phone: "061-900-1002" },
  { id: "s-west-lib", name: "서림작은도서관", facilityType: "도서관", x: 1.5, y: 2.5, source: "public_registry", access: "stairs", accessNote: "2층, 엘리베이터 없음", verifiedMin: 18, phone: "061-900-1003" },
  { id: "s-post", name: "서림우체국", facilityType: "우체국", x: 1.5, y: 0.5, source: "public_registry", access: "step_free", accessNote: "자동문", verifiedMin: 25, phone: "061-900-1004" },
  { id: "s-center", name: "중앙주민센터", facilityType: "주민센터", x: 2.5, y: 1.5, source: "public_registry", access: "step_free", accessNote: "1층 민원홀", verifiedMin: 8, phone: "061-900-1101" },
  { id: "s-pharmacy", name: "늘푸른약국", facilityType: "약국", x: 2.5, y: 2.5, source: "partner_facility", access: "step_free", accessNote: "출입문 단차 없음", managerUserId: "u-kim", internalNote: "의자 4석. 주민 화면 비공개 메모.", verifiedMin: 6, phone: "061-900-1102" },
  { id: "s-library", name: "한빛도서관", facilityType: "도서관", x: 2.5, y: 3.5, source: "public_registry", access: "ramp", accessNote: "북측 경사로", verifiedMin: 30, phone: "061-900-1103" },
  { id: "s-senior-c", name: "중앙노인복지관", facilityType: "복지관", x: 3.5, y: 1.5, source: "public_registry", access: "step_free", accessNote: "정문 평지", verifiedMin: 40, phone: "061-900-1104" },
  { id: "s-bank", name: "한길은행 중앙지점", facilityType: "은행", x: 3.5, y: 3.5, source: "partner_facility", access: "step_free", accessNote: "영업장 안쪽", verifiedMin: 15, operation: "paused", cooling: "off", pauseReason: "cooling", note: "냉방 점검", phone: "061-900-1105" },
  { id: "s-mart", name: "서림마트", facilityType: "마트", x: 0.5, y: 0.5, source: "partner_facility", access: "ramp", accessNote: "카트 출입구", verifiedMin: 22, capacity: "limited", note: "계산대 옆 2석", phone: "061-900-1005" },
  { id: "s-path", name: "서문경로당", facilityType: "경로당", x: 1.5, y: 1.5, source: "public_registry", access: "ramp", accessNote: "경사로 있음", verifiedMin: 28, capacity: "limited", phone: "061-900-1006" },
  { id: "s-factory", name: "공단휴게소", facilityType: "기타", x: 0.5, y: 2.5, source: "partner_facility", access: "unverified", accessNote: "출입 확인 전", verifiedMin: 150, phone: "061-900-1007" },
  { id: "s-conven", name: "시장편의점", facilityType: "편의점", x: 4.5, y: 2.5, source: "partner_facility", access: "step_free", accessNote: "무인계산대 옆", verifiedMin: 180, phone: "061-900-1106" },
  { id: "s-clinic", name: "해안보건지소", facilityType: "보건지소", x: 4.5, y: 1.5, source: "public_registry", hours: MORNING, access: "step_free", accessNote: "1층", verifiedMin: 20, phone: "061-900-1201" },
  { id: "s-coast", name: "해안경로당", facilityType: "경로당", x: 5.5, y: 3.5, source: "partner_facility", access: "step_free", accessNote: "마당에서 바로 진입", managerUserId: "u-park", internalNote: "점심 이후 자리 부족할 수 있음.", verifiedMin: 10, phone: "061-900-1202" },
  { id: "s-police", name: "해안파출소 쉼터", facilityType: "공공시설", x: 4.5, y: 0.5, source: "public_registry", access: "stairs", accessNote: "입구 계단 3칸", verifiedMin: 50, operation: "closed", note: "당일 운영 종료", phone: "061-900-1203" },
  { id: "s-cafe", name: "바닷가카페", facilityType: "카페", x: 5.5, y: 2.5, source: "partner_facility", access: "stairs", accessNote: "좌석이 2층", verifiedMin: 40, operation: "paused", pauseReason: "crowded", note: "좌석 만석", phone: "061-900-1204" },
  { id: "s-port", name: "포구쉼터", facilityType: "기타", x: 5.5, y: 1.5, source: "partner_facility", access: "ramp", accessNote: "임시 경사로", verifiedMin: 240, phone: "061-900-1205" },
  { id: "s-unknown", name: "좌표미확인경로당", facilityType: "경로당", x: null, y: null, source: "public_registry", access: "unverified", accessNote: "현장 위치 미확인", verifiedMin: 16, phone: null },
  { id: "s-culture", name: "중앙문화센터", facilityType: "문화시설", x: 3.5, y: 2.5, source: "public_registry", access: "step_free", accessNote: "지하 아닌 1층 로비", verifiedMin: 45, phone: "061-900-1107" },
];

const CANDIDATES: CandidateSite[] = [
  site("k-hae-drug", "해안온누리약국", "약국", 5.5, 2.5, 180, "step_free", "b-drug", "중북 해안, 이용 불가 카페와 같은 격자"),
  site("k-mid-mart", "중해안마트", "마트", 5.5, 1.5, 155, "ramp", "b-midmart", "확인이 오래된 포구쉼터 격자"),
  site("k-jung-bakery", "해안베이커리", "음식점", 4.5, 2.5, 135, "step_free", "b-bakery", "시장편의점 격자, 상태 만료"),
  site("k-expensive", "해안리조트로비", "숙박", 4.5, 1.5, 480, "step_free", "b-resort", "오전만 여는 보건지소 격자"),
  site("k-port-mart", "포구마트", "마트", 5.5, 0.5, 160, "ramp", "b-mart", "남측 포구"),
  site("k-port-mart-2", "포구마트 휴게공간", "마트", 5.5, 0.5, 90, "ramp", "b-mart", "같은 건물"),
  site("k-south-cafe", "갯벌카페", "카페", 4.5, 0.5, 140, "step_free", "b-cafe", "파출소 쉼터는 운영 종료"),
  site("k-mid-bank", "해안새마을금고", "은행", 4.5, 3.5, 210, "step_free", "b-bank", "북측 해안"),
  site("k-hae-hall", "해안마을회관", "마을회관", 3.5, 0.5, 170, "step_free", "b-hall", "중앙동 남단"),
  site("k-west-gap", "서림남단세탁소", "세탁소", 2.5, 0.5, 95, "ramp", "b-laundry", "중앙동 남측"),
  site("k-west-shop", "서림북단슈퍼", "슈퍼", 1.5, 3.5, 100, "step_free", "b-west", "서림동 북측"),
  site("k-jung-edge", "중앙북문문구", "문구", 3.5, 3.5, 125, "step_free", "b-stat", "냉방 중단 은행 격자"),
  site("k-north-shop", "북포슈퍼", "슈퍼", 5.5, 3.5, 130, "step_free", "b-shop", "해안경로당과 같은 격자"),
  site("k-center-dup", "중앙중복점포", "판매점", 2.5, 1.5, 120, "step_free", "b-dup", "주민센터와 같은 격자"),
  site("k-mid-book", "해안문고", "문고", 0.5, 2.5, 150, "stairs", "b-book", "계단"),
  site("k-short", "오전만여는상점", "판매점", 3.5, 3.4, 110, "step_free", "b-short", "하루 2시간", SHORT),
  site("k-unverified", "출입미확인의원", "의원", 1.5, 1.5, 190, "unverified", "b-clinic2", "접근 미확인"),
  site("k-seo-cafe", "서림카페", "카페", 0.5, 0.5, 115, "stairs", "b-seo-cafe", "계단"),
];

function site(
  id: string,
  name: string,
  facilityType: string,
  x: number,
  y: number,
  cost: number,
  accessibility: CandidateSite["accessibility"],
  buildingGroup: string,
  note: string,
  hours: OpeningHours = DAY,
): CandidateSite {
  return {
    id,
    name,
    facilityType,
    regionId: regionId(Math.floor(x)),
    point: { x, y },
    estimatedCost: cost,
    openingHours: hours,
    accessibility,
    buildingGroup,
    reviewStatus: "candidate",
    note,
  };
}

function buildCells(): PopulationCell[] {
  const cells: PopulationCell[] = [];
  for (let x = 0; x < 6; x += 1) {
    for (let y = 0; y < 4; y += 1) {
      const vulnerablePop = VULN[x][y];
      const id = regionId(x);
      cells.push({
        id: `c-${x}-${y}`,
        regionId: id,
        x: x + 0.5,
        y: y + 0.5,
        name: `${regionName(id)} ${BAND[y]}`,
        totalPop: vulnerablePop * 4 + 30,
        vulnerablePop,
        year: 2026,
        source: "시연용 가중치. 고령인구를 가정한 가상 집계. 실제 통계 아님.",
      });
    }
  }
  return cells;
}

function buildShelters(now: Date): { shelters: Shelter[]; statuses: ShelterStatus[]; events: StatusEvent[] } {
  const shelters: Shelter[] = [];
  const statuses: ShelterStatus[] = [];
  const events: StatusEvent[] = [];

  SHELTERS.forEach((draft, index) => {
    const x = draft.x;
    const rid = x === null ? "r-hae" : regionId(Math.min(5, Math.floor(x)));
    const verifiedAt = ago(now, draft.verifiedMin);
    const shelter: Shelter = {
      id: draft.id,
      organizationId: ORG,
      regionId: rid,
      name: draft.name,
      facilityType: draft.facilityType,
      address: `전라남도 해온시 ${regionName(rid)} 시연로 ${10 + index}`,
      phone: draft.phone ?? null,
      point: x === null || draft.y === null ? null : { x, y: draft.y },
      openingHours: draft.hours ?? DAY,
      sourceType: draft.source,
      sourceLabel: draft.source === "public_registry" ? "공공 시설정보(시연)" : "참여시설 등록(시연)",
      accessPolicy: draft.policy ?? "public",
      accessNote: draft.accessNote,
      managerUserId: draft.managerUserId ?? null,
      internalNote: draft.internalNote ?? null,
      accessibility: {
        kind: draft.access,
        notes: draft.accessNote,
        verifiedAt: draft.access === "unverified" ? null : ago(now, 60 * 24 * 12),
      },
    };
    const status: ShelterStatus = {
      shelterId: draft.id,
      operation: draft.operation ?? "open",
      cooling: draft.cooling ?? "on",
      capacity: draft.capacity ?? "ample",
      closePlanned: (draft.hours ?? DAY).end,
      note: draft.note ?? "",
      pauseReason: draft.pauseReason ?? null,
      updatedBy: draft.managerUserId ?? "u-lee",
      updatedAt: verifiedAt,
      lastVerifiedAt: verifiedAt,
      source: draft.sourceCheck ?? (draft.managerUserId ? "facility_self_report" : "municipal_check"),
    };
    shelters.push(shelter);
    statuses.push(status);
    events.push({
      id: `ev-seed-${draft.id}`,
      shelterId: draft.id,
      before: null,
      after: status,
      actorId: status.updatedBy,
      actorRole: draft.managerUserId ? "facility_manager" : "municipal_operator",
      createdAt: verifiedAt,
      reason: "초기 상태 등록",
    });
    const earlier = ago(now, draft.verifiedMin + 180);
    events.push({
      id: `ev-seed-prev-${draft.id}`,
      shelterId: draft.id,
      before: { ...status, updatedAt: earlier, lastVerifiedAt: earlier, note: "" },
      after: status,
      actorId: status.updatedBy,
      actorRole: draft.managerUserId ? "facility_manager" : "municipal_operator",
      createdAt: earlier,
      reason: index % 7 === 0 ? "현장 확인 정정" : "정기 확인",
    });
  });

  return { shelters, statuses, events };
}

function buildUsage(now: Date, ruleWindow: number): UsageEvent[] {
  const rows: { shelterId: string; token: string; minutesAgo: number }[] = [
    { shelterId: "s-pharmacy", token: "t-a", minutesAgo: 30 },
    { shelterId: "s-pharmacy", token: "t-a", minutesAgo: 20 },
    { shelterId: "s-pharmacy", token: "t-b", minutesAgo: 80 },
    { shelterId: "s-pharmacy", token: "t-c", minutesAgo: 200 },
    { shelterId: "s-coast", token: "t-d", minutesAgo: 40 },
    { shelterId: "s-coast", token: "t-d", minutesAgo: 35 },
    { shelterId: "s-coast", token: "t-e", minutesAgo: 300 },
    { shelterId: "s-mart", token: "t-f", minutesAgo: 50 },
    { shelterId: "s-west-church", token: "t-g", minutesAgo: 70 },
    { shelterId: "s-west-church", token: "t-h", minutesAgo: 90 },
    { shelterId: "s-conven", token: "t-i", minutesAgo: 400 },
    { shelterId: "s-cafe", token: "t-j", minutesAgo: 120 },
    { shelterId: "s-port", token: "t-k", minutesAgo: 260 },
    { shelterId: "s-bank", token: "t-l", minutesAgo: 500 },
  ];
  const drafted = rows.map((row, index) => ({
    id: `use-${index + 1}`,
    shelterId: row.shelterId,
    anonymousToken: row.token,
    eventType: "qr_checkin" as const,
    occurredAt: ago(now, row.minutesAgo),
    validationStatus: "valid" as const,
  }));
  const flags = markDuplicateUsage(drafted, ruleWindow);
  return drafted.map((event, index) => ({ ...event, validationStatus: flags[index] }));
}

export function createSeed(now = new Date()): AppState {
  const { shelters, statuses, events } = buildShelters(now);
  const heatStart = ago(now, 60 * 24 * 20);
  const heatEnd = ago(now, 60 * 24 * 18);

  return {
    seededAt: now.toISOString(),
    organizations: [
      { id: ORG, name: "해온시", type: "municipality", regionId: "r-city" },
      { id: "org-platform", name: "숨터", type: "platform", regionId: "r-city" },
    ],
    users: [
      { id: "u-kim", name: "김서연", role: "facility_manager", organizationId: ORG, shelterId: "s-pharmacy", status: "active" },
      { id: "u-park", name: "박도윤", role: "facility_manager", organizationId: ORG, shelterId: "s-coast", status: "active" },
      { id: "u-lee", name: "이지원", role: "municipal_operator", organizationId: ORG, shelterId: null, status: "active" },
      { id: "u-choi", name: "최민재", role: "org_admin", organizationId: ORG, shelterId: null, status: "active" },
      { id: "u-yun", name: "윤하린", role: "platform_admin", organizationId: "org-platform", shelterId: null, status: "active" },
    ],
    regions: [
      { id: "r-city", parentId: null, code: "haeon", name: "해온시" },
      { id: "r-seo", parentId: "r-city", code: "seo", name: "서림동" },
      { id: "r-jung", parentId: "r-city", code: "jung", name: "중앙동" },
      { id: "r-hae", parentId: "r-city", code: "hae", name: "해안동" },
    ],
    cells: buildCells(),
    shelters,
    statuses,
    statusEvents: events,
    candidates: CANDIDATES,
    usageEvents: buildUsage(now, 30),
    supportRules: [
      {
        id: "rule-demo-1",
        organizationId: ORG,
        version: "demo-2026.1",
        effectiveFrom: "2026-05-01",
        effectiveTo: null,
        unitPriceKrw: 1200,
        duplicateWindowMinutes: 30,
        basePoints: 10,
        pointsPerVerifiedHour: 2,
        pointsPerVisit: 1,
        accessibilityBonus: 15,
        heatwaveBonus: 20,
        verificationFailPenalty: 25,
        parametersNote: "예시 단가와 가중치. 확정 지급액이 아니며 협약 전 값이다.",
      },
    ],
    supportEstimates: [],
    weatherEvents: [
      {
        id: "wx-past",
        source: "시연용 기상 이벤트",
        eventType: "heatwave_demo",
        regionId: "r-city",
        startedAt: heatStart,
        endedAt: heatEnd,
        rawReference: "공식 특보 연동 아님",
        note: "과거 시연 구간. 폭염 모드 점수 계산에만 사용.",
      },
    ],
    auditLogs: [
      {
        id: "audit-seed",
        actorId: "u-yun",
        action: "seed",
        entityType: "dataset",
        entityId: "demo-haeon",
        createdAt: now.toISOString(),
        summary: "시연용 가상 데이터 적재",
      },
    ],
    heatwave: { active: false, startedAt: null, endedAt: null, activatedBy: null, checks: [] },
    analysisRuns: [],
    optimizationReviews: [],
    policy: {
      freshnessMinutes: 60,
      preferLiveClock: true,
      dataOrigin: "demo",
      areaName: "해온시",
      minutesPerCell: 12,
      walkProvider: "approximate_grid",
      seedVersion: SEED_VERSION,
      profileEditsRequireApproval: false,
    },
  };
}
