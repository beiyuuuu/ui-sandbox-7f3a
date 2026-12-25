/**
 * 赛博小手机 (Cyber Phone) · 生图桥接、画师串库、协议解析与相册状态管理
 *
 * 支持双主流插件通道：
 *   1. 主力通道 `baibai`：柏宝绘 (`globalThis.STBaiBaiImage`, apiVersion === 1)
 *      - 自动探测后端状态、角色固定外貌库 (`getCharacters()`) 与本机画师串库 (`extensionSettings.baibai_image.nai`)
 *      - 防双倍叠词、ComfyUI/单串后端自动降级合串、强制 `save: false` 统一由小手机瘦身落盘
 *   2. 备选通道 `chatu8`：智绘姬 (`st-chatu8`) 事件总线
 *      - 串行队列锁 + 唯一请求 ID + 超时/取消保护
 *
 * 落盘与删盘 100% 兼容 SillyTavern 与 TauriTavern 的 `/api/images/upload` 与 `/api/images/delete`。
 */

import { stripBbiImageBlocks } from './memory-bridge.js';

export const VALID_IMAGE_CHANNELS = new Set(['baibai', 'chatu8']);
export const VALID_COMPRESSION_MODES = new Set(['webp_light', 'original_png']);
export const VALID_AVATAR_STYLE_MODES = new Set(['realistic_vibe', 'portrait_face']);
export const VALID_IMAGE_SIZES = new Set(['square', 'portrait', 'landscape']);
export const MAX_CUSTOM_ARTIST_PRESETS = 50;
export const MAX_PHOTOS_PER_CHAT = 300;
export const CHATU8_DEFAULT_TIMEOUT_MS = 120000;

