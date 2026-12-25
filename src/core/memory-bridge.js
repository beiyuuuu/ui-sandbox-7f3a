import { stripWeiboBlockForDisplay } from './protocol.js';
import { stripIMessageBlockForDisplay } from './imessage-protocol.js';
import { stripRedditBlockForDisplay } from './reddit-protocol.js';
import { stripFacebookBlockForDisplay } from './facebook-protocol.js';
import { stripLiveBlockForDisplay } from './live-protocol.js';
import { stripXBlockForDisplay } from './x-protocol.js';
import { stripWeChatBlockForDisplay } from './wechat-protocol.js';
import { stripContactsBlockForDisplay } from './contacts-protocol.js';

export const DEFAULT_HISTORY_DEPTH = 2;
export const MAX_HISTORY_SCAN_DEPTH = 2000;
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
  { token: '{{cp_worldbook}}', label: '全部启用世界书命中文本（本角色/本聊天世界书 + 当前 App 挂载世界书）', group: 'context' },
  { token: '{{cp_char_worldbook}}', label: '仅本角色与本聊天绑定世界书命中文本（受小手机独立条目开关控制）', group: 'context' },
  { token: '{{cp_app_worldbook}}', label: '仅当前 App 单独上传的 JSON 世界书命中文本', group: 'context' },
  { token: '{{cp_persona}}', label: '当前玩家（User）完整人设描述', group: 'context' },
  { token: '{{cp_contacts}}', label: '小手机通讯录已知熟人池摘要', group: 'context' },
  { token: '{{cp_cross_app}}', label: '跨应用手机内部记忆联动（iMessage 刚聊话题互通 + 跨平台账号/互关实况防失忆）', group: 'context' },
  { token: '{{cp_no_cross_app}}', label: '禁止注入跨应用手机内部联动记忆', group: 'context' },
  { token: '{{cp_ai_public_dossier}}', label: 'AI 助手蒸馏的《世界观与公众人物公共常识档案》（零角色隐私）', group: 'context' },
  { token: '{{cp_im_contact_name}}', label: 'iMessage 当前一对一私聊联系人姓名，或当前群聊的群名称', group: 'imessage' },
  { token: '{{cp_im_group_members}}', label: 'iMessage 当前群聊的全部成员名单（单聊时为空并自动跳过纯宏条目）', group: 'imessage' },
  { token: '{{cp_im_directory_card}}', label: 'iMessage 当前联系人在小手机通讯录中的名片（关系/单位/号码/备注）', group: 'imessage' },
  { token: '{{cp_im_contact_profile}}', label: 'iMessage 当前联系人的持久化《线上人物档案》（重生成档案时为上一版旧档案）', group: 'imessage' },
  { token: '{{cp_im_profile_revision}}', label: 'iMessage 重新生成人物档案时玩家填写的「额外修改要求」', group: 'imessage' },
  { token: '{{cp_im_contact_memory}}', label: 'iMessage 当前联系人完整内部记忆（关系状态 + 未完成事项 + 长期记忆条目）', group: 'imessage' },
  { token: '{{cp_im_relationship}}', label: 'iMessage 仅当前联系人的「当前关系状态」', group: 'imessage' },
  { token: '{{cp_im_open_matters}}', label: 'iMessage 仅当前联系人的「未完成事项 / 约定清单」', group: 'imessage' },
  { token: '{{cp_im_long_term_memory}}', label: 'iMessage 仅当前联系人的「长期记忆条目列表」（带 [M1] 编号）', group: 'imessage' },
  { token: '{{cp_im_recent_messages}}', label: 'iMessage 与当前联系人的近期私聊原文（支持 {{cp_im_recent_messages::20}} 指定条数）', group: 'imessage' },
  { token: '{{cp_im_unsummarized_messages}}', label: 'iMessage 供「信息·总结 / 信息·群总结」预设使用的待总结增量对话原文', group: 'imessage' },
  { token: '{{cp_im_summary_focus}}', label: 'iMessage 手动触发记忆总结时填写的「本次总结侧重提示」', group: 'imessage' },
  { token: '{{cp_notes_delta}}', label: '备忘录：自上次水位线以来勾选保留的各 App 新增手机互动原始记录', group: 'notes' },
  { token: '{{cp_notes_floor_span}}', label: '备忘录：本次手机互动所处的主对话楼层锚点描述', group: 'notes' },
  { token: '{{cp_notes_focus}}', label: '备忘录：玩家选填的本次总结侧重提示（为空自动填默认高信噪比说明）', group: 'notes' },
  { token: '{{cp_img_scene_kind}}', label: '配图生图：配图所属平台与载体（微博/朋友圈/X/Facebook/Reddit/iMessage）', group: 'media' },
  { token: '{{cp_img_author_profile}}', label: '配图生图：发帖人/发图人身份摘要（姓名、账号、大小号属性、通讯录备注）', group: 'media' },
  { token: '{{cp_img_target_caption}}', label: '配图生图：当前点击显影的单张图片文字描述（多图自动注明第 k/N 张防混图）', group: 'media' },
  { token: '{{cp_img_source_context}}', label: '配图生图：靶向上下文切片（完整帖子+前5条评论，或 iMessage 前6后2条对话窗口）', group: 'media' },
  { token: '{{cp_img_candidate_appearances}}', label: '配图生图：相关人物外貌锚点表（优先匹配柏宝绘固定外貌库，其次角色卡/人设）', group: 'media' },
  { token: '{{cp_img_backend_hint}}', label: '配图生图：当前生图通道能力与实时固定 Token 预扣预算账单（画师串+外貌+质量词+独立负面池）', group: 'media' },
  { token: '{{cp_img_user_direction}}', label: '配图生图：玩家在「改词重绘」时输入的额外画面要求（为空则自动跳过纯宏条目）', group: 'media' },
  { token: '{{cp_av_target_profile}}', label: '头像工坊：目标人物身份卡（主账号/匿名小号/主角色/通讯录联系人与简介备注）', group: 'avatar' },
  { token: '{{cp_av_appearance}}', label: '头像工坊：目标人物外貌锚点（优先匹配柏宝绘外貌库含同人身份词，其次外貌锚点本/人设）', group: 'avatar' },
  { token: '{{cp_av_style_mode}}', label: '头像工坊：当前头像模式指令（真实网感人设模式 / 全员露脸肖像模式）', group: 'avatar' },
  { token: '{{cp_av_backend_hint}}', label: '头像工坊：当前头像出图方案能力与实时固定 Token 预扣预算账单（防超限截断与防缩水）', group: 'avatar' },
  { token: '{{cp_av_user_direction}}', label: '头像工坊：玩家为该角色补充的头像偏好要求（为空则自动跳过纯宏条目）', group: 'avatar' },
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
    floorSummaryDepth: clampInt(raw.floorSummaryDepth, 0, 100000, defaults.floorSummaryDepth),
    enableExtPrompts: raw.enableExtPrompts === true,
    enableChatVars: raw.enableChatVars === true,
    customMacroTemplate: redactSecrets(typeof raw.customMacroTemplate === 'string' ? raw.customMacroTemplate : '').trim(),
    autoInjectWhenNoSlot: raw.autoInjectWhenNoSlot !== false,
  };
}

