/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

// Operations on elements of a page. They are used by the test only module in the
// addon, and also sent to pages as source codes via Marionette, so each function
// must be self-contained.

// inspects an element, and dispatches events to it
export function inspectElement(view, { selector, shadow, events }) {
  let element = view.document.querySelector(selector);
  if (element && shadow)
    element = (element.shadowRoot || element.openOrClosedShadowRoot)?.querySelector(shadow);
  if (!element)
    return null;
  const rect = element.getBoundingClientRect();
  const center = { clientX: rect.left + (rect.width / 2), clientY: rect.top + (rect.height / 2) };
  for (const { type, init } of events || []) {
    const EventClass = type == 'wheel' ? view.WheelEvent : view.MouseEvent;
    element.dispatchEvent(new EventClass(type, { bubbles: true, cancelable: true, composed: true, view, detail: 1, ...center, ...init }));
  }
  // false if the element is covered by another one or scrolled out
  const topmost = view.document.elementFromPoint(center.clientX, center.clientY);
  return {
    reachable:    !!topmost && element.contains(topmost),
    text:         element.textContent,
    title:        element.getAttribute('title'),
    classes:      Array.from(element.classList),
    scrollTop:    element.scrollTop,
    scrollTopMax: element.scrollTopMax,
    height:       rect.height,
    src:          element.getAttribute('src'),
    attributes:   Object.fromEntries(Array.from(element.attributes, attribute => [attribute.name, attribute.value])),
    style:        element.getAttribute('style'),
    center:       { x: center.clientX, y: center.clientY },
  };
}

// Starts dragging of an element with a synthesized event, and returns data set
// to the drag session.
export function dragElement(view, { selector, shadow, init }) {
  let element = view.document.querySelector(selector);
  if (shadow)
    element = (element.shadowRoot || element.openOrClosedShadowRoot).querySelector(shadow);
  const dataTransfer = new view.DataTransfer();
  element.dispatchEvent(new view.DragEvent('dragstart', { bubbles: true, cancelable: true, composed: true, view, dataTransfer, ...init }));
  return Object.fromEntries(Array.from(dataTransfer.types, type => [type, dataTransfer.getData(type)]));
}

// Drags an element and drops it on another one, with synthesized events. "at" is
// the vertical position in the destination, as a ratio of its height. Without
// "from", data given as "data" is dragged from outside. With "outside", the
// source is dropped on outside of the window. "hover" is a place to keep dragging
// over before the drop, like to show a drop area which appears with a delay.
// Events are separated by waits like actual operations, because TST records the
// state of dragging with a delay.
export async function dragAndDrop(view, { from, to, at = 0.5, atX = 0.5, data = {}, internalData, dropEffect = 'move', outside = false, hover, init = {} }) {
  const source = from && view.document.querySelector(from);
  const dataTransfer = new view.DataTransfer();
  for (const [type, value] of Object.entries(data)) {
    dataTransfer.setData(type, value);
  }
  // Data of internal types of Firefox cannot be set by pages.
  if (internalData)
    Object.defineProperties(dataTransfer, {
      types:   { get: () => Object.keys(internalData) },
      getData: { value: type => internalData[type] || '' },
    });
  const pointOf = (element, x, y) => {
    const rect = element.getBoundingClientRect();
    return { clientX: rect.left + (rect.width * x), clientY: rect.top + (rect.height * y) };
  };
  const dispatch = (element, type, position = {}) => {
    const event = new view.DragEvent(type, { bubbles: true, cancelable: true, composed: true, view, dataTransfer, ...position, ...init });
    element.dispatchEvent(event);
    return event;
  };
  if (source)
    dispatch(source, 'dragstart');
  if (hover) {
    const element = view.document.querySelector(hover.to);
    dataTransfer.dropEffect = dropEffect;
    dispatch(element, 'dragenter', pointOf(element, 0.5, hover.at));
    dispatch(element, 'dragover', pointOf(element, 0.5, hover.at));
    await new view.Promise(resolve => view.setTimeout(resolve, hover.duration));
  }
  if (outside) {
    // nothing is entered, and dragging ends far from the window
    await new view.Promise(resolve => view.setTimeout(resolve, 200));
    dataTransfer.dropEffect = dropEffect;
    dispatch(source, 'dragend', { screenX: 5000, screenY: 5000 });
    return null;
  }
  // found after hovering, because it can appear by that
  const destination = view.document.querySelector(to);
  let point = pointOf(destination, atX, at);
  dataTransfer.dropEffect = dropEffect;
  dispatch(destination, 'dragenter', point);
  const enterDropEffect = dataTransfer.dropEffect;
  // Firefox initializes the drop effect for each event
  dataTransfer.dropEffect = dropEffect;
  const wait = () => new view.Promise(resolve => view.setTimeout(resolve, 200));
  const over = dispatch(destination, 'dragover', point);
  const result = {
    accepted:   over.defaultPrevented,
    enterDropEffect,
    dropEffect: dataTransfer.dropEffect,
  };
  await wait();
  // The target can be moved by the automatic scrolling around edges of the
  // sidebar. Firefox notifies "dragover" continuously, so follow it until it
  // stops.
  for (let i = 0; ; i++) {
    const newPoint = pointOf(destination, atX, at);
    if (newPoint.clientX == point.clientX && newPoint.clientY == point.clientY)
      break;
    if (i == 50)
      throw new Error(`the drop target doesn't stop moving: ${to}`);
    point = newPoint;
    dataTransfer.dropEffect = dropEffect;
    dispatch(destination, 'dragover', point);
    await wait();
  }
  // where the drop position is indicated, like "tab:before"
  result.dropPositions = Array.from(view.document.querySelectorAll('tab-item[data-drop-position]'),
                                    element => `${element.getAttribute('type')}:${element.getAttribute('data-drop-position')}`);
  dispatch(destination, 'drop', point);
  await wait();
  if (source)
    dispatch(source, 'dragend', point);
  return result;
}
