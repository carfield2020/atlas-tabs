import { X } from "@phosphor-icons/react";
import { useLayoutEffect, useId, useRef, useState } from "react";

const colors = [
  ["grey", "灰"], ["blue", "蓝"], ["red", "红"], ["yellow", "黄"], ["green", "绿"],
  ["pink", "粉"], ["purple", "紫"], ["cyan", "青"], ["orange", "橙"],
];

export function GroupDialog({ group, activeTab, onClose, onSubmit, onCloseGroup }) {
  const [title, setTitle] = useState(group?.title ?? "");
  const [color, setColor] = useState(group?.color || "blue");
  const dialog = useRef(null);
  const labelId = useId();
  const inputId = useId();

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    node.querySelector(".group-name-input").focus();
    return () => node.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="create-dialog"
      aria-labelledby={labelId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim() || (!group && !activeTab)) return;
        onSubmit(title.trim(), color);
        onClose();
      }}>
        <div className="dialog-title-row">
          <div>
            <h2 id={labelId}>{group ? "编辑网页分组" : "新建网页分组"}</h2>
            <p>{group ? "名称和颜色会同步到 Chrome。" : "将当前网页加入新分组。"}</p>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="关闭弹窗"><X size={17} /></button>
        </div>
        <label className="field-label" htmlFor={inputId}>分组名称</label>
        <input id={inputId} className="group-name-input" autoFocus value={title} onChange={(event) => setTitle(event.target.value)} maxLength={48} placeholder="例如：项目研究" />
        <div className="field-label">颜色</div>
        <div className="color-options" role="radiogroup" aria-label="分组颜色">
          {colors.map(([value, label]) => (
            <label key={value} className={`color-option color-${value}${color === value ? " is-selected" : ""}`} title={`${label}色`}>
              <input type="radio" name="group-color" value={value} checked={color === value} onChange={() => setColor(value)} aria-label={`${label}色`} />
              <span className="group-dot" />
            </label>
          ))}
        </div>
        {!group && (
          <div className="current-tab-preview">
            <span>当前网页</span>
            <strong>{activeTab?.title || activeTab?.url || "没有可分组的网页"}</strong>
          </div>
        )}
        <div className="dialog-actions">
          {group && (
            <button type="button" className="danger-button" onClick={() => { onCloseGroup(group.id); onClose(); }}>关闭这组网页</button>
          )}
          <button type="submit" className="primary-button" disabled={!title.trim() || (!group && !activeTab)}>{group ? "保存" : "创建分组"}</button>
        </div>
      </form>
    </dialog>
  );
}

export function CreateGroupDialog({ open, activeTab, onClose, onCreate }) {
  return open && (
    <GroupDialog activeTab={activeTab} onClose={onClose} onSubmit={(title, color) => onCreate(activeTab.id, title, color)} />
  );
}
