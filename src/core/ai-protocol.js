/**
 * 赛博小手机 (Cyber Phone) · AI 助手 (ChatGPT / Gemini) 纯数据协议与独立提示词构建层
 *
 * 支持双模式自由对话：
 *   - 'user' (A · 作为 User 聊)：作为 {{user}} 手机里安装的随身 AI 助手自然陪聊、写文案、出主意
 *   - 'meta' (B · Meta / 人设)：戏外创作者视角，结合剧情上下文聊走向、潜台词或生成/打磨 User 人设
 *
 * 安全铁律：纯状态与提示词构建，绝不读取、拼接或持久化任何 API 密钥。
 */

const MAX_AI_THREADS = 30;
const MAX_AI_MESSAGES_PER_THREAD = 80;
const MAX_AI_MESSAGE_CHARS = 8000;
const MAX_AI_TITLE_CHARS = 48;
const MAX_AI_ERROR_CHARS = 240;

const CONTROL_CHARS_REGEX = /[\x00-\x08\x0b-\x1f\x7f]/g;
const REASONING_BLOCK_REGEX =
  /<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi;
const PHONE_PROTOCOL_BLOCKS_REGEX =
  /<(cyber_phone_weibo|imessage-app|reddit_home|reddit_post|facebook|live-room|live_room|livestream|live-lobby|x-app|x_app|twitter|wechat-moments|moments|pyq|contacts-app|phone-contacts)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi;
const OPTIONAL_AI_ENVELOPE_REGEX =
  /^\s*<(ai-assistant|ai_assistant|ai-app|ai_response)\b[^>]*>([\s\S]*?)<\/\1[ \t]*>\s*$/i;

export const BUILTIN_AI_SKILLS = Object.freeze([
  Object.freeze({
    id: 'persona',
    trigger: '@写人设',
    label: '写人设',
    desc: '按酒馆可复制格式整理 User 人设卡',
    badge: '人设模板',
    modeHint: 'meta',
    placeholder: '补充你想要的身份/性格关键词，如：海外财阀大小姐，表面温顺实际腹黑…',
    promptContract: [
      '请严格按照以下结构化 Markdown 段落输出完整的酒馆 User 人设卡（可直接代入当前剧情）：',
      '### 1. 基础档案（姓名/年龄/公开身份/社会标签）',
      '### 2. 外貌与气质（视觉记忆点、穿搭风格、第一印象）',
      '### 3. 性格底色与反差（表面分寸 vs 私下真实面、情绪触发点）',
      '### 4. 与核心角色的关系锚点（张力来源、共同经历或暗线）',
      '### 5. 语言习惯与小动作（口头禅、微表情、生活小习惯）',
      '### 6. 一键复制版（末尾必须附一段完整的 ```markdown 代码块汇总，方便用户直接复制到 SillyTavern 的 User Persona 栏）',
    ].join('\n'),
  }),
  Object.freeze({
    id: 'reply',
    trigger: '@高情商回消息',
    label: '高情商回消息',
    desc: '给出 3 种不同拉扯风格的聊天短回复',
    badge: '3种风格',
    modeHint: 'user',
    placeholder: '贴上对方的话或说明你想怎么回…',
    promptContract: [
      '请严格给出 3 种不同拉扯温度的聊天短回复，每种风格均包含「可直接发送的原句（用行内代码或引用包裹）」与一句「效果点评」：',
      '1. **松弛顺水推舟型**（自然接话、留出余地、不显刻意）',
      '2. **轻微反将一军型**（带一点俏皮试探或反问，把球抛回给对方）',
      '3. **直球反差撩人型**（出其不意的克制直白，制造心跳停顿）',
      '末尾用一句话指出当前局势下最稳妥的推荐选项。',
    ].join('\n'),
  }),
  Object.freeze({
    id: 'pr',
    trigger: '@发疯公关稿',
    label: '发疯公关稿',
    desc: '生成官方严正声明或高赞茶言茶语回应文案',
    badge: '公关文案',
    modeHint: 'user',
    placeholder: '说明要回应的传闻/风波或发帖意图…',
    promptContract: [
      '请结合当前人物身份与所处圈层真实语境，输出以下两版可直接发布的公关/回应文案（带合适的话题标签）：',
      '### 版本 A · 官方严正声明体（专业克制、法务/公关既视感、四两拨千斤把焦点引回正事）',
      '### 版本 B · 本人高赞茶言茶语 / 轻幽默发疯体（活人感拉满、体面拆招让带节奏者无从下手）',
      '最后附 2 条适合放进评论区自带节奏的热评互动建议。',
    ].join('\n'),
  }),
  Object.freeze({
    id: 'subtext',
    trigger: '@剧情透视',
    label: '剧情透视',
    desc: '拆解角色潜台词与接下来 3 个剧情分支',
    badge: '潜台词',
    modeHint: 'meta',
    placeholder: '想分析哪段对话或当前局面？（可直接带上下文发送）',
    promptContract: [
      '请以资深编剧与心理洞察视角，严格按以下 3 个结构段落拆解当前局面：',
      '### 1. 表面行为 vs 真实潜台词（逐点拆解对方嘴上说的与心里真正想试探的）',
      '### 2. 当前关系温度与情感卡点（指出双方目前的拉扯重心与未挑明的张力）',
      '### 3. 接下来 3 个可玩剧情分支（分别给出「稳进升温线」「制造醋意/反转线」「借外部事件破冰线」的具体开场动作建议）',
    ].join('\n'),
  }),
  Object.freeze({
    id: 'naming',
    trigger: '@起名器',
    label: '起名器',
    desc: '按人设生成微博大小号 ID、签名与专属备注',
    badge: 'ID灵感',
    modeHint: 'user',
    placeholder: '描述人设气质或和对方的关系…',
    promptContract: [
      '请结合人设气质与关系氛围，严格按以下 4 组清单输出可直接抄作业的命名灵感（每组至少 3 个选项并附简短气质注解）：',
      '### 1. 微博实名大号昵称 & 简介',
      '### 2. 匿名吃瓜 / 锁推私密小号 ID & 简介',
      '### 3. 给核心角色的手机联系人 / 微信专属备注',
      '### 4. 情侣/双人超话或 CP 暗号缩写',
    ].join('\n'),
  }),
]);

