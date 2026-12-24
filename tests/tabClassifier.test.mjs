import assert from "node:assert/strict";
import test from "node:test";
import { classifyTab, groupTabsByCategory } from "../src/lib/tabClassifier.js";

test("classifies live tabs by title and URL", () => {
  assert.equal(classifyTab({ url: "https://github.com/openai/codex", title: "Codex" }).title, "工作");
  assert.equal(classifyTab({ url: "https://youtube.com/watch?v=1", title: "Video" }).title, "视频与音乐");
  assert.equal(classifyTab({ url: "https://s.taobao.com", title: "Shopping" }).title, "购物");
});

test("keeps unknown live tabs in an other-webpages category", () => {
  assert.equal(classifyTab({ url: "https://example.test", title: "Example" }).title, "其他网页");
});

test("groups tab objects without turning them into bookmarks", () => {
  const tabs = [
    { id: 1, url: "https://github.com", title: "GitHub" },
    { id: 2, url: "https://youtube.com", title: "YouTube" },
  ];
  const grouped = groupTabsByCategory(tabs);
  assert.equal(grouped.get("work").tabs[0], tabs[0]);
  assert.equal(grouped.get("media").tabs[0], tabs[1]);
});
