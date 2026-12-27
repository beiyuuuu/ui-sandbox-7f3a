import { splitMultiPairBilingualText } from './bilingual.js';
/**
 * 赛博小手机 (Cyber Phone) · 原生「备忘录 (Notes)」核心协议、增量水位线游标与防吞状态机
 *
 * - 默认 100% 排除 `ai`（AI 助手），保护第四面墙。
 * - 支持按 App 勾选过滤增量；未勾选的 App 不推进游标，下次仍可继续归档。
 * - 删除备忘录绝不回滚 `cursor`（「爽完即删不回滚」）。
 * - 精确楼层绑定状态机（Swipe-Safe Floor Binding）：保证同一层连续 Swipe 时 `queued` 备忘录不丢失，
 *   直到主对话进入更下一层才自动归档为 `synced`，删楼后自动回退为 `queued`。
 */

export const NOTES_TAG_OPEN = '<notes_digest>';
export const NOTES_TAG_CLOSE = '</notes_digest>';
export const PINNED_PUBLIC_MEMORY_NOTE_ID = '__pinned_public_social_memory__';

export const NOTES_TRACKED_APPS = Object.freeze([
  ['imessage', '信息'],
  ['wechat', '朋友圈'],
  ['weibo', '微博'],
  ['x', 'X'],
  ['facebook', 'Facebook'],
  ['forum', 'Reddit'],
  ['live', 'TikTok 直播'],
]);

const TRACKED_APP_ID_SET = new Set(NOTES_TRACKED_APPS.map(([id]) => id));
const TRACKED_APP_LABELS = Object.freeze(Object.fromEntries(NOTES_TRACKED_APPS));
const ALL_TRACKED_APP_IDS = Object.freeze(NOTES_TRACKED_APPS.map(([id]) => id));

const VALID_INJECTION_MODES = new Set(['notes_curated', 'legacy_auto']);
const VALID_NOTE_STATUSES = new Set(['queued', 'hold', 'synced']);

const MAX_NOTE_ITEMS = 200;
const MAX_CURSOR_IDS = 500;
const MAX_IMESSAGE_SEEN_IDS = 400;
const MAX_SNAPSHOT_LEN = 12000;
const MAX_ITEMS_PER_APP_DELTA = 20;

const EXCLUDED_CHARS = /[\x00-\x08\x0b-\x1f\x7f]/g;
const THINK_STRIP_RE = /<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi;
const NOTES_DIGEST_BLOCK_RE = /<notes[-_]?digest\b[^>]*>([\s\S]*?)<\/notes[-_]?digest[ \t]*>/i;
const NOTES_DIGEST_OPEN_RE = /<notes[-_]?digest\b[^>]*>([\s\S]*)$/i;

const MONEY_STATUS_LABELS = Object.freeze({
  pending: '待收款',
  accepted: '已收款',
  returned: '已退回',
});

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}



function cleanLine(value, maxLen = 400) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const raw = String(value).replace(EXCLUDED_CHARS, '');
  const normalized = raw.includes('⟡')
    ? (() => {
        const parts = splitMultiPairBilingualText(raw);
        return parts.hasTranslation ? (parts.translation || parts.original) : parts.original;
      })()
    : raw;
  return normalized
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanMultiline(value, maxLen = 8000) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value)
    .replace(EXCLUDED_CHARS, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, maxLen);
}

function normKey(value) {
  return String(value ?? '').trim().toLowerCase();
}

function uniqueStringList(raw, maxLen = MAX_CURSOR_IDS) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < raw.length; i += 1) {
    const id = typeof raw[i] === 'string' || typeof raw[i] === 'number' ? String(raw[i]).trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out.length > maxLen ? out.slice(-maxLen) : out;
}

function mergeUniqueIds(existing, additions, maxLen = MAX_CURSOR_IDS) {
  return uniqueStringList([...(Array.isArray(existing) ? existing : []), ...(Array.isArray(additions) ? additions : [])], maxLen);
}

function clampFloor(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

function clampNullableFloor(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.floor(num);
}

function createFreshCursor() {
  return {
    lastArchivedFloor: 0,
    imessage: {},
    weibo: { postIds: [], commentIds: [], likedPostIds: [] },
    wechat: { postIds: [], commentIds: [], likedPostIds: [] },
    x: { postIds: [], commentIds: [], likedPostIds: [] },
    facebook: { postIds: [], commentIds: [], storyIds: [], reactedPostIds: [] },
    forum: { postIds: [], commentIds: [] },
    live: { eventIds: [] },
  };
}

function normalizeIMessageCursorMap(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [contactKey, entry] of Object.entries(raw)) {
    const key = cleanLine(contactKey, 120);
    if (!key || !isPlainObject(entry)) continue;
    const seenMsgIds = uniqueStringList(entry.seenMsgIds, MAX_IMESSAGE_SEEN_IDS);
    const lastMsgId = cleanLine(entry.lastMsgId, 120) || (seenMsgIds.length > 0 ? seenMsgIds[seenMsgIds.length - 1] : '');
    const moneyStatuses = {};
    if (isPlainObject(entry.moneyStatuses)) {
      const entries = Object.entries(entry.moneyStatuses).slice(-MAX_IMESSAGE_SEEN_IDS);
      for (const [mid, st] of entries) {
        const cleanMid = cleanLine(mid, 120);
        const cleanSt = cleanLine(st, 32);
        if (cleanMid && cleanSt) {
          moneyStatuses[cleanMid] = cleanSt;
        }
      }
    }
    out[key] = {
      lastMsgId,
      seenMsgIds,
      moneyStatuses,
    };
  }
  return out;
}

function normalizeCursor(raw) {
  const src = isPlainObject(raw) ? raw : {};
  const wb = isPlainObject(src.weibo) ? src.weibo : {};
  const wc = isPlainObject(src.wechat) ? src.wechat : {};
  const xp = isPlainObject(src.x) ? src.x : {};
  const fb = isPlainObject(src.facebook) ? src.facebook : {};
  const fm = isPlainObject(src.forum) ? src.forum : {};
  const lv = isPlainObject(src.live) ? src.live : {};

  return {
    lastArchivedFloor: clampFloor(src.lastArchivedFloor, 0),
    imessage: normalizeIMessageCursorMap(src.imessage),
    weibo: {
      postIds: uniqueStringList(wb.postIds),
      commentIds: uniqueStringList(wb.commentIds),
      likedPostIds: uniqueStringList(wb.likedPostIds),
    },
    wechat: {
      postIds: uniqueStringList(wc.postIds),
      commentIds: uniqueStringList(wc.commentIds),
      likedPostIds: uniqueStringList(wc.likedPostIds),
    },
    x: {
      postIds: uniqueStringList(xp.postIds),
      commentIds: uniqueStringList(xp.commentIds),
      likedPostIds: uniqueStringList(xp.likedPostIds),
    },
    facebook: {
      postIds: uniqueStringList(fb.postIds),
      commentIds: uniqueStringList(fb.commentIds),
      storyIds: uniqueStringList(fb.storyIds),
      reactedPostIds: uniqueStringList(fb.reactedPostIds),
    },
    forum: {
      postIds: uniqueStringList(fm.postIds),
      commentIds: uniqueStringList(fm.commentIds),
    },
    live: {
      eventIds: uniqueStringList(lv.eventIds),
    },
  };
}

