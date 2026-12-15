const supabase = require('../lib/supabaseClient');
const { t } = require('../utils/i18n');

const aiClients = require('../lib/aiClients');

const DEFAULT_AI_MODEL_ALIAS = 'gpt-oss';
const ADAPTION_DEFAULT_ALIAS = 'deepseek';

// `type` is only the group shown in /model_info; nothing is locked by it.
// `provider` decides which API key and base URL a call uses (src/lib/aiClients.js).
const AI_MODELS = {
  'gpt-oss': {
    id: 'openai/gpt-oss-120b',
    name: 'OpenAI GPT-OSS 120B',
    type: 'default',
    provider: 'openrouter'
  },
  'nvidia-nano': {
    id: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
    name: 'NVIDIA Nemotron 3 Nano Omni',
    type: 'free',
    provider: 'openrouter'
  },
  'mammoth': {
    id: 'baseten/mammoth-1:free',
    name: 'Baseten Mammoth 1',
    type: 'free',
    provider: 'openrouter'
  },
  'nvidia-nemotron': {
    id: 'nvidia/nemotron-3.5-super-vl:free',
    name: 'NVIDIA Nemotron 3.5 Super VL',
    type: 'free',
    provider: 'openrouter'
  },
  'gemma4': {
    id: 'google/gemma-4-26b-a4b-it',
    name: 'Google Gemma 4 26B',
    type: 'premium',
    provider: 'openrouter',
    vision: true
  },
  'deepseek': {
    id: 'deepseek-v4.1-flash-1017',
    name: 'DeepSeek 4.1 Flash',
    type: 'adaption',
    provider: 'adaption'
  },
  'glm': {
    id: 'glm-5.3-flash',
    name: 'GLM 5.3 Flash',
    type: 'adaption',
    provider: 'adaption',
    vision: true
  },
  'sealion': {
    id: 'nemotron-SEA-LION-v4.8-120b-a12b',
    name: 'SEA-LION 4.8 120B (Southeast Asian languages)',
    type: 'adaption',
    provider: 'adaption'
  },
  'sealion-plus': {
    id: 'qwen-SEA-LION-v5-397b-a17b-plus',
    name: 'SEA-LION 5 397B Plus',
    type: 'adaption',
    provider: 'adaption',
    vision: true
  }
};

// Saved preferences that point to a model we no longer offer.
const LEGACY_MODEL_IDS = {
  'deepseek/deepseek-v4.1-flash-1017': 'deepseek'
};

function normalizePlatform(platform) {
  return String(platform || '').trim().toLowerCase();
}

function normalizeUserId(userId) {
  return String(userId || '').trim();
}

function getModelAliasList() {
  return Object.entries(AI_MODELS).map(([alias, model]) => ({ alias, ...model }));
}

function getModelById(modelId) {
  const normalizedModelId = String(modelId || '').trim();
  if (!normalizedModelId) {
    return null;
  }

  const entry = getModelAliasList().find((model) => model.id === normalizedModelId);
  return entry || null;
}

/** Provider of a model id: the registry entry, else OpenRouter ids contain a slash ("vendor/model"). */
function providerOfModel(modelId) {
  const entry = getModelById(modelId);
  if (entry) return entry.provider;
  return String(modelId || '').includes('/') ? 'openrouter' : 'adaption';
}

/** Accepts an alias or a model id; returns the model id (unknown ids are returned as given). */
function resolveModelId(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  const alias = v.toLowerCase();
  if (AI_MODELS[alias]) return AI_MODELS[alias].id;
  if (LEGACY_MODEL_IDS[v]) return AI_MODELS[LEGACY_MODEL_IDS[v]].id;
  return v;
}

/** A model can be used when its provider has a key. */
function isModelAvailable(modelId) {
  return Boolean(modelId) && aiClients.hasProvider(providerOfModel(modelId));
}

function isVisionModel(modelId) {
  return Boolean(getModelById(modelId)?.vision);
}

