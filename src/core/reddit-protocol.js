export const REDDIT_HOME_OPEN = '<reddit_home>';
export const REDDIT_HOME_CLOSE = '</reddit_home>';
export const REDDIT_POST_OPEN = '<reddit_post>';
export const REDDIT_POST_CLOSE = '</reddit_post>';

const REDDIT_HOME_REGEX = /<reddit_home>([\s\S]*?)<\/reddit_home>/gi;
const REDDIT_POST_REGEX = /<reddit_post>([\s\S]*?)<\/reddit_post>/gi;
const THINK_BLOCK_REGEX =
  /<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi;

const DISPLAY_STRIP_PATTERNS = [
  /<reddit_home>[\s\S]*?<\/reddit_home>/gi,
  /<reddit_post>[\s\S]*?<\/reddit_post>/gi,
  /<reddit_home>[\s\S]*$/i,
  /<reddit_post>[\s\S]*$/i,
];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function clampString(value, maxLen = 600, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  return value.trim().slice(0, maxLen);
}

function oneLine(value) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function shortAuthor(value) {
  return String(value ?? '').trim().replace(/^u\//i, '');
}

function decodeField(value) {
  return String(value ?? '').replace(/\\n/g, '\n');
}

function splitRow(line, count) {
  const parts = String(line ?? '').split('|');
  if (parts.length < count) {
    throw new Error(`Incomplete ${parts[0] || 'row'} row.`);
  }
  return [
    ...parts.slice(0, count - 1).map((value) => value.trim()),
    parts.slice(count - 1).join('|').trim(),
  ];
}

/**
 * Splits bilingual `original⟡translation⟡` text matching Reddit RP v2.
 */
export function splitRedditTranslation(text) {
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

/**
 * Splits body text containing `[Photo: desc]` / `[Video: desc]` into ordered segments.
 */
export function parseRedditMediaSegments(text) {
  const value = String(text ?? '');
  if (!value.trim()) return [];
  const pattern = /\[(Photo|Video):([\s\S]*?)\]/gi;
  const segments = [];
  let at = 0;
  let match;
  while ((match = pattern.exec(value)) !== null) {
    const before = value.slice(at, match.index).trim();
    if (before) {
      segments.push({ type: 'text', content: before });
    }
    const kind = match[1].toLowerCase() === 'video' ? 'video' : 'photo';
    segments.push({ type: kind, content: match[2].trim() });
    at = pattern.lastIndex;
  }
  const rest = value.slice(at).trim();
  if (rest) {
    segments.push({ type: 'text', content: rest });
  }
  return segments;
}

/**
 * Builds a nested comment tree from flat comment rows.
 * - `strict: true` throws on duplicate IDs, unknown parents, or any parent cycle (including self-loops and disconnected cycles).
 * - `strict: false` safely breaks cycles / orphans so UI rendering never infinite-loops.
 */
export function buildRedditCommentTree(comments, { strict = false } = {}) {
  const list = Array.isArray(comments) ? comments : [];
  const byId = new Map();
  const nodes = [];

  for (let i = 0; i < list.length; i += 1) {
    const raw = isPlainObject(list[i]) ? list[i] : null;
    if (!raw) continue;
    const id = String(raw.id ?? '').trim();
    const body = String(raw.body ?? '');
    if (strict && (!id || !body.trim())) {
      throw new Error('A comment needs an ID and content.');
    }
    const safeId = id || `c_${i}`;
    if (byId.has(safeId)) {
      if (strict) {
        throw new Error(`Duplicate comment ID: ${safeId}`);
      }
      continue;
    }
    const parentRaw = raw.parent === null || raw.parent === undefined
      ? null
      : String(raw.parent).trim();
    const parent = !parentRaw || parentRaw === '-' ? null : parentRaw;
    const node = {
      id: safeId,
      parent,
      author: String(raw.author ?? 'u/anonymous').trim() || 'u/anonymous',
      time: String(raw.time ?? 'now').trim() || 'now',
      votes: String(raw.votes ?? '0').trim() || '0',
      voteDir: raw.voteDir === 1 ? 1 : raw.voteDir === -1 ? -1 : 0,
      body,
      children: [],
    };
    byId.set(safeId, node);
    nodes.push(node);
  }

  // Detect any cycle in parent links (catches self-loops, 2-cycles, and disconnected cycles).
  // 0 = unvisited, 1 = visiting, 2 = verified acyclic
  const visitState = new Map();
  const brokenCycleIds = new Set();

  for (const node of nodes) {
    if (visitState.get(node.id) === 2) continue;
    const path = [];
    const pathIndex = new Map();
    let cur = node;

    while (cur) {
      const state = visitState.get(cur.id) || 0;
      if (state === 2) break;
      if (state === 1) {
        if (strict) {
          throw new Error(`Circular comment thread at: ${cur.id}`);
        }
        // Non-strict mode: detach the cycle edge so rendering remains finite.
        const prev = path[path.length - 1];
        if (prev) {
          prev.parent = null;
          brokenCycleIds.add(prev.id);
        }
        break;
      }
      visitState.set(cur.id, 1);
      pathIndex.set(cur.id, path.length);
      path.push(cur);

      if (cur.parent === null) break;
      const parentNode = byId.get(cur.parent);
      if (!parentNode) {
        if (strict) {
          throw new Error(`Unknown parent comment: ${cur.parent}`);
        }
        cur.parent = null;
        break;
      }
      cur = parentNode;
    }

    for (const item of path) {
      visitState.set(item.id, 2);
    }
  }

  const roots = [];
  for (const node of nodes) {
    if (node.parent === null || brokenCycleIds.has(node.id)) {
      roots.push(node);
      continue;
    }
    const parentNode = byId.get(node.parent);
    if (!parentNode) {
      if (strict) {
        throw new Error(`Unknown parent comment: ${node.parent}`);
      }
      roots.push(node);
      continue;
    }
    parentNode.children.push(node);
  }

  return roots;
}

/**
 * Parses a single `<reddit_home>` body (with or without outer tags).
 */
export function parseRedditHomeBlock(rawBlock) {
  try {
    let content = String(rawBlock ?? '');
    const boundary = content.match(/^\s*<reddit_home>([\s\S]*?)<\/reddit_home>\s*$/i);
    if (boundary) content = boundary[1];

    const map = new Map();
    const posts = [];

    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('P|')) {
        const [, id, community, author, time, votes, commentCount, title] = splitRow(line, 8);
        if (!id || !community || !title) {
          throw new Error('A post needs an ID, community and title.');
        }
        if (map.has(id)) {
          throw new Error(`Duplicate post ID: ${id}`);
        }
        const post = {
          id,
          community,
          author: author || 'u/anonymous',
          time: time || 'now',
          votes: votes || '0',
          voteDir: 0,
          commentCount: commentCount || '0',
          title: decodeField(title),
          body: '',
          commentsLoaded: false,
          comments: [],
        };
        map.set(id, post);
        posts.push(post);
      } else if (line.startsWith('B|')) {
        const [, id, body] = splitRow(line, 3);
        const post = map.get(id);
        if (!post) {
          throw new Error(`Body references unknown post: ${id}`);
        }
        post.body = decodeField(body);
      }
    }

    if (posts.length === 0) {
      throw new Error('No Reddit posts were supplied.');
    }

    return { ok: true, posts, error: null };
  } catch (err) {
    return {
      ok: false,
      posts: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Parses a single `<reddit_post>` body (with or without outer tags).
 * Rejects circular parent references, unknown parents, duplicate IDs, and missing/multiple posts.
 */
export function parseRedditPostBlock(rawBlock) {
  try {
    let content = String(rawBlock ?? '');
    const boundary = content.match(/^\s*<reddit_post>([\s\S]*?)<\/reddit_post>\s*$/i);
    if (boundary) content = boundary[1];

    const posts = [];
    const bodies = new Map();
    const commentRows = [];

    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('P|')) {
        const [, id, community, author, time, votes, commentCount, title] = splitRow(line, 8);
        posts.push({
          id,
          community,
          author: author || 'u/anonymous',
          time: time || 'now',
          votes: votes || '0',
          voteDir: 0,
          commentCount: commentCount || '0',
          title: decodeField(title),
          body: '',
          commentsLoaded: true,
          comments: [],
        });
      } else if (line.startsWith('B|')) {
        const [, postId, body] = splitRow(line, 3);
        bodies.set(postId, decodeField(body));
      } else if (line.startsWith('C|')) {
        const [, id, parent, author, time, votes, body] = splitRow(line, 7);
        commentRows.push({
          id,
          parent: parent === '-' || parent === '' ? null : parent,
          author: author || 'u/anonymous',
          time: time || 'now',
          votes: votes || '0',
          voteDir: 0,
          body: decodeField(body),
        });
      }
    }

    if (posts.length !== 1) {
      throw new Error('A Reddit detail needs exactly one post.');
    }
    const post = posts[0];
    if (!post.id || !post.community || !post.title) {
      throw new Error('The post needs an ID, community and title.');
    }
    post.body = bodies.get(post.id) || '';

    // Validate comment integrity & cycle safety strictly.
    const commentTree = buildRedditCommentTree(commentRows, { strict: true });
    post.comments = commentRows;

    return { ok: true, post, commentTree, error: null };
  } catch (err) {
    return {
      ok: false,
      post: null,
      commentTree: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Extracts all `<reddit_home>` and `<reddit_post>` blocks from raw LLM text.
 * Never throws uncaught on malformed or non-string input.
 *
 * Returns:
 * - `found`: whether any `<reddit_home>` or `<reddit_post>` block was matched
 * - `ok`: true if at least one block parsed cleanly
 * - `homes`: Array<{ posts: Post[] }>
 * - `posts`: Array<Post> (each with `commentsLoaded: true` and flat `comments`)
 * - `error`: error string when all matched blocks failed, else null
 */
export function extractRedditPayload(rawText) {
  if (typeof rawText !== 'string' || rawText.trim() === '') {
    return { found: false, ok: false, homes: [], posts: [], error: null };
  }

  THINK_BLOCK_REGEX.lastIndex = 0;
  const cleanedText = rawText.replace(THINK_BLOCK_REGEX, '');
  if (!cleanedText.trim()) {
    return { found: false, ok: false, homes: [], posts: [], error: null };
  }

  const rawHomes = [];
  REDDIT_HOME_REGEX.lastIndex = 0;
  let match;
  while ((match = REDDIT_HOME_REGEX.exec(cleanedText)) !== null) {
    rawHomes.push(match[1]);
  }

  const rawPosts = [];
  REDDIT_POST_REGEX.lastIndex = 0;
  while ((match = REDDIT_POST_REGEX.exec(cleanedText)) !== null) {
    rawPosts.push(match[1]);
  }

  if (rawHomes.length === 0 && rawPosts.length === 0) {
    return { found: false, ok: false, homes: [], posts: [], error: null };
  }

  const homes = [];
  const posts = [];
  let lastError = null;

  for (const rawHome of rawHomes) {
    const parsed = parseRedditHomeBlock(rawHome);
    if (parsed.ok) {
      homes.push({ posts: parsed.posts });
    } else {
      lastError = parsed.error;
    }
  }

  for (const rawPost of rawPosts) {
    const parsed = parseRedditPostBlock(rawPost);
    if (parsed.ok && parsed.post) {
      posts.push(parsed.post);
    } else {
      lastError = parsed.error;
    }
  }

  if (homes.length === 0 && posts.length === 0) {
    return {
      found: true,
      ok: false,
      homes: [],
      posts: [],
      error: lastError || 'Reddit 协议块解析失败',
    };
  }

  return {
    found: true,
    ok: true,
    homes,
    posts,
    error: null,
  };
}

export function hasRedditBlockMarkup(text) {
  if (typeof text !== 'string' || !text) return false;
  THINK_BLOCK_REGEX.lastIndex = 0;
  const cleaned = text.replace(THINK_BLOCK_REGEX, '');
  return /<reddit_home>/i.test(cleaned) || /<reddit_post>/i.test(cleaned);
}

/**
 * Pure string helper for visual DOM cleanup ONLY.
 * Strips complete and half-streamed `<reddit_home>` / `<reddit_post>` blocks.
 * NEVER use this to mutate SillyTavern's `chat[id].mes` or `is_hidden`.
 */
export function stripRedditBlockForDisplay(text) {
  if (typeof text !== 'string') return '';
  let result = text;
  for (const pattern of DISPLAY_STRIP_PATTERNS) {
    result = result.replace(pattern, '');
  }
  return result.replace(/\n{3,}$/g, '\n\n').trimEnd();
}

/**
 * Builds the exact `[REDDIT_OPEN]` story-turn command matching Reddit RP Home v2.
 */
export function buildRedditOpenCommand(post) {
  const src = isPlainObject(post) ? post : {};
  const titleOriginal = splitRedditTranslation(src.title ?? '').original;
  return [
    '[REDDIT_OPEN]',
    `post_id: ${oneLine(src.id)}`,
    `community: ${oneLine(src.community)}`,
    `author: ${oneLine(src.author)}`,
    `title: ${oneLine(titleOriginal)}`,
    '[/REDDIT_OPEN]',
  ].join('\n');
}

/**
 * Builds the exact `[REDDIT_REPLY]` story-turn command matching Reddit RP Post v2.
 */
export function buildRedditReplyCommand({
  postTitle = '',
  postId = '',
  parentId = null,
  targetAuthor = '',
  content = '',
} = {}) {
  const titleOriginal = oneLine(splitRedditTranslation(postTitle).original);
  const cleanContent = String(content ?? '').trim();
  const hasParent = Boolean(parentId && String(parentId).trim() && String(parentId).trim() !== '-');
  const cleanTarget = shortAuthor(targetAuthor);
  const instruction = hasParent && cleanTarget
    ? `在 Reddit 的《${titleOriginal}》帖子中回复 ${cleanTarget} 的评论：${cleanContent}`
    : `在 Reddit 的《${titleOriginal}》帖子中回复：${cleanContent}`;

  return [
    '[REDDIT_REPLY]',
    instruction,
    `post_id: ${oneLine(postId)}`,
    `parent_id: ${hasParent ? oneLine(parentId) : '-'}`,
    '[/REDDIT_REPLY]',
  ].join('\n');
}

/**
 * Summarizes current Reddit forum state into compact memory lines for prompt injection.
 */
export function buildRedditMemorySummary(forumState) {
  const state = isPlainObject(forumState) ? forumState : {};
  const posts = Array.isArray(state.posts) ? state.posts : [];
  const joined = Array.isArray(state.joinedCommunities)
    ? state.joinedCommunities.map((c) => String(c || '').trim()).filter(Boolean)
    : [];

  if (posts.length === 0) {
    return joined.length > 0
      ? `- 匿名论坛（Reddit）已加入版块：${joined.join('、')}；暂无已缓存帖子。`
      : '- 匿名论坛（Reddit）暂无已记录帖子。';
  }

  const lines = [];
  if (joined.length > 0) {
    lines.push(`- 已加入版块：${joined.slice(0, 6).join('、')}`);
  }

  const activeId = String(state.activePostId || '').trim();
  const activePost = activeId ? posts.find((p) => p && p.id === activeId) : null;
  if (activePost) {
    const title = clampString(splitRedditTranslation(activePost.title || '').original, 80);
    const commentCount = Array.isArray(activePost.comments) && activePost.comments.length > 0
      ? activePost.comments.length
      : activePost.commentCount || '0';
    lines.push(`- 当前正在浏览帖子 [${activePost.id}]（${activePost.community}）：《${title}》（评论 ${commentCount}）`);
  }

  for (const post of posts.slice(0, 4)) {
    if (!isPlainObject(post)) continue;
    const title = clampString(splitRedditTranslation(post.title || '').original, 68);
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const lastComment = comments.length > 0 ? comments[comments.length - 1] : null;
    const tail = lastComment
      ? `；最新评论 ${lastComment.author}：「${clampString(splitRedditTranslation(lastComment.body || '').original, 44)}」`
      : '';
    lines.push(`- [${post.id}] ${post.community} · ${post.author}：《${title}》（赞 ${post.votes || '0'} / 评 ${post.commentCount || comments.length}）${tail}`);
  }

  return lines.slice(0, 6).join('\n');
}

/**
 * Builds the turn-level prompt injection for SillyTavern main chat turns.
 */
export function buildRedditTurnPrompt({
  charName = '角色',
  userName = '玩家',
  forumState = null,
  includeBuiltinFormat = true,
} = {}) {
  const summaryLines = buildRedditMemorySummary(forumState);

  if (!includeBuiltinFormat) {
    return [
      '[赛博小手机 · Reddit 匿名论坛记忆同步（当前由挂载世界书接管格式规则）]',
      `以下为「${userName}」在赛博小手机 Reddit 匿名论坛中的最新浏览与讨论摘要，供「${charName}」在线下剧情中自然衔接：`,
      summaryLines,
    ].join('\n');
  }

  return [
    '[赛博小手机 · Reddit 匿名论坛协议（对用户正文不可见）]',
    '1. 静默原则：当剧情未涉及刷匿名论坛/Reddit、点开帖子（[REDDIT_OPEN]）或发帖/回帖（[REDDIT_REPLY]）时，不要输出 <reddit_home> 或 <reddit_post> 块。',
    '2. 触发原则：当玩家刷论坛首页、打开指定帖子或发表回复时，请在正文最末尾附带标准块（正文不要出现标签字样）：',
    '   - 首页列表格式（<reddit_home>）：每行用竖线 | 分隔，正文换行写成 \\n，支持 ⟡中文翻译⟡ 与 [Photo: 描述]/[Video: 描述]：',
    '     <reddit_home>',
    '     P|p101|r/CasualConversation|u/night_owl|2h|1.4k|328|Original English Title⟡中文标题翻译⟡',
    '     B|p101|Post body text [Photo: scene description]⟡中文正文翻译 [Photo: 中文画面描述]⟡',
    '     </reddit_home>',
    '   - 帖子详情与楼中楼格式（<reddit_post>）：只能包含 1 条 P|、可选 1 条 B|，以及多条 C| 评论（顶级评论 parent 填 -，回复某条评论填该评论 id，禁止循环引用）：',
    '     <reddit_post>',
    '     P|p101|r/CasualConversation|u/night_owl|2h|1.4k|328|Original English Title⟡中文标题翻译⟡',
    '     B|p101|Full post body⟡中文正文翻译⟡',
    '     C|c1|-|u/tea_lover|1h|412|Top-level comment⟡中文评论翻译⟡',
    '     C|c2|c1|u/melon_hunter|42m|128|Nested reply to c1⟡楼中楼回复翻译⟡',
    '     </reddit_post>',
    '3. 当前匿名论坛记忆摘要：',
    summaryLines,
  ].join('\n');
}

export function resolveRedditPlayerHandle(forumState, fallbackUserName = 'player') {
  const custom = clampString(forumState?.playerHandle, 48, '').replace(/^[@u]\/|^@+/i, '').replace(/\s+/g, '_');
  if (custom) return `u/${custom}`;
  const slug = shortAuthor(fallbackUserName).replace(/\s+/g, '_') || 'player';
  return `u/${slug}`;
}

function isRedditPlayerAuthor(author, userName, id = '', playerHandle = '') {
  const cleanId = String(id || '');
  if (cleanId.startsWith('fp_') || cleanId.startsWith('fc_')) return true;
  const cleanAuthor = shortAuthor(author).toLowerCase();
  if (!cleanAuthor) return false;
  if (cleanAuthor === 'player' || cleanAuthor === '我') return true;
  const customSlug = shortAuthor(playerHandle).replace(/\s+/g, '_').toLowerCase();
  if (customSlug && cleanAuthor === customSlug) return true;
  const userSlug = shortAuthor(userName).toLowerCase();
  const userUnder = userSlug.replace(/\s+/g, '_');
  return Boolean(userSlug && (cleanAuthor === userSlug || cleanAuthor === userUnder));
}

function collectPendingRedditActivities(posts, userName, playerHandle = '') {
  const items = [];
  for (const post of Array.isArray(posts) ? posts : []) {
    if (!post || !post.id) continue;
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const hasNpcComment = comments.some((c) => c && !isRedditPlayerAuthor(c.author, userName, c.id, playerHandle));

    if (isRedditPlayerAuthor(post.author, userName, post.id, playerHandle) && !hasNpcComment) {
      items.push(
        `- [待回应新帖 | postId=${post.id} | ${post.community}] 玩家（${post.author}）发帖：《${clampString(splitRedditTranslation(post.title || '').original, 76)}》`
      );
    }

    const trailingPlayerComments = [];
    for (let i = comments.length - 1; i >= 0; i -= 1) {
      const c = comments[i];
      if (!c) continue;
      if (isRedditPlayerAuthor(c.author, userName, c.id, playerHandle)) {
        trailingPlayerComments.unshift(c);
      } else {
        break;
      }
    }
    for (const c of trailingPlayerComments) {
      items.push(
        `- [待回应新回帖 | postId=${post.id} | ${post.community}] 玩家（${c.author}）回复：「${clampString(splitRedditTranslation(c.body || '').original, 72)}」`
      );
    }

    if (items.length >= 6) break;
  }
  return items.slice(0, 6);
}

/**
 * Builds standalone background-generation chat messages for silent Reddit actions:
 * - `action.type === 'refresh_home'`
 * - `action.type === 'open_post'`
 * - `action.type === 'create_post'`
 * - `action.type === 'reply'`
 */
export function buildStandaloneRedditPrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  forumState = null,
  action = { type: 'refresh_home' },
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const act = isPlainObject(action) ? action : { type: 'refresh_home' };
  const actionType = ['refresh_home', 'open_post', 'create_post', 'reply'].includes(act.type)
    ? act.type
    : 'refresh_home';

  const state = isPlainObject(forumState) ? forumState : {};
  const posts = Array.isArray(state.posts) ? state.posts : [];
  const personaSnippet = clampString(userPersona, 320, '');
  const summaryLines = buildRedditMemorySummary(state);
  const userHandle = resolveRedditPlayerHandle(state, userName);
  const pendingItems = actionType === 'refresh_home' || actionType === 'open_post'
    ? collectPendingRedditActivities(posts, userName, state.playerHandle)
    : [];

  const recentStory = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = clampString(msg?.name || (msg?.is_user ? userName : charName), 24, '对话');
      const body = stripRedditBlockForDisplay(String(msg?.mes || '')).slice(0, 220);
      return `${speaker}：${body}`;
    })
    .filter(Boolean)
    .join('\n');

  const expectsHome = actionType === 'refresh_home';
  const expectedTag = expectsHome ? '<reddit_home>...</reddit_home>' : '<reddit_post>...</reddit_post>';

  const systemLines = [
    '你是「赛博小手机 · Reddit 匿名论坛」后台实时内容生成引擎。',
    `只输出一个合法的 ${expectedTag} 数据块，不要输出额外旁白、解释或 Markdown 代码块围栏。`,
    '行内换行统一写为 \\n，外语内容后可紧跟 ⟡自然中文翻译⟡，配图/视频使用 [Photo: 画面描述] 或 [Video: 画面描述]。',
  ];

  if (includeBuiltinFormat) {
    if (expectsHome) {
      systemLines.push(
        '严格遵守 <reddit_home> v2 协议格式（8 列 P| 与 3 列 B|）：',
        '<reddit_home>',
        'P|post_id|r/Community|u/author|2h|1.2k|186|English Title⟡中文标题翻译⟡',
        'B|post_id|Post preview body [Photo: visual detail]⟡中文正文翻译 [Photo: 中文画面描述]⟡',
        '</reddit_home>'
      );
    } else {
      systemLines.push(
        '严格遵守 <reddit_post> v2 协议格式（恰好 1 行 P|、1 行 B| 与多行 7 列 C| 楼中楼评论）：',
        '<reddit_post>',
        'P|post_id|r/Community|u/author|2h|1.2k|186|English Title⟡中文标题翻译⟡',
        'B|post_id|Full post body⟡中文正文翻译⟡',
        'C|c1|-|u/commenter1|1h|320|Comment body⟡中文翻译⟡',
        'C|c2|c1|u/commenter2|35m|94|Nested reply⟡楼中楼翻译⟡',
        '</reddit_post>',
        '顶级评论 parent 写 -，楼中楼 parent 写已存在的上级评论 id，绝不出现未知 parent 或循环引用。'
      );
    }
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push('\n【挂载的匿名论坛世界书规则】\n' + String(worldbookText).trim());
  }

  const taskLines = [];
  if (actionType === 'refresh_home') {
    const targetCommunity = clampString(act.community, 64, '');
    taskLines.push(
      targetCommunity
        ? `【本次触发：玩家在 Reddit 刷新了 ${targetCommunity} 版块首页】`
        : '【本次触发：玩家刷新了 Reddit 匿名论坛首页】',
      '请结合近期剧情与世界观圈层，自拟或选用贴合当前题材的 r/... 社区版块，输出 3–5 条风格鲜明、立场多元的 Reddit 帖子（P| 与 B| 成对出现，post_id 唯一且不与已有重复），混排圈层热议、树洞吐槽、日常求助与背景奇闻。'
    );
  } else if (actionType === 'open_post') {
    const targetPost = isPlainObject(act.post)
      ? act.post
      : posts.find((p) => p && p.id === act.postId) || null;
    if (targetPost) {
      taskLines.push(
        `【本次触发：玩家点开了帖子 ${targetPost.id}（${targetPost.community}）查看完整正文与楼中楼评论】`,
        `帖子标题：${targetPost.title}`,
        `发帖人：${targetPost.author} · 时间：${targetPost.time} · 赞：${targetPost.votes} · 评论数：${targetPost.commentCount}`,
        targetPost.body ? `已有正文：${targetPost.body}` : '',
        '请在 <reddit_post> 中保留该帖子的 id、版块与发帖人，补全完整正文，并生成 6–10 条有真实 Reddit 社区氛围的多层嵌套评论（至少 2–3 层楼中楼，可含 OP 亲自下场回复）。'
      );
    } else {
      taskLines.push(
        `【本次触发：玩家点开了帖子 ${clampString(act.postId, 48, 'p_detail')}】`,
        '请生成该帖子的完整正文与 6–10 条多层嵌套楼中楼评论。'
      );
    }
  } else if (actionType === 'create_post') {
    const community = clampString(act.community, 64, 'r/CasualConversation') || 'r/CasualConversation';
    const title = clampString(act.title, 240, 'Untitled thread');
    const body = clampString(act.body, 1200, '');
    taskLines.push(
      `【本次触发：玩家以论坛网名（${userHandle}）在 ${community} 发布了新帖】`,
      `新帖标题：${title}`,
      body ? `新帖正文：${body}` : '新帖正文：（无正文，仅标题）',
      `请输出一个 <reddit_post> 块，P| 行使用新生成的唯一 post_id、版块 ${community}、作者 ${userHandle}、时间 just now，保留玩家标题与正文（若为中文可保留或附自然双语），并生成 4–8 条社区网友第一时间涌入的多层楼中楼回复（C|，网友仅看得到匿名网名 ${userHandle}，严禁开天眼认出线下真名）。`
    );
  } else if (actionType === 'reply') {
    const targetPost = isPlainObject(act.post)
      ? act.post
      : posts.find((p) => p && p.id === act.postId) || null;
    const parentId = act.parentCommentId && String(act.parentCommentId).trim() !== '-'
      ? String(act.parentCommentId).trim()
      : null;
    const replyContent = clampString(act.content, 600, '');

    const existingComments = Array.isArray(targetPost?.comments)
      ? targetPost.comments
          .slice(-16)
          .map((c) => `C|${c.id}|${c.parent || '-'}|${c.author}|${c.time}|${c.votes}|${oneLine(c.body).slice(0, 160)}`)
          .join('\n')
      : '';

    taskLines.push(
      `【本次触发：玩家（${userHandle}）在帖子 ${targetPost?.id || act.postId || ''} 中发表了回复】`,
      targetPost ? `原帖：${targetPost.community} · ${targetPost.author} · ${targetPost.title}` : '',
      targetPost?.body ? `原帖正文：${clampString(targetPost.body, 320)}` : '',
      existingComments ? `已有评论楼层：\n${existingComments}` : '',
      parentId
        ? `玩家回复目标：评论 ${parentId}`
        : '玩家回复目标：直接回复原帖（parent 填 -）',
      `玩家回复内容：${replyContent}`,
      '请输出更新后的完整 <reddit_post> 块：保留原帖与已有楼层，加入玩家这条回复（分配新唯一评论 id），并在其下方生成 2–5 条网友或 OP 的真实互动跟评。'
    );
  }

  if (pendingItems.length > 0) {
    taskLines.push(
      '【玩家刚发出的待回应动态/评论（请一并生成自然互动与回复）】',
      ...pendingItems,
      expectsHome
        ? '请结合上述玩家刚发出的新帖/评论，在首页新帖中自然呼应讨论热度，也可同时为对应 postId 附带 <reddit_post> 评论回复！'
        : '请在楼中楼回复中保留并自然回应玩家上述刚发出的帖子/评论，同时补全社区热评！'
    );
  }

  const userContent = [
    `核心角色：${charName}；玩家真名：${userName}；玩家当前匿名论坛网名：${userHandle}（论坛网友仅能看见 ${userHandle}，严禁无故掉马）`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前匿名论坛状态摘要：\n${summaryLines}`,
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
