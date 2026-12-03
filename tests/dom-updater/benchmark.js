/*
 license: The MIT License, Copyright (c) 2020 YUKI "Piro" Hiroshi
*/

// Test only module, injected into a copy of the addon as
// "background/test-dom-updater.js". It requires DOM, so it runs in the
// background page.
import { DOMUpdater } from '/extlib/dom-updater.js';
import morphdom from '/extlib/morphdom-esm.js';

const container = document.createElement('div');

function is(expected, actual) {
  if (expected !== actual)
    throw new Error(`unexpected result of updating
expected: ${expected}
actual: ${actual}`);
}

function createNode(source) {
  const node = document.createElement('div');
  node.appendChild(createFragment(source));
  return node;
}

function createFragment(source) {
  const range = document.createRange();
  range.setStart(document.body, 0);
  const contents = range.createContextualFragment(source.trim());
  range.detach();
  return contents;
}

function assertUpdatedWithDOMUpdater(from, to) {
  const fromNode = createNode(from);
  container.appendChild(fromNode);
  const start = Date.now();
  DOMUpdater.update(fromNode, createFragment(to));
  const end = Date.now();
  is(createNode(to).innerHTML, fromNode.innerHTML);
  return end - start;
}

function assertUpdatedWithMorphdomString(from, to) {
  const fromNode = createNode(from);
  container.appendChild(fromNode);
  const start = Date.now();
  morphdom(fromNode, `<div>${to}</div>`);
  const end = Date.now();
  is(createNode(to).innerHTML, fromNode.innerHTML);
  return end - start;
}

function assertUpdatedWithMorphdomDocumentFragment(from, to) {
  const fromNode = createNode(from);
  container.appendChild(fromNode);
  const start = Date.now();
  morphdom(fromNode, createNode(to));
  const end = Date.now();
  is(createNode(to).innerHTML, fromNode.innerHTML);
  return end - start;
}

async function benchmark(from, to, tries) {
  const range = document.createRange();
  let totalDOMUpdater = 0;
  let totalMorphdomString = 0;
  let totalMorphdomDocumentFragment = 0;
  const tasks = [
    (() => {
      range.selectNodeContents(container);
      range.deleteContents();
      totalDOMUpdater += assertUpdatedWithDOMUpdater(from, to);
    }),
    (() => {
      range.selectNodeContents(container);
      range.deleteContents();
      totalMorphdomString += assertUpdatedWithMorphdomString(from, to);
    }),
    (() => {
      range.selectNodeContents(container);
      range.deleteContents();
      totalMorphdomDocumentFragment += assertUpdatedWithMorphdomDocumentFragment(from, to);
    })
  ];
  let start = 0;
  for (let i = 0; i < tries; i++) {
    // shuffle with Fisher–Yates
    for (let i = tasks.length - 1; i > 0; i--) {
      const randomIndex = Math.floor(Math.random() * (i + 1));
      const element = tasks[i];
      tasks[i] = tasks[randomIndex];
      tasks[randomIndex] = element;
    }
    for (const task of tasks) {
      task();
    }
    if (Date.now() - start > 3000) {
      await new Promise(resolve => setTimeout(resolve, 0));
      start = Date.now();
    }
  }
  range.selectNodeContents(container);
  range.deleteContents();
  range.detach();
  return {
    'DOMUpdater: DocumentFragment': totalDOMUpdater,
    'morphdom: string':             totalMorphdomString,
    'morphdom: DocumentFragment':   totalMorphdomDocumentFragment,
  };
}

export async function run({ tries }) {
  document.body.appendChild(container);
  try {
    return await benchmark(
      `
        <span id="item1">contents
          <span id="item1-1">contents</span>
          <span id="item1-2">contents</span>
          <span id="item1-3" part="active">contents, active</span>
          <span id="item1-4">contents</span>
          <span id="item1-5">contents</span>
          <span id="item1-6">contents</span>
        </span>
        <span id="item2">contents
          <span id="item2-1">contents</span>
          <span id="item2-2">contents</span>
          <span id="item2-3" part="active">contents, active</span>
          <span id="item2-4">contents</span>
          <span id="item2-5">contents</span>
          <span id="item2-6">contents</span>
        </span>
        <span id="item3" part="active">contents, active
          <span id="item3-1">contents</span>
          <span id="item3-2">contents</span>
          <span id="item3-3" part="active">contents, active</span>
          <span id="item3-4">contents</span>
          <span id="item3-5">contents</span>
          <span id="item3-6">contents</span>
        </span>
        <span id="item4">contents
          <span id="item4-1">contents</span>
          <span id="item4-2">contents</span>
          <span id="item4-3" part="active">contents, active</span>
          <span id="item4-4">contents</span>
          <span id="item4-5">contents</span>
          <span id="item4-6">contents</span>
        </span>
        <span id="item5">contents
          <span id="item5-1">contents</span>
          <span id="item5-2">contents</span>
          <span id="item5-3" part="active">contents, active</span>
          <span id="item5-4">contents</span>
          <span id="item5-5">contents</span>
          <span id="item5-6">contents</span>
        </span>
        <span id="item6">contents
          <span id="item6-1">contents</span>
          <span id="item6-2">contents</span>
          <span id="item6-3" part="active">contents, active</span>
          <span id="item6-4">contents</span>
          <span id="item6-5">contents</span>
          <span id="item6-6">contents</span>
        </span>
      `.trim(),
      `
        <span id="item3">contents, old active
          <span id="item3-3">contents, old active</span>
          <span id="item3-4">contents</span>
          <span id="item3-5">contents</span>
          <span id="item3-6" part="active">contents, new active</span>
          <span id="item3-7">contents</span>
          <span id="item3-8">contents</span>
        </span>
        <span id="item4">contents
          <span id="item4-3">contents, old active</span>
          <span id="item4-4">contents</span>
          <span id="item4-5">contents</span>
          <span id="item4-6" part="active">contents, new active</span>
          <span id="item4-7">contents</span>
          <span id="item4-8">contents</span>
        </span>
        <span id="item5">contents
          <span id="item5-3">contents, old active</span>
          <span id="item5-4">contents</span>
          <span id="item5-5">contents</span>
          <span id="item5-6" part="active">contents, new active</span>
          <span id="item5-7">contents</span>
          <span id="item5-8">contents</span>
        </span>
        <span id="item6" part="active">contents, new active
          <span id="item6-3">contents, old active</span>
          <span id="item6-4">contents</span>
          <span id="item6-5">contents</span>
          <span id="item6-6" part="active">contents, new active</span>
          <span id="item6-7">contents</span>
          <span id="item6-8">contents</span>
        </span>
        <span id="item7">contents</span>
        <span id="item8">contents</span>
      `.trim(),
      tries
    );
  }
  finally {
    container.remove();
  }
}
