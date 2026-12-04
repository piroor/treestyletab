# Scenario for manual tests


## Drag and drop of tabs partially highlighted in a tree

### Setup

* Prepare tabs as:
  - A
    - B
      - C
    - D
    - E

### Test

1. Activate B.
2. Ctrl-Click on D.
3. Drag B (and D) above A.
   * Expected result: tree becomes:
     - B
     - D
     - A
       - C
       - E


# Things which cannot be tested automatically

These need real operations of the mouse on Firefox: automated tests run on
headless Firefox, and operations are emulated.

## Common setup

1. Install TST temporarily from `about:debugging`.
2. Install `tests/manual-helper/manifest.json` temporarily in the same way, for
   the scenario about APIs. Notifications from TST are logged to its console, opened
   with the "Inspect" button on `about:debugging`.

## Drag and drop of tabs with the mouse

Automated tests cover dropping with synthesized events
(`tabs-and-trees/suites/drag-and-drop.js`), but not drag sessions of Firefox.

### Setup

* Prepare tabs A, B and C in a window, without a tree.

### Test

1. Drag C and drop it on A.
   * Expected result: C is attached to A. An indicator of the drop position is
     shown while dragging.
2. Drag B and drop it above A.
   * Expected result: B is moved before A.
3. Drag A while holding Ctrl (Command on macOS), and drop it on B.
   * Expected result: the cursor shows copying from the moment it enters a tab,
     and a duplicate of A is attached to B. A is not moved.
4. Open another window with the sidebar, and drag A to a tab in its sidebar.
   * Expected result: the tree of A is moved to the window, as a child of the tab.
5. Drag a tab and drop it outside of Firefox windows.
   * Expected result: the tab is moved to a new window.
6. Drag a link on a web page, and drop it between tabs.
   * Expected result: the link is opened in a new tab at the position.
7. Start dragging a tab, and press the Esc key.
   * Expected result: nothing is changed, and the indicator disappears.

## `override-context` sent while the right button is pressed

With emulated events, the menu of the page in the sub panel is opened when the
button is released. This confirms the behavior with a real mouse.

### Setup

1. Choose "manual test" as the sub panel in the sidebar.
2. Move the pointer onto the sub panel.

### Test

1. Right-click on the sub panel.
   * Expected result: the context menu for the active tab is opened, with the
     menu commands of tabs and "item of the sub panel". The menu of the page
     ("Back", "Reload" and so on) is not opened.
2. Press the right button, wait for a second, and release it.
   * Expected result: same to the previous one.
