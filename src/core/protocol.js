import { splitMultiPairBilingualText } from './bilingual.js';
export const WEIBO_START_MARKER = '<!--CYBER_PHONE_WEIBO_START';
export const WEIBO_END_MARKER = 'CYBER_PHONE_WEIBO_END-->';
export const WEIBO_OPEN_TAG = '<weibo>';
export const WEIBO_CLOSE_TAG = '</weibo>';

const ACCOUNT_VERIFY_TYPES = new Set(['gold_v', 'red_v', 'blue_v', 'none']);
const POST_VERIFY_TYPES = new Set(['gold_v', 'red_v', 'blue_v', 'marketing', 'fan', 'passerby']);
const HOT_BADGES = new Set(['爆', '沸', '热', '新', '']);
const ACCOUNT_MODES = new Set(['main', 'alt']);
const CONTACT_RELATIONS = new Set(['mutual', 'following', 'follower', 'none']);

const THINK_BLOCK_REGEX = /<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi;

const COMPLETE_BLOCK_PATTERNS = [
  /<weibo(?:-app)?>([\s\S]*?)<\/weibo(?:-app)?>/gi,
  /<!--\s*CYBER_PHONE_WEIBO_START\b([\s\S]*?)CYBER_PHONE_WEIBO_END\s*-->/gi,
  /<cyber_phone_weibo>([\s\S]*?)<\/cyber_phone_weibo>/gi,
  /```weibo(?:-json)?\s*([\s\S]*?)```/gi,
];

