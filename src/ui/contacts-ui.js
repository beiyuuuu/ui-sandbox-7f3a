import {
  CONTACTS_INDEX_LETTERS,
  getContactSectionLetter,
  createFreshContactsState,
  normalizeContactsState,
} from '../core/contacts-protocol.js';
import { buildPersonAvatarKey, resolveCustomAvatarUrl } from '../core/storage.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SPECS = {
  back: [['path', { d: 'm15 19-7-7 7-7' }]],
  plus: [['path', { d: 'M12 4.5v15M4.5 12h15' }]],
  close: [['path', { d: 'M17 7 7 17M7 7l10 10' }]],
  search: [
    ['circle', { cx: '11', cy: '11', r: '6.8' }],
    ['path', { d: 'm19.5 19.5-3.8-3.8' }],
  ],
  mic: [
    ['rect', { x: '9', y: '3', width: '6', height: '11', rx: '3' }],
    ['path', { d: 'M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6' }],
  ],
  sync: [
    ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
    ['path', { d: 'M20.5 3.5V9h-5.5' }],
  ],
  message: [
    [
      'path',
      {
        d: 'M21 11.5a8.4 8.4 0 0 1-9 8.5 9.7 9.7 0 0 1-4-.9L3 21l1.9-4.7A8.3 8.3 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z',
      },
    ],
  ],
  moments: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M12 3l3.6 6.2M20 8l-6.2 3.6M19.5 16.5l-6.8-.5M12 21l-3.6-6.2M4 16l6.2-3.6M4.5 7.5l6.8.5' }],
  ],
  edit: [['path', { d: 'm14 5 5 5M4 20l5-1L20 8a2 2 0 0 0-4-4L5 15l-1 5Z' }]],
  trash: [
    ['path', { d: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7' }],
  ],
};

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function str(v, fb = '') {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return fb;
}

function makeEl(doc, tag, className = '', text = undefined) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function createSvgIcon(doc, name, size = 18, strokeWidth = 1.9) {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(strokeWidth));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const specs = ICON_SPECS[name] || ICON_SPECS.plus;
  for (const [tag, attrs] of specs) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    svg.appendChild(node);
  }
  return svg;
}

const TONE_OPTIONS = ['green', 'blue', 'indigo', 'teal', 'purple', 'rose'];
const VALID_TONES = new Set([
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

function resolveToneName(tone) {
  if (typeof tone === 'string') {
    const clean = tone.trim().toLowerCase();
    if (VALID_TONES.has(clean)) return clean;
    if (/^\d+$/.test(clean)) return TONE_OPTIONS[Number(clean) % TONE_OPTIONS.length];
  }
  if (typeof tone === 'number' && Number.isFinite(tone)) {
    const idx = ((Math.round(tone) % TONE_OPTIONS.length) + TONE_OPTIONS.length) % TONE_OPTIONS.length;
    return TONE_OPTIONS[idx];
  }
  return 'blue';
}

function buildAvatarBadge(doc, text, tone = 'green', size = 52, opts = {}) {
  const toneKey = resolveToneName(tone);
  const label = [...(str(text, '#').trim() || '#')][0].toUpperCase();
  const clickable = typeof opts.onUpload === 'function';
  const el = makeEl(
    doc,
    'span',
    `st-cp-ct-avatar st-cp-ct-avatar--tone-${toneKey}${clickable ? ' st-cp-avatar-uploadable' : ''}`
  );
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.fontSize = `${Math.max(12, Math.round(size * 0.42))}px`;
  el.appendChild(makeEl(doc, 'span', '', label));
  if (opts.imageUrl) {
    const img = makeEl(doc, 'img', 'st-cp-custom-avatar-img');
    img.setAttribute('src', opts.imageUrl);
    img.setAttribute('alt', '');
    img.setAttribute('draggable', 'false');
    img.addEventListener('error', () => {
      if (typeof img.remove === 'function') img.remove();
    });
    el.appendChild(img);
  }
  if (clickable) {
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    const uLabel = str(opts.uploadLabel || text || '联系人').trim();
    el.title = `点击上传「${uLabel}」的头像`;
    el.setAttribute('aria-label', `上传 ${uLabel} 的头像`);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      opts.onUpload();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        opts.onUpload();
      }
    });
  } else {
    el.setAttribute('aria-hidden', 'true');
  }
  return el;
}

/**
 * Default Contacts sample directory covering Chinese drama cast, English names, and pure phone numbers.
 */
export function createDefaultContactsMockData(charName = '黎曜', userName = '夏知微') {
  const lead = str(charName, '黎曜').trim() || '黎曜';
  const viewer = str(userName, '夏知微').trim() || '夏知微';
  return normalizeContactsState(
    {
      myCard: {
        name: viewer,
        avatarTone: 0,
        phone: '138 0102 9912',
        title: '青年演员 · 拾光影业',
        note: '正在横店拍摄《长夜将明》夜戏档期',
      },
      autoSyncFromStory: true,
      unreadCount: 0,
      lastError: null,
      items: [
        {
          id: 'ct_lead',
          name: lead,
          phone: '139 0601 8821',
          handle: '@liyao_official',
          relation: '对手戏顶流男主',
          company: '星耀影业',
          note: '片场收工总顺手带三分糖芋泥波波，对台词极稳。',
          avatarTone: 1,
          source: 'story',
          updatedAt: 1710000100,
        },
        {
          id: 'ct_shenwang',
          name: '沈望',
          phone: '137 2049 3318',
          handle: 'wxid_shenwang',
          relation: '单元剧特邀男二',
          company: '山河文化',
          note: '表面爱开玩笑，其实每天最早到化妆间背剧本。',
          avatarTone: 4,
          source: 'story',
          updatedAt: 1710000090,
        },
        {
          id: 'ct_xumian',
          name: '许眠',
          phone: '158 7731 6042',
          handle: 'xumian_film',
          relation: '剧组造型好友',
          company: '独立胶片工作室',
          note: '随身背着 35mm 胶片机，掌握全组最多幕后花絮。',
          avatarTone: 5,
          source: 'story',
          updatedAt: 1710000080,
        },
        {
          id: 'ct_linzhixia',
          name: '林知夏',
          phone: '186 5510 2094',
          handle: 'lin_script',
          relation: '跟组执行编剧',
          company: '《长夜将明》编剧组',
          note: '飞页改词救星，深夜常在保姆车旁喝美式。',
          avatarTone: 2,
          source: 'story',
          updatedAt: 1710000070,
        },
        {
          id: 'ct_zhoujie',
          name: '周姐',
          phone: '136 0088 7710',
          handle: 'manager_zhou_pr',
          relation: '执行经纪人',
          company: '拾光影业经纪部',
          note: '24 小时紧盯热搜与通告表，深夜来电多半有紧急公关。',
          avatarTone: 3,
          source: 'story',
          updatedAt: 1710000060,
        },
        {
          id: 'ct_chris',
          name: 'Chris',
          phone: '135 9012 4408',
          handle: '@chris_lighting',
          relation: '外籍灯光指导',
          company: '横店秦王宫 A 组',
          note: '擅长雨夜庭院暖灯布光，中英文混着喊 Cut。',
          avatarTone: 1,
          source: 'story',
          updatedAt: 1710000050,
        },
        {
          id: 'ct_mrzhou',
          name: 'Manager Zhou',
          phone: '136 0088 7711',
          handle: '@zhou_global',
          relation: '海外商务联络',
          company: '拾光影业海外组',
          note: '负责米兰时装周品牌借衣与外媒采访对接。',
          avatarTone: 2,
          source: 'manual',
          updatedAt: 1710000040,
        },
        {
          id: 'ct_num_1',
          name: '139 8197 1507',
          phone: '139 8197 1507',
          handle: '',
          relation: '影视城门岗放行',
          company: '横店三号门',
          note: '夜戏保姆车进出报车牌号放行电话。',
          avatarTone: 0,
          source: 'manual',
          updatedAt: 1710000030,
        },
      ],
    },
    viewer
  );
}

