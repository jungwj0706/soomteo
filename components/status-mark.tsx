import { STATUS_LABEL } from "@/lib/labels";
import type { StatusKind } from "@/lib/types";

const tone: Record<StatusKind, string> = {
  available: "text-accent",
  limited: "text-ink",
  needs_check: "text-warn",
  unavailable: "text-danger",
};

export function StatusGlyph({ kind, size = 14 }: { kind: StatusKind; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 14 14", "aria-hidden": true as const };
  if (kind === "available") {
    return (
      <svg {...common}>
        <circle cx="7" cy="7" r="5.5" fill="#0f6e62" />
        <path d="M4 7.2 6.1 9.2 10 4.8" fill="none" stroke="white" strokeWidth="1.4" />
      </svg>
    );
  }
  if (kind === "limited") {
    return (
      <svg {...common}>
        <rect x="2" y="2" width="10" height="10" rx="1.5" fill="white" stroke="#0f6e62" strokeWidth="1.4" />
        <path d="M4.5 7h5" stroke="#0f6e62" strokeWidth="1.4" />
      </svg>
    );
  }
  if (kind === "needs_check") {
    return (
      <svg {...common}>
        <path d="M7 1.8 12.4 12H1.6L7 1.8Z" fill="#fbf4e4" stroke="#8a5a10" strokeWidth="1.2" />
        <path d="M7 5.4v3.2" stroke="#8a5a10" strokeWidth="1.3" />
        <circle cx="7" cy="10" r="0.7" fill="#8a5a10" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="7" cy="7" r="5.5" fill="#fbeceb" stroke="#9f3d3a" strokeWidth="1.3" />
      <path d="M4.6 4.6 9.4 9.4M9.4 4.6 4.6 9.4" stroke="#9f3d3a" strokeWidth="1.3" />
    </svg>
  );
}

export function StatusMark({ kind }: { kind: StatusKind }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${tone[kind]}`}>
      <StatusGlyph kind={kind} />
      {STATUS_LABEL[kind]}
    </span>
  );
}
