/**
 * Demo catalog. Breadcrumbs and titles are written to exercise PlanetScore's
 * classifier (breadcrumb match, title match, material refinement, fallback).
 *
 * variants: each option may override the price, so choosing one swaps the
 * price in place — the same thing the extension's MutationObserver watches for.
 */
export const DEPARTMENTS = [
  'Electronics',
  'Home & Kitchen',
  'Clothing, Shoes & Jewelry',
  'Grocery & Gourmet Food',
  'Sports & Outdoors',
  'Toys & Games',
  'Books',
  'Pet Supplies',
  'Tools & Home Improvement',
  'Beauty & Personal Care',
];

export const PRODUCTS = [
  {
    asin: 'CW1000LAP1', emoji: '💻', hue: 210,
    title: 'Nimbus 14 Laptop, 14" FHD Display, 16GB RAM, 512GB SSD, Backlit Keyboard, Slate Gray',
    brand: 'Nimbus', price: 649.99, listPrice: 799.99, rating: 4.5, reviews: 3821,
    crumbs: ['Electronics', 'Computers & Accessories', 'Computers & Tablets', 'Laptops'],
    variants: { label: 'Memory', options: [
      { name: '8GB / 256GB', price: 529.99 },
      { name: '16GB / 512GB', price: 649.99 },
      { name: '32GB / 1TB', price: 899.99 },
    ] },
    bullets: [
      '14-inch full HD anti-glare display with slim bezels',
      'Up to 12 hours of battery life on a single charge',
      'Aluminum chassis weighs just 2.9 lb',
      'Wi-Fi 6, two USB-C ports, HDMI and a headphone jack',
    ],
  },
  {
    asin: 'CW1000HP02', emoji: '🎧', hue: 260,
    title: 'Hushline Wireless Noise Cancelling Headphones, 40H Playtime, Bluetooth 5.3, Over-Ear',
    brand: 'Hushline', price: 89.99, listPrice: 129.99, rating: 4.4, reviews: 12408,
    crumbs: ['Electronics', 'Headphones, Earbuds & Accessories', 'Headphones'],
    variants: { label: 'Color', options: [
      { name: 'Midnight', price: 89.99 }, { name: 'Sand', price: 89.99 }, { name: 'Sage', price: 94.99 },
    ] },
    bullets: [
      'Hybrid active noise cancelling blocks up to 95% of ambient noise',
      '40 hours of playtime; 5 minutes of charging gives 3 hours',
      'Memory-foam ear cushions for all-day comfort',
      'Fold-flat design with travel case included',
    ],
  },
  {
    asin: 'CW1000PB03', emoji: '🔋', hue: 140,
    title: 'Voltwise 20000mAh Power Bank, USB-C PD 22.5W Fast Charging Portable Charger',
    brand: 'Voltwise', price: 32.99, rating: 4.6, reviews: 8734,
    crumbs: ['Electronics', 'Cell Phones & Accessories', 'Chargers & Power Adapters', 'Portable Power Banks'],
    bullets: [
      'Charges most phones 4–5 times',
      'Two USB-A ports and one USB-C port, use all three at once',
      'LED display shows remaining charge',
    ],
  },
  {
    asin: 'CW1000TV04', emoji: '📺', hue: 200,
    title: 'Clearview 55-Inch 4K UHD Smart TV with HDR10 and Built-In Streaming Apps',
    brand: 'Clearview', price: 379.99, listPrice: 449.99, rating: 4.3, reviews: 2210,
    crumbs: ['Electronics', 'Television & Video', 'Televisions'],
    variants: { label: 'Size', options: [
      { name: '43"', price: 279.99 }, { name: '55"', price: 379.99 }, { name: '65"', price: 529.99 },
    ] },
    bullets: [
      '4K Ultra HD resolution with HDR10 support',
      'Three HDMI ports, including one with eARC',
      'Voice remote included',
    ],
  },
  {
    asin: 'CW2000SK05', emoji: '🍳', hue: 20,
    title: 'Hearthstone 12-Inch Pre-Seasoned Cast Iron Skillet with Helper Handle',
    brand: 'Hearthstone', price: 29.95, rating: 4.8, reviews: 25110,
    crumbs: ['Home & Kitchen', 'Kitchen & Dining', 'Cookware', 'Skillets'],
    bullets: [
      'Pre-seasoned with vegetable oil, ready to use',
      'Use on the stove, in the oven, on the grill or over a campfire',
      'Even heat retention for searing and baking',
    ],
  },
  {
    asin: 'CW2000WB06', emoji: '🧴', hue: 180,
    title: 'Trailmate Insulated Stainless Steel Water Bottle, 32 oz, Leakproof Lid',
    brand: 'Trailmate', price: 24.99, rating: 4.7, reviews: 6602,
    crumbs: ['Home & Kitchen', 'Kitchen & Dining', 'Storage & Organization', 'Water Bottles'],
    variants: { label: 'Size', options: [
      { name: '18 oz', price: 19.99 }, { name: '32 oz', price: 24.99 }, { name: '40 oz', price: 29.99 },
    ] },
    bullets: [
      'Double-wall vacuum insulation keeps drinks cold 24 hours, hot 12 hours',
      'Dishwasher-safe powder coat finish',
      'Fits most car cup holders (18 oz and 32 oz sizes)',
    ],
  },
  {
    asin: 'CW2000AF07', emoji: '🍟', hue: 30,
    title: 'Crispwell 6-Quart Air Fryer with Digital Touchscreen and 8 Presets',
    brand: 'Crispwell', price: 79.99, listPrice: 99.99, rating: 4.6, reviews: 18320,
    crumbs: ['Home & Kitchen', 'Kitchen & Dining', 'Small Appliances', 'Air Fryers'],
    bullets: [
      'Cooks with up to 95% less oil than deep frying',
      'Nonstick, dishwasher-safe basket',
      'Shake reminder and automatic shut-off',
    ],
  },
  {
    asin: 'CW2000DS08', emoji: '🍽️', hue: 45,
    title: 'Linden Stoneware 16-Piece Dinnerware Set, Service for 4, Speckled White',
    brand: 'Linden', price: 64.99, rating: 4.5, reviews: 1940,
    crumbs: ['Home & Kitchen', 'Kitchen & Dining', 'Dining & Entertaining', 'Dinnerware Sets'],
    bullets: [
      'Four each of dinner plates, salad plates, bowls and mugs',
      'Microwave, dishwasher and oven safe',
      'Reactive glaze — every piece is slightly different',
    ],
  },
  {
    asin: 'CW2000TW09', emoji: '🛁', hue: 330,
    title: 'Cottonfield 6-Piece Bath Towel Set, 100% Cotton, Quick Dry',
    brand: 'Cottonfield', price: 34.99, rating: 4.4, reviews: 4877,
    crumbs: ['Home & Kitchen', 'Bath', 'Towels', 'Bath Towels'],
    variants: { label: 'Color', options: [
      { name: 'White', price: 34.99 }, { name: 'Gray', price: 34.99 }, { name: 'Navy', price: 36.99 },
    ] },
    bullets: ['Two bath towels, two hand towels, two washcloths', 'Soft and absorbent 600 GSM cotton'],
  },
  {
    asin: 'CW3000TS10', emoji: '👕', hue: 0,
    title: "Everyday Men's Crew Neck T-Shirt, 100% Organic Cotton, 3-Pack",
    brand: 'Everyday', price: 27.99, rating: 4.3, reviews: 9201,
    crumbs: ['Clothing, Shoes & Jewelry', 'Men', 'Clothing', 'Shirts', 'T-Shirts'],
    variants: { label: 'Size', options: [
      { name: 'S', price: 27.99 }, { name: 'M', price: 27.99 }, { name: 'L', price: 27.99 }, { name: 'XL', price: 29.99 },
    ] },
    bullets: ['Pre-shrunk, tag-free collar', 'Machine wash cold, tumble dry low'],
  },
  {
    asin: 'CW3000RS11', emoji: '👟', hue: 350,
    title: "Strider Women's Running Shoes, Lightweight Breathable Mesh Sneakers",
    brand: 'Strider', price: 59.99, listPrice: 74.99, rating: 4.5, reviews: 3360,
    crumbs: ['Clothing, Shoes & Jewelry', 'Women', 'Shoes', 'Athletic', 'Running'],
    variants: { label: 'Size', options: [
      { name: '6', price: 59.99 }, { name: '7', price: 59.99 }, { name: '8', price: 59.99 }, { name: '9', price: 59.99 },
    ] },
    bullets: ['Responsive foam midsole', 'Rubber outsole with multi-directional grip', 'Removable cushioned insole'],
  },
  {
    asin: 'CW3000BP12', emoji: '🎒', hue: 100,
    title: 'Packwell 30L Travel Backpack with Laptop Compartment, Water-Resistant',
    brand: 'Packwell', price: 45.99, rating: 4.6, reviews: 7712,
    crumbs: ['Clothing, Shoes & Jewelry', 'Luggage & Travel Gear', 'Backpacks'],
    bullets: ['Padded sleeve fits laptops up to 16"', 'Opens flat for airport security', 'Hidden anti-theft back pocket'],
  },
  {
    asin: 'CW4000CB13', emoji: '☕', hue: 25,
    title: 'Morning Ridge Whole Bean Coffee, Medium Roast, 2 lb Bag',
    brand: 'Morning Ridge', price: 21.49, rating: 4.5, reviews: 15520,
    crumbs: ['Grocery & Gourmet Food', 'Beverages', 'Coffee, Tea & Cocoa', 'Coffee', 'Whole Coffee Beans'],
    bullets: ['Notes of chocolate and toasted almond', '100% arabica, roasted in small batches'],
  },
  {
    asin: 'CW4000DC14', emoji: '🍫', hue: 15,
    title: 'Cocoa Grove 72% Dark Chocolate Bars, 12 Count',
    brand: 'Cocoa Grove', price: 18.99, rating: 4.7, reviews: 2290,
    crumbs: ['Grocery & Gourmet Food', 'Snacks & Sweets', 'Candy & Chocolate', 'Chocolate Bars'],
    bullets: ['Made with fair-trade cocoa', 'No artificial flavors'],
  },
  {
    asin: 'CW4000AL15', emoji: '🥜', hue: 35,
    title: 'Harvest Lane Roasted Almonds, Lightly Salted, 3 lb',
    brand: 'Harvest Lane', price: 16.79, rating: 4.6, reviews: 5401,
    crumbs: ['Grocery & Gourmet Food', 'Snacks & Sweets', 'Nuts & Seeds', 'Almonds'],
    bullets: ['Dry roasted, never fried', 'Resealable bag'],
  },
  {
    asin: 'CW4000OO16', emoji: '🫒', hue: 70,
    title: 'Olivara Extra Virgin Olive Oil, Cold Pressed, 1 Liter',
    brand: 'Olivara', price: 14.99, rating: 4.4, reviews: 3880,
    crumbs: ['Grocery & Gourmet Food', 'Pantry Staples', 'Cooking Oils', 'Olive Oil'],
    bullets: ['First cold press', 'Dark glass bottle protects flavor'],
  },
  {
    asin: 'CW5000YM17', emoji: '🧘', hue: 280,
    title: 'Flowform Non-Slip Yoga Mat, 6mm Thick, with Carrying Strap',
    brand: 'Flowform', price: 26.99, rating: 4.5, reviews: 11053,
    crumbs: ['Sports & Outdoors', 'Exercise & Fitness', 'Yoga', 'Yoga Mats'],
    bullets: ['Textured surface on both sides', 'Free of latex and PVC'],
  },
  {
    asin: 'CW5000TN18', emoji: '⛺', hue: 110,
    title: 'Ridgeline 4-Person Dome Tent, Waterproof, 10-Minute Setup',
    brand: 'Ridgeline', price: 119.99, listPrice: 149.99, rating: 4.4, reviews: 2677,
    crumbs: ['Sports & Outdoors', 'Outdoor Recreation', 'Camping & Hiking', 'Tents'],
    bullets: ['Full-coverage rainfly with taped seams', 'Two doors and a gear loft'],
  },
  {
    asin: 'CW5000BK19', emoji: '🚲', hue: 190,
    title: 'Urbanroll 7-Speed Hybrid Bike, 700c Wheels, Aluminum Frame',
    brand: 'Urbanroll', price: 389.0, rating: 4.2, reviews: 610,
    crumbs: ['Sports & Outdoors', 'Cycling', 'Bikes', 'Hybrid Bikes'],
    bullets: ['Lightweight 6061 aluminum frame', 'Front and rear disc brakes'],
  },
  {
    asin: 'CW6000BB20', emoji: '🧱', hue: 50,
    title: 'Brickworks Classic Building Bricks Set, 900 Pieces, Ages 4+',
    brand: 'Brickworks', price: 39.99, rating: 4.8, reviews: 4120,
    crumbs: ['Toys & Games', 'Building Toys', 'Building Sets'],
    bullets: ['Compatible with major brick brands', 'Storage tub with lid included'],
  },
  {
    asin: 'CW6000PZ21', emoji: '🧩', hue: 300,
    title: 'Meadowlight 1000-Piece Jigsaw Puzzle for Adults',
    brand: 'Meadowlight', price: 17.99, rating: 4.7, reviews: 1890,
    crumbs: ['Toys & Games', 'Puzzles', 'Jigsaw Puzzles'],
    bullets: ['Finished size 27" × 20"', 'Made from recycled board'],
  },
  {
    asin: 'CW7000BK22', emoji: '📘', hue: 220,
    title: 'The Quiet Orchard: A Novel (Paperback)',
    brand: 'Fernhill Press', price: 15.29, listPrice: 18.0, rating: 4.6, reviews: 7340,
    crumbs: ['Books', 'Literature & Fiction', 'Literary Fiction'],
    variants: { label: 'Format', options: [
      { name: 'Paperback', price: 15.29 }, { name: 'Hardcover', price: 24.49 },
    ] },
    bullets: ['352 pages', 'A family saga spanning three generations'],
  },
  {
    asin: 'CW8000DF23', emoji: '🐕', hue: 40,
    title: 'Wagford Adult Dry Dog Food, Chicken & Brown Rice Recipe, 30 lb Bag',
    brand: 'Wagford', price: 54.99, rating: 4.6, reviews: 9980,
    crumbs: ['Pet Supplies', 'Dogs', 'Food', 'Dry'],
    bullets: ['Real chicken is the first ingredient', 'No corn, wheat or soy'],
  },
  {
    asin: 'CW8000CL24', emoji: '🐈', hue: 90,
    title: 'Pawpure Clumping Cat Litter, Unscented, 40 lb',
    brand: 'Pawpure', price: 19.99, rating: 4.5, reviews: 6120,
    crumbs: ['Pet Supplies', 'Cats', 'Litter & Housebreaking', 'Litter'],
    bullets: ['99.9% dust free', 'Tight clumps for easy scooping'],
  },
  {
    asin: 'CW9000DR25', emoji: '🪛', hue: 45,
    title: 'Torqmaster 20V Cordless Drill Driver Kit with 2 Batteries and Charger',
    brand: 'Torqmaster', price: 99.0, listPrice: 129.0, rating: 4.7, reviews: 8805,
    crumbs: ['Tools & Home Improvement', 'Power Tools', 'Drills', 'Drill Drivers'],
    bullets: ['Two-speed gearbox, up to 1,500 RPM', 'LED work light', 'Carrying bag included'],
  },
  {
    asin: 'CW9000LB26', emoji: '💡', hue: 55,
    title: 'Brightside LED Light Bulbs, 60W Equivalent, Soft White, 8-Pack',
    brand: 'Brightside', price: 12.99, rating: 4.6, reviews: 21300,
    crumbs: ['Tools & Home Improvement', 'Lighting & Ceiling Fans', 'Light Bulbs', 'LED Bulbs'],
    bullets: ['Uses 9W, lasts up to 15,000 hours', 'Dimmable'],
  },
  {
    asin: 'CW0000SH27', emoji: '🧴', hue: 160,
    title: 'Fernleaf Moisturizing Shampoo and Conditioner Set, Sulfate Free, 16 oz Each',
    brand: 'Fernleaf', price: 22.0, rating: 4.3, reviews: 3175,
    crumbs: ['Beauty & Personal Care', 'Hair Care', 'Shampoo & Conditioner', 'Sets'],
    bullets: ['Made with aloe and argan oil', 'Safe for color-treated hair'],
  },
  {
    asin: 'CW0000TB28', emoji: '🪥', hue: 195,
    title: 'Brightbrush Sonic Electric Toothbrush with 4 Brush Heads and Travel Case',
    brand: 'Brightbrush', price: 39.95, listPrice: 49.95, rating: 4.5, reviews: 5240,
    crumbs: ['Beauty & Personal Care', 'Oral Care', 'Toothbrushes', 'Electric Toothbrushes'],
    bullets: ['Three cleaning modes and a two-minute timer', 'Battery lasts 30 days per charge'],
  },
];

export const PRODUCT_BY_ASIN = new Map(PRODUCTS.map((p) => [p.asin, p]));
