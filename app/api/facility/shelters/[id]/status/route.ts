import { findUser, sessionUserId } from "@/lib/auth";
import { updateFacilityStatus, type StatusInput } from "@/lib/facility-update";
import { readState, updateState } from "@/lib/store";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const input = (await request.json()) as StatusInput;
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!user) return Response.json({ error: "시설 관리자 계정으로 전환해 주세요." }, { status: 401 });
  const result = await updateState((draft) => {
    const actor = draft.users.find((item) => item.id === user.id);
    if (!actor) return null;
    return updateFacilityStatus(draft, actor, id, input, new Date());
  });
  if (!result) return Response.json({ error: "저장하지 못했습니다." }, { status: 500 });
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ ok: true, duplicate: result.duplicate });
}
