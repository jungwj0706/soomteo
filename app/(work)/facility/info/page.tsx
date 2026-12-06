import type { Metadata } from "next";
import { FacilityInfo } from "@/components/facility-portal";

export const metadata: Metadata = { title: "시설 정보 · 숨터" };

export default function FacilityInfoPage() {
  return <FacilityInfo />;
}
