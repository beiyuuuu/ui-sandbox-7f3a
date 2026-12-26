import {
  LIVE_GIFTS,
  LIVE_QTY_OPTIONS,
  LIVE_QTY_MAX,
  resolveLiveGift,
  normalizeLiveState,
} from '../core/live-protocol.js';
import {
  sanitizeGeneratedImageUrl,
  toDisplayImageUrl,
} from '../core/image-bridge.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const HEART_COLORS = ['#ff5f7e', '#ff8fa3', '#ffc2cf', '#ffe1e7', '#ffb054'];

const AMBIENT_USERS = [
  { name: '晚风', lv: 21 },
  { name: '白桃', lv: 15 },
  { name: '柚子茶', lv: 18 },
  { name: '南巷', lv: 11 },
  { name: '小雨', lv: 8 },
  { name: '青野', lv: 9 },
  { name: '一颗奶糖', lv: 6 },
  { name: '长岛冰茶', lv: 3 },
  { name: '雾里', lv: 2 },
];

const AMBIENT_COMMENTS = [
  '今晚的灯光氛围也太温柔了吧',
  '前排报道！刚收工还开播辛苦了',
  '这个镜头构图电影感拉满',
  '蹲一个幕后日常小故事',
  '窗外好像在下雨，声音好治愈',
  '台本上密密麻麻全是批注吗',
  '刚刚抬头看镜头那一下心跳漏拍了',
  '求别太早下播，再聊十分钟',
  '刚进直播间，请问刚刚讲到哪一段啦',
  '这杯热茶冒热气的画面绝了',
  '声音放得好轻，完全不敢大声呼吸',
  '《长夜将明》预约已经安排上了！',
];

const AMBIENT_GIFT_MESSAGES = [
  '',
  '',
  '辛苦啦注意休息',
  '今晚氛围封神',
  '排面安排上',
  '为深夜小剧场干杯',
];

const GIFT_SVG_SPECS = {
  heart: [
    ['path', { d: 'M24 42C11 33 5 25.5 5 17.5 5 11 10 7 15.5 7 19 7 22.3 9 24 12c1.7-3 5-5 8.5-5C38 7 43 11 43 17.5 43 25.5 37 33 24 42z', fill: '#ff5f7e' }],
    ['path', { d: 'M15 13c-2.5.5-4.5 2.7-4.8 5.2', stroke: '#ffb3c2', 'stroke-width': '2.4', 'stroke-linecap': 'round', fill: 'none' }],
  ],
  rose: [
    ['path', { d: 'M24 26v16', stroke: '#5f9b62', 'stroke-width': '3', 'stroke-linecap': 'round', fill: 'none' }],
    ['path', { d: 'M24 35c-7-1-11-5-12-10 7 1 11 4 12 10z', fill: '#6faa72' }],
    ['circle', { cx: '24', cy: '15', r: '9.5', fill: '#e05a75' }],
    ['path', { d: 'M24 8c4 1.5 6 4.5 5.5 8.5C26 15.5 24 12.5 24 8z', fill: '#f2879c' }],
    ['circle', { cx: '24', cy: '16', r: '4', fill: '#c23e59' }],
  ],
  beer: [
    ['path', { d: 'M12 16h20v22a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z', fill: '#f5b83d' }],
    ['path', { d: 'M32 20h4a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-4', fill: 'none', stroke: '#e8dfc8', 'stroke-width': '3' }],
    ['path', { d: 'M10 16c-1-6 3-9 7-8 1-3 6-4 8-1 4-2 9 0 8 5 3 1 3 6-1 6H12c-2 0-2.4-1-2-2z', fill: '#fff6e8' }],
    ['path', { d: 'M17 24v12M24 24v12', stroke: '#e09b26', 'stroke-width': '2', 'stroke-linecap': 'round', opacity: '.55' }],
  ],
  lollipop: [
    ['path', { d: 'M24 26v16', stroke: '#e8d9c4', 'stroke-width': '3.4', 'stroke-linecap': 'round' }],
    ['circle', { cx: '24', cy: '15', r: '11', fill: '#ff8fb0' }],
    ['path', { d: 'M24 6a9 9 0 0 1 9 9 6.5 6.5 0 0 1-6.5 6.5A4.8 4.8 0 0 1 21.7 17a3.4 3.4 0 0 1 3.4-3.4', fill: 'none', stroke: '#fff', 'stroke-width': '2.6', 'stroke-linecap': 'round' }],
  ],
  donut: [
    ['circle', { cx: '24', cy: '24', r: '16', fill: '#e8a35c' }],
    ['path', { d: 'M8.5 22C10 14 17 8.5 24.5 8.5 32 8.5 38.5 14 39.5 21.5c.3 2.6-2 3.5-4 2.8-2.6-1-3.8 1.9-6.6 1.4-2.7-.5-2.9-2.6-6-2.3-3 .3-3.3 2.6-6.4 2-2.5-.5-3.5 1-5.5 1-2.2 0-2.8-2.3-2.5-4.4z', fill: '#f2749b' }],
    ['circle', { cx: '24', cy: '24', r: '5.5', fill: '#2a1c14' }],
    ['path', { d: 'M15 15l2 2M31 13l-1.6 2.2M35 24l-2.4 1M13 27l2.4.8', stroke: '#fff1b8', 'stroke-width': '2', 'stroke-linecap': 'round' }],
  ],
  kiss: [
    ['path', { d: 'M6 24c5-2 8-8 13-8 2.4 0 3.6 1.6 5 1.6S31.6 16 34 16c5 0 8 6 8 8 0 0-8 10-18 10S6 24 6 24z', fill: '#e2455e' }],
    ['path', { d: 'M6 24c6 1.4 12 2 18 2s12-.6 18-2c0 0-8 10-18 10S6 24 6 24z', fill: '#b82c47' }],
    ['path', { d: 'M20 18.5c1.4-.8 2.6-.8 4 0', stroke: '#ff92a6', 'stroke-width': '1.6', 'stroke-linecap': 'round', fill: 'none' }],
  ],
  crown: [
    ['path', { d: 'M8 34L5 14l11 9 8-15 8 15 11-9-3 20z', fill: '#ffcf5c' }],
    ['rect', { x: '8', y: '34', width: '32', height: '6', rx: '2.5', fill: '#e8a93c' }],
    ['circle', { cx: '24', cy: '26', r: '3', fill: '#e2564f' }],
  ],
  firework: [
    ['g', { stroke: '#ffd76a', 'stroke-width': '2.2', 'stroke-linecap': 'round' }, [
      ['path', { d: 'M24 10V4M24 44v-6M10 24H4m40 0h-6M13 13l-4-4m30 30-4-4M35 13l4-4M9 39l4-4' }],
    ]],
    ['circle', { cx: '24', cy: '24', r: '5', fill: '#ff7a8c' }],
    ['g', { fill: '#ffb054' }, [
      ['circle', { cx: '24', cy: '14', r: '1.8' }],
      ['circle', { cx: '34', cy: '24', r: '1.8' }],
      ['circle', { cx: '24', cy: '34', r: '1.8' }],
      ['circle', { cx: '14', cy: '24', r: '1.8' }],
      ['circle', { cx: '31', cy: '17', r: '1.5' }],
      ['circle', { cx: '31', cy: '31', r: '1.5' }],
      ['circle', { cx: '17', cy: '31', r: '1.5' }],
      ['circle', { cx: '17', cy: '17', r: '1.5' }],
    ]],
  ],
  car: [
    ['path', { d: 'M4 30c0-3 2-5 5-5l4-6c1-1.6 2.6-2.5 4.6-2.5h8.8c2 0 3.8.9 5 2.4L36 25l5 1.4c2 .5 3 2 3 4V32a2 2 0 0 1-2 2h-3.4a5 5 0 0 0-9.2 0H18.6a5 5 0 0 0-9.2 0H6a2 2 0 0 1-2-2z', fill: '#e2564f' }],
    ['path', { d: 'M15 25l3.4-5.4c.5-.8 1.2-1.1 2-1.1h5.8c.9 0 1.7.4 2.3 1.1L32 25z', fill: '#8fd7e8' }],
    ['circle', { cx: '14', cy: '34', r: '4', fill: '#28211d', stroke: '#c9cdd4', 'stroke-width': '1.6' }],
    ['circle', { cx: '34', cy: '34', r: '4', fill: '#28211d', stroke: '#c9cdd4', 'stroke-width': '1.6' }],
    ['path', { d: 'M40 28h4', stroke: '#ffd76a', 'stroke-width': '2', 'stroke-linecap': 'round' }],
  ],
  castle: [
    ['rect', { x: '7', y: '24', width: '9', height: '18', fill: '#a7b0e0' }],
    ['rect', { x: '32', y: '24', width: '9', height: '18', fill: '#a7b0e0' }],
    ['polygon', { points: '6,24 11.5,11 17,24', fill: '#7d88c8' }],
    ['polygon', { points: '31,24 36.5,11 42,24', fill: '#7d88c8' }],
    ['rect', { x: '16', y: '28', width: '16', height: '14', fill: '#8f9ad2' }],
    ['polygon', { points: '16,28 24,20 32,28', fill: '#707cc0' }],
    ['rect', { x: '21.5', y: '33', width: '5', height: '9', rx: '2.5', fill: '#4a5490' }],
    ['rect', { x: '23.2', y: '14', width: '1.6', height: '6', fill: '#c5cbee' }],
    ['polygon', { points: '24.8,14 30,15.6 24.8,17.2', fill: '#f2b6c6' }],
    ['circle', { cx: '11.5', cy: '30', r: '1.5', fill: '#e7ebff' }],
    ['circle', { cx: '36.5', cy: '30', r: '1.5', fill: '#e7ebff' }],
  ],
  rocket: [
    ['path', { d: 'M24 4c6 4 9 10 9 17 0 5-1.6 9.6-4 13H19c-2.4-3.4-4-8-4-13 0-7 3-13 9-17z', fill: '#e8ecf2' }],
    ['circle', { cx: '24', cy: '18', r: '4.2', fill: '#8fd7e8', stroke: '#5d7c9c', 'stroke-width': '1.4' }],
    ['path', { d: 'M15 26l-6 7c-.6.8 0 2 1 2h6z', fill: '#e2564f' }],
    ['path', { d: 'M33 26l6 7c.6.8 0 2-1 2h-6z', fill: '#e2564f' }],
    ['path', { d: 'M20 35h8l-1.4 4h-5.2z', fill: '#c8ccd4' }],
    ['path', { d: 'M24 39c2.6 2 2.6 5 0 8-2.6-3-2.6-6 0-8z', fill: '#ffb054' }],
    ['path', { d: 'M24 40.5c1.2 1.2 1.2 3 0 4.6-1.2-1.6-1.2-3.4 0-4.6z', fill: '#ffe082' }],
  ],
  carnival: [
    ['g', { stroke: '#ffcf5c', 'stroke-width': '2' }, [
      ['circle', { cx: '24', cy: '20', r: '13', fill: 'none' }],
      ['path', { d: 'M24 7v26M11 20h26M15 11l18 18M33 11 15 29' }],
    ]],
    ['circle', { cx: '24', cy: '20', r: '3', fill: '#e2564f' }],
    ['g', { fill: '#f2879c' }, [
      ['circle', { cx: '24', cy: '7', r: '2.6' }],
      ['circle', { cx: '37', cy: '20', r: '2.6' }],
      ['circle', { cx: '24', cy: '33', r: '2.6' }],
      ['circle', { cx: '11', cy: '20', r: '2.6' }],
    ]],
    ['g', { fill: '#8fd7e8' }, [
      ['circle', { cx: '33.2', cy: '10.8', r: '2.6' }],
      ['circle', { cx: '33.2', cy: '29.2', r: '2.6' }],
      ['circle', { cx: '14.8', cy: '29.2', r: '2.6' }],
      ['circle', { cx: '14.8', cy: '10.8', r: '2.6' }],
    ]],
    ['path', { d: 'M24 33 17 44h14z', fill: '#d99b3c' }],
  ],
};