const SAFE_LOCAL_USER_IMAGE_RE = /^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/;
const SAFE_HTTP_IMAGE_RE = /^https?:\/\/[^\s"'<>\\()]+$/i;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;

let chatu8QueueTail = Promise.resolve();

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function clampString(value, maxLen = 200, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function redactSecretStrings(text) {
  return String(text || '')
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_\-]{10,}\b/g, 'sk-[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z\-_]{20,}\b/g, 'AIza[REDACTED]')
    .replace(/\b(api[_-]?key|secret[_-]?key|access[_-]?token|password)\s*[:=]\s*["']?[A-Za-z0-9._\-+/=]{8,}["']?/gi, '$1=[REDACTED]');
}

function normalizePromptCompare(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/^,\s*|,\s*$/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Strict image URL allow-list validator.
 * Allows ONLY:
 *   - `/user/images/...` or `user/images/...` (no `..` traversal or injection chars)
 *   - `https://...` or `http://...` (no quotes/parens/backslashes/credentials)
 *   - `data:image/(png|jpeg|jpg|webp|gif);base64,...`
 * Explicitly rejects `javascript:`, `data:image/svg`, quotes, parentheses, angle brackets.
 */
export function sanitizeGeneratedImageUrl(url, { maxDataLen = 4000000 } = {}) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/[\x00-\x1f"'<>()\\]/.test(trimmed)) {
    // Base64 data URLs never contain these chars either; reject immediately
    return '';
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:image/svg')) {
    return '';
  }

  if (SAFE_LOCAL_USER_IMAGE_RE.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.length > 1024) return '';
    return trimmed;
  }

  if (SAFE_HTTP_IMAGE_RE.test(trimmed)) {
    if (trimmed.length > 2048) return '';
    try {
      const parsed = new URL(trimmed);
      if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || parsed.username || parsed.password) {
        return '';
      }
      return trimmed;
    } catch {
      return '';
    }
  }

  const dataMatch = trimmed.match(SAFE_DATA_IMAGE_RE);
  if (dataMatch) {
    const cleanB64 = dataMatch[2].replace(/\s+/g, '');
    const normalized = `data:image/${dataMatch[1].toLowerCase()};base64,${cleanB64}`;
    return normalized.length <= maxDataLen ? normalized : '';
  }

  return '';
}

export function normalizeDiskImagePath(rawPath) {
  if (typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.includes('..') || trimmed.length > 1024) return '';
  if (!/^user\/images\/[A-Za-z0-9_.\-\/%+@]+$/.test(trimmed)) return '';
  return trimmed;
}

export function toDisplayImageUrl(rawPath) {
  const clean = sanitizeGeneratedImageUrl(rawPath);
  if (!clean) return '';
  if (clean.startsWith('user/images/')) return `/${clean}`;
  return clean;
}

/* -------------------------------------------------------------------------- *
 * 1. Camera Config & Artist Preset Library (BaiBai Read-Only + Chatu8 Import)
 * -------------------------------------------------------------------------- */

export function sanitizeArtistPresetItem(raw, fallbackIdx = 0, defaultSource = 'custom') {
  if (!isPlainObject(raw)) return null;
  const name = clampString(redactSecretStrings(raw.name || raw.title || raw.label || ''), 80, '');
  const prompt = clampString(
    redactSecretStrings(raw.prompt ?? raw.positive ?? raw.artist ?? raw.prefix ?? raw.tags ?? ''),
    2000,
    ''
  );
  const quality = clampString(redactSecretStrings(raw.quality ?? raw.qualityTags ?? ''), 1000, '');
  const negative = clampString(redactSecretStrings(raw.negative ?? raw.uc ?? raw.negativePrompt ?? ''), 2000, '');
  if (!name && !prompt) return null;
  const rawId = clampString(String(raw.id || ''), 80, '');
  const id = rawId || `artist_${Date.now().toString(36)}_${fallbackIdx}_${Math.random().toString(36).slice(2, 6)}`;
  const source = raw.source === 'baibai' || raw.source === 'chatu8' ? raw.source : defaultSource;
  const previewPath = sanitizeGeneratedImageUrl(raw.previewPath || '');
  return {
    id,
    name: name || `画师串 ${fallbackIdx + 1}`,
    prompt,
    quality,
    negative,
    source,
    previewPath,
  };
}

export function createDefaultCameraConfig() {
  return {
    channel: 'baibai',
    compressionMode: 'webp_light',
    avatarStyleMode: 'realistic_vibe',
    avatarArtistId: 'follow_plugin',
    socialArtistId: 'follow_plugin',
    customArtistPresets: [],
  };
}

export function sanitizeCameraConfig(raw) {
  const defaults = createDefaultCameraConfig();
  if (!isPlainObject(raw)) return defaults;
  const rawList = Array.isArray(raw.customArtistPresets) ? raw.customArtistPresets : [];
  const customArtistPresets = [];
  const seenIds = new Set();
  for (let i = 0; i < rawList.length && customArtistPresets.length < MAX_CUSTOM_ARTIST_PRESETS; i += 1) {
    const item = sanitizeArtistPresetItem(rawList[i], i, 'custom');
    if (!item || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    customArtistPresets.push(item);
  }
  return {
    channel: VALID_IMAGE_CHANNELS.has(raw.channel) ? raw.channel : defaults.channel,
    compressionMode: VALID_COMPRESSION_MODES.has(raw.compressionMode) ? raw.compressionMode : defaults.compressionMode,
    avatarStyleMode: VALID_AVATAR_STYLE_MODES.has(raw.avatarStyleMode) ? raw.avatarStyleMode : defaults.avatarStyleMode,
    avatarArtistId: clampString(raw.avatarArtistId, 100, 'follow_plugin') || 'follow_plugin',
    socialArtistId: clampString(raw.socialArtistId, 100, 'follow_plugin') || 'follow_plugin',
    customArtistPresets,
  };
}

/**
 * Reads local BaiBai-Image artist presets & active plan strictly read-only
 * from `context.extensionSettings.baibai_image.nai`.
 */
export function readBaiBaiArtistLibrary(context = null) {
  const nai = isPlainObject(context?.extensionSettings?.baibai_image?.nai)
    ? context.extensionSettings.baibai_image.nai
    : null;
  if (!nai) {
    return {
      available: false,
      artistPresets: [],
      plans: [],
      activePlanId: '',
      activePlanName: '',
      activeArtistId: '',
      activeArtistName: '',
      activeArtistPrompt: '',
    };
  }

  const rawArtists = Array.isArray(nai.artistPresets) ? nai.artistPresets : [];
  const artistPresets = [];
  const seenIds = new Set();
  for (let i = 0; i < rawArtists.length; i += 1) {
    const item = sanitizeArtistPresetItem(rawArtists[i], i, 'baibai');
    if (!item || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    artistPresets.push(item);
  }

  const rawPlans = Array.isArray(nai.plans) ? nai.plans : [];
  const plans = rawPlans
    .filter((p) => isPlainObject(p))
    .map((p, idx) => ({
      id: clampString(String(p.id || `plan_${idx}`), 80, `plan_${idx}`),
      name: clampString(String(p.name || `方案 ${idx + 1}`), 80, `方案 ${idx + 1}`),
      artistId: clampString(String(p.artistId || ''), 80, ''),
      model: clampString(String(p.model || ''), 80, ''),
    }));

  const activePlanId = clampString(String(nai.activePlanId || ''), 80, '');
  const activePlan = plans.find((p) => p.id === activePlanId) || null;
  const activeArtistId = activePlan?.artistId || '';
  const activeArtist = activeArtistId
    ? (artistPresets.find((a) => a.id === activeArtistId) || null)
    : null;

  return {
    available: artistPresets.length > 0 || plans.length > 0,
    artistPresets,
    plans,
    activePlanId,
    activePlanName: activePlan?.name || '',
    activeArtistId,
    activeArtistName: activeArtist?.name || '',
    activeArtistPrompt: activeArtist?.prompt || '',
  };
}

/**
 * Parses a Chatu8 (智绘姬) or generic artist style preset `.json` file into safe Cyber Phone artist presets.
 */
export function parseChatu8StylePresetJson(jsonText, fileName = '') {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, presets: [], error: '画师串 JSON 文件为空' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      presets: [],
      error: `画师串 JSON 解析失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }

  const cleanFileName = clampString(String(fileName || '').replace(/\.json$/i, ''), 60, '导入画师串');
  let rawItems = [];
  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (isPlainObject(parsed)) {
    const arrayField = parsed.artistPresets || parsed.presets || parsed.styles || parsed.items || parsed.data;
    if (Array.isArray(arrayField)) {
      rawItems = arrayField;
    } else if (isPlainObject(arrayField)) {
      rawItems = Object.entries(arrayField).map(([k, v]) => (
        isPlainObject(v)
          ? { id: v.id || k, name: v.name || v.title || k, ...v }
          : (typeof v === 'string' ? { id: k, name: k, prompt: v } : null)
      )).filter(Boolean);
    } else {
      // Single style object
      rawItems = [{ name: parsed.name || parsed.title || cleanFileName, ...parsed }];
    }
  } else {
    return { ok: false, presets: [], error: '不支持的 JSON 格式（根节点需为对象或数组）' };
  }

  const presets = [];
  for (let i = 0; i < rawItems.length && presets.length < MAX_CUSTOM_ARTIST_PRESETS; i += 1) {
    const raw = rawItems[i];
    if (!isPlainObject(raw)) continue;
    const mapped = {
      id: raw.id ? `chatu8_${String(raw.id).replace(/[^A-Za-z0-9_-]/g, '_')}` : `chatu8_${Date.now().toString(36)}_${i}`,
      name: raw.name || raw.title || raw.styleName || `${cleanFileName}${rawItems.length > 1 ? ` #${i + 1}` : ''}`,
      prompt: raw.prompt ?? raw.positive ?? raw.positivePrompt ?? raw.artist ?? raw.artistPrompt ?? raw.prefix ?? raw.tags ?? '',
      quality: raw.quality ?? raw.qualityTags ?? raw.suffix ?? '',
      negative: raw.negative ?? raw.negativePrompt ?? raw.uc ?? raw.undesired ?? '',
      source: 'chatu8',
    };
    const clean = sanitizeArtistPresetItem(mapped, i, 'chatu8');
    if (clean && (clean.prompt || clean.quality || clean.negative)) {
      presets.push(clean);
    }
  }

  if (presets.length === 0) {
    return { ok: false, presets: [], error: '未在 JSON 中找到有效的画师串 / 风格提示词字段' };
  }

  return { ok: true, presets, error: null };
}

function checkChatu8ListenerReady(context) {
  const es = context?.eventSource;
  if (!es) return false;
  try {
    if (typeof es.listeners === 'function') {
      const list = es.listeners('generate-image-request');
      if (Array.isArray(list) && list.length > 0) return true;
    }
    if (typeof es.listenerCount === 'function') {
      if (es.listenerCount('generate-image-request') > 0) return true;
    }
    if (isPlainObject(es._events) && es._events['generate-image-request']) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Probes live image generation plugin availability (BaiBai-Image + Chatu8) and local BaiBai artist/character libraries.
 */
export function probeImageBackendStatus({ globalObj = globalThis, context = null } = {}) {
  const baibaiApi = globalObj?.STBaiBaiImage || null;
  let baibaiStatus = {
    available: false,
    apiVersion: 0,
    pluginVersion: '',
    backend: '',
    configured: false,
    model: '',
    supportsCharacters: false,
    reason: '未检测到柏宝绘 (ST-BaiBai-Image) 插件',
  };
  let baibaiCharacters = [];

  if (baibaiApi && typeof baibaiApi.getBackendStatus === 'function') {
    try {
      const st = baibaiApi.getBackendStatus() || {};
      const ver = Number(st.apiVersion ?? baibaiApi.apiVersion ?? 0);
      baibaiStatus = {
        available: ver === 1 || typeof baibaiApi.generate === 'function',
        apiVersion: ver || 1,
        pluginVersion: clampString(String(st.pluginVersion || ''), 40, ''),
        backend: clampString(String(st.backend || ''), 40, ''),
        configured: Boolean(st.configured),
        model: clampString(String(st.model || ''), 120, ''),
        supportsCharacters: Boolean(st.supportsCharacters),
        reason: clampString(String(st.reason || ''), 200, ''),
      };
    } catch (err) {
      baibaiStatus.reason = `读取柏宝绘状态失败：${err instanceof Error ? err.message : String(err)}`;
    }
  }

  if (baibaiApi && typeof baibaiApi.getCharacters === 'function') {
    try {
      const charRes = baibaiApi.getCharacters();
      const rawChars = Array.isArray(charRes?.characters) ? charRes.characters : [];
      baibaiCharacters = rawChars
        .filter((c) => isPlainObject(c) && clampString(c.name, 80, ''))
        .map((c) => ({
          name: clampString(c.name, 80, ''),
          tag: clampString(c.tag, 1500, ''),
          nl: clampString(c.nl, 1500, ''),
          source: clampString(c.source, 40, ''),
          scope: clampString(c.scope, 40, ''),
          desc: clampString(c.desc, 400, ''),
          fields: isPlainObject(c.fields) ? { ...c.fields } : {},
        }));
    } catch {
      baibaiCharacters = [];
    }
  }

  const baibaiArtists = readBaiBaiArtistLibrary(context);

  const hasChatu8Settings = Boolean(
    context?.extensionSettings?.['st-chatu8'] || context?.extensionSettings?.chatu8
  );
  const hasChatu8Listener = checkChatu8ListenerReady(context);
  const chatu8Status = {
    available: hasChatu8Settings || hasChatu8Listener,
    configured: hasChatu8Listener,
    hasSettings: hasChatu8Settings,
    hasListener: hasChatu8Listener,
    reason: hasChatu8Listener
      ? '已检测到智绘姬事件总线监听器'
      : (hasChatu8Settings ? '检测到智绘姬配置，但尚未注册生图事件监听' : '未检测到智绘姬 (st-chatu8)'),
  };

  return {
    baibai: baibaiStatus,
    baibaiCharacters,
    baibaiCharacterCount: baibaiCharacters.length,
    baibaiArtists,
    chatu8: chatu8Status,
  };
}

/**
 * Resolves artist string prefix / quality / negative with strict anti-doubling guard.
 */
export function composeArtistPromptFields({
  prompt = '',
  negative = '',
  selectedArtistId = 'follow_plugin',
  cameraConfig = null,
  baibaiArtistLib = null,
  channel = 'baibai',
} = {}) {
  const basePrompt = String(prompt || '').trim();
  const baseNegative = String(negative || '').trim();
  const selId = String(selectedArtistId || 'follow_plugin').trim();

  if (!selId || selId === 'follow_plugin') {
    const pluginArtistName = channel === 'baibai' && baibaiArtistLib?.activeArtistName
      ? `跟随插件（${baibaiArtistLib.activeArtistName}）`
      : '跟随插件当前方案';
    return {
      prompt: basePrompt,
      negative: baseNegative,
      artistName: pluginArtistName,
      artistId: 'follow_plugin',
      applied: false,
      skippedDuplicate: false,
    };
  }

  const baibaiList = Array.isArray(baibaiArtistLib?.artistPresets) ? baibaiArtistLib.artistPresets : [];
  const customList = Array.isArray(cameraConfig?.customArtistPresets) ? cameraConfig.customArtistPresets : [];

  let chosen = null;
  if (selId.startsWith('baibai:')) {
    const rawId = selId.slice('baibai:'.length);
    chosen = baibaiList.find((a) => a.id === rawId) || null;
  } else if (selId.startsWith('custom:')) {
    const rawId = selId.slice('custom:'.length);
    chosen = customList.find((a) => a.id === rawId) || null;
  } else {
    chosen = baibaiList.find((a) => a.id === selId)
      || customList.find((a) => a.id === selId)
      || null;
  }

  if (!chosen) {
    return {
      prompt: basePrompt,
      negative: baseNegative,
      artistName: '跟随插件当前方案',
      artistId: 'follow_plugin',
      applied: false,
      skippedDuplicate: false,
    };
  }

  const chosenPromptNorm = normalizePromptCompare(chosen.prompt);
  const activePluginPromptNorm = normalizePromptCompare(baibaiArtistLib?.activeArtistPrompt);

  // Anti-doubling: if using BaiBai and the chosen artist's prompt matches BaiBai's active plan artist prompt,
  // skip prepending chosen.prompt so BaiBai does not double-stack the same artist tags.
  const isDuplicateOfActivePlugin = Boolean(
    channel === 'baibai'
    && chosenPromptNorm
    && activePluginPromptNorm
    && chosenPromptNorm === activePluginPromptNorm
  );

  const promptParts = [];
  if (chosen.prompt && !isDuplicateOfActivePlugin) {
    promptParts.push(chosen.prompt.replace(/,\s*$/, '').trim());
  }
  if (basePrompt) {
    promptParts.push(basePrompt.replace(/^,\s*|,\s*$/g, '').trim());
  }
  if (chosen.quality && !isDuplicateOfActivePlugin) {
    const qClean = chosen.quality.replace(/^,\s*|,\s*$/g, '').trim();
    if (qClean && !normalizePromptCompare(basePrompt).includes(normalizePromptCompare(qClean))) {
      promptParts.push(qClean);
    }
  }

  const negParts = [];
  if (chosen.negative && !isDuplicateOfActivePlugin) {
    negParts.push(chosen.negative.replace(/^,\s*|,\s*$/g, '').trim());
  }
  if (baseNegative) {
    const bn = baseNegative.replace(/^,\s*|,\s*$/g, '').trim();
    if (bn && !negParts.some((n) => normalizePromptCompare(n) === normalizePromptCompare(bn))) {
      negParts.push(bn);
    }
  }

  return {
    prompt: promptParts.filter(Boolean).join(', '),
    negative: negParts.filter(Boolean).join(', '),
    artistName: chosen.name,
    artistId: selId,
    applied: !isDuplicateOfActivePlugin,
    skippedDuplicate: isDuplicateOfActivePlugin,
  };
}

function mergeCharactersIntoSinglePrompt(prompt, nl, characters) {
  const charList = Array.isArray(characters) ? characters : [];
  if (charList.length === 0) {
    return { prompt: String(prompt || '').trim(), nl: String(nl || '').trim() };
  }
  const promptLower = normalizePromptCompare(prompt);
  const extraTags = [];
  const extraNls = [];
  for (const ch of charList) {
    if (!isPlainObject(ch)) continue;
    const tag = clampString(ch.tag, 1200, '');
    const cnl = clampString(ch.nl, 1200, '');
    if (tag && !promptLower.includes(normalizePromptCompare(tag))) {
      extraTags.push(tag.replace(/^,\s*|,\s*$/g, ''));
    }
    if (cnl && !String(nl || '').toLowerCase().includes(cnl.toLowerCase())) {
      extraNls.push(cnl);
    }
  }
  const mergedPrompt = [String(prompt || '').trim(), ...extraTags].filter(Boolean).join(', ');
  const mergedNl = [String(nl || '').trim(), ...extraNls].filter(Boolean).join(' ');
  return { prompt: mergedPrompt, nl: mergedNl };
}

function normalizeReturnedDataUrl(rawImageData, formatHint = 'png') {
  const s = String(rawImageData || '').trim();
  if (!s) return '';
  if (s.startsWith('data:image/')) {
    return sanitizeGeneratedImageUrl(s, { maxDataLen: 20000000 });
  }
  if (/^https?:\/\/|^\/?user\/images\//i.test(s)) {
    return sanitizeGeneratedImageUrl(s);
  }
  const cleanB64 = s.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(cleanB64)) return '';
  const fmt = /^(png|jpeg|jpg|webp|gif)$/i.test(formatHint) ? formatHint.toLowerCase() : 'png';
  const mimeFmt = fmt === 'jpg' ? 'jpeg' : fmt;
  return `data:image/${mimeFmt};base64,${cleanB64}`;
}

function runChatu8Serialized(taskFn) {
  const next = chatu8QueueTail.then(taskFn, taskFn);
  chatu8QueueTail = next.catch(() => {});
  return next;
}

/**
 * Invokes the selected image generation channel (BaiBai-Image or Chatu8).
 * Always passes `save: false` to BaiBai so Cyber Phone controls compression and disk path for clean Photos deletion.
 */
export async function generateImageViaBridge({
  channel = 'baibai',
  prompt = '',
  nl = '',
  negative = '',
  characters = [],
  size = 'square',
  seed = undefined,
  cameraConfig = null,
  selectedArtistId = 'follow_plugin',
  globalObj = globalThis,
  context = null,
  signal = undefined,
  onProgress = undefined,
  timeoutMs = CHATU8_DEFAULT_TIMEOUT_MS,
} = {}) {
  const effectiveChannel = VALID_IMAGE_CHANNELS.has(channel) ? channel : 'baibai';
  const safeSize = VALID_IMAGE_SIZES.has(size) ? size : 'square';
  const cleanChars = (Array.isArray(characters) ? characters : [])
    .filter((c) => isPlainObject(c) && (clampString(c.name, 80, '') || clampString(c.tag, 1200, '')))
    .slice(0, 3)
    .map((c) => ({
      name: clampString(c.name, 80, ''),
      tag: clampString(c.tag, 1200, ''),
      nl: clampString(c.nl, 1200, ''),
    }));

  const baibaiArtistLib = readBaiBaiArtistLibrary(context);
  const composed = composeArtistPromptFields({
    prompt,
    negative,
    selectedArtistId,
    cameraConfig,
    baibaiArtistLib,
    channel: effectiveChannel,
  });

  if (effectiveChannel === 'baibai') {
    const api = globalObj?.STBaiBaiImage;
    if (!api || typeof api.generate !== 'function') {
      throw new Error('未检测到柏宝绘 (ST-BaiBai-Image) 生图接口，请先安装并启用柏宝绘，或在相机设置中切换通道。');
    }
    const status = typeof api.getBackendStatus === 'function' ? (api.getBackendStatus() || {}) : {};
    const supportsCharacters = Boolean(status.supportsCharacters);

    let finalPrompt = composed.prompt;
    let finalNl = String(nl || '').trim();
    let finalCharacters = cleanChars;

    if (!supportsCharacters && cleanChars.length > 0) {
      const merged = mergeCharactersIntoSinglePrompt(finalPrompt, finalNl, cleanChars);
      finalPrompt = merged.prompt;
      finalNl = merged.nl;
      finalCharacters = [];
    }

    const reqPayload = {
      prompt: finalPrompt,
      nl: finalNl,
      negative: composed.negative,
      characters: finalCharacters,
      size: safeSize,
      save: false,
    };
    if (seed !== undefined && seed !== null && Number.isFinite(Number(seed))) {
      reqPayload.seed = Number(seed);
    }

    const result = await api.generate(reqPayload, { signal, onProgress });
    const dataUrl = normalizeReturnedDataUrl(result?.dataUrl || result?.imageData || result?.path || '', result?.format || 'png');
    if (!dataUrl) {
      throw new Error('柏宝绘未返回有效的图像数据');
    }
    return {
      dataUrl,
      format: clampString(String(result?.format || 'png'), 16, 'png').toLowerCase(),
      seed: result?.seed ?? null,
      backend: clampString(String(result?.backend || status.backend || 'baibai'), 40, 'baibai'),
      charactersApplied: result?.charactersApplied ?? finalCharacters.length,
      finalPrompt,
      finalNl,
      finalNegative: composed.negative,
      artistName: composed.artistName,
      artistSkippedDuplicate: composed.skippedDuplicate,
    };
  }

  // Channel: chatu8 (st-chatu8 event bus)
  const es = context?.eventSource;
  if (!es || typeof es.on !== 'function' || typeof es.emit !== 'function') {
    throw new Error('当前环境缺少酒馆 eventSource，无法通过智绘姬通道生图。');
  }

  const merged = mergeCharactersIntoSinglePrompt(composed.prompt, nl, cleanChars);
  const finalSinglePrompt = merged.prompt || merged.nl;
  if (!finalSinglePrompt) {
    throw new Error('生图提示词为空，无法提交给智绘姬。');
  }

  return runChatu8Serialized(() => new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('生图请求已取消'));
      return;
    }

    const reqId = `cp_c8_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    let settled = false;
    let timer = null;

    const cleanup = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      try {
        if (typeof es.removeListener === 'function') es.removeListener('generate-image-response', onResponse);
        else if (typeof es.off === 'function') es.off('generate-image-response', onResponse);
      } catch {
        // Ignore listener removal errors.
      }
      if (signal && typeof signal.removeEventListener === 'function') {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('生图请求已取消'));
    };

    const onResponse = (res) => {
      if (settled || !isPlainObject(res) || String(res.id || '') !== reqId) return;
      settled = true;
      cleanup();
      if (res.error) {
        reject(new Error(String(res.error)));
        return;
      }
      const dataUrl = normalizeReturnedDataUrl(res.imageData || res.dataUrl || res.url || '', res.format || 'png');
      if (!dataUrl) {
        reject(new Error('智绘姬未返回有效的图像数据'));
        return;
      }
      resolve({
        dataUrl,
        format: clampString(String(res.format || 'png'), 16, 'png').toLowerCase(),
        seed: res.seed ?? null,
        backend: 'chatu8',
        charactersApplied: cleanChars.length,
        finalPrompt: finalSinglePrompt,
        finalNl: merged.nl,
        finalNegative: composed.negative,
        artistName: composed.artistName,
        artistSkippedDuplicate: composed.skippedDuplicate,
      });
    };

    timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`智绘姬生图超时（${Math.round(timeoutMs / 1000)} 秒），请确认 st-chatu8 已开启并正常工作。`));
    }, Math.max(1000, Number(timeoutMs) || CHATU8_DEFAULT_TIMEOUT_MS));

    if (signal && typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    if (typeof onProgress === 'function') {
      try { onProgress({ stage: 'chatu8_dispatch', message: '正在通过智绘姬生成图像…' }); } catch { /* ignore */ }
    }

    es.on('generate-image-response', onResponse);
    try {
      es.emit('generate-image-request', { id: reqId, prompt: finalSinglePrompt });
    } catch (err) {
      if (!settled) {
        settled = true;
        cleanup();
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    }
  }));
}

