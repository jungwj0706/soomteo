import { adminOrNull } from "@/lib/gate";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user } = await adminOrNull();
  if (!user) return Response.json({ error: "기관 관리자 계정으로 전환해 주세요." }, { status: 403 });
  const state = await readState();
  return Response.json({
    users: state.users.map((item) => ({
      id: item.id,
      name: item.name,
      role: item.role,
      shelterId: item.shelterId,
    })),
    policy: state.policy,
    logs: state.auditLogs.slice(0, 40),
    sources: [
      { name: "시설·인구·보행시간", detail: "시연용 가상 데이터. 공공 API 실연동 아님." },
      { name: "지원 규칙", detail: state.supportRules[0]?.version ?? "없음" },
    ],
  });
}
