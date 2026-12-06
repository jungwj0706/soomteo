import { findUser, sessionUserId } from "@/lib/auth";
import { isOrgAdmin } from "@/lib/municipal";
import { resetState } from "@/lib/store";
import { readState } from "@/lib/store";

export async function POST() {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  if (!isOrgAdmin(user)) return Response.json({ error: "기관 관리자 계정으로 전환해 주세요." }, { status: 403 });
  await resetState();
  return Response.json({ ok: true });
}