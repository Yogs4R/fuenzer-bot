'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSite, ASSETS } = require('../scripts/build-site');

const ROOT = path.resolve(__dirname, '..');
const SITE = path.join(ROOT, 'site');

test('buildSite copies install.sh and all brand images', () => {
  buildSite();

  const rootInstall = fs.readFileSync(path.join(ROOT, 'install.sh'), 'utf8');
  const siteInstall = fs.readFileSync(path.join(SITE, 'install.sh'), 'utf8');
  assert.equal(siteInstall, rootInstall);

  for (const img of ASSETS) {
    assert.ok(fs.existsSync(path.join(SITE, 'images', img)), `missing site/images/${img}`);
  }
});

test('required static site files and SEO/GEO files exist', () => {
  for (const rel of ['index.html', 'privacy.html', 'tos.html', 'app.js', '_headers', 'robots.txt', 'sitemap.xml', 'llms.txt']) {
    assert.ok(fs.existsSync(path.join(SITE, rel)), `missing site/${rel}`);
  }

  const headers = fs.readFileSync(path.join(SITE, '_headers'), 'utf8');
  assert.match(headers, /\/install\.sh[\s\S]*Content-Type:\s*text\/plain/);

  const robots = fs.readFileSync(path.join(SITE, 'robots.txt'), 'utf8');
  assert.match(robots, /Sitemap:\s*https:\/\/bot\.fuenzer\.web\.id\/sitemap\.xml/);
});

test('HTML pages use Light Mode default, real assets, valid JSON-LD, and consent-gated GA4', () => {
  buildSite();
  const appJs = fs.readFileSync(path.join(SITE, 'app.js'), 'utf8');
  assert.match(appJs, /G-NLJ88V6MV0/);

  for (const page of ['index.html', 'privacy.html', 'tos.html']) {
    const html = fs.readFileSync(path.join(SITE, page), 'utf8');
    assert.match(html, /<html[^>]*class="[^"]*\blight-theme\b/, `${page} should default to light-theme`);
    assert.doesNotMatch(html, /<!--\s*@include\b/, `${page} has unresolved @include directive`);
    assert.doesNotMatch(html, /data:image\/png;base64,/, `${page} must not inline base64 PNGs`);
    assert.doesNotMatch(html, /<script[^>]+googletagmanager\.com/i, `${page} must not load GA4 unconditionally`);
    assert.match(html, /href="\/privacy"/, `${page} must link to /privacy`);
    assert.match(html, /href="\/tos"/, `${page} must link to /tos`);
    assert.match(html, /id="cookie-banner"/, `${page} must include cookie banner`);

    for (const match of html.matchAll(/(?:src|href)="\/images\/([^"]+)"/g)) {
      assert.ok(fs.existsSync(path.join(SITE, 'images', match[1])), `${page} references missing /images/${match[1]}`);
    }

    for (const match of html.matchAll(/data-i18n="([^"]+)"/g)) {
      assert.ok(appJs.includes(`${match[1]}:`), `missing ID_TEXT translation for ${match[1]} in app.js`);
    }
    for (const match of html.matchAll(/data-i18n-html="([^"]+)"/g)) {
      assert.ok(appJs.includes(`${match[1]}:`), `missing ID_HTML translation for ${match[1]} in app.js`);
    }
  }

  const indexHtml = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  assert.match(indexHtml, /<title>Fuenzer Bot \| Personal Productivity Assistant<\/title>/);
  assert.match(indexHtml, /data-cli-cmd="onboard"/);
  assert.match(fs.readFileSync(path.join(SITE, 'privacy.html'), 'utf8'), /<title>Fuenzer Bot \| Privacy<\/title>/);
  assert.match(fs.readFileSync(path.join(SITE, 'tos.html'), 'utf8'), /<title>Fuenzer Bot \| Terms of Service<\/title>/);

  const ldMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, 'index.html must include JSON-LD');
  const parsed = JSON.parse(ldMatch[1]);
  assert.ok(Array.isArray(parsed['@graph']), 'JSON-LD must include @graph');
});
