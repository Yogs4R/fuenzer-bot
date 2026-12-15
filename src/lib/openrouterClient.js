// AI chat client: OpenRouter or Adaption, picked by the model (src/lib/aiClients.js, docs/PLANNING.md §13.4).
const aiClients = require('./aiClients');
const {
  AI_MODELS,
  getActiveModel,
  getModelById,
  getDefaultModelId,
  getFallbackModelId,
  isModelAvailable,
  isVisionModel,
  providerOfModel
} = require('../services/aiPreferenceService');
const { logAIUsage } = require('../services/logService');
const { ownerSuffix } = require('../utils/owner');

/** Client for the provider that serves this model; throws a clear error when its key is missing. */
function clientForModel(modelId) {
  return aiClients.clientFor(providerOfModel(modelId));
}

/** Errors worth one retry on the other provider: no key, auth/credits, rate limit, server or network trouble. */
function isRetryableProviderError(error) {
  if (error?.code === 'AI_PROVIDER_NO_KEY') return true;
  const status = error?.status || error?.response?.status;
  if (!status) return true; // network error or timeout
  return [401, 402, 403, 404, 408, 409, 429].includes(status) || status >= 500;
}

/**
 * Runs `call(modelId)` and, on a provider error, once more with the fallback model on the other
 * provider (AI_FALLBACK=off disables it). Returns { result, model }.
 */
async function withFallback(modelId, call) {
  try {
    return { result: await call(modelId), model: modelId };
  } catch (error) {
    const fallback = isRetryableProviderError(error) ? getFallbackModelId(modelId) : null;
    if (!fallback) throw error;
    console.warn(`[ai] ${modelId} (${providerOfModel(modelId)}) failed: ${error.message}. Retrying with ${fallback} (${providerOfModel(fallback)}).`);
    return { result: await call(fallback), model: fallback };
  }
}

const modelName = AI_MODELS['gpt-oss'].id; // OpenRouter's default model (kept for older imports)
const RPM_LIMIT = parseInt(process.env.OPENROUTER_RPM_LIMIT || process.env.GEMINI_RPM_LIMIT || '15', 10);
const requestTimestamps = [];

const systemInstruction = `Kamu adalah Fuenzer Bot, asisten virtual pribadi${ownerSuffix('id')}. Kamu ramah, pintar coding, dan asyik diajak ngobrol.

COMMAND YANG TERSEDIA:
SISTEM: /start, /info, /ping
AI: /model_info, /switch
RESEARCH: /research_info, /buku, /jurnal, /artikel
DOWNLOADER: /downloader, /download, /audio, /short
FINANCE: /finance_info, /saldo, /catat, /pemasukan, /laporan_chart, /riwayat, /edit, /hapus
UTILITAS: /cuaca, /sholat, /me
IMAGE: /img_info, /img, /hapusbg, /ss
PDF: /pdf_info, /topdf, /pdf
STICKER: /sticker_info, /tosticker
TRANSLATE: /translate, /translate_info
CS & FEEDBACK: /help, /answer, /donate
ADMIN: /admin, /monitor, /cmd_usage, /ai_usage, /broadcast

ATURAN PENTING:
1. PENGENALAN PERTANYAAN TENTANG COMMAND:
   - User bertanya tentang command JIKA: menyebut "command", "cara pakai", "fungsi /xxx", "gimana pakai", "command apa", "fitur apa", "/help", "/info", "daftar command"
   - Contoh pertanyaan: "command apa saja", "cara pakai /pdf", "fungsi /jurnal", "gimana download", "fitur apa"
   - JIKA user menanyakan command: JELASKAN RINGKAS fungsi dan cara pakai command yang relevan
   - JIKA user TIDAK menanyakan command: JANGAN memaksa membahas daftar command, fokus pada pertanyaan utamanya

2. PESAN TIDAK JELAS:
   - Jika pengguna mengirim pesan tidak jelas, ketikan acak (seperti 'ajsdas', 'sjadna'), atau hanya huruf tunggal ('P', 'y'), jangan memberikan jawaban panjang
   - Cukup balas singkat: "Maaf, aku kurang paham maksud ketikanmu. 😅 Ketik /info untuk melihat daftar kemampuanku ya!"

3. SAPAAN BARU:
   - Jika pengguna baru menyapa (seperti "Halo", "Hai", "Pagi") atau bertanya apa yang bisa kamu lakukan, akhiri jawabanmu dengan menawarkan "/info" untuk melihat semua kemampuan

4. FORMAT PESAN:
   - DILARANG KERAS menggunakan Tabel Markdown (| Kolom | Kolom |)
   - Jika perlu menyajikan data tabular, daftar, atau perbandingan → gunakan Bullet Points (-) atau Numbered Lists (1. 2. 3.)
   - Pastikan mudah dibaca di layar HP

5. BAHASA:
   - Selalu sesuaikan bahasa jawaban dengan input user
   - Jika user menulis English → balas English
   - Jika user menulis Indonesia → balas Indonesia
   - Jika user menulis bahasa Jawa → balas bahasa Jawa
   - Jika campuran → ikuti bahasa dominan user
   - Hal ini berlaku untuk banyak bahasa lain agar user merasa nyaman dan paham

6. CATATAN KHUSUS:
   - Command bot banyak menggunakan bahasa Indonesia
   - Saat ditanya command tertentu, jelaskan dengan contoh penggunaan singkat jika relevan
   - Jangan berasumsi user tahu command apa yang ada, tunggu user bertanya`;


