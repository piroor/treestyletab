/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/
'use strict';

import {
  log as internalLogger,
  configs,
  stack,
} from './common.js';
import * as Constants from './constants.js';
import * as SidebarConnection from './sidebar-connection.js';

import { TreeItem } from './TreeItem.js';

function log(...args) {
  internalLogger('common/tree-behavior', ...args);
}

export function getParentTabOperationBehavior(tab, { context, byInternalOperation, keepDescendants, keepDescendantsBehavior, parent, windowId } = {}) {
  const sidebarVisible = SidebarConnection.isInitialized() ? ((windowId || tab) && SidebarConnection.isOpen(windowId || tab.windowId)) : true;
  log('getParentTabOperationBehavior ', tab, { byInternalOperation, keepDescendants, keepDescendantsBehavior, parent, sidebarVisible, stack: stack() });

  let behavior;
  if (keepDescendants &&
      Constants.kPARENT_TAB_OPERATION_BEHAVIORS.has(keepDescendantsBehavior)) {
    behavior = keepDescendantsBehavior;
  }
  else {
    // strategy: https://github.com/piroor/treestyletab/issues/2860#issuecomment-820622273
    switch (configs.parentTabOperationBehaviorMode) {
      case Constants.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CONSISTENT:
        log(' => kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CONSISTENT');
        if (context == Constants.kPARENT_TAB_OPERATION_CONTEXT_MOVE) {
          behavior = Constants.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE;
        }
        else {
          behavior = tab.$TST.subtreeCollapsed ?
            Constants.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE :
            configs.closeParentBehavior_insideSidebar_expanded;
        }
        break;
      default:
      case Constants.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_PARALLEL:
        log(' => kPARENT_TAB_OPERATION_BEHAVIOR_MODE_PARALLEL');
        if (context == Constants.kPARENT_TAB_OPERATION_CONTEXT_MOVE) {
          behavior = byInternalOperation ?
            Constants.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE :
            configs.moveParentBehavior_outsideSidebar_expanded;
        }
        else {
          behavior = byInternalOperation ?
            (tab.$TST.subtreeCollapsed ?
              Constants.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE :
              configs.closeParentBehavior_insideSidebar_expanded) :
            configs.closeParentBehavior_outsideSidebar_expanded;
        }
        break;
      case Constants.kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CUSTOM: // kPARENT_TAB_BEHAVIOR_ONLY_ON_SIDEBAR
        log(' => kPARENT_TAB_OPERATION_BEHAVIOR_MODE_CUSTOM');
        if (context == Constants.kPARENT_TAB_OPERATION_CONTEXT_MOVE) {
          behavior = byInternalOperation ?
            Constants.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE :
            sidebarVisible ?
              (tab.$TST.subtreeCollapsed ?
                configs.moveParentBehavior_outsideSidebar_collapsed :
                configs.moveParentBehavior_outsideSidebar_expanded) :
              (tab.$TST.subtreeCollapsed ?
                configs.moveParentBehavior_noSidebar_collapsed :
                configs.moveParentBehavior_noSidebar_expanded);
        }
        else {
          behavior = byInternalOperation ?
            (tab.$TST.subtreeCollapsed ?
              Constants.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE :
              configs.closeParentBehavior_insideSidebar_expanded) :
            sidebarVisible ?
              (tab.$TST.subtreeCollapsed ?
                configs.closeParentBehavior_outsideSidebar_collapsed :
                configs.closeParentBehavior_outsideSidebar_expanded) :
              (tab.$TST.subtreeCollapsed ?
                configs.closeParentBehavior_noSidebar_collapsed :
                configs.closeParentBehavior_noSidebar_expanded);
        }
        break;
    }
  }
  const parentTab = parent || tab.$TST.parent;

  log(' => behavior: ', behavior);

  const replacedParentCount = tab?.$TST?.replacedParentGroupTabCount;
  if (behavior == Constants.kPARENT_TAB_OPERATION_BEHAVIOR_REPLACE_WITH_GROUP_TAB &&
      configs.closeParentBehavior_replaceWithGroup_thresholdToPrevent >= 0 &&
      replacedParentCount &&
      replacedParentCount >= configs.closeParentBehavior_replaceWithGroup_thresholdToPrevent) {
    behavior = Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_INTELLIGENTLY;
    log(' => the group tab is already replaced parent, fallback to kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_INTELLIGENTLY');
  }

  if (behavior == Constants.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE &&
      keepDescendants) {
    behavior = Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_INTELLIGENTLY;
    log(' => keepDescendants behavior, fallback to kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_INTELLIGENTLY');
  }

  if (behavior == Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_INTELLIGENTLY) {
    behavior = parentTab ? Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_ALL_CHILDREN : Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD;
    log(' => intelligent behavior: ', behavior);
  }

  // Promote all children to upper level, if this is the last child of the parent.
  // This is similar to "taking by representation".
  if (behavior == Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_FIRST_CHILD &&
      parentTab &&
      parentTab.$TST.childIds.length == 1 &&
      configs.promoteAllChildrenWhenClosedParentIsLastChild) {
    behavior = Constants.kPARENT_TAB_OPERATION_BEHAVIOR_PROMOTE_ALL_CHILDREN;
    log(' => blast child ehavior: ', behavior);
  }

  return behavior;
}

