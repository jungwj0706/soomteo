import { findUser, sessionUserId } from "@/lib/auth";
import { denied } from "@/lib/gate";
import { isOperator, verifyShelter } from "@/lib/municipal";
import { readState, updateState } from "@/lib/store";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOperator(user)) return denied();
  const result = await updateState((draft) => {
    const actor = draft.users.find((item) => item.id === user.id);
    if (!actor) return { ok: false as const, error: "계정이 없습니다.", status: 401 };
    return verifyShelter(draft, actor, id, new Date());
  });
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ ok: true });
}
