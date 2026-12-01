import { CATEGORIES, CATEGORY_BY_ID, FALLBACK_CATEGORY_ID } from './categories.js';
import { FACTORS } from './factors.js';

/**
 * Prices on the page are in today's dollars, but the EPA factors are per 2022
 * USD. Deflate with the U.S. CPI-U annual average (BLS series CUUR0000SA0).
 * Update PRICE_YEAR / CPI_PRICE_YEAR when a newer full-year average is out.
 */
export const CPI_2022 = 292.655;
export const PRICE_YEAR = 2024;
export const CPI_PRICE_YEAR = 313.689;
export const DEFLATOR = CPI_2022 / CPI_PRICE_YEAR;

/** EPA Greenhouse Gas Equivalencies Calculator (2024 update). */
export const KG_PER_MILE_DRIVEN = 0.393;
export const KG_PER_PHONE_CHARGE = 0.0124;

/** Intensity bands in kg CO2e per 2022 USD. */
export const GRADES = [
  { grade: 'A', max: 0.15, label: 'Very low' },
  { grade: 'B', max: 0.25, label: 'Low' },
  { grade: 'C', max: 0.4, label: 'Moderate' },
  { grade: 'D', max: 0.7, label: 'High' },
  { grade: 'E', max: Infinity, label: 'Very high' },
];

