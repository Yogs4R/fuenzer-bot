const test = require('node:test');
const assert = require('node:assert');
const { withHome } = require('./helpers');

// Fake OpenAI SDK: records the base URL of every call and answers from a script, so no request leaves the process.
const calls = [];
let script = [];
class FakeOpenAI {
  constructor(options) {
    this.options = options;
    this.chat = {
      completions: {
        create: async (payload) => {
          calls.push({ baseURL: options.baseURL, apiKey: options.apiKey, payload });
          const next = script.length ? script.shift() : { content: 'ok' };
          if (next instanceof Error) throw next;
          return {
            choices: [{ message: { role: 'assistant', content: next.content ?? null, tool_calls: next.tool_calls, reasoning_content: 'x' } }],
            usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }
          };
        }
      }
    };
  }
}
require.cache[require.resolve('openai')] = { id: 'openai', loaded: true, exports: FakeOpenAI };

const aiClients = require('../../src/lib/aiClients');
const prefs = require('../../src/services/aiPreferenceService');
const openrouter = require('../../src/lib/openrouterClient');
const harness = require('../../src/services/aiHarnessService');

const OR = 'https://openrouter.ai/api/v1';
const AD = 'https://api.prod.adaption' + 'labs.ai/api/v1';
const NO_KEYS = { OPENROUTER_API_KEY: undefined, ADAPTION_API_KEY: undefined, AI_PROVIDER: undefined, AI_DEFAULT_MODEL: undefined, AI_HARNESS_MODEL: undefined, AI_FALLBACK: undefined, SUPABASE_URL: undefined };

function reset() {
  calls.length = 0;
  script = [];
  aiClients.resetClients();
}

function httpError(status) {
  const err = new Error(`HTTP ${status}`);
  err.status = status;
  return err;
}

test('providers: keys decide what is enabled; AI_PROVIDER picks the default', () =>
  withHome(NO_KEYS, async () => {
    assert.deepStrictEqual(aiClients.enabledProviders(), []);
    assert.throws(() => aiClients.clientFor('adaption'), (e) => e.code === 'AI_PROVIDER_NO_KEY' && /ADAPTION_API_KEY is not set/.test(e.message));

    process.env.ADAPTION_API_KEY = 'pt_test';
    assert.deepStrictEqual(aiClients.enabledProviders(), ['adaption']);
    assert.strictEqual(aiClients.defaultProvider(), 'adaption'); // the only one with a key

    process.env.OPENROUTER_API_KEY = 'or_test';
    assert.strictEqual(aiClients.defaultProvider(), 'openrouter'); // built-in default
    process.env.AI_PROVIDER = 'adaption';
    assert.strictEqual(aiClients.defaultProvider(), 'adaption');
    process.env.AI_PROVIDER = 'nonsense';
    assert.strictEqual(aiClients.defaultProvider(), 'openrouter');
  }));

test('providers: one client per provider, recreated when the key changes', () =>
  withHome({ ...NO_KEYS, ADAPTION_API_KEY: 'k1' }, async () => {
    reset();
    const a = aiClients.clientFor('adaption');
    assert.strictEqual(aiClients.clientFor('adaption'), a);
    assert.strictEqual(a.options.baseURL, AD);
    process.env.ADAPTION_API_KEY = 'k2';
    const b = aiClients.clientFor('adaption');
    assert.notStrictEqual(b, a);
    assert.strictEqual(b.options.apiKey, 'k2');
  }));

