const test = require('node:test');
const assert = require('node:assert');
const { withHome } = require('./helpers');
const { isWebhookSecretValid } = require('../../src/utils/webhookAuth');

test('supabase client: require never throws, use without keys gives a clear error', () =>
  withHome({ SUPABASE_URL: undefined, SUPABASE_SECRET_KEY: undefined }, async () => {
    const supabase = require('../../src/lib/supabaseClient');
    assert.strictEqual(supabase.isSupabaseConfigured(), false);
    assert.throws(() => supabase.from('finance'), /Supabase is not configured/);
    assert.strictEqual(await supabase, supabase, 'awaiting the export does not create a client');
    assert.strictEqual('from' in supabase, false);
  }));

test('supabase client: created lazily once keys exist (no network call)', () =>
  withHome({ SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SECRET_KEY: 'test-key' }, () => {
    const supabase = require('../../src/lib/supabaseClient');
    assert.strictEqual(supabase.isSupabaseConfigured(), true);
    assert.strictEqual(typeof supabase.from, 'function');
    assert.strictEqual(supabase.getSupabaseClient(), supabase.getSupabaseClient());
  }));

test('release webhook secret check', () => {
  assert.strictEqual(isWebhookSecretValid('s3cret', 's3cret'), true);
  assert.strictEqual(isWebhookSecretValid('wrong', 's3cret'), false);
  assert.strictEqual(isWebhookSecretValid(undefined, undefined), false, 'unset secret closes the webhook');
  assert.strictEqual(isWebhookSecretValid('', ''), false);
  assert.strictEqual(isWebhookSecretValid(undefined, 's3cret'), false);
  assert.strictEqual(isWebhookSecretValid({ a: 1 }, 's3cret'), false);
});
