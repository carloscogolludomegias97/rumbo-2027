import { describe, expect, it } from "vitest";
import { zonedToUtc } from "@/lib/dates";
import { ROW_DEFAULTS } from "@/lib/data/tables";
import { expandEvents, groupByDay, occurrenceDays, type EventRow } from "./expand";

const ev = (patch: Partial<EventRow>): EventRow => ({
  ...ROW_DEFAULTS.events, id: "e", household_id: "h", created_by: "u", title: "Evento", created_at: "", updated_at: "",
  starts_at: "", ends_at: "", ...patch,
}) as EventRow;

describe("expandEvents", () => {
  it("mantiene la hora local al cambiar al horario de verano (28-03-2027)", () => {
    const e = ev({
      starts_at: zonedToUtc("2027-03-22", "09:00").toISOString(), ends_at: zonedToUtc("2027-03-22", "10:00").toISOString(),
      rrule: "FREQ=WEEKLY;COUNT=3",
    });
    const list = expandEvents([e], zonedToUtc("2027-03-01"), zonedToUtc("2027-05-01"));
    expect(list.map((o) => o.start.toISOString())).toEqual([
      "2027-03-22T08:00:00.000Z", "2027-03-29T07:00:00.000Z", "2027-04-05T07:00:00.000Z",
    ]);
  });
  it("respeta EXDATE y UNTIL en UTC", () => {
    const e = ev({
      starts_at: zonedToUtc("2027-06-01", "00:30").toISOString(), ends_at: zonedToUtc("2027-06-01", "01:00").toISOString(),
      rrule: "FREQ=DAILY;UNTIL=20270603T223000Z", exdates: [zonedToUtc("2027-06-02", "00:30").toISOString()],
    });
    const list = expandEvents([e], zonedToUtc("2027-05-01"), zonedToUtc("2027-07-01"));
    expect(list.map((o) => occurrenceDays(o)[0])).toEqual(["2027-06-01", "2027-06-03", "2027-06-04"]);
  });
  it("día completo con fin exclusivo, también cruzando el cambio de hora", () => {
    const e = ev({
      all_day: true, starts_at: zonedToUtc("2027-03-27").toISOString(), ends_at: zonedToUtc("2027-03-29").toISOString(),
    });
    const list = expandEvents([e], zonedToUtc("2027-03-01"), zonedToUtc("2027-04-01"));
    expect([...groupByDay(list).keys()]).toEqual(["2027-03-27", "2027-03-28"]);
  });
  it("no revienta con una regla inválida", () => {
    const e = ev({ rrule: "BASURA", starts_at: "2027-01-01T10:00:00Z", ends_at: "2027-01-01T11:00:00Z" });
    expect(expandEvents([e], new Date("2027-01-01"), new Date("2027-01-02"))).toHaveLength(1);
  });
});
