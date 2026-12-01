// PlanetScore content script — runs on Amazon.com pages.
// Scrapes product title, price and breadcrumbs, sends them to the service
// worker for scoring, and shows the result beside the product title.
(() => {
  const HOST_ID = 'planetscore-badge-host';

  // If an older copy of this script is still running (e.g. after the
  // extension was updated and re-injected), shut it down first.
  window.__planetscore?.destroy?.();
  document.getElementById(HOST_ID)?.remove();

  // Tell the local demo store the real extension is running, so its built-in
  // preview (demo/assets/planetscore-preview.js) stays off. Not set on Amazon.
  if (location.hostname === 'localhost') document.documentElement.dataset.planetscoreExtension = 'true';

  const PRICE_SELECTORS = [
    '#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen',
    '#corePrice_feature_div .priceToPay .a-offscreen',
    '#corePrice_desktop .priceToPay .a-offscreen',
    '#apex_desktop .priceToPay .a-offscreen',
    '#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price) .a-offscreen',
    '#corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen',
    '#apex_desktop .a-price:not(.a-text-price) .a-offscreen',
    '#tmmSwatches .a-button-selected .slot-price',
    '#tmm-grid-swatch-container .a-button-selected .slot-price',
    '#kindle-price',
    '#price',
    '#priceblock_dealprice',
    '#priceblock_ourprice',
    '#priceblock_saleprice',
    '#price_inside_buybox',
    '#newBuyBoxPrice',
    '#buybox .a-price .a-offscreen',
  ];

  const text = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

  function scrapePrice() {
    for (const sel of PRICE_SELECTORS) {
      for (const el of document.querySelectorAll(sel)) {
        const t = text(el);
        if (/\$\s*\d/.test(t)) return t;
      }
    }
    // Split whole/fraction rendering without an .a-offscreen copy.
    const whole = document.querySelector('#corePriceDisplay_desktop_feature_div .a-price-whole, #corePrice_feature_div .a-price-whole');
    if (whole) {
      const fraction = whole.parentElement?.querySelector('.a-price-fraction');
      const w = text(whole).replace(/[^\d,]/g, '');
      const f = text(fraction).replace(/\D/g, '');
      if (w) return `$${w}${f ? `.${f}` : ''}`;
    }
    return null;
  }

  function scrapeBreadcrumbs() {
    const crumbs = [...document.querySelectorAll(
      '#wayfinding-breadcrumbs_feature_div li:not(.a-breadcrumb-divider) a, #wayfinding-breadcrumbs_container li:not(.a-breadcrumb-divider) a',
    )].map(text).filter(Boolean);
    if (crumbs.length) return crumbs;
    // Some pages (e.g. books) have no breadcrumb trail; use the department nav.
    const dept = text(document.querySelector('#nav-subnav .nav-a.nav-b .nav-a-content'))
      || document.querySelector('#nav-subnav')?.getAttribute('data-category');
    return dept ? [dept] : [];
  }

  function scrapeAsin() {
    const input = document.querySelector('input#ASIN, input[name="ASIN"]');
    if (input?.value) return input.value;
    const m = location.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i);
    return m ? m[1].toUpperCase() : null;
  }

  function scrape() {
    const title = text(document.querySelector('#productTitle, #ebooksProductTitle'));
    if (!title) return null;
    return {
      asin: scrapeAsin(),
      title,
      priceText: scrapePrice(),
      breadcrumbs: scrapeBreadcrumbs(),
      url: location.href.split('?')[0],
    };
  }

  // ── On-page badge ─────────────────────────────────────────────────────────

  const GRADE_COLORS = { A: '#1a7f37', B: '#4d9a2a', C: '#b58a00', D: '#d4661c', E: '#c2312b' };

  const fmtKg = (kg) =>
    kg >= 1000 ? `${(kg / 1000).toFixed(1)} t`
      : kg >= 10 ? `${kg.toFixed(1)} kg`
        : kg >= 0.1 ? `${kg.toFixed(2)} kg`
          : `${Math.round(kg * 1000)} g`;
  const fmtNum = (n) => (n >= 100 ? Math.round(n).toLocaleString('en-US') : n >= 10 ? n.toFixed(0) : n.toFixed(1));

  let host = null;
  let lastResult = null;
  let showOnPage = true;
  let destroyed = false;

  function renderBadge(result) {
    if (destroyed) return;
    lastResult = result;
    if (!showOnPage || !result?.ok) {
      host?.remove();
      host = null;
      return;
    }
    const anchor = document.querySelector('#title_feature_div, #titleSection, #title')
      ?? document.querySelector('#productTitle')?.parentElement;
    if (!anchor) return;

    if (!host || !host.isConnected) {
      // Clear any badge left behind by an older copy of this script.
      document.querySelectorAll(`#${HOST_ID}`).forEach((el) => el.remove());
      host = document.createElement('div');
      host.id = HOST_ID;
      host.attachShadow({ mode: 'open' });
      anchor.insertAdjacentElement('afterend', host);
    }

    const color = GRADE_COLORS[result.grade];
    const variant = result.materialLabel ? ` (${result.materialLabel.toLowerCase()})` : '';
    host.shadowRoot.innerHTML = `
      <style>
        :host { all: initial; display: block; margin: 6px 0 10px; }
        .badge {
          display: inline-flex; align-items: center; gap: 10px; flex-wrap: wrap;
          font: 13px/1.35 "Amazon Ember", Arial, sans-serif; color: #0f1111;
          background: #f3f8f2; border: 1px solid #cfe3cc; border-radius: 8px;
          padding: 6px 10px 6px 6px;
        }
        .grade {
          display: inline-grid; place-items: center; width: 26px; height: 26px;
          border-radius: 6px; color: #fff; font-weight: 700; font-size: 15px;
          background: ${color};
        }
        .kg { font-weight: 700; }
        .muted { color: #565959; }
        .brand { color: #1a7f37; font-weight: 700; letter-spacing: .01em; }
      </style>
      <div class="badge" role="note">
        <span class="grade" aria-hidden="true"></span>
        <span><span class="brand">PlanetScore</span>
          <span class="muted">≈</span> <span class="kg"></span> CO₂e
          <span class="muted"> · like driving <span class="miles"></span> mi</span></span>
      </div>`;
    const root = host.shadowRoot;
    root.querySelector('.grade').textContent = result.grade;
    root.querySelector('.kg').textContent = fmtKg(result.kg);
    root.querySelector('.miles').textContent = fmtNum(result.miles);
    root.querySelector('.badge').title =
      `Estimated supply-chain emissions for ${result.categoryLabel}${variant}, based on price `
      + `(${result.factor} kg CO₂e per 2022 USD). Grade ${result.grade}: ${result.gradeLabel.toLowerCase()} `
      + 'carbon per dollar. Click the PlanetScore toolbar icon for details or to change the category.';
    root.querySelector('.badge').setAttribute('aria-label',
      `PlanetScore grade ${result.grade}, about ${fmtKg(result.kg)} CO2e`);
  }

  // ── Messaging ─────────────────────────────────────────────────────────────

  const contextAlive = () => {
    try { return Boolean(chrome.runtime?.id); } catch { return false; }
  };

  let lastSignature = null;
  let observer = null;
  let timer = null;

  async function send(force = false) {
    if (destroyed) return;
    if (!contextAlive()) return destroy();
    const product = scrape();
    const signature = JSON.stringify(product);
    if (!force && signature === lastSignature) return;
    lastSignature = signature;
    try {
      if (!product) {
        await chrome.runtime.sendMessage({ type: 'noProduct' });
        renderBadge(null);
        return;
      }
      renderBadge(await chrome.runtime.sendMessage({ type: 'product', product }));
    } catch (error) {
      if (!contextAlive()) destroy();
      else console.debug('PlanetScore:', error);
    }
  }

  function onMessage(message, _sender, sendResponse) {
    if (message?.type === 'result') renderBadge(message.result);
    else if (message?.type === 'rescan') send(true);
    sendResponse?.({ ok: true });
  }

  function onStorageChange(changes, area) {
    if (area === 'sync' && 'showOnPage' in changes) {
      showOnPage = changes.showOnPage.newValue !== false;
      renderBadge(lastResult);
    }
  }

  function destroy() {
    destroyed = true;
    observer?.disconnect();
    clearTimeout(timer);
    host?.remove();
    try {
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.storage.onChanged.removeListener(onStorageChange);
    } catch { /* context already gone */ }
    if (window.__planetscore?.destroy === destroy) delete window.__planetscore;
  }

  window.__planetscore = { destroy };

  chrome.runtime.onMessage.addListener(onMessage);
  chrome.storage.onChanged.addListener(onStorageChange);

  chrome.storage.sync.get({ showOnPage: true }).then((s) => {
    showOnPage = s.showOnPage !== false;
    send(true);
  }, () => send(true));

  // Amazon swaps price/title in place when a different size/colour is chosen.
  observer = new MutationObserver((mutations) => {
    if (host && mutations.every((m) => host.contains(m.target) || [...m.addedNodes].includes(host))) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Amazon sometimes re-renders the title block, dropping our badge.
      if (showOnPage && lastResult?.ok && !host?.isConnected) renderBadge(lastResult);
      send(false);
    }, 600);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });

  window.addEventListener('pageshow', (e) => { if (e.persisted) send(true); });
})();