/**
 * Strips all Cyber Phone protocol blocks, `<think>` reasoning blocks, and heavy
 * status-bar `<style>`/`<script>`/HTML comments from a chat message so raw floors
 * stay clean and token-efficient.
 */
/**
 * Strips `<bbi_image>...</bbi_image>` (including attributes, self-closing tags, and
 * half-streamed unclosed trailing blocks) by default when slicing main-chat story text.
 */
export function stripBbiImageBlocks(raw) {
  const s = String(raw ?? '');
  if (!s || !/bbi_image/i.test(s)) return s;
  return s
    .replace(/<bbi_image\b[^>]*\/\s*>/gi, '')
    .replace(/<bbi_image\b[^>]*>[\s\S]*?(?:<\/bbi_image[ \t]*>|$)/gi, '');
}

export function cleanChatMessageForHistory(raw, { extractTags = '', isUser = false } = {}) {
  let text = String(raw || '');
  if (!text) return '';

  // 1. Strip reasoning blocks (<think>, <thinking>, <reasoning>, <analysis>) and <bbi_image> prompt tags
  text = text.replace(/<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi, '');
  text = stripBbiImageBlocks(text);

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
  let s = stripBbiImageBlocks(String(rawInner || ''));
  if (!s) return '';
  const targetsSummaryItself = Array.isArray(targetTags)
    && targetTags.some((t) => String(t || '').toLowerCase() === 'summary');
  // Strip collapsible `<details><summary>🌀摘要</summary>...</details>` header label when inside `<details>`
  if (!targetsSummaryItself && /<details\b/i.test(s)) {
    s = s.replace(/<summary\b[^>]*>[\s\S]{0,120}?<\/summary\s*>/gi, '');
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
  const limit = clampInt(maxFloors, 0, 100000, DEFAULT_FLOOR_SUMMARY_DEPTH);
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
    // Strip <think> and <bbi_image> first so tags mentioned inside reasoning/image prompts are never matched
    const noThink = stripBbiImageBlocks(
      rawBody.replace(/<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi, '')
    );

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

function formatCompactValue(val) {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val).trim();
  }
  try {
    return JSON.stringify(val);
  } catch {
    return '';
  }
}

