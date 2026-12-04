// Prints the number of tests to be run by "make test", with the record in
// TEST_RESULTS_DIR. CI uses this to skip the build when there is no test to run.

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadPendingTests } from './runner.js';

// suites run by "make test"
const SUITES = ['tabs-and-trees', 'sync', 'api'];

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let count = 0;
for (const suite of SUITES) {
  const { tests } = await loadPendingTests(path.join(root, suite, 'suites'));
  console.error(`${suite}: ${tests.length} test(s) to be run`);
  count += tests.length;
}
console.log(count);
