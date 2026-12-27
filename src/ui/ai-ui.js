/**
 * 赛博小手机 (Cyber Phone) · AI 助手 (ChatGPT / Gemini) 移动客户端视图组件
 *
 * 视觉与安全约束：
 *   - 100% 纯 DOM API 构建（createElement / createElementNS / createTextNode），杜绝任何动态 HTML 字符串解析属性。
 *   - 完整还原现代移动 AI 客户端：顶栏品牌模式胶囊、左侧历史会话抽屉、空对话欢迎屏、
 *     用户右对齐圆角灰气泡 + AI 无气泡通栏结构化排版、一键复制与微博单弧线重新生成、
 *     底部 24px 悬浮胶囊输入栏（带入上下文芯片 + 实心圆形上箭头发送钮）及钱包 AI 专属算力路由跳转。
 */

import {
  BUILTIN_AI_SKILLS,
  createDefaultAiSkills,
  normalizeAiSkillsList,
  upsertAiSkill,
  deleteAiSkill,
  exportAiSkillsJson,
  mergeImportedAiSkills,
  detectAiSkillFromText,
  createFreshAiState,
  normalizeAiState,
  createDefaultAiMockData,
  MAX_AI_IMAGES_PER_MESSAGE,
  sanitizeAiImageUrl,
} from '../core/ai-protocol.js';
import { NATIVE_APP_ICONS } from './app-icons.js';

export { createDefaultAiMockData };

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SPECS = Object.freeze({
  back: {
    viewBox: '0 0 24 24',
    nodes: [['path', { d: 'M15 18l-6-6 6-6', fill: 'none' }]],
  },
  // Authentic 2026 iOS ChatGPT / Gemini 2-line staggered menu icon
  sidebar: {
    viewBox: '0 0 24 24',
    nodes: [
      ['path', { d: 'M4 8.5h15', fill: 'none' }],
      ['path', { d: 'M4 15.5h10.5', fill: 'none' }],
    ],
  },
  arrowUpRight: {
    viewBox: '0 0 24 24',
    nodes: [
      ['path', { d: 'M7 17L17 7', fill: 'none' }],
      ['path', { d: 'M9 7h8v8', fill: 'none' }],
    ],
  },
  chatBubble: {
    viewBox: '0 0 24 24',
    nodes: [
      [
        'path',
        {
          d: 'M20 11.5a7.5 7.5 0 0 1-11.2 6.5L4 19l1.2-4.3A7.5 7.5 0 1 1 20 11.5Z',
          fill: 'none',
        },
      ],
    ],
  },
  sparkle: {
    viewBox: '0 0 24 24',
    nodes: [
      [
        'path',
        {
          d: 'M12 3.2c.45 4.8 3.4 7.75 8.2 8.2-4.8.45-7.75 3.4-8.2 8.2-.45-4.8-3.4-7.75-8.2-8.2 4.8-.45 7.75-3.4 8.2-8.2Z',
          fill: 'none',
        },
      ],
    ],
  },
  plus: {
    viewBox: '0 0 24 24',
    nodes: [['path', { d: 'M12 5v14M5 12h14', fill: 'none' }]],
  },
  close: {
    viewBox: '0 0 24 24',
    nodes: [['path', { d: 'M18 6L6 18M6 6l12 12', fill: 'none' }]],
  },
  chevronDown: {
    viewBox: '0 0 24 24',
    nodes: [['path', { d: 'M6 9l6 6 6-6', fill: 'none' }]],
  },
  check: {
    viewBox: '0 0 24 24',
    nodes: [['path', { d: 'M20 6L9 17l-5-5', fill: 'none' }]],
  },
  copy: {
    viewBox: '0 0 24 24',
    nodes: [
      ['rect', { x: '9', y: '9', width: '11', height: '11', rx: '2', fill: 'none' }],
      ['path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1', fill: 'none' }],
    ],
  },
  shareForward: {
    viewBox: '0 0 24 24',
    nodes: [
      ['path', { d: 'm14.2 4.5 7.3 6.8-7.3 6.8v-4.2c-5.6 0-9.1 1.9-11.2 5.6.8-6.8 4.4-10.7 11.2-10.7V4.5Z', fill: 'none' }],
    ],
  },
  // Exact Weibo single-arc refresh SVG standard
  refresh: {
    viewBox: '0 0 24 24',
    nodes: [
      ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6', fill: 'none' }],
      ['path', { d: 'M20.5 3.5V9h-5.5', fill: 'none' }],
    ],
  },
  photo: {
    viewBox: '0 0 24 24',
    nodes: [
      ['rect', { x: '3.5', y: '4.5', width: '17', height: '15', rx: '2.5', fill: 'none' }],
      ['circle', { cx: '9', cy: '10', r: '1.6', fill: 'none' }],
      ['path', { d: 'm20.5 15.2-4.4-4.2-5.6 5.5-2.3-2.1-4.7 4.4', fill: 'none' }],
    ],
  },
  paperclip: {
    viewBox: '0 0 24 24',
    nodes: [
      [
        'path',
        {
          d: 'M21.44 11.05l-8.49 8.49a5.5 5.5 0 0 1-7.78-7.78l8.49-8.49a3.5 3.5 0 0 1 4.95 4.95l-8.5 8.49a1.5 1.5 0 0 1-2.12-2.12l7.78-7.78',
          fill: 'none',
        },
      ],
    ],
  },
  arrowUp: {
    viewBox: '0 0 24 24',
    nodes: [
      ['path', { d: 'M12 19V5', fill: 'none' }],
      ['path', { d: 'M6 11l6-6 6 6', fill: 'none' }],
    ],
  },
  trash: {
    viewBox: '0 0 24 24',
    nodes: [
      ['path', { d: 'M4 7h16', fill: 'none' }],
      ['path', { d: 'M10 11v6M14 11v6', fill: 'none' }],
      ['path', { d: 'M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12', fill: 'none' }],
      ['path', { d: 'M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7', fill: 'none' }],
    ],
  },
  // Iconic ChatGPT knot emblem
  chatgptLogo: {
    viewBox: '0 0 24 24',
    nodes: [
      ['circle', { cx: '12', cy: '7.2', r: '3.6', fill: 'none' }],
      ['circle', { cx: '16.15', cy: '9.6', r: '3.6', fill: 'none' }],
      ['circle', { cx: '16.15', cy: '14.4', r: '3.6', fill: 'none' }],
      ['circle', { cx: '12', cy: '16.8', r: '3.6', fill: 'none' }],
      ['circle', { cx: '7.85', cy: '14.4', r: '3.6', fill: 'none' }],
      ['circle', { cx: '7.85', cy: '9.6', r: '3.6', fill: 'none' }],
    ],
  },
  // Iconic Gemini 4-point sparkle star emblem
  geminiLogo: {
    viewBox: '0 0 24 24',
    nodes: [
      [
        'path',
        {
          d: 'M12 2.2C12.55 7.9 16.1 11.45 21.8 12C16.1 12.55 12.55 16.1 12 21.8C11.45 16.1 7.9 12.55 2.2 12C7.9 11.45 11.45 7.9 12 2.2Z',
          fill: 'currentColor',
          stroke: 'none',
        },
      ],
    ],
  },
});

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function str(v, fb = '') {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return fb;
}

function makeEl(doc, tag, className = '', text = null) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (text !== null && text !== undefined) el.textContent = String(text);
  return el;
}

function createSvgIcon(doc, name, size = 18, strokeWidth = 2) {
  const spec = ICON_SPECS[name] || ICON_SPECS.chatgptLogo;
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', spec.viewBox);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');

  for (const [tag, attrs] of spec.nodes) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    if (attrs.stroke !== 'none' && attrs.fill === 'none') {
      node.setAttribute('stroke', 'currentColor');
      node.setAttribute('stroke-width', String(strokeWidth));
      node.setAttribute('stroke-linecap', 'round');
      node.setAttribute('stroke-linejoin', 'round');
    }
    svg.appendChild(node);
  }
  return svg;
}

/**
 * Parses inline `**bold**` and `` `code` `` safely into DOM nodes without any HTML string parsing.
 */
