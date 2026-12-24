const CATEGORY_RULES = [
  {
    key: "work",
    title: "工作",
    color: "blue",
    patterns: ["github", "gitlab", "notion", "figma", "linear", "slack", "atlassian", "trello", "asana", "vercel", "cloudflare"],
  },
  {
    key: "learn",
    title: "学习与阅读",
    color: "cyan",
    patterns: ["wikipedia", "medium", "substack", "zhihu", "chatgpt", "openai", "claude", "gemini", "arxiv", "docs.", "developer."],
  },
  {
    key: "media",
    title: "视频与音乐",
    color: "red",
    patterns: ["youtube", "youtu.be", "bilibili", "spotify", "netflix", "vimeo", "twitch", "music."],
  },
  {
    key: "social",
    title: "社交",
    color: "purple",
    patterns: ["twitter", "x.com", "telegram", "discord", "reddit", "facebook", "instagram", "weibo", "wechat"],
  },
  {
    key: "shopping",
    title: "购物",
    color: "orange",
    patterns: ["taobao", "tmall", "amazon", "jd.com", "ebay", "aliexpress", "pinduoduo", "1688.com"],
  },
  {
    key: "finance",
    title: "金融",
    color: "green",
    patterns: ["tradingview", "binance", "coinbase", "okx", "finance", "marketwatch", "bloomberg", "reuters", "webull"],
  },
];

export const FALLBACK_CATEGORY = { key: "other", title: "其他网页", color: "grey" };

export function classifyTab(tab) {
  const haystack = `${tab?.title || ""} ${tab?.url || ""}`.toLowerCase();
  return CATEGORY_RULES.find((category) =>
    category.patterns.some((pattern) => haystack.includes(pattern)),
  ) || FALLBACK_CATEGORY;
}

export function groupTabsByCategory(tabs) {
  return tabs.reduce((result, tab) => {
    const category = classifyTab(tab);
    const current = result.get(category.key) || { category, tabs: [] };
    current.tabs.push(tab);
    result.set(category.key, current);
    return result;
  }, new Map());
}
