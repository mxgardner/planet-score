# PlanetScore

A Chrome extension that estimates the carbon footprint of products on Amazon.com.

On any product page, PlanetScore shows a grade (A–E) and an estimate in kg CO₂e beside the product title, and puts the number on the toolbar icon. Open the popup to see:
- real-world equivalents
- how the number was calculated
- a picker to correct the product category or material when the automatic guess is wrong (your choice is remembered per product)

## How the estimate works

PlanetScore makes a **spend-based** estimate:

```
kg CO₂e ≈ price × (CPI 2022 / CPI 2024) × emission factor for the product's industry
```

1. **Classify.** The product is matched to one of ~100 categories using Amazon's breadcrumb trail and the product title. If the title names a material (e.g. stainless steel, glass, cast iron) and the category has material variants, the factor is refined.
2. **Look up a factor.** Each category maps to a 2017 NAICS industry code. The factor comes from the U.S. EPA's [Supply Chain Greenhouse Gas Emission Factors v1.3.0](https://doi.org/10.23719/1531143), in kg CO₂e per 2022 USD at purchaser price (factors *with* margins). The dataset is public domain.
3. **Adjust for inflation.** Page prices are deflated to 2022 dollars with the BLS CPI-U annual average (constants in [src/lib/estimate.js](src/lib/estimate.js)).
4. **Grade.** The grade reflects carbon *intensity* (kg CO₂e per dollar), so cheap-but-dirty and expensive-but-clean items are both visible:

   | Grade | kg CO₂e per 2022 USD |
   |-------|----------------------|
   | A | ≤ 0.15 |
   | B | ≤ 0.25 |
   | C | ≤ 0.40 |
   | D | ≤ 0.70 |
   | E | > 0.70 |

Equivalents use the EPA Greenhouse Gas Equivalencies Calculator: 0.393 kg CO₂e per mile in an average gasoline car, and 0.0124 kg CO₂ per smartphone charge.

**Limitations.** These are industry averages, so the estimate can't tell one brand from another. It covers emissions up to the point of sale and excludes shipping to you, use, and disposal. Only US-dollar prices on amazon.com are supported. Use it to compare categories and order-of-magnitude impact, not to rank near-identical products.

## Install (development)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.
3. Visit any product page on amazon.com.

Requires Chrome 116+.

## Development

Requires Node.js 20+.

```sh
npm install        # ESLint (the only dev dependency)
npm test           # unit tests (node:test)
npm run lint
npm run package    # lint + test, then zip to dist/planetscore-<version>.zip for the Chrome Web Store
npm run demo       # demo store at http://localhost:8080 (PORT=… to change)
```

### Demo store

`demo/` is **Cartly**, a made-up store for trying the extension without Amazon. It has a home page, search with filters and sorting, product pages with size/color variants that change the price in place, and a cart and checkout that run only in your browser.

Product pages use the same element IDs the content script reads on Amazon (`#productTitle`, the breadcrumb trail, `.priceToPay .a-offscreen`, `input#ASIN`). The 28 products in `demo/assets/catalog.js` cover a range of categories and grades. To try it: run `npm run demo`, reload the unpacked extension, and open any product.

**PlanetScore runs on the store without installing anything.** [demo/assets/planetscore-preview.js](demo/assets/planetscore-preview.js) loads the extension's own `src/background.js`, `src/content.js` and `src/popup/popup.html` unchanged. A small fake `chrome.*` API stands in for the browser: messages, storage, and an extension toolbar pinned to the top of every page. The toolbar shows the current product's grade, kg CO₂e and toolbar badge, and opens the real popup as a dropdown. If the real extension is installed, its content script marks the page (localhost only) and the preview stays off, so you see the real extension instead.

The development manifest also matches `http://localhost/*` so the extension runs on the demo store. `npm run package` removes the localhost entries from the zipped manifest, so the Web Store build only asks for amazon.com.

### Project layout

```
manifest.json               Manifest V3
src/background.js           Service worker: scoring, toolbar badge, per-tab state, overrides
src/content.js              Runs on amazon.com: scrapes title/price/breadcrumbs, renders on-page badge
src/popup/                  Toolbar popup (HTML/CSS/JS module)
src/lib/categories.js       Category → NAICS mapping and matching keywords   ← edit to improve classification
src/lib/estimate.js         Classification, price parsing, estimation, formatting (shared, unit-tested)
src/lib/factors.js          GENERATED emission factors (subset of the EPA dataset)
data/source/                EPA source CSV
scripts/build-data.mjs      Regenerates src/lib/factors.js from the CSV
scripts/make-icons.py       Renders icons/icon*.png from icons/leaf-source.png (stdlib only)
scripts/package.mjs         Builds the Web Store zip (strips localhost matches)
scripts/demo-server.mjs     Serves demo/ on localhost
demo/                       Cartly demo store; runs the extension in-page as a preview
test/                       Unit tests
```

### Common tasks

- **Improve classification:** add terms or categories in `src/lib/categories.js`, then add a case to `test/estimate.test.js`. If you add a new NAICS code, run `npm run build:data`.
- **Update emission factors:** drop a newer EPA CSV in `data/source/`, update the path in `scripts/build-data.mjs`, and run `npm run build:data`. Also update `CPI_2022` / the dollar year in `src/lib/estimate.js` if the factors' base year changes.
- **Update the inflation adjustment:** change `PRICE_YEAR` and `CPI_PRICE_YEAR` in `src/lib/estimate.js` when a newer CPI-U annual average is published.
- **Release:** bump `version` in both `manifest.json` and `package.json` (the package script checks they match), then run `npm run package`.

## Privacy

PlanetScore makes no network requests. Product data is read from the page and processed locally. Your category corrections are stored in `chrome.storage.local`, and the on-page display setting is stored in `chrome.storage.sync`.

## History

PlanetScore began as a hackathon project. It originally used EXIOBASE factors (in EUR) produced through openLCA's IPC interface. Version 2.0 switched to the U.S. EPA dataset because it is published per NAICS industry in USD, which fits amazon.com directly and can be rebuilt with a single script.