const DISPLAY_STRIP_PATTERNS = [
  /(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<weibo(?:-app)?>[\s\S]*?<\/weibo(?:-app)?>(?:[ \t]*\r?\n[ \t]*```)?/gi,
  /<!--\s*CYBER_PHONE_WEIBO_START\b[\s\S]*?CYBER_PHONE_WEIBO_END\s*-->/gi,
  /<cyber_phone_weibo>[\s\S]*?<\/cyber_phone_weibo>/gi,
  /```weibo(?:-json)?[\s\S]*?```/gi,
  /(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<weibo(?:-app)?>[\s\S]*$/i,
  /<!--\s*CYBER_PHONE_WEIBO_START\b[\s\S]*$/i,
  /<cyber_phone_weibo>[\s\S]*$/i,
  /```weibo(?:-json)?[\s\S]*$/i,
];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}



export function splitWeiboTranslation(text) {
  return splitMultiPairBilingualText(text);
}

function clampString(value, maxLen = 500, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  return value.trim().slice(0, maxLen);
}

export function parseHumanSocialCount(value, { allowLowerM = false } = {}) {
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
}

function clampInt(value, min = 0, max = 9999999999, fallback = 0, { allowLowerM = false } = {}) {
  const parsed = parseHumanSocialCount(value, { allowLowerM });
  if (parsed === null) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function stableShortHash(input) {
  let hash = 2166136261;
  const text = String(input || '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

const REDUNDANT_CN_ORG_NOUN_TAIL_RE =
  /^(.{2,}(?:集团|公司|企业|控股|重工|科技|实业|传媒|影业|娱乐|资本|银行|证券|基金|工作室|事务所|律所|实验室|研究院|研究所|大学|学院|中学|附中|医院|博物院|博物馆|美术馆|大剧院|剧院|交响乐团|电视台|日报|晚报|周刊|早报|战队|俱乐部|协会|学会|委员会|基金会|中心|局|署|院))(?:的)?(?:官方微博|官方账号|官方帐号|官方号|官方蓝V|官微|官博)$/i;

const REDUNDANT_EN_ORG_TAIL_RE =
  /^(.{3,}\b(?:Group|Corp|Corporation|Inc\.?|Ltd\.?|Holdings|Capital|Bank|Studio|Studios|University|College|Hospital|Museum|Institute|Association|Foundation|Labs?|Gaming|Esports|Media|News|Times|Post|Motors|Airlines|Pictures|Entertainment|Robotics|Tech|Systems))\s+(?:Official\s+(?:Weibo|Account|Page|Blog)|Weibo\s+Official|Official\s+Account)$/i;

const GENERIC_OFFICIAL_SUFFIX_RE =
  /(?:的)?(?:官方微博|官方账号|官方帐号|官方号|官方蓝V|官微|官博|\s+official\s+(?:weibo|account|page)|\s+weibo\s+official)$/i;

export function cleanWeiboAccountDisplayName(rawName) {
  const clean = clampString(rawName, 48, '');
  if (!clean) return '';
  const cnMatch = clean.match(REDUNDANT_CN_ORG_NOUN_TAIL_RE);
  if (cnMatch && cnMatch[1]) return cnMatch[1].trim();
  const enMatch = clean.match(REDUNDANT_EN_ORG_TAIL_RE);
  if (enMatch && enMatch[1]) return enMatch[1].trim();
  return clean;
}

export function canonicalWeiboEntityStem(rawName) {
  const base = cleanWeiboAccountDisplayName(rawName)
    .replace(/^@+/, '')
    .trim();
  if (!base) return '';
  const stripped = base.replace(GENERIC_OFFICIAL_SUFFIX_RE, '').trim();
  const candidate = stripped.length >= 2 ? stripped : base;
  return candidate.toLowerCase().replace(/[\s_.\-·•()（）【】[\]]/g, '');
}

function normalizeTopicTag(tag) {
  const clean = clampString(tag, 80, '');
  if (!clean) return '';
  if (clean.startsWith('#') && clean.endsWith('#') && clean.length >= 3) {
    return clean;
  }
  const stripped = clean.replace(/^#+|#+$/g, '').trim();
  return stripped ? `#${stripped}#` : '';
}

function stripInnerCodeFences(rawBlock) {
  let text = String(rawBlock || '').trim();
  const fenced = text.match(/^```(?:json|weibo-json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) {
    text = fenced[1].trim();
  }
  return text;
}

function extractOutermostJsonObject(text) {
  const start = text.indexOf('{');
  if (start === -1) return text;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  return text.slice(start);
}

function stripTrailingCommasOutsideStrings(jsonText) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < jsonText.length; i += 1) {
    const ch = jsonText[i];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < jsonText.length && /\s/.test(jsonText[j])) {
        j += 1;
      }
      if (jsonText[j] === '}' || jsonText[j] === ']') {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function tryParseTolerantJson(rawBlock) {
  const stripped = stripInnerCodeFences(rawBlock);
  if (!stripped) {
    return { ok: false, value: null, error: '微博同步块内容为空' };
  }
  try {
    return { ok: true, value: JSON.parse(stripped), error: null };
  } catch {
    // Fall through to tolerant repair.
  }

  const candidate = extractOutermostJsonObject(stripped);
  const cleaned = stripTrailingCommasOutsideStrings(candidate);
  try {
    return { ok: true, value: JSON.parse(cleaned), error: null };
  } catch (error) {
    return {
      ok: false,
      value: null,
      error: `微博 JSON 解析失败：${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

function normalizeUserProfileInit(raw) {
  if (!isPlainObject(raw)) return null;
  const handle = clampString(raw.handle ?? raw.name ?? raw.screenName, 48, '');
  const verifyType = ACCOUNT_VERIFY_TYPES.has(raw.verifyType) ? raw.verifyType : 'none';
  const verifyLabel = clampString(raw.verifyLabel, 48, '');
  const bio = clampString(raw.bio, 180, '');
  const followers = raw.followers !== undefined ? clampInt(raw.followers, 0, 9999999999, 0, { allowLowerM: true }) : undefined;
  const following = raw.following !== undefined ? clampInt(raw.following, 0, 9999999, 12, { allowLowerM: true }) : undefined;

  if (!handle && !verifyLabel && !bio && followers === undefined) {
    return null;
  }
  return {
    ...(handle ? { handle } : {}),
    verifyType,
    verifyLabel,
    bio,
    ...(followers !== undefined ? { followers } : {}),
    ...(following !== undefined ? { following } : {}),
  };
}

const NON_EMPTY_HOT_BADGES = new Set(['爆', '沸', '热', '新']);

function stripHashWrap(value) {
  return clampString(value, 80, '').replace(/^#+|#+$/g, '').trim();
}

function normalizeHotSearches(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const normalized = [];
  for (let i = 0; i < rawList.length && normalized.length < 20; i += 1) {
    const item = rawList[i];
    if (!isPlainObject(item)) continue;

    const rawTagStripped = stripHashWrap(item.tag);
    const candBadge = stripHashWrap(item.badge ?? item.label ?? item.flag ?? '');
    const badge = NON_EMPTY_HOT_BADGES.has(candBadge)
      ? candBadge
      : (NON_EMPTY_HOT_BADGES.has(rawTagStripped) ? rawTagStripped : '');

    const topicCandidates = [
      item.tag,
      item.title,
      item.topic,
      item.keyword,
      item.word,
      item.name,
      item.query,
      item.hashtag,
      item.text,
      item.content,
    ];
    let resolvedTopic = '';
    for (const candidate of topicCandidates) {
      const stripped = stripHashWrap(candidate);
      if (!stripped || NON_EMPTY_HOT_BADGES.has(stripped)) continue;
      resolvedTopic = normalizeTopicTag(stripped);
      if (resolvedTopic) break;
    }

    if (!resolvedTopic || seen.has(resolvedTopic)) continue;
    seen.add(resolvedTopic);
    const heat = clampString(item.heat ?? item.hotness ?? '', 24, '');
    const rank = clampInt(item.rank, 1, 50, normalized.length + 1);
    normalized.push({ rank, tag: resolvedTopic, heat, badge });
  }
  normalized.sort((a, b) => a.rank - b.rank);
  return normalized.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

function normalizeComment(raw, fallbackIndex = 0) {
  if (!isPlainObject(raw)) return null;
  const content = clampString(raw.content ?? raw.text, 600, '');
  if (!content) return null;
  const authorName = cleanWeiboAccountDisplayName(raw.authorName ?? raw.author ?? raw.name) || '吃瓜路人';
  const badgeText = clampString(raw.badgeText ?? raw.badge ?? '', 24, '');
  const likes = clampInt(raw.likes, 0, 999999999, 0);
  const likedByMe = Boolean(raw.likedByMe);
  const isPlayerReply = Boolean(raw.isPlayerReply);
  const rawId = clampString(raw.id, 64, '');
  const id = rawId || `c_${stableShortHash(`${authorName}|${content}|${fallbackIndex}`)}`;
  return {
    id,
    authorName,
    badgeText,
    content,
    likes,
    likedByMe,
    isPlayerReply,
  };
}

function normalizePost(raw, fallbackIndex = 0) {
  if (!isPlainObject(raw)) return null;
  const content = clampString(raw.content ?? raw.text, 1200, '');
  if (!content) return null;
  const authorName = cleanWeiboAccountDisplayName(raw.authorName ?? raw.author ?? raw.name) || '微博观察员';
  const rawHandle = clampString(raw.authorHandle ?? raw.handle, 48, '');
  const authorHandle = rawHandle
    ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`)
    : `@${authorName.replace(/\s+/g, '')}`;
  const avatarText = clampString(raw.avatarText, 2, '') || authorName.slice(0, 1) || '博';
  const verifyType = POST_VERIFY_TYPES.has(raw.verifyType) ? raw.verifyType : 'passerby';
  const badgeText = clampString(raw.badgeText ?? raw.badge ?? '', 24, '');
  const createdAtLabel = clampString(raw.createdAtLabel ?? raw.timeLabel ?? raw.time, 24, '刚刚');
  const topicTag = normalizeTopicTag(raw.topicTag ?? raw.topic ?? '');
  const reposts = clampInt(raw.reposts, 0, 999999999, 0);
  const likes = clampInt(raw.likes, 0, 999999999, 0);
  const likedByMe = Boolean(raw.likedByMe);
  const isPlayerPost = Boolean(raw.isPlayerPost);
  const accountMode = ACCOUNT_MODES.has(raw.accountMode) ? raw.accountMode : 'main';

  const rawComments = Array.isArray(raw.comments) ? raw.comments : [];
  const comments = [];
  for (let i = 0; i < rawComments.length && comments.length < 30; i += 1) {
    const normalizedComment = normalizeComment(rawComments[i], i);
    if (normalizedComment) comments.push(normalizedComment);
  }
  const commentsCount = Math.max(
    clampInt(raw.commentsCount, 0, 999999999, comments.length),
    comments.length
  );

  const rawId = clampString(raw.id, 64, '');
  const id = rawId || `post_${stableShortHash(`${authorName}|${topicTag}|${content}|${fallbackIndex}`)}`;

  return {
    id,
    authorName,
    authorHandle,
    avatarText,
    verifyType,
    badgeText,
    createdAtLabel,
    topicTag,
    content,
    reposts,
    commentsCount,
    likes,
    likedByMe,
    isPlayerPost,
    accountMode,
    comments,
  };
}

function normalizeStandaloneComments(rawList) {
  if (!Array.isArray(rawList)) return [];
  const result = [];
  for (let i = 0; i < rawList.length && result.length < 40; i += 1) {
    const item = rawList[i];
    if (!isPlainObject(item)) continue;
    const postId = clampString(item.postId ?? item.targetPostId ?? '', 64, '');
    const normalized = normalizeComment(item, i);
    if (!normalized) continue;
    result.push({ postId, ...normalized });
  }
  return result;
}

function normalizeContacts(rawList) {
  if (!Array.isArray(rawList)) return [];
  const result = [];
  const seen = new Set();
  for (let i = 0; i < rawList.length && result.length < 80; i += 1) {
    const item = rawList[i];
    if (!isPlainObject(item)) continue;
    const name = cleanWeiboAccountDisplayName(item.name ?? item.authorName ?? item.screenName);
    if (!name) continue;
    const rawHandle = clampString(item.handle ?? item.authorHandle, 48, '');
    const handle = rawHandle
      ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`)
      : `@${name.replace(/\s+/g, '')}`;
    const avatarText = clampString(item.avatarText, 2, '') || name.slice(0, 1) || '友';
    const verifyType = ACCOUNT_VERIFY_TYPES.has(item.verifyType) ? item.verifyType : 'none';
    const badgeText = clampString(item.badgeText ?? item.badge ?? '', 24, '');
    const bio = clampString(item.bio, 180, '');
    const relationNote = clampString(item.relationNote ?? item.note ?? '', 80, '');
    const followers = clampInt(item.followers, 0, 9999999999, 0, { allowLowerM: true });
    const relation = CONTACT_RELATIONS.has(item.relation) ? item.relation : 'none';
    const accountMode = ACCOUNT_MODES.has(item.accountMode) ? item.accountMode : 'main';
    const rawId = clampString(item.id, 64, '');
    const id = rawId || `contact_${stableShortHash(`${accountMode}|${name}|${handle}|${i}`)}`;
    const dedupeKey = `${accountMode}::${name}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push({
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
      accountMode,
    });
  }
  return result;
}

function normalizeWeiboPayload(raw) {
  if (!isPlainObject(raw)) {
    return { ok: false, data: null, error: '微博同步数据必须是 JSON 对象' };
  }
  const userProfileInit = normalizeUserProfileInit(raw.userProfileInit);
  const followerDeltaText = clampString(raw.followerDeltaText, 32, '');
  const hotSearches = normalizeHotSearches(raw.hotSearches);

  const rawPosts = Array.isArray(raw.newPosts)
    ? raw.newPosts
    : (Array.isArray(raw.posts) ? raw.posts : []);
  const newPosts = [];
  for (let i = 0; i < rawPosts.length && newPosts.length < 20; i += 1) {
    const post = normalizePost(rawPosts[i], i);
    if (post) newPosts.push(post);
  }

  const rawComments = Array.isArray(raw.newComments)
    ? raw.newComments
    : (Array.isArray(raw.comments) ? raw.comments : []);
  const newComments = normalizeStandaloneComments(rawComments);

  const rawContacts = Array.isArray(raw.contacts)
    ? raw.contacts
    : (Array.isArray(raw.newContacts)
      ? raw.newContacts
      : (Array.isArray(raw.relationUpdates) ? raw.relationUpdates : []));
  const contacts = normalizeContacts(rawContacts);

  const summary = clampString(raw.summary, 400, '');

  const hasAnyUsefulData = Boolean(
    userProfileInit
    || followerDeltaText
    || hotSearches.length > 0
    || newPosts.length > 0
    || newComments.length > 0
    || contacts.length > 0
    || summary
  );

  if (!hasAnyUsefulData) {
    return { ok: false, data: null, error: '微博同步对象缺少可识别的有效字段' };
  }

  return {
    ok: true,
    data: {
      userProfileInit,
      followerDeltaText,
      hotSearches,
      newPosts,
      newComments,
      contacts,
      summary,
    },
    error: null,
  };
}

function unescapePipeText(val) {
  return String(val ?? '')
    .replace(/\\n/g, '\n')
    .replace(/\\\|/g, '|')
    .trim();
}

function hasOuterWrappingBrackets(str) {
  if (!str || str[0] !== '[' || str[str.length - 1] !== ']') return false;
  let depth = 0;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === '[') {
      depth += 1;
    } else if (ch === ']') {
      depth -= 1;
      if (depth === 0 && i < str.length - 1) return false;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

function splitWeiboPipeRow(line) {
  let trimmed = String(line || '').trim();
  if (!trimmed) return [];
  if (hasOuterWrappingBrackets(trimmed) && /[|｜]/.test(trimmed)) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  const normalized = trimmed.replace(/\\\|/g, '\uE000');
  return normalized.split(/[|｜]/).map((col) => col.replace(/\uE000/g, '|').trim());
}

function extractInlineTopicTag(text) {
  const m = String(text || '').match(/#([^#\n]{1,48})#/);
  return m ? `#${m[1].trim()}#` : '';
}

function stripThousandCommasInCountToken(token) {
  return String(token ?? '').trim().replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1');
}

function splitCommaCountsRespectingThousands(text) {
  // 1. Explicit Chinese comma `，` or comma-followed-by-whitespace `, ` unambiguously separates tuple items
  if (/，|,\s+/.test(text)) {
    return text.split(/(?:，|,\s+)/).map((s) => s.trim()).filter(Boolean);
  }
  // 2. Spaceless ASCII commas: keep `<= 3` parts directly (`12,34,56`), or group `1,234` thousand chunks when `> 3` (`120,350,1,240`, `1,200,3,450,56,780`)
  const rawSegs = text.split(',').map((s) => s.trim());
  if (rawSegs.length <= 3) return rawSegs;
  const unitTail = '(?:(?:亿\\d+(?:\\.\\d+)?(?:千万|百万|万|[wW]|千|[kK]))|(?:亿\\d{2,4})|(?:亿[1-9])|(?:(?:万|[wW])\\d+(?:\\.\\d+)?(?:千|[kK]|百))|(?:(?:万|[wW])\\d{3,4})|(?:(?:万|[wW])[1-9])|(?:千[1-9])|十亿|亿|千万|百万|万|千|[bBmMwWkK])?\\+*';
  const chunkRe = new RegExp(`^(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?\\s*${unitTail}$`);
  if (rawSegs.length <= 12) {
    let bestTriple = null;
    let bestScore = -1;
    for (let i = 1; i < rawSegs.length - 1; i += 1) {
      const a = rawSegs.slice(0, i).join(',');
      if (!chunkRe.test(a)) continue;
      for (let j = i + 1; j < rawSegs.length; j += 1) {
        const b = rawSegs.slice(i, j).join(',');
        if (!chunkRe.test(b)) continue;
        const c = rawSegs.slice(j).join(',');
        if (!chunkRe.test(c)) continue;
        const na = parseHumanSocialCount(stripThousandCommasInCountToken(a), { allowLowerM: true }) ?? 0;
        const nb = parseHumanSocialCount(stripThousandCommasInCountToken(b), { allowLowerM: true }) ?? 0;
        const nc = parseHumanSocialCount(stripThousandCommasInCountToken(c), { allowLowerM: true }) ?? 0;
        const score = (nc >= nb && nc >= na ? 40 : 0) + (nc >= na ? 20 : 0) + (nb >= na ? 10 : 0) + i;
        if (score > bestScore) {
          bestScore = score;
          bestTriple = [a, b, c];
        }
      }
    }
    if (bestTriple) return bestTriple;
  }
  const groupedRe = new RegExp(`^(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?\\s*${unitTail}`);
  const grouped = [];
  let rest = text;
  while (rest.length > 0 && grouped.length <= 4) {
    const m = rest.match(groupedRe);
    if (!m || !m[0]) return rawSegs;
    grouped.push(m[0].trim());
    rest = rest.slice(m[0].length).trim();
    if (rest.startsWith(',')) {
      rest = rest.slice(1).trim();
      if (!rest) return rawSegs;
    } else if (rest.length > 0) {
      return rawSegs;
    }
  }
  return grouped;
}

function parseCountsTuple(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  let rawParts;
  if (text.includes('/')) {
    rawParts = text.split('/').map((s) => s.trim());
  } else if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?\s*(?:十亿|亿|千万|百万|万|千|[bBMwWkK])?\+*$/.test(text)) {
    rawParts = [text];
  } else {
    rawParts = splitCommaCountsRespectingThousands(text);
  }
  const parts = rawParts.map(stripThousandCommasInCountToken);
  if (parts.length < 1 || parts.length > 3) return null;
  // Single-token tuples must not confuse relative time labels like "2m" / "15m" (minutes) with "M" (millions).
  const tokenRe = parts.length === 1
    ? /^\d+(?:\.\d+)?\s*(?:(?:亿\d+(?:\.\d+)?(?:千万|百万|万|[wW]|千|[kK]))|(?:亿\d{2,4})|(?:亿[1-9])|(?:(?:万|[wW])\d+(?:\.\d+)?(?:千|[kK]|百))|(?:(?:万|[wW])\d{3,4})|(?:(?:万|[wW])[1-9])|(?:千[1-9])|十亿|亿|千万|百万|万|千|[bBMwWkK])?\+*$/
    : /^\d+(?:\.\d+)?\s*(?:(?:亿\d+(?:\.\d+)?(?:千万|百万|万|[wW]|千|[kK]))|(?:亿\d{2,4})|(?:亿[1-9])|(?:(?:万|[wW])\d+(?:\.\d+)?(?:千|[kK]|百))|(?:(?:万|[wW])\d{3,4})|(?:(?:万|[wW])[1-9])|(?:千[1-9])|十亿|亿|千万|百万|万|千|[bBmMwWkK])?\+*$/;
  if (!parts.every((p) => tokenRe.test(p))) {
    return null;
  }
  const nums = parts.map((p) => {
    const parsed = parseHumanSocialCount(p, { allowLowerM: parts.length > 1 });
    return parsed === null ? 0 : Math.min(999999999, Math.max(0, parsed));
  });
  if (nums.length === 1) return { reposts: 0, commentsCount: 0, likes: nums[0] };
  if (nums.length === 2) return { reposts: nums[0], commentsCount: 0, likes: nums[1] };
  return { reposts: nums[0], commentsCount: nums[1], likes: nums[2] };
}

function parseKeyValueMap(cols) {
  const hasKv = cols.slice(1).some((c) => /^[a-zA-Z_\u4e00-\u9fa5]{1,18}\s*=/.test(c));
  if (!hasKv) return null;
  const map = {};
  let lastTextKey = '';
  for (let i = 1; i < cols.length; i += 1) {
    const seg = cols[i];
    const eq = seg.indexOf('=');
    if (eq > 0 && /^[a-zA-Z_\u4e00-\u9fa5]{1,18}$/.test(seg.slice(0, eq).trim())) {
      const k = seg.slice(0, eq).trim().toLowerCase();
      const v = seg.slice(eq + 1).trim();
      map[k] = v;
      if (k === 'text' || k === 'content' || k === 'bio' || k === 'summary') {
        lastTextKey = k;
      } else {
        lastTextKey = '';
      }
    } else if (lastTextKey) {
      map[lastTextKey] = `${map[lastTextKey]}|${seg}`;
    }
  }
  return map;
}

const WEIBO_PIPE_KINDS = new Map([
  ['hot', 'hot'], ['热搜', 'hot'], ['h', 'hot'],
  ['post', 'post'], ['微博', 'post'], ['动态', 'post'], ['p', 'post'],
  [
    'comment', 'comment',
  ],
  ['reply', 'comment'], ['subcomment', 'comment'], ['sub_comment', 'comment'], ['subreply', 'comment'], ['sub_reply', 'comment'],
  ['评论', 'comment'], ['热评', 'comment'], ['追评', 'comment'], ['回复', 'comment'], ['回复评论', 'comment'],
  ['楼中楼', 'comment'], ['博主回复', 'comment'], ['官博回复', 'comment'], ['c', 'comment'],
  ['summary', 'summary'], ['风向', 'summary'], ['热议风向', 'summary'], ['s', 'summary'],
  ['delta', 'delta'], ['涨粉', 'delta'], ['粉丝变化', 'delta'], ['followerdelta', 'delta'],
  ['profile', 'profile'], ['user', 'profile'], ['大号', 'profile'], ['账号', 'profile'], ['init', 'profile'],
  ['contact', 'contact'], ['人脉', 'contact'], ['联系人', 'contact'], ['关注', 'contact'], ['relation', 'contact'],
]);

const WEIBO_COMMENT_VERIFY_FALLBACK_BADGES = new Map([
  ['blue_v', '官方蓝V'],
  ['gold_v', '金V'],
  ['red_v', '红V'],
  ['marketing', '营销号'],
  ['fan', '铁粉'],
  ['passerby', ''],
  ['none', ''],
]);

function stripWeiboLeadMarkers(raw) {
  return String(raw || '')
    .replace(/^(?:[-*•▸▹↳└├>─—]+|\d+\.)\s*/, '')
    .trim();
}

function normalizeWeiboKindKey(rawCol0) {
  return stripWeiboLeadMarkers(rawCol0).replace(/^#+/, '').trim().toLowerCase();
}

function isWeiboRelativeTimeToken(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return false;
  if (/^\d+(?:\.\d+)?\s*(?:[smhd]|秒|分钟|小时|天|周)$/.test(text)) return true;
  if (/^\d+\s*(?:[smhdw]|秒|分钟|小时|天|周)(?:前|\s*ago)$/i.test(text)) return true;
  if (/^(?:刚刚|刚才|今天|昨天|前天|just\s*now|now|\d{1,2}:\d{2})$/i.test(text)) return true;
  return false;
}

function isWeiboLikesToken(raw) {
  const rawTrimmed = String(raw ?? '').trim();
  if (!rawTrimmed || isWeiboRelativeTimeToken(rawTrimmed)) return false;
  const text = stripThousandCommasInCountToken(rawTrimmed).replace(/\++$/, '');
  if (!text || isWeiboRelativeTimeToken(text)) return false;
  return /^\d+(?:\.\d+)?\s*(?:(?:亿\d+(?:\.\d+)?(?:千万|百万|万|[wW]|千|[kK]))|(?:亿\d{2,4})|(?:亿[1-9])|(?:(?:万|[wW])\d+(?:\.\d+)?(?:千|[kK]|百))|(?:(?:万|[wW])\d{3,4})|(?:(?:万|[wW])[1-9])|(?:千[1-9])|十亿|亿|千万|百万|万|千|[bBMwWkK])?$/.test(text);
}

function normalizeWeiboLikesToken(raw) {
  return stripThousandCommasInCountToken(raw).replace(/\s+/g, '').replace(/\++$/, '').replace(/[wW]$/i, '万');
}

function isExplicitWeiboPostIdToken(raw, postMap) {
  const tok = String(raw ?? '').trim();
  if (!tok) return false;
  if (postMap && postMap.has(tok)) return true;
  if (tok === 'latest') return true;
  return /^(?:p_?\d+|post_[A-Za-z0-9_-]+|player_post_[A-Za-z0-9_-]+|wb_?(?:post_?)?[A-Za-z0-9_-]+)$/i.test(tok);
}

function isWeiboCommentRefToken(raw, postMap) {
  const tok = String(raw ?? '').trim();
  if (!tok) return false;
  if (postMap && postMap.has(tok)) return false;
  return /^(?:root|none|null|-|c_?\d+|cm_?\d+|cmt_?\d+|comment_?[A-Za-z0-9_-]+|rc_?\d+|fc_?\d+|xc_?\d+|wc_?\d+|reply_?\d+)$/i.test(tok);
}

function isPlausibleWeiboAuthorToken(raw) {
  const author = stripWeiboLeadMarkers(raw);
  if (!author || author.length > 36) return false;
  if (isWeiboLikesToken(author)) return false;
  if (/^https?:\/\//i.test(author)) return false;
  if (/[。！？!?；;\r\n]/.test(author)) return false;
  if (/^[-—=\s]+$/.test(author)) return false;
  if (WEIBO_PIPE_KINDS.has(author.toLowerCase())) return false;
  return true;
}

function isPlausibleWeiboBadgeToken(raw) {
  const badge = String(raw ?? '').trim();
  if (badge.length > 20) return false;
  if (/[。！？!?；;\r\n]/.test(badge)) return false;
  return true;
}

function tryMatchHeadlessWeiboCommentCols(cols, postMap) {
  if (!Array.isArray(cols) || cols.length < 3) return null;
  const lead0 = stripWeiboLeadMarkers(cols[0]);
  if (!lead0) return null;

  // Pattern A: omitted `comment|` keyword, starts directly with explicit `postId|...`
  if (cols.length >= 4 && isExplicitWeiboPostIdToken(lead0, postMap)) {
    const parsed = parseWeiboCommentRowCols(['comment', lead0, ...cols.slice(1)], {
      postMap,
      activePostId: lead0,
    });
    if (parsed.length > 0 && parsed[0].matchedNumericLikes) {
      return parsed;
    }
  }

  if (!isPlausibleWeiboAuthorToken(lead0)) return null;

  // Pattern B: `author | verifyType | badge | numericLikes | content` (5+ cols)
  const col1Lower = String(cols[1] || '').trim().toLowerCase();
  if (
    cols.length >= 5
    && WEIBO_COMMENT_VERIFY_FALLBACK_BADGES.has(col1Lower)
    && isPlausibleWeiboBadgeToken(cols[2])
    && isWeiboLikesToken(cols[3])
  ) {
    return parseWeiboCommentRowCols(['comment', '', lead0, ...cols.slice(1)], { postMap, activePostId: '' });
  }

  // Pattern C: `author | verifyType | numericLikes | content` (4+ cols)
  if (
    cols.length >= 4
    && WEIBO_COMMENT_VERIFY_FALLBACK_BADGES.has(col1Lower)
    && isWeiboLikesToken(cols[2])
  ) {
    return parseWeiboCommentRowCols(['comment', '', lead0, ...cols.slice(1)], { postMap, activePostId: '' });
  }

  // Pattern D: `author | badge | numericLikes | content` (4+ cols)
  if (
    cols.length >= 4
    && !isWeiboLikesToken(cols[1])
    && isPlausibleWeiboBadgeToken(cols[1])
    && isWeiboLikesToken(cols[2])
  ) {
    const tailText = unescapePipeText(cols.slice(3).join('|'));
    if (tailText && !/^[-—=\s]+$/.test(tailText)) {
      return parseWeiboCommentRowCols(['comment', '', lead0, ...cols.slice(1)], { postMap, activePostId: '' });
    }
  }

  // Pattern E: `author | numericLikes | content` (3+ cols, e.g. `严氏传媒集团官方账号|142|回复: ...`)
  if (isWeiboLikesToken(cols[1]) && !isWeiboLikesToken(cols[2])) {
    const tailText = unescapePipeText(cols.slice(2).join('|'));
    if (tailText && !/^[-—=\s]+$/.test(tailText)) {
      return parseWeiboCommentRowCols(['comment', '', lead0, ...cols.slice(1)], { postMap, activePostId: '' });
    }
  }

  return null;
}

function parseWeiboCommentRowCols(cols, { postMap = null, activePostId = '' } = {}) {
  let rest = cols.slice(1);
  if (rest.length === 0) return [];

  let rawCommentId = '';
  // 1. Calibrate extra leading comment ID before explicit postId (e.g. `comment|c2|p1|...`)
  if (
    rest.length >= 4
    && isWeiboCommentRefToken(rest[0], postMap)
    && isExplicitWeiboPostIdToken(rest[1], postMap)
  ) {
    const candidateId = String(rest[0] || '').trim();
    if (!/^(?:root|none|null|-)$/i.test(candidateId)) {
      rawCommentId = candidateId;
    }
    rest = rest.slice(1);
  }

  // 2. Resolve postId vs. omitted postId (e.g. `comment|严氏传媒集团官方账号|142|回复:...` or headless `['comment', '', ...]`)
  let postId = '';
  const firstTok = String(rest[0] ?? '').trim();
  if (!firstTok) {
    postId = activePostId || '';
    rest = rest.slice(1);
  } else {
    const looksLikeOmittedPostId =
      !isExplicitWeiboPostIdToken(firstTok, postMap)
      && !/^[A-Za-z0-9_.:-]+$/.test(firstTok)
      && (
        isWeiboLikesToken(rest[1])
        || (rest.length >= 4 && isPlausibleWeiboBadgeToken(rest[1]) && isWeiboLikesToken(rest[2]))
        || (
          rest.length >= 4
          && WEIBO_COMMENT_VERIFY_FALLBACK_BADGES.has(String(rest[1] || '').trim().toLowerCase())
          && (isWeiboLikesToken(rest[2]) || (rest.length >= 5 && isWeiboLikesToken(rest[3])))
        )
      );
    if (looksLikeOmittedPostId) {
      postId = activePostId || '';
    } else {
      postId = firstTok;
      rest = rest.slice(1);
    }
  }

  if (rest.length === 0) return [];

  // 3. Strip extra parentCommentId right after postId (e.g. `comment|p1|c1|严氏...|142|回复...` or `comment|c2|p1|c1|...`)
  if (
    rest.length >= 3
    && isWeiboCommentRefToken(rest[0], postMap)
    && (
      isWeiboLikesToken(rest[2])
      || (rest.length >= 4 && isWeiboLikesToken(rest[3]))
      || (rest.length >= 5 && WEIBO_COMMENT_VERIFY_FALLBACK_BADGES.has(String(rest[2] || '').trim().toLowerCase()) && isWeiboLikesToken(rest[4]))
    )
  ) {
    rest = rest.slice(1);
  }

  if (rest.length === 0) return [];

  if (rest.length >= 4 && isWeiboRelativeTimeToken(rest[2])) {
    rest = [rest[0], rest[1], ...rest.slice(3)];
  } else if (rest.length >= 3 && isWeiboRelativeTimeToken(rest[1])) {
    rest = [rest[0], ...rest.slice(2)];
  }

  const authorName = stripWeiboLeadMarkers(rest[0]) || '吃瓜路人';
  let badgeText = '';
  let likes = '0';
  let matchedNumericLikes = false;
  let contentStart = 1;

  const secondTok = String(rest[1] ?? '').trim();
  const secondLower = secondTok.toLowerCase();

  if (rest.length === 2) {
    contentStart = 1;
  } else if (
    rest.length >= 5
    && WEIBO_COMMENT_VERIFY_FALLBACK_BADGES.has(secondLower)
    && isWeiboLikesToken(rest[3])
  ) {
    badgeText = rest[2] || WEIBO_COMMENT_VERIFY_FALLBACK_BADGE_VALUE(secondLower);
    likes = normalizeWeiboLikesToken(rest[3]);
    matchedNumericLikes = true;
    contentStart = 4;
  } else if (
    rest.length >= 4
    && WEIBO_COMMENT_VERIFY_FALLBACK_BADGES.has(secondLower)
    && isWeiboLikesToken(rest[2])
  ) {
    badgeText = WEIBO_COMMENT_VERIFY_FALLBACK_BADGE_VALUE(secondLower);
    likes = normalizeWeiboLikesToken(rest[2]);
    matchedNumericLikes = true;
    contentStart = 3;
  } else if (
    rest.length >= 5
    && secondTok.startsWith('@')
    && isWeiboLikesToken(rest[3])
  ) {
    badgeText = rest[2] || '';
    likes = normalizeWeiboLikesToken(rest[3]);
    matchedNumericLikes = true;
    contentStart = 4;
  } else if (
    rest.length >= 4
    && secondTok.startsWith('@')
    && isWeiboLikesToken(rest[2])
  ) {
    badgeText = '';
    likes = normalizeWeiboLikesToken(rest[2]);
    matchedNumericLikes = true;
    contentStart = 3;
  } else if (rest.length >= 4 && isWeiboLikesToken(rest[2])) {
    badgeText = secondTok;
    likes = normalizeWeiboLikesToken(rest[2]);
    matchedNumericLikes = true;
    contentStart = 3;
  } else if (rest.length >= 3 && isWeiboLikesToken(secondTok)) {
    badgeText = '';
    likes = normalizeWeiboLikesToken(secondTok);
    matchedNumericLikes = true;
    contentStart = 2;
  } else if (rest.length === 3) {
    badgeText = secondTok;
    contentStart = 2;
  } else {
    badgeText = secondTok;
    contentStart = 2;
  }

  const contentCols = rest.slice(contentStart);
  if (contentCols.length === 0) return [];

  // 4. Detect same-line pipe-chained sub-replies (e.g. `...|comment|p1|...` or `...|严氏传媒集团官方账号|142|回复:...`)
  let primaryCols = contentCols;
  let chainedResults = [];
  if (contentCols.length >= 3) {
    for (let k = 1; k < contentCols.length; k += 1) {
      const leadText = unescapePipeText(contentCols.slice(0, k).join('|'));
      if (!leadText) continue;
      const tailSlice = contentCols.slice(k);
      const maybeSubKind = WEIBO_PIPE_KINDS.get(normalizeWeiboKindKey(tailSlice[0]));
      if (maybeSubKind === 'comment' && tailSlice.length >= 3) {
        const subParsed = parseWeiboCommentRowCols(tailSlice, { postMap, activePostId: postId || activePostId });
        if (subParsed.length > 0) {
          primaryCols = contentCols.slice(0, k);
          chainedResults = subParsed;
          break;
        }
      }
      const headlessChain = tryMatchHeadlessWeiboCommentCols(tailSlice, postMap);
      if (headlessChain && headlessChain.length > 0) {
        primaryCols = contentCols.slice(0, k);
        chainedResults = headlessChain.map((item) => ({
          ...item,
          postId: item.postId || postId || activePostId,
        }));
        break;
      }
    }
  }

  const content = unescapePipeText(primaryCols.join('|'));
  const results = [];
  if (content) {
    results.push({
      postId,
      ...(rawCommentId ? { id: rawCommentId } : {}),
      authorName,
      badgeText,
      likes,
      content,
      matchedNumericLikes,
    });
  }
  for (const chained of chainedResults) {
    if (chained && chained.content) {
      results.push({
        ...chained,
        postId: chained.postId || postId || activePostId,
      });
    }
  }
  return results;
}

function WEIBO_COMMENT_VERIFY_FALLBACK_BADGE_VALUE(lowerKey) {
  return WEIBO_COMMENT_VERIFY_FALLBACK_BADGES.get(lowerKey) || '';
}

function expandEscapedWeiboSubRows(physicalLines) {
  const expanded = [];
  for (const rawLine of physicalLines) {
    if (!rawLine || !rawLine.includes('\\n')) {
      expanded.push(rawLine);
      continue;
    }
    const segments = rawLine.split(/\\n/);
    let current = segments[0];
    for (let i = 1; i < segments.length; i += 1) {
      const seg = segments[i];
      const segTrim = seg.trim();
      if (!segTrim) {
        current = `${current}\\n${seg}`;
        continue;
      }
      const segCols = splitWeiboPipeRow(segTrim);
      const segKind = segCols.length >= 2 ? WEIBO_PIPE_KINDS.get(normalizeWeiboKindKey(segCols[0])) : undefined;
      const isEmbeddedRow = Boolean(segKind) || Boolean(tryMatchHeadlessWeiboCommentCols(segCols, null));
      if (isEmbeddedRow) {
        expanded.push(current);
        current = segTrim;
      } else {
        current = `${current}\\n${seg}`;
      }
    }
    expanded.push(current);
  }
  return expanded;
}

function tryParseWeiboPipeBlock(rawBlock) {
  const stripped = stripInnerCodeFences(rawBlock);
  if (!stripped) {
    return { ok: false, value: null, error: '微博同步块内容为空' };
  }
  if (stripped.startsWith('{')) {
    return { ok: false, isJsonCandidate: true, value: null, error: null };
  }

  const lines = expandEscapedWeiboSubRows(stripped.split(/\r?\n/));
  const payload = {
    userProfileInit: null,
    followerDeltaText: '',
    hotSearches: [],
    newPosts: [],
    newComments: [],
    contacts: [],
    summary: '',
  };
  const postMap = new Map();
  let lastAppendTarget = null;
  let activePostId = '';
  let parsedRows = 0;

  const attachParsedComment = (rawCommentItem) => {
    if (!rawCommentItem || !rawCommentItem.content) return;
    const { postId: itemPostId, matchedNumericLikes: _ignoredFlag, ...commentObj } = rawCommentItem;
    const effectivePostId = itemPostId || activePostId || '';
    const inlinePost = effectivePostId
      ? postMap.get(effectivePostId)
      : (payload.newPosts[payload.newPosts.length - 1] || null);
    if (inlinePost && (!effectivePostId || postMap.has(effectivePostId))) {
      inlinePost.comments.push(commentObj);
      activePostId = inlinePost.id;
    } else {
      const targetId = effectivePostId || 'latest';
      payload.newComments.push({ postId: targetId, ...commentObj });
      if (effectivePostId) activePostId = effectivePostId;
    }
    lastAppendTarget = commentObj;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || /^```/.test(trimmed) || /^<!--/.test(trimmed) || /^<\/?(?:weibo|cyber_phone_weibo)/i.test(trimmed)) {
      continue;
    }
    const cols = splitWeiboPipeRow(trimmed);
    const kindKey = normalizeWeiboKindKey(cols[0]);
    const kind = cols.length >= 2 ? WEIBO_PIPE_KINDS.get(kindKey) : undefined;

    if (!kind) {
      const headlessComments = tryMatchHeadlessWeiboCommentCols(cols, postMap);
      if (headlessComments && headlessComments.length > 0) {
        parsedRows += 1;
        for (const hc of headlessComments) {
          attachParsedComment(hc);
        }
        continue;
      }
      if (lastAppendTarget && typeof lastAppendTarget.content === 'string') {
        lastAppendTarget.content = `${lastAppendTarget.content}\n${unescapePipeText(trimmed)}`;
      }
      continue;
    }

    const kv = parseKeyValueMap(cols);
    parsedRows += 1;

    if (kind === 'hot') {
      lastAppendTarget = null;
      if (kv) {
        payload.hotSearches.push({
          rank: kv.rank ?? kv['排名'] ?? payload.hotSearches.length + 1,
          tag: kv.tag ?? kv.title ?? kv.topic ?? kv['词条'] ?? kv['话题'] ?? '',
          heat: (kv.heat ?? kv['热度'] ?? '').replace(/[wW]$/i, '万'),
          badge: kv.badge ?? kv['标'] ?? kv['标签'] ?? '',
        });
      } else {
        const hasNumericRank = /^\d{1,2}$/.test(cols[1] || '');
        const rank = hasNumericRank ? Number(cols[1]) : payload.hotSearches.length + 1;
        const offset = hasNumericRank ? 2 : 1;
        const topic = cols[offset] || '';
        let heat = cols[offset + 1] || '';
        let badge = cols[offset + 2] || '';
        if (NON_EMPTY_HOT_BADGES.has(heat.replace(/^#+|#+$/g, '').trim()) && !NON_EMPTY_HOT_BADGES.has(badge)) {
          const tmp = badge;
          badge = heat.replace(/^#+|#+$/g, '').trim();
          heat = tmp;
        }
        payload.hotSearches.push({ rank, tag: topic, heat, badge });
      }
      continue;
    }

    if (kind === 'summary') {
      lastAppendTarget = null;
      const text = kv
        ? (kv.text ?? kv.summary ?? kv.content ?? '')
        : cols.slice(1).join('|');
      if (text.trim()) payload.summary = unescapePipeText(text);
      continue;
    }

    if (kind === 'delta') {
      lastAppendTarget = null;
      const val = kv ? (kv.delta ?? kv.value ?? kv.text ?? '') : (cols[1] || '');
      if (val.trim()) payload.followerDeltaText = val.trim();
      continue;
    }

    if (kind === 'profile') {
      lastAppendTarget = null;
      if (kv) {
        payload.userProfileInit = {
          handle: kv.handle ?? kv.name ?? kv['昵称'] ?? '',
          verifyType: kv.verify ?? kv.verifytype ?? kv['认证'] ?? 'none',
          verifyLabel: kv.label ?? kv.verifylabel ?? kv.badge ?? kv['头衔'] ?? '',
          followers: String(kv.followers ?? kv['粉丝'] ?? '0').replace(/[wW]$/i, '万'),
          following: String(kv.following ?? kv['关注'] ?? '12').replace(/[wW]$/i, '万'),
          bio: unescapePipeText(kv.bio ?? kv.text ?? kv['简介'] ?? ''),
        };
      } else {
        payload.userProfileInit = {
          handle: cols[1] || '',
          verifyType: cols[2] || 'none',
          verifyLabel: cols[3] || '',
          followers: String(cols[4] || '0').replace(/[wW]$/i, '万'),
          following: String(cols[5] || '12').replace(/[wW]$/i, '万'),
          bio: unescapePipeText(cols.slice(6).join('|')),
        };
      }
      continue;
    }

    if (kind === 'post') {
      let postObj;
      if (kv) {
        const text = unescapePipeText(kv.text ?? kv.content ?? kv['正文'] ?? '');
        const counts = parseCountsTuple(kv.counts ?? kv.stats ?? '');
        postObj = {
          id: kv.id || `p_${payload.newPosts.length + 1}`,
          authorName: kv.author ?? kv.authorname ?? kv.name ?? kv['博主'] ?? '微博观察员',
          authorHandle: kv.handle ?? kv.authorhandle ?? '',
          verifyType: kv.verify ?? kv.verifytype ?? kv['认证'] ?? 'passerby',
          badgeText: kv.badge ?? kv.badgetext ?? kv['头衔'] ?? '',
          createdAtLabel: kv.time ?? kv['时间'] ?? '刚刚',
          topicTag: kv.topic ?? kv.topictag ?? extractInlineTopicTag(text),
          content: text,
          reposts: kv.reposts ?? (counts ? counts.reposts : 0),
          commentsCount: kv.comments ?? kv.commentscount ?? (counts ? counts.commentsCount : 0),
          likes: kv.likes ?? (counts ? counts.likes : 0),
          comments: [],
        };
      } else if (cols.length <= 4) {
        const looksLikeId = /^[A-Za-z0-9_-]{1,24}$/.test(cols[1] || '') && cols.length === 4;
        const id = looksLikeId ? cols[1] : `p_${payload.newPosts.length + 1}`;
        const authorName = looksLikeId ? cols[2] : cols[1];
        const content = unescapePipeText(cols.slice(looksLikeId ? 3 : 2).join('|'));
        postObj = {
          id,
          authorName,
          content,
          topicTag: extractInlineTopicTag(content),
          comments: [],
        };
      } else {
        const id = cols[1] || `p_${payload.newPosts.length + 1}`;
        const authorName = cols[2] || '微博观察员';
        let idx = 3;
        let authorHandle = '';
        if (idx < cols.length - 2 && /^@[A-Za-z0-9_.一-龥-]{1,36}$/.test((cols[idx] || '').trim())) {
          authorHandle = (cols[idx] || '').trim();
          idx += 1;
        }
        let verifyType = 'passerby';
        const vLower = (cols[idx] || '').trim().toLowerCase();
        const CN_VERIFY_ALIASES = { '金v': 'gold_v', '蓝v': 'blue_v', '官方蓝v': 'blue_v', '红v': 'red_v', '营销号': 'marketing', '路人': 'passerby', '普通': 'passerby' };
        if (POST_VERIFY_TYPES.has(vLower)) {
          verifyType = vLower;
          idx += 1;
        } else if (CN_VERIFY_ALIASES[vLower]) {
          verifyType = CN_VERIFY_ALIASES[vLower];
          idx += 1;
        } else if (vLower === 'none') {
          verifyType = 'passerby';
          idx += 1;
        }
        let badgeText = '';
        if (idx < cols.length - 1 && !parseCountsTuple(cols[idx]) && !(cols[idx] || '').startsWith('#')) {
          badgeText = cols[idx];
          idx += 1;
        }
        let createdAtLabel = '刚刚';
        if (idx < cols.length - 1 && !parseCountsTuple(cols[idx]) && !(cols[idx] || '').startsWith('#') && (cols[idx] || '').length <= 20) {
          createdAtLabel = cols[idx];
          idx += 1;
        }
        let explicitTopic = '';
        if (idx < cols.length - 1 && /^#[^#]+#$/.test((cols[idx] || '').trim())) {
          explicitTopic = cols[idx].trim();
          idx += 1;
        }
        let counts = { reposts: 0, commentsCount: 0, likes: 0 };
        const maybeCounts = idx < cols.length - 1 ? parseCountsTuple(cols[idx]) : null;
        if (maybeCounts) {
          counts = maybeCounts;
          idx += 1;
        }
        const content = unescapePipeText(cols.slice(idx).join('|'));
        postObj = {
          id,
          authorName,
          ...(authorHandle ? { authorHandle } : {}),
          verifyType,
          badgeText,
          createdAtLabel,
          topicTag: explicitTopic || extractInlineTopicTag(content),
          content,
          reposts: counts.reposts,
          commentsCount: counts.commentsCount,
          likes: counts.likes,
          comments: [],
        };
      }
      if (postObj && postObj.content) {
        payload.newPosts.push(postObj);
        postMap.set(postObj.id, postObj);
        activePostId = postObj.id;
        lastAppendTarget = postObj;
      }
      continue;
    }

    if (kind === 'comment') {
      if (kv) {
        const postId = kv.post ?? kv.postid ?? kv.target ?? '';
        const commentObj = {
          postId,
          id: kv.id || '',
          authorName: kv.author ?? kv.authorname ?? kv.name ?? '吃瓜路人',
          badgeText: kv.badge ?? kv.badgetext ?? '',
          likes: String(kv.likes ?? '0').replace(/[wW]$/i, '万'),
          content: unescapePipeText(kv.text ?? kv.content ?? ''),
        };
        attachParsedComment(commentObj);
      } else {
        const parsedComments = parseWeiboCommentRowCols(cols, { postMap, activePostId });
        for (const item of parsedComments) {
          attachParsedComment(item);
        }
      }
      continue;
    }

    if (kind === 'contact') {
      lastAppendTarget = null;
      if (kv) {
        payload.contacts.push({
          name: kv.name ?? kv['姓名'] ?? '',
          handle: kv.handle ?? kv['账号'] ?? '',
          verifyType: kv.verify ?? kv.verifytype ?? 'none',
          badgeText: kv.badge ?? kv.badgetext ?? kv['头衔'] ?? '',
          followers: String(kv.followers ?? kv['粉丝'] ?? '0').replace(/[wW]$/i, '万'),
          relation: kv.relation ?? kv['关系'] ?? 'none',
          accountMode: kv.mode ?? kv.accountmode ?? 'main',
          relationNote: kv.note ?? kv.relationnote ?? '',
          bio: unescapePipeText(kv.bio ?? kv.text ?? ''),
        });
      } else {
        payload.contacts.push({
          name: cols[1] || '',
          handle: cols[2] || '',
          verifyType: cols[3] || 'none',
          badgeText: cols[4] || '',
          followers: String(cols[5] || '0').replace(/[wW]$/i, '万'),
          relation: cols[6] || 'none',
          accountMode: cols[7] || 'main',
          relationNote: cols[8] || '',
          bio: unescapePipeText(cols.slice(9).join('|')),
        });
      }
    }
  }

  if (parsedRows === 0) {
    return { ok: false, value: null, error: '未识别到有效的 <weibo> 行格式记录' };
  }
  return { ok: true, value: payload, error: null };
}

/**
 * Extract and normalize hidden Weibo payload from an LLM reply.
 * Supports lightweight line-based `<weibo>` pipe format (primary) and legacy JSON blocks.
 * Never throws uncaught on malformed or non-string input.
 */
export function extractWeiboPayload(rawText) {
  if (typeof rawText !== 'string' || rawText.trim() === '') {
    return { found: false, ok: false, data: null, error: null };
  }

  const cleanedSource = rawText.replace(THINK_BLOCK_REGEX, '');
  const candidates = [];
  for (const pattern of COMPLETE_BLOCK_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(cleanedSource)) !== null) {
      candidates.push(match[1]);
    }
    if (candidates.length > 0) break;
  }

  if (candidates.length === 0) {
    return { found: false, ok: false, data: null, error: null };
  }

  let lastError = null;
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const candidate = candidates[i];
    const pipeParsed = tryParseWeiboPipeBlock(candidate);
    if (pipeParsed.ok) {
      const normalized = normalizeWeiboPayload(pipeParsed.value);
      if (normalized.ok) {
        return { found: true, ok: true, data: normalized.data, error: null };
      }
      lastError = normalized.error;
    }

    const jsonParsed = tryParseTolerantJson(candidate);
    if (jsonParsed.ok) {
      const normalized = normalizeWeiboPayload(jsonParsed.value);
      if (normalized.ok) {
        return { found: true, ok: true, data: normalized.data, error: null };
      }
      lastError = normalized.error;
    } else {
      lastError = pipeParsed.isJsonCandidate ? jsonParsed.error : (pipeParsed.error || jsonParsed.error);
    }
  }

  return {
    found: true,
    ok: false,
    data: null,
    error: lastError || '微博同步数据解析失败',
  };
}

export function hasWeiboBlockMarkup(text) {
  if (typeof text !== 'string' || !text) return false;
  const cleaned = text.replace(THINK_BLOCK_REGEX, '');
  return (
    /<weibo(?:-app)?>/i.test(cleaned)
    || /<!--\s*CYBER_PHONE_WEIBO_START\b/i.test(cleaned)
    || /<cyber_phone_weibo>/i.test(cleaned)
    || /```weibo(?:-json)?\b/i.test(cleaned)
  );
}

/**
 * Pure string helper for visual DOM cleanup ONLY.
 * Never use this to overwrite SillyTavern's chat[id].mes!
 */
export function stripWeiboBlockForDisplay(text) {
  if (typeof text !== 'string') return '';
  let result = text;
  for (const pattern of DISPLAY_STRIP_PATTERNS) {
    result = result.replace(pattern, '');
  }
  return result.replace(/\n{3,}$/g, '\n\n').trimEnd();
}

export function buildWeiboMemorySummary(weiboState, userName = '玩家') {
  const weibo = isPlainObject(weiboState) ? weiboState : {};
  const mainAcc = isPlainObject(weibo.accounts?.main) ? weibo.accounts.main : {};
  const altAcc = isPlainObject(weibo.accounts?.alt) ? weibo.accounts.alt : {};
  const hotSearches = Array.isArray(weibo.hotSearches) ? weibo.hotSearches : [];
  const posts = Array.isArray(weibo.posts) ? weibo.posts : [];

  const lines = [];
  const mainHandle = mainAcc.handle || userName || '待推导大号';
  const altHandle = altAcc.handle || '吃瓜不吐籽儿_99';
  const mainTitle = mainAcc.verifyLabel ? `（${mainAcc.verifyLabel}）` : '';
  const deltaText = mainAcc.followerDeltaText ? `，近期涨掉粉 ${mainAcc.followerDeltaText}` : '';
  lines.push(
    `- 玩家微博大号（main，公开实名/本人账号）：@${mainHandle}${mainTitle}，粉丝 ${clampInt(mainAcc.followers, 0, 9999999999, 0, { allowLowerM: true })}${deltaText}；匿名吃瓜小号（alt，陌生路人马甲，角色与外界绝对不知皮下是玩家）：@${altHandle}`
  );

  if (hotSearches.length > 0) {
    const topHot = hotSearches
      .slice(0, 3)
      .map((item) => `${item.tag}${item.badge ? `[${item.badge}]` : ''}`)
      .join('、');
    lines.push(`- 当前热搜前排：${topHot}`);
  } else {
    lines.push('- 当前热搜前排：暂无已记录热搜');
  }

  const mainContacts = Array.isArray(weibo.contacts?.main) ? weibo.contacts.main : [];
  const mainMutuals = mainContacts.filter((c) => c && c.relation === 'mutual').slice(0, 16);
  const mainFollowings = mainContacts.filter((c) => c && c.relation === 'following').slice(0, 12);
  const mainFollowers = mainContacts.filter((c) => c && c.relation === 'follower').slice(0, 10);
  const relSegments = [];
  if (mainMutuals.length > 0) relSegments.push(`互关(${mainMutuals.map((c) => `@${c.name}`).join('、')})`);
  if (mainFollowings.length > 0) relSegments.push(`单关(${mainFollowings.map((c) => `@${c.name}`).join('、')})`);
  if (mainFollowers.length > 0) relSegments.push(`单向关注我的粉丝/下级(${mainFollowers.map((c) => `@${c.name}`).join('、')})`);
  if (relSegments.length > 0) {
    lines.push(`- 大号人脉关系：${relSegments.join('；')}`);
  }
  if (typeof weibo.recentRelationLog === 'string' && weibo.recentRelationLog.trim()) {
    lines.push(`- 近期关注变动：${clampString(weibo.recentRelationLog, 120)}`);
  }

  const playerActivities = [];
  for (const post of posts) {
    if (post.isPlayerPost) {
      const modeTag = post.accountMode === 'alt'
        ? `用匿名小号(@${post.authorName || altHandle}，外人不知皮下是玩家)发博`
        : `用实名大号(@${post.authorName || mainHandle})发博`;
      playerActivities.push(`${modeTag}：「${clampString(post.content, 48)}」`);
    }
    if (Array.isArray(post.comments)) {
      for (const comment of post.comments) {
        if (comment.isPlayerReply) {
          const cModeTag = comment.accountMode === 'alt'
            ? `用匿名小号(@${comment.authorName || altHandle}，外人不知皮下是玩家)`
            : `用实名大号(@${comment.authorName || mainHandle})`;
          playerActivities.push(`${cModeTag}在@${post.authorName}微博下评论：「${clampString(comment.content, 40)}」`);
        }
      }
    }
    if (playerActivities.length >= 2) break;
  }

  if (playerActivities.length > 0) {
    lines.push(`- 玩家最近线上动作：${playerActivities.slice(0, 2).join('；')}`);
  }
  if (weibo.lastSummary) {
    lines.push(`- 上次舆论概况：${clampString(weibo.lastSummary, 120)}`);
  }

  return lines.slice(0, 6).join('\n');
}

export function buildTurnExtensionPrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  weiboState = null,
  includeBuiltinFormat = true,
} = {}) {
  const initialized = Boolean(weiboState?.accounts?.main?.initializedFromPersona);
  const personaSnippet = clampString(userPersona, 320, '');
  const summaryLines = buildWeiboMemorySummary(weiboState, userName);

  if (!includeBuiltinFormat) {
    return [
      `[赛博小手机 · 微博记忆同步（当前由挂载世界书接管格式规则）]`,
      `以下为线下「${charName}」可自然衔接的线上微博实时动态与互关摘要：`,
      summaryLines,
    ].join('\n');
  }

  const initInstruction = initialized
    ? '- 玩家大号已完成人设初始化，除非剧情发生重大人设/认证变更，否则不必重复输出 userProfileInit。'
    : `- 首次触发微博同步时，必须根据玩家姓名「${userName}」${personaSnippet ? `及人设「${personaSnippet}」` : '及上下文人设'}，在 JSON 中提供 userProfileInit（handle、verifyType: gold_v/red_v/blue_v/none、verifyLabel、bio、followers、following），合理推断贴合其人设身份与圈层的微博账号。`;

  return [
    `[赛博小手机 · 微博系统协议（对用户正文不可见）]`,
    `你正在与玩家「${userName}」共同演绎「${charName}」相关的剧情。线下剧情与「赛博小手机·微博」联动：`,
    `1. 静默原则：当剧情处于私密独处、普通日常寒暄且未涉及公开行程、路透、狗仔、热搜、公关、刷手机或线上互动时，严禁输出微博数据块，保持纯剧情回复。`,
    `2. 触发原则：当剧情出现公开露面、热搜词条、粉丝/营销号发酵、角色刷微博、或玩家刚刚在微博发博/评论时，请在正常正文回复的【最末尾】附带一个隐形数据块（正文里不要提及 JSON 或代码格式）：`,
    `${WEIBO_START_MARKER}`,
    `{"userProfileInit":{"handle":"","verifyType":"gold_v","verifyLabel":"","bio":"","followers":0,"following":12},"followerDeltaText":"+1.2万","hotSearches":[{"rank":1,"tag":"#话题#","heat":"260万","badge":"爆"}],"newPosts":[{"id":"p1","authorName":"昵称","authorHandle":"@id","avatarText":"娱","verifyType":"marketing","badgeText":"娱乐博主","createdAtLabel":"刚刚","topicTag":"#话题#","content":"正文","reposts":120,"commentsCount":340,"likes":1800,"comments":[{"id":"c1","authorName":"网友","badgeText":"钻粉","content":"热评","likes":230}]}],"newComments":[{"postId":"已有帖子id","id":"c2","authorName":"网友","badgeText":"CP粉","content":"回复","likes":88}],"contacts":[{"id":"ct1","name":"人物名","handle":"@id","verifyType":"gold_v","badgeText":"顶流演员","bio":"简介","relationNote":"合作搭档","followers":28000000,"relation":"mutual","accountMode":"main"}],"summary":"一句简短舆论进展"}`,
    `${WEIBO_END_MARKER}`,
    initInstruction,
    `- 当剧情出现新合作艺人、导演、工作室或双方微博互关/取关变化时，可在可选 contacts 数组中增补或更新联系人（relation 取 mutual/following/follower/none，accountMode 取 main/alt）。`,
    `3. 线上记忆反哺（线下「${charName}」若看过手机或听说舆论，可自然接住以下事实，勿生硬播报）：`,
    summaryLines,
  ].join('\n');
}

function collectPendingWeiboActivities(posts, weiboState = null, userName = '玩家') {
  const mainHandle = clampString(weiboState?.accounts?.main?.handle || userName, 40, userName);
  const altHandle = clampString(weiboState?.accounts?.alt?.handle || '吃瓜不吐籽儿_99', 40, '吃瓜不吐籽儿_99');
  const items = [];
  for (const post of Array.isArray(posts) ? posts : []) {
    if (!post || !post.id) continue;
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const hasNpcComment = comments.some((c) => c && !c.isPlayerReply);

    if (post.isPlayerPost && !hasNpcComment) {
      const pIsAlt = post.accountMode === 'alt';
      const pNick = clampString(post.authorName || (pIsAlt ? altHandle : mainHandle), 40, pIsAlt ? altHandle : mainHandle);
      const modeTag = pIsAlt
        ? `发言账号=匿名小号 alt (@${pNick}，陌生路人马甲，角色与网友绝不知皮下是「${userName}」，严禁掉马认亲)`
        : `发言账号=实名大号 main (@${pNick}，玩家「${userName}」本人公开账号)`;
      const topicPart = post.topicTag ? ` ${post.topicTag}` : '';
      items.push(
        `- [待回应新微博 | postId=${post.id} | ${modeTag}]${topicPart}：「${clampString(post.content, 88)}」`
      );
    }

    const trailingPlayerComments = [];
    for (let i = comments.length - 1; i >= 0; i -= 1) {
      const c = comments[i];
      if (!c) continue;
      if (c.isPlayerReply) {
        trailingPlayerComments.unshift(c);
      } else {
        break;
      }
    }
    for (const c of trailingPlayerComments) {
      const cIsAlt = c.accountMode === 'alt';
      const cNick = clampString(c.authorName || (cIsAlt ? altHandle : mainHandle), 40, cIsAlt ? altHandle : mainHandle);
      const cAccountSpec = cIsAlt
        ? `发言账号=匿名小号 alt (@${cNick}，陌生路人马甲，博主/角色/网友绝对不知皮下是「${userName}」，回复只能 @${cNick} 按普通陌生网友接话，严禁喊真名「${userName}」、严禁 @${mainHandle} 或掉马认亲)`
        : `发言账号=实名大号 main (@${cNick}，玩家「${userName}」本人公开下场，熟人可直接认出并用 @${cNick} 互动)`;
      const parentComment = c.replyToCommentId
        ? comments.find((item) => item && item.id === c.replyToCommentId) || null
        : null;
      const replyAuthor = clampString(c.replyToAuthor || parentComment?.authorName || '', 40, '');
      const replyQuote = clampString(parentComment?.content || c.replyToSnippet || '', 64, '');
      if (replyAuthor) {
        items.push(
          `- [待回应楼中楼回复 | postId=${post.id} | ${cAccountSpec} | 原帖=@${post.authorName} | 被回复原评=@${replyAuthor}${replyQuote ? `「${replyQuote}」` : ''}] 评论内容：「${clampString(c.content, 88)}」`
        );
      } else {
        items.push(
          `- [待回应新评论 | postId=${post.id} | ${cAccountSpec} | 原帖=@${post.authorName}] 评论内容：「${clampString(c.content, 72)}」`
        );
      }
    }

    if (items.length >= 6) break;
  }
  return items.slice(0, 6);
}

export function buildWeiboAccountRegistryBlock(weiboState, userName = '玩家') {
  const weibo = isPlainObject(weiboState) ? weiboState : {};
  const mainContacts = Array.isArray(weibo.contacts?.main) ? weibo.contacts.main : [];
  const altContacts = Array.isArray(weibo.contacts?.alt) ? weibo.contacts.alt : [];
  const posts = Array.isArray(weibo.posts) ? weibo.posts : [];

  const vLabelMap = { gold_v: '金V', blue_v: '蓝V', red_v: '红V', marketing: '资讯号' };
  const fmtContactChip = (c) => {
    const h = c.handle && c.handle.toLowerCase() !== `@${String(c.name || '').replace(/\s+/g, '').toLowerCase()}`
      ? `(${c.handle})`
      : '';
    const vTag = vLabelMap[c.verifyType] || '';
    const badge = clampString(c.badgeText || '', 18, '');
    const meta = [vTag, badge].filter(Boolean).join(':');
    return `${c.name}${h}${meta ? `[${meta}]` : ''}`;
  };

  const lines = [];
  const seenStems = new Set();
  const markSeen = (name) => {
    const stem = canonicalWeiboEntityStem(name);
    if (stem) seenStems.add(stem);
  };
  markSeen(userName);
  if (weibo.accounts?.main?.handle) markSeen(weibo.accounts.main.handle);
  if (weibo.accounts?.alt?.handle) markSeen(weibo.accounts.alt.handle);

  const mainMutual = [];
  const mainFollowing = [];
  const mainFollower = [];
  for (const c of mainContacts) {
    if (!c || !c.name) continue;
    markSeen(c.name);
    const chip = fmtContactChip(c);
    if (c.relation === 'mutual') mainMutual.push(chip);
    else if (c.relation === 'following') mainFollowing.push(chip);
    else if (c.relation === 'follower') mainFollower.push(chip);
  }

  if (mainMutual.length > 0 || mainFollowing.length > 0 || mainFollower.length > 0) {
    lines.push('1. 玩家公开大号（main）当前完整关注与互关状态：');
    if (mainMutual.length > 0) lines.push(`   - ⇄ 互相关注（${mainMutual.length}）：${mainMutual.slice(0, 60).join('、')}`);
    if (mainFollowing.length > 0) lines.push(`   - → 大号单向关注（${mainFollowing.length}）：${mainFollowing.slice(0, 50).join('、')}`);
    if (mainFollower.length > 0) lines.push(`   - ← 单向关注大号的粉丝/下属（${mainFollower.length}）：${mainFollower.slice(0, 40).join('、')}`);
  }

  const altFollowed = [];
  for (const c of altContacts) {
    if (!c || !c.name || (c.relation !== 'mutual' && c.relation !== 'following')) continue;
    markSeen(c.name);
    altFollowed.push(`${fmtContactChip(c)}(${c.relation === 'mutual' ? '小号互关' : '小号单关'})`);
  }
  if (altFollowed.length > 0) {
    lines.push(`2. 玩家匿名小号（alt）关注列表：${altFollowed.slice(0, 40).join('、')}`);
  }

  // Extract historical post authors (especially blue_v / gold_v / red_v / recurring bloggers) not already in contacts
  const extraVerifiedOrgs = [];
  const extraOtherAuthors = [];
  for (const p of posts) {
    if (!p || p.isPlayerPost || !p.authorName) continue;
    const stem = canonicalWeiboEntityStem(p.authorName);
    if (!stem || seenStems.has(stem)) continue;
    seenStems.add(stem);
    const vTag = vLabelMap[p.verifyType] || '';
    const badge = clampString(p.badgeText || '', 18, '');
    const h = p.authorHandle && p.authorHandle.toLowerCase() !== `@${String(p.authorName || '').replace(/\s+/g, '').toLowerCase()}`
      ? `(${p.authorHandle})`
      : '';
    const meta = [vTag, badge].filter(Boolean).join(':');
    const chip = `${p.authorName}${h}${meta ? `[${meta}]` : ''}`;
    if (p.verifyType === 'blue_v' || p.verifyType === 'gold_v' || p.verifyType === 'red_v') {
      extraVerifiedOrgs.push(chip);
    } else {
      extraOtherAuthors.push(chip);
    }
  }
  const extraCombined = [...extraVerifiedOrgs.slice(0, 25), ...extraOtherAuthors.slice(0, 15)];
  if (extraCombined.length > 0) {
    lines.push(`${lines.length > 0 ? (altFollowed.length > 0 ? '3' : '2') : '1'}. 本局历史微博已建档其他账号（曾发过博但未列入上方关注表）：${extraCombined.join('、')}`);
  }

  if (lines.length === 0) {
    return '【微博机构蓝V大名自然感提示】：企业、集团、工作室、高校、媒体或公共机构的官方蓝V（blue_v），微博显示昵称请贴合现实习惯自然取名（多数直接使用简洁品牌/机构本名或通称，如「寰宇重工」「清华大学」「林深工作室」「江城发布」，由 blue_v 蓝标与认证头衔说明身份，避免千篇一律在每个大名后面机械套“XX官方微博 / XX官方账号”模板；英文/拼音 @账号 ID 按各主体习惯自由拟定即可）。';
  }

  return [
    '【本局已建档微博账号唯一名录 & 关注关系全貌（防重名分身最高铁律）】',
    ...lines,
    '⚠️ 账号复用与蓝V原生命名铁律：',
    '① 凡上方名录中已存在的人物、企业、工作室或公共机构，再次发博、被艾特或下场评论时，必须【100% 逐字复用其既有微博昵称与 @账号】，严禁给同一人或同一家机构换名字、加减后缀或另编第二个新账号！',
    '② 机构蓝V显示昵称拒绝千篇一律模板化：新登场的企业、集团、工作室、院校、媒体或公共机构蓝V（blue_v），微博显示大名优先使用自然简洁的品牌/机构本名或通称（靠 blue_v 蓝标与认证头衔承载官方身份，避免每个机构大名末尾都机械拼接“官方微博 / 官方账号”）；@账号 ID 按现实习惯自由取名，不做硬性格式限制。',
  ].join('\n');
}

export function buildStandaloneSquarePrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  weiboState = null,
  topicTag = '',
  feedScope = 'square',
  playerAction = null,
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const initialized = Boolean(weiboState?.accounts?.main?.initializedFromPersona);
  const personaSnippet = clampString(userPersona, 360, '');
  const summaryLines = buildWeiboMemorySummary(weiboState, userName);
  const existingPosts = Array.isArray(weiboState?.posts) ? weiboState.posts : [];
  const pendingWeiboItems = !playerAction ? collectPendingWeiboActivities(existingPosts, weiboState, userName) : [];

  const recentSnippet = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = clampString(msg?.name || (msg?.is_user ? userName : charName), 24, '对话');
      const body = stripWeiboBlockForDisplay(String(msg?.mes || '')).slice(0, 260);
      return `${speaker}：${body}`;
    })
    .filter(Boolean)
    .join('\n');

  const prevHotTags = Array.isArray(weiboState?.hotSearches) && weiboState.hotSearches.length > 0
    ? weiboState.hotSearches.slice(0, 8).map((h) => h.tag).filter(Boolean).join('、')
    : '';
  const existingPostHints = existingPosts.length > 0
    ? [
        '【上一轮刚刷出过的微博 · 防撞车黑名单（严禁重复相同事件切入点、雷同段子或原样复读上轮热搜词，本轮必须推进新动态或换全新人物/官方账号视角！）】',
        ...existingPosts
          .slice(0, 7)
          .map((p) => `- [id=${p.id}] @${p.authorName}${p.badgeText ? `(${p.badgeText})` : ''}${p.topicTag ? ` ${p.topicTag}` : ''}：${clampString(p.content, 84)}`),
        prevHotTags ? `- 上轮已出热搜（本轮请换新词条或推进后续演化）：${prevHotTags}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const systemParts = [
    '你是「赛博小手机 · 微博」后台舆论生成引擎。',
    '只输出一个 <weibo>...</weibo> 纯文本数据块，严禁输出 JSON、代码块围栏、多余解释或剧情旁白。',
    '块内采用极简「按行竖线 | 分隔」格式（无需转义引号，正文放在每行最后一列；单条正文内换行用 \\n，每条评论与楼中楼追评必须各自独立占一行）：',
  ];
  if (includeBuiltinFormat) {
    systemParts.push(
      '<weibo>',
      'profile|微博昵称|none或blue_v或red_v或gold_v|认证头衔|按真实体量填粉丝数(如96或45万或6800万)|关注数|个人简介（仅首次初始化大号时输出一行）',
      'delta|+1.2万',
      'hot|1|#具体热搜词条#|518万|爆',
      'hot|2|#另一条热搜词条#|320万|热',
      'summary|一句简短舆论风向速报',
      'post|p1|博主昵称|marketing|圈层博主|刚刚|120,340,1800|#具体热搜词条# 微博正文内容（直接写自然口语与引号）',
      'comment|p1|网友昵称|路人|230|热评内容',
      'comment|p1|远山重工|官方蓝V|142|回复 @网友昵称：蓝V小编控评、博主翻牌或网友楼中楼互怼（机构蓝V直接写简洁品牌/机构本名，勿加“官方微博/官方账号”尾缀）',
      'comment|已有帖子id|网友昵称|网友|88|追加到已有帖子下的回复',
      'contact|人物或机构名|@账号|认证|认证头衔|贴合社会体量的粉丝数(如120或85万或5200万或1.1亿)|mutual或following或follower|main或alt|关系备注|人物简介（同步人脉或新关注对象登场时输出）',
      '</weibo>',
      '字段约定：',
      '1. hot 行第 2 列必须是完整热搜词条（如 #金港赛道破纪录#），第 4 列才是 爆/沸/热/新（无标可留空），严禁把 "爆/沸/热/新" 填进词条列！',
      '2. post 行认证可选 gold_v / red_v / blue_v / marketing / fan / passerby；第 6 列「转,评,赞」用英文逗号写三个数字（如 120,340,1800）。',
      '3. 微博是华语公共社交主场：华语角色、本土网友及面向国内受众营业的官方蓝V一律使用地道中文发博与评论；仅当明确设定为不通中文的外国角色或海外原声账号确需发外语微博/外语评论时，必须在该条末尾紧跟一对 ⟡地道中文译文⟡，严禁输出不带中文翻译的纯英文微博！纯文本勿用 HTML；带空格的双词全名艾特（如 @Eunice Winslow）代表同一个人，切勿拆成陌生人！',
      '4. 无论是普通热评、网友互怼、博主回复还是官方蓝V控评，每一条都必须单独另起一行完整写成 comment|对应postId|回复人昵称|头衔|赞数|回复 @某人：内容 —— 严禁省略开头的 comment|postId| 直接裸写“昵称|赞数|回复:...”，严禁插入评论ID/父评ID列，也严禁用 \\n 把追评拼在上一条评论末尾！'
    );
  }
  if (worldbookText && String(worldbookText).trim()) {
    systemParts.push(`\n【挂载的微博世界书设定】\n${String(worldbookText).trim()}`);
  }
  const systemContent = systemParts.join('\n');

  const taskLines = [];
  if (playerAction && isPlainObject(playerAction)) {
    if (playerAction.type === 'post') {
      const accLabel = playerAction.accountMode === 'alt' ? '匿名吃瓜小号' : '实名大号';
      taskLines.push(
        `【本次触发：玩家刚用${accLabel}发了一条新微博】`,
        `帖子 ID：${playerAction.postId || ''}`,
        `话题：${playerAction.topicTag || '无'}`,
        `内容：${clampString(playerAction.content, 300)}`,
        `请输出 3–5 条 comment|${playerAction.postId || 'latest'}|网友昵称|粉籍|赞数|评论内容，如引发讨论可补充 1–2 条衍生 post 行、更新 hot 热搜行与 delta 行（若为匿名小号则不要轻易掉马，大号则按内容触发涨粉/争议）。`
      );
    } else if (playerAction.type === 'comment') {
      const isAlt = playerAction.accountMode === 'alt';
      const mainAccObj = weiboState?.accounts?.main;
      const altAccObj = weiboState?.accounts?.alt;
      const accObj = isAlt ? altAccObj : mainAccObj;
      const effectiveNick = clampString(
        accObj?.handle || (isAlt ? '吃瓜不吐籽儿_99' : userName),
        48,
        isAlt ? '吃瓜不吐籽儿_99' : userName
      );
      const mainNick = clampString(mainAccObj?.handle || userName, 48, userName);
      const accHandle = `@${effectiveNick}`;
      const accLabel = isAlt
        ? `匿名吃瓜小号 alt（${accHandle}）`
        : `本人公开实名大号 main（${accHandle}）`;
      const identityGuardLine = isAlt
        ? `【大小号皮下隔离铁律（当前发言为匿名小号 alt = ${accHandle}）】：在原博主、核心角色与所有围观网友眼中，发评人只是一个完全陌生的普通路人账号 ${accHandle}！任何人绝对不知道皮下是玩家「${userName}」——生成回复时只能针对评论字面内容接话并回复 ${accHandle}，严禁喊玩家真名「${userName}」、严禁 @${mainNick}、严禁用熟人/伴侣/上下级私交语气认亲或暗戳戳掉马！`
        : `【实名大号公开互动说明（当前发言为本人大号 main = ${accHandle}）】：此评论由玩家「${userName}」公开大号发出，认识玩家的熟人角色、官方蓝V或知情网友可直接认出玩家身份并用 ${accHandle} 自然互动。`;
      const matchedPost = existingPosts.find((p) => p && p.id === playerAction.postId) || null;
      const fullPostText = matchedPost
        ? `@${matchedPost.authorName}${matchedPost.badgeText ? `（${matchedPost.badgeText}）` : ''}${matchedPost.topicTag ? ` ${matchedPost.topicTag}` : ''}：${clampString(matchedPost.content, 1600)}`
        : clampString(playerAction.targetPostSnippet || '', 1600);
      const allPostComments = Array.isArray(matchedPost?.comments) ? matchedPost.comments : [];
      const priorComments = allPostComments.length > 0 && allPostComments[allPostComments.length - 1]?.isPlayerReply
        ? allPostComments.slice(0, -1)
        : allPostComments;
      const existingCommentsText = priorComments.length > 0
        ? priorComments
            .slice(-10)
            .map((c) => {
              if (c.isPlayerReply) {
                const cRoleNote = c.accountMode === 'alt'
                  ? '注：玩家匿名路人小号 alt，外人不知皮下是玩家'
                  : '注：玩家本人公开大号 main';
                return `- ${c.authorName}（${cRoleNote}） [赞${c.likes ?? 0}]：${clampString(c.content, 180)}`;
              }
              const label = c.badgeText || c.authorLabel || '';
              return `- ${c.authorName}${label ? `（${label}）` : ''} [赞${c.likes ?? 0}]：${clampString(c.content, 180)}`;
            })
            .join('\n')
        : '';

      const latestPlayerComment = allPostComments.length > 0 && allPostComments[allPostComments.length - 1]?.isPlayerReply
        ? allPostComments[allPostComments.length - 1]
        : null;
      const effectiveReplyId = playerAction.replyToCommentId || latestPlayerComment?.replyToCommentId || '';
      const repliedComment = effectiveReplyId
        ? allPostComments.find((c) => c && c.id === effectiveReplyId) || null
        : null;
      const targetReplyAuthor = clampString(
        repliedComment?.authorName || playerAction.replyToAuthor || latestPlayerComment?.replyToAuthor || '',
        48,
        ''
      );
      const targetReplyBadge = clampString(repliedComment?.badgeText || repliedComment?.authorLabel || '', 24, '');
      const targetReplyBody = clampString(
        repliedComment?.content || playerAction.replyToContent || latestPlayerComment?.replyToSnippet || '',
        500,
        ''
      );

      if (targetReplyAuthor) {
        taskLines.push(
          `【本次触发：玩家刚用${accLabel}在微博 ${playerAction.postId || ''} 下定点回复了 @${targetReplyAuthor} 的评论】`,
          identityGuardLine,
          `原博完整内容：${fullPostText}`,
          existingCommentsText ? `评论区已有热评上下文（增量追加，请勿重复）：\n${existingCommentsText}` : '',
          targetReplyBody
            ? `玩家定点回复的目标原评：@${targetReplyAuthor}${targetReplyBadge ? `（${targetReplyBadge}）` : ''}：「${targetReplyBody}」`
            : `玩家定点回复的目标评论者：@${targetReplyAuthor}`,
          `该账号（${accHandle}）刚发出的楼中楼回复：${clampString(playerAction.content, 600)}`,
          `请优先让被回复的 @${targetReplyAuthor} 本人（贴合其身份与上一句口吻）接话回应 ${accHandle}，并搭配 1–3 条原博主、官方蓝V或围观网友的楼中楼互动（共 2–4 条），每条回复各自独立成行输出 comment|${playerAction.postId || 'latest'}|回复人昵称|粉籍或头衔|赞数|回复 @被回复人：互动内容（严禁省略 comment|${playerAction.postId || 'latest'}| 前缀！），以及一行舆论 summary|...。`
        );
      } else {
        taskLines.push(
          `【本次触发：玩家刚用${accLabel}在微博 ${playerAction.postId || ''} 下发表评论】`,
          identityGuardLine,
          `原博完整内容：${fullPostText}`,
          existingCommentsText ? `评论区已有热评上下文（增量追加，请勿重复）：\n${existingCommentsText}` : '',
          `该账号（${accHandle}）刚发出的评论：${clampString(playerAction.content, 600)}`,
          `请紧扣原博与该条评论（可含博主本人、官方蓝V或网友回复 ${accHandle}），每条回复各自独立成行增量输出 2–4 条 comment|${playerAction.postId || 'latest'}|网友或博主昵称|粉籍或官方蓝V|赞数|互动回复（严禁省略 comment|${playerAction.postId || 'latest'}| 前缀！），以及一行舆论 summary|...。`
        );
      }
    } else if (playerAction.type === 'relation_change') {
      const isAlt = playerAction.accountMode === 'alt';
      const accLabel = isAlt ? '匿名吃瓜小号' : '实名大号';
      const targetName = clampString(playerAction.contactName, 48, '对方');
      const prevRel = playerAction.prevRelation || 'none';
      const nextRel = playerAction.nextRelation || 'none';
      taskLines.push(
        `【本次触发：玩家刚用${accLabel}调整了对 @${targetName} 的微博关注关系（${prevRel} → ${nextRel}）】`,
        isAlt
          ? '这是匿名小号的操作：请生成贴合该小号冲浪圈层的轻松反应（如悄悄关注、同好互关或手滑取关的调侃，绝不要让匿名小号无故掉马），包含 1–2 条 post/comment 行及简洁 summary。'
          : '这是实名大号的公开变动：请结合玩家与对方的真实社会身份与公众能见度（素人熟人圈互动 / 行业圈层关注 / 公众人物舆论发酵）生成贴合圈层的 1–3 条 post 与 comment，并按需更新 hot、delta 与 summary。'
      );
    } else if (playerAction.type === 'sync_contacts') {
      const targetMode = playerAction.accountMode === 'alt' ? 'alt' : 'main';
      const existingList = Array.isArray(weiboState?.contacts?.[targetMode]) ? weiboState.contacts[targetMode] : [];
      const existingPreview = existingList.length > 0
        ? `当前列表已收录（${existingList.length}）：${existingList.map((c) => `${c.name}(${c.relation}/${c.followers || 0}粉)`).join('、')}`
        : '当前列表暂未收录微博人脉。';
      taskLines.push(
        `【本次触发：玩家点击同步「${targetMode === 'alt' ? '匿名吃瓜小号 (alt)' : '本人公开大号 (main)'}」的微博关注与人脉关系图谱】`,
        existingPreview,
        targetMode === 'alt'
          ? '请全面梳理角色卡、世界书、通讯录与近期剧情，输出所有契合该【匿名吃瓜小号】冲浪逻辑的 contact|姓名或机构名|@账号|认证|头衔|真实体量粉丝数|关系(mutual/following/follower)|alt|关系备注|简介（不设 4–6 条人为上限，凡有合理关注或同好互动基础的对象应出尽出，无关联路人绝不硬凑！注意：匿名小号皮下无人知晓，除极少数知情死党小号可为 mutual 外，悄悄关注熟人大号、核心角色、所属机构官微或行业大V一律必须填 following 单关！），并附一行 summary|...。'
          : '请全面梳理角色卡、世界书、通讯录与近期剧情，输出所有与玩家【公开实名大号】存在真实人际交集、组织隶属或合理关注逻辑的 contact|姓名或机构名|@账号|认证|头衔|真实体量粉丝数|关系(mutual/following/follower)|main|关系备注|简介（不设 4–6 条人为上限，应出尽出、宁缺毋滥；若上方已有记录的粉丝体量或单/互关方向失真，请一并输出修正行覆盖！严格校验：①粉丝量须匹配社会体量——跨国巨头/核心公共机构/顶流为千万至上亿级，名企/主流媒体/知名人物为数百万至两千万级，垂类专家/院所高管为十余万至数百万级，普通个体主号仅几十至上千粉；②关系方向须匹配现实礼节与地位——亲友伴侣与平等熟人为 mutual，直属下级/下辖部门或自家集团工作室官微面对上位者主号必回关为 mutual 或主动关注为 follower，无私交的公众大V/外部大机构为 following，单向追随玩家的下属/追求者/普通粉丝为 follower），并附一行 summary|...。'
      );
    }
  } else if (topicTag) {
    taskLines.push(
      `【本次触发：玩家点击深挖热搜话题 ${normalizeTopicTag(topicTag)}】`,
      '请围绕该热搜词条生成 4–6 条不同切面视角（可含相关公司/机构官方蓝V blue_v 通稿或回应、业内大V、当事熟人与吃瓜路人）的 post 行（每条紧跟 3–4 行冲突感鲜明的 comment 热评；官博或博主楼中楼回复同样必须独立成行写 comment|对应postId|昵称|头衔|赞数|回复 @某人：内容），并更新 8–10 行 hot 热搜榜与 summary。'
    );
  } else if (feedScope === 'following') {
    const activeMode = weiboState?.activeAccount === 'alt' ? 'alt' : 'main';
    const modeTitle = activeMode === 'alt' ? '匿名吃瓜小号' : '本人实名大号';
    const rawContacts = Array.isArray(weiboState?.contacts?.[activeMode]) ? weiboState.contacts[activeMode] : [];
    const followedContacts = rawContacts.filter((c) => c && (c.relation === 'mutual' || c.relation === 'following'));
    const followedSummary = followedContacts.length > 0
      ? followedContacts
          .slice(0, 48)
          .map((c) => `@${c.name}${c.badgeText ? `（${c.badgeText}·${c.relation === 'mutual' ? '互关' : '单关'}）` : `（${c.relation === 'mutual' ? '互关' : '单关'}）`}`)
          .join('、')
      : `@${charName} 及身边核心熟人、相关组织/企业官方蓝V`;
    taskLines.push(
      `【本次触发：玩家切到微博「关注」页，专门刷新「${modeTitle}」的关注流动态！】`,
      `当前账号已关注/互关名单：${followedSummary}`,
      `请专门生成 5–7 条全部出自上述【已关注人物 / 核心角色 / 玩家关注的关联企业或公共机构官方蓝V（blue_v）】的最新 post 动态（每条紧跟 3–4 行熟人互动或员工/网友整活 comment 评论，所有楼中楼或官博回复均须独立成行以 comment|对应postId| 开头；严禁混入未关注的陌生营销号废帖！若本轮新登场尚未在上方名单中的发博熟人或官方蓝V，请务必同步附一行经过体量与关系方向推演的 contact|姓名|@账号|认证|头衔|真实体量粉丝数|${activeMode === 'alt' ? 'following或极少数知情死党mutual' : 'mutual或following（实名大号对熟人、直属下级及自家/下辖机构官微须为mutual互关，对无私交外部大V才填following单关）'}|${activeMode}|关系备注|简介），并顺带更新 hot 热搜与 summary。`
    );
  } else {
    taskLines.push(
      '【本次触发：玩家刷新微博广场】',
      `请结合上下文与当前微博状态，输出 8–10 行鲜活的 hot 热搜词条、一行 summary 风向速报，以及 5–7 条新鲜多元的 post 动态（每条紧跟 3–4 行活人感强烈的 comment 热评；除角色/熟人与圈层博主外，可自然穿插 1 条贴合世界观的【官方蓝V（blue_v）企业/集团/事务所/战队/院校/公共机构账号】（若上方已建档名录已有相关机构号必须原名复用；新登场机构显示大名贴合现实习惯直接用简洁品牌或机构本名，避免千篇一律在每个大名末尾尬拼“官方微博/官方账号”！）一本正经发项目通稿或工作动态，搭配评论区员工吐槽、网友追问八卦与蓝V小编控评的反差互动——蓝V或楼中楼回复同样必须独立成行写 comment|对应postId|机构或回复人昵称|官方蓝V|赞数|回复 @某人：内容！）。`
    );
  }

  if (pendingWeiboItems.length > 0) {
    taskLines.push(
      '【玩家刚发出的待回应动态/评论（请一并生成自然互动与回复）】',
      ...pendingWeiboItems,
      '请逐条核对各自标注的「发言账号=匿名小号 alt / 实名大号 main」，务必用 comment|对应postId|网友或角色昵称|头衔|赞数|回复内容 针对上述 postId 补充自然回复，同时正常刷出新动态与热搜！最高铁律：凡标注为【匿名小号 alt】的发博或评论，原博主、核心角色与围观网友只看得见该小号路人网名，绝对不知皮下是玩家本人——回复该条时只能 @该小号网名 按陌生网友接话，严禁喊玩家真名、严禁 @玩家大号 或按熟人私交接话掉马！'
    );
  }

  const incompleteWeiboContacts = [];
  for (const modeKey of ['main', 'alt']) {
    const cList = Array.isArray(weiboState?.contacts?.[modeKey]) ? weiboState.contacts[modeKey] : [];
    for (const c of cList) {
      if (!c || !c.name) continue;
      const defaultHandle = `@${String(c.name).replace(/\s+/g, '')}`.toLowerCase();
      const hasDummyHandle = !c.handle || String(c.handle).trim().toLowerCase() === defaultHandle || Boolean(c.handleAuto);
      const isIncomplete = !c.bio || !c.badgeText || (!c.relationNote && (!c.followers || c.followers <= 0)) || hasDummyHandle;
      if (isIncomplete) {
        incompleteWeiboContacts.push({ c, modeKey, hasDummyHandle });
      }
    }
  }
  if (incompleteWeiboContacts.length > 0) {
    taskLines.push(
      '【待自动补全的手动关注空白档案（玩家仅输入了名字关注以下人物，请在本轮 <weibo> 中顺带输出对应的 contact|原名|@个性化英文或拼音账号|认证(gold_v/blue_v/red_v/none)|认证头衔|粉丝数|原关系|账号模式(main或alt)|关系备注|鲜活个人简介 将空白资料一次补齐！）】：',
      ...incompleteWeiboContacts.slice(0, 30).map(
        ({ c, modeKey }) => `- ${c.name}（所属列表：${modeKey}，保持关系：${c.relation || 'following'}）`
      )
    );
  }

  if (!initialized) {
    taskLines.push(
      `【必填初始化】：玩家大号尚未初始化，请务必根据玩家「${userName}」${personaSnippet ? `的人设「${personaSnippet}」` : ''}真实社会层级与公众知名度，输出一行 profile|微博昵称|认证(普通个体填none，公众名人/权威大V/机构填red_v或gold_v或blue_v)|认证头衔(普通人可留空)|贴合真实身份体量的粉丝数(普通人几十至上千，大V/高位公众人物按实际层级填数十万至数千万+)|关注数|个人简介。`
    );
  }

  const accountRegistryBlock = buildWeiboAccountRegistryBlock(weiboState, userName);
  const userContent = [
    `核心角色：${charName}；玩家：${userName}`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前微博状态摘要：\n${summaryLines}`,
    accountRegistryBlock,
    existingPostHints,
    recentSnippet ? `近期线下剧情片段：\n${recentSnippet}` : '',
    taskLines.join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userContent },
  ];
}