const UI_ICON_SPECS = {
  back: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    shapes: [['path', { d: 'M15 18l-6-6 6-6' }]],
  },
  viewers: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' },
    shapes: [
      ['circle', { cx: '12', cy: '8', r: '4' }],
      ['path', { d: 'M4 20c1.6-4 5-6 8-6s6.4 2 8 6' }],
    ],
  },
  more: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'currentColor' },
    shapes: [
      ['circle', { cx: '5', cy: '12', r: '2' }],
      ['circle', { cx: '12', cy: '12', r: '2' }],
      ['circle', { cx: '19', cy: '12', r: '2' }],
    ],
  },
  close: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round' },
    shapes: [['path', { d: 'M6 6l12 12M18 6L6 18' }]],
  },
  giftBox: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: '#ffd08a', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    shapes: [
      ['rect', { x: '4', y: '11', width: '16', height: '9', rx: '1.5' }],
      ['rect', { x: '3', y: '7', width: '18', height: '4', rx: '1' }],
      ['path', { d: 'M12 7v13' }],
      ['path', { d: 'M12 7c0-3-3-4.5-4.2-3S9 7 12 7z' }],
      ['path', { d: 'M12 7c0-3 3-4.5 4.2-3S15 7 12 7z' }],
    ],
  },
  share: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'rgba(255,255,255,0.92)' },
    shapes: [
      ['path', { d: 'M13.5 5.2c0-.9 1-1.3 1.6-.7l6.3 6.2c.4.4.4 1 0 1.4l-6.3 6.2c-.6.6-1.6.2-1.6-.7v-2.9c-4.5.1-7.2 1.7-9.2 4.4-.4.5-1.2.2-1.2-.4.3-5.6 3.9-9.6 10.4-10.1V5.2z' }],
    ],
  },
  heartFill: {
    viewBox: '0 0 32 32',
    attrs: { fill: 'currentColor' },
    shapes: [
      ['path', { d: 'M16 28.6C7.6 22.2 3 17 3 11.2 3 7 6.3 4 10 4c2.6 0 4.9 1.5 6 3.7C17.1 5.5 19.4 4 22 4c3.7 0 7 3 7 7.2 0 5.8-4.6 11-13 17.4z' }],
    ],
  },
  sparkles: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    shapes: [
      ['path', { d: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z' }],
      ['path', { d: 'M18.5 3.5l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6.6-1.9z' }],
    ],
  },
  refresh: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    shapes: [
      ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
      ['path', { d: 'M20.5 3.5V9h-5.5' }],
    ],
  },
  eye: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    shapes: [
      ['path', { d: 'M2.5 12S6.2 5.8 12 5.8 21.5 12 21.5 12 17.8 18.2 12 18.2 2.5 12 2.5 12z' }],
      ['circle', { cx: '12', cy: '12', r: '2.8' }],
    ],
  },
  image: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    shapes: [
      ['rect', { x: '3.5', y: '4.5', width: '17', height: '15', rx: '2.6' }],
      ['circle', { cx: '8.8', cy: '9.6', r: '1.5' }],
      ['path', { d: 'M20.5 15.6l-4.6-4.4-6.1 6-2.4-2.1-3.9 3.8' }],
    ],
  },
  expand: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    shapes: [
      ['path', { d: 'M8 9l4-4 4 4' }],
      ['path', { d: 'M8 15l4 4 4-4' }],
    ],
  },
  collapse: {
    viewBox: '0 0 24 24',
    attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    shapes: [
      ['path', { d: 'M8 5l4 4 4-4' }],
      ['path', { d: 'M8 19l4-4 4 4' }],
    ],
  },
};

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function str(v, fallback = '') {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return fallback;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function formatCount(n) {
  const num = Number(n) || 0;
  if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
  return String(Math.max(0, Math.round(num)));
}

function nameHue(name) {
  let h = 0;
  const text = String(name || '');
  for (let i = 0; i < text.length; i += 1) {
    h = (h * 31 + text.charCodeAt(i)) % 360;
  }
  return h;
}

function firstChar(text, fallback = '播') {
  const clean = str(text).trim();
  if (!clean) return fallback;
  return [...clean][0] || fallback;
}

function makeEl(doc, tag, className = '', text = undefined) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function setCssVar(el, name, value) {
  if (!el || !el.style) return;
  if (typeof el.style.setProperty === 'function') {
    el.style.setProperty(name, value);
  } else {
    el.style[name] = value;
  }
}

function removeNode(el) {
  if (!el) return;
  if (typeof el.remove === 'function') {
    el.remove();
    return;
  }
  if (el.parentNode && Array.isArray(el.parentNode.children)) {
    const idx = el.parentNode.children.indexOf(el);
    if (idx >= 0) el.parentNode.children.splice(idx, 1);
    el.parentNode = null;
  }
}

function trimLeadingChildren(container, maxCount) {
  while (container && Array.isArray(container.children) && container.children.length > maxCount) {
    removeNode(container.children[0]);
  }
}

function buildSvgNodeTree(doc, spec) {
  const [tag, attrs = {}, children = []] = spec;
  const el = doc.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  for (const childSpec of children) {
    el.appendChild(buildSvgNodeTree(doc, childSpec));
  }
  return el;
}

function createGiftSvg(doc, giftId) {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  const key = str(giftId).trim().toLowerCase();
  const specs = GIFT_SVG_SPECS[key] || GIFT_SVG_SPECS.heart;
  for (const spec of specs) {
    svg.appendChild(buildSvgNodeTree(doc, spec));
  }
  return svg;
}

function createCoinSvg(doc) {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('aria-hidden', 'true');
  const poly = doc.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute('points', '6,0.8 11,4.4 6,11.2 1,4.4');
  poly.setAttribute('fill', '#ffd76a');
  svg.appendChild(poly);
  return svg;
}

function createUiSvg(doc, name) {
  const spec = UI_ICON_SPECS[name] || UI_ICON_SPECS.more;
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', spec.viewBox);
  svg.setAttribute('aria-hidden', 'true');
  for (const [k, v] of Object.entries(spec.attrs || {})) {
    svg.setAttribute(k, String(v));
  }
  for (const shapeSpec of spec.shapes || []) {
    svg.appendChild(buildSvgNodeTree(doc, shapeSpec));
  }
  return svg;
}

function createFloatingHeartSvg(doc, fillColor) {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  const path = doc.createElementNS(SVG_NS, 'path');
  path.setAttribute(
    'd',
    'M16 28.6C7.6 22.2 3 17 3 11.2 3 7 6.3 4 10 4c2.6 0 4.9 1.5 6 3.7C17.1 5.5 19.4 4 22 4c3.7 0 7 3 7 7.2 0 5.8-4.6 11-13 17.4z'
  );
  path.setAttribute('fill', fillColor);
  svg.appendChild(path);
  return svg;
}

function makeMiniAvatar(doc, name) {
  const clean = str(name, '观').trim() || '观';
  const s = makeEl(doc, 'span', 'st-cp-live-mini-avatar', firstChar(clean, '观'));
  s.style.background = `hsl(${nameHue(clean)} 32% 46%)`;
  return s;
}

function cleanFrameUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const display = toDisplayImageUrl(rawUrl);
  return sanitizeGeneratedImageUrl(display);
}

/**
 * Default fictional C-ent late-night live discovery lobby & room mock data.
 * Dynamically uses `charName` & `userName` without ever hardcoding unrelated names.
 */
export function createDefaultLiveMockData(charName = '黎曜', userName = '夏知微') {
  const host = str(charName, '黎曜').trim() || '黎曜';
  const player = str(userName, '夏知微').trim() || '夏知微';
  const mainScenes = [
    {
      id: 'seed_sc_1',
      text: `横店夜戏刚收工，后台化妆间里只留着镜台旁一盏暖黄小灯。${host}随手解开古装外袍的领扣，将还带着露气的折扇搁在翻开的《长夜将明》台本旁。`,
    },
    {
      id: 'seed_sc_2',
      text: `手机支在镜框边微微一晃，镜头对准半杯冒着细白热气的乌龙茶。窗外细雨敲在玻璃上，${host}抬眼扫过飞速刷屏的弹幕，眉梢轻挑，低声笑道：“这么晚了，怎么还有这么多人没睡？”`,
    },
    {
      id: 'seed_sc_3',
      text: `桌角那页写满红蓝批注的台词纸被穿堂晚风掀动了一角。${host}指尖压住纸页，偏头看向镜头，语气放得很慢：“今天雨夜那场戏刚杀青……想先听剧组花絮，还是念两句未公开的台词？”`,
    },
  ];
  const mainComments = [
    {
      id: 'seed_cmt_sys_1',
      kind: 'sys',
      user: '',
      lv: 0,
      text: `欢迎来到「${host}」的深夜小剧场直播间，${player} 正在观看`,
    },
    {
      id: 'seed_cmt_1',
      kind: 'chat',
      user: '晚风',
      lv: 21,
      text: '前排！刚拍完《长夜将明》夜戏居然突击开播，幸福来得太突然！',
    },
    {
      id: 'seed_cmt_2',
      kind: 'chat',
      user: '白桃',
      lv: 15,
      text: '化妆间这个暖灯氛围也太绝了，像在看电影幕后花絮',
    },
    {
      id: 'seed_cmt_3',
      kind: 'chat',
      user: '柚子茶',
      lv: 18,
      text: '想听念台词！！求念灯下审讯那一段！',
    },
    {
      id: 'seed_cmt_4',
      kind: 'chat',
      user: '南巷',
      lv: 11,
      text: '外头下雨声音好清楚，快喝口热茶暖暖嗓子呀',
    },
  ];
  const mainContributions = [
    { name: '晚风', value: 8888 },
    { name: '白桃', value: 5200 },
    { name: '柚子茶', value: 1680 },
    { name: '南巷', value: 888 },
    { name: '小雨', value: 520 },
    { name: '长岛冰茶', value: 66 },
  ];

  return normalizeLiveState(
    {
      viewMode: 'lobby',
      activeRoomId: '',
      directionDraft: '',
      rooms: [
        {
          id: 'room_char_backstage',
          hostName: host,
          hostTag: '片场后台',
          title: '《长夜将明》收工后台 · 深夜小剧场',
          status: 'live',
          onlineCount: 1842,
          coverTone: 'amber',
          likeCount: 36,
          previewSnippet: `横店夜戏刚收工，后台化妆间里只留着镜台旁一盏暖黄小灯。${host}将折扇搁在翻开的台本旁，抬眼看向滚动的弹幕。`,
          scenes: mainScenes,
          comments: mainComments,
          contributions: mainContributions,
        },
        {
          id: 'room_night_radio',
          hostName: '沈栖迟',
          hostTag: '深夜电台',
          title: '雨夜黑胶与失眠信箱 · 慢聊到两点',
          status: 'live',
          onlineCount: 964,
          coverTone: 'indigo',
          likeCount: 128,
          previewSnippet: '落地窗外霓虹被雨雾晕开，黑胶唱针轻轻落进唱片纹路，低沉温和的嗓音顺着复古麦克风缓缓传来。',
        },
        {
          id: 'room_acoustic_loft',
          hostName: '温予安',
          hostTag: '不插电弹唱',
          title: '排练室关灯后 · 木吉他即兴点歌台',
          status: 'live',
          onlineCount: 2410,
          coverTone: 'rose',
          likeCount: 315,
          previewSnippet: '排练室只开了一串暖白串灯，怀里的木吉他刚调好弦，指尖随意拨出一段清透温柔的前奏。',
        },
        {
          id: 'room_midnight_bistro',
          hostName: '周叙白',
          hostTag: '深夜食堂',
          title: '收摊前最后一锅热汤 · 边煮边聊',
          status: 'live',
          onlineCount: 735,
          coverTone: 'emerald',
          likeCount: 89,
          previewSnippet: '巷口小酒馆挂上了打烊木牌，砂锅里的昆布高汤咕嘟冒着热泡，木勺轻碰锅沿发出清脆声响。',
        },
      ],
      streamerName: host,
      streamerAvatarText: firstChar(host, '播'),
      title: '《长夜将明》收工后台 · 深夜小剧场',
      status: 'live',
      onlineCount: 1842,
      likes: 36,
      followed: false,
      ambientOn: true,
      playerLevel: 9,
      scenes: mainScenes,
      comments: mainComments,
      contributions: mainContributions,
      lastGiftEvent: null,
      unreadCount: 0,
      lastError: null,
    },
    host
  );
}

const LOBBY_DIRECTION_PRESETS = Object.freeze([
  Object.freeze({ label: '深夜电台', prompt: '深夜微光哄睡电台与轻声慢聊' }),
  Object.freeze({ label: '雨夜闲聊', prompt: '窗外雨声白噪音与日常近况闲聊' }),
  Object.freeze({ label: '不插电弹唱', prompt: '安静房间木吉他即兴点歌弹唱' }),
  Object.freeze({ label: '突击连麦', prompt: '熟人好友深夜突击连麦互怼闲聊' }),
]);

/**
 * Creates the 小剧场直播间 (`live`) sub-application controller.
 * Contract: `createLiveSubApp({ getDoc, getWin, notifyIsland }) -> { render(vm, callbacks), resetState() }`
 */