function availableModels() {
  return getModelAliasList().filter((model) => aiClients.hasProvider(model.provider));
}

/** Default chat model: AI_DEFAULT_MODEL when usable, else the default provider's own default. */
function getDefaultModelId() {
  const configured = resolveModelId(process.env.AI_DEFAULT_MODEL);
  if (configured && isModelAvailable(configured)) return configured;
  const alias = aiClients.defaultProvider() === 'adaption' ? ADAPTION_DEFAULT_ALIAS : DEFAULT_AI_MODEL_ALIAS;
  return AI_MODELS[alias].id;
}

/**
 * Model that drives the AI Harness (tool calls, multi-step loop): AI_HARNESS_MODEL when usable,
 * else Adaption DeepSeek when the Adaption key is set, else null (the user's own model is used).
 */
function getHarnessModelId() {
  const configured = resolveModelId(process.env.AI_HARNESS_MODEL);
  if (configured && isModelAvailable(configured)) return configured;
  if (aiClients.hasProvider('adaption')) return AI_MODELS[ADAPTION_DEFAULT_ALIAS].id;
  return null;
}

/** Model to retry with on the other provider (AI_FALLBACK), or null. */
function getFallbackModelId(modelId) {
  if (!aiClients.fallbackEnabled()) return null;
  const from = providerOfModel(modelId);
  const candidates = from === 'adaption'
    ? [AI_MODELS['gemma4'].id, AI_MODELS[DEFAULT_AI_MODEL_ALIAS].id]
    : [AI_MODELS[ADAPTION_DEFAULT_ALIAS].id, AI_MODELS['gemma4'].id];
  return candidates.find((id) => id !== modelId && isModelAvailable(id)) || null;
}

const MODEL_GROUPS = [
  { type: 'default', title: 'ai.model_dir_default' },
  { type: 'free', title: 'ai.model_dir_free', note: 'ai.model_dir_free_note' },
  { type: 'premium', title: 'ai.model_dir_premium' },
  { type: 'adaption', title: 'ai.model_dir_adaption', note: 'ai.model_dir_adaption_note' }
];

function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** /model_info: only models whose provider has a key, grouped by type. */
function buildModelInfoMessage(platform = 'telegram', lang = 'en') {
  const isWhatsApp = normalizePlatform(platform) === 'whatsapp';
  const typeCmd = t('ai.model_type_command', {}, lang);
  const bold = (x) => (isWhatsApp ? `*${x}*` : `<b>${escapeHtml(x)}</b>`);
  const italic = (x) => (isWhatsApp ? `_${x}_` : `<i>${escapeHtml(x)}</i>`);
  const code = (x) => (isWhatsApp ? `\`${x}\`` : `<code>${escapeHtml(x)}</code>`);
  const hint = t('ai.model_dir_switch_hint', {}, lang);

  const lines = [
    isWhatsApp ? `> 🤖 *${t('ai.model_dir_title', {}, lang)}*` : `<b>🤖 ${escapeHtml(t('ai.model_dir_title', {}, lang))}</b>`,
    isWhatsApp ? hint : hint.split('`').map((part, i) => (i % 2 ? code(part) : escapeHtml(part))).join('')
  ];
  const models = availableModels();
  for (const group of MODEL_GROUPS) {
    const inGroup = models.filter((model) => model.type === group.type);
    if (inGroup.length === 0) continue;
    lines.push('', bold(t(group.title, {}, lang)));
    if (group.note) lines.push(italic(t(group.note, {}, lang)));
    lines.push(inGroup.map((model, index) => [
      `${index + 1}. ${bold(model.name)}`,
      `   ${typeCmd}: ${code(`/switch ${model.alias}`)}`
    ].join('\n')).join('\n\n'));
  }
  if (models.length === 0) lines.push('', t('ai.model_dir_none', {}, lang));
  return lines.join('\n');
}

