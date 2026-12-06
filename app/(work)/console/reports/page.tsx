import type { Metadata } from "next";
import { ReportsScreen } from "@/components/municipal-more";

export const metadata: Metadata = { title: "보고서 · 숨터" };

export default function ReportsPage() {
  return <ReportsScreen />;
}
