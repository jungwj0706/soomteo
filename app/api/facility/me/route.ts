import { findUser, sessionUserId } from "@/lib/auth";
import { facilityDashboard } from "@/lib/facility-update";
import { datasetMeta } from "@/lib/present";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!user || user.role !== "facility_manager") {
    return Response.json({ error: "시설 관리자 계정으로 전환해 주세요." }, { status: 401 });
  }
  const now = new Date();
  const dashboard = facilityDashboard(state, user, now);
  if (!dashboard) return Response.json({ error: "담당 시설이 없습니다." }, { status: 404 });
  return Response.json({ meta: datasetMeta(state, now), ...dashboard });
}
