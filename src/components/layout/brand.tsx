import { cn } from "@/lib/utils";

/** El rumbo: una ruta con salida, casa y boda. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 192 36" className={cn("text-foreground", className)} role="img" aria-label="Rumbo 2027">
      <path d="M8 28 C 42 28, 40 17, 74 17 S 120 24, 184 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="8" cy="28" r="5" fill="var(--general)" stroke="var(--background)" strokeWidth="2.5" />
      <circle cx="92" cy="18" r="6" fill="var(--casa)" stroke="var(--background)" strokeWidth="2.5" />
      <circle cx="184" cy="8" r="6" fill="var(--boda)" stroke="var(--background)" strokeWidth="2.5" />
    </svg>
  );
}

export function BrandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M6 25 C 14 25, 12 16, 17 15 S 24 12, 26 7" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
      <circle cx="6" cy="25" r="3.5" fill="var(--general)" />
      <circle cx="16" cy="15.5" r="3.5" fill="var(--casa)" />
      <circle cx="26" cy="7" r="3.5" fill="var(--boda)" />
    </svg>
  );
}