/* -------------------------------------------------------------------------- *
 * 2. Client-Side Compression & Physical Disk Upload / Delete (ST + TauriTavern)
 * -------------------------------------------------------------------------- */

function parseDataUrlParts(dataUrl) {
  const m = String(dataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
  if (!m) return null;
  const rawFmt = m[1].toLowerCase();
  const format = rawFmt === 'jpeg' ? 'jpg' : rawFmt;
  const base64 = m[2];
  const byteSize = Math.floor((base64.length * 3) / 4);
  return { format, mime: `image/${rawFmt}`, base64, byteSize, dataUrl: `data:image/${rawFmt};base64,${base64}` };
}

/**
 * Compresses generated image according to `compressionMode`:
 *   - `original_png`: keeps original lossless bytes untouched
 *   - `webp_light`: resizes max edge to 512 (avatar) or 1280 (media), encodes WebP 0.86 (fallback JPEG 0.88)
 */
export async function compressGeneratedImageDataUrl(
  dataUrl,
  {
    compressionMode = 'webp_light',
    isAvatar = false,
    documentImpl = globalThis.document,
    ImageCtor = globalThis.Image,
  } = {}
) {
  const parsed = parseDataUrlParts(dataUrl);
  if (!parsed) {
    return {
      dataUrl: sanitizeGeneratedImageUrl(dataUrl),
      base64: '',
      format: 'png',
      byteSize: 0,
    };
  }

  if (compressionMode === 'original_png' || !documentImpl || typeof documentImpl.createElement !== 'function' || typeof ImageCtor !== 'function') {
    return parsed;
  }

  const maxEdge = isAvatar ? 512 : 1280;

  return new Promise((resolve) => {
    const img = new ImageCtor();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || maxEdge;
        const h = img.naturalHeight || img.height || maxEdge;
        const scale = Math.min(1, maxEdge / Math.max(w, h, 1));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = documentImpl.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext?.('2d');
        if (!ctx) {
          resolve(parsed);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        let encoded = '';
        try {
          const webp = canvas.toDataURL('image/webp', 0.86);
          if (typeof webp === 'string' && webp.startsWith('data:image/webp;base64,')) {
            encoded = webp;
          }
        } catch {
          // Fallback to JPEG below
        }
        if (!encoded) {
          try {
            encoded = canvas.toDataURL('image/jpeg', 0.88);
          } catch {
            encoded = '';
          }
        }
        const encodedParts = parseDataUrlParts(encoded);
        resolve(encodedParts || parsed);
      } catch {
        resolve(parsed);
      }
    };
    img.onerror = () => resolve(parsed);
    img.src = parsed.dataUrl;
  });
}

