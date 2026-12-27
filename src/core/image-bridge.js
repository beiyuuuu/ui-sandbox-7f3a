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
import { splitMultiPairBilingualText, formatCleanBilingualContext } from './bilingual.js';

export const VALID_IMAGE_CHANNELS = new Set(['baibai', 'chatu8']);
export const VALID_COMPRESSION_MODES = new Set(['webp_light', 'original_png']);
export const VALID_AVATAR_STYLE_MODES = new Set(['realistic_vibe', 'portrait_face']);
export const VALID_IMAGE_SIZES = new Set(['square', 'portrait', 'landscape']);

/**
 * Classifies pixel dimensions into 'square' (1:1), 'portrait' (3:4), or 'landscape' (4:3)
 * ONLY when `width / height` falls within ±6% relative tolerance of those exact ratios.
 * Non-matching ratios (9:16, 16:9, 2:3 NAI 832×1216, panoramas, long screenshots) return `''`
 * so uploaded images never misreport 9:16 / 16:9 as 3:4 / 4:3.
 */
export function classifyStandardPhotoAspect(width, height) {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  if (w <= 0 || h <= 0) return '';
  const ratio = w / h;
  if (Math.abs(ratio - 1) <= 0.06) return 'square';
  if (Math.abs(ratio - 0.75) / 0.75 <= 0.06) return 'portrait';
  if (Math.abs(ratio - (4 / 3)) / (4 / 3) <= 0.06) return 'landscape';
  return '';
}
export const MAX_CUSTOM_ARTIST_PRESETS = 50;
export const MAX_PHOTOS_PER_CHAT = 300;
export const MAX_NAI_ENDPOINTS = 20;
export const MAX_IMAGE_PLANS = 30;
export const MAX_VIBES_PER_PLAN = 6;
export const DEFAULT_VIBE_STRENGTH = 0.6;
export const DEFAULT_VIBE_INFO_EXTRACTED = 1;
export const MAX_APPEARANCES_PER_CHAT = 120;
export const CHATU8_DEFAULT_TIMEOUT_MS = 120000;
export const NAI_API_KEYS_STORAGE_KEY = 'st_cyber_phone_nai_keys_v1';
export const VIBE_VAULT_DB_NAME = 'st_cyber_phone_vibes_v1';
export const VIBE_VAULT_STORE_NAME = 'vibes';
const BAIBAI_VIBE_DB_NAME = 'baibai_image_vibes';
const BAIBAI_VIBE_STORE_NAME = 'vibes';

export const NAI_DIRECT_MODELS = Object.freeze([
  { id: 'nai-diffusion-5-full', label: 'NAI Diffusion V5 Full', shortLabel: 'NAI 5 Full', isV5: true, isMedium: false },
  { id: 'nai-diffusion-5-full-medium', label: 'NAI Diffusion V5 Full Medium (14步极速)', shortLabel: 'NAI 5 Medium', isV5: true, isMedium: true },
  { id: 'nai-diffusion-5-curated', label: 'NAI Diffusion V5 Curated', shortLabel: 'NAI 5 Curated', isV5: true, isMedium: false },
  { id: 'nai-diffusion-4-5-full', label: 'NAI Diffusion 4.5 Full', shortLabel: 'NAI 4.5 Full', isV5: false, isMedium: false },
  { id: 'nai-diffusion-4-5-curated', label: 'NAI Diffusion 4.5 Curated', shortLabel: 'NAI 4.5 Curated', isV5: false, isMedium: false },
]);
export const VALID_NAI_DIRECT_MODELS = new Set(NAI_DIRECT_MODELS.map((m) => m.id));

export const NAI_DIRECT_SAMPLERS = Object.freeze([
  'k_euler_ancestral',
  'k_euler',
  'k_dpmpp_2s_ancestral',
  'k_dpmpp_2m',
  'k_dpmpp_2m_sde',
  'k_dpmpp_sde',
]);
export const VALID_NAI_DIRECT_SAMPLERS = new Set(NAI_DIRECT_SAMPLERS);

export const NAI_DIRECT_NOISE_SCHEDULES = Object.freeze([
  'karras',
  'native',
  'exponential',
  'polyexponential',
]);
export const VALID_NAI_DIRECT_NOISE_SCHEDULES = new Set(NAI_DIRECT_NOISE_SCHEDULES);
export const VALID_PLAN_ARTIST_MODES = new Set(['baibai_ref', 'custom', 'none']);

export const NAI_DEFAULT_QUALITY_TAGS = Object.freeze({
  'nai-diffusion-5-full': 'very aesthetic, masterpiece, no text',
  'nai-diffusion-5-full-medium': 'very aesthetic, masterpiece, no text',
  'nai-diffusion-5-curated': 'very aesthetic, masterpiece, no text',
  'nai-diffusion-4-5-full': 'location, very aesthetic, masterpiece, no text',
  'nai-diffusion-4-5-curated': 'location, masterpiece, no text, -0.8::feet::, rating:general',
});

export const NAI_DEFAULT_UNDESIRED = Object.freeze({
  'nai-diffusion-5-full': 'lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page',
  'nai-diffusion-5-full-medium': 'lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page',
  'nai-diffusion-5-curated': 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, bad anatomy, bad hands, worst quality, bad quality, jpeg artifacts, discordant color palette, retro style, poorly drawn, amateur drawing, bad proportions, bad perspective, multiple views, simple background, flat color, monochrome, sketch, unfinished, text, watermark, logo, signature',
  'nai-diffusion-4-5-full': 'lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page',
  'nai-diffusion-4-5-curated': 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, bad anatomy, bad hands, worst quality, bad quality, jpeg artifacts, discordant color palette, retro style, poorly drawn, amateur drawing, bad proportions, bad perspective, multiple views, simple background, flat color, monochrome, sketch, unfinished, text, watermark, logo, signature',
});

export const UNREGISTERED_APPEARANCE_HINT =
  '[外貌建档状态：该角色尚未建立固定英文外貌锚点。请在本次输出的协议块中附带一行 base_appearance: 角色名 | 永久固定基础外貌英文Tag（性别、发型发色、瞳色、肤色、体型、标志五官特征，不含一次性动作） | 简短英文自然语言外貌，系统将自动为其锁定长相供后续生图复用]';

const SAFE_LOCAL_USER_IMAGE_RE = /^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/;
const SAFE_HTTP_IMAGE_RE = /^https?:\/\/[^\s"'<>\\()]+$/i;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;

let chatu8QueueTail = Promise.resolve();
const naiEndpointQueueTails = new Map();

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
    .replace(/\bpst-[A-Za-z0-9_\-]{12,}\b/g, 'pst-[REDACTED]')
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
const SANITIZED_DATA_URL_CACHE = new Map();
const MAX_SANITIZED_DATA_URL_CACHE = 64;
const PURE_BASE64_BODY_RE = /^[A-Za-z0-9+/=]+$/;
const WS_BASE64_BODY_RE = /^[A-Za-z0-9+/=\s]+$/;
const DATA_IMAGE_HEADER_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64$/i;

function rememberSanitizedDataUrl(rawKey, normalizedVal) {
  if (SANITIZED_DATA_URL_CACHE.has(rawKey)) {
    SANITIZED_DATA_URL_CACHE.delete(rawKey);
  } else if (SANITIZED_DATA_URL_CACHE.size >= MAX_SANITIZED_DATA_URL_CACHE) {
    const oldestKey = SANITIZED_DATA_URL_CACHE.keys().next().value;
    if (oldestKey !== undefined) SANITIZED_DATA_URL_CACHE.delete(oldestKey);
  }
  SANITIZED_DATA_URL_CACHE.set(rawKey, normalizedVal);
}

export function sanitizeGeneratedImageUrl(url, { maxDataLen = 4000000 } = {}) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  // Fast Path 1: Local SillyTavern /user/images/... disk paths (99% of persisted photos)
  if (
    trimmed.length <= 1024
    && (trimmed.startsWith('/user/images/') || trimmed.startsWith('user/images/'))
  ) {
    if (trimmed.includes('..') || !SAFE_LOCAL_USER_IMAGE_RE.test(trimmed)) return '';
    return trimmed;
  }

  // Only lowercase a tiny 32-char prefix instead of allocating a multi-MB copy on 30MB data URLs
  const headLower = trimmed.slice(0, 32).toLowerCase();
  if (
    headLower.startsWith('javascript:')
    || headLower.startsWith('vbscript:')
    || headLower.startsWith('data:image/svg')
  ) {
    return '';
  }

  // Fast Path 2: Base64 data:image/* with early length check, zero-copy fast path & LRU cache
  if (headLower.startsWith('data:image/')) {
    if (trimmed.length > maxDataLen + 64) return '';
    if (trimmed.length >= 256 && SANITIZED_DATA_URL_CACHE.has(trimmed)) {
      const cached = SANITIZED_DATA_URL_CACHE.get(trimmed);
      SANITIZED_DATA_URL_CACHE.delete(trimmed);
      SANITIZED_DATA_URL_CACHE.set(trimmed, cached);
      return cached.length <= maxDataLen ? cached : '';
    }
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx < 18 || commaIdx > 40) return '';
    const header = trimmed.slice(0, commaIdx);
    const hMatch = DATA_IMAGE_HEADER_RE.exec(header);
    if (!hMatch) return '';
    const rawFmt = hMatch[1];
    const lowerFmt = rawFmt.toLowerCase();
    const body = trimmed.slice(commaIdx + 1);
    if (!body) return '';

    let normalized = '';
    if (PURE_BASE64_BODY_RE.test(body)) {
      normalized = (rawFmt === lowerFmt && header.startsWith('data:image/') && header.endsWith(';base64'))
        ? trimmed
        : `data:image/${lowerFmt};base64,${body}`;
    } else if (WS_BASE64_BODY_RE.test(body)) {
      const cleanB64 = body.replace(/\s+/g, '');
      if (!cleanB64) return '';
      normalized = `data:image/${lowerFmt};base64,${cleanB64}`;
    } else {
      return '';
    }

    if (trimmed.length >= 256) {
      rememberSanitizedDataUrl(trimmed, normalized);
    }
    return normalized.length <= maxDataLen ? normalized : '';
  }

  // Fast Path 3: HTTP(S) URLs
  if (trimmed.length > 2048 || /[\x00-\x1f"'<>()\\]/.test(trimmed)) {
    return '';
  }
  if (SAFE_LOCAL_USER_IMAGE_RE.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.length > 1024) return '';
    return trimmed;
  }
  if (SAFE_HTTP_IMAGE_RE.test(trimmed)) {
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
  const clean = sanitizeGeneratedImageUrl(rawPath, { maxDataLen: 30000000 });
  if (!clean) return '';
  if (clean.startsWith('user/images/')) return `/${clean}`;
  return clean;
}

/* -------------------------------------------------------------------------- *
 * 1. Local NAI API Key Vault, Endpoints, Image Plans & Camera Config
 * -------------------------------------------------------------------------- */

function readNaiKeyVaultMap(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== 'function') return {};
  try {
    const raw = storage.getItem(NAI_API_KEYS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return {};
    const out = {};
    for (const [k, v] of Object.entries(parsed)) {
      const ck = clampString(k, 80, '');
      const cv = typeof v === 'string' ? v.trim().slice(0, 512) : '';
      if (ck && cv) out[ck] = cv;
    }
    return out;
  } catch {
    return {};
  }
}

export function getNaiEndpointApiKey(endpointId, storage = globalThis.localStorage) {
  const id = clampString(String(endpointId || ''), 80, '');
  if (!id) return '';
  const map = readNaiKeyVaultMap(storage);
  return map[id] || '';
}