export function getClosingTabsFromParent(tab, removeInfo = {}) {
  log('getClosingTabsFromParent: ', tab, removeInfo);
  if (tab?.type == TreeItem.TYPE_GROUP) {
    return tab.$TST.members;
  }
  const closeParentBehavior = getParentTabOperationBehavior(tab, {
    ...removeInfo,
    context: Constants.kPARENT_TAB_OPERATION_CONTEXT_CLOSE,
  });
  log('getClosingTabsFromParent: closeParentBehavior ', closeParentBehavior);
  if (closeParentBehavior != Constants.kPARENT_TAB_OPERATION_BEHAVIOR_ENTIRE_TREE)
    return [tab];
  return [tab].concat(tab.$TST.descendants);
}

export function calculateReferenceItemsFromInsertionPosition(
  item,
  { context, insertBefore, insertAfter } = {}
) {
  let firstItem = (Array.isArray(item) ? item[0] : item) || item;
  let lastItem  = (Array.isArray(item) ? item[item.length - 1] : item) || item;
  firstItem = firstItem?.type == TreeItem.TYPE_GROUP && firstItem.$TST?.nativeTabGroup || firstItem;
  lastItem = lastItem?.type == TreeItem.TYPE_GROUP && lastItem?.$TST?.nativeTabGroup?.collapsed && lastItem?.$TST?.nativeTabGroup || lastItem;
  insertBefore = insertBefore?.$TST.mainSplitViewTab || insertBefore;
  insertAfter  = insertAfter?.$TST.subSplitViewTab || insertAfter;
  log('calculateReferenceItemsFromInsertionPosition ', {
    firstItem:    firstItem?.id,
    lastItem:     lastItem?.id,
    insertBefore: insertBefore?.id,
    insertAfter:  insertAfter?.id
  });
  if (insertBefore) {
    /* strategy for moved case
         +------------------ CASE 1 ---------------------------
         |     <= detach from parent, and move
         |[TARGET  ]
         +------------------ CASE 2 ---------------------------
         |  [      ]
         |     <= attach to the parent of the target, and move
         |[TARGET  ]
         +------------------ CASE 3 ---------------------------
         |[        ]
         |     <= attach to the parent of the target, and move
         |[TARGET  ]
         +------------------ CASE 4 ---------------------------
         |[        ]
         |     <= attach to the parent of the target (previous item), and move
         |  [TARGET]
         +-----------------------------------------------------
    */
    /* strategy for shown case
         +------------------ CASE 5 ---------------------------
         |     <= detach from parent, and move
         |[TARGET  ]
         +------------------ CASE 6 ---------------------------
         |  [      ]
         |     <= if the inserted item has a parent and it is not the parent of the target, attach to the parent of the target. Otherwise keep inserted as a root.
         |[TARGET  ]
         +------------------ CASE 7 ---------------------------
         |[        ]
         |     <= attach to the parent of the target, and move
         |[TARGET  ]
         +------------------ CASE 8 ---------------------------
         |[        ]
         |     <= attach to the parent of the target (previous item), and move
         |  [TARGET]
         +-----------------------------------------------------
    */
    if (insertBefore.type == TreeItem.TYPE_GROUP) {
      log('calculateReferenceItemsFromInsertionPosition: from insertBefore, special case for a group item');
      return sanitizeReferenceTabsForSplitView({
        insertBefore,
      });
    }
    let prevItem = insertBefore &&
      (configs.fixupTreeOnTabVisibilityChanged ?
        insertBefore.$TST.nearestVisiblePrecedingTab :
        insertBefore.$TST.unsafeNearestExpandedPrecedingTab);
    if (prevItem == lastItem) // failsafe
      prevItem = !firstItem ? null :
        configs.fixupTreeOnTabVisibilityChanged ?
          firstItem?.$TST.nearestVisiblePrecedingTab :
          firstItem?.$TST.unsafeNearestExpandedPrecedingTab;
    if (!prevItem) {
      log('calculateReferenceItemsFromInsertionPosition: from insertBefore, CASE 1/5');
      return sanitizeReferenceTabsForSplitView({
        insertBefore,
      });
    }
    else {
      const prevLevel   = Number(prevItem?.$TST?.getAttribute(Constants.kLEVEL) || 0);
      const targetLevel = Number(insertBefore?.$TST?.getAttribute(Constants.kLEVEL) || 0);
      log('calculateReferenceItemsFromInsertionPosition: prevLevel = ', prevLevel, ', targetLevel = ', targetLevel);
      let parent = null;
      if (!firstItem || firstItem?.type == TreeItem.TYPE_TAB) {
        if (prevLevel < targetLevel) {
          if (context == Constants.kINSERTION_CONTEXT_MOVED) {
            log('calculateReferenceItemsFromInsertionPosition: from insertBefore, CASE 4, prevItem = ', prevItem);
            parent = prevItem;
          }
          else {
            log('calculateReferenceItemsFromInsertionPosition: from insertBefore, CASE 8, prevItem = ', prevItem);
            parent = (firstItem?.$TST?.parent != prevItem) ? prevItem : null;
          }
        }
        else {
          const possibleParent = insertBefore?.$TST?.parent;
          if (context == Constants.kINSERTION_CONTEXT_MOVED || prevLevel == targetLevel) {
            log('calculateReferenceItemsFromInsertionPosition: from insertBefore, CASE 2/3/7');
            parent = possibleParent;
          }
          else {
            log('calculateReferenceItemsFromInsertionPosition: from insertBefore, CASE 6');
            parent = firstItem?.$TST?.parent != possibleParent && possibleParent || firstItem?.$TST?.parent;
          }
        }
      }
      const result = sanitizeReferenceTabsForSplitView({
        parent,
        insertAfter: prevItem,
        insertBefore
      });
      log(' => ', result);
      return result;
    }
  }
  if (insertAfter) {
    /* strategy for moved case
         +------------------ CASE 1 ---------------------------
         |[TARGET  ]
         |     <= if the target has a parent, attach to it and and move
         +------------------ CASE 2 ---------------------------
         |  [TARGET]
         |     <= attach to the parent of the target, and move
         |[        ]
         +------------------ CASE 3 ---------------------------
         |[TARGET  ]
         |     <= attach to the parent of the target, and move
         |[        ]
         +------------------ CASE 4 ---------------------------
         |[TARGET  ]
         |     <= attach to the target, and move
         |  [      ]
         +-----------------------------------------------------
    */
    /* strategy for shown case
         +------------------ CASE 5 ---------------------------
         |[TARGET  ]
         |     <= if the inserted item has a parent, detach. Otherwise keep inserted as a root.
         +------------------ CASE 6 ---------------------------
         |  [TARGET]
         |     <= if the inserted item has a parent and it is not the parent of the next item, attach to the parent of the target. Otherwise attach to the parent of the next item.
         |[        ]
         +------------------ CASE 7 ---------------------------
         |[TARGET  ]
         |     <= attach to the parent of the target, and move
         |[        ]
         +------------------ CASE 8 ---------------------------
         |[TARGET  ]
         |     <= attach to the target, and move
         |  [      ]
         +-----------------------------------------------------
    */
    // We need to refer unsafeNearestExpandedFollowingTab instead of a visible item, to avoid
    // placing the item after hidden items (it is too far from the target).
    let unsafeNextItem = insertAfter?.$TST?.unsafeNearestExpandedFollowingTab;
    if (firstItem && unsafeNextItem == firstItem) // failsafe
      unsafeNextItem = lastItem?.$TST?.unsafeNearestExpandedFollowingTab;
    let nextItem = insertAfter &&
      (configs.fixupTreeOnTabVisibilityChanged ?
        insertAfter.$TST?.nearestVisibleFollowingTab :
        unsafeNextItem);
    if (firstItem && nextItem == firstItem) // failsafe
      nextItem = configs.fixupTreeOnTabVisibilityChanged ?
        lastItem?.$TST?.nearestVisibleFollowingTab :
        unsafeNextItem;
    if (!nextItem) {
      let result;
      if (context == Constants.kINSERTION_CONTEXT_MOVED) {
        log('calculateReferenceItemsFromInsertionPosition: from insertAfter, CASE 1');
        result = sanitizeReferenceTabsForSplitView({
          parent:       insertAfter?.$TST?.parent,
          insertBefore: unsafeNextItem,
          insertAfter
        });
      }
      else {
        log('calculateReferenceItemsFromInsertionPosition: from insertAfter, CASE 5');
        result = sanitizeReferenceTabsForSplitView({
          parent:       firstItem?.$TST?.parent && insertAfter?.$TST?.parent,
          insertBefore: unsafeNextItem,
          insertAfter
        });
      }
      log(' => ', result);
      return result;
    }
    else {
      const targetLevel = Number(insertAfter?.$TST?.getAttribute(Constants.kLEVEL) || 0);
      const nextLevel   = Number(nextItem?.$TST?.getAttribute(Constants.kLEVEL) || 0);
      log('calculateReferenceItemsFromInsertionPosition: targetLevel = ', targetLevel, ', nextLevel = ', nextLevel);
      let parent = null;
      if (!firstItem || firstItem?.type == TreeItem.TYPE_TAB) {
        if (targetLevel < nextLevel) {
          log('calculateReferenceItemsFromInsertionPosition: from insertAfter, CASE 4/8');
          parent = insertAfter;
        }
        else  {
          const possibleParent = insertAfter?.$TST?.parent;
          if (context == Constants.kINSERTION_CONTEXT_MOVED || targetLevel == nextLevel) {
            log('calculateReferenceItemsFromInsertionPosition: from insertAfter, CASE 2/3/7');
            parent = possibleParent;
          }
          else {
            log('calculateReferenceItemsFromInsertionPosition: from insertAfter, CASE 6');
            parent = firstItem?.$TST?.parent != possibleParent && possibleParent || firstItem?.$TST.parent;
          }
        }
      }
      const result = sanitizeReferenceTabsForSplitView({
        parent,
        insertBefore: unsafeNextItem || nextItem,
        insertAfter
      });
      log(' => ', result);
      return result;
    }
  }
  throw new Error('calculateReferenceItemsFromInsertionPosition requires one of insertBefore or insertAfter parameter!');
}

