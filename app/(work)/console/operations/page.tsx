import type { Metadata } from "next";
import { OperationsScreen } from "@/components/municipal-screens";

export const metadata: Metadata = { title: "시설 운영 · 숨터" };

export default function OperationsPage() {
  return <OperationsScreen />;
}
