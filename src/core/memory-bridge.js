import { stripWeiboBlockForDisplay } from './protocol.js';
import { stripIMessageBlockForDisplay } from './imessage-protocol.js';
import { stripRedditBlockForDisplay } from './reddit-protocol.js';
import { stripFacebookBlockForDisplay } from './facebook-protocol.js';
import { stripLiveBlockForDisplay } from './live-protocol.js';
import { stripXBlockForDisplay } from './x-protocol.js';
import { stripWeChatBlockForDisplay } from './wechat-protocol.js';
import { stripContactsBlockForDisplay } from './contacts-protocol.js';

export const DEFAULT_HISTORY_DEPTH = 2;
export const MAX_HISTORY_SCAN_DEPTH = 200;
export const DEFAULT_FLOOR_SUMMARY_DEPTH = 20;

/**
 * Copyable preset slot catalog shown in Settings UI so preset authors can
 * one-click copy and place history & plugin memory anywhere in per-app presets.
 */
export const PRESET_SLOT_CATALOG = Object.freeze([
  { token: '{{cp_history}}', label: '近期聊天历史（按默认层数与正文标签完整提取，零截断）', group: 'history' },
  { token: '{{cp_history::5}}', label: '指定层数聊天历史（也可写 {{cp_history::2::content}} 指定标签）', group: 'history' },
  { token: '{{cp_history_turns}}', label: '多轮消息块历史（独立条目写此项将展开为 user/assistant 多轮消息）', group: 'history' },
  { token: '{{cp_no_history}}', label: '禁止注入聊天历史（该预设彻底不带线下历史楼层）', group: 'history' },
  { token: '{{cp_memory}}', label: '全部已开启记忆模式汇总（柏宝书 / Horae / 龙血玄黄 / 楼层摘要）', group: 'memory' },
  { token: '{{cp_no_memory}}', label: '禁止注入长期记忆（该预设不带任何记忆库，防路人天眼）', group: 'memory' },
  { token: '{{cp_baibai}}', label: '柏宝书全部记忆（状态 + NPC 内外态度 + 压缩历史摘要）', group: 'plugin' },
  { token: '{{cp_baibai_state}}', label: '仅柏宝书当前状态（时间/地点/主角穿搭状态/剧情变量）', group: 'plugin' },
  { token: '{{cp_baibai_npcs}}', label: '仅柏宝书人物名册（NPC 内心好感/外在态度 + 生活小档案）', group: 'plugin' },
  { token: '{{cp_baibai_history}}', label: '仅柏宝书远期剧情摘要（近期原文楼层之前的压缩历史）', group: 'plugin' },
  { token: '{{cp_horae}}', label: 'Horae 全部记忆（剧情时间/场景/好感 + 事件轴 + 自定义表格）', group: 'plugin' },
  { token: '{{cp_horae_state}}', label: '仅 Horae 当前状态（时间/地点/在场人物/服装/情绪/好感/物品）', group: 'plugin' },
  { token: '{{cp_horae_events}}', label: '仅 Horae 历史事件与自定义记忆表格', group: 'plugin' },
  { token: '{{cp_shujuku}}', label: '龙血玄黄·数据库全部已启用表格（自动跳过 row_id 与禁入世界书表）', group: 'plugin' },
  { token: '{{cp_shujuku_summary}}', label: '仅龙血玄黄「纪要表 / 总结表 / 总体大纲」（适合微博/X/论坛省 Token）', group: 'plugin' },
  { token: '{{cp_shujuku_chars}}', label: '仅龙血玄黄「重要角色表 / 重要人物表 / 主角信息」（适合私聊/朋友圈）', group: 'plugin' },
  { token: '{{cp_shujuku_sheet::重要角色表}}', label: '按表名精准点菜（把表名改成任意表，多张表可用逗号分隔）', group: 'plugin' },
  { token: '{{cp_floor_summary}}', label: '历史楼层内嵌摘要（按设置的摘要标签提取，也可写 {{cp_floor_summary::draft}}）', group: 'plugin' },
  { token: '{{cp_worldbook}}', label: '当前 App 在小手机挂载的世界书命中文本', group: 'context' },
  { token: '{{cp_persona}}', label: '当前玩家（User）完整人设描述', group: 'context' },
  { token: '{{cp_contacts}}', label: '小手机通讯录已知熟人池摘要', group: 'context' },
]);

const SELF_EXTENSION_PROMPT_KEYS = new Set([
  'st_cyber_phone_context',
  'st_cyber_phone_weibo',
]);

// Host structural prompt keys that are NOT memory/database summaries and may carry main-chat jailbreaks.
const IGNORED_HOST_EXTENSION_PROMPT_KEYS = new Set([
  'depth_prompt',
  '2_floating_prompt',
  'char_description',
  'persona_description',
  'nsfw_prompt',
  'jailbreak',
  'main_prompt',
]);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function redactSecrets(text) {
  return String(text || '')
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_\-]{10,}\b/g, 'sk-[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z\-_]{20,}\b/g, 'AIza[REDACTED]')
    .replace(/\b(api[_-]?key|secret[_-]?key|access[_-]?token|password)\s*[:=]\s*["']?[A-Za-z0-9._\-+/=]{8,}["']?/gi, '$1=[REDACTED]');
}

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function clampText(text) {
  return String(text || '').trim();
}

export function estimateTokenCount(rawText) {
  const s = String(rawText || '');
  if (!s) return 0;
  let cjkCount = 0;
  let asciiAlnumCount = 0;
  let whitespaceCount = 0;
  let symbolCount = 0;

  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    if (
      (code >= 0x4e00 && code <= 0x9fff)
      || (code >= 0x3400 && code <= 0x4dbf)
      || (code >= 0x3000 && code <= 0x30ff)
      || (code >= 0xac00 && code <= 0xd7af)
      || (code >= 0xff00 && code <= 0xffef)
    ) {
      cjkCount += 1;
    } else if (
      (code >= 0x30 && code <= 0x39)
      || (code >= 0x41 && code <= 0x5a)
      || (code >= 0x61 && code <= 0x7a)
    ) {
      asciiAlnumCount += 1;
    } else if (code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d) {
      whitespaceCount += 1;
    } else {
      symbolCount += 1;
    }
  }

  // Calibrated mixed CJK + English/protocol heuristic across cl100k/o200k/Claude/Gemini/DeepSeek
  const rawEstimate = (cjkCount * 0.85)
    + (asciiAlnumCount * 0.27)
    + (whitespaceCount * 0.08)
    + (symbolCount * 0.45);
  return Math.max(1, Math.round(rawEstimate));
}

export function estimateMessagesTokenCount(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return 0;
  let sum = 0;
  for (const msg of messages) {
    const content = typeof msg?.content === 'string' ? msg.content : '';
    if (!content) continue;
    // +4 accounts for standard ChatML message role/delimiter framing overhead
    sum += estimateTokenCount(content) + 4;
  }
  return sum;
}

export function parseHistoryExtractTags(raw) {
  const s = String(raw || '').trim();
  if (!s) return [];
  const withoutClosing = s.replace(/<\/[^>]+>/g, ' ').replace(/\.\.\.|…/g, ' ');
  const parts = withoutClosing
    .replace(/[<>]/g, ' ')
    .split(/[,，、;|｜\s]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const part of parts) {
    if (!/^[A-Za-z_\u4e00-\u9fff][A-Za-z0-9_:\-.\u4e00-\u9fff]{0,47}$/.test(part)) continue;
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(part);
    if (out.length >= 8) break;
  }
  return out;
}

export function sanitizeHistoryExtractTags(raw) {
  const tags = parseHistoryExtractTags(raw);
  return tags.map((t) => `<${t}>`).join(', ');
}

