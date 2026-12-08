/*
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
*/

import {
  watchOverflowStateChange,
} from '/common/common.js';
import * as Constants from '/common/constants.js';

export const kTREE_ITEM_LABEL_ELEMENT_NAME = 'tab-label';

const KLABEL_CLASS_NAME   = 'label';
const kCONTENT_CLASS_NAME = `${KLABEL_CLASS_NAME}-content`;

const kATTR_NAME_VALUE = 'value';

//****************************************************************************
// isRTL https://github.com/kavirajk/isRTL
// The MIT License (MIT)
// Copyright (c) 2013 dhilipsiva
const rtlChars = [
  /* arabic ranges*/
  '\u0600-\u06FF',
  '\u0750-\u077F',
  '\uFB50-\uFDFF',
  '\uFE70-\uFEFF',
  /* hebrew range*/
  '\u05D0-\u05FF'
].join('');

const reRTL = new RegExp(`[${rtlChars}]`, 'g');

function isRTL(text) {
  if (!text)
    return false;
  if (/^\s*\u200f[^\u200e]/.test(text)) // title starting with right-to-left-mark
    return true;
  const textCount = text.replace(/[0-9\s\\\/.,\-+="']/g, '').length; // remove multilingual characters from count
  const rtlCount  = (text.match(reRTL) || []).length;
  return rtlCount >= (textCount - rtlCount) && textCount > 0;
};
//****************************************************************************

export class TreeItemLabelElement extends HTMLElement {
  static define() {
    window.customElements.define(kTREE_ITEM_LABEL_ELEMENT_NAME, TreeItemLabelElement);
  }

  static get observedAttributes() {
    return [kATTR_NAME_VALUE];
  }

  constructor() {
    super();

    // We should initialize private properties with blank value for better performance with a fixed shape.
    this.__unwatch     = null;
    this._throttled    = false;
    this._overflowUpdateReserved = false;
  }

  connectedCallback() {
    this.setAttribute('role', 'button');

    if (this.initialized) {
      this._startListening();
      this.applyAttributes();
      this.updateTextContent();
      return;
    }

    // I ensure to call these operations only once conservatively because:
    //  * If we do these operations in a constructor of this class, Gecko throws `NotSupportedError: Operation is not supported`.
    //    * I'm not familiar with details of the spec, but this is not Gecko's bug.
    //      See https://dom.spec.whatwg.org/#concept-create-element
    //      "6. If result has children, then throw a "NotSupportedError" DOMException."
    //  * `connectedCallback()` may be called multiple times by append/remove operations.
    //
    // FIXME:
    //  Ideally, these descendants should be in a shadow tree. Thus I don't change these elements to custom elements.
    //  However, I hesitate to do it at this moment for these reasons.
    //  If we move these to shadow tree,
    //    * We need to rewrite some of our styles.
    //      * This means we would need to move almost all CSS code into this file as a string.
    //    * I'm not sure whether we should require [CSS Shadow Parts](https://bugzilla.mozilla.org/show_bug.cgi?id=1559074).
    //      * I suspect we can resolve almost all problems by using CSS Custom Properties.

    // We preserve this class for backward compatibility with other addons.
    this.classList.add(KLABEL_CLASS_NAME);

    const content = this.appendChild(document.createElement('span'));
    content.classList.add(kCONTENT_CLASS_NAME);

    this._startListening();
    this.applyAttributes();
    this.updateTextContent();
  }

  disconnectedCallback() {
    this._overflowChangeListeners.clear();
    this._endListening();
    this.$owner = null;
    this._throttled = false;
  }

  get owner() {
    // Don't find it with the attribute of the tab ID, because this element
    // itself also has the attribute.
    return this.$owner ||= this.closest('tab-item')?.raw;
  }

  get initialized() {
    return !!this._content;
  }

  attributeChangedCallback(name, oldValue, newValue, _namespace) {
    if (oldValue === newValue) {
      return;
    }

    switch (name) {
      case kATTR_NAME_VALUE:
        this.updateTextContent();
        break;

      default:
        throw new RangeError(`Handling \`${name}\` attribute has not been defined.`);
    }
  }

  applyAttributes() {
    // for convenience on customization with custom user styles
    this._content.setAttribute(Constants.kAPI_TAB_ID, this.getAttribute(Constants.kAPI_TAB_ID));
    this._content.setAttribute(Constants.kAPI_WINDOW_ID, this.getAttribute(Constants.kAPI_WINDOW_ID));
    this._content.dataset.index = this.dataset.index;
  }

  updateTextContent() {
    const content = this._content;
    if (!content)
      return;

    content.textContent = this.getAttribute(kATTR_NAME_VALUE) || '';
    this.classList.toggle('rtl', isRTL(content.textContent));

    if (this._throttled)
      return;

    this._throttled = true;
    window.requestAnimationFrame(() => {
      this._throttled = false;
      // The state must be updated here, because changes of the text don't
      // change the size of this element and ResizeObserver won't notify them.
      this.invalidateOverflow();
      this.updateOverflow();
      if (!this.checkVisibility({ visibilityProperty: false, opacityProperty: false }))
        return;
      // Don't touch offsetWidth if not needed - touching it will trigger indent animation unexpectedly
      window.requestAnimationFrame(() => {
        if (!this.closest('body')) // already detached from document!
          return;
        this.closest('tab-item[type="group"]')?.style.setProperty('--tab-label-width', `${content.offsetWidth}px`);
      });
    });
  }

  updateOverflow() {
    // Accessing the real size of the element triggers layouting and hurts performance,
    // like https://github.com/piroor/treestyletab/issues/3477 .
    // So we need to throttle the process for better performance.
    // This must be a flag of each instance, otherwise only one of labels
    // updated at the same time is processed.
    if (this._overflowUpdateReserved)
      return;
    this._overflowUpdateReserved = true;
    window.requestAnimationFrame(() => {
      this._overflowUpdateReserved = false;
      if (!this.closest('body')) // already detached from document!
        return;
      if (!this.checkVisibility({ visibilityProperty: false, opacityProperty: false }))
        return;
      const tab = this.owner;
      // This must be a boolean value, otherwise "classList.toggle()" flips the
      // class for "undefined".
      const overflow = !!tab && !tab.pinned && this._content.offsetWidth > this.offsetWidth;
      this.classList.toggle('overflow', overflow);
      // Don't touch offsetWidth if not needed - touching it will trigger indent animation unexpectedly
      this.closest('tab-item[type="group"]')?.style.setProperty('--tab-label-width', `${this._content.offsetWidth}px`);
    });
  }

  invalidateOverflow() {
    this._overflowUpdateReserved = false;
  }

  get _content() {
    return this.querySelector(`.${kCONTENT_CLASS_NAME}`);
  }

  get value() {
    return this.getAttribute(kATTR_NAME_VALUE);
  }
  set value(value) {
    this.setAttribute(kATTR_NAME_VALUE, value);
  }

  get overflow() {
    return this.classList.contains('overflow');
  }

  _startListening() {
    if (this.__unwatch)
      return;

    // Accessing the real size of the element triggers layouting and hurts performance,
    // like https://github.com/piroor/treestyletab/issues/3557 .
    // So we need to throttle the process for better performance.
    if (this._startListening_invoked)
      return;
    this._startListening_invoked = window.requestAnimationFrame(() => {
      this._startListening_invoked = null;
      if (!this.closest('body')) // already detached from document!
        return;
      this.__unwatch     = watchOverflowStateChange({
        target:      this,
        horizontal:  true,
        onOverflow:  this._onOverflow.bind(this),
        onUnderflow: this._onUnderflow.bind(this),
      });
    });
  }

  _endListening() {
    if (this._startListening_invoked) {
      window.cancelAnimationFrame(this._startListening_invoked);
      this._startListening_invoked = null;
    }
    if (!this.__unwatch)
      return;
    this.__unwatch();
    this.__unwatch = null;
  }

  _onOverflow() {
    this.classList.add('overflow');
    for (const listener of this._overflowChangeListeners) {
      listener();
    }
  }

  _onUnderflow() {
    this.classList.remove('overflow');
    for (const listener of this._overflowChangeListeners) {
      listener();
    }
  }

  addOverflowChangeListener(listener) {
    if (typeof listener != 'function')
      return;
    this._overflowChangeListeners.add(listener);
  }

  removeOverflowChangeListener(listener) {
    if (typeof listener != 'function')
      return;
    this._overflowChangeListeners.delete(listener);
  }

  get _overflowChangeListeners() {
    return this.__overflowChangeListeners || (this.__overflowChangeListeners = new Set());
  }
}
