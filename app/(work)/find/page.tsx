import type { Metadata } from "next";
import { Finder } from "@/components/finder";

export const metadata: Metadata = { title: "쉼터 찾기 · 숨터" };

export default function FindPage() {
  return <Finder />;
}
