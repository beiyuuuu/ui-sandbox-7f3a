import {
  splitRedditTranslation,
  parseRedditMediaSegments,
  buildRedditCommentTree,
} from '../core/reddit-protocol.js';
import { sanitizeGeneratedImageUrl, toDisplayImageUrl } from '../core/image-bridge.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const COMMUNITY_COLORS = ['#8ba8b6', '#a88bb6', '#91b88b', '#b69b79', '#7f9fc2', '#ae8992'];
const AVATAR_COLORS = ['#607d8c', '#7d6c91', '#547d72', '#956f61', '#657fa1', '#8c687f'];
const QUICK_COMMUNITIES = ['r/CasualConversation', 'r/relationship_advice', 'r/offmychest'];

const ICON_SHAPES = {
  back: [['path', { d: 'M15 18l-6-6 6-6' }]],
  close: [['path', { d: 'M6 6l12 12M18 6l-12 12' }]],
  plus: [
    ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '3' }],
    ['path', { d: 'M12 7v10M7 12h10' }],
  ],
  refresh: [
    ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
    ['path', { d: 'M20.5 3.5V9h-5.5' }],
  ],
  search: [
    ['circle', { cx: '11', cy: '11', r: '7' }],
    ['path', { d: 'M20 20l-4-4' }],
  ],
  up: [['path', { d: 'M12 20V4m-6 6 6-6 6 6' }]],
  down: [['path', { d: 'M12 4v16m6-6-6 6-6-6' }]],
  comment: [['path', { d: 'M20 11.5a8 8 0 0 1-8 8 9.6 9.6 0 0 1-4-.9L4 20l1.5-4A8 8 0 1 1 20 11.5Z' }]],
  share: [['path', { d: 'M7 20v-3a7 7 0 0 1 7-7h7m-5-5 5 5-5 5' }]],
  photo: [
    ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '3' }],
    ['circle', { cx: '8.5', cy: '8.5', r: '1.5' }],
    ['path', { d: 'M21 15l-5-5L5 21' }],
  ],
  video: [
    ['rect', { x: '3', y: '4', width: '18', height: '16', rx: '3' }],
    ['path', { d: 'M10 8l6 4-6 4Z' }],
  ],
  minus: [['path', { d: 'M7 12h10' }]],
  plusSmall: [['path', { d: 'M7 12h10M12 7v10' }]],
  chevron: [['path', { d: 'M6 9l6 6 6-6' }]],
  send: [['path', { d: 'M12 19V5m-6 6 6-6 6 6' }]],
  trash: [
    ['path', { d: 'M4.5 7h15M9.5 7V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3V7' }],
    ['path', { d: 'M6.8 7l.9 12.2c.1.9.8 1.5 1.7 1.5h5.2c.9 0 1.6-.6 1.7-1.5L17.2 7' }],
  ],
};

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function str(v, fallback = '') {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return fallback;
}

function shortAuthor(author) {
  return str(author).trim().replace(/^u\//i, '') || 'anonymous';
}

function normalizeAuthorKey(author) {
  return shortAuthor(author).toLowerCase();
}

function normalizeCommunity(input) {
  const clean = str(input).trim().replace(/\s+/g, '');
  if (!clean) return 'r/CasualConversation';
  return /^r\//i.test(clean) ? `r/${clean.slice(2)}` : `r/${clean}`;
}

function timeLabel(value) {
  const clean = str(value).trim() || 'now';
  return /(?:ago|now|刚刚)$/i.test(clean) ? clean : `${clean} ago`;
}

function hashOf(text) {
  let sum = 0;
  for (const ch of str(text)) {
    sum += ch.charCodeAt(0);
  }
  return sum;
}

function countDescendants(node) {
  if (!node || !Array.isArray(node.children) || node.children.length === 0) return 0;
  let total = node.children.length;
  for (const child of node.children) {
    total += countDescendants(child);
  }
  return total;
}

function createSvgIcon(doc, name, size = 18, strokeWidth = 1.9) {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(strokeWidth));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const shapes = ICON_SHAPES[name] || ICON_SHAPES.comment;
  for (const [tag, attrs] of shapes) {
    const el = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    svg.appendChild(el);
  }
  return svg;
}

function createSnooSvg(doc, size = 26) {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');

  const specs = [
    ['circle', { cx: '24', cy: '24', r: '23', fill: '#ff4500' }],
    ['path', { d: 'M34 13a4 4 0 1 1-3.3 6.2c-2.5-1.3-5.5-1.8-8.4-1.5l1.5-7 6 1.3a4 4 0 0 1 4.2 1Z', fill: '#ffffff' }],
    ['path', { d: 'm24 11-1.8 8', stroke: '#ff4500', 'stroke-width': '1.8', fill: 'none' }],
    ['path', { d: 'M11 26c-3 0-4 4-1 6 1 5 7 8 14 8s13-3 14-8c3-2 2-6-1-6-2 0-3 1-3 2-3-2-6-3-10-3s-8 1-10 3c-1-1-2-2-3-2Z', fill: '#ffffff' }],
    ['circle', { cx: '18', cy: '30', r: '2.2', fill: '#ff4500' }],
    ['circle', { cx: '30', cy: '30', r: '2.2', fill: '#ff4500' }],
    ['path', { d: 'M18 35c4 3 8 3 12 0', fill: 'none', stroke: '#ff4500', 'stroke-width': '1.8', 'stroke-linecap': 'round' }],
  ];
  for (const [tag, attrs] of specs) {
    const el = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    svg.appendChild(el);
  }
  return svg;
}

function makeEl(doc, tag, className, text) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function normalizeForumState(vm) {
  const raw = isObj(vm?.chatState?.apps?.forum)
    ? vm.chatState.apps.forum
    : isObj(vm?.forum)
      ? vm.forum
      : {};

  const joined = Array.isArray(raw.joinedCommunities)
    ? raw.joinedCommunities.map((c) => str(c).trim()).filter(Boolean)
    : [];

  let lastError = '';
  if (typeof raw.lastError === 'string') lastError = raw.lastError.trim();
  else if (isObj(raw.lastError)) lastError = str(raw.lastError.message || raw.lastError.text).trim();

  const posts = Array.isArray(raw.posts)
    ? raw.posts
        .filter(isObj)
        .map((p, idx) => ({
          id: str(p.id).trim() || `p_${idx}`,
          community: str(p.community).trim() || 'r/CasualConversation',
          author: str(p.author).trim() || 'u/anonymous',
          time: str(p.time).trim() || 'now',
          votes: str(p.votes, '0').trim() || '0',
          voteDir: p.voteDir === 1 ? 1 : p.voteDir === -1 ? -1 : 0,
          commentCount: str(p.commentCount ?? (Array.isArray(p.comments) ? p.comments.length : '0'), '0').trim() || '0',
          title: str(p.title),
          body: str(p.body),
          commentsLoaded: p.commentsLoaded === true,
          generatedMedia: (() => {
            const out = {};
            if (isObj(p.generatedMedia)) {
              for (const [k, v] of Object.entries(p.generatedMedia)) {
                const cu = sanitizeGeneratedImageUrl(toDisplayImageUrl(v) || v);
                if (cu) out[String(k)] = cu;
              }
            } else if (Array.isArray(p.generatedMedia)) {
              p.generatedMedia.forEach((v, mi) => {
                const cu = sanitizeGeneratedImageUrl(toDisplayImageUrl(v) || v);
                if (cu) out[String(mi)] = cu;
              });
            }
            return out;
          })(),
          comments: Array.isArray(p.comments)
            ? p.comments
                .filter(isObj)
                .map((c, ci) => ({
                  id: str(c.id).trim() || `c_${idx}_${ci}`,
                  parent: c.parent === null || c.parent === undefined || String(c.parent).trim() === '' || String(c.parent).trim() === '-'
                    ? null
                    : String(c.parent).trim(),
                  author: str(c.author).trim() || 'u/anonymous',
                  time: str(c.time).trim() || 'now',
                  votes: str(c.votes, '0').trim() || '0',
                  voteDir: c.voteDir === 1 ? 1 : c.voteDir === -1 ? -1 : 0,
                  body: str(c.body),
                }))
            : [],
        }))
    : [];

  return {
    activePostId: str(raw.activePostId).trim(),
    tab: raw.tab === 'following' ? 'following' : 'for_you',
    searchQuery: str(raw.searchQuery),
    playerHandle: str(raw.playerHandle).trim().replace(/^[@u]\/|^@+/i, '').replace(/\s+/g, '_'),
    joinedCommunities: joined,
    unreadCount: Number.isFinite(Number(raw.unreadCount)) ? Math.max(0, Math.floor(Number(raw.unreadCount))) : 0,
    lastError,
    posts,
  };
}

/**
 * Default vivid bilingual inner-entertainment forum mock data matching the frozen contract.
 */
