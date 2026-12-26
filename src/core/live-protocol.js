export const LIVE_TAG_OPEN = '<live-room>';
export const LIVE_TAG_CLOSE = '</live-room>';
export const LIVE_LOBBY_TAG_OPEN = '<live-lobby>';
export const LIVE_LOBBY_TAG_CLOSE = '</live-lobby>';

export const LIVE_COVER_TONES = Object.freeze(['amber', 'rose', 'indigo', 'emerald', 'violet']);

export const LIVE_QTY_OPTIONS = Object.freeze([1, 10, 66, 188, 520, 1314]);
export const LIVE_QTY_MAX = 9999;

export const LIVE_GIFTS = Object.freeze([
  Object.freeze({ id: 'heart', name: '小心心', price: 1, level: 1 }),
  Object.freeze({ id: 'rose', name: '玫瑰', price: 1, level: 1 }),
  Object.freeze({ id: 'beer', name: '大啤酒', price: 2, level: 1 }),
  Object.freeze({ id: 'lollipop', name: '棒棒糖', price: 9, level: 1 }),
  Object.freeze({ id: 'donut', name: '甜甜圈', price: 52, level: 2 }),
  Object.freeze({ id: 'kiss', name: '亲吻', price: 99, level: 2 }),
  Object.freeze({ id: 'crown', name: '皇冠', price: 199, level: 2 }),
  Object.freeze({ id: 'firework', name: '浪漫烟花', price: 520, level: 3 }),
  Object.freeze({ id: 'car', name: '豪华跑车', price: 1200, level: 3 }),
  Object.freeze({ id: 'castle', name: '梦幻城堡', price: 5200, level: 3 }),
  Object.freeze({ id: 'rocket', name: '火箭', price: 10000, level: 3 }),
  Object.freeze({ id: 'carnival', name: '嘉年华', price: 30000, level: 3 }),
]);

const MAX_SCENES = 40;
const MAX_COMMENTS = 60;
const MAX_CONTRIBUTIONS = 40;
const MAX_ROOMS = 12;
const DEFAULT_TITLE = '深夜小剧场直播';
const DEFAULT_HOST_TAG = '深夜直播';
const DEFAULT_ONLINE = 1284;
const DEFAULT_PLAYER_LEVEL = 9;

const LIVE_BLOCK_REGEX =
  /<(live-room|live_room|livestream)\b[^>]*>([\s\S]*?)<\/\1[ \t]*>/gi;

const LIVE_LOBBY_BLOCK_REGEX =
  /<(live-lobby|live_lobby|live-room|live_room|livestream)\b[^>]*>([\s\S]*?)<\/\1[ \t]*>/gi;

const LIVE_OPEN_TAG_REGEX = /<(live-room|live_room|livestream|live-lobby|live_lobby)\b[^>]*>/i;

const INLINE_REASONING_REGEX =
  /(<(live-room|live_room|livestream|live-lobby|live_lobby)\b[^>]*>[\s\S]*?<\/\2[ \t]*>)|<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\3[ \t]*>|$)/gi;

