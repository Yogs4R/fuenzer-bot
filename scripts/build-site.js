'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SITE_DIR = path.join(ROOT, 'site');
const SRC_DIR = path.join(SITE_DIR, 'src');
const IMAGES_DIR = path.join(SITE_DIR, 'images');

const PAGES = ['index.html', 'privacy.html', 'tos.html'];
const ASSETS = [
  'logo.png',
  'banner.png',
  'screenshot-wa.png',
  'screenshot-tele.png',
  'screenshot-discord.png',
  'screenshot-slack.png',
  'swytchcode-dark.png',
  'swytchcode-light.png',
  'adaption-dark.png',
  'adaption-light.png',
  'openrouter-dark.png',
  'openrouter-light.png'
];

function renderTemplate(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  return raw.replace(/<!--\s*@include\s+([^\s]+)\s*-->/g, (_, relPath) => {
    const target = path.resolve(SRC_DIR, relPath);
    if (!target.startsWith(SRC_DIR + path.sep)) {
      throw new Error(`Include path escapes site/src: ${relPath}`);
    }
    return fs.readFileSync(target, 'utf8').trimEnd();
  });
}

function buildSite() {
  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  for (const page of PAGES) {
    const html = renderTemplate(path.join(SRC_DIR, page));
    fs.writeFileSync(path.join(SITE_DIR, page), html, 'utf8');
  }
  fs.copyFileSync(path.join(ROOT, 'install.sh'), path.join(SITE_DIR, 'install.sh'));
  for (const file of ASSETS) {
    fs.copyFileSync(path.join(ROOT, 'assets', 'images', file), path.join(IMAGES_DIR, file));
  }
}

if (require.main === module) {
  buildSite();
  console.log('Built site/ (pages + install.sh + images)');
}

module.exports = { buildSite, PAGES, ASSETS };
