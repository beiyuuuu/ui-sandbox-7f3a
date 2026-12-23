export const SUPPORTED_APP_IDS = ['weibo', 'wechat', 'imessage', 'facebook', 'forum', 'live', 'x', 'contacts', 'ai', 'notes'];
export const WORLDBOOK_SETTINGS_KEY = 'st_cyber_phone_worldbooks';
export const LOCAL_WORLDBOOK_KEY = 'st_cyber_phone_wb_v1';
export const HOST_WORLDBOOK_SETTINGS_KEY = 'st_cyber_phone_host_wb';
export const LOCAL_HOST_WORLDBOOK_KEY = 'st_cyber_phone_host_wb_v1';

const VALID_APP_IDS = new Set(SUPPORTED_APP_IDS);
const VALID_MODES = new Set(['append', 'override']);
const MAX_BOOKS_PER_APP = 50;
const MAX_ENTRIES_PER_BOOK = 2000;
const MAX_REGEX_PATTERN_LEN = 360;
const MAX_RECURSION_STEPS = 3;

const SECONDARY_LOGIC_LABELS = {
  0: '与任意',
  1: '非全部',
  2: '非任意(排除)',
  3: '与全部',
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

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function normalizeKeyItem(item) {
  if (typeof item === 'string') return item.trim();
  if (item instanceof RegExp) return `/${item.source}/${item.flags}`;
  return '';
}

function normalizeKeyArray(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map(normalizeKeyItem)
      .filter(Boolean)
      .slice(0, 120);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[,，\n]/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 120);
  }
  return [];
}

function mapStrategyLogicToInt(rawLogic) {
  if (typeof rawLogic === 'number' && Number.isFinite(rawLogic)) {
    return clampInt(rawLogic, 0, 3, 0);
  }
  const s = String(rawLogic || '').trim().toLowerCase();
  if (s === 'not_all' || s === '1') return 1;
  if (s === 'not_any' || s === '2') return 2;
  if (s === 'and_all' || s === '3') return 3;
  return 0; // and_any
}

function normalizeEntry(raw, fallbackIndex = 0) {
  if (!isPlainObject(raw)) return null;
  const strategy = isPlainObject(raw.strategy) ? raw.strategy : null;
  const positionObj = isPlainObject(raw.position) ? raw.position : null;
  const recursionObj = isPlainObject(raw.recursion) ? raw.recursion : null;

  const keys = normalizeKeyArray(raw.key ?? raw.keys ?? strategy?.keys);
  const secondaryKeys = normalizeKeyArray(
    raw.keysecondary ?? raw.secondary_keys ?? raw.secondaryKeys ?? strategy?.keys_secondary?.keys
  );
  const content = typeof raw.content === 'string' ? raw.content : '';
  const uid = String(raw.uid ?? raw.id ?? fallbackIndex);
  const comment = clampString(
    raw.comment || raw.name || keys.join(', ') || `条目 #${uid}`,
    160,
    '未命名条目'
  );
  const selectiveLogic = mapStrategyLogicToInt(
    raw.selectiveLogic ?? raw.selective_logic ?? strategy?.keys_secondary?.logic
  );

  const strategyType = String(strategy?.type || '').toLowerCase();
  const vectorized = Boolean(raw.vectorized) || strategyType === 'vectorized';
  const constant = !vectorized && (Boolean(raw.constant) || strategyType === 'constant');
  const lightType = constant ? 'constant' : (vectorized ? 'vectorized' : 'selective');

  const enabled = raw.disable !== true && raw.enabled !== false;
  const hostEnabled = typeof raw.hostEnabled === 'boolean' ? raw.hostEnabled : enabled;
  const order = clampInt(raw.order ?? raw.insertion_order ?? positionObj?.order, -9999, 99999, 100);

  const rawScanDepth = raw.scanDepth ?? raw.scan_depth ?? strategy?.scan_depth;
  const scanDepthNum = Number(rawScanDepth);
  const scanDepth = Number.isFinite(scanDepthNum) && scanDepthNum > 0
    ? clampInt(scanDepthNum, 1, 200, 0)
    : null;

  const caseSensitive = raw.caseSensitive === true || raw.case_sensitive === true;
  const matchWholeWords = raw.matchWholeWords === true || raw.match_whole_words === true;
  const excludeRecursion = Boolean(raw.excludeRecursion || raw.exclude_recursion || recursionObj?.prevent_outgoing);
  const preventRecursion = Boolean(raw.preventRecursion || raw.prevent_recursion || recursionObj?.prevent_incoming);
  const useProbability = raw.useProbability !== false;
  const probability = raw.probability !== undefined && raw.probability !== null
    ? clampInt(raw.probability, 0, 100, 100)
    : 100;

  return {
    uid,
    comment,
    content,
    keys,
    secondaryKeys,
    selectiveLogic,
    constant,
    vectorized,
    lightType,
    enabled,
    hostEnabled,
    order,
    scanDepth,
    caseSensitive,
    matchWholeWords,
    excludeRecursion,
    preventRecursion,
    useProbability,
    probability,
  };
}

