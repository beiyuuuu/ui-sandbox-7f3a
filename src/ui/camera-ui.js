/**
 * 赛博小手机 (Cyber Phone) · 桌面「相机 (Camera)」子应用
 *
 * 两大核心页签：
 *   1. `头像工坊`：真实网感人设 / 全员露脸肖像 双模式，一键批量生成未设头像角色（含实时进度与取消）、
 *      我的账号（主账号 / 微博匿名小号 / X 锁推小号）+ 通讯录全员单人生成 / 重Roll / 恢复默认。
 *   2. `生图设置`：柏宝绘主力通道 & 智绘姬备选通道实时探测、WebP省流/PNG无损落盘策略、
 *      画师串胶卷盒（直读本机柏宝绘画师串库 + 自定义 + 一键导入智绘姬画风 JSON）。
 *
 * 安全规范：100% 纯 DOM API 构建，所有图片 URL 经白名单校验。
 */

import {
  createDefaultCameraConfig,
  sanitizeCameraConfig,
  parseChatu8StylePresetJson,
  sanitizeGeneratedImageUrl,
} from '../core/image-bridge.js';
import {
  normalizeCustomAvatarKey,
  buildPersonAvatarKey,
  resolveCustomAvatarUrl,
} from '../core/storage.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SPECS = {
  back: [['path', { d: 'M15.5 19.5 8 12l7.5-7.5' }]],
  close: [['path', { d: 'M17 7 7 17M7 7l10 10' }]],
  sparkles: [
    ['path', { d: 'm12 3 1.7 4.6L18.3 9.3l-4.6 1.7L12 15.6l-1.7-4.6-4.6-1.7 4.6-1.7L12 3Z' }],
    ['path', { d: 'm18.5 15.5.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8.8-2.1Z' }],
  ],
  refresh: [
    ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
    ['path', { d: 'M20.5 3.5V9h-5.5' }],
  ],
  undo: [
    ['path', { d: 'M9 14 4 9l5-5' }],
    ['path', { d: 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11' }],
  ],
  edit: [
    ['path', { d: 'M12 20h9' }],
    ['path', { d: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z' }],
  ],
  upload: [
    ['path', { d: 'M12 15V4' }],
    ['path', { d: 'm7.5 8.5 4.5-4.5 4.5 4.5' }],
    ['path', { d: 'M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16' }],
  ],
  plus: [['path', { d: 'M12 5v14M5 12h14' }]],
  trash: [
    ['path', { d: 'M4.5 7h15M9.8 11v5.8M14.2 11v5.8M6.5 7l.9 11.8a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9L17.5 7M9.2 7V4.6a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1V7' }],
  ],
  check: [['path', { d: 'm5.5 12.5 4.2 4.2L18.5 7.8' }]],
  spinner: [['path', { d: 'M12 3.2a8.8 8.8 0 1 1-6.2 2.6' }]],
  camera: [
    ['path', { d: 'M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.2-1.8a1.2 1.2 0 0 1 1-.5h2.6a1.2 1.2 0 0 1 1 .5L15.5 6h2A2.5 2.5 0 0 1 20 8.5v8.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17V8.5Z' }],
    ['circle', { cx: '12', cy: '12.5', r: '3.2' }],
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
  const specs = ICON_SPECS[name] || ICON_SPECS.camera;
  for (const [tag, attrs] of specs) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    svg.appendChild(node);
  }
  return svg;
}

function findBaiBaiCharMatch(names, baibaiChars) {
  const list = Array.isArray(baibaiChars) ? baibaiChars : [];
  const cands = (Array.isArray(names) ? names : [names])
    .map((n) => String(n || '').trim().toLowerCase())
    .filter(Boolean);
  if (!list.length || !cands.length) return null;
  for (const c of cands) {
    const hit = list.find((item) => String(item?.name || '').trim().toLowerCase() === c);
    if (hit) return hit;
  }
  for (const c of cands) {
    const hit = list.find((item) => {
      const n = String(item?.name || '').trim().toLowerCase();
      return n && (n.includes(c) || c.includes(n));
    });
    if (hit) return hit;
  }
  return null;
}

function collectAvatarTargets(vm) {
  const chatState = isObj(vm?.chatState) ? vm.chatState : {};
  const apps = isObj(chatState.apps) ? chatState.apps : {};
  const userName = String(vm?.userName || '玩家').trim() || '玩家';
  const charName = String(vm?.charName || '角色').trim() || '角色';
  const bbiChars = Array.isArray(vm?.imageStatus?.baibaiCharacters) ? vm.imageStatus.baibaiCharacters : [];

  const myAccounts = [
    {
      key: '__self__',
      name: userName,
      subtitle: '我自己（主账号）',
      isSelf: true,
      altScope: '',
      meta: { name: userName, isSelf: true },
      baibaiHit: Boolean(findBaiBaiCharMatch([userName], bbiChars)),
    },
    {
      key: '__weibo_alt__',
      name: apps.weibo?.accounts?.alt?.handle || '吃瓜不吐籽儿_99',
      subtitle: '微博匿名小号',
      isSelf: true,
      altScope: '__weibo_alt__',
      meta: {
        name: apps.weibo?.accounts?.alt?.handle || '匿名吃瓜小号',
        bio: apps.weibo?.accounts?.alt?.bio || '',
      },
      baibaiHit: false,
    },
    {
      key: '__x_priv__',
      name: apps.x?.accounts?.priv?.displayName || apps.x?.accounts?.priv?.handle || 'X 锁推小号',
      subtitle: 'X 锁推私密小号',
      isSelf: true,
      altScope: '__x_priv__',
      meta: {
        name: apps.x?.accounts?.priv?.displayName || apps.x?.accounts?.priv?.handle || 'X 锁推小号',
        bio: apps.x?.accounts?.priv?.bio || '',
      },
      baibaiHit: false,
    },
  ];

  const people = [];
  const seenKeys = new Set(['__self__', '__weibo_alt__', '__x_priv__']);
  const pushPerson = (entry) => {
    const cleanKey = normalizeCustomAvatarKey(entry.key || buildPersonAvatarKey(entry.name));
    if (!cleanKey || seenKeys.has(cleanKey)) return;
    seenKeys.add(cleanKey);
    people.push({
      ...entry,
      key: cleanKey,
      baibaiHit: Boolean(findBaiBaiCharMatch([entry.name], bbiChars)),
    });
  };

  // 1. Main character {{char}}
  const dirItems = Array.isArray(apps.contacts?.items) ? apps.contacts.items : [];
  const charDir = dirItems.find(
    (it) => it && String(it.name || '').trim().toLowerCase() === charName.toLowerCase()
  ) || null;
  pushPerson({
    key: buildPersonAvatarKey(charName),
    name: charName,
    subtitle: [charDir?.relation || '核心角色', charDir?.title || charDir?.org || ''].filter(Boolean).join(' · '),
    isSelf: false,
    altScope: '',
    meta: {
      name: charName,
      isMainChar: true,
      relation: charDir?.relation || '',
      org: charDir?.org || '',
      title: charDir?.title || '',
      note: charDir?.note || '',
    },
  });

  // 2. All contacts from directory
  for (const item of dirItems) {
    if (!item || !item.name) continue;
    pushPerson({
      key: buildPersonAvatarKey(item.name),
      name: item.name,
      subtitle: [item.relation || '通讯录联系人', item.org || item.title || ''].filter(Boolean).join(' · '),
      isSelf: false,
      altScope: '',
      meta: {
        name: item.name,
        relation: item.relation || '',
        org: item.org || '',
        title: item.title || '',
        note: item.note || '',
      },
    });
  }

  // 3. Any iMessage contacts not yet in directory
  const imContacts = Array.isArray(apps.imessage?.contacts) ? apps.imessage.contacts : [];
  for (const c of imContacts) {
    if (!c || !c.name) continue;
    pushPerson({
      key: buildPersonAvatarKey(c.name),
      name: c.name,
      subtitle: c.memory?.relationshipStatus ? `私聊 · ${c.memory.relationshipStatus.slice(0, 24)}` : 'iMessage 联系人',
      isSelf: false,
      altScope: '',
      meta: { name: c.name, note: c.memory?.relationshipStatus || '' },
    });
  }

  return { myAccounts, people };
}

export function createCameraSubApp(host = {}) {
  const local = {
    tab: 'studio', // 'studio' | 'settings'
    expandedDirections: new Set(),
    directions: {}, // targetKey -> string
    previewZoom: null, // { url, name }
    editorOpen: false,
    editingPresetId: '',
    draftName: '',
    draftPrompt: '',
    draftQuality: '',
    draftNegative: '',
    lastScrollTop: 0,
  };

  let rootEl = null;
  let lastVm = null;
  let lastCb = null;

  function getDoc() {
    return (typeof host.getDoc === 'function' ? host.getDoc() : null) || globalThis.document;
  }

  function rerender() {
    if (rootEl && lastVm) {
      paintInto(rootEl, lastVm, lastCb);
    }
  }

  function emit(name, payload) {
    const fn = lastCb && typeof lastCb[name] === 'function' ? lastCb[name] : null;
    if (!fn) return undefined;
    return fn(payload);
  }

  function buildArtistOptions(cameraConfig, baibaiArtists) {
    const opts = [
      {
        value: 'follow_plugin',
        label: baibaiArtists?.activeArtistName
          ? `跟随生图插件当前方案（推荐 · ${baibaiArtists.activeArtistName}）`
          : '跟随生图插件当前方案（推荐 · 不重复叠词）',
      },
    ];
    for (const a of (Array.isArray(baibaiArtists?.artistPresets) ? baibaiArtists.artistPresets : [])) {
      const isActive = baibaiArtists.activeArtistId && a.id === baibaiArtists.activeArtistId;
      opts.push({
        value: `baibai:${a.id}`,
        label: `[柏宝绘] ${a.name}${isActive ? ' ★当前方案' : ''}`,
      });
    }
    for (const c of (Array.isArray(cameraConfig?.customArtistPresets) ? cameraConfig.customArtistPresets : [])) {
      opts.push({
        value: `custom:${c.id}`,
        label: `[${c.source === 'chatu8' ? '智绘姬导入' : '自定义'}] ${c.name}`,
      });
    }
    return opts;
  }

  function buildStudioTab(doc, vm, cameraConfig) {
    const wrap = makeEl(doc, 'div', 'st-cp-cam-body');
    const chatAvatars = isObj(vm?.chatState?.avatars) ? vm.chatState.avatars : {};
    const globalAvatars = isObj(vm?.prefs?.customAvatars) ? vm.prefs.customAvatars : {};
    const task = isObj(vm?.cameraTask) ? vm.cameraTask : {};
    const batchRunning = Boolean(task.batchRunning);
    const activeTargetKey = String(task.activeTargetKey || '');
    const busyAny = Boolean(vm?.isGenerating || batchRunning || activeTargetKey);

    const { myAccounts, people } = collectAvatarTargets(vm);
    const allTargets = [...myAccounts, ...people];
    const unsetTargets = allTargets.filter((t) => !chatAvatars[t.key]);
    const hasAnyChatAvatar = Object.keys(chatAvatars).length > 0;

    // 1. Style Mode Segmented Control
    const modeCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const modeHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    modeHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', '头像选图风格'));
    modeHead.appendChild(
      makeEl(
        doc,
        'span',
        'st-cp-cam-badge',
        cameraConfig.avatarStyleMode === 'portrait_face' ? '全员露脸' : '网感拟真'
      )
    );
    modeCard.appendChild(modeHead);

    const seg = makeEl(doc, 'div', 'st-cp-cam-seg');
    [
      ['realistic_vibe', '真实网感人设头像'],
      ['portrait_face', '全员露脸肖像'],
    ].forEach(([modeId, label]) => {
      const btn = makeEl(
        doc,
        'button',
        `st-cp-cam-seg__btn${cameraConfig.avatarStyleMode === modeId ? ' is-active' : ''}`,
        label
      );
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(cameraConfig.avatarStyleMode === modeId));
      btn.addEventListener('click', () => {
        if (cameraConfig.avatarStyleMode !== modeId) {
          emit('onUpdateCameraConfig', { avatarStyleMode: modeId });
        }
      });
      seg.appendChild(btn);
    });
    modeCard.appendChild(seg);
    modeCard.appendChild(
      makeEl(
        doc,
        'p',
        'st-cp-cam-hint',
        cameraConfig.avatarStyleMode === 'portrait_face'
          ? '所有角色均生成 1:1 自然抓拍/侧颜/生活半身肖像，拒绝死板证件照。'
          : '按人物性格与账号属性自由选图（自拍、局部特写、猫猫萌宠、风景花卉、小号代餐）。'
      )
    );
    wrap.appendChild(modeCard);

    // 2. Batch Actions + Live Progress
    const batchBar = makeEl(doc, 'div', 'st-cp-cam-batch');
    if (batchRunning) {
      const progBox = makeEl(doc, 'div', 'st-cp-cam-progress');
      const progRow = makeEl(doc, 'div', 'st-cp-cam-progress__row');
      progRow.appendChild(createSvgIcon(doc, 'spinner', 15, 2, 'st-cp-cam-spin'));
      progRow.appendChild(
        makeEl(
          doc,
          'span',
          'st-cp-cam-progress__text',
          task.batchLabel || `正在批量生成 ${task.batchDone || 0}/${task.batchTotal || 0}…`
        )
      );
      const cancelBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--danger', '取消');
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', () => emit('onCancelBatchAvatars'));
      progRow.appendChild(cancelBtn);
      progBox.appendChild(progRow);
      batchBar.appendChild(progBox);
    } else {
      const batchBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--primary');
      batchBtn.type = 'button';
      batchBtn.disabled = busyAny || unsetTargets.length === 0;
      batchBtn.appendChild(createSvgIcon(doc, 'sparkles', 14, 2));
      batchBtn.appendChild(
        makeEl(
          doc,
          'span',
          '',
          unsetTargets.length > 0
            ? `一键生成未设头像角色 (${unsetTargets.length})`
            : '全员均已拥有本卡头像'
        )
      );
      batchBtn.addEventListener('click', () => {
        if (unsetTargets.length === 0) return;
        emit('onBatchGenerateAvatars', {
          targets: unsetTargets.map((t) => ({
            targetKey: t.key,
            targetMeta: t.meta,
            userDirection: local.directions[t.key] || '',
          })),
          styleMode: cameraConfig.avatarStyleMode,
        });
      });
      batchBar.appendChild(batchBtn);

      const resetAllBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--ghost');
      resetAllBtn.type = 'button';
      resetAllBtn.disabled = busyAny || !hasAnyChatAvatar;
      resetAllBtn.appendChild(createSvgIcon(doc, 'undo', 13, 2));
      resetAllBtn.appendChild(makeEl(doc, 'span', '', '本卡全部恢复默认'));
      resetAllBtn.addEventListener('click', () => emit('onResetAllChatAvatars'));
      batchBar.appendChild(resetAllBtn);
    }
    wrap.appendChild(batchBar);

    const renderGroup = (groupTitle, items) => {
      const sec = makeEl(doc, 'section', 'st-cp-cam-group');
      sec.appendChild(makeEl(doc, 'div', 'st-cp-cam-group__title', `${groupTitle} (${items.length})`));
      const list = makeEl(doc, 'div', 'st-cp-cam-list');

      for (const item of items) {
        const chatUrl = sanitizeGeneratedImageUrl(chatAvatars[item.key] || '');
        const resolvedUrl = sanitizeGeneratedImageUrl(
          resolveCustomAvatarUrl(vm?.prefs, {
            isSelf: item.isSelf,
            altScope: item.altScope,
            name: item.name,
            chatAvatars,
          })
        );
        const hasChatSpecific = Boolean(chatUrl);
        const hasGlobalFallback = !hasChatSpecific && Boolean(globalAvatars[item.key]);
        const isGeneratingThis = activeTargetKey === item.key;
        const dirExpanded = local.expandedDirections.has(item.key);

        const row = makeEl(doc, 'div', `st-cp-cam-person${isGeneratingThis ? ' is-busy' : ''}`);
        const mainLine = makeEl(doc, 'div', 'st-cp-cam-person__main');

        // Avatar preview thumb
        const thumbBtn = makeEl(doc, 'button', 'st-cp-cam-avatar');
        thumbBtn.type = 'button';
        thumbBtn.setAttribute('aria-label', `${item.name} 当前头像`);
        if (resolvedUrl) {
          const img = doc.createElement('img');
          img.src = resolvedUrl;
          img.alt = item.name;
          img.className = 'st-cp-cam-avatar__img';
          thumbBtn.appendChild(img);
          thumbBtn.addEventListener('click', () => {
            local.previewZoom = { url: resolvedUrl, name: item.name };
            rerender();
          });
        } else {
          thumbBtn.appendChild(
            makeEl(doc, 'span', 'st-cp-cam-avatar__letter', Array.from(String(item.name || '头'))[0] || '头')
          );
        }
        mainLine.appendChild(thumbBtn);

        // Info block
        const info = makeEl(doc, 'div', 'st-cp-cam-person__info');
        const nameLine = makeEl(doc, 'div', 'st-cp-cam-person__nameline');
        nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-person__name', item.name));
        if (item.baibaiHit) {
          nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--bbi', '外貌库已命中'));
        }
        if (hasChatSpecific) {
          nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--chat', '本卡头像'));
        } else if (hasGlobalFallback) {
          nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag', '全局头像'));
        }
        info.appendChild(nameLine);
        if (item.subtitle) {
          info.appendChild(makeEl(doc, 'div', 'st-cp-cam-person__sub', item.subtitle));
        }
        mainLine.appendChild(info);

        // Action buttons
        const acts = makeEl(doc, 'div', 'st-cp-cam-person__acts');
        const dirBtn = makeEl(
          doc,
          'button',
          `st-cp-cam-iconbtn${dirExpanded || local.directions[item.key] ? ' is-on' : ''}`
        );
        dirBtn.type = 'button';
        dirBtn.title = '填写头像偏好补充';
        dirBtn.setAttribute('aria-label', `为 ${item.name} 填写头像偏好补充`);
        dirBtn.appendChild(createSvgIcon(doc, 'edit', 14, 1.9));
        dirBtn.addEventListener('click', () => {
          if (local.expandedDirections.has(item.key)) local.expandedDirections.delete(item.key);
          else local.expandedDirections.add(item.key);
          rerender();
        });
        acts.appendChild(dirBtn);

        const genBtn = makeEl(
          doc,
          'button',
          `st-cp-cam-actbtn ${hasChatSpecific ? 'st-cp-cam-actbtn--reroll' : 'st-cp-cam-actbtn--gen'}`
        );
        genBtn.type = 'button';
        genBtn.disabled = busyAny;
        if (isGeneratingThis) {
          genBtn.appendChild(createSvgIcon(doc, 'spinner', 13, 2, 'st-cp-cam-spin'));
          genBtn.appendChild(makeEl(doc, 'span', '', '生成中'));
        } else {
          genBtn.appendChild(createSvgIcon(doc, hasChatSpecific ? 'refresh' : 'sparkles', 13, 2));
          genBtn.appendChild(makeEl(doc, 'span', '', hasChatSpecific ? '重Roll' : '生成'));
        }
        genBtn.addEventListener('click', () => {
          emit('onGenerateAvatar', {
            targetKey: item.key,
            targetMeta: item.meta,
            userDirection: local.directions[item.key] || '',
            styleMode: cameraConfig.avatarStyleMode,
          });
        });
        acts.appendChild(genBtn);

        if (hasChatSpecific) {
          const resetBtn = makeEl(doc, 'button', 'st-cp-cam-actbtn st-cp-cam-actbtn--reset', '默认');
          resetBtn.type = 'button';
          resetBtn.disabled = busyAny;
          resetBtn.title = '移除本卡专属头像，恢复默认';
          resetBtn.addEventListener('click', () => {
            emit('onResetChatAvatar', { targetKey: item.key });
          });
          acts.appendChild(resetBtn);
        }

        mainLine.appendChild(acts);
        row.appendChild(mainLine);

        if (dirExpanded) {
          const dirWrap = makeEl(doc, 'div', 'st-cp-cam-dirrow');
          const inp = doc.createElement('input');
          inp.type = 'text';
          inp.className = 'st-cp-cam-input';
          inp.placeholder = '头像偏好补充（可选，如：抱着橘猫对镜自拍 / 暗调侧颜）';
          inp.value = local.directions[item.key] || '';
          inp.addEventListener('input', () => {
            local.directions[item.key] = inp.value;
          });
          dirWrap.appendChild(inp);
          row.appendChild(dirWrap);
        }

        list.appendChild(row);
      }

      sec.appendChild(list);
      wrap.appendChild(sec);
    };

    renderGroup('我的账号', myAccounts);
    renderGroup('角色与通讯录', people);

    return wrap;
  }

  function buildSettingsTab(doc, vm, cameraConfig) {
    const wrap = makeEl(doc, 'div', 'st-cp-cam-body');
    const status = isObj(vm?.imageStatus) ? vm.imageStatus : {};
    const bbi = isObj(status.baibai) ? status.baibai : {};
    const c8 = isObj(status.chatu8) ? status.chatu8 : {};
    const bbiArtists = isObj(status.baibaiArtists) ? status.baibaiArtists : { artistPresets: [] };
    const charCount = Number(status.baibaiCharacterCount) || 0;

    // 1. Plugin Channel Selection
    const chCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const chHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    chHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', '生图插件通道'));
    const refreshBtn = makeEl(doc, 'button', 'st-cp-cam-mini-btn');
    refreshBtn.type = 'button';
    refreshBtn.appendChild(createSvgIcon(doc, 'refresh', 12, 2));
    refreshBtn.appendChild(makeEl(doc, 'span', '', '刷新探测'));
    refreshBtn.addEventListener('click', () => emit('onRefreshImageBackend'));
    chHead.appendChild(refreshBtn);
    chCard.appendChild(chHead);

    const makeChannelRow = (id, title, online, detailText) => {
      const active = cameraConfig.channel === id;
      const btn = makeEl(doc, 'button', `st-cp-cam-channel${active ? ' is-selected' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(active));
      const left = makeEl(doc, 'div', 'st-cp-cam-channel__left');
      const top = makeEl(doc, 'div', 'st-cp-cam-channel__top');
      top.appendChild(makeEl(doc, 'span', `st-cp-cam-dot ${online ? 'is-on' : 'is-off'}`));
      top.appendChild(makeEl(doc, 'span', 'st-cp-cam-channel__name', title));
      left.appendChild(top);
      left.appendChild(makeEl(doc, 'div', 'st-cp-cam-channel__detail', detailText));
      btn.appendChild(left);
      if (active) {
        const ck = makeEl(doc, 'span', 'st-cp-cam-channel__check');
        ck.appendChild(createSvgIcon(doc, 'check', 15, 2.3));
        btn.appendChild(ck);
      }
      btn.addEventListener('click', () => {
        if (cameraConfig.channel !== id) {
          emit('onUpdateCameraConfig', { channel: id });
        }
      });
      return btn;
    };

    const bbiDetail = bbi.available
      ? `已连接 · 后端 ${bbi.backend || 'NAI'}${bbi.model ? ` · ${bbi.model}` : ''} · 外貌库 ${charCount} 人`
      : (bbi.reason || '未检测到柏宝绘 (ST-BaiBai-Image)');
    const c8Detail = c8.configured
      ? '已检测到智绘姬事件总线监听器（串行安全队列）'
      : (c8.reason || '未检测到智绘姬 (st-chatu8)');

    chCard.appendChild(makeChannelRow('baibai', '柏宝绘 (ST-BaiBai-Image · 主力推荐)', Boolean(bbi.available && bbi.configured !== false), bbiDetail));
    chCard.appendChild(makeChannelRow('chatu8', '智绘姬 (st-chatu8 · 事件总线备选)', Boolean(c8.configured), c8Detail));
    wrap.appendChild(chCard);

    // 2. Disk Compression Policy
    const compCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const compHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    compHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', '落盘空间策略'));
    compCard.appendChild(compHead);

    const compSeg = makeEl(doc, 'div', 'st-cp-cam-seg');
    [
      ['webp_light', '省流高清瘦身 (WebP)'],
      ['original_png', '原始无损原图 (PNG)'],
    ].forEach(([modeId, label]) => {
      const b = makeEl(
        doc,
        'button',
        `st-cp-cam-seg__btn${cameraConfig.compressionMode === modeId ? ' is-active' : ''}`,
        label
      );
      b.type = 'button';
      b.setAttribute('aria-pressed', String(cameraConfig.compressionMode === modeId));
      b.addEventListener('click', () => {
        if (cameraConfig.compressionMode !== modeId) {
          emit('onUpdateCameraConfig', { compressionMode: modeId });
        }
      });
      compSeg.appendChild(b);
    });
    compCard.appendChild(compSeg);
    compCard.appendChild(
      makeEl(
        doc,
        'p',
        'st-cp-cam-hint',
        cameraConfig.compressionMode === 'original_png'
          ? '以生图插件原始无损格式落盘至小手机目录，适合收藏原画，单张约 1.5~3 MB。'
          : '默认推荐：保留清晰画质并压缩为 WebP（体积直降约 80%），相册删除可物理真删释放磁盘。'
      )
    );
    wrap.appendChild(compCard);

    // 3. Artist Preset Film Box
    const artCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const artHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    artHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', '画师串胶卷盒'));
    artCard.appendChild(artHead);

    const artistOptions = buildArtistOptions(cameraConfig, bbiArtists);
    const addSelectRow = (label, currentValue, fieldName) => {
      const row = makeEl(doc, 'label', 'st-cp-cam-field');
      row.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', label));
      const sel = doc.createElement('select');
      sel.className = 'st-cp-cam-select';
      for (const opt of artistOptions) {
        const o = doc.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        if (opt.value === currentValue) o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () => {
        emit('onUpdateCameraConfig', { [fieldName]: sel.value });
      });
      row.appendChild(sel);
      artCard.appendChild(row);
    };

    addSelectRow('头像生成默认画师串', cameraConfig.avatarArtistId, 'avatarArtistId');
    addSelectRow('帖子 / 私聊配图默认画师串', cameraConfig.socialArtistId, 'socialArtistId');

    if (bbiArtists.activeArtistName) {
      artCard.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-cam-notice',
          `柏宝绘当前方案正在使用画师串：${bbiArtists.activeArtistName}（若小手机选「跟随插件」或所选词串与之相同，均自动跳过重复拼接，零双倍叠词）`
        )
      );
    }

    // 3a. Local BaiBai Artist Library Read-Only List
    const bbiSub = makeEl(doc, 'div', 'st-cp-cam-subhead');
    bbiSub.appendChild(makeEl(doc, 'span', '', `本机柏宝绘画师串库 (${(bbiArtists.artistPresets || []).length})`));
    const bbiReload = makeEl(doc, 'button', 'st-cp-cam-mini-btn', '↻ 刷新读取');
    bbiReload.type = 'button';
    bbiReload.addEventListener('click', () => emit('onRefreshImageBackend'));
    bbiSub.appendChild(bbiReload);
    artCard.appendChild(bbiSub);

    const bbiList = Array.isArray(bbiArtists.artistPresets) ? bbiArtists.artistPresets : [];
    if (bbiList.length === 0) {
      artCard.appendChild(
        makeEl(doc, 'p', 'st-cp-cam-empty', '未读取到本机柏宝绘画师串（确认已安装柏宝绘并至少保存一条画师串预设后点刷新）。')
      );
    } else {
      const box = makeEl(doc, 'div', 'st-cp-cam-presetlist');
      for (const ap of bbiList) {
        const isActiveInBbi = bbiArtists.activeArtistId && ap.id === bbiArtists.activeArtistId;
        const itemEl = makeEl(doc, 'div', 'st-cp-cam-preset');
        const top = makeEl(doc, 'div', 'st-cp-cam-preset__top');
        top.appendChild(makeEl(doc, 'span', 'st-cp-cam-preset__name', ap.name));
        if (isActiveInBbi) {
          top.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--bbi', '当前方案使用中'));
        }
        itemEl.appendChild(top);
        if (ap.prompt) {
          itemEl.appendChild(makeEl(doc, 'div', 'st-cp-cam-preset__code', ap.prompt.slice(0, 140)));
        }
        const actions = makeEl(doc, 'div', 'st-cp-cam-preset__acts');
        const useAv = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${cameraConfig.avatarArtistId === `baibai:${ap.id}` ? ' is-active' : ''}`,
          '设为头像'
        );
        useAv.type = 'button';
        useAv.addEventListener('click', () => emit('onUpdateCameraConfig', { avatarArtistId: `baibai:${ap.id}` }));
        const useSoc = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${cameraConfig.socialArtistId === `baibai:${ap.id}` ? ' is-active' : ''}`,
          '设为配图'
        );
        useSoc.type = 'button';
        useSoc.addEventListener('click', () => emit('onUpdateCameraConfig', { socialArtistId: `baibai:${ap.id}` }));
        actions.appendChild(useAv);
        actions.appendChild(useSoc);
        itemEl.appendChild(actions);
        box.appendChild(itemEl);
      }
      artCard.appendChild(box);
    }

    // 3b. Custom & Imported Chatu8 Style Presets
    const customSub = makeEl(doc, 'div', 'st-cp-cam-subhead');
    customSub.appendChild(makeEl(doc, 'span', '', `自定义 / 导入智绘姬画师串 (${cameraConfig.customArtistPresets.length})`));
    const customTools = makeEl(doc, 'div', 'st-cp-cam-subtools');

    const importLabel = makeEl(doc, 'label', 'st-cp-cam-mini-btn');
    importLabel.appendChild(createSvgIcon(doc, 'upload', 12, 2));
    importLabel.appendChild(makeEl(doc, 'span', '', '导入 JSON'));
    const fileInput = doc.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.className = 'st-cp-cam-filehidden';
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const res = parseChatu8StylePresetJson(text, file.name);
        if (!res.ok) {
          if (typeof host.notifyIsland === 'function') host.notifyIsland(res.error || '导入失败', 'error');
          return;
        }
        const existing = cameraConfig.customArtistPresets.slice();
        const existingIds = new Set(existing.map((x) => x.id));
        let added = 0;
        for (const p of res.presets) {
          let pid = p.id;
          while (existingIds.has(pid)) pid = `${pid}_${Math.random().toString(36).slice(2, 5)}`;
          existingIds.add(pid);
          existing.push({ ...p, id: pid });
          added += 1;
        }
        emit('onUpdateCameraConfig', { customArtistPresets: existing });
        if (typeof host.notifyIsland === 'function') {
          host.notifyIsland(`已导入 ${added} 条画师串预设`, 'success');
        }
      } catch (err) {
        if (typeof host.notifyIsland === 'function') {
          host.notifyIsland(`读取文件失败：${err instanceof Error ? err.message : String(err)}`, 'error');
        }
      }
    });
    importLabel.appendChild(fileInput);
    customTools.appendChild(importLabel);

    const addBtn = makeEl(doc, 'button', 'st-cp-cam-mini-btn');
    addBtn.type = 'button';
    addBtn.appendChild(createSvgIcon(doc, 'plus', 12, 2));
    addBtn.appendChild(makeEl(doc, 'span', '', '新建'));
    addBtn.addEventListener('click', () => {
      local.editorOpen = true;
      local.editingPresetId = '';
      local.draftName = '';
      local.draftPrompt = '';
      local.draftQuality = '';
      local.draftNegative = '';
      rerender();
    });
    customTools.appendChild(addBtn);
    customSub.appendChild(customTools);
    artCard.appendChild(customSub);

    if (local.editorOpen) {
      const form = makeEl(doc, 'div', 'st-cp-cam-editor');
      const addInput = (placeholder, val, onChange, multiline = false) => {
        const el = doc.createElement(multiline ? 'textarea' : 'input');
        if (!multiline) el.type = 'text';
        else el.rows = 2;
        el.className = 'st-cp-cam-input';
        el.placeholder = placeholder;
        el.value = val;
        el.addEventListener('input', () => onChange(el.value));
        form.appendChild(el);
      };
      addInput('画师串名称（如：清透日系胶片）', local.draftName, (v) => { local.draftName = v; });
      addInput('画师串正向 Prefix（英文逗号分隔）', local.draftPrompt, (v) => { local.draftPrompt = v; }, true);
      addInput('质量词 Suffix（可选）', local.draftQuality, (v) => { local.draftQuality = v; });
      addInput('负面词 Negative（可选）', local.draftNegative, (v) => { local.draftNegative = v; });

      const fActs = makeEl(doc, 'div', 'st-cp-cam-editor__acts');
      const cancelEdit = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--ghost', '取消');
      cancelEdit.type = 'button';
      cancelEdit.addEventListener('click', () => {
        local.editorOpen = false;
        rerender();
      });
      const saveEdit = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--primary', '保存画师串');
      saveEdit.type = 'button';
      saveEdit.addEventListener('click', () => {
        const name = local.draftName.trim();
        const prompt = local.draftPrompt.trim();
        if (!name && !prompt) {
          if (typeof host.notifyIsland === 'function') host.notifyIsland('请填写画师串名称或提示词', 'info');
          return;
        }
        const list = cameraConfig.customArtistPresets.slice();
        if (local.editingPresetId) {
          const idx = list.findIndex((x) => x.id === local.editingPresetId);
          if (idx >= 0) {
            list[idx] = {
              ...list[idx],
              name: name || list[idx].name,
              prompt,
              quality: local.draftQuality.trim(),
              negative: local.draftNegative.trim(),
            };
          }
        } else {
          list.push({
            id: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name: name || '自定义画师串',
            prompt,
            quality: local.draftQuality.trim(),
            negative: local.draftNegative.trim(),
            source: 'custom',
          });
        }
        local.editorOpen = false;
        emit('onUpdateCameraConfig', { customArtistPresets: list });
      });
      fActs.appendChild(cancelEdit);
      fActs.appendChild(saveEdit);
      form.appendChild(fActs);
      artCard.appendChild(form);
    }

    if (cameraConfig.customArtistPresets.length > 0) {
      const cBox = makeEl(doc, 'div', 'st-cp-cam-presetlist');
      for (const cp of cameraConfig.customArtistPresets) {
        const itemEl = makeEl(doc, 'div', 'st-cp-cam-preset');
        const top = makeEl(doc, 'div', 'st-cp-cam-preset__top');
        top.appendChild(makeEl(doc, 'span', 'st-cp-cam-preset__name', cp.name));
        top.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag', cp.source === 'chatu8' ? '智绘姬' : '自定义'));
        itemEl.appendChild(top);
        if (cp.prompt) itemEl.appendChild(makeEl(doc, 'div', 'st-cp-cam-preset__code', cp.prompt.slice(0, 140)));

        const actions = makeEl(doc, 'div', 'st-cp-cam-preset__acts');
        const useAv = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${cameraConfig.avatarArtistId === `custom:${cp.id}` ? ' is-active' : ''}`,
          '设为头像'
        );
        useAv.type = 'button';
        useAv.addEventListener('click', () => emit('onUpdateCameraConfig', { avatarArtistId: `custom:${cp.id}` }));

        const useSoc = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${cameraConfig.socialArtistId === `custom:${cp.id}` ? ' is-active' : ''}`,
          '设为配图'
        );
        useSoc.type = 'button';
        useSoc.addEventListener('click', () => emit('onUpdateCameraConfig', { socialArtistId: `custom:${cp.id}` }));

        const editBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn', '编辑');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => {
          local.editorOpen = true;
          local.editingPresetId = cp.id;
          local.draftName = cp.name;
          local.draftPrompt = cp.prompt;
          local.draftQuality = cp.quality || '';
          local.draftNegative = cp.negative || '';
          rerender();
        });

        const delBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn st-cp-cam-chipbtn--danger', '删除');
        delBtn.type = 'button';
        delBtn.addEventListener('click', () => {
          const nextList = cameraConfig.customArtistPresets.filter((x) => x.id !== cp.id);
          const patch = { customArtistPresets: nextList };
          if (cameraConfig.avatarArtistId === `custom:${cp.id}`) patch.avatarArtistId = 'follow_plugin';
          if (cameraConfig.socialArtistId === `custom:${cp.id}`) patch.socialArtistId = 'follow_plugin';
          emit('onUpdateCameraConfig', patch);
        });

        actions.appendChild(useAv);
        actions.appendChild(useSoc);
        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        itemEl.appendChild(actions);
        cBox.appendChild(itemEl);
      }
      artCard.appendChild(cBox);
    }

    wrap.appendChild(artCard);
    return wrap;
  }

  function paintInto(container, vm, callbacks) {
    const doc = getDoc();
    if (!doc || !container) return;

    const prevScroller = container.querySelector?.('.st-cp-cam-scroll');
    if (prevScroller) local.lastScrollTop = prevScroller.scrollTop;

    const cameraConfig = sanitizeCameraConfig(vm?.prefs?.cameraConfig || createDefaultCameraConfig());
    container.replaceChildren();

    // Top Navigation Bar
    const nav = makeEl(doc, 'header', 'st-cp-cam-nav');
    const backBtn = makeEl(doc, 'button', 'st-cp-cam-navbtn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回桌面');
    backBtn.appendChild(createSvgIcon(doc, 'back', 20, 2.1));
    backBtn.addEventListener('click', () => emit('onSwitchScreen', 'home'));
    nav.appendChild(backBtn);

    nav.appendChild(makeEl(doc, 'span', 'st-cp-cam-nav__title', '相机'));

    const closeBtn = makeEl(doc, 'button', 'st-cp-cam-navbtn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '收起小手机');
    closeBtn.appendChild(createSvgIcon(doc, 'close', 18, 2));
    closeBtn.addEventListener('click', () => emit('onToggleOpen', false));
    nav.appendChild(closeBtn);
    container.appendChild(nav);

    // Top 2-Tab Switcher
    const tabBar = makeEl(doc, 'div', 'st-cp-cam-tabs');
    [
      ['studio', '头像工坊'],
      ['settings', '生图设置'],
    ].forEach(([tid, label]) => {
      const tbtn = makeEl(doc, 'button', `st-cp-cam-tab${local.tab === tid ? ' is-active' : ''}`, label);
      tbtn.type = 'button';
      tbtn.setAttribute('aria-selected', String(local.tab === tid));
      tbtn.addEventListener('click', () => {
        if (local.tab !== tid) {
          local.tab = tid;
          local.lastScrollTop = 0;
          rerender();
        }
      });
      tabBar.appendChild(tbtn);
    });
    container.appendChild(tabBar);

    // Scrollable Content
    const scroller = makeEl(doc, 'div', 'st-cp-cam-scroll');
    scroller.appendChild(
      local.tab === 'settings'
        ? buildSettingsTab(doc, vm, cameraConfig)
        : buildStudioTab(doc, vm, cameraConfig)
    );
    container.appendChild(scroller);
    if (local.lastScrollTop > 0) {
      scroller.scrollTop = local.lastScrollTop;
    }

    // Optional Avatar Zoom Lightbox
    if (local.previewZoom && sanitizeGeneratedImageUrl(local.previewZoom.url)) {
      const ov = makeEl(doc, 'div', 'st-cp-cam-zoom');
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-label', `${local.previewZoom.name} 头像大图`);
      ov.addEventListener('click', () => {
        local.previewZoom = null;
        rerender();
      });
      const img = doc.createElement('img');
      img.className = 'st-cp-cam-zoom__img';
      img.src = sanitizeGeneratedImageUrl(local.previewZoom.url);
      img.alt = local.previewZoom.name;
      img.addEventListener('click', (e) => e.stopPropagation());
      ov.appendChild(img);
      ov.appendChild(makeEl(doc, 'div', 'st-cp-cam-zoom__cap', local.previewZoom.name));
      const cbtn = makeEl(doc, 'button', 'st-cp-cam-zoom__close', '关闭 ×');
      cbtn.type = 'button';
      cbtn.addEventListener('click', () => {
        local.previewZoom = null;
        rerender();
      });
      ov.appendChild(cbtn);
      container.appendChild(ov);
    }
  }

  return {
    render(vm, callbacks) {
      lastVm = vm;
      lastCb = callbacks || {};
      const doc = getDoc();
      if (!rootEl) {
        rootEl = makeEl(doc, 'div', 'st-cp-app st-cp-cam');
      }
      paintInto(rootEl, vm, lastCb);
      return rootEl;
    },
  };
}
