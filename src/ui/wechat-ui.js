import {
  MAX_WECHAT_IMAGES,
  safeWeChatUrl,
  splitWeChatTranslation,
  createFreshWeChatState,
  normalizeWeChatState,
} from '../core/wechat-protocol.js';
import { buildPersonAvatarKey, resolveCustomAvatarUrl } from '../core/storage.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SPECS = {
  back: {
    shapes: [['path', { d: 'm15 18-6-6 6-6' }]],
  },
  close: {
    shapes: [['path', { d: 'M18 6 6 18M6 6l12 12' }]],
  },
  refresh: {
    shapes: [
      ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
      ['path', { d: 'M20.5 3.5V9h-5.5' }],
    ],
  },
  camera: {
    shapes: [
      [
        'path',
        {
          d: 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z',
        },
      ],
      ['circle', { cx: '12', cy: '13', r: '3.8' }],
    ],
  },
  heart: {
    shapes: [
      [
        'path',
        {
          d: 'M12 20.5 4.7 13.4a4.7 4.7 0 0 1 6.7-6.7L12 7.3l.6-.6a4.7 4.7 0 0 1 6.7 6.7L12 20.5Z',
        },
      ],
    ],
  },
  comment: {
    shapes: [
      [
        'path',
        {
          d: 'M21 11.5a8.4 8.4 0 0 1-9 8.5 9.7 9.7 0 0 1-4-.9L3 21l1.9-4.7A8.3 8.3 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z',
        },
      ],
    ],
  },
  lock: {
    shapes: [
      ['rect', { x: '5', y: '11', width: '14', height: '10', rx: '2' }],
      ['path', { d: 'M8 11V7a4 4 0 0 1 8 0v4' }],
    ],
  },
  plus: {
    shapes: [['path', { d: 'M12 5v14M5 12h14' }]],
  },
  share: {
    shapes: [
      ['path', { d: 'M7 20v-3a7 7 0 0 1 7-7h7m-5-5 5 5-5 5' }],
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

function makeEl(doc, tag, className = '', text = undefined) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function createSvgIcon(doc, name, size = 18, strokeWidth = 1.9) {
  const spec = ICON_SPECS[name] || ICON_SPECS.camera;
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

  for (const [tag, attrs] of spec.shapes) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    svg.appendChild(node);
  }
  return svg;
}

function hashText(value) {
  let sum = 0;
  for (const ch of String(value || '')) sum += ch.charCodeAt(0);
  return sum;
}

function firstInitial(name) {
  const clean = String(name || '微').trim();
  const ch = [...clean][0] || '微';
  return /^[a-z]$/i.test(ch) ? ch.toUpperCase() : ch;
}

/**
 * Rich C-ent & daily life WeChat Moments default mock data matching `版2最终版.html` aesthetics.
 */
export function createDefaultWeChatMockData(charName = '黎曜', userName = '夏知微') {
  const host = str(charName).trim() || '黎曜';
  const player = str(userName).trim() || '夏知微';

  return normalizeWeChatState(
    {
      coverTitle: '横店夜雨 · 收工后的慢镜头',
      signature: '收工后只谈风月，不看通告单。',
      unreadCount: 1,
      lastError: null,
      moments: [
        {
          id: 'wx_1',
          authorName: host,
          avatarText: firstInitial(host),
          avatarColor: '#576b95',
          text: '今天也顺利收工了。有人把剧本落在监视器旁边，顺手替某位迷糊鬼收好了。',
          images: [
            {
              id: 'wxi_1',
              caption: '保姆车窗外淅沥夜雨，霓虹灯影映在玻璃上',
              url: '',
            },
            {
              id: 'wxi_2',
              caption: '折了一角的《长夜将明》第14场剧本与温热纸杯',
              url: '',
            },
          ],
          timeLabel: '20分钟前',
          location: '横店 · 明清宫苑三号棚',
          likes: [player, '沈望', '周姐'],
          comments: [
            {
              id: 'wxc_1',
              author: '沈望',
              target: '',
              content: '看起来心情很不错嘛，难得发两条图',
            },
            {
              id: 'wxc_2',
              author: '许眠',
              target: '沈望',
              content: '他明明是在等人主动来认领剧本',
            },
          ],
          visibility: 'public',
          isPlayerPost: false,
        },
        {
          id: 'wx_2',
          authorName: player,
          avatarText: firstInitial(player),
          avatarColor: '#3b7a57',
          text: '夜戏连轴转第三天，全靠这杯三分糖热芋泥续命成功。',
          images: [
            {
              id: 'wxi_3',
              caption: '化妆镜暖光灯泡下冒着热气的手写贴纸奶茶杯',
              url: '',
            },
          ],
          timeLabel: '2小时前',
          location: '横店 · 演员休息室',
          likes: [host, '许眠', '林知夏'],
          comments: [
            {
              id: 'wxc_3',
              author: host,
              target: '',
              content: '少喝冰的，夜里起风凉。',
            },
            {
              id: 'wxc_4',
              author: player,
              target: host,
              content: '知道啦，这杯本来就是热的！',
            },
          ],
          visibility: 'friends',
          isPlayerPost: true,
        },
        {
          id: 'wx_3',
          authorName: 'Chris',
          avatarText: 'C',
          avatarColor: '#4a6b82',
          text: 'Late night rough cut looks cinematic already. Can’t wait for wrap party!⟡深夜粗剪版已经很有电影质感了，迫不及待想快进到杀青宴！⟡',
          images: [],
          timeLabel: '昨天',
          location: 'Shanghai · Post Studio',
          likes: [host, player, '沈望'],
          comments: [
            {
              id: 'wxc_5',
              author: '周姐',
              target: '',
              content: '先把明天定妆照终版发我邮箱，别光顾着想杀青宴',
            },
          ],
          visibility: 'public',
          isPlayerPost: false,
        },
      ],
    },
    player
  );
}

/**
 * Creates the WeChat Moments (`微信 · 朋友圈`) sub-app controller.
 * Contract: `createWeChatSubApp({ getDoc, getWin, notifyIsland }) -> { render(vm, callbacks), resetState() }`
 */
export function createWeChatSubApp({ getDoc, getWin, notifyIsland } = {}) {
  const local = {
    defaultLang: 'en',
    translatedKeys: new Set(),
    openMenuMomentId: '', // Moment ID whose `••` `#4c4c4c` popover is currently open
    commentBox: null, // null | { momentId, momentAuthor, target, draft }
    commentDeliveryMode: 'silent_refresh', // 'silent_refresh' | 'story_turn'
    publishDeliveryMode: 'silent_refresh', // 'silent_refresh' | 'story_turn'
    refreshDeliveryMode: 'silent_refresh',
    overlay: null, // null | { kind: 'publish' | 'edit' | 'lightbox', ... }
    scrollPositions: new Map(),
  };

  let rootEl = null;
  let lastVm = null;
  let lastCallbacks = {};
  let lastState = null;
  let lastViewerName = '玩家';
  let lastScrollEl = null;
  let lastScrollKey = 'moments';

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
        // Ignore host toast failure.
      }
    }
  }

  function emit(name, payload) {
    const fn = lastCallbacks && typeof lastCallbacks[name] === 'function' ? lastCallbacks[name] : null;
    if (!fn) return false;
    try {
      const res = fn(payload);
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
    local.defaultLang = 'en';
    local.translatedKeys.clear();
    local.openMenuMomentId = '';
    local.commentBox = null;
    local.commentDeliveryMode = 'silent_refresh';
    local.publishDeliveryMode = 'silent_refresh';
    local.refreshDeliveryMode = 'silent_refresh';
    local.overlay = null;
    local.scrollPositions.clear();
    lastScrollEl = null;
    lastScrollKey = 'moments';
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
    const focusKey = active.getAttribute && active.getAttribute('data-wx-focus');
    if (!focusKey) return null;
    return {
      key: focusKey,
      start: typeof active.selectionStart === 'number' ? active.selectionStart : null,
      end: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
    };
  }

  function restoreFocus(doc, focusInfo) {
    if (!focusInfo || !rootEl || typeof rootEl.querySelector !== 'function') return;
    const target = rootEl.querySelector(`[data-wx-focus="${focusInfo.key}"]`);
    if (!target || typeof target.focus !== 'function') return;
    try {
      target.focus({ preventScroll: true });
      if (focusInfo.start !== null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(focusInfo.start, focusInfo.end ?? focusInfo.start);
      }
    } catch {
      // Ignore focus errors in fake DOM tests.
    }
  }

  function rerenderSelf() {
    if (!lastVm) return;
    render(lastVm, lastCallbacks);
  }

  /* ------------------------------------------------------------------------ *
   * Reusable Builders & Helpers
   * ------------------------------------------------------------------------ */

  function isOwnMoment(moment) {
    if (!moment) return false;
    if (moment.isPlayerPost) return true;
    const v = lastViewerName.toLowerCase();
    return Boolean(
      moment.authorName === '我' ||
        (v && moment.authorName.toLowerCase() === v)
    );
  }

  function hasViewerLiked(moment) {
    const v = lastViewerName.toLowerCase();
    return moment.likes.some(
      (name) => name === '我' || (v && name.toLowerCase() === v)
    );
  }

  function openPublishPanel() {
    local.openMenuMomentId = '';
    local.commentBox = null;
    local.overlay = {
      kind: 'publish',
      text: '',
      location: '',
      visibility: 'public',
      images: [],
    };
    rerenderSelf();
  }

  function openEditDrawer(moment) {
    if (!moment) return;
    local.openMenuMomentId = '';
    local.commentBox = null;
    local.overlay = {
      kind: 'edit',
      momentId: moment.id,
      text: moment.text || '',
      timeLabel: moment.timeLabel || '刚刚',
      location: moment.location || '',
      visibility: moment.visibility || 'public',
      likesText: moment.likes.join(', '),
      images: moment.images.map((img) => ({
        id: img.id,
        caption: img.caption || '',
        url: img.url || '',
      })),
      comments: moment.comments.map((c) => ({
        id: c.id,
        author: c.author || '',
        target: c.target || '',
        content: c.content || '',
      })),
    };
    rerenderSelf();
  }

  function openCommentComposer(moment, targetAuthor = '') {
    local.openMenuMomentId = '';
    const existingDraft =
      local.commentBox && local.commentBox.momentId === moment.id
        ? local.commentBox.draft
        : '';
    local.commentBox = {
      momentId: moment.id,
      momentAuthor: moment.authorName,
      target: targetAuthor || '',
      draft: existingDraft,
    };
    rerenderSelf();
  }

  function openImageLightbox(moment, startIndex = 0) {
    if (!moment || !Array.isArray(moment.images) || moment.images.length === 0) return;
    local.openMenuMomentId = '';
    const idx = Math.max(0, Math.min(moment.images.length - 1, startIndex));
    if (lastCallbacks && typeof lastCallbacks.onOpenMediaLightbox === 'function') {
      lastCallbacks.onOpenMediaLightbox({
        appId: 'wechat',
        postId: moment.id,
        authorName: moment.authorName,
        authorHandle: '',
        time: moment.timeLabel || '',
        isPlayerPost: Boolean(moment.isPlayerPost),
        isAltAccount: false,
        mediaIndex: idx,
        totalMediaCount: moment.images.length,
        items: moment.images.map((img, i) => ({
          mediaIndex: i,
          caption: img?.caption || `朋友圈图片 ${i + 1}`,
          url: safeWeChatUrl(img?.url || ''),
        })),
      });
      return;
    }
    local.overlay = {
      kind: 'lightbox',
      authorName: moment.authorName,
      timeLabel: moment.timeLabel,
      location: moment.location,
      images: moment.images,
      index: idx,
    };
    rerenderSelf();
  }

  function buildSquareAvatar(doc, { text = '微', color = '#576b95', extraClass = '', imageUrl = '', onUpload = null, uploadLabel = '' } = {}) {
    const clickable = typeof onUpload === 'function';
    const cls = ['st-cp-wx-avatar', extraClass, clickable ? 'st-cp-avatar-uploadable' : ''].filter(Boolean).join(' ');
    const box = makeEl(doc, 'div', cls);
    box.style.background = color || '#576b95';
    box.appendChild(makeEl(doc, 'span', '', firstInitial(text)));
    if (imageUrl) {
      const img = makeEl(doc, 'img', 'st-cp-custom-avatar-img');
      img.setAttribute('src', imageUrl);
      img.setAttribute('alt', '');
      img.setAttribute('draggable', 'false');
      img.addEventListener('error', () => {
        if (typeof img.remove === 'function') img.remove();
      });
      box.appendChild(img);
    }
    if (clickable) {
      box.setAttribute('role', 'button');
      box.tabIndex = 0;
      const uLabel = str(uploadLabel || text || '头像').trim();
      box.title = `点击上传「${uLabel}」的头像`;
      box.setAttribute('aria-label', `上传 ${uLabel} 的头像`);
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        onUpload();
      });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onUpload();
        }
      });
    }
    return box;
  }

  function buildTranslatableMomentText(doc, rawText, key) {
    const wrap = makeEl(doc, 'div', 'st-cp-wx-text-wrap');
    const parts = splitWeChatTranslation(rawText);

    if (!parts.hasTranslation) {
      wrap.appendChild(makeEl(doc, 'div', 'st-cp-wx-text', parts.original));
      return wrap;
    }

    const preferZh = local.defaultLang === 'zh';
    const isToggled = local.translatedKeys.has(key);
    const showTranslation = preferZh ? !isToggled : isToggled;

    const zhEl = makeEl(doc, 'div', 'st-cp-wx-text st-cp-wx-text--zh', parts.translation);
    zhEl.hidden = !showTranslation;

    const origEl = makeEl(doc, 'div', 'st-cp-wx-text st-cp-wx-text--orig', parts.original);
    origEl.hidden = showTranslation;

    const toggleBtn = makeEl(
      doc,
      'button',
      'st-cp-wx-translate-btn',
      showTranslation ? '查看原文' : '查看译文'
    );
    toggleBtn.type = 'button';
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextToggled = !local.translatedKeys.has(key);
      if (nextToggled) local.translatedKeys.add(key);
      else local.translatedKeys.delete(key);
      const nextShowTr = preferZh ? !nextToggled : nextToggled;
      zhEl.hidden = !nextShowTr;
      origEl.hidden = nextShowTr;
      toggleBtn.textContent = nextShowTr ? '查看原文' : '查看译文';
      rerenderSelf();
    });

    wrap.appendChild(zhEl);
    wrap.appendChild(origEl);
    wrap.appendChild(toggleBtn);
    return wrap;
  }

  function resolveCommentDisplayText(rawContent, key) {
    const parts = splitWeChatTranslation(rawContent);
    if (!parts.hasTranslation) return parts.original;
    const preferZh = local.defaultLang === 'zh';
    const isToggled = local.translatedKeys.has(key);
    return (preferZh ? !isToggled : isToggled) ? parts.translation : parts.original;
  }

  /* ------------------------------------------------------------------------ *
   * Topbar, Cover Banner & Feed Item Builders
   * ------------------------------------------------------------------------ */

  function buildTopbar(doc, isGenerating) {
    const bar = makeEl(doc, 'header', 'st-cp-wx-topbar');

    const left = makeEl(doc, 'div', 'st-cp-wx-topbar-left');
    const backBtn = makeEl(doc, 'button', 'st-cp-wx-iconbtn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回桌面');
    backBtn.title = '返回桌面';
    backBtn.appendChild(createSvgIcon(doc, 'back', 18, 2.1));
    backBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onSwitchScreen', 'home');
    });
    left.appendChild(backBtn);
    bar.appendChild(left);

    bar.appendChild(makeEl(doc, 'h1', 'st-cp-wx-topbar-title', '朋友圈'));

    const right = makeEl(doc, 'div', 'st-cp-wx-topbar-right');

    const refreshBtn = makeEl(
      doc,
      'button',
      `st-cp-wx-iconbtn${isGenerating ? ' is-spinning' : ''}`
    );
    refreshBtn.type = 'button';
    refreshBtn.disabled = isGenerating;
    refreshBtn.setAttribute('aria-label', '刷新朋友圈');
    refreshBtn.title = '刷新朋友圈';
    refreshBtn.appendChild(createSvgIcon(doc, 'refresh', 18, 2));
    refreshBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onRefreshWeChat', { deliveryMode: local.refreshDeliveryMode });
    });
    right.appendChild(refreshBtn);

    const publishBtn = makeEl(doc, 'button', 'st-cp-wx-iconbtn');
    publishBtn.type = 'button';
    publishBtn.setAttribute('aria-label', '发朋友圈');
    publishBtn.title = '发朋友圈';
    publishBtn.appendChild(createSvgIcon(doc, 'camera', 17, 1.95));
    publishBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openPublishPanel();
    });
    right.appendChild(publishBtn);

    const closeBtn = makeEl(doc, 'button', 'st-cp-wx-iconbtn');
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

  function buildCoverHero(doc, state) {
    const frag = doc.createDocumentFragment();
    const hero = makeEl(doc, 'section', 'st-cp-wx-hero');
    hero.setAttribute('aria-label', '朋友圈封面（轻触可编辑封面与签名）');
    hero.style.cursor = 'pointer';
    hero.addEventListener('click', (e) => {
      e.stopPropagation();
      local.openMenuMomentId = '';
      local.overlay = {
        kind: 'coverEdit',
        coverTitle: state.coverTitle || '',
        signature: state.signature || '',
      };
      rerenderSelf();
    });

    if (state.coverTitle) {
      hero.appendChild(makeEl(doc, 'div', 'st-cp-wx-cover-caption', state.coverTitle));
    }

    const userFloat = makeEl(doc, 'div', 'st-cp-wx-hero-user');
    userFloat.appendChild(makeEl(doc, 'span', 'st-cp-wx-hero-name', lastViewerName));
    userFloat.appendChild(
      buildSquareAvatar(doc, {
        text: lastViewerName,
        color: '#3b7a57',
        extraClass: 'st-cp-wx-hero-avatar',
        imageUrl: resolveCustomAvatarUrl(lastVm?.prefs, { isSelf: true }),
        uploadLabel: lastViewerName || '我',
        onUpload: () => emit('onRequestAvatarUpload', { targetKey: '__self__', label: lastViewerName || '我' }),
      })
    );
    hero.appendChild(userFloat);
    frag.appendChild(hero);

    const sig = makeEl(
      doc,
      'div',
      'st-cp-wx-signature-bar',
      state.signature || '记录日常与生活碎片'
    );
    sig.style.cursor = 'pointer';
    sig.title = '点击编辑个性签名';
    sig.addEventListener('click', (e) => {
      e.stopPropagation();
      local.openMenuMomentId = '';
      local.overlay = {
        kind: 'coverEdit',
        coverTitle: state.coverTitle || '',
        signature: state.signature || '',
      };
      rerenderSelf();
    });
    frag.appendChild(sig);
    return frag;
  }

  function buildImageGrid(doc, moment) {
    const imgs = Array.isArray(moment.images) ? moment.images.slice(0, MAX_WECHAT_IMAGES) : [];
    if (imgs.length === 0) return null;

    let countClass = 'count-multi';
    if (imgs.length === 1) countClass = 'count-1';
    else if (imgs.length === 4) countClass = 'count-4';

    const grid = makeEl(doc, 'div', `st-cp-wx-grid ${countClass}`);

    imgs.forEach((imgItem, idx) => {
      const btn = makeEl(doc, 'button', 'st-cp-wx-photo');
      btn.type = 'button';
      btn.dataset.wxTone = String(hashText(imgItem.caption || `${moment.id}:${idx}`) % 5);
      btn.setAttribute('aria-label', `查看朋友圈图片：${imgItem.caption || `图片 ${idx + 1}`}`);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openImageLightbox(moment, idx);
      });

      const appendSceneFallback = () => {
        btn.classList.add('is-scene-card');
        const scene = makeEl(doc, 'div', 'st-cp-wx-scene-tile');
        scene.appendChild(
          makeEl(
            doc,
            'span',
            'st-cp-wx-scene-tag',
            imgs.length > 1 ? `[图片 ${idx + 1}]` : '[图片]'
          )
        );
        scene.appendChild(
          makeEl(doc, 'div', 'st-cp-wx-scene-caption', imgItem.caption || '朋友圈画面')
        );
        btn.appendChild(scene);
      };

      const safeUrl = safeWeChatUrl(imgItem.url);
      if (safeUrl) {
        const photo = doc.createElement('img');
        photo.src = safeUrl;
        photo.alt = imgItem.caption || '朋友圈图片';
        photo.loading = 'lazy';
        photo.referrerPolicy = 'no-referrer';
        photo.addEventListener('error', () => {
          if (typeof photo.remove === 'function') photo.remove();
          appendSceneFallback();
        });
        btn.appendChild(photo);
      } else {
        appendSceneFallback();
      }

      grid.appendChild(btn);
    });

    return grid;
  }

  function buildInteractionBox(doc, moment) {
    const hasLikes = moment.likes.length > 0;
    const hasComments = moment.comments.length > 0;
    if (!hasLikes && !hasComments) return null;

    const box = makeEl(doc, 'div', 'st-cp-wx-interaction-box');

    if (hasLikes) {
      const likesArea = makeEl(doc, 'div', 'st-cp-wx-likes-area');
      likesArea.appendChild(makeEl(doc, 'span', 'st-cp-wx-heart-text', '♡'));
      const namesWrap = makeEl(doc, 'span');
      moment.likes.forEach((name, idx) => {
        if (idx > 0) {
          namesWrap.appendChild(makeEl(doc, 'span', 'st-cp-wx-like-comma', ', '));
        }
        namesWrap.appendChild(makeEl(doc, 'span', 'st-cp-wx-like-name', name));
      });
      likesArea.appendChild(namesWrap);
      box.appendChild(likesArea);
    }

    if (hasLikes && hasComments) {
      box.appendChild(makeEl(doc, 'div', 'st-cp-wx-divider'));
    }

    if (hasComments) {
      const commentsArea = makeEl(doc, 'div', 'st-cp-wx-comments-area');
      for (const c of moment.comments) {
        const rowWrap = makeEl(doc, 'div', 'st-cp-wx-comment-row');
        rowWrap.dataset.commentRowId = c.id;

        const row = makeEl(doc, 'button', 'st-cp-wx-comment-item');
        row.type = 'button';
        row.dataset.commentId = c.id;
        row.setAttribute(
          'aria-label',
          `回复 ${c.author}：${splitWeChatTranslation(c.content).original}`
        );

        row.appendChild(makeEl(doc, 'span', 'st-cp-wx-comment-name', c.author));
        if (c.target) {
          row.appendChild(makeEl(doc, 'span', 'st-cp-wx-reply-word', '回复'));
          row.appendChild(makeEl(doc, 'span', 'st-cp-wx-comment-name', c.target));
        }
        const bodyTxt = resolveCommentDisplayText(c.content, `cmt:${c.id}`);
        row.appendChild(doc.createTextNode(`: ${bodyTxt}`));

        row.addEventListener('click', (e) => {
          e.stopPropagation();
          const replyTarget =
            c.author.toLowerCase() === lastViewerName.toLowerCase() || c.author === '我'
              ? ''
              : c.author;
          openCommentComposer(moment, replyTarget);
        });

        const delCmtBtn = makeEl(doc, 'button', 'st-cp-wx-comment-del', '删除');
        delCmtBtn.type = 'button';
        delCmtBtn.title = '删除这条评论';
        delCmtBtn.setAttribute('aria-label', `删除 ${c.author} 的朋友圈评论`);
        delCmtBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          emit('onDeleteWeChatComment', { momentId: moment.id, commentId: c.id });
        });

        rowWrap.appendChild(row);
        rowWrap.appendChild(delCmtBtn);
        commentsArea.appendChild(rowWrap);
      }
      box.appendChild(commentsArea);
    }

    return box;
  }

  function buildMomentItem(doc, moment) {
    const item = makeEl(doc, 'article', 'st-cp-wx-item');
    item.dataset.momentId = moment.id;

    item.appendChild(
      buildSquareAvatar(doc, {
        text: moment.avatarText || moment.authorName,
        color: moment.avatarColor,
        imageUrl: resolveCustomAvatarUrl(lastVm?.prefs, {
          isSelf: Boolean(moment.isPlayerPost),
          name: moment.authorName,
        }),
        uploadLabel: moment.authorName,
        onUpload: () => emit('onRequestAvatarUpload', {
          targetKey: moment.isPlayerPost ? '__self__' : buildPersonAvatarKey(moment.authorName),
          label: moment.authorName,
        }),
      })
    );

    const content = makeEl(doc, 'div', 'st-cp-wx-content');
    content.appendChild(makeEl(doc, 'div', 'st-cp-wx-name', moment.authorName));

    if (moment.text) {
      content.appendChild(buildTranslatableMomentText(doc, moment.text, `moment:${moment.id}`));
    }

    const gridEl = buildImageGrid(doc, moment);
    if (gridEl) content.appendChild(gridEl);

    // Bottom `.meta-row`: time + location + own edit/delete on left, `••` action button & `#4c4c4c` capsule on right
    const metaRow = makeEl(doc, 'div', 'st-cp-wx-meta-row');
    const metaLeft = makeEl(doc, 'div', 'st-cp-wx-meta-left');
    metaLeft.appendChild(makeEl(doc, 'span', 'st-cp-wx-time', moment.timeLabel));

    if (moment.location) {
      metaLeft.appendChild(makeEl(doc, 'span', 'st-cp-wx-location', moment.location));
    }
    if (moment.visibility === 'private') {
      metaLeft.appendChild(makeEl(doc, 'span', 'st-cp-wx-time', '🔒 仅自己'));
    }

    if (isOwnMoment(moment)) {
      const editBtn = makeEl(doc, 'button', 'st-cp-wx-meta-link', '编辑');
      editBtn.type = 'button';
      editBtn.setAttribute('aria-label', `编辑动态 ${moment.id}`);
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openEditDrawer(moment);
      });
      metaLeft.appendChild(editBtn);
    }
    const delBtn = makeEl(doc, 'button', 'st-cp-wx-meta-link st-cp-wx-meta-link--danger', '删除');
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', `删除朋友圈动态 ${moment.authorName}`);
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      local.openMenuMomentId = '';
      emit('onDeleteWeChatMoment', { momentId: moment.id });
    });
    metaLeft.appendChild(delBtn);
    metaRow.appendChild(metaLeft);

    const metaRight = makeEl(doc, 'div', 'st-cp-wx-meta-right');
    if (local.openMenuMomentId === moment.id) {
      const liked = hasViewerLiked(moment);
      const popover = makeEl(doc, 'div', 'st-cp-wx-popover');
      popover.setAttribute('role', 'menu');

      const likeActionBtn = makeEl(doc, 'button', 'st-cp-wx-popover-btn');
      likeActionBtn.type = 'button';
      likeActionBtn.setAttribute('aria-label', liked ? '取消点赞' : '点赞');
      likeActionBtn.appendChild(createSvgIcon(doc, 'heart', 14, 2));
      likeActionBtn.appendChild(makeEl(doc, 'span', '', liked ? '取消' : '赞'));
      likeActionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        local.openMenuMomentId = '';
        emit('onToggleWeChatLike', { momentId: moment.id });
        rerenderSelf();
      });
      popover.appendChild(likeActionBtn);

      popover.appendChild(makeEl(doc, 'span', 'st-cp-wx-popover-sep'));

      const cmtActionBtn = makeEl(doc, 'button', 'st-cp-wx-popover-btn');
      cmtActionBtn.type = 'button';
      cmtActionBtn.setAttribute('aria-label', '发表评论');
      cmtActionBtn.appendChild(createSvgIcon(doc, 'comment', 14, 2));
      cmtActionBtn.appendChild(makeEl(doc, 'span', '', '评论'));
      cmtActionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCommentComposer(moment, '');
      });
      popover.appendChild(cmtActionBtn);

      popover.appendChild(makeEl(doc, 'span', 'st-cp-wx-popover-sep'));

      const shareActionBtn = makeEl(doc, 'button', 'st-cp-wx-popover-btn');
      shareActionBtn.type = 'button';
      shareActionBtn.setAttribute('aria-label', '转发朋友圈到信息');
      shareActionBtn.appendChild(createSvgIcon(doc, 'share', 14, 2));
      shareActionBtn.appendChild(makeEl(doc, 'span', '', '转发'));
      shareActionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        local.openMenuMomentId = '';
        const lines = [];
        const origBody = splitWeChatTranslation(moment.text).original.trim();
        if (origBody) lines.push(origBody);
        if (Array.isArray(moment.images) && moment.images.length > 0) {
          lines.push(`[配图：${moment.images.map((img, i) => img?.caption || `图片${i + 1}`).join('；')}]`);
        }
        if (moment.location) {
          lines.push(`[定位：${moment.location}]`);
        }
        if (Array.isArray(moment.likes) && moment.likes.length > 0) {
          lines.push(`[♡ 点赞：${moment.likes.join('、')}]`);
        }
        if (Array.isArray(moment.comments) && moment.comments.length > 0) {
          lines.push('');
          lines.push(`【评论区 (${moment.comments.length})】`);
          for (const c of moment.comments) {
            const cOrig = splitWeChatTranslation(c.content).original.trim();
            if (!cOrig) continue;
            lines.push(`• ${c.author}${c.target ? ` 回复 ${c.target}` : ''}：${cOrig}`);
          }
        }
        emit('onOpenShareToIMessage', {
          appId: 'wechat',
          appLabel: '朋友圈',
          itemId: moment.id,
          author: moment.authorName,
          snippet: lines.join('\n').trim() || '分享了一条朋友圈动态',
        });
        rerenderSelf();
      });
      popover.appendChild(shareActionBtn);

      metaRight.appendChild(popover);
    }

    const dotsBtn = makeEl(doc, 'button', 'st-cp-wx-action-btn');
    dotsBtn.type = 'button';
    dotsBtn.setAttribute('aria-label', `互动菜单 ${moment.authorName}`);
    dotsBtn.setAttribute(
      'aria-expanded',
      local.openMenuMomentId === moment.id ? 'true' : 'false'
    );
    dotsBtn.appendChild(makeEl(doc, 'span', 'st-cp-wx-dot'));
    dotsBtn.appendChild(makeEl(doc, 'span', 'st-cp-wx-dot'));
    dotsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      local.openMenuMomentId = local.openMenuMomentId === moment.id ? '' : moment.id;
      rerenderSelf();
    });
    metaRight.appendChild(dotsBtn);

    metaRow.appendChild(metaRight);
    content.appendChild(metaRow);

    const interactionEl = buildInteractionBox(doc, moment);
    if (interactionEl) content.appendChild(interactionEl);

    item.appendChild(content);
    return item;
  }

  /* ------------------------------------------------------------------------ *
   * Bottom Comment Bar, Publish Sheet, Edit Drawer & Lightbox
   * ------------------------------------------------------------------------ */

  function buildCommentBar(doc, isGenerating) {
    if (!local.commentBox) return null;
    const cb = local.commentBox;

    const wrap = makeEl(doc, 'div', 'st-cp-wx-comment-bar');
    wrap.addEventListener('click', (e) => e.stopPropagation());

    const top = makeEl(doc, 'div', 'st-cp-wx-comment-bar-top');
    top.appendChild(
      makeEl(
        doc,
        'span',
        '',
        cb.target ? `回复 ${cb.target}` : `评论 ${cb.momentAuthor} 的朋友圈`
      )
    );

    const controls = makeEl(doc, 'div', 'st-cp-wx-topbar-right');
    const cancelBtn = makeEl(doc, 'button', 'st-cp-wx-meta-link', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.commentBox = null;
      rerenderSelf();
    });
    controls.appendChild(cancelBtn);
    top.appendChild(controls);
    wrap.appendChild(top);

    const form = makeEl(doc, 'form', 'st-cp-wx-comment-form');
    const input = makeEl(doc, 'input', 'st-cp-wx-comment-input');
    input.type = 'text';
    input.placeholder = cb.target ? `回复 ${cb.target}：` : '评论…';
    input.value = cb.draft || '';
    input.setAttribute('aria-label', '朋友圈评论输入');
    input.setAttribute('data-wx-focus', 'comment-input');
    input.addEventListener('input', () => {
      cb.draft = input.value;
    });
    form.appendChild(input);

    const sendBtn = makeEl(doc, 'button', 'st-cp-wx-green-btn', '发送');
    sendBtn.type = 'submit';
    sendBtn.disabled = isGenerating;
    form.appendChild(sendBtn);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const content = String(cb.draft || input.value || '').trim();
      if (!content) {
        toast('请输入评论内容', 'info');
        return;
      }
      const payload = {
        momentId: cb.momentId,
        target: cb.target || '',
        content,
        deliveryMode: 'silent_refresh',
      };
      local.commentBox = null;
      emit('onCommentWeChatMoment', payload);
      rerenderSelf();
    });
    wrap.appendChild(form);
    return wrap;
  }

  function buildPublishOverlay(doc, isGenerating) {
    const pub = local.overlay;
    const overlay = makeEl(doc, 'div', 'st-cp-wx-overlay st-cp-wx-overlay--full');
    const panel = makeEl(doc, 'div', 'st-cp-wx-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '发表朋友圈');

    const head = makeEl(doc, 'div', 'st-cp-wx-panel-head');
    const cancelBtn = makeEl(doc, 'button', 'st-cp-wx-ghost-btn', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.overlay = null;
      rerenderSelf();
    });
    head.appendChild(cancelBtn);

    head.appendChild(makeEl(doc, 'h2', 'st-cp-wx-panel-title', '发表朋友圈'));

    const submitBtn = makeEl(doc, 'button', 'st-cp-wx-green-btn', '发表');
    submitBtn.type = 'button';
    submitBtn.disabled = isGenerating;
    submitBtn.addEventListener('click', () => {
      const text = String(pub.text || '').trim();
      const cleanImages = pub.images
        .map((img, idx) => ({
          id: `wxp_img_${idx + 1}`,
          caption: String(img.caption || '').trim(),
          url: safeWeChatUrl(img.url || ''),
        }))
        .filter((img) => img.caption || img.url)
        .slice(0, MAX_WECHAT_IMAGES);

      if (!text && cleanImages.length === 0) {
        toast('请写点想法或添加至少一张配图画面', 'info');
        return;
      }

      const payload = {
        text,
        images: cleanImages,
        location: String(pub.location || '').trim(),
        visibility: pub.visibility || 'public',
        deliveryMode: 'silent_refresh',
      };
      local.overlay = null;
      emit('onPublishWeChatMoment', payload);
      rerenderSelf();
    });
    head.appendChild(submitBtn);
    panel.appendChild(head);

    const body = makeEl(doc, 'div', 'st-cp-wx-panel-body');

    const textField = makeEl(doc, 'div', 'st-cp-wx-field');
    textField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '这一刻的想法'));
    const textarea = makeEl(doc, 'textarea', 'st-cp-wx-textarea');
    textarea.placeholder = '记录此刻的生活日常或碎碎念…';
    textarea.value = pub.text;
    textarea.setAttribute('aria-label', '朋友圈正文');
    textarea.setAttribute('data-wx-focus', 'publish-text');
    textarea.addEventListener('input', () => {
      pub.text = textarea.value;
    });
    textField.appendChild(textarea);
    body.appendChild(textField);

    // Images list (up to 9 scene descriptions / optional HTTPS URLs)
    const imgField = makeEl(doc, 'div', 'st-cp-wx-field');
    const imgLabelRow = makeEl(doc, 'div', 'st-cp-wx-label-row');
    imgLabelRow.appendChild(
      makeEl(doc, 'span', 'st-cp-wx-label', `配图画面描述 (${pub.images.length}/${MAX_WECHAT_IMAGES})`)
    );
    imgField.appendChild(imgLabelRow);

    const chipList = makeEl(doc, 'div', 'st-cp-wx-chip-list');
    pub.images.forEach((img, idx) => {
      const row = makeEl(doc, 'div', 'st-cp-wx-img-edit-row');
      const capInput = makeEl(doc, 'input', 'st-cp-wx-input');
      capInput.type = 'text';
      capInput.placeholder = `图 ${idx + 1} 画面描述（或 HTTPS 图片链接）`;
      capInput.value = img.caption || img.url || '';
      capInput.setAttribute('data-wx-focus', `publish-img-${idx}`);
      capInput.addEventListener('input', () => {
        const val = capInput.value;
        const asUrl = safeWeChatUrl(val);
        if (asUrl) {
          img.url = asUrl;
          img.caption = '朋友圈配图';
        } else {
          img.caption = val;
          img.url = '';
        }
      });
      row.appendChild(capInput);

      const delImg = makeEl(doc, 'button', 'st-cp-wx-mini-del', '✕');
      delImg.type = 'button';
      delImg.setAttribute('aria-label', `移除图 ${idx + 1}`);
      delImg.addEventListener('click', () => {
        pub.images.splice(idx, 1);
        rerenderSelf();
      });
      row.appendChild(delImg);
      chipList.appendChild(row);
    });
    imgField.appendChild(chipList);

    if (pub.images.length < MAX_WECHAT_IMAGES) {
      const addImgBtn = makeEl(doc, 'button', 'st-cp-wx-add-row-btn', '+ 添加配图画面（最多 9 张）');
      addImgBtn.type = 'button';
      addImgBtn.addEventListener('click', () => {
        pub.images.push({ caption: '', url: '' });
        rerenderSelf();
      });
      imgField.appendChild(addImgBtn);
    }
    body.appendChild(imgField);

    const wxKnown = [];
    const seenWx = new Set();
    const pushWxPerson = (n) => {
      const clean = str(n).trim();
      if (!clean || clean.toLowerCase() === str(lastVm?.userName).trim().toLowerCase()) return;
      const k = clean.toLowerCase();
      if (seenWx.has(k)) return;
      seenWx.add(k);
      wxKnown.push(clean);
    };
    for (const n of (Array.isArray(lastVm?.knownContacts) ? lastVm.knownContacts : [])) pushWxPerson(n);
    if (lastState?.moments) {
      for (const m of lastState.moments) if (m && !m.isMine) pushWxPerson(m.authorName);
    }
    if (wxKnown.length > 0) {
      const atField = makeEl(doc, 'div', 'st-cp-wx-field');
      atField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '提醒谁看 / @熟人（点击一键插入）'));
      const chipWrap = makeEl(doc, 'div', 'st-cp-wx-mention-chips');
      for (const name of wxKnown.slice(0, 7)) {
        const token = `@${name}`;
        const active = str(pub.text).includes(token);
        const btn = makeEl(doc, 'button', `st-cp-wx-mention-chip${active ? ' is-active' : ''}`, token);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          const cur = str(pub.text);
          if (!cur.includes(token)) {
            const sep = cur && !/\s$/.test(cur) ? ' ' : '';
            pub.text = `${cur}${sep}${token} `;
          }
          rerenderSelf();
        });
        chipWrap.appendChild(btn);
      }
      atField.appendChild(chipWrap);
      body.appendChild(atField);
    }

    const locField = makeEl(doc, 'div', 'st-cp-wx-field');
    locField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '所在位置（选填）'));
    const locInput = makeEl(doc, 'input', 'st-cp-wx-input');
    locInput.type = 'text';
    locInput.placeholder = '例如：横店 · 某某路';
    locInput.value = pub.location;
    locInput.setAttribute('data-wx-focus', 'publish-location');
    locInput.addEventListener('input', () => {
      pub.location = locInput.value;
    });
    locField.appendChild(locInput);
    body.appendChild(locField);

    const visField = makeEl(doc, 'div', 'st-cp-wx-field');
    visField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '谁可以看'));
    const visSelect = makeEl(doc, 'select', 'st-cp-wx-select');
    visSelect.setAttribute('aria-label', '可见范围');
    for (const [val, label] of [
      ['public', '公开（所有朋友可见）'],
      ['friends', '仅熟人好友可见'],
      ['private', '私密（仅自己可见）'],
    ]) {
      const opt = makeEl(doc, 'option', '', label);
      opt.value = val;
      if (pub.visibility === val) opt.selected = true;
      visSelect.appendChild(opt);
    }
    visSelect.addEventListener('change', () => {
      pub.visibility = visSelect.value;
    });
    visField.appendChild(visSelect);
    body.appendChild(visField);

    panel.appendChild(body);
    overlay.appendChild(panel);
    return overlay;
  }

  function buildEditDrawerOverlay(doc) {
    const ed = local.overlay;
    const overlay = makeEl(doc, 'div', 'st-cp-wx-overlay');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        local.overlay = null;
        rerenderSelf();
      }
    });

    const drawer = makeEl(doc, 'div', 'st-cp-wx-drawer');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', '编辑朋友圈动态');

    const head = makeEl(doc, 'div', 'st-cp-wx-panel-head');
    const cancelBtn = makeEl(doc, 'button', 'st-cp-wx-ghost-btn', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.overlay = null;
      rerenderSelf();
    });
    head.appendChild(cancelBtn);
    head.appendChild(makeEl(doc, 'h2', 'st-cp-wx-panel-title', '编辑当前动态'));

    const saveBtn = makeEl(doc, 'button', 'st-cp-wx-green-btn', '保存');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', () => {
      const patch = {
        text: String(ed.text || '').trim(),
        timeLabel: String(ed.timeLabel || '').trim() || '刚刚',
        location: String(ed.location || '').trim(),
        visibility: ed.visibility || 'public',
        likes: String(ed.likesText || '').trim(),
        images: ed.images
          .map((img, i) => ({
            id: img.id || `wxe_img_${i + 1}`,
            caption: String(img.caption || '').trim(),
            url: safeWeChatUrl(img.url || ''),
          }))
          .filter((img) => img.caption || img.url),
        comments: ed.comments
          .map((c, i) => ({
            id: c.id || `wxe_cmt_${i + 1}`,
            author: String(c.author || '').trim(),
            target: String(c.target || '').trim(),
            content: String(c.content || '').trim(),
          }))
          .filter((c) => c.author && c.content),
      };
      const targetMomentId = ed.momentId;
      if (doc && doc.activeElement && drawer.contains(doc.activeElement) && typeof doc.activeElement.blur === 'function') {
        try { doc.activeElement.blur(); } catch { /* ignore */ }
      }
      local.overlay = null;
      const vmBefore = lastVm;
      emit('onEditWeChatMoment', {
        momentId: targetMomentId,
        ...patch,
        patch,
      });
      if (lastVm === vmBefore) rerenderSelf();
    });
    head.appendChild(saveBtn);
    drawer.appendChild(head);

    const body = makeEl(doc, 'div', 'st-cp-wx-panel-body');

    // Text
    const textField = makeEl(doc, 'div', 'st-cp-wx-field');
    textField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '正文'));
    const textarea = makeEl(doc, 'textarea', 'st-cp-wx-textarea');
    textarea.value = ed.text;
    textarea.setAttribute('data-wx-focus', 'edit-text');
    textarea.addEventListener('input', () => {
      ed.text = textarea.value;
    });
    textField.appendChild(textarea);
    body.appendChild(textField);

    // Time & Location
    const timeField = makeEl(doc, 'div', 'st-cp-wx-field');
    timeField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '时间'));
    const timeInput = makeEl(doc, 'input', 'st-cp-wx-input');
    timeInput.type = 'text';
    timeInput.value = ed.timeLabel;
    timeInput.setAttribute('data-wx-focus', 'edit-time');
    timeInput.addEventListener('input', () => {
      ed.timeLabel = timeInput.value;
    });
    timeField.appendChild(timeInput);
    body.appendChild(timeField);

    const locField = makeEl(doc, 'div', 'st-cp-wx-field');
    locField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '地点（选填）'));
    const locInput = makeEl(doc, 'input', 'st-cp-wx-input');
    locInput.type = 'text';
    locInput.value = ed.location;
    locInput.setAttribute('data-wx-focus', 'edit-location');
    locInput.addEventListener('input', () => {
      ed.location = locInput.value;
    });
    locField.appendChild(locInput);
    body.appendChild(locField);

    const visField = makeEl(doc, 'div', 'st-cp-wx-field');
    visField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '可见范围'));
    const visSelect = makeEl(doc, 'select', 'st-cp-wx-select');
    for (const [val, label] of [
      ['public', '公开'],
      ['friends', '仅好友可见'],
      ['private', '私密（仅自己可见）'],
    ]) {
      const opt = makeEl(doc, 'option', '', label);
      opt.value = val;
      if (ed.visibility === val) opt.selected = true;
      visSelect.appendChild(opt);
    }
    visSelect.addEventListener('change', () => {
      ed.visibility = visSelect.value;
    });
    visField.appendChild(visSelect);
    body.appendChild(visField);

    // Images editor
    const imgField = makeEl(doc, 'div', 'st-cp-wx-field');
    imgField.appendChild(
      makeEl(doc, 'span', 'st-cp-wx-label', `图片画面（${ed.images.length}/${MAX_WECHAT_IMAGES}）`)
    );
    const imgList = makeEl(doc, 'div', 'st-cp-wx-chip-list');
    ed.images.forEach((img, idx) => {
      const row = makeEl(doc, 'div', 'st-cp-wx-img-edit-row');
      const inp = makeEl(doc, 'input', 'st-cp-wx-input');
      inp.type = 'text';
      inp.value = img.caption || img.url || '';
      inp.addEventListener('input', () => {
        const asUrl = safeWeChatUrl(inp.value);
        if (asUrl) {
          img.url = asUrl;
          img.caption = '朋友圈配图';
        } else {
          img.caption = inp.value;
          img.url = '';
        }
      });
      row.appendChild(inp);

      const delBtn = makeEl(doc, 'button', 'st-cp-wx-mini-del', '✕');
      delBtn.type = 'button';
      delBtn.addEventListener('click', () => {
        ed.images.splice(idx, 1);
        rerenderSelf();
      });
      row.appendChild(delBtn);
      imgList.appendChild(row);
    });
    imgField.appendChild(imgList);
    if (ed.images.length < MAX_WECHAT_IMAGES) {
      const addImg = makeEl(doc, 'button', 'st-cp-wx-add-row-btn', '+ 添加图片画面');
      addImg.type = 'button';
      addImg.addEventListener('click', () => {
        ed.images.push({ id: '', caption: '', url: '' });
        rerenderSelf();
      });
      imgField.appendChild(addImg);
    }
    body.appendChild(imgField);

    // Likes editor (matching 版2最终版.html)
    const likesField = makeEl(doc, 'div', 'st-cp-wx-field');
    likesField.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '点赞人（逗号或空格分隔）'));
    const likesInput = makeEl(doc, 'input', 'st-cp-wx-input');
    likesInput.type = 'text';
    likesInput.value = ed.likesText;
    likesInput.setAttribute('data-wx-focus', 'edit-likes');
    likesInput.addEventListener('input', () => {
      ed.likesText = likesInput.value;
    });
    likesField.appendChild(likesInput);
    body.appendChild(likesField);

    // Comments editor (matching 版2最终版.html)
    const cmtField = makeEl(doc, 'div', 'st-cp-wx-field');
    cmtField.appendChild(makeEl(doc, 'span', 'st-cp-wx-label', '评论区'));
    const cmtList = makeEl(doc, 'div', 'st-cp-wx-chip-list');
    ed.comments.forEach((c, idx) => {
      const row = makeEl(doc, 'div', 'st-cp-wx-cmt-edit-row');

      const inpAuthor = makeEl(doc, 'input', 'st-cp-wx-input');
      inpAuthor.type = 'text';
      inpAuthor.placeholder = '评论人';
      inpAuthor.style.flex = '3';
      inpAuthor.value = c.author;
      inpAuthor.addEventListener('input', () => {
        c.author = inpAuthor.value;
      });
      row.appendChild(inpAuthor);

      const inpTarget = makeEl(doc, 'input', 'st-cp-wx-input');
      inpTarget.type = 'text';
      inpTarget.placeholder = '回复(选填)';
      inpTarget.style.flex = '3';
      inpTarget.value = c.target;
      inpTarget.addEventListener('input', () => {
        c.target = inpTarget.value;
      });
      row.appendChild(inpTarget);

      const inpContent = makeEl(doc, 'input', 'st-cp-wx-input');
      inpContent.type = 'text';
      inpContent.placeholder = '评论内容';
      inpContent.style.flex = '5';
      inpContent.value = c.content;
      inpContent.addEventListener('input', () => {
        c.content = inpContent.value;
      });
      row.appendChild(inpContent);

      const delBtn = makeEl(doc, 'button', 'st-cp-wx-mini-del', '✕');
      delBtn.type = 'button';
      delBtn.addEventListener('click', () => {
        ed.comments.splice(idx, 1);
        rerenderSelf();
      });
      row.appendChild(delBtn);

      cmtList.appendChild(row);
    });
    cmtField.appendChild(cmtList);

    const addCmtBtn = makeEl(doc, 'button', 'st-cp-wx-add-row-btn', '+ 添加一条评论');
    addCmtBtn.type = 'button';
    addCmtBtn.addEventListener('click', () => {
      ed.comments.push({ id: '', author: '', target: '', content: '' });
      rerenderSelf();
    });
    cmtField.appendChild(addCmtBtn);
    body.appendChild(cmtField);

    drawer.appendChild(body);

    const foot = makeEl(doc, 'div', 'st-cp-wx-panel-foot');
    const delMomentBtn = makeEl(doc, 'button', 'st-cp-wx-danger-btn', '删除此动态');
    delMomentBtn.type = 'button';
    delMomentBtn.addEventListener('click', () => {
      const targetId = ed.momentId;
      local.overlay = null;
      emit('onDeleteWeChatMoment', { momentId: targetId });
      rerenderSelf();
    });
    foot.appendChild(delMomentBtn);
    drawer.appendChild(foot);

    overlay.appendChild(drawer);
    return overlay;
  }

  function buildLightboxOverlay(doc) {
    const lb = local.overlay;
    const current = lb.images[lb.index] || lb.images[0];
    const box = makeEl(doc, 'div', 'st-cp-wx-lightbox');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', '朋友圈图片预览');

    const top = makeEl(doc, 'div', 'st-cp-wx-lightbox-top');
    top.appendChild(
      makeEl(
        doc,
        'span',
        '',
        `${lb.authorName} · ${lb.timeLabel} (${lb.index + 1}/${lb.images.length})`
      )
    );
    const closeBtn = makeEl(doc, 'button', 'st-cp-wx-iconbtn');
    closeBtn.type = 'button';
    closeBtn.style.color = '#ffffff';
    closeBtn.setAttribute('aria-label', '关闭图片预览');
    closeBtn.appendChild(createSvgIcon(doc, 'close', 18, 2));
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      local.overlay = null;
      rerenderSelf();
    });
    top.appendChild(closeBtn);
    box.appendChild(top);

    const stage = makeEl(doc, 'div', 'st-cp-wx-lightbox-stage');
    const safeUrl = safeWeChatUrl(current?.url || '');
    if (safeUrl) {
      const img = doc.createElement('img');
      img.src = safeUrl;
      img.alt = current?.caption || '朋友圈图片';
      stage.appendChild(img);
    } else {
      const card = makeEl(doc, 'div', 'st-cp-wx-lightbox-card');
      card.textContent = current?.caption || '朋友圈画面';
      stage.appendChild(card);
    }
    box.appendChild(stage);

    const foot = makeEl(doc, 'div', 'st-cp-wx-lightbox-foot');
    foot.appendChild(makeEl(doc, 'span', '', lb.location || current?.caption || ''));
    if (lb.images.length > 1) {
      const pager = makeEl(doc, 'div', 'st-cp-wx-topbar-right');
      const prevBtn = makeEl(doc, 'button', 'st-cp-wx-ghost-btn', '上一张');
      prevBtn.type = 'button';
      prevBtn.style.color = '#ffffff';
      prevBtn.disabled = lb.index <= 0;
      prevBtn.addEventListener('click', () => {
        lb.index = Math.max(0, lb.index - 1);
        rerenderSelf();
      });
      pager.appendChild(prevBtn);

      const nextBtn = makeEl(doc, 'button', 'st-cp-wx-ghost-btn', '下一张');
      nextBtn.type = 'button';
      nextBtn.style.color = '#ffffff';
      nextBtn.disabled = lb.index >= lb.images.length - 1;
      nextBtn.addEventListener('click', () => {
        lb.index = Math.min(lb.images.length - 1, lb.index + 1);
        rerenderSelf();
      });
      pager.appendChild(nextBtn);
      foot.appendChild(pager);
    }
    box.appendChild(foot);

    return box;
  }

  function buildCoverEditOverlay(doc) {
    const cv = local.overlay;
    const overlay = makeEl(doc, 'div', 'st-cp-wx-overlay');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        local.overlay = null;
        rerenderSelf();
      }
    });

    const drawer = makeEl(doc, 'div', 'st-cp-wx-drawer');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', '编辑朋友圈封面与签名');

    const head = makeEl(doc, 'div', 'st-cp-wx-panel-head');
    const cancelBtn = makeEl(doc, 'button', 'st-cp-wx-ghost-btn', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.overlay = null;
      rerenderSelf();
    });
    head.appendChild(cancelBtn);
    head.appendChild(makeEl(doc, 'h2', 'st-cp-wx-panel-title', '朋友圈封面与签名'));

    const saveBtn = makeEl(doc, 'button', 'st-cp-wx-green-btn', '保存');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', () => {
      const coverTitle = String(cv.coverTitle || '').trim();
      const signature = String(cv.signature || '').trim();
      if (doc && doc.activeElement && drawer.contains(doc.activeElement) && typeof doc.activeElement.blur === 'function') {
        try { doc.activeElement.blur(); } catch { /* ignore */ }
      }
      local.overlay = null;
      const vmBefore = lastVm;
      emit('onEditWeChatMoment', {
        coverTitle,
        signature,
        patch: { coverTitle, signature },
      });
      if (lastVm === vmBefore) rerenderSelf();
    });
    head.appendChild(saveBtn);
    drawer.appendChild(head);

    const body = makeEl(doc, 'div', 'st-cp-wx-panel-body');
    const f1 = makeEl(doc, 'div', 'st-cp-wx-field');
    f1.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '封面标题'));
    const inp1 = makeEl(doc, 'input', 'st-cp-wx-input');
    inp1.type = 'text';
    inp1.value = cv.coverTitle;
    inp1.setAttribute('data-wx-focus', 'cover-title');
    inp1.addEventListener('input', () => {
      cv.coverTitle = inp1.value;
    });
    f1.appendChild(inp1);
    body.appendChild(f1);

    const f2 = makeEl(doc, 'div', 'st-cp-wx-field');
    f2.appendChild(makeEl(doc, 'label', 'st-cp-wx-label', '个性签名'));
    const inp2 = makeEl(doc, 'input', 'st-cp-wx-input');
    inp2.type = 'text';
    inp2.value = cv.signature;
    inp2.setAttribute('data-wx-focus', 'cover-sig');
    inp2.addEventListener('input', () => {
      cv.signature = inp2.value;
    });
    f2.appendChild(inp2);
    body.appendChild(f2);

    drawer.appendChild(body);
    overlay.appendChild(drawer);
    return overlay;
  }

  function buildOverlay(doc, isGenerating) {
    if (!local.overlay) return null;
    if (local.overlay.kind === 'publish') return buildPublishOverlay(doc, isGenerating);
    if (local.overlay.kind === 'edit') return buildEditDrawerOverlay(doc);
    if (local.overlay.kind === 'coverEdit') return buildCoverEditOverlay(doc);
    if (local.overlay.kind === 'lightbox') return buildLightboxOverlay(doc);
    return null;
  }

  /* ------------------------------------------------------------------------ *
   * Main Render Entry
   * ------------------------------------------------------------------------ */

  function render(vm, callbacks) {
    lastVm = vm;
    lastCallbacks = isObj(callbacks) ? callbacks : {};
    const doc = resolveDoc();
    if (!doc) {
      throw new Error('WeChat Moments UI requires a valid Document via getDoc().');
    }

    saveCurrentScroll();
    const focusInfo = captureFocus(doc);

    if (!rootEl || rootEl.ownerDocument !== doc) {
      rootEl = doc.createElement('section');
      rootEl.className = 'st-cp-app st-cp-wx';
      rootEl.setAttribute('aria-label', '微信朋友圈');
      rootEl.addEventListener('click', () => {
        if (local.openMenuMomentId) {
          local.openMenuMomentId = '';
          rerenderSelf();
        }
      });
    }

    const nextLang = vm?.prefs?.defaultLanguage === 'zh' ? 'zh' : 'en';
    if (nextLang !== local.defaultLang) {
      local.defaultLang = nextLang;
      local.translatedKeys.clear();
    }

    lastViewerName = str(vm?.userName || vm?.chatState?.userName || '玩家').trim() || '玩家';
    const rawWx = isObj(vm?.chatState?.apps?.wechat)
      ? vm.chatState.apps.wechat
      : isObj(vm?.wechat)
        ? vm.wechat
        : null;
    const state = rawWx
      ? normalizeWeChatState(rawWx, lastViewerName)
      : createFreshWeChatState();
    lastState = state;

    const isGenerating = Boolean(vm?.isGenerating);
    const generatingLabel = str(vm?.generatingLabel);

    rootEl.dataset.wxLang = local.defaultLang;

    const children = [];
    children.push(buildTopbar(doc, isGenerating));

    const scrollEl = makeEl(doc, 'div', 'st-cp-wx-scroll');
    scrollEl.appendChild(buildCoverHero(doc, state));

    if (isGenerating) {
      const loading = makeEl(doc, 'div', 'st-cp-wx-banner st-cp-wx-banner--loading');
      loading.appendChild(makeEl(doc, 'span', 'st-cp-wx-spinner'));
      loading.appendChild(
        makeEl(doc, 'span', '', generatingLabel.trim() || '正在刷新熟人朋友圈动态…')
      );
      scrollEl.appendChild(loading);
    }
    if (state.lastError) {
      scrollEl.appendChild(
        makeEl(doc, 'div', 'st-cp-wx-banner st-cp-wx-banner--error', state.lastError)
      );
    }

    const feed = makeEl(doc, 'div', 'st-cp-wx-feed');
    if (state.moments.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-wx-empty');
      empty.appendChild(makeEl(doc, 'div', 'st-cp-wx-empty-title', '朋友圈还没有动态'));
      empty.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-wx-empty-sub',
          '点击右上角刷新同步好友动态，或点相机图标发一条新朋友圈。'
        )
      );
      const cta = makeEl(doc, 'div', 'st-cp-wx-empty-cta');
      const refreshBtn = makeEl(doc, 'button', 'st-cp-wx-green-btn', '刷新朋友圈');
      refreshBtn.type = 'button';
      refreshBtn.addEventListener('click', () => {
        emit('onRefreshWeChat', { deliveryMode: local.refreshDeliveryMode });
      });
      cta.appendChild(refreshBtn);
      empty.appendChild(cta);
      feed.appendChild(empty);
    } else {
      for (const moment of state.moments) {
        feed.appendChild(buildMomentItem(doc, moment));
      }
    }
    scrollEl.appendChild(feed);
    children.push(scrollEl);

    const commentBarEl = buildCommentBar(doc, isGenerating);
    if (commentBarEl) children.push(commentBarEl);

    const overlayEl = buildOverlay(doc, isGenerating);
    if (overlayEl) children.push(overlayEl);

    rootEl.replaceChildren(...children);
    restoreScroll(scrollEl, 'moments');
    restoreFocus(doc, focusInfo);
    return rootEl;
  }

  return {
    render,
    resetState,
  };
}
