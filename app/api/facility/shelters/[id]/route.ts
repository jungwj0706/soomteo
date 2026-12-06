import { findUser, sessionUserId } from "@/lib/auth";
import { updateFacilityProfile } from "@/lib/facility-update";
import { readState, updateState } from "@/lib/store";
import type { AccessPolicy, AccessibilityKind, OpeningHours } from "@/lib/types";

type Body = {
  openingHours: OpeningHours;
  accessibility: AccessibilityKind;
  accessNote: string;
  accessPolicy: AccessPolicy;
  phone: string | null;
  internalNote: string;
};

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const input = (await request.json()) as Body;
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!user) return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const result = await updateState((draft) => {
    const actor = draft.users.find((item) => item.id === user.id);
    if (!actor) return null;
    return updateFacilityProfile(draft, actor, id, input, new Date());
  });
  if (!result) return Response.json({ error: "저장하지 못했습니다." }, { status: 500 });
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ ok: true });
}
