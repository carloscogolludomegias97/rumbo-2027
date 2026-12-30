import type { Metadata } from "next";
import { CasaView } from "@/features/house/casa-view";

export const metadata: Metadata = { title: "Casa" };

export default function CasaPage() {
  return <CasaView />;
}
