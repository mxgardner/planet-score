/**
 * Runs the real PlanetScore extension inside the demo store, with no install.
 *
 * The extension's own files (src/background.js, src/content.js and
 * src/popup/popup.html) are loaded unchanged. This file fakes the small part
 * of the `chrome.*` API they use:
 *   runtime.sendMessage  → background listeners (as if from tab 1)
 *   tabs.sendMessage     → content-script listeners
 *   storage.sync/local   → localStorage;  storage.session → memory
 *   action.setBadge*     → the floating toolbar button in the corner
 *
 * If the real extension is installed it marks the page (see src/content.js)
 * and this preview stays off, so the two never run at once.
 */

const TAB_ID = 1;
const STORAGE_PREFIX = 'planetscore-preview:';

// ── Fake chrome API ──────────────────────────────────────────────────────────

const backgroundListeners = [];
const contentListeners = [];
const storageListeners = [];
let registering = 'background';

function event(list = []) {
  return {
    addListener: (fn) => list.push(fn),
    removeListener: (fn) => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); },
  };
}

/** Deliver a message to listeners the way chrome.runtime.onMessage does. */
function dispatch(listeners, message, sender) {
  return new Promise((resolve, reject) => {
    if (!listeners.length) {
      reject(new Error('Could not establish connection. Receiving end does not exist.'));
      return;
    }
    let settled = false;
    const sendResponse = (value) => { if (!settled) { settled = true; resolve(value); } };
    let keepOpen = false;
    for (const fn of [...listeners]) {
      if (fn(structuredClone(message), sender, sendResponse) === true) keepOpen = true;
    }
    if (!keepOpen && !settled) resolve(undefined);
  });
}

function storageArea(name, backing) {
  const read = () => {
    if (!backing) return memory[name];
    try { return JSON.parse(backing.getItem(STORAGE_PREFIX + name)) ?? {}; } catch { return {}; }
  };
  const write = (data) => {
    if (!backing) { memory[name] = data; return; }
    try { backing.setItem(STORAGE_PREFIX + name, JSON.stringify(data)); } catch { /* storage blocked */ }
  };
  return {
    async get(keys) {
      const data = read();
      if (keys == null) return structuredClone(data);
      if (typeof keys === 'string') keys = [keys];
      if (Array.isArray(keys)) {
        return Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, structuredClone(data[k])]));
      }
      return Object.fromEntries(Object.entries(keys).map(([k, d]) => [k, k in data ? structuredClone(data[k]) : d]));
    },
    async set(items) {
      const data = read();
      const changes = {};
      for (const [k, v] of Object.entries(items)) {
        changes[k] = { oldValue: data[k], newValue: structuredClone(v) };
        data[k] = structuredClone(v);
      }
      write(data);
      for (const fn of storageListeners) fn(changes, name);
    },
    async remove(keys) {
      const data = read();
      const changes = {};
      for (const k of [].concat(keys)) {
        if (k in data) { changes[k] = { oldValue: data[k] }; delete data[k]; }
      }
      write(data);
      if (Object.keys(changes).length) for (const fn of storageListeners) fn(changes, name);
    },
  };
}
const memory = { session: {} };

const badge = { text: '', color: '#1a7f37', title: 'PlanetScore' };

export const fakeChrome = {
  runtime: {
    id: 'planetscore-demo-preview',
    onMessage: {
      addListener: (fn) => (registering === 'content' ? contentListeners : backgroundListeners).push(fn),
      removeListener: (fn) => {
        for (const list of [contentListeners, backgroundListeners]) {
          const i = list.indexOf(fn);
          if (i >= 0) list.splice(i, 1);
        }
      },
    },
    onInstalled: event(),
    // Sent from the content script or the popup; both go to the background.
    sendMessage: (message) => dispatch(backgroundListeners, message, { tab: { id: TAB_ID, url: location.href } }),
    getManifest: () => ({ content_scripts: [] }),
  },
  tabs: {
    query: async () => [{ id: TAB_ID, url: location.href, active: true }],
    sendMessage: (_tabId, message) => dispatch(contentListeners, message, {}),
    onRemoved: event(),
    onUpdated: event(),
  },
  storage: {
    sync: storageArea('sync', globalThis.localStorage),
    local: storageArea('local', globalThis.localStorage),
    session: storageArea('session', null),
    onChanged: event(storageListeners),
  },
  action: {
    async setBadgeText({ text }) { badge.text = text; renderLauncher(); },
    async setBadgeBackgroundColor({ color }) { badge.color = color; renderLauncher(); },
    async setBadgeTextColor() {},
    async setTitle({ title }) { badge.title = title; renderLauncher(); },
  },
  scripting: { executeScript: async () => [] },
};

