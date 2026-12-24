import {
  CaretDown, FolderSimple, FolderSimplePlus, ListBullets, MagnifyingGlass,
  Plus, Sparkle, Stack, X,
} from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CategoryPanel } from "./components/CategoryPanel.jsx";
import { CreateGroupDialog } from "./components/CreateGroupDialog.jsx";
import { EditGroupDialog } from "./components/EditGroupDialog.jsx";
import { GroupSection } from "./components/GroupSection.jsx";
import { TabContextMenu } from "./components/TabContextMenu.jsx";
import { TabRow, tabDragType } from "./components/TabRow.jsx";
import { useTabManager } from "./hooks/useTabManager.js";

const viewPreference = "atlas-tabs.grouped";
const ungrouped = { id: -1, title: "未分组", color: "grey", collapsed: false };
const shortcut = /Mac|iPad|iPhone/.test(navigator.platform) ? "⌘ K" : "Ctrl K";

function orderedSections(tabs, groups) {
  const sections = [];
  for (const tab of tabs) {
    let section = sections.at(-1);
    if (!section || section.group.id !== tab.groupId) {
      const group = groups.get(tab.groupId) ?? { ...ungrouped, id: tab.groupId, title: tab.groupId === -1 ? "未分组" : "未命名分组" };
      section = { group, tabs: [], key: group.id === -1 ? `loose-${tab.id}` : group.id };
      sections.push(section);
    }
    section.tabs.push(tab);
  }
  return sections;
}

function siteName(tab) {
  try {
    const url = new URL(tab.url || tab.pendingUrl);
    return url.host || url.protocol.replace(":", "");
  } catch {
    return "";
  }
}

function IconButton({ label, children, active, ...props }) {
  return <button type="button" className={`tool-button${active ? " is-active" : ""}`}
    title={label} aria-label={label} {...props}>{children}</button>;
}

