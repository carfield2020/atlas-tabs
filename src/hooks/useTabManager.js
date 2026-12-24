import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mockGroups, mockTabs } from "../data/mockTabs.js";
import {
  checkGroupDrop, chromeActions, dropIndex, hasChromeTabs, loadChromeState, subscribeToChromeTabs,
} from "../lib/chromeTabs.js";
import { groupTabsByCategory } from "../lib/tabClassifier.js";

function reindex(tabs) {
  return tabs.map((tab, index) => ({ ...tab, index }));
}

// Native Chrome keeps each group contiguous and all pinned pages at the start.
function alignPreviewTabs(tabs) {
  const pinned = tabs.filter((tab) => tab.pinned).map((tab) => ({ ...tab, groupId: -1 }));
  const buckets = new Map();
  for (const tab of tabs.filter((item) => !item.pinned)) {
    if (tab.groupId === -1) {
      buckets.set(`tab-${tab.id}`, [tab]);
    } else {
      if (!buckets.has(tab.groupId)) buckets.set(tab.groupId, []);
      buckets.get(tab.groupId).push(tab);
    }
  }
  return reindex([...pinned, ...Array.from(buckets.values()).flat()]);
}

const initialMock = { windowId: 1, tabs: alignPreviewTabs(mockTabs), groups: mockGroups };
const emptyWindow = { windowId: null, tabs: [], groups: [] };

function nextId(items) {
  return items.reduce((id, item) => Math.max(id, item.id + 1), 1);
}

export function updatePreview(current, name, ...args) {
  let tabs = [...current.tabs];
  let groups = [...current.groups];
  const [first, second, third] = args;
  const tabId = typeof first === "object" ? first.id : first;
  const tab = tabs.find((item) => item.id === tabId);

  function replaceTab(id, changes) {
    tabs = tabs.map((item) => item.id === id ? { ...item, ...changes } : item);
  }

  function moveTab(id, index) {
    const from = tabs.findIndex((item) => item.id === id);
    if (from < 0) return;
    const [moved] = tabs.splice(from, 1);
    tabs.splice(index === -1 ? tabs.length : index, 0, moved);
  }

  function placeInGroup(id, groupId) {
    const source = tabs.find((item) => item.id === id);
    if (!source || source.groupId === groupId) return;
    // Detaching one member must not split the old Chrome group in two.
    const anchorGroup = groupId === -1 ? source.groupId : groupId;
    const lastMember = tabs.filter((item) => item.id !== id && item.groupId === anchorGroup).at(-1);
    if (lastMember) {
      tabs = tabs.filter((item) => item.id !== id);
      const anchorIndex = tabs.findIndex((item) => item.id === lastMember.id);
      tabs.splice(anchorIndex + 1, 0, source);
    }
    replaceTab(id, { groupId, pinned: false });
  }

  switch (name) {
    case "activate":
      if (!tab) break;
      groups = groups.map((group) => group.id === tab.groupId ? { ...group, collapsed: false } : group);
      tabs = tabs.map((item) => item.id === tab.id
        ? { ...item, active: true, discarded: false }
        : { ...item, active: false });
      break;
    case "close":
      tabs = tabs.filter((item) => item.id !== first);
      break;
    case "newTab":
      tabs = tabs.map((item) => ({ ...item, active: false }));
      tabs.push({ id: nextId(tabs), windowId: current.windowId, groupId: -1, active: true, pinned: false, title: "新标签页", url: "chrome://newtab/" });
      break;
    case "duplicate":
      if (tab) {
        tabs = tabs.map((item) => ({ ...item, active: false }));
        tabs.splice(tab.index + 1, 0, { ...tab, id: nextId(tabs), active: true, discarded: false });
      }
      break;
    case "togglePin":
      if (tab) {
        tabs = tabs.filter((item) => item.id !== tab.id);
        const boundary = tabs.filter((item) => item.pinned).length;
        tabs.splice(boundary, 0, { ...tab, groupId: -1, pinned: !tab.pinned });
      }
      break;
    case "toggleMute":
      if (tab) replaceTab(tab.id, { mutedInfo: { ...tab.mutedInfo, muted: !tab.mutedInfo?.muted } });
      break;
    case "discard":
      if (tab?.active) throw new Error("请先切换到其他网页，再休眠此页。");
      replaceTab(first, { discarded: true });
      break;
    case "ungroup":
      placeInGroup(first, -1);
      break;
    case "move":
      moveTab(first, second);
      break;
    case "dropOnTab": {
      const target = tabs.find((item) => item.id === second);
      if (!tab || !target || tab.id === target.id) break;
      const index = dropIndex(tab, target, third || false);
      replaceTab(tab.id, { groupId: target.groupId });
      moveTab(tab.id, index);
      break;
    }
    case "dropOnGroup":
      if (tab) {
        checkGroupDrop(tab, second);
        placeInGroup(first, second);
      }
      break;
    case "updateGroup":
      groups = groups.map((group) => group.id === first ? { ...group, ...second } : group);
      break;
    case "closeGroup":
      tabs = tabs.filter((item) => item.groupId !== first);
      break;
    case "addToGroup":
      placeInGroup(first, second);
      break;
    case "createGroup": {
      const id = nextId(groups);
      groups.push({ id, title: second, color: third, collapsed: false });
      placeInGroup(first, id);
      break;
    }
    case "autoOrganize": {
      const candidates = tabs.filter((item) => !item.pinned && item.groupId === -1);
      for (const { category, tabs: members } of groupTabsByCategory(candidates).values()) {
        let group = groups.find((item) => item.title === category.title);
        if (!group) {
          group = { id: nextId(groups), title: category.title, color: category.color, collapsed: false };
          groups.push(group);
        }
        for (const member of members) placeInGroup(member.id, group.id);
      }
      break;
    }
  }

  tabs = alignPreviewTabs(tabs);
  if (tabs.length && !tabs.some((item) => item.active)) {
    const oldActiveIndex = current.tabs.findIndex((item) => item.active);
    const replacement = tabs[Math.max(0, Math.min(oldActiveIndex, tabs.length - 1))];
    replaceTab(replacement.id, { active: true, discarded: false });
    groups = groups.map((group) => group.id === replacement.groupId ? { ...group, collapsed: false } : group);
  }
  const usedGroups = new Set(tabs.map((item) => item.groupId));
  return { ...current, tabs, groups: groups.filter((group) => usedGroups.has(group.id)) };
}

