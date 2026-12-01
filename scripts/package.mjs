#!/usr/bin/env node
/**
 * Zips the extension into dist/planetscore-<version>.zip for the Chrome Web Store.
 * localhost matches (used only for the demo store) are stripped from the
 * packaged manifest.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const { version } = manifest;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (pkg.version !== version) {
  console.error(`Version mismatch: manifest.json ${version} vs package.json ${pkg.version}`);
  process.exit(1);
}

const isDevHost = (pattern) => /^https?:\/\/(localhost|127\.0\.0\.1)\b/.test(pattern);
manifest.host_permissions = manifest.host_permissions?.filter((p) => !isDevHost(p));
for (const cs of manifest.content_scripts ?? []) cs.matches = cs.matches.filter((p) => !isDevHost(p));

const stage = join(root, 'dist', 'stage');
rmSync(stage, { recursive: true, force: true });
mkdirSync(join(stage, 'icons'), { recursive: true });
writeFileSync(join(stage, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
cpSync(join(root, 'src'), join(stage, 'src'), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  cpSync(join(root, 'icons', `icon${size}.png`), join(stage, 'icons', `icon${size}.png`));
}

const out = join(root, 'dist', `planetscore-${version}.zip`);
rmSync(out, { force: true });
execFileSync('zip', ['-r', '-X', out, '.', '-x', '*.DS_Store'], { cwd: stage, stdio: 'inherit' });
rmSync(stage, { recursive: true, force: true });
console.log(`\nCreated ${out}`);
