"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const generatePlanFromDescription = require("../public/plan-generator");

const now = new Date("2026-12-16T12:00:00.000Z");

test("generates a complete moving plan locally without an API", () => {
  const plan = generatePlanFromDescription(
    "Quiero una mudanza en Santo Domingo Este para junio de 2027, presupuesto de RD$235,000, dos participantes y 6 meses de ahorro.",
    now
  );

  assert.equal(plan.name, "Plan de mudanza");
  assert.equal(plan.goalDate, "2027-06");
  assert.equal(plan.location, "Santo Domingo Este");
  assert.equal(plan.currency, "RD$");
  assert.equal(plan.goal, 235000);
  assert.equal(plan.months, 6);
  assert.equal(plan.participants.length, 2);
  assert.equal(plan.budget.reduce((sum, item) => sum + item.estimated, 0), plan.goal);
  assert.equal(plan.schedule.length, 6);
  assert.equal(plan.schedule.reduce((sum, item) => sum + item.amount, 0), plan.goal);
});

test("uses a future default date and allocates only the unsaved balance", () => {
  const plan = generatePlanFromDescription(
    "Presupuesto: 120000 USD; ya ahorrado: $20000; 4 meses",
    now
  );

  assert.equal(plan.currency, "$");
  assert.equal(plan.saved, 20000);
  assert.equal(plan.goalDate, "2027-04");
  assert.equal(plan.months, 4);
  assert.equal(plan.budget.reduce((sum, item) => sum + item.estimated, 0), plan.goal);
  assert.equal(plan.schedule.reduce((sum, item) => sum + item.amount, 0), 100000);
});

test("requires a budget and rejects past goal dates", () => {
  assert.throws(
    () => generatePlanFromDescription("Quiero ahorrar para un viaje", now),
    /Incluye el presupuesto total/
  );
  assert.throws(
    () => generatePlanFromDescription("Viaje para junio de 2026, presupuesto $50000", now),
    /fecha objetivo/
  );
});