export function App() {
  const { tabs, groups, actions, loading, error } = useTabManager();
  const [grouped, setGrouped] = useState(() => localStorage.getItem(viewPreference) !== "false");
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [selectedGroup, setSelectedGroup] = useState("all");
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [menu, setMenu] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editGroupId, setEditGroupId] = useState(null);
  const [organizing, setOrganizing] = useState(false);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const menuRef = useRef(null);
  const categoryTrigger = useRef(null);
  const menuTrigger = useRef(null);
  const draggedId = useRef(null);
  const activeTab = tabs.find((tab) => tab.active);
  const menuTab = menu && tabs.find((tab) => tab.id === menu.id);
  const groupsById = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);
  const filter = selectedGroup === -1 || groupsById.has(selectedGroup) ? selectedGroup : "all";
  const filterName = filter === -1 ? ungrouped.title : groupsById.get(filter)?.title || "未命名分组";
  const term = query.trim().toLocaleLowerCase();
  const searching = Boolean(term);
  const visibleTabs = useMemo(() => tabs.filter((tab) => {
    if (term) {
      const group = groupsById.get(tab.groupId);
      return [tab.title, tab.url || tab.pendingUrl, group?.title].some((value) => value?.toLocaleLowerCase().includes(term));
    }
    return filter === "all" || (tab.groupId === filter && !tab.pinned);
  }), [tabs, term, filter, groupsById]);
  const pins = visibleTabs.filter((tab) => tab.pinned);
  const regular = visibleTabs.filter((tab) => !tab.pinned);
  const sections = orderedSections(regular, groupsById);
  const resultIndex = Math.min(highlight, visibleTabs.length - 1);
  const hasCandidates = tabs.some((tab) => !tab.pinned && tab.groupId === -1);

  function closeMenu(restoreFocus = false) {
    setMenu(null);
    if (restoreFocus) menuTrigger.current?.focus();
  }

  function closeCategories(restoreFocus = false) {
    setCategoriesOpen(false);
    if (restoreFocus) categoryTrigger.current?.focus();
  }

  useEffect(() => {
    function onKey(event) {
      if (event.isComposing || document.querySelector("dialog[open]")) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCategoriesOpen(false);
        setMenu(null);
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (event.key === "Escape") {
        if (menu) closeMenu(true);
        else if (categoriesOpen) closeCategories(true);
        else if (query) { setQuery(""); setHighlight(0); searchRef.current?.focus(); }
        else searchRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, categoriesOpen, query]);

  useEffect(() => {
    if (!menu) return;
    function outside(event) {
      if (!menuRef.current?.contains(event.target)) setMenu(null);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [menu]);

  useLayoutEffect(() => {
    if (!menuTab || !menuRef.current) return;
    const anchor = menuRef.current;
    function place() {
      const row = menuTrigger.current?.getBoundingClientRect();
      if (!row) return;
      const top = row.bottom + anchor.offsetHeight + 8 <= window.innerHeight
        ? row.bottom + 3 : row.top - anchor.offsetHeight - 3;
      anchor.style.top = `${Math.min(Math.max(6, top), window.innerHeight - anchor.offsetHeight - 6)}px`;
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    window.addEventListener("resize", place);
    return () => { observer.disconnect(); window.removeEventListener("resize", place); };
  }, [menuTab?.id, menu]);

  const currentId = activeTab?.id;
  useEffect(() => {
    if (!searching && currentId != null) {
      listRef.current?.querySelector(`[data-testid="tab-row-${currentId}"]`)?.scrollIntoView({ block: "nearest" });
    }
  }, [currentId, searching]);

  useEffect(() => {
    if (searching) listRef.current?.querySelector(".search-hit.is-highlighted")?.scrollIntoView({ block: "nearest" });
  }, [searching, resultIndex, term]);

  async function activate(tab) {
    if (searching) {
      if (filter !== "all" && (tab.pinned || tab.groupId !== filter)) setSelectedGroup("all");
      setQuery("");
      setHighlight(0);
    }
    await actions.activate(tab);
  }

  function searchKeys(event) {
    if (!searching || !visibleTabs.length || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") {
      event.preventDefault();
      activate(visibleTabs[resultIndex]);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlight((resultIndex + step + visibleTabs.length) % visibleTabs.length);
    }
  }

  function onTabMenu(tab, trigger) {
    menuTrigger.current = trigger;
    setMenu({ id: tab.id });
    setCategoriesOpen(false);
  }

  function onDragStart(event, tab) {
    draggedId.current = tab.id;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(tabDragType, String(tab.id));
    setMenu(null);
  }

  function dragged(event) {
    event.preventDefault();
    event.stopPropagation();
    const id = draggedId.current;
    const value = event.dataTransfer.getData(tabDragType);
    draggedId.current = null;
    return id != null && value === String(id) && tabs.some((tab) => tab.id === id) ? id : null;
  }

  function onDropTab(event, target, after) {
    const id = dragged(event);
    if (id != null && id !== target.id) actions.dropOnTab(id, target.id, after);
  }
  function onDropGroup(event, groupId) {
    const id = dragged(event);
    if (id != null) actions.dropOnGroup(id, groupId);
  }

  function renderRow(tab, detail) {
    return <TabRow key={tab.id} tab={tab} detail={detail} onActivate={activate} onClose={actions.close}
      onMenu={onTabMenu} onDragStart={onDragStart} onDragEnd={() => { draggedId.current = null; }} onDrop={onDropTab} />;
  }

  async function organize() {
    setCategoriesOpen(false);
    if (organizing || !hasCandidates) return;
    setOrganizing(true);
    try { await actions.autoOrganize(); } finally { setOrganizing(false); }
  }

  return (
    <main className="atlas-shell">
      <header className="atlas-header">
        <h1><Stack size={23} weight="fill" aria-hidden="true" /><span>Atlas Tabs</span></h1>
        <div className="header-actions">
          <IconButton label="分组显示" active={grouped} aria-pressed={grouped} onClick={() => {
            const next = !grouped;
            setGrouped(next);
            localStorage.setItem(viewPreference, String(next));
          }}><ListBullets size={18} weight="bold" /></IconButton>
          <button type="button" ref={categoryTrigger} className={`tool-button filter-trigger ${categoriesOpen || filter !== "all" ? "is-active" : ""}`}
            title="筛选分组" aria-label="筛选分组" aria-expanded={categoriesOpen} onClick={() => {
              setCategoriesOpen(!categoriesOpen); setMenu(null);
            }}><FolderSimple size={17} /><CaretDown size={10} weight="bold" /></button>
        </div>
      </header>
      <div className="search-bar">
        <MagnifyingGlass size={17} weight="bold" aria-hidden="true" />
        <input ref={searchRef} value={query} onChange={(event) => { setQuery(event.target.value); setHighlight(0); }}
          onKeyDown={searchKeys} placeholder="查找网页" aria-label="查找网页" title="按标题、网址或分组搜索当前窗口" autoComplete="off" spellCheck={false} />
        {query ? <IconButton label="清除搜索" onClick={() => { setQuery(""); setHighlight(0); searchRef.current?.focus(); }}><X size={13} /></IconButton>
          : <kbd aria-hidden="true">{shortcut}</kbd>}
      </div>
      {categoriesOpen && <div className="category-anchor"><CategoryPanel
        groups={groups} tabs={tabs} selectedGroup={filter} onClose={(restore = false) => closeCategories(restore === true)}
        setSelectedGroup={(id) => { setSelectedGroup(id); setQuery(""); setHighlight(0); closeCategories(true); listRef.current?.scrollTo(0, 0); }}
        onAutoOrganize={organize} /></div>}

      <div ref={listRef} className="tab-list" data-testid="tab-list" onScroll={() => { if (menu) closeMenu(); }}>
        {!searching && pins.length > 0 && <section className="pinned-section" aria-label="固定网页">
          <div className="section-heading"><h2>固定网页</h2></div>
          <div className="pinned-grid">{pins.map((tab) => renderRow(tab))}</div>
        </section>}
        <div className="section-heading window-heading">
          <h2>{searching ? "搜索结果" : filter === "all" ? "当前窗口" : filterName}</h2>
          {!searching && filter !== "all" && <IconButton label="清除分组筛选" onClick={() => setSelectedGroup("all")}><X size={12} /></IconButton>}
          <span role="status">{loading ? "读取中…" : `${visibleTabs.length} 个网页`}</span>
        </div>
        {searching ? visibleTabs.map((tab, index) => <div key={tab.id} className={`search-hit ${index === resultIndex ? "is-highlighted" : ""}`}>
          {renderRow(tab, [siteName(tab), groupsById.get(tab.groupId)?.title].filter(Boolean).join(" · "))}
        </div>) : grouped ? sections.map(({ group, tabs: members, key }) => (
          <GroupSection key={key} group={group} tabs={members} actions={actions} showHeader
            onTabMenu={onTabMenu} onGroupMenu={(item) => setEditGroupId(item.id)}
            onDragStart={onDragStart} onDragEnd={() => { draggedId.current = null; }}
            onDropTab={onDropTab} onDropGroup={onDropGroup} />
        )) : regular.map((tab) => renderRow(tab))}
        {!loading && !visibleTabs.length && <div className="empty-state">
          <MagnifyingGlass size={25} /><strong>{searching ? "没有找到网页" : "这里还没有网页"}</strong>
          {searching && <span>试试其他标题、网址或分组名</span>}
        </div>}
      </div>
      <footer className="bottom-toolbar">
        <button type="button" className="new-tab-button" onClick={async () => {
          setQuery(""); setHighlight(0); setSelectedGroup("all"); await actions.newTab();
        }}><Plus size={17} weight="bold" />新建网页</button>
        <IconButton label={hasCandidates ? "整理未分组网页" : "没有待整理的网页"} disabled={organizing || !hasCandidates} onClick={organize}><Sparkle size={18} /></IconButton>
        <IconButton label="新建网页分组" disabled={!activeTab} onClick={() => setCreateOpen(true)}><FolderSimplePlus size={19} /></IconButton>
      </footer>
      {menuTab && <div className="context-menu-anchor" ref={menuRef}>
        <TabContextMenu tab={menuTab} groups={groups} actions={actions} closeMenu={() => closeMenu(true)} />
      </div>}
      {error && <div role="alert" className="error-toast">{error}</div>}
      <CreateGroupDialog open={createOpen} activeTab={activeTab} onClose={() => setCreateOpen(false)} onCreate={actions.createGroup} />
      <EditGroupDialog group={groupsById.get(editGroupId)} onClose={() => setEditGroupId(null)} onSave={actions.updateGroup} onCloseGroup={actions.closeGroup} />
    </main>
  );
}