test('models: only usable models are listed; aliases, legacy ids and defaults resolve', () =>
  withHome({ ...NO_KEYS, OPENROUTER_API_KEY: 'or' }, async () => {
    assert.ok(prefs.availableModels().every((m) => m.provider === 'openrouter'));
    assert.ok(!prefs.availableModels().some((m) => m.alias === 'deepseek'));
    assert.strictEqual(prefs.getDefaultModelId(), 'openai/gpt-oss-120b');
    assert.strictEqual(prefs.getHarnessModelId(), null); // no Adaption key: the user's model drives the harness
    assert.strictEqual(prefs.getFallbackModelId('openai/gpt-oss-120b'), 'google/gemma-4-26b-a4b-it');

    // The OpenRouter DeepSeek is gone; a saved preference maps to the Adaption one.
    assert.ok(!Object.values(prefs.AI_MODELS).some((m) => m.id === 'deepseek/deepseek-v4.1-flash-1017'));
    assert.strictEqual(prefs.resolveModelId('deepseek/deepseek-v4.1-flash-1017'), 'deepseek-v4.1-flash-1017');
    assert.strictEqual(prefs.resolveModelId('SEALION'), 'nemotron-SEA-LION-v4.8-120b-a12b');
    assert.strictEqual(prefs.isModelAvailable('deepseek-v4.1-flash-1017'), false);
    assert.strictEqual(prefs.providerOfModel('google/some-new-model'), 'openrouter');
    assert.strictEqual(prefs.providerOfModel('some-adaption-model'), 'adaption');

    process.env.ADAPTION_API_KEY = 'ad';
    assert.deepStrictEqual(
      prefs.availableModels().filter((m) => m.provider === 'adaption').map((m) => m.alias),
      ['deepseek', 'glm', 'sealion', 'sealion-plus']
    );
    assert.strictEqual(prefs.getDefaultModelId(), 'openai/gpt-oss-120b'); // OpenRouter stays the default
    assert.strictEqual(prefs.getHarnessModelId(), 'deepseek-v4.1-flash-1017'); // Adaption is the harness brain
    assert.strictEqual(prefs.getFallbackModelId('deepseek-v4.1-flash-1017'), 'google/gemma-4-26b-a4b-it');
    assert.strictEqual(prefs.getFallbackModelId('openai/gpt-oss-120b'), 'deepseek-v4.1-flash-1017');

    process.env.AI_DEFAULT_MODEL = 'sealion';
    process.env.AI_HARNESS_MODEL = 'glm';
    assert.strictEqual(prefs.getDefaultModelId(), 'nemotron-SEA-LION-v4.8-120b-a12b');
    assert.strictEqual(prefs.getHarnessModelId(), 'glm-5.3-flash');

    process.env.AI_FALLBACK = 'off';
    assert.strictEqual(prefs.getFallbackModelId('glm-5.3-flash'), null);

    // /model_info shows the Adaption group only when its key is set.
    assert.match(prefs.buildModelInfoMessage('whatsapp', 'en'), /ADAPTION MODELS[\s\S]*\/switch sealion-plus/);
    delete process.env.ADAPTION_API_KEY;
    assert.doesNotMatch(prefs.buildModelInfoMessage('telegram', 'en'), /sealion/);
  }));

test('client: each call goes to the provider of its model', () =>
  withHome({ ...NO_KEYS, OPENROUTER_API_KEY: 'or', ADAPTION_API_KEY: 'ad' }, async () => {
    reset();
    await openrouter.createChatCompletionWithTools({ model: 'deepseek-v4.1-flash-1017', messages: [] });
    await openrouter.createChatCompletionWithTools({ model: 'google/gemma-4-26b-a4b-it', messages: [] });
    assert.deepStrictEqual(calls.map((c) => c.baseURL), [AD, OR]);
    assert.deepStrictEqual(calls.map((c) => c.apiKey), ['ad', 'or']);

    reset();
    process.env.AI_PROVIDER = 'adaption';
    assert.strictEqual(await openrouter.translateText('en', 'halo'), 'ok');
    assert.strictEqual(calls[0].baseURL, AD);
    assert.strictEqual(calls[0].payload.model, 'deepseek-v4.1-flash-1017');
  }));

test('client: provider errors retry once on the other provider; bad requests do not', () =>
  withHome({ ...NO_KEYS, OPENROUTER_API_KEY: 'or', ADAPTION_API_KEY: 'ad' }, async () => {
    reset();
    script = [httpError(503), { content: 'from fallback' }];
    const sent = await openrouter.withFallback('deepseek-v4.1-flash-1017', (model) =>
      aiClients.clientFor(prefs.providerOfModel(model)).chat.completions.create({ model, messages: [] }));
    assert.strictEqual(sent.model, 'google/gemma-4-26b-a4b-it');
    assert.deepStrictEqual(calls.map((c) => c.baseURL), [AD, OR]);

    reset();
    script = [httpError(400)];
    await assert.rejects(openrouter.withFallback('deepseek-v4.1-flash-1017', (model) =>
      aiClients.clientFor(prefs.providerOfModel(model)).chat.completions.create({ model, messages: [] })), /HTTP 400/);
    assert.strictEqual(calls.length, 1);

    // A missing key also hands over to the other provider.
    assert.strictEqual(openrouter.isRetryableProviderError(Object.assign(new Error('x'), { code: 'AI_PROVIDER_NO_KEY' })), true);
  }));

