const test = require('node:test');
const assert = require('node:assert');
const { withHome } = require('./helpers');

// Replace the OpenAI SDK with a fake before the client module loads, so no request leaves the process.
const calls = [];
class FakeOpenAI {
  constructor(options) {
    this.options = options;
    this.chat = {
      completions: {
        create: async (payload) => {
          calls.push(payload);
          return { choices: [{ message: { role: 'assistant', content: 'halo' }, finish_reason: 'stop' }] };
        }
      }
    };
  }
}
require.cache[require.resolve('openai')] = { id: 'openai', loaded: true, exports: FakeOpenAI };
const openrouter = require('../../src/lib/openrouterClient');

test('openrouter client: calls work once a key is set (no stale guards)', () =>
  withHome({ OPENROUTER_API_KEY: 'test-key' }, async () => {
    calls.length = 0;
    assert.strictEqual(await openrouter.translateText('en', 'halo'), 'halo');
    const result = await openrouter.createChatCompletionWithTools({ messages: [{ role: 'user', content: 'hi' }] });
    assert.strictEqual(result.message.content, 'halo');
    assert.strictEqual(calls.length, 2);
  }));

test('openrouter client: calls without a key fail with a clear error', () =>
  withHome({ OPENROUTER_API_KEY: undefined }, async () => {
    await assert.rejects(openrouter.translateText('en', 'halo'), /OPENROUTER_API_KEY is not set/);
    await assert.rejects(openrouter.createChatCompletionWithTools({ messages: [] }), /OPENROUTER_API_KEY is not set/);
  }));
