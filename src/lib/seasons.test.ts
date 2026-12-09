import { test } from "node:test";
import assert from "node:assert/strict";
import { dayAllowed, seasonBySlug, seasonDateRange, seasonOfDay, upcomingSeasons } from "./seasons";

const SLZ = "sao-luis-2027-02";

test("dias de São Luís só aparecem no link de São Luís", () => {
  for (const day of ["2027-02-01", "2027-02-03", "2027-02-05"]) {
    assert.equal(dayAllowed(day, SLZ), true, day);
    assert.equal(dayAllowed(day, null), false, day);
  }
});

test("link de São Luís não oferece dias fora da temporada", () => {
  for (const day of ["2027-01-30", "2027-02-06", "2027-02-15", "2026-12-15"]) {
    assert.equal(dayAllowed(day, SLZ), false, day);
  }
});

test("link comum continua com os outros dias", () => {
  assert.equal(dayAllowed("2027-01-29", null), true);
  assert.equal(dayAllowed("2027-02-06", null), true);
  assert.equal(dayAllowed("2026-12-15", undefined), true);
});

test("temporada desconhecida não libera dia nenhum", () => {
  assert.equal(dayAllowed("2027-02-02", "outra-cidade"), false);
  assert.equal(seasonBySlug("outra-cidade"), null);
});

test("dados da temporada de São Luís", () => {
  const season = seasonBySlug(SLZ)!;
  assert.equal(seasonOfDay("2027-02-04")?.slug, SLZ);
  assert.equal(seasonDateRange(season), "1 a 5 de fevereiro");
  assert.equal(upcomingSeasons("2026-12-09").length, 1);
  assert.equal(upcomingSeasons("2027-02-06").length, 0);
});
