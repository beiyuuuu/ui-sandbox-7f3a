import {
  sanitizeIMessageImageUrl,
  parseIMessageMoneyContent,
  parseIMessageMoneyReceipt,
  normalizeIMessageQuote,
  parseIMessageQuotePrefix,
} from './imessage-protocol.js';
import {
  createFreshFacebookState,
  normalizeFacebookState,
  applyFacebookPayload,
  addFacebookPlayerPost,
  addFacebookPlayerStory,
  addFacebookPlayerComment,
  toggleFacebookReaction,
  applyFacebookRelationAction,
  markFacebookRead,
  applyFacebookCacheEdit,
  deleteFacebookPostState,
  deleteFacebookCommentState,
} from './facebook-protocol.js';
import {
  createFreshLiveState,
  normalizeLiveState,
  applyLivePayload,
  applyLiveLobbyPayload,
  selectLiveRoomState,
  appendPlayerLiveInteraction,
  toggleLiveFollowState,
  incrementLiveLikes,
  appendLiveShareNotice,
  updateLiveRoomMeta,
  updateLivePlayerHandle,
} from './live-protocol.js';
import {
  createFreshXState,
  normalizeXState,
  applyXPayload,
  switchXAccountState,
  updateXProfileState,
  publishPlayerXPosts,
  replyPlayerXPost,
  interactXPostState,
  updateXFollowState,
  markXReadState,
  deleteXPostState,
  deleteXReplyState,
} from './x-protocol.js';
import {
  createFreshWeChatState,
  normalizeWeChatState,
  applyWeChatPayload,
  addPlayerWeChatMoment,
  toggleWeChatMomentLike,
  addWeChatMomentComment,
  deleteWeChatMoment,
  deleteWeChatMomentComment,
  updateWeChatMomentItem,
  clearWeChatUnread,
} from './wechat-protocol.js';
import {
  createFreshContactsState,
  normalizeContactsState,
  applyContactsPayload,
  upsertManualContact,
  deleteContactEntry,
  updateMyContactCard,
  clearContactsUnread,
  setContactsAutoSync,
} from './contacts-protocol.js';
import {
  createFreshAiState,
  normalizeAiState,
  createAiThread,
  selectAiThread,
  deleteAiThread,
  setAiModeState,
  appendUserAiMessage,
  appendAssistantAiMessage,
  replaceLastAssistantAiMessage,
  setAiLastError,
  setAiPublicDossier,
  ensureAiUserThread,
  createDefaultAiSkills,
  normalizeAiSkillsList,
} from './ai-protocol.js';
import {
  createDefaultMemoryConfig,
  sanitizeMemoryConfig,
} from './memory-bridge.js';
import {
  createFreshNotesState,
  normalizeNotesState,
} from './notes-protocol.js';
import {
  createDefaultCameraConfig,
  sanitizeCameraConfig,
  createFreshPhotosState,
  normalizePhotosState,
  sanitizeGeneratedImageUrl,
  toDisplayImageUrl,
  normalizeAppearanceKey,
  sanitizeChatAppearancesMap,
  findChatAppearanceEntry,
  findMatchingBaiBaiCharacter,
  MAX_APPEARANCES_PER_CHAT,
} from './image-bridge.js';

export { normalizeAppearanceKey, sanitizeChatAppearancesMap, findChatAppearanceEntry };

export const EXTENSION_SETTINGS_KEY = 'st_cyber_phone';
export const CHAT_METADATA_KEY = 'cyber_phone';
export const LOCAL_PREFS_KEY = 'st_cyber_phone_prefs_v1';
export const PHONE_DATA_EXPORT_FORMAT = 'st-cyber-phone-chat-backup';
export const SCHEMA_VERSION = 1;

const VALID_THEMES = new Set(['day', 'night']);
const VALID_LANGUAGES = new Set(['zh', 'en']);
const VALID_SHELL_MODES = new Set(['auto', 'floating', 'fullscreen']);
const VALID_ORB_STYLES = new Set(['auto', 'tab', 'bar', 'classic']);
const VALID_SCOPES = new Set(['per_character', 'all']);
const VALID_REFRESH_TRIGGER_MODES = new Set(['manual_only', 'auto_on_post']);
const VALID_API_MODES = new Set(['main', 'custom_model']);
const VALID_AI_API_MODES = new Set(['follow_phone', 'main', 'custom_model']);
export const VALID_REASONING_EFFORTS = new Set(['follow', 'auto', 'min', 'low', 'medium', 'high', 'max']);
export const DESKTOP_TOGGLEABLE_APPS = Object.freeze(['weibo', 'wechat', 'forum', 'facebook', 'live', 'x', 'ai']);
const VALID_AI_BRANDS = new Set(['chatgpt', 'gemini']);
const VALID_VERIFY_TYPES = new Set(['gold_v', 'red_v', 'blue_v', 'none']);
const NON_EMPTY_WEIBO_BADGES = new Set(['爆', '沸', '热', '新']);
const VALID_ACCOUNT_MODES = new Set(['main', 'alt']);
const VALID_RELATIONS = new Set(['mutual', 'following', 'follower', 'none']);
const VALID_IMESSAGE_FILTERS = new Set(['all', 'unread']);
const VALID_IMESSAGE_MONEY_STATUSES = new Set(['pending', 'accepted', 'returned']);
const VALID_FORUM_TABS = new Set(['for_you', 'following']);

const MAX_FINGERPRINTS = 200;
const MAX_POSTS = 80;
const MAX_HOT_SEARCHES = 15;
const MAX_CONTACTS = 160;
export const MAX_IMESSAGE_CONTACTS = 500;
export const DEFAULT_IMESSAGE_CONTEXT_MESSAGES = 20;
export const DEFAULT_IMESSAGE_STORED_MESSAGES = 2000;
export const HARD_MAX_IMESSAGE_PER_CONTACT = 10000;
export const DEFAULT_IMESSAGE_SUMMARY_THRESHOLD = 24;
const MAX_IMESSAGE_MEMORY_ENTRIES = 500;
const MAX_IMESSAGE_OPEN_MATTERS = 200;
const MAX_CUSTOM_AVATARS = 80;
const MAX_CUSTOM_AVATAR_DATA_URL_LEN = 4000000;
const MAX_WALLPAPER_DATA_URL_LEN = 420000;
const VALID_WALLPAPER_TEXT_MODES = new Set(['auto', 'light', 'dark']);
const VALID_WALLPAPER_AUTO_TONES = new Set(['light', 'dark']);
const VALID_PRESET_OVERRIDE_SCOPES = new Set([
  'weibo',
  'wechat',
  'imessage',
  'imessage_profile',
  'imessage_memory',
  'imessage_group_memory',
  'facebook',
  'forum',
  'live',
  'x',
  'contacts',
  'ai_user',
  'ai_meta',
  'ai_dossier',
  'notes_digest',
  'media_tagger',
  'avatar_studio',
]);
const MAX_FORUM_POSTS = 60;
const MAX_FORUM_COMMENTS_PER_POST = 120;
const MAX_FORUM_COMMENT_ID_LENGTH = 64;
const MAX_FORUM_POST_ID_LENGTH = 64;
const MAX_FORUM_DELETED_POST_TOMBSTONES = 240;
const MAX_FORUM_DELETED_COMMENT_TOMBSTONES = 600;

let pendingMetadataSave = null;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function parseStorageSocialNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const allowLowerM = true;
  const parsed = (() => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.round(value);
  }
  if (typeof value !== 'string') return null;
  const cleaned = value
    .replace(/[,，\s]+/g, '')
    .replace(/^(?:约|大概|超|超过|近|将近|逾|~|≈)+/, '')
    .replace(/\++$/, '')
    .replace(/(?:粉丝数?|关注数?|人|人次|在线|观看|观众|点赞|赞|转发|评论|阅读|浏览|热度|followers?|following|likes?|views?|watching|online)\+*$/i, '')
    .replace(/\++$/, '')
    .trim();
  if (!cleaned) return null;

  const signOf = (s) => (String(s).startsWith('-') ? -1 : 1);

  // Explicit two-unit Chinese compounds: e.g. 1亿3千万, 1亿2000万, 1亿500万, 2万5千
  const yiSub = cleaned.match(/^([+-]?\d+(?:\.\d+)?)亿(\d+(?:\.\d+)?)(千万|百万|万|[wW]|千|[kK])$/);
  if (yiSub) {
    const subMap = { '千万': 1e7, '百万': 1e6, '万': 1e4, w: 1e4, W: 1e4, '千': 1e3, k: 1e3, K: 1e3 };
    const parsed = Math.round((Math.abs(Number(yiSub[1])) * 1e8 + Number(yiSub[2]) * subMap[yiSub[3]]) * signOf(yiSub[1]));
    if (Number.isFinite(parsed)) return parsed;
  }
  const wanSub = cleaned.match(/^([+-]?\d+(?:\.\d+)?)(?:万|[wW])(\d+(?:\.\d+)?)(千|[kK]|百)$/);
  if (wanSub) {
    const subMap = { '千': 1e3, k: 1e3, K: 1e3, '百': 1e2 };
    const parsed = Math.round((Math.abs(Number(wanSub[1])) * 1e4 + Number(wanSub[2]) * subMap[wanSub[3]]) * signOf(wanSub[1]));
    if (Number.isFinite(parsed)) return parsed;
  }
  const wan34 = cleaned.match(/^([+-]?\d+)(?:万|[wW])(\d{3,4})$/);
  if (wan34) {
    const parsed = Math.round((Math.abs(Number(wan34[1])) * 1e4 + Number(wan34[2])) * signOf(wan34[1]));
    if (Number.isFinite(parsed)) return parsed;
  }
  const yiOmittedWan = cleaned.match(/^([+-]?\d+(?:\.\d+)?)亿(\d{2,4})$/);
  if (yiOmittedWan) {
    const parsed = Math.round((Math.abs(Number(yiOmittedWan[1])) * 1e8 + Number(yiOmittedWan[2]) * 1e4) * signOf(yiOmittedWan[1]));
    if (Number.isFinite(parsed)) return parsed;
  }

  // Colloquial Chinese single-digit shorthand: 1亿2 (=1.2亿), 1万5 (=1.5万), 3千5 (=3.5千)
  const yiShort = cleaned.match(/^([+-]?\d+)亿([1-9])$/);
  if (yiShort) {
    const parsed = Math.round((Math.abs(Number(yiShort[1])) + Number(yiShort[2]) / 10) * 1e8 * signOf(yiShort[1]));
    if (Number.isFinite(parsed)) return parsed;
  }
  const wanShort = cleaned.match(/^([+-]?\d+)(?:万|[wW])([1-9])$/);
  if (wanShort) {
    const parsed = Math.round((Math.abs(Number(wanShort[1])) + Number(wanShort[2]) / 10) * 1e4 * signOf(wanShort[1]));
    if (Number.isFinite(parsed)) return parsed;
  }
  const qianShort = cleaned.match(/^([+-]?\d+)千([1-9])$/);
  if (qianShort) {
    const parsed = Math.round((Math.abs(Number(qianShort[1])) + Number(qianShort[2]) / 10) * 1e3 * signOf(qianShort[1]));
    if (Number.isFinite(parsed)) return parsed;
  }

  const mRe = allowLowerM ? /^([+-]?\d+(?:\.\d+)?)(?:百万|[mM])$/ : /^([+-]?\d+(?:\.\d+)?)(?:百万|M)$/;
  const unitRules = [
    [/^([+-]?\d+(?:\.\d+)?)(?:十亿|[bB])$/, 1e9],
    [/^([+-]?\d+(?:\.\d+)?)亿$/, 1e8],
    [/^([+-]?\d+(?:\.\d+)?)千万$/, 1e7],
    [mRe, 1e6],
    [/^([+-]?\d+(?:\.\d+)?)(?:万|[wW])$/, 1e4],
    [/^([+-]?\d+(?:\.\d+)?)(?:千|[kK])$/, 1e3],
  ];
  for (const [regex, factor] of unitRules) {
    const m = cleaned.match(regex);
    if (m) {
      const parsed = Math.round(Number(m[1]) * factor);
      if (Number.isFinite(parsed)) return parsed;
    }
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.round(num) : null;
  })();
  return parsed === null ? NaN : parsed;
}

function clampNumber(value, min, max, fallback) {
  const num = parseStorageSocialNumber(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function clampInt(value, min, max, fallback) {
  return Math.round(clampNumber(value, min, max, fallback));
}

function clampString(value, maxLen = 200, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

export function createDefaultPrefs() {
  return {
    theme: 'day',
    defaultLanguage: 'zh',
    shellMode: 'auto',
    orbStyle: 'tab',
    orbPosition: { side: 'left', topRatio: 0.72 },
    orbLeftTabDefaultApplied: true,
    enabledScope: 'per_character',
    enabledCharacters: {},
    refreshTriggerMode: 'manual_only',
    injectMainContext: true,
    apiConfig: {
      mode: 'main',
      customModel: '',
      reasoningEffort: 'follow',
    },
    aiApiConfig: {
      mode: 'follow_phone',
      customModel: '',
      reasoningEffort: 'follow',
    },
    presetApiOverrides: {},
    imessageConfig: {
      contextMessageCount: DEFAULT_IMESSAGE_CONTEXT_MESSAGES,
      maxStoredMessages: DEFAULT_IMESSAGE_STORED_MESSAGES,
      autoSummaryEnabled: true,
      autoSummaryThreshold: DEFAULT_IMESSAGE_SUMMARY_THRESHOLD,
      autoGenerateProfileOnFirstChat: true,
    },
    aiSkills: createDefaultAiSkills(),
    memoryConfig: createDefaultMemoryConfig(),
    wallpaper: '',
    wallpaperTextMode: 'auto',
    wallpaperAutoTone: 'light',
    customAvatars: {},
    cameraConfig: createDefaultCameraConfig(),
  };
}

export function sanitizeCustomMediaUrl(url, { maxDataLen = MAX_CUSTOM_AVATAR_DATA_URL_LEN } = {}) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/[\x00-\x1f"'<>()\\]/.test(trimmed)) return '';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:image/svg')) {
    return '';
  }
  if (/^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.length > 1024) return '';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  if (/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= maxDataLen ? trimmed : '';
  }
  if (/^https?:\/\/[^\s"'<>\\()]+$/i.test(trimmed) && trimmed.length <= 2048) {
    return trimmed;
  }
  return '';
}

export function normalizeCustomAvatarKey(rawKey) {
  const s = clampString(rawKey, 80, '').toLowerCase();
  if (!s) return '';
  if (
    s === '__self__'
    || s === '__weibo_alt__'
    || s === '__x_priv__'
    || s === '__forum_self__'
    || s === '__live_self__'
  ) return s;
  if (s.startsWith('name:') || s.startsWith('handle:')) {
    const prefix = s.slice(0, s.indexOf(':') + 1);
    const rawBody = s.slice(s.indexOf(':') + 1).trim();
    const body = prefix === 'handle:' ? rawBody.replace(/^@+/, '').trim() : rawBody;
    return body ? `${prefix}${body}` : '';
  }
  return `name:${s}`;
}

export function buildPersonAvatarKey(name) {
  const clean = clampString(name, 60, '').toLowerCase();
  return clean ? `name:${clean}` : '';
}

export function sanitizeCustomAvatarsMap(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= MAX_CUSTOM_AVATARS) break;
    const cleanKey = normalizeCustomAvatarKey(k);
    const cleanUrl = sanitizeCustomMediaUrl(v, { maxDataLen: MAX_CUSTOM_AVATAR_DATA_URL_LEN });
    if (cleanKey && cleanUrl) {
      out[cleanKey] = cleanUrl;
      count += 1;
    }
  }
  return out;
}

export function resolveCustomAvatarUrl(
  prefs,
  { isSelf = false, altScope = '', name = '', handle = '', fallbackUrl = '', chatAvatars = null } = {}
) {
  const chatMap = isPlainObject(chatAvatars)
    ? chatAvatars
    : (isPlainObject(prefs?.chatAvatars) ? prefs.chatAvatars : {});
  const globalMap = isPlainObject(prefs?.customAvatars) ? prefs.customAvatars : {};
  const lookup = (key) => {
    if (!key) return '';
    if (chatMap[key]) return chatMap[key];
    if (globalMap[key]) return globalMap[key];
    return '';
  };

  if (altScope) {
    const altKey = normalizeCustomAvatarKey(altScope);
    const hit = lookup(altKey);
    if (hit) return hit;
  }
  if (isSelf) {
    const hit = lookup('__self__');
    if (hit) return hit;
  }
  const cleanHandle = String(handle || '').trim().replace(/^@+/, '').toLowerCase();
  if (cleanHandle) {
    const hit = lookup(`handle:${cleanHandle}`);
    if (hit) return hit;
  }
  const cleanName = String(name || '').trim().toLowerCase();
  if (cleanName) {
    const hit = lookup(`name:${cleanName}`);
    if (hit) return hit;
  }
  return typeof fallbackUrl === 'string' ? fallbackUrl.trim() : '';
}

function sanitizePresetApiOverrides(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [scopeId, val] of Object.entries(raw)) {
    if (!VALID_PRESET_OVERRIDE_SCOPES.has(scopeId) || !isPlainObject(val)) continue;
    const customModel = clampString(val.customModel, 120, '');
    const mode = val.mode === 'proxy_preset'
      ? (customModel ? 'custom_model' : 'main')
      : (VALID_API_MODES.has(val.mode) ? val.mode : (customModel ? 'custom_model' : 'main'));
    const reasoningEffort = VALID_REASONING_EFFORTS.has(val.reasoningEffort)
      ? val.reasoningEffort
      : 'follow';
    out[scopeId] = {
      enabled: val.enabled === true,
      mode,
      customModel,
      reasoningEffort,
    };
  }
  return out;
}

export function sanitizeIMessageConfig(raw) {
  const src = isPlainObject(raw) ? raw : {};
  return {
    contextMessageCount: clampInt(src.contextMessageCount, 1, 200, DEFAULT_IMESSAGE_CONTEXT_MESSAGES),
    maxStoredMessages: clampInt(src.maxStoredMessages, 80, HARD_MAX_IMESSAGE_PER_CONTACT, DEFAULT_IMESSAGE_STORED_MESSAGES),
    autoSummaryEnabled: src.autoSummaryEnabled !== false,
    autoSummaryThreshold: clampInt(src.autoSummaryThreshold, 4, 200, DEFAULT_IMESSAGE_SUMMARY_THRESHOLD),
    autoGenerateProfileOnFirstChat: src.autoGenerateProfileOnFirstChat !== false,
  };
}

/**
 * Strictly allow-list preference keys so API keys, secrets, or tokens
 * can NEVER be stored in extensionSettings or localStorage.
 */
export function sanitizePrefs(raw) {
  const defaults = createDefaultPrefs();
  if (!isPlainObject(raw)) return defaults;

  const needsLeftTabMigration = raw.orbLeftTabDefaultApplied !== true;
  const orbRaw = isPlainObject(raw.orbPosition) ? raw.orbPosition : {};
  const side = needsLeftTabMigration
    ? (orbRaw.side === 'right' || !orbRaw.side
      ? 'left'
      : (orbRaw.side === 'left' ? 'left' : defaults.orbPosition.side))
    : (orbRaw.side === 'right' ? 'right' : 'left');
  const topRatio = clampNumber(orbRaw.topRatio, 0.08, 0.9, defaults.orbPosition.topRatio);
  const orbStyle = needsLeftTabMigration
    ? (!raw.orbStyle || raw.orbStyle === 'auto'
      ? 'tab'
      : (VALID_ORB_STYLES.has(raw.orbStyle) ? raw.orbStyle : defaults.orbStyle))
    : (VALID_ORB_STYLES.has(raw.orbStyle) ? raw.orbStyle : defaults.orbStyle);

  const enabledCharacters = {};
  if (isPlainObject(raw.enabledCharacters)) {
    for (const [key, val] of Object.entries(raw.enabledCharacters)) {
      if (typeof key === 'string' && key.trim() && typeof val === 'boolean') {
        enabledCharacters[key.trim().slice(0, 128)] = val;
      }
    }
  }

  const apiRaw = isPlainObject(raw.apiConfig) ? raw.apiConfig : {};
  const apiCustomModel = clampString(apiRaw.customModel, 120, '');
  const apiMode = apiRaw.mode === 'proxy_preset'
    ? (apiCustomModel ? 'custom_model' : 'main')
    : (VALID_API_MODES.has(apiRaw.mode) ? apiRaw.mode : 'main');
  const apiReasoningEffort = VALID_REASONING_EFFORTS.has(apiRaw.reasoningEffort)
    ? apiRaw.reasoningEffort
    : 'follow';

  const aiApiRaw = isPlainObject(raw.aiApiConfig) ? raw.aiApiConfig : {};
  const aiCustomModel = clampString(aiApiRaw.customModel, 120, '');
  const aiApiMode = aiApiRaw.mode === 'proxy_preset'
    ? (aiCustomModel ? 'custom_model' : 'main')
    : (VALID_AI_API_MODES.has(aiApiRaw.mode) ? aiApiRaw.mode : 'follow_phone');
  const aiReasoningEffort = VALID_REASONING_EFFORTS.has(aiApiRaw.reasoningEffort)
    ? aiApiRaw.reasoningEffort
    : 'follow';

  return {
    theme: VALID_THEMES.has(raw.theme) ? raw.theme : defaults.theme,
    defaultLanguage: VALID_LANGUAGES.has(raw.defaultLanguage) ? raw.defaultLanguage : defaults.defaultLanguage,
    shellMode: VALID_SHELL_MODES.has(raw.shellMode) ? raw.shellMode : defaults.shellMode,
    orbStyle,
    orbPosition: { side, topRatio },
    orbLeftTabDefaultApplied: true,
    enabledScope: VALID_SCOPES.has(raw.enabledScope) ? raw.enabledScope : defaults.enabledScope,
    enabledCharacters,
    refreshTriggerMode: VALID_REFRESH_TRIGGER_MODES.has(raw.refreshTriggerMode)
      ? raw.refreshTriggerMode
      : defaults.refreshTriggerMode,
    injectMainContext: raw.injectMainContext !== false,
    apiConfig: {
      mode: apiMode,
      customModel: apiCustomModel,
      reasoningEffort: apiReasoningEffort,
    },
    aiApiConfig: {
      mode: aiApiMode,
      customModel: aiCustomModel,
      reasoningEffort: aiReasoningEffort,
    },
    presetApiOverrides: sanitizePresetApiOverrides(raw.presetApiOverrides),
    imessageConfig: sanitizeIMessageConfig(raw.imessageConfig),
    aiSkills: normalizeAiSkillsList(raw.aiSkills),
    memoryConfig: sanitizeMemoryConfig(raw.memoryConfig),
    wallpaper: sanitizeCustomMediaUrl(raw.wallpaper, { maxDataLen: MAX_WALLPAPER_DATA_URL_LEN }),
    wallpaperTextMode: VALID_WALLPAPER_TEXT_MODES.has(raw.wallpaperTextMode) ? raw.wallpaperTextMode : 'auto',
    wallpaperAutoTone: VALID_WALLPAPER_AUTO_TONES.has(raw.wallpaperAutoTone) ? raw.wallpaperAutoTone : 'light',
    customAvatars: sanitizeCustomAvatarsMap(raw.customAvatars),
    cameraConfig: sanitizeCameraConfig(raw.cameraConfig),
  };
}

export function createDefaultDesktopState() {
  return {
    installedApps: DESKTOP_TOGGLEABLE_APPS.slice(),
    aiBrand: 'chatgpt',
  };
}

export function normalizeDesktopState(raw) {
  const defaults = createDefaultDesktopState();
  if (!isPlainObject(raw)) return defaults;
  const installed = Array.isArray(raw.installedApps)
    ? DESKTOP_TOGGLEABLE_APPS.filter((id) => raw.installedApps.includes(id))
    : defaults.installedApps;
  return {
    installedApps: installed,
    aiBrand: VALID_AI_BRANDS.has(raw.aiBrand) ? raw.aiBrand : defaults.aiBrand,
  };
}

function normalizeHandleKey(handle) {
  return String(handle || '').trim().replace(/^@+/, '').toLowerCase();
}

const STORAGE_REDUNDANT_CN_ORG_RE =
  /^(.{2,}(?:集团|公司|企业|控股|重工|科技|实业|传媒|影业|娱乐|资本|银行|证券|基金|工作室|事务所|律所|实验室|研究院|研究所|大学|学院|中学|附中|医院|博物院|博物馆|美术馆|大剧院|剧院|交响乐团|电视台|日报|晚报|周刊|早报|战队|俱乐部|协会|学会|委员会|基金会|中心|局|署|院))(?:的)?(?:官方微博|官方账号|官方帐号|官方号|官方蓝V|官微|官博)$/i;
const STORAGE_REDUNDANT_EN_ORG_RE =
  /^(.{3,}\b(?:Group|Corp|Corporation|Inc\.?|Ltd\.?|Holdings|Capital|Bank|Studio|Studios|University|College|Hospital|Museum|Institute|Association|Foundation|Labs?|Gaming|Esports|Media|News|Times|Post|Motors|Airlines|Pictures|Entertainment|Robotics|Tech|Systems))\s+(?:Official\s+(?:Weibo|Account|Page|Blog)|Weibo\s+Official|Official\s+Account)$/i;
const STORAGE_GENERIC_OFFICIAL_TAIL_RE =
  /(?:的)?(?:官方微博|官方账号|官方帐号|官方号|官方蓝V|官微|官博|\s+official\s+(?:weibo|account|page)|\s+weibo\s+official)$/i;

function cleanCanonicalWeiboName(rawName) {
  const clean = clampString(rawName, 48, '');
  if (!clean) return '';
  const m1 = clean.match(STORAGE_REDUNDANT_CN_ORG_RE);
  if (m1 && m1[1]) return m1[1].trim();
  const m2 = clean.match(STORAGE_REDUNDANT_EN_ORG_RE);
  if (m2 && m2[1]) return m2[1].trim();
  return clean;
}

function weiboAccountStemKey(rawName) {
  const base = cleanCanonicalWeiboName(rawName).replace(/^@+/, '').trim();
  if (!base) return '';
  const stripped = base.replace(STORAGE_GENERIC_OFFICIAL_TAIL_RE, '').trim();
  const candidate = stripped.length >= 2 ? stripped : base;
  return candidate.toLowerCase().replace(/[\s_.\-·•()（）【】[\]]/g, '');
}

function isSameWeiboAccountEntity(aName, aHandle, bName, bHandle) {
  const na = cleanCanonicalWeiboName(aName);
  const nb = cleanCanonicalWeiboName(bName);
  if (na && nb && na.toLowerCase() === nb.toLowerCase()) return true;
  const ha = normalizeHandleKey(aHandle);
  const hb = normalizeHandleKey(bHandle);
  if (ha && hb && ha === hb) return true;
  // Reconcile org boilerplate variations like "华为" vs "华为官方微博"
  const rawA = String(aName || '').trim();
  const rawB = String(bName || '').trim();
  if (
    STORAGE_GENERIC_OFFICIAL_TAIL_RE.test(rawA)
    || STORAGE_GENERIC_OFFICIAL_TAIL_RE.test(rawB)
  ) {
    const sa = weiboAccountStemKey(rawA);
    const sb = weiboAccountStemKey(rawB);
    if (sa && sb && sa.length >= 2 && sa === sb) return true;
  }
  return false;
}

