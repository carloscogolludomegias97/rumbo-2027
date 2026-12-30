import type { Metadata } from "next";
import { ImportWizard } from "@/features/finance/import/import-wizard";

export const metadata: Metadata = { title: "Importar extracto" };

export default function Page() {
  return <ImportWizard />;
}
