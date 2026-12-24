// Model: clock data, its validation and its persistence. No DOM access, so the
// tests can import it directly. Every change saves and returns the changed
// clock, or null when nothing changed.

// ── Palettes ──────────────────────────────────────────────────────────────────
export const PALETTES = {
  crimson: {
    label: 'Crimson',
    base: 'oklch(62% 0.230 14)',
    mid: 'oklch(76% 0.210 20)',
    empty: 'oklch(23% 0.052 14)',
    glow: 'oklch(62% 0.230 14 / 0.55)',
    animated: true,
  },
  venom: {
    label: 'Venom',
    base: 'oklch(60% 0.210 142)',
    mid: 'oklch(73% 0.185 132)',
    empty: 'oklch(21% 0.050 142)',
    glow: 'oklch(60% 0.210 142 / 0.55)',
    animated: true,
  },
  cypher: {
    label: 'Cypher',
    base: 'oklch(58% 0.270 302)',
    mid: 'oklch(72% 0.230 290)',
    empty: 'oklch(20% 0.060 302)',
    glow: 'oklch(58% 0.270 302 / 0.55)',
    animated: true,
  },
  ember: {
    label: 'Ember',
    base: 'oklch(68% 0.210 38)',
    mid: 'oklch(80% 0.185 52)',
    empty: 'oklch(24% 0.050 38)',
    glow: 'oklch(68% 0.210 38 / 0.55)',
    sweep: true,
  },
  frost: {
    label: 'Frost',
    base: 'oklch(76% 0.110 195)',
    mid: 'oklch(88% 0.070 195)',
    empty: 'oklch(23% 0.035 210)',
    glow: 'oklch(76% 0.110 195 / 0.50)',
    sweep: true,
  },
  iron: {
    label: 'Iron',
    base: 'oklch(65% 0.018 80)',
    mid: 'oklch(78% 0.012 80)',
    empty: 'oklch(24% 0.012 80)',
    glow: 'oklch(65% 0.018 80 / 0.35)',
  },
};

export const SEGMENT_PRESETS = [2, 4, 6, 8, 10, 12, 20];
export const MIN_SEGMENTS = 2;
export const MAX_SEGMENTS = 20;
export const MAX_NAME = 40;
export const STORAGE_KEY = 'progress-clocks-v1';
export const PAUSED_KEY = 'progress-clocks-paused';

// ── State ─────────────────────────────────────────────────────────────────────
let clocks = [];

// The live list, in display order. Callers read it; only this module changes it.
export function getClocks() {
  return clocks;
}

export function findClock(id) {
  return clocks.find(c => c.id === id) ?? null;
}

// ── Persistence ───────────────────────────────────────────────────────────────
let reportSave = () => {};

// fn(ok) runs after every save; ok is false when the browser refused to store it.
export function onSave(fn) {
  reportSave = fn;
}

function save() {
  let ok = true;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clocks));
  } catch {
    ok = false; // storage blocked or full
  }
  reportSave(ok);
}

export function load() {
  let raw;
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    raw = [];
  }
  clocks = sanitize(raw);
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// localStorage is a trust boundary: it survives across releases, is editable by
// hand, and is shared with every site on seetee.github.io. An unknown palette key
// used to throw inside init(), leaving a blank page and no way back.
export function sanitize(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(); // a duplicate id would make two cards drive one clock
  return raw.flatMap(c => {
    if (!c || typeof c !== 'object' || !c.id || typeof c.name !== 'string') return [];
    const id = String(c.id);
    if (seen.has(id)) return [];
    seen.add(id);
    const segments = clamp(Math.round(Number(c.segments)) || 6, MIN_SEGMENTS, MAX_SEGMENTS);
    return [
      {
        id,
        name: c.name.slice(0, MAX_NAME), // the form's maxlength; the card layout assumes it
        segments,
        filled: clamp(Math.round(Number(c.filled)) || 0, 0, segments),
        // hasOwn, not `in`: `in` also accepts inherited keys like "constructor"
        palette: Object.hasOwn(PALETTES, c.palette) ? c.palette : 'crimson',
      },
    ];
  });
}

// ── Paused animations ─────────────────────────────────────────────────────────
// Its own key, so the clocks' stored format stays as it is.
export function isPaused() {
  try {
    return localStorage.getItem(PAUSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setPaused(on) {
  try {
    localStorage.setItem(PAUSED_KEY, String(on));
  } catch {} // the pause still works until the page is reloaded
}

// ── Changes ───────────────────────────────────────────────────────────────────
export function advance(id) {
  const c = findClock(id);
  if (!c || c.filled >= c.segments) return null;
  c.filled++;
  save();
  return c;
}

export function decrement(id) {
  const c = findClock(id);
  if (!c || c.filled <= 0) return null;
  c.filled--;
  save();
  return c;
}

export function reset(id) {
  const c = findClock(id);
  if (!c) return null;
  c.filled = 0;
  save();
  return c;
}

export function addClock({ name, segments, palette }) {
  const c = { id: crypto.randomUUID(), name, segments, filled: 0, palette };
  clocks.push(c);
  save();
  return c;
}

// Shrinking the segment count keeps the clock no fuller than its new size.
export function editClock(id, { name, segments, palette }) {
  const c = findClock(id);
  if (!c) return null;
  c.name = name;
  c.palette = palette;
  c.segments = segments;
  c.filled = Math.min(c.filled, segments);
  save();
  return c;
}

// Returns the removed clock and where it was, so the view can refocus a neighbour.
export function removeClock(id) {
  const index = clocks.findIndex(c => c.id === id);
  if (index === -1) return null;
  const [clock] = clocks.splice(index, 1);
  save();
  return { clock, index };
}
