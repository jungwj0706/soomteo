import Link from "next/link";

export function Wordmark() {
  return (
    <Link href="/" className="flex items-center gap-2 text-ink">
      <span className="flex h-[22px] w-[22px] shrink-0 overflow-hidden rounded-[6px]" aria-hidden>
        <span className="h-full w-1/2 bg-ink" />
        <span className="h-full w-1/2 bg-accent-bright" />
      </span>
      <span className="text-[18px] font-semibold tracking-tight">숨터</span>
      <span className="hidden text-[12px] text-muted sm:inline">기후안전망</span>
    </Link>
  );
}
