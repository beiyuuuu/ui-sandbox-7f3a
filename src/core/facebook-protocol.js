import { splitMultiPairBilingualText } from './bilingual.js';
export const FACEBOOK_COMMANDS = Object.freeze({
  refresh: '刷新Facebook',
  feed: '查看Facebook首页',
  profile: '查看Facebook主页',
  post: '查看Facebook帖子',
  publish: 'Facebook发帖',
  comment: 'Facebook评论',
  relation: 'Facebook好友操作',
});

export const FACEBOOK_OUTPUT_INSTRUCTION =
  'FB_OUTPUT 沿用预设完成思考和正文。可见正文必须附上完整的 <facebook> 数据块，按本轮格式行写变化。确实无变化时交付 <facebook></facebook>。';

const FRIENDS = ['none', 'incoming', 'outgoing', 'friends'];
const PROFILE_FIELDS = [
  'name',
  'bio',
  'avatar',
  'cover',
  'work',
  'location',
  'education',
  'links',
  'contact',
  'friends',
];
const FIELD_SETS = {
  post: ['id', 'author', 'time', 'audience', 'image', 'alt', 'music', 'people', 'location', 'feeling', 'likes', 'shares', 'text'],
  comment: ['id', 'post', 'parent', 'author', 'time', 'image', 'likes', 'badge', 'text'],
  story: ['id', 'author', 'time', 'image', 'alt', 'text'],
  profile: ['person', ...PROFILE_FIELDS],
  'profile-update': ['person', ...PROFILE_FIELDS],
  'relation-update': ['person', 'friend', 'following'],
  event: ['type', 'actor', 'target'],
};
const ALLOWED = {
  refresh: Object.keys(FIELD_SETS).filter((kind) => kind !== 'comment'),
  feed: ['post', 'story', 'profile', 'event'],
  profile: ['post', 'story', 'profile', 'event'],
  post: ['comment', 'profile', 'event'],
  publish: ['comment', 'profile', 'event'],
  comment: ['comment', 'profile', 'event'],
  relation: ['relation-update', 'profile', 'event'],
  demo: Object.keys(FIELD_SETS),
};

const VALID_POST_REACTIONS = new Set(['like', 'love', 'care', 'angry', 'sad', 'wow', 'haha']);
const VALID_COMMENT_REACTIONS = new Set(['like', 'dislike']);
const CACHE_FIELDS = {
  profiles: [
    ['name', 'Name', 'text', 220],
    ['bio', 'Bio', 'long', 1200],
    ['avatar', 'Avatar URL', 'url', 2048],
    ['cover', 'Cover URL', 'url', 2048],
    ['location', 'Location', 'text', 220],
    ['work', 'Work', 'text', 220],
    ['education', 'Education', 'long', 1200],
    ['links', 'Links', 'long', 1200],
    ['contact', 'Contact info', 'long', 1200],
    ['friends', 'Friends summary', 'text', 220],
  ],
  posts: [
    ['text', 'Post text', 'long', 12000],
    ['images', 'Image URLs (one per line)', 'urls'],
    ['audience', 'Audience', ['public', 'friends']],
    ['time', 'Time', 'text', 80],
    ['music', 'Music', 'text', 240],
    ['taggedPeople', 'Tagged people', 'text', 240],
    ['location', 'Location', 'text', 240],
    ['feeling', 'Feeling', 'text', 120],
    ['likes', 'Likes', 'number'],
    ['shares', 'Shares', 'number'],
  ],
  comments: [
    ['text', 'Comment text', 'long', 6000],
    ['originalText', 'Original text', 'long', 6000],
    ['image', 'Image URL', 'url', 2048],
    ['time', 'Time', 'text', 80],
    ['badge', 'Badge', 'text', 60],
    ['likes', 'Likes', 'number'],
  ],
  stories: [
    ['text', 'Story text', 'long', 1000],
    ['image', 'Image URL', 'url', 2048],
    ['time', 'Time', 'text', 80],
    ['viewed', 'Viewed', 'checkbox'],
  ],
  notifications: [
    ['text', 'Notification text', 'long', 1000],
    ['time', 'Time', 'text', 80],
    ['read', 'Read', 'checkbox'],
  ],
};

const TAG_REGEX = /<facebook>([\s\S]*?)<\/facebook>/gi;
const INLINE_REASONING_REGEX =
  /(<facebook>(?:(?!<\/?facebook>)[\s\S])*<\/facebook>)|<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\2[ \t]*>|$)/gi;
