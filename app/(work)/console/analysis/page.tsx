import type { Metadata } from "next";
import { AnalysisScreen } from "@/components/municipal-screens";

export const metadata: Metadata = { title: "접근성 분석 · 숨터" };

export default function AnalysisPage() {
  return <AnalysisScreen />;
}
