import { findUser, sessionUserId } from "@/lib/auth";
import { denied } from "@/lib/gate";
import { buildHeatwave, isOperator, setHeatwave, updateHeatCheck } from "@/lib/municipal";
import { datasetMeta } from "@/lib/present";
import { readState, updateState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOperator(user)) return denied();
  const now = new Date();
  return Response.json({ meta: datasetMeta(state, now), ...buildHeatwave(state, now) });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    active?: boolean;
    shelterId?: string;
    assignee?: string;
    memo?: string;
  };
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOperator(user)) return denied();
  const now = new Date();
  const payload = await updateState((draft) => {
    const actor = draft.users.find((item) => item.id === user.id);
    if (!actor) return null;
    if (body.shelterId) updateHeatCheck(draft, body.shelterId, { assignee: body.assignee ?? "", memo: body.memo ?? "" }, now);
    else if (typeof body.active === "boolean") setHeatwave(draft, actor, body.active, now);
    return { meta: datasetMeta(draft, now), ...buildHeatwave(draft, now) };
  });
  if (!payload) return denied();
  return Response.json(payload);
}