// ── Toolbar button + popup ───────────────────────────────────────────────────

let launcher = null;
let panel = null;

function renderLauncher() {
  if (!launcher) return;
  const chip = launcher.querySelector('.ps-chip');
  chip.textContent = badge.text;
  chip.hidden = !badge.text;
  chip.style.background = badge.color;
  launcher.title = badge.title;
  launcher.setAttribute('aria-label', `${badge.title}. Open the PlanetScore popup`);
}

async function openPopup() {
  // Load the extension's real popup page into a same-origin frame, pointing it
  // at the fake chrome API before its module script runs.
  const html = await (await fetch('/src/popup/popup.html', { cache: 'no-store' })).text();
  const shim = '<base href="/src/popup/"><script>'
    + 'Object.defineProperty(window,"chrome",{value:parent.__planetscorePreview.chrome,configurable:true,writable:true});'
    + '</script>';
  const frame = panel.querySelector('iframe');
  frame.srcdoc = html.replace(/<head>/i, `<head>${shim}`);
  frame.onload = () => {
    // Collapse first so scrollHeight reflects the content, not the old frame height.
    const fit = () => {
      const doc = frame.contentDocument?.documentElement;
      if (!doc) return;
      frame.style.height = '0px';
      frame.style.height = `${doc.scrollHeight}px`;
    };
    fit();
    new ResizeObserver(fit).observe(frame.contentDocument.body);
  };
  panel.hidden = false;
  launcher.setAttribute('aria-expanded', 'true');
}

function closePopup() {
  panel.hidden = true;
  panel.querySelector('iframe').srcdoc = '';
  launcher.setAttribute('aria-expanded', 'false');
}

function mountUi() {
  const root = document.createElement('div');
  root.className = 'ps-preview';
  root.innerHTML = `
    <div class="ps-panel" role="dialog" aria-label="PlanetScore popup" hidden>
      <div class="ps-panel-bar">
        <span>Extension popup <span class="ps-muted">(preview)</span></span>
        <button class="ps-close" aria-label="Close">✕</button>
      </div>
      <iframe title="PlanetScore popup"></iframe>
    </div>
    <button class="ps-launcher" aria-expanded="false">
      <img src="/icons/icon32.png" alt="" width="22" height="22">
      <span class="ps-name">PlanetScore</span>
      <span class="ps-chip" hidden></span>
    </button>`;
  document.body.append(root);
  launcher = root.querySelector('.ps-launcher');
  panel = root.querySelector('.ps-panel');
  launcher.addEventListener('click', () => (panel.hidden ? openPopup() : closePopup()));
  root.querySelector('.ps-close').addEventListener('click', closePopup);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) closePopup(); });
  renderLauncher();
}

// ── Boot ─────────────────────────────────────────────────────────────────────

function loadContentScript() {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/src/content.js';
    registering = 'content';
    s.onload = () => { registering = 'background'; resolve(); };
    s.onerror = reject;
    document.head.append(s);
  });
}

async function start() {
  // Content scripts run at document_idle, i.e. by window load; give a real one
  // a moment to mark the page before deciding to stand in for it.
  await new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
  await new Promise((r) => setTimeout(r, 300));
  if (document.documentElement.dataset.planetscoreExtension) return;

  window.__planetscorePreview = { chrome: fakeChrome };
  Object.defineProperty(window, 'chrome', { value: fakeChrome, configurable: true, writable: true });
  mountUi();
  registering = 'background';
  await import('/src/background.js');
  await loadContentScript();
}

start().catch((error) => console.error('PlanetScore preview:', error));
