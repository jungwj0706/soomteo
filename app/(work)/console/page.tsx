import type { Metadata } from "next";
import { OverviewScreen } from "@/components/municipal-screens";

export const metadata: Metadata = { title: "통합 현황 · 숨터" };

export default function ConsolePage() {
  return <OverviewScreen />;
}