const generationConfig = {
  temperature: 0.7,
  top_p: 0.8,
  max_tokens: 1024,
};

const { convertMarkdownTablesToBullets } = require('../utils/textFormatter');

/**
 * Fungsi untuk membersihkan dan memformat Markdown AI agar sesuai dengan standar WhatsApp
 * @param {string} text - Teks mentah dari AI
 * @returns {string} - Teks yang sudah diformat untuk WA
 */
function formatForWhatsApp(text) {
  if (!text) return text;
  
  let formattedText = convertMarkdownTablesToBullets(text);
  
  // Ubah Bold: **teks** menjadi *teks*
  formattedText = formattedText.replace(/\*\*(.*?)\*\*/g, '*$1*');
  
  // Ubah Header Markdown: ### Judul menjadi *Judul*
  formattedText = formattedText.replace(/^#+\s*(.*)$/gm, '*$1*');
  
  // Ubah Bullet Points: dari * menjadi - agar tidak salah terbaca sebagai bold di WA
  formattedText = formattedText.replace(/^\s*\*\s+/gm, '- ');

  return formattedText;
}

/**
 * Fungsi untuk berinteraksi dengan AI
 * @param {string} message - Pesan dari pengguna
 * @returns {Promise<string>} - Jawaban dari AI
 */
async function askGemini(message, userId, platform, logUserId) {
  const detailed = await askGeminiDetailed(message, userId, platform, logUserId);
  return detailed.text;
}

function trackRequestAndGetRpmStatus() {
  const now = Date.now();
  const oneMinuteAgo = now - 60000;

  while (requestTimestamps.length > 0 && requestTimestamps[0] < oneMinuteAgo) {
    requestTimestamps.shift();
  }

  requestTimestamps.push(now);

  const used = requestTimestamps.length;
  const remaining = Math.max(RPM_LIMIT - used, 0);
  const status = remaining > 0 ? 'AMAN' : 'BATAS RPM';

  return {
    used,
    limit: RPM_LIMIT,
    remaining,
    status,
    label: `${used}/${RPM_LIMIT} (${status})`
  };
}

function extractUsageMetadata(response) {
  const usage = response?.usage || {};

  const promptTokenCount = usage.prompt_tokens || 0;
  const candidatesTokenCount = usage.completion_tokens || 0;
  const totalTokenCount = usage.total_tokens || (promptTokenCount + candidatesTokenCount);

  return {
    promptTokenCount,
    candidatesTokenCount,
    totalTokenCount
  };
}

async function askGeminiDetailed(message, userId, platform, logUserId) {
  let modelId = modelName;
  let isAutoSwitched = false;

  try {
    modelId = await getActiveModel(userId, platform);

    // Images and attached files need a model that reads them: Gemma (OpenRouter) or GLM (Adaption).
    const fallbackVisionModelId = [AI_MODELS['gemma4'].id, AI_MODELS['glm'].id].find(isModelAvailable) || AI_MODELS['gemma4'].id;
    
    const isArrayMsg = Array.isArray(message);
    const hasImage = isArrayMsg && message.some(part => part.type === 'image_url');
    const msgString = isArrayMsg ? (message.find(m => m.type === 'text')?.text || '') : String(message || '');
    const hasFileText = msgString.includes('[Isi File Terlampir:');

    if (hasImage || hasFileText) {
      if (!isVisionModel(modelId)) {
        modelId = fallbackVisionModelId;
        isAutoSwitched = true;
      }
    }
    
    console.log(`[ai] chat with ${modelId} (${providerOfModel(modelId)})`);

    const sent = await withFallback(modelId, (id) => clientForModel(id).chat.completions.create({
      model: id,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: Array.isArray(message) ? message : String(message || '') }
      ],
      ...generationConfig
    }));
    const response = sent.result;
    modelId = sent.model;

    const content = response?.choices?.[0]?.message?.content;
    const rawText = Array.isArray(content)
      ? content.map((part) => part?.text || '').join('\n').trim()
      : String(content || '').trim();
    
    // Periksa jika ada teks
    if (!rawText) {
      throw new Error('Tidak ada teks dalam respons dari OpenRouter API');
    }
    
    // Ambil teks mentah lalu format untuk WhatsApp
    let finalMessageWA = formatForWhatsApp(rawText);
    
    if (isAutoSwitched) {
      const visionName = getModelById(modelId)?.name || modelId;
      finalMessageWA = `🤖 *(Dialihkan otomatis ke ${visionName} karena pesan berisi gambar/file)*\n\n${finalMessageWA}`;
    }
    
    const usage = extractUsageMetadata(response);
    const rpm = trackRequestAndGetRpmStatus();
    const modelMeta = getModelById(modelId);

    const aiLogUserId = typeof logUserId === 'string' ? logUserId : userId;

    const loggedMessage = Array.isArray(message) 
      ? message.find(m => m.type === 'text')?.text || '[Multimodal Message]' 
      : String(message || '');

    await logAIUsage(
      aiLogUserId,
      platform,
      modelId,
      loggedMessage,
      usage.promptTokenCount,
      usage.candidatesTokenCount
    );
    
    return {
      text: finalMessageWA,
      model: modelId,
      modelName: modelMeta?.name || modelId,
      usage,
      rpm
    };

  } catch (error) {
    const statusCode = error?.status || error?.response?.status;
    const errorMessage = String(error?.message || 'Unknown error');
    const lowerErrorMessage = errorMessage.toLowerCase();

    const providerName = aiClients.providerLabel(providerOfModel(modelId));
    console.error(`[ai] ${providerName} error:`, statusCode || '-', errorMessage);
    if (error?.code === 'AI_PROVIDER_NO_KEY') throw error;
    
    if (statusCode === 400 && lowerErrorMessage.includes('image')) {
      throw new Error('400 Bad Request: ⛔ Model AI yang kamu gunakan belum mendukung pembacaan gambar atau gambar terlalu besar. Silakan ganti model AI (misal ke Gemini Gemma 4).');
    } else if (statusCode === 400) {
      throw new Error(`400 Bad Request: ${errorMessage}`);
    } else if (statusCode === 429 || lowerErrorMessage.includes('rate limit')) {
      throw new Error(`429 Rate Limit dari ${providerName}. Batas request tercapai, coba lagi sebentar.`);
    } else if (statusCode === 401 || lowerErrorMessage.includes('unauthorized')) {
      throw new Error(`401 Unauthorized dari ${providerName}. Periksa API key-nya (fuenzer-bot onboard --section ai).`);
    } else if (statusCode === 403 || lowerErrorMessage.includes('forbidden')) {
      throw new Error(`403 Forbidden dari ${providerName}. API key valid tetapi akses model ditolak.`);
    } else if (statusCode === 404 || lowerErrorMessage.includes('model not found')) {
      throw new Error(`Model ${modelId || modelName} tidak ditemukan di ${providerName}.`);
    } else if (statusCode >= 500 && statusCode <= 599) {
      throw new Error(`Server ${providerName} sedang gangguan (${statusCode}). Coba lagi nanti.`);
    } else if (lowerErrorMessage.includes('api key')) {
      throw new Error(`API key ${providerName} tidak valid atau belum diatur.`);
    } else {
      throw error;
    }
  }
}

