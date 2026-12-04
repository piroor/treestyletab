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
