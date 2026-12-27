import { splitMultiPairBilingualText } from './bilingual.js';
export const IMESSAGE_TAG_OPEN = '<imessage-app>';
export const IMESSAGE_TAG_CLOSE = '</imessage-app>';
export const IMESSAGE_START_MARKER = '<!--CYBER_PHONE_IMESSAGE_START';
export const IMESSAGE_END_MARKER = 'CYBER_PHONE_IMESSAGE_END-->';

const IMESSAGE_TAG_REGEX = /<imessage-app>([\s\S]*?)<\/imessage-app>/gi;
const IMESSAGE_COMMENT_REGEX = /<!--\s*CYBER_PHONE_IMESSAGE_START\b([\s\S]*?)CYBER_PHONE_IMESSAGE_END\s*-->/gi;
const THINK_BLOCK_REGEX =
  /<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi;

const DISPLAY_STRIP_PATTERNS = [
  /<imessage-app>[\s\S]*?<\/imessage-app>/gi,
  /<!--\s*CYBER_PHONE_IMESSAGE_START\b[\s\S]*?CYBER_PHONE_IMESSAGE_END\s*-->/gi,
  /<imessage-app>[\s\S]*$/i,
  /<!--\s*CYBER_PHONE_IMESSAGE_START\b[\s\S]*$/i,
];

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function clampString(value, maxLen = 600, fallback = '') {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value).slice(0, maxLen);
    }
    return fallback;
  }
  return value.trim().slice(0, maxLen);
}