function extractRawEntries(parsed) {
  if (Array.isArray(parsed)) return { rawEntries: parsed, name: '' };
  if (!isPlainObject(parsed)) return { rawEntries: null, name: '' };

  if (parsed.entries !== undefined) {
    return { rawEntries: parsed.entries, name: clampString(parsed.name, 80, '') };
  }
  if (isPlainObject(parsed.character_book) && parsed.character_book.entries !== undefined) {
    return {
      rawEntries: parsed.character_book.entries,
      name: clampString(parsed.character_book.name || parsed.name, 80, ''),
    };
  }
  if (isPlainObject(parsed.data)) {
    if (parsed.data.entries !== undefined) {
      return {
        rawEntries: parsed.data.entries,
        name: clampString(parsed.data.name || parsed.name, 80, ''),
      };
    }
    if (isPlainObject(parsed.data.character_book) && parsed.data.character_book.entries !== undefined) {
      return {
        rawEntries: parsed.data.character_book.entries,
        name: clampString(parsed.data.character_book.name || parsed.data.name || parsed.name, 80, ''),
      };
    }
  }
  return { rawEntries: null, name: '' };
}

export function createDefaultAppWorldbooks() {
  const result = {};
  for (const appId of SUPPORTED_APP_IDS) {
    result[appId] = {
      enabled: true,
      mode: 'append',
      books: [],
    };
  }
  return result;
}

/**
 * Parses a SillyTavern Worldbook JSON string (supporting object entries, array entries,
 * data.entries, and character_book.entries). Never throws uncaught.
 */
