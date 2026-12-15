const test = require('node:test');
const assert = require('node:assert/strict');

const { getAboutMe } = require('../../src/services/aboutService');
const { formatTelegramHtml } = require('../../src/utils/textFormatter');

function withOwner(value, fn) {
  const saved = process.env.BOT_OWNER_NAME;
  if (value === undefined) delete process.env.BOT_OWNER_NAME;
  else process.env.BOT_OWNER_NAME = value;
  try {
    fn();
  } finally {
    if (saved === undefined) delete process.env.BOT_OWNER_NAME;
    else process.env.BOT_OWNER_NAME = saved;
  }
}

test('/about keeps the creator credit and adds no owner line without BOT_OWNER_NAME', () => {
  withOwner(undefined, () => {
    const text = getAboutMe('whatsapp', 'en');
    assert.match(text, /Ridwan Yoga Suryantara/);
    assert.doesNotMatch(text, /THIS BOT/);
  });
});

test('/about names the instance owner in both languages', () => {
  withOwner('Budi Santoso', () => {
    assert.match(getAboutMe('whatsapp', 'en'), /\*THIS BOT\*\nRun by \*Budi Santoso\*\.$/);
    assert.match(getAboutMe('whatsapp', 'id'), /\*BOT INI\*\nDijalankan oleh \*Budi Santoso\*\.$/);
  });
});

test('/about strips markup from the owner name', () => {
  withOwner('  Budi *Santoso*\n<b>x</b>  ', () => {
    const text = getAboutMe('telegram', 'en');
    assert.ok(text.endsWith('Run by *Budi Santoso b x /b*.'), text);
    assert.doesNotMatch(formatTelegramHtml(text), /<b>x/);
  });
});
