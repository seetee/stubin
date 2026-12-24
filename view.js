// View: turns clock data into markup. Takes data as arguments and never imports
// state. Nothing runs at import time, so the tests can load the pure helpers.
import { PALETTES } from './model.js';

// ── SVG clock geometry ────────────────────────────────────────────────────────
const CX = 50;
const CY = 50;
const OR = 46;
const IR = 28;

function polar(r, deg) {
  const rad = (deg - 90) * (Math.PI / 180);
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) };
}

function fmt(n) {
  return Math.round(n * 1000) / 1000;
}

// One ring segment from startDeg to endDeg, clockwise from 12 o'clock.
export function arcPath(startDeg, endDeg) {
  const s = polar(OR, startDeg);
  const e = polar(OR, endDeg);
  const si = polar(IR, endDeg);
  const ei = polar(IR, startDeg);
  const lg = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M${fmt(s.x)} ${fmt(s.y)}`,
    `A${OR} ${OR} 0 ${lg} 1 ${fmt(e.x)} ${fmt(e.y)}`,
    `L${fmt(si.x)} ${fmt(si.y)}`,
    `A${IR} ${IR} 0 ${lg} 0 ${fmt(ei.x)} ${fmt(ei.y)}`,
    'Z',
  ].join(' ');
}

export function escHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

// Returns raw text. Callers escape only when interpolating into markup —
// setAttribute() takes it as-is, and escaping there would double-encode.
export function clockLabel(c) {
  return `${c.name}, ${c.filled} of ${c.segments} filled`;
}

function clockButton(clock) {
  const { segments, filled, palette: palKey } = clock;
  const pal = PALETTES[palKey];
  // Gap between segments in degrees. Each segment's 1-unit outline (see the
  // .seg-* CSS) eats half a unit into the gap on both sides, so this is wider
  // than the gap you see: ~1.9 units remain at the inner edge for 6 segments.
  const GAP = Math.max(4, Math.min(6, (360 / segments) * 0.12));
  const span = 360 / segments;

  let paths = '';
  for (let i = 0; i < segments; i++) {
    const start = i * span + GAP / 2;
    const end = (i + 1) * span - GAP / 2;
    const cls = i < filled ? 'seg-f' : 'seg-e';
    paths += `<path d="${arcPath(start, end)}" class="${cls}"/>`;
  }

  const vars = `--c-base:${pal.base};--c-mid:${pal.mid};--c-empty:${pal.empty};--c-glow:${pal.glow}`;
  const sweep = pal.sweep
    ? `<circle class="sweep-arc" cx="${CX}" cy="${CY}" r="${(OR + IR) / 2}" fill="none" stroke="var(--c-mid)" stroke-width="${OR - IR}" stroke-dasharray="28 ${Math.PI * (OR + IR) - 28}" stroke-linecap="round" opacity="0.38"/>`
    : '';

  // A real <button> carries the name, state and keyboard behaviour; the SVG is
  // decoration. #clock-hint (in index.html) explains how to step back.
  // The completion ring is always present so updateClock() only toggles classes,
  // never adds or removes nodes; CSS hides it unless the card is .is-complete.
  return `<button type="button" class="clock-btn"
     aria-label="${escHtml(clockLabel(clock))}"
     aria-describedby="clock-hint"><svg class="clock-svg"
     viewBox="0 0 100 100"
     aria-hidden="true"
     focusable="false"
     style="${vars}"><circle class="complete-ring" cx="${CX}" cy="${CY}" r="48"/>${paths}${sweep}<circle class="clock-center" cx="${CX}" cy="${CY}" r="${IR - 5}"/><text class="clock-text" x="${CX}" y="${CY}">${filled}/${segments}</text></svg></button>`;
}

// --fill and --ratio drive the underline rule and the animation tempo; both
// renderAll() and updateClock() go through here so the two can't drift.
function fillVars(c) {
  return {
    '--fill': `${fmt((c.filled / c.segments) * 100)}%`,
    '--ratio': `${fmt(c.filled / c.segments)}`,
  };
}

const ICONS = {
  decrement: 'M5 11h14v2H5z',
  reset:
    'M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z',
  edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  delete: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
};

function controlButton(action, label, name) {
  return `<button type="button" class="btn-icon btn-${action}" data-action="${action}" aria-label="${label} ${escHtml(name)}" title="${label}"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="${ICONS[action]}"/></svg></button>`;
}

// ── Rendering ─────────────────────────────────────────────────────────────────
export function renderAll(clocks) {
  document.getElementById('empty-state').hidden = clocks.length > 0;

  document.getElementById('clock-grid').innerHTML = clocks
    .map(c => {
      const pal = PALETTES[c.palette];
      const done = c.filled === c.segments;
      const fill = Object.entries(fillVars(c))
        .map(([k, v]) => `${k}:${v}`)
        .join(';');
      return `<li
        class="clock-card${done ? ' is-complete' : ''}"
        data-id="${escHtml(c.id)}"
        data-animated="${pal.animated || false}"
        data-sweep="${pal.sweep || false}"
        style="--c-glow:${pal.glow};--c-base:${pal.base};--c-empty:${pal.empty};${fill}"
      >${clockButton(c)}<h2 class="clock-name">${escHtml(c.name)}</h2><div class="card-controls" role="group" aria-label="Controls for ${escHtml(c.name)}">${controlButton('decrement', 'Step back', c.name)}${controlButton('reset', 'Reset', c.name)}${controlButton('edit', 'Edit', c.name)}${controlButton('delete', 'Delete', c.name)}</div></li>`;
    })
    .join('');
}

// Patch one card in place. Ticking must not go through renderAll(): replacing the
// grid destroys the focused element (so a keyboard user could only ever advance
// once) and restarts every CSS transition from scratch.
export function updateClock(c) {
  const card = document.querySelector(`.clock-card[data-id="${CSS.escape(c.id)}"]`);
  if (!card) return;

  const svg = card.querySelector('.clock-svg');
  svg.querySelectorAll('path').forEach((p, i) => {
    p.classList.toggle('seg-f', i < c.filled);
    p.classList.toggle('seg-e', i >= c.filled);
  });
  svg.querySelector('.clock-text').textContent = `${c.filled}/${c.segments}`;
  card.querySelector('.clock-btn').setAttribute('aria-label', clockLabel(c));

  for (const [k, v] of Object.entries(fillVars(c))) card.style.setProperty(k, v);
  card.classList.toggle('is-complete', c.filled === c.segments);

  announce(`${c.name}, ${c.filled} of ${c.segments}${c.filled === c.segments ? ', complete' : ''}`);
}

// Cards genuinely appearing/disappearing (add, edit, delete) get a cross-fade.
// Ticking never comes through here — updateClock() patches in place instead.
// Resolves once the new grid is in the DOM, so callers can move focus into it.
export function render(clocks) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    renderAll(clocks);
    return Promise.resolve();
  }
  return document.startViewTransition(() => renderAll(clocks)).updateCallbackDone;
}

// A rebuild destroys the focused control; move focus to its replacement, or
// to the add button when the card is gone.
export function focusCardControl(id, selector) {
  const el = id && document.querySelector(`.clock-card[data-id="${CSS.escape(id)}"] ${selector}`);
  (el || document.getElementById('add-btn')).focus();
}

// #sr-status lives outside #clock-grid, so a rebuild can't destroy it mid-announcement.
export function announce(msg) {
  document.getElementById('sr-status').textContent = msg;
}

// Stays up until a save succeeds. Set only on change: rewriting the same text
// would make screen readers repeat the alert on every tick.
export function showSaveWarning(failed) {
  const el = document.getElementById('save-warning');
  const msg = failed
    ? 'Not saved: the browser refused to store your clocks. Changes will be lost when you close or reload this page.'
    : '';
  if (el.textContent !== msg) el.textContent = msg;
}

// The dim flash that confirms a long-press step back.
export function flashDecrement(svg) {
  svg.classList.add('dec-flash');
  svg.addEventListener('animationend', () => svg.classList.remove('dec-flash'), { once: true });
}

export function applyEditMode(on) {
  document.body.classList.toggle('edit-mode', on);
  document.getElementById('edit-toggle').setAttribute('aria-pressed', String(on));
}

export function applyPaused(on) {
  document.body.classList.toggle('paused', on);
  document.getElementById('pause-toggle').setAttribute('aria-pressed', String(on));
}

// The dialog's segment chips and palette swatches, built once from the model's data.
export function renderDialogOptions(presets, defaultSegments) {
  document.getElementById('segment-chips').innerHTML = `${presets
    .map(
      n => `
    <label class="chip">
      <input type="radio" name="segments" value="${n}"${n === defaultSegments ? ' checked' : ''}>
      <span>${n}</span>
    </label>`,
    )
    .join('')}
    <label class="chip">
      <input type="radio" name="segments" value="custom">
      <span>Custom</span>
    </label>`;

  document.getElementById('palette-grid').innerHTML = Object.entries(PALETTES)
    .map(
      ([key, p], i) => `
    <label class="palette-option"${p.animated ? ' data-animated' : ''}
           style="--c-base:${p.base};--c-mid:${p.mid};--c-empty:${p.empty};--c-glow:${p.glow}">
      <input type="radio" name="palette" value="${key}"${i === 0 ? ' checked' : ''}>
      <span class="palette-swatch" aria-hidden="true"></span>
      <span class="palette-label">${p.label}</span>
    </label>`,
    )
    .join('');
}