function hashString(text) {
  let hash = 2166136261;
  const str = String(text || '');
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

const MAX_IMESSAGE_DATA_URL_LEN = 8000000;
const MAX_IMESSAGE_HTTP_URL_LEN = 2048;

export const VALID_IMESSAGE_CURRENCIES = ['¥', '$', '€', '£'];
const VALID_IMESSAGE_MONEY_STATUSES = new Set(['pending', 'accepted', 'returned']);
const KNOWN_SHARE_APP_IDS = new Set(['weibo', 'wechat', 'forum', 'facebook', 'x', 'live', 'imessage', 'contacts', 'ai']);
const DEFAULT_SHARE_APP_LABELS = {
  weibo: '微博',
  wechat: '朋友圈',
  forum: 'Reddit',
  facebook: 'Facebook',
  x: 'X',
  live: 'TikTok LIVE',
  ai: 'AI 助手',
};

function cleanShareSegment(value, maxLen = 140, { preserveNewlines = false } = {}) {
  const safe = String(value ?? '')
    .replace(/[|｜]/g, '·')
    .replace(/\[/g, '「')
    .replace(/\]/g, '」');
  if (preserveNewlines) {
    return safe
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, maxLen);
  }
  return safe
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function inferShareAppId(appLabel = '') {
  const lower = String(appLabel || '').trim().toLowerCase();
  if (!lower) return '';
  if (/chatgpt|gemini|ai\s*助手|\bai\b/.test(lower)) return 'ai';
  if (/微博|weibo/.test(lower)) return 'weibo';
  if (/朋友圈|微信|wechat|moments|pyq/.test(lower)) return 'wechat';
  if (/reddit|论坛|forum/.test(lower)) return 'forum';
  if (/facebook|\bfb\b/.test(lower)) return 'facebook';
  if (lower === 'x' || /\bx\b|twitter|推文/.test(lower)) return 'x';
  if (/tiktok|直播|live/.test(lower)) return 'live';
  return '';
}

function cleanMoneyAmountInput(amount) {
  let raw = String(amount ?? '').trim();
  if (!raw) return '';
  raw = raw.replace(/^[¥￥$€£\s]+/, '').replace(/[^\d.,]/g, '');
  if (!raw) return '';
  const dotIdx = raw.indexOf('.');
  let intPart = dotIdx >= 0 ? raw.slice(0, dotIdx) : raw;
  let decPart = dotIdx >= 0 ? raw.slice(dotIdx + 1).replace(/\D/g, '').slice(0, 2) : '';
  intPart = intPart.replace(/[^\d,]/g, '');
  if (!/\d/.test(intPart) && !decPart) return '';
  if (!/\d/.test(intPart) && decPart) intPart = '0';
  const combined = decPart ? `${intPart}.${decPart}` : intPart;
  return combined.slice(0, 16);
}

function formatDisplayMoneyAmount(currency, amountText) {
  const cleanAmt = String(amountText || '').trim();
  if (!cleanAmt) return `${currency}0`;
  if (cleanAmt.includes(',')) return `${currency}${cleanAmt}`;
  const [intPart, decPart] = cleanAmt.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${currency}${formattedInt}.${decPart}` : `${currency}${formattedInt}`;
}

function parseInlineMoneyStatus(segment) {
  const s = String(segment ?? '').trim().toLowerCase();
  if (!s) return '';
  if (/^(待收款|待领取|待拆开|pending)$/.test(s)) return 'pending';
  if (/^(已收款|已领取|已领红包|accepted)$/.test(s)) return 'accepted';
  if (/^(已退回|已退款|退回红包|已退回红包|returned)$/.test(s)) return 'returned';
  return '';
}

export function formatIMessageShareToken({
  appId = '',
  appLabel = '',
  author = '',
  snippet = '',
  itemId = '',
} = {}) {
  const cleanAppId = String(appId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const cleanItemId = cleanShareSegment(itemId, 80).replace(/\s+/g, '');
  const label = cleanShareSegment(appLabel, 32) || DEFAULT_SHARE_APP_LABELS[cleanAppId] || '动态';
  const cleanAuthor = cleanShareSegment(author, 48) || '匿名用户';
  const cleanSnippet = cleanShareSegment(
    snippet,
    20000,
    { preserveNewlines: true }
  ) || '分享了一条内容';

  if (cleanAppId && cleanItemId) {
    return `[分享｜${label}｜${cleanAuthor}｜${cleanSnippet}｜${cleanAppId}:${cleanItemId}]`;
  }
  return `[分享｜${label}｜${cleanAuthor}｜${cleanSnippet}]`;
}

export function parseIMessageShareContent(text) {
  const empty = { isShare: false, appId: '', appLabel: '', author: '', snippet: '', targetId: '' };
  const raw = String(text ?? '').trim();
  if (!raw) return empty;

  const match = raw.match(/^\[(?:分享|转发|Share)\s*[|｜]\s*([\s\S]+?)\]$/i);
  if (!match) return empty;

  const segments = match[1].split(/[|｜]/).map((s) => s.trim());
  if (segments.length < 3) return empty;

  const appLabel = segments[0] || '';
  const author = segments[1] || '';
  let appId = '';
  let targetId = '';
  let rest = segments.slice(2);

  if (rest.length >= 2) {
    const tail = rest[rest.length - 1];
    const anchorMatch = tail.match(/^([a-z0-9_-]+):([^\s|｜\]]+)$/i);
    if (anchorMatch && KNOWN_SHARE_APP_IDS.has(anchorMatch[1].toLowerCase())) {
      appId = anchorMatch[1].toLowerCase();
      targetId = anchorMatch[2].trim();
      rest = rest.slice(0, -1);
    }
  }

  if (!appId) {
    appId = inferShareAppId(appLabel);
  }

  const snippet = rest.filter(Boolean).join(' · ').trim();
  if (!appLabel && !author && !snippet) return empty;

  return {
    isShare: true,
    appId,
    appLabel,
    author,
    snippet,
    targetId,
  };
}

export function formatIMessageMoneyToken({
  kind = 'transfer',
  currency = '¥',
  amount = '',
  note = '',
} = {}) {
  const safeKind = kind === 'redpacket' ? 'redpacket' : 'transfer';
  const normCurr = currency === '￥' ? '¥' : String(currency || '¥').trim();
  const safeCurrency = VALID_IMESSAGE_CURRENCIES.includes(normCurr) ? normCurr : '¥';
  const cleanAmount = cleanMoneyAmountInput(amount) || '0';
  const cleanNote = String(note ?? '')
    .replace(/[|｜]/g, '·')
    .replace(/[\[\]]/g, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);

  const prefix = safeKind === 'redpacket' ? '红包' : '转账';
  return `[${prefix}｜${safeCurrency}${cleanAmount}｜${cleanNote}]`;
}

export function parseIMessageMoneyContent(text) {
  const empty = {
    isMoney: false,
    kind: '',
    currency: '',
    amountText: '',
    displayAmount: '',
    note: '',
    inlineStatus: '',
  };
  const raw = String(text ?? '').trim();
  if (!raw) return empty;

  const match = raw.match(/^\[(转账|Transfer|红包|Red\s*Packet|Red\s*Envelope)\s*[|｜]\s*([\s\S]+?)\]$/i);
  if (!match) return empty;

  const tag = match[1].trim();
  const kind = /^(?:红包|red\s*packet|red\s*envelope)$/i.test(tag) ? 'redpacket' : 'transfer';
  const segments = match[2].split(/[|｜]/).map((s) => s.trim());
  const rawAmountSeg = segments[0] || '';
  if (!rawAmountSeg) return empty;

  let currency = '¥';
  const currMatch = rawAmountSeg.match(/^([¥￥$€£])/);
  if (currMatch) {
    currency = currMatch[1] === '￥' ? '¥' : currMatch[1];
  }
  const amountText = cleanMoneyAmountInput(rawAmountSeg);
  if (!amountText) return empty;

  const displayAmount = formatDisplayMoneyAmount(currency, amountText);
  let inlineStatus = '';
  let noteParts = segments.slice(1);

  if (noteParts.length >= 1) {
    const tailStatus = parseInlineMoneyStatus(noteParts[noteParts.length - 1]);
    if (tailStatus) {
      inlineStatus = tailStatus;
      noteParts = noteParts.slice(0, -1);
    }
  }

  const note = noteParts.filter(Boolean).join(' · ').trim();
  return {
    isMoney: true,
    kind,
    currency,
    amountText,
    displayAmount,
    note,
    inlineStatus,
  };
}

export function parseIMessageMoneyReceipt(text) {
  const empty = { isReceipt: false, action: '', kind: '', amountText: '', rawText: '' };
  const raw = String(text ?? '').trim();
  if (!raw) return empty;

  const match = raw.match(
    /^\[(已收款|已领红包|已领取|已退回|退回红包|已退回红包|Accepted|Returned)(?:\s*[|｜]\s*([\s\S]*?))?\]$/i
  );
  if (!match) return empty;

  const tag = match[1].trim();
  const action = /退回|return/i.test(tag) ? 'returned' : 'accepted';
  const kind = /红包/i.test(tag) ? 'redpacket' : 'transfer';
  const amountText = String(match[2] ?? '').trim().slice(0, 32);

  return {
    isReceipt: true,
    action,
    kind,
    amountText,
    rawText: raw,
  };
}

/**
 * Strictly allow-lists safe iMessage photo URLs:
 * - http(s):// URLs (<= 2048 chars)
 * - base64 data:image/(jpeg|png|webp|gif) URLs (<= 8000000 chars)
 * Rejects svg, javascript:, html, or oversized payloads.
 */
export function sanitizeIMessageImageUrl(url) {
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
    return trimmed.length <= MAX_IMESSAGE_HTTP_URL_LEN ? trimmed : '';
  }

  const dataMatch = trimmed.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (dataMatch) {
    const cleanData = `data:image/${dataMatch[1].toLowerCase()};base64,${dataMatch[2].replace(/\s+/g, '')}`;
    return cleanData.length <= MAX_IMESSAGE_DATA_URL_LEN ? cleanData : '';
  }

  return '';
}

/**
 * Recognizes photo-frame text syntax in iMessage bubbles:
 * `[图片：...]`, `[图片: ...]`, `[图片|...]`, `图片：...`, `图片: ...`, `[Photo: ...]`, `[Image: ...]`.
 */
export function parseIMessageImageContent(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return { isImage: false, caption: '' };

  const bracketed = raw.match(/^\[(?:图片|照片|Photo|Image)\s*[：:|｜]\s*([\s\S]*?)\]$/i);
  if (bracketed) {
    return { isImage: true, caption: bracketed[1].trim() || '照片' };
  }

  const bareBracket = raw.match(/^\[(?:图片|照片|Photo|Image)\]$/i);
  if (bareBracket) {
    return { isImage: true, caption: '照片' };
  }

  const prefixed = raw.match(/^(?:图片|照片)\s*[：:]\s*([\s\S]+)$/);
  if (prefixed) {
    return { isImage: true, caption: prefixed[1].trim() || '照片' };
  }

  return { isImage: false, caption: '' };
}

export function summarizeIMessageTextForQuote(rawText, { hasImageUrl = false } = {}) {
  let raw = String(rawText ?? '').trim();
  if (!raw) return hasImageUrl ? '[图片] 照片' : '';
  const nested = parseIMessageQuotePrefix(raw);
  if (nested.hasQuote && nested.body) {
    raw = nested.body;
  }
  const share = parseIMessageShareContent(raw);
  if (share.isShare) {
    const label = share.appLabel || '动态';
    const oneLine = share.snippet.replace(/\s+/g, ' ').trim().slice(0, 72);
    return `[分享·${label}] ${share.author ? `@${share.author}：` : ''}${oneLine}`.trim().slice(0, 120);
  }
  const money = parseIMessageMoneyContent(raw);
  if (money.isMoney) {
    const kindLbl = money.kind === 'redpacket' ? '红包' : '转账';
    return `[${kindLbl}] ${money.displayAmount}${money.note ? ` · ${money.note}` : ''}`.trim().slice(0, 120);
  }
  const receipt = parseIMessageMoneyReceipt(raw);
  if (receipt.isReceipt) {
    return raw.slice(0, 80);
  }
  const img = parseIMessageImageContent(raw);
  if (img.isImage) {
    return `[图片] ${img.caption}`.slice(0, 120);
  }
  if (hasImageUrl) {
    return `[图片] ${raw.replace(/\s+/g, ' ').slice(0, 96)}`;
  }
  return raw.replace(/\s+/g, ' ').trim().slice(0, 140);
}

export function normalizeIMessageQuote(rawQuote) {
  if (!isPlainObject(rawQuote)) return null;
  const sender = clampString(rawQuote.sender ?? rawQuote.author ?? '', 48, '');
  const rawText = clampString(rawQuote.text ?? rawQuote.snippet ?? rawQuote.original ?? '', 300, '');
  const text = summarizeIMessageTextForQuote(rawText);
  if (!sender && !text) return null;
  const messageId = clampString(rawQuote.messageId ?? rawQuote.id ?? '', 80, '');
  return {
    messageId,
    sender: sender || '消息',
    text: text || '原消息',
  };
}

export function formatIMessageQuoteToken({ sender = '', text = '' } = {}) {
  const cleanSender = String(sender ?? '')
    .replace(/[|｜\[\]\r\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 36) || '消息';
  const cleanText = summarizeIMessageTextForQuote(text)
    .replace(/[|｜]/g, '·')
    .replace(/\[/g, '「')
    .replace(/\]/g, '」')
    .slice(0, 120) || '原消息';
  return `[引用｜${cleanSender}｜${cleanText}]`;
}

export function parseIMessageQuotePrefix(rawText) {
  const raw = String(rawText ?? '').trim();
  if (!raw.startsWith('[')) {
    return { hasQuote: false, quote: null, body: raw };
  }
  const match = raw.match(/^\[(?:引用|回复|Quote|Reply)\s*[|｜]\s*([^|｜\]\r\n]{1,48})\s*[|｜]\s*([^\]]{1,260})\]\s*([\s\S]*)$/i);
  if (!match) {
    return { hasQuote: false, quote: null, body: raw };
  }
  const sender = clampString(match[1], 48, '') || '消息';
  const text = clampString(match[2].replace(/\s+/g, ' '), 160, '') || '原消息';
  const body = String(match[3] || '').trim();
  if (!body) {
    return { hasQuote: false, quote: null, body: raw };
  }
  return {
    hasQuote: true,
    quote: { messageId: '', sender, text },
    body,
  };
}

function stripShareAnchorForPrompt(text) {
  const parsed = parseIMessageShareContent(text);
  if (parsed.isShare) {
    return `[分享｜${parsed.appLabel}｜${parsed.author}｜${parsed.snippet}]`;
  }
  return text;
}

function extractIMessagePartText(part) {
  if (typeof part === 'string') return stripShareAnchorForPrompt(part.trim());
  if (isPlainObject(part)) {
    const quote = normalizeIMessageQuote(part.quote);
    const quotePrefix = quote ? `${formatIMessageQuoteToken(quote)} ` : '';
    const text = clampString(part.text ?? part.original ?? '', 24000, '');
    if (text) return `${quotePrefix}${stripShareAnchorForPrompt(text)}`.trim();
    if (sanitizeIMessageImageUrl(part.imageUrl)) return `${quotePrefix}[图片：分享了一张照片]`.trim();
  }
  return '';
}



export function parseIMessageTranslation(text) {
  const res = splitMultiPairBilingualText(text);
  return {
    original: res.original.trim(),
    translation: res.hasTranslation ? res.translation.trim() : '',
  };
}

export function isIMessageMeName(name, activeUserName = '') {
  const trimmed = String(name || '').trim();
  if (!trimmed) return false;
  if (/^(我|me|Me|ME|自己|self|Self|user|User|\{\{user\}\})$/i.test(trimmed)) {
    return true;
  }
  const cleanUser = String(activeUserName || '').trim();
  if (cleanUser && trimmed.toLowerCase() === cleanUser.toLowerCase()) {
    return true;
  }
  return false;
}

export function normalizeIMessageTime(time) {
  const value = String(time || '').trim();
  if (!value) return 'Today';
  if (/^\d{1,2}:\d{2}$/.test(value)) return `Today ${value}`;
  return value.slice(0, 48);
}

function messageBase(message) {
  const qSig = message.quote ? `${message.quote.sender}:${message.quote.text}` : '';
  return [
    message.sender,
    message.side,
    message.time,
    message.original,
    message.translation,
    qSig,
  ].join('\u001f');
}

export function dedupeIMessageList(messages, contactName) {
  const occurrences = Object.create(null);
  const seenIds = Object.create(null);
  const result = [];
  const list = Array.isArray(messages) ? messages : [];
  for (let i = 0; i < list.length; i += 1) {
    const src = isPlainObject(list[i]) ? list[i] : {};
    const rawOrig = clampString(src.original, 24000, '');
    if (!rawOrig) continue;
    const prefixQuote = parseIMessageQuotePrefix(rawOrig);
    const original = prefixQuote.hasQuote ? prefixQuote.body : rawOrig;
    const quote = normalizeIMessageQuote(src.quote) || (prefixQuote.hasQuote ? prefixQuote.quote : null);
    const rawMoneyStatus = typeof src.moneyStatus === 'string' ? src.moneyStatus.trim() : '';
    const parsedMoney = parseIMessageMoneyContent(original);
    const moneyStatus = VALID_IMESSAGE_MONEY_STATUSES.has(rawMoneyStatus)
      ? rawMoneyStatus
      : (parsedMoney.isMoney ? (parsedMoney.inlineStatus || 'pending') : '');
    const msg = {
      id: clampString(src.id, 80, ''),
      sender: clampString(src.sender, 48, contactName || ''),
      side: src.side === 'me' ? 'me' : 'other',
      time: normalizeIMessageTime(src.time),
      original,
      translation: clampString(src.translation, 24000, ''),
      imageUrl: sanitizeIMessageImageUrl(src.imageUrl),
      moneyStatus,
      ...(quote ? { quote } : {}),
      pending: src.pending === true,
    };
    const base = messageBase(msg);
    occurrences[base] = (occurrences[base] || 0) + 1;
    if (!msg.id) {
      msg.id = `m${hashString(`${contactName}\u001e${base}`)}-${occurrences[base]}`;
    }
    if (seenIds[msg.id]) continue;
    seenIds[msg.id] = true;
    result.push(msg);
  }
  return result;
}

function splitConversationFields(inner) {
  // Support both ASCII | and full-width ｜ while preserving separators inside preview text.
  const parts = String(inner || '').split(/[|｜]/);
  if (parts.length < 4) return null;
  const name = parts.shift().trim();
  const time = parts.shift().trim();
  const status = parts.pop().trim();
  const previewRaw = parts.join('|');
  const preview = parseIMessageTranslation(previewRaw);
  if (!name || !time) return null;
  return {
    name: name.slice(0, 48),
    time: normalizeIMessageTime(time),
    original: preview.original.slice(0, 600),
    translation: preview.translation.slice(0, 600),
    unread: /^(未读|unread|true|1)$/i.test(status),
  };
}

/**
 * Port of iMessage-夜间版.json v3 `parseApp` with full-width `｜`/`：` and active userName support.
 */
export function parseIMessageBlock(rawBlock, { userName = '' } = {}) {
  let content = String(rawBlock || '');
  const boundary = content.match(/^\s*<imessage-app>([\s\S]*?)<\/imessage-app>\s*$/i);
  if (boundary) content = boundary[1];

  // If the block inside comment markers is JSON, parse it cleanly too.
  const trimmed = content.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const jsonObj = JSON.parse(trimmed);
      if (isPlainObject(jsonObj)) {
        if (jsonObj.page === 'home' || Array.isArray(jsonObj.items)) {
          const items = (Array.isArray(jsonObj.items) ? jsonObj.items : [])
            .filter(isPlainObject)
            .map((item) => {
              const parsed = item.translation !== undefined
                ? { original: clampString(item.original, 600, ''), translation: clampString(item.translation, 600, '') }
                : parseIMessageTranslation(item.original ?? item.preview ?? '');
              return {
                name: clampString(item.name, 48, ''),
                time: normalizeIMessageTime(item.time),
                original: parsed.original,
                translation: parsed.translation,
                unread: item.unread === true || /^(未读|unread|true|1)$/i.test(String(item.status || '')),
              };
            })
            .filter((item) => item.name);
          if (items.length > 0) {
            return { ok: true, data: { page: 'home', items }, error: null };
          }
        }
        if (Array.isArray(jsonObj.messages)) {
          const contact = clampString(jsonObj.contact, 48, '') || 'iMessage';
          const normalizedMsgs = jsonObj.messages
            .filter(isPlainObject)
            .map((m) => {
              const sender = clampString(m.sender, 48, contact);
              const side = m.side === 'me' || isIMessageMeName(sender, userName) ? 'me' : 'other';
              const parsed = m.translation !== undefined
                ? { original: clampString(m.original, 24000, ''), translation: clampString(m.translation, 24000, '') }
                : parseIMessageTranslation(m.original ?? m.text ?? '');
              const qPre = parseIMessageQuotePrefix(parsed.original);
              const quote = normalizeIMessageQuote(m.quote) || (qPre.hasQuote ? qPre.quote : null);
              return {
                id: clampString(m.id, 80, ''),
                sender,
                side,
                time: normalizeIMessageTime(m.time),
                original: qPre.hasQuote ? qPre.body : parsed.original,
                translation: parsed.translation,
                ...(quote ? { quote } : {}),
                pending: false,
              };
            })
            .filter((m) => m.original);
          if (normalizedMsgs.length > 0) {
            return {
              ok: true,
              data: {
                page: 'chat',
                contact,
                messages: dedupeIMessageList(normalizedMsgs, contact),
              },
              error: null,
            };
          }
        }
      }
    } catch {
      // Fall through to standard <imessage-app> bracket syntax parser.
    }
  }

  let page = '';
  let contact = '';
  const items = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const pageMatch = line.match(/^\[页面[|｜]([^|｜\]]+)(?:[|｜]([^\]]*))?\]$/);
    if (pageMatch) {
      page = pageMatch[1].trim();
      contact = String(pageMatch[2] || '').trim();
      continue;
    }
    if (/^\[会话[|｜]/.test(line) && line.endsWith(']')) {
      const conv = splitConversationFields(line.slice(4, -1));
      if (conv) items.push(conv);
    }
  }

  if (page === '首页' || page.toLowerCase() === 'home') {
    if (items.length === 0) {
      return { ok: false, data: null, error: 'iMessage 首页块中未找到有效的 [会话|...] 条目' };
    }
    return { ok: true, data: { page: 'home', items }, error: null };
  }

  const messages = [];
  let activeTime = 'Today';
  const tokenStartRegex = /\[(时间|time|iMessage)[|｜]/gi;
  let match;

  while ((match = tokenStartRegex.exec(content)) !== null) {
    const kind = match[1].toLowerCase();
    const bodyStart = match.index + match[0].length;
    let depth = 1;
    let pos = bodyStart;
    while (pos < content.length && depth > 0) {
      const ch = content[pos];
      if (ch === '[') depth += 1;
      else if (ch === ']') depth -= 1;
      if (depth > 0) pos += 1;
    }
    if (depth !== 0) break;
    const payload = content.slice(bodyStart, pos).trim();
    tokenStartRegex.lastIndex = pos + 1;

    if (kind === '时间' || kind === 'time') {
      activeTime = normalizeIMessageTime(payload);
      continue;
    }
    let sender = '';
    let inlineTime = '';
    let text = payload;
    const messageMatch = payload.match(/^([^|｜：:]+)(?:[|｜]([^：:]*?(?:\d{1,2}:\d{2}[^：:]*)?))?[：:]([\s\S]*)$/);
    if (messageMatch) {
      sender = (messageMatch[1] || '').trim();
      inlineTime = (messageMatch[2] || '').trim();
      text = (messageMatch[3] || '').trim();
    }
    if (!contact && sender && !isIMessageMeName(sender, userName)) {
      contact = sender;
    }
    const translated = parseIMessageTranslation(text);
    const quoteParsed = parseIMessageQuotePrefix(translated.original);
    const cleanBody = quoteParsed.hasQuote ? quoteParsed.body : translated.original;
    const trQuoteParsed = translated.translation ? parseIMessageQuotePrefix(translated.translation) : null;
    const cleanTr = trQuoteParsed && trQuoteParsed.hasQuote ? trQuoteParsed.body : translated.translation;
    const msg = {
      id: '',
      sender: sender || contact || 'iMessage',
      side: isIMessageMeName(sender, userName) ? 'me' : 'other',
      time: normalizeIMessageTime(inlineTime || activeTime),
      original: cleanBody,
      translation: cleanTr,
      ...(quoteParsed.hasQuote && quoteParsed.quote ? { quote: quoteParsed.quote } : {}),
      pending: false,
    };
    if (msg.original) messages.push(msg);
  }

  if (messages.length === 0 && items.length > 0) {
    return { ok: true, data: { page: 'home', items }, error: null };
  }

  if (messages.length === 0) {
    return { ok: false, data: null, error: 'iMessage 数据块缺少可识别的会话或消息条目' };
  }

  const finalContact = contact || 'iMessage';
  return {
    ok: true,
    data: {
      page: 'chat',
      contact: finalContact,
      messages: dedupeIMessageList(messages, finalContact),
    },
    error: null,
  };
}

/**
 * Extract all `<imessage-app>` or `<!--CYBER_PHONE_IMESSAGE_START ...-->` blocks.
 * Never throws uncaught on malformed or non-string input.
 */
export function extractIMessagePayload(rawText, { userName = '' } = {}) {
  if (typeof rawText !== 'string' || rawText.trim() === '') {
    return { found: false, ok: false, data: null, blocks: [], error: null };
  }

  THINK_BLOCK_REGEX.lastIndex = 0;
  const cleanedText = rawText.replace(THINK_BLOCK_REGEX, '');
  if (!cleanedText.trim()) {
    return { found: false, ok: false, data: null, blocks: [], error: null };
  }

  const rawBlocks = [];
  for (const pattern of [IMESSAGE_TAG_REGEX, IMESSAGE_COMMENT_REGEX]) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(cleanedText)) !== null) {
      rawBlocks.push(match[1]);
    }
  }

  if (rawBlocks.length === 0) {
    return { found: false, ok: false, data: null, blocks: [], error: null };
  }

  const validBlocks = [];
  let lastError = null;
  for (const block of rawBlocks) {
    const parsed = parseIMessageBlock(block, { userName });
    if (parsed.ok && parsed.data) {
      validBlocks.push(parsed.data);
    } else {
      lastError = parsed.error;
    }
  }

  if (validBlocks.length === 0) {
    return {
      found: true,
      ok: false,
      data: null,
      blocks: [],
      error: lastError || 'iMessage 协议块解析失败',
    };
  }

  return {
    found: true,
    ok: true,
    data: validBlocks[validBlocks.length - 1],
    blocks: validBlocks,
    error: null,
  };
}

export function hasIMessageBlockMarkup(text) {
  if (typeof text !== 'string' || !text) return false;
  THINK_BLOCK_REGEX.lastIndex = 0;
  const cleaned = text.replace(THINK_BLOCK_REGEX, '');
  return /<imessage-app>/i.test(cleaned) || /<!--\s*CYBER_PHONE_IMESSAGE_START\b/i.test(cleaned);
}

/**
 * Pure string helper for visual DOM cleanup ONLY.
 * NEVER use this to mutate SillyTavern's `chat[id].mes` or `is_hidden`.
 */
export function stripIMessageBlockForDisplay(text) {
  if (typeof text !== 'string') return '';
  let result = text;
  for (const pattern of DISPLAY_STRIP_PATTERNS) {
    result = result.replace(pattern, '');
  }
  return result.replace(/\n{3,}$/g, '\n\n').trimEnd();
}

export function buildIMessageReplyText(contactName, parts, { isGroup = false, members = [] } = {}) {
  const cleanContact = clampString(contactName, 48, '对方') || '对方';
  const cleanParts = (Array.isArray(parts) ? parts : [])
    .map(extractIMessagePartText)
    .filter(Boolean);
  const body = cleanParts.map((part, idx) => `消息${idx + 1}「${part}」`).join('');
  if (isGroup) {
    const memberHint = Array.isArray(members) && members.length > 0
      ? `（群成员：${members.join('、')}）`
      : '';
    return `在iMessage 群聊「${cleanContact}」${memberHint}发送了：${body}`;
  }
  return `回复了${cleanContact}的iMessage：${body}`;
}

export function buildIMessageFaceTimeText(contactName, parts = [], { isGroup = false, members = [] } = {}) {
  const cleanContact = clampString(contactName, 48, '对方') || '对方';
  const cleanParts = (Array.isArray(parts) ? parts : [])
    .map(extractIMessagePartText)
    .filter(Boolean);
  const prefix = cleanParts.length > 0
    ? `${buildIMessageReplyText(cleanContact, cleanParts, { isGroup, members })}\n`
    : '';
  if (isGroup) {
    const memberHint = Array.isArray(members) && members.length > 0 ? `（群成员：${members.join('、')}）` : '';
    return `${prefix}在 iMessage 群聊「${cleanContact}」${memberHint}发起了多人 FaceTime\n请继续使用<imessage-app>以 [页面|聊天|${cleanContact}] 输出群内各成员的自然气泡互动。`;
  }
  return `${prefix}发起了对${cleanContact}的FaceTime\n请继续使用<imessage-app>输出该联系人的完整聊天记录。`;
}

export function buildIMessageMemorySummary(imessageState, { onlyContactName = '' } = {}) {
  const im = isPlainObject(imessageState) ? imessageState : {};
  const allContacts = Array.isArray(im.contacts) ? im.contacts : [];
  const filterKey = clampString(onlyContactName, 48, '').toLowerCase();
  const contacts = filterKey
    ? allContacts.filter((c) => {
        if (!c) return false;
        if (String(c.name || '').trim().toLowerCase() === filterKey) return true;
        if (c.isGroup && Array.isArray(c.members) && c.members.some((m) => String(m || '').trim().toLowerCase() === filterKey)) return true;
        return Array.isArray(c.aliases) && c.aliases.some((a) => String(a || '').trim().toLowerCase() === filterKey);
      })
    : allContacts;
  if (contacts.length === 0) {
    return '- iMessage 暂无已记录会话。';
  }

  const lines = [];
  if (!filterKey) {
    const unreadNames = contacts.filter((c) => c.unread).map((c) => (c.isGroup ? `[群]${c.name}` : c.name));
    lines.push(
      `- iMessage 最近会话：${contacts.slice(0, 5).map((c) => (c.isGroup ? `[群]${c.name}` : c.name)).join('、')}${unreadNames.length > 0 ? `（未读：${unreadNames.join('、')}）` : ''}`
    );
  }

  for (const contact of contacts.slice(0, filterKey ? 1 : 3)) {
    const msgs = Array.isArray(contact.messages) ? contact.messages : [];
    const last = msgs.length > 0 ? msgs[msgs.length - 1] : null;
    const label = contact.isGroup ? `群聊「${contact.name}」` : contact.name;
    if (last) {
      const who = last.side === 'me' ? '玩家' : (last.sender || contact.name);
      lines.push(`- ${contact.isGroup ? '' : '与 '}${label} 最新消息（${last.time}）：${who}「${clampString(last.original, 60)}」`);
    } else if (contact.original) {
      lines.push(`- ${contact.isGroup ? '' : '与 '}${label} 最新预览（${contact.time}）：「${clampString(contact.original, 60)}」`);
    }
  }

  return lines.slice(0, 4).join('\n');
}

export const IMESSAGE_PROFILE_TAG_OPEN = '<imessage_contact_profile>';
export const IMESSAGE_PROFILE_TAG_CLOSE = '</imessage_contact_profile>';
export const IMESSAGE_MEMORY_TAG_OPEN = '<imessage_memory_update>';
export const IMESSAGE_MEMORY_TAG_CLOSE = '</imessage_memory_update>';

const IMESSAGE_PROFILE_BLOCK_RE =
  /<imessage[-_]?contact[-_]?profile\b[^>]*>([\s\S]*?)<\/imessage[-_]?contact[-_]?profile\s*>/i;
const IMESSAGE_MEMORY_BLOCK_RE =
  /<imessage[-_]?memory[-_]?update\b[^>]*>([\s\S]*?)<\/imessage[-_]?memory[-_]?update\s*>/i;

/**
 * Extracts `<imessage_contact_profile>...</imessage_contact_profile>` from model output.
 * Strips `<analysis>/<think>` blocks first; falls back to clean Markdown body if custom preset omits XML tags.
 */
export function extractIMessageContactProfilePayload(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { found: false, ok: false, content: '', error: '模型返回了空内容，未生成线上人物档案。' };
  }
  THINK_BLOCK_REGEX.lastIndex = 0;
  let cleaned = rawText.replace(THINK_BLOCK_REGEX, '').trim();
  const match = IMESSAGE_PROFILE_BLOCK_RE.exec(cleaned);
  let body = match ? match[1] : cleaned;
  body = body
    .replace(/^```(?:markdown|md|xml|text)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!body) {
    return {
      found: Boolean(match),
      ok: false,
      content: '',
      error: '未解析到有效的 <imessage_contact_profile> 人物档案内容。',
    };
  }
  return {
    found: true,
    ok: true,
    content: body.slice(0, 8000),
    error: null,
  };
}

