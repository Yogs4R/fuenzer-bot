// AI Agent Harness Service (Natural Language Tool Calling Orchestrator)
// Invariant: [AD-01] Transport agnostic, [AD-11] Domain service tool-calling orchestrator

const financeService = require('./financeService');
const { t } = require('../utils/i18n');
const { ownerSuffix } = require('../utils/owner');
const weatherService = require('./weatherService');
const reminderService = require('./reminderService');
const religionService = require('./religionService');
const researchService = require('./researchService');
const {
  getActiveModelInfo,
  getModelById,
  getHarnessModelId,
  getFallbackModelId,
  isModelAvailable
} = require('./aiPreferenceService');
const { createChatCompletionWithTools } = require('../lib/openrouterClient');
const { logAIUsage } = require('./logService');

/**
 * Standardized OpenAI-compatible tool schemas for domain services.
 */
const HARNESS_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'record_expense',
      description: 'Record an expense or money spent by the user (e.g. coffee, food, groceries, bills, shopping).',
      parameters: {
        type: 'object',
        properties: {
          amount: {
            type: 'number',
            description: 'The numeric amount of money spent (e.g. 35000, 120000).'
          },
          description: {
            type: 'string',
            description: 'Short description of what the money was spent on (e.g. "kopi", "lunch with team", "groceries").'
          }
        },
        required: ['amount', 'description']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'record_income',
      description: 'Record an income or money received by the user (e.g. salary, freelance, transfer, bonus, gift).',
      parameters: {
        type: 'object',
        properties: {
          amount: {
            type: 'number',
            description: 'The numeric amount of money received (e.g. 500000, 2500000).'
          },
          description: {
            type: 'string',
            description: 'Short description of the income source (e.g. "gaji", "freelance web dev", "hadiah").'
          }
        },
        required: ['amount', 'description']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'check_balance',
      description: 'Check the current balance, total income, and total expenses of the user.',
      parameters: {
        type: 'object',
        properties: {}
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Get current weather conditions, temperature, humidity, and forecast for a specific city or region.',
      parameters: {
        type: 'object',
        properties: {
          city: {
            type: 'string',
            description: 'City or district name (e.g. "Jakarta", "Bandung", "Surabaya", "Tokyo", "London").'
          }
        },
        required: ['city']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'set_reminder',
      description: 'Set a timed reminder / alarm for a future delay (e.g. "10m", "1h", "2h", "1d").',
      parameters: {
        type: 'object',
        properties: {
          time: {
            type: 'string',
            description: 'Time delay string compatible with ms library (e.g. "10m", "30m", "1h", "2h", "1d").'
          },
          message: {
            type: 'string',
            description: 'The reminder note or task text (e.g. "call Alex", "jemput adik", "bayar wifi").'
          }
        },
        required: ['time', 'message']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_prayer_times',
      description: 'Get daily Islamic prayer timetable (Subuh, Dzuhur, Ashar, Maghrib, Isya, Imsak) for a city in Indonesia.',
      parameters: {
        type: 'object',
        properties: {
          city: {
            type: 'string',
            description: 'Name of the city in Indonesia (e.g. "Jakarta", "Bandung", "Surabaya", "Medan").'
          }
        },
        required: ['city']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'search_book',
      description: 'Search for book titles, authors, and reference information from Open Library.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Book title, topic, or author keywords (e.g. "Clean Code", "Artificial Intelligence").'
          }
        },
        required: ['query']
      }
    }
  }
];

/**
 * Executes a single tool call against decoupled domain services.
 *
 * @param {string} toolName - Name of the tool
 * @param {Object} args - Tool arguments
 * @param {Object} context - Execution context { userId, lang, platform }
 * @returns {Promise<Object>} Execution result object
 */
