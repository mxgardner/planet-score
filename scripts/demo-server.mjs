#!/usr/bin/env node
/**
 * Serves the demo store in demo/ at http://localhost:8080 (override with PORT).
 * /src/ and /icons/ are served from the repo so the store can run the
 * extension's own code as a built-in preview.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const demo = join(repo, 'demo');
const mounts = { '/src/': join(repo, 'src'), '/icons/': join(repo, 'icons') };
const port = Number(process.env.PORT) || 8080;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  let rel;
  try {
    rel = normalize(decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  const prefix = Object.keys(mounts).find((p) => rel.startsWith(p));
  const root = prefix ? mounts[prefix] : demo;
  const file = join(root, prefix ? rel.slice(prefix.length) : rel);
  if (!file.startsWith(root + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Cartly demo store: http://localhost:${port}`);
});
