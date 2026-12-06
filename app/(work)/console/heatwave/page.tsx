import type { Metadata } from "next";
import { HeatwaveScreen } from "@/components/municipal-more";

export const metadata: Metadata = { title: "폭염 대응 · 숨터" };

export default function HeatwavePage() {
  return <HeatwaveScreen />;
}
