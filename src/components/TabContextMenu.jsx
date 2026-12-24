import { useLayoutEffect, useRef } from "react";
import { Copy, FolderSimplePlus, Moon, PushPin, SpeakerHigh, SpeakerSlash, X } from "@phosphor-icons/react";

function MenuButton({ icon, children, danger = false, disabled, onClick }) {
  return (
    <button className={`context-item${danger ? " danger" : ""}`} type="button" role="menuitem" tabIndex={-1} disabled={disabled} onClick={onClick}>
      {icon}<span>{children}</span>
    </button>
  );
}

export function TabContextMenu({ tab, groups, actions, closeMenu }) {
  const menu = useRef(null);
  useLayoutEffect(() => {
    if (!menu.current) return;
    const trigger = document.activeElement;
    const node = menu.current;
    node.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
    return () => {
      if (trigger?.isConnected && (node.contains(document.activeElement) || document.activeElement === document.body)) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [tab?.id]);
  if (!tab) return null;
  const muted = tab.mutedInfo?.muted;
  const destinations = groups.filter((group) => group.id !== tab.groupId);

  const run = (action) => () => { closeMenu(); action(); };
  const onKeyDown = (event) => {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const items = Array.from(event.currentTarget.querySelectorAll("button:not(:disabled)"));
    if (!items.length) return;
    const current = items.indexOf(document.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
      : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  };

  return (
    <div className="context-menu" ref={menu} role="menu" aria-label="网页操作" onKeyDown={onKeyDown} data-testid="tab-context-menu">
      <div className="context-heading">网页操作</div>
      <MenuButton icon={<PushPin size={16} />} onClick={run(() => actions.togglePin(tab))}>{tab.pinned ? "取消固定" : "固定网页"}</MenuButton>
      <MenuButton icon={muted ? <SpeakerHigh size={16} /> : <SpeakerSlash size={16} />} onClick={run(() => actions.toggleMute(tab))}>{muted ? "恢复声音" : "网页静音"}</MenuButton>
      <MenuButton icon={<Copy size={16} />} onClick={run(() => actions.duplicate(tab.id))}>复制网页</MenuButton>
      <MenuButton icon={<Moon size={16} />} disabled={tab.active || tab.discarded} onClick={run(() => actions.discard(tab.id))}>{tab.discarded ? "网页已休眠" : "休眠网页"}</MenuButton>

      {(destinations.length > 0 || tab.groupId !== -1) && (
        <>
          <div className="context-divider" role="separator" />
          <div className="context-heading"><FolderSimplePlus size={15} />移动到分组</div>
          <div className="group-choice-list" role="group" aria-label="移动到分组">
            {destinations.map((group) => (
              <button key={group.id} className={`group-choice color-${group.color}`} type="button" role="menuitem" tabIndex={-1} onClick={run(() => actions.addToGroup(tab.id, group.id))}>
                <span className="group-dot" /><span>{group.title || "未命名分组"}</span>
              </button>
            ))}
            {tab.groupId !== -1 && (
              <button className="group-choice" type="button" role="menuitem" tabIndex={-1} onClick={run(() => actions.ungroup(tab.id))}>
                <span className="group-dot neutral" /><span>移出分组</span>
              </button>
            )}
          </div>
        </>
      )}
      <div className="context-divider" role="separator" />
      <MenuButton danger icon={<X size={16} />} onClick={run(() => actions.close(tab.id))}>关闭网页</MenuButton>
    </div>
  );
}