// ── Term matching ──────────────────────────────────────────────────────────

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function termRegex(term) {
  const body = escapeRe(term.toLowerCase()).replace(/\s+/g, '\\s+');
  // Whole word/phrase, allowing a simple plural, without matching inside words.
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}(?:s|es)?(?![\\p{L}\\p{N}])`, 'iu');
}

const MATCHERS = CATEGORIES.flatMap((category) =>
  category.terms.map((term) => ({
    category,
    term,
    kind: category.kind ?? 'product',
    re: termRegex(term),
  })),
);

/** How many characters longer a title term must be to beat a breadcrumb term. */
const TITLE_SPECIFICITY_MARGIN = 3;

const normalize = (text) =>
  String(text ?? '')
    .replace(/&amp;/g, '&')
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Best match in `text` among matchers of the given kind.
 * Products: longest (most specific) term wins, then earliest.
 * Materials: earliest wins (the primary material is usually named first), then longest.
 */
function bestMatch(text, kind) {
  const t = normalize(text);
  if (!t) return null;
  let best = null;
  for (const m of MATCHERS) {
    if (m.kind !== kind) continue;
    const hit = m.re.exec(t);
    if (!hit) continue;
    const better =
      !best ||
      (kind === 'material'
        ? hit.index < best.index || (hit.index === best.index && m.term.length > best.term.length)
        : m.term.length > best.term.length ||
          (m.term.length === best.term.length && hit.index < best.index));
    if (better) {
      best = { category: m.category, term: m.term, index: hit.index };
    }
  }
  return best;
}

/**
 * Work out what kind of product this is.
 *
 * Order of precedence:
 *   1. Breadcrumbs, most specific first (excluding the top-level department),
 *      unless the title names a clearly more specific product type
 *   2. Product type named in the title
 *   3. Top-level department breadcrumb
 *   4. Material named in the title
 *   5. General merchandise
 *
 * @param {{ title?: string, breadcrumbs?: string[] }} product
 */
export function classify({ title = '', breadcrumbs = [] } = {}) {
  const crumbs = breadcrumbs.map(normalize).filter(Boolean);
  const material = bestMatch(title, 'material');
  const materialId = material?.category.id ?? null;

  const found = (match, source) => ({
    categoryId: match.category.id,
    materialId,
    source,
    matchedTerm: match.term,
  });

  const fromTitle = bestMatch(title, 'product');
  for (const crumb of crumbs.slice(1).reverse()) {
    const m = bestMatch(crumb, 'product');
    if (!m) continue;
    // e.g. breadcrumb "Food" vs. title "...Dry Dog Food..." → trust the title.
    if (fromTitle && fromTitle.term.length > m.term.length + TITLE_SPECIFICITY_MARGIN) {
      return found(fromTitle, 'title');
    }
    return found(m, 'breadcrumb');
  }
  if (fromTitle) return found(fromTitle, 'title');
  if (crumbs[0]) {
    const m = bestMatch(crumbs[0], 'product');
    if (m) return found(m, 'department');
  }
  if (material) return found(material, 'material');
  return { categoryId: FALLBACK_CATEGORY_ID, materialId, source: 'fallback', matchedTerm: null };
}

// ── Price parsing ──────────────────────────────────────────────────────────

/**
 * Parse a US-dollar price string like "$1,299.99", "$24.99 - $39.99" or
 * "24.99". Returns the first price found, or null.
 */
export function parsePrice(text) {
  if (typeof text === 'number') return Number.isFinite(text) && text > 0 ? text : null;
  const m = String(text ?? '').match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/);
  if (!m) return null;
  const value = Number(m[0].replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
}

// ── Estimation ─────────────────────────────────────────────────────────────

export function gradeFor(intensity) {
  return GRADES.find((g) => intensity <= g.max);
}

/** NAICS code for a category, refined by material when the category supports it. */
export function resolveNaics(categoryId, materialId) {
  const category = CATEGORY_BY_ID.get(categoryId) ?? CATEGORY_BY_ID.get(FALLBACK_CATEGORY_ID);
  const refined = materialId ? category.materials?.[materialId] : undefined;
  return { category, naics: refined ?? category.naics, refinedByMaterial: Boolean(refined) };
}

/**
 * @param {{ price: number, categoryId: string, materialId?: string|null }} input
 */
export function estimate({ price, categoryId, materialId = null }) {
  const { category, naics, refinedByMaterial } = resolveNaics(categoryId, materialId);
  const { factor, title: industry } = FACTORS[naics];
  const price2022 = price * DEFLATOR;
  const kg = price2022 * factor;
  const g = gradeFor(factor);
  return {
    categoryId: category.id,
    categoryLabel: category.label,
    materialId: refinedByMaterial ? materialId : null,
    materialLabel: refinedByMaterial ? materialLabel(materialId) : null,
    naics,
    industry,
    factor,
    price,
    price2022,
    kg,
    grade: g.grade,
    gradeLabel: g.label,
    miles: kg / KG_PER_MILE_DRIVEN,
    phoneCharges: kg / KG_PER_PHONE_CHARGE,
  };
}

/**
 * Full pipeline from scraped page data to an estimate.
 * `override` ({ categoryId, materialId }) comes from the user's manual choice.
 */
export function analyzeProduct(product, override = null) {
  const price = parsePrice(product.priceText ?? product.price);
  const auto = classify(product);
  const choice = override?.categoryId && CATEGORY_BY_ID.has(override.categoryId)
    ? { categoryId: override.categoryId, materialId: override.materialId ?? null, source: 'user', matchedTerm: null }
    : auto;
  if (price == null) {
    return { ok: false, reason: 'no-price', classification: choice };
  }
  return { ok: true, classification: choice, auto, ...estimate({ price, ...choice }) };
}

/** "Cast iron goods" → "Cast iron". */
export function materialLabel(materialId) {
  return (CATEGORY_BY_ID.get(materialId)?.label ?? materialId).replace(/ goods$/i, '');
}

/** Categories that offer material variants → list of { id, label }. */
export function materialOptions(categoryId) {
  const category = CATEGORY_BY_ID.get(categoryId);
  return Object.keys(category?.materials ?? {}).map((id) => ({ id, label: materialLabel(id) }));
}

// ── Formatting ─────────────────────────────────────────────────────────────

export function formatKg(kg) {
  if (kg >= 1000) return `${(kg / 1000).toFixed(kg >= 10000 ? 0 : 1)} t`;
  if (kg >= 100) return `${Math.round(kg)} kg`;
  if (kg >= 10) return `${kg.toFixed(1)} kg`;
  if (kg >= 0.1) return `${kg.toFixed(2)} kg`;
  return `${Math.round(kg * 1000)} g`;
}

/** Up to 4 characters for the toolbar badge. */
export function formatBadge(kg) {
  if (kg >= 999500) return '1kt+';
  if (kg >= 9950) return `${Math.round(kg / 1000)}t`;
  if (kg >= 999.5) return `${(kg / 1000).toFixed(1)}t`;
  if (kg >= 9.95) return String(Math.round(kg));
  return kg.toFixed(1);
}

export function formatCount(n) {
  if (n >= 100) return Math.round(n).toLocaleString('en-US');
  if (n >= 10) return n.toFixed(0);
  if (n >= 1) return n.toFixed(1);
  return n.toFixed(2);
}
