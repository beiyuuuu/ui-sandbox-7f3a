/**
 * 防天眼「线上公开近况」摘要。
 *
 * 只把 `{{char}}` 在现实里「合理能知道」的线上公开信息压缩成一小段文字，注入主对话：
 * - 绝不包含任何 XML / JSON 输出格式协议（主对话零协议污染）。
 * - weibo：公开热搜前 3 条 + 玩家大号 (main) 公开动态与大号互关变动；绝不包含 alt 匿名小号。
 * - wechat：仅 visibility !== 'private' 的非私密朋友圈。
 * - imessage：仅与当前 charName 直接对话的最近消息；绝不包含与其他联系人的私聊。
 * - x：仅公开热搜与 main 公开推文；绝不包含 priv 锁推小号。
 * - ai（ChatGPT / Gemini）：100% 私密，绝不注入。
 * - forum / facebook / live / contacts：不注入。
 * 若没有任何公开近况，返回空字符串（零 Token 浪费）。
 */

const DEFAULT_MAX_CHARS = 200;
const LINE_MAX_CHARS = 44;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function oneLine(value, maxLen = LINE_MAX_CHARS) {
  const text = String(value ?? '')
    .replace(/⟡[\s\S]*?⟡/g, '')
    .replace(/<[^>\n]{1,40}>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  return text.length > maxLen ? `${text.slice(0, Math.max(1, maxLen - 1))}…` : text;
}

function isInstalled(chatState, appId) {
  const installed = chatState?.desktop?.installedApps;
  if (!Array.isArray(installed)) return true;
  return installed.includes(appId);
}

function normName(value) {
  return String(value ?? '').trim().toLowerCase();
}

function buildWeiboLine(chatState, userName) {
  const weibo = chatState?.apps?.weibo;
  if (!isPlainObject(weibo)) return [];
  const lines = [];

  const hot = (Array.isArray(weibo.hotSearches) ? weibo.hotSearches : [])
    .map((item) => oneLine(item?.tag, 16).replace(/^#|#$/g, ''))
    .filter(Boolean)
    .slice(0, 3);
  if (hot.length > 0) {
    lines.push(`微博热搜：${hot.map((t) => `#${t}#`).join('、')}`);
  }

  const posts = Array.isArray(weibo.posts) ? weibo.posts : [];
  const mainPost = posts.find((p) => p && p.isPlayerPost === true && p.accountMode === 'main');
  if (mainPost) {
    const body = oneLine(mainPost.content, 24);
    if (body) lines.push(`${oneLine(userName, 8) || '玩家'}大号发博：「${body}」`);
  }

  const relationLog = String(weibo.recentRelationLog || '').trim();
  if (relationLog.startsWith('大号')) {
    lines.push(oneLine(`${oneLine(userName, 8) || '玩家'}${relationLog}`, 30));
  }
  return lines;
}

function buildWeChatLine(chatState) {
  const wechat = chatState?.apps?.wechat;
  const moments = Array.isArray(wechat?.moments) ? wechat.moments : [];
  const visible = moments.find((m) => m && m.visibility !== 'private');
  if (!visible) return [];
  const body = oneLine(visible.text, 24) || (Array.isArray(visible.images) && visible.images.length > 0 ? '[配图]' : '');
  if (!body) return [];
  return [`朋友圈：${oneLine(visible.authorName, 8) || '好友'}「${body}」`];
}

function buildIMessageLine(chatState, charName, userName) {
  const imessage = chatState?.apps?.imessage;
  const contacts = Array.isArray(imessage?.contacts) ? imessage.contacts : [];
  const target = normName(charName);
  if (!target) return [];
  const contact = contacts.find((c) => c && normName(c.name) === target);
  if (!contact) return [];
  const messages = (Array.isArray(contact.messages) ? contact.messages : []).filter(
    (m) => m && !m.pending && String(m.original || '').trim()
  );
  const last = messages[messages.length - 1];
  if (!last) return [];
  const speaker = last.side === 'me' ? (oneLine(userName, 8) || '玩家') : (oneLine(contact.name, 8) || '对方');
  const body = oneLine(last.original, 26);
  return body ? [`iMessage 最近：${speaker}说「${body}」`] : [];
}

function buildXLine(chatState, userName) {
  const x = chatState?.apps?.x;
  if (!isPlainObject(x)) return [];
  const lines = [];

  const trends = (Array.isArray(x.trends) ? x.trends : [])
    .map((t) => oneLine(t?.topic, 18))
    .filter(Boolean)
    .slice(0, 2);
  if (trends.length > 0) {
    lines.push(`X 热门：${trends.join('、')}`);
  }

  const posts = Array.isArray(x.posts) ? x.posts : [];
  const mainPost = posts.find(
    (p) => p && p.isPlayerPost === true && p.accountMode === 'main' && p.protected !== true
  );
  if (mainPost) {
    const body = oneLine(mainPost.text, 24);
    if (body) lines.push(`${oneLine(userName, 8) || '玩家'}在 X 发推：「${body}」`);
  }
  return lines;
}

/**
 * 构建注入主对话的防天眼公开近况摘要。返回字符串，无任何公开近况时返回 ''。
 */
export function buildPublicDigest(chatState, { charName = '', userName = '玩家', maxChars = DEFAULT_MAX_CHARS } = {}) {
  if (!isPlainObject(chatState)) return '';

  const candidates = [];
  if (isInstalled(chatState, 'weibo')) candidates.push(...buildWeiboLine(chatState, userName));
  if (isInstalled(chatState, 'wechat')) candidates.push(...buildWeChatLine(chatState));
  candidates.push(...buildIMessageLine(chatState, charName, userName));
  if (isInstalled(chatState, 'x')) candidates.push(...buildXLine(chatState, userName));

  const lines = candidates.filter(Boolean);
  if (lines.length === 0) return '';

  const hostLabel = oneLine(charName, 10) || '角色';
  const header = `[赛博小手机 · ${hostLabel} 已知的线上公开近况]`;
  const budget = Math.max(60, Number.isFinite(maxChars) ? maxChars : DEFAULT_MAX_CHARS);

  const kept = [];
  let total = header.length;
  for (const line of lines) {
    const cost = line.length + 3;
    if (total + cost > budget) {
      const remaining = budget - total - 3;
      if (remaining >= 14 && kept.length === 0) {
        kept.push(`${line.slice(0, remaining - 1)}…`);
      }
      break;
    }
    kept.push(line);
    total += cost;
  }
  if (kept.length === 0) return '';

  return [header, ...kept.map((line) => `- ${line}`)].join('\n');
}

/**
 * 通讯录熟人池摘要：供朋友圈 / 私信后台生成优先复用熟人，不凭空造过多新人物。
 */
export function buildContactsPoolSummary(contactsState, { maxPeople = 14 } = {}) {
  const items = Array.isArray(contactsState?.items) ? contactsState.items : [];
  if (items.length === 0) return '';
  const rows = items
    .slice(0, Math.max(1, maxPeople))
    .map((it) => {
      const name = oneLine(it?.name, 16);
      if (!name) return '';
      const meta = [oneLine(it?.relation, 14), oneLine(it?.company, 14)].filter(Boolean).join('·');
      const note = oneLine(it?.note, 24);
      return `- ${name}${meta ? `（${meta}）` : ''}${note ? `：${note}` : ''}`;
    })
    .filter(Boolean);
  if (rows.length === 0) return '';
  return [
    '[通讯录熟人池] 评论、点赞、私信与互动请优先使用下面这些已存在的熟人，不要凭空造过多新人物：',
    ...rows,
  ].join('\n');
}

/**
 * AI 助手「带入上下文」用的手机近况摘要（玩家自己的手机，AI 对话 100% 私密，因此包含大小号）。
 */
export function buildAiPhoneSummary(chatState, { userName = '玩家', maxChars = 520 } = {}) {
  if (!isPlainObject(chatState)) return '';
  const player = oneLine(userName, 10) || '玩家';
  const lines = [];

  const weibo = chatState?.apps?.weibo;
  if (isPlainObject(weibo)) {
    const hot = (Array.isArray(weibo.hotSearches) ? weibo.hotSearches : [])
      .map((item) => oneLine(item?.tag, 18).replace(/^#|#$/g, ''))
      .filter(Boolean)
      .slice(0, 4);
    if (hot.length > 0) lines.push(`微博热搜：${hot.map((t) => `#${t}#`).join('、')}`);
    const myPosts = (Array.isArray(weibo.posts) ? weibo.posts : [])
      .filter((p) => p && p.isPlayerPost === true)
      .slice(0, 2)
      .map((p) => `${p.accountMode === 'alt' ? '小号' : '大号'}「${oneLine(p.content, 26)}」`);
    if (myPosts.length > 0) lines.push(`${player}最近发的微博：${myPosts.join('；')}`);
    if (weibo.lastSummary) lines.push(`舆论摘要：${oneLine(weibo.lastSummary, 60)}`);
  }

  const moments = Array.isArray(chatState?.apps?.wechat?.moments) ? chatState.apps.wechat.moments : [];
  if (moments.length > 0) {
    const m = moments[0];
    lines.push(`朋友圈最新：${oneLine(m?.authorName, 8) || '好友'}「${oneLine(m?.text, 28)}」`);
  }

  const imContacts = Array.isArray(chatState?.apps?.imessage?.contacts) ? chatState.apps.imessage.contacts : [];
  const recentChats = imContacts
    .filter((c) => c && Array.isArray(c.messages) && c.messages.length > 0)
    .slice(0, 2)
    .map((c) => {
      const last = c.messages[c.messages.length - 1];
      return `${oneLine(c.name, 8)}：${oneLine(last?.original, 24)}`;
    });
  if (recentChats.length > 0) lines.push(`iMessage 近期会话：${recentChats.join('；')}`);

  const xState = chatState?.apps?.x;
  if (isPlainObject(xState)) {
    const trends = (Array.isArray(xState.trends) ? xState.trends : [])
      .map((t) => oneLine(t?.topic, 18))
      .filter(Boolean)
      .slice(0, 3);
    if (trends.length > 0) lines.push(`X 热门：${trends.join('、')}`);
  }

  if (lines.length === 0) return '';
  let out = '';
  for (const line of lines) {
    const next = out ? `${out}\n- ${line}` : `- ${line}`;
    if (next.length > maxChars) break;
    out = next;
  }
  return out;
}