/**
 * Persists a generated image via SillyTavern / TauriTavern `POST /api/images/upload`.
 * Smoothly falls back to compressed DataURL in offline preview environments.
 */
export async function uploadCyberPhoneImage({
  context = null,
  base64 = '',
  format = 'webp',
  dataUrl = '',
  filenamePrefix = 'cp',
  fetchImpl = globalThis.fetch,
} = {}) {
  const safeFmt = /^(webp|png|jpg|jpeg|gif)$/i.test(format) ? format.toLowerCase().replace('jpeg', 'jpg') : 'png';
  const rawBase64 = String(base64 || '').replace(/^data:image\/[^;]+;base64,/i, '').replace(/\s+/g, '');
  const rand6 = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const filename = `${String(filenamePrefix || 'cp').replace(/[^A-Za-z0-9_-]/g, '')}_${Date.now()}_${rand6}`;
  const fallbackDataUrl = sanitizeGeneratedImageUrl(
    dataUrl || (rawBase64 ? `data:image/${safeFmt === 'jpg' ? 'jpeg' : safeFmt};base64,${rawBase64}` : ''),
    { maxDataLen: 4000000 }
  );

  if (typeof fetchImpl !== 'function' || typeof context?.getRequestHeaders !== 'function' || !rawBase64) {
    return {
      ok: Boolean(fallbackDataUrl),
      url: fallbackDataUrl,
      diskPath: '',
      format: safeFmt,
      offlineFallback: true,
    };
  }

  try {
    const baseHeaders = context.getRequestHeaders() || {};
    const resp = await fetchImpl('/api/images/upload', {
      method: 'POST',
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image: rawBase64,
        format: safeFmt,
        ch_name: 'st_cyber_phone',
        filename,
      }),
    });

    if (!resp || !resp.ok) {
      throw new Error(`HTTP ${resp?.status || 'ERR'}`);
    }
    const json = await resp.json();
    const rawPath = String(json?.path || '').trim();
    const displayUrl = toDisplayImageUrl(rawPath);
    const diskPath = normalizeDiskImagePath(rawPath);
    if (!displayUrl) {
      throw new Error('上传接口未返回合法的图片路径');
    }
    return {
      ok: true,
      url: displayUrl,
      diskPath,
      format: safeFmt,
      offlineFallback: false,
    };
  } catch {
    return {
      ok: Boolean(fallbackDataUrl),
      url: fallbackDataUrl,
      diskPath: '',
      format: safeFmt,
      offlineFallback: true,
    };
  }
}

/**
 * Physically deletes a Cyber Phone image file via SillyTavern / TauriTavern `POST /api/images/delete`.
 * Strips leading `/` for cross-platform `path.join(root, path)` safety; treats 404 as clean success.
 */