function stripMemoryBulletPrefix(line) {
  let s = String(line || '').trim();
  const bulletMatch = /^(?:[-*•●▪▸]+|\d{1,2}[.)、])\s*(.*)$/.exec(s);
  if (bulletMatch && /^\[/.test(bulletMatch[1].trim())) {
    s = bulletMatch[1].trim();
  }
  return s;
}

/**
 * Extracts `<imessage_memory_update>...</imessage_memory_update>` incremental memory directives.
 * Supported row directives (half-width `|` or full-width `｜`):
 *   [关系状态|最新的双方线上线下关系状态]
 *   [新增记忆|阶段或分类标签|具体长期记忆事实]  (or [新增记忆|具体长期记忆事实])
 *   [更新记忆|旧条目ID或序号(如 M1)|修正后的记忆事实]
 *   [删除记忆|旧条目ID或序号]
 *   [未完事项|待兑现的约定/待办/悬念]
 *   [已完事项|已兑现或作废的旧事项ID(如 O1)或关键词]
 */
export function extractIMessageMemoryUpdatePayload(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { found: false, ok: false, data: null, error: '模型返回了空内容，未能提取记忆总结。' };
  }
  THINK_BLOCK_REGEX.lastIndex = 0;
  const cleaned = rawText.replace(THINK_BLOCK_REGEX, '').trim();
  const match = IMESSAGE_MEMORY_BLOCK_RE.exec(cleaned);
  if (!match && !/\[(?:关系状态|关系|relationship|新增记忆|记忆|add_memory|更新记忆|修改记忆|update_memory|删除记忆|delete_memory|未完事项|待办|open_matter|已完事项|完成事项|已完成|resolve_matter)\s*[|｜\]]/i.test(cleaned)) {
    return {
      found: false,
      ok: false,
      data: null,
      error: '模型未输出 <imessage_memory_update> 数据块。',
    };
  }

  const body = (match ? match[1] : cleaned)
    .replace(/^```(?:markdown|md|xml|text)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/\r\n?/g, '\n')
    .trim();

  const data = {
    relationshipStatus: '',
    addedMemories: [],
    updatedMemories: [],
    deletedMemories: [],
    addedMatters: [],
    resolvedMatters: [],
  };

  const rawLines = body.split('\n');
  let activeSection = '';
  for (let i = 0; i < rawLines.length; i += 1) {
    const line = stripMemoryBulletPrefix(rawLines[i]);
    if (!line) continue;

    // Pure section header like `[关系状态]`
    const secMatch = /^\[\s*([^\][|｜]+?)\s*\]$/.exec(line);
    if (secMatch) {
      activeSection = secMatch[1].trim().toLowerCase();
      continue;
    }

    if (line.startsWith('[')) {
      activeSection = '';
      let inner = line.slice(1).trim();
      if (inner.endsWith(']')) inner = inner.slice(0, -1).trim();
      const parts = inner.split(/[|｜]/).map((p) => p.trim());
      const head = (parts[0] || '').toLowerCase();
      const rest = parts.slice(1).filter((p) => p !== '');
      if (rest.length === 0) continue;

      const isPlaceholder = (v) => /^(?:-|none|null|无|暂无|空)$/i.test(String(v || '').trim());

      if (head === '关系状态' || head === '关系' || head === 'relationship' || head === 'status') {
        const val = rest.join(' ｜ ').trim();
        if (val && !isPlaceholder(val)) data.relationshipStatus = clampString(val, 500, '');
      } else if (head === '新增记忆' || head === '记忆' || head === 'add_memory' || head === 'memory') {
        if (rest.length >= 2) {
          const tag = isPlaceholder(rest[0]) ? '' : clampString(rest[0], 40, '');
          const content = clampString(rest.slice(1).join(' ｜ '), 800, '');
          if (content && !isPlaceholder(content)) data.addedMemories.push({ tag, content });
        } else {
          const content = clampString(rest[0], 800, '');
          if (content && !isPlaceholder(content)) data.addedMemories.push({ tag: '', content });
        }
      } else if (head === '更新记忆' || head === '修改记忆' || head === 'update_memory') {
        if (rest.length >= 2) {
          const target = clampString(rest[0], 64, '');
          const content = clampString(rest.slice(1).join(' ｜ '), 800, '');
          if (target && content && !isPlaceholder(content)) {
            data.updatedMemories.push({ target, content });
          }
        }
      } else if (head === '删除记忆' || head === 'delete_memory') {
        const target = clampString(rest[0], 64, '');
        if (target && !isPlaceholder(target)) data.deletedMemories.push(target);
      } else if (head === '未完事项' || head === '未完成事项' || head === '待办' || head === '约定' || head === 'open_matter' || head === 'todo') {
        const text = clampString(rest.join(' ｜ '), 400, '');
        if (text && !isPlaceholder(text)) data.addedMatters.push(text);
      } else if (head === '已完事项' || head === '已完成事项' || head === '完成事项' || head === '已完成' || head === '核销事项' || head === 'resolve_matter' || head === 'done') {
        for (const item of rest) {
          const target = clampString(item, 200, '');
          if (target && !isPlaceholder(target)) data.resolvedMatters.push(target);
        }
      }
      continue;
    }

    // Multi-line fallback under `[关系状态]` / `[新增记忆]` / `[未完事项]`
    const cleanText = line.replace(/^[-*•]+\s*/, '').trim();
    if (!cleanText || /^(?:-|none|无|暂无)$/i.test(cleanText)) continue;
    if (activeSection === '关系状态' || activeSection === '关系' || activeSection === 'relationship') {
      data.relationshipStatus = clampString(
        data.relationshipStatus ? `${data.relationshipStatus} ${cleanText}` : cleanText,
        500,
        ''
      );
    } else if (activeSection === '新增记忆' || activeSection === '长期记忆' || activeSection === '记忆' || activeSection === 'memory') {
      data.addedMemories.push({ tag: '', content: clampString(cleanText, 800, '') });
    } else if (activeSection === '未完事项' || activeSection === '未完成事项' || activeSection === '待办') {
      data.addedMatters.push(clampString(cleanText, 400, ''));
    }
  }

  const hasAny = Boolean(
    data.relationshipStatus
    || data.addedMemories.length > 0
    || data.updatedMemories.length > 0
    || data.deletedMemories.length > 0
    || data.addedMatters.length > 0
    || data.resolvedMatters.length > 0
  );

  if (!hasAny && !match) {
    return {
      found: false,
      ok: false,
      data: null,
      error: '未解析到有效的 <imessage_memory_update> 记忆更新指令。',
    };
  }
  return {
    found: true,
    ok: true,
    data,
    error: null,
  };
}

export function formatIMessageDirectoryCard(directoryContact) {
  if (!isPlainObject(directoryContact) || !directoryContact.name) return '';
  const lines = [`姓名：${directoryContact.name}`];
  if (directoryContact.relation) lines.push(`与玩家关系：${directoryContact.relation}`);
  if (directoryContact.company) lines.push(`所属机构/单位：${directoryContact.company}`);
  if (directoryContact.phone) lines.push(`号码：${directoryContact.phone}`);
  if (directoryContact.handle) lines.push(`社交账号：${directoryContact.handle}`);
  if (directoryContact.note) lines.push(`玩家私密备注：${directoryContact.note}`);
  return lines.join('\n');
}

export function formatIMessageContactProfileForPrompt(profile, contactName = '') {
  const content = isPlainObject(profile)
    ? String(profile.content || '').trim()
    : (typeof profile === 'string' ? profile.trim() : '');
  if (!content) return '';
  const title = contactName ? `【${contactName} · iMessage 线上人物档案】` : '【当前联系人 · iMessage 线上人物档案】';
  return `${title}\n${content}`;
}

export function formatIMessageRelationshipForPrompt(memory) {
  const rel = isPlainObject(memory) ? String(memory.relationshipStatus || '').trim() : '';
  return rel || '';
}

export function formatIMessageOpenMattersForPrompt(memory, { includeDone = false } = {}) {
  const list = Array.isArray(memory?.openMatters) ? memory.openMatters : [];
  const active = includeDone ? list : list.filter((item) => item && !item.done && String(item.text || '').trim());
  if (active.length === 0) return '';
  return active
    .map((item, idx) => `- [O${idx + 1}${item.id ? `|id=${item.id}` : ''}] ${String(item.text || '').trim()}${item.done ? '（已完成）' : ''}`)
    .join('\n');
}

export function formatIMessageLongTermMemoryForPrompt(memory) {
  const entries = Array.isArray(memory?.longTermEntries) ? memory.longTermEntries : [];
  const valid = entries.filter((e) => e && String(e.content || '').trim());
  if (valid.length === 0) return '';
  return valid
    .map((e, idx) => {
      const tagPart = e.tag ? `〔${e.tag}〕` : '';
      return `- [M${idx + 1}${e.id ? `|id=${e.id}` : ''}] ${tagPart}${String(e.content || '').trim()}`;
    })
    .join('\n');
}

export function formatIMessageContactMemoryForPrompt(memory, contactName = '') {
  if (!isPlainObject(memory)) return '';
  const rel = formatIMessageRelationshipForPrompt(memory);
  const matters = formatIMessageOpenMattersForPrompt(memory);
  const ltm = formatIMessageLongTermMemoryForPrompt(memory);
  if (!rel && !matters && !ltm) return '';

  const label = contactName ? `与「${contactName}」` : '与当前联系人';
  const sections = [];
  if (rel) sections.push(`【${label}的当前关系状态】\n${rel}`);
  if (matters) sections.push(`【${label}的未完成事项 / 约定】\n${matters}`);
  if (ltm) sections.push(`【${label}的长期私聊记忆】\n${ltm}`);
  return sections.join('\n\n');
}

function buildIMessageVisionMsgKey(msg) {
  if (!isPlainObject(msg)) return '';
  const cleanUrl = sanitizeIMessageImageUrl(msg.imageUrl);
  if (!cleanUrl) return '';
  return `${String(msg.id || '').trim()}|${String(msg.time || '').trim()}|${cleanUrl}`;
}

/**
 * Computes deterministic multimodal `visionImages` (#1..#4) and per-message annotations
 * shared across both `{{cp_im_recent_messages}}` preset slots and `buildStandaloneIMessagePrompt`.
 */
export function planIMessageVisionAttachments({
  contactRecord = null,
  playerParts = [],
} = {}) {
  const visionImages = [];
  const msgObjAnnotations = new WeakMap();
  const msgKeyAnnotations = new Map();
  const historyIndices = [];
  const pendingRetryIndices = [];

  const registerImage = (rawImgUrl) => {
    const safeImg = sanitizeIMessageImageUrl(rawImgUrl);
    if (!safeImg) return 0;
    const existingIdx = visionImages.indexOf(safeImg);
    if (existingIdx >= 0) return existingIdx + 1;
    if (visionImages.length >= 4) return 0;
    visionImages.push(safeImg);
    return visionImages.length;
  };

  const annotateMessage = (msg, entry) => {
    if (!isPlainObject(msg) || !entry) return;
    msgObjAnnotations.set(msg, entry);
    const key = buildIMessageVisionMsgKey(msg);
    if (key) msgKeyAnnotations.set(key, entry);
  };

  const rawParts = Array.isArray(playerParts) ? playerParts : [];
  const hasExplicitParts = rawParts.some((p) => Boolean(extractIMessagePartText(p)));
  const partImageIndices = rawParts.map((part) => (
    isPlainObject(part) ? registerImage(part.imageUrl) : 0
  ));

  const allMsgs = Array.isArray(contactRecord?.messages) ? contactRecord.messages.filter(Boolean) : [];
  if (!hasExplicitParts) {
    // Refresh / retry flow: prioritize un-replied pending player photo messages first!
    const pendingMsgs = allMsgs.filter((m) => m && m.pending);
    for (const pm of pendingMsgs) {
      const idx = registerImage(pm.imageUrl);
      if (idx > 0) {
        if (!pendingRetryIndices.includes(idx)) pendingRetryIndices.push(idx);
        annotateMessage(pm, { index: idx, kind: 'pending_retry' });
      }
    }
  }

  // Carry up to 2 recent committed photos from the last 3 non-pending messages for follow-up visual continuity
  const nonPendingMsgs = allMsgs.filter((m) => m && !m.pending);
  if (visionImages.length < 4 && nonPendingMsgs.length > 0) {
    const recentTail = nonPendingMsgs.slice(-3);
    let carriedRecentCount = 0;
    for (let i = recentTail.length - 1; i >= 0 && carriedRecentCount < 2 && visionImages.length < 4; i -= 1) {
      const msg = recentTail[i];
      const safeHistUrl = sanitizeIMessageImageUrl(msg?.imageUrl);
      if (!safeHistUrl) continue;
      const wasAlreadyIn = visionImages.includes(safeHistUrl);
      const idx = registerImage(safeHistUrl);
      if (idx > 0 && !wasAlreadyIn) {
        carriedRecentCount += 1;
        if (!historyIndices.includes(idx)) historyIndices.push(idx);
        annotateMessage(msg, { index: idx, kind: 'history' });
      } else if (idx > 0 && historyIndices.includes(idx)) {
        annotateMessage(msg, { index: idx, kind: 'history' });
      }
    }
  }

  historyIndices.sort((a, b) => a - b);
  pendingRetryIndices.sort((a, b) => a - b);

  return {
    visionImages,
    partImageIndices,
    hasExplicitParts,
    historyIndices,
    pendingRetryIndices,
    getAnnotation(msg) {
      if (!isPlainObject(msg)) return null;
      const direct = msgObjAnnotations.get(msg);
      if (direct) return direct;
      const key = buildIMessageVisionMsgKey(msg);
      return key ? (msgKeyAnnotations.get(key) || null) : null;
    },
  };
}

export function formatIMessageMessagesSlice(
  messages,
  {
    userName = '玩家',
    contactName = '对方',
    limit = 20,
    excludePending = false,
    isGroup = false,
    visionPlan = null,
  } = {}
) {
  if (!Array.isArray(messages) || messages.length === 0) return '';
  const filtered = excludePending ? messages.filter((m) => m && !m.pending) : messages.filter(Boolean);
  const safeLimit = Number.isFinite(Number(limit)) && Number(limit) > 0
    ? Math.min(500, Math.max(1, Math.round(Number(limit))))
    : 20;
  const sliced = filtered.slice(-safeLimit);
  if (sliced.length === 0) return '';
  return sliced
    .map((m) => {
      const cleanOrig = stripShareAnchorForPrompt(m.original);
      const quote = normalizeIMessageQuote(m.quote);
      const quoteTag = quote ? `${formatIMessageQuoteToken(quote)} ` : '';
      let statusSuffix = '';
      if (parseIMessageMoneyContent(m.original).isMoney) {
        if (m.side !== 'me') {
          if (m.moneyStatus === 'accepted') statusSuffix = '（玩家已收下）';
          else if (m.moneyStatus === 'returned') statusSuffix = '（玩家已退回）';
        } else {
          if (m.moneyStatus === 'accepted') statusSuffix = isGroup ? '（已收下）' : '（对方已收下）';
          else if (m.moneyStatus === 'returned') statusSuffix = isGroup ? '（已退回）' : '（对方已退回）';
        }
      }
      let visionSuffix = '';
      const ann = visionPlan && typeof visionPlan.getAnnotation === 'function' ? visionPlan.getAnnotation(m) : null;
      if (ann && ann.index > 0) {
        if (ann.kind === 'pending_retry') {
          const isDefaultCap = /\[图片：(分享了一张照片|照片)\]/.test(cleanOrig);
          visionSuffix = isDefaultCap
            ? `（对应多模态附图#${ann.index} · 玩家已发出待你回复的真实图片，请直接观察附图真实画面细节自然回应，切勿把默认占位词当画面内容）`
            : `（对应多模态附图#${ann.index} · 玩家已发出待你回复的真实原图，请结合真实画面细节与文字说明回应）`;
        } else if (ann.kind === 'history') {
          visionSuffix = `（对应多模态附图#${ann.index} · 系前文历史旧图，非本轮新发）`;
        }
      }
      const speaker = m.side === 'me'
        ? userName
        : (clampString(m.sender, 48, '') || contactName);
      return `[${m.time || 'Today'}] ${speaker}：${quoteTag}${cleanOrig}${statusSuffix}${visionSuffix}`;
    })
    .join('\n');
}

