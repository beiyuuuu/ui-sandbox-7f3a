import { estimateTokenCount } from './memory-bridge.js';
import { getBuiltinPresetForApp, getBuiltinPresetVariantsForApp, isBuiltinPresetId } from './builtin-presets.js';

export const PRESET_SCOPE_IDS = [
  'weibo',
  'wechat',
  'imessage',
  'imessage_profile',
  'imessage_memory',
  'imessage_group_memory',
  'facebook',
  'forum',
  'live',
  'x',
  'contacts',
  'ai_user',
  'ai_meta',
  'ai_dossier',
  'notes_digest',
  'media_tagger',
  'avatar_studio',
];
export const PRESET_SETTINGS_KEY = 'st_cyber_phone_presets';
export const LOCAL_PRESET_KEY = 'st_cyber_phone_presets_v1';

const VALID_SCOPE_IDS = new Set(PRESET_SCOPE_IDS);
const VALID_ROLES = new Set(['system', 'user', 'assistant']);
const VALID_POSITIONS = new Set(['before', 'after']);
const MAX_ENTRIES_PER_PRESET = 1000;

const PROTOCOL_ANCHOR_TAGS = {
  weibo: '<weibo>...</weibo>（兼容旧版 CYBER_PHONE_WEIBO_START ... CYBER_PHONE_WEIBO_END）',
  wechat: '<wechat-moments>...</wechat-moments>（微信朋友圈）',
  imessage: '<imessage-app>...</imessage-app>',
  imessage_profile: '<imessage_contact_profile>...</imessage_contact_profile>',
  imessage_memory: '<imessage_memory_update>...</imessage_memory_update>',
  imessage_group_memory: '<imessage_memory_update>...</imessage_memory_update>',
  forum: '<reddit_home>...</reddit_home> 或 <reddit_post>...</reddit_post>',
  facebook: '<facebook>...</facebook>',
  live: '<live-room>...</live-room>',
  x: '<x-app>...</x-app>',
  contacts: '<contacts-app>...</contacts-app>（通讯录）',
  ai: '',
  ai_user: '',
  ai_meta: '',
  ai_dossier: '<world_public_commonsense>...</world_public_commonsense>',
  notes_digest: '<notes_digest>...</notes_digest>',
  media_tagger: '<cp_image_gen>...</cp_image_gen>',
  avatar_studio: '<cp_avatar_gen>...</cp_avatar_gen>',
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function clampString(value, maxLen = 200, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function redactSecretStrings(text) {
  return String(text || '')
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_\-]{10,}\b/g, 'sk-[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z\-_]{20,}\b/g, 'AIza[REDACTED]')
    .replace(/\b(api[_-]?key|secret[_-]?key|access[_-]?token|password)\s*[:=]\s*["']?[A-Za-z0-9._\-+/=]{8,}["']?/gi, '$1=[REDACTED]');
}

function sanitizeFiniteNumber(value, min, max, decimals = 3) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const clamped = Math.min(max, Math.max(min, num));
  if (decimals === 0) return Math.round(clamped);
  const factor = 10 ** decimals;
  return Math.round(clamped * factor) / factor;
}

function sanitizeSampling(raw) {
  if (!isPlainObject(raw)) {
    return {
      temperature: null,
      topP: null,
      frequencyPenalty: null,
      presencePenalty: null,
      maxTokens: null,
    };
  }
  return {
    temperature: sanitizeFiniteNumber(raw.temperature ?? raw.temp, 0, 2.5, 3),
    topP: sanitizeFiniteNumber(raw.topP ?? raw.top_p, 0, 1, 3),
    frequencyPenalty: sanitizeFiniteNumber(raw.frequencyPenalty ?? raw.frequency_penalty, -2, 2, 3),
    presencePenalty: sanitizeFiniteNumber(raw.presencePenalty ?? raw.presence_penalty, -2, 2, 3),
    maxTokens: sanitizeFiniteNumber(
      raw.maxTokens ?? raw.openai_max_tokens ?? raw.max_tokens ?? raw.max_new_tokens,
      64,
      32768,
      0
    ),
  };
}

function hasAnySamplingValue(sampling) {
  if (!isPlainObject(sampling)) return false;
  return (
    typeof sampling.temperature === 'number'
    || typeof sampling.topP === 'number'
    || typeof sampling.frequencyPenalty === 'number'
    || typeof sampling.presencePenalty === 'number'
    || typeof sampling.maxTokens === 'number'
  );
}

function sanitizeRole(rawRole) {
  const lowered = String(rawRole || '').trim().toLowerCase();
  return VALID_ROLES.has(lowered) ? lowered : 'system';
}

function sanitizeEntry(raw, fallbackIndex = 0) {
  if (!isPlainObject(raw)) return null;
  const rawContent = typeof raw.content === 'string' ? raw.content : '';
  const cleanContent = redactSecretStrings(rawContent);
  if (!cleanContent.trim()) return null;

  const identifier = clampString(
    String(raw.identifier ?? raw.uid ?? raw.id ?? `entry_${fallbackIndex}`),
    80,
    `entry_${fallbackIndex}`
  );
  const uid = clampString(String(raw.uid ?? raw.id ?? identifier ?? `entry_${fallbackIndex}`), 80, `entry_${fallbackIndex}`);
  const name = clampString(
    redactSecretStrings(raw.name || raw.comment || identifier || `条目 ${fallbackIndex + 1}`),
    180,
    `条目 ${fallbackIndex + 1}`
  );
  const role = sanitizeRole(raw.role);
  const position = VALID_POSITIONS.has(raw.position) ? raw.position : 'before';
  const enabled = raw.enabled !== false && raw.disable !== true;

  return {
    uid,
    identifier,
    name,
    role,
    position,
    enabled,
    content: cleanContent,
  };
}

function sanitizePresetRecord(raw) {
  if (!isPlainObject(raw)) return null;
  const id = clampString(raw.id, 64, '') || `preset_${Date.now()}`;
  const name = clampString(redactSecretStrings(raw.name || '未命名预设'), 80, '未命名预设') || '未命名预设';
  const importedAt = clampString(raw.importedAt, 40, '');
  const sampling = sanitizeSampling(raw.sampling);
  const rawEntries = Array.isArray(raw.entries) ? raw.entries : [];
  const entries = [];
  const seenUids = new Set();

  for (let i = 0; i < rawEntries.length && entries.length < MAX_ENTRIES_PER_PRESET; i += 1) {
    const entry = sanitizeEntry(rawEntries[i], i);
    if (!entry) continue;
    let uid = entry.uid;
    if (seenUids.has(uid)) {
      uid = `${uid}_${i}`;
      entry.uid = uid;
    }
    seenUids.add(uid);
    entries.push(entry);
  }

  if (entries.length === 0 && !hasAnySamplingValue(sampling)) {
    return null;
  }

  return {
    id,
    name,
    isBuiltin: Boolean(raw.isBuiltin) || isBuiltinPresetId(id),
    importedAt,
    sampling,
    entries,
  };
}

function mergeBuiltinWithSavedEntryStates(scopeId, savedPreset) {
  const freshBuiltin = sanitizePresetRecord(getBuiltinPresetForApp(scopeId, savedPreset?.id));
  if (!savedPreset || !Array.isArray(savedPreset.entries)) return freshBuiltin;
  const savedToggleByUid = new Map();
  for (const e of savedPreset.entries) {
    if (e && e.uid) savedToggleByUid.set(String(e.uid), Boolean(e.enabled));
  }
  const mergedEntries = freshBuiltin.entries.map((entry) => ({
    ...entry,
    enabled: savedToggleByUid.has(String(entry.uid))
      ? savedToggleByUid.get(String(entry.uid))
      : entry.enabled,
  }));
  // Never allow 0 enabled entries
  if (!mergedEntries.some((e) => e.enabled)) {
    mergedEntries.forEach((e) => { e.enabled = true; });
  }
  return {
    ...freshBuiltin,
    isBuiltin: true,
    entries: mergedEntries,
  };
}

export function createDefaultOnlinePresets() {
  const result = {};
  for (const scopeId of PRESET_SCOPE_IDS) {
    result[scopeId] = {
      enabled: true,
      useSampling: false,
      preset: sanitizePresetRecord(getBuiltinPresetForApp(scopeId)),
    };
  }
  return result;
}

export function sanitizeOnlinePresets(raw) {
  const defaults = createDefaultOnlinePresets();
  if (!isPlainObject(raw)) return defaults;

  const result = {};
  for (const scopeId of PRESET_SCOPE_IDS) {
    const src = isPlainObject(raw[scopeId]) ? raw[scopeId] : {};
    const parsedSaved = sanitizePresetRecord(src.preset);
    let effectivePreset;
    if (!parsedSaved) {
      effectivePreset = defaults[scopeId].preset;
    } else if (parsedSaved.isBuiltin || isBuiltinPresetId(parsedSaved.id)) {
      effectivePreset = mergeBuiltinWithSavedEntryStates(scopeId, parsedSaved);
    } else {
      if (!parsedSaved.entries.some((e) => e.enabled) && parsedSaved.entries.length > 0) {
        parsedSaved.entries[0].enabled = true;
      }
      effectivePreset = { ...parsedSaved, isBuiltin: false };
    }
    result[scopeId] = {
      enabled: true,
      useSampling: src.useSampling === true,
      preset: effectivePreset,
    };
  }
  return result;
}

function selectPromptOrderList(promptOrderRaw) {
  if (!Array.isArray(promptOrderRaw) || promptOrderRaw.length === 0) return null;

  // Handle flat array of { identifier, enabled } directly
  if (promptOrderRaw.every((item) => isPlainObject(item) && typeof item.identifier === 'string' && !Array.isArray(item.order))) {
    return promptOrderRaw;
  }

  const groups = promptOrderRaw.filter((item) => isPlainObject(item) && Array.isArray(item.order));
  if (groups.length === 0) return null;

  const preferred100001 = groups.find((g) => Number(g.character_id) === 100001);
  if (preferred100001) return preferred100001.order;

  const preferred100000 = groups.find((g) => Number(g.character_id) === 100000);
  if (preferred100000) return preferred100000.order;

  let longest = groups[0];
  for (let i = 1; i < groups.length; i += 1) {
    if (groups[i].order.length > longest.order.length) {
      longest = groups[i];
    }
  }
  return longest.order;
}

function inferPositionWithoutChatHistory(prompt, identifier) {
  if (VALID_POSITIONS.has(prompt?.position)) return prompt.position;
  if (String(identifier || '').trim().toLowerCase() === 'jailbreak') return 'after';
  const injPos = Number(prompt?.injection_position);
  const injDepth = prompt?.injection_depth === undefined ? 0 : Number(prompt.injection_depth);
  if (injPos === 1 && injDepth === 0) return 'after';
  return 'before';
}

const MARKER_CP_IDENTIFIER_RE =
  /^cp_(?:(?:chat_)?history(?:_turns)?(?:::\d{1,4})?|no_history|(?:all_)?memory|no_memory|baibai(?:_(?:state|npcs|history))?|horae(?:_(?:state|events))?|(?:shujuku|acu)(?:_(?:summary|outline|chars)|_sheet::.+)?|floor_summary|summary_tag|tables|ext_prompts|vars|custom_macro|(?:(?:char|app)_)?worldbook|persona|contacts|ai_public_dossier|notes_(?:delta|floor_span|focus)|img_(?:scene_kind|author_profile|target_caption|source_context|candidate_appearances|backend_hint|user_direction)|av_(?:target_profile|appearance|style_mode|backend_hint|user_direction))$/i;

function extractEntriesFromStandardPrompts(parsed) {
  const promptList = Array.isArray(parsed.prompts) ? parsed.prompts : [];
  const byId = new Map();
  promptList.forEach((p, idx) => {
    if (!isPlainObject(p)) return;
    const id = clampString(String(p.identifier ?? p.uid ?? p.id ?? `prompt_${idx}`), 80, `prompt_${idx}`);
    if (!byId.has(id)) {
      byId.set(id, { ...p, _resolvedIdentifier: id });
    }
  });

  const orderList = selectPromptOrderList(parsed.prompt_order);
  const extracted = [];
  const seenUids = new Set();

  if (Array.isArray(orderList) && orderList.length > 0) {
    const chatHistoryIdx = orderList.findIndex(
      (item) => isPlainObject(item) && String(item.identifier || '').trim() === 'chatHistory'
    );

    for (let i = 0; i < orderList.length && extracted.length < MAX_ENTRIES_PER_PRESET; i += 1) {
      const orderItem = orderList[i];
      if (!isPlainObject(orderItem)) continue;
      const identifier = clampString(String(orderItem.identifier || ''), 80, '');
      if (!identifier || !byId.has(identifier)) continue;

      const prompt = byId.get(identifier);
      let rawContent = typeof prompt.content === 'string' ? prompt.content : '';
      if (!rawContent.trim() && MARKER_CP_IDENTIFIER_RE.test(identifier)) {
        rawContent = `{{${identifier}}}`;
      }
      if (prompt.marker === true && !rawContent.trim()) continue;
      if (!rawContent.trim()) continue;

      const enabled = typeof orderItem.enabled === 'boolean'
        ? orderItem.enabled
        : (prompt.enabled !== false && prompt.disable !== true);
      const position = chatHistoryIdx >= 0
        ? (i > chatHistoryIdx ? 'after' : 'before')
        : inferPositionWithoutChatHistory(prompt, identifier);

      const entry = sanitizeEntry(
        {
          uid: identifier,
          identifier,
          name: prompt.name || prompt.comment || identifier,
          role: prompt.role,
          position,
          enabled,
          content: rawContent,
        },
        extracted.length
      );
      if (!entry) continue;
      if (seenUids.has(entry.uid)) {
        entry.uid = `${entry.uid}_${i}`;
      }
      seenUids.add(entry.uid);
      extracted.push(entry);
    }

    if (extracted.length > 0) {
      return extracted;
    }
  }

  // Fallback: walk prompts[] directly when prompt_order is absent or matched nothing
  const chatHistoryIdx = promptList.findIndex(
    (p) => isPlainObject(p) && String(p.identifier || '').trim() === 'chatHistory'
  );
  for (let i = 0; i < promptList.length && extracted.length < MAX_ENTRIES_PER_PRESET; i += 1) {
    const prompt = promptList[i];
    if (!isPlainObject(prompt)) continue;
    const rawId = clampString(String(prompt.identifier ?? prompt.uid ?? prompt.id ?? `prompt_${i}`), 80, `prompt_${i}`);
    let rawContent = typeof prompt.content === 'string' ? prompt.content : '';
    if (!rawContent.trim() && MARKER_CP_IDENTIFIER_RE.test(rawId)) {
      rawContent = `{{${rawId}}}`;
    }
    if (prompt.marker === true && !rawContent.trim()) continue;
    if (!rawContent.trim()) continue;

    const identifier = rawId;
    const position = chatHistoryIdx >= 0
      ? (i > chatHistoryIdx ? 'after' : 'before')
      : inferPositionWithoutChatHistory(prompt, identifier);

    const entry = sanitizeEntry(
      {
        uid: identifier,
        identifier,
        name: prompt.name || prompt.comment || identifier,
        role: prompt.role,
        position,
        enabled: prompt.enabled !== false && prompt.disable !== true,
        content: rawContent,
      },
      extracted.length
    );
    if (!entry) continue;
    if (seenUids.has(entry.uid)) {
      entry.uid = `${entry.uid}_${i}`;
    }
    seenUids.add(entry.uid);
    extracted.push(entry);
  }

  return extracted;
}

function extractEntriesFromSimplePreset(parsed) {
  const extracted = [];
  const seenUids = new Set();

  if (Array.isArray(parsed.entries)) {
    for (let i = 0; i < parsed.entries.length && extracted.length < MAX_ENTRIES_PER_PRESET; i += 1) {
      const item = parsed.entries[i];
      if (!isPlainObject(item)) continue;
      const entry = sanitizeEntry(
        {
          uid: item.uid ?? item.id ?? item.identifier ?? `entry_${i}`,
          identifier: item.identifier ?? item.uid ?? item.id ?? `entry_${i}`,
          name: item.name || item.comment || `条目 ${i + 1}`,
          role: item.role,
          position: inferPositionWithoutChatHistory(item, item.identifier),
          enabled: item.enabled !== false && item.disable !== true,
          content: item.content,
        },
        i
      );
      if (!entry) continue;
      if (seenUids.has(entry.uid)) entry.uid = `${entry.uid}_${i}`;
      seenUids.add(entry.uid);
      extracted.push(entry);
    }
  }

  const simpleFields = [
    { keys: ['system_prompt', 'systemPrompt'], id: 'system_prompt', name: 'System Prompt', position: 'before' },
    { keys: ['main_prompt', 'mainPrompt'], id: 'main_prompt', name: 'Main Prompt', position: 'before' },
    { keys: ['nsfw_prompt', 'nsfwPrompt'], id: 'nsfw_prompt', name: 'NSFW / 风格补充', position: 'before' },
    {
      keys: ['jailbreak_prompt', 'jailbreakPrompt', 'post_history_instructions'],
      id: 'jailbreak',
      name: 'Jailbreak / 后置指令',
      position: 'after',
    },
  ];

  for (const field of simpleFields) {
    let matchedContent = '';
    for (const key of field.keys) {
      if (typeof parsed[key] === 'string' && parsed[key].trim()) {
        matchedContent = parsed[key];
        break;
      }
    }
    if (!matchedContent) continue;
    const entry = sanitizeEntry(
      {
        uid: field.id,
        identifier: field.id,
        name: field.name,
        role: 'system',
        position: field.position,
        enabled: true,
        content: matchedContent,
      },
      extracted.length
    );
    if (entry && !seenUids.has(entry.uid)) {
      seenUids.add(entry.uid);
      extracted.push(entry);
    }
  }

  return extracted;
}

/**
 * Parses standard SillyTavern Chat Completion Preset JSON (`prompts[]` + `prompt_order[]` + sampling)
 * or simplified preset JSON (`system_prompt`/`main_prompt`/`nsfw_prompt`/`jailbreak_prompt`/`entries`).
 * Strictly allow-lists fields and strips any API keys/secrets. Never throws uncaught.
 */
export function parseOnlinePresetJson(jsonText, fileName = '') {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, preset: null, entryCount: 0, error: '预设文件内容为空' };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    return {
      ok: false,
      preset: null,
      entryCount: 0,
      error: `预设 JSON 解析失败：${error instanceof Error ? error.message : String(error)}`,
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      preset: null,
      entryCount: 0,
      error: '预设 JSON 根节点必须是对象（支持标准 SillyTavern Chat Completion Preset 或简易预设）',
    };
  }

  const sampling = sanitizeSampling(parsed);
  const entries = Array.isArray(parsed.prompts)
    ? extractEntriesFromStandardPrompts(parsed)
    : extractEntriesFromSimplePreset(parsed);

  if (entries.length === 0 && !hasAnySamplingValue(sampling)) {
    return {
      ok: false,
      preset: null,
      entryCount: 0,
      error: '未在预设 JSON 中找到有效的提示词条目或采样参数',
    };
  }

  const cleanFileName = clampString(String(fileName || '').replace(/\.json$/i, ''), 80, '');
  const presetName = clampString(
    redactSecretStrings(parsed.name || parsed.preset_name || parsed.title || cleanFileName || '未命名线上预设'),
    80,
    '未命名线上预设'
  ) || '未命名线上预设';

  const preset = {
    id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: presetName,
    importedAt: new Date().toISOString(),
    sampling,
    entries,
  };

  return {
    ok: true,
    preset,
    entryCount: entries.length,
    error: null,
  };
}