const DISPLAY_STRIP_REGEX =
  /(<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\2[ \t]*>|$))|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<facebook>(?:(?!<\/?facebook>)[\s\S])*<\/facebook>(?:[ \t]*\r?\n[ \t]*```)?|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<facebook>[\s\S]*$/gi;
const EXCLUDED_CHARS = /[\x00-\x08\x0b-\x1f\x7f]/g;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function fail(message) {
  throw new Error(message);
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

const FB_REDUNDANT_CN_ORG_RE =
  /^(.{2,}(?:集团|公司|企业|控股|重工|科技|实业|传媒|影业|娱乐|资本|银行|证券|基金|工作室|事务所|律所|实验室|研究院|研究所|大学|学院|中学|附中|医院|博物院|博物馆|美术馆|大剧院|剧院|电视台|日报|晚报|周刊|战队|俱乐部|协会|学会|委员会|基金会|中心))(?:的)?(?:官方主页|官方Facebook|官方FB|官方账号|官方帐号|官方微博|官方号|官微|官博)$/i;
const FB_REDUNDANT_EN_ORG_RE =
  /^(.{2,}\b(?:Group|Corp|Corporation|Inc\.?|Ltd\.?|Holdings|Capital|Bank|Studio|Studios|University|College|Hospital|Museum|Institute|Association|Foundation|Labs?|Gaming|Esports|Media|News|Times|Post|Motors|Airlines|Pictures|Entertainment|Robotics|Tech|Systems))\s+(?:Official\s+(?:Facebook|FB|Page|Account)|Facebook\s+Page|Official\s+Page|Official\s+Account)$/i;
const FB_GENERIC_OFFICIAL_TAIL_RE =
  /(?:(?:的)?(?:官方主页|官方Facebook|官方FB|官方账号|官方帐号|官方微博|官方号|官微|官博)|\s+official\s+(?:facebook|fb|page|account))$/i;

function cleanFacebookDisplayName(rawName) {
  const s = clean(rawName, 220);
  if (!s) return '';
  const m1 = s.match(FB_REDUNDANT_CN_ORG_RE);
  if (m1 && m1[1]) return m1[1].trim();
  const m2 = s.match(FB_REDUNDANT_EN_ORG_RE);
  if (m2 && m2[1]) return m2[1].trim();
  return s;
}

function canonicalFacebookStem(rawName) {
  const base = cleanFacebookDisplayName(rawName).normalize('NFKC').trim();
  if (!base) return '';
  const stripped = base.replace(FB_GENERIC_OFFICIAL_TAIL_RE, '').trim();
  const candidate = stripped.length >= 2 ? stripped : base;
  return candidate.toLowerCase().replace(/[\s_.\-·•()（）【】[\]]/g, '');
}

function nameKey(name) {
  return cleanFacebookDisplayName(name).normalize('NFKC').trim().toLowerCase();
}

function clean(value, limit = 160) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(EXCLUDED_CHARS, '').trim().slice(0, limit);
}

function parseFacebookSocialCount(rawVal) {
  if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
    return Math.round(rawVal);
  }
  if (typeof rawVal !== 'string') return null;
  const cleaned = rawVal
    .replace(/[,，\s]+/g, '')
    .replace(/^(?:约|大概|超|超过|近|~|≈)+/, '')
    .replace(/\++$/, '')
    .replace(/(?:人|赞|点赞|分享|转发|评论|likes?|shares?|reactions?|comments?)\+*$/i, '')
    .replace(/\++$/, '')
    .trim();
  if (!cleaned) return null;

  const signOf = (s) => (String(s).startsWith('-') ? -1 : 1);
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

  const unitRules = [
    [/^([+-]?\d+(?:\.\d+)?)(?:十亿|[bB])$/, 1e9],
    [/^([+-]?\d+(?:\.\d+)?)亿$/, 1e8],
    [/^([+-]?\d+(?:\.\d+)?)千万$/, 1e7],
    [/^([+-]?\d+(?:\.\d+)?)(?:百万|[mM])$/, 1e6],
    [/^([+-]?\d+(?:\.\d+)?)(?:万|[wW])$/, 1e4],
    [/^([+-]?\d+(?:\.\d+)?)(?:千|[kK])$/, 1e3],
  ];
  for (const [re, factor] of unitRules) {
    const m = cleaned.match(re);
    if (m) {
      const parsed = Math.round(Number(m[1]) * factor);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function clampCount(value, max = 999999999) {
  const n = parseFacebookSocialCount(value);
  return n !== null && Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
}

function safeColor(value) {
  const v = clean(value, 32);
  if (!v) return '';
  return /^#[0-9a-f]{3,8}$/i.test(v) || /^rgba?\([^()]{1,40}\)$/i.test(v) ? v : '';
}

const DATA_IMAGE_URL_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;
const MAX_DATA_IMAGE_URL_LEN = 320000;

/**
 * Validates an HTTPS URL (<= 2048 chars, no credentials) or a compressed base64 raster data:image/* URL.
 */
export function safeFacebookUrl(value, { allowDataImage = true, maxDataLength = MAX_DATA_IMAGE_URL_LEN } = {}) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/[\x00-\x1f"'<>()\\]/.test(trimmed)) return '';
  if (/^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.length > 1024) return '';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  if (allowDataImage && trimmed.startsWith('data:')) {
    if (trimmed.length > maxDataLength) return '';
    if (!DATA_IMAGE_URL_RE.test(trimmed)) return '';
    return trimmed.replace(/\s+/g, '');
  }
  if (trimmed.length > 2048) return '';
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function createPersonRecord(id, name, extra = {}) {
  return {
    id,
    name: cleanFacebookDisplayName(name) || name,
    bio: '',
    avatar: '',
    cover: '',
    work: '',
    location: '',
    education: '',
    links: '',
    contact: '',
    friends: '',
    friend: 'none',
    following: false,
    friendCycle: 0,
    initialized: false,
    ...extra,
  };
}

function createViewerRecord(viewerName = '玩家') {
  return {
    ...createPersonRecord('viewer', clean(viewerName, 160) || '玩家'),
    coverColor: '',
  };
}

/**
 * Creates a brand-new v2 Facebook state matching the frozen Cyber Phone schema.
 */
export function createFreshFacebookState(viewerName = '玩家') {
  return {
    version: 2,
    seq: 0,
    viewer: createViewerRecord(viewerName),
    people: [],
    posts: [],
    feedIds: [],
    stories: [],
    notifications: [],
    processed: [],
    events: [],
    unreadCount: 0,
    lastError: null,
  };
}

function normalizeCommentNode(raw, index, depth = 0) {
  if (depth > 32) return null;
  const item = isPlainObject(raw) ? raw : {};
  const replies = Array.isArray(item.replies)
    ? item.replies
        .slice(0, 100)
        .map((child, ci) => normalizeCommentNode(child, ci, depth + 1))
        .filter(Boolean)
    : [];
  return {
    id: clean(item.id, 120) || `c_${depth}_${index}`,
    author: clean(item.author, 120) || 'unknown',
    text: clean(item.text, 6000),
    originalText: clean(item.originalText, 6000),
    time: clean(item.time, 80) || 'Just now',
    likes: clampCount(item.likes),
    reaction: typeof item.reaction === 'string' && VALID_COMMENT_REACTIONS.has(item.reaction)
      ? item.reaction
      : null,
    badge: clean(item.badge, 60),
    image: safeFacebookUrl(item.image),
    replies,
  };
}

function normalizePersonNode(raw, index, isViewer = false, fallbackName = 'Facebook User') {
  const item = isPlainObject(raw) ? raw : {};
  const id = isViewer ? (clean(item.id, 120) || 'viewer') : (clean(item.id, 120) || `person_${index}`);
  const name = cleanFacebookDisplayName(item.name) || fallbackName;
  const friend = FRIENDS.includes(item.friend)
    ? item.friend
    : item.relationship === 'friends'
      ? 'friends'
      : 'none';
  const following = typeof item.following === 'boolean'
    ? item.following
    : item.relationship === 'following';
  const record = {
    id,
    name,
    bio: clean(item.bio, 1200),
    avatar: safeFacebookUrl(item.avatar),
    cover: safeFacebookUrl(item.cover),
    work: clean(item.work, 220),
    location: clean(item.location, 220),
    education: clean(item.education, 1200),
    links: clean(item.links, 1200),
    contact: clean(item.contact, 1200),
    friends: clean(item.friends, 220),
    friend: isViewer ? 'none' : friend,
    following: isViewer ? false : following,
    friendCycle: clampCount(item.friendCycle),
    initialized: item.initialized === true,
  };
  if (isViewer) {
    record.coverColor = safeColor(item.coverColor);
  }
  return record;
}

function normalizePostImage(image) {
  if (typeof image === 'string') {
    const url = safeFacebookUrl(image);
    if (url) return { url, alt: 'Post photo' };
    const alt = clean(image, 300);
    return alt ? { url: '', alt } : null;
  }
  if (!isPlainObject(image)) return null;
  const url = safeFacebookUrl(image.url);
  const alt = clean(image.alt, 300);
  if (!url && !alt) return null;
  return { url, alt: alt || 'Post photo' };
}

function normalizePostNode(raw, index) {
  const item = isPlainObject(raw) ? raw : {};
  const images = (Array.isArray(item.images) ? item.images : [])
    .slice(0, 20)
    .map(normalizePostImage)
    .filter(Boolean);
  const post = {
    id: clean(item.id, 120) || `post_${index}`,
    author: clean(item.author, 120) || 'unknown',
    time: clean(item.time, 80) || 'Just now',
    audience: item.audience === 'friends' ? 'friends' : 'public',
    text: clean(item.text, 12000),
    images,
    music: clean(item.music, 240),
    taggedPeople: clean(item.taggedPeople ?? item.people, 240),
    location: clean(item.location, 240),
    feeling: clean(item.feeling, 120),
    likes: clampCount(item.likes),
    shares: clampCount(item.shares),
    reaction: typeof item.reaction === 'string' && VALID_POST_REACTIONS.has(item.reaction)
      ? item.reaction
      : null,
    comments: (Array.isArray(item.comments) ? item.comments : [])
      .slice(0, 100)
      .map((c, ci) => normalizeCommentNode(c, ci, 0))
      .filter(Boolean),
  };
  if (item.legacyVisible === true) {
    post.legacyVisible = true;
  }
  return post;
}

function normalizeStoryNode(raw, index) {
  const item = isPlainObject(raw) ? raw : {};
  const imgObj = isPlainObject(item.image) ? item.image : { url: item.image, alt: item.text };
  const url = safeFacebookUrl(imgObj?.url);
  const alt = clean(imgObj?.alt, 300) || clean(item.text, 300) || 'Story photo';
  if (!url && !alt) return null;
  return {
    id: clean(item.id, 120) || `story_${index}`,
    author: clean(item.author, 120) || 'unknown',
    image: { url, alt },
    text: clean(item.text, 1000),
    time: clean(item.time, 80) || 'Just now',
    viewed: item.viewed === true,
    aiResponded: item.aiResponded === true,
  };
}

function normalizeNotificationNode(raw, index) {
  const item = isPlainObject(raw) ? raw : {};
  return {
    id: clean(item.id, 160) || `notification_${index}`,
    actor: clean(item.actor, 120) || 'unknown',
    type: clean(item.type, 30) || 'like',
    text: clean(item.text, 1000) || 'interacted with your content.',
    postId: clean(item.postId, 120),
    time: clean(item.time, 80) || 'Just now',
    read: item.read === true,
  };
}

function syncUnreadCount(state) {
  state.unreadCount = state.notifications.filter((n) => !n.read).length;
  return state;
}

/**
 * Strictly sanitizes and normalizes any Facebook state into the frozen v2 shape.
 */
export function normalizeFacebookState(raw, viewerName = '玩家') {
  const fallbackViewer = clean(viewerName, 160) || '玩家';
  if (!isPlainObject(raw)) {
    return createFreshFacebookState(fallbackViewer);
  }

  const viewer = normalizePersonNode(raw.viewer, 0, true, fallbackViewer);
  if (
    !viewer.initialized &&
    (!viewer.name || viewer.name === '玩家') &&
    fallbackViewer &&
    fallbackViewer !== '玩家'
  ) {
    viewer.name = fallbackViewer;
  }
  const peopleSeen = new Set([viewer.id]);
  const people = [];
  for (let i = 0; i < (Array.isArray(raw.people) ? Math.min(raw.people.length, 200) : 0); i += 1) {
    const p = normalizePersonNode(raw.people[i], i, false, 'Facebook User');
    if (peopleSeen.has(p.id)) continue;
    peopleSeen.add(p.id);
    people.push(p);
  }

  const postsSeen = new Set();
  const posts = [];
  for (let i = 0; i < (Array.isArray(raw.posts) ? Math.min(raw.posts.length, 200) : 0); i += 1) {
    const post = normalizePostNode(raw.posts[i], i);
    if (postsSeen.has(post.id)) continue;
    postsSeen.add(post.id);
    posts.push(post);
  }

  const stories = (Array.isArray(raw.stories) ? raw.stories : [])
    .slice(0, 30)
    .map((s, i) => normalizeStoryNode(s, i))
    .filter(Boolean);

  const notifications = (Array.isArray(raw.notifications) ? raw.notifications : [])
    .slice(0, 40)
    .map((n, i) => normalizeNotificationNode(n, i));

  const processed = Array.isArray(raw.processed)
    ? raw.processed.map((k) => clean(k, 200)).filter(Boolean).slice(-200)
    : [];

  const events = Array.isArray(raw.events)
    ? raw.events
        .filter((e) => isPlainObject(e) && typeof e.key === 'string' && e.key.trim())
        .map((e) => ({ key: clean(e.key, 240), postId: clean(e.postId, 120) }))
        .slice(-500)
    : [];

  let lastError = null;
  if (typeof raw.lastError === 'string' && raw.lastError.trim()) {
    lastError = clean(raw.lastError, 500);
  } else if (isPlainObject(raw.lastError)) {
    const msg = clean(raw.lastError.message || raw.lastError.text, 500);
    lastError = msg || null;
  }

  const state = {
    version: 2,
    seq: clampCount(raw.seq),
    viewer,
    people,
    posts,
    feedIds: [],
    stories,
    notifications,
    processed,
    events,
    unreadCount: 0,
    lastError,
  };

  if (Array.isArray(raw.feedIds)) {
    const validIds = [];
    const seenFeed = new Set();
    for (const id of raw.feedIds) {
      const safeId = clean(id, 120);
      if (safeId && postsSeen.has(safeId) && !seenFeed.has(safeId)) {
        seenFeed.add(safeId);
        validIds.push(safeId);
      }
    }
    state.feedIds = validIds;
  } else {
    state.feedIds = state.posts.filter((post) => isFacebookPostVisible(state, post)).slice(0, 40).map((p) => p.id);
  }

  return syncUnreadCount(state);
}

/**
 * Upgrades a legacy v1 `<facebook>{...}</facebook>` JSON snapshot into v2 state.
 */
export function upgradeLegacyFacebookSnapshot(snapshot) {
  if (!isPlainObject(snapshot)) {
    fail('The Facebook payload must be a JSON object.');
  }
  const viewerRaw = isPlainObject(snapshot.viewer) ? snapshot.viewer : { id: 'viewer', name: '玩家' };
  const viewer = {
    ...normalizePersonNode(viewerRaw, 0, true, '玩家'),
    initialized: true,
    friend: 'none',
    following: false,
  };
  const state = createFreshFacebookState(viewer.name);
  state.viewer = viewer;

  const peopleList = Array.isArray(snapshot.people) ? snapshot.people.slice(0, 100) : [];
  const seenPeople = new Set([viewer.id]);
  for (let i = 0; i < peopleList.length; i += 1) {
    const rawOwner = peopleList[i];
    if (!isPlainObject(rawOwner)) continue;
    const owner = normalizePersonNode(rawOwner, i, false, 'Facebook User');
    if (seenPeople.has(owner.id)) continue;
    seenPeople.add(owner.id);
    owner.initialized = true;
    owner.friend = rawOwner.relationship === 'friends' ? 'friends' : (FRIENDS.includes(rawOwner.friend) ? rawOwner.friend : 'none');
    owner.following = rawOwner.relationship === 'following' || rawOwner.following === true;
    state.people.push(owner);
  }

  const postsList = Array.isArray(snapshot.posts) ? snapshot.posts.slice(0, 100) : [];
  state.posts = postsList.map((item, i) => {
    const normalized = normalizePostNode(item, i);
    if (normalized.audience === 'friends') {
      normalized.legacyVisible = true;
    }
    return normalized;
  });
  state.feedIds = state.posts.map((post) => post.id);

  state.stories = (Array.isArray(snapshot.stories) ? snapshot.stories : [])
    .slice(0, 20)
    .map((item, i) => normalizeStoryNode(item, i))
    .filter((story) => Boolean(story && story.image.url));

  state.notifications = (Array.isArray(snapshot.notifications) ? snapshot.notifications : [])
    .slice(0, 100)
    .map((item, i) => normalizeNotificationNode(item, i));

  pruneFacebookState(state);
  return syncUnreadCount(state);
}

/* -------------------------------------------------------------------------- *
 * Entity Lookups & Visibility
 * -------------------------------------------------------------------------- */

function allPeople(state) {
  return [state.viewer, ...(Array.isArray(state.people) ? state.people : [])];
}

export function findFacebookPerson(state, ref) {
  if (!state || !state.viewer) return null;
  const rawStr = String(ref ?? '').trim();
  if (!rawStr) return null;
  if (rawStr.toLowerCase() === 'viewer') return state.viewer;
  const list = allPeople(state);
  const byId = list.find((owner) => owner.id === rawStr);
  if (byId) return byId;
  const key = nameKey(rawStr);
  if (key) {
    const byExact = list.find((owner) => nameKey(owner.name) === key);
    if (byExact) return byExact;
  }
  if (FB_GENERIC_OFFICIAL_TAIL_RE.test(rawStr) || list.some((o) => FB_GENERIC_OFFICIAL_TAIL_RE.test(o.name))) {
    const stem = canonicalFacebookStem(rawStr);
    if (stem && stem.length >= 2) {
      const byStem = list.find((owner) => owner !== state.viewer && canonicalFacebookStem(owner.name) === stem);
      if (byStem) return byStem;
    }
  }
  return null;
}

export function findFacebookPost(state, postId) {
  if (!state || !Array.isArray(state.posts) || !postId) return null;
  return state.posts.find((post) => post.id === postId) || null;
}

export function findFacebookComment(post, commentId) {
  if (!post || !commentId || !Array.isArray(post.comments)) return null;
  const visit = (rows, chain) => {
    for (const row of rows) {
      const path = [...chain, row];
      if (row.id === commentId) return { row, chain: path };
      if (Array.isArray(row.replies) && row.replies.length > 0) {
        const found = visit(row.replies, path);
        if (found) return found;
      }
    }
    return null;
  };
  return visit(post.comments, []);
}

export function isFacebookPostVisible(state, post) {
  if (!state || !post) return false;
  const author = findFacebookPerson(state, post.author);
  return (
    post.audience === 'public' ||
    author === state.viewer ||
    author?.friend === 'friends' ||
    Boolean(post.legacyVisible)
  );
}

export function getFacebookProfilePosts(state, personId) {
  if (!state || !Array.isArray(state.posts)) return [];
  return state.posts.filter((post) => post.author === personId).slice(0, 25);
}

function refreshFeed(state) {
  state.feedIds = state.posts.filter((post) => isFacebookPostVisible(state, post)).slice(0, 40).map((post) => post.id);
}

export function pruneFacebookState(state) {
  refreshFeed(state);
  const keep = new Set(state.feedIds);
  const authors = new Map();
  for (const post of state.posts) {
    const count = authors.get(post.author) || 0;
    if (count < 10) keep.add(post.id);
    authors.set(post.author, count + 1);
  }
  state.posts = state.posts.filter((post) => keep.has(post.id));
  state.events = state.events.filter((event) => !event.postId || keep.has(event.postId));
  state.notifications = state.notifications.slice(0, 20);
  state.stories = state.stories.slice(0, 20);
  return syncUnreadCount(state);
}

/* -------------------------------------------------------------------------- *
 * Block Detection, Display Stripping & Protocol Extraction
 * -------------------------------------------------------------------------- */

function stripReasoningOutsideFacebook(text) {
  return String(text ?? '').replace(INLINE_REASONING_REGEX, (_, data) => data || '');
}

export function splitFacebookLeadingReasoning(message) {
  const match = /^\s*<(think|thinking|reasoning|analysis)\b[^>]*>([\s\S]*?)<\/\1[ \t]*>/i.exec(String(message ?? ''));
  return match
    ? { reasoning: match[2].trim(), content: String(message ?? '').slice(match[0].length).trimStart() }
    : null;
}

export function hasFacebookBlockMarkup(text) {
  if (typeof text !== 'string' || !text) return false;
  const cleaned = stripReasoningOutsideFacebook(text);
  return /<facebook>/i.test(cleaned);
}

/**
 * Pure visual cleanup helper for SillyTavern DOM rendering ONLY.
 * Ignores `<think|thinking|reasoning|analysis>` blocks and strips complete (fenced or bare)
 * as well as half-streamed unclosed `<facebook>` blocks without harming surrounding prose.
 */
export function stripFacebookBlockForDisplay(text) {
  if (typeof text !== 'string') return '';
  const stripped = text.replace(DISPLAY_STRIP_REGEX, (match, reasoningBlock) => {
    if (reasoningBlock) return reasoningBlock;
    return '';
  });
  return stripped.replace(/\n{3,}$/g, '\n\n').trimEnd();
}

const ROW_KIND_ALIASES = {
  post: 'post',
  feed: 'post',
  status: 'post',
  comment: 'comment',
  reply: 'comment',
  story: 'story',
  stories: 'story',
  moment: 'story',
  profile: 'profile',
  user: 'profile',
  person: 'profile',
  author: 'profile',
  viewer_profile: 'profile:viewer',
  'viewer-profile': 'profile:viewer',
  my_profile: 'profile:viewer',
  'my-profile': 'profile:viewer',
  player_profile: 'profile:viewer',
  'profile-update': 'profile-update',
  profile_update: 'profile-update',
  'update-profile': 'profile-update',
  'relation-update': 'relation-update',
  relation_update: 'relation-update',
  relation: 'relation-update',
  friend: 'relation-update',
  event: 'event',
  like: 'event:like',
  love: 'event:like',
  care: 'event:like',
  wow: 'event:like',
  haha: 'event:like',
  sad: 'event:like',
  angry: 'event:like',
  share: 'event:share',
  repost: 'event:share',
  'friend-request': 'event:friend_request',
  friend_request: 'event:friend_request',
  'add-friend': 'event:friend_request',
  'friend-accept': 'event:friend_accept',
  friend_accept: 'event:friend_accept',
  'accept-friend': 'event:friend_accept',
};

const FIELD_KEY_ALIASES = {
  post: {
    id: 'id', post_id: 'id', postid: 'id',
    author: 'author', user: 'author', username: 'author', name: 'author', person: 'author', poster: 'author', sender: 'author', actor: 'author', from: 'author',
    time: 'time', timestamp: 'time', date: 'time', ago: 'time', created_at: 'time',
    audience: 'audience', visibility: 'audience', privacy: 'audience', scope: 'audience',
    image: 'image', img: 'image', photo: 'image', pic: 'image', picture: 'image', media: 'image', url: 'image', images: 'image',
    alt: 'alt', image_alt: 'alt', img_alt: 'alt', photo_desc: 'alt', scene: 'alt', visual: 'alt',
    music: 'music', song: 'music', bgm: 'music', track: 'music',
    people: 'people', tagged: 'people', tagged_people: 'people', taggedpeople: 'people', with: 'people',
    location: 'location', city: 'location', place: 'location', where: 'location',
    feeling: 'feeling', mood: 'feeling', emotion: 'feeling',
    likes: 'likes', like_count: 'likes', likecount: 'likes', upvotes: 'likes',
    shares: 'shares', share_count: 'shares', sharecount: 'shares', reposts: 'shares',
    text: 'text', content: 'text', body: 'text', message: 'text', caption: 'text',
  },
  comment: {
    id: 'id', comment_id: 'id', commentid: 'id',
    post: 'post', post_id: 'post', postid: 'post', target: 'post',
    parent: 'parent', parent_id: 'parent', parentid: 'parent', reply_to: 'parent', replyto: 'parent',
    author: 'author', user: 'author', username: 'author', name: 'author', person: 'author', sender: 'author', actor: 'author', from: 'author',
    time: 'time', timestamp: 'time', date: 'time', ago: 'time',
    image: 'image', img: 'image', photo: 'image', pic: 'image', url: 'image',
    likes: 'likes', like_count: 'likes', likecount: 'likes',
    badge: 'badge', tag: 'badge', role: 'badge',
    text: 'text', content: 'text', body: 'text', message: 'text', reply: 'text',
  },
  story: {
    id: 'id', story_id: 'id',
    author: 'author', user: 'author', username: 'author', name: 'author', person: 'author',
    time: 'time', timestamp: 'time', ago: 'time',
    image: 'image', img: 'image', photo: 'image', pic: 'image', url: 'image',
    alt: 'alt', scene: 'alt', visual: 'alt', desc: 'alt', description: 'alt',
    text: 'text', content: 'text', body: 'text', caption: 'text', message: 'text',
  },
  profile: {
    person: 'person', target: 'person', id: 'person', uid: 'person',
    name: 'name', username: 'name', user: 'name', author: 'name', display_name: 'name',
    bio: 'bio', about: 'bio', intro: 'bio', description: 'bio', signature: 'bio', text: 'bio',
    avatar: 'avatar', icon: 'avatar', head: 'avatar',
    cover: 'cover', banner: 'cover', bg: 'cover',
    work: 'work', job: 'work', occupation: 'work', title: 'work', role: 'work', company: 'work',
    location: 'location', city: 'location', hometown: 'location', place: 'location',
    education: 'education', school: 'education', college: 'education',
    links: 'links', link: 'links', website: 'links', url: 'links',
    contact: 'contact', email: 'contact', phone: 'contact',
    friends: 'friends', friend: 'friends', is_friend: 'friends', relationship: 'friends',
  },
  'relation-update': {
    person: 'person', name: 'person', user: 'person', target: 'person', actor: 'person', author: 'person',
    friend: 'friend', friends: 'friend', status: 'friend', relation: 'friend', relationship: 'friend',
    following: 'following', follow: 'following',
  },
  event: {
    type: 'type', event: 'type', action: 'type', kind: 'type',
    actor: 'actor', author: 'actor', user: 'actor', name: 'actor', person: 'actor', from: 'actor',
    target: 'target', post: 'target', post_id: 'target', postid: 'target', comment: 'target', comment_id: 'target', to: 'target',
  },
};
FIELD_KEY_ALIASES['profile-update'] = FIELD_KEY_ALIASES.profile;

function normalizeFieldKey(kind, rawKey) {
  const k = String(rawKey || '').trim().toLowerCase().replace(/-/g, '_');
  const table = FIELD_KEY_ALIASES[kind];
  if (table && Object.hasOwn(table, k)) return table[k];
  if (FIELD_SETS[kind]?.includes(k)) return k;
  return '';
}

function unescapePipeText(str) {
  return String(str ?? '')
    .replace(/\\(\\|n)/g, (_, escaped) => (escaped === 'n' ? '\n' : '\\'))
    .trim();
}

function isPostIdToken(val) {
  const s = String(val || '').trim();
  return /^(?:p\d+|p_[a-z0-9_]+|post[_-]?\d+|#\d+)$/i.test(s);
}

function isCommentIdToken(val) {
  const s = String(val || '').trim();
  return /^(?:c\d+|c_[a-z0-9_]+|comment[_-]?\d+|reply[_-]?\d+)$/i.test(s);
}

function isAudienceToken(val) {
  return /^(?:public|friends|private|only[_ -]?me|公开|仅好友|好友可见|好友)$/i.test(String(val || '').trim());
}

function normalizeAudienceToken(val) {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'friends' || s === '好友' || s === '仅好友' || s === '好友可见') return 'friends';
  return 'public';
}

function normalizeFriendToken(val) {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'friends' || s === 'friend' || s === 'true' || s === '好友' || s === '互关') return 'friends';
  if (s === 'incoming' || s === 'request' || s === '待通过') return 'incoming';
  if (s === 'outgoing' || s === 'requested' || s === '已申请') return 'outgoing';
  if (s === 'none' || s === 'false' || s === '非好友') return 'none';
  return s;
}

function isTimeToken(val) {
  const s = String(val || '').trim();
  if (!s || s.length > 22) return false;
  return /^(?:just\s*now|now|刚刚|刚才|昨天|今天|前天|\d+\s*(?:s|sec|secs|m|min|mins|h|hr|hrs|d|w|mo|y|秒|分钟|分|小时|时|天|日|周|月|年)(?:前|\s*ago)?|(?:yesterday|today)(?:\s+at\s+\d{1,2}:\d{2})?|\d{1,2}:\d{2}(?:\s*(?:am|pm))?)$/i.test(
    s
  );
}

function findNextPipeOutsideBrackets(str) {
  const i1 = str.indexOf('|');
  const i2 = str.indexOf('｜');
  if (i1 === -1) return i2;
  if (i2 === -1) return i1;
  return Math.min(i1, i2);
}

function findNextKnownKeyAssignInText(kind, str) {
  const re = /[|｜][ \t]*([a-z_][a-z0-9_-]*)[ \t]*=[ \t]*/gi;
  let m;
  while ((m = re.exec(str)) !== null) {
    if (normalizeFieldKey(kind, m[1])) {
      return m.index;
    }
  }
  return -1;
}

function stripBulletPrefix(line) {
  return String(line || '')
    .trim()
    .replace(/^(?:[-*•]+|\d+[.)、])[ \t]+/, '')
    .trim();
}

function parsePositionalPipeFields(kind, presetEventType, rawCols) {
  const cols = rawCols.map((c) => c.trim());
  while (cols.length > 0 && cols[cols.length - 1] === '') cols.pop();
  if (cols.length === 0) return null;

  const fields = Object.create(null);

  if (kind === 'event') {
    let idx = 0;
    let evType = presetEventType || '';
    if (!evType) {
      const t0 = cols[0].toLowerCase().replace(/-/g, '_');
      if (['like', 'share', 'friend_request', 'friend_accept'].includes(t0)) {
        evType = t0;
        idx = 1;
      } else if (['love', 'care', 'wow', 'haha', 'sad', 'angry'].includes(t0)) {
        evType = 'like';
        idx = 1;
      } else {
        evType = 'like';
      }
    }
    fields.type = evType;
    const a = cols[idx] || '';
    const b = cols[idx + 1] || '';
    if (evType.startsWith('friend_')) {
      fields.actor = a === 'viewer' && b ? b : a;
      fields.target = 'viewer';
    } else if ((isPostIdToken(a) || isCommentIdToken(a) || a.toLowerCase() === 'latest') && b && !isPostIdToken(b)) {
      fields.target = a;
      fields.actor = b;
    } else {
      fields.actor = a;
      fields.target = b || 'latest';
    }
    return fields.actor ? fields : null;
  }

  if (kind === 'profile' || kind === 'profile-update') {
    const workCols = [...cols];
    if (workCols.length >= 2) {
      const tail = workCols[workCols.length - 1];
      if (/^(?:friends|friend|true|false|none|incoming|outgoing|好友|非好友)$/i.test(tail)) {
        workCols.pop();
        fields.friends = /^(?:friends|friend|true|好友)$/i.test(tail) ? 'true' : 'false';
      }
    }
    const firstIsViewerToken = /^(?:viewer|player|me|玩家本人)$/i.test(workCols[0] || '');
    const isViewerRow = presetEventType === 'viewer' || firstIsViewerToken;
    if (firstIsViewerToken) {
      workCols.shift();
    }
    if (isViewerRow) {
      fields.person = 'viewer';
      if (workCols.length === 0) return null;
      if (workCols.length === 1) {
        fields.bio = unescapePipeText(workCols[0]);
      } else if (workCols.length === 2) {
        fields.name = workCols[0];
        fields.bio = unescapePipeText(workCols[1]);
      } else if (workCols.length === 3) {
        fields.name = workCols[0];
        fields.work = workCols[1];
        fields.bio = unescapePipeText(workCols[2]);
      } else if (workCols.length === 4) {
        fields.name = workCols[0];
        fields.work = workCols[1];
        fields.location = workCols[2];
        fields.bio = unescapePipeText(workCols[3]);
      } else {
        fields.name = workCols[0];
        fields.work = workCols[1];
        fields.location = workCols[2];
        fields.education = workCols[3];
        fields.bio = unescapePipeText(workCols.slice(4).join(' | '));
      }
      return fields;
    }
    const name = workCols[0] || '';
    if (!name) return null;
    fields.name = name;
    if (kind === 'profile-update') fields.person = name;
    if (workCols.length === 2) {
      fields.bio = unescapePipeText(workCols[1]);
    } else if (workCols.length === 3) {
      fields.work = workCols[1];
      fields.bio = unescapePipeText(workCols[2]);
    } else if (workCols.length === 4) {
      fields.work = workCols[1];
      fields.location = workCols[2];
      fields.bio = unescapePipeText(workCols[3]);
    } else if (workCols.length >= 5) {
      fields.work = workCols[1];
      fields.location = workCols[2];
      fields.education = workCols[3];
      fields.bio = unescapePipeText(workCols.slice(4).join(' | '));
    }
    return fields;
  }

  if (kind === 'relation-update') {
    if (!cols[0]) return null;
    fields.person = cols[0];
    if (cols[1]) fields.friend = normalizeFriendToken(cols[1]);
    if (cols[2]) fields.following = /^(?:true|1|yes|关注|已关注)$/i.test(cols[2]) ? 'true' : 'false';
    return fields;
  }

  if (kind === 'story') {
    if (cols.length < 2) return null;
    fields.author = cols[0];
    if (cols.length === 2) {
      fields.text = unescapePipeText(cols[1]);
      fields.alt = fields.text;
    } else if (cols.length >= 4 && isTimeToken(cols[1])) {
      fields.time = cols[1];
      fields.image = cols[2];
      fields.text = unescapePipeText(cols.slice(3).join(' | '));
    } else {
      fields.image = cols[1];
      fields.text = unescapePipeText(cols.slice(2).join(' | '));
    }
    return fields;
  }

  if (kind === 'post') {
    let idx = 0;
    const hasExplicitId = cols.length >= 3 && isPostIdToken(cols[0]);
    if (hasExplicitId) {
      fields.id = cols[0];
      idx = 1;
    }
    fields.author = cols[idx++] || '';
    if (!fields.author) return null;

    let hasExplicitAudience = false;
    if (cols.length - idx >= 3 && isAudienceToken(cols[idx + 1])) {
      fields.time = cols[idx];
      fields.audience = normalizeAudienceToken(cols[idx + 1]);
      hasExplicitAudience = true;
      idx += 2;
    } else if (cols.length - idx >= 2 && isAudienceToken(cols[idx])) {
      fields.audience = normalizeAudienceToken(cols[idx]);
      hasExplicitAudience = true;
      idx += 1;
    } else if (cols.length - idx >= 2 && isTimeToken(cols[idx])) {
      fields.time = cols[idx];
      idx += 1;
    }

    const tailCols = cols.slice(idx);
    if (tailCols.length === 0) return null;
    if (tailCols.length >= 2) {
      const last = tailCols[tailCols.length - 1];
      const imgPrefix = /^(?:img|image|alt|photo|pic|配图|图片|画面)\s*[:：=]\s*([\s\S]+)$/i.exec(last);
      if (imgPrefix) {
        fields.image = imgPrefix[1].trim();
        fields.text = unescapePipeText(tailCols.slice(0, -1).join(' | '));
      } else if (safeFacebookUrl(last)) {
        fields.image = last;
        fields.text = unescapePipeText(tailCols.slice(0, -1).join(' | '));
      } else if (
        hasExplicitId &&
        hasExplicitAudience &&
        last.length <= 280 &&
        ((tailCols.length === 2 && (!last.includes('⟡') || /⟡\s*$/.test(tailCols[0]))) ||
          (tailCols.length > 2 && /⟡\s*$/.test(tailCols[tailCols.length - 2])))
      ) {
        fields.text = unescapePipeText(tailCols.slice(0, -1).join(' | '));
        fields.image = last;
      } else {
        fields.text = unescapePipeText(tailCols.join(' | '));
      }
    } else {
      fields.text = unescapePipeText(tailCols[0]);
    }
    return fields;
  }

  if (kind === 'comment') {
    let idx = 0;
    if (cols.length >= 4 && isCommentIdToken(cols[0]) && (isPostIdToken(cols[1]) || cols[1].toLowerCase() === 'latest')) {
      fields.id = cols[0];
      idx = 1;
    }
    if (cols.length - idx < 2) return null;
    if (isPostIdToken(cols[idx]) || cols[idx].toLowerCase() === 'latest' || cols.length - idx >= 3) {
      fields.post = cols[idx++];
    } else {
      fields.post = 'latest';
    }
    fields.author = cols[idx++] || '';
    if (!fields.author) return null;
    if (cols.length - idx >= 2 && isTimeToken(cols[idx])) {
      fields.time = cols[idx++];
    }
    const tailCols = cols.slice(idx);
    if (tailCols.length === 0) return null;
    if (tailCols.length >= 2 && isCommentIdToken(tailCols[tailCols.length - 1])) {
      fields.parent = tailCols[tailCols.length - 1];
      fields.text = unescapePipeText(tailCols.slice(0, -1).join(' | '));
    } else {
      fields.text = unescapePipeText(tailCols.join(' | '));
    }
    return fields;
  }

  return null;
}

function parsePipeRow(rawLine, lineNumber) {
  const cleanedLine = stripBulletPrefix(rawLine);
  if (!cleanedLine || /^\[[a-z_-]+\]$/i.test(cleanedLine)) return null;
  const row = cleanedLine.startsWith('[') && cleanedLine.endsWith(']')
    ? cleanedLine.slice(1, -1).trim()
    : cleanedLine.startsWith('[') && /[|｜]/.test(cleanedLine)
      ? cleanedLine.slice(1).trim()
      : cleanedLine;
  const header = /^([a-z_-]+)[ \t]*[|｜][ \t]*/i.exec(row);
  if (!header) return null;

  const rawTag = header[1].toLowerCase();
  const mappedKind = ROW_KIND_ALIASES[rawTag];
  if (!mappedKind) {
    return null;
  }

  let kind = mappedKind;
  let presetEventType = '';
  if (mappedKind.startsWith('event:')) {
    kind = 'event';
    presetEventType = mappedKind.slice('event:'.length);
  } else if (mappedKind === 'profile:viewer') {
    kind = 'profile';
    presetEventType = 'viewer';
  }

  let remaining = row.slice(header[0].length).trim();
  if (!remaining) {
    fail(`Missing Facebook fields at line ${lineNumber}.`);
  }

  const firstAssign = /^[ \t]*([a-z_][a-z0-9_-]*)[ \t]*([=:：])[ \t]*/i.exec(remaining);
  const isKeyValueMode = Boolean(
    firstAssign && (firstAssign[2] === '=' || normalizeFieldKey(kind, firstAssign[1]))
  );

  if (!isKeyValueMode) {
    const posFields = parsePositionalPipeFields(kind, presetEventType, remaining.split(/[|｜]/));
    if (!posFields) return null;
    return { kind, fields: posFields };
  }

  const fields = Object.create(null);
  if (presetEventType === 'viewer') fields.person = 'viewer';
  else if (presetEventType) fields.type = presetEventType;

  while (remaining) {
    remaining = remaining.replace(/^[ \t]*[|｜][ \t]*/, '');
    if (!remaining) break;

    const field = /^[ \t]*([a-z_][a-z0-9_-]*)[ \t]*[=:：][ \t]*/i.exec(remaining);
    if (!field) {
      const nextPipe = findNextPipeOutsideBrackets(remaining);
      const stray = (nextPipe === -1 ? remaining : remaining.slice(0, nextPipe)).trim();
      if (stray && !fields.text && (kind === 'post' || kind === 'comment' || kind === 'story')) {
        fields.text = unescapePipeText(nextPipe === -1 ? remaining : stray);
      }
      remaining = nextPipe === -1 ? '' : remaining.slice(nextPipe + 1);
      continue;
    }

    const normKey = normalizeFieldKey(kind, field[1]);
    remaining = remaining.slice(field[0].length);

    if (normKey === 'text') {
      const nextKnownIdx = findNextKnownKeyAssignInText(kind, remaining);
      const rawTextSeg = nextKnownIdx === -1 ? remaining : remaining.slice(0, nextKnownIdx);
      fields.text = unescapePipeText(rawTextSeg);
      remaining = nextKnownIdx === -1 ? '' : remaining.slice(nextKnownIdx + 1);
      continue;
    }

    const next = findNextPipeOutsideBrackets(remaining);
    const val = (next === -1 ? remaining : remaining.slice(0, next)).trim();
    if (normKey && (!Object.hasOwn(fields, normKey) || val !== '')) {
      if (normKey === 'audience') fields.audience = normalizeAudienceToken(val);
      else if (normKey === 'friend' && kind === 'relation-update') fields.friend = normalizeFriendToken(val);
      else fields[normKey] = val;
    }
    remaining = next === -1 ? '' : remaining.slice(next + 1);
  }
  return { kind, fields };
}

function convertJsonFacebookPayloadToBlocks(parsed) {
  const blocks = [];
  const pushList = (arr, fn) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (isPlainObject(item)) fn(item);
    }
  };
  pushList(parsed.profiles || parsed.people, (p) => {
    const fields = Object.create(null);
    for (const [k, v] of Object.entries(p)) {
      const nk = normalizeFieldKey('profile', k);
      if (nk && v !== undefined && v !== null && typeof v !== 'object') fields[nk] = String(v);
    }
    if (fields.name || fields.person) blocks.push({ kind: 'profile', fields });
  });
  pushList(parsed.posts || parsed.feed, (p) => {
    const fields = Object.create(null);
    for (const [k, v] of Object.entries(p)) {
      const nk = normalizeFieldKey('post', k);
      if (nk && v !== undefined && v !== null && typeof v !== 'object') fields[nk] = String(v);
    }
    if (Array.isArray(p.images) && p.images[0]) {
      const img0 = p.images[0];
      if (typeof img0 === 'string') fields.image = img0;
      else if (isPlainObject(img0)) {
        if (img0.url) fields.image = String(img0.url);
        if (img0.alt) fields.alt = String(img0.alt);
      }
    }
    if (fields.author && (fields.text || fields.image || fields.alt)) {
      blocks.push({ kind: 'post', fields });
      if (Array.isArray(p.comments)) {
        const pid = fields.id || `auto_p_${blocks.length}`;
        fields.id = pid;
        for (const c of p.comments) {
          if (!isPlainObject(c)) continue;
          const cf = Object.create(null);
          for (const [ck, cv] of Object.entries(c)) {
            const cnk = normalizeFieldKey('comment', ck);
            if (cnk && cv !== undefined && cv !== null && typeof cv !== 'object') cf[cnk] = String(cv);
          }
          cf.post = pid;
          if (cf.author && cf.text) blocks.push({ kind: 'comment', fields: cf });
        }
      }
    }
  });
  pushList(parsed.comments, (c) => {
    const fields = Object.create(null);
    for (const [k, v] of Object.entries(c)) {
      const nk = normalizeFieldKey('comment', k);
      if (nk && v !== undefined && v !== null && typeof v !== 'object') fields[nk] = String(v);
    }
    if (fields.author && fields.text) {
      if (!fields.post) fields.post = 'latest';
      blocks.push({ kind: 'comment', fields });
    }
  });
  pushList(parsed.stories, (s) => {
    const fields = Object.create(null);
    for (const [k, v] of Object.entries(s)) {
      const nk = normalizeFieldKey('story', k);
      if (nk && v !== undefined && v !== null && typeof v !== 'object') fields[nk] = String(v);
    }
    if (fields.author && (fields.text || fields.image || fields.alt)) {
      blocks.push({ kind: 'story', fields });
    }
  });
  pushList(parsed.events, (ev) => {
    const fields = Object.create(null);
    for (const [k, v] of Object.entries(ev)) {
      const nk = normalizeFieldKey('event', k);
      if (nk && v !== undefined && v !== null && typeof v !== 'object') fields[nk] = String(v);
    }
    if (fields.type && fields.actor) {
      if (!fields.target) fields.target = fields.type.startsWith('friend_') ? 'viewer' : 'latest';
      blocks.push({ kind: 'event', fields });
    }
  });
  return blocks;
}

function parseFacebookBlocks(body) {
  const lines = body.split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i++];
    const line = rawLine.trim();
    if (!line || /^```[\w-]*$/.test(line)) continue;
    if (blocks.length >= 80) {
      break;
    }
    const pipe = parsePipeRow(line, i);
    if (pipe) {
      blocks.push(pipe);
      continue;
    }
    const unbulleted = stripBulletPrefix(line);
    const opening = /^\[([a-z_-]+)\]$/i.exec(unbulleted);
    const mappedOpening = opening ? ROW_KIND_ALIASES[opening[1].toLowerCase()] || '' : '';
    const kind = mappedOpening.startsWith('event:') ? 'event' : mappedOpening;
    if (!opening || !kind || !Object.hasOwn(FIELD_SETS, kind)) {
      const prev = blocks[blocks.length - 1];
      if (prev && (prev.kind === 'post' || prev.kind === 'comment' || prev.kind === 'story') && Object.hasOwn(prev.fields, 'text')) {
        prev.fields.text = `${prev.fields.text}\n${unescapePipeText(line)}`.trim();
        continue;
      }
      if (blocks.length > 0) {
        continue;
      }
      fail(`Unrecognized Facebook block at line ${i}.`);
    }
    const closeTagRaw = opening[1].toLowerCase();
    const closeCandidates = new Set([`[/${closeTagRaw}]`, `[/${kind}]`]);
    const fields = Object.create(null);
    if (mappedOpening.startsWith('event:')) {
      fields.type = mappedOpening.slice('event:'.length);
    }
    while (i < lines.length) {
      const next = lines[i].trim();
      if (closeCandidates.has(next.toLowerCase())) {
        i++;
        break;
      }
      if (/^\[([a-z_-]+)\]$/i.test(stripBulletPrefix(next)) && ROW_KIND_ALIASES[stripBulletPrefix(next).slice(1, -1).toLowerCase()]) {
        break;
      }
      i++;
      if (!next || /^```[\w-]*$/.test(next)) continue;
      const field = /^([a-z_][a-z0-9_-]*)[ \t]*[:：=][ \t]*(.*)$/i.exec(next);
      const normKey = field ? normalizeFieldKey(kind, field[1]) : '';
      if (!field || !normKey) {
        if (Object.hasOwn(fields, 'text')) {
          fields.text = `${fields.text}\n${next}`.trim();
        }
        continue;
      }
      if (normKey === 'text') {
        const bodyLines = field[2] ? [field[2]] : [];
        while (i < lines.length) {
          const content = lines[i];
          const marker = content.trim();
          if (closeCandidates.has(marker.toLowerCase())) {
            break;
          }
          if (/^\[\/?(?:post|comment|story|profile|profile-update|relation-update|event)\]$/i.test(marker)) {
            break;
          }
          i++;
          bodyLines.push(
            /^\\\[\/?(?:post|comment|story|profile|profile-update|relation-update|event)\]$/i.test(marker)
              ? marker.slice(1)
              : content
          );
        }
        fields.text = bodyLines.join('\n').trim();
      } else {
        fields[normKey] = field[2].trim();
      }
    }
    blocks.push({ kind, fields });
  }
  return blocks;
}

/**
 * Extracts and parses a `<facebook>...</facebook>` payload from raw LLM text.
 * Never throws uncaught; returns structured status object.
 */
export function extractFacebookPayload(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { found: false, ok: false, empty: false, blocks: [], legacy: null, error: null };
  }

  const raw = stripReasoningOutsideFacebook(rawText);
  const matches = [...raw.matchAll(TAG_REGEX)];
  if (!matches.length) {
    if (/<facebook\b/i.test(raw)) {
      return {
        found: true,
        ok: false,
        empty: false,
        blocks: [],
        legacy: null,
        error: 'Facebook response is incomplete.',
      };
    }
    return { found: false, ok: false, empty: false, blocks: [], legacy: null, error: null };
  }

  const combinedRawBody = matches
    .map((m) => String(m[1] ?? '').replace(/\r\n?/g, '\n').trim())
    .join('\n')
    .trim();

  if (combinedRawBody.length > 180000) {
    return {
      found: true,
      ok: false,
      empty: false,
      blocks: [],
      legacy: null,
      error: 'Facebook response exceeds the protocol limits.',
    };
  }

  const fence = /^```[\w-]*[ \t]*\n([\s\S]*?)\n[ \t]*```$/.exec(combinedRawBody);
  const body = (fence ? fence[1] : combinedRawBody)
    .replace(/^[ \t]*```[\w-]*[ \t]*$/gm, '')
    .trim();

  if (!body) {
    return { found: true, ok: true, empty: true, blocks: [], legacy: null, error: null };
  }

  if (body.startsWith('{') || /^\[\s*(?:\{|\])/.test(body)) {
    try {
      const parsed = JSON.parse(body);
      if (Array.isArray(parsed)) {
        const blocks = convertJsonFacebookPayloadToBlocks({ posts: parsed });
        return { found: true, ok: true, empty: blocks.length === 0, blocks, legacy: null, error: null };
      }
      if (!isPlainObject(parsed)) {
        return {
          found: true,
          ok: false,
          empty: false,
          blocks: [],
          legacy: null,
          error: 'The Facebook payload must be a JSON object.',
        };
      }
      if (isPlainObject(parsed.viewer)) {
        return { found: true, ok: true, empty: false, blocks: [], legacy: parsed, error: null };
      }
      const blocks = convertJsonFacebookPayloadToBlocks(parsed);
      return { found: true, ok: true, empty: blocks.length === 0, blocks, legacy: null, error: null };
    } catch (err) {
      return {
        found: true,
        ok: false,
        empty: false,
        blocks: [],
        legacy: null,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  try {
    const blocks = parseFacebookBlocks(body);
    return {
      found: true,
      ok: true,
      empty: blocks.length === 0,
      blocks,
      legacy: null,
      error: null,
    };
  } catch (err) {
    return {
      found: true,
      ok: false,
      empty: false,
      blocks: [],
      legacy: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/* -------------------------------------------------------------------------- *
 * Internal Store Helpers (shared by reducer & local mutators)
 * -------------------------------------------------------------------------- */

function allocateId(state, prefix) {
  let id;
  do {
    id = `${prefix}_fb_${(++state.seq).toString(36)}`;
  } while (
    findFacebookPerson(state, id) ||
    findFacebookPost(state, id) ||
    state.posts.some((post) => findFacebookComment(post, id)) ||
    state.stories.some((story) => story.id === id)
  );
  return id;
}

function resolvePerson(state, reference, create = false) {
  const owner = findFacebookPerson(state, reference);
  if (owner) return owner;
  const name = clean(reference);
  if (!create || !name || /[\r\n]/.test(name) || /^u_fb_[0-9a-z]+$/i.test(name)) {
    fail(`Unknown Facebook person: ${name}`);
  }
  const created = createPersonRecord(allocateId(state, 'u'), name);
  state.people.push(created);
  return created;
}

function setFriend(owner, status) {
  if (!FRIENDS.includes(status)) fail('Unknown friendship state.');
  if (status === 'none' && owner.friend !== 'none') owner.friendCycle += 1;
  owner.friend = status;
}

function pushNotification(state, type, actor, key, text, postId = '', collector = null) {
  const entry = {
    id: `n:${key}`,
    actor: actor.id,
    type,
    text,
    postId,
    time: 'Just now',
    read: false,
  };
  state.notifications.unshift(entry);
  if (collector) collector.push(entry);
  return entry;
}

function mentionsViewer(state, body) {
  const value = nameKey(body);
  return [nameKey(state.viewer.name), nameKey(state.viewer.id), 'viewer'].some((name) => {
    if (!name) return false;
    const pattern = name.replace(/[.*+?^${}()|[\]\\]/g, (match) => `\\${match}`);
    return new RegExp(`(?:^|[^\\p{L}\\p{N}_@])@${pattern}(?![\\p{L}\\p{N}_])`, 'u').test(value);
  });
}

function applyProfileInternal(state, fields, update, target, initializeFriend = false, strict = false) {
  if (!fields.person && !fields.name) fail('A profile requires a name or person.');
  if (update && strict && !fields.person) fail('A profile update requires an existing person.');
  const owner = resolvePerson(state, fields.person || fields.name, !strict || (!update && !fields.person));
  if (strict && target && owner.id !== target.id) {
    fail('Profile is outside the requested page.');
  }
  const friendHint = /^(?:true|false)$/i.test(fields.friends ?? '');
  for (const key of PROFILE_FIELDS) {
    if (key === 'friends' && friendHint) continue;
    if (!Object.hasOwn(fields, key) || (!update && owner.initialized && owner[key])) continue;
    const limit = ['bio', 'education', 'links', 'contact'].includes(key)
      ? 1200
      : ['avatar', 'cover'].includes(key)
        ? 2048
        : 220;
    const rawFieldVal = typeof fields[key] === 'string' ? fields[key].trim() : '';
    let value = ['avatar', 'cover'].includes(key) ? rawFieldVal : clean(fields[key], limit);
    if (['avatar', 'cover'].includes(key) && value) {
      const checked = safeFacebookUrl(value);
      if (!checked) {
        if (strict) fail('Profile images require HTTPS URLs.');
        value = '';
      } else {
        value = checked;
      }
    }
    if (key === 'name') {
      value = cleanFacebookDisplayName(value) || value;
      if (!value || /\n/.test(value)) {
        if (strict) fail('Profile name must be on one line.');
        value = value.replace(/[\r\n]+/g, ' ').trim();
        if (!value) continue;
      }
      const conflict = findFacebookPerson(state, value);
      if (conflict && conflict.id !== owner.id) {
        if (strict) fail('Profile name matches another person.');
        continue;
      }
    }
    owner[key] = value;
  }
  if (
    initializeFriend &&
    /^true$/i.test(fields.friends ?? '') &&
    owner.id !== state.viewer.id &&
    owner.friend === 'none' &&
    owner.friendCycle === 0
  ) {
    setFriend(owner, 'friends');
    if (/^(?:true|false)$/i.test(owner.friends)) owner.friends = '';
  }
  owner.initialized = true;
  return owner;
}

function addPostInternal(state, actor, data, { automatic = true, strict = false, notifications = null } = {}) {
  const body = clean(data.text, 12000);
  const rawImagesInput = Array.isArray(data.images) ? data.images : [];
  const multiSafeImages = [];
  for (const entry of rawImagesInput) {
    const u = safeFacebookUrl(typeof entry === 'string' ? entry : entry?.url || '');
    if (u && !multiSafeImages.includes(u)) {
      multiSafeImages.push(u);
      if (multiSafeImages.length >= 4) break;
    }
  }
  const rawImageStr = typeof data.image === 'string' ? data.image.trim() : '';
  const safeImage = safeFacebookUrl(rawImageStr);
  const rawImageFallback = (multiSafeImages.length > 0 || safeImage) ? '' : clean(rawImageStr, 2048);
  const cleanAlt = clean(data.alt, 300);
  let images = [];

  if (multiSafeImages.length > 0) {
    images = multiSafeImages.map((u, idx) => ({
      url: u,
      alt: cleanAlt || (multiSafeImages.length > 1 ? `Post photo ${idx + 1}` : 'Post photo'),
    }));
  } else if (safeImage) {
    images = [{ url: safeImage, alt: cleanAlt || 'Post photo' }];
  } else if (rawImageFallback) {
    if (strict && !cleanAlt) {
      fail('Post images require a valid photo or scene description.');
    } else {
      images = [{ url: '', alt: cleanAlt || clean(rawImageFallback, 300) || 'Post photo' }];
    }
  } else if (cleanAlt) {
    images = [{ url: '', alt: cleanAlt }];
  }

  if (!body && images.length === 0) fail('A post requires text or an image.');

  let audience = 'public';
  if (data.audience) {
    if (['public', 'friends'].includes(data.audience)) {
      audience = data.audience;
    } else if (strict) {
      fail('Unknown post audience.');
    }
  }

  const initialLikes = !strict && data.likes !== undefined && data.likes !== ''
    ? clampCount(data.likes, 999999999)
    : 0;
  const initialShares = !strict && data.shares !== undefined && data.shares !== ''
    ? clampCount(data.shares, 999999999)
    : 0;

  const post = {
    id: allocateId(state, 'p'),
    author: actor.id,
    time: clean(data.time, 80) || 'Just now',
    audience,
    text: body,
    images,
    music: clean(data.music, 240),
    taggedPeople: clean(data.people ?? data.taggedPeople, 240),
    location: clean(data.location, 240),
    feeling: clean(data.feeling, 120),
    likes: initialLikes,
    shares: initialShares,
    reaction: null,
    comments: [],
  };
  state.posts.unshift(post);
  if (isFacebookPostVisible(state, post)) state.feedIds.unshift(post.id);
  if (automatic && actor.id !== state.viewer.id && mentionsViewer(state, body)) {
    pushNotification(state, 'mention', actor, `mention:${post.id}`, 'mentioned you in a post.', post.id, notifications);
  }
  return post;
}

function addCommentInternal(state, post, parentId, actor, data, { automatic = true, strict = false, notifications = null } = {}) {
  if (!post) fail('Comment references an uncached post.');
  const parent = parentId ? findFacebookComment(post, parentId) : null;
  if (parentId && !parent) fail('Parent comment does not belong to the specified post.');
  if (parent && parent.chain.length >= 32) fail('Reply chain exceeds 32 levels.');

  const body = clean(data.text, 6000);
  const rawImage = typeof data.image === 'string' ? data.image.trim() : '';
  let image = safeFacebookUrl(rawImage);
  if (rawImage && !image) {
    if (strict) fail('Comment images require HTTPS URLs.');
    image = '';
  }
  if (!body && !image) fail('A comment requires text or an image.');

  const initialLikes = !strict && data.likes !== undefined && data.likes !== ''
    ? clampCount(data.likes, 999999999)
    : 0;
  const row = {
    id: allocateId(state, 'c'),
    author: actor.id,
    text: body,
    originalText: '',
    time: clean(data.time, 80) || 'Just now',
    likes: initialLikes,
    reaction: null,
    badge: !strict ? clean(data.badge, 60) : '',
    image,
    replies: [],
  };
  (parent ? parent.row.replies : post.comments).push(row);

  if (!automatic || actor.id === state.viewer.id) return row;
  if (parent?.row.author === state.viewer.id) {
    pushNotification(state, 'reply', actor, `reply:${row.id}`, 'replied to your comment.', post.id, notifications);
  } else if (post.author === state.viewer.id) {
    pushNotification(state, 'comment', actor, `comment:${row.id}`, 'commented on your post.', post.id, notifications);
  } else if (mentionsViewer(state, body)) {
    pushNotification(state, 'mention', actor, `mention:${row.id}`, 'mentioned you in a comment.', post.id, notifications);
  }
  return row;
}

function addStoryInternal(state, actor, data, { strict = false } = {}) {
  const body = clean(data.text, 1000);
  const rawImage = clean(data.image, 2048);
  const safeImage = safeFacebookUrl(rawImage);
  const altText = clean(data.alt || (!safeImage ? rawImage : '') || body, 300) || 'Story moment';
  if (strict && !safeImage) {
    fail('Stories require an HTTPS image.');
  }
  if (!body && !safeImage && !altText) {
    fail('A story requires text or a visual scene.');
  }
  const story = {
    id: allocateId(state, 's'),
    author: actor.id,
    image: { url: safeImage || '', alt: altText },
    text: body,
    time: clean(data.time, 80) || 'Just now',
    viewed: false,
    aiResponded: actor.id !== state.viewer.id,
  };
  state.stories.unshift(story);
  return story;
}

function applyEventInternal(state, fields, request, { strict = false, notifications = null } = {}) {
  const { type, target } = fields;
  if (!['like', 'share', 'friend_request', 'friend_accept'].includes(type) || !target) {
    fail('Invalid Facebook event.');
  }
  const friendship = type.startsWith('friend_');
  let post = null;
  let content = null;

  if (!friendship) {
    post = findFacebookPost(state, target);
    content = post;
    if (!post && type === 'like') {
      post = state.posts.find((item) => findFacebookComment(item, target)) || null;
      content = post ? findFacebookComment(post, target)?.row : null;
    }
    if (strict && request?.kind === 'relation') {
      fail('Post events are outside a friend operation.');
    }
    if (!content) return 'skipped';
    if (strict && ['post', 'comment', 'publish'].includes(request?.kind) && post.id !== request.postId) {
      fail('Event is outside the requested post.');
    }
    if (strict && request?.kind === 'profile' && post.author !== request.personId) {
      fail('Event is outside the requested profile.');
    }
  }

  const actor = resolvePerson(state, fields.actor, true);
  if (actor.id === state.viewer.id) fail('AI cannot act as the player.');

  if (friendship) {
    const targetPerson = findFacebookPerson(state, target);
    if (strict) {
      if (!['refresh', 'relation', 'demo'].includes(request?.kind) || targetPerson?.id !== state.viewer.id) {
        fail('Friend event is outside the request scope.');
      }
      if (request?.kind === 'relation' && actor.id !== request.personId) {
        fail('Friend event names the wrong person.');
      }
    } else if (targetPerson && targetPerson.id !== state.viewer.id) {
      return 'skipped';
    }
    const key = [type, actor.id, state.viewer.id, actor.friendCycle].join(':');
    if (state.events.some((event) => event.key === key)) return 'duplicate';
    if (type === 'friend_request' && actor.friend !== 'none') return 'noop';
    if (type === 'friend_accept' && actor.friend !== 'outgoing') return 'noop';
    setFriend(actor, type === 'friend_request' ? 'incoming' : 'friends');
    state.events.push({ key, postId: '' });
    pushNotification(
      state,
      type,
      actor,
      key,
      type === 'friend_request' ? 'sent you a friend request.' : 'accepted your friend request.',
      '',
      notifications
    );
    return 'applied';
  }

  const key = [type, actor.id, content.id].join(':');
  if (state.events.some((event) => event.key === key)) return 'duplicate';
  state.events.push({ key, postId: post.id });
  if (type === 'share') post.shares += 1;
  else content.likes += 1;
  if (content.author === state.viewer.id) {
    const line =
      type === 'share'
        ? 'shared your post.'
        : content === post
          ? 'liked your post.'
          : 'liked your comment.';
    pushNotification(state, type, actor, key, line, post.id, notifications);
  }
  return 'applied';
}

/**
 * Pure reducer applying an extracted `<facebook>` payload onto Facebook state.
 */
export function applyFacebookPayload(fbState, extracted, { viewerName = '玩家', request = null, strict = false } = {}) {
  const state = normalizeFacebookState(fbState, viewerName);
  const addedPosts = [];
  const addedComments = [];
  const addedNotifications = [];
  const updatedProfileIds = new Set();
  const updatedProfiles = [];
  let skippedEvents = 0;
  let applied = false;

  const trackProfile = (owner) => {
    if (owner && !updatedProfileIds.has(owner.id)) {
      updatedProfileIds.add(owner.id);
      updatedProfiles.push(owner);
    }
  };

  if (!extracted || !extracted.found || !extracted.ok) {
    return { state, applied: false, addedPosts, addedComments, addedNotifications, updatedProfiles, skippedEvents };
  }

  if (extracted.legacy) {
    const upgraded = upgradeLegacyFacebookSnapshot(extracted.legacy);
    if (state.viewer.coverColor && !upgraded.viewer.coverColor) {
      upgraded.viewer.coverColor = state.viewer.coverColor;
    }
    const allComments = [];
    const collectComments = (rows) => {
      for (const row of rows) {
        allComments.push(row);
        if (row.replies?.length) collectComments(row.replies);
      }
    };
    upgraded.posts.forEach((p) => collectComments(p.comments));
    return {
      state: upgraded,
      applied: true,
      addedPosts: [...upgraded.posts],
      addedComments: allComments,
      addedNotifications: [...upgraded.notifications],
      updatedProfiles: [upgraded.viewer, ...upgraded.people],
      skippedEvents: 0,
    };
  }

  const req = isPlainObject(request) ? { ...request } : null;
  const consumeRespondedPlayerStories = () => {
    const stories = Array.isArray(state.stories) ? state.stories : [];
    const viewerId = state.viewer?.id || 'viewer';
    if (!req || req.kind === 'refresh' || req.kind === 'feed') {
      for (const s of stories) {
        if (s && s.author === viewerId && !s.aiResponded) s.aiResponded = true;
      }
    } else if (req.kind === 'publish' && req.storyId) {
      for (const s of stories) {
        if (s && s.id === req.storyId && s.author === viewerId) s.aiResponded = true;
      }
    }
  };

  const blocks = Array.isArray(extracted.blocks) ? extracted.blocks : [];
  if (extracted.empty || blocks.length === 0) {
    if (extracted.empty && req) {
      consumeRespondedPlayerStories();
    }
    return { state, applied: false, addedPosts, addedComments, addedNotifications, updatedProfiles, skippedEvents };
  }

  if (strict) {
    if (!req || !ALLOWED[req.kind]) {
      fail('No Facebook command precedes this response.');
    }
    if (blocks.some((block) => !ALLOWED[req.kind].includes(block.kind))) {
      fail('Facebook block is outside the command scope.');
    }
  }

  let profileTarget = null;
  if (req?.kind === 'profile') {
    if (strict) {
      profileTarget = resolvePerson(state, req.personId || req.target, true);
      req.personId = profileTarget.id;
    } else if (req.personId || req.target) {
      try {
        profileTarget = resolvePerson(state, req.personId || req.target, true);
        req.personId = profileTarget.id;
      } catch {
        profileTarget = null;
      }
    }
  }

  // 1. Profiles & profile updates
  const cleanViewerKey = nameKey(viewerName);
  for (const { kind, fields: rawFields } of blocks) {
    if (kind !== 'profile' && kind !== 'profile-update') continue;
    const fields = { ...rawFields };
    if (
      !strict &&
      !fields.person &&
      fields.name &&
      (
        (cleanViewerKey && cleanViewerKey !== nameKey('玩家') && nameKey(fields.name) === cleanViewerKey) ||
        nameKey(fields.name) === nameKey(state.viewer.name)
      )
    ) {
      fields.person = 'viewer';
    }
    const initializeFriend = kind === 'profile' && (!strict || ['refresh', 'demo'].includes(req?.kind));
    if (strict) {
      const owner = applyProfileInternal(state, fields, kind === 'profile-update', profileTarget, initializeFriend, true);
      trackProfile(owner);
      applied = true;
    } else {
      try {
        const owner = applyProfileInternal(state, fields, kind === 'profile-update', null, initializeFriend, false);
        trackProfile(owner);
        applied = true;
      } catch {
        // Skip invalid profile block in relaxed mode.
      }
    }
  }

  // 2. Posts (in reverse order so newest-first listing stays newest-first in state.posts & feedIds)
  const batchPostsByAlias = new Map();
  const batchCommentsByAlias = new Map();
  const registerPostAlias = (rawAlias, postObj) => {
    const key = nameKey(rawAlias);
    if (!key || !postObj) return;
    batchPostsByAlias.set(key, postObj);
    if (key.startsWith('#')) batchPostsByAlias.set(key.slice(1), postObj);
  };

  const createdPostsRev = [];
  for (const { kind, fields } of [...blocks].reverse()) {
    if (kind !== 'post') continue;
    const runPost = () => {
      const actor = resolvePerson(state, fields.author, true);
      if (actor.id === state.viewer.id) fail('AI cannot publish as the player.');
      if (strict && profileTarget && actor.id !== profileTarget.id) {
        fail('Post author is outside the requested profile.');
      }
      const post = addPostInternal(state, actor, fields, {
        automatic: true,
        strict,
        notifications: addedNotifications,
      });
      if (!strict && fields.id) {
        registerPostAlias(fields.id, post);
      }
      createdPostsRev.push(post);
      applied = true;
    };
    if (strict) runPost();
    else {
      try {
        runPost();
      } catch {
        // Skip malformed post block in relaxed mode.
      }
    }
  }
  addedPosts.push(...createdPostsRev.reverse());

  // 2b. Stories
  for (const { kind, fields } of [...blocks].reverse()) {
    if (kind !== 'story') continue;
    const runStory = () => {
      const actor = resolvePerson(state, fields.author, true);
      if (actor.id === state.viewer.id) fail('AI cannot publish a story as the player.');
      addStoryInternal(state, actor, fields, { strict });
      applied = true;
    };
    if (strict) runStory();
    else {
      try {
        runStory();
      } catch {
        // Skip malformed story block in relaxed mode.
      }
    }
  }

  // 3. Comments
  const perPostCommentSeq = new Map();
  const isPlaceholderRootParent = (val, postRef, postObj) => {
    const k = nameKey(String(val || '').replace(/^[#@]+/, ''));
    if (!k) return true;
    if (['-', '—', '--', 'none', 'null', 'nil', 'root', 'top', '0', '无', '顶级', '一楼'].includes(k)) {
      return true;
    }
    if (postRef && k === nameKey(String(postRef).replace(/^[#@]+/, ''))) return true;
    if (postObj?.id && k === nameKey(postObj.id)) return true;
    return false;
  };
  const findLatestCommentByAuthorName = (postObj, rawAuthorRef) => {
    const targetKey = nameKey(String(rawAuthorRef || '').replace(/^@+/, ''));
    if (!targetKey || !postObj || !Array.isArray(postObj.comments)) return '';
    let matchedId = '';
    const walk = (list) => {
      for (const item of list) {
        if (!item) continue;
        const person = findFacebookPerson(state, item.author);
        if (person && nameKey(person.name) === targetKey) {
          matchedId = item.id;
        }
        if (Array.isArray(item.replies) && item.replies.length > 0) walk(item.replies);
      }
    };
    walk(postObj.comments);
    return matchedId;
  };

  for (const { kind, fields } of blocks) {
    if (kind !== 'comment') continue;
    const runComment = () => {
      const actor = resolvePerson(state, fields.author, true);
      if (actor.id === state.viewer.id) fail('AI cannot repeat the player’s comment.');
      let targetPost = null;
      const postRef = clean(fields.post, 120);
      if (strict) {
        if (req?.kind !== 'demo' && (!req?.postId || fields.post !== req.postId)) {
          fail('Comment is outside the requested post.');
        }
        targetPost = findFacebookPost(state, fields.post);
      } else {
        if (!postRef || postRef.toLowerCase() === 'latest') {
          targetPost = (req?.postId ? findFacebookPost(state, req.postId) : null) || state.posts[0] || null;
        } else {
          const cleanPostRef = postRef.replace(/^#+/, '');
          targetPost =
            batchPostsByAlias.get(nameKey(postRef)) ||
            batchPostsByAlias.get(nameKey(cleanPostRef)) ||
            findFacebookPost(state, postRef);
        }
        if (!targetPost) return;
      }
      const rawParent = clean(fields.parent, 120);
      let resolvedParent = fields.parent;
      if (!strict) {
        if (!rawParent || isPlaceholderRootParent(rawParent, postRef, targetPost)) {
          resolvedParent = '';
        } else {
          const cleanParentKey = nameKey(rawParent.replace(/^[#@]+/, ''));
          const scopedAlias = batchCommentsByAlias.get(`${targetPost.id}::${cleanParentKey}`);
          const globalAlias = batchCommentsByAlias.get(cleanParentKey);
          if (scopedAlias && findFacebookComment(targetPost, scopedAlias)) {
            resolvedParent = scopedAlias;
          } else if (globalAlias && findFacebookComment(targetPost, globalAlias)) {
            resolvedParent = globalAlias;
          } else if (findFacebookComment(targetPost, rawParent)) {
            resolvedParent = rawParent;
          } else if (findFacebookComment(targetPost, rawParent.replace(/^[#@]+/, ''))) {
            resolvedParent = rawParent.replace(/^[#@]+/, '');
          } else {
            const byAuthor = findLatestCommentByAuthorName(targetPost, rawParent);
            resolvedParent = byAuthor || '';
          }
        }
      }
      const row = addCommentInternal(state, targetPost, resolvedParent, actor, fields, {
        automatic: true,
        strict,
        notifications: addedNotifications,
      });
      if (!strict) {
        const nextSeq = (perPostCommentSeq.get(targetPost.id) || 0) + 1;
        perPostCommentSeq.set(targetPost.id, nextSeq);
        const autoKey = `c${nextSeq}`;
        if (!batchCommentsByAlias.has(`${targetPost.id}::${autoKey}`)) {
          batchCommentsByAlias.set(`${targetPost.id}::${autoKey}`, row.id);
        }
        if (!batchCommentsByAlias.has(autoKey)) {
          batchCommentsByAlias.set(autoKey, row.id);
        }
        if (fields.id) {
          const cleanIdKey = nameKey(String(fields.id).replace(/^[#@]+/, ''));
          if (cleanIdKey) {
            batchCommentsByAlias.set(`${targetPost.id}::${cleanIdKey}`, row.id);
            batchCommentsByAlias.set(cleanIdKey, row.id);
          }
        }
      }
      addedComments.push(row);
      applied = true;
    };
    if (strict) runComment();
    else {
      try {
        runComment();
      } catch {
        // Skip malformed comment block in relaxed mode.
      }
    }
  }

  // 4. Events
  for (const { kind, fields } of blocks) {
    if (kind !== 'event') continue;
    if (strict) {
      const outcome = applyEventInternal(state, fields, req, { strict: true, notifications: addedNotifications });
      if (outcome === 'skipped') skippedEvents += 1;
      else if (outcome === 'applied') applied = true;
    } else {
      try {
        const evFields = { ...fields };
        const rawTarget = clean(evFields.target, 120);
        if (rawTarget) {
          if (rawTarget.toLowerCase() === 'latest' && !String(evFields.type || '').startsWith('friend_')) {
            evFields.target = state.posts[0]?.id || rawTarget;
          } else if (batchPostsByAlias.has(nameKey(rawTarget))) {
            evFields.target = batchPostsByAlias.get(nameKey(rawTarget)).id;
          } else if (batchCommentsByAlias.has(nameKey(rawTarget))) {
            evFields.target = batchCommentsByAlias.get(nameKey(rawTarget));
          }
        }
        const outcome = applyEventInternal(state, evFields, req, { strict: false, notifications: addedNotifications });
        if (outcome === 'skipped') skippedEvents += 1;
        else if (outcome === 'applied') applied = true;
      } catch {
        skippedEvents += 1;
      }
    }
  }

  // 5. Relation updates
  for (const { kind, fields } of blocks) {
    if (kind !== 'relation-update') continue;
    const runRelation = () => {
      const owner = resolvePerson(state, fields.person, !strict);
      if (owner.id === state.viewer.id || (strict && req?.kind === 'relation' && owner.id !== req.personId)) {
        fail('Relationship is outside the request scope.');
      }
      if (Object.hasOwn(fields, 'friend')) {
        if (strict) {
          if (owner.friend === 'outgoing' && fields.friend === 'friends') {
            fail('Accepting an outgoing request requires a friend_accept event.');
          }
          if (owner.friend === 'incoming' && fields.friend === 'friends') {
            fail('Only the player can accept an incoming request.');
          }
        }
        setFriend(owner, fields.friend);
      }
      if (Object.hasOwn(fields, 'following')) {
        if (!['true', 'false'].includes(fields.following)) fail('following must be true or false.');
        owner.following = fields.following === 'true';
      }
      trackProfile(owner);
      applied = true;
    };
    if (strict) runRelation();
    else {
      try {
        runRelation();
      } catch {
        // Skip invalid relation update in relaxed mode.
      }
    }
  }

  if (applied) {
    consumeRespondedPlayerStories();
  }
  pruneFacebookState(state);
  return {
    state,
    applied,
    addedPosts,
    addedComments,
    addedNotifications,
    updatedProfiles,
    skippedEvents,
  };
}

/* -------------------------------------------------------------------------- *
 * Pure Local State Mutators (for storage.js & mock-host.js)
 * -------------------------------------------------------------------------- */

export function addFacebookPlayerPost(
  fbState,
  {
    text = '',
    image = '',
    images = [],
    alt = '',
    audience = 'public',
    music = '',
    taggedPeople = '',
    people = '',
    location = '',
    feeling = '',
    viewerName = '玩家',
  } = {}
) {
  const state = normalizeFacebookState(fbState, viewerName);
  const post = addPostInternal(
    state,
    state.viewer,
    {
      text,
      image,
      images,
      alt,
      audience,
      music,
      people: taggedPeople || people,
      location,
      feeling,
    },
    { automatic: false, strict: true }
  );
  pruneFacebookState(state);
  return { state, post };
}

export function addFacebookPlayerStory(fbState, { text = '', image = '', alt = '', viewerName = '玩家' } = {}) {
  const state = normalizeFacebookState(fbState, viewerName);
  const url = safeFacebookUrl(image);
  const cleanAlt = clean(alt, 300);
  const body = clean(text, 1000);
  if (!url && !cleanAlt && !body) fail('Stories require a photo or scene description.');
  const story = {
    id: allocateId(state, 's'),
    author: state.viewer.id,
    image: { url, alt: cleanAlt || body || 'Story photo' },
    text: body,
    time: 'Just now',
    viewed: false,
    aiResponded: false,
  };
  state.stories.unshift(story);
  pruneFacebookState(state);
  return { state, story };
}

export function addFacebookPlayerComment(
  fbState,
  { postId = '', parentCommentId = null, text = '', image = '', viewerName = '玩家' } = {}
) {
  const state = normalizeFacebookState(fbState, viewerName);
  const post = findFacebookPost(state, postId);
  if (!post) fail('Comment references an uncached post.');
  const comment = addCommentInternal(
    state,
    post,
    parentCommentId || null,
    state.viewer,
    { text, image },
    { automatic: false, strict: true }
  );
  syncUnreadCount(state);
  return { state, comment, post };
}

function applyReactionDelta(item, next, counted) {
  if (!counted(item.reaction) && counted(next)) item.likes += 1;
  if (counted(item.reaction) && !counted(next)) item.likes = Math.max(0, item.likes - 1);
  item.reaction = next;
}

export function toggleFacebookReaction(fbState, { postId = '', commentId = null, reaction = null } = {}) {
  const state = normalizeFacebookState(fbState);
  const post = findFacebookPost(state, postId);
  if (!post) return { state };

  if (commentId) {
    const entry = findFacebookComment(post, commentId);
    if (!entry) return { state };
    const nextReaction =
      reaction === null
        ? null
        : VALID_COMMENT_REACTIONS.has(reaction)
          ? entry.row.reaction === reaction
            ? null
            : reaction
          : entry.row.reaction;
    applyReactionDelta(entry.row, nextReaction, (v) => v === 'like');
    return { state };
  }

  if (reaction === 'share') {
    post.shares += 1;
    return { state };
  }

  if (reaction === null) {
    applyReactionDelta(post, null, Boolean);
    return { state };
  }

  if (VALID_POST_REACTIONS.has(reaction)) {
    const nextReaction = post.reaction === reaction ? null : reaction;
    applyReactionDelta(post, nextReaction, Boolean);
  }
  return { state };
}

export function applyFacebookRelationAction(fbState, { personId = '', name = '', action = '' } = {}) {
  const state = normalizeFacebookState(fbState);
  if (action === 'add_manual_friend') {
    const cleanName = clean(name || personId, 80);
    if (!cleanName) fail('请输入要添加的好友姓名。');
    const person = resolvePerson(state, cleanName, true);
    if (!person || person.id === state.viewer.id) fail('不能将自己添加为好友。');
    const previousRelation = { friend: person.friend, following: person.following };
    setFriend(person, 'friends');
    person.following = true;
    refreshFeed(state);
    return { state, person, previousRelation };
  }
  const person = findFacebookPerson(state, personId);
  if (!person || person.id === state.viewer.id) {
    fail('Unknown Facebook person.');
  }
  const previousRelation = { friend: person.friend, following: person.following };

  if (action === 'follow' || action === 'unfollow') {
    person.following = action === 'follow';
  } else {
    const transitions = {
      request: ['none', 'outgoing'],
      cancel: ['outgoing', 'none'],
      accept: ['incoming', 'friends'],
      decline: ['incoming', 'none'],
      unfriend: ['friends', 'none'],
    };
    const rule = transitions[action];
    if (!rule) fail(`Unknown Facebook relation action: ${action}`);
    const [from, to] = rule;
    if (person.friend !== from) {
      fail('This friendship has already changed.');
    }
    setFriend(person, to);
    refreshFeed(state);
  }

  return { state, person, previousRelation };
}

export function markFacebookRead(fbState, { notificationId = '', all = false } = {}) {
  const state = normalizeFacebookState(fbState);
  if (all) {
    state.notifications.forEach((n) => {
      n.read = true;
    });
  } else if (notificationId) {
    const item = state.notifications.find((n) => n.id === notificationId);
    if (item) item.read = true;
  }
  return { state: syncUnreadCount(state) };
}

/* -------------------------------------------------------------------------- *
 * Cache Record Introspection & Editing
 * -------------------------------------------------------------------------- */

function cacheRecordsInternal(state, type) {
  if (type === 'profiles') {
    return allPeople(state).map((record) => ({
      key: record.id,
      record,
      own: record === state.viewer,
    }));
  }
  if (type === 'comments') {
    const records = [];
    const walk = (post, rows, parents) => {
      rows.forEach((record) => {
        const path = [...parents, record.id];
        records.push({
          key: JSON.stringify([post.id, ...path]),
          record,
          postId: post.id,
          depth: parents.length,
        });
        walk(post, record.replies, path);
      });
    };
    state.posts.forEach((post) => walk(post, post.comments, []));
    return records;
  }
  if (!['posts', 'stories', 'notifications'].includes(type)) return [];
  return state[type].map((record) => ({ key: record.id, record }));
}

export function getFacebookCacheRecords(fbState, type) {
  const state = normalizeFacebookState(fbState);
  return cacheRecordsInternal(state, type);
}

export function getFacebookCacheFields(type, item) {
  const fields = CACHE_FIELDS[type];
  if (!fields) return [];
  if (type === 'profiles' && item && !item.own) {
    return [...fields, ['friend', 'Friendship', FRIENDS], ['following', 'Following', 'checkbox']];
  }
  return fields;
}

export function getFacebookCacheValues(type, item) {
  const record = item?.record || {};
  return Object.fromEntries(
    getFacebookCacheFields(type, item).map(([key, , control]) => {
      if (key === 'images') {
        return [key, (Array.isArray(record.images) ? record.images : []).map((img) => img.url).filter(Boolean).join('\n')];
      }
      if (key === 'image' && type === 'stories') {
        return [key, record.image?.url || ''];
      }
      return [key, control === 'checkbox' ? Boolean(record[key]) : String(record[key] ?? '')];
    })
  );
}

export function deleteFacebookPostState(fbState, { postId = '' } = {}) {
  const state = normalizeFacebookState(fbState);
  const cleanId = clean(postId, 120);
  if (!cleanId) return { state, deleted: false, deletedId: '' };

  const target = findFacebookPost(state, cleanId);
  const resolvedId = target ? target.id : cleanId;
  const before = state.posts.length;
  state.posts = state.posts.filter((p) => p.id !== resolvedId);
  state.feedIds = state.feedIds.filter((id) => id !== resolvedId);
  const deleted = state.posts.length < before;
  if (deleted) {
    state.notifications = state.notifications.filter(
      (n) => n.target !== resolvedId && n.postId !== resolvedId
    );
    state.unreadCount = state.notifications.filter((n) => !n.read).length;
  }
  return { state, deleted, deletedId: deleted ? resolvedId : '' };
}

export function deleteFacebookCommentState(fbState, { postId = '', commentId = '' } = {}) {
  const state = normalizeFacebookState(fbState);
  const cleanPostId = clean(postId, 120);
  const cleanCommentId = clean(commentId, 120);
  if (!cleanPostId || !cleanCommentId) {
    return { state, deleted: false, removedCount: 0 };
  }
  const post = findFacebookPost(state, cleanPostId);
  if (!post || !Array.isArray(post.comments)) {
    return { state, deleted: false, removedCount: 0 };
  }

  const countSubtree = (node) =>
    1 + (Array.isArray(node?.replies) ? node.replies.reduce((s, r) => s + countSubtree(r), 0) : 0);

  let removedCount = 0;
  const removedIds = new Set();
  const collectIds = (node) => {
    if (!node) return;
    if (node.id) removedIds.add(node.id);
    if (Array.isArray(node.replies)) node.replies.forEach(collectIds);
  };

  const pruneComments = (list) => {
    const out = [];
    for (const item of Array.isArray(list) ? list : []) {
      if (!item) continue;
      if (item.id === cleanCommentId) {
        removedCount += countSubtree(item);
        collectIds(item);
        continue;
      }
      if (Array.isArray(item.replies) && item.replies.length > 0) {
        item.replies = pruneComments(item.replies);
      }
      out.push(item);
    }
    return out;
  };

  post.comments = pruneComments(post.comments);
  if (removedCount > 0 && removedIds.size > 0) {
    state.notifications = state.notifications.filter(
      (n) => !removedIds.has(n.target) && !removedIds.has(n.commentId)
    );
    state.unreadCount = state.notifications.filter((n) => !n.read).length;
  }
  return { state, deleted: removedCount > 0, removedCount };
}

export function applyFacebookCacheEdit(fbState, { type = '', key = '', base = null, values = null, coverColor = '' } = {}) {
  const state = normalizeFacebookState(fbState);

  if (type === 'coverColor') {
    state.viewer.coverColor = safeColor(coverColor);
    return { state };
  }

  const records = cacheRecordsInternal(state, type);
  const matches = records.filter((item) => item.key === key);
  if (matches.length !== 1) {
    fail('This record is no longer available or has an ambiguous ID.');
  }
  const item = matches[0];
  const current = getFacebookCacheValues(type, item);
  const baseline = isPlainObject(base) ? base : current;
  const submitted = isPlainObject(values) ? values : {};
  const changes = {};

  for (const [field, label, control, limit] of getFacebookCacheFields(type, item)) {
    if (!Object.hasOwn(submitted, field) || submitted[field] === baseline[field]) continue;
    if (current[field] !== baseline[field]) {
      fail(`${label} changed while you were editing. Reopen the record and try again.`);
    }
    const input = submitted[field];
    if (control === 'checkbox') {
      if (typeof input !== 'boolean') fail(`${label} must be on or off.`);
      changes[field] = input;
    } else if (Array.isArray(control)) {
      if (!control.includes(input)) fail(`Choose a valid ${label.toLowerCase()}.`);
      changes[field] = input;
    } else if (control === 'number') {
      const strVal = String(input ?? '').trim();
      if (!/^\d{1,9}$/.test(strVal)) fail(`${label} must be a whole number from 0 to 999,999,999.`);
      changes[field] = Number(strVal);
    } else if (control === 'urls') {
      const lines = String(input ?? '')
        .split(/\r?\n/)
        .map((v) => v.trim())
        .filter(Boolean);
      if (lines.length > 20 || lines.some((v) => !safeFacebookUrl(v))) {
        fail('Use up to 20 valid HTTPS image URLs.');
      }
      changes[field] = lines.map((v) => {
        const url = safeFacebookUrl(v);
        return item.record.images.find((img) => img.url === url) || { url, alt: 'Post photo' };
      });
    } else if (control === 'url') {
      const rawUrl = typeof input === 'string' ? input.trim() : '';
      if (rawUrl && !safeFacebookUrl(rawUrl)) {
        fail(`${label} needs a valid HTTPS address or image.`);
      }
      changes[field] = rawUrl ? safeFacebookUrl(rawUrl) : '';
    } else {
      const value = clean(input, limit);
      changes[field] = value;
    }
  }

  if (Object.keys(changes).length === 0) {
    return { state };
  }

  const record = item.record;
  if (type === 'profiles') {
    const profilePatch = Object.fromEntries(
      Object.entries(changes).filter(([field]) => PROFILE_FIELDS.includes(field))
    );
    if (Object.keys(profilePatch).length > 0) {
      applyProfileInternal(state, { person: record.id, ...profilePatch }, true, record, false, true);
    }
    if (Object.hasOwn(changes, 'friend')) {
      setFriend(record, changes.friend);
      refreshFeed(state);
    }
    if (Object.hasOwn(changes, 'following')) {
      record.following = changes.following;
    }
    return { state: syncUnreadCount(state) };
  }

  const next = { ...record, ...changes };
  if (type === 'stories' && Object.hasOwn(changes, 'image')) {
    if (!changes.image) fail('A story needs an image URL.');
    changes.image = { ...record.image, url: changes.image };
  }
  if (type === 'posts' && !next.text && !next.images.length) fail('A post needs text or an image.');
  if (type === 'comments' && !next.text && !next.image) fail('A comment needs text or an image.');
  if (type === 'notifications' && !next.text) fail('A notification needs text.');

  Object.assign(record, changes);
  if (type === 'posts' && Object.hasOwn(changes, 'audience')) {
    delete record.legacyVisible;
    refreshFeed(state);
  }
  return { state: syncUnreadCount(state) };
}

/* -------------------------------------------------------------------------- *
 * Bilingual Translation Helper
 * -------------------------------------------------------------------------- */

/**
 * Splits `Original⟡中文译文⟡` text into original + translation parts.
 */


export function splitFacebookTranslation(text) {
  return splitMultiPairBilingualText(text);
}

/* -------------------------------------------------------------------------- *
 * Commands, Context & Prompt Builders
 * -------------------------------------------------------------------------- */

export function buildFacebookCommandHeader(kind, target = '') {
  const label = FACEBOOK_COMMANDS[kind];
  if (!label) fail('Unknown Facebook command.');
  return ['profile', 'post'].includes(kind) ? `${label}：${clean(target)}` : label;
}

export function readFacebookCommand(message) {
  const line = String(message ?? '').trim();
  for (const [kind, label] of Object.entries(FACEBOOK_COMMANDS)) {
    if (kind === 'profile' || kind === 'post') {
      if (line.startsWith(`${label}：`) || line.startsWith(`${label}:`)) {
        const target = line.slice(label.length + 1).trim();
        if (target && target.length <= 160 && !/[\r\n\x00-\x1f]/.test(target)) {
          return { kind, target };
        }
      }
    } else if (line === label) {
      return { kind, target: '' };
    }
  }
  return null;
}

function formatFacebookImagePromptToken(img, defaultAlt = 'Post photo', uploadedFallback = '玩家上传了一张手机照片') {
  if (!img) return '';
  const url = typeof img.url === 'string' ? img.url.trim() : '';
  const rawAlt = clean(img.alt, 300);
  const meaningfulAlt = rawAlt && rawAlt !== defaultAlt && rawAlt !== 'Post photo' && rawAlt !== 'Story photo' ? rawAlt : '';
  if (url.startsWith('data:')) {
    return meaningfulAlt ? `[上传照片：${meaningfulAlt}]` : `[${uploadedFallback}]`;
  }
  if (url && meaningfulAlt) return `${meaningfulAlt} (${url})`;
  return url || meaningfulAlt || rawAlt;
}

function summarizeFacebookPostMediaForPrompt(post) {
  if (!Array.isArray(post?.images) || post.images.length === 0) return '';
  const count = post.images.length;
  const img0 = post.images[0];
  const rawAlt = clean(img0?.alt, 140);
  const meaningfulAlt = rawAlt && !/^Post photo(?: \d+)?$/i.test(rawAlt) ? rawAlt : '';
  const countTag = count > 1 ? ` ×${count}张` : '';
  if (meaningfulAlt) return `[配图${countTag}：${meaningfulAlt}]`;
  if (post.images.some((im) => typeof im?.url === 'string' && im.url.trim())) return `[配图：照片${countTag}]`;
  return '';
}

export function buildFacebookContextObject(fbState, request = { kind: 'refresh' }) {
  const state = normalizeFacebookState(fbState);
  const req = isPlainObject(request) ? request : { kind: 'refresh' };

  const identity = (id) => {
    const owner = findFacebookPerson(state, id);
    return owner ? { id: owner.id, name: owner.name } : { id };
  };
  const relation = (owner) => ({
    ...identity(owner.id),
    friend: owner.friend,
    following: owner.following,
  });
  const summary = (post) => {
    const mediaNote = summarizeFacebookPostMediaForPrompt(post);
    const textHead = post.text.slice(0, 180);
    return {
      id: post.id,
      author: identity(post.author),
      text_start: [textHead, mediaNote].filter(Boolean).join(' '),
    };
  };
  const rowContext = (row) => ({
    id: row.id,
    author: identity(row.author),
    text: row.text,
    ...(row.image
      ? { image: row.image.startsWith('data:') ? '[玩家上传了评论配图]' : row.image }
      : {}),
    ...(row.replies.length ? { replies: row.replies.map(rowContext) } : {}),
  });

  const result = { viewer: identity(state.viewer.id) };

  if (['refresh', 'feed'].includes(req.kind)) {
    result.recent_feed = state.feedIds
      .map((id) => findFacebookPost(state, id))
      .filter(Boolean)
      .map(summary);
    if (req.kind === 'refresh') {
      result.people = state.people.map((owner) => ({
        ...relation(owner),
        profile: Object.fromEntries(
          PROFILE_FIELDS.filter(
            (key) => key !== 'name' && owner[key] && !String(owner[key]).startsWith('data:')
          ).map((key) => [key, owner[key]])
        ),
      }));
    }
  }

  if (req.personId) {
    const owner = findFacebookPerson(state, req.personId);
    if (owner) {
      result.person = { ...relation(owner), initialized: owner.initialized };
      if (req.kind === 'profile') {
        result.recent_posts = getFacebookProfilePosts(state, owner.id).map(summary);
      }
    }
  }

  if (req.kind === 'relation') {
    result.player_action = req.action;
    if (req.previousRelation) result.previous_relation = req.previousRelation;
  }

  if (req.storyId) {
    const story = state.stories.find((item) => item.id === req.storyId);
    if (story) {
      result.player_story = {
        id: story.id,
        text: story.text,
        image: formatFacebookImagePromptToken(story.image, 'Story photo', '玩家上传了一张快拍照片'),
      };
    }
  }

  if (req.postId) {
    const post = findFacebookPost(state, req.postId);
    if (!post) fail('This post is no longer in the Facebook cache.');
    result.post = {
      id: post.id,
      author: identity(post.author),
      text: post.text,
      audience: post.audience,
      comments: post.comments.map(rowContext),
    };
    if (post.images.length) {
      result.post.images = post.images
        .map((img) => formatFacebookImagePromptToken(img, 'Post photo', '玩家上传了一张手机照片'))
        .filter(Boolean);
    }
    if (req.commentId) {
      const entry = findFacebookComment(post, req.commentId);
      if (!entry) fail('The player’s comment is no longer in the Facebook cache.');
      result.player_comment = rowContext(entry.row);
      result.reply_chain = entry.chain
        .slice(0, -1)
        .map((row) => ({ id: row.id, author: identity(row.author), text: row.text }));
    }
  }

  return result;
}

export function buildFacebookRoutePrompt(fbState, request = { kind: 'refresh' }) {
  const req = isPlainObject(request) ? request : { kind: 'refresh' };
  const kind = FACEBOOK_COMMANDS[req.kind] ? req.kind : 'refresh';
  const header = buildFacebookCommandHeader(kind, req.target || '');
  const contextObj = buildFacebookContextObject(fbState, { ...req, kind });
  const contextJson = JSON.stringify(contextObj).replaceAll('{{', '\\u007b\\u007b');
  return [`FB_ROUTE ${header}`, `FB_CONTEXT ${contextJson}`, FACEBOOK_OUTPUT_INSTRUCTION].join('\n');
}

function formatFacebookCommentSnippetForPrompt(commentObj, maxLen = 72, { splitTrans = true } = {}) {
  const raw = splitTrans ? splitFacebookTranslation(commentObj?.text).original : commentObj?.text;
  const body = clean(raw, maxLen);
  if (commentObj?.image) {
    return body ? `${body} [评论配图]` : '[评论配图]';
  }
  return body;
}

function buildFacebookMemorySummary(fbState) {
  const state = normalizeFacebookState(fbState);
  const lines = [];
  const viewerMeta = [state.viewer.work, state.viewer.location, state.viewer.education].filter(Boolean).join(' · ');
  lines.push(
    state.viewer.initialized
      ? `- 玩家本人主页（viewer）：${state.viewer.name}${viewerMeta ? `（${viewerMeta}）` : ''}`
      : `- 玩家本人主页（viewer）：${state.viewer.name}（尚未初始化职业/城市/学校/简介）`
  );
  const fmtFbPerson = (p) => `${p.name}${p.work ? `(${clean(p.work, 22)})` : ''}`;
  const friends = state.people.filter((p) => p.friend === 'friends').map(fmtFbPerson);
  const incoming = state.people.filter((p) => p.friend === 'incoming').map((p) => p.name);
  const outgoing = state.people.filter((p) => p.friend === 'outgoing').map((p) => p.name);
  const publicPages = state.people.filter((p) => p.friend === 'none').map(fmtFbPerson);
  if (friends.length) lines.push(`- 已加双向好友（${friends.length}）：${friends.slice(0, 50).join('、')}`);
  if (incoming.length) lines.push(`- 待处理好友申请：${incoming.slice(0, 20).join('、')}`);
  if (outgoing.length) lines.push(`- 已发出待对方验证的好友申请：${outgoing.slice(0, 20).join('、')}`);
  if (publicPages.length) lines.push(`- 已建档公共机构主页与未加好友人物（${publicPages.length}）：${publicPages.slice(0, 35).join('、')}`);
  lines.push('- 主页唯一命名约束：凡上方已建档的人物与机构再次发帖/评论/发快拍时，必须 100% 原样复用既有姓名或机构本名（公共企业/院校/机构的【主页显示大名 name】直接用正式简称如 Apex Global、远山集团，勿在大名后生硬拼接“官方主页 / 官方账号 / Official Facebook Page”后缀，防止同一主体分裂成两个主页）！');
  if (state.unreadCount > 0) lines.push(`- 未读通知：${state.unreadCount} 条`);

  const visiblePosts = state.feedIds
    .map((id) => findFacebookPost(state, id))
    .filter(Boolean)
    .slice(0, 4);

  const countCommentsTree = (list) =>
    (Array.isArray(list) ? list : []).reduce(
      (sum, item) => sum + (item ? 1 + countCommentsTree(item.replies) : 0),
      0
    );

  if (visiblePosts.length === 0) {
    lines.push('- Facebook 信息流暂无已缓存动态。');
  } else {
    for (const post of visiblePosts) {
      const author = findFacebookPerson(state, post.author)?.name || post.author;
      const textSnippet = clean(splitFacebookTranslation(post.text).original, 72);
      const mediaNote = summarizeFacebookPostMediaForPrompt(post);
      const snippet = [textSnippet, mediaNote].filter(Boolean).join(' ') || '[图片动态]';
      const totalComments = countCommentsTree(post.comments);
      lines.push(`- [${post.id}] ${author}（${post.time}）：${snippet}（赞 ${post.likes} / 评 ${totalComments}）`);
      if (Array.isArray(post.comments) && post.comments.length > 0) {
        const commentPreviews = post.comments.slice(-3).map((c) => {
          const cAuthor = findFacebookPerson(state, c.author)?.name || c.author;
          const cText = formatFacebookCommentSnippetForPrompt(c, 36);
          const replyHint = Array.isArray(c.replies) && c.replies.length > 0 ? `(+${c.replies.length}条回复)` : '';
          return `[${c.id}] ${cAuthor}：「${cText}」${replyHint}`;
        });
        lines.push(`  └ 已有评论 ID（可用 parent= 追评盖楼）：${commentPreviews.join('；')}`);
      }
    }
  }
  return lines.join('\n');
}

export function buildFacebookTurnPrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  fbState = null,
  includeBuiltinFormat = true,
} = {}) {
  const state = normalizeFacebookState(fbState, userName);
  const summaryLines = buildFacebookMemorySummary(state);
  const personaLine = clean(userPersona, 260) ? `玩家人设参考：${clean(userPersona, 260)}` : '';

  if (!includeBuiltinFormat) {
    return [
      '[赛博小手机 · Facebook 社交记忆同步（当前由挂载世界书接管格式规则）]',
      `以下为「${userName}」在赛博小手机 Facebook 中的最新动态与人际关系摘要，供「${charName}」在线下剧情中自然衔接：`,
      personaLine,
      summaryLines,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    '[赛博小手机 · Facebook 社交协议（对用户正文不可见）]',
    '1. 静默原则：当剧情未涉及刷 Facebook、发帖、评论、看主页或好友互动时，不要输出 <facebook> 数据块。',
    '2. 触发原则：当收到 FB_ROUTE 或玩家在剧情中刷 Facebook / 发帖 / 评论 / 加好友时，请在正文最末尾附带极简竖线行格式的 <facebook>...</facebook> 数据块（每行一条，无需写方括号和字段名；行内换行写 \\n，外语后可紧跟 ⟡自然中文翻译⟡）：',
    '<facebook>',
    'profile|角色姓名|职业或身份|所在城市|个人简介|friends',
    'post|p1|作者姓名|5m|public|English post or dynamic⟡中文译文⟡|可选配图画面简述',
    'comment|p1|评论人姓名|2m|Reply text⟡中文译文⟡',
    'story|作者姓名|画面简述|快拍短句⟡中文译文⟡',
    'like|点赞人姓名|p1',
    'friend_request|申请人姓名',
    '</facebook>',
    '   - 严禁以玩家身份发布 post / comment / story / like；若确实无新变化，输出 <facebook></facebook>。',
    personaLine,
    '3. 当前 Facebook 社交摘要：',
    summaryLines,
  ]
    .filter(Boolean)
    .join('\n');
}

export function collectPendingFacebookVisionImages(fbState, { targetPostId = '' } = {}) {
  const state = normalizeFacebookState(fbState);
  const viewerId = state?.viewer?.id || 'viewer';
  const urls = [];
  const labels = [];
  const addUrl = (rawU, desc) => {
    const u = safeFacebookUrl(rawU);
    if (!u || urls.includes(u) || urls.length >= 4) return;
    urls.push(u);
    labels.push(`多模态附图#${urls.length}：${desc}`);
  };

  // 1. Unresponded player stories (independent of local UI `viewed` preview state)
  if (!targetPostId) {
    for (const s of (Array.isArray(state.stories) ? state.stories : [])) {
      if (s && s.author === viewerId && !s.aiResponded && s.image?.url) {
        addUrl(s.image.url, `玩家刚发布的快拍（storyId=${s.id}）`);
      }
      if (urls.length >= 4) break;
    }
  }

  // 2. Pending player posts (no NPC comment yet) and trailing player photo comments/replies
  for (const post of (Array.isArray(state.posts) ? state.posts : [])) {
    if (!post || !post.id) continue;
    if (targetPostId && post.id !== targetPostId) continue;
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const hasNpcComment = comments.some((c) => c && c.author !== viewerId);
    if (post.author === viewerId && (!hasNpcComment || targetPostId)) {
      const pImgs = Array.isArray(post.images) ? post.images : [];
      pImgs.forEach((im, idx) => {
        if (im?.url) {
          addUrl(
            im.url,
            `玩家动态（postId=${post.id}）${pImgs.length > 1 ? `第${idx + 1}张配图` : '配图'}`
          );
        }
      });
    }
    const trailingPlayerComments = [];
    for (let i = comments.length - 1; i >= 0; i -= 1) {
      const c = comments[i];
      if (!c) continue;
      if (c.author === viewerId) {
        const hasNpcNested = Array.isArray(c.replies) && c.replies.some((r) => r && r.author !== viewerId);
        if (!hasNpcNested) trailingPlayerComments.unshift(c);
      } else {
        break;
      }
    }
    for (const c of trailingPlayerComments) {
      if (c.image) addUrl(c.image, `玩家评论（postId=${post.id}, commentId=${c.id}）配图`);
    }
    for (const c of comments) {
      if (!c || !Array.isArray(c.replies) || c.replies.length === 0) continue;
      const trailingReplies = [];
      for (let j = c.replies.length - 1; j >= 0; j -= 1) {
        const r = c.replies[j];
        if (!r) continue;
        if (r.author === viewerId) trailingReplies.unshift(r);
        else break;
      }
      for (const r of trailingReplies) {
        if (r.image) addUrl(r.image, `玩家楼中楼回复（postId=${post.id}, parent=${c.id}）配图`);
      }
    }
    if (urls.length >= 4) break;
  }

  return { urls, labels };
}

function collectPendingFacebookActivities(state) {
  const viewerId = state?.viewer?.id || 'viewer';
  const items = [];
  for (const s of Array.isArray(state?.stories) ? state.stories : []) {
    if (!s || !s.id || s.author !== viewerId || s.aiResponded) continue;
    const textSnippet = clean(splitFacebookTranslation(s.text).original, 72);
    const rawAlt = clean(splitFacebookTranslation(s.image?.alt).original, 72);
    const meaningfulAlt = rawAlt && !/^Story photo$/i.test(rawAlt) ? rawAlt : '';
    const mediaNote = s.image?.url
      ? `[快拍配图${meaningfulAlt ? `：${meaningfulAlt}` : ''}]`
      : (meaningfulAlt ? `[快拍画面：${meaningfulAlt}]` : '');
    const snippet = [textSnippet, mediaNote].filter(Boolean).join(' ') || '[图片快拍]';
    items.push(`- [待回应新快拍 | storyId=${s.id}] 玩家刚发布限时快拍：「${snippet}」`);
  }
  for (const post of Array.isArray(state?.posts) ? state.posts : []) {
    if (!post || !post.id) continue;
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const hasNpcComment = comments.some((c) => c && c.author !== viewerId);

    if (post.author === viewerId && !hasNpcComment) {
      const textSnippet = clean(splitFacebookTranslation(post.text).original, 84);
      const mediaNote = summarizeFacebookPostMediaForPrompt(post);
      const snippet = [textSnippet, mediaNote].filter(Boolean).join(' ') || '[图片动态]';
      items.push(`- [待回应新动态 | postId=${post.id}] 玩家刚发动态：「${snippet}」`);
    }

    const trailingPlayerComments = [];
    for (let i = comments.length - 1; i >= 0; i -= 1) {
      const c = comments[i];
      if (!c) continue;
      if (c.author === viewerId) {
        const hasNpcNested = Array.isArray(c.replies) && c.replies.some((r) => r && r.author !== viewerId);
        if (!hasNpcNested) trailingPlayerComments.unshift(c);
      } else {
        break;
      }
    }
    for (const c of trailingPlayerComments) {
      items.push(
        `- [待回应新评论 | postId=${post.id} | commentId=${c.id}] 玩家评论：「${formatFacebookCommentSnippetForPrompt(c, 72)}」`
      );
    }

    for (const c of comments) {
      if (!c || !Array.isArray(c.replies) || c.replies.length === 0) continue;
      const trailingReplies = [];
      for (let j = c.replies.length - 1; j >= 0; j -= 1) {
        const r = c.replies[j];
        if (!r) continue;
        if (r.author === viewerId) trailingReplies.unshift(r);
        else break;
      }
      for (const r of trailingReplies) {
        items.push(
          `- [待回应楼中楼 | postId=${post.id} | parent=${c.id}] 玩家回复：「${formatFacebookCommentSnippetForPrompt(r, 72)}」`
        );
      }
    }

    if (items.length >= 6) break;
  }
  return items.slice(0, 6);
}

/**
 * Builds `orderedPrompts` for `runBackgroundGeneration` in silent Facebook refresh/publish/comment/relation flows.
 */
export function buildStandaloneFacebookPrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  fbState = null,
  request = { kind: 'refresh' },
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const state = normalizeFacebookState(fbState, userName);
  const req = isPlainObject(request) ? request : { kind: 'refresh' };
  const kind = FACEBOOK_COMMANDS[req.kind] ? req.kind : 'refresh';
  const pendingItems = kind === 'refresh' || kind === 'feed' || kind === 'post'
    ? collectPendingFacebookActivities(state)
    : [];

  const recentStory = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = clean(msg?.name || (msg?.is_user ? userName : charName), 32) || '对话';
      const body = stripFacebookBlockForDisplay(String(msg?.mes || '')).slice(0, 220);
      return `${speaker}：${body}`;
    })
    .filter(Boolean)
    .join('\n');

  const systemLines = [
    '你是「赛博小手机 · Facebook 社交」后台实时生成引擎。',
    '只输出一个 <facebook>...</facebook> 数据块，不要输出额外解释、前缀列表圆点（- 或 *）或 Markdown 代码块围栏。',
    '若外语角色发帖或评论，鼓励在原文后紧跟 ⟡自然中文翻译⟡ 形成双语切换体验；同一条动态内换行请写成 \\n。',
  ];

  if (includeBuiltinFormat) {
    systemLines.push(
      '请直接使用以下极简竖线（|）逐行格式（无需写方括号和 key=，每行一条记录）：',
      '<facebook>',
      'profile|角色姓名|职业或身份|所在城市|个人简介|friends',
      'post|p1|作者姓名|5m|public|动态正文内容⟡中文译文⟡|可选配图画面简述',
      'comment|c1|p1|一楼评论人|3m|一楼评论内容⟡中文译文⟡',
      'comment|c2|p1|回复人姓名|1m|楼中楼回复内容⟡中文译文⟡|c1',
      'story|作者姓名|快拍画面简述|快拍短句⟡中文译文⟡',
      'like|点赞人姓名|p1',
      'share|转发人姓名|p1',
      'friend_request|申请人姓名',
      'friend_accept|通过人姓名',
      '</facebook>',
      '填写说明：',
      '1. 新发动态第2列填临时编号（如 p1、p2），一楼评论标 c1、c2…，紧随其后的楼中楼回复在最末列填父评论 ID（如 c1 或已有评论 c_fb_1）即可自动折叠挂载为楼中楼回复树。',
      '2. post 按从新到旧排列；配图无需编造假网址，直接在第7列写一句画面简述即可渲染为精美场景卡片（无配图可省略第7列）。',
      '3. 严禁代替玩家（viewer）发帖、评论或点赞；若确实无需新增任何内容，直接返回 <facebook></facebook>。'
    );
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push(`\n【挂载的 Facebook 世界书规则】\n${String(worldbookText).trim()}`);
  }

  const describePostCommentsForPrompt = (postObj) => {
    if (!postObj || !Array.isArray(postObj.comments) || postObj.comments.length === 0) return '';
    const out = [];
    const walk = (list, depth = 0) => {
      for (const c of list) {
        if (!c || out.length >= 10) break;
        const cAuthor = findFacebookPerson(state, c.author)?.name || c.author;
        const cBody = formatFacebookCommentSnippetForPrompt(c, 64);
        out.push(`${depth > 0 ? '  ↳ ' : '- '}[${c.id}] ${cAuthor}：「${cBody}」`);
        if (Array.isArray(c.replies) && c.replies.length > 0) walk(c.replies, depth + 1);
      }
    };
    walk(postObj.comments, 0);
    return out.length > 0 ? `当前评论树（可用 parent=评论ID 追评盖楼）：\n${out.join('\n')}` : '';
  };

  let targetLabel = req.target || '';
  const focusLines = [];
  const lastBatchFbBlacklist =
    (kind === 'refresh' || kind === 'feed') && state.feedIds.length > 0
      ? [
          '【上一轮刚刷出过的动态 · 防撞车黑名单（严禁重复相同生活事件、雷同打卡/歌单或换皮复读，本轮必须推进新时间切片或换新熟人视角！）】',
          ...state.feedIds
            .slice(0, 6)
            .map((id) => findFacebookPost(state, id))
            .filter(Boolean)
            .map((p) => {
              const pAuth = findFacebookPerson(state, p.author)?.name || p.author;
              const orig = clean(splitFacebookTranslation(p.text).original, 76);
              const mediaHint = summarizeFacebookPostMediaForPrompt(p);
              return `- ${pAuth}（${p.audience}）：「${[orig, mediaHint].filter(Boolean).join(' ')}」`;
            }),
        ].join('\n')
      : '';

  if (kind === 'profile' && (req.personId || req.target)) {
    const p = findFacebookPerson(state, req.personId || req.target);
    targetLabel = p?.name || req.target || req.personId || '';
    focusLines.push(`【当前动作：查看「${targetLabel}」的 Facebook 主页】请补充或更新该角色的个人主页档案与 3–4 条近期生活动态（附熟人评论与楼中楼互动）。`);
  } else if (kind === 'publish' && req.storyId) {
    const story = state.stories.find((item) => item.id === req.storyId);
    if (story) {
      const caption = clean(splitFacebookTranslation(story.text).original, 140);
      const media = formatFacebookImagePromptToken(story.image, 'Story photo', '玩家上传了一张快拍照片');
      const description = [...new Set([caption, media].filter(Boolean))].join(' ');
      focusLines.push(`【当前动作：玩家刚发出 Facebook 快拍】${description}`);
    }
  } else if ((kind === 'post' || kind === 'comment' || kind === 'publish') && req.postId) {
    const p = findFacebookPost(state, req.postId);
    targetLabel = p?.id || req.postId;
    if (p) {
      const pAuthor = findFacebookPerson(state, p.author)?.name || p.author;
      const pText = clean(p.text, 1600);
      const pMedia = summarizeFacebookPostMediaForPrompt(p);
      const pSnippet = [pText, pMedia].filter(Boolean).join(' ') || '[图片动态]';
      focusLines.push(`【目标动态 ID：${p.id}】作者：${pAuthor}｜完整内容：「${pSnippet}」`);
      const existingTree = describePostCommentsForPrompt(p);
      if (existingTree) focusLines.push(existingTree);
      if (req.commentId) {
        const foundC = findFacebookComment(p, req.commentId);
        if (foundC?.row) {
          const parentRow = Array.isArray(foundC.chain) && foundC.chain.length >= 2
            ? foundC.chain[foundC.chain.length - 2]
            : null;
          if (parentRow) {
            const parentAuthor = findFacebookPerson(state, parentRow.author)?.name || parentRow.author;
            focusLines.push(
              `【被玩家直接回复的上级评论 ID：${parentRow.id}】作者：${parentAuthor}｜原话：「${formatFacebookCommentSnippetForPrompt(parentRow, 500, { splitTrans: false })}」`
            );
          }
          const replyHint = includeBuiltinFormat
            ? `comment|c1|${p.id}|角色姓名|1m|回复内容|${foundC.row.id}`
            : `comment | id=c1 | post=${p.id} | parent=${foundC.row.id} | author=角色姓名 | time=1m | text=回复内容`;
          focusLines.push(`【玩家刚发出的评论 ID：${foundC.row.id}】「${formatFacebookCommentSnippetForPrompt(foundC.row, 500, { splitTrans: false })}」——请务必用 ${replyHint} 直接挂载到该评论下形成楼中楼回复（优先让${parentRow ? `被回复者或` : ''}动态作者及熟人紧扣上文回应），并可补充同帖其他熟人接话与点赞互动！`);
        }
      } else {
        focusLines.push(`请围绕动态 ${p.id} 生成 2–5 条自然的角色/好友评论与楼中楼互动（先给顶级评论标 id=c1、c2，再安排 1–2 条指定 parent=c1 或上方已有评论 ID 的楼中楼接话/拆台回复）及点赞互动。`);
      }
    }
  } else if (kind === 'relation' && (req.personId || req.target)) {
    const p = findFacebookPerson(state, req.personId || req.target);
    targetLabel = p?.name || req.target || req.personId || '';
    focusLines.push(`【当前动作：与「${targetLabel}」的好友关系互动】如对方愿意通过申请，可输出 friend_accept|${targetLabel}。`);
  } else {
    const reqScope = String(req.feedScope || 'all').toLowerCase();
    const reqQuery = clean(req.searchQuery, 96);
    const friendNames = state.people.filter((p) => p.friend === 'friends').map((p) => p.name);
    if (reqQuery) {
      focusLines.push(
        `【当前动作：玩家按关键词「${reqQuery}」定向刷新 Facebook】请围绕「${reqQuery}」（动态正文、作者、打卡地或状态须自然包含「${reqQuery}」）刷出 4–6 条鲜活新动态，每条搭配 3–5 条含楼中楼（parent=c1）的跨圈层熟人评论，并穿插 1–2 条快拍。`
      );
    } else if (reqScope === 'friends') {
      focusLines.push(
        `【当前动作：玩家切到「Friends only（仅看好友）」定向刷新 Facebook 私密好友圈！】${friendNames.length ? `当前已加好友：${friendNames.slice(0, 40).join('、')}。` : ''}请专门生成 4–6 条 100% 来自已加好友（新登场密友请先输出带 friends=true 的 profile 行，动态设 audience=friends）的松弛私房话与近况动态（严禁混入陌生公共页！），每条搭配 3–5 条熟人亲友评论（含 1–2 组指定 parent=c1 的楼中楼互怼），并穿插 1–3 条好友快拍。`
      );
    } else {
      focusLines.push(
        '【当前动作：刷新 Facebook 首页】请结合近期剧情刷出 4–6 条鲜活的新动态（p1、p2…，混排 friends 双向私人好友近况与 public 行业/校友/官方机构公共主页动态；注意私人亲友与同僚熟人设 friends=true，大型企业/公共机构官号或无私交名人须设 friends=false 且仅发 audience=public 公共帖，切勿把机构官号误加为私人双向好友！），为每条新动态搭配 3–5 条贴合帖主圈层与赞评量级的评论（含 1–2 组指定 parent=c1 的楼中楼回复），并搭配 1–3 条 24h 快拍或合理的好友申请。'
      );
    }
  }

  const incompleteFbPeople = state.people.filter(
    (p) => p && p.id !== state.viewer.id && p.name && !p.bio && !p.work
  );
  if (incompleteFbPeople.length > 0) {
    focusLines.push(
      '【待自动补全的手动添加好友档案（以下人物仅输入了姓名，缺少职业/所在地/院校/简介，本轮必须在 <facebook> 中顺带输出对应的 profile | name=原名 | work=职业与所属机构 | location=常驻城市 | education=院校与专业 | bio=贴合人设的主页签名 | friends=true 将其空白主页一次补齐！）】：',
      ...incompleteFbPeople.slice(0, 30).map((p) => `- ${p.name}（当前关系：${p.friend}）`)
    );
  }

  if (!state.viewer.initialized) {
    const viewerHint = includeBuiltinFormat
      ? `viewer_profile|${userName}|职业或身份|所在城市|学校或教育背景|贴合人设的 Facebook 个人简介（外语可附 ⟡中文译文⟡）`
      : `profile | person=viewer | name=${userName} | work=职业与机构 | education=院校与专业 | location=所在城市 | bio=贴合玩家人设的主页签名`;
    focusLines.push(
      `【必填初始化】：玩家「${userName}」本人的 Facebook 个人主页尚未初始化！请务必根据玩家人设与世界观，在本次 <facebook> 开头输出一行玩家本人档案：${viewerHint}。`
    );
  }

  focusLines.push(
    '【双语输出铁律】：所有 post、comment、story 的 text= 以及有图动态/快拍的 image= 画面描述，都必须 100% 采用「地道英文原文⟡地道中文译文⟡」双语结构（多段换行先用 \\n 写完英文再紧跟一对 ⟡完整多段中文译文⟡），严禁只写纯英文或纯中文漏掉 ⟡...⟡！'
  );

  const routeHeader = `FB_ROUTE ${buildFacebookCommandHeader(kind, targetLabel)}`;

  const personaSnippet = clean(userPersona, 320);
  const summaryLines = buildFacebookMemorySummary(state);
  const pendingBlock = pendingItems.length > 0
    ? [
        '【玩家刚发出的待回应动态/评论（请一并生成自然互动与回复）】',
        ...pendingItems,
        '请务必针对上述对应 postId / commentId 输出自然的好友/角色评论（回复玩家评论时指定 parent=对应commentId 形成楼中楼）与点赞回应，同时正常刷出新的动态！',
      ].join('\n')
    : '';

  const userContent = [
    `核心角色：${charName}；玩家（viewer）：${userName}`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前 Facebook 状态摘要：\n${summaryLines}`,
    lastBatchFbBlacklist,
    recentStory ? `近期线下剧情上下文：\n${recentStory}` : '',
    pendingBlock,
    focusLines.join('\n'),
    routeHeader,
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: systemLines.join('\n') },
    { role: 'user', content: userContent },
  ];
}
