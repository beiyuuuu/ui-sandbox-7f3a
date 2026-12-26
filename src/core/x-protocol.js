export const X_TAG_OPEN = '<x-app>';
export const X_TAG_CLOSE = '</x-app>';

export const MAX_X_TRENDS = 15;
export const MAX_X_POSTS = 80;
export const MAX_X_NOTIFICATIONS = 30;
export const MAX_X_THREAD_LEN = 4;

const X_BLOCK_REGEX =
  /<(x-app|x_app|twitter)\b[^>]*>([\s\S]*?)<\/\1[ \t]*>/gi;

const X_OPEN_TAG_REGEX = /<(x-app|x_app|twitter)\b[^>]*>/i;

const INLINE_REASONING_REGEX =
  /(<(x-app|x_app|twitter)\b[^>]*>[\s\S]*?<\/\2[ \t]*>)|<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\3[ \t]*>|$)/gi;

const DISPLAY_STRIP_REGEX =
  /(<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\2[ \t]*>|$))|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<(x-app|x_app|twitter)\b[^>]*>[\s\S]*?<\/\3[ \t]*>(?:[ \t]*\r?\n[ \t]*```)?|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<(x-app|x_app|twitter)\b[^>]*>[\s\S]*$/gi;

const EXCLUDED_CHARS = /[\x00-\x08\x0b-\x1f\x7f]/g;

const VALID_VERIFIED = new Set(['blue', 'gold', 'none']);
const VALID_NOTIF_KINDS = new Set([
  'mention',
  'quote',
  'repost',
  'like',
  'lock_request',
  'deleted_catch',
]);

const KIND_ALIASES = Object.freeze({
  trend: 'trend',
  trends: 'trend',
  世趋: 'trend',
  趋势: 'trend',
  热搜: 'trend',
  profile: 'profile',
  account: 'profile',
  user: 'profile',
  账号: 'profile',
  主页: 'profile',
  用户: 'profile',
  post: 'post',
  tweet: 'post',
  推文: 'post',
  动态: 'post',
  reply: 'reply',
  comment: 'reply',
  回复: 'reply',
  评论: 'reply',
  notif: 'notif',
  notification: 'notif',
  通知: 'notif',
  提醒: 'notif',
});

const FIELD_ALIASES = Object.freeze({
  trend: {
    rank: 'rank',
    排名: 'rank',
    category: 'category',
    分类: 'category',
    分区: 'category',
    topic: 'topic',
    title: 'topic',
    话题: 'topic',
    词条: 'topic',
    posts: 'posts',
    postscount: 'posts',
    posts_count: 'posts',
    count: 'posts',
    推文数: 'posts',
    讨论: 'posts',
    热度: 'posts',
    summary: 'summary',
    desc: 'summary',
    text: 'summary',
    摘要: 'summary',
    简介: 'summary',
  },
  profile: {
    id: 'id',
    handle: 'handle',
    账号: 'handle',
    name: 'name',
    昵称: 'name',
    名字: 'name',
    bio: 'bio',
    简介: 'bio',
    签名: 'bio',
    location: 'location',
    位置: 'location',
    地区: 'location',
    joined: 'joined',
    verified: 'verified',
    认证: 'verified',
    protected: 'protected',
    lock: 'protected',
    locked: 'protected',
    锁推: 'protected',
    私密: 'protected',
    following: 'following',
    已关注: 'following',
    关注: 'following',
    follows_viewer: 'follows_viewer',
    followsviewer: 'follows_viewer',
    回关: 'follows_viewer',
    关注我: 'follows_viewer',
    request: 'request',
    pending_follow_request: 'request',
    pendingfollowrequest: 'request',
    关注请求: 'request',
    请求: 'request',
    viewer_main: 'viewer_main',
    viewermain: 'viewer_main',
    主号: 'viewer_main',
    玩家大号: 'viewer_main',
    viewer_priv: 'viewer_priv',
    viewerpriv: 'viewer_priv',
    viewer_alt: 'viewer_priv',
    小号: 'viewer_priv',
    玩家小号: 'viewer_priv',
    锁推小号: 'viewer_priv',
    followers: 'followers',
    粉丝: 'followers',
    粉丝数: 'followers',
    following_count: 'following_count',
    followingcount: 'following_count',
    关注数: 'following_count',
  },
  post: {
    id: 'id',
    name: 'name',
    author: 'name',
    author_name: 'name',
    authorname: 'name',
    作者: 'name',
    昵称: 'name',
    handle: 'handle',
    author_handle: 'handle',
    authorhandle: 'handle',
    账号: 'handle',
    verified: 'verified',
    认证: 'verified',
    protected: 'protected',
    lock: 'protected',
    locked: 'protected',
    锁推: 'protected',
    私密: 'protected',
    deleted: 'deleted',
    is_deleted_snap: 'deleted',
    isdeletedsnap: 'deleted',
    秒删: 'deleted',
    秒删截屏: 'deleted',
    time: 'time',
    时间: 'time',
    thread: 'thread',
    thread_group_id: 'thread',
    threadgroupid: 'thread',
    串推: 'thread',
    thread_index: 'thread_index',
    threadindex: 'thread_index',
    序号: 'thread_index',
    quote_id: 'quote_id',
    quoteid: 'quote_id',
    引用id: 'quote_id',
    quote_name: 'quote_name',
    quotename: 'quote_name',
    引用作者: 'quote_name',
    quote_handle: 'quote_handle',
    quotehandle: 'quote_handle',
    引用账号: 'quote_handle',
    quote_verified: 'quote_verified',
    quoteverified: 'quote_verified',
    quote_protected: 'quote_protected',
    quoteprotected: 'quote_protected',
    quote_time: 'quote_time',
    quotetime: 'quote_time',
    quote_alt: 'quote_alt',
    quotealt: 'quote_alt',
    quote_text: 'quote_text',
    quotetext: 'quote_text',
    引用正文: 'quote_text',
    引用: 'quote_text',
    image: 'image',
    photo: 'image',
    图片: 'image',
    配图: 'image',
    video: 'video',
    视频: 'video',
    alt: 'alt',
    media_alt: 'alt',
    画面: 'alt',
    图注: 'alt',
    note: 'note',
    community_note: 'note',
    communitynote: 'note',
    社区注释: 'note',
    背景信息: 'note',
    replies: 'replies',
    replies_count: 'replies',
    repliescount: 'replies',
    回复数: 'replies',
    评论数: 'replies',
    reposts: 'reposts',
    reposts_count: 'reposts',
    repostscount: 'reposts',
    转推: 'reposts',
    转发: 'reposts',
    likes: 'likes',
    likes_count: 'likes',
    likescount: 'likes',
    点赞: 'likes',
    赞: 'likes',
    views: 'views',
    views_count: 'views',
    viewscount: 'views',
    浏览: 'views',
    阅读: 'views',
    account_mode: 'account_mode',
    accountmode: 'account_mode',
    text: 'text',
    内容: 'text',
    正文: 'text',
  },
  reply: {
    id: 'id',
    post: 'post',
    post_id: 'post',
    postid: 'post',
    target: 'post',
    推文: 'post',
    parent: 'parent',
    parent_id: 'parent',
    parentid: 'parent',
    父楼: 'parent',
    name: 'name',
    author: 'name',
    author_name: 'name',
    昵称: 'name',
    作者: 'name',
    handle: 'handle',
    author_handle: 'handle',
    账号: 'handle',
    verified: 'verified',
    认证: 'verified',
    protected: 'protected',
    lock: 'protected',
    锁推: 'protected',
    time: 'time',
    时间: 'time',
    likes: 'likes',
    likes_count: 'likes',
    点赞: 'likes',
    赞: 'likes',
    text: 'text',
    内容: 'text',
    正文: 'text',
  },
  notif: {
    id: 'id',
    kind: 'kind',
    type: 'kind',
    类型: 'kind',
    name: 'name',
    actor: 'name',
    actor_name: 'name',
    actorname: 'name',
    昵称: 'name',
    用户: 'name',
    handle: 'handle',
    actor_handle: 'handle',
    actorhandle: 'handle',
    账号: 'handle',
    verified: 'verified',
    认证: 'verified',
    protected: 'protected',
    lock: 'protected',
    锁推: 'protected',
    post: 'post',
    post_id: 'post',
    postid: 'post',
    推文: 'post',
    time: 'time',
    时间: 'time',
    read: 'read',
    text: 'text',
    内容: 'text',
    正文: 'text',
  },
});

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value, maxLen = 400, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  const cleaned = value.replace(EXCLUDED_CHARS, '').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function cleanMultiline(value, maxLen = 4000, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  const cleaned = value
    .replace(EXCLUDED_CHARS, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function decodePipeValue(value) {
  return String(value ?? '').replace(/\\(\\|n)/g, (_, ch) => (ch === 'n' ? '\n' : '\\'));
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

let runtimeSeq = 0;
function makeRuntimeId(prefix, seed = '') {
  runtimeSeq += 1;
  return `${prefix}_${stableHash(`${seed}|${Date.now()}|${runtimeSeq}`)}`;
}

function parseBooleanFlag(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (/^(true|1|yes|y|on|是|开启|锁推|私密)$/.test(v)) return true;
  if (/^(false|0|no|n|off|否|公开)$/.test(v)) return false;
  return fallback;
}

function parseOptionalBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const v = value.trim().toLowerCase();
  if (/^(true|1|yes|y|on|是|开启|锁推|私密)$/.test(v)) return true;
  if (/^(false|0|no|n|off|否|公开)$/.test(v)) return false;
  return undefined;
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

function parseNumericCount(value, fallback = 0, min = 0, max = 9999999999) {
  const parsed = parseSocialCountWithFallback(value);
  if (parsed === null || !Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function normalizeVerified(value, fallback = 'none') {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (v === 'blue' || v === '蓝标' || v === '蓝v' || v === 'true') return 'blue';
  if (v === 'gold' || v === '金标' || v === '金v' || v === '黄标') return 'gold';
  if (v === 'none' || v === 'false' || v === '无') return 'none';
  return VALID_VERIFIED.has(v) ? v : fallback;
}

function normalizeNotifKind(value, fallback = 'mention') {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (VALID_NOTIF_KINDS.has(v)) return v;
  if (v === 'request' || v === 'follow_request' || v === '关注请求' || v === '锁推请求') {
    return 'lock_request';
  }
  if (v === 'deleted' || v === 'snap' || v === '秒删' || v === '秒删截屏') {
    return 'deleted_catch';
  }
  if (v === 'retweet' || v === 'rt' || v === '转推' || v === '转发') return 'repost';
  if (v === '引用') return 'quote';
  if (v === '点赞' || v === '赞') return 'like';
  if (v === '提及' || v === '艾特') return 'mention';
  return fallback;
}

/**
 * Normalizes an X `@handle`, deriving a deterministic clean handle from `fallbackName` when omitted.
 */
export function normalizeXHandle(rawHandle, fallbackName = '') {
  const raw = cleanText(rawHandle, 64, '');
  if (raw) {
    const stripped = raw
      .replace(/^@+/, '')
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9_\u4e00-\u9fff.-]/g, '');
    if (stripped) return `@${stripped.slice(0, 32)}`;
  }

  const cleanName = cleanText(fallbackName, 48, '');
  if (!cleanName) return '';
  if (cleanName === '夏知微') return '@xiazhiwei';
  if (cleanName === '黎曜') return '@liyao_official';
  if (cleanName === '玩家' || cleanName === '我') return '@player_main';

  const ascii = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (ascii.length >= 2) {
    return `@${ascii.slice(0, 24)}`;
  }
  return `@x_${stableHash(cleanName).slice(0, 6)}`;
}

function handleKey(handle) {
  return normalizeXHandle(handle).toLowerCase();
}

/**
 * Validates an HTTPS-only URL without embedded credentials and <= 2048 chars.
 */
export function safeXUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/[\x00-\x1f"'<>()\\]/.test(trimmed)) return '';
  if (/^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.length > 1024) return '';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  const dataMatch = trimmed.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (dataMatch) {
    const cleanData = `data:image/${dataMatch[1].toLowerCase()};base64,${dataMatch[2].replace(/\s+/g, '')}`;
    return cleanData.length <= 600000 ? cleanData : '';
  }
  if (trimmed.length > 2048) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password
      ? parsed.href
      : '';
  } catch {
    return '';
  }
}

/**
 * Splits bilingual `Original⟡中文译文⟡` text cleanly.
 */
export function splitXTranslation(text) {
  const value = String(text ?? '');
  const start = value.indexOf('⟡');
  if (start < 0) {
    return { original: value, translation: '', hasTranslation: false };
  }
  const end = value.indexOf('⟡', start + 1);
  if (end < 0) {
    const before = value.slice(0, start);
    const unclosedTranslation = value.slice(start + 1).trim();
    if (before.trim() && unclosedTranslation) {
      return {
        original: before,
        translation: unclosedTranslation,
        hasTranslation: true,
      };
    }
    return { original: value, translation: '', hasTranslation: false };
  }
  const translation = value.slice(start + 1, end);
  const before = value.slice(0, start);
  const after = value.slice(end + 1);
  if (!translation.trim()) {
    return {
      original: before + after,
      translation: '',
      hasTranslation: false,
    };
  }
  const mergedOriginal = after.trim()
    ? (before ? `${before.trimEnd()} ${after.trimStart()}` : after.trimStart())
    : before;
  return {
    original: mergedOriginal,
    translation,
    hasTranslation: true,
  };
}

function normalizeMainAccount(raw, userName = '玩家') {
  const src = isPlainObject(raw) ? raw : {};
  const fallbackUser = cleanText(userName, 60, '');
  const name = cleanText(src.name, 60, '') || fallbackUser;
  const rawHandle = cleanText(src.handle, 64, '');
  const handle = rawHandle
    ? normalizeXHandle(rawHandle, name)
    : name
      ? normalizeXHandle('', name)
      : '';

  return {
    name,
    handle,
    bio: typeof src.bio === 'string' ? cleanMultiline(src.bio, 400, '') : '',
    location:
      typeof src.location === 'string'
        ? cleanText(src.location, 80, '')
        : 'Shanghai',
    joined: cleanText(src.joined, 60, 'Joined March 2022') || 'Joined March 2022',
    verified: normalizeVerified(src.verified, src.initializedFromPersona === true ? 'blue' : 'none'),
    protected: typeof src.protected === 'boolean' ? src.protected : false,
    followers: parseNumericCount(src.followers, src.initializedFromPersona === true ? 482000 : 128, 0, 9999999999),
    following: parseNumericCount(src.following, 86, 0, 9999999999),
    initializedFromPersona: src.initializedFromPersona === true,
  };
}

function normalizePrivAccount(raw) {
  const src = isPlainObject(raw) ? raw : {};
  const name = cleanText(src.name, 60, '凌晨三点半不睡') || '凌晨三点半不睡';
  const handle = normalizeXHandle(src.handle || '@330am_taro', name) || '@330am_taro';

  return {
    name,
    handle,
    bio:
      typeof src.bio === 'string'
        ? cleanMultiline(src.bio, 400, '')
        : '🔒 仅互关可见 · 废话回收站 / 截图拉黑',
    location:
      typeof src.location === 'string'
        ? cleanText(src.location, 80, '')
        : 'Nowhere',
    joined: cleanText(src.joined, 60, 'Joined October 2024') || 'Joined October 2024',
    verified: normalizeVerified(src.verified, 'none'),
    protected: typeof src.protected === 'boolean' ? src.protected : true,
    followers: parseNumericCount(src.followers, 9, 0, 999999999),
    following: parseNumericCount(src.following, 14, 0, 999999999),
    initializedFromPersona: src.initializedFromPersona === true,
  };
}

function normalizeProfileRow(raw, idx) {
  if (!isPlainObject(raw)) return null;
  const name = cleanXAccountName(raw.name) || cleanText(raw.handle, 60, '').replace(/^@+/, '');
  const handle = normalizeXHandle(raw.handle, name);
  if (!name && !handle) return null;
  const displayName = name || handle.replace(/^@/, '');
  const id = cleanText(raw.id, 80, '') || `xp_${idx}_${stableHash(handle || displayName)}`;

  return {
    id,
    handle: handle || normalizeXHandle('', displayName),
    name: displayName,
    bio: cleanMultiline(raw.bio, 400, ''),
    location: cleanText(raw.location, 80, ''),
    verified: normalizeVerified(raw.verified, 'none'),
    protected: parseBooleanFlag(raw.protected, false),
    followers:
      raw.followers !== undefined && raw.followers !== null && String(raw.followers).trim() !== ''
        ? parseNumericCount(raw.followers, null, 0, 9999999999)
        : null,
    followingCount:
      (raw.followingCount ?? raw.following_count) !== undefined
      && (raw.followingCount ?? raw.following_count) !== null
      && String(raw.followingCount ?? raw.following_count).trim() !== ''
        ? parseNumericCount(raw.followingCount ?? raw.following_count, null, 0, 9999999999)
        : null,
    following: parseBooleanFlag(raw.following, false),
    followsViewer: parseBooleanFlag(raw.followsViewer ?? raw.follows_viewer, false),
    pendingFollowRequest: parseBooleanFlag(
      raw.pendingFollowRequest ?? raw.pending_follow_request ?? raw.request,
      false
    ),
  };
}

function normalizeTrendRow(raw, idx) {
  if (!isPlainObject(raw)) return null;
  const topic = cleanText(raw.topic, 120, '');
  if (!topic) return null;
  return {
    rank: parseNumericCount(raw.rank, idx + 1, 1, 99),
    category: cleanText(raw.category, 80, 'Trending') || 'Trending',
    topic,
    postsCount: cleanText(raw.postsCount ?? raw.posts, 40, '12.4K posts') || '12.4K posts',
    summary: cleanText(raw.summary, 320, ''),
  };
}

function normalizeMediaItem(raw) {
  if (!isPlainObject(raw)) return null;
  const type = raw.type === 'video' ? 'video' : 'photo';
  const rawUrl = cleanText(raw.url, 2048, '');
  const url = safeXUrl(rawUrl);
  const alt = cleanText(raw.alt, 400, '') || (!url && rawUrl ? cleanText(rawUrl, 400, '') : '');
  if (!url && !alt) return null;
  return {
    type,
    url,
    alt: alt || (type === 'video' ? 'Post video' : 'Post photo'),
  };
}

function normalizeQuoteOf(raw) {
  if (!isPlainObject(raw)) return null;
  const authorName = cleanText(raw.authorName ?? raw.name, 60, '');
  const authorHandle = normalizeXHandle(raw.authorHandle ?? raw.handle, authorName);
  const text = cleanMultiline(raw.text, 2000, '');
  const mediaAlt = cleanText(raw.mediaAlt ?? raw.alt, 320, '');
  if (!authorName && !authorHandle && !text && !mediaAlt) return null;

  return {
    id: cleanText(raw.id, 80, ''),
    authorName: authorName || authorHandle.replace(/^@/, '') || 'X User',
    authorHandle: authorHandle || '@x_user',
    verified: normalizeVerified(raw.verified, 'none'),
    protected: parseBooleanFlag(raw.protected, false),
    time: cleanText(raw.time, 40, '1h') || '1h',
    text,
    mediaAlt,
  };
}

function normalizeReplyRow(raw, idx) {
  if (!isPlainObject(raw)) return null;
  const text = cleanMultiline(raw.text, 2000, '');
  if (!text) return null;
  const authorName = cleanText(raw.authorName ?? raw.name, 60, 'X User') || 'X User';
  const authorHandle = normalizeXHandle(raw.authorHandle ?? raw.handle, authorName) || '@x_user';
  const parentRaw = cleanText(raw.parent, 80, '');
  const parent = !parentRaw || parentRaw === '-' ? null : parentRaw;
  const id = cleanText(raw.id, 80, '') || `xr_${idx}_${stableHash(`${authorHandle}|${text}`)}`;

  return {
    id,
    parent,
    authorName,
    authorHandle,
    verified: normalizeVerified(raw.verified, 'none'),
    protected: parseBooleanFlag(raw.protected, false),
    time: cleanText(raw.time, 40, 'now') || 'now',
    text,
    likesCount: parseNumericCount(raw.likesCount ?? raw.likes, 0, 0, 999999999),
    likedByMe: raw.likedByMe === true,
  };
}

function normalizePostRow(raw, idx) {
  if (!isPlainObject(raw)) return null;
  const authorName = cleanText(raw.authorName ?? raw.name, 60, '') || 'X User';
  const authorHandle = normalizeXHandle(raw.authorHandle ?? raw.handle, authorName) || '@x_user';
  const text = cleanMultiline(raw.text, 4000, '');
  const media = (Array.isArray(raw.media) ? raw.media : [])
    .map((m) => normalizeMediaItem(m))
    .filter(Boolean)
    .slice(0, 4);
  const quoteOf = normalizeQuoteOf(raw.quoteOf);

  if (!text && media.length === 0 && !quoteOf) return null;

  const accountMode =
    raw.accountMode === 'main' || raw.accountMode === 'priv' || raw.accountMode === 'npc'
      ? raw.accountMode
      : raw.isPlayerPost
        ? 'main'
        : 'npc';
  const replies = (Array.isArray(raw.replies) ? raw.replies : [])
    .map((r, ri) => normalizeReplyRow(r, ri))
    .filter(Boolean)
    .slice(0, 60);
  const repliesCount = Math.max(
    parseNumericCount(raw.repliesCount ?? raw.replies_count, replies.length, 0, 999999999),
    replies.length
  );
  const id = cleanText(raw.id, 80, '') || `xpst_${idx}_${stableHash(`${authorHandle}|${text}|${idx}`)}`;

  return {
    id,
    authorName,
    authorHandle,
    verified: normalizeVerified(raw.verified, 'none'),
    protected: parseBooleanFlag(raw.protected, accountMode === 'priv'),
    accountMode,
    isPlayerPost: raw.isPlayerPost === true || accountMode === 'main' || accountMode === 'priv',
    isDeletedSnap: parseBooleanFlag(raw.isDeletedSnap, false),
    time: cleanText(raw.time, 40, 'now') || 'now',
    text,
    media,
    quoteOf,
    threadGroupId: cleanText(raw.threadGroupId, 80, ''),
    threadIndex: parseNumericCount(raw.threadIndex, 0, 0, 99),
    communityNote: cleanMultiline(raw.communityNote, 1600, ''),
    repliesCount,
    repostsCount: parseNumericCount(raw.repostsCount, 0, 0, 999999999),
    likesCount: parseNumericCount(raw.likesCount, 0, 0, 999999999),
    viewsCount: cleanText(raw.viewsCount, 32, '1.2K') || '1.2K',
    likedByMe: raw.likedByMe === true,
    repostedByMe: raw.repostedByMe === true,
    bookmarkedByMe: raw.bookmarkedByMe === true,
    replies,
  };
}

function normalizeNotificationRow(raw, idx) {
  if (!isPlainObject(raw)) return null;
  const kind = normalizeNotifKind(raw.kind, 'mention');
  const actorName = cleanText(raw.actorName ?? raw.name, 60, 'X User') || 'X User';
  const actorHandle = normalizeXHandle(raw.actorHandle ?? raw.handle, actorName) || '@x_user';
  const text = cleanText(raw.text, 400, '') || getDefaultNotifText(kind);
  const id = cleanText(raw.id, 80, '') || `xn_${idx}_${stableHash(`${kind}|${actorHandle}|${text}`)}`;

  return {
    id,
    kind,
    actorName,
    actorHandle,
    verified: normalizeVerified(raw.verified, 'none'),
    protected: parseBooleanFlag(raw.protected, false),
    text,
    postId: cleanText(raw.postId ?? raw.post, 80, ''),
    time: cleanText(raw.time, 40, 'now') || 'now',
    read: raw.read === true,
  };
}

function getDefaultNotifText(kind) {
  if (kind === 'lock_request') return '请求关注你的锁推私密小号';
  if (kind === 'deleted_catch') return '刚刚秒删了一条推文（已保留截屏快照）';
  if (kind === 'quote') return '引用了你的推文';
  if (kind === 'repost') return '转推了你的推文';
  if (kind === 'like') return '喜欢了你的推文';
  return '在推文中提及了你';
}

/**
 * Creates a fresh `chatState.apps.x` state conforming to the frozen schema.
 */
export function createFreshXState(userName = '玩家') {
  return {
    activeAccount: 'main',
    accounts: {
      main: normalizeMainAccount({}, userName),
      priv: normalizePrivAccount({}),
    },
    profiles: [],
    trends: [],
    posts: [],
    notifications: [],
    activePostId: '',
    activeProfileHandle: '',
    unreadCount: 0,
    lastError: null,
  };
}

/**
 * Deep-normalizes raw stored or partial X state without mutating input.
 */
export function normalizeXState(raw, userName = '玩家') {
  if (!isPlainObject(raw)) {
    return createFreshXState(userName);
  }

  const activeAccount = raw.activeAccount === 'priv' ? 'priv' : 'main';
  const rawAccounts = isPlainObject(raw.accounts) ? raw.accounts : {};
  const main = normalizeMainAccount(rawAccounts.main, userName);
  const priv = normalizePrivAccount(rawAccounts.priv);

  const profileMap = new Map();
  if (Array.isArray(raw.profiles)) {
    raw.profiles.forEach((item, idx) => {
      const normalized = normalizeProfileRow(item, idx);
      if (!normalized) return;
      const key = handleKey(normalized.handle);
      if (!profileMap.has(key)) {
        profileMap.set(key, normalized);
      }
    });
  }

  const trends = [];
  const trendSeen = new Set();
  if (Array.isArray(raw.trends)) {
    raw.trends.forEach((item, idx) => {
      const normalized = normalizeTrendRow(item, idx);
      if (!normalized) return;
      const key = normalized.topic.toLowerCase();
      if (trendSeen.has(key)) return;
      trendSeen.add(key);
      trends.push(normalized);
    });
  }

  const posts = [];
  const postIds = new Set();
  if (Array.isArray(raw.posts)) {
    raw.posts.forEach((item, idx) => {
      const normalized = normalizePostRow(item, idx);
      if (!normalized || postIds.has(normalized.id)) return;
      postIds.add(normalized.id);
      posts.push(normalized);
    });
  }

  const notifications = [];
  const notifIds = new Set();
  if (Array.isArray(raw.notifications)) {
    raw.notifications.forEach((item, idx) => {
      const normalized = normalizeNotificationRow(item, idx);
      if (!normalized || notifIds.has(normalized.id)) return;
      notifIds.add(normalized.id);
      notifications.push(normalized);
    });
  }

  const cappedNotifications = notifications.slice(0, MAX_X_NOTIFICATIONS);
  const unreadCount = cappedNotifications.filter((n) => !n.read).length;

  let lastError = null;
  if (typeof raw.lastError === 'string' && raw.lastError.trim()) {
    lastError = cleanText(raw.lastError, 240, null);
  } else if (isPlainObject(raw.lastError)) {
    lastError = cleanText(raw.lastError.message ?? raw.lastError.text, 240, null);
  }

  return {
    activeAccount,
    accounts: {
      main,
      priv,
    },
    profiles: Array.from(profileMap.values()),
    trends: trends.slice(0, MAX_X_TRENDS).map((t, idx) => ({
      ...t,
      rank: t.rank || idx + 1,
    })),
    posts: posts.slice(0, MAX_X_POSTS),
    notifications: cappedNotifications,
    activePostId: cleanText(raw.activePostId, 80, ''),
    activeProfileHandle: raw.activeProfileHandle
      ? normalizeXHandle(raw.activeProfileHandle)
      : '',
    unreadCount,
    lastError,
  };
}

function stripReasoningOutsideX(text) {
  if (typeof text !== 'string' || !text) return '';
  INLINE_REASONING_REGEX.lastIndex = 0;
  return text.replace(INLINE_REASONING_REGEX, (match, xBlock) => {
    if (xBlock) return xBlock;
    return '';
  });
}

/**
 * Checks whether raw text contains `<x-app>`, `<x_app>`, or `<twitter>` outside `<think>` blocks.
 */
export function hasXBlockMarkup(text) {
  if (typeof text !== 'string' || !text) return false;
  const cleaned = stripReasoningOutsideX(text);
  return X_OPEN_TAG_REGEX.test(cleaned);
}

/**
 * Pure visual DOM cleanup helper for SillyTavern story text.
 * Preserves `<think|thinking|reasoning|analysis>` blocks and strips complete, fenced,
 * AND half-streamed unclosed `<x-app>` / `<x_app>` / `<twitter>` blocks cleanly.
 */
export function stripXBlockForDisplay(text) {
  if (typeof text !== 'string') return '';
  DISPLAY_STRIP_REGEX.lastIndex = 0;
  const stripped = text.replace(DISPLAY_STRIP_REGEX, (match, reasoningBlock) => {
    if (reasoningBlock) return reasoningBlock;
    return '';
  });
  return stripped.replace(/\n{3,}$/g, '\n\n').trimEnd();
}

function resolveKindAlias(rawKind) {
  const key = String(rawKind ?? '').trim().toLowerCase();
  return Object.hasOwn(KIND_ALIASES, key) ? KIND_ALIASES[key] : '';
}

function resolveFieldAlias(kind, rawKey) {
  const table = FIELD_ALIASES[kind];
  if (!table) return '';
  const key = String(rawKey ?? '').trim().toLowerCase();
  return Object.hasOwn(table, key) ? table[key] : '';
}

const FREE_TEXT_PIPE_KEYS = new Set([
  'text',
  'summary',
  'bio',
  'note',
  'quote_text',
  'alt',
  'quote_alt',
]);

const X_PLACEHOLDER_VALUES = new Set([
  '-',
  '--',
  '—',
  'none',
  'null',
  'nil',
  'false',
  'n/a',
  'na',
  '无',
  '暂无',
]);

function stripOptionalPlaceholder(raw) {
  const val = String(raw ?? '').trim();
  if (!val) return '';
  return X_PLACEHOLDER_VALUES.has(val.toLowerCase()) ? '' : val;
}

function startsWithKnownPipeField(kind, fragment) {
  const match = /^[ \t]*([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[=:：]/.exec(fragment);
  if (!match) return false;
  return Boolean(resolveFieldAlias(kind, match[1]));
}

function findNextPipeIndex(str, fromIndex = 0) {
  const half = str.indexOf('|', fromIndex);
  const full = str.indexOf('｜', fromIndex);
  if (half === -1) return full;
  if (full === -1) return half;
  return Math.min(half, full);
}

function stripXRecordListPrefix(rawLine) {
  const trimmed = String(rawLine ?? '').trim();
  const prefixMatch = /^(?:\d+[.)、]|[-*•‣⁃])[ \t]+([\s\S]+)$/.exec(trimmed);
  if (!prefixMatch) return trimmed;
  const rest = prefixMatch[1].trimStart();
  if (rest.startsWith('[')) return rest;
  const bareHead = /^([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[|｜]/.exec(rest);
  if (bareHead && resolveKindAlias(bareHead[1])) return rest;
  return trimmed;
}

function hasClosingOuterBracket(candidate) {
  const trimmed = String(candidate ?? '').trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return false;
  const inner = trimmed.slice(1);
  let depth = 0;
  for (let idx = 0; idx < inner.length - 1; idx += 1) {
    const ch = inner[idx];
    if (ch === '[') depth += 1;
    else if (ch === ']' && depth > 0) depth -= 1;
  }
  return depth === 0;
}

function unwrapPipeRowCandidate(rawLine) {
  const candidate = stripXRecordListPrefix(rawLine);
  if (!candidate) return '';
  if (candidate.startsWith('[')) {
    const inner = candidate.slice(1).trim();
    if (!inner) return '';
    if (hasClosingOuterBracket(candidate)) {
      return inner.slice(0, -1).trim();
    }
    return inner;
  }
  if (candidate.endsWith(']')) {
    const bareHead = /^([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[|｜]/.exec(candidate);
    if (bareHead && resolveKindAlias(bareHead[1])) {
      return candidate.slice(0, -1).trim();
    }
  }
  return candidate;
}

function isNewXRecordBoundary(rawLine) {
  const c = stripXRecordListPrefix(rawLine);
  if (!c) return false;
  if (/^```/.test(c) || /^<\/(?:x-app|x_app|twitter)\b/i.test(c)) return true;
  const multiOpen = /^\[([a-zA-Z_\u4e00-\u9fff]+)\]$/.exec(c);
  if (multiOpen && resolveKindAlias(multiOpen[1])) return true;
  const multiClose = /^\[\/([a-zA-Z_\u4e00-\u9fff]+)\]$/.exec(c);
  if (multiClose && resolveKindAlias(multiClose[1])) return true;
  const bracketPipe = /^\[[ \t]*([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[|｜]/.exec(c);
  if (bracketPipe && resolveKindAlias(bracketPipe[1])) return true;
  const barePipe = /^([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[|｜]/.exec(c);
  if (barePipe && resolveKindAlias(barePipe[1])) return true;
  return false;
}

function parsePipeRow(rawLine) {
  const unwrapped = unwrapPipeRowCandidate(rawLine);
  if (!unwrapped) return null;

  const headMatch = /^([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[|｜][ \t]*/.exec(unwrapped);
  if (!headMatch) return null;

  const kind = resolveKindAlias(headMatch[1]);
  if (!kind) return null;

  const fields = Object.create(null);
  let remaining = unwrapped.slice(headMatch[0].length);
  if (!remaining.trim()) return null;

  while (remaining.length > 0) {
    const kvMatch = /^[ \t]*([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[=:：][ \t]*/.exec(remaining);
    const canonicalKey = kvMatch ? resolveFieldAlias(kind, kvMatch[1]) : '';

    if (!kvMatch || !canonicalKey) {
      // Treat free trailing text without key= prefix as `text` / `summary`
      const fallbackKey = kind === 'trend' ? 'summary' : 'text';
      if (!fields[fallbackKey]) {
        fields[fallbackKey] = decodePipeValue(remaining).trim();
      } else {
        fields[fallbackKey] = `${fields[fallbackKey]} | ${decodePipeValue(remaining).trim()}`;
      }
      break;
    }

    remaining = remaining.slice(kvMatch[0].length);

    if (FREE_TEXT_PIPE_KEYS.has(canonicalKey)) {
      // Preserve literal `|` or `｜` inside free-text fields unless followed by another known field `key=` of this kind
      let cursor = 0;
      let endIdx = -1;
      while (cursor < remaining.length) {
        const pipeIdx = findNextPipeIndex(remaining, cursor);
        if (pipeIdx === -1) break;
        const afterPipe = remaining.slice(pipeIdx + 1);
        if (startsWithKnownPipeField(kind, afterPipe)) {
          endIdx = pipeIdx;
          break;
        }
        cursor = pipeIdx + 1;
      }
      if (endIdx === -1) {
        fields[canonicalKey] = decodePipeValue(remaining).trim();
        remaining = '';
      } else {
        fields[canonicalKey] = decodePipeValue(remaining.slice(0, endIdx)).trim();
        remaining = remaining.slice(endIdx + 1);
      }
      continue;
    }

    const nextPipe = findNextPipeIndex(remaining, 0);
    if (nextPipe === -1) {
      fields[canonicalKey] = decodePipeValue(remaining).trim();
      remaining = '';
    } else {
      fields[canonicalKey] = decodePipeValue(remaining.slice(0, nextPipe)).trim();
      remaining = remaining.slice(nextPipe + 1);
    }
  }

  if (Object.keys(fields).length === 0) return null;
  return { kind, fields };
}

function parseXBlockBody(rawBody) {
  let body = String(rawBody ?? '').replace(/\r\n?/g, '\n').trim();
  const innerFence = /^```[\w-]*[ \t]*\n([\s\S]*?)\n[ \t]*```$/.exec(body);
  if (innerFence) {
    body = innerFence[1].trim();
  }
  if (!body) {
    return { empty: true, items: [] };
  }

  const lines = body.split('\n');
  const items = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i++];
    const trimmed = stripXRecordListPrefix(rawLine);
    if (!trimmed || /^```/.test(trimmed)) continue;

    // 1. Multi-line bracket block: `[post]` ... `[/post]` or `[推文]` ... `[/推文]`
    const openMatch = /^\[([a-zA-Z_\u4e00-\u9fff]+)\]$/.exec(trimmed);
    const blockKind = openMatch ? resolveKindAlias(openMatch[1]) : '';
    if (openMatch && blockKind) {
      const rawTag = openMatch[1].toLowerCase();
      const canonicalClose = `[/${blockKind}]`;
      const rawClose = `[/${rawTag}]`;
      const fields = Object.create(null);

      const isCloseLine = (candidate) => {
        const lower = stripXRecordListPrefix(candidate).toLowerCase();
        return lower === canonicalClose || lower === rawClose;
      };

      while (i < lines.length) {
        const nextRaw = lines[i++];
        const nextTrimmed = nextRaw.trim();
        if (isCloseLine(nextTrimmed)) {
          break;
        }
        if (!nextTrimmed) continue;

        const fieldMatch = /^([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[:=：][ \t]*(.*)$/.exec(nextTrimmed);
        const canonicalKey = fieldMatch ? resolveFieldAlias(blockKind, fieldMatch[1]) : '';
        if (!fieldMatch || !canonicalKey) continue;

        if (canonicalKey === 'text' || (blockKind === 'trend' && canonicalKey === 'summary')) {
          const textLines = fieldMatch[2] ? [decodePipeValue(fieldMatch[2])] : [];
          while (i < lines.length && !isCloseLine(lines[i])) {
            const contentLine = lines[i];
            const contentTrim = stripXRecordListPrefix(contentLine);
            // Stop if next line is an unclosed start of another valid block
            const nextOpen = /^\[([a-zA-Z_\u4e00-\u9fff]+)\]$/.exec(contentTrim);
            if (nextOpen && resolveKindAlias(nextOpen[1])) {
              break;
            }
            i += 1;
            if (/^\\\[\/?[a-zA-Z_\u4e00-\u9fff]+\]$/.test(contentLine.trim())) {
              textLines.push(contentLine.trim().slice(1));
            } else {
              textLines.push(decodePipeValue(contentLine));
            }
          }
          fields[canonicalKey] = textLines.join('\n').trim();
        } else {
          fields[canonicalKey] = decodePipeValue(fieldMatch[2]).trim();
        }
      }

      if (Object.keys(fields).length > 0) {
        items.push({ kind: blockKind, fields });
      }
      continue;
    }

    // 2. Single-line pipe row (bracketed `[post | ...]` or bare `post | ...`),
    //    automatically folding physical line breaks inside an unclosed `[kind | ...` row!
    let mergedRow = trimmed;
    const bracketPipeStart = /^\[[ \t]*([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[|｜]/.exec(trimmed);
    if (bracketPipeStart && resolveKindAlias(bracketPipeStart[1]) && !hasClosingOuterBracket(mergedRow)) {
      while (i < lines.length && !isNewXRecordBoundary(lines[i])) {
        const contLine = lines[i++];
        mergedRow = `${mergedRow}\n${contLine}`;
        if (hasClosingOuterBracket(mergedRow)) {
          break;
        }
      }
    }

    const pipeItem = parsePipeRow(mergedRow);
    if (pipeItem) {
      items.push(pipeItem);
    }
  }

  return { empty: false, items };
}

/**
 * Extracts `<x-app>`, `<x_app>`, or `<twitter>` blocks from raw LLM text.
 * Supports optional surrounding/inner code fences and ignores `<think>` blocks.
 */
export function extractXPayload(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { found: false, ok: false, empty: false, items: [], error: null };
  }

  const cleaned = stripReasoningOutsideX(rawText);
  const blocks = [];
  X_BLOCK_REGEX.lastIndex = 0;
  let match;
  while ((match = X_BLOCK_REGEX.exec(cleaned)) !== null) {
    blocks.push(match[2]);
  }

  if (blocks.length === 0) {
    if (X_OPEN_TAG_REGEX.test(cleaned)) {
      return {
        found: true,
        ok: false,
        empty: false,
        items: [],
        error: 'X 协议块尚未闭合（incomplete <x-app> block）。',
      };
    }
    return { found: false, ok: false, empty: false, items: [], error: null };
  }

  const items = [];
  let allEmpty = true;

  for (const rawBody of blocks) {
    const parsed = parseXBlockBody(rawBody);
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
      error: 'X 协议块未解析到有效记录。',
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

const X_REDUNDANT_CN_ORG_RE =
  /^(.{2,}(?:集团|公司|企业|控股|重工|科技|实业|传媒|影业|娱乐|资本|银行|证券|基金|工作室|事务所|律所|实验室|研究院|研究所|大学|学院|中学|附中|医院|博物院|博物馆|美术馆|大剧院|剧院|电视台|日报|晚报|周刊|战队|俱乐部|协会|学会|委员会|基金会|中心))(?:的)?(?:官方推特|官方X账号|官方X|官方账号|官方帐号|官方微博|官方号|官微|官博)$/i;
const X_REDUNDANT_EN_ORG_RE =
  /^(.{2,}\b(?:Group|Corp|Corporation|Inc\.?|Ltd\.?|Holdings|Capital|Bank|Studio|Studios|University|College|Hospital|Museum|Institute|Association|Foundation|Labs?|Gaming|Esports|Media|News|Times|Post|Motors|Airlines|Pictures|Entertainment|Robotics|Tech|Systems))\s+(?:Official\s+(?:X|Twitter|Account|Page)|Official\s+Account)$/i;
const X_GENERIC_OFFICIAL_TAIL_RE =
  /(?:(?:的)?(?:官方推特|官方X账号|官方X|官方账号|官方帐号|官方微博|官方号|官微|官博)|\s+official\s+(?:x|twitter|account|page))$/i;

function cleanXAccountName(rawName) {
  const clean = cleanText(rawName, 60, '');
  if (!clean) return '';
  const m1 = clean.match(X_REDUNDANT_CN_ORG_RE);
  if (m1 && m1[1]) return m1[1].trim();
  const m2 = clean.match(X_REDUNDANT_EN_ORG_RE);
  if (m2 && m2[1]) return m2[1].trim();
  return clean;
}

function canonicalXEntityStem(rawName) {
  const base = cleanXAccountName(rawName).replace(/^@+/, '').trim();
  if (!base) return '';
  const stripped = base.replace(X_GENERIC_OFFICIAL_TAIL_RE, '').trim();
  const candidate = stripped.length >= 2 ? stripped : base;
  return candidate.toLowerCase().replace(/[\s_.\-·•()（）【】[\]]/g, '');
}

function findProfileByHandleOrName(profiles, handle, name = '', expectedProtected = undefined) {
  const hKey = handle ? handleKey(handle) : '';
  if (hKey) {
    const byHandle = profiles.find((p) => handleKey(p.handle) === hKey);
    if (byHandle) return byHandle;
  }
  const cleaned = cleanXAccountName(name);
  const cleanLower = cleaned.toLowerCase();
  if (cleanLower) {
    const exactByName = profiles.find(
      (p) =>
        p.name.toLowerCase() === cleanLower
        && (expectedProtected === undefined || Boolean(p.protected) === Boolean(expectedProtected))
    );
    if (exactByName) return exactByName;

    if (X_GENERIC_OFFICIAL_TAIL_RE.test(String(name || '')) || profiles.some((p) => X_GENERIC_OFFICIAL_TAIL_RE.test(p.name))) {
      const stem = canonicalXEntityStem(name);
      if (stem && stem.length >= 2) {
        const byStem = profiles.find(
          (p) =>
            canonicalXEntityStem(p.name) === stem
            && (expectedProtected === undefined || Boolean(p.protected) === Boolean(expectedProtected))
        );
        if (byStem) return byStem;
      }
    }
  }
  return null;
}

function isViewerAccountMatch(accounts, handle, name) {
  const hKey = handle ? handleKey(handle) : '';
  if (hKey) {
    if (hKey === handleKey(accounts.main.handle)) return 'main';
    if (hKey === handleKey(accounts.priv.handle)) return 'priv';
  }
  const cleanName = cleanText(name, 60, '').toLowerCase();
  if (cleanName) {
    if (accounts.main.name && cleanName === accounts.main.name.toLowerCase()) return 'main';
    if (accounts.priv.name && cleanName === accounts.priv.name.toLowerCase()) return 'priv';
  }
  return '';
}

function buildPostMediaFromFields(fields) {
  const media = [];
  const rawImage = cleanText(stripOptionalPlaceholder(fields.image), 2048, '');
  const rawVideo = cleanText(stripOptionalPlaceholder(fields.video), 2048, '');
  const rawAlt = cleanText(stripOptionalPlaceholder(fields.alt), 400, '');

  if (rawVideo) {
    const safeVid = safeXUrl(rawVideo);
    media.push({
      type: 'video',
      url: safeVid,
      alt: rawAlt || (!safeVid ? cleanText(rawVideo, 400, 'Post video') : 'Post video'),
    });
  }
  if (rawImage) {
    const safeImg = safeXUrl(rawImage);
    media.push({
      type: 'photo',
      url: safeImg,
      alt: rawAlt || (!safeImg ? cleanText(rawImage, 400, 'Post photo') : 'Post photo'),
    });
  } else if (!rawVideo && rawAlt) {
    media.push({
      type: 'photo',
      url: '',
      alt: rawAlt,
    });
  }
  return media;
}

function buildQuoteFromTargetOrFields(fields, lookupPost) {
  const quoteId = cleanText(stripOptionalPlaceholder(fields.quote_id), 80, '');
  const target = quoteId ? lookupPost(quoteId) : null;
  const quoteName = cleanText(stripOptionalPlaceholder(fields.quote_name), 60, '') || (target ? target.authorName : '');
  const rawQuoteHandle = stripOptionalPlaceholder(fields.quote_handle);
  const quoteHandle =
    (rawQuoteHandle ? normalizeXHandle(rawQuoteHandle, quoteName) : '') ||
    (target ? target.authorHandle : quoteName ? normalizeXHandle('', quoteName) : '');
  const quoteText = cleanMultiline(stripOptionalPlaceholder(fields.quote_text), 2000, '') || (target ? target.text : '');
  const quoteAlt =
    cleanText(stripOptionalPlaceholder(fields.quote_alt), 320, '') ||
    (target && target.media?.[0]?.alt ? target.media[0].alt : '');

  if (!target && !quoteText && !quoteName && !quoteHandle) {
    return null;
  }

  return normalizeQuoteOf({
    id: target ? target.id : quoteId,
    authorName: quoteName || 'X User',
    authorHandle: quoteHandle,
    verified: fields.quote_verified
      ? normalizeVerified(fields.quote_verified, 'none')
      : target
        ? target.verified
        : 'none',
    protected:
      parseOptionalBoolean(fields.quote_protected) ?? (target ? Boolean(target.protected) : false),
    time: cleanText(fields.quote_time, 40, '') || (target ? target.time : '1h'),
    text: quoteText,
    mediaAlt: quoteAlt,
  });
}

function postMentionsViewer(state, text) {
  if (!text) return false;
  const lower = text.toLowerCase();
  const candidates = [
    state.accounts.main.handle,
    state.accounts.priv.handle,
    state.accounts.main.name ? `@${state.accounts.main.name}` : '',
  ]
    .map((v) => String(v || '').trim().toLowerCase())
    .filter(Boolean);
  return candidates.some((token) => lower.includes(token));
}

function orderBatchPostsPreservingThreads(batchPosts) {
  if (batchPosts.length <= 1) return batchPosts;
  const byGroup = new Map();
  for (const post of batchPosts) {
    if (!post.threadGroupId) continue;
    if (!byGroup.has(post.threadGroupId)) byGroup.set(post.threadGroupId, []);
    byGroup.get(post.threadGroupId).push(post);
  }
  for (const groupList of byGroup.values()) {
    groupList.sort((a, b) => (a.threadIndex || 0) - (b.threadIndex || 0));
  }

  const emittedGroups = new Set();
  const ordered = [];
  for (const post of batchPosts) {
    if (!post.threadGroupId) {
      ordered.push(post);
      continue;
    }
    if (emittedGroups.has(post.threadGroupId)) continue;
    emittedGroups.add(post.threadGroupId);
    ordered.push(...byGroup.get(post.threadGroupId));
  }
  return ordered;
}

/**
 * Pure cloned reducer applying an extracted `<x-app>` payload onto `xState`.
 */
export function applyXPayload(
  xState,
  extracted,
  { userName = '玩家', autoFollowAuthors = false, forceProtectedPosts = false } = {}
) {
  const next = normalizeXState(xState, userName);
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
      addedPosts: 0,
      addedReplies: 0,
      addedTrends: 0,
      addedNotifications: 0,
    };
  }

  let applied = false;
  let addedPosts = 0;
  let addedReplies = 0;
  let addedTrends = 0;
  let addedNotifications = 0;

  const incomingTrends = [];
  const incomingBatchPosts = [];
  const deferredQuoteRefs = [];
  const pendingReplies = [];
  const incomingNotifs = [];
  let latestPostId = next.posts[0]?.id || '';

  const existingById = new Map(next.posts.map((p) => [p.id, p]));
  const batchById = new Map();
  const lookupPost = (id) => batchById.get(id) || existingById.get(id) || null;

  const explicitNotifKeys = new Set(
    extracted.items
      .filter((it) => it && it.kind === 'notif')
      .map((it) => {
        const k = normalizeNotifKind(it.fields?.kind, 'mention');
        const h = handleKey(it.fields?.handle || it.fields?.name || '');
        const p = cleanText(it.fields?.post, 80, '');
        return `${k}|${h}|${p}`;
      })
  );

  for (const item of extracted.items) {
    if (!isPlainObject(item) || !isPlainObject(item.fields)) continue;
    const { kind, fields } = item;

    if (kind === 'trend') {
      const topic = cleanText(fields.topic, 120, '');
      if (!topic) continue;
      incomingTrends.push({
        rank: parseNumericCount(fields.rank, incomingTrends.length + 1, 1, 99),
        category: cleanText(fields.category, 80, 'Trending') || 'Trending',
        topic,
        postsCount: cleanText(fields.posts, 40, '18.2K posts') || '18.2K posts',
        summary: cleanText(fields.summary, 320, ''),
      });
      addedTrends += 1;
      applied = true;
      continue;
    }

    if (kind === 'profile') {
      const isViewerPriv = parseBooleanFlag(fields.viewer_priv, false);
      const rawProfileName = cleanText(fields.name, 60, '');
      const cleanUserLower = cleanText(userName, 60, '').toLowerCase();
      const matchesUninitMainUser =
        !isViewerPriv &&
        !next.accounts.main.initializedFromPersona &&
        Boolean(rawProfileName && cleanUserLower && cleanUserLower !== '玩家' && rawProfileName.toLowerCase() === cleanUserLower) &&
        !parseBooleanFlag(fields.protected, false);
      const isViewerMain = parseBooleanFlag(fields.viewer_main, false) || matchesUninitMainUser;

      if (isViewerMain) {
        if (fields.name) next.accounts.main.name = cleanText(fields.name, 60, next.accounts.main.name);
        if (fields.handle) {
          next.accounts.main.handle = normalizeXHandle(fields.handle, next.accounts.main.name);
        } else if (!next.accounts.main.handle && next.accounts.main.name) {
          next.accounts.main.handle = normalizeXHandle('', next.accounts.main.name);
        }
        if (Object.hasOwn(fields, 'bio')) {
          next.accounts.main.bio = cleanMultiline(fields.bio, 400, '');
        }
        if (Object.hasOwn(fields, 'location')) {
          next.accounts.main.location = cleanText(fields.location, 80, '');
        }
        if (fields.verified) {
          next.accounts.main.verified = normalizeVerified(fields.verified, next.accounts.main.verified);
        }
        const protOpt = parseOptionalBoolean(fields.protected);
        if (protOpt !== undefined) next.accounts.main.protected = protOpt;
        if (fields.followers) {
          next.accounts.main.followers = parseNumericCount(
            fields.followers,
            next.accounts.main.followers
          );
        }
        const mainFollowingRaw = fields.following_count ?? fields.following;
        if (mainFollowingRaw && /^\d/.test(String(mainFollowingRaw).trim())) {
          next.accounts.main.following = parseNumericCount(
            mainFollowingRaw,
            next.accounts.main.following
          );
        }
        next.accounts.main.initializedFromPersona = true;
        applied = true;
        continue;
      }

      if (isViewerPriv) {
        if (fields.name) next.accounts.priv.name = cleanText(fields.name, 60, next.accounts.priv.name);
        if (fields.handle) {
          next.accounts.priv.handle = normalizeXHandle(fields.handle, next.accounts.priv.name);
        }
        if (Object.hasOwn(fields, 'bio')) {
          next.accounts.priv.bio = cleanMultiline(fields.bio, 400, next.accounts.priv.bio);
        }
        if (Object.hasOwn(fields, 'location')) {
          next.accounts.priv.location = cleanText(fields.location, 80, next.accounts.priv.location);
        }
        if (fields.verified) {
          next.accounts.priv.verified = normalizeVerified(fields.verified, 'none');
        }
        const protOpt = parseOptionalBoolean(fields.protected);
        next.accounts.priv.protected = protOpt !== undefined ? protOpt : true;
        if (fields.followers) {
          next.accounts.priv.followers = parseNumericCount(fields.followers, next.accounts.priv.followers);
        }
        const privFollowingRaw = fields.following_count ?? fields.following;
        if (privFollowingRaw && /^\d/.test(String(privFollowingRaw).trim())) {
          next.accounts.priv.following = parseNumericCount(privFollowingRaw, next.accounts.priv.following);
        }
        next.accounts.priv.initializedFromPersona = true;
        applied = true;
        continue;
      }

      const name = cleanXAccountName(fields.name) || cleanText(fields.handle, 60, '').replace(/^@+/, '');
      const handle = normalizeXHandle(fields.handle, name);
      if (!name && !handle) continue;

      const incomingProtHint = parseOptionalBoolean(fields.protected);
      let existing = findProfileByHandleOrName(next.profiles, handle, name, incomingProtHint);
      const wasPending = existing ? existing.pendingFollowRequest : false;
      const prevHandle = existing ? existing.handle : '';
      if (!existing) {
        existing = {
          id: cleanText(fields.id, 80, '') || makeRuntimeId('xp', handle || name),
          handle: handle || normalizeXHandle('', name),
          name: name || handle.replace(/^@/, ''),
          bio: '',
          location: '',
          verified: 'none',
          protected: false,
          followers: null,
          followingCount: null,
          following: false,
          followsViewer: false,
          pendingFollowRequest: false,
        };
        next.profiles.push(existing);
      } else {
        if (name) existing.name = name;
        if (handle && !/^@(?:x_[a-z0-9]{4,10}|(?:x_)?user_[a-z0-9]+)$/i.test(handle)) {
          existing.handle = handle;
        }
        if (prevHandle && existing.handle && handleKey(prevHandle) !== handleKey(existing.handle)) {
          for (const pst of next.posts) {
            if (!pst.isPlayerPost && handleKey(pst.authorHandle) === handleKey(prevHandle)) {
              pst.authorHandle = existing.handle;
            }
          }
          for (const ntf of next.notifications) {
            if (handleKey(ntf.actorHandle) === handleKey(prevHandle)) {
              ntf.actorHandle = existing.handle;
            }
          }
        }
      }

      if (Object.hasOwn(fields, 'bio') && fields.bio) existing.bio = cleanMultiline(fields.bio, 400, '');
      if (Object.hasOwn(fields, 'location') && fields.location) existing.location = cleanText(fields.location, 80, '');
      if (fields.verified) existing.verified = normalizeVerified(fields.verified, existing.verified);
      const prot = parseOptionalBoolean(fields.protected);
      if (prot !== undefined) existing.protected = prot;
      if (fields.followers !== undefined && String(fields.followers).trim() !== '') {
        const parsedFollowers = parseNumericCount(fields.followers, -1, 0, 9999999999);
        if (parsedFollowers >= 0) existing.followers = parsedFollowers;
      }
      const rawFollowingCnt =
        fields.following_count !== undefined && String(fields.following_count).trim() !== ''
          ? fields.following_count
          : (fields.following !== undefined && /^\d/.test(String(fields.following).trim()) ? fields.following : undefined);
      if (rawFollowingCnt !== undefined && String(rawFollowingCnt).trim() !== '') {
        const parsedFollowingCnt = parseNumericCount(rawFollowingCnt, -1, 0, 9999999999);
        if (parsedFollowingCnt >= 0) existing.followingCount = parsedFollowingCnt;
      }
      const fol = parseOptionalBoolean(fields.following);
      if (fol !== undefined && (fol === true || !existing.following)) existing.following = fol;
      const folViewer = parseOptionalBoolean(fields.follows_viewer);
      if (folViewer !== undefined) existing.followsViewer = folViewer;
      const req = parseOptionalBoolean(fields.request);
      if (req !== undefined) existing.pendingFollowRequest = req;

      if (
        !wasPending &&
        existing.pendingFollowRequest &&
        !explicitNotifKeys.has(`lock_request|${handleKey(existing.handle)}|`)
      ) {
        incomingNotifs.push({
          id: makeRuntimeId('xn', `lock_request|${existing.handle}`),
          kind: 'lock_request',
          actorName: existing.name,
          actorHandle: existing.handle,
          verified: existing.verified,
          protected: existing.protected || true,
          text: `请求关注你的锁推私密小号 ${next.accounts.priv.handle}`,
          postId: '',
          time: 'now',
          read: false,
        });
        addedNotifications += 1;
      }

      applied = true;
      continue;
    }

    if (kind === 'post') {
      const viewerMode = isViewerAccountMatch(next.accounts, fields.handle, fields.name);
      const postProtHint =
        parseOptionalBoolean(fields.protected) ?? (forceProtectedPosts ? true : undefined);
      const linkedProfile = !viewerMode
        ? findProfileByHandleOrName(next.profiles, fields.handle, fields.name, postProtHint)
        : null;

      const authorName =
        (viewerMode ? next.accounts[viewerMode].name : linkedProfile?.name) ||
        cleanXAccountName(fields.name) ||
        cleanText(fields.handle, 60, '').replace(/^@+/, '') ||
        'X User';
      const linkedHasRealHandle =
        Boolean(linkedProfile?.handle)
        && !/^@(?:x_[a-z0-9]{4,10}|(?:x_)?user_[a-z0-9]+)$/i.test(linkedProfile.handle);
      const authorHandle =
        (viewerMode ? next.accounts[viewerMode].handle : '') ||
        (linkedHasRealHandle ? linkedProfile.handle : '') ||
        (fields.handle ? normalizeXHandle(fields.handle, authorName) : '') ||
        linkedProfile?.handle ||
        normalizeXHandle('', authorName);
      const verified = fields.verified
        ? normalizeVerified(fields.verified, 'none')
        : viewerMode
          ? next.accounts[viewerMode].verified
          : linkedProfile?.verified || 'none';
      const isProtected =
        parseOptionalBoolean(fields.protected) ??
        (forceProtectedPosts
          ? true
          : viewerMode
            ? next.accounts[viewerMode].protected
            : linkedProfile?.protected || false);

      const media = buildPostMediaFromFields(fields);
      const cleanQuoteId = cleanText(stripOptionalPlaceholder(fields.quote_id), 80, '');
      const quoteOf = buildQuoteFromTargetOrFields(fields, lookupPost);
      const text = cleanMultiline(fields.text, 4000, '');
      if (!text && media.length === 0 && !quoteOf && !cleanQuoteId) continue;

      const explicitId = cleanText(fields.id, 80, '');
      const postId = explicitId || makeRuntimeId('xpst', `${authorHandle}|${text}`);
      const existingPost = existingById.get(postId);
      const cleanedThreadField = Object.hasOwn(fields, 'thread')
        ? cleanText(stripOptionalPlaceholder(fields.thread), 80, '')
        : undefined;
      const resolvedThreadGroupId =
        cleanedThreadField !== undefined
          ? cleanedThreadField
          : (existingPost?.threadGroupId || '');
      const resolvedThreadIndex = resolvedThreadGroupId
        ? parseNumericCount(fields.thread_index, existingPost?.threadIndex || 0, 0, 99)
        : 0;

      const postObj = {
        id: postId,
        authorName,
        authorHandle,
        verified,
        protected: isProtected,
        accountMode:
          fields.account_mode === 'main' || fields.account_mode === 'priv'
            ? fields.account_mode
            : viewerMode || 'npc',
        isPlayerPost: Boolean(viewerMode),
        isDeletedSnap: parseBooleanFlag(fields.deleted, existingPost?.isDeletedSnap || false),
        time: cleanText(fields.time, 40, existingPost?.time || 'now') || 'now',
        text: text || existingPost?.text || '',
        media: media.length > 0 ? media : existingPost?.media || [],
        quoteOf: quoteOf || existingPost?.quoteOf || null,
        threadGroupId: resolvedThreadGroupId,
        threadIndex: resolvedThreadIndex,
        communityNote: Object.hasOwn(fields, 'note')
          ? cleanMultiline(stripOptionalPlaceholder(fields.note), 1600, '')
          : existingPost?.communityNote || '',
        repliesCount: parseNumericCount(
          fields.replies,
          existingPost?.repliesCount || 0,
          0,
          999999999
        ),
        repostsCount: parseNumericCount(
          fields.reposts,
          existingPost?.repostsCount || 0,
          0,
          999999999
        ),
        likesCount: parseNumericCount(
          fields.likes,
          existingPost?.likesCount || 0,
          0,
          999999999
        ),
        viewsCount: cleanText(fields.views, 32, existingPost?.viewsCount || '1.2K') || '1.2K',
        likedByMe: existingPost?.likedByMe || false,
        repostedByMe: existingPost?.repostedByMe || false,
        bookmarkedByMe: existingPost?.bookmarkedByMe || false,
        replies: existingPost ? [...existingPost.replies] : [],
      };

      if (cleanQuoteId) {
        deferredQuoteRefs.push({ post: postObj, fields });
      }

      if (!viewerMode && !linkedProfile) {
        next.profiles.push({
          id: makeRuntimeId('xp', authorHandle),
          handle: authorHandle,
          name: authorName,
          bio: '',
          location: '',
          verified,
          protected: isProtected,
          followers: null,
          followingCount: null,
          following: Boolean(isProtected || autoFollowAuthors),
          followsViewer: Boolean(isProtected),
          pendingFollowRequest: false,
        });
      } else if (!viewerMode && linkedProfile && autoFollowAuthors) {
        linkedProfile.following = true;
      }

      batchById.set(postId, postObj);
      incomingBatchPosts.push(postObj);
      latestPostId = postId;
      if (!existingPost) {
        addedPosts += 1;
      }
      applied = true;
      continue;
    }

    if (kind === 'reply') {
      pendingReplies.push({ fields, fallbackPostId: latestPostId });
      continue;
    }

    if (kind === 'notif') {
      const notifKind = normalizeNotifKind(fields.kind, 'mention');
      const notifProtHint = parseOptionalBoolean(fields.protected);
      const linked = findProfileByHandleOrName(next.profiles, fields.handle, fields.name, notifProtHint);
      const actorName =
        linked?.name ||
        cleanXAccountName(fields.name) ||
        cleanText(fields.handle, 60, '').replace(/^@+/, '') ||
        'X User';
      const linkedHasRealHandle =
        Boolean(linked?.handle)
        && !/^@(?:x_[a-z0-9]{4,10}|(?:x_)?user_[a-z0-9]+)$/i.test(linked.handle);
      const actorHandle =
        (linkedHasRealHandle ? linked.handle : '') ||
        (fields.handle ? normalizeXHandle(fields.handle, actorName) : '') ||
        linked?.handle ||
        normalizeXHandle('', actorName);
      const verified = fields.verified
        ? normalizeVerified(fields.verified, 'none')
        : linked?.verified || 'none';
      const isProtected =
        parseOptionalBoolean(fields.protected) ??
        (linked ? linked.protected : notifKind === 'lock_request');
      const targetPostRaw = cleanText(fields.post, 80, '');
      const postId = targetPostRaw.toLowerCase() === 'latest' ? latestPostId : targetPostRaw;
      const text = cleanText(fields.text, 400, '') || getDefaultNotifText(notifKind);

      if (notifKind === 'lock_request') {
        let actorProfile = findProfileByHandleOrName(next.profiles, actorHandle, actorName);
        if (!actorProfile) {
          actorProfile = {
            id: makeRuntimeId('xp', actorHandle),
            handle: actorHandle,
            name: actorName,
            bio: '',
            location: '',
            verified,
            protected: isProtected,
            followers: null,
            followingCount: null,
            following: false,
            followsViewer: false,
            pendingFollowRequest: true,
          };
          next.profiles.push(actorProfile);
        } else {
          actorProfile.pendingFollowRequest = true;
          if (isProtected) actorProfile.protected = true;
        }
      }

      incomingNotifs.push({
        id: cleanText(fields.id, 80, '') || makeRuntimeId('xn', `${notifKind}|${actorHandle}|${postId}|${text}`),
        kind: notifKind,
        actorName,
        actorHandle,
        verified,
        protected: isProtected,
        text,
        postId,
        time: cleanText(fields.time, 40, 'now') || 'now',
        read: parseBooleanFlag(fields.read, false),
      });
      addedNotifications += 1;
      applied = true;
    }
  }

  // Second pass: resolve forward-referenced `quote_id` across the full incoming batch + existing store
  for (const { post, fields } of deferredQuoteRefs) {
    const resolved = buildQuoteFromTargetOrFields(fields, lookupPost);
    if (resolved) {
      post.quoteOf = resolved;
    }
  }

  // Merge posts preserving thread ordering within the batch and prepending ahead of older posts
  if (incomingBatchPosts.length > 0) {
    const orderedBatch = orderBatchPostsPreservingThreads(incomingBatchPosts);
    const batchIds = new Set(orderedBatch.map((p) => p.id));
    const remainingOld = next.posts.filter((p) => !batchIds.has(p.id));
    next.posts = [...orderedBatch, ...remainingOld].slice(0, MAX_X_POSTS);

    // Auto-emit mention/quote notifications for new NPC posts when not explicitly emitted
    for (const post of orderedBatch) {
      if (post.isPlayerPost || existingById.has(post.id)) continue;
      const hKey = handleKey(post.authorHandle);
      if (
        post.quoteOf?.id &&
        lookupPost(post.quoteOf.id)?.isPlayerPost &&
        !explicitNotifKeys.has(`quote|${hKey}|${post.id}`)
      ) {
        incomingNotifs.push({
          id: makeRuntimeId('xn', `quote|${post.id}`),
          kind: 'quote',
          actorName: post.authorName,
          actorHandle: post.authorHandle,
          verified: post.verified,
          protected: post.protected,
          text: `引用了你的推文：「${cleanText(splitXTranslation(post.text).original, 60, '')}」`,
          postId: post.id,
          time: post.time,
          read: false,
        });
        addedNotifications += 1;
      } else if (
        postMentionsViewer(next, post.text) &&
        !explicitNotifKeys.has(`mention|${hKey}|${post.id}`)
      ) {
        incomingNotifs.push({
          id: makeRuntimeId('xn', `mention|${post.id}`),
          kind: 'mention',
          actorName: post.authorName,
          actorHandle: post.authorHandle,
          verified: post.verified,
          protected: post.protected,
          text: `在推文中提及了你：「${cleanText(splitXTranslation(post.text).original, 60, '')}」`,
          postId: post.id,
          time: post.time,
          read: false,
        });
        addedNotifications += 1;
      }
    }
  }

  // Apply replies against merged `next.posts` with cross-turn generic-ID collision protection & batch parent alias remapping
  const mergedPostMap = new Map(next.posts.map((p) => [p.id, p]));
  const batchReplyAliases = new Map();
  for (const { fields, fallbackPostId } of pendingReplies) {
    const text = cleanMultiline(fields.text, 2000, '');
    if (!text) continue;
    const rawTarget = cleanText(fields.post, 80, '');
    const targetId =
      !rawTarget || rawTarget.toLowerCase() === 'latest'
        ? fallbackPostId || next.activePostId || next.posts[0]?.id || ''
        : rawTarget;
    const targetPost = mergedPostMap.get(targetId);
    if (!targetPost) continue;

    const viewerMode = isViewerAccountMatch(next.accounts, fields.handle, fields.name);
    const replyProtHint = parseOptionalBoolean(fields.protected);
    const linked = !viewerMode
      ? findProfileByHandleOrName(next.profiles, fields.handle, fields.name, replyProtHint)
      : null;
    const authorName =
      (viewerMode ? next.accounts[viewerMode].name : linked?.name) ||
      cleanXAccountName(fields.name) ||
      cleanText(fields.handle, 60, '').replace(/^@+/, '') ||
      'X User';
    const linkedHasRealHandle =
      Boolean(linked?.handle)
      && !/^@(?:x_[a-z0-9]{4,10}|(?:x_)?user_[a-z0-9]+)$/i.test(linked.handle);
    const authorHandle =
      (viewerMode ? next.accounts[viewerMode].handle : '') ||
      (linkedHasRealHandle ? linked.handle : '') ||
      (fields.handle ? normalizeXHandle(fields.handle, authorName) : '') ||
      linked?.handle ||
      normalizeXHandle('', authorName);
    const verified = fields.verified
      ? normalizeVerified(fields.verified, 'none')
      : viewerMode
        ? next.accounts[viewerMode].verified
        : linked?.verified || 'none';
    const isProtected =
      parseOptionalBoolean(fields.protected) ??
      (viewerMode ? next.accounts[viewerMode].protected : linked?.protected || false);
    const parentRaw = cleanText(fields.parent, 80, '');
    let parent = !parentRaw || parentRaw === '-' ? null : parentRaw;
    if (parent && batchReplyAliases.has(`${targetPost.id}::${parent}`)) {
      parent = batchReplyAliases.get(`${targetPost.id}::${parent}`);
    }

    const rawExplicitId = cleanText(fields.id, 80, '');
    const exactDup = targetPost.replies.find(
      (r) => handleKey(r.authorHandle) === handleKey(authorHandle) && r.text.trim() === text.trim()
    );
    if (exactDup) {
      if (rawExplicitId) batchReplyAliases.set(`${targetPost.id}::${rawExplicitId}`, exactDup.id);
      continue;
    }

    let replyId = rawExplicitId || makeRuntimeId('xr', `${targetPost.id}|${authorHandle}|${text}`);
    if (targetPost.replies.some((r) => r.id === replyId)) {
      let suffix = 2;
      let candidate = `${replyId}_${suffix}`;
      while (targetPost.replies.some((r) => r.id === candidate)) {
        suffix += 1;
        candidate = `${replyId}_${suffix}`;
      }
      if (rawExplicitId) batchReplyAliases.set(`${targetPost.id}::${rawExplicitId}`, candidate);
      replyId = candidate;
    } else if (rawExplicitId) {
      batchReplyAliases.set(`${targetPost.id}::${rawExplicitId}`, replyId);
    }

    targetPost.replies.push({
      id: replyId,
      parent,
      authorName,
      authorHandle,
      verified,
      protected: isProtected,
      time: cleanText(fields.time, 40, 'now') || 'now',
      text,
      likesCount: parseNumericCount(fields.likes, 0, 0, 999999999),
      likedByMe: false,
    });
    targetPost.repliesCount = Math.max(targetPost.repliesCount + 1, targetPost.replies.length);
    addedReplies += 1;
    applied = true;

    if (
      !viewerMode &&
      targetPost.isPlayerPost &&
      !explicitNotifKeys.has(`mention|${handleKey(authorHandle)}|${targetPost.id}`)
    ) {
      incomingNotifs.push({
        id: makeRuntimeId('xn', `reply|${replyId}`),
        kind: 'mention',
        actorName: authorName,
        actorHandle: authorHandle,
        verified,
        protected: isProtected,
        text: `回复了你的推文：「${cleanText(splitXTranslation(text).original, 60, '')}」`,
        postId: targetPost.id,
        time: cleanText(fields.time, 40, 'now') || 'now',
        read: false,
      });
      addedNotifications += 1;
    }
  }

  // Merge trends (incoming first, ordered by explicit rank within incoming batch, deduped by topic)
  if (incomingTrends.length > 0) {
    incomingTrends.sort((a, b) => a.rank - b.rank);
    const seenTopics = new Set();
    const mergedTrends = [];
    for (const t of [...incomingTrends, ...next.trends]) {
      const key = t.topic.toLowerCase();
      if (seenTopics.has(key)) continue;
      seenTopics.add(key);
      mergedTrends.push(t);
    }
    next.trends = mergedTrends.slice(0, MAX_X_TRENDS).map((t, idx) => ({
      ...t,
      rank: idx + 1,
    }));
  }

  // Merge notifications
  if (incomingNotifs.length > 0) {
    const seenIds = new Set();
    const mergedNotifs = [];
    for (const n of [...incomingNotifs, ...next.notifications]) {
      if (seenIds.has(n.id)) continue;
      seenIds.add(n.id);
      mergedNotifs.push(n);
    }
    next.notifications = mergedNotifs.slice(0, MAX_X_NOTIFICATIONS);
  }

  next.unreadCount = next.notifications.filter((n) => !n.read).length;
  if (applied) {
    next.lastError = null;
  }

  return {
    state: next,
    applied,
    addedPosts,
    addedReplies,
    addedTrends,
    addedNotifications,
  };
}

/* -------------------------------------------------------------------------- *
 * Local Pure Mutators
 * -------------------------------------------------------------------------- */

/**
 * Switches between `'main'` (public verified account) and `'priv'` (`🔒` locked alt account).
 */
export function switchXAccountState(xState, accountMode = 'main') {
  const next = normalizeXState(xState);
  next.activeAccount = accountMode === 'priv' ? 'priv' : 'main';
  return { state: next, activeAccount: next.activeAccount };
}

/**
 * Updates profile fields on `'main'` or `'priv'` account and syncs player's existing posts/replies.
 */
export function updateXProfileState(xState, { accountMode = 'main', patch = {} } = {}) {
  const next = normalizeXState(xState);
  const mode = accountMode === 'priv' ? 'priv' : 'main';
  const target = next.accounts[mode];
  const src = isPlainObject(patch) ? patch : {};

  if (typeof src.name === 'string' && src.name.trim()) {
    target.name = cleanText(src.name, 60, target.name);
  }
  if (typeof src.handle === 'string' && src.handle.trim()) {
    target.handle = normalizeXHandle(src.handle, target.name);
  }
  if (typeof src.bio === 'string') {
    target.bio = cleanMultiline(src.bio, 400, '');
  }
  if (typeof src.location === 'string') {
    target.location = cleanText(src.location, 80, '');
  }
  if (typeof src.joined === 'string' && src.joined.trim()) {
    target.joined = cleanText(src.joined, 60, target.joined);
  }
  if (typeof src.verified === 'string') {
    target.verified = normalizeVerified(src.verified, target.verified);
  }
  if (typeof src.protected === 'boolean') {
    target.protected = src.protected;
  }
  if (mode === 'main') {
    target.initializedFromPersona = true;
  }

  for (const post of next.posts) {
    if (post.isPlayerPost && post.accountMode === mode) {
      post.authorName = target.name;
      post.authorHandle = target.handle;
      post.verified = target.verified;
      post.protected = target.protected;
    }
  }

  return { state: next, account: target };
}

/**
 * Publishes 1..4 tweets (single tweet or multi-tweet Thread) from `'main'` or `'priv'` account.
 */
export function publishPlayerXPosts(
  xState,
  {
    accountMode = '',
    texts = [],
    quotePostId = '',
    mediaUrl = '',
    mediaAlt = '',
    userName = '玩家',
  } = {}
) {
  const next = normalizeXState(xState, userName);
  const mode =
    accountMode === 'priv'
      ? 'priv'
      : accountMode === 'main'
        ? 'main'
        : next.activeAccount;
  const acct = next.accounts[mode];
  const authorName = acct.name || cleanText(userName, 60, '玩家') || '玩家';
  const authorHandle = acct.handle || normalizeXHandle('', authorName);

  const rawList = Array.isArray(texts) ? texts : typeof texts === 'string' ? [texts] : [];
  const cleanTexts = rawList
    .map((t) => cleanMultiline(t, 2000, ''))
    .filter(Boolean)
    .slice(0, MAX_X_THREAD_LEN);

  const quotedTarget = quotePostId
    ? next.posts.find((p) => p.id === quotePostId) || null
    : null;
  const quoteOf = quotedTarget
    ? {
        id: quotedTarget.id,
        authorName: quotedTarget.authorName,
        authorHandle: quotedTarget.authorHandle,
        verified: quotedTarget.verified,
        protected: quotedTarget.protected,
        time: quotedTarget.time,
        text: quotedTarget.text,
        mediaAlt: quotedTarget.media?.[0]?.alt || '',
      }
    : null;

  const rawUrl = cleanText(mediaUrl, 2048, '');
  const safeUrl = safeXUrl(rawUrl);
  const cleanAlt =
    cleanText(mediaAlt, 400, '') || (!safeUrl && rawUrl ? cleanText(rawUrl, 400, '') : '');
  const firstMedia =
    safeUrl || cleanAlt
      ? [{ type: 'photo', url: safeUrl, alt: cleanAlt || 'Post photo' }]
      : [];

  if (cleanTexts.length === 0 && (quoteOf || firstMedia.length > 0)) {
    cleanTexts.push('');
  }
  if (cleanTexts.length === 0) {
    return { state: next, posts: [] };
  }

  const isThread = cleanTexts.length > 1;
  const threadGroupId = isThread ? makeRuntimeId('xth', `${authorHandle}|${cleanTexts[0]}`) : '';

  const createdPosts = cleanTexts.map((body, idx) => ({
    id: makeRuntimeId('xpst', `${authorHandle}|${idx}|${body}`),
    authorName,
    authorHandle,
    verified: acct.verified,
    protected: acct.protected,
    accountMode: mode,
    isPlayerPost: true,
    isDeletedSnap: false,
    time: 'now',
    text: body,
    media: idx === 0 ? firstMedia : [],
    quoteOf: idx === 0 ? quoteOf : null,
    threadGroupId,
    threadIndex: isThread ? idx + 1 : 0,
    communityNote: '',
    repliesCount: 0,
    repostsCount: 0,
    likesCount: 0,
    viewsCount: mode === 'priv' ? '12' : '1',
    likedByMe: false,
    repostedByMe: false,
    bookmarkedByMe: false,
    replies: [],
  }));

  if (quotedTarget) {
    quotedTarget.repostsCount += 1;
  }

  next.posts = [...createdPosts, ...next.posts].slice(0, MAX_X_POSTS);
  return { state: next, posts: createdPosts };
}

/**
 * Appends a player reply to `postId` (top-level or nested under `parentReplyId`).
 */
export function replyPlayerXPost(
  xState,
  {
    postId = '',
    parentReplyId = null,
    accountMode = '',
    text = '',
    userName = '玩家',
  } = {}
) {
  const next = normalizeXState(xState, userName);
  const cleanBody = cleanMultiline(text, 2000, '');
  const targetPost = next.posts.find((p) => p.id === postId) || null;
  if (!targetPost || !cleanBody) {
    return { state: next, reply: null, post: null };
  }

  const mode =
    accountMode === 'priv'
      ? 'priv'
      : accountMode === 'main'
        ? 'main'
        : next.activeAccount;
  const acct = next.accounts[mode];
  const authorName = acct.name || cleanText(userName, 60, '玩家') || '玩家';
  const authorHandle = acct.handle || normalizeXHandle('', authorName);
  const cleanParent =
    parentReplyId && String(parentReplyId).trim() && String(parentReplyId).trim() !== '-'
      ? String(parentReplyId).trim()
      : null;

  const reply = {
    id: makeRuntimeId('xr', `${targetPost.id}|${authorHandle}|${cleanBody}`),
    parent: cleanParent,
    authorName,
    authorHandle,
    verified: acct.verified,
    protected: acct.protected,
    time: 'now',
    text: cleanBody,
    likesCount: 0,
    likedByMe: false,
  };

  targetPost.replies.push(reply);
  targetPost.repliesCount = Math.max(targetPost.repliesCount + 1, targetPost.replies.length);

  return { state: next, reply, post: targetPost };
}

/**
 * Toggles `'like' | 'repost' | 'bookmark'` on a post or `'like'` on a reply.
 */
export function interactXPostState(
  xState,
  { postId = '', replyId = null, action = 'like' } = {}
) {
  const next = normalizeXState(xState);
  const post = next.posts.find((p) => p.id === postId);
  if (!post) return { state: next };

  if (replyId) {
    const reply = post.replies.find((r) => r.id === replyId);
    if (reply && action === 'like') {
      reply.likedByMe = !reply.likedByMe;
      reply.likesCount = Math.max(0, reply.likesCount + (reply.likedByMe ? 1 : -1));
    }
    return { state: next };
  }

  if (action === 'like') {
    post.likedByMe = !post.likedByMe;
    post.likesCount = Math.max(0, post.likesCount + (post.likedByMe ? 1 : -1));
  } else if (action === 'repost') {
    post.repostedByMe = !post.repostedByMe;
    post.repostsCount = Math.max(0, post.repostsCount + (post.repostedByMe ? 1 : -1));
  } else if (action === 'bookmark') {
    post.bookmarkedByMe = !post.bookmarkedByMe;
  }

  return { state: next };
}

/**
 * Handles `'follow' | 'unfollow' | 'approve_request' | 'reject_request'` for public & `🔒` locked accounts.
 */
export function updateXFollowState(
  xState,
  { handle = '', name = '', action = 'follow' } = {}
) {
  const next = normalizeXState(xState);
  const rawInput = cleanText(handle || name, 60, '');
  if (!rawInput) {
    return { state: next, profile: null };
  }
  const looksLikeExplicitHandle = rawInput.startsWith('@') || /^[a-z0-9_.-]{2,32}$/i.test(rawInput);
  const cleanDisplayName = cleanText(name, 60, '') || (looksLikeExplicitHandle ? '' : rawInput.replace(/^@+/, ''));
  const normalizedHandle = looksLikeExplicitHandle
    ? normalizeXHandle(rawInput, cleanDisplayName)
    : normalizeXHandle('', cleanDisplayName || rawInput);
  if (!normalizedHandle) {
    return { state: next, profile: null };
  }

  let profile = findProfileByHandleOrName(next.profiles, looksLikeExplicitHandle ? normalizedHandle : '', cleanDisplayName || rawInput)
    || findProfileByHandleOrName(next.profiles, normalizedHandle, cleanDisplayName);
  if (!profile) {
    const fromPost = next.posts.find(
      (p) =>
        handleKey(p.authorHandle) === handleKey(normalizedHandle)
        || (cleanDisplayName && p.authorName.toLowerCase() === cleanDisplayName.toLowerCase())
    );
    const fromNotif = next.notifications.find(
      (n) =>
        handleKey(n.actorHandle) === handleKey(normalizedHandle)
        || (cleanDisplayName && n.actorName.toLowerCase() === cleanDisplayName.toLowerCase())
    );
    profile = {
      id: makeRuntimeId('xp', fromPost?.authorHandle || normalizedHandle),
      handle: fromPost?.authorHandle || fromNotif?.actorHandle || normalizedHandle,
      name: cleanDisplayName || fromPost?.authorName || fromNotif?.actorName || normalizedHandle.replace(/^@/, ''),
      bio: '',
      location: '',
      verified: fromPost?.verified || fromNotif?.verified || 'none',
      protected: fromPost?.protected ?? fromNotif?.protected ?? false,
      following: false,
      followsViewer: false,
      pendingFollowRequest: false,
    };
    next.profiles.push(profile);
  }

  const activeAcct = next.accounts[next.activeAccount];

  if (action === 'follow') {
    if (!profile.following) {
      profile.following = true;
      activeAcct.following += 1;
    }
  } else if (action === 'unfollow') {
    if (profile.following) {
      profile.following = false;
      activeAcct.following = Math.max(0, activeAcct.following - 1);
    }
  } else if (action === 'approve_request') {
    const wasFollowingViewer = profile.followsViewer;
    profile.pendingFollowRequest = false;
    profile.followsViewer = true;
    if (!wasFollowingViewer) {
      next.accounts.priv.followers += 1;
    }
    for (const n of next.notifications) {
      if (n.kind === 'lock_request' && handleKey(n.actorHandle) === handleKey(profile.handle)) {
        n.read = true;
      }
    }
  } else if (action === 'reject_request') {
    profile.pendingFollowRequest = false;
    for (const n of next.notifications) {
      if (n.kind === 'lock_request' && handleKey(n.actorHandle) === handleKey(profile.handle)) {
        n.read = true;
      }
    }
  }

  next.unreadCount = next.notifications.filter((n) => !n.read).length;
  return { state: next, profile };
}

/**
 * Marks one or all X notifications as read and updates `unreadCount`.
 */
export function markXReadState(xState, { notificationId = '', all = false } = {}) {
  const next = normalizeXState(xState);
  for (const notif of next.notifications) {
    if (all || (notificationId && notif.id === notificationId)) {
      notif.read = true;
    }
  }
  next.unreadCount = next.notifications.filter((n) => !n.read).length;
  return { state: next };
}

/* -------------------------------------------------------------------------- *
 * Prompt Builders
 * -------------------------------------------------------------------------- */

/**
 * Summarizes current X state into compact memory lines for prompt injection.
 */
/**
 * Deletes any X post/tweet (both NPC OOC tweets and player tweets) by `postId`
 * and cleans up related notifications / activePostId.
 */
export function deleteXPostState(xState, { postId = '' } = {}) {
  const next = normalizeXState(xState);
  const cleanId = cleanText(postId, 80, '');
  if (!cleanId) return { state: next, deleted: false, deletedId: '' };

  const before = next.posts.length;
  next.posts = next.posts.filter((p) => p.id !== cleanId);
  const deleted = next.posts.length < before;
  if (deleted) {
    next.notifications = next.notifications.filter((n) => n.postId !== cleanId);
    if (next.activePostId === cleanId) {
      next.activePostId = '';
    }
  }
  return { state: next, deleted, deletedId: deleted ? cleanId : '' };
}

/**
 * Deletes any X reply/comment on `postId` (cascading nested child replies whose `parent`
 * points transitively to `replyId`) and adjusts `repliesCount`.
 */
export function deleteXReplyState(xState, { postId = '', replyId = '' } = {}) {
  const next = normalizeXState(xState);
  const cleanPostId = cleanText(postId, 80, '');
  const cleanReplyId = cleanText(replyId, 80, '');
  if (!cleanPostId || !cleanReplyId) {
    return { state: next, deleted: false, removedCount: 0 };
  }
  const post = next.posts.find((p) => p.id === cleanPostId);
  if (!post || !Array.isArray(post.replies) || !post.replies.some((r) => r.id === cleanReplyId)) {
    return { state: next, deleted: false, removedCount: 0 };
  }

  const removedIds = new Set([cleanReplyId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of post.replies) {
      if (r && r.parent && removedIds.has(r.parent) && !removedIds.has(r.id)) {
        removedIds.add(r.id);
        changed = true;
      }
    }
  }

  const before = post.replies.length;
  post.replies = post.replies.filter((r) => !removedIds.has(r.id));
  const removedCount = before - post.replies.length;
  post.repliesCount = Math.max(post.replies.length, Math.max(0, (Number(post.repliesCount) || 0) - removedCount));
  return { state: next, deleted: removedCount > 0, removedCount };
}

export function buildXMemorySummary(xState) {
  const state = normalizeXState(xState);
  const main = state.accounts.main;
  const priv = state.accounts.priv;
  const activeModeLabel =
    state.activeAccount === 'priv'
      ? `🔒 锁推私密小号 ${priv.name}(${priv.handle})`
      : `公开主号 ${main.name || '玩家'}(${main.handle || '@player'} · ${main.followers || 0}粉)`;

  const lines = [
    `- 玩家当前切换身份：${activeModeLabel}｜大号：${main.name || '未命名'}(${main.handle || '@main'})｜锁推小号：${priv.name}(${priv.handle} 🔒)`,
  ];

  if (state.trends.length > 0) {
    const topTrends = state.trends
      .slice(0, 4)
      .map((t) => `#${t.rank} ${t.topic}(${t.postsCount})`)
      .join('、');
    lines.push(`- 当前 X 世趋榜（Trending）：${topTrends}`);
  }

  const mutualProfs = state.profiles.filter((p) => p.following && p.followsViewer);
  const oneWayFollowing = state.profiles.filter((p) => p.following && !p.followsViewer);
  const oneWayFollowers = state.profiles.filter((p) => !p.following && p.followsViewer);
  const relBits = [];
  if (mutualProfs.length > 0) {
    relBits.push(`⇄互关(${mutualProfs.slice(0, 16).map((p) => `${p.name}${p.handle}${p.protected ? '🔒' : ''}`).join('、')})`);
  }
  if (oneWayFollowing.length > 0) {
    relBits.push(`→已关注(${oneWayFollowing.slice(0, 14).map((p) => `${p.name}${p.handle}`).join('、')})`);
  }
  if (oneWayFollowers.length > 0) {
    relBits.push(`←关注我(${oneWayFollowers.slice(0, 10).map((p) => `${p.name}${p.handle}`).join('、')})`);
  }
  if (relBits.length > 0) {
    lines.push(`- 当前关注与互关关系：${relBits.join('；')}`);
  }

  const pendingReqs = state.profiles.filter((p) => p.pendingFollowRequest);
  if (pendingReqs.length > 0) {
    lines.push(
      `- 待处理锁推关注请求：${pendingReqs.map((p) => `${p.name}(${p.handle})`).join('、')}`
    );
  }

  if (state.posts.length === 0) {
    lines.push('- 时间线动态：暂无已缓存推文。');
  } else {
    for (const post of state.posts.slice(0, 5)) {
      const flags = [
        post.protected ? '🔒锁推' : '',
        post.isDeletedSnap ? '⚡秒删截屏' : '',
        post.threadGroupId ? `串推#${post.threadIndex || 1}` : '',
        post.quoteOf ? `引用${post.quoteOf.authorHandle}` : '',
        post.communityNote ? '含社区背景信息' : '',
      ]
        .filter(Boolean)
        .join('/');
      const flagPrefix = flags ? `[${flags}] ` : '';
      const snippet = cleanText(splitXTranslation(post.text).original, 76, '（纯图片推文）');
      lines.push(
        `- [${post.id}] ${flagPrefix}${post.authorName}(${post.authorHandle}) · ${post.time}：「${snippet}」（💬${post.repliesCount} 🔁${post.repostsCount} ❤️${post.likesCount}）`
      );
    }
  }

  return lines.join('\n');
}

/**
 * Builds the turn-level prompt injection for SillyTavern main chat turns.
 */
export function buildXTurnPrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  xState = null,
  includeBuiltinFormat = true,
} = {}) {
  const state = normalizeXState(xState, userName);
  const host = cleanText(charName, 48, '角色') || '角色';
  const player = cleanText(userName, 48, '玩家') || '玩家';
  const personaSnippet = cleanText(userPersona, 260, '');
  const summaryLines = buildXMemorySummary(state);

  if (!includeBuiltinFormat) {
    return [
      '[赛博小手机 · X (Twitter) 记忆同步（当前由挂载世界书接管格式规则）]',
      `以下为「${player}」与「${host}」在赛博小手机 X (Twitter) 中的实时大小号动态与世趋摘要，供剧情自然衔接：`,
      personaSnippet ? `- 玩家人设：${personaSnippet}` : '',
      summaryLines,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    '[赛博小手机 · X (Twitter) 协议（对用户正文不可见）]',
    '1. 静默原则：当剧情未涉及刷 X/Twitter、海外世趋、发推/串推、锁推小号或转推互动时，不要输出 <x-app> 块。',
    '2. 触发原则：当剧情触发刷推、海外舆论发酵、角色切锁推小号破防/秒删、玩家发推或回复时，请在正文最末尾附带一个合法的 <x-app>...</x-app> 块（正文不要出现标签字样）：',
    '   - 世趋词条：[trend | rank=1 | category=Entertainment · Trending | topic=#TopicName | posts=84.2K posts | summary=一句话舆情摘要]',
    '   - 账号档案：[profile | handle=@liyao_official | name=黎曜 | verified=blue | protected=false | bio=简介 | location=Milan]',
    '     （首次初始化玩家大号可加 viewer_main=true；角色锁推私密小号设 protected=true，请求关注玩家小号设 request=true）',
    '   - 推文（外语后紧跟 ⟡自然中文译文⟡；支持 thread/thread_index 串推、quote_id 引用、deleted=true 秒删截屏、note=社区背景信息打脸公关通稿）：',
    '     [post | id=x201 | name=黎曜 | handle=@liyao_official | verified=blue | time=5m | alt=画面描述 | replies=120 | reposts=840 | likes=9200 | views=180K | text=English or multilingual tweet⟡自然中文译文⟡]',
    '     [post | id=x202 | name=3:15 AM | handle=@afterhours_ly | protected=true | deleted=true | thread=th_1 | thread_index=1 | time=2m | text=Locked alt confession...⟡锁推小号真心话……⟡]',
    '     [post | id=x203 | name=工作室 | handle=@studio | verified=gold | quote_id=x201 | note=Readers added context: ...⟡读者添加了背景信息：……⟡ | text=PR statement⟡公关声明⟡]',
    '   - 推文回复：[reply | post=x201 | parent=- | name=网友 | handle=@fan_01 | time=1m | likes=42 | text=Reply text⟡中文译文⟡]',
    '   - 互动通知：[notif | kind=lock_request | name=3:15 AM | handle=@afterhours_ly | protected=true | time=now | text=请求关注你的锁推私密小号]',
    '   - 若本轮确无新变化，可输出空块 <x-app></x-app>。',
    personaSnippet ? `3. 玩家身份：${personaSnippet}` : '',
    `${personaSnippet ? '4' : '3'}. 当前 X (Twitter) 实时摘要（核心角色：${host}，玩家：${player}）：`,
    summaryLines,
  ]
    .filter(Boolean)
    .join('\n');
}

function collectPendingXActivities(state) {
  const playerHandles = new Set(
    [state?.accounts?.main?.handle, state?.accounts?.priv?.handle]
      .map((h) => handleKey(h))
      .filter(Boolean)
  );
  const isPlayerHandle = (h) => Boolean(h && playerHandles.has(handleKey(h)));
  const items = [];

  for (const post of Array.isArray(state?.posts) ? state.posts : []) {
    if (!post || !post.id) continue;
    const replies = Array.isArray(post.replies) ? post.replies : [];
    const hasNpcReply = replies.some((r) => r && !isPlayerHandle(r.authorHandle));

    if ((post.isPlayerPost || isPlayerHandle(post.authorHandle)) && !hasNpcReply) {
      const modeTag = post.protected || post.accountMode === 'priv' ? '🔒锁推小号' : '公开大号';
      items.push(
        `- [待回应新推文 | postId=${post.id} | ${modeTag}] 玩家发推：「${cleanText(splitXTranslation(post.text).original, 84, '[图片推文]')}」`
      );
    }

    const trailingPlayerReplies = [];
    for (let i = replies.length - 1; i >= 0; i -= 1) {
      const r = replies[i];
      if (!r) continue;
      if (isPlayerHandle(r.authorHandle)) {
        trailingPlayerReplies.unshift(r);
      } else {
        break;
      }
    }
    for (const r of trailingPlayerReplies) {
      items.push(
        `- [待回应新回复 | postId=${post.id} | 原推=${post.authorHandle}] 玩家回复：「${cleanText(splitXTranslation(r.text).original, 72, '')}」`
      );
    }

    if (items.length >= 6) break;
  }
  return items.slice(0, 6);
}

/**
 * Builds standalone background-generation messages (`[{ role: 'system' }, { role: 'user' }]`).
 */
export function buildStandaloneXPrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  xState = null,
  action = { kind: 'timeline' },
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const state = normalizeXState(xState, userName);
  const host = cleanText(charName, 48, '角色') || '角色';
  const player = cleanText(userName, 48, '玩家') || '玩家';
  const personaSnippet = cleanText(userPersona, 320, '');
  const summaryLines = buildXMemorySummary(state);

  const act = isPlainObject(action)
    ? action
    : { kind: typeof action === 'string' && action.trim() ? action.trim() : 'timeline' };
  const kind = cleanText(act.kind || act.type, 32, 'timeline').toLowerCase();
  const pendingItems = kind !== 'publish' && kind !== 'reply'
    ? collectPendingXActivities(state)
    : [];

  const recentStory = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = cleanText(msg?.name || (msg?.is_user ? player : host), 24, '对话');
      const body = stripXBlockForDisplay(String(msg?.mes || '')).slice(0, 220);
      return body ? `${speaker}：${body}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const systemLines = [
    '你是「赛博小手机 · X (Twitter)」后台双语社交舆论与大小号暗流生成引擎。',
    '只输出一个合法的 <x-app>...</x-app> 数据块，不要输出额外解释、开场白或 Markdown 代码块围栏。',
    '充分运用 X 平台特色：公开蓝标/金标账号 vs 🔒 锁推私密小号反差、多条串联的 Thread 串推、Quote Post 引用转发、⚡ 秒删截屏快照，以及专门拆穿嘴硬/公关通稿的 Community Notes（读者添加了背景信息）。',
    '外语或海外推文请在原文末尾紧跟 ⟡自然地道的中文译文⟡（社区注释 note 同样支持 Original⟡中文译文⟡）。',
  ];

  if (includeBuiltinFormat) {
    systemLines.push(
      '严格遵守 <x-app> 单行协议格式（严禁加 - 列表圆点前缀，不用的可选键直接省略，bio=/summary=/text= 放在各行最末尾，内部换行写为 \\n）：',
      '<x-app>',
      !state.accounts.main.initializedFromPersona && personaSnippet
        ? `[profile | viewer_main=true | name=${player} | handle=${state.accounts.main.handle || '@player'} | verified=blue | location=Shanghai | bio=贴合玩家人设的 X 简介]`
        : '',
      '[trend | rank=1 | category=Trending | topic=#话题 | posts=95.4K posts | summary=简短热议背景]',
      '[profile | handle=@user_id | name=显示名 | verified=blue | protected=false | location=位置 | bio=简介]',
      '[post | id=x_new_1 | name=显示名 | handle=@user_id | verified=blue | time=3m | alt=可选配图画面描述 | replies=48 | reposts=210 | likes=3400 | views=82K | text=Tweet body⟡中文译文⟡]',
      '[reply | id=xr_new_1 | post=x_new_1 | parent=- | name=评论者 | handle=@fan_1 | verified=none | time=1m | likes=29 | text=Reply body⟡中文译文⟡]',
      '[notif | kind=mention | name=显示名 | handle=@user_id | verified=blue | post=x_new_1 | time=now | text=互动通知文案]',
      '</x-app>'
    );
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push('\n【挂载的 X (Twitter) 世界书规则】\n' + String(worldbookText).trim());
  }

  const lastBatchXBlacklist =
    (kind === 'timeline' || kind === 'trend') && state.posts.length > 0
      ? [
          '【上一轮刚刷出过的内容 · 防撞车黑名单（严禁重复相同事件切入点、相同世趋词或换皮复读，本轮必须推进新时间切片或换新角度！）】',
          ...state.posts.slice(0, 7).map((p) => {
            const orig = cleanText(splitXTranslation(p.text).original, 80, '');
            const altHint = p.media?.[0]?.alt ? ` [图:${cleanText(p.media[0].alt, 32, '')}]` : '';
            return `- ${p.authorHandle}${p.protected ? '🔒' : ''}：「${orig}」${altHint}`;
          }),
          state.trends.length > 0
            ? `- 上轮世趋词（请换新或推进演化，勿原样照抄）：${state.trends.slice(0, 6).map((t) => t.topic).join('、')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

  const taskLines = [];
  if (kind === 'trend') {
    const topic = cleanText(act.topic, 120, '');
    taskLines.push(
      topic
        ? `【本次触发：玩家定向刷新/搜索了 X 话题「${topic}」】`
        : '【本次触发：玩家刷新了 X Explore 全球趋势榜】',
      topic
        ? `请围绕话题/关键词「${topic}」与角色「${host}」输出 5–7 条讨论度极高的 [post|...]（推文正文或话题须自然包含「${topic}」，混排海外圈层热议、现场生图、引用锐评或 Community Notes 辟谣打脸），为热门推文附上 2–4 条高赞 [reply|...]，并更新 [trend|...]。`
        : '请结合最新剧情输出 6–8 条鲜活的 [trend|...] 世趋词条，以及 4–6 条领跑焦点话题的 [post|...]（附热门 [reply|...]）。'
    );
  } else if (kind === 'profile') {
    const targetHandle = cleanText(act.handle, 64, '') || host;
    taskLines.push(
      `【本次触发：玩家正在查看账号「${targetHandle}」的 X 主页并下拉刷新】`,
      `请补全该账号的 [profile|...] 档案信息，并生成该账号最新发布的 3–5 条 [post|...]（若为 🔒 锁推小号可写深夜碎碎念、串推或秒删截屏，并附 2–3 条熟人互动 [reply|...]）。`
    );
  } else if (kind === 'post') {
    const targetPost = state.posts.find((p) => p.id === act.postId) || null;
    const mediaDesc = Array.isArray(targetPost?.media) && targetPost.media.length > 0
      ? targetPost.media.map((m) => m.alt || m.kind || '配图').join('；')
      : '';
    const existingReplies = Array.isArray(targetPost?.replies) && targetPost.replies.length > 0
      ? targetPost.replies
          .slice(-12)
          .map((r) => `- [${r.id}]${r.parent ? ` (回复 ${r.parent})` : ''} ${r.authorName} (${r.authorHandle})：「${cleanText(r.text, 180, '')}」`)
          .join('\n')
      : '';
    taskLines.push(
      `【本次触发：玩家点开了推文 ${targetPost ? `[${targetPost.id}] (${targetPost.authorName} ${targetPost.authorHandle})` : cleanText(act.postId, 60, '')} 查看/刷新评论区】`,
      targetPost ? `原推完整内容：${cleanText(targetPost.text, 1800, '')}` : '',
      mediaDesc ? `原推媒体画面：${mediaDesc}` : '',
      targetPost?.quoteOf ? `原推引用的推文（${targetPost.quoteOf.authorHandle}）：${cleanText(targetPost.quoteOf.text, 300, '')}` : '',
      existingReplies ? `已有评论楼层（增量追加，切勿重复抄写）：\n${existingReplies}` : '',
      '请以增量方式为该推文新增 4–7 条立场各异、有真实 X 评论区活人感的 [reply|...]（可含热评玩梗、粉丝控评、路人吃瓜及正主/小号亲自下场回复，楼中楼用 parent=上级回复id）。'
    );
  } else if (kind === 'publish') {
    const modeLabel = act.accountMode === 'priv' ? `🔒 锁推小号 (${state.accounts.priv.handle})` : `公开大号 (${state.accounts.main.handle})`;
    const joinedTexts = (Array.isArray(act.texts) ? act.texts : [act.text]).filter(Boolean).join('\n---\n');
    const quoteTarget = act.quotePostId ? state.posts.find((p) => p.id === act.quotePostId) : null;
    taskLines.push(
      `【本次触发：玩家使用 ${modeLabel} 发布了新${Array.isArray(act.texts) && act.texts.length > 1 ? '串推 (Thread)' : '推文'}】`,
      joinedTexts ? `玩家推文内容：\n${joinedTexts}` : '',
      quoteTarget
        ? `玩家引用了推文 [${quoteTarget.id}]（${quoteTarget.authorName} ${quoteTarget.authorHandle}）：「${cleanText(quoteTarget.text, 400, '')}」`
        : (act.quotePostId ? `玩家引用了推文 ID：${act.quotePostId}` : ''),
      `请针对玩家刚刚发布的推文（最新 post id: ${state.posts[0]?.id || 'latest'}），生成 4–6 条第一时间涌入的 [reply|...]（含「${host}」大号或锁推小号的敏锐反应）、1–2 条相关跟进 [post|...]（如引用转发或暗戳戳隔空回应）以及对应的 [notif|...] 通知！`
    );
  } else if (kind === 'reply') {
    const targetPost = state.posts.find((p) => p.id === act.postId) || null;
    const resolvedPostId = targetPost?.id || act.postId || 'latest';
    const replyMode = act.accountMode === 'priv'
      ? `🔒 锁推小号（${state.accounts.priv.name} ${state.accounts.priv.handle}）`
      : `公开大号（${state.accounts.main.name} ${state.accounts.main.handle}）`;
    const allReplies = Array.isArray(targetPost?.replies) ? targetPost.replies : [];
    const parentReplyId = act.parentReplyId && String(act.parentReplyId).trim() !== '-'
      ? String(act.parentReplyId).trim()
      : '';
    const parentReply = parentReplyId ? allReplies.find((r) => r && r.id === parentReplyId) || null : null;
    const playerReplyObj = act.replyId
      ? allReplies.find((r) => r && r.id === act.replyId)
      : (allReplies.length > 0 ? allReplies[allReplies.length - 1] : null);
    const resolvedPlayerReplyId = act.replyId || playerReplyObj?.id || '';
    const mediaDesc = Array.isArray(targetPost?.media) && targetPost.media.length > 0
      ? targetPost.media.map((m) => m.alt || m.kind || '配图').join('；')
      : '';
    const existingThread = allReplies
      .slice(-12)
      .map((r) => `- [${r.id}]${r.parent ? ` (parent=${r.parent})` : ''} ${r.authorName} (${r.authorHandle})：「${cleanText(r.text, 200, '')}」`)
      .join('\n');

    taskLines.push(
      `【本次触发：玩家使用 ${replyMode} 在推文 [${resolvedPostId}] 下发表了回复】`,
      targetPost
        ? `原推完整内容（作者：${targetPost.authorName} ${targetPost.authorHandle}${targetPost.protected ? ' 🔒' : ''}）：\n${cleanText(targetPost.text, 1800, '')}`
        : '',
      mediaDesc ? `原推媒体画面：${mediaDesc}` : '',
      targetPost?.quoteOf
        ? `原推引用内容（${targetPost.quoteOf.authorHandle}）：${cleanText(targetPost.quoteOf.text, 320, '')}`
        : '',
      parentReply
        ? `【被玩家直接回复的目标评论】ID=${parentReply.id}｜作者=${parentReply.authorName} (${parentReply.authorHandle})：\n「${cleanText(parentReply.text, 600, '')}」`
        : '【玩家回复目标】：直接回复原推作者',
      resolvedPlayerReplyId
        ? `【玩家刚发出的回复（已入库，ID=${resolvedPlayerReplyId}）】parent=${parentReplyId || '-'}：\n「${cleanText(act.text || playerReplyObj?.text || '', 800, '')}」`
        : `【玩家刚发出的回复】：「${cleanText(act.text, 800, '')}」`,
      existingThread ? `【该推文当前评论区上下文（已入库，请勿重复抄写）】\n${existingThread}` : '',
      `请围绕玩家的这条回复与被回复原话，在 post=${resolvedPostId} 下增量生成 3–5 条后续互动 [reply|...]（将直接回复玩家的评论设置 parent=${resolvedPlayerReplyId || '-'}，让${parentReply ? `被回复者 ${parentReply.authorHandle}、` : ''}原推作者或「${host}」作出贴合人设的楼中楼回应）以及 1 条 [notif|...] 通知。`
    );
  } else {
    const feedSubtab = cleanText(act.feedSubtab, 24, 'for_you').toLowerCase();
    const followedProfiles = state.profiles.filter((p) => p.following);
    if (feedSubtab === 'locked') {
      const lockPeers = state.profiles
        .filter((p) => p.protected || (p.following && p.followsViewer))
        .slice(0, 32)
        .map((p) => `${p.name}(${p.handle}${p.protected ? '🔒' : ''})`)
        .join('、');
      taskLines.push(
        '【本次触发：玩家专门切到「🔒 锁推圈」定向刷新私密锁推流（100% 私密锁推专场！）】',
        lockPeers ? `当前锁推圈互关/熟人池：${lockPeers}` : `核心角色：「${host}」及亲近互关熟人圈`,
        `请专门生成 5–6 条高浓度的私密锁推 [post | ... | protected=true | ...]（所有推文必须带 protected=true！严禁刷公域陌生营销号！新登场的锁推小号请同步输出 [profile | ... | protected=true | followers=个位数至二十余粉 | following=true | follows_viewer=true | bio=...]；重点围绕「${host}」锁推小号深夜真心话、2–3 条连发串推 Thread、互关挚友私下吐槽及 0–1 条 deleted=true 秒删抓包），搭配 4–6 条互关熟人私密 [reply|...] 与 1–2 条 [notif|...]。`
      );
    } else if (feedSubtab === 'following') {
      const followedList = followedProfiles
        .slice(0, 45)
        .map((p) => `${p.name}(${p.handle}${p.protected ? '🔒' : ''}·${p.followsViewer ? '互关' : '单关'})`)
        .join('、');
      taskLines.push(
        '【本次触发：玩家专门切到「Following（正在关注）」定向刷新关注流】',
        followedList
          ? `玩家当前已关注账号：${followedList}`
          : `玩家关注的核心圈层：「${host}」及身边熟人、关联组织官号与常看同行（请同步输出 [profile | ... | followers=... | following=true | follows_viewer=true或false] 建立完整关注与回关关系）`,
        `请专门生成 5–7 条全部来自玩家已关注账号（包含「${host}」大小号、已关注熟人及关联企业/机构官方号；新登场关注对象必须同步输出带真实体量 followers=...、following=true 及准确裁决 follows_viewer=true/false 的 [profile|...]——公开主号下亲友熟人、直属下级及自家/下辖机构官号必回关 follows_viewer=true，无私交的外部名人/跨国大机构或玩家用锁推小号单向视奸时才设 follows_viewer=false）的新推文 [post|...]，严禁混入未关注的无关路人废帖，并为热门推文附上 3–5 条 [reply|...] 与 1–2 条 [notif|...]。`
      );
    } else {
      taskLines.push(
        '【本次触发：玩家下拉刷新了 X 首页时间线（For you）】',
        `请结合近期剧情与人物关系，生成 6–8 条新推文 [post|...]（混排「${host}」的公开动态、🔒 锁推小号 2 条连发串推或 ⚡ 秒删截屏、带 quote_id 引用锐评或幽默 Community Notes 拆穿通稿的热议推文、以及契合圈层的行业/同城动态），为其中重点推文直接附上 4–6 条鲜活初始热评 [reply|...]，并同步输出 6–8 条更新的 [trend|...] 世趋与 1–2 条 [notif|...]。`
      );
    }
  }

  if (pendingItems.length > 0) {
    taskLines.push(
      '【玩家刚发出的待回应动态/评论（请一并生成自然互动与回复）】',
      ...pendingItems,
      '请务必针对上述对应 postId 输出自然的 [reply | post=...] 与 [notif | ...] 互动回应，同时正常刷出新推文 [post | ...] 与世趋 [trend | ...]！'
    );
  }

  if (!state.accounts.main.initializedFromPersona) {
    taskLines.push(
      `【必填初始化】：玩家「${player}」本人的 X 公开主号与 🔒 锁推小号尚未根据人设初始化！请结合玩家人设与真实社会圈层能见度（素人/职场人用 verified=none 与真实粉丝量，名流/公众人物按圈层匹配认证与粉丝量），在本次 <x-app> 开头务必先输出以下两行玩家本人账号档案：`,
      `[profile | viewer_main=true | name=${player} | handle=@英文或拼音ID | verified=none/blue/gold | followers=合理粉丝数字 | following=关注数字 | location=所在城市 | bio=贴合玩家人设的公开 X 简介]`,
      '[profile | viewer_priv=true | name=锁推私密小号昵称 | handle=@私密小号ID | protected=true | followers=熟人粉丝数字 | following=关注数字 | location=私密定位 | bio=🔒 贴合玩家私下反差感的锁推签名]'
    );
  }

  const incompleteXProfiles = state.profiles.filter((p) => {
    if (!p || p.viewerMain || p.viewerPriv || !p.name) return false;
    const isPlaceholderH = /^@(?:x_[a-z0-9]{4,10}|(?:x_)?user_[a-z0-9]+)$/i.test(p.handle) || /[\u4e00-\u9fff]/.test(p.handle);
    return (p.following && !p.bio) || isPlaceholderH;
  });
  if (incompleteXProfiles.length > 0) {
    taskLines.push(
      '【待自动补全的手动关注账号（玩家仅输入了名字关注以下人物，本轮必须在 <x-app> 中顺带输出对应的 [profile | name=原名 | handle=@贴合人设的英文或拼音ID | verified=blue/gold/none | followers=贴合社会体量的真实粉丝数 | following=true | follows_viewer=按双方真实关系与上下级礼节填true或false | location=常驻地 | bio=鲜活简介] 将空白档案一次补齐！）】：',
      ...incompleteXProfiles.slice(0, 30).map((p) => `- ${p.name}（当前占位 ID：${p.handle}，following=${Boolean(p.following)}）`)
    );
  }

  taskLines.push(
    '【双语输出铁律】：每一条 [post|...] 与 [reply|...] 的 text=（以及内联 quote_text= 和 note=）都必须采用「地道英文原文⟡地道中文译文⟡」双语结构（多段换行先用 \\n 写完英文再紧跟一对 ⟡完整多段中文译文⟡），严禁只输出纯中文漏掉 ⟡...⟡！'
  );

  const seenXHandles = new Set(
    [state.accounts.main.handle, state.accounts.priv.handle].map((h) => handleKey(h)).filter(Boolean)
  );
  const fmtXChip = (p) => {
    const vTag = p.verified === 'gold' ? '金标' : p.verified === 'blue' ? '蓝标' : '';
    const lTag = p.protected ? '🔒锁推' : '';
    const badge = [vTag, lTag].filter(Boolean).join('·');
    return `${p.name}(${p.handle})${badge ? `[${badge}]` : ''}`;
  };
  const regMutual = [];
  const regFollowing = [];
  const regFollowers = [];
  const regOthers = [];
  for (const p of state.profiles) {
    if (!p || (!p.name && !p.handle)) continue;
    const hk = handleKey(p.handle);
    if (hk && seenXHandles.has(hk)) continue;
    if (hk) seenXHandles.add(hk);
    const chip = fmtXChip(p);
    if (p.following && p.followsViewer) regMutual.push(chip);
    else if (p.following) regFollowing.push(chip);
    else if (p.followsViewer) regFollowers.push(chip);
    else regOthers.push(chip);
  }
  for (const pst of state.posts) {
    if (!pst || pst.isPlayerPost || !pst.authorHandle) continue;
    const hk = handleKey(pst.authorHandle);
    if (!hk || seenXHandles.has(hk)) continue;
    seenXHandles.add(hk);
    regOthers.push(fmtXChip({ name: pst.authorName, handle: pst.authorHandle, verified: pst.verified, protected: pst.protected }));
  }
  const xRegistryLines = [];
  if (regMutual.length > 0) xRegistryLines.push(`- ⇄ 双向互关（${regMutual.length}）：${regMutual.slice(0, 45).join('、')}`);
  if (regFollowing.length > 0) xRegistryLines.push(`- → 玩家单向关注（${regFollowing.length}）：${regFollowing.slice(0, 40).join('、')}`);
  if (regFollowers.length > 0) xRegistryLines.push(`- ← 单向关注玩家（${regFollowers.length}）：${regFollowers.slice(0, 30).join('、')}`);
  if (regOthers.length > 0) xRegistryLines.push(`- 🌐 本局已建档其他公开/锁推账号（${regOthers.length}）：${regOthers.slice(0, 35).join('、')}`);
  const xAccountRegistryBlock = [
    '【本局已建档 X 账号唯一名录 & 命名铁律（严禁同主体另编新 @handle 分身！）】',
    ...(xRegistryLines.length > 0 ? xRegistryLines : ['- 当前暂未收录其他建档账号。']),
    '⚠️ 唯一账号复用与机构金标原生命名铁律：',
    '① 凡上方名录中已存在的人物公开号、🔒锁推小号或企业/机构金标号，后续发推、串推、引用或回复必须【100% 原样复用既有 name 与 @handle】，严禁给同一公开主体重起新网名或另编第二个 @handle！',
    '② 机构金标显示大名自然简洁：企业、集团、媒体、院校或工作室金标号（verified=gold）的显示大名（name=）贴合现实习惯直接用简洁的品牌/机构名称（如 Apex Robotics、Reuters、远山资本，避免在大名后生硬拼接“官方账号 / 官方推特 / Official X Account”）；handle=@... 按各主体风格自然拟定即可，不做额外后缀要求。',
  ].join('\n');

  const userContent = [
    `核心角色：${host}；玩家：${player}`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前 X (Twitter) 状态摘要：\n${summaryLines}`,
    xAccountRegistryBlock,
    lastBatchXBlacklist,
    recentStory ? `近期线下剧情上下文：\n${recentStory}` : '',
    taskLines.filter(Boolean).join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: systemLines.filter(Boolean).join('\n') },
    { role: 'user', content: userContent },
  ];
}

/**
 * Builds natural story-turn action prose when `deliveryMode === 'story_turn'`.
 */
export function buildXStoryActionText({
  accountLabel = '',
  texts = [],
  quotePost = null,
  replyTarget = null,
  parentReply = null,
  action = 'timeline',
} = {}) {
  const cleanLabel = cleanText(accountLabel, 80, 'X 账号') || 'X 账号';
  const list = (Array.isArray(texts) ? texts : typeof texts === 'string' ? [texts] : [])
    .map((t) => cleanText(t, 360, ''))
    .filter(Boolean);

  if (isPlainObject(replyTarget) && list.length > 0) {
    const postAuthor = cleanText(
      replyTarget.authorHandle || replyTarget.authorName,
      48,
      '对方'
    );
    if (isPlainObject(parentReply)) {
      const commentAuthor = cleanText(
        parentReply.authorHandle || parentReply.authorName,
        48,
        '网友'
      );
      const commentSnippet = cleanText(parentReply.text, 100, '');
      return `我切到${cleanLabel}，在 X 上 ${postAuthor} 的推文评论区回复了 ${commentAuthor}${commentSnippet ? `（「${commentSnippet}」）` : ''}：「${list[0]}」`;
    }
    return `我切到${cleanLabel}，在 X 上回复了 ${postAuthor} 的推文：「${list[0]}」`;
  }

  if (list.length > 1) {
    const joined = list.map((t, idx) => `(${idx + 1}/${list.length}) ${t}`).join(' ');
    if (isPlainObject(quotePost) && (quotePost.authorHandle || quotePost.authorName)) {
      return `我用${cleanLabel}在 X 上引用了 ${quotePost.authorHandle || quotePost.authorName} 的推文，并连发了一组 ${list.length} 条串推：「${joined}」`;
    }
    return `我用${cleanLabel}在 X 上连发了一组 ${list.length} 条串推 (Thread)：「${joined}」`;
  }

  if (list.length === 1) {
    if (isPlainObject(quotePost) && (quotePost.authorHandle || quotePost.authorName)) {
      return `我用${cleanLabel}在 X 上引用转发了 ${quotePost.authorHandle || quotePost.authorName} 的推文并写道：「${list[0]}」`;
    }
    return `我用${cleanLabel}在 X 上发了一条推文：「${list[0]}」`;
  }

  if (action === 'trend') {
    return '我点开 X 的全球趋势榜（Trending），刷看最新发酵的词条与海外热议。';
  }
  return '我打开手机里的 X，下拉刷新查看大号时间线与锁推圈的最新动静。';
}