test('harness: model chain puts the brain first unless the user picked a model', () =>
  withHome({ ...NO_KEYS, OPENROUTER_API_KEY: 'or', ADAPTION_API_KEY: 'ad' }, async () => {
    assert.deepStrictEqual(harness.harnessModelChain({ id: 'openai/gpt-oss-120b', chosen: false }),
      ['deepseek-v4.1-flash-1017', 'google/gemma-4-26b-a4b-it']);
    assert.deepStrictEqual(harness.harnessModelChain({ id: 'glm-5.3-flash', chosen: true }),
      ['glm-5.3-flash', 'deepseek-v4.1-flash-1017', 'google/gemma-4-26b-a4b-it']);
    delete process.env.ADAPTION_API_KEY;
    assert.deepStrictEqual(harness.harnessModelChain({ id: 'openai/gpt-oss-120b', chosen: false }),
      ['openai/gpt-oss-120b', 'google/gemma-4-26b-a4b-it']);
  }));

test('harness: multi-step tool loop on the brain, falling back when it fails', () =>
  withHome({ ...NO_KEYS, OPENROUTER_API_KEY: 'or', ADAPTION_API_KEY: 'ad' }, async () => {
    reset();
    const toolCall = (id, name, args) => ({ id, type: 'function', function: { name, arguments: JSON.stringify(args) } });
    script = [
      { tool_calls: [toolCall('c1', 'lookup', { q: 'issue' })] },
      { tool_calls: [toolCall('c2', 'act', { n: 1 })] },
      { content: 'Done: **issue** created' }
    ];
    const ran = [];
    const extraTools = ['lookup', 'act'].map((name) => ({ type: 'function', function: { name, parameters: { type: 'object', properties: {} } } }));
    const result = await harness.runAiHarnessChat({
      text: 'make an issue',
      userId: 'u1',
      platform: 'whatsapp',
      extraTools,
      executeExtraTool: async (name, args, ctx) => { ran.push([name, args, ctx.platform]); return { ok: true }; }
    });
    assert.deepStrictEqual(ran, [['lookup', { q: 'issue' }, 'whatsapp'], ['act', { n: 1 }, 'whatsapp']]);
    assert.strictEqual(result.text, 'Done: *issue* created'); // WhatsApp formatting
    assert.strictEqual(result.model, 'deepseek-v4.1-flash-1017');
    assert.strictEqual(result.toolCalls.length, 2);
    assert.ok(calls.every((c) => c.baseURL === AD));
    // Assistant turns sent back carry only role, content and tool_calls.
    const lastMessages = calls[2].payload.messages;
    assert.ok(lastMessages.filter((m) => m.role === 'assistant').every((m) => !('reasoning_content' in m)));
    assert.strictEqual(lastMessages.filter((m) => m.role === 'tool').length, 2);

    reset();
    script = [httpError(503), { content: 'hello from gemma' }];
    const fb = await harness.runAiHarnessChat({ text: 'hi', userId: 'u1', platform: 'telegram' });
    assert.strictEqual(fb.text, 'hello from gemma');
    assert.strictEqual(fb.model, 'google/gemma-4-26b-a4b-it');
    assert.deepStrictEqual(calls.map((c) => c.baseURL), [AD, OR]);
  }));

test('harness: stops offering tools after the round limit and asks for an answer', () =>
  withHome({ ...NO_KEYS, ADAPTION_API_KEY: 'ad' }, async () => {
    reset();
    const loop = { tool_calls: [{ id: 'x', type: 'function', function: { name: 'again', arguments: '{}' } }] };
    script = [...Array(harness.MAX_TOOL_ROUNDS).fill(loop), { content: 'final' }];
    const extraTools = [{ type: 'function', function: { name: 'again', parameters: { type: 'object', properties: {} } } }];
    const result = await harness.runAiHarnessChat({ text: 'loop', userId: 'u', platform: 'telegram', extraTools, executeExtraTool: async () => ({}) });
    assert.strictEqual(result.text, 'final');
    assert.strictEqual(calls.length, harness.MAX_TOOL_ROUNDS + 1);
    assert.strictEqual(calls.at(-1).payload.tools, undefined);
  }));

test('harness: an empty final answer is asked for again, then falls back to a short text', () =>
  withHome({ ...NO_KEYS, ADAPTION_API_KEY: 'ad' }, async () => {
    reset();
    script = [{ content: '' }, { content: 'second try' }];
    const first = await harness.runAiHarnessChat({ text: 'hi', userId: 'u', platform: 'telegram', lang: 'id' });
    assert.strictEqual(first.text, 'second try');
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[0].payload.max_tokens, 4096);
    assert.strictEqual(calls[1].payload.tools, undefined);
    assert.match(calls[1].payload.messages.at(-1).content, /Sekarang jawab pesanku/);

    reset();
    script = [{ content: '  ' }, { content: null }];
    const second = await harness.runAiHarnessChat({ text: 'hi', userId: 'u', platform: 'telegram', lang: 'en' });
    assert.match(second.text, /could not put the answer into words/);
  }));