const DISPLAY_STRIP_REGEX =
  /(<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\2[ \t]*>|$))|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<(live-room|live_room|livestream|live-lobby|live_lobby)\b[^>]*>[\s\S]*?<\/\3[ \t]*>(?:[ \t]*\r?\n[ \t]*```)?|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<(live-room|live_room|livestream|live-lobby|live_lobby)\b[^>]*>[\s\S]*$/gi;

const EXCLUDED_CHARS = /[\x00-\x08\x0b-\x1f\x7f]/g;
const SAFE_LIVE_LOCAL_IMAGE_RE = /^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/;
const SAFE_LIVE_HTTP_IMAGE_RE = /^https?:\/\/[^\s"'<>\\()]+$/i;
const SAFE_LIVE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;

function cleanLiveFrameUrl(raw, maxDataLen = 4 * 1024 * 1024) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/[\x00-\x1f"'<>()\\]/.test(trimmed)) return '';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:image/svg')) {
    return '';
  }
  if (SAFE_LIVE_LOCAL_IMAGE_RE.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.length > 1024) return '';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  if (SAFE_LIVE_HTTP_IMAGE_RE.test(trimmed)) {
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
  const dataMatch = trimmed.match(SAFE_LIVE_DATA_IMAGE_RE);
  if (dataMatch) {
    const cleanB64 = dataMatch[2].replace(/\s+/g, '');
    const normalized = `data:image/${dataMatch[1].toLowerCase()};base64,${cleanB64}`;
    return normalized.length <= maxDataLen ? normalized : '';
  }
  return '';
}

const GIFT_BY_ID = new Map(LIVE_GIFTS.map((gift) => [gift.id.toLowerCase(), gift]));
const GIFT_BY_NAME = new Map(LIVE_GIFTS.map((gift) => [gift.name, gift]));

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value, maxLen = 600, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  const cleaned = value.replace(EXCLUDED_CHARS, '').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function cleanMultiline(value, maxLen = 2000, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  const cleaned = value
    .replace(EXCLUDED_CHARS, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\\n/g, '\n')
    .trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

const LIVE_REDUNDANT_ORG_TAIL_RE =
  /^(.{2,}(?:集团|公司|企业|重工|科技|传媒|影业|娱乐|工作室|大学|学院|博物院|大剧院|剧院|交响乐团|电视台|日报|晚报|战队|俱乐部|协会|中心))(?:的)?(?:官方直播间|官方直播号|官方直播账号|官方账号|官方帐号|官方频道|官微|官博)$/i;
const LIVE_REDUNDANT_EN_ORG_TAIL_RE =
  /^(.{2,}\b(?:Group|Corp|Studio|Studios|University|Museum|Gaming|Esports|Media|News|Pictures|Entertainment))\s+(?:Official\s+(?:Live|Stream|Channel|Account)|Official\s+Account)$/i;

function cleanLiveHostDisplayName(rawName, fallback = '') {
  const clean = cleanText(rawName, 48, fallback);
  if (!clean) return fallback;
  const m1 = clean.match(LIVE_REDUNDANT_ORG_TAIL_RE);
  if (m1 && m1[1]) return m1[1].trim();
  const m2 = clean.match(LIVE_REDUNDANT_EN_ORG_TAIL_RE);
  if (m2 && m2[1]) return m2[1].trim();
  return clean;
}

function firstChar(text) {
  const clean = cleanText(text, 48, '');
  if (!clean) return '';
  return [...clean][0] || '';
}

function parseSocialCountWithFallback(rawVal) {
  const allowLowerM = true;
  const parseCore = (value) => {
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
  };
  const direct = parseCore(rawVal);
  if (direct !== null) return direct;
  if (typeof rawVal === 'string') {
    const compact = rawVal.replace(/[,，\s]+/g, '');
    const emb = compact.match(/[+-]?\d+(?:\.\d+)?(?:(?:亿\d+(?:\.\d+)?(?:千万|百万|万|[wW]|千|[kK]))|(?:亿\d{2,4})|(?:亿[1-9])|(?:(?:万|[wW])\d+(?:\.\d+)?(?:千|[kK]|百))|(?:(?:万|[wW])\d{3,4})|(?:(?:万|[wW])[1-9])|(?:千[1-9])|十亿|亿|千万|百万|万|千|[bBmMwWkK])?/);
    if (emb && emb[0]) {
      const sub = parseCore(emb[0]);
      if (sub !== null) return sub;
    }
  }
  return null;
}

function parseNumericCount(value, fallback = 0, min = 0, max = 999999999) {
  const parsed = parseSocialCountWithFallback(value);
  if (parsed === null || !Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function clampQty(value, fallback = 1) {
  return parseNumericCount(value, fallback, 1, LIVE_QTY_MAX);
}

function clampLevel(value, fallback = 0) {
  return parseNumericCount(value, fallback, 0, 99);
}

function stableHash(input) {
  let hash = 2166136261;
  const text = String(input || '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

let uniqueCounter = 0;
function makeRuntimeId(prefix, seed = '') {
  uniqueCounter += 1;
  return `${prefix}_${stableHash(`${seed}|${Date.now()}|${uniqueCounter}`)}`;
}

function stripReasoningOutsideLive(text) {
  if (typeof text !== 'string' || !text) return '';
  INLINE_REASONING_REGEX.lastIndex = 0;
  return text.replace(INLINE_REASONING_REGEX, (match, liveBlock) => {
    if (liveBlock) return liveBlock;
    return '';
  });
}

function normalizeStatusValue(value) {
  const raw = cleanText(value, 32, '').toLowerCase();
  if (!raw) return '';
  if (/^(ended|end|offline|closed|stop|stopped|已下播|下播|已结束|结束)$/.test(raw)) {
    return 'ended';
  }
  if (/^(live|online|streaming|on|直播中|开播|正在直播)$/.test(raw)) {
    return 'live';
  }
  return '';
}

function isSelfSender(sender, userName = '我') {
  const cleanSender = cleanText(sender, 48, '');
  if (!cleanSender) return false;
  if (/^(我|me|self|user|\{\{user\}\})$/i.test(cleanSender)) return true;
  const cleanUser = cleanText(userName, 48, '');
  return Boolean(cleanUser && cleanSender.toLowerCase() === cleanUser.toLowerCase());
}

function normalizeContributionsList(list) {
  const byName = new Map();
  if (Array.isArray(list)) {
    for (const item of list) {
      if (!isPlainObject(item)) continue;
      const name = cleanText(item.name ?? item.user, 48, '');
      const value = parseNumericCount(item.value ?? item.score ?? item.amount, 0, 0, 999999999);
      if (!name || value <= 0) continue;
      const existing = byName.get(name);
      if (!existing || value > existing.value) {
        byName.set(name, { name, value });
      }
    }
  }
  return Array.from(byName.values())
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'zh-Hans-CN'))
    .slice(0, MAX_CONTRIBUTIONS);
}

function normalizeGiftEvent(raw) {
  if (!isPlainObject(raw)) return null;
  const resolved = resolveLiveGift(raw.giftId || raw.giftName || raw.gift);
  const giftId = resolved ? resolved.id : cleanText(raw.giftId, 32, '');
  const giftName = resolved ? resolved.name : cleanText(raw.giftName, 48, '');
  if (!giftId && !giftName) return null;
  const giftPrice = resolved
    ? resolved.price
    : parseNumericCount(raw.giftPrice, 1, 1, 999999999);
  const giftLevel = resolved
    ? resolved.level
    : parseNumericCount(raw.giftLevel, 1, 1, 3);
  const sender = cleanText(raw.sender ?? raw.user, 48, '观众');
  const qty = clampQty(raw.qty ?? raw.count, 1);
  const lv = clampLevel(raw.lv ?? raw.level, 0);
  const message = cleanText(raw.message ?? raw.text, 240, '');
  const id = cleanText(raw.id, 80, '') || `ge_${stableHash(`${sender}|${giftId}|${qty}|${message}`)}`;
  return {
    id,
    sender,
    lv,
    giftId: giftId || 'heart',
    giftName: giftName || '小心心',
    giftPrice,
    giftLevel,
    qty,
    message,
  };
}

function normalizeCommentRow(raw, idx) {
  if (!isPlainObject(raw)) return null;
  const kindRaw = cleanText(raw.kind, 16, 'chat').toLowerCase();
  const kind = ['chat', 'self', 'sys', 'gift'].includes(kindRaw) ? kindRaw : 'chat';
  const text = cleanText(raw.text ?? raw.message, 320, '');
  const user = kind === 'sys' ? '' : cleanText(raw.user ?? raw.sender, 48, kind === 'self' ? '我' : '观众');
  const lv = kind === 'sys' ? 0 : clampLevel(raw.lv ?? raw.level, 0);

  if (kind === 'gift') {
    const resolved = resolveLiveGift(raw.giftId || raw.giftName || raw.gift);
    const giftId = resolved ? resolved.id : cleanText(raw.giftId, 32, 'heart') || 'heart';
    const giftName = resolved ? resolved.name : cleanText(raw.giftName, 48, '小心心') || '小心心';
    const giftPrice = resolved ? resolved.price : parseNumericCount(raw.giftPrice, 1, 1, 999999999);
    const giftLevel = resolved ? resolved.level : parseNumericCount(raw.giftLevel, 1, 1, 3);
    const qty = clampQty(raw.qty ?? raw.count, 1);
    const id = cleanText(raw.id, 80, '') || `lc_${idx}_${stableHash(`${user}|${giftId}|${qty}|${text}`)}`;
    return {
      id,
      kind: 'gift',
      user,
      lv,
      text,
      giftId,
      giftName,
      giftPrice,
      giftLevel,
      qty,
    };
  }

  if (!text) return null;
  const id = cleanText(raw.id, 80, '') || `lc_${idx}_${stableHash(`${kind}|${user}|${text}`)}`;
  return {
    id,
    kind,
    user,
    lv,
    text,
    giftId: '',
    giftName: '',
    giftPrice: 0,
    giftLevel: 0,
    qty: 0,
  };
}

function normalizeSceneRow(raw, idx) {
  if (typeof raw === 'string') {
    const text = cleanMultiline(raw, 1200, '');
    if (!text) return null;
    return { id: `ls_${idx}_${stableHash(text)}`, text };
  }
  if (!isPlainObject(raw)) return null;
  const text = cleanMultiline(raw.text, 1200, '');
  if (!text) return null;
  const id = cleanText(raw.id, 80, '') || `ls_${idx}_${stableHash(text)}`;
  const imageUrl = cleanLiveFrameUrl(raw.imageUrl);
  return imageUrl ? { id, text, imageUrl } : { id, text };
}

function hashToneSeed(seed) {
  let h = 0;
  const text = String(seed || 'live');
  for (let i = 0; i < text.length; i += 1) {
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  }
  return LIVE_COVER_TONES[h % LIVE_COVER_TONES.length];
}

function normalizeCoverTone(value, fallbackSeed = '') {
  const raw = cleanText(value, 24, '').toLowerCase();
  if (LIVE_COVER_TONES.includes(raw)) return raw;
  if (/^(warm|gold|orange|sunset|暖|琥珀|暖金|橙)$/.test(raw)) return 'amber';
  if (/^(pink|crimson|red|coral|粉|玫瑰|绯红|红)$/.test(raw)) return 'rose';
  if (/^(blue|night|navy|cyan|midnight|蓝|靛蓝|深海|夜色)$/.test(raw)) return 'indigo';
  if (/^(green|teal|mint|forest|绿|翡翠|青绿|松绿)$/.test(raw)) return 'emerald';
  if (/^(purple|neon|lilac|magenta|紫|霓虹|紫罗兰)$/.test(raw)) return 'violet';
  return hashToneSeed(fallbackSeed);
}

function normalizeRoomItem(raw, idx = 0, fallbackHost = '') {
  if (!isPlainObject(raw)) return null;
  const hostName = cleanLiveHostDisplayName(
    raw.hostName ?? raw.streamerName ?? raw.host ?? raw.streamer,
    fallbackHost
  );
  const title = cleanText(raw.title, 80, DEFAULT_TITLE) || DEFAULT_TITLE;
  if (!hostName && !cleanText(raw.title, 80, '') && !cleanText(raw.previewSnippet, 260, '')) {
    return null;
  }
  const safeHost = hostName || '神秘主播';
  const id =
    cleanText(raw.id ?? raw.roomId, 64, '') ||
    `room_${stableHash(`${safeHost}|${title}|${idx}`)}`;
  const hostTag =
    cleanText(raw.hostTag ?? raw.tag ?? raw.category, 32, DEFAULT_HOST_TAG) || DEFAULT_HOST_TAG;
  const status = normalizeStatusValue(raw.status) === 'ended' ? 'ended' : 'live';
  const onlineCount = parseNumericCount(raw.onlineCount, DEFAULT_ONLINE, 0, 999999999);

  const scenes = (Array.isArray(raw.scenes) ? raw.scenes : [])
    .map((item, sIdx) => normalizeSceneRow(item, sIdx))
    .filter(Boolean)
    .slice(-MAX_SCENES);

  const comments = (Array.isArray(raw.comments) ? raw.comments : [])
    .map((item, cIdx) => normalizeCommentRow(item, cIdx))
    .filter(Boolean)
    .slice(-MAX_COMMENTS);

  const contributions = normalizeContributionsList(raw.contributions);
  const fallbackPreview =
    scenes.length > 0 ? cleanMultiline(scenes[scenes.length - 1].text, 220, '') : '';
  const previewSnippet = cleanMultiline(
    raw.previewSnippet ?? raw.preview ?? fallbackPreview,
    260,
    fallbackPreview || `「${safeHost}」正在直播：${title}`
  );

  if (scenes.length === 0 && previewSnippet) {
    scenes.push({
      id: `ls_0_${stableHash(`${id}|${previewSnippet}`)}`,
      text: previewSnippet,
    });
  }

  return {
    id,
    hostName: safeHost,
    hostTag,
    title,
    status,
    onlineCount,
    previewSnippet,
    coverTone: normalizeCoverTone(raw.coverTone ?? raw.tone, `${safeHost}|${id}`),
    frameUrl: cleanLiveFrameUrl(raw.frameUrl),
    followed: raw.followed === true,
    likeCount: parseNumericCount(raw.likeCount ?? raw.likes, 0, 0, 999999999),
    scenes,
    comments,
    contributions,
  };
}

function normalizeRoomsList(rawRooms, fallbackHost = '') {
  if (!Array.isArray(rawRooms)) return [];
  const seenIds = new Set();
  const list = [];
  for (let i = 0; i < rawRooms.length; i += 1) {
    const norm = normalizeRoomItem(rawRooms[i], i, i === 0 ? fallbackHost : '');
    if (!norm) continue;
    let uniqueId = norm.id;
    if (seenIds.has(uniqueId)) {
      uniqueId = `${norm.id}_${i}`;
    }
    seenIds.add(uniqueId);
    list.push(uniqueId === norm.id ? norm : { ...norm, id: uniqueId });
    if (list.length >= MAX_ROOMS) break;
  }
  return list;
}

function syncTopLevelToActiveRoom(state) {
  if (!state || !state.activeRoomId || !Array.isArray(state.rooms) || state.rooms.length === 0) {
    return;
  }
  const idx = state.rooms.findIndex((r) => r.id === state.activeRoomId);
  if (idx < 0) return;
  const current = state.rooms[idx];
  const latestSceneText =
    state.scenes.length > 0
      ? cleanMultiline(state.scenes[state.scenes.length - 1].text, 220, current.previewSnippet)
      : current.previewSnippet;
  state.rooms[idx] = {
    ...current,
    hostName: state.streamerName || current.hostName,
    title: state.title || current.title,
    status: state.status === 'ended' ? 'ended' : 'live',
    onlineCount: state.onlineCount,
    followed: state.followed,
    likeCount: state.likes,
    frameUrl: cleanLiveFrameUrl(state.frameUrl) || current.frameUrl || '',
    previewSnippet: latestSceneText || current.previewSnippet,
    scenes: state.scenes.map((s) => ({ ...s })),
    comments: state.comments.map((c) => ({ ...c })),
    contributions: state.contributions.map((c) => ({ ...c })),
  };
}

/**
 * Resolves a built-in live gift by case-insensitive id or exact Chinese name.
 */
export function resolveLiveGift(idOrName) {
  if (typeof idOrName !== 'string') return null;
  const trimmed = idOrName.trim();
  if (!trimmed) return null;
  const byId = GIFT_BY_ID.get(trimmed.toLowerCase());
  if (byId) return byId;
  const byName = GIFT_BY_NAME.get(trimmed);
  if (byName) return byName;
  return null;
}

/**
 * Creates a fresh live room state conforming to the frozen `chatState.apps.live` shape.
 * Empty `charName` leaves `streamerName` empty so UI & prompts fall back dynamically.
 */
export function createFreshLiveState(charName = '') {
  const cleanHost = cleanText(charName, 48, '');
  return {
    viewMode: 'lobby',
    activeRoomId: '',
    directionDraft: '',
    playerHandle: '',
    rooms: [],
    streamerName: cleanHost,
    streamerAvatarText: firstChar(cleanHost),
    title: DEFAULT_TITLE,
    status: 'live',
    onlineCount: DEFAULT_ONLINE,
    likes: 0,
    followed: false,
    ambientOn: true,
    frameUrl: '',
    playerLevel: DEFAULT_PLAYER_LEVEL,
    scenes: [],
    comments: [],
    contributions: [],
    lastGiftEvent: null,
    unreadCount: 0,
    lastError: null,
  };
}

/**
 * Deep-normalizes raw stored or partial live room state without mutating the input.
 */
export function normalizeLiveState(raw, charName = '') {
  const src = isPlainObject(raw) ? raw : {};
  const fallbackHost = cleanText(charName, 48, '');
  const streamerName = cleanText(src.streamerName, 48, '') || fallbackHost;
  const explicitAvatar = cleanText(src.streamerAvatarText, 4, '');
  const streamerAvatarText = explicitAvatar ? firstChar(explicitAvatar) : firstChar(streamerName);

  const scenes = (Array.isArray(src.scenes) ? src.scenes : [])
    .map((item, idx) => normalizeSceneRow(item, idx))
    .filter(Boolean)
    .slice(-MAX_SCENES);

  const comments = (Array.isArray(src.comments) ? src.comments : [])
    .map((item, idx) => normalizeCommentRow(item, idx))
    .filter(Boolean)
    .slice(-MAX_COMMENTS);

  const contributions = normalizeContributionsList(src.contributions);
  const lastGiftEvent = normalizeGiftEvent(src.lastGiftEvent);
  const rooms = normalizeRoomsList(src.rooms, fallbackHost);
  const viewMode = src.viewMode === 'room' ? 'room' : 'lobby';
  const rawActiveId = cleanText(src.activeRoomId, 64, '');
  const activeRoomId =
    rawActiveId && rooms.some((r) => r.id === rawActiveId)
      ? rawActiveId
      : viewMode === 'room' && rooms.length > 0
        ? (rooms.find((r) => r.hostName === streamerName)?.id || rooms[0].id)
        : rawActiveId;
  const directionDraft = cleanText(src.directionDraft, 160, '');
  const playerHandle = cleanText(src.playerHandle, 36, '').replace(/^@+/, '');
  const rawFrame = cleanLiveFrameUrl(src.frameUrl);
  const activeRoomObj = viewMode === 'room' && activeRoomId
    ? rooms.find((r) => r.id === activeRoomId)
    : null;
  const frameUrl = rawFrame || activeRoomObj?.frameUrl || '';

  let lastError = null;
  if (typeof src.lastError === 'string' && src.lastError.trim()) {
    lastError = cleanText(src.lastError, 240, null);
  } else if (isPlainObject(src.lastError)) {
    lastError = cleanText(src.lastError.message ?? src.lastError.text, 240, null);
  }

  return {
    viewMode,
    activeRoomId,
    directionDraft,
    playerHandle,
    rooms,
    streamerName,
    streamerAvatarText,
    title: cleanText(src.title, 80, DEFAULT_TITLE) || DEFAULT_TITLE,
    status: src.status === 'ended' ? 'ended' : 'live',
    onlineCount: parseNumericCount(src.onlineCount, DEFAULT_ONLINE, 0, 999999999),
    likes: parseNumericCount(src.likes, 0, 0, 999999999),
    followed: src.followed === true,
    ambientOn: src.ambientOn !== false,
    frameUrl,
    playerLevel: parseNumericCount(src.playerLevel, DEFAULT_PLAYER_LEVEL, 1, 99),
    scenes,
    comments,
    contributions,
    lastGiftEvent,
    unreadCount: parseNumericCount(src.unreadCount, 0, 0, 9999),
    lastError,
  };
}

/**
 * Checks whether raw text contains a live room tag outside `<think|thinking|reasoning|analysis>`.
 */
export function hasLiveBlockMarkup(text) {
  if (typeof text !== 'string' || !text) return false;
  const cleaned = stripReasoningOutsideLive(text);
  return LIVE_OPEN_TAG_REGEX.test(cleaned);
}

/**
 * Pure visual cleanup helper for SillyTavern display DOM only.
 * Preserves `<think|thinking|reasoning|analysis>` blocks and strips complete, fenced,
 * and half-streamed unclosed `<live-room>` / `<live_room>` / `<livestream>` blocks.
 */
export function stripLiveBlockForDisplay(text) {
  if (typeof text !== 'string') return '';
  DISPLAY_STRIP_REGEX.lastIndex = 0;
  const stripped = text.replace(DISPLAY_STRIP_REGEX, (match, reasoningBlock) => {
    if (reasoningBlock) return reasoningBlock;
    return '';
  });
  return stripped.replace(/\n{3,}$/g, '\n\n').trimEnd();
}

const KNOWN_META_KEY_REGEX =
  /^(?:id|roomid|房间id|编号|用户|昵称|送礼人|user|sender|name|等级|lv|level|礼物|gift|giftid|item|数量|qty|count|num|主播|主播名|host|hostname|streamer|头像|avatar|avatartext|标签|分区|分类|身份|tag|hosttag|category|badge|标题|房间名|主题|title|topic|状态|status|state|在线|在线人数|人数|热度|viewers|online|onlinecount|预览|画面|简介|摘要|看点|preview|snippet|scene|desc|色调|氛围|封面|tone|covertone|theme|color|贡献|贡献值|value|score|amount|内容|留言|弹幕|消息|描述|text|message|msg)\s*[=:：]/i;

function parseKeyValueSegments(segments, freeTextKey = '') {
  const fields = Object.create(null);
  const positional = [];

  for (let i = 0; i < segments.length; i += 1) {
    const rawSeg = segments[i];
    const seg = rawSeg.trim();
    if (!seg) continue;
    const kv = KNOWN_META_KEY_REGEX.test(seg)
      ? /^([a-zA-Z_\u4e00-\u9fff]+)\s*[=:：]\s*([\s\S]*)$/.exec(rawSeg.trimStart())
      : null;
    if (kv) {
      const key = kv[1].trim().toLowerCase();
      let val = kv[2];
      if (
        freeTextKey &&
        (key === freeTextKey ||
          key === '内容' ||
          key === '留言' ||
          key === '弹幕' ||
          key === '预览' ||
          key === '画面' ||
          key === '简介' ||
          key === '摘要' ||
          key === '看点' ||
          key === 'preview' ||
          key === 'snippet' ||
          key === 'desc' ||
          key === 'text' ||
          key === 'message' ||
          key === 'msg')
      ) {
        while (i + 1 < segments.length && !KNOWN_META_KEY_REGEX.test(segments[i + 1].trim())) {
          i += 1;
          val += `|${segments[i]}`;
        }
      }
      fields[key] = val.trim();
    } else {
      positional.push(seg);
    }
  }

  return { fields, positional };
}

function firstField(fields, keys) {
  for (const k of keys) {
    if (Object.hasOwn(fields, k) && fields[k] !== '') {
      return fields[k];
    }
  }
  return '';
}

function stripLiveLinePrefix(rawLine) {
  return String(rawLine || '')
    .trim()
    .replace(/^(?:[-*•]+|\d+[.)、])[ \t]+/, '')
    .trim();
}

function parseInlineSpeakerComment(raw) {
  const cleanRaw = String(raw || '').trim();
  if (!cleanRaw) return null;
  const m = /^([^:：|｜]{1,24}?)(?:\s*[(（]?(?:lv\.?|等级)\s*(\d{1,2})[)）]?)?\s*[:：]\s*([\s\S]+)$/i.exec(cleanRaw);
  if (!m) return null;
  const user = cleanText(m[1], 48, '');
  const lv = m[2] ? clampLevel(m[2], 0) : 0;
  const text = cleanText(m[3], 320, '');
  if (!text) return null;
  return { user: user || '观众', lv, text };
}

function parseLiveRowLine(rawLine) {
  const trimmed = stripLiveLinePrefix(rawLine);
  if (!trimmed || /^```/.test(trimmed)) return null;

  const unwrapped =
    trimmed.startsWith('[') && trimmed.endsWith(']') && trimmed.length > 2
      ? trimmed.slice(1, -1).trim()
      : trimmed.startsWith('[') && /[|｜]/.test(trimmed)
        ? trimmed.slice(1).trim()
        : trimmed;

  let parts = unwrapped.split(/[|｜]/);
  if (parts.length < 2) {
    const colonRow = /^(画面|场景|镜头|scene|系统|sys|system|notice|弹幕|评论|comment|danmaku|chat)\s*[:：]\s*([\s\S]+)$/i.exec(
      unwrapped
    );
    if (!colonRow) return null;
    parts = [colonRow[1], colonRow[2]];
  }

  const rawHead = parts[0].trim();
  const head = rawHead.toLowerCase();
  const restSegments = parts.slice(1);
  const restJoined = restSegments.join('|').trim();

  // 1. Room metadata
  if (head === '直播间' || head === 'room' || head === 'meta') {
    const { fields } = parseKeyValueSegments(restSegments);
    const streamerName = cleanText(
      firstField(fields, ['主播', '主播名', 'host', 'streamer', 'name']),
      48,
      ''
    );
    const streamerAvatarText = firstChar(
      firstField(fields, ['头像', 'avatar', 'avatartext'])
    );
    const title = cleanText(
      firstField(fields, ['标题', '房间名', 'title', 'topic']),
      80,
      ''
    );
    const status = normalizeStatusValue(firstField(fields, ['状态', 'status', 'state']));
    const rawOnline = firstField(fields, ['在线', '在线人数', '人数', 'viewers', 'online', 'onlinecount']);
    const onlineCount = rawOnline !== '' ? parseNumericCount(rawOnline, null, 0, 999999999) : null;

    if (!streamerName && !streamerAvatarText && !title && !status && onlineCount === null) {
      return null;
    }
    return {
      type: 'room',
      streamerName,
      streamerAvatarText,
      title,
      status,
      onlineCount,
    };
  }

  // 2. Scene paragraph (single-line)
  if (head === '画面' || head === '场景' || head === '镜头' || head === 'scene') {
    const kvText = /^(?:text|内容|画面|描述)\s*[=:：]\s*([\s\S]*)$/i.exec(restJoined);
    const text = cleanMultiline(kvText ? kvText[1] : restJoined, 1200, '');
    if (!text) return null;
    return { type: 'scene', text };
  }

  // 3. System notice
  if (head === '系统' || head === 'sys' || head === 'system' || head === 'notice') {
    const kvText = /^(?:text|内容|消息|msg)\s*[=:：]\s*([\s\S]*)$/i.exec(restJoined);
    const text = cleanText(kvText ? kvText[1] : restJoined, 240, '');
    if (!text) return null;
    return { type: 'sys', text };
  }

  // 4. Danmaku comment
  if (head === '弹幕' || head === '评论' || head === 'comment' || head === 'danmaku' || head === 'chat') {
    const { fields, positional } = parseKeyValueSegments(restSegments, 'text');
    let user = cleanText(firstField(fields, ['用户', '昵称', 'user', 'sender', 'name']), 48, '');
    let lv = clampLevel(firstField(fields, ['等级', 'lv', 'level']), 0);
    let text = cleanText(firstField(fields, ['内容', 'text', 'message', 'msg']), 320, '');

    if (!user && positional.length >= 2) {
      user = cleanText(positional[0], 48, '');
      if (positional.length >= 3 && /^\d+$/.test(positional[1].trim())) {
        lv = clampLevel(positional[1], 0);
        text = cleanText(positional.slice(2).join('|'), 320, '');
      } else {
        text = cleanText(positional.slice(1).join('|'), 320, '');
      }
    } else if (!user && !text && positional.length === 1) {
      const inline = parseInlineSpeakerComment(positional[0]);
      if (inline) {
        user = inline.user;
        if (!lv && inline.lv) lv = inline.lv;
        text = inline.text;
      } else {
        text = cleanText(positional[0], 320, '');
      }
    } else if (!text && positional.length > 0) {
      text = cleanText(positional.join('|'), 320, '');
    }

    if (!text) return null;
    return {
      type: 'comment',
      user: user || '观众',
      lv,
      text,
    };
  }

  // 5. Gift event
  if (head === '送礼' || head === '礼物' || head === 'gift') {
    const { fields, positional } = parseKeyValueSegments(restSegments, 'text');
    const user =
      cleanText(firstField(fields, ['用户', '昵称', '送礼人', 'user', 'sender', 'name']), 48, '') ||
      cleanText(positional[0], 48, '') ||
      '观众';
    const lv = clampLevel(firstField(fields, ['等级', 'lv', 'level']), 0);
    const rawGift =
      cleanText(firstField(fields, ['礼物', 'gift', 'giftid', 'item']), 48, '') ||
      cleanText(positional[1], 48, '');
    const qty = clampQty(firstField(fields, ['数量', 'qty', 'count', 'num']), 1);
    const message = cleanText(firstField(fields, ['留言', '内容', '弹幕', 'text', 'message', 'msg']), 240, '');

    if (!rawGift) return null;
    const resolved = resolveLiveGift(rawGift);
    return {
      type: 'gift',
      user,
      lv,
      giftId: resolved ? resolved.id : 'heart',
      giftName: resolved ? resolved.name : rawGift,
      giftPrice: resolved ? resolved.price : 1,
      giftLevel: resolved ? resolved.level : 1,
      qty,
      text: message,
    };
  }

  // 6. Contribution rank upsert
  if (head === '榜单' || head === '贡献' || head === '贡献榜' || head === 'rank') {
    const { fields, positional } = parseKeyValueSegments(restSegments);
    const user =
      cleanText(firstField(fields, ['用户', '昵称', 'user', 'name']), 48, '') ||
      cleanText(positional[0], 48, '');
    const rawVal =
      firstField(fields, ['贡献', '贡献值', 'value', 'score', 'amount']) ||
      positional[1] ||
      '';
    const value = parseNumericCount(rawVal, 0, 0, 999999999);
    if (!user || value <= 0) return null;
    return {
      type: 'rank',
      user,
      value,
    };
  }

  return null;
}

