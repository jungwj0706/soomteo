import type { Metadata } from "next";
import { AdminScreen } from "@/components/municipal-more";

export const metadata: Metadata = { title: "관리 · 숨터" };

export default function AdminPage() {
  return <AdminScreen />;
}