function normalizeNoteItem(raw, idx = 0) {
  if (!isPlainObject(raw)) return null;
  const id = cleanLine(raw.id, 96) || `note_${Date.now().toString(36)}_${idx}`;
  const title = cleanLine(raw.title, 160);
  const content = cleanMultiline(raw.content, 12000);
  const floorStart = clampFloor(raw.floorStart, 0);
  const floorEnd = Math.max(floorStart, clampFloor(raw.floorEnd, floorStart));
  const includedApps = Array.isArray(raw.includedApps)
    ? [...new Set(raw.includedApps.map((a) => String(a || '').trim()).filter((a) => TRACKED_APP_ID_SET.has(a)))]
    : [];
  const status = VALID_NOTE_STATUSES.has(raw.status) ? raw.status : 'queued';
  const targetStoryFloor = clampNullableFloor(raw.targetStoryFloor);
  const syncedAtFloor = clampNullableFloor(raw.syncedAtFloor);
  const rawDeltaSnapshot = typeof raw.rawDeltaSnapshot === 'string'
    ? raw.rawDeltaSnapshot.slice(0, MAX_SNAPSHOT_LEN)
    : '';
  const createdAt = Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0
    ? Math.floor(Number(raw.createdAt))
    : 0;
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
    ? Math.floor(Number(raw.updatedAt))
    : createdAt;

  return {
    id,
    title,
    content,
    floorStart,
    floorEnd,
    includedApps,
    status,
    targetStoryFloor,
    syncedAtFloor,
    rawDeltaSnapshot,
    createdAt,
    updatedAt,
  };
}