export async function deleteCyberPhoneImage({
  context = null,
  diskPath = '',
  fetchImpl = globalThis.fetch,
} = {}) {
  const cleanDiskPath = normalizeDiskImagePath(diskPath);
  if (!cleanDiskPath) {
    return { ok: true, deleted: false, skipped: true };
  }
  if (typeof fetchImpl !== 'function' || typeof context?.getRequestHeaders !== 'function') {
    return { ok: true, deleted: false, offline: true };
  }

  try {
    const baseHeaders = context.getRequestHeaders() || {};
    const resp = await fetchImpl('/api/images/delete', {
      method: 'POST',
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ path: cleanDiskPath }),
    });
    if (resp && (resp.ok || resp.status === 404)) {
      return { ok: true, deleted: true, notFound: resp.status === 404 };
    }
    return { ok: false, deleted: false, status: resp?.status || 0 };
  } catch (err) {
    return { ok: false, deleted: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/* -------------------------------------------------------------------------- *
 * 3. `<cp_image_gen>` / `<cp_avatar_gen>` Prompt Output Protocol Parser
 * -------------------------------------------------------------------------- */

function stripReasoningTags(raw) {
  return String(raw || '')
    .replace(/<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi, '')
    .trim();
}

/**
 * Parses LLM output from `media_tagger` (`<cp_image_gen>...</cp_image_gen>`) or
 * `avatar_studio` (`<cp_avatar_gen>...</cp_avatar_gen>`).
 * Tolerates `<think>/<analysis>` blocks, Markdown code fences, list bullet prefixes,
 * `base_prompt:` / `uc:` aliases, and 0~3 `char:` lines.
 */
export function parseImageGenPromptOutput(rawText, { defaultTagType = 'image', defaultSize = '' } = {}) {
  const stripped = stripReasoningTags(rawText);
  if (!stripped) {
    return {
      ok: false,
      tagType: defaultTagType,
      size: defaultSize || (defaultTagType === 'avatar' ? 'square' : 'portrait'),
      prompt: '',
      nl: '',
      negative: '',
      characters: [],
      rawBlock: '',
      error: '模型输出为空，未提取到生图提示词',
    };
  }

  let tagType = defaultTagType;
  let body = '';
  const closedMatch = stripped.match(/<(cp_image_gen|cp_avatar_gen)\b[^>]*>([\s\S]*?)<\/\1\s*>/i);
  if (closedMatch) {
    tagType = closedMatch[1].toLowerCase() === 'cp_avatar_gen' ? 'avatar' : 'image';
    body = closedMatch[2];
  } else {
    const openMatch = stripped.match(/<(cp_image_gen|cp_avatar_gen)\b[^>]*>([\s\S]*)$/i);
    if (openMatch) {
      tagType = openMatch[1].toLowerCase() === 'cp_avatar_gen' ? 'avatar' : 'image';
      body = openMatch[2];
    } else {
      body = stripped;
    }
  }

  // Strip Markdown code fences around or inside body
  body = body
    .replace(/```[a-zA-Z0-9_-]*\s*\n?/g, '')
    .replace(/```/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();

  let size = defaultSize || (tagType === 'avatar' ? 'square' : 'portrait');
  let prompt = '';
  let nl = '';
  let negative = '';
  const characters = [];

  const lines = body.split('\n');
  let activeKey = '';

  for (const rawLine of lines) {
    // Strip leading markdown bullets/numbering/quotes
    const line = rawLine.replace(/^\s*(?:[-*•·▪▸►>]|\d+[.)、])\s+/, '').trim();
    if (!line) continue;

    const kvMatch = line.match(/^(size|aspect|ratio|prompt|base_prompt|positive|tags|nl|natural_language|caption_en|description|negative|negative_prompt|uc|undesired|char|character)\s*[:：]\s*(.*)$/i);
    if (kvMatch) {
      const key = kvMatch[1].toLowerCase();
      const val = kvMatch[2].trim();
      if (key === 'size' || key === 'aspect' || key === 'ratio') {
        activeKey = '';
        const lv = val.toLowerCase();
        if (lv.includes('square') || lv.includes('1:1') || lv.includes('方')) size = 'square';
        else if (lv.includes('landscape') || lv.includes('16:9') || lv.includes('4:3') || lv.includes('横')) size = 'landscape';
        else if (lv.includes('portrait') || lv.includes('3:4') || lv.includes('9:16') || lv.includes('竖')) size = 'portrait';
      } else if (key === 'prompt' || key === 'base_prompt' || key === 'positive' || key === 'tags') {
        activeKey = 'prompt';
        prompt = prompt ? `${prompt}, ${val}` : val;
      } else if (key === 'nl' || key === 'natural_language' || key === 'caption_en' || key === 'description') {
        activeKey = 'nl';
        nl = nl ? `${nl} ${val}` : val;
      } else if (key === 'negative' || key === 'negative_prompt' || key === 'uc' || key === 'undesired') {
        activeKey = 'negative';
        negative = negative ? `${negative}, ${val}` : val;
      } else if (key === 'char' || key === 'character') {
        activeKey = '';
        if (val && characters.length < 3) {
          const cols = val.split(/[|｜]/).map((c) => c.trim());
          if (cols.length >= 2) {
            characters.push({
              name: clampString(cols[0], 80, ''),
              tag: clampString(cols[1], 1200, ''),
              nl: clampString(cols.slice(2).join(' | '), 1200, ''),
            });
          } else if (cols[0]) {
            characters.push({ name: '', tag: clampString(cols[0], 1200, ''), nl: '' });
          }
        }
      }
      continue;
    }

    // Continuation line for multi-line prompt / nl / negative
    if (activeKey === 'prompt') {
      prompt = prompt ? `${prompt}, ${line}` : line;
    } else if (activeKey === 'nl') {
      nl = nl ? `${nl} ${line}` : line;
    } else if (activeKey === 'negative') {
      negative = negative ? `${negative}, ${line}` : line;
    }
  }

  prompt = prompt.replace(/\s*,\s*,+/g, ', ').replace(/^,\s*|,\s*$/g, '').trim();
  nl = nl.replace(/\s+/g, ' ').trim();
  negative = negative.replace(/\s*,\s*,+/g, ', ').replace(/^,\s*|,\s*$/g, '').trim();

  if (!prompt && !nl && characters.length === 0) {
    return {
      ok: false,
      tagType,
      size,
      prompt: '',
      nl: '',
      negative: '',
      characters: [],
      rawBlock: body,
      error: '未能从模型回复中解析出有效的 prompt 或 nl 字段',
    };
  }

  return {
    ok: true,
    tagType,
    size,
    prompt: prompt || nl,
    nl,
    negative,
    characters,
    rawBlock: body,
    error: null,
  };
}

/* -------------------------------------------------------------------------- *
 * 4. Weibo `[图片：...]` / `[配图：...]` Media Segment Extractor
 * -------------------------------------------------------------------------- */

const WEIBO_MEDIA_TOKEN_RE = /\[(图片|配图|照片|Photo)\s*[:：]\s*([^\]\n]{1,360})\]/gi;

/**
 * Extracts `[图片：...]` / `[配图：...]` blocks from Weibo post content while preserving
 * regular Weibo yellow-face emojis like `[doge]`, `[允悲]`, `[笑cry]`.
 */
export function extractWeiboMediaSegments(content) {
  const raw = String(content || '');
  if (!raw) return { cleanText: '', captions: [] };
  const captions = [];
  const cleanText = raw.replace(WEIBO_MEDIA_TOKEN_RE, (_full, _kind, desc) => {
    const cap = String(desc || '').trim();
    if (cap && captions.length < 9) {
      captions.push(cap);
    }
    return '';
  }).replace(/\n{3,}/g, '\n\n').trim();
  return { cleanText, captions };
}

/* -------------------------------------------------------------------------- *
 * 5. Targeted Context Builders for `media_tagger` & `avatar_studio` Macros
 * -------------------------------------------------------------------------- */

const SCENE_KIND_LABELS = Object.freeze({
  weibo: '微博帖子配图',
  wechat: '微信朋友圈动态配图',
  x: 'X (Twitter) 推文配图',
  facebook: 'Facebook 帖子配图',
  forum: 'Reddit 论坛帖子配图',
  imessage: 'iMessage 私聊图片消息',
});

function findMatchingBaiBaiCharacter(nameCandidates, baibaiCharacters) {
  const list = Array.isArray(baibaiCharacters) ? baibaiCharacters : [];
  if (list.length === 0) return null;
  const cleaned = (Array.isArray(nameCandidates) ? nameCandidates : [nameCandidates])
    .map((n) => String(n || '').trim().toLowerCase())
    .filter(Boolean);
  if (cleaned.length === 0) return null;
  for (const cand of cleaned) {
    const exact = list.find((c) => String(c?.name || '').trim().toLowerCase() === cand);
    if (exact) return exact;
  }
  for (const cand of cleaned) {
    const partial = list.find((c) => {
      const cn = String(c?.name || '').trim().toLowerCase();
      return cn && (cn.includes(cand) || cand.includes(cn));
    });
    if (partial) return partial;
  }
  return null;
}

function getHostCharDescription(context) {
  if (!context) return '';
  const charId = context.characterId;
  const charObj = Array.isArray(context.characters) && charId !== undefined && charId !== null
    ? context.characters[charId]
    : null;
  return clampString(stripBbiImageBlocks(charObj?.description || charObj?.data?.description || ''), 1200, '');
}

function formatDirectoryContactLine(contact) {
  if (!isPlainObject(contact)) return '';
  const bits = [contact.name || ''];
  if (contact.relation) bits.push(`关系：${contact.relation}`);
  if (contact.org || contact.title) bits.push(`身份：${[contact.org, contact.title].filter(Boolean).join(' · ')}`);
  if (contact.note) bits.push(`备注：${contact.note}`);
  return bits.filter(Boolean).join(' ｜ ');
}

function collectCandidateAppearancesText({
  namesToCheck = [],
  scanText = '',
  charName = '',
  userName = '',
  userPersona = '',
  context = null,
  baibaiCharacters = [],
  baibaiMemoryText = '',
}) {
  const lines = [];
  const seen = new Set();
  const addLine = (key, text) => {
    const k = String(key || '').trim().toLowerCase();
    if (!k || seen.has(k) || !text) return;
    seen.add(k);
    lines.push(text);
  };

  const bbiList = Array.isArray(baibaiCharacters) ? baibaiCharacters : [];
  const hay = String(scanText || '').toLowerCase();

  // 1. Prioritize exact/mentioned characters in STBaiBaiImage.getCharacters()
  const priorityNames = new Set(
    namesToCheck.map((n) => String(n || '').trim().toLowerCase()).filter(Boolean)
  );
  for (const ch of bbiList) {
    const cn = String(ch?.name || '').trim();
    if (!cn) continue;
    const low = cn.toLowerCase();
    if (priorityNames.has(low) || (hay && hay.includes(low))) {
      const parts = [`- ${cn}（柏宝绘固定外貌库命中）`];
      if (ch.tag) parts.push(`  Tag: ${ch.tag}`);
      if (ch.nl) parts.push(`  NL: ${ch.nl}`);
      if (!ch.tag && !ch.nl && ch.desc) parts.push(`  描述: ${ch.desc}`);
      addLine(cn, parts.join('\n'));
    }
  }

  // 2. Fallback for main character {{char}} from character card description
  if (charName && !seen.has(charName.toLowerCase())) {
    const charLow = charName.toLowerCase();
    if (priorityNames.has(charLow) || (hay && hay.includes(charLow))) {
      const desc = getHostCharDescription(context);
      if (desc) {
        addLine(charName, `- ${charName}（角色卡设定摘要）：${desc.slice(0, 600)}`);
      }
    }
  }

  // 3. Fallback for player {{user}} from persona
  if (userName && !seen.has(userName.toLowerCase())) {
    const userLow = userName.toLowerCase();
    if (priorityNames.has(userLow) || (hay && hay.includes(userLow))) {
      const cleanPersona = clampString(userPersona, 600, '');
      if (cleanPersona) {
        addLine(userName, `- ${userName}（玩家人设摘要）：${cleanPersona}`);
      }
    }
  }

  // 4. Optional BaiBai memory supplement if still sparse
  if (lines.length === 0 && baibaiMemoryText) {
    lines.push(`（柏宝绘外貌库未命中指定人物，以下为柏宝书状态摘要供参考）\n${String(baibaiMemoryText).slice(0, 500)}`);
  }

  if (lines.length === 0) {
    return '（未命中固定外貌库，请按发帖人身份、文本线索与合理日常审美自然刻画人物外貌，切勿套用模板脸）';
  }
  return lines.join('\n');
}

export function buildBackendHintText(imageStatus, channel = 'baibai') {
  if (channel === 'chatu8') {
    return '当前生图通道：智绘姬 (st-chatu8，单串提示词引擎)。请将画面主体与所有出镜人物外貌自然整合进 prompt 字段，不要拆分 char: 行（即使写出也会自动合并进 prompt）。';
  }
  const bb = imageStatus?.baibai || {};
  const backendLabel = bb.backend || 'nai';
  const modelLabel = bb.model ? `（模型：${bb.model}）` : '';
  if (bb.supportsCharacters) {
    return `当前生图通道：柏宝绘 (${backendLabel}${modelLabel})，支持多角色独立分栏 (char:)。当画面有 1～3 位明确出镜人物时，可使用 char: 角色名 | 外貌与动作Tag | 英文自然语言 分栏描述，同时在 prompt 写出整体构图、光影、镜头视角与场景。建议同时输出 nl: 英文自然语言句。`;
  }
  return `当前生图通道：柏宝绘 (${backendLabel}${modelLabel})，当前后端不支持独立多角色分栏。请直接把出镜人物外貌、穿搭、动作与环境完整写进 prompt 与 nl 字段（char: 仅作参考，发送时会自动并入 prompt）。`;
}

/**
 * Builds the 7 macro fields for `media_tagger` (`{{cp_img_*}}`).
 */
export function buildMediaTaggerContext({
  appId = 'weibo',
  chatState = null,
  context = null,
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  target = {},
  imageStatus = null,
  channel = 'baibai',
  baibaiMemoryText = '',
  userDirection = '',
} = {}) {
  const apps = isPlainObject(chatState?.apps) ? chatState.apps : {};
  const dirContacts = Array.isArray(apps.contacts?.items) ? apps.contacts.items : [];
  const sceneKind = SCENE_KIND_LABELS[appId] || `${appId} 配图`;
  const caption = clampString(target.caption || '', 800, '一张手机拍摄的日常照片');
  const mediaIndex = Math.max(0, Number(target.mediaIndex) || 0);
  const totalMediaCount = Math.max(1, Number(target.totalMediaCount) || 1);

  const targetCaption = totalMediaCount > 1
    ? `本帖共 ${totalMediaCount} 张配图，当前仅显影第 ${mediaIndex + 1} 张：${caption}（请只画这一张的画面，切勿混入其他格配图）`
    : caption;

  const authorName = clampString(target.authorName || '', 80, '');
  const authorHandle = clampString(target.authorHandle || '', 80, '');
  const isPlayerPost = Boolean(target.isPlayerPost);
  const isAltAccount = Boolean(target.isAltAccount);

  const matchedDir = dirContacts.find((c) => {
    const cn = String(c?.name || '').trim().toLowerCase();
    return cn && authorName && cn === authorName.toLowerCase();
  });

  const authorBits = [];
  if (authorName) authorBits.push(`姓名/昵称：${authorName}`);
  if (authorHandle) authorBits.push(`平台账号：${authorHandle}`);
  if (isPlayerPost) authorBits.push(`身份归属：玩家本人（${isAltAccount ? '匿名/私密小号' : '主账号'}，真名 ${userName}）`);
  else if (authorName && charName && authorName.toLowerCase() === charName.toLowerCase()) {
    authorBits.push(`身份归属：核心角色（${charName}）`);
  }
  if (matchedDir) authorBits.push(`通讯录备注：${formatDirectoryContactLine(matchedDir)}`);
  const authorProfile = authorBits.join('\n') || `发图人：${authorName || charName}`;

  // Build targeted source context slice per app
  let sourceContext = '';
  const namesToCheck = [authorName, isPlayerPost ? userName : ''].filter(Boolean);

  if (appId === 'imessage') {
    const im = apps.imessage || {};
    const contact = (Array.isArray(im.contacts) ? im.contacts : []).find((c) => (
      (target.contactId && c.id === target.contactId)
      || (target.contactName && c.name === target.contactName)
    )) || null;
    const msgs = Array.isArray(contact?.messages) ? contact.messages : [];
    const idx = msgs.findIndex((m) => m && m.id === target.messageId);
    const center = idx >= 0 ? idx : Math.max(0, msgs.length - 1);
    const start = Math.max(0, center - 6);
    const end = Math.min(msgs.length, center + 3);
    const windowLines = msgs.slice(start, end).map((m, i) => {
      const who = m.side === 'me' ? userName : (contact?.name || m.sender || '对方');
      const marker = (start + i === center) ? '【←当前要显影的这张照片】' : '';
      return `${who}: ${m.original}${marker}`;
    });
    const rel = clampString(contact?.memory?.relationshipStatus || '', 200, '');
    if (contact?.name) namesToCheck.push(contact.name);
    namesToCheck.push(userName);
    sourceContext = [
      `私聊对象：${contact?.name || target.contactName || charName}`,
      rel ? `当前关系状态：${rel}` : '',
      '【图片前后对话窗口】',
      windowLines.join('\n') || `（照片内容：${caption}）`,
    ].filter(Boolean).join('\n');
  } else if (appId === 'weibo') {
    const post = (apps.weibo?.posts || []).find((p) => p && p.id === target.postId) || null;
    const cmts = Array.isArray(post?.comments) ? post.comments.slice(0, 5) : [];
    sourceContext = [
      post?.topicTag ? `话题：${post.topicTag}` : '',
      `博文正文：${post?.content || caption}`,
      cmts.length > 0 ? `【前 ${cmts.length} 条评论】\n${cmts.map((c) => `- ${c.authorName}: ${c.content}`).join('\n')}` : '',
    ].filter(Boolean).join('\n');
  } else if (appId === 'wechat') {
    const m = (apps.wechat?.moments || []).find((x) => x && x.id === target.postId) || null;
    const cmts = Array.isArray(m?.comments) ? m.comments.slice(0, 5) : [];
    sourceContext = [
      m?.location ? `定位：${m.location}` : '',
      `朋友圈正文：${m?.content || caption}`,
      cmts.length > 0 ? `【前 ${cmts.length} 条评论】\n${cmts.map((c) => `- ${c.authorName}${c.target ? ` 回复 ${c.target}` : ''}: ${c.content}`).join('\n')}` : '',
    ].filter(Boolean).join('\n');
  } else if (appId === 'x') {
    const p = (apps.x?.posts || []).find((x) => x && x.id === target.postId) || null;
    const replies = Array.isArray(p?.replies) ? p.replies.slice(0, 5) : [];
    sourceContext = [
      `推文正文：${p?.content || caption}`,
      replies.length > 0 ? `【前 ${replies.length} 条回复】\n${replies.map((r) => `- ${r.authorName}: ${r.content}`).join('\n')}` : '',
    ].filter(Boolean).join('\n');
  } else if (appId === 'facebook') {
    const p = (apps.facebook?.posts || []).find((x) => x && x.id === target.postId) || null;
    const cmts = Array.isArray(p?.comments) ? p.comments.slice(0, 5) : [];
    sourceContext = [
      p?.feeling ? `心情/状态：${p.feeling}` : '',
      p?.location ? `定位：${p.location}` : '',
      `帖子正文：${p?.content || caption}`,
      cmts.length > 0 ? `【前 ${cmts.length} 条评论】\n${cmts.map((c) => `- ${c.authorName}: ${c.content}`).join('\n')}` : '',
    ].filter(Boolean).join('\n');
  } else if (appId === 'forum') {
    const p = (apps.forum?.posts || []).find((x) => x && x.id === target.postId) || null;
    const cmts = Array.isArray(p?.comments) ? p.comments.slice(0, 5) : [];
    sourceContext = [
      p?.community ? `版块：${p.community}` : '',
      p?.title ? `帖子标题：${p.title}` : '',
      `帖子正文：${p?.body || caption}`,
      cmts.length > 0 ? `【前 ${cmts.length} 条楼层】\n${cmts.map((c) => `- ${c.author}: ${c.body}`).join('\n')}` : '',
    ].filter(Boolean).join('\n');
  }

  const candidateAppearances = collectCandidateAppearancesText({
    namesToCheck,
    scanText: `${authorProfile}\n${targetCaption}\n${sourceContext}\n${userDirection}`,
    charName,
    userName,
    userPersona,
    context,
    baibaiCharacters: imageStatus?.baibaiCharacters || [],
    baibaiMemoryText,
  });

  return {
    sceneKind,
    authorProfile,
    targetCaption,
    sourceContext,
    candidateAppearances,
    backendHint: buildBackendHintText(imageStatus, channel),
    userDirection: clampString(userDirection, 500, ''),
  };
}

/**
 * Builds the 4 macro fields for `avatar_studio` (`{{cp_av_*}}`).
 */
export function buildAvatarStudioContext({
  targetKey = '__self__',
  targetMeta = {},
  chatState = null,
  context = null,
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  styleMode = 'realistic_vibe',
  imageStatus = null,
  userDirection = '',
} = {}) {
  const apps = isPlainObject(chatState?.apps) ? chatState.apps : {};
  const isSelf = targetKey === '__self__';
  const isWeiboAlt = targetKey === '__weibo_alt__';
  const isXPriv = targetKey === '__x_priv__';
  const isMainChar = Boolean(targetMeta.isMainChar) || (
    targetKey === `name:${String(charName || '').trim().toLowerCase()}`
  );

  let targetType = '通讯录联系人';
  let displayName = clampString(targetMeta.name || '', 80, '');
  let extraLines = [];

  if (isSelf) {
    targetType = '玩家本人主账号';
    displayName = displayName || userName;
    const myCard = apps.contacts?.myCard || {};
    if (myCard.title || myCard.org) extraLines.push(`身份/头衔：${[myCard.org, myCard.title].filter(Boolean).join(' · ')}`);
    if (apps.weibo?.accounts?.main?.bio) extraLines.push(`微博简介：${apps.weibo.accounts.main.bio}`);
    if (apps.wechat?.cover?.signature) extraLines.push(`朋友圈签名：${apps.wechat.cover.signature}`);
  } else if (isWeiboAlt) {
    targetType = '玩家微博匿名吃瓜小号';
    displayName = apps.weibo?.accounts?.alt?.handle || displayName || '匿名吃瓜小号';
    if (apps.weibo?.accounts?.alt?.bio) extraLines.push(`小号简介：${apps.weibo.accounts.alt.bio}`);
    extraLines.push('注意：这是玩家用来隐身吃瓜的匿名小号，头像通常不会放本人正脸照，偏爱沙雕萌宠、局部小物、表情包感、风景或氛围代餐！');
  } else if (isXPriv) {
    targetType = '玩家 X 锁推私密小号';
    displayName = apps.x?.accounts?.priv?.displayName || apps.x?.accounts?.priv?.handle || displayName || '锁推小号';
    if (apps.x?.accounts?.priv?.bio) extraLines.push(`锁推简介：${apps.x.accounts.priv.bio}`);
    extraLines.push('注意：这是玩家私密锁推小号，头像偏爱情绪氛围图、暗调胶片、局部特写或可爱小动物，低调隐秘不露全脸。');
  } else if (isMainChar) {
    targetType = '核心主角色 {{char}}';
    displayName = displayName || charName;
  }

  if (targetMeta.relation) extraLines.push(`与玩家关系：${targetMeta.relation}`);
  if (targetMeta.org || targetMeta.title) extraLines.push(`职业/单位：${[targetMeta.org, targetMeta.title].filter(Boolean).join(' · ')}`);
  if (targetMeta.bio) extraLines.push(`个人简介：${targetMeta.bio}`);
  if (targetMeta.note) extraLines.push(`备注：${targetMeta.note}`);

  const targetProfile = [
    `目标类型：${targetType}`,
    `目标名称：${displayName || targetKey}`,
    ...extraLines,
  ].join('\n');

  // Resolve appearance anchor
  let appearance = '';
  const bbiMatch = (!isWeiboAlt && !isXPriv)
    ? findMatchingBaiBaiCharacter([displayName, isSelf ? userName : '', isMainChar ? charName : ''], imageStatus?.baibaiCharacters)
    : null;

  if (bbiMatch) {
    const bits = [`【命中柏宝绘角色外貌库：${bbiMatch.name}】`];
    if (bbiMatch.tag) bits.push(`Tag: ${bbiMatch.tag}`);
    if (bbiMatch.nl) bits.push(`NL: ${bbiMatch.nl}`);
    if (!bbiMatch.tag && !bbiMatch.nl && bbiMatch.desc) bits.push(`描述: ${bbiMatch.desc}`);
    appearance = bits.join('\n');
  } else if (isSelf && userPersona) {
    appearance = `【玩家人设外貌参考】\n${clampString(userPersona, 800, '')}`;
  } else if (isMainChar) {
    const desc = getHostCharDescription(context);
    appearance = desc
      ? `【主角色卡外貌参考】\n${desc.slice(0, 800)}`
      : '（主角色暂无独立外貌库条目，请结合上方角色档案与人设自由设计高辨识度外貌）';
  } else if (isWeiboAlt || isXPriv) {
    appearance = '（匿名/私密小号，无需套用真人外貌，请围绕小号网名与简介气质设计贴合的网感代餐头像）';
  } else {
    appearance = '（该配角暂无固定外貌库条目，请完全依据人物年龄、职业、性格与社会身份自由设计合理且不撞脸的头像视觉）';
  }

  const styleModeText = styleMode === 'portrait_face'
    ? '【全员露脸肖像模式】必须让该角色本人清晰出镜的 1:1 自然半身像或近景特写（如随手抓拍、侧颜回眸、自然光人像、对镜半身），严禁死板正面证件照或纯白底大头照！（若是匿名小号也可画带墨镜/口罩/遮脸手机的自拍）'
    : '【真实网感人设模式】贴合真实社交媒体用户的头像心理学：按人物性格、年龄与身份自由选择最像 TA 会换的头像——可以是随手对镜自拍、侧颜抓拍、不露脸的手部/穿搭/咖啡局部特写、自家猫猫狗狗、长辈风格风景花卉、或是小号搞怪代餐，严禁千篇一律证件照！';

  return {
    targetProfile,
    appearance,
    styleMode: styleModeText,
    userDirection: clampString(userDirection, 500, ''),
  };
}

export function buildStandaloneMediaTaggerPrompt({
  sceneKind = '',
  targetCaption = '',
  userDirection = '',
} = {}) {
  const lines = [
    `[本次生图任务] 请为「${sceneKind || '手机配图'}」生成精准的英文生图提示词。`,
    targetCaption ? `目标画面：${targetCaption}` : '',
    userDirection ? `玩家额外改词要求：${userDirection}` : '',
    '请先在 <analysis>...</analysis> 完成掌镜人/POV 与画面构图判责，再输出标准 <cp_image_gen>...</cp_image_gen> 数据块。',
  ].filter(Boolean);
  return [{ role: 'user', content: lines.join('\n') }];
}

export function buildStandaloneAvatarStudioPrompt({
  targetName = '',
  styleMode = 'realistic_vibe',
  userDirection = '',
} = {}) {
  const modeLabel = styleMode === 'portrait_face' ? '全员露脸肖像模式' : '真实网感人设模式';
  const lines = [
    `[本次头像生成任务] 请为「${targetName || '目标角色'}」设计 1:1 社交媒体头像（${modeLabel}）。`,
    userDirection ? `玩家额外偏好要求：${userDirection}` : '',
    '请先在 <analysis>...</analysis> 分析该人物的头像选图心理与画面定位，再输出标准 <cp_avatar_gen>...</cp_avatar_gen> 数据块。',
  ].filter(Boolean);
  return [{ role: 'user', content: lines.join('\n') }];
}

/* -------------------------------------------------------------------------- *
 * 6. Chat-Scoped Photos State & Branch-Safe Deletion Helpers
 * -------------------------------------------------------------------------- */

const VALID_PHOTO_KINDS = new Set(['avatar', 'social', 'imessage']);

export function createFreshPhotosState() {
  return {
    items: [],
  };
}

export function normalizePhotoItem(raw, fallbackIdx = 0) {
  if (!isPlainObject(raw)) return null;
  const url = toDisplayImageUrl(raw.url || '');
  if (!url) return null;
  const id = clampString(raw.id, 80, '') || `ph_${Date.now().toString(36)}_${fallbackIdx}`;
  const kind = VALID_PHOTO_KINDS.has(raw.kind) ? raw.kind : 'social';
  const characters = Array.isArray(raw.characters)
    ? raw.characters
      .filter((c) => isPlainObject(c))
      .slice(0, 3)
      .map((c) => ({
        name: clampString(c.name, 80, ''),
        tag: clampString(c.tag, 1200, ''),
        nl: clampString(c.nl, 1200, ''),
      }))
    : [];
  const rawSeed = raw.seed;
  const seed = (rawSeed !== null && rawSeed !== undefined && rawSeed !== '' && Number.isFinite(Number(rawSeed)))
    ? Number(rawSeed)
    : null;
  return {
    id,
    url,
    diskPath: normalizeDiskImagePath(raw.diskPath || ''),
    originChatKey: clampString(raw.originChatKey, 160, ''),
    kind,
    sourceApp: clampString(raw.sourceApp, 40, ''),
    sourcePostId: clampString(raw.sourcePostId, 120, ''),
    sourceCommentId: clampString(raw.sourceCommentId, 120, ''),
    sourceContactId: clampString(raw.sourceContactId, 120, ''),
    sourceContactName: clampString(raw.sourceContactName, 80, ''),
    mediaIndex: Math.max(0, Math.round(Number(raw.mediaIndex) || 0)),
    avatarTargetKey: clampString(raw.avatarTargetKey, 100, ''),
    title: clampString(raw.title, 120, ''),
    caption: clampString(raw.caption, 800, ''),
    prompt: clampString(raw.prompt, 4000, ''),
    nl: clampString(raw.nl, 2000, ''),
    negative: clampString(raw.negative, 2000, ''),
    characters,
    artistName: clampString(raw.artistName, 100, ''),
    seed,
    backend: clampString(raw.backend, 40, ''),
    format: clampString(raw.format, 16, 'webp'),
    size: VALID_IMAGE_SIZES.has(raw.size) ? raw.size : 'square',
    byteSize: Math.max(0, Math.round(Number(raw.byteSize) || 0)),
    createdAt: Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0
      ? Math.round(Number(raw.createdAt))
      : Date.now(),
  };
}

export function normalizePhotosState(raw) {
  if (!isPlainObject(raw)) return createFreshPhotosState();
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = [];
  const seenIds = new Set();
  for (let i = 0; i < rawItems.length && items.length < MAX_PHOTOS_PER_CHAT; i += 1) {
    const item = normalizePhotoItem(rawItems[i], i);
    if (!item || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    items.push(item);
  }
  return { items };
}

/**
 * Scans current chatState (`chatState.avatars` + all 6 apps) to find every image URL
 * currently displayed/referenced. Historical re-rolled images not in this set are flagged as `未引用历史图`.
 */
export function collectReferencedImageUrls(chatState) {
  const urlSet = new Set();
  const usageMap = new Map();
  const mark = (rawUrl, label) => {
    const u = toDisplayImageUrl(rawUrl || '');
    if (!u) return;
    urlSet.add(u);
    if (!usageMap.has(u)) usageMap.set(u, []);
    usageMap.get(u).push(label);
  };

  if (!isPlainObject(chatState)) return { urlSet, usageMap };

  // 1. Chat-scoped avatars
  if (isPlainObject(chatState.avatars)) {
    for (const [key, url] of Object.entries(chatState.avatars)) {
      mark(url, `头像:${key}`);
    }
  }

  const apps = isPlainObject(chatState.apps) ? chatState.apps : {};

  // 2. Weibo posts generatedImages
  for (const p of (Array.isArray(apps.weibo?.posts) ? apps.weibo.posts : [])) {
    if (!p) continue;
    if (isPlainObject(p.generatedImages)) {
      for (const [idx, u] of Object.entries(p.generatedImages)) {
        mark(u, `微博:${p.id}#${idx}`);
      }
    } else if (Array.isArray(p.generatedImages)) {
      p.generatedImages.forEach((u, idx) => mark(u, `微博:${p.id}#${idx}`));
    }
  }

  // 3. WeChat moments images
  for (const m of (Array.isArray(apps.wechat?.moments) ? apps.wechat.moments : [])) {
    if (!m || !Array.isArray(m.images)) continue;
    m.images.forEach((img, idx) => mark(img?.url, `朋友圈:${m.id}#${idx}`));
  }

  // 4. X posts media
  for (const p of (Array.isArray(apps.x?.posts) ? apps.x.posts : [])) {
    if (!p || !Array.isArray(p.media)) continue;
    p.media.forEach((med, idx) => mark(med?.url, `X:${p.id}#${idx}`));
  }

  // 5. Facebook posts images + comments imageUrl
  for (const p of (Array.isArray(apps.facebook?.posts) ? apps.facebook.posts : [])) {
    if (!p) continue;
    if (Array.isArray(p.images)) {
      p.images.forEach((img, idx) => mark(img?.url, `Facebook:${p.id}#${idx}`));
    }
    if (Array.isArray(p.comments)) {
      p.comments.forEach((c) => mark(c?.imageUrl, `Facebook评论:${p.id}/${c?.id}`));
    }
  }

  // 6. Reddit posts generatedMedia
  for (const p of (Array.isArray(apps.forum?.posts) ? apps.forum.posts : [])) {
    if (!p) continue;
    if (isPlainObject(p.generatedMedia)) {
      for (const [idx, u] of Object.entries(p.generatedMedia)) {
        mark(u, `Reddit:${p.id}#${idx}`);
      }
    } else if (Array.isArray(p.generatedMedia)) {
      p.generatedMedia.forEach((u, idx) => mark(u, `Reddit:${p.id}#${idx}`));
    }
  }

  // 7. iMessage messages imageUrl
  for (const c of (Array.isArray(apps.imessage?.contacts) ? apps.imessage.contacts : [])) {
    if (!c || !Array.isArray(c.messages)) continue;
    c.messages.forEach((m) => mark(m?.imageUrl, `iMessage:${c.name}/${m?.id}`));
  }

  return { urlSet, usageMap };
}

/**
 * Appends a newly generated photo record into `chatState.apps.photos.items` (newest first, never auto-deletes re-rolls).
 */
export function appendPhotoRecord(chatState, record) {
  const next = JSON.parse(JSON.stringify(chatState || {}));
  if (!isPlainObject(next.apps)) next.apps = {};
  const photos = normalizePhotosState(next.apps.photos);
  const clean = normalizePhotoItem(record, photos.items.length);
  if (!clean) return { state: next, item: null };
  photos.items = [clean, ...photos.items].slice(0, MAX_PHOTOS_PER_CHAT);
  next.apps.photos = photos;
  return { state: next, item: clean };
}

/**
 * Removes selected photo IDs from `chatState.apps.photos.items`, unbinds any active references
 * in `chatState.avatars` or the 6 apps that currently display those URLs, and classifies disk paths
 * into branch-native (`diskPathsToDeleteLocal`) vs inherited-from-parent-branch (`diskPathsInherited`).
 */
export function removePhotoRecords(chatState, photoIds = [], { currentChatKey = '' } = {}) {
  const idSet = new Set((Array.isArray(photoIds) ? photoIds : [photoIds]).map((x) => String(x || '')).filter(Boolean));
  const next = JSON.parse(JSON.stringify(chatState || {}));
  if (!isPlainObject(next.apps)) next.apps = {};
  const photos = normalizePhotosState(next.apps.photos);
  if (idSet.size === 0) {
    return { state: next, removedItems: [], diskPathsToDeleteLocal: [], diskPathsInherited: [] };
  }

  const removedItems = [];
  const keptItems = [];
  for (const item of photos.items) {
    if (idSet.has(item.id)) removedItems.push(item);
    else keptItems.push(item);
  }
  next.apps.photos = { items: keptItems };

  const removedUrls = new Set(removedItems.map((it) => toDisplayImageUrl(it.url)).filter(Boolean));
  const keptUrls = new Set(keptItems.map((it) => toDisplayImageUrl(it.url)).filter(Boolean));
  // Only unbind URLs that no remaining photo record shares
  const urlsToUnbind = new Set([...removedUrls].filter((u) => !keptUrls.has(u)));

  if (urlsToUnbind.size > 0) {
    // 1. Unbind chatState.avatars
    if (isPlainObject(next.avatars)) {
      for (const [k, v] of Object.entries(next.avatars)) {
        if (urlsToUnbind.has(toDisplayImageUrl(v))) {
          delete next.avatars[k];
        }
      }
    }
    // 2. Unbind Weibo posts
    for (const p of (Array.isArray(next.apps.weibo?.posts) ? next.apps.weibo.posts : [])) {
      if (!p || !isPlainObject(p.generatedImages)) continue;
      for (const [k, v] of Object.entries(p.generatedImages)) {
        if (urlsToUnbind.has(toDisplayImageUrl(v))) delete p.generatedImages[k];
      }
    }
    // 3. Unbind WeChat moments
    for (const m of (Array.isArray(next.apps.wechat?.moments) ? next.apps.wechat.moments : [])) {
      if (!m || !Array.isArray(m.images)) continue;
      for (const img of m.images) {
        if (img && urlsToUnbind.has(toDisplayImageUrl(img.url))) img.url = '';
      }
    }
    // 4. Unbind X posts
    for (const p of (Array.isArray(next.apps.x?.posts) ? next.apps.x.posts : [])) {
      if (!p || !Array.isArray(p.media)) continue;
      for (const med of p.media) {
        if (med && urlsToUnbind.has(toDisplayImageUrl(med.url))) med.url = '';
      }
    }
    // 5. Unbind Facebook posts & comments
    for (const p of (Array.isArray(next.apps.facebook?.posts) ? next.apps.facebook.posts : [])) {
      if (!p) continue;
      if (Array.isArray(p.images)) {
        for (const img of p.images) {
          if (img && urlsToUnbind.has(toDisplayImageUrl(img.url))) img.url = '';
        }
      }
      if (Array.isArray(p.comments)) {
        for (const c of p.comments) {
          if (c && urlsToUnbind.has(toDisplayImageUrl(c.imageUrl))) c.imageUrl = '';
        }
      }
    }
    // 6. Unbind Reddit posts
    for (const p of (Array.isArray(next.apps.forum?.posts) ? next.apps.forum.posts : [])) {
      if (!p || !isPlainObject(p.generatedMedia)) continue;
      for (const [k, v] of Object.entries(p.generatedMedia)) {
        if (urlsToUnbind.has(toDisplayImageUrl(v))) delete p.generatedMedia[k];
      }
    }
    // 7. Unbind iMessage messages
    for (const c of (Array.isArray(next.apps.imessage?.contacts) ? next.apps.imessage.contacts : [])) {
      if (!c || !Array.isArray(c.messages)) continue;
      for (const m of c.messages) {
        if (m && urlsToUnbind.has(toDisplayImageUrl(m.imageUrl))) m.imageUrl = '';
      }
    }
  }

  const keptDiskPaths = new Set(keptItems.map((it) => normalizeDiskImagePath(it.diskPath)).filter(Boolean));
  const diskPathsToDeleteLocal = [];
  const diskPathsInherited = [];
  const seenDisk = new Set();

  for (const item of removedItems) {
    const dp = normalizeDiskImagePath(item.diskPath);
    if (!dp || keptDiskPaths.has(dp) || seenDisk.has(dp)) continue;
    seenDisk.add(dp);
    const isNative = !item.originChatKey || !currentChatKey || item.originChatKey === currentChatKey;
    if (isNative) diskPathsToDeleteLocal.push(dp);
    else diskPathsInherited.push(dp);
  }

  return {
    state: next,
    removedItems,
    diskPathsToDeleteLocal,
    diskPathsInherited,
  };
}

/**
 * Re-applies an existing photo from Photos back onto its original avatar target or post/message media slot.
 */
export function reapplyPhotoRecord(chatState, photoId) {
  const next = JSON.parse(JSON.stringify(chatState || {}));
  const photos = normalizePhotosState(next.apps?.photos);
  const item = photos.items.find((it) => it.id === String(photoId || ''));
  if (!item) return { ok: false, state: next, message: '未找到对应的相册图片' };

  if (item.kind === 'avatar' && item.avatarTargetKey) {
    if (!isPlainObject(next.avatars)) next.avatars = {};
    next.avatars[item.avatarTargetKey] = item.url;
    return { ok: true, state: next, message: `已重新应用「${item.title || item.avatarTargetKey}」的头像` };
  }

  const app = item.sourceApp;
  const pid = item.sourcePostId;
  const idx = Math.max(0, Number(item.mediaIndex) || 0);

  if (app === 'weibo' && pid) {
    const p = (next.apps?.weibo?.posts || []).find((x) => x && x.id === pid);
    if (p) {
      if (!isPlainObject(p.generatedImages)) p.generatedImages = {};
      p.generatedImages[String(idx)] = item.url;
      return { ok: true, state: next, message: '已将这张图重新贴回微博配图' };
    }
  } else if (app === 'wechat' && pid) {
    const m = (next.apps?.wechat?.moments || []).find((x) => x && x.id === pid);
    if (m && Array.isArray(m.images) && m.images[idx]) {
      m.images[idx].url = item.url;
      return { ok: true, state: next, message: '已将这张图重新贴回朋友圈配图' };
    }
  } else if (app === 'x' && pid) {
    const p = (next.apps?.x?.posts || []).find((x) => x && x.id === pid);
    if (p && Array.isArray(p.media) && p.media[idx]) {
      p.media[idx].url = item.url;
      return { ok: true, state: next, message: '已将这张图重新贴回 X 推文配图' };
    }
  } else if (app === 'facebook' && pid) {
    const p = (next.apps?.facebook?.posts || []).find((x) => x && x.id === pid);
    if (p) {
      if (item.sourceCommentId && Array.isArray(p.comments)) {
        const c = p.comments.find((x) => x && x.id === item.sourceCommentId);
        if (c) {
          c.imageUrl = item.url;
          return { ok: true, state: next, message: '已将这张图重新贴回 Facebook 评论配图' };
        }
      }
      if (Array.isArray(p.images) && p.images[idx]) {
        p.images[idx].url = item.url;
        return { ok: true, state: next, message: '已将这张图重新贴回 Facebook 帖子配图' };
      }
    }
  } else if (app === 'forum' && pid) {
    const p = (next.apps?.forum?.posts || []).find((x) => x && x.id === pid);
    if (p) {
      if (!isPlainObject(p.generatedMedia)) p.generatedMedia = {};
      p.generatedMedia[String(idx)] = item.url;
      return { ok: true, state: next, message: '已将这张图重新贴回 Reddit 帖子配图' };
    }
  } else if (app === 'imessage' && pid) {
    const contacts = Array.isArray(next.apps?.imessage?.contacts) ? next.apps.imessage.contacts : [];
    for (const c of contacts) {
      const m = (Array.isArray(c?.messages) ? c.messages : []).find((x) => x && x.id === pid);
      if (m) {
        m.imageUrl = item.url;
        return { ok: true, state: next, message: '已将这张图重新贴回 iMessage 私聊照片气泡' };
      }
    }
  }

  return { ok: false, state: next, message: '原帖子或消息已被删除，无法自动贴回（仍可在相册查看）' };
}
