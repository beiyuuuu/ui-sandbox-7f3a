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
  const pattern = /\[(Photo|Video|图片|视频)[:：]([\s\S]*?)\]/gi;
  const segments = [];
  let at = 0;
  let match;
  while ((match = pattern.exec(value)) !== null) {
    const before = value.slice(at, match.index).trim();
    if (before) {
      segments.push({ type: 'text', content: before });
    }
    const rawKind = match[1].toLowerCase();
    const kind = rawKind === 'video' || rawKind === '视频' ? 'video' : 'photo';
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

function validateIncrementalRedditComments(commentRows, knownParents, { allowOrphanParentFallback = false } = {}) {
  const byId = new Map();
  for (const row of commentRows) {
    const id = String(row?.id ?? '').trim();
    const body = String(row?.body ?? '').trim();
    if (!id || !body) {
      throw new Error('A comment needs an ID and content.');
    }
    if (byId.has(id)) {
      throw new Error(`Duplicate comment ID: ${id}`);
    }
    if (row.parent && row.parent === id) {
      throw new Error(`Circular comment thread at: ${id}`);
    }
    byId.set(id, row);
  }
  // Follow ALL in-block parent edges (both forward and backward) so 2-comment mutual cycles
  // (`c1 -> c2` & `c2 -> c1`) and N-comment cycles are strictly rejected, while external
  // cached parent IDs (not present in `byId`) terminate cleanly.
  const visitState = new Map();
  for (const row of commentRows) {
    if (visitState.get(row.id) === 2) continue;
    const path = [];
    let cur = row;
    while (cur) {
      const st = visitState.get(cur.id) || 0;
      if (st === 2) break;
      if (st === 1) {
        throw new Error(`Circular comment thread at: ${cur.id}`);
      }
      visitState.set(cur.id, 1);
      path.push(cur);
      if (!cur.parent) break;
      if (!byId.has(cur.parent)) {
        if (knownParents && !knownParents.has(cur.parent)) {
          if (allowOrphanParentFallback) {
            cur.orphanParent = cur.parent;
            cur.parent = null;
            break;
          }
          throw new Error(`Unknown parent comment: ${cur.parent}`);
        }
        break;
      }
      cur = byId.get(cur.parent) || null;
    }
    for (const visited of path) visitState.set(visited.id, 2);
  }
}

/**
 * Parses a single `<reddit_post>` body (with or without outer tags).
 * Supports BOTH full `<reddit_post>` blocks (1 `P|` + optional `B|` + `C|`) AND
 * incremental comment-only `<reddit_post>` blocks (0 `P|` rows + 1+ `C|` rows, or
 * `C|` rows whose `parent` references an already-cached local comment ID).
 */
export function parseRedditPostBlock(
  rawBlock,
  { cachedPosts, targetPostId = '', bindToTargetPost = false, allowOrphanParentFallback = false } = {}
) {
  try {
    let content = String(rawBlock ?? '');
    const boundary = content.match(/^\s*<reddit_post>([\s\S]*?)<\/reddit_post>\s*$/i);
    if (boundary) content = boundary[1];

    const posts = [];
    const bodies = new Map();
    const commentRows = [];
    let explicitPostIdHint = '';

    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('POST|')) {
        const [, hintedId] = splitRow(line, 2);
        if (hintedId) explicitPostIdHint = hintedId;
      } else if (line.startsWith('P|')) {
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
          isIncrementalPatch: false,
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

    if (posts.length > 1) {
      throw new Error('A Reddit detail can contain at most one post.');
    }

    let post = null;
    if (posts.length === 1) {
      post = posts[0];
      if (!post.id) {
        throw new Error('The post needs an ID.');
      }
      if ((!post.community || !post.title) && commentRows.length === 0 && !bodies.has(post.id)) {
        throw new Error('The post needs an ID, community and title.');
      }
      if (!post.community || !post.title) {
        post.isIncrementalPatch = true;
      }
      post.body = bodies.get(post.id) || '';
    } else if (commentRows.length > 0 || bodies.size === 1) {
      const inferredId = explicitPostIdHint || (bodies.size === 1 ? [...bodies.keys()][0] : '');
      post = {
        id: inferredId,
        community: '',
        author: '',
        time: '',
        votes: '',
        voteDir: 0,
        commentCount: '',
        title: '',
        body: inferredId ? (bodies.get(inferredId) || '') : '',
        commentsLoaded: true,
        comments: [],
        isIncrementalPatch: true,
      };
    } else {
      throw new Error('A Reddit detail needs a post or incremental comments.');
    }

    const cached = Array.isArray(cachedPosts) ? cachedPosts : [];
    const batchIds = new Set(commentRows.map((r) => r.id));
    const externalParentIds = commentRows
      .map((r) => r.parent)
      .filter((pid) => Boolean(pid && !batchIds.has(pid)));
    const normOrigTitle = (t) => splitRedditTranslation(String(t || '')).original.replace(/\s+/g, ' ').trim().toLowerCase();
    const postOwnsAnyExternalParent = (cand) => {
      if (!cand || externalParentIds.length === 0) return false;
      const itemIds = new Set(
        (Array.isArray(cand.comments) ? cand.comments : []).map((c) => c && c.id).filter(Boolean)
      );
      return externalParentIds.some((pid) => itemIds.has(pid));
    };

    const explicitTargetPost = targetPostId
      ? cached.find((item) => item && item.id === targetPostId) || null
      : null;

    // Verify direct `post.id` cache hit: if LLM reused a generic ID like `P|p1|...` for a brand-new post
    // (different title and zero shared parent comments), do NOT mistake old `p1` for this post!
    const rawDirectCachedPost = bindToTargetPost
      ? null
      : (post.id ? cached.find((item) => item && item.id === post.id) || null : null);
    const directCachedPost = (
      rawDirectCachedPost
      && (
        post.isIncrementalPatch
        || !post.title
        || !rawDirectCachedPost.title
        || normOrigTitle(post.title) === normOrigTitle(rawDirectCachedPost.title)
        || postOwnsAnyExternalParent(rawDirectCachedPost)
      )
    )
      ? rawDirectCachedPost
      : null;

    const candidateTargetPost = (!bindToTargetPost && !directCachedPost) ? explicitTargetPost : null;
    let autoBindToTarget = false;
    if (candidateTargetPost && !bindToTargetPost && !post.isIncrementalPatch && post.id) {
      const referencesTargetComment = postOwnsAnyExternalParent(candidateTargetPost);
      const isPlayerPendingPost = String(candidateTargetPost.id || '').startsWith('fp_');
      const sameOrigTitle = Boolean(
        post.title && candidateTargetPost.title && normOrigTitle(post.title) === normOrigTitle(candidateTargetPost.title)
      );
      const hasNoNpcCommentsYet = isPlayerPendingPost && !(candidateTargetPost.comments || []).some(
        (c) => c && !String(c.id || '').startsWith('fc_')
      );
      const sameCommunity = !post.community || !candidateTargetPost.community
        || String(post.community).toLowerCase() === String(candidateTargetPost.community).toLowerCase();
      if (referencesTargetComment || (isPlayerPendingPost && (sameOrigTitle || (hasNoNpcCommentsYet && sameCommunity)))) {
        autoBindToTarget = true;
      }
    }

    // If incoming comments explicitly reply to an existing cached comment (e.g. `fc_...` inside `p5`)
    // during an unbound `refresh_home` or `story_turn`, bind directly to the post that owns that comment,
    // even if the LLM wrote a generic `P|p1|` header!
    let inferredFromParentOwner = false;
    const parentOwnerPost = (!bindToTargetPost && externalParentIds.length > 0)
      ? (cached.find((item) => postOwnsAnyExternalParent(item)) || null)
      : null;

    let cachedPost = null;
    if (bindToTargetPost) {
      cachedPost = explicitTargetPost;
    } else if (parentOwnerPost && (!directCachedPost || !postOwnsAnyExternalParent(directCachedPost))) {
      cachedPost = parentOwnerPost;
      inferredFromParentOwner = true;
    } else if (directCachedPost) {
      cachedPost = directCachedPost;
    } else if (!post.id || post.isIncrementalPatch || autoBindToTarget) {
      cachedPost = candidateTargetPost;
    }

    if (cachedPost && (bindToTargetPost || autoBindToTarget || inferredFromParentOwner)) {
      post.boundTargetPostId = cachedPost.id;
    }
    const knownParents = post.isIncrementalPatch && !Array.isArray(cachedPosts)
      ? null
      : new Set((cachedPost?.comments || []).map((comment) => comment.id));
    validateIncrementalRedditComments(commentRows, knownParents, { allowOrphanParentFallback });
    const commentTree = buildRedditCommentTree(commentRows, { strict: false });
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
export function extractRedditPayload(rawText, options = {}) {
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

  const allowOrphanParentFallback = options.allowOrphanParentFallback !== undefined
    ? Boolean(options.allowOrphanParentFallback)
    : true;
  const detailOptions = rawPosts.length === 1
    ? { ...options, allowOrphanParentFallback }
    : { cachedPosts: options.cachedPosts, allowOrphanParentFallback };
  for (const rawPost of rawPosts) {
    const parsed = parseRedditPostBlock(rawPost, detailOptions);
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
    lines.push(`- 玩家已加入（Joined）关注版块（${joined.length}）：${joined.slice(0, 30).join('、')}`);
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

export function isRedditPlayerAuthor(author, userName, id = '', playerHandle = '') {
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

export function collectTrailingRedditPlayerReplies(post, userName = '', playerHandle = '') {
  const comments = Array.isArray(post?.comments) ? post.comments : [];
  const trailing = [];
  for (let i = comments.length - 1; i >= 0; i -= 1) {
    const c = comments[i];
    if (!c) continue;
    if (isRedditPlayerAuthor(c.author, userName, c.id, playerHandle)) {
      trailing.unshift(c);
    } else {
      break;
    }
  }
  return trailing;
}

function collectPendingRedditActivities(posts, userName, playerHandle = '') {
  const items = [];
  for (const post of Array.isArray(posts) ? posts : []) {
    if (!post || !post.id) continue;
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const byId = new Map(comments.filter(Boolean).map((c) => [c.id, c]));
    const hasNpcComment = comments.some((c) => c && !isRedditPlayerAuthor(c.author, userName, c.id, playerHandle));

    if (isRedditPlayerAuthor(post.author, userName, post.id, playerHandle) && !hasNpcComment) {
      items.push(
        `- [待回应新帖 | postId=${post.id} | ${post.community}] 玩家（${post.author}）发帖：《${clampString(splitRedditTranslation(post.title || '').original, 76)}》`
      );
    }

    const trailingPlayerComments = collectTrailingRedditPlayerReplies(post, userName, playerHandle);
    for (const c of trailingPlayerComments) {
      const parentId = c.parent && c.parent !== '-' ? String(c.parent).trim() : '';
      const parentComment = parentId ? byId.get(parentId) || null : null;
      const targetDesc = parentComment
        ? `被回复目标原评ID=${parentComment.id}（作者=${parentComment.author}：「${clampString(oneLine(splitRedditTranslation(parentComment.body || '').original), 84)}」）`
        : parentId
          ? `被回复目标原评ID=${parentId}`
          : `直接回复主帖 OP=${post.author}`;
      items.push(
        `- [待回应楼中楼回复 | postId=${post.id} | ${post.community} | 玩家评论ID=${c.id}（新回复 parent 请填 ${c.id}） | ${targetDesc}] 玩家（${c.author}）回复：「${clampString(oneLine(splitRedditTranslation(c.body || '').original), 84)}」`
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
  const scopedOpenPost = actionType === 'open_post'
    ? (isPlainObject(act.post) ? act.post : posts.find((p) => p && p.id === act.postId) || null)
    : null;
  const pendingItems = actionType === 'refresh_home'
    ? collectPendingRedditActivities(posts, userName, state.playerHandle)
    : (actionType === 'open_post' && scopedOpenPost
        ? collectPendingRedditActivities([scopedOpenPost], userName, state.playerHandle)
        : []);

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
    } else if (actionType === 'reply') {
      systemLines.push(
        '严格遵守 <reddit_post> v2 增量回帖格式（仅输出新增的 7 列 C| 楼中楼回复，无需重抄原帖 B| 或旧楼层）：',
        '<reddit_post>',
        'C|r1|被回复评论id|u/replier1|just now|28|Direct reply to player⟡针对玩家回复的跟评译文⟡',
        'C|r2|r1|u/replier2|just now|9|Nested follow-up⟡顺着接话的楼中楼译文⟡',
        '</reddit_post>',
        '顶级评论 parent 写 -，楼中楼 parent 可直接写上方已存在的评论 id（如玩家刚发的 fc_...）或本块新增的评论 id，禁止循环引用。'
      );
    } else {
      systemLines.push(
        '严格遵守 <reddit_post> v2 协议格式（1 行 P|、1 行 B| 与多行 7 列 C| 楼中楼评论）：',
        '<reddit_post>',
        'P|post_id|r/Community|u/author|2h|1.2k|186|English Title⟡中文标题翻译⟡',
        'B|post_id|Full post body⟡中文正文翻译⟡',
        'C|c1|-|u/commenter1|1h|320|Comment body⟡中文翻译⟡',
        'C|c2|c1|u/commenter2|35m|94|Nested reply⟡楼中楼翻译⟡',
        '</reddit_post>',
        '顶级评论 parent 写 -，楼中楼 parent 写已存在的上级评论 id，绝不出现循环引用。'
      );
    }
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push('\n【挂载的匿名论坛世界书规则】\n' + String(worldbookText).trim());
  }

  const usedPostIdList = [
    ...new Set([
      ...posts.map((p) => String(p?.id || '').trim()),
      ...(Array.isArray(state.deletedPostIds) ? state.deletedPostIds.map((id) => String(id || '').trim()) : []),
    ].filter(Boolean)),
  ];
  const usedPostIdSet = new Set(usedPostIdList);
  let nextBatchIndex = Math.floor(posts.length / 5) + 1;
  while (usedPostIdSet.has(`p_b${nextBatchIndex}_1`) || usedPostIdSet.has(`p${nextBatchIndex}_1`)) {
    nextBatchIndex += 1;
  }
  const freshPostIdHint = `p_b${nextBatchIndex}_1、p_b${nextBatchIndex}_2…`;

  const lastBatchRedditBlacklist =
    actionType === 'refresh_home' && (posts.length > 0 || usedPostIdList.length > 0)
      ? [
          '【已入库帖子与占用 ID · 防撞车黑名单（严禁重复相同标题/事件切角，且新帖 post_id 严禁复用下方任何已占用 ID 或笼统的 p1/p2！）】',
          usedPostIdList.length > 0
            ? `- 已占用严禁复用的 post_id：${usedPostIdList.slice(0, 24).join(', ')}（本轮新帖 post_id 请统一采用全新批次前缀，如 ${freshPostIdHint}）`
            : '',
          ...posts.slice(0, 6).map((p) => {
            const origTitle = clampString(splitRedditTranslation(p.title || '').original, 84);
            const origBody = clampString(oneLine(splitRedditTranslation(p.body || '').original), 72);
            return `- [id=${p.id} | ${p.community}] ${p.author}：《${origTitle}》${origBody ? `（${origBody}）` : ''}`;
          }),
        ].filter(Boolean).join('\n')
      : '';

  const taskLines = [];
  if (actionType === 'refresh_home') {
    const targetCommunity = clampString(act.community, 64, '');
    const targetQuery = clampString(act.query, 96, '');
    const homeTab = clampString(act.tab, 24, 'for_you').toLowerCase();
    const joinedList = (Array.isArray(act.joinedCommunities) ? act.joinedCommunities : state.joinedCommunities || [])
      .map((c) => clampString(c, 64, ''))
      .filter(Boolean);

    if (targetCommunity) {
      taskLines.push(
        `【本次触发：玩家在 Reddit 定向刷新了指定版块 ${targetCommunity}】`,
        `请严格在 ${targetCommunity} 版块内输出 5–7 条风格鲜明、立场多元的 Reddit 新帖（所有 P| 行的第 3 列版块名必须填 ${targetCommunity}，P| 与 B| 成对出现，post_id 请使用全新批次 ID 如 ${freshPostIdHint}，严禁复用 p1/p2 或已有 ID）。`
      );
    } else if (targetQuery) {
      const scopeHint = homeTab === 'following' && joinedList.length > 0
        ? `（版块严格限定在已关注频道：${joinedList.join('、')}）`
        : '';
      taskLines.push(
        `【本次触发：玩家在 Reddit 按关键词「${targetQuery}」定向搜索刷帖${scopeHint}】`,
        `请围绕主题/关键词「${targetQuery}」${scopeHint}输出 5–7 条不同版块角度的 Reddit 新帖（注意：每条帖子的标题或正文必须自然包含「${targetQuery}」字样以便匹配当前搜索过滤视图！P| 与 B| 成对出现，post_id 请使用全新批次 ID 如 ${freshPostIdHint}，严禁复用 p1/p2 或已有 ID）。`
      );
    } else if (homeTab === 'following' && joinedList.length > 0) {
      taskLines.push(
        `【本次触发：玩家切在 Reddit「Following（已关注频道）」定向刷新】`,
        `玩家当前已 Join 关注的频道清单：${joinedList.join('、')}`,
        `请严格从上述【已关注频道清单】（${joinedList.join(' / ')}）中挑选版块，输出 5–7 条崭新的 Reddit 帖子（P| 行第 3 列版块名必须 100% 属于上述已关注频道，绝不编造未关注的陌生版块以免在 Following 页被隐藏；P| 与 B| 成对出现，post_id 请使用全新批次 ID 如 ${freshPostIdHint}，严禁复用 p1/p2 或已有 ID）。`
      );
    } else {
      taskLines.push(
        '【本次触发：玩家刷新了 Reddit 匿名论坛首页（For You）】',
        `请结合近期剧情与世界观圈层，自拟或选用贴合当前题材的多元 r/... 社区版块，输出 5–7 条风格鲜明、立场各异的 Reddit 帖子（P| 与 B| 成对出现，post_id 请使用全新批次 ID 如 ${freshPostIdHint}，严禁复用 p1/p2 或上方已占用 ID），混排圈层热议、疑似熟人匿名树洞、日常奇葩求助与行业背景贴，并让各帖赞数与评论量严格匹配所属 Subreddit 的受众规模与发帖时长（小众校友/细分内部版几十至数百赞，全站大众热门版数千至数万赞）。`
      );
    }
  } else if (actionType === 'open_post') {
    const targetPost = isPlainObject(act.post)
      ? act.post
      : posts.find((p) => p && p.id === act.postId) || null;
    if (targetPost) {
      const loadedComments = Array.isArray(targetPost.comments) ? targetPost.comments.filter(Boolean) : [];
      const loadedCommentsPreview = loadedComments.length > 0
        ? loadedComments
            .slice(-18)
            .map((c) => `C|${c.id}|${c.parent || '-'}|${c.author}|${c.time}|${c.votes}|${oneLine(c.body).slice(0, 240)}`)
            .join('\n')
        : '';
      taskLines.push(
        `【本次触发：玩家${loadedComments.length > 0 ? '刷新' : '点开'}了帖子 ${targetPost.id}（${targetPost.community}）查看完整正文与楼中楼评论】`,
        `帖子标题：${targetPost.title}`,
        `发帖人：${targetPost.author} · 时间：${targetPost.time} · 赞：${targetPost.votes} · 评论数：${targetPost.commentCount}`,
        targetPost.body ? `已有正文：${targetPost.body}` : '',
        loadedCommentsPreview
          ? `【当前帖子已入库的既有评论树（请勿重抄相同内容或重复旧评论 ID；你输出的新 C| 评论可将 parent 指向下方已有评论 ID 继续深入盖楼，或用 - 开启新一级热评）】\n${loadedCommentsPreview}`
          : '',
        loadedCommentsPreview
          ? `请在 <reddit_post> 中仅以增量方式输出 5–9 条崭新的 C| 多层互动评论行（无需重抄 P| 与 B| 行；若输出 P| 行则 post_id 必须原样保持 ${targetPost.id}，严禁改成 p1 等其他 ID，也严禁重抄上方已入库旧评论）。`
          : '请在 <reddit_post> 中保留该帖子的 id、版块与发帖人，补全饱满的完整正文，并生成 9–14 条有真实 Reddit 社区氛围的多层嵌套评论（至少 2–3 层分叉楼中楼，可含 OP 亲自下场回复与负赞争议反杀）。'
      );
    } else {
      taskLines.push(
        `【本次触发：玩家点开了帖子 ${clampString(act.postId, 48, 'p_detail')}】`,
        '请生成该帖子的完整正文与 9–14 条多层嵌套楼中楼评论。'
      );
    }
  } else if (actionType === 'create_post') {
    const targetPost = isPlainObject(act.post)
      ? act.post
      : (act.postId ? posts.find((p) => p && p.id === act.postId) : null);
    const existingPostId = clampString(act.postId || targetPost?.id || '', 64, '');
    const community = clampString(act.community || targetPost?.community, 64, 'r/CasualConversation') || 'r/CasualConversation';
    const title = clampString(act.title || targetPost?.title, 400, 'Untitled thread');
    const body = clampString(act.body ?? targetPost?.body ?? '', 3200, '');
    taskLines.push(
      `【本次触发：玩家以论坛网名（${userHandle}）在 ${community} 发布了新帖】`,
      existingPostId ? `已入库帖子 ID（P| 与 B| 行请直接复用此 post_id）：${existingPostId}` : '',
      `新帖标题：${title}`,
      body ? `新帖完整正文：${body}` : '新帖正文：（无正文，仅标题）',
      `请输出 <reddit_post> 块：${existingPostId ? `P| 行直接复用 post_id=${existingPostId}` : 'P| 行使用唯一 post_id'}、版块 ${community}、作者 ${userHandle}，保留玩家原帖，并生成 4–8 条社区网友第一时间涌入的多层楼中楼回复（C|，网友仅看得到匿名网名 ${userHandle}，严禁开天眼认出线下真名）。`
    );
  } else if (actionType === 'reply') {
    const targetPost = isPlainObject(act.post)
      ? act.post
      : posts.find((p) => p && p.id === act.postId) || null;
    const resolvedPostId = targetPost?.id || clampString(act.postId, 64, '') || 'p_detail';
    const explicitParentId = act.parentCommentId && String(act.parentCommentId).trim() !== '-'
      ? String(act.parentCommentId).trim()
      : null;
    const replyContent = clampString(act.content, 1200, '');
    const allComments = Array.isArray(targetPost?.comments) ? targetPost.comments : [];
    const byCommentId = new Map(allComments.filter(Boolean).map((c) => [c.id, c]));

    // Collect ALL trailing pending player replies in this post (supports both immediate single reply
    // AND manual-refresh mode where the player replied to 1 or multiple comments before tapping `↻`!)
    const trailingSaved = collectTrailingRedditPlayerReplies(targetPost, userName, state.playerHandle);
    const explicitSaved = act.replyCommentId ? byCommentId.get(String(act.replyCommentId).trim()) || null : null;
    const savedQueue = [...trailingSaved];
    if (explicitSaved && !savedQueue.some((c) => c.id === explicitSaved.id)) {
      savedQueue.push(explicitSaved);
    }

    const replyEntries = savedQueue.length > 0
      ? savedQueue.map((pc) => {
          const pId = pc.parent && String(pc.parent).trim() !== '-' ? String(pc.parent).trim() : null;
          return {
            replyCommentId: pc.id,
            parentId: pId,
            parentComment: pId ? byCommentId.get(pId) || null : null,
            body: pc.body || replyContent,
            author: pc.author || userHandle,
          };
        })
      : [
          {
            replyCommentId: clampString(act.replyCommentId, 64, ''),
            parentId: explicitParentId,
            parentComment: explicitParentId ? byCommentId.get(explicitParentId) || null : null,
            body: replyContent,
            author: userHandle,
          },
        ];

    const buildAncestorChainFor = (pId) => {
      const chain = [];
      const seen = new Set();
      let cursor = pId ? byCommentId.get(pId) : null;
      while (cursor && !seen.has(cursor.id) && chain.length < 12) {
        seen.add(cursor.id);
        chain.unshift(cursor);
        cursor = cursor.parent && cursor.parent !== '-' ? byCommentId.get(cursor.parent) : null;
      }
      return chain;
    };

    // Select context comments: always guarantee ALL ancestor chains + top root comments + latest comments + player replies
    const contextSet = new Set();
    const contextList = [];
    const pushCtx = (c) => {
      if (!c || !c.id || contextSet.has(c.id)) return;
      contextSet.add(c.id);
      contextList.push(c);
    };
    const perEntryAncestors = replyEntries.map((entry) => {
      const chain = buildAncestorChainFor(entry.parentId);
      for (const ac of chain) pushCtx(ac);
      return chain;
    });
    for (const c of allComments.slice(0, 4)) pushCtx(c);
    for (const c of allComments.slice(-16)) pushCtx(c);
    for (const pc of savedQueue) pushCtx(pc);

    const existingCommentsText = contextList
      .map((c) => `C|${c.id}|${c.parent || '-'}|${c.author}|${c.time}|${c.votes}|${oneLine(c.body).slice(0, 280)}`)
      .join('\n');

    if (replyEntries.length === 1) {
      const entry = replyEntries[0];
      const ancestorChain = perEntryAncestors[0];
      const parentComment = entry.parentComment;
      const parentId = entry.parentId;
      const playerReplyId = entry.replyCommentId;
      const ancestorChainText = ancestorChain.length > 1
        ? ancestorChain
            .slice(0, -1)
            .map((c) => `  ↳ [${c.id}] ${c.author}：「${clampString(oneLine(c.body), 240)}」`)
            .join('\n')
        : '';

      taskLines.push(
        `【本次触发：玩家（${userHandle}）在帖子 ${resolvedPostId} 中${parentComment ? `定点回复了 ${parentComment.author} 的评论 [${parentComment.id}]` : '发表了回复'}】`,
        targetPost ? `原帖信息：[${targetPost.id}] ${targetPost.community} · 发帖人 OP=${targetPost.author}（赞 ${targetPost.votes}）` : '',
        targetPost ? `原帖标题：${targetPost.title}` : '',
        targetPost?.body ? `原帖完整正文：\n${clampString(targetPost.body, 3200)}` : '原帖完整正文：（仅标题无正文）',
        ancestorChainText ? `【被回复楼层的上文脉络】\n${ancestorChainText}` : '',
        parentComment
          ? `【被玩家直接回复的目标评论（请重点核对此条原话！）】ID=${parentComment.id}｜作者=${parentComment.author}（赞 ${parentComment.votes}）：\n「${clampString(parentComment.body, 800)}」`
          : parentId
            ? `【玩家回复目标】评论 ID=${parentId}`
            : `【玩家回复目标】直接回复楼主（${targetPost?.author || 'OP'}）的原帖（parent=-）`,
        playerReplyId
          ? `【玩家刚发出的回复（已入库，ID=${playerReplyId}，切勿重复抄写）】作者=${entry.author}｜parent=${parentId || '-'}（直接挂在 ${parentComment ? `${parentComment.author} 的评论 [${parentComment.id}] 下` : '主帖下'}）：\n「${entry.body}」`
          : `【玩家刚发出的回复】作者=${entry.author}｜parent=${parentId || '-'}：\n「${entry.body}」`,
        existingCommentsText ? `【当前帖子相关楼层参考（已入库，无需重抄）】\n${existingCommentsText}` : '',
        playerReplyId
          ? `请以【增量方式】输出 <reddit_post> 块：严禁重抄原帖 B| 正文与上方已入库的旧评论/玩家回复！只需输出 4–7 条新生成的 C| 互动回复——其中直接回应玩家的 C| 行第 3 列 parent 必须填「${playerReplyId}」（例如 C|r1|${playerReplyId}|${parentComment ? parentComment.author : 'u/replier'}|just now|24|...），优先让被玩家点名回复的原层主${parentComment ? ` ${parentComment.author} 本人顺着自己上一句「${clampString(oneLine(splitRedditTranslation(parentComment.body || '').original), 72)}」接话/反驳/追问` : ''}，并搭配 OP 或围观网友顺着盖楼（可选保留 1 行 P|${resolvedPostId}|... 或仅输出新增 C| 行）。`
          : '请以【增量方式】输出 <reddit_post> 块：无需重抄旧评论，仅输出针对玩家回复新增的 4–7 条 C| 楼中楼互动回复。'
      );
    } else {
      const multiBlocks = replyEntries.map((entry, idx) => {
        const ancestorChain = perEntryAncestors[idx];
        const ancLines = ancestorChain.length > 1
          ? `  上文脉络：${ancestorChain.slice(0, -1).map((c) => `[${c.id}] ${c.author}:「${clampString(oneLine(c.body), 120)}」`).join(' → ')}\n`
          : '';
        const targetLine = entry.parentComment
          ? `  被玩家直接回复的目标原评：ID=${entry.parentComment.id}｜作者=${entry.parentComment.author}（赞 ${entry.parentComment.votes}）：「${clampString(entry.parentComment.body, 500)}」`
          : entry.parentId
            ? `  被玩家直接回复的目标原评：ID=${entry.parentId}`
            : `  回复目标：直接回复楼主（${targetPost?.author || 'OP'}）的主帖（parent=-）`;
        const replyLine = `  玩家刚发出的回复（已入库 ID=${entry.replyCommentId}，parent=${entry.parentId || '-'}，切勿重抄）：「${entry.body}」`;
        const bindRule = `  → 回应要求：请至少生成 1–2 条第 3 列 parent 填为「${entry.replyCommentId}」的 C| 行（优先由 ${entry.parentComment ? `${entry.parentComment.author} 本人` : `楼主 ${targetPost?.author || 'OP'}`} 紧扣上述目标原评与玩家回复接话）！`;
        return `【待回应玩家回复 #${idx + 1}】\n${ancLines}${targetLine}\n${replyLine}\n${bindRule}`;
      });

      taskLines.push(
        `【本次触发：玩家（${userHandle}）在帖子 ${resolvedPostId} 中连续回复了 ${replyEntries.length} 条楼层】`,
        targetPost ? `原帖信息：[${targetPost.id}] ${targetPost.community} · 发帖人 OP=${targetPost.author}（赞 ${targetPost.votes}）` : '',
        targetPost ? `原帖标题：${targetPost.title}` : '',
        targetPost?.body ? `原帖完整正文：\n${clampString(targetPost.body, 3200)}` : '原帖完整正文：（仅标题无正文）',
        ...multiBlocks,
        existingCommentsText ? `【当前帖子相关楼层参考（已入库，无需重抄）】\n${existingCommentsText}` : '',
        `请以【增量方式】输出 <reddit_post> 块：严禁重抄原帖 B| 正文与上方已入库的旧评论/玩家回复！请针对上方全部 ${replyEntries.length} 条玩家回复，共输出 4–8 条新生成的 C| 楼中楼互动跟评（每条回应对应玩家回复的 C| 第 3 列 parent 必须精准填写对应的玩家回复 ID：${replyEntries.map((e) => e.replyCommentId).filter(Boolean).join(' / ')}）。`
      );
    }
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

  const establishedCommunities = [
    ...new Set([
      ...(Array.isArray(state.joinedCommunities) ? state.joinedCommunities : []),
      ...posts.map((p) => p?.community),
    ].map((c) => clampString(c, 64, '')).filter(Boolean)),
  ];
  const redditCommunityRegistry = establishedCommunities.length > 0
    ? `【本局已建档 Subreddit 版块唯一名录（共 ${establishedCommunities.length} 个）】：${establishedCommunities.slice(0, 40).join('、')}\n⚠️ 版块复用准则：当新帖属于本局已建档的同一所院校、同一座城市、同一行业或同一圈层社区时，请优先原样复用上方已有的 r/... 版块名，避免同一圈层每轮分裂出多个近义重复版块名；开拓全新话题领域时可正常引入新 r/... 版块。`
    : '';

  const userContent = [
    `核心角色：${charName}；玩家真名：${userName}；玩家当前匿名论坛网名：${userHandle}（论坛网友仅能看见 ${userHandle}，严禁无故掉马）`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前匿名论坛状态摘要：\n${summaryLines}`,
    redditCommunityRegistry,
    lastBatchRedditBlacklist,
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
