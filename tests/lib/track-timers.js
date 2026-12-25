/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Test only script, loaded before the modules of a page of the addon. It tracks
// delayed tasks, so that tests can wait until the addon has nothing to do,
// instead of waiting for a fixed time. It must not change behaviors of the addon.
// Repeating timers are not tracked: they never finish.
/* global window */
(() => {
  // Delayed tasks which don't change tabs nor the sidebar, so waiting for them
  // only makes tests slower: saving of caches, and the time limit of an update
  // of successors. They are found by names of functions, so a renamed one is
  // just waited for.
  const IGNORED = ['reserveToExpireOldEntries', 'reserveToCacheTree', 'promisedUpdateWithTimeout'];

  const original = {
    setTimeout:            window.setTimeout.bind(window),
    clearTimeout:          window.clearTimeout.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    cancelAnimationFrame:  window.cancelAnimationFrame.bind(window),
  };
  const timers = new Map(); // ID => delay
  const frames = new Set();
  const tracker = window.testTimers = {
    original,
    lastFiredAt: 0,

    // Longer ones are failsafes or expirations, which would not run in the
    // period observed by tests.
    pending: maxDelay => [
      ...Array.from(timers.values()).filter(delay => delay <= maxDelay).map(delay => `timeout ${delay}`),
      ...Array.from(frames, () => 'animation frame'),
    ],
  };

  window.setTimeout = (callback, delay = 0, ...args) => {
    const stack = new Error().stack;
    if (IGNORED.some(name => stack.includes(name)))
      return original.setTimeout(callback, delay, ...args);
    const id = original.setTimeout((...args) => {
      timers.delete(id);
      tracker.lastFiredAt = Date.now();
      callback(...args);
    }, delay, ...args);
    timers.set(id, Number(delay) || 0);
    return id;
  };
  window.clearTimeout = id => {
    timers.delete(id);
    original.clearTimeout(id);
  };
  window.requestAnimationFrame = callback => {
    const id = original.requestAnimationFrame(time => {
      frames.delete(id);
      tracker.lastFiredAt = Date.now();
      callback(time);
    });
    frames.add(id);
    return id;
  };
  window.cancelAnimationFrame = id => {
    frames.delete(id);
    original.cancelAnimationFrame(id);
  };
})();
