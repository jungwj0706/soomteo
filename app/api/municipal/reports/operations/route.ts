import { findUser, sessionUserId } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { denied } from "@/lib/gate";
import { buildOperations, isOperator } from "@/lib/municipal";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOperator(user)) return denied();
  const shelters = buildOperations(state, new Date());
  const csv = toCsv([
    ["시설명", "동네", "상태", "운영시간중", "확인", "냉방", "공간", "출처"],
    ...shelters.map((shelter) => [
      shelter.name,
      shelter.regionName,
      shelter.statusLabel,
      shelter.open ? "예" : "아니오",
      shelter.verifiedText,
      shelter.cooling,
      shelter.capacity,
      shelter.source,
    ]),
  ]);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=soomteo-operations.csv",
    },
  });
}
