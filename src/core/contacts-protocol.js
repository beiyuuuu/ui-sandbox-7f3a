export const CONTACTS_INDEX_LETTERS = Object.freeze([
  'A', 'B', 'C', 'D', 'E', 'F', 'G',
  'H', 'I', 'J', 'K', 'L', 'M', 'N',
  'O', 'P', 'Q', 'R', 'S', 'T', 'U',
  'V', 'W', 'X', 'Y', 'Z', '#',
]);

const MAX_CONTACTS = 200;
const AVATAR_TONES = Object.freeze([
  'green',
  'blue',
  'indigo',
  'teal',
  'purple',
  'rose',
  'amber',
  'orange',
  'slate',
  'gray',
]);
const EXCLUDED_CHARS = /[\x00-\x08\x0b-\x1f\x7f]/g;

const CONTACTS_BLOCK_REGEX =
  /<(contacts-app|phone-contacts|contacts_app|phone_contacts)\b[^>]*>([\s\S]*?)<\/\1[ \t]*>/gi;

const CONTACTS_OPEN_TAG_REGEX =
  /<(contacts-app|phone-contacts|contacts_app|phone_contacts)\b[^>]*>/i;

const INLINE_REASONING_REGEX =
  /(<(contacts-app|phone-contacts|contacts_app|phone_contacts)\b[^>]*>[\s\S]*?<\/\2[ \t]*>)|<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\3[ \t]*>|$)/gi;

const DISPLAY_STRIP_REGEX =
  /(<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\2[ \t]*>|$))|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<(contacts-app|phone-contacts|contacts_app|phone_contacts)\b[^>]*>[\s\S]*?<\/\3[ \t]*>(?:[ \t]*\r?\n[ \t]*```)?|(?:```[\w-]*[ \t]*\r?\n[ \t]*)?<(contacts-app|phone-contacts|contacts_app|phone_contacts)\b[^>]*>[\s\S]*$/gi;

const OTHER_PHONE_BLOCKS_STRIP_REGEX =
  /<(cyber_phone_weibo|imessage-app|reddit_home|reddit_post|facebook|live-room|live_room|livestream|x-app|x_app|twitter|wechat-moments|moments|pyq|contacts-app|phone-contacts)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi;

/**
 * 23 Pinyin initial boundary anchors aligned with ICU `zh-Hans-u-co-pinyin`
 * (covering 阿/八/嚓/咑/妸/发/旮/哈/讥/咔/垃/妈/拏/噢/帊/七/呥/仨/他/屲/夕/丫/帀
 * using earliest first-tone anchors `吖` for A and `妑` for P so `啪/潘/裴 < 帊` also map to P).
 */
const PINYIN_BOUNDARIES = Object.freeze([
  ['A', '吖'],
  ['B', '八'],
  ['C', '嚓'],
  ['D', '咑'],
  ['E', '妸'],
  ['F', '发'],
  ['G', '旮'],
  ['H', '哈'],
  ['J', '讥'],
  ['K', '咔'],
  ['L', '垃'],
  ['M', '妈'],
  ['N', '拏'],
  ['O', '噢'],
  ['P', '妑'],
  ['Q', '七'],
  ['R', '呥'],
  ['S', '仨'],
  ['T', '他'],
  ['W', '屲'],
  ['X', '夕'],
  ['Y', '丫'],
  ['Z', '帀'],
]);

const POLYPHONE_SURNAME_OVERRIDES = Object.freeze({
  曾: 'Z',
  区: 'O',
  仇: 'Q',
  解: 'X',
  单: 'S',
  朴: 'P',
  查: 'Z',
  尉: 'Y',
  万俟: 'M',
});

