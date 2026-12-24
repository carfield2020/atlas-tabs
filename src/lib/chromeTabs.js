import { groupTabsByCategory } from "./tabClassifier.js";

export const hasChromeTabs = Boolean(globalThis.chrome?.tabs?.query && globalThis.chrome?.tabGroups);

const pinBoundaryMessage = "固定网页只能在固定区内排序。请先取消固定，再移入其他分组。";

export function dropIndex(source, target, after) {
  if (source.windowId !== target.windowId) throw new Error("网页已移到其他窗口，请重新拖动。");
  if (Boolean(source.pinned) !== Boolean(target.pinned)) throw new Error(pinBoundaryMessage);
  return target.index + Number(after) - Number(source.index < target.index);
}

export function checkGroupDrop(tab, groupId) {
  if (tab.pinned && groupId !== -1) throw new Error(pinBoundaryMessage);
}

async function dropOnGroup(tabId, groupId) {
  const tab = await chrome.tabs.get(tabId);
  checkGroupDrop(tab, groupId);
  if (tab.groupId === groupId) return;
  if (groupId === -1) return chrome.tabs.ungroup(tabId);
  const group = await chrome.tabGroups.get(groupId);
  if (group.windowId !== tab.windowId) throw new Error("分组已移到其他窗口，请重新拖动。");
  await chrome.tabs.group({ tabIds: [tabId], groupId });
}

async function dropOnTab(tabId, targetId, after = false) {
  if (tabId === targetId) return;
  const readPair = () => Promise.all([chrome.tabs.get(tabId), chrome.tabs.get(targetId)]);
  let [source, target] = await readPair();
  let index = dropIndex(source, target, after);
  if (source.groupId !== target.groupId) {
    // Chrome may reposition both tabs when group membership changes.
    await dropOnGroup(tabId, target.groupId);
    [source, target] = await readPair();
    if (source.groupId !== target.groupId) throw new Error("分组已发生变化，请重新拖动。");
    index = dropIndex(source, target, after);
  }
  if (source.index !== index) await chrome.tabs.move(tabId, { index });
}

export async function loadChromeState() {
  const window = await chrome.windows.getCurrent();
  const [tabs, groups] = await Promise.all([
    chrome.tabs.query({ windowId: window.id }),
    chrome.tabGroups.query({ windowId: window.id }),
  ]);

  return {
    windowId: window.id,
    tabs: tabs.sort((a, b) => a.index - b.index),
    groups,
  };
}

export function subscribeToChromeTabs(onChange) {
  let timer;
  const schedule = () => {
    if (timer !== undefined) return;
    timer = setTimeout(() => {
      timer = undefined;
      onChange();
    }, 35);
  };

  const listeners = [
    [chrome.tabs.onCreated, schedule],
    [chrome.tabs.onReplaced, schedule],
    [chrome.tabs.onUpdated, schedule],
    [chrome.tabs.onRemoved, schedule],
    [chrome.tabs.onMoved, schedule],
    [chrome.tabs.onAttached, schedule],
    [chrome.tabs.onDetached, schedule],
    [chrome.tabs.onActivated, schedule],
    [chrome.tabGroups.onCreated, schedule],
    [chrome.tabGroups.onUpdated, schedule],
    [chrome.tabGroups.onRemoved, schedule],
    [chrome.tabGroups.onMoved, schedule],
  ];

  listeners.forEach(([event, listener]) => event.addListener(listener));
  return () => {
    clearTimeout(timer);
    listeners.forEach(([event, listener]) => event.removeListener(listener));
  };
}

export const chromeActions = {
  activate: async ({ id }) => {
    const tab = await chrome.tabs.get(id);
    if (tab.groupId !== -1) {
      const group = await chrome.tabGroups.get(tab.groupId);
      if (group.collapsed) await chrome.tabGroups.update(group.id, { collapsed: false });
    }
    await chrome.tabs.update(id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  },
  close: (tabId) => chrome.tabs.remove(tabId),
  newTab: () => chrome.tabs.create({ active: true }),
  duplicate: (tabId) => chrome.tabs.duplicate(tabId),
  togglePin: async ({ id }) => {
    const tab = await chrome.tabs.get(id);
    return chrome.tabs.update(id, { pinned: !tab.pinned });
  },
  toggleMute: async ({ id }) => {
    const tab = await chrome.tabs.get(id);
    return chrome.tabs.update(id, { muted: !tab.mutedInfo?.muted });
  },
  discard: (tabId) => chrome.tabs.discard(tabId),
  ungroup: (tabId) => chrome.tabs.ungroup(tabId),
  move: (tabId, index) => chrome.tabs.move(tabId, { index }),
  dropOnTab,
  dropOnGroup,
  updateGroup: (groupId, changes) => chrome.tabGroups.update(groupId, changes),
  closeGroup: async (groupId) => {
    const tabs = await chrome.tabs.query({ groupId });
    return chrome.tabs.remove(tabs.map((tab) => tab.id));
  },
  addToGroup: async (tabId, groupId) => {
    const [tab, group] = await Promise.all([chrome.tabs.get(tabId), chrome.tabGroups.get(groupId)]);
    if (group.windowId !== tab.windowId) throw new Error("分组已移到其他窗口。");
    if (tab.groupId === groupId) return;
    if (tab.pinned) await chrome.tabs.update(tabId, { pinned: false });
    return chrome.tabs.group({ tabIds: [tabId], groupId });
  },
  createGroup: async (tabId, title, color) => {
    const tab = await chrome.tabs.get(tabId);
    if (tab.pinned) await chrome.tabs.update(tabId, { pinned: false });
    const groupId = await chrome.tabs.group({ tabIds: [tabId], createProperties: { windowId: tab.windowId } });
    return chrome.tabGroups.update(groupId, { title, color });
  },
  autoOrganize: async () => {
    const { tabs, groups, windowId } = await loadChromeState();
    const candidates = tabs.filter((tab) => !tab.pinned && tab.groupId === -1);
    const categorized = groupTabsByCategory(candidates);
    const groupsByTitle = new Map(groups.map((group) => [group.title, group]));

    for (const { category, tabs: categoryTabs } of categorized.values()) {
      if (!categoryTabs.length) continue;
      const existing = groupsByTitle.get(category.title);
      const available = await chrome.tabs.query({ windowId, pinned: false, groupId: -1 });
      const availableIds = new Set(available.map((tab) => tab.id));
      const tabIds = categoryTabs.map((tab) => tab.id).filter((id) => availableIds.has(id));
      if (!tabIds.length) continue;
      const groupId = await chrome.tabs.group({
        tabIds,
        ...(existing ? { groupId: existing.id } : { createProperties: { windowId } }),
      });
      if (!existing) {
        await chrome.tabGroups.update(groupId, { title: category.title, color: category.color });
      }
    }
  },
};
