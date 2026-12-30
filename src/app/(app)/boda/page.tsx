import type { Metadata } from "next";
import { WeddingView } from "@/features/wedding/wedding-view";

export const metadata: Metadata = { title: "Boda" };

export default function BodaPage() {
  return <WeddingView />;
}
