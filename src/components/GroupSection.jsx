import { useId, useState } from "react";
import { CaretRight, DotsThree, FolderSimple, StackSimple } from "@phosphor-icons/react";
import { TabRow, tabDragType } from "./TabRow.jsx";

export function GroupSection({
  group, tabs, actions, onTabMenu, onGroupMenu, onDragStart, onDragEnd, onDropTab, onDropGroup,
  showHeader, forceOpen = false,
}) {
  const listId = useId();
  const [looseCollapsed, setLooseCollapsed] = useState(false);
  const [dropTarget, setDropTarget] = useState(false);
  if (!tabs.length) return null;
  const loose = group.id === -1;
  const title = group.title || "未命名分组";
  const expanded = !showHeader || forceOpen || !(loose ? looseCollapsed : group.collapsed);
  const Toggle = forceOpen ? "div" : "button";
  const Icon = loose ? StackSimple : FolderSimple;

  return (
    <section className={`group-section color-${group.color || "grey"}`} data-group-id={group.id} aria-label={title}>
      {showHeader && (
        <div
          className={`group-header${dropTarget ? " is-drop-target" : ""}`}
          onDragOver={(event) => {
            if (!onDropGroup || !event.dataTransfer.types.includes(tabDragType)) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDropTarget(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setDropTarget(false);
          }}
          onDrop={(event) => {
            setDropTarget(false);
            if (!onDropGroup || !event.dataTransfer.types.includes(tabDragType)) return;
            event.preventDefault();
            event.stopPropagation();
            onDropGroup(event, group.id);
          }}
        >
          <Toggle
            className="group-toggle"
            {...(forceOpen ? {} : {
              type: "button",
              "aria-controls": listId,
              "aria-expanded": expanded,
              onClick: () => loose
                ? setLooseCollapsed(!looseCollapsed)
                : actions.updateGroup(group.id, { collapsed: expanded }),
            })}
          >
            <Icon className="group-folder" size={16} weight={loose ? "regular" : "fill"} aria-hidden="true" />
            <span className="group-title" title={title}>{title}</span>
            <span className="group-count">{tabs.length}</span>
            {!forceOpen && <CaretRight className={`group-caret${expanded ? " is-open" : ""}`} size={11} weight="bold" aria-hidden="true" />}
          </Toggle>
          {!loose && onGroupMenu && (
            <button type="button" className="group-menu-button" onClick={(event) => onGroupMenu(group, event.currentTarget)} aria-label={`${title}分组设置`} title="编辑分组" aria-haspopup="dialog">
              <DotsThree size={16} weight="bold" />
            </button>
          )}
        </div>
      )}
      <div className="group-tabs" id={listId} hidden={!expanded}>
        {expanded && tabs.map((tab) => (
          <TabRow key={tab.id} tab={tab} onActivate={actions.activate} onClose={actions.close} onMenu={onTabMenu}
            onDragStart={onDragStart} onDragEnd={onDragEnd} onDrop={onDropTab} />
        ))}
      </div>
    </section>
  );
}
