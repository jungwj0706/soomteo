import { denied, operatorOrNull } from "@/lib/gate";
import { runOptimization, type OptimizeInput } from "@/lib/municipal";
import { datasetMeta } from "@/lib/present";
import { readState } from "@/lib/store";

export async function POST(request: Request) {
  const { user } = await operatorOrNull();
  if (!user) return denied();
  const input = (await request.json()) as OptimizeInput;
  const state = await readState();
  const now = new Date();
  return Response.json({ meta: datasetMeta(state, now), ...runOptimization(state, input, now) });
}
