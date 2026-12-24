import { useEffect, useLayoutEffect, useRef } from "react";
import { FolderSimple, Sparkle, StackSimple, X } from "@phosphor-icons/react";

export function CategoryPanel({ groups, tabs, selectedGroup, setSelectedGroup, onAutoOrganize, onClose }) {
  const panel = useRef(null);
  const trigger = useRef(null);
  const counts = new Map();
  for (const tab of tabs) {
    if (!tab.pinned) counts.set(tab.groupId, (counts.get(tab.groupId) || 0) + 1);
  }
  const options = [
    { id: "all", title: "全部网页", count: tabs.length },
    ...groups.map((group) => ({ ...group, title: group.title || "未命名分组", count: counts.get(group.id) || 0 })),
  ];
  if (counts.get(-1)) options.push({ id: -1, title: "未分组", count: counts.get(-1), color: "grey" });

  useLayoutEffect(() => {
    trigger.current = document.activeElement;
    const node = panel.current;
    node.querySelector(".is-selected")?.focus({ preventScroll: true });
    return () => {
      if (trigger.current?.isConnected && (node.contains(document.activeElement) || document.activeElement === document.body)) {
        trigger.current.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const outside = (event) => {
      if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) onClose();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [onClose]);

  return (
    <aside className="category-panel" ref={panel} aria-label="分组筛选" data-testid="category-panel"
      onKeyDown={(event) => {
        if (event.key === "Escape") { event.stopPropagation(); onClose(true); }
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && !trigger.current?.contains(event.relatedTarget)) onClose();
      }}
    >
      <div className="category-panel-heading">
        <div><strong>分组筛选</strong></div>
        <button type="button" onClick={() => onClose(true)} aria-label="关闭分组筛选"><X size={16} /></button>
      </div>
      <nav className="category-list" aria-label="筛选网页">
        {options.map((group) => (
          <button
            key={group.id}
            className={`color-${group.color || "grey"}${group.id === selectedGroup ? " is-selected" : ""}`}
            type="button"
            aria-pressed={group.id === selectedGroup}
            onClick={() => setSelectedGroup(group.id)}
          >
            <span className="category-icon">{group.id === "all" ? <StackSimple size={15} /> : <FolderSimple size={15} weight="duotone" />}</span>
            <span>{group.title}</span><small>{group.count}</small>
          </button>
        ))}
      </nav>
      <button className="organize-panel-button" type="button" disabled={!counts.get(-1)} onClick={onAutoOrganize}>
        <Sparkle size={16} /><span>整理未分组网页</span>
      </button>
    </aside>
  );
}