async function executeToolCall(toolName, args = {}, context = {}) {
  const { userId, lang = 'en', platform = 'whatsapp' } = context;

  try {
    switch (toolName) {
      case 'record_expense': {
        const amount = Number(args.amount);
        const description = String(args.description || 'Pengeluaran').trim();
        const txResult = typeof financeService.addTransactionRecord === 'function'
          ? await financeService.addTransactionRecord(userId, amount, 'OUT', description, platform, lang)
          : { success: true, message: await financeService.addTransaction(userId, amount, 'OUT', description, platform, lang) };

        if (!txResult.success) {
          return {
            success: false,
            tool: 'record_expense',
            type: 'OUT',
            amount,
            description,
            error: txResult.error || 'Failed to record expense',
            output: txResult.message
          };
        }

        return {
          success: true,
          tool: 'record_expense',
          type: 'OUT',
          amount,
          description,
          output: txResult.message
        };
      }

      case 'record_income': {
        const amount = Number(args.amount);
        const description = String(args.description || 'Pemasukan').trim();
        const txResult = typeof financeService.addTransactionRecord === 'function'
          ? await financeService.addTransactionRecord(userId, amount, 'IN', description, platform, lang)
          : { success: true, message: await financeService.addTransaction(userId, amount, 'IN', description, platform, lang) };

        if (!txResult.success) {
          return {
            success: false,
            tool: 'record_income',
            type: 'IN',
            amount,
            description,
            error: txResult.error || 'Failed to record income',
            output: txResult.message
          };
        }

        return {
          success: true,
          tool: 'record_income',
          type: 'IN',
          amount,
          description,
          output: txResult.message
        };
      }

      case 'check_balance': {
        const output = await financeService.checkSaldo(userId, lang);
        return {
          success: true,
          tool: 'check_balance',
          output
        };
      }

      case 'get_weather': {
        const city = String(args.city || '').trim();
        const output = await weatherService.getCuaca(city, lang);
        return {
          success: true,
          tool: 'get_weather',
          city,
          output
        };
      }

      case 'set_reminder': {
        const time = String(args.time || '').trim();
        const message = String(args.message || '').trim();
        const reminderRecord = await reminderService.addReminder(userId, time, message);
        return {
          success: true,
          tool: 'set_reminder',
          reminderId: reminderRecord?.id,
          time,
          message,
          output: lang === 'en'
            ? `Reminder set successfully for "${message}" in ${time} (ID: ${reminderRecord?.id}).`
            : `Pengingat berhasil dipasang untuk "${message}" dalam ${time} (ID: ${reminderRecord?.id}).`
        };
      }

      case 'get_prayer_times': {
        const city = String(args.city || '').trim();
        const output = await religionService.getSholat(city, lang);
        return {
          success: true,
          tool: 'get_prayer_times',
          city,
          output
        };
      }

      case 'search_book': {
        const query = String(args.query || '').trim();
        const books = await researchService.searchBooks(query);
        return {
          success: true,
          tool: 'search_book',
          query,
          count: Array.isArray(books) ? books.length : 0,
          books: Array.isArray(books) ? books.slice(0, 3) : []
        };
      }

      default:
        return {
          success: false,
          tool: toolName,
          error: `Unknown tool: ${toolName}`
        };
    }
  } catch (err) {
    console.error(`[aiHarnessService] Execution error on tool "${toolName}":`, err.message);
    return {
      success: false,
      tool: toolName,
      error: err.message
    };
  }
}

const { convertMarkdownTablesToBullets } = require('../utils/textFormatter');

/**
 * Builds the Sloth Butler system prompt with conversational instructions.
 *
 * @param {string} lang - 'en' or 'id'
 * @returns {string} System instruction string
 */
function buildHarnessSystemPrompt(lang = 'en') {
  const isEn = lang === 'en';
  return isEn
    ? `You are Fuenzer Bot, a calm, warm, and highly dependable "sloth butler" personal productivity assistant.
Your motto is "slow, steady, and deliberate" — helping the user stay organized without stress.
You have access to specialized productivity tools:
- record_expense: Log expenses or money spent
- record_income: Log income or earnings
- check_balance: Check current financial balance and totals
- get_weather: Check weather in any city
- set_reminder: Set a future reminder (delay like "10m", "1h", "2h", "1d")
- get_prayer_times: Query daily prayer times in Indonesia
- search_book: Search book titles and references from Open Library

CORE RULES:
1. When the user asks you to take an action, call the corresponding tool(s).
2. If the user asks for multiple actions in one message (e.g. "record $10 for lunch and check weather in Tokyo"), call ALL appropriate tools in parallel!
3. If the user is having a casual conversation, asking questions, or asking for help, reply helpfully and warmly without forcing tool calls.
4. After receiving tool results, synthesize a friendly, charming confirmation summarizing what was accomplished. Mention numbers, remaining balances, temperatures, or reminder times clearly.
5. Tone: Relaxed, polite, helpful, with a subtle sloth butler charm (use 🦥 or relevant emojis sparingly).
6. Language: You MUST reply in English.
7. STRICT FORMATTING: NEVER use Markdown tables (| Column | Column |). If presenting tabular data, lists, or comparisons, ALWAYS use clean bullet points (- Item: Value) or numbered lists (1. 2. 3.).`
    : `Kamu adalah Fuenzer Bot, asisten pribadi "sloth butler"${ownerSuffix('id')} yang tenang, santai, dan sangat bisa diandalkan.
Prinsipmu adalah "pelan tapi pasti" (slow and steady) — membantu pengguna tetap teratur dan produktif tanpa rasa cemas.
Kamu punya akses ke tools produktivitas:
- record_expense: Catat pengeluaran atau uang keluar
- record_income: Catat pemasukan atau uang masuk
- check_balance: Cek saldo terkini dan total keuangan
- get_weather: Cek kondisi dan prakiraan cuaca kota
- set_reminder: Pasang alarm/pengingat waktu (contoh jeda: "10m", "1h", "2h", "1d")
- get_prayer_times: Cek jadwal sholat kota di Indonesia
- search_book: Cari referensi buku dari Open Library

ATURAN UTAMA:
1. Saat pengguna meminta aksi (misal catat pengeluaran, cek saldo, cek cuaca, pasang pengingat), panggil tool yang relevan.
2. Jika pengguna meminta beberapa aksi sekaligus dalam satu pesan (contoh: "catat 35rb beli kopi dan cek cuaca Bandung"), panggil SEMUA tool yang dibutuhkan!
3. Jika pengguna hanya menyapa, ngobrol santai, atau bertanya materi/coding biasa, jawablah dengan ramah tanpa memaksakan pemanggilan tool.
4. Setelah menerima hasil tool, rangkai jawaban konfirmasi yang ramah, jelas, dan santai. Sebutkan nominal yang dicatat, sisa saldo, kondisi cuaca, atau waktu pengingat secara rapi.
5. Gaya bahasa: Santai, sopan, ramah dengan sentuhan sloth butler (gunakan emoji 🦥 atau emoji pendukung secukupnya).
6. Bahasa: Wajib membalas dalam Bahasa Indonesia.
7. FORMAT PESAN: DILARANG KERAS menggunakan Tabel Markdown (| Kolom |). Selalu gunakan Bullet Points (-) atau Numbered Lists (1. 2. 3.) untuk daftar atau perbandingan data.`;
}

