// background.js — Interrupt Extension service worker
// Each site now has its own redirectUrl stored as { domain, redirectUrl } pairs.

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "UPDATE_RULES") {
    updateRules(message.sites).then(() => {
      sendResponse({ success: true });
    }).catch((err) => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  }
});

async function updateRules(sites) {
  // sites = [{ domain: "reddit.com", redirectUrl: "https://..." }, ...]

  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingIds = existingRules.map(r => r.id);

  const newRules = sites.map((site, index) => ({
    id: index + 1,
    priority: 1,
    action: {
      type: "redirect",
      redirect: { url: site.redirectUrl }
    },
    condition: {
      urlFilter: `||${site.domain}^`,
      resourceTypes: ["main_frame"]
    }
  }));

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingIds,
    addRules: newRules
  });
}
