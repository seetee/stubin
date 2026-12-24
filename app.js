// Controller: wires DOM events to model changes and view updates.
import * as model from './model.js';
import * as view from './view.js';

const DEFAULT_SEGMENTS = 6;
const LONG_PRESS_MS = 520;

let editMode = false;
let editingId = null; // id of the clock the dialog is editing; null when adding

// ── Ticking: tap = advance, long-press = decrement ────────────────────────────
function advance(id) {
  const c = model.advance(id);
  if (!c) return;
  view.updateClock(c);
  navigator.vibrate?.(30);
}

function decrement(id) {
  const c = model.decrement(id);
  if (!c) return;
  view.updateClock(c);
  navigator.vibrate?.([20, 40, 20]);
}

// Long-press timers by pointerId, so two fingers on two clocks don't share one.
const presses = new Map();

function startPress(pointerId, id, svg) {
  const timer = setTimeout(() => {
    presses.delete(pointerId);
    view.flashDecrement(svg);
    decrement(id);
  }, LONG_PRESS_MS);
  presses.set(pointerId, timer);
}

// Returns whether the press was still pending, i.e. had not become a long-press.
function endPress(pointerId) {
  clearTimeout(presses.get(pointerId));
  return presses.delete(pointerId);
}

// ── Card action buttons ───────────────────────────────────────────────────────
function handleCardAction(action, id) {
  if (action === 'delete') {
    const c = model.findClock(id);
    if (!c || !confirm(`Delete “${c.name}”?`)) return;
    const { clock, index } = model.removeClock(id);
    view.announce(`${clock.name} deleted`);
    // Land on the delete button of whichever card slid into its place
    const clocks = model.getClocks();
    view
      .render(clocks)
      .then(() =>
        view.focusCardControl((clocks[index] ?? clocks[index - 1])?.id, '[data-action="delete"]'),
      );
  }
  // The visible alternative to long-press and Backspace, for anyone who can use neither
  if (action === 'decrement') decrement(id);
  if (action === 'reset') {
    const c = model.reset(id);
    if (c) view.updateClock(c);
  }
  if (action === 'edit') {
    editingId = id;
    openDialog(model.findClock(id));
  }
}

// ── Dialog ────────────────────────────────────────────────────────────────────
function openDialog(clock = null) {
  const form = document.getElementById('clock-form');
  const custom = document.getElementById('f-custom');

  form.reset();
  document.getElementById('dialog-heading').textContent = clock ? 'Edit Clock' : 'Add Clock';
  document.getElementById('dialog-submit').textContent = clock ? 'Save' : 'Add Clock';

  const segments = clock?.segments ?? DEFAULT_SEGMENTS;
  const preset = model.SEGMENT_PRESETS.includes(segments) ? String(segments) : 'custom';
  form.querySelector(`input[name="segments"][value="${preset}"]`).checked = true;
  custom.hidden = preset !== 'custom';
  if (preset === 'custom') custom.value = segments;

  const palette = clock?.palette ?? 'crimson';
  form.querySelector(`input[name="palette"][value="${palette}"]`).checked = true;
  form.elements.name.value = clock?.name ?? '';

  // showModal() focuses the name field through its autofocus attribute
  document.getElementById('clock-dialog').showModal();
}

// Show the browser's own validation bubble with a custom message, then clear
// the error so the field is valid again as soon as the user edits it.
function rejectField(input, msg) {
  input.setCustomValidity(msg);
  input.reportValidity();
  input.setCustomValidity('');
}

// Reads and validates the form; returns the clock fields, or null after
// showing the user what is wrong.
function readForm(form) {
  const name = form.elements.name.value.trim();
  // `required` alone passes a name of only spaces, so check the trimmed value
  if (!name) {
    rejectField(form.elements.name, 'Enter a name');
    return null;
  }

  const segRaw = form.elements.segments.value;
  const custom = document.getElementById('f-custom');
  const segments = Number(segRaw === 'custom' ? custom.value : segRaw);
  if (
    !Number.isInteger(segments) ||
    segments < model.MIN_SEGMENTS ||
    segments > model.MAX_SEGMENTS
  ) {
    rejectField(custom, `Enter a whole number from ${model.MIN_SEGMENTS} to ${model.MAX_SEGMENTS}`);
    return null;
  }

  const palette = form.elements.palette.value || 'crimson';
  return { name, segments, palette };
}

function handleDialogSubmit(e) {
  e.preventDefault();
  const fields = readForm(e.currentTarget);
  if (!fields) return;

  // Close first: everything outside an open modal is inert, so screen readers
  // would miss the announcement and any save warning. `close` clears editingId.
  const editedId = editingId;
  document.getElementById('clock-dialog').close();
  if (editedId) {
    model.editClock(editedId, fields);
  } else {
    model.addClock(fields);
    view.announce(`${fields.name} added`);
  }

  // Closing returns focus to the opener; for Edit that button is about to be
  // replaced, so focus its successor once the rebuild lands. The FAB survives.
  const rendered = view.render(model.getClocks());
  if (editedId) rendered.then(() => view.focusCardControl(editedId, '[data-action="edit"]'));
}