export function importPresetForScope(presetsState, { scopeId, fileName = '', jsonText = '' } = {}) {
  const next = sanitizeOnlinePresets(presetsState);
  if (!VALID_SCOPE_IDS.has(scopeId)) {
    return { ok: false, state: next, message: `不支持的预设作用域：${String(scopeId || '')}` };
  }

  const parsed = parseOnlinePresetJson(jsonText, fileName);
  if (!parsed.ok || !parsed.preset) {
    return { ok: false, state: next, message: parsed.error || '导入线上预设失败' };
  }

  const scope = next[scopeId];
  scope.preset = { ...parsed.preset, isBuiltin: false };
  scope.enabled = true;
  if (hasAnySamplingValue(parsed.preset.sampling)) {
    scope.useSampling = true;
  }

  return {
    ok: true,
    state: next,
    presetName: parsed.preset.name,
    entryCount: parsed.entryCount,
    message: `已导入自定义预设「${parsed.preset.name}」（${parsed.entryCount} 条提示词）`,
  };
}

/**
 * Restores the factory built-in default preset for `scopeId` (presets can never be deleted to empty).
 */
export function restoreBuiltinPresetForScope(presetsState, { scopeId, variantId = '' } = {}) {
  const next = sanitizeOnlinePresets(presetsState);
  if (VALID_SCOPE_IDS.has(scopeId)) {
    next[scopeId].preset = sanitizePresetRecord(getBuiltinPresetForApp(scopeId, variantId));
    next[scopeId].enabled = true;
  }
  return next;
}

