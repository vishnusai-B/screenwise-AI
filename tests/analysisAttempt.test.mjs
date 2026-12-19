import assert from 'node:assert/strict';
import test from 'node:test';
import { startAnalysisAttempt } from '../utils/analysisAttempt.ts';

function attempt(t) {
  const pending = Promise.withResolvers();
  const events = [];
  let signal;
  const cancel = startAnalysisAttempt({
    request: (requestSignal) => { signal = requestSignal; return pending.promise; },
    onSlow: () => events.push('slow'),
    onSuccess: (value) => events.push(value),
    onError: (error) => events.push(error.message),
  });
  t.after(cancel);
  return { pending, events, cancel, signal };
}

test('a delayed response produces one slow hint, then one result', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const a = attempt(t);
  t.mock.timers.tick(11_999);
  assert.deepEqual(a.events, []);
  t.mock.timers.tick(1);
  t.mock.timers.tick(60_000);
  assert.deepEqual(a.events, ['slow']);
  a.pending.resolve('result');
  await a.pending.promise;
  assert.deepEqual(a.events, ['slow', 'result']);
});

test('fast completion clears the slow hint', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const a = attempt(t);
  a.pending.resolve('result');
  await a.pending.promise;
  t.mock.timers.tick(60_000);
  assert.deepEqual(a.events, ['result']);
});

test('an error is reported and a fresh attempt has its own timer', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const a = attempt(t);
  t.mock.timers.tick(11_000);
  a.pending.reject(new Error('timeout'));
  await assert.rejects(a.pending.promise);
  const b = attempt(t);
  t.mock.timers.tick(1_000);
  assert.deepEqual(a.events, ['timeout']);
  assert.deepEqual(b.events, []);
  t.mock.timers.tick(11_000);
  assert.deepEqual(b.events, ['slow']);
  b.pending.resolve('retried');
  await b.pending.promise;
  assert.deepEqual(b.events, ['slow', 'retried']);
});

test('cancel/unmount ignores late results or errors, even during a new attempt', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const a = attempt(t);
  a.cancel();
  assert.ok(a.signal.aborted);
  const b = attempt(t);
  b.cancel();
  const c = attempt(t);
  a.pending.resolve('stale');
  b.pending.reject(new Error('stale failure'));
  await Promise.allSettled([a.pending.promise, b.pending.promise]);
  t.mock.timers.tick(12_000);
  assert.deepEqual(a.events, []);
  assert.deepEqual(b.events, []);
  assert.deepEqual(c.events, ['slow']);
  c.pending.resolve('current');
  await c.pending.promise;
  assert.deepEqual(c.events, ['slow', 'current']);
});
