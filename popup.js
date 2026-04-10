// popup.js — Interrupt Extension
// Data shape: sites = [{ domain: "reddit.com", redirectUrl: "https://..." }]

const sitesList = document.getElementById("sites-list");
const emptyState = document.getElementById("empty-state");
const newSiteInput = document.getElementById("new-site");
const addBtn = document.getElementById("add-btn");
const currentSiteBtn = document.getElementById("current-site-btn");
const currentDomainEl = document.getElementById("current-domain");
const saveBtn = document.getElementById("save-btn");
const saveFeedback = document.getElementById("save-feedback");
const statusDot = document.getElementById("status-dot");

let sites = []; // [{ domain, redirectUrl }]
let savedUrls = []; // known redirect URLs shown in every dropdown
let currentDomain = null;

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  const data = await chrome.storage.local.get(["sites", "savedUrls"]);
  sites = data.sites || [];
  savedUrls = data.savedUrls || [];

  // Seed savedUrls from existing dynamic rules so previously defined
  // redirect paths show up in the dropdown without re-entering them
  try {
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    existingRules.forEach((rule) => {
      const url = rule.action?.redirect?.url;
      if (url && !savedUrls.includes(url)) {
        savedUrls.push(url);
      }
    });

    // Also seed sites list from dynamic rules if storage is empty
    // (handles case where user set up rules.json manually before using popup)
    if (sites.length === 0 && existingRules.length > 0) {
      sites = existingRules.map((rule) => ({
        domain: rule.condition.urlFilter
          .replace(/^\|\|/, "")
          .replace(/\^$/, ""),
        redirectUrl: rule.action?.redirect?.url || "",
      }));
      // Persist the migrated data
      await chrome.storage.local.set({ sites, savedUrls });
    } else if (savedUrls !== data.savedUrls) {
      // Just persist updated savedUrls
      await chrome.storage.local.set({ savedUrls });
    }
  } catch (_) {
    // getDynamicRules can fail in some contexts — safe to ignore
  }

  // Detect active tab domain
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (tab?.url) {
      const url = new URL(tab.url);
      if (url.hostname && url.protocol.startsWith("http")) {
        currentDomain = url.hostname.replace(/^www\./, "");
        currentDomainEl.textContent = currentDomain;
        currentSiteBtn.classList.remove("unavailable");
      } else {
        currentDomainEl.textContent = "n/a";
      }
    }
  } catch (_) {
    currentDomainEl.textContent = "—";
  }

  renderSitesList();
  updateStatusDot();
}

// ── Render sites list ─────────────────────────────────────────────────────────

function renderSitesList() {
  sitesList.querySelectorAll(".site-card").forEach((el) => el.remove());

  if (sites.length === 0) {
    emptyState.style.display = "block";
    updateStatusDot();
    return;
  }
  emptyState.style.display = "none";

  sites.forEach((site, index) => {
    const isKnown = savedUrls.includes(site.redirectUrl);
    const isCustom =
      site.redirectUrl && !isKnown && site.redirectUrl !== "other";
    const showCustom = site.redirectUrl === "other" || isCustom;
    const customVal = isCustom ? site.redirectUrl : "";

    const card = document.createElement("div");
    card.className = "site-card";

    card.innerHTML = `
      <div class="site-card-top">
        <span class="site-domain">${site.domain}</span>
        <button class="remove-btn" title="Remove">✕</button>
      </div>
      <div class="site-redirect-row">
        <div class="dropdown-wrapper">
          <select class="site-redirect-select${!site.redirectUrl ? " none-selected" : ""}">
            <option value="" disabled ${!site.redirectUrl ? "selected" : ""}>— select redirect —</option>
            ${savedUrls
              .map(
                (url) => `
              <option value="${url}" ${site.redirectUrl === url ? "selected" : ""}>${url}</option>
            `,
              )
              .join("")}
            <option value="other" ${showCustom ? "selected" : ""}>Other — type manually</option>
          </select>
          <span class="dropdown-arrow">▾</span>
        </div>
        <div class="site-custom-input${showCustom ? " visible" : ""}">
          <input
            type="url"
            class="site-custom-url"
            placeholder="https://your-page.vercel.app"
            value="${customVal}"
          />
        </div>
      </div>
    `;

    sitesList.appendChild(card);

    const sel = card.querySelector(".site-redirect-select");
    const customWrap = card.querySelector(".site-custom-input");
    const customInput = card.querySelector(".site-custom-url");
    const removeBtn = card.querySelector(".remove-btn");

    // ── Select change ──
    sel.addEventListener("change", () => {
      const val = sel.value;
      if (val === "other") {
        customWrap.classList.add("visible");
        customInput.value = "";
        customInput.focus();
        sites[index].redirectUrl = "other";
      } else {
        customWrap.classList.remove("visible");
        customInput.value = "";
        sites[index].redirectUrl = val;
      }
      sel.classList.toggle("none-selected", !val);
      card.classList.remove("error-card");
    });

    // ── Custom URL typing ──
    customInput.addEventListener("input", () => {
      sites[index].redirectUrl = customInput.value.trim() || "other";
    });

    // ── Remove — splice from array and re-render ──
    removeBtn.addEventListener("click", () => {
      sites.splice(index, 1);
      renderSitesList();
      updateStatusDot();
    });
  });
}

