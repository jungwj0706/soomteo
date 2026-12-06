import { findUser, sessionUserId } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { denied } from "@/lib/gate";
import { buildSettlements, isOperator } from "@/lib/municipal";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOperator(user)) return denied();
  const scores = buildSettlements(structuredClone(state), new Date());
  const csv = toCsv([
    ["시설명", "지역", "기간", "규칙", "점수", "예시금액", "유효이용", "제외이용", "기본", "확인시간", "이용", "접근성", "특보", "감점"],
    ...scores.map((score) => [
      score.name,
      score.regionName,
      score.period,
      score.ruleVersion,
      score.score,
      score.amountEstimate,
      score.validVisits,
      score.excludedVisits,
      score.base,
      score.verifiedHours,
      score.visits,
      score.accessibility,
      score.heatwave,
      score.penalty,
    ]),
  ]);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=soomteo-settlement-preview.csv",
    },
  });
}
