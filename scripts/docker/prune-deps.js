#!/usr/bin/env node
// Docker build step: remove packages that a dependency declares but never loads at runtime.
// btch-downloader lists its own build tools (typescript, tsup, rollup, esbuild, jsdoc, …) as
// dependencies; its dist/ only requires btch-http. Everything reachable only through those edges
// is deleted, then every direct dependency is loaded once so a wrong cut fails the build.
//
// Usage (in /app after `npm ci --omit=dev`): node scripts/docker/prune-deps.js
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const { pathToFileURL } = require('url');

const CUT = {
  'btch-downloader': ['clean-jsdoc-theme', 'esbuild', 'install', 'jsdoc', 'lodash', 'rollup', 'set-value', 'source-map', 'ts-node', 'tsup', 'typescript'],
};

const root = process.cwd();
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8')).packages;
const pkg = lock[''];

/** Lockfile key of `name` as resolved from the package at `from` (node resolution order). */
function resolve(from, name) {
  let base = from;
  for (;;) {
    const key = `${base ? `${base}/` : ''}node_modules/${name}`;
    if (lock[key]) return key;
    if (!base) return null;
    const i = base.lastIndexOf('/node_modules/');
    base = i < 0 ? '' : base.slice(0, i);
  }
}

const keep = new Set();
const stack = Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies }).map((n) => resolve('', n));
while (stack.length) {
  const key = stack.pop();
  if (!key || keep.has(key) || !lock[key] || lock[key].dev) continue;
  keep.add(key);
  const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
  const cut = new Set(CUT[name] || []);
  const p = lock[key];
  for (const dep of Object.keys({ ...p.dependencies, ...p.optionalDependencies, ...p.peerDependencies })) {
    if (!cut.has(dep)) stack.push(resolve(key, dep));
  }
}

const dirSize = (dir) => {
  let total = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) total += dirSize(f);
    else if (e.isFile()) total += fs.statSync(f).size;
  }
  return total;
};

let removed = 0;
let bytes = 0;
// Deepest paths first, so a nested node_modules is gone before its parent is checked.
const installed = Object.keys(lock)
  .filter((k) => k.startsWith('node_modules/') && fs.existsSync(path.join(root, k)))
  .sort((a, b) => b.length - a.length);
for (const key of installed) {
  if (keep.has(key)) continue;
  const dir = path.join(root, key);
  if (!fs.existsSync(dir)) continue;
  bytes += dirSize(dir);
  fs.rmSync(dir, { recursive: true, force: true });
  removed += 1;
}
// sharp: npm installs the glibc, musl and wasm builds; keep only the one this image can load.
const imgDir = path.join(root, 'node_modules', '@img');
if (fs.existsSync(imgDir)) {
  const musl = !process.report.getReport().header.glibcVersionRuntime;
  const own = new RegExp(`^sharp-(libvips-)?${musl ? 'linuxmusl' : 'linux'}-${process.arch}$`);
  const names = fs.readdirSync(imgDir);
  if (process.platform === 'linux' && names.some((n) => own.test(n))) {
    for (const n of names) {
      if (/^sharp-/.test(n) && !own.test(n)) {
        bytes += dirSize(path.join(imgDir, n));
        fs.rmSync(path.join(imgDir, n), { recursive: true, force: true });
        removed += 1;
      }
    }
  }
}
console.log(`prune-deps: removed ${removed} packages (${Math.round(bytes / 1048576)} MB)`);

/**
 * A package with only a CLI (no main/exports, e.g. swytchcode) cannot be required; it counts as
 * loaded when its bin files exist. swytchcode also needs its native binary for this platform.
 */
function cliOnly(name) {
  const appRequire = createRequire(path.join(root, 'package.json'));
  let file;
  try {
    file = appRequire.resolve(`${name}/package.json`);
  } catch {
    return false;
  }
  const meta = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (meta.main || meta.exports || !meta.bin) return false;
  const bins = typeof meta.bin === 'string' ? [meta.bin] : Object.values(meta.bin);
  if (!bins.every((b) => fs.existsSync(path.join(path.dirname(file), b)))) return false;
  if (name === 'swytchcode') {
    try {
      appRequire.resolve(`swytchcode-cli-${process.platform}-${process.arch}/bin/swytchcode`);
    } catch {
      return false;
    }
  }
  return true;
}

// Load every direct dependency once; a missing package fails the build here, not in production.
(async () => {
  // Resolve from the project, not from wherever this script lives.
  const appRequire = createRequire(path.join(root, 'package.json'));
  const failures = [];
  for (const name of Object.keys(pkg.dependencies)) {
    try {
      appRequire(name);
    } catch (err) {
      if (err.code === 'ERR_REQUIRE_ESM' || err.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED') {
        try {
          // ESM-only package: import its entry through a module file inside the project
          const shim = path.join(root, `.prune-import-${process.pid}.mjs`);
          fs.writeFileSync(shim, `await import(${JSON.stringify(name)});\n`);
          try {
            await import(pathToFileURL(shim).href);
          } finally {
            fs.rmSync(shim, { force: true });
          }
          continue;
        } catch (e) {
          failures.push(`${name}: ${e.message}`);
          continue;
        }
      }
      if (err.code === 'MODULE_NOT_FOUND' && cliOnly(name)) continue;
      failures.push(`${name}: ${err.message}`);
    }
  }
  if (failures.length) {
    console.error(`prune-deps: dependencies no longer load:\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`prune-deps: all ${Object.keys(pkg.dependencies).length} dependencies load`);
  process.exit(0); // some libraries keep timers alive after require
})();
