/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

// Where a tab group is placed when it is dropped. This is separated from
// commands.js to be tested without Firefox.

import { Tab, TabGroup, TreeItem } from '/common/TreeItem.js';

// A position to drop items can be given as the header of a group or the counter
// of its collapsed members instead of a tab.
export function getGroupOfPositionItem(item) {
  switch (item?.type) {
    case TreeItem.TYPE_GROUP:
    case TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER:
      return TabGroup.get(item.id);

    default:
      return null;
  }
}

// Returns { insertAfter } or { insertBefore } to move the group, or null if it
// doesn't need to be moved or there is no hint to move it: items around the
// position can be closed or removed after the drop.
//
// At most one of "droppedOn", "droppedBefore" and "droppedAfter" is given. A drop
// on a blank area of the sidebar gives only "insertBefore" and "insertAfter".
export function getPositionToMoveGroup(group, { droppedOn, droppedBefore, droppedAfter, insertBefore, insertAfter, groupId, destinationWindowId }) {
  const droppedItem = droppedOn || droppedBefore || droppedAfter;
  if (!droppedItem)
    return getPositionAroundReference(group, insertAfter || insertBefore, { placeAfter: !!insertAfter, destinationWindowId });
  // Wherever on pinned tabs a group is dropped, it is same to a drop above them.
  if (droppedItem.pinned)
    return getPositionAroundReference(group, droppedItem, { destinationWindowId });

  const onCounter = droppedItem.type == TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER;
  // above its own header, or on its own counter of collapsed members
  if ((droppedBefore || onCounter) &&
      getGroupOfPositionItem(droppedItem)?.id == group.id)
    return null;

  // A drop just above a header or just below the end of a group is already out
  // of the group, so it must not be moved away from the position.
  if (droppedBefore?.type == TreeItem.TYPE_GROUP)
    return { insertBefore: droppedBefore };
  // Like Firefox, a drop on either half of the counter of collapsed members
  // places the group below the group of the counter.
  const endingGroup = (droppedAfter || onCounter) && getGroupEndingAt(droppedItem);
  if (endingGroup) {
    const lastMember = endingGroup.$TST.lastMember;
    return lastMember ? { insertAfter: lastMember } : null;
  }

  // in the middle of another group
  const targetGroup = groupId == group.id ? null : TabGroup.get(groupId);
  if (targetGroup?.$TST.firstMember)
    return getPositionToAvoid(group, targetGroup.$TST.firstMember, targetGroup.$TST.lastMember);

  // in the middle of an ungrouped tree
  const root = droppedItem.$TST.rootTab;
  if (!targetGroup &&
      root &&
      (droppedBefore?.$TST.parent ||
       (droppedAfter?.$TST.parent &&
        droppedAfter.$TST.unsafeNextTab?.$TST.rootTab == root)))
    return getPositionToAvoid(group, root, root.$TST.lastDescendant || root);

  return getPositionOutOfTree({ insertBefore: droppedBefore, insertAfter: droppedAfter });
}

function getPositionAroundReference(group, reference, { placeAfter = false, destinationWindowId }) {
  // A group cannot be pinned nor placed among pinned tabs.
  if (reference?.pinned) {
    const firstUnpinnedTab = Tab.getFirstUnpinnedTab(destinationWindowId);
    placeAfter = !firstUnpinnedTab;
    reference = firstUnpinnedTab || Tab.getLastPinnedTab(destinationWindowId);
  }
  const neighborGroup = getGroupOfPositionItem(reference) || TabGroup.get(reference?.groupId);
  if (neighborGroup?.id == group.id) // already placed at the position
    return null;
  // don't insert the group into another group
  return getPositionOutOfTree(placeAfter ?
    { insertAfter: neighborGroup?.$TST.lastMember || reference } :
    { insertBefore: neighborGroup?.$TST.firstMember || reference });
}

// Moves the group to the far side of the target to be avoided. Indices of
// different windows cannot be compared, so a group of another window is placed
// above the target like on the tab bar of Firefox.
function getPositionToAvoid(group, firstTab, lastTab) {
  return group.windowId == firstTab.windowId && group.$TST.firstMember.index < firstTab.index ?
    { insertAfter: lastTab } :
    { insertBefore: firstTab };
}

function getPositionOutOfTree({ insertBefore, insertAfter }) {
  if (insertAfter)
    return { insertAfter: insertAfter.groupId == -1 && insertAfter.$TST.rootTab.$TST.lastDescendant || insertAfter };
  if (insertBefore)
    return { insertBefore: insertBefore.groupId == -1 ? insertBefore.$TST.rootTab : insertBefore };
  return null;
}

// The group ending just below the item, including its tabs hidden in a
// collapsed tree or a split view.
function getGroupEndingAt(item) {
  if (item.type == TreeItem.TYPE_GROUP_COLLAPSED_MEMBERS_COUNTER)
    return getGroupOfPositionItem(item);

  if (item.type != TreeItem.TYPE_TAB || item.groupId == -1)
    return null;

  // Only the active tab of a collapsed group is visible, and it is followed by
  // the counter, so nothing of the group can be placed below it.
  const group = TabGroup.get(item.groupId);
  if (!group) // it is removed, but the tab is not updated yet
    return null;
  if (group.collapsed)
    return group;

  const lastDescendant = item.$TST.subtreeCollapsed && item.$TST.lastDescendant || item;
  const lastTab = lastDescendant.$TST.subSplitViewTab || lastDescendant;
  return lastTab.$TST.nextTab?.groupId == item.groupId ? null : group;
}
