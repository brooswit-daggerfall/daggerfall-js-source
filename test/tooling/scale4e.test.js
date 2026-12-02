// SCALE4e (2026-10-10, PR #755's own deploy; bible/11-Multiplayer/Scale-Arc.md SCALE4e): AN OVERLOADED DATABASE IS
// WAITED OUT, NOTHING ELSE IS. This retry logic (ask again on D1's overload code alone, after 20, 40, 60, 90 and
// 120 s; stop at once on any other failure) lived as inline bash in `.github/workflows/account-deploy.yml`'s
// "Apply migrations" step. DFO-94 (2026-12-02) retired account-deploy.yml as one of the 17 inherited operational
// workflows; the retry bash was never a standalone script, so nothing in this tree runs it or could be exercised
// here any more - only the workflow's absence is asserted below.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

test('SCALE4e: DFO-94 retired account-deploy.yml (one of the 17 inherited operational workflows) along with its overload-retry migration step - assert it stays retired rather than asserting its old bash, which no longer exists to read (mutants: an account-deploy workflow reappearing)', () => {
  assert.ok(!existsSync(new URL('../../.github/workflows/account-deploy.yml', import.meta.url)), 'account-deploy.yml retired (DFO-94): not reintroduced');
});