function parseSingleLiveBlock(blockBody) {
  const raw = String(blockBody ?? '').replace(/\r\n?/g, '\n');
  if (!raw.trim()) {
    return { empty: true, items: [] };
  }

  const items = [];
  // Extract multi-line [scene]...[/scene] and [画面]...[/画面] blocks first while preserving order.
  const multilineRegex = /\[(scene|画面|场景)\]([\s\S]*?)\[\/\1\]/gi;
  let cursor = 0;
  let match;

  const processLinesChunk = (chunk) => {
    for (const line of chunk.split('\n')) {
      const parsed = parseLiveRowLine(line);
      if (parsed) items.push(parsed);
    }
  };

  while ((match = multilineRegex.exec(raw)) !== null) {
    processLinesChunk(raw.slice(cursor, match.index));
    const body = match[2].trim();
    if (body) {
      const paragraphs = body
        .split(/\n\s*\n+/)
        .map((p) => cleanMultiline(p, 1200, ''))
        .filter(Boolean);
      for (const paragraph of paragraphs) {
        items.push({ type: 'scene', text: paragraph });
      }
    }
    cursor = multilineRegex.lastIndex;
  }

  processLinesChunk(raw.slice(cursor));
  return { empty: false, items };
}

/**
 * Extracts all `<live-room>`, `<live_room>`, and `<livestream>` blocks from raw LLM text.
 * Ignores `<think|thinking|reasoning|analysis>` blocks. Never throws uncaught.
 */
