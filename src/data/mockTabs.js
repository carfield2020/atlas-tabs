// Local fixtures for the standalone preview. Chrome windows provide their own tabs.
export const mockGroups = [
  { id: 1, title: "工作", color: "blue", collapsed: false },
  { id: 2, title: "阅读", color: "yellow", collapsed: false },
  { id: 3, title: "媒体", color: "purple", collapsed: true },
];

const examples = [
  ["文档", "docs.google.com", -1, true],
  ["收件箱", "mail.google.com", -1, true],
  ["项目笔记", "notion.so", 1],
  ["设计规范", "figma.com", 1],
  ["本周计划", "sheets.google.com", 1],
  ["团队日历", "calendar.google.com", 1],
  ["每周精选", "substack.com", 2],
  ["阅读清单", "raindrop.io", 2],
  ["参考资料", "wikipedia.org", 2],
  ["播放列表", "youtube.com", 3],
  ["音乐收藏", "open.spotify.com", 3],
  ["开发者文档", "developer.chrome.com", -1],
];

export const mockTabs = examples.map(([title, host, groupId, pinned], index) => ({
  id: 101 + index, index, windowId: 1, title, url: `https://${host}/`,
  groupId, pinned: Boolean(pinned), active: index === 2,
}));
