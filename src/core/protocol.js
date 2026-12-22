export const WEIBO_START_MARKER = '<!--CYBER_PHONE_WEIBO_START';
export const WEIBO_END_MARKER = 'CYBER_PHONE_WEIBO_END-->';

const ACCOUNT_VERIFY_TYPES = new Set(['gold_v', 'red_v', 'blue_v', 'none']);
const POST_VERIFY_TYPES = new Set(['gold_v', 'red_v', 'blue_v', 'marketing', 'fan', 'passerby']);
const HOT_BADGES = new Set(['爆', '沸', '热', '新', '']);
const ACCOUNT_MODES = new Set(['main', 'alt']);
const CONTACT_RELATIONS = new Set(['mutual', 'following', 'follower', 'none']);

const COMPLETE_BLOCK_PATTERNS = [
  /<!--\s*CYBER_PHONE_WEIBO_START\b([\s\S]*?)CYBER_PHONE_WEIBO_END\s*-->/gi,
  /<cyber_phone_weibo>([\s\S]*?)<\/cyber_phone_weibo>/gi,
  /```weibo-json\s*([\s\S]*?)```/gi,
];

const DISPLAY_STRIP_PATTERNS = [
  /<!--\s*CYBER_PHONE_WEIBO_START\b[\s\S]*?CYBER_PHONE_WEIBO_END\s*-->/gi,
  /<cyber_phone_weibo>[\s\S]*?<\/cyber_phone_weibo>/gi,
  /```weibo-json[\s\S]*?```/gi,
  /<!--\s*CYBER_PHONE_WEIBO_START\b[\s\S]*$/i,
  /<cyber_phone_weibo>[\s\S]*$/i,
  /```weibo-json[\s\S]*$/i,
];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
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

function clampInt(value, min = 0, max = 999999999, fallback = 0) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return fallback;
    const wanMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*万$/);
    if (wanMatch) {
      const parsed = Math.round(Number(wanMatch[1]) * 10000);
      if (Number.isFinite(parsed)) return Math.min(max, Math.max(min, parsed));
    }
    const num = Number(trimmed.replace(/,/g, ''));
    if (Number.isFinite(num)) return Math.min(max, Math.max(min, Math.round(num)));
    return fallback;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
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
  const followers = raw.followers !== undefined ? clampInt(raw.followers, 0, 999999999, 0) : undefined;
  const following = raw.following !== undefined ? clampInt(raw.following, 0, 9999999, 12) : undefined;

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
  const authorName = clampString(raw.authorName ?? raw.author ?? raw.name, 48, '吃瓜路人');
  const badgeText = clampString(raw.badgeText ?? raw.badge ?? '', 24, '');
  const likes = clampInt(raw.likes, 0, 99999999, 0);
  const isPlayerReply = Boolean(raw.isPlayerReply);
  const rawId = clampString(raw.id, 64, '');
  const id = rawId || `c_${stableShortHash(`${authorName}|${content}|${fallbackIndex}`)}`;
  return {
    id,
    authorName,
    badgeText,
    content,
    likes,
    isPlayerReply,
  };
}

function normalizePost(raw, fallbackIndex = 0) {
  if (!isPlainObject(raw)) return null;
  const content = clampString(raw.content ?? raw.text, 1200, '');
  if (!content) return null;
  const authorName = clampString(raw.authorName ?? raw.author ?? raw.name, 48, '内娱观察员');
  const rawHandle = clampString(raw.authorHandle ?? raw.handle, 48, '');
  const authorHandle = rawHandle
    ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`)
    : `@${authorName.replace(/\s+/g, '')}`;
  const avatarText = clampString(raw.avatarText, 2, '') || authorName.slice(0, 1) || '博';
  const verifyType = POST_VERIFY_TYPES.has(raw.verifyType) ? raw.verifyType : 'passerby';
  const badgeText = clampString(raw.badgeText ?? raw.badge ?? '', 24, '');
  const createdAtLabel = clampString(raw.createdAtLabel ?? raw.timeLabel ?? raw.time, 24, '刚刚');
  const topicTag = normalizeTopicTag(raw.topicTag ?? raw.topic ?? '');
  const reposts = clampInt(raw.reposts, 0, 99999999, 0);
  const likes = clampInt(raw.likes, 0, 99999999, 0);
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
    clampInt(raw.commentsCount, 0, 99999999, comments.length),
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
  for (let i = 0; i < rawList.length && result.length < 30; i += 1) {
    const item = rawList[i];
    if (!isPlainObject(item)) continue;
    const name = clampString(item.name ?? item.authorName ?? item.screenName, 48, '');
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
    const followers = clampInt(item.followers, 0, 999999999, 0);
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

/**
 * Extract and normalize hidden Weibo payload from an LLM reply.
 * Never throws uncaught on malformed or non-string input.
 */
export function extractWeiboPayload(rawText) {
  if (typeof rawText !== 'string' || rawText.trim() === '') {
    return { found: false, ok: false, data: null, error: null };
  }

  const candidates = [];
  for (const pattern of COMPLETE_BLOCK_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(rawText)) !== null) {
      candidates.push(match[1]);
    }
    if (candidates.length > 0) break;
  }

  if (candidates.length === 0) {
    return { found: false, ok: false, data: null, error: null };
  }

  let lastError = null;
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const parsed = tryParseTolerantJson(candidates[i]);
    if (!parsed.ok) {
      lastError = parsed.error;
      continue;
    }
    const normalized = normalizeWeiboPayload(parsed.value);
    if (normalized.ok) {
      return { found: true, ok: true, data: normalized.data, error: null };
    }
    lastError = normalized.error;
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
  return (
    /<!--\s*CYBER_PHONE_WEIBO_START\b/i.test(text)
    || /<cyber_phone_weibo>/i.test(text)
    || /```weibo-json/i.test(text)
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
  const mainTitle = mainAcc.verifyLabel ? `（${mainAcc.verifyLabel}）` : '';
  const deltaText = mainAcc.followerDeltaText ? `，近期涨掉粉 ${mainAcc.followerDeltaText}` : '';
  lines.push(
    `- 玩家微博大号：@${mainHandle}${mainTitle}，粉丝 ${clampInt(mainAcc.followers, 0, 999999999, 0)}${deltaText}；小号：@${altAcc.handle || '吃瓜不吐籽儿_99'}`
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
  const mainMutuals = mainContacts.filter((c) => c && c.relation === 'mutual').slice(0, 4);
  if (mainMutuals.length > 0) {
    lines.push(`- 大号互关：${mainMutuals.map((c) => `@${c.name}`).join('、')}`);
  }
  if (typeof weibo.recentRelationLog === 'string' && weibo.recentRelationLog.trim()) {
    lines.push(`- 近期关注变动：${clampString(weibo.recentRelationLog, 120)}`);
  }

  const playerActivities = [];
  for (const post of posts) {
    if (post.isPlayerPost) {
      const modeTag = post.accountMode === 'alt' ? '用匿名小号发博' : '用大号发博';
      playerActivities.push(`${modeTag}：「${clampString(post.content, 48)}」`);
    }
    if (Array.isArray(post.comments)) {
      for (const comment of post.comments) {
        if (comment.isPlayerReply) {
          playerActivities.push(`在@${post.authorName}微博下评论：「${clampString(comment.content, 40)}」`);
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
      `[赛博小手机 · 内娱微博记忆同步（当前由挂载世界书接管格式规则）]`,
      `以下为线下「${charName}」可自然衔接的线上微博实时动态与互关摘要：`,
      summaryLines,
    ].join('\n');
  }

  const initInstruction = initialized
    ? '- 玩家大号已完成人设初始化，除非剧情发生重大人设/认证变更，否则不必重复输出 userProfileInit。'
    : `- 首次触发微博同步时，必须根据玩家姓名「${userName}」${personaSnippet ? `及人设「${personaSnippet}」` : '及上下文人设'}，在 JSON 中提供 userProfileInit（handle、verifyType: gold_v/red_v/blue_v/none、verifyLabel、bio、followers、following），合理推断其在内娱的微博身份（例如演员/歌手/制作人/助理/素人大号）。`;

  return [
    `[赛博小手机 · 内娱微博系统协议（对用户正文不可见）]`,
    `你正在与玩家「${userName}」共同演绎「${charName}」相关的内娱/现代剧情。线下剧情与「赛博小手机·内娱微博」联动：`,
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

function collectPendingWeiboActivities(posts) {
  const items = [];
  for (const post of Array.isArray(posts) ? posts : []) {
    if (!post || !post.id) continue;
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const hasNpcComment = comments.some((c) => c && !c.isPlayerReply);

    if (post.isPlayerPost && !hasNpcComment) {
      const modeTag = post.accountMode === 'alt' ? '匿名小号' : '实名大号';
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
      items.push(
        `- [待回应新评论 | postId=${post.id} | 原帖=@${post.authorName}] 玩家评论：「${clampString(c.content, 72)}」`
      );
    }

    if (items.length >= 6) break;
  }
  return items.slice(0, 6);
}

export function buildStandaloneSquarePrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  weiboState = null,
  topicTag = '',
  playerAction = null,
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const initialized = Boolean(weiboState?.accounts?.main?.initializedFromPersona);
  const personaSnippet = clampString(userPersona, 360, '');
  const summaryLines = buildWeiboMemorySummary(weiboState, userName);
  const existingPosts = Array.isArray(weiboState?.posts) ? weiboState.posts : [];
  const pendingWeiboItems = !playerAction ? collectPendingWeiboActivities(existingPosts) : [];

  const recentSnippet = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = clampString(msg?.name || (msg?.is_user ? userName : charName), 24, '对话');
      const body = stripWeiboBlockForDisplay(String(msg?.mes || '')).slice(0, 260);
      return `${speaker}：${body}`;
    })
    .filter(Boolean)
    .join('\n');

  const existingPostHints = existingPosts
    .slice(0, 6)
    .map((p) => `- id=${p.id} | @${p.authorName}${p.topicTag ? ` ${p.topicTag}` : ''}：${clampString(p.content, 60)}`)
    .join('\n');

  const systemParts = [
    '你是「赛博小手机 · 内娱微博」后台舆论生成引擎。',
    '只输出一个合法的隐形 JSON 块，严禁输出任何多余解释、寒暄或剧情旁白。',
    `输出格式必须严格包裹在 ${WEIBO_START_MARKER} 与 ${WEIBO_END_MARKER} 之间，内部为标准 JSON（不能有注释或尾逗号）。`,
  ];
  if (includeBuiltinFormat) {
    systemParts.push(
      '文风贴近真实中国内娱微博生态：包含热搜榜（爆/沸/热/新）、营销号爆料、工作室/官方号回应、唯粉/CP粉/路人吃瓜热评、自然口语与内娱梗，避免机械模板句。',
      '顶层 JSON 结构模板（按需提供非空字段）：',
      '{"userProfileInit":{"handle":"","verifyType":"gold_v","verifyLabel":"","bio":"","followers":0,"following":12},"followerDeltaText":"+1.2万","hotSearches":[{"rank":1,"tag":"#具体热搜词条#","heat":"518万","badge":"爆"}],"newPosts":[{"id":"p1","authorName":"昵称","authorHandle":"@id","avatarText":"娱","verifyType":"marketing","badgeText":"娱乐博主","createdAtLabel":"刚刚","topicTag":"#具体热搜词条#","content":"正文","reposts":120,"commentsCount":340,"likes":1800,"comments":[{"id":"c1","authorName":"网友","badgeText":"钻粉","content":"热评","likes":230}]}],"newComments":[{"postId":"已有帖子id","id":"c2","authorName":"网友","badgeText":"CP粉","content":"回复","likes":88}],"contacts":[{"id":"ct1","name":"人物名","handle":"@id","verifyType":"gold_v","badgeText":"顶流演员","bio":"简介","relationNote":"合作搭档","followers":28000000,"relation":"mutual","accountMode":"main"}],"summary":"一句简短舆论进展"}',
      '注意：hotSearches 中 tag 必须是完整热搜话题词条（如 "#金港赛道破纪录#"），爆/沸/热/新 只能填在 badge 字段，严禁把 "爆/沸/热/新" 填进 tag！',
      '所有字段值必须是纯文本，不要使用 HTML 标签。'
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
        '请生成 3–5 条贴合身份的网友/粉丝/营销号评论（放入 newComments，postId 指向上述帖子 ID），如引发讨论可补充 1–2 条衍生微博（newPosts）、更新热搜与 followerDeltaText（若为匿名小号则不要轻易掉马，大号则按内容触发涨粉/争议）。'
      );
    } else if (playerAction.type === 'comment') {
      const accLabel = playerAction.accountMode === 'alt' ? '匿名吃瓜小号' : '实名大号';
      taskLines.push(
        `【本次触发：玩家刚用${accLabel}在帖子 ${playerAction.postId || ''} 下发表评论】`,
        `原帖摘要：${clampString(playerAction.targetPostSnippet || '', 120)}`,
        `玩家评论：${clampString(playerAction.content, 240)}`,
        '请生成 2–4 条楼中楼网友/粉丝互动回复（放入 newComments，postId 指向同一帖子 ID），以及必要的舆论 summary。'
      );
    } else if (playerAction.type === 'relation_change') {
      const isAlt = playerAction.accountMode === 'alt';
      const accLabel = isAlt ? '匿名吃瓜小号' : '实名大号';
      const targetName = clampString(playerAction.contactName, 48, '对方');
      const prevRel = playerAction.prevRelation || 'none';
      const nextRel = playerAction.nextRelation || 'none';
      taskLines.push(
        `【本次触发：玩家刚用${accLabel}调整了对 @${targetName} 的微博关注关系（${prevRel} → ${nextRel}）】`,
        isAlt
          ? '这是匿名吃瓜小号的操作：请生成贴合粉圈/吃瓜姐妹的轻松有趣反应（如小号偷偷关注正主、与CP粉头互关或手滑取关的调侃，不要轻易让小号掉马），包含 1–2 条广场动态或评论及简洁 summary。'
          : '这是实名大号的公开变动：若是取关顶流/核心角色，请引爆内娱吃瓜热搜（如 #玩家取关角色# [爆]）并生成营销号截屏爆料、CP粉破防与唯粉开香槟等 2–3 条动态与热评；若是新关注/回关互关，请生成发现新互关的营销号热搜与粉丝热议，并更新 followerDeltaText 与 summary。'
      );
    } else if (playerAction.type === 'sync_contacts') {
      const targetMode = playerAction.accountMode === 'alt' ? 'alt' : 'main';
      taskLines.push(
        `【本次触发：玩家点击同步「${targetMode === 'alt' ? '匿名吃瓜小号' : '本人大号'}」的微博人脉列表】`,
        targetMode === 'alt'
          ? '请在 contacts 数组中生成 4–6 位适合匿名吃瓜小号的人脉（accountMode 必须为 "alt"）：包括悄悄单向关注的重点角色（following）、活跃 CP 粉头或吃瓜姐妹（mutual）、代拍/路透博主（following/mutual），字段齐全（name、handle、verifyType、badgeText、bio、relationNote、followers、relation、accountMode），并附简洁 summary。'
          : '请在 contacts 数组中生成 4–6 位贴合当前剧情与内娱关系的本人大号人脉（accountMode 必须为 "main"）：包括核心角色、工作室/官方号、导演或同组演员、娱乐营销号等（合理分布 mutual / following / follower），字段齐全（name、handle、verifyType、badgeText、bio、relationNote、followers、relation、accountMode），并附简洁 summary。'
      );
    }
  } else if (topicTag) {
    taskLines.push(
      `【本次触发：玩家点击深挖热搜话题 ${normalizeTopicTag(topicTag)}】`,
      '请围绕该热搜词条生成 2–3 条不同立场的微博动态（如营销号长文/现场路透/粉丝控评/工作室或业内分析，每条带 2–3 条高赞热评），并更新相关热搜榜与 summary。'
    );
  } else {
    taskLines.push(
      '【本次触发：玩家刷新内娱微博广场】',
      '请结合近期剧情与人物关系，生成 5–8 条热搜词条（hotSearches）和 2–3 条新鲜广场动态（newPosts，每条附带 2–3 条热评），并给出简洁 summary。'
    );
  }

  if (pendingWeiboItems.length > 0) {
    taskLines.push(
      '【玩家刚发出的待回应动态/评论（请一并生成自然互动与回复）】',
      ...pendingWeiboItems,
      '请务必在 newComments 中针对上述对应 postId 补充自然网友/粉丝/角色评论回复（也可在对应帖子下生成衍生讨论），同时正常刷出新动态与热搜！'
    );
  }

  if (!initialized) {
    taskLines.push(
      `【必填初始化】：玩家大号尚未初始化，请务必根据玩家「${userName}」${personaSnippet ? `的人设「${personaSnippet}」` : ''}在 JSON 中输出 userProfileInit。`
    );
  }

  const userContent = [
    `核心角色：${charName}；玩家：${userName}`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前微博状态摘要：\n${summaryLines}`,
    existingPostHints ? `已有微博帖子列表：\n${existingPostHints}` : '',
    recentSnippet ? `近期线下剧情片段：\n${recentSnippet}` : '近期线下剧情片段：暂无具体对话，请围绕核心角色的内娱生态生成自然开场热搜。',
    taskLines.join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userContent },
  ];
}