function normalizeContactRecord(raw, fallbackIndex = 0) {
  if (!isPlainObject(raw)) return null;
  const name = cleanCanonicalWeiboName(raw.name ?? raw.authorName ?? raw.handle);
  if (!name) return null;
  const rawHandle = clampString(raw.handle ?? raw.authorHandle, 48, '');
  const defaultNameHandle = `@${name.replace(/\s+/g, '')}`;
  const handle = rawHandle
    ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`)
    : defaultNameHandle;
  const handleAuto = raw.handleAuto === true || !rawHandle || normalizeHandleKey(handle) === normalizeHandleKey(defaultNameHandle);
  const avatarText = clampString(raw.avatarText, 2, '') || name.slice(0, 1) || '友';
  const verifyType = VALID_VERIFY_TYPES.has(raw.verifyType) ? raw.verifyType : 'none';
  const badgeText = clampString(raw.badgeText, 24, '');
  const bio = clampString(raw.bio, 180, '');
  const relationNote = clampString(raw.relationNote, 80, '');
  const followers = clampInt(raw.followers, 0, 9999999999, 0);
  const relation = VALID_RELATIONS.has(raw.relation) ? raw.relation : 'none';
  const id = clampString(raw.id, 64, '') || `contact_${fallbackIndex}_${name.replace(/\s+/g, '_')}`;
  return {
    id,
    name,
    handle,
    avatarText,
    verifyType,
    badgeText,
    bio,
    relationNote,
    followers,
    relation,
    handleAuto,
  };
}

function normalizeContactList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const list = [];
  const seenIds = new Set();
  for (let i = 0; i < rawList.length && list.length < MAX_CONTACTS; i += 1) {
    const item = normalizeContactRecord(rawList[i], i);
    if (!item || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    list.push(item);
  }
  return list;
}

function normalizeIMessageItem(raw, contactName = '', fallbackIdx = 0) {
  if (!isPlainObject(raw)) return null;
  const rawOrig = clampString(raw.original, 24000, '');
  if (!rawOrig) return null;
  const prefixQuote = parseIMessageQuotePrefix(rawOrig);
  const original = prefixQuote.hasQuote ? prefixQuote.body : rawOrig;
  const quote = normalizeIMessageQuote(raw.quote) || (prefixQuote.hasQuote ? prefixQuote.quote : null);
  const sender = clampString(raw.sender, 48, contactName || '');
  const side = raw.side === 'me' ? 'me' : 'other';
  const time = clampString(raw.time, 48, 'Today') || 'Today';
  const rawTr = clampString(raw.translation, 24000, '');
  const trPrefix = rawTr ? parseIMessageQuotePrefix(rawTr) : null;
  const translation = trPrefix && trPrefix.hasQuote ? trPrefix.body : rawTr;
  const id = clampString(raw.id, 80, '') || `im_${fallbackIdx}_${side}_${time.replace(/\s+/g, '_')}`;
  const rawMoneyStatus = typeof raw.moneyStatus === 'string' ? raw.moneyStatus.trim() : '';
  const parsedMoney = parseIMessageMoneyContent(original);
  const moneyStatus = VALID_IMESSAGE_MONEY_STATUSES.has(rawMoneyStatus)
    ? rawMoneyStatus
    : (parsedMoney.isMoney ? (parsedMoney.inlineStatus || 'pending') : '');
  return {
    id,
    sender: sender || contactName || (side === 'me' ? '我' : 'iMessage'),
    side,
    time,
    original,
    translation,
    imageUrl: sanitizeIMessageImageUrl(raw.imageUrl),
    moneyStatus,
    ...(quote ? { quote } : {}),
    pending: raw.pending === true,
  };
}

function stableContactHash(input) {
  let h = 2166136261;
  const s = String(input || '').trim().toLowerCase();
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function createFreshIMessageProfile() {
  return {
    status: 'empty',
    content: '',
    revisionPrompt: '',
    version: 0,
    updatedAt: 0,
  };
}

function normalizeIMessageProfile(raw) {
  if (!isPlainObject(raw)) return createFreshIMessageProfile();
  const content = typeof raw.content === 'string' ? raw.content.trim().slice(0, 8000) : '';
  const revisionPrompt = clampString(raw.revisionPrompt, 600, '');
  const version = content ? clampInt(raw.version, 1, 99999, 1) : 0;
  const updatedAt = content && Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
    ? Math.floor(Number(raw.updatedAt))
    : 0;
  return {
    status: content ? 'ready' : 'empty',
    content,
    revisionPrompt,
    version,
    updatedAt,
  };
}

function createFreshIMessageMemory() {
  return {
    relationshipStatus: '',
    openMatters: [],
    longTermEntries: [],
    lastSummarizedMsgId: '',
    lastSummarizedCount: 0,
    updatedAt: 0,
  };
}

function normalizeIMessageMemory(raw) {
  if (!isPlainObject(raw)) return createFreshIMessageMemory();
  const relationshipStatus = clampString(raw.relationshipStatus, 500, '');
  const rawMatters = Array.isArray(raw.openMatters) ? raw.openMatters : [];
  const openMatters = [];
  const seenMatterIds = new Set();
  for (let i = 0; i < rawMatters.length && openMatters.length < MAX_IMESSAGE_OPEN_MATTERS; i += 1) {
    const item = rawMatters[i];
    const text = isPlainObject(item)
      ? clampString(item.text ?? item.content, 400, '')
      : clampString(item, 400, '');
    if (!text) continue;
    const id = (isPlainObject(item) && clampString(item.id, 64, ''))
      || `imm_todo_${stableContactHash(`${i}_${text}`)}`;
    if (seenMatterIds.has(id)) continue;
    seenMatterIds.add(id);
    openMatters.push({
      id,
      text,
      done: isPlainObject(item) && item.done === true,
      updatedAt: isPlainObject(item) && Number.isFinite(Number(item.updatedAt)) && Number(item.updatedAt) > 0
        ? Math.floor(Number(item.updatedAt))
        : 0,
    });
  }

  const rawEntries = Array.isArray(raw.longTermEntries) ? raw.longTermEntries : [];
  const longTermEntries = [];
  const seenEntryIds = new Set();
  for (let i = 0; i < rawEntries.length && longTermEntries.length < MAX_IMESSAGE_MEMORY_ENTRIES; i += 1) {
    const item = rawEntries[i];
    const content = isPlainObject(item)
      ? clampString(item.content ?? item.text, 800, '')
      : clampString(item, 800, '');
    if (!content) continue;
    const tag = isPlainObject(item) ? clampString(item.tag, 40, '') : '';
    const id = (isPlainObject(item) && clampString(item.id, 64, ''))
      || `imm_ltm_${stableContactHash(`${i}_${tag}_${content}`)}`;
    if (seenEntryIds.has(id)) continue;
    seenEntryIds.add(id);
    const createdAt = isPlainObject(item) && Number.isFinite(Number(item.createdAt)) && Number(item.createdAt) > 0
      ? Math.floor(Number(item.createdAt))
      : 0;
    const updatedAt = isPlainObject(item) && Number.isFinite(Number(item.updatedAt)) && Number(item.updatedAt) > 0
      ? Math.floor(Number(item.updatedAt))
      : createdAt;
    longTermEntries.push({
      id,
      tag,
      content,
      createdAt,
      updatedAt,
    });
  }

  return {
    relationshipStatus,
    openMatters,
    longTermEntries,
    lastSummarizedMsgId: clampString(raw.lastSummarizedMsgId, 96, ''),
    lastSummarizedCount: clampInt(raw.lastSummarizedCount, 0, HARD_MAX_IMESSAGE_PER_CONTACT, 0),
    updatedAt: Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
      ? Math.floor(Number(raw.updatedAt))
      : 0,
  };
}

function matchDirectoryContactItem(directoryContacts, { directoryContactId = '', name = '', aliases = [] } = {}) {
  if (!Array.isArray(directoryContacts) || directoryContacts.length === 0) return null;
  const dirId = clampString(directoryContactId, 80, '');
  if (dirId) {
    const byId = directoryContacts.find((it) => it && it.id === dirId);
    if (byId) return byId;
  }
  const nameKeys = new Set(
    [name, ...(Array.isArray(aliases) ? aliases : [])]
      .map((n) => String(n || '').trim().toLowerCase())
      .filter(Boolean)
  );
  if (nameKeys.size === 0) return null;
  return directoryContacts.find((it) => it && nameKeys.has(String(it.name || '').trim().toLowerCase())) || null;
}

function sanitizeGroupMemberNames(rawMembers, excludeSelfNames = []) {
  const selfSet = new Set(
    ['我', 'me', 'self', '{{user}}', ...excludeSelfNames]
      .map((s) => String(s || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const list = [];
  const seen = new Set();
  const candidates = [];
  for (const item of Array.isArray(rawMembers) ? rawMembers : []) {
    for (const part of String(item ?? '').split(/[,，、;/／\r\n]+/)) {
      const clean = clampString(part, 48, '');
      if (clean) candidates.push(clean);
    }
  }
  for (const m of candidates) {
    const key = m.toLowerCase();
    if (selfSet.has(key) || seen.has(key)) continue;
    seen.add(key);
    list.push(m);
    if (list.length >= 16) break;
  }
  return list;
}

function buildDefaultGroupTitle(members) {
  const clean = Array.isArray(members) ? members.filter(Boolean) : [];
  if (clean.length === 0) return '新建群聊';
  const head = clean.slice(0, 3).join('、');
  const suffix = clean.length > 3 ? ` 等${clean.length}人` : '';
  return clampString(`${head}${suffix}`, 48, '群聊');
}

function normalizeIMessageContact(raw, { directoryContacts = [], maxStoredMessages = HARD_MAX_IMESSAGE_PER_CONTACT } = {}) {
  if (!isPlainObject(raw)) return null;
  const members = sanitizeGroupMemberNames(raw.members);
  const isGroup = raw.isGroup === true || members.length >= 2;
  const name = clampString(raw.name, 48, '') || (isGroup ? buildDefaultGroupTitle(members) : '');
  if (!name) return null;
  const rawAliases = Array.isArray(raw.aliases) ? raw.aliases : [];
  const aliases = [];
  const seenAliases = new Set([name.toLowerCase()]);
  for (const a of rawAliases) {
    const cleanAlias = clampString(a, 48, '');
    if (!cleanAlias || seenAliases.has(cleanAlias.toLowerCase())) continue;
    seenAliases.add(cleanAlias.toLowerCase());
    aliases.push(cleanAlias);
    if (aliases.length >= 16) break;
  }

  const matchedDir = isGroup
    ? null
    : matchDirectoryContactItem(directoryContacts, {
        directoryContactId: raw.directoryContactId,
        name,
        aliases,
      });
  const directoryContactId = isGroup
    ? ''
    : (clampString(raw.directoryContactId, 80, '') || (matchedDir?.id || ''));
  const id = clampString(raw.id, 80, '')
    || (isGroup
      ? `img_${stableContactHash(`${name}::${members.join('|')}`)}`
      : (directoryContactId ? `imc_dir_${directoryContactId}` : `imc_${stableContactHash(name)}`));

  const safeCap = clampInt(maxStoredMessages, 80, HARD_MAX_IMESSAGE_PER_CONTACT, HARD_MAX_IMESSAGE_PER_CONTACT);
  const rawMsgs = Array.isArray(raw.messages) ? raw.messages : [];
  const messages = [];
  const seenMsgIds = new Set();
  const fallbackOtherSender = isGroup && members.length > 0 ? members[0] : name;
  for (let i = 0; i < rawMsgs.length; i += 1) {
    const item = normalizeIMessageItem(rawMsgs[i], fallbackOtherSender, i);
    if (!item || seenMsgIds.has(item.id)) continue;
    if (isGroup && members.length > 0 && item.side === 'other' && item.sender.toLowerCase() === name.toLowerCase()) {
      item.sender = members[0];
    }
    seenMsgIds.add(item.id);
    messages.push(item);
  }
  const cappedMessages = messages.length > safeCap ? messages.slice(-safeCap) : messages;
  const lastMsg = cappedMessages.length > 0 ? cappedMessages[cappedMessages.length - 1] : null;
  const translatedMessageIds = Array.isArray(raw.translatedMessageIds)
    ? [...new Set(raw.translatedMessageIds.filter((tid) => typeof tid === 'string' && tid))].slice(-safeCap)
    : [];

  return {
    id,
    directoryContactId,
    name,
    isGroup,
    members: isGroup ? members : [],
    aliases,
    time: clampString(raw.time, 48, lastMsg?.time || 'Today') || lastMsg?.time || 'Today',
    original: clampString(raw.original, 600, lastMsg?.original || ''),
    translation: clampString(raw.translation, 600, lastMsg?.translation || ''),
    unread: raw.unread === true,
    translatedMessageIds,
    profile: normalizeIMessageProfile(raw.profile),
    memory: normalizeIMessageMemory(raw.memory),
    messages: cappedMessages,
  };
}

export function findIMessageContact(imState, { contactId = '', contactName = '', directoryContactId = '' } = {}) {
  const list = Array.isArray(imState?.contacts) ? imState.contacts : [];
  if (list.length === 0) return null;
  const cleanId = clampString(contactId, 80, '');
  if (cleanId) {
    const byId = list.find((c) => c && c.id === cleanId);
    if (byId) return byId;
  }
  const cleanDirId = clampString(directoryContactId, 80, '');
  if (cleanDirId) {
    const byDir = list.find((c) => c && c.directoryContactId === cleanDirId);
    if (byDir) return byDir;
  }
  const cleanName = clampString(contactName, 48, '');
  if (!cleanName) return null;
  const lower = cleanName.toLowerCase();
  return list.find((c) => c && String(c.name || '').toLowerCase() === lower)
    || list.find((c) => c && Array.isArray(c.aliases) && c.aliases.some((a) => String(a || '').toLowerCase() === lower))
    || null;
}

function normalizeIMessageState(raw, { directoryContacts = [], maxStoredMessages = HARD_MAX_IMESSAGE_PER_CONTACT } = {}) {
  const src = isPlainObject(raw) ? raw : {};
  const rawContacts = Array.isArray(src.contacts) ? src.contacts : [];
  const contacts = [];
  const seenIds = new Set();
  const seenNames = new Set();
  for (let i = 0; i < rawContacts.length && contacts.length < MAX_IMESSAGE_CONTACTS; i += 1) {
    const contact = normalizeIMessageContact(rawContacts[i], { directoryContacts, maxStoredMessages });
    if (!contact) continue;
    const nameKey = contact.name.toLowerCase();
    if (seenIds.has(contact.id) || seenNames.has(nameKey)) continue;
    seenIds.add(contact.id);
    seenNames.add(nameKey);
    contacts.push(contact);
  }
  const rawActiveId = clampString(src.activeContactId, 80, '');
  const rawActiveName = clampString(src.activeContact, 48, '');
  const matchedActive = findIMessageContact({ contacts }, { contactId: rawActiveId, contactName: rawActiveName });
  const activeContact = matchedActive ? matchedActive.name : rawActiveName;
  const activeContactId = matchedActive ? matchedActive.id : (activeContact ? rawActiveId : '');
  const unreadCount = contacts.filter((c) => c.unread).length;
  return {
    activeContact,
    activeContactId,
    filter: VALID_IMESSAGE_FILTERS.has(src.filter) ? src.filter : 'all',
    unreadCount,
    lastError: typeof src.lastError === 'string' ? src.lastError.slice(0, 300) : null,
    contacts,
  };
}

function normalizeForumComment(raw, fallbackIdx = 0) {
  if (!isPlainObject(raw)) return null;
  const body = clampString(raw.body, 2000, '');
  if (!body) return null;
  const id = clampString(raw.id, MAX_FORUM_COMMENT_ID_LENGTH, '') || `fc_${fallbackIdx}`;
  const parentRaw = raw.parent === null || raw.parent === undefined
    ? null
    : clampString(String(raw.parent), MAX_FORUM_COMMENT_ID_LENGTH, '');
  const parent = !parentRaw || parentRaw === '-' ? null : parentRaw;
  const voteDir = raw.voteDir === 1 ? 1 : (raw.voteDir === -1 ? -1 : 0);
  return {
    id,
    parent,
    author: clampString(raw.author, 48, 'u/anonymous') || 'u/anonymous',
    time: clampString(raw.time, 32, 'now') || 'now',
    votes: clampString(String(raw.votes ?? '0'), 24, '0') || '0',
    voteDir,
    body,
  };
}

function normalizeForumPost(raw, fallbackIdx = 0) {
  if (!isPlainObject(raw)) return null;
  const title = clampString(raw.title, 400, '');
  if (!title) return null;
  const id = clampString(raw.id, 64, '') || `fp_${fallbackIdx}`;
  const rawCommunity = clampString(raw.community, 64, 'r/CasualConversation') || 'r/CasualConversation';
  const community = /^r\//i.test(rawCommunity) ? rawCommunity : `r/${rawCommunity.replace(/^\/+/, '')}`;
  const rawComments = Array.isArray(raw.comments) ? raw.comments : [];
  const comments = [];
  const seenC = new Set();
  for (let i = 0; i < rawComments.length && comments.length < MAX_FORUM_COMMENTS_PER_POST; i += 1) {
    const c = normalizeForumComment(rawComments[i], i);
    if (!c || seenC.has(c.id)) continue;
    seenC.add(c.id);
    comments.push(c);
  }
  const voteDir = raw.voteDir === 1 ? 1 : (raw.voteDir === -1 ? -1 : 0);
  const generatedMedia = {};
  if (isPlainObject(raw.generatedMedia)) {
    for (const [k, v] of Object.entries(raw.generatedMedia)) {
      const cleanU = toDisplayImageUrl(v);
      if (cleanU) generatedMedia[String(k)] = cleanU;
    }
  } else if (Array.isArray(raw.generatedMedia)) {
    raw.generatedMedia.forEach((v, idx) => {
      const cleanU = toDisplayImageUrl(v);
      if (cleanU) generatedMedia[String(idx)] = cleanU;
    });
  }
  return {
    id,
    community,
    author: clampString(raw.author, 48, 'u/anonymous') || 'u/anonymous',
    time: clampString(raw.time, 32, 'now') || 'now',
    votes: clampString(String(raw.votes ?? '0'), 24, '0') || '0',
    voteDir,
    commentCount: clampString(String(raw.commentCount ?? comments.length), 24, String(comments.length)),
    title,
    body: clampString(raw.body, 4000, ''),
    commentsLoaded: Boolean(raw.commentsLoaded || comments.length > 0),
    comments,
    generatedMedia,
  };
}

function normForumCommunityKey(community) {
  const clean = clampString(community, 64, '');
  if (!clean) return '';
  return (/^r\//i.test(clean) ? clean : `r/${clean.replace(/^\/+/, '')}`).toLowerCase();
}

function normForumAuthorKey(author) {
  return String(author || '').trim().replace(/^u\//i, '').toLowerCase();
}

function normForumOrigTextKey(text) {
  const s = String(text || '').trim();
  const idx = s.indexOf('⟡');
  return (idx >= 0 ? s.slice(0, idx) : s).replace(/\s+/g, ' ').trim().toLowerCase();
}

function makeForumPostSigKey(community, author, title) {
  const cKey = normForumCommunityKey(community);
  const aKey = normForumAuthorKey(author);
  const tKey = normForumOrigTextKey(title).slice(0, 180);
  if (!tKey) return '';
  return `${cKey}::${aKey}::${tKey}`;
}

function makeForumCommentSigKey(postId, author, body) {
  const pid = clampString(postId, 64, '');
  const aKey = normForumAuthorKey(author);
  const bKey = normForumOrigTextKey(body).slice(0, 180);
  if (!pid || !bKey) return '';
  return `${pid}::${aKey}::${bKey}`;
}

function sanitizeForumTombstoneList(rawList, maxItems, maxItemLen = 260) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const out = [];
  for (let i = rawList.length - 1; i >= 0; i -= 1) {
    const clean = clampString(rawList[i], maxItemLen, '');
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  out.reverse();
  return out;
}

function normalizeForumState(raw) {
  const src = isPlainObject(raw) ? raw : {};
  const deletedPostIds = sanitizeForumTombstoneList(src.deletedPostIds, MAX_FORUM_DELETED_POST_TOMBSTONES, 80);
  const deletedPostSigs = sanitizeForumTombstoneList(src.deletedPostSigs, MAX_FORUM_DELETED_POST_TOMBSTONES, 260);
  const deletedCommentIds = sanitizeForumTombstoneList(src.deletedCommentIds, MAX_FORUM_DELETED_COMMENT_TOMBSTONES, 180);
  const deletedCommentSigs = sanitizeForumTombstoneList(src.deletedCommentSigs, MAX_FORUM_DELETED_COMMENT_TOMBSTONES, 260);
  const deletedPostSet = new Set(deletedPostIds);
  const rawPosts = Array.isArray(src.posts) ? src.posts : [];
  const posts = [];
  const seenIds = new Set();
  for (let i = 0; i < rawPosts.length && posts.length < MAX_FORUM_POSTS; i += 1) {
    const p = normalizeForumPost(rawPosts[i], i);
    if (!p || seenIds.has(p.id) || deletedPostSet.has(p.id)) continue;
    seenIds.add(p.id);
    posts.push(p);
  }
  const joinedCommunities = Array.isArray(src.joinedCommunities)
    ? [...new Set(src.joinedCommunities.map((c) => clampString(c, 64, '')).filter(Boolean))].slice(0, 40)
    : ['r/CasualConversation', 'r/relationship_advice'];
  const activePostId = clampString(src.activePostId, 64, '');
  const playerHandle = clampString(src.playerHandle, 48, '').replace(/^[@u]\/|^@+/i, '').replace(/\s+/g, '_');
  return {
    activePostId: activePostId && seenIds.has(activePostId) ? activePostId : '',
    tab: VALID_FORUM_TABS.has(src.tab) ? src.tab : 'for_you',
    searchQuery: clampString(src.searchQuery, 120, ''),
    playerHandle,
    joinedCommunities,
    unreadCount: clampInt(src.unreadCount, 0, 99, 0),
    lastError: typeof src.lastError === 'string' ? src.lastError.slice(0, 300) : null,
    deletedPostIds,
    deletedPostSigs,
    deletedCommentIds,
    deletedCommentSigs,
    posts,
  };
}

export function createDefaultChatState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    processedFingerprints: [],
    desktop: createDefaultDesktopState(),
    avatars: {},
    appearances: {},
    apps: {
      weibo: {
        activeAccount: 'main',
        accounts: {
          main: {
            handle: '',
            verifyType: 'none',
            verifyLabel: '',
            bio: '',
            followers: 0,
            following: 12,
            followerDeltaText: '',
            initializedFromPersona: false,
          },
          alt: {
            handle: '吃瓜不吐籽儿_99',
            verifyType: 'none',
            verifyLabel: '匿名吃瓜小号',
            bio: '纯路人吃瓜，勿扒',
            followers: 12,
            following: 68,
            followerDeltaText: '',
          },
        },
        contacts: {
          main: [],
          alt: [],
        },
        recentRelationLog: '',
        hotSearches: [],
        posts: [],
        unreadCount: 0,
        lastSummary: '',
        lastError: null,
      },
      imessage: {
        activeContact: '',
        activeContactId: '',
        filter: 'all',
        unreadCount: 0,
        lastError: null,
        contacts: [],
      },
      forum: {
        activePostId: '',
        tab: 'for_you',
        searchQuery: '',
        playerHandle: '',
        joinedCommunities: ['r/CasualConversation', 'r/relationship_advice'],
        unreadCount: 0,
        lastError: null,
        posts: [],
      },
      facebook: createFreshFacebookState('玩家'),
      live: createFreshLiveState(''),
      x: createFreshXState('玩家'),
      wechat: createFreshWeChatState(),
      contacts: createFreshContactsState('玩家'),
      ai: createFreshAiState(),
      notes: createFreshNotesState(),
      photos: createFreshPhotosState(),
    },
  };
}

function stripWeiboHashWrap(value) {
  return clampString(value, 80, '').replace(/^#+|#+$/g, '').trim();
}

function wrapWeiboTopicTag(value) {
  const clean = stripWeiboHashWrap(value);
  return clean ? `#${clean}#` : '';
}

