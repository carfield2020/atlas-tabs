async function enableActionOpen() {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch (error) {
    console.warn("Atlas Tabs: unable to enable action click", error);
  }
}

chrome.runtime.onInstalled.addListener(enableActionOpen);
chrome.runtime.onStartup.addListener(enableActionOpen);
enableActionOpen();

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== "open-atlas-tabs") return;
  // Open during the command's user gesture.
  const windowId = tab?.windowId ?? chrome.windows.WINDOW_ID_CURRENT;
  chrome.sidePanel.open({ windowId }).catch((error) => {
    console.warn("Atlas Tabs: unable to open the side panel", error);
  });
});
