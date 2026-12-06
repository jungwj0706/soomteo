import { findUser, sessionUserId } from "@/lib/auth";
import { isOrgAdmin } from "@/lib/municipal";
import { readState, updateState } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    freshnessMinutes?: number;
    preferLiveClock?: boolean;
    profileEditsRequireApproval?: boolean;
  };
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOrgAdmin(user)) return Response.json({ error: "기관 관리자 계정으로 전환해 주세요." }, { status: 403 });
  await updateState((draft) => {
    const actor = draft.users.find((item) => item.id === user.id);
    if (!actor) return;
    if (typeof body.freshnessMinutes === "number") {
      draft.policy.freshnessMinutes = Math.min(240, Math.max(15, Math.round(body.freshnessMinutes)));
    }
    if (typeof body.preferLiveClock === "boolean") draft.policy.preferLiveClock = body.preferLiveClock;
    if (typeof body.profileEditsRequireApproval === "boolean") {
      draft.policy.profileEditsRequireApproval = body.profileEditsRequireApproval;
    }
    draft.auditLogs.unshift({
      id: `audit-policy-${Date.now()}`,
      actorId: actor.id,
      action: "policy_update",
      entityType: "policy",
      entityId: draft.policy.seedVersion,
      createdAt: new Date().toISOString(),
      summary: "운영 기준 수정",
    });
  });
  return Response.json({ ok: true });
}
