# History

 - trunk/HEAD
   * Add tabs to the end of a collapsed tab group, when they are dropped on its "+N" item.
   * Fix that a closed tree could be restored with a broken structure, when it was restored together by restoring one of its tabs, and that its first tab was not activated then.
   * Fix that a failure to open a tab (like in a removed container, or with a URL Firefox does not allow) broke the following operations, like tabs opened next ignoring their openers, or restoration or grouping stopping halfway. Now an error is printed on the error console, and the state is recovered as if opening of the failed tab was never requested.
   * Fix that Tree Style Tab kept trying to move tabs forever, when their order could not be applied to the tab bar of Firefox (like after a pinned tab was unpinned just after it was moved). Now it gives up after some retries with an error on the error console, and follows the order of the tab bar.
   * Fix that the rest of closed tabs were not restored in their tree, when one of them was closed while they were being restored together.
   * Fix that a tab you closed while closed tabs were being restored together was opened again.
   * Fix that some tabs could stay hidden without any collapsed parent tab, after some members of a collapsed tree were moved without others.
   * Fix that the tree could stay not fixed up, when a tab was moved by others to the same position where Tree Style Tab had moved it before.
   * Fix that a split view could be placed at a wrong position and the tree could stay not fixed up later, after Tree Style Tab moved it forward or moved other tabs into it.
   * Fix that the tree could be broken after multiple tabs were moved together in the window, because the moves were treated as ones by others.
   * Fix that nothing happened when a tab group was dropped on a pinned tab. Like on Firefox, it is now moved to the top of unpinned tabs.
   * Fix that preview images on the options page were shown at wrong positions in right-to-left languages.
   * Fix that trees on group tabs could not be scrolled with the mouse wheel in right-to-left languages.
   * Fix that images of themes for the other side of the window were used for the sidebar in right-to-left languages.
   * Fix that images of themes for the other side of the window could be used with the "auto" position of the sidebar, and they were not updated on changes of the position until reloading.
   * Fix that contents put over tabs by other addons or custom styles could be placed at wrong positions after the position of the sidebar was changed, until the sidebar was reloaded.
   * Fix that the appearance of the sidebar was broken after "Keep appearance for Regular Side" was chosen in the confirmation about the position of the sidebar.
   * Fix that the area of the scrollbar, which shows the hidden scrollbar and shifts tabs for it, was at the opposite side of the sidebar in right-to-left languages.
   * Fix that shortcuts to collapse or expand trees with left and right keys (like Alt+Shift+Left) worked in the opposite direction in right-to-left languages.
   * Fix that tabs were duplicated when closed tabs were restored together, like by restoring one tab of a closed tree.
   * Fix that opening of a tab by TST stayed unfinished, when the tab was closed just after it was created.
   * Fix that a tab opened by others just after TST opened a tab could be placed ignoring its opener, and that the next opened tab could be treated so also after a tab was closed immediately after it was opened.
   * Fix that opening of tabs by TST could stay unfinished, when tabs were moved again just after another move, and that the order of tabs could be no longer synchronized after a failure.
   * Fix that the sidebar could stay blocked after closed tabs were restored, like when a new tab was opened at the same time.
   * Fix that tabs could be no longer reloaded by commands like "Reload Tree", after tabs were closed while being reloaded or waiting for it.
   * Fix that parent-child relations between tabs could be lost, when some members of a tree were operated without others (like moving, copying or grouping selected tabs). Now each of them becomes a child of its nearest ancestor among them.
   * Fix that multiple tabs duplicated or reopened in a container were placed in reverse order, when they are configured to be placed as siblings.
   * Fix that the focus was moved to the opposite direction by left and right arrow keys on buttons of dialogs, on macOS and Linux.
   * Fix that context menus and submenus were placed at wrong positions around edges of the sidebar in right-to-left languages, like a submenu covering its parent menu.
   * Fix that the next opened tab could be placed at a wrong position, after a closed parent tab was replaced with a group tab.
   * Fix that an empty tab was left in the new window, when only inactive tabs were moved or duplicated into a new window.
   * Fix that openers of tabs opened next were ignored, after tabs failed to be duplicated or moved to another window. Also fix that the tree was not fixed up, when the original tab was moved to the window after it was duplicated there.
   * Fix that a pinned tab was not moved, when it was dropped onto the middle of another pinned tab with a bundled group tab. It is now moved before or after the pinned tab. Tabs dragged from the tab bar of Firefox to the middle of a pinned tab are also placed by the drop position, like ones dragged in the sidebar.
   * Fix that tabs newly created in the area of pinned tabs were not pinned: copies of pinned tabs made by dragging with the Ctrl key (the Command key on macOS), which were even left in the source window when dragged from another window, and tabs dragged from another profile.
   * Fix that a pinned tab was unpinned, when it was dropped above pinned tabs in a window without visible unpinned tabs (a tab of another window was not even moved), or when a pinned tab of another window was dropped into the area to pin tabs.
   * Fix that a tab was modified without being moved, when it was dragged from the tab bar of Firefox to the sidebar of a window of the other kind (private or not): a tab dropped on a group header was removed from its group, and a pinned tab dropped on a tab in a group was unpinned.
   * Fix that both pinned and unpinned tabs could be moved together by dragging selected tabs. Now only tabs of the same kind as the grabbed one are dragged and others are unselected, like on Firefox.
   * Fix that a tab dragged from the tab bar of Firefox to the sidebar was opened as a new tab instead of being moved, when its URL has a port number. Also a tab of another port is no longer moved for a URL without a port number.
   * Fix that a pinned tab dragged from the tab bar of Firefox was not moved out of the area of pinned tabs, and a tab dragged into the area was not pinned.
   * Fix that a tab group of another window dropped into the middle of a tab group or a tree could be placed either above or below it.
   * Fix that a tab group could be moved to a distant position or not moved at all, when it was dropped on the boundary with another tab group (like the top edge of a group header, the bottom edge of the last tab of a group, or the "+N" item of a collapsed group).
   * Fix that moving a tab group on the tab bar was ignored after the group was dropped on its own header in the sidebar.
   * Fix that the dropped tab was removed from the tab group created by dropping it onto another tab, when the next tab was in another group.
   * Fix that tabs dropped on a blank area of the sidebar next to a tab group could be put into the group or a new group, or not moved from another window.
   * Fix that a tree moved from another window into the area of pinned tabs could keep parent-child relations among the pinned tabs.
   * Fix that copying tabs by dragging with the Ctrl key (the Command key on macOS) into or out of the area of pinned tabs pinned or unpinned the original tabs.
   * Fix that copying tabs by dragging with the Ctrl key (the Command key on macOS) into or out of a tab group also moved the original tabs into or out of the group.
   * Fix that nothing happened when a tab group was dropped on a blank area of the sidebar.
   * Fix that tabs could be misordered or moved into wrong tab groups, when a tab group containing trees was moved to another window. (regression at 4.4.10) ([#4012](https://github.com/piroor/treestyletab/issues/4012))
   * Fix that the sidebar of the source window stayed blocked, when a tree was dragged from another window and dropped into a tab group (the tree could also be lost), or a tree in a tab group was dropped out of any group in another window. ([#4011](https://github.com/piroor/treestyletab/issues/4011))
   * Fix that dropping tabs could do nothing or stop halfway, when one of the related tabs or tab groups was closed or ungrouped while they were being dragged or dropped.
   * API: Fix that `move-to-start` and `move-to-end` APIs could make a broken tree, when a child tab was given before its parent or separated from it by other tabs. Now such a child is detached from the parent.
   * API: Fix the order of tabs returned by `reopen-in-container`, which was reversed.
   * API: Fix `get-tree-structure` for tabs given without some of their ancestors: each of them is now reported as a child of its nearest given ancestor, instead of a tab without parent.
 - 4.5.2 (2026.12.21)
   * Follow the latest Firefox for the appearance of tabs and related elements with the Nova style.
   * Follow the latest Firefox for the look of the badge on the sound button of pinned tabs (playing, muted and blocked states) and the icon of sticky tabs, with the Proton, Photon and Sidebar styles.
   * Adjust the width to shift tabs aside for the scrollbar automatically.
   * Fix missing border at the top of the active tab in inactive windows with the Sidebar style.
   * Fix drag and drop onto sticky tabs shown at the edges of the tab bar, which didn't attach dropped tabs as children and inserted them before or after the sticky tab.
   * Don't apply light colors to the sidebar in a dark window, when the theme of the browser has both light and dark variants. ([#4010](https://github.com/piroor/treestyletab/issues/4010))
   * Fix background images of browser themes on sticky tabs, which were not seamlessly connected to the background of the sidebar with the Proton style, and slightly shifted with the Nova style without themes.
   * API: Improve performance of requests specifying tabs without a window, like `get-tree` with `tab`, with many tabs.
   * API: Fix `add-tab-state` which added no state when the states to add were given as `states` instead of `state`. (regression at 4.5.0)
 - 4.5.1 (2026.12.10)
   * Reduce memory usage with many tabs, by sharing identical favicon data.
   * Open the sidebar faster with many tabs.
   * Improve startup performance with many tabs.
   * Improve performance on opening or restoring many tabs at once.
   * Improve startup performance with many tabs, when the optional `<all_urls>` permission is granted.
   * Keep the tooltip with a collapsed tree shown while the pointer moves from the tab to the tooltip, as designed.
   * Don't scroll the area for pinned tabs needlessly after the sidebar is reloaded, when the active pinned tab is already visible.
   * Fix misplaced tabs opened from pinned tabs one by one: they could be placed in wrong order, or left out of the group of tabs from the pinned tab.
   * Activate a loaded sibling tab at first, to avoid unloaded tabs to be activated on closing the active tab.
   * Fix wrong styles of overflowed tab labels after titles are changed: long labels could be shown without fading out, and short ones could be shown as overflowed.
 - 4.5.0 (2026.12.7)
   * Improve reliability of the feature to send tabs to other devices. (**Note: tabs cannot be sent to or received from older versions of TST, because the data format is changed.**)
   * Fix "send to all devices" which worked only sometimes.
   * Fix that the list of other devices was lost much sooner than expected.
   * Keep containers and tree structure as much as possible when opening tabs received from other devices.
   * Fix that configurations could be rolled back on synchronization via Firefox Sync.
   * Support "Save and close group" for tab groups (except in private windows). Saved groups can be reopened from menus of Firefox.
   * Detect tabs opened by the new tab command more correctly also in languages TST is not translated to.
   * Keep trees in sidebars up to date when trees are changed in multiple windows at the same time, or an operation on trees fails.
   * Keep tree structure and positions of tabs when a tab is indented or outdented without its children, the left tab of a split view is closed, or tabs in a split view are swapped.
   * Fix that handling of tab switching by Ctrl-Tab was not started and finished correctly. (It affected skipping of collapsed tabs and auto-expansion of trees.)
   * Fix that dragging with the Ctrl key (the Command key on macOS) was treated as moving, not copying.
   * Fix that the color line of containers on tabs blocked clicks on elements under it.
   * Don't leave empty rows in the area of pinned tabs resized by the user, when pinned tabs are unpinned or moved to another window.
   * Improve rendering of tab labels in right-to-left environments.
   * Update labels of the tab context menu to match translations of Firefox 163.
   * Reduce errors in the console of web pages.
   * Remove the features to run automated tests and the benchmark from the options page.
   * API: Don't expose information of descendant tabs with the `activeTab` permission.
   * API: Don't send notifications about private windows to addons not allowed to access them, and don't accept operations via the API from such addons for private windows.
   * API: Revoke permissions no longer requested with `permissions` of `register-self`. The user needs to grant them again if they are requested again.
   * API: Report granted permissions as `grantedPermissions` in the response of `register-self` and the `permissions-changed` notification. (Revoked ones were wrongly reported previously.)
   * API: Fix `unregister-self`, `stick-tab`, `unstick-tab`, `toggle-sticky-state` and `set-tooltip-text` which didn't work.
   * API: Fix that results of `scroll`, `stop-scroll` and `contextMenu-open` were not returned in some cases when there are multiple windows.
   * API: Fix cancellation at `tabbar-mousedown` and `new-tab-button-mousedown` ignored when the mouse button was released before the response.
   * API: Fix `extra-contents-change` which was not notified.
   * API: Fix `states` and `statesNot` parameters which didn't work to specify tabs for `attach` and `detach`.
   * API: Fix the `recursively` parameter of `open-all-bookmarks-with-structure` which was ignored.
   * API: Fix `scroll` which didn't work while the smooth scrolling is disabled.
   * API: Wait for promotion of children on `indent`, `demote`, `outdent` and `promote`.
   * API: Return `true` from `contextMenu-open` if the menu is opened, otherwise `false`.
   * API: Always reject `wait-for-shutdown` when TST is unloaded.
   * API: Attach tabs to the left tab of a split view, when the right one is specified as the parent for `attach`.
   * API: Accept aliases (`current` and so on) to specify tabs for `attach` and `detach`.
   * API: Provide the source tab as `originalTab` of `new-tab-processed` for tabs duplicated by TST.
   * API: Accept `recursivelyExpanded` correctly in `try-collapse-tree-from-collapse-command`. (`recursivelyCollapsed` is also still accepted.)
   * API: Send `try-expand-tree-from-end-tab-switch` also for keys pressed on the sidebar.
 - 4.4.10 (2026.11.18)
   * Introduce a tree structure recovery command for lost tree structure which were accidentally lost and flattened. It is available under the "Advanced" section of the options page.
   * Fix incompatibility with other tab management addons like Tab Session Manager around trees moved across windows.
   * Better compatibility with other tab managemtnt addons which use `openerTabId` of tabs.
   * Restore tree structure correctly even if one or more tabs are closed during restoration.
   * Render tabs correctly after the sidebar panel is reloaded.
   * Scroll group tabs contents horizontally by regular wheel scrolling.
   * Better styling of sticky tabs in inactive windows on the Nova theme.
   * Apply color scheme of the active theme to the Nova theme more aggressively.
   * Brush up codes, fix minor unhandled errors, and reduce leaks. ([#3985](https://github.com/piroor/treestyletab/pull/3985), [#3986](https://github.com/piroor/treestyletab/pull/3986), [#3987](https://github.com/piroor/treestyletab/pull/3987) and [#3988](https://github.com/piroor/treestyletab/pull/3988) by [Peuj](https://github.com/Peuj), thanks!)
 - 4.4.9 (2026.10.1)
   * Use Nova as the default theme on all platforms with Firefox 157 and later.
   * Define the toolbar button as it should be placed to the navigation toolbar by default if possible.
   * Fix unreadable text color of the options page with the combination: Nova theme and the dark mode.
 - 4.4.8 (2026.9.29)
   * Prevent tree breakage after moving of a tree which is internally processed as "move multiple tabs to the end of tabs".
   * Prevent needless scroll of the pinned tabs container after reloading of TST itself.
   * Don't make background color of hovered tabs transparent, on the combination of the Photon theme and the Dark mode.
   * Match appearance of the "New Tab" button (icon and label) more to Firefox's one.
 - 4.4.7 (2026.9.25)
   * Tabs are never become out-of-viewport and robustly become sticky, when they are newly opened at the end of the tab list.
   * Add new option to stop applying the browser theme's colors to the sidebar, as a workaround for the [bug 1542044](https://bugzilla.mozilla.org/show_bug.cgi?id=1542044), to prevent applying light color scheme mismatching on a dark window. ([by Robertof, thanks!](https://github.com/piroor/treestyletab/pull/3972))
   * Better handling of colors and gradients used by the Nova theme of the browser itself. ([by Robertof, thanks!](https://github.com/piroor/treestyletab/pull/3972))
   * Expose the option "Enable API for other addons" as a regular option, for a workaround of API-related vulnerabilities.
 - 4.4.6 (2026.9.18)
   * Fix vulnerability of `get-tree` and `get-light-tree`: they bypassed permission model and exposed tabs information to other addons unexpectedly. It was regressed since 4.0.0, and all releases until 4.4.5 are affected.
 - 4.4.5 (2026.9.18)
   * Update Nova theme based on latest Nightly.
   * Support system color scheme with Nova.
   * Add a new choice of the default action of the "New Tab" button, to show the container selector always.
   * Container selector and new tab relation menu are now shown near the cursor, when they are not anchored.
   * Simulate "Add new container" and "Manage container" commands from the container selector on the "new tab" button.
   * Apply user styles to more in-content UIs: tab previews, tab groups menu, and more.
   * Fix failure of initial rendering of tabs in new windows.
   * Fix broken "circle" icon for containers.
 - 4.4.4 (2026.9.2)
   * Dimension new windows opened by "Move (tab) to New Window" commands more smartly by Firefox itself.
   * Never produce scrolling for pinned tabs with only one row, to prevent unexpected "jumping" of pinned tabs.
   * Enlarge resizer of pinned tabs area for more usability.
   * Render background images more correctly on sticky tabs.
   * Update color definitions of "Nova" following to latest Nightly.
 - 4.4.3 (2026.8.27)
   * Fix mismatched description about permission about browser settings in the options page.
 - 4.4.2 (2026.8.27)
   * Still use "Proton" instead of "Nova" as the default theme on Firefox 155 and later.
   * Apply colors defined in browser's themes more correctly.
   * Make "browserSettings" permission optional.
 - 4.4.1 (2026.8.26)
   * Apply browser's theme more correctly on the "Nova" theme.
   * Stylize pinned tabs area resizer similar to Firefox's native one.
   * Allow to resize pinned tabs area size again. (fix regression on 4.4.0)
 - 4.4.0 (2026.8.26)
   * Add "Nova" theme for Firefox 155 and later.
   * Show "New Tab" button like a new tab, matching to Firefox does.
   * Copy single link from single tab correctly.
   * Support "Copy links in group" command in the context menu on tab groups.
   * Drop-shadow to indicate scrollable state is now available in the pinned tabs area, not only in regular tabs area.
   * Expand height of the pinned tabs area automatically, when at least half of the last row is visible after resizing.
   * Shrink height of the pinned tabs area automatically, when empty rows are there after closing of pinned tabs.
   * Better scaling of custom dialogs on hi-DPI displays.
   * Show the QR code to share a tab in the sidebar if the `<all_urls>` permission is not granted.
   * The root element of the sidebar panel now has a `data-style` attribute with the name of the active theme, for more customizability with user stylesheet. You'll be able to apply style rules only for specific theme with selectors like `:root[data-style="nova"]`.
   * API: Introduce [`remove-tab-keeping-children`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#close-only-parent-tabs-keeping-their-children) message to close parent tabs keeping their children. ([initiallly implemented by Peuj](https://github.com/piroor/treestyletab/pull/3934), thanks!)
   * Fix mistakes in `en` locale by [scrypt-kitty](https://github.com/scrypt-kitty) ([#3941](http://github.com/piroor/treestyletab/pull/3941) and [#3942](http://github.com/piroor/treestyletab/pull/3942)), Thanks!
   * [Add `sk` locale by rraddatch](github.com/piroor/treestyletab/pull/3946). Thanks!
 - 4.3.6 (2026.7.15)
   * Fix mis-scaled dialog in a high-DPR display.
 - 4.3.5 (2026.7.3)
   * Style tabs with the "Proton" theme more similar to Firefox's native vertical tabs. The default size of faviconized pinned tabs has been enlarged, and you can get back old size with a user stylesheet: `:root { --faviconized-tab-size: 28px; }`.
   * Reconstruct "Share" context menu item like Firefox's one.
   * Add ability to generate a QR code to share a tab, like Firefox does.
   * Add "Move Tab/Tree to Start/End" keyboard shortcut slots. You need to assign keyboard shortcuts for them manually if you use.
   * Limit maximum count of reloading tabs in parallel. It is 3 by default and you can customize with a new expert option.
   * Restore/reload discarded tabs sequentially if possible.
   * Set title same to the closed parent tab to the successor group tab, if configured to replace closed parent tabs with group tabs.
   * Restore tree structure more correctly around tabs moved across windows.
   * Restore tree structure more robustly. ([by tkng](https://github.com/piroor/treestyletab/pull/3926), thanks!)
   * Works more robustly even if the user profile has broken sessions or tab groups information.
   * Reduce unexpected data loss while editing user stylesheets.
   * Prevent possible message storm on editing/synchronizing/resetting configs.
 - 4.3.4 (2026.4.27)
   * Render split view correctly even if it is created by "Open Link in Split View".
   * Create bookmarks folder with given name correctly. (regression on 4.3.3)
   * Fix blank custom dialogs on some environments e.g. ESR140. (regression on 4.3.1)
   * Fix mis-sizing of custom dialogs. (regression on 4.3.1)
   * Fix performance degression from continuous and massive re-rendering of tabs like while scrolling.
 - 4.3.3 (2026.4.17)
   * Update in-tab elements (counter and so on) continuously even after tabs are rearranged. (regression on 4.3.0)
   * Fix miscalculation of tabs' visual position after they are moved. It triggered misdetection of tab visibility, misscrolling to an active tab, and so on.
   * Don't show nonsense "+0" label for collapsed tab groups even if there is no split view.
 - 4.3.2 (2026.4.13)
   * Restore internal state of collapsed tabs more correctly whether the tree cache is not used.
   * Add "Drop here to pin tab" description to the drop action indicator around top area of the sidebar, like Firefox does.
   * Detect newly opened tabs from the "New Tab" command more certainly, on Firefox on macOS with Japanese locale.
   * Fix unfilled "Bookmark this Tab" dialog. (regression on 4.3.1)
   * Fix unexpected cleared favicon of sticky tabs. (regression on 4.3.0)
   * Add a new expert option to allow pending (discarded) group tabs to become successor of closed active tabs.
   * Add zh_CN localized label of the "Copy Links" context menu command.
   * Reduce unhandled errors in webpages.
 - 4.3.1 (2026.4.3)
   * Fix breakage of custom dialogs (confirmation of closing tabs, bookmark creation, and others) on recent Firefox.
   * Reduce needless handling of changed configs while drag-and-drop operations.
   * Show duplicated tabs correctly even if the source tab has discarded state.
   * API: `get-tree` and `get-light-tree` calls now return results correctly if `tabId` or `tabIds` are used.
 - 4.3.0 (2026.3.26)
   * Support presentation of split view on Firefox 149 and later. (Management commands except "Reverse Tabs" are not available yet due to restrictions of WebExtensions API.)
   * Simulate "Copy Link(s)" context menu command of Firefox 150 and later.
   * Add "Copy Tree as Links" and "Copy Descendant of Tree as Links" context menu commands corresponding to Firefox's "Copy Link(s)".
   * Optimize tree restorations triggered by "Undo Close Tab" operations. ([by tkng](https://github.com/piroor/treestyletab/pull/3893), thanks!)
   * Avoid unclickable Web contents problem after TST is unloaded.
   * Open dropped link in new tab with tab group if it is dropped onto a grouped tab or a group header.
   * Collapsed tab groups are now automatically expanded while dragging.
   * Brush up styling and text alignment in tabs and tab groups globally. ([by tcbbd](https://github.com/piroor/treestyletab/pull/3888), thanks!)
   * DOM structure of tabs is changed to support split view - now a `tab-item` may contain multiple `tab-item-substance` elements. CSS customizations may need to be updated for the [new DOM structure](https://github.com/piroor/treestyletab/wiki/Code-snippets-for-custom-style-rules#for-tsts-options-page-version-20-and-later). See also a [migration guide](https://github.com/piroor/treestyletab/issues/3806#issuecomment-4119832486).
 - 4.2.12 (2026.3.17)
   * Stabilize and optimize moving of multiple tabs with tree structure, especially across windows. ([by tkng](https://github.com/piroor/treestyletab/pull/3880), thanks!)
   * Add "Unload this Tree" and "Unload Descendants" context menu commands corresponding to the native "Unload Tab".
   * Allow to create new native group by dropping tabs onto any areas of another tab simply, with pressing Shift key. (Without shift key, you need to drop tabs onto the head area of another tab to create new group.)
   * Reconstruct option to set UI direction of the sidebar as Regular/Inverted instead of Left/Right. "Regular" always works similar to Firefox's native vertical tabs.
   * Show confirmation dialog correctly for closing multiple tabs in a fullscreen browser window on macOS.
   * Show tab previews in tab-hover tooltip again. (regression on 4.2.8)
   * Fix misdetection of drop position of tabs after tabs are rearranged. (regression on 4.2.7)
   * Duplicate partially dragged tree at the dropped place correctly.
   * Fix mis-ordering of multiselected tabs moved by drag and drop.
   * Fix mis-sizing of tab bar boxes after extra contents are inserted via API.
   * Fix too narrow width of group labels in the Photon theme.
   * Don't show nonsense "+0" label for collapsed tab groups with no other member.
   * Suppress needless animation effects when items are scrolled into the view.
   * Expand tab group automatically when a collapsed tree in the group is expanded. You can deactivate this new behavior with a new expert option under the "Tree Behavior" section.
   * Don't mistreat dropped URL as a native tab drop.
   * Hide UI elements internally used and should not be exposed to users, even if the background screen of the sidebar has transparent color.
   * Detect "head" area of the drop target tab correctly on RLT environment, to create new group by drag and drop.
   * Fix wrong alignment of tab group labels on inverted mode.
   * Fix wrong text direction and alignment of tab labels with LTR title on RTL environment.
   * Suppress uncaught errors caused by already closed tabs or windows, around mouse operations, successor tab operations and caching of tree information.
   * Fix links to MDN documents from changelogs. ([by theluckystrike](github.com/piroor/treestyletab/pull/3879), thanks!)
 - 4.2.11 (2026.3.3)
   * Custom tabs for grouping (`ext+treestyletab:group`) are available again on Firefox 150+ which never supports injecting of scripts to addon-hosted contents due to the [bug 2011234](https://bugzilla.mozilla.org/show_bug.cgi?id=2011234). See [#2356 in Sidebery](https://github.com/mbnuqw/sidebery/issues/2356) for more details of affections of the bug.
   * Fix wrong order of header and counter items for collapsed native tab groups after native groups are moved. (regression on 4.2.10)
   * Stabilize tree restorations based on tree information stored to each tab ([by tkng](https://github.com/piroor/treestyletab/pull/3871), thanks!)
   * Don't leave phantom group and collapsed members counter after a collapsed native group is closed.
   * Keep tree structure on detaching all children on some situations (including [#3858 by tkng](https://github.com/piroor/treestyletab/pull/3858), thanks!)
   * Suppress confirmation about closing multiple tabs if the number of closing tabs are smaller than the threashold 25 (same to the default value of `browser.sessionstore.max_tabs_undo`. If you changed it, please synchronize the threashold to the value of the option) like Firefox does, even if the confirmation is enabled. (by [tkng](https://github.com/piroor/treestyletab/pull/3856), thanks!)
   * Many performance improvements with optimizations and fixed leaks ([#3854](https://github.com/piroor/treestyletab/pull/3854), [#3865](https://github.com/piroor/treestyletab/pull/3865), [#3857](https://github.com/piroor/treestyletab/pull/3857), [#3870](https://github.com/piroor/treestyletab/pull/3870), [#3872](https://github.com/piroor/treestyletab/pull/3872) and [#3876](https://github.com/piroor/treestyletab/pull/3876) by [tkng](https://github.com/tkng). Thanks!)
   * Many cleanup of codes for future maintainability ([#3853](https://github.com/piroor/treestyletab/pull/3853), [#3855](https://github.com/piroor/treestyletab/pull/3855), [#3856](https://github.com/piroor/treestyletab/pull/3856), [#3859](https://github.com/piroor/treestyletab/pull/3859), [#3860](https://github.com/piroor/treestyletab/pull/3860), [#3862](https://github.com/piroor/treestyletab/pull/3862), [#3863](https://github.com/piroor/treestyletab/pull/3863), [#3864](https://github.com/piroor/treestyletab/pull/3864) and [#3866](https://github.com/piroor/treestyletab/pull/3866) by [tkng](https://github.com/tkng). Thanks!)
   * Reduce dead codes around custom event handling and needless exports, for better maintainability.
 - 4.2.10 (2026.2.18)
   * Show new tab action selectors on both side of the new tab button correctly, when both container selector and relation selector are active. ([by bb010g](https://github.com/piroor/treestyletab/pull/3826), thanks!)
   * Restore tree of tabs certainly on crash recovery and/or manual restoration of the previous session. ([by tkng](https://github.com/piroor/treestyletab/pull/3846), thanks!)
   * Fix handling of closed tree restoration: multiple tabs of a closed tree are now restored with single action correctly. ([by tkng](https://github.com/piroor/treestyletab/pull/3832), thanks!)
   * Many performance improvements with optimizations ([#3831](https://github.com/piroor/treestyletab/pull/3831), [#3836](https://github.com/piroor/treestyletab/pull/3836), [#3837](https://github.com/piroor/treestyletab/pull/3837), [#3838](https://github.com/piroor/treestyletab/pull/3838), [#3839](https://github.com/piroor/treestyletab/pull/3839), [#3843](https://github.com/piroor/treestyletab/pull/3843), [#3847](https://github.com/piroor/treestyletab/pull/3847) and [#3848](https://github.com/piroor/treestyletab/pull/3848) by [tkng](https://github.com/tkng). Thanks!)
   * Some performance improvements with optimizations around reduced reparsing of JSON strings while dragging and reduced reflowing.
   * Apply and update auto-sticky state of tabs correctly, even if they are specified by other addons. ([by tkng](https://github.com/piroor/treestyletab/pull/3840), thanks!)
   * Update custom tooltip text more correctly. ([by tkng](https://github.com/piroor/treestyletab/pull/3850), thanks!)
   * Many cleanup of codes for future maintainability ([#3832](https://github.com/piroor/treestyletab/pull/3832), [#3833](https://github.com/piroor/treestyletab/pull/3833), [#3835](https://github.com/piroor/treestyletab/pull/3835), [#3844](https://github.com/piroor/treestyletab/pull/3844), [#3849](https://github.com/piroor/treestyletab/pull/3849), [#3851](https://github.com/piroor/treestyletab/pull/3851) and [#3852](https://github.com/piroor/treestyletab/pull/3852) by [tkng](https://github.com/tkng). Thanks!)
   * Suppress errors from handling of successor tabs when a tab is closed before the successor information is updated.
 - 4.2.9 (2026.1.20)
   * Fix some possible memory leaks around closed windows, tabs, and removed elements.
 - 4.2.8 (2026.1.9)
   * Show collapsed group member tabs with the in-content custom tooltip, like Firefox natively does.
   * In the in-content custom tooltip for a hovered collapsed tree, show favicon and provide ability to switch to the tab corresponding to the clicked tree item.
   * Activate the custom tooltip in the sidebar area by default, for collapsed trees and groups, if we cannot render the in-content custom tooltip in the active tab.
   * Allow pinning a tab by dropping after the last pinned tab, and allow to unpinning a tab by dropping before the first unpinned tab. This simulates behaviors of Firefox's native tab bar more naturally.
   * Update appearance of group items to match to the native one more.
   * Show collapsed members counter after the active tab in a collapsed group, even if it is the last member.
   * Move dragged group correctly when it is dropped before any existing group.
   * Don't break tree structure of grouped tabs by drag and drop of child tabs.
   * Never show the drop area to pin dragged items if a tab group is dragged.
   * Don't show broken favicon in UI for invalid PNG provided as a data: URI.
 - 4.2.7 (2025.10.21)
   * Fix ability to drop items before the first tab when there is no pinned tab.
   * Increase the default delay to show the drop area for tabs to be pinned (500ms to 740ms: you can configure it with a secret option `pinInteractionCueDelayMS`).
   * Prevent grayed favicons of restored tabs in the first window restored from the previous session explicitly.
   * Treat discarded tabs as pended correctly, even if restoration from cache is failed.
   * Hide "unload tab" context menu command for already discarded tabs, like Firefox does.
   * Reduce needless re-rendering of virtually scrolled tabs when pinned tabs are scrolled.
   * Update `en` locale to fix a typo by [purplnecropanda](https://github.com/purplnecropanda). Thanks!
 - 4.2.6 (2025.9.22)
   * Add ability to pin/unpin tabs by drag and drop. Now you can drop pinned tabs below/between unpinned tabs, and unpinned tabs above/between pinned tabs. This simulates behaviors of tab dragging on Firefox's vertical tabs.
   * Disallow to set the height of the pinned tabs area smaller than the height of a pinned tab.
   * Use label text for the "new tab" command in the context menu on tabs same to Firefox's native one, if possible.
   * Show dropdown list in options with colors more easy-to-read, on the dark color scheme.
   * Expose the expert option to control the position of the context menu popup for native tab groups.
   * Update `ja` locale by [tkng](https://github.com/tkng). Thanks!
 - 4.2.5 (2025.7.11)
   * Support ability to keep the active tab in a collapsed group visible on Firefox 142 and later.
   * Prevent to show simulated tab preview panel on non-tab items.
   * Prevent "shaking" of pinned tabs when the height of the pinned tabs area is narrower than a tab.
   * Restore ability to drop dragged items to the blank area of the tab bar. (regression at 4.2.0)
   * API: Fix container assignment for extra tab contents below tabs by [emmanuel-ferdman](https://github.com/emmanuel-ferdman). Thanks!
   * Update `uk` locale by [Taron-art](https://github.com/Taron-art). Thanks!
 - 4.2.4 (2025.6.26)
   * In-content panels (tab groups menu and tab previews) handle events correctly. (regression at 4.2.3)
   * Never mix reactions for custom dialogs even if multiple dialogs are shown at a time.
   * Update `uk` locale by [Taron-art](https://github.com/Taron-art). Thanks!
 - 4.2.3 (2025.6.23)
   * Context menu commands now works even if it is opened on a blank space (by [joanbm](https://github.com/joanbm). Thanks!)
   * Add an expert option to activate/deactivate native tab groups management UI (corresponding `browser.tabs.groups.enabled` of Firefox itself).
   * Scroll pinned tabs container when an out-of-view pinned tab become active.
   * Remove dragged tabs from their group when they are dropped before a group header explicitly.
   * Don't create needless new group when a last member is dropped before the next another group but the tab is not moved actually.
   * Disallow to resize pinned tabs area size larger than required.
   * Unblock user operations correctly after drag-and-drop of tabs across windows. (regression at 4.2.0)
   * Treat focused or active tab as the context tab if the context menu is opened via the keyboard (ex. Shift-F10 on Windows).
   * Accept more cases of dropped native tabs.
   * Delete obsolete option to deactivate using of tab multiselection API.
 - 4.2.2 (2025.6.9)
   * Pinned tabs are rendered with expected position after rearranging by drag-and-drop. (regression at 4.2.0)
   * Apply designed colors always for the "Sidebar" skin, even if the "Dark" color scheme is active. (regression at 4.2.0)
 - 4.2.1 (2025.6.7)
   * Scroll to the active tab correctly with disabled animation mode. (regression at 4.2.0)
   * Detect sidebar position automatically even if the window is in a screen placed leftside of the primary screen.
   * Scroll to the new active tab and keep it in the viewport more correctly even if there are going-to-be-collapsed and/or sticky tabs.
   * API: a [`scroll`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#scroll-the-tab-bar) type message now accepts a new parameter `group` to scroll the tab bar to the specified tab group.
 - 4.2.0 (2025.6.2)
   * Drop support of Firefox older than 139.
   * Add support of native tab groups feature of Firefox itself. TST will create a new tab group of Firefox itself instead of modifying tree, when you drag a tab to the head side edge of another tab.
   * Show muted state indicator and sharing state indicator (for microphone, camera and screen) at the position same to the one on Firefox's native tab.
   * API: Some notification type messages (ex. `tab-mousedown`) can contain Firefox's tab groups as a `tab` (tree item). They have properties similar to regular tabs but there is one difference: they have `"group"` as the value of their `type` property.
 - 4.1.11 (2025.5.29)
   * Keep the height of the pinned tabs area resizeable even if it was shrunken to zero.
   * Don't shrink the height of the pinned tabs area to zero at the startup after it was manually resized.
 - 4.1.10 (2025.5.27)
   * Invoke commands in the fake context menu (shown by Multiple Tab Handler addon and so on) correctly. It was regressed for a long time.
 - 4.1.9 (2025.5.25)
   * The height of pinned tabs container is now resizable by dragging. Double-click on the resizer restores the auto calculated height.
 - 4.1.8 (2025.5.24)
   * Update localized labels of the context menu command "Unload Tab".
   * Fix misfocusing after "Unload Tab" is invoked.
   * Revert "show closebox in tabs only for active or hover" behavior for inverted appearance mode for non-default sidebar position, to reduce stressfull jumping of tab icons and labels.
   * Add a new expert option to control fallback behavior of collapsed descendants tooltip. (You can enfoce to show collapsed descendants with in-sidebar tab preview panel.)
   * Add expert option UIs for `fadeOutPendingTabs` and `fadeOutDiscardedTabs` previously implemented.
 - 4.1.7 (2025.5.16)
   * Show closebox in tabs only when it is active or hover, like Firefox's native vertical tabs.
   * Suppress tab preview panels while dragging.
   * Move dropped tab correctly when a tab is dropped after a collapsed tree at the end of the tab bar.
   * Highlight active tab correctly after the active tab is moved across windows by Firefox's native tab bar.
   * Add "Unload Tab" context menu command simulating the one on Firefox 140. Two secret options `fadeOutPendingTabs` (corresponding to `browser.tabs.fadeOutUnloadedTabs`) and `fadeOutDiscardedTabs` (corresponding to `browser.tabs.fadeOutExplicitlyUnloadedTabs`) are also introduced.
 - 4.1.6 (2025.5.7)
   * Apply animation effect to expanding tree correctly.
   * Open dialogs correctly even if the `<all_urls>` permission is granted. (regression at 4.1.5)
 - 4.1.5 (2025.5.2)
   * Suppress Ctrl-Tab/Ctrl-Shift-Tab specific reactions (redirection of tab focus to skip collapsed tabs through tab switchings), when a collapsed tab get focused by something outside of TST except Ctrl-Tab/Ctrl-Shift-Tab e.g. clicking on a native tab.
   * Cyclic focus of tabs with custom keyboard shortcuts for "focus to the next/previous sibling tab" commands.
   * Simplify implementation of the tab preview panel embedded in the content area.
   * API: Notify [`tabbar-mousedown`|`tabbar-mouseup`|`tabbar-clicked`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-the-non-tab-area-is-clicked) instead of [`tab-mousedown`|`tab-mouseup`|`tab-clicked`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-a-tab-is-clicked) to other extensions by clicking on the indent area of each tab.
 - 4.1.4 (2025.3.13)
   * Match styling of sound-playing/muted button to Firefox 136 and later.
   * Add a new option to show tab preview panel only in the sidebar area.
   * Fix mismatched checked state with special permission.
   * [Add a mechanism to help collecting performance profile while initialization process.](https://github.com/piroor/treestyletab/discussions/3097#discussioncomment-12159391)
 - 4.1.3 (2025.1.16)
   * Show tab preview panel with visible background color on macOS.
   * Size tab preview panel in the contents area correctly on macOS Retina display. (regression at 4.1.2)
 - 4.1.2 (2025.1.14)
   * Avoid unexpected white background in the content area, when the Dark theme of Firefox is chosen with activate tab preview panel.
   * Apply uniform styling of the "sound playing" button on all themes including Photon.
   * Size tab preview panel in the contents area correctly, even if privacy protection is enabled (ex. `privacy.resistFingerprinting`=`true`.)
   * Add a new expert option to configure offset of the tab preview panel, for environments with enabled privacy protection.
 - 4.1.1 (2025.1.10)
   * Switch UI direction on RTL environments (using language with right-to-left direction, like Arabian.)
 - 4.1.0 (2024.12.25)
   * Reconstruct UI of the bookmarks creation dialog to simulate behaviors of the native one more.
   * Add ability to simulate tab preview panel on vertical tabs (requires the permission to run arbitrary scripts on webpages, aka "Access yuor data for all websites.")
   * Render descendants of a collapsed tree with better appearance based on HTML list, when tab preview panel simulation is available.
   * Revoke needless optional permissions when all features requiring the permission are disabled.
   * Add a new expert option to open dropped links in background tabs with discarded state.
   * Accept dropping of tabs and links onto the new tab button, like Firefox does.
   * Update styling of the sound playing state button in tabs to match to the native one on recent versions of Firefox.
   * Show a badge on TST's toolbar button and open the initial startup page by clicking of it, when it is the first time of TST installation, as a failsafe of the suppressable notifications.
 - 4.0.25 (2024.11.11)
   * Fix disability of `get-tree` API for other addons and disability of tree view in group tabs. (regression at 4.0.24)
 - 4.0.24 (2024.10.29)
   * Never store raw URL of tabs to save user privacy. Tab URLs were stored just to associate effective favicon URLs with tabs (so they were not sent to anywhere), but today, favicon URLs are exposed to addons as data: URIs and on most cases there is no need to store effective favicon URLs. On required cases, only hashed strings are stored instead of raw URLs.
   * Never cache tree of private windows, to save user privacy.
 - 4.0.23 (2024.9.11)
   * Remove dependencies to CSS2 system colors deprecated at letely versions of Firefox.
   * Set `text/plain` drag data for shift-dragged tabs. Now you can drop tree items to any text input area.
   * Update overflow state of labels for recycled tab elements more certainly.
   * Reduce misdetection of tab closing/moving operations as internal operations.
   * Open options page from group tabs, in a foreground tab with no error.
   * Use text and bg colors of tabs same to Firefox's native tab bar on Windows 11. There is a difference v.s. the native tabs: colors of sidebar UI won't become pale in inactive windows.
   * Improve integration for bookmarks creation from drag-and-dropped tabs: Save tree structure to bookmarks even if they are dragged from Friefox's native tabs, but don't create new folder if dragged with no tree structure (flat tabs) whether from native tab bar or TST's sidebar.
   * Add ability to deactivate auto-grouping of bookmarks from dropped tabs with tree structure.
   * API: Add new notification type [`try-scroll-to-activated-tab`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-auto-scrolling-to-activated-tabs) to block auto-scrolling to the activated tab.
   * API: Expose a new tab state `stuck` as a part of [tree item](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#data-format). It indicates that the tab is shown as stuck on an edge of the sidebar.
   * API: Deactivate tab tooltip completely when a blank text is registered with high priority.
   * Update `nl` locale by [Vistaus](https://github.com/Vistaus). Thanks!
 - 4.0.22 (2024.8.9)
   * Fixup tree correctly after multiselected tabs are moved together by drag and drop on the horizontal tab bar or the [Move Tab Hotkeys](https://addons.mozilla.org/firefox/addon/move-tab-hotkeys/).
   * Synchronize throbber animations after the sidebar is reopened.
   * Keep highlighted appearance of multiselected tabs after the sidebar is reopened.
   * Track and update overflow/underflow state correctly even if legacy overflow/underflow events are disabled completely.
   * Restore "sticky" state of tabs correctly after tree restoration without cache.
 - 4.0.21 (2024.8.4)
   * Activate tree parent based on the user configuration more certainly if possible, when multiple tabs containing active are closed by one action.
   * Allow to close a group tab opened to replace a closed parent, when it is closed repeatedly. This behavior can be deactivated and you can keep such tabs unclosable like as old versions, with setting a secret option `closeParentBehavior_replaceWithGroup_thresholdToPrevent` to `-1`.
   * Reduce flashing of the vertical scroll bar on edge cases of overflowing.
   * Don't place new child tabs opened from a pinned tab at odd location, even when there is any waiting-to-be-grouped tabs and the system is slow.
   * Keep structure of grouped tabs as possible as we can, when partial tabs in existing trees are grouped via the [`group-tabs` API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#create-new-group-from-given-tabs).
   * Suppress flashing of the scrollbar on an edge case with the Photon theme.
   * Ignore mouse clicks only on animated closing tabs more certainly, to prevent detection of those clicks as ones on the blank area of the tab bar.
   * Determine to apply multi-column layout (or don't) to the tree in a group tab more robustly, even if its appearance is modified by the user style sheet.
   * Expose expert options temporarily when the options page is opened from internal links and the referred option is hidden as an expert option.
   * Link to the suitable option to deactivate the behavior, from a group tab opened to group children of pinned tabs.
   * Don't check the checkbox to control middle-click-paste on the new tab button, when the permission is granted but internal option is still deactivated.
   * Suppress error from missing dataTransfer of drag-and-drop events.
 - 4.0.20 (2024.6.28)
   * Fix initialization failure from unhandled IndexedDB errors.
 - 4.0.19 (2024.6.24)
   * Defer scrolling to the successor active tab until the mouse pointer leaves from the sidebar area, if the successor is chosen by something feature like `browser.tabs.selectOwnerOnClose` out of the visible area. You can disable this behavior by setting `deferScrollingToOutOfViewportSuccessor` to `false`.
   * Activate explicitly specified successor tab if possible, after multiple tabs are moved across windows by drag-and-drop.
   * React to "Simulate Up/Down/Left/Right Key on Tree" keybaord shortcuts as tree available, even if the sidebar panel is opened in a separate window by [Tree Style Tab in Separate Window](https://addons.mozilla.org/firefox/addon/tst-in-separate-window/) or someone.
   * Add ability to control temporary state of group tabs opened by API.
   * Never insert extra contents to non-tab elements in non-target windows via API, if the target window is explicitly specified.
 - 4.0.18 (2024.6.13)
   * Add "Close Duplicated Tabs" context menu command to simulate the command of Firefox 127 and later.
   * Change default shortcut to simulate arrow keys on tree for macOS: Alt-Shift-Uo/Down/Left/Right to MacCtrl-Shift-Uo/Down/Left/Right.
   * Right/down arrow keys simulation now fallbacks to "focus to the next tab" correctly while the sidebar is closed.
 - 4.0.17 (2024.6.10)
   * Fix misindentation of tabs immediately moved after opened. (regression on 4.0.16)
   * Fix misindentation of deeply nested tree on the startup. (regression on 4.0.16)
 - 4.0.16 (2024.6.9)
   * Add new keyboard shortcut slots "Simulate Up/Down/Left/Right Key on Tree" and assign default shortcuts Alt-Shift-Up/Down/Left/Right. They provide both spatial focus move on faviconized tabs and collapse/expand tree like arrow keys on tree items.
   * Add new keyboard shortcut slots "Collapse Tree or Focus to Parent Tab" and "Expand Tree or Focus to First Child Tab" to simulate Left/Right Arrow keys on tree items.
   * Wheel scrolling on pinned tabs and keyboard shortcuts to scroll the tab bar with focused pinned tab now scroll regular tabs if the container of pinned tabs is not scrollable.
   * Optimize operations to track updated overflow/underflow state.
   * Better drag and drop of tabs/trees across windows: the tree structure is kept better, temporary group tabs are kept, and moved tabs are kept discarded.
   * Move focus to the parent tab as configured, when a last child tab is closed after it was reopened.
   * Reduce needless animation effects unexpectedly re-applied to tabs rendered while virtual scrolling.
   * Fix unexpected classes on tabs in the sidebar which are left by misordered operations.
   * Fix unexpected infinit loop (caused increasing of CPU usage and blocking of GC) triggered by extra tab contents above/below individual tab.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
   * Update `ru`, `de` and `en` locales by [vadcx](https://github.com/vadcx). Thanks!
 - 4.0.15 (2024.5.21)
   * Treat drag and drop of a parent tab to its descendant as a dragging of an individual tab and attach it to the drop position, even if the default action is configured to drag the whole tree. You can deactivate this behavior and prevent dropping of a parent tab to its descendant to turn the hidden option `moveSoloTabOnDropParentToDescendant` to `false`.
   * Don't inherit container to an opened tab if it is opened by "Open in Container Tab" => "No Container" inin the native tab context menu.
   * Never use `overflow` and `underflow` events to become compatible with Firefox 128 and later.
   * Add new keyboard shortcut slots for "Toggle Tree Collapsed" and "Toggle Tree Collapsed Recursively" commands.
   * Add a new option to show/hide TST's context menu commands on the native tab bar.
   * Become more robust for cases that tabs are opened while the initialization process.
   * Fix odd behavior after rendering error when the sidebar panel is shown with zero-width.
   * Show container marker with thin width even if tabs are shown with expanded height.
 - 4.0.14 (2024.4.17)
   * Allow to detach tab from window even if the source window is maximized or fullscreen. (regression on 4.0.13)
   * Prevent unexpected jumping of tabs on scrolling, when tab height is expanded by extra tab contents above/below tabs provided by helper addons.
 - 4.0.13 (2024.4.10)
   * Apply new-tab-command-tab behavior correctly. (regression on 4.0.12)
   * Use `GrayText` instead of `ButtonText` as the tabs border color in the "High Contrast" theme, to reduce stresses from too high contrast.
   * "Move Tab" => "Move to New Window" in the context menu on the sidebar now moves whole tree always.
   * "Move Tab" => "Move to New Window" opens a new window shifted from the source window a little.
   * Don't deactivate unrelated options even if `<all_urls>` permission is not granted.
   * Fix unexpected reloading of the sidebar panel on tab attaching/detaching.
   * Add a new secret option `syncActiveStateToBundledTabs` to suppress expanding of the tree and scrolling to it for group tabs bundled to a pinned tab, when the pinned tab become active.
 - 4.0.12 (2024.4.5)
   * Calculate tab dimensions more correctly. (regression on 4.0.11)
   * Fix ability to override tab size with `--tab-size`.
   * Use `ButtonText` instead of `ButtonShadow` as the tabs border color in the "High Contrast" theme, for better visibility.
   * Don't apply new-tab-command-tab behavior for non-new-tab-command-tabs accidentally, e.g. tabs opened by other applications.
 - 4.0.11 (2024.4.3)
   * Optimize tab rendering more.
   * Optimize updating of tab indentations on animation-disabled mode.
   * Never show different "extra tab contents" in reused tab elements.
   * Show favicon of a tab correctly when a favicon-less page is loaded.
   * Apply the behavior option correctly to group tabs opened for tabs from bookmarks.
   * Allow to set details options about tab rendering per each device.
   * API: Cache tabs returned via API for better performance. It is disabled by default via an option `cacheAPITreeItems`.
   * API: Show extra tab contents on the target pinned tab correctly.
 - 4.0.10 (2024.3.21)
   * Don't shift tree structure after a restart for a major update of Firefox (See also: [how to restore correct tree from shifted tree](https://github.com/piroor/treestyletab/issues/3504#issuecomment-2010003298))
   * Show context menu items enabled by the option correctly.
 - 4.0.9 (2024.3.20)
   * Middle-click on the "New Tab" button opens a blank new tab if the clipboard is not accessible due to some reasons.
   * Fix incompatibility with other addons closing initial tabs while TST is initializing (ex. Tab Session Manager and Firefox Multi-Account Containers).
   * Apply user style sheets prior to built-in style rules correctly.
   * Introduce new expert option to expose hidden tabs by other addons, and add expert options UI for the number of pre-rendered pages and visibility of hidden tabs.
   * Suppress some non-critical errors while initializations.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
 - 4.0.8 (2024.3.18)
   * Fix unexpected "scrolled to top" behavior on new tabs are opened.
   * Completely clear old states and attributes of tabs reused on the virtual scrolling mode.
   * Optimize scrolling on the static rendering (physical scrolling with `outOfScreenTabsRenderingPages`=`-1`) mode  more.
   * Tabs opened from pinned parent are grouped automatically by default. (regression on recent versions)
 - 4.0.7 (2024.3.16)
   * Apply `outOfScreenTabsRenderingPages` correctly.
 - 4.0.6 (2024.3.16)
   * Optimize operations of virtual scrolling.
   * Fix mismatched highlighted state of tabs when a tab is activated with an operation in the sidebar and another tab is activated from outside of TST sidebar like keyboard shortcuts or operations in Firefox's tab bar.
 - 4.0.5 (2024.3.15)
   * Introduce a secret option `outOfScreenTabsRenderingPages` to change performance balance of the virtual scrolling. Setting it to a negative value like `-1` will work almost same as TST 3.x: no virtual scrolling.
   * Optimize operations of virtual scrolling.
   * Add ability to open URL in the clipboard by middle-click on the "New Tab" button: this aims to simulate Firefox's `browser.tabs.searchclipboardfor.middleclick` option enabled by default on Linux, and there are some requirements: grant the clipboard access permission and set `dom.events.asyncClipboard.clipboardItem` to `true`.
   * Fix regressions about scrollbar's appearance on Windows 10.
   * Fix some user style sheet incompatibility about setting tab height.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
 - 4.0.4 (2024.3.14)
   * Fix miscalculation of scrollable area and drop position on tabs with margins added to both top and bottom.
   * API: `sidebar-show` notifications are sent more certainly.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
 - 4.0.3 (2024.3.13)
   * Fix miscalculation of drop position on tabs on the "Photon" theme.
   * Expand height of the container of pinned tabs more correctly on edge cases.
 - 4.0.2 (2024.3.13)
   * Fix performance degression around detection of tab label overflow state.
   * Fix needless blank space below last tab on the "Photon" theme.
   * Fix blank dialogs when the "Access your data for all websites" permission is not granted.
   * Hide unexpectedly shown menu items in the context menu.
   * More respect labels of menu commands in the context menu on blank area of the tab bar.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
 - 4.0.1 (2024.3.8)
   * Tabs containing sticky tabs are kept expanded when another tree is expanded, even if those tabs are stuck via API.
 - 4.0 (2024.3.7)
   * Improved performance on cases with large number of tabs. Now tabs only in the viewport are rendered.
     * Pinned tabs and unpinned (normal) tabs are now placed under separate container elements: `#pinned-tabs-container > .tabs.pinned` and `#normal-tabs-container > .virtual-scroll-container > .tabs.normal`.
     * Each rendered tab element now has `data-index` attribute corresponding to [`tabs.Tab.index`](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/tabs/Tab#index).
     * Due to this design change, customization with CSS `counter` won't be work as expected anymore. You'll need to create something helper addon to do such customizations.
   * Introduce new context menu commands and other triggers to stick arbitrary tabs to edges of the tab bar. It is similar to "Pin/Unpin Tab" but stuck tab keeps its tree.
   * Indicate sharing state of tabs (camera, microphone and/or screen) with icons.
   * Show dropshadow before normal tabs when the tab bar is scrolled.
   * Show dropshadow after normal tabs when the tab bar is not fully scrolled.
   * Use cached tree structure information more aggressively on Firefox startup, if the number of tabs, pinned status, and containers are matched.
   * Add ability to control tabs opened from Firefox View.
   * Suppress bookmarks folder auto creation for bookmarks from tabs, when multiple bookmarks are copied via the Library or something way.
   * Move descendant tabs also correctly following to their parent, when a parent tab is moved to the top level via Firefox's horizontal tab bar.
   * Apply the option to place opened tabs next to the last related child correctly, when multiple tabs are opened from a pinned tab.
   * Avoid unexpected restoration of blank dialog windows by Ctrl-Shift-T on Firefox 116 and later.
   * Restore tree structure more correctly for reopened tabs which were closed at a time.
   * Lock scroll position temporary when a tree near the tab bar end is collapsed, just like as the case when tabs are closed.
   * Open local files in tabs with blob: URL when they are dropped to the tab bar, instead of simply ignored.
   * Never create needless multiple folders for bookmarks created from tabs tree.
   * Most options are now treated as expert options and hidden by default.
   * Many API improvements.
     * Introduce a new message type [`get-version`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#detecting-version-of-tst-itself) to know the version of TST itself.
     * Introduce new notification types [`tabs-rendered` and `tabs-unrendered`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-one-or-more-tabs-are-renderedun-rendered) to observe tabs' rendered state.
     * Introduce a new message type [`get-light-tree`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#apis-to-get-tree-information) to get [minimal tree item information](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#data-format).
     * Introduce new values of [`states`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#data-format) to know detection result determined by TST internally.
     * Introduce new message types [`stick-tab`, `unstick-tab` and `toggle-sticky-state`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#control-sticky-state-of-tabs-at-tab-bar-edges) to control tabs' sticky state at tab bar edges.
     * Introduce new message types [`register-auto-sticky-states` and `unregister-auto-sticky-states`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#set-locked-as-collapsed-state-of-tree) to stick tabs with specific state to tab bar adges automaitcally.
     * Introduce a new notification type [`tab-sticky-state-changed`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-a-tab-is-stuck-or-unstuck-tofrom-tab-bar-edges) to observe a tab is stuck or unstuck.
     * [Introduce a new option `rendered:true` for the message types `get-tree` and `get-light-tree`, to get information only about rendered tabs.](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-one-or-more-tabs-are-renderedun-rendered)
     * Support [bulk messaging to TST (sending multiple messages at once)](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#abstract) and [bulk messaging from TST (receiving multiple messages at once](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#bulk-messages-from-tst) for better performance.
     * Add ability to [minimize tree item information contained in notification type messages](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#listening-of-notification-messages), to reduce messaging cost.
     * Introduce new keywords [`allVisibles` and `normalVisibles`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#basics-to-specify-tabs) for message types `get-tree` and `get-light-tree`, to get specific state tree items.
     * Introduce new options [`states` and `statesNot`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#basics-to-specify-tabs) for message types `get-tree` and `get-light-tree`, to get specific tree items.
     * New insertion place of extra tab contents: [`tab-above` and `tab-below`](https://github.com/piroor/treestyletab/wiki/Extra-Tab-Contents-API#how-to-insert-extra-contents) are now available.
     * Introduce new message types [`set-tooltip-text` and `clear-tooltip-text`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#set-custom-tooltip-text-to-tabs) to set arbitrary tooltip text for each tab.
     * [Notification messages of `try-expand-tree-from-attached-child`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-unintentional-expansion-of-collapsed-tree-by-tst) now has an extra property `child` corresponding to the added child tab.
   * **Most of improvements at this version is sponsored by the Waterfox project / BrowserWorks Ltd. Many thanks to Alex Kontos!** ([Announcement blog entry at Waterfox project](https://www.waterfox.net/blog/waterfox-x-treestyletab/))
 - 3.9.22 (2024.1.31)
   * Fix failed initialization when an optional permission "Read and modify bookmarks" is not granted. (regression on 3.9.21)
 - 3.9.21 (2024.1.26)
   * Fix [performance regression on 3.9.20 with on-memory cache](https://github.com/piroor/treestyletab/issues/3434).
   * [Prevent unexpected slicing of built-in icons in group tabs.](https://github.com/piroor/treestyletab/pull/3435)
 - 3.9.20 (2024.1.18)
   * Drop support of Firefox older than 115.
   * Restructure options about new tab position control, to reduce overlapped effects of multiple options. Now you can choose "open tab as a first/last child" for each option directly.
   * Expose expert options to control behavior of new tabs opened from links and the "New Tab" command in the simulated tab context menu.
   * Use on-memory storage for the cache of sidebar contents, to prevent bloating of Firefox's session file. This means that initialization on the browser startup takes more time, and you can take the old behavior back by a new advanced option.
   * Guess tabs opened by the "New Tab" command more certainly.
   * Suppress too much RAM usage problem with some themes with animations. (See also the [bug 1875100](https://bugzilla.mozilla.org/show_bug.cgi?id=1875100).)
   * Store device ID more safely for the simulated Sync feature.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
 - 3.9.19 (2023.11.20)
   * Don't reopen tabs with URL unopenable with addon's permission (local file, about: URL and so on) even for container inheritance.
   * Deactivate "Open in New Container Tab" context menu command for tabs with unreopenable URL.
   * Use icon color same to Firefox 120.
 - 3.9.18 (2023.11.10)
   * Add context menu commands and keyboard shortcut slots "Mute/Unmute this Tree" and "Mute/Unmute Descendants".
   * Increase default interval of the heartbeat between sidebar pages and the background page from 1sec to 5sec for less CPU usage.
   * Optimize performance of updating maximum tree level on situations with disabled animation.
   * Determine color of SVG icons for the platform color mode (dark or bright), based on the CSS prefers-color-scheme feature.
   * [Update `fr` locale by cayenne17](https://github.com/piroor/treestyletab/pull/3406). Thanks!
 - 3.9.17 (2023.9.8)
   * Handle tabs internally moved by TST itself more correctly. Reduced wrong placements of tabs opened from a pinned parent on some situations.
   * Optimize initialization process of the tab context menu on the sidebar page. Reduced delayed update of menu items after the menu appears on the screen.
   * Reduced visual gap between the last tab and the new tab button in a scrollable tab bar with the Proton theme.
   * Successfully detach a tab to a new window when a tab is dragged, moved to streight left or right and dropped at undroppable location, more certainly. The operation was unexpectedly blocked by a workaround for [an old issue already fixed at Firefox 71](https://github.com/piroor/treestyletab/issues/1778).
   * Treat dropped multiselected tabs from Firefox's native tab bar as dropped tree items.
   * Update link to the list of known helper addons: now [it is an wiki page](https://github.com/piroor/treestyletab/wiki/Helper-addons-extending-functionality-of-TST).
   * Introduce a workaround for [a platform specific problem: unexpected reaction for drag events is triggered after a finished drag-and-drop actions](https://github.com/piroor/treestyletab/issues/3374).
   * API: Add new notification type [`try-collapse-tree-from-collapse-command` and `try-collapse-tree-from-collapse-all-command`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-unintentional-collapsion-of-expanded-tree-by-tst) to allow blocing of collaption of tree by commands.
   * Updated style definition of tree twisties: now their positioning can be customized with `margin` and `padding` more easily.
   * Uniform to label the feature to apply custom user style definitions as "User Style Sheet".
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.9.16 (2023.7.21)
   * Reduce RAM usage around favicons.
   * Right-click on the "new tab" button now opens containers selector like recent versions of Firefox.
   * Expand ancestors tree while a tab is moved by Ctrl-PageUp/PageDown for better usability.
   * Keep tabs scroll-locked even if the cursor is moved while the last tab is being removed.
   * Keyboard shortcuts to move focus to next/previous sibling now cycles focus between sibling tabs.
   * Add a new expert option to put tabs under a group tab always, even if they are opened from a bookmark folder and already organized as a tree. On such situations TST suppresses opening a group tab, because the group tab was initially introduced just to organize flat tabs opened from a bookmark folder as a tree.
   * Attach child tab to the opener tab correctly even if the opener had no child and "when a tab is opened from existing tab, open it as: a child of the parent tab, next to the recently opened child" is chosen.
   * Create bookmark item for the first group tab correctly, if there are multiple root level group tabs in the selection.
   * Use bright border color for "drag and drop" options on the dark mode.
   * Match styling of active and highlighted tabs on Proton theme, for Firefox 102 and later.
   * Render box-shadow of the active tab on Proton theme more similar to Firefox's native tabs.
   * Update `de` locale by [juwbr](https://github.com/juwbr). Thanks!
 - 3.9.15 (2023.3.24)
   * Never reload infinitely after tabs are detached from a regular window to a popup window (by [Popup window](https://addons.mozilla.org/firefox/addon/popup-window/) or someone).
   * New blank tabs reoepend with the container inherited from the active tab are activated correctly.
   * Increase heartbeat interval automatically between sidebars and the controller, to prevent unexpected disconnection on cases where very large number of tabs. This introduces a side effect: the toolbar button and the keyboard shortcut to toggle the sidbar  visibility may requrie more delay when there are large number of tabs.
 - 3.9.14 (2023.3.13)
   * Better simulation of `browser.tabs.selectOwnerOnClose` on slow environment.
 - 3.9.13 (2023.3.12)
   * [Better handling of new blank tabs opened as a child of an active pinned tab, when child tabs from pinned parent are controlled.](https://github.com/piroor/treestyletab/issues/3296)
   * Better simulation of `browser.tabs.selectOwnerOnClose` for tabs opened by other applications.
   * Add a new simulated option for Firefox's built-in "When you open a link, image or media in a new tab, switch to it immediately" about dropped links.
   * On Windows 11 and other environments, shift sidebar contents without hovering by default to avoid covering scrollbar on tab UI.
   * API: Add new notification types [`try-expand-tree-from-expand-command` and `try-expand-tree-from-expand-all-command`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-unintentional-expansion-of-collapsed-tree-by-tst) to allow blocking of expansion of tree by context menu commands "Expand this Tree recursively" and "Expand All".
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.9.12 (2023.1.7)
   * Allow to close tabs via group tab pages (middle-click or closeboxes.)
   * Reduce flicker while updating tab list in group tab pages.
   * Accept multiple URLs for new tabs (to support new tabs on both regular and private browsing windows.)
   * Better synchronization of loading throbbers ([by Lej77](https://github.com/piroor/treestyletab/pull/3269), thanks!)
 - 3.9.11 (2022.12.6)
   * Group tabs not from bookmarks with user's choice correctly. (regression on 3.9.8)
   * Enlarge input fields for some options to input numbers.
 - 3.9.10 (2022.11.10)
   * Fix incompletely applied workaround for [missing icons problem](https://github.com/piroor/treestyletab/issues/3142).
   * Fix regressions from misdetected temporary state of tabs on recent versions.
 - 3.9.9 (2022.11.9)
   * Group tabs correctly even if they are opened from a bookmark folder containing any subfolders.
   * Fix disability to request "bookmarks" optional permission via options UI about auto-grouping of tabs from bookmarks.
   * Fix disability to request optional permissions due to a garbage in internal configs.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.9.8 (2022.11.3)
   * Reduce [memory allocation](https://github.com/piroor/webextensions-lib-event-listener-manager/pull/1) and [CPU usage](https://github.com/piroor/treestyletab/pull/3238) (by [nirvdrum](https://github.com/nirvdrum), thanks!)
   * Restoer saved tree structure for tabs opened from a bookmark folder with middle-click, if it is possible.
   * Add missing choice corresponding to the option added at 3.9.6 to the shortcut menu on the toolbar button.
   * Load internal pages via `ext+treestyletab:` URLs with fragment identifiers correctly.
 - 3.9.7 (2022.10.18)
   * Fix performance regression with large number tabs on 3.9.6.
   * Open new tab with specified "default" container correctly, even if the active tab is in non-default container and new tabs are configured to inherit the container of the active tab.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.9.6 (2022.10.12)
   * Fix invisible icons on desktop notifications and the startup page (regression on 3.9.4)
   * Use more visible color for scrollbar thumb on some theme including "Dark".
   * Add a new expert choice for new child tab from existing tab: simulating Firefox's default behavior `browser.tabs.insertRelatedAfterCurrent`=`true`.
   * Fixup tree structure correctly when a new tab is inserted middle of a tree by `browser.tabs.insertAfterCurrent`=`true`.
   * Update the title of a group tab more certainly.
   * Clear wrongly memorized "Ctrl key is pressed down" state after tab open/close to avoid unstable behavior after some operations.
   * Introduce new placeholders for bookmark folder name to bookmark multiple tabs.
       * `%GROUP%`: the title of the parent tab if it is a group tab, otherwise blank.
       * `%HOURS%`: hours of the time in two digits.
       * `%MINUTES%`: minutes of the time in two digits.
       * `%SECONDS%`: seconds of the time in two digits.
       * `%MILLISECONDS%`: milliseconds of the time in three digits.
       * `%ANY(value1, value2, ...)%`: the first effective value in the given list.
   * Allow to pin group tabs.
       * It will leave an alias group tab at its original position.
       * Drag-and-drop onto pinned group tab is treated as the action on the alias group tab.
   * API: add a new notification message type [`try-handle-newtab`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-handling-of-new-tabs-by-tst) to allow helper addons to override TST's behavior of opened tab handling.
 - 3.9.5 (2022.9.21)
   * Update `de` locale by [SammysHP](https://github.com/SammysHP). Thanks!
 - 3.9.4 (2022.9.21)
   * Becomes more robust around tabs opened and closed immediately (ex. new tabs for download links), and less ghost tabs left on the sidebar.
   * Don't treat tabs as "opened from the active tab of the destination window" anymore if they are moved across windows while opening. This improves compatibilit with [Aggregate Tabs to Main Window](https://addons.mozilla.org/firefox/addon/aggregate-tabs-to-main-window/).
   * Apply theme color to the toolbar icon more certainly.
 - 3.9.3 (2022.9.19)
   * Use the name of the parent "group tab" as the default folder name for the "Bookmark This Tree" command, if possible.
   * Detect tabs as opened from bookmarks correctly on Firefox 105 and later.
   * Never load pending tabs after they are moved across windows more certainly.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.9.2 (2022.9.15)
   * Fix hanging after a tree is moved across windows via drag and drop. (regression on 3.9.0)
   * Keep tabs shifted when the mouse cursor moves onto the scrollbar.
   * Becomes more safe for invalid value of distance to shift tabs for auto-shown scrollbar.
 - 3.9.1 (2022.9.14)
   * Fix incompatibility with user styles including `@media` and pseudo elements.
   * Expose options for experts: shifting of tabs avoiding covered by the auto-shown scrollbar.
   * Shift tabs to avoid auto-shown scrollbar, only on hover around the scrollbar by default.
 - 3.9.0 (2022.9.13)
   * Windows for tabs detached from an existing window inherits the size and state ("maximized" or "fullscreen") from the source window like Firefox does.
   * Reduce some edge case problems (like infinite loop, stop working, and so on) around re-layouting and synchronization of the sidebar contents.
   * Update indent level and parent information correctly for descendant tabs orphaned by tab detaching via any operation ouside of TST.
   * Imitate tab focus behavior about Firefox's `browser.tabs.insertRelatedAfterCurrent` and `browser.tabs.selectOwnerOnClose` more correctly.
   * Never load pending tabs after they are moved across windows.
   * Fix unexpected fail of drag-and-drop of selected multiple trees after drag-and-drop across windows.
   * Open `about:reader` URL bookmarks with their original URL (because addons cannot open `about:reader` URLs.)
   * Always expose the "Manage Devices..." item under the "Send Tree to Device" menu [in the tab context menu, if it is running on Fennec](https://github.com/piroor/treestyletab/issues/3174).
   * Brush up wording of "other tabs" in Japanese locale.
   * Reset configs more safely with the "Reset" in the options page.
   * Change the method to keep space to show auto-hidden scrollbar: using `margin` instead of `padding` in `tab-item-substance`.
   * Never change coloring of auto-hidden scroll bar.
   * Reintroduce support for `@import` rule in user styles.
   * Totally reconstruct [API to insert extra contents to TST's sidebar area](https://github.com/piroor/treestyletab/wiki/Extra-Tab-Contents-API). Now we can insert arbitrary UI element above/below all tabs, and track events about keyboard input and focus.
   * Respond to a [`get-tree`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#get-tree-information) request more certainly even if it is requested with a `Tab.id` and from a `tabs.onCreated` listener.
   * Add a new log module `sidebar/tst-api-frontend`.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
 - 3.8.26 (2022.7.15)
   * Make some user styles written for old versions of TST effective. See [the related issue](https://github.com/piroor/treestyletab/issues/3153) also for more details.
   * Prevent zoom-in/out by pinch-in/out on macOS.
   * Add a secret option `enableWorkaroundForBug1763420_reloadMaskImage` for an ability to deactivate a workaround for the [missing icons problem](https://github.com/piroor/treestyletab/issues/3142).
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.8.25 (2022.7.8)
   * Restructure options about new tabs behavior to make more understandable.
   * Introduce workaround for [missing icons problem](https://github.com/piroor/treestyletab/issues/3142).
   * Add special favicons for blocked pages.
   * Update `fr` locale by [tbertels](https://github.com/tbertels). Thanks!
 - 3.8.24 (2022.6.2)
   * Shift twisties in tabs to avoid covered by the scrollbar, on macOS, Linux and Windows 11.
   * Keep label of group tabs correctly after they are moved.
   * Send `tab-mouseover` and other notifications to helper addons correctly after the sidebar is reopened.
   * Better auto-sizing of the dialog for confirmation on grouping of tabs.
   * Deactivate a workaround of problems around wrong coordinates of `dragend` events on Firefox 99 and 100 (the [bug 1767165](https://bugzilla.mozilla.org/show_bug.cgi?id=1767165)) on other versions.
   * API improvement: Add a new notification message type [`new-tab-processed`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-the-tst-finishes-its-handling-for-a-newly-opened-tab) to handle new independent tabs.
 - 3.8.23 (2022.5.1)
   * Introduce a workaround of problems around wrong coordinates of `dragend` events on Firefox 99 and later (the [bug 1767165](https://bugzilla.mozilla.org/show_bug.cgi?id=1767165)). It reduces unexpected detaching of tabs especially on a rightside placed sidebar. This workaround can be disabled by unchecking `enableWorkaroundForBug1767165_fixDragEndCoordinates` via TST Options - "Development" - "All Configs".
 - 3.8.22 (2022.4.22)
   * [Now you can search bookmark folder items incrementally by key inputs, on the bookmarks folder chooser UI.](https://github.com/piroor/treestyletab/issues/3077)
   * Better auto-sizing of the dialog for confirmation of closing tabs.
   * Match appearance of multiselected tabs in the Proton theme to Firefox 99's one (follow to changes introduced at [the bug 1751807](https://bugzilla.mozilla.org/show_bug.cgi?id=1751807)).
   * Don't open dialogs as modal, on the debug mode.
   * API improvement: Add a new notification message type [`try-collapse-tree-from-other-expansion`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-unintentional-collapsion-of-expanded-tree-by-tst) to block collapsion of tabs from expansion of another tree.
 - 3.8.21 (2022.2.13)
   * Accept dragged items from TST Bookmarks Subpanel 1.2.4 and later.
 - 3.8.20 (2022.2.8)
   * Fix odd behaviors around drag operations on Firefox 97 and later.
   * Inherit container from the active tab to new tabs more safely by reopening, without losing their URL.
   * Accept double quotations in tab titles for a bookmark title.
   * Don't expand tree by long-press of the Ctrl key, when Ctrl-Tab handling is not granted.
   * Show "gear" favicon for "about:config" tabs (follow-up of a change on Firefox 98).
   * Update `de` locale by [SammysHP](https://github.com/SammysHP). Thanks!
 - 3.8.19 (2022.1.13)
   * Show tabs with readable background color on the combination of "High Contrast" theme and the dark color scheme of Windows 10, on Firefox 96.0 and later.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.8.18 (2021.12.26)
   * Keep TST's sidebar page loaded in regular tabs even if tabs are dropped on some situations, for example a combination with [Tree Style Tab in Separate Window](https://addons.mozilla.org/firefox/addon/tst-in-separate-window/) and TST's option to deactivate tab detaching.
   * Add a secret option to deactivate sync configs across devices via Firefox Sync (TST's options => Development => All Configs => `syncEnabled`). This was introduced for a workaround about [high CPU usage problem triggered by sync](https://github.com/piroor/treestyletab/issues/3057).
 - 3.8.17 (2021.12.15)
   * Attach tabs sent from other devices to the tree correctly, even if they are sent while the receiver Firefox is not running and `browser.tabs.insertAfterCurrent` is `true`.
   * Put a set of tabs from other device together in a place instead of jumped positions if possible, when `browser.tabs.insertAfterCurrent` is `true`. (Set a secret option `fixupOrderOfTabsFromOtherDevice` to `false` when you want to deactivate the behavior.)
   * Respect the right-to-left mark at the beginning of a page title.
   * Better appearance of the counter for collapsed descendant tabs in the Sidebar theme.
   * Don't collapse tree by double-click on tab closeboxes. It accidentally collapsed the closing tree and closed all descendant tabs unexpectedly.
   * Treat middle-click and accel-click actions on the "New Tab" command in the context menu on tabs same to actions on the "New Tab" button, in the sidebar.
   * `<tab-item-substance>`, `<tab-label>` and `<span class="label-content">` now inherit `data-tab-id` and `data-window-id` attributes from the parent element (`<tab-item>`) for more customizability with custom user styles.
   * Highlight tabs with "attention" class same as Firefox's native tabs even if they are not faviconized.
   * Use highly-visible (darker) background certainly with the "High Contrast" theme on Linux.
 - 3.8.16 (2021.11.11)
   * Fade-out long tab labels to left or right, only based on the direction of the label text themselves instead of a global option.
   * Remove an option to set global text direction of tab labels.
   * Update `ko` locale by [OctopusET](https://github.com/OctopusET). Thanks!
 - 3.8.15 (2021.10.25)
   * Apply container information saved by [Container Bookmarks](https://addons.mozilla.org/firefox/addon/container-bookmarks/) correctly for tabs opened from a bookmark folder by the "Open All as Tree" context menu command.
   * Collapse tabs dropped onto a collapsed tree correctly, when the drop target parent tab is kept collapsed by TST Lock Tree Collapsed.
   * Add a secret option to deactivate API for other addons: `APIEnabled`
   * Update `zh_TW` locale by [SiderealArt](https://github.com/SiderealArt). Thanks!
 - 3.8.14 (2021.10.15)
   * Apply given colors to the toolbar button icon, menu icons and the sidebar header icon, if the theme provides rich information (ex. Colorways of Firefox 95 and later).
 - 3.8.13 (2021.10.3)
   * Fix unexpectedly invisible children when a parent tab is restored and collapsed tabs are re-attached to the restored parent.
   * Outdent tab via API correctly when a child tab is outdented to the root level with its descendants.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
 - 3.8.12 (2021.8.26)
   * Update scrollability status of the tab bar even if there are some "hidden via WebExtensions API, but visible by CSS hack" tabs.
   * Reduce (deactivate) mis-detection of the sidebar position on some unstable cases: leftside non-primary and high-dpi screen.
   * Use an info icon same to the one in the Proton theme of Firefox itself, for network error pages.
   * Suppress unexpected expansion after a parent tab lost its focus, while tab swhiching via Ctrl-Tab.
   * Open the options page when some drag-and-drop options are chosen in the shorthand menu on the toolbar icon.
   * Reload the sidebar automatically for unexpected fatal error while its initialization, to reduce failing of sidebar initialization.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
   * Update `ko` locale by [OctopusET](https://github.com/OctopusET). Thanks!
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
 - 3.8.11 (2021.8.17)
   * Never show unexpected confirmation about "Right Side" appearance for the sidebar panel shown at the left side.
 - 3.8.10 (2021.8.17)
   * Show a confirmation to apply "Right Side" appearance for the sidebar panel shown at the right side when it is initially detected.
 - 3.8.9 (2021.8.15)
   * Apply appearance matching to sidebar position (left or right) automatically by default. After you switch the siderbar position, you need to reopen TST's sidebar panel to apply  matching apperance.
   * Introduce an expert option to allow detach dragged tab from the window even if it is dropped near the sidebar, for people using `privacy.resistFingerprinting`=`true`.
   * Better tree restoration on browser startup, if the delay to detect duplicated tabs is configured for recent versions of Firefox.
   * Better compatibility with addons which reopen the initial tab of a new window immediately (e.g. Temporary Containers).
   * Import and export all configs more safely with sanitization of device specific config keys.
   * API improvement: introduce new notifications [`tabbar-overflow` and `tabbar-underflow`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-the-tab-bar-becomes-scrollable-or-unscrollable).
   * API improvement: [`scrolled` notification](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#messages-notified-by-mouse-wheel-rotation) now provides new property `overflow` indicating overflow state of the tab bar.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.8.8 (2021.7.17)
   * Clear indentation of left tabs correctly after multiple ancestors are closed at a time.
   * Allow to drop Firefox's native tabs to TST's sidebar. (regression on recent versions)
   * Give static `aria-label` for in-tab button elements. This change should improve compatibility with some voice recognition systems including Dragon.
 - 3.8.7 (2021.7.8)
   * Fix odd appearance of the Photon theme. (regression on 3.8.5)
   * Calculate total height of visible tabs more safely.
 - 3.8.6 (2021.7.7)
   * Fix visual corruption on very old versions of Firefox. (regression on 3.8.5)
 - 3.8.5 (2021.7.6)
   * Breaking change around DOM structure of tabs:
       * Each tab now has `tab-item-substance` as a mid-level container between `tab-item` and tab content elements like `tab-favicon`.
         If you use any custom user styles, [`>` (child combinator)](https://developer.mozilla.org/en-US/docs/Web/CSS/Child_combinator) after `tab-item` in selectors need to be removed.
         [Here are more hints to update selectors](https://github.com/piroor/treestyletab/discussions/2960#discussioncomment-972745).
       * Helper addons depending DOM structure of TST 3.8.4 or older versions may not work.
   * Open bookmarks including `about:newtab` correctly.
   * Init list of external addons for permissions correctly.
   * Reduce annoying errors in the error console.
   * API improvement: introduce a new place `indent` [to insert extra tab contents](https://github.com/piroor/treestyletab/wiki/Extra-Tab-Contents-API#how-to-insert-extra-contents-to-tabs).
   * API improvement: introduce [`parent`, `parent-of-<id>`, `root` and `root-of-<id>` keywords to get tabs based on tree structures](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#basics-to-specify-tabs).
 - 3.8.4 (2021.6.20)
   * Update overflow state of tabs more correctly to avoid unexpected covering of the bottom most tab with the new tab button.
   * Update visibility of tab context menu items correctly even if it the initial run.
   * Restore tree structure more correctly for tabs reopened via Shift-Ctrl-T after closing of multiple tabs at a time.
   * Allow to override size of pinned tabs area (`--pinned-tabs-area-size`), subpanel area (`--subpanel-area-size`), and new tab button area (`--after-tabs-area-size`) easily by overriding these variables with custom user style.
   * Rescue errors of options UI initialization, and reveal options UI even if some options don't work.
   * Don't close the new tab button long-press menu on mouseup. (regression on 3.8.2)
   * Restore lost compatibility with user styles containing `--multiselected-color`. (regression on 3.8.2)
 - 3.8.3 (2021.6.13)
   * Recontstruct "Proton" theme for better compatibility with Firefox's themes, dark mode of the platform, and GTK theme.
   * Avoid needless 1sec delay of confirmation dialogs.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.8.2 (2021.6.11)
   * More natural appearance of the theme "Proton" matching to Firefox's Proton theme.
   * The new tab button is now draggable as a link to the URI `about:newtab`, with the Shift key. This means that you can open a new tab at arbitrary position in the sidebar via drag and drop.
   * Add icons to the new tab action selector panel for better user experience.
   * Accessible labels of faviconized tabs from screen readers and voice recognition systems.
   * Allow to open `about:newtab` links dropped in the sidebar.
   * Show confirmation dialogs in the sidebar more safely even if they are triggered by quick actions.
   * Never open new tab by middle click on confirmation dialogs shown in the sidebar.
   * Never show invalid "undefined" item in the list of other devices.
   * Apply the height of the user style editor immediately when a different value is imported.
   * Open new blank tab as a child correctly, even if the insertion position is configured as "no control" or "next to the recently opened".
   * Re-introduce an option to change the color of the toolbar icon, for better accessibility.
   * Don't clear drop position marker while dragging, on Linux environment.
   * Save changed config of the new tab insertion position via the right click menu on the toolbar button correctly.
   * Try applying the background color to the sidebar ASAP.
   * Allow to toggle muted state of tabs even if it is not sound-playing (if the mute button is shown forced by custom user styles).
   * Subpanel contents now have its owner window's ID as the `windowId` URL parameter, [by NiklasGollenstede](https://github.com/piroor/treestyletab/pull/2899). Thanks!
   * Subpanel is now restricted to a page contained in the provider extension itself, [by NiklasGollenstede](https://github.com/piroor/treestyletab/pull/2898). Thanks!
   * API improvement: Add ability to handle and override events on the new tab button via [notification messages with types `new-tab-button-mousedown`, `new-tab-button-mouseup` and `new-tab-button-clicked`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-the-new-tab-button-is-clicked).
   * API improvement: Add ability to control extra contents in the new tab button via [messages with types `set-extra-new-tab-button-contents` and `clear-extra-new-tab-button-contents`](https://github.com/piroor/treestyletab/wiki/Extra-Tab-Contents-API#extra-contents-in-the-new-tab-button).
   * API behavior change: [`tab-clicked` type message](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-a-tab-is-clicked) is now delivered only when both `tab-mousedown` and `tab-mouseup` are not canceled.
   * Update `de` locale by [SammysHP](https://github.com/SammysHP). Thanks!
   * Update `ko` locale by [BoredSomeone](https://github.com/BoredSomeone). Thanks!
 - 3.8.1 (2021.5.7)
   * Prevent inifinite toggling of the sidebar scrollbar on macOS, when there are enough number of tabs which triggers overflowing. The fix was unexpectedly lost on the released version 3.8.0.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.8.0 (2021.5.5)
   * Restructure behaviors about closing and moving of a parent tab.
       * In the sidebar, now there are some permanently fixed behaviors and some configurable presets:
           * Closing a parent tab with collapsed tree: closes the entire tree.
           * Moving a parent tab with collapsed tree: moves the entire tree.
           * Moving a parent tab with expanded tree: behaves according to configurations under the section "Drag and Drop".
       * There is a preset for people using Firefox's native tab bar as an UI to operate solo tab. In this case all tab operations done outside of the sidebar (Firefox's native tab bar, keyboard shortcuts, or other addons) are treated as operations for solo tabs, not tree of tabs.
       * There is a preset for people desireing TST to control tabs as trees always. In this case all tab operations are treated same as operations in the sidebar, even if it is done on Firefox's native tab bar, keyboard shortcuts, or other addons.
       * Otherwise you can configure behaviors for each case: closing of a parent with expanded tree in the sidebar, closing of a parent with collapsed/expanded tree outside of the sidebar, moving of a parent with collapsed/expanded tree outside of the sidebar, and more options for cases with closed sidebar.
   * Better accessibility information for the sidebar. This change should help [controlling of the sidebar via speech recognition](https://github.com/piroor/treestyletab/wiki/How-to-control-Tree-Style-Tab-via-speech-recognition).
   * Add the simulated "New Tab" context menu command on tabs.
   * "Close Tabs to the Bottom" and "Close Other Tabs" context menu commands now skips collapsed descendants of the context tab.
   * Open tabs from a bookmark folder with correct order. (This looks to be a regression on recent versions.)
   * Prevent inifinite toggling of the sidebar scrollbar on macOS, when there are enough number of tabs which triggers overflowing.
   * On macOS, in-tab padding is correctly applied avoiding the scrollbar covers clickable UIs. (It was applied to wrong side.)
   * Proton theme: Show container identifier line at top of pinned tabs.
   * Proton theme: Remove separator border between pinned tabs and regular tabs.
   * Apply the icon color or the text color defined by the active theme to TST's toolbar button icon, context menu icon, and the sidebar panel switcher.
   * Rebuild sidebar contents more certainly when mis-synchronization between the main process and the sidebar contents is detected.
   * Becomes to more robust around tabs reopened immediately by other addons like Temporary Containers.
   * Becomes to more robust around closing/moving of parent tabs as solo tabs.
   * Don't show needless "Send Tab to Device" simulated context menu item in the context menu on non-tab area.
   * Open duplicated tabs based on the configuration more correctly.
   * Expose an expert option UI to control the number of scroll lines for keyboard shortcuts.
   * The height of the subpanel is now saved and restored for each provider addon.
   * Better appearance for the subpanel switcher: more easily recognized as a switcher UI.
   * Accept icon images with non 16px size for the subpanel switcher.
   * API improvement: now you can specify [`initialHeight` or `fixedHeight` for your subpanel](https://github.com/piroor/treestyletab/wiki/SubPanel-API#how-to-register-a-subpanel).
   * API improvement: [custom state of tabs](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#apis-to-set-custom-state-for-tabs) are added/removed safely even if they are given as any type value not a string.
   * API improvement: Support CSS length `delta` and `position` parameters for the [`scroll` API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#scroll-the-tab-bar).
   * API improvement: Support `duration` parameter for the [`scroll` API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#scroll-the-tab-bar).
   * API improvement: Add new API [`stop-scroll`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#scroll-the-tab-bar) to cancel in-progress scroll animations.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.7.4 (2021.3.31)
   * Add a theme like [Proton](https://www.omgubuntu.co.uk/2021/02/try-firefox-proton-redesign-ubuntu) experimentally. Proton is the next UI theme of Firefox itself.
   * Rename the theme "Plain" to "Photon". Photon is the current UI theme of Firefox itself.
   * Restructure tab context menu items to match to the one on Nightly 89.0a1.
   * Add a new expert option to close a parent tab as a solo tab by triggers outside of TST, even if it has collapsed children, with visible sidebar.
   * Increase the maximum size of the user styles about 12KB.
   * Add a [debug option to configure the delay to detect duplicated tabs](https://github.com/piroor/treestyletab/issues/2845).
   * API improvement: introduce [`create` which creates a new tab bypassing TST's tab position control behaviors](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#open-new-tab-bypassing-tsts-tab-control-behavior).
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.7.3 (2021.3.1)
   * Add support for Firefox 88+ compatible "Close Tabs to the Left (Top)" context menu command.
   * Prevent the cached helper addon IDs to be synchronized via Firefox Sync. This should solve problems around initialization of helper addons after TST is updated dynamically.
   * Don't apply "Tabs from any other trigger" option for new tabs opened from TST's new tab button and the new tab action menu.
   * Show tab drag feedback images at bottom-right of the cursor like Firefox does, for better visibility of drop targets.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.7.2 (2021.2.19)
   * Limit maximum rows of pinned tabs (50% height of the sidebar by default) and allow to scroll pinned tab rows with the wheel.
   * Keep tree structure more robustly for tabs immediately closed and reopened with different contaienr by any other addon.
   * Don't restore closed tabs doubledly on a restoration with Ctrl-Shift-T.
   * Restore root level tabs to their original position correctly, even if "new tabs from any other trigger" option is changed. (regression on recent versions)
   * Clean up only dummy group tabs even if "Close descendants too" is chosen for options under the "When a parent tab is closed or moved just as a solo tab" => "Custom" section.
   * Apply "When a parent tab is closed or moved just as a solo tab" => "Recommended behavior for people who still use the native tab bar of Firefox itself also" => "Replace closed parent with a dummy tab and keep the tree" behavior correctly. (regression on recent versions)
   * Show confirmation for closing descendants when a collapsed tree is closed via keyboard shortcuts. (regression on recent versions)
   * Move detached descendants after all other existing descendants automatically, to keep correct tree structure. (regression on recent versions)
   * Add an expert option to change acceptable accelerator key to match the one on Firefox itself modified via `ui.key.accelKey`.
 - 3.7.1 (2021.2.12)
   * Consistent the position of the new tab action selector button in both regular and private windows.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.7.0 (2021.2.9)
   * Show in-tab container indicators (colored bars) with a styling more similar to Firefox's native one.
   * Introduce syntax highlighing in the user styles editor (based on the [CodeMirror](https://codemirror.net/).)
   * Remember the height of the user styles editor.
   * Cancel the visual gap of tabs produced with dynamically showing/hiding toolbars only when it is triggered by mouse operations on the sidebar in regular windows (not fullscreen mode), by default.
   * Add a new expert option to control how tabs to be opened for any other cases not covered by existing options.
   * Deactivate "Reopen in Container" and other container tab related features for private windows, like as Firefox itself does.
   * API improvement: introduce [`*-of-<id>` suffixed keywords to get tabs based on relations from any arbitrary tab](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#basics-to-specify-tabs).
   * API improvement: introduce [`lastDescendant` keyword to get tabs based on tree structures](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#basics-to-specify-tabs).
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
   * Update `de` locale by [SammysHP](https://github.com/SammysHP). Thanks!
 - 3.6.5 (2021.1.8)
   * Show favicons same to Firefox's built-in for `about:logins`, `about:profiling`, `about:protections` and `about:robots` tabs.
   * Detect tabs opened from external applications correctly. (The detection result was wrong: only new tabs opened with `openerTabId` while all Firefox windows were inactive were detected as "opened by external applications".)
   * Don't show not-initialized-yet menu elements while the startup process.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.6.4 (2020.12.21)
   * Prevent to mis-shift the sidebar content with regular tabs, non-fullscreen windows placed at coordinates like (*, 0).
   * Expose an expert option to deactivate shifting of the sidebar contents with temporarily shown toolbars.
   * Fix incompatibility with [Tree Style Tab Mouse Wheel](https://addons.mozilla.org/firefox/addon/tree-style-tab-mouse-wheel/) on Firefox 84 and later. ([Thanks to @MISONLN41!](https://github.com/piroor/treestyletab/pull/2784))
   * Ensure moved active tab visible even if it is moved via keyboard shortcuts Ctrl-Shift-PageUp/PageDown.
   * Turn moved active tab visible even if it is moved from an collapsed tree to the top level via keyboard shortcuts.
   * Hide the dummy tab behind the background carten completely.
   * Provide custom properties for theme colors with different opacity, with a numeric suffix like `-10` per 10%. For example `--theme-colors-tab_background_text-30` means "the color ame to `tab_background_text` but 30% opacity".
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.6.3 (2020.12.2)
   * Cancel the visual gap of the sidebar contents when visibility of Firefox's toolbar is toggled for some special cases: about [the bookmarks toolbar for new tabs on Firefox 84 and later](https://bugzilla.mozilla.org/show_bug.cgi?id=727668), and about the navigation toolbar in the fullscreen mode. You can access invisible tabs top of the sidebar with hovering on the top edge of the sidebar contents.
   * Context menu commands "Close Other Tabs" and "Close Tabs to Bottom" now don't close hidden tabs like Firefox's native commands.
   * Better compatibility with other addons around tabs moved across windows by other players like [Simple Tab Groups](https://addons.mozilla.org/firefox/addon/simple-tab-groups/). TST now don't clear `openerTabId` of such tabs.
   * Better response for F1 key or the toolbar button to toggle the sidebar on Firefox 73 and later.
   * Reduce the timeout to kill zombie connections for an already closed sidebar, from 5 seconds to 0.5 seconds.
   * Restore tree strucutre correctly for a tab which was a parent and reopened via Ctrl-Shift-T.
   * Network error pages now have the warning favicon rendered with visible color, like Firefox's native tabs.
   * No drag session is started anymore for tabs when `Do nothing / Do nothing` is chosen for the drag action.
   * Prevent starting of accidental drag sessions for clicked tabs from Firefox's bugs around IPC more aggressively.
   * Create bookmarks to the bookmarks toolbar by default like Firefox 84 and later.
   * Guide to click the button in a desktop notification with the phrase "click the button" instead of "click here", on Linux environment.
   * Avoid losing the cusror position of the input field for the user styles while typing, more certainly.
   * Scroll the sidebar to newly opened tabs even if animation effects are disabled. (regression on 3.5.33)
   * Indicate new tabs opened outside of the visible area with blue flash even if animation effects are disabled. (regression on 3.5.33)
 - 3.6.2 (2020.11.19)
   * Stable toggling of the sidebar via F1 key or the toolbar button. (The action was sometimes broken unexpectedly due to zombie connections between closed sidebar pages and the background page.)
   * Never lose the cusror position of the input field for the user styles while typing.
   * Suppress unexpected detaching or moving of tabs from unexpectedly dispatched `dragend`, more aggressively.
   * Add new choice to disable drag-and-drop of tabs completely, for experts.
   * Fix API error: `{ type: 'get-tree', windowId: (integer) }` now returns an array of root tree items (instead of just single tree item), as described at the API document.
 - 3.6.1 (2020.11.10)
   * Fix broken custom confirmation dialogs. (regression on 3.6.0)
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.6.0 (2020.11.06)
   * Implement the "Send Tab to Device" context menu command based on Firefox Sync. It is just a workaround implementation based on the Sync Storage, because [a genuine WebExtensios API to use Firefox Sync won't be implemented for now](https://bugzilla.mozilla.org/show_bug.cgi?id=1417183).
   * Remove "Group Tabs", "Ungroup Tabs", "Indent" and "Outdent" menu commands and keyboard shortcuts. Now they are separated to a helper addon [TST More Tree Commands](https://addons.mozilla.org/firefox/addon/tst-more-tree-commands/).
   * Better compatibility with addons providing features to move tabs across windows, e.g. [Simple Tab Groups](https://addons.mozilla.org/firefox/addon/simple-tab-groups/). Now TST keeps tree structure of moved tabs more safely.
   * Update overflow status of the tab bar after tabs are moved across windows.
   * On macOS, show custom dialogs in a temporary tab instead of a window if the browser window is in the fullscreen mode. (Because to avoid custom dialogs to be oepend as new fullscreen windows.)
   * Support "toolbar" color for container icons.
   * Support "fence" icon of [Facebook Container](https://addons.mozilla.org/firefox/addon/facebook-container/) addon for container icons, [by maciekmm](https://github.com/piroor/treestyletab/pull/2748). Thanks!
   * Add debug options to activate platform specific behaviors.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
   * Rename intenral directory name of the Korean locale from `kr` to `ko`, by [dfkdream](https://github.com/dfkdream). thanks!
 - 3.5.34 (2020.10.22)
   * Create group for tabs opened from a pinned tab correctly, even if "no control" is chosen for the insertion position of new child tabs. (regression on 3.5.33)
 - 3.5.33 (2020.10.20)
   * Add an explicit choice to open new child tabs at the position next to the recently opened child or the opener parent tab, like Firefox does with the preference `browser.tabs.insertRelatedAfterCurrent`=`true`.
   * Add an expert option to insert new child tabs at the top or the end, when they are dropped onto a parent.
   * Add some expert options to configure checkbox status of group tabs created for each context.
   * Simulate Firefox's focus control behavior like the combination `browser.tabs.insertRelatedAfterCurrent`=`true` and `browser.tabs.selectOwnerOnClose`=`true` more correctly. (On old versions the parent tab was unexpectedly became the successor of a closed child tab even after manual focus changes.)
   * More stabilize behaviors around auto-grouping of tabs opened from a pinned tab.
   * Don't reload tab inifinitely when a URL is loaded on a group tab (it was originally reported as the [bug 1671500](https://bugzilla.mozilla.org/show_bug.cgi?id=1671500).)
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.32 (2020.10.11)
   * Save "Warn me when I attempt to close multiple tabs" checkbox state correctly for the confirmation dialog about closing multiple tabs via the closebox.
   * Handle tabs which are immediately opened and closed more safely. It will improve compatibility with other tab addons which reopen new tabs, e.g. Temporary Containers.
   * Handle closing of multiple tabs more safely for already closed tabs.
   * Scroll the tab bar to expanded tree. (regression on recent versions)
   * Scroll the tab bar to expanded tree even if animations are disabled.
   * Restore closed tree with their original order and tree structure more correctly.
   * Keep and restore checkbox state of group tabs correctly. (regression on recent versions)
   * Fill the user styles field with imported configs immediately.
   * Accept `ext+treestyletabi:sidebar` as an alias of `ext+treestyletab:tabbar`.
 - 3.5.31 (2020.10.4)
   * Restore group tab title correctly. (regression on 3.5.30)
 - 3.5.30 (2020.10.4)
   * Add ability to specify arbitrary title for the sidebar page with the parameter `title`, like `ext+treestyletab:tabbar?title=...`. This is for better compatibiliy with helper addons using TST's sidebar page e.g. [Tree Style Tab in Separate Window](https://addons.mozilla.org/firefox/addon/tst-in-separate-window/).
   * Load sidebar page with the chosen builtin theme immediately when it is loaded via `ext+treestyletab:tabbar` URL. This is for better compatibiliy with helper addons using TST's sidebar page e.g. [Tree Style Tab in Separate Window](https://addons.mozilla.org/firefox/addon/tst-in-separate-window/).
   * Apply browser theme and user styles to the sidebar page more safely when the builtin theme information is not specified via the URL parameter. [Thank you Lej77!](https://github.com/piroor/treestyletab/pull/2733)
 - 3.5.29 (2020.10.4)
   * The "Load from File" button for the user styles now allows you to choose images and embed them as data: URIs.
   * The user styles input field now accepts drag and drop of files (but this new behavior is available only when the options page is opened in a separate tab instead of embedded in the addons manager, due to [the bug 1408756](https://bugzilla.mozilla.org/show_bug.cgi?id=1408756)).
   * Reopen new tab from external application with specific containers correctly.
   * Never reopen a new tab with a container inherited from the current tab or the parent tab, when the tab is opened with non-default container.
   * Never show needless vertical scrollbar in group tabs even if there are too many tree items.
   * Never draw tree of tabs multiple times in a group tab. (regression on recent versions)
   * Support two digits year with the placeholder `$SHORT_YEAR%` for names of generated bookmark folders.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.28 (2020.9.29)
   * Better visibility of active tabs and closeboxes on the high contrast mode.
   * Fix regressions on 3.5.24 around auto-correcting of tabs order after multiple opened tabs.
   * Fix wrong successor tab control around child tabs and their closed opener parent tabs: the next sibling of a closed child active tab will become active instead of the parent tab.
   * Initialize restored group tabs more certainly.
   * Search text dropped onto the sidebar with the default search engine correctly.
   * Add regular choices for drag and drop options to prevent detaching of dropped tabs to a separate window.
   * Add ability to control container of new tabs from three options: no inheritance, inherit from the current tab, or inherit from the tree parent.
   * Show throbber with the color same to tab labels on a dark theme.
   * Remove needless underline of tab labels on the "Sidebar" theme.
   * Set "Plain" as the default theme on Windows and Linux correctly.
   * Fix wrong behaviors of "All Configs" UI: apply imported configs to options UI immediately and treat decimal values as valid for some numeric options.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.27 (2020.9.6)
   * Reduce more visual motions when [they are reduced by platform configs](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion).
   * Add an expert option to activate animation effects regardless platform configs.
   * Update `de` locale by [SammysHP](https://github.com/SammysHP). Thanks!
 - 3.5.26 (2020.9.3)
   * Deactivate animation effects globally when [they are reduced by platform configs](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion).
   * Deactivate throbber animation when animation effects are reduced by platform configs.
 - 3.5.25 (2020.9.2)
   * Optimize performance around the "lock scroll position" behavior.
   * Add "Ungroup Tabs" context menu command.
   * Open the changelog from the update notification popup.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
   * Fix typo in Enghlish locale by [reaverxai](https://github.com/reaverxai). Thanks!
 - 3.5.24 (2020.8.28)
   * Simulate "lock scroll position of the tab bar while middle tabs are closed via mouse operations" behavior of Firefox's native tab bar.
   * Shrink the width of the confirmation dialog for closing tabs with very long titles.
   * Detect a tab is opened from a bookmark more certainly, even if its hostname starts with "www."
 - 3.5.23 (2020.8.26)
   * Drop support for some built-in themes: ["Vertigo"](https://github.com/piroor/treestyletab/wiki/Vertigo-theme-%28patch-for-the-theme-%22Plain%22%29) and ["Mixed"](https://github.com/piroor/treestyletab/wiki/Mixed-theme-%28patch-for-the-theme-%22Plain%22%29). They can be alternated with [user styles](https://github.com/piroor/treestyletab/wiki/Code-snippets-for-custom-style-rules#restore-old-built-in-themes).
   * Simulate appearance of close boxes in Firefox's native tabs more, for hover and active state.
   * Close the tab by click on the close box, even if the cursor has moved out from the close box and went back while the button is pressed, like close boxes in Firefox's native tabs.
   * Set default color of icons for the "No Decoration" theme.
   * Save cached tree state as a metadata related to each window instead of individual tab.
   * Attach tabs opened from dropped links to existing tree based on their position. (regression on recent versions)
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.22 (2020.8.12)
   * Shift-click to multiselect tabs between the clicked tab and the active tab correctly, even if it happens after focus move from outside of TST.
   * Restore closed tabs with their correct old position even if their visibility was switched by something other addons like Simple Tab Groups.
   * Save very large user style rules more safely.
 - 3.5.21 (2020.8.8)
   * Apply user style rules to group tabs again. (regression on 3.5.20)
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.20 (2020.8.7)
   * Use the SVG icon insetad of the PNG icon on all situations.
   * Apply system colors by default only on Linux with non-dark platform theme.
   * Extend the maximum size of the user style rules from 8KB to 48KB.
   * Notify new features with a desktop notification instead of an annoying tab.
 - 3.5.19 (2020.8.4)
   * Use the toolbar color defined in the theme as the background color of each tab surfaces.
   * Accept themes with colors defined in various formats `hsl()`, `hsla()`, and their variations.
 - 3.5.18 (2020.8.4)
   * Safely restore tree for reopened tab even if its old parent was already closed. (regression on 3.5.16)
   * Safely restore tree for reopened tab on the "Fix up tree structure with visible tabs automatically" mode. (regression on 3.5.17)
 - 3.5.17 (2020.8.3)
   * Undo closed tab at its correct old position, even it it was restored as a hidden tab on the startup.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.16 (2020.8.1)
   * Drop support for some built-in themes: ["Metal"](https://github.com/piroor/treestyletab/wiki/Metal-theme) and ["Plain Dark"](https://github.com/piroor/treestyletab/wiki/Plain-Dark-theme-%28patch-for-the-theme-%22Plain%22%29). They can be alternated with [user styles](https://github.com/piroor/treestyletab/wiki/Code-snippets-for-custom-style-rules#restore-old-built-in-themes).
   * Fix too dark color for active tabs from combinations of the Dark color scheme and a bright theme.
   * Apply a workaround for a problem: [unreadable text color on the "High Contrast" mode of Windows 10](https://bugzilla.mozilla.org/show_bug.cgi?id=1656637).
   * Respect tiling option specified by the browser theme, otherwise expand the background image as an un-repeatable when the aspect ratio of the image is wider than 4:1.
   * Apply system colors on Linux environments by default again.
   * Allow to attach restored hidden tab to other hidden tabs.
   * Suppress errors around dragging of non-tab data.
 - 3.5.15 (2020.7.30)
   * Expand the background image cited from the browser theme to cover the sidebar area, instead of repeating.
   * Don't attach restored tab to its old hidden parent when TST is configured to fix trees based on visible tabs.
 - 3.5.14 (2020.7.29)
   * Confirm to close tabs via context menu commands on the sidebar correctly. (regression on recent versions)
   * Always apply the "Photon" color scheme on Linux environments.
   * Always apply browser's theme to the sidebar (on Mixed, Plain and Vertigo).
   * Keep the tab in the root level, when a tab is moved or opened before a root tab. This improves compatibility with the Facebook Container.
   * Flexible width input field in the bookmark properties dialog.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.13 (2020.7.21)
   * List tabs to be closed/grouped in the confirmation dialog to represent which tabs are going to be operated.
   * Update tabs' activated, pinned/unpinned, hidden/shown, and collapsed/expanded states correctly. (regression on 3.5.12)
   * Highlight multiselected tabs on "Metal" and "Sidebar" theme correctly. (regression on 3.5.12)
   * Restore tree structure for "Undo Close Tabs" operation more correctly.
 - 3.5.12 (2020.7.12)
   * Stabilize handling of asynchronously notified messages from the background page to the sidebar page. As the result, wrong indentation and collapsed/expanded state should disappear especially around session restoration.
   * CSS selectors for container tabs like `tab-item[data-contextual-identity-name="Personal"]` is now available for user styles.
 - 3.5.11 (2020.7.12)
   * Show confirmation for multiple tabs closing after a tab is completely closed from outside of TST instead of showing before the tab disappears, for better response on tab closing.
   * Ignore click on the blank area if it is performed immediately after a click on a tab and at the same coordinates.
   * Add ability to import/export user styles.
 - 3.5.10 (2020.7.11)
   * Show fonts with normal weight on Windows 7 Classic theme.
   * Define default keyboard shortcuts statically with the `manifest.json`. It should reduce unexpected disappearing of default shortcuts. You can unbind default shortcuts on Firefox 74 and later, but it is impossible on older versions.
   * Don't produce any scrolling for popup menus (on the new tab button and others) if the focused item is already visible in the view area.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.9 (2020.7.10)
   * Constantly promote tab by drag and drop after its present parent tab. (regression on recent versions)
 - 3.5.8 (2020.7.10)
   * Fix incompatibility with [TST Hoverswitch](https://addons.mozilla.org/firefox/addon/tst-hoverswitch/) and other addons using `tab-mouseover` API [by Klemens Schlhorn, thanks!](https://github.com/piroor/treestyletab/pull/2633)
   * Reduce needless confirmation about closing of multiple tabs triggered by actions from outside of TST.
   * Fix unexpected missing centering of the startup tab.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.7 (2020.7.6)
   * Process redirection of shorthand URI (`ext+treestyletab:*`) with query parameters correctly.
 - 3.5.6 (2020.7.5)
   * Group "Close Tabs to the Bottom" and "Close Other Tabs" context menu items under a submenu "Close Multiple Tabs", like Firefox 78 does.
   * Add ability to restore the recently closed set of tabs, triggerred with a restoration of tabs in the set.
   * Activate/deactivate the animation effect for updating of indentation with the animation option.
   * Deactivate all animations automatically when animation effects are disabled by the platform itself.
   * Add ability to configure middle click on the new tab button same as Ctrl-click.
   * Quicken detection and grouping of new tabs opened from a bookmark folder.
   * Show the container name in the tooltip on container tabs, like Firefox does.
   * Better container support in group tabs.
   * Add ability to change column width in group tabs. Now custom style definition like `:root.group-tab { --column-width: 30em; }` does it.
   * Cancel TST's default action for click on tabs more correctly, via API notifications `tab-mousedown` and `tab-mouseup`.
   * Add ability to open the sidebar in separate window with the URI `ext+treestyletab:tabbar?windowId=(Window.id)`. This change should help addons like the [TST in Separate Window](https://addons.mozilla.org/firefox/addon/tst-in-separate-window/).
   * The count of opened tabbar pages are now notified to helper addons via the `sidebar-show` and `sidebar-hide` notification APIs.
   * Better responses for tab switching on Firefox 79 and later, with the new API `browser.tabs.warmup()`.
   * Reduce the total amount of sync storage a little, and cleanup of needless sync data. [It is limited until 100KB, and please remind that you cannot put data larger than 16KB for each option especially custom style rules.](https://github.com/piroor/treestyletab/issues/2623)
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.5 (2020.6.6)
   * Fix broken appearance of the sidebar after window move across multiple screens with different DPI.
   * Group new tabs automatically by default only when they are detected as tabs opened from bookmarks in one folder. As the result the configuration UI for auto-grouping feature is now very simplified.
   * Shrink clickable area of checkboxes and radio buttons in the options page.
   * Simuate Ctrl-click and Shift-click actions on the new tab button in Firefox's native tab bar. Now Ctrl-click opens a new next sibling tab with inherited container, and Shift-click opens a new window.
   * Expand tree if a new tab is added into a collapsed tree as a next of a parent tab with `browser.tabs.insertAfterCurrent`=`true`.
   * Unify the simulation option for `browser.tabs.closeTabByDblclick`=`true` to the  option for the double-click action on a tab.
   * Apply extra user styles to contents of group tabs also.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.4 (2020.5.5)
   * Show semi-modal dialogs more smartly. The annoying flash from a small window before the dialog is finally shown goes away.
   * Add an option to show dialogs in the sidebar, under the "Appearance" section of the options page. It takes back the old behavior around dialogs for confirmation and bookmarking.
   * Reduce needless space below rendered columns of tabs tree in group tab pages.
   * Better compatibility with recent versions of [Firefox Multi-Account Containers](https://addons.mozilla.org/firefox/addon/multi-account-containers/).
   * Better compatibility with [Container Bookmarks](https://addons.mozilla.org/firefox/addon/container-bookmarks/): now TST respects container information stored to bookmarks when TST opens bookmarks as a tree.
   * Support [drag-and-drop between TST's tabs and subpanels](https://github.com/piroor/treestyletab/wiki/SubPanel-API#drag-and-drop-between-your-subpanel-and-tst). This improvement includes a new API [`get-drag-data`](https://github.com/piroor/treestyletab/wiki/SubPanel-API#transfer-drag-data-from-a-subpanel-to-tst).
   * Support [native context menu on subpanels](https://github.com/piroor/treestyletab/wiki/SubPanel-API#how-to-provide-custom-context-menu-on-your-subpanel). This improvement includes a new API [`override-context`](https://github.com/piroor/treestyletab/wiki/SubPanel-API#override-the-context).
   * Unprefix `fake-contextMenu-*` API to `contextMenu-*`. But `fake-` prefixed verisons are still available for backward compatibilitty.
   * Update `de` locale by [SammysHP](https://github.com/SammysHP). Thanks!
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.3 (2020.4.28)
   * Handle dismissed semi-modal dialogs correctly.
   * Optimize semi-modal dialogs a little.
   * Optimize bookmark folder chooser UI for very large number of bookmarks.
   * Set the "Other Bookmarks" folder as the default choice of the bookmark folder chooser UI if the configured default folder was removed.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.5.2 (2020.4.25)
   * Improve implementation of semi-modal dialogs. Now it is more stable, more similar to native dialogs, more friendly for dark color scheme, and don't appear in the "Recently Closed Windows" list.
 - 3.5.1 (2020.4.24)
   * Show popup windows correctly on Firefox ESR68. (regression on 3.5.0)
 - 3.5.0 (2020.4.23)
   * Show dialogs as semi-modal popup windows.
   * Hide the context menu item "Reopen in Container" in private windows. This behavior is compatible to Firefox's one.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.4.10 (2020.4.19)
   * Open bookmarks as tabs with their correct title, via the "Open All as a Tree" context menu command on a bookmark folder.
   * Open bookmarks more correctly via the "Open All as a Tree", even if `browser.tabs.insertAfterCurrent` is `true`.
   * Introduce a new notification type API: [`try-fixup-tree-on-tab-moved`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-autofixing-of-tree-structure-for-moved-tabs).
 - 3.4.9 (2020.4.16)
   * Put bookmarks undar a new folder with their tree structure information automatically, when they are created from tabs via drag and drop.
   * Allow to move down a tree with the keyboard shortcut Ctrl-Shift-PageDown correctly.
   * Don't leave invisible orphans after only their parent tab is moved via drag and drop or other operations.
   * Show the fake context menu correctly even after any helper addon is unloaded.
   * Return root tabs for an API call like `{type:"get-tree",windowId}` correctly.
   * Notify `try-redirect-focus-from-collaped-tab` and `try-expand-tree-from-focused-collapsed-tab` with correct `focusDirection` for the first time or cases with a circulation.
   * Make tabs visible automatically when tabs are attached/detached via APIs.
   * [Performance improvement around APIs](https://github.com/piroor/treestyletab/issues/2554) by [account-login](https://github.com/account-login). Thanks!
   * Fix typo in English locale by [jaens](https://github.com/jaens). Thanks!
   * Update `zh_CN` locale by [no1xsyzy](https://github.com/no1xsyzy): add an access key for the menu item "Tree of tabs". Thanks!
 - 3.4.8 (2020.3.27)
   * Fix ghost "active, highlighted" state of newly opened tabs which lost its focus imediately.
   * Fix accidental unregistration of helper addons from unhandled errors.
   * Fix invalid `tab` property of `tab-mouseup` and `tab-clicked` notifications on mouseup after moving from non-tab element.
   * Suppress error ater the first regular (unpinned) tab restoration.
   * Better description for drag and drop behavior options.
   * Update `zh_CN` locale by [NightSharp](https://github.com/NightSharp). Thanks!
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.4.7 (2020.3.17)
   * Fix undroppability of links and some objects to tabs. (regression on recent versions)
   * Add a link to open the options page itself in a new tab, at the top of the page.
   * Add "Reset All" button to the bottom of the options page.
   * Update `de` locale by [SammysHP](https://github.com/SammysHP). Thanks!
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.4.6 (2020.3.12)
   * Add "Collapse this Tree Recursively" and "Expand this Tree Recursively" commands for the context menu and keyboard shortcuts.
   * Support inverted actions of some context menu commands with middle click: reload tree / reload descendants, close tree / close descendants, collapse tree one level / recursively, and expand tree one level / recursively.
   * Support multiselected tabs by some context menu commands: reload tree, reload descendants, close tree, close descendants, close others except the tree, collapse tree, and expand tree.
   * Add "Collapse this Tree Recursively" and "Expand this Tree Recursively" commands for the context menu and keyboard shortcuts.
   * Add an expert option to control the behavior when the current tab is closed with collapsed descendants and hidden sidebar.
   * Change the default behavior around closing tab without sidebar to "for people who use the native tab bar". It was unexpectedly overwritten by the auto migration mechanism.
   * Add a new option `recursively` to [`collapse-tree`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#collapse-expanded-tree) and [`expand-tree`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#expand-collapsed-tree) APIs.
   * Add a new paremter `button` to parameters notified to `fake-contextMenu-click` listeners.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.4.5 (2020.3.9)
   * Better compatibility to Firefox's native tabs around behavior and user experience about Ctrl-Click and Shift-Click on UI elements in tabs (twisties, sound playing buttons, and closeboxes). Now these actions just changes multizelection state of tabs.
   * Better compatibility with the combination of [TST Lock Tree Collapsed](https://addons.mozilla.org/firefox/addon/tst-lock-tree-collapsed/) and [TST Active Tab in Collapsed Tree](https://addons.mozilla.org/firefox/addon/tst-active-tab-in-collapsed-tr).
   * Add a new API notification message type: [`try-redirect-focus-from-collaped-tab`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-unintentional-focus-change-by-tst).
 - 3.4.4 (2020.3.8)
   * TST's tab is activated on a mousedown event. This behavior was unexpectedly lost at TST 3.1.0. (regression)
   * Skip collapsed tree while tab switching via Ctrl-Tab/Ctrl-Shift-Tab, including cases they are lcoked as collapsed by some other helper addons.
   * [`tab-mouseup` and `tab-clicked`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-a-tab-is-clicked) are notified even if `tab-mousedown` is canceled. I totally confused the spec about mouse events with key and input events. This fixes incompatibility regression with a helper addon [Move unloaded tabs for Tree Style Tab](https://addons.mozilla.org/firefox/addon/move-unloaded-tabs-for-tst/).
 - 3.4.3 (2020.3.7)
   * Better compatibility with known custom user styles.
 - 3.4.2 (2020.3.7)
   * Fix confused color scheme with the "Plain Dark" theme on Linux. (regression on 3.4.0)
 - 3.4.1 (2020.3.6)
   * Fix unclaickable sound playing indicator problem. (regression on 3.4.0)
 - 3.4.0 (2020.3.6)
   * Remove "Lock as Collapsed" feature. Now it is available as a helper addon: [TST Lock Tree Collapsed](https://github.com/piroor/tst-lock-tree-collapsed)
   * Remove "Tab Drag Handle" feature. Now it is available as a helper addon: [TST Tab Drag Handle](https://github.com/piroor/tst-tab-drag-handle)
   * Remove keyboard shortcut customization UI from the options page, because Firefox ESR68 has it.
   * Show in-content confirmations correctly (regression on lately versions of Firefox.)
   * Toggle muted state of descendants of collapsed tree more certainly.
   * Don't show throbber animation in a blank group tab if tree rendering is disabled.
   * More safe for bookmarks with URLs impossible to be opened by an addon.
   * More safe for non-tab drag data. (regression on recent versions)
   * Add checkbox to grant a permission required to show in-content confirmation.
   * Rename an option `autoExpandOnCollapsedChildActive` to `unfocusableCollapsedTab` and make effective on cases tabs going to be collapsed by collapsing parent tree.
   * Better support for a special favicon about `about:devtools-toolbox` tabs.
   * Add new API message types: [`set-extra-tab-contents`, `clear-extra-tab-contents` and `clear-all-extra-tab-contents`](https://github.com/piroor/treestyletab/wiki/Extra-Tab-Contents-API).
   * Add new API notification message types: [`tab-dblclicked`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-a-tab-is-clicked), [`tree-collapsed-state-changed`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-tree-is-collapsed-or-expanded), [`try-move-focus-from-collapsing-tree`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-unintentional-focus-change-by-tst), [`try-expand-tree-from-focused-parent`, `try-expand-tree-from-focused-bundled-parent`, `try-expand-tree-from-attached-child`, `try-expand-tree-from-focused-collapsed-tab`, `try-expand-tree-from-long-press-ctrl-key` and `try-expand-tree-from-end-tab-switch`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#suppress-unintentional-expansion-of-collapsed-tree-by-tst).
   * <del>Notifications and operations [`tab-mouseup`, `tab-clicked` and `tab-dblclicked` following to `tab-mousedown`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-a-tab-is-clicked) are now canceled by any leading notifications.</del>
   * Don't deliver messages around incognito windows to other addons, if they are not allowed to access incognito windows.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.3.6 (2020.2.21)
   * "Bookmark this Tree" context menu command now bookmarks all multiselected tabs and thier descendants.
   * Open dummy group tab with loaded state always, when it is opened by "Open All as a Tree" context menu command on bookmark folders.
   * Apply "Mute Tab" and "Unmute Tab" context menu commands to the tree recursively when the target tab has collapsed descendants. If you run these commands on an expanded tree, only target tabs are processed.
   * Apply muted/unmuted state to the tree recursively by clicking of the sound playing button only on a collapsed tree. If you click buttons on expanded tabs, only clicked tabs are affected.
   * Fix edge case problem of auto-tree-repair when tabs are switched to shown from hidden.
   * Fix edge case problem of tree attaching with hidden tabs.
   * Suppress needless reloading after some tabs are removed immediately after other tabs are moved.
 - 3.3.5 (2020.1.24)
   * Don't skip peinding (unloaded) tabs on Ctrl-Shift-Tab.
   * Skip collapsed tabs on Ctrl-Tab/Ctrl-Shift-Tab focus rotation more correctly, just after the active tab was closed.
   * Pinned tab is now droppable before the first unpinned tab.
   * Unnpinned tab is now droppable after the last pinned tab.
   * Detect drop position on a tab as top or bottom for pinned but not-faviconized tabs.
   * Add an expert option to control the behavior: collapse other trees when a collapsed tree is auto-expanded by a long-dragover.
   * Update `ru` locale by [wvxwxvw](https://github.com/wvxwxvw). Thanks!
 - 3.3.4 (2020.1.14)
   * Fix unexpected error from cyclic references.
   * Reduce accidental modifications of the tree structure after tabs are shown/hidden.
   * Skip collapsed tabs on Ctrl-Tab/Ctrl-Shift-Tab focus rotation more correctly, just after the active tab was closed.
   * Add `kr` locale by [BoredSomeone](https://github.com/BoredSomeone). Thanks!
 - 3.3.3 (2020.1.12)
   * Support Firefox versions after the [bug 1565170](https://bugzilla.mozilla.org/show_bug.cgi?id=1565170) is fixed.
   * Fix confused tab focus after some tabs are hidden and shown.
   * Don't expand locked-collapsed tree with a long press of the Ctrl key while Ctrl-Tab/Ctrl-Shift-Tab tab switching is in progress.
   * Allow to expand locked-collapsed tree when a descendant tab gets focus directly.
   * Hide options and other tab contents until they are initialized.
 - 3.3.2 (2020.1.9)
   * Ignore double click on any clickable UI in tabs except the closebox, to prevent accidental close or other reactions.
 - 3.3.1 (2020.1.9)
   * Add ability to toggle locked-collapsed state of a tree by double click.
   * Don't expand locked-collapsed tree when a new child tab is attached.
   * Update counter of collapsed descendants correctly on tabs restored from the cache. (regression on recent versions)
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.3.0 (2020.1.8)
   * Introduce the "Lock as Collapsed" feature. When the state is locked via the context menu command or a keyboard shortcut, TST keeps the tree collapsed when it or its any descendant get focused.
   * Show "Open All as a Tree" in the bookmarks context menu only when the context menu is opened on a folder.
   * Add an option to avoid pending (discarded) tabs to be activated accidentally when the active tab is closed or an ancestor tree of the active tab is collapsed.
   * Introduce a new option to activate/deactivate the confirmation for closing multiple tabs with a normal click on a closebox of a parent tab with its collapsed subtree.
   * Change twisty's appearance to Photon-style one.
   * The delay to ignore too short drag action produced by the [bug 1561879 on macOS](https://bugzilla.mozilla.org/show_bug.cgi?id=1561879) become configurable.
   * Brush up options UI and hide expert options by default. And now more detailed options are exposed in the expert mode.
   * Add new API message types: [`toggle-tree-collapsed`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#toggle-collapsed-state-of-tree), [`lock-tree-collapsed`, `unlock-tree-collapsed` and `toggle-lock-tree-collapsed`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#set-locked-as-collapsed-state-of-tree).
   * Add more [special tab aliases for some API messages](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#basics-to-specify-tabs): `nextVisible`, `previousVisible` (`prevVisible`), and versions with the suffix `Cyclic`.
   * Add support for a special window ID `active` for an API message type [`scroll`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#scroll-the-tab-bar).
   * Reduce needless dependency to an outdated library [webextensions-lib-tab-id-fixer](https://github.com/piroor/webextensions-lib-tab-id-fixer), by adroitwhiz. Thanks!
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.2.6 (2019.12.27)
   * Apply dark color scheme to the sidebar only when the "Apply Browser Theme" option is active.
   * Give higher priority to the color scheme defined by the theme.
   * Don't break tree when multiple tabs are opened in the middle of an existing tree at just same time.
   * Add a new context menu command "Open All as a Tree including subfolders" for bookmark folders to open them recursively.
   * Don't open needless tabs for non-bookmark items by the "Open All as a Tree" command.
   * Open tabs from the "Open All as a Tree" command as discarded by default.
   * Update descendant tabs counter correctly when a child tab is detached from a window.
   * Add `bundledTabId` property to the [tab item returned/notified via the API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#data-format).
   * Add new proxied properties `deltaX` and `deltaZ` to [notified `scrolled` messages via the API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#messages-notified-by-mouse-wheel-rotation).
   * Unlocalize the name of this addon in Japanese, for better findability. As the result the parent context menu item for extra commands is renamed to "Tree of tabs".
   * Don't finish title editing of a group tab by hitting the Enter key to finish a text composition.
   * Don't refresh the subpanel when a helper addon is registered with no subpanel.
   * Fill the list of subpanels correctly after the sidebar is reloaded.
   * Pinned tab is now marked as "unread" only when their title is really changed in the background.
   * Update `ru` locale by wvxwxvw. Thanks!
   * Update `zh_CN` locale by Siyuan Xu. Thanks!
 - 3.2.5 (2019.11.14)
   * Show drop marker with visible color even when a dark color scheme is applied.
   * Show the scrollbar in the sidebar with dark color when a dark color scheme is applied on some themes: Plain, (Plain Dark,) Vertigo and Mixed.
   * Don't show accesskeys for command names on the keyboard shortcut manager of Firefox itself.
   * Re-calculate some colors dyanmically when the system color scheme is changed.
   * Return a tab object of the opened group tab for an API call of the [`group-tab` command](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#create-new-group-from-given-tabs) correctly.
   * Update `de` locale by SammysHP. Thanks!
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.2.4 (2019.11.7)
   * Apply dark color scheme for options in `about:addons`, when the default color sheme of the platform is dark.
   * Rearrange and relabel options for general New Tab actions and special actions for more understandability.
   * Show attention color correctly on Vertigo and Mixed with the Dark color scheme. (regression on 3.2.3)
   * Show default favicons in group tabs with the text color. (regression on 3.2.3)
   * Apply system colors and Firefox theme correctly even if the default color scheme of the platform is dark on Linux. (regression on 3.2.3)
   * Add a new API command [`open-all-bookmarks-with-structure`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#open-bookmarks-with-structure) to open bookmarks in the specified folder with tree structure.
 - 3.2.3 (2019.11.5)
   * Apply dark color scheme on Plain, Vertigo and Mixed, when the default color sheme of the platform is dark.
   * Apply dark color scheme for options in tab, group tab, and startup tab, when the default color sheme of the platform is dark.
   * Update color scheme of Plain, Plain Dark, Vertigo and Mixed as more friendly for Photon Design System and Firefox's default color scheme.
   * Apply last selected subpanel and its height after restart even if the session restoration is disabled.
   * Show highlighter of hovered background tabs with Plain type themes correctly. (regression on 3.0.x)
   * Update `zh-TW` locale by Bo-Sian Li. Thanks!
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.2.2 (2019.11.3)
   * Show notification when multiple tabs are closed by one action without any confirmation. It allows you to cancel the operation by clicking it.
   * Duplicate tabs as a sibling of the source tab correctly even if the source tab was active.
   * Highlight active tabs correctly on some edge cases.
   * Allow to detach dragged tabs more ceratainly from the window when tabs are dropped outside the sidebar. This is based on [a workaround](https://github.com/piroor/treestyletab/issues/2256#issuecomment-549072345) for the [bug 1548949](https://bugzilla.mozilla.org/show_bug.cgi?id=1548949), and as a trade-off this change introduced a new intentonal regression on a edge case: tabs are duplicated when tabs are dropped to another Firefox instance (tabs imported to the receiver Firefox and tabs are also detached to a new window on the source Firefox).
   * Update overflow state of tab labels and tooltips more correctly. (regression on 3.2.0)
   * Fix backward compatibility for old custom user styles. (regression on 3.2.0)
   * Allow to close tabs after a tab close was canceled on a `beforeunload` event. (regression on recent versions)
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.2.1 (2019.10.29)
   * Apply the option to control inheritance of the container from the current tab to a tab opened from outside Firefox.
 - 3.2.0 (2019.10.28)
   * Separate an option to control new tabs from outside Firefox.
   * Open search result tabs opened from `about:addons` tab as children.
   * Save tree structure to bookmarks when multiple bookmarks are created from a tree, via commands provided by TST itself.
   * Add a new context menu command "Open All as a Tree" for bookmarks.
   * Migrate bookmarked internal URLs (like `moz-extension://...`) to shorthand URLs (like `ext+treestyletab:...`) automatically, for better mobility.
   * Restore collapsed state of tabs correctly even if they are placed under an expanded tree and the parent is placed under a collapsed tree.
   * Reduce FPS of throbber animations from 60 to 30. (See also [the bug 1511095](https://bugzilla.mozilla.org/show_bug.cgi?id=1511095).)
   * Show group-tab items with folder icon, in the contents area of a group tab.
   * Re-implement the view with custom elements (Web Components) for better maintainability. (Thanks to saneyuki!)
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.1.8 (2019.9.13)
   * Optimize internal operations for better performance and less memory usage. (Some ideas are contributed by bb010g. Thanks!)
   * Become more safe to accidental recursive references of tree structures.
   * Reopen same site tab with the container inherited from the current tab correctly, when the tab is opened as a child of the current the.
   * Don't apply special new tab behaviors (ex. auto-attach to the current tab) to restored single tabs.
   * Don't apply special new tab behaviors for Ctrl-T or other commands, to tabs opened with URL (ex. opened from bookmarks or the location bar), even if the `about:blank` is choses for the default page of new tabs.
   * Don't invert children order for a restored parent tab.
   * Apply custom behavior of closed parent tab correctly when a parent tab is closed as a solo tab by an action inside the sidebar.
   * Accept dragged tabs from another Firefox instance as URLs.
   * Treat a tab dragged from the native tab bar to the sidebar as is instead of as a URL string, if possible. (You can deactivate this new behavior with setting `guessDraggedNativeTabs` to `false`.)
   * Refresh indent level of tabs detached from a window by drag and drop correctly.
   * Update visibility of the scrollbar when tabs are shown or hidden, for better compatibility with other addons like the [Simple Tab Groups](https://addons.mozilla.org/firefox/addon/simple-tab-groups/).
   * Brush up appearance of some UI elements in the options page.
   * Restructure some options under the "New Tabs Behavior" section for better findability.
   * URL like `ext+treestyletab:group?(title)` is available to open a group tab with specific title.
   * Show text-shadow with correct color for better readability of text with non-default theme.
   * Update `de` locale by SammysHP. Thanks!
   * Update `fr` locale by ariasuni (and DarckCrystale.) Thanks!
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.1.7 (2019.8.9)
   * Introduce guards for cyclic reference around restored parent tabs.
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.1.6 (2019.8.8)
   * Introduce new custom URI `ext+treestyletab:group` to open a blank dummy tab for grouping of tabs, which replaces `about:treestyletab-group`.
   * Restructure config UI for the behavior around closed parent tab.
   * Optimize tree restoration on the startup.
   * Don't try to "fix" tree structure when multiple tabs are moved at a time as a set. This should improve compatibility with other addons which switch visible tab sets.
   * Introduce a guard for cyclic reference about the tree structure.
   * Disallow to put unrelated tab inside a tree including hidden parent tabs.
   * Remove obsolete codes deprecated on Firefox 70.
   * Update `fr` locale by narzb. Thanks!
   * Update `ru` locale by wvxwxvw. Thanks!
 - 3.1.5 (2019.7.9)
   * Make subpanels more secure.
   * Provide `--throbber-animation-steps` custom property to [allow customization for animation frames of throbbers](https://github.com/piroor/treestyletab/issues/2328#issuecomment-508901706).
 - 3.1.4 (2019.7.5)
   * Use more safe combination of system colors on the "High Contrast" skin.
   * Apply style rules for active/inactive windows on the "Sidebar" skin.
   * Fill SVG icon with the color of tab labels correctly for `about:debugging` tabs.
   * Expose "(no control)" choice for options about new tab positions, and set it as the new default value for new tabs opened with the "New Tab" button or the Ctrl-T keyboard shortcut.
 - 3.1.3 (2019.7.1)
   * Allow to import dragged tree from other Firefox instances.
   * Respect option for treatment of new blank tabs opened from outside of TST, event when `browser.tabs.insertAfterCurrent` is configured to `true` by the user.
   * Restrict maximum height of the subpanel.
   * Prevent too frequent detaching of clicked/dragged tab on Windows and macOS. This change is just a workaround, and we still need to wait for complete fix of the [bug 1561522](https://bugzilla.mozilla.org/show_bug.cgi?id=1561522) and [1561879](https://bugzilla.mozilla.org/show_bug.cgi?id=1561879) on Firefox side.
   * Store chache of tree to first tabs in windows instead of last tabs, to reduce bloated session data.
   * Add ability to store cache of tree to windows instead of tabs to more reduce bloated session data, but disabled by default for safety.
   * Prevent too much autoscroll while tab dragging. (If you see too slow autoscrolling and want more speedy scroll, [please shake your mouse on the edge of the scrollable area.](https://github.com/piroor/treestyletab/issues/2321#issuecomment-506667779))
   * Show favicons for new blank tabs correctly. (regression on 3.1.2)
 - 3.1.2 (2019.6.21)
   * Go to the options page to help granting of the permission, when a notification message about missing permission is clicked.
   * Hide the subpanel header when the last subpanel is unregistered.
   * Keep tree structure after a tab is reopened by other addons like Temporary Containers.
   * Keep tree structure of tabs moved between windows, even if they were moved across windows again and again.
   * Don't open (or keep opened) needless group tabs for closed parent tabs, when all children are closed together with their parent.
   * Optimize operations to update "sound playing" and "muted" state of tabs.
   * Add a link to open the options page itself in a tab, under the "Development" section of the options page.
   * API for other addons: [`wait-for-shutdown` notification is now delivered](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#unregister-from-TST). It allows helper addons to notify their uninstallation (or just disabled) to TST.
 - 3.1.1 (2019.6.13)
   * Handle middle click on blank area of the sidebar correctly. (regression on 3.1.0)
   * Don't close a tab with middle click on its indent area.
 - 3.1.0 (2019.6.13)
   * Add ability to embed arbitary contents provided by helper addons as a "sub panel" in the sidebar, via the [SubPanel API](https://github.com/piroor/treestyletab/wiki/SubPanel-API).
   * Add commands to operate ths subpanel with custom keyboard shortcuts. By default `F2` is mapped to toggle the subpanel frame.
   * Treat clicking on the indent area as clicking on the corresponding tab. (regression)
   * Synchronize order of tabs more correctly even if tabs are rearranged by other addons while synchronizing.
   * Select contents of the title field in bookmarks dialog by default.
   * API for other addons: [`tab-clicked` notification is now delivered after `tab-mouseup`](https://github.com/piroor/treestyletab/pull/2306). (by xzn, thanks!)
 - 3.0.17 (2019.6.7)
   * Apply updated tab properties to sidebar tabs more correctly. (regression on 3.0.16)
   * Update `de` locale by SammysHP. Thanks!
 - 3.0.16 (2019.6.7)
   * Auto-group children of a tab with a temporary group tab, when it is going to be pinned.
   * Bundle a pinned tab with a group tab for children of the pinned tab more tightly, and highlight (and treat similar to active) each other when one of them is active.
   * Calculate tree structure for moved/inserted tabs more correctly when there is any hidden child tab. This is mainly environments with a Firefox preference `browser.tabs.insertAfterCurrent`=true.
   * Don't produce "forever loading" tab when loading of a tab is canceled immediately just after it is opened.
   * Reveal deeply hidden debug options (including "Import" and "Export" buttons for all configs) just under the "Development" section of the options page directly.
   * Show internal ID on each tab in the debug mode by default, without default user stylesheet.
   * Unhighlight non-multiselected tabs on Sidebar, Metal and Vertigo theme correctly. (regression)
   * Show active pinned faviconized tab with active background color on the Metal theme. (regression)
   * Show confirmation dialog for closing multiple tabs more certainly.
   * A new secret option: `scrollToExpandedTree` to deactivate scrolling of the sidebar contents when an expanded tree is larger than the height of the visible area.
   * API for other addons: Allow to call APIs from addons without registering. (regression)
   * API for other addons: Send `ready` notifications for last registered addons correctly. If you have any uninitialized helper addons, you need to reload them manually to re-register. (regression)
 - 3.0.15 (2019.5.28)
   * Re-activate context menu on the blank area in the sidebar. (regression on 3.0.12)
   * Add an option to deactivate tree rendering in group tabs.
   * Remove the option for the vibisility of scrollbar in the sidebar, and scrollbar is now shown with narrow width by default. (Please use a user stylesheet `#tabbar { scrollbar-width: auto; }` to show it with regular width, or `#tabbar { scrollbar-width: none; }` to hide it.)
   * Remove the option for the positioning of scrollbar in the sidebar, and scrollbar is now shown at left edge by default for leftside sidebar. (Please use a user sytlesheet `:root.left #tabbar { direction: ltr; }` to show it at right edge.)
   * Duplicate tabs with the "Duplicate Tab" command in the context menu on the sidebar correctly.
   * Don't block operations while tabs are duplicating on Firefox 68 and later.
   * Ignore dropping of tabs to themselves.
   * API for other addons: Send `fake-contextMenu-click` notifications correctly. (regression on recent versions)
 - 3.0.14 (2019.5.25)
   * IMPORTANT SECURITY NOTE: All versions TST 2.x and TST 3.x older than TST 3.0.14 had a data disclosure problem via API for other addons. Sensitive tab information including private window tabs were unintentionally exposed to untrusted addons, regardless they were not have permissions to access those information via WebExtensions API. I strongly recommend you to update to TST 3.0.14 and later. Please see [detailed information](https://github.com/piroor/treestyletab/issues/2288#issuecomment-495756992) also.
   * Remove obsolete information from the startup page.
   * Add a new section in the options page and the startup page, for helper addons.
   * API for other addons: Don't expose `effectiveFavIconUrl` by default.
 - 3.0.13 (2019.5.25)
   * Close tabs with "Close Tabs to Bottom" and "Close Other Tabs" imitated context menu commands correctly. (regression on 3.0.12)
 - 3.0.12 (2019.5.24)
   * Clearly declare the license of this addon: mixed licenses MPL1.1 and MPL2.0.
   * Auto-expand tree while dragging of tabs correctly.
   * Update tooltip of parent tabs correctly after it is collapsed/expanded.
   * Show a confirmation dialog when multiple tabs are closed with commands in the context menu on the sidebar, before they are closed.
   * Initialize indent of tree on the startup more correctly.
   * Never attach tabs opened from a bookmark folder to existing tabs, even if the last existing tab was a child.
   * Never group new tabs automatically if they are opened from a pinned tab in a different window.
   * Never make group tabs `unread`.
   * Set title of the tab to the attribute `data-title` always for each tab.
   * Expose a custom property `--indent-size`.
   * API for other addons: Add new notification message types [`tree-attached` and `tree-detached`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-tree-structure-is-modified).
   * API for other addons: [Notification messages from private windows won't be delivered to other addons by default](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#information-in-private-windows). You may need to re-initialize your addon on [`permissions-changed` notifications are delivered](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-permissions-for-your-addon-are-changed).
   * API for other addons: [Sensitive information of tabs are not exposed anymore by default](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#data-format). If you need to get full information of tabs, you may need to [request special permissions](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#extra-permissions).
   * Update `de` locale by SammysHP. Thanks!
 - 3.0.11 (2019.5.4)
   * Prevent infinitly reloading when missynchronized tabs are detected.
   * Show confirmation dialog in the sidebar for grouping, when a required permission is not granted.
   * Restore tree structure around recycled active tab more correctly, on manual session restoration.
   * Close temporary group tab when there is one or less child, if it was opened as a successor of a closed parent tab.
   * Fix odd behavior of tabs after a tab is detached from its window by drag and drop.
   * Don't produce multiple active tabs after a tab is attached to an existing window.
   * Add example style rule for debugging.
   * Update `de` locale by SammysHP. Thanks!
 - 3.0.10 (2019.5.2)
   * Reduce wrong tab focus on clicked, caused with broken internal index of tabs.
   * Reduce stuck on sidebar initialization triggered with timing issue.
   * Show confirmation dialog correctly when multiple tabs are closed with operations inside the sidebar, even if TST is configured to treat tabs closed with operations outside of the sidebar as solo tabs.
   * Show confirmation dialog correctly when multiple tabs are closed with operations outside of the sidebar, if TST is configured to handle them, [due to a restriction of WebExtensions-based addon](https://github.com/piroor/treestyletab/issues/2249#issuecomment-488266835).
   * Don't show confirmation dialog for closing multiple tabs when they are closed with any operation outside of TST and there is only one or less restorable tabs.
   * Support special favicon for `about:debugging` and `about:debugging-new` on Nightly 68.0a1.
   * Output timestamp of debug logs with more debuggable format: `(hours):(minutes):(seconds).(milliseconds)`. Years, months, days, and the timezone are omitted.
   * Update `de` locale by SammysHP. Thanks!
 - 3.0.9 (2019.4.30)
   * Tree structure is restored after auto-fix triggered with corruption of tabs information.
   * More stabilized initialization of sidebar contents.
 - 3.0.8 (2019.4.25)
   * Prevent producing of untracked tabs more aggressively (including auto-fix feature [proposed by Dan Moorehead](https://github.com/piroor/treestyletab/pull/2239)), which are opened while TST is initializing. They might to cause various problems.
   * Add ability to show all extra context menu commands as top level context menu items.
   * Fix "never completely loaded" appearance of tabs opened while TST is initializing.
   * Update layout of pinned tabs correctly after any pinned tab is detached from an window.
   * Add new commands for user defined keyboard shortcuts: "Focus to Last Child Tab", "Focus to Previous Sibling Tab", and "Focus to Next Sibling Tab" ([by Sinkerine, thanks!](https://github.com/piroor/treestyletab/pull/2237))
 - 3.0.7 (2019.4.18)
   * Show color sampels of custom CSS properties more correctly.
   * Open duplicated tab as an independent or a next sibling tab more correctly.
   * Don't attach a tab to the current tab even if they have same domain, when those tabs are opened in a time.
   * Clear "dragging" state and drop-position-marker more aggressively while drag-and-drop opeartions.
   * Confusable checkboxes related to the color scheme of the browser theme now have description screenshots.
 - 3.0.6 (2019.4.12)
   * Fix one of hanging up cases on the startup. (regression on 3.0)
   * Select tabs with Shift-click correctly. (regression on recent versions)
   * Open new blank tab as a child of the active tab, at the position next to the parent tab correctly, even if there is any tab marked as "hidden".
   * Open tabs at correct position even if they are opened at a time, for example, [Snap Links Plus](https://addons.mozilla.org/firefox/addon/snaplinksplus/).
   * Add a hint to suppress auto-grouping for tabs opened at a time.
   * Add confirmation to group tabs opened at a time.
   * Add safeguard for tabs opened with wrong index, to avoid wrong tab focus. (See also the [bug 1504775](https://bugzilla.mozilla.org/show_bug.cgi?id=1504775).)
   * Don't group multiple tabs restored or duplicated at a time.
   * Don't collapse other trees, with a dragover on an expanded tree.
   * Make more compatible with themes including new color names.
 - 3.0.5 (2019.4.3)
   * Fix "broken/mismatched index" problem of tabs triggered with a new tab opened before a pinned tab. Annoying behavior like focusing another tab with clicking on a tab is reduced.
   * Determine positions to place new tabs considering existence of hidden tabs, for environments that hidden tabs are revealed by other addons or the user stylesheet.
   * Add ability logging with timestamp at the debug mode.
   * Add more error handling around the startup process, to reduce hanging up.
   * Fix wrongly deep indent level of attached child tabs.
 - 3.0.4 (2019.4.2)
   * Apply tab surface color on the "High Contrast" skin. (regression on 3.0.3)
   * Highlight tabs more again, when they have collapsed but highlighted descendants. (regression on 3.0)
   * Fix sidebar breakage on undoing close tab with `browser.tabs.closeWindowWithLastTab`=`false`.
   * Add "Do nothing" as a choice of actions on tabs dropped outside the sidebar.
   * Use `scrollbar-width` CSS property to control the scrollbar in the sidebar.
 - 3.0.3 (2019.3.31)
   * Attach/detach tabs to/from existing windows correctly. (regression)
   * Don't produce "invisible expanded children" with disabled animation effect. (regression)
   * Apply the header image of the current browser theme more aggressively, on "Plain", "Vertigo" and "Mixed" theme.
   * Define custom CSS properties to use the color scheme of the current browser theme, for user stylesheets.
   * Clear needless cache data for tree restoration for closing or moved tabs, if possible.
 - 3.0.2 (2019.3.29)
   * Open new tabs at correct position even if there is any hidden tab.
   * Don't produce invisible/inaccessible tab after auto-fixing of tree for hidden tabs.
   * Fix unclosability of the tab which notifies updated features of TST itself. (regression)
   * Don't destroy sidebar after the last tab is closed with `browser.tabs.closeWindowWithLastTab`=`false`. (regression)
 - 3.0.1 (2019.3.29)
   * Update layout for pinned tabs correctly after pinnde tab is moved or detached (regression on 3.0)
   * Apply burst animation correctly (regression on 3.0)
 - 3.0 (2019.3.29)
   * Stabilize handling of tabs based on asynchronous WebExtensions API. At old versions, tabs were handled on both the background page and sidebar pages separately, so they were sometimes mis-synchronized. Now all tabs are always handled only on the background page, and a sidebar page works just like a canvas to show tabs.
   * Restore tree of reopened window, even if there are large number of tabs and it takes very long time (until 10 minutes).
   * Add an option to deactivate browser theme color.
   * Show a `about:performance` tab with the favicon same to Firefox's native tab.
   * Restore tree structure for a reopened window more certainly.
   * Add ability to collect logs about internal messages for future performance tuning.
   * Drop support of migration about data from legacy versions.
 - 2.8.7 (2019.3.20)
   * Optimize performance of messaging between the background page and sidebar contents.
   * Optimize performance of initialization processes.
   * Fix startup failure when the background page is initialized with cached tabs and the sidebar is initialized without cache.
   * Show toolbar icons correctly when the option to show icons with theme color is active.
   * Show "muted" and "sound playing" icon on the parent of a collapsed tree when any descendant has those status.
   * Show progressbar on the sidebar while initialization.
 - 2.8.6 (2019.3.16)
   * Officially drop support for Firefox ESR60, and all 2.8.x versions are now marked as unsupported for ESR60.
   * Fix unexpectedly visible (expanded) tabs under logically collapsed tree on the startup session restoration.
   * Dragging of a parent tab now always move whole tree when it is dropped inside sidebar area, even if you configure TST to detach/drop only the dragged individual tab.
   * Dragged multiselected tabs or individual tab are now safely detached from the original tree, when dragged tabs are going to be detached to a new window.
   * Add preview images for some options.
 - 2.8.5 (2019.3.14)
   * Restore collapsed state of subtree more stably with large number of tabs.
   * Optimize startup process with cached data.
   * Prevent to move restored tabs to a place impossible to be placed. This sometimes produced permanently broken tree which was unfixable even if you disable the cache.
   * Prevent to open needless group tab when a new blank tab is reopened with a container inherited from the active tab.
   * Show throbber while waiting on group tabs.
   * Reduce freezing while updating contents of group tabs.
 - 2.8.4 (2019.3.12)
   * Context menu on blank area in the sidebar came back. (regression on recent versions)
   * Context menu commands work again on Firefox ESR60. (regression on recent versions)
   * Extra context menu commands correctly work for multiselected tabs, not for all tabs. (regression on recent versions)
   * New tab opened with Ctrl-T is correctly reopened with the container same to its parent tab. (regression on recent versions)
   * New tab is opened as a child of the active tab as specified, on Firefox ESR60. (regression on recent versions)
   * Control successor tabs for the active tab correctly, on Firefox ESR60. (regression on recent versions)
   * Update tooltip of tabs correctly, on the "crop" mode. (regression on recent versions)
   * On Firefox ESR60, focus to previously visible tab instead of previous sibling tab when the last child tab is closed. (This has been the new behavior at TST 2.8.0, on Firefox 65 and later.)
 - 2.8.3 (2019.3.7)
   * Tabs moved from any other window were misdetected as internally invisible and not used as a successor of other tabs. (regression on 2.8.0)
   * Don't produce needless scrolling of the sidebar when a new tab is opened outside of the visible area and moved into the visible area immediately.
   * Don't open needless duplicated group tabs to bind three or more child tabs opened from same pinned tab.
   * Add a shortcut config menu item for the overflow style of tab label.
   * Import/export configs via the common file dialog.
 - 2.8.2 (2019.3.6)
   * Fix ability to open new tab as a child of the current tab. (regression on 2.8.0)
   * Fix ability to open context menu on the sidebar, at Firefox ESR60. (regression on 2.8.0)
   * Don't attach new tab to the old current tab when they have same domain but the new tab is opened with position, for example a link dropped to the sidebar.
   * Don't highlight two tabs on the initial startup: old active tab and newly opened notification tab.
 - 2.8.1 (2019.3.6)
   * Fix behavior around newly opened tabs depending on old active tab information. The previous active tab was unexpectedly misdetected. (regression on 2.8.0)
   * Mute/unmute by clicking on the "sound playing" icon in each tab correctly. (regression on 2.8.0)
   * Tree strucutre is correctly maintained when new tab is opened at middle of existing tree. (regression on 2.8.0)
   * Update shortcut config menu items on the toolbar button, following to changes on 2.8.0.
 - 2.8.0 (2019.3.5)
   * Drop support for Firefox ESR60.
   * Reconstruct tab management system based on JS objects instead of DOM elements. This aims to make future improvements more easy: performance optimization for too much number of tabs, and stabilization around multiple parallel asynchronous operations.
   * Add ability to collect performance logs of tab queryings. It will help more future optimizations for too much number of tabs. (Please note that you need to activate logging manually, via the checkbox at the "Development" section in the options page.)
   * Don't multiselect all tabs after the context menu command "Move to New Window" in "Move Tabs" is invoked.
   * Add ability to change overflow style of too long tab label, for better performance.
   * Add ability to fix up tree structure with visible tabs when tabs are hidden by other addons. (*Please remind that the option is disabled by default and you need to activate it manually.)
   * Add ability to export and import all configurations except keyboard shortcuts. (TST's options => "Development" => "Debug mode" => "All Configs" => "Import/Export")
   * Better compatibility with [Conex](https://addons.mozilla.org/firefox/addon/conex/).
   * Add new APIs [`move-before` and `move-after`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#move-tree-to-different-position) to move tabs safely.
 - 2.7.23 (2019.2.22)
   * Don't move focus to a tab in a collapsed tree and expand collapsed tree when a collapsed child is focused, when the session was restored.
 - 2.7.22 (2019.2.20)
   * Fix unavailable menu commands and shortcuts. (regression on 2.7.21)
 - 2.7.21 (2019.2.20)
   * Don't produce needless scrolling when new active tab is inserted at non-last position. (regression on 2.7.19)
   * Move focus to a visible child tab instead of a visible next sibling tab at first, when the active tab is closed. (regression on 2.7.20)
 - 2.7.20 (2019.2.19)
   * Add ability to deactivate focus control based on Successor Tabs API by TST completely.
   * Better simulation of `browser.tabs.selectOwnerOnClose`=`true` behavior on Firefox 65 and later.
   * Use "Mixed" theme as the default theme on Linux.
 - 2.7.19 (2019.2.19)
   * Disallow to drop a pinned tab after any unpinned tab / disallow to drop an unpinned tab before any pinned tab.
   * Restore original tree structure after a tree is moved to a new window via the "Move to New Window" command.
   * Fix broken focus of tabs after a tab is detached from a window.
   * Handle new tab opened as the active tab more correctly.
   * Reduce needless operations around saving tree structure for a closing window.
   * Give more highlighted appearance for multiselected tabs. This change respecs Firefox's new appearance introduced by [the bug 1515686](https://bugzilla.mozilla.org/show_bug.cgi?id=1515686).
   * ru locale is updated by trueR3W1ND, thanks!
 - 2.7.18 (2019.1.30)
   * Fix odd tab focus behavior after duplicating of pinned tabs via middle-click on the "Reload" button.
 - 2.7.17 (2019.1.30)
   * Attach tabs opened from dropped links and bookmarks to existing tree correctly.
   * Reduce needless margin around pinned but not faviconized tabs.
   * Apply `discarded` status of restored tabs correctly.
   * Cancel delayed scroll to specific tab, when the sidebar is scrolled by mouse wheel.
   * Add screenshots for configs about drag and drop behavior.
   * Track tabs opened with invalid (too large) index by other addons more safely.
   * Update fade-out effect of too long tab labels, when tabs are expanded or restored.
   * Show confirmation for closing multiple tabs on the active window when it is triggered with a keyboard shortcut.
   * Introduce new API: [`wait-for-shutdown`](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#wait-for-shutdown-type-message).
 - 2.7.16 (2019.1.13)
   * Fix fatal error around API implementation. (regression on 2.7.15)
 - 2.7.15 (2019.1.13)
   * Add advanced option to support environments with Firefox's preference `browser.tabs.multiselect`=`false`.
   * Show confirmation dialog for closing multiple tabs only on the target window.
   * Send API messages to the listener addon correctly even if it is initially registered with some listening message types and re-registered without the information.
 - 2.7.14 (2019.1.12)
   * Fix inifinite recursion function call at synchronizing of tabs order.
   * More optimize reindexing of synchronized tabs.
   * Highlight tabs more when they have collapsed but highlighted descendants.
   * Rename the class for the blue bar of active and highlighted tabs: `active-marker` to `highlighter`. You may need to update your custom user stylesheet.
 - 2.7.13 (2019.1.11)
   * More stabilize synchronizing of tabs order.
   * Wait until confirmation for closing of multiple tabs is done correctly.
 - 2.7.12 (2019.1.11)
   * Optimize synchronizing of tabs order by sequence matcher.
 - 2.7.11 (2019.1.11)
   * Fix broken order and focus of tabs after multiple tabs are opened at a time. (regression)
   * Fix broken order and focus of tabs reopened immediately after they are opened. (regression)
   * Fix odd multiselection behavior on Ctrl/Shift-click on collapsed tree. (regression)
   * Fix broken tree after "Close Other Tabs" command.
   * Show confirmation for closing multiple tabs correctly for context menu commands on the sidebar. (regression)
 - 2.7.10 (2019.1.7)
   * Fix broken focus of tabs after closing of tabs on slow environments. (regression on recent versions)
   * Fix broken order of multiple tabs opened at a time.
   * Deactivate configuration UI around bookmarks when the permission to access bookmarks is not granted.
 - 2.7.9 (2019.1.4)
   * Fix broken focus of tabs after tabs are rearranged by others. (regression on recent versions)
 - 2.7.8 (2019.1.3)
   * Hide all imitation context menu commands when simulation of context menu is disabled, instead of disabling whole the context menu.
   * Allow to drag already-multiselected tabs with long press even if Multiple Tab Handler is installed.
   * Fix broken behavior around closing of tabs on Firefox ESR60.
   * [Allow to cancel default behavior of clicking on twisty, sound button, and closebox on tabs via API.](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-a-tab-is-clicked)
 - 2.7.7 (2018.12.28)
   * Don't restore unrelated closed tabs in a rest window, when a window is closed with tabs.
   * Fix broken handling of tabs updated after opened. (regression on 2.7.6)
   * Activate top-level "Close Tree" and "Close Other Tree" commands in the context menu for tabs with no child.
 - 2.7.6 (2018.12.26)
   * Better handling of positioning for new tabs. On Firefox ESR60 running at a high-power PC, a tab moved by Firefox immediately after it was opened was placed to wrong position.
 - 2.7.5 (2018.12.25)
   * "Close Tree" and other top level extra context menu items work correctly again. (regression on recent versions)
   * Better compatibility with other addons which modify `successorTabId` of tabs. (Note that you need to choose "Tree Behavior" => "When the current tab is closed as a last child" => "Focus to the next tab always (Firefox's default)" manually to deactivate controlling by TST.)
   * Control visibility of extra context menu items more correctly.
 - 2.7.4 (2018.12.22)
   * Keep active tab while operations for multiselection.
   * On Firefox ESR60, new tabs opened from links were wrongly placed at the end of the tab bar.
   * Don't show needless separator in the context menu.
   * "Bookmark Selected Tabs" and "Reload Selected Tabs" in the context menu on non-tab area work correcty.
 - 2.7.3 (2018.12.20)
   * Better restoration of tree structure for tabs restored by "Undo Close Tab" feature.
   * Don't show confirmation multiple times for a set of closing tabs.
   * Stabilize menu item position for Firefox 64 and later.
   * Add new option to similate `browser.tabs.closeTabByDblclick`=`true` on Firefox 61 and later.
   * Add new API `grant-to-remove-tabs` to suppress confirmation dialog.
 - 2.7.2 (2018.12.18)
   * Show colored icons for container selector on the new tab button again with Firefox 66 and later.
   * Opened new tab from non-last tab were not attached to the opener tab unexlectedly. (regression on 2.7.0)
 - 2.7.1 (2018.12.15)
   * More optimization around tracking of tab updates and highlighitings (by Lej77, thanks!)
 - 2.7.0 (2018.12.14)
   * Add "Group Tabs" context menu item and keyboard shortcut command. They are moved from "Multiple Tab Handler".
   * Better performance around multiselection of large number of tabs.
   * Redune needlessly duplicated separator in the context menu on Firefox 64 and later.
   * Reduce unexpected focusing to the next/previous when the current tab is closed, on Firefox 65 and later.
   * Show "attention" mark for unpinned tabs.
   * Optimize handling for updated "highlighted" status of tabs.
   * Activate context menu commands for selected tabs: "Reopen in Container" and "Duplicate Tabs".
   * Never detach dropped tabs to new window if the drag action is started just for bookmarks or links.
   * Automatically re-discard accidentaly restored tabs for Ctrl-Tab/Ctrl-Shift-Tab.
   * On Firefox 64 and later at macOS, new style context menu is available for Control-click. (Opening context menu with pressed 丱 key will show old style context menu. On Windows or Linux, pression Ctrl key works as.)
   * Activate last active tab correctly when multiple active tabs are opened at a time.
   * Synchronize order of Firefox's native tabs and TST's sidebar more correctly when multiple tabs are opened at a time.
   * Fix impossibility of logging in to giffgaff.com and some websites. (again)
   * Tabs won't be detached to new window unexpectedly anymrore when tabs are dropped on the dragged tabs themselves.
   * Open new tab as the next sibling correctly, even if the the active tab is a child tab and there is no more following tab.
   * Use last effective favicon for discarded tabs in group tabs.
   * Return last effective favicon information for discarded tabs, as a part of `get-tree` API responses.
   * Show favicons with fixed size, in group tabs.
   * Follow to changes of tab context menu introduced by the [bug 1502083](https://bugzilla.mozilla.org/show_bug.cgi?id=1502083).
   * Add ability to change settings of TST from the context menu on the toolbar button.
   * Suppress errors from blank context menu.
   * Add new APIs for other addons: `move-to-start`, `move-to-end`, `open-in-new-window` and `reopen-in-container`. They will help you to implement imitated tab context menu compatible to TST.
   * Add new aliases `highlighted` and `multiselected` to specify tabs via APIs (available only on Firefox 63 and later.)
   * The `as` option of the `duplicate` API respects TST's configuration about duplicated tabs by default.
   * Some APIs now return window's id as `windowId`. For backward compatibility `window` is still available for those APIs.
 - 2.6.8 (2018.11.5)
   * Add ability to append "Close Tree" and similar items to the "Close Tab Options" submenu on the sidebar.
   * Hide needless "Tree Style Tab" item in the tab context menu if all items are deactivated.
   * Don't highlight (multiselect) collapsed children of a parent tab, when it is activated as a successor of a closed current tab or activated from a to-be-collapsed descendant.
 - 2.6.7 (2018.11.3)
   * Toggle multiselection state of collapsed descendants under the active tab by Ctrl-click, when there is no selection in different tree.
   * Select collapsed descendants under the active tab always, when non-active tab is Shift-clicked.
   * Introduce timeout for waiting other addons initialized via API. This change will fix freezing of the startup triggered by illegal API responses from other addons.
 - 2.6.6 (2018.10.31)
   * Better compatibility with other addons using `documentUrlPatterns` with `moz-extension:` patterns.
   * Fix wrong value of tabs' `highlighted` attribute gotten via TST's APIs.
 - 2.6.5 (2018.10.30)
   * Fix inaccessibility of "Reopen in Container" sub menu when there is only one container.
   * Fix broken context menu "Tree Stye Tab" after visibility of custom menu items are changed.
   * Fix impossibility of logging in to giffgaff.com and some websites.
   * Don't detach tab to window when dragging operation is canceled by ESC key.
   * Explain more details by the scrolling message, about what happens when dragged tabs are dropped.
   * Fix compatibility problem of the API: remove menu items recirsively if it has any child item.
 - 2.6.4 (2018.10.19)
   * Reintroduce "Bookmark All Tabs" and "Reload All Tabs" for Firefox 62 and older. (They won't appear on Firefox 63 and later.)
   * Apply theme color to toolbar button icon only when it is intentionally activated with `svg.context-properties.content.enabled` = `true`.
 - 2.6.3 (2018.10.18)
   * Show notification message at bottom of the sidebar to describe what will happen when you drop tabs outside of the sidebar, while you are dragging tabs.
   * Deactivate tab drag handle by default.
   * Match color of icon for toolbar button and sidebar panel switcher to the current theme on Firefox 62 and later.
 - 2.6.2 (2018.10.18)
   * Fix unavailability of context menu commands: duplicate tab, reopen in container, and move to new window. (regression on 2.6.0)
   * Never show tab drag handle on the half left or right side of a faviconized tab.
   * Never show tab drag handle after the tab is clicked before the handle is shown.
   * Never show needless separater in bookmark folder chooser.
   * Activate accesskey of context menu items if possible.
   * Respect behavior for new tabs triggered by `browser.tabs.insertAfterCurrent`=`true` (introduced at Firefox 61): when a new tab is opened next to the current tab by the config, TST always ignores "new tab position" configs of TST itself.
 - 2.6.1 (2018.10.17)
   * Search dropped non-URL text by the default search engine, if possible.
   * Hide [unexpectedly exposed dummy elements](https://github.com/piroor/treestyletab/issues/2050) correctly when any custom theme is applied.
 - 2.6.0 (2018.10.16)
   * [Better compatibility with extra context menu commands for tabs added by other addons, on Firefox 64 and later.](https://piro.sakura.ne.jp/latest/blosxom/mozilla/xul/2018-10-14_override-context-on-fx64.htm) And now imitated context menu have items compatible to Firefox 64 and later.
   * Add ability to change behavior of dragged tab to outside of the sidebar for each case: regular drag and Shift-drag. Shfit-drag of a tab will create bookmarks or links from all tabs in the tree, by default.
   * Add [tab drag handler to start dragging of tabs with specific purpose](https://github.com/piroor/treestyletab/issues/2033#issuecomment-422757008). It will appear by pointing for a while around edge of each tab.
   * Show dialog for commands to create bookmarks.
   * Add ability to change the default folder that new bookmarks are created in.
   * Sidebar panel is reloaded immediately after the cache system is disabled.
   * Deactivate a context menu command "Duplicate Tab" for multiselected tabs. This respects to the behavior of Firefox's native one.
   * Open new tab as specified relation correctly.
   * Faster sync for tab loading throbbers. (by Lej77, thanks!)
   * Add "Reset All Shortcuts" button to the options page.
   * Never apply cached indent definition for different direction.
 - 2.5.4 (2018.9.10)
   * Initialize tabs more safely on the startup.
   * Allow to tear off dragged tree from the window by default, and now you need to do Shift-drag to create bookmarks/links from tabs dragged to outside.
   * Default and shift-drag behavior for tabs dragged to outside are now switchable.
   * [`tab-mouseover` and `tab-mouseout` API messages are now delivered correctly on edge cases, by klemens. Thanks!](https://github.com/piroor/treestyletab/pull/2008)
   * Update `de` locale (by sicherist, thanks!)
 - 2.5.3 (2018.8.30)
   * Support native multiselection of tabs on Firefox 63 and later (after the [bug 1486050](https://bugzilla.mozilla.org/show_bug.cgi?id=1486050) is fixed).
   * Support "Reopen in Container" in the fake context menu on the sidebar.
   * Make tabs draggable on Firefox 63 and later (after the [bug 1453153](https://bugzilla.mozilla.org/show_bug.cgi?id=1453153) is fixed).
   * Apply `attention` attribute of tabs to sidebar's contents, on Firefox 63 and later (after the [bug 1396684](https://bugzilla.mozilla.org/show_bug.cgi?id=1396684) is fixed).
   * Fix gramatical mistake in en-US locale.
   * Don't tear off dragged tab(s) from the window when the dropped position is very near to the sidebar area itself.
   * Allow to drag a tree and drop it as a list of URLs.
   * Allow to open dropped URIs as tabs on the tree sidebar.
   * Load embedded SVG images correctly as favicon.
   * [Allow to get permission without toolbar button, by Lej77. Thanks!](https://github.com/piroor/treestyletab/pull/2011)
   * [`tab-mouseout` API message is now delivered at correct timing, by klemens. Thanks!](https://github.com/piroor/treestyletab/pull/2008)
   * Add `soundButton` attribute to notified API messages of `tab-mousedown`, `tab-mouseup` and `tab-clicked`. It indicates that the mute/unmute button is clicked or not.
 - 2.5.2 (2018.8.20)
   * Some context menu commands become robust on slow situation.
 - 2.5.1 (2018.8.19)
   * Fix unexpected recursion around loading of favicons. (regression on 2.5.0)
   * Remove default shortcuts to move focus around tree. Ctrl-Shift-Arrows are already used for general shortcuts to select words in text fields.
   * All keyboard shortcuts are now deassignable by hitting the Escape key on each field.
   * Fix misordernig of input fields to define keyboard shortcuts. (regression on 2.5.0)
   * `tab-mouseout` API message is now delivered at correct timing.
   * Updated zh-CN locale by YFdyh000, thanks!
 - 2.5.0 (2018.8.17)
   * Totally reconstructed as ES modules, for better maintainability.
   * Don't treat click action on closing tabs as clicking on the blank area of the tab bar.
   * New commands "Collapse this Tree" and "Expand this Tree" for the context menu on tabs.
   * New commands "Collapse this Tree", "Expand this Tree", "Focus to Parent Tab" and "Focus to First Child Tab" are now available for keybaord shortcuts.
   * "Focus to Previous Tab" and "Focus to Next Tab" commands (for keyboard shortcuts) circulate focus of tabs.
   * "Focus to Previous Tab" and "Focus to Next Tab" commands (for keyboard shortcuts) focus to actual previous/next tabs, instead of previous/next sibling tabs.
   * "Focus to Previous Tab" and "Focus to Next Tab" commands now have default keyboard shortcut.
   * Place small favicon for group tabs from pinned tabs over "folder" icon correctly.
   * The parent group tab won't be bookmarked by the "Bookmark this Tree" command anymore.
   * Add ability to configure default bookmark folder name, and it includes the date created at by default.
   * Any pinned tab is now possible to be dragged and dropped between unpinned tabs. Opposite is also available.
   * Pinned tabs are now possible to be teared off from the window by drag and drop.
   * Restore group tabs more safely. In old versions, restored group tab can lose its content.
   * Updating of group tabs is now done without reloading of the tab itself.
   * Unfocusing from the input field of the title of a group tab now applies the current value as its new title, instead of cancelling.
   * Tabs opened from a bookmark folder are correctly grouped. (It was a regression on recent versions.)
   * When a new tab is opened from a pinned tab, the tab bar will be scrolled to the new tab if possible.
   * Focus to closest ancestor tab when the active tab is going to be collapsed correctly.
   * Show specified favicon as the tab icon, for a tab with an image file.
   * Apply more theme colors for "Plain", "Vertigo" and "Mixed" for other addons like "Firefox Color".
   * Introduce 32px icons.
   * Show toolbar button icons with opacity (by asamuzaK, thanks!)
   * Clear "dragging" state of tabs more aggressively.
   * Introduce a failsafe for unexpectedly visible descendant tabs under collapsed tree on restored sesssions.
   * Add ability to output log for each module.
   * Make more robust for asynchronously updated collapsed state of tabs. (In old versions, internal state and visible state can be mismatched.)
   * Keep tree expanded after restoration, for restoration without cache.
   * Support [checkbox and radio type context menu items](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#add-new-item-to-the-context-menu-on-tabs) and [`browser.menus.onShown`/`browser.menus.onHidden`-like APIs](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#update-existing-item).
   * Remove non-free color profile from some image files.
   * Update `de` locale (by sicherist, thanks!)
   * Add `ru` and `uk` locales (by perdolka, thanks!)
 - 2.4.24 (2018.6.3)
   * Some context menu commands didn't work when animation effect is disabled, on 2.4.22 and 2.4.23. (regression)
   * Fix 100% CPU usage problem on loading `about;treestyletab-group` on any existing group tab.
   * Fix incompatibility with Conex. When Conex is installed, new tabs opened from dropped links were unexpectedly closed immediately.
 - 2.4.23 (2018.6.1)
   * Add [new API to notify sidebar is shown or hidden](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-the-tst-sidebar-is-shownhidden) for other addons.
   * Apply correct favicon for restored tabs.
   * Fix freezing after a tab is detached from a window by drag and drop.
   * Make tabs more easily detachable by drag and drop.
 - 2.4.22 (2018.5.30)
   * Initialize sidebar more safely on browser's startup.
   * Prevent needless flashing of the vertical scrollbar.
   * Open new tabs from Ctrl-T as configured position more correctly.
   * Don't attach new same site tab if it is originally opened as a blank tab intentionally.
   * Close the fake context menu immediately when any item is clicked.
   * Keyboard operations affects correctly for the fake context menu even if the cursor is on any separator.
   * Refresh context menu automatically when items are modified while open.
   * Remove extra context menu items if an external addon is unregistered.
   * Make "Plain" theme more respectful of Firefox's default theme.
   * More respect Firefox's default favicons for tabs without site-specific favicon.
   * Add ability to collect logs while browser's startup process. You can print logs by running `log.logs.join('\n')` in the remote debugger, if you're running TST in the debug mode.
   * Update `de` locale (by sicherist, thanks!)
 - 2.4.21 (2018.5.16)
   * Add ability to attach newly opened orphan tab to the current tab, when they have same website.
   * Add ability to collapse/expand configuration sections.
   * Execute command in the fake context menu, by an access key without Enter, when there is no other command with same access key.
   * Keyboard shortcuts to scroll tab bar never affect to non-active windows anymore.
   * Don't reload restored group tab until it is activated.
   * Control next focused tab for closed current tab correctly (regression)
 - 2.4.20 (2018.5.14)
   * Apply specified color for tab label correctly with style rules written for old versions. (regression)
   * New tabs reopened by [Conex](https://addons.mozilla.org/firefox/addon/conex/) appears in the tab bar correctly. (regression?)
   * Don't show multiple "active" tabs at once when a new active tab is opened.
 - 2.4.19 (2018.5.13)
   * [New APIs for other addons to observe moving of mouse pointer on tabs.](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#when-the-pointer-is-moved-over-tabs)
   * Add ability to change text direction in the sidebar.
   * Add ability to change visibility of collapsed descendants in a tooltip on collapsed tree.
   * Tooltip on a tab will appear only when it is necessary for too long title.
   * Disable animation effect of the fake context menu and other menu-like UI, if animation effects in TST is disabled.
   * Handle keyboard operations around the fake context menu and fake confirmation dialog on `keydown`. This behavior is same to native UI.
   * Show confirmation dialog only once, when multiple tree are closed at a time. And it won't be shown by "Close Tabs to the Right" and "Close Other Tabs", because the action is already accepted by the user.
   * Show confirmation dialog in the content area of the current tab if possible, when multiple tabs are closed by keyboard shortcut command.
   * Apply "insert new child at first" configuration for tabs grouped for their pinned parent.
   * Allow to drop tab before the first tab, when there is no pinned tab. (regression on recent versions)
   * Detach moved tab from existing tree when it is moved by Ctrl-Shift-PageDown. (regression on recent versions)
   * Unexpected bumping of scroll position is disappeared, for most cases around focued tabs.
   * Don't re-focus to a dragged tab after it is dropped, to allow dragging of background tabs as is. (Inspired from codes by Lej77, thanks!)
   * Allow to cancel closing of middle-clicked tab via API. (Inspired from codes by Lej77, thanks!)
   * Mouseup and mouseup events on the sidebar are now handled as a pair with same button (by Lej77, thanks!)
   * Fade out tab labels instead of ellipsis (by Keith94m thanks!)
   * Update `de` locale (by sicherist, thanks!)
 - 2.4.18 (2018.3.22)
   * Support `enable` and `icons` parameters for extra menu items of the fake context menu.
   * [Support `icons` parameter for the `register-self` API.](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#register-and-unregister)
   * Newly opened child tabs are placed to the correct position.
   * Expose detailed options for scrollbar and cache.
   * Collapse large input fields in the "Advanced" section of the options.
 - 2.4.17 (2018.3.7)
   * Use default favicon of tabs same to Firexo 60.
   * Use Firefox-compatible favicon for addon manager and options tabs.
   * Add an option to deactivate fake context menu in the sidebar.
   * Optimize internal processes to collect ancestor tabs from a tab.
   * Synchronize title and favicon of a parent pinned tab to its related group tab.
   * Open new independent tab correctly by the command, when new tab are configured to be opened as children or sibling.
   * Don't cancel drag action on a tab for long press when there is no listener for "tab-dragready" API message.
   * Accept extra context menu items added by other addons without the name of the addon.
   * Set the value of `HTTP_USER_AGENT` to the `data-user-agent` attribute of the root element, for easy platform-specific styling.
   * [`get-tree` API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#data-format) now returns `ancestorTabIds` for each tab.
   * Notify event messagess via the API only for addons which intentionally listens the message type. (However, all known message types on 2.4.16 are delivered to the addon if it doesn't declare listening event types, for backward compatibility.)
 - 2.4.16 (2018.2.12)
   * Make default shortcuts avoidable from Firefox's built-in shortcuts. Now you can scroll Tree Style Tab's sidebar by Alt-Shift-Up, Alt-Shift-Down, Alt-Shift-PageUp, Alt-Shift-PageDown, Alt-Shift-Home, and Alt-Shift-End.
   * Shortcuts for "scroll sidebar by line" now scrolls for three lines on each time.
   * Pinned tabs are now impossible to be collapsed. Even if they are collapsed accidentaly, the operation is safely blocked.
   * "Close This Tree", "Close Descendant Tabs" and "Close Other Tabs except This Tree" now work again. (regression on 2.4.15)
   * Better styling of extra buttons on the new tab button in the "Metal" theme.
   * Update `de` locale (by sicherist, thanks!)
 - 2.4.15 (2018.2.11)
   * Keyboard shortcuts for commands are now customizable on Firefox 60 and later.
   * Fix broken "Bookmark All Tabs" in the fake context menu. (regression on 2.4.11-13)
   * Introduce new keyboard shortcuts to scroll Tree Style Tab's sidebar itself: Alt-Up, Alt-Down, Alt-PageUp, Alt-PageDown, Alt-Home, and Alt-End.
   * Update `zh_TW` locale (by Bo-Sian Li, thanks!)
 - 2.4.14 (2018.2.10)
   * Tabs are duplicated or moved across windows correctly. (regression on 2.4.11)
 - 2.4.13 (2018.2.10)
   * Restore tree correctly for "Restore Previous Session". (regression on 2.4.12)
 - 2.4.12 (2018.2.9)
   * Respect "expand tree when a tab gets focus" configuration for finally focused tab via Ctrl-Tab/Ctrl-Shift-Tab.
   * Fix missing menu label of extra context menu items. (regression on 2.4.11)
   * Better performance around dragging something over tabs.
 - 2.4.11 (2018.2.9)
   * Reformat keys of localized messages matching to the [spec](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/i18n/Locale-Specific_Message_reference#Member_details).
 - 2.4.10 (2018.2.9)
   * Match default behavior of long-press on the "New Tab" button to Firefox's one (it shows a menu to choose container).
   * Place button to select new tab posiiton at right side for the new tab button, if the button to choose container is invisible.
   * Respect `browser.tabs.selectOwnerOnClose` correctly when new child tabs are configured to be inserted to top of tree. (regression on 2.4.9)
   * First child tab opened from a pinned tab is now placed at configured position. (regression on 2.4.9)
   * Process initialization message from other addons via API more correctly.
   * Better performance around dragging something over tabs.
   * Better performance around collapse/expand tabs.
 - 2.4.9 (2018.2.8)
   * Introduce ability to open new tab specifying its position, by long-press on the "New Tab" button.
   * Better appearance for the contaienr selector on the "New Tab" button.
   * Warn before closing multiple tabs a a time.
   * Better behavior and keyboard operation handling of fake context menu.
   * Better compatibility with other addons which hide some tabs, like [Conex](https://addons.mozilla.org/firefox/addon/conex/). Now tabs hidden on the top tab bar are also hidden in the sidebar.
   * Always scroll to the newly opened tab when it is opened as the active tab.
   * Tabs opened from same pinned tab are grouped, only when there are multiple tabs to be grouped.
   * Group-tab to bundle tabs opened from same pinned tab inherits the container of the parent pinned tab.
   * Show descendant tabs as the content of a group tab. Clicking on an item will give focus to the tab.
   * Don't break group tabs when Tree Style Tab is dynamically updated.
   * Restore group tabs as-is when they are imported from different profile with session information.
   * More meaningful label for "temporary group" checkbox of group tabs.
   * Reduce mismatched tree structure between the internal master process and the visible sidebar contents.
   * A new [alias to specify tabs via API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#basics-to-specify-tabs): `senderTab` which is resolved to the owner tab for a content script.
   * Update `de` locale (by sicherist, thanks!)
 - 2.4.8 (2018.2.1)
   * Fix fatal error on the startup process for tree restored from cache.
   * Don't expand current tree by just hitting Ctrl key.
   * Don't focus to collapsed children expectedly, after the tree of tabs are restored from cache.
   * Don't open a new tab by right-click on the "New Tab" button. It was an unexpected behavior on Windows.
   * Accept `about:treestyletab-startup` as a shorthand of the startup tab.
   * APIs now return `indent` information as a part of extended `tabs.Tab`.
 - 2.4.7 (2018.1.30)
   * Fix fatal error on restoration of tabs from the cache.
   * Show active and hover marker for tabs at the Mixed theme, to match tab style of Firefox itself.
   * Use `Highlight` system color to highlight active and hover tabs at the Vertigo and the Mixed themes, on Linux.
   * Apply background color correclty at the Vertigo theme.
   * Update `en` locale (by Thomas Bertels, thanks!)
   * Update `zh_TW` locale (by Bo-Sian Li, thanks!)
   * Update `de` locale (by sicherist, thanks!)
 - 2.4.6 (2018.1.26)
   * Clear needless temporary group tabs correctly even if they are nested.
   * Open pinned tabs at the end of the tab bar as configured, when pinned tabs are not grouped.
   * Deactivate "auto discard" behavior for unexpectedly restored tabs by default.
   * Suppress some fatal initialization errors.
 - 2.4.5 (2018.1.26)
   * Deactivate "hide inactive tabs" feature, because [a depending permission `tabHide` is rejected by Mozilla Add-ons website itself for now](https://github.com/mozilla/addons-linter/issues/1788).
 - 2.4.4 (2018.1.25)
   * Add a new option to hide inactive tabs from top tab bar. This feature works only on Firefox 59 and later, and require new extra permission. Moreover you need to activate the API manually by `extensions.webextensions.tabhide.enabled`, a secret preference of Firefox itself.
   * Track tabs more correctly at cases multiple tabs are opened quickly.
   * Ask how to open the dropped link on a tab, like legacy versions.
   * Staying on a tab while dragging of a link will switch focus to the dragover tab correctly.
   * Shift-drag on a parent tab now allows to drag the tab as an individual tab.
   * Drag and drop operations of tabs between a regular window and a private browsing window are now blocked.
   * "Move to New Window" and similar operation work correctly for tabs in a private browsing window.
   * Treat Ctrl-PageUp and Ctrl-PaegDown as tab switch trigger, same to Ctrl-Tab/Ctrl-Shift-Tab.
   * Activate "Close Tabs to Right" and "Close Other Tabs" context menu items, on pinned tabs (respecting Firefox 59's behavior.)
   * Theme's background color is now applied ASAP.
   * Synchronize title of a group tab with its first child tab, if it has just a default title.
   * Title edit for dummy group tabs now works correctly.
   * Don't focus to the group tab itself after multiple tabs are automatically grouped.
   * New tabs from pinned tabs are placed at correct position as configured.
   * Expand focused tab if it is an orphan but collapsed. This is just a failsafe.
   * Reduce CPU usage from offscreen rendering of tabs' throbber.
   * Add a new configuration to control the position of the scrollbar in the sidebar.
   * Add a secret configuration `moveDroppedTabToNewWindowForUnhandledDragEvent` to deactivate "move tab to new window by drag and drop" behavior.
   * Synchronize some configurations with Firefox Sync.
   * Update `zh_TW` locale (by lycsjm, thanks!)
   * Add `de` locale (by sicherist, thanks!)
   * Accept [`current` and other special values](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#basics-to-specify-tabs) to specify tabs via APIs.
   * Add new APIs to [indent](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#indent-demote-tab), [outdent](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#outdent-promote-tab), [move](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#move-tree-to-different-position), [duplicate](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#duplicate-tab-as-childsibling-tab), [focus](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#focus-to-the-nextprevious-sibling-tab), and [group](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#create-new-group-from-given-tabs) tabs.
 - 2.4.3 (2017.12.12)
   * Never group single orphan tab (regression on 2.4.2)
 - 2.4.2 (2017.12.12)
   * Keep group tabs open after restart of Firefox and reload/update of TST itself. (regression: group tabs were unexpectedly lost on such cases, at 2.4.x.)
   * Add ability to group new tabs opened from pinned tabs automatically.
 - 2.4.1 (2017.12.11)
   * Fix regressions around SVG icons and throbber's animation on the simulation mode.
   * Don't attach newly opened tab at the end of the tab bar to the previous tab.
 - 2.4.0 (2017.12.9)
   * Optimize tree restoration with cache. If you see broken tree from cache, please deactivate this feature by the checkbox under "Debug mode" in Tree Style Tab's configurations.
   * Use SVG icons for closeboxes, "New Tab" button, and sound playing indicator. However, due to the [Bug 1377302](https://bugzilla.mozilla.org/show_bug.cgi?id=1377302) and [1421329](https://bugzilla.mozilla.org/show_bug.cgi?id=1421329), it is just a simulation and requires more CPU. If you want to reduce CPU usage, you need to activate `svg.context-properties.content.enabled` via `about:config` and deactivate the simulation by the checkbox under "Debug mode" in Tree Style Tab's configurations.
   * Use system color instead Photon color scheme on Linux by default, on Plain, Flat, Vertigo, and Mixed theme.
   * Add new theme "Hight Contrast" based on system color on any platform. (contributed by actionless, thanks!)
   * Remove "Flat" theme. It was quite similar to "Plain".
   * On "Plain" and similar themes, show top border of the tab bar only when there is any pinned tab.
   * Keep tab's "unread" state after reloading of the sidebar.
   * Reduce needless requests for tab icons. (contributed by UENO Katsuhiro, thanks!)
   * Apply extra margin for overlay-scrollbar on macOS only for overflow tab bar.
   * Title editor and checkbox to toggle "temporary" status are avialable on group tabs.
   * Group tab won't be closed automatically if it is not marked as "temporary".
   * Don't detach tab from window if it is dropped onto the bookmarks toolbar.
   * Don't output log for keyboard events.
 - 2.3.0 (2017.11.30)
   * Show scrollbar like narrowed by default, on Windows and Linux.
   * Add extra space for overlay-scrollbar on macOS.
   * Don't expand tree when the Shift key is pressed/released while tab switching by Ctrl-Tab/Ctrl-Shift-Tab.
   * Add ability to prevent control for focusing of tabs when the current tab is focused.
   * Discard accidentally restored tab automatically, on Firefox 58 and later.
   * Detect `about:privatebrowsing` as a new blank tab, in the private browsing mode.
   * Always expand tree when a child is manually attached to a parent tab.
   * Open new sibling tab at correct position for root level tab.
   * Place attached tab to natural position more correctly.
   * Detach tab from window more easily by drag and drop to outside of the window. In old versions, it was done if you move the mouse just left or right.
   * Restore selection of the first tab after opened new tabs are automatically grouped.
   * Restore tree structure from sessions more quickly for "Restore Previous Session".
   * Add ability to inherit container (contextual identity) from its parent tab to newly opened child tabs.
   * Add "Default" to the list of selectable containers, when container inheritance is activated.
   * Allow to bookmark all tabs from the fake context menu. (regression)
   * Cleanup tab element for closed tabs correctly. (regression)
   * Calculate size of elements more correctly. (regression)
   * Animation of throbber is now synchronized correctly on Firefox 57. (Many thanks to Lej77!)
   * Recolor "Plain", "Flat", "Vertigo", "Mixed", and the startup page based on the color scheme of Firefox's default Photon theme.
   * Recolor "Plain Dark" based on the color scheme of Firefox's builtin "Dark" theme.
   * Use more larger closebox on macOS.
   * Hide container selector on the new tab button by default.
   * Add "No Decoration" theme as the base for customization.
   * Use white icon for the toolbar button on the "Dark" theme.
   * Disallow zooming of the sidebar contents by default. You can re-activate the old behavior by setting `zoomable` to `true` in the debug mode.
   * Notify both mousedown and mouseup for other addons via API.
   * Handle middle-click on the new tab button correctly even if any other addon listens click events on the tab bar.
   * Add zh_TW locale (by lycsjm, thanks!)
 - 2.2.11 (2017.11.18)
   * Fix performance regression for many numbers of tabs, on 2.2.10.
 - 2.2.10 (2017.11.18)
   * Some permissions are now optional.
   * Open plain text dropped onto the sidebar as a URI, if it seems to be formed like a host name.
   * Tabs reopened by [Firefox Multi-Account Containers](https://addons.mozilla.org/firefox/addon/multi-account-containers) are treated as replacement of the original tab, if possible.
   * While switching tabs by keyboard shortuts, staying on a collapsed tree expands the tree automatically.
   * Add more descriptions and links from the configurations.
   * Fix wrong tab focus when there are only tow child tabs and the last one is active and closed.
   * [Add ability to deactivate auto-attaching of tabs.](https://github.com/piroor/treestyletab/issues/1544)
 - 2.2.9 (2017.11.17)
   * Don't apply indent for pinned tabs.
   * Don't close initial message tab automatically.
 - 2.2.8 (2017.11.16)
   * Reduce width of elipsis for cropped long title of tabs.
   * Close collapsed tree without expansion animation correctly. (regression)
   * Update internal order of child tabs correctly, when they are just rearranged. (regression)
   * Don't shrink close button for indented tabs, on the "Sidebar" skin.
 - 2.2.7 (2017.11.15)
   * Apply theme color for each window.
 - 2.2.6 (2017.11.15)
   * Skip collapsed tabs for focus switching via Ctrl-Tab/Ctrl-Shift-Tab. [But there are some restrictions.](https://github.com/piroor/treestyletab/issues/1531#issuecomment-344487289) (This feature was described at 2.2.4 but didn't work due to missing file.)
 - 2.2.5 (2017.11.15)
   * Isolate from unimplemented feature on Firefox 57.
 - 2.2.4 (2017.11.15)
   * Inherit theme colros applied by extensions like [VivaldiFox](https://addons.mozilla.org/firefox/addon/vivaldifox/), [Container Theme](https://addons.mozilla.org/firefox/addon/containers-theme/), and others. Due to limitations of WebExtensions APIs, non-extension theme colors won't be applied.
   * Collapse other tree when new tree is created. (regression)
 - 2.2.3 (2017.11.15)
   * Add new APIs to work with other addons, especially Multiple Tab Handler.
 - 2.2.2 (2017.11.14)
   * Tabs are opened in correct order when new child tab is attached as a top of existing children. (regression)
 - 2.2.1 (2017.11.14)
   * Introduce new option to operate a parent tab just as a solo tab, by operations outside of the sidebar.
   * Fix some odd behaviors around an window separated from another existing window. (regression)
 - 2.2.0 (2017.11.14)
   * Optimize initialization, retrieving tab relations based on tree, and collapsing/expanding of tree.
 - 2.1.2 (2017.11.12)
   * Keep tabs indented after deep level tab is closed. (regression)
   * Link to instruction to migrate session information.
 - 2.1.1 (2017.11.11)
   * Optimize animation to collapse/expand tree.
   * Collapse other auto-expanded tree when new tree is created. (regression)
   * Dummy group tab now accept tab title specified without`title=`.
   * Import tree from migration data correctly, including their URIs.
 - 2.1.0 (2017.11.9)
   * Better handling of restored tabs.
   * Better handling of new tab opened by Ctrl-T.
   * Redirect legacy `about:treestyletab-group` URI to new `moz-extensions://...` URL.
   * Don't break tree when a member tab of the last tree is promoted by dropping below a paranet tab.
   * Detect copy action for dragging correctly. (regression)
   * Detect sidebar's open/close status more correctly again. (regression)
   * Open tab as independent correctly based on configurations, for duplicated tabs.
   * Move descendant tabs to the new window also by the "Move to New Window" command.
   * Disallow to drop tab onto scrollbar.
   * Keep tabs discarded after moved by "Move to New Window".
   * Move tree to new window more safely from fake context menu.
   * Close only right (below) tabs in the window correctly.
   * Specify background color for dummy group tab.
   * Accept tab ids changed by moving between windows, for API's input.
 - 2.0.7 (2017.10.18)
   * Better tree restoration for restored sessions.
 - 2.0.6 (2017.10.17)
   * Allow to open new active child tab under a parent tab which is internally collapsed. (regression on 2.0.3)
   * Restore collapsed/expanded state of tree after crash recovery, if possible.
   * `tabs.Tab.openerTabId` of each tab is now updated based on tree structure, for other addons.
   * Tabs with updated `tabs.Tab.openerTabId` are now automatically attached to the opener's tree. (Due to [the bug 1409262](https://bugzilla.mozilla.org/show_bug.cgi?id=1409262 "1409262 - Updated openerTabId is not notified via tabs.onUpdated if it is changed by tabs.update()"), updated relation is not applied immediately.)
   * Scroll to the focused tab correctly, when it is focued by Firefox's `browser.tabs.selectOwnerOnClose` feature.
 - 2.0.5 (2017.10.14)
   * Restore tree for tabs restored from crash, if possible.
   * The tab bar is scrolled to newly attached child tab prior to its parent, if the parent is already out of the viewport.
   * Animation effect for completely loaded tab won't be applied again and again for already loaded tabs anymore.
   * Clicking on the tab bar itself is now cancelable by other addons. If any addon returns `true` for the notified message with the type `tabbar-clicked`, TST's default behavior (open new tab) is canceled.
   * Apply macOS specific behavior on macOS correctly.
 - 2.0.4 (2017.10.10)
   * The current tab is never scrolled out when a new tab is opened and the tab bar turned to "overflow" mode.
   * Never show blue gradient for notification when the window is resized.
 - 2.0.3 (2017.10.10)
   * Tree structure is restored when Firefox is started with some extra URLs (or files.)
   * Sidebar UI is now rendered with the system font for message boxes (same to Firefox's tabs).
   * "Max level of indentation" config works more correctly (including `0` case.)
   * Focus redirection for closing current tab works more correctly.
   * "Close Other Tabs" command in the fake context menu don't close pinned tabs anymore.
   * Click actions on fake context menu items now work only on certain correct cases.
   * The fake context menu is shown on the correct timing same to native context menu on the platform.
   * Last scroll position of the tab bar is now restored.
   * TST sidebar's initialization process is optimized and now it is opened more quickly.
   * Add a new option to activate behaviors around tree when TST's sidebar is not shwon. The option is activated by default now.
   * Tabs opened at startup (like "Home" with multiple URLs) aren't grouped anymroe. The maximum delay to detect "opened on startup" is customizable and it is 500msec by default.
   * Sound indicator icon is correctly updated for changes. (regression on 2.0.2)
   * "New Tab" button in the sidebar opens new next sibling tab correctly (if you configured).
   * Collapse/expand tree by changing focus and closing current tab more correctly.
   * Collapsed/expanded state of tree is restored more correctly.
   * Infinitely animation throbbers are gone.
   * Restore closed tabs with previous tree strucutre more correctly.
   * Restoring of closed duplicated tabs unexpectedly broke tree structure.
   * Too narrow height of tabs is corrected for the "Metal" theme.
   * Tabs moved next to collapsed tree by Firefox or other addons won't be attached to the collapsed tree anymore.
   * Invalid middle click (the mouse is moved out before mouseup) is correctly ignored for "close the tab" on a tab and "open new tab" on blank area.
   * Focusing and positioning of duplicated/restored tabs are processed more correctly.
   * Ghost tabs won't be produced anymore from tabs closed after opened immediately.
   * Select tab immediately when mousedown event is fired on a tab, like legacy TST.
   * Use more suitable term "end" instead of "last" for labels of some configurations.
   * New tabs opened at the end of the tab bar is now completely shown (if possible) when the tab bar turns into "overflow" mode by the opened tab.
   * [Simple `ping` API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#uninit-special-features-for-tst-when-tst-is-going-to-be-disabled) to check TST's living status from other addons is now available.
   * Tabs gotten with [`get-tree` API](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#get-tree-information) now have correct `active` status.
 - 2.0.2 (2017.10.4)
   * Open new tab by middle click on the blank area, like Firefox does.
   * Synchronize animation of throbbers, like Firefox does.
   * Apply "burst" animation for completely loaded tabs, like Firefox does.
   * Show fake context menu with the system font for menu items.
   * Process fake context menu commands correctly when the menu is opened on non-tab area.
   * Fix invisible throbber on active tab with some themes.
   * Open new tab as next sibling without breaking tree, when the current tab is a root tab.
   * Group tabs by a dummy tab correctly on secondary and later windows.
   * Don't open needless group tab in a rest window when another window is closed.
   * Don't highlight unread pinned tabs when they are not faviconized.
   * Respect Frirefox's behavior of `browser.tabs.selectOwnerOnClose` more correctly. Now the "owner" tab is focused when the current tab is closed. You need to disable the option via `about:config` if you want TST to control focusing of tabs completely.
   * Don't create recursively grouped tabs from newly opened tabs.
   * [New APIs to override the wheel scrolling behavior](https://github.com/piroor/treestyletab/wiki/API-for-other-addons#override-reaction-for-mouse-wheel-rotation-on-the-vertical-tab-bar) are now available.
   * Updated zh-CN locale by YFdyh000, thanks!
 - 2.0.1 (2017.9.29)
   * "Middle click to close tab" behavior becomes same to Firefox's one (closed on mouseup).
   * "Dragging" appearance of tabs are correctly cleared when the dragging is canceled.
   * Tabs were too easily detached from the window by drag and drop of a tab onto itself. Now dropping of a tab onto itself is simply ignored.
   * Fix missing translation in Japanese locale.
   * Fix too large padding in tabs in the "Sidebar" theme (by Niklas Hamb・chen. Thanks!)
   * The option to control positioning of tabs opened by "New Tab" command is now applied for tabs opened by keyboard shortcut Ctrl-T (丱-T), if they are opened with the URL "about:newtab". (But there are some problems. [See also technical details.](https://github.com/piroor/treestyletab/issues/1038#issuecomment-332711522))
   * "Open as next sibling" choice for options to control new tab position works more correctly.
   * Focusing of tabs is controlled more correctly for closing current tab.
   * "Move Tab to New Window" in the sidebar context menu works correctly.
   * Reduce CPU usage for throbber animation.
   * WhatsApp Web tabs were unexpectedly eats CPU resource.
   * Last effective icons are restored correctly after restart, for some websites including WhatsApp Web.
   * Tabs are updated more correctly by events. For example, view-source tabs are shown with correct title more certainly.
   * Restore tree structure when a parent tab is restored after it was replaced with a group tab.
   * All collapsed descendant tabs are now shown in the tooltip.
   * An announcement message is shown automatically, when TST is updated from legacy version to 2.x or later.
   * Now pinned tabs are easily unfaviconized. (A new checkbox is added in TST's configurations.)
 - 2.0 (2017.9.26)
   * Rebuilt on WebExtensions.
 - 0.19.2017090601
   * Tree Style Tab's configurations and tree information are now exportable, as a migration assistance for Firefox 57 and later. See the "Advanced" section in the configuration dialog.
   * Tree restoration on the startup or restored window is just triggered by SSWindowReady now. TST don't wait SSTabRestoring event anymore.
   * Fix too frequently redrawing of the tab bar by any animation effect in Firefox's toolbar.
 - 0.19.2017090201
   * Tab bar position is updated after visibility of a toolbar is changed with animation effect.
   * Initialize itself correctly on lately versions of Firefox.
   * Duplicated bookmarks won't be created.
   * "ru" locale is updated by Infocatcher. Thanks!
   * "fr-FR" locale is updated by AxlMun. Thanks!
 - 0.19.2017061601
   * Works on Nightly 56.0a1.
   * Allow to drop multiple local files to the tab bar, on Firefox 52 and later.
   * Scroll to a newly opened tab if possible.
   * Load a URI in an existing tab when it is dropped into the content area. (New tabs were wrongly opened by such operations.)
   * Refresh tab bar correctly when any new notification appears.
   * Support "Compact Dark" theme on Firefox 53 and later.
   * Open tabs from middle-clicked items in "Synced Tabs" sidebar as new root tabs.
   * Support contextual tabs on Firefox 54 and later.
 - 0.19.2017031101
   * Works on lately Firefox versions. (Tested on Nightly 55.0a1.)
   * Drop support for Firefox 51 and older versions.
   * Introduce a new choice "No control" as the position of new child tabs. If you choose the option, new child tabs from links will be opened like Firefox's default behavior.
   * Introduce a new choice "Click" as an action to show shrunken/collapsed tab bar.
   * Treat child tabs opened by the preference `browser.tabs.insertRelatedAfterCurrent`=`true` more correctly.
   * Fix broken configuration UI for the "auto hide delay".
   * The position of the tab bar is now changable again by drag and drop.
   * Collapse the dragged tree while dragging. The experimental "shrink" behavior in the previous release was removed.
   * Open new blank tab as next sibling tab correctly, even if the current tab is in a last tree.
   * Restore children tabs correctly when a parent tab is restored by "undo close tab" command.
   * Fix visual erros in the "Vertigo" skin.
   * Avoid fingerprinting by website authors.
   * Added Greek translation by Vangelis Skarmoutsos. Thanks!
   * Known issue: opened or expanded tabs sometimes stay invisible until you move the mouse cursor on it, due to [Firefox 52's bug](https://github.com/piroor/treestyletab/issues/1202). This doesn't happen on Firefox 53 and later. Simple workaround is disabling of tab animations by `browser.tabs.animate`=`false` in `about:config`.
 - 0.18.2016111701
   * New background tabs are opened correctly. (The first opened tab was opened in the foreground unexpectedly.)
   * Shrink other dragged tabs while dragging. (experimental feature)
   * Better handling of "Tabs in Titlebar" feature of Firefox itself.
   * Open new tab as a next sibling morecorrectly.
   * Better styling of tabs with the "Metal" skin on macOS (OS X). (Many thanks to Andrew Shu! [patch 1](https://github.com/piroor/treestyletab/pull/1192), [patch 2](https://github.com/piroor/treestyletab/pull/1194))
   * Show microphone icon on Nightly 51.0a1 in pinned tabs correctly.
   * Isolate from old libraries and old unrecommended methods.
 - 0.18.2016090802
   * Failed to initialize the browser window with a preference: `browser.tabs.drawInTitlebar`=`false` (regression on 0.18.2016090601.)
 - 0.18.2016090801
   * The dialog to choose how tabs to be opened from a bookmark folder is now cancelable.
     (If you choose the "Cancel" button, the operation will be totally canceled and no tab will be opened.)
   * Isolate codes from `new Function()`.
 - 0.18.2016090601
   * Isolate codes from `eval()` hack.
   * Drop support for Firefox 44 and older versions.
   * Remove compatibility codes for unsupported/unpublished/obsolete addons: Google Toolbar, Snap Links, Highlander, PermaTabs, FullerScreen, DragNDrop Toolbars, Optimoz Tweaks, Tabberwocky, Super DragAndGo, Drag de Go, FLST, Mouse Gestures Redox, Aging Tabs, Autohide, Smoothly Close Tabs, IE Tab Plus, Locationbarｲ, DomainTab and TotalToolbar
   * Remove compatibility codes for Tab Mix Plus's custom session management system. Now it is strongly recommended you to use Firefox's built-in session management system. If you choose the TMP's session management, there is no guaranty about what happens.
 - 0.17.2016083101
   * Fix broken tab color of Firefox 51 and later (due to [bug 1297157](https://bugzilla.mozilla.org/show_bug.cgi?id=1297157).)
 - 0.17.2016083001
   * Better handling about positioning of new tabs duplicated by other addons.
   * Now you can drop tabs onto another tab more easily. (The drop area of each tab is enlarged.)
   * The tab bar can be shrunken even if there is something wide toolbar item like the search bar.
   * Better positioning of tabs opened from the last child tab.
   * Tabs opened from inline frames or webpages including `base` tag are attached to the current tab as new children correctly.
   * Reduce warnings from undefined CSS properties (by asamuzaK. Thanks!)
   * Supports [contextual tab coloring on Firefox 51 and later](https://blog.mozilla.org/tanvi/2016/06/16/contextual-identities-on-the-web/).
   * Remove icons from the pane switcher in the configuration dialog (because Firefox 50 and later have no suitable icon for some categories).
   * A new secret preference `extensions.treestyletab.blockTabsInTitlebar` in introduced to allow customization with userChrome.css around "tabs in titlebar" style.
   * Tabs duplicated by ctrl-drag-and-drop of a tree are duplicated with correct tree structure.
   * Reduce warnings about "unsafe CPOW usage" for the "view image" command.
 - 0.17.2016061501
   * Scrollbar in the tab bar couldn't operated by mouse if you show the menu bar, at Firefox 47 on Windows.
   * The tab bar was wrongly fixed to "overflowed" state after you shrink the tab bar too narrow.
   * Better compatibility with the "Dark" theme of Firefox Developer Edition.
   * Better compatibility with FireGestures.
   * The width of expanded tab bar isn't enlarged too much, when shrunken tab bar is going to be wider than expanded tab bar.
   * Introduce a new secret preference `extensions.treestyletab.controlNewTabPosition` to disable new tab position control by TST itself. When you use any other addon like Tab Mix Plus which provides ability to control new tab position for bookmarks or others, you possibly get better experience with turning it to `false`.
   * The hidden tab bar is never expanded for feedback around pinned tabs.
 - 0.17.2016031101
   * Open bookmark groups as a tree correctly, even if it is the first time for an window. (regression)
   * Apply configured max indent level for vertical tab bar correctly. (regression)
   * Allow to unmute tab always, even if the sound is not played. (regression)
   * Implement pseudo tree in `about:treestyletab-group` tabs and the rich tooltip without XHTML. (We don't need to mix XHTML and XUL to apply multi-column properties of CSS.)
   * Activate multi-column layout only when it is required, at tooltip of tabs and dummy group tabs.
 - 0.17.2016030402
   * Show rich tooltip with multiple columns even if there are only short title tabs.
   * Avoid initialization error on newly opened group tabs.
 - 0.17.2016030401
   * Allow to specify different delay for autoshow/hide on mousemove, via secret preferences `extensions.treestyletab.tabbar.autoHide.delay.show` and `extensions.treestyletab.tabbar.autoHide.delay.hide`.
   * Keep current tab visible after the window is resized, even if there are too many tabs with a scrollbar.
   * Don't scroll to a hidden tab when it is newly opened.
   * Dropped non-URI text (maybe including whitespaces) onto the tab bar is opened with a search result tab. The behavior is same to Firefox's default.
   * Better layout for fake tree in multiple columns (at tooltip of tabs and dummy group tabs).
   * Behaviors around multiple home pages are improved.
     * On the startup, they are opened as flat tabs and not grouped.
     * For left click of the home button, flat new tabs are opened instead of loading the first home page into the current tab.
     * For middle click of the button, home tabs are opened as a tree.
   * Don't leave needless group tab after a tree is detached, when a closed parent tab is configured to be replaced with a dummy group tab.
   * Narrow scroll bar in the tab bar is now more compatible with other customizations.
   * Tree of tabs are now always collapsable for both horizontal and vertical. Moreover, indentation of tabs also activated for the vertical tab bar always.
     There is no way to revoke those tree features.
     If you just require vertical tab bar without tree features, please try other alternative addons: [Vertical Tabs](https://addons.mozilla.org/firefox/addon/vertical-tabs/), [Vertical Tabs (Simplified)](https://addons.mozilla.org/firefox/addon/vertical-tabs-simplified/), [Side Tabs](https://addons.mozilla.org/firefox/addon/side-tabs/), or others.
   * de-DE locale is updated by Bjrn Kautler. Thanks!
   * ru locale is updated by Infocatcher. Thanks!
 - 0.16.2016021602
   * Attach new tabs only actually opened with `relatedToCurrent`=`true` option (or referrer) to the current tab, as the default behavior for compatibility with other addons.
 - 0.16.2016021601
   * Tree in group (dummy) tabs is now shown with multiple columns. (You can disable the feautre by `extensions.treestyletab.groupTab.columnize`=`false`.)
   * Tree in tooltip is now shown with multiple columns. (You can disable the feautre by `extensions.treestyletab.tooltip.columnize`=`false`.)
   * Fix regression: open bookmarks as separate tabs for user preference.
   * Better appearance for narrow scrollbar in the tab bar.
   * Add ability to collapse/expand the tab bar by middle click on the splitter.
   * Expand the tab bar to feedback what's happen, when a tab has new title, in the "auto hide" mode.
   * Add secret preferences to disable expanding of the tab bar to feedback what's happen for each case: `extensions.treestyletab.tabbar.autoShow.feedback.opened`, `extensions.treestyletab.tabbar.autoShow.feedback.closed`, `extensions.treestyletab.tabbar.autoShow.feedback.moved`, `extensions.treestyletab.tabbar.autoShow.feedback.selected` and `extensions.treestyletab.tabbar.autoShow.feedback.titleChanged`.
   * When the tab bar is expanded for a feedback, the subject tab is now highlighted.
   * Add a new choice when a parent tab is closed: now you can replace the closed parent tab with a new group tab.
   * de-DE locale is updated by Bjrn Kautler. Thanks!
   * ru locale is updated by Infocatcher. Thanks!
 - 0.16.2016021201
   * Better compatibility with [Tab Badge](https://addons.mozilla.org/firefox/addon/tab-badge/) addon.
   * Never touch session history of remote tabs (on e10s activated). It raised exception and broke tree structure when a parent tab is closed and the next parent is a remote tab.
   * Reduce `eval()` hack.
   * [Gave up to disable the preference `browser.tabs.insertRelatedAfterCurrent`.](https://github.com/piroor/treestyletab/issues/874#issuecomment-183914331)
     Now TST respects the default behavior for the preference, about new tabs opened from links.
     See also the next topic.
   * All new tabs opened via the `gBrowser.addTab()` method with the option `relatedToCurrent:true` or a referrer information are now basically opened as children of the current tab.
     By this change, new tabs from various other addons will be opened as children of the current tab without any hack.
   * New tabs from `window.open()` are now opened as orphan tabs, when TST cannot find the possible parent tab from the referrer information.
   * A new APIs to open new orphan tab is added: `gBrowser.treeStyleTab.readyToOpenOrphanTab()` and `gBrowser.treeStyleTab.readyToOpenOrphanTabNow()`.
     They are useful to open new independent tab with `relatedToCurrent:true` (to go back to the previous "current" tab after the new tab closed immediately).
   * Never shrink the tab bar when it is scrolled.
   * No more flashing issue of the tab bar in the "auto hide" mode, while moving focus on tabs by Ctrl-Tab.
   * Handle long press of the Ctrl key even when `browser.ctrlTab.previews` is `true`.
   * Fixup tree structure of tabs after moving of tabs by Ctrl-Shift-PageUp/PageDown more correctly.
   * Don't shrink/hide the tab bar with simple focus change, if it triggers changing of the visibility of a menu item in the toolbox.
 - 0.16.2015122501
   * Initialize itself correctly on Firefox 38. (regression)
   * Don't show thin glay bar for pinned tabs on fullscreen HTML5 video.
   * Activate/deactivate auto hide feature for fullscreen mode correctly, on Firefox 38.
   * Don't change the scroll position of the tab bar, when it is expanded from shrunken.
 - 0.16.2015113001
   * New tabs can be opened even if Speed Dial or some addons are activated.
   * Clicking at the grippy in the tab bar splitter expands collapsed tab bar correctly. (regression)
   * "New Folder" and "Bookmark Properties" works again. (regression)
   * Don't shake the tab bar when it is scrolled by spacers in the arrowscrollbox.
   * Show the tab bar automatically by mousemove on developer tools.
   * Show preferred label "auto hide" or "auto shrink" for the menuitem to toggle "auto hide" feature from the tab context menu.
   * A new secret preference `extensions.treestyletab.closeParentBehavior.promoteAllChildrenWhenParentIsLastChild` is instoruced to disable a safeguard for the edge case: promoting all children to the upper level when a parent tab which has no sibling is closed.
   * Restore order of rearranged tabs more correctly.
   * Don't break tree structre for tab rearrangings triggered by Ctrl-Shift-PageUp/PageDown.
   * Disallow to enlarge the width of the tab bar over a harf of a window, by dragging of the splitter.
 - 0.16.2015111001
   * Free memory for closed windows correctly (it was grabbed by living-dead event listeners.)
   * Highlighted color of updated pinned tabs is shown correctly.
   * The feature "Bookmark this tree" and the property dialog of bookmark folders now work correctly.
   * The height of the closebox in each tab is never changed anymore.
   * The navigation toolbar is shown correctly below window buttons on OS X.
 - 0.16.2015110801
   * The title bar is now hidden for permanently shown menu bar. (Otherwise the menu bar is not draggable to move the window itself.)
   * Regression: Tabs opened via `GM_openInTab()` are placed at the top of existing child tabs of the current tab, if it is the default position of newly opened children.
   * Regression: "Search with..." in the context menu works correctly.
 - 0.16.2015110701
   * The API `TreeStyleTabService.getLastDescendantTab()` now returns correct value always.
   * Open "View Source" result as a child of the current tab.
   * Follow the position of the tab bar to changes around the social sidebar.
   * Don't reposition/update the tab bar when the window regains focus or the sidebar is switched between different panels.
   * Don't shrink the width of the tab bar with a scrollbar for too many tabs, on OS X.
   * Don't hide the title bar unexpectedly, after toolbar customizations.
   * Introduce new custom DOM event `nsDOMTreeStyleTabTabbarRendered` for addons who need to modify appearance of the tab bar, like Unified Sidebar.
   * Hide (shrink) the tab bar correctly after a tab is dragged and dropped or any FireGestures's gesture is performed.
   * The configuration dialog applies new "auto hide" preference only for the correct mode: normal or full screen.
   * Fix misspelling of `Leftside` and `Rightside` - they simply became `Left` and `Right`.
   * Perform searches from the web search bar and the context menu correctly, when e10s is activated.
   * Show the tab bar at correct position, after the DOM fullscreen mode.
   * Hide tab bar related elements completely in the DOM fullscreen mode.
   * Tabs opened via `GM_openInTabs()` from Greasmeonkey scripts become children of the current tab again.
   * Introduce new internal preferences to control debug prints. You can activate/deactivate debug print per module via preferences like `extensions.treestyletab.debug.*`.
   * Fix broken appearance of overlay icons on pinned tabs.
   * Reduce `eval()` hack to avoid errors around invalid references to objects defined with [ECMAScript 6's `const`](https://bugzilla.mozilla.org/show_bug.cgi?id=1202902) in separate scopes for Firefox sources.
   * Restore order of rearranged tabs more correctly.
   * Don't show gray rect of pinned tabs on full screen videos and collapsed tab bar.
   * Don't update the size of the tab bar too frequently.
     This change solves conflict with the [Unified Sidebar](https://addons.mozilla.org/firefox/addon/unified-sidebar/) addon.
   * On Linux, show the icon of the "all tabs" button in the vertical tab bar correctly.
   * Introduce an internal method `gBrowser.treeStyleTab.dumpTreeInformation()` to dump tree structure information stored in each tab, for debugging around unexpectedly broken tree.
 - 0.15.20150902901
   * Fix many compatibility issues around spec changes at Firefox 40 and later.
     (Including [patches by Xidorn Quan](https://github.com/piroor/treestyletab/pull/925). Thanks!)
   * Drop support for Firefox 31.
   * Re-introduce configuration UIs for the size of the tab bar and its fixedness.
     Now it works to reset size of the tab bar in all existing windows.
   * Toolbar customization works correctly even if the tab bar is placed not on the top.
     In old versions, only the first time worked.
   * Current tab is shown with highlighted color correctly at the "Plain" skin.
   * Mouse events are correctly handled for the "auto hide" feature for tabs even if their remoteness is dynamically changed.
 - 0.15.2015030601
   * Width of the tab bar, position of the tab bar, and status of the "auto hide" feature are saved and restored for each window.
   * Better compatibility with [Duplicate in Tab Context Menu addon](https://addons.mozilla.org/firefox/duplicate-in-tab-context-menu/).
   * Better compatibility with ColorfulTabs. Annoyingly horizontal scroll of the tab bar (happend by clicking on any tab) has been solved.
   * Isolated from obsolete `String.prototype.quote()`.
   * Isolated from deprecated JavaScript 1.7's let blocks.
   * Isolated from obsolete nsIPopupBoxObject interface on Firefox 36 and later.
   * Update appearance of the tab bar correctly, after the sidebar is shown/hidden at Firefxo 39 and later.
   * Reset z-index of vertical tabs always to prevent tabs are shown above other browser elements.
   * Open child tabs from links correctly on Firefox 36 and later.
   * Open child tabs from the web search bar correctly on Firefox 36 and later.
   * Open multiple child tabs from a tab by scripts more correctly, for E10S windows.
   * Firefox Hello's chat boxes are not placed below tabs anymore.
   * Mouse events on the place holder shown when the tab bar is completely hidden are handled correctly to show/hide the tab bar automatically.
 - 0.15.2014120101
   * Open clicked link as a new child tab correctly, from links with `target="_blank"` in e10s mode.
     (See also [the related bug on the bugzilla.mozilla.org](https://bugzilla.mozilla.org/show_bug.cgi?id=1098688))
   * Re-show the tab bar correctly after exiting from the fullscreen mode.
     [(by Xinkai. Thanks!)](https://github.com/piroor/treestyletab/pull/790)
   * "Auto hide tab bar" feature works correctly on Firefox 35 and older versions.
 - 0.15.2014111301
   * Drop support for Firefox 30 and older versions
   * Works correctly on the multi-process mode (E10S).
     * Open child tabs from links correctly, in e10s windows. [(by Nephyrin. Thanks a lot!)](https://github.com/piroor/treestyletab/pull/760)
   * Restore tree structure with multiple trees from bookmarks correctly, even if the dummy tab is disabled.
   * Restore tab position for "Undo Close Tab" command correctly.
   * Works on Nightly 33.0a1 with the preference `dom.compartment_per_addon`=`true`.
   * Update tabbar appearance correctly, after toolbar customization.
   * Save "parent tab" settings correctly in the bookmarks properties dialog.
   * Update fr-FR locale, by AxlMun. Thanks!
 - 0.14.2014051101
   * Don't hide the toolbar in the full screen mode, if `browser.fullscreen.autohide` is `false`.
 - 0.14.2014051001
   * Show the navigation toolbar and the "private browsing" indicator in the titlebar correctly, on OS X. (regression)
   * Don't darken colors of websites with white background, in "auto hide tab bar" mode.
   * [Czech locale is added by Vlastimil Ov香痼香塚k. Thanks!](https://github.com/piroor/treestyletab/pull/714)
 - 0.14.2014050601
   * Allow to hide the title bar if Tabs on Bottom addon is installed.
   * Open new tabs by [Tile Tabs](https://addons.mozilla.org/firefox/addon/tile-tabs/) as next sibling tab.
 - 0.14.2014050102
   * Works with Unified Sidebar correctly, in the "auto shrink" mode. (regression)
 - 0.14.2014050101
   * Works on Nightly 32.0a1 again.
   * Hide pinned tabs completely on DOM full-screen mode.
 - 0.14.2014043001
   * Better compatibility with No Script 2.6.8.20.
 - 0.14.2014042701
   * Works on Nightly 31.0a1 again.
   * Improved: Introduce a new checkbox "When a new tree appears, collapse others automatically" in the configuration dialog. It has been split from "When a tab gets focus, expand its tree and collapse others automatically" because the behavior was not related to the existing checkbox.
   * Improved: Better compatibility with [Classic Theme Restorer](https://addons.mozilla.org/firefox/addon/classicthemerestorer/) about "tabs in titlebar" appearance.
   * Fixed: Restore tree structure on the startup correctly, with Firefox 28 and later.
   * Fixed: Open new tabs from "search by" in the context menu correctly, even if the selection includes line breaks or it is too long.
   * Fixed: Broken trees around duplicated tabs after restarting, are gone.
   * [ru locale is updated by Infocatcher. Thanks!](https://github.com/piroor/treestyletab/pull/672)
 - 0.14.2014020901
   * Improved: On the "auto hide" mode, scroll to the current tab when the tab bar becomes shown.
   * Improved: Accept drag and drop of the tab bar itself, on the blank area around pinned tabs.
   * Fixed: Don't activate "draw in titlebar" feature for windows with vertical tab bar.
   * Fixed: On the "auto hide" mode, keep scroll position of the tab bar correctly when the bar is shown and hidden.
   * Fixed: In the fullscreen mode, don't hide the navigation toolbar on OS X Lion.
   * Fixed: Collapse the tab bar automatically, if it is expanded by long-press of the Ctrl key and a new window is opened while the key is pressed.
   * Fixed: Open tabs as children, from the "search by" in the context menu.
   * Fixed: Don't start dragging operation of the tab bar itself from a button which have its own popup menu.
 - 0.14.2014013001
   * Improved: Better compatibility with [Nav Bar on Title Bar](https://addons.mozilla.org/firefox/addon/nav-bar-on-title-bar/).
   * Improved: Better compatibility with [Tab Control](https://addons.mozilla.org/firefox/addon/tab-control/).
   * Modified: Remove codes for an extinct feature "replace the current tab when opening a bookmark group". The feature was already removed in old Firefox.
   * Fixed: Public APIs to show/hide the tab bar works correctly.
   * Fixed: Maximize scrollable area of tree-like view in a about:treestyletab-group tab.
   * Fixed: Open bookmark folder as a tree correctly, even if the user don't want to open a dummy grouping tab.
   * Fixed: Fix broken appearance of the tab bar on Firefox versions without the "Tabs on Top" feature.
 - 0.14.2013112901
   * Improved: Better compatibility with someone who change visibility of the tab bar, like "auto hide tab bar for last single tab" feature of Tab Mix Plus, Pale Moon, and [Hide Tab Bar With One Tab](https://addons.mozilla.org/firefox/addon/hide-tab-bar-with-one-tab/).
   * Improved: Better compatibility with [Context Search](http://www.cusser.net/extensions/contextsearch/). Now search result tabs are opened as children of the current tab.
   * Modified: Expand the shrunken tab bar immediately when the mouse pointer moves onto the tab bar, if the size of teh tab bar is fixed.
   * Modified: Keep the UI to modify relations of bookmarks disabled, for bookmark items in the "Unsorted Bookmarks" folder. (Because people won't open all items in the folder as a tree of tabs by middle-click on the folder.)
   * Modified: Updated pinned tabs are highlighted by TST itself.
   * Fixed: Hide (or collapse) the tab bar correctly with delay, when a tab is opened or closed in the "auto hide" mode.
   * Fixed: Better responsibility for bookmark management UI when there are very large number of sibling bookmarks in a folder.
   * Fixed: Save and restore both sizes of expanded and shrunken tab bar correctly, on the next startup.
   * Fixed: Re-show the tab bar correctly when the F11 key is pressed to exit from the DOM full-screen mode.
   * Fixed: Show the tab bar again correctly when I click the grippy in the splitter.
   * Fixed: Show the tab bar again correctly when I drag the splitter.
   * Fixed: Correctly update "list all tabs" menu if there is pinned tabs ([by Infocatcher.](https://github.com/piroor/treestyletab/pull/606) Thanks!)
   * Fixed: Better compatibility with "Australis".
   * Fixed: Don't disable background color of tabs when Tab Mix Plus is installed.
   * Fixed: Open tabs from user scripts with [Greasemonkey](https://addons.mozilla.org/firefox/addon/greasemonkey/) 1.11 correctly.
   * [fr-FR locale is updated by AxlMun. Thanks!](https://github.com/piroor/treestyletab/pull/595)
 - 0.14.2013100901
   * Improved: Position and size of the tab bar is updated automatically when any element is inserted to the browser box.
   * Fixed: Show the full tooltip near the original tooltip correctly, even if there are multiple screens.
   * Fixed: Don't shrink/hide the tab bar for keyboard shortcuts Ctrl-T, Ctrl-R, etc, if the tab bar is shown by a long-press of the Ctrl key.
   * Fixed: Don't focus to the tab which is going to be closed. This also fixes some breakages (including [issue #569](https://github.com/piroor/treestyletab/issues/569)) caused by TabSelect events from disappearing tabs.
   * Fixed: Don't activate auto-hide feature of the tab bar for DOM-fullscreen mode (ex. YouTube). This is based on the behavior of Firefox's auto-hide feature in DOM-fullscreen mode.
   * Fixed: Don't hide browser's toolbars when the tab bar is vertical, except cases to hide them for special tabs (for example, web application).
   * Fixed: Erase odd border in each tab appearing with Tab Mix Plus. ([by wanabe. Thanks!](https://github.com/piroor/treestyletab/pull/556))
   * Fixed: Better compatibility with "How Many Times Can I Back?". ([by wanabe. Thanks!](https://github.com/piroor/treestyletab/pull/554))
   * Fixed: Better compatibility with [Sidebars List](https://addons.mozilla.org/firefox/addon/sidebars-list/). ([by Infocatcher. Thanks!](https://github.com/piroor/treestyletab/pull/571))
 - 0.14.2013082301
   * Fixed: Failed to initialize on Firefox 23 and later. (regression on the previous release)
   * [ru locale is updated by Infocatcher. Thanks!](https://github.com/piroor/treestyletab/pull/542)
 - 0.14.2013082201
   * Works on Firefox 25 and later.
   * Fixed: Restore tree structure correctly for "undo close tab" feature, even if the tab had no child. (It was a regression on the version 0.14.2013052901.)
   * Improved: New tab from [DragIt](https://addons.mozilla.org/firefox/addon/dragit-formerly-drag-de-go/) is opened as a child of the current tab.
   * Fixed: Don't shrink tab bar automatically, when the user selects a background tab.
   * Improved: Update label of Firefox's "Close Tabs to the Right" menu item to "Close Tabs to the Bottom" in the vertical tab bar.
   * Fixed: Don't break tree structure by drag and drop of a child tab to move it to the upper level.
   * Fixed: Detect new tabs opened from content scripts more correctly.
   * Fixed: Show favicon for dummy (group) tabs correctly on Firefox 22.
   * Fixed: Detect dummy (group) tabs correctly. ([Fixed by Infocatcher. Thanks!](https://github.com/piroor/treestyletab/pull/518))
   * Fixed: On Firefox 23 and later, ignore the preference "hide the tab bar when there is only one tab" because it was available on Firefox 22 or older versions.
   * Fixed: Resolve visual glitch of the tab bar after showing/hiding a toolbar.
   * Fixed: Works with [bug489729 (Disable detach and tear off tab)](https://addons.mozilla.org/firefox/addon/bug489729-disable-detach-and-t/).
   * Improved: Introduce the concept "temporary group tab" and "permanent group tab". And close needless group tabs automatically only when it is marked as temporary. Automatically opened group (dummy) tabs are temporary, and manually opened tabs are permanently by default. You can make group tabs always permanent by these preferences `extensions.treestyletab.openGroupBookmark.temporaryGroup` (for bookmark groups) and `extensions.treestyletab.createSubtree.underParent.temporaryGroup` (for "create new tree from selected tabs" feature) with the value `false`.
   * Fixed: Show/hide tab bar correctly after the grippy is clicked.
   * Fixed: Don't freeze on the interface to edit bookmarks, even if there are too many bookmarks in the same folder.
   * [ru locale is updated by Infocatcher. Thanks!](https://github.com/piroor/treestyletab/pull/534)
 - 0.14.2013052901
   * Fixed: Pinned tabs are shown with more stylized appearance.
   * Fixed: Don't set margin to indicate grouped tabs for parent tabs next to hidden tabs in more cases. (by Drugoy. Thanks!)
   * Fixed: Update the tab bar correctly when contents in the browser bottom bar or the toolbar are modified. (Regression on 0.14.2013040601)
   * Fixed: Don't make new tabs children of the current tab, if they are opened by [Gmail Panel](https://addons.mozilla.org/firefox/addon/gmail-panel/) or someone.
   * Modified: Update codes around [session store API](http://dutherenverseauborddelatable.wordpress.com/2013/05/23/add-on-breakage-continued-list-of-add-ons-that-will-probably-be-affected/).
 - 0.14.2013040601
   * Improved: Add a new secret option `extensions.treestyletab.autoAttach.fromCurrent` to control new tab position from the current tab.
   * Fixed: Move tab by moveTabForward/moveTabBackward on Firefox 20 correctly.
   * Fixed: Don't set margin to indicate grouped tabs for parent tabs next to hidden tabs.
   * Fixed: Don't insert needless margins between collapsed tabs. Negative margins for collapsed tabs were unexpectedly inverted for tabs which have its "cannot be collapsed" parent tab. However, such tabs still can be collapsed if its root parent tab can be collapse its sub tree.
   * Fixed: Observe changes of UI shown/hidden not only the browser bottom box but also the toolbox
   * Fixed: Restore the original user preference when this addon is disabled or removed. (by saneyuki_s)
   * Fixed: Move dragged tab to the correct position, even if there are hidden tabs.
   * Fixed: Move all tabs in the dragged tree to a newly opened window correctly on Firefox 19 and later.
   * Modified: Make dragging tabs transparently always, to see the drop position marker.
   * Modified: Expand the drop area to drop dragged tabs to a tab itself. By this change, you can drop a tab to another more easily.
   * Modified: "jar" archive is no longer included.
 - 0.14.2012122901
   * Works on Nightly 20.0a1 again. (Updated for new MutationObserver spec.)
   * Fixed: Never raise error messages for dragging of non-tab objects onto the tab bar.
 - 0.14.2012121401
   * Improved: Open new tabs from [Linky](https://addons.mozilla.org/firefox/addon/425) as child tabs of the current tab even if they are opened vi a dialog.
   * Improved: Define minimum width/height of the tab bar and restore it on the startup (so, if you accidentaly get too narrow tab bar, it will be fixed in the next startup.)
   * Fixed: Collapse/hide the tab bar automatically even if the webpage includes any plugin area.
   * Fixed: Fix wrong dragging behavior of tabs in the vertical tab bar. Now tabs can be droppend on another tab easily.
   * Fixed: Fix odd padding in the vertical overflowed tab bar with pinned tabs and "Default" skin.
   * Fixed: Hide tab bar for only one tab window correctly.
   * Fixed: Fix dynamic patch for [QuickDrag](https://addons.mozilla.org/firefox/addon/6912).
   * Modified: Don't change indent of tabs for collapsed tab bar.
   * Modified: Don't listen "mouseleave" event anymore (because it increases CPU usage.)
   * Modifeid: Unify the preference item `extensions.treestyletab.animation.enabled` to `browser.tabs.animate`.
 - 0.14.2012111201
   * Fixed: Tabs from other computers are correctly opened as child tabs of the "about:sync" tab, on lately Nightly.
   * Fixed: All animation effects were unexpectedly stopped after the configuration dialog is opened.
 - 0.14.2012111001
   * Improved: Dragged tabs in vertical tab bar are now animated (on Firefox 17 beta and later.)
   * Improved: Update indent of tabs automatically when too deeply nested tabs are collapsed/expanded and the mouse cursor goes away from the operated tab. This behavior can be disabled by the secret preference `extensions.treestyletab.indent.autoShrink.onlyForVisible`.
   * Fixed: Update indent of tabs automatically when tab groups are modified or switched.
   * Improved: Different indent of tabs can be applied for horizontal and vertical tab bar. Secret preferences `extensions.treestyletab.indent.horizontal`, `extensions.treestyletab.indent.vertical`, `extensions.treestyletab.indent.min.horizontal` and `extensions.treestyletab.indent.min.vertical` are available.
   * Improved: The default size of the tab bar (it is used to reset the tab bar when the splitter is double-clicked) is now customizable by secret preferences `extensions.treestyletab.tabbar.width.default`, `extensions.treestyletab.tabbar.height.default` and `extensions.treestyletab.tabbar.shrunkenWidth.default`.
   * Fixed: Drop position markers in vertical tab bar were accidentaly disappeared while dragging.
   * Fixed: Don't duplicate the current tab accidentaly when simple left click on the reload button.
   * Improved: Duplicate tabs as children of the current tab, from items of back/forward button's menu.
   * Fixed: Don't hide closeboxes of other tabs when toolbars are shown/hidden.
   * Fixed: Animation effects of tabs were accidentaly stopped when there were multiple windows.
   * Improved: Refactor internal codes.
 - 0.14.2012081101
   * Fixed: Apply animation effects correctly. In old versions, all animation effects (about tabs and the configuration dialog) were accidentally stopped.
 - 0.14.2012080901
   * Fixed: New tabs are shown correctly even if you activate animation effects. New tabs were sometimes stay hidden because animation was accidently stopped by some errors.
   * Fixed: Tabs are shown with correct height in "Metal" skin on Windows and Linux.
   * Fixed: Collapse a tree correctly even if you focused to a grandchild tab of the collapsing tree.
   * Fixed: Tabs dropped to the bookmarks sidebar are correctly bookmarked.
   * Fixed: Better handling of recursive/broken tree when collecting descendant tabs.
 - 0.14.2012080601
   * Updated for Firefox 16
   * Fixed: `extensions.treestyletab.autoExpand.intelligently` works correctly. If you set the preference to  `false` , not-focused trees are never collapsed by expansion of the newly focused tree.
   * Fixed: Don't forget collapsed state of trees while toolbar customizing.
   * Fixed: Create tree of nested bookmark folders, from dragged tree correctly.
   * Fixed: Open tabs as a tree on the dropped position in the tab bar, from dragged bookmark tree.
   * Fixed: Update tab bar appearance when contents of the browser bottom box is shown or hidden.
   * Fixed: Move the dragged pinned tab to the dropped position correctly, even if the drop target is the first pinned tab.
   * Fixed: Expand collapsed children of newly pinned tab automatically. (Child tabs unexpectedly vanished when a parent tab with collapsed children was pinned.)
   * Fixed: Don't break tree structure when a last child tab is moved to the upper level by drag and drop.
   * Fixed: After session restorations, new tabs related to the current tab could be shown as broken tree because TST's internal caches were lost. Now, session restorations work more stablely.
   * Fixed: "Fast restoration of tree structures on the startup" feature couldn't work correctly on some environments.
   * Fixed: Suppress freezing from infinity loop which is caused by recursive reference (it can be there unexpectedly by some reasons!) of tabs.
   * Fixed: Show bottom border of the toolbox for the vertical tab bar and "Tabs on Bottom" toolbox.
   * Fixed: Show notification about newly opened tabs at out of the viewport correctly, on Linux.
   * Fixed: Update "Metal" skin for Firefox 14 and later.
 - 0.14.2012050301
   * Improved: Move tab to the upper level if it is dropped on the bottom area of its parent tab.
   * Modified: Change the background color of tabs in "Flat" and "Mixed" theme for some platform (e.g. Ambience theme on Ubuntu).
   * Fixed: Handle new tabs from the "new tab" button correctly.
   * Fixed: Respect special behaviors defined in Firefox itself or other addons for middle-click on the new tab button.
   * Fixed: Fix NS_ERROR_XPC_BAD_OP_ON_WN_PROTO error in auto-shrink mode.
   * Fixed: Fix broken appearance of pinned tabs with "Sidebar" theme.
   * Fixed: Fix broken appearance of pinned tabs with "Metal" theme on Mac OS X.
   * Fixed: Layout pinned tabs correctly even if the tab bar is narrower than the size of a pinned tab.
   * Fixed: Move the dragged tab to the correct position when the drop target tab has no child.
   * Fixed: Disable the "Tabs on Top" menu item for the vertical tab bar correctly.
   * Fixed: Store and restore the original state of the "Tabs on Top" feature when TST is uninstalled.
   * Fixed: Don't reset "Tabs on Top" state on the startup. (It was wrongly enabled on every startup.)
   * Fixed: Enlarge max width of the status panel. (See [bug 632634](https://bugzilla.mozilla.org/show_bug.cgi?id=632634).)
   * Fixed: Don't show TST's "full tooltip" if TST's tooltip is disabled by user preference.
   * Fixed: Don't collapse tabs if collapsing/expanding of tree is disabled by user preference.
   * Fixed: Reset the appearance of tree twisties when the mouse pointer go away from the tab bar.
   * Fixed: Don't show tree twisties on the favicon of existing tabs, in a horizontal tab bar.
   * Fixed: Show the floating menu bar (and title bar) with [Hide Caption Titlebar Plus](https://addons.mozilla.org/firefox/addon/hide-caption-titlebar-plus-sma/) correctly.
 - 0.14.2012021101
   * Fixed: Better appearance around twisty in tabs on a horizontal tab bar. (regression)
   * Fixed: Preferences migration on the startup failed in some cases.
   * Russian locale is updated by Infocatcher.
 - 0.14.2012021001
   * Improved: A collapsed tree is expanded automatically if you press the Ctrl key for a while on it, even if the checkbox "When a tab gets focus, expand its tree and collapse others automatically" is unchecked. You can disable this behavior by the secret preference `extensions.treestyletab.autoExpandSubtreeOnSelect.whileFocusMovingByShortcut`.
   * Fixed: Tree twisties couldn't be hidden by user preference. (regression)
   * Fixed: With Tab Mix Plus, failed to save session data on exit. (regression)
   * Fixed: Icons of collapsed tabs in the horizontal tree were not hidden. (regression)
   * Fixed: User preference of "When a tab gets focus, expand its tree and collapse others automatically" was wrongly ignored when a collapsed tab in a collapsed tree is focused directly.
   * Fixed: A link dropped onto the last parent tab was wrongly opened as the first child tab even if it should be opened as the last child by the user preference.
 - 0.14.2012020901
   * Updated for Nightly 13.0a1.
   * Improved: Better compatibility with other tab-related addons. Now this addon doesn't apply custom binding to &lt;tab/&gt;s.
   * Fixed: On lately Nightly, appearances and behaviors of the tab bar were totally broken after the last tree was dragged and dropped to another window.
   * Fixed: Trees dropped on outside of existing Firefox windows were unexpectedly duplicated. Now they are correctly moved to new windows.
   * Fixed: When auto-showing/hiding (not shrinking) of the tab bar was activated, it was wrongly shown even if the mouse pointer was not near the window edge.
   * Fixed: Auto-scrolling of the tab bar didn't work if the first tab was hidden.
   * Fixed: "Tabs on Top" was wrongly enabled for "top" and "fixed" tab bar, when a popup window was opened.
   * Fixed: Sometimes the height of the vertical tab bar was not updated (ex. Firebug's panel.)
   * Fixed: "Bookmark this tree" didn't work correctly on Firefox 9 and later.
   * Fixed: "Restore closed tree" confirmation didn't work with localized versions: da-DK, de-DE, es-ES, fr-FR, it-IT, pl, ru-RU, sv-SE, zh-CN and zh-TW.
   * Fixed: When both Tab Mix Plus and any third-party's theme were installed, collapsed tabs in the horizontal tab bar couldn't be collapsed.
   * Russian locale is updated by Infocatcher.
 - 0.14.2012012901
   * Improved: Manually expanded trees were not collapsed automatically by focus changes (like Windows Explorer.) 
   * Improved: Now tab bar isn't hidden (shrunken) by keyboard input if the tab bar is expanded by mouse actions.
   * Improved: When a tab which was a member of closed tree is restored, TST asks you to restore the whole tree by the notification popup (a.k.a. "doorhangar").
   * Improved: Auto exmansion of shrunken/hidden tab bar can be suppressed by pressing Shift key.
   * Improved: Group tabs are now saved as bookmark folders.
   * Improved: When new tab is opened at the position outside of visible area of the vertical tab bar, it is notified with an animation effect.
   * Fixed: The "overflow" state of the vertical tab bar was broken when the bar was overflowed horizontally.
   * Fixed: Tree structures were broken when tab groups (Panorama) were switched by Ctrl-Shift-"`" and Ctrl-Shift-"~".
   * Fixed: Fast restoration of tree structures on session restoration didn't work for secondary (and later) window.
   * Fixed: Some odd behaviors around auto expansion of shrunken tab bar disappeared.
   * Fixed: When the current tab includes &lt;embed&gt;, drag and drop feature totally broken after you tried to drag the tab bar itself.
   * Fixed: Pinned but not faviconized tabs were not highlighted anymore.
   * Fixed: F2 key didn't work on group tabs. (regression)
   * Fixed: Failed to store edited title of group tabs. (regression)
   * Fixed: With Tab Mix Plus, failed to restore secondary or later pinned tabs if there is no normal tab.
   * Fixed: When the browser is too slow, manual scrollings on the tab bar could be canceled by smooth scroll animations of TST itself.
   * Fixed: Unexpected jumping on the tab bar after new child tabs are opened is suppressed.
   * Fixed: TST could be broken by API calls on window destruction.
   * Fixed: When the system was too slow on TabOpen event (by Informational Tab or some addons), the tab bar failed to be scrolled to the newly opened tab.
   * Fixed: Tree of tabs in group tabs had too narrow height.
   * Modified: The role of the counter in tabs is now switched for vertical and horizontal tab bar automatically. In the horizontal tab bar, it reports the number of all tabs in the tree (including the tab itself). In the vertical tab bar, it reports the number of collapsed children in the tree (excluding the tab itself). Secret preferences `extensions.treestyletab.counter.role.horizontal` and `extensions.treestyletab.counter.role.vertical` are available to control this behavior. [See discussions in #197.](https://github.com/piroor/treestyletab/issues/197)
   * Updated for Nightly 12.0a1.
   * Drop support for Firefox 3.6.
 - 0.13.2011121501
   * Fixed: "Fast restore" didn't work if Tab Mix Plus is installed without its custom session management.
   * Fixed: Tabs moved into existing tree didn't become member tabs of the tree. (Regression on 0.13.2011121401. If you use Tab Mix Plus or other addons to control new tab position, tree could be broken.)
 - 0.13.2011121401
   * Improved: "Fast restore" has landed. Last tree structure of tabs is restored on the startup quickly. If you see any trouble from this feature, disable it by following processes: go to "about:config" and set `extensions.treestyletab.restoreTree.level` to `0`.
   * Improved: "about:treestyletab-group" tabs (dummy tabs for grouping) now contains list of member tabs as links. You can click it to select the tab, and you can close tabs by middle-click on links.
   * Improved: When the current tab has focus, arrow keys should work like in the folder pane on Windows Explorer. Right arrow expands a collapsed tree or focuses to the first child tab. Left arrow focuses to the parent tab or collapses the tree. (*Note: if you want to focus to the tab by mouse click, you have to add a CSS rule  `.tabbrowser-tab { -moz-user-focus: normal !important; }`  to your userChrome.css.)
   * Improved: Now, "auto hide tab bar" feature correctly hides the tab bar even if plugins (ex. PDF, Flash, and so on) cover the content area. (On old versions, the tab bar was kept shown unexpectedly on such cases.) This hack is based on an invisible popup covering the content area, so, if you see any trouble from this hack, disable it by following processes: go to "about:config" and set `extensions.treestyletab.tabbar.autoHide.contentAreaScreen.enabled` to `false`.
   * Improved: "Undo Close Tree" confirmation UI is now shown immediately when a tab member of closed tree is restored by "Undo Close Tab".
   * Improved: Now you can close tabs by middle click on the rich tooltip on tree.
   * Fixed: The width of the tab bar was wrongly shrunken to 105px when you started Firefox with fullscreen or maximized state.
   * Fixed: Items in "List all tabs" were not indented on Nightly 11.0a1.
   * Fixed: Trees in background groups (made by Panorama) were unexpectedly collapsed by trees in the current group.
   * Fixed: "Undo Close Tree" feature didn't work. Now you can correctly get closed tabs back.
   * Fixed: Rich tooltip on tree was always shown on the primary screen unexpectedly. Now it works with multiple screens correctly.
   * Fixed: When the shrunken tab bar was too narrow, we couldn't expand it automatically by mouse move.
   * Fixed: Linux specific style rules were not loaded unexpectedly.
   * Fixed: On Linux + GNOME3, "narrow scroll bar" was not narrow.
   * Modified: The API  `partTab()`  is renamed to  `detachTab()` . For backward compatibility, the old name is still available.
 - 0.12.2011120101
   * Improved: While you are browsing tabs by Ctrl-Tab/Ctrl-Shift-Tab, now collapsed tree is automatically expanded, if you stay there with pressed Ctrl key. (You can change the delay via a secret preference `extensions.treestyletab.autoCollapseExpandSubtreeOnSelect.whileFocusMovingByShortcut.delay`.)
   * Improved: Title of "dummy" tabs can be changed by F2 key.
   * Improved: Tooltip on a tree now reports only top 10 tabs at first, and it is expanded to scrollable tooltip automatically after a delay. (You can change the delay via a secret preference `extensions.treestyletab.tooltip.fullTooltipDelay`.)
   * Improved: Members of the tree is shown in the tooltip on the closebox in tabs.
   * Improved: Calculation about size of pinned tabs is simplified. A new boolean preference `extensions.treestyletab.pinnedTab.faviconized` is available to change pinned tabs in a vertical tab bar from "faviconized" to "regular tab".
   * Fixed: Works on Nightly 11 at 2011-11-30(PST). Now the animation management module never uses `MozBeforePaint` event.
   * Fixed: Dropped tabs were broken if they are dropped on "indent" areas.
   * Fixed: Shrunken vertical tab bar couldn't be resized by drag and drop because the tab bar was unexpectedly expanded anyway.
   * Modified: Tooltip on tree always show tree. If you like the old behavior (tooltip with tree only for collapsed tree), you can set a secret preference `extensions.treestyletab.tooltip.mode` to `1`. (`0` means "never", `2` means "always").
   * Modified: The counter in a parent tab now reports the number of all tabs in the tree including itself.
 - 0.12.2011110101
   * Fixed: "Open in tabs" feature for bookmark folder didn't work. (regression on 0.12.2011102901)
 - 0.12.2011103101
   * Fixed: Pinned tabs appeared on wrong position for rightside tab bar. (regression on 0.12.2011102901)
   * Fixed: Tab's throbbers in the vertical tab bar were shown without vertical tab bar specific appearance unexpectedly.
 - 0.12.2011102901
   * Improved: Rest members in a tree of tabs are moved to another group if the parent tab is moved to the group.
   * Fixed: When a parent tab is pinned, rest members of the tree stay there correctly.
   * Fixed: Background color of the tab bar should be light gray for "Vertigo" and "Sidebar" style with auto-hide.
   * Fixed: Pinned tabs were mispositioned on Nightly.
   * Fixed: New tabs opened by Greasemonkey scripts are correctly become children of the tab.
   * Fixed: Tabs opened from bookmark folders in secondary (or others) window, their tree structure weren't restored if Tab Utilities is installed.
   * Fixed: When `TreeStyleTabService.treeViewEnabled` was set to false twice, twisties in tabs were lost unexpectedly.
   * Fixed: Hacks for [Colorful Tabs](https://addons.mozilla.org/firefox/addon/1368) didn't work. Now all tabs in a tree are shown with same background color.
   * Fixed: New tabs from "new blank tab" button on the tab bar didn't become first child of the current tab (by the user preference) automatically when it is opened. Now it works.
   * zh-TW locale is updated by bootleq.
 - 0.12.2011082901
   * Note: This version (and older versions) is incompatible to Firefox 8 or later due to the [bug 455694](https://bugzilla.mozilla.org/show_bug.cgi?id=455694) and [674925](https://bugzilla.mozilla.org/show_bug.cgi?id=674925).
   * Improved: A dummy tab for grouping tabs is automatically closed when it has no sibling tab.
   * Improved: The size of pinned tabs can be customized by secret prefs `extensions.treestyletab.pinnedTab.width` and `extensions.treestyletab.pinnedTab.height`. If you set the width to `-1`, then pinned tabs will be expanded to the width of the vertical tab bar.
   * Improved: Needless spaces around favicons in horizontal tabs disappeared.
   * Fixed: The parent tab was unexpectedly focused when a child tab was closed even if still there were any other child.
   * Fixed: Browser windows are not resized automatically if it is maximized.
   * Fixed: New tabs opened by "Search *** by ***" context menu command didn't become children of the current tab on Firefox 4 and later.
   * Fixed: The tab bar was wrongly shrunken/hidden/expanded while something is dragged.
   * Fixed: The tab bar unexpectedly lost its scroll position when the bar was shrunken/hidden/expanded.
   * Modified: "Replace current tab" radio item for bookmark groups is never shown on lately Firefox due to the [bug 440093](https://bugzilla.mozilla.org/show_bug.cgi?id=440093).
   * Improved: Now compatible to [Snap Links Plus 2.1](http://snaplinks.mozdev.org/).
   * Improved: Tabs opened by [Duplicate This Tab](https://addons.mozilla.org/firefox/addon/duplicate-this-tab/) become child tabs of the current tab.
   * Improved: New tabs opened by [InstaClick](https://addons.mozilla.org/firefox/addon/instaclick/) should become child tabs of the current tab.
   * Fixed: Visibility of menuitems and separators are now not controlled by self, if they are removed by Menu Editor addon.
   * Fixed: When tabs are highlighted by Tab Utilities, favicons were wrongly hidden.
   * Fixed: New tabs from  `GM_openInTab()`  in Greasemonkey scripts didn't become children of the current tab.
 - 0.12.2011061701
   * Improved: While dragging of tabs or links, auto-hidden tab bar is expanded automatically.
   * Improved: New API for other addons:  `gBrowser.treeStyleTab.moveTabs()` ,  `gBrowser.treeStyleTab.importTabs()` , and  `gBrowser.treeStyleTab.duplicateTabs()`  to process multiple tabs with their tree structure.
   * Fixed: Auto-hide of the tab bar was broken.
   * Fixed: Didn't work on Nightly 7.0a1 due to removed interface "nsIDOM3Node".
   * Fixed: Animation effects were suddenly stopped by window close or other reasons.
   * Fixed: With [ColorfulTabs](https://addons.mozilla.org/firefox/addon/colorfultabs/), vertical tab bar was wrongly scrolled.
 - 0.12.2011060202
   * Fixed: With Multiple Tab Handler, selected tabs couldn't be bookmarked by drag and drop.
   * Fixed: Some compatibility hacks for other addons (ex. Tab Mix Plus) didn't work.
 - 0.12.2011060201
   * Drop support for Firefox 3.5.
   * Improved: Optimization for performance issue about switching of tab groups (Panorama).
   * Improved: Optimization for startup time. (CSS refactorings, JavaScript code modules for shared codes, etc.)
   * Improved: Middle click on the "new tab" button and the "go" button should open the new tab as the child of the current tab. (They can be customized.)
   * Improved: With [Locationbarｲ](https://addons.mozilla.org/ja/firefox/addon/locationbar%C2%B2/), new tabs from path segments are now opened as child tabs of the current tab.
   * Improved: New APIs for addons are available :  `TreeStyleTabService.readyToOpenChildTabNow()` ,  `TreeStyleTabService.readyToOpenNextSiblingTabNow()` , and  `TreeStyleTabService.readyToOpenNewTabGroupNow()` . They are useful for reservation of new child tab, if the new tab is possibly canceled by some reason. Reservations made by these new API are automatically canceled with delay, so you don't have to call  `TreeStyleTabService.stopToOpenChildTab()`  manually.
   * Fixed: Contents of textbox in toolbar items inserted into vertical tab bar were unexpectedly hidden.
   * Fixed: Vertical tab bar in popup windows should be hidden by `chromehidden` attribute.
   * Fixed: Drop position indicator in vertical tab bar was missing wrongly for the last tab, if there was any collapsed tab.
   * Fixed: When a root tab with collapsed children was moved by drag and drop, its children were unexpectedly expanded.
   * Fixed: The feature "hide tab bar when there is only one tab" (one of Firefox's options) didn't work correctly on Firefox 4.
   * Fixed: Horizontal tab bar was wrongly shown on the top alwasy.
   * Fixed: Clicking on the grippy in the splitter of the vertical tab bar didn't expand the collapsed tab bar.
   * Fixed: On-screen tabs on vertical tab bar were not highlighted correctly in the "list all tabs" popup. (It is a new feature introduced by the [bug 626903](https://bugzilla.mozilla.org/show_bug.cgi?id=626903).)
   * Fixed: An internal preference `extensions.treestyletab.tabbar.scrollToNewTab.mode` didn't work for new tabs opened in the background.
   * Fixed: With [All-in-One Sidebar](https://addons.mozilla.org/firefox/addon/1027) the tab bar was wrongly left on the content area after the sidebar was hidden automatically by AiOS.
   * Fixed: On Nightly, background color of the vertical tab bar was unexpectedly fixed to "white" by [these patches](http://hg.mozilla.org/mozilla-central/rev/e90bdd97d168) introduced by the [bug 558585](https://bugzilla.mozilla.org/show_bug.cgi?id=558585).
   * da-DK locale is updated by Regmos.
 - 0.11.2011050602
   * Fixed: With Personas, vertical tab bar didn't work correctly.
   * Fixed: Pinned tabs in the rightside tab bar were unexpectedly animated.
   * Fixed: Pinned tabs wrongly disappeared when "auto hide" (not "auto shrink") is enabled.
   * Fixed: Shrunken rightside tab bar should be resizable.
   * Fixed: On Mac OS X, clicking on the grippy in the splitter for vertical tab bar didn't expand collapsed tab bar.
   * Other expanded trees were unexpectedly collapsed when the current tab was closed with collapsed children.
 - 0.11.2011050601
   * Improved: New blank tab can be opened as the next sibling of the current tab.
   * Improved: Duplicated tab by middle click of the "Reload" button can be opened as a child, a sibling, or the next sibling of the source tab.
   * Improved: New API for other addons:  `TreeStyleTabService.readyToOpenNextSiblingTab(aSourceTab)`  is available.
   * Improved: "Tabs on Top" state will be restored after uninstallation. (But if you already installed TST, the state won't be restored because TST cannot know what is the original state before TST is installed anymore.)
   * Modified: Only "selected" tabs are dragged if there is any selection (by Multiple Tab Handler, Tab Utilities, etc.)
   * Fixed: Secret prefs of Firefox itself modified by Tree Style Tab will be restored after uninstallation correctly.
   * Fixed: The rightside tab bar was wrongly out of the window, if "auto collapse" (not "auto shrink") is enabled.
   * Fixed: Pinned tabs were wrongly positioned in "auto shrink" mode.
   * Fixed: Confirmation with info bar didn't work correctly.
   * Fixed: Pinned tabs should not be closed by the command "close other tabs except this tree".
   * Fixed: The splitter for the tab bar wrongly handled dragging with right or middle mouse button.
   * Fixed: When a parent tab is closed, child tabs were wrongly controlled. The pref `extensions.treestyletab.closeRootBehavior` should work only if `extensions.treestyletab.closeParentBehavior` is `0`. (regression)
   * Fixed: The status popup was shown in wrong position if there is any sidebar or vertical toolbar.
   * Fixed: Broken tree made by middle click on "back" and "forward" button is fixed.
   * Fixed: With [Hide Caption Titlebar Plus](https://addons.mozilla.org/firefox/addon/hide-caption-titlebar-plus-sma/), vertical tab bar didn't work correctly.
   * Fixed: With Tab Mix Plus, tabs cannot be pinned correctly.
 - 0.11.2011040804
   * Fixed: Pinned tabs in the right tab bar were wrongly positioned. (regression on 0.11.2011040802)
 - 0.11.2011040803
   * Modified: Only selected tabs (which have `multiselected` attribute) are moved by drag and drop, even if selected tabs have any not-selected child.
 - 0.11.2011040802
   * Fixed: Unpinned tabs were shown with wrong margin in the left tab bar. (regression on 0.11.2011040801)
   * Fixed: When a tab which have both parent and children becomes pinned, tree structure was broken unexpectedly.
   * Modified: When the dragged tab is selected by `multiselected` attribute, drag and drop of a parent tab to a bookmark tree is handled by Firefox or other addons, not by Tree Style Tab itself.
 - 0.11.2011040801
   * Fixed: Pinned tabs were mis-positioned in the left tab bar. (regression on 0.11.2011040701)
 - 0.11.2011040701
   * Improved: The scrollbar in the leftside tab bar is shown leftside on Firefox 4. This can be disabled by `extensions.treestyletab.tabbar.invertScrollbar`.
   * Improved: The scrollbar in the vertical tab bar is shown with narrow width.
   * Improved: The minimum indent of tabs can be customized by a secret pref `extensions.treestyletab.indent.min`. Default value is `3`.
   * Improved: Dynamic changing of indent can be disabled by a secret pref `extensions.treestyletab.indent.autoShrink`.
   * Improved: Dynamic repositioning of status panels on Firefox 4 becomes better. You can disable this behvior by a secret pref `extensions.treestyletab.repositionStatusPanel`.
   * Improved: Dirty hacks for other addons can be disabled by secret prefs. See `extensions.treestyletab.compatibility.*` items in the about:config.
   * Modified: When you change some tab bar prefs (size, position and fixed) via configuration dialog or about:config, then new setting is applied to all existing windows.
   * Fixed: Dragging of the tab bar itself from a browser window to another window broke the secondary window.
   * Fixed: Unexpected too narrow tab bar is now automatically expanded.
   * Fixed: On Firefox 4 with some theme, the content area was covered by unclickable rect if auto-hide is active.
   * Fixed: On Firefox 4 on Windows Vista/7 with Classic theme (Aero Glass disabled), the height of appearance of the vertical tab bar was broken.
   * Fixed: On Firefox 4, smooth scrolling to expanding tabs were broken.
   * Fixed: On some cases, tree were not expanded automatically even if a collapsed child tab was focused.
   * Fixed: On Firefox 4, extra toolbar items inserted to the tab bar couldn't accept drag drop of tabs.
   * Fixed: On Firefox 4, the fixed closebox in the vertical tab bar itself was wrognly hidden.
   * Fixed: The drop indicator was unexpectedly shown on the vertical tab bar.
   * Fixed: On Firefox 4, works with [Focus Last Selected Tab](http://www.gozer.org/mozilla/extens
ions/) correctly.
   * Fixed: On Firefox 4, works with [Optimoz Tweaks](http://optimoz.mozdev.org/tweaks/).
   * Fixed: Progress bar in tabs inserted by Tab Mix Plus were wrongly positioned.
   * Fixed: New tabs from links opened by Tab Mix Plus were not become children of the current tab.
   * da-DK locale is available, translated by Regmos. Thanks a lot!
 - 0.11.2011032401
   * Fixed: On Firefox 4, toolbar buttons in the tab bar were unexpectedly hidden.
   * Fixed: On Firefox 4, switching of tab groups broke tree of tabs.
   * Fixed: Works with [Locationbar2](https://addons.mozilla.org/firefox/addon/locationbar%C2%B2/) correctly.
 - 0.11.2011031901
   * Fixed: Flexible toolbar items (like search bar) were wrongly shrunken and hidden if there were too many tabs.
   * Fixed: Clicking on an extra toolbar item in the tab bar wrongly selected overflow-ed tabs behind the toolbar item.
   * Fixed: In secondary browser window, bookmarks couldn't be opened after the primary browser window was closed.
   * Fixed: Toolbar customization unexpectedly moved toolbar items before tabs, to the place after tabs.
   * Fixed: Extra toolbar items in the tab bar can be removed by dragging correctly.
   * Fixed: Clicks on extra toolbar items were wrongly ignored.
   * Fixed: Tree Style Tab freezed Firefox itself when you close a last tree of tabs in the tab bar.
   * Fixed: Pinned tabs never accept dropping of tabs.
   * Fixed: Pinned tabs were sometimes wrongly positioned.
   * Fixed: Tree view was unexpectedly disabled by [Personal Titlebar](https://addons.mozilla.org/ja/firefox/addon/personal-titlebar/).
   * Fixed: Broken appearance of pinned tabs with Tab Mix Plus gone.
   * Fixed: Misplaced favicons in pinned tabs with Tab Mix Plus gone.
   * Improved: A new secret preference to control collapsed/expanded state of restored tabs, `extensions.treestyletab.collapseExpandSubtree.sessionRestore`. -1 restores the last state, 0 collapses all of restored trees, 1 expands all of them.
   * German locale was updated by Andy Pillip.
 - 0.11.2011021901
   * Fixed: TST wrongly handled drag and drop actions on the tab bar even if it is fired in the toolbar customization.
   * Fixed: Pinned tabs are shown with highlighted background correctly when their titles are changed.
   * Fixed: Better compatibility with [TotalToolbar](http://totaltoolbar.mozdev.org/).
 - 0.11.2011021601
   * Improved: Buttons in the information bar to confirm how restore other closed tabs in the tree (it is shown when you do "undo close tab" for a tab which was in a tree) now have their suitable accesskey.
   * Improved: Focusring is shown in tabs if tabs are focusable by userChrome.css.
   * Improved: On Firefox 3.6 or olders, the background of the transparent tab bar is no longer drawn if the secret pref `extensions.treestyletab.tabbar.transparent.partialTransparency` has a value equals to or larger than `1`.
   * Improved: An alternative drop-marker for drag and drop onto the vertical tab bar is available, for the "Default" skin.
   * Fixed: On Minefield, closing of the current tab didn't back the focus to the owner tab.
   * Fixed: Tearing off of multiple tabs was failed unexpectedly when [Multiple Tab Handler](http://piro.sakura.ne.jp/xul/_multipletab.html.en) is installed.
   * Fixed: Needless blank window was wrongly opened when a tab was teared off from the window by drag-and-drop.
   * Fixed: On Minefield, dragging on the grippy in the splitter for the tab bar failed to resize the tab bar.
   * Fixed: Restored tab from "Undo Close Tab" was unexpectedly opened in a collapsed tree, when [BarTab](https://addons.mozilla.org/firefox/addon/bartab/) is installed.
   * Fixed: On Minefield, the appearance of the tab bar was unexpectedly broken if [RequestPolicy](https://addons.mozilla.org/firefox/addon/requestpolicy/) is installed.
   * zh-CN locale is updated by hzhbest. Thanks!
   * es-ES locale is updated by Tito Bouzout. Thanks!
   * sv-SE (Swedish) locale is available, translated by Mikael Hiort af Orn艢s. Thanks!
 - 0.11.2011020402
   * Fixed: An error in the initialization process disappeared.
 - 0.11.2011020401
   * Modified: The status panel on Minefield is shown in the another side by default, for vertical tab bar.
   * Fixed: The API `TreeStyleTabService.position` didn't work.
 - 0.11.2011020301
   * Improved: Now you can open a new blank tab in existing tree.
   * Improved: Tabs restored from about:sessionrestore become children of the tab.
   * Improved: Works with [DragNDrop Toolbars](https://addons.mozilla.org/firefox/addon/dragndrop-toolbars/).
   * Fixed: [The status panel](https://bugzilla.mozilla.org/show_bug.cgi?id=628654) is repositioned for bottom tab bar.
   * Fixed: Tabs in a moved tree were expanded wrongly, if the tree was collapsed.
   * Fixed: Tabs can't be dragged if there is Tab Mix Plus.
   * Modified: The transparency of the tab bar (for auto-hide mode) is fixed. It is no longer customizable.
   * A secret preference `extensions.treestyletab.autoAttachNewTabsAsChildren` is renamed to `extensions.treestyletab.autoAttach`.
 - 0.11.2011012302
   * Fixed: pl locale was broken.
 - 0.11.2011012301
   * Improved: The tab bar can be moved to another place with [Peronal Titlebar](https://addons.mozilla.org/irefox/addon/personal-titlebar/) (or otehr addons provide customizability of the tab bar). If the tab bar is moved to another toolbar, then whole the toolbar becomes "tab bar" for Tree Style Tab.
   * Improved: In bookmark group tabs (about:treestyletab-group), the existing text in the text field is automatically selected when you click the title.
   * Modified:  `TreeStyleTabService.currentTabbarPosition`  was renamed to  `TreeStyleTabService.position` . For backward compatibility, the old name is still available.
   * Fixed: Tooltip on tabs were not updated after it was shown on a twisty of a tab.
   * Fixed: Icons of tabs were unexpectedly stretched if Tab Mix Plus is installed.
   * Fixed: The drop position indicator for horizontal tab bar was unexpectedly shown even if the tab bar was vertical.
   * Fixed: When  `TreeStyleTabService.treeViewEnabled`  becomes `false`, then stacked tabs in horizontal tab bar are correctly unstacked.
 - 0.11.2011011301
   * Fixed: After rearranging of tabs in the Panorama view, the order of actual tabs were not synchronized to the order of thumbnails in the Panorama view.
   * Fixed: On Minefield, the tab bar became too wide/too narrow when you toggled the "auto hide" feature of the tab bar.
   * Fixed: Pinned tabs were shown in wrong positions.
   * Fixed: Styles of pinned tabs are updated.
   * Fixed: Pinned tabs were shown in wrong positions when a session was restored.
   * Fixed: When the "auto hide" feature of the tab bar is activated, pinned tabs are shown in stable positions.
   * Fixed: Appearance of "Sidebar" theme is updated for Minefield. There was needless border on the top of the tab bar.
 - 0.11.2011011102
   * Modified: API changing. You can get values via  `getData()`  from events fired with old names (without "nsDOM" prefix).
 - 0.11.2011011101
   * Improved: The auto hide feature of the tab bar can be customizable for both modes: normal window mode and full screen mode.
   * Improved: When the auto hide feature of the tab bar is disabled, the place holder for auto-showing by mousemove on window edges are hidden if Tree Style Tab don't handle mousemove events by the user preference.
   * Improved: New tabs from "Search XXX for SELECTED TERM" in the context menu become children of the current tab.
   * Improved: You can decide how treat drag of tree (a parent tab) to a bookmarks tree. (You can create bookmarks for all of tabs in the tree, or one bookmark for the just dragged tab.)
   * Fixed: On Minefield, the auto-hidden tab bar couldn't be shown by pressing of Ctrl key and Ctrl-Tab shortcuts.
   * Fixed: The tab bar was wrongly expanded automatically by mousemove on window edges even if Tree Style Tab shouldn't handle mousemove events by the user preference.
   * Fixed: On Minefield, the tab bar was sometimes shown with too narrow width on the startup.
   * Fixed: On Minefield, the tab bar was broken when you resized the window while the tab bar was expanded.
   * Fixed: On Minefield, the tab bar was shown with wrong position on the startup.
   * Fixed: On Minefield, appearance of tabs were broken on Mac OS X (and so on).
   * Fixed: On Minefield, extra toolbar buttons in the tab bar were wrongly hidden if a Persona (lightweight theme) was applied.
   * Fixed: On Minefield, previewing of Personas (lightweight themes) broke the appearance of the tab bar.
   * Fixed: On Minefieod, the expanded tab bar couldn't be resized by drag-and-drop on Linux.
   * Fixed: On Minefield, there was useless border on the tab bar on Linux.
   * Fixed: New tabs from the web search bar didn't become children of the current tab if `extensions.treestyletab.autoAttachSearchResultAsChildren` was set to `2`.
   * Fixed: Clicking on twisties in tabs were ignored on Mac OS X.
   * Fixed: With Tab Mix Plus, trees of tabs were not draggable.
   * Modified: API changing. API based on DOM Events are now sent as DataContainerEvent as new event types with "nsDOM" prefix, due to security restrictions on Minefield. (You can still use old API based on property access, but it doesn't work on Firefox 4 (and later) in some cases. Instead, you should use  `aEvent.getData(property name)`  to get the value from the event object.)
 - 0.11.2010120903
   * Fixed: On some webpages, TST blocked to start search from the searchbar.
 - 0.11.2010120902
   * Fixed: Tab overflow and other operations were wrongly blocked by TST's internal error.
 - 0.11.2010120901
   * Improved: A new context menu item for tabs: "Close Other Tabs except this Tree".
   * Improved: Search result tab from the web search bar become child of the current tab, when you search a term selected in the current tab. (This behavior can be customized by a new secret preference `extensions.treestyletab.autoAttachSearchResultAsChildren`. 1 = default, 2 = always open result tabs as children, 0 = disable this behavior.)
   * Improved: New tabs opened by [DomainTab](https://addons.mozilla.org/firefox/addon/13906/) become children of the current tab.
   * Fixed: The configuration dialog was broken.
 - 0.11.2010120802
   * Fixed: Initializing processes of Firefox itself or other addons were unexpectedly blocked.
 - 0.11.2010120801
   * Improved: New child tabs opened in a loop via the API should be ordered by "opened order", even if you set new child is inserted at the first position of existing children.
   * Fixed: On Minefield, "Metal" theme was broken.
   * Fixed: On Minefield, resizer for the vertical tab bar was unavailable if "auto hide" is activated.
   * Fixed: On Minefield, opening/closing of sidebar always reposition the tab bar.
   * Fixed: On Minefield, tooltips on tabs were not updated correctly.
   * Modified: Some codes are refactored.
 - 0.11.2010120301
   * Fixed: Dragging from non-tab elements were not handled.
   * Fixed: In the print preview mode, the auto hide of the tab bar should be disabled temporally.
   * Fixed: When you exit from the print preview mode, the tab bar possibly stayed hidden wrongly if All-in-One Sidebar or other addons there.
   * Fixed: Incorrect width of the tab bar disappeared for multiple windows.
   * Fixed: `TreeStyleTabFocusNextTab` event didn't fired and controlling of tab focus didn't work.
 - 0.11.2010120202
   * Improved: When a tree is dropped into a bookmarks tree, all tabs in the tree are bookmarked.
 - 0.11.2010120201
   * Modified: On Firefox 3.6 or olders on Windows, the cursor while multiple tabs are dragged is shown with default drag-and-drop style. (due to a bug of Firefox itself: Firefox cannot show a drag feedback image for dragging of multiple items via HTML5 drag and drop events.)
   * Fixed: Drag and drop operations of the tab bar was broken. (regression on 0.11.2010120101)
 - 0.11.2010120101
   * Drop support for Firefox 3.0.
   * Improved: Now Tree Style Tab uses HTML5 drag and drop events for dragging of multiple tabs. Dragging of tabs by Tab Utilities and other addons can be handled correctly.
   * Improved: Maximum level of trees can be limited. (default = 999)
   * Improved: Groups of tabs in the vertical tab bar are shown with separator margins if tree indentation is disabled.
   * Improved: New APIs:  `getAncestorTabs()`  and `TreeStyleTabFocusNextTab` event. You can cancel focus handling of Tree Style Tab when the current tab is closed, by canceling of `TreeStyleTabFocusNextTab` events.
   * Fixed: On Minefield, expanding tabs unexpectedly have no transparency.
   * Fixed: Always apply animation effects for collapsing/expanding tabs, if it is allowed.
 - 0.11.2010112601
   * Modified: Features about links are removed and re-implemented as a new addon [Open Link in New Tab](http://piro.sakura.ne.jp/xul//xul/_openlinkintab.html.en).
   * Modified: Features about the location bar are removed and re-implemented as a new addon [New Tab from Location Bar](http://piro.sakura.ne.jp/xul//xul/_newtabfromlocationbar.html).
   * Improved: More visual drop-marker for tabs in the horizontal tab bar.
   * Improved: On Minefield, tree of tabs in the horizontal tab bar can be stacked. You can disable this feature by a secret preference extensions.treestyletab.stackCollapsedTabs.
   * Fixed: On Minefield, tabs in the horizontal tab bar were unexpectedly expanded.
   * Fixed: On Minefield, tab drop indicator for the horizontal tab bar were not cleared.
   * Fixed: Indentation preference was wrongly ignored.
   * Fixed: On Linux and Mac OS X, selected theme didn't saved.
 - 0.10.2010111301
   * Fixed: On Minefield, bookmarks are opened correctly.
   * Fixed: On Minefield, tabs from links become children of the current tab correctly.
   * Modified: about: uris (about:config, about:plugins, etc.) are recognized as different domains, to open new tabs from the location bar.
   * Modified: By default, Alt-Enter in the location bar always open new tab. (If you want Alt key inverts the default behavior "new tab" vs "current tab", set `extensions.treestyletab.urlbar.invertDefaultBehavior` to `true`.)
 - 0.10.2010102501
   * Updated for [Bug 586234](https://bugzilla.mozilla.org/show_bug.cgi?id=586234): Tabs opened from links become children of the current tab correctly.
   * Updated for [Bug 568691](https://bugzilla.mozilla.org/show_bug.cgi?id=568691): Platform-specific default preferences are loaded correctly.
   * Fixed: Tree structure was possibly broken on the startup. (regression on 0.10.2010102401)
   * Fixed: On Minefield, icons in the configuration dialog are shown correctly.
 - 0.10.2010102401
   * Updated for [Bug 448546](https://bugzilla.mozilla.org/show_bug.cgi?id=448546): Tabs opened from toolbar buttons correctly become children of the current tab.
   * Updated for [Bug 568691](https://bugzilla.mozilla.org/show_bug.cgi?id=568691): Platform-specific codes are loaded correctly.
   * Updated for [Bug 586068](https://bugzilla.mozilla.org/show_bug.cgi?id=586068): Last session is correctly restored.
   * Updated for [Bug 602964](https://bugzilla.mozilla.org/show_bug.cgi?id=602964): Following-up for changes of tab structure.
   * Fixed: Tree of tabs correctly work even if there are some invisible tabs hidden by Tab Candy. (Now hidden tabs are automatically moved after visible tabs internally.)
   * Fixed: Auto-hide of the tab bar is correctly disabled while you open popup menus.
   * Fixed: Duplicated new tabs opened by double-click on the tab bar disappeared when some tab-related addons are installed.
 - 0.10.2010091901
   * Fixed: Tabs are wrongly transparent on Firefox 3.6 and old versions. (regression on 0.10.2010091801)
   * Fixed: "Reload Childen" wrongly reloads the parent tab.
   * Fixed: New tabs opened from links by [Tab Utilities](https://addons.mozilla.org/firefox/addon/59961/) becomes children of the current tab correctly.
   * Improved: You can make new tabs children of the current tab by secret preferences, when they are automatically opened from external or internal links.
     * extensions.treestyletab.openOuterLinkInNewTab.asChild makes tabs children if they are opened from external links.
     * extensions.treestyletab.openAnyLinkInNewTab.asChild makes tabs children if they are opened from internal links (links to the page in the same domain).
   * Improved: Liberated tabs (by closing of the parent tab) are put on their suitable place, not the last of the tab bar. If you wish to get back the previous behavior, change the secret preference extensions.treestyletab.closeParentBehavior.moveDetachedTabsToBottom to true.
 - 0.10.2010091602
   * Fixed: "Always show the tab bar" with vertical tab bar in the right works correctly on Minefield.
   * Fixed: Expanded tab bar is resized by dragging correctly, on Minefield.
   * Modified: Configuration about the button "list all tabs" is removed for Minefield, because the button can be customized as a normal toolbar button on Minefield.
 - 0.10.2010091601
   * Updated for the latest build of Minefield 4.0b7pre. (Firefox 4.0beta6 and older beta are never supported.)
   * Updated for changes introduced by [Bug 593967 - Add more elements into tabbrowser tabs for easier stylability](https://bugzilla.mozilla.org/show_bug.cgi?id=593967).
   * Modified: Titlebar like behaviors of the tab bar is disabled completely, when the tab bar is draggable or the tab bar is placed in left/right/bottom.
   * Fixed: Status of tabs is correctly updated when a new tabs is opened.
   * Fixed: Broken popup window (opened by  `window.open()`  with features) disappeared.
   * Fixed: Ctrl-Tab works on Mac OS X. (I misunderstood that it was triggered by the Command key.)
 - 0.10.2010091401
   * Fixed: A window is wrongly closed automatically when the last tree is closed, even if there are other groups (made by Tab Panorama).
   * Fixed: Menu items in the "list all tabs" popup are correctly indented even if tabs are grouped by Tab Panorama.
   * Fixed: Menu items in the "list all tabs" popup are correctly indented even if [Tab Utilities](https://addons.mozilla.org/firefox/addon/59961/) is installed.
   * Fixed:  `TreeStyleTabService.readyToOpenChildTab()`  works correctly (ignores the call) if it is called in the sidebar panel. (reported by Bert Blaha)
   * Fixed: The grippy in the tab bar splitter works correctly on Minefield.
   * Fixed: Unexpected shrunken window size problem disappeared. (regression on 0.10.2010091001)
 - 0.10.2010091001
   * Updated for Minefield 4.0b6pre.
   * Improved: A tab is detached from its tree automatically when the tab is moved from a group to another, on Minefield.
   * Improved: Tabs opened from "Tabs From Other Computers" of Minefield become children.
   * Fixed: Files for AeroPeek are never loaded on Linux and Mac OS X.
   * Fixed: Wrongly positioned twisties in the Metal theme disappeared.
   * Fixed: Less spaces around tabs' closeboxes in the Metal theme.
   * Fixed: Setting a session information to the tab which is the source of the session works correctly.
   * Improved: New tabs from [IE Tab Plus](https://addons.mozilla.org/firefox/addon/10909/) become child tabs.
   * Improved: New tabs from tabs pinned by [Tab Utilities](https://addons.mozilla.org/firefox/addon/59961/) never become child tabs of a hidden tab.
 - 0.10.2010080802
   * Fixed: Zombie tab disappeared on Minefield 4.0b4pre. ([Bug 585417](https://bugzilla.mozilla.org/show_bug.cgi?id=585417))
   * Fixed: Changing of indent of new tabs are not shown with animation on Minefield 4.0b4pre.
   * Fixed: New tabs are correctly opened from the location bar Minefield 4.0b4pre.
 - 0.10.2010080801
   * Fixed: Updated for [Bug 380960 - Implement closing tabs animation](https://bugzilla.mozilla.org/show_bug.cgi?id=380960).
   * Fixed: Animation effects for expanding tree work corretcly on Minefield 4.0b4pre.
   * fr-FR locale is updated by Laurent Haas.
 - 0.10.2010073001
   * Fixed: Appearance of twisty in tabs is applied on the startup correctly.
   * Fixed: Tree of tabs opened from bookmark folders are always expanded. (You can disable if by a secret preference `extensions.treestyletab.openGroupBookmark.behavior`. If you dislike this behavior, set a value: current value minus 2048)
   * fr-FR locale is updated by Laurent Haas.
 - 0.10.2010072901
   * Fixed: Context menu on tabs is available on Minefield 4.0b3pre.
   * Fixed: Context menu for tabs will be shown on blank area of the tab bar on Minefield 4.0b3pre, if the tab bar is not on top.
   * Fixed: On Minefield 4.0b3pre, opacity of tabs was wrongly fixed to 1.
   * Fixed: Blank tab bar was wrongly shown when the last tab was hidden by browser.tabs.autoHide.
   * Fixed: [A problem on turning onto private browsing mode](http://piro.sakura.ne.jp/cgi-bin/bbs.cgi?2736) disappeared.
   * Fixed: Updated for [Bug 574654](https://bugzilla.mozilla.org/show_bug.cgi?id=574654).
   * Improved: The tab bar is automatically scrolled to newly opened tabs even if they are opened in the background, only when the current tab will be not scrolled out. You can change this behavior by `extensions.treestyletab.tabbar.scrollToNewTab.mode` (default=1), 0 will disable this change, and 2 will scroll to new tabs anyway.
   * French locale is available, translated by Laurent Haas.
 - 0.10.2010070301
   * Fixed: Startup problem on Minefield 4.0b2pre disappeared.
   * Fixed: Context menu on a vertical tab bar is available on Minefield 4.0b2pre.
   * Fixed: Session restoring works correctly even if there is add-on manager tab on Minefield 4.0b2pre.
   * Fixed: "Tabs on Top" checkbox works correctly if it is checkable.
   * Fixed: Wrongly slided rendering of the content area for the auto-hidden tab bar disappeared.
   * Fixed: Imported tabs opened from "Tabs from Other Computers" of [Firefox Sync (Weave)](http://www.mozilla.com/firefox/sync) 1.4 correctly become children of the current tab.
 - 0.10.2010062901
   * Improved: Tabs pinned by  `pinTab()`  are shown as icons, even if it is in a vertical tab bar on Minefield 3.7a6pre.
   * Improved: "Tabs on Top" and "Fix Tab Bar" checkboxes are synchronized when the tab bar is placed on the top of the window on Minefield 3.7a6pre.
   * Fixed: Drag and drop of the tab bar itself works correctly on Minefield 3.7a6pre.
   * Fixed: Changing of the position of the tab bar and some operations wrongly moves the window itself on Minefield 3.7a6pre.
   * Fixed: Auto-scrolling while dragging on the tab bar works correctly on Minefield 3.7a6pre.
   * Fixed: Click on the content area wrongly selected and scrolled the page when the tab bar was automatically shown/hidden.
   * Fixed: [Wrongly opened blank windows by dragging of the tab bar](http://piro.sakura.ne.jp/cgi-bin/bbs.cgi?2698) disappeared.
   * Improved: New tabs opened by [Mouse Gestures Redox](http://www.mousegestures.org/) become children of the current tab. (by A A)
   * Improved: Imported tabs opened from "Tabs from Other Computers" of [Firefox Sync (Weave)](http://www.mozilla.com/firefox/sync) become children of the current tab.
   * ru-RU locale is updated by L'Autour.
 - 0.10.2010051201
   * Improved: Position, width (height), fixed state (position and size), and auto hide state are changable for each window.
   * Improved: On the Trunk, animation effects are re-implemented based on CSS3 Transitions.
   * Modified: Now, browser.tabs.insertRelatedAfterCurrent is always fixed to false while Tree Style Tab is available.
   * Fixed: On Windows 7, AeroPeek feature is wrongly enabled even if it is disabled by user preference.
   * Fixed: Links were not opened in new tabs automatically. (regression)
   * Fixed: "Parent tab" is correctly saved for bookmarks.
   * Fixed: Size of tooltips were wrongly fixed.
   * Fixed: The tree structure of tabs opened from a bookmark folder is correctly restored even if Tab Mix Plus is installed. (maybe)
 - 0.10.2010043001
   * Improved: Collapsed tabs are now hidden in the Aero Peek of Windows 7.
   * Updated for changes by [Bug 457187 - Make the tabs toolbar customizable](https://bugzilla.mozilla.org/show_bug.cgi?id=457187), [Bug 544815 - Allow for placing Tabs over the Navigation Bar with option for Tabs under the Navigation Bar (add tabs on top option)](https://bugzilla.mozilla.org/show_bug.cgi?id=544815), [Bug 545714 - Consolidate browser and nsContentAreaDragDrop.cpp dropped link handlers](https://bugzilla.mozilla.org/show_bug.cgi?id=545714), and [Bug 556739 - PlacesUIUtils should be a module instead](https://bugzilla.mozilla.org/show_bug.cgi?id=556739).
   * Fixed: On Minefield 3.7a5pre, [too narrow tab bar couldn't be expanded by dragging of the splitter](http://piro.sakura.ne.jp/cgi-bin/bbs.cgi?2664).
   * Fixed: On Minefield 3.7a5pre, [a bookmark folder couldn't be opened in tabs if it has not been expanded](http://piro.sakura.ne.jp/cgi-bin/bbs.cgi?2663).
   * Fixed: On Minefield 3.7a5pre, the place holder for the vertical tab bar was wrongly shown if  `window.open()`  is called with an option  `toolbars=no` .
   * Fixed: On Minefield 3.7a5pre, some items in the context menu on tabs didn't work.
   * Fixed: Broken appearance of "Plain" and "Mixed" were fixed on Linux.
   * Fixed: Ctrl-drop of tab works correctly on Linux.
   * Fixed: [a dragging on the blank area of the tab bar was wrongly recognized as a dragging on the last tab](http://piro.sakura.ne.jp/cgi-bin/bbs.cgi?2687).
   * Fixed: Dragging of a link on a tab wrongly gave focus to the tab. Now tabs will get focus after a delay (like Firefox's default behavior.)
   * Fixed: Tree Style Tab now ignores Ctrl-click and middle-click on a twisty in a tab, on the splitter of the tab bar, and on the blank area in the tab bar.
   * Fixed: Dragging of the tab bar itself is disabled while you are customizing the toolbar.
   * Fixed: Too wide tab bar (wider than the window) was gone. Now tab bar automatically fits to the window.
   * Fixed: Twisties in tabs work correctly even if some addons ([TooManyTabs](https://addons.mozilla.org/firefox/addon/9429), Tab Mix Plus, etc.) are available.
   * Fixed: Focus control by Tab Mix Plus works correctly.
   * Fixed: "Open any link in new tab" feature of Tree Style Tab works correctly with Tab Mix Plus.
   * Fixed: Works with [TotalToolbar](http://totaltoolbar.mozdev.org/) together.
   * Fixed: Broken indentations of menu items in the "list all tabs" popup disappeared with [Weave](https://mozillalabs.com/weave/).
   * Fixed: Saving and restoring sessions by [Session Manager](https://addons.mozilla.org/firefox/addon/2324) work correctly. Now all other tabs are completely closed before you restore a session.
   * de-DE locale is updated by Andy Pillip.
   * zh-CN locale is updated by hzhbest.
 - 0.10.2010040201
   * Updated for the bug: [Bug 554991  - allow tab context menu to be modified by normal XUL overlays](https://bugzilla.mozilla.org/show_bug.cgi?id=554991)
 - 0.10.2010040102
   * Fixed: Built-in theme "Metal" and "Sidebar" appliy window focus to their appearance correctly.
   * Fixed: Broken background color of the built-in theme "Vertigo" disappeared.
   * Modified: Built-in theme "Plain" is back for the default theme on Linux.
 - 0.10.2010040101
   * Modified: An obsolete built-in style "Plain" was removed, and instead new style "Flat" (it is a modified version of "Mixed" and it has no dropshadow effect) is now available.
   * Update for Minefield 3.7a4pre: Built-in styles now use  `:-moz-window-inactive`  pseudo class introduced by [Bug 508482](https://bugzilla.mozilla.org/show_bug.cgi?id=508482).
   * Update for Minefield 3.7a4pre: Toolbar animation on switching to the full screen mode is available.
   * Update for Minefield 3.7a4pre: Toolbar with wrong height on the full screen mode disappeared.
   * Improved: On Minefield 3.7a4pre, there is less redrawing of the tab bar.
   * Fixed: In some cases, showing bookmark properties caused infinity loop and made Firefox frozen.
   * Fixed: "Auto hide tab bar" didn't work in the full screen mode.
   * Fixed: Broken rendering in the full screen mode with [AutoHide](http://www.krickelkrackel.de/autohide/) disappeared.
   * Fixed: Broken behavior of "auto hide tab bar" in the full screen mode with [AutoHide](http://www.krickelkrackel.de/autohide/) on the next startup of the shutdown in the mode disappeared.
   * Fixed: Orphan dropshadows of hidden "new tab" button disappeared in the "Mixed" style, if the button was hidden by [Tab Mix Plus](https://addons.mozilla.org/firefox/addon/1122), [Tab Mix Lite](https://addons.mozilla.org/firefox/addon/12444), [Tabberwocky](https://addons.mozilla.org/firefox/addon/14439), [Tab Utilities](https://addons.mozilla.org/firefox/addon/59961), [Super Tab Mode](https://addons.mozilla.org/firefox/addon/13288), or [Remove New Tab Button](https://addons.mozilla.org/firefox/addon/10535).
   * Modified: Controlling of new tab position by [Super Tab Mode](https://addons.mozilla.org/firefox/addon/13288) is automatically disabled if user decides.
   * Fixed: Dropping of an URL onto a tab locked by [Super Tab Mode](https://addons.mozilla.org/firefox/addon/13288) doesn't replace the current page, instead it opens a new tabs.
   * Fixed: Tree Style Tab doesn't control focusing of tabs when the current tab is closed, if [Tab Utilities](https://addons.mozilla.org/firefox/addon/59961) or [Super Tab Mode](https://addons.mozilla.org/firefox/addon/13288) is installed.
 - 0.10.2010032902
   * Fixed: Misdetection of the version of Firefox is fixed.
 - 0.10.2010032901
   * Fixed: The place holder for the tab bar is correctly hidden in the print preview mode on Minefield 3.7a4pre.
 - 0.10.2010032802
   * Fixed: Wrong mergin of the vertical tab bar disappeared on Minefield 3.7a4pre.
 - 0.10.2010032801
   * Improved: Works on Minefield 3.7a4pre.
   * Improved: Double-click on the splitter resets the width/height of the tab bar.
   * Fixed: A dropshadow image was wrongly shown in the "all tabs" popup on Firefox 3.5 and later.
   * Fixed: Original values of secret preferences of Firefox modified by Tree Style Tab are now correctly restored when you disable/enable Tree Style Tab by the extensions manager.
   * Fixed: Internal operations ignore popups generated by SELECT elements in webpages correctoyl
   * Fixed: Works with [Smoothly Close Tabs](https://addons.mozilla.org/firefox/addon/71410). (maybe)
   * Fixed: Duplicated splitter disappeared when [Tab Kit](https://addons.mozilla.org/firefox/addon/5447) is installed.
   * pl locale is updated by Leszek(teo)禔yczkowski.
 - 0.9.2010020502
   * Fixed: Some images of built-in theme were not loaded. (regression)
 - 0.9.2010020501
   * Improved: New built-in theme, "Sidebar" based on [SidebarStyleTab](https://addons.mozilla.org/firefox/addon/58998). Thanks, Philipp von Weitershausen!
   * Improved: When undoing "close tab", whole the tree can be restored .
   * Fixed: Error on creating new bookmarks disappeared.
   * Fixed: State of trees (collapse/expanded) are correctly restored on Firefox 3.6.
   * Fixed: On the startup, leftside tab bar doesn't appear if the tab bar should be shown in rightside.
   * Fixed: Tabs get focus by clicking on favicon correctly, when TST cannot collapse tree.
   * Fixed: Wrongly centered tabs with [Tab Utilities](https://addons.mozilla.org/ja/firefox/addon/59961) disappeared.
   * Fixed: Wrongly hidden tabs with Tab Mix Plus disappeared when the animation effect is disabled.
   * New APIs:     * markAsClosedSet()
     * unmarkAsClosedSet()
     * splitTabsToSubtrees()
     * New events, TreeStyleTabSubtreeClosing and TreeStyleTabSubtreeClosed are dispatched.
 - 0.8.2009122501
   * Improved: Works with [Tabberwocky](https://addons.mozilla.org/firefox/addon/14439).
   * Fixed: The height of transparent tab bar is automatically updated when the window is resized.
   * Fixed: Broken behavior of the splitter for the tab bar (after the tab bar is moved) disappeared (maybe). The splitter is always re-created when the position of the tab bar is changed.
   * Fixed: Moving of newly created tabs before `TabOpen` event is dispatched don't break tree structure anymore.
   * Modified: Functions, IDs, and preferences are renamed from "SubTree" to "Subtree". Following secret preferences also renamed.
     *  `extensions.treestyletab.autoExpandSubtreeOnCollapsedChildFocused` 
     *  `extensions.treestyletab.autoCollapseExpandSubtreeOnSelect.whileFocusMovingByShortcut` 
 - 0.8.2009122401
   * Fixed: Some operations in the content work correctly even after the current tab was closed. (By a regression from 0.8.2009122101 to 0.8.2009122103, window focus was wrongly lost.)
   * Fixed: Wrong focus after the current tab is closed disappeared. (Internal order of child tabs was wrongly saved in some cases.)
   * Improved: Works with [Multi Links](https://addons.mozilla.org/firefox/addon/13494) together.
 - 0.8.2009122103
   * Fixed: Background of tab bar is correctly rendered even if the page is zoomed.
 - 0.8.2009122102
   * Fixed: Collapsed children are automatically expanded if the first tab becomes new parent when the parent tab is closed.
 - 0.8.2009122101
   * Improved: Works with [Selection Links](https://addons.mozilla.org/firefox/addon/8644) together.
   * Removed: The feature to open selection links is removed. Instead, use [Selection Links](https://addons.mozilla.org/firefox/addon/8644).
   * Removed: The option to hide "New Tab" button is removed. Intead, write  `.tabs-newtab-button { visibility: collapse !important; }`  into the userChrome.css.
   * Improved: When "auto hide" of the tab bar is enabled, the tab bar is shown or hidden quickly.
   * Fixed: Changing of tab bar position by drag and drop works even if the page is PDF. (While dragging, any "EMBED" elements are hidden.)
   * Fixed: Dragging of links or texts on background tabs gives focus to the tab correctly. (It is a default behavior of Firefox 3 and later.)
   * Fixed: "Auto hide" of tab bar works correctly even if [Jetpack](https://jetpack.mozillalabs.com/) is installed.
   * Fixed: Background of tab bar is correctly rendered even if any element is inserted to the tab bar. (ex. Slidebar button of Jetpack)
   * Fixed: Needless "*" mark disappeared from the tooltip on tabs which has no child.
   * Fixed: Warning for multiple tabs closing correctly appears when all children will be closed by clicking on close box in tabs.
   * Fixed: Window state is correcly saved when the window is closed by closing a tree.
   * Improved: If there are multiple "parent" tabs in a bookmark folder, dummy tab will not appear when you open all of bookmark items in the folder as tabs. (You can get back the old behavior. Add 1024 to the integer preference `extensions.treestyletab.openGroupBookmark.behavior`.)
   * Fixed: Window size is correctly restored even if you use startup prompt of [Session Manager](https://addons.mozilla.org/firefox/addon/2324) 0.6.7. ([patched by Alice0775](http://piro.sakura.ne.jp/cgi-bin/bbs.cgi?2565)）
   * Fixed: "Collapsed" state of tree is correctly restored by [Session Manager](https://addons.mozilla.org/firefox/addon/2324).
   * Fixed: Sessions are correctly restored by [Session Manager](https://addons.mozilla.org/firefox/addon/2324), even if there is any collapsed tree.
   * Modified: You can disable all codes for compatibility with Tab Mix Plus, by a boolean preference `extensions.treestyletab.compatibility.TMP`.
   * Fixed: Drag and drop of tabs works correctly for the tab bar placed on the top of the window, even if there is Tab Mix Plus.
   * Fixed: Tree structure is correctly restored by the session management feature of Tab Mix Plus.
   * Improved: New APIs for other addons;     *  `gBrowser.treeStyleTab.partAllChildren(aTab)` 
     *  `TreeStyleTabService.currentTabbarPosition` 
     *  `TreeStyleTabService.treeViewEnabled` 
     *  `TreeStyleTabService.promoteTab(aTab)` 
     *  `TreeStyleTabService.promoteCurrentTab()` 
     *  `TreeStyleTabService.demoteTab(aTab)` 
     *  `TreeStyleTabService.demoteCurrentTab()` 
   * Improved: When you use "auto hide" feature of tab bar, then the status of the tab bar is stored to the  `treestyletab-tabbar-autohide-state`  attribute.
   * pl-PL locale is updated by Jacek Chrz・szcz.
 - 0.8.2009102801
   * Fixed: The restored tree was wrongly collapsed when a parent tab was reopened by "undo close tab" or "recently closed tabs".
 - 0.8.2009102701
   * Improved: Duplicated links are ignored by "Open Selection Links in Tabs" feature.
   * Improved: Selection state is restored for tabs in the configuration dialog.
   * Improved: Tree structure is restored for tabs from [PermaTabs Mod](https://addons.mozilla.org/firefox/addon/7816).
   * Fixed: Domain detection works correctly for URL inputs into the location bar without schemer part.
   * Fixed: Wrongly collapsed tree disappeared for new parent tab from old first child.
   * Fixed: Wrongly collapsed tree disappeared after restoring last child of a tree.
   * Fixed: Not-focusable tabs disappeared even if trees cannot be collapsed by user preference.
   * Fixed: Error on dragging of something on the tab bar disappeared.
   * Improved: "Pie" progress icon on Trunk is available.
   * zh-CN locale is updated by hzhbest
   * de-DE locale is updated by Andy Pillip.
 - 0.8.2009100101
   * Fixed: Better restoration of tree structure on restarting.
 - 0.8.2009093001
   * Improved: Other trees keep themselves expanded if tabs are inserted to an expanded tree.
   * Fixed: Better restoration of tree structure on restarting.
   * Fixed: `browser.tabs.loadInBackground` works correctly for Ctrl/Command-click on links. (`browser.tabs.loadDivertedInBackground` was wrongly applied.)
   * Fixed: Works with Google Toolbar Sidewiki.
 - 0.8.2009090901
   * Fixed: Duplidated blank tabs, opened after closing of the last tab, disappeared on Firefox 3.5 or later.
   * Fixed: Clicking on the grippy in the splitter of tab bar works correctly, on Firefox 3.5 or later.
   * Fixed: Too high CPU load disappeared for webpages which dispatche `scroll` event frequently.
   * Improved: `browser.tabs.loadDivertedInBackground` works for new tabs automatically opened from links.
   * Improved: After uninstallation, original values of secret preferences of Firefox itself modified by Tree Style Tab are restored.
 - 0.8.2009090403
   * Improved: Dragging of the tab bar becomes silent. No feed back image, and no drop position marker while the position of the tab bar is possibly not changed.
   * Improved: Dragging gesture near the tab bar splitter will be ignored. (Insensitive range can be customized by  `extensions.treestyletab.tabbar.fixed.insensitiveArea` )
   * Improved: Tabs opened by [Snap Links Plus](http://snaplinks.mozdev.org/) become child tabs of the current tab.
   * Fixed: Wrongly transparent tabs disappeared for disabled auto-hide tab bar.
 - 0.8.2009090402
   * Fixed: The configuration UI for tab bar transparency was broken on Firefox 3.0.x.
   * Fixed: Dragging on scrollbar or popup menu wrongly started to move the tab bar.
   * Fixed: Background canvas in the tab bar was not updated after the tab bar was resized.
   * Fixed: Works with [Drag &amp; Drop.io](https://addons.mozilla.org/firefox/addon/8482).
   * zh-CN locale is updated by hzhbest
 - 0.8.2009090201
   * Improved: You can move the tab bar by drag and drop. If you start dragging with Shfit key, then you can move it even if the position of the bar is fixed.
   * Improved: Now, collapsed trees are never expanded automatically, while you are changing tab focus by Ctrl-Tab. If you like the old behavior, set  `extensions.treestyletab.autoCollapseExpandSubTreeOnSelect.whileFocusMovingByShortcut`  to  `true` .
   * Modified: Configuration dialog is restructured.
   * Modified: "Tab Bar Position" menu is no longer available, from the context menu on tabs.
   * Fixed: Broken order of restored tabs from the last session disappeared. (Note: if you use Tab Mix Plus, broken order still appears.)
   * Fixed: Collapsed trees are correctly moved between windows by drag and drop.
   * Fixed: Other trees are correctly collapsed automatically as you set, when a tab in collapsed tree is focused.
   * Fixed: Broken position of splitter for the bottom tab bar disappeared.
   * Fixed: New tabs from bookmarks and others are correctly positioned, when Tab Mix Plus is installed and new tabs have to be opened next to the current tab.
   * zh-CN locale is updated by hzhbest
   * zh-TW locale is updated by Tsprajna.
 - 0.8.2009081101
   * Improved: Tree structure in tooltips on tabs can be hidden by user preference.
   * Improved: New tabs from "History" sidebar are operated like as tabs from bookmark folder.
   * Improved: Now you can modify tree structure of tabs by bookmark properties dialog more freely.
   * Fixed: Bookmark panel of "Star" icon works correctly.
   * Fixed: Broken tree after you dragged and dropped selected tabs disappeared.
   * Fixed: With some themes, vertical tab bar is shown correct width.
   * Fixed: "Open All in Tabs" of bookmark folders work correctly on Firefox 3.0.x.
   * Fixed: Auto-hide behavior of the tab bar is correctly disabled when you disable auto-hide of toolbars in the fullscreen mode.
   * Fixed: Broken order of tabs after restoring sessions disappeared. (regression on 0.8.2009073101)
   * Fixed: Initializing operations of bookmark properties are correctly disabled for each page-loading.
   * Fixed: You can prevent to restore tree strucutre from bookmarks. To do it, append 512 to the value of `extensions.treestyletab.openGroupBookmark.behavior`.
   * de-DE locale is updated by Andy Pillip.
   * zh-CN locale is updated by hzhbest
 - 0.8.2009073102
   * Fixed: Bookmark property works correctly. (regression on 0.8.2009073101)
 - 0.8.2009073101
   * Drops Firefox 2 support.
   * Improved: When a parent tab is closed and the tab has no sibling tab, then all of child tabs are raise to upper level even if you set the first child becomes new parent.
   * Improved: You can save tree structures to bookmarks.
   * Improved: The default name of new bookmark folder created by "Bookmark this tree" becomes to same name of the parent tab.
   * Fixed: Tabs opened from selected items in "Library" are correctly grouped.
   * Improved: Names of collapsed children are shown in the tooltip on a collapsed tree.
   * Improved: You can choose how to open the dropped link onto a tab / bookmark items, by their dialog.
   * Fixed: Stupid focusing when you close the current parent tab disappeared.
   * Fixed: "Bookmark this tree" and "Bookmark all tabs" work correctly even if Tab Mix Plus is installed.
   * Fixed: Wrongly centered tabs in vertical tab bar disappeared even if Tab Mix Plus is installed.
 - 0.7.2009072401
   * Improved: "Gather to a New Tree" is available for selected tabs, with Multiple Tab Handler.
   * Improved: Dummy parent tabs which have no child are automatically closed.
   * Modified: "auto" style for tree twisties always works as "retro", if thumbnails in tabs of Informational Tab are shown in the row same to tab label.
   * Improved: Checkboxes for "New Tab" and "List All Tabs" buttons save their value for each position: vertical or horizontal.
   * Modified: When the current tab is closed, the previous visible tab will be focused instead of the previous sibling.
   * Fixed: Operations when tabs are dropped to the tab bar work correctly on Firefox 3.5.
   * Fixed: With vertical tab bar, you can move the dragged tab to a new window correctly, when you drop it onto the content area.
   * Fixed: The appearance of "New Tab" button is correctly updated after you switch tab bar position from horizontal to vertical.
   * Fixed: Works with [Focus Last Selected Tab 0.9.5.x](http://www.gozer.org/mozilla/extensions/).
   * Fixed: With Tab Mix Plus, focus control by Tree Style Tab is available if you set to focus to the right tab when you close the current tab.
   * Updated: de-DE locale is updated by Andy Pillip.
 - 0.7.2009071001
   * Improved: The height of horizontal tab bar is now flexible. (require unchecking "fix height of tab bar")
   * Improved: Indentation and tree-collapsability settings are saved to the tab bar for each position: horizontal and vertical.
   * Improved: Now you can rename dummy tabs from bookmark folders.
   * Improved: When you create bookmark folder from tab sub trees, the parent tab will be ignored if it is a dummy tab.
   * Improved: A new preference to prevent expanding of focused tree on tabs are closed is available.
   * Improved: A new secret preference, to prevent expanding of tree including focused tab in his collapsed children, is available. It is `extensions.treestyletab.autoExpandSubTreeOnCollapsedChildFocused`.
   * Fixed: Indent of tabs are correctly updated when the tab bar position is changed.
   * Fixed: Broken order of restored tabs disappeared, even if the focused tab is in a tree.
   * Fixed: Missing items of the context menu on tabs are back.
   * Fixed: With Tab Mix Plus, position of newly opened tab is correctly placed just below the current tab, as your preference.
   * Fixed: Auto-scrolling to focused tabs works correctly with Tab Mix Plus.
   * Fixed: Duplicated bookmark folders from "Bookmark This Tree" disappeared even if Multiple Tab Handler is installed.
   * Fixed: Configuration dialog works correctly with ru-RU locale.
   * zh-CN locale is updated by hzhbest.
   * zh-TW locale is updated by Tsprajna.
 - 0.7.2009070701
   * Improved: "Reload this Tree" and "Reload Children" are avilable for the context menu on tabs.
   * Fixed: The first child tab will be focused correctly even if the parent current tab is closed and the first child becomes new parent.
   * Fixed: Private browsing mode works correctly even if there are collapsed trees.
   * Fixed: The previous "sibling" tab will be focused after the last tab is closed. In old versions, just previous tab (it is possibly a descendant of another tab) was focused.
   * Fixed: On Firefox 3.0, closing of the last child tab of a "dummy" tab for a bookmark group works correctly.
   * Fixed: Broken order of tab context menu items disappeared.
   * zh-TW locale is updated by Tsprajna.
   * de-DE locale is updated by Andy Pillip.
 - 0.7.2009062901
   * Improved: When the parent tab of a tree is closed, then the first child tab becomes new parent. (You can disable this feature by preference)
   * Improved: Tabs from bookmark folder are grouped under a dummy tab.
   * Fixed: The number of closed tabs is shown correctly.
   * Fixed: With horizontal tab bar, invisible "clickable" area leftside of tabs disapepared. You can click closeboxes of tabs correctly.
   * New custom events for developers: `TreeStyleTabParted` (for detaching of a tab from a tree) and `TreeStyleTabAutoHideStateChanging` (for auto-show/hide of the tab bar)
   * Fixed: Throbber in tabs is correctly shown with Firefox 3.5 on Mac OS X.
   * it-IT locale is updated by Godai71.
   * de-DE locale is updated by Andy Pillip.
 - 0.7.2009051501
   * Fixed: After Auto-show/hide of the tab bar, visibility of  closeboxes in tabs is correctly updated.
   * Fixed: Without Multiple Tab Handler, extra menu items in the tab context menu are correctly shown. (regression of 0.7.2009051301)
   * Fixed: The width of shrunken and expanded tab bar is correctly updaded after you modifies the width. (regression of 0.7.2009051301)
   * Fixed: Auto-hide of the tab bar works correctly after tooltips are canceled. (regression of 0.7.2009051301)
 - 0.7.2009051301
   * Improved: You can invert tab appearance and tab contents parallelly.
   * Improved: Appearance of indented tabs on the top of windows is customized for each platform.
   * Modified: Auto-hide of tab bar is temporally disabled while any popup menu is shown.
   * Modified: Collapse/expand operations of tabs in horizontal tab bar are shown with animation effect.
   * Modified: `extensions.treestyletab.tabbar.invertClosebox` becomes a secret preference (checkbox for the option will not be shown in the configuration dialog). And, on Mac OS X, the default value becomes same to other platforms.
   * Modified: Clicking on favicons are ignored by Tree Style Tab if [TooManyTabs](https://addons.mozilla.org/firefox/addon/9429) is installed.
   * Modified: Maximum indent of top/bottom tab bar is fixed in a range.
   * Fixed: Broken indent disappeared, after closing of multiple tabs.
   * Fixed: Broken order of tab contents disappeared, after closebox in tabs are shown/hidden.
   * Fixed: Unexpectedly blank space over the reopened tab disappeared, even if there was only one blank tab.
   * Fixed: Releasing of ctrl key correctly cancels auto-show of tab bar.
   * Fixed: Odd animation for newly opened tabs disappeared even if thumbnails are shown in tabs by [Informational Tab](http://piro.sakura.ne.jp/xul/_informationaltab.html.en).
 - 0.7.2009043002
   * Works on Minefield.
 - 0.7.2009043001
   * Fixed: With [Split Browser](http://piro.sakura.ne.jp/xul/_splitbrowser.html.en), the window isn't closed even if the last tab in the main pane is moved to another window from an window which have some panes.
 - 0.7.2009042803
   * Fixed: Non-URI input for the location bar works correctly again. (regression on 0.7.2009042801)
 - 0.7.2009042802
   * Fixed: Errors on localhost or other special cases disappeared. (regression on 0.7.2009042801)
 - 0.7.2009042801
   * Improved: "Same/different website" detection is now based on Effective TLD list of Firefox 3.
   * Improved: Closebox in each tab can be shown leftside. (The option is enabled by default on Mac OS X.)
   * Modified: Click events on favicons are not canceled if the tab don't have collapsed children.
   * Fixed: The parent tab is correctly focused and sub tree is correctly collapsed, when you collapse a sub tree including the focused tab. (regression on 0.7.2009040901)
   * Fixed: New tabs become chldren of the current tab correctly even if [Highlander](https://addons.mozilla.org/firefox/addon/4086) is installed.
   * Fixed: "Open All in Tabs" command for bookmark folders opens tabs as a sub tree correctly.
   * Fixed: The label of default behavior about bookmark folders is updated for Firefox 3.
   * Fixed: Tabs moved by `moveTabTo()` method are correctly indented.
   * Works with [Chromifox Basic](https://addons.mozilla.org/firefox/addon/8782).
   * Works with [FullerScreen 2.4](https://addons.mozilla.org/firefox/addon/4650).
   * Works with [AutoHide 1.5.4](http://www.krickelkrackel.de/autohide/).
   * Works with [Duplicate Tab 1.0.2](https://addons.mozilla.org/firefox/addon/28).
   * Works with [QuickDrag 2.0.1](https://addons.mozilla.org/firefox/addon/6912).
   * Supposedly works with Tab Mix Plus 0.3.7.3.
   * Fixed: New tabs opened by the option "Force to open in new tab" of Tab Mix Plus become children of the current tab correctly.
   * zh-TW locale is updated.
   * pl-PL locale is updated. (by Andrzej Pasterczyk)
 - 0.7.2009042301
   * Fixed: Broken indent and memory leak disappeared for closing of child tabs which have descendant tabs. (regression on 0.7.2009042101)
 - 0.7.2009042101
   * Modified: Checkbox for "List all tabs" button is always shown.
   * Modified: Checkbox for "New Tab" button on Firefox 3.5 is hidden for Firefox 3.0 or lower versions.
   * Modified: Changing tab bar mode only between horizontal and vertical resets state of checkboxes for tab bar contents.
   * Modified: Animation effect to collapse/expand tabs is disabled if the tree of tabs cannot be collapsed by preference.
   * Modified: Appearance of "twisty" of tabs are inverted for horizontal and collapsable tab bar. (only on Modern style)
   * Modified: Animation effect for tab switching now starts after the current tab is completely selected.
   * Fixed: Wrong tab focus on closing the current "parent" tab with the setting "Move child tabs to the level of the closed parent tab" disappeared. (regression on 0.7.2009040901)
   * Fixed: "Auto-Hide" tab bar is now correctly resized. (regression)
   * Fixed: Now "shrunken" tab bar cannot be smaller than the "expanded" tab bar correctly. (regression)
   * Fixed: Wrongly disappearing of focused tab after closing the current tab disappeared.
   * Fixed: The height of "top" tab bar with indent is not changed by hovering on tabs.
   * Improved: Changing preferences of tab bar width is appied to the GUI automatically.
   * Improved: New APIs for developers or heavy users,  `TreeStyleTabService.setTabbarWidth()`  and  `TreeStyleTabService.setContentWidth()`  are available.
   * it-IT locale is updated. (by Godai71)
   * de-DE locale is updated. (by Andy Pillip)
 - 0.7.2009040901
   * Improved: Animation effects are available.
   * Improved: New option to close all of child tabs when the "parent" tab is closed even if the tree is expanded.
   * Improved: Auto-scroll for tab draggings is available.
   * Fixed: "Close Tab" button on the tab bar closes only one tab correctly.
   * Fixed: Broken tree disappeared when trees are duplicated or moved to another window.
   * Fixed: Auto-hide of tab bar works for rightside or bottom tab bar.
   * pl-PL locale is available. (translated by Andrzej Pasterczyk)
 - 0.7.2009040201
   * Works on Minefield again.
   * Improved: A narrow bar for auto-hide tab bar is available. You can access to the tab bar even if there is a full-screen Flash.
   * Improved: Pointing on the tab bar keeps auto-hide tab bar shown even if it is shown by keyboard shortcuts.
   * Fixed: Keyboard shortcuts to switch tabs show tab bar automatically in the fullscreen mode.
   * Fixed: It disappeared that infinity redrawing on auto-collapse with some theme including paddings for tabs.
   * Fixed: Too narrow tab bar in the fullscreen mode disappeared.
   * Fixed: The content area is correctly redrawed after you exit from the fullscreen mode.
   * Fixed: Works correctly even if it is the initial startup.
   * Fixed: "New Tab" button in the tab bar works correctly.
 - 0.7.2009032801
   * Fixed: "Vertigo" style was broken on Firefox 3.0.x.
 - 0.7.2009032701
   * Improved: Appearance of tabs in "Mixed" style is updated.
   * Fixed: Works with [Mouseless Browsing](https://addons.mozilla.org/firefox/addon/879) correctly.
   * Fixed: Tooltip on tabs is always hidden while tab drag, because we sometimes drop tabs to the tooltip accidentally.
 - 0.7.2009032502
   * Improved: Background image of tab icons shown as an animation. (Firefox 3 or later)
 - 0.7.2009032501
   * Improved: New theme "Metal" is available. It is the default theme on Mac OS X.
   * Fixed: Odd appearance on Linux and Mac OS X disappearef.
   * Fixed: It disappeared that infinity redrawing on auto-collapse with some theme.
   * Fixed: Dropped tabs from another window keep their tree structure correctly.
   * Improved: A custom event `TreeStyleTabCollapsedStateChange` is available for developers. 
   * de-DE locale is updated by Andy Pillip.
 - 0.7.2009031701
   * Improved: New tabs from [QuickDrag](https://addons.mozilla.org/firefox/addon/6912), [Linky](https://addons.mozilla.org/firefox/addon/425), [Mouseless Browsing](https://addons.mozilla.org/firefox/addon/879), and [Snap Links](https://addons.mozilla.org/firefox/addon/4336) become child tabs of the current tab.
   * Improved: Dropped tab becomes new first child if you set new child tabs to be inserted as first child.
   * Fixed: The closebox in the tab bar (not in tabs) works correctly.
   * Fixed: Correct behavior of tab dropping.
   * Fixed: Correct appearence of the closebox in the vertical tab bar (not in tabs).
   * Fixed: Correct appearance of the "new tab" button in the vertical tab bar with Tab Mix Plus.
   * Fixed: The tab bar is correctly scrolled by tab focus even if Tab Mix Plus is installed.
   * Updated: Italian locale is updated. (by Godai71)
 - 0.7.2009030901
   * Improved: On Firefox 3.5 or later, vertical tahs are shown with dropshadow.
   * Modified: When the last child tab is dropped just after its parent, the dragged tab becomes a next sibling of the parent.
   * Modified: Dropped tabs always become last child of the target tab.
   * Fixed: On Shiretoko 3.1b4pre, position of "new tab" button is correctly updated when many tabs are open.
   * Fixed: Ctrl-Tab correctly circulate tab focus.
 - 0.7.2009021201
   * Works on Firefox 3.1b3pre.
   * Fixed: XLinks in SVG (or others) are correctly ignored when it is clicked.
   * Fixed: The first child tab is correctly focused if the parent tab is closed.
   * Improved: You can open links from separete selections in new tabs.
 - 0.7.2008122801
   * Fixed: Buttons on the tab bar work correctly.
   * Added: ru-RU locale is available. (by L'Autour)
 - 0.7.2008120401
   * Fixed: Possibly works with [Tab History](https://addons.mozilla.org/firefox/addon/1859).
   * Fixed: Works with [Aging Tabs](https://addons.mozilla.org/firefox/addon/3542).
   * Fixed: On Shiretoko 3.1b3pre, dropping of files, links, etc. to the tab bar is correctly performed.
   * Improved: Clicks on spaces of indented tabs work as clicks on tabs. Thus, you can switch tabs by clicking screen edges in the full screen mode. If you disable this change, change the value of a secret preference `extensions.treestyletab.clickOnIndentSpaces.enabled` to `false`.
 - 0.7.2008120201
   * Fixed: Drag and drop of tabs works correctly on Minefield 3.1b3pre.
   * Fixed: Drag and drop of links works correctly on Minefield 3.1b3pre.
   * Improved: Dragging parent tab and dropping it out of the window tears off the subtree to a new window on Minefield 3.1b3pre.
   * Improved: "Open a new tab" button can be hidden by checkbox on Minefield 3.1b3pre.
   * Fixed: The checkbox for "List all tabs" button works correctly on Minefield 3.1b3pre.
   * Improved: New tabs from [SBM Counter](http://miniturbo.org/) are opened as child tabs of the current tab.
   * Fixed: Broken menu with [Multiple Tab Handler](http://piro.sakura.ne.jp/xul/_multipletab.html.en) disappeared.
 - 0.7.2008110801
   * Fixed: "Maximized" state is correctly restored on the next startup.
 - 0.7.2008110701
   * Fixed: Dropping of tabs works correctly on the blank are of the tab bar.
   * Fixed: Works on Minefield 3.1b2pre.
   * es-ES locale is updated. (by tito)
   * it-IT locale is updated. (by Godai71)
   * de-DE locale is updated. (by Andy Pillip)
 - 0.7.2008101801
   * Improved: On Minefield 3.1b2pre, tabs are moved from an window to another by drag and drop, without reloading.
   * Fixed: "Bookmark Sub Tree" feature works with Tab Mix Plus.
 - 0.7.2008101502
   * Fixed: Flashing when tab bar is automatically collapsed/expanded disappeared on Minefield 3.1b2pre.
   * Fixed: Works with [LastTab](https://addons.mozilla.org/firefox/addon/112).
 - 0.7.2008101501
   * Improved: Works on Minefield 3.1b2pre.
   * Improved: A new feature, "Bookmark this Tree" is available for tab context menu.
   * Improved: Tab indentation is automatically adjusted by tab bar width.
   * Fixed: Works with [Menu Edit](https://addons.mozilla.org/firefox/addon/710). Menu items of tab context menu are not duplicated anymore.
   * Fixed: Works with [Link Widgets](https://addons.mozilla.org/firefox/addon/2933).
   * Fixed: Works with [FireGestures](https://addons.mozilla.org/firefox/addon/6366) again.
   * Fixed: Tab indentation is correctly back after full screen mode is finished.
   * Fixed: Content area are correctly rendered after auto-hide tab bar feature is disabled.
   * Fixed: Links in web pages are correctly opened as child tabs automatically.
   * Fixed: Secondary or later windows are initialized correctly.
   * Fixed: Sub tree is correctly collapsed even if one of descendant tab is selected.
   * Fixed: The number of closed tabs in warning dialog is corrected.
   * Fixed: Sub tree structure of the current tab is correctly restored even if [Session Manager](https://addons.mozilla.org/firefox/addon/2324) is installed.
   * Updated: German locale is updated.
   * Updated: Italian locale is updated.
 - 0.7.2008062001
   * Improved: Session Management of Tab Mix Plus is supported.
   * Fixed: Tab Mix Plus can know a tab in vertical tab bar is visible or not. (If you like, you can take the old behavior back by changing `extensions.treestyletab.TMP.doNotUpdate.isTabVisible` to `true`.)
   * Fixed: Scroll position is correctly restored when a tab is closed in vertical tab bar.
 - 0.7.2008061901
   * Improved: Tab appearance specified by the current theme is available for vertical/bottom tab bar.
   * Modified: Tab appearance is changed a little.
   * Fixed: Greasemonkey 0.8 or later is supported.
   * Fixed: Keyboard shortcuts or other cases expand shrunken tab bar correctly.
   * Fixed: In vertical tab bar, it is scrolled to the selected tab after a tab is closed.
   * Fixed: Broken context menu on tabs disappeared, with the Multiple Tab Handler.
 - 0.7.2008061701
   * Improved: Now the "Auto Hide Tab Bar" feature makes tab bar shrunken, not collapsed. However you can choose the old behavior as you like. (This improvement was inspired from Zusukar's patch. Thanks!)
   * Improved: Better full zoom support on Firefox 3.
   * Improved: Better full screen support on Firefox 3.
 - 0.6.2008061601
   * Improved: Subtrees are automatically opened while drag-and-drop operations.
   * Fixed: Appearance on Mac OS X is corrected.
 - 0.6.2008050601
   * Added: Traditional Chinese locale is available. (by HkYtrewq, Thanks!)
 - 0.6.2008050101
   * Improved: Advanced settings are available for auto-hide feature of the tab bar.
   * Improved: Auto-hide of the tab bar is disabled while you drag scrollbars.
   * Improved: New tabs from GM_openInTab of Greasemonkey are opened as child tabs of the current tab.
   * Fixed: Configuration dialog works correctly with Minefield on Linux.
   * Fixed: Tree structure is kept correct when top-level tabs are reopened.
   * Fixed: Multiple bookmarks are opened as separate tabs even if Tab Mix Plus is available.
   * Fixed: Works on Firefox 3 beta5.
   * Added: German locale is available. (by Andy Pillip)
 - 0.6.2008031101
   * Fixed: Wrongly shown tab bar after keyboard shortcuts are used disappeared.
   * Modified: Tab bar is shown in half-transparent appearance.
   * Chinese locale is updated.
 - 0.6.2008030904
   * Fixed: Auto-hide works correctly on Minefield.
 - 0.6.2008030903
   * Improved: Tab bar is shown as transparent, when it is placed to left, right, or bottom and auto-hide is available.
 - 0.6.2008030902
   * Fixed: Pressing Ctrl key in a while works correctly in Linux.
   * Fixed: Wrongly shown canvas disappeared.
 - 0.6.2008030901
   * Improved: Auto show/hide of the tab bar becomes more flexible.
   * Improved: Flash on auto show/hide of the tab bar decreased.
   * Improved: New tabs opened by [FireGestures](https://addons.mozilla.org/firefox/addon/6366) become child tabs.
   * Spanish locale is available. (by tito, Thanks!)
   * Works on Minefield 3.0b5pre.
 - 0.5.2008030303
   * Fixed: Some preferences are saved its user value correctly after the addon is re-installed.
   * Fixed: Position of closeboxes in inverted rightside tabs are corrected.
 - 0.5.2008030302
   * Improved: Toolbars beside the tab bar, provided by [All-in-One Sidebar](https://addons.mozilla.org/firefox/addon/1027) with a secret preference `extensions.aios.tbx.tabbar`, are available on vertical tab bar. If you turn it to `true`, customizable toolbars are shown on/below the vertical tab bar.
 - 0.5.2008030301
   * Improved: "Auto" is available for the style of tree twisties.
   * Fixed: Works with Tab Mix Plus 0.3.6.1.
   * Fixed: Works with combination of Firefox 3 and Tab Mix Plus.
   * Fixed: Works with [FLST](https://addons.mozilla.org/firefox/addon/32) and [Tabbrowser Preferences](https://addons.mozilla.org/firefox/addon/158).
   * Added: zh-CN locale is available. (by [Fatiaomao](http://fatiaomao.yo2.cn/), Thanks!)
 - 0.5.2008022901
   * Improved: Appearance of tree twisties can be changed.
 - 0.5.2008022801
   * Improved: Children tabs inherits the color of the parent tab if [ColorfulTabs](https://addons.mozilla.org/firefox/addon/1368) is available.
   * Improved: New tabs opened by drag and drop in web pages with [Super DragAndGo](https://addons.mozilla.org/firefox/addon/137) or [Drag de Go](https://addons.mozilla.org/firefox/addon/2918) become children of the current tab automatically.
   * Improved: Auto-tree feature (like above) can be disabled completely by a secret preference `extensions.treestyletab.autoAttachNewTabsAsChildren`. If you don't want any tabs to be children automatically, you should turn it to `false`.
 - 0.5.2008022702
   * Fixed: Bookmark groups are loaded by your preference correctly on Firefox 3.
   * Fixed: New tabs from the location bar or other cases opened correctly. (it was a regression in 0.5.2008022701)
 - 0.5.2008022701
   * Improved: Now you can change the position of tab bar dynamically from context menu on tab bar.
   * Fixed: Became compatible to [Highlander](https://addons.mozilla.org/firefox/addon/4086) and [PermaTabs](https://addons.mozilla.org/ja/firefox/addon/2558) (maybe)
   * Updated: Italian locale is updated. (by Godai71.Extenzilla)
 - 0.5.2008022501
   * Fixed: A typo in en-US locale disappeared.
   * Fixed: "Fix width of tab bar" state is restored correctly on every startup.
 - 0.5.2008022402
   * Improved: Moving of tabs by drag and drop from other windows is available on Firefox 3.
 - 0.5.2008022401
   * Improved: Drag and drop actions for selection tabs are available with [Multiple Tab Handler](http://piro.sakura.ne.jp/xul/_multipletab.html.en).
   * Fixed: Drag and drop actions work correctly on Firefox 3.
 - 0.5.2008022301
   * Improved: New tabs opened from the location bar can be opened as children of the current tab even if their domains are different from the current.
   * Improved: New option to fix width of the tab bar and hide splitter is available in the context menu of the tab bar.
   * Fixed: Compatibility with some themes (iFox etc.) is improved.
   * Fixed: Double clicking on the tab bar works correctly.
 - 0.5.2008022201
   * Improved: Works on Firefox 3 beta3.
   * Fixed: Tabs opened from the bookmarks sidebar are grouped correctly.
   * Improved: UI to modify detailed settings of auto hide is available.
   * Fixed: Compatibility with multi-row tab bar of Tab Mix Plus is improved.
 - 0.5.2007120101
   * Improved: Tooltips and hover icon are updated for tree twisties in tabs.
 - 0.5.2007113001
   * Fixed: "No tab is selected" problem (which appear when there is a tree of tabs in the end edge of the tab bar, it is collapsed, the root tab of the tree is selected, and it is closed) disappeared.
 - 0.5.2007112801
   * Improved: New item "Close Children" (and middle-click on "Close this Tree") are available in the context menu on tabs.
   * Fixed: Wrongly collapsed tab which is moved from other tree by drag and drop disappeared.
   * Modified: Internal operations to move tabs and restoring tree state are rewritten.
   * Updated: Italian locale is updated. (by Godai71.Extenzilla)
 - 0.5.2007112401
   * Fixed: Broken tree of restored session disappeared.
   * Fixed: Broken tree of restoring closed tabs disappeared.
   * Fixed: Broken tree of bookmark group disappeared.
   * Fixed: Too small width of indent disappeared.
   * Fixed: Dropping is prevented correctly on descendant tabs of the dragged tab.
 - 0.5.2007111801
   * Improved: While dragging something to tabs, collapsed subtree are expanded automatically by waiting on it.
   * Fixed: "Close this Tree", "Collapse All Trees" and "Expand All Trees" work correctly.
 - 0.5.2007111702
   * Fixed: Broken tree with duplicated tabs made by Session Store API of Firefox 2 ([Multiple Tab Handler](http://piro.sakura.ne.jp/xul/_multipletab.html.en) etc.), disappeared.
 - 0.5.2007111701
   * Improved: "Collapse All Tree" and "Expand All Tree" are available in the context menu on tabs.
   * Improved: Menu items of "List all tabs" button are indented like the tree.
   * Updated: Italian locale is updated.
 - 0.5.2007111502
   * Fixed: Focus of tabs can be moved by keyboard shortcuts and so on correctly.
   * Fixed: Problem about links with `target` attribute which were wrongly loaded to both of new tab and the current tab, is corrected.
   * Fixed: Broken indent of restored tab is corrected.
   * Fixed: Broken counter of collapsed descendant tabs is corrected for reopened tabs.
 - 0.5.2007111501
   * Improved: Performance of combinations with Tab Mix Plus and [Split Browser](http://piro.sakura.ne.jp/xul/_splitbrowser.html.en) is improved.
   * Fixed: When there is only one tree and all of tabs are related to it, you can close the whole of the tree without fatal error.
   * Fixed: Structure of tabs tree are kept correctly even if uninitialized tabs are moved.
 - 0.4.2007111302
   * Fixed: Broken tree disappeared in most cases, if you use Tab Mix Plus.
 - 0.4.2007111301
   * Fixed: Invisible tabs which appears when a parent tab was closed, disappeared.
   * Improved: Works with Tab Mix Plus. (Too buggy, so you should use only with leftside or rightside tab bar.
 - 0.4.2007111001
   * Improved: Vertical tab bar can be shown/hidden automatically.
   * Improved: Grippy in the splitter of the tab bar is available on Minefield. When you click grippy, the tab bar will be collapsed quickly.
   * Improved: "List all tabs" button can be shown in the vertical tab bar.
   * Modified: Leftmost scrollbar of leftside tab bar is disabled on Firefox 3 or later, because it doesn't work anymore.
 - 0.3.2007110701
   * Fixed: Tab bar can be moved dynamically again.
   * Fixed: Wrong position of tab icons is corrected.
 - 0.3.2007110601
   * Fixed: Wrongly expanded tab bar in the leftside with leftmost scrollbar disappeared.
   * Modified: Method to invert appearance of rightside tabs is changed.
   * Added: Italian locale is available. (made by Godai71.Extenzilla)
 - 0.3.2007110501
   * Fixed: Closeboxes of tabs can be clicked even if there is leftmost scrollbar in the vertical tab bar.
 - 0.3.2007103102
   * Improved: Insertion point of new child tabs becomes customizable. New child can be inserted at the top of the sub tree as the first child, or append to the sub tree as the last child.
 - 0.3.2007103101
   * Fixed: Works with [ImgLikeOpera](https://addons.mozilla.org/firefox/addon/1672) correctly.
   * Fixed: Broken popup for selected tabs by [Multiple Tab Handler](http://piro.sakura.ne.jp/xul/_multipletab.html.en) disappeared.
 - 0.3.2007103002
   * Improved: "Close this Sub Tree" menuitem is available in the context menu on tabs even if Multiple Tab Handler is not available.
   * Fixed: Broken appeaarance of tabs in Firefox on Mac OS X disappeared.
 - 0.3.2007103001
   * Improved: When new tabs are opened from links or location bar automatically, the behavior is inverted if modifier key (Ctrl, Command or Alt) is pressed.
   * Fixed: Wrong focus of tabs, appeared when the first child tab of subtree is closed, disappeared.
 - 0.3.2007102904
   * Fixed: List of child tabs is correctly updated when a child tab is closed.
 - 0.3.2007102903
   * Fixed: Wrongly opened blank tab from "javascript:" links disappeared.
 - 0.3.2007102902
   * Fixed: The new feature to load links in new tab works correctly.
 - 0.3.2007102901
   * Improved: Any link or links to different website can be loaded in new tab automatically.
   * Fixed: New tabs are correctly opened from the location bar even if the URL is "about:" URLs.
 - 0.3.2007102701
   * Improved: New tabs can be loaded from the location bar automatically. (default: same domain =&gt; new child tab, different domain =&gt; new tab)
   * Fixed: Tree of tabs can be saved/restored by extensions like [Session Manager](https://addons.mozilla.org/firefox/addon/2324) which use session store API of Firefox 2.
   * Improved: Tree of tabs is automatically corrected if positions of tabs are modified by moveTabTo method.
 - 0.2.2007102602
   * Fixed: Count of descendant tabs are hidden correctly for expanded sub tree.
 - 0.2.2007102601
   * Improved: Sub trees of tabs in horizontal tab bar are shown with spaces, so you'll be able to understand easily which tabs are grouped or not.
   * Improved: Indent of tabs and collapse/expand of sub tree are disabled by default for horizontal tab bar.
 - 0.2.2007102501
   * Improved: Tab bar can be put on the top or below the content area.
 - 0.1.2007102401
   * Improved: Middle click on "View Image", "View Background Image", "Add Dictionary" (for spellcheck), "Subscribe Feed", and "Home" can open the result as children tab of the original tab.
   * Modified: The scrollbar of the leftside tab bar is moved to leftmost, like as [Fastladder](http://fastladder.com/).
 - 0.1.2007102301
   * Modified: Algorithm of auto-collapse-expand is modified.
 - 0.1.2007102204
   * Improved: A new command, open selection links in child tabs is available in the context menu.
   * Improved: Appearance of rightside tab bar can be inverted.
 - 0.1.2007102203
   * Improved: New tabs from a bookmark folder can be opened as a sub tree, in Minefield.
   * Improved: A new API for  `tabbrowser.loadTabs()`  is available.
 - 0.1.2007102202
   * Improved: Works on Minefield.
   * Modified: Default apparance is changed to "Mixed".
 - 0.1.2007102201
   * Improved: You can change the action when links or URL strings are dropped to existing tabs.
   * Improved: Fullscreen mode of [Autohide](http://www.krickelkrackel.de/autohide/) is supported (for leftside tab bar only)
   * Fixed: Works with [ContextMenu Extensions](http://piro.sakura.ne.jp/xul/ctxextensions/index.html.en) and [Split Browser](http://piro.sakura.ne.jp/xul/_splitbrowser.html.en).
   * Improved: APIs are available for other addons.
 - 0.1.2007102102
   * Fixed: Startup error disappeared.
   * Fixed: Tabs are moved correctly after drag and drop.
 - 0.1.2007102101
   * Released.
