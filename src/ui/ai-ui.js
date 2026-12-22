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
  detectAiSkillFromText,
  createFreshAiState,
  normalizeAiState,
  createDefaultAiMockData,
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
  // Exact Weibo single-arc refresh SVG standard
  refresh: {
    viewBox: '0 0 24 24',
    nodes: [
      ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6', fill: 'none' }],
      ['path', { d: 'M20.5 3.5V9h-5.5', fill: 'none' }],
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

function filterAiSkills(query = '') {
  const list = Array.isArray(BUILTIN_AI_SKILLS) ? BUILTIN_AI_SKILLS : [];
  const q = String(query || '').trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (s) =>
      s.label.toLowerCase().includes(q) ||
      s.trigger.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q) ||
      s.badge.toLowerCase().includes(q) ||
      s.desc.toLowerCase().includes(q)
  );
}

export function createAiSubApp({ getDoc, getWin, notifyIsland } = {}) {
  const local = {
    draft: '',
    includeContext: true,
    activeSkillId: '',
    skillMenuOpen: false,
    skillMenuSource: '',
    skillQuery: '',
    skillHighlightIdx: 0,
    skillMatchRange: null,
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

  function resetState() {
    local.draft = '';
    local.includeContext = true;
    local.activeSkillId = '';
    local.skillMenuOpen = false;
    local.skillMenuSource = '';
    local.skillQuery = '';
    local.skillHighlightIdx = 0;
    local.skillMatchRange = null;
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

  function buildTopbar(doc, { brand, activeMode, isGenerating }) {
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

  function buildMessageStream(doc, { brand, activeThread, isGenerating, generatingLabel }) {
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
        row.appendChild(makeEl(doc, 'div', 'st-cp-ai-user-bubble', msg.content));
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
    const skillsList = Array.isArray(BUILTIN_AI_SKILLS) ? BUILTIN_AI_SKILLS : [];
    const activeSkill =
      (local.activeSkillId && skillsList.find((s) => s.id === local.activeSkillId)) || null;

    const footer = makeEl(doc, 'footer', 'st-cp-ai-footer');

    const skillMenuHost = makeEl(doc, 'div', 'st-cp-ai-skill-menu-host');
    skillMenuHost.hidden = true;
    footer.appendChild(skillMenuHost);

    const form = makeEl(doc, 'form', 'st-cp-ai-composer-box');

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
      Boolean(activeSkill) || Boolean(String(local.draft || textarea.value || '').trim());

    const syncHeightAndSendState = (sendBtnEl) => {
      if (textarea.style && typeof textarea.scrollHeight === 'number' && textarea.scrollHeight > 0) {
        textarea.style.height = 'auto';
        textarea.style.height = `${Math.min(98, Math.max(22, textarea.scrollHeight))}px`;
      }
      if (sendBtnEl) {
        sendBtnEl.disabled = isGenerating || !hasSendableContent();
      }
    };

    const tools = makeEl(doc, 'div', 'st-cp-ai-composer-tools');
    const toolsLeft = makeEl(doc, 'div', 'st-cp-ai-composer-tools-left');

    const ctxChip = makeEl(
      doc,
      'button',
      `st-cp-ai-ctx-chip${local.includeContext ? ' is-on' : ''}`
    );
    ctxChip.type = 'button';
    ctxChip.setAttribute('aria-pressed', local.includeContext ? 'true' : 'false');
    ctxChip.setAttribute('aria-label', '带入上下文');
    ctxChip.title = '开启后自动附带角色、User 人设与近期对话背景';
    ctxChip.appendChild(createSvgIcon(doc, 'paperclip', 12.5, 2));
    ctxChip.appendChild(
      makeEl(doc, 'span', '', local.includeContext ? '带入上下文' : '不带上下文')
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

    tools.appendChild(toolsLeft);

    const sendBtn = makeEl(doc, 'button', 'st-cp-ai-send-btn');
    sendBtn.type = 'submit';
    sendBtn.disabled = isGenerating || !hasSendableContent();
    sendBtn.setAttribute('aria-label', '发送消息');
    sendBtn.title = '发送';
    sendBtn.appendChild(createSvgIcon(doc, 'arrowUp', 16, 2.3));
    tools.appendChild(sendBtn);

    function getVisibleSkills() {
      if (!local.skillMenuOpen) return [];
      return filterAiSkills(local.skillMenuSource === 'button' ? '' : local.skillQuery);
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
      if (!local.skillMenuOpen || items.length === 0) {
        skillMenuHost.hidden = true;
        skillMenuHost.replaceChildren();
        syncTriggerBtnState();
        return;
      }
      if (local.skillHighlightIdx < 0 || local.skillHighlightIdx >= items.length) {
        local.skillHighlightIdx = 0;
      }

      const menu = makeEl(doc, 'div', 'st-cp-ai-skill-menu');
      menu.setAttribute('role', 'listbox');
      menu.setAttribute('aria-label', 'AI 助手内置技能');

      const head = makeEl(doc, 'div', 'st-cp-ai-skill-menu-head');
      head.appendChild(makeEl(doc, 'span', 'st-cp-ai-skill-menu-title', '内置技能'));
      head.appendChild(makeEl(doc, 'span', 'st-cp-ai-skill-menu-hint', '点选或回车套用'));
      menu.appendChild(head);

      const listEl = makeEl(doc, 'div', 'st-cp-ai-skill-list');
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
        const matches = filterAiSkills(hit.query);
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
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!isGenerating && hasSendableContent()) {
          submitDraft();
        }
      }
    });

    function submitDraft() {
      if (isGenerating) return;
      const extraText = String(local.draft || textarea.value || '').trim();
      if (!activeSkill && !extraText) return;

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
      } else {
        const detected = detectAiSkillFromText(extraText);
        if (detected && detected.skill) {
          resolvedSkillId = detected.skill.id;
        }
      }

      local.draft = '';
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

      emit('onSendAiMessage', {
        threadId: activeThread ? activeThread.id : '',
        mode: activeMode,
        text: finalText,
        includeContext: local.includeContext,
        skillId: resolvedSkillId,
      });
      rerenderSelf();
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitDraft();
    });

    form.appendChild(textarea);
    form.appendChild(tools);
    footer.appendChild(form);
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

  function buildModePopover(doc, activeMode) {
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
    pop.appendChild(makeEl(doc, 'div', 'st-cp-ai-popover-kicker', '选择对话视角'));

    const options = [
      {
        mode: 'user',
        icon: 'chatBubble',
        title: 'A · 作为 User 聊',
        desc: '手机里的随身 AI 助手 · 自然陪聊、斟酌回消息、润色社交文案',
      },
      {
        mode: 'meta',
        icon: 'sparkle',
        title: 'B · Meta / 人设',
        desc: '戏外创作者视角 · 结合剧情聊走向、打磨可一键复制的 User 人设',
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

    mask.appendChild(drawer);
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

    const children = [];
    children.push(buildTopbar(doc, { brand, activeMode, isGenerating }));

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

    const modePopover = buildModePopover(doc, activeMode);
    if (modePopover) children.push(modePopover);

    const drawerEl = buildHistoryDrawer(doc, { state, activeMode, isGenerating });
    if (drawerEl) children.push(drawerEl);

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
  };
}
