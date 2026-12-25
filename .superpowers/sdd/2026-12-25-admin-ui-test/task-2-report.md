# Task 2 Report: Admin UI test screen

**Status:** Complete

## Implementation

- Added lazy `/admin/ui-test` nested under the existing `AdminRoute`; the existing gate was not changed.
- Added the AdminPage link and concise Vietnamese/English title, description, mode labels, and table/pending controls.
- Added `AdminUiTestPage`, which constructs the existing deterministic fixture per selected mode and renders the production `GameTable` in a constrained, overflow-safe wrapper.
- The exported local async demo callback always returns `false`; it has no API/socket imports and does not modify fixture input. Leave is a local no-op too.
- Added focused SSR tests for link, both fixture views and all three seats, local callback immutability, and route admin/non-admin/guest behavior.

## TDD and verification

- Initial focused test run failed because the AdminPage had no `/admin/ui-test` link (expected red).
- Focused: `apps/web/node_modules/.bin/vitest.cmd run --reporter=verbose src/pages/AdminUiTestPage.test.tsx` — 5/5 passed.
- Full web suite: `apps/web/node_modules/.bin/vitest.cmd run` — 18 files, 77/77 passed.
- Typecheck: `apps/web/node_modules/.bin/tsc.cmd --noEmit` from `apps/web` — passed.
- `git diff --check` — clean.

## Self-review and concerns

- Route remains behind the original `AdminRoute`; SSR test explicitly confirms admin access and rejection of non-admin/guest access.
- Both fixture scenes use the production `GameTable`; pending scene has the overlay and three named seats.
- Browser-based visual/responsive inspection was not run. Vitest emits a Node `localStorage` experimental warning; suite passes.

## Final-review fix

- Files changed: `apps/web/src/pages/AdminUiTestPage.test.tsx` only. Both seat-count assertions now require exactly 3; the no-op test snapshots and rechecks the same fixture object around `adminUiTestGameAction({ type: 'end_turn' })`.
- Test command: `apps/web/node_modules/.bin/vitest.cmd run --reporter=verbose src/pages/AdminUiTestPage.test.tsx` (run from the worktree root because the shell runner did not resolve the binary when given `apps/web` as its working directory).
- Pass output: 1 test file passed; 5 tests passed. Vitest also emitted the Node `localStorage` experimental warning.
- Commit: `fad67d43983b7571c59cc274ebcfd665f487490d` (`test: tighten admin UI fixture assertions`).
