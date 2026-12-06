import { findUser, sessionUserId } from "@/lib/auth";
import { denied } from "@/lib/gate";
import { isOperator, saveOptimizationReview, type OptimizeInput } from "@/lib/municipal";
import { readState, updateState } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json()) as { selectedIds: string[]; comment: string; parameters: OptimizeInput };
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOperator(user)) return denied();
  const review = await updateState((draft) => {
    const actor = draft.users.find((item) => item.id === user.id);
    if (!actor) return null;
    return saveOptimizationReview(draft, actor, body, new Date());
  });
  if (!review) return denied();
  return Response.json({ review });
}
