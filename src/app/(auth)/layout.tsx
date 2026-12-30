import { Suspense, type ReactNode } from "react";
import { BrandMark } from "@/components/layout/brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-7 px-4 py-10">
      <BrandMark className="h-9 w-48" />
      <Suspense>{children}</Suspense>
    </main>
  );
}