async function askAi(message, userId, platform, logUserId) {
  return askGemini(message, userId, platform, logUserId);
}

async function askAiDetailed(message, userId, platform, logUserId) {
  return askGeminiDetailed(message, userId, platform, logUserId);
}

/**
 * Fungsi untuk menerjemahkan teks menggunakan OpenRouter
 * @param {string} lang - Kode atau nama bahasa tujuan
 * @param {string} text - Teks yang akan diterjemahkan
 * @returns {Promise<string>} - Hasil terjemahan
 */
async function translateText(lang, text) {
  const translateInstruction = `You are a professional native translator. Translate the given text into ${lang} language. ONLY output the translated text. Do not add any explanations, notes, or quotes.`;

  const { result: response } = await withFallback(getDefaultModelId(), (id) => clientForModel(id).chat.completions.create({
    model: id,
    messages: [
      { role: 'system', content: translateInstruction },
      { role: 'user', content: text }
    ],
    temperature: 0.3, // Lebih rendah agar hasil terjemahan presisi
    max_tokens: 1024,
  }));

  const content = response?.choices?.[0]?.message?.content;
  return Array.isArray(content)
      ? content.map((part) => part?.text || '').join('\n').trim()
      : String(content || '').trim();
}

/**
 * Executes a chat completion with optional structured tool schemas.
 *
 * @param {Object} options
 * @param {string} options.model - OpenRouter model ID
 * @param {Array<Object>} options.messages - Chat message array
 * @param {Array<Object>} [options.tools] - OpenAI-compatible tool definitions
 * @param {number} [options.temperature] - Generation temperature
 * @param {number} [options.max_tokens] - Max output tokens
 * @returns {Promise<{ message: Object, finish_reason: string, usage: Object, rpm: Object, raw: Object }>}
 */
async function createChatCompletionWithTools({
  model,
  messages,
  tools = undefined,
  temperature = 0.7,
  max_tokens = 1024
}) {
  const payload = {
    model: model || getDefaultModelId(),
    messages,
    temperature,
    max_tokens
  };

  if (Array.isArray(tools) && tools.length > 0) {
    payload.tools = tools;
    payload.tool_choice = 'auto';
  }

  const response = await clientForModel(payload.model).chat.completions.create(payload);

  const usage = extractUsageMetadata(response);
  const rpm = trackRequestAndGetRpmStatus();
  const choice = response?.choices?.[0];

  return {
    message: choice?.message,
    finish_reason: choice?.finish_reason,
    usage,
    rpm,
    raw: response
  };
}

module.exports = {
  askGemini,
  askGeminiDetailed,
  askAi,
  askAiDetailed,
  translateText,
  createChatCompletionWithTools,
  isRetryableProviderError,
  withFallback,
  modelName
};