/**
 * Adapter 1: ST-BaiBai-Book (`globalThis.STBaiBaiBook` Public Read-Only API v1).
 * Zero item-count or character-length caps: preserves all vars, plans, items, scenes, NPCs, lifeDetails, and history.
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

    // 1. State & Protagonist & Vars & Items/Plans/Scenes (100% preserved, no slice caps)
    const stateLines = [];
    if (isPlainObject(snap.state)) {
      const time = formatCompactValue(snap.state.time);
      const locPath = Array.isArray(snap.state.locationPath) && snap.state.locationPath.length
        ? snap.state.locationPath.filter(Boolean).join(' / ')
        : formatCompactValue(snap.state.location);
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
        const v = formatCompactValue(snap.protagonist[k]);
        if (v) pBits.push(`${label}：${v}`);
      }
      if (pBits.length) stateLines.push(`- 主角状态：${pBits.join('；')}`);
    }

    if (isPlainObject(snap.vars) && Object.keys(snap.vars).length > 0) {
      const varEntries = Object.entries(snap.vars)
        .map(([k, v]) => {
          const fv = formatCompactValue(v);
          return fv ? `${k}=${fv}` : '';
        })
        .filter(Boolean);
      if (varEntries.length) stateLines.push(`- 剧情变量：${varEntries.join('；')}`);
    }

    if (Array.isArray(snap.plans) && snap.plans.length > 0) {
      const planBits = snap.plans
        .map((p) => (typeof p === 'string' ? p.trim() : formatCompactValue(p?.title || p?.text || p?.summary || p?.name)))
        .filter(Boolean);
      if (planBits.length) stateLines.push(`- 当前计划/约定：${planBits.join('；')}`);
    }

    if (Array.isArray(snap.items) && snap.items.length > 0) {
      const itemBits = snap.items
        .map((it) => {
          if (typeof it === 'string') return it.trim();
          if (!isPlainObject(it)) return '';
          const name = formatCompactValue(it.name || it.title);
          const desc = formatCompactValue(it.status || it.holder || it.description || it.note);
          return name ? (desc ? `${name}(${desc})` : name) : '';
        })
        .filter(Boolean);
      if (itemBits.length) stateLines.push(`- 关键物品：${itemBits.join('、')}`);
    }

    if (Array.isArray(snap.scenes) && snap.scenes.length > 0) {
      const sceneBits = snap.scenes
        .map((sc) => (typeof sc === 'string' ? sc.trim() : formatCompactValue(sc?.summary || sc?.text || sc?.name || sc?.location)))
        .filter(Boolean);
      if (sceneBits.length) stateLines.push(`- 场景记忆：${sceneBits.join(' / ')}`);
    }

    const stateText = stateLines.length
      ? clampText(`[柏宝书 · 当前剧情状态]\n${redactSecrets(stateLines.join('\n'))}`)
      : '';

    // 2. NPCs (with inner affinity vs outer attitude) + Life Details (all kept intact)
    const npcLines = [];
    if (Array.isArray(snap.npcs) && snap.npcs.length > 0) {
      for (const npc of snap.npcs) {
        if (!isPlainObject(npc)) continue;
        const name = formatCompactValue(npc.name || npc.id);
        if (!name) continue;
        const role = formatCompactValue(npc.identity || npc.role || npc.title || npc.relation);
        const status = formatCompactValue(npc.status || npc.condition || npc.location || npc.summary);
        const affParts = [];
        if (npc.affinityInner !== null && npc.affinityInner !== undefined && BAIBAI_INNER_LABELS[String(npc.affinityInner)]) {
          affParts.push(`内心:${BAIBAI_INNER_LABELS[String(npc.affinityInner)]}`);
        }
        if (npc.affinityOuter !== null && npc.affinityOuter !== undefined && BAIBAI_OUTER_LABELS[String(npc.affinityOuter)]) {
          affParts.push(`外在:${BAIBAI_OUTER_LABELS[String(npc.affinityOuter)]}`);
        }
        const affNote = formatCompactValue(npc.affinityNote);
        if (affNote) affParts.push(affNote);
        const detail = [role, status, affParts.join(' · ')].filter(Boolean).join(' ｜ ');
        npcLines.push(`- ${name}${detail ? `：${detail}` : ''}`);
      }
    }

    if (Array.isArray(snap.lifeDetails) && snap.lifeDetails.length > 0) {
      const detailBits = snap.lifeDetails
        .filter((d) => isPlainObject(d) && d.text && d.tier !== 'archived')
        .map((d) => {
          const subj = d.subject === 'user' || !d.subject ? '主角' : formatCompactValue(d.subject);
          return `${subj}：${formatCompactValue(d.text)}`;
        });
      if (detailBits.length) {
        npcLines.push(`- 人物生活习惯小档案：${detailBits.join('；')}`);
      }
    }

    const npcsText = npcLines.length
      ? clampText(`[柏宝书 · 人物关系与小档案]\n${redactSecrets(npcLines.join('\n'))}`)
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
      ? clampText(`[柏宝书 · 历史剧情脉络摘要]\n${redactSecrets(rawHistory)}`)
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
 * Renders a Horae custom/global/character table in read-only text form.
 * Supports Horae's native `"r-c"` coordinate dictionary (`rows`/`cols` numbers + `data["0-0"]`)
 * with template header (row 0 / col 0) overlay sync, plus array-table fallback. Zero cell/row truncation.
 */
function cleanHoraeCell(val) {
  const s = formatCompactValue(val);
  if (!s) return '';
  return redactSecrets(s).replace(/\r?\n+/g, ' ').trim();
}

function renderHoraeGridTable(tbl, overlayData = null) {
  if (!isPlainObject(tbl)) return '';
  const tName = cleanHoraeCell(tbl.name || tbl.title || tbl.id) || '自定义表';

  // Merge template row-0/col-0 header labels onto per-chat/per-card overlay data (matching Horae _getResolved*Tables)
  let dataObj = null;
  if (isPlainObject(overlayData?.data)) {
    dataObj = { ...overlayData.data };
    if (isPlainObject(tbl.data)) {
      for (const [key, val] of Object.entries(tbl.data)) {
        const parts = key.split('-');
        if (parts.length === 2 && (Number(parts[0]) === 0 || Number(parts[1]) === 0) && val !== undefined && val !== '') {
          dataObj[key] = val;
        }
      }
    }
  } else if (isPlainObject(tbl.data)) {
    dataObj = tbl.data;
  }

  const rowCount = Number(overlayData?.rows ?? tbl.rows);
  const colCount = Number(overlayData?.cols ?? tbl.cols);

  if (dataObj && Number.isFinite(rowCount) && Number.isFinite(colCount) && rowCount >= 1 && colCount >= 1) {
    let lastDataRow = 0;
    for (let r = rowCount - 1; r >= 1; r -= 1) {
      for (let c = 0; c < colCount; c += 1) {
        if (String(dataObj[`${r}-${c}`] || '').trim()) {
          lastDataRow = r;
          break;
        }
      }
      if (lastDataRow > 0) break;
    }
    if (lastDataRow === 0) return '';

    const headers = [];
    for (let c = 0; c < colCount; c += 1) {
      headers.push(cleanHoraeCell(dataObj[`0-${c}`]) || (c === 0 ? '项目' : `列${c}`));
    }
    const bodyRows = [];
    for (let r = 1; r <= lastDataRow; r += 1) {
      const cells = [];
      let hasAny = false;
      for (let c = 0; c < colCount; c += 1) {
        const cell = cleanHoraeCell(dataObj[`${r}-${c}`]);
        if (cell) hasAny = true;
        cells.push(cell);
      }
      if (hasAny) bodyRows.push(cells.join(' | '));
    }
    if (bodyRows.length === 0) return '';
    return `【${tName}】\n表头：${headers.join(' | ')}\n${bodyRows.join('\n')}`;
  }

  // Fallback for array-based table structures (`columns` + `rows` array)
  if (Array.isArray(tbl.rows) && tbl.rows.length > 0) {
    const cols = Array.isArray(tbl.columns)
      ? tbl.columns.map((c) => (typeof c === 'string' ? cleanHoraeCell(c) : cleanHoraeCell(c?.name || c?.label || c?.key))).filter(Boolean)
      : [];
    const renderedRows = tbl.rows.map((row) => {
      if (Array.isArray(row)) return row.map((cell) => cleanHoraeCell(cell)).join(' | ');
      if (isPlainObject(row)) return Object.values(row).map((cell) => cleanHoraeCell(cell)).join(' | ');
      return cleanHoraeCell(row);
    }).filter(Boolean);
    if (renderedRows.length > 0) {
      return `【${tName}】${cols.length ? `\n表头：${cols.join(' | ')}` : ''}\n${renderedRows.join('\n')}`;
    }
  }
  return '';
}

