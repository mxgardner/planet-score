import { DEPARTMENTS, PRODUCTS, PRODUCT_BY_ASIN } from './catalog.js';

// ── Helpers ──────────────────────────────────────────────────────────────────

const $ = (sel, root = document) => root.querySelector(sel);
const params = new URLSearchParams(location.search);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const money = (n) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const productUrl = (p) => `product.html?asin=${p.asin}`;
const deptUrl = (d) => `index.html?dept=${encodeURIComponent(d)}`;

function deliveryDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function stars(rating) {
  const pct = Math.round((rating / 5) * 100);
  return `<span class="stars" role="img" aria-label="${rating} out of 5 stars">
    <span class="stars-fill" style="width:${pct}%">★★★★★</span>★★★★★</span>`;
}

function thumb(p, size = '') {
  return `<div class="thumb ${size}" style="--h:${p.hue}" aria-hidden="true">${p.emoji}</div>`;
}

function priceHtml(amount) {
  const [whole, frac] = amount.toFixed(2).split('.');
  return `<span class="price"><span class="price-sym">$</span><span class="price-whole">${Number(whole).toLocaleString('en-US')}</span><span class="price-frac">${frac}</span></span>`;
}

// ── Cart (localStorage, per browser) ─────────────────────────────────────────

const CART_KEY = 'cartly-demo-cart';

function readCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) ?? []; } catch { return []; }
}
function writeCart(items) {
  try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch { /* storage blocked */ }
  updateCartCount();
}
function addToCart(asin, variant, qty) {
  const items = readCart();
  const hit = items.find((i) => i.asin === asin && i.variant === variant);
  if (hit) hit.qty = Math.min(hit.qty + qty, 10);
  else items.push({ asin, variant, qty });
  writeCart(items);
}
function unitPrice(item) {
  const p = PRODUCT_BY_ASIN.get(item.asin);
  return p?.variants?.options.find((o) => o.name === item.variant)?.price ?? p?.price ?? 0;
}
function updateCartCount() {
  const n = readCart().reduce((sum, i) => sum + i.qty, 0);
  const el = $('#cart-count');
  if (el) el.textContent = n;
}

// ── Chrome (header / footer) ─────────────────────────────────────────────────

function renderHeader() {
  const q = params.get('q') ?? '';
  const dept = params.get('dept') ?? '';
  $('#site-header').innerHTML = `
    <div class="topbar">
      <a class="logo" href="index.html" aria-label="Cartly home"><span class="logo-mark">◆</span>cartly</a>
      <div class="deliver"><span class="small">Deliver to</span><strong>Demo Shopper</strong></div>
      <form class="search" action="index.html" role="search">
        <select name="dept" aria-label="Department">
          <option value="">All</option>
          ${DEPARTMENTS.map((d) => `<option ${d === dept ? 'selected' : ''}>${esc(d)}</option>`).join('')}
        </select>
        <input name="q" type="search" placeholder="Search Cartly" value="${esc(q)}" aria-label="Search">
        <button type="submit" aria-label="Go">⌕</button>
      </form>
      <div class="account"><span class="small">Hello, sign in</span><strong>Account &amp; Lists</strong></div>
      <a class="cart-link" href="cart.html"><span class="cart-icon">🛒<span id="cart-count">0</span></span><strong>Cart</strong></a>
    </div>
    <nav class="subnav" aria-label="Departments">
      <a href="index.html">☰ All</a>
      ${DEPARTMENTS.map((d) => `<a href="${deptUrl(d)}">${esc(d)}</a>`).join('')}
    </nav>`;
  updateCartCount();
}

function renderFooter() {
  $('#site-footer').innerHTML = `
    <a class="back-top" href="#site-header">Back to top</a>
    <div class="footer-body">
      <p><strong>Cartly</strong> is a demo store for testing the PlanetScore extension.
      It is not a real shop: nothing is sold, shipped or charged, and the products are made up.</p>
    </div>`;
}

// ── Home & search results ────────────────────────────────────────────────────

function productCard(p) {
  return `<article class="card">
    <a href="${productUrl(p)}">${thumb(p)}</a>
    <a class="card-title" href="${productUrl(p)}">${esc(p.title)}</a>
    <div class="rating">${stars(p.rating)} <span class="link">${p.reviews.toLocaleString('en-US')}</span></div>
    <div>${priceHtml(p.price)}${p.listPrice ? ` <span class="list-price">List: <s>${money(p.listPrice)}</s></span>` : ''}</div>
    <div class="small">FREE delivery <strong>${deliveryDate(2)}</strong></div>
  </article>`;
}