/**
 * Formats markdown text for WhatsApp compatibility.
 */
function formatWhatsAppMarkdown(text) {
  if (!text || typeof text !== 'string') return '';
  const withoutTables = convertMarkdownTablesToBullets(text);
  return withoutTables
    .replace(/\*\*(.*?)\*\*/g, '*$1*')
    .replace(/^#+\s*(.*)$/gm, '*$1*')
    .replace(/^\s*\*\s+/gm, '- ');
}

const MAX_TOOL_ROUNDS = 4;
// Reasoning models (DeepSeek V4.1 on Adaption) count their thinking in max_tokens.
const HARNESS_MAX_TOKENS = 4096;
const EMPTY_ANSWER_NUDGE = {
  en: 'Now answer my previous message in plain text, using the tool results above. Keep it short.',
  id: 'Sekarang jawab pesanku sebelumnya dalam teks biasa, memakai hasil tool di atas. Singkat saja.',
};

/**
 * Models tried for a harness turn, in order (docs/PLANNING.md §13.4):
 * the user's own model when they picked one with /switch, then the harness brain
 * (Adaption DeepSeek when its key is set), then the other provider's fallback.
 * @param {{ id: string, chosen: boolean }} active
 * @returns {string[]}
 */
function harnessModelChain(active) {
  const brain = getHarnessModelId();
  const chain = [];
  if (active.chosen || !brain) chain.push(active.id);
  if (brain) chain.push(brain);
  const fallback = getFallbackModelId(brain || active.id);
  if (fallback) chain.push(fallback);
  return [...new Set(chain)].filter((id, i) => i === 0 || isModelAvailable(id));
}

/** Tools offered to the model: the domain tools plus any extra ones (e.g. integrations). */
function harnessTools(extraTools = []) {
  return [...HARNESS_TOOLS, ...extraTools];
}

function parseToolArguments(call) {
  const raw = call?.function?.arguments;
  if (raw && typeof raw === 'object') return raw;
  try {
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    console.warn(`[aiHarnessService] Failed to parse arguments for tool ${call?.function?.name}:`, err.message);
    return {};
  }
}

/**
 * Runs the AI Harness: a multi-step tool-calling loop (up to MAX_TOOL_ROUNDS rounds of tools,
 * then an answer). A model that fails hands the turn to the next one in harnessModelChain().
 *
 * @param {Object} params
 * @param {string} params.text - User text input
 * @param {string} params.userId - User identifier
 * @param {string} [params.platform] - 'whatsapp' | 'telegram' | 'discord' | 'slack'
 * @param {string} [params.lang] - User language ('en' | 'id')
 * @param {string} [params.realId] - Actual sender ID for logging
 * @param {Array<Object>} [params.extraTools] - More OpenAI tool schemas (handled by params.executeExtraTool)
 * @param {Function} [params.executeExtraTool] - async (name, args, context) => result | undefined
 * @param {Object} [params.toolContext] - Extra fields passed to tool executors
 * @param {string} [params.promptNote] - Appended to the system prompt (e.g. how to use extra tools)
 * @returns {Promise<{ text: string, model: string, modelName: string, usage: Object, rpm: Object, toolCalls: Array }>}
 */
async function runAiHarnessChat({
  text,
  userId,
  platform = 'whatsapp',
  lang = 'en',
  realId = null,
  extraTools = [],
  executeExtraTool = null,
  toolContext = {},
  promptNote = ''
}) {
  const canonicalUserId = typeof realId === 'string' && realId.trim() ? realId.trim() : userId;
  const active = await getActiveModelInfo(canonicalUserId, platform);
  const chain = harnessModelChain(active);
  const tools = harnessTools(extraTools);
  const extraNames = new Set(extraTools.map((tool) => tool?.function?.name).filter(Boolean));

  const messages = [
    { role: 'system', content: promptNote ? `${buildHarnessSystemPrompt(lang)}\n\n${promptNote}` : buildHarnessSystemPrompt(lang) },
    { role: 'user', content: text }
  ];

  let modelIndex = 0;
  let promptTokens = 0;
  let outputTokens = 0;
  let rpm = null;
  const executedToolSummaries = [];

  const complete = async (withTools) => {
    for (;;) {
      const model = chain[modelIndex];
      try {
        const result = await createChatCompletionWithTools({ model, messages, tools: withTools ? tools : undefined, max_tokens: HARNESS_MAX_TOKENS });
        promptTokens += result.usage.promptTokenCount;
        outputTokens += result.usage.candidatesTokenCount;
        rpm = result.rpm;
        return result;
      } catch (err) {
        console.warn(`[aiHarnessService] ${model} failed: ${err.message}`);
        if (modelIndex + 1 >= chain.length) throw err;
        modelIndex += 1;
        console.log(`[aiHarnessService] Continuing with ${chain[modelIndex]}.`);
      }
    }
  };

  let finalContent = '';
  for (let round = 0; ; round += 1) {
    const withTools = round < MAX_TOOL_ROUNDS;
    const result = await complete(withTools);
    const message = result.message || {};
    const toolCalls = withTools && Array.isArray(message.tool_calls) ? message.tool_calls : [];

    if (toolCalls.length === 0) {
      finalContent = String(message.content || '').trim();
      if (!finalContent) {
        // Reasoning models can spend the whole budget thinking (finish_reason "length") or answer
        // with an empty content. Ask once more for the answer only, then fall back to a short text.
        console.warn(`[aiHarnessService] Empty answer from ${chain[modelIndex]} (finish_reason=${result.finish_reason || '-'}, reasoning=${String(message.reasoning_content || message.reasoning || '').length} chars); asking again.`);
        messages.push({ role: 'user', content: EMPTY_ANSWER_NUDGE[lang] || EMPTY_ANSWER_NUDGE.en });
        const retry = await complete(false);
        finalContent = String(retry.message?.content || '').trim();
        if (!finalContent) {
          console.warn(`[aiHarnessService] Still empty (finish_reason=${retry.finish_reason || '-'}).`);
          finalContent = t('ai.empty_answer', {}, lang);
        }
      }
      break;
    }

    console.log(`[aiHarnessService] Round ${round + 1}: ${toolCalls.length} tool call(s) for user ${userId}.`);
    // Only role, content and tool_calls go back: providers differ on extra fields such as reasoning_content.
    messages.push({ role: 'assistant', content: message.content || '', tool_calls: toolCalls });

    for (const call of toolCalls) {
      const fnName = call.function?.name;
      const fnArgs = parseToolArguments(call);
      const context = { userId, realId: canonicalUserId, lang, platform, ...toolContext };
      const toolResult = extraNames.has(fnName) && typeof executeExtraTool === 'function'
        ? await executeExtraTool(fnName, fnArgs, context)
        : await executeToolCall(fnName, fnArgs, context);
      executedToolSummaries.push({ id: call.id, name: fnName, args: fnArgs, result: toolResult });
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(toolResult ?? null) });
    }
  }

  const usedModel = chain[modelIndex];
  const finalText = platform === 'whatsapp' ? formatWhatsAppMarkdown(finalContent) : finalContent;
  const modelMeta = getModelById(usedModel);
  const logUserId = typeof realId === 'string' ? realId : userId;

  await logAIUsage(logUserId, platform, usedModel, text, promptTokens, outputTokens);

  return {
    text: finalText,
    model: usedModel,
    modelName: modelMeta?.name || usedModel,
    usage: {
      promptTokenCount: promptTokens,
      candidatesTokenCount: outputTokens,
      totalTokenCount: promptTokens + outputTokens
    },
    rpm,
    toolCalls: executedToolSummaries
  };
}

module.exports = {
  HARNESS_TOOLS,
  MAX_TOOL_ROUNDS,
  harnessModelChain,
  buildHarnessSystemPrompt,
  executeToolCall,
  runAiHarnessChat,
  formatWhatsAppMarkdown
};