/**
 * Builds the standalone `role: 'user'` trigger prompt for `imessage_profile` preset scope
 * (generating or regenerating a single contact's persistent online persona/texting profile).
 */
export function buildStandaloneIMessageProfilePrompt({
  charName = '角色',
  userName = '玩家',
  contactName = '',
  directoryCardText = '',
  previousProfileText = '',
  revisionPrompt = '',
  recentChatText = '',
  suppressDirectoryInBase = false,
  suppressPreviousInBase = false,
  suppressRevisionInBase = false,
  suppressRecentInBase = false,
} = {}) {
  const target = clampString(contactName, 48, charName) || charName;
  const isRegen = Boolean(previousProfileText && String(previousProfileText).trim());
  const parts = [
    `当前建档目标联系人：${target}（对话另一方玩家：${userName}）`,
  ];
  if (!suppressDirectoryInBase && directoryCardText) {
    parts.push(`【通讯录已知卡片信息】\n${directoryCardText}`);
  }
  if (!suppressPreviousInBase && previousProfileText) {
    parts.push(`【上一版已保存的线上人物档案（修订底稿）】\n${previousProfileText}`);
  }
  if (!suppressRevisionInBase && revisionPrompt) {
    parts.push(`【玩家本次额外修改要求（最高优先级）】\n${revisionPrompt}`);
  }
  if (!suppressRecentInBase && recentChatText) {
    parts.push(`【与该联系人的既有私聊片段参考】\n${recentChatText}`);
  }
  parts.push(
    isRegen
      ? `【本次触发：重新生成/修订「${target}」的 iMessage 线上人物档案】\n请结合设定、上一版档案与额外修改要求，输出完整更新后的 <imessage_contact_profile>...</imessage_contact_profile> 线上人物档案。`
      : `【本次触发：首次通讯自动建立「${target}」的 iMessage 线上人物档案】\n请基于角色设定、世界书与当下关系，为「${target}」建立持久化的 <imessage_contact_profile>...</imessage_contact_profile> 线上私聊人物档案（涵盖线上打字指纹、消息习惯、对 ${userName} 的线上态度边界与当前私聊基调；严禁混入与其他无关联系人的隐私）。`
  );
  return [
    {
      role: 'user',
      content: parts.filter(Boolean).join('\n\n'),
    },
  ];
}