// Backward-compatible alias: removing a custom preset restores the built-in default preset
export function removePresetForScope(presetsState, { scopeId } = {}) {
  return restoreBuiltinPresetForScope(presetsState, { scopeId });
}

export function setPresetScopeEnabled(presetsState, { scopeId } = {}) {
  const next = sanitizeOnlinePresets(presetsState);
  if (VALID_SCOPE_IDS.has(scopeId)) {
    next[scopeId].enabled = true;
  }
  return next;
}

export function setPresetScopeUseSampling(presetsState, { scopeId, useSampling } = {}) {
  const next = sanitizeOnlinePresets(presetsState);
  if (VALID_SCOPE_IDS.has(scopeId)) {
    next[scopeId].useSampling = Boolean(useSampling);
  }
  return next;
}

export const LIVE_IMAGE_PRESET_ENTRY_UID = 'cp_live_image_gen_addon';
const LIVE_IMAGE_ENTRY_UID_SET = new Set([
  LIVE_IMAGE_PRESET_ENTRY_UID,
  'cp_live_cot_image',
]);

function isExplicitLiveImageUidEntry(entry) {
  if (!isPlainObject(entry)) return false;
  const uid = String(entry.uid || '').trim();
  const ident = String(entry.identifier || '').trim();
  return LIVE_IMAGE_ENTRY_UID_SET.has(uid) || LIVE_IMAGE_ENTRY_UID_SET.has(ident);
}

function isLiveIgnitionEntry(entry) {
  if (!isPlainObject(entry)) return false;
  const uid = String(entry.uid || '').trim();
  const ident = String(entry.identifier || '').trim();
  if (uid === 'cp_live_cot_ignition' || ident === 'cp_live_cot_ignition') return true;
  return typeof entry.content === 'string' && /<output_contract>/i.test(entry.content);
}

function findLiveImagePresetEntries(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const explicit = list.filter(isExplicitLiveImageUidEntry);
  if (explicit.length > 0) return explicit;
  return list.filter(
    (entry) => (
      isPlainObject(entry)
      && !isLiveIgnitionEntry(entry)
      && typeof entry.content === 'string'
      && /<cp_image_gen>/i.test(entry.content)
    )
  );
}

function isLiveImagePresetEntry(entry, allEntries = null) {
  if (!isPlainObject(entry) || isLiveIgnitionEntry(entry)) return false;
  if (isExplicitLiveImageUidEntry(entry)) return true;
  if (Array.isArray(allEntries) && allEntries.some(isExplicitLiveImageUidEntry)) {
    return false;
  }
  return typeof entry.content === 'string' && /<cp_image_gen>/i.test(entry.content);
}

/**
 * Checks whether the TikTok LIVE preset currently has its synchronous continuation
 * image-generation entry (`cp_live_image_gen_addon` / `<cp_image_gen>`) enabled.
 */
export function isLiveImagePresetEnabled(presetsState) {
  const effective = resolveEffectiveOnlinePreset(presetsState, 'live');
  const entries = Array.isArray(effective?.preset?.entries) ? effective.preset.entries : [];
  const matched = findLiveImagePresetEntries(entries);
  if (matched.length === 0) return false;
  return matched.some((e) => e.enabled !== false);
}

/**
 * Toggles the TikTok LIVE continuation image-generation preset entry (and any paired CoT
 * image entry) in two-way sync with the Live Room `•••` menu switch.
 * If the user previously imported an older custom `live` preset without `cp_live_image_gen_addon`,
 * turning it ON cleanly injects the built-in `cp_live_image_gen_addon` entry right before the
 * trailing CoT ignition entry.
 */
export function setLiveImagePresetEnabled(presetsState, enabled) {
  const next = sanitizeOnlinePresets(presetsState);
  if (!next.live?.preset) return next;
  const nextEnabled = Boolean(enabled);
  const entries = next.live.preset.entries;
  const matched = findLiveImagePresetEntries(entries);

  if (matched.length === 0) {
    if (!nextEnabled) return next;
    const builtinLive = sanitizePresetRecord(getBuiltinPresetForApp('live'));
    const addonTemplate = (builtinLive?.entries || []).find(
      (e) => e && (e.uid === LIVE_IMAGE_PRESET_ENTRY_UID || e.identifier === LIVE_IMAGE_PRESET_ENTRY_UID)
    );
    if (!addonTemplate) return next;
    const injected = { ...deepClone(addonTemplate), enabled: true };
    let lastAfterIdx = -1;
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      if (entries[i]?.position === 'after') {
        lastAfterIdx = i;
        break;
      }
    }
    if (lastAfterIdx >= 0) {
      entries.splice(lastAfterIdx, 0, injected);
    } else {
      entries.push(injected);
    }
    return next;
  }

  const matchedSet = new Set(matched);
  if (!nextEnabled) {
    const nonImageEnabledCount = entries.filter(
      (e) => !matchedSet.has(e) && e.enabled !== false
    ).length;
    if (nonImageEnabledCount === 0) {
      return next;
    }
  }

  for (const entry of matched) {
    entry.enabled = nextEnabled;
  }
  return next;
}

export function setPresetEntryEnabled(presetsState, { scopeId, entryUid, enabled } = {}) {
  const next = sanitizeOnlinePresets(presetsState);
  if (!VALID_SCOPE_IDS.has(scopeId) || !next[scopeId].preset) return next;
  const entries = next[scopeId].preset.entries;
  const entry = entries.find((e) => String(e.uid) === String(entryUid));
  if (entry) {
    if (scopeId === 'live' && isLiveImagePresetEntry(entry, entries)) {
      return setLiveImagePresetEnabled(next, Boolean(enabled));
    }
    const nextEnabled = Boolean(enabled);
    if (!nextEnabled) {
      const otherEnabledCount = entries.filter((e) => e !== entry && e.enabled !== false).length;
      if (otherEnabledCount === 0) {
        return next; // Never allow disabling the very last active entry
      }
    }
    entry.enabled = nextEnabled;
  }
  return next;
}

function promotePresetToEditableCustom(scope, scopeId) {
  if (!scope?.preset) return;
  if (scope.preset.isBuiltin || isBuiltinPresetId(scope.preset.id)) {
    scope.preset.isBuiltin = false;
    scope.preset.id = `custom_edit_${scopeId}_${Date.now().toString(36)}`;
    if (!scope.preset.importedAt) {
      scope.preset.importedAt = Date.now();
    }
  }
}

/**
 * Updates an existing preset entry's `name`, `role`, `position`, `content`, or `enabled` in place.
 * If the scope was still on the factory built-in preset, automatically clones/promotes it to a
 * user-editable preset while keeping "恢复内置默认" available.
 */
