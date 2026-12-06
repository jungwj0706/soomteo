import { findUser, sessionUserId } from "@/lib/auth";
import { denied } from "@/lib/gate";
import { isOperator, runAnalysis, type AnalysisInput } from "@/lib/municipal";
import { datasetMeta } from "@/lib/present";
import { readState, updateState } from "@/lib/store";

export async function POST(request: Request) {
  const input = (await request.json()) as AnalysisInput;
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOperator(user)) return denied();
  const result = await updateState((draft) => {
    const actor = draft.users.find((item) => item.id === user.id);
    if (!actor) return null;
    return { meta: datasetMeta(draft, new Date()), ...runAnalysis(draft, actor, input, new Date()) };
  });
  if (!result) return denied();
  return Response.json(result);
}
