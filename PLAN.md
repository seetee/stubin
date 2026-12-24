# Plan: modules, tests, accessibility

Branch `modules-and-tests`, one commit per step, merged through a PR.
Each step leaves the app working.

## Steps

- [x] **1. Tooling.** `package.json` (`"type": "module"`, private, no
      runtime dependencies) with `@biomejs/biome` pinned to exactly
      `2.6.9` and a `package-lock.json`. `biome.json` matches the existing
      style (2-space indent, single quotes). `node_modules/` git-ignored.
- [x] **2. Split into ES modules, no behaviour change.** `model.js`
      (palettes, presets, sanitize, persistence, clock mutations),
      `view.js` (SVG, rendering, focus), `app.js` (events, dialog, wake
      lock, SW registration), loaded via `type="module"`. Service-worker
      precache list and cache version updated. Folded in: the chip
      listener moves to `initEvents()`, `editingId` resets on the dialog's
      `close` event, `autofocus` replaces the focus `setTimeout`, and the
      stale "chamfered" comment is corrected.
- [x] **3. Tests** in `test/*.test.js` via `npm test` (`node --test`):
      `sanitize()`, `arcPath()`, `escHtml()`, `clockLabel()`, and the
      advance/decrement/edit limits.
- [x] **4. Clock as `<button>`** with an `aria-hidden` SVG inside; the
      native button handles Enter/Space, Backspace stays. One shared
      hidden hint ("Enter or Space to advance, Backspace or long-press to
      step back") linked from every clock with `aria-describedby`.
- [x] **5. Outlined empty segments:** stroke in the palette's base colour
      (3.8–9.2:1 against the card), slightly wider gaps.
- [x] **6. −1 button in edit mode**, delegated through `data-action`.
- [x] **7. Docs:** README (server-only running, tests, lint, features, AA
      claim), `CLAUDE.md` (architecture, tests and dev dependency).

## Deviations

- Step 1 also applied Biome's formatting (its own commit) and fixed its
  first lint findings: dead code, missing button types, icon titles.
- Step 2 moved `--fill`/`--ratio` into one helper, `fillVars()`, which
  removes the "keep the two in step" rule from `CLAUDE.md`.
- The README and `CLAUDE.md` were updated in each step's own commit, so
  step 7 only completed the manual checklist.

## Done when

- `npm test` passes.
- `npx biome check` is clean.
- The manual checklist (tap, long-press, keyboard, screen-reader hint,
  −1 button, outlines) passes on desktop and a phone.

## Left out

- Playwright or any browser automation.
- Any dependency that ships to users; Biome is development-only.
- Opening the app from `file://`: ES modules need a server.

## Status 2026-11-29

Merged in PR #3 and live on GitHub Pages (service-worker cache
`progress-clocks-v7`). `npm test` and `npx biome check` pass. The other
service workers on `seetee.github.io` (`jobbar_du_som_du_ska`, `streak`)
delete only their own caches, so they cannot wipe this app's.

The manual checklist (README → Testing) passed on 2026-12-24, so this plan
is done. Released as **v1.3** the same day.

## CI

- [x] `.github/workflows/test.yml` runs `npm test` and `npx biome check .`
      on pull requests and on pushes to `main`, on the current Node LTS.
- [x] Test-status badge in the README.
- [x] `main` requires the `test` check for pull requests. The admin can
      still push small changes straight to `main`.

Left out: browser tests, automatic releases, automatic dependency updates.

## Audit 2026-12-24

Branch `audit-2026-12`: multi-touch, focus, forced-colours, contrast and
service-worker fixes, plus Biome 2.6.12. Checked in headless Firefox 162
with axe-core, then by hand with the manual checklist. Merged in PR #4.

Decided and built on the same branch:

- Pause button in edit mode for the endless animations (WCAG 2.2.2).
- Visible warning when `localStorage` refuses a save.

Wait with:

- `closedby="any"` until Firefox fixes https://bugzil.la/2022750.
- `ariaNotify()` in place of `#sr-status` until screen-reader support is
  confirmed.

## Rename to Stubin (v1.4)

- [x] New name in the app, manifest, icons, README, `package.json` and repo.
- [x] New storage keys and cache name. Clocks saved under the old name are
      not carried over, and the old address is not redirected: nobody else
      uses the app yet.

## After the rename, in order

1. Racing clocks: two linked clocks, one against the other. Being planned,
   see below.
2. Reorder clocks.
3. Export and import, as a backup and to move between devices.

Future decoration: a fuse that gets shorter as the clock fills.

## Racing clocks (planning, not started)

Decided:

- One wide card with both clocks and "vs" between them, stacked on a phone.
- Each clock keeps its own name, size and colour, and ticks as today.
- When one fills, it glows; the other fades and stops pulsing but can still
  be tapped. Stepping the winner back undoes that. If both are full, both
  glow. "Lost" is worked out from the two clocks, never stored.
- The faded clock's numbers stay readable, and screen readers hear who won.

Open questions:

- How is a race created: a choice in the Add dialog, or by linking two
  clocks that already exist?
- Do reset and delete act on the whole race or on one clock?
- Can a race be split into two normal clocks again?