// ── Add site ──────────────────────────────────────────────────────────────────

function addSite(domainOverride) {
  let domain = (domainOverride || newSiteInput.value).trim().toLowerCase();
  if (!domain) return;

  domain = domain
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .trim();

  if (!domain) return;

  if (sites.find((s) => s.domain === domain)) {
    flashFeedback("Already in list", true);
    return;
  }

  sites.push({ domain, redirectUrl: "" });

  if (!domainOverride) newSiteInput.value = "";
  renderSitesList();
  updateStatusDot();
  if (!domainOverride) newSiteInput.focus();

  setTimeout(() => {
    sitesList.scrollTop = sitesList.scrollHeight;
  }, 50);
}

addBtn.addEventListener("click", () => addSite());
newSiteInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addSite();
});
currentSiteBtn.addEventListener("click", () => {
  if (currentDomain) addSite(currentDomain);
});

// ── Status dot ────────────────────────────────────────────────────────────────

function updateStatusDot() {
  statusDot.classList.toggle("off", sites.length === 0);
}

// ── Save & Apply ──────────────────────────────────────────────────────────────

saveBtn.addEventListener("click", async () => {
  // Build finalSites directly from the sites array + read custom inputs from DOM
  let hasError = false;
  const newlySavedUrls = new Set(savedUrls);

  const cards = sitesList.querySelectorAll(".site-card");

  const finalSites = sites.map((site, index) => {
    const card = cards[index];
    const sel = card?.querySelector(".site-redirect-select");
    const customInput = card?.querySelector(".site-custom-url");

    let redirectUrl = sel?.value || site.redirectUrl;

    if (redirectUrl === "other" || !redirectUrl) {
      const custom = customInput?.value?.trim();
      if (custom) {
        redirectUrl = custom.startsWith("http") ? custom : "https://" + custom;
        newlySavedUrls.add(redirectUrl);
      } else {
        card?.classList.add("error-card");
        hasError = true;
        return null;
      }
    } else {
      newlySavedUrls.add(redirectUrl);
    }

    card?.classList.remove("error-card");
    return { domain: site.domain, redirectUrl };
  });

  if (hasError) {
    triggerSaveError("Set redirect for highlighted sites");
    return;
  }

  // Allow saving with zero sites — this clears all rules (user removed everything intentionally)
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";

  try {
    savedUrls = [...newlySavedUrls];

    await chrome.storage.local.set({ sites: finalSites, savedUrls });

    const response = await chrome.runtime.sendMessage({
      type: "UPDATE_RULES",
      sites: finalSites,
    });

    if (response?.success) {
      sites = finalSites;
      renderSitesList();
      flashFeedback(
        finalSites.length === 0 ? "✓ All rules cleared" : "✓ Applied",
      );
      saveBtn.classList.remove("btn-error");
    } else {
      flashFeedback("Error: " + (response?.error || "unknown"), true);
    }
  } catch (err) {
    flashFeedback("Failed: " + err.message, true);
  }

  saveBtn.disabled = false;
  saveBtn.textContent = "Save & Apply";
});

// ── Error state on save button ────────────────────────────────────────────────

function triggerSaveError(msg) {
  flashFeedback(msg, true);
  saveBtn.classList.add("btn-error");
  saveBtn.textContent = "Fix errors";
  setTimeout(() => {
    saveBtn.classList.remove("btn-error");
    saveBtn.textContent = "Save & Apply";
  }, 2500);
}

// ── Feedback flash ────────────────────────────────────────────────────────────

function flashFeedback(msg, isError = false) {
  saveFeedback.textContent = msg;
  saveFeedback.classList.toggle("is-error", isError);
  saveFeedback.classList.add("visible");
  setTimeout(() => saveFeedback.classList.remove("visible"), 2500);
}

// ── Boot ──────────────────────────────────────────────────────────────────────
init();
