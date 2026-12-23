export const SUPPORTED_APP_IDS = ['weibo', 'wechat', 'imessage', 'facebook', 'forum', 'live', 'x', 'contacts', 'ai'];
export const WORLDBOOK_SETTINGS_KEY = 'st_cyber_phone_worldbooks';
export const LOCAL_WORLDBOOK_KEY = 'st_cyber_phone_wb_v1';

const VALID_APP_IDS = new Set(SUPPORTED_APP_IDS);
const VALID_MODES = new Set(['append', 'override']);
const MAX_BOOKS_PER_APP = 50;
const MAX_ENTRIES_PER_BOOK = 2000;
const MAX_REGEX_PATTERN_LEN = 240;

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

function normalizeKeyArray(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
      .slice(0, 60);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[,，\n]/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 60);
  }
  return [];
}

function normalizeEntry(raw, fallbackIndex = 0) {
  if (!isPlainObject(raw)) return null;
  const keys = normalizeKeyArray(raw.key ?? raw.keys);
  const secondaryKeys = normalizeKeyArray(raw.keysecondary ?? raw.secondary_keys ?? raw.secondaryKeys);
  const content = typeof raw.content === 'string' ? raw.content : '';
  const uid = String(raw.uid ?? raw.id ?? fallbackIndex);
  const comment = clampString(
    raw.comment || raw.name || keys.join(', ') || '未命名条目',
    120,
    '未命名条目'
  );
  const selectiveLogic = clampInt(raw.selectiveLogic ?? raw.selective_logic, 0, 3, 0);
  const constant = Boolean(raw.constant);
  const enabled = raw.disable !== true && raw.enabled !== false;
  const order = clampInt(raw.order ?? raw.insertion_order, -9999, 99999, 100);

  return {
    uid,
    comment,
    content,
    keys,
    secondaryKeys,
    selectiveLogic,
    constant,
    enabled,
    order,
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

export function matchWorldbookKey(key, text) {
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

  return hay.toLowerCase().includes(cleanKey.toLowerCase());
}

function isEntryTriggered(entry, recentText) {
  if (!entry || entry.enabled === false) return false;
  if (!entry.content || !entry.content.trim()) return false;
  if (entry.constant) return true;

  const primaryKeys = Array.isArray(entry.keys) ? entry.keys : [];
  if (primaryKeys.length === 0) return false;
  const primaryMatched = primaryKeys.some((k) => matchWorldbookKey(k, recentText));
  if (!primaryMatched) return false;

  const secondaryKeys = Array.isArray(entry.secondaryKeys) ? entry.secondaryKeys : [];
  if (secondaryKeys.length === 0) return true;

  const logic = clampInt(entry.selectiveLogic, 0, 3, 0);
  if (logic === 0) {
    // AND_ANY
    return secondaryKeys.some((k) => matchWorldbookKey(k, recentText));
  }
  if (logic === 1) {
    // NOT_ALL
    return !secondaryKeys.every((k) => matchWorldbookKey(k, recentText));
  }
  if (logic === 2) {
    // NOT_ANY
    return !secondaryKeys.some((k) => matchWorldbookKey(k, recentText));
  }
  // 3: AND_ALL
  return secondaryKeys.every((k) => matchWorldbookKey(k, recentText));
}

function substituteMacros(content, charName, userName) {
  let out = String(content || '');
  if (charName) out = out.replace(/\{\{char\}\}/gi, charName);
  if (userName) out = out.replace(/\{\{user\}\}/gi, userName);
  return out;
}

export function evaluateAppWorldbooks(
  appWbConfig,
  { recentText = '', charName = '', userName = '', maxChars = 0 } = {}
) {
  const mode = 'append';
  if (!appWbConfig || appWbConfig.enabled === false || !Array.isArray(appWbConfig.books)) {
    return { text: '', activeEntriesCount: 0, mode, hasEnabledBooks: false };
  }

  const enabledBooks = appWbConfig.books.filter((b) => b && b.enabled !== false);
  if (enabledBooks.length === 0) {
    return { text: '', activeEntriesCount: 0, mode, hasEnabledBooks: false };
  }

  const triggered = [];
  enabledBooks.forEach((book, bookIdx) => {
    const entries = Array.isArray(book.entries) ? book.entries : [];
    entries.forEach((entry, entryIdx) => {
      if (isEntryTriggered(entry, recentText)) {
        triggered.push({
          order: clampInt(entry.order, -9999, 99999, 100),
          bookIdx,
          entryIdx,
          content: substituteMacros(entry.content, charName, userName).trim(),
        });
      }
    });
  });

  triggered.sort((a, b) => (a.order - b.order) || (a.bookIdx - b.bookIdx) || (a.entryIdx - b.entryIdx));

  const explicitCap = Number(maxChars);
  const hasExplicitCap = Number.isFinite(explicitCap) && explicitCap > 0;
  const safeMax = hasExplicitCap ? Math.max(200, Math.round(explicitCap)) : Infinity;
  const chunks = [];
  let totalLen = 0;
  let activeEntriesCount = 0;

  for (const item of triggered) {
    if (!item.content) continue;
    if (!hasExplicitCap) {
      chunks.push(item.content);
      activeEntriesCount += 1;
      continue;
    }
    const sepLen = chunks.length > 0 ? 2 : 0;
    if (totalLen + sepLen >= safeMax) break;
    const remaining = safeMax - totalLen - sepLen;
    if (item.content.length <= remaining) {
      chunks.push(item.content);
      totalLen += sepLen + item.content.length;
      activeEntriesCount += 1;
    } else if (remaining > 24) {
      chunks.push(`${item.content.slice(0, remaining - 1)}…`);
      totalLen += sepLen + remaining;
      activeEntriesCount += 1;
      break;
    } else {
      break;
    }
  }

  return {
    text: chunks.join('\n\n'),
    activeEntriesCount,
    mode,
    hasEnabledBooks: true,
  };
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
            constant: Boolean(entry.constant),
            enabled: Boolean(entry.enabled),
            order: entry.order,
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
