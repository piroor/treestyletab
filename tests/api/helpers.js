/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Common preparations of tests
export const TREE = `
  A
    B
      C
    D
  E
    F
  G
`;

// gives the name to the initial tab of the window, which is at the top
export async function nameFirstTab(t, name = 'Z') {
  const [first] = await t.tabs();
  t.ids.set(name, first.id);
}
