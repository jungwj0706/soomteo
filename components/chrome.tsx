"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/wordmark";

export type Account = {
  id: string;
  name: string;
  role: string;
  shelterName: string | null;
};

const roleLabel: Record<string, string> = {
  facility_manager: "시설",
  municipal_operator: "지자체",
  org_admin: "기관 관리",
  platform_admin: "시스템",
};

export function Chrome({
  user,
  accounts,
  children,
}: {
  user: { id: string; name: string; role: string } | null;
  accounts: Account[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const consoleMode = pathname.startsWith("/console") || pathname.startsWith("/admin");

  async function switchAccount(userId: string) {
    setPending(true);
    await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: userId || null }),
    });
    router.refresh();
    setPending(false);
  }

  const links = [
    ["/find", "쉼터 찾기"],
    ["/facility", "시설 운영"],
    ["/console", "지자체 현황"],
    ["/guide", "이용 안내"],
  ];

  return (
    <div className="min-h-screen">
      <div className="no-print border-b border-[#eadfc4] bg-[#fbf6ea] text-[13px] text-[#6d5a32]">
        <p className="px-4 py-2 sm:px-5">
          시연용 가상 데이터 · 예시 생활권 해온시 · 데모 모드
          {user ? ` · ${user.name} (${roleLabel[user.role] ?? user.role})` : " · 주민"}
        </p>
      </div>
      <header className="no-print border-b border-line bg-white">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-5">
          <Wordmark />
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
            {links.map(([href, label]) => {
              const active = pathname === href || (href !== "/guide" && pathname.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-md px-2.5 py-1.5 ${active ? "bg-[#e6eeef] font-semibold text-ink" : "text-ink-soft hover:bg-[#f3f6f6] hover:text-ink"}`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <label className="ml-auto flex items-center gap-2 text-[13px] text-muted">
            시연 계정
            <select
              className="ctrl"
              value={user?.id ?? ""}
              disabled={pending}
              onChange={(event) => switchAccount(event.target.value)}
            >
              <option value="">주민 (비회원)</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                  {account.shelterName ? ` · ${account.shelterName}` : ` · ${roleLabel[account.role]}`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>
      <div className={consoleMode ? "lg:grid lg:grid-cols-[220px_1fr]" : ""}>
        {consoleMode ? <ConsoleNav pathname={pathname} admin={user?.role === "org_admin" || user?.role === "platform_admin"} /> : null}
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

function ConsoleNav({ pathname, admin }: { pathname: string; admin: boolean }) {
  const items = [
    ["/console", "현황"],
    ["/console/operations", "시설"],
    ["/console/analysis", "접근성"],
    ["/console/optimizer", "입지"],
    ["/console/settlements", "정산"],
    ["/console/heatwave", "폭염"],
    ["/console/reports", "보고서"],
  ];
  if (admin) items.push(["/admin", "관리"]);
  return (
    <nav className="no-print border-b border-line bg-ink text-white lg:min-h-[calc(100vh-92px)] lg:border-b-0 lg:border-r lg:border-white/10">
      <ul className="flex gap-1 overflow-x-auto px-3 py-2 lg:block lg:px-3 lg:py-4">
        {items.map(([href, label]) => {
          const active = href === "/console" ? pathname === "/console" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={`block whitespace-nowrap rounded-md px-3 py-2 text-[14px] ${active ? "bg-white/15 font-semibold" : "text-white/75"}`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
