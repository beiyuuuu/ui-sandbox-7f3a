import {
  NOTES_TRACKED_APPS,
  PINNED_PUBLIC_MEMORY_NOTE_ID,
  createFreshNotesState,
  normalizeNotesState,
  collectNotesIncrementalDelta,
} from '../core/notes-protocol.js';
import { buildPublicSocialMemoryOverview } from '../core/cross-app-bridge.js';

const APP_LABEL_MAP = Object.freeze(Object.fromEntries(NOTES_TRACKED_APPS));
const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SPECS = {
  back: [['path', { d: 'M15.5 19.5 8 12l7.5-7.5' }]],
  chevronRight: [['path', { d: 'm9.5 6.5 5.5 5.5-5.5 5.5' }]],
  close: [['path', { d: 'M17 7 7 17M7 7l10 10' }]],
  clearCircle: [
    ['circle', { cx: '12', cy: '12', r: '9', fill: 'currentColor', stroke: 'none' }],
    ['path', { d: 'm9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6', stroke: '#ffffff', 'stroke-width': '1.9' }],
  ],
  search: [
    ['circle', { cx: '10.8', cy: '10.8', r: '6.6' }],
    ['path', { d: 'm19.5 19.5-3.9-3.9' }],
  ],
  compose: [
    ['path', { d: 'M11 4H6.8A2.8 2.8 0 0 0 4 6.8v10.4A2.8 2.8 0 0 0 6.8 20h10.4a2.8 2.8 0 0 0 2.8-2.8V13' }],
    ['path', { d: 'M17.6 3.6a1.9 1.9 0 0 1 2.7 2.7L12 14.6l-3.6.9.9-3.6 8.3-8.3Z' }],
  ],
  moreCircle: [
    ['circle', { cx: '12', cy: '12', r: '9.2' }],
    ['circle', { cx: '8.3', cy: '12', r: '1.15', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '12', cy: '12', r: '1.15', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '15.7', cy: '12', r: '1.15', fill: 'currentColor', stroke: 'none' }],
  ],
  sparkles: [
    ['path', { d: 'm12 3 1.7 4.6L18.3 9.3l-4.6 1.7L12 15.6l-1.7-4.6-4.6-1.7 4.6-1.7L12 3Z' }],
    ['path', { d: 'm18.5 15.5.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8.8-2.1Z' }],
  ],
  check: [['path', { d: 'm5.5 12.5 4.2 4.2L18.5 7.8' }]],
  checkCircle: [
    ['circle', { cx: '12', cy: '12', r: '8.8' }],
    ['path', { d: 'm8.4 12.3 2.4 2.4 4.9-5' }],
  ],
  folder: [
    ['path', { d: 'M3.5 7.5a2 2 0 0 1 2-2h4.1l1.8 2h7.1a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5Z' }],
  ],
  pin: [
    ['path', { d: 'm14.5 4.5 5 5-2.2 2.2-.9-.3-3.5 3.5.4 2.3-1.4 1.4-3.7-3.7-4.2 4.2' }],
    ['path', { d: 'm8.2 14.9-3.1-3.1 1.4-1.4 2.3.4 3.5-3.5-.3-.9L14.5 4.5' }],
  ],
  globe: [
    ['circle', { cx: '12', cy: '12', r: '8.8' }],
    ['path', { d: 'M3.5 12h17M12 3.3c2.4 2.3 3.7 5.4 3.7 8.7s-1.3 6.4-3.7 8.7c-2.4-2.3-3.7-5.4-3.7-8.7s1.3-6.4 3.7-8.7Z' }],
  ],
  copy: [
    ['rect', { x: '8.5', y: '8.5', width: '11', height: '11', rx: '2.2' }],
    ['path', { d: 'M15.5 8.5V6.6a2.1 2.1 0 0 0-2.1-2.1H6.6a2.1 2.1 0 0 0-2.1 2.1v6.8a2.1 2.1 0 0 0 2.1 2.1h1.9' }],
  ],
  refresh: [
    ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
    ['path', { d: 'M20.5 3.5V9h-5.5' }],
  ],
  trash: [
    ['path', { d: 'M4.5 7h15M9.8 11v5.8M14.2 11v5.8M6.5 7l.9 11.8a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9L17.5 7M9.2 7V4.6a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1V7' }],
  ],
  spinner: [
    ['path', { d: 'M12 3.2a8.8 8.8 0 1 1-6.2 2.6' }],
  ],
};

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function makeEl(doc, tag, className = '', text = undefined) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function createSvgIcon(doc, name, size = 16, strokeWidth = 1.9, extraClass = '') {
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
  if (extraClass) svg.setAttribute('class', extraClass);
  const specs = ICON_SPECS[name] || ICON_SPECS.compose;
  for (const [tag, attrs] of specs) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    svg.appendChild(node);
  }
  return svg;
}

function formatShortNoteDate(ts, item) {
  const numTs = Number(ts);
  if (Number.isFinite(numTs) && numTs > 946684800000) {
    const d = new Date(numTs);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) return `${hh}:${mm}`;
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }
  if (item && Number(item.floorEnd) > 0) {
    return `#${item.floorEnd}楼后`;
  }
  return '刚刚';
}

function formatFullNoteTimestamp(ts) {
  const numTs = Number(ts);
  if (!Number.isFinite(numTs) || numTs <= 946684800000) return '';
  const d = new Date(numTs);
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${month}月${day}日 ${hh}:${mm}`;
}

function formatCleanSingleLineSnippet(content) {
  const raw = String(content || '').trim();
  if (!raw) return '无附加文本';
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (const line of lines) {
    if (/^【[^】]+】$/.test(line)) continue;
    const cleaned = line.replace(/^[·•\-*]+\s*/, '').trim();
    if (cleaned) return cleaned;
  }
  return lines[0].replace(/^[·•\-*]+\s*/, '').trim() || '无附加文本';
}

function formatFolderSourceCaption(item) {
  const apps = Array.isArray(item?.includedApps) ? item.includedApps : [];
  const labels = apps.map((id) => APP_LABEL_MAP[id] || id).filter(Boolean);
  if (labels.length === 0) return '手写备忘';
  if (labels.length <= 3) return labels.join(' · ');
  return `${labels.slice(0, 3).join(' · ')} +${labels.length - 3}`;
}

function statusPillMeta(item, currentStoryFloor = 0) {
  if (item.status === 'synced') {
    const floorText = item.syncedAtFloor !== null ? `#${item.syncedAtFloor}楼` : '正戏';
    return {
      cls: 'st-cp-nt-status-pill--synced',
      dotCls: 'is-synced',
      label: `已同步 ${floorText}`,
      nextStatus: 'queued',
      title: '点击重新设为「待带入下一层」',
    };
  }
  if (item.status === 'hold') {
    return {
      cls: 'st-cp-nt-status-pill--hold',
      dotCls: 'is-hold',
      label: '仅留存',
      nextStatus: 'queued',
      title: '点击切换为「待带入下一层」',
    };
  }
  if (item.targetStoryFloor !== null && currentStoryFloor >= item.targetStoryFloor) {
    return {
      cls: 'st-cp-nt-status-pill--synced',
      dotCls: 'is-synced',
      label: `已带入 #${item.targetStoryFloor}楼`,
      nextStatus: 'hold',
      title: '已注入该楼正戏，原地重刷仍保留；发下一层后自动归档（点击可撤下暂存）',
    };
  }
  return {
    cls: 'st-cp-nt-status-pill--queued',
    dotCls: 'is-queued',
    label: '待带入正戏',
    nextStatus: 'hold',
    title: '将在下一层正戏自动带入（点击可切换为仅留存）',
  };
}

