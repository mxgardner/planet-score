import { CATEGORIES, CATEGORY_BY_ID } from '../lib/categories.js';
import { FACTOR_SOURCE } from '../lib/factors.js';
import { DEFLATOR, PRICE_YEAR, formatCount, formatKg, materialOptions } from '../lib/estimate.js';

const $ = (id) => document.getElementById(id);
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

const SOURCE_LABELS = {
  breadcrumb: 'Amazon category',
  department: 'Amazon department',
  title: 'product title',
  material: 'material in the title',
};

let tabId = null;

function show(state) {
  for (const id of ['state-loading', 'state-empty', 'state-result']) $(id).hidden = id !== state;
}

function showEmpty(title, body) {
  $('empty-title').textContent = title;
  $('empty-body').textContent = body;
  show('state-empty');
}

function buildCategorySelect() {
  const select = $('category');
  const groups = new Map();
  for (const c of CATEGORIES) {
    if (c.kind === 'fallback') continue;
    if (!groups.has(c.group)) groups.set(c.group, []);
    groups.get(c.group).push(c);
  }
  for (const [group, categories] of groups) {
    const og = document.createElement('optgroup');
    og.label = group;
    for (const c of [...categories].sort((a, b) => a.label.localeCompare(b.label))) {
      og.append(new Option(c.label, c.id));
    }
    select.append(og);
  }
  select.append(new Option(CATEGORY_BY_ID.get('general').label, 'general'));
}

function render(result) {
  if (!result) {
    showEmpty(
      'No product detected',
      'Open a product page on Amazon.com to see an estimate of its carbon footprint. If you just installed or updated PlanetScore, reload the page.',
    );
    return;
  }
  if (!result.ok) {
    showEmpty(
      'Price not found',
      'PlanetScore needs a price in US dollars to estimate emissions. Pick a size, color, or seller on the page, or check that the item is in stock.',
    );
    return;
  }

  const { product } = result;
  $('product-title').textContent = product.title;
  $('product-title').title = product.title;
  $('product-price').textContent = usd.format(result.price);

  const grade = $('grade');
  grade.textContent = result.grade;
  grade.style.background = `var(--grade-${result.grade})`;
  $('kg').textContent = formatKg(result.kg);
  $('grade-label').textContent = `Grade ${result.grade}: ${result.gradeLabel.toLowerCase()} carbon per dollar`;
  for (const li of document.querySelectorAll('.scale li')) {
    li.classList.toggle('active', li.dataset.grade === result.grade);
  }

  $('eq-miles').textContent = formatCount(result.miles);
  $('eq-phones').textContent = formatCount(result.phoneCharges);

  // Category & material pickers
  const chosen = result.classification;
  $('category').value = chosen.categoryId;
  const materials = materialOptions(chosen.categoryId);
  $('material-field').hidden = materials.length === 0;
  if (materials.length) {
    const select = $('material');
    const defaultLabel = `Typical (${CATEGORY_BY_ID.get(chosen.categoryId).label.toLowerCase()})`;
    select.replaceChildren(new Option(defaultLabel, ''), ...materials.map((m) => new Option(m.label, m.id)));
    select.value = result.materialId ?? '';
  }

  // Where the category came from
  const note = $('detected-note');
  note.replaceChildren();
  if (chosen.source === 'user') {
    note.append('Category set by you. ');
    const reset = document.createElement('button');
    reset.className = 'link-button';
    reset.textContent = 'Use automatic category';
    reset.addEventListener('click', () => applyOverride(null));
    note.append(reset);
  } else if (chosen.source === 'fallback') {
    note.textContent = "Couldn't recognize this product type, so a general average is used. Pick a category above for a better estimate.";
  } else {
    note.textContent = `Detected from the ${SOURCE_LABELS[chosen.source]}${chosen.matchedTerm ? ` (“${chosen.matchedTerm}”)` : ''}. Not right? Change it above.`;
  }

  $('calc').textContent =
    `${usd.format(result.price)} × ${DEFLATOR.toFixed(3)} (${PRICE_YEAR} → 2022 dollars) = ${usd.format(result.price2022)}. `
    + `${usd.format(result.price2022)} × ${result.factor} kg CO₂e per dollar for “${result.industry}” `
    + `(NAICS ${result.naics}) ≈ ${formatKg(result.kg)} CO₂e.`;

  show('state-result');
}

async function applyOverride(override) {
  const result = await chrome.runtime.sendMessage({ type: 'setOverride', tabId, override });
  render(result);
}

async function init() {
  buildCategorySelect();
  $('source-link').href = FACTOR_SOURCE.url;
  $('source-link').title = FACTOR_SOURCE.name;

  const { showOnPage } = await chrome.storage.sync.get({ showOnPage: true });
  $('show-on-page').checked = showOnPage !== false;
  $('show-on-page').addEventListener('change', (e) => {
    chrome.storage.sync.set({ showOnPage: e.target.checked });
  });

  $('category').addEventListener('change', (e) => {
    applyOverride({ categoryId: e.target.value, materialId: null });
  });
  $('material').addEventListener('change', (e) => {
    applyOverride({ categoryId: $('category').value, materialId: e.target.value || null });
  });

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return render(null);
  tabId = tab.id;
  render(await chrome.runtime.sendMessage({ type: 'getResult', tabId }));
}

init().catch((error) => {
  console.error('PlanetScore popup:', error);
  showEmpty('Something went wrong', String(error?.message ?? error));
});
