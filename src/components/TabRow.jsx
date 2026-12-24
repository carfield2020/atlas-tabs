import { useState } from "react";
import { DotsThree, Globe, PushPin, SpeakerHigh, SpeakerSlash, X } from "@phosphor-icons/react";

export const tabDragType = "application/x-atlas-tab";

function dropAfter(event) {
  const bounds = event.currentTarget.getBoundingClientRect();
  return event.clientY >= bounds.top + bounds.height / 2;
}

function tabIconUrl(tab) {
  if (globalThis.chrome?.runtime?.id && tab.url) {
    const url = new URL(chrome.runtime.getURL("/_favicon/"));
    url.searchParams.set("pageUrl", tab.url);
    url.searchParams.set("size", "32");
    return url.href;
  }
  // A standalone preview can use bundled icons without contacting the sample websites.
  return /^(data:image\/|\.?\/[^/])/.test(tab.favIconUrl || "") ? tab.favIconUrl : "";
}

export function TabIcon({ tab }) {
  const [failed, setFailed] = useState("");
  const src = tabIconUrl(tab);
  let host = "";
  try {
    host = new URL(tab.url).hostname.replace(/^www\./, "");
  } catch {
    // Chrome may report an empty URL while creating a tab.
  }
  return (
    <span className="favicon-wrap" aria-hidden="true">
      {src && src !== failed
        ? <img src={src} alt="" draggable={false} onError={() => setFailed(src)} />
        : host ? <span className="favicon-letter">{host.charAt(0).toUpperCase()}</span> : <Globe size={16} />}
    </span>
  );
}

export function TabRow({ tab, onActivate, onClose, onMenu, onDragStart, onDragEnd, onDrop, detail }) {
  const [dropEdge, setDropEdge] = useState("");
  const title = tab.title || tab.url || "无标题网页";
  const muted = tab.mutedInfo?.muted;
  return (
    <div
      className={["tab-row", tab.active && "is-active", tab.discarded && "is-sleeping", dropEdge].filter(Boolean).join(" ")}
      data-testid={`tab-row-${tab.id}`}
      draggable={Boolean(onDragStart)}
      onContextMenu={(event) => {
        event.preventDefault();
        const trigger = event.currentTarget.querySelector(".menu-trigger");
        trigger.focus({ preventScroll: true });
        onMenu(tab, trigger);
      }}
      onDragStart={(event) => {
        event.dataTransfer.setData(tabDragType, String(tab.id));
        onDragStart?.(event, tab);
      }}
      onDragEnd={(event) => { setDropEdge(""); onDragEnd?.(event); }}
      onDragOver={(event) => {
        if (!onDrop || !event.dataTransfer.types.includes(tabDragType)) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        setDropEdge(dropAfter(event) ? "drop-after" : "drop-before");
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDropEdge("");
      }}
      onDrop={(event) => {
        setDropEdge("");
        if (!onDrop || !event.dataTransfer.types.includes(tabDragType)) return;
        event.preventDefault();
        event.stopPropagation();
        onDrop(event, tab, dropAfter(event));
      }}
    >
      <button
        type="button"
        className="tab-activate"
        aria-current={tab.active ? "page" : undefined}
        aria-label={`切换到网页：${title}`}
        title={[title, tab.url].filter(Boolean).join("\n")}
        onClick={() => onActivate(tab)}
      >
        <TabIcon tab={tab} />
        <span className="tab-copy">
          <span className="tab-title">{title}</span>
          {detail && <span className="tab-detail">{detail}</span>}
        </span>
        <span className="tab-status">
          {tab.pinned && <PushPin size={12} weight="fill" aria-label="已固定" />}
          {muted && <SpeakerSlash size={14} aria-label="已静音" />}
          {!muted && tab.audible && <SpeakerHigh size={14} aria-label="正在播放声音" />}
        </span>
      </button>
      <button
        className="row-action menu-trigger"
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onMenu(tab, event.currentTarget);
        }}
        aria-label={`更多操作：${title}`}
        aria-haspopup="menu"
        title="更多操作"
      >
        <DotsThree size={17} weight="bold" />
      </button>
      <button
        className="row-action close-trigger"
        type="button"
        onClick={() => onClose(tab.id)}
        aria-label={`关闭网页：${title}`}
        title="关闭网页"
      >
        <X size={14} weight="bold" />
      </button>
    </div>
  );
}