export function updatePresetEntry(
  presetsState,
  { scopeId, entryUid, name, role, position, content, enabled } = {}
) {
  const next = sanitizeOnlinePresets(presetsState);
  if (!VALID_SCOPE_IDS.has(scopeId) || !next[scopeId]?.preset) {
    return { ok: false, state: next, entry: null, message: '未找到对应的预设作用域' };
  }
  const scope = next[scopeId];
  const entries = scope.preset.entries;
  const targetKey = String(entryUid ?? '');
  const entry = entries.find(
    (e) => String(e.uid) === targetKey || String(e.identifier) === targetKey
  );
  if (!entry) {
    return { ok: false, state: next, entry: null, message: '未找到要编辑的预设条目' };
  }

  if (content !== undefined) {
    const cleanedContent = redactSecretStrings(String(content ?? '')).replace(/\r\n?/g, '\n').trim();
    if (!cleanedContent) {
      return { ok: false, state: next, entry: null, message: '预设条目正文不能为空' };
    }
    entry.content = cleanedContent.slice(0, 60000);
  }
  if (name !== undefined) {
    const cleanedName = clampString(String(name ?? ''), 160, '');
    if (cleanedName) entry.name = cleanedName;
  }
  if (role !== undefined && VALID_ROLES.has(String(role).toLowerCase())) {
    entry.role = String(role).toLowerCase();
  }
  if (position !== undefined && VALID_POSITIONS.has(String(position).toLowerCase())) {
    entry.position = String(position).toLowerCase();
  }
  if (typeof enabled === 'boolean') {
    if (!enabled) {
      const otherEnabled = entries.filter((e) => e !== entry && e.enabled !== false).length;
      if (otherEnabled === 0) {
        return { ok: false, state: next, entry: null, message: '至少需要保留 1 条启用的提示词条目' };
      }
    }
    entry.enabled = enabled;
  }

  promotePresetToEditableCustom(scope, scopeId);
  return {
    ok: true,
    state: next,
    entry: deepClone(entry),
    message: `已保存预设条目「${entry.name}」`,
  };
}

