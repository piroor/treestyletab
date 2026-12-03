// Test only module, injected into a copy of webextensions/tests/runner.html.
// It passes results to run.js via storage.sync.

let lastId = 0;

const truncate = (value, length) => value === undefined ? null : String(value).slice(0, length);

window.addEventListener('test-report', event => {
  const { type, name, message, expected, actual, stack } = event.detail;
  const id = String(++lastId).padStart(6, '0');
  browser.storage.sync.set({
    [`testreport:${id}`]: {
      type,
      name:     name || null,
      message:  truncate(message, 500),
      expected: truncate(expected, 1500),
      actual:   truncate(actual, 1500),
      stack:    truncate(stack, 1000),
    },
  });
});