export function createDefaultForumMockData() {
  return {
    activePostId: '',
    tab: 'for_you',
    searchQuery: '',
    joinedCommunities: ['r/CpopGossip', 'r/Cdrama'],
    unreadCount: 0,
    lastError: null,
    posts: [
      {
        id: 'p101',
        community: 'r/CpopGossip',
        author: 'u/melon_hunter',
        time: '2h',
        votes: '1.4k',
        voteDir: 0,
        commentCount: '328',
        title: 'Hengdian paparazzi caught Li Yao (黎曜) drinking straight from Xia Zhiwei (夏知微)\'s milk tea before the van door closed??⟡横店代拍拍到黎曜上保姆车前直接喝了夏知微手里的奶茶？？⟡',
        body: 'Not even a separate straw. The clip is already #1 on Weibo Hot Search and both studios have been dead silent for 45 minutes.\n[Photo: Blurry telephoto shot outside Hengdian Studio Gate 3 showing Li Yao leaning in with a half-smile while taking a taro milk tea cup from Xia Zhiwei right as the black MPV sliding door shuts]⟡连吸管都没换一根。原视频已经在微博热搜爆成第一了，两边工作室整整45分钟死寂无声。\n[Photo: 横店三号门外糊图长焦路透：黑色保姆车滑门合上前的一瞬间，黎曜挑眉笑着从夏知微手里顺过半杯芋泥波波奶茶喝了一口]⟡',
        commentsLoaded: true,
        comments: [
          {
            id: 'c1',
            parent: null,
            author: 'u/tea_seismograph',
            time: '1h',
            votes: '612',
            voteDir: 0,
            body: 'His manager handing over the iPad two seconds later is pure comedy. That man knew the PR night shift just started.⟡两秒后经纪人面无表情递平板那一幕简直喜剧拉满，哥们一看就知道今晚公关通宵班跑不掉了。⟡',
          },
          {
            id: 'c2',
            parent: 'c1',
            author: 'u/melon_hunter',
            time: '54m',
            votes: '284',
            voteDir: 0,
            body: 'OP here — another fan stationed by the parking lot confirmed Li Yao literally told the driver not to rush because "the paparazzo already got the shot anyway."⟡楼主补充——停车场蹲点的站姐说黎曜甚至让司机别急着开，原话差不多是“反正拍都拍了”。⟡',
          },
          {
            id: 'c3',
            parent: 'c2',
            author: 'u/cp_delulu_phd',
            time: '41m',
            votes: '193',
            voteDir: 0,
            body: 'Wait… "already got the shot anyway"?! That is NOT the sentence of someone who plans to issue a cold "just colleagues" statement!⟡等等……“反正拍都拍了”？！这绝对不是打算发冷冰冰“只是普通同事”声明的人能说出来的话！⟡',
          },
          {
            id: 'c4',
            parent: 'c3',
            author: 'u/industry_intern99',
            time: '26m',
            votes: '88',
            voteDir: 0,
            body: 'Calm down lol, their drama starts pre-heating next week. Half the marketing accounts in Hengdian got the same high-res crop at the exact same minute.⟡先冷静点哈哈，他俩新剧下周就开始预热了，横店一半营销号几乎同一分钟拿到同款高清裁切图。⟡',
          },
          {
            id: 'c5',
            parent: null,
            author: 'u/taro_boba_defender',
            time: '48m',
            votes: '149',
            voteDir: 0,
            body: 'Honestly I just need to know which milk tea shop near Hengdian makes taro boba good enough to risk a Hot Search meltdown over.⟡说实话我现在只想知道横店附近哪家奶茶店的芋泥波波好喝到值得冒着热搜爆炸的风险抢着喝。⟡',
          },
          {
            id: 'c6',
            parent: 'c5',
            author: 'u/hengdian_extras',
            time: '31m',
            votes: '74',
            voteDir: 0,
            body: 'It is the corner shop across from Ming & Qing Palace Studios, half-sugar less ice, sells out before 6 PM every day.⟡清明上河图对面拐角那家，半糖少冰，每天傍晚六点前必售罄。⟡',
          },
        ],
      },
      {
        id: 'p102',
        community: 'r/Cdrama',
        author: 'u/costume_frame',
        time: '5h',
        votes: '892',
        voteDir: 0,
        commentCount: '164',
        title: 'Leaked 18-second script reading clip of Li Yao & Xia Zhiwei — the tension during the lantern interrogation scene is unreal⟡黎曜与夏知微18秒围读路透流出——灯下审讯那场戏的张力太绝了⟡',
        body: 'Say whatever you want about the gossip, these two actually bounce off each other effortlessly without over-acting.\n[Video: 18s handheld rehearsal clip from the drama set where Li Yao taps the table edge while Xia Zhiwei holds his gaze without blinking as the director whispers "keep rolling"]⟡不管外面八卦吵成什么样，这俩人搭戏是真的毫不费力、完全不尬演。\n[Video: 18秒片场手持围读花絮：黎曜指节轻叩桌沿压低声线，夏知微一眨不眨迎着他的目光接词，画外导演小声喊着“别停继续拍”]⟡',
        commentsLoaded: true,
        comments: [
          {
            id: 'c201',
            parent: null,
            author: 'u/suspense_watcher',
            time: '4h',
            votes: '241',
            voteDir: 0,
            body: 'The way her micro-expression shifts right before his line lands — finally a costume mystery that treats the audience like adults.⟡他台词落下来之前她那一秒的微表情切换太到位了——总算有部古装悬疑剧把观众当成年人看了。⟡',
          },
          {
            id: 'c202',
            parent: 'c201',
            author: 'u/costume_frame',
            time: '3h',
            votes: '96',
            voteDir: 0,
            body: 'Agreed! The cinematographer also hinted they shot the rain courtyard scene in one continuous take last night.⟡同意！摄影指导昨晚还暗示雨夜庭院那场戏是一镜到底拍完的。⟡',
          },
          {
            id: 'c203',
            parent: 'c202',
            author: 'u/midnight_subs',
            time: '2h',
            votes: '52',
            voteDir: 0,
            body: 'Please tell me international streaming gets simultaneous subtitles this time, I cannot wait three weeks dodging spoilers.⟡拜托告诉我这次海外流媒体会同步上字幕，我真不想躲三周剧透了。⟡',
          },
        ],
      },
      {
        id: 'p103',
        community: 'r/AsianEntertainment',
        author: 'u/global_melon_desk',
        time: '8h',
        votes: '536',
        voteDir: 0,
        commentCount: '97',
        title: 'Why is C-ent PR so much faster at burying rumors than confirming anything? (Case study: today\'s Li Yao / Xia Zhiwei trend)⟡为什么内娱公关压热搜永远比回应快？（案例：今天黎曜与夏知微的爆词条）⟡',
        body: 'Watching Weibo trends from abroad is wild: within 20 minutes three unrelated brand endorsements popped up right below #1.\n[Photo: Screenshot collage of Weibo Hot Search ranks #1 through #6 showing the red "Explosive" badge at #1 followed by sudden fashion-week filler tags]⟡在海外围观微博热搜太魔幻了：不到二十分钟，第一名下面瞬间冒出三条毫不相干的品牌活动词条。\n[Photo: 微博热搜前六名拼图截图：第一名挂着鲜红的“爆”字标，紧随其后突然空降数条时尚活动缓冲热搜]⟡',
        commentsLoaded: true,
        comments: [
          {
            id: 'c301',
            parent: null,
            author: 'u/pr_observer_uk',
            time: '6h',
            votes: '178',
            voteDir: 0,
            body: 'Because silence lets both drama fans and solo fans keep arguing, which actually doubles engagement without committing the agency to a lie.⟡因为沉默既能让剧粉和唯粉继续互撕把热度翻倍，又不用让工作室白纸黑字撒谎留把柄。⟡',
          },
          {
            id: 'c302',
            parent: 'c301',
            author: 'u/global_melon_desk',
            time: '5h',
            votes: '64',
            voteDir: 0,
            body: 'Makes total sense. Either way, their drama reservation count jumped by 180k since noon.⟡说得太有道理了。不管怎样，从中午到现在他俩新剧的预约人数已经暴涨了十八万。⟡',
          },
        ],
      },
    ],
  };
}

/**
 * Creates the Reddit (`匿名论坛`) sub-application controller.
 * Matches frozen contract:
 * `createRedditSubApp({ getDoc, getWin, notifyIsland }) -> { render(vm, callbacks), resetState() }`
 */
