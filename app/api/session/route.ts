import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth";
import { readState } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json()) as { userId?: string | null };
  const jar = await cookies();
  if (!body.userId) {
    jar.delete(SESSION_COOKIE);
    return Response.json({ user: null });
  }
  const state = await readState();
  const user = state.users.find((item) => item.id === body.userId);
  if (!user) return Response.json({ error: "없는 시연 계정입니다." }, { status: 404 });
  jar.set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 14 });
  return Response.json({ user: { id: user.id, name: user.name, role: user.role } });
}