export function setNaiEndpointApiKey(endpointId, apiKey, storage = globalThis.localStorage) {
  const id = clampString(String(endpointId || ''), 80, '');
  if (!id || !storage || typeof storage.setItem !== 'function') return false;
  const map = readNaiKeyVaultMap(storage);
  const cleanKey = typeof apiKey === 'string' ? apiKey.trim().slice(0, 512) : '';
  if (cleanKey) {
    map[id] = cleanKey;
  } else {
    delete map[id];
  }
  try {
    storage.setItem(NAI_API_KEYS_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function hasNaiEndpointApiKey(endpointId, storage = globalThis.localStorage) {
  return Boolean(getNaiEndpointApiKey(endpointId, storage));
}

export function sanitizeNaiEndpointUrl(rawUrl) {
  const s = clampString(String(rawUrl || ''), 400, '').replace(/\/+$/, '');
  if (!s || /[\x00-\x1f"'<>\\()]/.test(s)) return '';
  try {
    const u = new URL(s);
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password) return '';
    return s;
  } catch {
    return '';
  }
}

export function createDefaultNaiEndpoints() {
  return [
    {
      id: 'nai_official',
      name: 'NovelAI 官方站',
      url: 'https://image.novelai.net',
      isOfficial: true,
    },
  ];
}

export function sanitizeNaiEndpoint(raw, fallbackIdx = 0) {
  if (!isPlainObject(raw)) return null;
  const id = clampString(String(raw.id || ''), 80, '')
    || `nai_ep_${Date.now().toString(36)}_${fallbackIdx}`;
  if (id === 'nai_official') {
    return {
      id: 'nai_official',
      name: clampString(redactSecretStrings(raw.name || 'NovelAI 官方站'), 60, 'NovelAI 官方站') || 'NovelAI 官方站',
      url: sanitizeNaiEndpointUrl(raw.url) || 'https://image.novelai.net',
      isOfficial: true,
    };
  }
  const url = sanitizeNaiEndpointUrl(raw.url);
  if (!url) return null;
  const name = clampString(redactSecretStrings(raw.name || ''), 60, '') || `自定义接入点 ${fallbackIdx + 1}`;
  return {
    id,
    name,
    url,
    isOfficial: false,
  };
}

function sanitizeNaiSizeString(rawSize, fallback = '1024x1024') {
  const m = String(rawSize || '').trim().match(/^(\d{2,4})\s*[xX×*]\s*(\d{2,4})$/);
  if (!m) return fallback;
  const w = Math.min(2048, Math.max(64, Math.round(Number(m[1]) / 64) * 64));
  const h = Math.min(2048, Math.max(64, Math.round(Number(m[2]) / 64) * 64));
  return `${w}x${h}`;
}

export function parseNaiSizeString(sizeStr, fallback = '1024x1024') {
  const clean = sanitizeNaiSizeString(sizeStr, fallback);
  const [wStr, hStr] = clean.split('x');
  return { width: Number(wStr) || 1024, height: Number(hStr) || 1024 };
}

function clampFloat(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function clampIntLocal(value, min, max, fallback) {
  return Math.round(clampFloat(value, min, max, fallback));
}

export function clampVibeStrength(raw, def = DEFAULT_VIBE_STRENGTH) {
  if (raw === null || raw === undefined || typeof raw === 'boolean') return def;
  if (typeof raw === 'string' && !raw.trim()) return def;
  const parsed = typeof raw === 'number' ? raw : Number.parseFloat(String(raw));
  if (!Number.isFinite(parsed)) return def;
  return Math.round(Math.min(1, Math.max(0.01, parsed)) * 100) / 100;
}

export function clampVibeInfoExtracted(raw, def = DEFAULT_VIBE_INFO_EXTRACTED) {
  if (raw === null || raw === undefined || typeof raw === 'boolean') return def;
  if (typeof raw === 'string' && !raw.trim()) return def;
  const parsed = typeof raw === 'number' ? raw : Number.parseFloat(String(raw));
  if (!Number.isFinite(parsed)) return def;
  return Math.round(Math.min(1, Math.max(0.01, parsed)) * 100) / 100;
}

export function naiSupportsVibeTransfer(model) {
  const m = String(model || '').trim().toLowerCase();
  return m.includes('nai-diffusion-4');
}

export function getNaiVibeModelKey(model) {
  const m = String(model || '').trim().toLowerCase();
  if (m.includes('nai-diffusion-5-curated')) return 'v5curated';
  if (m.includes('nai-diffusion-5-full')) return 'v5full';
  if (m.includes('4-5-curated')) return 'v4-5curated';
  if (m.includes('4-5-full')) return 'v4-5full';
  if (m.includes('4-curated')) return 'v4curated';
  if (m.includes('4-full')) return 'v4full';
  if (m.includes('diffusion-3')) return 'v3';
  return 'v4-5full';
}

export function sanitizePlanVibeItem(raw, fallbackIdx = 0) {
  if (!isPlainObject(raw)) return null;
  const rawId = clampString(String(raw.id || ''), 80, '');
  const id = rawId || `cp_vibe_${Date.now().toString(36)}_${fallbackIdx}_${Math.random().toString(36).slice(2, 5)}`;
  const name = clampString(redactSecretStrings(raw.name || ''), 80, '') || `Vibe ${fallbackIdx + 1}`;
  const sourceType = (raw.sourceType === 'image' || raw.sourceType === 'baibai_ref')
    ? raw.sourceType
    : 'naiv4vibe';
  const modelKeys = [];
  if (Array.isArray(raw.modelKeys)) {
    for (const mk of raw.modelKeys) {
      const ck = clampString(String(mk || ''), 40, '');
      if (ck && !modelKeys.includes(ck) && modelKeys.length < 12) {
        modelKeys.push(ck);
      }
    }
  }
  return {
    id,
    name,
    enabled: raw.enabled !== false,
    strength: clampVibeStrength(raw.strength, DEFAULT_VIBE_STRENGTH),
    infoExtracted: clampVibeInfoExtracted(raw.infoExtracted, DEFAULT_VIBE_INFO_EXTRACTED),
    sourceType,
    baibaiVibeId: clampString(String(raw.baibaiVibeId || ''), 100, ''),
    baibaiDataPath: clampString(String(raw.baibaiDataPath || ''), 500, ''),
    modelKeys,
    hasImage: Boolean(raw.hasImage),
    thumbUrl: sanitizeGeneratedImageUrl(raw.thumbUrl || '', { maxDataLen: 64000 }),
  };
}

function sanitizeBaiBaiArtistSnapshot(raw) {
  if (!isPlainObject(raw)) {
    return { name: '', prompt: '', quality: '', negative: '' };
  }
  return {
    name: clampString(redactSecretStrings(raw.name || ''), 80, ''),
    prompt: clampString(redactSecretStrings(raw.prompt || ''), 2000, ''),
    quality: clampString(redactSecretStrings(raw.quality || ''), 1000, ''),
    negative: clampString(redactSecretStrings(raw.negative || ''), 2000, ''),
  };
}

export function createDefaultImagePlan(overrides = {}) {
  const base = {
    id: `cp_plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: '自建 NAI 方案',
    endpointId: 'nai_official',
    model: 'nai-diffusion-4-5-full',
    artistMode: 'baibai_ref',
    baibaiArtistId: '',
    baibaiArtistSnapshot: { name: '', prompt: '', quality: '', negative: '' },
    customArtistPrompt: '',
    customQuality: '',
    customNegative: '',
    vibes: [],
    normalizeVibeStrength: true,
    sampler: 'k_euler_ancestral',
    noiseSchedule: 'karras',
    steps: 28,
    scale: 5.5,
    cfgRescale: 0,
    seed: 0,
    varietyBoost: false,
    squareSize: '1024x1024',
    portraitSize: '832x1216',
    landscapeSize: '1216x832',
  };
  return sanitizeImagePlan({ ...base, ...(isPlainObject(overrides) ? overrides : {}) }, 0) || base;
}

export function sanitizeImagePlan(raw, fallbackIdx = 0, validEndpointIds = null) {
  if (!isPlainObject(raw)) return null;
  const rawId = clampString(String(raw.id || ''), 80, '');
  const id = (rawId && rawId !== 'follow_baibai')
    ? rawId
    : `cp_plan_${Date.now().toString(36)}_${fallbackIdx}_${Math.random().toString(36).slice(2, 5)}`;
  const name = clampString(redactSecretStrings(raw.name || ''), 80, '') || `自建方案 ${fallbackIdx + 1}`;
  let endpointId = clampString(String(raw.endpointId || 'nai_official'), 80, 'nai_official') || 'nai_official';
  if (validEndpointIds instanceof Set && validEndpointIds.size > 0 && !validEndpointIds.has(endpointId)) {
    endpointId = 'nai_official';
  }
  const model = VALID_NAI_DIRECT_MODELS.has(raw.model) ? raw.model : 'nai-diffusion-4-5-full';
  const artistMode = VALID_PLAN_ARTIST_MODES.has(raw.artistMode) ? raw.artistMode : 'baibai_ref';
  const sampler = VALID_NAI_DIRECT_SAMPLERS.has(raw.sampler) ? raw.sampler : 'k_euler_ancestral';
  const noiseSchedule = VALID_NAI_DIRECT_NOISE_SCHEDULES.has(raw.noiseSchedule) ? raw.noiseSchedule : 'karras';
  const steps = clampIntLocal(raw.steps, 1, 50, 28);
  const scale = Math.round(clampFloat(raw.scale, 1, 20, 5.5) * 10) / 10;
  const cfgRescale = Math.round(clampFloat(raw.cfgRescale, 0, 1, 0) * 100) / 100;
  const rawSeedNum = Number(raw.seed);
  const seed = Number.isFinite(rawSeedNum) && rawSeedNum > 0
    ? Math.min(4294967295, Math.floor(rawSeedNum))
    : 0;
  const rawVibes = Array.isArray(raw.vibes) ? raw.vibes : [];
  const vibes = [];
  const seenVibeIds = new Set();
  for (let i = 0; i < rawVibes.length && vibes.length < MAX_VIBES_PER_PLAN; i += 1) {
    const vItem = sanitizePlanVibeItem(rawVibes[i], i);
    if (!vItem || seenVibeIds.has(vItem.id)) continue;
    seenVibeIds.add(vItem.id);
    vibes.push(vItem);
  }
  return {
    id,
    name,
    endpointId,
    model,
    artistMode,
    baibaiArtistId: clampString(String(raw.baibaiArtistId || ''), 80, ''),
    baibaiArtistSnapshot: sanitizeBaiBaiArtistSnapshot(raw.baibaiArtistSnapshot),
    customArtistPrompt: clampString(redactSecretStrings(raw.customArtistPrompt || ''), 2000, ''),
    customQuality: clampString(redactSecretStrings(raw.customQuality || ''), 1000, ''),
    customNegative: clampString(redactSecretStrings(raw.customNegative || ''), 2000, ''),
    vibes,
    normalizeVibeStrength: raw.normalizeVibeStrength !== false,
    sampler,
    noiseSchedule,
    steps,
    scale,
    cfgRescale,
    seed,
    varietyBoost: Boolean(raw.varietyBoost),
    squareSize: sanitizeNaiSizeString(raw.squareSize, '1024x1024'),
    portraitSize: sanitizeNaiSizeString(raw.portraitSize, '832x1216'),
    landscapeSize: sanitizeNaiSizeString(raw.landscapeSize, '1216x832'),
  };
}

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
    avatarPlanId: 'follow_baibai',
    socialPlanId: 'follow_baibai',
    livePlanId: 'follow_baibai',
    naiEndpoints: createDefaultNaiEndpoints(),
    plans: [],
    avatarArtistId: 'follow_plugin',
    socialArtistId: 'follow_plugin',
    liveArtistId: 'follow_plugin',
    customArtistPresets: [],
  };
}

export function sanitizeCameraConfig(raw) {
  const defaults = createDefaultCameraConfig();
  if (!isPlainObject(raw)) return defaults;

  // 1. NAI Endpoints (always ensure official endpoint is first; zero API keys allowed here)
  const rawEps = Array.isArray(raw.naiEndpoints) ? raw.naiEndpoints : [];
  const endpoints = [];
  const seenEpIds = new Set();
  const rawOfficial = rawEps.find((e) => isPlainObject(e) && e.id === 'nai_official');
  const officialEp = sanitizeNaiEndpoint(rawOfficial || defaults.naiEndpoints[0], 0);
  endpoints.push(officialEp);
  seenEpIds.add(officialEp.id);
  for (let i = 0; i < rawEps.length && endpoints.length < MAX_NAI_ENDPOINTS; i += 1) {
    const ep = sanitizeNaiEndpoint(rawEps[i], i);
    if (!ep || seenEpIds.has(ep.id)) continue;
    seenEpIds.add(ep.id);
    endpoints.push(ep);
  }

  // 2. Self-built Image Plans
  const rawPlans = Array.isArray(raw.plans) ? raw.plans : [];
  const plans = [];
  const seenPlanIds = new Set();
  for (let i = 0; i < rawPlans.length && plans.length < MAX_IMAGE_PLANS; i += 1) {
    const plan = sanitizeImagePlan(rawPlans[i], i, seenEpIds);
    if (!plan || seenPlanIds.has(plan.id)) continue;
    seenPlanIds.add(plan.id);
    plans.push(plan);
  }

  // 3. Legacy custom artist presets (preserved for backwards compatibility & custom-mode quick fill)
  const rawList = Array.isArray(raw.customArtistPresets) ? raw.customArtistPresets : [];
  const customArtistPresets = [];
  const seenIds = new Set();
  for (let i = 0; i < rawList.length && customArtistPresets.length < MAX_CUSTOM_ARTIST_PRESETS; i += 1) {
    const item = sanitizeArtistPresetItem(rawList[i], i, 'custom');
    if (!item || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    customArtistPresets.push(item);
  }

  const rawAvPlan = clampString(String(raw.avatarPlanId || 'follow_baibai'), 80, 'follow_baibai') || 'follow_baibai';
  const rawSocPlan = clampString(String(raw.socialPlanId || 'follow_baibai'), 80, 'follow_baibai') || 'follow_baibai';
  const rawLivePlan = clampString(String(raw.livePlanId || 'follow_baibai'), 80, 'follow_baibai') || 'follow_baibai';
  const avatarPlanId = (rawAvPlan === 'follow_baibai' || seenPlanIds.has(rawAvPlan)) ? rawAvPlan : 'follow_baibai';
  const socialPlanId = (rawSocPlan === 'follow_baibai' || seenPlanIds.has(rawSocPlan)) ? rawSocPlan : 'follow_baibai';
  const livePlanId = (rawLivePlan === 'follow_baibai' || seenPlanIds.has(rawLivePlan)) ? rawLivePlan : 'follow_baibai';

  return {
    channel: VALID_IMAGE_CHANNELS.has(raw.channel) ? raw.channel : defaults.channel,
    compressionMode: VALID_COMPRESSION_MODES.has(raw.compressionMode) ? raw.compressionMode : defaults.compressionMode,
    avatarStyleMode: VALID_AVATAR_STYLE_MODES.has(raw.avatarStyleMode) ? raw.avatarStyleMode : defaults.avatarStyleMode,
    avatarPlanId,
    socialPlanId,
    livePlanId,
    naiEndpoints: endpoints,
    plans,
    avatarArtistId: clampString(raw.avatarArtistId, 100, 'follow_plugin') || 'follow_plugin',
    socialArtistId: clampString(raw.socialArtistId, 100, 'follow_plugin') || 'follow_plugin',
    liveArtistId: clampString(raw.liveArtistId, 100, 'follow_plugin') || 'follow_plugin',
    customArtistPresets,
  };
}

export function resolveActiveImagePlan(cameraConfig, slot = 'social') {
  const cfg = sanitizeCameraConfig(cameraConfig);
  const planId = slot === 'avatar'
    ? cfg.avatarPlanId
    : (slot === 'live' ? cfg.livePlanId : cfg.socialPlanId);
  if (!planId || planId === 'follow_baibai') {
    return { mode: 'follow_baibai', planId: 'follow_baibai', plan: null, endpoint: null };
  }
  const plan = cfg.plans.find((p) => p.id === planId) || null;
  if (!plan) {
    return { mode: 'follow_baibai', planId: 'follow_baibai', plan: null, endpoint: null };
  }
  const endpoint = cfg.naiEndpoints.find((ep) => ep.id === plan.endpointId) || cfg.naiEndpoints[0] || createDefaultNaiEndpoints()[0];
  return { mode: 'direct_nai', planId: plan.id, plan, endpoint };
}

export function resolvePlanArtistTerms(plan, baibaiArtistLib = null) {
  if (!isPlainObject(plan) || plan.artistMode === 'none') {
    return { name: '不加画师串', prompt: '', quality: '', negative: '', usedSnapshot: false, source: 'none' };
  }
  if (plan.artistMode === 'custom') {
    return {
      name: '自定义画师串',
      prompt: String(plan.customArtistPrompt || '').trim(),
      quality: String(plan.customQuality || '').trim(),
      negative: String(plan.customNegative || '').trim(),
      usedSnapshot: false,
      source: 'custom',
    };
  }
  // artistMode === 'baibai_ref': prefer live BaiBai artist preset by ID, fallback to saved snapshot
  const liveList = Array.isArray(baibaiArtistLib?.artistPresets) ? baibaiArtistLib.artistPresets : [];
  const refId = String(plan.baibaiArtistId || '').trim();
  const liveHit = refId ? liveList.find((a) => a && a.id === refId) : null;
  if (liveHit) {
    return {
      name: liveHit.name || '柏宝绘画师串',
      prompt: String(liveHit.prompt || '').trim(),
      quality: String(liveHit.quality || '').trim(),
      negative: String(liveHit.negative || '').trim(),
      usedSnapshot: false,
      source: 'baibai_live',
    };
  }
  const snap = isPlainObject(plan.baibaiArtistSnapshot) ? plan.baibaiArtistSnapshot : {};
  return {
    name: snap.name || (refId ? '柏宝绘画师串（快照）' : '未选画师串'),
    prompt: String(snap.prompt || '').trim(),
    quality: String(snap.quality || '').trim(),
    negative: String(snap.negative || '').trim(),
    usedSnapshot: Boolean(snap.prompt || snap.quality || snap.negative || snap.name),
    source: 'baibai_snapshot',
  };
}

/* -------------------------------------------------------------------------- *
 * 1b. Chat-Scoped Appearance Anchor Book Helpers
 * -------------------------------------------------------------------------- */

export function normalizeAppearanceKey(rawKey) {
  let s = clampString(String(rawKey || ''), 100, '').replace(/\s+/g, ' ').toLowerCase();
  if (!s) return '';
  if (s === '__self__') return '__self__';
  if (s === '__weibo_alt__' || s === '__x_priv__' || s === '__forum_self__' || s === '__live_self__') {
    return '';
  }
  if (s.startsWith('name:') || s.startsWith('char:')) {
    s = s.slice(s.indexOf(':') + 1).trim();
  }
  return s.slice(0, 80);
}

export function sanitizeChatAppearancesMap(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= MAX_APPEARANCES_PER_CHAT) break;
    if (!isPlainObject(v)) continue;
    const cleanKey = normalizeAppearanceKey(k || v.name || '');
    if (!cleanKey) continue;
    const tag = clampString(redactSecretStrings(v.tag || ''), 1500, '');
    const nl = clampString(redactSecretStrings(v.nl || ''), 1500, '');
    if (!tag && !nl) continue;
    const name = clampString(redactSecretStrings(v.name || ''), 80, '') || (cleanKey === '__self__' ? '玩家' : cleanKey);
    const source = v.source === 'auto' ? 'auto' : 'manual';
    const updatedAt = Number.isFinite(Number(v.updatedAt)) && Number(v.updatedAt) > 0
      ? Math.round(Number(v.updatedAt))
      : 0;
    out[cleanKey] = { name, tag, nl, source, updatedAt };
    count += 1;
  }
  return out;
}

export function findChatAppearanceEntry(appearancesMap, nameCandidates = [], { isSelf = false, userName = '' } = {}) {
  if (!isPlainObject(appearancesMap)) return null;
  const cands = [];
  const pushCand = (raw) => {
    const ck = normalizeAppearanceKey(raw);
    if (ck && !cands.includes(ck)) cands.push(ck);
  };
  if (isSelf) {
    pushCand('__self__');
    if (userName) pushCand(userName);
  }
  const rawList = Array.isArray(nameCandidates) ? nameCandidates : [nameCandidates];
  const userNorm = userName ? normalizeAppearanceKey(userName) : '';
  for (const item of rawList) {
    const ck = normalizeAppearanceKey(item);
    if (ck) {
      pushCand(ck);
      if (userNorm && ck === userNorm) pushCand('__self__');
    }
  }
  if (cands.length === 0) return null;

  // 1. Direct normalized key match
  for (const ck of cands) {
    const entry = appearancesMap[ck];
    if (isPlainObject(entry) && (entry.tag || entry.nl)) {
      return { key: ck, entry };
    }
  }
  // 2. Match against stored entry.name
  const entries = Object.entries(appearancesMap);
  for (const ck of cands) {
    if (ck === '__self__') continue;
    for (const [k, entry] of entries) {
      if (!isPlainObject(entry) || (!entry.tag && !entry.nl)) continue;
      const en = normalizeAppearanceKey(entry.name || '');
      if (en && en === ck) return { key: k, entry };
    }
  }
  return null;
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
      vibes: [],
      plans: [],
      activePlanId: '',
      activePlanName: '',
      activePlanModel: '',
      activeArtistId: '',
      activeArtistName: '',
      activeArtistPrompt: '',
      activeArtistQuality: '',
      activeArtistNegative: '',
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

  const rawVibes = Array.isArray(nai.vibes) ? nai.vibes : [];
  const vibes = [];
  const seenVibeIds = new Set();
  for (let i = 0; i < rawVibes.length && vibes.length < 100; i += 1) {
    const rv = rawVibes[i];
    if (!isPlainObject(rv)) continue;
    const dataPath = clampString(String(rv.dataPath || ''), 500, '');
    if (!dataPath) continue;
    const vid = clampString(String(rv.id || `bbi_vibe_${i}`), 100, `bbi_vibe_${i}`);
    if (seenVibeIds.has(vid)) continue;
    seenVibeIds.add(vid);
    const rawThumb = clampString(String(rv.thumbnailPath || ''), 64000, '');
    const thumbDisplay = rawThumb
      ? (sanitizeGeneratedImageUrl(toDisplayImageUrl(rawThumb) || rawThumb, { maxDataLen: 64000 }))
      : '';
    vibes.push({
      id: vid,
      name: clampString(redactSecretStrings(rv.name || `柏宝绘 Vibe ${i + 1}`), 80, `柏宝绘 Vibe ${i + 1}`),
      dataPath,
      thumbnailPath: thumbDisplay,
      modelKeys: Array.isArray(rv.modelKeys)
        ? rv.modelKeys.map((k) => clampString(String(k || ''), 40, '')).filter(Boolean).slice(0, 12)
        : [],
      hasImage: Boolean(rv.hasImage),
      strength: clampVibeStrength(rv.strength, DEFAULT_VIBE_STRENGTH),
      infoExtracted: clampVibeInfoExtracted(
        rv.infoExtracted ?? rv.informationExtracted ?? rv.information_extracted,
        DEFAULT_VIBE_INFO_EXTRACTED
      ),
      group: clampString(redactSecretStrings(rv.group || ''), 60, ''),
    });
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
    available: artistPresets.length > 0 || plans.length > 0 || vibes.length > 0,
    artistPresets,
    vibes,
    plans,
    activePlanId,
    activePlanName: activePlan?.name || '',
    activePlanModel: activePlan?.model || '',
    activeArtistId,
    activeArtistName: activeArtist?.name || '',
    activeArtistPrompt: activeArtist?.prompt || '',
    activeArtistQuality: activeArtist?.quality || '',
    activeArtistNegative: activeArtist?.negative || '',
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

  const basePromptNorm = normalizePromptCompare(basePrompt);
  const baseNegNorm = normalizePromptCompare(baseNegative);

  const promptParts = [];
  if (chosen.prompt && !isDuplicateOfActivePlugin && !(chosenPromptNorm && basePromptNorm.includes(chosenPromptNorm))) {
    promptParts.push(chosen.prompt.replace(/,\s*$/, '').trim());
  }
  if (basePrompt) {
    promptParts.push(basePrompt.replace(/^,\s*|,\s*$/g, '').trim());
  }
  if (chosen.quality && !isDuplicateOfActivePlugin) {
    const qClean = chosen.quality.replace(/^,\s*|,\s*$/g, '').trim();
    if (qClean && !basePromptNorm.includes(normalizePromptCompare(qClean))) {
      promptParts.push(qClean);
    }
  }

  const negParts = [];
  if (chosen.negative && !isDuplicateOfActivePlugin) {
    const cn = chosen.negative.replace(/^,\s*|,\s*$/g, '').trim();
    if (cn && !baseNegNorm.includes(normalizePromptCompare(cn))) {
      negParts.push(cn);
    }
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

/* -------------------------------------------------------------------------- *
 * 1c. Direct NovelAI V4.5 / V5 Generation Engine & Zero-Dep ZIP PNG Unpacker
 * -------------------------------------------------------------------------- */

function runNaiEndpointSerialized(endpointId, taskFn) {
  const key = String(endpointId || 'nai_official');
  const prev = naiEndpointQueueTails.get(key) || Promise.resolve();
  const next = prev.then(taskFn, taskFn);
  naiEndpointQueueTails.set(key, next.catch(() => {}));
  return next;
}

export function normalizeNaiGenerateUrl(rawUrl) {
  const clean = sanitizeNaiEndpointUrl(rawUrl) || 'https://image.novelai.net';
  if (/\/ai\/generate-image$/i.test(clean)) return clean;
  if (/\/ai$/i.test(clean)) return `${clean}/generate-image`;
  return `${clean}/ai/generate-image`;
}

export function normalizeNaiEncodeVibeUrl(rawUrl) {
  const clean = sanitizeNaiEndpointUrl(rawUrl) || 'https://image.novelai.net';
  if (/\/ai\/encode-vibe$/i.test(clean)) return clean;
  const base = clean
    .replace(/\/ai\/generate-image$/i, '')
    .replace(/\/generate-image$/i, '')
    .replace(/\/ai$/i, '');
  return `${base || 'https://image.novelai.net'}/ai/encode-vibe`;
}

/* -------------------------------------------------------------------------- *
 * 1c-bis. Local Vibe Vault (IndexedDB + Memory Fallback), .naiv4vibe Parser
 *         & On-Demand `/ai/encode-vibe` Persistent Cache
 * -------------------------------------------------------------------------- */

const memoryVibeVault = new Map();
const vibeVaultDbPromises = new WeakMap();

function stripDataUrlBase64Prefix(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const commaIdx = s.indexOf(',');
  const payload = (/^data:/i.test(s) && commaIdx >= 0) ? s.slice(commaIdx + 1) : s;
  const clean = payload.replace(/\s+/g, '');
  return /^[A-Za-z0-9+/=]+$/.test(clean) ? clean : '';
}

function detectBase64ImageMime(b64) {
  if (typeof b64 !== 'string' || !b64) return 'image/png';
  if (b64.startsWith('/9j/')) return 'image/jpeg';
  if (b64.startsWith('UklGR')) return 'image/webp';
  if (b64.startsWith('R0lGOD')) return 'image/gif';
  return 'image/png';
}

function makeVibeEncodingCacheKey(modelKey, infoExtracted) {
  const mk = clampString(String(modelKey || 'v4-5full'), 40, 'v4-5full') || 'v4-5full';
  const info = clampVibeInfoExtracted(infoExtracted, DEFAULT_VIBE_INFO_EXTRACTED);
  return `${mk}@${info}`;
}

function sanitizeVibeVaultRecord(raw, fallbackId = '') {
  if (!isPlainObject(raw)) return null;
  const id = clampString(String(raw.id || fallbackId || ''), 80, '');
  if (!id) return null;
  const imageBase64 = stripDataUrlBase64Prefix(raw.imageBase64 || raw.image || '');
  const rawThumb = typeof (raw.thumbUrl || raw.thumbnail) === 'string'
    ? String(raw.thumbUrl || raw.thumbnail).trim()
    : '';
  const thumbCandidate = (rawThumb && !/^data:/i.test(rawThumb) && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawThumb) && !rawThumb.startsWith('/'))
    ? (() => {
        const cleanB64 = stripDataUrlBase64Prefix(rawThumb);
        return cleanB64 ? `data:${detectBase64ImageMime(cleanB64)};base64,${cleanB64}` : '';
      })()
    : rawThumb;
  const thumbUrl = sanitizeGeneratedImageUrl(thumbCandidate, { maxDataLen: 64000 });
  const encodings = {};
  if (isPlainObject(raw.encodings)) {
    for (const [rawKey, entry] of Object.entries(raw.encodings)) {
      if (!isPlainObject(entry)) continue;
      const encStr = stripDataUrlBase64Prefix(entry.encoding || '');
      if (!encStr) continue;
      const modelKey = clampString(String(entry.modelKey || String(rawKey).split('@')[0] || ''), 40, '');
      if (!modelKey) continue;
      const infoExtracted = clampVibeInfoExtracted(
        entry.infoExtracted ?? (String(rawKey).includes('@') ? String(rawKey).split('@')[1] : undefined),
        DEFAULT_VIBE_INFO_EXTRACTED
      );
      const normKey = makeVibeEncodingCacheKey(modelKey, infoExtracted);
      encodings[normKey] = {
        encoding: encStr,
        modelKey,
        infoExtracted,
      };
    }
  }
  return {
    id,
    imageBase64,
    thumbUrl,
    encodings,
    updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Math.round(Number(raw.updatedAt)) : Date.now(),
  };
}

function openVibeVaultIndexedDb(idbFactory = globalThis.indexedDB) {
  if (!idbFactory || typeof idbFactory.open !== 'function') return Promise.resolve(null);
  const existing = vibeVaultDbPromises.get(idbFactory);
  if (existing) return existing;
  const promise = new Promise((resolve) => {
    try {
      const req = idbFactory.open(VIBE_VAULT_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (db && !db.objectStoreNames.contains(VIBE_VAULT_STORE_NAME)) {
          db.createObjectStore(VIBE_VAULT_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => {
        vibeVaultDbPromises.delete(idbFactory);
        resolve(null);
      };
      req.onblocked = () => {
        vibeVaultDbPromises.delete(idbFactory);
        resolve(null);
      };
    } catch {
      vibeVaultDbPromises.delete(idbFactory);
      resolve(null);
    }
  });
  vibeVaultDbPromises.set(idbFactory, promise);
  return promise;
}

export async function saveVibeVaultRecord(vibeId, record, { idbFactory = globalThis.indexedDB } = {}) {
  const clean = sanitizeVibeVaultRecord(record, vibeId);
  if (!clean) return false;
  memoryVibeVault.set(clean.id, clean);
  const db = await openVibeVaultIndexedDb(idbFactory);
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VIBE_VAULT_STORE_NAME, 'readwrite');
      const req = tx.objectStore(VIBE_VAULT_STORE_NAME).put(clean, clean.id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(true);
    } catch {
      resolve(true);
    }
  });
}

export async function loadVibeVaultRecord(vibeId, { idbFactory = globalThis.indexedDB } = {}) {
  const id = clampString(String(vibeId || ''), 80, '');
  if (!id) return null;
  if (memoryVibeVault.has(id)) {
    return memoryVibeVault.get(id) || null;
  }
  const db = await openVibeVaultIndexedDb(idbFactory);
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VIBE_VAULT_STORE_NAME, 'readonly');
      const req = tx.objectStore(VIBE_VAULT_STORE_NAME).get(id);
      req.onsuccess = () => {
        const clean = sanitizeVibeVaultRecord(req.result, id);
        if (clean) memoryVibeVault.set(id, clean);
        resolve(clean);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteVibeVaultRecord(vibeId, { idbFactory = globalThis.indexedDB } = {}) {
  const id = clampString(String(vibeId || ''), 80, '');
  if (!id) return false;
  memoryVibeVault.delete(id);
  const db = await openVibeVaultIndexedDb(idbFactory);
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VIBE_VAULT_STORE_NAME, 'readwrite');
      const req = tx.objectStore(VIBE_VAULT_STORE_NAME).delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export function clearMemoryVibeVaultForTest() {
  memoryVibeVault.clear();
}

/**
 * Computes Vault-owned Vibe IDs (`cp_vibe_*`) referenced in `prevCameraConfig.plans`
 * that are no longer referenced by ANY plan in `nextCameraConfig.plans`.
 * Never marks an ID as orphaned if another plan (e.g. a duplicated plan) still references it.
 */
export function collectOrphanedVibeIds(prevCameraConfig, nextCameraConfig) {
  const prevPlans = Array.isArray(prevCameraConfig?.plans) ? prevCameraConfig.plans : [];
  const nextPlans = Array.isArray(nextCameraConfig?.plans) ? nextCameraConfig.plans : [];
  const nextIds = new Set();
  for (const plan of nextPlans) {
    if (!isPlainObject(plan) || !Array.isArray(plan.vibes)) continue;
    for (const v of plan.vibes) {
      const vid = clampString(String(v?.id || ''), 80, '');
      if (vid) nextIds.add(vid);
    }
  }
  const orphaned = [];
  const seen = new Set();
  for (const plan of prevPlans) {
    if (!isPlainObject(plan) || !Array.isArray(plan.vibes)) continue;
    for (const v of plan.vibes) {
      const vid = clampString(String(v?.id || ''), 80, '');
      if (!vid || !vid.startsWith('cp_vibe_') || nextIds.has(vid) || seen.has(vid)) continue;
      seen.add(vid);
      orphaned.push(vid);
    }
  }
  return orphaned;
}

function parseSingleNaiVibeObject(obj, fallbackName = '导入的 Vibe', idx = 0) {
  if (!isPlainObject(obj)) return null;
  if (obj.identifier && obj.identifier !== 'novelai-vibe-transfer') {
    return null;
  }
  const encodings = {};
  const modelKeys = [];
  const rawImportInfo = obj?.importInfo?.information_extracted;
  const hasExplicitImportInfo = (
    rawImportInfo !== null
    && rawImportInfo !== undefined
    && typeof rawImportInfo !== 'boolean'
    && String(rawImportInfo).trim() !== ''
    && Number.isFinite(Number(rawImportInfo))
  );
  let defaultInfo = hasExplicitImportInfo
    ? clampVibeInfoExtracted(rawImportInfo, DEFAULT_VIBE_INFO_EXTRACTED)
    : DEFAULT_VIBE_INFO_EXTRACTED;
  let foundDefaultInfo = hasExplicitImportInfo;

  if (isPlainObject(obj.encodings)) {
    for (const [rawModelKey, group] of Object.entries(obj.encodings)) {
      const mk = clampString(String(rawModelKey || ''), 40, '');
      if (!mk || !isPlainObject(group)) continue;
      const entries = typeof group.encoding === 'string' ? [group] : Object.values(group);
      for (const entry of entries) {
        if (!isPlainObject(entry)) continue;
        const encStr = stripDataUrlBase64Prefix(entry.encoding || '');
        if (!encStr) continue;
        const rawEntryInfo = entry?.params?.information_extracted
          ?? entry?.information_extracted
          ?? entry?.infoExtracted;
        const infoVal = clampVibeInfoExtracted(
          rawEntryInfo,
          hasExplicitImportInfo ? defaultInfo : DEFAULT_VIBE_INFO_EXTRACTED
        );
        if (!foundDefaultInfo) {
          defaultInfo = infoVal;
          foundDefaultInfo = true;
        }
        encodings[makeVibeEncodingCacheKey(mk, infoVal)] = {
          encoding: encStr,
          modelKey: mk,
          infoExtracted: infoVal,
        };
        if (!modelKeys.includes(mk) && modelKeys.length < 12) {
          modelKeys.push(mk);
        }
      }
    }
  }

  const rawImageField = typeof obj.image === 'string' ? obj.image.trim() : '';
  const safeImageDataUrl = rawImageField && /^data:/i.test(rawImageField)
    ? sanitizeGeneratedImageUrl(rawImageField, { maxDataLen: 20000000 })
    : '';
  const imageBase64 = rawImageField
    ? (/^data:/i.test(rawImageField)
        ? (safeImageDataUrl ? stripDataUrlBase64Prefix(safeImageDataUrl) : '')
        : (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawImageField) ? stripDataUrlBase64Prefix(rawImageField) : ''))
    : '';
  if (Object.keys(encodings).length === 0 && !imageBase64) {
    return null;
  }

  let rawThumb = '';
  if (typeof obj.thumbnail === 'string' && obj.thumbnail.trim()) {
    const trimmedThumb = obj.thumbnail.trim();
    if (/^data:image\//i.test(trimmedThumb)) {
      rawThumb = trimmedThumb;
    } else if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmedThumb)) {
      const cleanThumbB64 = stripDataUrlBase64Prefix(trimmedThumb);
      if (cleanThumbB64) {
        rawThumb = `data:${detectBase64ImageMime(cleanThumbB64)};base64,${cleanThumbB64}`;
      }
    }
  }
  let thumbUrl = sanitizeGeneratedImageUrl(rawThumb, { maxDataLen: 64000 });
  if (!thumbUrl && imageBase64 && imageBase64.length <= 60000) {
    thumbUrl = sanitizeGeneratedImageUrl(
      `data:${detectBase64ImageMime(imageBase64)};base64,${imageBase64}`,
      { maxDataLen: 64000 }
    );
  }
  const id = `cp_vibe_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
  const name = clampString(redactSecretStrings(obj.name || fallbackName), 80, fallbackName) || fallbackName;
  const strength = clampVibeStrength(obj?.importInfo?.strength, DEFAULT_VIBE_STRENGTH);

  const meta = sanitizePlanVibeItem({
    id,
    name,
    enabled: true,
    strength,
    infoExtracted: defaultInfo,
    sourceType: Object.keys(encodings).length > 0 ? 'naiv4vibe' : 'image',
    modelKeys,
    hasImage: Boolean(imageBase64),
    thumbUrl,
  }, idx);

  const vaultRecord = sanitizeVibeVaultRecord({
    id,
    imageBase64,
    thumbUrl,
    encodings,
    updatedAt: Date.now(),
  }, id);

  if (!meta || !vaultRecord) return null;
  return { meta, vaultRecord };
}

/**
 * Parses `.naiv4vibe` or `.naiv4vibebundle` JSON text into sanitized plan vibe metadata + vault records.
 */
export function parseNaiVibeFileJson(jsonText, fileName = '') {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, items: [], error: 'Vibe 文件内容为空' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      items: [],
      error: `Vibe 文件 JSON 解析失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
  const cleanBaseName = clampString(
    String(fileName || '').replace(/\.(naiv4vibebundle|naiv4vibe|json)$/i, ''),
    60,
    '导入的 Vibe'
  ) || '导入的 Vibe';

  const rawList = isPlainObject(parsed) && Array.isArray(parsed.vibes)
    ? parsed.vibes
    : (Array.isArray(parsed) ? parsed : [parsed]);

  const items = [];
  for (let i = 0; i < rawList.length && items.length < MAX_VIBES_PER_PLAN; i += 1) {
    const fallback = rawList.length > 1 ? `${cleanBaseName} #${i + 1}` : cleanBaseName;
    const item = parseSingleNaiVibeObject(rawList[i], fallback, i);
    if (item) items.push(item);
  }

  if (items.length === 0) {
    return {
      ok: false,
      items: [],
      error: '未识别到有效的 NovelAI Vibe 数据（需为官方 .naiv4vibe 或 .naiv4vibebundle 格式）',
    };
  }
  return { ok: true, items, error: null };
}

export async function importNaiVibeFileToVault(jsonText, fileName = '', opts = {}) {
  const parsed = parseNaiVibeFileJson(jsonText, fileName);
  if (!parsed.ok) {
    return { ok: false, vibes: [], error: parsed.error };
  }
  const vibes = [];
  for (const item of parsed.items) {
    await saveVibeVaultRecord(item.meta.id, item.vaultRecord, opts);
    vibes.push(item.meta);
  }
  return { ok: true, vibes, error: null };
}

export async function importReferenceImageDataUrlToVault({
  dataUrl = '',
  thumbUrl = '',
  fileName = '',
  strength = DEFAULT_VIBE_STRENGTH,
  infoExtracted = DEFAULT_VIBE_INFO_EXTRACTED,
  idbFactory = globalThis.indexedDB,
} = {}) {
  const trimmedInput = String(dataUrl || '').trim();
  const safeFullUrl = sanitizeGeneratedImageUrl(trimmedInput, { maxDataLen: 20000000 });
  let imageBase64 = '';
  if (safeFullUrl && safeFullUrl.startsWith('data:image/')) {
    imageBase64 = stripDataUrlBase64Prefix(safeFullUrl);
  } else if (trimmedInput && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmedInput)) {
    imageBase64 = stripDataUrlBase64Prefix(trimmedInput);
  }
  if (!imageBase64 || imageBase64.length < 32) {
    return { ok: false, vibe: null, error: '参考图数据无效或图片格式不受支持' };
  }
  const cleanName = clampString(
    redactSecretStrings(String(fileName || '').replace(/\.(png|jpe?g|webp|gif)$/i, '')),
    60,
    '参考图 Vibe'
  ) || '参考图 Vibe';
  const id = `cp_vibe_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const safeThumb = sanitizeGeneratedImageUrl(thumbUrl, { maxDataLen: 64000 })
    || (safeFullUrl && safeFullUrl.startsWith('data:image/') && safeFullUrl.length <= 64000
      ? safeFullUrl
      : (imageBase64.length <= 60000
        ? sanitizeGeneratedImageUrl(`data:${detectBase64ImageMime(imageBase64)};base64,${imageBase64}`, { maxDataLen: 64000 })
        : ''));
  const meta = sanitizePlanVibeItem({
    id,
    name: cleanName,
    enabled: true,
    strength,
    infoExtracted,
    sourceType: 'image',
    modelKeys: [],
    hasImage: true,
    thumbUrl: safeThumb,
  }, 0);
  const vaultRecord = sanitizeVibeVaultRecord({
    id,
    imageBase64,
    thumbUrl: safeThumb,
    encodings: {},
    updatedAt: Date.now(),
  }, id);
  await saveVibeVaultRecord(id, vaultRecord, { idbFactory });
  return { ok: true, vibe: meta, error: null };
}

export function createPlanVibeFromBaiBai(bbiVibe, idx = 0) {
  if (!isPlainObject(bbiVibe) || !bbiVibe.dataPath) return null;
  return sanitizePlanVibeItem({
    id: `cp_vibe_bbi_${clampString(String(bbiVibe.id || idx), 48, String(idx))}_${Math.random().toString(36).slice(2, 5)}`,
    name: bbiVibe.name || '柏宝绘 Vibe',
    enabled: true,
    strength: clampVibeStrength(bbiVibe.strength, DEFAULT_VIBE_STRENGTH),
    infoExtracted: clampVibeInfoExtracted(
      bbiVibe.infoExtracted ?? bbiVibe.informationExtracted ?? bbiVibe.information_extracted,
      DEFAULT_VIBE_INFO_EXTRACTED
    ),
    sourceType: 'baibai_ref',
    baibaiVibeId: bbiVibe.id || '',
    baibaiDataPath: bbiVibe.dataPath,
    modelKeys: Array.isArray(bbiVibe.modelKeys) ? bbiVibe.modelKeys : [],
    hasImage: Boolean(bbiVibe.hasImage),
    thumbUrl: bbiVibe.thumbnailPath || bbiVibe.thumbUrl || '',
  }, idx);
}

async function loadBaiBaiExternalVibeRecord(vibeMeta, {
  fetchImpl = globalThis.fetch,
  idbFactory = globalThis.indexedDB,
} = {}) {
  const dataPath = String(vibeMeta?.baibaiDataPath || '').trim();
  if (!dataPath || dataPath.includes('..')) return null;
  let rawData = null;
  if (dataPath.startsWith('idb:')) {
    const key = dataPath.slice('idb:'.length);
    if (key && idbFactory && typeof idbFactory.open === 'function') {
      rawData = await new Promise((resolve) => {
        try {
          const req = idbFactory.open(BAIBAI_VIBE_DB_NAME, 1);
          req.onsuccess = () => {
            const db = req.result;
            if (!db || !db.objectStoreNames.contains(BAIBAI_VIBE_STORE_NAME)) {
              try { db?.close?.(); } catch { /* ignore */ }
              resolve(null);
              return;
            }
            const gReq = db.transaction(BAIBAI_VIBE_STORE_NAME, 'readonly')
              .objectStore(BAIBAI_VIBE_STORE_NAME)
              .get(key);
            gReq.onsuccess = () => {
              const res = gReq.result || null;
              try { db.close?.(); } catch { /* ignore */ }
              resolve(res);
            };
            gReq.onerror = () => {
              try { db.close?.(); } catch { /* ignore */ }
              resolve(null);
            };
          };
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }
  } else if (typeof fetchImpl === 'function') {
    const isSafeLocalPath = /^\/?user\//i.test(dataPath) || /^\/[A-Za-z0-9_.\-\/%+@]+$/.test(dataPath);
    const isSafeHttp = /^https?:\/\/[^\s"'<>\\()]+$/i.test(dataPath);
    if (!isSafeLocalPath && !isSafeHttp) return null;
    const fetchUrl = /^\/?user\//i.test(dataPath)
      ? `/${dataPath.replace(/^\/+/, '')}`
      : dataPath;
    try {
      const resp = await fetchImpl(fetchUrl);
      if (resp && resp.ok) {
        rawData = await resp.json();
      }
    } catch {
      rawData = null;
    }
  }
  if (!isPlainObject(rawData)) return null;
  const encodings = {};
  if (isPlainObject(rawData.encodings)) {
    for (const [mkRaw, group] of Object.entries(rawData.encodings)) {
      const mk = clampString(String(mkRaw || ''), 40, '');
      if (!mk || !isPlainObject(group)) continue;
      const entries = typeof group.encoding === 'string' ? [group] : Object.values(group);
      for (const entry of entries) {
        if (!isPlainObject(entry) || typeof entry.encoding !== 'string') continue;
        const encStr = stripDataUrlBase64Prefix(entry.encoding);
        if (!encStr) continue;
        const infoVal = clampVibeInfoExtracted(
          entry.infoExtracted ?? entry?.params?.information_extracted ?? entry.information_extracted,
          DEFAULT_VIBE_INFO_EXTRACTED
        );
        encodings[makeVibeEncodingCacheKey(mk, infoVal)] = {
          encoding: encStr,
          modelKey: mk,
          infoExtracted: infoVal,
        };
      }
    }
  }
  return sanitizeVibeVaultRecord({
    id: vibeMeta.id,
    imageBase64: stripDataUrlBase64Prefix(rawData.image || ''),
    thumbUrl: vibeMeta.thumbUrl || rawData.thumbnail || '',
    encodings,
    updatedAt: Date.now(),
  }, vibeMeta.id);
}

/**
 * Calls NovelAI `POST /ai/encode-vibe` to encode a raw reference image into a V4/V4.5 Vibe tensor (base64).
 */
export async function encodeNaiVibeImage({
  endpoint = null,
  apiKey = '',
  imageBase64 = '',
  model = 'nai-diffusion-4-5-full',
  infoExtracted = DEFAULT_VIBE_INFO_EXTRACTED,
  fetchImpl = globalThis.fetch,
  signal = undefined,
  maxRetries = 2,
  retryBaseDelayMs = 1500,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('当前环境缺少 fetch 接口，无法编码 Vibe 参考图');
  }
  const cleanB64 = stripDataUrlBase64Prefix(imageBase64);
  if (!cleanB64) {
    throw new Error('Vibe 参考图缺少有效的图像 Base64 数据');
  }
  const safeEp = sanitizeNaiEndpoint(endpoint || createDefaultNaiEndpoints()[0], 0) || createDefaultNaiEndpoints()[0];
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error(`未配置接入点「${safeEp.name}」的 NovelAI API Key，无法编码 Vibe 参考图`);
  }
  const targetUrl = normalizeNaiEncodeVibeUrl(safeEp.url);
  const safeInfo = clampVibeInfoExtracted(infoExtracted, DEFAULT_VIBE_INFO_EXTRACTED);
  const cleanModel = clampString(String(model || 'nai-diffusion-4-5-full'), 80, 'nai-diffusion-4-5-full') || 'nai-diffusion-4-5-full';
  if (!naiSupportsVibeTransfer(cleanModel)) {
    throw new Error(`模型「${cleanModel}」不支持 NovelAI Vibe Transfer 编码`);
  }
  const safeModel = cleanModel;

  const totalAttempts = Math.max(1, Math.min(4, (Number(maxRetries) || 0) + 1));
  for (let attempt = 0; attempt < totalAttempts; attempt += 1) {
    if (signal?.aborted) {
      throw new Error('生图请求已取消');
    }
    let resp;
    try {
      resp = await fetchImpl(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cleanKey}`,
        },
        body: JSON.stringify({
          image: cleanB64,
          information_extracted: safeInfo,
          model: safeModel,
        }),
        signal,
      });
    } catch (err) {
      if (signal?.aborted || err?.name === 'AbortError') {
        throw new Error('生图请求已取消');
      }
      throw new Error(`Vibe 编码请求失败：${redactSecretStrings(err instanceof Error ? err.message : String(err))}`);
    }

    if (resp.status === 429 && attempt < totalAttempts - 1) {
      const retryHdr = resp.headers && typeof resp.headers.get === 'function'
        ? resp.headers.get('retry-after')
        : '';
      const waitMs = parseRetryAfterMs(retryHdr, retryBaseDelayMs * (attempt + 1));
      await sleepWithAbort(waitMs, signal);
      continue;
    }

    if (!resp.ok) {
      let errDetail = '';
      try {
        errDetail = redactSecretStrings(await resp.text()).slice(0, 200);
      } catch {
        errDetail = '';
      }
      if (resp.status === 401) {
        throw new Error(`Vibe 编码失败：NovelAI API Key 无效 (HTTP 401)${errDetail ? `：${errDetail}` : ''}`);
      }
      if (resp.status === 402) {
        throw new Error(`Vibe 编码失败：Anlas 余额不足或订阅受限 (HTTP 402)${errDetail ? `：${errDetail}` : ''}`);
      }
      throw new Error(`Vibe 编码失败 (HTTP ${resp.status})${errDetail ? `：${errDetail}` : ''}`);
    }

    const ct = resp.headers && typeof resp.headers.get === 'function'
      ? String(resp.headers.get('content-type') || '').toLowerCase()
      : '';
    if (ct.includes('application/json')) {
      try {
        const json = await resp.json();
        const jsonEnc = stripDataUrlBase64Prefix(json?.encoding || json?.data || '');
        if (jsonEnc && jsonEnc.length >= 64) {
          return jsonEnc;
        }
      } catch {
        throw new Error('Vibe 编码返回了无法解析的 JSON 响应');
      }
      throw new Error('Vibe 编码返回的 JSON 缺少有效的 encoding 数据');
    }

    const bytes = new Uint8Array(await resp.arrayBuffer());
    if (bytes.length < 64) {
      throw new Error(`Vibe 编码返回数据异常（仅 ${bytes.length} 字节）`);
    }
    return uint8ArrayToBase64(bytes);
  }
  throw new Error('Vibe 编码失败（已达最大重试次数）');
}