function repairWeiboHotSearches(rawHotSearches, rawPosts) {
  if (!Array.isArray(rawHotSearches) || rawHotSearches.length === 0) return [];

  // 1. Extract ordered unique valid `#话题#` tags from posts (`topicTag` and `content`)
  const postHashtags = [];
  const seenPostTags = new Set();
  const addPostTag = (rawTopic) => {
    const clean = stripWeiboHashWrap(rawTopic);
    if (!clean || clean.length < 2 || NON_EMPTY_WEIBO_BADGES.has(clean)) return;
    const wrapped = `#${clean}#`;
    if (seenPostTags.has(wrapped)) return;
    seenPostTags.add(wrapped);
    postHashtags.push(wrapped);
  };

  if (Array.isArray(rawPosts)) {
    const hashRe = /#([^#\n]{2,48})#/g;
    for (const post of rawPosts) {
      if (!isPlainObject(post)) continue;
      for (const field of [post.topicTag, post.content]) {
        if (typeof field !== 'string' || !field.trim()) continue;
        hashRe.lastIndex = 0;
        let match;
        let matchedAny = false;
        while ((match = hashRe.exec(field)) !== null) {
          matchedAny = true;
          addPostTag(match[1]);
        }
        if (!matchedAny && field === post.topicTag) {
          addPostTag(field);
        }
      }
    }
  }

  // 2. Collect already-valid tags from rawHotSearches so backfilling never duplicates
  const capped = rawHotSearches
    .slice(0, MAX_HOT_SEARCHES)
    .map((item) => (typeof item === 'string' && item.trim() ? { tag: item.trim() } : item));
  const usedTags = new Set();
  for (const item of capped) {
    if (!isPlainObject(item)) continue;
    const stripped = stripWeiboHashWrap(item.tag);
    if (stripped && !NON_EMPTY_WEIBO_BADGES.has(stripped)) {
      usedTags.add(`#${stripped}#`);
    }
  }

  let backfillIdx = 0;
  const takeUnusedPostTag = () => {
    while (backfillIdx < postHashtags.length) {
      const candidate = postHashtags[backfillIdx];
      backfillIdx += 1;
      if (!usedTags.has(candidate)) {
        usedTags.add(candidate);
        return candidate;
      }
    }
    return '';
  };

  // 3. Repair corrupted entries and preserve valid ones
  const emitted = new Set();
  const repaired = [];
  for (const item of capped) {
    if (!isPlainObject(item)) continue;
    const strippedTag = stripWeiboHashWrap(item.tag);
    const candBadge = stripWeiboHashWrap(item.badge ?? item.label ?? item.flag ?? '');
    const badge = NON_EMPTY_WEIBO_BADGES.has(candBadge)
      ? candBadge
      : (NON_EMPTY_WEIBO_BADGES.has(strippedTag) ? strippedTag : '');

    let resolvedTag = '';
    if (!strippedTag || NON_EMPTY_WEIBO_BADGES.has(strippedTag)) {
      for (const alt of [item.title, item.topic, item.keyword, item.word, item.name]) {
        const cleanAlt = stripWeiboHashWrap(alt);
        if (cleanAlt && !NON_EMPTY_WEIBO_BADGES.has(cleanAlt)) {
          resolvedTag = `#${cleanAlt}#`;
          break;
        }
      }
      if (!resolvedTag) {
        resolvedTag = takeUnusedPostTag();
      }
      if (!resolvedTag) continue;
    } else {
      resolvedTag = wrapWeiboTopicTag(strippedTag);
    }

    if (!resolvedTag || emitted.has(resolvedTag)) continue;
    emitted.add(resolvedTag);
    usedTags.add(resolvedTag);

    repaired.push({
      rank: repaired.length + 1,
      tag: resolvedTag,
      heat: clampString(item.heat ?? item.hotness ?? '', 24, ''),
      badge,
    });
  }

  return repaired.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export function normalizeChatState(raw) {
  const defaults = createDefaultChatState();
  if (!isPlainObject(raw)) return defaults;

  const rawWeibo = isPlainObject(raw.apps?.weibo) ? raw.apps.weibo : {};
  const rawMain = isPlainObject(rawWeibo.accounts?.main) ? rawWeibo.accounts.main : {};
  const rawAlt = isPlainObject(rawWeibo.accounts?.alt) ? rawWeibo.accounts.alt : {};

  const fingerprints = Array.isArray(raw.processedFingerprints)
    ? raw.processedFingerprints.filter((item) => typeof item === 'string' && item).slice(-MAX_FINGERPRINTS)
    : [];

  const normalizedContactsApp = normalizeContactsState(raw.apps?.contacts);

  return {
    schemaVersion: SCHEMA_VERSION,
    processedFingerprints: fingerprints,
    desktop: normalizeDesktopState(raw.desktop),
    avatars: sanitizeCustomAvatarsMap(raw.avatars),
    appearances: sanitizeChatAppearancesMap(raw.appearances),
    apps: {
      weibo: {
        activeAccount: VALID_ACCOUNT_MODES.has(rawWeibo.activeAccount) ? rawWeibo.activeAccount : 'main',
        accounts: {
          main: {
            handle: clampString(rawMain.handle, 48, ''),
            verifyType: VALID_VERIFY_TYPES.has(rawMain.verifyType) ? rawMain.verifyType : 'none',
            verifyLabel: clampString(rawMain.verifyLabel, 48, ''),
            bio: clampString(rawMain.bio, 180, ''),
            followers: clampInt(rawMain.followers, 0, 9999999999, 0),
            following: clampInt(rawMain.following, 0, 9999999, 12),
            followerDeltaText: clampString(rawMain.followerDeltaText, 32, ''),
            initializedFromPersona: Boolean(rawMain.initializedFromPersona),
          },
          alt: {
            handle: clampString(rawAlt.handle, 48, defaults.apps.weibo.accounts.alt.handle) || defaults.apps.weibo.accounts.alt.handle,
            verifyType: VALID_VERIFY_TYPES.has(rawAlt.verifyType) ? rawAlt.verifyType : 'none',
            verifyLabel: clampString(rawAlt.verifyLabel, 48, defaults.apps.weibo.accounts.alt.verifyLabel),
            bio: clampString(rawAlt.bio, 180, defaults.apps.weibo.accounts.alt.bio),
            followers: clampInt(rawAlt.followers, 0, 9999999999, defaults.apps.weibo.accounts.alt.followers),
            following: clampInt(rawAlt.following, 0, 9999999, defaults.apps.weibo.accounts.alt.following),
            followerDeltaText: clampString(rawAlt.followerDeltaText, 32, ''),
          },
        },
        contacts: {
          main: normalizeContactList(rawWeibo.contacts?.main),
          alt: normalizeContactList(rawWeibo.contacts?.alt),
        },
        recentRelationLog: clampString(rawWeibo.recentRelationLog, 200, ''),
        hotSearches: repairWeiboHotSearches(rawWeibo.hotSearches, rawWeibo.posts),
        posts: Array.isArray(rawWeibo.posts)
          ? deepClone(rawWeibo.posts.slice(0, MAX_POSTS))
          : [],
        unreadCount: clampInt(rawWeibo.unreadCount, 0, 99, 0),
        lastSummary: clampString(rawWeibo.lastSummary, 400, ''),
        lastError: typeof rawWeibo.lastError === 'string' ? rawWeibo.lastError.slice(0, 300) : null,
      },
      imessage: normalizeIMessageState(raw.apps?.imessage, { directoryContacts: normalizedContactsApp.items }),
      forum: normalizeForumState(raw.apps?.forum),
      facebook: normalizeFacebookState(raw.apps?.facebook),
      live: normalizeLiveState(raw.apps?.live),
      x: normalizeXState(raw.apps?.x),
      wechat: normalizeWeChatState(raw.apps?.wechat),
      contacts: normalizedContactsApp,
      ai: normalizeAiState(raw.apps?.ai),
      notes: normalizeNotesState(raw.apps?.notes),
      photos: normalizePhotosState(raw.apps?.photos),
    },
  };
}

export function getCharacterKey(context) {
  if (!context) return '';
  if (context.groupId) return `group:${String(context.groupId)}`;
  const charId = context.characterId;
  const charObj = Array.isArray(context.characters) && charId !== undefined && charId !== null
    ? context.characters[charId]
    : null;
  if (charObj?.avatar) return `char:${String(charObj.avatar)}`;
  if (charObj?.name) return `char_name:${String(charObj.name)}`;
  if (context.name2) return `char_name:${String(context.name2)}`;
  return '';
}

export function isEnabledForCharacter(prefs, charKey) {
  const safePrefs = sanitizePrefs(prefs);
  if (charKey && typeof safePrefs.enabledCharacters[charKey] === 'boolean') {
    return safePrefs.enabledCharacters[charKey];
  }
  return safePrefs.enabledScope === 'all';
}

export function loadPrefs(context, storageImpl = globalThis.localStorage) {
  let localData = null;
  if (storageImpl && typeof storageImpl.getItem === 'function') {
    try {
      const raw = storageImpl.getItem(LOCAL_PREFS_KEY);
      if (raw) localData = JSON.parse(raw);
    } catch {
      localData = null;
    }
  }
  const extData = isPlainObject(context?.extensionSettings?.[EXTENSION_SETTINGS_KEY])
    ? context.extensionSettings[EXTENSION_SETTINGS_KEY]
    : null;

  // Prefer extensionSettings when present, filling missing fields from localStorage mirror.
  const merged = {
    ...(isPlainObject(localData) ? localData : {}),
    ...(isPlainObject(extData) ? extData : {}),
    orbPosition: {
      ...(isPlainObject(localData?.orbPosition) ? localData.orbPosition : {}),
      ...(isPlainObject(extData?.orbPosition) ? extData.orbPosition : {}),
    },
    orbLeftTabDefaultApplied: isPlainObject(extData)
      ? extData.orbLeftTabDefaultApplied === true
      : localData?.orbLeftTabDefaultApplied === true,
    apiConfig: {
      ...(isPlainObject(localData?.apiConfig) ? localData.apiConfig : {}),
      ...(isPlainObject(extData?.apiConfig) ? extData.apiConfig : {}),
    },
    presetApiOverrides: {
      ...(isPlainObject(localData?.presetApiOverrides) ? localData.presetApiOverrides : {}),
      ...(isPlainObject(extData?.presetApiOverrides) ? extData.presetApiOverrides : {}),
    },
    imessageConfig: {
      ...(isPlainObject(localData?.imessageConfig) ? localData.imessageConfig : {}),
      ...(isPlainObject(extData?.imessageConfig) ? extData.imessageConfig : {}),
    },
    enabledCharacters: {
      ...(isPlainObject(localData?.enabledCharacters) ? localData.enabledCharacters : {}),
      ...(isPlainObject(extData?.enabledCharacters) ? extData.enabledCharacters : {}),
    },
    customAvatars: isPlainObject(extData?.customAvatars)
      ? { ...extData.customAvatars }
      : (isPlainObject(localData?.customAvatars) ? { ...localData.customAvatars } : {}),
    cameraConfig: {
      ...(isPlainObject(localData?.cameraConfig) ? localData.cameraConfig : {}),
      ...(isPlainObject(extData?.cameraConfig) ? extData.cameraConfig : {}),
    },
  };
  return sanitizePrefs(merged);
}

export function savePrefs(context, prefs, storageImpl = globalThis.localStorage) {
  const clean = sanitizePrefs(prefs);
  if (context && isPlainObject(context.extensionSettings)) {
    context.extensionSettings[EXTENSION_SETTINGS_KEY] = deepClone(clean);
    if (typeof context.saveSettingsDebounced === 'function') {
      context.saveSettingsDebounced();
    }
  }
  if (storageImpl && typeof storageImpl.setItem === 'function') {
    try {
      storageImpl.setItem(LOCAL_PREFS_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota or private-mode errors.
    }
  }
  return clean;
}

export function loadChatState(context) {
  const raw = context?.chatMetadata?.[CHAT_METADATA_KEY];
  return normalizeChatState(raw);
}

// Serialize writes for the current chat. Dropping the queue on a switch prevents
// a waiting call from invoking the host after it has moved to another chat.
let saveQueue = { tail: null };

function queueMetadataWrite(write) {
  const queue = saveQueue;
  const run = () => queue === saveQueue ? write() : null;
  const task = queue.tail ? queue.tail.then(run, run) : run();
  queue.tail = task;
  const finish = () => { if (queue.tail === task) queue.tail = null; };
  task.then(finish, finish);
  return task;
}

export function saveChatState(context, chatState, { immediate = false, debounceMs = 250 } = {}) {
  const normalized = normalizeChatState(chatState);
  if (!context || !isPlainObject(context.chatMetadata)) return normalized;
  context.chatMetadata[CHAT_METADATA_KEY] = deepClone(normalized);
  clearSaveTimer();
  if (typeof context.saveMetadata === 'function') {
    scheduleMetadataSave(context, debounceMs);
    if (immediate) flushPendingMetadataSave(context);
  }
  return normalized;
}

function scheduleMetadataSave(context, delay) {
  const timer = setTimeout(() => flushPendingMetadataSave(context), delay);
  pendingMetadataSave = { timer, metadata: context.chatMetadata };
}

function clearSaveTimer() {
  if (!pendingMetadataSave) return;
  clearTimeout(pendingMetadataSave.timer);
  pendingMetadataSave = null;
}

export function cancelPendingMetadataSave() {
  clearSaveTimer();
  saveQueue = { tail: null };
}

export function flushPendingMetadataSave(context) {
  if (!pendingMetadataSave || context?.chatMetadata !== pendingMetadataSave.metadata) return;
  clearSaveTimer();
  const metadata = context.chatMetadata;
  const snapshot = metadata[CHAT_METADATA_KEY];
  void queueMetadataWrite(async () => {
    if (context.chatMetadata === metadata && metadata[CHAT_METADATA_KEY] === snapshot) {
      await context.saveMetadata();
    }
  }).catch(err => console.warn('[Cyber Phone] 聊天保存请求失败', err));
}

// A resolved host call is not a disk receipt. Never use it to infer file ownership.
export async function saveChatStateAsync(context, chatState, isCurrent = () => true) {
  const metadata = context?.chatMetadata;
  if (!isPlainObject(metadata) || typeof context.saveMetadata !== 'function') {
    throw new Error('当前聊天无法保存');
  }
  const normalized = normalizeChatState(chatState);
  const staged = deepClone(normalized);
  const hadPrevious = Object.hasOwn(metadata, CHAT_METADATA_KEY);
  const previous = metadata[CHAT_METADATA_KEY];
  return queueMetadataWrite(async () => {
    if (!isCurrent() || metadata[CHAT_METADATA_KEY] !== previous) return null;
    const resumePending = pendingMetadataSave?.metadata === metadata;
    metadata[CHAT_METADATA_KEY] = staged;
    clearSaveTimer();
    try {
      const result = await context.saveMetadata();
      if (result === false || result?.ok === false) throw new Error('宿主保存失败');
    } catch (err) {
      // A later edit owns its own snapshot and timer. Never undo it.
      if (metadata[CHAT_METADATA_KEY] === staged) {
        if (hadPrevious) metadata[CHAT_METADATA_KEY] = previous;
        else delete metadata[CHAT_METADATA_KEY];
        if (resumePending && isCurrent() && !pendingMetadataSave) scheduleMetadataSave(context, 250);
      }
      throw err;
    }
    return metadata[CHAT_METADATA_KEY] === staged ? normalized : null;
  });
}

export function parseFollowerDelta(deltaText) {
  if (typeof deltaText !== 'string') return 0;
  const parsed = parseStorageSocialNumber(deltaText);
  return Number.isFinite(parsed) ? Math.round(parsed) : 0;
}

export function mergeWeiboUpdate(chatState, parsedData, fingerprint = '', options = {}) {
  const next = normalizeChatState(chatState);
  if (!isPlainObject(parsedData)) {
    return { state: next, applied: false, addedPosts: 0, addedComments: 0, addedContacts: 0, profileInitialized: false };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return { state: next, applied: false, addedPosts: 0, addedComments: 0, addedContacts: 0, profileInitialized: false };
  }

  const weibo = next.apps.weibo;
  let profileInitialized = false;
  let addedPosts = 0;
  let addedComments = 0;
  let addedContacts = 0;

  // 1. User Persona auto-init for main account
  if (isPlainObject(parsedData.userProfileInit)) {
    const main = weibo.accounts.main;
    if (!main.initializedFromPersona || options.forceProfileInit) {
      const init = parsedData.userProfileInit;
      if (init.handle) main.handle = init.handle;
      if (VALID_VERIFY_TYPES.has(init.verifyType)) main.verifyType = init.verifyType;
      if (init.verifyLabel) main.verifyLabel = init.verifyLabel;
      if (init.bio) main.bio = init.bio;
      if (typeof init.followers === 'number' && Number.isFinite(init.followers)) {
        main.followers = clampInt(init.followers, 0, 9999999999, main.followers);
      }
      if (typeof init.following === 'number' && Number.isFinite(init.following)) {
        main.following = clampInt(init.following, 0, 9999999, main.following);
      }
      main.initializedFromPersona = true;
      profileInitialized = true;
    }
  }

  // 2. Follower delta text (and numeric adjustment if not initialized in same step)
  if (typeof parsedData.followerDeltaText === 'string' && parsedData.followerDeltaText.trim()) {
    weibo.accounts.main.followerDeltaText = parsedData.followerDeltaText.trim().slice(0, 32);
    if (!profileInitialized) {
      const delta = parseFollowerDelta(parsedData.followerDeltaText);
      if (delta !== 0) {
        weibo.accounts.main.followers = Math.max(0, weibo.accounts.main.followers + delta);
      }
    }
  }

  // 3. Hot searches merge/replace
  if (Array.isArray(parsedData.hotSearches) && parsedData.hotSearches.length > 0) {
    if (parsedData.hotSearches.length >= 3) {
      weibo.hotSearches = deepClone(parsedData.hotSearches.slice(0, MAX_HOT_SEARCHES)).map((item, idx) => ({
        ...item,
        rank: idx + 1,
      }));
    } else {
      const byTag = new Map();
      const combined = [...parsedData.hotSearches, ...weibo.hotSearches];
      const merged = [];
      for (const item of combined) {
        if (!item?.tag || byTag.has(item.tag)) continue;
        byTag.set(item.tag, true);
        merged.push(deepClone(item));
        if (merged.length >= MAX_HOT_SEARCHES) break;
      }
      weibo.hotSearches = merged.map((item, idx) => ({ ...item, rank: idx + 1 }));
    }
  }

  const appendUniqueWeiboComments = (targetPost, commentsList) => {
    if (!targetPost || !Array.isArray(commentsList) || commentsList.length === 0) return;
    if (!Array.isArray(targetPost.comments)) targetPost.comments = [];
    for (const comment of commentsList) {
      if (!comment || !comment.content) continue;
      const duplicate = targetPost.comments.some(
        (c) => c.id === comment.id || (c.authorName === comment.authorName && c.content === comment.content)
      );
      if (duplicate) continue;
      const { postId: _ignoredPostId, ...cleanComment } = comment;
      targetPost.comments.push(deepClone(cleanComment));
      targetPost.commentsCount = Math.max(
        clampInt(targetPost.commentsCount, 0, 999999999, 0) + 1,
        targetPost.comments.length
      );
      addedComments += 1;
    }
  };

  const resolveCanonicalWeiboAuthor = (authorName, authorHandle) => {
    const cleaned = cleanCanonicalWeiboName(authorName) || authorName;
    if (!cleaned) return { name: authorName, handle: authorHandle };
    for (const modeKey of ['main', 'alt']) {
      const hit = (weibo.contacts[modeKey] || []).find((c) =>
        c && isSameWeiboAccountEntity(c.name, c.handle, cleaned, authorHandle)
      );
      if (hit) {
        hit.name = cleanCanonicalWeiboName(hit.name) || hit.name;
        return { name: hit.name, handle: hit.handle || authorHandle };
      }
    }
    const postHit = weibo.posts.find(
      (p) => p && !p.isPlayerPost && isSameWeiboAccountEntity(p.authorName, p.authorHandle, cleaned, authorHandle)
    );
    if (postHit) {
      const canonName = cleanCanonicalWeiboName(postHit.authorName) || postHit.authorName;
      return { name: canonName, handle: postHit.authorHandle || authorHandle };
    }
    return { name: cleaned, handle: authorHandle };
  };

  // 4. Prepend unique new posts (and merge incremental comments onto already-existing posts)
  if (Array.isArray(parsedData.newPosts) && parsedData.newPosts.length > 0) {
    const postsById = new Map(weibo.posts.map((p) => [p.id, p]));
    const postsBySig = new Map(weibo.posts.map((p) => [`${p.authorName}::${p.content}`, p]));
    const freshPosts = [];

    for (const post of parsedData.newPosts) {
      if (!post || !post.id) continue;
      if (!post.isPlayerPost && post.authorName) {
        const resolved = resolveCanonicalWeiboAuthor(post.authorName, post.authorHandle);
        post.authorName = resolved.name;
        if (resolved.handle) post.authorHandle = resolved.handle;
        if (Array.isArray(post.comments)) {
          for (const cm of post.comments) {
            if (cm && !cm.isPlayerReply && cm.authorName) {
              cm.authorName = resolveCanonicalWeiboAuthor(cm.authorName, '').name;
            }
          }
        }
      }
      const sig = post.content ? `${post.authorName}::${post.content}` : '';
      const existing = postsById.get(post.id) || (sig ? postsBySig.get(sig) : null);
      if (existing) {
        if (Array.isArray(post.comments) && post.comments.length > 0) {
          appendUniqueWeiboComments(existing, post.comments);
        }
        continue;
      }
      if (!post.content) continue;
      const cloned = deepClone(post);
      postsById.set(cloned.id, cloned);
      postsBySig.set(sig, cloned);
      freshPosts.push(cloned);
      addedPosts += 1;
    }

    if (freshPosts.length > 0) {
      weibo.posts = [...freshPosts, ...weibo.posts].slice(0, MAX_POSTS);
      if (options.autoFollowOnFollowingScope) {
        const targetMode = VALID_ACCOUNT_MODES.has(options.defaultContactAccountMode)
          ? options.defaultContactAccountMode
          : (weibo.activeAccount === 'alt' ? 'alt' : 'main');
        const cList = weibo.contacts[targetMode];
        const dirItems = Array.isArray(next.apps?.contacts?.items) ? next.apps.contacts.items : [];
        const isKnownAcquaintance = (authorName, authorHandle) => {
          const cleanN = String(authorName || '').trim().toLowerCase();
          const cleanH = normalizeHandleKey(authorHandle);
          return dirItems.some((it) => {
            if (!it || !it.name) return false;
            if (String(it.name).trim().toLowerCase() === cleanN) return true;
            if (cleanH && it.handle && normalizeHandleKey(it.handle) === cleanH) return true;
            return false;
          });
        };
        for (const fp of freshPosts) {
          if (!fp || fp.isPlayerPost || !fp.authorName) continue;
          const already = cList.find((c) =>
            c && isSameWeiboAccountEntity(c.name, c.handle, fp.authorName, fp.authorHandle)
          );
          if (!already) {
            const inferredRel =
              targetMode === 'main' && isKnownAcquaintance(fp.authorName, fp.authorHandle)
                ? 'mutual'
                : 'following';
            const autoContact = normalizeContactRecord(
              {
                name: fp.authorName,
                handle: fp.authorHandle || `@${fp.authorName}`,
                verifyType: fp.verifyType === 'passerby' ? 'none' : fp.verifyType,
                badgeText: fp.badgeText || '',
                relation: inferredRel,
                accountMode: targetMode,
              },
              cList.length
            );
            if (autoContact) cList.push(autoContact);
          } else if (already.relation === 'none' || already.relation === 'follower') {
            already.relation =
              already.relation === 'follower'
              || (targetMode === 'main' && isKnownAcquaintance(fp.authorName, fp.authorHandle))
                ? 'mutual'
                : 'following';
          }
        }
      }
    }
  }

  // 5. Append new comments onto matching posts
  if (Array.isArray(parsedData.newComments) && parsedData.newComments.length > 0) {
    for (const comment of parsedData.newComments) {
      if (!comment || !comment.content) continue;
      if (!comment.isPlayerReply && comment.authorName) {
        comment.authorName = resolveCanonicalWeiboAuthor(comment.authorName, '').name;
      }
      let targetPost = weibo.posts.find((p) => p.id === comment.postId);
      if (!targetPost && (comment.postId === 'latest' || options.fallbackToLatestPost) && weibo.posts.length > 0) {
        targetPost = weibo.posts[0];
      }
      if (!targetPost) continue;
      appendUniqueWeiboComments(targetPost, [comment]);
    }
  }

  // 5b. Upsert optional contacts into contacts[accountMode || 'main']
  if (Array.isArray(parsedData.contacts) && parsedData.contacts.length > 0) {
    for (let i = 0; i < parsedData.contacts.length; i += 1) {
      const rawContact = parsedData.contacts[i];
      if (!isPlainObject(rawContact)) continue;
      const targetMode = VALID_ACCOUNT_MODES.has(rawContact.accountMode)
        ? rawContact.accountMode
        : (VALID_ACCOUNT_MODES.has(options.defaultContactAccountMode) ? options.defaultContactAccountMode : 'main');
      const normalized = normalizeContactRecord(rawContact, i);
      if (!normalized) continue;

      const list = weibo.contacts[targetMode];
      const existing = list.find(
        (c) =>
          c && (
            c.id === normalized.id
            || isSameWeiboAccountEntity(c.name, c.handle, normalized.name, normalized.handle)
          )
      );

      if (existing) {
        const cleanedExistingName = cleanCanonicalWeiboName(existing.name);
        if (cleanedExistingName && cleanedExistingName !== existing.name) {
          const oldName = existing.name;
          existing.name = cleanedExistingName;
          for (const pst of weibo.posts) {
            if (pst && !pst.isPlayerPost && pst.authorName === oldName) pst.authorName = cleanedExistingName;
          }
        }
        // Auto-complete blank fields and upgrade placeholder `@中文名` handles without clobbering custom edits or manual follows
        const defaultExistingHandle = `@${existing.name.replace(/\s+/g, '')}`;
        const existingIsPlaceholder =
          !existing.handle
          || existing.handleAuto === true
          || normalizeHandleKey(existing.handle) === normalizeHandleKey(defaultExistingHandle);
        const incomingIsRealHandle =
          Boolean(normalized.handle)
          && normalizeHandleKey(normalized.handle) !== normalizeHandleKey(defaultExistingHandle);
        if (existingIsPlaceholder && incomingIsRealHandle) {
          existing.handle = normalized.handle;
          existing.handleAuto = false;
        } else if (!existing.handle && normalized.handle) {
          existing.handle = normalized.handle;
        }
        if (!existing.avatarText && normalized.avatarText) existing.avatarText = normalized.avatarText;
        if (existing.verifyType === 'none' && normalized.verifyType !== 'none') existing.verifyType = normalized.verifyType;
        if (!existing.badgeText && normalized.badgeText) existing.badgeText = normalized.badgeText;
        if (!existing.bio && normalized.bio) existing.bio = normalized.bio;
        if (!existing.relationNote && normalized.relationNote) existing.relationNote = normalized.relationNote;
        if (normalized.followers > 0) {
          existing.followers = normalized.followers;
        }
        if (VALID_RELATIONS.has(rawContact.relation)) {
          const wouldDropFollow =
            normalized.relation === 'none'
            && (existing.relation === 'following' || existing.relation === 'mutual');
          if (!wouldDropFollow) {
            existing.relation = normalized.relation;
          }
        }
      } else {
        list.push(normalized);
        if (list.length > MAX_CONTACTS) {
          weibo.contacts[targetMode] = list.slice(0, MAX_CONTACTS);
        }
        addedContacts += 1;
      }
    }
  }

  // 5c. Opportunistically backfill blank fields on existing Weibo contacts from newly authored posts, and sync cross-app blank contact fields
  for (const modeKey of ['main', 'alt']) {
    const cList = weibo.contacts[modeKey] || [];
    for (const c of cList) {
      if (!c || !c.name) continue;
      const matchingPost = weibo.posts.find(
        (p) => p && !p.isPlayerPost && p.authorName.toLowerCase() === c.name.toLowerCase()
      );
      if (!matchingPost) continue;
      const defH = `@${c.name.replace(/\s+/g, '')}`;
      if (
        (!c.handle || c.handleAuto || normalizeHandleKey(c.handle) === normalizeHandleKey(defH))
        && matchingPost.authorHandle
        && normalizeHandleKey(matchingPost.authorHandle) !== normalizeHandleKey(defH)
      ) {
        c.handle = matchingPost.authorHandle;
        c.handleAuto = false;
      }
      if (c.verifyType === 'none' && ['gold_v', 'blue_v', 'red_v', 'marketing'].includes(matchingPost.verifyType)) {
        c.verifyType = matchingPost.verifyType;
      }
      if (!c.badgeText && matchingPost.badgeText) {
        c.badgeText = matchingPost.badgeText;
      }
    }
  }
  backfillIncompleteProfilesCrossApp(next);

  // 6. Summary, unread badge, error reset, fingerprint tracking
  if (typeof parsedData.summary === 'string' && parsedData.summary.trim()) {
    weibo.lastSummary = parsedData.summary.trim().slice(0, 400);
  }
  weibo.lastError = null;

  if (!options.isOpen) {
    const unreadDelta = addedPosts > 0 ? addedPosts : (addedComments > 0 ? 1 : 0);
    weibo.unreadCount = Math.min(99, (weibo.unreadCount || 0) + unreadDelta);
  }

  if (cleanFingerprint) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: true,
    addedPosts,
    addedComments,
    addedContacts,
    profileInitialized,
  };
}

export function switchWeiboAccount(chatState, accountMode) {
  const next = normalizeChatState(chatState);
  if (VALID_ACCOUNT_MODES.has(accountMode)) {
    next.apps.weibo.activeAccount = accountMode;
  }
  return next;
}

export function updateWeiboProfile(chatState, accountMode, patch, { fallbackUserName = '我' } = {}) {
  const next = normalizeChatState(chatState);
  const mode = VALID_ACCOUNT_MODES.has(accountMode) ? accountMode : 'main';
  if (!isPlainObject(patch)) return next;

  const target = next.apps.weibo.accounts[mode];
  const fallbackName = clampString(fallbackUserName, 48, '我') || '我';
  const prevAuthorName = target.handle || (mode === 'alt' ? '吃瓜不吐籽儿_99' : fallbackName);

  if (typeof patch.handle === 'string') target.handle = clampString(patch.handle, 48, '');
  if (VALID_VERIFY_TYPES.has(patch.verifyType)) target.verifyType = patch.verifyType;
  if (typeof patch.verifyLabel === 'string') target.verifyLabel = clampString(patch.verifyLabel, 48, '');
  if (typeof patch.bio === 'string') target.bio = clampString(patch.bio, 180, '');
  if (patch.followers !== undefined) {
    target.followers = clampInt(patch.followers, 0, 9999999999, target.followers);
  }
  if (patch.following !== undefined) {
    target.following = clampInt(patch.following, 0, 9999999, target.following);
  }
  if (mode === 'main') {
    target.initializedFromPersona = true;
  }

  const nextAuthorName = target.handle || (mode === 'alt' ? '吃瓜不吐籽儿_99' : fallbackName);
  const nextAuthorHandle = `@${nextAuthorName.replace(/\s+/g, '')}`;
  const nextVerifyType = target.verifyType === 'none' ? 'passerby' : target.verifyType;
  const nextBadgeText = target.verifyLabel || (mode === 'alt' ? '吃瓜小号' : '我');

  for (const post of next.apps.weibo.posts) {
    if (post.isPlayerPost && (post.accountMode || 'main') === mode) {
      post.authorName = nextAuthorName;
      post.authorHandle = nextAuthorHandle;
      post.avatarText = nextAuthorName.slice(0, 1) || '我';
      post.verifyType = nextVerifyType;
      post.badgeText = nextBadgeText;
    }
    if (Array.isArray(post.comments)) {
      for (const c of post.comments) {
        if (!c || !c.isPlayerReply) continue;
        const matchesMode = c.accountMode
          ? c.accountMode === mode
          : (prevAuthorName && c.authorName === prevAuthorName);
        if (matchesMode) {
          c.authorName = nextAuthorName;
        }
      }
    }
  }
  return next;
}

export function togglePostLike(chatState, postId) {
  const next = normalizeChatState(chatState);
  const post = next.apps.weibo.posts.find((p) => p.id === postId);
  if (!post) return next;
  if (post.likedByMe) {
    post.likedByMe = false;
    post.likes = Math.max(0, clampInt(post.likes, 0, 999999999, 0) - 1);
  } else {
    post.likedByMe = true;
    post.likes = clampInt(post.likes, 0, 999999999, 0) + 1;
  }
  return next;
}

export function toggleCommentLike(chatState, { postId, commentId } = {}) {
  const next = normalizeChatState(chatState);
  const cleanPostId = clampString(postId, 64, '');
  const cleanCommentId = clampString(commentId, 64, '');
  if (!cleanPostId || !cleanCommentId) return next;
  const post = next.apps.weibo.posts.find((p) => p.id === cleanPostId);
  if (!post || !Array.isArray(post.comments)) return next;
  const comment = post.comments.find((c) => c && c.id === cleanCommentId);
  if (!comment) return next;
  if (comment.likedByMe) {
    comment.likedByMe = false;
    comment.likes = Math.max(0, clampInt(comment.likes, 0, 999999999, 0) - 1);
  } else {
    comment.likedByMe = true;
    comment.likes = clampInt(comment.likes, 0, 999999999, 0) + 1;
  }
  return next;
}

export function appendPlayerPost(chatState, { content, topicTag = '', accountMode = 'main', fallbackUserName = '我' } = {}) {
  const next = normalizeChatState(chatState);
  const cleanContent = clampString(content, 1200, '');
  if (!cleanContent) return { state: next, post: null };

  const mode = VALID_ACCOUNT_MODES.has(accountMode) ? accountMode : next.apps.weibo.activeAccount;
  const account = next.apps.weibo.accounts[mode];
  const authorName = account.handle || (mode === 'alt' ? '吃瓜不吐籽儿_99' : fallbackUserName);
  const normalizedTopic = topicTag
    ? (topicTag.startsWith('#') && topicTag.endsWith('#') ? topicTag : `#${topicTag.replace(/^#+|#+$/g, '')}#`)
    : '';

  const post = {
    id: `player_post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    authorName,
    authorHandle: `@${authorName.replace(/\s+/g, '')}`,
    avatarText: authorName.slice(0, 1) || '我',
    verifyType: account.verifyType === 'none' ? 'passerby' : account.verifyType,
    badgeText: account.verifyLabel || (mode === 'alt' ? '吃瓜小号' : '我'),
    createdAtLabel: '刚刚',
    topicTag: normalizedTopic,
    content: cleanContent,
    reposts: 0,
    commentsCount: 0,
    likes: 0,
    likedByMe: false,
    isPlayerPost: true,
    accountMode: mode,
    comments: [],
  };

  next.apps.weibo.posts = [post, ...next.apps.weibo.posts].slice(0, MAX_POSTS);
  return { state: next, post };
}

export function appendPlayerComment(
  chatState,
  {
    postId,
    content,
    accountMode = 'main',
    fallbackUserName = '我',
    replyToCommentId = '',
    replyToAuthor = '',
  } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanContent = clampString(content, 600, '');
  if (!cleanContent || !postId) return { state: next, comment: null, targetPost: null, targetComment: null };

  const targetPost = next.apps.weibo.posts.find((p) => p.id === postId);
  if (!targetPost) return { state: next, comment: null, targetPost: null, targetComment: null };

  if (!Array.isArray(targetPost.comments)) targetPost.comments = [];

  const cleanReplyId = clampString(replyToCommentId, 80, '');
  const targetComment = cleanReplyId
    ? targetPost.comments.find((c) => c && c.id === cleanReplyId) || null
    : null;
  const resolvedReplyAuthor = clampString(targetComment?.authorName || replyToAuthor, 48, '');
  const resolvedReplyId = clampString(targetComment?.id || cleanReplyId, 80, '');
  const resolvedReplySnippet = clampString(targetComment?.content || '', 240, '');

  let finalContent = cleanContent;
  if (resolvedReplyAuthor) {
    const lowerText = cleanContent.toLowerCase();
    const lowerTargetAt = `@${resolvedReplyAuthor.toLowerCase()}`;
    if (/^回复\s*@/i.test(cleanContent)) {
      finalContent = cleanContent;
    } else if (lowerText.startsWith(lowerTargetAt)) {
      const restAfterAt = cleanContent.slice(lowerTargetAt.length).replace(/^[\s:：,，]+/, '').trim();
      finalContent = restAfterAt
        ? clampString(`回复 @${resolvedReplyAuthor}：${restAfterAt}`, 600, '')
        : clampString(`回复 ${cleanContent}`, 600, '');
    } else {
      finalContent = clampString(`回复 @${resolvedReplyAuthor}：${cleanContent}`, 600, '');
    }
  }

  const mode = VALID_ACCOUNT_MODES.has(accountMode) ? accountMode : next.apps.weibo.activeAccount;
  const account = next.apps.weibo.accounts[mode];
  const authorName = account.handle || (mode === 'alt' ? '吃瓜不吐籽儿_99' : fallbackUserName);

  const comment = {
    id: `player_c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    authorName,
    badgeText: mode === 'alt' ? '小号' : (account.verifyLabel ? '本人' : '我'),
    content: finalContent,
    likes: 0,
    isPlayerReply: true,
    accountMode: mode,
    ...(resolvedReplyId ? { replyToCommentId: resolvedReplyId } : {}),
    ...(resolvedReplyAuthor ? { replyToAuthor: resolvedReplyAuthor } : {}),
    ...(resolvedReplySnippet ? { replyToSnippet: resolvedReplySnippet } : {}),
  };

  targetPost.comments.push(comment);
  targetPost.commentsCount = Math.max(
    clampInt(targetPost.commentsCount, 0, 99999999, 0) + 1,
    targetPost.comments.length
  );

  return { state: next, comment, targetPost, targetComment };
}

export function deleteWeiboPost(chatState, { postId = '' } = {}) {
  const next = normalizeChatState(chatState);
  const cleanId = clampString(postId, 80, '');
  if (!cleanId) return { state: next, deleted: false, deletedId: '' };
  const before = next.apps.weibo.posts.length;
  next.apps.weibo.posts = next.apps.weibo.posts.filter((p) => p.id !== cleanId);
  const deleted = next.apps.weibo.posts.length < before;
  return { state: next, deleted, deletedId: deleted ? cleanId : '' };
}

export function deleteWeiboComment(chatState, { postId = '', commentId = '' } = {}) {
  const next = normalizeChatState(chatState);
  const cleanPostId = clampString(postId, 80, '');
  const cleanCommentId = clampString(commentId, 80, '');
  if (!cleanPostId || !cleanCommentId) return { state: next, deleted: false };
  const post = next.apps.weibo.posts.find((p) => p.id === cleanPostId);
  if (!post || !Array.isArray(post.comments)) return { state: next, deleted: false };
  const before = post.comments.length;
  post.comments = post.comments.filter((c) => c && c.id !== cleanCommentId);
  const deleted = post.comments.length < before;
  if (deleted && post.commentsCount !== null) {
    post.commentsCount = Math.max(
      post.comments.length,
      Math.max(0, clampInt(post.commentsCount, 0, 999999999, 0) - 1)
    );
  }
  return { state: next, deleted };
}

export function clearUnreadCount(chatState) {
  const next = normalizeChatState(chatState);
  next.apps.weibo.unreadCount = 0;
  return next;
}

export function updateContactRelation(chatState, { contactId, accountMode, nextRelation } = {}) {
  const next = normalizeChatState(chatState);
  const mode = VALID_ACCOUNT_MODES.has(accountMode) ? accountMode : next.apps.weibo.activeAccount;
  if (!contactId || !VALID_RELATIONS.has(nextRelation)) {
    return { state: next, contact: null, prevRelation: null, nextRelation: null, actionDesc: '', verb: '' };
  }

  const list = next.apps.weibo.contacts[mode];
  const contact = list.find((item) => item.id === contactId);
  if (!contact) {
    return { state: next, contact: null, prevRelation: null, nextRelation: null, actionDesc: '', verb: '' };
  }

  const prevRelation = contact.relation;
  contact.relation = nextRelation;

  const wasFollowing = prevRelation === 'mutual' || prevRelation === 'following';
  const nowFollowing = nextRelation === 'mutual' || nextRelation === 'following';
  if (!wasFollowing && nowFollowing) {
    next.apps.weibo.accounts[mode].following = clampInt(
      next.apps.weibo.accounts[mode].following + 1,
      0,
      9999999,
      1
    );
  } else if (wasFollowing && !nowFollowing) {
    next.apps.weibo.accounts[mode].following = Math.max(
      0,
      clampInt(next.apps.weibo.accounts[mode].following, 0, 9999999, 0) - 1
    );
  }

  let verb = '调整了关注';
  if (prevRelation === 'follower' && nextRelation === 'mutual') {
    verb = '回关';
  } else if (wasFollowing && !nowFollowing) {
    verb = '取关';
  } else if (!wasFollowing && nowFollowing) {
    verb = '关注';
  }

  const actionDesc = mode === 'alt'
    ? (verb === '关注' ? `小号悄悄关注了 @${contact.name}` : `小号刚刚${verb}了 @${contact.name}`)
    : `大号刚刚${verb}了 @${contact.name}`;

  next.apps.weibo.recentRelationLog = clampString(actionDesc, 200, '');

  return {
    state: next,
    contact: deepClone(contact),
    prevRelation,
    nextRelation,
    actionDesc,
    verb,
  };
}

export function addManualContact(
  chatState,
  { accountMode, name, handle = '', verifyType = 'none', badgeText = '', bio = '', relationNote = '', relation = 'following', followers = 0 } = {}
) {
  const next = normalizeChatState(chatState);
  const mode = VALID_ACCOUNT_MODES.has(accountMode) ? accountMode : next.apps.weibo.activeAccount;
  const cleanName = clampString(name, 48, '');
  if (!cleanName) {
    return { state: next, contact: null, duplicated: false };
  }

  const cleanHandle = clampString(handle, 48, '');
  const normalizedHandle = cleanHandle
    ? (cleanHandle.startsWith('@') ? cleanHandle : `@${cleanHandle}`)
    : `@${cleanName.replace(/\s+/g, '')}`;
  const handleKey = normalizeHandleKey(normalizedHandle);
  const safeVerify = VALID_VERIFY_TYPES.has(verifyType) ? verifyType : 'none';
  const safeRelation = VALID_RELATIONS.has(relation) ? relation : 'following';

  const list = next.apps.weibo.contacts[mode];
  const existing = list.find(
    (c) => c.name === cleanName || (handleKey && normalizeHandleKey(c.handle) === handleKey)
  );

  if (existing) {
    const prevFollowing = existing.relation === 'mutual' || existing.relation === 'following';
    const nextFollowing = safeRelation === 'mutual' || safeRelation === 'following';
    if (cleanHandle) existing.handle = normalizedHandle;
    if (safeVerify !== 'none') existing.verifyType = safeVerify;
    if (badgeText) existing.badgeText = clampString(badgeText, 24, '');
    if (bio) existing.bio = clampString(bio, 180, '');
    if (relationNote) existing.relationNote = clampString(relationNote, 80, '');
    if (followers > 0) existing.followers = clampInt(followers, 0, 9999999999, existing.followers);
    existing.relation = safeRelation;
    if (!prevFollowing && nextFollowing) {
      next.apps.weibo.accounts[mode].following += 1;
    } else if (prevFollowing && !nextFollowing) {
      next.apps.weibo.accounts[mode].following = Math.max(0, next.apps.weibo.accounts[mode].following - 1);
    }
    return { state: next, contact: deepClone(existing), duplicated: true };
  }

  const contact = {
    id: `contact_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    handle: normalizedHandle,
    handleAuto: !cleanHandle,
    avatarText: cleanName.slice(0, 1) || '友',
    verifyType: safeVerify,
    badgeText: clampString(badgeText, 24, ''),
    bio: clampString(bio, 180, ''),
    relationNote: clampString(relationNote, 80, ''),
    followers: clampInt(followers, 0, 9999999999, 0),
    relation: safeRelation,
  };

  next.apps.weibo.contacts[mode] = [contact, ...list].slice(0, MAX_CONTACTS);
  if (safeRelation === 'mutual' || safeRelation === 'following') {
    next.apps.weibo.accounts[mode].following = clampInt(
      next.apps.weibo.accounts[mode].following + 1,
      0,
      9999999,
      1
    );
  }
  backfillIncompleteProfilesCrossApp(next);
  const enriched = next.apps.weibo.contacts[mode].find((c) => c.id === contact.id) || contact;
  return { state: next, contact: deepClone(enriched), duplicated: false };
}

/**
 * Cross-fills blank fields on name-only manual entries across Contacts, Weibo, X, and Facebook
 * whenever another app in the phone already holds verified profile details for that exact person.
 */
function backfillIncompleteProfilesCrossApp(chatState) {
  const apps = chatState?.apps;
  if (!isPlainObject(apps)) return;

  const dirList = Array.isArray(apps.contacts?.items) ? apps.contacts.items : [];
  const wbMain = Array.isArray(apps.weibo?.contacts?.main) ? apps.weibo.contacts.main : [];
  const xProfs = Array.isArray(apps.x?.profiles) ? apps.x.profiles : [];
  const fbPeople = Array.isArray(apps.facebook?.people) ? apps.facebook.people : [];
  const fbViewerId = apps.facebook?.viewer?.id || 'me';

  const isRealAsciiHandle = (h, name) => {
    const cleanH = String(h || '').trim();
    if (!cleanH.startsWith('@') || cleanH.length < 3) return false;
    if (/^@(?:x_[a-z0-9]{4,10}|(?:x_)?user_[a-z0-9]+)$/i.test(cleanH)) return false;
    const defH = `@${String(name || '').replace(/\s+/g, '')}`.toLowerCase();
    return cleanH.toLowerCase() !== defH && !/[\u4e00-\u9fff]/.test(cleanH);
  };

  for (const d of dirList) {
    if (!d || !d.name) continue;
    const key = d.name.trim().toLowerCase();
    const wbHit = wbMain.find((w) => w && w.name.trim().toLowerCase() === key);
    const xHit = xProfs.find((x) => x && x.name.trim().toLowerCase() === key);
    const fbHit = fbPeople.find((f) => f && f.id !== fbViewerId && f.name.trim().toLowerCase() === key);

    if (!d.handle) {
      if (xHit && isRealAsciiHandle(xHit.handle, xHit.name)) d.handle = xHit.handle;
      else if (wbHit && isRealAsciiHandle(wbHit.handle, wbHit.name)) d.handle = wbHit.handle;
    }
    if (!d.relation && wbHit?.relationNote) d.relation = wbHit.relationNote.slice(0, 80);
    if (!d.company && fbHit?.work) d.company = fbHit.work.slice(0, 80);
    else if (!d.company && wbHit?.badgeText && !d.relation) d.relation = wbHit.badgeText.slice(0, 80);
    if (!d.note) {
      const bioSrc = wbHit?.bio || fbHit?.bio || xHit?.bio || '';
      if (bioSrc) d.note = String(bioSrc).replace(/⟡[\s\S]*?⟡/g, '').trim().slice(0, 240);
    }

    // Reverse pre-fill: if Contacts already has details and Weibo/X/FB has a name-only stub
    if (wbHit) {
      if ((wbHit.handleAuto || !isRealAsciiHandle(wbHit.handle, wbHit.name)) && isRealAsciiHandle(d.handle, d.name)) {
        wbHit.handle = d.handle;
        wbHit.handleAuto = false;
      }
      if (!wbHit.relationNote && d.relation) wbHit.relationNote = d.relation.slice(0, 80);
      if (!wbHit.badgeText && d.company) wbHit.badgeText = d.company.slice(0, 24);
    }
    if (xHit) {
      if (!isRealAsciiHandle(xHit.handle, xHit.name) && isRealAsciiHandle(d.handle, d.name)) {
        xHit.handle = d.handle;
      }
    }
    if (fbHit) {
      if (!fbHit.work && d.company) fbHit.work = d.company.slice(0, 120);
    }
  }
}

function ensureIMessageContactRecord(imState, name, { contactId = '', directoryContacts = [] } = {}) {
  let contact = findIMessageContact(imState, { contactId, contactName: name });
  if (!contact) {
    const matchedDir = matchDirectoryContactItem(directoryContacts, { name });
    const directoryContactId = matchedDir?.id || '';
    const resolvedId = clampString(contactId, 80, '')
      || (directoryContactId ? `imc_dir_${directoryContactId}` : `imc_${stableContactHash(name)}_${Date.now().toString(36).slice(-4)}`);
    contact = {
      id: resolvedId,
      directoryContactId,
      name,
      aliases: [],
      time: 'Today',
      original: '',
      translation: '',
      unread: false,
      translatedMessageIds: [],
      profile: createFreshIMessageProfile(),
      memory: createFreshIMessageMemory(),
      messages: [],
    };
    imState.contacts.unshift(contact);
  }
  return contact;
}

function moveIMessageContactToFront(imState, nameOrId) {
  const idx = imState.contacts.findIndex((c) => c && (c.id === nameOrId || c.name === nameOrId));
  if (idx > 0) {
    const [item] = imState.contacts.splice(idx, 1);
    imState.contacts.unshift(item);
  }
  if (imState.contacts.length > MAX_IMESSAGE_CONTACTS) {
    imState.contacts = imState.contacts.slice(0, MAX_IMESSAGE_CONTACTS);
  }
}

function normalizeIMessageCompareText(text) {
  return String(text ?? '')
    .replace(/#cp:[A-Za-z0-9_-]+(?:\|[^\]]*)?(?=\]$)/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function mergeSingleIMessageChat(contact, incomingMessages, options = {}) {
  const commitPending = Boolean(options?.commitPending);
  const adoptedByCachedId = new Map();
  const absorbedIncomingIndices = new Set();
  const enrichedIncoming = incomingMessages.map((m) => ({ ...m }));

  for (let idx = 0; idx < enrichedIncoming.length; idx += 1) {
    const incoming = enrichedIncoming[idx];
    const incomingCmp = normalizeIMessageCompareText(incoming.original);
    if (!incomingCmp) continue;
    for (const cached of contact.messages) {
      if (
        cached.pending
        && !adoptedByCachedId.has(cached.id)
        && normalizeIMessageCompareText(cached.original) === incomingCmp
        && (cached.side === incoming.side || cached.side === 'me')
      ) {
        adoptedByCachedId.set(cached.id, incoming);
        absorbedIncomingIndices.add(idx);
        break;
      }
    }
  }

  const existingCommitted = contact.messages.filter((m) => !m.pending);
  const allPending = contact.messages.filter((m) => m.pending);
  const shouldCommitRemaining = Boolean(
    commitPending || enrichedIncoming.some((m) => m.side !== 'me')
  );

  // Merge existing committed history + pending player messages + incoming AI messages without losing history (cap 80).
  const merged = [];
  const seenIds = new Set();
  const seenSigs = new Set();
  const recentMeCmpTexts = new Set();

  const pushUnique = (msg, { checkRecentMeEcho = false } = {}) => {
    const defaultSender = contact.isGroup && Array.isArray(contact.members) && contact.members.length > 0
      ? contact.members[0]
      : contact.name;
    const clean = normalizeIMessageItem(msg, defaultSender, merged.length);
    if (!clean) return false;
    if (
      contact.isGroup
      && Array.isArray(contact.members)
      && contact.members.length > 0
      && clean.side === 'other'
      && clean.sender.toLowerCase() === contact.name.toLowerCase()
    ) {
      clean.sender = contact.members[0];
    }
    const cmpText = normalizeIMessageCompareText(clean.original);
    if (checkRecentMeEcho && clean.side === 'me' && cmpText && recentMeCmpTexts.has(cmpText)) {
      return false;
    }
    const qSig = clean.quote ? `${clean.quote.sender}:${clean.quote.text}` : '';
    const sig = `${clean.side}\u001f${clean.sender}\u001f${clean.time}\u001f${clean.original}\u001f${qSig}`;
    if (seenIds.has(clean.id) || seenSigs.has(sig)) return false;
    if (clean.quote && !clean.quote.messageId && clean.quote.text) {
      const needle = normalizeIMessageCompareText(clean.quote.text).slice(0, 28);
      const qWho = String(clean.quote.sender || '').trim().toLowerCase();
      const expectsMe = qWho === '我' || qWho === 'me' || qWho === 'self';
      if (needle.length >= 2) {
        for (let qi = merged.length - 1; qi >= 0; qi -= 1) {
          const prev = merged[qi];
          if (!prev || !prev.id) continue;
          if (expectsMe && prev.side !== 'me') continue;
          if (!expectsMe && qWho) {
            if (prev.side !== 'other') continue;
            if (String(prev.sender || '').trim().toLowerCase() !== qWho) continue;
          }
          const hay = normalizeIMessageCompareText(prev.original);
          if (hay && (hay.includes(needle) || needle.includes(hay))) {
            clean.quote = { ...clean.quote, messageId: prev.id };
            break;
          }
        }
      }
    }
    seenIds.add(clean.id);
    seenSigs.add(sig);
    if (clean.side === 'me' && cmpText) recentMeCmpTexts.add(cmpText);
    merged.push(clean);
    return true;
  };

  for (const m of existingCommitted) pushUnique(m);
  for (const m of allPending) {
    const matchedIncoming = adoptedByCachedId.get(m.id);
    if (matchedIncoming || shouldCommitRemaining) {
      pushUnique({
        ...m,
        translation: m.translation || clampString(matchedIncoming?.translation, 24000, ''),
        pending: false,
      });
    }
  }
  let added = 0;
  for (let idx = 0; idx < enrichedIncoming.length; idx += 1) {
    if (absorbedIncomingIndices.has(idx)) continue;
    const m = enrichedIncoming[idx];
    if (pushUnique({ ...m, pending: false }, { checkRecentMeEcho: shouldCommitRemaining })) {
      added += 1;
    }
  }
  if (!shouldCommitRemaining) {
    for (const m of allPending) {
      if (!adoptedByCachedId.has(m.id)) pushUnique(m);
    }
  }

  // Flip the most recent unsettled player money card when the other side sends a receipt
  for (const m of enrichedIncoming) {
    if (m.side === 'me') continue;
    const receipt = parseIMessageMoneyReceipt(m.original);
    if (!receipt.isReceipt) continue;
    let targetIdx = -1;
    for (let i = merged.length - 1; i >= 0; i -= 1) {
      const candidate = merged[i];
      if (candidate.side !== 'me') continue;
      if (candidate.moneyStatus === 'accepted' || candidate.moneyStatus === 'returned') continue;
      const money = parseIMessageMoneyContent(candidate.original);
      if (!money.isMoney) continue;
      if (targetIdx < 0) targetIdx = i;
      if (money.kind === receipt.kind) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx >= 0) {
      merged[targetIdx].moneyStatus = receipt.action;
    }
  }

  const safeCap = clampInt(
    options?.maxStoredMessages,
    80,
    HARD_MAX_IMESSAGE_PER_CONTACT,
    HARD_MAX_IMESSAGE_PER_CONTACT
  );
  contact.messages = merged.length > safeCap ? merged.slice(-safeCap) : merged;
  if (contact.messages.length > 0) {
    const last = contact.messages[contact.messages.length - 1];
    contact.time = last.time;
    contact.original = last.original;
    contact.translation = last.translation;
  }
  return added;
}

export function mergeIMessageUpdate(chatState, parsedOrBlocks, fingerprint = '', options = {}) {
  const next = normalizeChatState(chatState);
  const blocks = Array.isArray(parsedOrBlocks)
    ? parsedOrBlocks.filter(isPlainObject)
    : (isPlainObject(parsedOrBlocks) ? [parsedOrBlocks] : []);

  if (blocks.length === 0) {
    return { state: next, applied: false, addedMessages: 0, updatedContacts: 0 };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return { state: next, applied: false, addedMessages: 0, updatedContacts: 0 };
  }

  const im = next.apps.imessage;
  const dirContacts = next.apps.contacts?.items || [];
  const maxStoredMessages = clampInt(
    options?.maxStoredMessages,
    80,
    HARD_MAX_IMESSAGE_PER_CONTACT,
    HARD_MAX_IMESSAGE_PER_CONTACT
  );
  let addedMessages = 0;
  let updatedContacts = 0;

  for (const block of blocks) {
    if (block.page === 'home' && Array.isArray(block.items)) {
      const incomingOrder = [];
      for (const item of block.items) {
        if (!item?.name) continue;
        const contact = ensureIMessageContactRecord(im, item.name, { directoryContacts: dirContacts });
        incomingOrder.push(contact.id);

        const changed = contact.original !== item.original
          || contact.time !== item.time
          || contact.translation !== item.translation;
        const pendingMsgs = contact.messages.filter((m) => m.pending);
        const latestPending = pendingMsgs.length > 0 ? pendingMsgs[pendingMsgs.length - 1] : null;

        if (latestPending && latestPending.original === item.original) {
          for (const p of pendingMsgs) p.pending = false;
        }

        if (item.original && (changed || contact.messages.length === 0)) {
          const added = mergeSingleIMessageChat(
            contact,
            [
              {
                id: `preview_${contact.id}_${item.time}_${item.original.slice(0, 24)}`,
                sender: contact.name,
                side: 'other',
                time: item.time,
                original: item.original,
                translation: item.translation || '',
                pending: false,
              },
            ],
            { maxStoredMessages }
          );
          addedMessages += added;
        }
        contact.time = item.time || contact.time;
        contact.original = item.original || contact.original;
        contact.translation = item.translation ?? contact.translation;
        const viewingThisContact = Boolean(
          options.isOpen && options.activeScreen === 'imessage' && (im.activeContactId === contact.id || im.activeContact === contact.name)
        );
        contact.unread = viewingThisContact ? false : Boolean(item.unread);
        updatedContacts += 1;
      }

      if (incomingOrder.length > 0) {
        const ordered = [];
        for (const cid of incomingOrder) {
          const found = im.contacts.find((c) => c.id === cid);
          if (found && !ordered.includes(found)) ordered.push(found);
        }
        for (const c of im.contacts) {
          if (!ordered.includes(c)) ordered.push(c);
        }
        im.contacts = ordered.slice(0, MAX_IMESSAGE_CONTACTS);
      }
    } else if (block.page === 'chat' && block.contact) {
      const contact = ensureIMessageContactRecord(im, block.contact, {
        contactId: options?.targetContactId || '',
        directoryContacts: dirContacts,
      });
      const incoming = Array.isArray(block.messages) ? block.messages : [];
      const added = mergeSingleIMessageChat(contact, incoming, {
        commitPending: Boolean(options.commitPending),
        maxStoredMessages,
      });
      addedMessages += added;
      updatedContacts += 1;
      moveIMessageContactToFront(im, contact.id);

      const viewingThisContact = Boolean(
        options.isOpen && options.activeScreen === 'imessage' && (im.activeContactId === contact.id || im.activeContact === contact.name)
      );
      const hasIncomingOther = incoming.some((m) => m.side !== 'me');
      if (viewingThisContact) {
        contact.unread = false;
      } else if (added > 0 && hasIncomingOther) {
        contact.unread = true;
      }
    }
  }

  im.unreadCount = im.contacts.filter((c) => c.unread).length;
  im.lastError = null;

  if (cleanFingerprint) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: true,
    addedMessages,
    updatedContacts,
  };
}

export function selectIMessageContact(chatState, contactNameOrPayload) {
  const next = normalizeChatState(chatState);
  const contactId = isPlainObject(contactNameOrPayload) ? clampString(contactNameOrPayload.contactId, 80, '') : '';
  const rawName = isPlainObject(contactNameOrPayload)
    ? clampString(contactNameOrPayload.contactName ?? contactNameOrPayload.name, 48, '')
    : clampString(contactNameOrPayload, 48, '');
  if (!contactId && !rawName) {
    next.apps.imessage.activeContact = '';
    next.apps.imessage.activeContactId = '';
  } else {
    const contact = findIMessageContact(next.apps.imessage, { contactId, contactName: rawName });
    if (contact) {
      contact.unread = false;
      next.apps.imessage.activeContact = contact.name;
      next.apps.imessage.activeContactId = contact.id;
    } else {
      next.apps.imessage.activeContact = rawName;
      next.apps.imessage.activeContactId = contactId;
    }
  }
  next.apps.imessage.unreadCount = next.apps.imessage.contacts.filter((c) => c.unread).length;
  return next;
}

export function setIMessageFilter(chatState, filter) {
  const next = normalizeChatState(chatState);
  next.apps.imessage.filter = VALID_IMESSAGE_FILTERS.has(filter) ? filter : 'all';
  return next;
}

export function markAllIMessageRead(chatState) {
  const next = normalizeChatState(chatState);
  for (const contact of next.apps.imessage.contacts) {
    contact.unread = false;
  }
  next.apps.imessage.unreadCount = 0;
  return next;
}

export function resolveIMessageMoney(
  chatState,
  { contactName = '', messageId = '', action = '', fallbackUserName = '我' } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanContact = clampString(contactName, 48, '');
  const cleanMsgId = clampString(messageId, 80, '');
  const cleanAction = String(action || '').trim().toLowerCase();
  const resolvedAction = (cleanAction === 'accept' || cleanAction === 'accepted')
    ? 'accepted'
    : ((cleanAction === 'return' || cleanAction === 'returned') ? 'returned' : '');

  if (!cleanContact || !cleanMsgId || !resolvedAction) {
    return { state: next, updated: false, status: '' };
  }

  const contact = findIMessageContact(next.apps.imessage, { contactName: cleanContact });
  if (!contact || !Array.isArray(contact.messages)) {
    return { state: next, updated: false, status: '' };
  }

  const targetMsg = contact.messages.find((m) => m.id === cleanMsgId);
  if (!targetMsg) {
    return { state: next, updated: false, status: '' };
  }

  const parsedMoney = parseIMessageMoneyContent(targetMsg.original);
  if (!parsedMoney.isMoney) {
    return { state: next, updated: false, status: '' };
  }

  if (targetMsg.moneyStatus === 'accepted' || targetMsg.moneyStatus === 'returned') {
    return { state: next, updated: false, status: targetMsg.moneyStatus };
  }

  targetMsg.moneyStatus = resolvedAction;

  const receiptText = resolvedAction === 'returned'
    ? `[已退回｜${parsedMoney.displayAmount}]`
    : (parsedMoney.kind === 'redpacket'
      ? `[已领红包｜${parsedMoney.displayAmount}]`
      : `[已收款｜${parsedMoney.displayAmount}]`);

  const receiptMsg = {
    id: `im_rcpt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sender: clampString(fallbackUserName, 48, '我') || '我',
    side: 'me',
    time: 'Now',
    original: receiptText,
    translation: '',
    imageUrl: '',
    moneyStatus: '',
    pending: false,
  };

  contact.messages.push(receiptMsg);
  if (contact.messages.length > HARD_MAX_IMESSAGE_PER_CONTACT) {
    contact.messages = contact.messages.slice(-HARD_MAX_IMESSAGE_PER_CONTACT);
  }
  contact.time = 'Now';
  contact.original = receiptText;
  contact.translation = '';
  contact.unread = false;
  next.apps.imessage.unreadCount = next.apps.imessage.contacts.filter((c) => c.unread).length;

  return { state: next, updated: true, status: resolvedAction };
}

export function createIMessageContact(chatState, { name, contactId = '' } = {}) {
  const next = normalizeChatState(chatState);
  const cleanName = clampString(name, 48, '');
  if (!cleanName) return { state: next, contact: null, created: false };

  let existing = findIMessageContact(next.apps.imessage, { contactId, contactName: cleanName });
  const created = !existing;
  if (!existing) {
    existing = ensureIMessageContactRecord(next.apps.imessage, cleanName, {
      contactId,
      directoryContacts: next.apps.contacts?.items || [],
    });
  }
  existing.unread = false;
  moveIMessageContactToFront(next.apps.imessage, existing.id);
  next.apps.imessage.activeContact = existing.name;
  next.apps.imessage.activeContactId = existing.id;
  next.apps.imessage.unreadCount = next.apps.imessage.contacts.filter((c) => c.unread).length;
  return { state: next, contact: deepClone(existing), created };
}

export function createIMessageGroup(
  chatState,
  { name = '', members = [], fallbackUserName = '我' } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanMembers = sanitizeGroupMemberNames(members, [fallbackUserName]);
  if (cleanMembers.length < 2) {
    return {
      state: next,
      contact: null,
      created: false,
      error: '群聊至少需要选择或输入 2 位成员',
    };
  }

  const im = next.apps.imessage;
  const customTitle = clampString(name, 48, '');
  let baseTitle = customTitle || buildDefaultGroupTitle(cleanMembers);

  const memberSig = [...cleanMembers].map((m) => m.toLowerCase()).sort().join('|');
  let existing = customTitle
    ? im.contacts.find((c) => c && c.isGroup && c.name.toLowerCase() === customTitle.toLowerCase())
    : im.contacts.find((c) => {
        if (!c || !c.isGroup || !Array.isArray(c.members)) return false;
        const sig = [...c.members].map((m) => m.toLowerCase()).sort().join('|');
        return sig === memberSig;
      });

  // Avoid colliding with an existing 1-on-1 contact that shares the exact same name
  if (!existing && im.contacts.some((c) => c && !c.isGroup && c.name.toLowerCase() === baseTitle.toLowerCase())) {
    baseTitle = clampString(`${baseTitle} (群聊)`, 48, baseTitle);
  }

  let created = false;
  if (!existing) {
    created = true;
    const groupId = `img_${stableContactHash(`${baseTitle}::${memberSig}`)}_${Date.now().toString(36).slice(-4)}`;
    existing = {
      id: groupId,
      directoryContactId: '',
      name: baseTitle,
      isGroup: true,
      members: cleanMembers,
      aliases: [],
      time: '刚刚',
      original: '',
      translation: '',
      unread: false,
      translatedMessageIds: [],
      profile: createFreshIMessageProfile(),
      memory: createFreshIMessageMemory(),
      messages: [],
    };
    im.contacts.unshift(existing);
  } else {
    const mergedMembers = sanitizeGroupMemberNames([...existing.members, ...cleanMembers], [fallbackUserName]);
    if (mergedMembers.length >= 2) existing.members = mergedMembers;
  }

  existing.unread = false;
  moveIMessageContactToFront(im, existing.id);
  im.activeContact = existing.name;
  im.activeContactId = existing.id;
  im.unreadCount = im.contacts.filter((c) => c.unread).length;
  return { state: next, contact: deepClone(existing), created, error: null };
}

export function updateIMessageGroupMembers(
  chatState,
  {
    contactId = '',
    contactName = '',
    members = null,
    addMembers = [],
    removeMember = '',
    fallbackUserName = '我',
  } = {}
) {
  const next = normalizeChatState(chatState);
  const im = next.apps.imessage;
  const target = findIMessageContact(im, { contactId, contactName });
  if (!target || !target.isGroup) {
    return { state: next, updated: false, contact: null, error: '未找到对应的群聊会话' };
  }

  let nextMembers = Array.isArray(members)
    ? sanitizeGroupMemberNames(members, [fallbackUserName])
    : sanitizeGroupMemberNames([...(target.members || []), ...(Array.isArray(addMembers) ? addMembers : [])], [fallbackUserName]);

  const cleanRemove = clampString(removeMember, 48, '').toLowerCase();
  if (cleanRemove) {
    nextMembers = nextMembers.filter((m) => m.toLowerCase() !== cleanRemove);
  }

  if (nextMembers.length < 2) {
    return {
      state: next,
      updated: false,
      contact: deepClone(target),
      error: '群聊至少需保留 2 位成员',
    };
  }

  const prevAutoTitle = buildDefaultGroupTitle(target.members || []);
  const wasUsingAutoTitle = target.name === prevAutoTitle;
  target.members = nextMembers;
  if (wasUsingAutoTitle) {
    const candidateAuto = buildDefaultGroupTitle(nextMembers);
    const collides = im.contacts.some((c) => c.id !== target.id && c.name.toLowerCase() === candidateAuto.toLowerCase());
    if (!collides) {
      target.name = candidateAuto;
      if (im.activeContactId === target.id) {
        im.activeContact = target.name;
      }
    }
  }

  return { state: next, updated: true, contact: deepClone(target), error: null };
}

export function toggleIMessageTranslation(chatState, { contactId = '', contactName, messageId } = {}) {
  const next = normalizeChatState(chatState);
  const cleanContact = clampString(contactName, 48, next.apps.imessage.activeContact);
  const cleanId = clampString(messageId, 80, '');
  if ((!contactId && !cleanContact) || !cleanId) return next;

  const contact = findIMessageContact(next.apps.imessage, { contactId, contactName: cleanContact });
  if (!contact) return next;

  const idx = contact.translatedMessageIds.indexOf(cleanId);
  if (idx >= 0) {
    contact.translatedMessageIds.splice(idx, 1);
  } else {
    contact.translatedMessageIds.push(cleanId);
  }
  return next;
}

export function resetAllIMessageTranslations(chatState) {
  const next = normalizeChatState(chatState);
  for (const contact of next.apps.imessage.contacts) {
    contact.translatedMessageIds = [];
  }
  return next;
}

/**
 * Batch-deletes selected iMessage bubbles/cards from a conversation while preserving
 * preview state, translation toggles, and incremental memory summarization anchors.
 */
export function deleteIMessageMessages(
  chatState,
  { contactId = '', contactName = '', messageIds = [] } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanContact = clampString(contactName, 48, next.apps.imessage.activeContact);
  if (!contactId && !cleanContact) {
    return { state: next, deletedCount: 0, remainingCount: 0, contact: null };
  }
  const contact = findIMessageContact(next.apps.imessage, { contactId, contactName: cleanContact });
  const idSet = new Set(
    (Array.isArray(messageIds) ? messageIds : [])
      .map((id) => clampString(id, 80, ''))
      .filter(Boolean)
  );
  if (!contact || idSet.size === 0 || !Array.isArray(contact.messages) || contact.messages.length === 0) {
    return {
      state: next,
      deletedCount: 0,
      remainingCount: contact?.messages?.length || 0,
      contact: contact ? deepClone(contact) : null,
    };
  }

  // Safely reconcile `memory.lastSummarizedMsgId` and `memory.lastSummarizedCount`
  const oldCommitted = contact.messages.filter((m) => m && !m.pending);
  const oldAnchorId = String(contact.memory?.lastSummarizedMsgId || '').trim();
  let oldAnchorIdx = oldAnchorId ? oldCommitted.findIndex((m) => m.id === oldAnchorId) : -1;
  if (oldAnchorIdx < 0) {
    const prevCount = Number(contact.memory?.lastSummarizedCount || 0);
    if (Number.isFinite(prevCount) && prevCount > 0) {
      oldAnchorIdx = Math.min(oldCommitted.length, Math.round(prevCount)) - 1;
    }
  }
  let survivingAnchorId = '';
  let survivingSummarizedCount = 0;
  if (oldAnchorIdx >= 0) {
    for (let i = 0; i <= oldAnchorIdx && i < oldCommitted.length; i += 1) {
      const cm = oldCommitted[i];
      if (cm && !idSet.has(cm.id)) {
        survivingAnchorId = cm.id;
        survivingSummarizedCount += 1;
      }
    }
  }

  const beforeLen = contact.messages.length;
  contact.messages = contact.messages.filter((m) => m && !idSet.has(m.id));
  const deletedCount = beforeLen - contact.messages.length;

  if (deletedCount > 0) {
    contact.translatedMessageIds = (Array.isArray(contact.translatedMessageIds) ? contact.translatedMessageIds : [])
      .filter((id) => !idSet.has(id));
    if (contact.memory) {
      contact.memory.lastSummarizedMsgId = survivingAnchorId;
      contact.memory.lastSummarizedCount = survivingSummarizedCount;
    }
    const last = contact.messages.length > 0 ? contact.messages[contact.messages.length - 1] : null;
    if (last) {
      contact.time = last.time || contact.time;
      contact.original = last.original || '';
      contact.translation = last.translation || '';
    } else {
      contact.original = '';
      contact.translation = '';
    }
  }

  return {
    state: next,
    deletedCount,
    remainingCount: contact.messages.length,
    contact: deepClone(contact),
  };
}

export function appendPendingIMessage(
  chatState,
  { contactId = '', contactName, parts = [], isFaceTime = false, fallbackUserName = '我', maxStoredMessages = HARD_MAX_IMESSAGE_PER_CONTACT } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanContact = clampString(contactName, 48, next.apps.imessage.activeContact);
  if (!contactId && !cleanContact) return { state: next, messages: [], contact: null };

  const normalizedParts = (Array.isArray(parts) ? parts : [])
    .map((p) => {
      if (typeof p === 'string') {
        const rawText = clampString(p, 24000, '');
        if (!rawText) return null;
        const qPre = parseIMessageQuotePrefix(rawText);
        return {
          text: qPre.hasQuote ? qPre.body : rawText,
          imageUrl: '',
          quote: qPre.hasQuote ? qPre.quote : null,
        };
      }
      if (isPlainObject(p)) {
        const imageUrl = sanitizeIMessageImageUrl(p.imageUrl);
        const rawText = clampString(p.text ?? p.original ?? '', 24000, '') || (imageUrl ? '[图片：分享了一张照片]' : '');
        if (!rawText) return null;
        const qPre = parseIMessageQuotePrefix(rawText);
        const quote = normalizeIMessageQuote(p.quote) || (qPre.hasQuote ? qPre.quote : null);
        return {
          text: qPre.hasQuote ? qPre.body : rawText,
          imageUrl,
          quote,
        };
      }
      return null;
    })
    .filter(Boolean);

  if (normalizedParts.length === 0 && !isFaceTime) {
    return { state: next, messages: [], contact: null };
  }

  const contact = ensureIMessageContactRecord(next.apps.imessage, cleanContact, {
    contactId,
    directoryContacts: next.apps.contacts?.items || [],
  });
  const nowLabel = 'Now';
  const appended = [];

  for (let i = 0; i < normalizedParts.length; i += 1) {
    const parsedMoney = parseIMessageMoneyContent(normalizedParts[i].text);
    const msg = {
      id: `local_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      sender: fallbackUserName || '我',
      side: 'me',
      time: nowLabel,
      original: normalizedParts[i].text,
      translation: '',
      imageUrl: normalizedParts[i].imageUrl,
      moneyStatus: parsedMoney.isMoney ? (parsedMoney.inlineStatus || 'pending') : '',
      ...(normalizedParts[i].quote ? { quote: normalizedParts[i].quote } : {}),
      pending: true,
    };
    contact.messages.push(msg);
    appended.push(msg);
  }

  if (isFaceTime && normalizedParts.length === 0) {
    const ftMsg = {
      id: `local_ft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: fallbackUserName || '我',
      side: 'me',
      time: nowLabel,
      original: `发起了对 ${contact.name} 的 FaceTime`,
      translation: '',
      imageUrl: '',
      pending: true,
    };
    contact.messages.push(ftMsg);
    appended.push(ftMsg);
  }

  const safeCap = clampInt(maxStoredMessages, 80, HARD_MAX_IMESSAGE_PER_CONTACT, HARD_MAX_IMESSAGE_PER_CONTACT);
  if (contact.messages.length > safeCap) {
    contact.messages = contact.messages.slice(-safeCap);
  }
  const last = contact.messages[contact.messages.length - 1];
  if (last) {
    contact.time = last.time;
    contact.original = last.original;
    contact.translation = last.translation;
  }
  contact.unread = false;
  moveIMessageContactToFront(next.apps.imessage, contact.id);
  next.apps.imessage.activeContact = contact.name;
  next.apps.imessage.activeContactId = contact.id;
  next.apps.imessage.unreadCount = next.apps.imessage.contacts.filter((c) => c.unread).length;

  return { state: next, messages: deepClone(appended), contact: deepClone(contact) };
}

/**
 * Returns committed (`!m.pending`) messages since the last memory summary anchor.
 */
export function getIMessageUnsummarizedMessages(contact, { fullResummarize = false } = {}) {
  const committed = (Array.isArray(contact?.messages) ? contact.messages : []).filter((m) => m && !m.pending);
  if (committed.length === 0) {
    return { committedMessages: [], unsummarizedMessages: [], lastMsgId: '' };
  }
  const lastMsgId = committed[committed.length - 1].id;
  if (fullResummarize) {
    return { committedMessages: committed, unsummarizedMessages: committed, lastMsgId };
  }
  const anchorId = String(contact?.memory?.lastSummarizedMsgId || '').trim();
  if (anchorId) {
    const idx = committed.findIndex((m) => m.id === anchorId);
    if (idx >= 0) {
      return {
        committedMessages: committed,
        unsummarizedMessages: committed.slice(idx + 1),
        lastMsgId,
      };
    }
  }
  const prevCount = Number(contact?.memory?.lastSummarizedCount || 0);
  if (Number.isFinite(prevCount) && prevCount > 0 && prevCount <= committed.length) {
    return {
      committedMessages: committed,
      unsummarizedMessages: committed.slice(prevCount),
      lastMsgId,
    };
  }
  return { committedMessages: committed, unsummarizedMessages: committed, lastMsgId };
}

/**
 * Renames an iMessage contact while keeping its stable `id`, full message history,
 * online persona `profile`, and internal `memory` intact. Also records old name in `aliases`.
 */
export function renameIMessageContact(
  chatState,
  { contactId = '', oldName = '', newName = '', directoryContactId = '' } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanNew = clampString(newName, 48, '');
  if (!cleanNew) return { state: next, updated: false, contact: null };

  const im = next.apps.imessage;
  const target = findIMessageContact(im, { contactId, contactName: oldName, directoryContactId });
  if (!target) return { state: next, updated: false, contact: null };

  const duplicateOther = im.contacts.find(
    (c) => c.id !== target.id && c.name.toLowerCase() === cleanNew.toLowerCase()
  );
  if (duplicateOther) {
    return { state: next, updated: false, contact: deepClone(target), error: '已存在同名会话联系人' };
  }

  const prevName = target.name;
  const isGroupTarget = Boolean(target.isGroup);
  const directoryItems = next.apps.contacts.items;
  const linkedId = !isGroupTarget ? (target.directoryContactId || directoryContactId) : '';
  const directoryItem = !isGroupTarget
    ? (linkedId
      ? directoryItems.find((item) => item.id === linkedId)
      : directoryItems.find((item) => item.name.toLowerCase() === prevName.toLowerCase()))
    : null;
  if (directoryItem && directoryItems.some(
    (item) => item.id !== directoryItem.id && item.name.toLowerCase() === cleanNew.toLowerCase()
  )) {
    return { state: next, updated: false, contact: deepClone(target), error: '通讯录里已存在同名联系人' };
  }
  if (prevName && prevName.toLowerCase() !== cleanNew.toLowerCase()) {
    const aliasSet = new Set(target.aliases.map((a) => a.toLowerCase()));
    if (!aliasSet.has(prevName.toLowerCase())) {
      target.aliases = [prevName, ...target.aliases].slice(0, 16);
    }
  }
  target.aliases = target.aliases.filter((a) => a.toLowerCase() !== cleanNew.toLowerCase());
  target.name = cleanNew;
  if (!isGroupTarget && directoryContactId && !target.directoryContactId) {
    target.directoryContactId = clampString(directoryContactId, 80, '');
  }
  if (!isGroupTarget) {
    for (const msg of target.messages) {
      if (msg.side === 'other' && (!msg.sender || msg.sender === prevName)) {
        msg.sender = cleanNew;
      }
      if (msg.quote && msg.quote.sender === prevName) {
        msg.quote.sender = cleanNew;
      }
    }
    // Sync renamed person across any group chats they belong to
    for (const conv of im.contacts) {
      if (!conv || !conv.isGroup) continue;
      if (Array.isArray(conv.members)) {
        conv.members = conv.members.map((m) => (m.toLowerCase() === prevName.toLowerCase() ? cleanNew : m));
      }
      for (const gm of conv.messages || []) {
        if (gm.side === 'other' && gm.sender && gm.sender.toLowerCase() === prevName.toLowerCase()) {
          gm.sender = cleanNew;
        }
        if (gm.quote && gm.quote.sender && gm.quote.sender.toLowerCase() === prevName.toLowerCase()) {
          gm.quote.sender = cleanNew;
        }
      }
    }
  }
  if (im.activeContactId === target.id || im.activeContact === prevName) {
    im.activeContact = cleanNew;
    im.activeContactId = target.id;
  }

  if (directoryItem && directoryItem.name !== cleanNew) {
    directoryItem.name = cleanNew;
    directoryItem.avatarText = ([...cleanNew][0] || '友').toUpperCase();
  }

  return { state: next, updated: true, contact: deepClone(target) };
}

export function saveIMessageContactProfile(
  chatState,
  { contactId = '', contactName = '', content = '', revisionPrompt = '', now = Date.now() } = {}
) {
  const next = normalizeChatState(chatState);
  const im = next.apps.imessage;
  let contact = findIMessageContact(im, { contactId, contactName });
  if (!contact && contactName) {
    contact = ensureIMessageContactRecord(im, clampString(contactName, 48, ''), {
      contactId,
      directoryContacts: next.apps.contacts?.items || [],
    });
  }
  if (!contact) return { state: next, saved: false, profile: null };

  const cleanContent = typeof content === 'string' ? content.trim().slice(0, 8000) : '';
  const prevVersion = Number(contact.profile?.version || 0);
  contact.profile = {
    status: cleanContent ? 'ready' : 'empty',
    content: cleanContent,
    revisionPrompt: clampString(revisionPrompt, 600, contact.profile?.revisionPrompt || ''),
    version: cleanContent ? prevVersion + 1 : 0,
    updatedAt: cleanContent ? Math.floor(Number(now) || Date.now()) : 0,
  };
  return { state: next, saved: true, profile: deepClone(contact.profile), contact: deepClone(contact) };
}

export function saveIMessageRelationshipStatus(
  chatState,
  { contactId = '', contactName = '', relationshipStatus = '', now = Date.now() } = {}
) {
  const next = normalizeChatState(chatState);
  const contact = findIMessageContact(next.apps.imessage, { contactId, contactName });
  if (!contact) return { state: next, saved: false };
  contact.memory.relationshipStatus = clampString(relationshipStatus, 500, '');
  contact.memory.updatedAt = Math.floor(Number(now) || Date.now());
  return { state: next, saved: true, memory: deepClone(contact.memory) };
}

export function upsertIMessageMemoryEntry(
  chatState,
  { contactId = '', contactName = '', entryId = '', tag = '', content = '', now = Date.now() } = {}
) {
  const next = normalizeChatState(chatState);
  let contact = findIMessageContact(next.apps.imessage, { contactId, contactName });
  if (!contact && contactName) {
    contact = ensureIMessageContactRecord(next.apps.imessage, clampString(contactName, 48, ''), {
      contactId,
      directoryContacts: next.apps.contacts?.items || [],
    });
  }
  if (!contact) return { state: next, saved: false, entry: null };

  const cleanContent = clampString(content, 800, '');
  if (!cleanContent) return { state: next, saved: false, entry: null };
  const cleanTag = clampString(tag, 40, '');
  const ts = Math.floor(Number(now) || Date.now());
  const cleanId = clampString(entryId, 64, '');

  let target = cleanId ? contact.memory.longTermEntries.find((e) => e.id === cleanId) : null;
  if (target) {
    target.tag = cleanTag;
    target.content = cleanContent;
    target.updatedAt = ts;
  } else {
    target = {
      id: cleanId || `imm_ltm_${ts.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      tag: cleanTag,
      content: cleanContent,
      createdAt: ts,
      updatedAt: ts,
    };
    contact.memory.longTermEntries.push(target);
    if (contact.memory.longTermEntries.length > MAX_IMESSAGE_MEMORY_ENTRIES) {
      contact.memory.longTermEntries = contact.memory.longTermEntries.slice(-MAX_IMESSAGE_MEMORY_ENTRIES);
    }
  }
  contact.memory.updatedAt = ts;
  return { state: next, saved: true, entry: deepClone(target), memory: deepClone(contact.memory) };
}

export function deleteIMessageMemoryEntry(
  chatState,
  { contactId = '', contactName = '', entryId = '', now = Date.now() } = {}
) {
  const next = normalizeChatState(chatState);
  const contact = findIMessageContact(next.apps.imessage, { contactId, contactName });
  const cleanId = clampString(entryId, 64, '');
  if (!contact || !cleanId) return { state: next, deleted: false };
  const before = contact.memory.longTermEntries.length;
  contact.memory.longTermEntries = contact.memory.longTermEntries.filter((e) => e.id !== cleanId);
  const deleted = contact.memory.longTermEntries.length < before;
  if (deleted) contact.memory.updatedAt = Math.floor(Number(now) || Date.now());
  return { state: next, deleted, memory: deepClone(contact.memory) };
}

export function upsertIMessageOpenMatter(
  chatState,
  { contactId = '', contactName = '', matterId = '', text = '', done = undefined, now = Date.now() } = {}
) {
  const next = normalizeChatState(chatState);
  let contact = findIMessageContact(next.apps.imessage, { contactId, contactName });
  if (!contact && contactName) {
    contact = ensureIMessageContactRecord(next.apps.imessage, clampString(contactName, 48, ''), {
      contactId,
      directoryContacts: next.apps.contacts?.items || [],
    });
  }
  if (!contact) return { state: next, saved: false, matter: null };

  const ts = Math.floor(Number(now) || Date.now());
  const cleanId = clampString(matterId, 64, '');
  let target = cleanId ? contact.memory.openMatters.find((m) => m.id === cleanId) : null;

  if (target) {
    const cleanText = clampString(text, 400, '');
    if (cleanText) target.text = cleanText;
    if (typeof done === 'boolean') target.done = done;
    target.updatedAt = ts;
  } else {
    const cleanText = clampString(text, 400, '');
    if (!cleanText) return { state: next, saved: false, matter: null };
    target = {
      id: cleanId || `imm_todo_${ts.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      text: cleanText,
      done: done === true,
      updatedAt: ts,
    };
    contact.memory.openMatters.push(target);
    if (contact.memory.openMatters.length > MAX_IMESSAGE_OPEN_MATTERS) {
      contact.memory.openMatters = contact.memory.openMatters.slice(-MAX_IMESSAGE_OPEN_MATTERS);
    }
  }
  contact.memory.updatedAt = ts;
  return { state: next, saved: true, matter: deepClone(target), memory: deepClone(contact.memory) };
}

export function deleteIMessageOpenMatter(
  chatState,
  { contactId = '', contactName = '', matterId = '', now = Date.now() } = {}
) {
  const next = normalizeChatState(chatState);
  const contact = findIMessageContact(next.apps.imessage, { contactId, contactName });
  const cleanId = clampString(matterId, 64, '');
  if (!contact || !cleanId) return { state: next, deleted: false };
  const before = contact.memory.openMatters.length;
  contact.memory.openMatters = contact.memory.openMatters.filter((m) => m.id !== cleanId);
  const deleted = contact.memory.openMatters.length < before;
  if (deleted) contact.memory.updatedAt = Math.floor(Number(now) || Date.now());
  return { state: next, deleted, memory: deepClone(contact.memory) };
}

function matchIndexedTarget(items, rawTarget, textField = 'content', prefixChar = 'M') {
  const target = String(rawTarget || '').trim();
  if (!target || !Array.isArray(items) || items.length === 0) return -1;
  // Match `id=...` or direct id
  const idClean = target.replace(/^id=/i, '').trim();
  const byId = items.findIndex((it) => it && it.id === idClean);
  if (byId >= 0) return byId;
  // Match `[M1]` / `M1` / `1`
  const idxRe = new RegExp(`^\\[?${prefixChar}?(\\d{1,4})(?:\\|[^\\]]*)?\\]?$`, 'i');
  const m = idxRe.exec(target);
  if (m) {
    const oneBased = Number(m[1]);
    if (oneBased >= 1 && oneBased <= items.length) return oneBased - 1;
  }
  // Substring match fallback (for resolving open matters by keyword)
  const lower = target.toLowerCase();
  return items.findIndex((it) => it && String(it[textField] || '').toLowerCase().includes(lower));
}

export function applyIMessageMemorySummaryUpdate(
  chatState,
  {
    contactId = '',
    contactName = '',
    parsedUpdate = null,
    summarizedThroughMsgId = '',
    summarizedCount = 0,
    replaceAll = false,
    now = Date.now(),
  } = {}
) {
  const next = normalizeChatState(chatState);
  const contact = findIMessageContact(next.apps.imessage, { contactId, contactName });
  if (!contact || !isPlainObject(parsedUpdate)) {
    return { state: next, applied: false, addedEntries: 0, addedMatters: 0 };
  }

  const ts = Math.floor(Number(now) || Date.now());
  const mem = contact.memory;

  if (replaceAll) {
    mem.longTermEntries = [];
    mem.openMatters = [];
  }

  if (parsedUpdate.relationshipStatus) {
    mem.relationshipStatus = clampString(parsedUpdate.relationshipStatus, 500, mem.relationshipStatus);
  }

  // Deletions & updates on existing longTermEntries (resolve indices before mutating array length)
  if (Array.isArray(parsedUpdate.updatedMemories)) {
    for (const upd of parsedUpdate.updatedMemories) {
      const idx = matchIndexedTarget(mem.longTermEntries, upd?.target, 'content', 'M');
      if (idx >= 0 && upd?.content) {
        mem.longTermEntries[idx].content = clampString(upd.content, 800, mem.longTermEntries[idx].content);
        mem.longTermEntries[idx].updatedAt = ts;
      } else if (upd?.content) {
        mem.longTermEntries.push({
          id: `imm_ltm_${ts.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          tag: '',
          content: clampString(upd.content, 800, ''),
          createdAt: ts,
          updatedAt: ts,
        });
      }
    }
  }

  if (Array.isArray(parsedUpdate.deletedMemories) && parsedUpdate.deletedMemories.length > 0) {
    const idsToDelete = new Set();
    for (const delTarget of parsedUpdate.deletedMemories) {
      const idx = matchIndexedTarget(mem.longTermEntries, delTarget, 'content', 'M');
      if (idx >= 0 && mem.longTermEntries[idx]?.id) idsToDelete.add(mem.longTermEntries[idx].id);
    }
    if (idsToDelete.size > 0) {
      mem.longTermEntries = mem.longTermEntries.filter((e) => !idsToDelete.has(e.id));
    }
  }

  let addedEntries = 0;
  const existingContentSet = new Set(mem.longTermEntries.map((e) => e.content.toLowerCase()));
  if (Array.isArray(parsedUpdate.addedMemories)) {
    for (let i = 0; i < parsedUpdate.addedMemories.length; i += 1) {
      const item = parsedUpdate.addedMemories[i];
      const content = clampString(item?.content, 800, '');
      if (!content || existingContentSet.has(content.toLowerCase())) continue;
      existingContentSet.add(content.toLowerCase());
      mem.longTermEntries.push({
        id: `imm_ltm_${ts.toString(36)}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        tag: clampString(item?.tag, 40, ''),
        content,
        createdAt: ts,
        updatedAt: ts,
      });
      addedEntries += 1;
    }
  }
  if (mem.longTermEntries.length > MAX_IMESSAGE_MEMORY_ENTRIES) {
    mem.longTermEntries = mem.longTermEntries.slice(-MAX_IMESSAGE_MEMORY_ENTRIES);
  }

  if (Array.isArray(parsedUpdate.resolvedMatters)) {
    for (const resTarget of parsedUpdate.resolvedMatters) {
      const idx = matchIndexedTarget(mem.openMatters, resTarget, 'text', 'O');
      if (idx >= 0) {
        mem.openMatters[idx].done = true;
        mem.openMatters[idx].updatedAt = ts;
      }
    }
  }

  let addedMatters = 0;
  const existingMatterSet = new Set(
    mem.openMatters.filter((m) => !m.done).map((m) => m.text.toLowerCase())
  );
  if (Array.isArray(parsedUpdate.addedMatters)) {
    for (let i = 0; i < parsedUpdate.addedMatters.length; i += 1) {
      const text = clampString(parsedUpdate.addedMatters[i], 400, '');
      if (!text || existingMatterSet.has(text.toLowerCase())) continue;
      existingMatterSet.add(text.toLowerCase());
      mem.openMatters.push({
        id: `imm_todo_${ts.toString(36)}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        text,
        done: false,
        updatedAt: ts,
      });
      addedMatters += 1;
    }
  }
  if (mem.openMatters.length > MAX_IMESSAGE_OPEN_MATTERS) {
    mem.openMatters = mem.openMatters.slice(-MAX_IMESSAGE_OPEN_MATTERS);
  }

  if (summarizedThroughMsgId) {
    mem.lastSummarizedMsgId = clampString(summarizedThroughMsgId, 96, mem.lastSummarizedMsgId);
  }
  if (Number.isFinite(Number(summarizedCount)) && Number(summarizedCount) >= 0) {
    mem.lastSummarizedCount = Math.round(Number(summarizedCount));
  }
  mem.updatedAt = ts;

  return {
    state: next,
    applied: true,
    addedEntries,
    addedMatters,
    memory: deepClone(mem),
  };
}

function adjustVoteString(votesStr, delta) {
  if (!delta) return String(votesStr ?? '0');
  const raw = String(votesStr ?? '0').trim();
  if (/^-?\d+$/.test(raw)) {
    return String(Number(raw) + delta);
  }
  return raw;
}

export function mergeRedditUpdate(chatState, parsedPayload, fingerprint = '', options = {}) {
  const next = normalizeChatState(chatState);
  if (!isPlainObject(parsedPayload)) {
    return { state: next, applied: false, addedPosts: 0, updatedDetailPosts: 0 };
  }

  const homes = Array.isArray(parsedPayload.homes) ? parsedPayload.homes : [];
  const detailPosts = Array.isArray(parsedPayload.posts) ? parsedPayload.posts : [];
  if (homes.length === 0 && detailPosts.length === 0) {
    return { state: next, applied: false, addedPosts: 0, updatedDetailPosts: 0 };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return { state: next, applied: false, addedPosts: 0, updatedDetailPosts: 0 };
  }

  const forum = next.apps.forum;
  let addedPosts = 0;
  let updatedDetailPosts = 0;
  let touchedAnyLivePost = false;

  const deletedPostSet = new Set(forum.deletedPostIds || []);
  const deletedPostSigSet = new Set(forum.deletedPostSigs || []);
  const deletedCommentIdSet = new Set(forum.deletedCommentIds || []);
  const deletedCommentSigSet = new Set(forum.deletedCommentSigs || []);
  const usedOrDeletedPostIds = new Set([...forum.posts.map((p) => p.id), ...deletedPostSet]);
  const batchPostIdRemap = new Map();

  const allocateFreshForumPostId = (baseId, reservedBatchIds = null) => {
    const cleanBase = clampString(baseId, MAX_FORUM_POST_ID_LENGTH, 'p') || 'p';
    let suffix = 2;
    let candidateId;
    do {
      const ending = `_${suffix}`;
      candidateId = cleanBase.slice(0, MAX_FORUM_POST_ID_LENGTH - ending.length) + ending;
      suffix += 1;
    } while (
      usedOrDeletedPostIds.has(candidateId)
      || (reservedBatchIds && reservedBatchIds.has(candidateId))
    );
    usedOrDeletedPostIds.add(candidateId);
    return candidateId;
  };

  const capForumPostsPreservingActive = (postsList, activeId) => {
    if (postsList.length <= MAX_FORUM_POSTS) return postsList;
    const sliced = postsList.slice(0, MAX_FORUM_POSTS);
    if (activeId && !sliced.some((p) => p.id === activeId)) {
      const activePost = postsList.find((p) => p.id === activeId);
      if (activePost) {
        sliced[sliced.length - 1] = activePost;
      }
    }
    return sliced;
  };

  // 1. Merge <reddit_home> feed posts (NEVER overwrite an unrelated existing post just because LLM reused `p1`!)
  for (const home of homes) {
    const incomingList = Array.isArray(home?.posts) ? home.posts : [];
    const normalizedBatch = [];
    const reservedHomeIds = new Set();
    for (let i = 0; i < incomingList.length; i += 1) {
      const normalized = normalizeForumPost(incomingList[i], i);
      if (!normalized) continue;
      normalizedBatch.push(normalized);
      reservedHomeIds.add(normalized.id);
    }

    const freshOnes = [];
    for (const normalized of normalizedBatch) {
      const origId = normalized.id;
      const incomingSig = makeForumPostSigKey(normalized.community, normalized.author, normalized.title);
      if (incomingSig && deletedPostSigSet.has(incomingSig)) {
        continue;
      }

      const incomingOrigTitle = normForumOrigTextKey(normalized.title);
      const idMatch = !deletedPostSet.has(origId)
        ? forum.posts.find(
            (p) => p.id === origId && incomingOrigTitle && normForumOrigTextKey(p.title) === incomingOrigTitle
          )
        : null;
      const sigMatch = !idMatch && incomingOrigTitle
        ? forum.posts.find(
            (p) =>
              normForumCommunityKey(p.community) === normForumCommunityKey(normalized.community)
              && normForumAuthorKey(p.author) === normForumAuthorKey(normalized.author)
              && normForumOrigTextKey(p.title) === incomingOrigTitle
          )
        : null;
      const existing = idMatch || sigMatch;

      if (existing) {
        batchPostIdRemap.set(origId, existing.id);
        if (normalized.time) existing.time = normalized.time;
        if (normalized.votes && normalized.votes !== '0' && existing.voteDir === 0) {
          existing.votes = normalized.votes;
        }
        if (/^\d+$/.test(String(existing.commentCount || '')) && /^\d+$/.test(String(normalized.commentCount || ''))) {
          existing.commentCount = String(
            Math.max(Number(existing.commentCount), Number(normalized.commentCount), existing.comments.length)
          );
        } else if (!existing.commentCount && normalized.commentCount) {
          existing.commentCount = normalized.commentCount;
        }
        if (
          normalized.title
          && normalized.title.includes('⟡')
          && !existing.title.includes('⟡')
          && normForumOrigTextKey(normalized.title) === normForumOrigTextKey(existing.title)
        ) {
          existing.title = normalized.title;
        }
        if (!existing.body && normalized.body) {
          existing.body = normalized.body;
        }
        touchedAnyLivePost = true;
      } else {
        if (usedOrDeletedPostIds.has(origId)) {
          normalized.id = allocateFreshForumPostId(origId, reservedHomeIds);
        } else {
          usedOrDeletedPostIds.add(origId);
        }
        batchPostIdRemap.set(origId, normalized.id);
        if (options.ensureJoinedOnFollowing && forum.joinedCommunities.length > 0) {
          const matchedJoined = forum.joinedCommunities.find(
            (jc) => jc.toLowerCase() === normalized.community.toLowerCase()
          );
          if (matchedJoined) {
            normalized.community = matchedJoined;
          } else {
            forum.joinedCommunities.push(normalized.community);
          }
        }
        freshOnes.push(normalized);
        addedPosts += 1;
        touchedAnyLivePost = true;
      }
    }
    if (freshOnes.length > 0) {
      forum.posts = capForumPostsPreservingActive([...freshOnes, ...forum.posts], forum.activePostId);
    }
  }

  // 2. Incrementally merge <reddit_post> detail posts & comment trees (never wipe existing comments, mutate titles, or resurrect deleted posts/comments!)
  for (let i = 0; i < detailPosts.length; i += 1) {
    const rawDetail = isPlainObject(detailPosts[i]) ? detailPosts[i] : null;
    if (!rawDetail) continue;

    const rawId = clampString(rawDetail.id, 64, '');
    const explicitBoundId = clampString(rawDetail.boundTargetPostId, 64, '');
    const explicitOptionTargetId = clampString(options.targetPostId || '', 64, '');
    const fallbackTargetId = clampString(explicitOptionTargetId || forum.activePostId || '', 64, '');

    // In-flight guard: if this update was explicitly bound to a post that the user deleted while generation was running, drop it cleanly.
    if (options.bindToTargetPost && explicitOptionTargetId) {
      if (deletedPostSet.has(explicitOptionTargetId) || !forum.posts.some((p) => p.id === explicitOptionTargetId)) {
        continue;
      }
    }
    if (explicitBoundId && (deletedPostSet.has(explicitBoundId) || !forum.posts.some((p) => p.id === explicitBoundId))) {
      continue;
    }

    const incomingComments = Array.isArray(rawDetail.comments) ? rawDetail.comments : [];
    const incomingIds = new Set(incomingComments.map((c) => c?.id).filter(Boolean));
    const externalParentRefs = incomingComments
      .map((c) => clampString(c?.parent || c?.orphanParent || '', 64, ''))
      .filter((pid) => Boolean(pid && pid !== '-' && !incomingIds.has(pid)));

    if (!options.bindToTargetPost && rawDetail.isIncrementalPatch && !explicitBoundId) {
      if (rawId && deletedPostSet.has(rawId)) {
        continue;
      }
      if (externalParentRefs.length > 0 && externalParentRefs.every((pid) => deletedCommentIdSet.has(pid))) {
        continue;
      }
    }

    if (!rawDetail.isIncrementalPatch && rawDetail.title) {
      const detailSig = makeForumPostSigKey(rawDetail.community, rawDetail.author, rawDetail.title);
      if (detailSig && deletedPostSigSet.has(detailSig)) {
        continue;
      }
    }

    const doesPostMatchIncomingDetail = (candidatePost) => {
      if (!candidatePost) return false;
      if (rawDetail.isIncrementalPatch) return true;
      const targetCommentIds = new Set(
        (Array.isArray(candidatePost.comments) ? candidatePost.comments : []).map((c) => c?.id).filter(Boolean)
      );
      const refsExistingComment = incomingComments.some((c) => {
        const pid = clampString(c?.parent || '', 64, '');
        return Boolean(pid && pid !== '-' && targetCommentIds.has(pid) && !incomingIds.has(pid));
      });
      if (refsExistingComment) return true;
      const detailOrigTitle = normForumOrigTextKey(rawDetail.title);
      const candOrigTitle = normForumOrigTextKey(candidatePost.title);
      if (detailOrigTitle && candOrigTitle && detailOrigTitle === candOrigTitle) return true;
      const isPlayerOwned = String(candidatePost.id || '').startsWith('fp_');
      const hasNoNpcComments = isPlayerOwned && !(candidatePost.comments || []).some(
        (c) => !String(c?.id || '').startsWith('fc_')
      );
      const sameComm = !rawDetail.community || !candidatePost.community
        || normForumCommunityKey(rawDetail.community) === normForumCommunityKey(candidatePost.community);
      if (isPlayerOwned && hasNoNpcComments && sameComm) return true;
      return false;
    };

    let existingIdx = -1;
    if (options.bindToTargetPost && fallbackTargetId && detailPosts.length === 1) {
      existingIdx = forum.posts.findIndex((p) => p.id === fallbackTargetId);
    }
    if (existingIdx < 0 && explicitBoundId) {
      existingIdx = forum.posts.findIndex((p) => p.id === explicitBoundId);
    }
    if (existingIdx < 0 && rawId && batchPostIdRemap.has(rawId)) {
      const remappedId = batchPostIdRemap.get(rawId);
      const remappedIdx = forum.posts.findIndex((p) => p.id === remappedId);
      if (remappedIdx >= 0 && doesPostMatchIncomingDetail(forum.posts[remappedIdx])) {
        existingIdx = remappedIdx;
      }
    }
    if (existingIdx < 0 && externalParentRefs.length > 0) {
      const ownerIdx = forum.posts.findIndex((p) => {
        const cIds = new Set((Array.isArray(p.comments) ? p.comments : []).map((c) => c?.id).filter(Boolean));
        return externalParentRefs.some((pid) => cIds.has(pid));
      });
      if (ownerIdx >= 0) {
        existingIdx = ownerIdx;
      }
    }
    if (existingIdx < 0 && rawId && !deletedPostSet.has(rawId)) {
      const candidateIdx = forum.posts.findIndex((p) => p.id === rawId);
      if (candidateIdx >= 0 && doesPostMatchIncomingDetail(forum.posts[candidateIdx])) {
        existingIdx = candidateIdx;
      }
    }
    if (existingIdx < 0 && !rawDetail.isIncrementalPatch && rawDetail.title) {
      const detailOrigTitle = normForumOrigTextKey(rawDetail.title);
      if (detailOrigTitle) {
        const sigIdx = forum.posts.findIndex(
          (p) =>
            normForumCommunityKey(p.community) === normForumCommunityKey(rawDetail.community)
            && normForumAuthorKey(p.author) === normForumAuthorKey(rawDetail.author)
            && normForumOrigTextKey(p.title) === detailOrigTitle
        );
        if (sigIdx >= 0) {
          existingIdx = sigIdx;
        }
      }
    }
    if (existingIdx < 0 && fallbackTargetId && detailPosts.length === 1 && !deletedPostSet.has(fallbackTargetId)) {
      const candidateIdx = forum.posts.findIndex((p) => p.id === fallbackTargetId);
      if (candidateIdx >= 0) {
        const candidatePost = forum.posts[candidateIdx];
        const shouldBind = Boolean(
          !rawId
          || rawDetail.isIncrementalPatch
          || options.bindToTargetPost
          || doesPostMatchIncomingDetail(candidatePost)
        );
        if (shouldBind) {
          existingIdx = candidateIdx;
        }
      }
    }

    if (existingIdx >= 0) {
      const existing = forum.posts[existingIdx];
      const isPlayerOwnedPost = String(existing.id || '').startsWith('fp_');
      const incomingMatchesExistingTitle = Boolean(
        !rawDetail.title
        || !existing.title
        || normForumOrigTextKey(rawDetail.title) === normForumOrigTextKey(existing.title)
      );

      // Lock existing post identity (community / author / title) so a misaligned `P|p1|...` header
      // during a comment refresh can NEVER mutate the post into a different topic!
      if (!rawDetail.isIncrementalPatch && !isPlayerOwnedPost) {
        if (!existing.community && rawDetail.community) {
          const rc = clampString(rawDetail.community, 64, '');
          if (rc) existing.community = /^r\//i.test(rc) ? rc : `r/${rc.replace(/^\/+/, '')}`;
        }
        if ((!existing.author || existing.author === 'u/anonymous') && rawDetail.author) {
          existing.author = clampString(rawDetail.author, 48, existing.author);
        }
        if (rawDetail.time && incomingMatchesExistingTitle) {
          existing.time = clampString(rawDetail.time, 32, existing.time);
        }
        if (rawDetail.votes && String(rawDetail.votes) !== '0' && existing.voteDir === 0 && incomingMatchesExistingTitle) {
          existing.votes = clampString(String(rawDetail.votes), 24, existing.votes);
        }
        if (rawDetail.title) {
          if (!existing.title) {
            existing.title = clampString(rawDetail.title, 400, existing.title);
          } else if (
            incomingMatchesExistingTitle
            && rawDetail.title.includes('⟡')
            && !existing.title.includes('⟡')
          ) {
            existing.title = clampString(rawDetail.title, 400, existing.title);
          }
        }
      } else if (isPlayerOwnedPost && rawDetail.votes && String(rawDetail.votes) !== '0' && String(rawDetail.votes) !== '1') {
        existing.votes = clampString(String(rawDetail.votes), 24, existing.votes);
      }

      const incomingBody = clampString(rawDetail.body, 4000, '');
      if (incomingBody && incomingMatchesExistingTitle) {
        if (!existing.body) {
          existing.body = incomingBody;
        } else if (!isPlayerOwnedPost && !existing.commentsLoaded && incomingBody.length > existing.body.length) {
          existing.body = incomingBody;
        } else if (
          !isPlayerOwnedPost
          && normForumOrigTextKey(incomingBody) === normForumOrigTextKey(existing.body)
          && incomingBody.includes('⟡')
          && !existing.body.includes('⟡')
        ) {
          existing.body = incomingBody;
        }
      }

      const isCommentIdTombstonedForPost = (cid) => Boolean(
        cid && (deletedCommentIdSet.has(`${existing.id}::${cid}`) || deletedCommentIdSet.has(cid))
      );
      const isEchoOfDeletedComment = (origCid, author, body) => {
        if (String(origCid || '').startsWith('fc_') && isCommentIdTombstonedForPost(origCid)) {
          return true;
        }
        const sig = makeForumCommentSigKey(existing.id, author, body);
        return Boolean(sig && deletedCommentSigSet.has(sig));
      };

      // Incrementally merge incoming comments into `existing.comments`:
      // - Topological parent-first resolution ensures out-of-order batches resolve parent IDs first.
      // - Deleted comments and in-flight replies targeting deleted comments are cascade-dropped so they
      //   never resurrect or fall back as out-of-context top-level orphans.
      // - Brand-new comments reusing a previously deleted generic ID (`c1`) get a fresh collision-free ID.
      const incomingRawComments = Array.isArray(rawDetail.comments) ? rawDetail.comments : [];
      const mergedComments = [...existing.comments];
      const existingById = new Map(mergedComments.map((c) => [c.id, c]));
      const existingByAuthorBody = new Map();
      const registerCommentSig = (c) => {
        const key = `${normForumAuthorKey(c.author)}::${normForumOrigTextKey(c.body)}`;
        const bucket = existingByAuthorBody.get(key);
        if (bucket) {
          bucket.push(c);
        } else {
          existingByAuthorBody.set(key, [c]);
        }
      };
      for (const c of mergedComments) {
        registerCommentSig(c);
      }
      const findEchoMatch = (author, resolvedParent, body) => {
        const key = `${normForumAuthorKey(author)}::${normForumOrigTextKey(body)}`;
        const bucket = existingByAuthorBody.get(key);
        if (!bucket || bucket.length === 0) return null;
        const targetParent = resolvedParent || null;
        for (const cand of bucket) {
          if ((cand.parent || null) === targetParent) return cand;
        }
        for (const cand of bucket) {
          if (String(cand.id || '').startsWith('fc_')) return cand;
        }
        return null;
      };

      const staged = [];
      const incomingByOrigId = new Map();
      for (let ci = 0; ci < incomingRawComments.length; ci += 1) {
        const rawRow = incomingRawComments[ci];
        const normC = normalizeForumComment(rawRow, mergedComments.length + ci);
        if (!normC) continue;
        const rawOrigParent = clampString(rawRow?.orphanParent || rawRow?.parent || '', 64, '');
        const item = {
          origId: normC.id,
          rawParent: normC.parent || null,
          origParentRef: rawOrigParent && rawOrigParent !== '-' ? rawOrigParent : null,
          comment: normC,
          isEcho: false,
          isDroppedDeleted: false,
        };
        staged.push(item);
        if (!incomingByOrigId.has(item.origId)) {
          incomingByOrigId.set(item.origId, item);
        }
      }

      const reservedBatchOrigIds = new Set(incomingByOrigId.keys());
      const allocatedIds = new Set(existingById.keys());
      const postDeletedPrefix = `${existing.id}::`;
      for (const tombKey of deletedCommentIdSet) {
        if (tombKey.startsWith(postDeletedPrefix)) {
          const oldCid = tombKey.slice(postDeletedPrefix.length);
          if (oldCid) allocatedIds.add(oldCid);
        } else if (tombKey.startsWith('fc_')) {
          allocatedIds.add(tombKey);
        }
      }
      const batchIdAlias = new Map();
      const itemState = new Map(); // 0 = unvisited, 1 = visiting, 2 = resolved

      const allocateCollisionFreeId = (baseId) => {
        let suffix = 2;
        let candidateId;
        do {
          const ending = `_${suffix}`;
          candidateId = baseId.slice(0, MAX_FORUM_COMMENT_ID_LENGTH - ending.length) + ending;
          suffix += 1;
        } while (allocatedIds.has(candidateId) || reservedBatchOrigIds.has(candidateId));
        allocatedIds.add(candidateId);
        return candidateId;
      };

      const setCanonicalBatchAlias = (item, resolvedId) => {
        if (incomingByOrigId.get(item.origId) === item) {
          batchIdAlias.set(item.origId, resolvedId);
        }
      };

      const resolveStagedItem = (item) => {
        const st = itemState.get(item) || 0;
        if (st === 2) return;
        if (st === 1) {
          item.rawParent = null;
          return;
        }
        itemState.set(item, 1);

        const normC = item.comment;
        const origIncomingId = item.origId;

        if (isEchoOfDeletedComment(origIncomingId, normC.author, normC.body)) {
          item.isDroppedDeleted = true;
          itemState.set(item, 2);
          return;
        }

        // If this comment's original parent was NOT defined in this incoming batch and NOT live in `existing`,
        // check whether that external parent was explicitly deleted by the user (in-flight reply to deleted comment).
        if (
          item.origParentRef
          && !incomingByOrigId.has(item.origParentRef)
          && !existingById.has(item.origParentRef)
          && isCommentIdTombstonedForPost(item.origParentRef)
        ) {
          item.isDroppedDeleted = true;
          itemState.set(item, 2);
          return;
        }

        let resolvedParent = item.rawParent;
        if (resolvedParent && incomingByOrigId.has(resolvedParent)) {
          const parentItem = incomingByOrigId.get(resolvedParent);
          if (parentItem && parentItem !== item && (itemState.get(parentItem) || 0) !== 1) {
            resolveStagedItem(parentItem);
            if (parentItem.isDroppedDeleted) {
              item.isDroppedDeleted = true;
              itemState.set(item, 2);
              return;
            }
            if (batchIdAlias.has(resolvedParent)) {
              resolvedParent = batchIdAlias.get(resolvedParent);
            }
          } else {
            resolvedParent = null;
          }
        } else if (resolvedParent && batchIdAlias.has(resolvedParent)) {
          resolvedParent = batchIdAlias.get(resolvedParent);
        }

        if (resolvedParent && !incomingByOrigId.has(resolvedParent) && !batchIdAlias.has(resolvedParent) && !existingById.has(resolvedParent)) {
          resolvedParent = null;
        }
        normC.parent = resolvedParent || null;

        // 1) Genuine echo check (same author + same original body + matching resolved parent, or player fc_ echo)
        const sigMatch = findEchoMatch(normC.author, normC.parent, normC.body);
        if (sigMatch) {
          setCanonicalBatchAlias(item, sigMatch.id);
          if (normC.votes && normC.votes !== '0' && normC.votes !== '1' && (sigMatch.voteDir || 0) === 0) {
            sigMatch.votes = normC.votes;
          }
          if (normC.body.length > sigMatch.body.length && normC.body.includes('⟡') && !sigMatch.body.includes('⟡')) {
            sigMatch.body = normC.body;
          }
          item.isEcho = true;
          itemState.set(item, 2);
          return;
        }

        // 2) New comment: NEVER overwrite an existing or tombstoned comment ID!
        if (allocatedIds.has(origIncomingId)) {
          const freshId = allocateCollisionFreeId(origIncomingId);
          normC.id = freshId;
          setCanonicalBatchAlias(item, freshId);
        } else {
          allocatedIds.add(origIncomingId);
          setCanonicalBatchAlias(item, origIncomingId);
        }

        existingById.set(normC.id, normC);
        registerCommentSig(normC);
        item.isEcho = false;
        itemState.set(item, 2);
      };

      for (const item of staged) {
        resolveStagedItem(item);
      }

      let newlyAppendedCount = 0;
      for (const item of staged) {
        if (item.isEcho || item.isDroppedDeleted) continue;
        mergedComments.push(item.comment);
        newlyAppendedCount += 1;
      }

      const keptAnyDetailChange = newlyAppendedCount > 0 || !existing.commentsLoaded || staged.some((it) => it.isEcho);
      existing.comments = mergedComments.slice(-MAX_FORUM_COMMENTS_PER_POST);
      existing.commentsLoaded = true;

      if (keptAnyDetailChange) {
        const prevNumCount = /^\d+$/.test(String(existing.commentCount || ''))
          ? Number(existing.commentCount)
          : 0;
        const incomingNumCount = incomingMatchesExistingTitle && /^\d+$/.test(String(rawDetail.commentCount || ''))
          ? Number(rawDetail.commentCount)
          : 0;
        if (prevNumCount > 0 || incomingNumCount > 0 || !existing.commentCount) {
          existing.commentCount = String(
            Math.max(prevNumCount + newlyAppendedCount, incomingNumCount, existing.comments.length)
          );
        } else if (rawDetail.commentCount && incomingMatchesExistingTitle) {
          existing.commentCount = clampString(String(rawDetail.commentCount), 24, existing.commentCount);
        }

        updatedDetailPosts += 1;
        touchedAnyLivePost = true;
        if (options.selectDetailPost) {
          forum.activePostId = existing.id;
        }
      }
    } else {
      // Never synthesize a headless `"Untitled"` post from an orphan comment-only block
      if (rawDetail.isIncrementalPatch || !clampString(rawDetail.title, 400, '')) {
        continue;
      }
      const normalized = normalizeForumPost({ ...rawDetail, commentsLoaded: true }, i);
      if (!normalized) continue;
      if (usedOrDeletedPostIds.has(normalized.id)) {
        normalized.id = allocateFreshForumPostId(normalized.id);
      } else {
        usedOrDeletedPostIds.add(normalized.id);
      }
      const nextActiveId = options.selectDetailPost ? normalized.id : forum.activePostId;
      forum.posts = capForumPostsPreservingActive([normalized, ...forum.posts], nextActiveId);
      addedPosts += 1;
      updatedDetailPosts += 1;
      touchedAnyLivePost = true;
      if (options.selectDetailPost) {
        forum.activePostId = normalized.id;
      }
    }
  }

  forum.lastError = null;
  if ((addedPosts > 0 || updatedDetailPosts > 0) && !(options.isOpen && options.activeScreen === 'forum')) {
    const unreadDelta = addedPosts > 0 ? addedPosts : (updatedDetailPosts > 0 ? 1 : 0);
    forum.unreadCount = Math.min(99, (forum.unreadCount || 0) + unreadDelta);
  }

  if (cleanFingerprint) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: touchedAnyLivePost,
    addedPosts,
    updatedDetailPosts,
  };
}

export function selectForumPost(chatState, postId = '') {
  const next = normalizeChatState(chatState);
  const cleanId = clampString(postId, 64, '');
  if (!cleanId) {
    next.apps.forum.activePostId = '';
    return next;
  }
  const exists = next.apps.forum.posts.some((p) => p.id === cleanId);
  if (exists) {
    next.apps.forum.activePostId = cleanId;
    next.apps.forum.unreadCount = 0;
  }
  return next;
}

export function voteForum(chatState, { postId, commentId = '', dir = 0 } = {}) {
  const next = normalizeChatState(chatState);
  const post = next.apps.forum.posts.find((p) => p.id === postId);
  if (!post) return next;
  const nextDir = dir === 1 ? 1 : (dir === -1 ? -1 : 0);

  if (commentId) {
    const comment = post.comments.find((c) => c.id === commentId);
    if (!comment) return next;
    const prevDir = comment.voteDir || 0;
    comment.voteDir = nextDir;
    comment.votes = adjustVoteString(comment.votes, nextDir - prevDir);
    return next;
  }

  const prevDir = post.voteDir || 0;
  post.voteDir = nextDir;
  post.votes = adjustVoteString(post.votes, nextDir - prevDir);
  return next;
}

export function toggleJoinForumCommunity(chatState, { community = '' } = {}) {
  const next = normalizeChatState(chatState);
  const raw = clampString(community, 64, '');
  if (!raw) return { state: next, joined: false, community: '' };
  const cleanCommunity = /^r\//i.test(raw) ? raw : `r/${raw.replace(/^\/+/, '')}`;
  const list = next.apps.forum.joinedCommunities;
  const idx = list.indexOf(cleanCommunity);
  let joined = false;
  if (idx >= 0) {
    list.splice(idx, 1);
    joined = false;
  } else {
    list.push(cleanCommunity);
    joined = true;
  }
  return { state: next, joined, community: cleanCommunity };
}

export function setForumPlayerHandle(chatState, { handle = '', fallbackUserName = 'player' } = {}) {
  const next = normalizeChatState(chatState);
  const defaultSlug =
    String(fallbackUserName || 'player').trim().replace(/^[@u]\/|^@+/i, '').replace(/\s+/g, '_') || 'player';
  const prevEffectiveSlug = next.apps.forum.playerHandle || defaultSlug;
  const cleaned = clampString(handle, 48, '').replace(/^[@u]\/|^@+/i, '').replace(/\s+/g, '_');
  next.apps.forum.playerHandle = cleaned;
  const nextEffectiveSlug = cleaned || defaultSlug;

  const prevLower = `u/${prevEffectiveSlug}`.toLowerCase();
  const defaultLower = `u/${defaultSlug}`.toLowerCase();
  const nextAuthor = `u/${nextEffectiveSlug}`;
  for (const post of next.apps.forum.posts) {
    const authLower = String(post.author || '').trim().toLowerCase();
    if (authLower === prevLower || (!prevEffectiveSlug && authLower === defaultLower)) {
      post.author = nextAuthor;
    }
    if (Array.isArray(post.comments)) {
      for (const c of post.comments) {
        const cLower = String(c?.author || '').trim().toLowerCase();
        if (cLower === prevLower || (!prevEffectiveSlug && cLower === defaultLower)) {
          c.author = nextAuthor;
        }
      }
    }
  }
  return next;
}

export function appendPlayerForumPost(
  chatState,
  { community = 'r/CasualConversation', title = '', body = '', fallbackUserName = 'player' } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanTitle = clampString(title, 400, '');
  if (!cleanTitle) return { state: next, post: null };
  const rawComm = clampString(community, 64, 'r/CasualConversation') || 'r/CasualConversation';
  const cleanCommunity = /^r\//i.test(rawComm) ? rawComm : `r/${rawComm.replace(/^\/+/, '')}`;
  const authorSlug =
    next.apps.forum.playerHandle ||
    String(fallbackUserName || 'player').trim().replace(/^u\//i, '').replace(/\s+/g, '_') ||
    'player';

  const post = {
    id: `fp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    community: cleanCommunity,
    author: `u/${authorSlug}`,
    time: 'just now',
    votes: '1',
    voteDir: 1,
    commentCount: '0',
    title: cleanTitle,
    body: clampString(body, 4000, ''),
    commentsLoaded: true,
    comments: [],
  };

  const playerPostSig = makeForumPostSigKey(post.community, post.author, post.title);
  if (playerPostSig && Array.isArray(next.apps.forum.deletedPostSigs)) {
    next.apps.forum.deletedPostSigs = next.apps.forum.deletedPostSigs.filter((s) => s !== playerPostSig);
  }
  next.apps.forum.posts = [post, ...next.apps.forum.posts].slice(0, MAX_FORUM_POSTS);
  next.apps.forum.activePostId = post.id;
  if (!next.apps.forum.joinedCommunities.includes(cleanCommunity)) {
    next.apps.forum.joinedCommunities.push(cleanCommunity);
  }
  return { state: next, post: deepClone(post) };
}

export function appendPlayerForumReply(
  chatState,
  { postId, parentCommentId = null, content = '', fallbackUserName = 'player' } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanContent = clampString(content, 2000, '');
  if (!postId || !cleanContent) {
    return { state: next, comment: null, targetPost: null, targetAuthor: '' };
  }
  const targetPost = next.apps.forum.posts.find((p) => p.id === postId);
  if (!targetPost) {
    return { state: next, comment: null, targetPost: null, targetAuthor: '' };
  }

  const parentId = parentCommentId && String(parentCommentId).trim() !== '-'
    ? String(parentCommentId).trim()
    : null;
  const parentComment = parentId ? targetPost.comments.find((c) => c.id === parentId) : null;
  const targetAuthor = parentComment ? parentComment.author : targetPost.author;
  const authorSlug =
    next.apps.forum.playerHandle ||
    String(fallbackUserName || 'player').trim().replace(/^u\//i, '').replace(/\s+/g, '_') ||
    'player';

  const comment = {
    id: `fc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    parent: parentComment ? parentComment.id : null,
    author: `u/${authorSlug}`,
    time: 'just now',
    votes: '1',
    voteDir: 1,
    body: cleanContent,
  };

  targetPost.comments.push(comment);
  targetPost.comments = targetPost.comments.slice(-MAX_FORUM_COMMENTS_PER_POST);
  targetPost.commentsLoaded = true;
  if (/^\d+$/.test(String(targetPost.commentCount || ''))) {
    targetPost.commentCount = String(Math.max(Number(targetPost.commentCount) + 1, targetPost.comments.length));
  } else if (!targetPost.commentCount) {
    targetPost.commentCount = String(targetPost.comments.length);
  }

  return {
    state: next,
    comment: deepClone(comment),
    parentComment: parentComment ? deepClone(parentComment) : null,
    targetPost: deepClone(targetPost),
    targetAuthor,
  };
}

export function deleteForumPost(chatState, { postId = '' } = {}) {
  const next = normalizeChatState(chatState);
  const cleanId = clampString(postId, 80, '');
  if (!cleanId) return { state: next, deleted: false, deletedId: '' };
  const forum = next.apps.forum;
  const target = forum.posts.find((p) => p.id === cleanId) || null;
  const before = forum.posts.length;
  forum.posts = forum.posts.filter((p) => p.id !== cleanId);
  const deleted = forum.posts.length < before;
  if (deleted) {
    if (forum.activePostId === cleanId) {
      forum.activePostId = '';
    }
    forum.deletedPostIds = sanitizeForumTombstoneList(
      [...(forum.deletedPostIds || []), cleanId],
      MAX_FORUM_DELETED_POST_TOMBSTONES,
      80
    );
    const postSig = target ? makeForumPostSigKey(target.community, target.author, target.title) : '';
    if (postSig) {
      forum.deletedPostSigs = sanitizeForumTombstoneList(
        [...(forum.deletedPostSigs || []), postSig],
        MAX_FORUM_DELETED_POST_TOMBSTONES,
        260
      );
    }
    const extraCommentIds = [];
    const extraCommentSigs = [];
    for (const c of (Array.isArray(target?.comments) ? target.comments : [])) {
      if (!c?.id) continue;
      extraCommentIds.push(`${cleanId}::${c.id}`);
      if (String(c.id).startsWith('fc_')) extraCommentIds.push(c.id);
      const sig = makeForumCommentSigKey(cleanId, c.author, c.body);
      if (sig) extraCommentSigs.push(sig);
    }
    if (extraCommentIds.length > 0) {
      forum.deletedCommentIds = sanitizeForumTombstoneList(
        [...(forum.deletedCommentIds || []), ...extraCommentIds],
        MAX_FORUM_DELETED_COMMENT_TOMBSTONES,
        180
      );
    }
    if (extraCommentSigs.length > 0) {
      forum.deletedCommentSigs = sanitizeForumTombstoneList(
        [...(forum.deletedCommentSigs || []), ...extraCommentSigs],
        MAX_FORUM_DELETED_COMMENT_TOMBSTONES,
        260
      );
    }
  }
  return { state: next, deleted, deletedId: deleted ? cleanId : '' };
}

export function deleteForumComment(chatState, { postId = '', commentId = '' } = {}) {
  const next = normalizeChatState(chatState);
  const cleanPostId = clampString(postId, 80, '');
  const cleanCommentId = clampString(commentId, 80, '');
  if (!cleanPostId || !cleanCommentId) {
    return { state: next, deleted: false, removedCount: 0, removedIds: [] };
  }
  const forum = next.apps.forum;
  const post = forum.posts.find((p) => p.id === cleanPostId);
  if (!post || !Array.isArray(post.comments) || !post.comments.some((c) => c.id === cleanCommentId)) {
    return { state: next, deleted: false, removedCount: 0, removedIds: [] };
  }
  const removedIds = new Set([cleanCommentId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of post.comments) {
      if (c && c.parent && removedIds.has(c.parent) && !removedIds.has(c.id)) {
        removedIds.add(c.id);
        changed = true;
      }
    }
  }
  const removedComments = post.comments.filter((c) => c && removedIds.has(c.id));
  const before = post.comments.length;
  post.comments = post.comments.filter((c) => !removedIds.has(c.id));
  const removedCount = before - post.comments.length;
  if (removedCount > 0) {
    if (/^\d+$/.test(String(post.commentCount || ''))) {
      post.commentCount = String(
        Math.max(post.comments.length, Math.max(0, Number(post.commentCount) - removedCount))
      );
    }
    const extraCommentIds = [];
    const extraCommentSigs = [];
    for (const c of removedComments) {
      extraCommentIds.push(`${cleanPostId}::${c.id}`);
      if (String(c.id).startsWith('fc_')) extraCommentIds.push(c.id);
      const sig = makeForumCommentSigKey(cleanPostId, c.author, c.body);
      if (sig) extraCommentSigs.push(sig);
    }
    forum.deletedCommentIds = sanitizeForumTombstoneList(
      [...(forum.deletedCommentIds || []), ...extraCommentIds],
      MAX_FORUM_DELETED_COMMENT_TOMBSTONES,
      180
    );
    if (extraCommentSigs.length > 0) {
      forum.deletedCommentSigs = sanitizeForumTombstoneList(
        [...(forum.deletedCommentSigs || []), ...extraCommentSigs],
        MAX_FORUM_DELETED_COMMENT_TOMBSTONES,
        260
      );
    }
  }
  return {
    state: next,
    deleted: removedCount > 0,
    removedCount,
    removedIds: [...removedIds],
  };
}

export function clearForumUnread(chatState) {
  const next = normalizeChatState(chatState);
  next.apps.forum.unreadCount = 0;
  return next;
}

export function mergeFacebookUpdate(
  chatState,
  extracted,
  fingerprint = '',
  { viewerName = '玩家', request = null, strict = false } = {}
) {
  const next = normalizeChatState(chatState);
  if (!extracted || !extracted.found || !extracted.ok) {
    return {
      state: next,
      applied: false,
      addedPosts: [],
      addedComments: [],
      addedNotifications: [],
      updatedProfiles: [],
      skippedEvents: 0,
    };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return {
      state: next,
      applied: false,
      addedPosts: [],
      addedComments: [],
      addedNotifications: [],
      updatedProfiles: [],
      skippedEvents: 0,
    };
  }

  const res = applyFacebookPayload(next.apps.facebook, extracted, {
    viewerName,
    request,
    strict,
  });

  next.apps.facebook = res.state;
  next.apps.facebook.lastError = null;
  backfillIncompleteProfilesCrossApp(next);

  if (cleanFingerprint && (res.applied || extracted.empty)) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: res.applied,
    addedPosts: res.addedPosts,
    addedComments: res.addedComments,
    addedNotifications: res.addedNotifications,
    updatedProfiles: res.updatedProfiles,
    skippedEvents: res.skippedEvents,
  };
}

export function publishPlayerFacebook(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  if (payload?.storyMode) {
    const res = addFacebookPlayerStory(next.apps.facebook, payload);
    next.apps.facebook = res.state;
    return { state: next, story: res.story, post: null };
  }
  const res = addFacebookPlayerPost(next.apps.facebook, payload);
  next.apps.facebook = res.state;
  return { state: next, post: res.post, story: null };
}

export function commentPlayerFacebook(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = addFacebookPlayerComment(next.apps.facebook, payload);
  next.apps.facebook = res.state;
  return { state: next, comment: res.comment, post: res.post };
}

export function reactFacebookContent(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = toggleFacebookReaction(next.apps.facebook, payload);
  next.apps.facebook = res.state;
  return next;
}

export function updateFacebookRelationState(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = applyFacebookRelationAction(next.apps.facebook, payload);
  next.apps.facebook = res.state;
  backfillIncompleteProfilesCrossApp(next);
  return { state: next, person: res.person, previousRelation: res.previousRelation };
}

export function markFacebookNotificationsRead(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = markFacebookRead(next.apps.facebook, payload);
  next.apps.facebook = res.state;
  return next;
}

export function editFacebookCacheState(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = applyFacebookCacheEdit(next.apps.facebook, payload);
  next.apps.facebook = res.state;
  return next;
}

export function deleteFacebookPost(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = deleteFacebookPostState(next.apps.facebook, payload);
  next.apps.facebook = res.state;
  return { state: next, deleted: res.deleted, deletedId: res.deletedId };
}

export function deleteFacebookComment(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = deleteFacebookCommentState(next.apps.facebook, payload);
  next.apps.facebook = res.state;
  return { state: next, deleted: res.deleted, removedCount: res.removedCount };
}

export function mergeLiveUpdate(
  chatState,
  extracted,
  fingerprint = '',
  {
    charName = '',
    userName = '我',
    targetRoomId = '',
    targetHostName = '',
    isOpen = false,
    activeScreen = '',
  } = {}
) {
  const next = normalizeChatState(chatState);
  if (!extracted || !extracted.found || !extracted.ok) {
    return {
      state: next,
      applied: false,
      addedScenes: 0,
      addedComments: 0,
      addedGifts: 0,
      targetRoomId: '',
    };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return {
      state: next,
      applied: false,
      addedScenes: 0,
      addedComments: 0,
      addedGifts: 0,
      targetRoomId: '',
    };
  }

  const res = applyLivePayload(next.apps.live, extracted, {
    charName,
    userName,
    targetRoomId,
    targetHostName,
  });
  next.apps.live = res.state;
  next.apps.live.lastError = null;

  const resolvedTargetId = res.targetRoomId || '';
  const isActivelyViewingTargetRoom =
    isOpen &&
    activeScreen === 'live' &&
    next.apps.live.viewMode === 'room' &&
    (!resolvedTargetId || next.apps.live.activeRoomId === resolvedTargetId);

  if (res.applied && !isActivelyViewingTargetRoom) {
    const delta = res.addedGifts > 0
      ? res.addedGifts
      : res.addedScenes > 0
        ? res.addedScenes
        : res.addedComments > 0
          ? 1
          : 0;
    next.apps.live.unreadCount = Math.min(99, (next.apps.live.unreadCount || 0) + delta);
  }

  if (cleanFingerprint && (res.applied || extracted.empty)) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: res.applied,
    addedScenes: res.addedScenes,
    addedComments: res.addedComments,
    addedGifts: res.addedGifts,
    targetRoomId: resolvedTargetId,
  };
}

export function sendPlayerLiveInteraction(chatState, { userName = '我', text = '', giftId = '', qty = 1 } = {}) {
  const next = normalizeChatState(chatState);
  const res = appendPlayerLiveInteraction(next.apps.live, { userName, text, giftId, qty });
  next.apps.live = res.state;
  return { state: next, gift: res.gift, comment: res.comment };
}

export function togglePlayerLiveFollow(chatState, { userName = '我', followed } = {}) {
  const next = normalizeChatState(chatState);
  const res = toggleLiveFollowState(next.apps.live, { userName, followed });
  next.apps.live = res.state;
  return next;
}

export function likePlayerLiveRoom(chatState, countDelta = 1) {
  if (isPlainObject(chatState) && isPlainObject(chatState.apps)) {
    const res = incrementLiveLikes(chatState.apps.live, countDelta);
    return {
      ...chatState,
      apps: {
        ...chatState.apps,
        live: res.state,
      },
    };
  }
  const next = normalizeChatState(chatState);
  const res = incrementLiveLikes(next.apps.live, countDelta);
  next.apps.live = res.state;
  return next;
}

export function sharePlayerLiveRoom(chatState, { userName = '我' } = {}) {
  const next = normalizeChatState(chatState);
  const res = appendLiveShareNotice(next.apps.live, { userName });
  next.apps.live = res.state;
  return next;
}

export function setPlayerLiveRoomStatus(chatState, { status, ambientOn, streamerName, title } = {}) {
  const next = normalizeChatState(chatState);
  const res = updateLiveRoomMeta(next.apps.live, { status, ambientOn, streamerName, title });
  next.apps.live = res.state;
  return next;
}

export function setPlayerLiveHandle(chatState, { handle = '' } = {}) {
  const next = normalizeChatState(chatState);
  const res = updateLivePlayerHandle(next.apps.live, { handle });
  next.apps.live = res.state;
  return next;
}

export function clearLiveUnread(chatState) {
  const next = normalizeChatState(chatState);
  next.apps.live.unreadCount = 0;
  return next;
}

export function mergeXUpdate(
  chatState,
  extracted,
  fingerprint = '',
  { userName = '玩家', autoFollowAuthors = false, forceProtectedPosts = false } = {}
) {
  const next = normalizeChatState(chatState);
  if (!extracted || !extracted.found || !extracted.ok) {
    return {
      state: next,
      applied: false,
      addedPosts: 0,
      addedReplies: 0,
      addedTrends: 0,
      addedNotifications: 0,
    };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return {
      state: next,
      applied: false,
      addedPosts: 0,
      addedReplies: 0,
      addedTrends: 0,
      addedNotifications: 0,
    };
  }

  const res = applyXPayload(next.apps.x, extracted, {
    userName,
    autoFollowAuthors,
    forceProtectedPosts,
  });
  next.apps.x = res.state;
  next.apps.x.lastError = null;
  backfillIncompleteProfilesCrossApp(next);

  if (cleanFingerprint && (res.applied || extracted.empty)) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: res.applied,
    addedPosts: res.addedPosts,
    addedReplies: res.addedReplies,
    addedTrends: res.addedTrends,
    addedNotifications: res.addedNotifications,
  };
}

export function switchXAccount(chatState, accountMode = 'main') {
  const next = normalizeChatState(chatState);
  const res = switchXAccountState(next.apps.x, accountMode);
  next.apps.x = res.state;
  return next;
}

export function updateXProfile(chatState, { accountMode = 'main', patch = {} } = {}) {
  const next = normalizeChatState(chatState);
  const res = updateXProfileState(next.apps.x, { accountMode, patch });
  next.apps.x = res.state;
  return next;
}

export function publishPlayerX(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = publishPlayerXPosts(next.apps.x, payload);
  next.apps.x = res.state;
  return { state: next, posts: res.posts };
}

export function replyPlayerX(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = replyPlayerXPost(next.apps.x, payload);
  next.apps.x = res.state;
  return { state: next, reply: res.reply, post: res.post };
}

export function interactPlayerX(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = interactXPostState(next.apps.x, payload);
  next.apps.x = res.state;
  return next;
}

export function updatePlayerXFollow(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = updateXFollowState(next.apps.x, payload);
  next.apps.x = res.state;
  backfillIncompleteProfilesCrossApp(next);
  return { state: next, profile: res.profile };
}

export function markPlayerXNotificationsRead(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = markXReadState(next.apps.x, payload);
  next.apps.x = res.state;
  return next;
}

export function deletePlayerXPost(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = deleteXPostState(next.apps.x, payload);
  next.apps.x = res.state;
  return { state: next, deleted: res.deleted, deletedId: res.deletedId };
}

export function deletePlayerXReply(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = deleteXReplyState(next.apps.x, payload);
  next.apps.x = res.state;
  return { state: next, deleted: res.deleted, removedCount: res.removedCount };
}

export function toggleDesktopAppState(chatState, { appId, installed } = {}) {
  const next = normalizeChatState(chatState);
  if (!DESKTOP_TOGGLEABLE_APPS.includes(appId)) return next;
  const set = new Set(next.desktop.installedApps);
  if (installed) set.add(appId);
  else set.delete(appId);
  next.desktop.installedApps = DESKTOP_TOGGLEABLE_APPS.filter((id) => set.has(id));
  return next;
}

export function selectDesktopAiBrandState(chatState, { brand, installed = true } = {}) {
  const next = normalizeChatState(chatState);
  next.desktop.aiBrand = brand === 'gemini' ? 'gemini' : 'chatgpt';
  const set = new Set(next.desktop.installedApps);
  if (installed) set.add('ai');
  else set.delete('ai');
  next.desktop.installedApps = DESKTOP_TOGGLEABLE_APPS.filter((id) => set.has(id));
  return next;
}

export function isDesktopAppInstalled(chatState, appId) {
  const next = normalizeChatState(chatState);
  return next.desktop.installedApps.includes(appId);
}

export function createPlayerAiThread(chatState, options = {}) {
  const next = normalizeChatState(chatState);
  const res = createAiThread(next.apps.ai, options);
  next.apps.ai = res.state;
  return { state: next, threadId: res.threadId };
}

export function selectPlayerAiThread(chatState, target) {
  const next = normalizeChatState(chatState);
  const res = selectAiThread(next.apps.ai, target);
  next.apps.ai = res.state;
  return { state: next, changed: res.changed };
}

export function deletePlayerAiThread(chatState, target) {
  const next = normalizeChatState(chatState);
  const res = deleteAiThread(next.apps.ai, target);
  next.apps.ai = res.state;
  return { state: next, deletedId: res.deletedId };
}

export function setPlayerAiMode(chatState, mode) {
  const next = normalizeChatState(chatState);
  const res = setAiModeState(next.apps.ai, mode);
  next.apps.ai = res.state;
  return { state: next, mode: res.mode };
}

export function appendPlayerAiMessage(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = appendUserAiMessage(next.apps.ai, payload);
  next.apps.ai = res.state;
  return { state: next, threadId: res.threadId, message: res.message, applied: res.applied };
}

export function appendAssistantAiReply(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = appendAssistantAiMessage(next.apps.ai, payload);
  next.apps.ai = res.state;
  return { state: next, threadId: res.threadId, message: res.message, applied: res.applied };
}

export function replaceAssistantAiReply(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = replaceLastAssistantAiMessage(next.apps.ai, payload);
  next.apps.ai = res.state;
  return { state: next, threadId: res.threadId, message: res.message, applied: res.applied };
}

export function setAiChatError(chatState, errorInput) {
  const next = normalizeChatState(chatState);
  const res = setAiLastError(next.apps.ai, errorInput);
  next.apps.ai = res.state;
  return next;
}

export function savePlayerAiPublicDossier(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = setAiPublicDossier(next.apps.ai, payload);
  next.apps.ai = res.state;
  return { state: next, publicDossier: res.publicDossier };
}

export function ensurePlayerAiUserThread(chatState, options = {}) {
  const next = normalizeChatState(chatState);
  const res = ensureAiUserThread(next.apps.ai, options);
  next.apps.ai = res.state;
  return { state: next, thread: res.thread, threadId: res.threadId };
}

export function mergeLiveLobbyUpdate(
  chatState,
  extracted,
  fingerprint = '',
  { charName = '', direction = undefined, isOpen = false, activeScreen = '' } = {}
) {
  const next = normalizeChatState(chatState);
  if (!extracted || !extracted.found || !extracted.ok) {
    return { state: next, applied: false, addedRooms: 0, totalRooms: next.apps.live.rooms.length };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return { state: next, applied: false, addedRooms: 0, totalRooms: next.apps.live.rooms.length };
  }

  const res = applyLiveLobbyPayload(next.apps.live, extracted, { charName, direction });
  next.apps.live = res.state;
  next.apps.live.lastError = null;

  if (res.applied && !(isOpen && activeScreen === 'live')) {
    next.apps.live.unreadCount = Math.min(99, (next.apps.live.unreadCount || 0) + 1);
  }

  if (cleanFingerprint && (res.applied || extracted.empty)) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: res.applied,
    addedRooms: res.addedRooms,
    totalRooms: res.totalRooms,
  };
}

export function selectLiveRoom(chatState, payload = {}, { charName = '', userName = '我' } = {}) {
  const next = normalizeChatState(chatState);
  const res = selectLiveRoomState(next.apps.live, payload, { charName, userName });
  next.apps.live = res.state;
  if (res.room) {
    next.apps.live.unreadCount = 0;
  }
  return { state: next, room: res.room };
}

export function mergeWeChatUpdate(
  chatState,
  extracted,
  fingerprint = '',
  { charName = '', userName = '我', isOpen = false, activeScreen = '' } = {}
) {
  const next = normalizeChatState(chatState);
  if (!extracted || !extracted.found || !extracted.ok) {
    return {
      state: next,
      applied: false,
      addedMoments: 0,
      addedComments: 0,
      addedLikes: 0,
    };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return {
      state: next,
      applied: false,
      addedMoments: 0,
      addedComments: 0,
      addedLikes: 0,
    };
  }

  const res = applyWeChatPayload(next.apps.wechat, extracted, { charName, userName });
  next.apps.wechat = res.state;
  next.apps.wechat.lastError = null;

  const viewingWeChat = Boolean(isOpen && activeScreen === 'wechat');
  if (!viewingWeChat && res.applied) {
    const delta = res.addedMoments > 0 ? res.addedMoments : (res.addedComments > 0 ? 1 : 0);
    if (delta > 0) {
      next.apps.wechat.unreadCount = Math.min(99, (next.apps.wechat.unreadCount || 0) + delta);
    }
  }

  if (cleanFingerprint && (res.applied || extracted.empty)) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: res.applied,
    addedMoments: res.addedMoments,
    addedComments: res.addedComments,
    addedLikes: res.addedLikes,
  };
}

export function publishPlayerWeChatMoment(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = addPlayerWeChatMoment(next.apps.wechat, payload);
  next.apps.wechat = res.state;
  return { state: next, moment: res.moment };
}

export function togglePlayerWeChatLike(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = toggleWeChatMomentLike(next.apps.wechat, payload);
  next.apps.wechat = res.state;
  return { state: next, liked: res.liked, moment: res.moment };
}

export function commentPlayerWeChatMoment(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = addWeChatMomentComment(next.apps.wechat, payload);
  next.apps.wechat = res.state;
  return { state: next, comment: res.comment, moment: res.moment };
}

export function deletePlayerWeChatComment(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = deleteWeChatMomentComment(next.apps.wechat, payload);
  next.apps.wechat = res.state;
  return { state: next, deleted: res.deleted, deletedId: res.deletedId };
}

export function deletePlayerWeChatMoment(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = deleteWeChatMoment(next.apps.wechat, payload);
  next.apps.wechat = res.state;
  return { state: next, deleted: res.deleted, deletedId: res.deletedId };
}

export function editPlayerWeChatMoment(chatState, payload = {}) {
  const next = normalizeChatState(chatState);
  const res = updateWeChatMomentItem(next.apps.wechat, payload);
  next.apps.wechat = res.state;
  return { state: next, moment: res.moment };
}

export function clearWeChatUnreadCount(chatState) {
  const next = normalizeChatState(chatState);
  const res = clearWeChatUnread(next.apps.wechat);
  next.apps.wechat = res.state;
  return next;
}

export function mergeContactsUpdate(
  chatState,
  extracted,
  fingerprint = '',
  { userName = '', isOpen = false, activeScreen = '', respectAutoSync = false } = {}
) {
  const next = normalizeChatState(chatState);
  if (!extracted || !extracted.found || !extracted.ok) {
    return {
      state: next,
      applied: false,
      addedCount: 0,
      updatedCount: 0,
      myCardUpdated: false,
    };
  }

  const cleanFingerprint = typeof fingerprint === 'string' ? fingerprint.trim() : '';
  if (cleanFingerprint && next.processedFingerprints.includes(cleanFingerprint)) {
    return {
      state: next,
      applied: false,
      addedCount: 0,
      updatedCount: 0,
      myCardUpdated: false,
    };
  }

  const viewingContacts = Boolean(isOpen && activeScreen === 'contacts');
  const res = applyContactsPayload(next.apps.contacts, extracted, {
    userName,
    isOpen: viewingContacts,
    respectAutoSync,
  });
  next.apps.contacts = res.state;
  next.apps.contacts.lastError = null;
  backfillIncompleteProfilesCrossApp(next);

  if (cleanFingerprint && (res.applied || extracted.empty)) {
    next.processedFingerprints.push(cleanFingerprint);
    if (next.processedFingerprints.length > MAX_FINGERPRINTS) {
      next.processedFingerprints = next.processedFingerprints.slice(-MAX_FINGERPRINTS);
    }
  }

  return {
    state: next,
    applied: res.applied,
    addedCount: res.addedCount,
    updatedCount: res.updatedCount,
    myCardUpdated: res.myCardUpdated,
  };
}

export function saveManualContactEntry(chatState, entry = {}, { userName = '' } = {}) {
  const next = normalizeChatState(chatState);
  const res = upsertManualContact(next.apps.contacts, entry, { userName });
  next.apps.contacts = res.state;
  backfillIncompleteProfilesCrossApp(next);
  const latestItem = res.item ? next.apps.contacts.items.find((it) => it.id === res.item.id) || res.item : null;
  return { state: next, item: latestItem ? { ...latestItem } : null, created: res.created };
}

export function removeContactEntry(chatState, target, { userName = '' } = {}) {
  const next = normalizeChatState(chatState);
  const res = deleteContactEntry(next.apps.contacts, target, { userName });
  next.apps.contacts = res.state;
  return { state: next, removed: res.removed, deletedId: res.deletedId };
}

export function saveMyContactCard(chatState, patch = {}, { userName = '' } = {}) {
  const next = normalizeChatState(chatState);
  const res = updateMyContactCard(next.apps.contacts, patch, { userName });
  next.apps.contacts = res.state;
  return { state: next, myCard: res.myCard };
}

export function toggleContactsAutoSyncState(chatState, enabled, { userName = '' } = {}) {
  const next = normalizeChatState(chatState);
  const res = setContactsAutoSync(next.apps.contacts, enabled, { userName });
  next.apps.contacts = res.state;
  return { state: next, autoSyncFromStory: res.autoSyncFromStory };
}

export function clearContactsUnreadCount(chatState, { userName = '' } = {}) {
  const next = normalizeChatState(chatState);
  const res = clearContactsUnread(next.apps.contacts, { userName });
  next.apps.contacts = res.state;
  return next;
}

export function clearXUnread(chatState) {
  return markPlayerXNotificationsRead(chatState, { all: true });
}

export function summarizeChatStateCounts(chatState) {
  const safe = normalizeChatState(chatState);
  const apps = safe.apps || {};

  const weiboPosts = Array.isArray(apps.weibo?.posts) ? apps.weibo.posts.length : 0;
  const weiboHotSearches = Array.isArray(apps.weibo?.hotSearches) ? apps.weibo.hotSearches.length : 0;
  const wechatMoments = Array.isArray(apps.wechat?.moments) ? apps.wechat.moments.length : 0;

  const rawImContacts = Array.isArray(apps.imessage?.contacts) ? apps.imessage.contacts : [];
  let imessageContacts = 0;
  let imessageMessages = 0;
  for (const contact of rawImContacts) {
    if (!isPlainObject(contact)) continue;
    const msgCount = Array.isArray(contact.messages) ? contact.messages.length : 0;
    imessageMessages += msgCount;
    if (msgCount > 0 || clampString(contact.original, 40, '')) {
      imessageContacts += 1;
    }
  }

  const forumPosts = Array.isArray(apps.forum?.posts) ? apps.forum.posts.length : 0;
  const facebookPosts = Array.isArray(apps.facebook?.posts) ? apps.facebook.posts.length : 0;

  const liveRooms = Array.isArray(apps.live?.rooms) ? apps.live.rooms.length : 0;
  const liveScenes = Array.isArray(apps.live?.scenes) ? apps.live.scenes.length : 0;
  const liveComments = Array.isArray(apps.live?.comments) ? apps.live.comments.length : 0;
  const liveItems = liveRooms + liveScenes + liveComments;

  const xPosts = Array.isArray(apps.x?.posts) ? apps.x.posts.length : 0;
  const contactsCount = Array.isArray(apps.contacts?.items) ? apps.contacts.items.length : 0;

  const rawAiThreads = Array.isArray(apps.ai?.threads) ? apps.ai.threads : [];
  let aiMessages = 0;
  for (const thread of rawAiThreads) {
    if (isPlainObject(thread) && Array.isArray(thread.messages)) {
      aiMessages += thread.messages.length;
    }
  }

  const notesCount = Array.isArray(apps.notes?.items) ? apps.notes.items.length : 0;
  const photosCount = Array.isArray(apps.photos?.items) ? apps.photos.items.length : 0;
  const chatAvatarsCount = isPlainObject(safe.avatars) ? Object.keys(safe.avatars).length : 0;

  const totalItems =
    weiboPosts
    + weiboHotSearches
    + wechatMoments
    + imessageMessages
    + (imessageMessages === 0 ? imessageContacts : 0)
    + forumPosts
    + facebookPosts
    + liveItems
    + xPosts
    + contactsCount
    + aiMessages
    + notesCount
    + photosCount;

  return {
    weiboPosts,
    weiboHotSearches,
    wechatMoments,
    imessageContacts,
    imessageMessages,
    forumPosts,
    facebookPosts,
    liveItems,
    xPosts,
    contactsCount,
    aiMessages,
    notesCount,
    photosCount,
    chatAvatarsCount,
    totalItems,
  };
}

export function buildPhoneDataExportPayload({ chatState, charName = '', userName = '', chatId = '' } = {}) {
  return {
    format: PHONE_DATA_EXPORT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    meta: {
      charName: clampString(charName, 80, ''),
      userName: clampString(userName, 80, ''),
      chatId: clampString(chatId, 160, ''),
    },
    chatState: normalizeChatState(chatState),
  };
}

const BACKUP_PRIMARY_LISTS = {
  weibo: ['posts', 'hotSearches'],
  imessage: ['contacts'],
  forum: ['posts'],
  facebook: ['posts', 'stories', 'people'],
  live: ['rooms', 'scenes', 'comments'],
  x: ['posts'],
  wechat: ['moments'],
  contacts: ['items'],
  ai: ['threads'],
  notes: ['items'],
  photos: ['items'],
};

// Validate the original shape before normalization can turn unrelated data into an empty chat.
function hasBackupRecords(apps) {
  if (!isPlainObject(apps)) return false;
  let recognized = false;
  for (const [id, fields] of Object.entries(BACKUP_PRIMARY_LISTS)) {
    if (!Object.hasOwn(apps, id)) continue;
    const app = apps[id];
    if (!isPlainObject(app) || !fields.some((key) => Object.hasOwn(app, key))) return false;
    for (const key of fields) {
      if (!Object.hasOwn(app, key)) continue;
      const allowLegacyStringRow = id === 'weibo' && key === 'hotSearches';
      if (
        !Array.isArray(app[key])
        || !app[key].every((row) =>
          (isPlainObject(row) && Object.keys(row).length > 0)
          || (allowLegacyStringRow && typeof row === 'string' && row.trim().length > 0)
        )
      ) {
        return false;
      }
    }
    recognized = true;
  }
  for (const thread of apps.ai?.threads ?? []) {
    if ('messages' in thread && (!Array.isArray(thread.messages) || !thread.messages.every(isPlainObject))) {
      return false;
    }
  }
  for (const contact of apps.imessage?.contacts ?? []) {
    if (!(typeof contact.name === 'string' && contact.name.trim()) && !Array.isArray(contact.members)) return false;
    if ('messages' in contact && (!Array.isArray(contact.messages) || !contact.messages.every(isPlainObject))) return false;
  }
  return recognized;
}

export function parsePhoneDataImportPayload(jsonText) {
  const INVALID_ERR = '这不是有效的小手机数据备份 JSON 文件';
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, error: INVALID_ERR };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: INVALID_ERR };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: INVALID_ERR };
  }

  const formal = Object.hasOwn(parsed, 'format');
  if (formal && parsed.format !== PHONE_DATA_EXPORT_FORMAT) {
    return { ok: false, error: '备份格式不匹配，已保留当前聊天。' };
  }
  const candidate = formal || Object.hasOwn(parsed, 'chatState') ? parsed.chatState : parsed;
  if (!isPlainObject(candidate) || (candidate !== parsed && 'format' in candidate)
      || !hasBackupRecords(candidate.apps)) {
    return { ok: false, error: INVALID_ERR };
  }
  const isSupportedSchemaVer = (v) => Number.isInteger(v) && v >= 1 && v <= SCHEMA_VERSION;
  if (((formal || 'schemaVersion' in parsed) && !isSupportedSchemaVer(parsed.schemaVersion))
      || ('schemaVersion' in candidate && !isSupportedSchemaVer(candidate.schemaVersion))) {
    return { ok: false, error: '不支持此备份版本，已保留当前聊天。' };
  }

  const rawMeta = isPlainObject(parsed.meta) ? parsed.meta : {};
  const meta = {
    charName: clampString(rawMeta.charName, 80, ''),
    userName: clampString(rawMeta.userName, 80, ''),
    chatId: clampString(rawMeta.chatId, 160, ''),
    exportedAt: clampString(parsed.exportedAt, 64, ''),
  };

  const state = normalizeChatState(candidate);
  // Reject only when the backup contained primary records, yet normalization discarded every single primary record
  // (never reject whole backups just because auxiliary index arrays like `facebook.feedIds` or `notes.selectedDeltaApps`
  // or one invalid `blob:` photo entry were sanitized away while valid posts/messages survived).
  let rawPrimaryTotal = 0;
  let restoredPrimaryTotal = 0;
  for (const [id, fields] of Object.entries(BACKUP_PRIMARY_LISTS)) {
    const rawApp = isPlainObject(candidate.apps?.[id]) ? candidate.apps[id] : null;
    const normApp = state.apps?.[id];
    if (!rawApp || !normApp) continue;
    for (const key of fields) {
      if (Array.isArray(rawApp[key])) rawPrimaryTotal += rawApp[key].length;
      if (Array.isArray(normApp[key])) restoredPrimaryTotal += normApp[key].length;
    }
  }
  const restoredAvatarCount = isPlainObject(state.avatars) ? Object.keys(state.avatars).length : 0;
  if (rawPrimaryTotal > 0 && restoredPrimaryTotal === 0 && restoredAvatarCount === 0) {
    return { ok: false, error: INVALID_ERR };
  }
  return {
    ok: true,
    state,
    meta,
    counts: summarizeChatStateCounts(state),
  };
}

export function clearPhoneChatData(chatState, { keepDesktop = true } = {}) {
  const fresh = createDefaultChatState();
  if (keepDesktop !== false && isPlainObject(chatState?.desktop)) {
    fresh.desktop = normalizeDesktopState(chatState.desktop);
  }
  fresh.processedFingerprints = [];

  // Explicitly ensure all sub-app content collections & digest sources are empty
  fresh.apps.weibo.hotSearches = [];
  fresh.apps.weibo.posts = [];
  fresh.apps.weibo.contacts = { main: [], alt: [] };
  fresh.apps.weibo.recentRelationLog = '';
  fresh.apps.weibo.lastSummary = '';
  fresh.apps.weibo.unreadCount = 0;

  fresh.apps.imessage.contacts = [];
  fresh.apps.imessage.activeContact = '';
  fresh.apps.imessage.activeContactId = '';
  fresh.apps.imessage.unreadCount = 0;

  fresh.apps.forum.posts = [];
  fresh.apps.forum.activePostId = '';
  fresh.apps.forum.unreadCount = 0;
  fresh.apps.forum.deletedPostIds = [];
  fresh.apps.forum.deletedPostSigs = [];
  fresh.apps.forum.deletedCommentIds = [];
  fresh.apps.forum.deletedCommentSigs = [];

  fresh.apps.facebook.posts = [];
  fresh.apps.facebook.feedIds = [];
  fresh.apps.facebook.stories = [];
  fresh.apps.facebook.people = [];
  fresh.apps.facebook.notifications = [];
  fresh.apps.facebook.processed = [];
  fresh.apps.facebook.events = [];
  fresh.apps.facebook.unreadCount = 0;

  fresh.apps.live.rooms = [];
  fresh.apps.live.scenes = [];
  fresh.apps.live.comments = [];
  fresh.apps.live.contributions = [];
  fresh.apps.live.activeRoomId = '';
  fresh.apps.live.viewMode = 'lobby';
  fresh.apps.live.frameUrl = '';
  fresh.apps.live.unreadCount = 0;

  fresh.apps.x.posts = [];
  fresh.apps.x.trends = [];
  fresh.apps.x.profiles = [];
  fresh.apps.x.notifications = [];
  fresh.apps.x.activePostId = '';
  fresh.apps.x.activeProfileHandle = '';
  fresh.apps.x.unreadCount = 0;

  fresh.apps.wechat.moments = [];
  fresh.apps.wechat.unreadCount = 0;

  fresh.apps.contacts.items = [];
  fresh.apps.contacts.unreadCount = 0;

  fresh.apps.ai.threads = [];
  fresh.apps.ai.activeThreadId = '';
  fresh.apps.ai.publicDossier = { text: '', updatedAt: 0 };

  fresh.apps.notes = createFreshNotesState();
  fresh.apps.photos = createFreshPhotosState();
  fresh.avatars = {};
  fresh.appearances = {};

  return normalizeChatState(fresh);
}

/* -------------------------------------------------------------------------- *
 * Chat-Scoped Avatars & 6-App Media Development Mutators (v0.6.0)
 * -------------------------------------------------------------------------- */

export function setChatAvatar(chatState, { key = '', url = '' } = {}) {
  const next = normalizeChatState(chatState);
  const cleanKey = normalizeCustomAvatarKey(key);
  const cleanUrl = sanitizeCustomMediaUrl(url, { maxDataLen: MAX_CUSTOM_AVATAR_DATA_URL_LEN });
  if (!cleanKey) return next;
  if (!cleanUrl) {
    delete next.avatars[cleanKey];
  } else {
    next.avatars[cleanKey] = cleanUrl;
  }
  return next;
}

export function removeChatAvatar(chatState, { key = '' } = {}) {
  const next = normalizeChatState(chatState);
  const cleanKey = normalizeCustomAvatarKey(key);
  if (cleanKey && next.avatars[cleanKey]) {
    delete next.avatars[cleanKey];
  }
  return next;
}

export function clearAllChatAvatars(chatState) {
  const next = normalizeChatState(chatState);
  next.avatars = {};
  return next;
}

/* -------------------------------------------------------------------------- *
 * Chat-Scoped Appearance Anchor Book Mutators (v0.6.1)
 * -------------------------------------------------------------------------- */

export function upsertChatAppearance(
  chatState,
  { key = '', name = '', tag = '', nl = '', source = 'manual', updatedAt = Date.now() } = {}
) {
  const next = normalizeChatState(chatState);
  const cleanKey = normalizeAppearanceKey(key || name);
  if (!cleanKey) return next;

  const cleanTag = clampString(tag, 1500, '');
  const cleanNl = clampString(nl, 1500, '');
  if (!cleanTag && !cleanNl) {
    delete next.appearances[cleanKey];
    return next;
  }

  const cleanName = clampString(name, 80, '')
    || next.appearances[cleanKey]?.name
    || (cleanKey === '__self__' ? '玩家' : cleanKey);
  const cleanSource = source === 'auto' ? 'auto' : 'manual';
  const ts = Number.isFinite(Number(updatedAt)) && Number(updatedAt) > 0
    ? Math.round(Number(updatedAt))
    : Date.now();

  if (!next.appearances[cleanKey] && Object.keys(next.appearances).length >= MAX_APPEARANCES_PER_CHAT) {
    // Evict oldest auto entry if at cap
    const oldestAuto = Object.entries(next.appearances)
      .filter(([, v]) => v && v.source === 'auto')
      .sort((a, b) => (a[1].updatedAt || 0) - (b[1].updatedAt || 0))[0];
    if (oldestAuto) {
      delete next.appearances[oldestAuto[0]];
    } else {
      return next;
    }
  }

  next.appearances[cleanKey] = {
    name: cleanName,
    tag: cleanTag,
    nl: cleanNl,
    source: cleanSource,
    updatedAt: ts,
  };
  next.appearances = sanitizeChatAppearancesMap(next.appearances);
  return next;
}

export function deleteChatAppearance(chatState, { key = '', name = '' } = {}) {
  const next = normalizeChatState(chatState);
  const keyCandidates = [normalizeAppearanceKey(key), normalizeAppearanceKey(name)].filter(Boolean);
  for (const ck of keyCandidates) {
    if (next.appearances[ck]) {
      delete next.appearances[ck];
    }
  }
  if (name) {
    const targetNorm = normalizeAppearanceKey(name);
    for (const [k, entry] of Object.entries(next.appearances)) {
      if (entry && normalizeAppearanceKey(entry.name) === targetNorm) {
        delete next.appearances[k];
      }
    }
  }
  return next;
}

/**
 * Automatically locks character base appearances extracted from first-stage LLM output
 * (`parsed.baseAppearances`, or first-time fallback from `parsed.characters` when `baseAppearances` is empty).
 * Never overrides characters already present in BaiBai character library or manually locked (`source === 'manual'`).
 */
export function applyAutoAppearancesFromParsed(
  chatState,
  {
    baseAppearances = [],
    characters = [],
    baibaiCharacters = [],
    fallbackTargetKey = '',
    fallbackTargetName = '',
    userName = '',
    now = Date.now(),
  } = {}
) {
  let next = normalizeChatState(chatState);
  const rawBase = Array.isArray(baseAppearances)
    ? baseAppearances.filter((x) => isPlainObject(x) && (clampString(x.tag, 1500, '') || clampString(x.nl, 1500, '')))
    : [];
  const rawChars = Array.isArray(characters)
    ? characters.filter((x) => isPlainObject(x) && (clampString(x.tag, 1500, '') || clampString(x.nl, 1500, '')))
    : [];

  const isFallbackFromChar = rawBase.length === 0;
  const list = isFallbackFromChar ? rawChars : rawBase;
  if (list.length === 0) {
    return { state: next, savedNames: [], changed: false };
  }

  // Skip auto-locking for anonymous / private alt accounts
  if (fallbackTargetKey === '__weibo_alt__' || fallbackTargetKey === '__x_priv__') {
    return { state: next, savedNames: [], changed: false };
  }

  const userNorm = normalizeAppearanceKey(userName);
  const savedNames = [];

  for (const item of list) {
    const resolvedName = clampString(item.name || fallbackTargetName || '', 80, '');
    const tag = clampString(item.tag || '', 1500, '');
    const nl = clampString(item.nl || '', 1500, '');
    if (!resolvedName || (!tag && !nl)) continue;

    const isSelfTarget = fallbackTargetKey === '__self__'
      || (userNorm && normalizeAppearanceKey(resolvedName) === userNorm);

    // 1. Skip if BaiBai character library already defines this character
    const bbiHit = findMatchingBaiBaiCharacter(
      [resolvedName, isSelfTarget ? userName : ''].filter(Boolean),
      baibaiCharacters
    );
    if (bbiHit) continue;

    // 2. Check existing chat appearance record
    const existing = findChatAppearanceEntry(
      next.appearances,
      [resolvedName, isSelfTarget ? '__self__' : ''].filter(Boolean),
      { isSelf: isSelfTarget, userName }
    );
    if (existing?.entry?.source === 'manual') continue;
    if (isFallbackFromChar && existing) continue;

    const storeKey = isSelfTarget ? '__self__' : normalizeAppearanceKey(resolvedName);
    if (!storeKey) continue;

    next = upsertChatAppearance(next, {
      key: storeKey,
      name: isSelfTarget ? (userName || resolvedName) : resolvedName,
      tag,
      nl,
      source: 'auto',
      updatedAt: now,
    });
    savedNames.push(isSelfTarget ? (userName || resolvedName) : resolvedName);
  }

  return { state: next, savedNames, changed: savedNames.length > 0 };
}

export function setWeiboPostGeneratedImage(chatState, { postId = '', mediaIndex = 0, url = '' } = {}) {
  const next = normalizeChatState(chatState);
  const pid = clampString(postId, 120, '');
  const idx = Math.max(0, Math.round(Number(mediaIndex) || 0));
  const cleanUrl = toDisplayImageUrl(url);
  const post = (next.apps.weibo?.posts || []).find((p) => p && p.id === pid);
  if (!post) return next;
  if (!isPlainObject(post.generatedImages)) post.generatedImages = {};
  if (cleanUrl) post.generatedImages[String(idx)] = cleanUrl;
  else delete post.generatedImages[String(idx)];
  return next;
}

export function setWeChatMomentImageUrl(chatState, { momentId = '', mediaIndex = 0, url = '' } = {}) {
  const next = normalizeChatState(chatState);
  const mid = clampString(momentId, 120, '');
  const idx = Math.max(0, Math.round(Number(mediaIndex) || 0));
  const cleanUrl = toDisplayImageUrl(url);
  const moment = (next.apps.wechat?.moments || []).find((m) => m && m.id === mid);
  if (!moment || !Array.isArray(moment.images) || !moment.images[idx]) return next;
  moment.images[idx].url = cleanUrl;
  return next;
}

export function setXPostMediaUrl(chatState, { postId = '', mediaIndex = 0, url = '' } = {}) {
  const next = normalizeChatState(chatState);
  const pid = clampString(postId, 120, '');
  const idx = Math.max(0, Math.round(Number(mediaIndex) || 0));
  const cleanUrl = toDisplayImageUrl(url);
  const post = (next.apps.x?.posts || []).find((p) => p && p.id === pid);
  if (!post || !Array.isArray(post.media) || !post.media[idx]) return next;
  post.media[idx].url = cleanUrl;
  return next;
}

export function setFacebookMediaUrl(chatState, { postId = '', commentId = '', mediaIndex = 0, url = '' } = {}) {
  const next = normalizeChatState(chatState);
  const pid = clampString(postId, 120, '');
  const cid = clampString(commentId, 120, '');
  const idx = Math.max(0, Math.round(Number(mediaIndex) || 0));
  const cleanUrl = toDisplayImageUrl(url);
  const post = (next.apps.facebook?.posts || []).find((p) => p && p.id === pid);
  if (post) {
    if (cid && Array.isArray(post.comments)) {
      const findCmt = (list, depth = 0) => {
        if (!Array.isArray(list) || depth > 32) return null;
        for (const x of list) {
          if (!x) continue;
          if (x.id === cid) return x;
          const sub = findCmt(x.replies, depth + 1);
          if (sub) return sub;
        }
        return null;
      };
      const c = findCmt(post.comments);
      if (c) c.image = cleanUrl;
      return next;
    }
    if (Array.isArray(post.images) && post.images[idx]) {
      post.images[idx].url = cleanUrl;
    }
    return next;
  }
  const story = (next.apps.facebook?.stories || []).find((s) => s && s.id === pid);
  if (story) {
    if (!isPlainObject(story.image)) {
      story.image = { url: cleanUrl, alt: story.text || 'Story moment' };
    } else {
      story.image.url = cleanUrl;
    }
  }
  return next;
}

export function setRedditPostGeneratedMedia(chatState, { postId = '', mediaIndex = 0, url = '' } = {}) {
  const next = normalizeChatState(chatState);
  const pid = clampString(postId, 120, '');
  const idx = Math.max(0, Math.round(Number(mediaIndex) || 0));
  const cleanUrl = toDisplayImageUrl(url);
  const post = (next.apps.forum?.posts || []).find((p) => p && p.id === pid);
  if (!post) return next;
  if (!isPlainObject(post.generatedMedia)) post.generatedMedia = {};
  if (cleanUrl) post.generatedMedia[String(idx)] = cleanUrl;
  else delete post.generatedMedia[String(idx)];
  return next;
}

export function setIMessageGeneratedImage(chatState, { contactId = '', contactName = '', messageId = '', url = '' } = {}) {
  const next = normalizeChatState(chatState);
  const mid = clampString(messageId, 120, '');
  const cleanUrl = sanitizeGeneratedImageUrl(url);
  const contacts = Array.isArray(next.apps.imessage?.contacts) ? next.apps.imessage.contacts : [];
  const targetContact = contacts.find((c) => (
    (contactId && c.id === contactId)
    || (contactName && c.name === contactName)
  )) || contacts.find((c) => Array.isArray(c.messages) && c.messages.some((m) => m && m.id === mid));
  if (!targetContact || !Array.isArray(targetContact.messages)) return next;
  const msg = targetContact.messages.find((m) => m && m.id === mid);
  if (msg) {
    msg.imageUrl = cleanUrl;
  }
  return next;
}

export function setLiveRoomFrameUrl(chatState, { roomId = '', sceneId = '', url = '' } = {}) {
  const next = normalizeChatState(chatState);
  const trimmed = String(url || '').trim();
  const cleanUrl = trimmed ? (toDisplayImageUrl(trimmed) || sanitizeGeneratedImageUrl(trimmed)) : '';
  const lv = next.apps.live;
  if (!lv) return next;

  const explicitRid = clampString(roomId, 120, '');
  const rid = explicitRid || clampString(lv.activeRoomId, 120, '');
  const sid = clampString(sceneId, 120, '');
  const rooms = Array.isArray(lv.rooms) ? lv.rooms : [];
  const targetRoom = rid ? (rooms.find((r) => r && r.id === rid) || null) : null;

  if (targetRoom) {
    targetRoom.frameUrl = cleanUrl;
    if (sid && Array.isArray(targetRoom.scenes)) {
      const targetScene = targetRoom.scenes.find((s) => s && s.id === sid);
      if (targetScene) {
        if (cleanUrl) targetScene.imageUrl = cleanUrl;
        else delete targetScene.imageUrl;
      }
    }
  }

  const shouldSyncTopLevel =
    lv.viewMode === 'room' &&
    (!explicitRid || (Boolean(lv.activeRoomId) && (lv.activeRoomId === targetRoom?.id || lv.activeRoomId === rid)));
  if (shouldSyncTopLevel) {
    lv.frameUrl = cleanUrl;
    if (sid && Array.isArray(lv.scenes)) {
      const activeScene = lv.scenes.find((s) => s && s.id === sid);
      if (activeScene) {
        if (cleanUrl) activeScene.imageUrl = cleanUrl;
        else delete activeScene.imageUrl;
      }
    }
  }

  return next;
}