let pinyinCollator = null;
function getPinyinCollator() {
  if (!pinyinCollator) {
    try {
      pinyinCollator = new Intl.Collator('zh-Hans-u-co-pinyin', {
        numeric: true,
        sensitivity: 'base',
      });
    } catch {
      pinyinCollator = new Intl.Collator('zh-CN', { numeric: true });
    }
  }
  return pinyinCollator;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value, maxLen = 200, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  const cleaned = value.replace(EXCLUDED_CHARS, '').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function cleanMultiline(value, maxLen = 800, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  const cleaned = value
    .replace(EXCLUDED_CHARS, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\\n/g, '\n')
    .trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function decodePipeValue(raw) {
  return String(raw ?? '')
    .replace(/\\n/g, '\n')
    .replace(/\\\|/g, '|')
    .replace(/\\\\/g, '\\');
}

function stableHashNum(input) {
  let hash = 2166136261;
  const text = String(input || '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function stableHash(input) {
  return stableHashNum(input).toString(36);
}

function computeAvatarTone(seed, explicitTone) {
  if (typeof explicitTone === 'string') {
    const trimmed = explicitTone.trim().toLowerCase();
    if (AVATAR_TONES.includes(trimmed)) return trimmed;
    if (/^\d+$/.test(trimmed)) {
      return AVATAR_TONES[Number(trimmed) % AVATAR_TONES.length];
    }
  }
  if (typeof explicitTone === 'number' && Number.isFinite(explicitTone)) {
    const idx = ((Math.round(explicitTone) % AVATAR_TONES.length) + AVATAR_TONES.length) % AVATAR_TONES.length;
    return AVATAR_TONES[idx];
  }
  return AVATAR_TONES[stableHashNum(seed || 'contact') % AVATAR_TONES.length];
}

function computeAvatarText(name, explicitText = '') {
  const cleanExplicit = cleanText(explicitText, 8, '');
  if (cleanExplicit) {
    return ([...cleanExplicit][0] || '#').toUpperCase();
  }
  const cleanName = cleanText(name, 80, '').replace(/^[@#+\s]+/, '').trim();
  if (!cleanName) return '#';
  const ch = [...cleanName][0] || '#';
  if (/^[0-9]$/.test(ch)) return '#';
  return ch.toUpperCase();
}

function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/[^\d+]/g, '');
}

/**
 * Classifies a contact display name into `'A'`..`'Z'` or `'#'`:
 * - ASCII / full-width Latin initial -> `'A'`..`'Z'`
 * - CJK Hanzi -> `Intl.Collator('zh-Hans-u-co-pinyin')` 23 Pinyin initial boundaries -> `'A'`..`'Z'`
 * - Pure phone numbers / digits / symbols / empty -> `'#'`
 */
export function getContactSectionLetter(name) {
  const trimmed = cleanText(name, 120, '');
  if (!trimmed) return '#';

  const first = [...trimmed][0];
  if (!first) return '#';

  // Half-width ASCII Latin A-Z
  if (/^[a-zA-Z]$/.test(first)) {
    return first.toUpperCase();
  }

  // Full-width Latin Ａ-Ｚ / ａ-ｚ
  const code = first.codePointAt(0) || 0;
  if (code >= 0xff21 && code <= 0xff3a) {
    return String.fromCharCode(code - 0xfee0);
  }
  if (code >= 0xff41 && code <= 0xff5a) {
    return String.fromCharCode(code - 0xff41 + 0x41);
  }

  // Pure digits, phone numbers, '+', '@', emoji, symbols -> '#'
  if (!/^[\u3400-\u9fff\uf900-\ufaff]$/.test(first)) {
    return '#';
  }

  // Common polyphonic Chinese surnames
  const twoChar = [...trimmed].slice(0, 2).join('');
  if (POLYPHONE_SURNAME_OVERRIDES[twoChar]) {
    return POLYPHONE_SURNAME_OVERRIDES[twoChar];
  }
  if (POLYPHONE_SURNAME_OVERRIDES[first]) {
    return POLYPHONE_SURNAME_OVERRIDES[first];
  }

  const collator = getPinyinCollator();
  for (let i = PINYIN_BOUNDARIES.length - 1; i >= 0; i -= 1) {
    const [letter, anchor] = PINYIN_BOUNDARIES[i];
    if (collator.compare(first, anchor) >= 0) {
      return letter;
    }
  }
  return 'A';
}

function sectionSortRank(letter) {
  const idx = CONTACTS_INDEX_LETTERS.indexOf(letter);
  return idx === -1 ? CONTACTS_INDEX_LETTERS.length - 1 : idx;
}

function compareContactItems(a, b) {
  const secA = getContactSectionLetter(a.name || a.phone);
  const secB = getContactSectionLetter(b.name || b.phone);
  const rankDiff = sectionSortRank(secA) - sectionSortRank(secB);
  if (rankDiff !== 0) return rankDiff;
  const collator = getPinyinCollator();
  const cmp = collator.compare(a.name || a.phone || '', b.name || b.phone || '');
  if (cmp !== 0) return cmp;
  return String(a.id || '').localeCompare(String(b.id || ''));
}

function normalizeMyCard(raw, userName = '') {
  const src = isPlainObject(raw) ? raw : {};
  const fallbackName = cleanText(userName, 48, '') || '我';
  const name = cleanText(src.name, 48, '') || fallbackName;
  return {
    name,
    avatarText: computeAvatarText(name, src.avatarText),
    avatarTone: computeAvatarTone(name, src.avatarTone),
    phone: cleanText(src.phone, 40, ''),
    title: cleanText(src.title, 80, ''),
    note: cleanMultiline(src.note, 360, ''),
  };
}

function normalizeContactItem(raw, idx = 0) {
  if (!isPlainObject(raw)) return null;
  const phone = cleanText(raw.phone, 40, '');
  const name = cleanText(raw.name, 60, '') || phone;
  if (!name) return null;

  const id = cleanText(raw.id, 80, '') || `ct_${stableHash(`${name}|${phone}|${idx}`)}`;
  const source = raw.source === 'manual' ? 'manual' : 'story';
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt > 0
      ? Math.round(raw.updatedAt)
      : typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
        ? cleanText(raw.updatedAt, 40, '')
        : 0;

  return {
    id,
    name,
    phone,
    handle: cleanText(raw.handle, 80, ''),
    relation: cleanText(raw.relation, 80, ''),
    company: cleanText(raw.company, 80, ''),
    note: cleanMultiline(raw.note, 500, ''),
    avatarText: computeAvatarText(name, raw.avatarText),
    avatarTone: computeAvatarTone(name || id, raw.avatarTone),
    source,
    updatedAt,
  };
}

/**
 * Creates a fresh Contacts state conforming to the frozen `chatState.apps.contacts` shape.
 */
export function createFreshContactsState(userName = '') {
  return {
    myCard: normalizeMyCard({}, userName),
    autoSyncFromStory: true,
    unreadCount: 0,
    lastError: null,
    items: [],
  };
}

/**
 * Deep-normalizes raw stored or partial Contacts state without mutating input.
 */
export function normalizeContactsState(raw, userName = '') {
  const src = isPlainObject(raw) ? raw : {};
  const myCard = normalizeMyCard(src.myCard, userName);
  const autoSyncFromStory = src.autoSyncFromStory !== false;
  const unreadRaw = Number(src.unreadCount);
  const unreadCount = Number.isFinite(unreadRaw) && unreadRaw > 0 ? Math.floor(unreadRaw) : 0;

  let lastError = null;
  if (typeof src.lastError === 'string' && src.lastError.trim()) {
    lastError = cleanText(src.lastError, 240, null);
  } else if (isPlainObject(src.lastError)) {
    lastError = cleanText(src.lastError.message ?? src.lastError.text, 240, null);
  }

  const rawItems = Array.isArray(src.items) ? src.items : [];
  const seenIds = new Set();
  const seenNames = new Map();
  const deduped = [];

  for (let i = 0; i < rawItems.length; i += 1) {
    const item = normalizeContactItem(rawItems[i], i);
    if (!item) continue;
    const nameKey = item.name.toLowerCase();
    if (seenIds.has(item.id)) continue;
    if (seenNames.has(nameKey)) {
      const existing = seenNames.get(nameKey);
      existing.phone = item.phone || existing.phone;
      existing.handle = item.handle || existing.handle;
      existing.relation = item.relation || existing.relation;
      existing.company = item.company || existing.company;
      existing.note = item.note || existing.note;
      if (item.source === 'manual') existing.source = 'manual';
      existing.updatedAt = Math.max(existing.updatedAt, item.updatedAt);
      continue;
    }
    seenIds.add(item.id);
    seenNames.set(nameKey, item);
    deduped.push(item);
  }

  deduped.sort(compareContactItems);

  return {
    myCard,
    autoSyncFromStory,
    unreadCount,
    lastError,
    items: deduped.slice(0, MAX_CONTACTS),
  };
}

function stripReasoningOutsideContacts(text) {
  if (typeof text !== 'string' || !text) return '';
  INLINE_REASONING_REGEX.lastIndex = 0;
  return text.replace(INLINE_REASONING_REGEX, (match, contactsBlock) => {
    if (contactsBlock) return contactsBlock;
    return '';
  });
}

/**
 * Checks whether assistant text contains `<contacts-app>` / `<phone-contacts>` outside `<think>`.
 */
export function hasContactsBlockMarkup(text) {
  if (typeof text !== 'string' || !text) return false;
  const cleaned = stripReasoningOutsideContacts(text);
  return CONTACTS_OPEN_TAG_REGEX.test(cleaned);
}

/**
 * Strips complete, fenced, and half-streamed `<contacts-app>` / `<phone-contacts>` blocks for display.
 */
export function stripContactsBlockForDisplay(text) {
  if (typeof text !== 'string' || !text) return '';
  DISPLAY_STRIP_REGEX.lastIndex = 0;
  return text
    .replace(DISPLAY_STRIP_REGEX, (match, reasoningBlock) => {
      if (reasoningBlock) return reasoningBlock;
      return '';
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const KIND_ALIASES = Object.freeze({
  联系人: 'contact',
  通讯录: 'contact',
  名录: 'contact',
  contact: 'contact',
  person: 'contact',
  我的名片: 'myCard',
  本人名片: 'myCard',
  名片: 'myCard',
  mycard: 'myCard',
  'my-card': 'myCard',
  my_card: 'myCard',
  self: 'myCard',
});

const CONTACT_FIELD_ALIASES = Object.freeze({
  id: 'id',
  姓名: 'name',
  名字: 'name',
  备注名: 'name',
  称呼: 'name',
  name: 'name',
  电话: 'phone',
  手机: 'phone',
  手机号: 'phone',
  电话号码: 'phone',
  号码: 'phone',
  phone: 'phone',
  tel: 'phone',
  mobile: 'phone',
  账号: 'handle',
  微信号: 'handle',
  微信: 'handle',
  社媒: 'handle',
  handle: 'handle',
  account: 'handle',
  wechat: 'handle',
  关系: 'relation',
  标签: 'relation',
  关系标签: 'relation',
  身份: 'relation',
  relation: 'relation',
  role: 'relation',
  tag: 'relation',
  单位: 'company',
  公司: 'company',
  剧组: 'company',
  团队: 'company',
  工作室: 'company',
  company: 'company',
  org: 'company',
  work: 'company',
  备注: 'note',
  印象: 'note',
  剧情备注: 'note',
  说明: 'note',
  note: 'note',
  memo: 'note',
  bio: 'note',
});

const MY_CARD_FIELD_ALIASES = Object.freeze({
  姓名: 'name',
  名字: 'name',
  name: 'name',
  电话: 'phone',
  手机: 'phone',
  手机号: 'phone',
  号码: 'phone',
  phone: 'phone',
  tel: 'phone',
  身份: 'title',
  头衔: 'title',
  职业: 'title',
  title: 'title',
  role: 'title',
  备注: 'note',
  说明: 'note',
  签名: 'note',
  note: 'note',
  memo: 'note',
  bio: 'note',
});

function resolveKindAlias(rawKind) {
  const key = String(rawKind || '').trim().toLowerCase();
  return KIND_ALIASES[key] || '';
}

function resolveFieldAlias(kind, rawKey) {
  const key = String(rawKey || '').trim().toLowerCase();
  const table = kind === 'myCard' ? MY_CARD_FIELD_ALIASES : CONTACT_FIELD_ALIASES;
  return table[key] || '';
}

function parsePipeSegments(inner) {
  const segments = [];
  let buf = '';
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === '\\' && i + 1 < inner.length) {
      buf += ch + inner[i + 1];
      i += 1;
      continue;
    }
    if (ch === '|') {
      segments.push(buf);
      buf = '';
      continue;
    }
    buf += ch;
  }
  segments.push(buf);
  return segments;
}

function parseSinglePipeRow(line) {
  let inner = line.trim();
  if (inner.startsWith('[') && inner.endsWith(']')) {
    inner = inner.slice(1, -1).trim();
  }
  if (!inner.includes('|')) return null;

  const segments = parsePipeSegments(inner);
  const kind = resolveKindAlias(segments[0]);
  if (!kind) return null;

  const fields = Object.create(null);
  let lastKey = '';

  for (let idx = 1; idx < segments.length; idx += 1) {
    const seg = segments[idx].trim();
    if (!seg) continue;
    const kvMatch = /^([a-zA-Z_\u4e00-\u9fff-]+)[ \t]*[=:：][ \t]*([\s\S]*)$/.exec(seg);
    const canonical = kvMatch ? resolveFieldAlias(kind, kvMatch[1]) : '';
    if (kvMatch && canonical) {
      fields[canonical] = decodePipeValue(kvMatch[2]).trim();
      lastKey = canonical;
    } else if (lastKey === 'note') {
      fields.note = `${fields.note} | ${decodePipeValue(seg).trim()}`.trim();
    }
  }

  if (Object.keys(fields).length === 0) return null;
  return { kind, fields };
}

function parseContactsBlockBody(rawBody) {
  let body = String(rawBody ?? '').replace(/\r\n?/g, '\n').trim();
  const innerFence = /^```[\w-]*[ \t]*\n([\s\S]*?)\n[ \t]*```$/.exec(body);
  if (innerFence) {
    body = innerFence[1].trim();
  }
  if (!body) {
    return { empty: true, rows: [] };
  }

  const lines = body.split('\n');
  const rows = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i++].trim();
    if (!trimmed || /^```/.test(trimmed)) continue;

    // Support multi-line `[联系人] ... [/联系人]` or `[我的名片] ... [/我的名片]`
    const openMatch = /^\[([a-zA-Z_\u4e00-\u9fff-]+)\]$/.exec(trimmed);
    const blockKind = openMatch ? resolveKindAlias(openMatch[1]) : '';
    if (openMatch && blockKind) {
      const rawClose = `[/${openMatch[1].toLowerCase()}]`;
      const canonicalClose = blockKind === 'myCard' ? '[/mycard]' : '[/contact]';
      const fields = Object.create(null);

      while (i < lines.length) {
        const nextLine = lines[i++].trim();
        const lower = nextLine.toLowerCase();
        if (lower === rawClose || lower === canonicalClose) break;
        if (!nextLine) continue;
        const kv = /^([a-zA-Z_\u4e00-\u9fff-]+)[ \t]*[=:：][ \t]*(.*)$/.exec(nextLine);
        const canonical = kv ? resolveFieldAlias(blockKind, kv[1]) : '';
        if (kv && canonical) {
          fields[canonical] = decodePipeValue(kv[2]).trim();
        }
      }
      if (Object.keys(fields).length > 0) {
        rows.push({ kind: blockKind, fields });
      }
      continue;
    }

    const pipeRow = parseSinglePipeRow(trimmed);
    if (pipeRow) {
      rows.push(pipeRow);
    }
  }

  return { empty: false, rows };
}

/**
 * Extracts `<contacts-app>` or `<phone-contacts>` payload blocks from raw LLM text.
 * Automatically ignores `<think>...</think>` reasoning blocks.
 */
export function extractContactsPayload(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return {
      found: false,
      ok: false,
      empty: false,
      myCard: null,
      contacts: [],
      items: [],
      error: null,
    };
  }

  const cleaned = stripReasoningOutsideContacts(rawText);
  const blocks = [];
  CONTACTS_BLOCK_REGEX.lastIndex = 0;
  let match;
  while ((match = CONTACTS_BLOCK_REGEX.exec(cleaned)) !== null) {
    blocks.push(match[2]);
  }

  if (blocks.length === 0) {
    if (CONTACTS_OPEN_TAG_REGEX.test(cleaned)) {
      return {
        found: true,
        ok: false,
        empty: false,
        myCard: null,
        contacts: [],
        items: [],
        error: '通讯录协议块尚未闭合（incomplete <contacts-app> block）。',
      };
    }
    return {
      found: false,
      ok: false,
      empty: false,
      myCard: null,
      contacts: [],
      items: [],
      error: null,
    };
  }

  let allEmpty = true;
  let myCard = null;
  const contacts = [];

  for (const block of blocks) {
    const parsed = parseContactsBlockBody(block);
    if (!parsed.empty) allEmpty = false;
    for (const row of parsed.rows) {
      if (row.kind === 'myCard') {
        const cardPatch = {
          name: cleanText(row.fields.name, 48, ''),
          phone: cleanText(row.fields.phone, 40, ''),
          title: cleanText(row.fields.title, 80, ''),
          note: cleanMultiline(row.fields.note, 360, ''),
        };
        if (cardPatch.name || cardPatch.phone || cardPatch.title || cardPatch.note) {
          myCard = { ...(myCard || {}), ...Object.fromEntries(Object.entries(cardPatch).filter(([, v]) => Boolean(v))) };
        }
      } else if (row.kind === 'contact') {
        const phone = cleanText(row.fields.phone, 40, '');
        const name = cleanText(row.fields.name, 60, '') || phone;
        if (!name) continue;
        contacts.push({
          id: cleanText(row.fields.id, 80, ''),
          name,
          phone,
          handle: cleanText(row.fields.handle, 80, ''),
          relation: cleanText(row.fields.relation, 80, ''),
          company: cleanText(row.fields.company, 80, ''),
          note: cleanMultiline(row.fields.note, 500, ''),
        });
      }
    }
  }

  if (allEmpty) {
    return {
      found: true,
      ok: true,
      empty: true,
      myCard: null,
      contacts: [],
      items: [],
      error: null,
    };
  }

  if (!myCard && contacts.length === 0) {
    return {
      found: true,
      ok: false,
      empty: false,
      myCard: null,
      contacts: [],
      items: [],
      error: '通讯录协议块未解析到有效联系人或名片记录。',
    };
  }

  return {
    found: true,
    ok: true,
    empty: false,
    myCard,
    contacts,
    items: contacts,
    error: null,
  };
}

/**
 * Applies an extracted contacts payload (or raw string containing `<contacts-app>`) into state.
 */
export function applyContactsPayload(
  contactsState,
  payloadOrRaw,
  { userName = '', isOpen = false, respectAutoSync = false, now = Date.now() } = {}
) {
  const next = normalizeContactsState(contactsState, userName);
  const extracted =
    typeof payloadOrRaw === 'string' ? extractContactsPayload(payloadOrRaw) : payloadOrRaw;

  if (!extracted || !extracted.found || !extracted.ok || extracted.empty) {
    return {
      state: next,
      applied: false,
      addedCount: 0,
      updatedCount: 0,
      myCardUpdated: false,
    };
  }

  if (respectAutoSync && !next.autoSyncFromStory) {
    return {
      state: next,
      applied: false,
      addedCount: 0,
      updatedCount: 0,
      myCardUpdated: false,
    };
  }

  let myCardUpdated = false;
  if (isPlainObject(extracted.myCard)) {
    const mc = extracted.myCard;
    if (mc.name && mc.name !== next.myCard.name) {
      next.myCard.name = cleanText(mc.name, 48, next.myCard.name);
      next.myCard.avatarText = computeAvatarText(next.myCard.name);
      myCardUpdated = true;
    }
    if (mc.phone && mc.phone !== next.myCard.phone) {
      next.myCard.phone = cleanText(mc.phone, 40, next.myCard.phone);
      myCardUpdated = true;
    }
    if (mc.title && mc.title !== next.myCard.title) {
      next.myCard.title = cleanText(mc.title, 80, next.myCard.title);
      myCardUpdated = true;
    }
    if (mc.note && mc.note !== next.myCard.note) {
      next.myCard.note = cleanMultiline(mc.note, 360, next.myCard.note);
      myCardUpdated = true;
    }
  }

  const incomingList = Array.isArray(extracted.contacts)
    ? extracted.contacts
    : Array.isArray(extracted.items)
      ? extracted.items
      : [];

  let addedCount = 0;
  let updatedCount = 0;

  for (let idx = 0; idx < incomingList.length; idx += 1) {
    const raw = incomingList[idx];
    if (!isPlainObject(raw)) continue;
    const phone = cleanText(raw.phone, 40, '');
    const name = cleanText(raw.name, 60, '') || phone;
    if (!name) continue;

    // Do not duplicate the viewer's own card as a regular contact unless already added manually
    if (
      next.myCard.name &&
      name.toLowerCase() === next.myCard.name.toLowerCase() &&
      !next.items.some((it) => it.name.toLowerCase() === name.toLowerCase())
    ) {
      if (phone && !next.myCard.phone) {
        next.myCard.phone = phone;
        myCardUpdated = true;
      }
      if (raw.relation && !next.myCard.title) {
        next.myCard.title = cleanText(raw.relation, 80, '');
        myCardUpdated = true;
      }
      if (raw.note && !next.myCard.note) {
        next.myCard.note = cleanMultiline(raw.note, 360, '');
        myCardUpdated = true;
      }
      continue;
    }

    const cleanId = cleanText(raw.id, 80, '');
    const digits = normalizePhoneDigits(phone);
    const existing = next.items.find(
      (it) =>
        (cleanId && it.id === cleanId) ||
        it.name.toLowerCase() === name.toLowerCase() ||
        (digits.length >= 7 && normalizePhoneDigits(it.phone) === digits)
    );

    if (existing) {
      const isManual = existing.source === 'manual';
      let changed = false;
      if (phone && (!isManual || !existing.phone) && phone !== existing.phone) {
        existing.phone = phone;
        changed = true;
      }
      const handle = cleanText(raw.handle, 80, '');
      if (handle && (!isManual || !existing.handle) && handle !== existing.handle) {
        existing.handle = handle;
        changed = true;
      }
      const relation = cleanText(raw.relation, 80, '');
      if (relation && (!isManual || !existing.relation) && relation !== existing.relation) {
        existing.relation = relation;
        changed = true;
      }
      const company = cleanText(raw.company, 80, '');
      if (company && (!isManual || !existing.company) && company !== existing.company) {
        existing.company = company;
        changed = true;
      }
      const note = cleanMultiline(raw.note, 500, '');
      if (note && (!isManual || !existing.note) && note !== existing.note) {
        existing.note = note;
        changed = true;
      }
      if (changed) {
        existing.updatedAt = now + idx;
        updatedCount += 1;
      }
    } else {
      const newItem = normalizeContactItem(
        {
          id: cleanId || `ct_${stableHash(`${name}|${phone}|${now}|${idx}`)}`,
          name,
          phone,
          handle: raw.handle,
          relation: raw.relation,
          company: raw.company,
          note: raw.note,
          source: 'story',
          updatedAt: now + idx,
        },
        next.items.length + idx
      );
      if (newItem) {
        next.items.push(newItem);
        addedCount += 1;
      }
    }
  }

  next.items.sort(compareContactItems);
  if (next.items.length > MAX_CONTACTS) {
    next.items = next.items.slice(0, MAX_CONTACTS);
  }

  if (addedCount > 0 && !isOpen) {
    next.unreadCount = Math.max(0, next.unreadCount + addedCount);
  }
  next.lastError = null;

  return {
    state: next,
    applied: addedCount > 0 || updatedCount > 0 || myCardUpdated,
    addedCount,
    updatedCount,
    myCardUpdated,
  };
}

/**
 * Pure mutator: creates or updates a manual contact entry and re-sorts alphabetically.
 */
export function upsertManualContact(contactsState, entry = {}, { userName = '', now = Date.now() } = {}) {
  const next = normalizeContactsState(contactsState, userName);
  const src = isPlainObject(entry) ? entry : {};
  const phone = cleanText(src.phone, 40, '');
  const name = cleanText(src.name, 60, '') || phone;
  if (!name) {
    return { state: next, item: null, created: false };
  }

  const targetId = cleanText(src.id, 80, '');
  let existing = targetId ? next.items.find((it) => it.id === targetId) : null;
  if (!existing) {
    existing = next.items.find((it) => it.name.toLowerCase() === name.toLowerCase()) || null;
  }

  if (existing) {
    existing.name = name;
    existing.phone = phone;
    existing.handle = cleanText(src.handle, 80, '');
    existing.relation = cleanText(src.relation, 80, '');
    existing.company = cleanText(src.company, 80, '');
    existing.note = cleanMultiline(src.note, 500, '');
    existing.avatarText = computeAvatarText(name, src.avatarText);
    existing.avatarTone =
      src.avatarTone !== undefined && src.avatarTone !== ''
        ? computeAvatarTone(name, src.avatarTone)
        : existing.avatarTone;
    existing.source = src.source === 'story' ? 'story' : 'manual';
    existing.updatedAt = now;
    next.items.sort(compareContactItems);
    return { state: next, item: { ...existing }, created: false };
  }

  const createdItem = normalizeContactItem(
    {
      id: targetId || `ct_m_${stableHash(`${name}|${phone}|${now}`)}`,
      name,
      phone,
      handle: src.handle,
      relation: src.relation,
      company: src.company,
      note: src.note,
      avatarText: src.avatarText,
      avatarTone: src.avatarTone,
      source: src.source === 'story' ? 'story' : 'manual',
      updatedAt: now,
    },
    next.items.length
  );

  next.items.push(createdItem);
  next.items.sort(compareContactItems);
  if (next.items.length > MAX_CONTACTS) {
    next.items = next.items.slice(0, MAX_CONTACTS);
  }
  return { state: next, item: { ...createdItem }, created: true };
}

/**
 * Pure mutator: deletes a contact entry by id string or `{ id, contactId, name }` object.
 */
export function deleteContactEntry(contactsState, target, { userName = '' } = {}) {
  const next = normalizeContactsState(contactsState, userName);
  const id =
    typeof target === 'string'
      ? cleanText(target, 80, '')
      : isPlainObject(target)
        ? cleanText(target.id || target.contactId, 80, '')
        : '';
  const targetName = isPlainObject(target) ? cleanText(target.name, 60, '').toLowerCase() : '';

  const beforeLen = next.items.length;
  let deletedId = '';
  next.items = next.items.filter((it) => {
    const matchById = Boolean(id && it.id === id);
    const matchByName = Boolean(!id && targetName && it.name.toLowerCase() === targetName);
    if (matchById || matchByName) {
      deletedId = it.id;
      return false;
    }
    return true;
  });

  return {
    state: next,
    removed: next.items.length < beforeLen,
    deletedId,
  };
}

/**
 * Pure mutator: updates the player's own pinned `My Card` (`我的名片`).
 */
export function updateMyContactCard(contactsState, patch = {}, { userName = '' } = {}) {
  const next = normalizeContactsState(contactsState, userName);
  const src = isPlainObject(patch) ? patch : {};
  const nextName =
    typeof src.name === 'string' && src.name.trim()
      ? cleanText(src.name, 48, next.myCard.name)
      : next.myCard.name;

  next.myCard = {
    name: nextName,
    avatarText: computeAvatarText(
      nextName,
      src.avatarText !== undefined ? src.avatarText : ''
    ),
    avatarTone:
      src.avatarTone !== undefined && src.avatarTone !== ''
        ? computeAvatarTone(nextName, src.avatarTone)
        : next.myCard.avatarTone,
    phone: src.phone !== undefined ? cleanText(src.phone, 40, '') : next.myCard.phone,
    title: src.title !== undefined ? cleanText(src.title, 80, '') : next.myCard.title,
    note: src.note !== undefined ? cleanMultiline(src.note, 360, '') : next.myCard.note,
  };

  return { state: next, myCard: { ...next.myCard } };
}

/**
 * Pure mutator: clears unread contact notifications (`unreadCount = 0`).
 */
export function clearContactsUnread(contactsState, { userName = '' } = {}) {
  const next = normalizeContactsState(contactsState, userName);
  next.unreadCount = 0;
  return { state: next };
}

/**
 * Pure mutator: toggles `autoSyncFromStory` boolean.
 */
export function setContactsAutoSync(contactsState, enabled, { userName = '' } = {}) {
  const next = normalizeContactsState(contactsState, userName);
  const val = isPlainObject(enabled)
    ? Boolean(enabled.enabled ?? enabled.autoSyncFromStory)
    : Boolean(enabled);
  next.autoSyncFromStory = val;
  return { state: next, autoSyncFromStory: next.autoSyncFromStory };
}

function buildContactsMemorySummary(state, player) {
  const lines = [];
  const mc = state.myCard;
  const cardParts = [
    `姓名：${mc.name || player}`,
    mc.title ? `身份：${mc.title}` : '',
    mc.phone ? `电话：${mc.phone}` : '',
    mc.note ? `备注：${cleanText(mc.note, 90, '')}` : '',
  ].filter(Boolean);
  lines.push(`- 玩家本人名片：${cardParts.join('｜')}`);

  if (state.items.length === 0) {
    lines.push('- 已存联系人：暂未收录联系人。');
  } else {
    const preview = state.items.slice(0, MAX_CONTACTS).map((it) => {
      const segs = [
        it.name,
        it.relation ? `(${it.relation})` : '',
        it.phone ? `📞${it.phone}` : '',
        it.handle ? `${it.handle}` : '',
        it.company ? `@${it.company}` : '',
        it.note ? `「${cleanText(it.note, 48, '')}」` : '',
      ].filter(Boolean);
      return segs.join(' ');
    });
    lines.push(`- 已存通讯录（共 ${state.items.length} 人）：${preview.join('；')}`);
  }
  return lines.join('\n');
}

/**
 * Builds the turn-level system injection prompt for SillyTavern main story turns.
 */
export function buildContactsSystemInjection({
  charName = '',
  userName = '我',
  userPersona = '',
  contactsState = null,
  includeBuiltinFormat = true,
} = {}) {
  const player = cleanText(userName, 48, '我') || '我';
  const mainChar = cleanText(charName, 48, '');
  const personaSnippet = cleanText(userPersona, 260, '');
  const state = normalizeContactsState(contactsState, player);
  const summary = buildContactsMemorySummary(state, player);

  if (!includeBuiltinFormat || !state.autoSyncFromStory) {
    return [
      `[赛博小手机 · 通讯录记忆同步${!includeBuiltinFormat ? '（当前由挂载世界书接管格式规则）' : '（自动补充已关闭）'}]`,
      `以下为「${player}」手机通讯录中的名片与角色联系方式，供剧情自然呼应：`,
      personaSnippet ? `- 玩家身份：${personaSnippet}` : '',
      summary,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    '[赛博小手机 · 通讯录协议（对用户正文不可见）]',
    '1. 静默原则：普通对话回合若没有新角色加入社交圈、交换手机号/微信号，也没有重要关系备注变化，不要输出 <contacts-app> 块。',
    '2. 自动补充原则：当剧情中出现与玩家建立联系的新角色、交换联系方式或关系身份发生明显变化时，请在正文最末尾附带 <contacts-app>...</contacts-app> 块（正文不要出现标签字样）：',
    `   - 联系人行：[联系人 | 姓名=${mainChar || '角色名'} | 电话=139 xxxx xxxx | 账号=@handle_or_wxid | 关系=与玩家的关系身份 | 单位=所属机构/学校/团队 | 备注=贴合剧情的私密印象备注]`,
    `   - 玩家名片（仅在需要补全玩家身份号码时可选输出）：[我的名片 | 姓名=${player} | 电话=138 xxxx xxxx | 身份=职业或身份 | 备注=当前状态]`,
    personaSnippet ? `3. 玩家人设：${personaSnippet}` : '',
    `${personaSnippet ? '4' : '3'}. 当前通讯录摘要：`,
    summary,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Builds standalone `orderedPrompts` array for background `根据剧情生成` contacts sync.
 */
export function buildStandaloneContactsPrompt({
  charName = '',
  userName = '我',
  userPersona = '',
  recentMessages = [],
  contactsState = null,
  reason = 'sync',
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const player = cleanText(userName, 48, '我') || '我';
  const mainChar = cleanText(charName, 48, '主角') || '主角';
  const personaSnippet = cleanText(userPersona, 320, '');
  const state = normalizeContactsState(contactsState, player);
  const summary = buildContactsMemorySummary(state, player);

  const recentStory = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-8)
    .map((msg) => {
      const speaker = cleanText(msg?.name || (msg?.is_user ? player : mainChar), 24, '剧情');
      OTHER_PHONE_BLOCKS_STRIP_REGEX.lastIndex = 0;
      const body = String(msg?.mes || '')
        .replace(OTHER_PHONE_BLOCKS_STRIP_REGEX, '')
        .trim()
        .slice(0, 240);
      return body ? `${speaker}：${body}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const systemLines = [
    '你是「赛博小手机 · 通讯录」后台人脉与角色名片整理引擎。',
    '只输出一个合法的 <contacts-app>...</contacts-app> 数据块，不要输出任何额外解释、开场白或 Markdown 代码块围栏。',
    `请站在玩家「${player}」本人手机通讯录的视角撰写备注名、关系标签与主观剧情印象，号码采用逼真的手机号码格式（如 139 0601 8821）。`,
  ];

  if (includeBuiltinFormat) {
    systemLines.push(
      '严格遵守 <contacts-app> 竖线行格式：',
      '<contacts-app>',
      `[我的名片 | 姓名=${player} | 电话=138 0102 9912 | 身份=贴合人设的身份 | 备注=一句话近况]`,
      `[联系人 | 姓名=${mainChar} | 电话=139 0601 8821 | 账号=@专属账号或微信号 | 关系=与玩家的关系标签 | 单位=所属机构/学校/团队 | 备注=站在玩家视角的鲜活细节印象]`,
      '</contacts-app>'
    );
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push('\n【挂载的通讯录世界书规则】\n' + String(worldbookText).trim());
  }

  const needMyCard = !state.myCard.phone || !state.myCard.title;
  const incompleteContacts = state.items.filter(
    (it) => it && it.name && (!it.phone || !it.relation || !it.note || (!it.handle && !it.company))
  );
  const incompleteBlock = incompleteContacts.length > 0
    ? [
        '【待自动补全的空白名片（最高优先级：以下联系人由玩家仅输入姓名或部分信息手动添加，本次必须优先逐一输出完整的 [联系人 | 姓名=原名 | 电话=逼真手机号 | 账号=@专属社交账号 | 关系=与玩家的关系身份 | 单位=所属机构/公司/学校 | 备注=站在玩家视角的鲜活主观印象] 将所有空白项补齐！）】',
        ...incompleteContacts.slice(0, 40).map((it) => {
          const missing = [
            !it.phone ? '缺电话' : '',
            !it.handle ? '缺账号' : '',
            !it.relation ? '缺关系' : '',
            !it.company ? '缺单位' : '',
            !it.note ? '缺备注' : '',
          ].filter(Boolean).join('、');
          return `- ${it.name}（${missing}）`;
        }),
      ].join('\n')
    : '';
  const userContent = [
    `当前核心角色：${mainChar}；手机主人（玩家）：${player}`,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    `当前通讯录已有数据：\n${summary}`,
    incompleteBlock,
    recentStory ? `近期剧情上下文：\n${recentStory}` : '',
    `【本次任务（reason=${cleanText(reason, 32, 'sync')}）】`,
    `请全面梳理角色卡、世界书、长期记忆与近期剧情，为「${player}」生成或更新所有确有私人联络基础的联系人（不设 3–6 位人为数量上限！${incompleteContacts.length > 0 ? '务必包含上方所有【待自动补全的空白名片】并补齐缺失字段，同时' : ''}凡设定与剧情中理应存在于玩家通讯录里的核心角色「${mainChar}」、家人亲属、挚友同伴、同事上下级、业务或日常对接人应出尽出，一次补齐；已有且无需变动的存量联系人无需重复抄写，无私人交集的陌生公众人物或路人严禁凑数塞入）${needMyCard ? '，并顺带补全 1 行 [我的名片 | ...]' : ''}。`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system', content: systemLines.join('\n') },
    { role: 'user', content: userContent },
  ];
}
