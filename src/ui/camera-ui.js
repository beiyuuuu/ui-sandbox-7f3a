/**
 * 赛博小手机 (Cyber Phone) · 桌面「相机 (Camera)」子应用
 *
 * 两大核心页签：
 *   1. `头像工坊`：真实网感人设 / 全员露脸肖像 双模式，一键批量生成未设头像角色（含实时进度与取消）、
 *      我的账号（主账号 / 微博匿名小号 / X 锁推小号）+ 通讯录全员单人生成 / 重Roll / 恢复默认，
 *      并联动按聊天隔离的「人物外貌锚点本」（柏宝绘外貌 / 本卡已锁外貌 / 首拍自动建档 + 展开查看手改）。
 *   2. `生图设置`：头像与配图双槽位「出图方案」路由（默认跟随本机柏宝绘，或选小手机自建 NAI 4.5 / V5
 *      直连方案，支持直接引用本机柏宝绘画师串免重复抄写）、本机密钥保险箱隔离管理、落盘空间策略。
 *
 * 安全规范：100% 纯 DOM API 构建，所有图片 URL 经白名单校验，API Key 仅存本机浏览器 localStorage。
 */

import {
  NAI_DIRECT_MODELS,
  NAI_DIRECT_SAMPLERS,
  NAI_DIRECT_NOISE_SCHEDULES,
  createDefaultCameraConfig,
  createDefaultImagePlan,
  sanitizeCameraConfig,
  sanitizeNaiEndpointUrl,
  sanitizeGeneratedImageUrl,
  resolvePlanArtistTerms,
  findMatchingBaiBaiCharacter,
  findChatAppearanceEntry,
  normalizeAppearanceKey,
  setNaiEndpointApiKey,
  hasNaiEndpointApiKey,
} from '../core/image-bridge.js';
import {
  normalizeCustomAvatarKey,
  buildPersonAvatarKey,
  resolveCustomAvatarUrl,
} from '../core/storage.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SHOW_CHATU8_UI = false;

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
  plus: [['path', { d: 'M12 5v14M5 12h14' }]],
  trash: [
    ['path', { d: 'M4.5 7h15M9.8 11v5.8M14.2 11v5.8M6.5 7l.9 11.8a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9L17.5 7M9.2 7V4.6a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1V7' }],
  ],
  check: [['path', { d: 'm5.5 12.5 4.2 4.2L18.5 7.8' }]],
  spinner: [['path', { d: 'M12 3.2a8.8 8.8 0 1 1-6.2 2.6' }]],
  key: [
    ['circle', { cx: '8.5', cy: '14.5', r: '4' }],
    ['path', { d: 'm11.5 11.5 8-8M16.5 6.5l2 2M14 9l2 2' }],
  ],
  tag: [
    ['path', { d: 'M4 12V6a2 2 0 0 1 2-2h6l8 8-6 6-8-8Z' }],
    ['circle', { cx: '8.5', cy: '8.5', r: '1.2' }],
  ],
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

function getModelShortLabel(modelId) {
  const hit = NAI_DIRECT_MODELS.find((m) => m.id === modelId);
  return hit ? hit.shortLabel : String(modelId || 'NAI 4.5 Full');
}