export function createLiveSubApp({ getDoc, getWin, notifyIsland } = {}) {
  const local = {
    selGift: LIVE_GIFTS[0],
    selQty: 1,
    qtyCustom: false,
    pendingGift: null, // { gift, qty }
    lastUserGift: null, // { gift, qty }
    combo: null, // { key, gift, sender, count, el, timerId }
    seenGiftEventIds: new Set(),
    ephemeralComments: [],
    ephemeralContrib: new Map(),
    viewerDelta: 0,
    optimisticLikesDelta: 0,
    lastCommittedLikes: 0,
    giftSheetOpen: false,
    rankSheetOpen: false,
    moreMenuOpen: false,
    closeConfirmOpen: false,
    renderedSceneIds: null,
    renderedCommentKey: null,
    lastLiveCommentsKey: null,
    renderedRankKey: null,
    renderedRoomsKey: null,
    lastRenderedRoomId: null,
    lastChatKey: null,
    directionInputDirty: false,
    directionDraft: '',
    editingHandle: false,
    handleDraft: '',
    ambientRunning: false,
    pureView: false,
    sceneExpanded: false,
    renderedFrameUrl: '',
    frameFadeTimer: null,
  };

  let rootEl = null;
  let refs = null;
  let boundDoc = null;
  let docClickHandler = null;
  let docVisibilityHandler = null;
  let lastVm = null;
  let lastCallbacks = {};
  let lastState = null;
  let lastRawLive = null;

  const activeTimers = new Set();
  const ambientTimers = new Set();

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

  function getTimerApi() {
    const win = resolveWin();
    const setT = win && typeof win.setTimeout === 'function' ? win.setTimeout.bind(win) : setTimeout;
    const clearT = win && typeof win.clearTimeout === 'function' ? win.clearTimeout.bind(win) : clearTimeout;
    return { setT, clearT };
  }

  function scheduleTimer(fn, delay, pool = activeTimers) {
    const { setT } = getTimerApi();
    let handle = null;
    handle = setT(() => {
      pool.delete(handle);
      fn();
    }, delay);
    pool.add(handle);
    return handle;
  }

  function cancelTimer(handle, pool = activeTimers) {
    if (handle === null || handle === undefined) return;
    const { clearT } = getTimerApi();
    clearT(handle);
    pool.delete(handle);
  }

  function stopAmbientLoops() {
    const { clearT } = getTimerApi();
    for (const handle of ambientTimers) {
      clearT(handle);
    }
    ambientTimers.clear();
    local.ambientRunning = false;
  }

  function clearAllTimers() {
    stopAmbientLoops();
    const { clearT } = getTimerApi();
    for (const handle of activeTimers) {
      clearT(handle);
    }
    activeTimers.clear();
    if (local.combo) {
      local.combo.timerId = null;
    }
    local.frameFadeTimer = null;
  }

  function toast(text, kind = 'info') {
    if (typeof notifyIsland === 'function') {
      try {
        notifyIsland(text, kind);
      } catch {
        // Ignore host notification errors.
      }
    }
  }

  function emit(name, payload) {
    const fn = lastCallbacks && typeof lastCallbacks[name] === 'function' ? lastCallbacks[name] : null;
    if (!fn) return false;
    try {
      const res = payload === undefined ? fn() : fn(payload);
      if (res && typeof res.catch === 'function') {
        res.catch((err) => {
          toast(err instanceof Error ? err.message : '操作未能完成', 'error');
        });
      }
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : '操作未能完成', 'error');
      return false;
    }
  }

  function resolvePlayerName() {
    const custom = str(lastState?.playerHandle).trim().replace(/^@+/, '');
    if (custom) return custom;
    const raw = str(lastVm?.userName, '我').trim();
    return raw || '我';
  }

  function resolveStreamerName(live) {
    return str(live?.streamerName).trim() || str(lastVm?.charName).trim() || '主播';
  }

  function resolveStreamerAvatar(live, hostName) {
    const explicit = str(live?.streamerAvatarText).trim();
    return explicit ? firstChar(explicit, '播') : firstChar(hostName, '播');
  }

  function resolveActiveRoomContext(live, rawLive) {
    const isLobby = !live || live.viewMode !== 'room';
    const activeRoom =
      !isLobby && live.activeRoomId && Array.isArray(live.rooms)
        ? live.rooms.find((r) => r.id === live.activeRoomId) || null
        : null;
    const rawRooms = Array.isArray(rawLive?.rooms) ? rawLive.rooms.filter(isObj) : [];
    const rawActiveRoom =
      !isLobby && live?.activeRoomId
        ? rawRooms.find((r) => str(r.id).trim() === live.activeRoomId) || null
        : null;
    const frameUrl = !isLobby
      ? cleanFrameUrl(
          activeRoom?.frameUrl ||
          rawActiveRoom?.frameUrl ||
          live?.frameUrl ||
          rawLive?.frameUrl ||
          ''
        )
      : '';
    const scenes =
      Array.isArray(live?.scenes) && live.scenes.length > 0
        ? live.scenes
        : Array.isArray(activeRoom?.scenes)
          ? activeRoom.scenes
          : [];
    const latestSceneText =
      (scenes.length > 0 ? str(scenes[scenes.length - 1]?.text).trim() : '') ||
      str(activeRoom?.previewSnippet).trim() ||
      str(live?.title).trim() ||
      '直播画面';
    return {
      activeRoom,
      rawActiveRoom,
      frameUrl,
      hasFrame: Boolean(frameUrl),
      scenes,
      latestSceneText,
    };
  }

  function syncImgGenToggleUI(enabled) {
    const isOn = Boolean(enabled);
    if (!refs) return;
    refs.menuImgToggleBtn.classList.toggle('is-on', isOn);
    refs.menuImgToggleBtn.setAttribute('aria-checked', String(isOn));
    refs.continueChip.classList.toggle('has-img-on', isOn);
    refs.continueChipLabel.textContent = isOn ? '续写画面 · 带图' : '续写画面';
  }

  function syncFrameOverlayUI(hasFrameOverride = undefined) {
    if (!rootEl || !refs) return;
    const hasFrame =
      typeof hasFrameOverride === 'boolean'
        ? hasFrameOverride
        : rootEl.dataset.hasFrame === 'true';
    if (!hasFrame) {
      local.pureView = false;
      local.sceneExpanded = false;
    }
    rootEl.dataset.hasFrame = hasFrame ? 'true' : 'false';
    rootEl.dataset.pureView = hasFrame && local.pureView ? 'true' : 'false';
    rootEl.dataset.sceneExpanded =
      hasFrame && !local.pureView && local.sceneExpanded ? 'true' : 'false';

    const doc = rootEl.ownerDocument || resolveDoc();
    refs.pureViewChip.hidden = !hasFrame;
    refs.pureViewChip.classList.toggle('is-active', Boolean(hasFrame && local.pureView));
    refs.pureViewChip.setAttribute('aria-pressed', String(Boolean(hasFrame && local.pureView)));
    refs.pureViewLabel.textContent = local.pureView ? '恢复文字' : '纯享画面';

    refs.inspectFrameChip.hidden = !hasFrame;

    const showExpand = Boolean(hasFrame && !local.pureView);
    refs.sceneExpandBtn.hidden = !showExpand;
    refs.sceneExpandBtn.classList.toggle('is-active', Boolean(showExpand && local.sceneExpanded));
    refs.sceneExpandBtn.setAttribute('aria-pressed', String(Boolean(showExpand && local.sceneExpanded)));
    refs.sceneExpandLabel.textContent = local.sceneExpanded ? '半屏露脸' : '展开读文';
    if (doc && refs.sceneExpandIcon) {
      refs.sceneExpandIcon.replaceChildren(
        createUiSvg(doc, local.sceneExpanded ? 'collapse' : 'expand')
      );
    }
  }

  function openCurrentFrameLightbox() {
    if (!lastState) return;
    const { activeRoom, frameUrl, latestSceneText } = resolveActiveRoomContext(
      lastState,
      lastRawLive
    );
    if (!frameUrl) return;
    const hostName = resolveStreamerName(lastState);
    emit('onOpenMediaLightbox', {
      appId: 'live',
      postId: activeRoom?.id || lastState.activeRoomId || 'live_room',
      authorName: hostName,
      time: 'LIVE',
      caption: latestSceneText,
      url: frameUrl,
      items: [{ mediaIndex: 0, caption: latestSceneText, url: frameUrl }],
    });
  }

  function getMergedContributions(live) {
    const byName = new Map();
    for (const item of live?.contributions || []) {
      if (!item || !item.name || !(item.value > 0)) continue;
      byName.set(item.name, { name: item.name, value: item.value });
    }
    for (const [name, delta] of local.ephemeralContrib.entries()) {
      if (!name || !(delta > 0)) continue;
      const cur = byName.get(name) || { name, value: 0 };
      cur.value += delta;
      byName.set(name, cur);
    }
    return Array.from(byName.values())
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'zh-Hans-CN'))
      .slice(0, 40);
  }

  function renderRankRow(doc, live) {
    if (!refs) return;
    const top3 = getMergedContributions(live).slice(0, 3);
    const rankKey = top3.map((e) => `${e.name}:${e.value}`).join('|');
    if (rankKey === local.renderedRankKey) return;
    local.renderedRankKey = rankKey;
    refs.rankRow.replaceChildren();
    top3.forEach((entry, idx) => {
      const avatar = makeMiniAvatar(doc, entry.name);
      avatar.classList.add(`r${idx + 1}`);
      const badge = makeEl(doc, 'span', 'st-cp-live-rank-badge', String(idx + 1));
      avatar.appendChild(badge);
      refs.rankRow.appendChild(avatar);
    });
  }

  function renderRankSheet(doc, live) {
    if (!refs) return;
    const list = getMergedContributions(live);
    refs.rankList.replaceChildren();

    if (list.length === 0) {
      refs.rankList.appendChild(makeEl(doc, 'div', 'st-cp-live-rank-empty', '本场暂无礼物贡献，送出第一份礼物抢占榜首吧'));
    } else {
      list.forEach((entry, idx) => {
        const row = makeEl(doc, 'div', 'st-cp-live-rank-item');
        const no = makeEl(
          doc,
          'span',
          `st-cp-live-rank-no${idx < 3 ? ` top${idx + 1}` : ''}`,
          String(idx + 1)
        );
        const name = makeEl(doc, 'span', 'st-cp-live-rank-name', entry.name);
        const val = makeEl(doc, 'span', 'st-cp-live-rank-val');
        val.appendChild(createCoinSvg(doc));
        val.appendChild(makeEl(doc, 'span', '', formatCount(entry.value)));
        row.appendChild(no);
        row.appendChild(makeMiniAvatar(doc, entry.name));
        row.appendChild(name);
        row.appendChild(val);
        refs.rankList.appendChild(row);
      });
    }

    const playerName = resolvePlayerName();
    const meIdx = list.findIndex((c) => c.name === playerName);
    refs.rankMe.replaceChildren();
    refs.rankMe.appendChild(makeMiniAvatar(doc, playerName));
    const meText = makeEl(
      doc,
      'span',
      '',
      meIdx < 0
        ? '你还未上榜，送出礼物为主播冲榜吧'
        : `我的排名：第 ${meIdx + 1} 名 · ${formatCount(list[meIdx].value)}`
    );
    refs.rankMe.appendChild(meText);
  }

  function openGiftSheet() {
    if (!refs) return;
    closeMoreMenu();
    closeRankSheet();
    local.giftSheetOpen = true;
    refs.giftMask.classList.add('is-open');
    refs.giftMask.setAttribute('aria-hidden', 'false');
  }

  function closeGiftSheet() {
    if (!refs) return;
    local.giftSheetOpen = false;
    refs.giftMask.classList.remove('is-open');
    refs.giftMask.setAttribute('aria-hidden', 'true');
  }

  function openRankSheet() {
    const doc = resolveDoc();
    if (!refs || !doc) return;
    closeMoreMenu();
    closeGiftSheet();
    local.rankSheetOpen = true;
    renderRankSheet(doc, lastState);
    refs.rankMask.classList.add('is-open');
    refs.rankMask.setAttribute('aria-hidden', 'false');
  }

  function closeRankSheet() {
    if (!refs) return;
    local.rankSheetOpen = false;
    refs.rankMask.classList.remove('is-open');
    refs.rankMask.setAttribute('aria-hidden', 'true');
  }

  function openMoreMenu() {
    if (!refs) return;
    local.moreMenuOpen = true;
    refs.moreMenu.hidden = false;
  }

  function closeMoreMenu() {
    if (!refs) return;
    local.moreMenuOpen = false;
    refs.moreMenu.hidden = true;
  }

  function openCloseConfirm() {
    if (!refs) return;
    closeMoreMenu();
    local.closeConfirmOpen = true;
    refs.closeConfirm.classList.add('is-open');
    refs.closeConfirm.setAttribute('aria-hidden', 'false');
  }

  function closeCloseConfirm() {
    if (!refs) return;
    local.closeConfirmOpen = false;
    refs.closeConfirm.classList.remove('is-open');
    refs.closeConfirm.setAttribute('aria-hidden', 'true');
  }

  function spawnHeart() {
    const doc = resolveDoc();
    if (!refs || !doc) return;
    const box = refs.hearts;
    if (box.children && box.children.length >= 16) return;
    const h = makeEl(doc, 'div', 'st-cp-live-heart');
    h.style.width = `${rand(15, 24).toFixed(1)}px`;
    setCssVar(h, '--hx', `${rand(-60, 12).toFixed(1)}px`);
    setCssVar(h, '--hs', rand(0.75, 1.1).toFixed(2));
    h.style.animationDuration = `${rand(1.5, 2.5).toFixed(2)}s`;
    h.appendChild(createFloatingHeartSvg(doc, pick(HEART_COLORS)));
    h.addEventListener('animationend', () => removeNode(h));
    box.appendChild(h);
    // Fallback cleanup timer for environments without CSS animationend.
    scheduleTimer(() => removeNode(h), 2700);
  }

  function createGiftBanner(doc, gift, sender) {
    const banner = makeEl(doc, 'div', 'st-cp-live-gift-banner');
    banner.appendChild(makeEl(doc, 'span', 'st-cp-live-gb-user', sender));
    banner.appendChild(makeEl(doc, 'span', 'st-cp-live-gb-text', '送出'));
    banner.appendChild(makeEl(doc, 'span', 'st-cp-live-gb-gift', gift.name));
    const iconWrap = makeEl(doc, 'span', 'st-cp-live-gb-icon');
    iconWrap.appendChild(createGiftSvg(doc, gift.id));
    banner.appendChild(iconWrap);
    const comboEl = makeEl(doc, 'b', 'st-cp-live-gb-combo', '×1');
    banner.appendChild(comboEl);
    refs.giftBanners.appendChild(banner);
    trimLeadingChildren(refs.giftBanners, 2);
    return { banner, comboEl };
  }

  function endCombo() {
    if (!local.combo) return;
    cancelTimer(local.combo.timerId);
    const banner = local.combo.banner;
    banner.classList.add('is-leave');
    scheduleTimer(() => removeNode(banner), 380);
    local.combo = null;
    if (refs) refs.comboBtn.hidden = true;
  }

  function updateComboUI() {
    if (!local.combo) return;
    const numEl = local.combo.comboEl;
    numEl.textContent = `×${local.combo.count}`;
    numEl.classList.remove('is-pop');
    // Trigger reflow in real browsers if available.
    void numEl.offsetWidth;
    numEl.classList.add('is-pop');
    if (refs && !refs.comboBtn.hidden && local.combo.sender === resolvePlayerName()) {
      refs.comboNum.textContent = `×${local.combo.count}`;
    }
  }

  function playMidFx(doc, gift) {
    if (!refs) return;
    const fx = makeEl(doc, 'div', 'st-cp-live-mid-fx');
    fx.appendChild(createGiftSvg(doc, gift.id));
    refs.fxStage.appendChild(fx);
    scheduleTimer(() => removeNode(fx), 1550);
  }

  function playPremiumFx(doc, gift, sender) {
    if (!refs) return;
    // Keep only one full-screen premium FX active at a time.
    for (const child of [...(refs.fxStage.children || [])]) {
      if (child.classList && child.classList.contains('st-cp-live-premium-fx')) {
        removeNode(child);
      }
    }
    const fx = makeEl(doc, 'div', 'st-cp-live-premium-fx');
    for (let i = 0; i < 26; i += 1) {
      const star = makeEl(doc, 'span', 'st-cp-live-fx-star');
      setCssVar(star, '--x', `${rand(4, 94).toFixed(1)}%`);
      setCssVar(star, '--y', `${rand(8, 84).toFixed(1)}%`);
      setCssVar(star, '--s', `${rand(2, 5).toFixed(1)}px`);
      star.style.animationDelay = `${rand(0, 1.5).toFixed(2)}s`;
      star.style.animationDuration = `${rand(1.1, 2.1).toFixed(2)}s`;
      fx.appendChild(star);
    }
    const center = makeEl(doc, 'div', 'st-cp-live-fx-center');
    const iconBox = makeEl(doc, 'div', 'st-cp-live-fx-icon');
    iconBox.appendChild(createGiftSvg(doc, gift.id));
    center.appendChild(iconBox);
    center.appendChild(makeEl(doc, 'div', 'st-cp-live-fx-title', gift.name));
    center.appendChild(makeEl(doc, 'div', 'st-cp-live-fx-sender', `${sender} 送出`));
    fx.appendChild(center);
    refs.fxStage.appendChild(fx);
    scheduleTimer(() => removeNode(fx), 3550);
  }

  function playGiftFx({ gift, sender, qty = 1, isPlayer = false }) {
    const doc = resolveDoc();
    if (!doc || !refs || !gift) return;
    const safeQty = Math.max(1, Math.min(LIVE_QTY_MAX, Math.round(Number(qty) || 1)));
    const key = `${sender}|${gift.id}`;

    if (local.combo && local.combo.key === key) {
      local.combo.count += safeQty;
    } else {
      endCombo();
      const { banner, comboEl } = createGiftBanner(doc, gift, sender);
      local.combo = {
        key,
        gift,
        sender,
        count: safeQty,
        banner,
        comboEl,
        timerId: null,
      };
    }

    updateComboUI();
    cancelTimer(local.combo.timerId);
    local.combo.timerId = scheduleTimer(() => endCombo(), 3000);

    if (gift.level >= 3) {
      playPremiumFx(doc, gift, sender);
    } else if (gift.level === 2) {
      playMidFx(doc, gift);
    }

    if (isPlayer) {
      local.lastUserGift = { gift, qty: safeQty };
      refs.comboIcon.replaceChildren(createGiftSvg(doc, gift.id));
      refs.comboNum.textContent = `×${local.combo.count}`;
      refs.comboBtn.hidden = false;
    }
  }

  function buildCommentEl(doc, cmt, isNew = false) {
    const newSuffix = isNew ? ' is-new' : '';
    const item = doc.createElement('div');
    if (cmt.kind === 'sys') {
      item.className = `st-cp-live-cmt st-cp-live-cmt-sys${newSuffix}`;
      item.textContent = cmt.text;
      return item;
    }

    if (cmt.kind === 'gift') {
      item.className = `st-cp-live-cmt st-cp-live-cmt-gift${newSuffix}`;
      if (cmt.lv > 0) {
        item.appendChild(makeEl(doc, 'span', 'st-cp-live-lv-badge', `Lv.${cmt.lv}`));
      }
      item.appendChild(makeEl(doc, 'span', 'st-cp-live-cmt-name', cmt.user || '观众'));
      if (cmt.text) {
        item.appendChild(makeEl(doc, 'span', 'st-cp-live-cmt-text', cmt.text));
      }
      const line = makeEl(doc, 'span', 'st-cp-live-gift-line');
      line.appendChild(makeEl(doc, 'span', '', '送出了'));
      const iconWrap = makeEl(doc, 'span', 'st-cp-live-gl-icon');
      iconWrap.appendChild(createGiftSvg(doc, cmt.giftId || 'heart'));
      line.appendChild(iconWrap);
      line.appendChild(makeEl(doc, 'span', '', cmt.giftName || '小心心'));
      line.appendChild(makeEl(doc, 'span', 'st-cp-live-gift-x', `×${Math.max(1, cmt.qty || 1)}`));
      item.appendChild(line);
      return item;
    }

    item.className = `st-cp-live-cmt${cmt.kind === 'self' ? ' st-cp-live-cmt-self' : ''}${newSuffix}`;
    if (cmt.lv > 0) {
      item.appendChild(makeEl(doc, 'span', 'st-cp-live-lv-badge', `Lv.${cmt.lv}`));
    }
    item.appendChild(makeEl(doc, 'span', 'st-cp-live-cmt-name', cmt.user || '观众'));
    item.appendChild(makeEl(doc, 'span', 'st-cp-live-cmt-text', cmt.text));
    return item;
  }

  function renderComments(doc, live) {
    if (!refs) return;
    const liveComments = Array.isArray(live.comments) ? live.comments : [];
    const liveKey = liveComments.map((c) => c.id).join('|');
    if (liveKey !== local.lastLiveCommentsKey) {
      local.lastLiveCommentsKey = liveKey;
      local.ephemeralComments = [];
    }
    const combined = [...liveComments, ...local.ephemeralComments].slice(-60);
    const key = combined.map((c) => c.id).join('|');
    if (key === local.renderedCommentKey) return;
    const hadRenderedBefore = local.renderedCommentKey !== null;
    const prevIds = hadRenderedBefore
      ? new Set(local.renderedCommentKey.split('|').filter(Boolean))
      : null;
    local.renderedCommentKey = key;

    refs.comments.replaceChildren();
    // Display latest 18 in the rolling overlay (full history kept in state).
    for (const cmt of combined.slice(-18)) {
      const isNew = Boolean(prevIds && !prevIds.has(cmt.id));
      refs.comments.appendChild(buildCommentEl(doc, cmt, isNew));
    }
    refs.comments.scrollTop = refs.comments.scrollHeight || 0;
  }

  function pushEphemeralComment(cmt) {
    const doc = resolveDoc();
    if (!doc || !lastState) return;
    local.ephemeralComments.push(cmt);
    if (local.ephemeralComments.length > 24) {
      local.ephemeralComments = local.ephemeralComments.slice(-24);
    }
    renderComments(doc, lastState);
  }

  function pushLocalDemoJoin() {
    const user = pick(AMBIENT_USERS);
    local.viewerDelta += Math.floor(rand(1, 5));
    if (refs && lastState) {
      refs.viewerCount.textContent = formatCount(Math.max(0, lastState.onlineCount + local.viewerDelta));
    }
    pushEphemeralComment({
      id: `ep_join_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'sys',
      user: '',
      lv: 0,
      text: `${user.name} 来了`,
      giftId: '',
      giftName: '',
      giftPrice: 0,
      giftLevel: 0,
      qty: 0,
    });
  }

  function pushLocalDemoComment() {
    const user = pick(AMBIENT_USERS);
    pushEphemeralComment({
      id: `ep_cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'chat',
      user: user.name,
      lv: user.lv,
      text: pick(AMBIENT_COMMENTS),
      giftId: '',
      giftName: '',
      giftPrice: 0,
      giftLevel: 0,
      qty: 0,
    });
  }

  function pushLocalDemoGift(forceGiftId = '') {
    const doc = resolveDoc();
    if (!doc || !lastState) return;
    if (!forceGiftId && local.combo && local.combo.sender === resolvePlayerName()) {
      return;
    }
    const user = pick(AMBIENT_USERS);
    const gift = forceGiftId
      ? resolveLiveGift(forceGiftId) || LIVE_GIFTS[LIVE_GIFTS.length - 1]
      : pick(LIVE_GIFTS.filter((g) => g.level <= 2));
    const qty = forceGiftId ? 1 : pick([1, 1, 1, 10]);
    const message = pick(AMBIENT_GIFT_MESSAGES);

    playGiftFx({ gift, sender: user.name, qty, isPlayer: false });

    const prev = local.ephemeralContrib.get(user.name) || 0;
    local.ephemeralContrib.set(user.name, prev + gift.price * qty);
    renderRankRow(doc, lastState);
    if (local.rankSheetOpen) renderRankSheet(doc, lastState);

    pushEphemeralComment({
      id: `ep_gft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'gift',
      user: user.name,
      lv: user.lv,
      text: message,
      giftId: gift.id,
      giftName: gift.name,
      giftPrice: gift.price,
      giftLevel: gift.level,
      qty,
    });
  }

  function shouldRunAmbient(vm, live) {
    if (!live || live.viewMode !== 'room' || live.status !== 'live' || !live.ambientOn) return false;
    if (vm && vm.isOpen === false) return false;
    const doc = resolveDoc();
    if (doc && doc.hidden === true) return false;
    return true;
  }

  function startAmbientLoops() {
    if (local.ambientRunning) return;
    local.ambientRunning = true;

    const loop = (fn, baseMs) => {
      const tick = () => {
        if (!local.ambientRunning) return;
        if (lastState && shouldRunAmbient(lastVm, lastState)) {
          fn();
          scheduleTimer(tick, Math.round(baseMs * rand(0.7, 1.5)), ambientTimers);
        } else {
          stopAmbientLoops();
        }
      };
      scheduleTimer(tick, Math.round(baseMs * rand(0.5, 1.1)), ambientTimers);
    };

    // Keep online viewer counter subtly alive without injecting fake canned danmaku out of sync with AI scene continuations.
    loop(() => {
      local.viewerDelta += Math.round(rand(-5, 8));
      if (refs && lastState) {
        refs.viewerCount.textContent = formatCount(Math.max(120, lastState.onlineCount + local.viewerDelta));
      }
    }, 6500);
  }

  function syncAmbientLoops(vm, live) {
    if (shouldRunAmbient(vm, live)) {
      startAmbientLoops();
    } else {
      stopAmbientLoops();
    }
  }

  function setPendingGift(gift, qty) {
    const doc = resolveDoc();
    if (!doc || !refs || !gift) return;
    const safeQty = Math.max(1, Math.min(LIVE_QTY_MAX, Math.round(Number(qty) || 1)));
    local.pendingGift = { gift, qty: safeQty };
    refs.pgIcon.replaceChildren(createGiftSvg(doc, gift.id));
    refs.pgQty.textContent = `×${safeQty}`;
    refs.pendingGift.hidden = false;
    refs.chatInput.placeholder = '说点什么，随礼物一起发送…';
  }

  function clearPendingGift() {
    if (!refs) return;
    local.pendingGift = null;
    refs.pendingGift.hidden = true;
    refs.chatInput.placeholder = '和大家说点什么…';
  }

  function resolveSelectedQty() {
    if (!local.qtyCustom || !refs) return local.selQty;
    const parsed = parseInt(refs.qtyInput.value, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return 1;
    return Math.min(LIVE_QTY_MAX, parsed);
  }

  function handleSend() {
    if (!refs) return;
    const text = str(refs.chatInput.value).trim();
    const pg = local.pendingGift;
    if (!text && !pg) return;

    const playerName = resolvePlayerName();
    if (pg) {
      playGiftFx({
        gift: pg.gift,
        sender: playerName,
        qty: pg.qty,
        isPlayer: true,
      });
      clearPendingGift();
    }

    refs.chatInput.value = '';
    emit('onSendLiveComment', {
      text,
      giftId: pg ? pg.gift.id : '',
      qty: pg ? pg.qty : 1,
      deliveryMode: 'silent_refresh',
      triggerAi: true,
    });
  }

  function clearRoomEphemeralOverlays() {
    endCombo();
    local.ephemeralComments = [];
    local.ephemeralContrib.clear();
    local.viewerDelta = 0;
    local.optimisticLikesDelta = 0;
    local.renderedSceneIds = null;
    local.renderedCommentKey = null;
    local.lastLiveCommentsKey = null;
    local.renderedRankKey = null;
    if (refs) {
      refs.scene.replaceChildren();
      refs.comments.replaceChildren();
      refs.giftBanners.replaceChildren();
      refs.hearts.replaceChildren();
      refs.fxStage.replaceChildren();
      refs.comboBtn.hidden = true;
    }
  }

  function triggerLobbyRefresh(overrideDirection = undefined) {
    if (!refs) return;
    if (typeof overrideDirection === 'string') {
      local.directionDraft = overrideDirection;
      local.directionInputDirty = true;
      refs.lobbyDirInput.value = overrideDirection;
      refs.lobbyDirClear.hidden = !overrideDirection.trim();
    }
    const direction = str(refs.lobbyDirInput.value).trim();
    local.directionDraft = direction;
    emit('onRefreshLiveLobby', { direction });
  }

  function returnToLobby() {
    stopAmbientLoops();
    clearRoomEphemeralOverlays();
    local.pureView = false;
    local.sceneExpanded = false;
    closeGiftSheet();
    closeRankSheet();
    closeMoreMenu();
    closeCloseConfirm();
    if (!emit('onSelectLiveRoom', { roomId: '' })) {
      emit('onSwitchScreen', 'home');
    }
  }

  function renderLobbyCards(doc, live, rawLive = null) {
    if (!refs) return;
    const rooms = Array.isArray(live.rooms) ? live.rooms : [];
    const rawRooms = Array.isArray(rawLive?.rooms) ? rawLive.rooms.filter(isObj) : [];
    const rawFrameById = new Map();
    for (const rr of rawRooms) {
      const rid = str(rr.id).trim();
      if (rid && typeof rr.frameUrl === 'string') {
        rawFrameById.set(rid, rr.frameUrl);
      }
    }
    const key = rooms
      .map((r) => {
        const cf = cleanFrameUrl(r.frameUrl || rawFrameById.get(r.id) || '');
        return `${r.id}|${r.hostName}|${r.hostTag}|${r.title}|${r.status}|${r.onlineCount}|${r.coverTone}|${r.previewSnippet}|${cf}`;
      })
      .join('||');
    if (key === local.renderedRoomsKey) return;
    local.renderedRoomsKey = key;

    refs.lobbyGrid.replaceChildren();
    if (rooms.length === 0) {
      refs.lobbyGrid.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-live-lobby-empty',
          '暂无正在开播的频道，输入想看的方向或点击右上角刷新试试吧。'
        )
      );
      return;
    }

    for (const room of rooms) {
      const cardFrameUrl = cleanFrameUrl(room.frameUrl || rawFrameById.get(room.id) || '');
      const card = makeEl(
        doc,
        'button',
        `st-cp-live-card${cardFrameUrl ? ' has-cover' : ''}`
      );
      card.type = 'button';
      card.dataset.roomId = room.id;
      card.dataset.tone = room.coverTone || 'amber';
      card.setAttribute('aria-label', `进入 ${room.hostName} 的直播间：${room.title}`);

      if (cardFrameUrl) {
        const coverImg = makeEl(doc, 'img', 'st-cp-live-card-cover');
        coverImg.src = cardFrameUrl;
        coverImg.alt = '';
        coverImg.loading = 'lazy';
        coverImg.decoding = 'async';
        coverImg.draggable = false;
        card.appendChild(coverImg);
      }

      const topRow = makeEl(doc, 'div', 'st-cp-live-card-top');
      const badge = makeEl(doc, 'span', 'st-cp-live-card-badge');
      const dot = makeEl(
        doc,
        'span',
        `st-cp-live-card-dot${room.status === 'ended' ? ' is-ended' : ''}`
      );
      badge.appendChild(dot);
      badge.appendChild(
        makeEl(
          doc,
          'span',
          '',
          room.status === 'ended' ? '已下播' : `LIVE · ${formatCount(room.onlineCount)}`
        )
      );
      topRow.appendChild(badge);

      if (room.hostTag) {
        topRow.appendChild(makeEl(doc, 'span', 'st-cp-live-card-tag', room.hostTag));
      }
      card.appendChild(topRow);

      if (room.previewSnippet) {
        card.appendChild(makeEl(doc, 'div', 'st-cp-live-card-preview', room.previewSnippet));
      }

      const foot = makeEl(doc, 'div', 'st-cp-live-card-foot');
      foot.appendChild(makeEl(doc, 'div', 'st-cp-live-card-title', room.title));
      const hostRow = makeEl(doc, 'div', 'st-cp-live-card-host');
      hostRow.appendChild(makeMiniAvatar(doc, room.hostName));
      hostRow.appendChild(makeEl(doc, 'span', 'st-cp-live-card-hostname', room.hostName));
      foot.appendChild(hostRow);
      card.appendChild(foot);

      card.addEventListener('click', () => {
        emit('onSelectLiveRoom', { roomId: room.id });
      });

      refs.lobbyGrid.appendChild(card);
    }
  }

  function renderScenes(doc, live) {
    if (!refs) return;
    const scenes = Array.isArray(live.scenes) ? live.scenes : [];
    const nextIds = scenes.map((s) => s.id);
    const prevIds = Array.isArray(local.renderedSceneIds) ? local.renderedSceneIds : null;

    const isAppendOnly =
      prevIds !== null &&
      nextIds.length >= prevIds.length &&
      prevIds.every((id, idx) => nextIds[idx] === id);

    if (scenes.length === 0) {
      local.renderedSceneIds = [];
      refs.scene.replaceChildren(
        makeEl(doc, 'div', 'st-cp-live-scene-empty', '镜头正在对焦……点击右上角「···」或下方「续写画面」推进直播小剧场。')
      );
      return;
    }

    if (isAppendOnly && prevIds.length > 0 && nextIds.length === prevIds.length) {
      return;
    }

    const box = refs.scene;
    if (!isAppendOnly || prevIds.length === 0) {
      refs.scene.replaceChildren();
      for (const sc of scenes) {
        const p = makeEl(doc, 'p', '', sc.text);
        p.dataset.sceneId = sc.id;
        refs.scene.appendChild(p);
      }
      local.renderedSceneIds = nextIds;
      box.scrollTop = box.scrollHeight || 0;
      return;
    }

    const nearBottom =
      !box.scrollHeight ||
      !box.clientHeight ||
      box.scrollHeight - (box.scrollTop || 0) - box.clientHeight < 140;

    if (nextIds.length > prevIds.length) {
      for (let i = prevIds.length; i < scenes.length; i += 1) {
        const sc = scenes[i];
        const p = makeEl(doc, 'p', 'is-new', sc.text);
        p.dataset.sceneId = sc.id;
        refs.scene.appendChild(p);
      }
      local.renderedSceneIds = nextIds;
      if (nearBottom) {
        if (typeof box.scrollTo === 'function') {
          box.scrollTo({ top: box.scrollHeight || 0, behavior: 'smooth' });
        } else {
          box.scrollTop = box.scrollHeight || 0;
        }
      }
      return;
    }

    local.renderedSceneIds = nextIds;
  }

  function detachDocListeners() {
    if (!boundDoc) return;
    if (typeof boundDoc.removeEventListener === 'function') {
      if (docClickHandler) boundDoc.removeEventListener('click', docClickHandler);
      if (docVisibilityHandler) boundDoc.removeEventListener('visibilitychange', docVisibilityHandler);
    }
    boundDoc = null;
    docClickHandler = null;
    docVisibilityHandler = null;
  }

  function attachDocListeners(doc) {
    if (boundDoc === doc) return;
    detachDocListeners();
    boundDoc = doc;

    docClickHandler = (e) => {
      if (!local.moreMenuOpen || !refs) return;
      const target = e?.target;
      const inMenu =
        refs.moreMenu && typeof refs.moreMenu.contains === 'function' && refs.moreMenu.contains(target);
      const inBtn =
        refs.moreBtn && typeof refs.moreBtn.contains === 'function' && refs.moreBtn.contains(target);
      if (!inMenu && !inBtn) {
        closeMoreMenu();
      }
    };

    docVisibilityHandler = () => {
      if (!lastState) return;
      syncAmbientLoops(lastVm, lastState);
    };

    if (typeof doc.addEventListener === 'function') {
      doc.addEventListener('click', docClickHandler);
      doc.addEventListener('visibilitychange', docVisibilityHandler);
    }
  }

  function buildShell(doc) {
    const root = makeEl(doc, 'section', 'st-cp-app st-cp-live');
    root.setAttribute('aria-label', '小剧场直播间');

    /* ---------------------------------------------------------------------- *
     * Layer A: TikTok LIVE Discovery Lobby (viewMode === 'lobby')
     * ---------------------------------------------------------------------- */
    const lobbyView = makeEl(doc, 'div', 'st-cp-live-lobby');

    const lobbyTop = makeEl(doc, 'header', 'st-cp-live-lobby-top');
    const lobbyLeft = makeEl(doc, 'div', 'st-cp-live-lobby-left');
    const lobbyHomeBtn = makeEl(doc, 'button', 'st-cp-live-lobby-home-btn');
    lobbyHomeBtn.type = 'button';
    lobbyHomeBtn.setAttribute('aria-label', '返回桌面');
    lobbyHomeBtn.title = '返回桌面';
    lobbyHomeBtn.appendChild(createUiSvg(doc, 'back'));
    lobbyHomeBtn.addEventListener('click', () => {
      emit('onSwitchScreen', 'home');
    });
    lobbyLeft.appendChild(lobbyHomeBtn);

    const lobbyHandleBtn = makeEl(doc, 'button', 'st-cp-live-handle-pill');
    lobbyHandleBtn.type = 'button';
    lobbyHandleBtn.setAttribute('aria-label', '设置直播网名');
    lobbyHandleBtn.title = '点击自定义直播间发言网名';
    const lobbyHandlePrefix = makeEl(doc, 'span', 'st-cp-live-handle-pill__at', '@');
    const lobbyHandleName = makeEl(doc, 'span', 'st-cp-live-handle-pill__name', '我');
    const lobbyHandleEditIcon = makeEl(doc, 'span', 'st-cp-live-handle-pill__edit', '✎');
    lobbyHandleBtn.appendChild(lobbyHandlePrefix);
    lobbyHandleBtn.appendChild(lobbyHandleName);
    lobbyHandleBtn.appendChild(lobbyHandleEditIcon);

    const lobbyHandleForm = makeEl(doc, 'form', 'st-cp-live-handle-form');
    lobbyHandleForm.hidden = true;
    lobbyHandleForm.appendChild(makeEl(doc, 'span', 'st-cp-live-handle-pill__at', '@'));
    const lobbyHandleInput = doc.createElement('input');
    lobbyHandleInput.type = 'text';
    lobbyHandleInput.className = 'st-cp-live-handle-input';
    lobbyHandleInput.maxLength = 24;
    lobbyHandleInput.placeholder = '输入直播网名';
    lobbyHandleInput.setAttribute('aria-label', '自定义 TikTok 直播网名');
    const lobbyHandleSave = makeEl(doc, 'button', 'st-cp-live-handle-save', '保存');
    lobbyHandleSave.type = 'submit';
    const lobbyHandleCancel = makeEl(doc, 'button', 'st-cp-live-handle-cancel', '✕');
    lobbyHandleCancel.type = 'button';
    lobbyHandleCancel.setAttribute('aria-label', '取消修改网名');
    lobbyHandleForm.appendChild(lobbyHandleInput);
    lobbyHandleForm.appendChild(lobbyHandleSave);
    lobbyHandleForm.appendChild(lobbyHandleCancel);

    lobbyLeft.appendChild(lobbyHandleBtn);
    lobbyLeft.appendChild(lobbyHandleForm);
    lobbyTop.appendChild(lobbyLeft);

    const lobbyBrand = makeEl(doc, 'div', 'st-cp-live-lobby-brand');
    const lobbyPill = makeEl(doc, 'span', 'st-cp-live-lobby-pill');
    lobbyPill.appendChild(makeEl(doc, 'span', 'st-cp-live-lobby-pill-dot'));
    lobbyPill.appendChild(makeEl(doc, 'span', '', 'LIVE'));
    lobbyBrand.appendChild(lobbyPill);
    lobbyBrand.appendChild(makeEl(doc, 'span', 'st-cp-live-lobby-title', '发现直播'));
    lobbyTop.appendChild(lobbyBrand);

    const lobbyActions = makeEl(doc, 'div', 'st-cp-live-lobby-actions');
    const lobbyRefreshBtn = makeEl(doc, 'button', 'st-cp-live-lobby-refresh-btn');
    lobbyRefreshBtn.type = 'button';
    lobbyRefreshBtn.setAttribute('aria-label', '刷新直播大厅');
    lobbyRefreshBtn.title = '刷新直播大厅';
    lobbyRefreshBtn.appendChild(createUiSvg(doc, 'refresh'));
    lobbyRefreshBtn.addEventListener('click', () => {
      triggerLobbyRefresh();
    });
    lobbyActions.appendChild(lobbyRefreshBtn);

    const lobbyCloseBtn = makeEl(doc, 'button', 'st-cp-live-lobby-close-btn');
    lobbyCloseBtn.type = 'button';
    lobbyCloseBtn.setAttribute('aria-label', '收起手机');
    lobbyCloseBtn.title = '收起手机';
    lobbyCloseBtn.appendChild(createUiSvg(doc, 'close'));
    lobbyCloseBtn.addEventListener('click', () => {
      emit('onToggleOpen', false);
    });
    lobbyActions.appendChild(lobbyCloseBtn);
    lobbyTop.appendChild(lobbyActions);
    lobbyView.appendChild(lobbyTop);

    const lobbyDirBox = makeEl(doc, 'div', 'st-cp-live-lobby-dir-box');
    const lobbyDirBar = makeEl(doc, 'div', 'st-cp-live-lobby-dir-bar');
    const lobbyDirIcon = makeEl(doc, 'span', 'st-cp-live-lobby-dir-icon');
    lobbyDirIcon.appendChild(createUiSvg(doc, 'sparkles'));
    lobbyDirBar.appendChild(lobbyDirIcon);

    const lobbyDirInput = doc.createElement('input');
    lobbyDirInput.type = 'text';
    lobbyDirInput.className = 'st-cp-live-lobby-dir-input';
    lobbyDirInput.placeholder = '输入想刷的方向，如：深夜电台闲聊…';
    lobbyDirInput.maxLength = 100;
    lobbyDirInput.autocomplete = 'off';
    lobbyDirInput.setAttribute('aria-label', '直播刷新方向');
    lobbyDirInput.setAttribute('data-live-focus', 'lobby-dir');

    const lobbyDirClear = makeEl(doc, 'button', 'st-cp-live-lobby-dir-clear', '✕');
    lobbyDirClear.type = 'button';
    lobbyDirClear.hidden = true;
    lobbyDirClear.setAttribute('aria-label', '清空方向');

    lobbyDirInput.addEventListener('input', () => {
      local.directionInputDirty = true;
      local.directionDraft = lobbyDirInput.value;
      lobbyDirClear.hidden = !lobbyDirInput.value.trim();
    });
    lobbyDirInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        triggerLobbyRefresh();
      }
    });
    lobbyDirClear.addEventListener('click', () => {
      lobbyDirInput.value = '';
      local.directionDraft = '';
      local.directionInputDirty = true;
      lobbyDirClear.hidden = true;
    });

    const lobbyDirGo = makeEl(doc, 'button', 'st-cp-live-lobby-dir-go', '定向刷');
    lobbyDirGo.type = 'button';
    lobbyDirGo.addEventListener('click', () => {
      triggerLobbyRefresh();
    });

    lobbyDirBar.appendChild(lobbyDirInput);
    lobbyDirBar.appendChild(lobbyDirClear);
    lobbyDirBar.appendChild(lobbyDirGo);
    lobbyDirBox.appendChild(lobbyDirBar);

    const lobbyChipsRow = makeEl(doc, 'div', 'st-cp-live-lobby-chips');
    const lobbyPresetChips = [];
    for (const preset of LOBBY_DIRECTION_PRESETS) {
      const chip = makeEl(doc, 'button', 'st-cp-live-lobby-chip', preset.label);
      chip.type = 'button';
      chip.dataset.direction = preset.prompt;
      chip.addEventListener('click', () => {
        triggerLobbyRefresh(preset.prompt);
      });
      lobbyPresetChips.push(chip);
      lobbyChipsRow.appendChild(chip);
    }
    lobbyDirBox.appendChild(lobbyChipsRow);
    lobbyView.appendChild(lobbyDirBox);

    const lobbyStatus = makeEl(doc, 'div', 'st-cp-live-lobby-status', '正在为你搜寻直播频道…');
    lobbyStatus.hidden = true;
    lobbyView.appendChild(lobbyStatus);

    const lobbyError = makeEl(doc, 'div', 'st-cp-live-lobby-error');
    lobbyError.hidden = true;
    lobbyView.appendChild(lobbyError);

    const lobbyScroll = makeEl(doc, 'div', 'st-cp-live-lobby-scroll');
    const lobbyGrid = makeEl(doc, 'div', 'st-cp-live-lobby-grid');
    lobbyScroll.appendChild(lobbyGrid);
    lobbyView.appendChild(lobbyScroll);
    root.appendChild(lobbyView);

    /* ---------------------------------------------------------------------- *
     * Layer B: Active Live Room (viewMode === 'room')
     * ---------------------------------------------------------------------- */
    const roomView = makeEl(doc, 'div', 'st-cp-live-room-view');

    // Background atmospheric layers
    roomView.appendChild(makeEl(doc, 'div', 'st-cp-live-bg'));
    roomView.appendChild(makeEl(doc, 'div', 'st-cp-live-bg-light'));

    // Full-bleed 9:16 Live Frame Layer (above bg-light, with 3-zone optical scrim)
    const liveFrame = makeEl(doc, 'div', 'st-cp-live-frame');
    liveFrame.hidden = true;
    const liveFrameImg = makeEl(doc, 'img', 'st-cp-live-frame__img');
    liveFrameImg.alt = '';
    liveFrameImg.decoding = 'async';
    liveFrameImg.draggable = false;
    const liveFrameScrim = makeEl(doc, 'div', 'st-cp-live-frame__scrim');
    liveFrame.appendChild(liveFrameImg);
    liveFrame.appendChild(liveFrameScrim);
    liveFrame.addEventListener('click', () => {
      if (local.moreMenuOpen) {
        closeMoreMenu();
        return;
      }
      if (!rootEl || rootEl.dataset.hasFrame !== 'true') return;
      local.pureView = !local.pureView;
      syncFrameOverlayUI(true);
    });
    roomView.appendChild(liveFrame);

    roomView.appendChild(makeEl(doc, 'div', 'st-cp-live-bg-vignette'));
    roomView.appendChild(makeEl(doc, 'div', 'st-cp-live-bg-noise'));

    // Scene text container
    const scene = makeEl(doc, 'div', 'st-cp-live-scene');
    roomView.appendChild(scene);

    // Top bar
    const top = makeEl(doc, 'header', 'st-cp-live-top');
    const topLeft = makeEl(doc, 'div', 'st-cp-live-top-left');

    const backBtn = makeEl(doc, 'button', 'st-cp-live-back-btn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回直播大厅');
    backBtn.title = '返回直播大厅';
    backBtn.appendChild(createUiSvg(doc, 'back'));
    backBtn.addEventListener('click', returnToLobby);
    topLeft.appendChild(backBtn);

    const openHandleEditor = (focusTarget) => {
      local.editingHandle = true;
      local.handleDraft = resolvePlayerName();
      lobbyHandleInput.value = local.handleDraft;
      lobbyHandleBtn.hidden = true;
      lobbyHandleForm.hidden = false;
      if (refs?.lobbyBrand) refs.lobbyBrand.hidden = true;
      if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
    };
    const closeHandleEditor = () => {
      local.editingHandle = false;
      if (doc && doc.activeElement === lobbyHandleInput && typeof lobbyHandleInput.blur === 'function') {
        try { lobbyHandleInput.blur(); } catch { /* ignore */ }
      }
      lobbyHandleBtn.hidden = false;
      lobbyHandleForm.hidden = true;
      if (refs?.lobbyBrand) refs.lobbyBrand.hidden = false;
    };
    const commitHandleEditor = (rawVal) => {
      const cleaned = str(rawVal).trim().replace(/^@+/, '');
      closeHandleEditor();
      emit('onSetLivePlayerHandle', { handle: cleaned });
    };

    lobbyHandleBtn.addEventListener('click', () => openHandleEditor(lobbyHandleInput));
    lobbyHandleCancel.addEventListener('click', closeHandleEditor);
    lobbyHandleInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeHandleEditor(); }
    });
    lobbyHandleForm.addEventListener('submit', (e) => {
      e.preventDefault();
      commitHandleEditor(lobbyHandleInput.value);
    });

    const hostPill = makeEl(doc, 'div', 'st-cp-live-host-pill');
    const hostAvatar = makeEl(doc, 'div', 'st-cp-live-avatar', '播');
    const hostMeta = makeEl(doc, 'div', 'st-cp-live-host-meta');
    const hostName = makeEl(doc, 'div', 'st-cp-live-host-name', '主播');
    const hostSub = makeEl(doc, 'div', 'st-cp-live-host-sub');
    const liveDot = makeEl(doc, 'span', 'st-cp-live-dot');
    const hostStatusText = makeEl(doc, 'span', '', '直播中');
    hostSub.appendChild(liveDot);
    hostSub.appendChild(hostStatusText);
    hostMeta.appendChild(hostName);
    hostMeta.appendChild(hostSub);

    const followBtn = makeEl(doc, 'button', 'st-cp-live-follow-btn', '关注');
    followBtn.type = 'button';
    followBtn.setAttribute('aria-pressed', 'false');
    followBtn.addEventListener('click', () => {
      const nextFollowed = !(lastState && lastState.followed);
      emit('onToggleLiveFollow', { followed: nextFollowed, deliveryMode: 'local' });
    });

    hostPill.appendChild(hostAvatar);
    hostPill.appendChild(hostMeta);
    hostPill.appendChild(followBtn);
    topLeft.appendChild(hostPill);
    top.appendChild(topLeft);

    const topRight = makeEl(doc, 'div', 'st-cp-live-top-right');
    const rankRow = makeEl(doc, 'button', 'st-cp-live-rank-row');
    rankRow.type = 'button';
    rankRow.setAttribute('aria-label', '贡献榜');
    rankRow.addEventListener('click', openRankSheet);
    topRight.appendChild(rankRow);

    const viewersPill = makeEl(doc, 'button', 'st-cp-live-viewers-pill');
    viewersPill.type = 'button';
    viewersPill.setAttribute('aria-label', '在线观众与贡献榜');
    viewersPill.appendChild(createUiSvg(doc, 'viewers'));
    const viewerCount = makeEl(doc, 'span', '', '0');
    viewersPill.appendChild(viewerCount);
    viewersPill.addEventListener('click', openRankSheet);
    topRight.appendChild(viewersPill);

    const refreshBtn = makeEl(doc, 'button', 'st-cp-live-refresh-btn');
    refreshBtn.type = 'button';
    refreshBtn.setAttribute('aria-label', '刷新直播画面');
    refreshBtn.title = '刷新直播画面';
    refreshBtn.appendChild(createUiSvg(doc, 'refresh'));
    refreshBtn.addEventListener('click', () => {
      emit('onRefreshLiveRoom', { action: 'continue', deliveryMode: 'silent_refresh' });
    });
    topRight.appendChild(refreshBtn);

    const moreBtn = makeEl(doc, 'button', 'st-cp-live-icon-btn');
    moreBtn.type = 'button';
    moreBtn.setAttribute('aria-label', '更多菜单');
    moreBtn.appendChild(createUiSvg(doc, 'more'));
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (local.moreMenuOpen) closeMoreMenu();
      else openMoreMenu();
    });
    topRight.appendChild(moreBtn);

    const closeBtn = makeEl(doc, 'button', 'st-cp-live-icon-btn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭直播间');
    closeBtn.appendChild(createUiSvg(doc, 'close'));
    closeBtn.addEventListener('click', openCloseConfirm);
    topRight.appendChild(closeBtn);

    top.appendChild(topRight);
    roomView.appendChild(top);

    // Room subtitle & generating indicator bar
    const subbar = makeEl(doc, 'div', 'st-cp-live-subbar');
    const titlePill = makeEl(doc, 'div', 'st-cp-live-title-pill', '深夜小剧场直播');
    const genPill = makeEl(doc, 'div', 'st-cp-live-gen-pill', '镜头推进中…');
    genPill.hidden = true;
    subbar.appendChild(titlePill);
    subbar.appendChild(genPill);
    roomView.appendChild(subbar);

    const errorBar = makeEl(doc, 'div', 'st-cp-live-error-bar');
    errorBar.hidden = true;
    roomView.appendChild(errorBar);

    // More menu (redesigned around 续写同步生图)
    const moreMenu = makeEl(doc, 'div', 'st-cp-live-more-menu');
    moreMenu.hidden = true;
    moreMenu.setAttribute('role', 'menu');

    moreMenu.appendChild(makeEl(doc, 'div', 'st-cp-live-menu-label', '直播画面与生图'));

    const menuImgToggleBtn = makeEl(doc, 'button', 'st-cp-live-menu-toggle');
    menuImgToggleBtn.type = 'button';
    menuImgToggleBtn.setAttribute('role', 'menuitemcheckbox');
    menuImgToggleBtn.setAttribute('aria-checked', 'false');
    menuImgToggleBtn.dataset.act = 'toggle_live_img';
    const menuToggleCopy = makeEl(doc, 'span', 'st-cp-live-menu-toggle__copy');
    menuToggleCopy.appendChild(makeEl(doc, 'span', 'st-cp-live-menu-toggle__title', '续写同步生图'));
    menuToggleCopy.appendChild(
      makeEl(doc, 'span', 'st-cp-live-menu-toggle__sub', '同步开关直播预设生图与 CoT 条目')
    );
    const menuSwitch = makeEl(doc, 'span', 'st-cp-live-menu-switch');
    menuSwitch.setAttribute('aria-hidden', 'true');
    menuSwitch.appendChild(makeEl(doc, 'span', 'st-cp-live-menu-switch__knob'));
    menuImgToggleBtn.appendChild(menuToggleCopy);
    menuImgToggleBtn.appendChild(menuSwitch);
    menuImgToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextEnabled = !Boolean(lastVm?.liveImageGenEnabled);
      if (lastVm) {
        lastVm = { ...lastVm, liveImageGenEnabled: nextEnabled };
      }
      syncImgGenToggleUI(nextEnabled);
      emit('onToggleLiveImageGen', { enabled: nextEnabled });
    });
    moreMenu.appendChild(menuImgToggleBtn);

    moreMenu.appendChild(makeEl(doc, 'div', 'st-cp-live-menu-sep'));

    const menuRerollFrameBtn = makeEl(
      doc,
      'button',
      'st-cp-live-menu-btn',
      '↻ 重Roll当前画面（仅刷图）'
    );
    menuRerollFrameBtn.type = 'button';
    menuRerollFrameBtn.setAttribute('role', 'menuitem');
    menuRerollFrameBtn.dataset.act = 'reroll_live_frame';
    menuRerollFrameBtn.title = '保持当前提示词不变，仅换随机种子重新画图（省 LLM）';
    menuRerollFrameBtn.hidden = true;
    menuRerollFrameBtn.addEventListener('click', () => {
      closeMoreMenu();
      const { activeRoom } = resolveActiveRoomContext(lastState, lastRawLive);
      emit('onGenerateLiveFrame', {
        roomId: activeRoom?.id || lastState?.activeRoomId || '',
        rerollImageOnly: true,
      });
    });
    moreMenu.appendChild(menuRerollFrameBtn);

    const menuGenFrameBtn = makeEl(doc, 'button', 'st-cp-live-menu-btn', '立即生成当前画面');
    menuGenFrameBtn.type = 'button';
    menuGenFrameBtn.setAttribute('role', 'menuitem');
    menuGenFrameBtn.dataset.act = 'gen_live_frame';
    menuGenFrameBtn.addEventListener('click', () => {
      closeMoreMenu();
      const { activeRoom } = resolveActiveRoomContext(lastState, lastRawLive);
      emit('onGenerateLiveFrame', {
        roomId: activeRoom?.id || lastState?.activeRoomId || '',
        rerollImageOnly: false,
      });
    });
    moreMenu.appendChild(menuGenFrameBtn);

    const menuLightboxBtn = makeEl(doc, 'button', 'st-cp-live-menu-btn', '查看原图 / 改词重绘');
    menuLightboxBtn.type = 'button';
    menuLightboxBtn.setAttribute('role', 'menuitem');
    menuLightboxBtn.dataset.act = 'open_lightbox';
    menuLightboxBtn.hidden = true;
    menuLightboxBtn.addEventListener('click', () => {
      closeMoreMenu();
      openCurrentFrameLightbox();
    });
    moreMenu.appendChild(menuLightboxBtn);

    const menuPlanBtn = makeEl(
      doc,
      'button',
      'st-cp-live-menu-btn st-cp-live-menu-plan',
      '相机直播画图方案 ›'
    );
    menuPlanBtn.type = 'button';
    menuPlanBtn.setAttribute('role', 'menuitem');
    menuPlanBtn.dataset.act = 'open_camera_plan';
    menuPlanBtn.addEventListener('click', () => {
      closeMoreMenu();
      emit('onOpenCameraLivePlan');
    });
    moreMenu.appendChild(menuPlanBtn);

    const menuClearSep = makeEl(doc, 'div', 'st-cp-live-menu-sep');
    menuClearSep.hidden = true;
    moreMenu.appendChild(menuClearSep);

    const menuClearFrameBtn = makeEl(
      doc,
      'button',
      'st-cp-live-menu-btn is-danger',
      '切回纯文字背景'
    );
    menuClearFrameBtn.type = 'button';
    menuClearFrameBtn.setAttribute('role', 'menuitem');
    menuClearFrameBtn.dataset.act = 'clear_live_frame';
    menuClearFrameBtn.hidden = true;
    menuClearFrameBtn.addEventListener('click', () => {
      closeMoreMenu();
      local.pureView = false;
      local.sceneExpanded = false;
      syncFrameOverlayUI();
      const { activeRoom } = resolveActiveRoomContext(lastState, lastRawLive);
      emit('onClearLiveFrame', {
        roomId: activeRoom?.id || lastState?.activeRoomId || '',
      });
    });
    moreMenu.appendChild(menuClearFrameBtn);

    roomView.appendChild(moreMenu);

    // Persistent FX & comments layers
    const giftBanners = makeEl(doc, 'div', 'st-cp-live-gift-banners');
    roomView.appendChild(giftBanners);

    const comments = makeEl(doc, 'div', 'st-cp-live-comments');
    roomView.appendChild(comments);

    const hearts = makeEl(doc, 'div', 'st-cp-live-hearts');
    roomView.appendChild(hearts);

    const comboBtn = makeEl(doc, 'button', 'st-cp-live-combo-btn');
    comboBtn.type = 'button';
    comboBtn.hidden = true;
    comboBtn.setAttribute('aria-label', '连击送礼');
    const comboIcon = makeEl(doc, 'span', 'st-cp-live-combo-icon');
    const comboNum = makeEl(doc, 'span', 'st-cp-live-combo-num', '×1');
    comboBtn.appendChild(comboIcon);
    comboBtn.appendChild(comboNum);
    comboBtn.addEventListener('click', () => {
      const last = local.lastUserGift;
      if (!last) return;
      playGiftFx({
        gift: last.gift,
        sender: resolvePlayerName(),
        qty: last.qty,
        isPlayer: true,
      });
      emit('onSendLiveComment', {
        text: '',
        giftId: last.gift.id,
        qty: last.qty,
        deliveryMode: 'silent_refresh',
        triggerAi: false,
      });
    });
    roomView.appendChild(comboBtn);

    const fxStage = makeEl(doc, 'div', 'st-cp-live-fx-stage');
    roomView.appendChild(fxStage);

    // Bottom interactive dock
    const bottom = makeEl(doc, 'footer', 'st-cp-live-bottom');

    const modeRow = makeEl(doc, 'div', 'st-cp-live-mode-row');

    const sceneExpandBtn = makeEl(
      doc,
      'button',
      'st-cp-live-mode-chip st-cp-live-expand-chip'
    );
    sceneExpandBtn.type = 'button';
    sceneExpandBtn.hidden = true;
    sceneExpandBtn.setAttribute('aria-pressed', 'false');
    sceneExpandBtn.setAttribute('aria-label', '切换直播读文卡片高度');
    const sceneExpandIcon = makeEl(doc, 'span', 'st-cp-live-chip-icon');
    sceneExpandIcon.appendChild(createUiSvg(doc, 'expand'));
    const sceneExpandLabel = makeEl(doc, 'span', '', '展开读文');
    sceneExpandBtn.appendChild(sceneExpandIcon);
    sceneExpandBtn.appendChild(sceneExpandLabel);
    sceneExpandBtn.addEventListener('click', () => {
      local.sceneExpanded = !local.sceneExpanded;
      syncFrameOverlayUI(true);
    });
    modeRow.appendChild(sceneExpandBtn);

    const pureViewChip = makeEl(
      doc,
      'button',
      'st-cp-live-mode-chip st-cp-live-pure-chip'
    );
    pureViewChip.type = 'button';
    pureViewChip.hidden = true;
    pureViewChip.setAttribute('aria-pressed', 'false');
    pureViewChip.setAttribute('aria-label', '切换纯享画面与文字显示');
    pureViewChip.appendChild(createUiSvg(doc, 'eye'));
    const pureViewLabel = makeEl(doc, 'span', '', '纯享画面');
    pureViewChip.appendChild(pureViewLabel);
    pureViewChip.addEventListener('click', () => {
      local.pureView = !local.pureView;
      syncFrameOverlayUI(true);
    });
    modeRow.appendChild(pureViewChip);

    const inspectFrameChip = makeEl(
      doc,
      'button',
      'st-cp-live-mode-chip st-cp-live-inspect-chip'
    );
    inspectFrameChip.type = 'button';
    inspectFrameChip.hidden = true;
    inspectFrameChip.setAttribute('aria-label', '查看原图或改词重绘');
    inspectFrameChip.appendChild(createUiSvg(doc, 'image'));
    inspectFrameChip.appendChild(makeEl(doc, 'span', '', '原图 / 重绘'));
    inspectFrameChip.addEventListener('click', () => {
      openCurrentFrameLightbox();
    });
    modeRow.appendChild(inspectFrameChip);

    const continueChip = makeEl(doc, 'button', 'st-cp-live-continue-chip');
    continueChip.type = 'button';
    continueChip.setAttribute('aria-label', '续写直播画面');
    continueChip.appendChild(createUiSvg(doc, 'sparkles'));
    const continueChipLabel = makeEl(doc, 'span', '', '续写画面');
    continueChip.appendChild(continueChipLabel);
    continueChip.addEventListener('click', () => {
      emit('onRefreshLiveRoom', { action: 'continue', deliveryMode: 'silent_refresh' });
    });
    modeRow.appendChild(continueChip);
    bottom.appendChild(modeRow);

    const bottomRow = makeEl(doc, 'div', 'st-cp-live-bottom-row');
    const inputWrap = makeEl(doc, 'div', 'st-cp-live-input-wrap');

    const pendingGift = makeEl(doc, 'span', 'st-cp-live-pending-gift');
    pendingGift.hidden = true;
    const pgIcon = makeEl(doc, 'span', 'st-cp-live-pg-icon');
    const pgQty = makeEl(doc, 'span', 'st-cp-live-pg-qty');
    const pgRemove = makeEl(doc, 'button', 'st-cp-live-pg-remove', '✕');
    pgRemove.type = 'button';
    pgRemove.setAttribute('aria-label', '移除礼物');
    pgRemove.addEventListener('click', clearPendingGift);
    pendingGift.appendChild(pgIcon);
    pendingGift.appendChild(pgQty);
    pendingGift.appendChild(pgRemove);
    inputWrap.appendChild(pendingGift);

    const chatInput = doc.createElement('input');
    chatInput.type = 'text';
    chatInput.placeholder = '和大家说点什么…';
    chatInput.maxLength = 60;
    chatInput.autocomplete = 'off';
    chatInput.setAttribute('aria-label', '发送弹幕');
    chatInput.setAttribute('data-live-focus', 'room-chat');
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        handleSend();
      }
    });
    inputWrap.appendChild(chatInput);

    const sendBtn = makeEl(doc, 'button', 'st-cp-live-send-btn', '发送');
    sendBtn.type = 'button';
    sendBtn.addEventListener('click', handleSend);
    inputWrap.appendChild(sendBtn);
    bottomRow.appendChild(inputWrap);

    const giftBtn = makeEl(doc, 'button', 'st-cp-live-round-btn');
    giftBtn.type = 'button';
    giftBtn.setAttribute('aria-label', '打开礼物面板');
    giftBtn.appendChild(createUiSvg(doc, 'giftBox'));
    giftBtn.addEventListener('click', openGiftSheet);
    bottomRow.appendChild(giftBtn);

    const shareBtn = makeEl(doc, 'button', 'st-cp-live-round-btn');
    shareBtn.type = 'button';
    shareBtn.setAttribute('aria-label', '分享直播间');
    shareBtn.appendChild(createUiSvg(doc, 'share'));
    shareBtn.addEventListener('click', () => {
      emit('onShareLiveRoom');
      const activeRoom = lastState && lastState.activeRoomId && Array.isArray(lastState.rooms)
        ? lastState.rooms.find((r) => r.id === lastState.activeRoomId) || null
        : null;
      const scenes = activeRoom?.scenes?.length ? activeRoom.scenes : (lastState?.scenes || []);
      const latestScene = scenes.length > 0 ? scenes[scenes.length - 1]?.text || '' : '';
      const opened = emit('onOpenShareToIMessage', {
        appId: 'live',
        appLabel: 'TikTok LIVE',
        itemId: activeRoom?.id || lastState?.activeRoomId || '',
        author: activeRoom?.hostName || lastState?.streamerName || '主播',
        title: activeRoom?.title || lastState?.title || '正在直播',
        snippet: latestScene || activeRoom?.previewSnippet || activeRoom?.title || lastState?.title || '直播间正在热聊，速来围观',
        isLive: true,
      });
      if (!opened) {
        toast('已分享直播间', 'info');
      }
    });
    bottomRow.appendChild(shareBtn);

    const likeBtn = makeEl(doc, 'button', 'st-cp-live-round-btn is-like');
    likeBtn.type = 'button';
    likeBtn.setAttribute('aria-label', '点赞');
    likeBtn.appendChild(createUiSvg(doc, 'heartFill'));
    const likeCount = makeEl(doc, 'span', 'st-cp-live-like-count', '0');
    likeCount.hidden = true;
    likeBtn.appendChild(likeCount);
    likeBtn.addEventListener('click', () => {
      if (lastState) {
        lastState.likes = Math.max(0, Number(lastState.likes) || 0) + 1;
        local.lastCommittedLikes = lastState.likes;
        local.optimisticLikesDelta = 0;
      } else {
        local.optimisticLikesDelta += 1;
      }
      spawnHeart();
      const shownLikes = (lastState ? lastState.likes : 0) + local.optimisticLikesDelta;
      likeCount.hidden = false;
      likeCount.textContent = formatCount(Math.max(1, shownLikes));
      emit('onLikeLiveRoom', { countDelta: 1 });
    });
    bottomRow.appendChild(likeBtn);

    bottom.appendChild(bottomRow);
    roomView.appendChild(bottom);

    // Gift picker bottom sheet
    const giftMask = makeEl(doc, 'div', 'st-cp-live-sheet-mask');
    giftMask.setAttribute('aria-hidden', 'true');
    giftMask.addEventListener('click', (e) => {
      if (e.target === giftMask) closeGiftSheet();
    });
    const giftSheet = makeEl(doc, 'div', 'st-cp-live-sheet');
    giftSheet.appendChild(makeEl(doc, 'div', 'st-cp-live-sheet-handle'));
    giftSheet.appendChild(
      makeEl(doc, 'div', 'st-cp-live-sheet-title', '选择礼物和数量，点“发送”随评论一起送出')
    );

    const giftGrid = makeEl(doc, 'div', 'st-cp-live-gift-grid');
    const giftButtons = [];
    LIVE_GIFTS.forEach((gift, idx) => {
      const item = makeEl(doc, 'button', `st-cp-live-gift-item${idx === 0 ? ' is-sel' : ''}`);
      item.type = 'button';
      item.dataset.giftId = gift.id;
      const iconBox = makeEl(doc, 'span', 'st-cp-live-gift-icon');
      iconBox.appendChild(createGiftSvg(doc, gift.id));
      item.appendChild(iconBox);
      item.appendChild(makeEl(doc, 'span', 'st-cp-live-gift-name', gift.name));
      const priceRow = makeEl(doc, 'span', 'st-cp-live-gift-price');
      priceRow.appendChild(createCoinSvg(doc));
      priceRow.appendChild(makeEl(doc, 'span', '', formatCount(gift.price)));
      item.appendChild(priceRow);

      item.addEventListener('click', () => {
        for (const btn of giftButtons) btn.classList.remove('is-sel');
        item.classList.add('is-sel');
        local.selGift = gift;
      });
      giftButtons.push(item);
      giftGrid.appendChild(item);
    });
    giftSheet.appendChild(giftGrid);

    const giftFooter = makeEl(doc, 'div', 'st-cp-live-gift-footer');
    const qtyRow = makeEl(doc, 'div', 'st-cp-live-qty-row');
    const qtyChips = [];

    LIVE_QTY_OPTIONS.forEach((qtyVal, idx) => {
      const chip = makeEl(doc, 'button', `st-cp-live-qty-chip${idx === 0 ? ' is-sel' : ''}`, String(qtyVal));
      chip.type = 'button';
      chip.dataset.qty = String(qtyVal);
      chip.addEventListener('click', () => {
        for (const c of qtyChips) c.classList.remove('is-sel');
        chip.classList.add('is-sel');
        local.selQty = qtyVal;
        local.qtyCustom = false;
      });
      qtyChips.push(chip);
      qtyRow.appendChild(chip);
    });

    const customWrap = makeEl(doc, 'div', 'st-cp-live-qty-chip st-cp-live-qty-custom');
    const qtyInput = doc.createElement('input');
    qtyInput.type = 'number';
    qtyInput.inputMode = 'numeric';
    qtyInput.placeholder = '自定义';
    qtyInput.min = '1';
    qtyInput.max = String(LIVE_QTY_MAX);
    qtyInput.setAttribute('aria-label', '自定义礼物数量');
    qtyInput.setAttribute('data-live-focus', 'gift-qty');
    const selectCustom = () => {
      for (const c of qtyChips) c.classList.remove('is-sel');
      customWrap.classList.add('is-sel');
      local.qtyCustom = true;
    };
    qtyInput.addEventListener('focus', selectCustom);
    qtyInput.addEventListener('input', selectCustom);
    customWrap.addEventListener('click', () => {
      selectCustom();
      if (typeof qtyInput.focus === 'function') qtyInput.focus();
    });
    customWrap.appendChild(qtyInput);
    qtyChips.push(customWrap);
    qtyRow.appendChild(customWrap);

    const giftConfirm = makeEl(doc, 'button', 'st-cp-live-gift-confirm', '选好了');
    giftConfirm.type = 'button';
    giftConfirm.addEventListener('click', () => {
      if (!local.selGift) return;
      setPendingGift(local.selGift, resolveSelectedQty());
      closeGiftSheet();
    });

    giftFooter.appendChild(qtyRow);
    giftFooter.appendChild(giftConfirm);
    giftSheet.appendChild(giftFooter);
    giftMask.appendChild(giftSheet);
    roomView.appendChild(giftMask);

    // Leaderboard bottom sheet
    const rankMask = makeEl(doc, 'div', 'st-cp-live-sheet-mask');
    rankMask.setAttribute('aria-hidden', 'true');
    rankMask.addEventListener('click', (e) => {
      if (e.target === rankMask) closeRankSheet();
    });
    const rankSheet = makeEl(doc, 'div', 'st-cp-live-sheet');
    rankSheet.appendChild(makeEl(doc, 'div', 'st-cp-live-sheet-handle'));
    rankSheet.appendChild(makeEl(doc, 'div', 'st-cp-live-sheet-title', '本场贡献榜'));
    const rankList = makeEl(doc, 'div', 'st-cp-live-rank-list');
    const rankMe = makeEl(doc, 'div', 'st-cp-live-rank-me');
    rankSheet.appendChild(rankList);
    rankSheet.appendChild(rankMe);
    rankMask.appendChild(rankSheet);
    roomView.appendChild(rankMask);

    // Leave confirmation dialog
    const closeConfirm = makeEl(doc, 'div', 'st-cp-live-dialog-mask');
    closeConfirm.setAttribute('aria-hidden', 'true');
    closeConfirm.addEventListener('click', (e) => {
      if (e.target === closeConfirm) closeCloseConfirm();
    });
    const dialog = makeEl(doc, 'div', 'st-cp-live-dialog');
    const dialogP = doc.createElement('p');
    dialogP.appendChild(doc.createTextNode('要离开这场小剧场直播吗？'));
    dialogP.appendChild(doc.createElement('br'));
    dialogP.appendChild(doc.createTextNode('剧情可能马上就有新进展。'));
    dialog.appendChild(dialogP);

    const dialogBtns = makeEl(doc, 'div', 'st-cp-live-dialog-btns');
    const stayBtn = makeEl(doc, 'button', '', '再看看');
    stayBtn.type = 'button';
    stayBtn.addEventListener('click', closeCloseConfirm);

    const leaveBtn = makeEl(doc, 'button', 'is-danger', '离开直播间');
    leaveBtn.type = 'button';
    leaveBtn.addEventListener('click', () => {
      closeCloseConfirm();
      stopAmbientLoops();
      endCombo();
      closeGiftSheet();
      closeRankSheet();
      closeMoreMenu();
      endedView.hidden = false;
      emit('onSetLiveStatus', { status: 'ended' });
    });

    dialogBtns.appendChild(stayBtn);
    dialogBtns.appendChild(leaveBtn);
    dialog.appendChild(dialogBtns);
    closeConfirm.appendChild(dialog);
    roomView.appendChild(closeConfirm);

    // Ended view overlay
    const endedView = makeEl(doc, 'div', 'st-cp-live-ended');
    endedView.hidden = true;
    const endedAvatar = makeEl(doc, 'div', 'st-cp-live-avatar', '播');
    const endedHost = makeEl(doc, 'div', 'st-cp-live-ended-host', '主播');
    const endedSub = makeEl(doc, 'p', 'st-cp-live-ended-sub', '直播已结束');
    const endedActions = makeEl(doc, 'div', 'st-cp-live-ended-actions');

    const rejoinBtn = makeEl(doc, 'button', 'st-cp-live-rejoin-btn', '回到直播间');
    rejoinBtn.type = 'button';
    rejoinBtn.addEventListener('click', () => {
      endedView.hidden = true;
      emit('onSetLiveStatus', { status: 'live' });
    });

    const endedHomeBtn = makeEl(doc, 'button', 'st-cp-live-ended-home-btn', '返回直播大厅');
    endedHomeBtn.type = 'button';
    endedHomeBtn.addEventListener('click', returnToLobby);

    endedActions.appendChild(rejoinBtn);
    endedActions.appendChild(endedHomeBtn);
    endedView.appendChild(endedAvatar);
    endedView.appendChild(endedHost);
    endedView.appendChild(endedSub);
    endedView.appendChild(endedActions);
    roomView.appendChild(endedView);

    root.appendChild(roomView);

    refs = {
      lobbyView,
      lobbyHomeBtn,
      lobbyBrand,
      lobbyHandleBtn,
      lobbyHandleName,
      lobbyHandleForm,
      lobbyHandleInput,
      lobbyRefreshBtn,
      lobbyCloseBtn,
      lobbyDirInput,
      lobbyDirClear,
      lobbyDirGo,
      lobbyPresetChips,
      lobbyStatus,
      lobbyError,
      lobbyGrid,
      roomView,
      liveFrame,
      liveFrameImg,
      liveFrameScrim,
      backBtn,
      hostPill,
      scene,
      hostAvatar,
      hostName,
      liveDot,
      hostStatusText,
      followBtn,
      rankRow,
      viewersPill,
      viewerCount,
      refreshBtn,
      moreBtn,
      moreMenu,
      menuImgToggleBtn,
      menuRerollFrameBtn,
      menuGenFrameBtn,
      menuLightboxBtn,
      menuPlanBtn,
      menuClearSep,
      menuClearFrameBtn,
      closeBtn,
      titlePill,
      genPill,
      errorBar,
      giftBanners,
      comments,
      hearts,
      comboBtn,
      comboIcon,
      comboNum,
      fxStage,
      sceneExpandBtn,
      sceneExpandIcon,
      sceneExpandLabel,
      pureViewChip,
      pureViewLabel,
      inspectFrameChip,
      continueChip,
      continueChipLabel,
      pendingGift,
      pgIcon,
      pgQty,
      pgRemove,
      chatInput,
      sendBtn,
      giftBtn,
      shareBtn,
      likeBtn,
      likeCount,
      giftMask,
      giftGrid,
      giftButtons,
      qtyRow,
      qtyChips,
      qtyInput,
      giftConfirm,
      rankMask,
      rankList,
      rankMe,
      closeConfirm,
      stayBtn,
      leaveBtn,
      endedView,
      endedAvatar,
      endedHost,
      rejoinBtn,
      endedHomeBtn,
    };

    return root;
  }

  function resetState() {
    clearAllTimers();
    detachDocListeners();

    local.selGift = LIVE_GIFTS[0];
    local.selQty = 1;
    local.qtyCustom = false;
    local.pendingGift = null;
    local.lastUserGift = null;
    local.combo = null;
    local.seenGiftEventIds.clear();
    local.ephemeralComments = [];
    local.ephemeralContrib.clear();
    local.viewerDelta = 0;
    local.optimisticLikesDelta = 0;
    local.lastCommittedLikes = 0;
    local.giftSheetOpen = false;
    local.rankSheetOpen = false;
    local.moreMenuOpen = false;
    local.closeConfirmOpen = false;
    local.renderedSceneIds = null;
    local.renderedCommentKey = null;
    local.lastLiveCommentsKey = null;
    local.renderedRankKey = null;
    local.renderedRoomsKey = null;
    local.lastRenderedRoomId = null;
    local.lastChatKey = null;
    local.directionInputDirty = false;
    local.directionDraft = '';
    local.editingHandle = false;
    local.handleDraft = '';
    local.ambientRunning = false;
    local.pureView = false;
    local.sceneExpanded = false;
    local.renderedFrameUrl = '';
    local.frameFadeTimer = null;

    if (rootEl) {
      rootEl.dataset.hasFrame = 'false';
      rootEl.dataset.pureView = 'false';
      rootEl.dataset.sceneExpanded = 'false';
    }

    if (refs) {
      refs.liveFrame.hidden = true;
      refs.liveFrameImg.classList.remove('is-entering');
      if (typeof refs.liveFrameImg.removeAttribute === 'function') {
        refs.liveFrameImg.removeAttribute('src');
      } else {
        refs.liveFrameImg.src = '';
      }
      refs.pureViewChip.hidden = true;
      refs.pureViewChip.classList.remove('is-active');
      refs.inspectFrameChip.hidden = true;
      refs.sceneExpandBtn.hidden = true;
      refs.sceneExpandBtn.classList.remove('is-active');
      refs.continueChip.classList.remove('has-img-on');
      refs.continueChipLabel.textContent = '续写画面';
      refs.menuImgToggleBtn.classList.remove('is-on');
      refs.menuImgToggleBtn.setAttribute('aria-checked', 'false');
      refs.menuRerollFrameBtn.hidden = true;
      refs.menuRerollFrameBtn.disabled = false;
      refs.menuGenFrameBtn.textContent = '立即生成当前画面';
      refs.menuGenFrameBtn.disabled = false;
      refs.menuLightboxBtn.hidden = true;
      refs.menuClearSep.hidden = true;
      refs.menuClearFrameBtn.hidden = true;
      refs.lobbyHandleBtn.hidden = false;
      refs.lobbyHandleForm.hidden = true;
      refs.lobbyBrand.hidden = false;
      refs.hostPill.hidden = false;
      refs.lobbyGrid.replaceChildren();
      refs.scene.replaceChildren();
      refs.comments.replaceChildren();
      refs.rankRow.replaceChildren();
      refs.rankList.replaceChildren();
      refs.rankMe.replaceChildren();
      refs.endedView.hidden = true;
      refs.giftBanners.replaceChildren();
      refs.hearts.replaceChildren();
      refs.fxStage.replaceChildren();
      refs.comboBtn.hidden = true;
      refs.chatInput.value = '';
      refs.qtyInput.value = '';
      refs.lobbyDirInput.value = '';
      refs.lobbyDirClear.hidden = true;
      clearPendingGift();
      closeGiftSheet();
      closeRankSheet();
      closeMoreMenu();
      closeCloseConfirm();
      refs.giftButtons.forEach((btn, idx) => btn.classList.toggle('is-sel', idx === 0));
      refs.qtyChips.forEach((chip, idx) => chip.classList.toggle('is-sel', idx === 0));
    }
  }

  function render(vm, callbacks) {
    lastVm = isObj(vm) ? vm : {};
    lastCallbacks = isObj(callbacks) ? callbacks : {};
    const doc = resolveDoc();
    if (!doc) {
      throw new Error('Live UI requires a valid Document via getDoc().');
    }

    if (!rootEl || rootEl.ownerDocument !== doc) {
      clearAllTimers();
      rootEl = buildShell(doc);
    }
    const incomingChatKey = Object.prototype.hasOwnProperty.call(lastVm, 'chatKey')
      ? str(lastVm.chatKey)
      : null;
    if (incomingChatKey !== null && local.lastChatKey !== null && incomingChatKey !== local.lastChatKey) {
      resetState();
    }
    if (incomingChatKey !== null) {
      local.lastChatKey = incomingChatKey;
    }
    attachDocListeners(doc);

    const rawLive = isObj(lastVm?.chatState?.apps?.live)
      ? lastVm.chatState.apps.live
      : isObj(lastVm?.live)
        ? lastVm.live
        : {};
    lastRawLive = rawLive;
    const live = normalizeLiveState(rawLive, str(lastVm?.charName));
    lastState = live;

    const hostName = resolveStreamerName(live);
    const avatarChar = resolveStreamerAvatar(live, hostName);
    const isEnded = live.status === 'ended';
    const isGenerating = lastVm.isGenerating === true;
    const liveFrameGenerating = Boolean(lastVm.liveFrameGenerating);
    const liveImageGenEnabled = Boolean(lastVm.liveImageGenEnabled);
    const isLobby = live.viewMode !== 'room';
    const { activeRoom, frameUrl, hasFrame } = resolveActiveRoomContext(live, rawLive);

    rootEl.dataset.liveStatus = live.status;
    rootEl.dataset.liveView = isLobby ? 'lobby' : 'room';
    rootEl.dataset.liveTone = activeRoom?.coverTone || 'amber';

    if (local.lastRenderedRoomId !== live.activeRoomId) {
      local.lastRenderedRoomId = live.activeRoomId;
      local.pureView = false;
      local.sceneExpanded = false;
      clearRoomEphemeralOverlays();
    }

    refs.lobbyView.hidden = !isLobby;
    refs.roomView.hidden = isLobby;

    const effectiveViewerName = resolvePlayerName();
    refs.lobbyHandleName.textContent = effectiveViewerName;
    refs.lobbyHandleBtn.setAttribute('aria-label', `当前直播网名 @${effectiveViewerName}，点击修改`);

    if (!local.directionInputDirty && live.directionDraft !== local.directionDraft) {
      local.directionDraft = live.directionDraft;
      refs.lobbyDirInput.value = live.directionDraft;
      refs.lobbyDirClear.hidden = !live.directionDraft.trim();
    }
    const activeDraft = str(refs.lobbyDirInput.value).trim();
    const lobbyBusy = isGenerating || liveFrameGenerating;
    refs.lobbyRefreshBtn.disabled = lobbyBusy;
    refs.lobbyRefreshBtn.classList.toggle('is-spinning', lobbyBusy);
    refs.lobbyDirGo.disabled = lobbyBusy;
    refs.lobbyDirGo.textContent = isGenerating ? '刷新中…' : (liveFrameGenerating ? '显影中…' : '定向刷');
    for (const chip of refs.lobbyPresetChips) {
      chip.disabled = lobbyBusy;
      chip.classList.toggle('is-active', Boolean(activeDraft) && chip.dataset.direction === activeDraft);
    }
    refs.lobbyStatus.hidden = !lobbyBusy;
    if (lobbyBusy) {
      refs.lobbyStatus.textContent =
        str(lastVm.generatingLabel).trim() || '正在为你搜寻直播频道…';
    }
    if (live.lastError) {
      refs.lobbyError.hidden = false;
      refs.lobbyError.textContent = live.lastError;
    } else {
      refs.lobbyError.hidden = true;
      refs.lobbyError.textContent = '';
    }
    renderLobbyCards(doc, live, rawLive);

    if (isLobby) {
      stopAmbientLoops();
      endCombo();
      closeGiftSheet();
      closeRankSheet();
      closeMoreMenu();
      closeCloseConfirm();
      return rootEl;
    }

    // Update full-bleed 9:16 Live Frame Layer without flickering on unchanged frameUrl
    refs.liveFrame.hidden = !hasFrame;
    if (frameUrl !== local.renderedFrameUrl) {
      local.renderedFrameUrl = frameUrl;
      cancelTimer(local.frameFadeTimer);
      local.frameFadeTimer = null;
      if (frameUrl) {
        refs.liveFrameImg.classList.remove('is-entering');
        refs.liveFrameImg.src = frameUrl;
        void refs.liveFrameImg.offsetWidth;
        refs.liveFrameImg.classList.add('is-entering');
        local.frameFadeTimer = scheduleTimer(() => {
          local.frameFadeTimer = null;
          if (refs) refs.liveFrameImg.classList.remove('is-entering');
        }, 620);
      } else {
        refs.liveFrameImg.classList.remove('is-entering');
        if (typeof refs.liveFrameImg.removeAttribute === 'function') {
          refs.liveFrameImg.removeAttribute('src');
        } else {
          refs.liveFrameImg.src = '';
        }
      }
    }

    syncFrameOverlayUI(hasFrame);
    syncImgGenToggleUI(liveImageGenEnabled);

    refs.hostAvatar.textContent = avatarChar;
    refs.hostName.textContent = hostName;
    refs.endedAvatar.textContent = avatarChar;
    refs.endedHost.textContent = hostName;

    refs.liveDot.classList.toggle('is-ended', isEnded);
    refs.hostStatusText.textContent = isEnded ? '已下播' : '直播中';
    refs.titlePill.textContent = live.title;

    refs.followBtn.textContent = live.followed ? '已关注' : '关注';
    refs.followBtn.classList.toggle('is-followed', live.followed);
    refs.followBtn.setAttribute('aria-pressed', String(live.followed));

    refs.viewerCount.textContent = formatCount(Math.max(0, live.onlineCount + local.viewerDelta));
    refs.refreshBtn.disabled = isGenerating;
    refs.refreshBtn.classList.toggle('is-spinning', isGenerating);
    refs.continueChip.disabled = isGenerating;

    const sceneCount = Array.isArray(live.scenes) ? live.scenes.length : 0;
    const frameBusy = isGenerating || liveFrameGenerating;
    refs.menuRerollFrameBtn.hidden = !hasFrame;
    refs.menuRerollFrameBtn.disabled = frameBusy;
    refs.menuGenFrameBtn.disabled = frameBusy || (!hasFrame && sceneCount === 0);
    refs.menuGenFrameBtn.textContent = hasFrame ? '✍️ 重写提示词并重绘' : '立即生成当前画面';
    refs.menuGenFrameBtn.title = hasFrame
      ? '重新调用写词预设生成新构图提示词并重绘画面'
      : '根据当前直播场景生成 9:16 画面';
    refs.menuLightboxBtn.hidden = !hasFrame;
    refs.menuClearSep.hidden = !hasFrame;
    refs.menuClearFrameBtn.hidden = !hasFrame;

    const showGenPill = isGenerating || liveFrameGenerating;
    refs.genPill.hidden = !showGenPill;
    if (showGenPill) {
      refs.genPill.textContent =
        str(lastVm.generatingLabel).trim() ||
        (liveFrameGenerating ? '画面显影中…' : '镜头推进中…');
    }

    if (live.lastError) {
      refs.errorBar.hidden = false;
      refs.errorBar.textContent = live.lastError;
    } else {
      refs.errorBar.hidden = true;
      refs.errorBar.textContent = '';
    }

    // Reconcile optimistic like delta once host state updates.
    if (live.likes !== local.lastCommittedLikes) {
      local.lastCommittedLikes = live.likes;
      local.optimisticLikesDelta = 0;
    }
    const displayedLikes = live.likes + local.optimisticLikesDelta;
    refs.likeCount.hidden = displayedLikes <= 0;
    refs.likeCount.textContent = formatCount(displayedLikes);

    renderRankRow(doc, live);
    if (local.rankSheetOpen) {
      renderRankSheet(doc, live);
    }
    renderScenes(doc, live);
    renderComments(doc, live);

    refs.endedView.hidden = !isEnded;
    if (isEnded) {
      stopAmbientLoops();
      endCombo();
      closeGiftSheet();
      closeRankSheet();
      closeMoreMenu();
    } else {
      // Play incoming AI gift FX once for each unseen gift event ID.
      const evt = live.lastGiftEvent;
      if (evt && evt.id && !local.seenGiftEventIds.has(evt.id)) {
        local.seenGiftEventIds.add(evt.id);
        const gift = resolveLiveGift(evt.giftId || evt.giftName) || {
          id: evt.giftId || 'heart',
          name: evt.giftName || '小心心',
          price: evt.giftPrice || 1,
          level: evt.giftLevel || 1,
        };
        playGiftFx({
          gift,
          sender: evt.sender || '观众',
          qty: evt.qty || 1,
          isPlayer: evt.sender === resolvePlayerName(),
        });
      }
      syncAmbientLoops(lastVm, live);
    }

    return rootEl;
  }

  return {
    render,
    resetState,
  };
}
