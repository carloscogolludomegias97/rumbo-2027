"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Rss } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/shared/form-drawer";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/data/session";
import { getBrowserClient } from "@/lib/supabase/client";

const FEED_KEY = ["calendar-feed"];

/** Suscripción .ics de sólo lectura: respaldo para cualquier calendario. */
export function FeedSettings() {
  const { userId } = useSession();
  const qc = useQueryClient();
  const [revoking, setRevoking] = useState(false);
  const { data: token } = useQuery({
    queryKey: FEED_KEY,
    queryFn: async () => (await getBrowserClient().from("calendar_feeds").select("token").maybeSingle()).data?.token ?? null,
  });
  const url = () => `${window.location.origin}/api/calendar/feed/${token}.ics`;
  const create = async () => {
    const { error } = await getBrowserClient().from("calendar_feeds").insert({ user_id: userId });
    if (error) return toast.error("No se ha podido crear el enlace");
    await qc.invalidateQueries({ queryKey: FEED_KEY });
  };
  const revoke = async () => {
    await getBrowserClient().from("calendar_feeds").delete().eq("user_id", userId);
    await qc.invalidateQueries({ queryKey: FEED_KEY });
    toast.success("Enlace anulado");
  };
  return (
    <div className="border-t pt-4">
      <h3 className="font-medium">Enlace de suscripción (.ics)</h3>
      <p className="mt-0.5 text-sm text-muted-foreground">
        Solo lectura, para cualquier calendario. Quien tenga el enlace verá tus eventos y tareas, también los personales.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {token ? (
          <>
            <Button
              variant="outline"
              onClick={() => void navigator.clipboard.writeText(url()).then(() => toast.success("Enlace copiado"))}
            >
              <Copy aria-hidden /> Copiar enlace
            </Button>
            <Button variant="ghost" onClick={() => setRevoking(true)}>Anular</Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => void create()}>
            <Rss aria-hidden /> Crear enlace
          </Button>
        )}
      </div>
      <ConfirmDelete open={revoking} onOpenChange={setRevoking} target="el enlace" detail="Los calendarios suscritos dejarán de actualizarse." onConfirm={() => void revoke()} />
    </div>
  );
}