export function createPresetEntry(
  presetsState,
  { scopeId, name = '新增自定义条目', role = 'system', position = 'before', content = '', enabled = true } = {}
) {
  const next = sanitizeOnlinePresets(presetsState);
  if (!VALID_SCOPE_IDS.has(scopeId) || !next[scopeId]?.preset) {
    return { ok: false, state: next, entry: null, message: '未找到对应的预设作用域' };
  }
  const scope = next[scopeId];
  if (scope.preset.entries.length >= MAX_ENTRIES_PER_PRESET) {
    return { ok: false, state: next, entry: null, message: '预设条目数量已达上限' };
  }
  const cleanedContent = redactSecretStrings(String(content ?? '')).replace(/\r\n?/g, '\n').trim();
  if (!cleanedContent) {
    return { ok: false, state: next, entry: null, message: '新增条目的正文不能为空' };
  }
  const cleanRole = VALID_ROLES.has(String(role).toLowerCase()) ? String(role).toLowerCase() : 'system';
  const cleanPos = VALID_POSITIONS.has(String(position).toLowerCase()) ? String(position).toLowerCase() : 'before';
  const uid = `cp_custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const newEntry = {
    uid,
    identifier: uid,
    name: clampString(String(name || ''), 160, '新增自定义条目') || '新增自定义条目',
    role: cleanRole,
    position: cleanPos,
    enabled: enabled !== false,
    content: cleanedContent.slice(0, 60000),
  };

  if (cleanPos === 'before') {
    const firstAfterIdx = scope.preset.entries.findIndex((e) => e.position === 'after');
    if (firstAfterIdx >= 0) {
      scope.preset.entries.splice(firstAfterIdx, 0, newEntry);
    } else {
      scope.preset.entries.push(newEntry);
    }
  } else {
    scope.preset.entries.push(newEntry);
  }

  promotePresetToEditableCustom(scope, scopeId);
  return {
    ok: true,
    state: next,
    entry: deepClone(newEntry),
    message: `已新增预设条目「${newEntry.name}」`,
  };
}

export function deletePresetEntry(presetsState, { scopeId, entryUid } = {}) {
  const next = sanitizeOnlinePresets(presetsState);
  if (!VALID_SCOPE_IDS.has(scopeId) || !next[scopeId]?.preset) {
    return { ok: false, state: next, message: '未找到对应的预设作用域' };
  }
  const scope = next[scopeId];
  const entries = scope.preset.entries;
  const targetKey = String(entryUid ?? '');
  const idx = entries.findIndex(
    (e) => String(e.uid) === targetKey || String(e.identifier) === targetKey
  );
  if (idx < 0) {
    return { ok: false, state: next, message: '未找到要删除的预设条目' };
  }
  if (entries.length <= 1) {
    return { ok: false, state: next, message: '预设至少需保留 1 条提示词条目' };
  }
  const remainingEnabled = entries.filter((e, i) => i !== idx && e.enabled !== false).length;
  if (remainingEnabled === 0) {
    return { ok: false, state: next, message: '不能删除最后一条处于启用状态的条目' };
  }
  const [removed] = entries.splice(idx, 1);
  promotePresetToEditableCustom(scope, scopeId);
  return {
    ok: true,
    state: next,
    message: `已删除预设条目「${removed?.name || targetKey}」`,
  };
}

export function exportPresetToStJson(presetsState, scopeId) {
  const resolved = resolveEffectiveOnlinePreset(presetsState, scopeId);
  const preset = resolved.preset || sanitizePresetRecord(getBuiltinPresetForApp(scopeId));
  const beforeEntries = preset.entries.filter((e) => e.position !== 'after');
  const afterEntries = preset.entries.filter((e) => e.position === 'after');

  const prompts = [
    ...beforeEntries.map((e, idx) => ({
      identifier: e.identifier || e.uid || `before_${idx}`,
      name: e.name,
      system_prompt: false,
      marker: false,
      enabled: Boolean(e.enabled),
      role: e.role,
      content: e.content,
      injection_position: 0,
      injection_depth: 4,
      injection_order: 100 + idx,
    })),
    {
      identifier: 'chatHistory',
      name: 'Chat History (App Runtime State & Button Action)',
      system_prompt: true,
      marker: true,
      content: '',
    },
    ...afterEntries.map((e, idx) => ({
      identifier: e.identifier || e.uid || `after_${idx}`,
      name: e.name,
      system_prompt: false,
      marker: false,
      enabled: Boolean(e.enabled),
      role: e.role,
      content: e.content,
      injection_position: 1,
      injection_depth: 0,
      injection_order: 100 + idx,
    })),
  ];

  const order = prompts.map((p) => ({
    identifier: p.identifier,
    enabled: p.identifier === 'chatHistory' ? true : Boolean(p.enabled),
  }));

  const payload = {
    name: preset.name,
    temperature: preset.sampling?.temperature ?? 1,
    top_p: preset.sampling?.topP ?? 0.95,
    frequency_penalty: preset.sampling?.frequencyPenalty ?? 0,
    presence_penalty: preset.sampling?.presencePenalty ?? 0,
    openai_max_tokens: preset.sampling?.maxTokens ?? 8192,
    prompts,
    prompt_order: [{ character_id: 100001, order }],
  };

  return {
    fileName: `cyberphone_${scopeId}_preset.json`,
    presetName: preset.name,
    jsonText: JSON.stringify(payload, null, 2),
  };
}

export function resolveEffectiveOnlinePreset(presetsState, appId) {
  const safe = sanitizeOnlinePresets(presetsState);
  const mappedId = appId === 'ai' ? 'ai_user' : appId;
  const targetScope = VALID_SCOPE_IDS.has(mappedId) ? mappedId : 'weibo';
  const appScope = safe[targetScope];
  const preset = appScope?.preset || sanitizePresetRecord(getBuiltinPresetForApp(targetScope));
  const isBuiltin = Boolean(preset.isBuiltin) || isBuiltinPresetId(preset.id);

  return {
    source: isBuiltin ? 'builtin' : 'self',
    scopeId: targetScope,
    useSampling: Boolean(appScope?.useSampling),
    preset,
  };
}

export function buildPresetsViewModel(presetsState) {
  const safe = sanitizeOnlinePresets(presetsState);
  const vm = {};

  for (const scopeId of PRESET_SCOPE_IDS) {
    const scope = safe[scopeId];
    const effective = resolveEffectiveOnlinePreset(safe, scopeId);
    const preset = effective.preset;
    const isBuiltin = effective.source === 'builtin';

    const rawVariants = getBuiltinPresetVariantsForApp(scopeId);
    const builtinVariants = rawVariants.map((v) => ({
      ...v,
      active: Boolean(isBuiltin && preset.id === v.presetId),
    }));

    vm[scopeId] = {
      enabled: true,
      isBuiltin,
      useSampling: Boolean(scope.useSampling),
      effectiveSource: effective.source,
      builtinVariants,
      preset: {
        id: preset.id,
        name: preset.name,
        isBuiltin,
        importedAt: preset.importedAt,
        sampling: { ...preset.sampling },
        entries: preset.entries.map((entry) => {
          const rawStr = String(entry.content || '');
          const singleLine = rawStr.replace(/\s+/g, ' ').trim();
          const contentPreview = singleLine.length > 100 ? `${singleLine.slice(0, 100)}…` : singleLine;
          return {
            uid: entry.uid,
            identifier: entry.identifier,
            name: entry.name,
            role: entry.role,
            position: entry.position,
            enabled: Boolean(entry.enabled),
            contentPreview,
            fullContent: rawStr,
            charCount: rawStr.length,
            hasDynamicSlots: ANY_CP_SLOT_RE.test(rawStr),
          };
        }),
      },
    };
  }

  return vm;
}

function substituteMacros(content, charName, userName) {
  let out = String(content || '');
  if (charName) out = out.replace(/\{\{char\}\}/gi, charName);
  if (userName) out = out.replace(/\{\{user\}\}/gi, userName);
  return out;
}

const HISTORY_SLOT_RE = /\{\{\s*cp_(?:chat_)?history(?:_turns)?(?:::(\d{1,4}))?(?:::([^}]+))?\s*\}\}/gi;
const NO_HISTORY_SLOT_RE = /\{\{\s*cp_no_history\s*\}\}/gi;
const MEMORY_SLOT_RE =
  /\{\{\s*cp_(?:(?:all_)?memory|baibai(?:_(?:state|npcs|history))?|horae(?:_(?:state|events))?|(?:shujuku|acu)(?:_(?:summary|outline|chars)|_sheet::[^}]+)?|(?:floor_summary|summary_tag)(?:::[^}]+)?|tables|ext_prompts|vars|custom_macro)\s*\}\}/gi;
const SHUJUKU_SLOT_RE = /\{\{\s*cp_(?:shujuku|acu)(?:_(?:summary|outline|chars)|_sheet::[^}]+)?\s*\}\}/gi;
const NO_MEMORY_SLOT_RE = /\{\{\s*cp_no_memory\s*\}\}/gi;
const WORLDBOOK_SLOT_RE = /\{\{\s*cp_(?:(?:char|app)_)?worldbook\s*\}\}/gi;
const CONTACTS_SLOT_RE = /\{\{\s*cp_contacts\s*\}\}/gi;
const PERSONA_SLOT_RE = /\{\{\s*cp_persona\s*\}\}/gi;
const PUBLIC_DOSSIER_SLOT_RE = /\{\{\s*cp_ai_public_dossier\s*\}\}/gi;
const CROSS_APP_SLOT_RE = /\{\{\s*cp_cross_app\s*\}\}/gi;
const NO_CROSS_APP_SLOT_RE = /\{\{\s*cp_no_cross_app\s*\}\}/gi;
const IM_PROFILE_SLOT_RE = /\{\{\s*cp_im_contact_profile\s*\}\}/gi;
const IM_PROFILE_REVISION_SLOT_RE = /\{\{\s*cp_im_profile_revision\s*\}\}/gi;
const IM_MEMORY_SLOT_RE = /\{\{\s*cp_im_(?:contact_memory|relationship|open_matters|long_term_memory)\s*\}\}/gi;
const IM_RECENT_MSGS_SLOT_RE = /\{\{\s*cp_im_recent_messages(?:::(\d{1,4}))?\s*\}\}/gi;
const IM_UNSUMMARIZED_SLOT_RE = /\{\{\s*cp_im_unsummarized_messages\s*\}\}/gi;
const IM_DIRECTORY_CARD_SLOT_RE = /\{\{\s*cp_im_directory_card\s*\}\}/gi;
const IM_SUMMARY_FOCUS_SLOT_RE = /\{\{\s*cp_im_summary_focus\s*\}\}/gi;
const IM_CONTACT_NAME_SLOT_RE = /\{\{\s*cp_im_contact_name\s*\}\}/gi;
const IM_GROUP_MEMBERS_SLOT_RE = /\{\{\s*cp_im_group_members\s*\}\}/gi;
const NOTES_DELTA_SLOT_RE = /\{\{\s*cp_notes_delta\s*\}\}/gi;
const NOTES_FLOOR_SPAN_SLOT_RE = /\{\{\s*cp_notes_floor_span\s*\}\}/gi;
const NOTES_FOCUS_SLOT_RE = /\{\{\s*cp_notes_focus\s*\}\}/gi;
const IMG_SLOTS_RE = /\{\{\s*cp_img_(?:scene_kind|author_profile|target_caption|source_context|candidate_appearances|backend_hint|user_direction)\s*\}\}/gi;
const AV_SLOTS_RE = /\{\{\s*cp_av_(?:target_profile|appearance|style_mode|backend_hint|user_direction)\s*\}\}/gi;
const PURE_HISTORY_TURNS_RE = /^\s*\{\{\s*cp_history_turns(?:::(\d{1,4}))?(?:::([^}]+))?\s*\}\}\s*$/i;
const ANY_CP_SLOT_RE = /\{\{\s*cp_[a-z0-9_]+(?:::[^}]+)?\s*\}\}/i;

/**
 * Inspects the active online preset for `appId` so callers know whether the preset
 * explicitly places history, memory plugins, worldbook, or contacts via `{{cp_*}}` slots.
 */
export function inspectPresetSlots(presetsState, appId) {
  const effective = resolveEffectiveOnlinePreset(presetsState, appId);
  const info = {
    hasPreset: Boolean(effective.source !== 'none' && effective.preset),
    effectiveSource: effective.source,
    presetName: effective.preset?.name || '',
    usesHistorySlot: false,
    suppressesHistory: false,
    maxRequestedHistoryDepth: 0,
    usesMemorySlot: false,
    usesShujukuSlot: false,
    suppressesMemory: false,
    usesWorldbookSlot: false,
    usesContactsSlot: false,
    usesCrossAppSlot: false,
    suppressesCrossApp: false,
    usesPersonaSlot: false,
    usesAiPublicDossierSlot: false,
    usesImContactProfileSlot: false,
    usesImProfileRevisionSlot: false,
    usesImContactMemorySlot: false,
    usesImRecentMessagesSlot: false,
    usesImUnsummarizedSlot: false,
    usesImDirectoryCardSlot: false,
    usesImSummaryFocusSlot: false,
    usesNotesDeltaSlot: false,
    usesNotesFloorSpanSlot: false,
    usesNotesFocusSlot: false,
    usesMediaTaggerSlot: false,
    usesAvatarStudioSlot: false,
    activeSlotNames: [],
  };
  if (!info.hasPreset) return info;

  const slotSet = new Set();
  for (const entry of effective.preset.entries) {
    if (!entry || entry.enabled === false || typeof entry.content !== 'string') continue;
    const txt = entry.content;

    let hm;
    HISTORY_SLOT_RE.lastIndex = 0;
    while ((hm = HISTORY_SLOT_RE.exec(txt)) !== null) {
      info.usesHistorySlot = true;
      slotSet.add(hm[0].replace(/\s+/g, ''));
      if (hm[1] !== undefined) {
        const n = Number(hm[1]);
        if (Number.isFinite(n) && n > info.maxRequestedHistoryDepth) {
          info.maxRequestedHistoryDepth = Math.min(2000, n);
        }
      }
    }
    NO_HISTORY_SLOT_RE.lastIndex = 0;
    if (NO_HISTORY_SLOT_RE.test(txt)) {
      info.suppressesHistory = true;
      slotSet.add('{{cp_no_history}}');
    }

    let mm;
    MEMORY_SLOT_RE.lastIndex = 0;
    while ((mm = MEMORY_SLOT_RE.exec(txt)) !== null) {
      info.usesMemorySlot = true;
      slotSet.add(mm[0].trim().replace(/^\{\{\s*/, '{{').replace(/\s*\}\}$/, '}}'));
    }
    SHUJUKU_SLOT_RE.lastIndex = 0;
    if (SHUJUKU_SLOT_RE.test(txt)) {
      info.usesShujukuSlot = true;
    }
    NO_MEMORY_SLOT_RE.lastIndex = 0;
    if (NO_MEMORY_SLOT_RE.test(txt)) {
      info.suppressesMemory = true;
      slotSet.add('{{cp_no_memory}}');
    }

    WORLDBOOK_SLOT_RE.lastIndex = 0;
    let wm;
    while ((wm = WORLDBOOK_SLOT_RE.exec(txt)) !== null) {
      info.usesWorldbookSlot = true;
      slotSet.add(wm[0].trim().replace(/^\{\{\s*/, '{{').replace(/\s*\}\}$/, '}}'));
    }
    CONTACTS_SLOT_RE.lastIndex = 0;
    if (CONTACTS_SLOT_RE.test(txt)) {
      info.usesContactsSlot = true;
      slotSet.add('{{cp_contacts}}');
    }
    CROSS_APP_SLOT_RE.lastIndex = 0;
    if (CROSS_APP_SLOT_RE.test(txt)) {
      info.usesCrossAppSlot = true;
      slotSet.add('{{cp_cross_app}}');
    }
    NO_CROSS_APP_SLOT_RE.lastIndex = 0;
    if (NO_CROSS_APP_SLOT_RE.test(txt)) {
      info.suppressesCrossApp = true;
      slotSet.add('{{cp_no_cross_app}}');
    }
    PERSONA_SLOT_RE.lastIndex = 0;
    if (PERSONA_SLOT_RE.test(txt)) {
      info.usesPersonaSlot = true;
      slotSet.add('{{cp_persona}}');
    }
    PUBLIC_DOSSIER_SLOT_RE.lastIndex = 0;
    if (PUBLIC_DOSSIER_SLOT_RE.test(txt)) {
      info.usesAiPublicDossierSlot = true;
      slotSet.add('{{cp_ai_public_dossier}}');
    }
    IM_PROFILE_SLOT_RE.lastIndex = 0;
    if (IM_PROFILE_SLOT_RE.test(txt)) {
      info.usesImContactProfileSlot = true;
      slotSet.add('{{cp_im_contact_profile}}');
    }
    IM_PROFILE_REVISION_SLOT_RE.lastIndex = 0;
    if (IM_PROFILE_REVISION_SLOT_RE.test(txt)) {
      info.usesImProfileRevisionSlot = true;
      slotSet.add('{{cp_im_profile_revision}}');
    }
    IM_MEMORY_SLOT_RE.lastIndex = 0;
    let imm;
    while ((imm = IM_MEMORY_SLOT_RE.exec(txt)) !== null) {
      info.usesImContactMemorySlot = true;
      slotSet.add(imm[0].trim().replace(/^\{\{\s*/, '{{').replace(/\s*\}\}$/, '}}'));
    }
    IM_RECENT_MSGS_SLOT_RE.lastIndex = 0;
    let irm;
    while ((irm = IM_RECENT_MSGS_SLOT_RE.exec(txt)) !== null) {
      info.usesImRecentMessagesSlot = true;
      slotSet.add(irm[0].trim().replace(/^\{\{\s*/, '{{').replace(/\s*\}\}$/, '}}'));
    }
    IM_UNSUMMARIZED_SLOT_RE.lastIndex = 0;
    if (IM_UNSUMMARIZED_SLOT_RE.test(txt)) {
      info.usesImUnsummarizedSlot = true;
      slotSet.add('{{cp_im_unsummarized_messages}}');
    }
    IM_DIRECTORY_CARD_SLOT_RE.lastIndex = 0;
    if (IM_DIRECTORY_CARD_SLOT_RE.test(txt)) {
      info.usesImDirectoryCardSlot = true;
      slotSet.add('{{cp_im_directory_card}}');
    }
    IM_SUMMARY_FOCUS_SLOT_RE.lastIndex = 0;
    if (IM_SUMMARY_FOCUS_SLOT_RE.test(txt)) {
      info.usesImSummaryFocusSlot = true;
      slotSet.add('{{cp_im_summary_focus}}');
    }
    IM_CONTACT_NAME_SLOT_RE.lastIndex = 0;
    if (IM_CONTACT_NAME_SLOT_RE.test(txt)) {
      slotSet.add('{{cp_im_contact_name}}');
    }
    IM_GROUP_MEMBERS_SLOT_RE.lastIndex = 0;
    if (IM_GROUP_MEMBERS_SLOT_RE.test(txt)) {
      slotSet.add('{{cp_im_group_members}}');
    }
    NOTES_DELTA_SLOT_RE.lastIndex = 0;
    if (NOTES_DELTA_SLOT_RE.test(txt)) {
      info.usesNotesDeltaSlot = true;
      slotSet.add('{{cp_notes_delta}}');
    }
    NOTES_FLOOR_SPAN_SLOT_RE.lastIndex = 0;
    if (NOTES_FLOOR_SPAN_SLOT_RE.test(txt)) {
      info.usesNotesFloorSpanSlot = true;
      slotSet.add('{{cp_notes_floor_span}}');
    }
    NOTES_FOCUS_SLOT_RE.lastIndex = 0;
    if (NOTES_FOCUS_SLOT_RE.test(txt)) {
      info.usesNotesFocusSlot = true;
      slotSet.add('{{cp_notes_focus}}');
    }
    IMG_SLOTS_RE.lastIndex = 0;
    let imgm;
    while ((imgm = IMG_SLOTS_RE.exec(txt)) !== null) {
      info.usesMediaTaggerSlot = true;
      slotSet.add(imgm[0].trim().replace(/^\{\{\s*/, '{{').replace(/\s*\}\}$/, '}}'));
    }
    AV_SLOTS_RE.lastIndex = 0;
    let avm;
    while ((avm = AV_SLOTS_RE.exec(txt)) !== null) {
      info.usesAvatarStudioSlot = true;
      slotSet.add(avm[0].trim().replace(/^\{\{\s*/, '{{').replace(/\s*\}\}$/, '}}'));
    }
  }
  info.activeSlotNames = [...slotSet];
  return info;
}

function normalizeSlotBadge(rawMatch) {
  return String(rawMatch || '')
    .trim()
    .replace(/^\{\{\s*/, '{{')
    .replace(/\s*\}\}$/, '}}');
}

function createSlotStatsRecorder() {
  const tally = new Map();
  function record(slotLabel, expandedText, { isAuto = false, isControl = false } = {}) {
    const key = String(slotLabel || '').trim();
    if (!key) return;
    const val = String(expandedText || '');
    const chars = val.length;
    const tokens = chars > 0 ? estimateTokenCount(val) : 0;
    if (tally.has(key)) {
      const cur = tally.get(key);
      cur.chars += chars;
      cur.tokens += tokens;
      cur.filled = cur.filled || chars > 0;
    } else {
      tally.set(key, {
        slot: key,
        chars,
        tokens,
        filled: chars > 0,
        isAuto: Boolean(isAuto),
        isControl: Boolean(isControl),
      });
    }
  }
  function finalize() {
    const items = [...tally.values()];
    let totalChars = 0;
    let totalTokens = 0;
    for (const item of items) {
      if (item.isControl) continue;
      totalChars += item.chars;
      totalTokens += item.tokens;
    }
    return {
      totalChars,
      totalTokens,
      items,
    };
  }
  return { record, finalize };
}

export function formatSlotTokenSummary(slotStats) {
  if (!isPlainObject(slotStats) || !Array.isArray(slotStats.items) || slotStats.items.length === 0) {
    return '未使用动态接口（0 字 / 0 tokens）';
  }
  const valueItems = slotStats.items.filter((it) => it && !it.isControl);
  const controlItems = slotStats.items.filter((it) => it && it.isControl);

  if (valueItems.length === 0 && controlItems.length > 0) {
    return `已显式屏蔽动态注入（${controlItems.map((c) => c.slot).join(' ')} · 0 tokens）`;
  }

  const details = valueItems.map((it) => (
    it.filled
      ? `${it.slot} ${it.chars}字(≈${it.tokens}t)`
      : `${it.slot} 0字(当前无数据)`
  ));
  if (controlItems.length > 0) {
    details.push(...controlItems.map((c) => `${c.slot}(已屏蔽)`));
  }

  if (slotStats.totalChars > 0) {
    return `已计入总规模：共 ${slotStats.totalChars} 字（≈ ${slotStats.totalTokens} tokens）｜ ${details.join(' · ')}`;
  }
  return `已扫描接口但当前实填 0 字（0 tokens，当前聊天暂无对应历史或记忆数据）｜ ${details.join(' · ')}`;
}

function expandPresetSlotTokens(rawContent, memorySnapshot, slotInfo, recordSlot) {
  let out = String(rawContent || '');
  if (!memorySnapshot) {
    return out
      .replace(/\{\{\s*cp_ai_public_dossier\s*\}\}/gi, '')
      .replace(/\{\{\s*cp_im_[a-z0-9_]+(?:::[^}]+)?\s*\}\}/gi, '')
      .replace(/\{\{\s*cp_notes_[a-z0-9_]+\s*\}\}/gi, '')
      .replace(/\{\{\s*cp_img_[a-z0-9_]+\s*\}\}/gi, '')
      .replace(/\{\{\s*cp_av_[a-z0-9_]+\s*\}\}/gi, '')
      .replace(/\{\{\s*cp_cross_app\s*\}\}/gi, '')
      .replace(/\{\{\s*cp_no_cross_app\s*\}\}/gi, '')
      .replace(/\{\{\s*cp_no_history\s*\}\}/gi, '')
      .replace(/\{\{\s*cp_no_memory\s*\}\}/gi, '');
  }
  const record = typeof recordSlot === 'function' ? recordSlot : () => {};

  if (memorySnapshot.incognitoNoPersona) {
    out = out.replace(/<user_personal_memory>[\s\S]*?\{\{\s*cp_persona\s*\}\}[\s\S]*?<\/user_personal_memory>/gi, () => {
      record('{{cp_persona}}', '');
      return '';
    });
  }

  out = out.replace(/\{\{\s*cp_ai_public_dossier\s*\}\}/gi, (m) => {
    const val = memorySnapshot.aiPublicDossierText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });

  out = out.replace(/\{\{\s*cp_no_history\s*\}\}/gi, () => {
    record('{{cp_no_history}}', '', { isControl: true });
    return '';
  });
  out = out.replace(/\{\{\s*cp_no_memory\s*\}\}/gi, () => {
    record('{{cp_no_memory}}', '', { isControl: true });
    return '';
  });
  out = out.replace(/\{\{\s*cp_no_cross_app\s*\}\}/gi, () => {
    record('{{cp_no_cross_app}}', '', { isControl: true });
    return '';
  });

  out = out.replace(/\{\{\s*cp_(?:chat_)?history(?:::(\d{1,4}))?(?:::([^}]+))?\s*\}\}/gi, (m, depthStr, tagStr) => {
    const d = depthStr !== undefined ? Number(depthStr) : undefined;
    const overrideTags = tagStr !== undefined ? String(tagStr).trim() : null;
    const val = memorySnapshot.getHistoryBody ? memorySnapshot.getHistoryBody(d, overrideTags) : '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_history_turns(?:::(\d{1,4}))?(?:::([^}]+))?\s*\}\}/gi, (m, depthStr, tagStr) => {
    const d = depthStr !== undefined ? Number(depthStr) : undefined;
    const overrideTags = tagStr !== undefined ? String(tagStr).trim() : null;
    const val = memorySnapshot.getHistoryBody ? memorySnapshot.getHistoryBody(d, overrideTags) : '';
    record(normalizeSlotBadge(m), val);
    return val;
  });

  out = out.replace(/\{\{\s*cp_(?:all_)?memory\s*\}\}/gi, (m) => {
    const val = memorySnapshot.combinedMemoryText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_baibai\s*\}\}/gi, (m) => {
    const val = memorySnapshot.baibai?.fullText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_baibai_state\s*\}\}/gi, (m) => {
    const val = memorySnapshot.baibai?.stateText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_baibai_npcs\s*\}\}/gi, (m) => {
    const val = memorySnapshot.baibai?.npcsText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_baibai_history\s*\}\}/gi, (m) => {
    const val = memorySnapshot.baibai?.historyText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_horae\s*\}\}/gi, (m) => {
    const val = memorySnapshot.horae?.fullText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_horae_state\s*\}\}/gi, (m) => {
    const val = memorySnapshot.horae?.stateText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_horae_events\s*\}\}/gi, (m) => {
    const val = memorySnapshot.horae?.eventsText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_(?:shujuku|acu)\s*\}\}/gi, (m) => {
    const val = memorySnapshot.shujuku?.fullText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_(?:shujuku|acu)_(?:summary|outline)\s*\}\}/gi, (m) => {
    const val = memorySnapshot.shujuku?.summaryText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_(?:shujuku|acu)_chars\s*\}\}/gi, (m) => {
    const val = memorySnapshot.shujuku?.charsText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_(?:shujuku|acu)_sheet::([^}]+)\}\}/gi, (m, queryRaw) => {
    const q = String(queryRaw || '').trim();
    const val = typeof memorySnapshot.shujuku?.getSheetText === 'function'
      ? memorySnapshot.shujuku.getSheetText(q)
      : '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_(?:floor_summary|summary_tag)(?:::([^}]+))?\s*\}\}/gi, (m, argRaw) => {
    let val = '';
    if (argRaw !== undefined && String(argRaw).trim()) {
      const parts = String(argRaw).split('::').map((p) => p.trim()).filter(Boolean);
      let overrideDepth = null;
      let overrideTags = null;
      if (parts.length >= 2 && /^\d+$/.test(parts[0])) {
        overrideDepth = Number(parts[0]);
        overrideTags = parts.slice(1).join(',');
      } else if (parts.length === 1 && /^\d+$/.test(parts[0])) {
        overrideDepth = Number(parts[0]);
      } else {
        overrideTags = parts.join(',');
      }
      val = typeof memorySnapshot.floorSummary?.getByTags === 'function'
        ? memorySnapshot.floorSummary.getByTags(overrideTags, overrideDepth)
        : (memorySnapshot.floorSummary?.text || '');
    } else {
      val = memorySnapshot.floorSummary?.text
        || (typeof memorySnapshot.floorSummary?.getByTags === 'function' ? memorySnapshot.floorSummary.getByTags(null, null) : '');
    }
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_ext_prompts\s*\}\}/gi, (m) => {
    const val = memorySnapshot.extPrompts?.text || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_tables\s*\}\}/gi, (m) => {
    // Avoid duplicating shujuku tables if the same preset also calls {{cp_shujuku*}} explicitly
    const val = slotInfo?.usesShujukuSlot
      ? (memorySnapshot.extPrompts?.text || '')
      : (memorySnapshot.combinedTablesText ?? memorySnapshot.extPrompts?.text ?? '');
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_vars\s*\}\}/gi, (m) => {
    const val = memorySnapshot.chatVars?.text || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_custom_macro\s*\}\}/gi, (m) => {
    const val = memorySnapshot.customMacro?.text || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_persona\s*\}\}/gi, (m) => {
    const val = memorySnapshot.userPersona || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_worldbook\s*\}\}/gi, (m) => {
    const val = memorySnapshot.worldbookText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_char_worldbook\s*\}\}/gi, (m) => {
    const val = memorySnapshot.hostWorldbookText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_app_worldbook\s*\}\}/gi, (m) => {
    const val = memorySnapshot.appWorldbookText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_contacts\s*\}\}/gi, (m) => {
    const val = memorySnapshot.contactsSummary || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_cross_app\s*\}\}/gi, (m) => {
    const val = memorySnapshot.crossAppContextText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });

  const imSnap = memorySnapshot.imessage || {};
  out = out.replace(/\{\{\s*cp_im_contact_name\s*\}\}/gi, (m) => {
    const val = imSnap.contactName || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_group_members\s*\}\}/gi, (m) => {
    const val = imSnap.groupMembersText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_directory_card\s*\}\}/gi, (m) => {
    const val = imSnap.directoryCardText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_contact_profile\s*\}\}/gi, (m) => {
    const val = imSnap.profileText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_profile_revision\s*\}\}/gi, (m) => {
    const val = imSnap.profileRevisionText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_contact_memory\s*\}\}/gi, (m) => {
    const val = imSnap.memoryFullText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_relationship\s*\}\}/gi, (m) => {
    const val = imSnap.relationshipText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_open_matters\s*\}\}/gi, (m) => {
    const val = imSnap.openMattersText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_long_term_memory\s*\}\}/gi, (m) => {
    const val = imSnap.longTermMemoryText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_recent_messages(?:::(\d{1,4}))?\s*\}\}/gi, (m, limitStr) => {
    const overrideLimit = limitStr !== undefined ? Number(limitStr) : undefined;
    const val = overrideLimit !== undefined && typeof imSnap.getRecentMessages === 'function'
      ? imSnap.getRecentMessages(overrideLimit)
      : (imSnap.recentMessagesText || '');
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_unsummarized_messages\s*\}\}/gi, (m) => {
    const val = imSnap.unsummarizedMessagesText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_im_summary_focus\s*\}\}/gi, (m) => {
    const val = imSnap.summaryFocusText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });

  const notesSnap = memorySnapshot.notes || {};
  out = out.replace(/\{\{\s*cp_notes_delta\s*\}\}/gi, (m) => {
    const val = notesSnap.deltaText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_notes_floor_span\s*\}\}/gi, (m) => {
    const val = notesSnap.floorSpanText || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_notes_focus\s*\}\}/gi, (m) => {
    const val = notesSnap.focusText || '（无额外侧重，请按标准高信噪比原则提取）';
    record(normalizeSlotBadge(m), val);
    return val;
  });

  const mediaSnap = memorySnapshot.mediaTagger || {};
  out = out.replace(/\{\{\s*cp_img_scene_kind\s*\}\}/gi, (m) => {
    const val = mediaSnap.sceneKind || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_img_author_profile\s*\}\}/gi, (m) => {
    const val = mediaSnap.authorProfile || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_img_target_caption\s*\}\}/gi, (m) => {
    const val = mediaSnap.targetCaption || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_img_source_context\s*\}\}/gi, (m) => {
    const val = mediaSnap.sourceContext || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_img_candidate_appearances\s*\}\}/gi, (m) => {
    const val = mediaSnap.candidateAppearances || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_img_backend_hint\s*\}\}/gi, (m) => {
    const val = mediaSnap.backendHint || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_img_user_direction\s*\}\}/gi, (m) => {
    const val = mediaSnap.userDirection || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });

  const avSnap = memorySnapshot.avatarStudio || {};
  out = out.replace(/\{\{\s*cp_av_target_profile\s*\}\}/gi, (m) => {
    const val = avSnap.targetProfile || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_av_appearance\s*\}\}/gi, (m) => {
    const val = avSnap.appearance || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_av_style_mode\s*\}\}/gi, (m) => {
    const val = avSnap.styleMode || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_av_backend_hint\s*\}\}/gi, (m) => {
    const val = avSnap.backendHint || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });
  out = out.replace(/\{\{\s*cp_av_user_direction\s*\}\}/gi, (m) => {
    const val = avSnap.userDirection || '';
    record(normalizeSlotBadge(m), val);
    return val;
  });

  return out;
}

function injectAutoMemoryAndHistoryIntoBase(basePrompts, memorySnapshot, slotInfo, recordSlot) {
  if (!memorySnapshot) return basePrompts;
  const record = typeof recordSlot === 'function' ? recordSlot : () => {};
  const autoBlocks = [];
  if (
    !slotInfo.usesMemorySlot
    && !slotInfo.suppressesMemory
    && memorySnapshot.autoInjectWhenNoSlot
    && memorySnapshot.combinedMemoryText
  ) {
    record('自动记忆注入', memorySnapshot.combinedMemoryText, { isAuto: true });
    autoBlocks.push({ role: 'system', content: memorySnapshot.combinedMemoryText });
  }
  if (
    !slotInfo.usesHistorySlot
    && !slotInfo.suppressesHistory
    && memorySnapshot.defaultHistoryBlockText
  ) {
    record(`自动历史(${memorySnapshot.defaultHistoryFloorsCount}层)`, memorySnapshot.defaultHistoryBlockText, { isAuto: true });
    autoBlocks.push({ role: 'system', content: memorySnapshot.defaultHistoryBlockText });
  }
  const autoCrossApp = (
    !slotInfo.usesCrossAppSlot
    && !slotInfo.suppressesCrossApp
    && memorySnapshot.crossAppContextText
  )
    ? String(memorySnapshot.crossAppContextText).trim()
    : '';

  if (autoBlocks.length === 0 && !autoCrossApp) return basePrompts;

  const list = basePrompts.map((m) => ({ ...m }));
  if (autoCrossApp) {
    record('跨应用联动', autoCrossApp, { isAuto: true });
    const firstUserIdx = list.findIndex((m) => m?.role === 'user');
    if (firstUserIdx >= 0) {
      list[firstUserIdx].content = `${autoCrossApp}\n\n${list[firstUserIdx].content}`;
      if (typeof list[firstUserIdx].fallbackContent === 'string' && list[firstUserIdx].fallbackContent) {
        list[firstUserIdx].fallbackContent = `${autoCrossApp}\n\n${list[firstUserIdx].fallbackContent}`;
      }
    } else {
      list.push({ role: 'user', content: autoCrossApp });
    }
  }
  if (autoBlocks.length > 0) {
    const firstNonSystem = list.findIndex((m) => m?.role !== 'system');
    const insertAt = firstNonSystem < 0 ? list.length : firstNonSystem;
    list.splice(insertAt, 0, ...autoBlocks);
  }
  return list;
}

function normalizePromptImageField(rawImage) {
  const rawList = Array.isArray(rawImage) ? rawImage : (rawImage ? [rawImage] : []);
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:image/svg')) {
      continue;
    }
    if (
      /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)
      || /^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/.test(trimmed)
      || /^https?:\/\/[^\s"'<>`()\\]+$/i.test(trimmed)
    ) {
      seen.add(trimmed);
      out.push(trimmed);
      if (out.length >= 4) break;
    }
  }
  return out;
}