function appendSafeInlineFormatted(doc, parent, text) {
  const raw = String(text ?? '');
  const tokenRegex = /(\*\*([^*]+)\*\*|`([^`\n]+)`)/g;
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(doc.createTextNode(raw.slice(lastIndex, match.index)));
    }
    if (match[2] !== undefined) {
      const strong = doc.createElement('strong');
      strong.textContent = match[2];
      parent.appendChild(strong);
    } else if (match[3] !== undefined) {
      const code = makeEl(doc, 'code', 'st-cp-ai-md-code', match[3]);
      parent.appendChild(code);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < raw.length) {
    parent.appendChild(doc.createTextNode(raw.slice(lastIndex)));
  }
}

/**
 * Renders structured assistant prose (paragraphs, headings, lists, blockquotes, fenced code blocks)
 * exclusively via safe DOM node creation.
 */
function buildSafeStructuredProse(doc, content, onCopySnippet) {
  const container = makeEl(doc, 'div', 'st-cp-ai-prose');
  const normalized = String(content ?? '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) return container;

  // Split out fenced code blocks first
  const fenceRegex = /```([\w-]*)[ \t]*\n?([\s\S]*?)```/g;
  let cursor = 0;
  let fenceMatch;

  const renderTextChunk = (chunk) => {
    const lines = chunk.split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        i += 1;
        continue;
      }

      // Heading
      const hMatch = /^#{1,4}\s+(.+)$/.exec(trimmed);
      if (hMatch) {
        const hEl = makeEl(doc, 'h4', 'st-cp-ai-md-h');
        appendSafeInlineFormatted(doc, hEl, hMatch[1].trim());
        container.appendChild(hEl);
        i += 1;
        continue;
      }

      // Blockquote
      if (trimmed.startsWith('>')) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i += 1;
        }
        const bq = makeEl(doc, 'blockquote', 'st-cp-ai-md-quote');
        appendSafeInlineFormatted(doc, bq, quoteLines.join('\n'));
        container.appendChild(bq);
        continue;
      }

      // Unordered or ordered list
      if (/^([-*•]|\d+\.)\s+/.test(trimmed)) {
        const isOrdered = /^\d+\.\s+/.test(trimmed);
        const listEl = makeEl(doc, isOrdered ? 'ol' : 'ul', 'st-cp-ai-md-list');
        while (i < lines.length && /^([-*•]|\d+\.)\s+/.test(lines[i].trim())) {
          const itemText = lines[i].trim().replace(/^([-*•]|\d+\.)\s+/, '');
          const li = doc.createElement('li');
          appendSafeInlineFormatted(doc, li, itemText);
          listEl.appendChild(li);
          i += 1;
        }
        container.appendChild(listEl);
        continue;
      }

      // Regular paragraph (group consecutive plain lines)
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^#{1,4}\s+/.test(lines[i].trim()) &&
        !lines[i].trim().startsWith('>') &&
        !/^([-*•]|\d+\.)\s+/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i]);
        i += 1;
      }
      const pEl = makeEl(doc, 'p', 'st-cp-ai-md-p');
      appendSafeInlineFormatted(doc, pEl, paraLines.join('\n'));
      container.appendChild(pEl);
    }
  };

  while ((fenceMatch = fenceRegex.exec(normalized)) !== null) {
    if (fenceMatch.index > cursor) {
      renderTextChunk(normalized.slice(cursor, fenceMatch.index));
    }
    const lang = (fenceMatch[1] || '').trim() || 'text';
    const codeBody = (fenceMatch[2] || '').replace(/\n$/, '');
    const wrap = makeEl(doc, 'div', 'st-cp-ai-codeblock-wrap');
    const bar = makeEl(doc, 'div', 'st-cp-ai-codeblock-bar');
    bar.appendChild(makeEl(doc, 'span', '', lang));
    const copyCodeBtn = makeEl(doc, 'button', 'st-cp-ai-act-btn', '复制片段');
    copyCodeBtn.type = 'button';
    copyCodeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onCopySnippet(codeBody);
    });
    bar.appendChild(copyCodeBtn);
    wrap.appendChild(bar);

    const pre = makeEl(doc, 'pre', 'st-cp-ai-codeblock');
    const codeEl = makeEl(doc, 'code', '', codeBody);
    pre.appendChild(codeEl);
    wrap.appendChild(pre);
    container.appendChild(wrap);

    cursor = fenceRegex.lastIndex;
  }

  if (cursor < normalized.length) {
    renderTextChunk(normalized.slice(cursor));
  }

  return container;
}

function describeAiRouteSummary(vm) {
  const aiApi = isObj(vm?.prefs?.aiApiConfig) ? vm.prefs.aiApiConfig : null;
  const phoneApi = isObj(vm?.prefs?.apiConfig) ? vm.prefs.apiConfig : null;
  const mode = str(aiApi?.mode, 'follow_phone');

  if (mode === 'main') {
    return 'API 路由：酒馆主连接与主模型';
  }
  if (mode === 'custom_model') {
    const m = str(aiApi?.customModel).trim();
    return `API 路由：主连接 · ${m || '未填模型（回退主模型）'}`;
  }
  if (mode === 'proxy_preset') {
    const p = str(aiApi?.proxyPreset).trim();
    const m = str(aiApi?.customModel).trim();
    return `API 路由：代理预设 · ${p ? (m ? `${p} (${m})` : p) : '待选预设'}`;
  }

  // Default: follow_phone
  const phoneMode = str(phoneApi?.mode, 'main');
  if (phoneMode === 'custom_model' && str(phoneApi?.customModel).trim()) {
    return `API 路由：跟随刷帖卡（${str(phoneApi.customModel).trim()}）`;
  }
  if (phoneMode === 'proxy_preset' && str(phoneApi?.proxyPreset).trim()) {
    return `API 路由：跟随刷帖卡（预设 ${str(phoneApi.proxyPreset).trim()}）`;
  }
  return 'API 路由：跟随社交刷帖算力卡';
}

function findAtSkillTrigger(value, cursorPos) {
  const text = String(value || '');
  const caret =
    typeof cursorPos === 'number' && cursorPos >= 0 ? Math.min(cursorPos, text.length) : text.length;
  const before = text.slice(0, caret);
  const match = /(?:^|[\s\n])(@[^\s@]*)$/.exec(before);
  if (!match) return null;
  const token = match[1];
  const start = caret - token.length;
  return {
    token,
    query: token.slice(1),
    start,
    end: caret,
  };
}

function filterAiSkills(skillsList, query = '') {
  const list = Array.isArray(skillsList) ? skillsList : BUILTIN_AI_SKILLS;
  const q = String(query || '').trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (s) =>
      String(s.label || '').toLowerCase().includes(q) ||
      String(s.trigger || '').toLowerCase().includes(q) ||
      String(s.id || '').toLowerCase().includes(q) ||
      String(s.badge || '').toLowerCase().includes(q) ||
      String(s.desc || '').toLowerCase().includes(q)
  );
}

function triggerSkillJsonDownload(doc, fileName, jsonText) {
  if (!doc || !doc.body || typeof Blob === 'undefined' || typeof URL === 'undefined') return false;
  try {
    const blob = new Blob([String(jsonText || '')], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = doc.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', String(fileName || 'cyberphone_ai_skills_template.json'));
    a.style.display = 'none';
    doc.body.appendChild(a);
    if (typeof a.click === 'function') a.click();
    setTimeout(() => {
      if (typeof a.remove === 'function') a.remove();
      URL.revokeObjectURL(url);
    }, 200);
    return true;
  } catch {
    return false;
  }
}

function readLocalFileAsText(file) {
  if (file && typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('当前浏览器不支持读取本地文件'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取技能 JSON 文件失败'));
    reader.readAsText(file);
  });
}

export function splitLeadingForwardedQuote(rawText) {
  const normalized = String(rawText ?? '').replace(/\r\n?/g, '\n');
  const match = /^>\s*\[转发自\s+([^\n]+)\][ \t]*(?:\n((?:>.*(?:\n|$))*))?/.exec(
    normalized
  );
  if (!match) {
    return { quote: null, restText: normalized };
  }
  const rawMeta = String(match[1] || '').trim();
  const sepIdx = rawMeta.indexOf('·');
  const appLabel = (sepIdx >= 0 ? rawMeta.slice(0, sepIdx) : rawMeta).trim();
  const author = (sepIdx >= 0 ? rawMeta.slice(sepIdx + 1) : '').trim();
  if (!appLabel) {
    return { quote: null, restText: normalized };
  }
  const header = author ? `转发自 ${appLabel} · ${author}` : `转发自 ${appLabel}`;
  const rawBody = String(match[2] || '');
  const bodyLines = rawBody.split('\n');
  if (bodyLines.length > 0 && bodyLines[bodyLines.length - 1] === '') {
    bodyLines.pop();
  }
  const body = bodyLines
    .map((line) => line.replace(/^>\s?/, ''))
    .join('\n')
    .trim();
  const restText = normalized.slice(match[0].length).replace(/^(?:[ \t]*\n)+/, '');
  return {
    quote: {
      header,
      appLabel,
      author,
      body,
    },
    restText,
  };
}

function formatForwardedQuoteMarkdown(quote) {
  if (!quote || !quote.header) return '';
  const cleanHeader = String(quote.header).replace(/[\r\n]+/g, ' ').trim();
  if (!cleanHeader) return '';
  const bodyLines = String(quote.body || '')
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join('\n');
  return bodyLines ? `> [${cleanHeader}]\n${bodyLines}` : `> [${cleanHeader}]`;
}

export function createAiSubApp({ getDoc, getWin, notifyIsland } = {}) {
  const local = {
    draft: '',
    attachedQuote: null,
    attachedImages: [],
    uploadingImage: false,
    includeContext: true,
    activeSkillId: '',
    skillMenuOpen: false,
    skillMenuSource: '',
    skillQuery: '',
    skillHighlightIdx: 0,
    skillMatchRange: null,
    skillManagerOpen: false,
    editingSkillDraft: null,
    skillManagerStatus: null,
    drawerOpen: false,
    modePopoverOpen: false,
    copiedMsgId: '',
    lastThreadId: '',
    lastMsgCount: 0,
    scrollTop: 0,
  };

  let rootEl = null;
  let lastVm = null;
  let lastCallbacks = {};
  let lastScrollEl = null;
  let copyResetTimer = 0;

  function resolveDoc() {
    if (typeof getDoc === 'function') {
      const d = getDoc();
      if (d) return d;
    }
    return typeof document !== 'undefined' ? document : null;
  }

  function resolveWin() {
    if (typeof getWin === 'function') {
      const w = getWin();
      if (w) return w;
    }
    return typeof window !== 'undefined' ? window : null;
  }

  function toast(text, kind = 'info') {
    if (typeof notifyIsland === 'function') {
      try {
        notifyIsland(text, kind);
      } catch {
        // Ignore host island error.
      }
    }
  }

  function emit(name, ...args) {
    const fn = lastCallbacks && typeof lastCallbacks[name] === 'function' ? lastCallbacks[name] : null;
    if (!fn) return false;
    try {
      const res = fn(...args);
      if (res && typeof res.catch === 'function') {
        res.catch((err) => {
          toast(err instanceof Error ? err.message : 'AI 助手操作失败', 'error');
        });
      }
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : 'AI 助手操作失败', 'error');
      return false;
    }
  }

  function rerenderSelf() {
    if (lastVm) render(lastVm, lastCallbacks);
  }

  function compressAiImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('未选择图片文件'));
        return;
      }
      const doc = resolveDoc();
      const win = resolveWin();
      const ReaderCtor = win?.FileReader || globalThis.FileReader;
      if (typeof ReaderCtor !== 'function') {
        reject(new Error('当前环境不支持读取本地图片'));
        return;
      }
      const reader = new ReaderCtor();
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        const ImageCtor = win?.Image || globalThis.Image;
        if (typeof ImageCtor !== 'function' || !doc || typeof doc.createElement !== 'function') {
          const clean = sanitizeAiImageUrl(rawDataUrl);
          if (clean) resolve(clean);
          else reject(new Error('图片体积过大，请换一张小一点的图'));
          return;
        }
        const img = new ImageCtor();
        img.onerror = () => reject(new Error('图片解码失败'));
        img.onload = () => {
          try {
            const maxSide = 1024;
            const maxEncodedLen = 520000;
            const w = Math.max(1, img.naturalWidth || img.width || maxSide);
            const hgt = Math.max(1, img.naturalHeight || img.height || maxSide);
            const scale = Math.min(1, maxSide / Math.max(1, w, hgt));
            const cw = Math.max(1, Math.round(w * scale));
            const ch = Math.max(1, Math.round(hgt * scale));
            const canvas = doc.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext && canvas.getContext('2d');
            if (!ctx) {
              const clean = sanitizeAiImageUrl(rawDataUrl);
              if (clean) resolve(clean);
              else reject(new Error('当前浏览器无法处理图片画布'));
              return;
            }

            const drawHighQuality = (destCtx) => {
              destCtx.imageSmoothingEnabled = true;
              destCtx.imageSmoothingQuality = 'high';
              if (Math.max(w, hgt) <= Math.max(cw, ch) * 1.75) {
                destCtx.drawImage(img, 0, 0, cw, ch);
                return;
              }
              let curW = Math.max(cw, Math.round(w * 0.5));
              let curH = Math.max(ch, Math.round(hgt * 0.5));
              let stepCanvas = doc.createElement('canvas');
              stepCanvas.width = curW;
              stepCanvas.height = curH;
              let stepCtx = stepCanvas.getContext && stepCanvas.getContext('2d');
              if (!stepCtx) {
                destCtx.drawImage(img, 0, 0, cw, ch);
                return;
              }
              stepCtx.imageSmoothingEnabled = true;
              stepCtx.imageSmoothingQuality = 'high';
              stepCtx.drawImage(img, 0, 0, curW, curH);
              while (Math.max(curW, curH) > Math.max(cw, ch) * 1.75) {
                const nextW = Math.max(cw, Math.round(curW * 0.5));
                const nextH = Math.max(ch, Math.round(curH * 0.5));
                const nextCanvas = doc.createElement('canvas');
                nextCanvas.width = nextW;
                nextCanvas.height = nextH;
                const nextCtx = nextCanvas.getContext && nextCanvas.getContext('2d');
                if (!nextCtx) break;
                nextCtx.imageSmoothingEnabled = true;
                nextCtx.imageSmoothingQuality = 'high';
                nextCtx.drawImage(stepCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
                stepCanvas = nextCanvas;
                stepCtx = nextCtx;
                curW = nextW;
                curH = nextH;
              }
              destCtx.drawImage(stepCanvas, 0, 0, curW, curH, 0, 0, cw, ch);
            };

            let out = '';
            try {
              ctx.clearRect(0, 0, cw, ch);
              drawHighQuality(ctx);
              for (const q of [0.88, 0.78, 0.68]) {
                const webp = canvas.toDataURL('image/webp', q);
                if (typeof webp === 'string' && webp.startsWith('data:image/webp') && webp.length <= maxEncodedLen) {
                  out = webp;
                  break;
                }
              }
            } catch { /* fallback to jpeg */ }
            if (!out) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, cw, ch);
              drawHighQuality(ctx);
              for (const q of [0.88, 0.76, 0.64]) {
                out = canvas.toDataURL('image/jpeg', q);
                if (out.length <= maxEncodedLen) break;
              }
            }
            const clean = sanitizeAiImageUrl(out);
            if (clean) resolve(clean);
            else reject(new Error('压缩后图片仍超出大小限制'));
          } catch (err) {
            const clean = sanitizeAiImageUrl(rawDataUrl);
            if (clean) resolve(clean);
            else reject(err);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  async function attachAiImageFiles(rawFiles, sourceLabel = '添加') {
    const files = Array.from(rawFiles || []).filter(Boolean);
    if (files.length === 0 || local.uploadingImage) return;
    const remain = MAX_AI_IMAGES_PER_MESSAGE - local.attachedImages.length;
    if (remain <= 0) {
      toast(`单条最多附带 ${MAX_AI_IMAGES_PER_MESSAGE} 张图片`, 'info');
      return;
    }
    const picked = files.slice(0, remain);
    if (files.length > remain) {
      toast(`单条最多附带 ${MAX_AI_IMAGES_PER_MESSAGE} 张图片，已选取前 ${remain} 张`, 'info');
    }
    const reqResetEpoch = resetEpoch;
    local.uploadingImage = true;
    rerenderSelf();
    try {
      let added = 0;
      for (const f of picked) {
        const dataUrl = await compressAiImageFile(f);
        if (resetEpoch !== reqResetEpoch) return;
        if (dataUrl && !local.attachedImages.includes(dataUrl)) {
          local.attachedImages.push(dataUrl);
          added += 1;
        }
      }
      if (added > 0 && resetEpoch === reqResetEpoch) {
        toast(`已${sourceLabel} ${added} 张图片（AI 可直接识图）`, 'success');
      }
    } catch (err) {
      if (resetEpoch === reqResetEpoch) {
        toast(err instanceof Error ? err.message : '读取图片失败', 'error');
      }
    } finally {
      if (resetEpoch === reqResetEpoch) {
        local.uploadingImage = false;
        rerenderSelf();
      }
    }
  }

  let resetEpoch = 0;

  function resetState() {
    resetEpoch += 1;
    local.draft = '';
    local.attachedQuote = null;
    local.attachedImages = [];
    local.uploadingImage = false;
    local.includeContext = true;
    local.activeSkillId = '';
    local.skillMenuOpen = false;
    local.skillMenuSource = '';
    local.skillQuery = '';
    local.skillHighlightIdx = 0;
    local.skillMatchRange = null;
    local.skillManagerOpen = false;
    local.editingSkillDraft = null;
    local.skillManagerStatus = null;
    local.drawerOpen = false;
    local.modePopoverOpen = false;
    local.copiedMsgId = '';
    local.lastThreadId = '';
    local.lastMsgCount = 0;
    local.scrollTop = 0;
    lastScrollEl = null;
    const win = resolveWin();
    if (copyResetTimer && win && typeof win.clearTimeout === 'function') {
      win.clearTimeout(copyResetTimer);
    }
    copyResetTimer = 0;
  }

  function captureFocus(doc) {
    const active = doc?.activeElement;
    if (!active || !rootEl || typeof active.getAttribute !== 'function') return null;
    const key = active.getAttribute('data-ai-focus');
    if (!key) return null;
    return {
      key,
      start: typeof active.selectionStart === 'number' ? active.selectionStart : null,
      end: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
    };
  }

  function restoreFocus(doc, info) {
    if (!info || !info.key || !rootEl) return;
    const walkFind = (node) => {
      if (typeof node.getAttribute === 'function' && node.getAttribute('data-ai-focus') === info.key) {
        return node;
      }
      for (const c of node.children || []) {
        const hit = walkFind(c);
        if (hit) return hit;
      }
      return null;
    };
    const target = walkFind(rootEl);
    if (!target || typeof target.focus !== 'function') return;
    try {
      target.focus();
      if (info.start !== null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(info.start, info.end ?? info.start);
      }
    } catch {
      // Ignore synthetic DOM focus limitations.
    }
  }

  function handleCopyText(text, msgId = '') {
    const value = String(text ?? '');
    if (!value) return;
    const win = resolveWin();
    const doc = resolveDoc();
    const markCopied = () => {
      local.copiedMsgId = msgId || '__snippet__';
      toast('已复制到剪贴板', 'success');
      rerenderSelf();
      if (win && typeof win.setTimeout === 'function') {
        if (copyResetTimer && typeof win.clearTimeout === 'function') {
          win.clearTimeout(copyResetTimer);
        }
        copyResetTimer = win.setTimeout(() => {
          local.copiedMsgId = '';
          copyResetTimer = 0;
          rerenderSelf();
        }, 1800);
      }
    };

    if (win?.navigator?.clipboard && typeof win.navigator.clipboard.writeText === 'function') {
      win.navigator.clipboard.writeText(value).then(markCopied).catch(markCopied);
      return;
    }

    // Fallback copy via temporary offscreen textarea
    if (doc && doc.body && typeof doc.execCommand === 'function') {
      try {
        const area = doc.createElement('textarea');
        area.value = value;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        doc.body.appendChild(area);
        if (typeof area.select === 'function') area.select();
        doc.execCommand('copy');
        area.remove();
      } catch {
        // Ignore fallback error in headless/fake DOM.
      }
    }
    markCopied();
  }

  function resolveSkillsList(vm) {
    return normalizeAiSkillsList(vm?.prefs?.aiSkills);
  }

  function focusComposerInput() {
    if (!rootEl) return;
    const findInput = (node) => {
      if (typeof node.getAttribute === 'function' && node.getAttribute('data-ai-focus') === 'composer-input') {
        return node;
      }
      for (const c of node.children || []) {
        const hit = findInput(c);
        if (hit) return hit;
      }
      return null;
    };
    const inp = findInput(rootEl);
    if (inp && typeof inp.focus === 'function') {
      try {
        inp.focus();
        if (typeof inp.setSelectionRange === 'function' && typeof inp.value === 'string') {
          inp.setSelectionRange(inp.value.length, inp.value.length);
        }
      } catch {
        // Ignore synthetic DOM focus limitations.
      }
    }
  }

  function prefillDraft(text, { focus = true, clearSkill = false } = {}) {
    const parsed = splitLeadingForwardedQuote(text);
    if (parsed.quote) {
      local.attachedQuote = parsed.quote;
      local.draft = parsed.restText;
    } else {
      local.attachedQuote = null;
      local.draft = String(text ?? '');
    }
    if (clearSkill) local.activeSkillId = '';
    local.drawerOpen = false;
    local.modePopoverOpen = false;
    local.skillMenuOpen = false;
    local.skillMenuSource = '';
    local.skillQuery = '';
    local.skillMatchRange = null;
    local.skillManagerOpen = false;
    local.editingSkillDraft = null;
    rerenderSelf();
    if (focus) focusComposerInput();
  }

  function setSharedQuote({ appLabel = '', author = '', snippet = '', note = '', focus = true, clearSkill = false } = {}) {
    const cleanApp = String(appLabel || '').replace(/[\r\n]+/g, ' ').trim() || '分享';
    const cleanAuthor = String(author || '').replace(/[\r\n]+/g, ' ').trim();
    const header = cleanAuthor ? `转发自 ${cleanApp} · ${cleanAuthor}` : `转发自 ${cleanApp}`;
    const body = String(snippet ?? '')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.replace(/^>\s?/, '').trim())
      .filter(Boolean)
      .join('\n');
    local.attachedQuote = {
      header,
      appLabel: cleanApp,
      author: cleanAuthor,
      body,
    };
    local.draft = String(note ?? '');
    if (clearSkill) local.activeSkillId = '';
    local.drawerOpen = false;
    local.modePopoverOpen = false;
    local.skillMenuOpen = false;
    local.skillMenuSource = '';
    local.skillQuery = '';
    local.skillMatchRange = null;
    local.skillManagerOpen = false;
    local.editingSkillDraft = null;
    rerenderSelf();
    if (focus) focusComposerInput();
  }
  function resolveBrand(vm) {
    const raw = str(vm?.desktop?.aiBrand || vm?.prefs?.desktop?.aiBrand || vm?.aiBrand, 'chatgpt')
      .trim()
      .toLowerCase();
    return raw === 'gemini' ? 'gemini' : 'chatgpt';
  }

  function buildBrandLogo(doc, brand, size = 18) {
    const iconDataUrl =
      NATIVE_APP_ICONS && typeof NATIVE_APP_ICONS[brand] === 'string' ? NATIVE_APP_ICONS[brand] : '';
    if (iconDataUrl.startsWith('data:image/')) {
      const img = makeEl(doc, 'img', 'st-cp-ai-brand-img');
      img.setAttribute('src', iconDataUrl);
      img.setAttribute('alt', brand === 'gemini' ? 'Gemini' : 'ChatGPT');
      img.setAttribute('width', String(size));
      img.setAttribute('height', String(size));
      img.setAttribute('draggable', 'false');
      return img;
    }
    return createSvgIcon(
      doc,
      brand === 'gemini' ? 'geminiLogo' : 'chatgptLogo',
      size,
      brand === 'gemini' ? 0 : 1.75
    );
  }

  function buildWelcomeEmblem(doc, brand) {
    const hasNative =
      Boolean(NATIVE_APP_ICONS && typeof NATIVE_APP_ICONS[brand] === 'string' && NATIVE_APP_ICONS[brand].startsWith('data:image/'));
    const emblem = makeEl(
      doc,
      'div',
      `st-cp-ai-hero-emblem${hasNative ? ' has-native-img' : ''}`
    );
    emblem.appendChild(buildBrandLogo(doc, brand, hasNative ? 56 : 26));
    return emblem;
  }

  function formatAiThreadTranscript(thread, { brandLabel = 'ChatGPT', userName = '我' } = {}) {
    const speakerUser = str(userName).trim() || '我';
    const msgs = Array.isArray(thread?.messages) ? thread.messages : [];
    const blocks = [];
    for (const m of msgs) {
      const raw = str(m && m.content).trim();
      const imgCount = Array.isArray(m?.images) ? m.images.length : 0;
      if (!raw && imgCount === 0) continue;
      if (m.role === 'user') {
        const imgTag = imgCount > 0 ? `[附图 ×${imgCount}] ` : '';
        const cleanRaw = raw === '[发送了图片]' ? '' : raw;
        const parsed = splitLeadingForwardedQuote(cleanRaw);
        if (parsed.quote) {
          const qLine = parsed.quote.body
            ? `「${parsed.quote.header}：${parsed.quote.body}」`
            : `「${parsed.quote.header}」`;
          const rest = parsed.restText.trim();
          blocks.push(`${speakerUser}：${imgTag}${rest ? `${qLine} ${rest}` : qLine}`);
        } else {
          blocks.push(`${speakerUser}：${imgTag}${cleanRaw}`.trim());
        }
      } else {
        blocks.push(`${brandLabel}：${raw}`);
      }
    }
    return blocks.join('\n\n');
  }

  function shareWholeAiThread(activeThread, { brandLabel = 'ChatGPT', userName = '我' } = {}) {
    if (!activeThread || !Array.isArray(activeThread.messages) || activeThread.messages.length === 0) return;
    const transcript = formatAiThreadTranscript(activeThread, { brandLabel, userName });
    if (!transcript) return;
    const modeSuffix = activeThread.mode === 'meta' ? ' · Meta' : '';
    emit('onOpenShareToIMessage', {
      appId: 'ai',
      appLabel: brandLabel,
      itemId: str(activeThread.id),
      author: `${brandLabel}${modeSuffix} 对话记录（${activeThread.messages.length}条）`,
      snippet: transcript,
    });
  }

  function buildTopbar(doc, { brand, activeMode, activeThread, isGenerating, userName }) {
    const brandLabel = brand === 'gemini' ? 'Gemini' : 'ChatGPT';
    const bar = makeEl(doc, 'header', 'st-cp-ai-topbar');

    const left = makeEl(doc, 'div', 'st-cp-ai-topbar-left');
    const backBtn = makeEl(doc, 'button', 'st-cp-ai-iconbtn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回桌面');
    backBtn.title = '返回桌面';
    backBtn.appendChild(createSvgIcon(doc, 'back', 18, 2.1));
    backBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onSwitchScreen', 'home');
    });
    left.appendChild(backBtn);

    const drawerBtn = makeEl(doc, 'button', 'st-cp-ai-iconbtn');
    drawerBtn.type = 'button';
    drawerBtn.setAttribute('aria-label', '历史会话');
    drawerBtn.title = '历史会话';
    drawerBtn.appendChild(createSvgIcon(doc, 'sidebar', 17, 1.9));
    drawerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      local.modePopoverOpen = false;
      local.skillMenuOpen = false;
      local.drawerOpen = !local.drawerOpen;
      rerenderSelf();
    });
    left.appendChild(drawerBtn);
    bar.appendChild(left);

    const brandPill = makeEl(doc, 'button', 'st-cp-ai-brand-pill');
    brandPill.type = 'button';
    brandPill.setAttribute('aria-label', '切换对话模式');
    brandPill.setAttribute('aria-expanded', local.modePopoverOpen ? 'true' : 'false');
    brandPill.title = '切换 User 陪聊 / Meta 人设模式';
    brandPill.appendChild(makeEl(doc, 'span', 'st-cp-ai-brand-name', brandLabel));
    brandPill.appendChild(
      makeEl(
        doc,
        'span',
        `st-cp-ai-mode-tag${activeMode === 'meta' ? ' is-meta' : ''}`,
        activeMode === 'meta' ? 'Meta' : 'User'
      )
    );
    const chev = makeEl(doc, 'span', 'st-cp-ai-chevron');
    chev.appendChild(createSvgIcon(doc, 'chevronDown', 14, 2.1));
    brandPill.appendChild(chev);
    brandPill.addEventListener('click', (e) => {
      e.stopPropagation();
      local.drawerOpen = false;
      local.skillMenuOpen = false;
      local.modePopoverOpen = !local.modePopoverOpen;
      rerenderSelf();
    });
    bar.appendChild(brandPill);

    const right = makeEl(doc, 'div', 'st-cp-ai-topbar-right');
    if (activeThread && Array.isArray(activeThread.messages) && activeThread.messages.length > 0) {
      const shareThreadTopBtn = makeEl(doc, 'button', 'st-cp-ai-iconbtn');
      shareThreadTopBtn.type = 'button';
      shareThreadTopBtn.setAttribute('aria-label', '转发整段 AI 对话到信息');
      shareThreadTopBtn.title = '转发整段对话（含提问与回答）到信息';
      shareThreadTopBtn.appendChild(createSvgIcon(doc, 'shareForward', 16.5, 1.9));
      shareThreadTopBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        local.drawerOpen = false;
        local.modePopoverOpen = false;
        local.skillMenuOpen = false;
        shareWholeAiThread(activeThread, { brandLabel, userName });
      });
      right.appendChild(shareThreadTopBtn);
    }

    const newBtn = makeEl(doc, 'button', 'st-cp-ai-iconbtn');
    newBtn.type = 'button';
    newBtn.disabled = isGenerating;
    newBtn.setAttribute('aria-label', '新建对话');
    newBtn.title = '新建对话';
    newBtn.appendChild(createSvgIcon(doc, 'plus', 18, 2));
    newBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      local.drawerOpen = false;
      local.modePopoverOpen = false;
      local.skillMenuOpen = false;
      emit('onNewAiThread', { mode: activeMode });
    });
    right.appendChild(newBtn);

    const closeBtn = makeEl(doc, 'button', 'st-cp-ai-iconbtn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '收起手机');
    closeBtn.title = '收起手机';
    closeBtn.appendChild(createSvgIcon(doc, 'close', 16, 2));
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onToggleOpen', false);
    });
    right.appendChild(closeBtn);

    bar.appendChild(right);
    return bar;
  }

  function buildWelcomeView(doc, { brand, activeMode, charName }) {
    const wrap = makeEl(doc, 'div', 'st-cp-ai-welcome');
    wrap.appendChild(buildWelcomeEmblem(doc, brand));

    wrap.appendChild(makeEl(doc, 'h2', 'st-cp-ai-welcome-title', '有什么可以帮你的？'));
    wrap.appendChild(
      makeEl(
        doc,
        'div',
        'st-cp-ai-welcome-sub',
        activeMode === 'meta'
          ? '戏外创作者视角 · 结合剧情聊走向，或一键打磨可复制的 User 人设'
          : '作为你手机里装的随身 AI 助手 · 自由陪聊、回消息出主意、写日常文案'
      )
    );

    const modeSeg = makeEl(doc, 'div', 'st-cp-ai-mode-switch-inline');
    modeSeg.setAttribute('role', 'group');
    modeSeg.setAttribute('aria-label', 'AI 助手模式');
    for (const [m, label] of [
      ['user', 'A · 作为 User 聊'],
      ['meta', 'B · Meta / 人设'],
    ]) {
      const btn = makeEl(
        doc,
        'button',
        `st-cp-ai-mode-seg-btn${activeMode === m ? ' is-active' : ''}`,
        label
      );
      btn.type = 'button';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (activeMode !== m) {
          emit('onSetAiMode', { mode: m });
        }
      });
      modeSeg.appendChild(btn);
    }
    wrap.appendChild(modeSeg);

    const hostLabel = str(charName).trim() || 'TA';
    const suggestions =
      activeMode === 'meta'
        ? [
            `结合当前上下文，帮我写一段和${hostLabel}对手戏张力拉满的 User 人设`,
            `从创作者视角分析一下${hostLabel}目前对我的真实态度与潜台词`,
            '给我 3 个自然不落俗套的下一步剧情互动灵感',
          ]
        : [
            '帮我想两条既体面又带点暧昧拉扯感的回复消息',
            '深夜睡不着，陪我随便聊聊今天发生的事',
            '帮我润色一条适合发在朋友圈或 X 的松弛感短文案',
          ];

    const promptList = makeEl(doc, 'div', 'st-cp-ai-prompts');
    suggestions.forEach((promptText) => {
      const chip = makeEl(doc, 'button', 'st-cp-ai-prompt-chip');
      chip.type = 'button';
      chip.appendChild(makeEl(doc, 'span', 'st-cp-ai-prompt-text', promptText));
      const arrow = makeEl(doc, 'span', 'st-cp-ai-prompt-arrow');
      arrow.appendChild(createSvgIcon(doc, 'arrowUpRight', 13.5, 1.9));
      chip.appendChild(arrow);
      chip.addEventListener('click', () => {
        local.draft = promptText;
        rerenderSelf();
      });
      promptList.appendChild(chip);
    });
    wrap.appendChild(promptList);

    return wrap;
  }

  function buildMessageStream(doc, { brand, activeThread, isGenerating, generatingLabel, userName }) {
    const brandLabel = brand === 'gemini' ? 'Gemini' : 'ChatGPT';
    const stream = makeEl(doc, 'div', 'st-cp-ai-stream');
    const messages = activeThread?.messages || [];

    let lastAssistantIdx = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') {
        lastAssistantIdx = i;
        break;
      }
    }

    messages.forEach((msg, idx) => {
      if (msg.role === 'user') {
        const row = makeEl(doc, 'article', 'st-cp-ai-msg st-cp-ai-msg--user');
        row.dataset.msgId = msg.id;
        const msgImages = Array.isArray(msg.images) ? msg.images.map(sanitizeAiImageUrl).filter(Boolean) : [];
        if (msgImages.length > 0) {
          const imgGrid = makeEl(
            doc,
            'div',
            `st-cp-ai-msg-images${msgImages.length > 1 ? ' is-multi' : ''}`
          );
          msgImages.forEach((imgSrc, imgIdx) => {
            const imgWrap = makeEl(doc, 'div', 'st-cp-ai-msg-img-card');
            const imgEl = makeEl(doc, 'img', 'st-cp-ai-msg-img');
            imgEl.setAttribute('src', imgSrc);
            imgEl.setAttribute('alt', `附图 ${imgIdx + 1}`);
            imgEl.setAttribute('loading', 'lazy');
            imgWrap.appendChild(imgEl);
            imgGrid.appendChild(imgWrap);
          });
          row.appendChild(imgGrid);
        }
        const displayContent = (msgImages.length > 0 && msg.content === '[发送了图片]') ? '' : msg.content;
        if (displayContent) {
          const parsed = splitLeadingForwardedQuote(displayContent);
          if (parsed.quote) {
            const quoteCard = makeEl(doc, 'div', 'st-cp-ai-msg-quote-card');
            quoteCard.appendChild(makeEl(doc, 'div', 'st-cp-ai-msg-quote-badge', parsed.quote.header));
            if (parsed.quote.body) {
              quoteCard.appendChild(makeEl(doc, 'div', 'st-cp-ai-msg-quote-body', parsed.quote.body));
            }
            row.appendChild(quoteCard);
            const cleanRest = parsed.restText.trim();
            if (cleanRest) {
              row.appendChild(makeEl(doc, 'div', 'st-cp-ai-user-bubble', cleanRest));
            }
          } else {
            row.appendChild(makeEl(doc, 'div', 'st-cp-ai-user-bubble', displayContent));
          }
        }
        stream.appendChild(row);
        return;
      }

      const row = makeEl(doc, 'article', 'st-cp-ai-msg st-cp-ai-msg--assistant');
      row.dataset.msgId = msg.id;

      const head = makeEl(doc, 'div', 'st-cp-ai-assistant-head');
      const badge = makeEl(doc, 'span', 'st-cp-ai-mini-badge');
      badge.appendChild(buildBrandLogo(doc, brand, 20));
      head.appendChild(badge);
      head.appendChild(makeEl(doc, 'span', 'st-cp-ai-assistant-name', brandLabel));
      if (activeThread?.mode === 'meta') {
        head.appendChild(makeEl(doc, 'span', 'st-cp-ai-mode-tag is-meta', 'Meta'));
      }
      row.appendChild(head);

      row.appendChild(
        buildSafeStructuredProse(doc, msg.content, (snippet) => handleCopyText(snippet, msg.id))
      );

      const actions = makeEl(doc, 'div', 'st-cp-ai-msg-actions');
      const isCopied = local.copiedMsgId === msg.id;
      const copyBtn = makeEl(doc, 'button', 'st-cp-ai-act-btn');
      copyBtn.type = 'button';
      copyBtn.setAttribute('aria-label', '复制回复');
      copyBtn.appendChild(createSvgIcon(doc, isCopied ? 'check' : 'copy', 13.5, 2));
      copyBtn.appendChild(makeEl(doc, 'span', '', isCopied ? '已复制' : '复制'));
      copyBtn.addEventListener('click', () => handleCopyText(msg.content, msg.id));
      actions.appendChild(copyBtn);

      const shareReplyBtn = makeEl(doc, 'button', 'st-cp-ai-act-btn');
      shareReplyBtn.type = 'button';
      shareReplyBtn.setAttribute('aria-label', '转发此条回答到信息');
      shareReplyBtn.title = '转发此条 AI 回答到信息';
      shareReplyBtn.appendChild(createSvgIcon(doc, 'shareForward', 13.5, 1.95));
      shareReplyBtn.appendChild(makeEl(doc, 'span', '', '转发回答'));
      shareReplyBtn.addEventListener('click', () => {
        const modeSuffix = activeThread?.mode === 'meta' ? ' · Meta' : '';
        emit('onOpenShareToIMessage', {
          appId: 'ai',
          appLabel: brandLabel,
          itemId: str(activeThread?.id),
          author: `${brandLabel}${modeSuffix} 回复`,
          snippet: str(msg.content).trim(),
        });
      });
      actions.appendChild(shareReplyBtn);

      if (idx === lastAssistantIdx && activeThread && messages.length > 0) {
        const shareThreadBtn = makeEl(doc, 'button', 'st-cp-ai-act-btn');
        shareThreadBtn.type = 'button';
        shareThreadBtn.setAttribute('aria-label', '转发整段对话到信息');
        shareThreadBtn.title = '转发包含提问与回答的整段 AI 对话到信息';
        shareThreadBtn.appendChild(createSvgIcon(doc, 'chatBubble', 13, 1.95));
        shareThreadBtn.appendChild(makeEl(doc, 'span', '', '转发整段对话'));
        shareThreadBtn.addEventListener('click', () => {
          shareWholeAiThread(activeThread, { brandLabel, userName });
        });
        actions.appendChild(shareThreadBtn);
      }

      if (idx === lastAssistantIdx && activeThread) {
        const regenBtn = makeEl(
          doc,
          'button',
          `st-cp-ai-act-btn${isGenerating ? ' is-spinning' : ''}`
        );
        regenBtn.type = 'button';
        regenBtn.disabled = isGenerating;
        regenBtn.setAttribute('aria-label', '重新生成');
        regenBtn.title = '重新生成此条回复';
        regenBtn.appendChild(createSvgIcon(doc, 'refresh', 13.5, 2));
        regenBtn.appendChild(makeEl(doc, 'span', '', '重新生成'));
        regenBtn.addEventListener('click', () => {
          emit('onRegenerateAiMessage', {
            threadId: activeThread.id,
            includeContext: local.includeContext,
          });
        });
        actions.appendChild(regenBtn);
      }

      row.appendChild(actions);
      stream.appendChild(row);
    });

    if (isGenerating) {
      const thinking = makeEl(doc, 'div', 'st-cp-ai-msg st-cp-ai-msg--assistant');
      const head = makeEl(doc, 'div', 'st-cp-ai-assistant-head');
      const badge = makeEl(doc, 'span', 'st-cp-ai-mini-badge');
      badge.appendChild(buildBrandLogo(doc, brand, 20));
      head.appendChild(badge);
      head.appendChild(makeEl(doc, 'span', 'st-cp-ai-assistant-name', brandLabel));
      thinking.appendChild(head);

      const dotsWrap = makeEl(doc, 'div', 'st-cp-ai-thinking-row');
      const dots = makeEl(doc, 'span', 'st-cp-ai-thinking-dots');
      dots.appendChild(makeEl(doc, 'span', 'st-cp-ai-thinking-dot'));
      dots.appendChild(makeEl(doc, 'span', 'st-cp-ai-thinking-dot'));
      dots.appendChild(makeEl(doc, 'span', 'st-cp-ai-thinking-dot'));
      dotsWrap.appendChild(dots);
      dotsWrap.appendChild(
        makeEl(doc, 'span', '', str(generatingLabel).trim() || '正在思考…')
      );
      thinking.appendChild(dotsWrap);
      stream.appendChild(thinking);
    }

    return stream;
  }

  function buildFooterComposer(doc, { vm, brand, activeMode, activeThread, isGenerating }) {
    const brandLabel = brand === 'gemini' ? 'Gemini' : 'ChatGPT';
    const skillsList = resolveSkillsList(vm);
    const activeSkill =
      (local.activeSkillId && skillsList.find((s) => s.id === local.activeSkillId)) || null;

    const footer = makeEl(doc, 'footer', 'st-cp-ai-footer');

    const skillMenuHost = makeEl(doc, 'div', 'st-cp-ai-skill-menu-host');
    skillMenuHost.hidden = true;
    footer.appendChild(skillMenuHost);

    const form = makeEl(doc, 'form', 'st-cp-ai-composer-box');

    if (local.attachedImages.length > 0) {
      const strip = makeEl(doc, 'div', 'st-cp-ai-compose-images');
      local.attachedImages.forEach((imgUrl, idx) => {
        const thumbCard = makeEl(doc, 'div', 'st-cp-ai-compose-img-item');
        const thumbImg = makeEl(doc, 'img', 'st-cp-ai-compose-img-thumb');
        thumbImg.setAttribute('src', imgUrl);
        thumbImg.setAttribute('alt', `待发送图片 ${idx + 1}`);
        thumbCard.appendChild(thumbImg);

        const rmBtn = makeEl(doc, 'button', 'st-cp-ai-compose-img-remove', '×');
        rmBtn.type = 'button';
        rmBtn.setAttribute('aria-label', `移除图片 ${idx + 1}`);
        rmBtn.setAttribute('data-ai-action', `remove-image-${idx}`);
        rmBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          local.attachedImages.splice(idx, 1);
          rerenderSelf();
        });
        thumbCard.appendChild(rmBtn);
        strip.appendChild(thumbCard);
      });
      form.appendChild(strip);
    }

    if (local.attachedQuote) {
      const q = local.attachedQuote;
      const quoteCard = makeEl(doc, 'div', 'st-cp-ai-compose-quote');
      const quoteHead = makeEl(doc, 'div', 'st-cp-ai-compose-quote-head');
      quoteHead.appendChild(makeEl(doc, 'span', 'st-cp-ai-compose-quote-source', q.header));

      const removeQuoteBtn = makeEl(doc, 'button', 'st-cp-ai-compose-quote-close', '×');
      removeQuoteBtn.type = 'button';
      removeQuoteBtn.setAttribute('aria-label', '移除引用卡片');
      removeQuoteBtn.title = '移除引用卡片';
      removeQuoteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        local.attachedQuote = null;
        rerenderSelf();
      });
      quoteHead.appendChild(removeQuoteBtn);
      quoteCard.appendChild(quoteHead);

      if (q.body) {
        quoteCard.appendChild(makeEl(doc, 'div', 'st-cp-ai-compose-quote-body', q.body));
      }
      form.appendChild(quoteCard);
    }

    if (activeSkill) {
      const activePillRow = makeEl(doc, 'div', 'st-cp-ai-active-skill-row');
      const activePill = makeEl(
        doc,
        'div',
        `st-cp-ai-active-skill${activeSkill.modeHint === 'meta' ? ' is-meta' : ''}`
      );
      activePill.dataset.skillId = activeSkill.id;
      activePill.appendChild(makeEl(doc, 'span', 'st-cp-ai-active-skill-icon', '✦'));
      activePill.appendChild(makeEl(doc, 'span', 'st-cp-ai-active-skill-name', activeSkill.trigger));
      activePill.appendChild(makeEl(doc, 'span', 'st-cp-ai-active-skill-badge', activeSkill.badge));

      const clearBtn = makeEl(doc, 'button', 'st-cp-ai-active-skill-clear', '×');
      clearBtn.type = 'button';
      clearBtn.setAttribute('aria-label', `移除技能 ${activeSkill.trigger}`);
      clearBtn.title = '移除已选技能';
      clearBtn.addEventListener('click', () => {
        local.activeSkillId = '';
        rerenderSelf();
      });
      activePill.appendChild(clearBtn);
      activePillRow.appendChild(activePill);
      form.appendChild(activePillRow);
    }

    const textarea = makeEl(doc, 'textarea', 'st-cp-ai-input');
    textarea.rows = 1;
    textarea.placeholder = activeSkill
      ? activeSkill.placeholder
      : activeMode === 'meta'
        ? `向 ${brandLabel} 提问剧情灵感或生成 User 人设…`
        : `发消息给 ${brandLabel}…`;
    textarea.value = local.draft;
    textarea.setAttribute('aria-label', '发送给 AI 助手');
    textarea.setAttribute('data-ai-focus', 'composer-input');

    const hasSendableContent = () =>
      Boolean(activeSkill) ||
      Boolean(local.attachedQuote) ||
      local.attachedImages.length > 0 ||
      Boolean(String(local.draft || textarea.value || '').trim());

    const MAX_COMPOSER_HEIGHT = 96;
    const syncHeightAndSendState = (sendBtnEl) => {
      if (textarea.style && typeof textarea.scrollHeight === 'number' && textarea.scrollHeight > 0) {
        textarea.style.height = 'auto';
        const nextHeight = Math.min(MAX_COMPOSER_HEIGHT, Math.max(22, textarea.scrollHeight));
        textarea.style.height = `${nextHeight}px`;
        textarea.style.overflowY = textarea.scrollHeight > MAX_COMPOSER_HEIGHT ? 'auto' : 'hidden';
      }
      if (sendBtnEl) {
        sendBtnEl.disabled = isGenerating || !hasSendableContent();
      }
    };

    const tools = makeEl(doc, 'div', 'st-cp-ai-composer-tools');
    const toolsLeft = makeEl(doc, 'div', 'st-cp-ai-composer-tools-left');

    const isMetaMode = activeMode === 'meta';
    const ctxChipOnLabel = isMetaMode ? '带入全局上下文' : '带入 User 人设';
    const ctxChipOffLabel = isMetaMode ? '不带上下文' : '不带 User 人设';
    const ctxChipTooltip = isMetaMode
      ? '开启后提供角色卡、双世界书、四模式长期记忆、近期正文切片与手机动态摘要'
      : '开启后 AI 知晓你的 User 个人身份与日常背景；关闭则本轮不带入个人人设（对话记录仍保存在当前会话中，如需全新上下文请点右上角新建对话）';

    const ctxChip = makeEl(
      doc,
      'button',
      `st-cp-ai-ctx-chip${local.includeContext ? ' is-on' : ''}`
    );
    ctxChip.type = 'button';
    ctxChip.setAttribute('aria-pressed', local.includeContext ? 'true' : 'false');
    ctxChip.setAttribute('aria-label', ctxChipOnLabel);
    ctxChip.title = ctxChipTooltip;
    ctxChip.appendChild(createSvgIcon(doc, 'paperclip', 12.5, 2));
    ctxChip.appendChild(
      makeEl(doc, 'span', '', local.includeContext ? ctxChipOnLabel : ctxChipOffLabel)
    );
    ctxChip.addEventListener('click', () => {
      local.includeContext = !local.includeContext;
      rerenderSelf();
    });
    toolsLeft.appendChild(ctxChip);

    const skillTriggerBtn = makeEl(
      doc,
      'button',
      `st-cp-ai-skill-trigger-btn${local.skillMenuOpen || activeSkill ? ' is-on' : ''}`
    );
    skillTriggerBtn.type = 'button';
    skillTriggerBtn.setAttribute('aria-label', '内置技能菜单');
    skillTriggerBtn.setAttribute('aria-expanded', local.skillMenuOpen ? 'true' : 'false');
    skillTriggerBtn.title = '选择结构化输出技能（也可以在输入框键入 @ 唤起）';
    skillTriggerBtn.appendChild(makeEl(doc, 'span', '', '@ 技能'));
    toolsLeft.appendChild(skillTriggerBtn);

    const imgFileInput = doc.createElement('input');
    imgFileInput.type = 'file';
    imgFileInput.setAttribute('type', 'file');
    imgFileInput.accept = 'image/*';
    imgFileInput.setAttribute('accept', 'image/*');
    imgFileInput.multiple = true;
    imgFileInput.setAttribute('multiple', 'multiple');
    imgFileInput.className = 'st-cp-sr-only';
    imgFileInput.tabIndex = -1;
    imgFileInput.setAttribute('data-ai-input', 'pick-image');
    imgFileInput.addEventListener('change', () => {
      const chosen = Array.from(imgFileInput.files || []);
      imgFileInput.value = '';
      if (chosen.length > 0) {
        void attachAiImageFiles(chosen, '添加');
      }
    });
    toolsLeft.appendChild(imgFileInput);

    const imgPickBtn = makeEl(
      doc,
      'button',
      `st-cp-ai-img-trigger-btn${local.attachedImages.length > 0 ? ' is-on' : ''}`
    );
    imgPickBtn.type = 'button';
    imgPickBtn.disabled = isGenerating || local.uploadingImage;
    imgPickBtn.setAttribute('aria-label', '上传或粘贴识图图片');
    imgPickBtn.setAttribute('data-ai-action', 'pick-image');
    imgPickBtn.title = '上传图片发给 AI 识图（也支持在输入框直接 Ctrl+V 粘贴截图或相册净图）';
    imgPickBtn.appendChild(createSvgIcon(doc, 'photo', 13, 1.9));
    imgPickBtn.appendChild(
      makeEl(
        doc,
        'span',
        '',
        local.uploadingImage
          ? '读图中…'
          : (local.attachedImages.length > 0 ? `图片 ${local.attachedImages.length}` : '图片')
      )
    );
    imgPickBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isGenerating && !local.uploadingImage) {
        imgFileInput.click();
      }
    });
    toolsLeft.appendChild(imgPickBtn);

    tools.appendChild(toolsLeft);

    const sendBtn = makeEl(doc, 'button', 'st-cp-ai-send-btn');
    sendBtn.type = 'submit';
    sendBtn.disabled = isGenerating || !hasSendableContent();
    sendBtn.setAttribute('aria-label', '发送消息');
    sendBtn.title = '发送（回车换行，Ctrl/⌘+Enter 快捷发送）';
    sendBtn.appendChild(createSvgIcon(doc, 'arrowUp', 16, 2.3));
    tools.appendChild(sendBtn);

    function getVisibleSkills() {
      if (!local.skillMenuOpen) return [];
      return filterAiSkills(skillsList, local.skillMenuSource === 'button' ? '' : local.skillQuery);
    }

    function syncTriggerBtnState() {
      const on = Boolean(local.skillMenuOpen || activeSkill);
      if (on) skillTriggerBtn.classList.add('is-on');
      else skillTriggerBtn.classList.remove('is-on');
      skillTriggerBtn.setAttribute('aria-expanded', local.skillMenuOpen ? 'true' : 'false');
    }

    function closeSkillMenuInPlace() {
      local.skillMenuOpen = false;
      local.skillMenuSource = '';
      local.skillQuery = '';
      local.skillHighlightIdx = 0;
      local.skillMatchRange = null;
      syncSkillMenuDom();
    }

    function focusComposerInputAfterRender() {
      if (!rootEl) return;
      const findInput = (node) => {
        if (
          typeof node.getAttribute === 'function' &&
          node.getAttribute('data-ai-focus') === 'composer-input'
        ) {
          return node;
        }
        for (const c of node.children || []) {
          const hit = findInput(c);
          if (hit) return hit;
        }
        return null;
      };
      const nextInput = findInput(rootEl);
      if (nextInput && typeof nextInput.focus === 'function') {
        try {
          nextInput.focus();
        } catch {
          // Ignore synthetic DOM focus limitations.
        }
      }
    }

    function applySkillSelection(skill) {
      if (!skill) return;
      let nextDraft = String(local.draft ?? textarea.value ?? '');
      if (
        local.skillMatchRange &&
        typeof local.skillMatchRange.start === 'number' &&
        typeof local.skillMatchRange.end === 'number'
      ) {
        const { start, end } = local.skillMatchRange;
        const head = nextDraft.slice(0, start);
        const tail = nextDraft.slice(end);
        nextDraft = `${head}${tail}`.replace(/^[ \t]+/, '');
      }
      local.draft = nextDraft;
      local.activeSkillId = skill.id;
      local.skillMenuOpen = false;
      local.skillMenuSource = '';
      local.skillQuery = '';
      local.skillHighlightIdx = 0;
      local.skillMatchRange = null;
      rerenderSelf();
      focusComposerInputAfterRender();
    }

    function syncSkillMenuDom() {
      const items = getVisibleSkills();
      const allowEmptyButtonMenu = local.skillMenuOpen && local.skillMenuSource === 'button';
      if (!local.skillMenuOpen || (items.length === 0 && !allowEmptyButtonMenu)) {
        skillMenuHost.hidden = true;
        skillMenuHost.replaceChildren();
        syncTriggerBtnState();
        return;
      }
      if (items.length > 0 && (local.skillHighlightIdx < 0 || local.skillHighlightIdx >= items.length)) {
        local.skillHighlightIdx = 0;
      }

      const menu = makeEl(doc, 'div', 'st-cp-ai-skill-menu');
      menu.setAttribute('role', 'listbox');
      menu.setAttribute('aria-label', 'AI 助手技能菜单');

      const head = makeEl(doc, 'div', 'st-cp-ai-skill-menu-head');
      head.appendChild(makeEl(doc, 'span', 'st-cp-ai-skill-menu-title', `技能 (${skillsList.length})`));
      const manageBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-entry', '管理 / 导入 JSON');
      manageBtn.type = 'button';
      manageBtn.setAttribute('aria-label', '管理与导入自定义技能');
      manageBtn.addEventListener('mousedown', (e) => e.preventDefault());
      manageBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        local.skillMenuOpen = false;
        local.skillMenuSource = '';
        local.skillManagerOpen = true;
        local.editingSkillDraft = null;
        local.skillManagerStatus = null;
        rerenderSelf();
      });
      head.appendChild(manageBtn);
      menu.appendChild(head);

      const listEl = makeEl(doc, 'div', 'st-cp-ai-skill-list');
      if (items.length === 0) {
        listEl.appendChild(
          makeEl(doc, 'div', 'st-cp-ai-drawer-empty', '暂无技能，点右上角「管理 / 导入 JSON」可新建或恢复默认')
        );
      }
      items.forEach((skill, idx) => {
        const isHighlighted = idx === local.skillHighlightIdx;
        const isSelected = local.activeSkillId === skill.id;
        const itemBtn = makeEl(
          doc,
          'button',
          `st-cp-ai-skill-item${isHighlighted ? ' is-active' : ''}${isSelected ? ' is-selected' : ''}`
        );
        itemBtn.type = 'button';
        itemBtn.dataset.skillId = skill.id;
        itemBtn.setAttribute('role', 'option');
        itemBtn.setAttribute('aria-selected', isHighlighted ? 'true' : 'false');

        const topLine = makeEl(doc, 'div', 'st-cp-ai-skill-item-top');
        topLine.appendChild(makeEl(doc, 'span', 'st-cp-ai-skill-trigger', skill.trigger));
        topLine.appendChild(
          makeEl(
            doc,
            'span',
            `st-cp-ai-skill-badge${skill.modeHint === 'meta' ? ' is-meta' : ''}`,
            skill.badge
          )
        );
        itemBtn.appendChild(topLine);
        itemBtn.appendChild(makeEl(doc, 'div', 'st-cp-ai-skill-desc', skill.desc));

        itemBtn.addEventListener('mousedown', (e) => {
          e.preventDefault();
        });
        itemBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          applySkillSelection(skill);
        });
        listEl.appendChild(itemBtn);
      });
      menu.appendChild(listEl);

      skillMenuHost.hidden = false;
      skillMenuHost.replaceChildren(menu);
      syncTriggerBtnState();
    }

    skillTriggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (local.skillMenuOpen) {
        closeSkillMenuInPlace();
      } else {
        local.skillMenuOpen = true;
        local.skillMenuSource = 'button';
        local.skillQuery = '';
        local.skillHighlightIdx = 0;
        local.skillMatchRange = null;
        syncSkillMenuDom();
      }
      if (typeof textarea.focus === 'function') {
        try {
          textarea.focus();
        } catch {
          // Ignore synthetic DOM focus limitations.
        }
      }
    });

    textarea.addEventListener('input', () => {
      local.draft = textarea.value;
      const caret =
        typeof textarea.selectionStart === 'number'
          ? textarea.selectionStart
          : textarea.value.length;
      const hit = findAtSkillTrigger(textarea.value, caret);
      if (hit) {
        const matches = filterAiSkills(skillsList, hit.query);
        if (matches.length > 0) {
          local.skillMenuOpen = true;
          local.skillMenuSource = 'typing';
          if (local.skillQuery !== hit.query) {
            local.skillHighlightIdx = 0;
          }
          local.skillQuery = hit.query;
          local.skillMatchRange = { start: hit.start, end: hit.end };
        } else {
          local.skillMenuOpen = false;
          local.skillMenuSource = '';
          local.skillQuery = '';
          local.skillMatchRange = null;
        }
      } else if (local.skillMenuSource === 'typing') {
        local.skillMenuOpen = false;
        local.skillMenuSource = '';
        local.skillQuery = '';
        local.skillMatchRange = null;
      }
      syncSkillMenuDom();
      syncHeightAndSendState(sendBtn);
    });

    textarea.addEventListener('paste', (e) => {
      const items = e?.clipboardData?.items;
      if (!items) return;
      const imageFiles = [];
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        if (it && typeof it.type === 'string' && it.type.startsWith('image/') && typeof it.getAsFile === 'function') {
          const f = it.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        void attachAiImageFiles(imageFiles, '粘贴');
      }
    });

    textarea.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const visibleSkills = getVisibleSkills();
      if (local.skillMenuOpen && visibleSkills.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          local.skillHighlightIdx = (local.skillHighlightIdx + 1) % visibleSkills.length;
          syncSkillMenuDom();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          local.skillHighlightIdx =
            (local.skillHighlightIdx - 1 + visibleSkills.length) % visibleSkills.length;
          syncSkillMenuDom();
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          const chosen = visibleSkills[local.skillHighlightIdx] || visibleSkills[0];
          if (chosen) applySkillSelection(chosen);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closeSkillMenuInPlace();
          return;
        }
      }
      // 仅在按下 Ctrl+Enter / Cmd+Enter 时快捷发送；普通 Enter 与 Shift+Enter 一律保持换行
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.altKey) {
        e.preventDefault();
        if (!isGenerating && hasSendableContent()) {
          submitDraft();
        }
      }
    });

    function submitDraft() {
      if (isGenerating || local.uploadingImage) return;
      const extraText = String(local.draft || textarea.value || '').trim();
      const attachedQuote = local.attachedQuote;
      const outgoingImages = local.attachedImages.slice(0, MAX_AI_IMAGES_PER_MESSAGE);
      if (!activeSkill && !attachedQuote && outgoingImages.length === 0 && !extraText) return;

      let finalText = extraText;
      let resolvedSkillId = '';
      if (activeSkill) {
        resolvedSkillId = activeSkill.id;
        if (!extraText) {
          finalText = activeSkill.trigger;
        } else if (extraText.startsWith(activeSkill.trigger)) {
          finalText = extraText;
        } else {
          finalText = `${activeSkill.trigger} ${extraText}`;
        }
      } else if (extraText) {
        const detected = detectAiSkillFromText(extraText, '', skillsList);
        if (detected && detected.skill) {
          resolvedSkillId = detected.skill.id;
        }
      }

      if (attachedQuote) {
        const quoteMarkdown = formatForwardedQuoteMarkdown(attachedQuote);
        finalText = finalText ? `${quoteMarkdown}\n\n${finalText}` : quoteMarkdown;
      }

      const snapDraft = extraText;
      const snapQuote = attachedQuote ? { ...attachedQuote } : null;
      const snapImages = outgoingImages.slice();
      const prevThreadId = activeThread ? activeThread.id : '';
      const prevMsgCount = activeThread && Array.isArray(activeThread.messages) ? activeThread.messages.length : 0;
      const reqResetEpoch = resetEpoch;

      local.draft = '';
      local.attachedQuote = null;
      local.attachedImages = [];
      local.activeSkillId = '';
      local.skillMenuOpen = false;
      local.skillMenuSource = '';
      local.skillQuery = '';
      local.skillHighlightIdx = 0;
      local.skillMatchRange = null;

      if (typeof textarea.blur === 'function') {
        try {
          textarea.blur();
        } catch {
          // Ignore synthetic DOM blur limitations.
        }
      }

      const restoreDraftIfUnsent = () => {
        if (resetEpoch !== reqResetEpoch) return;
        const curThreads = Array.isArray(lastVm?.ai?.threads) ? lastVm.ai.threads : [];
        const afterThread = prevThreadId ? curThreads.find((t) => t && t.id === prevThreadId) : null;
        const afterMsgCount = afterThread && Array.isArray(afterThread.messages) ? afterThread.messages.length : 0;
        if (afterMsgCount <= prevMsgCount && !local.draft && !local.attachedQuote && local.attachedImages.length === 0) {
          local.draft = snapDraft;
          local.attachedQuote = snapQuote;
          local.attachedImages = snapImages;
          rerenderSelf();
        }
      };

      const sendFn = lastCallbacks && typeof lastCallbacks.onSendAiMessage === 'function'
        ? lastCallbacks.onSendAiMessage
        : null;
      if (sendFn) {
        try {
          const res = sendFn({
            threadId: prevThreadId,
            mode: activeMode,
            text: finalText,
            images: outgoingImages,
            includeContext: local.includeContext,
            skillId: resolvedSkillId,
          });
          if (res && typeof res.catch === 'function') {
            res.catch((err) => {
              toast(err instanceof Error ? err.message : 'AI 助手操作失败', 'error');
              restoreDraftIfUnsent();
            });
          }
        } catch (err) {
          toast(err instanceof Error ? err.message : 'AI 助手操作失败', 'error');
          restoreDraftIfUnsent();
        }
      }
      rerenderSelf();
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitDraft();
    });

    form.appendChild(textarea);
    form.appendChild(tools);
    footer.appendChild(form);
    syncHeightAndSendState(sendBtn);
    syncSkillMenuDom();

    // Subtle route summary + jump to Wallet AI card
    const routeBar = makeEl(doc, 'div', 'st-cp-ai-route-bar');
    routeBar.appendChild(makeEl(doc, 'span', 'st-cp-ai-route-summary', describeAiRouteSummary(vm)));

    const walletLink = makeEl(doc, 'button', 'st-cp-ai-wallet-link', '去钱包单独设置 ›');
    walletLink.type = 'button';
    walletLink.setAttribute('aria-label', '去钱包单独设置 AI API');
    walletLink.addEventListener('click', () => {
      if (typeof lastCallbacks.onOpenWalletAiApi === 'function') {
        emit('onOpenWalletAiApi', { walletTab: 'ai' });
      } else {
        emit('onSwitchScreen', 'wallet', { walletTab: 'ai' });
      }
    });
    routeBar.appendChild(walletLink);
    footer.appendChild(routeBar);

    return footer;
  }

  function buildModePopover(doc, { state, activeMode, isGenerating }) {
    if (!local.modePopoverOpen) return null;
    const mask = makeEl(doc, 'div', 'st-cp-ai-mode-popover-mask');
    mask.addEventListener('click', () => {
      local.modePopoverOpen = false;
      rerenderSelf();
    });

    const pop = makeEl(doc, 'div', 'st-cp-ai-mode-popover');
    pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', '选择 AI 对话模式');
    pop.addEventListener('click', (e) => e.stopPropagation());
    pop.appendChild(makeEl(doc, 'div', 'st-cp-ai-popover-kicker', '选择对话视角（物理隔离双预设）'));

    const options = [
      {
        mode: 'user',
        icon: 'chatBubble',
        title: 'A · 作为 User 聊',
        desc: '剧内随身 AI 客户端 · 仅知晓世界公共常识与你主动告知/转发的内容',
      },
      {
        mode: 'meta',
        icon: 'sparkle',
        title: 'B · Meta / 人设',
        desc: '戏外联合编剧视角 · 全量调取角色卡、世界书、长期记忆与正文切片',
      },
    ];

    for (const opt of options) {
      const btn = makeEl(
        doc,
        'button',
        `st-cp-ai-mode-option${activeMode === opt.mode ? ' is-active' : ''}`
      );
      btn.type = 'button';
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('aria-checked', activeMode === opt.mode ? 'true' : 'false');
      btn.dataset.aiMode = opt.mode;

      const leadIcon = makeEl(
        doc,
        'span',
        `st-cp-ai-mode-opt-icon${opt.mode === 'meta' ? ' is-meta' : ''}`
      );
      leadIcon.appendChild(createSvgIcon(doc, opt.icon, 15, 1.9));
      btn.appendChild(leadIcon);

      const main = makeEl(doc, 'div', 'st-cp-ai-mode-opt-main');
      main.appendChild(makeEl(doc, 'div', 'st-cp-ai-mode-opt-title', opt.title));
      main.appendChild(makeEl(doc, 'div', 'st-cp-ai-mode-opt-desc', opt.desc));
      btn.appendChild(main);

      if (activeMode === opt.mode) {
        const chk = makeEl(doc, 'span', 'st-cp-ai-mode-opt-check');
        chk.appendChild(createSvgIcon(doc, 'check', 16, 2.2));
        btn.appendChild(chk);
      }

      btn.addEventListener('click', () => {
        local.modePopoverOpen = false;
        if (activeMode !== opt.mode) {
          emit('onSetAiMode', { mode: opt.mode });
        }
        rerenderSelf();
      });
      pop.appendChild(btn);
    }

    const hasDossier = Boolean(state?.publicDossier?.text && state.publicDossier.text.trim());
    const dossierBar = makeEl(doc, 'div', 'st-cp-ai-dossier-bar');
    const dossierBtn = makeEl(doc, 'button', 'st-cp-ai-dossier-btn');
    dossierBtn.type = 'button';
    dossierBtn.disabled = Boolean(isGenerating);
    dossierBtn.setAttribute('aria-label', '刷新 AI 常识档案');
    dossierBtn.title = '按当前最新角色卡与世界书重新脱敏提取《AI 所知公共常识档案》';
    dossierBtn.appendChild(createSvgIcon(doc, 'refresh', 13, 2));
    dossierBtn.appendChild(makeEl(doc, 'span', '', '刷新 AI 常识档案'));
    dossierBtn.appendChild(
      makeEl(
        doc,
        'span',
        `st-cp-ai-dossier-badge${hasDossier ? ' is-ready' : ''}`,
        hasDossier ? '已缓存' : '待生成'
      )
    );
    dossierBtn.addEventListener('click', () => {
      local.modePopoverOpen = false;
      emit('onRefreshAiPublicDossier');
      rerenderSelf();
    });
    dossierBar.appendChild(dossierBtn);
    pop.appendChild(dossierBar);

    mask.appendChild(pop);
    return mask;
  }

  function buildHistoryDrawer(doc, { state, activeMode, isGenerating }) {
    if (!local.drawerOpen) return null;
    const mask = makeEl(doc, 'div', 'st-cp-ai-drawer-mask');
    mask.addEventListener('click', (e) => {
      if (e.target === mask) {
        local.drawerOpen = false;
        rerenderSelf();
      }
    });

    const drawer = makeEl(doc, 'aside', 'st-cp-ai-drawer');
    drawer.setAttribute('aria-label', '历史对话列表');
    drawer.addEventListener('click', (e) => e.stopPropagation());

    const head = makeEl(doc, 'div', 'st-cp-ai-drawer-head');
    const topRow = makeEl(doc, 'div', 'st-cp-ai-drawer-toprow');
    topRow.appendChild(makeEl(doc, 'span', 'st-cp-ai-drawer-title', '历史会话'));
    const closeDrawerBtn = makeEl(doc, 'button', 'st-cp-ai-iconbtn');
    closeDrawerBtn.type = 'button';
    closeDrawerBtn.setAttribute('aria-label', '关闭侧边栏');
    closeDrawerBtn.appendChild(createSvgIcon(doc, 'close', 15, 2));
    closeDrawerBtn.addEventListener('click', () => {
      local.drawerOpen = false;
      rerenderSelf();
    });
    topRow.appendChild(closeDrawerBtn);
    head.appendChild(topRow);

    const newThreadBtn = makeEl(doc, 'button', 'st-cp-ai-new-thread-btn');
    newThreadBtn.type = 'button';
    newThreadBtn.disabled = isGenerating;
    newThreadBtn.appendChild(createSvgIcon(doc, 'plus', 15, 2.2));
    newThreadBtn.appendChild(makeEl(doc, 'span', '', '新对话'));
    newThreadBtn.addEventListener('click', () => {
      local.drawerOpen = false;
      emit('onNewAiThread', { mode: activeMode });
      rerenderSelf();
    });
    head.appendChild(newThreadBtn);
    drawer.appendChild(head);

    const list = makeEl(doc, 'div', 'st-cp-ai-thread-list');
    if (state.threads.length === 0) {
      list.appendChild(makeEl(doc, 'div', 'st-cp-ai-drawer-empty', '暂无历史对话'));
    } else {
      for (const thread of state.threads) {
        const isCurrent = thread.id === state.activeThreadId;
        const row = makeEl(
          doc,
          'div',
          `st-cp-ai-thread-item${isCurrent ? ' is-active' : ''}`
        );
        row.dataset.threadId = thread.id;

        const selBtn = makeEl(doc, 'button', 'st-cp-ai-thread-select');
        selBtn.type = 'button';
        selBtn.appendChild(makeEl(doc, 'span', 'st-cp-ai-thread-name', thread.title));
        selBtn.appendChild(
          makeEl(
            doc,
            'span',
            'st-cp-ai-thread-meta',
            `${thread.mode === 'meta' ? 'Meta / 人设' : '作为 User 聊'} · ${thread.messages.length} 条消息`
          )
        );
        selBtn.addEventListener('click', () => {
          local.drawerOpen = false;
          emit('onSelectAiThread', { threadId: thread.id });
          rerenderSelf();
        });
        row.appendChild(selBtn);

        const delBtn = makeEl(doc, 'button', 'st-cp-ai-thread-del');
        delBtn.type = 'button';
        delBtn.setAttribute('aria-label', `删除会话 ${thread.title}`);
        delBtn.title = '删除此会话';
        delBtn.appendChild(createSvgIcon(doc, 'trash', 14, 1.9));
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          emit('onDeleteAiThread', { threadId: thread.id });
        });
        row.appendChild(delBtn);

        list.appendChild(row);
      }
    }
    drawer.appendChild(list);

    const hasDossier = Boolean(state?.publicDossier?.text && state.publicDossier.text.trim());
    const drawerFoot = makeEl(doc, 'div', 'st-cp-ai-drawer-foot');

    const dossierDrawerBtn = makeEl(doc, 'button', 'st-cp-ai-dossier-btn');
    dossierDrawerBtn.type = 'button';
    dossierDrawerBtn.disabled = Boolean(isGenerating);
    dossierDrawerBtn.appendChild(createSvgIcon(doc, 'refresh', 13, 2));
    dossierDrawerBtn.appendChild(makeEl(doc, 'span', '', '刷新 AI 常识档案'));
    dossierDrawerBtn.appendChild(
      makeEl(
        doc,
        'span',
        `st-cp-ai-dossier-badge${hasDossier ? ' is-ready' : ''}`,
        hasDossier ? '已缓存' : '待生成'
      )
    );
    dossierDrawerBtn.addEventListener('click', () => {
      local.drawerOpen = false;
      emit('onRefreshAiPublicDossier');
      rerenderSelf();
    });
    drawerFoot.appendChild(dossierDrawerBtn);

    const openSkillsMgrBtn = makeEl(doc, 'button', 'st-cp-ai-dossier-btn');
    openSkillsMgrBtn.type = 'button';
    openSkillsMgrBtn.appendChild(makeEl(doc, 'span', '', '✦ 管理 @技能模板 / 导入 JSON'));
    openSkillsMgrBtn.addEventListener('click', () => {
      local.drawerOpen = false;
      local.skillManagerOpen = true;
      local.editingSkillDraft = null;
      local.skillManagerStatus = null;
      rerenderSelf();
    });
    drawerFoot.appendChild(openSkillsMgrBtn);

    drawer.appendChild(drawerFoot);

    mask.appendChild(drawer);
    return mask;
  }

  function buildSkillManagerModal(doc, { vm }) {
    if (!local.skillManagerOpen) return null;
    const skillsList = resolveSkillsList(vm);

    const persistSkills = (nextSkills, toastMsg) => {
      if (lastVm && isObj(lastVm.prefs)) {
        lastVm.prefs.aiSkills = nextSkills;
      }
      emit('onSaveAiSkills', { skills: nextSkills });
      if (toastMsg) toast(toastMsg, 'success');
      rerenderSelf();
    };

    const mask = makeEl(doc, 'div', 'st-cp-ai-skill-mgr-mask');
    mask.addEventListener('click', (e) => {
      if (e.target === mask) {
        local.skillManagerOpen = false;
        local.editingSkillDraft = null;
        rerenderSelf();
      }
    });

    const sheet = makeEl(doc, 'div', 'st-cp-ai-skill-mgr');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '管理 AI 技能模板');
    sheet.addEventListener('click', (e) => e.stopPropagation());

    const head = makeEl(doc, 'div', 'st-cp-ai-skill-mgr-head');
    head.appendChild(makeEl(doc, 'span', 'st-cp-ai-skill-mgr-title', `管理 @技能模板 (${skillsList.length})`));
    const headActions = makeEl(doc, 'div', 'st-cp-ai-skill-mgr-head-btns');
    if (!local.editingSkillDraft) {
      const addBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn is-primary', '+ 新建技能');
      addBtn.type = 'button';
      addBtn.addEventListener('click', () => {
        local.editingSkillDraft = {
          id: '',
          trigger: '@',
          label: '',
          badge: '自定义',
          modeHint: 'user',
          desc: '',
          placeholder: '输入补充说明或粘贴需要处理的内容…',
          promptContract: '',
          isNew: true,
        };
        local.skillManagerStatus = null;
        rerenderSelf();
      });
      headActions.appendChild(addBtn);
    }
    const closeBtn = makeEl(doc, 'button', 'st-cp-ai-iconbtn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭技能管理');
    closeBtn.appendChild(createSvgIcon(doc, 'close', 15, 2));
    closeBtn.addEventListener('click', () => {
      local.skillManagerOpen = false;
      local.editingSkillDraft = null;
      rerenderSelf();
    });
    headActions.appendChild(closeBtn);
    head.appendChild(headActions);
    sheet.appendChild(head);

    if (local.editingSkillDraft) {
      const d = local.editingSkillDraft;
      const formBody = makeEl(doc, 'div', 'st-cp-ai-skill-mgr-body');

      const mkField = (labelText, inputNode) => {
        const wrap = makeEl(doc, 'div', 'st-cp-ai-skill-field');
        wrap.appendChild(makeEl(doc, 'label', 'st-cp-ai-skill-field-lbl', labelText));
        wrap.appendChild(inputNode);
        return wrap;
      };

      const row2 = makeEl(doc, 'div', 'st-cp-ai-skill-field-grid');
      const trigInput = doc.createElement('input');
      trigInput.type = 'text';
      trigInput.className = 'st-cp-ai-skill-inp';
      trigInput.maxLength = 32;
      trigInput.placeholder = '@高情商回消息';
      trigInput.value = d.trigger;
      trigInput.addEventListener('input', () => { d.trigger = trigInput.value; });
      row2.appendChild(mkField('触发词 (@开头)', trigInput));

      const badgeInput = doc.createElement('input');
      badgeInput.type = 'text';
      badgeInput.className = 'st-cp-ai-skill-inp';
      badgeInput.maxLength = 16;
      badgeInput.placeholder = '如：3种风格';
      badgeInput.value = d.badge;
      badgeInput.addEventListener('input', () => { d.badge = badgeInput.value; });
      row2.appendChild(mkField('右侧角标', badgeInput));
      formBody.appendChild(row2);

      const descInput = doc.createElement('input');
      descInput.type = 'text';
      descInput.className = 'st-cp-ai-skill-inp';
      descInput.maxLength = 80;
      descInput.placeholder = '在 @ 菜单中展示的一句话简介…';
      descInput.value = d.desc;
      descInput.addEventListener('input', () => { d.desc = descInput.value; });
      formBody.appendChild(mkField('一句话说明', descInput));

      const modeRow = makeEl(doc, 'div', 'st-cp-ai-skill-mode-pills');
      for (const [val, txt] of [
        ['user', 'User 模式推荐'],
        ['meta', 'Meta 模式推荐'],
        ['both', '双模式通用'],
      ]) {
        const pBtn = makeEl(
          doc,
          'button',
          `st-cp-ai-skill-mgr-btn${d.modeHint === val ? ' is-primary' : ''}`,
          txt
        );
        pBtn.type = 'button';
        pBtn.addEventListener('click', () => {
          d.modeHint = val;
          rerenderSelf();
        });
        modeRow.appendChild(pBtn);
      }
      formBody.appendChild(mkField('角标配色 / 适用模式', modeRow));

      const phInput = doc.createElement('input');
      phInput.type = 'text';
      phInput.className = 'st-cp-ai-skill-inp';
      phInput.maxLength = 100;
      phInput.placeholder = '选中此技能后输入框显示的提示语…';
      phInput.value = d.placeholder;
      phInput.addEventListener('input', () => { d.placeholder = phInput.value; });
      formBody.appendChild(mkField('输入框占位提示语', phInput));

      const contractArea = doc.createElement('textarea');
      contractArea.className = 'st-cp-ai-skill-textarea';
      contractArea.rows = 6;
      contractArea.placeholder = '填写注入给 AI 的结构化输出指令模板（例如要求按 ### 1. ... ### 2. ... 输出）…';
      contractArea.value = d.promptContract;
      contractArea.addEventListener('input', () => { d.promptContract = contractArea.value; });
      formBody.appendChild(mkField('技能提示词模板 (promptContract)', contractArea));

      if (local.skillManagerStatus) {
        formBody.appendChild(
          makeEl(
            doc,
            'div',
            `st-cp-ai-skill-status${local.skillManagerStatus.ok ? ' is-ok' : ' is-err'}`,
            local.skillManagerStatus.text
          )
        );
      }

      const footActions = makeEl(doc, 'div', 'st-cp-ai-skill-mgr-foot');
      const cancelBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn', '返回列表');
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', () => {
        local.editingSkillDraft = null;
        local.skillManagerStatus = null;
        rerenderSelf();
      });
      footActions.appendChild(cancelBtn);

      const saveBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn is-primary', '保存技能');
      saveBtn.type = 'button';
      saveBtn.addEventListener('click', () => {
        const cleanTrig = String(d.trigger || '').trim().replace(/\s+/g, '');
        const cleanLabel = cleanTrig.replace(/^@+/, '');
        const res = upsertAiSkill(skillsList, {
          id: d.id || undefined,
          trigger: cleanTrig,
          label: cleanLabel,
          badge: d.badge,
          modeHint: d.modeHint,
          desc: d.desc,
          placeholder: d.placeholder,
          promptContract: d.promptContract,
        });
        if (!res.ok) {
          local.skillManagerStatus = { ok: false, text: res.error || '保存失败' };
          rerenderSelf();
          return;
        }
        local.editingSkillDraft = null;
        local.skillManagerStatus = { ok: true, text: `已保存技能 ${res.skill.trigger}` };
        persistSkills(res.skills, `已保存 ${res.skill.trigger}`);
      });
      footActions.appendChild(saveBtn);
      sheet.appendChild(formBody);
      sheet.appendChild(footActions);
      mask.appendChild(sheet);
      return mask;
    }

    const toolbar = makeEl(doc, 'div', 'st-cp-ai-skill-mgr-toolbar');
    const fileInput = doc.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.className = 'st-cp-ai-skill-file';
    fileInput.tabIndex = -1;
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      try {
        const text = await readLocalFileAsText(file);
        const merged = mergeImportedAiSkills(skillsList, text);
        if (!merged.ok) {
          local.skillManagerStatus = { ok: false, text: merged.error || '导入技能 JSON 失败' };
          toast(local.skillManagerStatus.text, 'error');
          rerenderSelf();
          return;
        }
        local.skillManagerStatus = {
          ok: true,
          text: `导入成功：新增 ${merged.addedCount} 个、更新 ${merged.updatedCount} 个技能`,
        };
        persistSkills(merged.skills, `已导入 ${merged.importedCount} 个技能`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '读取技能文件失败';
        local.skillManagerStatus = { ok: false, text: msg };
        toast(msg, 'error');
        rerenderSelf();
      }
    });
    toolbar.appendChild(fileInput);

    const importBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn', '上传 JSON');
    importBtn.type = 'button';
    importBtn.addEventListener('click', () => fileInput.click());
    toolbar.appendChild(importBtn);

    const exportBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn', '下载自带模板 JSON');
    exportBtn.type = 'button';
    exportBtn.addEventListener('click', () => {
      const exported = exportAiSkillsJson(skillsList.length ? skillsList : createDefaultAiSkills());
      const ok = triggerSkillJsonDownload(doc, exported.fileName, exported.jsonText);
      if (ok) {
        toast('已下载技能模板 JSON，按同格式编辑后即可上传', 'success');
      } else {
        handleCopyText(exported.jsonText, '__skills_json__');
      }
    });
    toolbar.appendChild(exportBtn);

    const resetBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn', '恢复默认');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      const defaults = createDefaultAiSkills();
      local.skillManagerStatus = { ok: true, text: '已恢复 5 个出厂自带技能模板' };
      persistSkills(defaults, '已恢复默认技能');
    });
    toolbar.appendChild(resetBtn);
    sheet.appendChild(toolbar);

    if (local.skillManagerStatus) {
      sheet.appendChild(
        makeEl(
          doc,
          'div',
          `st-cp-ai-skill-status${local.skillManagerStatus.ok ? ' is-ok' : ' is-err'}`,
          local.skillManagerStatus.text
        )
      );
    }

    const body = makeEl(doc, 'div', 'st-cp-ai-skill-mgr-body');
    if (skillsList.length === 0) {
      body.appendChild(
        makeEl(doc, 'div', 'st-cp-ai-drawer-empty', '当前列表为空 · 可点「+ 新建技能」、「上传 JSON」或「恢复默认」')
      );
    } else {
      for (const skill of skillsList) {
        const card = makeEl(doc, 'div', 'st-cp-ai-skill-card');
        const cardTop = makeEl(doc, 'div', 'st-cp-ai-skill-card-top');
        const titleWrap = makeEl(doc, 'div', 'st-cp-ai-skill-card-titles');
        titleWrap.appendChild(makeEl(doc, 'span', 'st-cp-ai-skill-trigger', skill.trigger));
        titleWrap.appendChild(
          makeEl(
            doc,
            'span',
            `st-cp-ai-skill-badge${skill.modeHint === 'meta' ? ' is-meta' : ''}`,
            skill.badge
          )
        );
        cardTop.appendChild(titleWrap);

        const cardBtns = makeEl(doc, 'div', 'st-cp-ai-skill-card-btns');
        const useBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn', '套用');
        useBtn.type = 'button';
        useBtn.addEventListener('click', () => {
          local.activeSkillId = skill.id;
          local.skillManagerOpen = false;
          rerenderSelf();
        });
        cardBtns.appendChild(useBtn);

        const editBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn', '查看/修改');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => {
          local.editingSkillDraft = { ...skill, isNew: false };
          local.skillManagerStatus = null;
          rerenderSelf();
        });
        cardBtns.appendChild(editBtn);

        const delBtn = makeEl(doc, 'button', 'st-cp-ai-skill-mgr-btn is-danger', '删除');
        delBtn.type = 'button';
        delBtn.setAttribute('aria-label', `删除技能 ${skill.trigger}`);
        delBtn.addEventListener('click', () => {
          const removed = deleteAiSkill(skillsList, skill.id);
          if (local.activeSkillId === skill.id) local.activeSkillId = '';
          local.skillManagerStatus = { ok: true, text: `已删除技能 ${skill.trigger}` };
          persistSkills(removed.skills, `已删除 ${skill.trigger}`);
        });
        cardBtns.appendChild(delBtn);
        cardTop.appendChild(cardBtns);
        card.appendChild(cardTop);

        card.appendChild(makeEl(doc, 'div', 'st-cp-ai-skill-card-desc', skill.desc));
        card.appendChild(makeEl(doc, 'pre', 'st-cp-ai-skill-card-tpl', skill.promptContract));
        body.appendChild(card);
      }
    }
    sheet.appendChild(body);
    mask.appendChild(sheet);
    return mask;
  }

  function render(vm, callbacks) {
    lastVm = vm;
    lastCallbacks = isObj(callbacks) ? callbacks : {};
    const doc = resolveDoc();
    if (!doc) {
      throw new Error('AI Assistant UI requires a valid Document via getDoc().');
    }

    if (lastScrollEl) {
      local.scrollTop = lastScrollEl.scrollTop || 0;
    }
    const focusInfo = captureFocus(doc);

    if (!rootEl || rootEl.ownerDocument !== doc) {
      rootEl = doc.createElement('section');
      rootEl.className = 'st-cp-app st-cp-ai';
      rootEl.setAttribute('aria-label', 'AI 助手');
    }

    const rawAi = isObj(vm?.chatState?.apps?.ai)
      ? vm.chatState.apps.ai
      : isObj(vm?.ai)
        ? vm.ai
        : null;
    const state = rawAi ? normalizeAiState(rawAi) : createFreshAiState();
    const brand = resolveBrand(vm);
    const activeThread =
      state.threads.find((t) => t.id === state.activeThreadId) || state.threads[0] || null;
    const activeMode =
      activeThread && activeThread.messages.length > 0 ? activeThread.mode : state.mode;
    const isGenerating = Boolean(vm?.isGenerating);
    const generatingLabel = str(vm?.generatingLabel);

    rootEl.dataset.aiBrand = brand;
    rootEl.dataset.aiMode = activeMode;

    const viewerUserName = str(vm?.userName).trim() || '我';
    const children = [];
    children.push(buildTopbar(doc, { brand, activeMode, activeThread, isGenerating, userName: viewerUserName }));

    const scrollEl = makeEl(doc, 'div', 'st-cp-ai-scroll');
    scrollEl.addEventListener('click', () => {
      if (local.skillMenuOpen) {
        local.skillMenuOpen = false;
        local.skillMenuSource = '';
        local.skillQuery = '';
        local.skillMatchRange = null;
        rerenderSelf();
      }
    });
    const hasMessages = Boolean(activeThread && activeThread.messages.length > 0);
    if (!hasMessages && !isGenerating) {
      scrollEl.appendChild(
        buildWelcomeView(doc, {
          brand,
          activeMode,
          charName: str(vm?.charName),
        })
      );
    } else {
      scrollEl.appendChild(
        buildMessageStream(doc, {
          brand,
          activeThread,
          isGenerating,
          generatingLabel,
          userName: viewerUserName,
        })
      );
    }
    children.push(scrollEl);

    if (state.lastError) {
      const errBar = makeEl(doc, 'div', 'st-cp-ai-error-bar');
      errBar.setAttribute('role', 'alert');
      errBar.appendChild(makeEl(doc, 'span', '', state.lastError));
      if (activeThread && activeThread.messages.some((m) => m.role === 'user')) {
        const retryBtn = makeEl(doc, 'button', 'st-cp-ai-wallet-link', '重试');
        retryBtn.type = 'button';
        retryBtn.disabled = isGenerating;
        retryBtn.addEventListener('click', () => {
          emit('onRegenerateAiMessage', {
            threadId: activeThread.id,
            includeContext: local.includeContext,
          });
        });
        errBar.appendChild(retryBtn);
      }
      children.push(errBar);
    }

    children.push(
      buildFooterComposer(doc, {
        vm,
        brand,
        activeMode,
        activeThread,
        isGenerating,
      })
    );

    const modePopover = buildModePopover(doc, { state, activeMode, isGenerating });
    if (modePopover) children.push(modePopover);

    const drawerEl = buildHistoryDrawer(doc, { state, activeMode, isGenerating });
    if (drawerEl) children.push(drawerEl);

    const skillMgrEl = buildSkillManagerModal(doc, { vm });
    if (skillMgrEl) children.push(skillMgrEl);

    rootEl.replaceChildren(...children);

    const currentThreadId = activeThread ? activeThread.id : '';
    const currentMsgCount = activeThread ? activeThread.messages.length : 0;
    const shouldScrollBottom =
      currentThreadId !== local.lastThreadId || currentMsgCount > local.lastMsgCount || isGenerating;
    local.lastThreadId = currentThreadId;
    local.lastMsgCount = currentMsgCount;
    lastScrollEl = scrollEl;

    if (shouldScrollBottom) {
      scrollEl.scrollTop = scrollEl.scrollHeight || 99999;
    } else {
      scrollEl.scrollTop = local.scrollTop;
    }

    restoreFocus(doc, focusInfo);
    return rootEl;
  }

  return {
    render,
    resetState,
    prefillDraft,
    setDraft: prefillDraft,
    setSharedQuote,
  };
}
