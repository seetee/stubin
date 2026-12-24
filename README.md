# Progress Clocks

[![license: AGPL v3](https://img.shields.io/badge/license-AGPL_v3-blue?style=flat-square)](LICENSE)
[![version](https://img.shields.io/github/v/tag/seetee/ttrpg_progress_clock?style=flat-square&label=version)](https://github.com/seetee/ttrpg_progress_clock/tags)
[![tests](https://github.com/seetee/ttrpg_progress_clock/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/seetee/ttrpg_progress_clock/actions/workflows/test.yml)
[![top language](https://img.shields.io/github/languages/top/seetee/ttrpg_progress_clock?style=flat-square)](https://github.com/seetee/ttrpg_progress_clock)
[![coded with Claude](https://img.shields.io/badge/coded_with-Claude_Code-CC785C?style=flat-square&logo=anthropic)](https://claude.ai/code)

A minimal, offline-first PWA for Game Masters running tabletop RPG sessions. **Live at [seetee.github.io/ttrpg_progress_clock](https://seetee.github.io/ttrpg_progress_clock/).**

Progress clocks are a tool popularised by _Blades in the Dark_: a circle divided into segments that fills up incrementally as a larger event unfolds — an alarm system tripping, a ritual completing, guards closing in. When the clock is full, something happens.

## Features

- **Tap** a clock to advance it one step
- **Long-press** (hold ~½ second) to undo the last step — a dim flash confirms it. In edit mode, a **−** button on each card does the same without a long-press
- **Keyboard** — Tab to a clock, then Enter or Space to advance, Backspace to step back
- **Grid view** — all active clocks visible at a glance
- **Escalating tempo** — a clock's animation is a function of how full it is. Empty, it sits near-dormant at a 7-second cycle and doesn't flash at all; at the last segment it pulses and sweeps at 1.7 seconds. Dread you can see from across the table without reading the numbers.
- **Pause animations** — a pause button in edit mode stills every clock, in all open windows, and is remembered
- **6 colour palettes** in OKLCH — Crimson, Venom and Cypher pulse; Ember and Frost sweep; Iron stays still
- **Segment presets** matching standard TTRPG dice: d2, d4, d6, d8, d10, d12, d20, or any custom value from 2–20
- **Hidden config** — a discreet pencil icon (bottom-left) toggles edit mode; players only see clocks
- **Second screen** — open the app in another window or tab (say, on a projector for the players) and both stay in step
- **Screen Wake Lock** — the display stays on during sessions
- **Fully offline** — service worker caches all assets after first load
- **Installable** — add to home screen on any device
- All state saved in `localStorage`; no accounts, no server. If the browser refuses to save, a warning says so

## Usage

Serve the folder with any static file server and open <http://localhost:8000/>:

```bash
python3 -m http.server
```

The app is built from native ES modules, which browsers refuse to load from `file://`, so opening `index.html` straight from disk shows a blank page.

To edit clocks (add, rename, step back, reset, delete): tap the **✏ pencil icon** bottom-left to enter edit mode. Tap again to hide the controls before showing the screen to your players.

## Testing

The model and the pure view helpers have unit tests on Node's built-in runner (Node 22 or later), and Biome checks formatting and lint:

```bash
npm install   # once: installs the pinned linter, the only dev dependency
npm test
npx biome check .
```

GitHub Actions runs the same two checks on every pull request and every push to `main`; a pull request can't be merged until they pass.

Interaction is checked by hand, in a served copy:

1. In edit mode, add a clock, then edit and delete it with the keyboard alone; focus must stay on a visible control throughout.
2. Tap a clock to advance it, long-press to step back; right-click and press-drag-away must not tick. Two fingers on two clocks tick both.
3. Tab to a clock: Enter or Space advances it once, even when held; Backspace steps back.
4. In edit mode, each card's **−** button steps it back and the change is announced.
5. With a screen reader, a focused clock reads its name, its count, and the hint about stepping back.
6. Empty segments are clearly outlined in every palette, in a dim room too.
7. With two tabs open, a tick in one appears in the other, and keyboard focus stays where it was.
8. Reload offline (DevTools → Network → Offline): the app still loads.
9. In a high-contrast (forced colours) theme, the chosen segment count, colour and edit mode stand out.
10. In edit mode, the pause button stops all movement, also after a reload and in a second tab.

## License

[GNU Affero General Public License v3.0](LICENSE).

## Inspiration and references

- [Progress Clocks — Blades in the Dark](https://bladesinthedark.com/progress-clocks)
- [VTT Progress Clocks by GM Lazarus](https://gm-lazarus.itch.io/vtt-progress-clocks)
- [Reddit thread on progress clock tools](https://www.reddit.com/r/rpg/comments/1ahefvj/comment/konkouc/)
- [npc](https://github.com/seetee/npc) — the session overlay this app's cold-glass surfaces and scanline field are lifted from

## Design

Warm phosphor on cold machined glass, by way of the [npc](https://github.com/seetee/npc) overlay — a bit Ninth World. Surfaces sit at one hue and everything lit sits at another, so the clock palettes read as illuminated rather than painted. Clock names are set in a condensed grotesque and treated as signage: this is an instrument read across a table in dim light, not a document.

## Technical notes

Vanilla HTML, CSS, and JavaScript as native ES modules — no build step, no framework, no runtime dependencies. `model.js` holds the clocks and their storage, `view.js` turns them into markup, and `app.js` wires events between the two. All colours are defined in `oklch()`.

Ticking a clock patches that one card in place rather than re-rendering the grid, so keyboard focus survives and CSS transitions can actually run. Each clock is a real `<button>` inside a real list, described by a shared hint that explains how to step back, with changes announced through a live region.

Uses registered custom properties (`@property`), View Transitions, invoker commands, and `@starting-style` — all Baseline. Animations respect `prefers-reduced-motion` and can be paused. WCAG AA contrast throughout, checked against the brightest point of the background rather than its average: text at 4.5:1 or more, and clock segments outlined in their palette colour at 3.8:1 or more, so an empty segment stays visible against the card.
