import { describe, expect, it } from "vitest";
import { addTag, groupOf, parseQuickAdd, planMove, type Task } from "./logic";

const task = (patch: Partial<Task>) => ({ status: "todo", due_date: null, ...patch }) as Task;

describe("groupOf", () => {
  const today = "2027-03-10";
  it("agrupa por fecha y estado", () => {
    expect(groupOf(task({ due_date: "2027-03-09" }), today)).toBe("overdue");
    expect(groupOf(task({ due_date: today }), today)).toBe("today");
    expect(groupOf(task({ due_date: "2027-03-17" }), today)).toBe("week");
    expect(groupOf(task({ due_date: "2027-03-18" }), today)).toBe("later");
    expect(groupOf(task({}), today)).toBe("undated");
    expect(groupOf(task({ status: "done", due_date: "2027-01-01" }), today)).toBe("done");
  });
});

describe("planMove", () => {
  const column = [{ id: "a", position: 0 }, { id: "b", position: 2 }, { id: "c", position: 3 }];
  it("usa la media de los vecinos", () => {
    expect(planMove(column, "c", "b")).toEqual({ position: 1, renumber: [] });
    expect(planMove(column, "c", "a").position).toBe(-1);
    expect(planMove(column, "a", null).position).toBe(4);
    expect(planMove([], "x", null).position).toBe(0);
  });
  it("renumera cuando los vecinos están empatados", () => {
    const tied = [{ id: "a", position: 0 }, { id: "b", position: 0 }, { id: "c", position: 0 }];
    const plan = planMove(tied, "c", "b");
    expect(plan.position).toBe(1);
    expect(plan.renumber).toEqual([{ id: "b", position: 2 }]);
  });
});

describe("entrada rápida", () => {
  // 2027-03-10 es miércoles.
  it("lee fecha final y etiquetas", () => {
    expect(parseQuickAdd("Llamar al banco mañana #hipoteca", "2027-03-10")).toEqual({
      title: "Llamar al banco", due_date: "2027-03-11", tags: ["hipoteca"],
    });
    expect(parseQuickAdd("Probar menú el viernes", "2027-03-10").due_date).toBe("2027-03-12");
    expect(parseQuickAdd("Llamar el miércoles", "2027-03-10").due_date).toBe("2027-03-17");
    expect(parseQuickAdd("Correr por la mañana", "2027-03-10").due_date).toBeNull();
  });
  it("no repite etiquetas", () => {
    expect(addTag(["Casa"], "casa, #banco,")).toEqual(["Casa", "banco"]);
  });
});