/**
 * Resolves all active Vibes on a plan for the target model, hitting persistent Vibe Vault cache first
 * and only calling `/ai/encode-vibe` once when a raw reference image lacks an encoding for `(modelKey, infoExtracted)`.
 */
export async function resolveEncodedVibesForPlan({
  plan = null,
  endpoint = null,
  apiKey = '',
  fetchImpl = globalThis.fetch,
  idbFactory = globalThis.indexedDB,
  signal = undefined,
  onProgress = undefined,
  retryBaseDelayMs = 1500,
} = {}) {
  const safePlan = sanitizeImagePlan(plan || createDefaultImagePlan(), 0) || createDefaultImagePlan();
  const activeVibes = (Array.isArray(safePlan.vibes) ? safePlan.vibes : []).filter((v) => v && v.enabled !== false);
  if (activeVibes.length === 0) {
    return { resolvedVibes: [], skippedVibes: [] };
  }
  if (!naiSupportsVibeTransfer(safePlan.model)) {
    return {
      resolvedVibes: [],
      skippedVibes: activeVibes.map((v) => ({ id: v.id, name: v.name, reason: 'unsupported_model' })),
    };
  }

  const modelKey = getNaiVibeModelKey(safePlan.model);
  const resolvedVibes = [];
  const skippedVibes = [];

  for (const vibe of activeVibes) {
    if (signal?.aborted) {
      throw new Error('生图请求已取消');
    }
    const targetInfo = clampVibeInfoExtracted(vibe.infoExtracted, DEFAULT_VIBE_INFO_EXTRACTED);
    const exactKey = makeVibeEncodingCacheKey(modelKey, targetInfo);

    let record = await loadVibeVaultRecord(vibe.id, { idbFactory });
    if ((!record || (!record.encodings[exactKey] && !record.imageBase64)) && vibe.sourceType === 'baibai_ref' && vibe.baibaiDataPath) {
      const bbiRec = await loadBaiBaiExternalVibeRecord(vibe, { fetchImpl, idbFactory });
      if (bbiRec) {
        record = {
          id: vibe.id,
          imageBase64: record?.imageBase64 || bbiRec.imageBase64 || '',
          thumbUrl: record?.thumbUrl || bbiRec.thumbUrl || vibe.thumbUrl || '',
          encodings: { ...(bbiRec.encodings || {}), ...(record?.encodings || {}) },
          updatedAt: Date.now(),
        };
        await saveVibeVaultRecord(vibe.id, record, { idbFactory });
      }
    }

    let encodingStr = record?.encodings?.[exactKey]?.encoding || '';

    // If no exact (modelKey, infoExtracted) hit and no raw image exists to re-encode (e.g. pure .naiv4vibe file),
    // pick the closest pre-encoded entry belonging to the same modelKey.
    if (!encodingStr && record && !record.imageBase64 && isPlainObject(record.encodings)) {
      const sameModelEntries = Object.values(record.encodings).filter((e) => e && e.modelKey === modelKey && e.encoding);
      if (sameModelEntries.length > 0) {
        sameModelEntries.sort((a, b) => Math.abs(a.infoExtracted - targetInfo) - Math.abs(b.infoExtracted - targetInfo));
        encodingStr = sameModelEntries[0].encoding;
      }
    }

    // If still missing and we have the raw reference image, encode via `/ai/encode-vibe` once and cache forever!
    if (!encodingStr && record?.imageBase64) {
      if (typeof onProgress === 'function') {
        try {
          onProgress({
            stage: 'nai_encode_vibe',
            message: `正在编码氛围参考图「${vibe.name}」（首次编码后自动本地缓存）…`,
          });
        } catch { /* ignore */ }
      }
      encodingStr = await encodeNaiVibeImage({
        endpoint,
        apiKey,
        imageBase64: record.imageBase64,
        model: safePlan.model,
        infoExtracted: targetInfo,
        fetchImpl,
        signal,
        retryBaseDelayMs,
      });
      if (encodingStr) {
        const nextRecord = {
          id: vibe.id,
          imageBase64: record.imageBase64,
          thumbUrl: record.thumbUrl || vibe.thumbUrl || '',
          encodings: {
            ...(record.encodings || {}),
            [exactKey]: {
              encoding: encodingStr,
              modelKey,
              infoExtracted: targetInfo,
            },
          },
          updatedAt: Date.now(),
        };
        await saveVibeVaultRecord(vibe.id, nextRecord, { idbFactory });
      }
    }

    if (!encodingStr) {
      skippedVibes.push({ id: vibe.id, name: vibe.name, reason: 'missing_encoding' });
      continue;
    }

    resolvedVibes.push({
      id: vibe.id,
      name: vibe.name,
      encoding: encodingStr,
      strength: clampVibeStrength(vibe.strength, DEFAULT_VIBE_STRENGTH),
      infoExtracted: targetInfo,
    });
  }

  return { resolvedVibes, skippedVibes };
}

function trimPromptSegment(text) {
  return String(text || '').trim().replace(/^,\s*|,\s*$/g, '').trim();
}

function dedupeJoinCommaParts(parts) {
  const out = [];
  const seen = new Set();
  for (const raw of parts) {
    const seg = trimPromptSegment(raw);
    if (!seg) continue;
    const norm = normalizePromptCompare(seg);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(seg);
  }
  return out.join(', ');
}

