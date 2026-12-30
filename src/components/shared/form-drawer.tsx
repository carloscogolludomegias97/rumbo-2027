"use client";

import { Trash2 } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsDesktop } from "@/hooks/use-media";

export interface FormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Texto del botón principal, con verbo concreto: «Añadir gasto». */
  submitLabel: string;
  onSubmit: () => void;
  /** Si se pasa, muestra «Eliminar» con confirmación. */
  onDelete?: () => void;
  /** Qué se borra, para la confirmación: «este gasto». */
  deleteTarget?: string;
  children: ReactNode;
}

/** Formulario en diálogo (escritorio) u hoja inferior (móvil). Cierra quien lo usa tras guardar. */
export function FormDrawer(props: FormDrawerProps) {
  const { open, onOpenChange, title, description } = props;
  const desktop = useIsDesktop();
  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className={description ? undefined : "sr-only"}>{description ?? title}</DialogDescription>
          </DialogHeader>
          <Body {...props} />
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* Sin foco inicial: en el móvil abriría el teclado y taparía el formulario. */}
      <SheetContent side="bottom" onOpenAutoFocus={(e) => e.preventDefault()}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className={description ? undefined : "sr-only"}>{description ?? title}</SheetDescription>
        </SheetHeader>
        <div className="px-4">
          <Body {...props} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Body({ children, onSubmit, submitLabel, onDelete, deleteTarget = "este elemento" }: FormDrawerProps) {
  const [confirming, setConfirming] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Los portales de React propagan el submit: no debe llegar a un formulario padre.
    e.stopPropagation();
    onSubmit();
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {children}
      <div className="flex items-center gap-2 pt-2 pb-1">
        {onDelete ? (
          <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirming(true)}>
            <Trash2 aria-hidden /> Eliminar
          </Button>
        ) : null}
        <Button type="submit" className="ml-auto min-w-32">
          {submitLabel}
        </Button>
      </div>
      {onDelete ? (
        <ConfirmDelete open={confirming} onOpenChange={setConfirming} target={deleteTarget} onConfirm={onDelete} />
      ) : null}
    </form>
  );
}

export function ConfirmDelete({
  open, onOpenChange, target, onConfirm, detail = "No se puede deshacer.",
}: { open: boolean; onOpenChange: (open: boolean) => void; target: string; onConfirm: () => void; detail?: string }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar {target}?</AlertDialogTitle>
          <AlertDialogDescription>{detail}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={onConfirm}>
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Etiqueta + control + error. El control recibe id y aria a través de la función hija. */
export function Field({
  label, error, hint, className, children,
}: {
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: (a11y: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const noteId = error || hint ? `${id}-nota` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": noteId })}
      {error ? (
        <p id={noteId} role="alert" className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={noteId} className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