/**
 * Provides clean mock data for preview or standalone testing.
 */
export function createDefaultNotesMockData() {
  return {
    injectionMode: 'notes_curated',
    closeReminderEnabled: true,
    selectedDeltaApps: ['imessage', 'wechat', 'weibo', 'x', 'facebook', 'forum', 'live'],
    focusDraft: '',
    activeNoteId: '',
    lastError: null,
    cursor: {
      lastArchivedFloor: 10,
      imessage: {},
      weibo: { postIds: [], commentIds: [], likedPostIds: [] },
      wechat: { postIds: [], commentIds: [], likedPostIds: [] },
      x: { postIds: [], commentIds: [], likedPostIds: [] },
      facebook: { postIds: [], commentIds: [], storyIds: [], reactedPostIds: [] },
      forum: { postIds: [], commentIds: [] },
      live: { eventIds: [] },
    },
    items: [
      {
        id: 'note_demo_1',
        title: '第 10 楼后 · 周五散场夜',
        content: '【信息】\n· 与沈砚（双方均知情）：约定周六下午三点在南门咖啡馆碰面，他已经转来 200 元定金（已收款）。\n\n【微信朋友圈】\n· 沈砚发圈晒了深夜街景（共同好友可见）：玩家顺手点了个赞。',
        floorStart: 8,
        floorEnd: 10,
        includedApps: ['imessage', 'wechat'],
        status: 'queued',
        targetStoryFloor: null,
        syncedAtFloor: null,
        rawDeltaSnapshot: '【信息 (iMessage)】\n· 会话：沈砚 [与主卡角色 沈砚 直接私聊]\n  - 沈砚：周六三点南门见，咖啡我请。',
        createdAt: 1734945000000,
        updatedAt: 1734945000000,
      },
      {
        id: 'note_demo_2',
        title: '第 8 楼后 · 午后摸鱼',
        content: '【微博】\n· 匿名小号吃瓜吐槽（玩家匿名小号/私密锁推 · 任何角色均不知皮下归属）：随手转了一条职场热搜。',
        floorStart: 6,
        floorEnd: 8,
        includedApps: ['weibo'],
        status: 'synced',
        targetStoryFloor: 9,
        syncedAtFloor: 9,
        rawDeltaSnapshot: '',
        createdAt: 1734936000000,
        updatedAt: 1734936000000,
      },
      {
        id: 'note_demo_3',
        title: '礼物灵感清单',
        content: '下个月纪念日备选：黑胶唱片机、复古胶片相机、南山温泉周末双人房。',
        floorStart: 4,
        floorEnd: 4,
        includedApps: [],
        status: 'hold',
        targetStoryFloor: null,
        syncedAtFloor: null,
        rawDeltaSnapshot: '',
        createdAt: 1734850000000,
        updatedAt: 1734850000000,
      },
    ],
  };
}

/**
 * Factory matching `createContactsSubApp` / `createAiSubApp` single-top-level-export convention.
 */
