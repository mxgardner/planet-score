#!/usr/bin/env node
/** Zips the extension into dist/planetscore-<version>.zip for the Chrome Web Store. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (pkg.version !== version) {
  console.error(`Version mismatch: manifest.json ${version} vs package.json ${pkg.version}`);
  process.exit(1);
}

const out = join(root, 'dist', `planetscore-${version}.zip`);
mkdirSync(dirname(out), { recursive: true });
rmSync(out, { force: true });
execFileSync(
  'zip',
  ['-r', '-X', out, 'manifest.json', 'src', 'icons/icon16.png', 'icons/icon32.png', 'icons/icon48.png', 'icons/icon128.png',
    '-x', '*.DS_Store'],
  { cwd: root, stdio: 'inherit' },
);
console.log(`\nCreated ${out}`);
