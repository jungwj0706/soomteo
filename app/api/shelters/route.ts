import { datasetMeta, listPublicShelters } from "@/lib/present";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const state = await readState();
  const now = new Date();
  const flag = (key: string) => url.searchParams.get(key) === "1";
  const shelters = listPublicShelters(state, now, {
    q: url.searchParams.get("q") ?? undefined,
    regionId: url.searchParams.get("region") ?? undefined,
    availableOnly: flag("availableOnly"),
    coolingOnly: flag("cooling"),
    stepFreeOnly: flag("stepFree"),
    walkOnly: flag("walk"),
    maxWalk: Number(url.searchParams.get("maxWalk") ?? 10),
  });
  return Response.json({
    meta: datasetMeta(state, now),
    regions: state.regions.filter((region) => region.parentId),
    shelters,
  });
}
