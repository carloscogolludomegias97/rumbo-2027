import type { Metadata } from "next";
import { Suspense } from "react";
import { AcceptInvite } from "@/features/settings/accept-invite";

export const metadata: Metadata = { title: "Invitación" };

export default function Page() {
  return (
    <Suspense>
      <AcceptInvite />
    </Suspense>
  );
}