function renderHome() {
  const main = $('#main');
  const deals = PRODUCTS.filter((p) => p.listPrice);
  const tiles = DEPARTMENTS.slice(0, 8).map((d) => {
    const items = PRODUCTS.filter((p) => p.crumbs[0] === d).slice(0, 4);
    return `<section class="tile">
      <h2>${esc(d)}</h2>
      <div class="tile-grid">${items.map((p) => `<a href="${productUrl(p)}">${thumb(p, 'sm')}</a>`).join('')}</div>
      <a class="link" href="${deptUrl(d)}">Shop now</a>
    </section>`;
  }).join('');
  main.innerHTML = `
    <div class="hero"><div><h1>Shop the demo store</h1>
      <p>Open any product to see its PlanetScore carbon estimate. The PlanetScore toolbar at the top shows the score as you shop. Click it for the full extension popup, no install needed.</p></div></div>
    <div class="tiles">${tiles}</div>
    <section class="row"><h2>Today's deals</h2>
      <div class="scroller">${deals.map(productCard).join('')}</div></section>`;
}

function renderResults() {
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const dept = params.get('dept') ?? '';
  const sort = params.get('sort') ?? 'featured';
  const minRating = Number(params.get('rating') ?? 0);

  let list = PRODUCTS.filter((p) => (!dept || p.crumbs[0] === dept)
    && (!q || `${p.title} ${p.brand} ${p.crumbs.join(' ')}`.toLowerCase().includes(q))
    && p.rating >= minRating);
  const sorters = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
    reviews: (a, b) => b.reviews - a.reviews,
  };
  if (sorters[sort]) list = [...list].sort(sorters[sort]);

  const withParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    return `index.html?${next}`;
  };
  const label = q ? `"${esc(params.get('q'))}"` : esc(dept || 'all products');

  $('#main').innerHTML = `
    <div class="results-bar">
      <span>${list.length} result${list.length === 1 ? '' : 's'} for <strong class="accent">${label}</strong></span>
      <label>Sort by:
        <select id="sort">
          ${[['featured', 'Featured'], ['price-asc', 'Price: Low to High'], ['price-desc', 'Price: High to Low'],
    ['rating', 'Avg. Customer Review'], ['reviews', 'Most reviews']]
    .map(([v, t]) => `<option value="${v}" ${v === sort ? 'selected' : ''}>${t}</option>`).join('')}
        </select></label>
    </div>
    <div class="results">
      <aside class="filters">
        <h3>Department</h3>
        <ul>${['', ...DEPARTMENTS].map((d) => `<li><a class="${d === dept ? 'active' : ''}" href="${withParam('dept', d)}">${d ? esc(d) : 'Any department'}</a></li>`).join('')}</ul>
        <h3>Customer Reviews</h3>
        <ul>${[4, 3].map((r) => `<li><a class="${r === minRating ? 'active' : ''}" href="${withParam('rating', r === minRating ? '' : String(r))}">${stars(r)} &amp; Up</a></li>`).join('')}</ul>
      </aside>
      <div class="result-list">
        ${list.length ? list.map((p) => `<article class="result">
          <a href="${productUrl(p)}">${thumb(p, 'md')}</a>
          <div>
            <a class="result-title" href="${productUrl(p)}">${esc(p.title)}</a>
            <div class="rating">${stars(p.rating)} <span class="link">${p.reviews.toLocaleString('en-US')}</span></div>
            <div>${priceHtml(p.price)}${p.listPrice ? ` <span class="list-price">List: <s>${money(p.listPrice)}</s></span>` : ''}</div>
            <div class="small">FREE delivery <strong>${deliveryDate(2)}</strong></div>
            <button class="btn btn-add" data-asin="${p.asin}">Add to cart</button>
          </div>
        </article>`).join('') : '<p class="empty">No results. Try a different search or department.</p>'}
      </div>
    </div>`;

  $('#sort').addEventListener('change', (e) => { location.href = withParam('sort', e.target.value); });
  $('#main').addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-add');
    if (!btn) return;
    const p = PRODUCT_BY_ASIN.get(btn.dataset.asin);
    addToCart(p.asin, p.variants?.options.find((o) => o.price === p.price)?.name ?? null, 1);
    btn.textContent = 'Added ✓';
  });
}

// ── Product page ─────────────────────────────────────────────────────────────
// The IDs and classes below (#productTitle, #wayfinding-breadcrumbs_feature_div,
// #corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen, input#ASIN,
// #title_feature_div) are the hooks PlanetScore's content script reads.

