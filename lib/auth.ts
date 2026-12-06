import "server-only";
import { cookies } from "next/headers";
import type { AppState, Role, User } from "./types";

export const SESSION_COOKIE = "soomteo_user";

export async function sessionUserId(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

export function findUser(state: AppState, userId: string | null): User | null {
  if (!userId) return null;
  return state.users.find((user) => user.id === userId) ?? null;
}

export function hasRole(user: User | null, roles: Role[]): user is User {
  return Boolean(user && roles.includes(user.role));
}
