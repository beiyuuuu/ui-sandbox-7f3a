/**
 * 赛博小手机 (Cyber Phone) · 桌面「相机 (Camera)」子应用（iOS 人像工坊触控精修版）
 *
 * 两大核心页签：
 *   1. `头像工坊`：真实网感人设 / 全员露脸肖像 双模式，取景器镜头状态卡片、快速检索与状态筛选（全部 / 待拍摄 / 已出片）、
 *      一键批量拍摄未设头像角色（含实时进度条与取消）、宽敞易点的双区人物卡片（52px 人像环头像 + 轻点姓名行即可展开「微调」抽屉）、
 *      抽屉内合并「拍摄偏好（含一键灵感词胶囊）」与「固定外貌锚点」双子栏，以及防误触二次确认恢复默认。
 *   2. `生图设置`：iOS 分组卡片式方案路由、底部上拉式（Bottom Sheet）自建 NAI 4.5 / V5 方案编辑器（带加减步进器与原生 iOS 开关）、
 *      接入点密钥显隐切换与防误删二次确认、落盘空间策略。
 *
 * 安全规范：100% 纯 DOM API 构建（零 HTML 字符串注入），所有图片 URL 经白名单校验，API Key 仅存本机浏览器 localStorage。
 */

import {
  NAI_DIRECT_MODELS,
  NAI_DIRECT_SAMPLERS,
  NAI_DIRECT_NOISE_SCHEDULES,
  MAX_VIBES_PER_PLAN,
  DEFAULT_VIBE_STRENGTH,
  DEFAULT_VIBE_INFO_EXTRACTED,
  naiSupportsVibeTransfer,
  getNaiVibeModelKey,
  sanitizePlanVibeItem,
  importNaiVibeFileToVault,
  importReferenceImageDataUrlToVault,
  createPlanVibeFromBaiBai,
  createDefaultCameraConfig,
  createDefaultImagePlan,
  sanitizeCameraConfig,
  sanitizeNaiEndpointUrl,
  sanitizeGeneratedImageUrl,
  toDisplayImageUrl,
  normalizePhotosState,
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

const DIRECTION_QUICK_VIBES = [
  '对镜随手自拍',
  '自然光侧颜抓拍',
  '咖啡馆松弛感',
  '深夜霓虹氛围',
  '萌宠入镜互动',
  '复古胶片颗粒',
];

const ICON_SPECS = {
  back: [['path', { d: 'M15.5 19.5 8 12l7.5-7.5' }]],
  close: [['path', { d: 'M17 7 7 17M7 7l10 10' }]],
  chevronDown: [['path', { d: 'm6.5 9.5 5.5 5.5 5.5-5.5' }]],
  chevronRight: [['path', { d: 'm9.5 6.5 5.5 5.5-5.5 5.5' }]],
  docText: [
    ['path', { d: 'M7 3.8h7.2L18.5 8v11.2a1.6 1.6 0 0 1-1.6 1.6H7a1.6 1.6 0 0 1-1.6-1.6V5.4A1.6 1.6 0 0 1 7 3.8Z' }],
    ['path', { d: 'M14 3.8V8.2h4.4M8.5 12h7M8.5 15.5h5' }],
  ],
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
  sliders: [
    ['path', { d: 'M4 7h10M18 7h2M4 17h4M12 17h8' }],
    ['circle', { cx: '16', cy: '7', r: '2.2' }],
    ['circle', { cx: '10', cy: '17', r: '2.2' }],
  ],
  plus: [['path', { d: 'M12 5v14M5 12h14' }]],
  minus: [['path', { d: 'M5 12h14' }]],
  trash: [
    ['path', { d: 'M4.5 7h15M9.8 11v5.8M14.2 11v5.8M6.5 7l.9 11.8a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9L17.5 7M9.2 7V4.6a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1V7' }],
  ],
  check: [['path', { d: 'm5.5 12.5 4.2 4.2L18.5 7.8' }]],
  spinner: [['path', { d: 'M12 3.2a8.8 8.8 0 1 1-6.2 2.6' }]],
  search: [
    ['circle', { cx: '11', cy: '11', r: '6.8' }],
    ['path', { d: 'm16.2 16.2 4.2 4.2' }],
  ],
  eye: [
    ['path', { d: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z' }],
    ['circle', { cx: '12', cy: '12', r: '2.8' }],
  ],
  eyeOff: [
    ['path', { d: 'M3 3l18 18M10.6 6A9.8 9.8 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a15.8 15.8 0 0 1-3.3 4.2M6.4 6.6A15.2 15.2 0 0 0 2.5 12S6 18.2 12 18.2c1.8 0 3.4-.5 4.8-1.3' }],
  ],
  photo: [
    ['rect', { x: '3.5', y: '5', width: '17', height: '14', rx: '2.5' }],
    ['circle', { cx: '8.5', cy: '10', r: '1.5' }],
    ['path', { d: 'm20.5 15.5-4.8-4.5-6.2 6.2-2.5-2.2-3.5 3.5' }],
  ],
  camera: [
    ['path', { d: 'M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.2-1.8a1.2 1.2 0 0 1 1-.5h2.6a1.2 1.2 0 0 1 1 .5L15.5 6h2A2.5 2.5 0 0 1 20 8.5v8.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17V8.5Z' }],
    ['circle', { cx: '12', cy: '12.5', r: '3.2' }],
  ],
  shutter: [
    ['circle', { cx: '12', cy: '12', r: '8.8' }],
    ['circle', { cx: '12', cy: '12', r: '5.5', fill: 'currentColor', stroke: 'none' }],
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

function readFileAsText(file) {
  if (file && typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== 'function') {
      reject(new Error('当前浏览器不支持读取文件'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('读取文件内容失败'));
    reader.readAsText(file);
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== 'function') {
      reject(new Error('当前浏览器不支持 FileReader'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.readAsDataURL(file);
  });
}

function createCenterCropThumbDataUrl(doc, dataUrl, size = 96) {
  return new Promise((resolve) => {
    if (!doc || typeof doc.createElement !== 'function' || !dataUrl) {
      resolve('');
      return;
    }
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val || '');
    };
    const timer = typeof setTimeout === 'function'
      ? setTimeout(() => finish(''), 4000)
      : null;
    const done = (val) => {
      if (timer) clearTimeout(timer);
      finish(val);
    };

    try {
      const img = doc.createElement('img');
      img.onload = () => {
        try {
          const sw = Number(img.naturalWidth || img.width) || size;
          const sh = Number(img.naturalHeight || img.height) || size;
          const side = Math.max(1, Math.min(sw, sh));
          const sx = Math.max(0, Math.floor((sw - side) / 2));
          const sy = Math.max(0, Math.floor((sh - side) / 2));
          const canvas = doc.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
          if (!ctx || typeof ctx.drawImage !== 'function' || typeof canvas.toDataURL !== 'function') {
            done('');
            return;
          }
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          let thumb = '';
          try {
            thumb = canvas.toDataURL('image/webp', 0.78);
          } catch {
            thumb = '';
          }
          if (!thumb || !thumb.startsWith('data:image/webp')) {
            try {
              const jpg = canvas.toDataURL('image/jpeg', 0.82);
              if (jpg && jpg.startsWith('data:image/')) thumb = jpg;
            } catch {
              // keep fallback thumb
            }
          }
          done(sanitizeGeneratedImageUrl(thumb, { maxDataLen: 64000 }));
        } catch {
          done('');
        }
      };
      img.onerror = () => done('');
      img.src = dataUrl;
    } catch {
      done('');
    }
  });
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
  const selfLowerSet = new Set([userName.toLowerCase(), '我', 'me', 'self']);

  const pushPerson = (entry) => {
    const rawName = String(entry?.name || '').trim();
    if (!rawName || selfLowerSet.has(rawName.toLowerCase())) return;
    const cleanKey = normalizeCustomAvatarKey(entry.key || buildPersonAvatarKey(rawName));
    if (!cleanKey || seenKeys.has(cleanKey)) return;
    seenKeys.add(cleanKey);
    people.push({
      ...entry,
      name: rawName,
      key: cleanKey,
      appearance: resolveAppearanceStatus({ key: cleanKey, name: rawName }),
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

  // 3. 1-on-1 iMessage contacts (excluding group chat containers!) + individual group chat members
  const imContacts = Array.isArray(apps.imessage?.contacts) ? apps.imessage.contacts : [];
  for (const c of imContacts) {
    if (!c || !c.name) continue;
    const isGrp = Boolean(c.isGroup || (Array.isArray(c.members) && c.members.length >= 2));
    if (isGrp) {
      for (const memberName of (Array.isArray(c.members) ? c.members : [])) {
        const mClean = String(memberName || '').trim();
        if (!mClean) continue;
        pushPerson({
          key: buildPersonAvatarKey(mClean),
          name: mClean,
          subtitle: `群聊「${c.name}」成员`,
          isSelf: false,
          altScope: '',
          meta: { name: mClean, note: `群聊「${c.name}」成员` },
        });
      }
      continue;
    }
    pushPerson({
      key: buildPersonAvatarKey(c.name),
      name: c.name,
      subtitle: c.memory?.relationshipStatus ? `私聊 · ${c.memory.relationshipStatus.slice(0, 24)}` : '信息联系人',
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
    studioFilter: 'all', // 'all' | 'unset' | 'set'
    searchQuery: '',
    openDrawers: new Set(), // targetKey
    drawerSubTab: {}, // targetKey -> 'direction' | 'appearance'
    directions: {}, // targetKey -> string
    appearanceDrafts: {}, // targetKey -> { tag, nl }
    previewZoom: null, // { url, name, targetKey, meta, canRerollAvatar }
    activeGenMode: '', // '' | 'reroll' | 'rewrite'
    // Two-tap armed safety confirmations: actionKey -> expiry timestamp
    armedAction: '',
    armedUntil: 0,
    // Plan editor bottom sheet state
    planEditorOpen: false,
    editingPlanId: '',
    planDraft: null,
    // Endpoint editor bottom sheet state
    epEditorOpen: false,
    editingEpId: '',
    epDraftName: '',
    epDraftUrl: '',
    // Per-endpoint temporary API key inputs + visibility toggles
    keyInputs: {},
    keyRevealed: new Set(),
    lastChatKey: '',
    searchComposing: false,
    lastScrollTop: 0,
    lastSheetScrollTop: 0,
  };

  let rootEl = null;
  let lastVm = null;
  let lastCb = null;

  function getDoc() {
    return (typeof host.getDoc === 'function' ? host.getDoc() : null) || globalThis.document;
  }

  function getWin() {
    return (typeof host.getWin === 'function' ? host.getWin() : null) || getDoc()?.defaultView || globalThis;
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

  function isArmed(actionKey) {
    return local.armedAction === actionKey && Date.now() < local.armedUntil;
  }

  function armOrExecute(actionKey, onConfirm) {
    if (isArmed(actionKey)) {
      local.armedAction = '';
      local.armedUntil = 0;
      onConfirm();
      return;
    }
    local.armedAction = actionKey;
    local.armedUntil = Date.now() + 3400;
    rerender();
    const win = getWin();
    if (win && typeof win.setTimeout === 'function') {
      win.setTimeout(() => {
        if (local.armedAction === actionKey && Date.now() >= local.armedUntil) {
          local.armedAction = '';
          rerender();
        }
      }, 3450);
    }
  }

  function togglePersonDrawer(item, preferredSubTab = '') {
    const appInfo = item.appearance || { supportsAppearance: false };
    if (local.openDrawers.has(item.key) && !preferredSubTab) {
      local.openDrawers.delete(item.key);
    } else {
      local.openDrawers.add(item.key);
      if (preferredSubTab) {
        local.drawerSubTab[item.key] = preferredSubTab;
      } else if (!local.drawerSubTab[item.key]) {
        local.drawerSubTab[item.key] = 'direction';
      }
      if (appInfo.supportsAppearance && (!local.appearanceDrafts[item.key] || !local.appearanceDrafts[item.key].dirty)) {
        local.appearanceDrafts[item.key] = {
          tag: appInfo.chatEntry?.tag || '',
          nl: appInfo.chatEntry?.nl || '',
          dirty: false,
        };
      }
    }
    rerender();
  }

  function openNewPlanEditor(cameraConfig, bbiArtists) {
    const firstArtist = Array.isArray(bbiArtists?.artistPresets) && bbiArtists.artistPresets[0]
      ? bbiArtists.artistPresets[0]
      : null;
    local.planEditorOpen = true;
    local.editingPlanId = '';
    local.lastSheetScrollTop = 0;
    const basePlan = createDefaultImagePlan({
      name: `自建方案 ${(cameraConfig.plans || []).length + 1}`,
      endpointId: cameraConfig.naiEndpoints?.[0]?.id || 'nai_official',
      model: 'nai-diffusion-4-5-full',
      artistMode: firstArtist ? 'baibai_ref' : 'custom',
      baibaiArtistId: firstArtist ? firstArtist.id : '',
      baibaiArtistSnapshot: firstArtist
        ? { name: firstArtist.name, prompt: firstArtist.prompt, quality: firstArtist.quality, negative: firstArtist.negative }
        : { name: '', prompt: '', quality: '', negative: '' },
      seed: 0,
    });
    local.planDraft = {
      ...basePlan,
      seed: Number(basePlan?.seed) > 0 ? Math.floor(Number(basePlan.seed)) : 0,
      vibes: Array.isArray(basePlan?.vibes) ? JSON.parse(JSON.stringify(basePlan.vibes)) : [],
      normalizeVibeStrength: basePlan?.normalizeVibeStrength !== false,
    };
    rerender();
  }

  function openEditPlanEditor(plan) {
    local.planEditorOpen = true;
    local.editingPlanId = plan.id;
    local.lastSheetScrollTop = 0;
    const cloned = JSON.parse(JSON.stringify(plan));
    cloned.seed = Number(plan?.seed) > 0 ? Math.floor(Number(plan.seed)) : 0;
    cloned.vibes = Array.isArray(plan?.vibes) ? JSON.parse(JSON.stringify(plan.vibes)) : [];
    cloned.normalizeVibeStrength = plan?.normalizeVibeStrength !== false;
    local.planDraft = cloned;
    rerender();
  }

  function getActiveLensLabel(cameraConfig) {
    if (!cameraConfig.avatarPlanId || cameraConfig.avatarPlanId === 'follow_baibai') {
      return '跟随本机柏宝绘';
    }
    const hit = (cameraConfig.plans || []).find((p) => p.id === cameraConfig.avatarPlanId);
    return hit ? `${hit.name} · ${getModelShortLabel(hit.model)}` : '跟随本机柏宝绘';
  }

  function buildStudioTab(doc, vm, cameraConfig) {
    const wrap = makeEl(doc, 'div', 'st-cp-cam-body');
    const chatAvatars = isObj(vm?.chatState?.avatars) ? vm.chatState.avatars : {};
    const globalAvatars = isObj(vm?.prefs?.customAvatars) ? vm.prefs.customAvatars : {};
    const photosItems = normalizePhotosState(vm?.chatState?.apps?.photos).items;
    const avatarPhotoTargetKeys = new Set(
      photosItems
        .map((p) => String(p?.avatarTargetKey || '').trim())
        .filter(Boolean)
    );
    const task = isObj(vm?.cameraTask) ? vm.cameraTask : {};
    const batchRunning = Boolean(task.batchRunning);
    const activeTargetKey = String(task.activeTargetKey || '');
    const busyAny = Boolean(vm?.isGenerating || batchRunning || activeTargetKey);

    const { myAccounts, people } = collectAvatarTargets(vm);
    const allTargets = [...myAccounts, ...people];
    const unsetTargets = allTargets.filter((t) => !chatAvatars[t.key]);
    const setCount = allTargets.length - unsetTargets.length;
    const hasAnyChatAvatar = Object.keys(chatAvatars).length > 0;

    // 1. iOS Camera Viewfinder Hero Card (Lens Status + Style Mode + Batch Shutter)
    const hero = makeEl(doc, 'section', 'st-cp-cam-hero');

    const lensBar = makeEl(doc, 'div', 'st-cp-cam-hero__top');
    const lensPill = makeEl(doc, 'button', 'st-cp-cam-lenspill');
    lensPill.type = 'button';
    lensPill.title = '点击前往生图设置切换出图方案';
    lensPill.appendChild(makeEl(doc, 'span', 'st-cp-cam-lenspill__dot'));
    lensPill.appendChild(makeEl(doc, 'span', '', `镜头：${getActiveLensLabel(cameraConfig)}`));
    lensPill.addEventListener('click', () => {
      local.tab = 'settings';
      local.lastScrollTop = 0;
      rerender();
    });
    lensBar.appendChild(lensPill);

    lensBar.appendChild(
      makeEl(doc, 'span', 'st-cp-cam-hero__stat', `已出片 ${setCount}/${allTargets.length}`)
    );
    hero.appendChild(lensBar);

    const seg = makeEl(doc, 'div', 'st-cp-cam-seg');
    [
      ['realistic_vibe', '真实网感人设'],
      ['portrait_face', '全员露脸肖像'],
    ].forEach(([modeId, label]) => {
      const active = cameraConfig.avatarStyleMode === modeId;
      const btn = makeEl(
        doc,
        'button',
        `st-cp-cam-seg__btn${active ? ' is-active' : ''}`,
        label
      );
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(active));
      btn.addEventListener('click', () => {
        if (!active) {
          emit('onUpdateCameraConfig', { avatarStyleMode: modeId });
        }
      });
      seg.appendChild(btn);
    });
    hero.appendChild(seg);

    hero.appendChild(
      makeEl(
        doc,
        'p',
        'st-cp-cam-hint',
        cameraConfig.avatarStyleMode === 'portrait_face'
          ? '全员生成 1:1 自然抓拍 / 侧颜 / 生活半身人像，拒绝呆板证件照。'
          : '贴合角色性格与小号属性选图（自拍、局部特写、猫狗萌宠、风景代餐）。'
      )
    );

    const avPresetMeta = isObj(vm?.imagePresets?.avatarStudio)
      ? vm.imagePresets.avatarStudio
      : { badge: '内置 v6', entrySummary: '常驻生效' };
    const presetQuickBtn = makeEl(doc, 'button', 'st-cp-cam-presetbar');
    presetQuickBtn.type = 'button';
    presetQuickBtn.setAttribute('data-cam-action', 'open-preset-avatar');
    presetQuickBtn.title = '快速跳转查看或修改「相机·头像」写词预设';
    const pqLeft = makeEl(doc, 'span', 'st-cp-cam-presetbar__main');
    pqLeft.appendChild(createSvgIcon(doc, 'docText', 14, 1.9, 'st-cp-cam-presetbar__icon'));
    pqLeft.appendChild(
      makeEl(
        doc,
        'span',
        'st-cp-cam-presetbar__label',
        `头像预设：${avPresetMeta.badge} · ${avPresetMeta.entrySummary}`
      )
    );
    presetQuickBtn.appendChild(pqLeft);
    const pqRight = makeEl(doc, 'span', 'st-cp-cam-presetbar__trail');
    pqRight.appendChild(makeEl(doc, 'span', '', '查看 / 修改'));
    pqRight.appendChild(createSvgIcon(doc, 'chevronRight', 13, 2.1));
    presetQuickBtn.appendChild(pqRight);
    presetQuickBtn.addEventListener('click', () => emit('onOpenImagePreset', 'avatar_studio'));
    hero.appendChild(presetQuickBtn);

    // Batch Shutter Action Area
    if (batchRunning) {
      const done = Math.max(0, Number(task.batchDone) || 0);
      const total = Math.max(1, Number(task.batchTotal) || 1);
      const pct = Math.min(100, Math.round((done / total) * 100));
      const progBox = makeEl(doc, 'div', 'st-cp-cam-progress');
      const progRow = makeEl(doc, 'div', 'st-cp-cam-progress__row');
      progRow.appendChild(createSvgIcon(doc, 'spinner', 16, 2, 'st-cp-cam-spin'));
      progRow.appendChild(
        makeEl(
          doc,
          'span',
          'st-cp-cam-progress__text',
          task.batchLabel || `正在连拍显影 ${done}/${total}…`
        )
      );
      const cancelBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--danger st-cp-cam-btn--sm', '停止');
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', () => emit('onCancelBatchAvatars'));
      progRow.appendChild(cancelBtn);
      progBox.appendChild(progRow);

      const track = makeEl(doc, 'div', 'st-cp-cam-progress__track');
      const fill = makeEl(doc, 'div', 'st-cp-cam-progress__fill');
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      progBox.appendChild(track);
      hero.appendChild(progBox);
    } else {
      const batchRow = makeEl(doc, 'div', 'st-cp-cam-batch');
      const batchBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--shutter');
      batchBtn.type = 'button';
      batchBtn.disabled = busyAny || unsetTargets.length === 0;
      batchBtn.setAttribute('data-cam-action', 'batch-generate');
      batchBtn.appendChild(createSvgIcon(doc, 'sparkles', 15, 2));
      batchBtn.appendChild(
        makeEl(
          doc,
          'span',
          '',
          unsetTargets.length > 0
            ? `一键拍摄未设头像 (${unsetTargets.length})`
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
      batchRow.appendChild(batchBtn);

      if (hasAnyChatAvatar) {
        const armedResetAll = isArmed('reset_all_avatars');
        const resetAllBtn = makeEl(
          doc,
          'button',
          `st-cp-cam-btn ${armedResetAll ? 'st-cp-cam-btn--danger' : 'st-cp-cam-btn--ghost'}`,
          armedResetAll ? '确认全部重置?' : '重置本卡'
        );
        resetAllBtn.type = 'button';
        resetAllBtn.disabled = busyAny;
        resetAllBtn.title = '清空当前聊天的所有专属头像并恢复默认（相册原图仍保留）';
        resetAllBtn.addEventListener('click', () => {
          armOrExecute('reset_all_avatars', () => emit('onResetAllChatAvatars'));
        });
        batchRow.appendChild(resetAllBtn);
      }
      hero.appendChild(batchRow);
    }
    wrap.appendChild(hero);

    // 2. Quick Filter Pills + Instant Character Search
    const filterWrap = makeEl(doc, 'div', 'st-cp-cam-filterwrap');
    const filterPills = makeEl(doc, 'div', 'st-cp-cam-filterpills');
    [
      ['all', `全部 (${allTargets.length})`],
      ['unset', `待拍摄 (${unsetTargets.length})`],
      ['set', `已出片 (${setCount})`],
    ].forEach(([fid, label]) => {
      const p = makeEl(
        doc,
        'button',
        `st-cp-cam-fpill${local.studioFilter === fid ? ' is-active' : ''}`,
        label
      );
      p.type = 'button';
      p.setAttribute('data-cam-filter', fid);
      p.addEventListener('click', () => {
        if (local.studioFilter !== fid) {
          local.studioFilter = fid;
          rerender();
        }
      });
      filterPills.appendChild(p);
    });
    filterWrap.appendChild(filterPills);

    if (allTargets.length >= 4 || local.searchQuery) {
      const searchBox = makeEl(doc, 'div', 'st-cp-cam-search');
      searchBox.appendChild(createSvgIcon(doc, 'search', 14, 2, 'st-cp-cam-search__icon'));
      const sInp = doc.createElement('input');
      sInp.type = 'text';
      sInp.className = 'st-cp-cam-search__input';
      sInp.placeholder = '搜索角色或账号名…';
      sInp.value = local.searchQuery;
      sInp.setAttribute('data-cam-input-id', 'studio-search');
      sInp.addEventListener('compositionstart', () => {
        local.searchComposing = true;
      });
      sInp.addEventListener('compositionend', () => {
        local.searchComposing = false;
        local.searchQuery = sInp.value;
        rerender();
      });
      sInp.addEventListener('input', (e) => {
        local.searchQuery = sInp.value;
        if (local.searchComposing || e?.isComposing) return;
        rerender();
      });
      searchBox.appendChild(sInp);
      if (local.searchQuery) {
        const clr = makeEl(doc, 'button', 'st-cp-cam-search__clear', '×');
        clr.type = 'button';
        clr.setAttribute('aria-label', '清空搜索');
        clr.addEventListener('click', () => {
          local.searchQuery = '';
          rerender();
        });
        searchBox.appendChild(clr);
      }
      filterWrap.appendChild(searchBox);
    }
    wrap.appendChild(filterWrap);

    const matchesQueryAndFilter = (item) => {
      const hasChat = Boolean(chatAvatars[item.key]);
      if (local.studioFilter === 'unset' && hasChat) return false;
      if (local.studioFilter === 'set' && !hasChat) return false;
      const q = String(local.searchQuery || '').trim().toLowerCase();
      if (!q) return true;
      return (
        String(item.name || '').toLowerCase().includes(q)
        || String(item.subtitle || '').toLowerCase().includes(q)
      );
    };

    const filteredMy = myAccounts.filter(matchesQueryAndFilter);
    const filteredPeople = people.filter(matchesQueryAndFilter);

    if (filteredMy.length === 0 && filteredPeople.length === 0) {
      const emptyBox = makeEl(doc, 'div', 'st-cp-cam-emptycard');
      emptyBox.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-cam-emptycard__text',
          local.searchQuery ? `未找到匹配「${local.searchQuery}」的角色` : '当前筛选条件下没有角色'
        )
      );
      const resetFilterBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn is-active', '显示全部角色');
      resetFilterBtn.type = 'button';
      resetFilterBtn.addEventListener('click', () => {
        local.studioFilter = 'all';
        local.searchQuery = '';
        rerender();
      });
      emptyBox.appendChild(resetFilterBtn);
      wrap.appendChild(emptyBox);
      return wrap;
    }

    const renderGroup = (groupTitle, items) => {
      if (items.length === 0) return;
      const sec = makeEl(doc, 'section', 'st-cp-cam-group');
      sec.appendChild(makeEl(doc, 'div', 'st-cp-cam-group__title', `${groupTitle} · ${items.length}`));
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
        const hasAvatarPhotoRecord = avatarPhotoTargetKeys.has(item.key);
        const canRerollAvatar = hasChatSpecific;
        const hasGlobalFallback = !hasChatSpecific && Boolean(globalAvatars[item.key]);
        const isGeneratingThis = activeTargetKey === item.key;
        const isDrawerOpen = local.openDrawers.has(item.key);
        const appInfo = item.appearance || { supportsAppearance: false };
        const hasCustomDir = Boolean(String(local.directions[item.key] || '').trim());
        const hasManualApp = Boolean(appInfo.chatEntry);

        const row = makeEl(
          doc,
          'div',
          `st-cp-cam-person${canRerollAvatar ? ' has-shot' : ''}${isGeneratingThis ? ' is-busy' : ''}${isDrawerOpen ? ' is-open' : ''}`
        );
        row.setAttribute('data-person-key', item.key);

        const mainLine = makeEl(doc, 'div', 'st-cp-cam-person__main');

        // 1. Portrait Ring Avatar Button
        const thumbBtn = makeEl(
          doc,
          'button',
          `st-cp-cam-avatar${hasChatSpecific ? ' has-chat-avatar' : ''}`
        );
        thumbBtn.type = 'button';
        thumbBtn.setAttribute('aria-label', resolvedUrl ? `查看 ${item.name} 头像大图` : `展开 ${item.name} 拍摄微调`);
        if (resolvedUrl) {
          const img = doc.createElement('img');
          img.src = resolvedUrl;
          img.alt = item.name;
          img.className = 'st-cp-cam-avatar__img';
          thumbBtn.appendChild(img);
          thumbBtn.addEventListener('click', () => {
            local.previewZoom = {
              url: resolvedUrl,
              name: item.name,
              targetKey: item.key,
              meta: item.meta,
              hasChatSpecific,
              canRerollAvatar: hasChatSpecific || hasAvatarPhotoRecord,
            };
            rerender();
          });
        } else {
          thumbBtn.appendChild(
            makeEl(doc, 'span', 'st-cp-cam-avatar__letter', Array.from(String(item.name || '头'))[0] || '头')
          );
          thumbBtn.addEventListener('click', () => togglePersonDrawer(item, 'direction'));
        }
        mainLine.appendChild(thumbBtn);

        // 2. Large Comfortable Tappable Info Block (toggles drawer!)
        const infoBtn = makeEl(doc, 'button', 'st-cp-cam-person__infobtn');
        infoBtn.type = 'button';
        infoBtn.setAttribute('aria-expanded', String(isDrawerOpen));
        infoBtn.addEventListener('click', () => togglePersonDrawer(item));

        const nameLine = makeEl(doc, 'div', 'st-cp-cam-person__nameline');
        nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-person__name', item.name));
        if (!hasChatSpecific && hasGlobalFallback) {
          nameLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag', '全局默认'));
        }
        infoBtn.appendChild(nameLine);

        const metaLine = makeEl(doc, 'div', 'st-cp-cam-person__metaline');
        if (hasChatSpecific) {
          metaLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--chat', '本卡已拍'));
        }
        if (appInfo.supportsAppearance) {
          const dotCls = appInfo.source === 'baibai'
            ? 'is-bbi'
            : (appInfo.source === 'chat' ? 'is-locked' : 'is-auto');
          const anchorText = appInfo.source === 'baibai'
            ? '柏宝绘外貌'
            : (appInfo.source === 'chat' ? '已锁外貌' : '首拍自动建档');
          const statusSpan = makeEl(doc, 'span', `st-cp-cam-anchor ${dotCls}`, anchorText);
          metaLine.appendChild(statusSpan);
        }
        if (item.subtitle) {
          metaLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-person__sub', item.subtitle));
        }
        infoBtn.appendChild(metaLine);
        mainLine.appendChild(infoBtn);

        // 3. Action Zone:
        //    - Unphotographed: single-row `[⚙ 微调] [✨ 拍摄]` on the right of `mainLine`
        //    - Photographed (`canRerollAvatar`): 2-tier Apple layout — `[⚙ 微调]` on `mainLine` top right,
        //      and 2-column `[↻ 重Roll图] [✍️ 重写词]` action strip below `mainLine` aligned under text column.
        const tuneBtn = makeEl(
          doc,
          'button',
          `st-cp-cam-tunebtn${isDrawerOpen ? ' is-open' : ''}${hasCustomDir || hasManualApp ? ' has-custom' : ''}`
        );
        tuneBtn.type = 'button';
        tuneBtn.title = '展开拍摄偏好与外貌锚点';
        tuneBtn.setAttribute('aria-label', `${item.name} 拍摄微调`);
        tuneBtn.setAttribute('data-cam-tune', item.key);
        tuneBtn.appendChild(createSvgIcon(doc, 'sliders', 14, 2));
        tuneBtn.appendChild(makeEl(doc, 'span', '', '微调'));
        tuneBtn.addEventListener('click', () => togglePersonDrawer(item));

        if (canRerollAvatar) {
          mainLine.appendChild(tuneBtn);
          row.appendChild(mainLine);

          const acts = makeEl(doc, 'div', 'st-cp-cam-person__acts is-triple');

          const rerollBtn = makeEl(doc, 'button', 'st-cp-cam-shootbtn is-reroll');
          rerollBtn.type = 'button';
          rerollBtn.disabled = busyAny;
          rerollBtn.title = '保持当前提示词不变，仅重新出图（不消耗 LLM）';
          rerollBtn.setAttribute('data-cam-reroll', item.key);
          if (isGeneratingThis && local.activeGenMode === 'reroll') {
            rerollBtn.appendChild(createSvgIcon(doc, 'spinner', 12, 2.1, 'st-cp-cam-spin'));
            rerollBtn.appendChild(makeEl(doc, 'span', '', '重Roll'));
          } else {
            rerollBtn.appendChild(makeEl(doc, 'span', '', '↻ 重Roll图'));
          }
          rerollBtn.addEventListener('click', () => {
            local.activeGenMode = 'reroll';
            emit('onGenerateAvatar', {
              targetKey: item.key,
              targetMeta: item.meta,
              userDirection: local.directions[item.key] || '',
              styleMode: cameraConfig.avatarStyleMode,
              rerollImageOnly: true,
            });
          });
          acts.appendChild(rerollBtn);

          const rewriteBtn = makeEl(doc, 'button', 'st-cp-cam-shootbtn is-rewrite');
          rewriteBtn.type = 'button';
          rewriteBtn.disabled = busyAny;
          rewriteBtn.title = '重新调用头像预设重写提示词并重拍';
          rewriteBtn.setAttribute('data-cam-shoot', item.key);
          if (isGeneratingThis && local.activeGenMode !== 'reroll') {
            rewriteBtn.appendChild(createSvgIcon(doc, 'spinner', 12, 2.1, 'st-cp-cam-spin'));
            rewriteBtn.appendChild(makeEl(doc, 'span', '', '重写中'));
          } else {
            rewriteBtn.appendChild(makeEl(doc, 'span', '', '✍️ 重写词'));
          }
          rewriteBtn.addEventListener('click', () => {
            local.activeGenMode = 'rewrite';
            emit('onGenerateAvatar', {
              targetKey: item.key,
              targetMeta: item.meta,
              userDirection: local.directions[item.key] || '',
              styleMode: cameraConfig.avatarStyleMode,
              rerollImageOnly: false,
            });
          });
          acts.appendChild(rewriteBtn);

          row.appendChild(acts);
        } else {
          const acts = makeEl(doc, 'div', 'st-cp-cam-person__acts');
          acts.appendChild(tuneBtn);

          const shootBtn = makeEl(doc, 'button', 'st-cp-cam-shootbtn is-fresh');
          shootBtn.type = 'button';
          shootBtn.disabled = busyAny;
          shootBtn.title = '调用头像预设生成提示词并拍摄头像';
          shootBtn.setAttribute('data-cam-shoot', item.key);
          if (isGeneratingThis) {
            shootBtn.appendChild(createSvgIcon(doc, 'spinner', 14, 2.1, 'st-cp-cam-spin'));
            shootBtn.appendChild(makeEl(doc, 'span', '', '显影中'));
          } else {
            shootBtn.appendChild(createSvgIcon(doc, 'sparkles', 14, 2.1));
            shootBtn.appendChild(makeEl(doc, 'span', '', '拍摄'));
          }
          shootBtn.addEventListener('click', () => {
            local.activeGenMode = 'rewrite';
            emit('onGenerateAvatar', {
              targetKey: item.key,
              targetMeta: item.meta,
              userDirection: local.directions[item.key] || '',
              styleMode: cameraConfig.avatarStyleMode,
              rerollImageOnly: false,
            });
          });
          acts.appendChild(shootBtn);

          mainLine.appendChild(acts);
          row.appendChild(mainLine);
        }

        // 4. Unified Spacious Tuning Drawer (`拍摄偏好` | `固定外貌锚点`)
        if (isDrawerOpen) {
          const drawer = makeEl(doc, 'div', 'st-cp-cam-drawer');
          const activeSub = appInfo.supportsAppearance
            ? (local.drawerSubTab[item.key] || 'direction')
            : 'direction';

          if (appInfo.supportsAppearance) {
            const subSeg = makeEl(doc, 'div', 'st-cp-cam-seg st-cp-cam-seg--drawer');
            [
              ['direction', hasCustomDir ? '拍摄偏好 · 已填' : '拍摄偏好'],
              ['appearance', appInfo.source === 'baibai' ? '外貌锚点 · 柏宝绘' : (hasManualApp ? '外貌锚点 · 已锁' : '外貌锚点')],
            ].forEach(([sid, sLabel]) => {
              const sb = makeEl(
                doc,
                'button',
                `st-cp-cam-seg__btn${activeSub === sid ? ' is-active' : ''}`,
                sLabel
              );
              sb.type = 'button';
              sb.setAttribute('data-cam-subtab', `${item.key}:${sid}`);
              sb.addEventListener('click', () => {
                local.drawerSubTab[item.key] = sid;
                if (sid === 'appearance' && !local.appearanceDrafts[item.key]) {
                  local.appearanceDrafts[item.key] = {
                    tag: appInfo.chatEntry?.tag || '',
                    nl: appInfo.chatEntry?.nl || '',
                  };
                }
                rerender();
              });
              subSeg.appendChild(sb);
            });
            drawer.appendChild(subSeg);
          }

          if (activeSub === 'direction') {
            const dirBox = makeEl(doc, 'div', 'st-cp-cam-drawer__pane');
            const inpWrap = makeEl(doc, 'div', 'st-cp-cam-inputwrap');
            const inp = doc.createElement('input');
            inp.type = 'text';
            inp.className = 'st-cp-cam-input';
            inp.placeholder = '想拍什么感觉？（如：抱着橘猫对镜自拍 / 暗调侧颜）';
            inp.value = local.directions[item.key] || '';
            inp.setAttribute('data-cam-input-id', `dir:${item.key}`);
            inp.addEventListener('input', () => {
              local.directions[item.key] = inp.value;
            });
            inpWrap.appendChild(inp);

            if (local.directions[item.key]) {
              const clrDir = makeEl(doc, 'button', 'st-cp-cam-inputwrap__clear', '清空');
              clrDir.type = 'button';
              clrDir.addEventListener('click', () => {
                local.directions[item.key] = '';
                rerender();
              });
              inpWrap.appendChild(clrDir);
            }
            dirBox.appendChild(inpWrap);

            // One-tap inspiration vibe pills
            const vibeRow = makeEl(doc, 'div', 'st-cp-cam-vibes');
            for (const vibe of DIRECTION_QUICK_VIBES) {
              const curText = String(local.directions[item.key] || '');
              const picked = curText.includes(vibe);
              const vBtn = makeEl(
                doc,
                'button',
                `st-cp-cam-vibepill${picked ? ' is-active' : ''}`,
                picked ? `✓ ${vibe}` : `+ ${vibe}`
              );
              vBtn.type = 'button';
              vBtn.addEventListener('click', () => {
                const cur = String(local.directions[item.key] || '').trim();
                if (cur.includes(vibe)) {
                  local.directions[item.key] = cur
                    .replace(vibe, '')
                    .replace(/[，,、\s]{2,}/g, '，')
                    .replace(/^[，,、\s]+|[，,、\s]+$/g, '');
                } else {
                  local.directions[item.key] = cur ? `${cur}，${vibe}` : vibe;
                }
                rerender();
              });
              vibeRow.appendChild(vBtn);
            }
            dirBox.appendChild(vibeRow);

            dirBox.appendChild(
              makeEl(
                doc,
                'div',
                'st-cp-cam-drawer__note',
                canRerollAvatar
                  ? (hasCustomDir
                      ? '已填拍摄偏好：点击「✍️ 重写词」将按此要求调用头像预设重写提示词并重拍；「↻ 重Roll图」仅沿用原词刷图。'
                      : '补充偏好后点「✍️ 重写词」可按新要求重写构图；仅换随机种子刷图请点「↻ 重Roll图」（省 LLM）。')
                  : '填写或点选上方偏好后，点击拍摄将交由头像预设生成专属构图提示词。'
              )
            );

            const dirFoot = makeEl(doc, 'div', 'st-cp-cam-drawer__foot');
            if (hasChatSpecific) {
              const resetKey = `reset_av:${item.key}`;
              const armed = isArmed(resetKey);
              const resetBtn = makeEl(
                doc,
                'button',
                `st-cp-cam-btn st-cp-cam-btn--sm ${armed ? 'st-cp-cam-btn--danger' : 'st-cp-cam-btn--ghost'}`,
                armed ? '再次点击确认恢复默认' : '恢复默认字母头像'
              );
              resetBtn.type = 'button';
              resetBtn.disabled = busyAny;
              resetBtn.setAttribute('data-cam-reset', item.key);
              resetBtn.addEventListener('click', () => {
                armOrExecute(resetKey, () => emit('onResetChatAvatar', { targetKey: item.key }));
              });
              dirFoot.appendChild(resetBtn);
            }

            if (canRerollAvatar) {
              const drawerRerollBtn = makeEl(
                doc,
                'button',
                'st-cp-cam-btn st-cp-cam-btn--reroll st-cp-cam-btn--sm',
                '↻ 重Roll图'
              );
              drawerRerollBtn.type = 'button';
              drawerRerollBtn.disabled = busyAny;
              drawerRerollBtn.title = '保持当前提示词不变，仅重新出图（不消耗 LLM）';
              drawerRerollBtn.addEventListener('click', () => {
                local.activeGenMode = 'reroll';
                emit('onGenerateAvatar', {
                  targetKey: item.key,
                  targetMeta: item.meta,
                  userDirection: local.directions[item.key] || '',
                  styleMode: cameraConfig.avatarStyleMode,
                  rerollImageOnly: true,
                });
              });
              dirFoot.appendChild(drawerRerollBtn);
            }

            const shootNowBtn = makeEl(
              doc,
              'button',
              'st-cp-cam-btn st-cp-cam-btn--primary st-cp-cam-btn--sm',
              canRerollAvatar
                ? (hasCustomDir ? '✍️ 按偏好重写词' : '✍️ 重写提示词')
                : (hasCustomDir ? '✨ 按此偏好立即拍摄' : '✨ 立即拍摄头像')
            );
            shootNowBtn.type = 'button';
            shootNowBtn.disabled = busyAny;
            shootNowBtn.title = canRerollAvatar
              ? '重新调用头像预设重写提示词并重拍'
              : '调用头像预设生成提示词并拍摄头像';
            shootNowBtn.addEventListener('click', () => {
              local.activeGenMode = 'rewrite';
              emit('onGenerateAvatar', {
                targetKey: item.key,
                targetMeta: item.meta,
                userDirection: local.directions[item.key] || '',
                styleMode: cameraConfig.avatarStyleMode,
                rerollImageOnly: false,
              });
            });
            dirFoot.appendChild(shootNowBtn);
            dirBox.appendChild(dirFoot);
            drawer.appendChild(dirBox);
          } else {
            const prevDraft = local.appearanceDrafts[item.key];
            const draft = prevDraft && prevDraft.dirty
              ? prevDraft
              : {
                  tag: appInfo.chatEntry?.tag || '',
                  nl: appInfo.chatEntry?.nl || '',
                  dirty: false,
                };
            local.appearanceDrafts[item.key] = draft;

            const appBox = makeEl(doc, 'div', 'st-cp-cam-drawer__pane');
            if (appInfo.baibaiEntry) {
              appBox.appendChild(
                makeEl(
                  doc,
                  'div',
                  'st-cp-cam-appbox__bbi',
                  `已联动柏宝绘角色库（${appInfo.baibaiEntry.name}）：${appInfo.baibaiEntry.tag || appInfo.baibaiEntry.nl || '已建档'}`
                )
              );
            }

            appBox.appendChild(
              makeEl(
                doc,
                'div',
                'st-cp-cam-field__label',
                appInfo.chatEntry
                  ? `本聊天专属外貌锚点（${appInfo.chatEntry.source === 'manual' ? '手动锁定' : '首拍自动建档'}）`
                  : '本聊天专属外貌锚点（留空则首次拍摄时自动提炼锁定）'
              )
            );

            const tagArea = doc.createElement('textarea');
            tagArea.rows = 2;
            tagArea.className = 'st-cp-cam-input st-cp-cam-textarea';
            tagArea.placeholder = '英文基础外貌 Tag（如：1girl, long wavy dark brown hair, amber eyes）';
            tagArea.value = draft.tag;
            tagArea.setAttribute('data-cam-input-id', `apptag:${item.key}`);
            tagArea.addEventListener('input', () => {
              draft.tag = tagArea.value;
              draft.dirty = true;
            });
            appBox.appendChild(tagArea);

            const nlInput = doc.createElement('input');
            nlInput.type = 'text';
            nlInput.className = 'st-cp-cam-input';
            nlInput.placeholder = '英文自然语言外貌描述（可选，适配 NAI 4.5 / V5）';
            nlInput.value = draft.nl;
            nlInput.setAttribute('data-cam-input-id', `appnl:${item.key}`);
            nlInput.addEventListener('input', () => {
              draft.nl = nlInput.value;
              draft.dirty = true;
            });
            appBox.appendChild(nlInput);

            const appFoot = makeEl(doc, 'div', 'st-cp-cam-drawer__foot');
            if (appInfo.chatEntry) {
              const clrKey = `clr_app:${item.key}`;
              const armedClr = isArmed(clrKey);
              const clearBtn = makeEl(
                doc,
                'button',
                `st-cp-cam-btn st-cp-cam-btn--sm ${armedClr ? 'st-cp-cam-btn--danger' : 'st-cp-cam-btn--ghost'}`,
                armedClr ? '确认清空锚点?' : '清空锚点'
              );
              clearBtn.type = 'button';
              clearBtn.addEventListener('click', () => {
                armOrExecute(clrKey, () => {
                  local.appearanceDrafts[item.key] = { tag: '', nl: '', dirty: false };
                  emit('onDeleteChatAppearance', {
                    key: appInfo.appearanceKey,
                    name: item.name,
                  });
                });
              });
              appFoot.appendChild(clearBtn);
            }

            const saveAppBtn = makeEl(
              doc,
              'button',
              'st-cp-cam-btn st-cp-cam-btn--primary st-cp-cam-btn--sm',
              '保存并锁定外貌'
            );
            saveAppBtn.type = 'button';
            saveAppBtn.setAttribute('data-cam-save-app', item.key);
            saveAppBtn.addEventListener('click', () => {
              const cleanTag = String(draft.tag || '').trim();
              const cleanNl = String(draft.nl || '').trim();
              draft.dirty = false;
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
            appFoot.appendChild(saveAppBtn);
            appBox.appendChild(appFoot);
            drawer.appendChild(appBox);
          }

          row.appendChild(drawer);
        }

        list.appendChild(row);
      }

      sec.appendChild(list);
      wrap.appendChild(sec);
    };

    renderGroup('我的账号', filteredMy);
    renderGroup('角色与通讯录', filteredPeople);

    return wrap;
  }

  function buildPlanRoutingOptions(cameraConfig) {
    const opts = [
      { value: 'follow_baibai', label: '跟随本机柏宝绘（默认）' },
    ];
    for (const plan of (Array.isArray(cameraConfig.plans) ? cameraConfig.plans : [])) {
      opts.push({
        value: plan.id,
        label: `[自建] ${plan.name} · ${getModelShortLabel(plan.model)}`,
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

    // Card 0: 生图写词预设快捷入口（第一棒 LLM 预设：相机·头像 + 配图·生图）
    const avPresetMeta = isObj(vm?.imagePresets?.avatarStudio)
      ? vm.imagePresets.avatarStudio
      : { name: '相机·头像预设', badge: '内置 v6', entrySummary: '常驻生效' };
    const mediaPresetMeta = isObj(vm?.imagePresets?.mediaTagger)
      ? vm.imagePresets.mediaTagger
      : { name: '配图·生图预设', badge: '内置 v6', entrySummary: '常驻生效' };
    const livePresetMeta = isObj(vm?.imagePresets?.liveStream)
      ? vm.imagePresets.liveStream
      : { name: 'TikTok 直播预设', badge: '内置 v6', entrySummary: '可在直播间···开关同步生图' };

    const promptPresetCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const ppHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    ppHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', '生图写词预设'));
    ppHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--chat', '第一棒提示词'));
    promptPresetCard.appendChild(ppHead);
    promptPresetCard.appendChild(
      makeEl(
        doc,
        'p',
        'st-cp-cam-hint',
        '控制大模型如何提炼角色外貌锚点与英文画面词；点击即可直接展开查看、修改条目或切换内置版本。'
      )
    );

    const ppList = makeEl(doc, 'div', 'st-cp-cam-presetlinks');
    [
      ['avatar_studio', '相机·头像预设', avPresetMeta, 'open-preset-avatar-settings'],
      ['media_tagger', '配图·生图预设', mediaPresetMeta, 'open-preset-media-settings'],
      ['live', '直播续写生图预设', livePresetMeta, 'open-preset-live-settings'],
    ].forEach(([scopeId, rowTitle, meta, actionAttr]) => {
      const linkBtn = makeEl(doc, 'button', 'st-cp-cam-presetlink');
      linkBtn.type = 'button';
      linkBtn.setAttribute('data-cam-action', actionAttr);
      const left = makeEl(doc, 'div', 'st-cp-cam-presetlink__info');
      const titleLine = makeEl(doc, 'div', 'st-cp-cam-presetlink__titleline');
      titleLine.appendChild(createSvgIcon(doc, 'docText', 15, 1.9, 'st-cp-cam-presetbar__icon'));
      titleLine.appendChild(makeEl(doc, 'span', 'st-cp-cam-presetlink__title', rowTitle));
      left.appendChild(titleLine);
      left.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-cam-presetlink__sub',
          `${meta.badge} · ${meta.entrySummary}`
        )
      );
      linkBtn.appendChild(left);
      const trail = makeEl(doc, 'span', 'st-cp-cam-presetbar__trail');
      trail.appendChild(makeEl(doc, 'span', '', '查看 / 修改'));
      trail.appendChild(createSvgIcon(doc, 'chevronRight', 14, 2.1));
      linkBtn.appendChild(trail);
      linkBtn.addEventListener('click', () => emit('onOpenImagePreset', scopeId));
      ppList.appendChild(linkBtn);
    });
    promptPresetCard.appendChild(ppList);
    wrap.appendChild(promptPresetCard);

    // Card 1: 出图方案路由
    const routeCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const routeHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    routeHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', '出图方案路由'));
    const refreshBtn = makeEl(doc, 'button', 'st-cp-cam-pillbtn');
    refreshBtn.type = 'button';
    refreshBtn.appendChild(createSvgIcon(doc, 'refresh', 13, 2));
    refreshBtn.appendChild(makeEl(doc, 'span', '', '刷新柏宝绘'));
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

    addPlanSlotSelect('头像拍摄方案', cameraConfig.avatarPlanId, 'avatarPlanId');
    addPlanSlotSelect('社交与私聊配图方案', cameraConfig.socialPlanId, 'socialPlanId');
    addPlanSlotSelect('直播间画面方案', cameraConfig.livePlanId, 'livePlanId');

    const bbiOnline = Boolean(bbi.available && bbi.configured !== false);
    const bbiBar = makeEl(doc, 'div', `st-cp-cam-statusline${bbiOnline ? ' is-on' : ''}`);
    const bbiTop = makeEl(doc, 'div', 'st-cp-cam-channel__top');
    bbiTop.appendChild(makeEl(doc, 'span', `st-cp-cam-dot ${bbiOnline ? 'is-on' : 'is-off'}`));
    bbiTop.appendChild(
      makeEl(
        doc,
        'span',
        'st-cp-cam-channel__name',
        bbiOnline ? '本机柏宝绘已就绪' : '未检测到本机柏宝绘（可使用下方自建 NAI 方案）'
      )
    );
    bbiBar.appendChild(bbiTop);
    const bbiSubText = bbiOnline
      ? [
          `后端：${bbi.backend || 'NAI'}${bbi.model ? ` · ${bbi.model}` : ''}`,
          bbiArtists.activeArtistName ? `画师串：${bbiArtists.activeArtistName}` : '',
          `外貌库 ${charCount} 人 · 画师串 ${bbiArtistList.length} 条`,
        ].filter(Boolean).join(' ｜ ')
      : (bbi.reason || '启用 ST-BaiBai-Image 后可默认跟随出图，或直接引用柏宝绘画师串。');
    bbiBar.appendChild(makeEl(doc, 'div', 'st-cp-cam-channel__detail', bbiSubText));
    routeCard.appendChild(bbiBar);

    if (SHOW_CHATU8_UI) {
      // Reserved for legacy compatibility
    }
    wrap.appendChild(routeCard);

    // Card 2: 小手机自建出图方案库
    const planCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const planHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    planHead.appendChild(
      makeEl(doc, 'span', 'st-cp-cam-card__title', `自建出图方案 (${cameraConfig.plans.length})`)
    );
    const addPlanBtn = makeEl(doc, 'button', 'st-cp-cam-pillbtn st-cp-cam-pillbtn--accent');
    addPlanBtn.type = 'button';
    addPlanBtn.setAttribute('data-cam-action', 'new-plan');
    addPlanBtn.appendChild(createSvgIcon(doc, 'plus', 13, 2.2));
    addPlanBtn.appendChild(makeEl(doc, 'span', '', '新建方案'));
    addPlanBtn.addEventListener('click', () => openNewPlanEditor(cameraConfig, bbiArtists));
    planHead.appendChild(addPlanBtn);
    planCard.appendChild(planHead);

    planCard.appendChild(
      makeEl(
        doc,
        'p',
        'st-cp-cam-hint',
        '支持直连 NovelAI 4.5 / V5（官方站或自定义接入点），可直接引用本机柏宝绘画师串，为头像与配图分别指定画风。'
      )
    );

    if (cameraConfig.plans.length === 0) {
      planCard.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-cam-emptybox',
          '暂未创建自建方案（当前默认跟随本机柏宝绘）。点击右上角「新建方案」即可配置 NAI 4.5 / V5 直连。'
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
        const isLiveActive = cameraConfig.livePlanId === plan.id;

        const itemEl = makeEl(doc, 'div', `st-cp-cam-preset${isAvActive || isSocActive || isLiveActive ? ' is-routed' : ''}`);
        const top = makeEl(doc, 'div', 'st-cp-cam-preset__top');
        top.appendChild(makeEl(doc, 'span', 'st-cp-cam-preset__name', plan.name));
        const badges = makeEl(doc, 'div', 'st-cp-cam-subtools');
        badges.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--chat', getModelShortLabel(plan.model)));
        const enabledVibes = (Array.isArray(plan.vibes) ? plan.vibes : []).filter((v) => v && v.enabled !== false);
        if (enabledVibes.length > 0) {
          const vibeSupported = naiSupportsVibeTransfer(plan.model);
          badges.appendChild(
            makeEl(
              doc,
              'span',
              `st-cp-cam-tag ${vibeSupported ? 'st-cp-cam-tag--vibe' : 'st-cp-cam-tag--unreg'}`,
              vibeSupported ? `Vibe ×${enabledVibes.length}` : `Vibe ×${enabledVibes.length} (V5跳过)`
            )
          );
        }
        if (!epHasKey) {
          badges.appendChild(makeEl(doc, 'span', 'st-cp-cam-tag st-cp-cam-tag--warn', '待填密钥'));
        }
        top.appendChild(badges);
        itemEl.appendChild(top);

        const artistLabel = plan.artistMode === 'baibai_ref'
          ? `引用柏宝绘：${artistInfo.name || '未选'}${artistInfo.usedSnapshot ? '（快照）' : ''}`
          : (plan.artistMode === 'custom' ? '自定义画师串' : '无画师串');
        const paramParts = plan.model === 'nai-diffusion-5-full-medium'
          ? ['14步锁定', `CFG ${plan.scale}`]
          : [`${plan.steps}步`, `CFG ${plan.scale}`, plan.sampler];
        if (Number(plan.cfgRescale) > 0) {
          paramParts.push(`Rescale ${plan.cfgRescale}`);
        }
        if (Number(plan.seed) > 0) {
          paramParts.push(`Seed ${Math.floor(Number(plan.seed))}`);
        }
        const paramMeta = paramParts.join(' · ');
        itemEl.appendChild(
          makeEl(
            doc,
            'div',
            'st-cp-cam-channel__detail',
            `${ep?.name || 'NovelAI 官方站'} ｜ ${artistLabel} ｜ ${paramMeta}`
          )
        );

        const acts = makeEl(doc, 'div', 'st-cp-cam-preset__acts');
        const setAv = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${isAvActive ? ' is-active' : ''}`,
          isAvActive ? '✓ 头像使用中' : '用于头像'
        );
        setAv.type = 'button';
        setAv.addEventListener('click', () => {
          emit('onUpdateCameraConfig', { avatarPlanId: isAvActive ? 'follow_baibai' : plan.id });
        });

        const setSoc = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${isSocActive ? ' is-active' : ''}`,
          isSocActive ? '✓ 配图使用中' : '用于配图'
        );
        setSoc.type = 'button';
        setSoc.addEventListener('click', () => {
          emit('onUpdateCameraConfig', { socialPlanId: isSocActive ? 'follow_baibai' : plan.id });
        });

        const setLive = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn${isLiveActive ? ' is-active' : ''}`,
          isLiveActive ? '✓ 直播使用中' : '用于直播'
        );
        setLive.type = 'button';
        setLive.addEventListener('click', () => {
          emit('onUpdateCameraConfig', { livePlanId: isLiveActive ? 'follow_baibai' : plan.id });
        });

        const editBtn = makeEl(doc, 'button', 'st-cp-cam-chipbtn', '编辑');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => openEditPlanEditor(plan));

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

        const delPlanKey = `del_plan:${plan.id}`;
        const armedDel = isArmed(delPlanKey);
        const delBtn = makeEl(
          doc,
          'button',
          `st-cp-cam-chipbtn st-cp-cam-chipbtn--danger${armedDel ? ' is-armed' : ''}`,
          armedDel ? '确认删除?' : '删除'
        );
        delBtn.type = 'button';
        delBtn.addEventListener('click', () => {
          armOrExecute(delPlanKey, () => {
            const nextPlans = cameraConfig.plans.filter((x) => x.id !== plan.id);
            const patch = { plans: nextPlans };
            if (cameraConfig.avatarPlanId === plan.id) patch.avatarPlanId = 'follow_baibai';
            if (cameraConfig.socialPlanId === plan.id) patch.socialPlanId = 'follow_baibai';
            if (cameraConfig.livePlanId === plan.id) patch.livePlanId = 'follow_baibai';
            emit('onUpdateCameraConfig', patch);
          });
        });

        acts.appendChild(setAv);
        acts.appendChild(setSoc);
        acts.appendChild(setLive);
        acts.appendChild(editBtn);
        acts.appendChild(dupBtn);
        acts.appendChild(delBtn);
        itemEl.appendChild(acts);
        pList.appendChild(itemEl);
      }
      planCard.appendChild(pList);
    }
    wrap.appendChild(planCard);

    // Card 3: NAI 接入点与本机密钥保险箱
    const epCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const epHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    epHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', 'NAI 接入点与本机密钥'));
    const addEpBtn = makeEl(doc, 'button', 'st-cp-cam-pillbtn');
    addEpBtn.type = 'button';
    addEpBtn.setAttribute('data-cam-action', 'new-endpoint');
    addEpBtn.appendChild(createSvgIcon(doc, 'plus', 13, 2.1));
    addEpBtn.appendChild(makeEl(doc, 'span', '', '添加接入点'));
    addEpBtn.addEventListener('click', () => {
      local.epEditorOpen = true;
      local.editingEpId = '';
      local.epDraftName = '';
      local.epDraftUrl = '';
      local.lastSheetScrollTop = 0;
      rerender();
    });
    epHead.appendChild(addEpBtn);
    epCard.appendChild(epHead);

    epCard.appendChild(
      makeEl(
        doc,
        'div',
        'st-cp-cam-notice',
        '本机隔离：所有 API Key 仅存当前浏览器本地，绝不写入酒馆设置、聊天存档、导出备份或提示词记录。'
      )
    );

    const epList = makeEl(doc, 'div', 'st-cp-cam-presetlist');
    for (const ep of cameraConfig.naiEndpoints) {
      const hasKey = hasNaiEndpointApiKey(ep.id, storage);
      const isRevealed = local.keyRevealed.has(ep.id);
      const box = makeEl(doc, 'div', 'st-cp-cam-preset');
      const top = makeEl(doc, 'div', 'st-cp-cam-preset__top');
      top.appendChild(makeEl(doc, 'span', 'st-cp-cam-preset__name', ep.name));
      top.appendChild(
        makeEl(
          doc,
          'span',
          `st-cp-cam-tag ${hasKey ? 'st-cp-cam-tag--bbi' : 'st-cp-cam-tag--unreg'}`,
          hasKey ? '✓ 已存本机密钥' : '未填密钥'
        )
      );
      box.appendChild(top);
      box.appendChild(makeEl(doc, 'div', 'st-cp-cam-preset__code', ep.url));

      const keyRow = makeEl(doc, 'div', 'st-cp-cam-keyrow');
      const keyWrap = makeEl(doc, 'div', 'st-cp-cam-keywrap');
      const keyInp = doc.createElement('input');
      keyInp.type = isRevealed ? 'text' : 'password';
      keyInp.autocomplete = 'off';
      keyInp.className = 'st-cp-cam-input st-cp-cam-keywrap__inp';
      keyInp.placeholder = hasKey ? '••••••••（输入新密钥覆盖）' : '粘贴 NovelAI Key (pst-...)';
      keyInp.value = local.keyInputs[ep.id] || '';
      keyInp.setAttribute('data-cam-input-id', `key:${ep.id}`);
      keyInp.addEventListener('input', () => {
        local.keyInputs[ep.id] = keyInp.value;
      });
      keyWrap.appendChild(keyInp);

      const eyeBtn = makeEl(doc, 'button', 'st-cp-cam-keywrap__eye');
      eyeBtn.type = 'button';
      eyeBtn.setAttribute('aria-label', isRevealed ? '隐藏密钥' : '显示输入的密钥');
      eyeBtn.appendChild(createSvgIcon(doc, isRevealed ? 'eyeOff' : 'eye', 15, 1.9));
      eyeBtn.addEventListener('click', () => {
        if (local.keyRevealed.has(ep.id)) local.keyRevealed.delete(ep.id);
        else local.keyRevealed.add(ep.id);
        rerender();
      });
      keyWrap.appendChild(eyeBtn);
      keyRow.appendChild(keyWrap);

      const saveKeyBtn = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--primary st-cp-cam-btn--sm', '保存');
      saveKeyBtn.type = 'button';
      saveKeyBtn.addEventListener('click', () => {
        const val = String(local.keyInputs[ep.id] || '').trim();
        if (!val) {
          notify('请先粘贴 API Key', 'info');
          return;
        }
        const ok = setNaiEndpointApiKey(ep.id, val, storage);
        local.keyInputs[ep.id] = '';
        local.keyRevealed.delete(ep.id);
        notify(
          ok ? `「${ep.name}」密钥已存入本机浏览器` : '浏览器本地存储不可用，保存失败',
          ok ? 'success' : 'error'
        );
        rerender();
      });
      keyRow.appendChild(saveKeyBtn);
      box.appendChild(keyRow);

      if (hasKey || !ep.isOfficial) {
        const epActs = makeEl(doc, 'div', 'st-cp-cam-preset__acts');
        if (!ep.isOfficial) {
          const editEp = makeEl(doc, 'button', 'st-cp-cam-chipbtn', '编辑地址');
          editEp.type = 'button';
          editEp.addEventListener('click', () => {
            local.epEditorOpen = true;
            local.editingEpId = ep.id;
            local.epDraftName = ep.name;
            local.epDraftUrl = ep.url;
            local.lastSheetScrollTop = 0;
            rerender();
          });
          epActs.appendChild(editEp);
        }
        if (hasKey) {
          const clrKeyId = `clr_key:${ep.id}`;
          const armedKey = isArmed(clrKeyId);
          const clearKeyBtn = makeEl(
            doc,
            'button',
            `st-cp-cam-chipbtn st-cp-cam-chipbtn--danger${armedKey ? ' is-armed' : ''}`,
            armedKey ? '确认清除密钥?' : '清除本机密钥'
          );
          clearKeyBtn.type = 'button';
          clearKeyBtn.addEventListener('click', () => {
            armOrExecute(clrKeyId, () => {
              setNaiEndpointApiKey(ep.id, '', storage);
              local.keyInputs[ep.id] = '';
              notify(`已清除「${ep.name}」的本机密钥`, 'info');
              rerender();
            });
          });
          epActs.appendChild(clearKeyBtn);
        }
        if (!ep.isOfficial) {
          const delEpId = `del_ep:${ep.id}`;
          const armedEp = isArmed(delEpId);
          const delEp = makeEl(
            doc,
            'button',
            `st-cp-cam-chipbtn st-cp-cam-chipbtn--danger${armedEp ? ' is-armed' : ''}`,
            armedEp ? '确认删除接入点?' : '删除接入点'
          );
          delEp.type = 'button';
          delEp.addEventListener('click', () => {
            armOrExecute(delEpId, () => {
              setNaiEndpointApiKey(ep.id, '', storage);
              const nextEps = cameraConfig.naiEndpoints.filter((x) => x.id !== ep.id);
              const nextPlans = cameraConfig.plans.map((p) => (
                p.endpointId === ep.id ? { ...p, endpointId: 'nai_official' } : p
              ));
              emit('onUpdateCameraConfig', { naiEndpoints: nextEps, plans: nextPlans });
            });
          });
          epActs.appendChild(delEp);
        }
        box.appendChild(epActs);
      }

      epList.appendChild(box);
    }
    epCard.appendChild(epList);
    wrap.appendChild(epCard);

    // Card 4: 落盘空间策略
    const compCard = makeEl(doc, 'section', 'st-cp-cam-card');
    const compHead = makeEl(doc, 'div', 'st-cp-cam-card__head');
    compHead.appendChild(makeEl(doc, 'span', 'st-cp-cam-card__title', '照片落盘格式'));
    compCard.appendChild(compHead);

    const compSeg = makeEl(doc, 'div', 'st-cp-cam-seg');
    [
      ['webp_light', '省流高清 (WebP)'],
      ['original_png', '无损原图 (PNG)'],
    ].forEach(([modeId, label]) => {
      const active = cameraConfig.compressionMode === modeId;
      const b = makeEl(
        doc,
        'button',
        `st-cp-cam-seg__btn${active ? ' is-active' : ''}`,
        label
      );
      b.type = 'button';
      b.setAttribute('aria-pressed', String(active));
      b.addEventListener('click', () => {
        if (!active) {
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
          ? '保留无损 PNG 原图（单张约 1.5~3 MB），适合原画收藏。'
          : '默认推荐：保持细腻画质并转为 WebP（省约 80% 磁盘），在相册删除即可物理释放空间。'
      )
    );
    wrap.appendChild(compCard);

    return wrap;
  }

  function buildPlanEditorSheet(doc, cameraConfig, bbiArtists) {
    if (!local.planEditorOpen || !local.planDraft) return null;
    const d = local.planDraft;
    if (!Array.isArray(d.vibes)) d.vibes = [];
    const bbiArtistList = Array.isArray(bbiArtists?.artistPresets) ? bbiArtists.artistPresets : [];
    const bbiVibeList = Array.isArray(bbiArtists?.vibes) ? bbiArtists.vibes : [];
    const isV5Medium = d.model === 'nai-diffusion-5-full-medium';

    const savePlan = () => {
      const name = String(d.name || '').trim();
      if (!name) {
        notify('请填写方案名称', 'info');
        return;
      }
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
      const cleanVibes = (Array.isArray(d.vibes) ? d.vibes : [])
        .slice(0, MAX_VIBES_PER_PLAN)
        .map((v, idx) => sanitizePlanVibeItem(v, idx))
        .filter(Boolean);
      const savedDraft = {
        ...d,
        vibes: cleanVibes,
        normalizeVibeStrength: d.normalizeVibeStrength !== false,
      };
      const list = cameraConfig.plans.slice();
      if (local.editingPlanId) {
        const idx = list.findIndex((p) => p.id === local.editingPlanId);
        if (idx >= 0) list[idx] = { ...savedDraft, id: local.editingPlanId, name };
        else list.push({ ...savedDraft, name });
      } else {
        list.push({
          ...savedDraft,
          id: `cp_plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name,
        });
      }
      local.planEditorOpen = false;
      local.planDraft = null;
      local.lastSheetScrollTop = 0;
      emit('onUpdateCameraConfig', { plans: list });
      notify(`已保存方案「${name}」`, 'success');
    };

    const mask = makeEl(doc, 'div', 'st-cp-cam-sheet-mask');
    mask.addEventListener('click', () => {
      local.planEditorOpen = false;
      local.planDraft = null;
      local.lastSheetScrollTop = 0;
      rerender();
    });

    const sheet = makeEl(doc, 'div', 'st-cp-cam-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', local.editingPlanId ? '编辑出图方案' : '新建出图方案');
    sheet.addEventListener('click', (e) => e.stopPropagation());

    // Sticky iOS Sheet Top Bar
    const head = makeEl(doc, 'div', 'st-cp-cam-sheet__head');
    const cancelBtn = makeEl(doc, 'button', 'st-cp-cam-sheet__textbtn', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.planEditorOpen = false;
      local.planDraft = null;
      local.lastSheetScrollTop = 0;
      rerender();
    });
    head.appendChild(cancelBtn);
    head.appendChild(
      makeEl(doc, 'span', 'st-cp-cam-sheet__title', local.editingPlanId ? '编辑出图方案' : '新建出图方案')
    );
    const saveBtn = makeEl(doc, 'button', 'st-cp-cam-sheet__textbtn is-primary', '保存');
    saveBtn.type = 'button';
    saveBtn.setAttribute('data-cam-action', 'save-plan');
    saveBtn.addEventListener('click', savePlan);
    head.appendChild(saveBtn);
    sheet.appendChild(head);

    const body = makeEl(doc, 'div', 'st-cp-cam-sheet__body');

    // Plan Name
    const nameField = makeEl(doc, 'label', 'st-cp-cam-field');
    nameField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '方案名称'));
    const nameInp = doc.createElement('input');
    nameInp.type = 'text';
    nameInp.className = 'st-cp-cam-input';
    nameInp.placeholder = '如：头像精修 · NAI 5 / 朋友圈胶片 · NAI 4.5';
    nameInp.value = d.name || '';
    nameInp.setAttribute('data-cam-input-id', 'plan-name');
    nameInp.addEventListener('input', () => { d.name = nameInp.value; });
    nameField.appendChild(nameInp);
    body.appendChild(nameField);

    // Endpoint & Model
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
    body.appendChild(epModelGrid);

    if (isV5Medium) {
      body.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-cam-notice',
          'V5 Full Medium 官方极速规则：自动锁定 14 步、k_euler_ancestral 与 CFG Rescale = 0。'
        )
      );
    }

    // Artist Source Segmented Control
    const artModeField = makeEl(doc, 'div', 'st-cp-cam-field');
    artModeField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '画师串来源'));
    const artSeg = makeEl(doc, 'div', 'st-cp-cam-seg st-cp-cam-seg--3');
    [
      ['baibai_ref', '引用柏宝绘'],
      ['custom', '自定义词串'],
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
    body.appendChild(artModeField);

    if (d.artistMode === 'baibai_ref') {
      const refField = makeEl(doc, 'label', 'st-cp-cam-field');
      refField.appendChild(
        makeEl(doc, 'span', 'st-cp-cam-field__label', `选择本机柏宝绘画师串 (${bbiArtistList.length})`)
      );
      const refSel = doc.createElement('select');
      refSel.className = 'st-cp-cam-select';
      const blankOpt = doc.createElement('option');
      blankOpt.value = '';
      blankOpt.textContent = bbiArtistList.length > 0 ? '— 请选择柏宝绘画师串 —' : '（未读取到柏宝绘画师串，可改用自定义词串）';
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
      body.appendChild(refField);

      const resolvedPreview = resolvePlanArtistTerms(d, bbiArtists);
      if (resolvedPreview.prompt) {
        body.appendChild(
          makeEl(doc, 'div', 'st-cp-cam-preset__code', `词串预览：${resolvedPreview.prompt.slice(0, 180)}`)
        );
      }
    } else if (d.artistMode === 'custom') {
      if (cameraConfig.customArtistPresets.length > 0) {
        const qfField = makeEl(doc, 'label', 'st-cp-cam-field');
        qfField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '从已有自定义词串填入'));
        const qfSel = doc.createElement('select');
        qfSel.className = 'st-cp-cam-select';
        const qfBlank = doc.createElement('option');
        qfBlank.value = '';
        qfBlank.textContent = '— 选择已有词串 —';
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
        body.appendChild(qfField);
      }

      const cPromptField = makeEl(doc, 'label', 'st-cp-cam-field');
      cPromptField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '正向画师串 (Artist Prefix)'));
      const cPrompt = doc.createElement('textarea');
      cPrompt.rows = 2;
      cPrompt.className = 'st-cp-cam-input st-cp-cam-textarea';
      cPrompt.placeholder = '自定义画师串正向 Prefix（英文逗号分隔）';
      cPrompt.value = d.customArtistPrompt || '';
      cPrompt.setAttribute('data-cam-input-id', 'plan-custom-prompt');
      cPrompt.addEventListener('input', () => { d.customArtistPrompt = cPrompt.value; });
      cPromptField.appendChild(cPrompt);
      body.appendChild(cPromptField);

      const cQualField = makeEl(doc, 'label', 'st-cp-cam-field');
      cQualField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '自定义质量词 (留空用官方默认)'));
      const cQual = doc.createElement('input');
      cQual.type = 'text';
      cQual.className = 'st-cp-cam-input';
      cQual.placeholder = '如：very aesthetic, masterpiece, no text';
      cQual.value = d.customQuality || '';
      cQual.setAttribute('data-cam-input-id', 'plan-custom-qual');
      cQual.addEventListener('input', () => { d.customQuality = cQual.value; });
      cQualField.appendChild(cQual);
      body.appendChild(cQualField);

      const cNegField = makeEl(doc, 'label', 'st-cp-cam-field');
      cNegField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '补充负面词 (自动拼接官方负面词)'));
      const cNeg = doc.createElement('input');
      cNeg.type = 'text';
      cNeg.className = 'st-cp-cam-input';
      cNeg.placeholder = '额外不想出现的元素（英文逗号分隔）';
      cNeg.value = d.customNegative || '';
      cNeg.setAttribute('data-cam-input-id', 'plan-custom-neg');
      cNeg.addEventListener('input', () => { d.customNegative = cNeg.value; });
      cNegField.appendChild(cNeg);
      body.appendChild(cNegField);
    }

    // Ergonomic Stepper Controls Builder (shared by Vibe Transfer & Sampling Parameters)
    const buildStepperRow = ({
      labelText,
      subText = '',
      getVal,
      min,
      max,
      btnStep,
      inputStep,
      precision = 2,
      disabled = false,
      inputId = '',
      onCommit,
    }) => {
      const initialVal = Number(getVal());
      const row = makeEl(doc, 'div', 'st-cp-cam-stepperrow');
      const meta = makeEl(doc, 'div', 'st-cp-cam-stepperrow__meta');
      meta.appendChild(makeEl(doc, 'span', 'st-cp-cam-stepperrow__label', labelText));
      if (subText) {
        meta.appendChild(makeEl(doc, 'span', 'st-cp-cam-stepperrow__sub', subText));
      }
      row.appendChild(meta);

      const ctrl = makeEl(doc, 'div', 'st-cp-cam-stepper');
      const dec = makeEl(doc, 'button', 'st-cp-cam-stepper__btn');
      dec.type = 'button';
      dec.setAttribute('aria-label', `减少 ${labelText}`);
      dec.disabled = Boolean(disabled || initialVal <= min);
      dec.appendChild(createSvgIcon(doc, 'minus', 13, 2.2));
      dec.addEventListener('click', () => {
        const cur = Number(getVal());
        const base = Number.isFinite(cur) ? cur : min;
        const next = Math.max(min, Number((base - btnStep).toFixed(precision)));
        onCommit(next);
        rerender();
      });
      ctrl.appendChild(dec);

      const numInp = doc.createElement('input');
      numInp.type = 'number';
      numInp.className = 'st-cp-cam-stepper__val';
      numInp.min = String(min);
      numInp.max = String(max);
      numInp.step = String(inputStep);
      numInp.disabled = Boolean(disabled);
      numInp.value = String(initialVal);
      if (inputId) numInp.setAttribute('data-cam-input-id', inputId);

      const inc = makeEl(doc, 'button', 'st-cp-cam-stepper__btn');
      inc.type = 'button';
      inc.setAttribute('aria-label', `增加 ${labelText}`);
      inc.disabled = Boolean(disabled || initialVal >= max);
      inc.appendChild(createSvgIcon(doc, 'plus', 13, 2.2));
      inc.addEventListener('click', () => {
        const cur = Number(getVal());
        const base = Number.isFinite(cur) ? cur : min;
        const next = Math.min(max, Number((base + btnStep).toFixed(precision)));
        onCommit(next);
        rerender();
      });

      numInp.addEventListener('input', () => {
        const raw = String(numInp.value ?? '').trim();
        if (raw === '') return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          const clamped = precision === 0
            ? Math.round(Math.min(max, Math.max(min, parsed)))
            : Number(Math.min(max, Math.max(min, parsed)).toFixed(precision));
          onCommit(clamped);
          dec.disabled = Boolean(disabled || clamped <= min);
          inc.disabled = Boolean(disabled || clamped >= max);
        }
      });
      numInp.addEventListener('change', () => {
        const raw = String(numInp.value ?? '').trim();
        const parsed = raw === '' ? min : Number(raw);
        const clamped = Number.isFinite(parsed)
          ? (precision === 0
              ? Math.round(Math.min(max, Math.max(min, parsed)))
              : Number(Math.min(max, Math.max(min, parsed)).toFixed(precision)))
          : initialVal;
        onCommit(clamped);
        numInp.value = String(clamped);
        dec.disabled = Boolean(disabled || clamped <= min);
        inc.disabled = Boolean(disabled || clamped >= max);
      });

      ctrl.appendChild(numInp);
      ctrl.appendChild(inc);
      row.appendChild(ctrl);
      return row;
    };

    // Vibe Transfer Section (氛围参考)
    const vibeSec = makeEl(doc, 'div', 'st-cp-cam-vibesec');
    const vibeHead = makeEl(doc, 'div', 'st-cp-cam-vibesec__head');
    const vibeTitleWrap = makeEl(doc, 'div', 'st-cp-cam-vibesec__titlewrap');
    vibeTitleWrap.appendChild(makeEl(doc, 'span', 'st-cp-cam-vibesec__title', '氛围参考 (Vibe Transfer)'));
    vibeTitleWrap.appendChild(
      makeEl(doc, 'span', 'st-cp-cam-vibesec__count', `${d.vibes.length}/${MAX_VIBES_PER_PLAN}`)
    );
    vibeHead.appendChild(vibeTitleWrap);

    const vibeAtMax = d.vibes.length >= MAX_VIBES_PER_PLAN;
    const vibeUploadBtn = makeEl(
      doc,
      'button',
      'st-cp-cam-pillbtn st-cp-cam-pillbtn--accent st-cp-cam-vibesec__uploadbtn',
      '+ 导入 Vibe / 参考图'
    );
    vibeUploadBtn.type = 'button';
    vibeUploadBtn.disabled = Boolean(vibeAtMax || local.importingVibe);
    vibeUploadBtn.setAttribute('data-cam-action', 'import-plan-vibe');

    const vibeFileInp = doc.createElement('input');
    vibeFileInp.type = 'file';
    vibeFileInp.multiple = true;
    vibeFileInp.accept = '.naiv4vibe,.naiv4vibebundle,application/json,image/png,image/webp,image/jpeg';
    vibeFileInp.className = 'st-cp-cam-srfile';
    vibeFileInp.setAttribute('data-cam-input-id', 'plan-vibe-file');

    vibeUploadBtn.addEventListener('click', () => {
      if (d.vibes.length >= MAX_VIBES_PER_PLAN) {
        notify(`每个方案最多添加 ${MAX_VIBES_PER_PLAN} 张氛围参考`, 'info');
        return;
      }
      vibeFileInp.click();
    });

    vibeFileInp.addEventListener('change', async () => {
      const files = Array.from(vibeFileInp.files || []);
      vibeFileInp.value = '';
      if (files.length === 0) return;
      const targetDraft = d;
      local.importingVibe = true;
      let addedVibeCount = 0;
      let addedImageCount = 0;
      let lastError = '';
      try {
        for (const file of files) {
          if (local.planDraft !== targetDraft) return;
          const remain = MAX_VIBES_PER_PLAN - targetDraft.vibes.length;
          if (remain <= 0) {
            if (!lastError) lastError = `已达每个方案最多 ${MAX_VIBES_PER_PLAN} 张上限`;
            break;
          }
          const fileName = String(file?.name || '');
          const lowerName = fileName.toLowerCase();
          const mime = String(file?.type || '').toLowerCase();
          const isVibeJson = /\.(naiv4vibe|naiv4vibebundle|json)$/i.test(lowerName) || mime === 'application/json';
          const isRefImage = mime.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lowerName);

          if (isVibeJson) {
            const text = await readFileAsText(file);
            const res = await importNaiVibeFileToVault(text, fileName);
            if (local.planDraft !== targetDraft) return;
            if (res && res.ok && Array.isArray(res.vibes) && res.vibes.length > 0) {
              const room = MAX_VIBES_PER_PLAN - targetDraft.vibes.length;
              const picked = res.vibes.slice(0, Math.max(0, room));
              targetDraft.vibes.push(...picked);
              addedVibeCount += picked.length;
            } else {
              lastError = (res && res.error) || `解析 Vibe 文件「${fileName}」失败`;
            }
          } else if (isRefImage) {
            const dataUrl = await readFileAsDataUrl(file);
            const thumbUrl = await createCenterCropThumbDataUrl(doc, dataUrl, 96);
            const res = await importReferenceImageDataUrlToVault({
              dataUrl,
              thumbUrl,
              fileName,
            });
            if (local.planDraft !== targetDraft) return;
            if (res && res.ok && res.vibe) {
              if (targetDraft.vibes.length < MAX_VIBES_PER_PLAN) {
                targetDraft.vibes.push(res.vibe);
                addedImageCount += 1;
              }
            } else {
              lastError = (res && res.error) || `导入参考图「${fileName}」失败`;
            }
          } else {
            lastError = `不支持的文件类型：${fileName || '未知文件'}`;
          }
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err || '导入氛围参考失败');
      } finally {
        local.importingVibe = false;
      }

      if (local.planDraft !== targetDraft) return;
      if (addedImageCount > 0 && addedVibeCount === 0) {
        notify('已添加参考图（首次出图自动编码并永久本地缓存）', 'success');
      } else if (addedVibeCount > 0 && addedImageCount === 0) {
        notify(`已导入 ${addedVibeCount} 个 Vibe 氛围参考`, 'success');
      } else if (addedVibeCount > 0 && addedImageCount > 0) {
        notify(`已导入 ${addedVibeCount} 个 Vibe 与 ${addedImageCount} 张参考图（首次出图自动编码缓存）`, 'success');
      } else if (lastError) {
        notify(lastError, 'error');
      }
      rerender();
    });

    vibeHead.appendChild(vibeUploadBtn);
    vibeHead.appendChild(vibeFileInp);
    vibeSec.appendChild(vibeHead);

    // Local BaiBai Vibe quick-reference select
    if (bbiVibeList.length > 0) {
      const bbiVibeField = makeEl(doc, 'label', 'st-cp-cam-field');
      bbiVibeField.appendChild(
        makeEl(doc, 'span', 'st-cp-cam-field__label', `从本机柏宝绘选择已有 Vibe (${bbiVibeList.length})`)
      );
      const bbiVibeSel = doc.createElement('select');
      bbiVibeSel.className = 'st-cp-cam-select';
      bbiVibeSel.disabled = vibeAtMax;
      bbiVibeSel.setAttribute('data-cam-action', 'pick-baibai-vibe');
      const bbiBlank = doc.createElement('option');
      bbiBlank.value = '';
      bbiBlank.textContent = vibeAtMax
        ? `— 已达 ${MAX_VIBES_PER_PLAN} 张上限 —`
        : '— 选择本机柏宝绘 Vibe（免重传 · 零额外 Anlas） —';
      bbiVibeSel.appendChild(bbiBlank);
      for (const bv of bbiVibeList) {
        const alreadyInPlan = d.vibes.some(
          (x) => x && x.sourceType === 'baibai_ref' && x.baibaiVibeId === bv.id
        );
        const o = doc.createElement('option');
        o.value = bv.id;
        o.textContent = `${bv.group ? `[${bv.group}] ` : ''}${bv.name}${alreadyInPlan ? '（已添加）' : ''}`;
        bbiVibeSel.appendChild(o);
      }
      bbiVibeSel.addEventListener('change', () => {
        const chosenId = bbiVibeSel.value;
        bbiVibeSel.value = '';
        if (!chosenId) return;
        if (d.vibes.length >= MAX_VIBES_PER_PLAN) {
          notify(`每个方案最多添加 ${MAX_VIBES_PER_PLAN} 张氛围参考`, 'info');
          return;
        }
        const hit = bbiVibeList.find((x) => x.id === chosenId);
        if (!hit) return;
        const created = createPlanVibeFromBaiBai(hit, d.vibes.length);
        if (created) {
          d.vibes.push(created);
          notify(`已引用柏宝绘 Vibe「${created.name}」`, 'success');
          rerender();
        }
      });
      bbiVibeField.appendChild(bbiVibeSel);
      vibeSec.appendChild(bbiVibeField);
    }

    // NAI 5 compatibility notice
    const planSupportsVibe = naiSupportsVibeTransfer(d.model);
    if (!planSupportsVibe) {
      vibeSec.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-cam-notice st-cp-cam-notice--amber',
          '提示：NovelAI 官方目前仅在 NAI 4.5 系列开放 Vibe Transfer；当前选为 NAI 5 时出图会自动跳过氛围参考（配置会保留，切回 NAI 4.5 即可生效）。'
        )
      );
    }

    // Added Vibe cards list
    if (d.vibes.length === 0) {
      vibeSec.appendChild(
        makeEl(
          doc,
          'p',
          'st-cp-cam-hint',
          '支持导入 .naiv4vibe / .naiv4vibebundle 预编码文件、上传参考图（首次出图自动编码并永久本地缓存），或一键引用柏宝绘已有 Vibe。'
        )
      );
    } else {
      const vibeListEl = makeEl(doc, 'div', 'st-cp-cam-vibelist');
      const currentModelKey = getNaiVibeModelKey(d.model);

      d.vibes.forEach((v, vIdx) => {
        if (!v) return;
        const isEnabled = v.enabled !== false;
        const card = makeEl(doc, 'div', `st-cp-cam-vibecard${!isEnabled ? ' is-disabled' : ''}`);
        card.setAttribute('data-vibe-id', v.id);

        const vTop = makeEl(doc, 'div', 'st-cp-cam-vibecard__top');

        // 40x40 thumbnail
        const thumbBox = makeEl(doc, 'div', 'st-cp-cam-vibecard__thumb');
        const safeVibeThumb = v.thumbUrl
          ? sanitizeGeneratedImageUrl(v.thumbUrl, { maxDataLen: 64000 })
          : '';
        if (safeVibeThumb) {
          const tImg = doc.createElement('img');
          tImg.className = 'st-cp-cam-vibecard__img';
          tImg.src = safeVibeThumb;
          tImg.alt = v.name || 'Vibe';
          thumbBox.appendChild(tImg);
        } else {
          thumbBox.appendChild(createSvgIcon(doc, 'sparkles', 16, 1.9));
        }
        vTop.appendChild(thumbBox);

        // Name & source subtitle
        const vMeta = makeEl(doc, 'div', 'st-cp-cam-vibecard__meta');
        vMeta.appendChild(makeEl(doc, 'div', 'st-cp-cam-vibecard__name', v.name || `Vibe ${vIdx + 1}`));

        const mks = Array.isArray(v.modelKeys) ? v.modelKeys.filter(Boolean) : [];
        let sourceSub = '';
        if (v.sourceType === 'baibai_ref') {
          sourceSub = mks.length > 0 ? `引用柏宝绘 Vibe · ${mks.join(' / ')}` : '引用柏宝绘 Vibe';
        } else if (v.sourceType === 'image') {
          sourceSub = '参考图 · 首次出图自动编码缓存';
        } else {
          const mkSuffix = mks.length > 0 ? ` · ${mks.join(' / ')}` : '';
          const compatHint = (planSupportsVibe && mks.length > 0 && !mks.includes(currentModelKey))
            ? (v.hasImage ? `（将自动补编 ${currentModelKey}）` : `（缺 ${currentModelKey}）`)
            : '';
          sourceSub = `预编码 .naiv4vibe${mkSuffix}${compatHint}`;
        }
        const subEl = makeEl(doc, 'div', 'st-cp-cam-vibecard__sub', sourceSub);
        subEl.title = sourceSub;
        vMeta.appendChild(subEl);
        vTop.appendChild(vMeta);

        // Enable toggle + Delete button
        const vActs = makeEl(doc, 'div', 'st-cp-cam-vibecard__acts');
        const toggleBtn = makeEl(
          doc,
          'button',
          `st-cp-cam-vibecard__toggle${isEnabled ? ' is-on' : ''}`
        );
        toggleBtn.type = 'button';
        toggleBtn.setAttribute('role', 'switch');
        toggleBtn.setAttribute('aria-checked', String(isEnabled));
        toggleBtn.setAttribute('aria-label', isEnabled ? `停用 ${v.name}` : `启用 ${v.name}`);
        if (isEnabled) {
          toggleBtn.appendChild(createSvgIcon(doc, 'check', 12, 2.4));
        }
        toggleBtn.appendChild(makeEl(doc, 'span', '', isEnabled ? '启用' : '已停'));
        toggleBtn.addEventListener('click', () => {
          v.enabled = !isEnabled;
          rerender();
        });
        vActs.appendChild(toggleBtn);

        const delVibeBtn = makeEl(doc, 'button', 'st-cp-cam-vibecard__del');
        delVibeBtn.type = 'button';
        delVibeBtn.title = '移除此氛围参考';
        delVibeBtn.setAttribute('aria-label', `移除 ${v.name}`);
        delVibeBtn.appendChild(createSvgIcon(doc, 'trash', 13, 2));
        delVibeBtn.addEventListener('click', () => {
          d.vibes.splice(vIdx, 1);
          rerender();
        });
        vActs.appendChild(delVibeBtn);

        vTop.appendChild(vActs);
        card.appendChild(vTop);

        // Strength & Info Extracted Steppers
        const isPureEncodedNoImage = (v.sourceType === 'naiv4vibe' && !v.hasImage)
          || (v.sourceType === 'baibai_ref' && !v.hasImage);
        const infoSubText = (v.sourceType === 'naiv4vibe' && !v.hasImage)
          ? '预编码文件固定提取度'
          : (v.hasImage ? '改提取度会重编码一次' : '引用预编码固定提取度');

        const vSteps = makeEl(doc, 'div', 'st-cp-cam-stepgroup st-cp-cam-stepgroup--nested');
        vSteps.appendChild(
          buildStepperRow({
            labelText: '参考强度 (Strength)',
            subText: '',
            getVal: () => (Number.isFinite(Number(v.strength)) ? Number(v.strength) : DEFAULT_VIBE_STRENGTH),
            min: 0.01,
            max: 1,
            btnStep: 0.05,
            inputStep: 0.01,
            precision: 2,
            disabled: !isEnabled,
            inputId: `vibe-str-${v.id}`,
            onCommit: (nextVal) => { v.strength = nextVal; },
          })
        );
        vSteps.appendChild(
          buildStepperRow({
            labelText: '信息提取度 (Info Extracted)',
            subText: infoSubText,
            getVal: () => (
              Number.isFinite(Number(v.infoExtracted)) ? Number(v.infoExtracted) : DEFAULT_VIBE_INFO_EXTRACTED
            ),
            min: 0.01,
            max: 1,
            btnStep: 0.05,
            inputStep: 0.01,
            precision: 2,
            disabled: Boolean(!isEnabled || isPureEncodedNoImage),
            inputId: `vibe-info-${v.id}`,
            onCommit: (nextVal) => { v.infoExtracted = nextVal; },
          })
        );
        card.appendChild(vSteps);
        vibeListEl.appendChild(card);
      });

      vibeSec.appendChild(vibeListEl);

      // Normalize Vibe Strengths iOS Switch Row
      const normOn = d.normalizeVibeStrength !== false;
      const normRow = makeEl(doc, 'div', 'st-cp-cam-switchrow');
      const normInfo = makeEl(doc, 'div', 'st-cp-cam-switchrow__info');
      normInfo.appendChild(makeEl(doc, 'div', 'st-cp-cam-switchrow__title', '多图强度自动归一化 (Normalize Strengths)'));
      normInfo.appendChild(
        makeEl(doc, 'div', 'st-cp-cam-switchrow__sub', '多张 Vibe 总强度超过 1 时自动按比例缩放防过曝')
      );
      normRow.appendChild(normInfo);
      const normSw = makeEl(doc, 'button', `st-cp-cam-ios-switch${normOn ? ' is-on' : ''}`);
      normSw.type = 'button';
      normSw.setAttribute('role', 'switch');
      normSw.setAttribute('aria-checked', String(normOn));
      normSw.setAttribute('data-cam-action', 'toggle-normalize-vibe');
      normSw.appendChild(makeEl(doc, 'span', 'st-cp-cam-ios-switch__knob'));
      normSw.addEventListener('click', () => {
        d.normalizeVibeStrength = !normOn;
        rerender();
      });
      normRow.appendChild(normSw);
      vibeSec.appendChild(normRow);
    }

    body.appendChild(vibeSec);

    // Sampling Parameters Section Header
    body.appendChild(makeEl(doc, 'div', 'st-cp-cam-sec-label', '采样参数'));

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
    body.appendChild(sampGrid);

    const stepGroup = makeEl(doc, 'div', 'st-cp-cam-stepgroup');
    stepGroup.appendChild(
      buildStepperRow({
        labelText: '步数 (Steps)',
        subText: '常规推荐 24~28 步',
        getVal: () => (isV5Medium ? 14 : (Number(d.steps) || 28)),
        min: 1,
        max: 50,
        btnStep: 1,
        inputStep: 1,
        precision: 0,
        disabled: isV5Medium,
        inputId: 'plan-steps',
        onCommit: (v) => { d.steps = Math.round(v); },
      })
    );
    stepGroup.appendChild(
      buildStepperRow({
        labelText: 'Scale',
        subText: '提示词相关性',
        getVal: () => (Number.isFinite(Number(d.scale)) ? Number(d.scale) : 5.5),
        min: 1,
        max: 20,
        btnStep: 0.5,
        inputStep: 0.1,
        precision: 1,
        disabled: false,
        inputId: 'plan-scale',
        onCommit: (v) => { d.scale = v; },
      })
    );
    stepGroup.appendChild(
      buildStepperRow({
        labelText: 'Rescale',
        subText: '相关性调整',
        getVal: () => (isV5Medium ? 0 : (Number.isFinite(Number(d.cfgRescale)) ? Number(d.cfgRescale) : 0)),
        min: 0,
        max: 1,
        btnStep: 0.02,
        inputStep: 0.01,
        precision: 2,
        disabled: isV5Medium,
        inputId: 'plan-rescale',
        onCommit: (v) => { d.cfgRescale = v; },
      })
    );

    // Seed Row (`0 = 每次随机` + optional `随机` reset pill when fixed seed > 0)
    const curSeed = Number(d.seed) > 0 ? Math.min(4294967295, Math.floor(Number(d.seed))) : 0;
    const seedRow = makeEl(doc, 'div', 'st-cp-cam-stepperrow');
    const seedMeta = makeEl(doc, 'div', 'st-cp-cam-stepperrow__meta');
    seedMeta.appendChild(makeEl(doc, 'span', 'st-cp-cam-stepperrow__label', '种子 (Seed)'));
    seedMeta.appendChild(makeEl(doc, 'span', 'st-cp-cam-stepperrow__sub', '0 = 每次随机'));
    seedRow.appendChild(seedMeta);

    const seedCtrl = makeEl(doc, 'div', 'st-cp-cam-seedctrl');
    if (curSeed > 0) {
      const randBtn = makeEl(doc, 'button', 'st-cp-cam-seed-randbtn', '随机');
      randBtn.type = 'button';
      randBtn.title = '重置为 0（每次出图随机种子）';
      randBtn.setAttribute('data-cam-action', 'reset-plan-seed');
      randBtn.addEventListener('click', () => {
        d.seed = 0;
        rerender();
      });
      seedCtrl.appendChild(randBtn);
    }

    const seedInp = doc.createElement('input');
    seedInp.type = 'number';
    seedInp.inputMode = 'numeric';
    seedInp.className = 'st-cp-cam-seed-input';
    seedInp.min = '0';
    seedInp.max = '4294967295';
    seedInp.step = '1';
    seedInp.placeholder = '0';
    seedInp.value = String(curSeed);
    seedInp.setAttribute('data-cam-input-id', 'plan-seed');
    seedInp.addEventListener('input', () => {
      const raw = String(seedInp.value ?? '').trim();
      if (raw === '') {
        d.seed = 0;
        return;
      }
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        d.seed = Math.min(4294967295, Math.max(0, Math.floor(parsed)));
      }
    });
    seedInp.addEventListener('change', () => {
      const raw = String(seedInp.value ?? '').trim();
      const parsed = raw === '' ? 0 : Number(raw);
      d.seed = Number.isFinite(parsed)
        ? Math.min(4294967295, Math.max(0, Math.floor(parsed)))
        : 0;
      rerender();
    });
    seedCtrl.appendChild(seedInp);
    seedRow.appendChild(seedCtrl);
    stepGroup.appendChild(seedRow);

    body.appendChild(stepGroup);

    // Native iOS Animated Green Switch for Variety Boost
    const varRow = makeEl(doc, 'div', 'st-cp-cam-switchrow');
    const varInfo = makeEl(doc, 'div', 'st-cp-cam-switchrow__info');
    varInfo.appendChild(makeEl(doc, 'div', 'st-cp-cam-switchrow__title', '多样性增强 (Variety Boost)'));
    varInfo.appendChild(makeEl(doc, 'div', 'st-cp-cam-switchrow__sub', '画面多样性，按尺寸自动计算 skip_cfg_above_sigma'));
    varRow.appendChild(varInfo);
    const varSw = makeEl(doc, 'button', `st-cp-cam-ios-switch${d.varietyBoost ? ' is-on' : ''}`);
    varSw.type = 'button';
    varSw.setAttribute('role', 'switch');
    varSw.setAttribute('aria-checked', String(Boolean(d.varietyBoost)));
    varSw.appendChild(makeEl(doc, 'span', 'st-cp-cam-ios-switch__knob'));
    varSw.addEventListener('click', () => {
      d.varietyBoost = !d.varietyBoost;
      rerender();
    });
    varRow.appendChild(varSw);
    body.appendChild(varRow);

    // Default Aspect Sizes
    body.appendChild(makeEl(doc, 'div', 'st-cp-cam-sec-label', '默认构图分辨率'));
    const sizeGrid = makeEl(doc, 'div', 'st-cp-cam-grid3');
    const addSizeInput = (labelText, val, idKey, onChange) => {
      const f = makeEl(doc, 'label', 'st-cp-cam-field');
      f.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', labelText));
      const inp = doc.createElement('input');
      inp.type = 'text';
      inp.className = 'st-cp-cam-input';
      inp.value = val;
      inp.setAttribute('data-cam-input-id', idKey);
      inp.addEventListener('input', () => onChange(inp.value));
      f.appendChild(inp);
      sizeGrid.appendChild(f);
    };
    addSizeInput('正方 1:1', d.squareSize || '1024x1024', 'sz-sq', (v) => { d.squareSize = v; });
    addSizeInput('竖图 3:4', d.portraitSize || '832x1216', 'sz-pt', (v) => { d.portraitSize = v; });
    addSizeInput('横图 4:3', d.landscapeSize || '1216x832', 'sz-ls', (v) => { d.landscapeSize = v; });
    body.appendChild(sizeGrid);

    const bigSave = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--primary', '保存出图方案');
    bigSave.type = 'button';
    bigSave.addEventListener('click', savePlan);
    body.appendChild(bigSave);

    sheet.appendChild(body);
    mask.appendChild(sheet);
    return mask;
  }

  function buildEndpointEditorSheet(doc, cameraConfig) {
    if (!local.epEditorOpen) return null;

    const saveEp = () => {
      const cleanUrl = sanitizeNaiEndpointUrl(local.epDraftUrl);
      if (!cleanUrl) {
        notify('请输入合法的 https:// 或 http:// 接入点地址', 'error');
        return;
      }
      const cleanName = String(local.epDraftName || '').trim() || '自定义 NAI 接入点';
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
      local.lastSheetScrollTop = 0;
      emit('onUpdateCameraConfig', { naiEndpoints: list });
      notify(`已保存接入点「${cleanName}」`, 'success');
    };

    const mask = makeEl(doc, 'div', 'st-cp-cam-sheet-mask');
    mask.addEventListener('click', () => {
      local.epEditorOpen = false;
      local.lastSheetScrollTop = 0;
      rerender();
    });

    const sheet = makeEl(doc, 'div', 'st-cp-cam-sheet st-cp-cam-sheet--compact');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', local.editingEpId ? '编辑接入点' : '添加接入点');
    sheet.addEventListener('click', (e) => e.stopPropagation());

    const head = makeEl(doc, 'div', 'st-cp-cam-sheet__head');
    const cancelBtn = makeEl(doc, 'button', 'st-cp-cam-sheet__textbtn', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.epEditorOpen = false;
      local.lastSheetScrollTop = 0;
      rerender();
    });
    head.appendChild(cancelBtn);
    head.appendChild(
      makeEl(doc, 'span', 'st-cp-cam-sheet__title', local.editingEpId ? '编辑接入点' : '添加接入点')
    );
    const saveBtn = makeEl(doc, 'button', 'st-cp-cam-sheet__textbtn is-primary', '保存');
    saveBtn.type = 'button';
    saveBtn.setAttribute('data-cam-action', 'save-endpoint');
    saveBtn.addEventListener('click', saveEp);
    head.appendChild(saveBtn);
    sheet.appendChild(head);

    const body = makeEl(doc, 'div', 'st-cp-cam-sheet__body');
    const nField = makeEl(doc, 'label', 'st-cp-cam-field');
    nField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '接入点名称'));
    const nInp = doc.createElement('input');
    nInp.type = 'text';
    nInp.className = 'st-cp-cam-input';
    nInp.placeholder = '如：我的自建接入点';
    nInp.value = local.epDraftName;
    nInp.setAttribute('data-cam-input-id', 'ep-name');
    nInp.addEventListener('input', () => { local.epDraftName = nInp.value; });
    nField.appendChild(nInp);
    body.appendChild(nField);

    const uField = makeEl(doc, 'label', 'st-cp-cam-field');
    uField.appendChild(makeEl(doc, 'span', 'st-cp-cam-field__label', '接口根地址 (URL)'));
    const uInp = doc.createElement('input');
    uInp.type = 'url';
    uInp.className = 'st-cp-cam-input';
    uInp.placeholder = 'https://nai-proxy.example.com';
    uInp.value = local.epDraftUrl;
    uInp.setAttribute('data-cam-input-id', 'ep-url');
    uInp.addEventListener('input', () => { local.epDraftUrl = uInp.value; });
    uField.appendChild(uInp);
    body.appendChild(uField);

    const bigSave = makeEl(doc, 'button', 'st-cp-cam-btn st-cp-cam-btn--primary', '保存接入点');
    bigSave.type = 'button';
    bigSave.addEventListener('click', saveEp);
    body.appendChild(bigSave);

    sheet.appendChild(body);
    mask.appendChild(sheet);
    return mask;
  }

  function paintInto(container, vm, callbacks) {
    const doc = getDoc();
    if (!doc || !container) return;

    const chatKey = String(vm?.chatKey || '');
    if (chatKey && local.lastChatKey && local.lastChatKey !== chatKey) {
      local.openDrawers.clear();
      local.drawerSubTab = {};
      local.directions = {};
      local.appearanceDrafts = {};
      local.previewZoom = null;
      local.armedAction = '';
      local.armedUntil = 0;
      local.searchQuery = '';
      local.studioFilter = 'all';
      local.lastScrollTop = 0;
      local.lastSheetScrollTop = 0;
    }
    if (chatKey) local.lastChatKey = chatKey;

    // Capture active input focus & cursor range before replacing children
    let focusedInputId = '';
    let selStart = null;
    let selEnd = null;
    const activeEl = doc.activeElement;
    if (activeEl && container.contains?.(activeEl) && typeof activeEl.getAttribute === 'function') {
      focusedInputId = activeEl.getAttribute('data-cam-input-id') || '';
      if (focusedInputId && typeof activeEl.selectionStart === 'number') {
        selStart = activeEl.selectionStart;
        selEnd = activeEl.selectionEnd;
      }
    }

    const prevScroller = container.querySelector?.('.st-cp-cam-scroll');
    if (prevScroller) local.lastScrollTop = prevScroller.scrollTop;
    const prevSheetBody = container.querySelector?.('.st-cp-cam-sheet__body');
    if (prevSheetBody) local.lastSheetScrollTop = prevSheetBody.scrollTop;

    const cameraConfig = sanitizeCameraConfig(vm?.prefs?.cameraConfig || createDefaultCameraConfig());
    const photosItems = normalizePhotosState(vm?.chatState?.apps?.photos).items;
    const latestPhotoUrl = photosItems.length > 0
      ? sanitizeGeneratedImageUrl(toDisplayImageUrl(photosItems[0].url))
      : '';
    const status = isObj(vm?.imageStatus) ? vm.imageStatus : {};
    const bbiArtists = isObj(status.baibaiArtists) ? status.baibaiArtists : { artistPresets: [] };

    container.replaceChildren();

    // 1. Top Frosted Navigation Bar (with Camera-Roll Thumbnail Shortcut to Photos!)
    const nav = makeEl(doc, 'header', 'st-cp-cam-nav');
    const navLeft = makeEl(doc, 'div', 'st-cp-cam-nav__side');
    const backBtn = makeEl(doc, 'button', 'st-cp-cam-navbtn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回桌面');
    backBtn.appendChild(createSvgIcon(doc, 'back', 20, 2.2));
    backBtn.addEventListener('click', () => emit('onSwitchScreen', 'home'));
    navLeft.appendChild(backBtn);
    nav.appendChild(navLeft);

    nav.appendChild(makeEl(doc, 'span', 'st-cp-cam-nav__title', '相机'));

    const navRight = makeEl(doc, 'div', 'st-cp-cam-nav__side is-right');
    const rollBtn = makeEl(doc, 'button', 'st-cp-cam-rollbtn');
    rollBtn.type = 'button';
    rollBtn.title = `打开相册 (${photosItems.length})`;
    rollBtn.setAttribute('aria-label', '打开相册');
    rollBtn.setAttribute('data-cam-action', 'open-photos');
    if (latestPhotoUrl) {
      const rImg = doc.createElement('img');
      rImg.src = latestPhotoUrl;
      rImg.alt = '相册最新照片';
      rImg.className = 'st-cp-cam-rollbtn__img';
      rollBtn.appendChild(rImg);
    } else {
      rollBtn.appendChild(createSvgIcon(doc, 'photo', 16, 1.9));
    }
    rollBtn.addEventListener('click', () => emit('onSwitchScreen', 'photos'));
    navRight.appendChild(rollBtn);

    const closeBtn = makeEl(doc, 'button', 'st-cp-cam-navbtn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '收起小手机');
    closeBtn.appendChild(createSvgIcon(doc, 'close', 18, 2.1));
    closeBtn.addEventListener('click', () => emit('onToggleOpen', false));
    navRight.appendChild(closeBtn);
    nav.appendChild(navRight);
    container.appendChild(nav);

    // 2. Spacious 2-Tab Segmented Switcher
    const tabWrap = makeEl(doc, 'div', 'st-cp-cam-tabwrap');
    const tabBar = makeEl(doc, 'div', 'st-cp-cam-tabs');
    [
      ['studio', '头像工坊'],
      ['settings', '生图设置'],
    ].forEach(([tid, label]) => {
      const active = local.tab === tid;
      const tbtn = makeEl(doc, 'button', `st-cp-cam-tab${active ? ' is-active' : ''}`, label);
      tbtn.type = 'button';
      tbtn.setAttribute('data-cam-tab', tid);
      tbtn.setAttribute('aria-selected', String(active));
      tbtn.addEventListener('click', () => {
        if (!active) {
          local.tab = tid;
          local.lastScrollTop = 0;
          rerender();
        }
      });
      tabBar.appendChild(tbtn);
    });
    tabWrap.appendChild(tabBar);
    container.appendChild(tabWrap);

    // 3. Scrollable Content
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

    // 4. Modal Bottom Sheets (Plan Editor / Endpoint Editor)
    const planSheet = buildPlanEditorSheet(doc, cameraConfig, bbiArtists);
    if (planSheet) container.appendChild(planSheet);

    const epSheet = buildEndpointEditorSheet(doc, cameraConfig);
    if (epSheet) container.appendChild(epSheet);

    if (local.lastSheetScrollTop > 0) {
      const nextSheetBody = (planSheet || epSheet)?.querySelector?.('.st-cp-cam-sheet__body');
      if (nextSheetBody) {
        nextSheetBody.scrollTop = local.lastSheetScrollTop;
      }
    }

    // 5. Portrait Zoom Lightbox with Explicit Reroll vs Prompt-Rewrite & Photos Jump
    if (local.previewZoom && sanitizeGeneratedImageUrl(local.previewZoom.url)) {
      const pz = local.previewZoom;
      const zoomTask = isObj(vm?.cameraTask) ? vm.cameraTask : {};
      const zoomBusy = Boolean(vm?.isGenerating || zoomTask.batchRunning || zoomTask.activeTargetKey);
      const ov = makeEl(doc, 'div', 'st-cp-cam-zoom');
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-label', `${pz.name} 头像大图`);
      ov.addEventListener('click', () => {
        local.previewZoom = null;
        rerender();
      });

      const img = doc.createElement('img');
      img.className = 'st-cp-cam-zoom__img';
      img.src = sanitizeGeneratedImageUrl(pz.url);
      img.alt = pz.name;
      img.addEventListener('click', (e) => e.stopPropagation());
      ov.appendChild(img);

      ov.appendChild(makeEl(doc, 'div', 'st-cp-cam-zoom__cap', pz.name));

      const zActs = makeEl(doc, 'div', 'st-cp-cam-zoom__acts');
      zActs.addEventListener('click', (e) => e.stopPropagation());

      if (pz.targetKey) {
        const zReroll = makeEl(doc, 'button', 'st-cp-cam-zoom__btn is-primary', '↻ 重Roll图');
        zReroll.type = 'button';
        zReroll.disabled = zoomBusy;
        zReroll.title = '保持当前提示词不变，仅重新出图（不消耗 LLM）';
        zReroll.setAttribute('data-cam-zoom-act', 'reroll');
        zReroll.addEventListener('click', () => {
          local.previewZoom = null;
          local.activeGenMode = 'reroll';
          emit('onGenerateAvatar', {
            targetKey: pz.targetKey,
            targetMeta: pz.meta || { name: pz.name },
            userDirection: local.directions[pz.targetKey] || '',
            styleMode: cameraConfig.avatarStyleMode,
            rerollImageOnly: true,
          });
          rerender();
        });
        zActs.appendChild(zReroll);

        const zRewrite = makeEl(doc, 'button', 'st-cp-cam-zoom__btn is-secondary', '✍️ 重写提示词');
        zRewrite.type = 'button';
        zRewrite.disabled = zoomBusy;
        zRewrite.title = '重新调用头像预设重写提示词并重拍';
        zRewrite.setAttribute('data-cam-zoom-act', 'rewrite');
        zRewrite.addEventListener('click', () => {
          local.previewZoom = null;
          local.activeGenMode = 'rewrite';
          emit('onGenerateAvatar', {
            targetKey: pz.targetKey,
            targetMeta: pz.meta || { name: pz.name },
            userDirection: local.directions[pz.targetKey] || '',
            styleMode: cameraConfig.avatarStyleMode,
            rerollImageOnly: false,
          });
          rerender();
        });
        zActs.appendChild(zRewrite);
      }

      const zPhotos = makeEl(doc, 'button', 'st-cp-cam-zoom__btn', '在相册查看');
      zPhotos.type = 'button';
      zPhotos.addEventListener('click', () => {
        local.previewZoom = null;
        emit('onSwitchScreen', 'photos');
      });
      zActs.appendChild(zPhotos);

      const cbtn = makeEl(doc, 'button', 'st-cp-cam-zoom__btn', '关闭');
      cbtn.type = 'button';
      cbtn.addEventListener('click', () => {
        local.previewZoom = null;
        rerender();
      });
      zActs.appendChild(cbtn);
      ov.appendChild(zActs);

      container.appendChild(ov);
    }

    // Restore input focus & cursor range seamlessly if user was actively typing
    if (focusedInputId) {
      let nextInp = null;
      if (typeof container.querySelectorAll === 'function') {
        const candidates = container.querySelectorAll('[data-cam-input-id]');
        for (let i = 0; i < candidates.length; i += 1) {
          if (candidates[i]?.getAttribute?.('data-cam-input-id') === focusedInputId) {
            nextInp = candidates[i];
            break;
          }
        }
      }
      if (nextInp && typeof nextInp.focus === 'function') {
        try {
          nextInp.focus({ preventScroll: true });
        } catch {
          nextInp.focus();
        }
        if (selStart !== null && typeof nextInp.setSelectionRange === 'function') {
          try { nextInp.setSelectionRange(selStart, selEnd ?? selStart); } catch { /* ignore */ }
        }
      }
    }
  }

  function resetState() {
    local.openDrawers.clear();
    local.drawerSubTab = {};
    local.directions = {};
    local.appearanceDrafts = {};
    local.previewZoom = null;
    local.armedAction = '';
    local.armedUntil = 0;
    local.searchQuery = '';
    local.studioFilter = 'all';
    local.lastScrollTop = 0;
    local.lastSheetScrollTop = 0;
  }

  return {
    resetState,
    setTab(tab) {
      if (tab === 'studio' || tab === 'settings') {
        local.tab = tab;
        local.lastScrollTop = 0;
      }
    },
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
