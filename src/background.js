import { analyzeProduct, formatBadge } from './lib/estimate.js';

const GRADE_COLORS = { A: '#1a7f37', B: '#4d9a2a', C: '#b58a00', D: '#d4661c', E: '#c2312b' };
const DEFAULT_SETTINGS = { showOnPage: true };

const tabKey = (tabId) => `tab:${tabId}`;

// ── Storage helpers ────────────────────────────────────────────────────────

async function getOverride(asin) {
  if (!asin) return null;
  const { overrides = {} } = await chrome.storage.local.get('overrides');
  return overrides[asin] ?? null;
}

async function setOverride(asin, override) {
  if (!asin) return;
  const { overrides = {} } = await chrome.storage.local.get('overrides');
  if (override) overrides[asin] = { ...override, savedAt: Date.now() };
  else delete overrides[asin];
  await chrome.storage.local.set({ overrides });
}

// ── Core ───────────────────────────────────────────────────────────────────

async function updateBadge(tabId, result) {
  try {
    if (result?.ok) {
      await chrome.action.setBadgeText({ tabId, text: formatBadge(result.kg) });
      await chrome.action.setBadgeBackgroundColor({ tabId, color: GRADE_COLORS[result.grade] });
      await chrome.action.setBadgeTextColor?.({ tabId, color: '#ffffff' });
      await chrome.action.setTitle({
        tabId,
        title: `PlanetScore: ≈${result.kg.toFixed(1)} kg CO₂e (grade ${result.grade})`,
      });
    } else {
      await chrome.action.setBadgeText({ tabId, text: '' });
      await chrome.action.setTitle({ tabId, title: 'PlanetScore' });
    }
  } catch {
    // Tab may have closed in the meantime.
  }
}

async function analyzeAndStore(tabId, product) {
  const override = await getOverride(product.asin);
  const result = { ...analyzeProduct(product, override), product, updatedAt: Date.now() };
  await chrome.storage.session.set({ [tabKey(tabId)]: result });
  await updateBadge(tabId, result);
  return result;
}

async function clearTab(tabId) {
  await chrome.storage.session.remove(tabKey(tabId));
  await updateBadge(tabId, null);
}

// ── Messages ───────────────────────────────────────────────────────────────

const handlers = {
  /** From content script: product data scraped from the page. */
  async product(message, sender) {
    const tabId = sender.tab?.id;
    if (tabId == null) return { ok: false, reason: 'no-tab' };
    return analyzeAndStore(tabId, message.product);
  },

  /** From content script: page is not a product page (or product went away). */
  async noProduct(_message, sender) {
    if (sender.tab?.id != null) await clearTab(sender.tab.id);
    return { ok: true };
  },

  /** From popup: current result for a tab. */
  async getResult({ tabId }) {
    const stored = await chrome.storage.session.get(tabKey(tabId));
    return stored[tabKey(tabId)] ?? null;
  },

  /** From popup: user picked a different category/material (null = reset to automatic). */
  async setOverride({ tabId, override }) {
    const stored = (await chrome.storage.session.get(tabKey(tabId)))[tabKey(tabId)];
    if (!stored?.product) return null;
    await setOverride(stored.product.asin, override);
    const result = await analyzeAndStore(tabId, stored.product);
    chrome.tabs.sendMessage(tabId, { type: 'result', result }).catch(() => {});
    return result;
  },
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = handlers[message?.type];
  if (!handler) return false;
  handler(message, sender).then(sendResponse, (error) => {
    console.error('PlanetScore:', error);
    sendResponse({ ok: false, reason: 'error', error: String(error?.message ?? error) });
  });
  return true; // keep the channel open for the async response
});

// ── Lifecycle ──────────────────────────────────────────────────────────────

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove(tabKey(tabId));
});

// After any navigation finishes, ask the page to report again. If no content
// script answers (the tab left Amazon), drop the stale result and badge.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== 'complete') return;
  chrome.tabs.sendMessage(tabId, { type: 'rescan' }).catch(() => clearTab(tabId));
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') await chrome.storage.sync.set(DEFAULT_SETTINGS);

  // Content scripts are not injected into tabs that were already open, so do
  // it now so the extension works without a page reload.
  const manifest = chrome.runtime.getManifest();
  for (const cs of manifest.content_scripts ?? []) {
    const tabs = await chrome.tabs.query({ url: cs.matches });
    for (const tab of tabs) {
      chrome.scripting
        .executeScript({ target: { tabId: tab.id }, files: cs.js })
        .catch(() => {}); // e.g. discarded tabs
    }
  }
});