function renderProduct() {
  const p = PRODUCT_BY_ASIN.get(params.get('asin'));
  if (!p) {
    $('#main').innerHTML = '<p class="empty">Sorry, we couldn\'t find that product. <a class="link" href="index.html">Back to the store</a></p>';
    return;
  }
  document.title = `${p.title} : Cartly`;
  let variant = p.variants?.options.find((o) => o.price === p.price) ?? p.variants?.options[0] ?? null;
  const price = () => variant?.price ?? p.price;
  const related = PRODUCTS.filter((x) => x.crumbs[0] === p.crumbs[0] && x !== p).slice(0, 6);

  $('#main').innerHTML = `
    <div id="wayfinding-breadcrumbs_feature_div" class="crumbs">
      <ul>${p.crumbs.map((c, i) => `${i ? '<li class="a-breadcrumb-divider" aria-hidden="true">›</li>' : ''}<li><a href="${i ? `index.html?q=${encodeURIComponent(c)}` : deptUrl(c)}">${esc(c)}</a></li>`).join('')}</ul>
    </div>
    <div class="pdp">
      <div class="gallery">
        <div class="gallery-thumbs">${[0, 1, 2].map((i) => `<button class="${i ? '' : 'on'}" data-i="${i}" aria-label="View image ${i + 1}">${p.emoji}</button>`).join('')}</div>
        <div class="gallery-main" style="--h:${p.hue}"><span id="hero-emoji">${p.emoji}</span></div>
      </div>
      <div class="info">
        <div id="title_feature_div"><h1><span id="productTitle">${esc(p.title)}</span></h1></div>
        <a class="link" href="index.html?q=${encodeURIComponent(p.brand)}">Visit the ${esc(p.brand)} Store</a>
        <div class="rating">${p.rating} ${stars(p.rating)} <span class="link">${p.reviews.toLocaleString('en-US')} ratings</span></div>
        <hr>
        <div id="corePriceDisplay_desktop_feature_div">
          <div class="priceToPay">
            ${p.listPrice ? `<span class="deal">-${Math.round((1 - price() / p.listPrice) * 100)}%</span>` : ''}
            <span class="a-offscreen" id="price-offscreen">${money(price())}</span>
            <span aria-hidden="true" id="price-visible">${priceHtml(price())}</span>
          </div>
          ${p.listPrice ? `<div class="small muted">List Price: <s>${money(p.listPrice)}</s></div>` : ''}
        </div>
        ${p.variants ? `<div class="variants">
          <div><span class="muted">${esc(p.variants.label)}:</span> <strong id="variant-name">${esc(variant.name)}</strong></div>
          <div class="variant-buttons">${p.variants.options.map((o) => `<button class="variant ${o === variant ? 'on' : ''}" data-name="${esc(o.name)}">${esc(o.name)}<span class="small">${money(o.price)}</span></button>`).join('')}</div>
        </div>` : ''}
        <h2 class="about">About this item</h2>
        <ul class="bullets">${p.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
        <table class="details"><tbody>
          <tr><th>Brand</th><td>${esc(p.brand)}</td></tr>
          <tr><th>ASIN</th><td>${p.asin}</td></tr>
          <tr><th>Category</th><td>${esc(p.crumbs.at(-1))}</td></tr>
        </tbody></table>
      </div>
      <aside class="buybox">
        <div id="buybox-price">${priceHtml(price())}</div>
        <p class="small">FREE delivery <strong>${deliveryDate(3)}</strong>.<br>
          Or fastest delivery <strong>${deliveryDate(1)}</strong>.</p>
        <p class="in-stock">In Stock</p>
        <form id="buy-form">
          <input type="hidden" id="ASIN" name="ASIN" value="${p.asin}">
          <label class="qty">Quantity:
            <select id="qty">${Array.from({ length: 10 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></label>
          <button class="btn btn-cart" type="submit">Add to Cart</button>
          <button class="btn btn-buy" type="button" id="buy-now">Buy Now</button>
        </form>
        <p id="added" class="added" hidden>✓ Added to cart. <a class="link" href="cart.html">Go to cart</a></p>
        <table class="small seller"><tbody>
          <tr><th>Ships from</th><td>Cartly</td></tr>
          <tr><th>Sold by</th><td>${esc(p.brand)}</td></tr>
          <tr><th>Returns</th><td>30-day refund or replacement</td></tr>
        </tbody></table>
      </aside>
    </div>
    ${related.length ? `<section class="row"><h2>Customers also viewed</h2>
      <div class="scroller">${related.map(productCard).join('')}</div></section>` : ''}`;

  // Changing a variant swaps the price in place, like a real product page.
  $('.variants')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.variant');
    if (!btn) return;
    variant = p.variants.options.find((o) => o.name === btn.dataset.name);
    document.querySelectorAll('.variant').forEach((b) => b.classList.toggle('on', b === btn));
    $('#variant-name').textContent = variant.name;
    $('#price-offscreen').textContent = money(price());
    $('#price-visible').innerHTML = priceHtml(price());
    $('#buybox-price').innerHTML = priceHtml(price());
    const deal = $('.deal');
    if (deal) deal.textContent = `-${Math.max(0, Math.round((1 - price() / p.listPrice) * 100))}%`;
  });

  $('.gallery-thumbs').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    document.querySelectorAll('.gallery-thumbs button').forEach((b) => b.classList.toggle('on', b === btn));
    $('.gallery-main').style.setProperty('--h', (p.hue + Number(btn.dataset.i) * 40) % 360);
  });

  const add = () => addToCart(p.asin, variant?.name ?? null, Number($('#qty').value));
  $('#buy-form').addEventListener('submit', (e) => {
    e.preventDefault();
    add();
    $('#added').hidden = false;
  });
  $('#buy-now').addEventListener('click', () => { add(); location.href = 'cart.html'; });
}