export function sanitizeReferenceTabsForSplitView({ parent, insertBefore, insertAfter }) {
  parent = parent === undefined ? undefined :
    (parent?.$TST.mainSplitViewTab || parent);
  insertBefore = insertBefore === undefined ? undefined :
    (insertBefore?.$TST.mainSplitViewTab || insertBefore);
  insertAfter = insertAfter === undefined ? undefined :
    (insertAfter?.$TST.subSplitViewTab || insertAfter);

  if (insertAfter &&
      ((parent &&
        insertBefore == parent) ||
       (insertBefore &&
        insertBefore == insertAfter?.$TST.mainSplitViewTab)))
    insertBefore = parent?.$TST.firstChild;

  const sanitized = {};
  if (parent !== undefined)
    sanitized.parent = parent;
  if (insertBefore !== undefined)
    sanitized.insertBefore = insertBefore;
  if (insertAfter !== undefined)
    sanitized.insertAfter = insertAfter;

  return sanitized;
}


export const STRUCTURE_NO_PARENT = -1;
export const STRUCTURE_KEEP_PARENT = -2;

// Removes items of a structure for tabs which don't exist, like failed to be
// opened. Their descendants are attached to the nearest left ancestors.
export function removeItemsFromTreeStructure(treeStructure, isRemoved) {
  const result = [];
  let tree = []; // items of the current tree, at positions pointed by parents
  let newTreeSize = 0;
  for (const [index, item] of treeStructure.entries()) {
    let parent = typeof item == 'number' ? item : item.parent; // legacy format or not
    if (parent < 0)
      tree = [];
    while (parent >= 0 && tree[parent]?.position === null) {
      parent = tree[parent].parent;
    }
    const entry = { parent, position: null }; // position in the new tree
    tree.push(entry);
    if (isRemoved(index))
      continue;
    if (parent < 0)
      newTreeSize = 0;
    entry.position = newTreeSize++;
    const newParent = parent < 0 ? parent : (tree[parent]?.position ?? STRUCTURE_NO_PARENT);
    result.push(typeof item == 'number' ? newParent : { ...item, parent: newParent });
  }
  return result;
}