export function buildDirectNaiRequestPayload({
  plan = null,
  prompt = '',
  nl = '',
  negative = '',
  characters = [],
  size = 'square',
  seed = undefined,
  forceRandomSeed = false,
  baibaiArtistLib = null,
  resolvedVibes = [],
} = {}) {
  const safePlan = sanitizeImagePlan(plan || createDefaultImagePlan(), 0) || createDefaultImagePlan();
  const model = VALID_NAI_DIRECT_MODELS.has(safePlan.model) ? safePlan.model : 'nai-diffusion-4-5-full';
  const isV5Medium = model === 'nai-diffusion-5-full-medium';
  const safeSizeKey = VALID_IMAGE_SIZES.has(size) ? size : 'square';
  const rawSizeStr = safeSizeKey === 'portrait'
    ? safePlan.portraitSize
    : (safeSizeKey === 'landscape' ? safePlan.landscapeSize : safePlan.squareSize);
  const defaultSizeStr = safeSizeKey === 'portrait'
    ? '832x1216'
    : (safeSizeKey === 'landscape' ? '1216x832' : '1024x1024');
  const { width, height } = parseNaiSizeString(rawSizeStr, defaultSizeStr);

  const artistTerms = resolvePlanArtistTerms(safePlan, baibaiArtistLib);
  const defaultQuality = NAI_DEFAULT_QUALITY_TAGS[model] || NAI_DEFAULT_QUALITY_TAGS['nai-diffusion-4-5-full'];
  const defaultUndesired = NAI_DEFAULT_UNDESIRED[model] || NAI_DEFAULT_UNDESIRED['nai-diffusion-4-5-full'];

  const effectiveQuality = trimPromptSegment(artistTerms.quality) || defaultQuality;
  const promptNorm = normalizePromptCompare(prompt);
  const artistPromptNorm = normalizePromptCompare(artistTerms.prompt);
  const nlNorm = normalizePromptCompare(nl);
  const qualityNorm = normalizePromptCompare(effectiveQuality);
  const baseCaption = dedupeJoinCommaParts([
    artistPromptNorm && promptNorm.includes(artistPromptNorm) ? '' : artistTerms.prompt,
    prompt,
    nlNorm && promptNorm.includes(nlNorm) ? '' : nl,
    qualityNorm && promptNorm.includes(qualityNorm) ? '' : effectiveQuality,
  ]);

  const effectiveSteps = isV5Medium ? 14 : clampIntLocal(safePlan.steps, 1, 50, 28);
  const effectiveSampler = isV5Medium ? 'k_euler_ancestral' : safePlan.sampler;
  const effectiveCfgRescale = isV5Medium ? 0 : safePlan.cfgRescale;
  const effectiveScale = safePlan.scale;
  const effectiveNoiseSchedule = safePlan.noiseSchedule;

  const negNorm = normalizePromptCompare(negative);
  const defaultUcNorm = normalizePromptCompare(defaultUndesired);
  const artistNegNorm = normalizePromptCompare(artistTerms.negative);
  const finalNegative = isV5Medium
    ? defaultUndesired
    : dedupeJoinCommaParts([
        defaultUcNorm && negNorm.includes(defaultUcNorm) ? '' : defaultUndesired,
        artistNegNorm && negNorm.includes(artistNegNorm) ? '' : artistTerms.negative,
        negative,
      ]);

  const cleanChars = (Array.isArray(characters) ? characters : [])
    .filter((c) => isPlainObject(c) && (clampString(c.tag, 1200, '') || clampString(c.nl, 1200, '')))
    .slice(0, 3)
    .map((c) => ({
      name: clampString(c.name, 80, ''),
      tag: clampString(c.tag, 1200, ''),
      nl: clampString(c.nl, 1200, ''),
    }));

  const charCaptions = cleanChars.map((c) => ({
    char_caption: dedupeJoinCommaParts([c.tag, c.nl]),
    centers: [{ x: 0.5, y: 0.5 }],
  }));
  const charNegCaptions = cleanChars.map(() => ({
    char_caption: '',
    centers: [{ x: 0.5, y: 0.5 }],
  }));
  const characterPrompts = cleanChars.map((c) => ({
    prompt: dedupeJoinCommaParts([c.tag, c.nl]),
    uc: '',
    center: { x: 0.5, y: 0.5 },
    enabled: true,
  }));

  const skipCfgAboveSigma = safePlan.varietyBoost
    ? Math.round(58 * Math.sqrt((width * height) / 1011712) * 100) / 100
    : null;

  const planFixedSeed = (!forceRandomSeed && Number(safePlan.seed) > 0)
    ? Math.floor(Number(safePlan.seed))
    : 0;
  const effectiveSeed = (seed !== undefined && seed !== null && Number.isFinite(Number(seed)) && Number(seed) >= 0)
    ? Math.max(0, Math.floor(Number(seed)))
    : (planFixedSeed > 0 ? planFixedSeed : Math.floor(Math.random() * 4294967295));

  const normalizeRefStrength = safePlan.normalizeVibeStrength !== false;
  const validResolvedVibes = naiSupportsVibeTransfer(model)
    ? (Array.isArray(resolvedVibes) ? resolvedVibes : [])
        .filter((v) => isPlainObject(v) && typeof v.encoding === 'string' && v.encoding.trim())
        .slice(0, MAX_VIBES_PER_PLAN)
    : [];
  const rawVibeStrengths = validResolvedVibes.map((v) => clampVibeStrength(v.strength, DEFAULT_VIBE_STRENGTH));
  const totalVibeStrength = rawVibeStrengths.reduce((sum, s) => sum + s, 0);
  const vibeNormScale = (normalizeRefStrength && totalVibeStrength > 1) ? (1 / totalVibeStrength) : 1;
  const effectiveVibeStrengths = rawVibeStrengths.map((s) => Math.round(s * vibeNormScale * 10000) / 10000);

  const payload = {
    input: baseCaption,
    model,
    action: 'generate',
    parameters: {
      params_version: 3,
      width,
      height,
      scale: effectiveScale,
      sampler: effectiveSampler,
      steps: effectiveSteps,
      n_samples: 1,
      ucPreset: 0,
      qualityToggle: false,
      autoSmea: false,
      dynamic_thresholding: false,
      controlnet_strength: 1,
      legacy: false,
      add_original_image: true,
      cfg_rescale: effectiveCfgRescale,
      noise_schedule: effectiveNoiseSchedule,
      legacy_v3_extend: false,
      skip_cfg_above_sigma: skipCfgAboveSigma,
      use_coords: false,
      legacy_uc: false,
      normalize_reference_strength_multiple: normalizeRefStrength,
      inpaintImg2ImgStrength: 1,
      seed: effectiveSeed,
      characterPrompts,
      v4_prompt: {
        caption: {
          base_caption: baseCaption,
          char_captions: charCaptions,
        },
        use_coords: false,
        use_order: true,
      },
      v4_negative_prompt: {
        caption: {
          base_caption: finalNegative,
          char_captions: charNegCaptions,
        },
        legacy_uc: false,
      },
      negative_prompt: finalNegative,
      deliberate_euler_ancestral_bug: false,
      prefer_brownian: true,
    },
  };

  if (validResolvedVibes.length > 0) {
    payload.parameters.reference_image_multiple = validResolvedVibes.map((v) => v.encoding.trim());
    payload.parameters.reference_strength_multiple = effectiveVibeStrengths;
  }

  return {
    payload,
    model,
    width,
    height,
    seed: effectiveSeed,
    baseCaption,
    finalNegative,
    artistTerms,
    charactersApplied: cleanChars.length,
    vibesApplied: validResolvedVibes.length,
    isV5Medium,
  };
}

function uint8ArrayToBase64(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) return '';
  if (typeof globalThis.Buffer === 'function') {
    return globalThis.Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, sub);
  }
  return globalThis.btoa(binary);
}

function detectImageBytesFormat(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return '';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    return 'jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'webp';
  }
  return '';
}

function readUint16LE(view, offset) {
  return view.getUint16(offset, true);
}

function readUint32LE(view, offset) {
  return view.getUint32(offset, true);
}

function decodeAsciiName(bytes, start, length) {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

async function inflateRawBytes(compSlice) {
  if (typeof globalThis.DecompressionStream === 'function') {
    const ds = new globalThis.DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const writePromise = writer.write(compSlice).then(() => writer.close());
    const reader = ds.readable.getReader();
    const chunks = [];
    let totalLen = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          totalLen += value.byteLength;
        }
      }
      await writePromise;
    } finally {
      try { reader.releaseLock(); } catch { /* ignore */ }
    }
    const merged = new Uint8Array(totalLen);
    let pos = 0;
    for (const c of chunks) {
      merged.set(c, pos);
      pos += c.byteLength;
    }
    return merged;
  }
  if (typeof process !== 'undefined' && process.versions?.node) {
    const modName = 'node:' + 'zlib';
    const zlib = await import(modName);
    const out = zlib.inflateRawSync(compSlice);
    return new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
  }
  throw new Error('当前运行环境不支持 Deflate 解压（缺少 DecompressionStream）');
}

