import "server-only";
import { findUser, sessionUserId } from "./auth";
import { isOperator, isOrgAdmin } from "./municipal";
import { readState } from "./store";
import type { User } from "./types";

export async function operatorOrNull(): Promise<{ user: User | null }> {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  return { user: isOperator(user) ? user : null };
}

export async function adminOrNull(): Promise<{ user: User | null }> {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  return { user: isOrgAdmin(user) ? user : null };
}

export function denied() {
  return Response.json({ error: "지자체 운영 권한이 없습니다. 시연 계정을 바꿔 주세요." }, { status: 403 });
}