/**
 * Builds the standalone `role: 'user'` trigger prompt for `imessage_memory` preset scope
 * (incremental or full summarization of 1-on-1 private iMessage history).
 */
export function buildStandaloneIMessageMemoryPrompt({
  userName = '玩家',
  contactName = '对方',
  isGroup = false,
  groupMembers = [],
  unsummarizedText = '',
  existingMemoryText = '',
  summaryFocus = '',
  isFullResummarize = false,
  suppressExistingInBase = false,
  suppressUnsummarizedInBase = false,
  suppressFocusInBase = false,
} = {}) {
  const target = clampString(contactName, 48, '对方') || '对方';
  const cleanMembers = Array.isArray(groupMembers) ? groupMembers.filter(Boolean) : [];
  const headerLine = isGroup
    ? `当前记忆归档群聊：「${target}」（群成员：${cleanMembers.join('、') || '多成员'}，外加玩家：${userName}）`
    : `当前记忆归档联系人：${target}（玩家：${userName}）`;
  const parts = [
    headerLine,
    `总结模式：${isFullResummarize ? '全量重新梳理归档' : '增量记忆归档（在既有记忆基础上合并新增事实、更新关系状态与核销待办）'}`,
  ];
  if (!suppressExistingInBase && existingMemoryText) {
    parts.push(`【当前已归档的内部记忆库】\n${existingMemoryText}`);
  }
  if (!suppressUnsummarizedInBase) {
    parts.push(
      unsummarizedText
        ? `【待总结的${isGroup ? '群聊' : '私聊'}对话原文】\n${unsummarizedText}`
        : `【待总结的${isGroup ? '群聊' : '私聊'}对话原文】\n（当前无新增未总结对话，请基于既有记忆与侧重提示整理）`
    );
  }
  if (!suppressFocusInBase && summaryFocus) {
    parts.push(`【本次总结侧重提示】\n${summaryFocus}`);
  }
  parts.push(
    isGroup
      ? `【本次触发：执行群聊「${target}」的 iMessage 内部记忆总结】\n请严格按群成员具体姓名提炼群内最新关系氛围、各成员披露的关键事实与群内未完成约定/已兑现事项，并输出 <imessage_memory_update>...</imessage_memory_update> 数据块。`
      : `【本次触发：执行「${target}」与「${userName}」的一对一 iMessage 内部记忆总结】\n请严格提炼双方关系状态变化、值得长期记住的关键事实以及未完成约定/已兑现事项，并输出 <imessage_memory_update>...</imessage_memory_update> 数据块。`
  );
  return [
    {
      role: 'user',
      content: parts.filter(Boolean).join('\n\n'),
    },
  ];
}