function escapeTagForRegex(tag) {
  return String(tag || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractInnerBlocksByTags(cleanedText, tags, { isUser = false } = {}) {
  const list = Array.isArray(tags) ? tags : parseHistoryExtractTags(tags);
  if (!cleanedText || list.length === 0) return cleanedText;

  const alt = list.map(escapeTagForRegex).join('|');
  const closedRe = new RegExp(`<(${alt})\\b[^>]*>([\\s\\S]*?)<\\/\\1[ \\t]*>`, 'gi');
  const matches = [];
  let m;
  while ((m = closedRe.exec(cleanedText)) !== null) {
    const inner = String(m[2] || '').trim();
    if (inner) matches.push(inner);
  }
  if (matches.length > 0) {
    return matches.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  // Handle half-streamed / unclosed opening tag if present
  const openOnlyRe = new RegExp(`<(${alt})\\b[^>]*>([\\s\\S]*)$`, 'i');
  const openMatch = openOnlyRe.exec(cleanedText);
  if (openMatch && String(openMatch[2] || '').trim()) {
    return String(openMatch[2]).trim();
  }

  // Player's own input rarely wraps in <content>; keep user speech intact!
  if (isUser) {
    return cleanedText;
  }

  // Fallback for AI floors without the tag (e.g. plain-text greeting floor): strip heavy collapsible/sidestory blocks
  return cleanedText
    .replace(/<(?:sidestory|draft)\b[^>]*>[\s\S]*?<\/(?:sidestory|draft)\s*>/gi, '')
    .replace(/<details\b[^>]*>[\s\S]*?<\/details\s*>/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function createDefaultMemoryConfig() {
  return {
    historyDepth: DEFAULT_HISTORY_DEPTH,
    historyExtractTags: '',
    enableBaiBai: true,
    enableHorae: true,
    enableShujuku: true,
    enableFloorSummary: false,
    floorSummaryTags: '<draft>',
    floorSummaryDepth: DEFAULT_FLOOR_SUMMARY_DEPTH,
    // Kept intact for backward/advanced compatibility; inactive & hidden from main UI by default
    enableExtPrompts: false,
    enableChatVars: false,
    customMacroTemplate: '',
    autoInjectWhenNoSlot: true,
  };
}

export function sanitizeMemoryConfig(raw) {
  const defaults = createDefaultMemoryConfig();
  if (!isPlainObject(raw)) return defaults;
  const rawSummaryTags = typeof raw.floorSummaryTags === 'string'
    ? sanitizeHistoryExtractTags(raw.floorSummaryTags)
    : defaults.floorSummaryTags;
  return {
    historyDepth: clampInt(raw.historyDepth, 0, MAX_HISTORY_SCAN_DEPTH, defaults.historyDepth),
    historyExtractTags: sanitizeHistoryExtractTags(raw.historyExtractTags),
    enableBaiBai: raw.enableBaiBai !== false,
    enableHorae: raw.enableHorae !== false,
    enableShujuku: raw.enableShujuku !== false,
    enableFloorSummary: raw.enableFloorSummary === true,
    floorSummaryTags: rawSummaryTags,
    floorSummaryDepth: clampInt(raw.floorSummaryDepth, 0, 500, defaults.floorSummaryDepth),
    enableExtPrompts: raw.enableExtPrompts === true,
    enableChatVars: raw.enableChatVars === true,
    customMacroTemplate: redactSecrets(typeof raw.customMacroTemplate === 'string' ? raw.customMacroTemplate : '')
      .trim()
      .slice(0, 2000),
    autoInjectWhenNoSlot: raw.autoInjectWhenNoSlot !== false,
  };
}

/**
 * Strips all Cyber Phone protocol blocks, `<think>` reasoning blocks, and heavy
 * status-bar `<style>`/`<script>`/HTML comments from a chat message so raw floors
 * stay clean and token-efficient.
 */
export function cleanChatMessageForHistory(raw, { extractTags = '', isUser = false } = {}) {
  let text = String(raw || '');
  if (!text) return '';

  // 1. Strip reasoning blocks (<think>, <thinking>, <reasoning>, <analysis>)
  text = text.replace(/<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi, '');

  // 2. Strip Cyber Phone hidden protocol blocks
  text = stripWeiboBlockForDisplay(text);
  text = stripIMessageBlockForDisplay(text);
  text = stripRedditBlockForDisplay(text);
  text = stripFacebookBlockForDisplay(text);
  text = stripLiveBlockForDisplay(text);
  text = stripXBlockForDisplay(text);
  text = stripWeChatBlockForDisplay(text);
  text = stripContactsBlockForDisplay(text);

  // 3. Strip embedded status-bar CSS/JS/HTML comments and fenced HTML/status widgets
  text = text
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // 4. Optional inner-tag extraction (e.g. only `<content>...</content>`)
  const parsedTags = Array.isArray(extractTags) ? extractTags : parseHistoryExtractTags(extractTags);
  if (parsedTags.length > 0) {
    text = extractInnerBlocksByTags(text, parsedTags, { isUser });
  }

  return redactSecrets(text);
}

function isOmittedChatFloor(msg, mesid, baibaiApi) {
  if (!isPlainObject(msg)) return true;
  if (msg.is_system === true) return true;
  if (msg.bbs_omit === true || msg.extra?.bbs_omit === true) return true;
  if (msg.extra?.isSmallSys === true) return true;
  if (baibaiApi && typeof baibaiApi.getFloor === 'function' && Number.isInteger(mesid) && mesid >= 0) {
    try {
      const f = baibaiApi.getFloor(mesid);
      if (f && f.omitted === true) return true;
    } catch {
      // Ignore floor query errors on out-of-range or unindexed floors
    }
  }
  return false;
}

/**
 * Extracts clean recent chat floors and builds an on-demand slicer supporting
 * both default `historyDepth` (default 2) and per-preset overrides (`{{cp_history::N}}`).
 */
export function extractCleanChatHistory(
  chatArray,
  {
    defaultDepth = DEFAULT_HISTORY_DEPTH,
    maxScanDepth = MAX_HISTORY_SCAN_DEPTH,
    extractTags = '',
    charName = '角色',
    userName = '玩家',
    globalObj = globalThis,
  } = {}
) {
  const list = Array.isArray(chatArray) ? chatArray : [];
  const baibaiApi = globalObj?.STBaiBaiBook || null;
  const safeDefaultDepth = clampInt(defaultDepth, 0, MAX_HISTORY_SCAN_DEPTH, DEFAULT_HISTORY_DEPTH);
  const safeScanLimit = clampInt(Math.max(maxScanDepth, safeDefaultDepth), 0, MAX_HISTORY_SCAN_DEPTH, MAX_HISTORY_SCAN_DEPTH);
  const defaultParsedTags = parseHistoryExtractTags(extractTags);

  const collectedRev = [];
  for (let i = list.length - 1; i >= 0 && collectedRev.length < safeScanLimit; i -= 1) {
    const msg = list[i];
    if (isOmittedChatFloor(msg, i, baibaiApi)) continue;
    const rawBody = typeof msg.mes === 'string'
      ? msg.mes
      : (typeof msg.content === 'string' ? msg.content : (typeof msg.text === 'string' ? msg.text : ''));
    const isUser = Boolean(msg.is_user) || String(msg.role || '').toLowerCase() === 'user';
    const baseCleaned = cleanChatMessageForHistory(rawBody, { extractTags: [], isUser });
    if (!baseCleaned) continue;
    const tagCleaned = defaultParsedTags.length > 0
      ? extractInnerBlocksByTags(baseCleaned, defaultParsedTags, { isUser })
      : baseCleaned;
    if (!tagCleaned) continue;

    const speaker = String(msg.name || (isUser ? userName : charName) || (isUser ? '玩家' : '角色')).trim().slice(0, 40);
    collectedRev.push({
      mesid: i,
      floor: i + 1,
      is_user: isUser,
      role: isUser ? 'user' : 'assistant',
      speaker,
      rawCleaned: baseCleaned,
      text: tagCleaned,
    });
  }

  const allCleanFloors = collectedRev.reverse();

  function sliceFloors(requestedDepth = safeDefaultDepth, _unusedBudget = null, overrideExtractTags = null) {
    const customTags = overrideExtractTags !== null && overrideExtractTags !== undefined && String(overrideExtractTags).trim() !== ''
      ? parseHistoryExtractTags(overrideExtractTags)
      : (typeof _unusedBudget === 'string' && _unusedBudget.trim() ? parseHistoryExtractTags(_unusedBudget) : null);
    const depth = clampInt(requestedDepth, 0, MAX_HISTORY_SCAN_DEPTH, safeDefaultDepth);
    if (depth <= 0 || allCleanFloors.length === 0) {
      return {
        depth,
        floors: [],
        earliestMesid: list.length,
        bodyText: '',
        headedBlockText: '',
        turnMessages: [],
      };
    }

    // Zero character-cap clipping: every user-selected floor is preserved 100% intact!
    const floors = allCleanFloors.slice(-depth).map((item) => {
      if (!customTags || customTags.length === 0) return item;
      const customText = extractInnerBlocksByTags(item.rawCleaned || item.text, customTags, { isUser: item.is_user });
      return { ...item, text: customText || item.text };
    });
    const earliestMesid = floors.length > 0 ? floors[0].mesid : list.length;
    const bodyText = floors
      .map((f) => `[#${f.floor} ${f.speaker}]\n${f.text}`)
      .join('\n\n');
    const headedBlockText = bodyText
      ? `[近期线下聊天记录（最近 ${floors.length} 层）]\n${bodyText}`
      : '';
    const turnMessages = floors.map((f) => ({
      role: f.role,
      content: `[#${f.floor} ${f.speaker}]\n${f.text}`,
    }));

    return {
      depth,
      floors,
      earliestMesid,
      bodyText,
      headedBlockText,
      turnMessages,
    };
  }

  return {
    allCleanFloors,
    sliceFloors,
    keywordScanText: allCleanFloors
      .slice(-Math.max(safeDefaultDepth, 4))
      .map((f) => f.text)
      .join('\n'),
  };
}

/**
 * Mode 4: Per-floor embedded summary tag extraction (e.g. `<draft>`, `<摘要>`, `<summary>`, `<memory>`).
 * Reads summaries directly from chat floors without any third-party database plugin.
 */
function cleanExtractedSummaryFragment(rawInner, targetTags) {
  let s = String(rawInner || '');
  if (!s) return '';
  const targetsSummaryItself = Array.isArray(targetTags)
    && targetTags.some((t) => String(t || '').toLowerCase() === 'summary');
  // Strip collapsible `<details><summary>🌀摘要</summary>...</details>` header label unless user explicitly targeted `<summary>`
  if (!targetsSummaryItself) {
    s = s.replace(/<summary\b[^>]*>[\s\S]{0,80}?<\/summary\s*>/gi, '');
  }
  s = s
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?(?:details|div|span|p|section|article|header|footer|br|hr)\b[^>]*>/gi, '\n')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return redactSecrets(s);
}

export function extractFloorSummaryMemory(
  chatArray,
  {
    summaryTags = '<draft>',
    maxFloors = DEFAULT_FLOOR_SUMMARY_DEPTH,
    globalObj = globalThis,
  } = {}
) {
  const parsedTags = parseHistoryExtractTags(summaryTags);
  const tagsLabel = parsedTags.map((t) => `<${t}>`).join(', ');
  const empty = {
    configured: parsedTags.length > 0,
    active: false,
    count: 0,
    tagsLabel,
    text: '',
  };
  if (parsedTags.length === 0 || !Array.isArray(chatArray) || chatArray.length === 0) {
    return empty;
  }

  const baibaiApi = globalObj?.STBaiBaiBook || null;
  const limit = clampInt(maxFloors, 0, 500, DEFAULT_FLOOR_SUMMARY_DEPTH);
  const alt = parsedTags.map(escapeTagForRegex).join('|');
  const closedRe = new RegExp(`<(${alt})\\b[^>]*>([\\s\\S]*?)<\\/\\1[ \\t]*>`, 'gi');

  const collectedRev = [];
  for (let i = chatArray.length - 1; i >= 0; i -= 1) {
    if (limit > 0 && collectedRev.length >= limit) break;
    const msg = chatArray[i];
    if (isOmittedChatFloor(msg, i, baibaiApi)) continue;
    const rawBody = typeof msg.mes === 'string'
      ? msg.mes
      : (typeof msg.content === 'string' ? msg.content : (typeof msg.text === 'string' ? msg.text : ''));
    if (!rawBody) continue;
    // Strip <think> first so tags mentioned inside reasoning are never matched by mistake
    const noThink = rawBody.replace(/<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi, '');

    closedRe.lastIndex = 0;
    const parts = [];
    let m;
    while ((m = closedRe.exec(noThink)) !== null) {
      const cleanedFrag = cleanExtractedSummaryFragment(m[2], parsedTags);
      if (cleanedFrag) parts.push(cleanedFrag);
    }
    if (parts.length === 0) continue;

    collectedRev.push({
      floor: i + 1,
      body: parts.join('\n'),
    });
  }

  if (collectedRev.length === 0) {
    return empty;
  }

  const items = collectedRev.reverse();
  const text = `[历史楼层摘要（标签 ${tagsLabel} · 共 ${items.length} 层）]\n${items.map((it) => `[#${it.floor}]\n${it.body}`).join('\n\n')}`;
  return {
    configured: true,
    active: true,
    count: items.length,
    tagsLabel,
    text,
  };
}

const BAIBAI_INNER_LABELS = {
  '-2': '-2(强烈反感)',
  '-1': '-1(不喜欢)',
  0: '0(无明显好恶)',
  1: '1(有好感)',
  2: '2(感情深厚)',
};

const BAIBAI_OUTER_LABELS = {
  '-2': '-2(明显敌对)',
  '-1': '-1(冷淡疏远)',
  0: '0(平淡克制)',
  1: '1(友善亲近)',
  2: '2(明显亲近)',
};

function formatCompactValue(val, maxLen = 180) {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val).trim().slice(0, maxLen);
  }
  try {
    return JSON.stringify(val).slice(0, maxLen);
  } catch {
    return '';
  }
}

/**
 * Adapter 1: ST-BaiBai-Book (`globalThis.STBaiBaiBook` Public Read-Only API v1).
 */
export function extractBaiBaiMemory({ globalObj = globalThis, beforeMesid = null } = {}) {
  const empty = {
    detected: false,
    active: false,
    stateText: '',
    npcsText: '',
    historyText: '',
    fullText: '',
  };
  const api = globalObj?.STBaiBaiBook;
  if (!api || typeof api.getSnapshot !== 'function') return empty;

  try {
    const snap = api.getSnapshot();
    if (!isPlainObject(snap)) return { ...empty, detected: true };

    // 1. State & Protagonist & Vars & Items/Plans/Scenes
    const stateLines = [];
    if (isPlainObject(snap.state)) {
      const time = formatCompactValue(snap.state.time, 80);
      const locPath = Array.isArray(snap.state.locationPath) && snap.state.locationPath.length
        ? snap.state.locationPath.filter(Boolean).join(' / ')
        : formatCompactValue(snap.state.location, 100);
      if (time || locPath) {
        stateLines.push(`- 当前时间与地点：${[time, locPath].filter(Boolean).join(' ｜ ')}`);
      }
    }

    if (isPlainObject(snap.protagonist)) {
      const pBits = [];
      for (const [k, label] of [
        ['identity', '身份'],
        ['gender', '性别'],
        ['appearance', '外貌'],
        ['outfit', '当前穿搭'],
        ['condition', '身体/状态'],
      ]) {
        const v = formatCompactValue(snap.protagonist[k], 120);
        if (v) pBits.push(`${label}：${v}`);
      }
      if (pBits.length) stateLines.push(`- 主角状态：${pBits.join('；')}`);
    }

    if (isPlainObject(snap.vars) && Object.keys(snap.vars).length > 0) {
      const varEntries = Object.entries(snap.vars)
        .slice(0, 20)
        .map(([k, v]) => {
          const fv = formatCompactValue(v, 100);
          return fv ? `${k}=${fv}` : '';
        })
        .filter(Boolean);
      if (varEntries.length) stateLines.push(`- 剧情变量：${varEntries.join('；')}`);
    }

    if (Array.isArray(snap.plans) && snap.plans.length > 0) {
      const planBits = snap.plans
        .slice(0, 8)
        .map((p) => (typeof p === 'string' ? p.trim() : formatCompactValue(p?.title || p?.text || p?.summary || p?.name, 100)))
        .filter(Boolean);
      if (planBits.length) stateLines.push(`- 当前计划/约定：${planBits.join('；')}`);
    }

    if (Array.isArray(snap.items) && snap.items.length > 0) {
      const itemBits = snap.items
        .slice(0, 12)
        .map((it) => {
          if (typeof it === 'string') return it.trim();
          if (!isPlainObject(it)) return '';
          const name = formatCompactValue(it.name || it.title, 48);
          const desc = formatCompactValue(it.status || it.holder || it.description || it.note, 60);
          return name ? (desc ? `${name}(${desc})` : name) : '';
        })
        .filter(Boolean);
      if (itemBits.length) stateLines.push(`- 关键物品：${itemBits.join('、')}`);
    }

    if (Array.isArray(snap.scenes) && snap.scenes.length > 0) {
      const sceneBits = snap.scenes
        .slice(-5)
        .map((sc) => (typeof sc === 'string' ? sc.trim() : formatCompactValue(sc?.summary || sc?.text || sc?.name || sc?.location, 110)))
        .filter(Boolean);
      if (sceneBits.length) stateLines.push(`- 场景记忆：${sceneBits.join(' / ')}`);
    }

    const stateText = stateLines.length
      ? clampText(`[柏宝书 · 当前剧情状态]\n${stateLines.join('\n')}`, 2200)
      : '';

    // 2. NPCs (with inner affinity vs outer attitude) + Life Details
    const npcLines = [];
    if (Array.isArray(snap.npcs) && snap.npcs.length > 0) {
      for (const npc of snap.npcs.slice(0, 18)) {
        if (!isPlainObject(npc)) continue;
        const name = formatCompactValue(npc.name || npc.id, 40);
        if (!name) continue;
        const role = formatCompactValue(npc.identity || npc.role || npc.title || npc.relation, 70);
        const status = formatCompactValue(npc.status || npc.condition || npc.location || npc.summary, 90);
        const affParts = [];
        if (npc.affinityInner !== null && npc.affinityInner !== undefined && BAIBAI_INNER_LABELS[String(npc.affinityInner)]) {
          affParts.push(`内心:${BAIBAI_INNER_LABELS[String(npc.affinityInner)]}`);
        }
        if (npc.affinityOuter !== null && npc.affinityOuter !== undefined && BAIBAI_OUTER_LABELS[String(npc.affinityOuter)]) {
          affParts.push(`外在:${BAIBAI_OUTER_LABELS[String(npc.affinityOuter)]}`);
        }
        const affNote = formatCompactValue(npc.affinityNote, 90);
        if (affNote) affParts.push(affNote);
        const detail = [role, status, affParts.join(' · ')].filter(Boolean).join(' ｜ ');
        npcLines.push(`- ${name}${detail ? `：${detail}` : ''}`);
      }
    }

    if (Array.isArray(snap.lifeDetails) && snap.lifeDetails.length > 0) {
      const detailBits = snap.lifeDetails
        .filter((d) => isPlainObject(d) && d.text && d.tier !== 'archived')
        .slice(0, 16)
        .map((d) => {
          const subj = d.subject === 'user' || !d.subject ? '主角' : formatCompactValue(d.subject, 32);
          return `${subj}：${formatCompactValue(d.text, 90)}`;
        });
      if (detailBits.length) {
        npcLines.push(`- 人物生活习惯小档案：${detailBits.join('；')}`);
      }
    }

    const npcsText = npcLines.length
      ? clampText(`[柏宝书 · 人物关系与小档案]\n${npcLines.join('\n')}`, 2400)
      : '';

    // 3. Compressed Historical Plot Summary (up to beforeMesid if available, else getInjectedHistory)
    let rawHistory = '';
    if (typeof api.getHistory === 'function' && Number.isInteger(beforeMesid) && beforeMesid > 0) {
      try {
        const h = api.getHistory({ before: beforeMesid });
        rawHistory = String(h?.relativeText || h?.text || '').trim();
      } catch {
        rawHistory = '';
      }
    }
    if (!rawHistory && typeof api.getInjectedHistory === 'function') {
      try {
        const ih = api.getInjectedHistory();
        rawHistory = String(ih?.relativeText || ih?.text || '').trim();
      } catch {
        rawHistory = '';
      }
    }
    const historyText = rawHistory
      ? clampText(`[柏宝书 · 历史剧情脉络摘要]\n${redactSecrets(rawHistory)}`, 3400)
      : '';

    const fullParts = [stateText, npcsText, historyText].filter(Boolean);
    const fullText = fullParts.length ? clampText(fullParts.join('\n\n')) : '';

    return {
      detected: true,
      active: Boolean(fullText),
      stateText,
      npcsText,
      historyText,
      fullText,
    };
  } catch {
    return { ...empty, detected: true };
  }
}

/**
 * Adapter 2: SillyTavern-Horae (`window.Horae` Public Read-Only API + `horae_meta.customTables`).
 */
export function extractHoraeMemory({ globalObj = globalThis, context = null } = {}) {
  const empty = {
    detected: false,
    active: false,
    stateText: '',
    eventsText: '',
    fullText: '',
  };
  const horae = globalObj?.Horae;
  const firstMsgTables = Array.isArray(context?.chat) && isPlainObject(context.chat[0]?.horae_meta)
    ? context.chat[0].horae_meta.customTables
    : null;

  if (!horae && !firstMsgTables) return empty;
  if (horae && typeof horae.isEnabled === 'function') {
    try {
      if (!horae.isEnabled()) {
        return { ...empty, detected: true };
      }
    } catch {
      // Proceed cautiously if isEnabled throws
    }
  }

  try {
    const stateLines = [];
    const latest = typeof horae?.getLatestState === 'function' ? horae.getLatestState() : null;
    if (isPlainObject(latest)) {
      if (isPlainObject(latest.timestamp)) {
        const dt = [latest.timestamp.story_date, latest.timestamp.story_time, latest.timestamp.absolute]
          .map((x) => formatCompactValue(x, 60))
          .filter(Boolean)
          .join(' ');
        if (dt) stateLines.push(`- 剧情时间：${dt}`);
      }
      if (isPlainObject(latest.scene)) {
        const loc = formatCompactValue(latest.scene.location, 80);
        const present = Array.isArray(latest.scene.characters_present)
          ? latest.scene.characters_present.filter(Boolean).join('、')
          : '';
        const atm = formatCompactValue(latest.scene.atmosphere, 80);
        const sceneStr = [loc && `地点：${loc}`, present && `在场：${present}`, atm && `氛围：${atm}`]
          .filter(Boolean)
          .join(' ｜ ');
        if (sceneStr) stateLines.push(`- 当前场景：${sceneStr}`);
      }
      if (isPlainObject(latest.costumes) && Object.keys(latest.costumes).length > 0) {
        const cBits = Object.entries(latest.costumes)
          .slice(0, 8)
          .map(([who, outfit]) => {
            const v = formatCompactValue(outfit, 80);
            return v ? `${who}(${v})` : '';
          })
          .filter(Boolean);
        if (cBits.length) stateLines.push(`- 当前服装：${cBits.join('；')}`);
      }
      if (isPlainObject(latest.mood) && Object.keys(latest.mood).length > 0) {
        const mBits = Object.entries(latest.mood)
          .slice(0, 8)
          .map(([who, m]) => {
            const v = formatCompactValue(m, 60);
            return v ? `${who}:${v}` : '';
          })
          .filter(Boolean);
        if (mBits.length) stateLines.push(`- 角色情绪：${mBits.join('；')}`);
      }
      if (isPlainObject(latest.affection) && Object.keys(latest.affection).length > 0) {
        const aBits = Object.entries(latest.affection)
          .slice(0, 12)
          .map(([who, val]) => {
            if (typeof val === 'number' || typeof val === 'string') return `${who}:${val}`;
            if (isPlainObject(val)) {
              const v = formatCompactValue(val.value ?? val.level ?? val.label ?? val.note, 60);
              return v ? `${who}:${v}` : '';
            }
            return '';
          })
          .filter(Boolean);
        if (aBits.length) stateLines.push(`- 好感与关系度：${aBits.join('；')}`);
      }
      if (Array.isArray(latest.relationships) && latest.relationships.length > 0) {
        const rBits = latest.relationships
          .slice(0, 10)
          .map((r) => (typeof r === 'string' ? r.trim() : formatCompactValue(r?.summary || r?.label || r?.relation || r, 80)))
          .filter(Boolean);
        if (rBits.length) stateLines.push(`- 人物关系链：${rBits.join('；')}`);
      }
      if (isPlainObject(latest.items) && Object.keys(latest.items).length > 0) {
        const iBits = Object.entries(latest.items)
          .slice(0, 12)
          .map(([name, meta]) => {
            if (!isPlainObject(meta)) return name;
            const holder = formatCompactValue(meta.holder || meta.location, 36);
            const desc = formatCompactValue(meta.description, 48);
            const sub = [holder, desc].filter(Boolean).join('·');
            return sub ? `${name}(${sub})` : name;
          })
          .filter(Boolean);
        if (iBits.length) stateLines.push(`- 随身/关键物品：${iBits.join('、')}`);
      }
      if (Array.isArray(latest.agenda) && latest.agenda.length > 0) {
        const agBits = latest.agenda
          .slice(0, 8)
          .map((a) => (typeof a === 'string' ? a.trim() : formatCompactValue(a?.text || a?.title || a?.summary, 90)))
          .filter(Boolean);
        if (agBits.length) stateLines.push(`- 待办与行程：${agBits.join('；')}`);
      }
    }

    const stateText = stateLines.length
      ? clampText(`[Horae · 实时剧情状态]\n${stateLines.join('\n')}`, 2200)
      : '';

    const eventLines = [];
    const rawEvents = typeof horae?.getEvents === 'function' ? horae.getEvents(20) : (Array.isArray(latest?.events) ? latest.events.slice(-20) : []);
    if (Array.isArray(rawEvents) && rawEvents.length > 0) {
      for (const item of rawEvents.slice(-18)) {
        if (!item) continue;
        if (typeof item === 'string') {
          eventLines.push(`- ${item.trim().slice(0, 140)}`);
          continue;
        }
        const dt = isPlainObject(item.timestamp)
          ? [item.timestamp.story_date, item.timestamp.story_time].filter(Boolean).join(' ')
          : '';
        const summary = formatCompactValue(item.event?.summary ?? item.summary ?? item.text, 150);
        if (summary) {
          eventLines.push(`- ${dt ? `[${dt}] ` : ''}${summary}`);
        }
      }
    }

    // Horae custom memory tables stored on chat[0].horae_meta.customTables
    const tableLines = [];
    if (Array.isArray(firstMsgTables) && firstMsgTables.length > 0) {
      for (const tbl of firstMsgTables.slice(0, 8)) {
        if (!isPlainObject(tbl)) continue;
        const tName = formatCompactValue(tbl.name || tbl.title || tbl.id, 48) || '自定义表';
        const cols = Array.isArray(tbl.columns)
          ? tbl.columns.map((c) => (typeof c === 'string' ? c : formatCompactValue(c?.name || c?.label || c?.key, 24))).filter(Boolean)
          : [];
        const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
        if (rows.length === 0) continue;
        const renderedRows = rows.slice(-15).map((row) => {
          if (Array.isArray(row)) return row.map((cell) => formatCompactValue(cell, 60)).join(' | ');
          if (isPlainObject(row)) return Object.values(row).map((cell) => formatCompactValue(cell, 60)).join(' | ');
          return formatCompactValue(row, 120);
        }).filter(Boolean);
        if (renderedRows.length > 0) {
          tableLines.push(`【${tName}】${cols.length ? `\n表头：${cols.join(' | ')}` : ''}\n${renderedRows.join('\n')}`);
        }
      }
    }

    const evParts = [];
    if (eventLines.length) evParts.push(`[Horae · 历史重要事件]\n${eventLines.join('\n')}`);
    if (tableLines.length) evParts.push(`[Horae · 自定义记忆表格]\n${tableLines.join('\n\n')}`);
    const eventsText = evParts.length ? clampText(redactSecrets(evParts.join('\n\n')), 3000) : '';

    const fullParts = [stateText, eventsText].filter(Boolean);
    const fullText = fullParts.length ? clampText(fullParts.join('\n\n')) : '';

    return {
      detected: true,
      active: Boolean(fullText),
      stateText,
      eventsText,
      fullText,
    };
  } catch {
    return { ...empty, detected: true };
  }
}

/**
 * Adapter 3: SillyTavern `context.extensionPrompts` pool (catches ST Summarize `1_memory`,
 * Vectors `3_vectors`, `st-memory-enhancement` Markdown database tables, etc.).
 */
export function extractExtensionPromptsMemory({
  context = null,
  skipBaiBaiKeys = false,
  skipHoraeKeys = false,
} = {}) {
  const pool = context?.extensionPrompts;
  if (!isPlainObject(pool)) {
    return { count: 0, keys: [], text: '' };
  }

  const matchedKeys = [];
  const blocks = [];

  for (const [rawKey, entry] of Object.entries(pool)) {
    const key = String(rawKey || '').trim();
    if (!key) continue;
    const lower = key.toLowerCase();

    // Never read Cyber Phone's own injected digest or structural jailbreak/worldinfo slots
    if (SELF_EXTENSION_PROMPT_KEYS.has(lower) || lower.startsWith('st_cyber_phone')) continue;
    if (IGNORED_HOST_EXTENSION_PROMPT_KEYS.has(lower)) continue;
    if (/^4_world_info/i.test(lower) || /^world_info/i.test(lower)) continue;

    // Avoid duplicating BaiBaiBook / Horae if already pulled cleanly via their structured APIs
    if (skipBaiBaiKeys && (lower.includes('baibai') || lower.startsWith('bbs_') || lower.includes('st_baibai'))) {
      continue;
    }
    if (skipHoraeKeys && lower.includes('horae')) {
      continue;
    }

    const rawVal = typeof entry === 'string'
      ? entry
      : (isPlainObject(entry) && typeof entry.value === 'string' ? entry.value : '');
    const cleaned = redactSecrets(rawVal).trim();
    if (!cleaned) continue;

    matchedKeys.push(key);
    const friendlyLabel = lower === '1_memory'
      ? '剧情总结 (1_memory)'
      : lower.includes('vector')
        ? `向量记忆检索 (${key})`
        : key;
    blocks.push(`【${friendlyLabel}】\n${clampText(cleaned, 2800)}`);
    if (blocks.length >= 10) break;
  }

  const text = blocks.length
    ? clampText(`[酒馆扩展记忆与数据库表格]\n${blocks.join('\n\n')}`)
    : '';

  return {
    count: matchedKeys.length,
    keys: matchedKeys,
    text,
  };
}

/**
 * Adapter 4: TavernHelper / MVU Chat-level Variables (`TavernHelper.getVariables({ type: 'chat' })`).
 */
export function extractChatVariablesMemory({ context = null, tavernHelper = null } = {}) {
  let rawVars = null;
  if (tavernHelper && typeof tavernHelper.getVariables === 'function') {
    try {
      rawVars = tavernHelper.getVariables({ type: 'chat' });
    } catch {
      rawVars = null;
    }
  }
  if (!isPlainObject(rawVars) && isPlainObject(context?.chatMetadata?.variables)) {
    rawVars = context.chatMetadata.variables;
  }
  if (!isPlainObject(rawVars)) {
    return { count: 0, text: '' };
  }

  const lines = [];
  for (const [key, val] of Object.entries(rawVars)) {
    const k = String(key || '').trim();
    if (!k || k.startsWith('_') || k.toLowerCase().includes('cyber_phone')) continue;
    if (val === null || val === undefined || val === '') continue;
    let formatted = '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      formatted = String(val).trim().slice(0, 400);
    } else {
      try {
        formatted = JSON.stringify(val, null, 2).slice(0, 900);
      } catch {
        formatted = '';
      }
    }
    if (!formatted) continue;
    lines.push(formatted.includes('\n') ? `- ${k}：\n${formatted}` : `- ${k}：${formatted}`);
    if (lines.length >= 24) break;
  }

  const text = lines.length
    ? clampText(`[聊天状态变量 / MVU 数据库]\n${redactSecrets(lines.join('\n'))}`, 3200)
    : '';

  return {
    count: lines.length,
    text,
  };
}

/**
 * Adapter 4b: 龙血玄黄·数据库 (`AlbusKen/shujuku` / `window.AutoCardUpdaterAPI` Read-Only API).
 * Purely calls synchronous `exportTableAsJson()` & `getTableHistoryContext()` without mutating tables
 * or triggering worldbook writes / auto-fill tasks.
 */
function resolveShujukuApi(globalObj = globalThis) {
  if (globalObj?.AutoCardUpdaterAPI && typeof globalObj.AutoCardUpdaterAPI.exportTableAsJson === 'function') {
    return globalObj.AutoCardUpdaterAPI;
  }
  try {
    const topWin = globalObj?.top;
    if (topWin && topWin !== globalObj && topWin.AutoCardUpdaterAPI && typeof topWin.AutoCardUpdaterAPI.exportTableAsJson === 'function') {
      return topWin.AutoCardUpdaterAPI;
    }
  } catch {
    // Ignore cross-origin top window access errors
  }
  return null;
}

function parseDdlInfoForSheet(ddlRaw) {
  const ddl = String(ddlRaw || '').trim();
  if (!ddl) return { sqlTableName: '', physicalCols: [] };
  const tableMatch = ddl.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`[]?([A-Za-z0-9_]+)["`\]]?\s*\(/i);
  const sqlTableName = tableMatch ? tableMatch[1].trim() : '';
  const openIdx = ddl.indexOf('(');
  const closeIdx = ddl.lastIndexOf(')');
  if (openIdx < 0 || closeIdx <= openIdx) return { sqlTableName, physicalCols: [] };

  const body = ddl.slice(openIdx + 1, closeIdx);
  const physicalCols = [];
  for (const rawLine of body.split('\n')) {
    const line = rawLine.replace(/--.*$/, '').trim().replace(/,\s*$/, '');
    if (!line) continue;
    if (/^(?:PRIMARY\s+KEY|UNIQUE|CHECK|FOREIGN\s+KEY|CONSTRAINT)\b/i.test(line)) continue;
    const colMatch = line.match(/^["`[]?([A-Za-z0-9_]+)["`\]]?\s+/);
    if (colMatch) {
      physicalCols.push(colMatch[1]);
    }
  }
  return { sqlTableName, physicalCols };
}

function normalizeSheetMatchKey(strVal) {
  return String(strVal || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_·\-—()（）【】[\]「」『』]/g, '');
}

function isShujukuSummaryTableName(name) {
  return /(?:纪要|总结|大纲|编年|事件日志|大事记|chronicle|summary|outline)/i.test(String(name || ''));
}

function isShujukuCharacterTableName(name) {
  return /(?:人物|角色|主角|人脉|好感|关系|羁绊|社交|感情|npc|character|protagonist|person)/i.test(String(name || ''));
}

function escapeMarkdownCell(cell, maxLen = 220) {
  if (cell === null || cell === undefined) return '';
  const raw = typeof cell === 'string' || typeof cell === 'number' || typeof cell === 'boolean'
    ? String(cell)
    : formatCompactValue(cell, maxLen);
  return redactSecrets(raw)
    .replace(/\r?\n+/g, ' ')
    .replace(/\|/g, '｜')
    .trim()
    .slice(0, maxLen);
}

function formatShujukuSheetMarkdown(sheet, { maxRows = 24, maxCellLen = 220 } = {}) {
  if (!isPlainObject(sheet) || !Array.isArray(sheet.content) || sheet.content.length === 0) {
    return null;
  }
  const sheetName = redactSecrets(String(sheet.name || sheet.uid || '未命名表').trim()).slice(0, 60) || '未命名表';
  const headerRow = Array.isArray(sheet.content[0]) ? sheet.content[0] : [];
  let dataRows = sheet.content.slice(1).filter((r) => Array.isArray(r));
  if (dataRows.length === 0 && Array.isArray(sheet.seedRows) && sheet.seedRows.length > 0) {
    dataRows = sheet.seedRows.filter((r) => Array.isArray(r));
  }
  // Skip completely empty rows
  dataRows = dataRows.filter((row) => row.some((cell, idx) => idx > 0 && cell !== null && cell !== undefined && String(cell).trim() !== ''));
  if (dataRows.length === 0) return null;

  const { sqlTableName, physicalCols } = parseDdlInfoForSheet(sheet.sourceData?.ddl);
  const hiddenSet = new Set(
    (Array.isArray(sheet.sourceData?.hiddenPhysicalColumns) ? sheet.sourceData.hiddenPhysicalColumns : [])
      .map((c) => String(c || '').trim().toLowerCase())
      .filter(Boolean)
  );

  // In shujuku (ACU), column 0 is always row_id / null internal primary key (`sourceIndex > 0`).
  // If a custom table doesn't put row_id at index 0, only skip index 0 when it is null/empty/row_id.
  const firstHeaderStr = String(headerRow[0] ?? '').trim().toLowerCase();
  const skipColZero = headerRow.length > 1 && (
    headerRow[0] === null
    || firstHeaderStr === ''
    || firstHeaderStr === 'row_id'
    || firstHeaderStr === 'rowid'
    || String(sheet.uid || '').startsWith('sheet_')
  );

  const visibleCols = [];
  for (let colIdx = 0; colIdx < headerRow.length; colIdx += 1) {
    if (colIdx === 0 && skipColZero) continue;
    const physName = physicalCols.length === headerRow.length
      ? String(physicalCols[colIdx] || '').toLowerCase()
      : '';
    if (physName && hiddenSet.has(physName)) continue;
    const headerLabel = escapeMarkdownCell(headerRow[colIdx] ?? `列${colIdx}`, 48) || `列${colIdx}`;
    visibleCols.push({ colIdx, headerLabel });
  }
  if (visibleCols.length === 0) return null;

  const isChronicle = isShujukuSummaryTableName(sheetName);
  const cellBudget = isChronicle ? Math.max(maxCellLen, 360) : maxCellLen;
  const rowLimit = isChronicle ? Math.min(maxRows, 18) : maxRows;
  // Take latest rows so recent chronicle events / newly met characters are never truncated off
  const slicedRows = dataRows.length > rowLimit ? dataRows.slice(-rowLimit) : dataRows;
  const omittedCount = dataRows.length - slicedRows.length;

  const lines = [`### 【${sheetName}】${omittedCount > 0 ? `（最近 ${slicedRows.length}/${dataRows.length} 条）` : ''}`];
  lines.push(`| ${visibleCols.map((c) => c.headerLabel).join(' | ')} |`);
  lines.push(`| ${visibleCols.map(() => '---').join(' | ')} |`);
  for (const row of slicedRows) {
    const cells = visibleCols.map((c) => escapeMarkdownCell(row[c.colIdx], cellBudget));
    lines.push(`| ${cells.join(' | ')} |`);
  }

  const aliases = Array.isArray(sheet.sourceData?.tableAliases)
    ? sheet.sourceData.tableAliases.map((a) => String(a || '').trim()).filter(Boolean)
    : [];

  return {
    uid: String(sheet.uid || ''),
    name: sheetName,
    sqlTableName,
    aliases,
    rowCount: dataRows.length,
    injectIntoWorldbook: sheet.exportConfig?.injectIntoWorldbook !== false,
    isSummary: isChronicle,
    isChars: isShujukuCharacterTableName(sheetName),
    markdown: lines.join('\n'),
  };
}

export function extractShujukuMemory({ globalObj = globalThis } = {}) {
  const empty = {
    detected: false,
    active: false,
    sheetCount: 0,
    nonEmptySheetCount: 0,
    sheetNames: [],
    nonEmptySheetNames: [],
    summaryText: '',
    charsText: '',
    fullText: '',
    getSheetText: () => '',
  };

  const api = resolveShujukuApi(globalObj);
  if (!api) return empty;

  try {
    const rawTableData = api.exportTableAsJson();
    if (!isPlainObject(rawTableData)) {
      return { ...empty, detected: true };
    }

    const candidateEntries = Object.entries(rawTableData)
      .filter(([key, val]) => key !== 'mate' && isPlainObject(val) && (key.startsWith('sheet_') || Array.isArray(val.content)))
      .sort((a, b) => {
        const orderA = Number.isFinite(Number(a[1]?.orderNo)) ? Number(a[1].orderNo) : 9999;
        const orderB = Number.isFinite(Number(b[1]?.orderNo)) ? Number(b[1].orderNo) : 9999;
        return orderA - orderB;
      });

    const allSheetNames = [];
    const formattedSheets = [];

    for (const [sheetKey, rawSheet] of candidateEntries) {
      const displayName = redactSecrets(String(rawSheet?.name || sheetKey).trim()).slice(0, 60);
      if (displayName) allSheetNames.push(displayName);
      const formatted = formatShujukuSheetMarkdown({
        ...rawSheet,
        uid: rawSheet?.uid || sheetKey,
      });
      if (formatted) {
        formattedSheets.push({ ...formatted, sheetKey });
      }
    }

    const exportableSheets = formattedSheets.filter((s) => s.injectIntoWorldbook);
    const summarySheets = exportableSheets.filter((s) => s.isSummary);
    const charSheets = exportableSheets.filter((s) => s.isChars);

    const fullText = exportableSheets.length > 0
      ? clampText(
          `[龙血玄黄·数据库（实时表格同步）]\n${exportableSheets.map((s) => s.markdown).join('\n\n')}`
        )
      : '';

    const summaryText = summarySheets.length > 0
      ? clampText(
          `[龙血玄黄·数据库 · 剧情大纲与纪要]\n${summarySheets.map((s) => s.markdown).join('\n\n')}`,
          4200
        )
      : '';

    const charsText = charSheets.length > 0
      ? clampText(
          `[龙血玄黄·数据库 · 角色与人物档案]\n${charSheets.map((s) => s.markdown).join('\n\n')}`,
          4200
        )
      : '';

    const getSheetText = (rawQuery) => {
      const queryStr = String(rawQuery || '').trim();
      if (!queryStr || formattedSheets.length === 0) return '';
      const requestedTargets = queryStr
        .split(/[,，、;|｜]+/)
        .map((part) => part.trim())
        .filter(Boolean);
      if (requestedTargets.length === 0) return '';

      const matched = [];
      const seenKeys = new Set();

      for (const target of requestedTargets) {
        const normTarget = normalizeSheetMatchKey(target);
        if (!normTarget) continue;
        for (const sheet of formattedSheets) {
          if (seenKeys.has(sheet.sheetKey)) continue;
          const candidates = [
            sheet.name,
            sheet.sheetKey,
            sheet.uid,
            sheet.sqlTableName,
            ...sheet.aliases,
          ].map(normalizeSheetMatchKey).filter(Boolean);

          const hit = candidates.some((c) => c === normTarget)
            || (normTarget.length >= 2 && normalizeSheetMatchKey(sheet.name).includes(normTarget));
          if (hit) {
            seenKeys.add(sheet.sheetKey);
            matched.push(sheet);
          }
        }
      }

      if (matched.length === 0) return '';
      return clampText(
        `[龙血玄黄·数据库 · 指定表格]\n${matched.map((s) => s.markdown).join('\n\n')}`
      );
    };

    return {
      detected: true,
      active: Boolean(fullText || formattedSheets.length > 0),
      sheetCount: allSheetNames.length,
      nonEmptySheetCount: formattedSheets.length,
      sheetNames: allSheetNames,
      nonEmptySheetNames: formattedSheets.map((s) => s.name),
      summaryText,
      charsText,
      fullText,
      getSheetText,
    };
  } catch {
    return { ...empty, detected: true };
  }
}

/**
 * Safely invokes host SillyTavern macro expansion (`context.substituteParams`) if present,
 * with basic `{{char}}` / `{{user}}` fallback and secret redaction.
 */
export function expandHostMacrosSafely(rawText, { context = null, charName = '', userName = '' } = {}) {
  let text = String(rawText ?? '');
  if (!text) return '';
  if (charName) text = text.replace(/\{\{char\}\}/gi, charName);
  if (userName) text = text.replace(/\{\{user\}\}/gi, userName);
  if (context && typeof context.substituteParams === 'function' && text.includes('{{')) {
    try {
      const expanded = context.substituteParams(text);
      if (typeof expanded === 'string') {
        text = expanded;
      }
    } catch {
      // Keep unexpanded text safely if host macro evaluator throws
    }
  }
  return redactSecrets(text);
}

/**
 * Lightweight probe for Settings UI status badges (no heavy prompt building needed).
 */
export function probeAvailableMemorySources({
  context = null,
  tavernHelper = globalThis.TavernHelper,
  globalObj = globalThis,
  memoryConfig = null,
} = {}) {
  const baibaiDetected = Boolean(globalObj?.STBaiBaiBook && typeof globalObj.STBaiBaiBook.getSnapshot === 'function');
  let horaeDetected = Boolean(globalObj?.Horae);
  let horaeEnabled = false;
  if (horaeDetected) {
    try {
      horaeEnabled = typeof globalObj.Horae.isEnabled === 'function' ? Boolean(globalObj.Horae.isEnabled()) : true;
    } catch {
      horaeEnabled = false;
    }
  }
  if (!horaeEnabled && Array.isArray(context?.chat) && isPlainObject(context.chat[0]?.horae_meta?.customTables)) {
    horaeDetected = true;
    horaeEnabled = true;
  }

  const shujukuInfo = extractShujukuMemory({ globalObj });
  const chatArr = Array.isArray(context?.chat) ? context.chat : [];
  const summaryProbeTag = sanitizeHistoryExtractTags(memoryConfig?.floorSummaryTags || '<draft>');
  const floorSummaryInfo = extractFloorSummaryMemory(chatArr, {
    summaryTags: summaryProbeTag,
    maxFloors: memoryConfig?.floorSummaryDepth ?? DEFAULT_FLOOR_SUMMARY_DEPTH,
    globalObj,
  });
  const extInfo = extractExtensionPromptsMemory({
    context,
    skipBaiBaiKeys: baibaiDetected,
    skipHoraeKeys: horaeEnabled,
  });
  const varsInfo = extractChatVariablesMemory({ context, tavernHelper });
  const totalFloors = chatArr.length;

  return {
    baibaiDetected,
    horaeDetected,
    horaeEnabled,
    shujukuDetected: shujukuInfo.detected,
    shujukuActive: shujukuInfo.active,
    shujukuSheetCount: shujukuInfo.sheetCount,
    shujukuNonEmptyCount: shujukuInfo.nonEmptySheetCount,
    shujukuSheetNames: shujukuInfo.nonEmptySheetNames.length > 0
      ? shujukuInfo.nonEmptySheetNames.slice(0, 10)
      : shujukuInfo.sheetNames.slice(0, 10),
    floorSummaryCount: floorSummaryInfo.count,
    floorSummaryTagsLabel: floorSummaryInfo.tagsLabel,
    extPromptCount: extInfo.count,
    extPromptKeys: extInfo.keys.slice(0, 6),
    chatVarCount: varsInfo.count,
    totalChatFloors: totalFloors,
  };
}

/**
 * Builds the complete read-only Memory & History Snapshot for one background generation
 * or Prompt Inspector dry-run, ready to fill any `{{cp_*}}` preset slot or auto-inject fallback.
 */
export function buildMemoryBridgeSnapshot({
  context = null,
  tavernHelper = globalThis.TavernHelper,
  globalObj = globalThis,
  memoryConfig = null,
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  worldbookText = '',
  contactsSummary = '',
  maxRequestedHistoryDepth = 0,
  enabledForContext = true,
} = {}) {
  const cfg = sanitizeMemoryConfig(memoryConfig);

  if (!enabledForContext) {
    return {
      config: cfg,
      activeSources: [],
      defaultHistoryDepth: 0,
      defaultHistoryFloorsCount: 0,
      defaultHistoryBlockText: '',
      keywordScanText: '',
      getHistoryBody: () => '',
      getHistoryTurns: () => [],
      baibai: { detected: false, active: false, stateText: '', npcsText: '', historyText: '', fullText: '' },
      horae: { detected: false, active: false, stateText: '', eventsText: '', fullText: '' },
      shujuku: {
        detected: false,
        active: false,
        sheetCount: 0,
        nonEmptySheetCount: 0,
        sheetNames: [],
        nonEmptySheetNames: [],
        summaryText: '',
        charsText: '',
        fullText: '',
        getSheetText: () => '',
      },
      floorSummary: { configured: false, active: false, count: 0, tagsLabel: '', text: '', getByTags: () => '' },
      extPrompts: { count: 0, keys: [], text: '' },
      combinedTablesText: '',
      chatVars: { count: 0, text: '' },
      customMacro: { text: '' },
      combinedMemoryText: '',
      autoInjectWhenNoSlot: false,
      userPersona: '',
      worldbookText: String(worldbookText || ''),
      contactsSummary: '',
      expandHostMacros: (txt) => expandHostMacrosSafely(txt, { context, charName, userName }),
    };
  }

  const chatArray = Array.isArray(context?.chat) ? context.chat : [];
  const scanDepth = Math.max(cfg.historyDepth, clampInt(maxRequestedHistoryDepth, 0, MAX_HISTORY_SCAN_DEPTH, 0), 6);
  const historyExtractor = extractCleanChatHistory(chatArray, {
    defaultDepth: cfg.historyDepth,
    maxScanDepth: scanDepth,
    extractTags: cfg.historyExtractTags,
    charName,
    userName,
    globalObj,
  });

  const defaultSlice = historyExtractor.sliceFloors(cfg.historyDepth);

  const baibai = cfg.enableBaiBai
    ? extractBaiBaiMemory({ globalObj, beforeMesid: defaultSlice.earliestMesid })
    : { detected: false, active: false, stateText: '', npcsText: '', historyText: '', fullText: '' };

  const horae = cfg.enableHorae
    ? extractHoraeMemory({ globalObj, context })
    : { detected: false, active: false, stateText: '', eventsText: '', fullText: '' };

  const shujuku = cfg.enableShujuku
    ? extractShujukuMemory({ globalObj })
    : {
        detected: false,
        active: false,
        sheetCount: 0,
        nonEmptySheetCount: 0,
        sheetNames: [],
        nonEmptySheetNames: [],
        summaryText: '',
        charsText: '',
        fullText: '',
        getSheetText: () => '',
      };

  const floorSummaryBase = cfg.enableFloorSummary
    ? extractFloorSummaryMemory(chatArray, {
        summaryTags: cfg.floorSummaryTags,
        maxFloors: cfg.floorSummaryDepth,
        globalObj,
      })
    : { configured: false, active: false, count: 0, tagsLabel: cfg.floorSummaryTags, text: '' };
  const floorSummary = {
    ...floorSummaryBase,
    getByTags: (overrideTags = null, overrideMaxFloors = null) => {
      const tagsToUse = overrideTags && String(overrideTags).trim()
        ? overrideTags
        : cfg.floorSummaryTags;
      const depthToUse = overrideMaxFloors !== null && overrideMaxFloors !== undefined
        ? overrideMaxFloors
        : cfg.floorSummaryDepth;
      return extractFloorSummaryMemory(chatArray, {
        summaryTags: tagsToUse,
        maxFloors: depthToUse,
        globalObj,
      }).text;
    },
  };

  // Kept intact for backward/advanced compatibility; only extracted when explicitly enabled
  const extPrompts = cfg.enableExtPrompts
    ? extractExtensionPromptsMemory({
        context,
        skipBaiBaiKeys: baibai.active,
        skipHoraeKeys: horae.active,
      })
    : { count: 0, keys: [], text: '' };

  const combinedTablesParts = [shujuku.fullText, extPrompts.text].filter(Boolean);
  const combinedTablesText = combinedTablesParts.join('\n\n');

  const chatVars = cfg.enableChatVars
    ? extractChatVariablesMemory({ context, tavernHelper })
    : { count: 0, text: '' };

  const expandedCustomMacro = cfg.customMacroTemplate
    ? expandHostMacrosSafely(cfg.customMacroTemplate, { context, charName, userName }).trim()
    : '';
  const customMacro = {
    text: expandedCustomMacro ? `[自定义记忆宏补充]\n${expandedCustomMacro}` : '',
  };

  const activeSources = [];
  const combinedSections = [];
  if (baibai.active && baibai.fullText) {
    activeSources.push('柏宝书');
    combinedSections.push(baibai.fullText);
  }
  if (horae.active && horae.fullText) {
    activeSources.push('Horae');
    combinedSections.push(horae.fullText);
  }
  if (shujuku.active && shujuku.fullText) {
    activeSources.push(`龙血玄黄(${shujuku.nonEmptySheetCount}表)`);
    combinedSections.push(shujuku.fullText);
  }
  if (floorSummary.active && floorSummary.text) {
    activeSources.push(`楼层摘要(${floorSummary.count}层)`);
    combinedSections.push(floorSummary.text);
  }
  if (extPrompts.text) {
    activeSources.push(`注入池(${extPrompts.count})`);
    combinedSections.push(extPrompts.text);
  }
  if (chatVars.text) {
    activeSources.push(`聊天变量(${chatVars.count})`);
    combinedSections.push(chatVars.text);
  }
  if (customMacro.text) {
    activeSources.push('附加宏');
    combinedSections.push(customMacro.text);
  }

  const combinedMemoryText = combinedSections.length > 0
    ? `【赛博小手机 · 长期记忆与数据库同步（只读提取）】\n${combinedSections.join('\n\n')}`
    : '';

  return {
    config: cfg,
    activeSources,
    defaultHistoryDepth: cfg.historyDepth,
    defaultHistoryFloorsCount: defaultSlice.floors.length,
    defaultHistoryBlockText: defaultSlice.headedBlockText,
    historyExtractTags: cfg.historyExtractTags,
    keywordScanText: historyExtractor.keywordScanText,
    getHistoryBody: (overrideDepth, overrideTags = null) => {
      const d = overrideDepth === undefined || overrideDepth === null ? cfg.historyDepth : overrideDepth;
      return historyExtractor.sliceFloors(d, null, overrideTags).bodyText;
    },
    getHistoryTurns: (overrideDepth, overrideTags = null) => {
      const d = overrideDepth === undefined || overrideDepth === null ? cfg.historyDepth : overrideDepth;
      return historyExtractor.sliceFloors(d, null, overrideTags).turnMessages;
    },
    baibai,
    horae,
    shujuku,
    floorSummary,
    extPrompts,
    combinedTablesText,
    chatVars,
    customMacro,
    combinedMemoryText,
    autoInjectWhenNoSlot: cfg.autoInjectWhenNoSlot,
    userPersona: redactSecrets(String(userPersona || '').trim()),
    worldbookText: String(worldbookText || '').trim(),
    contactsSummary: String(contactsSummary || '').trim(),
    expandHostMacros: (txt) => expandHostMacrosSafely(txt, { context, charName, userName }),
  };
}
