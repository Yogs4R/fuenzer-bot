const test = require('node:test');
const assert = require('node:assert');
const { withHome } = require('./helpers');

// Supabase is not configured here, so every lookup takes the "no stored preference" path.
test('new users get DEFAULT_LANGUAGE from the config, else English', () =>
  withHome({ SUPABASE_URL: undefined, SUPABASE_SECRET_KEY: undefined, DEFAULT_LANGUAGE: 'id' }, async () => {
    const lang = require('../../src/services/languageService');
    lang.clearLanguageCache();
    assert.strictEqual(await lang.getUserLanguage('u1', 'whatsapp'), 'id');
    lang.clearLanguageCache();
    process.env.DEFAULT_LANGUAGE = 'fr';
    assert.strictEqual(await lang.getUserLanguage('u2', 'whatsapp'), 'en', 'invalid value → en');
    lang.clearLanguageCache();
    delete process.env.DEFAULT_LANGUAGE;
    assert.strictEqual(await lang.getUserLanguage('u3', 'telegram'), 'en');
  }));