/**
 * The user's model and whether they picked it with /switch. A saved model that is no longer offered
 * (or whose provider has no key) falls back to the default.
 * @returns {Promise<{ id: string, chosen: boolean }>}
 */
async function getActiveModelInfo(userId, platform) {
  const normalizedUserId = normalizeUserId(userId);
  const normalizedPlatform = normalizePlatform(platform);
  const fallback = { id: getDefaultModelId(), chosen: false };

  if (!normalizedUserId || !normalizedPlatform) return fallback;

  let data;
  try {
    const res = await supabase
      .from('user_preferences')
      .select('active_model')
      .eq('user_id', normalizedUserId)
      .eq('platform', normalizedPlatform)
      .maybeSingle();
    if (res.error && res.error.code !== 'PGRST116') {
      console.error(`Error fetching AI preference for ${normalizedPlatform}/${normalizedUserId}:`, res.error);
      return fallback;
    }
    data = res.data;
  } catch (err) {
    console.error(`Error fetching AI preference for ${normalizedPlatform}/${normalizedUserId}:`, err.message);
    return fallback;
  }

  const saved = resolveModelId(data?.active_model);
  if (!saved || !isModelAvailable(saved)) return fallback;
  return { id: saved, chosen: true };
}

async function getActiveModel(userId, platform) {
  return (await getActiveModelInfo(userId, platform)).id;
}

async function setActiveModel(userId, platform, alias, lang = 'en') {
  const normalizedUserId = normalizeUserId(userId);
  const normalizedPlatform = normalizePlatform(platform);
  const normalizedAlias = String(alias || '').trim().toLowerCase();
  const model = AI_MODELS[normalizedAlias];
  if (!normalizedUserId) {
    throw new Error(t('ai.model_invalid_user', {}, lang));
  }

  if (!normalizedPlatform) {
    throw new Error(t('ai.model_invalid_platform', {}, lang));
  }

  if (!model || !aiClients.hasProvider(model.provider)) {
    const knownAliases = availableModels().map((m) => m.alias).join(', ');
    throw new Error(t('ai.switch_unknown_alias', { aliases: knownAliases }, lang));
  }

  const { data: existingPreference, error: existingError } = await supabase
    .from('user_preferences')
    .select('user_id')
    .eq('user_id', normalizedUserId)
    .eq('platform', normalizedPlatform)
    .maybeSingle();

  if (existingError && existingError.code !== 'PGRST116') {
    console.error(`Error checking AI preference for ${normalizedPlatform}/${normalizedUserId}:`, existingError);
    throw new Error(t('ai.model_save_failed', {}, lang));
  }

  if (existingPreference) {
    const { error: updateError } = await supabase
      .from('user_preferences')
      .update({ active_model: model.id })
      .eq('user_id', normalizedUserId)
      .eq('platform', normalizedPlatform);

    if (updateError) {
      console.error(`Error updating AI preference for ${normalizedPlatform}/${normalizedUserId}:`, updateError);
      throw new Error(t('ai.model_save_failed', {}, lang));
    }
  } else {
    const { error: insertError } = await supabase
      .from('user_preferences')
      .insert([
        {
          user_id: normalizedUserId,
          platform: normalizedPlatform,
          active_model: model.id
        }
      ]);

    if (insertError) {
      console.error(`Error creating AI preference for ${normalizedPlatform}/${normalizedUserId}:`, insertError);
      throw new Error(t('ai.model_save_failed', {}, lang));
    }
  }

  return model.id;
}

module.exports = {
  AI_MODELS,
  LEGACY_MODEL_IDS,
  buildModelInfoMessage,
  getModelById,
  getModelAliasList,
  availableModels,
  providerOfModel,
  resolveModelId,
  isModelAvailable,
  isVisionModel,
  getDefaultModelId,
  getHarnessModelId,
  getFallbackModelId,
  getActiveModel,
  getActiveModelInfo,
  setActiveModel
};