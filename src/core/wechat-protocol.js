import { parseHumanSocialCount } from './protocol.js';
export const WECHAT_TAG_OPEN = '<wechat-moments>';
export const WECHAT_TAG_CLOSE = '</wechat-moments>';

export const MAX_WECHAT_MOMENTS = 80;
export const MAX_WECHAT_IMAGES = 9;
export const MAX_WECHAT_COMMENTS = 60;

const WECHAT_AVATAR_PALETTE = [
  '#576b95',
  '#3b7a57',
  '#7b5e7b',
  '#8c6239',
  '#4a6b82',
  '#6b705c',
  '#9c524b',
];

const WECHAT_BLOCK_REGEX =
  /<(wechat-moments|wechat_moments|moments|pyq)\b[^>]*>([\s\S]*?)<\/\1[ \t]*>/gi;

const WECHAT_OPEN_TAG_REGEX = /<(wechat-moments|wechat_moments|moments|pyq)\b[^>]*>/i;

const INLINE_REASONING_REGEX =
  /(<(wechat-moments|wechat_moments|moments|pyq)\b[^>]*>[\s\S]*?<\/\2[ \t]*>)|<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\3[ \t]*>|$)/gi;

const DISPLAY_STRIP_REGEX =
  /(<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\2[ \t]*>|$))|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<(wechat-moments|wechat_moments|moments|pyq)\b[^>]*>[\s\S]*?<\/\3[ \t]*>(?:[ \t]*\r?\n[ \t]*```)?|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<(wechat-moments|wechat_moments|moments|pyq)\b[^>]*>[\s\S]*$/gi;

const EXCLUDED_CHARS = /[\x00-\x08\x0b-\x1f\x7f]/g;

const VALID_VISIBILITIES = new Set(['public', 'friends', 'private']);

const KIND_ALIASES = Object.freeze({
  朋友圈: 'meta',
  封面: 'meta',
  meta: 'meta',
  header: 'meta',
  cover: 'meta',
  动态: 'moment',
  发圈: 'moment',
  说说: 'moment',
  moment: 'moment',
  post: 'moment',
  评论: 'comment',
  回复: 'comment',
  comment: 'comment',
  reply: 'comment',
  点赞: 'like',
  赞: 'like',
  like: 'like',
});

const FIELD_ALIASES = Object.freeze({
  meta: {
    封面: 'coverTitle',
    标题: 'coverTitle',
    cover: 'coverTitle',
    covertitle: 'coverTitle',
    cover_title: 'coverTitle',
    title: 'coverTitle',
    签名: 'signature',
    个性签名: 'signature',
    简介: 'signature',
    signature: 'signature',
    bio: 'signature',
    sign: 'signature',
  },
  moment: {
    id: 'id',
    动态id: 'id',
    作者: 'authorName',
    昵称: 'authorName',
    名字: 'authorName',
    发布者: 'authorName',
    author: 'authorName',
    authorname: 'authorName',
    author_name: 'authorName',
    name: 'authorName',
    头像: 'avatarText',
    avatar: 'avatarText',
    avatartext: 'avatarText',
    avatar_text: 'avatarText',
    颜色: 'avatarColor',
    头像色: 'avatarColor',
    color: 'avatarColor',
    avatarcolor: 'avatarColor',
    avatar_color: 'avatarColor',
    时间: 'timeLabel',
    time: 'timeLabel',
    timelabel: 'timeLabel',
    time_label: 'timeLabel',
    地点: 'location',
    位置: 'location',
    定位: 'location',
    location: 'location',
    place: 'location',
    点赞: 'likes',
    赞: 'likes',
    点赞人: 'likes',
    likes: 'likes',
    图片: 'images',
    配图: 'images',
    九宫格: 'images',
    画面: 'images',
    images: 'images',
    image: 'images',
    photos: 'images',
    photo: 'images',
    可见: 'visibility',
    范围: 'visibility',
    可见范围: 'visibility',
    权限: 'visibility',
    visibility: 'visibility',
    audience: 'visibility',
    内容: 'text',
    正文: 'text',
    文案: 'text',
    text: 'text',
    content: 'text',
  },
  comment: {
    id: 'id',
    动态: 'momentId',
    动态id: 'momentId',
    目标动态: 'momentId',
    moment: 'momentId',
    momentid: 'momentId',
    moment_id: 'momentId',
    post: 'momentId',
    postid: 'momentId',
    post_id: 'momentId',
    作者: 'author',
    评论人: 'author',
    昵称: 'author',
    名字: 'author',
    author: 'author',
    name: 'author',
    user: 'author',
    回复: 'target',
    回复对象: 'target',
    对象: 'target',
    目标: 'target',
    target: 'target',
    reply: 'target',
    replyto: 'target',
    reply_to: 'target',
    to: 'target',
    内容: 'content',
    正文: 'content',
    评论: 'content',
    content: 'content',
    text: 'content',
  },
  like: {
    动态: 'momentId',
    动态id: 'momentId',
    moment: 'momentId',
    momentid: 'momentId',
    moment_id: 'momentId',
    post: 'momentId',
    用户: 'likes',
    点赞: 'likes',
    点赞人: 'likes',
    likes: 'likes',
    users: 'likes',
    author: 'likes',
    name: 'likes',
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

function cleanMultiline(value, maxLen = 3000, fallback = '') {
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

function firstChar(text) {
  const clean = cleanText(text, 48, '');
  if (!clean) return '';
  const ch = [...clean][0] || '';
  return /^[a-z]$/i.test(ch) ? ch.toUpperCase() : ch;
}

function pickAvatarColor(seed = '') {
  let sum = 0;
  for (const ch of String(seed || 'wx')) {
    sum += ch.charCodeAt(0);
  }
  return WECHAT_AVATAR_PALETTE[sum % WECHAT_AVATAR_PALETTE.length];
}

function safeColor(value) {
  const v = cleanText(value, 32, '');
  if (!v) return '';
  return /^#[0-9a-f]{3,8}$/i.test(v) || /^rgba?\([^()]{1,40}\)$/i.test(v) ? v : '';
}

function parseNumericCount(value, fallback = 0, min = 0, max = 999999999) {
  const n = parseHumanSocialCount(value, { allowLowerM: true });
  if (n === null || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * Validates an HTTPS-only URL without embedded credentials and <= 2048 chars.
 */
export function safeWeChatUrl(url) {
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
 * Splits optional bilingual `Original⟡中文译文⟡` text cleanly.
 */
export function splitWeChatTranslation(text) {
  const value = String(text ?? '');
  const start = value.indexOf('⟡');
  if (start < 0) {
    return { original: value, translation: '', hasTranslation: false };
  }
  const end = value.indexOf('⟡', start + 1);
  if (end < 0) {
    return { original: value, translation: '', hasTranslation: false };
  }
  const translation = value.slice(start + 1, end);
  if (!translation.trim()) {
    return {
      original: value.slice(0, start) + value.slice(end + 1),
      translation: '',
      hasTranslation: false,
    };
  }
  return {
    original: value.slice(0, start),
    translation,
    hasTranslation: true,
  };
}

function normalizeVisibility(value, fallback = 'public') {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (VALID_VISIBILITIES.has(v)) return v;
  if (v === '公开' || v === '全部' || v === '所有人') return 'public';
  if (v === '好友' || v === '朋友圈' || v === '仅好友' || v === '互关') return 'friends';
  if (v === '私密' || v === '仅自己' || v === '仅自己可见') return 'private';
  return fallback;
}

function parseLikesList(rawLikes) {
  const out = [];
  const seen = new Set();
  const pushName = (raw) => {
    const clean = cleanText(raw, 48, '');
    if (!clean || clean === '-' || clean === '无') return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };

  if (Array.isArray(rawLikes)) {
    for (const item of rawLikes) pushName(item);
    return out.slice(0, 80);
  }

  if (typeof rawLikes !== 'string' || !rawLikes.trim()) return out;
  const trimmed = rawLikes.trim();
  if (/[,，、;；]/.test(trimmed)) {
    for (const part of trimmed.split(/[,，、;；]+/)) {
      pushName(part);
    }
    return out.slice(0, 80);
  }

  // Space-separated Chinese names (like `版2最终版.html` `"沈望 许眠 周序"`) vs single English full name (`"Manager Zhou"`)
  const spaceParts = trimmed.split(/\s+/).filter(Boolean);
  if (spaceParts.length > 1 && spaceParts.every((p) => /[\u4e00-\u9fff]/.test(p))) {
    for (const part of spaceParts) pushName(part);
    return out.slice(0, 80);
  }

  pushName(trimmed);
  return out.slice(0, 80);
}

function normalizeImageItem(raw, idx, seedPrefix = 'wxi') {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '-' || trimmed === '无') return null;
    const safeUrl = safeWeChatUrl(trimmed);
    if (safeUrl) {
      return {
        id: `${seedPrefix}_${idx}_${stableHash(safeUrl)}`,
        caption: '朋友圈配图',
        url: safeUrl,
      };
    }
    const caption = cleanText(trimmed, 300, '');
    if (!caption) return null;
    return {
      id: `${seedPrefix}_${idx}_${stableHash(caption)}`,
      caption,
      url: '',
    };
  }

  if (!isPlainObject(raw)) return null;
  const rawUrl = cleanText(raw.url ?? raw.src, 2048, '');
  const url = safeWeChatUrl(rawUrl);
  const caption =
    cleanText(raw.caption ?? raw.alt ?? raw.text ?? raw.desc, 300, '') ||
    (!url && rawUrl ? cleanText(rawUrl, 300, '') : '') ||
    (url ? '朋友圈配图' : '');
  if (!caption && !url) return null;
  const id =
    cleanText(raw.id, 80, '') || `${seedPrefix}_${idx}_${stableHash(`${caption}|${url}`)}`;

  return {
    id,
    caption,
    url,
  };
}

function parseImagesList(rawImages, seedPrefix = 'wxi') {
  if (Array.isArray(rawImages)) {
    return rawImages
      .map((item, idx) => normalizeImageItem(item, idx, seedPrefix))
      .filter(Boolean)
      .slice(0, MAX_WECHAT_IMAGES);
  }
  if (typeof rawImages !== 'string' || !rawImages.trim()) return [];
  const trimmed = rawImages.trim();
  if (trimmed === '-' || trimmed === '无') return [];

  return trimmed
    .split(/[;；\n]+/)
    .map((seg, idx) => normalizeImageItem(seg, idx, seedPrefix))
    .filter(Boolean)
    .slice(0, MAX_WECHAT_IMAGES);
}

function normalizeCommentItem(raw, idx) {
  if (!isPlainObject(raw)) return null;
  const author = cleanText(raw.author ?? raw.name ?? raw.user, 48, '');
  const content = cleanMultiline(raw.content ?? raw.text, 1000, '');
  if (!author || !content) return null;
  const rawTarget = cleanText(raw.target ?? raw.replyTo ?? raw.reply_to, 48, '');
  const target = rawTarget === '-' || rawTarget === '无' ? '' : rawTarget;
  const id =
    cleanText(raw.id, 80, '') || `wxc_${idx}_${stableHash(`${author}|${target}|${content}`)}`;

  return {
    id,
    author,
    target,
    content,
  };
}

function normalizeMomentItem(raw, idx, userName = '') {
  if (!isPlainObject(raw)) return null;
  const authorName = cleanText(raw.authorName ?? raw.author ?? raw.name, 48, '') || '微信好友';
  const text = cleanMultiline(raw.text ?? raw.content, 3000, '');
  const images = parseImagesList(raw.images, `wxi_${idx}`);
  if (!text && images.length === 0) return null;

  const avatarText = firstChar(raw.avatarText) || firstChar(authorName) || '微';
  const avatarColor = safeColor(raw.avatarColor) || pickAvatarColor(authorName);
  const timeLabel = cleanText(raw.timeLabel ?? raw.time, 40, '刚刚') || '刚刚';
  const location = cleanText(raw.location, 80, '');
  const likes = parseLikesList(raw.likes);
  const comments = (Array.isArray(raw.comments) ? raw.comments : [])
    .map((c, ci) => normalizeCommentItem(c, ci))
    .filter(Boolean)
    .slice(0, MAX_WECHAT_COMMENTS);
  const visibility = normalizeVisibility(raw.visibility, 'public');
  const cleanUser = cleanText(userName, 48, '').toLowerCase();
  const isPlayerPost =
    typeof raw.isPlayerPost === 'boolean'
      ? raw.isPlayerPost
      : Boolean(
          authorName === '我' ||
            (cleanUser && authorName.toLowerCase() === cleanUser)
        );
  const id =
    cleanText(raw.id, 80, '') || `wx_${idx}_${stableHash(`${authorName}|${text}|${idx}`)}`;

  return {
    id,
    authorName,
    avatarText,
    avatarColor,
    text,
    images,
    timeLabel,
    location,
    likes,
    comments,
    visibility,
    isPlayerPost,
  };
}

/**
 * Creates a fresh `chatState.apps.wechat` state conforming to the frozen schema.
 */
export function createFreshWeChatState(initial = null) {
  const opts = isPlainObject(initial) ? initial : {};
  return {
    coverTitle: cleanText(opts.coverTitle, 80, ''),
    signature: cleanText(opts.signature, 140, ''),
    unreadCount: 0,
    lastError: null,
    moments: [],
  };
}

/**
 * Deep-normalizes raw stored or partial WeChat Moments state without mutating input.
 */
export function normalizeWeChatState(raw, userName = '') {
  const unwrapped =
    isPlainObject(raw) && isPlainObject(raw.state) && Array.isArray(raw.state.moments)
      ? raw.state
      : raw;
  if (!isPlainObject(unwrapped)) {
    return createFreshWeChatState();
  }

  const seenIds = new Set();
  const moments = [];
  if (Array.isArray(unwrapped.moments)) {
    unwrapped.moments.forEach((item, idx) => {
      const normalized = normalizeMomentItem(item, idx, userName);
      if (!normalized || seenIds.has(normalized.id)) return;
      seenIds.add(normalized.id);
      moments.push(normalized);
    });
  }

  let lastError = null;
  if (typeof unwrapped.lastError === 'string' && unwrapped.lastError.trim()) {
    lastError = cleanText(unwrapped.lastError, 240, null);
  } else if (isPlainObject(unwrapped.lastError)) {
    lastError = cleanText(
      unwrapped.lastError.message ?? unwrapped.lastError.text,
      240,
      null
    );
  }

  return {
    coverTitle: cleanText(unwrapped.coverTitle, 80, ''),
    signature: cleanText(unwrapped.signature, 140, ''),
    unreadCount: parseNumericCount(unwrapped.unreadCount, 0, 0, 9999),
    lastError,
    moments: moments.slice(0, MAX_WECHAT_MOMENTS),
  };
}

function stripReasoningOutsideWeChat(text) {
  if (typeof text !== 'string' || !text) return '';
  INLINE_REASONING_REGEX.lastIndex = 0;
  return text.replace(INLINE_REASONING_REGEX, (match, wxBlock) => {
    if (wxBlock) return wxBlock;
    return '';
  });
}

/**
 * Checks whether raw text contains `<wechat-moments>`, `<moments>`, or `<pyq>` outside `<think>`.
 */
export function hasWeChatBlockMarkup(text) {
  if (typeof text !== 'string' || !text) return false;
  const cleaned = stripReasoningOutsideWeChat(text);
  return WECHAT_OPEN_TAG_REGEX.test(cleaned);
}

/**
 * Pure visual DOM cleanup helper for SillyTavern story text.
 * Preserves `<think>` blocks and strips complete, fenced, and half-streamed WeChat blocks.
 */
export function stripWeChatBlockForDisplay(text) {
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

function startsWithKnownPipeField(kind, fragment) {
  const match = /^[ \t]*([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[=:：]/.exec(fragment);
  if (!match) return false;
  return Boolean(resolveFieldAlias(kind, match[1]));
}

function parsePipeRow(rawLine) {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  const unwrapped =
    trimmed.startsWith('[') && trimmed.endsWith(']') && trimmed.length > 2
      ? trimmed.slice(1, -1).trim()
      : trimmed;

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
      const fallbackKey = kind === 'comment' ? 'content' : 'text';
      const val = decodePipeValue(remaining).trim();
      if (val) {
        fields[fallbackKey] = fields[fallbackKey] ? `${fields[fallbackKey]} | ${val}` : val;
      }
      break;
    }

    remaining = remaining.slice(kvMatch[0].length);

    if (canonicalKey === 'text' || canonicalKey === 'content') {
      let cursor = 0;
      let endIdx = -1;
      while (cursor < remaining.length) {
        const pipeIdx = remaining.indexOf('|', cursor);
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

    const nextPipe = remaining.indexOf('|');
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

function parseWeChatBlockBody(rawBody) {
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
    const trimmed = rawLine.trim();
    if (!trimmed || /^```/.test(trimmed)) continue;

    // Multi-line bracket block: `[动态]` ... `[/动态]` or `[moment]` ... `[/moment]`
    const openMatch = /^\[([a-zA-Z_\u4e00-\u9fff]+)\]$/.exec(trimmed);
    const blockKind = openMatch ? resolveKindAlias(openMatch[1]) : '';
    if (openMatch && blockKind) {
      const rawTag = openMatch[1].toLowerCase();
      const canonicalClose = `[/${blockKind}]`;
      const rawClose = `[/${rawTag}]`;
      const fields = Object.create(null);

      const isCloseLine = (candidate) => {
        const lower = candidate.trim().toLowerCase();
        return lower === canonicalClose || lower === rawClose;
      };

      while (i < lines.length) {
        const nextRaw = lines[i++];
        const nextTrimmed = nextRaw.trim();
        if (isCloseLine(nextTrimmed)) break;
        if (!nextTrimmed) continue;

        const fieldMatch = /^([a-zA-Z_\u4e00-\u9fff]+)[ \t]*[:=：][ \t]*(.*)$/.exec(nextTrimmed);
        const canonicalKey = fieldMatch ? resolveFieldAlias(blockKind, fieldMatch[1]) : '';
        if (!fieldMatch || !canonicalKey) continue;

        if (canonicalKey === 'text' || canonicalKey === 'content') {
          const textLines = fieldMatch[2] ? [decodePipeValue(fieldMatch[2])] : [];
          while (i < lines.length && !isCloseLine(lines[i])) {
            const contentLine = lines[i];
            const contentTrim = contentLine.trim();
            const nextOpen = /^\[([a-zA-Z_\u4e00-\u9fff]+)\]$/.exec(contentTrim);
            if (nextOpen && resolveKindAlias(nextOpen[1])) break;
            i += 1;
            textLines.push(decodePipeValue(contentLine));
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

    const pipeItem = parsePipeRow(trimmed);
    if (pipeItem) {
      items.push(pipeItem);
    }
  }

  return { empty: false, items };
}

/**
 * Extracts `<wechat-moments>`, `<moments>`, or `<pyq>` blocks from raw LLM text.
 * Automatically ignores `<think|thinking|reasoning|analysis>...</think>` blocks.
 */
export function extractWeChatPayload(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { found: false, ok: false, empty: false, items: [], error: null };
  }

  const cleaned = stripReasoningOutsideWeChat(rawText);
  const blocks = [];
  WECHAT_BLOCK_REGEX.lastIndex = 0;
  let match;
  while ((match = WECHAT_BLOCK_REGEX.exec(cleaned)) !== null) {
    blocks.push(match[2]);
  }

  if (blocks.length === 0) {
    if (WECHAT_OPEN_TAG_REGEX.test(cleaned)) {
      return {
        found: true,
        ok: false,
        empty: false,
        items: [],
        error: '微信朋友圈协议块尚未闭合（incomplete <wechat-moments> block）。',
      };
    }
    return { found: false, ok: false, empty: false, items: [], error: null };
  }

  const items = [];
  let allEmpty = true;

  for (const rawBody of blocks) {
    const parsed = parseWeChatBlockBody(rawBody);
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
      error: '朋友圈协议块未解析到有效记录。',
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

/**
 * Pure cloned reducer applying an extracted WeChat Moments payload onto `wechatState`.
 */
export function applyWeChatPayload(
  wechatState,
  extracted,
  { charName = '', userName = '我' } = {}
) {
  const next = normalizeWeChatState(wechatState, userName);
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
      addedMoments: 0,
      addedComments: 0,
      addedLikes: 0,
    };
  }

  let applied = false;
  let addedMoments = 0;
  let addedComments = 0;
  let addedLikes = 0;

  const cleanUser = cleanText(userName, 48, '我');
  const existingMap = new Map(next.moments.map((m) => [m.id, m]));
  const batchMoments = [];
  const batchMap = new Map();
  const pendingComments = [];
  const pendingLikes = [];
  let latestMomentId = next.moments[0]?.id || '';

  for (const item of extracted.items) {
    if (!isPlainObject(item) || !isPlainObject(item.fields)) continue;
    const { kind, fields } = item;

    if (kind === 'meta') {
      if (Object.hasOwn(fields, 'coverTitle') && fields.coverTitle) {
        next.coverTitle = cleanText(fields.coverTitle, 80, next.coverTitle);
        applied = true;
      }
      if (Object.hasOwn(fields, 'signature') && fields.signature) {
        next.signature = cleanText(fields.signature, 140, next.signature);
        applied = true;
      }
      continue;
    }

    if (kind === 'moment') {
      const authorName =
        cleanText(fields.authorName, 48, '') ||
        cleanText(charName, 48, '') ||
        '微信好友';
      const text = cleanMultiline(fields.text, 3000, '');
      const images = parseImagesList(fields.images, 'wxi');
      if (!text && images.length === 0) continue;

      const explicitId = cleanText(fields.id, 80, '');
      const momentId = explicitId || makeRuntimeId('wx', `${authorName}|${text}`);
      const existing = batchMap.get(momentId) || existingMap.get(momentId);

      const incomingLikes = parseLikesList(fields.likes);
      const mergedLikes = existing
        ? parseLikesList([...existing.likes, ...incomingLikes])
        : incomingLikes;

      const isPlayerPost = Boolean(
        existing?.isPlayerPost ||
          authorName === '我' ||
          (cleanUser && authorName.toLowerCase() === cleanUser.toLowerCase())
      );

      const momentObj = {
        id: momentId,
        authorName,
        avatarText:
          firstChar(fields.avatarText) ||
          existing?.avatarText ||
          firstChar(authorName) ||
          '微',
        avatarColor:
          safeColor(fields.avatarColor) ||
          existing?.avatarColor ||
          pickAvatarColor(authorName),
        text: text || existing?.text || '',
        images: images.length > 0 ? images : existing?.images || [],
        timeLabel: cleanText(fields.timeLabel, 40, existing?.timeLabel || '刚刚') || '刚刚',
        location: Object.hasOwn(fields, 'location')
          ? cleanText(fields.location, 80, '')
          : existing?.location || '',
        likes: mergedLikes,
        comments: existing ? [...existing.comments] : [],
        visibility: fields.visibility
          ? normalizeVisibility(fields.visibility, 'public')
          : existing?.visibility || 'public',
        isPlayerPost,
      };

      if (!batchMap.has(momentId)) {
        batchMoments.push(momentObj);
      } else {
        const idx = batchMoments.findIndex((m) => m.id === momentId);
        if (idx >= 0) batchMoments[idx] = momentObj;
      }
      batchMap.set(momentId, momentObj);
      latestMomentId = momentId;

      if (!existingMap.has(momentId)) {
        addedMoments += 1;
      }
      applied = true;
      continue;
    }

    if (kind === 'comment') {
      pendingComments.push({ fields, fallbackId: latestMomentId });
      continue;
    }

    if (kind === 'like') {
      pendingLikes.push({ fields, fallbackId: latestMomentId });
    }
  }

  if (batchMoments.length > 0) {
    const batchIds = new Set(batchMoments.map((m) => m.id));
    const remaining = next.moments.filter((m) => !batchIds.has(m.id));
    next.moments = [...batchMoments, ...remaining].slice(0, MAX_WECHAT_MOMENTS);
  }

  const allMomentsMap = new Map(next.moments.map((m) => [m.id, m]));

  for (const { fields, fallbackId } of pendingLikes) {
    const rawTarget = cleanText(fields.momentId, 80, '');
    const targetId =
      !rawTarget || rawTarget.toLowerCase() === 'latest'
        ? fallbackId || next.moments[0]?.id || ''
        : rawTarget;
    const targetMoment = allMomentsMap.get(targetId);
    if (!targetMoment) continue;

    const incoming = parseLikesList(fields.likes);
    const beforeLen = targetMoment.likes.length;
    targetMoment.likes = parseLikesList([...targetMoment.likes, ...incoming]);
    const diff = targetMoment.likes.length - beforeLen;
    if (diff > 0) {
      addedLikes += diff;
      applied = true;
    }
  }

  for (const { fields, fallbackId } of pendingComments) {
    const author = cleanText(fields.author, 48, '');
    const content = cleanMultiline(fields.content, 1000, '');
    if (!author || !content) continue;

    const rawTarget = cleanText(fields.momentId, 80, '');
    const targetId =
      !rawTarget || rawTarget.toLowerCase() === 'latest'
        ? fallbackId || next.moments[0]?.id || ''
        : rawTarget;
    const targetMoment = allMomentsMap.get(targetId);
    if (!targetMoment) continue;

    const replyTargetRaw = cleanText(fields.target, 48, '');
    const target =
      replyTargetRaw === '-' || replyTargetRaw === '无' ? '' : replyTargetRaw;
    const exactDuplicate = targetMoment.comments.some(
      (c) => c.author === author && c.target === target && c.content === content
    );
    if (exactDuplicate) continue;

    let commentId =
      cleanText(fields.id, 80, '') ||
      makeRuntimeId('wxc', `${targetMoment.id}|${author}|${target}|${content}`);
    if (targetMoment.comments.some((c) => c.id === commentId)) {
      commentId = makeRuntimeId(
        'wxc',
        `${targetMoment.id}|${author}|${target}|${content}|${targetMoment.comments.length}`
      );
    }

    targetMoment.comments.push({
      id: commentId,
      author,
      target,
      content,
    });
    if (targetMoment.comments.length > MAX_WECHAT_COMMENTS) {
      targetMoment.comments = targetMoment.comments.slice(-MAX_WECHAT_COMMENTS);
    }
    addedComments += 1;
    applied = true;
  }

  if (applied) {
    next.lastError = null;
  }

  return {
    state: next,
    applied,
    addedMoments,
    addedComments,
    addedLikes,
  };
}

/* -------------------------------------------------------------------------- *
 * Local Pure Mutators
 * -------------------------------------------------------------------------- */

/**
 * Prepends a new player-published moment (`isPlayerPost: true`) to `moments`.
 */
export function addPlayerWeChatMoment(
  wechatState,
  {
    userName = '我',
    authorName = '',
    avatarText = '',
    avatarColor = '',
    text = '',
    images = [],
    location = '',
    visibility = 'public',
    timeLabel = '刚刚',
  } = {}
) {
  const cleanUser = cleanText(authorName || userName, 48, '我') || '我';
  const next = normalizeWeChatState(wechatState, cleanUser);
  const cleanBody = cleanMultiline(text, 3000, '');
  const parsedImages = parseImagesList(images, 'wxp');

  if (!cleanBody && parsedImages.length === 0) {
    return { state: next, moment: null };
  }

  const moment = {
    id: makeRuntimeId('wx', `${cleanUser}|${cleanBody}`),
    authorName: cleanUser,
    avatarText: firstChar(avatarText) || firstChar(cleanUser) || '我',
    avatarColor: safeColor(avatarColor) || pickAvatarColor(cleanUser),
    text: cleanBody,
    images: parsedImages,
    timeLabel: cleanText(timeLabel, 40, '刚刚') || '刚刚',
    location: cleanText(location, 80, ''),
    likes: [],
    comments: [],
    visibility: normalizeVisibility(visibility, 'public'),
    isPlayerPost: true,
  };

  next.moments = [moment, ...next.moments].slice(0, MAX_WECHAT_MOMENTS);
  return { state: next, moment };
}

/**
 * Toggles a user's like (`♡`) on the specified moment.
 * Accepts either `(wechatState, { momentId, userName })` or `(wechatState, momentId, userName)`.
 */
export function toggleWeChatMomentLike(wechatState, optsOrId = {}, maybeUserName = '我') {
  const opts =
    typeof optsOrId === 'string'
      ? { momentId: optsOrId, userName: maybeUserName }
      : isPlainObject(optsOrId)
        ? optsOrId
        : {};
  const liker = cleanText(opts.userName || opts.actorName || opts.author, 48, '我') || '我';
  const targetId = cleanText(opts.momentId || opts.id, 80, '');
  const next = normalizeWeChatState(wechatState, liker);

  const moment = next.moments.find((m) => m.id === targetId) || null;
  if (!moment) {
    return { state: next, liked: false, moment: null };
  }

  const existingIdx = moment.likes.findIndex(
    (name) => name.toLowerCase() === liker.toLowerCase()
  );
  let liked = false;
  if (existingIdx >= 0) {
    moment.likes.splice(existingIdx, 1);
    liked = false;
  } else {
    moment.likes.push(liker);
    liked = true;
  }

  return { state: next, liked, moment };
}

/**
 * Appends a comment or reply (`评论人` / `评论人回复对象: 内容`) to a moment.
 */
export function addWeChatMomentComment(wechatState, opts = {}) {
  const src = isPlainObject(opts) ? opts : {};
  const author = cleanText(src.author || src.userName || src.name, 48, '我') || '我';
  const targetId = cleanText(src.momentId || src.id, 80, '');
  const target = cleanText(src.target ?? src.replyTo, 48, '');
  const content = cleanMultiline(src.content ?? src.text, 1000, '');
  const next = normalizeWeChatState(wechatState, author);

  const moment = next.moments.find((m) => m.id === targetId) || null;
  if (!moment || !content) {
    return { state: next, comment: null, moment: null };
  }

  const comment = {
    id: makeRuntimeId('wxc', `${moment.id}|${author}|${target}|${content}`),
    author,
    target: target === '-' ? '' : target,
    content,
  };
  moment.comments.push(comment);
  if (moment.comments.length > MAX_WECHAT_COMMENTS) {
    moment.comments = moment.comments.slice(-MAX_WECHAT_COMMENTS);
  }

  return { state: next, comment, moment };
}

/**
 * Deletes a moment by ID.
 * Accepts either `(wechatState, momentId)` or `(wechatState, { momentId })`.
 */
export function deleteWeChatMomentComment(wechatState, { momentId = '', commentId = '' } = {}) {
  const cleanMomentId = cleanText(momentId, 80, '');
  const cleanCommentId = cleanText(commentId, 80, '');
  const next = normalizeWeChatState(wechatState);
  if (!cleanMomentId || !cleanCommentId) {
    return { state: next, deleted: false, deletedId: '' };
  }
  const moment = next.moments.find((m) => m.id === cleanMomentId);
  if (!moment || !Array.isArray(moment.comments)) {
    return { state: next, deleted: false, deletedId: '' };
  }
  const before = moment.comments.length;
  moment.comments = moment.comments.filter((c) => c.id !== cleanCommentId);
  const deleted = moment.comments.length < before;
  return {
    state: next,
    deleted,
    deletedId: deleted ? cleanCommentId : '',
  };
}

export function deleteWeChatMoment(wechatState, optsOrId = '') {
  const targetId =
    typeof optsOrId === 'string'
      ? cleanText(optsOrId, 80, '')
      : isPlainObject(optsOrId)
        ? cleanText(optsOrId.momentId || optsOrId.id, 80, '')
        : '';
  const next = normalizeWeChatState(wechatState);
  if (!targetId) {
    return { state: next, deleted: false, deletedId: '' };
  }

  const before = next.moments.length;
  next.moments = next.moments.filter((m) => m.id !== targetId);
  return {
    state: next,
    deleted: next.moments.length < before,
    deletedId: targetId,
  };
}

/**
 * Updates an existing moment's text, images, timeLabel, location, visibility, likes, or comments.
 * Accepts either `(wechatState, { momentId, patch })` or `(wechatState, momentId, patch)`.
 */
export function updateWeChatMomentItem(wechatState, optsOrId = {}, maybePatch = null) {
  const next = normalizeWeChatState(wechatState);
  let targetId = '';
  let patch = {};

  if (typeof optsOrId === 'string') {
    targetId = cleanText(optsOrId, 80, '');
    patch = isPlainObject(maybePatch) ? maybePatch : {};
  } else if (isPlainObject(optsOrId)) {
    targetId = cleanText(optsOrId.momentId || optsOrId.id, 80, '');
    patch = isPlainObject(optsOrId.patch) ? optsOrId.patch : optsOrId;
  }

  if (typeof patch.coverTitle === 'string') {
    next.coverTitle = cleanText(patch.coverTitle, 80, '');
  }
  if (typeof patch.signature === 'string') {
    next.signature = cleanText(patch.signature, 140, '');
  }

  const idx = next.moments.findIndex((m) => m.id === targetId);
  if (idx < 0) {
    return { state: next, moment: null };
  }

  const current = next.moments[idx];
  const updatedAuthor =
    typeof patch.authorName === 'string' && patch.authorName.trim()
      ? cleanText(patch.authorName, 48, current.authorName)
      : typeof patch.name === 'string' && patch.name.trim()
        ? cleanText(patch.name, 48, current.authorName)
        : current.authorName;

  const updatedText =
    Object.hasOwn(patch, 'text') || Object.hasOwn(patch, 'content')
      ? cleanMultiline(patch.text ?? patch.content, 3000, '')
      : current.text;

  const updatedImages = Object.hasOwn(patch, 'images')
    ? parseImagesList(patch.images, `wxi_${idx}`)
    : current.images;

  // Guard against emptying both text and images simultaneously unless explicitly replaced
  const safeText = !updatedText && updatedImages.length === 0 ? current.text : updatedText;

  const updated = {
    ...current,
    authorName: updatedAuthor,
    avatarText:
      typeof patch.avatarText === 'string' && patch.avatarText.trim()
        ? firstChar(patch.avatarText)
        : updatedAuthor !== current.authorName
          ? firstChar(updatedAuthor) || current.avatarText
          : current.avatarText,
    avatarColor:
      typeof patch.avatarColor === 'string' && safeColor(patch.avatarColor)
        ? safeColor(patch.avatarColor)
        : current.avatarColor,
    text: safeText,
    images: updatedImages,
    timeLabel:
      typeof (patch.timeLabel ?? patch.time) === 'string' &&
      String(patch.timeLabel ?? patch.time).trim()
        ? cleanText(patch.timeLabel ?? patch.time, 40, current.timeLabel)
        : current.timeLabel,
    location: Object.hasOwn(patch, 'location')
      ? cleanText(patch.location, 80, '')
      : current.location,
    likes: Object.hasOwn(patch, 'likes') ? parseLikesList(patch.likes) : current.likes,
    comments:
      Object.hasOwn(patch, 'comments') && Array.isArray(patch.comments)
        ? patch.comments
            .map((c, ci) => normalizeCommentItem(c, ci))
            .filter(Boolean)
            .slice(0, MAX_WECHAT_COMMENTS)
        : current.comments,
    visibility: Object.hasOwn(patch, 'visibility')
      ? normalizeVisibility(patch.visibility, current.visibility)
      : current.visibility,
  };

  next.moments[idx] = updated;
  return { state: next, moment: updated };
}

/**
 * Resets `unreadCount` on WeChat Moments state to `0`.
 */
export function clearWeChatUnread(wechatState) {
  const next = normalizeWeChatState(wechatState);
  next.unreadCount = 0;
  return { state: next };
}

/* -------------------------------------------------------------------------- *
 * Memory Summary & Prompt Builders
 * -------------------------------------------------------------------------- */

/**
 * Summarizes current WeChat Moments feed into concise memory lines.
 */
export function buildWeChatMemorySummary(wechatState, userName = '我') {
  const state = normalizeWeChatState(wechatState, userName);
  const lines = [];

  if (state.coverTitle || state.signature) {
    lines.push(
      `- 朋友圈封面：「${state.coverTitle || '默认封面'}」｜个性签名：「${state.signature || '未设置'}」`
    );
  }

  if (state.moments.length === 0) {
    lines.push('- 微信朋友圈动态：暂无已记录的朋友圈。');
    return lines.join('\n');
  }

  for (const m of state.moments.slice(0, 5)) {
    const snippet = cleanText(
      splitWeChatTranslation(m.text).original,
      72,
      m.images.length > 0 ? `[纯图 ${m.images.length} 张]` : '（空）'
    );
    const imgInfo =
      m.images.length > 0
        ? ` [配图:${m.images.map((i) => cleanText(i.caption, 20, '图')).join(';')}]`
        : '';
    const locInfo = m.location ? ` @${m.location}` : '';
    const likeInfo =
      m.likes.length > 0 ? ` ♡(${m.likes.slice(0, 5).join(', ')})` : '';
    const lastComment =
      m.comments.length > 0 ? m.comments[m.comments.length - 1] : null;
    const cmtInfo = lastComment
      ? ` 💬最新：${lastComment.author}${lastComment.target ? `回复${lastComment.target}` : ''}:「${cleanText(splitWeChatTranslation(lastComment.content).original, 36, '')}」`
      : '';
    lines.push(
      `- [${m.id}] ${m.authorName}（${m.timeLabel}${locInfo}）：「${snippet}」${imgInfo}${likeInfo}${cmtInfo}`
    );
  }

  return lines.join('\n');
}

/**
 * Builds the turn-level system injection prompt for SillyTavern main chat turns.
 */
export function buildWeChatSystemInjection(arg0 = {}, arg1 = {}) {
  const opts =
    isPlainObject(arg0) && Array.isArray(arg0.moments)
      ? { ...(isPlainObject(arg1) ? arg1 : {}), wechatState: arg0 }
      : isPlainObject(arg0)
        ? arg0
        : {};

  const charName = cleanText(opts.charName, 48, '角色') || '角色';
  const userName = cleanText(opts.userName, 48, '玩家') || '玩家';
  const personaSnippet = cleanText(opts.userPersona, 260, '');
  const includeBuiltinFormat = opts.includeBuiltinFormat !== false;
  const state = normalizeWeChatState(opts.wechatState ?? opts.state, userName);
  const summaryLines = buildWeChatMemorySummary(state, userName);

  if (!includeBuiltinFormat) {
    return [
      '[赛博小手机 · 微信朋友圈记忆同步（当前由挂载世界书接管格式规则）]',
      `以下为「${userName}」与「${charName}」及熟人圈在微信朋友圈的最新动态与互动摘要，供剧情自然衔接：`,
      personaSnippet ? `- 玩家人设：${personaSnippet}` : '',
      summaryLines,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    '[赛博小手机 · 微信朋友圈协议（对用户正文不可见）]',
    '1. 静默原则：当剧情未涉及刷微信朋友圈、发朋友圈、朋友圈点赞或熟人评论互动时，不要输出 <wechat-moments> 块。',
    '2. 触发原则：当角色或熟人发了新朋友圈、玩家刷朋友圈/发朋友圈/点赞/评论互动时，请在正文最末尾附带一个合法的 <wechat-moments>...</wechat-moments> 块（正文不要出现标签字样）：',
    '   - 封面与签名（可选）：[朋友圈 | 封面=星河夜戏 | 签名=收工后别谈工作]',
    '   - 朋友圈动态（多张图片用分号 ; 分隔，最多 9 张；外语支持 Original⟡中文译文⟡）：',
    '     [动态 | id=wx_1 | 作者=黎曜 | 时间=20分钟前 | 地点=横店 · 某某路 | 点赞=夏知微, 沈望 | 图片=车窗夜雨;剧本折角 | 内容=今天也顺利收工了。]',
    '   - 朋友圈评论与回复（直接评论留空 回复=；回复某人填 回复=对方名字）：',
    '     [评论 | 动态=wx_1 | 作者=沈望 | 回复= | 内容=看起来很快乐]',
    '     [评论 | 动态=wx_1 | 作者=许眠 | 回复=沈望 | 内容=她明明是在装镇定]',
    '   - 若本轮朋友圈确无变化，可输出空块 <wechat-moments></wechat-moments>。',
    personaSnippet ? `3. 玩家身份：${personaSnippet}` : '',
    `${personaSnippet ? '4' : '3'}. 当前微信朋友圈实时摘要（核心角色：${charName}，玩家：${userName}）：`,
    summaryLines,
  ]
    .filter(Boolean)
    .join('\n');
}

function isWeChatPlayerAuthor(authorName, playerName) {
  const clean = cleanText(authorName, 48, '').toLowerCase();
  if (!clean) return false;
  if (clean === '我') return true;
  const playerClean = cleanText(playerName, 48, '').toLowerCase();
  return Boolean(playerClean && clean === playerClean);
}

function collectPendingWeChatActivities(moments, playerName) {
  const items = [];
  for (const m of Array.isArray(moments) ? moments : []) {
    if (!m || !m.id || m.visibility === 'private') continue;
    const comments = Array.isArray(m.comments) ? m.comments : [];
    const hasNpcComment = comments.some((c) => c && !isWeChatPlayerAuthor(c.author, playerName));

    if ((m.isPlayerPost || isWeChatPlayerAuthor(m.authorName, playerName)) && !hasNpcComment) {
      const snippet = cleanText(
        splitWeChatTranslation(m.text).original,
        84,
        m.images?.length > 0 ? `[纯图 ${m.images.length} 张]` : '（空）'
      );
      items.push(`- [待回应新朋友圈 | 动态=${m.id}] 玩家刚发朋友圈：「${snippet}」`);
    }

    const trailingPlayerComments = [];
    for (let i = comments.length - 1; i >= 0; i -= 1) {
      const c = comments[i];
      if (!c) continue;
      if (isWeChatPlayerAuthor(c.author, playerName)) {
        trailingPlayerComments.unshift(c);
      } else {
        break;
      }
    }
    for (const c of trailingPlayerComments) {
      const replyTag = c.target ? `回复${c.target}` : '评论';
      items.push(
        `- [待回应新评论 | 动态=${m.id} | 作者=${m.authorName}] 玩家${replyTag}：「${cleanText(splitWeChatTranslation(c.content).original, 72, '')}」`
      );
    }

    if (items.length >= 6) break;
  }
  return items.slice(0, 6);
}

/**
 * Builds standalone background-generation messages (`[{ role: 'system' }, { role: 'user' }]`) for WeChat Moments.
 */
export function buildStandaloneWeChatPrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  wechatState = null,
  action = 'refresh',
  playerAction = null,
  momentId = '',
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const host = cleanText(charName, 48, '角色') || '角色';
  const player = cleanText(userName, 48, '玩家') || '玩家';
  const personaSnippet = cleanText(userPersona, 320, '');
  const state = normalizeWeChatState(wechatState, player);
  const summaryLines = buildWeChatMemorySummary(state, player);

  const act = isPlainObject(action)
    ? action
    : isPlainObject(playerAction)
      ? playerAction
      : { kind: typeof action === 'string' && action.trim() ? action.trim() : 'refresh' };
  const kind = cleanText(act.kind || act.type, 32, 'refresh').toLowerCase();
  const pendingItems = kind !== 'publish' && kind !== 'comment'
    ? collectPendingWeChatActivities(state.moments, player)
    : [];

  const recentStory = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = cleanText(msg?.name || (msg?.is_user ? player : host), 24, '对话');
      const body = stripWeChatBlockForDisplay(String(msg?.mes || '')).slice(0, 220);
      return body ? `${speaker}：${body}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const systemLines = [
    '你是「赛博小手机 · 微信朋友圈」后台熟人社交动态与互动生成引擎。',
    '只输出一个合法的 <wechat-moments>...</wechat-moments> 数据块，不要输出额外解释、旁白或 Markdown 代码块围栏。',
    '微信朋友圈是半私密的熟人圈（不同于微博广场）：语气要真实、生活化、含蓄或熟稔，充满好友互相拆台、秒赞、暧昧试探、工作日常与深夜生活碎片感。',
  ];

  if (includeBuiltinFormat) {
    systemLines.push(
      '严格遵守 <wechat-moments> 竖线行协议格式（内容字段放在每行最末尾，内部换行写为 \\n）：',
      '<wechat-moments>',
      '[朋友圈 | 封面=封面短标题 | 签名=个性签名]',
      `[动态 | id=wx_new_1 | 作者=${host} | 时间=刚刚 | 地点=可选地点 | 点赞=${player}, 好友名 | 图片=第一张画面描述;第二张画面描述 | 内容=自然生活化的朋友圈文案]`,
      '[评论 | 动态=wx_new_1 | 作者=共同好友A | 回复= | 内容=熟人口吻评论]',
      `[评论 | 动态=wx_new_1 | 作者=${host} | 回复=共同好友A | 内容=贴合人设的回复]`,
      '</wechat-moments>'
    );
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push('\n【挂载的微信朋友圈世界书规则】\n' + String(worldbookText).trim());
  }

  const targetId = cleanText(act.momentId || momentId, 80, '') || state.moments[0]?.id || 'latest';
  const targetMoment = state.moments.find((m) => m.id === targetId) || null;

  const taskLines = [];
  if (kind === 'publish') {
    taskLines.push(
      `【本次触发：玩家「${player}」刚刚发了一条新朋友圈（动态 ID：${targetId}）】`,
      targetMoment ? `朋友圈正文：${targetMoment.text}` : act.text ? `朋友圈正文：${act.text}` : '',
      targetMoment && targetMoment.images.length > 0
        ? `配图画面：${targetMoment.images.map((i) => i.caption).join('；')}`
        : '',
      `请针对玩家这条朋友圈（动态=${targetId}），输出 [点赞 | 动态=${targetId} | 用户=${host}, ...] 以及 3–5 条「${host}」与共同熟人好友第一时间赶来的 [评论 | 动态=${targetId} | ...]（包含好友起哄与回复互动），也可顺带让「${host}」发 1 条暗戳戳呼应的新 [动态 | ...]。`
    );
  } else if (kind === 'comment') {
    const momentPhotos = targetMoment && Array.isArray(targetMoment.images) && targetMoment.images.length > 0
      ? targetMoment.images.map((i) => i.caption).filter(Boolean).join('；')
      : '';
    const allComments = Array.isArray(targetMoment?.comments) ? targetMoment.comments : [];
    const replyTargetName = cleanText(act.target, 48, '');
    // Find the most recent comment authored by `replyTargetName` before the player's trailing comment
    const priorComments = allComments.length > 0 && allComments[allComments.length - 1]?.author === player
      ? allComments.slice(0, -1)
      : allComments;
    let quotedTargetComment = null;
    if (replyTargetName) {
      for (let i = priorComments.length - 1; i >= 0; i -= 1) {
        if (priorComments[i]?.author === replyTargetName) {
          quotedTargetComment = priorComments[i];
          break;
        }
      }
    }
    const existingCommentsBlock = priorComments.length > 0
      ? priorComments
          .slice(-12)
          .map((c) => `- ${c.author}${c.target ? ` 回复 ${c.target}` : ''}：${cleanText(c.content, 200, '')}`)
          .join('\n')
      : '';

    taskLines.push(
      `【本次触发：玩家「${player}」在朋友圈动态 [${targetId}] 下发表了评论】`,
      targetMoment
        ? `原动态（作者：${targetMoment.authorName}${targetMoment.location ? ` · 定位：${targetMoment.location}` : ''}）：${targetMoment.text || '（纯图片动态）'}`
        : '',
      momentPhotos ? `原动态配图画面：${momentPhotos}` : '',
      existingCommentsBlock ? `该朋友圈此前已有评论：\n${existingCommentsBlock}` : '',
      quotedTargetComment
        ? `【被玩家回复的「${replyTargetName}」原话】：「${quotedTargetComment.content}」`
        : (replyTargetName ? `玩家回复对象：${replyTargetName}` : '玩家回复对象：直接评论原动态'),
      act.content || act.text ? `【玩家刚发出的评论】：「${act.content || act.text}」` : '',
      `请以增量方式输出针对动态=${targetId} 的 2–4 条后续 [评论 | 动态=${targetId} | 作者=... | 回复=${player} | 内容=...]（让${replyTargetName ? `被回复的「${replyTargetName}」与` : ''}动态作者「${targetMoment?.authorName || host}」紧扣上文原话自然接话互动）。`
    );
  } else {
    taskLines.push(
      `【本次触发：玩家「${player}」打开并下拉刷新了微信朋友圈】`,
      `请结合近期剧情与时间点，输出 4–6 条崭新的熟人圈 [动态 | ...]（严格限定为确与玩家存在双向私人联络基础的核心角色「${host}」、亲友、同僚及日常熟人，严禁混入公共机构官号、企业宣传号或无私人交集的公域名人/营销号！），并为每条动态配上 2–4 条符合共同好友可见隔离逻辑的熟人 [评论 | ...]。`
    );
  }

  if (pendingItems.length > 0) {
    taskLines.push(
      '【玩家刚发出的待回应动态/评论（请一并生成自然互动与回复）】',
      ...pendingItems,
      `请务必针对上述对应动态 ID 输出自然的 [点赞 | 动态=...] 与熟人/「${host}」的 [评论 | 动态=...] 回复，同时正常刷出新的熟人圈 [动态 | ...]！`
    );
  }

  const lastBatchWeChatBlacklist =
    kind === 'refresh' && state.moments.length > 0
      ? [
          '【上一轮刚刷出过的朋友圈 · 防撞车黑名单（严禁重复相同文案场景、雷同饮品/夜雨配图或换皮复读，本轮必须推进新时段生活切片或换新熟人登场！）】',
          ...state.moments.slice(0, 6).map((m) => {
            const orig = cleanText(splitWeChatTranslation(m.text).original, 72, '');
            const imgs = m.images.length > 0 ? ` [图:${m.images.map((i) => cleanText(i.caption, 24, '')).join(';')}]` : '';
            return `- ${m.authorName}：「${orig}」${imgs}`;
          }),
        ].join('\n')
      : '';

  const knownWxNames = [];
  const seenWx = new Set([String(player || '').trim().toLowerCase(), '我']);
  const pushWxName = (n) => {
    const c = cleanText(n, 32, '');
    const k = c.toLowerCase();
    if (!c || seenWx.has(k)) return;
    seenWx.add(k);
    knownWxNames.push(c);
  };
  for (const m of state.moments) {
    if (!m) continue;
    if (!m.isMine) pushWxName(m.authorName);
    for (const lk of Array.isArray(m.likes) ? m.likes : []) pushWxName(lk);
    for (const cm of Array.isArray(m.comments) ? m.comments : []) pushWxName(cm?.author);
  }
  const wxRosterBlock = knownWxNames.length > 0
    ? `【本局朋友圈已登场熟人固定名字名录（共 ${knownWxNames.length} 人）】：${knownWxNames.slice(0, 55).join('、')}\n⚠️ 称谓一致性铁律：上述熟人或上方【通讯录熟人池】中的人物再次发朋友圈、点赞或评论时，必须 100% 逐字复用其既有名字（优先与通讯录「姓名=」完全对齐），严禁同一人一会儿写全名、一会儿改写头衔外号导致头像与会话跳转移位！`
    : '';

  const userContent = [
    `核心角色：${host}；玩家：${player}`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前微信朋友圈状态摘要：\n${summaryLines}`,
    wxRosterBlock,
    lastBatchWeChatBlacklist,
    recentStory ? `近期线下剧情上下文：\n${recentStory}` : '',
    taskLines.filter(Boolean).join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: systemLines.join('\n') },
    { role: 'user', content: userContent },
  ];
}

