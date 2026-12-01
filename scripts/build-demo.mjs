#!/usr/bin/env node
/**
 * Builds the demo store as a static site in dist/demo-site (used by Vercel).
 * Same layout the local demo server serves: demo/ at the root, plus the
 * extension's src/ and icons/ so the in-page PlanetScore preview can run.
 */
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'demo-site');

rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'demo'), out, { recursive: true });
cpSync(join(root, 'src'), join(out, 'src'), { recursive: true });
mkdirSync(join(out, 'icons'), { recursive: true });
for (const f of readdirSync(join(root, 'icons')).filter((f) => /^icon\d+\.png$/.test(f))) {
  cpSync(join(root, 'icons', f), join(out, 'icons', f));
}
console.log(`Built demo site in ${out}`);
