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
const MAX_AI_SKILLS = 40;
const MAX_AI_DOSSIER_CHARS = 5200;
export const MAX_AI_IMAGES_PER_MESSAGE = 4;
const MAX_AI_IMAGE_DATA_URL_LEN = 8000000;
const MAX_AI_IMAGE_HTTP_URL_LEN = 2048;

export function sanitizeAiImageUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/[\x00-\x1f"'<>()\\]/.test(trimmed)) return '';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:image/svg')) {
    return '';
  }
  if (/^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/.test(trimmed)) {
    if (trimmed.includes('..') || trimmed.length > 1024) return '';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  if (/^https?:\/\/[^\s"'<>`()\\]+$/i.test(trimmed)) {
    return trimmed.length <= MAX_AI_IMAGE_HTTP_URL_LEN ? trimmed : '';
  }
  const dataMatch = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (dataMatch) {
    const fmt = dataMatch[1].toLowerCase() === 'jpg' ? 'jpeg' : dataMatch[1].toLowerCase();
    const cleanData = `data:image/${fmt};base64,${dataMatch[2].replace(/\s+/g, '')}`;
    return cleanData.length <= MAX_AI_IMAGE_DATA_URL_LEN ? cleanData : '';
  }
  return '';
}

export function sanitizeAiImagesList(raw) {
  const list = Array.isArray(raw) ? raw : (raw ? [raw] : []);
  const out = [];
  for (const item of list) {
    const clean = sanitizeAiImageUrl(item);
    if (clean && !out.includes(clean)) {
      out.push(clean);
      if (out.length >= MAX_AI_IMAGES_PER_MESSAGE) break;
    }
  }
  return out;
}

export const AI_SKILLS_EXPORT_FORMAT = 'st-cyber-phone-ai-skills-v1';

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
 * Creates a deep-cloned mutable copy of the 5 factory default AI skills.
 */
export function createDefaultAiSkills() {
  return BUILTIN_AI_SKILLS.map((skill) => ({ ...skill }));
}

export function normalizeAiSkillRecord(raw, idx = 0) {
  if (!isPlainObject(raw)) return null;
  const rawLabel = cleanSingleLine(raw.label ?? raw.name ?? raw.title ?? '', 28, '');
  let trigger = cleanSingleLine(raw.trigger ?? (rawLabel ? `@${rawLabel}` : ''), 32, '')
    .replace(/\s+/g, '');
  if (!trigger) return null;
  if (!trigger.startsWith('@')) trigger = `@${trigger}`;
  if (trigger.length < 2) return null;

  const label = rawLabel || trigger.slice(1);
  const promptContract = cleanMessageContent(
    raw.promptContract ?? raw.template ?? raw.prompt ?? raw.content ?? '',
    { stripReasoning: false, maxLen: 4000 }
  );
  if (!promptContract) return null;

  const desc = cleanSingleLine(raw.desc ?? raw.description ?? '', 80, '自定义结构化输出技能');
  const badge = cleanSingleLine(raw.badge ?? raw.tag ?? '', 16, '自定义');
  const rawMode = String(raw.modeHint ?? raw.mode ?? 'user').trim().toLowerCase();
  const modeHint = rawMode === 'meta' ? 'meta' : (rawMode === 'both' || rawMode === 'all' ? 'both' : 'user');
  const placeholder = cleanSingleLine(
    raw.placeholder ?? '',
    100,
    '输入补充要求，或直接粘贴需要处理的内容…'
  );
  const rawId = cleanSingleLine(raw.id ?? '', 48, '').replace(/[^a-zA-Z0-9_-]/g, '');
  const id = rawId || `skill_${stableHash(`${trigger}|${idx}`)}`;

  return {
    id,
    trigger,
    label,
    desc,
    badge,
    modeHint,
    placeholder,
    promptContract,
  };
}

/**
 * Normalizes a persisted skills array.
 * - `undefined` / `null` (legacy prefs without `aiSkills`) -> returns the 5 built-in default skills.
 * - Explicit `[]` (user deleted all skills) -> preserves `[]`.
 */
export function normalizeAiSkillsList(rawList) {
  if (!Array.isArray(rawList)) {
    return createDefaultAiSkills();
  }
  const result = [];
  const seenIds = new Set();
  const seenTriggers = new Set();
  for (let i = 0; i < rawList.length && result.length < MAX_AI_SKILLS; i += 1) {
    const norm = normalizeAiSkillRecord(rawList[i], i);
    if (!norm) continue;
    const triggerKey = norm.trigger.toLowerCase();
    if (seenTriggers.has(triggerKey)) continue;
    let finalId = norm.id;
    if (seenIds.has(finalId)) {
      finalId = `${finalId}_${i}`;
    }
    seenIds.add(finalId);
    seenTriggers.add(triggerKey);
    result.push({ ...norm, id: finalId });
  }
  return result;
}

export function upsertAiSkill(skillsList, skillInput) {
  const current = normalizeAiSkillsList(skillsList);
  const norm = normalizeAiSkillRecord(skillInput, current.length);
  if (!norm) {
    return {
      ok: false,
      skills: current,
      skill: null,
      error: '请填写有效的技能触发词（如 @回消息）与技能提示词模板内容',
    };
  }
  const next = current.slice();
  const existingIdx = next.findIndex(
    (s) => s.id === norm.id || s.trigger.toLowerCase() === norm.trigger.toLowerCase()
  );
  if (existingIdx >= 0) {
    const preservedId = next[existingIdx].id;
    const updated = { ...norm, id: preservedId };
    next[existingIdx] = updated;
    return { ok: true, skills: next, skill: updated, created: false, error: null };
  }
  if (next.length >= MAX_AI_SKILLS) {
    return {
      ok: false,
      skills: current,
      skill: null,
      error: `最多可保存 ${MAX_AI_SKILLS} 个技能，请先删除不常用的技能`,
    };
  }
  next.push(norm);
  return { ok: true, skills: next, skill: norm, created: true, error: null };
}

export function deleteAiSkill(skillsList, targetId) {
  const current = normalizeAiSkillsList(skillsList);
  const cleanId = cleanSingleLine(
    isPlainObject(targetId) ? (targetId.skillId || targetId.id) : targetId,
    48,
    ''
  );
  if (!cleanId) return { ok: false, skills: current, deletedId: '' };
  let deletedId = '';
  const next = current.filter((s) => {
    if (s.id === cleanId) {
      deletedId = s.id;
      return false;
    }
    return true;
  });
  return { ok: Boolean(deletedId), skills: next, deletedId };
}

export function exportAiSkillsJson(skillsList) {
  const skills = normalizeAiSkillsList(skillsList);
  const payload = {
    format: AI_SKILLS_EXPORT_FORMAT,
    _guide: '可按下方 skills 数组格式修改或新增自定义 @技能，保存后在 AI 助手「@ 技能 → 管理 / 导入 JSON」上传；同 id 或同 trigger 会自动覆盖更新。modeHint 可填 "user"、"meta" 或 "both"。',
    exportedAt: new Date().toISOString(),
    skills,
  };
  return {
    fileName: 'cyberphone_ai_skills_template.json',
    count: skills.length,
    jsonText: JSON.stringify(payload, null, 2),
  };
}

export function parseAiSkillsJson(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, skills: [], error: '技能 JSON 文件内容为空' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      skills: [],
      error: `技能 JSON 解析失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }

  let rawItems = [];
  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (isPlainObject(parsed) && Array.isArray(parsed.skills)) {
    rawItems = parsed.skills;
  } else if (isPlainObject(parsed) && (parsed.trigger || parsed.label || parsed.promptContract || parsed.template)) {
    rawItems = [parsed];
  } else {
    return {
      ok: false,
      skills: [],
      error: '未识别到有效的技能 JSON 结构（需包含 skills 数组，或单个含 trigger + promptContract 的技能对象）',
    };
  }

  const valid = [];
  for (let i = 0; i < rawItems.length && valid.length < MAX_AI_SKILLS; i += 1) {
    const norm = normalizeAiSkillRecord(rawItems[i], i);
    if (norm) valid.push(norm);
  }
  if (valid.length === 0) {
    return {
      ok: false,
      skills: [],
      error: 'JSON 中没有找到合法的技能条目（每项需包含 trigger 触发词与 promptContract 提示词模板）',
    };
  }
  return { ok: true, skills: valid, error: null };
}

export function mergeImportedAiSkills(currentSkills, jsonText) {
  const base = normalizeAiSkillsList(currentSkills);
  const parsed = parseAiSkillsJson(jsonText);
  if (!parsed.ok) {
    return { ok: false, skills: base, importedCount: 0, error: parsed.error };
  }
  let next = base.slice();
  let added = 0;
  let updated = 0;
  for (const incoming of parsed.skills) {
    const idx = next.findIndex(
      (s) => s.id === incoming.id || s.trigger.toLowerCase() === incoming.trigger.toLowerCase()
    );
    if (idx >= 0) {
      next[idx] = { ...incoming, id: next[idx].id };
      updated += 1;
    } else if (next.length < MAX_AI_SKILLS) {
      next.push(incoming);
      added += 1;
    }
  }
  return {
    ok: true,
    skills: next,
    importedCount: added + updated,
    addedCount: added,
    updatedCount: updated,
    error: null,
  };
}

/**
 * Detects an explicit or inline `@Skill` trigger from user input.
 * Returns `{ skill: matchedSkill || null, userQuery: cleanedTextWithoutTrigger }`.
 */
export function detectAiSkillFromText(text = '', explicitSkillId = '', skills = null) {
  const activeSkills = Array.isArray(skills) ? skills : BUILTIN_AI_SKILLS;
  const raw = typeof text === 'string' ? text.trim() : '';
  const cleanId = typeof explicitSkillId === 'string' ? explicitSkillId.trim().toLowerCase() : '';

  if (cleanId) {
    const byId = activeSkills.find((s) => String(s?.id || '').toLowerCase() === cleanId) || null;
    if (byId) {
      const stripped = raw.startsWith(byId.trigger)
        ? raw.slice(byId.trigger.length).trim()
        : raw.replace(byId.trigger, '').trim();
      return { skill: byId, userQuery: stripped };
    }
  }

  if (raw) {
    for (const skill of activeSkills) {
      if (!skill || !skill.trigger) continue;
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
    .replace(/<bbi_image\b[^>]*\/\s*>/gi, '')
    .replace(/<bbi_image\b[^>]*>[\s\S]*?(?:<\/bbi_image[ \t]*>|$)/gi, '')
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
  const images = role === 'user'
    ? sanitizeAiImagesList(rawMsg.images ?? (rawMsg.imageUrl ? [rawMsg.imageUrl] : []))
    : [];
  const rawCleaned = cleanMessageContent(rawMsg.content ?? rawMsg.text, {
    stripReasoning: role === 'assistant',
  });
  const content = rawCleaned || (images.length > 0 ? '[发送了图片]' : '');
  if (!content) return null;
  const createdAt = normalizeTimestamp(rawMsg.createdAt, baseTs + idx);
  const id =
    cleanSingleLine(rawMsg.id, 80, '') ||
    `aim_${stableHash(`${role}|${createdAt}|${idx}|${content.slice(0, 40)}|${images[0]?.slice(-24) || ''}`)}`;
  return {
    id,
    role,
    content,
    ...(images.length > 0 ? { images } : {}),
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
    messages: thread.messages.map((m) => ({
      ...m,
      ...(Array.isArray(m.images) && m.images.length > 0 ? { images: m.images.slice() } : {}),
    })),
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
    publicDossier: {
      text: '',
      updatedAt: 0,
    },
    threads: [],
  };
}

/**
 * Cleans and wraps a distilled AI Public Common-Sense Dossier (`{{cp_ai_public_dossier}}`).
 */
export function cleanDistilledPublicDossier(rawText = '') {
  if (typeof rawText !== 'string' || !rawText.trim()) return '';
  let text = cleanMessageContent(rawText, { stripReasoning: true, maxLen: MAX_AI_DOSSIER_CHARS });
  PHONE_PROTOCOL_BLOCKS_REGEX.lastIndex = 0;
  text = text.replace(PHONE_PROTOCOL_BLOCKS_REGEX, '').trim();
  const innerMatch = /<world_public_commonsense\b[^>]*>([\s\S]*?)<\/world_public_commonsense>/i.exec(text);
  if (innerMatch) {
    text = innerMatch[1].trim();
  }
  text = text
    .replace(/^```(?:markdown|text|xml)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!text) return '';
  if (!text.startsWith('[当前世界观与公众人物公开百科常识') && !text.startsWith('[世界公共常识')) {
    text = `[当前世界观与公众人物公开百科常识（仅限公开可查信息）]\n${text}`;
  }
  return `<world_public_commonsense>\n${text.slice(0, MAX_AI_DOSSIER_CHARS)}\n</world_public_commonsense>`;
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

  const rawDossier = isPlainObject(unwrapped.publicDossier) ? unwrapped.publicDossier : {};
  const rawDossierText = typeof rawDossier.text === 'string' ? rawDossier.text.trim() : '';
  const normalizedDossierText = rawDossierText
    ? (rawDossierText.startsWith('<world_public_commonsense>')
        ? cleanMessageContent(rawDossierText, { stripReasoning: true, maxLen: MAX_AI_DOSSIER_CHARS + 120 })
        : cleanDistilledPublicDossier(rawDossierText))
    : '';
  const publicDossier = {
    text: normalizedDossierText,
    updatedAt: normalizedDossierText ? normalizeTimestamp(rawDossier.updatedAt, 0) : 0,
  };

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
    publicDossier,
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
  const images = sanitizeAiImagesList(opts.images ?? (opts.imageUrl ? [opts.imageUrl] : []));
  const rawContent = cleanMessageContent(opts.content ?? opts.text, { stripReasoning: false });
  const content = rawContent || (images.length > 0 ? '[发送了图片]' : '');

  if (!content) {
    return {
      state: next,
      thread: null,
      threadId: next.activeThreadId,
      message: null,
      applied: false,
    };
  }

  const fallbackTitle = images.length > 0 ? '图片识图对话' : '新对话';
  const derivedTitle = deriveThreadTitleFromText(rawContent, fallbackTitle);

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
      title: derivedTitle,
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
    thread.title = derivedTitle;
  }

  const msgId =
    cleanSingleLine(opts.id, 80, '') ||
    `aim_u_${now.toString(36)}_${stableHash(`${thread.id}|${thread.messages.length}|${content.slice(0, 32)}|${images[0]?.slice(-24) || ''}`)}`;
  const message = {
    id: msgId,
    role: 'user',
    content,
    ...(images.length > 0 ? { images } : {}),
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
    if (targetIdx === -1) {
      return {
        state: next,
        thread: null,
        threadId: requestedThreadId,
        message: null,
        applied: false,
        missingThread: true,
      };
    }
  } else if (next.activeThreadId) {
    targetIdx = next.threads.findIndex((t) => t.id === next.activeThreadId);
  }
  if (targetIdx === -1) {
    const createdRes = createAiThread(next, {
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

  const explicitThreadId = cleanSingleLine(opts.threadId, 80, '');
  const requestedThreadId = explicitThreadId || next.activeThreadId;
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
 * Pure mutator: updates cached `aiState.publicDossier`.
 */
export function setAiPublicDossier(aiState, payload = {}) {
  const next = normalizeAiState(aiState);
  const opts = isPlainObject(payload) ? payload : {};
  const text = cleanDistilledPublicDossier(opts.text ?? '');
  next.publicDossier = {
    text,
    updatedAt: text ? normalizeTimestamp(opts.updatedAt ?? opts.now, Date.now()) : 0,
  };
  return {
    state: next,
    publicDossier: { ...next.publicDossier },
  };
}

/**
 * Pure mutator: ensures the active thread is in `user` mode (for cross-app "转发给 AI 助手").
 * Keeps the active thread if already in `user` mode; otherwise selects the most recent `user` thread
 * or creates a fresh `user` thread.
 */
export function ensureAiUserThread(aiState, options = {}) {
  const next = normalizeAiState(aiState);
  const active = next.threads.find((t) => t.id === next.activeThreadId) || null;
  if (active && active.mode === 'user') {
    next.mode = 'user';
    next.lastError = null;
    return {
      state: next,
      thread: cloneAiThread(active),
      threadId: active.id,
    };
  }
  const recentUserThread = next.threads.find((t) => t.mode === 'user') || null;
  if (recentUserThread) {
    next.activeThreadId = recentUserThread.id;
    next.mode = 'user';
    next.lastError = null;
    return {
      state: next,
      thread: cloneAiThread(recentUserThread),
      threadId: recentUserThread.id,
    };
  }
  return createAiThread(next, { mode: 'user', now: options?.now });
}

/**
 * Builds the concise single `role: 'user'` trigger message for the `ai_dossier`
 * preset pipeline (`distillAiPublicDossierIfNeeded` & Prompt Inspector `distill_dossier`).
 */
export function buildStandaloneAiDossierTriggerPrompt({
  weiboHotSearches = [],
  xTrends = [],
} = {}) {
  const publicBuzz = [];
  if (Array.isArray(weiboHotSearches)) {
    const wbTags = weiboHotSearches
      .map((item) => cleanSingleLine(typeof item === 'string' ? item : (item?.tag || item?.title || ''), 60, ''))
      .filter(Boolean)
      .slice(0, 8);
    if (wbTags.length > 0) {
      publicBuzz.push(`- 微博公开热搜：${wbTags.join(' / ')}`);
    }
  }
  if (Array.isArray(xTrends)) {
    const trendTags = xTrends
      .map((item) => cleanSingleLine(typeof item === 'string' ? item : (item?.topic || item?.tag || item?.title || ''), 60, ''))
      .filter(Boolean)
      .slice(0, 8);
    if (trendTags.length > 0) {
      publicBuzz.push(`- X 公开趋势：${trendTags.join(' / ')}`);
    }
  }

  const lines = [];
  if (publicBuzz.length > 0) {
    lines.push('【当前公开社媒热搜/趋势参考】');
    lines.push(...publicBuzz);
    lines.push('');
  }
  lines.push('请基于上方全部设定、故事梗概与近期正文进展，立即执行公私分拣并输出最新的《AI 所知公共常识档案》。');

  return [
    {
      role: 'user',
      content: lines.join('\n'),
    },
  ];
}

/**
 * Builds a single-turn lightweight prompt to distill `<world_public_commonsense>`
 * strictly stripped of all private character secrets, crushes, traumas, and hidden plots.
 */
export function buildAiPublicDossierDistillPrompt({
  charName = '',
  charDescription = '',
  charPersonality = '',
  scenario = '',
  hostWorldbookText = '',
} = {}) {
  const host = cleanSingleLine(charName, 48, '');
  const desc = cleanMessageContent(charDescription, { maxLen: 4500 });
  const pers = cleanMessageContent(charPersonality, { maxLen: 1500 });
  const scen = cleanMessageContent(scenario, { maxLen: 2000 });
  const wb = cleanMessageContent(hostWorldbookText, { maxLen: 9000 });

  const rawBlocks = [];
  if (host) rawBlocks.push(`角色名：${host}`);
  if (desc) rawBlocks.push(`【角色描述原文】\n${desc}`);
  if (pers) rawBlocks.push(`【角色表层特征参考】\n${pers}`);
  if (scen) rawBlocks.push(`【开局场景参考】\n${scen}`);
  if (wb) rawBlocks.push(`【世界书设定原文】\n${wb}`);

  if (rawBlocks.length === 0 || (!desc && !scen && !wb)) {
    return null;
  }

  return [
    {
      role: 'system',
      content: [
        '你是一个严格的「世界观公共百科脱敏蒸馏器」。你的任务是从下方原始角色卡与世界书设定中，提取出一份供剧内通用 AI 搜索引擎/随身助手查阅的《AI 所知公共常识档案》。',
        '',
        '【只允许保留的内容（公开互联网 / 公共百科可查）】',
        '1. 世界观时代背景、科技/魔法/社会运行基本法则；',
        '2. 国家、城市、地理地标与公开历史常识；',
        '3. 公开机构、学府、集团/财阀/组织名称及其对外公开业务；',
        '4. 公众人物或高知名度角色在互联网、新闻或公共百科上可查到的「公开姓名、公开头衔、职业身份与大众表层风评」（若角色只是无公开百科词条的普通素人，仅概括其所在公开机构，不为其编造名人词条）。',
        '',
        '【严禁包含的机密红线（必须 100% 物理剔除）】',
        '- 严禁包含任何角色的私密性格弱点、反差隐私、隐藏马甲/卧底/双重身份；',
        '- 严禁包含任何暗恋、好感箭头、吃醋心理、情感执念或未公开的私人关系（包括与玩家的私下关系、婚约内幕、过往私密纠葛）；',
        '- 严禁包含内心创伤、童年阴影、秘密病史、幕后阴谋、犯罪暗线或正文尚未公开的私密事件；',
        '- 严禁保留任何写作字数要求、状态栏指令或元提示词。',
        '',
        '【输出格式要求】',
        '直接输出客观精炼的分点纯文本档案（300～900 字，使用简洁的 `- ` 列表，不要寒暄，不要解释脱敏过程，不要使用 `|...|` 表格）。',
      ].join('\n'),
    },
    {
      role: 'user',
      content: `请对以下原始设定执行脱敏蒸馏，只输出公开百科可查的公共常识档案：\n\n${rawBlocks.join('\n\n')}`,
    },
  ];
}

/**
 * Builds the standalone ordered prompt array `[{ role, content }, ...]` for ChatGPT / Gemini.
 * - `'user'` mode: STRICT physical isolation — never accepts `phoneSummary`, `recentMessages`, `charName`, or `hostWorldbook`.
 *   Emits only concise client brand identity + optional matched `@技能` contract (all persona/dossier/memory rules live in `ai_user` preset).
 * - `'meta'` mode: Out-of-story co-writer & persona consultant; includes optional `phoneSummary` when `includeContext !== false`.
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
  skills = null,
} = {}) {
  const resolvedMode = normalizeAiMode(mode, 'user');
  const resolvedBrand = normalizeAiBrand(brand);
  const brandLabel = resolvedBrand === 'gemini' ? 'Gemini' : 'ChatGPT';
  const player = cleanSingleLine(userName, 48, '玩家') || '玩家';
  const host = cleanSingleLine(charName, 48, '');
  const personaText = cleanMessageContent(userPersona, { maxLen: 1200 });
  const wbText = cleanMessageContent(worldbookText, { maxLen: 2400 });

  const systemParts = [
    `[当前客户端界面品牌：${brandLabel} ｜ 会话模式：${resolvedMode === 'meta' ? 'Meta 戏外编剧与人设模式' : 'User 随身助手模式'}]`,
  ];

  if (wbText) {
    systemParts.push(`【AI 助手挂载世界书参考】\n${wbText}`);
  }

  if (resolvedMode === 'meta' && includeContext !== false) {
    const summaryText = cleanMessageContent(phoneSummary, { maxLen: 1400 });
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

    const ctxBlocks = [];
    if (personaText) {
      ctxBlocks.push(`当前 User 人设背景：\n${personaText}`);
    }
    if (summaryText) {
      ctxBlocks.push(`玩家手机近期社交动态摘要：\n${summaryText}`);
    }
    if (formattedRecent) {
      ctxBlocks.push(`近期正文剧情上下文：\n${formattedRecent}`);
    }
    if (ctxBlocks.length > 0) {
      systemParts.push(`【Meta 补充参考动态】\n${ctxBlocks.join('\n\n')}`);
    }
  } else if (resolvedMode === 'user' && includeContext !== false && personaText) {
    // Only non-empty when caller did NOT pass userPersona via `{{cp_persona}}` preset slot
    systemParts.push(`【手机主人（${player}）个人记忆背景】\n${personaText}`);
  }

  // Normalize conversation history turns; if regenerating (trailing assistant message(s) after the last user message),
  // trim trailing assistant turns so the prompt cleanly ends with the user's latest message.
  const validTurns = [];
  const rawTurns = Array.isArray(threadMessages) ? threadMessages : [];
  for (let i = 0; i < rawTurns.length; i += 1) {
    const norm = normalizeAiMessage(rawTurns[i], i);
    if (norm) {
      validTurns.push({
        role: norm.role,
        content: norm.content,
        ...(Array.isArray(norm.images) && norm.images.length > 0 ? { images: norm.images } : {}),
      });
    }
  }

  while (validTurns.length > 0 && validTurns[validTurns.length - 1].role === 'assistant') {
    validTurns.pop();
  }

  const slicedTurns = validTurns.slice(-16);
  // Attach multimodal `image` onto the newest user turns (up to 4 images total across the prompt)
  let remainingImageBudget = 4;
  const keepImagesByTurnIdx = new Map();
  for (let i = slicedTurns.length - 1; i >= 0 && remainingImageBudget > 0; i -= 1) {
    const t = slicedTurns[i];
    if (t.role === 'user' && Array.isArray(t.images) && t.images.length > 0) {
      const allowed = t.images.slice(0, remainingImageBudget);
      keepImagesByTurnIdx.set(i, allowed);
      remainingImageBudget -= allowed.length;
    }
  }
  const boundedTurns = slicedTurns.map((t, idx) => {
    const turnImages = keepImagesByTurnIdx.get(idx) || [];
    const isImageOnlyPlaceholder = t.content === '[发送了图片]';
    const promptContent = (isImageOnlyPlaceholder && turnImages.length > 0)
      ? '请查看我发送的图片并详细回应。'
      : t.content;
    const fallbackContent = turnImages.length > 0
      ? (isImageOnlyPlaceholder
          ? '[我发送了图片，但当前模型为纯文本通道无法直接接收图像，请自然礼貌地说明当前无法直接看图，并请我用文字描述画面内容或复制图内文字]'
          : `[附图 ×${turnImages.length}（当前纯文本模型通道未能传入原图画面）]\n${t.content}`)
      : '';
    return {
      role: t.role,
      content: promptContent,
      ...(turnImages.length > 0 ? { image: turnImages, fallbackContent } : {}),
    };
  });
  if (boundedTurns.length === 0) {
    boundedTurns.push({
      role: 'user',
      content:
        resolvedMode === 'meta'
          ? '你好，请结合当前上下文帮我看看接下来的互动灵感或 User 人设建议。'
          : '你好！',
    });
  }

  const latestUserMsg = [...boundedTurns].reverse().find((t) => t.role === 'user');
  const detectedSkill = detectAiSkillFromText(latestUserMsg?.content || '', skillId, skills);
  if (detectedSkill.skill) {
    systemParts.push(
      `【已启用技能：${detectedSkill.skill.trigger}（${detectedSkill.skill.label}）】\n`
      + `本次回复必须严格遵守以下结构化输出契约，完整呈现每一个要求段落（严禁输出 XML 或小手机后台协议标签）：\n`
      + `${detectedSkill.skill.promptContract}`
    );
  }

  return [{ role: 'system', content: systemParts.join('\n\n') }, ...boundedTurns];
}