// ── Wake Lock (keep screen on) ────────────────────────────────────────────────
async function acquireWakeLock() {
  try {
    await navigator.wakeLock?.request('screen');
  } catch {
    // Denied (low battery, hidden tab): the screen may sleep, nothing else breaks
  }
}

// ── Event wiring ──────────────────────────────────────────────────────────────
// Everything is delegated from fixed elements, because renderAll() replaces cards.
function initEvents() {
  const grid = document.getElementById('clock-grid');
  const dialog = document.getElementById('clock-dialog');

  // The clock under an event, as [button, its clock id], or [] when there is none.
  const clockAt = el => {
    const btn = el.closest('.clock-btn');
    const id = btn?.closest('.clock-card')?.dataset.id;
    return id ? [btn, id] : [];
  };

  grid.addEventListener('pointerdown', e => {
    const [btn, id] = clockAt(e.target);
    if (!btn || e.button !== 0) return; // right/middle click must not tick
    btn.setPointerCapture(e.pointerId);
    e.preventDefault(); // no text selection or emulated mouse events during long-press
    startPress(e.pointerId, id, btn.querySelector('.clock-svg'));
  });

  grid.addEventListener('pointerup', e => {
    const pending = endPress(e.pointerId);
    const [btn, id] = clockAt(e.target);
    if (!btn || !pending) return;
    // Capture routes the release here even off the clock; dragging away cancels.
    if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.clock-btn') === btn) advance(id);
  });

  grid.addEventListener('pointercancel', e => endPress(e.pointerId));

  // Enter and Space activate the native button, which arrives as a click (below).
  // A held Enter repeats that activation, so repeats are swallowed. Backspace steps back.
  grid.addEventListener('keydown', e => {
    const [btn, id] = clockAt(e.target);
    if (!btn) return;
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    else if (e.key === 'Backspace') {
      e.preventDefault();
      decrement(id);
    }
  });

  // Prevent context menu from interrupting long-press on touch
  grid.addEventListener('contextmenu', e => {
    if (e.target.closest('.clock-btn')) e.preventDefault();
  });

  grid.addEventListener('click', e => {
    // Keyboard and assistive-technology activation arrive as a click with
    // detail 0 and no pointer events; pointer taps were handled on pointerup.
    const [clock, id] = clockAt(e.target);
    if (clock) {
      if (e.detail === 0) advance(id);
      return;
    }
    // Card action buttons. DevTools flags this listener as "clickable elements must
    // be focusable" — a false positive: it only acts on the real <button>s inside cards.
    const btn = e.target.closest('[data-action]');
    const card = btn?.closest('.clock-card');
    if (card) handleCardAction(btn.dataset.action, card.dataset.id);
  });

  document.getElementById('edit-toggle').addEventListener('click', () => {
    editMode = !editMode;
    view.applyEditMode(editMode);
  });

  document.getElementById('pause-toggle').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    model.setPaused(on);
    view.applyPaused(on);
  });

  document.getElementById('add-btn').addEventListener('click', () => openDialog());

  // Picking "Custom" reveals the number field and moves focus to it
  document.getElementById('segment-chips').addEventListener('change', e => {
    const custom = document.getElementById('f-custom');
    const isCustom = e.target.value === 'custom';
    custom.hidden = !isCustom;
    if (isCustom) custom.focus();
  });

  document.getElementById('clock-form').addEventListener('submit', handleDialogSubmit);

  // Padding lives on the form, so a click whose target is the dialog itself
  // landed on the backdrop. Not closedby="any": Firefox passes backdrop touches
  // through to the clocks behind (https://bugzil.la/2022750).
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });

  // Every way out (save, cancel, backdrop, Escape) ends here.
  dialog.addEventListener('close', () => {
    editingId = null;
  });

  // Another tab or window saved (e.g. a GM window driving a player display):
  // adopt its clocks, or this window's stale copy overwrites them on its next save.
  // key is null when storage was cleared entirely. renderAll(), not render():
  // a tick elsewhere shouldn't cross-fade this window.
  window.addEventListener('storage', e => {
    if (e.key === null || e.key === model.PAUSED_KEY) view.applyPaused(model.isPaused());
    if (e.key !== null && e.key !== model.STORAGE_KEY) return;
    // The rebuild destroys the focused control, so put focus back on its replacement
    const focused = document.activeElement;
    const id = focused?.closest('.clock-card')?.dataset.id;
    const action = focused?.dataset.action;
    model.load();
    view.renderAll(model.getClocks());
    if (id) view.focusCardControl(id, action ? `[data-action="${action}"]` : '.clock-btn');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') acquireWakeLock();
  });
}

// ── Init ──────────────────────────────────────────────────────────────────────
// Module scripts run after the document is parsed, so no DOMContentLoaded wait.
model.load();
model.onSave(ok => view.showSaveWarning(!ok));
view.renderDialogOptions(model.SEGMENT_PRESETS, DEFAULT_SEGMENTS);
view.renderAll(model.getClocks());
view.applyEditMode(editMode);
view.applyPaused(model.isPaused());
initEvents();
acquireWakeLock();
navigator.serviceWorker?.register('sw.js').catch(() => {});