export function parseWorldbookJson(jsonText, fileName = '') {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, book: null, entryCount: 0, mentionsIMessageTag: false, error: '世界书文件内容为空' };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    return {
      ok: false,
      book: null,
      entryCount: 0,
      mentionsIMessageTag: false,
      error: `世界书 JSON 解析失败：${error instanceof Error ? error.message : String(error)}`,
    };
  }

  const { rawEntries, name: detectedName } = extractRawEntries(parsed);
  if (!rawEntries || (!Array.isArray(rawEntries) && !isPlainObject(rawEntries))) {
    return {
      ok: false,
      book: null,
      entryCount: 0,
      mentionsIMessageTag: false,
      error: '未找到有效的 SillyTavern 世界书 entries 结构（支持对象或数组格式）',
    };
  }

  const list = Array.isArray(rawEntries) ? rawEntries : Object.values(rawEntries);
  const entries = [];
  const seenUids = new Set();

  for (let i = 0; i < list.length && entries.length < MAX_ENTRIES_PER_BOOK; i += 1) {
    const normalized = normalizeEntry(list[i], i);
    if (!normalized) continue;
    let uid = normalized.uid;
    if (seenUids.has(uid)) {
      uid = `${uid}_${i}`;
      normalized.uid = uid;
    }
    seenUids.add(uid);
    entries.push(normalized);
  }

  if (entries.length === 0) {
    return {
      ok: false,
      book: null,
      entryCount: 0,
      mentionsIMessageTag: false,
      error: '世界书中没有可导入的有效条目',
    };
  }

  const allContent = entries.map((e) => e.content).join('\n');
  const mentionsIMessageTag = /<imessage-app>/i.test(allContent);
  const mentionsRedditTag = /<reddit_home>|<reddit_post>/i.test(allContent);
  const mentionsFacebookTag = /<facebook>|FB_ROUTE|FB_CONTEXT|FB_OUTPUT/i.test(allContent);
  const mentionsLiveTag = /<live[-_]?room>|<live[-_]?stream>|\[画面\||\[弹幕\||LIVE_ROUTE/i.test(allContent);
  const mentionsXTag = /<x[-_]?app>|<twitter>|\[世趋\||\[推文\|/i.test(allContent);
  const mentionsWeChatTag = /<(?:wechat[-_]?moments|moments|pyq)\b/i.test(allContent);
  const mentionsContactsTag = /<(?:contacts[-_]?app|phone[-_]?contacts)\b/i.test(allContent);
  const cleanFileName = clampString(String(fileName || '').replace(/\.json$/i, ''), 80, '');
  const bookName = detectedName || cleanFileName || '未命名世界书';

  const book = {
    id: `wb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: bookName,
    enabled: true,
    importedAt: new Date().toISOString(),
    mentionsIMessageTag,
    mentionsRedditTag,
    mentionsFacebookTag,
    mentionsLiveTag,
    mentionsXTag,
    mentionsWeChatTag,
    mentionsContactsTag,
    entries,
  };

  return {
    ok: true,
    book,
    entryCount: entries.length,
    mentionsIMessageTag,
    mentionsRedditTag,
    mentionsFacebookTag,
    mentionsLiveTag,
    mentionsXTag,
    mentionsWeChatTag,
    mentionsContactsTag,
    error: null,
  };
}

export function normalizeWorldbooksState(raw) {
  const defaults = createDefaultAppWorldbooks();
  if (!isPlainObject(raw)) return defaults;

  const result = {};
  for (const appId of SUPPORTED_APP_IDS) {
    const src = isPlainObject(raw[appId]) ? raw[appId] : {};
    const rawBooks = Array.isArray(src.books) ? src.books : [];
    const books = [];
    const seenBookIds = new Set();

    for (let i = 0; i < rawBooks.length && books.length < MAX_BOOKS_PER_APP; i += 1) {
      const b = rawBooks[i];
      if (!isPlainObject(b)) continue;
      const id = clampString(b.id, 64, '') || `wb_${appId}_${i}`;
      if (seenBookIds.has(id)) continue;
      seenBookIds.add(id);

      const rawEntries = Array.isArray(b.entries) ? b.entries : [];
      const entries = [];
      for (let j = 0; j < rawEntries.length && entries.length < MAX_ENTRIES_PER_BOOK; j += 1) {
        const entry = normalizeEntry(rawEntries[j], j);
        if (entry) entries.push(entry);
      }

      books.push({
        id,
        name: clampString(b.name, 80, '未命名世界书') || '未命名世界书',
        enabled: b.enabled !== false,
        importedAt: clampString(b.importedAt, 40, ''),
        mentionsIMessageTag: Boolean(b.mentionsIMessageTag),
        mentionsRedditTag: Boolean(b.mentionsRedditTag),
        mentionsFacebookTag: Boolean(b.mentionsFacebookTag),
        mentionsLiveTag: Boolean(b.mentionsLiveTag),
        mentionsXTag: Boolean(b.mentionsXTag),
        mentionsWeChatTag: Boolean(b.mentionsWeChatTag),
        mentionsContactsTag: Boolean(b.mentionsContactsTag),
        entries,
      });
    }

    result[appId] = {
      enabled: src.enabled !== false,
      mode: 'append',
      books,
    };
  }
  return result;
}

export function matchWorldbookKey(key, text, { caseSensitive = false, matchWholeWords = false } = {}) {
  if (key instanceof RegExp) {
    try {
      const flags = key.flags.replace(/g/g, '');
      return new RegExp(key.source, flags).test(String(text || ''));
    } catch {
      return false;
    }
  }
  const cleanKey = String(key || '').trim();
  const hay = String(text || '');
  if (!cleanKey || !hay) return false;

  const regexMatch = cleanKey.match(/^\/([\s\S]+)\/([gimsuy]*)$/);
  if (regexMatch) {
    const pattern = regexMatch[1];
    const flags = regexMatch[2].replace(/g/g, '');
    if (pattern.length > MAX_REGEX_PATTERN_LEN) return false;
    try {
      const re = new RegExp(pattern, flags);
      return re.test(hay);
    } catch {
      return false;
    }
  }

  if (matchWholeWords && /^[A-Za-z0-9_]+$/.test(cleanKey)) {
    const escaped = cleanKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, caseSensitive ? '' : 'i');
    return re.test(hay);
  }

  if (caseSensitive) {
    return hay.includes(cleanKey);
  }
  return hay.toLowerCase().includes(cleanKey.toLowerCase());
}

function isEntryTriggeredByText(entry, scanText, { isRecursivePass = false } = {}) {
  if (!entry || entry.enabled === false) return false;
  if (!entry.content || !entry.content.trim()) return false;
  if (entry.useProbability !== false && Number(entry.probability) === 0) return false;

  // Blue light (constant): always activates on initial pass
  if (entry.constant) {
    return !isRecursivePass;
  }

  // Prevent incoming recursion if configured on this entry
  if (isRecursivePass && entry.preventRecursion) {
    return false;
  }

  // Vectorized light without explicit fallback keywords does not auto-fire blindly
  const primaryKeys = Array.isArray(entry.keys) ? entry.keys : [];
  if (primaryKeys.length === 0) return false;

  const matchOpts = {
    caseSensitive: entry.caseSensitive === true,
    matchWholeWords: entry.matchWholeWords === true,
  };
  const primaryMatched = primaryKeys.some((k) => matchWorldbookKey(k, scanText, matchOpts));
  if (!primaryMatched) return false;

  const secondaryKeys = Array.isArray(entry.secondaryKeys) ? entry.secondaryKeys : [];
  if (secondaryKeys.length === 0) return true;

  const logic = clampInt(entry.selectiveLogic, 0, 3, 0);
  if (logic === 0) {
    // AND_ANY
    return secondaryKeys.some((k) => matchWorldbookKey(k, scanText, matchOpts));
  }
  if (logic === 1) {
    // NOT_ALL
    return !secondaryKeys.every((k) => matchWorldbookKey(k, scanText, matchOpts));
  }
  if (logic === 2) {
    // NOT_ANY
    return !secondaryKeys.some((k) => matchWorldbookKey(k, scanText, matchOpts));
  }
  // 3: AND_ALL
  return secondaryKeys.every((k) => matchWorldbookKey(k, scanText, matchOpts));
}

function substituteMacros(content, charName, userName) {
  let out = String(content || '');
  if (charName) out = out.replace(/\{\{char\}\}/gi, charName);
  if (userName) out = out.replace(/\{\{user\}\}/gi, userName);
  return out;
}

function buildEntryScanText(entry, { recentText = '', recentFloors = null, actionText = '', recursiveText = '' } = {}) {
  let base = String(recentText || '');
  if (
    Number.isInteger(entry?.scanDepth)
    && entry.scanDepth > 0
    && Array.isArray(recentFloors)
    && recentFloors.length > 0
  ) {
    base = recentFloors.slice(-entry.scanDepth).filter(Boolean).join('\n');
  }
  return [base, actionText, recursiveText].filter(Boolean).join('\n');
}

/**
 * Shared Blue-Light 🔵 + Green-Light 🟢 (+ recursive chain activation) evaluator
 * used by both Host Character/Chat Worldbooks and Per-App Mounted JSON Worldbooks.
 */
export function evaluateWorldbookBooks(
  booksList,
  {
    recentText = '',
    recentFloors = null,
    actionText = '',
    charName = '',
    userName = '',
    maxChars = 0,
  } = {}
) {
  const mode = 'append';
  const enabledBooks = (Array.isArray(booksList) ? booksList : []).filter((b) => b && b.enabled !== false);
  if (enabledBooks.length === 0) {
    return {
      text: '',
      activeEntriesCount: 0,
      constantHitCount: 0,
      selectiveHitCount: 0,
      mode,
      hasEnabledBooks: false,
    };
  }

  const candidates = [];
  enabledBooks.forEach((book, bookIdx) => {
    const entries = Array.isArray(book.entries) ? book.entries : [];
    entries.forEach((entry, entryIdx) => {
      if (!entry || entry.enabled === false || !entry.content || !entry.content.trim()) return;
      candidates.push({
        bookIdx,
        entryIdx,
        entry,
        activated: false,
      });
    });
  });

  const recursionChunks = [];
  // Pass 0 (initial Blue + Green light scan) + up to MAX_RECURSION_STEPS recursive passes
  for (let step = 0; step <= MAX_RECURSION_STEPS; step += 1) {
    const isRecursivePass = step > 0;
    const recursiveText = recursionChunks.join('\n');
    if (isRecursivePass && !recursiveText) break;

    let newlyActivated = 0;
    for (const cand of candidates) {
      if (cand.activated) continue;
      const scanText = buildEntryScanText(cand.entry, {
        recentText,
        recentFloors,
        actionText,
        recursiveText: isRecursivePass ? recursiveText : '',
      });
      if (isEntryTriggeredByText(cand.entry, scanText, { isRecursivePass })) {
        cand.activated = true;
        newlyActivated += 1;
        if (!cand.entry.excludeRecursion) {
          recursionChunks.push(substituteMacros(cand.entry.content, charName, userName));
        }
      }
    }
    if (newlyActivated === 0) break;
  }

  const triggered = candidates
    .filter((c) => c.activated)
    .map((c) => ({
      order: clampInt(c.entry.order, -9999, 99999, 100),
      bookIdx: c.bookIdx,
      entryIdx: c.entryIdx,
      constant: Boolean(c.entry.constant),
      content: substituteMacros(c.entry.content, charName, userName).trim(),
    }));

  triggered.sort((a, b) => (a.order - b.order) || (a.bookIdx - b.bookIdx) || (a.entryIdx - b.entryIdx));

  const explicitCap = Number(maxChars);
  const hasExplicitCap = Number.isFinite(explicitCap) && explicitCap > 0;
  const safeMax = hasExplicitCap ? Math.max(200, Math.round(explicitCap)) : Infinity;
  const chunks = [];
  let totalLen = 0;
  let activeEntriesCount = 0;
  let constantHitCount = 0;
  let selectiveHitCount = 0;

  for (const item of triggered) {
    if (!item.content) continue;
    if (!hasExplicitCap) {
      chunks.push(item.content);
      activeEntriesCount += 1;
      if (item.constant) constantHitCount += 1;
      else selectiveHitCount += 1;
      continue;
    }
    const sepLen = chunks.length > 0 ? 2 : 0;
    if (totalLen + sepLen >= safeMax) break;
    const remaining = safeMax - totalLen - sepLen;
    if (item.content.length <= remaining) {
      chunks.push(item.content);
      totalLen += sepLen + item.content.length;
      activeEntriesCount += 1;
      if (item.constant) constantHitCount += 1;
      else selectiveHitCount += 1;
    } else if (remaining > 24) {
      chunks.push(`${item.content.slice(0, remaining - 1)}…`);
      totalLen += sepLen + remaining;
      activeEntriesCount += 1;
      if (item.constant) constantHitCount += 1;
      else selectiveHitCount += 1;
      break;
    } else {
      break;
    }
  }

  return {
    text: chunks.join('\n\n'),
    activeEntriesCount,
    constantHitCount,
    selectiveHitCount,
    mode,
    hasEnabledBooks: true,
  };
}

export function evaluateAppWorldbooks(
  appWbConfig,
  {
    recentText = '',
    recentFloors = null,
    actionText = '',
    charName = '',
    userName = '',
    maxChars = 0,
  } = {}
) {
  const mode = 'append';
  if (!appWbConfig || appWbConfig.enabled === false || !Array.isArray(appWbConfig.books)) {
    return {
      text: '',
      activeEntriesCount: 0,
      constantHitCount: 0,
      selectiveHitCount: 0,
      mode,
      hasEnabledBooks: false,
    };
  }
  return evaluateWorldbookBooks(appWbConfig.books, {
    recentText,
    recentFloors,
    actionText,
    charName,
    userName,
    maxChars,
  });
}

/**
 * Produces lightweight UI metadata (no giant raw contents) matching the frozen `viewModel.appWorldbooks` contract.
 */
export function toWorldbookViewModel(worldbooksState) {
  const normalized = normalizeWorldbooksState(worldbooksState);
  const vm = {};
  for (const appId of SUPPORTED_APP_IDS) {
    const appCfg = normalized[appId];
    vm[appId] = {
      enabled: Boolean(appCfg.enabled),
      mode: appCfg.mode,
      books: appCfg.books.map((book) => ({
        id: book.id,
        name: book.name,
        enabled: Boolean(book.enabled),
        importedAt: book.importedAt,
        entries: book.entries.map((entry) => {
          const singleLine = String(entry.content || '').replace(/\s+/g, ' ').trim();
          const contentPreview = singleLine.length > 100 ? `${singleLine.slice(0, 100)}…` : singleLine;
          return {
            uid: entry.uid,
            comment: entry.comment,
            keys: entry.keys.slice(),
            secondaryKeys: Array.isArray(entry.secondaryKeys) ? entry.secondaryKeys.slice() : [],
            secondaryLogicLabel: SECONDARY_LOGIC_LABELS[entry.selectiveLogic] || '与任意',
            constant: Boolean(entry.constant),
            vectorized: Boolean(entry.vectorized),
            lightType: entry.lightType || (entry.constant ? 'constant' : (entry.vectorized ? 'vectorized' : 'selective')),
            enabled: Boolean(entry.enabled),
            order: entry.order,
            scanDepth: entry.scanDepth ?? null,
            contentPreview,
            charCount: String(entry.content || '').length,
          };
        }),
      })),
    };
  }
  return vm;
}

export function importBookIntoApp(worldbooksState, { appId, fileName = '', jsonText = '' } = {}) {
  const next = normalizeWorldbooksState(worldbooksState);
  if (!VALID_APP_IDS.has(appId)) {
    return { ok: false, state: next, message: `不支持的应用槽位：${String(appId || '')}` };
  }

  const parsed = parseWorldbookJson(jsonText, fileName);
  if (!parsed.ok || !parsed.book) {
    return { ok: false, state: next, message: parsed.error || '导入世界书失败' };
  }

  const appCfg = next[appId];
  appCfg.books = [parsed.book, ...appCfg.books].slice(0, MAX_BOOKS_PER_APP);
  appCfg.enabled = true;
  appCfg.mode = 'append';

  return {
    ok: true,
    state: next,
    bookName: parsed.book.name,
    entryCount: parsed.entryCount,
    autoOverride: false,
    message: `已导入「${parsed.book.name}」（${parsed.entryCount} 条）`,
  };
}

export function setAppWorldbookEnabled(worldbooksState, { appId, enabled } = {}) {
  const next = normalizeWorldbooksState(worldbooksState);
  if (VALID_APP_IDS.has(appId)) {
    next[appId].enabled = Boolean(enabled);
  }
  return next;
}

export function setAppWorldbookMode(worldbooksState, { appId } = {}) {
  const next = normalizeWorldbooksState(worldbooksState);
  if (VALID_APP_IDS.has(appId)) {
    next[appId].mode = 'append';
  }
  return next;
}

export function toggleWorldbookBook(worldbooksState, { appId, bookId, enabled } = {}) {
  const next = normalizeWorldbooksState(worldbooksState);
  if (!VALID_APP_IDS.has(appId) || !bookId) return next;
  const book = next[appId].books.find((b) => b.id === bookId);
  if (book) {
    book.enabled = Boolean(enabled);
  }
  return next;
}

export function toggleWorldbookEntry(worldbooksState, { appId, bookId, entryUid, enabled } = {}) {
  const next = normalizeWorldbooksState(worldbooksState);
  if (!VALID_APP_IDS.has(appId) || !bookId) return next;
  const book = next[appId].books.find((b) => b.id === bookId);
  if (!book) return next;
  const entry = book.entries.find((e) => String(e.uid) === String(entryUid));
  if (entry) {
    entry.enabled = Boolean(enabled);
  }
  return next;
}

export function removeWorldbookBook(worldbooksState, { appId, bookId } = {}) {
  const next = normalizeWorldbooksState(worldbooksState);
  if (!VALID_APP_IDS.has(appId) || !bookId) return next;
  next[appId].books = next[appId].books.filter((b) => b.id !== bookId);
  return next;
}

export function loadWorldbooks(context, storageImpl = globalThis.localStorage) {
  let localData = null;
  if (storageImpl && typeof storageImpl.getItem === 'function') {
    try {
      const raw = storageImpl.getItem(LOCAL_WORLDBOOK_KEY);
      if (raw) localData = JSON.parse(raw);
    } catch {
      localData = null;
    }
  }
  const extData = isPlainObject(context?.extensionSettings?.[WORLDBOOK_SETTINGS_KEY])
    ? context.extensionSettings[WORLDBOOK_SETTINGS_KEY]
    : null;

  return normalizeWorldbooksState(extData || localData);
}

export function saveWorldbooks(context, worldbooksState, storageImpl = globalThis.localStorage) {
  const clean = normalizeWorldbooksState(worldbooksState);
  if (context && isPlainObject(context.extensionSettings)) {
    context.extensionSettings[WORLDBOOK_SETTINGS_KEY] = deepClone(clean);
    if (typeof context.saveSettingsDebounced === 'function') {
      context.saveSettingsDebounced();
    }
  }
  if (storageImpl && typeof storageImpl.setItem === 'function') {
    try {
      storageImpl.setItem(LOCAL_WORLDBOOK_KEY, JSON.stringify(clean));
    } catch {
      // Ignore localStorage quota exceeded errors; extensionSettings remains primary in ST.
    }
  }
  return clean;
}

/* ==========================================================================
 * 本角色 / 本聊天绑定世界书（只读实时同步 + 仅作用于小手机的独立条目开关）
 * 绝不修改酒馆原世界书的 disable 状态，不影响主聊天正文与状态栏生成。
 * ========================================================================== */

export function createDefaultHostWorldbookOverrides() {
  return {
    enabled: true,
    bookOverrides: {},
    entryOverrides: {},
  };
}

export function normalizeHostWorldbookOverrides(raw) {
  const defaults = createDefaultHostWorldbookOverrides();
  if (!isPlainObject(raw)) return defaults;

  const bookOverrides = {};
  if (isPlainObject(raw.bookOverrides)) {
    for (const [bookId, val] of Object.entries(raw.bookOverrides)) {
      const k = clampString(bookId, 140, '');
      if (k && typeof val === 'boolean') {
        bookOverrides[k] = val;
      }
    }
  }

  const entryOverrides = {};
  if (isPlainObject(raw.entryOverrides)) {
    for (const [bookId, map] of Object.entries(raw.entryOverrides)) {
      const k = clampString(bookId, 140, '');
      if (!k || !isPlainObject(map)) continue;
      const cleanMap = {};
      for (const [uid, val] of Object.entries(map)) {
        const u = clampString(uid, 64, '');
        if (u && typeof val === 'boolean') {
          cleanMap[u] = val;
        }
      }
      if (Object.keys(cleanMap).length > 0) {
        entryOverrides[k] = cleanMap;
      }
    }
  }

  return {
    enabled: raw.enabled !== false,
    bookOverrides,
    entryOverrides,
  };
}

export function loadHostWorldbookOverrides(context, storageImpl = globalThis.localStorage) {
  let localData = null;
  if (storageImpl && typeof storageImpl.getItem === 'function') {
    try {
      const raw = storageImpl.getItem(LOCAL_HOST_WORLDBOOK_KEY);
      if (raw) localData = JSON.parse(raw);
    } catch {
      localData = null;
    }
  }
  const extData = isPlainObject(context?.extensionSettings?.[HOST_WORLDBOOK_SETTINGS_KEY])
    ? context.extensionSettings[HOST_WORLDBOOK_SETTINGS_KEY]
    : null;
  return normalizeHostWorldbookOverrides(extData || localData);
}

export function saveHostWorldbookOverrides(context, overridesState, storageImpl = globalThis.localStorage) {
  const clean = normalizeHostWorldbookOverrides(overridesState);
  if (context && isPlainObject(context.extensionSettings)) {
    context.extensionSettings[HOST_WORLDBOOK_SETTINGS_KEY] = deepClone(clean);
    if (typeof context.saveSettingsDebounced === 'function') {
      context.saveSettingsDebounced();
    }
  }
  if (storageImpl && typeof storageImpl.setItem === 'function') {
    try {
      storageImpl.setItem(LOCAL_HOST_WORLDBOOK_KEY, JSON.stringify(clean));
    } catch {
      // Quota-safe
    }
  }
  return clean;
}

export function setHostWorldbooksEnabled(overridesState, enabled) {
  const next = normalizeHostWorldbookOverrides(overridesState);
  next.enabled = Boolean(enabled);
  return next;
}

export function toggleHostWorldbookBook(overridesState, { bookId, enabled } = {}) {
  const next = normalizeHostWorldbookOverrides(overridesState);
  const key = clampString(String(bookId || ''), 140, '');
  if (!key) return next;
  if (Boolean(enabled) === true) {
    delete next.bookOverrides[key];
  } else {
    next.bookOverrides[key] = false;
  }
  return next;
}

export function toggleHostWorldbookEntry(
  overridesState,
  { bookId, entryUid, enabled, hostEnabled = undefined } = {}
) {
  const next = normalizeHostWorldbookOverrides(overridesState);
  const bKey = clampString(String(bookId || ''), 140, '');
  const uKey = clampString(String(entryUid ?? ''), 64, '');
  if (!bKey || !uKey) return next;
  const target = Boolean(enabled);
  if (typeof hostEnabled === 'boolean' && target === hostEnabled) {
    if (next.entryOverrides[bKey]) {
      delete next.entryOverrides[bKey][uKey];
      if (Object.keys(next.entryOverrides[bKey]).length === 0) {
        delete next.entryOverrides[bKey];
      }
    }
    return next;
  }
  if (!next.entryOverrides[bKey]) {
    next.entryOverrides[bKey] = {};
  }
  next.entryOverrides[bKey][uKey] = target;
  return next;
}

export function setBatchHostWorldbookEntries(
  overridesState,
  { bookId, entries = [], enabled } = {}
) {
  let next = normalizeHostWorldbookOverrides(overridesState);
  const bKey = clampString(String(bookId || ''), 140, '');
  if (!bKey || !Array.isArray(entries)) return next;
  for (const item of entries) {
    if (!item || item.uid === undefined || item.uid === null) continue;
    next = toggleHostWorldbookEntry(next, {
      bookId: bKey,
      entryUid: item.uid,
      enabled,
      hostEnabled: typeof item.hostEnabled === 'boolean' ? item.hostEnabled : undefined,
    });
  }
  return next;
}

export function resetHostWorldbookOverrides(overridesState, { bookId = '' } = {}) {
  const next = normalizeHostWorldbookOverrides(overridesState);
  const bKey = clampString(String(bookId || ''), 140, '');
  if (!bKey) {
    return {
      enabled: next.enabled,
      bookOverrides: {},
      entryOverrides: {},
    };
  }
  delete next.bookOverrides[bKey];
  delete next.entryOverrides[bKey];
  return next;
}

function normalizeLoadedBookEntries(rawData) {
  let rawEntries = null;
  if (Array.isArray(rawData)) {
    rawEntries = rawData;
  } else if (isPlainObject(rawData)) {
    const extracted = extractRawEntries(rawData);
    rawEntries = extracted.rawEntries;
  }
  if (!rawEntries || (!Array.isArray(rawEntries) && !isPlainObject(rawEntries))) {
    return [];
  }
  const list = Array.isArray(rawEntries) ? rawEntries : Object.values(rawEntries);
  const entries = [];
  const seenUids = new Set();
  for (let i = 0; i < list.length && entries.length < MAX_ENTRIES_PER_BOOK; i += 1) {
    const normalized = normalizeEntry(list[i], i);
    if (!normalized) continue;
    let uid = normalized.uid;
    if (seenUids.has(uid)) {
      uid = `${uid}_${i}`;
      normalized.uid = uid;
    }
    seenUids.add(uid);
    entries.push(normalized);
  }
  return entries;
}

async function fetchSingleHostWorldbookReadOnly(bookName, { context = null, tavernHelper = null } = {}) {
  const name = String(bookName || '').trim();
  if (!name) return null;

  // 1. Native SillyTavern context.loadWorldInfo(name) (reads live worldInfoCache / /api/worldinfo/get)
  if (context && typeof context.loadWorldInfo === 'function') {
    try {
      const loaded = await context.loadWorldInfo(name);
      if (loaded) {
        const entries = normalizeLoadedBookEntries(loaded);
        return entries;
      }
    } catch {
      // Fall through to TavernHelper
    }
  }

  // 2. TavernHelper / JS-Slash-Runner getWorldbook(name)
  if (tavernHelper && typeof tavernHelper.getWorldbook === 'function') {
    try {
      const loaded = await tavernHelper.getWorldbook(name);
      if (loaded) {
        const entries = normalizeLoadedBookEntries(loaded);
        return entries;
      }
    } catch {
      // Fall through
    }
  }

  // 3. Direct ST /api/worldinfo/get POST fallback when getRequestHeaders is available
  if (context && typeof context.getRequestHeaders === 'function' && typeof globalThis.fetch === 'function') {
    try {
      const resp = await globalThis.fetch('/api/worldinfo/get', {
        method: 'POST',
        headers: context.getRequestHeaders(),
        body: JSON.stringify({ name }),
      });
      if (resp && resp.ok) {
        const data = await resp.json();
        return normalizeLoadedBookEntries(data);
      }
    } catch {
      // Ignore network/offline errors
    }
  }

  return null;
}

/**
 * Discovers and read-only loads all worldbooks bound to the current Chat and current Character:
 * - Chat worldbook (`chatMetadata.world_info` / `getChatWorldbookName('current')`)
 * - Character primary worldbook (`character.data.extensions.world` / `getCharWorldbookNames('current').primary`)
 * - Character auxiliary worldbooks (`getCharWorldbookNames('current').additional` / `world_info.charLore`)
 * - Embedded `character.data.character_book` fallback (if not extracted into a named worldbook)
 */
export async function discoverAndLoadHostWorldbooks({
  context = null,
  tavernHelper = globalThis.TavernHelper,
  globalObj = globalThis,
} = {}) {
  const discovered = new Map(); // bookKey -> { id, name, scopes: Set, scopeLabels: [], entries: null | [] }

  const registerNamedBook = (rawName, scopeCode, scopeLabel) => {
    const cleanName = String(rawName || '').trim();
    if (!cleanName) return;
    const bookId = `world:${cleanName}`;
    if (!discovered.has(bookId)) {
      discovered.set(bookId, {
        id: bookId,
        name: cleanName,
        isNamed: true,
        scopes: new Set([scopeCode]),
        scopeLabels: [scopeLabel],
        rawFallback: null,
      });
    } else {
      const existing = discovered.get(bookId);
      if (!existing.scopes.has(scopeCode)) {
        existing.scopes.add(scopeCode);
        existing.scopeLabels.push(scopeLabel);
      }
    }
  };

  // 1. Current Chat Worldbook
  let chatBookName = '';
  if (isPlainObject(context?.chatMetadata) && typeof context.chatMetadata.world_info === 'string') {
    chatBookName = context.chatMetadata.world_info.trim();
  }
  if (!chatBookName && tavernHelper && typeof tavernHelper.getChatWorldbookName === 'function') {
    try {
      const n = tavernHelper.getChatWorldbookName('current');
      if (typeof n === 'string') chatBookName = n.trim();
    } catch {
      // Ignore when no chat open
    }
  }
  if (chatBookName) {
    registerNamedBook(chatBookName, 'chat', '本聊天');
  }

  // 2. Current Character Primary & Auxiliary Worldbooks
  const chId = context?.characterId;
  const character = (chId !== undefined && chId !== null && Array.isArray(context?.characters))
    ? context.characters[chId]
    : null;

  let primaryCharBook = '';
  if (typeof character?.data?.extensions?.world === 'string') {
    primaryCharBook = character.data.extensions.world.trim();
  }
  const auxCharBooks = [];
  if (tavernHelper && typeof tavernHelper.getCharWorldbookNames === 'function') {
    try {
      const charBooks = tavernHelper.getCharWorldbookNames('current');
      if (isPlainObject(charBooks)) {
        if (!primaryCharBook && typeof charBooks.primary === 'string') {
          primaryCharBook = charBooks.primary.trim();
        }
        if (Array.isArray(charBooks.additional)) {
          for (const b of charBooks.additional) {
            if (typeof b === 'string' && b.trim()) auxCharBooks.push(b.trim());
          }
        }
      }
    } catch {
      // Ignore if character not selected in TavernHelper
    }
  }

  // Native ST `world_info.charLore` lookup by avatar filename stem
  const avatarStem = typeof character?.avatar === 'string'
    ? character.avatar.replace(/\.[^/.]+$/, '').trim()
    : '';
  const charLoreArr = Array.isArray(context?.worldInfo?.charLore)
    ? context.worldInfo.charLore
    : (Array.isArray(globalObj?.world_info?.charLore) ? globalObj.world_info.charLore : []);
  if (avatarStem && charLoreArr.length > 0) {
    const matchedLore = charLoreArr.find((item) => isPlainObject(item) && String(item.name || '').trim() === avatarStem);
    if (Array.isArray(matchedLore?.extraBooks)) {
      for (const b of matchedLore.extraBooks) {
        if (typeof b === 'string' && b.trim()) auxCharBooks.push(b.trim());
      }
    }
  }

  if (primaryCharBook) {
    registerNamedBook(primaryCharBook, 'char_primary', '角色主书');
  }
  for (const auxName of auxCharBooks) {
    registerNamedBook(auxName, 'char_aux', '角色附加');
  }

  // 3. Load all discovered named books in parallel (read-only)
  const books = [];
  const entriesPromises = [...discovered.values()].map(async (item) => {
    const loadedEntries = await fetchSingleHostWorldbookReadOnly(item.name, { context, tavernHelper });
    if (!loadedEntries) return null;
    return {
      id: item.id,
      name: item.name,
      scopeBadge: item.scopeLabels.join(' + '),
      scopes: [...item.scopes],
      enabled: true,
      entries: loadedEntries,
    };
  });

  const resolvedNamed = (await Promise.all(entriesPromises)).filter(Boolean);
  books.push(...resolvedNamed);

  // 4. Fallback: embedded `character.data.character_book` when primary named book is absent or failed to load
  const hasLoadedCharPrimary = resolvedNamed.some((b) => b.scopes.includes('char_primary'));
  const embeddedRaw = character?.data?.character_book;
  if (!hasLoadedCharPrimary && isPlainObject(embeddedRaw) && embeddedRaw.entries !== undefined) {
    const embeddedEntries = normalizeLoadedBookEntries(embeddedRaw);
    if (embeddedEntries.length > 0) {
      const embName = clampString(
        embeddedRaw.name || `${character?.name || '当前角色'} · 内嵌世界书`,
        80,
        '角色内嵌世界书'
      );
      const embKey = `embedded:${avatarStem || character?.name || 'current'}`;
      books.push({
        id: embKey,
        name: embName,
        scopeBadge: '卡内嵌',
        scopes: ['char_embedded'],
        enabled: true,
        entries: embeddedEntries,
      });
    }
  }

  return books;
}

export function applyHostWorldbookOverrides(loadedHostBooks, overridesState) {
  const overrides = normalizeHostWorldbookOverrides(overridesState);
  const rawBooks = Array.isArray(loadedHostBooks) ? loadedHostBooks : [];

  const books = rawBooks.map((book) => {
    const bookOverride = Object.prototype.hasOwnProperty.call(overrides.bookOverrides, book.id)
      ? overrides.bookOverrides[book.id]
      : undefined;
    const bookEnabled = typeof bookOverride === 'boolean' ? bookOverride : (book.enabled !== false);
    const entryMap = isPlainObject(overrides.entryOverrides[book.id]) ? overrides.entryOverrides[book.id] : {};

    const entries = (Array.isArray(book.entries) ? book.entries : []).map((entry) => {
      const uidStr = String(entry.uid);
      const hostEnabled = typeof entry.hostEnabled === 'boolean' ? entry.hostEnabled : (entry.enabled !== false);
      const hasOverride = Object.prototype.hasOwnProperty.call(entryMap, uidStr);
      const effectiveEnabled = hasOverride ? Boolean(entryMap[uidStr]) : hostEnabled;
      return {
        ...entry,
        hostEnabled,
        enabled: effectiveEnabled,
        isOverridden: hasOverride && effectiveEnabled !== hostEnabled,
      };
    });

    const overrideCount = entries.filter((e) => e.isOverridden).length + (typeof bookOverride === 'boolean' && !bookEnabled ? 1 : 0);

    return {
      ...book,
      enabled: bookEnabled,
      overrideCount,
      entries,
    };
  });

  return {
    enabled: overrides.enabled,
    books,
  };
}

export function evaluateHostWorldbooks(
  loadedHostBooks,
  overridesState,
  {
    recentText = '',
    recentFloors = null,
    actionText = '',
    charName = '',
    userName = '',
    maxChars = 0,
  } = {}
) {
  const applied = applyHostWorldbookOverrides(loadedHostBooks, overridesState);
  if (!applied.enabled || applied.books.length === 0) {
    return {
      text: '',
      activeEntriesCount: 0,
      constantHitCount: 0,
      selectiveHitCount: 0,
      mode: 'append',
      hasEnabledBooks: false,
      totalBoundBooks: applied.books.length,
    };
  }
  const res = evaluateWorldbookBooks(applied.books, {
    recentText,
    recentFloors,
    actionText,
    charName,
    userName,
    maxChars,
  });
  return {
    ...res,
    totalBoundBooks: applied.books.length,
  };
}

export function toHostWorldbooksViewModel(loadedHostBooks, overridesState) {
  const applied = applyHostWorldbookOverrides(loadedHostBooks, overridesState);
  return {
    enabled: Boolean(applied.enabled),
    books: applied.books.map((book) => ({
      id: book.id,
      name: book.name,
      scopeBadge: String(book.scopeBadge || '角色/聊天'),
      enabled: Boolean(book.enabled),
      overrideCount: Number(book.overrideCount || 0),
      entries: book.entries.map((entry) => {
        const singleLine = String(entry.content || '').replace(/\s+/g, ' ').trim();
        const contentPreview = singleLine.length > 100 ? `${singleLine.slice(0, 100)}…` : singleLine;
        return {
          uid: entry.uid,
          comment: entry.comment,
          keys: entry.keys.slice(),
          secondaryKeys: Array.isArray(entry.secondaryKeys) ? entry.secondaryKeys.slice() : [],
          secondaryLogicLabel: SECONDARY_LOGIC_LABELS[entry.selectiveLogic] || '与任意',
          constant: Boolean(entry.constant),
          vectorized: Boolean(entry.vectorized),
          lightType: entry.lightType || (entry.constant ? 'constant' : (entry.vectorized ? 'vectorized' : 'selective')),
          enabled: Boolean(entry.enabled),
          hostEnabled: Boolean(entry.hostEnabled),
          isOverridden: Boolean(entry.isOverridden),
          order: entry.order,
          scanDepth: entry.scanDepth ?? null,
          contentPreview,
          charCount: String(entry.content || '').length,
        };
      }),
    })),
  };
}
