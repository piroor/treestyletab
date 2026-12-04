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
  return {
    text:         element.textContent,
    title:        element.getAttribute('title'),
    classes:      Array.from(element.classList),
    scrollTop:    element.scrollTop,
    scrollTopMax: element.scrollTopMax,
    height:       rect.height,
    src:          element.getAttribute('src'),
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