export function buildIMessageTurnPrompt({
  charName = '角色',
  userName = '玩家',
  imessageState = null,
  includeBuiltinFormat = true,
} = {}) {
  const summaryLines = buildIMessageMemorySummary(imessageState);

  if (!includeBuiltinFormat) {
    return [
      `[赛博小手机 · iMessage 记忆同步（当前由挂载世界书接管格式规则）]`,
      `以下为「${userName}」在赛博小手机 iMessage 中的最新联系摘要，供「${charName}」在线下自然衔接：`,
      summaryLines,
    ].join('\n');
  }

  return [
    `[赛博小手机 · iMessage 协议（对用户正文不可见）]`,
    `1. 静默原则：当剧情未涉及发短信、收 iMessage、查看手机消息或 FaceTime 时，不要输出 <imessage-app> 块。`,
    `2. 触发原则：当角色/联系人发送 iMessage、玩家回复 iMessage 或查看消息列表时，请在正文最末尾附带标准 <imessage-app> 块（正文不要出现标签字样）：`,
    `   - 会话列表格式：`,
    `     <imessage-app>`,
    `     [页面|首页]`,
    `     [会话|联系人名|14:20|最新消息原文⟡可选中文译文⟡|未读]`,
    `     </imessage-app>`,
    `   - 聊天详情格式：`,
    `     <imessage-app>`,
    `     [页面|聊天|联系人名]`,
    `     [时间|Today 14:20]`,
    `     [iMessage|联系人名：消息正文⟡可选中文译文⟡]`,
    `     [iMessage|我：玩家消息正文]`,
    `     </imessage-app>`,
    `   - 富媒体卡片语法：支持 [分享｜平台｜作者｜摘要]、[转账｜¥52000｜备注]、[红包｜¥8888｜祝福语]；若决定收下或退回玩家转账/红包，请先输出一行 [iMessage|角色名：[已收款｜金额]] / [iMessage|角色名：[已领红包｜金额]] 或 [iMessage|角色名：[已退回｜金额]]，再配自然口语回复。`,
    `3. iMessage 最新对话记忆：`,
    summaryLines,
  ].join('\n');
}