export function createNotesSubApp(callbacks = {}) {
  let rootEl = null;
  const local = {
    searchQuery: '',
    searchComposing: false,
    prefsExpanded: false,
    focusDraft: null,
    activeNoteId: '',
  };

  function safeCall(fn, payload) {
    if (typeof fn === 'function') fn(payload);
  }

  function resetState() {
    local.searchQuery = '';
    local.searchComposing = false;
    local.prefsExpanded = false;
    local.focusDraft = null;
    local.activeNoteId = '';
  }

  function resolveEffectiveState(vm) {
    const rawNotes = isObj(vm?.chatState?.apps?.notes)
      ? vm.chatState.apps.notes
      : (isObj(vm?.notes) ? vm.notes : null);
    return rawNotes ? normalizeNotesState(rawNotes) : createFreshNotesState();
  }

  function resolveDeltaReport(vm, notesState) {
    if (isObj(vm?.notesDeltaReport) && isObj(vm.notesDeltaReport.perApp)) {
      return vm.notesDeltaReport;
    }
    const chatState = isObj(vm?.chatState) ? vm.chatState : { apps: { notes: notesState } };
    const currentStoryFloor = Number(vm?.currentStoryFloor ?? vm?.lastFloorIdx ?? 0) || 0;
    const charName = typeof vm?.charName === 'string' && vm.charName.trim() ? vm.charName.trim() : '角色';
    const userName = typeof vm?.userName === 'string' && vm.userName.trim() ? vm.userName.trim() : '玩家';
    return collectNotesIncrementalDelta(chatState, {
      currentStoryFloor,
      charName,
      userName,
      selectedApps: notesState.selectedDeltaApps,
    });
  }

  function buildNavBar(doc, { backLabel = '主屏', centerTitle = '', onBack, rightButtons = [], isEditor = false }) {
    const nav = makeEl(doc, 'header', `st-cp-nt-nav${isEditor ? ' st-cp-nt-nav--editor' : ''}`);
    const left = makeEl(doc, 'div', 'st-cp-nt-nav-left');
    const backBtn = makeEl(doc, 'button', 'st-cp-nt-back-btn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', `返回${backLabel}`);
    backBtn.appendChild(createSvgIcon(doc, 'back', 17, 2.15));
    if (backLabel) {
      backBtn.appendChild(makeEl(doc, 'span', 'st-cp-nt-back-label', backLabel));
    }
    backBtn.addEventListener('click', () => onBack());
    left.appendChild(backBtn);

    const titleEl = makeEl(doc, 'div', 'st-cp-nt-nav-title', centerTitle);
    const right = makeEl(doc, 'div', 'st-cp-nt-nav-right');
    for (const btn of rightButtons) {
      right.appendChild(btn);
    }

    const closeBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn st-cp-nt-icon-btn--close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '收起手机');
    closeBtn.title = '收起手机';
    closeBtn.appendChild(createSvgIcon(doc, 'close', 14.5, 2));
    closeBtn.addEventListener('click', () => safeCall(callbacks.onClosePhone));
    right.appendChild(closeBtn);

    nav.appendChild(left);
    nav.appendChild(titleEl);
    nav.appendChild(right);
    return nav;
  }

  function buildPrefsSheet(doc, notesState) {
    const wrap = makeEl(doc, 'section', 'st-cp-nt-prefs-card');
    wrap.hidden = !local.prefsExpanded;

    const modeRow = makeEl(doc, 'div', 'st-cp-nt-pref-row');
    const modeLabelGroup = makeEl(doc, 'div', 'st-cp-nt-pref-copy');
    modeLabelGroup.appendChild(makeEl(doc, 'div', 'st-cp-nt-pref-title', '正戏回传内容'));
    modeLabelGroup.appendChild(makeEl(
      doc,
      'div',
      'st-cp-nt-pref-sub',
      notesState.injectionMode === 'legacy_auto' ? '自动拼入全手机公开近况' : '仅回传点亮「待带入」的备忘录'
    ));
    modeRow.appendChild(modeLabelGroup);

    const seg = makeEl(doc, 'div', 'st-cp-nt-mode-seg');
    const curatedBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-mode-btn${notesState.injectionMode !== 'legacy_auto' ? ' is-active' : ''}`,
      '精选备忘'
    );
    curatedBtn.type = 'button';
    curatedBtn.addEventListener('click', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { injectionMode: 'notes_curated' });
    });
    const legacyBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-mode-btn${notesState.injectionMode === 'legacy_auto' ? ' is-active' : ''}`,
      '旧版摘要'
    );
    legacyBtn.type = 'button';
    legacyBtn.addEventListener('click', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { injectionMode: 'legacy_auto' });
    });
    seg.appendChild(curatedBtn);
    seg.appendChild(legacyBtn);
    modeRow.appendChild(seg);
    wrap.appendChild(modeRow);

    const remRow = makeEl(doc, 'div', 'st-cp-nt-pref-row st-cp-nt-pref-row--sep');
    const remLabelGroup = makeEl(doc, 'div', 'st-cp-nt-pref-copy');
    remLabelGroup.appendChild(makeEl(doc, 'div', 'st-cp-nt-pref-title', '收起手机未归档轻提醒'));
    remLabelGroup.appendChild(makeEl(doc, 'div', 'st-cp-nt-pref-sub', '有新动态未总结时弹出 4 秒轻提示'));
    remRow.appendChild(remLabelGroup);

    const iosSwitch = makeEl(
      doc,
      'button',
      `st-cp-nt-ios-switch${notesState.closeReminderEnabled ? ' is-on' : ''}`
    );
    iosSwitch.type = 'button';
    iosSwitch.setAttribute('role', 'switch');
    iosSwitch.setAttribute('aria-label', '收起手机未归档轻提醒');
    iosSwitch.setAttribute('aria-checked', notesState.closeReminderEnabled ? 'true' : 'false');
    iosSwitch.appendChild(makeEl(doc, 'span', 'st-cp-nt-ios-switch__thumb'));
    iosSwitch.addEventListener('click', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { closeReminderEnabled: !notesState.closeReminderEnabled });
    });
    remRow.appendChild(iosSwitch);
    wrap.appendChild(remRow);

    return wrap;
  }

  function buildDeltaSection(doc, notesState, deltaReport, isGenerating) {
    if ((deltaReport.totalUnarchivedCount || 0) <= 0) {
      const syncedBar = makeEl(doc, 'div', 'st-cp-nt-delta-synced');
      const iconWrap = makeEl(doc, 'span', 'st-cp-nt-delta-synced__icon');
      iconWrap.appendChild(createSvgIcon(doc, 'checkCircle', 14, 2));
      syncedBar.appendChild(iconWrap);
      syncedBar.appendChild(makeEl(doc, 'span', 'st-cp-nt-delta-synced__text', '手机动态均已归档'));
      if (deltaReport.floorSpanShort) {
        syncedBar.appendChild(makeEl(doc, 'span', 'st-cp-nt-delta-synced__floor', deltaReport.floorSpanShort));
      }
      return syncedBar;
    }

    const card = makeEl(doc, 'section', 'st-cp-nt-delta-card');
    const head = makeEl(doc, 'div', 'st-cp-nt-delta-head');
    const titleGroup = makeEl(doc, 'div', 'st-cp-nt-delta-title-group');
    const sparkWrap = makeEl(doc, 'span', 'st-cp-nt-delta-spark');
    sparkWrap.appendChild(createSvgIcon(doc, 'sparkles', 13.5, 2));
    titleGroup.appendChild(sparkWrap);
    titleGroup.appendChild(makeEl(doc, 'span', 'st-cp-nt-delta-title', '本段未归档动态'));
    titleGroup.appendChild(makeEl(doc, 'span', 'st-cp-nt-delta-badge', String(deltaReport.totalUnarchivedCount)));
    head.appendChild(titleGroup);

    const headRight = makeEl(doc, 'div', 'st-cp-nt-delta-head-right');
    if (deltaReport.floorSpanShort) {
      headRight.appendChild(makeEl(doc, 'span', 'st-cp-nt-delta-sub', deltaReport.floorSpanShort));
    }
    const dismissBtn = makeEl(doc, 'button', 'st-cp-nt-delta-dismiss', '忽略');
    dismissBtn.type = 'button';
    dismissBtn.disabled = Boolean(isGenerating);
    dismissBtn.title = '推进水位线，忽略本段未归档动态';
    dismissBtn.addEventListener('click', () => {
      local.focusDraft = null;
      safeCall(callbacks.onDismissNotesDelta);
    });
    headRight.appendChild(dismissBtn);
    head.appendChild(headRight);
    card.appendChild(head);

    const selectedSet = new Set(notesState.selectedDeltaApps || []);
    const capsules = makeEl(doc, 'div', 'st-cp-nt-capsules');
    for (const info of deltaReport.availableApps || []) {
      const active = selectedSet.has(info.appId);
      const cap = makeEl(doc, 'button', `st-cp-nt-cap${active ? ' is-active' : ''}`);
      cap.type = 'button';
      cap.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) {
        const chk = makeEl(doc, 'span', 'st-cp-nt-cap__icon');
        chk.appendChild(createSvgIcon(doc, 'check', 11, 2.6));
        cap.appendChild(chk);
      }
      cap.appendChild(makeEl(doc, 'span', '', `${info.label} ${info.count}`));
      cap.addEventListener('click', () => {
        safeCall(callbacks.onToggleNotesDeltaApp, { appId: info.appId, selected: !active });
      });
      capsules.appendChild(cap);
    }
    card.appendChild(capsules);

    const focusWrap = makeEl(doc, 'div', 'st-cp-nt-focus-wrap');
    const focusInput = makeEl(doc, 'input', 'st-cp-nt-focus-input');
    focusInput.type = 'text';
    focusInput.placeholder = '添加整理侧重点（选填）…';
    focusInput.setAttribute('data-nt-focus', 'delta-focus-input');
    focusInput.value = local.focusDraft !== null ? local.focusDraft : (notesState.focusDraft || '');
    focusInput.addEventListener('input', () => {
      local.focusDraft = focusInput.value;
    });
    focusInput.addEventListener('change', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { focusDraft: focusInput.value });
    });
    focusWrap.appendChild(focusInput);
    card.appendChild(focusWrap);

    const selectedCount = deltaReport.selectedUnarchivedCount || 0;
    const genBtn = makeEl(doc, 'button', 'st-cp-nt-btn-primary');
    genBtn.type = 'button';
    genBtn.disabled = Boolean(isGenerating) || selectedCount <= 0;
    if (isGenerating) {
      genBtn.appendChild(createSvgIcon(doc, 'spinner', 15, 2.2, 'st-cp-nt-spin'));
      genBtn.appendChild(makeEl(doc, 'span', '', '正在整理备忘录…'));
    } else {
      genBtn.appendChild(createSvgIcon(doc, 'sparkles', 13.5, 2));
      genBtn.appendChild(makeEl(
        doc,
        'span',
        '',
        selectedCount > 0 ? `整理为备忘录（已选 ${selectedCount} 条）` : '请至少勾选一个应用'
      ));
    }
    genBtn.addEventListener('click', () => {
      const focusText = focusInput.value.trim();
      local.focusDraft = null;
      safeCall(callbacks.onGenerateNotesDigest, { focusText });
    });
    card.appendChild(genBtn);

    return card;
  }

  function buildNoteRowNode(doc, item, currentStoryFloor) {
    const row = makeEl(doc, 'article', 'st-cp-nt-row');

    const openBtn = makeEl(doc, 'button', 'st-cp-nt-row-main');
    openBtn.type = 'button';

    const titleLine = makeEl(doc, 'div', 'st-cp-nt-row-title-line');
    titleLine.appendChild(makeEl(doc, 'span', 'st-cp-nt-row-title', item.title || '新建备忘录'));
    const chev = makeEl(doc, 'span', 'st-cp-nt-row-chevron');
    chev.appendChild(createSvgIcon(doc, 'chevronRight', 14, 2.2));
    titleLine.appendChild(chev);
    openBtn.appendChild(titleLine);

    const subLine = makeEl(doc, 'div', 'st-cp-nt-row-sub');
    subLine.appendChild(makeEl(doc, 'span', 'st-cp-nt-row-date', formatShortNoteDate(item.updatedAt, item)));
    subLine.appendChild(makeEl(doc, 'span', 'st-cp-nt-row-snippet', formatCleanSingleLineSnippet(item.content)));
    openBtn.appendChild(subLine);

    openBtn.addEventListener('click', () => {
      local.activeNoteId = item.id;
      safeCall(callbacks.onSelectNote, { noteId: item.id });
    });
    row.appendChild(openBtn);

    const footLine = makeEl(doc, 'div', 'st-cp-nt-row-foot');
    const folderMeta = makeEl(doc, 'div', 'st-cp-nt-row-folder');
    folderMeta.appendChild(createSvgIcon(doc, 'folder', 12, 1.9));
    folderMeta.appendChild(makeEl(doc, 'span', '', formatFolderSourceCaption(item)));

    const meta = statusPillMeta(item, currentStoryFloor);
    const pill = makeEl(doc, 'button', `st-cp-nt-status-pill ${meta.cls}`);
    pill.type = 'button';
    pill.title = meta.title;
    pill.appendChild(makeEl(doc, 'span', `st-cp-nt-status-dot ${meta.dotCls}`));
    pill.appendChild(makeEl(doc, 'span', '', meta.label));
    pill.addEventListener('click', (ev) => {
      if (typeof ev?.stopPropagation === 'function') ev.stopPropagation();
      safeCall(callbacks.onToggleNoteStatus, { noteId: item.id, status: meta.nextStatus });
    });

    footLine.appendChild(folderMeta);
    footLine.appendChild(pill);
    row.appendChild(footLine);

    return row;
  }

  function buildPinnedPublicMemorySection(doc, notesState, publicOverview) {
    const sec = makeEl(doc, 'section', 'st-cp-nt-section');
    const head = makeEl(doc, 'div', 'st-cp-nt-section-head');
    head.appendChild(createSvgIcon(doc, 'pin', 12, 2.1));
    head.appendChild(makeEl(doc, 'span', '', '置顶 · 跨 App 线上公共记忆'));
    sec.appendChild(head);

    const groupCard = makeEl(doc, 'div', 'st-cp-nt-group-card st-cp-nt-group-card--pubmem');
    const row = makeEl(doc, 'article', 'st-cp-nt-row st-cp-nt-row--pubmem');

    const openBtn = makeEl(doc, 'button', 'st-cp-nt-row-main');
    openBtn.type = 'button';

    const titleLine = makeEl(doc, 'div', 'st-cp-nt-row-title-line');
    titleLine.appendChild(makeEl(doc, 'span', 'st-cp-nt-row-title', '当前线上社媒公共记忆'));
    const liveBadge = makeEl(
      doc,
      'span',
      `st-cp-nt-pubmem-chip${notesState.publicMemoryEnabled !== false ? ' is-live' : ' is-paused'}`,
      notesState.publicMemoryEnabled !== false ? '实时互通' : '已暂停'
    );
    titleLine.appendChild(liveBadge);
    const chev = makeEl(doc, 'span', 'st-cp-nt-row-chevron');
    chev.appendChild(createSvgIcon(doc, 'chevronRight', 14, 2.2));
    titleLine.appendChild(chev);
    openBtn.appendChild(titleLine);

    const customNote = String(notesState.publicMemoryNote || '').trim();
    const previewSnippet = customNote
      ? `[置顶补充] ${formatCleanSingleLineSnippet(customNote)} · ${publicOverview.summaryLine}`
      : publicOverview.summaryLine;

    const subLine = makeEl(doc, 'div', 'st-cp-nt-row-sub');
    subLine.appendChild(makeEl(doc, 'span', 'st-cp-nt-row-date', publicOverview.hasLiveContent ? '实时' : '待刷新'));
    subLine.appendChild(makeEl(doc, 'span', 'st-cp-nt-row-snippet', previewSnippet));
    openBtn.appendChild(subLine);

    openBtn.addEventListener('click', () => {
      local.activeNoteId = PINNED_PUBLIC_MEMORY_NOTE_ID;
      safeCall(callbacks.onSelectNote, { noteId: PINNED_PUBLIC_MEMORY_NOTE_ID });
    });
    row.appendChild(openBtn);

    const footLine = makeEl(doc, 'div', 'st-cp-nt-row-foot');
    const folderMeta = makeEl(doc, 'div', 'st-cp-nt-row-folder');
    folderMeta.appendChild(createSvgIcon(doc, 'globe', 12, 1.9));
    folderMeta.appendChild(makeEl(doc, 'span', '', '微博 · X · FB · 朋友圈 · 信息（公域池）'));

    const isEnabled = notesState.publicMemoryEnabled !== false;
    const pill = makeEl(
      doc,
      'button',
      `st-cp-nt-status-pill ${isEnabled ? 'st-cp-nt-status-pill--synced' : 'st-cp-nt-status-pill--hold'}`
    );
    pill.type = 'button';
    pill.title = isEnabled
      ? '线上社媒刷新时自动跨 App 注入给 AI（点击可临时暂停）'
      : '已暂停跨 App 公共记忆注入（点击恢复自动注入）';
    pill.appendChild(makeEl(doc, 'span', `st-cp-nt-status-dot ${isEnabled ? 'is-synced' : 'is-hold'}`));
    pill.appendChild(makeEl(doc, 'span', '', isEnabled ? '线上刷新自动发给 AI' : '已暂停跨 App 注入'));
    pill.addEventListener('click', (ev) => {
      if (typeof ev?.stopPropagation === 'function') ev.stopPropagation();
      safeCall(callbacks.onUpdateNotesPrefs, { publicMemoryEnabled: !isEnabled });
    });

    footLine.appendChild(folderMeta);
    footLine.appendChild(pill);
    row.appendChild(footLine);

    groupCard.appendChild(row);
    sec.appendChild(groupCard);
    return sec;
  }

  function buildPublicMemoryDetailFragment(doc, notesState, publicOverview) {
    const frag = doc.createDocumentFragment();
    const copyBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn');
    copyBtn.type = 'button';
    copyBtn.setAttribute('aria-label', '复制线上公共记忆全文');
    copyBtn.title = '复制当前线上公共记忆全文';
    copyBtn.appendChild(createSvgIcon(doc, 'copy', 15, 1.9));
    copyBtn.addEventListener('click', () => {
      const extra = String(notesState.publicMemoryNote || '').trim();
      const fullCopy = [
        publicOverview.sectionsText,
        extra ? `【手动置顶补充】\n${extra}` : '',
      ].filter(Boolean).join('\n\n');
      const win = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
      if (win?.navigator?.clipboard?.writeText) {
        win.navigator.clipboard.writeText(fullCopy).catch(() => {});
      }
      copyBtn.classList.add('is-active');
      setTimeout(() => copyBtn.classList.remove('is-active'), 900);
    });

    const doneBtn = makeEl(doc, 'button', 'st-cp-nt-done-btn', '完成');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => {
      local.activeNoteId = '';
      safeCall(callbacks.onSelectNote, { noteId: '' });
    });

    frag.appendChild(buildNavBar(doc, {
      backLabel: '备忘录',
      centerTitle: '线上社媒公共记忆',
      onBack: () => {
        local.activeNoteId = '';
        safeCall(callbacks.onSelectNote, { noteId: '' });
      },
      rightButtons: [copyBtn, doneBtn],
      isEditor: true,
    }));

    const scroll = makeEl(doc, 'div', 'st-cp-nt-editor-scroll');
    scroll.appendChild(
      makeEl(
        doc,
        'div',
        'st-cp-nt-editor-stamp',
        '线上刷新跨 App 自动发给 AI · 严格剔除匿名小号、锁推私密号与一对一私聊'
      )
    );

    const titleEl = makeEl(doc, 'div', 'st-cp-nt-pubmem-detail-title', '当前线上社媒公共记忆');
    scroll.appendChild(titleEl);

    const sourceRow = makeEl(doc, 'div', 'st-cp-nt-editor-sources');
    for (const tag of [
      `#热搜趋势 ${publicOverview.stats.trendCount}`,
      `#公域动态 ${publicOverview.stats.publicPostCount}`,
      `#跨平台人物 ${publicOverview.stats.personCount}`,
      `#机构官号 ${publicOverview.stats.orgCount}`,
    ]) {
      sourceRow.appendChild(makeEl(doc, 'span', 'st-cp-nt-editor-tag', tag));
    }
    scroll.appendChild(sourceRow);

    const liveCard = makeEl(doc, 'section', 'st-cp-nt-pubmem-box');
    const liveHead = makeEl(doc, 'div', 'st-cp-nt-pubmem-box__head');
    liveHead.appendChild(createSvgIcon(doc, 'globe', 13, 2));
    liveHead.appendChild(makeEl(doc, 'span', '', '实时跨平台公域汇总（随各 App 刷新自动更新）'));
    liveCard.appendChild(liveHead);
    liveCard.appendChild(makeEl(doc, 'div', 'st-cp-nt-pubmem-box__body', publicOverview.sectionsText));
    scroll.appendChild(liveCard);

    const editCard = makeEl(doc, 'section', 'st-cp-nt-pubmem-edit');
    const editHead = makeEl(doc, 'div', 'st-cp-nt-pubmem-box__head');
    editHead.appendChild(createSvgIcon(doc, 'pin', 12.5, 2.05));
    editHead.appendChild(makeEl(doc, 'span', '', '手动置顶补充 / 公域共识备注（选填 · 跨 App 刷新一并发给 AI）'));
    editCard.appendChild(editHead);

    const noteArea = makeEl(doc, 'textarea', 'st-cp-nt-pubmem-textarea');
    noteArea.placeholder = '可在此补充希望所有社媒 AI 跨应用刷帖时共同知晓的公开背景、近期大事件或账号备注（留空不占 Token）…';
    noteArea.setAttribute('data-nt-focus', 'public-memory-supplement');
    noteArea.value = notesState.publicMemoryNote || '';
    noteArea.addEventListener('input', () => {
      notesState.publicMemoryNote = noteArea.value;
      safeCall(callbacks.onUpdateNotesPrefs, {
        publicMemoryNote: noteArea.value,
        silent: true,
      });
    });
    editCard.appendChild(noteArea);
    scroll.appendChild(editCard);

    frag.appendChild(scroll);

    const foot = makeEl(doc, 'footer', 'st-cp-nt-editor-foot');
    const seg = makeEl(doc, 'div', 'st-cp-nt-seg');
    const isEnabled = notesState.publicMemoryEnabled !== false;

    const onBtn = makeEl(doc, 'button', `st-cp-nt-seg-btn${isEnabled ? ' is-active' : ''}`);
    onBtn.type = 'button';
    onBtn.setAttribute('aria-pressed', isEnabled ? 'true' : 'false');
    onBtn.appendChild(makeEl(doc, 'span', 'st-cp-nt-status-dot is-synced'));
    onBtn.appendChild(makeEl(doc, 'span', '', '线上刷新自动发给 AI'));
    onBtn.addEventListener('click', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { publicMemoryEnabled: true });
    });

    const offBtn = makeEl(doc, 'button', `st-cp-nt-seg-btn st-cp-nt-seg-btn--hold${!isEnabled ? ' is-active' : ''}`);
    offBtn.type = 'button';
    offBtn.setAttribute('aria-pressed', !isEnabled ? 'true' : 'false');
    offBtn.appendChild(makeEl(doc, 'span', 'st-cp-nt-status-dot is-hold'));
    offBtn.appendChild(makeEl(doc, 'span', '', '暂停跨 App 注入'));
    offBtn.addEventListener('click', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { publicMemoryEnabled: false });
    });

    seg.appendChild(onBtn);
    seg.appendChild(offBtn);
    foot.appendChild(seg);
    frag.appendChild(foot);
    return frag;
  }

  function buildNotesSectionBlock(doc, headingText, iconName, items, currentStoryFloor) {
    const sec = makeEl(doc, 'section', 'st-cp-nt-section');
    if (headingText) {
      const head = makeEl(doc, 'div', 'st-cp-nt-section-head');
      if (iconName) {
        head.appendChild(createSvgIcon(doc, iconName, 12, 2.1));
      }
      head.appendChild(makeEl(doc, 'span', '', headingText));
      sec.appendChild(head);
    }
    const groupCard = makeEl(doc, 'div', 'st-cp-nt-group-card');
    for (const item of items) {
      groupCard.appendChild(buildNoteRowNode(doc, item, currentStoryFloor));
    }
    sec.appendChild(groupCard);
    return sec;
  }

  function buildListFragment(doc, notesState, deltaReport, publicOverview, isGenerating, currentStoryFloor = 0) {
    const frag = doc.createDocumentFragment();

    const moreBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-icon-btn${local.prefsExpanded ? ' is-active' : ''}`
    );
    moreBtn.type = 'button';
    moreBtn.setAttribute('aria-label', '备忘录回传与提醒设置');
    moreBtn.setAttribute('aria-expanded', local.prefsExpanded ? 'true' : 'false');
    moreBtn.title = '回传与提醒设置';
    moreBtn.appendChild(createSvgIcon(doc, 'moreCircle', 18.5, 1.85));

    let prefsSheetEl = null;
    moreBtn.addEventListener('click', () => {
      local.prefsExpanded = !local.prefsExpanded;
      moreBtn.classList.toggle('is-active', local.prefsExpanded);
      moreBtn.setAttribute('aria-expanded', local.prefsExpanded ? 'true' : 'false');
      if (prefsSheetEl) {
        prefsSheetEl.hidden = !local.prefsExpanded;
      }
    });

    frag.appendChild(buildNavBar(doc, {
      backLabel: '主屏',
      centerTitle: '',
      onBack: () => safeCall(callbacks.onBackHome),
      rightButtons: [moreBtn],
      isEditor: false,
    }));

    const scroll = makeEl(doc, 'div', 'st-cp-nt-scroll');

    const titleRow = makeEl(doc, 'div', 'st-cp-nt-hero-head');
    titleRow.appendChild(makeEl(doc, 'h1', 'st-cp-nt-large-title', '备忘录'));
    if (notesState.injectionMode === 'legacy_auto') {
      const modeBadge = makeEl(doc, 'button', 'st-cp-nt-legacy-chip', '旧版自动摘要');
      modeBadge.type = 'button';
      modeBadge.addEventListener('click', () => {
        local.prefsExpanded = true;
        if (prefsSheetEl) prefsSheetEl.hidden = false;
      });
      titleRow.appendChild(modeBadge);
    }
    scroll.appendChild(titleRow);

    const searchWrap = makeEl(doc, 'div', 'st-cp-nt-search-wrap');
    const sIcon = makeEl(doc, 'span', 'st-cp-nt-search-icon');
    sIcon.appendChild(createSvgIcon(doc, 'search', 13.5, 2));
    const searchInput = makeEl(doc, 'input', 'st-cp-nt-search');
    searchInput.type = 'text';
    searchInput.setAttribute('inputmode', 'search');
    searchInput.setAttribute('aria-label', '搜索备忘录');
    searchInput.setAttribute('data-nt-focus', 'search-input');
    searchInput.placeholder = '搜索';
    searchInput.value = local.searchQuery;

    const clearBtn = makeEl(doc, 'button', 'st-cp-nt-search-clear');
    clearBtn.type = 'button';
    clearBtn.setAttribute('aria-label', '清空搜索词');
    clearBtn.hidden = !local.searchQuery;
    clearBtn.appendChild(createSvgIcon(doc, 'clearCircle', 16, 1.8));

    searchWrap.appendChild(sIcon);
    searchWrap.appendChild(searchInput);
    searchWrap.appendChild(clearBtn);
    scroll.appendChild(searchWrap);

    prefsSheetEl = buildPrefsSheet(doc, notesState);
    scroll.appendChild(prefsSheetEl);

    if (notesState.lastError) {
      scroll.appendChild(makeEl(doc, 'div', 'st-cp-nt-error', notesState.lastError));
    }

    scroll.appendChild(buildDeltaSection(doc, notesState, deltaReport, isGenerating));

    const listHost = makeEl(doc, 'div', 'st-cp-nt-list-host');
    const countLabelEl = makeEl(doc, 'div', 'st-cp-nt-tabbar-count');

    const populateList = () => {
      const q = local.searchQuery.trim().toLowerCase();
      clearBtn.hidden = local.searchQuery.length === 0;
      const filtered = notesState.items.filter((it) => {
        if (!q) return true;
        return `${it.title || ''}\n${it.content || ''}`.toLowerCase().includes(q);
      });

      const totalCount = notesState.items.length;
      const queuedTotal = notesState.items.filter((it) => it.status === 'queued').length;
      if (q) {
        countLabelEl.textContent = `找到 ${filtered.length} 个备忘录`;
      } else if (totalCount === 0) {
        countLabelEl.textContent = '无备忘录';
      } else if (queuedTotal > 0) {
        countLabelEl.textContent = `${totalCount} 个备忘录 · ${queuedTotal} 条待带入`;
      } else {
        countLabelEl.textContent = `${totalCount} 个备忘录`;
      }

      const sections = [];
      const pubHay = `当前线上社媒公共记忆\n${publicOverview.sectionsText || ''}\n${notesState.publicMemoryNote || ''}`.toLowerCase();
      const showPinnedPublic = !q || pubHay.includes(q);
      if (showPinnedPublic) {
        sections.push(buildPinnedPublicMemorySection(doc, notesState, publicOverview));
      }

      if (filtered.length === 0) {
        if (q && !showPinnedPublic) {
          const emptyBox = makeEl(doc, 'div', 'st-cp-nt-empty');
          emptyBox.appendChild(makeEl(doc, 'div', 'st-cp-nt-empty__title', '无结果'));
          emptyBox.appendChild(makeEl(doc, 'div', 'st-cp-nt-empty__sub', '换个关键词试试。'));
          sections.push(emptyBox);
        } else if (!q) {
          const emptyBox = makeEl(doc, 'div', 'st-cp-nt-empty');
          emptyBox.appendChild(makeEl(doc, 'div', 'st-cp-nt-empty__title', '暂无楼层归档备忘录'));
          emptyBox.appendChild(makeEl(doc, 'div', 'st-cp-nt-empty__sub', '在上方一键总结手机新动态，或点右下角手写新备忘录。'));
          sections.push(emptyBox);
        }
      } else if (q) {
        sections.push(buildNotesSectionBlock(doc, '最佳匹配', '', filtered, currentStoryFloor));
      } else {
        const activeItems = filtered.filter((it) => it.status === 'queued');
        const otherItems = filtered.filter((it) => it.status !== 'queued');
        if (activeItems.length > 0 && otherItems.length > 0) {
          sections.push(buildNotesSectionBlock(doc, '待带入正戏', 'pin', activeItems, currentStoryFloor));
          sections.push(buildNotesSectionBlock(doc, '备忘录', '', otherItems, currentStoryFloor));
        } else if (activeItems.length > 0) {
          sections.push(buildNotesSectionBlock(doc, '待带入正戏', 'pin', activeItems, currentStoryFloor));
        } else {
          sections.push(buildNotesSectionBlock(doc, '备忘录', '', otherItems, currentStoryFloor));
        }
      }
      listHost.replaceChildren(...sections);
    };

    clearBtn.addEventListener('click', () => {
      local.searchQuery = '';
      local.searchComposing = false;
      searchInput.value = '';
      populateList();
      if (typeof searchInput.focus === 'function') searchInput.focus();
    });
    searchInput.addEventListener('compositionstart', () => {
      local.searchComposing = true;
    });
    searchInput.addEventListener('compositionend', () => {
      local.searchComposing = false;
      local.searchQuery = searchInput.value;
      populateList();
    });
    searchInput.addEventListener('input', (ev) => {
      local.searchQuery = searchInput.value;
      if (local.searchComposing || ev?.isComposing) return;
      populateList();
    });

    populateList();
    scroll.appendChild(listHost);
    frag.appendChild(scroll);

    const tabbar = makeEl(doc, 'footer', 'st-cp-nt-tabbar');
    const leftSpacer = makeEl(doc, 'div', 'st-cp-nt-tabbar-slot');
    const composeBtn = makeEl(doc, 'button', 'st-cp-nt-compose-btn');
    composeBtn.type = 'button';
    composeBtn.setAttribute('aria-label', '新建空白备忘录');
    composeBtn.title = '新建空白备忘录';
    composeBtn.appendChild(createSvgIcon(doc, 'compose', 18.5, 1.85));
    composeBtn.addEventListener('click', () => safeCall(callbacks.onCreateManualNote));

    const rightSlot = makeEl(doc, 'div', 'st-cp-nt-tabbar-slot st-cp-nt-tabbar-slot--end');
    rightSlot.appendChild(composeBtn);

    tabbar.appendChild(leftSpacer);
    tabbar.appendChild(countLabelEl);
    tabbar.appendChild(rightSlot);
    frag.appendChild(tabbar);

    return frag;
  }

  function buildEditorFragment(doc, notesState, item, isGenerating, currentStoryFloor = 0) {
    const frag = doc.createDocumentFragment();
    const rightBtns = [];

    if (item.rawDeltaSnapshot && item.rawDeltaSnapshot.trim()) {
      const regenBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn');
      regenBtn.type = 'button';
      regenBtn.disabled = Boolean(isGenerating);
      regenBtn.setAttribute('aria-label', '重新用 AI 总结');
      regenBtn.title = '重新总结此篇备忘录';
      regenBtn.appendChild(createSvgIcon(doc, isGenerating ? 'spinner' : 'refresh', 15.5, 1.95, isGenerating ? 'st-cp-nt-spin' : ''));
      regenBtn.addEventListener('click', () => {
        safeCall(callbacks.onRegenerateNoteDigest, { noteId: item.id });
      });
      rightBtns.push(regenBtn);
    }

    const delBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn st-cp-nt-icon-btn--danger');
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', '删除备忘录');
    delBtn.title = '删除此篇备忘录';
    delBtn.appendChild(createSvgIcon(doc, 'trash', 15.5, 1.9));
    delBtn.addEventListener('click', () => {
      local.activeNoteId = '';
      safeCall(callbacks.onDeleteNoteItem, { noteId: item.id });
    });
    rightBtns.push(delBtn);

    const doneBtn = makeEl(doc, 'button', 'st-cp-nt-done-btn', '完成');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => {
      local.activeNoteId = '';
      safeCall(callbacks.onSelectNote, { noteId: '' });
    });
    rightBtns.push(doneBtn);

    frag.appendChild(buildNavBar(doc, {
      backLabel: '备忘录',
      centerTitle: isGenerating ? '正在重新整理…' : '',
      onBack: () => {
        local.activeNoteId = '';
        safeCall(callbacks.onSelectNote, { noteId: '' });
      },
      rightButtons: rightBtns,
      isEditor: true,
    }));

    const scroll = makeEl(doc, 'div', 'st-cp-nt-editor-scroll');
    if (notesState.lastError) {
      scroll.appendChild(makeEl(doc, 'div', 'st-cp-nt-error', notesState.lastError));
    }

    const stampParts = [];
    const timeStr = formatFullNoteTimestamp(item.updatedAt || item.createdAt);
    if (timeStr) stampParts.push(timeStr);
    const floorLabel = item.floorEnd > 0
      ? (item.floorStart > 0 && item.floorEnd > item.floorStart
        ? `第 ${item.floorStart}～${item.floorEnd} 楼间隙`
        : `第 ${item.floorEnd} 楼后`)
      : '开局期间';
    stampParts.push(floorLabel);
    if (item.status === 'synced' && item.syncedAtFloor !== null) {
      stampParts.push(`已同步至 #${item.syncedAtFloor} 楼`);
    } else if (item.status === 'queued' && item.targetStoryFloor !== null && currentStoryFloor >= item.targetStoryFloor) {
      stampParts.push(`已带入 #${item.targetStoryFloor} 楼（原地重刷仍保留）`);
    }
    scroll.appendChild(makeEl(doc, 'div', 'st-cp-nt-editor-stamp', stampParts.join(' · ')));

    const titleInput = makeEl(doc, 'input', 'st-cp-nt-editor-title');
    titleInput.type = 'text';
    titleInput.placeholder = '标题';
    titleInput.setAttribute('data-nt-focus', 'editor-title');
    titleInput.value = item.title || '';

    const appList = Array.isArray(item.includedApps) ? item.includedApps : [];
    let sourceRow = null;
    if (appList.length > 0) {
      sourceRow = makeEl(doc, 'div', 'st-cp-nt-editor-sources');
      for (const appId of appList) {
        sourceRow.appendChild(makeEl(doc, 'span', 'st-cp-nt-editor-tag', `#${APP_LABEL_MAP[appId] || appId}`));
      }
    }

    const bodyArea = makeEl(doc, 'textarea', 'st-cp-nt-editor-body');
    bodyArea.placeholder = '轻点输入备忘录内容（勾选带入后将按纯文本注入下一层正戏）…';
    bodyArea.setAttribute('data-nt-focus', 'editor-body');
    bodyArea.value = item.content || '';

    const emitEdit = () => {
      safeCall(callbacks.onUpdateNoteItem, {
        noteId: item.id,
        title: titleInput.value,
        content: bodyArea.value,
      });
    };
    titleInput.addEventListener('input', emitEdit);
    bodyArea.addEventListener('input', emitEdit);

    scroll.appendChild(titleInput);
    if (sourceRow) scroll.appendChild(sourceRow);
    scroll.appendChild(bodyArea);
    frag.appendChild(scroll);

    const foot = makeEl(doc, 'footer', 'st-cp-nt-editor-foot');
    const seg = makeEl(doc, 'div', 'st-cp-nt-seg');

    const isQueued = item.status === 'queued';
    const queueLabel =
      isQueued && item.targetStoryFloor !== null && currentStoryFloor >= item.targetStoryFloor
        ? `已带入 #${item.targetStoryFloor} 楼`
        : '带入下一层正戏';
    const queueBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-seg-btn${isQueued ? ' is-active' : ''}`
    );
    queueBtn.type = 'button';
    queueBtn.setAttribute('aria-pressed', isQueued ? 'true' : 'false');
    queueBtn.appendChild(makeEl(doc, 'span', `st-cp-nt-status-dot ${isQueued && item.targetStoryFloor !== null && currentStoryFloor >= item.targetStoryFloor ? 'is-synced' : 'is-queued'}`));
    queueBtn.appendChild(makeEl(doc, 'span', '', queueLabel));
    queueBtn.addEventListener('click', () => {
      safeCall(callbacks.onToggleNoteStatus, { noteId: item.id, status: 'queued' });
    });

    const isHold = item.status === 'hold';
    const holdBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-seg-btn st-cp-nt-seg-btn--hold${isHold ? ' is-active' : ''}`
    );
    holdBtn.type = 'button';
    holdBtn.setAttribute('aria-pressed', isHold ? 'true' : 'false');
    holdBtn.appendChild(makeEl(doc, 'span', 'st-cp-nt-status-dot is-hold'));
    holdBtn.appendChild(makeEl(doc, 'span', '', '仅留存小手机'));
    holdBtn.addEventListener('click', () => {
      safeCall(callbacks.onToggleNoteStatus, { noteId: item.id, status: 'hold' });
    });

    seg.appendChild(queueBtn);
    seg.appendChild(holdBtn);
    foot.appendChild(seg);
    frag.appendChild(foot);
    return frag;
  }

  function captureFocus(doc) {
    if (!rootEl || !doc || !doc.activeElement || !rootEl.contains(doc.activeElement)) return null;
    const active = doc.activeElement;
    const key = active.getAttribute && active.getAttribute('data-nt-focus');
    if (!key) return null;
    let start = null;
    let end = null;
    try {
      if (typeof active.selectionStart === 'number') {
        start = active.selectionStart;
        end = active.selectionEnd;
      }
    } catch (_) { /* ignore */ }
    return { key, start, end };
  }

  function restoreFocus(focusInfo) {
    if (!focusInfo || !rootEl) return;
    const target = rootEl.querySelector(`[data-nt-focus="${focusInfo.key}"]`);
    if (!target || target.disabled) return;
    try {
      target.focus({ preventScroll: true });
      if (focusInfo.start !== null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(focusInfo.start, focusInfo.end);
      }
    } catch (_) { /* ignore */ }
  }

  function render(doc, vm = {}) {
    if (!rootEl || rootEl.ownerDocument !== doc) {
      rootEl = doc.createElement('section');
      rootEl.className = 'st-cp-app st-cp-nt';
      rootEl.setAttribute('aria-label', '备忘录');
    }

    const focusInfo = captureFocus(doc);
    const notesState = resolveEffectiveState(vm);
    const deltaReport = resolveDeltaReport(vm, notesState);
    const chatStateForOverview = isObj(vm?.chatState) ? vm.chatState : { apps: { notes: notesState } };
    const charName = typeof vm?.charName === 'string' && vm.charName.trim() ? vm.charName.trim() : '';
    const userName = typeof vm?.userName === 'string' && vm.userName.trim() ? vm.userName.trim() : '玩家';
    const publicOverview = buildPublicSocialMemoryOverview(chatStateForOverview, { charName, userName });
    const isGenerating = Boolean(vm?.isGenerating);
    const currentStoryFloor = Number(vm?.currentStoryFloor ?? vm?.lastFloorIdx ?? 0) || 0;
    const effectiveActiveId = notesState.activeNoteId || local.activeNoteId || '';
    const viewingPinnedPublic = effectiveActiveId === PINNED_PUBLIC_MEMORY_NOTE_ID;
    const activeItem = !viewingPinnedPublic && effectiveActiveId
      ? notesState.items.find((it) => it.id === effectiveActiveId) || null
      : null;

    if (viewingPinnedPublic) {
      rootEl.dataset.ntView = 'editor';
      rootEl.replaceChildren(buildPublicMemoryDetailFragment(doc, notesState, publicOverview));
    } else if (activeItem) {
      rootEl.dataset.ntView = 'editor';
      rootEl.replaceChildren(buildEditorFragment(doc, notesState, activeItem, isGenerating, currentStoryFloor));
    } else {
      rootEl.dataset.ntView = 'list';
      rootEl.replaceChildren(buildListFragment(doc, notesState, deltaReport, publicOverview, isGenerating, currentStoryFloor));
    }
    restoreFocus(focusInfo);
    return rootEl;
  }

  return {
    render,
    resetState,
  };
}
