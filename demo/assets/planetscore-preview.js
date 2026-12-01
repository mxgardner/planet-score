/**
 * Runs the real PlanetScore extension inside the demo store, with no install.
 *
 * The extension's own files (src/background.js, src/content.js and
 * src/popup/popup.html) are loaded unchanged. This file fakes the small part
 * of the `chrome.*` API they use:
 *   runtime.sendMessage  → background listeners (as if from tab 1)
 *   tabs.sendMessage     → content-script listeners
 *   storage.sync/local   → localStorage;  storage.session → memory
 *   action.setBadge*     → the extension toolbar pinned to the top of the page
 *
 * If the real extension is installed it marks the page (see src/content.js)
 * and this preview stays off, so the two never run at once.
 */

import { formatCount, formatKg } from '/src/lib/estimate.js';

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

// ── Toolbar (top of page) + popup ───────────────────────────────────────────

const GRADE_COLORS = { A: '#1a7f37', B: '#4d9a2a', C: '#b58a00', D: '#d4661c', E: '#c2312b' };
// Same key src/background.js stores each tab's result under.
const RESULT_KEY = `tab:${TAB_ID}`;

let bar = null;
let launcher = null;
let panel = null;
let result = null; // the background's stored result for this tab
let ready = false;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function renderLauncher() {
  if (!launcher) return;
  const chip = launcher.querySelector('.ps-chip');
  chip.textContent = badge.text;
  chip.hidden = !badge.text;
  chip.style.background = badge.color;
  launcher.title = badge.title;
  launcher.setAttribute('aria-label', `${badge.title}. Open the PlanetScore popup`);
}

function summaryHtml() {
  if (!ready) return '<span class="ps-hint">Loading PlanetScore…</span>';
  if (!result) {
    return '<span class="ps-hint">Open any product to see its carbon footprint here.</span>';
  }
  if (!result.ok) {
    return '<span class="ps-hint">PlanetScore couldn\'t find a price for this product.</span>';
  }
  return `
    <span class="ps-grade" style="background:${GRADE_COLORS[result.grade]}">${result.grade}</span>
    <span class="ps-figures">
      <span class="ps-kg">≈ ${esc(formatKg(result.kg))} CO₂e</span>
      <span class="ps-sub">Grade ${result.grade}: ${esc(result.gradeLabel.toLowerCase())} carbon per dollar
        <span class="ps-wide">· like driving ${esc(formatCount(result.miles))} miles</span></span>
    </span>`;
}

function renderToolbar({ flash = false } = {}) {
  if (!bar) return;
  bar.querySelector('.ps-summary').innerHTML = summaryHtml();
  bar.classList.toggle('has-score', Boolean(result?.ok));
  renderLauncher();
  if (flash && result?.ok) {
    bar.classList.remove('ps-flash');
    void bar.offsetWidth; // restart the animation
    bar.classList.add('ps-flash');
  }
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
  if (panel.hidden) return;
  panel.hidden = true;
  panel.querySelector('iframe').srcdoc = '';
  launcher.setAttribute('aria-expanded', 'false');
}

/** Browser-style extension toolbar pinned to the top of the page. */
function mountUi() {
  bar = document.createElement('div');
  bar.className = 'ps-toolbar';
  bar.innerHTML = `
    <div class="ps-inner">
      <span class="ps-tag" title="This store runs the real PlanetScore extension code, no install needed">
        <span aria-hidden="true">🧩</span> Extension preview</span>
      <button class="ps-launcher" aria-expanded="false" aria-haspopup="dialog">
        <span class="ps-icon"><img src="/icons/icon32.png" alt="" width="24" height="24"><span class="ps-chip" hidden></span></span>
        <span class="ps-name">PlanetScore</span>
        <span class="ps-summary" aria-live="polite"></span>
        <span class="ps-open">Details <span aria-hidden="true">▾</span></span>
      </button>
    </div>
    <div class="ps-panel" role="dialog" aria-label="PlanetScore popup" hidden>
      <iframe title="PlanetScore popup"></iframe>
    </div>`;
  document.body.prepend(bar);
  launcher = bar.querySelector('.ps-launcher');
  panel = bar.querySelector('.ps-panel');
  launcher.addEventListener('click', () => (panel.hidden ? openPopup() : closePopup()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePopup(); });
  document.addEventListener('click', (e) => { if (!bar.contains(e.target)) closePopup(); });
  renderToolbar();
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
  // Show the toolbar straight away so the page doesn't jump when it appears.
  mountUi();

  // Content scripts run at document_idle, i.e. by window load; give a real one
  // a moment to mark the page before deciding to stand in for it.
  await new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
  await new Promise((r) => setTimeout(r, 300));
  if (document.documentElement.dataset.planetscoreExtension) {
    bar.remove();
    return;
  }

  window.__planetscorePreview = { chrome: fakeChrome };
  Object.defineProperty(window, 'chrome', { value: fakeChrome, configurable: true, writable: true });
  storageListeners.push((changes, area) => {
    if (area !== 'session' || !(RESULT_KEY in changes)) return;
    result = changes[RESULT_KEY].newValue ?? null;
    ready = true;
    renderToolbar({ flash: true });
  });
  registering = 'background';
  await import('/src/background.js');
  await loadContentScript();
  // Give the content script's first scan a moment before leaving "Loading…".
  setTimeout(() => { ready = true; renderToolbar(); }, 400);
}

start().catch((error) => console.error('PlanetScore preview:', error));
