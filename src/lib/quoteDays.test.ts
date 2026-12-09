import { test } from "node:test";
import assert from "node:assert/strict";
import { dateKeyOf, dayInRange, formatDayRange } from "./quoteDays";

const SLZ = { from: "2027-02-01", to: "2027-02-05" };

test("só os dias do período escolhido no painel", () => {
  for (const day of ["2027-02-01", "2027-02-03", "2027-02-05"]) assert.equal(dayInRange(day, SLZ), true, day);
  for (const day of ["2027-01-31", "2027-02-06", "2026-12-15"]) assert.equal(dayInRange(day, SLZ), false, day);
});

test("sem período, qualquer dia vale", () => {
  assert.equal(dayInRange("2027-02-03", null), true);
  assert.equal(dayInRange("2027-02-03", { from: null, to: null }), true);
  assert.equal(dayInRange("2027-01-01", { from: "2027-02-01", to: null }), false);
});

test("texto do período e conversão da data do banco", () => {
  assert.equal(formatDayRange("2027-02-01", "2027-02-05"), "1 a 5 de fevereiro");
  assert.equal(formatDayRange("2027-02-28", "2027-03-03"), "28 de fevereiro a 3 de março");
  assert.equal(formatDayRange("2027-02-05", "2027-02-05"), "5 de fevereiro");
  assert.equal(dateKeyOf(new Date(Date.UTC(2027, 1, 1))), "2027-02-01");
  assert.equal(dateKeyOf(null), null);
});