function resolveSingleTargetIMessageContact(imessageState, contactRecord, contactId, targetContact) {
  if (isPlainObject(contactRecord)) return contactRecord;
  const existingContacts = Array.isArray(imessageState?.contacts) ? imessageState.contacts : [];
  const cleanId = clampString(contactId, 80, '');
  if (cleanId) {
    const byId = existingContacts.find((c) => c && c.id === cleanId);
    if (byId) return byId;
  }
  const lower = String(targetContact || '').trim().toLowerCase();
  if (!lower) return null;
  return existingContacts.find((c) => {
    if (!c) return false;
    if (String(c.name || '').trim().toLowerCase() === lower) return true;
    return Array.isArray(c.aliases) && c.aliases.some((a) => String(a || '').trim().toLowerCase() === lower);
  }) || null;
}

export function buildStandaloneIMessagePrompt({
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  imessageState = null,
  contactRecord = null,
  contactId = '',
  contactName = '',
  directoryCardText = '',
  playerParts = [],
  isFaceTime = false,
  contextMessageCount = 20,
  suppressProfileInBase = false,
  suppressMemoryInBase = false,
  suppressRecentInBase = false,
  suppressDirectoryInBase = false,
  worldbookText = '',
  includeBuiltinFormat = true,
} = {}) {
  const targetRecord = resolveSingleTargetIMessageContact(imessageState, contactRecord, contactId, contactName || charName);
  const targetContact = clampString(targetRecord?.name || contactName, 48, charName) || charName;
  const isGroup = Boolean(
    targetRecord?.isGroup
    || (Array.isArray(targetRecord?.members) && targetRecord.members.length >= 2)
  );
  const groupMembers = isGroup
    ? (Array.isArray(targetRecord?.members) ? targetRecord.members.map((m) => clampString(m, 48, '')).filter(Boolean) : [])
    : [];
  const sampleMemberA = groupMembers[0] || charName || '成员A';
  const sampleMemberB = groupMembers[1] || '成员B';
  const personaSnippet = clampString(userPersona, 320, '');
  const visionPlan = planIMessageVisionAttachments({
    contactRecord: targetRecord,
    playerParts,
  });
  const { visionImages, partImageIndices, historyIndices, pendingRetryIndices } = visionPlan;

  const rawPlayerParts = Array.isArray(playerParts) ? playerParts : [];
  const cleanParts = rawPlayerParts
    .map((part, idx) => {
      const baseText = extractIMessagePartText(part);
      if (!isPlainObject(part)) return baseText;
      const imgIdx = partImageIndices[idx] || 0;
      if (!imgIdx) return baseText;
      const isDefaultPlaceholder =
        part.hasUserCaption === false
        || /\[图片：(分享了一张照片|照片)\]/.test(baseText);
      if (isDefaultPlaceholder) {
        const quote = normalizeIMessageQuote(part.quote);
        const quotePrefix = quote ? `${formatIMessageQuoteToken(quote)} ` : '';
        return `${quotePrefix}[玩家发来了一张真实图片（见多模态附图#${imgIdx}），请直接观察所附图片的真实画面细节、人物、文字或表情包来自然互动，切勿把默认占位词当画面内容]`.trim();
      }
      return `${baseText}（已同步附上真实原图：见多模态附图#${imgIdx}，请结合真实画面细节与文字说明回应）`;
    })
    .filter(Boolean);

  const fallbackParts = rawPlayerParts
    .map((part, idx) => {
      const baseText = extractIMessagePartText(part);
      if (!isPlainObject(part)) return baseText;
      const imgIdx = partImageIndices[idx] || 0;
      if (!imgIdx) return baseText;
      const isDefaultPlaceholder =
        part.hasUserCaption === false
        || /\[图片：(分享了一张照片|照片)\]/.test(baseText);
      if (isDefaultPlaceholder) {
        const quote = normalizeIMessageQuote(part.quote);
        const quotePrefix = quote ? `${formatIMessageQuoteToken(quote)} ` : '';
        return `${quotePrefix}[玩家发来了一张照片（当前纯文本模型通道无法直接查看原图画面，请结合当前聊天语境自然接话或顺口问一句拍了什么，切勿脱离角色说系统报错）]`.trim();
      }
      return baseText;
    })
    .filter(Boolean);

  const safeMsgLimit = Number.isFinite(Number(contextMessageCount)) && Number(contextMessageCount) > 0
    ? Math.min(200, Math.max(1, Math.round(Number(contextMessageCount))))
    : 20;

  const filteredMsgs = Array.isArray(targetRecord?.messages)
    ? targetRecord.messages.filter((m) => !(cleanParts.length > 0 && m?.pending))
    : [];
  const pendingRetryMsgs = cleanParts.length === 0
    ? filteredMsgs.filter((m) => m && m.pending)
    : [];

  const recentHistory = suppressRecentInBase
    ? ''
    : formatIMessageMessagesSlice(filteredMsgs, {
        userName,
        contactName: targetContact,
        limit: safeMsgLimit,
        excludePending: false,
        isGroup,
        visionPlan,
      });
  const recentHistoryFallback = (suppressRecentInBase || visionImages.length === 0)
    ? recentHistory
    : formatIMessageMessagesSlice(filteredMsgs, {
        userName,
        contactName: targetContact,
        limit: safeMsgLimit,
        excludePending: false,
        isGroup,
        visionPlan: null,
      });

  const profileBlock = suppressProfileInBase
    ? ''
    : formatIMessageContactProfileForPrompt(targetRecord?.profile, targetContact);
  const memoryBlock = suppressMemoryInBase
    ? ''
    : formatIMessageContactMemoryForPrompt(targetRecord?.memory, targetContact);
  const dirBlock = (!suppressDirectoryInBase && directoryCardText)
    ? `【${isGroup ? `群聊「${targetContact}」成员通讯录名片` : `${targetContact} · 通讯录名片`}】\n${String(directoryCardText).trim()}`
    : '';

  const recentStory = (Array.isArray(recentMessages) ? recentMessages : [])
    .slice(-6)
    .map((msg) => {
      const speaker = clampString(msg?.name || (msg?.is_user ? userName : charName), 24, '对话');
      const body = stripIMessageBlockForDisplay(String(msg?.mes || '')).slice(0, 220);
      return `${speaker}：${body}`;
    })
    .filter(Boolean)
    .join('\n');

  const systemLines = [
    '你是「赛博小手机 · iMessage」后台实时聊天生成引擎。',
    '只输出一个合法的 <imessage-app>...</imessage-app> 数据块，不要输出额外旁白、解释或代码块围栏。',
  ];

  if (includeBuiltinFormat) {
    if (isGroup) {
      systemLines.push(
        '当前为【多人 iMessage 群聊】，必须严格遵守以下协议格式：',
        '<imessage-app>',
        `[页面|聊天|${targetContact}]`,
        '[时间|Today 20:15]',
        `[iMessage|${sampleMemberA}：成员个人口吻的短气泡（外语可附 ⟡中文译文⟡）]`,
        `[iMessage|${sampleMemberB}：[引用｜${userName}｜原话摘要] 针对某条具体消息的引用回复或群内互怼]`,
        '</imessage-app>',
        `群聊核心铁律：首行 [页面|聊天|${targetContact}] 保持群聊名称不变，但下方每一条 [iMessage|发言人真名：内容] 的「发言人」必须是本群成员名单（${groupMembers.join('、')}）中的具体某个人真名！严禁把群名「${targetContact}」当人名发言，严禁编造不在群里的外人发言，也严禁替玩家「${userName}/我」发言或复读玩家原话！`,
        '群聊活人节奏：不必强迫所有群成员排排坐挨个报数！按话题相关性、谁被 @艾特 或被 [引用｜...] 点名、各自作息与人际张力，挑选 1～3 位最该接话的成员自然互动（插科打诨、互相拆台、抢红包或引用前文特定气泡：[iMessage|成员名：[引用｜被引用人｜原消息摘要] 回复正文]）。',
        '支持富媒体独占单行气泡：[图片：画面描述]、[分享｜平台｜作者｜摘要]、[转账｜¥52000｜备注]、[红包｜¥8888｜祝福语]；若群成员抢领/收下玩家发在群里的红包或转账，先由该成员独占一行输出 [iMessage|成员名：[已领红包｜金额]] 或 [iMessage|成员名：[已收款｜金额]]，下一行再发言。'
      );
    } else {
      systemLines.push(
        '必须严格遵守以下协议格式：',
        '<imessage-app>',
        `[页面|聊天|${targetContact}]`,
        '[时间|Today 20:15]',
        `[iMessage|${targetContact}：自然口语回复（若为外语可附 ⟡中文译文⟡）]`,
        '</imessage-app>',
        '如需连续发送 2–3 条短气泡，可连续写多行 [iMessage|发送者：内容]；如需针对前文某条特定气泡做引用回复，可写 [iMessage|发送者：[引用｜被引用人｜原消息摘要] 回复正文]；如需发送照片/截图，可单独写一条 [iMessage|发送者：[图片：画面描述]]；严禁在 <imessage-app> 中重复复读玩家刚发出的原话，也不要编造玩家未说的话。',
        '支持富媒体卡片：[分享｜平台｜作者｜摘要]、[转账｜¥52000｜备注]、[红包｜¥8888｜祝福语]（支持 ¥/$/€/£）。',
        `当玩家发来转账或红包且你决定收下/退回时，请先输出一行 [iMessage|${targetContact}：[已收款｜金额]] / [iMessage|${targetContact}：[已领红包｜金额]] 或 [iMessage|${targetContact}：[已退回｜金额]]，再另起一行写贴合人设的口语回复。`
      );
    }
  }

  if (worldbookText && String(worldbookText).trim()) {
    systemLines.push('\n【挂载的 iMessage 世界书规则】\n' + String(worldbookText).trim());
  }

  const historyLegendLine = historyIndices.length > 0
    ? `（附图序号区分：多模态附图${historyIndices.map((n) => `#${n}`).join('、')}为前文聊天记录中已发过的历史旧图，仅供上下文追问参考，切勿当作本轮刚发的新图重复夸赞或复读！）`
    : '';
  const pendingRetryVisionHint = pendingRetryIndices.length > 0
    ? `（其中待回复消息包含真实图片：见多模态附图${pendingRetryIndices.map((n) => `#${n}`).join('、')}，请直接观察附图真实画面细节自然回应）`
    : '';

  const buildActionLines = (partsForAction, includeVisionHints) => {
    const lines = [];
    if (isGroup) {
      if (isFaceTime) {
        lines.push(
          `【本次触发：玩家在群聊「${targetContact}」（成员：${groupMembers.join('、')}）中发起了多人 FaceTime】`,
          partsForAction.length > 0 ? `玩家附带发送了消息：${partsForAction.map((p, i) => `消息${i + 1}「${p}」`).join(' ')}` : '',
          includeVisionHints ? historyLegendLine : '',
          `请在 <imessage-app> 中以 [页面|聊天|${targetContact}] 开头，由 1–3 位在场或被惊动的群成员（用各自真实姓名，严禁用群名当发送者）输出接听、拒接吐槽或通话后的 2–5 条群聊气泡（严禁替玩家发言）。`
        );
      } else if (partsForAction.length > 0) {
        lines.push(
          `【本次触发：玩家刚在 iMessage 群聊「${targetContact}」（群成员：${groupMembers.join('、')}）中发言（玩家气泡已上屏）】`,
          ...partsForAction.map((p, i) => `消息${i + 1}：${p}（若含 [引用｜某人｜原话] 或 @某人，请确保被点名/被引用的成员优先正面接球！）`),
          includeVisionHints ? historyLegendLine : '',
          `请在 <imessage-app> 中以 [页面|聊天|${targetContact}] 开头，结合各成员独立性格与彼此熟稔度，挑选 1–3 位群成员（使用各自真实姓名作为发送者，绝不用群名当发送者！）输出共 2–6 条鲜活自然的群聊气泡（可互相接话、拆台或用 [引用｜被引用人｜摘要] 回复特定消息；严禁重复输出玩家刚发的原话！）。`
        );
      } else if (pendingRetryMsgs.length > 0) {
        lines.push(
          `【本次触发：玩家已在群聊「${targetContact}」（群成员：${groupMembers.join('、')}）发出上述结尾处尚未被回复的 iMessage 消息${includeVisionHints ? pendingRetryVisionHint : ''}】`,
          includeVisionHints ? historyLegendLine : '',
          `请紧扣玩家发出的最新消息，以 [页面|聊天|${targetContact}] 开头挑选 1–3 位具体群成员输出 2–6 条自然群聊气泡（严禁重复输出玩家原话）。`
        );
      } else {
        lines.push(
          `【本次触发：玩家点开 iMessage 群聊「${targetContact}」（群成员：${groupMembers.join('、')}）】`,
          includeVisionHints ? historyLegendLine : '',
          `请结合近期剧情，以 [页面|聊天|${targetContact}] 开头输出群内 2–5 条各成员刚聊到的自然群聊气泡（每位发言者必须写具体成员姓名）。`
        );
      }
    } else if (isFaceTime) {
      lines.push(
        `【本次触发：玩家向「${targetContact}」发起了 FaceTime 通话】`,
        partsForAction.length > 0 ? `玩家附带发送了消息：${partsForAction.map((p, i) => `消息${i + 1}「${p}」`).join(' ')}` : '',
        includeVisionHints ? historyLegendLine : '',
        `请以「${targetContact}」的口吻在 <imessage-app> 中回复接听前/挂断后或正在通话时的 1–3 条自然 iMessage 消息（不要重复输出玩家消息）。`
      );
    } else if (partsForAction.length > 0) {
      lines.push(
        `【本次触发：玩家刚给「${targetContact}」发送了 iMessage（已显示在玩家屏幕上）】`,
        ...partsForAction.map((p, i) => `消息${i + 1}：${p}`),
        includeVisionHints ? historyLegendLine : '',
        `请保持「${targetContact}」的人设与当下情绪（若玩家消息带有 [引用｜...｜...]，请紧扣被引用的那句前文自然回应），在 <imessage-app> 中只输出「${targetContact}」回复的 1–3 条消息（[iMessage|${targetContact}：...]），严禁重复输出玩家刚发的原话！`
      );
    } else if (pendingRetryMsgs.length > 0) {
      lines.push(
        `【本次触发：玩家已给「${targetContact}」发出上述记录末尾待回复的 iMessage 消息${includeVisionHints ? pendingRetryVisionHint : ''}】`,
        includeVisionHints ? historyLegendLine : '',
        `请保持「${targetContact}」的人设与当下情绪，紧扣玩家刚发出的待回复消息，在 <imessage-app> 中只输出「${targetContact}」回复的 1–3 条消息（[iMessage|${targetContact}：...]），严禁重复输出玩家原话！`
      );
    } else {
      lines.push(
        `【本次触发：玩家点开与「${targetContact}」的 iMessage 对话】`,
        includeVisionHints ? historyLegendLine : '',
        `请结合近期剧情，输出与「${targetContact}」的 2–4 条近期 iMessage 记录或对方刚发来的消息。`
      );
    }
    return lines.filter(Boolean).join('\n');
  };

  const sessionHeader = isGroup
    ? `玩家：${userName}；当前会话类型：【多人 iMessage 群聊】；群聊名称：「${targetContact}」；本群全部 NPC 成员名单（仅限以下成员可发言，严禁把群名当人名）：${groupMembers.join('、')}`
    : `玩家：${userName}；当前一对一私聊对象：${targetContact}`;

  const assembleUserPrompt = (histSlice, actBlock) => [
    sessionHeader,
    personaSnippet ? `玩家人设：${personaSnippet}` : '',
    dirBlock,
    profileBlock,
    memoryBlock,
    histSlice ? `${isGroup ? `群聊「${targetContact}」` : `与「${targetContact}」`}的最近聊天记录（共保存 ${filteredMsgs.length} 条，本次注入最近 ${Math.min(filteredMsgs.length, safeMsgLimit)} 条）：\n${histSlice}` : '',
    recentStory ? `近期线下剧情上下文：\n${recentStory}` : '',
    actBlock,
  ]
    .filter(Boolean)
    .join('\n\n');

  // Strictly isolated conversation context: NEVER includes other conversations' messages or unread summaries!
  const userContent = assembleUserPrompt(recentHistory, buildActionLines(cleanParts, true));
  const userFallbackContent = visionImages.length > 0
    ? assembleUserPrompt(recentHistoryFallback, buildActionLines(fallbackParts, false))
    : '';

  return [
    { role: 'system', content: systemLines.join('\n') },
    {
      role: 'user',
      content: userContent,
      ...(visionImages.length > 0 ? { image: visionImages, fallbackContent: userFallbackContent } : {}),
    },
  ];
}
