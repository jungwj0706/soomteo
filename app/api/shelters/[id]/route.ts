import { datasetMeta, toPublicShelter } from "@/lib/present";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const state = await readState();
  const shelter = state.shelters.find((item) => item.id === id);
  if (!shelter) return Response.json({ error: "시설을 찾지 못했습니다." }, { status: 404 });
  const now = new Date();
  return Response.json({
    meta: datasetMeta(state, now),
    shelter: toPublicShelter(state, shelter, now, null),
  });
}
