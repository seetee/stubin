# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Stubin (Swedish for "fuse"): offline-first PWA of TTRPG progress clocks (Blades in the Dark style). Vanilla HTML/CSS/JS as native ES modules — no build step, no framework, no runtime dependencies. Biome is the one dev dependency (formatter and linter), pinned exactly in `package-lock.json`. Tests use Node's built-in runner and cover `model.js` and the pure helpers in `view.js`; anything touching the DOM is checked by hand. Run both before every commit; `.github/workflows/test.yml` runs them again on pull requests (required to merge) and on pushes to `main`.

## Running

```bash
python3 -m http.server   # then open http://localhost:8000/
npm install              # once, for the linter
npm test                 # unit tests: node --test runs test/*.test.js
npx biome check .        # lint and format check; --write applies fixes
```

ES modules don't load from `file://`, so the app always needs a server.

CSS is inline in `index.html`'s `<style>` block by design — there is no separate stylesheet, and re-introducing one would add back the render-blocking request it was inlined to remove.

## Architecture — model, view, controller

- **`model.js`** — data, validation and persistence; never touches the DOM, so tests import it directly. Owns the clock list: callers read it via `getClocks()` and change it only through its functions (`advance`, `decrement`, `reset`, `addClock`, `editClock`, `removeClock`), each of which saves and returns the changed clock or `null` when nothing changed.
- **`view.js`** — markup. Takes data as arguments and never imports state (only `PALETTES`); nothing runs at import time, so the pure helpers (`arcPath`, `escHtml`, `clockLabel`) are testable too.
- **`app.js`** — controller: event wiring, the dialog, wake lock, service-worker registration. UI-only state (`editMode`, `editingId`) lives here.

- **`PALETTES`** (in `model.js`) — the single source of colour truth. Each entry supplies `base`/`mid`/`empty`/`glow` in `oklch()`, plus optional behaviour flags `animated` (CSS pulse) and `sweep` (rotating arc overlay). Adding a palette is a one-object edit; the dialog swatches, the card, and the SVG all read from it. The flags are surfaced to CSS as `data-animated` / `data-sweep` attributes on `.clock-card`, the colours as inline `--c-*` properties.
- **Three render paths, and the distinction matters.** `updateClock(clock)` patches a single card for ticks — never route a tick through a re-render, because replacing the grid destroys the focused element (a keyboard user could then advance only once) and restarts every CSS transition. `render(clocks)` wraps a full rebuild in a View Transition for add/edit/delete, and returns a promise that resolves once the new grid exists — move focus onto the replacement control after it (`focusCardControl()`), since the rebuild destroyed the old one. `renderAll(clocks)` is the raw rebuild, called directly only at start-up and by the cross-window `storage` listener (a tick in another window shouldn't cross-fade this one). All interpolated user text goes through `escHtml()`.
- **Event delegation** — every listener is attached once to `#clock-grid` (or a fixed `#id`) in `initEvents()`, never to rendered cards, precisely because a rebuild destroys them. `editingId` is cleared in one place, the dialog's `close` event, which every way out (save, cancel, backdrop, Escape) passes through.

State persists as JSON under the `stubin-clocks-v1` localStorage key (`STORAGE_KEY`); the paused-animations setting has its own key (`PAUSED_KEY`). `save()` reports success or failure through `onSave()`, which drives the `#save-warning` alert. Any new endless animation must also be stopped by the `.paused` rule in the CSS (WCAG 2.2.2).

**Animation tempo is data.** The card carries `--fill` (a percentage, for the underline rule) and `--ratio` (0–1), both produced by `fillVars()` in `view.js` for `renderAll()` and `updateClock()` alike, so they can't drift. CSS derives `--breath` from `--ratio`, and _every paced animation on a card must read `--breath`_ — a hard-coded duration will beat against the others as a clock fills.

**`localStorage` is a trust boundary.** `sanitize()` clamps and coerces on load; without it an unknown palette key throws during start-up, leaving a blank page and no in-app recovery. Renaming a palette key is therefore not free — stored clocks reference keys by name, and an unrecognised one falls back to `crimson`. That's cosmetic, not data loss, and there is deliberately no migration map: add one if a rename ever needs to preserve colour for existing installs.

The `#sr-status` live region lives **outside** `#clock-grid` by necessity — inside, a rebuild would destroy it before it could announce.

**Edit mode** is purely a `body.edit-mode` class — CSS reveals the per-card controls and the FAB. Nothing is hidden from the DOM, so the players' view and the GM's view are the same markup.

## Service worker

`sw.js` uses a cache-first strategy for same-origin requests, with `ASSETS` listing the precached files. Bump `CACHE` whenever cached assets change — the `activate` handler deletes older `stubin-` caches, and stale clients otherwise keep serving the old bundle. It must never delete other cache names, because caches are shared with every site on `seetee.github.io`. Any new asset file must be added to `ASSETS`. Note the `CACHE` value and the localStorage key are unrelated namespaces that happen to share a prefix; bumping the latter would wipe users' saved clocks.

All paths in `manifest.json`, `sw.js`, and `index.html` are relative (`./`) so the app works when served from a subdirectory such as GitHub Pages. Keep them that way.

Git: Claude visible
