import {
  NOTES_TRACKED_APPS,
  createFreshNotesState,
  normalizeNotesState,
  collectNotesIncrementalDelta,
} from '../core/notes-protocol.js';

const APP_LABEL_MAP = Object.freeze(Object.fromEntries(NOTES_TRACKED_APPS));
const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SPECS = {
  back: [['path', { d: 'm15 19-7-7 7-7' }]],
  plus: [['path', { d: 'M12 4.5v15M4.5 12h15' }]],
  close: [['path', { d: 'M17 7 7 17M7 7l10 10' }]],
  search: [
    ['circle', { cx: '11', cy: '11', r: '6.8' }],
    ['path', { d: 'm19.5 19.5-3.8-3.8' }],
  ],
  refresh: [
    ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
    ['path', { d: 'M20.5 3.5V9h-5.5' }],
  ],
  trash: [
    ['path', { d: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7' }],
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

function createSvgIcon(doc, name, size = 16, strokeWidth = 1.9) {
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

function statusPillMeta(item) {
  if (item.status === 'synced') {
    const floorText = item.syncedAtFloor !== null ? `#${item.syncedAtFloor} 楼` : '正戏';
    return {
      cls: 'st-cp-nt-status-pill--synced',
      label: `🟢 已同步至 ${floorText}`,
      nextStatus: 'queued',
      title: '点击重新点亮为「待带入下一层」',
    };
  }
  if (item.status === 'hold') {
    return {
      cls: 'st-cp-nt-status-pill--hold',
      label: '⚪ 暂存不发',
      nextStatus: 'queued',
      title: '点击切换为「待带入下一层」',
    };
  }
  return {
    cls: 'st-cp-nt-status-pill--queued',
    label: '🟡 待带入下一层',
    nextStatus: 'hold',
    title: '点击切换为「暂存不发」',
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
        content: '【信息】\n· 与沈砚（双方均知情）：约定周六下午三点在南门咖啡馆碰面，他已经转来 200 元定金（已收款）。',
        floorStart: 8,
        floorEnd: 10,
        includedApps: ['imessage'],
        status: 'queued',
        targetStoryFloor: null,
        syncedAtFloor: null,
        rawDeltaSnapshot: '【信息 (iMessage)】\n· 会话：沈砚 [与主卡角色 沈砚 直接私聊]\n  - 沈砚：周六三点南门见，咖啡我请。',
        createdAt: 1730000100000,
        updatedAt: 1730000100000,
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
        createdAt: 1730000050000,
        updatedAt: 1730000050000,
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

  function buildNavBar(doc, { title, onBack, rightButtons = [] }) {
    const nav = makeEl(doc, 'header', 'st-cp-nt-nav');
    const left = makeEl(doc, 'div', 'st-cp-nt-nav-left');
    const backBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回');
    backBtn.appendChild(createSvgIcon(doc, 'back', 18, 2.2));
    backBtn.addEventListener('click', () => onBack());
    left.appendChild(backBtn);

    const titleEl = makeEl(doc, 'div', 'st-cp-nt-nav-title', title);
    const right = makeEl(doc, 'div', 'st-cp-nt-nav-right');
    for (const btn of rightButtons) {
      right.appendChild(btn);
    }

    const closeBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn st-cp-nt-icon-btn--close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭手机');
    closeBtn.appendChild(createSvgIcon(doc, 'close', 17, 2));
    closeBtn.addEventListener('click', () => safeCall(callbacks.onClosePhone));
    right.appendChild(closeBtn);

    nav.appendChild(left);
    nav.appendChild(titleEl);
    nav.appendChild(right);
    return nav;
  }

  function buildDeltaCard(doc, notesState, deltaReport, isGenerating) {
    const card = makeEl(doc, 'section', 'st-cp-nt-delta-card');
    if ((deltaReport.totalUnarchivedCount || 0) <= 0) {
      const row = makeEl(doc, 'div', 'st-cp-nt-delta-empty');
      row.appendChild(makeEl(doc, 'span', '', '当前手机动态已全部归档'));
      row.appendChild(makeEl(doc, 'span', 'st-cp-nt-delta-sub', deltaReport.floorSpanShort || ''));
      card.appendChild(row);
      return card;
    }

    const head = makeEl(doc, 'div', 'st-cp-nt-delta-head');
    head.appendChild(makeEl(doc, 'span', 'st-cp-nt-delta-title', `本段新增动态（共 ${deltaReport.totalUnarchivedCount} 条）`));
    head.appendChild(makeEl(doc, 'span', 'st-cp-nt-delta-sub', deltaReport.floorSpanShort || ''));
    card.appendChild(head);

    const selectedSet = new Set(notesState.selectedDeltaApps || []);
    const capsules = makeEl(doc, 'div', 'st-cp-nt-capsules');
    for (const info of deltaReport.availableApps || []) {
      const active = selectedSet.has(info.appId);
      const cap = makeEl(
        doc,
        'button',
        `st-cp-nt-cap${active ? ' is-active' : ''}`,
        `${active ? '✓ ' : ''}${info.label} (${info.count})`
      );
      cap.type = 'button';
      cap.setAttribute('aria-pressed', active ? 'true' : 'false');
      cap.addEventListener('click', () => {
        safeCall(callbacks.onToggleNotesDeltaApp, { appId: info.appId, selected: !active });
      });
      capsules.appendChild(cap);
    }
    card.appendChild(capsules);

    const focusInput = makeEl(doc, 'input', 'st-cp-nt-focus-input');
    focusInput.type = 'text';
    focusInput.placeholder = '侧重提示（选填，如：重点记一下周六约饭）';
    focusInput.value = local.focusDraft !== null ? local.focusDraft : (notesState.focusDraft || '');
    focusInput.addEventListener('input', () => {
      local.focusDraft = focusInput.value;
    });
    focusInput.addEventListener('change', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { focusDraft: focusInput.value });
    });
    card.appendChild(focusInput);

    const actions = makeEl(doc, 'div', 'st-cp-nt-delta-actions');
    const selectedCount = deltaReport.selectedUnarchivedCount || 0;
    const genBtn = makeEl(
      doc,
      'button',
      'st-cp-nt-btn-primary',
      isGenerating ? '正在整理备忘录…' : '✨ 生成备忘录总结'
    );
    genBtn.type = 'button';
    genBtn.disabled = Boolean(isGenerating) || selectedCount <= 0;
    genBtn.addEventListener('click', () => {
      const focusText = focusInput.value.trim();
      local.focusDraft = null;
      safeCall(callbacks.onGenerateNotesDigest, { focusText });
    });

    const dismissBtn = makeEl(doc, 'button', 'st-cp-nt-btn-ghost', '忽略本段新增');
    dismissBtn.type = 'button';
    dismissBtn.disabled = Boolean(isGenerating);
    dismissBtn.addEventListener('click', () => {
      local.focusDraft = null;
      safeCall(callbacks.onDismissNotesDelta);
    });

    actions.appendChild(genBtn);
    actions.appendChild(dismissBtn);
    card.appendChild(actions);
    return card;
  }

  function buildPrefsSection(doc, notesState) {
    const wrap = makeEl(doc, 'section', 'st-cp-nt-prefs');
    const toggle = makeEl(doc, 'button', 'st-cp-nt-prefs-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', local.prefsExpanded ? 'true' : 'false');
    toggle.appendChild(makeEl(doc, 'span', '', '备忘录回传与提醒设置'));
    toggle.appendChild(makeEl(doc, 'span', '', local.prefsExpanded ? '收起 ▲' : '展开 ▼'));
    toggle.addEventListener('click', () => {
      local.prefsExpanded = !local.prefsExpanded;
      if (rootEl) {
        const body = wrap.querySelector('.st-cp-nt-prefs-body');
        if (body) body.hidden = !local.prefsExpanded;
        toggle.setAttribute('aria-expanded', local.prefsExpanded ? 'true' : 'false');
        if (toggle.lastChild) toggle.lastChild.textContent = local.prefsExpanded ? '收起 ▲' : '展开 ▼';
      }
    });
    wrap.appendChild(toggle);

    const body = makeEl(doc, 'div', 'st-cp-nt-prefs-body');
    body.hidden = !local.prefsExpanded;

    const modeRow = makeEl(doc, 'div', 'st-cp-nt-pref-row');
    modeRow.appendChild(makeEl(doc, 'span', '', '正戏回传方式'));
    const seg = makeEl(doc, 'div', 'st-cp-nt-mode-seg');
    const curatedBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-mode-btn${notesState.injectionMode !== 'legacy_auto' ? ' is-active' : ''}`,
      '精选备忘录'
    );
    curatedBtn.type = 'button';
    curatedBtn.addEventListener('click', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { injectionMode: 'notes_curated' });
    });
    const legacyBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-mode-btn${notesState.injectionMode === 'legacy_auto' ? ' is-active' : ''}`,
      '旧版自动摘要'
    );
    legacyBtn.type = 'button';
    legacyBtn.addEventListener('click', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { injectionMode: 'legacy_auto' });
    });
    seg.appendChild(curatedBtn);
    seg.appendChild(legacyBtn);
    modeRow.appendChild(seg);
    body.appendChild(modeRow);

    const remRow = makeEl(doc, 'div', 'st-cp-nt-pref-row');
    remRow.appendChild(makeEl(doc, 'span', '', '收起手机时未归档轻提醒'));
    const remBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-switch${notesState.closeReminderEnabled ? ' is-on' : ''}`,
      notesState.closeReminderEnabled ? '已开启' : '已关闭'
    );
    remBtn.type = 'button';
    remBtn.setAttribute('aria-pressed', notesState.closeReminderEnabled ? 'true' : 'false');
    remBtn.addEventListener('click', () => {
      safeCall(callbacks.onUpdateNotesPrefs, { closeReminderEnabled: !notesState.closeReminderEnabled });
    });
    remRow.appendChild(remBtn);
    body.appendChild(remRow);

    wrap.appendChild(body);
    return wrap;
  }

  function buildListFragment(doc, notesState, deltaReport, isGenerating) {
    const frag = doc.createDocumentFragment();
    const plusBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn');
    plusBtn.type = 'button';
    plusBtn.setAttribute('aria-label', '新建空白备忘录');
    plusBtn.appendChild(createSvgIcon(doc, 'plus', 18, 2.2));
    plusBtn.addEventListener('click', () => safeCall(callbacks.onCreateManualNote));

    frag.appendChild(buildNavBar(doc, {
      title: '备忘录',
      onBack: () => safeCall(callbacks.onBackHome),
      rightButtons: [plusBtn],
    }));

    const scroll = makeEl(doc, 'div', 'st-cp-nt-scroll');
    if (notesState.lastError) {
      scroll.appendChild(makeEl(doc, 'div', 'st-cp-nt-error', notesState.lastError));
    }
    scroll.appendChild(buildDeltaCard(doc, notesState, deltaReport, isGenerating));

    const toolbar = makeEl(doc, 'div', 'st-cp-nt-toolbar');
    const searchWrap = makeEl(doc, 'div', 'st-cp-nt-search-wrap');
    const sIcon = makeEl(doc, 'span', 'st-cp-nt-search-icon');
    sIcon.appendChild(createSvgIcon(doc, 'search', 14, 2));
    const searchInput = makeEl(doc, 'input', 'st-cp-nt-search');
    searchInput.type = 'search';
    searchInput.placeholder = '搜索备忘录标题或内容';
    searchInput.value = local.searchQuery;
    searchWrap.appendChild(sIcon);
    searchWrap.appendChild(searchInput);

    const newBtn = makeEl(doc, 'button', 'st-cp-nt-new-btn', '+ 新建空白备忘录');
    newBtn.type = 'button';
    newBtn.addEventListener('click', () => safeCall(callbacks.onCreateManualNote));

    toolbar.appendChild(searchWrap);
    toolbar.appendChild(newBtn);
    scroll.appendChild(toolbar);

    const listEl = makeEl(doc, 'div', 'st-cp-nt-list');
    const populateList = () => {
      const q = local.searchQuery.trim().toLowerCase();
      const filtered = notesState.items.filter((it) => {
        if (!q) return true;
        return `${it.title || ''}\n${it.content || ''}`.toLowerCase().includes(q);
      });

      const nodes = [];
      if (filtered.length === 0) {
        nodes.push(makeEl(
          doc,
          'div',
          'st-cp-nt-empty',
          q ? '没有匹配搜索词的备忘录' : '还没有备忘录，先总结本段动态或手写一条吧。'
        ));
      } else {
        for (const item of filtered) {
          const card = makeEl(doc, 'article', 'st-cp-nt-item');
          const top = makeEl(doc, 'div', 'st-cp-nt-item-top');
          const openBtn = makeEl(doc, 'button', 'st-cp-nt-item-open');
          openBtn.type = 'button';
          openBtn.appendChild(makeEl(doc, 'div', 'st-cp-nt-item-title', item.title || '无标题备忘录'));
          openBtn.appendChild(makeEl(doc, 'div', 'st-cp-nt-item-preview', (item.content || '').trim() || '（空白正文）'));
          openBtn.addEventListener('click', () => {
            local.activeNoteId = item.id;
            safeCall(callbacks.onSelectNote, { noteId: item.id });
          });
          top.appendChild(openBtn);
          card.appendChild(top);

          const foot = makeEl(doc, 'div', 'st-cp-nt-item-foot');
          const tags = makeEl(doc, 'div', 'st-cp-nt-tags');
          for (const appId of item.includedApps || []) {
            tags.appendChild(makeEl(doc, 'span', 'st-cp-nt-tag', APP_LABEL_MAP[appId] || appId));
          }
          if (tags.childNodes.length === 0) {
            tags.appendChild(makeEl(doc, 'span', 'st-cp-nt-tag', '手写'));
          }

          const meta = statusPillMeta(item);
          const pill = makeEl(doc, 'button', `st-cp-nt-status-pill ${meta.cls}`, meta.label);
          pill.type = 'button';
          pill.title = meta.title;
          pill.addEventListener('click', (ev) => {
            if (typeof ev?.stopPropagation === 'function') ev.stopPropagation();
            safeCall(callbacks.onToggleNoteStatus, { noteId: item.id, status: meta.nextStatus });
          });

          foot.appendChild(tags);
          foot.appendChild(pill);
          card.appendChild(foot);
          nodes.push(card);
        }
      }
      listEl.replaceChildren(...nodes);
    };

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
    scroll.appendChild(listEl);
    scroll.appendChild(buildPrefsSection(doc, notesState));
    frag.appendChild(scroll);
    return frag;
  }

  function buildEditorFragment(doc, notesState, item, isGenerating) {
    const frag = doc.createDocumentFragment();
    const rightBtns = [];

    if (item.rawDeltaSnapshot && item.rawDeltaSnapshot.trim()) {
      const regenBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn');
      regenBtn.type = 'button';
      regenBtn.disabled = Boolean(isGenerating);
      regenBtn.setAttribute('aria-label', '重新总结');
      regenBtn.appendChild(createSvgIcon(doc, 'refresh', 15, 2));
      regenBtn.appendChild(makeEl(doc, 'span', '', '重总结'));
      regenBtn.addEventListener('click', () => {
        safeCall(callbacks.onRegenerateNoteDigest, { noteId: item.id });
      });
      rightBtns.push(regenBtn);
    }

    const delBtn = makeEl(doc, 'button', 'st-cp-nt-icon-btn st-cp-nt-icon-btn--danger');
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', '删除备忘录');
    delBtn.appendChild(createSvgIcon(doc, 'trash', 15, 2));
    delBtn.appendChild(makeEl(doc, 'span', '', '删除'));
    delBtn.addEventListener('click', () => {
      local.activeNoteId = '';
      safeCall(callbacks.onDeleteNoteItem, { noteId: item.id });
    });
    rightBtns.push(delBtn);

    frag.appendChild(buildNavBar(doc, {
      title: isGenerating ? '正在重总结…' : '编辑备忘录',
      onBack: () => {
        local.activeNoteId = '';
        safeCall(callbacks.onSelectNote, { noteId: '' });
      },
      rightButtons: rightBtns,
    }));

    const scroll = makeEl(doc, 'div', 'st-cp-nt-editor-scroll');
    if (notesState.lastError) {
      scroll.appendChild(makeEl(doc, 'div', 'st-cp-nt-error', notesState.lastError));
    }

    const metaRow = makeEl(doc, 'div', 'st-cp-nt-editor-meta');
    const floorLabel = item.floorEnd > 0
      ? (item.floorStart > 0 && item.floorEnd > item.floorStart
        ? `第 ${item.floorStart}～${item.floorEnd} 楼间隙`
        : `第 ${item.floorEnd} 楼后`)
      : '开局期间';
    metaRow.appendChild(makeEl(doc, 'span', '', floorLabel));
    if (item.status === 'synced' && item.syncedAtFloor !== null) {
      metaRow.appendChild(makeEl(doc, 'span', '', `· 已同步至 #${item.syncedAtFloor} 楼`));
    }
    scroll.appendChild(metaRow);

    const titleInput = makeEl(doc, 'input', 'st-cp-nt-editor-title');
    titleInput.type = 'text';
    titleInput.placeholder = '备忘录标题';
    titleInput.value = item.title || '';

    const bodyArea = makeEl(doc, 'textarea', 'st-cp-nt-editor-body');
    bodyArea.placeholder = '输入纯文本纪要（将按此文本带入下一层正戏）…';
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
    scroll.appendChild(bodyArea);
    frag.appendChild(scroll);

    const foot = makeEl(doc, 'footer', 'st-cp-nt-editor-foot');
    const seg = makeEl(doc, 'div', 'st-cp-nt-seg');
    const isQueued = item.status === 'queued';
    const queueBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-seg-btn${isQueued ? ' is-active' : ''}`,
      '🟡 带入下一层正戏'
    );
    queueBtn.type = 'button';
    queueBtn.setAttribute('aria-pressed', isQueued ? 'true' : 'false');
    queueBtn.addEventListener('click', () => {
      safeCall(callbacks.onToggleNoteStatus, { noteId: item.id, status: 'queued' });
    });

    const isHold = item.status === 'hold';
    const holdBtn = makeEl(
      doc,
      'button',
      `st-cp-nt-seg-btn st-cp-nt-seg-btn--hold${isHold ? ' is-active' : ''}`,
      '⚪ 仅留存在小手机'
    );
    holdBtn.type = 'button';
    holdBtn.setAttribute('aria-pressed', isHold ? 'true' : 'false');
    holdBtn.addEventListener('click', () => {
      safeCall(callbacks.onToggleNoteStatus, { noteId: item.id, status: 'hold' });
    });

    seg.appendChild(queueBtn);
    seg.appendChild(holdBtn);
    foot.appendChild(seg);
    frag.appendChild(foot);
    return frag;
  }

  function render(doc, vm = {}) {
    if (!rootEl || rootEl.ownerDocument !== doc) {
      rootEl = doc.createElement('section');
      rootEl.className = 'st-cp-app st-cp-nt';
      rootEl.setAttribute('aria-label', '备忘录');
    }

    const notesState = resolveEffectiveState(vm);
    const deltaReport = resolveDeltaReport(vm, notesState);
    const isGenerating = Boolean(vm?.isGenerating);
    const effectiveActiveId = notesState.activeNoteId || local.activeNoteId || '';
    const activeItem = effectiveActiveId
      ? notesState.items.find((it) => it.id === effectiveActiveId) || null
      : null;

    if (activeItem) {
      rootEl.dataset.ntView = 'editor';
      rootEl.replaceChildren(buildEditorFragment(doc, notesState, activeItem, isGenerating));
    } else {
      rootEl.dataset.ntView = 'list';
      rootEl.replaceChildren(buildListFragment(doc, notesState, deltaReport, isGenerating));
    }
    return rootEl;
  }

  return {
    render,
    resetState,
  };
}
