// The release host: the public repository installed copies of the app read their releases from. This behavior
// (settling RELEASE_REPO, tagging and publishing releases on it, and the public-copy seed) lived as inline bash in
// .github/workflows/release-desktop.yml, release-notes.yml and public-copy.yml. DFO-94 (2026-12-02) retired all
// three as inherited operational workflows; nothing in this tree runs that bash any more, so only their absence is
// asserted below.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

test('release host: DFO-94 retired release-desktop.yml, release-notes.yml and public-copy.yml (three of the 17 inherited operational workflows) along with the release-host/public-copy bash they carried - assert they stay retired rather than asserting their old steps, which no longer exist to read (mutants: any of the three workflows reappearing)', () => {
  for (const legacy of ['release-desktop.yml', 'release-notes.yml', 'public-copy.yml']) {
    assert.ok(!existsSync(new URL(`../../.github/workflows/${legacy}`, import.meta.url)), `${legacy} retired (DFO-94): not reintroduced`);
  }
});