function resolveHoraeOverlay(overlayMap, template) {
  if (!isPlainObject(overlayMap) || !isPlainObject(template)) return null;
  if (template.id && isPlainObject(overlayMap[template.id])) return overlayMap[template.id];
  const nameKey = String(template.name || '').trim();
  if (nameKey && isPlainObject(overlayMap[nameKey])) return overlayMap[nameKey];
  return null;
}

/**
 * Adapter 2: SillyTavern-Horae (`window.Horae` Public Read-Only API + `horae_meta`).
 * Aligns 1:1 with Horae's native `getEvents(0, 'all')` full scan, `autoSummaries` / `_compressedBy`
 * non-destructive compression, tiered timeline retention (100% of 摘要/关键/重要 + recent 一般 per `contextDepth`),
 * full `latest.npcs` / `locationMemory` / cross-floor `agenda` / `relationships`, and all 3 coordinate table layers
 * (`globalTables`, character `charTables`, and chat `customTables`) with zero character/row truncation.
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
  const chat = (typeof horae?.getChat === 'function' ? horae.getChat() : null)
    || (Array.isArray(context?.chat) ? context.chat : []);
  const hasAnyHoraeMeta = Array.isArray(chat) && chat.some((m) => isPlainObject(m?.horae_meta));
  const firstMeta = isPlainObject(chat?.[0]?.horae_meta) ? chat[0].horae_meta : null;

  if (!horae && !firstMeta && !hasAnyHoraeMeta) return empty;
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
    const horaeSettings = typeof horae?.getSettings === 'function' ? horae.getSettings() : null;
    const stateLines = [];
    const latest = typeof horae?.getLatestState === 'function' ? horae.getLatestState() : null;
    if (isPlainObject(latest)) {
      if (isPlainObject(latest.timestamp)) {
        const dt = [latest.timestamp.story_date, latest.timestamp.story_time, latest.timestamp.absolute]
          .map((x) => formatCompactValue(x))
          .filter(Boolean)
          .join(' ');
        if (dt) stateLines.push(`- 剧情时间：${dt}`);
      }
      if (isPlainObject(latest.scene)) {
        const loc = formatCompactValue(latest.scene.location);
        const present = Array.isArray(latest.scene.characters_present)
          ? latest.scene.characters_present.filter(Boolean).join('、')
          : '';
        const atm = formatCompactValue(latest.scene.atmosphere);
        const sceneStr = [loc && `地点：${loc}`, present && `在场：${present}`, atm && `氛围：${atm}`]
          .filter(Boolean)
          .join(' ｜ ');
        if (sceneStr) stateLines.push(`- 当前场景：${sceneStr}`);

        // Include locationMemory description for current location if recorded in firstMeta
        if (loc && isPlainObject(firstMeta?.locationMemory)) {
          const locMem = firstMeta.locationMemory;
          const exactLocDesc = formatCompactValue(locMem[loc]?.desc);
          if (exactLocDesc) {
            stateLines.push(`- 场景记忆（${loc}）：${exactLocDesc}`);
          }
        }
      }
      if (isPlainObject(latest.costumes) && Object.keys(latest.costumes).length > 0) {
        const cBits = Object.entries(latest.costumes)
          .map(([who, outfit]) => {
            const v = formatCompactValue(outfit);
            return v ? `${who}(${v})` : '';
          })
          .filter(Boolean);
        if (cBits.length) stateLines.push(`- 当前服装：${cBits.join('；')}`);
      }
      if (isPlainObject(latest.mood) && Object.keys(latest.mood).length > 0) {
        const mBits = Object.entries(latest.mood)
          .map(([who, m]) => {
            const v = formatCompactValue(m);
            return v ? `${who}:${v}` : '';
          })
          .filter(Boolean);
        if (mBits.length) stateLines.push(`- 角色情绪：${mBits.join('；')}`);
      }
      if (isPlainObject(latest.affection) && Object.keys(latest.affection).length > 0) {
        const aBits = Object.entries(latest.affection)
          .map(([who, val]) => {
            if (typeof val === 'number') return val === 0 ? '' : `${who}:${val > 0 ? `+${val}` : val}`;
            if (typeof val === 'string' && val.trim()) return `${who}:${val.trim()}`;
            if (isPlainObject(val)) {
              const v = formatCompactValue(val.value ?? val.level ?? val.label ?? val.note);
              return v ? `${who}:${v}` : '';
            }
            return '';
          })
          .filter(Boolean);
        if (aBits.length) stateLines.push(`- 好感与关系度：${aBits.join('；')}`);
      }
      // Horae Known NPCs (`latest.npcs`)
      if (isPlainObject(latest.npcs) && Object.keys(latest.npcs).length > 0) {
        const npcBits = [];
        for (const [npcName, info] of Object.entries(latest.npcs)) {
          const cleanName = String(npcName || '').trim();
          if (!cleanName || !isPlainObject(info)) continue;
          const parts = [];
          if (info.job) parts.push(`职业:${formatCompactValue(info.job)}`);
          if (info.relationship) parts.push(`关系:${formatCompactValue(info.relationship)}`);
          if (info.gender) parts.push(`性别:${formatCompactValue(info.gender)}`);
          if (info.age) parts.push(`年龄:${formatCompactValue(info.age)}`);
          if (info.race) parts.push(`种族:${formatCompactValue(info.race)}`);
          if (info.birthday) parts.push(`生日:${formatCompactValue(info.birthday)}`);
          if (Array.isArray(info._aliases) && info._aliases.length > 0) {
            parts.push(`曾用名:${info._aliases.filter(Boolean).join('/')}`);
          }
          if (info.appearance) parts.push(`外貌:${formatCompactValue(info.appearance)}`);
          if (info.personality) parts.push(`性格:${formatCompactValue(info.personality)}`);
          if (info.note) parts.push(`补充:${formatCompactValue(info.note)}`);
          npcBits.push(parts.length > 0 ? `  · ${cleanName}（${parts.join(' ｜ ')}）` : `  · ${cleanName}`);
        }
        if (npcBits.length > 0) {
          stateLines.push(`- 已知人物档案：\n${npcBits.join('\n')}`);
        }
      }
      // Relationship network (`firstMeta.relationships` + `latest.relationships`)
      const relSet = new Set();
      const relSources = [
        ...(Array.isArray(firstMeta?.relationships) ? firstMeta.relationships : []),
        ...(Array.isArray(latest.relationships) ? latest.relationships : []),
      ];
      for (const r of relSources) {
        if (!r) continue;
        if (typeof r === 'string' && r.trim()) {
          relSet.add(r.trim());
        } else if (isPlainObject(r)) {
          if (r.from && r.to) {
            const relType = formatCompactValue(r.type || r.relation || r.label);
            const relNote = formatCompactValue(r.note || r.summary);
            relSet.add(`${r.from}→${r.to}${relType ? `:${relType}` : ''}${relNote ? `(${relNote})` : ''}`);
          } else {
            const fallbackRel = formatCompactValue(r.summary || r.label || r.relation);
            if (fallbackRel) relSet.add(fallbackRel);
          }
        }
      }
      if (relSet.size > 0) {
        stateLines.push(`- 人物关系链：${[...relSet].join('；')}`);
      }
      // Items (`latest.items`)
      if (isPlainObject(latest.items) && Object.keys(latest.items).length > 0) {
        const iBits = Object.entries(latest.items)
          .map(([name, meta]) => {
            if (!isPlainObject(meta)) return name;
            const imp = (meta.importance === '!!' || meta.importance === '关键' || meta.importance === '關鍵')
              ? '[关键]'
              : ((meta.importance === '!' || meta.importance === '重要') ? '[重要]' : '');
            const holder = formatCompactValue(meta.holder);
            const loc = formatCompactValue(meta.location);
            const ownerLoc = [holder, loc && `@${loc}`].filter(Boolean).join('');
            const desc = formatCompactValue(meta.description);
            const sub = [ownerLoc, desc].filter(Boolean).join(' · ');
            return sub ? `${name}${imp}(${sub})` : `${name}${imp}`;
          })
          .filter(Boolean);
        if (iBits.length) stateLines.push(`- 随身/关键物品：${iBits.join('、')}`);
      }
    }

    // Cross-floor Agenda (`chat[0..N].horae_meta.agenda` + `latest.agenda`, excluding done & deleted)
    const deletedAgendaSet = new Set(Array.isArray(firstMeta?._deletedAgendaTexts) ? firstMeta._deletedAgendaTexts : []);
    const seenAgendaTexts = new Set();
    const agendaBits = [];
    const pushAgendaItem = (item) => {
      if (!item) return;
      if (typeof item === 'string') {
        const t = item.trim();
        if (t && !deletedAgendaSet.has(t) && !seenAgendaTexts.has(t)) {
          seenAgendaTexts.add(t);
          agendaBits.push(t);
        }
        return;
      }
      if (!isPlainObject(item) || item.done || item._deleted) return;
      const t = formatCompactValue(item.text || item.title || item.summary);
      if (!t || deletedAgendaSet.has(t) || seenAgendaTexts.has(t)) return;
      seenAgendaTexts.add(t);
      const datePrefix = formatCompactValue(item.date);
      agendaBits.push(datePrefix ? `[${datePrefix}] ${t}` : t);
    };
    if (Array.isArray(chat)) {
      for (let i = 0; i < chat.length; i += 1) {
        const msgAgenda = chat[i]?.horae_meta?.agenda;
        if (Array.isArray(msgAgenda)) msgAgenda.forEach(pushAgendaItem);
      }
    }
    if (Array.isArray(latest?.agenda)) {
      latest.agenda.forEach(pushAgendaItem);
    }
    if (agendaBits.length > 0) {
      stateLines.push(`- 待办与行程：${agendaBits.join('；')}`);
    }

    const stateText = stateLines.length
      ? clampText(`[Horae · 实时剧情状态]\n${redactSecrets(stateLines.join('\n'))}`)
      : '';

    // 1. Pull ALL timeline events (`limit = 0` is mandatory in Horae; `getEvents` iterates ascending from floor 0!)
    let allEvents = [];
    if (typeof horae?.getEvents === 'function') {
      allEvents = horae.getEvents(0, 'all') || [];
    } else if (Array.isArray(chat) && chat.length > 0) {
      for (let i = 0; i < chat.length; i += 1) {
        const meta = chat[i]?.horae_meta;
        if (!isPlainObject(meta) || meta._skipHorae) continue;
        const evts = Array.isArray(meta.events) ? meta.events : (meta.event ? [meta.event] : []);
        evts.forEach((evt, j) => {
          if (evt?.summary || evt?.text) {
            allEvents.push({ messageIndex: i, eventIndex: j, timestamp: meta.timestamp, event: evt });
          }
        });
      }
    } else if (Array.isArray(latest?.events)) {
      allEvents = latest.events;
    }

    // 2. Read `chat[0].horae_meta.autoSummaries` single source of truth & filter `_compressedBy` raw events
    const rawAutoSums = Array.isArray(firstMeta?.autoSummaries) ? firstMeta.autoSummaries : [];
    const activeSumMap = new Map();
    const sumDateRanges = new Map();
    for (const s of rawAutoSums) {
      if (!isPlainObject(s) || !s.id || s.active === false) continue;
      activeSumMap.set(s.id, s);
      if (Array.isArray(s.originalEvents) && s.originalEvents.length > 0) {
        const dates = s.originalEvents.map((oe) => oe?.timestamp?.story_date).filter(Boolean);
        if (dates.length > 0) {
          const first = dates[0];
          const last = dates[dates.length - 1];
          sumDateRanges.set(s.id, first === last ? first : `${first}~${last}`);
        }
      }
    }

    const seenProjectedSumIds = new Set();
    const filteredEvents = [];
    for (const item of allEvents) {
      if (typeof item === 'string') {
        if (item.trim()) filteredEvents.push(item);
        continue;
      }
      if (!isPlainObject(item)) continue;
      const evt = isPlainObject(item.event) ? item.event : item;
      if (evt._compressedBy && activeSumMap.has(evt._compressedBy)) continue;
      if (evt._summaryId) {
        if (!activeSumMap.has(evt._summaryId)) continue;
        seenProjectedSumIds.add(evt._summaryId);
      }
      filteredEvents.push(item);
    }

    // Backfill any active autoSummary not yet projected onto a floor's virtual `events`
    for (const [sumId, s] of activeSumMap.entries()) {
      if (seenProjectedSumIds.has(sumId)) continue;
      const sumText = formatCompactValue(s.summaryText || s.summary || s.title);
      if (!sumText) continue;
      const startFloor = Array.isArray(s.range) && Number.isFinite(Number(s.range[0])) ? Number(s.range[0]) : 1;
      filteredEvents.push({
        messageIndex: startFloor,
        timestamp: s.timestamp || null,
        event: { level: '摘要', isSummary: true, _summaryId: sumId, summary: sumText },
      });
    }

    filteredEvents.sort((a, b) => ((isPlainObject(a) ? a.messageIndex : 0) ?? 0) - ((isPlainObject(b) ? b.messageIndex : 0) ?? 0));

    // 3. Match Horae's native tiered retention: 100% of [摘要 + 关键 + 重要] kept intact; [一般] obeys Horae `contextDepth`
    const depthRaw = Number.parseInt(horaeSettings?.contextDepth, 10);
    const contextDepth = Number.isFinite(depthRaw) ? Math.max(0, depthRaw) : 15;
    const pinnedEvents = [];
    const normalEvents = [];
    for (const item of filteredEvents) {
      if (typeof item === 'string') {
        normalEvents.push(item);
        continue;
      }
      const evt = isPlainObject(item.event) ? item.event : item;
      const lvl = String(evt.level || '').trim();
      const isSum = Boolean(evt.isSummary || lvl === '摘要' || evt._summaryId);
      const isHigh = isSum
        || lvl === '关键'
        || lvl === '關鍵'
        || lvl === '重要'
        || lvl === 'critical'
        || lvl === 'major';
      if (isHigh) pinnedEvents.push(item);
      else normalEvents.push(item);
    }
    const keptNormals = contextDepth > 0 ? normalEvents.slice(-contextDepth) : [];
    const finalTimeline = [...pinnedEvents, ...keptNormals]
      .sort((a, b) => ((isPlainObject(a) ? a.messageIndex : 0) ?? 0) - ((isPlainObject(b) ? b.messageIndex : 0) ?? 0));

    const eventLines = [];
    for (const item of finalTimeline) {
      if (typeof item === 'string') {
        const s = item.trim();
        if (s) eventLines.push(`- ${s}`);
        continue;
      }
      const evt = isPlainObject(item.event) ? item.event : item;
      const sumId = evt._summaryId;
      const isSum = Boolean(evt.isSummary || evt.level === '摘要' || sumId);
      if (isSum) {
        const sumRecord = sumId ? activeSumMap.get(sumId) : null;
        const fullSumText = formatCompactValue(
          sumRecord?.summaryText || sumRecord?.summary || evt.summary || evt.text
        );
        if (!fullSumText) continue;
        const dateSpan = (sumId && sumDateRanges.get(sumId))
          || (isPlainObject(item.timestamp) ? [item.timestamp.story_date, item.timestamp.story_time].filter(Boolean).join(' ') : '');
        const rangeTag = Array.isArray(sumRecord?.range) && sumRecord.range.length >= 2
          ? `#${sumRecord.range[0]}~#${sumRecord.range[1]}`
          : (item.messageIndex !== undefined ? `#${item.messageIndex}` : '');
        const depthBadge = sumRecord?.depth ? `L${sumRecord.depth}` : '';
        const metaTag = [depthBadge, rangeTag, dateSpan].filter(Boolean).join(' · ');
        eventLines.push(`- 📋 [阶段总结${metaTag ? ` ${metaTag}` : ''}] ${fullSumText}`);
      } else {
        const lvl = String(evt.level || '').trim();
        const mark = (lvl === '关键' || lvl === '關鍵' || lvl === 'critical')
          ? '★'
          : ((lvl === '重要' || lvl === 'major') ? '●' : '○');
        const dt = isPlainObject(item.timestamp)
          ? [item.timestamp.story_date, item.timestamp.story_time].filter(Boolean).join(' ')
          : '';
        const floorTag = item.messageIndex !== undefined ? `#${item.messageIndex}` : '';
        const summary = formatCompactValue(evt.summary ?? evt.text);
        if (!summary) continue;
        const head = [floorTag, dt].filter(Boolean).join(' ');
        eventLines.push(`- ${mark}${head ? ` [${head}]` : ''} ${summary}`);
      }
    }

    // 4. Read all 3 Horae custom table layers: Global tables + Character-card tables + Chat-local tables
    const tableLines = [];
    const globalTemplates = Array.isArray(horaeSettings?.globalTables) ? horaeSettings.globalTables : [];
    const globalOverlays = isPlainObject(firstMeta?.globalTableData) ? firstMeta.globalTableData : {};
    for (const tpl of globalTemplates) {
      if (!isPlainObject(tpl) || !String(tpl.name || '').trim()) continue;
      const ov = resolveHoraeOverlay(globalOverlays, tpl);
      const rendered = renderHoraeGridTable(tpl, ov);
      if (rendered) tableLines.push(rendered);
    }

    const charId = context?.characterId;
    const charTemplates = (charId !== null && charId !== undefined && Array.isArray(context?.characters?.[charId]?.data?.extensions?.horae?.charTables))
      ? context.characters[charId].data.extensions.horae.charTables
      : [];
    const charOverlays = isPlainObject(firstMeta?.charTableData) ? firstMeta.charTableData : {};
    for (const tpl of charTemplates) {
      if (!isPlainObject(tpl) || !String(tpl.name || '').trim()) continue;
      const ov = resolveHoraeOverlay(charOverlays, tpl);
      const rendered = renderHoraeGridTable(tpl, ov);
      if (rendered) tableLines.push(rendered);
    }

    const localTables = Array.isArray(firstMeta?.customTables)
      ? firstMeta.customTables
      : (Array.isArray(chat?.horae_tables) ? chat.horae_tables : []);
    for (const tbl of localTables) {
      const rendered = renderHoraeGridTable(tbl);
      if (rendered) tableLines.push(rendered);
    }

    const evParts = [];
    if (eventLines.length) evParts.push(`[Horae · 剧情轨迹与阶段总结]\n${eventLines.join('\n')}`);
    if (tableLines.length) evParts.push(`[Horae · 自定义记忆表格]\n${tableLines.join('\n\n')}`);
    const eventsText = evParts.length ? clampText(redactSecrets(evParts.join('\n\n'))) : '';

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
    blocks.push(`【${friendlyLabel}】\n${clampText(cleaned)}`);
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
      formatted = String(val).trim();
    } else {
      try {
        formatted = JSON.stringify(val, null, 2);
      } catch {
        formatted = '';
      }
    }
    if (!formatted) continue;
    lines.push(formatted.includes('\n') ? `- ${k}：\n${formatted}` : `- ${k}：${formatted}`);
  }

  const text = lines.length
    ? clampText(`[聊天状态变量 / MVU 数据库]\n${redactSecrets(lines.join('\n'))}`)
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

function escapeMarkdownCell(cell) {
  if (cell === null || cell === undefined) return '';
  const raw = typeof cell === 'string' || typeof cell === 'number' || typeof cell === 'boolean'
    ? String(cell)
    : formatCompactValue(cell);
  return redactSecrets(raw)
    .replace(/\r?\n+/g, ' ')
    .replace(/\|/g, '｜')
    .trim();
}

function formatShujukuSheetMarkdown(sheet) {
  if (!isPlainObject(sheet) || !Array.isArray(sheet.content) || sheet.content.length === 0) {
    return null;
  }
  const sheetName = redactSecrets(String(sheet.name || sheet.uid || '未命名表').trim()) || '未命名表';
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
    const headerLabel = escapeMarkdownCell(headerRow[colIdx] ?? `列${colIdx}`) || `列${colIdx}`;
    visibleCols.push({ colIdx, headerLabel });
  }
  if (visibleCols.length === 0) return null;

  const isChronicle = isShujukuSummaryTableName(sheetName);

  // Zero row-count or cell-length truncation: keep 100% of every table row and cell intact
  const lines = [`### 【${sheetName}】（共 ${dataRows.length} 条）`];
  lines.push(`| ${visibleCols.map((c) => c.headerLabel).join(' | ')} |`);
  lines.push(`| ${visibleCols.map(() => '---').join(' | ')} |`);
  for (const row of dataRows) {
    const cells = visibleCols.map((c) => escapeMarkdownCell(row[c.colIdx]));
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
          `[龙血玄黄·数据库 · 剧情大纲与纪要]\n${summarySheets.map((s) => s.markdown).join('\n\n')}`
        )
      : '';

    const charsText = charSheets.length > 0
      ? clampText(
          `[龙血玄黄·数据库 · 角色与人物档案]\n${charSheets.map((s) => s.markdown).join('\n\n')}`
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
  if (context && typeof context === 'object' && text.includes('{{')) {
    const cid = context.characterId;
    const cObj = (cid !== undefined && cid !== null && Array.isArray(context.characters))
      ? context.characters[cid]
      : null;
    if (cObj || 'description' in context || 'personality' in context || 'scenario' in context) {
      const desc = String(context.description ?? cObj?.description ?? cObj?.data?.description ?? '');
      const pers = String(context.personality ?? cObj?.personality ?? cObj?.data?.personality ?? '');
      const scen = String(context.scenario ?? cObj?.scenario ?? cObj?.data?.scenario ?? '');
      text = text
        .replace(/\{\{description\}\}/gi, desc)
        .replace(/\{\{personality\}\}/gi, pers)
        .replace(/\{\{scenario\}\}/gi, scen);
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
  if (!horaeEnabled && Array.isArray(context?.chat) && context.chat.some((m) => isPlainObject(m?.horae_meta))) {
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
  hostWorldbookText = '',
  appWorldbookText = '',
  contactsSummary = '',
  crossAppContextText = '',
  aiPublicDossierText = '',
  imessageContext = null,
  notesContext = null,
  mediaTaggerContext = null,
  avatarStudioContext = null,
  incognitoNoPersona = false,
  maxRequestedHistoryDepth = 0,
  suppressHistory = false,
  enabledForContext = true,
} = {}) {
  const cfg = sanitizeMemoryConfig(memoryConfig);
  const cleanPublicDossier = redactSecrets(String(aiPublicDossierText || '').trim());
  const cleanCrossAppContext = redactSecrets(String(crossAppContextText || '').trim());
  const imCtxSrc = isPlainObject(imessageContext) ? imessageContext : {};
  const normalizedImContext = {
    contactId: String(imCtxSrc.contactId || '').trim(),
    contactName: redactSecrets(String(imCtxSrc.contactName || '').trim()),
    groupMembersText: redactSecrets(String(imCtxSrc.groupMembersText || '').trim()),
    directoryCardText: redactSecrets(String(imCtxSrc.directoryCardText || '').trim()),
    profileText: redactSecrets(String(imCtxSrc.profileText || '').trim()),
    profileRevisionText: redactSecrets(String(imCtxSrc.profileRevisionText || '').trim()),
    memoryFullText: redactSecrets(String(imCtxSrc.memoryFullText || '').trim()),
    relationshipText: redactSecrets(String(imCtxSrc.relationshipText || '').trim()),
    openMattersText: redactSecrets(String(imCtxSrc.openMattersText || '').trim()),
    longTermMemoryText: redactSecrets(String(imCtxSrc.longTermMemoryText || '').trim()),
    recentMessagesText: redactSecrets(String(imCtxSrc.recentMessagesText || '').trim()),
    getRecentMessages: typeof imCtxSrc.getRecentMessages === 'function'
      ? (overrideLimit) => redactSecrets(String(imCtxSrc.getRecentMessages(overrideLimit) || '').trim())
      : () => redactSecrets(String(imCtxSrc.recentMessagesText || '').trim()),
    unsummarizedMessagesText: redactSecrets(String(imCtxSrc.unsummarizedMessagesText || '').trim()),
    summaryFocusText: redactSecrets(String(imCtxSrc.summaryFocusText || '').trim()),
  };
  const notesCtxSrc = isPlainObject(notesContext) ? notesContext : {};
  const rawNotesFocus = redactSecrets(String(notesCtxSrc.focusText || '').trim());
  const normalizedNotesContext = {
    deltaText: redactSecrets(String(notesCtxSrc.deltaText || '').trim()),
    floorSpanText: redactSecrets(String(notesCtxSrc.floorSpanText || '').trim()),
    focusText: rawNotesFocus || '（无额外侧重，请按标准高信噪比原则提取）',
  };
  const mediaCtxSrc = isPlainObject(mediaTaggerContext) ? mediaTaggerContext : {};
  const normalizedMediaContext = {
    sceneKind: redactSecrets(String(mediaCtxSrc.sceneKind || '').trim()),
    authorProfile: redactSecrets(String(mediaCtxSrc.authorProfile || '').trim()),
    targetCaption: redactSecrets(String(mediaCtxSrc.targetCaption || '').trim()),
    sourceContext: redactSecrets(String(mediaCtxSrc.sourceContext || '').trim()),
    candidateAppearances: redactSecrets(String(mediaCtxSrc.candidateAppearances || '').trim()),
    backendHint: redactSecrets(String(mediaCtxSrc.backendHint || '').trim()),
    userDirection: redactSecrets(String(mediaCtxSrc.userDirection || '').trim()),
  };
  const avatarCtxSrc = isPlainObject(avatarStudioContext) ? avatarStudioContext : {};
  const normalizedAvatarContext = {
    targetProfile: redactSecrets(String(avatarCtxSrc.targetProfile || '').trim()),
    appearance: redactSecrets(String(avatarCtxSrc.appearance || '').trim()),
    styleMode: redactSecrets(String(avatarCtxSrc.styleMode || '').trim()),
    backendHint: redactSecrets(String(avatarCtxSrc.backendHint || '').trim()),
    userDirection: redactSecrets(String(avatarCtxSrc.userDirection || '').trim()),
  };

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
      incognitoNoPersona: Boolean(incognitoNoPersona),
      aiPublicDossierText: cleanPublicDossier,
      worldbookText: String(worldbookText || ''),
      hostWorldbookText: String(hostWorldbookText || ''),
      appWorldbookText: String(appWorldbookText || ''),
      contactsSummary: '',
      crossAppContextText: '',
      imessage: normalizedImContext,
      notes: normalizedNotesContext,
      mediaTagger: normalizedMediaContext,
      avatarStudio: normalizedAvatarContext,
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
  const effectiveBeforeMesid = suppressHistory ? chatArray.length : defaultSlice.earliestMesid;

  const baibai = cfg.enableBaiBai
    ? extractBaiBaiMemory({ globalObj, beforeMesid: effectiveBeforeMesid })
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
    userPersona: incognitoNoPersona ? '' : redactSecrets(String(userPersona || '').trim()),
    incognitoNoPersona: Boolean(incognitoNoPersona),
    aiPublicDossierText: cleanPublicDossier,
    worldbookText: String(worldbookText || '').trim(),
    hostWorldbookText: String(hostWorldbookText || '').trim(),
    appWorldbookText: String(appWorldbookText || '').trim(),
    contactsSummary: String(contactsSummary || '').trim(),
    crossAppContextText: cleanCrossAppContext,
    imessage: normalizedImContext,
    notes: normalizedNotesContext,
    mediaTagger: normalizedMediaContext,
    avatarStudio: normalizedAvatarContext,
    expandHostMacros: (txt) => expandHostMacrosSafely(txt, { context, charName, userName }),
  };
}
