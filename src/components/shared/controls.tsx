"use client";

import { Lock, Users } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSession } from "@/lib/data/session";
import { parseAmount } from "@/lib/format";
import type { Enums } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

type A11y = { id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string };

/** Elección corta entre 2-4 opciones. */
export function Segmented<V extends string>({
  value, onChange, options, label, className, disabled,
}: {
  value: V;
  onChange: (v: V) => void;
  options: { value: V; label: string; icon?: typeof Lock }[];
  label: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex rounded-lg bg-secondary p-0.5", disabled && "opacity-60", className)}>
      {options.map(({ value: v, label: text, icon: Icon }, i) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          tabIndex={v === value ? 0 : -1}
          disabled={disabled}
          onClick={() => onChange(v)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            const next = (i + step + options.length) % options.length;
            onChange(options[next].value);
            (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
          }}
          className={cn(
            "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-sm whitespace-nowrap transition-colors pointer-coarse:h-10",
            v === value ? "bg-selected font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
          {text}
        </button>
      ))}
    </div>
  );
}

/**
 * Personal / Compartido. Pasa `ownerId` al editar: sólo quien creó la fila
 * puede hacerla personal (lo impone la base de datos).
 */
export function VisibilityToggle({
  value, onChange, ownerId, className,
}: { value: Enums<"visibility">; onChange: (v: Enums<"visibility">) => void; ownerId?: string; className?: string }) {
  const { userId } = useSession();
  return (
    <Segmented
      label="Visibilidad"
      value={value}
      onChange={onChange}
      disabled={ownerId !== undefined && ownerId !== userId}
      className={className}
      options={[
        { value: "personal", label: "Personal", icon: Lock },
        { value: "shared", label: "Compartido", icon: Users },
      ]}
    />
  );
}

/** Selector de persona. `null` = `bothLabel`. */
export function PersonSelect({
  value, onChange, bothLabel = "Ambos", ...a11y
}: { value: string | null; onChange: (v: string | null) => void; bothLabel?: string } & A11y) {
  const { members, nameOf } = useSession();
  return (
    <Select value={value ?? "both"} onValueChange={(v) => onChange(v === "both" ? null : v)}>
      <SelectTrigger className="w-full" {...a11y}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {members.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {nameOf(m.id)}
          </SelectItem>
        ))}
        <SelectItem value="both">{bothLabel}</SelectItem>
      </SelectContent>
    </Select>
  );
}

/** Selector simple a partir de un mapa valor → etiqueta. */
export function OptionSelect<V extends string>({
  value, onChange, options, placeholder, ...a11y
}: { value: V | undefined; onChange: (v: V) => void; options: Record<V, string>; placeholder?: string } & A11y) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as V)}>
      <SelectTrigger className="w-full" {...a11y}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {(Object.entries(options) as [V, string][]).map(([v, label]) => (
          <SelectItem key={v} value={v}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const plain = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/** Importe o porcentaje con coma o punto decimal. Devuelve null si está vacío o no es válido. */
export function NumberInput({
  value, onChange, suffix = "€", className, ...props
}: { value: number | null; onChange: (n: number | null) => void; suffix?: string } & Omit<
  ComponentProps<typeof Input>,
  "value" | "onChange" | "type"
>) {
  const [text, setText] = useState(() => plain(value));
  const last = useRef(value);
  useEffect(() => {
    // Sólo si el valor cambia desde fuera; mientras se escribe manda el texto.
    if (value !== last.current) {
      last.current = value;
      setText(plain(value));
    }
  }, [value]);
  return (
    <div className="relative">
      <Input
        inputMode="decimal"
        autoComplete="off"
        className={cn("nums pr-9", className)}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          last.current = parseAmount(e.target.value);
          onChange(last.current);
        }}
        {...props}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground" aria-hidden>
        {suffix}
      </span>
    </div>
  );
}
