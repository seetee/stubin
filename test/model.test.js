import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import * as model from '../model.js';

// Node has no localStorage here: save() and load() swallow that, so load()
// doubles as "start from an empty list".
beforeEach(() => model.load());

describe('sanitize', () => {
  const ok = { id: 'a', name: 'Alarm', segments: 6, filled: 2, palette: 'frost' };

  test('keeps a valid clock as it is', () => {
    assert.deepEqual(model.sanitize([ok]), [ok]);
  });

  test('returns an empty list for anything that is not an array', () => {
    for (const raw of [null, undefined, {}, 'x', 42]) assert.deepEqual(model.sanitize(raw), []);
  });

  test('drops entries without an id or a string name', () => {
    const raw = [null, 'x', { name: 'no id' }, { id: 'b', name: 7 }, ok];
    assert.deepEqual(model.sanitize(raw), [ok]);
  });

  test('drops later entries with a duplicate id', () => {
    const out = model.sanitize([ok, { ...ok, name: 'Twin' }]);
    assert.equal(out.length, 1);
    assert.equal(out[0].name, 'Alarm');
  });

  test('clamps segments to 2–20 and defaults nonsense to 6', () => {
    const seg = s => model.sanitize([{ ...ok, segments: s }])[0].segments;
    assert.equal(seg(1), 2);
    assert.equal(seg(99), 20);
    assert.equal(seg(Number.POSITIVE_INFINITY), 20);
    assert.equal(seg('7.6'), 8);
    assert.equal(seg('lots'), 6);
  });

  test('clamps filled to 0–segments', () => {
    const fill = f => model.sanitize([{ ...ok, filled: f }])[0].filled;
    assert.equal(fill(-3), 0);
    assert.equal(fill(50), 6);
    assert.equal(fill('nope'), 0);
  });

  test('cuts names to the form maximum', () => {
    const name = 'x'.repeat(100);
    assert.equal(model.sanitize([{ ...ok, name }])[0].name.length, model.MAX_NAME);
  });

  test('falls back to crimson for unknown and inherited palette keys', () => {
    for (const palette of ['nope', 'constructor', 'toString', '__proto__', undefined]) {
      assert.equal(model.sanitize([{ ...ok, palette }])[0].palette, 'crimson', String(palette));
    }
  });

  test('stringifies numeric ids', () => {
    assert.equal(model.sanitize([{ ...ok, id: 12 }])[0].id, '12');
  });
});

describe('changes', () => {
  const add = (segments = 4) => model.addClock({ name: 'Alarm', segments, palette: 'iron' });

  test('addClock appends an empty clock with a fresh id', () => {
    const a = add();
    const b = add();
    assert.equal(a.filled, 0);
    assert.notEqual(a.id, b.id);
    assert.deepEqual(model.getClocks(), [a, b]);
  });

  test('advance stops at full and reports no change there', () => {
    const c = add(2);
    assert.equal(model.advance(c.id)?.filled, 1);
    assert.equal(model.advance(c.id)?.filled, 2);
    assert.equal(model.advance(c.id), null);
    assert.equal(c.filled, 2);
  });

  test('decrement stops at zero and reports no change there', () => {
    const c = add();
    model.advance(c.id);
    assert.equal(model.decrement(c.id)?.filled, 0);
    assert.equal(model.decrement(c.id), null);
  });

  test('reset empties the clock', () => {
    const c = add();
    model.advance(c.id);
    model.advance(c.id);
    assert.equal(model.reset(c.id)?.filled, 0);
  });

  test('editClock keeps a shrunk clock no fuller than its new size', () => {
    const c = add(8);
    for (let i = 0; i < 6; i++) model.advance(c.id);
    model.editClock(c.id, { name: 'Renamed', segments: 4, palette: 'venom' });
    assert.deepEqual(
      { name: c.name, segments: c.segments, filled: c.filled, palette: c.palette },
      { name: 'Renamed', segments: 4, filled: 4, palette: 'venom' },
    );
  });

  test('editClock keeps the fill when the clock grows', () => {
    const c = add(4);
    model.advance(c.id);
    model.editClock(c.id, { name: 'Alarm', segments: 12, palette: 'iron' });
    assert.equal(c.filled, 1);
  });

  test('removeClock returns the clock and its former position', () => {
    const a = add();
    const b = add();
    assert.deepEqual(model.removeClock(b.id), { clock: b, index: 1 });
    assert.deepEqual(model.getClocks(), [a]);
  });

  test('every change on an unknown id is a no-op returning null', () => {
    add();
    for (const fn of [model.advance, model.decrement, model.reset, model.removeClock]) {
      assert.equal(fn('missing'), null);
    }
    assert.equal(model.editClock('missing', { name: 'x', segments: 4, palette: 'iron' }), null);
    assert.equal(model.getClocks().length, 1);
  });
});

describe('storage', () => {
  // A stand-in for the browser's localStorage, removed again after each test
  const useStorage = (t, setItem) => {
    const data = new Map();
    globalThis.localStorage = {
      getItem: k => data.get(k) ?? null,
      setItem: setItem ?? ((k, v) => data.set(k, String(v))),
    };
    t.after(() => {
      delete globalThis.localStorage;
      model.onSave(() => {});
    });
  };

  test('reports a successful save, and load() reads it back', t => {
    useStorage(t);
    const results = [];
    model.onSave(ok => results.push(ok));
    const c = model.addClock({ name: 'Alarm', segments: 4, palette: 'iron' });
    model.load();
    assert.deepEqual(model.getClocks(), [c]);
    assert.deepEqual(results, [true]);
  });

  test('remembers paused animations', t => {
    useStorage(t);
    assert.equal(model.isPaused(), false);
    model.setPaused(true);
    assert.equal(model.isPaused(), true);
    model.setPaused(false);
    assert.equal(model.isPaused(), false);
  });

  test('reports a refused save and keeps the clock in memory', t => {
    useStorage(t, () => {
      throw new Error('QuotaExceededError');
    });
    const results = [];
    model.onSave(ok => results.push(ok));
    model.addClock({ name: 'Alarm', segments: 4, palette: 'iron' });
    assert.deepEqual(results, [false]);
    assert.equal(model.getClocks().length, 1);
  });
});