// ── Cart & checkout ──────────────────────────────────────────────────────────

function renderCart() {
  const items = readCart().filter((i) => PRODUCT_BY_ASIN.has(i.asin));
  const count = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + unitPrice(i) * i.qty, 0);

  if (params.has('ordered')) {
    $('#main').innerHTML = `<div class="panel confirm"><h1>✓ Order placed, thanks!</h1>
      <p>This is a demo, so nothing was charged or shipped.</p>
      <a class="btn btn-cart" href="index.html">Continue shopping</a></div>`;
    return;
  }

  $('#main').innerHTML = `
    <div class="cart">
      <section class="panel">
        <h1>Shopping Cart</h1>
        ${items.length ? `<div class="muted right">Price</div>
        ${items.map((item, idx) => {
    const p = PRODUCT_BY_ASIN.get(item.asin);
    return `<div class="cart-item">
            <a href="${productUrl(p)}">${thumb(p, 'md')}</a>
            <div>
              <a class="result-title" href="${productUrl(p)}">${esc(p.title)}</a>
              <p class="in-stock small">In Stock</p>
              ${item.variant ? `<p class="small"><strong>${esc(p.variants.label)}:</strong> ${esc(item.variant)}</p>` : ''}
              <div class="cart-actions">
                <select data-idx="${idx}" class="cart-qty" aria-label="Quantity">${Array.from({ length: 10 }, (_, n) => `<option ${n + 1 === item.qty ? 'selected' : ''}>${n + 1}</option>`).join('')}</select>
                <button class="link-btn" data-remove="${idx}">Delete</button>
              </div>
            </div>
            <strong>${money(unitPrice(item))}</strong>
          </div>`;
  }).join('')}
        <p class="right">Subtotal (${count} item${count === 1 ? '' : 's'}): <strong>${money(subtotal)}</strong></p>`
    : '<p>Your cart is empty. <a class="link" href="index.html">Continue shopping</a></p>'}
      </section>
      ${items.length ? `<aside class="panel checkout">
        <p class="small in-stock">✓ Your order qualifies for FREE delivery.</p>
        <p>Subtotal (${count} item${count === 1 ? '' : 's'}): <strong>${money(subtotal)}</strong></p>
        <button class="btn btn-cart" id="checkout">Proceed to checkout</button>
      </aside>` : ''}
    </div>`;
}

// Delegated once; renderCart() re-renders #main's contents in place.
function bindCart() {
  // Indexes in the markup refer to the filtered list, so drop unknown items first.
  const known = () => readCart().filter((i) => PRODUCT_BY_ASIN.has(i.asin));
  $('#main').addEventListener('change', (e) => {
    if (!e.target.matches('.cart-qty')) return;
    const all = known();
    all[e.target.dataset.idx].qty = Number(e.target.value);
    writeCart(all);
    renderCart();
  });
  $('#main').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      const all = known();
      all.splice(Number(rm.dataset.remove), 1);
      writeCart(all);
      renderCart();
    } else if (e.target.id === 'checkout') {
      writeCart([]);
      location.href = 'cart.html?ordered=1';
    }
  });
}

// ── Boot ─────────────────────────────────────────────────────────────────────

renderHeader();
renderFooter();
const page = document.body.dataset.page;
if (page === 'product') renderProduct();
else if (page === 'cart') { renderCart(); bindCart(); }
else if (params.has('q') || params.has('dept')) renderResults();
else renderHome();
