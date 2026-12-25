/**
 * 赛博小手机 (Cyber Phone) · Dock「相册 (Photos)」子应用
 *
 * 核心能力：
 *   - 按当前聊天隔离展示全部生图产物（头像 / 社交配图 / 私聊图片 / 未引用历史图）
 *   - 实时统计图片数量与估算体积，支持一键清理未引用历史图（重 Roll 备选图）
 *   - 支持多选批量删除与单张删除，区分本聊天原生文件（直接物理真删磁盘）与父分支继承文件（默认保护原分支）
 *   - 详情灯箱展示高清原图、来源、画师串、Seed、Prompt（一键复制）及「重新应用这张图」
 *
 * 安全规范：100% 纯 DOM API 构建，所有图片 URL 经白名单校验。
 */

import {
  normalizePhotosState,
  collectReferencedImageUrls,
  sanitizeGeneratedImageUrl,
  toDisplayImageUrl,
} from '../core/image-bridge.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SPECS = {
  back: [['path', { d: 'M15.5 19.5 8 12l7.5-7.5' }]],
  close: [['path', { d: 'M17 7 7 17M7 7l10 10' }]],
  trash: [
    ['path', { d: 'M4.5 7h15M9.8 11v5.8M14.2 11v5.8M6.5 7l.9 11.8a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9L17.5 7M9.2 7V4.6a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1V7' }],
  ],
  check: [['path', { d: 'm5.5 12.5 4.2 4.2L18.5 7.8' }]],
  copy: [
    ['rect', { x: '9', y: '9', width: '11', height: '11', rx: '2' }],
    ['path', { d: 'M5 15H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 3h9A1.5 1.5 0 0 1 14.5 4.5V5' }],
  ],
  photo: [
    ['rect', { x: '3.5', y: '5', width: '17', height: '14', rx: '2.5' }],
    ['circle', { cx: '8.5', cy: '10', r: '1.5' }],
    ['path', { d: 'm20.5 15.5-4.8-4.5-6.2 6.2-2.5-2.2-3.5 3.5' }],
  ],
};

const SOURCE_APP_LABELS = {
  weibo: '微博',
  wechat: '朋友圈',
  x: 'X',
  facebook: 'Facebook',
  forum: 'Reddit',
  imessage: 'iMessage',
  camera: '相机头像工坊',
};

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
  const specs = ICON_SPECS[name] || ICON_SPECS.photo;
  for (const [tag, attrs] of specs) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    svg.appendChild(node);
  }
  return svg;
}

