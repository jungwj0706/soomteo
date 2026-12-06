import type { Metadata } from "next";
import { SettlementScreen } from "@/components/municipal-more";

export const metadata: Metadata = { title: "지원 산정 · 숨터" };

export default function SettlementsPage() {
  return <SettlementScreen />;
}