function collectAvatarTargets(vm) {
  const chatState = isObj(vm?.chatState) ? vm.chatState : {};
  const apps = isObj(chatState.apps) ? chatState.apps : {};
  const chatAppearances = isObj(chatState.appearances) ? chatState.appearances : {};
  const userName = String(vm?.userName || '玩家').trim() || '玩家';
  const charName = String(vm?.charName || '角色').trim() || '角色';
  const bbiChars = Array.isArray(vm?.imageStatus?.baibaiCharacters) ? vm.imageStatus.baibaiCharacters : [];

  const resolveAppearanceStatus = ({ key, name, isSelf = false, isAlt = false }) => {
    if (isAlt) {
      return { supportsAppearance: false, source: 'alt', baibaiEntry: null, chatEntry: null, appearanceKey: '' };
    }
    const bbiEntry = findMatchingBaiBaiCharacter([name, isSelf ? userName : ''].filter(Boolean), bbiChars);
    const chatHit = findChatAppearanceEntry(
      chatAppearances,
      [name, isSelf ? '__self__' : ''].filter(Boolean),
      { isSelf, userName }
    );
    const appearanceKey = isSelf ? '__self__' : normalizeAppearanceKey(name || key);
    if (bbiEntry) {
      return {
        supportsAppearance: true,
        source: 'baibai',
        baibaiEntry: bbiEntry,
        chatEntry: chatHit?.entry || null,
        appearanceKey,
      };
    }
    if (chatHit?.entry) {
      return {
        supportsAppearance: true,
        source: 'chat',
        baibaiEntry: null,
        chatEntry: chatHit.entry,
        appearanceKey: chatHit.key || appearanceKey,
      };
    }
    return {
      supportsAppearance: true,
      source: 'unregistered',
      baibaiEntry: null,
      chatEntry: null,
      appearanceKey,
    };
  };

  const myAccounts = [
    {
      key: '__self__',
      name: userName,
      subtitle: '我自己（主账号）',
      isSelf: true,
      altScope: '',
      meta: { name: userName, isSelf: true },
      appearance: resolveAppearanceStatus({ key: '__self__', name: userName, isSelf: true }),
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
      appearance: resolveAppearanceStatus({ key: '__weibo_alt__', name: '', isAlt: true }),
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
      appearance: resolveAppearanceStatus({ key: '__x_priv__', name: '', isAlt: true }),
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
      appearance: resolveAppearanceStatus({ key: cleanKey, name: entry.name }),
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
    expandedAppearances: new Set(),
    directions: {}, // targetKey -> string
    appearanceDrafts: {}, // targetKey -> { tag, nl }
    previewZoom: null, // { url, name }
    // Plan editor state
    planEditorOpen: false,
    editingPlanId: '',
    planDraft: null,
    // Endpoint editor state
    epEditorOpen: false,
    editingEpId: '',
    epDraftName: '',
    epDraftUrl: '',
    // Per-endpoint temporary API key inputs (never stored in prefs/chatState)
    keyInputs: {},
    lastScrollTop: 0,
  };

  let rootEl = null;
  let lastVm = null;
  let lastCb = null;

  function getDoc() {
    return (typeof host.getDoc === 'function' ? host.getDoc() : null) || globalThis.document;
  }

  function getStorage() {
    if (typeof host.getStorage === 'function') return host.getStorage();
    return globalThis.localStorage || null;
  }

  function notify(text, kind = 'info') {
    if (typeof host.notifyIsland === 'function') host.notifyIsland(text, kind);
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

  function openNewPlanEditor(cameraConfig, bbiArtists) {
    const firstArtist = Array.isArray(bbiArtists?.artistPresets) && bbiArtists.artistPresets[0]
      ? bbiArtists.artistPresets[0]
      : null;
    local.planEditorOpen = true;
    local.editingPlanId = '';
    local.planDraft = {
      ...createDefaultImagePlan({
        name: `自建方案 ${(cameraConfig.plans || []).length + 1}`,
        endpointId: cameraConfig.naiEndpoints?.[0]?.id || 'nai_official',
        model: 'nai-diffusion-4-5-full',
        artistMode: firstArtist ? 'baibai_ref' : 'custom',
        baibaiArtistId: firstArtist ? firstArtist.id : '',
        baibaiArtistSnapshot: firstArtist
          ? { name: firstArtist.name, prompt: firstArtist.prompt, quality: firstArtist.quality, negative: firstArtist.negative }
          : { name: '', prompt: '', quality: '', negative: '' },
      }),
    };
    rerender();
  }

  function openEditPlanEditor(plan) {
    local.planEditorOpen = true;
    local.editingPlanId = plan.id;
    local.planDraft = JSON.parse(JSON.stringify(plan));
    rerender();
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
        const appExpanded = local.expandedAppearances.has(item.key);
        const appInfo = item.appearance || { supportsAppearance: false };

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

        // 3-tier appearance anchor badge
        if (appInfo.supportsAppearance) {
          if (appInfo.source === 'baibai') {
            nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--bbi', '柏宝绘外貌'));
          } else if (appInfo.source === 'chat') {
            nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--locked', '本卡已锁外貌'));
          } else {
            nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--unreg', '首拍自动建档'));
          }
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
        if (appInfo.supportsAppearance) {
          const appBtn = makeEl(
            doc,
            'button',
            `st-cp-cam-chipbtn${appExpanded ? ' is-active' : ''}`,
            '外貌 Tag'
          );
          appBtn.type = 'button';
          appBtn.title = '查看或手动编辑该角色在本聊天的固定外貌锚点';
          appBtn.addEventListener('click', () => {
            if (local.expandedAppearances.has(item.key)) {
              local.expandedAppearances.delete(item.key);
            } else {
              local.expandedAppearances.add(item.key);
              local.appearanceDrafts[item.key] = {
                tag: appInfo.chatEntry?.tag || '',
                nl: appInfo.chatEntry?.nl || '',
              };
            }
            rerender();
          });
          acts.appendChild(appBtn);
        }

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

        // Expandable Appearance Anchor Editor
        if (appInfo.supportsAppearance && appExpanded) {
          const draft = local.appearanceDrafts[item.key] || {
            tag: appInfo.chatEntry?.tag || '',
            nl: appInfo.chatEntry?.nl || '',
          };
          local.appearanceDrafts[item.key] = draft;

          const appDrawer = makeEl(doc, 'div', 'st-cp-cam-appbox');
          if (appInfo.baibaiEntry) {
            const bbiNote = makeEl(
              doc,
              'div',
              'st-cp-cam-appbox__bbi',
              `当前优先使用柏宝绘角色库外貌（${appInfo.baibaiEntry.name}）：${appInfo.baibaiEntry.tag || appInfo.baibaiEntry.nl || '已建档'}`
            );
            appDrawer.appendChild(bbiNote);
          }

          const tagLabel = makeEl(
            doc,
            'div',
            'st-cp-cam-field__label',
            appInfo.chatEntry
              ? `本聊天外貌锚点（${appInfo.chatEntry.source === 'manual' ? '已手动锁定' : '首次自动建档'}）`
              : '本聊天外貌锚点（未建档 · 可手填锁定，或留空由首拍自动生成）'
          );
          appDrawer.appendChild(tagLabel);

          const tagArea = doc.createElement('textarea');
          tagArea.rows = 2;
          tagArea.className = 'st-cp-cam-input';
          tagArea.placeholder = '英文固定基础外貌 Tag（如：1girl, long wavy dark brown hair, amber eyes, slim）';
          tagArea.value = draft.tag;
          tagArea.addEventListener('input', () => {
            draft.tag = tagArea.value;
          });
          appDrawer.appendChild(tagArea);

          const nlInput = doc.createElement('input');
          nlInput.type = 'text';
          nlInput.className = 'st-cp-cam-input';
          nlInput.placeholder = '英文自然语言外貌描述（可选，适配 NAI 4.5 / V5）';
          nlInput.value = draft.nl;
          nlInput.addEventListener('input', () => {
            draft.nl = nlInput.value;
          });
          appDrawer.appendChild(nlInput);

          const appActs = makeEl(doc, 'div', 'st-cp-cam-editor__acts');
          if (appInfo.chatEntry) {
            const clearBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn st-cp-cam-chipbtn--danger', '清空锚点');
            clearBtn.type = 'button';
            clearBtn.addEventListener('click', () => {
              local.appearanceDrafts[item.key] = { tag: '', nl: '' };
              emit('onDeleteChatAppearance', {
                key: appInfo.appearanceKey,
                name: item.name,
              });
            });
            appActs.appendChild(clearBtn);
          }
          const saveAppBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--primary st-cp-cam-btn--sm', '保存锁定');
          saveAppBtn.type = 'button';
          saveAppBtn.addEventListener('click', () => {
            const cleanTag = String(draft.tag || '').trim();
            const cleanNl = String(draft.nl || '').trim();
            if (!cleanTag && !cleanNl) {
              emit('onDeleteChatAppearance', {
                key: appInfo.appearanceKey,
                name: item.name,
              });
              return;
            }
            emit('onUpsertChatAppearance', {
              key: appInfo.appearanceKey,
              name: item.name,
              tag: cleanTag,
              nl: cleanNl,
              source: 'manual',
            });
          });
          appActs.appendChild(saveAppBtn);
          appDrawer.appendChild(appActs);
          row.appendChild(appDrawer);
        }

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

  function buildPlanRoutingOptions(cameraConfig) {
    const opts = [
      { value: 'follow_baibai', label: '跟随本机柏宝绘（默认）' },
    ];
    for (const plan of (Array.isArray(cameraConfig.plans) ? cameraConfig.plans : [])) {
      opts.push({
        value: plan.id,
        label: `[自建方案] ${plan.name} (${getModelShortLabel(plan.model)})`,
      });
    }
    return opts;
  }

  function buildSettingsTab(doc, vm, cameraConfig) {
    const wrap = makeEl(doc, 'div', 'st-cp-cam-body');
    const status = isObj(vm?.imageStatus) ? vm.imageStatus : {};
    const bbi = isObj(status.baibai) ? status.baibai : {};
    const bbiArtists = isObj(status.baibaiArtists) ? status.baibaiArtists : { artistPresets: [] };
    const bbiArtistList = Array.isArray(bbiArtists.artistPresets) ? bbiArtists.artistPresets : [];
    const charCount = Number(status.baibaiCharacterCount) || 0;
    const storage = getStorage();

    // =========================================================================
    // Card 1: 方案路由分配（头像 + 配图双槽位 + 柏宝绘实时状态条）
    // =========================================================================
    const routeCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const routeHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    routeHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', '出图方案路由'));
    const refreshBtn = makeEl(doc, 'button', 'st-cp-cam-mini-btn');
    refreshBtn.type = 'button';
    refreshBtn.appendChild(createSvgIcon(doc, 'refresh', 12, 2));
    refreshBtn.appendChild(makeEl(doc, 'span', '', '刷新读取柏宝绘'));
    refreshBtn.addEventListener('click', () => emit('onRefreshImageBackend'));
    routeHead.appendChild(refreshBtn);
    routeCard.appendChild(routeHead);

    const planOpts = buildPlanRoutingOptions(cameraConfig);
    const addPlanSlotSelect = (labelText, currentVal, fieldName) => {
      const row = makeEl(doc, 'label', 'st-cp-cam-field');
      row.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', labelText));
      const sel = doc.createElement('select');
      sel.className = 'st-cp-cam-select';
      for (const opt of planOpts) {
        const o = doc.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        if (opt.value === currentVal) o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () => {
        emit('onUpdateCameraConfig', { [fieldName]: sel.value });
      });
      row.appendChild(sel);
      routeCard.appendChild(row);
    };

    addPlanSlotSelect('头像生成方案', cameraConfig.avatarPlanId, 'avatarPlanId');
    addPlanSlotSelect('配图显影方案', cameraConfig.socialPlanId, 'socialPlanId');

    // Live BaiBai status bar
    const bbiOnline = Boolean(bbi.available && bbi.configured !== false);
    const bbiBar = makeEl(doc, 'div', `st-cp-cam-statusline${bbiOnline ? ' is-on' : ''}`);
    const bbiTop = makeEl(doc, 'div', 'st-cp-cam-channel__top');
    bbiTop.appendChild(makeEl(doc, 'span', `st-cp-cam-dot ${bbiOnline ? 'is-on' : 'is-off'}`));
    bbiTop.appendChild(
      makeEl(
        doc,
        'span',
        'st-cp-cam-channel__name',
        bbiOnline ? '本机柏宝绘已就绪' : '未检测到本机柏宝绘（可直接使用下方自建 NAI 方案）'
      )
    );
    bbiBar.appendChild(bbiTop);
    const bbiSubText = bbiOnline
      ? [
          `后端：${bbi.backend || 'NAI'}${bbi.model ? ` · ${bbi.model}` : ''}`,
          bbiArtists.activeArtistName ? `当前画师串：${bbiArtists.activeArtistName}` : '',
          `已读取外貌库 ${charCount} 人 · 柏宝绘画师串 ${bbiArtistList.length} 条`,
        ].filter(Boolean).join(' ｜ ')
      : (bbi.reason || '安装并启用 ST-BaiBai-Image 后，可默认跟随柏宝绘或直接引用柏宝绘画师串。');
    bbiBar.appendChild(makeEl(doc, 'div', 'st-cp-cam-channel__detail', bbiSubText));
    routeCard.appendChild(bbiBar);

    if (SHOW_CHATU8_UI) {
      // Intentionally disabled in v0.6.1 UI while retaining image-bridge.js backend code.
    }

    wrap.appendChild(routeCard);

    // =========================================================================
    // Card 2: 小手机自建出图方案库（直连 NAI 4.5 / V5，可直接引用柏宝绘画师串）
    // =========================================================================
    const planCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const planHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    planHead.appendChild(
      makeEl(doc, 'span', 'st-cp-cam-card__title', `小手机自建出图方案 (${cameraConfig.plans.length})`)
    );
    const addPlanBtn = makeEl(doc, 'button', 'st-cp-cam-mini-btn st-cp-cam-mini-btn--accent');
    addPlanBtn.type = 'button';
    addPlanBtn.appendChild(createSvgIcon(doc, 'plus', 12, 2.2));
    addPlanBtn.appendChild(makeEl(doc, 'span', '', '新建出图方案'));
    addPlanBtn.addEventListener('click', () => openNewPlanEditor(cameraConfig, bbiArtists));
    planHead.appendChild(addPlanBtn);
    planCard.appendChild(planHead);

    planCard.appendChild(
      makeEl(
        doc,
        'p',
        'st-cp-cam-hint',
        '支持小手机直连 NovelAI 4.5 / V5（官方站或反代），并可直接引用本机柏宝绘画师串免重复抄写，为「头像」与「配图」分配不同画风方案。'
      )
    );

    if (local.planEditorOpen && local.planDraft) {
      const d = local.planDraft;
      const isV5Medium = d.model === 'nai-diffusion-5-full-medium';
      const form = makeEl(doc, 'div', 'st-cp-cam-editor');
      form.appendChild(
        makeEl(doc, 'div', 'st-cp-cam-editor__title', local.editingPlanId ? '编辑自建出图方案' : '新建自建出图方案')
      );

      // Plan Name
      const nameField = makeEl(doc, 'label', 'st-cp-cam-field');
      nameField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '方案名称'));
      const nameInp = doc.createElement('input');
      nameInp.type = 'text';
      nameInp.className = 'st-cp-cam-input';
      nameInp.placeholder = '如：头像精修 · NAI 5 / 朋友圈胶片 · NAI 4.5';
      nameInp.value = d.name || '';
      nameInp.addEventListener('input', () => { d.name = nameInp.value; });
      nameField.appendChild(nameInp);
      form.appendChild(nameField);

      // Endpoint & Model 2-col row
      const epModelGrid = makeEl(doc, 'div', 'st-cp-cam-grid2');
      const epField = makeEl(doc, 'label', 'st-cp-cam-field');
      epField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', 'NAI 接入点'));
      const epSel = doc.createElement('select');
      epSel.className = 'st-cp-cam-select';
      for (const ep of cameraConfig.naiEndpoints) {
        const o = doc.createElement('option');
        o.value = ep.id;
        o.textContent = ep.name;
        if (ep.id === d.endpointId) o.selected = true;
        epSel.appendChild(o);
      }
      epSel.addEventListener('change', () => { d.endpointId = epSel.value; });
      epField.appendChild(epSel);
      epModelGrid.appendChild(epField);

      const modField = makeEl(doc, 'label', 'st-cp-cam-field');
      modField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', 'NAI 模型'));
      const modSel = doc.createElement('select');
      modSel.className = 'st-cp-cam-select';
      for (const m of NAI_DIRECT_MODELS) {
        const o = doc.createElement('option');
        o.value = m.id;
        o.textContent = m.label;
        if (m.id === d.model) o.selected = true;
        modSel.appendChild(o);
      }
      modSel.addEventListener('change', () => {
        d.model = modSel.value;
        if (d.model === 'nai-diffusion-5-full-medium') {
          d.steps = 14;
          d.sampler = 'k_euler_ancestral';
          d.cfgRescale = 0;
        }
        rerender();
      });
      modField.appendChild(modSel);
      epModelGrid.appendChild(modField);
      form.appendChild(epModelGrid);

      if (isV5Medium) {
        form.appendChild(
          makeEl(
            doc,
            'p',
            'st-cp-cam-hint st-cp-cam-hint--muted',
            'V5 Full Medium 官方固定规则：自动锁定 14 步、k_euler_ancestral、CFG Rescale = 0 及官方 Heavy 负面词。'
          )
        );
      }

      // Artist Mode Selector
      const artModeField = makeEl(doc, 'div', 'st-cp-cam-field');
      artModeField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '画师串来源'));
      const artSeg = makeEl(doc, 'div', 'st-cp-cam-seg st-cp-cam-seg--3');
      [
        ['baibai_ref', '引用柏宝绘画师串'],
        ['custom', '自定义填写'],
        ['none', '不加画师串'],
      ].forEach(([mId, mLabel]) => {
        const b = makeEl(
          doc,
          'button',
          `st-cp-cam-seg__btn${d.artistMode === mId ? ' is-active' : ''}`,
          mLabel
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          d.artistMode = mId;
          rerender();
        });
        artSeg.appendChild(b);
      });
      artModeField.appendChild(artSeg);
      form.appendChild(artModeField);

      if (d.artistMode === 'baibai_ref') {
        const refField = makeEl(doc, 'label', 'st-cp-cam-field');
        refField.appendChild(
          makeEl(doc, 'span', 'st-cp-cam-field__label', `直接选用本机柏宝绘画师串 (${bbiArtistList.length})`)
        );
        const refSel = doc.createElement('select');
        refSel.className = 'st-cp-cam-select';
        const blankOpt = doc.createElement('option');
        blankOpt.value = '';
        blankOpt.textContent = bbiArtistList.length > 0 ? '— 请选择柏宝绘画师串 —' : '（当前未读取到柏宝绘画师串，请先刷新或改用自定义）';
        refSel.appendChild(blankOpt);
        for (const ap of bbiArtistList) {
          const o = doc.createElement('option');
          o.value = ap.id;
          o.textContent = ap.name;
          if (ap.id === d.baibaiArtistId) o.selected = true;
          refSel.appendChild(o);
        }
        refSel.addEventListener('change', () => {
          d.baibaiArtistId = refSel.value;
          const hit = bbiArtistList.find((a) => a.id === refSel.value);
          if (hit) {
            d.baibaiArtistSnapshot = {
              name: hit.name,
              prompt: hit.prompt,
              quality: hit.quality || '',
              negative: hit.negative || '',
            };
          }
          rerender();
        });
        refField.appendChild(refSel);
        form.appendChild(refField);

        const resolvedPreview = resolvePlanArtistTerms(d, bbiArtists);
        if (resolvedPreview.prompt) {
          form.appendChild(
            makeEl(
              doc,
              'div',
              'st-cp-cam-preset__code',
              `实时词串预览：${resolvedPreview.prompt.slice(0, 180)}`
            )
          );
        }
      } else if (d.artistMode === 'custom') {
        if (cameraConfig.customArtistPresets.length > 0) {
          const qfField = makeEl(doc, 'label', 'st-cp-cam-field');
          qfField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '从已有自定义画师串一键填入（可选）'));
          const qfSel = doc.createElement('select');
          qfSel.className = 'st-cp-cam-select';
          const qfBlank = doc.createElement('option');
          qfBlank.value = '';
          qfBlank.textContent = '— 选择已有词串填入下方 —';
          qfSel.appendChild(qfBlank);
          for (const cp of cameraConfig.customArtistPresets) {
            const o = doc.createElement('option');
            o.value = cp.id;
            o.textContent = cp.name;
            qfSel.appendChild(o);
          }
          qfSel.addEventListener('change', () => {
            const hit = cameraConfig.customArtistPresets.find((x) => x.id === qfSel.value);
            if (hit) {
              d.customArtistPrompt = hit.prompt || '';
              d.customQuality = hit.quality || '';
              d.customNegative = hit.negative || '';
              rerender();
            }
          });
          qfField.appendChild(qfSel);
          form.appendChild(qfField);
        }

        const cPrompt = doc.createElement('textarea');
        cPrompt.rows = 2;
        cPrompt.className = 'st-cp-cam-input';
        cPrompt.placeholder = '自定义画师串正向 Prefix（英文逗号分隔）';
        cPrompt.value = d.customArtistPrompt || '';
        cPrompt.addEventListener('input', () => { d.customArtistPrompt = cPrompt.value; });
        form.appendChild(cPrompt);

        const cQual = doc.createElement('input');
        cQual.type = 'text';
        cQual.className = 'st-cp-cam-input';
        cQual.placeholder = '自定义质量词（留空则自动使用当前 NAI 模型官方质量词）';
        cQual.value = d.customQuality || '';
        cQual.addEventListener('input', () => { d.customQuality = cQual.value; });
        form.appendChild(cQual);

        const cNeg = doc.createElement('input');
        cNeg.type = 'text';
        cNeg.className = 'st-cp-cam-input';
        cNeg.placeholder = '补充负面词 Negative（可选，自动拼接官方 Heavy UC）';
        cNeg.value = d.customNegative || '';
        cNeg.addEventListener('input', () => { d.customNegative = cNeg.value; });
        form.appendChild(cNeg);
      }

      // Sampler & Noise Schedule
      const sampGrid = makeEl(doc, 'div', 'st-cp-cam-grid2');
      const sampField = makeEl(doc, 'label', 'st-cp-cam-field');
      sampField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '采样器 (Sampler)'));
      const sampSel = doc.createElement('select');
      sampSel.className = 'st-cp-cam-select';
      sampSel.disabled = isV5Medium;
      for (const s of NAI_DIRECT_SAMPLERS) {
        const o = doc.createElement('option');
        o.value = s;
        o.textContent = s;
        if (s === (isV5Medium ? 'k_euler_ancestral' : d.sampler)) o.selected = true;
        sampSel.appendChild(o);
      }
      sampSel.addEventListener('change', () => { d.sampler = sampSel.value; });
      sampField.appendChild(sampSel);
      sampGrid.appendChild(sampField);

      const noiseField = makeEl(doc, 'label', 'st-cp-cam-field');
      noiseField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '噪声调度 (Noise)'));
      const noiseSel = doc.createElement('select');
      noiseSel.className = 'st-cp-cam-select';
      for (const n of NAI_DIRECT_NOISE_SCHEDULES) {
        const o = doc.createElement('option');
        o.value = n;
        o.textContent = n;
        if (n === d.noiseSchedule) o.selected = true;
        noiseSel.appendChild(o);
      }
      noiseSel.addEventListener('change', () => { d.noiseSchedule = noiseSel.value; });
      noiseField.appendChild(noiseSel);
      sampGrid.appendChild(noiseField);
      form.appendChild(sampGrid);

      // Steps / Scale / CFG Rescale
      const numGrid = makeEl(doc, 'div', 'st-cp-cam-grid3');
      const addNumInput = (labelText, val, min, max, step, disabled, onChange) => {
        const f = makeEl(doc, 'label', 'st-cp-cam-field');
        f.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', labelText));
        const inp = doc.createElement('input');
        inp.type = 'number';
        inp.min = String(min);
        inp.max = String(max);
        inp.step = String(step);
        inp.disabled = Boolean(disabled);
        inp.className = 'st-cp-cam-input';
        inp.value = String(val);
        inp.addEventListener('input', () => onChange(inp.value));
        f.appendChild(inp);
        numGrid.appendChild(f);
      };
      addNumInput('步数 (1-50)', isV5Medium ? 14 : d.steps, 1, 50, 1, isV5Medium, (v) => { d.steps = Number(v); });
      addNumInput('CFG Scale', d.scale, 1, 10, 0.5, false, (v) => { d.scale = Number(v); });
      addNumInput('CFG Rescale', isV5Medium ? 0 : d.cfgRescale, 0, 1, 0.05, isV5Medium, (v) => { d.cfgRescale = Number(v); });
      form.appendChild(numGrid);

      // Variety Boost Toggle
      const varRow = makeEl(doc, 'label', 'st-cp-cam-checkrow');
      const varChk = doc.createElement('input');
      varChk.type = 'checkbox';
      varChk.checked = Boolean(d.varietyBoost);
      varChk.addEventListener('change', () => { d.varietyBoost = varChk.checked; });
      varRow.appendChild(varChk);
      varRow.appendChild(makeEl(doc, 'span', '', '开启多样性增强 (Variety+ / skip_cfg_above_sigma)'));
      form.appendChild(varRow);

      // Three-aspect sizes
      const sizeGrid = makeEl(doc, 'div', 'st-cp-cam-grid3');
      const addSizeInput = (labelText, val, onChange) => {
        const f = makeEl(doc, 'label', 'st-cp-cam-field');
        f.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', labelText));
        const inp = doc.createElement('input');
        inp.type = 'text';
        inp.className = 'st-cp-cam-input';
        inp.value = val;
        inp.addEventListener('input', () => onChange(inp.value));
        f.appendChild(inp);
        sizeGrid.appendChild(f);
      };
      addSizeInput('正方 1:1', d.squareSize || '1024x1024', (v) => { d.squareSize = v; });
      addSizeInput('竖图', d.portraitSize || '832x1216', (v) => { d.portraitSize = v; });
      addSizeInput('横图', d.landscapeSize || '1216x832', (v) => { d.landscapeSize = v; });
      form.appendChild(sizeGrid);

      const fActs = makeEl(doc, 'div', 'st-cp-cam-editor__acts');
      const cancelBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--ghost', '取消');
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', () => {
        local.planEditorOpen = false;
        local.planDraft = null;
        rerender();
      });
      const saveBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--primary', '保存出图方案');
      saveBtn.type = 'button';
      saveBtn.addEventListener('click', () => {
        const name = String(d.name || '').trim();
        if (!name) {
          notify('请填写方案名称', 'info');
          return;
        }
        // Refresh BaiBai snapshot on save if referencing a live BaiBai artist
        if (d.artistMode === 'baibai_ref' && d.baibaiArtistId) {
          const hit = bbiArtistList.find((a) => a.id === d.baibaiArtistId);
          if (hit) {
            d.baibaiArtistSnapshot = {
              name: hit.name,
              prompt: hit.prompt,
              quality: hit.quality || '',
              negative: hit.negative || '',
            };
          }
        }
        const list = cameraConfig.plans.slice();
        if (local.editingPlanId) {
          const idx = list.findIndex((p) => p.id === local.editingPlanId);
          if (idx >= 0) list[idx] = { ...d, id: local.editingPlanId, name };
          else list.push({ ...d, name });
        } else {
          list.push({
            ...d,
            id: `cp_plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name,
          });
        }
        local.planEditorOpen = false;
        local.planDraft = null;
        emit('onUpdateCameraConfig', { plans: list });
        notify(`已保存出图方案「${name}」`, 'success');
      });
      fActs.appendChild(cancelBtn);
      fActs.appendChild(saveBtn);
      form.appendChild(fActs);
      planCard.appendChild(form);
    }

    if (cameraConfig.plans.length === 0) {
      planCard.appendChild(
        makeEl(
          doc,
          'p',
          'st-cp-cam-empty',
          '尚未创建自建出图方案。目前头像与配图均默认跟随本机柏宝绘；点击右上角「新建出图方案」即可配置 NAI 4.5 / V5 直连方案。'
        )
      );
    } else {
      const pList = makeEl(doc, 'div', 'st-cp-cam-presetlist');
      for (const plan of cameraConfig.plans) {
        const ep = cameraConfig.naiEndpoints.find((e) => e.id === plan.endpointId) || cameraConfig.naiEndpoints[0];
        const epHasKey = hasNaiEndpointApiKey(ep?.id || 'nai_official', storage);
        const artistInfo = resolvePlanArtistTerms(plan, bbiArtists);
        const isAvActive = cameraConfig.avatarPlanId === plan.id;
        const isSocActive = cameraConfig.socialPlanId === plan.id;

        const itemEl = makeEl(doc, 'div', 'st-cp-cam-preset');
        const top = makeEl(doc, 'div', 'st-cp-cam-preset__top');
        top.appendChild(makeEl(doc, 'span', 'st-cp-cam-preset__name', plan.name));
        const badges = makeEl(doc, 'div', 'st-cp-cam-subtools');
        badges.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--chat', getModelShortLabel(plan.model)));
        if (!epHasKey) {
          badges.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--warn', '待填密钥'));
        }
        top.appendChild(badges);
        itemEl.appendChild(top);

        const artistLabel = plan.artistMode === 'baibai_ref'
          ? `引用柏宝绘：${artistInfo.name}${artistInfo.usedSnapshot ? '（离线快照）' : ''}`
          : (plan.artistMode === 'custom' ? '自定义画师串' : '不加画师串');
        const paramMeta = plan.model === 'nai-diffusion-5-full-medium'
          ? `14步自动锁定 · CFG ${plan.scale}`
          : `${plan.steps}步 · CFG ${plan.scale} · ${plan.sampler}`;
        itemEl.appendChild(
          makeEl(
            doc,
            'div',
            'st-cp-cam-channel__detail',
            `接入点：${ep?.name || 'NovelAI 官方站'} ｜ ${artistLabel} ｜ ${paramMeta}`
          )
        );
        if (artistInfo.prompt) {
          itemEl.appendChild(makeEl(doc, 'div', 'st-cp-cam-preset__code', artistInfo.prompt.slice(0, 120)));
        }

        const acts = makeEl(doc, 'div', 'st-cp-cam-preset__acts');
        const setAv = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${isAvActive ? ' is-active' : ''}`,
          isAvActive ? '✓ 当前头像方案' : '设为头像方案'
        );
        setAv.type = 'button';
        setAv.addEventListener('click', () => {
          emit('onUpdateCameraConfig', { avatarPlanId: isAvActive ? 'follow_baibai' : plan.id });
        });

        const setSoc = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${isSocActive ? ' is-active' : ''}`,
          isSocActive ? '✓ 当前配图方案' : '设为配图方案'
        );
        setSoc.type = 'button';
        setSoc.addEventListener('click', () => {
          emit('onUpdateCameraConfig', { socialPlanId: isSocActive ? 'follow_baibai' : plan.id });
        });

        const dupBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn', '复制');
        dupBtn.type = 'button';
        dupBtn.addEventListener('click', () => {
          const clone = {
            ...JSON.parse(JSON.stringify(plan)),
            id: `cp_plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name: `${plan.name} 副本`,
          };
          emit('onUpdateCameraConfig', { plans: [...cameraConfig.plans, clone] });
          notify(`已复制方案「${clone.name}」`, 'success');
        });

        const editBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn', '编辑');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => openEditPlanEditor(plan));

        const delBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn st-cp-cam-chipbtn--danger', '删除');
        delBtn.type = 'button';
        delBtn.addEventListener('click', () => {
          const nextPlans = cameraConfig.plans.filter((x) => x.id !== plan.id);
          const patch = { plans: nextPlans };
          if (cameraConfig.avatarPlanId === plan.id) patch.avatarPlanId = 'follow_baibai';
          if (cameraConfig.socialPlanId === plan.id) patch.socialPlanId = 'follow_baibai';
          emit('onUpdateCameraConfig', patch);
        });

        acts.appendChild(setAv);
        acts.appendChild(setSoc);
        acts.appendChild(dupBtn);
        acts.appendChild(editBtn);
        acts.appendChild(delBtn);
        itemEl.appendChild(acts);
        pList.appendChild(itemEl);
      }
      planCard.appendChild(pList);
    }
    wrap.appendChild(planCard);

    // =========================================================================
    // Card 3: NAI 接入点与本机密钥保险箱
    // =========================================================================
    const epCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const epHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    epHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', 'NAI 接入点与本机密钥'));
    const addEpBtn = makeEl(doc, 'button', 'st-cp-cam-mini-btn');
    addEpBtn.type = 'button';
    addEpBtn.appendChild(createSvgIcon(doc, 'plus', 12, 2));
    addEpBtn.appendChild(makeEl(doc, 'span', '', '添加反代'));
    addEpBtn.addEventListener('click', () => {
      local.epEditorOpen = true;
      local.editingEpId = '';
      local.epDraftName = '';
      local.epDraftUrl = '';
      rerender();
    });
    epHead.appendChild(addEpBtn);
    epCard.appendChild(epHead);

    epCard.appendChild(
      makeEl(
        doc,
        'div',
        'st-cp-cam-notice',
        '安全隔离：所有 API Key 仅保存在本机浏览器本地，永不写入酒馆设置、聊天存档、导出备份或提示词透视记录。'
      )
    );

    if (local.epEditorOpen) {
      const epForm = makeEl(doc, 'div', 'st-cp-cam-editor');
      const nInp = doc.createElement('input');
      nInp.type = 'text';
      nInp.className = 'st-cp-cam-input';
      nInp.placeholder = '接入点名称（如：自建反代站）';
      nInp.value = local.epDraftName;
      nInp.addEventListener('input', () => { local.epDraftName = nInp.value; });
      epForm.appendChild(nInp);

      const uInp = doc.createElement('input');
      uInp.type = 'url';
      uInp.className = 'st-cp-cam-input';
      uInp.placeholder = '接口根地址（如：https://nai-proxy.example.com）';
      uInp.value = local.epDraftUrl;
      uInp.addEventListener('input', () => { local.epDraftUrl = uInp.value; });
      epForm.appendChild(uInp);

      const efActs = makeEl(doc, 'div', 'st-cp-cam-editor__acts');
      const efCancel = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--ghost', '取消');
      efCancel.type = 'button';
      efCancel.addEventListener('click', () => {
        local.epEditorOpen = false;
        rerender();
      });
      const efSave = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--primary', '保存接入点');
      efSave.type = 'button';
      efSave.addEventListener('click', () => {
        const cleanUrl = sanitizeNaiEndpointUrl(local.epDraftUrl);
        if (!cleanUrl) {
          notify('请输入合法的 https:// 或 http:// 接入点地址', 'error');
          return;
        }
        const cleanName = String(local.epDraftName || '').trim() || '自定义 NAI 反代';
        const list = cameraConfig.naiEndpoints.slice();
        if (local.editingEpId) {
          const idx = list.findIndex((e) => e.id === local.editingEpId);
          if (idx >= 0) list[idx] = { ...list[idx], name: cleanName, url: cleanUrl };
        } else {
          list.push({
            id: `nai_ep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name: cleanName,
            url: cleanUrl,
            isOfficial: false,
          });
        }
        local.epEditorOpen = false;
        emit('onUpdateCameraConfig', { naiEndpoints: list });
        notify(`已保存接入点「${cleanName}」`, 'success');
      });
      efActs.appendChild(efCancel);
      efActs.appendChild(efSave);
      epForm.appendChild(efActs);
      epCard.appendChild(epForm);
    }

    const epList = makeEl(doc, 'div', 'st-cp-cam-presetlist');
    for (const ep of cameraConfig.naiEndpoints) {
      const hasKey = hasNaiEndpointApiKey(ep.id, storage);
      const box = makeEl(doc, 'div', 'st-cp-cam-preset');
      const top = makeEl(doc, 'div', 'st-cp-cam-preset__top');
      top.appendChild(makeEl(doc, 'span', 'st-cp-cam-preset__name', ep.name));
      top.appendChild(
        makeEl(
          doc,
          'span',
          `st-cp-cam-tag ${hasKey ? 'st-cp-cam-tag--bbi' : 'st-cp-cam-tag--unreg'}`,
          hasKey ? '已存本机密钥' : '未填密钥'
        )
      );
      box.appendChild(top);
      box.appendChild(makeEl(doc, 'div', 'st-cp-cam-preset__code', ep.url));

      const keyRow = makeEl(doc, 'div', 'st-cp-cam-keyrow');
      const keyInp = doc.createElement('input');
      keyInp.type = 'password';
      keyInp.autocomplete = 'off';
      keyInp.className = 'st-cp-cam-input';
      keyInp.placeholder = hasKey ? '••••••••（输入新密钥可覆盖保存）' : '粘贴 NovelAI API Key (pst-...)';
      keyInp.value = local.keyInputs[ep.id] || '';
      keyInp.addEventListener('input', () => {
        local.keyInputs[ep.id] = keyInp.value;
      });
      keyRow.appendChild(keyInp);

      const saveKeyBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn is-active', '保存密钥');
      saveKeyBtn.type = 'button';
      saveKeyBtn.addEventListener('click', () => {
        const val = String(local.keyInputs[ep.id] || '').trim();
        if (!val) {
          notify('请先粘贴 API Key', 'info');
          return;
        }
        const ok = setNaiEndpointApiKey(ep.id, val, storage);
        local.keyInputs[ep.id] = '';
        notify(
          ok ? `「${ep.name}」密钥已保存在本机浏览器 · 永不随存档导出` : '本机浏览器存储不可用，密钥保存失败',
          ok ? 'success' : 'error'
        );
        rerender();
      });
      keyRow.appendChild(saveKeyBtn);

      if (hasKey) {
        const clearKeyBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn st-cp-cam-chipbtn--danger', '清除');
        clearKeyBtn.type = 'button';
        clearKeyBtn.addEventListener('click', () => {
          setNaiEndpointApiKey(ep.id, '', storage);
          local.keyInputs[ep.id] = '';
          notify(`已清除「${ep.name}」的本机密钥`, 'info');
          rerender();
        });
        keyRow.appendChild(clearKeyBtn);
      }
      box.appendChild(keyRow);

      if (!ep.isOfficial) {
        const epActs = makeEl(doc, 'div', 'st-cp-cam-preset__acts');
        const editEp = makeEl(doc, 'button', 'st-cp-cam-chipbtn', '编辑地址');
        editEp.type = 'button';
        editEp.addEventListener('click', () => {
          local.epEditorOpen = true;
          local.editingEpId = ep.id;
          local.epDraftName = ep.name;
          local.epDraftUrl = ep.url;
          rerender();
        });
        const delEp = makeEl(doc, 'button', 'st-cp-cam-chipbtn st-cp-cam-chipbtn--danger', '删除接入点');
        delEp.type = 'button';
        delEp.addEventListener('click', () => {
          setNaiEndpointApiKey(ep.id, '', storage);
          const nextEps = cameraConfig.naiEndpoints.filter((x) => x.id !== ep.id);
          const nextPlans = cameraConfig.plans.map((p) => (
            p.endpointId === ep.id ? { ...p, endpointId: 'nai_official' } : p
          ));
          emit('onUpdateCameraConfig', { naiEndpoints: nextEps, plans: nextPlans });
        });
        epActs.appendChild(editEp);
        epActs.appendChild(delEp);
        box.appendChild(epActs);
      }

      epList.appendChild(box);
    }
    epCard.appendChild(epList);
    wrap.appendChild(epCard);

    // =========================================================================
    // Card 4: 落盘空间策略
    // =========================================================================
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
          ? '以原始无损 PNG 格式落盘至小手机目录，适合收藏原画，单张约 1.5~3 MB。'
          : '默认推荐：保留清晰画质并压缩为 WebP（省约 80% 空间），相册删除可物理真删释放磁盘。'
      )
    );
    wrap.appendChild(compCard);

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
