"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import { useTable } from "@/lib/data/use-table";
import type { Row } from "@/lib/data/tables";
import { haptic } from "@/lib/haptics";
import type { Enums } from "@/lib/supabase/database.types";

export function useTaskActions() {
  const { create, update, remove } = useTable("tasks");

  return useMemo(() => {
    const setStatus = (task: Row<"tasks">, status: Enums<"task_status">, position?: number) => {
      const completing = status === "done" && task.status !== "done";
      update(task.id, {
        status,
        position,
        completed_at: status === "done" ? (task.completed_at ?? new Date().toISOString()) : null,
      });
      if (!completing) return;
      haptic();
      toast.success("Tarea hecha", {
        description: task.title,
        action: {
          label: "Deshacer",
          onClick: () =>
            update(task.id, { status: task.status, position: task.position, completed_at: task.completed_at }),
        },
      });
    };
    return {
      create,
      update,
      remove,
      setStatus,
      toggle: (task: Row<"tasks">) => setStatus(task, task.status === "done" ? "todo" : "done"),
    };
  }, [create, update, remove]);
}
