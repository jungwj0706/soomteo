import { denied, operatorOrNull } from "@/lib/gate";
import { buildOverview } from "@/lib/municipal";
import { datasetMeta } from "@/lib/present";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user } = await operatorOrNull();
  if (!user) return denied();
  const state = await readState();
  const now = new Date();
  return Response.json({ meta: datasetMeta(state, now), ...buildOverview(state, now) });
}