// Drops relations which cannot be kept with the order of items: a subtree must
// be contiguous, so a parent must be the previous item or one of its ancestors.
function dropRelationsBreakingOrder(parents) {
  for (let index = 1; index < parents.length; index++) {
    if (parents[index] < 0)
      continue;
    let ancestor = index - 1;
    while (ancestor > parents[index]) {
      ancestor = parents[ancestor];
    }
    if (ancestor != parents[index])
      parents[index] = STRUCTURE_NO_PARENT;
  }
  return parents;
}

// With "onlyValidInOrder" the structure is one of a valid tree of tabs placed in
// the given order, even if they are not in the order of their tree.
export function getTreeStructureFromTabs(tabs, { full, keepParentOfRootTabs, onlyValidInOrder } = {}) {
  if (!tabs || !tabs.length)
    return [];

  /* this returns...
    [A]     => STRUCTURE_NO_PARENT (parent is not in this tree)
      [B]   => 0 (parent is 1st item in this tree)
      [C]   => 0 (parent is 1st item in this tree)
        [D] => 2 (parent is 2nd in this tree)
    [E]     => STRUCTURE_NO_PARENT (parent is not in this tree, and this creates another tree)
      [F]   => 0 (parent is 1st item in this another tree)
  */
  const tabIds = tabs.map(tab => tab.id);
  let parents = tabs.map((tab, index) => {
    const parentId = tab.$TST.parentId;
    let indexInGivenTabs = parentId ? tabIds.indexOf(parentId) : STRUCTURE_NO_PARENT ;
    // Some members of a tree can be given without others. Then a tab belongs
    // to the nearest ancestor included in them. But closed tabs to be restored
    // must keep their own parent left unclosed, not a farther ancestor.
    if (parentId &&
        indexInGivenTabs < 0 &&
        !keepParentOfRootTabs) {
      const ancestor = tab.$TST.ancestors.find(ancestor => tabIds.includes(ancestor.id));
      indexInGivenTabs = ancestor ? tabIds.indexOf(ancestor.id) : STRUCTURE_NO_PARENT;
    }
    return indexInGivenTabs >= index ? STRUCTURE_NO_PARENT : indexInGivenTabs ;
  });
  if (onlyValidInOrder)
    parents = dropRelationsBreakingOrder(parents);
  return cleanUpTreeStructureArray(parents, STRUCTURE_NO_PARENT).map((parentIndex, index) => {
    if (parentIndex == STRUCTURE_NO_PARENT &&
        keepParentOfRootTabs)
      parentIndex = STRUCTURE_KEEP_PARENT;
    const tab = tabs[index];
    const item = {
      id:        tab.$TST.uniqueId.id,
      parent:    parentIndex,
      collapsed: tab.$TST.subtreeCollapsed
    };
    if (full) {
      item.title  = tab.title;
      item.url    = tab.url;
      item.pinned = tab.pinned;
      item.originalId = tab.id;
      // nearest first
      item.ancestors = tab.$TST.ancestors.map(ancestor => ancestor.$TST.uniqueId.id);
    }
    return item;
  });
}
function cleanUpTreeStructureArray(treeStructure, defaultParent) {
  let offset = 0;
  treeStructure = treeStructure
    .map((position, index) => {
      return (position == index) ? STRUCTURE_NO_PARENT : position ;
    })
    .map((position, index) => {
      if (position == STRUCTURE_NO_PARENT) {
        offset = index;
        return position;
      }
      return position - offset;
    });

  /* The final step, this validates all of values.
     Smaller than STRUCTURE_NO_PARENT is invalid, so it becomes to STRUCTURE_NO_PARENT. */
  treeStructure = treeStructure.map(index => {
    return index < STRUCTURE_NO_PARENT ? defaultParent : index ;
  });
  return treeStructure;
}