function normalizeSelectedDeltaApps(raw) {
  if (!Array.isArray(raw)) return ALL_TRACKED_APP_IDS.slice();
  const seen = new Set();
  const out = [];
  for (const appId of raw) {
    const clean = String(appId || '').trim();
    if (!TRACKED_APP_ID_SET.has(clean) || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

/**
 * Creates a fresh `chatState.apps.notes` state.
 */
export function createFreshNotesState() {
  return {
    injectionMode: 'notes_curated',
    closeReminderEnabled: true,
    publicMemoryEnabled: true,
    publicMemoryNote: '',
    selectedDeltaApps: ALL_TRACKED_APP_IDS.slice(),
    focusDraft: '',
    activeNoteId: '',
    lastError: null,
    cursor: createFreshCursor(),
    items: [],
  };
}

/**
 * Deep-normalizes raw stored `chatState.apps.notes` without mutating input.
 */
export function normalizeNotesState(raw) {
  const src = isPlainObject(raw) ? raw : {};
  const rawItems = Array.isArray(src.items) ? src.items : [];
  const items = [];
  const seenIds = new Set();
  for (let i = 0; i < rawItems.length && items.length < MAX_NOTE_ITEMS; i += 1) {
    const item = normalizeNoteItem(rawItems[i], i);
    if (!item || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    items.push(item);
  }

  const activeNoteId = cleanLine(src.activeNoteId, 96);
  const lastError = typeof src.lastError === 'string' && src.lastError.trim()
    ? cleanLine(src.lastError, 320)
    : null;

  const validActiveId = activeNoteId && (activeNoteId === PINNED_PUBLIC_MEMORY_NOTE_ID || seenIds.has(activeNoteId))
    ? activeNoteId
    : '';

  return {
    injectionMode: VALID_INJECTION_MODES.has(src.injectionMode) ? src.injectionMode : 'notes_curated',
    closeReminderEnabled: src.closeReminderEnabled !== false,
    publicMemoryEnabled: src.publicMemoryEnabled !== false,
    publicMemoryNote: cleanMultiline(src.publicMemoryNote, 4000),
    selectedDeltaApps: normalizeSelectedDeltaApps(src.selectedDeltaApps),
    focusDraft: cleanLine(src.focusDraft, 300),
    activeNoteId: validActiveId,
    lastError,
    cursor: normalizeCursor(src.cursor),
    items,
  };
}

function buildDirectoryLookup(contactsApp) {
  const byId = new Map();
  const byName = new Map();
  const items = Array.isArray(contactsApp?.items) ? contactsApp.items : [];
  for (const item of items) {
    if (!isPlainObject(item)) continue;
    if (item.id) byId.set(String(item.id), item);
    if (item.name) byName.set(normKey(item.name), item);
  }
  return { byId, byName };
}

function formatDirectoryMeta(dirItem) {
  if (!dirItem) return '';
  const bits = [];
  const rel = cleanLine(dirItem.relation, 60);
  const comp = cleanLine(dirItem.company, 60);
  const note = cleanLine(dirItem.note, 80);
  if (rel) bits.push(`关系：${rel}`);
  if (comp) bits.push(`单位：${comp}`);
  if (note) bits.push(`备注：${note}`);
  return bits.length > 0 ? `（${bits.join(' / ')}）` : '';
}

function isContactChar(contact, charName) {
  const target = normKey(charName);
  if (!target) return false;
  if (normKey(contact?.name) === target) return true;
  if (Array.isArray(contact?.aliases)) {
    return contact.aliases.some((alias) => normKey(alias) === target);
  }
  return false;
}

function collectIMessageDelta(imApp, contactsApp, imCursor, { charName, userName }) {
  const contacts = Array.isArray(imApp?.contacts) ? imApp.contacts : [];
  const dirLookup = buildDirectoryLookup(contactsApp);
  const lines = [];
  const patch = {};
  let count = 0;

  for (const contact of contacts) {
    if (!isPlainObject(contact)) continue;
    const contactKey = cleanLine(contact.id || contact.name, 120);
    if (!contactKey) continue;
    const prev = isPlainObject(imCursor?.[contactKey]) ? imCursor[contactKey] : { lastMsgId: '', seenMsgIds: [], moneyStatuses: {} };
    const seenSet = new Set(Array.isArray(prev.seenMsgIds) ? prev.seenMsgIds : []);
    const prevMoney = isPlainObject(prev.moneyStatuses) ? prev.moneyStatuses : {};
    const messages = Array.isArray(contact.messages) ? contact.messages : [];

    const newSeenIds = [];
    const nextMoneyStatuses = { ...prevMoney };
    const contactEvents = [];
    let lastValidMsgId = prev.lastMsgId || '';

    for (let i = 0; i < messages.length; i += 1) {
      const msg = messages[i];
      if (!isPlainObject(msg) || msg.pending === true) continue;
      const body = cleanLine(msg.original, 260);
      if (!body) continue;
      const mid = cleanLine(msg.id, 120) || `im_${i}_${msg.side || 'other'}`;
      lastValidMsgId = mid;
      const moneyStatus = cleanLine(msg.moneyStatus, 32);
      const isNewMsg = !seenSet.has(mid);
      const prevSt = prevMoney[mid];
      const isMoneyChanged = !isNewMsg && moneyStatus && (prevSt ? prevSt !== moneyStatus : (moneyStatus === 'accepted' || moneyStatus === 'returned'));

      if (isNewMsg) {
        newSeenIds.push(mid);
        seenSet.add(mid);
        count += 1;
        const speaker = msg.side === 'me'
          ? (cleanLine(userName, 40) || '玩家')
          : (cleanLine(msg.sender || contact.name, 40) || contact.name || '对方');
        const timePart = msg.time ? `[${cleanLine(msg.time, 32)}] ` : '';
        const quotePart = isPlainObject(msg.quote) && (msg.quote.sender || msg.quote.text)
          ? `〔引用 ${cleanLine(msg.quote.sender, 24)}：${cleanLine(msg.quote.text, 48)}〕`
          : '';
        const transPart = msg.translation ? `（译：${cleanLine(msg.translation, 120)}）` : '';
        const moneyPart = moneyStatus ? ` [转账状态：${MONEY_STATUS_LABELS[moneyStatus] || moneyStatus}]` : '';
        contactEvents.push(`  - ${timePart}${speaker}：${quotePart}${body}${transPart}${moneyPart}`);
      } else if (isMoneyChanged) {
        count += 1;
        const oldLabel = prevSt ? (MONEY_STATUS_LABELS[prevSt] || prevSt) : '待收款';
        const newLabel = MONEY_STATUS_LABELS[moneyStatus] || moneyStatus;
        contactEvents.push(`  - [转账状态变更] 原记录「${body.slice(0, 60)}」状态从「${oldLabel}」变为「${newLabel}」`);
      }

      if (moneyStatus) {
        nextMoneyStatuses[mid] = moneyStatus;
      }
    }

    if (contactEvents.length > 0) {
      const dirItem = (contact.directoryContactId && dirLookup.byId.get(String(contact.directoryContactId)))
        || dirLookup.byName.get(normKey(contact.name))
        || null;
      const dirMeta = formatDirectoryMeta(dirItem);
      const groupMembers = contact.isGroup && Array.isArray(contact.members) ? contact.members.filter(Boolean) : [];
      const charInGroup = groupMembers.some((m) => normKey(m) === normKey(charName)) || isContactChar(contact, charName);
      const knowledgeTag = contact.isGroup
        ? `[iMessage 群聊（群成员：${groupMembers.join('、') || contact.name}）· ${charInGroup ? `主卡角色 ${charName} 在群内知情` : `${charName} 不在该群内不知情`}]`
        : (isContactChar(contact, charName)
          ? `[与主卡角色 ${charName} 直接私聊]`
          : `[玩家与 ${contact.name || contactKey} 一对一私聊 · ${charName} 不在场不知情]`);
      lines.push(`· 会话：${contact.name || contactKey}${dirMeta} ${knowledgeTag}`);
      const cappedEvents = contactEvents.length > MAX_ITEMS_PER_APP_DELTA
        ? contactEvents.slice(-MAX_ITEMS_PER_APP_DELTA)
        : contactEvents;
      lines.push(...cappedEvents);
    }

    if (newSeenIds.length > 0 || Object.keys(nextMoneyStatuses).length !== Object.keys(prevMoney).length || contactEvents.length > 0) {
      patch[contactKey] = {
        lastMsgId: lastValidMsgId,
        seenMsgIds: mergeUniqueIds(prev.seenMsgIds, newSeenIds, MAX_IMESSAGE_SEEN_IDS),
        moneyStatuses: nextMoneyStatuses,
      };
    }
  }

  return {
    appId: 'imessage',
    label: TRACKED_APP_LABELS.imessage,
    count,
    text: lines.length > 0 ? `【信息 (iMessage)】\n${lines.join('\n')}` : '',
    nextCursorPatch: patch,
  };
}

function isNamePlayer(name, userName) {
  const n = normKey(name);
  if (!n) return false;
  if (n === '我' || n === 'me') return true;
  const u = normKey(userName);
  return Boolean(u && n === u);
}

function collectWeChatDelta(wcApp, wcCursor, { userName }) {
  const moments = Array.isArray(wcApp?.moments) ? wcApp.moments : [];
  const seenPosts = new Set(wcCursor?.postIds || []);
  const seenComments = new Set(wcCursor?.commentIds || []);
  const seenLikes = new Set(wcCursor?.likedPostIds || []);

  const addPostIds = [];
  const addCommentIds = [];
  const addLikedIds = [];
  const lines = [];
  let count = 0;

  for (const m of moments) {
    if (!isPlainObject(m) || !m.id) continue;
    const pid = String(m.id);
    const isPrivate = m.visibility === 'private';
    const visTag = isPrivate ? '[仅自己可见私密朋友圈]' : (m.visibility === 'friends' ? '[仅共同好友可见]' : '[好友圈可见]');
    const isPlayerPost = m.isPlayerPost === true || m.isPlayer === true || isNamePlayer(m.authorName, userName);
    const snippet = cleanLine(m.text, 200) || (Array.isArray(m.images) && m.images.length > 0 ? `[${m.images.length}张配图]` : '[空动态]');
    const likesArr = Array.isArray(m.likes) ? m.likes : [];
    const likedByPlayer = m.likedByMe === true || likesArr.some((lk) => isNamePlayer(lk, userName));

    const eventLines = [];
    if (!seenPosts.has(pid)) {
      addPostIds.push(pid);
      count += 1;
      const authorLabel = isPlayerPost ? `${cleanLine(m.authorName, 40) || userName || '玩家'}（玩家发布）` : (cleanLine(m.authorName, 40) || '好友');
      eventLines.push(`· ${visTag} ${authorLabel}发圈：${snippet}`);
    }

    if (likedByPlayer && !seenLikes.has(pid)) {
      addLikedIds.push(pid);
      count += 1;
      if (eventLines.length === 0) {
        eventLines.push(`· ${visTag} ${cleanLine(m.authorName, 40) || '好友'}的动态「${snippet.slice(0, 60)}」`);
      }
      eventLines.push(`  - 玩家点赞了此条朋友圈`);
    }

    const comments = Array.isArray(m.comments) ? m.comments : [];
    for (const c of comments) {
      if (!isPlainObject(c) || !c.id) continue;
      const cid = String(c.id);
      if (seenComments.has(cid)) continue;
      addCommentIds.push(cid);
      count += 1;
      const cAuthor = cleanLine(c.author || c.authorName, 40) || '好友';
      const cTarget = cleanLine(c.target || c.replyTo, 40);
      const cBody = cleanLine(c.content || c.text, 180);
      const cPlayer = c.isPlayer === true || c.isPlayerReply === true || isNamePlayer(cAuthor, userName);
      if (eventLines.length === 0) {
        eventLines.push(`· ${visTag} ${cleanLine(m.authorName, 40) || '好友'}的动态「${snippet.slice(0, 60)}」`);
      }
      eventLines.push(`  - ${cPlayer ? `${cAuthor}（玩家）` : cAuthor}${cTarget ? ` 回复 ${cTarget}` : ''}：${cBody}`);
    }

    if (eventLines.length > 0 && lines.length < MAX_ITEMS_PER_APP_DELTA * 2) {
      lines.push(...eventLines);
    }
  }

  return {
    appId: 'wechat',
    label: TRACKED_APP_LABELS.wechat,
    count,
    text: lines.length > 0 ? `【微信朋友圈】\n${lines.join('\n')}` : '',
    nextCursorPatch: {
      postIds: addPostIds,
      commentIds: addCommentIds,
      likedPostIds: addLikedIds,
    },
  };
}

function collectWeiboDelta(wbApp, wbCursor, { userName }) {
  const posts = Array.isArray(wbApp?.posts) ? wbApp.posts : [];
  const seenPosts = new Set(wbCursor?.postIds || []);
  const seenComments = new Set(wbCursor?.commentIds || []);
  const seenLikes = new Set(wbCursor?.likedPostIds || []);

  const addPostIds = [];
  const addCommentIds = [];
  const addLikedIds = [];
  const lines = [];
  let count = 0;

  for (const p of posts) {
    if (!isPlainObject(p) || !p.id) continue;
    const pid = String(p.id);
    const isAltPost = p.accountMode === 'alt';
    const isPlayerPost = p.isPlayerPost === true;
    const anonTag = isAltPost
      ? '[当前账号属性：玩家匿名小号/私密锁推，外界不知皮下身份]'
      : (isPlayerPost ? '[玩家实名大号 · 全网公开]' : '[公域动态]');
    const topicPart = p.topicTag ? `${cleanLine(p.topicTag, 48)} ` : '';
    const snippet = cleanLine(p.content, 200);
    const author = cleanLine(p.authorName, 40) || '博主';

    const eventLines = [];
    if (!seenPosts.has(pid)) {
      addPostIds.push(pid);
      count += 1;
      eventLines.push(`· ${anonTag} @${author}：${topicPart}${snippet}`);
    }

    if (p.likedByMe === true && !seenLikes.has(pid)) {
      addLikedIds.push(pid);
      count += 1;
      if (eventLines.length === 0) {
        eventLines.push(`· @${author} 的微博「${snippet.slice(0, 60)}」`);
      }
      eventLines.push(`  - 玩家${wbApp?.activeAccount === 'alt' ? '（当前小号）' : ''}点赞了此条微博`);
    }

    const comments = Array.isArray(p.comments) ? p.comments : [];
    for (const c of comments) {
      if (!isPlainObject(c) || !c.id) continue;
      const cid = String(c.id);
      if (seenComments.has(cid)) continue;
      addCommentIds.push(cid);
      count += 1;
      const cAuthor = cleanLine(c.authorName, 40) || '网友';
      const cBody = cleanLine(c.content, 180);
      const isPlayerReply = c.isPlayerReply === true;
      const cAlt = c.accountMode === 'alt' || (isPlayerReply && isAltPost);
      const cTag = isPlayerReply
        ? (cAlt ? '[当前账号属性：玩家匿名小号/私密锁推，外界不知皮下身份] ' : '[玩家实名大号评论] ')
        : '';
      if (eventLines.length === 0) {
        eventLines.push(`· @${author} 的微博「${snippet.slice(0, 60)}」`);
      }
      eventLines.push(`  - ${cTag}${cAuthor}${isPlayerReply && !cAlt && userName ? `(${userName})` : ''}：${cBody}`);
    }

    if (eventLines.length > 0 && lines.length < MAX_ITEMS_PER_APP_DELTA * 2) {
      lines.push(...eventLines);
    }
  }

  return {
    appId: 'weibo',
    label: TRACKED_APP_LABELS.weibo,
    count,
    text: lines.length > 0 ? `【微博 (Weibo)】\n${lines.join('\n')}` : '',
    nextCursorPatch: {
      postIds: addPostIds,
      commentIds: addCommentIds,
      likedPostIds: addLikedIds,
    },
  };
}

function collectXDelta(xApp, xCursor) {
  const posts = Array.isArray(xApp?.posts) ? xApp.posts : [];
  const seenPosts = new Set(xCursor?.postIds || []);
  const seenComments = new Set(xCursor?.commentIds || []);
  const seenLikes = new Set(xCursor?.likedPostIds || []);

  const addPostIds = [];
  const addCommentIds = [];
  const addLikedIds = [];
  const lines = [];
  let count = 0;

  for (const p of posts) {
    if (!isPlainObject(p) || !p.id) continue;
    const pid = String(p.id);
    const isPriv = p.accountMode === 'priv' || p.protected === true;
    const isPlayer = p.isPlayerPost === true || p.accountMode === 'main' || p.accountMode === 'priv';
    const tag = isPriv
      ? '[当前账号属性：玩家匿名小号/私密锁推，外界不知皮下身份]'
      : (isPlayer ? '[玩家公开号 · 全网可见]' : '[公域推文]');
    const author = cleanLine(p.authorName || p.name, 40) || 'X User';
    const handle = cleanLine(p.authorHandle || p.handle, 40);
    const snippet = cleanLine(p.text, 200);

    const eventLines = [];
    if (!seenPosts.has(pid)) {
      addPostIds.push(pid);
      count += 1;
      eventLines.push(`· ${tag} ${author}${handle ? ` (${handle})` : ''}：${snippet}`);
    }

    if ((p.likedByMe === true || p.repostedByMe === true) && !seenLikes.has(pid)) {
      addLikedIds.push(pid);
      count += 1;
      if (eventLines.length === 0) {
        eventLines.push(`· ${author}${handle ? ` (${handle})` : ''} 的推文「${snippet.slice(0, 60)}」`);
      }
      const actions = [];
      if (p.likedByMe === true) actions.push('点赞');
      if (p.repostedByMe === true) actions.push('转推');
      eventLines.push(`  - 玩家${actions.join('并')}了此条推文`);
    }

    const replies = Array.isArray(p.replies) ? p.replies : [];
    for (const r of replies) {
      if (!isPlainObject(r) || !r.id) continue;
      const rid = String(r.id);
      if (seenComments.has(rid)) continue;
      addCommentIds.push(rid);
      count += 1;
      const rAuthor = cleanLine(r.authorName || r.name, 40) || 'X User';
      const rHandle = cleanLine(r.authorHandle || r.handle, 40);
      const rPriv = r.accountMode === 'priv' || r.protected === true;
      const rTag = rPriv
        ? '[当前账号属性：玩家匿名小号/私密锁推，外界不知皮下身份] '
        : (r.isPlayerReply === true ? '[玩家回复] ' : '');
      if (eventLines.length === 0) {
        eventLines.push(`· ${author}${handle ? ` (${handle})` : ''} 的推文「${snippet.slice(0, 60)}」`);
      }
      eventLines.push(`  - ${rTag}${rAuthor}${rHandle ? ` (${rHandle})` : ''}：${cleanLine(r.text, 180)}`);
    }

    if (eventLines.length > 0 && lines.length < MAX_ITEMS_PER_APP_DELTA * 2) {
      lines.push(...eventLines);
    }
  }

  return {
    appId: 'x',
    label: TRACKED_APP_LABELS.x,
    count,
    text: lines.length > 0 ? `【X (Twitter)】\n${lines.join('\n')}` : '',
    nextCursorPatch: {
      postIds: addPostIds,
      commentIds: addCommentIds,
      likedPostIds: addLikedIds,
    },
  };
}

function flattenFbComments(comments, depth = 0, out = []) {
  if (!Array.isArray(comments) || depth > 8) return out;
  for (const c of comments) {
    if (!isPlainObject(c)) continue;
    out.push(c);
    if (Array.isArray(c.replies) && c.replies.length > 0) {
      flattenFbComments(c.replies, depth + 1, out);
    }
  }
  return out;
}

function collectFacebookDelta(fbApp, fbCursor, { userName }) {
  const viewerId = cleanLine(fbApp?.viewer?.id, 120) || 'viewer';
  const peopleById = new Map();
  if (isPlainObject(fbApp?.viewer)) {
    peopleById.set(viewerId, cleanLine(fbApp.viewer.name, 60) || userName || '玩家');
  }
  const people = Array.isArray(fbApp?.people) ? fbApp.people : [];
  for (const person of people) {
    if (!isPlainObject(person) || !person.id) continue;
    peopleById.set(String(person.id), cleanLine(person.name, 60) || String(person.id));
  }
  const resolveName = (item) => cleanLine(item?.authorName, 60) || peopleById.get(String(item?.author || '')) || cleanLine(item?.author, 60) || 'Facebook User';

  const seenPosts = new Set(fbCursor?.postIds || []);
  const seenComments = new Set(fbCursor?.commentIds || []);
  const seenStories = new Set(fbCursor?.storyIds || []);
  const seenReacted = new Set(fbCursor?.reactedPostIds || []);

  const addPostIds = [];
  const addCommentIds = [];
  const addStoryIds = [];
  const addReactedIds = [];
  const lines = [];
  let count = 0;

  const stories = Array.isArray(fbApp?.stories) ? fbApp.stories : [];
  for (const s of stories) {
    if (!isPlainObject(s) || !s.id) continue;
    const sid = String(s.id);
    if (seenStories.has(sid)) continue;
    addStoryIds.push(sid);
    count += 1;
    if (lines.length < MAX_ITEMS_PER_APP_DELTA * 2) {
      lines.push(`· [限时快拍] ${resolveName(s)}：${cleanLine(s.text || s.image?.alt, 160)}`);
    }
  }

  const posts = Array.isArray(fbApp?.posts) ? fbApp.posts : [];
  for (const p of posts) {
    if (!isPlainObject(p) || !p.id) continue;
    const pid = String(p.id);
    const authorName = resolveName(p);
    const isViewer = p.isViewer === true || String(p.authorId || p.author || '') === viewerId;
    const privacy = p.privacy || p.audience || 'public';
    const visTag = privacy === 'friends' ? '[好友可见]' : (privacy === 'private' ? '[仅自己可见]' : '[公开]');
    const rawImgAlt = Array.isArray(p.images) && p.images[0]?.alt && p.images[0].alt !== 'Post photo'
      ? cleanLine(p.images[0].alt, 100)
      : '';
    const textBody = p.text && String(p.text).trim() ? cleanLine(p.text, 200) : '';
    const snippet = [textBody, rawImgAlt ? `[配图：${rawImgAlt}]` : ''].filter(Boolean).join(' ') || (Array.isArray(p.images) && p.images.length > 0 ? '[照片动态]' : '[空]');
    const reaction = cleanLine(p.myReaction || p.reaction, 32);

    const eventLines = [];
    if (!seenPosts.has(pid)) {
      addPostIds.push(pid);
      count += 1;
      eventLines.push(`· ${visTag} ${authorName}${isViewer ? '（玩家）' : ''}：${snippet}`);
    }

    if (reaction && !seenReacted.has(pid)) {
      addReactedIds.push(pid);
      count += 1;
      if (eventLines.length === 0) {
        eventLines.push(`· ${visTag} ${authorName} 的动态「${snippet.slice(0, 60)}」`);
      }
      eventLines.push(`  - 玩家做出了回应：${reaction}`);
    }

    const flatComments = flattenFbComments(p.comments);
    for (const c of flatComments) {
      if (!c.id) continue;
      const cid = String(c.id);
      if (seenComments.has(cid)) continue;
      addCommentIds.push(cid);
      count += 1;
      if (eventLines.length === 0) {
        eventLines.push(`· ${visTag} ${authorName} 的动态「${snippet.slice(0, 60)}」`);
      }
      eventLines.push(`  - ${resolveName(c)}：${cleanLine(c.text, 180)}`);
    }

    if (eventLines.length > 0 && lines.length < MAX_ITEMS_PER_APP_DELTA * 2) {
      lines.push(...eventLines);
    }
  }

  return {
    appId: 'facebook',
    label: TRACKED_APP_LABELS.facebook,
    count,
    text: lines.length > 0 ? `【Facebook】\n${lines.join('\n')}` : '',
    nextCursorPatch: {
      postIds: addPostIds,
      commentIds: addCommentIds,
      storyIds: addStoryIds,
      reactedPostIds: addReactedIds,
    },
  };
}

function normalizeRedditHandle(value) {
  return String(value || '').trim().replace(/^u\//i, '').replace(/^@+/, '').toLowerCase();
}

function collectForumDelta(forumApp, fmCursor) {
  const posts = Array.isArray(forumApp?.posts) ? forumApp.posts : [];
  const playerHandleNorm = normalizeRedditHandle(forumApp?.playerHandle);
  const seenPosts = new Set(fmCursor?.postIds || []);
  const seenComments = new Set(fmCursor?.commentIds || []);

  const addPostIds = [];
  const addCommentIds = [];
  const lines = [];
  let count = 0;

  for (const p of posts) {
    if (!isPlainObject(p) || !p.id) continue;
    const pid = String(p.id);
    const authorNorm = normalizeRedditHandle(p.author);
    const isPlayerAuthor = Boolean(playerHandleNorm && authorNorm === playerHandleNorm);
    const community = cleanLine(p.community, 48) || 'r/forum';
    const title = cleanLine(p.title, 140);
    const body = cleanLine(p.body, 160);
    const voteLabel = p.voteDir === 1 ? ' [玩家已顶]' : (p.voteDir === -1 ? ' [玩家已踩]' : '');
    const anonTag = isPlayerAuthor ? ' [当前账号属性：玩家匿名小号/私密锁推，外界不知皮下身份]' : '';

    const eventLines = [];
    if (!seenPosts.has(pid)) {
      addPostIds.push(pid);
      count += 1;
      eventLines.push(`· [${community}]${anonTag} ${cleanLine(p.author, 48)}：《${title}》${body ? ` — ${body}` : ''}${voteLabel}`);
    }

    const comments = Array.isArray(p.comments) ? p.comments : [];
    for (const c of comments) {
      if (!isPlainObject(c) || !c.id) continue;
      const rawCid = String(c.id);
      const scopedCid = `${pid}::${rawCid}`;
      if (seenComments.has(scopedCid) || (seenComments.has(rawCid) && seenPosts.has(pid))) continue;
      addCommentIds.push(scopedCid);
      count += 1;
      const cIsPlayer = rawCid.startsWith('fc_')
        || Boolean(playerHandleNorm && normalizeRedditHandle(c.author) === playerHandleNorm);
      const cTag = cIsPlayer ? '[当前账号属性：玩家匿名小号/私密锁推，外界不知皮下身份] ' : '';
      if (eventLines.length === 0) {
        eventLines.push(`· [${community}] 帖子《${title.slice(0, 60)}》`);
      }
      eventLines.push(`  - ${cTag}${cleanLine(c.author, 48)}：${cleanLine(c.body, 180)}`);
    }

    if (eventLines.length > 0 && lines.length < MAX_ITEMS_PER_APP_DELTA * 2) {
      lines.push(...eventLines);
    }
  }

  return {
    appId: 'forum',
    label: TRACKED_APP_LABELS.forum,
    count,
    text: lines.length > 0 ? `【Reddit 论坛】\n${lines.join('\n')}` : '',
    nextCursorPatch: {
      postIds: addPostIds,
      commentIds: addCommentIds,
    },
  };
}

function collectLiveDelta(liveApp, lvCursor) {
  const seenEvents = new Set(lvCursor?.eventIds || []);
  const addEventIds = [];
  const lines = [];
  let count = 0;

  const streamer = cleanLine(liveApp?.streamerName, 48);
  const roomTitle = cleanLine(liveApp?.title, 100);
  const header = (streamer || roomTitle)
    ? `直播间：${streamer || '未知主播'}${roomTitle ? ` · ${roomTitle}` : ''}`
    : '';

  const scenes = Array.isArray(liveApp?.scenes) ? liveApp.scenes : [];
  for (const s of scenes) {
    if (!isPlainObject(s) || !s.id) continue;
    const eid = `scene:${s.id}`;
    if (seenEvents.has(eid)) continue;
    addEventIds.push(eid);
    count += 1;
    if (lines.length < MAX_ITEMS_PER_APP_DELTA) {
      lines.push(`· [直播画面] ${cleanLine(s.text, 180)}`);
    }
  }

  const comments = Array.isArray(liveApp?.comments) ? liveApp.comments : [];
  for (const c of comments) {
    if (!isPlainObject(c) || !c.id) continue;
    const eid = `comment:${c.id}`;
    if (seenEvents.has(eid)) continue;
    addEventIds.push(eid);
    count += 1;
    if (lines.length < MAX_ITEMS_PER_APP_DELTA * 2) {
      const isPlayer = c.kind === 'self' || c.isPlayer === true;
      const u = cleanLine(c.user, 40) || '观众';
      if (c.kind === 'gift') {
        lines.push(`· [打赏] ${u} 送出 ${cleanLine(c.giftName, 40) || '礼物'} ×${Number(c.qty) || 1}${c.text ? `：${cleanLine(c.text, 100)}` : ''}`);
      } else {
        lines.push(`· [${isPlayer ? '玩家弹幕' : '弹幕'}] ${u}：${cleanLine(c.text, 140)}`);
      }
    }
  }

  const lastGift = isPlainObject(liveApp?.lastGiftEvent) ? liveApp.lastGiftEvent : null;
  if (lastGift && lastGift.id) {
    const eid = `gift:${lastGift.id}`;
    if (!seenEvents.has(eid)) {
      addEventIds.push(eid);
      count += 1;
      lines.push(`· [最新礼物事件] ${cleanLine(lastGift.sender, 40) || '观众'} 送出 ${cleanLine(lastGift.giftName, 40) || '礼物'} ×${Number(lastGift.qty) || 1}${lastGift.message ? `：${cleanLine(lastGift.message, 100)}` : ''}`);
    }
  }

  const contributions = Array.isArray(liveApp?.contributions) ? liveApp.contributions : [];
  for (const item of contributions.slice(0, 5)) {
    if (!isPlainObject(item) || !item.name) continue;
    const eid = `contrib:${item.name}:${Number(item.value) || 0}`;
    if (seenEvents.has(eid)) continue;
    addEventIds.push(eid);
    count += 1;
    lines.push(`· [贡献榜变动] ${cleanLine(item.name, 40)} 当前贡献值 ${Number(item.value) || 0}`);
  }

  return {
    appId: 'live',
    label: TRACKED_APP_LABELS.live,
    count,
    text: lines.length > 0 ? `【TikTok 直播】\n${header ? `${header}\n` : ''}${lines.join('\n')}` : '',
    nextCursorPatch: {
      eventIds: addEventIds,
    },
  };
}

/**
 * Computes incremental delta across the 7 tracked apps (strictly excluding `ai`!).
 * Does NOT mutate `chatState`.
 */
export function collectNotesIncrementalDelta(
  chatState,
  { currentStoryFloor = 0, charName = '角色', userName = '玩家', selectedApps = null } = {}
) {
  const apps = isPlainObject(chatState?.apps) ? chatState.apps : {};
  const notesState = normalizeNotesState(apps.notes);
  const cursor = notesState.cursor;
  const safeChar = cleanLine(charName, 48) || '角色';
  const safeUser = cleanLine(userName, 48) || '玩家';

  const effectiveSelected = Array.isArray(selectedApps)
    ? selectedApps.filter((id) => TRACKED_APP_ID_SET.has(id))
    : notesState.selectedDeltaApps;
  const selectedSet = new Set(effectiveSelected);

  const perApp = {
    imessage: collectIMessageDelta(apps.imessage, apps.contacts, cursor.imessage, { charName: safeChar, userName: safeUser }),
    wechat: collectWeChatDelta(apps.wechat, cursor.wechat, { userName: safeUser }),
    weibo: collectWeiboDelta(apps.weibo, cursor.weibo, { userName: safeUser }),
    x: collectXDelta(apps.x, cursor.x),
    facebook: collectFacebookDelta(apps.facebook, cursor.facebook, { userName: safeUser }),
    forum: collectForumDelta(apps.forum, cursor.forum),
    live: collectLiveDelta(apps.live, cursor.live),
  };

  let totalUnarchivedCount = 0;
  let selectedUnarchivedCount = 0;
  const availableApps = [];
  const includedApps = [];
  const includedAppLabels = [];
  const deltaBlocks = [];

  for (const [appId, label] of NOTES_TRACKED_APPS) {
    const entry = perApp[appId];
    if (!entry || entry.count <= 0) continue;
    totalUnarchivedCount += entry.count;
    availableApps.push({ appId, label, count: entry.count });
    if (selectedSet.has(appId)) {
      selectedUnarchivedCount += entry.count;
      includedApps.push(appId);
      includedAppLabels.push(label);
      if (entry.text) deltaBlocks.push(entry.text);
    }
  }

  const floorStart = clampFloor(cursor.lastArchivedFloor, 0);
  const floorEnd = clampFloor(currentStoryFloor, 0);
  const floorSpanShort = floorEnd > 0 ? `第 ${floorEnd} 楼后` : '开局期间';
  const floorSpanText = floorEnd <= 0
    ? '开局首楼期间（尚无已落定主对话楼层）'
    : (floorStart > 0 && floorEnd > floorStart
      ? `第 ${floorEnd} 楼之后（上次归档于第 ${floorStart} 楼，本段涵盖第 ${floorStart} 楼～第 ${floorEnd} 楼间隙的手机活动）`
      : `第 ${floorEnd} 楼之后（本段为第 ${floorEnd} 楼间隙的手机活动）`);

  return {
    perApp,
    totalUnarchivedCount,
    selectedUnarchivedCount,
    availableApps,
    includedApps,
    includedAppLabels,
    deltaText: deltaBlocks.join('\n\n'),
    floorStart,
    floorEnd,
    floorSpanShort,
    floorSpanText,
  };
}

/**
 * Advances `notesState.cursor` immutably from a delta report.
 * When `selectedAppsOnly === true`, unchecked apps keep their delta for later.
 * When `selectedAppsOnly === false` (e.g. "忽略全部本段新增"), all 7 apps advance.
 */
export function advanceNotesCursor(notesState, deltaReport, { selectedAppsOnly = true, currentStoryFloor = 0 } = {}) {
  const next = normalizeNotesState(notesState);
  if (!isPlainObject(deltaReport) || !isPlainObject(deltaReport.perApp)) return next;

  const targetApps = selectedAppsOnly
    ? new Set(Array.isArray(deltaReport.includedApps) ? deltaReport.includedApps : [])
    : new Set(ALL_TRACKED_APP_IDS);

  let advancedAny = false;

  for (const appId of ALL_TRACKED_APP_IDS) {
    if (!targetApps.has(appId)) continue;
    const entry = deltaReport.perApp[appId];
    if (!isPlainObject(entry) || !isPlainObject(entry.nextCursorPatch)) continue;
    const patch = entry.nextCursorPatch;

    if (appId === 'imessage') {
      const nextIm = { ...next.cursor.imessage };
      for (const [contactKey, cPatch] of Object.entries(patch)) {
        if (!isPlainObject(cPatch)) continue;
        const prev = isPlainObject(nextIm[contactKey]) ? nextIm[contactKey] : { lastMsgId: '', seenMsgIds: [], moneyStatuses: {} };
        nextIm[contactKey] = {
          lastMsgId: cPatch.lastMsgId || prev.lastMsgId || '',
          seenMsgIds: mergeUniqueIds(prev.seenMsgIds, cPatch.seenMsgIds, MAX_IMESSAGE_SEEN_IDS),
          moneyStatuses: { ...(isPlainObject(prev.moneyStatuses) ? prev.moneyStatuses : {}), ...(isPlainObject(cPatch.moneyStatuses) ? cPatch.moneyStatuses : {}) },
        };
        advancedAny = true;
      }
      next.cursor.imessage = nextIm;
    } else if (appId === 'weibo' || appId === 'wechat' || appId === 'x') {
      const prev = next.cursor[appId];
      next.cursor[appId] = {
        postIds: mergeUniqueIds(prev.postIds, patch.postIds),
        commentIds: mergeUniqueIds(prev.commentIds, patch.commentIds),
        likedPostIds: mergeUniqueIds(prev.likedPostIds, patch.likedPostIds),
      };
      if ((entry.count || 0) > 0) advancedAny = true;
    } else if (appId === 'facebook') {
      const prev = next.cursor.facebook;
      next.cursor.facebook = {
        postIds: mergeUniqueIds(prev.postIds, patch.postIds),
        commentIds: mergeUniqueIds(prev.commentIds, patch.commentIds),
        storyIds: mergeUniqueIds(prev.storyIds, patch.storyIds),
        reactedPostIds: mergeUniqueIds(prev.reactedPostIds, patch.reactedPostIds),
      };
      if ((entry.count || 0) > 0) advancedAny = true;
    } else if (appId === 'forum') {
      const prev = next.cursor.forum;
      next.cursor.forum = {
        postIds: mergeUniqueIds(prev.postIds, patch.postIds),
        commentIds: mergeUniqueIds(prev.commentIds, patch.commentIds),
      };
      if ((entry.count || 0) > 0) advancedAny = true;
    } else if (appId === 'live') {
      const prev = next.cursor.live;
      next.cursor.live = {
        eventIds: mergeUniqueIds(prev.eventIds, patch.eventIds),
      };
      if ((entry.count || 0) > 0) advancedAny = true;
    }
  }

  if (advancedAny || !selectedAppsOnly) {
    next.cursor.lastArchivedFloor = Math.max(next.cursor.lastArchivedFloor, clampFloor(currentStoryFloor, 0));
  }

  return next;
}

function stripAccidentalMarkdown(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/^#{1,6}[ \t]+/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/^[ \t]*---+[ \t]*$/gm, '')
    .trim();
}

function stripCodeFences(text) {
  const trimmed = String(text || '').trim();
  const fenceMatch = trimmed.match(/^```[\w-]*[ \t]*\n([\s\S]*?)\n?```$/);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

/**
 * Extracts `<notes_digest>...</notes_digest>` after stripping thinking/analysis blocks.
 * Splits leading `标题：...` line into `title`, remaining pure text into `content`.
 */
export function extractNotesDigestPayload(rawText, { fallbackFloorSpan = '本段剧情后' } = {}) {
  const source = typeof rawText === 'string' ? rawText : '';
  if (!source.trim()) {
    return { found: false, ok: false, title: '', content: '', error: '模型返回内容为空' };
  }

  const withoutThink = source.replace(THINK_STRIP_RE, '').trim();
  let body = '';
  let found = false;

  const matched = withoutThink.match(NOTES_DIGEST_BLOCK_RE);
  if (matched) {
    found = true;
    body = matched[1];
  } else {
    const openMatch = withoutThink.match(NOTES_DIGEST_OPEN_RE);
    if (openMatch) {
      found = true;
      body = openMatch[1];
    } else {
      body = stripCodeFences(withoutThink);
    }
  }

  const cleaned = stripAccidentalMarkdown(body);
  if (!cleaned) {
    return { found, ok: false, title: '', content: '', error: '未解析到有效的备忘录纪要正文' };
  }

  const lines = cleaned.split('\n');
  let title = '';
  let contentStartIdx = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const titleMatch = line.match(/^标题[:：]\s*(.+)$/);
    if (titleMatch) {
      title = cleanLine(titleMatch[1], 160);
      contentStartIdx = i + 1;
    }
    break;
  }

  const fallbackTitle = `${cleanLine(fallbackFloorSpan, 48) || '本段剧情后'} · 手机动态纪要`;
  const finalTitle = title || fallbackTitle;
  const content = cleanMultiline(lines.slice(contentStartIdx).join('\n'), 12000);

  if (!content) {
    return { found, ok: false, title: finalTitle, content: '', error: '备忘录正文为空' };
  }

  return {
    found,
    ok: true,
    title: finalTitle,
    content,
    error: null,
  };
}

/**
 * Builds the concise user trigger message for the `notes_digest` standalone preset pipeline.
 */
export function buildStandaloneNotesDigestTriggerPrompt({ floorSpanText = '', includedAppLabels = [] } = {}) {
  const appsText = Array.isArray(includedAppLabels) && includedAppLabels.length > 0
    ? includedAppLabels.join('、')
    : '已勾选应用';
  const spanLine = cleanLine(floorSpanText, 240) || '本段剧情间隙';
  return [
    {
      role: 'user',
      content: `请根据本段已采集的手机增量动态（涵盖应用：${appsText}；楼层位置：${spanLine}），按防天眼知情边界要求输出可编辑纯文本 <notes_digest> 备忘录纪要。`,
    },
  ];
}

function generateNoteId(now = Date.now()) {
  const ts = Math.max(1, Math.floor(Number(now) || Date.now())).toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `note_${ts}_${rand}`;
}

/**
 * Commits a newly generated note digest (`status: 'queued'`) and advances cursor for included apps.
 */
export function commitGeneratedNoteDigest(
  notesState,
  {
    title = '',
    content = '',
    floorStart = 0,
    floorEnd = 0,
    includedApps = [],
    rawDeltaSnapshot = '',
    deltaReport = null,
    currentStoryFloor = 0,
    now = Date.now(),
  } = {}
) {
  let next = deltaReport
    ? advanceNotesCursor(notesState, deltaReport, { selectedAppsOnly: true, currentStoryFloor })
    : normalizeNotesState(notesState);

  const safeNow = Math.max(1, Math.floor(Number(now) || Date.now()));
  const safeStart = clampFloor(floorStart, 0);
  const safeEnd = Math.max(safeStart, clampFloor(floorEnd, safeStart));
  const safeIncluded = Array.isArray(includedApps)
    ? [...new Set(includedApps.filter((a) => TRACKED_APP_ID_SET.has(a)))]
    : (Array.isArray(deltaReport?.includedApps) ? deltaReport.includedApps.slice() : []);

  const item = normalizeNoteItem({
    id: generateNoteId(safeNow),
    title: cleanLine(title, 160) || `${safeEnd > 0 ? `第 ${safeEnd} 楼后` : '开局期间'} · 手机动态纪要`,
    content: cleanMultiline(content, 12000),
    floorStart: safeStart,
    floorEnd: safeEnd,
    includedApps: safeIncluded,
    status: 'queued',
    targetStoryFloor: null,
    syncedAtFloor: null,
    rawDeltaSnapshot: typeof rawDeltaSnapshot === 'string' ? rawDeltaSnapshot : (deltaReport?.deltaText || ''),
    createdAt: safeNow,
    updatedAt: safeNow,
  });

  if (item) {
    next.items = [item, ...next.items].slice(0, MAX_NOTE_ITEMS);
    next.activeNoteId = item.id;
  }
  next.lastError = null;
  next.focusDraft = '';
  return { state: next, note: item ? deepClone(item) : null };
}

/**
 * Replaces an existing note's title & content in-place after "↻ 重新总结".
 */
export function replaceRegeneratedNoteDigest(notesState, { noteId, title, content, now = Date.now() } = {}) {
  const next = normalizeNotesState(notesState);
  const idx = next.items.findIndex((it) => it.id === noteId);
  if (idx < 0) return next;
  const safeNow = Math.max(1, Math.floor(Number(now) || Date.now()));
  const cur = next.items[idx];
  next.items[idx] = {
    ...cur,
    title: cleanLine(title, 160) || cur.title,
    content: cleanMultiline(content, 12000) || cur.content,
    updatedAt: safeNow,
  };
  next.lastError = null;
  return next;
}

/**
 * Creates an editable blank manual note (`status: 'queued'`) and selects it as activeNoteId.
 */
export function createManualBlankNote(
  notesState,
  { currentStoryFloor = 0, title = '', content = '', now = Date.now() } = {}
) {
  const next = normalizeNotesState(notesState);
  const safeNow = Math.max(1, Math.floor(Number(now) || Date.now()));
  const floor = clampFloor(currentStoryFloor, 0);
  const defaultTitle = floor > 0 ? `第 ${floor} 楼后 · 手写备忘录` : '新备忘录';

  const item = normalizeNoteItem({
    id: generateNoteId(safeNow),
    title: cleanLine(title, 160) || defaultTitle,
    content: cleanMultiline(content, 12000),
    floorStart: floor,
    floorEnd: floor,
    includedApps: [],
    status: 'queued',
    targetStoryFloor: null,
    syncedAtFloor: null,
    rawDeltaSnapshot: '',
    createdAt: safeNow,
    updatedAt: safeNow,
  });

  if (item) {
    next.items = [item, ...next.items].slice(0, MAX_NOTE_ITEMS);
    next.activeNoteId = item.id;
  }
  return { state: next, note: item ? deepClone(item) : null };
}

/**
 * Updates a note's title, content, and/or status.
 * Switching `status` to `'queued'` or `'hold'` clears floor bindings so even a synced note can be re-queued!
 */
export function updateNoteItemState(notesState, { noteId, title, content, status, now = Date.now() } = {}) {
  const next = normalizeNotesState(notesState);
  const idx = next.items.findIndex((it) => it.id === noteId);
  if (idx < 0) return next;
  const cur = next.items[idx];
  const updated = { ...cur };

  if (title !== undefined) {
    updated.title = cleanLine(title, 160);
  }
  if (content !== undefined) {
    updated.content = cleanMultiline(content, 12000);
  }
  if (status !== undefined && VALID_NOTE_STATUSES.has(status)) {
    updated.status = status;
    if (status === 'queued' || status === 'hold') {
      updated.targetStoryFloor = null;
      updated.syncedAtFloor = null;
    }
  }
  updated.updatedAt = Math.max(1, Math.floor(Number(now) || Date.now()));
  next.items[idx] = updated;
  return next;
}

/**
 * Deletes a note WITHOUT touching or rewinding `cursor` ("爽完即删不回滚").
 */
export function deleteNoteItemState(notesState, { noteId } = {}) {
  const next = normalizeNotesState(notesState);
  next.items = next.items.filter((it) => it.id !== noteId);
  if (next.activeNoteId === noteId) {
    next.activeNoteId = '';
  }
  return next;
}

export function setNotesFilterAppsState(notesState, selectedApps) {
  const next = normalizeNotesState(notesState);
  next.selectedDeltaApps = normalizeSelectedDeltaApps(selectedApps);
  return next;
}

export function setNotesPrefsState(
  notesState,
  { injectionMode, closeReminderEnabled, publicMemoryEnabled, publicMemoryNote, focusDraft, activeNoteId, lastError } = {}
) {
  const next = normalizeNotesState(notesState);
  if (injectionMode !== undefined && VALID_INJECTION_MODES.has(injectionMode)) {
    next.injectionMode = injectionMode;
  }
  if (closeReminderEnabled !== undefined) {
    next.closeReminderEnabled = Boolean(closeReminderEnabled);
  }
  if (publicMemoryEnabled !== undefined) {
    next.publicMemoryEnabled = Boolean(publicMemoryEnabled);
  }
  if (publicMemoryNote !== undefined) {
    next.publicMemoryNote = typeof publicMemoryNote === 'string'
      ? publicMemoryNote.replace(EXCLUDED_CHARS, '').replace(/\r\n?/g, '\n').slice(0, 4000)
      : '';
  }
  if (focusDraft !== undefined) {
    next.focusDraft = cleanLine(focusDraft, 300);
  }
  if (activeNoteId !== undefined) {
    const cleanId = cleanLine(activeNoteId, 96);
    next.activeNoteId = cleanId && (cleanId === PINNED_PUBLIC_MEMORY_NOTE_ID || next.items.some((it) => it.id === cleanId))
      ? cleanId
      : '';
  }
  if (lastError !== undefined) {
    next.lastError = typeof lastError === 'string' && lastError.trim() ? cleanLine(lastError, 320) : null;
  }
  return next;
}

const NON_STORY_GEN_TYPES = new Set(['quiet', 'impersonate', 'continue']);

/**
 * Locks `targetStoryFloor` on queued notes when a real main-story generation starts:
 * - Skips `dryRun === true` and background/non-turn types (`quiet`, `impersonate`, `continue`).
 * - `swipe` re-rolls `currentLastFloorIdx` in place (`target = currentLastFloorIdx`).
 * - Normal / regenerate generations produce a new AI floor at `currentLastFloorIdx + 1`.
 */
export function bindQueuedNotesOnGenerationStart(
  notesState,
  { currentLastFloorIdx = 0, generationType = 'normal', dryRun = false } = {}
) {
  const next = normalizeNotesState(notesState);
  if (dryRun === true) {
    return { state: next, changed: false };
  }
  const genType = String(generationType || 'normal').trim().toLowerCase();
  if (NON_STORY_GEN_TYPES.has(genType)) {
    return { state: next, changed: false };
  }
  const baseFloor = clampFloor(currentLastFloorIdx, 0);
  const target = genType === 'swipe' ? baseFloor : baseFloor + 1;
  let changed = false;
  next.items = next.items.map((item) => {
    if (item.status === 'queued' && item.targetStoryFloor === null) {
      changed = true;
      return { ...item, targetStoryFloor: target };
    }
    return item;
  });
  return { state: next, changed };
}

/**
 * Reconciles Swipe-safe floor binding lifecycle on story floor events:
 * - `message_deleted`: reverts synced notes whose `syncedAtFloor > lastIdx` back to `queued` (unlocked),
 *   and unlocks queued notes whose `targetStoryFloor > lastIdx`.
 * - `message_received`: locks `targetStoryFloor = lastIdx` on unlocked queued notes.
 * - Archival: transitions queued notes to `synced` ONLY when `lastIdx > targetStoryFloor`.
 */
export function reconcileNotesWithStoryFloor(notesState, { currentLastFloorIdx = 0, eventType = 'check' } = {}) {
  const next = normalizeNotesState(notesState);
  const lastIdx = clampFloor(currentLastFloorIdx, 0);
  let changed = false;

  next.items = next.items.map((item) => {
    let cur = item;

    if (eventType === 'message_deleted') {
      if (cur.status === 'synced' && cur.syncedAtFloor !== null && lastIdx < cur.syncedAtFloor) {
        changed = true;
        return {
          ...cur,
          status: 'queued',
          targetStoryFloor: null,
          syncedAtFloor: null,
        };
      }
      if (cur.status === 'queued' && cur.targetStoryFloor !== null && lastIdx < cur.targetStoryFloor) {
        changed = true;
        return {
          ...cur,
          targetStoryFloor: null,
        };
      }
      return cur;
    }

    if (eventType === 'message_received' && cur.status === 'queued' && cur.targetStoryFloor === null) {
      cur = { ...cur, targetStoryFloor: lastIdx };
      changed = true;
    }

    if (cur.status === 'queued' && cur.targetStoryFloor !== null && lastIdx > cur.targetStoryFloor) {
      changed = true;
      return {
        ...cur,
        status: 'synced',
        syncedAtFloor: cur.targetStoryFloor,
      };
    }

    return cur;
  });

  return { state: next, changed };
}

/**
 * Returns active `queued` notes eligible for main-chat prompt injection, sorted chronologically.
 * - Never injects into `quiet`, `impersonate`, or `continue` generations.
 * - Once `lastIdx === item.targetStoryFloor` (AI reply already landed on that floor),
 *   only re-injects when `generationType === 'swipe'` on that exact floor.
 */
export function getActiveQueuedNotesForInjection(
  notesState,
  { currentLastFloorIdx = 0, generationType = '' } = {}
) {
  const normalized = normalizeNotesState(notesState);
  const genType = String(generationType || '').trim().toLowerCase();
  if (NON_STORY_GEN_TYPES.has(genType)) {
    return [];
  }
  const lastIdx = clampFloor(currentLastFloorIdx, 0);
  return normalized.items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      if (item.status !== 'queued' || item.content.trim().length === 0) return false;
      if (item.targetStoryFloor === null) return true;
      if (lastIdx < item.targetStoryFloor) return true;
      if (lastIdx === item.targetStoryFloor) {
        return genType === 'swipe';
      }
      return false;
    })
    .sort((a, b) => (a.item.createdAt - b.item.createdAt) || (a.idx - b.idx))
    .map(({ item }) => item);
}

/**
 * Builds the exact anti-omniscience prompt block for `syncExtensionPrompt()` when `injectionMode === 'notes_curated'`.
 * Returns `''` when there are 0 eligible notes (zero tokens).
 */
export function buildCuratedNotesMainChatInjection(
  notesState,
  { currentLastFloorIdx = 0, charName = '角色', generationType = '' } = {}
) {
  const active = getActiveQueuedNotesForInjection(notesState, { currentLastFloorIdx, generationType });
  if (active.length === 0) return '';

  const safeChar = cleanLine(charName, 48) || '角色';
  const header = [
    '[赛博小手机 · 楼层间隙线上互动实况备忘录]',
    `以下为玩家在本轮正戏前通过手机产生的真实线上动态。请严格遵守每条动态括号内标注的【角色知情范围】：双方均知情的私聊与约定请在正戏中自然衔接；标注为“${safeChar} 不知情”的他人私聊或“匿名小号/私密锁推”的内容，严禁任何未获知情角色在正戏中开天眼知晓或点破！`,
  ].join('\n');

  const blocks = active.map((note, idx) => {
    const title = note.title || `备忘录 ${idx + 1}`;
    return `--- 备忘录 ${idx + 1}：${title} ---\n${note.content}`;
  });

  return `${header}\n\n${blocks.join('\n\n')}`;
}