export function extractLivePayload(rawText) {
  if (typeof rawText !== 'string' || rawText.trim() === '') {
    return { found: false, ok: false, empty: false, items: [], error: null };
  }

  const cleaned = stripReasoningOutsideLive(rawText);
  const blocks = [];
  LIVE_BLOCK_REGEX.lastIndex = 0;
  let match;
  while ((match = LIVE_BLOCK_REGEX.exec(cleaned)) !== null) {
    blocks.push(match[2]);
  }

  if (blocks.length === 0) {
    return { found: false, ok: false, empty: false, items: [], error: null };
  }

  const items = [];
  let allEmpty = true;

  for (const body of blocks) {
    const parsed = parseSingleLiveBlock(body);
    if (!parsed.empty) allEmpty = false;
    if (parsed.items.length > 0) {
      items.push(...parsed.items);
    }
  }

  if (allEmpty) {
    return { found: true, ok: true, empty: true, items: [], error: null };
  }

  if (items.length === 0) {
    return {
      found: true,
      ok: false,
      empty: false,
      items: [],
      error: '直播间协议块未解析到有效记录。',
    };
  }

  return {
    found: true,
    ok: true,
    empty: false,
    items,
    error: null,
  };
}

function parseLobbyRowLine(rawLine) {
  const trimmed = stripLiveLinePrefix(rawLine);
  if (!trimmed || /^```/.test(trimmed)) return null;

  const unwrapped =
    trimmed.startsWith('[') && trimmed.endsWith(']') && trimmed.length > 2
      ? trimmed.slice(1, -1).trim()
      : trimmed.startsWith('[') && /[|｜]/.test(trimmed)
        ? trimmed.slice(1).trim()
        : trimmed;

  const parts = unwrapped.split(/[|｜]/);
  if (parts.length < 2) return null;

  const head = parts[0].trim().toLowerCase();
  const restSegments = parts.slice(1);

  if (
    head === '直播间' ||
    head === 'room' ||
    head === 'lobby-room' ||
    head === 'lobby_room' ||
    head === 'card' ||
    head === '频道'
  ) {
    const { fields } = parseKeyValueSegments(restSegments, 'preview');
    const id = cleanText(firstField(fields, ['id', 'roomid', '房间id', '编号']), 64, '');
    const hostName = cleanText(
      firstField(fields, ['主播', '主播名', 'host', 'hostname', 'streamer', 'name']),
      48,
      ''
    );
    const hostTag = cleanText(
      firstField(fields, ['标签', '分区', '分类', '身份', 'tag', 'hosttag', 'category', 'badge']),
      32,
      ''
    );
    const title = cleanText(
      firstField(fields, ['标题', '房间名', '主题', 'title', 'topic']),
      80,
      ''
    );
    const status = normalizeStatusValue(firstField(fields, ['状态', 'status', 'state']));
    const rawOnline = firstField(fields, [
      '在线',
      '在线人数',
      '人数',
      '热度',
      'viewers',
      'online',
      'onlinecount',
    ]);
    const onlineCount =
      rawOnline !== '' ? parseNumericCount(rawOnline, DEFAULT_ONLINE, 0, 999999999) : null;
    const previewSnippet = cleanMultiline(
      firstField(fields, ['预览', '画面', '简介', '摘要', '看点', 'preview', 'snippet', 'scene', 'desc']),
      260,
      ''
    );
    const coverTone = cleanText(
      firstField(fields, ['色调', '氛围', '封面', 'tone', 'covertone', 'theme', 'color']),
      24,
      ''
    );

    if (!hostName && !title && !previewSnippet) return null;
    return {
      type: 'lobby_room',
      id,
      hostName,
      hostTag,
      title,
      status: status || 'live',
      onlineCount,
      previewSnippet,
      coverTone,
    };
  }

  return parseLiveRowLine(rawLine);
}

/**
 * Extracts `<live-lobby>` (and fallback `<live-room>`) discovery blocks into structured room entries.
 * Ignores `<think|thinking|reasoning|analysis>` blocks. Never throws uncaught.
 */
export function extractLiveLobbyPayload(rawText) {
  if (typeof rawText !== 'string' || rawText.trim() === '') {
    return { found: false, ok: false, empty: false, rooms: [], error: null };
  }

  const cleaned = stripReasoningOutsideLive(rawText);
  const blocks = [];
  LIVE_LOBBY_BLOCK_REGEX.lastIndex = 0;
  let match;
  while ((match = LIVE_LOBBY_BLOCK_REGEX.exec(cleaned)) !== null) {
    blocks.push(match[2]);
  }

  if (blocks.length === 0) {
    return { found: false, ok: false, empty: false, rooms: [], error: null };
  }

  const rooms = [];
  let allEmpty = true;

  for (const body of blocks) {
    const normalizedBody = String(body ?? '').replace(/\r\n?/g, '\n');
    if (!normalizedBody.trim()) continue;
    allEmpty = false;

    let currentRoom = null;
    for (const line of normalizedBody.split('\n')) {
      const parsed = parseLobbyRowLine(line);
      if (!parsed) continue;

      if (parsed.type === 'lobby_room') {
        currentRoom = {
          id: parsed.id,
          hostName: parsed.hostName || '神秘主播',
          hostTag: parsed.hostTag || DEFAULT_HOST_TAG,
          title: parsed.title || DEFAULT_TITLE,
          status: parsed.status === 'ended' ? 'ended' : 'live',
          onlineCount:
            typeof parsed.onlineCount === 'number' && Number.isFinite(parsed.onlineCount)
              ? parsed.onlineCount
              : DEFAULT_ONLINE,
          previewSnippet: parsed.previewSnippet || '',
          coverTone: parsed.coverTone || '',
          scenes: [],
          comments: [],
        };
        rooms.push(currentRoom);
        continue;
      }

      if (parsed.type === 'scene' && parsed.text && currentRoom) {
        currentRoom.scenes.push({
          id: makeRuntimeId('sc', parsed.text),
          text: parsed.text,
        });
        if (!currentRoom.previewSnippet) {
          currentRoom.previewSnippet = cleanMultiline(parsed.text, 240, '');
        }
        continue;
      }

      if (parsed.type === 'comment' && parsed.text && currentRoom) {
        currentRoom.comments.push({
          id: makeRuntimeId('cmt', `${parsed.user}|${parsed.text}`),
          kind: 'chat',
          user: parsed.user || '观众',
          lv: parsed.lv || 0,
          text: parsed.text,
        });
        continue;
      }

      if (parsed.type === 'sys' && parsed.text && currentRoom) {
        currentRoom.comments.push({
          id: makeRuntimeId('sys', parsed.text),
          kind: 'sys',
          user: '',
          lv: 0,
          text: parsed.text,
        });
      }
    }
  }

  if (allEmpty) {
    return { found: true, ok: true, empty: true, rooms: [], error: null };
  }

  const normalizedRooms = normalizeRoomsList(rooms);
  if (normalizedRooms.length === 0) {
    return {
      found: true,
      ok: false,
      empty: false,
      rooms: [],
      error: '直播大厅协议块未解析到有效直播间。',
    };
  }

  return {
    found: true,
    ok: true,
    empty: false,
    rooms: normalizedRooms,
    error: null,
  };
}

/**
 * Pure reducer applying an extracted `<live-lobby>` payload onto `liveState`.
 */
export function applyLiveLobbyPayload(
  liveState,
  extractedOrRaw,
  { charName = '', direction = undefined } = {}
) {
  const next = normalizeLiveState(liveState, charName);
  syncTopLevelToActiveRoom(next);

  if (typeof direction === 'string') {
    next.directionDraft = cleanText(direction, 160, '');
  }

  const extracted =
    typeof extractedOrRaw === 'string'
      ? extractLiveLobbyPayload(extractedOrRaw)
      : extractedOrRaw;

  if (
    !extracted ||
    !extracted.ok ||
    extracted.empty ||
    !Array.isArray(extracted.rooms) ||
    extracted.rooms.length === 0
  ) {
    return {
      state: next,
      applied: false,
      addedRooms: 0,
      totalRooms: next.rooms.length,
    };
  }

  const existingById = new Map(next.rooms.map((r) => [r.id, r]));
  const existingByHost = new Map();
  for (const r of next.rooms) {
    if (r.hostName && !existingByHost.has(r.hostName)) {
      existingByHost.set(r.hostName, r);
    }
  }

  const mergedIncoming = [];
  const incomingIds = new Set();

  for (let i = 0; i < extracted.rooms.length; i += 1) {
    const incoming = normalizeRoomItem(extracted.rooms[i], i, '');
    if (!incoming) continue;

    const matched =
      existingById.get(incoming.id) ||
      existingByHost.get(incoming.hostName) ||
      null;

    const finalId = matched ? matched.id : incoming.id;
    if (incomingIds.has(finalId)) continue;
    incomingIds.add(finalId);

    const mergedScenes = matched && matched.scenes.length > 0
      ? (incoming.previewSnippet &&
        matched.scenes[matched.scenes.length - 1].text !== incoming.previewSnippet
          ? [
              ...matched.scenes,
              {
                id: makeRuntimeId('sc', incoming.previewSnippet),
                text: incoming.previewSnippet,
              },
            ].slice(-MAX_SCENES)
          : matched.scenes.map((s) => ({ ...s })))
      : incoming.scenes;

    const mergedComments =
      matched && matched.comments.length > 0
        ? [...matched.comments.map((c) => ({ ...c })), ...incoming.comments].slice(-MAX_COMMENTS)
        : incoming.comments;

    mergedIncoming.push({
      id: finalId,
      hostName: incoming.hostName,
      hostTag: incoming.hostTag || (matched ? matched.hostTag : DEFAULT_HOST_TAG),
      title: incoming.title || (matched ? matched.title : DEFAULT_TITLE),
      status: incoming.status,
      onlineCount: incoming.onlineCount,
      previewSnippet: incoming.previewSnippet || (matched ? matched.previewSnippet : ''),
      coverTone: incoming.coverTone || (matched ? matched.coverTone : hashToneSeed(finalId)),
      frameUrl: matched ? (matched.frameUrl || incoming.frameUrl || '') : (incoming.frameUrl || ''),
      followed: matched ? matched.followed : incoming.followed,
      likeCount: matched ? matched.likeCount : incoming.likeCount,
      scenes: mergedScenes,
      comments: mergedComments,
      contributions: matched ? matched.contributions.map((c) => ({ ...c })) : incoming.contributions,
    });
  }

  if (mergedIncoming.length === 0) {
    return {
      state: next,
      applied: false,
      addedRooms: 0,
      totalRooms: next.rooms.length,
    };
  }

  if (mergedIncoming.length >= 3) {
    // Full discovery refresh: show the fresh batch, preserving active room if currently viewing one.
    const activePreserved =
      next.viewMode === 'room' &&
      next.activeRoomId &&
      !incomingIds.has(next.activeRoomId)
        ? next.rooms.filter((r) => r.id === next.activeRoomId)
        : [];
    next.rooms = [...mergedIncoming, ...activePreserved].slice(0, MAX_ROOMS);
  } else {
    // Partial upsert: place updated/new rooms at the front while keeping remaining rooms.
    const remaining = next.rooms.filter((r) => !incomingIds.has(r.id));
    next.rooms = [...mergedIncoming, ...remaining].slice(0, MAX_ROOMS);
  }

  if (next.viewMode === 'room' && next.activeRoomId) {
    const updatedActive = next.rooms.find((r) => r.id === next.activeRoomId);
    if (updatedActive) {
      next.streamerName = updatedActive.hostName;
      next.streamerAvatarText = firstChar(updatedActive.hostName);
      next.title = updatedActive.title;
      next.status = updatedActive.status;
      next.onlineCount = updatedActive.onlineCount;
      next.followed = updatedActive.followed;
      next.likes = updatedActive.likeCount;
      next.frameUrl = updatedActive.frameUrl || next.frameUrl || '';
      next.scenes = updatedActive.scenes.map((s) => ({ ...s }));
      next.comments = updatedActive.comments.map((c) => ({ ...c }));
      next.contributions = updatedActive.contributions.map((c) => ({ ...c }));
    }
  }

  next.lastError = null;
  return {
    state: next,
    applied: true,
    addedRooms: mergedIncoming.length,
    totalRooms: next.rooms.length,
  };
}

/**
 * Pure selector switching between Live Discovery Lobby (`roomId: ''`) and a specific room (`roomId`).
 * Synchronizes top-level single-room fields <-> `rooms[]` so all room mutators work seamlessly.
 */
export function selectLiveRoomState(liveState, payload = {}, { charName = '', userName = '我' } = {}) {
  const next = normalizeLiveState(liveState, charName);
  syncTopLevelToActiveRoom(next);

  const targetId =
    typeof payload === 'string'
      ? cleanText(payload, 64, '')
      : cleanText(payload?.roomId, 64, '');

  if (!targetId || (isPlainObject(payload) && payload.viewMode === 'lobby')) {
    next.viewMode = 'lobby';
    next.activeRoomId = '';
    next.frameUrl = '';
    next.lastError = null;
    return { state: next, room: null };
  }

  const idx = next.rooms.findIndex(
    (r) => r.id === targetId || r.hostName.toLowerCase() === targetId.toLowerCase()
  );
  if (idx < 0) {
    return { state: next, room: null };
  }

  const selected = next.rooms[idx];
  const player = cleanText(userName, 48, '我') || '我';
  const scenes =
    selected.scenes.length > 0
      ? selected.scenes.map((s) => ({ ...s }))
      : selected.previewSnippet
        ? [{ id: makeRuntimeId('sc', selected.previewSnippet), text: selected.previewSnippet }]
        : [];
  const comments =
    selected.comments.length > 0
      ? selected.comments.map((c) => ({ ...c }))
      : [
          {
            id: makeRuntimeId('sys', `${selected.id}|welcome`),
            kind: 'sys',
            user: '',
            lv: 0,
            text: `欢迎来到「${selected.hostName}」的直播间，${player} 正在观看`,
            giftId: '',
            giftName: '',
            giftPrice: 0,
            giftLevel: 0,
            qty: 0,
          },
        ];

  const hydratedRoom = {
    ...selected,
    scenes,
    comments,
  };
  next.rooms[idx] = hydratedRoom;

  next.viewMode = 'room';
  next.activeRoomId = hydratedRoom.id;
  next.streamerName = hydratedRoom.hostName;
  next.streamerAvatarText = firstChar(hydratedRoom.hostName);
  next.title = hydratedRoom.title;
  next.status = hydratedRoom.status;
  next.onlineCount = hydratedRoom.onlineCount;
  next.followed = hydratedRoom.followed;
  next.likes = hydratedRoom.likeCount;
  next.frameUrl = hydratedRoom.frameUrl || '';
  next.scenes = hydratedRoom.scenes.map((s) => ({ ...s }));
  next.comments = hydratedRoom.comments.map((c) => ({ ...c }));
  next.contributions = hydratedRoom.contributions.map((c) => ({ ...c }));
  next.lastGiftEvent = null;
  next.lastError = null;

  return { state: next, room: { ...hydratedRoom } };
}

function upsertContribution(contributionsMap, name, value, mode = 'add') {
  const cleanName = cleanText(name, 48, '');
  if (!cleanName || !Number.isFinite(value) || value <= 0) return;
  const current = contributionsMap.get(cleanName) || { name: cleanName, value: 0 };
  if (mode === 'set') {
    current.value = Math.min(999999999, Math.round(value));
  } else {
    current.value = Math.min(999999999, current.value + Math.round(value));
  }
  contributionsMap.set(cleanName, current);
}

function resolveTargetLiveRoomIndex(
  state,
  { targetRoomId = '', targetHostName = '', extractedItems = [] } = {}
) {
  if (!state || !Array.isArray(state.rooms) || state.rooms.length === 0) {
    return -1;
  }

  const cleanId = cleanText(targetRoomId, 64, '');
  if (cleanId) {
    const byId = state.rooms.findIndex((r) => r && r.id === cleanId);
    if (byId >= 0) return byId;
    const byIdAsHost = state.rooms.findIndex(
      (r) => r && cleanLiveHostDisplayName(r.hostName, '').toLowerCase() === cleanId.toLowerCase()
    );
    if (byIdAsHost >= 0) return byIdAsHost;
  }

  const cleanHost = cleanLiveHostDisplayName(targetHostName, '');
  if (cleanHost) {
    const byTargetHost = state.rooms.findIndex(
      (r) => r && cleanLiveHostDisplayName(r.hostName, '').toLowerCase() === cleanHost.toLowerCase()
    );
    if (byTargetHost >= 0) return byTargetHost;
  }

  if (state.activeRoomId) {
    const byActive = state.rooms.findIndex((r) => r && r.id === state.activeRoomId);
    if (byActive >= 0) return byActive;
  }

  const roomHeader = Array.isArray(extractedItems)
    ? extractedItems.find((it) => isPlainObject(it) && it.type === 'room' && it.streamerName)
    : null;
  const headerHost = cleanLiveHostDisplayName(roomHeader?.streamerName, '');
  if (headerHost) {
    const byHeaderHost = state.rooms.findIndex(
      (r) => r && cleanLiveHostDisplayName(r.hostName, '').toLowerCase() === headerHost.toLowerCase()
    );
    if (byHeaderHost >= 0) return byHeaderHost;
  }

  const topHost = cleanLiveHostDisplayName(state.streamerName, '');
  if (topHost) {
    const byTopHost = state.rooms.findIndex(
      (r) => r && cleanLiveHostDisplayName(r.hostName, '').toLowerCase() === topHost.toLowerCase()
    );
    if (byTopHost >= 0) return byTopHost;
  }

  return 0;
}

/**
 * Pure cloned reducer applying an extracted live payload onto `liveState`.
 * Supports `targetRoomId` / `targetHostName` so background room refreshes still persist
 * into the originating `rooms[idx]` even if the player returned to the lobby or switched rooms.
 */
export function applyLivePayload(
  liveState,
  extracted,
  { charName = '', userName = '我', targetRoomId = '', targetHostName = '' } = {}
) {
  const next = normalizeLiveState(liveState, charName);
  if (
    !extracted ||
    !extracted.ok ||
    extracted.empty ||
    !Array.isArray(extracted.items) ||
    extracted.items.length === 0
  ) {
    return {
      state: next,
      applied: false,
      addedScenes: 0,
      addedComments: 0,
      addedGifts: 0,
      targetRoomId: '',
    };
  }

  const resolvedIdx = resolveTargetLiveRoomIndex(next, {
    targetRoomId,
    targetHostName,
    extractedItems: extracted.items,
  });
  const targetRoom = resolvedIdx >= 0 ? next.rooms[resolvedIdx] : null;
  const isCurrentlyInTargetRoom = Boolean(
    next.viewMode === 'room' && (!targetRoom || targetRoom.id === next.activeRoomId)
  );
  const isViewingAnotherRoom = Boolean(
    next.viewMode === 'room' && next.activeRoomId && targetRoom && targetRoom.id !== next.activeRoomId
  );

  // Choose base slice: active top-level state when inside target room (or no rooms[] yet),
  // otherwise read directly from `targetRoom` in `next.rooms[resolvedIdx]` so leaving to lobby
  // or switching to Room B never overwrites or cross-pollutes Room A / Room B.
  const useRoomBase = Boolean(targetRoom && !isCurrentlyInTargetRoom);
  let workHostName = useRoomBase ? targetRoom.hostName : next.streamerName;
  let workAvatarText = useRoomBase ? firstChar(targetRoom.hostName) : next.streamerAvatarText;
  let workTitle = useRoomBase ? targetRoom.title : next.title;
  let workStatus = useRoomBase ? targetRoom.status : next.status;
  let workOnlineCount = useRoomBase ? targetRoom.onlineCount : next.onlineCount;
  let workScenes = (useRoomBase ? targetRoom.scenes : next.scenes).map((s) => ({ ...s }));
  let workComments = (useRoomBase ? targetRoom.comments : next.comments).map((c) => ({ ...c }));
  const baseContribs = useRoomBase ? targetRoom.contributions : next.contributions;
  const contribMap = new Map(baseContribs.map((c) => [c.name, { name: c.name, value: c.value }]));
  let latestGiftEvent = null;

  const effectiveViewerName = resolveLiveViewerName(next, userName);
  let applied = false;
  let addedScenes = 0;
  let addedComments = 0;
  let addedGifts = 0;

  for (const item of extracted.items) {
    if (!isPlainObject(item)) continue;

    if (item.type === 'room') {
      const cleanedStreamer = cleanLiveHostDisplayName(item.streamerName, '');
      if (cleanedStreamer) {
        workHostName = cleanedStreamer;
        workAvatarText = item.streamerAvatarText || firstChar(cleanedStreamer);
        applied = true;
      } else if (item.streamerAvatarText) {
        workAvatarText = item.streamerAvatarText;
        applied = true;
      }
      if (item.title) {
        workTitle = item.title;
        applied = true;
      }
      if (item.status === 'live' || item.status === 'ended') {
        workStatus = item.status;
        applied = true;
      }
      if (typeof item.onlineCount === 'number' && Number.isFinite(item.onlineCount)) {
        workOnlineCount = Math.max(0, Math.round(item.onlineCount));
        applied = true;
      }
      continue;
    }

    if (item.type === 'scene' && item.text) {
      workScenes.push({
        id: makeRuntimeId('sc', item.text),
        text: item.text,
      });
      addedScenes += 1;
      applied = true;
      continue;
    }

    if (item.type === 'sys' && item.text) {
      workComments.push({
        id: makeRuntimeId('sys', item.text),
        kind: 'sys',
        user: '',
        lv: 0,
        text: item.text,
        giftId: '',
        giftName: '',
        giftPrice: 0,
        giftLevel: 0,
        qty: 0,
      });
      addedComments += 1;
      applied = true;
      continue;
    }

    if (item.type === 'comment' && item.text) {
      const self = isSelfSender(item.user, userName) || isSelfSender(item.user, effectiveViewerName);
      workComments.push({
        id: makeRuntimeId('cmt', `${item.user}|${item.text}`),
        kind: self ? 'self' : 'chat',
        user: self ? effectiveViewerName : item.user,
        lv: item.lv > 0 ? item.lv : self ? next.playerLevel : 0,
        text: item.text,
        giftId: '',
        giftName: '',
        giftPrice: 0,
        giftLevel: 0,
        qty: 0,
      });
      addedComments += 1;
      applied = true;
      continue;
    }

    if (item.type === 'gift') {
      const self = isSelfSender(item.user, userName) || isSelfSender(item.user, effectiveViewerName);
      const sender = self ? effectiveViewerName : item.user;
      const lv = item.lv > 0 ? item.lv : self ? next.playerLevel : 0;
      const qty = clampQty(item.qty, 1);
      const id = makeRuntimeId('gft', `${sender}|${item.giftId}|${qty}|${item.text}`);
      workComments.push({
        id,
        kind: 'gift',
        user: sender,
        lv,
        text: cleanText(item.text, 240, ''),
        giftId: item.giftId,
        giftName: item.giftName,
        giftPrice: item.giftPrice,
        giftLevel: item.giftLevel,
        qty,
      });
      upsertContribution(contribMap, sender, item.giftPrice * qty, 'add');
      latestGiftEvent = {
        id,
        sender,
        lv,
        giftId: item.giftId,
        giftName: item.giftName,
        giftPrice: item.giftPrice,
        giftLevel: item.giftLevel,
        qty,
        message: cleanText(item.text, 240, ''),
      };
      addedComments += 1;
      addedGifts += 1;
      applied = true;
      continue;
    }

    if (item.type === 'rank') {
      upsertContribution(contribMap, item.user, item.value, 'set');
      applied = true;
    }
  }

  workScenes = workScenes.slice(-MAX_SCENES);
  workComments = workComments.slice(-MAX_COMMENTS);
  const workContributions = normalizeContributionsList(Array.from(contribMap.values()));

  let resolvedTargetRoomId = targetRoom ? targetRoom.id : cleanText(targetRoomId, 64, '');

  if (isCurrentlyInTargetRoom) {
    next.streamerName = workHostName;
    next.streamerAvatarText = workAvatarText || firstChar(workHostName);
    next.title = workTitle;
    next.status = workStatus === 'ended' ? 'ended' : 'live';
    next.onlineCount = workOnlineCount;
    next.scenes = workScenes;
    next.comments = workComments;
    next.contributions = workContributions;
    if (latestGiftEvent) {
      next.lastGiftEvent = latestGiftEvent;
    }
    syncTopLevelToActiveRoom(next);
    if (!targetRoom && applied && next.rooms.length === 0) {
      const synthRoom = normalizeRoomItem(
        {
          id: resolvedTargetRoomId || `room_${stableHash(`${workHostName || charName || 'live'}|${workTitle}`)}`,
          hostName: workHostName || cleanText(charName, 48, '神秘主播') || '神秘主播',
          title: workTitle,
          status: next.status,
          onlineCount: workOnlineCount,
          followed: next.followed,
          likeCount: next.likes,
          frameUrl: next.frameUrl,
          scenes: workScenes,
          comments: workComments,
          contributions: workContributions,
        },
        0,
        charName
      );
      if (synthRoom) {
        next.rooms = [synthRoom];
        next.activeRoomId = synthRoom.id;
        resolvedTargetRoomId = synthRoom.id;
      }
    }
  } else if (targetRoom && resolvedIdx >= 0) {
    const latestSceneText =
      workScenes.length > 0
        ? cleanMultiline(workScenes[workScenes.length - 1].text, 220, targetRoom.previewSnippet)
        : targetRoom.previewSnippet;
    const updatedRoom = {
      ...targetRoom,
      hostName: workHostName || targetRoom.hostName,
      title: workTitle || targetRoom.title,
      status: workStatus === 'ended' ? 'ended' : 'live',
      onlineCount: workOnlineCount,
      previewSnippet: latestSceneText || targetRoom.previewSnippet,
      scenes: workScenes,
      comments: workComments,
      contributions: workContributions,
    };
    next.rooms[resolvedIdx] = updatedRoom;
    resolvedTargetRoomId = updatedRoom.id;

    // When sitting in the lobby (`!isViewingAnotherRoom`), mirror the updated room's text state
    // to top-level fields (keeping `viewMode = 'lobby'` and `activeRoomId = ''`) so prompt memory
    // summaries and Notes delta collection stay current without affecting any open room.
    if (!isViewingAnotherRoom) {
      next.streamerName = updatedRoom.hostName;
      next.streamerAvatarText = workAvatarText || firstChar(updatedRoom.hostName);
      next.title = updatedRoom.title;
      next.status = updatedRoom.status;
      next.onlineCount = updatedRoom.onlineCount;
      next.followed = updatedRoom.followed;
      next.likes = updatedRoom.likeCount;
      next.scenes = updatedRoom.scenes.map((s) => ({ ...s }));
      next.comments = updatedRoom.comments.map((c) => ({ ...c }));
      next.contributions = updatedRoom.contributions.map((c) => ({ ...c }));
    }
  } else {
    // `viewMode === 'lobby'` with `next.rooms.length === 0` (e.g., fresh chat receiving `<live-room>`).
    next.streamerName = workHostName;
    next.streamerAvatarText = workAvatarText || firstChar(workHostName);
    next.title = workTitle;
    next.status = workStatus === 'ended' ? 'ended' : 'live';
    next.onlineCount = workOnlineCount;
    next.scenes = workScenes;
    next.comments = workComments;
    next.contributions = workContributions;
    if (latestGiftEvent) {
      next.lastGiftEvent = latestGiftEvent;
    }
    if (applied) {
      const synthRoom = normalizeRoomItem(
        {
          id: resolvedTargetRoomId || `room_${stableHash(`${workHostName || charName || 'live'}|${workTitle}`)}`,
          hostName: workHostName || cleanText(charName, 48, '神秘主播') || '神秘主播',
          title: workTitle,
          status: next.status,
          onlineCount: workOnlineCount,
          followed: next.followed,
          likeCount: next.likes,
          scenes: workScenes,
          comments: workComments,
          contributions: workContributions,
        },
        0,
        charName
      );
      if (synthRoom) {
        next.rooms = [synthRoom];
        resolvedTargetRoomId = synthRoom.id;
      }
    }
  }

  if (applied) {
    next.lastError = null;
  }

  return {
    state: next,
    applied,
    addedScenes,
    addedComments,
    addedGifts,
    targetRoomId: resolvedTargetRoomId,
  };
}

export function resolveLiveViewerName(liveState, fallbackUserName = '我') {
  const custom = cleanText(liveState?.playerHandle, 36, '').replace(/^@+/, '');
  return custom || cleanText(fallbackUserName, 48, '我') || '我';
}

export function updateLivePlayerHandle(liveState, { handle = '' } = {}) {
  const next = normalizeLiveState(liveState);
  next.playerHandle = cleanText(handle, 36, '').replace(/^@+/, '');
  return { state: next };
}

/**
 * Local pure mutator: appends a player comment, gift, or gift+comment interaction.
 */
export function appendPlayerLiveInteraction(
  liveState,
  { userName = '我', text = '', giftId = '', qty = 1 } = {}
) {
  const next = normalizeLiveState(liveState);
  const cleanUser = resolveLiveViewerName(next, userName);
  const cleanBody = cleanText(text, 240, '');
  const gift = giftId ? resolveLiveGift(giftId) : null;
  const safeQty = clampQty(qty, 1);

  if (!cleanBody && !gift) {
    return { state: next, gift: null, comment: null };
  }

  let comment = null;
  if (gift) {
    comment = {
      id: makeRuntimeId('pgft', `${cleanUser}|${gift.id}|${safeQty}|${cleanBody}`),
      kind: 'gift',
      user: cleanUser,
      lv: next.playerLevel,
      text: cleanBody,
      giftId: gift.id,
      giftName: gift.name,
      giftPrice: gift.price,
      giftLevel: gift.level,
      qty: safeQty,
    };
    next.comments.push(comment);
    const contribMap = new Map(next.contributions.map((c) => [c.name, { name: c.name, value: c.value }]));
    upsertContribution(contribMap, cleanUser, gift.price * safeQty, 'add');
    next.contributions = normalizeContributionsList(Array.from(contribMap.values()));
  } else {
    comment = {
      id: makeRuntimeId('pcmt', `${cleanUser}|${cleanBody}`),
      kind: 'self',
      user: cleanUser,
      lv: next.playerLevel,
      text: cleanBody,
      giftId: '',
      giftName: '',
      giftPrice: 0,
      giftLevel: 0,
      qty: 0,
    };
    next.comments.push(comment);
  }

  next.comments = next.comments.slice(-MAX_COMMENTS);
  syncTopLevelToActiveRoom(next);
  return { state: next, gift, comment };
}

/**
 * Local pure mutator: toggles follow status and logs a system notice when followed.
 */
export function toggleLiveFollowState(liveState, { userName = '我', followed } = {}) {
  const next = normalizeLiveState(liveState);
  const cleanUser = resolveLiveViewerName(next, userName);
  const nextFollowed = typeof followed === 'boolean' ? followed : !next.followed;
  next.followed = nextFollowed;
  if (nextFollowed) {
    next.comments.push({
      id: makeRuntimeId('sys', `${cleanUser}|follow`),
      kind: 'sys',
      user: '',
      lv: 0,
      text: `${cleanUser} 关注了主播`,
      giftId: '',
      giftName: '',
      giftPrice: 0,
      giftLevel: 0,
      qty: 0,
    });
    next.comments = next.comments.slice(-MAX_COMMENTS);
  }
  syncTopLevelToActiveRoom(next);
  return { state: next };
}

/**
 * Local pure mutator: increments live room like count.
 */
export function incrementLiveLikes(liveState, countDelta = 1) {
  const next = normalizeLiveState(liveState);
  const delta = parseNumericCount(countDelta, 1, 1, 10000);
  next.likes = Math.min(999999999, next.likes + delta);
  syncTopLevelToActiveRoom(next);
  return { state: next };
}

/**
 * Local pure mutator: appends a share system notice.
 */
export function appendLiveShareNotice(liveState, { userName = '我' } = {}) {
  const next = normalizeLiveState(liveState);
  const cleanUser = resolveLiveViewerName(next, userName);
  next.comments.push({
    id: makeRuntimeId('sys', `${cleanUser}|share`),
    kind: 'sys',
    user: '',
    lv: 0,
    text: `${cleanUser} 分享了直播间`,
    giftId: '',
    giftName: '',
    giftPrice: 0,
    giftLevel: 0,
    qty: 0,
  });
  next.comments = next.comments.slice(-MAX_COMMENTS);
  syncTopLevelToActiveRoom(next);
  return { state: next };
}

/**
 * Local pure mutator: updates live room status / ambient toggle / host name / title.
 */
export function updateLiveRoomMeta(liveState, { status, ambientOn, streamerName, title } = {}) {
  const next = normalizeLiveState(liveState);
  if (status === 'live' || status === 'ended') {
    next.status = status;
  }
  if (typeof ambientOn === 'boolean') {
    next.ambientOn = ambientOn;
  }
  if (typeof streamerName === 'string' && streamerName.trim()) {
    next.streamerName = cleanText(streamerName, 48, next.streamerName);
    next.streamerAvatarText = firstChar(next.streamerName);
  }
  if (typeof title === 'string' && title.trim()) {
    next.title = cleanText(title, 80, next.title);
  }
  syncTopLevelToActiveRoom(next);
  return { state: next };
}

/**
 * Summarizes live room state into concise memory lines for prompt injection.
 */
export function buildLiveMemorySummary(liveState, charName = '') {
  const state = normalizeLiveState(liveState, charName);
  const host = state.streamerName || cleanText(charName, 48, '主播') || '主播';
  const statusLabel = state.status === 'ended' ? '已下播' : '直播中';
  const lines = [
    `- 主播：${host}｜标题：「${state.title}」｜状态：${statusLabel}｜在线：${state.onlineCount}｜点赞：${state.likes}｜${state.followed ? '已关注' : '未关注'}`,
  ];

  if (state.contributions.length > 0) {
    const top3 = state.contributions
      .slice(0, 3)
      .map((c, idx) => `${idx + 1}.${c.name}(${c.value})`)
      .join('、');
    lines.push(`- 贡献榜前排：${top3}`);
  }

  if (state.scenes.length > 0) {
    const recentScenes = state.scenes
      .slice(-2)
      .map((s) => `「${cleanText(s.text, 90, '')}」`)
      .join(' / ');
    lines.push(`- 最新镜头画面：${recentScenes}`);
  } else {
    lines.push('- 镜头画面：刚开播，尚未展开新段落。');
  }

  if (state.comments.length > 0) {
    const recentComments = state.comments
      .slice(-4)
      .map((c) => {
        if (c.kind === 'sys') return `[系统] ${cleanText(c.text, 48, '')}`;
        if (c.kind === 'gift') {
          const tail = c.text ? `「${cleanText(c.text, 36, '')}」` : '';
          return `${c.user} 送出 ${c.giftName}×${c.qty}${tail}`;
        }
        return `${c.user}：${cleanText(c.text, 48, '')}`;
      })
      .join('；');
    lines.push(`- 弹幕区近期动静：${recentComments}`);
  }

  return lines.join('\n');
}

/**
 * Builds the turn-level prompt injection for SillyTavern main chat turns.
 */
export function buildLiveTurnPrompt({
  charName = '',
  userName = '我',
  userPersona = '',
  liveState = null,
  includeBuiltinFormat = true,
} = {}) {
  const state = normalizeLiveState(liveState, charName);
  const host = state.streamerName || cleanText(charName, 48, '主播') || '主播';
  const player = cleanText(userName, 48, '我') || '我';
  const personaSnippet = cleanText(userPersona, 260, '');
  const summaryLines = buildLiveMemorySummary(state, host);

  if (!includeBuiltinFormat) {
    return [
      '[赛博小手机 · 小剧场直播间记忆同步（当前由挂载世界书接管格式规则）]',
      `以下为「${player}」正在观看的「${host}」小剧场直播间实时状态，供剧情自然衔接：`,
      personaSnippet ? `- 玩家身份：${personaSnippet}` : '',
      summaryLines,
    ]
      .filter(Boolean)
      .join('\n');
  }

  const giftCatalog = LIVE_GIFTS.map((g) => `${g.id}(${g.name})`).join('、');

  return [
    '[赛博小手机 · 小剧场直播间协议（对用户正文不可见）]',
    '1. 静默原则：当剧情未涉及直播间画面推进、发弹幕或刷礼物互动时，不要输出 <live-room> 块。',
    '2. 触发原则：当玩家观看直播、续写镜头画面、发送弹幕或送礼时，请在正文最末尾附带一个合法的 <live-room>...</live-room> 块（正文不要出现标签字样）：',
    '   - 房间信息：[直播间|主播=...|标题=...|状态=直播中|在线=1842]',
    '   - 镜头画面（电影感文学段落，可用单行 [画面|...] 或多行 [画面]...[/画面]）：',
    '     [画面|镜头微晃，暖灯落在台本折角上，主播抬眼扫过飞快滚动的公屏，唇角轻轻扬起。]',
    '   - 观众弹幕：[弹幕|用户=晚风|等级=21|内容=今晚状态好好！]',
    '   - 系统提示：[系统|晚风 来了]',
    '   - 观众送礼：[送礼|用户=白桃|等级=15|礼物=rocket|数量=1|留言=排面拉满]',
    '   - 榜单更新：[榜单|用户=晚风|贡献=8888]',
    `   - 可用礼物 ID（亦支持中文名）：${giftCatalog}`,
    '   - 若本轮直播间确无变化，可输出空块 <live-room></live-room>。',
    personaSnippet ? `3. 玩家身份：${personaSnippet}` : '',
    `${personaSnippet ? '4' : '3'}. 当前直播间实时摘要（主播：${host}，观众：${player}）：`,
    summaryLines,
  ]
    .filter(Boolean)
    .join('\n');
}

function isLivePlayerComment(comment, playerName) {
  if (!comment) return false;
  if (comment.kind === 'self') return true;
  if (comment.kind === 'gift') {
    if (String(comment.id || '').startsWith('pgft_')) return true;
    const userClean = cleanText(comment.user, 48, '').toLowerCase();
    const playerClean = cleanText(playerName, 48, '').toLowerCase();
    return Boolean(userClean && (userClean === '我' || (playerClean && userClean === playerClean)));
  }
  return false;
}

function collectPendingLiveActivities(comments, playerName) {
  const trailing = [];
  const list = Array.isArray(comments) ? comments : [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const c = list[i];
    if (!c) continue;
    if (isLivePlayerComment(c, playerName)) {
      trailing.unshift(c);
    } else if (c.kind === 'sys') {
      continue;
    } else {
      break;
    }
  }
  return trailing.slice(-6).map((c) => {
    if (c.kind === 'gift') {
      const tail = c.text ? ` 并留言：「${cleanText(c.text, 60, '')}」` : '';
      return `- [待回应打赏] 玩家送出 ${c.giftName || c.giftId}×${c.qty || 1}${tail}`;
    }
    return `- [待回应弹幕] 玩家发言：「${cleanText(c.text, 72, '')}」`;
  });
}

/**
 * Builds `orderedPrompts` array for `runBackgroundGeneration` in silent refresh mode.
 */
export function buildStandaloneLivePrompt({
  charName = '',
  userName = '我',
  userPersona = '',
  recentMessages = [],
  liveState = null,
  action = 'continue',
  playerInteraction = null,
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const state = normalizeLiveState(liveState, charName);
  const host = state.streamerName || cleanText(charName, 48, '主播') || '主播';
  const realPlayer = cleanText(userName, 48, '我') || '我';
  const player = resolveLiveViewerName(state, realPlayer);
  const personaSnippet = cleanText(userPersona, 320, '');
  const summaryLines = buildLiveMemorySummary(state, host);

  const recentStory = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = cleanText(msg?.name || (msg?.is_user ? player : host), 24, '对话');
      const body = stripLiveBlockForDisplay(String(msg?.mes || '')).slice(0, 220);
      return body ? `${speaker}：${body}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const giftCatalog = LIVE_GIFTS.map((g) => `${g.id}/${g.name}(${g.price})`).join('、');

  const systemLines = [
    '你是「赛博小手机 · 小剧场直播间」后台实时演出与弹幕生成引擎。',
    '只输出一个合法的 <live-room>...</live-room> 数据块，不要输出额外解释、开场白或 Markdown 代码块围栏。',
    `始终以当前主播「${host}」的镜头视角与真实直播间氛围创作，切勿串戏或使用无关人名。`,
  ];

  if (includeBuiltinFormat) {
    systemLines.push(
      '严格遵守 <live-room> 行协议格式（每次续写画面都必须同步输出紧跟当前镜头的新鲜实时弹幕！）：',
      '<live-room>',
      `[直播间|主播=${host}|标题=${state.title}|状态=${state.status === 'ended' ? '已下播' : '直播中'}|在线=${state.onlineCount}]`,
      '[画面|1–2段细腻、有镜头感与声音质感的直播间实时画面描写，让主播对最新弹幕/礼物做出自然反应]',
      '[弹幕|观众昵称|16|紧扣上方刚发生的镜头细节与主播话语的实时弹幕]',
      '[弹幕|观众昵称|21|第二条同期滚动的鲜活观众弹幕（每次务必同步输出 7–10 条！）]',
      '[系统|观众昵称 来了]',
      '[送礼|用户=观众昵称|等级=18|礼物=donut|数量=1|留言=可选附言]',
      '[榜单|用户=观众昵称|贡献=5200]',
      '</live-room>',
      `内置礼物列表：${giftCatalog}`
    );
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push('\n【挂载的小剧场直播间世界书规则】\n' + String(worldbookText).trim());
  }

  const interaction = isPlainObject(playerInteraction) ? playerInteraction : null;
  const resolvedGift = interaction?.gift
    ? resolveLiveGift(interaction.gift.id || interaction.gift.name) || interaction.gift
    : interaction?.giftId
      ? resolveLiveGift(interaction.giftId)
      : null;
  const interactionQty = clampQty(interaction?.qty, 1);
  const interactionText = cleanText(interaction?.text, 240, '');
  const pendingItems = !resolvedGift && !interactionText
    ? collectPendingLiveActivities(state.comments, player)
    : [];

  const taskLines = [];
  if (resolvedGift && interactionText) {
    taskLines.push(
      `【本次触发：玩家「${player}」送出了 ${resolvedGift.name}×${interactionQty}，并发送弹幕：「${interactionText}」】`,
      `请让主播「${host}」在 [画面|...] 中第一时间注意到这份礼物与弹幕内容并作出贴合人设的现场回应（1–2 段），同时生成 3–5 条公屏观众起哄/羡慕/接梗的 [弹幕|...]，必要时更新在线人数。`
    );
  } else if (resolvedGift) {
    taskLines.push(
      `【本次触发：玩家「${player}」送出了 ${resolvedGift.name}×${interactionQty}】`,
      `请让主播「${host}」在 [画面|...] 中对这份礼物作出自然互动反应（1–2 段），并生成 3–5 条公屏观众的真实反应弹幕（高等级礼物可带满屏惊叹与排面感）。`
    );
  } else if (interactionText) {
    taskLines.push(
      `【本次触发：玩家「${player}」在弹幕区发言：「${interactionText}」】`,
      `请让主播「${host}」在 [画面|...] 中看到并回应这条弹幕（1–2 段，含细微动作、眼神与语气），再附带 3–5 条同期滚动的观众 [弹幕|...]。`
    );
  } else if (action === 'open' || action === 'start') {
    taskLines.push(
      `【本次触发：玩家「${player}」刚进入「${host}」的小剧场直播间】`,
      '请先给出当前直播间氛围的 2 段开场 [画面|...] 描写、1 条 [系统|...] 进场提示以及 4–6 条热闹的实时 [弹幕|...]。'
    );
  } else {
    taskLines.push(
      `【本次触发：续写「${host}」的小剧场直播间画面（action=${cleanText(action, 32, 'continue')}）】`,
      '请承接上一镜头推进 1–2 段富有现场感与呼吸感的 [画面|...] 描写（严禁复读上一段已写过的相同动作与台词），并【必须同步输出 7–10 条】紧扣本段新画面的多等级观众 [弹幕|观众昵称|等级|弹幕内容]，可穿插 0–2 条 [系统|...] 或 [送礼|...]。'
    );
  }

  if (pendingItems.length > 0) {
    taskLines.push(
      '【玩家刚发出的待回应动态/评论（请一并生成自然互动与回复）】',
      ...pendingItems,
      `请让主播「${host}」在本次 [画面|...] 中自然注意到并一次性回应上述玩家刚发的弹幕/打赏，同时搭配同期观众 [弹幕|...] 起哄互动！`
    );
  }

  const userContent = [
    state.playerHandle && player !== realPlayer
      ? `当前主播：${host}；观众公屏网名：${player}（玩家真名「${realPlayer}」，直播间主播与公屏观众仅能看见网名「${player}」，除非此前已得知皮下身份，否则不知晓其真名）`
      : `当前主播：${host}；观众（玩家）：${player}`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前直播间状态摘要：\n${summaryLines}`,
    recentStory ? `近期线下剧情上下文：\n${recentStory}` : '',
    taskLines.join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: systemLines.join('\n') },
    { role: 'user', content: userContent },
  ];
}

/**
 * Builds `orderedPrompts` array for `runBackgroundGeneration` when refreshing the TikTok Live Discovery Lobby.
 */
export function buildStandaloneLiveLobbyPrompt({
  charName = '',
  userName = '我',
  userPersona = '',
  recentMessages = [],
  liveState = null,
  direction = '',
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const state = normalizeLiveState(liveState, charName);
  const mainChar = cleanText(charName, 48, '') || state.streamerName || '核心角色';
  const player = cleanText(userName, 48, '我') || '我';
  const personaSnippet = cleanText(userPersona, 320, '');
  const cleanDir = cleanText(direction || state.directionDraft, 160, '');

  const recentStory = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = cleanText(msg?.name || (msg?.is_user ? player : mainChar), 24, '对话');
      const body = stripLiveBlockForDisplay(String(msg?.mes || '')).slice(0, 220);
      return body ? `${speaker}：${body}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const existingRoomsSummary =
    state.rooms.length > 0
      ? state.rooms
          .slice(0, 8)
          .map((r) => `- ${r.hostName}（${r.hostTag}）：《${r.title}》｜上轮画面：${cleanText(r.preview, 54, '')}`)
          .join('\n')
      : '';

  const knownHosts = [];
  const seenHostKeys = new Set();
  for (const r of state.rooms) {
    const hn = cleanLiveHostDisplayName(r?.hostName, '');
    const hk = hn.toLowerCase();
    if (!hn || seenHostKeys.has(hk)) continue;
    seenHostKeys.add(hk);
    knownHosts.push(`${hn}${r.hostTag ? `(${r.hostTag})` : ''}`);
  }
  const liveHostRegistryBlock = knownHosts.length > 0
    ? `【本局已建档常驻主播 / 频道名录（共 ${knownHosts.length} 个）】：${knownHosts.slice(0, 24).join('、')}\n⚠️ 频道命名复用准则：若上述熟人主播或机构/赛事/工作室频道再次开播，请【原样复用既有主播名】并换全新直播标题与新场面，严禁同一主播/机构另起第二个近似名字或拼接“官方直播账号/官方账号”后缀。`
    : '';

  const systemLines = [
    '你是「赛博小手机 · TikTok LIVE 发现大厅」后台实时直播频道策划与生成引擎。',
    '只输出一个合法的 <live-lobby>...</live-lobby> 数据块，不要输出任何额外解释、开场白或 Markdown 代码块围栏。',
    `请结合当前世界观与近期剧情上下文（核心角色：「${mainChar}」，玩家：「${player}」），生成 6–8 个风格鲜明、极具画面感与窥视欲的直播间卡片（若熟人或既有机构/品牌/赛事频道再次开播请复用一致的主播名；机构/媒体/品牌/工作室频道直接使用干净简称如「星海大剧院」「Apex Esports」「林深工作室」，严禁拼接“官方直播账号/官方账号”等生硬尾缀）。`,
  ];

  if (includeBuiltinFormat) {
    systemLines.push(
      '严格遵守 <live-lobby> 行协议格式（每个直播间下一并附带 2–3 条贴合该直播间画面的初始实时弹幕，字段用 | 分隔）：',
      '<live-lobby>',
      `[直播间|id=room_1|主播=${mainChar}|标签=深夜日常|标题=深夜突击闲聊|状态=直播中|在线=2180|色调=amber|预览=45-85字富有镜头感与声音细节的实时画面切片，一秒把观众拉进直播现场]`,
      '[弹幕|观众昵称|18|紧扣该直播间预览画面的实时弹幕1]',
      '[弹幕|观众昵称|9|紧扣该直播间预览画面的实时弹幕2]',
      '[直播间|id=room_2|主播=世界观内鲜活主播名|标签=深夜电台|标题=吸睛直播标题|状态=直播中|在线=960|色调=indigo|预览=45-85字具体生动的现场画面与互动氛围描写]',
      '[弹幕|观众昵称|14|贴合第二个直播间氛围的实时弹幕]',
      '</live-lobby>',
      '可用色调（色调=...）：amber（暖金暗调）、rose（绯红氛围）、indigo（深海夜色）、emerald（松绿微光）、violet（霓虹紫调）。'
    );
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push('\n【挂载的世界书规则】\n' + String(worldbookText).trim());
  }

  const directionInstruction = cleanDir
    ? [
        `【玩家定向刷直播方向（最高优先级）：「${cleanDir}」】`,
        `请严格围绕「${cleanDir}」这一主题/场景/人物偏好生成 6–8 个直播间（每个直播间附 3 条初始弹幕）！若方向提及「TA」或「${mainChar}」或与其身份契合，请将「${mainChar}」的直播间放在首位，并搭配同主题下不同切面的世界观内直播间。`,
      ].join('\n')
    : [
        '【本次触发：刷新发现页直播广场（未限定单一方向）】',
        `请生成 6–8 个多元鲜活的实时直播间（每个直播间附 3 条初始弹幕）：若符合当前剧情时机，可包含「${mainChar}」或身边熟人的突击开播/侧面入镜，同时搭配不同于上一批的新鲜野生直播频道；各房间的「在线=」人数必须严格匹配主播知名度与场面体量（普通个体/小众野生机位 10～200 人，垂类达人/中腰部主播 800～2万，顶流公众人物/大型官方直播 10万～数百万+），严禁体量倒挂。`,
      ].join('\n');

  const userContent = [
    `核心角色：${mainChar}；正在刷直播的玩家：${player}`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    liveHostRegistryBlock,
    existingRoomsSummary
      ? `【上一轮刚刷出过的大厅直播间 · 防撞车黑名单（严禁原样复读相同标题、相同主播选题或雷同机位道具，本轮必须换全新频道选题或推进新场面！）】\n${existingRoomsSummary}`
      : '',
    recentStory ? `近期剧情上下文：\n${recentStory}` : '',
    directionInstruction,
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: systemLines.join('\n') },
    { role: 'user', content: userContent },
  ];
}

/**
 * Builds natural story-turn action text when `deliveryMode === 'story_turn'`.
 */
export function buildLiveStoryActionText({
  charName = '',
  userName = '我',
  text = '',
  gift = null,
  qty = 1,
  action = 'continue',
} = {}) {
  const host = cleanText(charName, 48, '主播') || '主播';
  const player = cleanText(userName, 48, '我') || '我';
  const cleanMsg = cleanText(text, 240, '');
  const resolvedGift = isPlainObject(gift)
    ? resolveLiveGift(gift.id || gift.name) || gift
    : typeof gift === 'string'
      ? resolveLiveGift(gift)
      : null;
  const safeQty = clampQty(qty, 1);

  if (resolvedGift && cleanMsg) {
    return `${player}在「${host}」的直播间送出了${resolvedGift.name}×${safeQty}，并附言弹幕：「${cleanMsg}」`;
  }
  if (resolvedGift) {
    return `${player}在「${host}」的直播间送出了${resolvedGift.name}×${safeQty}。`;
  }
  if (cleanMsg) {
    return `${player}在「${host}」的直播间发了一条弹幕：「${cleanMsg}」`;
  }
  if (action === 'open' || action === 'start') {
    return `${player}点进了「${host}」的深夜小剧场直播间。`;
  }
  return `${player}继续看着「${host}」的直播间，等待镜头与公屏的新动静。`;
}
