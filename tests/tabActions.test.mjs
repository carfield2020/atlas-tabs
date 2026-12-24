import assert from "node:assert/strict";
import test from "node:test";
import { updatePreview } from "../src/hooks/useTabManager.js";
import { chromeActions, dropIndex } from "../src/lib/chromeTabs.js";

function tab(id, index, groupId = -1, extra = {}) {
  return { id, index, windowId: 1, active: false, pinned: false, groupId, ...extra };
}

function useChrome(t, api) {
  const previous = globalThis.chrome;
  globalThis.chrome = api;
  t.after(() => { if (previous === undefined) delete globalThis.chrome; else globalThis.chrome = previous; });
}

test("dropping before and after works in both directions, including adjacent no-ops", () => {
  const first = tab(10, 1);
  const last = tab(20, 4);
  assert.equal(dropIndex(first, last, false), 3);
  assert.equal(dropIndex(first, last, true), 4);
  assert.equal(dropIndex(last, first, false), 1);
  assert.equal(dropIndex(last, first, true), 2);
  assert.equal(dropIndex(first, tab(30, 2), false), first.index);
});

test("cross-group dragging uses positions after Chrome moves the tab into the destination group", async (t) => {
  const moving = tab(10, 0, 6);
  const target = tab(20, 3, 7);
  const calls = [];
  useChrome(t, {
    tabs: {
      get: async (id) => ({ ...(id === 10 ? moving : target) }),
      group: async (params) => {
        calls.push(["group", params]);
        Object.assign(moving, { index: 4, groupId: 7 });
        target.index = 2;
      },
      move: async (id, options) => calls.push(["move", id, options]),
    },
    tabGroups: { get: async (id) => ({ id, windowId: 1 }) },
  });
  await chromeActions.dropOnTab(10, 20, true);
  assert.deepEqual(calls, [["group", { tabIds: [10], groupId: 7 }], ["move", 10, { index: 3 }]]);
});

test("pinned and window boundaries are checked before changing tabs or groups", async (t) => {
  const fixed = tab(1, 0, -1, { pinned: true });
  const other = tab(2, 1, 20);
  useChrome(t, { tabs: { get: async (id) => id === 1 ? fixed : other } });
  await assert.rejects(chromeActions.dropOnTab(1, 2), /固定/);
  await assert.rejects(chromeActions.dropOnTab(2, 1), /固定/);
  await assert.rejects(chromeActions.dropOnGroup(1, 20), /固定/);
  assert.throws(() => dropIndex(other, { ...other, windowId: 5 }, true), /其他窗口/);
  await chromeActions.dropOnGroup(1, -1);
});

test("activating a hidden search result expands the real group before activating the tab", async (t) => {
  const calls = [];
  useChrome(t, {
    tabs: {
      get: async () => tab(1, 0, 3),
      update: async (id, change) => calls.push(["tab", id, change]),
    },
    tabGroups: {
      get: async () => ({ id: 3, collapsed: true }),
      update: async (id, change) => calls.push(["group", id, change]),
    },
    windows: { update: async (id, change) => calls.push(["window", id, change]) },
  });
  await chromeActions.activate({ id: 1, groupId: -1, windowId: 99 });
  assert.deepEqual(calls, [
    ["group", 3, { collapsed: false }],
    ["tab", 1, { active: true }],
    ["window", 1, { focused: true }],
  ]);
});

test("preview updates native order, active tab and emptied groups without mutating previous snapshots", () => {
  const initial = {
    tabs: [tab(11, 0, 1, { active: true }), tab(22, 1, 2), tab(33, 2, 2), tab(44, 3)],
    groups: [{ id: 1 }, { id: 2, collapsed: true }],
  };
  const moved = updatePreview(initial, "dropOnTab", 11, 22, true);
  assert.deepEqual(moved.tabs.map((item) => [item.id, item.groupId]), [[22, 2], [11, 2], [33, 2], [44, -1]]);
  assert.deepEqual(moved.groups.map((item) => item.id), [2]);
  const pinned = updatePreview(moved, "togglePin", { id: 33 });
  assert.deepEqual([pinned.tabs[0].id, pinned.tabs[0].pinned, pinned.tabs[0].groupId], [33, true, -1]);
  const active = updatePreview(pinned, "activate", { id: 22 });
  assert.equal(active.groups[0].collapsed, false);
  const closed = updatePreview(active, "closeGroup", 2);
  assert.equal(closed.tabs.filter((item) => item.active).length, 1);
  assert.equal(closed.groups.length, 0);
  assert.equal(initial.tabs[0].groupId, 1);
  assert.equal(initial.tabs[0].active, true);
  assert.equal(initial.groups[1].collapsed, true);
});