export function applyOnlinePresetToOrderedPrompts(
  orderedPrompts,
  presetsState,
  appId,
  { charName = '', userName = '', memorySnapshot = null } = {}
) {
  const rawBasePrompts = Array.isArray(orderedPrompts)
    ? orderedPrompts.filter((m) => isPlainObject(m) && typeof m.content === 'string').map((m) => {
        const imgs = normalizePromptImageField(m.image);
        const hasFallback = typeof m.fallbackContent === 'string' && m.fallbackContent.trim().length > 0;
        return {
          role: sanitizeRole(m.role),
          content: m.content,
          ...(imgs.length > 0 ? { image: imgs } : {}),
          ...(imgs.length > 0 && hasFallback ? { fallbackContent: m.fallbackContent } : {}),
        };
      })
    : [];

  const slotRecorder = createSlotStatsRecorder();
  const slotInfo = inspectPresetSlots(presetsState, appId);
  const basePrompts = injectAutoMemoryAndHistoryIntoBase(rawBasePrompts, memorySnapshot, slotInfo, slotRecorder.record);

  const effective = resolveEffectiveOnlinePreset(presetsState, appId);
  if (effective.source === 'none' || !effective.preset) {
    const slotStats = slotRecorder.finalize();
    return {
      orderedPrompts: basePrompts,
      sampling: null,
      effectiveSource: 'none',
      presetName: '',
      slotInfo,
      slotStats,
      slotSummary: formatSlotTokenSummary(slotStats),
    };
  }

  const sampling = effective.useSampling && hasAnySamplingValue(effective.preset.sampling)
    ? { ...effective.preset.sampling }
    : null;

  const beforeMsgs = [];
  const afterMsgs = [];
  let hadEnabledPresetAttempt = false;

  for (const entry of effective.preset.entries) {
    if (!entry || entry.enabled === false) continue;
    hadEnabledPresetAttempt = true;
    const targetBucket = entry.position === 'after' ? afterMsgs : beforeMsgs;

    // Special multi-turn expansion when an entry is purely `{{cp_history_turns}}` or `{{cp_history_turns::N}}`
    const pureTurnsMatch = memorySnapshot ? PURE_HISTORY_TURNS_RE.exec(entry.content) : null;
    if (pureTurnsMatch) {
      const slotBadge = normalizeSlotBadge(pureTurnsMatch[0]);
      const overrideDepth = pureTurnsMatch[1] !== undefined ? Number(pureTurnsMatch[1]) : undefined;
      const overrideTags = pureTurnsMatch[2] !== undefined ? String(pureTurnsMatch[2]).trim() : null;
      const turns = typeof memorySnapshot.getHistoryTurns === 'function'
        ? memorySnapshot.getHistoryTurns(overrideDepth, overrideTags)
        : [];
      const insertedTurnParts = [];
      for (const turn of turns) {
        if (!turn || !turn.content) continue;
        insertedTurnParts.push(turn.content);
        targetBucket.push({ role: sanitizeRole(turn.role), content: turn.content });
      }
      slotRecorder.record(slotBadge, insertedTurnParts.join('\n\n'));
      continue;
    }

    const hadSlotToken = ANY_CP_SLOT_RE.test(entry.content);
    let expanded = expandPresetSlotTokens(entry.content, memorySnapshot, slotInfo, slotRecorder.record);
    expanded = substituteMacros(expanded, charName, userName);
    if (memorySnapshot && typeof memorySnapshot.expandHostMacros === 'function') {
      expanded = memorySnapshot.expandHostMacros(expanded);
    }
    const text = redactSecretStrings(expanded).replace(/\n{3,}/g, '\n\n').trim();
    if (!text) {
      if (hadSlotToken) continue;
      continue;
    }

    targetBucket.push({ role: sanitizeRole(entry.role), content: text });
  }

  const slotStats = slotRecorder.finalize();
  const slotSummary = formatSlotTokenSummary(slotStats);

  if (beforeMsgs.length === 0 && afterMsgs.length === 0 && !hadEnabledPresetAttempt) {
    return {
      orderedPrompts: basePrompts,
      sampling,
      effectiveSource: effective.source,
      presetName: effective.preset.name,
      slotInfo,
      slotStats,
      slotSummary,
    };
  }

  if (beforeMsgs.length === 0 && afterMsgs.length === 0) {
    return {
      orderedPrompts: basePrompts,
      sampling,
      effectiveSource: effective.source,
      presetName: effective.preset.name,
      slotInfo,
      slotStats,
      slotSummary,
    };
  }

  const APP_NATIVE_TAG_RE = {
    weibo: /<weibo(?:-app)?>/i,
    wechat: /<(?:wechat[-_]?moments|moments|pyq)>/i,
    imessage: /<imessage-app>/i,
    imessage_profile: /<imessage[-_]?contact[-_]?profile>/i,
    imessage_memory: /<imessage[-_]?memory[-_]?update>/i,
    imessage_group_memory: /<imessage[-_]?memory[-_]?update>/i,
    forum: /<reddit_(?:home|post)>/i,
    facebook: /<facebook>/i,
    live: /<live[-_]?(?:room|lobby|stream)>/i,
    x: /<(?:x[-_]?app|twitter)>/i,
    contacts: /<(?:contacts[-_]?app|phone[-_]?contacts)>/i,
    ai_dossier: /<world_public_commonsense>/i,
    notes_digest: /<notes[-_]?digest>/i,
    media_tagger: /<cp_image_gen>/i,
    avatar_studio: /<cp_avatar_gen>/i,
  };

  const allPresetCombined = [...beforeMsgs, ...afterMsgs].map((m) => m.content).join('\n');
  const afterCombined = afterMsgs.map((m) => m.content).join('\n');
  const nativeTagRe = APP_NATIVE_TAG_RE[appId];
  const presetOwnsAppProtocol = Boolean(nativeTagRe && nativeTagRe.test(allPresetCombined));
  const presetAlreadyAnchorsProtocol = Boolean(nativeTagRe && nativeTagRe.test(afterCombined));
  const presetRequestsAnalysisCot = /<(?:analysis|thinking|reasoning)\b/i.test(afterCombined);

  const isAiScope = appId === 'ai' || appId === 'ai_user' || appId === 'ai_meta';

  // When the preset owns the App's protocol (true for all built-in presets and all dedicated custom presets),
  // strip the legacy hardcoded [8] system message so ONLY pure runtime state + button action (`user` / turns) remains!
  const cleanMiddlePrompts = (!isAiScope && presetOwnsAppProtocol)
    ? basePrompts.filter((m) => m.role !== 'system')
    : basePrompts;

  let trailingAnchors = [];
  if (isAiScope) {
    if (afterMsgs.length === 0) {
      trailingAnchors = [{
        role: 'system',
        content: [
          '[赛博小手机防破坏锚点] 上述线上预设仅用于控制文风、语气与创作尺度。',
          '请继续以自然语言直接回复用户，不要输出任何 XML/JSON 协议数据块或小手机后台标签。',
        ].join('\n'),
      }];
    }
  } else if (!presetAlreadyAnchorsProtocol && !presetOwnsAppProtocol) {
    // Only needed as a fallback if a player imports a plain novel preset that lacks the App's protocol tags entirely
    const tagHint = PROTOCOL_ANCHOR_TAGS[appId] || '当前应用规定的结构化协议标签';
    trailingAnchors = [{
      role: 'system',
      content: presetRequestsAnalysisCot
        ? [
            '[赛博小手机协议防破坏锚点] 请先按上方预设完成前置 <analysis>...</analysis> 编审块，',
            `闭合 </analysis> 后紧接输出完整的 ${tagHint} 数据块，不要改写为普通散文。`,
          ].join('\n')
        : [
            '[赛博小手机协议防破坏锚点] 上述线上预设仅用于控制网感文风、语气与创作尺度，绝不可覆盖或破坏小手机协议结构。',
            `请严格输出完整的 ${tagHint} 数据块，不要省略起止标签，也不要改写为普通散文。`,
          ].join('\n'),
    }];
  }

  return {
    orderedPrompts: [...beforeMsgs, ...cleanMiddlePrompts, ...afterMsgs, ...trailingAnchors],
    sampling,
    effectiveSource: effective.source,
    presetName: effective.preset.name,
    slotInfo,
    slotStats,
    slotSummary,
  };
}