export function createRedditSubApp({ getDoc, getWin, notifyIsland } = {}) {
  const local = {
    tabOverride: null,
    homeSearch: '',
    homeSearchDirty: false,
    commentSearchByPost: new Map(),
    createOpen: false,
    createDraft: {
      community: 'r/CasualConversation',
      title: '',
      body: '',
    },
    editingHandle: false,
    handleDraft: '',
    replyDrafts: new Map(),
    replyTargets: new Map(),
    collapsedIds: new Set(),
    translatedKeys: new Set(),
    defaultLang: 'en',
    scrollPositions: new Map(),
  };

  let rootEl = null;
  let lastVm = null;
  let lastCallbacks = {};
  let lastScrollKey = '';
  let lastScrollEl = null;

  function resolveDoc() {
    if (typeof getDoc === 'function') {
      const d = getDoc();
      if (d) return d;
    }
    return typeof document !== 'undefined' ? document : null;
  }

  function resolveWin() {
    if (typeof getWin === 'function') {
      const w = getWin();
      if (w) return w;
    }
    return typeof window !== 'undefined' ? window : null;
  }

  function toast(text, kind = 'info') {
    if (typeof notifyIsland === 'function') {
      try {
        notifyIsland(text, kind);
      } catch {
        // Ignore host notification errors.
      }
    }
  }

  function emit(name, payload) {
    const fn = lastCallbacks && typeof lastCallbacks[name] === 'function' ? lastCallbacks[name] : null;
    if (!fn) return;
    try {
      const res = fn(payload);
      if (res && typeof res.catch === 'function') {
        res.catch((err) => {
          toast(err instanceof Error ? err.message : '操作未能完成', 'error');
        });
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : '操作未能完成', 'error');
    }
  }

  function resetState() {
    local.tabOverride = null;
    local.homeSearch = '';
    local.homeSearchDirty = false;
    local.commentSearchByPost.clear();
    local.createOpen = false;
    local.createDraft = { community: 'r/CasualConversation', title: '', body: '' };
    local.editingHandle = false;
    local.handleDraft = '';
    local.replyDrafts.clear();
    local.replyTargets.clear();
    local.collapsedIds.clear();
    local.translatedKeys.clear();
    local.defaultLang = 'en';
    local.scrollPositions.clear();
    lastScrollKey = '';
    lastScrollEl = null;
  }

  function purgePostLocalUiState(postId) {
    const cleanId = str(postId).trim();
    if (!cleanId) return;

    local.replyTargets.delete(cleanId);
    local.replyDrafts.delete(cleanId);
    local.commentSearchByPost.delete(cleanId);

    const postScrollKey = `post:${cleanId}`;
    const detailScrollKey = `detail:${cleanId}`;
    for (const key of Array.from(local.scrollPositions.keys())) {
      if (
        key === cleanId
        || key === postScrollKey
        || key === detailScrollKey
        || key.startsWith(`${postScrollKey}:`)
        || key.startsWith(`${detailScrollKey}:`)
      ) {
        local.scrollPositions.delete(key);
      }
    }
    if (
      lastScrollKey === cleanId
      || lastScrollKey === postScrollKey
      || lastScrollKey === detailScrollKey
      || lastScrollKey.startsWith(`${postScrollKey}:`)
      || lastScrollKey.startsWith(`${detailScrollKey}:`)
    ) {
      lastScrollKey = '';
      lastScrollEl = null;
    }

    const collapsePrefix = `${cleanId}:`;
    for (const key of Array.from(local.collapsedIds)) {
      if (key.startsWith(collapsePrefix)) {
        local.collapsedIds.delete(key);
      }
    }

    const titleKey = `post-title:${cleanId}`;
    const bodyKey = `post-body:${cleanId}`;
    const commentPrefix = `comment:${cleanId}:`;
    for (const key of Array.from(local.translatedKeys)) {
      if (key === titleKey || key === bodyKey || key.startsWith(commentPrefix)) {
        local.translatedKeys.delete(key);
      }
    }
  }

  function purgeCommentSubtreeLocalUiState(postId, commentNode) {
    const cleanPostId = str(postId).trim();
    if (!cleanPostId || !isObj(commentNode)) return;

    const removedSet = new Set();
    const collectSubtree = (node) => {
      if (!isObj(node)) return;
      const cid = str(node.id).trim();
      if (!cid || removedSet.has(cid)) return;
      removedSet.add(cid);
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          collectSubtree(child);
        }
      }
    };
    collectSubtree(commentNode);

    const rawForum = isObj(lastVm?.chatState?.apps?.forum)
      ? lastVm.chatState.apps.forum
      : isObj(lastVm?.forum)
        ? lastVm.forum
        : null;
    const rawPost = Array.isArray(rawForum?.posts)
      ? rawForum.posts.find((p) => isObj(p) && str(p.id).trim() === cleanPostId)
      : null;
    if (Array.isArray(rawPost?.comments) && removedSet.size > 0) {
      let added = true;
      while (added) {
        added = false;
        for (const c of rawPost.comments) {
          if (!isObj(c)) continue;
          const cid = str(c.id).trim();
          const pid = c.parent === null || c.parent === undefined ? '' : str(c.parent).trim();
          if (cid && pid && removedSet.has(pid) && !removedSet.has(cid)) {
            removedSet.add(cid);
            added = true;
          }
        }
      }
    }

    if (removedSet.size === 0) return;

    const currentTarget = local.replyTargets.get(cleanPostId);
    if (currentTarget && removedSet.has(str(currentTarget.id).trim())) {
      local.replyTargets.delete(cleanPostId);
    }

    for (const cid of removedSet) {
      local.collapsedIds.delete(`${cleanPostId}:${cid}`);
      local.translatedKeys.delete(`comment:${cleanPostId}:${cid}`);
    }
  }

  function pruneDeletedPostsLocalUiState(vm, forum) {
    const rawForum = isObj(vm?.chatState?.apps?.forum)
      ? vm.chatState.apps.forum
      : isObj(vm?.forum)
        ? vm.forum
        : null;
    if (!rawForum || !Array.isArray(rawForum.posts)) return;

    const livePostIds = new Set();
    const loadedCommentsByPost = new Map();
    for (const post of forum.posts) {
      livePostIds.add(post.id);
      if (post.commentsLoaded) {
        loadedCommentsByPost.set(post.id, new Set(post.comments.map((c) => c.id)));
      }
    }

    const resolveLivePostAndRest = (compoundKey) => {
      const sep = compoundKey.indexOf(':');
      if (sep <= 0) return null;
      const candidatePid = compoundKey.slice(0, sep);
      if (livePostIds.has(candidatePid)) {
        return { postId: candidatePid, rest: compoundKey.slice(sep + 1) };
      }
      for (const pid of livePostIds) {
        if (compoundKey.startsWith(`${pid}:`)) {
          return { postId: pid, rest: compoundKey.slice(pid.length + 1) };
        }
      }
      return null;
    };

    for (const [pid, target] of Array.from(local.replyTargets.entries())) {
      if (!livePostIds.has(pid)) {
        local.replyTargets.delete(pid);
        continue;
      }
      const loadedComments = loadedCommentsByPost.get(pid);
      if (loadedComments && (!target || !loadedComments.has(str(target.id).trim()))) {
        local.replyTargets.delete(pid);
      }
    }

    for (const pid of Array.from(local.replyDrafts.keys())) {
      if (!livePostIds.has(pid)) {
        local.replyDrafts.delete(pid);
      }
    }

    for (const pid of Array.from(local.commentSearchByPost.keys())) {
      if (!livePostIds.has(pid)) {
        local.commentSearchByPost.delete(pid);
      }
    }

    for (const key of Array.from(local.scrollPositions.keys())) {
      if (key === 'home') continue;
      let keep = false;
      if (key.startsWith('post:')) {
        keep = livePostIds.has(key.slice('post:'.length));
      } else if (key.startsWith('detail:')) {
        keep = livePostIds.has(key.slice('detail:'.length));
      } else {
        keep = livePostIds.has(key);
      }
      if (!keep) {
        local.scrollPositions.delete(key);
        if (lastScrollKey === key) {
          lastScrollKey = '';
          lastScrollEl = null;
        }
      }
    }

    for (const key of Array.from(local.collapsedIds)) {
      const matched = resolveLivePostAndRest(key);
      if (!matched) {
        local.collapsedIds.delete(key);
        continue;
      }
      const loadedComments = loadedCommentsByPost.get(matched.postId);
      if (loadedComments && !loadedComments.has(matched.rest)) {
        local.collapsedIds.delete(key);
      }
    }

    for (const key of Array.from(local.translatedKeys)) {
      if (key.startsWith('post-title:')) {
        if (!livePostIds.has(key.slice('post-title:'.length))) {
          local.translatedKeys.delete(key);
        }
      } else if (key.startsWith('post-body:')) {
        if (!livePostIds.has(key.slice('post-body:'.length))) {
          local.translatedKeys.delete(key);
        }
      } else if (key.startsWith('comment:')) {
        const matched = resolveLivePostAndRest(key.slice('comment:'.length));
        if (!matched) {
          local.translatedKeys.delete(key);
          continue;
        }
        const loadedComments = loadedCommentsByPost.get(matched.postId);
        if (loadedComments && !loadedComments.has(matched.rest)) {
          local.translatedKeys.delete(key);
        }
      }
    }
  }

  function saveCurrentScroll() {
    if (lastScrollEl && lastScrollKey) {
      local.scrollPositions.set(lastScrollKey, lastScrollEl.scrollTop || 0);
    }
  }

  function restoreScroll(scrollEl, key) {
    lastScrollEl = scrollEl;
    lastScrollKey = key;
    scrollEl.setAttribute('data-cp-scroll-key', `reddit:${key}`);
    const saved = local.scrollPositions.get(key) || 0;
    let restoring = saved > 0;
    scrollEl.scrollTop = saved;
    const win = resolveWin();
    if (win && typeof win.requestAnimationFrame === 'function') {
      win.requestAnimationFrame(() => {
        if (lastScrollEl === scrollEl) {
          scrollEl.scrollTop = local.scrollPositions.get(key) || 0;
        }
        restoring = false;
      });
    } else {
      restoring = false;
    }
    scrollEl.addEventListener('scroll', () => {
      if (lastScrollEl !== scrollEl || lastScrollKey !== key) return;
      if (restoring && (scrollEl.scrollTop || 0) === 0 && (local.scrollPositions.get(key) || 0) > 0) {
        return;
      }
      local.scrollPositions.set(key, scrollEl.scrollTop || 0);
    }, { passive: true });
  }

  function captureFocus(doc) {
    if (!rootEl || !doc || !doc.activeElement) return null;
    const active = doc.activeElement;
    if (typeof rootEl.contains === 'function' && !rootEl.contains(active)) return null;
    const focusKey = active.getAttribute && active.getAttribute('data-rd-focus');
    if (!focusKey) return null;
    return {
      key: focusKey,
      start: typeof active.selectionStart === 'number' ? active.selectionStart : null,
      end: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
    };
  }

  function restoreFocus(doc, focusInfo) {
    if (!focusInfo || !rootEl || typeof rootEl.querySelector !== 'function') return;
    const target = rootEl.querySelector(`[data-rd-focus="${focusInfo.key}"]`);
    if (!target || typeof target.focus !== 'function') return;
    try {
      target.focus({ preventScroll: true });
      if (focusInfo.start !== null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(focusInfo.start, focusInfo.end ?? focusInfo.start);
      }
    } catch {
      // Ignore focus errors in minimal DOM environments.
    }
  }

  function buildCommunityIcon(doc, community, large = false) {
    const badge = makeEl(doc, 'span', `st-cp-rd-community-icon${large ? ' st-cp-rd-community-icon--lg' : ''}`);
    badge.setAttribute('aria-hidden', 'true');
    if (/^r\/AskReddit$/i.test(community)) {
      badge.classList.add('is-snoo');
      badge.appendChild(createSnooSvg(doc, large ? 28 : 22));
    } else {
      badge.style.background = COMMUNITY_COLORS[hashOf(community) % COMMUNITY_COLORS.length];
      const letter = community.replace(/^r\//i, '').slice(0, 1).toUpperCase() || 'R';
      badge.textContent = letter;
    }
    return badge;
  }

  function buildAvatar(doc, author) {
    const name = shortAuthor(author);
    const badge = makeEl(doc, 'span', 'st-cp-rd-avatar', name.slice(0, 1).toUpperCase() || 'U');
    badge.setAttribute('aria-hidden', 'true');
    badge.style.background = AVATAR_COLORS[hashOf(author) % AVATAR_COLORS.length];
    return badge;
  }

  function appendRichBody(doc, container, text, clampText, post = null, fallbackMediaSegs = null) {
    const segments = parseRedditMediaSegments(text);
    const hasOwnMedia = segments.some((s) => s.type !== 'text');
    const finalSegments = (!hasOwnMedia && Array.isArray(fallbackMediaSegs) && fallbackMediaSegs.length > 0)
      ? [...segments, ...fallbackMediaSegs]
      : segments;
    const photoSegs = finalSegments.filter((s) => s.type === 'photo');
    let photoCounter = 0;
    for (const seg of finalSegments) {
      if (seg.type === 'text') {
        container.appendChild(
          makeEl(doc, 'p', `st-cp-rd-body${clampText ? ' st-cp-rd-body--clamp' : ''}`, seg.content)
        );
      } else {
        const isPhoto = seg.type === 'photo';
        const currentPhotoIdx = isPhoto ? photoCounter : -1;
        if (isPhoto) photoCounter += 1;
        const genUrl = isPhoto && post && post.generatedMedia
          ? sanitizeGeneratedImageUrl(
              toDisplayImageUrl(post.generatedMedia[String(currentPhotoIdx)] || post.generatedMedia[currentPhotoIdx] || '')
              || post.generatedMedia[String(currentPhotoIdx)]
              || post.generatedMedia[currentPhotoIdx]
              || ''
            )
          : '';
        const clickable = Boolean(post && isPhoto && lastCallbacks && typeof lastCallbacks.onOpenMediaLightbox === 'function');
        const media = makeEl(
          doc,
          clickable ? 'button' : 'div',
          `st-cp-rd-media${genUrl ? ' has-img' : ''}${clickable ? ' is-clickable' : ''}`
        );
        if (clickable) {
          media.type = 'button';
          media.dataset.rdStatic = 'true';
          media.setAttribute('aria-label', `显影或查看配图：${seg.content}`);
          media.addEventListener('click', (e) => {
            e.stopPropagation();
            const items = photoSegs.map((ps, i) => {
              const rawU = post?.generatedMedia?.[String(i)] || post?.generatedMedia?.[i] || '';
              return {
                mediaIndex: i,
                caption: ps.content,
                url: sanitizeGeneratedImageUrl(toDisplayImageUrl(rawU) || rawU),
              };
            });
            const activePlayerSlug = str(lastVm?.chatState?.apps?.forum?.playerHandle || lastVm?.forum?.playerHandle || '')
              .trim()
              .replace(/^u\//i, '')
              .toLowerCase();
            const postAuthorSlug = shortAuthor(post.author).toLowerCase();
            const isPlayerRedditPost = Boolean(
              post.isPlayerPost
              || str(post.id).startsWith('fp_')
              || (activePlayerSlug && postAuthorSlug === activePlayerSlug)
            );
            lastCallbacks.onOpenMediaLightbox({
              appId: 'forum',
              postId: post.id,
              authorName: shortAuthor(post.author),
              authorHandle: post.author || '',
              time: post.time || '',
              isPlayerPost: isPlayerRedditPost,
              isAltAccount: false,
              mediaIndex: currentPhotoIdx,
              totalMediaCount: Math.max(1, items.length),
              items,
            });
          });
        }
        if (genUrl) {
          const img = doc.createElement('img');
          img.className = 'st-cp-rd-media-img';
          img.src = genUrl;
          img.alt = seg.content || 'Reddit Photo';
          img.loading = 'lazy';
          media.appendChild(img);
          media.appendChild(makeEl(doc, 'div', 'st-cp-rd-media-desc', seg.content));
        } else {
          const kindRow = makeEl(doc, 'div', 'st-cp-rd-media-kind');
          kindRow.appendChild(createSvgIcon(doc, seg.type === 'video' ? 'video' : 'photo', 20, 1.8));
          kindRow.appendChild(makeEl(doc, 'span', '', seg.type === 'video' ? 'Video' : (clickable ? 'Photo · 点击显影' : 'Photo')));
          media.appendChild(kindRow);
          media.appendChild(makeEl(doc, 'div', 'st-cp-rd-media-desc', seg.content));
        }
        container.appendChild(media);
      }
    }
  }

  function buildTranslatableText(doc, text, className, tag, translationKey) {
    const parts = splitRedditTranslation(text);
    const container = makeEl(doc, tag || 'div', `${className} st-cp-rd-translatable`);
    const preferZh = local.defaultLang === 'zh';
    const showTr = parts.hasTranslation && (preferZh ? !local.translatedKeys.has(translationKey) : local.translatedKeys.has(translationKey));

    const origSpan = makeEl(doc, 'span', 'st-cp-rd-text-original', parts.original);
    origSpan.hidden = showTr;
    container.appendChild(origSpan);

    if (parts.hasTranslation) {
      const trSpan = makeEl(doc, 'span', 'st-cp-rd-text-translation', parts.translation);
      trSpan.hidden = !showTr;
      container.appendChild(trSpan);

      const toggle = makeEl(
        doc,
        'button',
        'st-cp-rd-translation-toggle',
        showTr ? 'See original' : 'See translation'
      );
      toggle.type = 'button';
      toggle.dataset.rdStatic = 'true';
      toggle.setAttribute('aria-pressed', String(showTr));
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        if (local.translatedKeys.has(translationKey)) local.translatedKeys.delete(translationKey);
        else local.translatedKeys.add(translationKey);
        const nextShowTr = local.defaultLang === 'zh'
          ? !local.translatedKeys.has(translationKey)
          : local.translatedKeys.has(translationKey);
        origSpan.hidden = nextShowTr;
        trSpan.hidden = !nextShowTr;
        toggle.textContent = nextShowTr ? 'See original' : 'See translation';
        toggle.setAttribute('aria-pressed', String(nextShowTr));
      });
      container.appendChild(toggle);
    }

    return container;
  }

  function buildCommentSnippet(postId, commentRow, maxChars = 44) {
    if (!commentRow) return '';
    const parts = splitRedditTranslation(str(commentRow.body));
    const translationKey = `comment:${postId}:${commentRow.id}`;
    const preferZh = local.defaultLang === 'zh';
    const useTr = parts.hasTranslation && (
      preferZh
        ? !local.translatedKeys.has(translationKey)
        : local.translatedKeys.has(translationKey)
    );
    const activeText = useTr ? parts.translation : parts.original;
    const segments = parseRedditMediaSegments(activeText);
    const textParts = [];
    let mediaFallback = '';
    for (const seg of segments) {
      if (seg.type === 'text') {
        const cleaned = str(seg.content).replace(/\s+/g, ' ').trim();
        if (cleaned) textParts.push(cleaned);
      } else if (!mediaFallback) {
        mediaFallback = seg.type === 'video' ? '[Video]' : '[Photo]';
      }
    }
    const joined = textParts.join(' ').replace(/\s+/g, ' ').trim() || mediaFallback;
    if (!joined) return '';
    const chars = Array.from(joined);
    if (chars.length <= maxChars) return joined;
    return `${chars.slice(0, maxChars).join('').trimEnd()}…`;
  }

  function buildTranslatableBody(doc, text, translationKey, clampText, post = null, onToggle = null) {
    const parts = splitRedditTranslation(text);
    const wrapper = makeEl(doc, 'div', 'st-cp-rd-translatable');
    const preferZh = local.defaultLang === 'zh';
    const showTr = parts.hasTranslation && (preferZh ? !local.translatedKeys.has(translationKey) : local.translatedKeys.has(translationKey));

    const origMediaFallback = parseRedditMediaSegments(parts.original).filter((s) => s.type !== 'text');
    const origBox = makeEl(doc, 'div', 'st-cp-rd-rich-original');
    appendRichBody(doc, origBox, parts.original, clampText, post);
    origBox.hidden = showTr;
    wrapper.appendChild(origBox);

    if (parts.hasTranslation) {
      const trBox = makeEl(doc, 'div', 'st-cp-rd-rich-translation st-cp-rd-text-translation');
      appendRichBody(doc, trBox, parts.translation, clampText, post, origMediaFallback);
      trBox.hidden = !showTr;
      wrapper.appendChild(trBox);

      const toggle = makeEl(
        doc,
        'button',
        'st-cp-rd-translation-toggle',
        showTr ? 'See original' : 'See translation'
      );
      toggle.type = 'button';
      toggle.dataset.rdStatic = 'true';
      toggle.setAttribute('aria-pressed', String(showTr));
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        if (local.translatedKeys.has(translationKey)) local.translatedKeys.delete(translationKey);
        else local.translatedKeys.add(translationKey);
        const nextShowTr = local.defaultLang === 'zh'
          ? !local.translatedKeys.has(translationKey)
          : local.translatedKeys.has(translationKey);
        origBox.hidden = nextShowTr;
        trBox.hidden = !nextShowTr;
        toggle.textContent = nextShowTr ? 'See original' : 'See translation';
        toggle.setAttribute('aria-pressed', String(nextShowTr));
        if (typeof onToggle === 'function') onToggle(nextShowTr);
      });
      wrapper.appendChild(toggle);
    }

    return wrapper;
  }

  function isJoinedCommunity(forum, community) {
    const needle = str(community).trim().toLowerCase();
    return forum.joinedCommunities.some((c) => c.toLowerCase() === needle);
  }

  function buildVotePill(doc, post) {
    const voteClass = post.voteDir === 1 ? ' is-up' : post.voteDir === -1 ? ' is-down' : '';
    const pill = makeEl(doc, 'div', `st-cp-rd-pill st-cp-rd-vote${voteClass}`);
    pill.dataset.rdStatic = 'true';

    const upBtn = makeEl(doc, 'button', `st-cp-rd-vote-btn${post.voteDir === 1 ? ' is-up' : ''}`);
    upBtn.type = 'button';
    upBtn.dataset.rdStatic = 'true';
    upBtn.setAttribute('aria-label', 'Upvote');
    upBtn.setAttribute('aria-pressed', String(post.voteDir === 1));
    upBtn.appendChild(createSvgIcon(doc, 'up', 18, 2));
    upBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextDir = post.voteDir === 1 ? 0 : 1;
      emit('onVoteForum', { postId: post.id, dir: nextDir });
    });

    const score = makeEl(doc, 'span', 'st-cp-rd-score', post.votes);

    const downBtn = makeEl(doc, 'button', `st-cp-rd-vote-btn${post.voteDir === -1 ? ' is-down' : ''}`);
    downBtn.type = 'button';
    downBtn.dataset.rdStatic = 'true';
    downBtn.setAttribute('aria-label', 'Downvote');
    downBtn.setAttribute('aria-pressed', String(post.voteDir === -1));
    downBtn.appendChild(createSvgIcon(doc, 'down', 18, 2));
    downBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextDir = post.voteDir === -1 ? 0 : -1;
      emit('onVoteForum', { postId: post.id, dir: nextDir });
    });

    pill.appendChild(upBtn);
    pill.appendChild(score);
    pill.appendChild(downBtn);
    return pill;
  }

  function formatRedditPostFullShareText(post) {
    const titleOrig = splitRedditTranslation(post.title).original.trim();
    const bodyOrig = splitRedditTranslation(post.body).original.trim();
    const lines = [];
    if (titleOrig) lines.push(titleOrig);
    if (bodyOrig && bodyOrig !== titleOrig) lines.push(bodyOrig);
    const tree = buildRedditCommentTree(Array.isArray(post.comments) ? post.comments : [], { strict: false });
    const commentLines = [];
    const walk = (nodes, depth) => {
      for (const node of Array.isArray(nodes) ? nodes : []) {
        if (!node) continue;
        const cBody = splitRedditTranslation(node.body).original.trim();
        if (cBody) {
          const indent = depth > 0 ? `${'  '.repeat(Math.min(depth, 4))}↳ ` : '• ';
          commentLines.push(`${indent}u/${shortAuthor(node.author)}${node.votes ? ` (${node.votes}↑)` : ''}：${cBody}`);
        }
        if (Array.isArray(node.children) && node.children.length > 0) {
          walk(node.children, depth + 1);
        }
      }
    };
    walk(tree, 0);
    if (commentLines.length > 0) {
      lines.push('');
      lines.push(`【评论区 (${commentLines.length})】`);
      lines.push(...commentLines);
    }
    return lines.join('\n').trim() || titleOrig || '分享了一条 Reddit 帖子';
  }

  function buildShareButton(doc, post) {
    const shareBtn = makeEl(doc, 'button', 'st-cp-rd-pill st-cp-rd-pill--btn st-cp-rd-round-pill');
    shareBtn.type = 'button';
    shareBtn.dataset.rdStatic = 'true';
    shareBtn.setAttribute('aria-label', 'Share full post');
    shareBtn.title = '转发完整帖子（含楼中楼评论）';
    shareBtn.appendChild(createSvgIcon(doc, 'share', 17, 1.9));
    shareBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const fullText = formatRedditPostFullShareText(post);
      if (lastCallbacks && typeof lastCallbacks.onOpenShareToIMessage === 'function') {
        const cleanAuthor = String(post.author || '').replace(/^u\//i, '');
        emit('onOpenShareToIMessage', {
          appId: 'forum',
          appLabel: 'Reddit',
          itemId: post.id,
          author: `${post.community} · u/${cleanAuthor}`,
          title: '',
          snippet: fullText,
        });
        return;
      }
      const summary = `[${post.community}]\n${fullText}`;
      const win = resolveWin();
      if (win?.navigator?.clipboard?.writeText) {
        win.navigator.clipboard.writeText(summary).catch(() => {});
      }
      toast(`已复制完整帖子：${post.community}`, 'info');
    });
    return shareBtn;
  }

  function buildDeletePostButton(doc, post) {
    const delBtn = makeEl(doc, 'button', 'st-cp-rd-pill st-cp-rd-pill--btn st-cp-rd-round-pill st-cp-rd-del-pill');
    delBtn.type = 'button';
    delBtn.dataset.rdStatic = 'true';
    delBtn.setAttribute('aria-label', 'Delete post');
    delBtn.title = '删除这条帖子';
    delBtn.appendChild(createSvgIcon(doc, 'trash', 15.5, 1.9));
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      purgePostLocalUiState(post.id);
      emit('onDeleteForumPost', { postId: post.id });
    });
    return delBtn;
  }

  function buildJoinButton(doc, forum, community) {
    const joined = isJoinedCommunity(forum, community);
    const btn = makeEl(doc, 'button', `st-cp-rd-join${joined ? ' is-joined' : ''}`, joined ? 'Joined' : 'Join');
    btn.type = 'button';
    btn.dataset.rdStatic = 'true';
    btn.setAttribute('aria-pressed', String(joined));
    btn.setAttribute('aria-label', joined ? `Leave ${community}` : `Join ${community}`);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onToggleJoinForumCommunity', { community });
    });
    return btn;
  }

  function buildPostCard(doc, forum, post) {
    const card = makeEl(doc, 'article', 'st-cp-rd-post');
    card.dataset.postId = post.id;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Open ${post.community} post: ${splitRedditTranslation(post.title).original}`);

    const head = makeEl(doc, 'div', 'st-cp-rd-post-head');
    head.appendChild(buildCommunityIcon(doc, post.community, false));

    const meta = makeEl(doc, 'div', 'st-cp-rd-meta');
    meta.appendChild(makeEl(doc, 'span', 'st-cp-rd-community', post.community));
    meta.appendChild(makeEl(doc, 'span', '', '·'));
    meta.appendChild(makeEl(doc, 'span', 'st-cp-rd-time', timeLabel(post.time)));

    head.appendChild(meta);
    head.appendChild(buildJoinButton(doc, forum, post.community));
    card.appendChild(head);

    card.appendChild(buildTranslatableText(doc, post.title, 'st-cp-rd-title', 'h2', `post-title:${post.id}`));

    if (post.body) {
      card.appendChild(buildTranslatableBody(doc, post.body, `post-body:${post.id}`, true, post));
    }

    const actions = makeEl(doc, 'div', 'st-cp-rd-actions');
    actions.appendChild(buildVotePill(doc, post));

    const commentsPill = makeEl(doc, 'button', 'st-cp-rd-pill st-cp-rd-pill--btn st-cp-rd-comments-pill');
    commentsPill.type = 'button';
    commentsPill.setAttribute('aria-label', `Open comments (${post.commentCount})`);
    commentsPill.appendChild(createSvgIcon(doc, 'comment', 17, 1.9));
    commentsPill.appendChild(makeEl(doc, 'span', 'st-cp-rd-score', post.commentCount));
    commentsPill.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onSelectForumPost', { postId: post.id, deliveryMode: 'open_cached_or_silent' });
    });
    actions.appendChild(commentsPill);
    actions.appendChild(buildShareButton(doc, post));
    actions.appendChild(buildDeletePostButton(doc, post));
    card.appendChild(actions);

    const openCard = () => {
      emit('onSelectForumPost', { postId: post.id, deliveryMode: 'open_cached_or_silent' });
    };
    card.addEventListener('click', (e) => {
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-rd-static]')) {
        return;
      }
      openCard();
    });
    card.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target && typeof e.target.closest === 'function' && e.target.closest('[data-rd-static]'))) {
        e.preventDefault();
        openCard();
      }
    });

    return card;
  }

  function filterHomePosts(forum, activeTab, query) {
    const q = str(query).trim().toLowerCase();
    return forum.posts.filter((post) => {
      if (activeTab === 'following' && !isJoinedCommunity(forum, post.community)) {
        return false;
      }
      if (!q) return true;
      const haystack = `${post.community}\n${post.author}\n${post.title}\n${post.body}`.toLowerCase();
      return haystack.includes(q);
    });
  }

  function buildCreatePostSheet(doc, isGenerating) {
    const sheet = makeEl(doc, 'form', 'st-cp-rd-create-sheet');
    sheet.setAttribute('aria-label', 'Create Reddit post');

    const head = makeEl(doc, 'div', 'st-cp-rd-create-head');
    head.appendChild(makeEl(doc, 'span', 'st-cp-rd-create-title', '发布新帖 · Create Post'));
    sheet.appendChild(head);

    const quickRow = makeEl(doc, 'div', 'st-cp-rd-quick-comms');
    for (const comm of QUICK_COMMUNITIES) {
      const active = local.createDraft.community.toLowerCase() === comm.toLowerCase();
      const chip = makeEl(doc, 'button', `st-cp-rd-comm-chip${active ? ' is-active' : ''}`, comm);
      chip.type = 'button';
      chip.addEventListener('click', () => {
        local.createDraft.community = comm;
        rerenderSelf();
      });
      quickRow.appendChild(chip);
    }
    sheet.appendChild(quickRow);

    const commInput = makeEl(doc, 'input', 'st-cp-rd-field-input');
    commInput.type = 'text';
    commInput.placeholder = 'r/Community';
    commInput.value = local.createDraft.community;
    commInput.setAttribute('aria-label', 'Community name');
    commInput.setAttribute('data-rd-focus', 'create-community');
    commInput.addEventListener('input', () => {
      local.createDraft.community = commInput.value;
    });
    sheet.appendChild(commInput);

    const titleInput = makeEl(doc, 'input', 'st-cp-rd-field-input');
    titleInput.type = 'text';
    titleInput.placeholder = 'Title（必填，支持双语或中文）';
    titleInput.value = local.createDraft.title;
    titleInput.setAttribute('aria-label', 'Post title');
    titleInput.setAttribute('data-rd-focus', 'create-title');
    sheet.appendChild(titleInput);

    const bodyInput = makeEl(doc, 'textarea', 'st-cp-rd-field-textarea');
    bodyInput.placeholder = 'Body text（可选，支持 [Photo: 描述] 或 [Video: 描述]）';
    bodyInput.value = local.createDraft.body;
    bodyInput.setAttribute('aria-label', 'Post body');
    bodyInput.setAttribute('data-rd-focus', 'create-body');
    bodyInput.addEventListener('input', () => {
      local.createDraft.body = bodyInput.value;
    });
    sheet.appendChild(bodyInput);

    const foot = makeEl(doc, 'div', 'st-cp-rd-create-foot');
    foot.appendChild(makeEl(doc, 'span', 'st-cp-rd-spacer'));

    const cancelBtn = makeEl(doc, 'button', 'st-cp-rd-btn-ghost', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.createOpen = false;
      rerenderSelf();
    });

    const submitBtn = makeEl(doc, 'button', 'st-cp-rd-btn-primary', isGenerating ? '发布中…' : '发帖');
    submitBtn.type = 'submit';
    submitBtn.disabled = isGenerating || !local.createDraft.title.trim();

    titleInput.addEventListener('input', () => {
      local.createDraft.title = titleInput.value;
      submitBtn.disabled = isGenerating || !local.createDraft.title.trim();
    });

    foot.appendChild(cancelBtn);
    foot.appendChild(submitBtn);
    sheet.appendChild(foot);

    sheet.addEventListener('submit', (e) => {
      e.preventDefault();
      if (isGenerating) return;
      const title = local.createDraft.title.trim();
      if (!title) {
        toast('请先填写帖子标题', 'info');
        return;
      }
      const community = normalizeCommunity(local.createDraft.community);
      const body = local.createDraft.body.trim();
      local.createOpen = false;
      local.createDraft.title = '';
      local.createDraft.body = '';
      local.createDraft.community = community;
      rerenderSelf();
      emit('onCreateForumPost', { community, title, body, deliveryMode: 'silent_refresh' });
    });

    return sheet;
  }

  function buildHandleControl(doc, vm, forum) {
    const defaultSlug = str(vm?.userName).trim().replace(/^[@u]\/|^@+/i, '').replace(/\s+/g, '_') || 'player';
    const currentSlug = forum.playerHandle || defaultSlug;

    if (!local.editingHandle) {
      const btn = makeEl(doc, 'button', 'st-cp-rd-handle-pill');
      btn.type = 'button';
      btn.setAttribute('aria-label', `当前 Reddit 网名 u/${currentSlug}，点击修改`);
      btn.title = '点击自定义 Reddit 网名';
      btn.appendChild(makeEl(doc, 'span', 'st-cp-rd-handle-pill__prefix', 'u/'));
      btn.appendChild(makeEl(doc, 'span', 'st-cp-rd-handle-pill__name', currentSlug));
      btn.appendChild(makeEl(doc, 'span', 'st-cp-rd-handle-pill__edit', '✎'));
      btn.addEventListener('click', () => {
        local.editingHandle = true;
        local.handleDraft = forum.playerHandle || currentSlug;
        rerenderSelf();
      });
      return btn;
    }

    const wrap = makeEl(doc, 'form', 'st-cp-rd-handle-form');
    wrap.appendChild(makeEl(doc, 'span', 'st-cp-rd-handle-form__prefix', 'u/'));
    const input = makeEl(doc, 'input', 'st-cp-rd-handle-input');
    input.type = 'text';
    input.maxLength = 32;
    input.placeholder = defaultSlug;
    input.value = local.handleDraft;
    input.setAttribute('aria-label', '自定义 Reddit 网名');
    input.setAttribute('data-rd-focus', 'handle-input');
    input.addEventListener('input', () => {
      local.handleDraft = input.value;
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        local.editingHandle = false;
        rerenderSelf();
      }
    });

    const saveBtn = makeEl(doc, 'button', 'st-cp-rd-handle-save', '保存');
    saveBtn.type = 'submit';
    const cancelBtn = makeEl(doc, 'button', 'st-cp-rd-handle-cancel', '×');
    cancelBtn.type = 'button';
    cancelBtn.setAttribute('aria-label', '取消修改网名');
    cancelBtn.addEventListener('click', () => {
      local.editingHandle = false;
      rerenderSelf();
    });

    wrap.addEventListener('submit', (e) => {
      e.preventDefault();
      const cleaned = local.handleDraft.trim().replace(/^[@u]\/|^@+/i, '').replace(/\s+/g, '_');
      if (typeof input.blur === 'function') {
        try { input.blur(); } catch { /* ignore */ }
      }
      local.editingHandle = false;
      const vmBefore = lastVm;
      emit('onSetForumPlayerHandle', { handle: cleaned });
      if (lastVm === vmBefore) rerenderSelf();
    });

    wrap.appendChild(input);
    wrap.appendChild(saveBtn);
    wrap.appendChild(cancelBtn);
    return wrap;
  }

  function renderHomeView(doc, vm, forum) {
    const isGenerating = vm?.isGenerating === true;
    const activeTab = local.tabOverride || forum.tab || 'for_you';
    if (!local.homeSearchDirty && forum.searchQuery) {
      local.homeSearch = forum.searchQuery;
    }

    const header = makeEl(doc, 'header', 'st-cp-rd-header');

    const brandbar = makeEl(doc, 'div', 'st-cp-rd-brandbar');
    const backHome = makeEl(doc, 'button', 'st-cp-rd-iconbtn');
    backHome.type = 'button';
    backHome.setAttribute('aria-label', '返回桌面');
    backHome.title = '返回桌面';
    backHome.appendChild(createSvgIcon(doc, 'back', 19, 2.1));
    backHome.addEventListener('click', () => emit('onSwitchScreen', 'home'));

    const brand = makeEl(doc, 'div', 'st-cp-rd-brand', 'reddit');

    const createBtn = makeEl(doc, 'button', `st-cp-rd-iconbtn${local.createOpen ? ' is-active' : ''}`);
    createBtn.type = 'button';
    createBtn.setAttribute('aria-label', '发布新帖');
    createBtn.setAttribute('aria-expanded', String(local.createOpen));
    createBtn.title = '发新帖';
    createBtn.appendChild(createSvgIcon(doc, 'plus', 17, 2));
    createBtn.addEventListener('click', () => {
      local.createOpen = !local.createOpen;
      rerenderSelf();
    });

    const refreshBtn = makeEl(doc, 'button', `st-cp-rd-iconbtn st-cp-rd-iconbtn--refresh${isGenerating ? ' is-spinning' : ''}`);
    refreshBtn.type = 'button';
    refreshBtn.disabled = isGenerating;
    refreshBtn.setAttribute('aria-label', '刷新论坛首页');
    refreshBtn.title = '刷新首页';
    refreshBtn.appendChild(createSvgIcon(doc, 'refresh', 18, 2));
    refreshBtn.addEventListener('click', () => {
      const q = local.homeSearch.trim();
      const matchedCommunity = /^r\/[A-Za-z0-9_]+$/i.test(q) ? q : '';
      const activeHomeTab = local.tabOverride || forum.tab || 'for_you';
      const payload = {};
      if (activeHomeTab === 'following') {
        payload.tab = 'following';
        payload.joinedCommunities = forum.joinedCommunities;
      }
      if (matchedCommunity) {
        payload.community = matchedCommunity;
      } else if (q) {
        payload.query = q;
      }
      emit('onRefreshForumHome', payload);
    });

    const closeBtn = makeEl(doc, 'button', 'st-cp-rd-iconbtn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '收起手机');
    closeBtn.title = '收起手机';
    closeBtn.appendChild(createSvgIcon(doc, 'close', 17, 2.1));
    closeBtn.addEventListener('click', () => emit('onToggleOpen', false));

    brandbar.appendChild(backHome);
    brandbar.appendChild(buildHandleControl(doc, vm, forum));
    if (!local.editingHandle) {
      brandbar.appendChild(brand);
    }
    brandbar.appendChild(makeEl(doc, 'span', 'st-cp-rd-spacer'));
    brandbar.appendChild(createBtn);
    brandbar.appendChild(refreshBtn);
    brandbar.appendChild(closeBtn);
    header.appendChild(brandbar);

    const searchWrap = makeEl(doc, 'div', 'st-cp-rd-search-wrap');
    const searchBox = makeEl(doc, 'div', 'st-cp-rd-search');
    const snooWrap = makeEl(doc, 'span', 'st-cp-rd-snoo');
    snooWrap.appendChild(createSnooSvg(doc, 26));

    const searchInput = makeEl(doc, 'input', 'st-cp-rd-search-input');
    searchInput.type = 'search';
    searchInput.placeholder = 'Search Reddit';
    searchInput.value = local.homeSearch;
    searchInput.setAttribute('aria-label', 'Search Reddit');
    searchInput.setAttribute('data-rd-focus', 'home-search');

    const clearSearchBtn = makeEl(doc, 'button', 'st-cp-rd-search-clear', '×');
    clearSearchBtn.type = 'button';
    clearSearchBtn.setAttribute('aria-label', 'Clear search');
    clearSearchBtn.hidden = !local.homeSearch;

    searchBox.appendChild(snooWrap);
    searchBox.appendChild(searchInput);
    searchBox.appendChild(clearSearchBtn);
    searchWrap.appendChild(searchBox);
    header.appendChild(searchWrap);

    const tabs = makeEl(doc, 'div', 'st-cp-rd-tabs');
    for (const [tabId, label] of [['for_you', 'For You'], ['following', 'Following']]) {
      const btn = makeEl(doc, 'button', `st-cp-rd-tab${activeTab === tabId ? ' is-active' : ''}`, label);
      btn.type = 'button';
      if (activeTab === tabId) btn.setAttribute('aria-current', 'page');
      btn.addEventListener('click', () => {
        local.tabOverride = tabId;
        rerenderSelf();
      });
      tabs.appendChild(btn);
    }
    header.appendChild(tabs);

    const scroll = makeEl(doc, 'main', 'st-cp-rd-scroll');
    const feedList = makeEl(doc, 'div', 'st-cp-rd-feed-list');

    const paintFeedList = () => {
      feedList.replaceChildren();

      if (isGenerating) {
        const loading = makeEl(doc, 'div', 'st-cp-rd-banner st-cp-rd-banner--loading');
        loading.setAttribute('role', 'status');
        loading.appendChild(makeEl(doc, 'span', 'st-cp-rd-spinner'));
        loading.appendChild(makeEl(doc, 'span', '', vm?.generatingLabel || '正在刷新 Reddit 匿名论坛…'));
        feedList.appendChild(loading);
      }

      if (forum.lastError) {
        const errBox = makeEl(doc, 'div', 'st-cp-rd-banner st-cp-rd-banner--error', forum.lastError);
        errBox.setAttribute('role', 'alert');
        feedList.appendChild(errBox);
      }

      const visiblePosts = filterHomePosts(forum, activeTab, local.homeSearch);
      if (visiblePosts.length === 0) {
        const empty = makeEl(doc, 'div', 'st-cp-rd-empty');
        let msg = '暂无帖子，点右上角刷新逛逛匿名论坛吧。';
        if (local.homeSearch.trim()) {
          msg = `没有找到包含「${local.homeSearch.trim()}」的帖子。`;
        } else if (activeTab === 'following') {
          msg = '已加入的版块暂无帖子，可以先切回 For You 或点击帖子右上角 Join。';
        }
        empty.appendChild(makeEl(doc, 'div', '', msg));
        const qTrim = local.homeSearch.trim();
        if (qTrim) {
          const matchedComm = /^r\/[A-Za-z0-9_]+$/i.test(qTrim) ? qTrim : '';
          const searchRefreshBtn = makeEl(
            doc,
            'button',
            'st-cp-rd-btn-primary',
            matchedComm ? `刷新 ${matchedComm} 版块` : `按「${qTrim.slice(0, 18)}」定向刷帖`
          );
          searchRefreshBtn.type = 'button';
          searchRefreshBtn.disabled = isGenerating;
          searchRefreshBtn.addEventListener('click', () => {
            emit('onRefreshForumHome', {
              tab: activeTab,
              community: matchedComm,
              query: matchedComm ? '' : qTrim,
              joinedCommunities: forum.joinedCommunities,
            });
          });
          empty.appendChild(searchRefreshBtn);
        } else if (activeTab === 'following') {
          if (forum.joinedCommunities.length > 0) {
            const followRefreshBtn = makeEl(doc, 'button', 'st-cp-rd-btn-primary', '刷一波已关注版块新帖');
            followRefreshBtn.type = 'button';
            followRefreshBtn.disabled = isGenerating;
            followRefreshBtn.addEventListener('click', () => {
              emit('onRefreshForumHome', {
                tab: 'following',
                joinedCommunities: forum.joinedCommunities,
              });
            });
            empty.appendChild(followRefreshBtn);
          }
          const switchBtn = makeEl(doc, 'button', 'st-cp-rd-btn-ghost', '去看看 For You');
          switchBtn.type = 'button';
          switchBtn.addEventListener('click', () => {
            local.tabOverride = 'for_you';
            rerenderSelf();
          });
          empty.appendChild(switchBtn);
        }
        feedList.appendChild(empty);
        return;
      }

      for (const post of visiblePosts) {
        feedList.appendChild(buildPostCard(doc, forum, post));
      }
    };

    let homeSearchComposing = false;
    searchInput.addEventListener('compositionstart', () => {
      homeSearchComposing = true;
    });
    searchInput.addEventListener('compositionend', () => {
      homeSearchComposing = false;
      local.homeSearchDirty = true;
      local.homeSearch = searchInput.value;
      clearSearchBtn.hidden = !local.homeSearch;
      paintFeedList();
    });
    searchInput.addEventListener('input', (e) => {
      local.homeSearchDirty = true;
      local.homeSearch = searchInput.value;
      clearSearchBtn.hidden = !local.homeSearch;
      if (homeSearchComposing || (e && e.isComposing)) return;
      paintFeedList();
    });

    clearSearchBtn.addEventListener('click', () => {
      local.homeSearchDirty = true;
      local.homeSearch = '';
      searchInput.value = '';
      clearSearchBtn.hidden = true;
      paintFeedList();
      if (typeof searchInput.focus === 'function') searchInput.focus();
    });

    paintFeedList();
    scroll.appendChild(feedList);

    const nodes = [header];
    if (local.createOpen) {
      nodes.push(buildCreatePostSheet(doc, isGenerating));
    }
    nodes.push(scroll);
    rootEl.replaceChildren(...nodes);
    restoreScroll(scroll, 'home');
  }

  function filterCommentTree(nodes, query) {
    const q = str(query).trim().toLowerCase();
    if (!q) return nodes;
    const filtered = [];
    for (const node of nodes) {
      const matchedChildren = filterCommentTree(node.children || [], q);
      const selfMatches = `${node.author}\n${node.body}`.toLowerCase().includes(q);
      if (selfMatches || matchedChildren.length > 0) {
        filtered.push({
          ...node,
          children: matchedChildren,
        });
      }
    }
    return filtered;
  }

  function buildCommentNode(
    doc,
    post,
    row,
    onPickReply,
    registerCommentRef = null,
    onTranslateToggle = null,
    onReplyTargetSync = null
  ) {
    const collapseKey = `${post.id}:${row.id}`;
    const isCollapsed = local.collapsedIds.has(collapseKey);
    const activeReply = local.replyTargets.get(post.id);
    const isReplyTarget = Boolean(activeReply && activeReply.id === row.id);

    const article = makeEl(
      doc,
      'article',
      `st-cp-rd-comment${isCollapsed ? ' is-collapsed' : ''}${isReplyTarget ? ' is-reply-target' : ''}`
    );
    article.dataset.commentId = row.id;

    const top = makeEl(doc, 'div', 'st-cp-rd-comment-top');
    top.appendChild(buildAvatar(doc, row.author));
    top.appendChild(makeEl(doc, 'span', 'st-cp-rd-comment-author', shortAuthor(row.author)));
    if (normalizeAuthorKey(row.author) === normalizeAuthorKey(post.author)) {
      top.appendChild(makeEl(doc, 'span', 'st-cp-rd-op', 'OP'));
    }
    top.appendChild(makeEl(doc, 'span', 'st-cp-rd-comment-time', `· ${timeLabel(row.time)}`));
    article.appendChild(top);

    const bodyWrap = makeEl(doc, 'div', 'st-cp-rd-comment-body');
    bodyWrap.appendChild(
      buildTranslatableBody(
        doc,
        row.body,
        `comment:${post.id}:${row.id}`,
        false,
        null,
        onTranslateToggle ? () => onTranslateToggle(row) : null
      )
    );
    article.appendChild(bodyWrap);

    const actions = makeEl(doc, 'div', 'st-cp-rd-comment-actions');

    const collapseBtn = makeEl(doc, 'button', 'st-cp-rd-collapse');
    collapseBtn.type = 'button';
    collapseBtn.setAttribute('aria-expanded', String(!isCollapsed));
    collapseBtn.setAttribute('aria-label', `${isCollapsed ? 'Expand' : 'Collapse'} comment by ${shortAuthor(row.author)}`);
    collapseBtn.title = isCollapsed ? '展开评论' : '折叠评论';
    collapseBtn.appendChild(createSvgIcon(doc, isCollapsed ? 'plusSmall' : 'minus', 14, 2.1));

    const upBtn = makeEl(doc, 'button', `st-cp-rd-comment-vote-btn${row.voteDir === 1 ? ' is-up' : ''}`);
    upBtn.type = 'button';
    upBtn.setAttribute('aria-label', 'Upvote comment');
    upBtn.setAttribute('aria-pressed', String(row.voteDir === 1));
    upBtn.appendChild(createSvgIcon(doc, 'up', 16, 2));
    upBtn.addEventListener('click', () => {
      saveCurrentScroll();
      const nextDir = row.voteDir === 1 ? 0 : 1;
      emit('onVoteForum', { postId: post.id, commentId: row.id, dir: nextDir });
    });

    const scoreEl = makeEl(
      doc,
      'span',
      `st-cp-rd-comment-score${row.voteDir === 1 ? ' is-up' : row.voteDir === -1 ? ' is-down' : ''}`,
      row.votes
    );

    const downBtn = makeEl(doc, 'button', `st-cp-rd-comment-vote-btn${row.voteDir === -1 ? ' is-down' : ''}`);
    downBtn.type = 'button';
    downBtn.setAttribute('aria-label', 'Downvote comment');
    downBtn.setAttribute('aria-pressed', String(row.voteDir === -1));
    downBtn.appendChild(createSvgIcon(doc, 'down', 16, 2));
    downBtn.addEventListener('click', () => {
      saveCurrentScroll();
      const nextDir = row.voteDir === -1 ? 0 : -1;
      emit('onVoteForum', { postId: post.id, commentId: row.id, dir: nextDir });
    });

    const replyBtn = makeEl(doc, 'button', `st-cp-rd-reply-btn${isReplyTarget ? ' is-active' : ''}`);
    replyBtn.type = 'button';
    replyBtn.setAttribute('aria-label', `Reply to ${shortAuthor(row.author)}`);
    replyBtn.setAttribute('aria-pressed', String(isReplyTarget));
    replyBtn.appendChild(createSvgIcon(doc, 'comment', 14, 1.9));
    replyBtn.appendChild(makeEl(doc, 'span', '', 'Reply'));
    replyBtn.addEventListener('click', () => onPickReply(row));

    if (typeof registerCommentRef === 'function') {
      registerCommentRef(row.id, { article, replyBtn, row });
    }

    const descendantCount = countDescendants(row);
    const collapsedText = descendantCount > 0
      ? `${descendantCount} ${descendantCount === 1 ? 'reply' : 'replies'}`
      : 'Collapsed';
    const collapsedLabel = makeEl(doc, 'span', 'st-cp-rd-collapsed-label', collapsedText);

    collapseBtn.addEventListener('click', () => {
      const nowCollapsed = article.classList.toggle('is-collapsed');
      if (nowCollapsed) local.collapsedIds.add(collapseKey);
      else local.collapsedIds.delete(collapseKey);
      collapseBtn.setAttribute('aria-expanded', String(!nowCollapsed));
      collapseBtn.setAttribute('aria-label', `${nowCollapsed ? 'Expand' : 'Collapse'} comment by ${shortAuthor(row.author)}`);
      collapseBtn.title = nowCollapsed ? '展开评论' : '折叠评论';
      collapseBtn.replaceChildren(createSvgIcon(doc, nowCollapsed ? 'plusSmall' : 'minus', 14, 2.1));
    });

    const delCommentBtn = makeEl(doc, 'button', 'st-cp-rd-del-comment-btn');
    delCommentBtn.type = 'button';
    delCommentBtn.setAttribute('aria-label', `Delete comment by ${shortAuthor(row.author)}`);
    delCommentBtn.title = '删除评论及子回复';
    delCommentBtn.appendChild(createSvgIcon(doc, 'trash', 13.5, 1.9));
    delCommentBtn.appendChild(makeEl(doc, 'span', '', 'Delete'));
    delCommentBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      saveCurrentScroll();
      purgeCommentSubtreeLocalUiState(post.id, row);
      if (typeof onReplyTargetSync === 'function') onReplyTargetSync();
      emit('onDeleteForumComment', { postId: post.id, commentId: row.id });
    });

    actions.appendChild(collapseBtn);
    actions.appendChild(upBtn);
    actions.appendChild(scoreEl);
    actions.appendChild(downBtn);
    actions.appendChild(replyBtn);
    actions.appendChild(delCommentBtn);
    actions.appendChild(collapsedLabel);
    article.appendChild(actions);

    if (Array.isArray(row.children) && row.children.length > 0) {
      const childrenWrap = makeEl(doc, 'div', 'st-cp-rd-children');
      for (const child of row.children) {
        childrenWrap.appendChild(
          buildCommentNode(
            doc,
            post,
            child,
            onPickReply,
            registerCommentRef,
            onTranslateToggle,
            onReplyTargetSync
          )
        );
      }
      article.appendChild(childrenWrap);
    }

    return article;
  }

  function renderPostDetailView(doc, vm, forum, post) {
    const isGenerating = vm?.isGenerating === true;
    const commentSearch = local.commentSearchByPost.get(post.id) || '';
    let replyTarget = local.replyTargets.get(post.id) || null;
    if (replyTarget) {
      const liveComment = post.comments.find((c) => c.id === replyTarget.id) || null;
      if (liveComment) {
        replyTarget = {
          id: liveComment.id,
          author: liveComment.author,
          snippet: buildCommentSnippet(post.id, liveComment),
        };
        local.replyTargets.set(post.id, replyTarget);
      } else if (post.commentsLoaded || post.comments.length > 0) {
        local.replyTargets.delete(post.id);
        replyTarget = null;
      }
    }
    const replyDraft = local.replyDrafts.get(post.id) || '';
    const commentUiRefs = new Map();

    const header = makeEl(doc, 'header', 'st-cp-rd-header');
    const bar = makeEl(doc, 'div', 'st-cp-rd-brandbar');

    const backBtn = makeEl(doc, 'button', 'st-cp-rd-iconbtn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回列表');
    backBtn.title = '返回列表';
    backBtn.appendChild(createSvgIcon(doc, 'back', 19, 2.1));
    backBtn.addEventListener('click', () => emit('onSelectForumPost', { postId: '' }));

    const badge = makeEl(doc, 'div', 'st-cp-rd-detail-badge');
    badge.appendChild(buildCommunityIcon(doc, post.community, false));
    badge.appendChild(makeEl(doc, 'span', 'st-cp-rd-detail-badge-text', post.community));

    const refreshBtn = makeEl(doc, 'button', `st-cp-rd-iconbtn st-cp-rd-iconbtn--refresh${isGenerating ? ' is-spinning' : ''}`);
    refreshBtn.type = 'button';
    refreshBtn.disabled = isGenerating;
    refreshBtn.setAttribute('aria-label', '刷新评论');
    refreshBtn.title = '刷新评论';
    refreshBtn.appendChild(createSvgIcon(doc, 'refresh', 18, 2));
    refreshBtn.addEventListener('click', () => {
      emit('onSelectForumPost', { postId: post.id, deliveryMode: 'silent_refresh' });
    });

    const closeBtn = makeEl(doc, 'button', 'st-cp-rd-iconbtn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '收起手机');
    closeBtn.title = '收起手机';
    closeBtn.appendChild(createSvgIcon(doc, 'close', 17, 2.1));
    closeBtn.addEventListener('click', () => emit('onToggleOpen', false));

    bar.appendChild(backBtn);
    bar.appendChild(buildHandleControl(doc, vm, forum));
    if (!local.editingHandle) {
      bar.appendChild(badge);
    } else {
      bar.appendChild(makeEl(doc, 'span', 'st-cp-rd-spacer'));
    }
    bar.appendChild(refreshBtn);
    bar.appendChild(closeBtn);
    header.appendChild(bar);

    const scroll = makeEl(doc, 'main', 'st-cp-rd-scroll');

    if (isGenerating) {
      const loading = makeEl(doc, 'div', 'st-cp-rd-banner st-cp-rd-banner--loading');
      loading.setAttribute('role', 'status');
      loading.appendChild(makeEl(doc, 'span', 'st-cp-rd-spinner'));
      loading.appendChild(makeEl(doc, 'span', '', vm?.generatingLabel || '正在加载帖子与楼中楼评论…'));
      scroll.appendChild(loading);
    }

    if (forum.lastError) {
      const errBox = makeEl(doc, 'div', 'st-cp-rd-banner st-cp-rd-banner--error', forum.lastError);
      errBox.setAttribute('role', 'alert');
      scroll.appendChild(errBox);
    }

    // Full Post View
    const article = makeEl(doc, 'article', 'st-cp-rd-post st-cp-rd-post--detail');
    const head = makeEl(doc, 'div', 'st-cp-rd-post-head');
    head.appendChild(buildCommunityIcon(doc, post.community, true));

    const identity = makeEl(doc, 'div', 'st-cp-rd-identity');
    const commLine = makeEl(doc, 'div', 'st-cp-rd-community-line');
    commLine.appendChild(makeEl(doc, 'span', 'st-cp-rd-community', post.community));
    commLine.appendChild(makeEl(doc, 'span', 'st-cp-rd-time', `· ${timeLabel(post.time)}`));

    const authorRow = makeEl(doc, 'div', 'st-cp-rd-author-row');
    authorRow.appendChild(makeEl(doc, 'span', '', post.author));
    authorRow.appendChild(makeEl(doc, 'span', 'st-cp-rd-op', 'OP'));

    identity.appendChild(commLine);
    identity.appendChild(authorRow);
    head.appendChild(identity);
    head.appendChild(buildJoinButton(doc, forum, post.community));
    article.appendChild(head);

    article.appendChild(buildTranslatableText(doc, post.title, 'st-cp-rd-title st-cp-rd-title--detail', 'h1', `post-title:${post.id}`));

    if (post.body) {
      article.appendChild(buildTranslatableBody(doc, post.body, `post-body:${post.id}`, false, post));
    }

    const postActions = makeEl(doc, 'div', 'st-cp-rd-actions');
    postActions.appendChild(buildVotePill(doc, post));
    const countPill = makeEl(doc, 'div', 'st-cp-rd-pill st-cp-rd-comments-pill');
    countPill.appendChild(createSvgIcon(doc, 'comment', 17, 1.9));
    countPill.appendChild(makeEl(doc, 'span', 'st-cp-rd-score', post.commentCount));
    postActions.appendChild(countPill);
    postActions.appendChild(buildShareButton(doc, post));
    postActions.appendChild(buildDeletePostButton(doc, post));
    article.appendChild(postActions);
    scroll.appendChild(article);

    // Bottom-Docked Reply Composer (outside scroll so target comment stays visible while typing)
    const composerWrap = makeEl(
      doc,
      'div',
      `st-cp-rd-composer-wrap${replyTarget ? ' has-reply-target' : ''}`
    );

    const replyCtx = makeEl(doc, 'div', 'st-cp-rd-reply-context');
    replyCtx.hidden = !replyTarget;

    const replyCtxMain = makeEl(doc, 'div', 'st-cp-rd-reply-context-main');
    const replyCtxWho = makeEl(doc, 'div', 'st-cp-rd-reply-who');
    const replyCtxAuthor = makeEl(doc, 'span', 'st-cp-rd-reply-author');
    replyCtxWho.appendChild(replyCtxAuthor);

    const replyCtxQuote = makeEl(doc, 'div', 'st-cp-rd-reply-quote');
    replyCtxQuote.hidden = true;

    replyCtxMain.appendChild(replyCtxWho);
    replyCtxMain.appendChild(replyCtxQuote);

    const replyCancel = makeEl(doc, 'button', 'st-cp-rd-reply-cancel', '×');
    replyCancel.type = 'button';
    replyCancel.setAttribute('aria-label', 'Reply to the post instead');
    replyCancel.title = '取消回复该评论，改为直接回帖';

    replyCtx.appendChild(replyCtxMain);
    replyCtx.appendChild(replyCancel);
    composerWrap.appendChild(replyCtx);

    const form = makeEl(doc, 'form', 'st-cp-rd-composer');
    const composerInput = makeEl(doc, 'input', 'st-cp-rd-composer-input');
    composerInput.type = 'text';
    composerInput.maxLength = 2000;
    composerInput.value = replyDraft;
    composerInput.setAttribute('aria-label', 'Join the conversation');
    composerInput.setAttribute('data-rd-focus', 'reply-input');

    const sendBtn = makeEl(doc, 'button', 'st-cp-rd-composer-send');
    sendBtn.type = 'submit';
    sendBtn.setAttribute('aria-label', 'Send reply');
    sendBtn.disabled = isGenerating || !replyDraft.trim();
    sendBtn.appendChild(createSvgIcon(doc, 'send', 16, 2.2));

    form.appendChild(composerInput);
    form.appendChild(sendBtn);
    composerWrap.appendChild(form);

    const syncReplyContextDom = (target) => {
      if (target) {
        const handle = shortAuthor(target.author);
        const snippet = str(target.snippet).trim();
        replyCtxAuthor.textContent = `Replying to u/${handle}`;
        replyCtxQuote.textContent = snippet ? `「${snippet}」` : '';
        replyCtxQuote.hidden = !snippet;
        replyCtx.hidden = false;
        composerWrap.classList.add('has-reply-target');
        composerInput.placeholder = `Reply to u/${handle}…`;
      } else {
        replyCtxAuthor.textContent = '';
        replyCtxQuote.textContent = '';
        replyCtxQuote.hidden = true;
        replyCtx.hidden = true;
        composerWrap.classList.remove('has-reply-target');
        composerInput.placeholder = 'Join the conversation';
      }
    };

    const syncTargetCommentHighlight = () => {
      const activeId = local.replyTargets.get(post.id)?.id || '';
      for (const [cid, ref] of commentUiRefs.entries()) {
        const isTarget = Boolean(activeId && cid === activeId);
        if (isTarget) {
          ref.article.classList.add('is-reply-target');
          ref.replyBtn.classList.add('is-active');
        } else {
          ref.article.classList.remove('is-reply-target');
          ref.replyBtn.classList.remove('is-active');
        }
        ref.replyBtn.setAttribute('aria-pressed', String(isTarget));
      }
    };

    syncReplyContextDom(replyTarget);

    const focusComposerInput = () => {
      if (typeof composerInput.focus !== 'function') return;
      try {
        composerInput.focus({ preventScroll: true });
      } catch {
        composerInput.focus();
      }
    };

    const setReplyTarget = (commentRow) => {
      if (commentRow) {
        const nextTarget = {
          id: commentRow.id,
          author: commentRow.author,
          snippet: buildCommentSnippet(post.id, commentRow),
        };
        local.replyTargets.set(post.id, nextTarget);
        syncReplyContextDom(nextTarget);
      } else {
        local.replyTargets.delete(post.id);
        syncReplyContextDom(null);
      }
      syncTargetCommentHighlight();
      focusComposerInput();
    };

    const handleCommentTranslateToggle = (commentRow) => {
      const current = local.replyTargets.get(post.id);
      if (!current || current.id !== commentRow.id) return;
      const updated = {
        id: commentRow.id,
        author: commentRow.author,
        snippet: buildCommentSnippet(post.id, commentRow),
      };
      local.replyTargets.set(post.id, updated);
      syncReplyContextDom(updated);
    };

    const handleReplyTargetSync = () => {
      syncReplyContextDom(local.replyTargets.get(post.id) || null);
      syncTargetCommentHighlight();
    };

    replyCancel.addEventListener('click', () => setReplyTarget(null));

    composerInput.addEventListener('keydown', (e) => {
      if (e && e.key === 'Escape' && local.replyTargets.has(post.id)) {
        e.preventDefault();
        e.stopPropagation();
        setReplyTarget(null);
      }
    });

    composerInput.addEventListener('input', () => {
      local.replyDrafts.set(post.id, composerInput.value);
      sendBtn.disabled = isGenerating || !composerInput.value.trim();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (isGenerating) return;
      const content = composerInput.value.trim();
      if (!content) return;
      const activeTarget = local.replyTargets.get(post.id) || null;
      local.replyDrafts.set(post.id, '');
      local.replyTargets.delete(post.id);
      composerInput.value = '';
      syncReplyContextDom(null);
      syncTargetCommentHighlight();
      sendBtn.disabled = true;
      emit('onReplyForum', {
        postId: post.id,
        parentCommentId: activeTarget ? activeTarget.id : null,
        content,
        deliveryMode: 'silent_refresh',
      });
    });

    // Sort + Search Comments Row
    const sortRow = makeEl(doc, 'div', 'st-cp-rd-sort-row');
    const sortLabel = makeEl(doc, 'div', 'st-cp-rd-sort-label');
    sortLabel.appendChild(makeEl(doc, 'span', '', 'Sort by:'));
    sortLabel.appendChild(makeEl(doc, 'strong', '', 'Best'));
    sortLabel.appendChild(createSvgIcon(doc, 'chevron', 13, 2));

    const commentSearchBox = makeEl(doc, 'div', 'st-cp-rd-comment-search');
    commentSearchBox.appendChild(createSvgIcon(doc, 'search', 15, 2));
    const commentSearchInput = makeEl(doc, 'input', 'st-cp-rd-comment-search-input');
    commentSearchInput.type = 'search';
    commentSearchInput.placeholder = 'Search Comments';
    commentSearchInput.value = commentSearch;
    commentSearchInput.setAttribute('aria-label', 'Search Comments');
    commentSearchInput.setAttribute('data-rd-focus', 'comment-search');

    const commentSearchClear = makeEl(doc, 'button', 'st-cp-rd-search-clear', '×');
    commentSearchClear.type = 'button';
    commentSearchClear.setAttribute('aria-label', 'Clear comment search');
    commentSearchClear.hidden = !commentSearch;

    commentSearchBox.appendChild(commentSearchInput);
    commentSearchBox.appendChild(commentSearchClear);
    sortRow.appendChild(sortLabel);
    sortRow.appendChild(commentSearchBox);
    scroll.appendChild(sortRow);

    // Nested Comments List
    const commentsSection = makeEl(doc, 'section', 'st-cp-rd-comments-list');
    commentsSection.setAttribute('aria-label', 'Comments');
    const fullTree = buildRedditCommentTree(post.comments, { strict: false });

    const registerCommentRef = (cid, ref) => {
      commentUiRefs.set(cid, ref);
    };

    const paintComments = () => {
      commentUiRefs.clear();
      commentsSection.replaceChildren();
      const q = local.commentSearchByPost.get(post.id) || '';
      const visibleTree = filterCommentTree(fullTree, q);

      if (visibleTree.length === 0) {
        const empty = makeEl(doc, 'div', 'st-cp-rd-empty');
        if (q.trim()) {
          empty.appendChild(makeEl(doc, 'div', '', `评论区未找到包含「${q.trim()}」的内容。`));
        } else if (!post.commentsLoaded && post.comments.length === 0) {
          empty.appendChild(makeEl(doc, 'div', '', '评论尚未加载，点击下方按钮拉取楼中楼。'));
          const loadBtn = makeEl(doc, 'button', 'st-cp-rd-btn-primary', '加载评论');
          loadBtn.type = 'button';
          loadBtn.disabled = isGenerating;
          loadBtn.addEventListener('click', () => {
            emit('onSelectForumPost', { postId: post.id, deliveryMode: 'silent_refresh' });
          });
          empty.appendChild(loadBtn);
        } else {
          empty.appendChild(makeEl(doc, 'div', '', 'No comments yet.'));
        }
        commentsSection.appendChild(empty);
        return;
      }

      for (const rootComment of visibleTree) {
        commentsSection.appendChild(
          buildCommentNode(
            doc,
            post,
            rootComment,
            setReplyTarget,
            registerCommentRef,
            handleCommentTranslateToggle,
            handleReplyTargetSync
          )
        );
      }
    };

    let commentSearchComposing = false;
    commentSearchInput.addEventListener('compositionstart', () => {
      commentSearchComposing = true;
    });
    commentSearchInput.addEventListener('compositionend', () => {
      commentSearchComposing = false;
      local.commentSearchByPost.set(post.id, commentSearchInput.value);
      commentSearchClear.hidden = !commentSearchInput.value;
      paintComments();
    });
    commentSearchInput.addEventListener('input', (e) => {
      local.commentSearchByPost.set(post.id, commentSearchInput.value);
      commentSearchClear.hidden = !commentSearchInput.value;
      if (commentSearchComposing || (e && e.isComposing)) return;
      paintComments();
    });

    commentSearchClear.addEventListener('click', () => {
      local.commentSearchByPost.set(post.id, '');
      commentSearchInput.value = '';
      commentSearchClear.hidden = true;
      paintComments();
      if (typeof commentSearchInput.focus === 'function') commentSearchInput.focus();
    });

    paintComments();
    scroll.appendChild(commentsSection);

    rootEl.replaceChildren(header, scroll, composerWrap);
    restoreScroll(scroll, `post:${post.id}`);
  }

  function rerenderSelf() {
    if (!lastVm) return;
    render(lastVm, lastCallbacks);
  }

  function render(vm, callbacks) {
    lastVm = vm;
    lastCallbacks = isObj(callbacks) ? callbacks : {};
    const doc = resolveDoc();
    if (!doc) {
      throw new Error('Reddit UI requires a valid Document via getDoc().');
    }

    const nextLang = vm?.prefs?.defaultLanguage === 'zh' ? 'zh' : 'en';
    if (nextLang !== local.defaultLang) {
      local.defaultLang = nextLang;
      local.translatedKeys.clear();
    }

    saveCurrentScroll();
    const focusInfo = captureFocus(doc);

    if (!rootEl || rootEl.ownerDocument !== doc) {
      rootEl = doc.createElement('section');
      rootEl.className = 'st-cp-app st-cp-rd';
      rootEl.setAttribute('aria-label', 'Reddit 匿名论坛');
    }

    const forum = normalizeForumState(vm);
    pruneDeletedPostsLocalUiState(vm, forum);
    const activePost = forum.activePostId
      ? forum.posts.find((p) => p.id === forum.activePostId) || null
      : null;

    if (activePost) {
      rootEl.dataset.rdView = 'post';
      renderPostDetailView(doc, vm, forum, activePost);
    } else {
      rootEl.dataset.rdView = 'home';
      renderHomeView(doc, vm, forum);
    }

    restoreFocus(doc, focusInfo);
    return rootEl;
  }

  return {
    render,
    resetState,
  };
}
