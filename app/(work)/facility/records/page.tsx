import type { Metadata } from "next";
import { FacilityRecords } from "@/components/facility-portal";

export const metadata: Metadata = { title: "운영 기록 · 숨터" };

export default function FacilityRecordsPage() {
  return <FacilityRecords />;
}