/**
 * Creates the native iOS Contacts sub-app controller for Cyber Phone.
 * Contract: `createContactsSubApp({ getDoc, getWin, notifyIsland }) -> { render(vm, callbacks), resetState() }`
 */
export function createContactsSubApp({ getDoc, getWin, notifyIsland } = {}) {
  const local = {
    view: 'list', // 'list' | 'detail' | 'form' | 'mycard'
    detailId: '',
    editingId: '',
    searchQuery: '',
    syncDeliveryMode: 'silent_refresh', // 'silent_refresh' | 'story_turn'
    activeIndexLetter: '',
    confirmDeleteId: '',
    formDraft: null,
    myCardDraft: null,
    scrollPositions: new Map(),
  };

  let rootEl = null;
  let lastVm = null;
  let lastCallbacks = {};
  let lastState = null;
  let lastScrollEl = null;
  let lastScrollKey = '';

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
        // Ignore toast errors in minimal host environments.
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

  function resetState() {
    local.view = 'list';
    local.detailId = '';
    local.editingId = '';
    local.searchQuery = '';
    local.syncDeliveryMode = 'silent_refresh';
    local.activeIndexLetter = '';
    local.confirmDeleteId = '';
    local.formDraft = null;
    local.myCardDraft = null;
    local.scrollPositions.clear();
    lastScrollEl = null;
    lastScrollKey = '';
  }

  function saveCurrentScroll() {
    if (lastScrollEl && lastScrollKey) {
      local.scrollPositions.set(lastScrollKey, lastScrollEl.scrollTop || 0);
    }
  }

  function restoreScroll(scrollEl, key) {
    lastScrollEl = scrollEl;
    lastScrollKey = key;
    const saved = local.scrollPositions.get(key) || 0;
    scrollEl.scrollTop = saved;
    const win = resolveWin();
    if (win && typeof win.requestAnimationFrame === 'function') {
      win.requestAnimationFrame(() => {
        if (lastScrollEl === scrollEl) {
          scrollEl.scrollTop = local.scrollPositions.get(key) || 0;
        }
      });
    }
    scrollEl.addEventListener(
      'scroll',
      () => {
        local.scrollPositions.set(key, scrollEl.scrollTop || 0);
      },
      { passive: true }
    );
  }

  function captureFocus(doc) {
    if (!rootEl || !doc || !doc.activeElement) return null;
    const active = doc.activeElement;
    if (typeof rootEl.contains === 'function' && !rootEl.contains(active)) return null;
    const key = active.getAttribute && active.getAttribute('data-ct-focus');
    if (!key) return null;
    return {
      key,
      start: typeof active.selectionStart === 'number' ? active.selectionStart : null,
      end: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
    };
  }

  function restoreFocus(focusInfo) {
    if (!focusInfo || !rootEl || typeof rootEl.querySelector !== 'function') return;
    const target = rootEl.querySelector(`[data-ct-focus="${focusInfo.key}"]`);
    if (!target || typeof target.focus !== 'function') return;
    try {
      target.focus({ preventScroll: true });
      if (focusInfo.start !== null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(focusInfo.start, focusInfo.end ?? focusInfo.start);
      }
    } catch {
      // Ignore focus errors in fake-DOM environments.
    }
  }

  function rerenderSelf() {
    if (!lastVm) return;
    render(lastVm, lastCallbacks);
  }

  function openNewContactForm() {
    local.editingId = '';
    local.formDraft = {
      id: '',
      name: '',
      phone: '',
      relation: '',
      company: '',
      handle: '',
      note: '',
      avatarTone: TONE_OPTIONS[(lastState?.items?.length || 1) % TONE_OPTIONS.length],
    };
    local.view = 'form';
    local.confirmDeleteId = '';
    rerenderSelf();
  }

  function openEditContactForm(item) {
    if (!item) return;
    local.editingId = item.id;
    local.formDraft = {
      id: item.id,
      name: item.name || '',
      phone: item.phone || '',
      relation: item.relation || '',
      company: item.company || '',
      handle: item.handle || '',
      note: item.note || '',
      avatarTone: resolveToneName(item.avatarTone),
    };
    local.view = 'form';
    local.confirmDeleteId = '';
    rerenderSelf();
  }

  function openMyCardEditor(state) {
    const mc = state.myCard;
    local.myCardDraft = {
      name: mc.name || '',
      phone: mc.phone || '',
      title: mc.title || '',
      note: mc.note || '',
      avatarTone: resolveToneName(mc.avatarTone),
    };
    local.view = 'mycard';
    local.confirmDeleteId = '';
    rerenderSelf();
  }

  function buildClosePhoneBtn(doc) {
    const btn = makeEl(doc, 'button', 'st-cp-ct-close-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', '收起手机');
    btn.title = '收起手机';
    btn.appendChild(createSvgIcon(doc, 'close', 18, 2));
    btn.addEventListener('click', () => emit('onToggleOpen', false));
    return btn;
  }

  function appendStatusBanners(doc, container, state, isGenerating) {
    if (isGenerating) {
      const loading = makeEl(doc, 'div', 'st-cp-ct-banner st-cp-ct-banner--loading');
      loading.appendChild(makeEl(doc, 'span', 'st-cp-ct-spinner'));
      loading.appendChild(makeEl(doc, 'span', '', '正在根据剧情整理通讯录…'));
      container.appendChild(loading);
    }
    if (state.lastError) {
      const err = makeEl(doc, 'div', 'st-cp-ct-banner st-cp-ct-banner--error', state.lastError);
      err.setAttribute('role', 'alert');
      container.appendChild(err);
    }
  }

  /* ------------------------------------------------------------------------ *
   * View 1: Native iOS Contacts Directory (p4 1:1 Replica)
   * ------------------------------------------------------------------------ */

  function buildListView(doc, state, isGenerating) {
    const frag = doc.createDocumentFragment();

    // Top Navigation Bar: `<` | `[↻] [+] [✕]` (unified pure 34x34 icons)
    const nav = makeEl(doc, 'header', 'st-cp-ct-navbar');
    const backHomeBtn = makeEl(doc, 'button', 'st-cp-ct-back-btn');
    backHomeBtn.type = 'button';
    backHomeBtn.setAttribute('aria-label', '返回桌面');
    backHomeBtn.title = '返回桌面';
    backHomeBtn.appendChild(createSvgIcon(doc, 'back', 20, 2.1));
    backHomeBtn.addEventListener('click', () => emit('onSwitchScreen', 'home'));
    nav.appendChild(backHomeBtn);

    nav.appendChild(makeEl(doc, 'div', 'st-cp-ct-nav-spacer'));

    const rightGroup = makeEl(doc, 'div', 'st-cp-ct-nav-right');

    // Unified Weibo-style 34×34 borderless circular single-arc refresh button
    const syncBtn = makeEl(
      doc,
      'button',
      `st-cp-ct-iconbtn${isGenerating ? ' is-spinning' : ''}`
    );
    syncBtn.type = 'button';
    syncBtn.disabled = isGenerating;
    syncBtn.setAttribute('aria-label', '根据剧情生成');
    syncBtn.title = '根据剧情生成联系人';
    syncBtn.appendChild(createSvgIcon(doc, 'sync', 18, 2));
    syncBtn.addEventListener('click', () => {
      emit('onSyncContactsFromStory', { deliveryMode: 'silent_refresh' });
    });
    rightGroup.appendChild(syncBtn);

    // p4-exact blue `+` button
    const plusBtn = makeEl(doc, 'button', 'st-cp-ct-plus-btn');
    plusBtn.type = 'button';
    plusBtn.setAttribute('aria-label', '加入联系人');
    plusBtn.title = '加入联系人';
    plusBtn.appendChild(createSvgIcon(doc, 'plus', 21, 1.9));
    plusBtn.addEventListener('click', openNewContactForm);
    rightGroup.appendChild(plusBtn);

    rightGroup.appendChild(buildClosePhoneBtn(doc));
    nav.appendChild(rightGroup);
    frag.appendChild(nav);

    const bodyWrap = makeEl(doc, 'div', 'st-cp-ct-body-wrap');
    const scroll = makeEl(doc, 'div', 'st-cp-ct-scroll');

    appendStatusBanners(doc, scroll, state, isGenerating);

    // Large bold title `通讯录`
    scroll.appendChild(makeEl(doc, 'h1', 'st-cp-ct-large-title', '通讯录'));

    // Rounded Search Bar
    const searchWrap = makeEl(doc, 'div', 'st-cp-ct-search-wrap');
    searchWrap.appendChild(createSvgIcon(doc, 'search', 16, 2));
    const searchInput = makeEl(doc, 'input', 'st-cp-ct-search-input');
    searchInput.type = 'search';
    searchInput.placeholder = '搜索';
    searchInput.setAttribute('aria-label', '搜索联系人');
    searchInput.setAttribute('data-ct-focus', 'search-input');
    searchInput.value = local.searchQuery;
    searchInput.addEventListener('input', (e) => {
      local.searchQuery = searchInput.value;
      if (e && e.isComposing) return;
      rerenderSelf();
    });
    searchInput.addEventListener('compositionend', () => {
      local.searchQuery = searchInput.value;
      rerenderSelf();
    });
    searchWrap.appendChild(searchInput);

    if (local.searchQuery) {
      const clearBtn = makeEl(doc, 'button', 'st-cp-ct-search-clear');
      clearBtn.type = 'button';
      clearBtn.setAttribute('aria-label', '清空搜索');
      clearBtn.appendChild(createSvgIcon(doc, 'close', 11, 2.5));
      clearBtn.addEventListener('click', () => {
        local.searchQuery = '';
        rerenderSelf();
      });
      searchWrap.appendChild(clearBtn);
    } else {
      const micGlyph = makeEl(doc, 'span', 'st-cp-ct-search-mic');
      micGlyph.setAttribute('aria-hidden', 'true');
      micGlyph.appendChild(createSvgIcon(doc, 'mic', 16, 1.9));
      searchWrap.appendChild(micGlyph);
    }
    scroll.appendChild(searchWrap);

    const query = local.searchQuery.trim().toLowerCase();

    // Pinned `我的名片` (My Card) row + Auto-sync toggle (shown when not filtering or when My Card matches)
    if (!query) {
      scroll.appendChild(makeEl(doc, 'div', 'st-cp-ct-top-divider'));
      const myCardBtn = makeEl(doc, 'button', 'st-cp-ct-mycard');
      myCardBtn.type = 'button';
      myCardBtn.setAttribute('aria-label', `我的名片：${state.myCard.name}`);
      myCardBtn.appendChild(
        buildAvatarBadge(doc, state.myCard.avatarText || state.myCard.name, state.myCard.avatarTone, 54, { imageUrl: resolveCustomAvatarUrl(lastVm?.prefs, { isSelf: true }), uploadLabel: state.myCard.name || '我', onUpload: () => emit('onRequestAvatarUpload', { targetKey: '__self__', label: state.myCard.name || '我' }) })
      );
      const mcMain = makeEl(doc, 'div', 'st-cp-ct-mycard-main');
      mcMain.appendChild(makeEl(doc, 'div', 'st-cp-ct-mycard-name', state.myCard.name));
      const mcSub = state.myCard.title ? `我的名片 · ${state.myCard.title}` : '我的名片';
      mcMain.appendChild(makeEl(doc, 'div', 'st-cp-ct-mycard-sub', mcSub));
      myCardBtn.appendChild(mcMain);
      myCardBtn.addEventListener('click', () => openMyCardEditor(state));
      scroll.appendChild(myCardBtn);

      // Auto-sync toggle strip (temporarily hidden in UI; logic kept intact)
      const autoRow = makeEl(doc, 'div', 'st-cp-ct-autosync-row');
      autoRow.hidden = true;
      autoRow.appendChild(
        makeEl(doc, 'span', 'st-cp-ct-autosync-label', '随剧情自动补充新角色进通讯录')
      );
      const sw = makeEl(
        doc,
        'button',
        `st-cp-ct-switch${state.autoSyncFromStory ? ' is-on' : ''}`
      );
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-label', '随剧情自动补充新角色进通讯录');
      sw.setAttribute('aria-checked', String(Boolean(state.autoSyncFromStory)));
      sw.appendChild(makeEl(doc, 'span', 'st-cp-ct-switch-knob'));
      sw.addEventListener('click', () => {
        const nextVal = !state.autoSyncFromStory;
        emit('onToggleContactsAutoSync', {
          enabled: nextVal,
          autoSyncFromStory: nextVal,
        });
      });
      autoRow.appendChild(sw);
      scroll.appendChild(autoRow);
    }

    // Filter & group contacts by getContactSectionLetter
    const filtered = state.items.filter((item) => {
      if (!query) return true;
      const hay = `${item.name}\n${item.phone}\n${item.handle}\n${item.relation}\n${item.company}\n${item.note}`.toLowerCase();
      return hay.includes(query);
    });

    const grouped = new Map();
    for (const letter of CONTACTS_INDEX_LETTERS) {
      grouped.set(letter, []);
    }
    for (const item of filtered) {
      const sec = getContactSectionLetter(item.name || item.phone);
      const bucket = grouped.get(sec) || grouped.get('#');
      bucket.push(item);
    }

    const sectionEls = new Map();
    const sectionsWrap = makeEl(doc, 'div', 'st-cp-ct-sections');

    if (filtered.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-ct-empty');
      empty.appendChild(
        makeEl(doc, 'strong', '', query ? '无匹配联系人' : '通讯录还没有联系人')
      );
      empty.appendChild(
        makeEl(
          doc,
          'span',
          '',
          query
            ? '试试搜索其他姓名、手机号、关系或剧情备注。'
            : '从近期对话与角色关系自动提取联系人名片，或点右上角「+」手动添加。'
        )
      );
      if (!query) {
        const emptySyncBtn = makeEl(
          doc,
          'button',
          `st-cp-ct-empty-btn${isGenerating ? ' is-spinning' : ''}`
        );
        emptySyncBtn.type = 'button';
        emptySyncBtn.disabled = isGenerating;
        emptySyncBtn.appendChild(createSvgIcon(doc, 'sync', 15, 2));
        emptySyncBtn.appendChild(
          makeEl(doc, 'span', '', isGenerating ? '正在整理通讯录…' : '根据剧情生成联系人')
        );
        emptySyncBtn.addEventListener('click', () => {
          emit('onSyncContactsFromStory', { deliveryMode: 'silent_refresh' });
        });
        empty.appendChild(emptySyncBtn);
      }
      sectionsWrap.appendChild(empty);
    } else {
      for (const letter of CONTACTS_INDEX_LETTERS) {
        const bucket = grouped.get(letter);
        if (!bucket || bucket.length === 0) continue;

        const secEl = makeEl(doc, 'section', 'st-cp-ct-section');
        secEl.dataset.ctSection = letter;
        secEl.appendChild(makeEl(doc, 'div', 'st-cp-ct-section-header', letter));

        for (const item of bucket) {
          const row = makeEl(doc, 'button', 'st-cp-ct-row');
          row.type = 'button';
          row.dataset.contactId = item.id;
          row.setAttribute(
            'aria-label',
            item.relation ? `${item.name}，${item.relation}` : item.name
          );
          row.appendChild(makeEl(doc, 'span', 'st-cp-ct-row-name', item.name));
          if (item.relation) {
            row.appendChild(makeEl(doc, 'span', 'st-cp-ct-row-tag', item.relation));
          }
          row.addEventListener('click', () => {
            local.detailId = item.id;
            local.view = 'detail';
            local.confirmDeleteId = '';
            rerenderSelf();
          });
          secEl.appendChild(row);
        }

        sectionEls.set(letter, secEl);
        sectionsWrap.appendChild(secEl);
      }

      sectionsWrap.appendChild(
        makeEl(doc, 'div', 'st-cp-ct-count-footer', `${filtered.length} 位联系人`)
      );
    }

    scroll.appendChild(sectionsWrap);
    bodyWrap.appendChild(scroll);

    // Right-edge vertical A–Z # blue shortcut index bar (p4 exact!)
    const indexBar = makeEl(doc, 'nav', 'st-cp-ct-indexbar');
    indexBar.setAttribute('aria-label', '字母快捷索引');
    for (const letter of CONTACTS_INDEX_LETTERS) {
      const hasItems = sectionEls.has(letter);
      const idxBtn = makeEl(
        doc,
        'button',
        `st-cp-ct-index-btn${hasItems ? '' : ' is-dim'}`,
        letter
      );
      idxBtn.type = 'button';
      idxBtn.dataset.indexLetter = letter;
      idxBtn.setAttribute('aria-label', `跳到 ${letter} 分组`);
      idxBtn.addEventListener('click', () => {
        local.activeIndexLetter = letter;
        let targetEl = sectionEls.get(letter) || null;
        if (!targetEl && sectionEls.size > 0) {
          // Find next populated section after this letter
          const startPos = CONTACTS_INDEX_LETTERS.indexOf(letter);
          for (let i = startPos + 1; i < CONTACTS_INDEX_LETTERS.length; i += 1) {
            const candidate = sectionEls.get(CONTACTS_INDEX_LETTERS[i]);
            if (candidate) {
              targetEl = candidate;
              break;
            }
          }
        }
        if (targetEl) {
          if (typeof targetEl.scrollIntoView === 'function') {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (typeof targetEl.offsetTop === 'number') {
            scroll.scrollTop = targetEl.offsetTop;
          }
        }
      });
      indexBar.appendChild(idxBtn);
    }
    bodyWrap.appendChild(indexBar);

    frag.appendChild(bodyWrap);
    return { fragment: frag, scrollEl: scroll };
  }

  /* ------------------------------------------------------------------------ *
   * View 2: Contact Detail Page (iOS Contact Poster Style)
   * ------------------------------------------------------------------------ */

  function buildDetailView(doc, state, item) {
    const frag = doc.createDocumentFragment();

    const nav = makeEl(doc, 'header', 'st-cp-ct-navbar');
    const backBtn = makeEl(doc, 'button', 'st-cp-ct-back-btn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回通讯录列表');
    backBtn.title = '返回通讯录列表';
    backBtn.appendChild(createSvgIcon(doc, 'back', 20, 2.1));
    backBtn.addEventListener('click', () => {
      local.view = 'list';
      local.confirmDeleteId = '';
      rerenderSelf();
    });
    nav.appendChild(backBtn);

    nav.appendChild(makeEl(doc, 'div', 'st-cp-ct-nav-spacer'));

    const right = makeEl(doc, 'div', 'st-cp-ct-nav-right');
    const editTopBtn = makeEl(doc, 'button', 'st-cp-ct-text-btn', '编辑');
    editTopBtn.type = 'button';
    editTopBtn.addEventListener('click', () => openEditContactForm(item));
    right.appendChild(editTopBtn);
    right.appendChild(buildClosePhoneBtn(doc));
    nav.appendChild(right);
    frag.appendChild(nav);

    const scroll = makeEl(doc, 'div', 'st-cp-ct-scroll');

    // Contact Poster Hero
    const poster = makeEl(doc, 'section', 'st-cp-ct-poster');
    poster.appendChild(buildAvatarBadge(doc, item.avatarText || item.name, item.avatarTone, 82, { imageUrl: resolveCustomAvatarUrl(lastVm?.prefs, { name: item.name }), uploadLabel: item.name, onUpload: () => emit('onRequestAvatarUpload', { targetKey: buildPersonAvatarKey(item.name), label: item.name }) }));
    poster.appendChild(makeEl(doc, 'h1', 'st-cp-ct-poster-name', item.name));
    const subParts = [item.relation, item.company].filter(Boolean);
    poster.appendChild(
      makeEl(
        doc,
        'div',
        'st-cp-ct-poster-sub',
        subParts.length > 0
          ? subParts.join(' · ')
          : item.source === 'manual'
            ? '手动添加联系人'
            : '剧情角色联系人'
      )
    );
    scroll.appendChild(poster);

    // 4 Quick Action Rounded Buttons: 发信息 / 朋友圈 / 编辑 / 删除
    const quickGrid = makeEl(doc, 'div', 'st-cp-ct-quick-grid');

    const msgTile = makeEl(doc, 'button', 'st-cp-ct-quick-tile');
    msgTile.type = 'button';
    msgTile.setAttribute('aria-label', `给 ${item.name} 发信息`);
    msgTile.appendChild(createSvgIcon(doc, 'message', 20, 1.9));
    msgTile.appendChild(makeEl(doc, 'span', '', '发信息'));
    msgTile.addEventListener('click', () => {
      emit('onOpenContactMessage', {
        id: item.id,
        name: item.name,
        phone: item.phone,
        handle: item.handle,
      });
    });
    quickGrid.appendChild(msgTile);

    const wxTile = makeEl(doc, 'button', 'st-cp-ct-quick-tile st-cp-ct-quick-tile--wechat');
    wxTile.type = 'button';
    wxTile.setAttribute('aria-label', '查看朋友圈');
    wxTile.appendChild(createSvgIcon(doc, 'moments', 20, 1.85));
    wxTile.appendChild(makeEl(doc, 'span', '', '朋友圈'));
    wxTile.addEventListener('click', () => {
      emit('onOpenWeChatMoments', { id: item.id, name: item.name });
    });
    quickGrid.appendChild(wxTile);

    const editTile = makeEl(doc, 'button', 'st-cp-ct-quick-tile');
    editTile.type = 'button';
    editTile.setAttribute('aria-label', '编辑联系人');
    editTile.appendChild(createSvgIcon(doc, 'edit', 19, 1.9));
    editTile.appendChild(makeEl(doc, 'span', '', '编辑'));
    editTile.addEventListener('click', () => openEditContactForm(item));
    quickGrid.appendChild(editTile);

    const delTile = makeEl(doc, 'button', 'st-cp-ct-quick-tile st-cp-ct-quick-tile--danger');
    delTile.type = 'button';
    delTile.setAttribute('aria-label', '删除联系人');
    delTile.appendChild(createSvgIcon(doc, 'trash', 19, 1.9));
    delTile.appendChild(makeEl(doc, 'span', '', '删除'));
    delTile.addEventListener('click', () => {
      local.confirmDeleteId = item.id;
      rerenderSelf();
    });
    quickGrid.appendChild(delTile);

    scroll.appendChild(quickGrid);

    // Info Card 1: Phone & Social/WeChat Handle
    const contactGroup = makeEl(doc, 'section', 'st-cp-ct-card-group');
    const phoneRow = makeEl(doc, 'div', 'st-cp-ct-info-row');
    phoneRow.appendChild(makeEl(doc, 'span', 'st-cp-ct-info-label', '电话号码'));
    phoneRow.appendChild(
      makeEl(
        doc,
        'span',
        `st-cp-ct-info-value ${item.phone ? 'st-cp-ct-info-value--link' : 'st-cp-ct-info-value--muted'}`,
        item.phone || '未记录号码'
      )
    );
    contactGroup.appendChild(phoneRow);

    const handleRow = makeEl(doc, 'div', 'st-cp-ct-info-row');
    handleRow.appendChild(makeEl(doc, 'span', 'st-cp-ct-info-label', '账号 / 微信号'));
    handleRow.appendChild(
      makeEl(
        doc,
        'span',
        `st-cp-ct-info-value ${item.handle ? 'st-cp-ct-info-value--link' : 'st-cp-ct-info-value--muted'}`,
        item.handle || '未记录账号'
      )
    );
    contactGroup.appendChild(handleRow);
    scroll.appendChild(contactGroup);

    // Info Card 2: Relation & Company
    const relGroup = makeEl(doc, 'section', 'st-cp-ct-card-group');
    const relRow = makeEl(doc, 'div', 'st-cp-ct-info-row');
    relRow.appendChild(makeEl(doc, 'span', 'st-cp-ct-info-label', '关系标签'));
    relRow.appendChild(
      makeEl(
        doc,
        'span',
        `st-cp-ct-info-value ${item.relation ? '' : 'st-cp-ct-info-value--muted'}`,
        item.relation || '暂未标注关系'
      )
    );
    relGroup.appendChild(relRow);

    if (item.company) {
      const compRow = makeEl(doc, 'div', 'st-cp-ct-info-row');
      compRow.appendChild(makeEl(doc, 'span', 'st-cp-ct-info-label', '所属单位 / 机构'));
      compRow.appendChild(makeEl(doc, 'span', 'st-cp-ct-info-value', item.company));
      relGroup.appendChild(compRow);
    }
    scroll.appendChild(relGroup);

    // Info Card 3: Story Impression & Notes
    const noteGroup = makeEl(doc, 'section', 'st-cp-ct-card-group');
    const noteRow = makeEl(doc, 'div', 'st-cp-ct-info-row');
    noteRow.appendChild(makeEl(doc, 'span', 'st-cp-ct-info-label', '剧情印象与备注'));
    noteRow.appendChild(
      makeEl(
        doc,
        'span',
        `st-cp-ct-info-value ${item.note ? '' : 'st-cp-ct-info-value--muted'}`,
        item.note || '暂无剧情备注，可点「编辑」记录你们之间的故事细节。'
      )
    );
    noteGroup.appendChild(noteRow);
    scroll.appendChild(noteGroup);

    frag.appendChild(scroll);

    // In-app Delete Confirmation Sheet
    if (local.confirmDeleteId === item.id) {
      const sheet = makeEl(doc, 'div', 'st-cp-ct-sheet');
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-label', '删除联系人确认框');
      sheet.addEventListener('click', (e) => {
        if (e.target === sheet) {
          local.confirmDeleteId = '';
          rerenderSelf();
        }
      });

      const g1 = makeEl(doc, 'div', 'st-cp-ct-sheet-group');
      g1.appendChild(
        makeEl(doc, 'div', 'st-cp-ct-sheet-caption', `确定要从通讯录中删除「${item.name}」吗？`)
      );
      const confirmBtn = makeEl(
        doc,
        'button',
        'st-cp-ct-sheet-btn st-cp-ct-sheet-btn--danger',
        '确认删除'
      );
      confirmBtn.type = 'button';
      confirmBtn.setAttribute('aria-label', '确认删除联系人');
      confirmBtn.addEventListener('click', () => {
        local.confirmDeleteId = '';
        local.view = 'list';
        local.detailId = '';
        emit('onDeleteContactEntry', { id: item.id, name: item.name });
        rerenderSelf();
      });
      g1.appendChild(confirmBtn);
      sheet.appendChild(g1);

      const g2 = makeEl(doc, 'div', 'st-cp-ct-sheet-group');
      const cancelBtn = makeEl(
        doc,
        'button',
        'st-cp-ct-sheet-btn st-cp-ct-sheet-btn--cancel',
        '取消'
      );
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', () => {
        local.confirmDeleteId = '';
        rerenderSelf();
      });
      g2.appendChild(cancelBtn);
      sheet.appendChild(g2);

      frag.appendChild(sheet);
    }

    return { fragment: frag, scrollEl: scroll };
  }

  /* ------------------------------------------------------------------------ *
   * View 3: `+ 加入联系人` / `编辑联系人` Form Page
   * ------------------------------------------------------------------------ */

  function buildContactFormView(doc) {
    const draft = local.formDraft || {
      id: '',
      name: '',
      phone: '',
      relation: '',
      company: '',
      handle: '',
      note: '',
      avatarTone: 0,
    };
    local.formDraft = draft;
    const isEdit = Boolean(draft.id);

    const frag = doc.createDocumentFragment();
    const nav = makeEl(doc, 'header', 'st-cp-ct-navbar');

    const cancelBtn = makeEl(doc, 'button', 'st-cp-ct-text-btn', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.view = isEdit && local.detailId ? 'detail' : 'list';
      local.formDraft = null;
      rerenderSelf();
    });
    nav.appendChild(cancelBtn);

    nav.appendChild(
      makeEl(doc, 'h2', 'st-cp-ct-nav-title', isEdit ? '编辑联系人' : '加入联系人')
    );

    const saveBtn = makeEl(doc, 'button', 'st-cp-ct-text-btn st-cp-ct-text-btn--bold', '保存');
    saveBtn.type = 'button';
    saveBtn.setAttribute('aria-label', '保存联系人');
    saveBtn.disabled = !draft.name.trim();
    nav.appendChild(saveBtn);
    frag.appendChild(nav);

    const scroll = makeEl(doc, 'div', 'st-cp-ct-scroll');

    const avatarBox = makeEl(doc, 'div', 'st-cp-ct-form-avatar-box');
    let avatarPreview = buildAvatarBadge(doc, draft.name || '新', draft.avatarTone, 74, { imageUrl: draft.name ? resolveCustomAvatarUrl(lastVm?.prefs, { name: draft.name }) : '', uploadLabel: draft.name || '新联系人', onUpload: () => { if (str(draft.name).trim()) emit('onRequestAvatarUpload', { targetKey: buildPersonAvatarKey(draft.name), label: draft.name }); else toast('请先填写联系人姓名再上传头像', 'info'); } });
    avatarBox.appendChild(avatarPreview);

    const tonePicker = makeEl(doc, 'div', 'st-cp-ct-tone-picker');
    TONE_OPTIONS.forEach((toneKey, t) => {
      const dot = makeEl(
        doc,
        'button',
        `st-cp-ct-tone-dot st-cp-ct-avatar--tone-${toneKey}${resolveToneName(draft.avatarTone) === toneKey ? ' is-selected' : ''}`
      );
      dot.type = 'button';
      dot.setAttribute('aria-label', `头像配色 ${t + 1}`);
      dot.addEventListener('click', () => {
        draft.avatarTone = toneKey;
        rerenderSelf();
      });
      tonePicker.appendChild(dot);
    });
    avatarBox.appendChild(tonePicker);
    scroll.appendChild(avatarBox);

    const formGroup = makeEl(doc, 'div', 'st-cp-ct-card-group');
    const appendField = (label, key, placeholder, focusKey, type = 'text', maxLen = 80) => {
      const row = makeEl(doc, 'label', 'st-cp-ct-field-row');
      row.appendChild(makeEl(doc, 'span', 'st-cp-ct-field-label', label));
      const input = makeEl(doc, 'input', 'st-cp-ct-input');
      input.type = type;
      input.maxLength = maxLen;
      input.placeholder = placeholder;
      input.setAttribute('aria-label', label);
      input.setAttribute('data-ct-focus', focusKey);
      input.value = draft[key] || '';
      input.addEventListener('input', () => {
        draft[key] = input.value;
        if (key === 'name') {
          saveBtn.disabled = !draft.name.trim();
          const span = avatarPreview.children && avatarPreview.children[0];
          if (span) {
            const first = [...(draft.name.trim() || '新')][0] || '新';
            span.textContent = first.toUpperCase();
          }
        }
      });
      row.appendChild(input);
      formGroup.appendChild(row);
    };

    appendField('姓名/备注名', 'name', '必填，如：黎曜 / Chris', 'form-name', 'text', 60);
    appendField('电话号码', 'phone', '如：139 0601 8821', 'form-phone', 'tel', 40);
    appendField('关系标签', 'relation', '如：对手戏男主 / 执行经纪人', 'form-relation', 'text', 80);
    appendField('单位/机构', 'company', '如：某某集团 / 研究院 / 工作室', 'form-company', 'text', 80);
    appendField('账号/微信号', 'handle', '如：@liyao_official / wxid_...', 'form-handle', 'text', 80);

    const noteRow = makeEl(doc, 'label', 'st-cp-ct-field-row st-cp-ct-field-row--stack');
    noteRow.appendChild(makeEl(doc, 'span', 'st-cp-ct-field-label', '剧情备注'));
    const noteArea = makeEl(doc, 'textarea', 'st-cp-ct-textarea');
    noteArea.maxLength = 500;
    noteArea.placeholder = '记录与 TA 的私密相处细节、喜好或剧情备忘…';
    noteArea.setAttribute('aria-label', '剧情备注');
    noteArea.setAttribute('data-ct-focus', 'form-note');
    noteArea.value = draft.note || '';
    noteArea.addEventListener('input', () => {
      draft.note = noteArea.value;
    });
    noteRow.appendChild(noteArea);
    formGroup.appendChild(noteRow);

    scroll.appendChild(formGroup);
    frag.appendChild(scroll);

    saveBtn.addEventListener('click', () => {
      const cleanName = draft.name.trim();
      if (!cleanName) return;
      if (doc && doc.activeElement && rootEl?.contains(doc.activeElement) && typeof doc.activeElement.blur === 'function') {
        try { doc.activeElement.blur(); } catch { /* ignore */ }
      }
      local.view = isEdit && local.detailId ? 'detail' : 'list';
      local.formDraft = null;
      const vmBefore = lastVm;
      emit('onSaveContactEntry', {
        id: draft.id || '',
        name: cleanName,
        phone: draft.phone.trim(),
        relation: draft.relation.trim(),
        company: draft.company.trim(),
        handle: draft.handle.trim(),
        note: draft.note.trim(),
        avatarText: ([...cleanName][0] || '友').toUpperCase(),
        avatarTone: resolveToneName(draft.avatarTone),
        source: 'manual',
      });
      if (lastVm === vmBefore) rerenderSelf();
    });

    return { fragment: frag, scrollEl: scroll };
  }

  /* ------------------------------------------------------------------------ *
   * View 4: `编辑我的名片` (My Card Editor)
   * ------------------------------------------------------------------------ */

  function buildMyCardFormView(doc) {
    const draft = local.myCardDraft || {
      name: '',
      phone: '',
      title: '',
      note: '',
      avatarTone: 0,
    };
    local.myCardDraft = draft;

    const frag = doc.createDocumentFragment();
    const nav = makeEl(doc, 'header', 'st-cp-ct-navbar');

    const cancelBtn = makeEl(doc, 'button', 'st-cp-ct-text-btn', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.view = 'list';
      local.myCardDraft = null;
      rerenderSelf();
    });
    nav.appendChild(cancelBtn);

    nav.appendChild(makeEl(doc, 'h2', 'st-cp-ct-nav-title', '编辑我的名片'));

    const saveBtn = makeEl(doc, 'button', 'st-cp-ct-text-btn st-cp-ct-text-btn--bold', '保存');
    saveBtn.type = 'button';
    saveBtn.setAttribute('aria-label', '保存我的名片');
    saveBtn.disabled = !draft.name.trim();
    nav.appendChild(saveBtn);
    frag.appendChild(nav);

    const scroll = makeEl(doc, 'div', 'st-cp-ct-scroll');

    const avatarBox = makeEl(doc, 'div', 'st-cp-ct-form-avatar-box');
    const avatarPreview = buildAvatarBadge(doc, draft.name || '我', draft.avatarTone, 74, { imageUrl: resolveCustomAvatarUrl(lastVm?.prefs, { isSelf: true }), uploadLabel: draft.name || '我', onUpload: () => emit('onRequestAvatarUpload', { targetKey: '__self__', label: draft.name || '我' }) });
    avatarBox.appendChild(avatarPreview);

    const tonePicker = makeEl(doc, 'div', 'st-cp-ct-tone-picker');
    TONE_OPTIONS.forEach((toneKey, t) => {
      const dot = makeEl(
        doc,
        'button',
        `st-cp-ct-tone-dot st-cp-ct-avatar--tone-${toneKey}${resolveToneName(draft.avatarTone) === toneKey ? ' is-selected' : ''}`
      );
      dot.type = 'button';
      dot.setAttribute('aria-label', `名片头像配色 ${t + 1}`);
      dot.addEventListener('click', () => {
        draft.avatarTone = toneKey;
        rerenderSelf();
      });
      tonePicker.appendChild(dot);
    });
    avatarBox.appendChild(tonePicker);
    scroll.appendChild(avatarBox);

    const formGroup = makeEl(doc, 'div', 'st-cp-ct-card-group');
    const appendField = (label, key, placeholder, focusKey, type = 'text', maxLen = 80) => {
      const row = makeEl(doc, 'label', 'st-cp-ct-field-row');
      row.appendChild(makeEl(doc, 'span', 'st-cp-ct-field-label', label));
      const input = makeEl(doc, 'input', 'st-cp-ct-input');
      input.type = type;
      input.maxLength = maxLen;
      input.placeholder = placeholder;
      input.setAttribute('aria-label', label);
      input.setAttribute('data-ct-focus', focusKey);
      input.value = draft[key] || '';
      input.addEventListener('input', () => {
        draft[key] = input.value;
        if (key === 'name') {
          saveBtn.disabled = !draft.name.trim();
          const span = avatarPreview.children && avatarPreview.children[0];
          if (span) {
            const first = [...(draft.name.trim() || '我')][0] || '我';
            span.textContent = first.toUpperCase();
          }
        }
      });
      row.appendChild(input);
      formGroup.appendChild(row);
    };

    appendField('我的姓名', 'name', '必填，如：夏知微', 'mycard-name', 'text', 48);
    appendField('我的号码', 'phone', '如：138 0102 9912', 'mycard-phone', 'tel', 40);
    appendField('身份/头衔', 'title', '如：青年演员 · 拾光影业', 'mycard-title', 'text', 80);

    const noteRow = makeEl(doc, 'label', 'st-cp-ct-field-row st-cp-ct-field-row--stack');
    noteRow.appendChild(makeEl(doc, 'span', 'st-cp-ct-field-label', '个人状态备注'));
    const noteArea = makeEl(doc, 'textarea', 'st-cp-ct-textarea');
    noteArea.maxLength = 360;
    noteArea.placeholder = '记录你的当前档期、身份设定或个人签名…';
    noteArea.setAttribute('aria-label', '个人状态备注');
    noteArea.setAttribute('data-ct-focus', 'mycard-note');
    noteArea.value = draft.note || '';
    noteArea.addEventListener('input', () => {
      draft.note = noteArea.value;
    });
    noteRow.appendChild(noteArea);
    formGroup.appendChild(noteRow);

    scroll.appendChild(formGroup);
    frag.appendChild(scroll);

    saveBtn.addEventListener('click', () => {
      const cleanName = draft.name.trim();
      if (!cleanName) return;
      if (doc && doc.activeElement && rootEl?.contains(doc.activeElement) && typeof doc.activeElement.blur === 'function') {
        try { doc.activeElement.blur(); } catch { /* ignore */ }
      }
      local.view = 'list';
      local.myCardDraft = null;
      const vmBefore = lastVm;
      emit('onUpdateMyContactCard', {
        name: cleanName,
        phone: draft.phone.trim(),
        title: draft.title.trim(),
        note: draft.note.trim(),
        avatarText: ([...cleanName][0] || '我').toUpperCase(),
        avatarTone: resolveToneName(draft.avatarTone),
      });
      if (lastVm === vmBefore) rerenderSelf();
    });

    return { fragment: frag, scrollEl: scroll };
  }

  /* ------------------------------------------------------------------------ *
   * Main Render Entry
   * ------------------------------------------------------------------------ */

  function render(vm, callbacks) {
    lastVm = vm;
    lastCallbacks = isObj(callbacks) ? callbacks : {};
    const doc = resolveDoc();
    if (!doc) {
      throw new Error('Contacts UI requires a valid Document via getDoc().');
    }

    saveCurrentScroll();
    const focusInfo = captureFocus(doc);

    if (!rootEl || rootEl.ownerDocument !== doc) {
      rootEl = doc.createElement('section');
      rootEl.className = 'st-cp-app st-cp-ct';
      rootEl.setAttribute('aria-label', '通讯录');
    }

    const rawContacts = isObj(vm?.chatState?.apps?.contacts)
      ? vm.chatState.apps.contacts
      : isObj(vm?.contacts)
        ? vm.contacts
        : isObj(vm?.apps?.contacts)
          ? vm.apps.contacts
          : null;

    const viewerName =
      str(vm?.userName || vm?.chatState?.userName || rawContacts?.myCard?.name || '我').trim() ||
      '我';

    const state = rawContacts
      ? normalizeContactsState(rawContacts, viewerName)
      : createFreshContactsState(viewerName);
    lastState = state;
    const isGenerating = Boolean(vm?.isGenerating);

    const activeDetailItem =
      local.view === 'detail'
        ? state.items.find((it) => it.id === local.detailId) || null
        : null;
    if (local.view === 'detail' && !activeDetailItem) {
      local.view = 'list';
      local.detailId = '';
      local.confirmDeleteId = '';
    }

    rootEl.dataset.ctView = local.view;
    let built = null;
    let scrollKey = local.view;

    if (local.view === 'detail' && activeDetailItem) {
      built = buildDetailView(doc, state, activeDetailItem);
      scrollKey = `detail:${activeDetailItem.id}`;
    } else if (local.view === 'form') {
      built = buildContactFormView(doc);
      scrollKey = 'form';
    } else if (local.view === 'mycard') {
      built = buildMyCardFormView(doc);
      scrollKey = 'mycard';
    } else {
      built = buildListView(doc, state, isGenerating);
      scrollKey = 'list';
    }

    rootEl.replaceChildren(built.fragment);
    if (built.scrollEl) restoreScroll(built.scrollEl, scrollKey);
    restoreFocus(focusInfo);
    return rootEl;
  }

  return {
    render,
    resetState,
  };
}