/**
 * Builds natural story-turn action prose when `deliveryMode === 'story_turn'`.
 */
export function buildWeChatStoryActionText({
  userName = '我',
  action = 'refresh',
  text = '',
  images = [],
  location = '',
  targetMoment = null,
  replyTarget = '',
  commentText = '',
} = {}) {
  const player = cleanText(userName, 48, '我') || '我';
  const cleanBody = cleanText(text, 240, '');
  const cleanComment = cleanText(commentText, 200, '');
  const parsedImgs = parseImagesList(images, 'wxs');

  if (action === 'publish' && (cleanBody || parsedImgs.length > 0)) {
    const imgTail =
      parsedImgs.length > 0
        ? `（配图：${parsedImgs.map((i) => i.caption).join('；')}）`
        : '';
    const locTail = location ? `，定位在「${cleanText(location, 48, '')}」` : '';
    return `${player}发了一条微信朋友圈${locTail}：「${cleanBody || '分享图片'}」${imgTail}`;
  }

  if (action === 'comment' && cleanComment) {
    const owner = isPlainObject(targetMoment)
      ? cleanText(targetMoment.authorName, 48, '好友')
      : '好友';
    if (replyTarget) {
      return `${player}在${owner}的微信朋友圈下回复了${cleanText(replyTarget, 48, '')}：「${cleanComment}」`;
    }
    return `${player}在${owner}的微信朋友圈下评论道：「${cleanComment}」`;
  }

  return `${player}点开微信朋友圈，下拉刷新看看大家最新的生活动态与评论。`;
}