export function useTabManager() {
  const [snapshot, setSnapshot] = useState(hasChromeTabs ? emptyWindow : initialMock);
  const preview = useRef(initialMock);
  const [loading, setLoading] = useState(hasChromeTabs);
  const [readError, setReadError] = useState("");
  const [actionError, setActionError] = useState("");
  const revision = useRef(0);
  const pending = useRef(Promise.resolve());

  const refresh = useCallback(async () => {
    const request = ++revision.current;
    try {
      const state = await loadChromeState();
      if (request !== revision.current) return;
      setSnapshot(state);
      setReadError("");
    } catch (cause) {
      if (request === revision.current) setReadError(cause?.message || "无法读取当前 Chrome 网页");
    } finally {
      if (request === revision.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hasChromeTabs) return;
    const unsubscribe = subscribeToChromeTabs(refresh);
    refresh();
    return () => {
      ++revision.current;
      unsubscribe();
    };
  }, [refresh]);

  useEffect(() => {
    if (!actionError) return;
    const timer = setTimeout(() => setActionError(""), 5000);
    return () => clearTimeout(timer);
  }, [actionError]);

  const run = useCallback((name, ...args) => {
    async function perform() {
      setActionError("");
      try {
        if (hasChromeTabs) {
          await chromeActions[name](...args);
        } else {
          preview.current = updatePreview(preview.current, name, ...args);
          setSnapshot(preview.current);
        }
        return true;
      } catch (cause) {
        setActionError(cause?.message || "操作网页失败");
        return false;
      } finally {
        // A multi-step native operation may have changed some tabs before failing.
        if (hasChromeTabs) await refresh();
      }
    }
    pending.current = pending.current.then(perform);
    return pending.current;
  }, [refresh]);

  const actions = useMemo(() => Object.fromEntries(
    Object.keys(chromeActions).map((name) => [name, (...args) => run(name, ...args)]),
  ), [run]);

  return { ...snapshot, actions, loading, error: actionError || readError, isExtension: hasChromeTabs };
}