function locateZipImageEntry(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const len = bytes.length;
  const entries = [];

  // 1. Try End of Central Directory (EOCD: 0x06054b50) for reliable compressed sizes (handles bit-3 streaming zips)
  let eocdOffset = -1;
  const minEocd = Math.max(0, len - 65557);
  for (let i = len - 22; i >= minEocd; i -= 1) {
    if (
      bytes[i] === 0x50 && bytes[i + 1] === 0x4B
      && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset >= 0 && eocdOffset + 22 <= len) {
    const cdCount = readUint16LE(view, eocdOffset + 10);
    const cdSize = readUint32LE(view, eocdOffset + 12);
    const cdOffset = readUint32LE(view, eocdOffset + 16);
    if (cdOffset + cdSize <= len) {
      let ptr = cdOffset;
      for (let idx = 0; idx < cdCount && ptr + 46 <= cdOffset + cdSize; idx += 1) {
        if (readUint32LE(view, ptr) !== 0x02014b50) break;
        const method = readUint16LE(view, ptr + 10);
        const compSize = readUint32LE(view, ptr + 20);
        const nameLen = readUint16LE(view, ptr + 28);
        const extraLen = readUint16LE(view, ptr + 30);
        const commentLen = readUint16LE(view, ptr + 32);
        const localOffset = readUint32LE(view, ptr + 42);
        const name = decodeAsciiName(bytes, ptr + 46, nameLen);
        ptr += 46 + nameLen + extraLen + commentLen;
        if (name.endsWith('/') || localOffset + 30 > len) continue;
        if (readUint32LE(view, localOffset) !== 0x04034b50) continue;
        const localNameLen = readUint16LE(view, localOffset + 26);
        const localExtraLen = readUint16LE(view, localOffset + 28);
        const dataStart = localOffset + 30 + localNameLen + localExtraLen;
        if (dataStart + compSize <= len) {
          entries.push({ name, method, dataStart, compSize });
        }
      }
    }
  }

  // 2. Fallback: walk Local File Headers (0x04034b50) sequentially
  if (entries.length === 0) {
    let ptr = 0;
    while (ptr + 30 <= len && readUint32LE(view, ptr) === 0x04034b50) {
      const method = readUint16LE(view, ptr + 8);
      const compSize = readUint32LE(view, ptr + 18);
      const nameLen = readUint16LE(view, ptr + 26);
      const extraLen = readUint16LE(view, ptr + 28);
      const name = decodeAsciiName(bytes, ptr + 30, nameLen);
      const dataStart = ptr + 30 + nameLen + extraLen;
      if (dataStart + compSize > len || compSize === 0) break;
      if (!name.endsWith('/')) {
        entries.push({ name, method, dataStart, compSize });
      }
      ptr = dataStart + compSize;
    }
  }

  if (entries.length === 0) return null;
  const pngEntry = entries.find((e) => /\.png$/i.test(e.name));
  return pngEntry || entries.find((e) => /\.(webp|jpe?g)$/i.test(e.name)) || entries[0];
}

/**
 * Extracts a PNG/JPEG/WebP DataURL from NovelAI `/ai/generate-image` response bytes.
 * Supports:
 *   - Direct PNG/JPEG/WebP binary
 *   - ZIP archive containing PNG (both Store=0 and Deflate=8, zero npm deps)
 *   - Reverse-proxy JSON response `{ dataUrl | image | imageData | url }`
 */
export async function extractPngDataUrlFromNaiBytes(rawInput, contentType = '') {
  const bytes = rawInput instanceof Uint8Array
    ? rawInput
    : (rawInput instanceof ArrayBuffer ? new Uint8Array(rawInput) : new Uint8Array(0));
  if (bytes.length === 0) {
    throw new Error('NovelAI 返回了空的响应数据');
  }

  // 1. Direct raster image bytes
  const directFmt = detectImageBytesFormat(bytes);
  if (directFmt) {
    const b64 = uint8ArrayToBase64(bytes);
    return {
      dataUrl: `data:image/${directFmt};base64,${b64}`,
      format: directFmt === 'jpeg' ? 'jpg' : directFmt,
    };
  }

  // 2. JSON proxy wrapper
  const ctLower = String(contentType || '').toLowerCase();
  if (ctLower.includes('application/json') || bytes[0] === 0x7B) {
    const text = new TextDecoder('utf-8').decode(bytes);
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (isPlainObject(json)) {
      const candidate = json.dataUrl
        || json.image
        || json.imageData
        || json.url
        || json.data?.[0]?.b64_json
        || '';
      const normalized = normalizeReturnedDataUrl(candidate, json.format || 'png');
      if (normalized) {
        const fmtMatch = normalized.match(/^data:image\/(png|jpeg|jpg|webp|gif);/i);
        return {
          dataUrl: normalized,
          format: fmtMatch ? fmtMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'png',
        };
      }
      if (json.message || json.error) {
        throw new Error(redactSecretStrings(String(json.message || json.error)));
      }
    }
  }

  // 3. ZIP archive (PK\x03\x04)
  if (bytes.length >= 30 && bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 0x03 && bytes[3] === 0x04) {
    const entry = locateZipImageEntry(bytes);
    if (!entry) {
      throw new Error('未能从 NovelAI 返回的 ZIP 压缩包中定位到图像条目');
    }
    const compSlice = bytes.subarray(entry.dataStart, entry.dataStart + entry.compSize);
    let imageBytes;
    if (entry.method === 0) {
      imageBytes = compSlice;
    } else if (entry.method === 8) {
      imageBytes = await inflateRawBytes(compSlice);
    } else {
      throw new Error(`不支持的 ZIP 压缩方式（method=${entry.method}）`);
    }
    const fmt = detectImageBytesFormat(imageBytes) || 'png';
    const b64 = uint8ArrayToBase64(imageBytes);
    return {
      dataUrl: `data:image/${fmt};base64,${b64}`,
      format: fmt === 'jpeg' ? 'jpg' : fmt,
    };
  }

  throw new Error('NovelAI 返回了无法识别的响应格式（非 ZIP / PNG / JSON）');
}

function sleepWithAbort(ms, signal) {
  const delayMs = Math.max(0, Number(ms) || 0);
  if (signal?.aborted) {
    return Promise.reject(new Error('生图请求已取消'));
  }
  if (delayMs === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('生图请求已取消'));
    };
    const timer = setTimeout(() => {
      if (signal && typeof signal.removeEventListener === 'function') {
        signal.removeEventListener('abort', onAbort);
      }
      resolve();
    }, delayMs);
    if (signal && typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function parseRetryAfterMs(headerVal, fallbackMs) {
  if (!headerVal) return fallbackMs;
  const s = String(headerVal).trim();
  if (/^\d+(?:\.\d+)?$/.test(s)) {
    return Math.min(30000, Math.max(200, Math.round(Number(s) * 1000)));
  }
  const ts = Date.parse(s);
  if (Number.isFinite(ts)) {
    return Math.min(30000, Math.max(200, ts - Date.now()));
  }
  return fallbackMs;
}

/**
 * Direct NovelAI V4.5 / V5 image generation engine executed by Cyber Phone itself.
 * Includes per-endpoint serial concurrency lock, 429 Retry-After backoff, AbortSignal,
 * official V5 Medium 14-step rule lock, and zero-dependency ZIP PNG unpacking.
 */
export async function generateViaDirectNaiPlan({
  plan = null,
  endpoint = null,
  apiKey = '',
  prompt = '',
  nl = '',
  negative = '',
  characters = [],
  size = 'square',
  seed = undefined,
  forceRandomSeed = false,
  baibaiArtistLib = null,
  storage = globalThis.localStorage,
  idbFactory = globalThis.indexedDB,
  fetchImpl = globalThis.fetch,
  signal = undefined,
  onProgress = undefined,
  maxRetries = 3,
  retryBaseDelayMs = 1500,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('当前环境缺少 fetch 接口，无法直连 NovelAI');
  }
  const safePlan = sanitizeImagePlan(plan || createDefaultImagePlan(), 0) || createDefaultImagePlan();
  const safeEndpoint = sanitizeNaiEndpoint(endpoint || createDefaultNaiEndpoints()[0], 0) || createDefaultNaiEndpoints()[0];
  const resolvedKey = String(apiKey || getNaiEndpointApiKey(safeEndpoint.id, storage) || '').trim();
  if (!resolvedKey) {
    throw new Error(`未配置接入点「${safeEndpoint.name}」的 NovelAI API Key，请先在「相机 → 生图设置 → 接入点与密钥」中填写。`);
  }

  const targetUrl = normalizeNaiGenerateUrl(safeEndpoint.url);

  return runNaiEndpointSerialized(safeEndpoint.id, async () => {
    if (signal?.aborted) {
      throw new Error('生图请求已取消');
    }

    const vibeResolution = await resolveEncodedVibesForPlan({
      plan: safePlan,
      endpoint: safeEndpoint,
      apiKey: resolvedKey,
      fetchImpl,
      idbFactory,
      signal,
      onProgress,
      retryBaseDelayMs,
    });

    const built = buildDirectNaiRequestPayload({
      plan: safePlan,
      prompt,
      nl,
      negative,
      characters,
      size,
      seed,
      forceRandomSeed,
      baibaiArtistLib,
      resolvedVibes: vibeResolution.resolvedVibes,
    });

    const totalAttempts = Math.max(1, Math.min(5, (Number(maxRetries) || 0) + 1));
    for (let attempt = 0; attempt < totalAttempts; attempt += 1) {
      if (signal?.aborted) {
        throw new Error('生图请求已取消');
      }
      if (typeof onProgress === 'function') {
        try {
          onProgress({
            stage: 'nai_direct',
            attempt: attempt + 1,
            message: attempt > 0
              ? `触发限流重试（第 ${attempt + 1}/${totalAttempts} 次）…`
              : `正在直连 ${safeEndpoint.name} (${built.model}) 生图…`,
          });
        } catch { /* ignore */ }
      }

      let resp;
      try {
        resp = await fetchImpl(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${resolvedKey}`,
            'Accept': 'application/x-zip-compressed, application/zip, image/png, application/json, */*',
          },
          body: JSON.stringify(built.payload),
          signal,
        });
      } catch (err) {
        if (signal?.aborted || err?.name === 'AbortError') {
          throw new Error('生图请求已取消');
        }
        throw new Error(`直连 ${safeEndpoint.name} 请求失败：${redactSecretStrings(err instanceof Error ? err.message : String(err))}`);
      }

      if (resp.status === 429 && attempt < totalAttempts - 1) {
        const retryHdr = resp.headers && typeof resp.headers.get === 'function'
          ? resp.headers.get('retry-after')
          : '';
        const waitMs = parseRetryAfterMs(retryHdr, retryBaseDelayMs * (attempt + 1));
        await sleepWithAbort(waitMs, signal);
        continue;
      }

      if (!resp.ok) {
        let errDetail = '';
        try {
          const rawErr = await resp.text();
          errDetail = redactSecretStrings(rawErr).slice(0, 240);
        } catch {
          errDetail = '';
        }
        if (resp.status === 401) {
          throw new Error(`NovelAI API Key 无效或已过期 (HTTP 401)${errDetail ? `：${errDetail}` : ''}`);
        }
        if (resp.status === 402) {
          throw new Error(`NovelAI Anlas 余额不足或订阅受限 (HTTP 402)${errDetail ? `：${errDetail}` : ''}`);
        }
        if (resp.status === 429) {
          throw new Error(`NovelAI 请求过于频繁 (HTTP 429)，请稍后再试`);
        }
        throw new Error(`NovelAI 直连生图失败 (HTTP ${resp.status})${errDetail ? `：${errDetail}` : ''}`);
      }

      const buf = await resp.arrayBuffer();
      const ct = resp.headers && typeof resp.headers.get === 'function'
        ? (resp.headers.get('content-type') || '')
        : '';
      const unpacked = await extractPngDataUrlFromNaiBytes(new Uint8Array(buf), ct);

      const artistLabel = safePlan.artistMode === 'none'
        ? `${safePlan.name}（无画师串）`
        : `${safePlan.name} · ${built.artistTerms.name}`;

      return {
        dataUrl: unpacked.dataUrl,
        format: unpacked.format || 'png',
        seed: built.seed,
        backend: `direct_nai (${built.model})`,
        model: built.model,
        planId: safePlan.id,
        planName: safePlan.name,
        charactersApplied: built.charactersApplied,
        vibesApplied: built.vibesApplied,
        vibesSkipped: vibeResolution.skippedVibes,
        finalPrompt: built.baseCaption,
        finalNl: String(nl || '').trim(),
        finalNegative: built.finalNegative,
        artistName: artistLabel,
        artistSkippedDuplicate: false,
      };
    }
    throw new Error('NovelAI 直连生图失败（已达最大重试次数）');
  });
}

/**
 * Invokes the selected image generation channel (Self-built Direct NAI Plan, BaiBai-Image, or Chatu8).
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
  forceRandomSeed = false,
  cameraConfig = null,
  selectedPlanId = '',
  selectedArtistId = 'follow_plugin',
  globalObj = globalThis,
  context = null,
  storage = globalThis.localStorage,
  idbFactory = globalThis.indexedDB,
  fetchImpl = globalThis.fetch,
  signal = undefined,
  onProgress = undefined,
  timeoutMs = CHATU8_DEFAULT_TIMEOUT_MS,
} = {}) {
  const baibaiArtistLib = readBaiBaiArtistLibrary(context);

  // 0. If a self-built direct NAI plan is explicitly selected, execute direct NAI engine
  if (selectedPlanId && selectedPlanId !== 'follow_baibai' && cameraConfig) {
    const safeCfg = sanitizeCameraConfig(cameraConfig);
    const directPlan = safeCfg.plans.find((p) => p.id === selectedPlanId) || null;
    if (directPlan) {
      const endpoint = safeCfg.naiEndpoints.find((e) => e.id === directPlan.endpointId)
        || safeCfg.naiEndpoints[0]
        || createDefaultNaiEndpoints()[0];
      return generateViaDirectNaiPlan({
        plan: directPlan,
        endpoint,
        prompt,
        nl,
        negative,
        characters,
        size,
        seed,
        forceRandomSeed,
        baibaiArtistLib,
        storage,
        idbFactory,
        fetchImpl,
        signal,
        onProgress,
      });
    }
  }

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
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        if (Math.max(w, h) > Math.max(targetW, targetH) * 1.75) {
          let curW = Math.max(targetW, Math.round(w * 0.5));
          let curH = Math.max(targetH, Math.round(h * 0.5));
          let stepCanvas = documentImpl.createElement('canvas');
          stepCanvas.width = curW;
          stepCanvas.height = curH;
          let stepCtx = stepCanvas.getContext?.('2d');
          if (stepCtx) {
            stepCtx.imageSmoothingEnabled = true;
            stepCtx.imageSmoothingQuality = 'high';
            stepCtx.drawImage(img, 0, 0, curW, curH);
            while (Math.max(curW, curH) > Math.max(targetW, targetH) * 1.75) {
              const nextW = Math.max(targetW, Math.round(curW * 0.5));
              const nextH = Math.max(targetH, Math.round(curH * 0.5));
              const nextCanvas = documentImpl.createElement('canvas');
              nextCanvas.width = nextW;
              nextCanvas.height = nextH;
              const nextCtx = nextCanvas.getContext?.('2d');
              if (!nextCtx) break;
              nextCtx.imageSmoothingEnabled = true;
              nextCtx.imageSmoothingQuality = 'high';
              nextCtx.drawImage(stepCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
              stepCanvas = nextCanvas;
              stepCtx = nextCtx;
              curW = nextW;
              curH = nextH;
            }
            ctx.drawImage(stepCanvas, 0, 0, curW, curH, 0, 0, targetW, targetH);
          } else {
            ctx.drawImage(img, 0, 0, targetW, targetH);
          }
        } else {
          ctx.drawImage(img, 0, 0, targetW, targetH);
        }

        let encoded = '';
        const webpQuality = isAvatar ? 0.90 : 0.86;
        try {
          const webp = canvas.toDataURL('image/webp', webpQuality);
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
/**
 * Generates a lightweight WebP (fallback JPEG) thumbnail data URL (`maxEdge` default 320px)
 * for Photos grid tiles, album covers, and filmstrip scrubbers so multi-MB lossless PNGs
 * do not decode full megapixel RGBA textures inside 110px cells.
 * Never mutates or replaces the lossless original image used for viewing and clean-PNG export.
 */
export async function generatePhotoThumbnailDataUrl(
  sourceUrl,
  {
    maxEdge = 320,
    quality = 0.8,
    timeoutMs = 4500,
    documentImpl = globalThis.document,
    ImageCtor = globalThis.Image,
  } = {}
) {
  const emptyRes = { ok: false, dataUrl: '', base64: '', format: 'webp', byteSize: 0, width: 0, height: 0 };
  const safeSrc = toDisplayImageUrl(sourceUrl);
  if (!safeSrc) return emptyRes;
  if (
    !documentImpl
    || typeof documentImpl.createElement !== 'function'
    || typeof ImageCtor !== 'function'
  ) {
    return emptyRes;
  }

  const clampedEdge = Math.max(96, Math.min(640, Math.round(Number(maxEdge) || 320)));

  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      resolve(val);
    };

    if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
      timer = setTimeout(() => finish(emptyRes), timeoutMs);
    }

    let img;
    try {
      img = new ImageCtor();
    } catch {
      finish(emptyRes);
      return;
    }

    if (/^https?:\/\//i.test(safeSrc)) {
      try { img.crossOrigin = 'anonymous'; } catch { /* ignore */ }
    }

    img.onload = () => {
      try {
        const w = Number(img.naturalWidth || img.width) || 0;
        const h = Number(img.naturalHeight || img.height) || 0;
        if (w <= 0 || h <= 0) {
          finish(emptyRes);
          return;
        }
        const scale = Math.min(1, clampedEdge / Math.max(w, h, 1));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = documentImpl.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext?.('2d');
        if (!ctx || typeof ctx.drawImage !== 'function') {
          finish(emptyRes);
          return;
        }
        try {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'medium';
        } catch { /* ignore */ }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        let encoded = '';
        try {
          const webp = canvas.toDataURL('image/webp', quality);
          if (typeof webp === 'string' && webp.startsWith('data:image/webp;base64,')) {
            encoded = webp;
          }
        } catch { /* fallback below */ }
        if (!encoded) {
          try {
            const jpg = canvas.toDataURL('image/jpeg', Math.min(0.92, quality + 0.03));
            if (typeof jpg === 'string' && /^data:image\/jpe?g;base64,/i.test(jpg)) {
              encoded = jpg;
            }
          } catch {
            encoded = '';
          }
        }
        const parts = parseDataUrlParts(encoded);
        if (!parts || !parts.base64) {
          finish(emptyRes);
          return;
        }
        finish({
          ok: true,
          ...parts,
          width: targetW,
          height: targetH,
          naturalWidth: w,
          naturalHeight: h,
        });
      } catch {
        finish(emptyRes);
      }
    };
    img.onerror = () => finish(emptyRes);
    try {
      img.src = safeSrc;
    } catch {
      finish(emptyRes);
    }
  });
}


/**
 * Extracts exact pixel `{ width, height }` from a base64 `data:image/...` header (PNG / GIF / WebP / JPEG)
 * without requiring DOM Image / Canvas decoding.
 */
export function sniffImageDimensionsFromDataUrl(dataUrl) {
  const empty = { width: 0, height: 0 };
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return empty;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return empty;
  // Read up to 256KB of base64 (~192KB binary) to cover Display P3 / AdobeRGB ICC & large XMP/EXIF JPEG headers,
  // and align length down to a multiple of 4 so browser `globalThis.atob` never throws on line-wrapped Base64.
  const rawHeadB64 = dataUrl.slice(commaIdx + 1, commaIdx + 1 + 262144).replace(/\s+/g, '');
  const alignedLen = rawHeadB64.length - (rawHeadB64.length % 4);
  const headB64 = alignedLen > 0 ? rawHeadB64.slice(0, alignedLen) : '';
  if (headB64.length < 32) return empty;

  let bytes = null;
  try {
    if (typeof Buffer === 'function') {
      bytes = new Uint8Array(Buffer.from(headB64, 'base64'));
    } else if (typeof globalThis.atob === 'function') {
      const bin = globalThis.atob(headB64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    }
  } catch {
    return empty;
  }
  if (!bytes || bytes.length < 24) return empty;

  const u16be = (o) => ((bytes[o] << 8) | bytes[o + 1]) >>> 0;
  const u16le = (o) => (bytes[o] | (bytes[o + 1] << 8)) >>> 0;
  const u24le = (o) => (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16)) >>> 0;
  const u32be = (o) => (((bytes[o] << 24) >>> 0) + ((bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3])) >>> 0;
  const u32le = (o) => (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | ((bytes[o + 3] << 24) >>> 0)) >>> 0;

  // 1. PNG: 89 50 4E 47 0D 0A 1A 0A + len(4) + 'IHDR'(4) + width(4 BE) + height(4 BE)
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52
  ) {
    const w = u32be(16);
    const h = u32be(20);
    return w > 0 && h > 0 && w <= 32768 && h <= 32768 ? { width: w, height: h } : empty;
  }

  // 2. GIF87a / GIF89a: 'GIF8' + ('7'|'9') + 'a' + width(2 LE) + height(2 LE)
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 && bytes.length >= 10) {
    const w = u16le(6);
    const h = u16le(8);
    return w > 0 && h > 0 && w <= 32768 && h <= 32768 ? { width: w, height: h } : empty;
  }

  // 3. RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    && bytes.length >= 30
  ) {
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunk === 'VP8X') {
      const w = 1 + u24le(24);
      const h = 1 + u24le(27);
      return w > 0 && h > 0 && w <= 32768 && h <= 32768 ? { width: w, height: h } : empty;
    }
    if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      const w = u16le(26) & 0x3fff;
      const h = u16le(28) & 0x3fff;
      return w > 0 && h > 0 && w <= 32768 && h <= 32768 ? { width: w, height: h } : empty;
    }
    if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const bits = u32le(21);
      const w = (bits & 0x3fff) + 1;
      const h = ((bits >>> 14) & 0x3fff) + 1;
      return w > 0 && h > 0 && w <= 32768 && h <= 32768 ? { width: w, height: h } : empty;
    }
  }

  // 4. JPEG: FF D8 ... SOF markers (C0..C3, C5..C7, C9..CB, CD..CF)
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let pos = 2;
    while (pos + 9 < bytes.length) {
      if (bytes[pos] !== 0xff) {
        pos += 1;
        continue;
      }
      while (pos < bytes.length && bytes[pos] === 0xff) pos += 1;
      if (pos >= bytes.length) break;
      const marker = bytes[pos];
      pos += 1;
      if (marker === 0xda || marker === 0xd9) {
        break;
      }
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        continue;
      }
      if (pos + 2 > bytes.length) break;
      const segLen = u16be(pos);
      if (segLen < 2) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3)
        || (marker >= 0xc5 && marker <= 0xc7)
        || (marker >= 0xc9 && marker <= 0xcb)
        || (marker >= 0xcd && marker <= 0xcf);
      if (isSof && pos + 7 <= bytes.length) {
        const h = u16be(pos + 3);
        const w = u16be(pos + 5);
        return w > 0 && h > 0 && w <= 32768 && h <= 32768 ? { width: w, height: h } : empty;
      }
      pos += segLen;
    }
  }

  return empty;
}

function extractRawBase64Fast(input) {
  const s = String(input || '').trim();
  if (!s) return '';
  let body = s;
  if (/^data:image\//i.test(s.slice(0, 16))) {
    const commaIdx = s.indexOf(',');
    body = commaIdx >= 0 ? s.slice(commaIdx + 1) : '';
  }
  return /\s/.test(body) ? body.replace(/\s+/g, '') : body;
}

export async function uploadCyberPhoneImage({
  context = null,
  base64 = '',
  format = 'webp',
  dataUrl = '',
  filenamePrefix = 'cp',
  fetchImpl = globalThis.fetch,
} = {}) {
  const safeFmt = /^(webp|png|jpg|jpeg|gif)$/i.test(format) ? format.toLowerCase().replace('jpeg', 'jpg') : 'png';
  const rawBase64 = extractRawBase64Fast(base64);
  const rand6 = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const filename = `${String(filenamePrefix || 'cp').replace(/[^A-Za-z0-9_-]/g, '')}_${Date.now()}_${rand6}`;
  const fallbackDataUrl = sanitizeGeneratedImageUrl(
    dataUrl || (rawBase64 ? `data:image/${safeFmt === 'jpg' ? 'jpeg' : safeFmt};base64,${rawBase64}` : ''),
    { maxDataLen: 30000000 }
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
      baseAppearances: [],
      rawBlock: '',
      error: '模型输出为空，未提取到生图提示词（若使用思考模型，可在钱包为生图预设调低思维强度或检查上游拦截）',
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
  const baseAppearances = [];

  const lines = body.split('\n');
  let activeKey = '';

  for (const rawLine of lines) {
    // Strip leading markdown bullets/numbering/quotes
    const line = rawLine.replace(/^\s*(?:[-*•·▪▸►>]|\d+[.)、])\s+/, '').trim();
    if (!line) continue;

    const kvMatch = line.match(/^(size|aspect|ratio|prompt|base_prompt|positive|tags|nl|natural_language|caption_en|description|negative|negative_prompt|uc|undesired|char|character|base_appearance|lock_appearance)\s*[:：]\s*(.*)$/i);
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
      } else if (key === 'base_appearance' || key === 'lock_appearance') {
        activeKey = '';
        if (val && baseAppearances.length < 5) {
          const cols = val.split(/[|｜]/).map((c) => c.trim());
          if (cols.length >= 2) {
            baseAppearances.push({
              name: clampString(cols[0], 80, ''),
              tag: clampString(cols[1], 1500, ''),
              nl: clampString(cols.slice(2).join(' | '), 1500, ''),
            });
          } else if (cols[0]) {
            baseAppearances.push({ name: '', tag: clampString(cols[0], 1500, ''), nl: '' });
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
      baseAppearances,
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
    baseAppearances,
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
function extractSingleWeiboMediaPart(partText) {
  const src = String(partText || '');
  if (!src) return { cleanText: '', captions: [] };
  const captions = [];
  const cleanText = src
    .replace(WEIBO_MEDIA_TOKEN_RE, (_full, _kind, desc) => {
      const cap = String(desc || '').trim();
      if (cap && captions.length < 9) {
        captions.push(cap);
      }
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { cleanText, captions };
}

export function extractWeiboMediaSegments(content) {
  const raw = String(content || '');
  if (!raw) return { cleanText: '', captions: [] };
  if (!raw.includes('⟡')) {
    return extractSingleWeiboMediaPart(raw);
  }
  const parts = splitMultiPairBilingualText(raw);
  if (!parts.hasTranslation) {
    return extractSingleWeiboMediaPart(parts.original);
  }
  const origRes = extractSingleWeiboMediaPart(parts.original);
  const trRes = extractSingleWeiboMediaPart(parts.translation);
  const cleanText =
    origRes.cleanText && trRes.cleanText
      ? `${origRes.cleanText}⟡${trRes.cleanText}⟡`
      : (origRes.cleanText || trRes.cleanText);

  const captions = [];
  if (origRes.captions.length > 0 && trRes.captions.length > 0) {
    const total = Math.min(9, Math.max(origRes.captions.length, trRes.captions.length));
    for (let i = 0; i < total; i += 1) {
      const oc = origRes.captions[i] || '';
      const tc = trRes.captions[i] || '';
      if (oc && tc) {
        captions.push(oc === tc ? oc : `${oc}⟡${tc}⟡`);
      } else {
        captions.push(tc || oc);
      }
    }
  } else {
    captions.push(...(trRes.captions.length > 0 ? trRes.captions : origRes.captions).slice(0, 9));
  }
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
  live: 'TikTok LIVE 竖屏直播间实时画面（3:4 竖屏满底构图优先）',
});

export function findMatchingBaiBaiCharacter(nameCandidates, baibaiCharacters) {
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

/**
 * Estimates NovelAI V4 / V4.5 (T5 SentencePiece) & V5 prompt token usage with subword & weight-shell awareness.
 */
export function estimateNaiPromptTokens(rawText) {
  const s = String(rawText || '').trim();
  if (!s) return 0;

  let total = 0;
  // Count weight markers `1.2::`, `-1::`, and closing `::`
  const weightMatches = s.match(/[+-]?\d+(?:\.\d+)?::|::/g) || [];
  for (const wm of weightMatches) {
    total += wm === '::' ? 1 : 2.4;
  }
  const strippedWeights = s.replace(/[+-]?\d+(?:\.\d+)?::|::/g, ' ');

  // Count structural punctuation & emphasis brackets (commas, braces, parens, hashes, slashes, colons)
  const punctMatches = strippedWeights.match(/[,{}[\]()#:/|]/g) || [];
  total += punctMatches.length * 0.95;

  // Count CJK or non-ASCII characters if any slipped into custom notes
  const cjkMatches = strippedWeights.match(/[^\x00-\x7F]/g) || [];
  total += cjkMatches.length * 1.6;

  // Count ASCII words / identifiers with T5 subword scaling
  const asciiWords = strippedWeights
    .replace(/[^\x00-\x7F]/g, ' ')
    .replace(/[,{}[\]()#:/|]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  for (const w of asciiWords) {
    const clean = w.replace(/^['".?!;-]+|['".?!;-]+$/g, '');
    if (!clean) continue;
    const parts = clean.split(/[-_]+/).filter(Boolean);
    for (const p of parts) {
      if (p.length <= 5) total += 1.0;
      else if (p.length <= 9) total += 1.25;
      else if (p.length <= 14) total += 1.75;
      else total += Math.ceil(p.length / 5.5);
    }
    if (parts.length > 1) {
      total += (parts.length - 1) * 0.85;
    }
  }

  return Math.max(1, Math.ceil(total));
}

function normalizeFandomText(rawFandom) {
  if (typeof rawFandom === 'string') return clampString(rawFandom, 180, '');
  if (Array.isArray(rawFandom)) {
    const joined = rawFandom
      .filter((item) => typeof item === 'string' && item.trim())
      .map((item) => item.trim())
      .join(', ');
    return clampString(joined, 180, '');
  }
  return '';
}

function prependFandomTagIfMissing(rawTag, rawFandom) {
  const tag = clampString(String(rawTag || ''), 1500, '');
  const fandom = normalizeFandomText(rawFandom);
  if (!fandom) return tag;
  if (!tag) return fandom;
  if (normalizePromptCompare(tag).includes(normalizePromptCompare(fandom))) {
    return tag;
  }
  return `${fandom}, ${tag}`;
}

function resolveModelTokenCeilingInfo(rawModel) {
  const m = String(rawModel || '').trim().toLowerCase();
  const isV4Family = m.includes('4-5') || m.includes('4.5') || m.includes('diffusion-4') || /v4/.test(m);
  if (!isV4Family && m.includes('5-full-medium')) {
    return {
      modelLabel: rawModel || 'nai-diffusion-5-full-medium',
      hardPositiveLimit: 1471,
      safePositiveCeiling: 480,
      isV5: true,
      isV5Medium: true,
      poolNote: 'V5 Full Medium 硬上限 ~1471t，防稀释高质甜区红线设为 480t',
    };
  }
  if (!isV4Family && (m.includes('diffusion-5-full') || /v5[-_\s]*full/.test(m))) {
    return {
      modelLabel: rawModel || 'nai-diffusion-5-full',
      hardPositiveLimit: 1471,
      safePositiveCeiling: 500,
      isV5: true,
      isV5Medium: false,
      poolNote: 'V5 Full 硬上限 ~1471t，防稀释高质甜区红线设为 500t',
    };
  }
  if (!isV4Family && (m.includes('diffusion-5-curated') || /v5[-_\s]*curated/.test(m))) {
    return {
      modelLabel: rawModel || 'nai-diffusion-5-curated',
      hardPositiveLimit: 703,
      safePositiveCeiling: 580,
      isV5: true,
      isV5Medium: false,
      poolNote: 'V5 Curated 硬上限 ~703t，防截断安全红线设为 580t',
    };
  }
  if (isV4Family) {
    return {
      modelLabel: rawModel || 'nai-diffusion-4-5-full',
      hardPositiveLimit: 512,
      safePositiveCeiling: 460,
      isV5: false,
      isV5Medium: false,
      poolNote: 'NAI 4.5 共享硬上限 ~512 T5 tokens，防截断安全红线设为 460t',
    };
  }
  return {
    modelLabel: rawModel || 'nai-diffusion-4-5-full',
    hardPositiveLimit: 512,
    safePositiveCeiling: 460,
    isV5: false,
    isV5Medium: false,
    poolNote: '按 NAI 4.5 标准共享上限 ~512 T5 tokens 核算，防截断安全红线设为 460t',
  };
}

/**
 * Computes the live Positive & Negative NAI token ledger (already-occupied artist + quality + locked appearances + UC)
 * and derives both the anti-truncation ceiling and the anti-underwriting richness floor for the Stage-1 LLM.
 */
export function computeNaiTokenBudgetReport({
  imageStatus = null,
  channel = 'baibai',
  selectedPlan = null,
  selectedArtistId = 'follow_plugin',
  cameraConfig = null,
  lockedCharacterEntries = [],
  scope = 'media_tagger',
} = {}) {
  const bbiLib = imageStatus?.baibaiArtists || null;
  const bbStatus = imageStatus?.baibai || {};

  let resolvedModelId = 'nai-diffusion-4-5-full';
  let artistLabel = '未附加画师串';
  let artistPromptStr = '';
  let qualityStr = '';
  let fixedNegativeStr = '';
  let supportsCharacters = true;
  let channelTitle = '';

  if (isPlainObject(selectedPlan)) {
    resolvedModelId = VALID_NAI_DIRECT_MODELS.has(selectedPlan.model)
      ? selectedPlan.model
      : 'nai-diffusion-4-5-full';
    const terms = resolvePlanArtistTerms(selectedPlan, bbiLib);
    const defaultQuality = NAI_DEFAULT_QUALITY_TAGS[resolvedModelId] || NAI_DEFAULT_QUALITY_TAGS['nai-diffusion-4-5-full'];
    const defaultUc = NAI_DEFAULT_UNDESIRED[resolvedModelId] || NAI_DEFAULT_UNDESIRED['nai-diffusion-4-5-full'];
    artistLabel = terms.name || '方案画师串';
    artistPromptStr = terms.prompt || '';
    qualityStr = trimPromptSegment(terms.quality) || defaultQuality;
    fixedNegativeStr = resolvedModelId === 'nai-diffusion-5-full-medium'
      ? defaultUc
      : dedupeJoinCommaParts([defaultUc, terms.negative]);
    supportsCharacters = true;
    channelTitle = `小手机直连 NovelAI（模型：${resolvedModelId} · 方案「${selectedPlan.name || '自建方案'}」）`;
  } else if (channel === 'chatu8') {
    resolvedModelId = 'nai-diffusion-4-5-full';
    const composed = composeArtistPromptFields({
      prompt: '',
      negative: '',
      selectedArtistId,
      cameraConfig,
      baibaiArtistLib: bbiLib,
      channel: 'chatu8',
    });
    artistLabel = composed.artistName || '智绘姬当前风格';
    artistPromptStr = composed.prompt || '';
    qualityStr = NAI_DEFAULT_QUALITY_TAGS['nai-diffusion-4-5-full'];
    fixedNegativeStr = dedupeJoinCommaParts([NAI_DEFAULT_UNDESIRED['nai-diffusion-4-5-full'], composed.negative]);
    supportsCharacters = false;
    channelTitle = '智绘姬 (st-chatu8，单串提示词引擎)';
  } else {
    resolvedModelId = bbStatus.model || bbiLib?.activePlanModel || 'nai-diffusion-4-5-full';
    const defaultQuality = NAI_DEFAULT_QUALITY_TAGS[resolvedModelId] || NAI_DEFAULT_QUALITY_TAGS['nai-diffusion-4-5-full'];
    const defaultUc = NAI_DEFAULT_UNDESIRED[resolvedModelId] || NAI_DEFAULT_UNDESIRED['nai-diffusion-4-5-full'];
    const composed = composeArtistPromptFields({
      prompt: '',
      negative: '',
      selectedArtistId,
      cameraConfig,
      baibaiArtistLib: bbiLib,
      channel: 'baibai',
    });
    // Effective artist string = local override (if applied) + BaiBai active plan artist string
    artistPromptStr = dedupeJoinCommaParts([composed.prompt, bbiLib?.activeArtistPrompt || '']);
    qualityStr = trimPromptSegment(bbiLib?.activeArtistQuality || '') || defaultQuality;
    fixedNegativeStr = dedupeJoinCommaParts([defaultUc, composed.negative, bbiLib?.activeArtistNegative || '']);
    artistLabel = composed.applied
      ? composed.artistName
      : (bbiLib?.activeArtistName ? `柏宝绘方案「${bbiLib.activeArtistName}」` : '跟随柏宝绘当前方案');
    supportsCharacters = bbStatus.available ? Boolean(bbStatus.supportsCharacters) : true;
    const backendTag = bbStatus.backend || 'nai';
    channelTitle = `柏宝绘 (${backendTag}${bbStatus.model ? ` · 模型：${bbStatus.model}` : ''})`;
  }

  const ceiling = resolveModelTokenCeilingInfo(resolvedModelId);
  const artistTokens = estimateNaiPromptTokens(artistPromptStr);
  const qualityTokens = estimateNaiPromptTokens(qualityStr);
  const fixedPositiveTokens = artistTokens + qualityTokens;
  const fixedNegativeTokens = estimateNaiPromptTokens(fixedNegativeStr);

  // Stage-1 total positive allowance = safePositiveCeiling - fixedPositiveTokens
  const rawRemainingPositiveTokens = ceiling.safePositiveCeiling - fixedPositiveTokens;
  const budgetOverrun = rawRemainingPositiveTokens < 120;
  const maxFirstStagePositiveTokens = Math.max(120, rawRemainingPositiveTokens);

  const cleanLocked = (Array.isArray(lockedCharacterEntries) ? lockedCharacterEntries : [])
    .filter((it) => isPlainObject(it) && it.name && Number.isFinite(it.tokens) && it.tokens > 0)
    .slice(0, 4);

  // Estimate worst-case in-frame locked appearance cost (1 person for avatar, up to 2 typical for social media)
  const typicalAppearanceReserve = scope === 'avatar_studio'
    ? (cleanLocked[0]?.tokens || 0)
    : cleanLocked.slice(0, 2).reduce((acc, it) => acc + it.tokens, 0);

  const desiredFloor = scope === 'avatar_studio' ? 95 : 130;
  const desiredCeil = scope === 'avatar_studio' ? 155 : 210;
  const availableForNewDetails = Math.max(65, maxFirstStagePositiveTokens - typicalAppearanceReserve);

  // Dynamically clamp so netDetailFloor <= netDetailCeil ALWAYS holds even with ultra-long 260t artist strings!
  const netDetailCeil = Math.min(desiredCeil, Math.max(65, availableForNewDetails - 8));
  const netDetailFloor = Math.min(desiredFloor, Math.max(48, netDetailCeil - 35));

  return {
    channelTitle,
    modelLabel: ceiling.modelLabel,
    supportsCharacters,
    isV5Medium: ceiling.isV5Medium,
    poolNote: ceiling.poolNote,
    hardPositiveLimit: ceiling.hardPositiveLimit,
    safePositiveCeiling: ceiling.safePositiveCeiling,
    artistLabel,
    artistTokens,
    qualityTokens,
    fixedPositiveTokens,
    fixedNegativeTokens,
    rawRemainingPositiveTokens,
    budgetOverrun,
    maxFirstStagePositiveTokens,
    lockedCharacters: cleanLocked,
    typicalAppearanceReserve,
    netDetailFloor,
    netDetailCeil,
  };
}

export function buildBackendHintText(
  imageStatus,
  channel = 'baibai',
  {
    selectedPlan = null,
    selectedArtistId = 'follow_plugin',
    cameraConfig = null,
    lockedCharacterEntries = [],
    scope = 'media_tagger',
  } = {}
) {
  const rep = computeNaiTokenBudgetReport({
    imageStatus,
    channel,
    selectedPlan,
    selectedArtistId,
    cameraConfig,
    lockedCharacterEntries,
    scope,
  });

  const charRuleLine = rep.supportsCharacters
    ? (scope === 'avatar_studio'
        ? '原生支持 char: 角色独立分栏与 nl: 英文自然语言。有人物本人出镜时，请在 prompt 写全局构图、视角、场景与光影，在 char: 写单人外貌、服装、三层微表情与姿态动作，并输出 nl: 英文自然语言句。'
        : '原生支持多角色 char: 独立分栏与 nl: 英文自然语言。当画面有 1～3 位明确可见人物时，请使用 char: 角色名 | 外貌服装微表情动作Tag | 单人英文描述 分栏，在全局 prompt 与全局 nl 仅写环境、机位、光影与空间关系。')
    : '当前后端为单串提示词模式（不支持独立多角色分栏）。请直接将画面环境与出镜人物外貌、服装、微表情动作自然整合进 prompt 与 nl 字段（即使写出 char: 发送时也会自动合并进 prompt）。';

  const charCostLine = rep.lockedCharacters.length > 0
    ? `· 已锁定角色固定外貌单价：${rep.lockedCharacters.map((c) => `${c.name}≈${c.tokens}t`).join(' ｜ ')}（仅实际入镜并抄入 char: 的角色计入你的正向输出总额）`
    : '· 已锁定角色固定外貌单价：当前无预锁定外貌开销（全部正向额度均可用于构建画面与新人物特征）';

  const negLine = rep.isV5Medium
    ? `· 独立负面池状态：V5 Medium 14步极速模式已自动锁定官方负面词（约 ${rep.fixedNegativeTokens} / 512t，与正面池物理独立，完全不扣正面额度）。`
    : `· 独立负面池状态：后台默认 Heavy UC + 画师附带负面词已占 ${rep.fixedNegativeTokens} / 512 tokens（与正面池物理独立，完全不扣正面额度！）=> 本次 negative: 仅需写 15 ～ 35 tokens（4～7 个本图定向排雷词）。`;

  const hardLimitLine = rep.budgetOverrun
    ? `  - 【防截断硬上限】：真实余量仅 ${Math.max(0, rep.rawRemainingPositiveTokens)} tokens（${rep.safePositiveCeiling} - ${rep.fixedPositiveTokens} = ${rep.rawRemainingPositiveTokens}t，当前画师串已逼近/超出安全红线！）；按保底紧凑上限 ${rep.maxFirstStagePositiveTokens} tokens 核算，建议精简画师串或切换 V5 Full；`
    : `  - 【防截断硬上限】：总计严禁超过 ${rep.maxFirstStagePositiveTokens} tokens（${rep.safePositiveCeiling} - ${rep.fixedPositiveTokens}）；`;
  const tightNote = (rep.typicalAppearanceReserve + rep.netDetailFloor > rep.maxFirstStagePositiveTokens)
    ? '（注：已锁人物外貌占比较高，请优先保障构图、核心交互与主表情，避免重复赘述）'
    : '';

  return [
    `· 出图通道：${rep.channelTitle} ｜ ${charRuleLine}`,
    `· 正面池总容量：${rep.poolNote}`,
    `· 第二棒后台已预扣固定正面开销：画师串（${rep.artistLabel}，${rep.artistTokens}t）+ 质量尾缀（${rep.qualityTokens}t）= ${rep.fixedPositiveTokens} tokens（后台自动拼接，切勿重复写出）`,
    charCostLine,
    `· 本次第一棒正向总输出预算（prompt + nl${rep.supportsCharacters ? ' + 全部入镜 char' : ''} 合计）：`,
    hardLimitLine,
    `  - 【防缩水丰满度硬下限】：扣除照抄的固定外貌词后，专门留给你刻画「具体环境道具 + 机位景深 + 定向光源色调 + 服装颜色剪裁材质 + 三层原子微表情 + 重心姿态与手部交互 + 英文 nl」的【新增画面净创作词量】必须写满 ${rep.netDetailFloor} ～ ${rep.netDetailCeil} tokens！切勿因顾虑超限而偷懒写成寥寥几个干瘪孤立词！${tightNote}`,
    negLine,
  ].join('\n');
}

function collectCandidateAppearancesWithMeta({
  namesToCheck = [],
  scanText = '',
  charName = '',
  userName = '',
  userPersona = '',
  context = null,
  baibaiCharacters = [],
  chatAppearances = null,
  dirContacts = [],
  baibaiMemoryText = '',
}) {
  const lines = [];
  const lockedEntries = [];
  const seen = new Set();
  let hasUnregistered = false;
  const addLine = (key, text) => {
    const k = normalizeAppearanceKey(key);
    if (!k || seen.has(k) || !text) return;
    seen.add(k);
    lines.push(text);
  };

  const bbiList = Array.isArray(baibaiCharacters) ? baibaiCharacters : [];
  const appMap = isPlainObject(chatAppearances) ? chatAppearances : {};
  const contactsList = Array.isArray(dirContacts) ? dirContacts : [];
  const hay = String(scanText || '').toLowerCase();
  const priorityNames = new Set(
    namesToCheck.map((n) => normalizeAppearanceKey(n)).filter(Boolean)
  );
  const userNorm = normalizeAppearanceKey(userName);

  // Tier 1: BaiBai STBaiBaiImage.getCharacters() (with fields.fandom seamless support)
  for (const ch of bbiList) {
    const cn = String(ch?.name || '').trim();
    if (!cn) continue;
    const norm = normalizeAppearanceKey(cn);
    if (priorityNames.has(norm) || (hay && hay.includes(cn.toLowerCase()))) {
      const fandom = normalizeFandomText(ch?.fields?.fandom);
      const effectiveTag = prependFandomTagIfMissing(ch.tag, fandom);
      const charTokens = estimateNaiPromptTokens([effectiveTag, ch.nl].filter(Boolean).join(', '));
      const fandomBadge = fandom ? ` [同人身份词置首: ${fandom}]` : '';
      const tokenBadge = charTokens > 0 ? ` · 固定外貌约 ${charTokens}t` : '';
      const parts = [`- ${cn} [固定外貌已锁定（来源：柏宝绘角色库${tokenBadge}）]${fandomBadge}`];
      if (effectiveTag) parts.push(`  Tag: ${effectiveTag}`);
      if (ch.nl) parts.push(`  NL: ${ch.nl}`);
      if (!effectiveTag && !ch.nl && ch.desc) parts.push(`  描述: ${ch.desc}`);
      addLine(cn, parts.join('\n'));
      if (charTokens > 0) {
        lockedEntries.push({ name: cn, tag: effectiveTag, nl: ch.nl || '', tokens: charTokens, source: 'baibai' });
      }
      if (userNorm && norm === userNorm) seen.add('__self__');
    }
  }

  // Tier 2: Chat-scoped chatState.appearances
  for (const [k, entry] of Object.entries(appMap)) {
    if (!isPlainObject(entry) || (!entry.tag && !entry.nl)) continue;
    const displayName = entry.name || (k === '__self__' ? (userName || '玩家') : k);
    const norm = k === '__self__' ? (userNorm || '__self__') : normalizeAppearanceKey(displayName);
    if (seen.has(norm) || (k === '__self__' && seen.has('__self__'))) continue;
    const mentioned = priorityNames.has(norm)
      || (k === '__self__' && userNorm && priorityNames.has(userNorm))
      || (hay && displayName && hay.includes(displayName.toLowerCase()));
    if (!mentioned) continue;
    const charTokens = estimateNaiPromptTokens([entry.tag, entry.nl].filter(Boolean).join(', '));
    const tokenBadge = charTokens > 0 ? ` · 固定外貌约 ${charTokens}t` : '';
    const parts = [`- ${displayName} [固定外貌已锁定（来源：本聊天外貌锚点本${tokenBadge}）]`];
    if (entry.tag) parts.push(`  Tag: ${entry.tag}`);
    if (entry.nl) parts.push(`  NL: ${entry.nl}`);
    addLine(displayName, parts.join('\n'));
    if (charTokens > 0) {
      lockedEntries.push({ name: displayName, tag: entry.tag || '', nl: entry.nl || '', tokens: charTokens, source: 'chat' });
    }
    if (k === '__self__') seen.add('__self__');
  }

  // Tier 3: Unregistered characters — provide available reference + auto-lock instruction
  const pushUnreg = (displayName, refText) => {
    const norm = normalizeAppearanceKey(displayName);
    if (!norm || seen.has(norm)) return;
    hasUnregistered = true;
    const bits = [`- ${displayName}（尚未建立固定外貌锚点）`];
    if (refText) bits.push(`  可用参考：${refText}`);
    addLine(displayName, bits.join('\n'));
  };

  if (charName && !seen.has(normalizeAppearanceKey(charName))) {
    const charNorm = normalizeAppearanceKey(charName);
    if (priorityNames.has(charNorm) || (hay && hay.includes(charName.toLowerCase()))) {
      const desc = getHostCharDescription(context);
      pushUnreg(charName, desc ? desc.slice(0, 600) : '暂无角色卡外貌文字，请结合人设与上下文设定');
    }
  }

  if (userName && !seen.has(userNorm) && !seen.has('__self__')) {
    if (priorityNames.has(userNorm) || (hay && hay.includes(userName.toLowerCase()))) {
      const cleanPersona = clampString(userPersona, 600, '');
      pushUnreg(userName, cleanPersona || '暂无玩家人设外貌文字，请结合上下文设定');
    }
  }

  for (const rawName of namesToCheck) {
    const cleanName = String(rawName || '').trim();
    const norm = normalizeAppearanceKey(cleanName);
    if (!cleanName || !norm || seen.has(norm)) continue;
    const dir = contactsList.find((c) => normalizeAppearanceKey(c?.name) === norm) || null;
    pushUnreg(cleanName, dir ? formatDirectoryContactLine(dir) : '');
  }

  if (baibaiMemoryText && (lines.length === 0 || hasUnregistered)) {
    lines.push(`（柏宝书人物状态参考）\n${String(baibaiMemoryText).slice(0, 500)}`);
  }

  if (hasUnregistered || lines.length === 0) {
    lines.push(UNREGISTERED_APPEARANCE_HINT);
  }

  return {
    text: lines.join('\n'),
    lockedEntries,
  };
}

function collectCandidateAppearancesText(opts) {
  return collectCandidateAppearancesWithMeta(opts).text;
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
  selectedPlan = null,
  selectedArtistId = 'follow_plugin',
  cameraConfig = null,
  baibaiMemoryText = '',
  userDirection = '',
} = {}) {
  const apps = isPlainObject(chatState?.apps) ? chatState.apps : {};
  const dirContacts = Array.isArray(apps.contacts?.items) ? apps.contacts.items : [];
  const fbMatchedPost = appId === 'facebook'
    ? (apps.facebook?.posts || []).find((x) => x && x.id === target.postId) || null
    : null;
  const fbMatchedStory = (appId === 'facebook' && !fbMatchedPost)
    ? (apps.facebook?.stories || []).find((x) => x && x.id === target.postId) || null
    : null;
  const sceneKind = (appId === 'facebook' && (target.isStory || fbMatchedStory))
    ? 'Facebook Story 竖版限时快拍（3:4 竖构图优先）'
    : (SCENE_KIND_LABELS[appId] || `${appId} 配图`);
  const caption = clampString(
    formatCleanBilingualContext(target.caption || '', { both: true }),
    800,
    '一张手机拍摄的日常照片'
  );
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
    const isGroupChat = Boolean(
      contact?.isGroup
      || (Array.isArray(contact?.members) && contact.members.length >= 2)
    );
    const msgs = Array.isArray(contact?.messages) ? contact.messages : [];
    const idx = msgs.findIndex((m) => m && m.id === target.messageId);
    const center = idx >= 0 ? idx : Math.max(0, msgs.length - 1);
    const start = Math.max(0, center - 6);
    const end = Math.min(msgs.length, center + 3);
    const windowLines = msgs.slice(start, end).map((m, i) => {
      const senderName = m.side === 'me'
        ? userName
        : (clampString(m.sender || '', 60, '') || (!isGroupChat ? contact?.name : '') || '对方');
      if (senderName && senderName !== '对方') namesToCheck.push(senderName);
      const marker = (start + i === center) ? '【←当前要显影的这张照片】' : '';
      const msgText = m.translation
        ? `${formatCleanBilingualContext(m.original)}（译：${formatCleanBilingualContext(m.translation)}）`
        : formatCleanBilingualContext(m.original, { both: true });
      return `${senderName}: ${msgText}${marker}`;
    });
    const rel = clampString(contact?.memory?.relationshipStatus || '', 200, '');
    if (contact?.name && !isGroupChat) namesToCheck.push(contact.name);
    if (isGroupChat && Array.isArray(contact?.members)) {
      contact.members.slice(0, 6).forEach((mem) => { if (mem) namesToCheck.push(mem); });
    }
    namesToCheck.push(userName);
    sourceContext = [
      isGroupChat
        ? `群聊会话：${contact?.name || '群聊'}（成员：${(contact?.members || []).join('、')}）`
        : `私聊对象：${contact?.name || target.contactName || charName}`,
      rel ? `当前关系状态：${rel}` : '',
      '【图片前后对话窗口】',
      windowLines.join('\n') || `（照片内容：${caption}）`,
    ].filter(Boolean).join('\n');
  } else if (appId === 'weibo') {
    const post = (apps.weibo?.posts || []).find((p) => p && p.id === target.postId) || null;
    const wbCleanBody = post?.content
      ? formatCleanBilingualContext(extractWeiboMediaSegments(post.content).cleanText || post.content, { both: true })
      : '';
    const cmts = Array.isArray(post?.comments) ? post.comments.slice(0, 5) : [];
    sourceContext = [
      post?.topicTag ? `话题：${post.topicTag}` : '',
      `博文正文：${wbCleanBody || caption}`,
      cmts.length > 0
        ? `【前 ${cmts.length} 条评论】\n${cmts.map((c) => `- ${c.authorName || '网友'}: ${formatCleanBilingualContext(c.content)}`).join('\n')}`
        : '',
    ].filter(Boolean).join('\n');
  } else if (appId === 'wechat') {
    const m = (apps.wechat?.moments || []).find((x) => x && x.id === target.postId) || null;
    const wxBody = formatCleanBilingualContext(m?.text ?? m?.content ?? '', { both: true });
    const cmts = Array.isArray(m?.comments) ? m.comments.slice(0, 5) : [];
    sourceContext = [
      m?.location ? `定位：${m.location}` : '',
      `朋友圈正文：${wxBody || caption}`,
      cmts.length > 0
        ? `【前 ${cmts.length} 条评论】\n${cmts.map((c) => `- ${c.author || c.authorName || '好友'}${c.target ? ` 回复 ${c.target}` : ''}: ${formatCleanBilingualContext(c.content ?? c.text ?? '')}`).join('\n')}`
        : '',
    ].filter(Boolean).join('\n');
  } else if (appId === 'x') {
    const p = (apps.x?.posts || []).find((x) => x && x.id === target.postId) || null;
    const xBody = formatCleanBilingualContext(p?.text ?? p?.content ?? '', { both: true });
    const replies = Array.isArray(p?.replies) ? p.replies.slice(0, 5) : [];
    sourceContext = [
      `推文正文：${xBody || caption}`,
      replies.length > 0
        ? `【前 ${replies.length} 条回复】\n${replies.map((r) => `- ${r.authorName || r.authorHandle || '网友'}: ${formatCleanBilingualContext(r.text ?? r.content ?? '')}`).join('\n')}`
        : '',
    ].filter(Boolean).join('\n');
  } else if (appId === 'facebook') {
    const p = fbMatchedPost;
    const fbPeople = Array.isArray(apps.facebook?.people) ? apps.facebook.people : [];
    const fbViewerId = apps.facebook?.viewer?.id || 'me';
    const resolveFbAuthor = (c) => {
      if (c?.authorName) return c.authorName;
      const aid = String(c?.author || '').trim();
      if (!aid) return '好友';
      if (aid === fbViewerId || aid === 'me') return userName;
      const hit = fbPeople.find((person) => person && person.id === aid);
      return hit?.name || aid;
    };
    if (p) {
      const fbBody = formatCleanBilingualContext(p.text ?? p.content ?? '', { both: true });
      const cmts = Array.isArray(p.comments) ? p.comments.slice(0, 5) : [];
      sourceContext = [
        p.feeling ? `心情/状态：${p.feeling}` : '',
        p.people || p.taggedPeople ? `同行人：${p.people || p.taggedPeople}` : '',
        p.location ? `定位：${p.location}` : '',
        `帖子正文：${fbBody || caption}`,
        cmts.length > 0
          ? `【前 ${cmts.length} 条评论】\n${cmts.map((c) => `- ${resolveFbAuthor(c)}: ${formatCleanBilingualContext(c.text ?? c.content ?? '')}`).join('\n')}`
          : '',
      ].filter(Boolean).join('\n');
    } else if (fbMatchedStory) {
      const cleanStoryAlt = formatCleanBilingualContext(fbMatchedStory.image?.alt || '', { both: true });
      const cleanStoryText = formatCleanBilingualContext(fbMatchedStory.text || '', { both: true });
      sourceContext = [
        '载体特性：Facebook 24小时限时竖版快拍（日常随手一拍瞬间）',
        cleanStoryAlt ? `快拍画面简述：${cleanStoryAlt}` : '',
        cleanStoryText ? `快拍配文短句：${cleanStoryText}` : '',
      ].filter(Boolean).join('\n');
    } else {
      sourceContext = `快拍/动态描述：${caption}`;
    }
  } else if (appId === 'forum') {
    const p = (apps.forum?.posts || []).find((x) => x && x.id === target.postId) || null;
    const rdTitle = formatCleanBilingualContext(p?.title || '', { both: true });
    const rdBody = formatCleanBilingualContext(p?.body || '', { both: true });
    const cmts = Array.isArray(p?.comments) ? p.comments.slice(0, 5) : [];
    sourceContext = [
      p?.community ? `版块：${p.community}` : '',
      rdTitle ? `帖子标题：${rdTitle}` : '',
      `帖子正文：${rdBody || caption}`,
      cmts.length > 0
        ? `【前 ${cmts.length} 条楼层】\n${cmts.map((c) => `- ${c.author || '网友'}: ${formatCleanBilingualContext(c.body || '')}`).join('\n')}`
        : '',
    ].filter(Boolean).join('\n');
  } else if (appId === 'live') {
    const lv = apps.live || {};
    const roomId = target.postId || lv.activeRoomId || '';
    const room = (Array.isArray(lv.rooms) ? lv.rooms : []).find((r) => r && r.id === roomId) || null;
    const streamer = clampString(room?.hostName || lv.streamerName || authorName || charName, 60, charName);
    if (streamer) namesToCheck.push(streamer);
    const rawScenes = (Array.isArray(room?.scenes) && room.scenes.length > 0)
      ? room.scenes
      : (Array.isArray(lv.scenes) ? lv.scenes : []);
    const recentScenes = rawScenes.slice(-2).map((s) => s?.text || '').filter(Boolean);
    const rawCmts = (Array.isArray(room?.comments) && room.comments.length > 0)
      ? room.comments
      : (Array.isArray(lv.comments) ? lv.comments : []);
    const recentCmts = rawCmts.filter((c) => c && c.kind !== 'sys').slice(-5);
    sourceContext = [
      `直播间主播：${streamer}`,
      (room?.title || lv.title) ? `直播间标题：${room?.title || lv.title}` : '',
      room?.hostTag ? `直播分区：${room.hostTag}` : '',
      recentScenes.length > 0
        ? `【当前直播镜头实况】\n${recentScenes.join('\n\n')}`
        : `【当前直播镜头实况】\n${caption}`,
      recentCmts.length > 0
        ? `【公屏最新弹幕】\n${recentCmts.map((c) => `- ${c.user || '观众'}: ${c.text}`).join('\n')}`
        : '',
    ].filter(Boolean).join('\n');
  }

  const candMeta = collectCandidateAppearancesWithMeta({
    namesToCheck,
    scanText: `${authorProfile}\n${targetCaption}\n${sourceContext}\n${userDirection}`,
    charName,
    userName,
    userPersona,
    context,
    baibaiCharacters: imageStatus?.baibaiCharacters || [],
    chatAppearances: chatState?.appearances || {},
    dirContacts,
    baibaiMemoryText,
  });

  const effectiveArtistId = selectedArtistId || cameraConfig?.socialArtistId || 'follow_plugin';

  return {
    sceneKind,
    authorProfile,
    targetCaption,
    sourceContext,
    candidateAppearances: candMeta.text,
    backendHint: buildBackendHintText(imageStatus, channel, {
      selectedPlan,
      selectedArtistId: effectiveArtistId,
      cameraConfig,
      lockedCharacterEntries: candMeta.lockedEntries,
      scope: 'media_tagger',
    }),
    userDirection: clampString(userDirection, 500, ''),
  };
}

/**
 * Builds the 5 macro fields for `avatar_studio` (`{{cp_av_*}}`, including live Token Budget `backendHint`).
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
  channel = 'baibai',
  selectedPlan = null,
  selectedArtistId = 'follow_plugin',
  cameraConfig = null,
  baibaiMemoryText = '',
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
  const extraLines = [];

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
    extraLines.push('注意：这是玩家用来隐身吃瓜的匿名小号，头像通常不会放本人死板正脸照，偏爱神秘半遮脸、沙雕萌宠、局部小物或氛围代餐！');
  } else if (isXPriv) {
    targetType = '玩家 X 锁推私密小号';
    displayName = apps.x?.accounts?.priv?.displayName || apps.x?.accounts?.priv?.handle || displayName || '锁推小号';
    if (apps.x?.accounts?.priv?.bio) extraLines.push(`锁推简介：${apps.x.accounts.priv.bio}`);
    extraLines.push('注意：这是玩家私密锁推小号，头像偏爱情绪氛围图、暗调胶片、半遮脸自拍或可爱小动物，低调隐秘。');
  } else if (isMainChar) {
    targetType = `核心主角色（${charName}）`;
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

  // 3-tier waterfall appearance anchor resolution (+ fields.fandom & token cost tracking)
  let appearance = '';
  const lockedEntries = [];
  const nameCandidates = [displayName, isSelf ? userName : '', isMainChar ? charName : ''].filter(Boolean);
  const bbiMatch = (!isWeiboAlt && !isXPriv)
    ? findMatchingBaiBaiCharacter(nameCandidates, imageStatus?.baibaiCharacters)
    : null;
  const chatAppMatch = (!isWeiboAlt && !isXPriv && !bbiMatch)
    ? findChatAppearanceEntry(chatState?.appearances, nameCandidates, { isSelf, userName })
    : null;

  if (bbiMatch) {
    const fandom = normalizeFandomText(bbiMatch?.fields?.fandom);
    const effectiveTag = prependFandomTagIfMissing(bbiMatch.tag, fandom);
    const charTokens = estimateNaiPromptTokens([effectiveTag, bbiMatch.nl].filter(Boolean).join(', '));
    const fandomBadge = fandom ? ` [同人身份词置首: ${fandom}]` : '';
    const tokenBadge = charTokens > 0 ? ` · 固定外貌约 ${charTokens}t` : '';
    const bits = [`【命中柏宝绘角色外貌库：${bbiMatch.name}】[固定外貌已锁定（来源：柏宝绘角色库${tokenBadge}）]${fandomBadge}`];
    if (effectiveTag) bits.push(`Tag: ${effectiveTag}`);
    if (bbiMatch.nl) bits.push(`NL: ${bbiMatch.nl}`);
    if (!effectiveTag && !bbiMatch.nl && bbiMatch.desc) bits.push(`描述: ${bbiMatch.desc}`);
    appearance = bits.join('\n');
    if (charTokens > 0) {
      lockedEntries.push({ name: bbiMatch.name, tag: effectiveTag, nl: bbiMatch.nl || '', tokens: charTokens, source: 'baibai' });
    }
  } else if (chatAppMatch) {
    const charTokens = estimateNaiPromptTokens([chatAppMatch.entry.tag, chatAppMatch.entry.nl].filter(Boolean).join(', '));
    const tokenBadge = charTokens > 0 ? ` · 固定外貌约 ${charTokens}t` : '';
    const bits = [`【本聊天外貌锚点本：${chatAppMatch.entry.name}】[固定外貌已锁定（来源：本聊天外貌锚点本${tokenBadge}）]`];
    if (chatAppMatch.entry.tag) bits.push(`Tag: ${chatAppMatch.entry.tag}`);
    if (chatAppMatch.entry.nl) bits.push(`NL: ${chatAppMatch.entry.nl}`);
    appearance = bits.join('\n');
    if (charTokens > 0) {
      lockedEntries.push({ name: chatAppMatch.entry.name, tag: chatAppMatch.entry.tag || '', nl: chatAppMatch.entry.nl || '', tokens: charTokens, source: 'chat' });
    }
  } else if (isWeiboAlt || isXPriv) {
    appearance = '（匿名/私密小号，无需套用真人建档锚点，请围绕小号网名、简介气质与当前模式设计网感头像）';
  } else {
    const refBits = [];
    if (isSelf && userPersona) {
      refBits.push(`【玩家人设外貌参考】\n${clampString(userPersona, 800, '')}`);
    } else if (isMainChar) {
      const desc = getHostCharDescription(context);
      if (desc) refBits.push(`【主角色卡外貌参考】\n${desc.slice(0, 800)}`);
    } else {
      const dirContacts = Array.isArray(apps.contacts?.items) ? apps.contacts.items : [];
      const dirHit = dirContacts.find((c) => normalizeAppearanceKey(c?.name) === normalizeAppearanceKey(displayName));
      if (dirHit) refBits.push(`【通讯录名片参考】\n${formatDirectoryContactLine(dirHit)}`);
    }
    if (baibaiMemoryText) {
      refBits.push(`【柏宝书人物状态参考】\n${String(baibaiMemoryText).slice(0, 400)}`);
    }
    refBits.push(UNREGISTERED_APPEARANCE_HINT);
    appearance = refBits.join('\n\n');
  }

  const styleModeText = styleMode === 'portrait_face'
    ? '【全员露脸肖像模式】必须让该角色本人清晰出镜的 1:1 自然半身像或头肩特写（如随手抓拍、侧颜回眸、自然光人像、对镜半身），严禁死板正面证件照或纯白底大头照！（若是匿名小号也可画带墨镜/口罩/遮脸手机的自拍）'
    : '【真实网感人设模式】贴合真实社交媒体用户的头像心理学：按人物性格、年龄与身份自由选择最像 TA 会换的头像——可以是随手对镜自拍、侧颜抓拍、不露脸的手部/穿搭/咖啡局部特写、自家猫猫狗狗、长辈风格风景花卉、或是小号搞怪代餐，严禁千篇一律证件照！';

  const effectivePlan = selectedPlan || (cameraConfig ? resolveActiveImagePlan(cameraConfig, 'avatar').plan : null);
  const effectiveArtistId = selectedArtistId || cameraConfig?.avatarArtistId || 'follow_plugin';
  const effectiveChannel = channel || cameraConfig?.channel || 'baibai';

  const backendHint = buildBackendHintText(imageStatus, effectiveChannel, {
    selectedPlan: effectivePlan,
    selectedArtistId: effectiveArtistId,
    cameraConfig,
    lockedCharacterEntries: lockedEntries,
    scope: 'avatar_studio',
  });

  return {
    targetProfile,
    appearance,
    styleMode: styleModeText,
    backendHint,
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

const VALID_PHOTO_KINDS = new Set(['avatar', 'social', 'imessage', 'upload']);

export function createFreshPhotosState() {
  return {
    items: [],
  };
}

const PHOTO_ITEM_NORM_CACHE = new WeakMap();

export function normalizePhotoItem(raw, fallbackIdx = 0) {
  if (!isPlainObject(raw)) return null;
  const cached = PHOTO_ITEM_NORM_CACHE.get(raw);
  if (
    cached
    && cached.id === raw.id
    && cached.url === raw.url
    && cached.thumbUrl === raw.thumbUrl
    && cached.thumbDiskPath === raw.thumbDiskPath
    && cached.diskPath === raw.diskPath
    && cached.favorite === raw.favorite
    && cached.title === raw.title
    && cached.caption === raw.caption
    && cached.prompt === raw.prompt
    && cached.negative === raw.negative
    && cached.byteSize === raw.byteSize
    && cached.size === raw.size
    && cached.width === raw.width
    && cached.height === raw.height
  ) {
    return cached.value;
  }

  const url = toDisplayImageUrl(raw.url || '');
  if (!url) return null;
  // Thumbnails allow disk/http URLs or compact inline thumbnails (<= 160KB base64) without bloating state
  const rawThumb = typeof raw.thumbUrl === 'string' ? raw.thumbUrl.trim() : '';
  const thumbUrl = rawThumb
    ? toDisplayImageUrl(sanitizeGeneratedImageUrl(rawThumb, { maxDataLen: 180000 }))
    : '';
  const thumbDiskPath = normalizeDiskImagePath(raw.thumbDiskPath || '');

  const id = clampString(raw.id, 80, '') || `ph_${Date.now().toString(36)}_${fallbackIdx}`;
  const kind = VALID_PHOTO_KINDS.has(raw.kind) ? raw.kind : 'social';
  const characters = Array.isArray(raw.characters)
    ? raw.characters
      .filter((c) => isPlainObject(c))
      .slice(0, 6)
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
  const normalized = {
    id,
    url,
    diskPath: normalizeDiskImagePath(raw.diskPath || ''),
    thumbUrl,
    thumbDiskPath,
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
    rawPrompt: clampString(raw.rawPrompt, 4000, ''),
    nl: clampString(raw.nl, 2000, ''),
    negative: clampString(raw.negative, 2000, ''),
    rawNegative: clampString(raw.rawNegative, 2000, ''),
    characters,
    artistName: clampString(raw.artistName, 100, ''),
    seed,
    backend: clampString(raw.backend, 40, ''),
    format: clampString(raw.format, 16, 'webp'),
    size: VALID_IMAGE_SIZES.has(raw.size)
      ? raw.size
      : ((kind === 'upload' || raw.sourceApp === 'upload') ? '' : 'square'),
    width: Math.max(0, Math.min(32768, Math.round(Number(raw.width) || 0))),
    height: Math.max(0, Math.min(32768, Math.round(Number(raw.height) || 0))),
    byteSize: Math.max(0, Math.round(Number(raw.byteSize) || 0)),
    favorite: Boolean(raw.favorite),
    createdAt: Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0
      ? Math.round(Number(raw.createdAt))
      : Date.now(),
  };

  PHOTO_ITEM_NORM_CACHE.set(raw, {
    id: raw.id,
    url: raw.url,
    thumbUrl: raw.thumbUrl,
    thumbDiskPath: raw.thumbDiskPath,
    diskPath: raw.diskPath,
    favorite: raw.favorite,
    title: raw.title,
    caption: raw.caption,
    prompt: raw.prompt,
    negative: raw.negative,
    byteSize: raw.byteSize,
    size: raw.size,
    width: raw.width,
    height: raw.height,
    value: normalized,
  });
  PHOTO_ITEM_NORM_CACHE.set(normalized, {
    id: normalized.id,
    url: normalized.url,
    thumbUrl: normalized.thumbUrl,
    thumbDiskPath: normalized.thumbDiskPath,
    diskPath: normalized.diskPath,
    favorite: normalized.favorite,
    title: normalized.title,
    caption: normalized.caption,
    prompt: normalized.prompt,
    negative: normalized.negative,
    byteSize: normalized.byteSize,
    size: normalized.size,
    width: normalized.width,
    height: normalized.height,
    value: normalized,
  });

  return normalized;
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

  // 5. Facebook posts images, recursive comments image, and 24h stories image
  const walkFbCommentsForMark = (comments, postId, depth = 0) => {
    if (!Array.isArray(comments) || depth > 32) return;
    for (const c of comments) {
      if (!c) continue;
      mark(c.image || c.imageUrl, `Facebook评论:${postId}/${c.id}`);
      if (Array.isArray(c.replies) && c.replies.length > 0) {
        walkFbCommentsForMark(c.replies, postId, depth + 1);
      }
    }
  };
  for (const p of (Array.isArray(apps.facebook?.posts) ? apps.facebook.posts : [])) {
    if (!p) continue;
    if (Array.isArray(p.images)) {
      p.images.forEach((img, idx) => mark(img?.url, `Facebook:${p.id}#${idx}`));
    }
    walkFbCommentsForMark(p.comments, p.id);
  }
  for (const st of (Array.isArray(apps.facebook?.stories) ? apps.facebook.stories : [])) {
    if (!st) continue;
    mark(st.image?.url, `Facebook快拍:${st.id}`);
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

  // 8. TikTok LIVE room frames & scene snapshots (both active top-level and lobby rooms[])
  if (isPlainObject(apps.live)) {
    const lv = apps.live;
    mark(lv.frameUrl, `TikTok直播:${lv.streamerName || lv.activeRoomId || '当前直播间'}`);
    for (const sc of (Array.isArray(lv.scenes) ? lv.scenes : [])) {
      if (sc?.imageUrl) mark(sc.imageUrl, `TikTok直播:${lv.streamerName || '场景'}/${sc.id}`);
    }
    for (const r of (Array.isArray(lv.rooms) ? lv.rooms : [])) {
      if (!r) continue;
      mark(r.frameUrl, `TikTok直播:${r.hostName || r.id}`);
      for (const sc of (Array.isArray(r.scenes) ? r.scenes : [])) {
        if (sc?.imageUrl) mark(sc.imageUrl, `TikTok直播:${r.hostName || r.id}/${sc.id}`);
      }
    }
  }

  // 9. AI Assistant thread messages images
  for (const t of (Array.isArray(apps.ai?.threads) ? apps.ai.threads : [])) {
    if (!t || !Array.isArray(t.messages)) continue;
    for (const m of t.messages) {
      if (!m) continue;
      if (Array.isArray(m.images)) {
        m.images.forEach((u, idx) => mark(u, `AI助手:${t.title || t.id}/${m.id}#${idx}`));
      } else if (m.imageUrl) {
        mark(m.imageUrl, `AI助手:${t.title || t.id}/${m.id}`);
      }
    }
  }

  return { urlSet, usageMap };
}

const CHAT_UPLOAD_DISK_PATH_RE = /^user\/images\/st_cyber_phone\/cp_(?:im|ai|fb)_usr_[A-Za-z0-9_.-]+$/;

export function extractChatUploadDiskPath(rawUrl) {
  const dp = normalizeDiskImagePath(rawUrl);
  return dp && CHAT_UPLOAD_DISK_PATH_RE.test(dp) ? dp : '';
}

/**
 * Finds `/user/images/st_cyber_phone/cp_(?:im|ai)_usr_*` disk files present in `prevChatState`
 * that are no longer referenced anywhere in `nextChatState` (across all apps, avatars, and Photos).
 */
export function diffOrphanedChatUploadDiskPaths(prevChatState, nextChatState = null) {
  const prevRefs = collectReferencedImageUrls(prevChatState).urlSet;
  if (prevRefs.size === 0) return [];
  const nextRefs = nextChatState ? collectReferencedImageUrls(nextChatState).urlSet : new Set();
  const nextPhotoDiskPaths = new Set();
  const nextPhotoItems = Array.isArray(nextChatState?.apps?.photos?.items) ? nextChatState.apps.photos.items : [];
  for (const item of nextPhotoItems) {
    if (!item) continue;
    const dp = normalizeDiskImagePath(item.diskPath || item.url);
    if (dp) nextPhotoDiskPaths.add(dp);
  }
  const orphans = [];
  for (const prevUrl of prevRefs) {
    const dp = extractChatUploadDiskPath(prevUrl);
    if (!dp) continue;
    if (!nextRefs.has(prevUrl) && !nextRefs.has(`/${dp}`) && !nextPhotoDiskPaths.has(dp)) {
      if (!orphans.includes(dp)) orphans.push(dp);
    }
  }
  return orphans;
}

/**
 * Appends a newly generated photo record into `chatState.apps.photos.items` (newest first, never auto-deletes re-rolls).
 */
export function appendPhotoRecord(chatState, record) {
  const srcState = isPlainObject(chatState) ? chatState : {};
  const srcApps = isPlainObject(srcState.apps) ? srcState.apps : {};
  const photos = normalizePhotosState(srcApps.photos);
  const clean = normalizePhotoItem(record, photos.items.length);
  if (!clean) {
    return {
      state: { ...srcState, apps: { ...srcApps, photos } },
      item: null,
    };
  }
  const nextPhotos = {
    items: [clean, ...photos.items].slice(0, MAX_PHOTOS_PER_CHAT),
  };
  return {
    state: {
      ...srcState,
      apps: {
        ...srcApps,
        photos: nextPhotos,
      },
    },
    item: clean,
  };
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
    // 5. Unbind Facebook posts, recursive comments, and 24h stories
    const unbindFbComments = (comments, depth = 0) => {
      if (!Array.isArray(comments) || depth > 32) return;
      for (const c of comments) {
        if (!c) continue;
        if (c.image && urlsToUnbind.has(toDisplayImageUrl(c.image))) c.image = '';
        if (c.imageUrl && urlsToUnbind.has(toDisplayImageUrl(c.imageUrl))) c.imageUrl = '';
        if (Array.isArray(c.replies) && c.replies.length > 0) {
          unbindFbComments(c.replies, depth + 1);
        }
      }
    };
    for (const p of (Array.isArray(next.apps.facebook?.posts) ? next.apps.facebook.posts : [])) {
      if (!p) continue;
      if (Array.isArray(p.images)) {
        for (const img of p.images) {
          if (img && urlsToUnbind.has(toDisplayImageUrl(img.url))) img.url = '';
        }
      }
      unbindFbComments(p.comments);
    }
    for (const st of (Array.isArray(next.apps.facebook?.stories) ? next.apps.facebook.stories : [])) {
      if (st?.image && urlsToUnbind.has(toDisplayImageUrl(st.image.url))) {
        st.image.url = '';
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
    // 8. Unbind TikTok LIVE frames & scene snapshots
    if (isPlainObject(next.apps.live)) {
      const lv = next.apps.live;
      if (lv.frameUrl && urlsToUnbind.has(toDisplayImageUrl(lv.frameUrl))) lv.frameUrl = '';
      for (const sc of (Array.isArray(lv.scenes) ? lv.scenes : [])) {
        if (sc?.imageUrl && urlsToUnbind.has(toDisplayImageUrl(sc.imageUrl))) delete sc.imageUrl;
      }
      for (const r of (Array.isArray(lv.rooms) ? lv.rooms : [])) {
        if (!r) continue;
        if (r.frameUrl && urlsToUnbind.has(toDisplayImageUrl(r.frameUrl))) r.frameUrl = '';
        for (const sc of (Array.isArray(r.scenes) ? r.scenes : [])) {
          if (sc?.imageUrl && urlsToUnbind.has(toDisplayImageUrl(sc.imageUrl))) delete sc.imageUrl;
        }
      }
    }
    // 9. Unbind AI Assistant thread messages so deleted disk photos never leave 404 URLs in history
    for (const t of (Array.isArray(next.apps.ai?.threads) ? next.apps.ai.threads : [])) {
      if (!t || !Array.isArray(t.messages)) continue;
      for (const m of t.messages) {
        if (!m) continue;
        let removedFromMsg = false;
        if (Array.isArray(m.images)) {
          const filtered = m.images.filter((u) => {
            const hit = urlsToUnbind.has(toDisplayImageUrl(u));
            if (hit) removedFromMsg = true;
            return !hit;
          });
          if (filtered.length > 0) {
            m.images = filtered;
          } else {
            delete m.images;
          }
        }
        if (m.imageUrl && urlsToUnbind.has(toDisplayImageUrl(m.imageUrl))) {
          delete m.imageUrl;
          removedFromMsg = true;
        }
        if (removedFromMsg && (!Array.isArray(m.images) || m.images.length === 0)) {
          const curText = typeof (m.content ?? m.text) === 'string' ? String(m.content ?? m.text).trim() : '';
          if (!curText || curText === '[发送了图片]') {
            m.content = '[图片已从相册移除]';
          }
        }
      }
    }
  }

  const keptDiskPaths = new Set();
  for (const it of keptItems) {
    const dp = normalizeDiskImagePath(it.diskPath);
    const tdp = normalizeDiskImagePath(it.thumbDiskPath);
    if (dp) keptDiskPaths.add(dp);
    if (tdp) keptDiskPaths.add(tdp);
  }
  const diskPathsToDeleteLocal = [];
  const diskPathsInherited = [];
  const seenDisk = new Set();

  for (const item of removedItems) {
    const isNative = !item.originChatKey || !currentChatKey || item.originChatKey === currentChatKey;
    for (const rawCandidate of [item.diskPath, item.thumbDiskPath]) {
      const dp = normalizeDiskImagePath(rawCandidate);
      if (!dp || keptDiskPaths.has(dp) || seenDisk.has(dp)) continue;
      seenDisk.add(dp);
      if (isNative) diskPathsToDeleteLocal.push(dp);
      else diskPathsInherited.push(dp);
    }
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
        const findFbCmt = (list, depth = 0) => {
          if (!Array.isArray(list) || depth > 32) return null;
          for (const x of list) {
            if (!x) continue;
            if (x.id === item.sourceCommentId) return x;
            const hit = findFbCmt(x.replies, depth + 1);
            if (hit) return hit;
          }
          return null;
        };
        const c = findFbCmt(p.comments);
        if (c) {
          c.image = item.url;
          return { ok: true, state: next, message: '已将这张图重新贴回 Facebook 评论配图' };
        }
      }
      if (Array.isArray(p.images) && p.images[idx]) {
        p.images[idx].url = item.url;
        return { ok: true, state: next, message: '已将这张图重新贴回 Facebook 帖子配图' };
      }
    }
    const st = (next.apps?.facebook?.stories || []).find((x) => x && x.id === pid);
    if (st) {
      if (!isPlainObject(st.image)) st.image = { url: item.url, alt: st.text || 'Story moment' };
      else st.image.url = item.url;
      return { ok: true, state: next, message: '已将这张图重新贴回 Facebook 快拍' };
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
  } else if (app === 'live') {
    const lv = next.apps?.live;
    if (lv) {
      const rooms = Array.isArray(lv.rooms) ? lv.rooms : [];
      const targetRoom = pid
        ? (rooms.find((r) => r && r.id === pid) || rooms.find((r) => r && r.id === lv.activeRoomId) || null)
        : (rooms.find((r) => r && r.id === lv.activeRoomId) || rooms[0] || null);
      if (targetRoom) {
        targetRoom.frameUrl = item.url;
        if (lv.activeRoomId === targetRoom.id || !lv.activeRoomId) {
          lv.frameUrl = item.url;
        }
        return { ok: true, state: next, message: `已将这张图重新设为「${targetRoom.hostName || '直播间'}」的直播画面` };
      }
      lv.frameUrl = item.url;
      return { ok: true, state: next, message: '已将这张图重新设为当前直播间画面' };
    }
  }

  return { ok: false, state: next, message: '原帖子或消息已被删除，无法自动贴回（仍可在相册查看）' };
}

/**
 * Toggles or sets `favorite` flag on one or more photo records in `chatState.apps.photos.items`.
 */
export function togglePhotoRecordsFavorite(chatState, photoIds = [], forceFavorite = undefined) {
  const idSet = new Set((Array.isArray(photoIds) ? photoIds : [photoIds]).map((x) => String(x || '')).filter(Boolean));
  const srcState = isPlainObject(chatState) ? chatState : {};
  const srcApps = isPlainObject(srcState.apps) ? srcState.apps : {};
  const photos = normalizePhotosState(srcApps.photos);
  if (idSet.size === 0) {
    return { state: { ...srcState, apps: { ...srcApps, photos } }, changedCount: 0, favorite: false };
  }
  const matched = photos.items.filter((it) => idSet.has(it.id));
  if (matched.length === 0) {
    return { state: { ...srcState, apps: { ...srcApps, photos } }, changedCount: 0, favorite: false };
  }
  const targetVal = typeof forceFavorite === 'boolean'
    ? forceFavorite
    : !matched.every((it) => it.favorite === true);
  let changedCount = 0;
  const nextItems = photos.items.map((it) => {
    if (!idSet.has(it.id)) return it;
    if (Boolean(it.favorite) !== targetVal) changedCount += 1;
    return { ...it, favorite: targetVal };
  });
  return {
    state: {
      ...srcState,
      apps: {
        ...srcApps,
        photos: { items: nextItems },
      },
    },
    changedCount,
    favorite: targetVal,
  };
}

function escapeRegexLiteral(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFlexibleCommaPhraseRegex(phrase, anchor = 'end') {
  const parts = String(phrase || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(escapeRegexLiteral);
  if (parts.length === 0) return null;
  const body = parts.join('\\s*,\\s*');
  return anchor === 'start'
    ? new RegExp(`^\\s*,?\\s*${body}(?:\\s*,\\s*|$)`, 'i')
    : new RegExp(`(?:^|,\\s*)${body}\\s*,?\\s*$`, 'i');
}

function stripTrailingDefaultQualityTags(rawPrompt) {
  let text = String(rawPrompt || '').trim();
  if (!text) return '';
  const suffixes = [...new Set(Object.values(NAI_DEFAULT_QUALITY_TAGS).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  const regexList = suffixes.map((s) => buildFlexibleCommaPhraseRegex(s, 'end')).filter(Boolean);
  let changed = true;
  while (changed && text) {
    changed = false;
    for (const re of regexList) {
      if (re.test(text)) {
        text = text.replace(re, '').replace(/^[\s,]+|[\s,]+$/g, '').trim();
        changed = true;
        break;
      }
    }
  }
  return text;
}

function stripLeadingDefaultUndesired(rawNegative) {
  let text = String(rawNegative || '').trim();
  if (!text) return '';
  const prefixes = [...new Set(Object.values(NAI_DEFAULT_UNDESIRED).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  const regexList = prefixes.map((p) => buildFlexibleCommaPhraseRegex(p, 'start')).filter(Boolean);
  let changed = true;
  while (changed && text) {
    changed = false;
    for (const re of regexList) {
      if (re.test(text)) {
        text = text.replace(re, '').replace(/^[\s,]+|[\s,]+$/g, '').trim();
        changed = true;
        break;
      }
    }
  }
  return text;
}

/**
 * Resolves a clean Stage-2 image generation spec directly from stored Photos history
 * so `rerollImageOnly: true` ("重Roll图") skips Stage-1 LLM 100% without double-stacking artist/quality tags.
 */
export function findRerollSpecForTarget(
  chatState,
  {
    kind = 'social',
    appId = '',
    postId = '',
    commentId = '',
    messageId = '',
    mediaIndex = 0,
    avatarTargetKey = '',
    currentUrl = '',
  } = {}
) {
  const photos = normalizePhotosState(chatState?.apps?.photos);
  const items = photos.items;
  if (!Array.isArray(items) || items.length === 0) return null;

  const hasPrompt = (it) => Boolean(it && (String(it.rawPrompt || '').trim() || String(it.prompt || '').trim()));
  let hit = null;

  // 1) First match by currentUrl
  const normCurrentUrl = toDisplayImageUrl(currentUrl || '');
  if (normCurrentUrl) {
    hit = items.find((it) => hasPrompt(it) && toDisplayImageUrl(it.url) === normCurrentUrl) || null;
  }

  // 2) Otherwise, if kind === 'avatar' and avatarTargetKey
  const cleanAvatarKey = clampString(String(avatarTargetKey || ''), 100, '');
  if (!hit && kind === 'avatar' && cleanAvatarKey) {
    hit = items.find((it) => hasPrompt(it) && it.kind === 'avatar' && it.avatarTargetKey === cleanAvatarKey) || null;
  }

  // 3) Otherwise, for social / imessage / live
  const cleanAppId = clampString(String(appId || ''), 40, '');
  const targetPostId = String(messageId || postId || '').trim();
  const targetCommentId = String(commentId || '').trim();
  const targetMediaIndex = Math.max(0, Math.round(Number(mediaIndex) || 0));
  if (!hit && kind !== 'avatar' && cleanAppId && targetPostId) {
    hit = items.find((it) => (
      hasPrompt(it)
      && it.sourceApp === cleanAppId
      && it.sourcePostId === targetPostId
      && String(it.sourceCommentId || '') === targetCommentId
      && Number(it.mediaIndex || 0) === targetMediaIndex
    )) || null;
  }

  if (!hit) return null;

  const hasRawPrompt = Boolean(String(hit.rawPrompt || '').trim());
  const prompt = hasRawPrompt
    ? String(hit.rawPrompt).trim()
    : stripTrailingDefaultQualityTags(hit.prompt || '');
  if (!prompt) return null;

  const hasRawNegative = Boolean(String(hit.rawNegative || '').trim());
  const negative = hasRawNegative
    ? String(hit.rawNegative).trim()
    : (hasRawPrompt ? '' : stripLeadingDefaultUndesired(hit.negative || ''));

  const defaultSize = kind === 'avatar' ? 'square' : 'portrait';
  const size = VALID_IMAGE_SIZES.has(hit.size) ? hit.size : defaultSize;
  const characters = Array.isArray(hit.characters)
    ? hit.characters.map((c) => ({
        name: clampString(c?.name, 80, ''),
        tag: clampString(c?.tag, 1200, ''),
        nl: clampString(c?.nl, 1200, ''),
      }))
    : [];

  return {
    ok: true,
    photoId: hit.id,
    prompt,
    nl: String(hit.nl || '').trim(),
    negative,
    characters,
    size,
  };
}

// ============================================================================
// Metadata-Clean Image Export (Strips PNG/WebP/JPEG chunks + NAI Stealth Alpha)
// ============================================================================

const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_STRIPPED_CHUNKS = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME', 'dSIG', 'meTa']);

function hasPngSignature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 24) return false;
  for (let i = 0; i < 8; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

function hasWebpSignature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 16) return false;
  return (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  );
}

function hasJpegSignature(bytes) {
  return bytes instanceof Uint8Array && bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

function concatUint8Chunks(chunks, totalLength) {
  const out = new Uint8Array(totalLength);
  let pos = 0;
  for (const part of chunks) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

/**
 * Deterministically strips embedded container metadata chunks (NovelAI / SD / EXIF / XMP)
 * from PNG (`tEXt`, `zTXt`, `iTXt`, `eXIf`, `tIME`), WebP (`EXIF`, `XMP `), and JPEG (`COM`, `APP1`, `APP13`).
 */
export function stripImageMetadataBytes(inputBytes) {
  const bytes = inputBytes instanceof Uint8Array
    ? inputBytes
    : (inputBytes instanceof ArrayBuffer ? new Uint8Array(inputBytes) : null);
  if (!bytes || bytes.length === 0) {
    return { bytes: new Uint8Array(0), mimeType: 'image/png', ext: 'png', removedCount: 0, removedChunks: [] };
  }

  // 1. PNG Container
  if (hasPngSignature(bytes)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const kept = [bytes.subarray(0, 8)];
    let totalLen = 8;
    const removedChunks = [];
    let offset = 8;
    let sawIend = false;

    while (offset + 12 <= bytes.length) {
      const dataLen = view.getUint32(offset, false);
      const chunkTotal = 12 + dataLen;
      if (dataLen > bytes.length || offset + chunkTotal > bytes.length) {
        return { bytes, mimeType: 'image/png', ext: 'png', removedCount: 0, removedChunks: [] };
      }
      const type = String.fromCharCode(
        bytes[offset + 4],
        bytes[offset + 5],
        bytes[offset + 6],
        bytes[offset + 7]
      );
      if (PNG_STRIPPED_CHUNKS.has(type)) {
        removedChunks.push(type);
      } else {
        const slice = bytes.subarray(offset, offset + chunkTotal);
        kept.push(slice);
        totalLen += slice.length;
      }
      offset += chunkTotal;
      if (type === 'IEND') {
        sawIend = true;
        break;
      }
    }

    if (!sawIend) {
      return { bytes, mimeType: 'image/png', ext: 'png', removedCount: 0, removedChunks: [] };
    }
    return {
      bytes: concatUint8Chunks(kept, totalLen),
      mimeType: 'image/png',
      ext: 'png',
      removedCount: removedChunks.length,
      removedChunks,
    };
  }

  // 2. WebP RIFF Container
  if (hasWebpSignature(bytes)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const header = new Uint8Array(12);
    header.set(bytes.subarray(0, 12));
    const kept = [header];
    let totalLen = 12;
    const removedChunks = [];
    let offset = 12;

    while (offset + 8 <= bytes.length) {
      const fourCC = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3]
      );
      const chunkSize = view.getUint32(offset + 4, true);
      const paddedSize = chunkSize + (chunkSize & 1);
      const chunkTotal = 8 + paddedSize;
      if (chunkSize > bytes.length || offset + 8 + chunkSize > bytes.length) {
        break;
      }
      const actualEnd = Math.min(bytes.length, offset + chunkTotal);
      if (fourCC === 'EXIF' || fourCC === 'XMP ') {
        removedChunks.push(fourCC.trim());
      } else if (fourCC === 'VP8X' && chunkSize >= 4) {
        const copy = new Uint8Array(actualEnd - offset);
        copy.set(bytes.subarray(offset, actualEnd));
        // Clear EXIF (0x08) and XMP (0x04) extended header flags
        copy[8] &= ~(0x08 | 0x04);
        kept.push(copy);
        totalLen += copy.length;
      } else {
        const slice = bytes.subarray(offset, actualEnd);
        kept.push(slice);
        totalLen += slice.length;
      }
      offset = actualEnd;
    }

    const out = concatUint8Chunks(kept, totalLen);
    const outView = new DataView(out.buffer, out.byteOffset, out.byteLength);
    outView.setUint32(4, Math.max(4, out.length - 8), true);
    return {
      bytes: out,
      mimeType: 'image/webp',
      ext: 'webp',
      removedCount: removedChunks.length,
      removedChunks,
    };
  }

  // 3. JPEG Container
  if (hasJpegSignature(bytes)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const kept = [bytes.subarray(0, 2)];
    let totalLen = 2;
    const removedChunks = [];
    let offset = 2;

    while (offset + 2 <= bytes.length) {
      if (bytes[offset] !== 0xff) {
        const rest = bytes.subarray(offset);
        kept.push(rest);
        totalLen += rest.length;
        break;
      }
      let markerPos = offset;
      while (markerPos + 1 < bytes.length && bytes[markerPos + 1] === 0xff) {
        markerPos += 1;
      }
      if (markerPos + 1 >= bytes.length) break;
      const marker = bytes[markerPos + 1];
      // EOI (0xD9) or SOS (0xDA -> compressed scan data runs to end)
      if (marker === 0xd9 || marker === 0xda) {
        const rest = bytes.subarray(markerPos);
        kept.push(rest);
        totalLen += rest.length;
        break;
      }
      // Standalone markers without length
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        const slice = bytes.subarray(markerPos, markerPos + 2);
        kept.push(slice);
        totalLen += slice.length;
        offset = markerPos + 2;
        continue;
      }
      if (markerPos + 4 > bytes.length) break;
      const segLen = view.getUint16(markerPos + 2, false);
      if (segLen < 2 || markerPos + 2 + segLen > bytes.length) {
        const rest = bytes.subarray(markerPos);
        kept.push(rest);
        totalLen += rest.length;
        break;
      }
      // Strip COM (0xFE), APP1 EXIF/XMP (0xE1), APP12 (0xEC), APP13 IPTC (0xED), APP15 (0xEF)
      if (marker === 0xfe || marker === 0xe1 || marker === 0xec || marker === 0xed || marker === 0xef) {
        removedChunks.push(`0xFF${marker.toString(16).toUpperCase()}`);
      } else {
        const slice = bytes.subarray(markerPos, markerPos + 2 + segLen);
        kept.push(slice);
        totalLen += slice.length;
      }
      offset = markerPos + 2 + segLen;
    }

    return {
      bytes: concatUint8Chunks(kept, totalLen),
      mimeType: 'image/jpeg',
      ext: 'jpg',
      removedCount: removedChunks.length,
      removedChunks,
    };
  }

  return { bytes, mimeType: 'application/octet-stream', ext: 'png', removedCount: 0, removedChunks: [] };
}

/**
 * Scrubs NovelAI `stealth_pngcomp` / `stealth_pnginfo` hidden alpha-channel LSB watermarks
 * in-place on RGBA pixel data while preserving 100% lossless RGB color values.
 */
export function scrubStealthAlphaInPlace(rgbaData) {
  if (!rgbaData || typeof rgbaData.length !== 'number') return false;
  for (let i = 3; i < rgbaData.length; i += 4) {
    const a = rgbaData[i];
    rgbaData[i] = a >= 250 ? 255 : (a & 0xfe);
  }
  return true;
}

function sanitizeExportFileStem(rawName = '') {
  const cleaned = String(rawName || '')
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'cyberphone_photo';
}

function decodeDataUrlToBytes(dataUrl) {
  const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/i.exec(String(dataUrl || '').trim());
  if (!m) return null;
  const isB64 = Boolean(m[2]);
  const payload = m[3] || '';
  if (isB64) {
    if (typeof globalThis.atob === 'function') {
      const bin = globalThis.atob(payload.replace(/\s+/g, ''));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
      return out;
    }
    if (typeof globalThis.Buffer !== 'undefined') {
      return new Uint8Array(globalThis.Buffer.from(payload, 'base64'));
    }
    return null;
  }
  const decoded = decodeURIComponent(payload);
  return new TextEncoder().encode(decoded);
}

/**
 * Exports a clean, metadata-free image Blob & byte buffer from `imageUrl`:
 *   1) Redraws pixels onto an offscreen `<canvas>` and flattens alpha-channel LSBs to wipe
 *      NovelAI `stealth_pngcomp` / `stealth_pnginfo` hidden watermarks while keeping exact RGB pixels;
 *   2) Passes the resulting bytes (or fetched fallback bytes in non-Canvas runtimes) through
 *      `stripImageMetadataBytes` so all PNG/WebP/JPEG text, EXIF, and XMP chunks are 100% absent.
 */
export async function exportCleanImageWithoutMetadata({
  imageUrl = '',
  fileNameBase = 'cyberphone_photo',
  doc = globalThis.document,
  fetchImpl = globalThis.fetch,
  ImageCtor = globalThis.Image,
} = {}) {
  const safeUrl = sanitizeGeneratedImageUrl(imageUrl, { maxDataLen: 30000000 });
  if (!safeUrl) {
    return { ok: false, blob: null, bytes: null, mimeType: '', fileName: '', strippedStealth: false, removedCount: 0, error: '图片地址无效或不可访问' };
  }

  const stem = sanitizeExportFileStem(fileNameBase);
  let rawFetchedBytes = null;

  // Pre-fetch bytes when possible so same-origin Blob URL avoids any CORS canvas taint
  if (safeUrl.startsWith('data:')) {
    rawFetchedBytes = decodeDataUrlToBytes(safeUrl);
  } else if (typeof fetchImpl === 'function') {
    try {
      const resp = await fetchImpl(safeUrl, { credentials: 'same-origin' });
      if (resp && resp.ok) {
        const ab = await resp.arrayBuffer();
        rawFetchedBytes = new Uint8Array(ab);
      }
    } catch {
      // Fall back to direct Image element load if fetch fails
    }
  }

  // Verify genuine 3-channel JPEG via binary SOI+marker magic (`FF D8 FF`), never trusting `.jpg`
  // file extensions alone (a renamed PNG still carries `89 50 4E 47` and alpha-LSB stealth data;
  // lossless WebP VP8L also carries an 8-bit alpha channel and is NOT exempt).
  const sourceIsAlphaFreeJpeg = (rawFetchedBytes && rawFetchedBytes.length >= 3)
    ? (rawFetchedBytes[0] === 0xff && rawFetchedBytes[1] === 0xd8 && rawFetchedBytes[2] === 0xff)
    : /^data:image\/jpe?g[;,]/i.test(safeUrl);

  // Layer 1: Offscreen Canvas pixel redraw + NovelAI stealth alpha-LSB scrub
  if (doc && typeof doc.createElement === 'function' && typeof ImageCtor === 'function') {
    let tempObjectUrl = '';
    try {
      const loadSrc = (rawFetchedBytes && typeof Blob === 'function' && typeof URL?.createObjectURL === 'function')
        ? (tempObjectUrl = URL.createObjectURL(new Blob([rawFetchedBytes])))
        : safeUrl;

      const img = await new Promise((resolve, reject) => {
        const el = new ImageCtor();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = loadSrc;
      });

      const w = Number(img.naturalWidth || img.width) || 0;
      const h = Number(img.naturalHeight || img.height) || 0;
      if (w > 0 && h > 0) {
        const canvas = doc.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = typeof canvas.getContext === 'function'
          ? canvas.getContext('2d', { willReadFrequently: true })
          : null;
        if (ctx && typeof ctx.drawImage === 'function') {
          ctx.drawImage(img, 0, 0, w, h);
          let strippedStealth = false;
          if (typeof ctx.getImageData === 'function' && typeof ctx.putImageData === 'function') {
            try {
              const imgData = ctx.getImageData(0, 0, w, h);
              if (imgData && imgData.data && imgData.data.length === w * h * 4) {
                strippedStealth = scrubStealthAlphaInPlace(imgData.data);
                ctx.putImageData(imgData, 0, 0);
              }
            } catch (readbackErr) {
              // If source has an alpha channel (PNG / WebP / GIF), abort Layer 1 immediately
              // so callers never receive an unscrubbed PNG pretending Layer 1 succeeded.
              if (!sourceIsAlphaFreeJpeg) throw readbackErr;
            }
          }

          if (strippedStealth || sourceIsAlphaFreeJpeg) {
            let canvasBytes = null;
            if (typeof canvas.toBlob === 'function') {
              const blobFromCanvas = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
              if (blobFromCanvas && typeof blobFromCanvas.arrayBuffer === 'function') {
                canvasBytes = new Uint8Array(await blobFromCanvas.arrayBuffer());
              }
            }
            if (!canvasBytes && typeof canvas.toDataURL === 'function') {
              canvasBytes = decodeDataUrlToBytes(canvas.toDataURL('image/png'));
            }

            if (canvasBytes && canvasBytes.length > 0) {
              const stripped = stripImageMetadataBytes(canvasBytes);
              const cleanBlob = typeof Blob === 'function'
                ? new Blob([stripped.bytes], { type: 'image/png' })
                : null;
              return {
                ok: true,
                blob: cleanBlob,
                bytes: stripped.bytes,
                mimeType: 'image/png',
                fileName: `${stem}_clean.png`,
                strippedStealth,
                sourceIsAlphaFreeJpeg,
                removedCount: stripped.removedCount,
              };
            }
          }
        }
      }
    } catch {
      // Fall through to binary container chunk stripper
    } finally {
      if (tempObjectUrl && typeof URL?.revokeObjectURL === 'function') {
        try { URL.revokeObjectURL(tempObjectUrl); } catch { /* ignore */ }
      }
    }
  }

  // Layer 2: Deterministic binary chunk stripper fallback (Node tests / non-canvas environments)
  if (rawFetchedBytes && rawFetchedBytes.length > 0) {
    const stripped = stripImageMetadataBytes(rawFetchedBytes);
    const cleanBlob = typeof Blob === 'function'
      ? new Blob([stripped.bytes], { type: stripped.mimeType })
      : null;
    return {
      ok: true,
      blob: cleanBlob,
      bytes: stripped.bytes,
      mimeType: stripped.mimeType,
      fileName: `${stem}_clean.${stripped.ext || 'png'}`,
      strippedStealth: false,
      sourceIsAlphaFreeJpeg,
      removedCount: stripped.removedCount,
    };
  }

  return {
    ok: false,
    blob: null,
    bytes: null,
    mimeType: '',
    fileName: '',
    strippedStealth: false,
    sourceIsAlphaFreeJpeg: false,
    removedCount: 0,
    error: '无法读取原图字节进行无痕导出',
  };
}

function decodePngLatin1(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function decodePngChunkText(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) return '';
  if (typeof TextDecoder === 'function') {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      try {
        return new TextDecoder('latin1').decode(bytes);
      } catch {
        // fall through to manual Latin-1 decode
      }
    }
  }
  return decodePngLatin1(bytes);
}

function decodePngInputToBytes(inputBytesOrDataUrl) {
  if (inputBytesOrDataUrl instanceof Uint8Array) return inputBytesOrDataUrl;
  if (inputBytesOrDataUrl instanceof ArrayBuffer) return new Uint8Array(inputBytesOrDataUrl);
  if (ArrayBuffer.isView(inputBytesOrDataUrl)) {
    return new Uint8Array(
      inputBytesOrDataUrl.buffer,
      inputBytesOrDataUrl.byteOffset,
      inputBytesOrDataUrl.byteLength
    );
  }
  if (typeof inputBytesOrDataUrl !== 'string') return null;
  const trimmed = inputBytesOrDataUrl.trim();
  if (!trimmed) return null;
  try {
    if (/^data:/i.test(trimmed)) {
      return decodeDataUrlToBytes(trimmed);
    }
    const cleanB64 = trimmed.replace(/\s+/g, '');
    if (cleanB64.length < 8 || !/^[A-Za-z0-9+/=]+$/.test(cleanB64)) return null;
    if (typeof globalThis.atob === 'function') {
      const bin = globalThis.atob(cleanB64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
      return out;
    }
    if (typeof globalThis.Buffer !== 'undefined') {
      return new Uint8Array(globalThis.Buffer.from(cleanB64, 'base64'));
    }
  } catch {
    return null;
  }
  return null;
}

function firstNonEmptyString(...candidates) {
  for (const val of candidates) {
    if (typeof val === 'string') {
      const s = val.trim();
      if (s) return s;
    }
  }
  return '';
}

/**
 * Zero-dependency pure parser for embedded PNG metadata (NovelAI V3/V4/V4.5/V5 and SD WebUI/Forge/ComfyUI).
 * Accepts Uint8Array, ArrayBuffer, DataURL string, or raw Base64 string. Never throws on malformed input.
 */
export function extractEmbeddedPngMetadata(inputBytesOrDataUrl) {
  const result = {
    isPng: false,
    width: 0,
    height: 0,
    size: 'square',
    prompt: '',
    negative: '',
    characters: [],
    seed: null,
    backend: '本地导入',
    hasEmbeddedMetadata: false,
  };

  try {
    const bytes = decodePngInputToBytes(inputBytesOrDataUrl);
    if (!bytes || !hasPngSignature(bytes)) {
      return result;
    }

    result.isPng = true;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const chunks = Object.create(null);
    let offset = 8;

    while (offset + 12 <= bytes.length) {
      const dataLen = view.getUint32(offset, false);
      const chunkTotal = 12 + dataLen;
      if (dataLen > bytes.length || offset + chunkTotal > bytes.length) {
        break;
      }
      const type = String.fromCharCode(
        bytes[offset + 4],
        bytes[offset + 5],
        bytes[offset + 6],
        bytes[offset + 7]
      );
      const payload = bytes.subarray(offset + 8, offset + 8 + dataLen);

      if (type === 'IHDR' && dataLen >= 8) {
        const w = view.getUint32(offset + 8, false);
        const h = view.getUint32(offset + 12, false);
        result.width = w;
        result.height = h;
        if (w > 0 && h > 0) {
          result.size = classifyStandardPhotoAspect(w, h);
        }
      } else if (type === 'tEXt') {
        const nulIdx = payload.indexOf(0);
        if (nulIdx > 0) {
          const keyword = decodePngLatin1(payload.subarray(0, nulIdx)).trim();
          const value = decodePngChunkText(payload.subarray(nulIdx + 1));
          if (keyword) chunks[keyword] = value;
        }
      } else if (type === 'iTXt') {
        const nul1 = payload.indexOf(0);
        if (nul1 > 0 && nul1 + 3 <= payload.length) {
          const keyword = decodePngLatin1(payload.subarray(0, nul1)).trim();
          const compressionFlag = payload[nul1 + 1];
          if (keyword && compressionFlag === 0) {
            const nul2 = payload.indexOf(0, nul1 + 3);
            if (nul2 !== -1) {
              const nul3 = payload.indexOf(0, nul2 + 1);
              if (nul3 !== -1) {
                chunks[keyword] = decodePngChunkText(payload.subarray(nul3 + 1));
              }
            }
          }
        }
      } else if (type === 'IEND') {
        break;
      }

      offset += chunkTotal;
    }

    let commentObj = null;
    if (typeof chunks.Comment === 'string' && chunks.Comment.trim()) {
      try {
        const parsed = JSON.parse(chunks.Comment);
        if (isPlainObject(parsed)) commentObj = parsed;
      } catch {
        commentObj = null;
      }
    }

    const softwareStr = String(chunks.Software || '');
    const isNovelAi = Boolean(commentObj) || /novelai/i.test(softwareStr);

    if (isNovelAi) {
      result.prompt = firstNonEmptyString(
        commentObj?.v4_prompt?.caption?.base_caption,
        commentObj?.prompt,
        chunks.Description
      );
      result.negative = firstNonEmptyString(
        commentObj?.v4_negative_prompt?.caption?.base_caption,
        commentObj?.uc
      );

      const v4CharCaptions = commentObj?.v4_prompt?.caption?.char_captions;
      const legacyCharPrompts = commentObj?.characterPrompts;
      if (Array.isArray(v4CharCaptions) && v4CharCaptions.some((c) => typeof c?.char_caption === 'string' && c.char_caption.trim())) {
        result.characters = v4CharCaptions
          .map((c) => (typeof c?.char_caption === 'string' ? c.char_caption.trim() : ''))
          .filter(Boolean)
          .slice(0, 6)
          .map((tag, i) => ({
            name: `角色 ${i + 1}`,
            tag,
            nl: '',
          }));
      } else if (Array.isArray(legacyCharPrompts) && legacyCharPrompts.some((c) => typeof c?.prompt === 'string' && c.prompt.trim())) {
        result.characters = legacyCharPrompts
          .map((c) => (typeof c?.prompt === 'string' ? c.prompt.trim() : ''))
          .filter(Boolean)
          .slice(0, 6)
          .map((tag, i) => ({
            name: `角色 ${i + 1}`,
            tag,
            nl: '',
          }));
      }

      if (
        commentObj
        && commentObj.seed !== undefined
        && commentObj.seed !== null
        && commentObj.seed !== ''
        && Number.isFinite(Number(commentObj.seed))
      ) {
        result.seed = Number(commentObj.seed);
      }

      result.hasEmbeddedMetadata = Boolean(
        result.prompt || result.negative || result.characters.length > 0 || result.seed !== null
      );

      const cleanSource = String(chunks.Source || '').replace(/^NovelAI Diffusion\s*/i, '').trim();
      result.backend = cleanSource
        ? `NovelAI · ${cleanSource}`.slice(0, 40)
        : 'NovelAI (本地导入)';
    } else if (typeof chunks.parameters === 'string' && chunks.parameters.trim()) {
      const rawParams = chunks.parameters.replace(/\r\n?/g, '\n').trim();
      let headPart = rawParams;
      let stepsPart = '';
      const stepsMatch = /\nSteps:\s*/i.exec(rawParams);
      if (stepsMatch) {
        headPart = rawParams.slice(0, stepsMatch.index);
        stepsPart = rawParams.slice(stepsMatch.index + 1);
      }

      const negMatch = /\nNegative prompt:\s*/i.exec(headPart);
      if (negMatch) {
        result.prompt = headPart.slice(0, negMatch.index).trim();
        result.negative = headPart.slice(negMatch.index + negMatch[0].length).trim();
      } else if (/^Negative prompt:\s*/i.test(headPart)) {
        result.prompt = '';
        result.negative = headPart.replace(/^Negative prompt:\s*/i, '').trim();
      } else {
        result.prompt = headPart.trim();
      }

      const seedMatch = /\bSeed:\s*(\d+)/i.exec(stepsPart || rawParams);
      if (seedMatch && Number.isFinite(Number(seedMatch[1]))) {
        result.seed = Number(seedMatch[1]);
      }

      result.backend = 'SD (本地导入)';
      result.hasEmbeddedMetadata = Boolean(result.prompt || result.negative || result.seed !== null);
    }
  } catch {
    // Malformed inputs must never throw; return safe partial/default structure
  }

  return result;
}
