import type { Metadata } from "next";
import { DashboardView } from "@/features/dashboard/dashboard-view";

export const metadata: Metadata = { title: { absolute: "Rumbo 2027" } };

export default function Page() {
  return <DashboardView />;
}
