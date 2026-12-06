import type { Metadata } from "next";
import { FacilityToday } from "@/components/facility-portal";

export const metadata: Metadata = { title: "오늘 상태 · 숨터" };

export default function FacilityPage() {
  return <FacilityToday />;
}