export function loadOnlinePresets(context, storageImpl = globalThis.localStorage) {
  let localData = null;
  if (storageImpl && typeof storageImpl.getItem === 'function') {
    try {
      const raw = storageImpl.getItem(LOCAL_PRESET_KEY);
      if (raw) localData = JSON.parse(raw);
    } catch {
      localData = null;
    }
  }
  const extData = isPlainObject(context?.extensionSettings?.[PRESET_SETTINGS_KEY])
    ? context.extensionSettings[PRESET_SETTINGS_KEY]
    : null;

  return sanitizeOnlinePresets(extData || localData);
}

export function saveOnlinePresets(context, presetsState, storageImpl = globalThis.localStorage) {
  const clean = sanitizeOnlinePresets(presetsState);
  if (context && isPlainObject(context.extensionSettings)) {
    context.extensionSettings[PRESET_SETTINGS_KEY] = deepClone(clean);
    if (typeof context.saveSettingsDebounced === 'function') {
      context.saveSettingsDebounced();
    }
  }
  if (storageImpl && typeof storageImpl.setItem === 'function') {
    try {
      storageImpl.setItem(LOCAL_PRESET_KEY, JSON.stringify(clean));
    } catch {
      // Ignore localStorage quota exceeded errors; extensionSettings remains primary in ST.
    }
  }
  return clean;
}