/**
 * Detects an explicit or inline `@Skill` trigger from user input.
 * Returns `{ skill: matchedSkill || null, userQuery: cleanedTextWithoutTrigger }`.
 */
export function detectAiSkillFromText(text = '', explicitSkillId = '') {
  const raw = typeof text === 'string' ? text.trim() : '';
  const cleanId = typeof explicitSkillId === 'string' ? explicitSkillId.trim().toLowerCase() : '';

  if (cleanId) {
    const byId = BUILTIN_AI_SKILLS.find((s) => s.id === cleanId) || null;
    if (byId) {
      const stripped = raw.startsWith(byId.trigger)
        ? raw.slice(byId.trigger.length).trim()
        : raw.replace(byId.trigger, '').trim();
      return { skill: byId, userQuery: stripped };
    }
  }

  if (raw) {
    for (const skill of BUILTIN_AI_SKILLS) {
      const idx = raw.indexOf(skill.trigger);
      if (idx >= 0) {
        const before = raw.slice(0, idx);
        const after = raw.slice(idx + skill.trigger.length);
        const userQuery = `${before} ${after}`.replace(/\s+/g, ' ').trim();
        return { skill, userQuery };
      }
    }
  }

  return { skill: null, userQuery: raw };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeAiMode(mode, fallback = 'user') {
  if (mode === 'meta') return 'meta';
  if (mode === 'user') return 'user';
  return fallback === 'meta' ? 'meta' : 'user';
}

function normalizeAiBrand(brand) {
  return String(brand || '').trim().toLowerCase() === 'gemini' ? 'gemini' : 'chatgpt';
}

function cleanSingleLine(value, maxLen = 120, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  const cleaned = value.replace(CONTROL_CHARS_REGEX, '').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function cleanMessageContent(value, { stripReasoning = false, maxLen = MAX_AI_MESSAGE_CHARS } = {}) {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return '';
  }
  let text = value.replace(CONTROL_CHARS_REGEX, '').replace(/\r\n?/g, '\n');
  if (stripReasoning) {
    REASONING_BLOCK_REGEX.lastIndex = 0;
    text = text.replace(REASONING_BLOCK_REGEX, '');
    const envMatch = OPTIONAL_AI_ENVELOPE_REGEX.exec(text);
    if (envMatch) {
      text = envMatch[2];
    }
  }
  return text.trim().slice(0, maxLen);
}

function cleanStorySnippet(value, maxLen = 420) {
  if (typeof value !== 'string') return '';
  REASONING_BLOCK_REGEX.lastIndex = 0;
  PHONE_PROTOCOL_BLOCKS_REGEX.lastIndex = 0;
  return value
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(REASONING_BLOCK_REGEX, '')
    .replace(PHONE_PROTOCOL_BLOCKS_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function stableHash(input) {
  let hash = 2166136261;
  const str = String(input || '');
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function deriveThreadTitleFromText(content, fallback = '新对话') {
  const firstLine = String(content || '')
    .split('\n')
    .map((line) => line.replace(/^[#>*\-\d.\s]+/, '').trim())
    .find(Boolean);
  if (!firstLine) return fallback;
  const chars = Array.from(firstLine);
  if (chars.length <= 22) return chars.join('');
  return `${chars.slice(0, 22).join('')}…`;
}

function isDefaultUntouchedTitle(title) {
  const t = cleanSingleLine(title, MAX_AI_TITLE_CHARS, '');
  return !t || t === '新对话' || t === 'New chat' || t === '新建对话';
}

function normalizeTimestamp(ts, fallback) {
  const n = typeof ts === 'number' ? ts : Number(ts);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function normalizeAiMessage(rawMsg, idx, baseTs = 1700000000000) {
  if (!isPlainObject(rawMsg)) return null;
  const role = rawMsg.role === 'assistant' ? 'assistant' : rawMsg.role === 'user' ? 'user' : '';
  if (!role) return null;
  const content = cleanMessageContent(rawMsg.content ?? rawMsg.text, {
    stripReasoning: role === 'assistant',
  });
  if (!content) return null;
  const createdAt = normalizeTimestamp(rawMsg.createdAt, baseTs + idx);
  const id =
    cleanSingleLine(rawMsg.id, 80, '') ||
    `aim_${stableHash(`${role}|${createdAt}|${idx}|${content.slice(0, 40)}`)}`;
  return {
    id,
    role,
    content,
    createdAt,
  };
}

function normalizeAiThread(rawThread, idx, fallbackMode = 'user', baseTs = 1700000000000) {
  if (!isPlainObject(rawThread)) return null;
  const mode = normalizeAiMode(rawThread.mode, fallbackMode);
  const rawMessages = Array.isArray(rawThread.messages) ? rawThread.messages : [];
  const messages = [];
  const seenMsgIds = new Set();

  for (let i = 0; i < rawMessages.length; i += 1) {
    const norm = normalizeAiMessage(rawMessages[i], i, baseTs);
    if (!norm) continue;
    let finalId = norm.id;
    if (seenMsgIds.has(finalId)) {
      finalId = `${finalId}_${i}`;
    }
    seenMsgIds.add(finalId);
    messages.push({ ...norm, id: finalId });
  }

  const trimmedMessages =
    messages.length > MAX_AI_MESSAGES_PER_THREAD
      ? messages.slice(messages.length - MAX_AI_MESSAGES_PER_THREAD)
      : messages;

  const firstUser = trimmedMessages.find((m) => m.role === 'user');
  let title = cleanSingleLine(rawThread.title, MAX_AI_TITLE_CHARS, '');
  if (!title) {
    title = firstUser ? deriveThreadTitleFromText(firstUser.content, '新对话') : '新对话';
  }

  const lastMsgTs =
    trimmedMessages.length > 0 ? trimmedMessages[trimmedMessages.length - 1].createdAt : 0;
  const updatedAt = normalizeTimestamp(rawThread.updatedAt, lastMsgTs || baseTs + idx);
  const id =
    cleanSingleLine(rawThread.id, 80, '') ||
    `ait_${stableHash(`${mode}|${title}|${updatedAt}|${idx}`)}`;

  return {
    id,
    title,
    mode,
    updatedAt,
    messages: trimmedMessages,
  };
}

function cloneAiThread(thread) {
  return {
    id: thread.id,
    title: thread.title,
    mode: thread.mode,
    updatedAt: thread.updatedAt,
    messages: thread.messages.map((m) => ({ ...m })),
  };
}

/**
 * Creates a clean empty AI Assistant state matching the frozen schema.
 */
export function createFreshAiState() {
  return {
    mode: 'user',
    activeThreadId: '',
    lastError: null,
    threads: [],
  };
}

/**
 * Normalizes any raw/partial input into a valid `chatState.apps.ai` object.
 */
export function normalizeAiState(raw) {
  const unwrapped =
    isPlainObject(raw) && isPlainObject(raw.state) && Array.isArray(raw.state.threads)
      ? raw.state
      : isPlainObject(raw)
        ? raw
        : {};

  const mode = normalizeAiMode(unwrapped.mode, 'user');
  let lastError = null;
  if (typeof unwrapped.lastError === 'string') {
    const cleanedErr = cleanSingleLine(unwrapped.lastError, MAX_AI_ERROR_CHARS, '');
    lastError = cleanedErr || null;
  } else if (isPlainObject(unwrapped.lastError) && typeof unwrapped.lastError.message === 'string') {
    const cleanedErr = cleanSingleLine(unwrapped.lastError.message, MAX_AI_ERROR_CHARS, '');
    lastError = cleanedErr || null;
  }

  const rawThreads = Array.isArray(unwrapped.threads) ? unwrapped.threads : [];
  const threads = [];
  const seenThreadIds = new Set();
  for (let i = 0; i < rawThreads.length; i += 1) {
    const norm = normalizeAiThread(rawThreads[i], i, mode);
    if (!norm) continue;
    let finalId = norm.id;
    if (seenThreadIds.has(finalId)) {
      finalId = `${finalId}_${i}`;
    }
    seenThreadIds.add(finalId);
    threads.push({ ...norm, id: finalId });
    if (threads.length >= MAX_AI_THREADS) break;
  }

  const requestedActive = cleanSingleLine(unwrapped.activeThreadId, 80, '');
  const hasActive = requestedActive && threads.some((t) => t.id === requestedActive);
  const activeThreadId = hasActive ? requestedActive : threads[0]?.id || '';

  return {
    mode,
    activeThreadId,
    lastError,
    threads,
  };
}

/**
 * Creates a rich initial mock state for standalone preview & unit tests.
 */
export function createDefaultAiMockData(charName = '黎曜', userName = '夏知微') {
  const host = cleanSingleLine(charName, 36, '黎曜') || '黎曜';
  const player = cleanSingleLine(userName, 36, '夏知微') || '夏知微';
  return normalizeAiState({
    mode: 'user',
    activeThreadId: 'ai_thread_1',
    lastError: null,
    threads: [
      {
        id: 'ai_thread_1',
        title: '深夜收工后的回复措辞',
        mode: 'user',
        updatedAt: 1711203600000,
        messages: [
          {
            id: 'ai_msg_1',
            role: 'user',
            content: `${host}刚从米兰发来消息问我睡没睡，我想回得自然一点、别太明显暴露我在等他，给我两条灵感？`,
            createdAt: 1711203540000,
          },
          {
            id: 'ai_msg_2',
            role: 'assistant',
            content:
              '给你两条不同温度的回法，都很像刚放下剧本随手回的：\n\n1. **松弛顺水推舟型**\n`刚吹完头发准备关灯，米兰那边大秀散场了？`\n\n2. **轻微反将一军型**\n`本来快睡着了，被某人的跨国时差消息震醒。你那边才几点？`\n\n如果想留一点拉扯空间，选第一条最稳，既接住了话头，又把主动权轻轻抛回给他。',
            createdAt: 1711203600000,
          },
        ],
      },
      {
        id: 'ai_thread_2',
        title: `${player}的对手戏人设打磨`,
        mode: 'meta',
        updatedAt: 1711199200000,
        messages: [
          {
            id: 'ai_msg_3',
            role: 'user',
            content: `帮我提炼一段适合和${host}演对手戏的 User 人设简档，可直接复制到酒馆人设栏。`,
            createdAt: 1711199140000,
          },
          {
            id: 'ai_msg_4',
            role: 'assistant',
            content:
              `可以直接复制下面这段人设骨架：\n\n**姓名**：${player}\n**身份**：上升期青年演员，镜头前清冷克制，私下习惯熬夜看剧本、靠热芋泥续命。\n**与${host}张力点**：表面营业分寸感极佳，实则熟悉彼此所有小习惯与锁推暗语；嘴硬心软，越在意越爱用玩笑掩饰。`,
            createdAt: 1711199200000,
          },
        ],
      },
    ],
  });
}

/**
 * Pure mutator: creates a new empty conversation thread and makes it active.
 */
export function createAiThread(aiState, options = {}) {
  const next = normalizeAiState(aiState);
  const opts = isPlainObject(options) ? options : {};
  const now = normalizeTimestamp(opts.updatedAt ?? opts.now, Date.now());
  const threadMode = normalizeAiMode(opts.mode, next.mode);
  const title = cleanSingleLine(opts.title, MAX_AI_TITLE_CHARS, '新对话') || '新对话';
  const requestedId = cleanSingleLine(opts.id, 80, '');

  // If the current active thread is already completely empty and has the exact same mode (and no explicit id was requested),
  // reuse or refresh it cleanly only when requested? No — explicit `+ 新对话` should create a fresh thread if the current one has messages;
  // even if empty, creating a distinct id is predictable and testable.
  let id =
    requestedId ||
    `ait_${now.toString(36)}_${stableHash(`${threadMode}|${title}|${next.threads.length}|${now}`)}`;
  if (next.threads.some((t) => t.id === id)) {
    id = `${id}_${next.threads.length + 1}`;
  }

  const created = {
    id,
    title,
    mode: threadMode,
    updatedAt: now,
    messages: [],
  };

  next.threads = [created, ...next.threads].slice(0, MAX_AI_THREADS);
  next.activeThreadId = created.id;
  next.mode = threadMode;
  next.lastError = null;

  return {
    state: next,
    thread: cloneAiThread(created),
    threadId: created.id,
  };
}

/**
 * Pure mutator: selects an existing thread by id and syncs `state.mode` to that thread's mode.
 */
export function selectAiThread(aiState, target) {
  const next = normalizeAiState(aiState);
  const threadId =
    typeof target === 'string'
      ? cleanSingleLine(target, 80, '')
      : isPlainObject(target)
        ? cleanSingleLine(target.threadId || target.id, 80, '')
        : '';

  const found = threadId ? next.threads.find((t) => t.id === threadId) : null;
  if (!found) {
    return {
      state: next,
      thread: null,
      changed: false,
    };
  }

  next.activeThreadId = found.id;
  next.mode = found.mode;
  next.lastError = null;

  return {
    state: next,
    thread: cloneAiThread(found),
    changed: true,
  };
}

/**
 * Pure mutator: deletes a thread by id and falls back `activeThreadId` to the next newest thread.
 */
export function deleteAiThread(aiState, target) {
  const next = normalizeAiState(aiState);
  const threadId =
    typeof target === 'string'
      ? cleanSingleLine(target, 80, '')
      : isPlainObject(target)
        ? cleanSingleLine(target.threadId || target.id, 80, '')
        : '';

  if (!threadId) {
    return {
      state: next,
      deletedId: '',
      activeThreadId: next.activeThreadId,
    };
  }

  let deletedId = '';
  next.threads = next.threads.filter((t) => {
    if (t.id === threadId) {
      deletedId = t.id;
      return false;
    }
    return true;
  });

  if (!next.threads.some((t) => t.id === next.activeThreadId)) {
    next.activeThreadId = next.threads[0]?.id || '';
    if (next.threads[0]) {
      next.mode = next.threads[0].mode;
    }
  }
  next.lastError = null;

  return {
    state: next,
    deletedId,
    activeThreadId: next.activeThreadId,
  };
}

/**
 * Pure mutator: switches AI mode (`'user' | 'meta'`).
 * If the currently active thread is still empty (0 messages), updates its mode in place too.
 */
export function setAiModeState(aiState, modeInput) {
  const next = normalizeAiState(aiState);
  const rawMode = isPlainObject(modeInput) ? modeInput.mode : modeInput;
  const resolvedMode = normalizeAiMode(rawMode, next.mode);

  next.mode = resolvedMode;
  const active = next.threads.find((t) => t.id === next.activeThreadId);
  if (active && active.messages.length === 0) {
    active.mode = resolvedMode;
  }
  next.lastError = null;

  return {
    state: next,
    mode: resolvedMode,
  };
}

/**
 * Pure mutator: appends a user message to the specified (or active) thread,
 * auto-creating a thread if none exists and auto-deriving the thread title on the first turn.
 */
export function appendUserAiMessage(aiState, payload = {}) {
  let next = normalizeAiState(aiState);
  const opts = isPlainObject(payload) ? payload : {};
  const now = normalizeTimestamp(opts.createdAt ?? opts.now, Date.now());
  const content = cleanMessageContent(opts.content ?? opts.text, { stripReasoning: false });

  if (!content) {
    return {
      state: next,
      thread: null,
      threadId: next.activeThreadId,
      message: null,
      applied: false,
    };
  }

  const desiredMode =
    opts.mode === 'user' || opts.mode === 'meta' ? opts.mode : next.mode;
  const requestedThreadId = cleanSingleLine(opts.threadId, 80, '');

  let targetIdx = -1;
  if (requestedThreadId) {
    targetIdx = next.threads.findIndex((t) => t.id === requestedThreadId);
  }
  if (targetIdx === -1 && next.activeThreadId) {
    targetIdx = next.threads.findIndex((t) => t.id === next.activeThreadId);
  }

  if (targetIdx === -1) {
    const createdRes = createAiThread(next, {
      id: requestedThreadId || undefined,
      mode: desiredMode,
      title: deriveThreadTitleFromText(content, '新对话'),
      now,
    });
    next = createdRes.state;
    targetIdx = next.threads.findIndex((t) => t.id === createdRes.threadId);
  }

  const thread = next.threads[targetIdx];
  const hadUserMessage = thread.messages.some((m) => m.role === 'user');
  if (opts.mode === 'user' || opts.mode === 'meta') {
    thread.mode = opts.mode;
    next.mode = opts.mode;
  } else {
    next.mode = thread.mode;
  }

  if (!hadUserMessage && isDefaultUntouchedTitle(thread.title)) {
    thread.title = deriveThreadTitleFromText(content, '新对话');
  }

  const msgId =
    cleanSingleLine(opts.id, 80, '') ||
    `aim_u_${now.toString(36)}_${stableHash(`${thread.id}|${thread.messages.length}|${content.slice(0, 32)}`)}`;
  const message = {
    id: msgId,
    role: 'user',
    content,
    createdAt: now,
  };

  thread.messages = [...thread.messages, message].slice(-MAX_AI_MESSAGES_PER_THREAD);
  thread.updatedAt = now;
  next.lastError = null;
  next.activeThreadId = thread.id;

  // Float updated thread to top of history list
  if (targetIdx > 0) {
    next.threads.splice(targetIdx, 1);
    next.threads.unshift(thread);
  }

  return {
    state: next,
    thread: cloneAiThread(thread),
    threadId: thread.id,
    message: { ...message },
    applied: true,
  };
}

/**
 * Pure mutator: appends an assistant reply to the specified (or active) thread,
 * automatically stripping any `<think>...</think>` reasoning blocks.
 */
export function appendAssistantAiMessage(aiState, payload = {}) {
  let next = normalizeAiState(aiState);
  const opts = isPlainObject(payload) ? payload : {};
  const now = normalizeTimestamp(opts.createdAt ?? opts.now, Date.now());
  const content = cleanMessageContent(opts.content ?? opts.text, { stripReasoning: true });

  if (!content) {
    return {
      state: next,
      thread: null,
      threadId: next.activeThreadId,
      message: null,
      applied: false,
    };
  }

  const requestedThreadId = cleanSingleLine(opts.threadId, 80, '');
  let targetIdx = -1;
  if (requestedThreadId) {
    targetIdx = next.threads.findIndex((t) => t.id === requestedThreadId);
  }
  if (targetIdx === -1 && next.activeThreadId) {
    targetIdx = next.threads.findIndex((t) => t.id === next.activeThreadId);
  }
  if (targetIdx === -1) {
    const createdRes = createAiThread(next, {
      id: requestedThreadId || undefined,
      mode: next.mode,
      now,
    });
    next = createdRes.state;
    targetIdx = 0;
  }

  const thread = next.threads[targetIdx];
  const msgId =
    cleanSingleLine(opts.id, 80, '') ||
    `aim_a_${now.toString(36)}_${stableHash(`${thread.id}|${thread.messages.length}|${content.slice(0, 32)}`)}`;
  const message = {
    id: msgId,
    role: 'assistant',
    content,
    createdAt: now,
  };

  thread.messages = [...thread.messages, message].slice(-MAX_AI_MESSAGES_PER_THREAD);
  thread.updatedAt = now;
  next.lastError = null;

  return {
    state: next,
    thread: cloneAiThread(thread),
    threadId: thread.id,
    message: { ...message },
    applied: true,
  };
}

/**
 * Pure mutator: replaces the latest assistant message in the target thread (for `↻ 重新生成`).
 * If the thread does not yet end with an assistant message, appends the new assistant reply.
 */
export function replaceLastAssistantAiMessage(aiState, payload = {}) {
  const next = normalizeAiState(aiState);
  const opts = isPlainObject(payload) ? payload : {};
  const now = normalizeTimestamp(opts.createdAt ?? opts.now, Date.now());
  const content = cleanMessageContent(opts.content ?? opts.text, { stripReasoning: true });

  const requestedThreadId = cleanSingleLine(opts.threadId, 80, '') || next.activeThreadId;
  const thread = requestedThreadId ? next.threads.find((t) => t.id === requestedThreadId) : null;

  if (!thread) {
    return {
      state: next,
      thread: null,
      threadId: requestedThreadId,
      message: null,
      applied: false,
    };
  }

  if (!content) {
    return {
      state: next,
      thread: cloneAiThread(thread),
      threadId: thread.id,
      message: null,
      applied: false,
    };
  }

  let replaceIdx = -1;
  for (let i = thread.messages.length - 1; i >= 0; i -= 1) {
    if (thread.messages[i].role === 'assistant') {
      replaceIdx = i;
      break;
    }
    if (thread.messages[i].role === 'user') {
      break;
    }
  }

  const msgId =
    cleanSingleLine(opts.id, 80, '') ||
    `aim_a_${now.toString(36)}_${stableHash(`${thread.id}|regen|${content.slice(0, 32)}`)}`;
  const message = {
    id: msgId,
    role: 'assistant',
    content,
    createdAt: now,
  };

  if (replaceIdx >= 0) {
    thread.messages = [
      ...thread.messages.slice(0, replaceIdx),
      message,
      ...thread.messages.slice(replaceIdx + 1),
    ];
  } else {
    thread.messages = [...thread.messages, message].slice(-MAX_AI_MESSAGES_PER_THREAD);
  }
  thread.updatedAt = now;
  next.lastError = null;

  return {
    state: next,
    thread: cloneAiThread(thread),
    threadId: thread.id,
    message: { ...message },
    applied: true,
  };
}

/**
 * Pure mutator: sets or clears `aiState.lastError`.
 */
export function setAiLastError(aiState, errorInput = null) {
  const next = normalizeAiState(aiState);
  let errStr = '';
  if (typeof errorInput === 'string') {
    errStr = errorInput;
  } else if (errorInput instanceof Error) {
    errStr = errorInput.message;
  } else if (isPlainObject(errorInput)) {
    errStr = String(errorInput.error ?? errorInput.message ?? '');
  }
  const cleaned = cleanSingleLine(errStr, MAX_AI_ERROR_CHARS, '');
  next.lastError = cleaned || null;
  return {
    state: next,
    lastError: next.lastError,
  };
}

/**
 * Builds the standalone ordered prompt array `[{ role, content }, ...]` for ChatGPT / Gemini.
 * Naturally distinguishes `'user'` (in-phone companion AI for {{user}}) vs `'meta'` (out-of-story co-creator & persona helper).
 */
export function buildStandaloneAiPrompt({
  mode = 'user',
  brand = 'chatgpt',
  charName = '',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  phoneSummary = '',
  threadMessages = [],
  includeContext = true,
  worldbookText = '',
  skillId = '',
} = {}) {
  const resolvedMode = normalizeAiMode(mode, 'user');
  const resolvedBrand = normalizeAiBrand(brand);
  const brandLabel = resolvedBrand === 'gemini' ? 'Gemini' : 'ChatGPT';
  const player = cleanSingleLine(userName, 48, '玩家') || '玩家';
  const host = cleanSingleLine(charName, 48, '');
  const personaText = cleanMessageContent(userPersona, { maxLen: 1200 });
  const summaryText = cleanMessageContent(phoneSummary, { maxLen: 1400 });
  const wbText = cleanMessageContent(worldbookText, { maxLen: 2400 });

  const formattedRecent = Array.isArray(recentMessages)
    ? recentMessages
        .slice(-8)
        .map((m) => {
          if (!isPlainObject(m)) return '';
          const speaker = cleanSingleLine(
            m.name || (m.is_user ? player : host || '角色'),
            36,
            '对话'
          );
          const body = cleanStorySnippet(m.mes ?? m.content ?? m.text ?? '', 340);
          return body ? `${speaker}：${body}` : '';
        })
        .filter(Boolean)
        .join('\n')
    : '';

  const systemParts = [];
  if (resolvedMode === 'meta') {
    systemParts.push(
      `你是移动客户端里的 ${brandLabel}，当前处于「Meta / 人设（戏外创作者视角）」模式，正在与玩家直接对话。`,
      '你可以跳出第四面墙，像一位审美敏锐、懂互动张力的联合编剧与人设顾问一样自由交流：可以分析角色心理与潜台词、讨论自然的剧情走向，或根据当前世界观与对手戏帮玩家构思、润色可直接复制使用的 User 人设文案。',
      '保持自然灵动的现代 AI 助手对话质感，善用清晰的段落、列表或加粗重点，不要套用死板僵硬的固定表单，也绝不要输出任何 XML 数据块或小手机后台协议标签。'
    );
  } else {
    systemParts.push(
      `你是「${player}」随身智能手机里安装的 ${brandLabel} 应用（AI 助手客户端），正在手机屏幕上与「${player}」直接聊天。`,
      `请完全以真实、自然、贴心且聪明的现代 ${brandLabel} 手机客户端口吻回应「${player}」——无论是深夜陪聊、出主意、斟酌回消息的分寸、润色朋友圈/推文文案，还是解答日常好奇，都自然流畅地接话，不要强行端着架子或套用死板模板。`,
      '直接输出给用户看的自然回复正文（可使用简洁美观的段落、列表与加粗），绝不要输出任何 XML 数据块或小手机后台协议标签。'
    );
  }

  if (wbText) {
    systemParts.push(`【AI 助手挂载世界书参考】\n${wbText}`);
  }

  if (includeContext !== false) {
    const ctxBlocks = [];
    if (resolvedMode === 'meta') {
      ctxBlocks.push(`当前互动角色：${host || '未指定'}；玩家当前名称：${player}`);
    } else {
      ctxBlocks.push(`手机主人：${player}${host ? `（身边常有交集的人物：${host}）` : ''}`);
    }
    if (personaText) {
      ctxBlocks.push(`当前 User 人设背景：\n${personaText}`);
    }
    if (summaryText) {
      ctxBlocks.push(`手机近期社交动态摘要：\n${summaryText}`);
    }
    if (formattedRecent) {
      ctxBlocks.push(
        resolvedMode === 'meta'
          ? `近期正文剧情上下文：\n${formattedRecent}`
          : `手机主人近期经历的现实背景（仅在对方话题相关时自然意会，不必生硬复述）：\n${formattedRecent}`
      );
    }
    if (ctxBlocks.length > 0) {
      systemParts.push(`【可选参考上下文】\n${ctxBlocks.join('\n\n')}`);
    }
  }

  // Normalize conversation history turns; if regenerating (trailing assistant message(s) after the last user message),
  // trim trailing assistant turns so the prompt cleanly ends with the user's latest message.
  const validTurns = [];
  const rawTurns = Array.isArray(threadMessages) ? threadMessages : [];
  for (let i = 0; i < rawTurns.length; i += 1) {
    const norm = normalizeAiMessage(rawTurns[i], i);
    if (norm) {
      validTurns.push({ role: norm.role, content: norm.content });
    }
  }

  while (validTurns.length > 0 && validTurns[validTurns.length - 1].role === 'assistant') {
    validTurns.pop();
  }

  const boundedTurns = validTurns.slice(-16);
  if (boundedTurns.length === 0) {
    boundedTurns.push({
      role: 'user',
      content:
        resolvedMode === 'meta'
          ? `你好，请结合当前上下文帮我看看接下来的互动灵感或 User 人设建议。`
          : '你好！',
    });
  }

  const latestUserMsg = [...boundedTurns].reverse().find((t) => t.role === 'user');
  const detectedSkill = detectAiSkillFromText(latestUserMsg?.content || '', skillId);
  if (detectedSkill.skill) {
    systemParts.push(
      `【已启用内置技能：${detectedSkill.skill.trigger}（${detectedSkill.skill.label}）】\n`
      + `本次回复必须严格遵守以下结构化输出契约，完整呈现每一个要求段落（严禁输出 XML 或小手机后台协议标签）：\n`
      + `${detectedSkill.skill.promptContract}`
    );
  }

  return [{ role: 'system', content: systemParts.join('\n\n') }, ...boundedTurns];
}
