import assert from "node:assert/strict";
import test from "node:test";
import { starterChoice, showStarterSuggestion } from "../src/lib/onboarding.ts";

test("recognizes only StudyPilot starter choices", () => {
  assert.equal(starterChoice(undefined), null);
  assert.equal(starterChoice({ studypilot_starter_choice: "unknown" }), null);
  for (const choice of ["adding", "added", "started", "dismissed", "existing"] as const) {
    assert.equal(starterChoice({ studypilot_starter_choice: choice }), choice);
  }
});

test("shows suggestions only before a choice or when resuming an interrupted addition", () => {
  assert.equal(showStarterSuggestion(null, 0), true);
  assert.equal(showStarterSuggestion(null, 1), false);
  assert.equal(showStarterSuggestion("adding", 1), true);
  for (const choice of ["added", "started", "dismissed", "existing"] as const) {
    assert.equal(showStarterSuggestion(choice, 0), false);
    assert.equal(showStarterSuggestion(choice, 3), false);
  }
});
