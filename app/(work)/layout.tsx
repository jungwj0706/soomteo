import { Chrome } from "@/components/chrome";
import { findUser, sessionUserId } from "@/lib/auth";
import { readState } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function WorkLayout({ children }: { children: React.ReactNode }) {
  const state = await readState();
  const user = findUser(state, await sessionUserId());
  const accounts = state.users.map((item) => ({
    id: item.id,
    name: item.name,
    role: item.role,
    shelterName: state.shelters.find((shelter) => shelter.id === item.shelterId)?.name ?? null,
  }));
  return (
    <Chrome user={user ? { id: user.id, name: user.name, role: user.role } : null} accounts={accounts}>
      {children}
    </Chrome>
  );
}
