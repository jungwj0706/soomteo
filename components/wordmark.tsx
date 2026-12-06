import Link from "next/link";

export function Wordmark() {
  return (
    <Link href="/" className="flex items-baseline gap-2 text-ink">
      <span className="text-[19px] font-semibold tracking-tight">숨터</span>
      <span className="text-[12px] text-muted">기후안전망</span>
    </Link>
  );
}