function formatBytesMB(totalBytes) {
  const n = Math.max(0, Number(totalBytes) || 0);
  if (n < 1024 * 100) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimeLabel(ts) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return '';
  const d = new Date(num);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}`;
}

export function createPhotosSubApp(host = {}) {
  const local = {
    filter: 'all', // 'all' | 'avatar' | 'social' | 'imessage' | 'unreferenced'
    selectMode: false,
    selectedIds: new Set(),
    deleteInheritedDisk: false,
    detailId: '',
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

  async function copyText(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(clean);
        if (typeof host.notifyIsland === 'function') host.notifyIsland('已复制 Prompt 到剪贴板', 'success');
        return;
      }
    } catch {
      // Fall through to execCommand fallback
    }
    const doc = getDoc();
    if (doc?.body) {
      const ta = doc.createElement('textarea');
      ta.value = clean;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      doc.body.appendChild(ta);
      ta.select();
      try {
        doc.execCommand('copy');
        if (typeof host.notifyIsland === 'function') host.notifyIsland('已复制 Prompt 到剪贴板', 'success');
      } catch {
        if (typeof host.notifyIsland === 'function') host.notifyIsland('当前浏览器不支持自动复制', 'info');
      }
      doc.body.removeChild(ta);
    }
  }

  function paintInto(container, vm, callbacks) {
    const doc = getDoc();
    if (!doc || !container) return;

    const prevScroll = container.querySelector?.('.st-cp-ph-scroll');
    if (prevScroll) local.lastScrollTop = prevScroll.scrollTop;

    const chatState = vm?.chatState || {};
    const chatKey = String(vm?.chatKey || '');
    const photosState = normalizePhotosState(chatState.apps?.photos);
    const allItems = photosState.items;
    const { urlSet } = collectReferencedImageUrls(chatState);

    const enriched = allItems.map((item) => {
      const displayUrl = toDisplayImageUrl(item.url);
      const isActive = Boolean(displayUrl && urlSet.has(displayUrl));
      const isInherited = Boolean(item.originChatKey && chatKey && item.originChatKey !== chatKey);
      return { ...item, displayUrl, isActive, isInherited };
    });

    const totalBytes = enriched.reduce((sum, it) => sum + (Number(it.byteSize) || 0), 0);
    const unreferencedItems = enriched.filter((it) => !it.isActive);
    const hasInherited = enriched.some((it) => it.isInherited);

    const filtered = enriched.filter((it) => {
      if (local.filter === 'avatar') return it.kind === 'avatar';
      if (local.filter === 'social') return it.kind === 'social';
      if (local.filter === 'imessage') return it.kind === 'imessage';
      if (local.filter === 'unreferenced') return !it.isActive;
      return true;
    });

    // Prune stale selected IDs
    const validIdSet = new Set(enriched.map((x) => x.id));
    for (const sid of [...local.selectedIds]) {
      if (!validIdSet.has(sid)) local.selectedIds.delete(sid);
    }
    if (local.detailId && !validIdSet.has(local.detailId)) {
      local.detailId = '';
    }

    container.replaceChildren();

    // 1. Header
    const nav = makeEl(doc, 'header', 'st-cp-ph-nav');
    const backBtn = makeEl(doc, 'button', 'st-cp-ph-navbtn');
    backBtn.type = 'button';
    backBtn.setAttribute('aria-label', '返回桌面');
    backBtn.appendChild(createSvgIcon(doc, 'back', 20, 2.1));
    backBtn.addEventListener('click', () => emit('onSwitchScreen', 'home'));
    nav.appendChild(backBtn);

    const titleWrap = makeEl(doc, 'div', 'st-cp-ph-titlewrap');
    titleWrap.appendChild(makeEl(doc, 'span', 'st-cp-ph-title', '相册'));
    titleWrap.appendChild(
      makeEl(doc, 'span', 'st-cp-ph-sub', `本聊天共 ${enriched.length} 张 · 约 ${formatBytesMB(totalBytes)}`)
    );
    nav.appendChild(titleWrap);

    const rightActs = makeEl(doc, 'div', 'st-cp-ph-navright');
    const selectBtn = makeEl(
      doc,
      'button',
      `st-cp-ph-textbtn${local.selectMode ? ' is-active' : ''}`,
      local.selectMode ? '完成' : '选择'
    );
    selectBtn.type = 'button';
    selectBtn.disabled = enriched.length === 0;
    selectBtn.addEventListener('click', () => {
      local.selectMode = !local.selectMode;
      if (!local.selectMode) local.selectedIds.clear();
      rerender();
    });
    rightActs.appendChild(selectBtn);

    const closeBtn = makeEl(doc, 'button', 'st-cp-ph-navbtn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '收起小手机');
    closeBtn.appendChild(createSvgIcon(doc, 'close', 18, 2));
    closeBtn.addEventListener('click', () => emit('onToggleOpen', false));
    rightActs.appendChild(closeBtn);
    nav.appendChild(rightActs);
    container.appendChild(nav);

    // 2. Filter Capsules
    const filterRow = makeEl(doc, 'div', 'st-cp-ph-filters');
    const counts = {
      all: enriched.length,
      avatar: enriched.filter((x) => x.kind === 'avatar').length,
      social: enriched.filter((x) => x.kind === 'social').length,
      imessage: enriched.filter((x) => x.kind === 'imessage').length,
      unreferenced: unreferencedItems.length,
    };
    [
      ['all', `全部 (${counts.all})`],
      ['avatar', `头像 (${counts.avatar})`],
      ['social', `社交配图 (${counts.social})`],
      ['imessage', `私聊图片 (${counts.imessage})`],
      ['unreferenced', `未引用历史图 (${counts.unreferenced})`],
    ].forEach(([fid, label]) => {
      const chip = makeEl(doc, 'button', `st-cp-ph-chip${local.filter === fid ? ' is-active' : ''}`, label);
      chip.type = 'button';
      chip.addEventListener('click', () => {
        if (local.filter !== fid) {
          local.filter = fid;
          rerender();
        }
      });
      filterRow.appendChild(chip);
    });
    container.appendChild(filterRow);

    // 3. Quick Cleanup & Branch Guard Bar
    if (unreferencedItems.length > 0 || hasInherited) {
      const bar = makeEl(doc, 'div', 'st-cp-ph-cleanbar');
      if (unreferencedItems.length > 0) {
        const cleanBtn = makeEl(
          doc,
          'button',
          'st-cp-ph-cleanbtn',
          `🧹 一键清理未引用历史图 (${unreferencedItems.length})`
        );
        cleanBtn.type = 'button';
        cleanBtn.addEventListener('click', () => {
          emit('onDeletePhotos', {
            photoIds: unreferencedItems.map((it) => it.id),
            deleteInheritedDisk: local.deleteInheritedDisk,
          });
        });
        bar.appendChild(cleanBtn);
      }
      if (hasInherited) {
        const chkLabel = makeEl(doc, 'label', 'st-cp-ph-branchchk');
        const chk = doc.createElement('input');
        chk.type = 'checkbox';
        chk.checked = local.deleteInheritedDisk;
        chk.addEventListener('change', () => {
          local.deleteInheritedDisk = chk.checked;
        });
        chkLabel.appendChild(chk);
        chkLabel.appendChild(
          makeEl(doc, 'span', '', '同时物理删除从父分支继承的共享文件（默认仅移出本分支以保护原分支）')
        );
        bar.appendChild(chkLabel);
      }
      container.appendChild(bar);
    }

    // 4. Grid Scroller
    const scroller = makeEl(doc, 'div', 'st-cp-ph-scroll');
    if (filtered.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-ph-empty');
      empty.appendChild(createSvgIcon(doc, 'photo', 36, 1.5));
      empty.appendChild(
        makeEl(
          doc,
          'p',
          'st-cp-ph-empty__title',
          enriched.length === 0 ? '当前聊天相册还是空的' : '该分类下暂无图片'
        )
      );
      empty.appendChild(
        makeEl(
          doc,
          'p',
          'st-cp-ph-empty__desc',
          '前往桌面「相机」生成角色头像，或在微博/朋友圈/X/Facebook/Reddit/iMessage 点击配图原地显影后，所有图片都会自动归档在这里。'
        )
      );
      scroller.appendChild(empty);
    } else {
      const grid = makeEl(doc, 'div', 'st-cp-ph-grid');
      for (const item of filtered) {
        const isSelected = local.selectedIds.has(item.id);
        const tile = makeEl(
          doc,
          'button',
          `st-cp-ph-tile${isSelected ? ' is-selected' : ''}`
        );
        tile.type = 'button';
        tile.setAttribute('aria-label', item.title || item.caption || '查看相册图片');
        tile.addEventListener('click', () => {
          if (local.selectMode) {
            if (local.selectedIds.has(item.id)) local.selectedIds.delete(item.id);
            else local.selectedIds.add(item.id);
            rerender();
          } else {
            local.detailId = item.id;
            rerender();
          }
        });

        const safeUrl = sanitizeGeneratedImageUrl(item.displayUrl);
        if (safeUrl) {
          const img = doc.createElement('img');
          img.className = 'st-cp-ph-tile__img';
          img.src = safeUrl;
          img.alt = item.title || item.caption || '相册图片';
          img.loading = 'lazy';
          tile.appendChild(img);
        }

        // Top-left status tag
        if (!item.isActive) {
          tile.appendChild(makeEl(doc, 'span', 'st-cp-ph-tile__badge st-cp-ph-tile__badge--unused', '未引用'));
        } else if (item.kind === 'avatar') {
          tile.appendChild(makeEl(doc, 'span', 'st-cp-ph-tile__badge', '头像'));
        }
        if (item.isInherited) {
          tile.appendChild(makeEl(doc, 'span', 'st-cp-ph-tile__branch', '继承'));
        }

        if (local.selectMode) {
          const checkCircle = makeEl(doc, 'span', `st-cp-ph-check${isSelected ? ' is-checked' : ''}`);
          if (isSelected) checkCircle.appendChild(createSvgIcon(doc, 'check', 12, 2.5));
          tile.appendChild(checkCircle);
        }

        grid.appendChild(tile);
      }
      scroller.appendChild(grid);
    }
    container.appendChild(scroller);
    if (local.lastScrollTop > 0) scroller.scrollTop = local.lastScrollTop;

    // 5. Multi-Select Bottom Bar
    if (local.selectMode) {
      const selBar = makeEl(doc, 'div', 'st-cp-ph-selbar');
      const allFilteredSelected = filtered.length > 0 && filtered.every((x) => local.selectedIds.has(x.id));
      const toggleAllBtn = makeEl(
        doc,
        'button',
        'st-cp-ph-selbar__btn',
        allFilteredSelected ? '取消全选' : `全选当前 (${filtered.length})`
      );
      toggleAllBtn.type = 'button';
      toggleAllBtn.addEventListener('click', () => {
        if (allFilteredSelected) {
          for (const x of filtered) local.selectedIds.delete(x.id);
        } else {
          for (const x of filtered) local.selectedIds.add(x.id);
        }
        rerender();
      });
      selBar.appendChild(toggleAllBtn);

      const delSelBtn = makeEl(doc, 'button', 'st-cp-ph-selbar__del');
      delSelBtn.type = 'button';
      delSelBtn.disabled = local.selectedIds.size === 0;
      delSelBtn.appendChild(createSvgIcon(doc, 'trash', 14, 2));
      delSelBtn.appendChild(makeEl(doc, 'span', '', `删除所选 (${local.selectedIds.size})`));
      delSelBtn.addEventListener('click', () => {
        const ids = [...local.selectedIds];
        if (!ids.length) return;
        local.selectedIds.clear();
        local.selectMode = false;
        emit('onDeletePhotos', {
          photoIds: ids,
          deleteInheritedDisk: local.deleteInheritedDisk,
        });
      });
      selBar.appendChild(delSelBtn);
      container.appendChild(selBar);
    }

    // 6. Detail Lightbox Overlay
    if (local.detailId) {
      const detail = enriched.find((x) => x.id === local.detailId);
      if (detail) {
        const lb = makeEl(doc, 'div', 'st-cp-ph-lightbox');
        lb.setAttribute('role', 'dialog');
        lb.setAttribute('aria-label', '相册图片详情');

        const lbTop = makeEl(doc, 'div', 'st-cp-ph-lightbox__top');
        const srcLabel = SOURCE_APP_LABELS[detail.sourceApp] || detail.sourceApp || (detail.kind === 'avatar' ? '头像工坊' : '配图');
        lbTop.appendChild(
          makeEl(
            doc,
            'span',
            'st-cp-ph-lightbox__title',
            `${srcLabel}${detail.title ? ` · ${detail.title}` : ''}`
          )
        );
        const lbClose = makeEl(doc, 'button', 'st-cp-ph-lightbox__close');
        lbClose.type = 'button';
        lbClose.setAttribute('aria-label', '关闭详情');
        lbClose.appendChild(createSvgIcon(doc, 'close', 18, 2));
        lbClose.addEventListener('click', () => {
          local.detailId = '';
          rerender();
        });
        lbTop.appendChild(lbClose);
        lb.appendChild(lbTop);

        const lbScroll = makeEl(doc, 'div', 'st-cp-ph-lightbox__scroll');
        const safeUrl = sanitizeGeneratedImageUrl(detail.displayUrl);
        if (safeUrl) {
          const img = doc.createElement('img');
          img.className = 'st-cp-ph-lightbox__img';
          img.src = safeUrl;
          img.alt = detail.title || detail.caption || '高清大图';
          lbScroll.appendChild(img);
        }

        const metaChips = makeEl(doc, 'div', 'st-cp-ph-meta');
        metaChips.appendChild(makeEl(doc, 'span', `st-cp-ph-metachip ${detail.isActive ? 'is-active' : 'is-unused'}`, detail.isActive ? '当前正在使用' : '未引用历史备选'));
        if (detail.isInherited) metaChips.appendChild(makeEl(doc, 'span', 'st-cp-ph-metachip', '父分支继承'));
        if (detail.format) metaChips.appendChild(makeEl(doc, 'span', 'st-cp-ph-metachip', detail.format.toUpperCase()));
        if (detail.byteSize > 0) metaChips.appendChild(makeEl(doc, 'span', 'st-cp-ph-metachip', formatBytesMB(detail.byteSize)));
        if (detail.backend) metaChips.appendChild(makeEl(doc, 'span', 'st-cp-ph-metachip', detail.backend));
        if (detail.artistName) metaChips.appendChild(makeEl(doc, 'span', 'st-cp-ph-metachip', `画师串: ${detail.artistName}`));
        if (detail.seed !== null && detail.seed !== undefined) metaChips.appendChild(makeEl(doc, 'span', 'st-cp-ph-metachip', `Seed: ${detail.seed}`));
        const timeStr = formatTimeLabel(detail.createdAt);
        if (timeStr) metaChips.appendChild(makeEl(doc, 'span', 'st-cp-ph-metachip', timeStr));
        lbScroll.appendChild(metaChips);

        if (detail.caption) {
          lbScroll.appendChild(makeEl(doc, 'div', 'st-cp-ph-caption', detail.caption));
        }

        if (detail.prompt || detail.nl) {
          const pBox = makeEl(doc, 'div', 'st-cp-ph-promptbox');
          const pHead = makeEl(doc, 'div', 'st-cp-ph-promptbox__head');
          pHead.appendChild(makeEl(doc, 'span', '', '生图 Prompt / 参数'));
          const copyBtn = makeEl(doc, 'button', 'st-cp-ph-copybtn');
          copyBtn.type = 'button';
          copyBtn.appendChild(createSvgIcon(doc, 'copy', 12, 2));
          copyBtn.appendChild(makeEl(doc, 'span', '', '复制 Prompt'));
          copyBtn.addEventListener('click', () => copyText(detail.prompt || detail.nl));
          pHead.appendChild(copyBtn);
          pBox.appendChild(pHead);
          if (detail.prompt) pBox.appendChild(makeEl(doc, 'div', 'st-cp-ph-promptbox__code', detail.prompt));
          if (detail.nl) pBox.appendChild(makeEl(doc, 'div', 'st-cp-ph-promptbox__nl', `NL: ${detail.nl}`));
          lbScroll.appendChild(pBox);
        }

        lb.appendChild(lbScroll);

        const lbFoot = makeEl(doc, 'div', 'st-cp-ph-lightbox__foot');
        if (!detail.isActive) {
          const applyBtn = makeEl(doc, 'button', 'st-cp-ph-footbtn st-cp-ph-footbtn--primary', '✓ 重新应用这张图');
          applyBtn.type = 'button';
          applyBtn.addEventListener('click', () => {
            emit('onReapplyPhoto', { photoId: detail.id });
          });
          lbFoot.appendChild(applyBtn);
        }
        const delBtn = makeEl(doc, 'button', 'st-cp-ph-footbtn st-cp-ph-footbtn--danger');
        delBtn.type = 'button';
        delBtn.appendChild(createSvgIcon(doc, 'trash', 14, 2));
        delBtn.appendChild(makeEl(doc, 'span', '', '删除图片'));
        delBtn.addEventListener('click', () => {
          const targetId = detail.id;
          local.detailId = '';
          emit('onDeletePhotos', {
            photoIds: [targetId],
            deleteInheritedDisk: local.deleteInheritedDisk,
          });
        });
        lbFoot.appendChild(delBtn);
        lb.appendChild(lbFoot);

        container.appendChild(lb);
      }
    }
  }

  return {
    render(vm, callbacks) {
      lastVm = vm;
      lastCb = callbacks || {};
      const doc = getDoc();
      if (!rootEl) {
        rootEl = makeEl(doc, 'div', 'st-cp-app st-cp-ph');
      }
      paintInto(rootEl, vm, lastCb);
      return rootEl;
    },
  };
}
