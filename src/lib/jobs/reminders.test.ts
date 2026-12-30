import { describe, expect, it } from "vitest";
import { dueReminders, type ReminderData } from "./reminders";

const base: ReminderData = {
  userId: "me",
  settings: { tasks: true, wedding_payments: true, house_payments: true, recurring: true, lead_days: 3 },
  tasks: [], weddingPayments: [], housePayments: [], recurring: [],
};
const task = { id: "t", title: "Llamar", due_date: "2027-03-10", remind_days: 3, status: "todo" as const, assignee_id: null };

describe("dueReminders", () => {
  it("avisa desde la antelación elegida hasta el vencimiento, no después", () => {
    const run = (day: string) => dueReminders({ ...base, tasks: [task] }, day).length;
    expect([run("2027-03-06"), run("2027-03-07"), run("2027-03-10"), run("2027-03-11")]).toEqual([0, 1, 1, 0]);
  });
  it("no avisa de tareas de la pareja, hechas o sin aviso", () => {
    const tasks = [{ ...task, assignee_id: "otra" }, { ...task, status: "done" as const }, { ...task, remind_days: null }];
    expect(dueReminders({ ...base, tasks }, "2027-03-08")).toEqual([]);
  });
  it("no avisa de lo pagado y respeta los ajustes", () => {
    const p = { id: "p", concept: "Señal", amount: 500, due_date: "2027-03-10", paid_date: null, remind_days: 7 };
    expect(dueReminders({ ...base, weddingPayments: [p, { ...p, paid_date: "2027-03-01" }] }, "2027-03-05")).toHaveLength(1);
    expect(dueReminders({ ...base, settings: { ...base.settings, wedding_payments: false }, weddingPayments: [p] }, "2027-03-05")).toEqual([]);
  });
});
