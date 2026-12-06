import { findUser, sessionUserId } from "@/lib/auth";
import { denied } from "@/lib/gate";
import { buildSettlements, isOperator } from "@/lib/municipal";
import { datasetMeta } from "@/lib/present";
import { readState, updateState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOperator(user)) return denied();
  const now = new Date();
  const settlements = await updateState((draft) => buildSettlements(draft, now));
  return Response.json({
    meta: datasetMeta(state, now),
    rule: state.supportRules[0] ?? null,
    settlements,
  });
}
