/**
 * 赛博小手机 (Cyber Phone) · Dock「相册 (Photos)」子应用（Apple iOS Photos 拟真版）
 *
 * 核心体验（仿 Apple iOS 照片 App）：
 *   - 底部毛玻璃双栏导航：「图库 (Library)」无边距沉浸照片墙 + 「相簿 (Albums)」双列封面画册与更多项目
 *   - 图库悬浮「按日 / 全部照片」胶囊切换、右上角「选择」与「•••」视图菜单（3/4列缩放、正方形/原比例切换、一键清理备选）
 *   - 全屏沉浸看图器：单击画布隐藏/呼出顶底栏、左右滑动/方向键/胶片缩略图条切图、底部四图标工具栏（复制分享 / ♥收藏 / ⓘ信息 / 🗑删除）
 *   - Apple EXIF 风格「ⓘ 照片信息」上拉抽屉：展示 AI 引擎、画师串、格式体积、Seed、引用归属位置、角色分栏与 Prompt 一键复制
 *   - iOS 底部操作表（Action Sheet）防误删确认，完整保留本聊天物理真删磁盘与父分支继承保护开关
 *
 * 安全规范：100% 纯 DOM API 构建（零 HTML 字符串注入），所有图片 URL 经白名单校验。
 */

import {
  normalizePhotosState,
  collectReferencedImageUrls,
  sanitizeGeneratedImageUrl,
  toDisplayImageUrl,
  exportCleanImageWithoutMetadata,
} from '../core/image-bridge.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SPECS = {
  back: [['path', { d: 'M15.5 19.5 8 12l7.5-7.5' }]],
  forward: [['path', { d: 'm9 5 7 7-7 7' }]],
  close: [['path', { d: 'M17 7 7 17M7 7l10 10' }]],
  more: [
    ['circle', { cx: '6', cy: '12', r: '1.4', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '12', cy: '12', r: '1.4', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '18', cy: '12', r: '1.4', fill: 'currentColor', stroke: 'none' }],
  ],
  library: [
    ['rect', { x: '3.5', y: '3.5', width: '7.5', height: '7.5', rx: '1.8' }],
    ['rect', { x: '13', y: '3.5', width: '7.5', height: '7.5', rx: '1.8' }],
    ['rect', { x: '3.5', y: '13', width: '7.5', height: '7.5', rx: '1.8' }],
    ['rect', { x: '13', y: '13', width: '7.5', height: '7.5', rx: '1.8' }],
  ],
  albums: [
    ['rect', { x: '3.5', y: '6.5', width: '17', height: '13.5', rx: '2.4' }],
    ['path', { d: 'M6.5 3.8h11' }],
  ],
  heart: [
    ['path', { d: 'M12 20.2s-7-4.4-8.9-8.8C1.7 8.1 3.7 4.6 7.3 4.6c2 0 3.6 1.1 4.7 2.6 1.1-1.5 2.7-2.6 4.7-2.6 3.6 0 5.6 3.5 4.2 6.8-1.9 4.4-8.9 8.8-8.9 8.8Z' }],
  ],
  heartFill: [
    ['path', {
      d: 'M12 20.2s-7-4.4-8.9-8.8C1.7 8.1 3.7 4.6 7.3 4.6c2 0 3.6 1.1 4.7 2.6 1.1-1.5 2.7-2.6 4.7-2.6 3.6 0 5.6 3.5 4.2 6.8-1.9 4.4-8.9 8.8-8.9 8.8Z',
      fill: 'currentColor',
    }],
  ],
  share: [
    ['path', { d: 'M12 3.5v11' }],
    ['path', { d: 'm8 7.5 4-4 4 4' }],
    ['path', { d: 'M5.5 13v5.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V13' }],
  ],
  info: [
    ['circle', { cx: '12', cy: '12', r: '8.8' }],
    ['path', { d: 'M12 11.2v5' }],
    ['circle', { cx: '12', cy: '8', r: '0.9', fill: 'currentColor', stroke: 'none' }],
  ],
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
  sparkles: [
    ['path', { d: 'm12 3 1.7 4.6L18.3 9.3l-4.6 1.7L12 15.6l-1.7-4.6-4.6-1.7 4.6-1.7L12 3Z' }],
    ['path', { d: 'm18.5 15.5.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8.8-2.1Z' }],
  ],
  camera: [
    ['path', { d: 'M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.2-1.8a1.2 1.2 0 0 1 1-.5h2.6a1.2 1.2 0 0 1 1 .5L15.5 6h2A2.5 2.5 0 0 1 20 8.5v8.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17V8.5Z' }],
    ['circle', { cx: '12', cy: '12.5', r: '3.2' }],
  ],
  clock: [
    ['circle', { cx: '12', cy: '12', r: '8.5' }],
    ['path', { d: 'M12 7.5v4.8l3.2 2' }],
  ],
  branch: [
    ['circle', { cx: '7', cy: '6', r: '2.2' }],
    ['circle', { cx: '7', cy: '18', r: '2.2' }],
    ['circle', { cx: '17', cy: '8', r: '2.2' }],
    ['path', { d: 'M7 8.2v7.6M17 10.2c0 3.5-3 4.3-10 4.8' }],
  ],
  grid: [
    ['rect', { x: '4', y: '4', width: '6.8', height: '6.8', rx: '1' }],
    ['rect', { x: '13.2', y: '4', width: '6.8', height: '6.8', rx: '1' }],
    ['rect', { x: '4', y: '13.2', width: '6.8', height: '6.8', rx: '1' }],
    ['rect', { x: '13.2', y: '13.2', width: '6.8', height: '6.8', rx: '1' }],
  ],
  aspect: [
    ['rect', { x: '3.5', y: '5.5', width: '17', height: '13', rx: '2.2' }],
    ['path', { d: 'M7 9.5V8h1.5M17 14.5V16h-1.5' }],
  ],
  download: [
    ['path', { d: 'M12 3.5v11' }],
    ['path', { d: 'm8 10.5 4 4 4-4' }],
    ['path', { d: 'M5 18.5h14' }],
  ],
  shield: [
    ['path', { d: 'M12 3.2 5.5 6v5.4c0 4.5 2.8 7.9 6.5 9.4 3.7-1.5 6.5-4.9 6.5-9.4V6L12 3.2Z' }],
    ['path', { d: 'm9.3 12.2 1.9 1.9 3.6-3.8' }],
  ],
};

const SOURCE_APP_LABELS = {
  weibo: '微博',
  wechat: '朋友圈',
  x: 'X',
  facebook: 'Facebook',
  forum: 'Reddit',
  imessage: '信息',
  live: 'TikTok 直播',
  camera: '头像工坊',
};

const SIZE_LABELS = {
  square: '1:1 正方形',
  portrait: '3:4 竖画幅',
  landscape: '4:3 横画幅',
};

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
  if (n <= 0) return '0 KB';
  if (n < 1024 * 100) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatFullDateTime(ts) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return '';
  const d = new Date(num);
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${month}月${day}日 ${hh}:${mi}`;
}

function formatAppleDayBucket(ts, nowMs = Date.now()) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return { key: 'unknown', label: '近期归档' };
  const d = new Date(num);
  const now = new Date(nowMs);
  const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yestKey = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;
  if (dayKey === todayKey) return { key: dayKey, label: '今天' };
  if (dayKey === yestKey) return { key: dayKey, label: '昨天' };
  if (d.getFullYear() === now.getFullYear()) {
    return { key: dayKey, label: `${d.getMonth() + 1}月${d.getDate()}日` };
  }
  return { key: dayKey, label: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` };
}

function humanizeUsageLabels(rawUsages) {
  if (!Array.isArray(rawUsages) || rawUsages.length === 0) return [];
  const seen = new Set();
  const out = [];
  for (const raw of rawUsages) {
    const s = String(raw || '');
    let label = '';
    if (s.startsWith('头像:')) label = '角色/账号头像';
    else if (s.startsWith('微博:')) label = '微博配图';
    else if (s.startsWith('朋友圈:')) label = '微信朋友圈';
    else if (s.startsWith('X:')) label = 'X 推文配图';
    else if (s.startsWith('Facebook评论:')) label = 'Facebook 评论配图';
    else if (s.startsWith('Facebook:')) label = 'Facebook 动态配图';
    else if (s.startsWith('Reddit:')) label = 'Reddit 帖子配图';
    else if (s.startsWith('iMessage:')) {
      const rest = s.slice('iMessage:'.length).split('/')[0];
      label = rest ? `信息 · ${rest}` : '信息聊天图片';
    } else {
      label = s.split(':')[0] || '应用内引用';
    }
    if (label && !seen.has(label)) {
      seen.add(label);
      out.push(label);
    }
  }
  return out;
}

export function createPhotosSubApp(host = {}) {
  const local = {
    mainTab: 'library', // 'library' | 'albums'
    libraryScope: 'all', // 'all' | 'days'
    openAlbumId: '', // '' | 'recents' | 'favorites' | 'avatar' | 'social' | 'imessage' | 'unreferenced' | 'inherited'
    gridCols: 3, // 3 | 4
    squareCrop: true, // true (1:1 Apple square grid) | false (natural aspect preview)
    moreMenuOpen: false,
    selectMode: false,
    selectedIds: new Set(),
    deleteInheritedDisk: false,
    // Viewer state
    detailId: '',
    chromeHidden: false,
    infoOpen: false,
    shareMenuOpen: false,
    exportingClean: false,
    // iOS Action Sheet confirmation: null | { photoIds: string[], title: string, hasInheritedInBatch: boolean }
    confirmDelete: null,
    // Local optimistic overrides for favorite toggles before host state round-trip
    optimisticFavs: new Map(),
    lastChatKey: '',
    prevDetailId: '',
    lastScrollTop: 0,
  };

  let rootEl = null;
  let lastVm = null;
  let lastCb = null;

  function getDoc() {
    return (typeof host.getDoc === 'function' ? host.getDoc() : null) || globalThis.document;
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

  async function copyText(text, label = 'Prompt') {
    const clean = String(text || '').trim();
    if (!clean) return;
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(clean);
        notify(`已复制 ${label}`, 'success');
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
        notify(`已复制 ${label}`, 'success');
      } catch {
        notify('当前浏览器不支持自动复制', 'info');
      }
      doc.body.removeChild(ta);
    }
  }

  function buildSafeExportStem(rawTitle, fallback = 'cyberphone_photo') {
    const cleaned = String(rawTitle || '')
      .trim()
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
      .replace(/\s+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    return cleaned || fallback;
  }

  function triggerBlobOrUrlDownload(doc, href, fileName) {
    if (!doc || typeof doc.createElement !== 'function' || !href) return false;
    const a = doc.createElement('a');
    a.href = href;
    a.setAttribute('href', href);
    if (fileName) {
      a.download = fileName;
      a.setAttribute('download', fileName);
    }
    a.rel = 'noopener';
    a.setAttribute('rel', 'noopener');
    if (a.style) a.style.display = 'none';
    if (doc.body && typeof doc.body.appendChild === 'function') {
      doc.body.appendChild(a);
      if (typeof a.click === 'function') a.click();
      else if (typeof a.dispatch === 'function') a.dispatch('click');
      if (typeof a.remove === 'function') a.remove();
      else if (typeof doc.body.removeChild === 'function') doc.body.removeChild(a);
    } else {
      if (typeof a.click === 'function') a.click();
      else if (typeof a.dispatch === 'function') a.dispatch('click');
    }
    return true;
  }

  async function exportCleanPhoto(detail, srcLabel) {
    if (!detail || local.exportingClean) return null;
    local.exportingClean = true;
    try {
      const doc = getDoc();
      const res = await exportCleanImageWithoutMetadata({
        imageUrl: detail.displayUrl || detail.url || '',
        fileNameBase: detail.title || srcLabel || 'cyberphone_photo',
        doc,
      });
      if (res && res.ok && (res.blob || res.bytes)) {
        const blobObj = res.blob || (typeof Blob === 'function'
          ? new Blob([res.bytes], { type: res.mimeType || 'image/png' })
          : null);
        const fileName = res.fileName || `${buildSafeExportStem(detail.title || srcLabel)}.png`;
        let dlHref = '';
        let shouldRevoke = false;
        if (blobObj && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          dlHref = URL.createObjectURL(blobObj);
          shouldRevoke = true;
        } else if (res.bytes && typeof btoa === 'function') {
          let bin = '';
          for (let i = 0; i < res.bytes.length; i += 1) {
            bin += String.fromCharCode(res.bytes[i]);
          }
          dlHref = `data:${res.mimeType || 'image/png'};base64,${btoa(bin)}`;
        }
        if (dlHref) {
          triggerBlobOrUrlDownload(doc, dlHref, fileName);
          if (shouldRevoke && typeof URL.revokeObjectURL === 'function') {
            setTimeout(() => {
              try { URL.revokeObjectURL(dlHref); } catch { /* ignore */ }
            }, 1500);
          }
        }
        notify('已导出无元数据净图（已清除 NAI 提示词与隐写信息）', 'success');
        return res;
      }
      notify((res && res.error) || '导出净图失败', 'info');
      return res;
    } catch (err) {
      notify(err?.message || '导出净图失败', 'info');
      return null;
    } finally {
      local.exportingClean = false;
    }
  }

  async function exportOriginalPhoto(detail, srcLabel) {
    const safeUrl = sanitizeGeneratedImageUrl(detail?.displayUrl || detail?.url || '');
    if (!safeUrl) {
      notify('当前照片地址无效，无法导出', 'info');
      return false;
    }
    const doc = getDoc();
    const stem = buildSafeExportStem(detail?.title || srcLabel, 'cyberphone_photo');
    const rawFmt = String(detail?.format || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    let ext = rawFmt || '';
    if (!ext) {
      const dataMatch = /^data:image\/([a-z0-9+.-]+);/i.exec(safeUrl);
      const pathMatch = /\.([a-z0-9]{3,4})(?:[?#]|$)/i.exec(safeUrl);
      ext = (dataMatch?.[1] || pathMatch?.[1] || 'png').toLowerCase();
    }
    if (ext === 'jpeg') ext = 'jpg';
    const fileName = `${stem}.${ext || 'png'}`;

    if (!safeUrl.startsWith('data:') && typeof globalThis.fetch === 'function') {
      try {
        const resp = await globalThis.fetch(safeUrl, { credentials: 'same-origin' });
        if (resp && resp.ok && typeof resp.blob === 'function') {
          const blob = await resp.blob();
          if (blob && blob.size > 0 && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
            const objUrl = URL.createObjectURL(blob);
            triggerBlobOrUrlDownload(doc, objUrl, fileName);
            if (typeof URL.revokeObjectURL === 'function') {
              setTimeout(() => {
                try { URL.revokeObjectURL(objUrl); } catch { /* ignore */ }
              }, 1500);
            }
            notify('已开始导出原图', 'success');
            return true;
          }
        }
      } catch {
        // Fallback to direct href download below
      }
    }

    triggerBlobOrUrlDownload(doc, safeUrl, fileName);
    notify('已开始导出原图', 'success');
    return true;
  }

  function toggleFavoriteIds(ids) {
    const cleanIds = (Array.isArray(ids) ? ids : [ids]).map((x) => String(x || '')).filter(Boolean);
    if (!cleanIds.length) return;
    const chatState = lastVm?.chatState || {};
    const items = normalizePhotosState(chatState.apps?.photos).items;
    const matched = items.filter((it) => cleanIds.includes(it.id));
    const currentAllFav = matched.length > 0 && matched.every((it) => (
      local.optimisticFavs.has(it.id) ? local.optimisticFavs.get(it.id) : Boolean(it.favorite)
    ));
    const nextFav = !currentAllFav;
    for (const id of cleanIds) {
      local.optimisticFavs.set(id, nextFav);
    }
    const prevVm = lastVm;
    emit('onToggleFavoritePhoto', { photoIds: cleanIds, favorite: nextFav });
    if (lastVm === prevVm) {
      rerender();
    }
  }

  function requestDeleteConfirmation(photoIds, enrichedList, customTitle = '') {
    const ids = (Array.isArray(photoIds) ? photoIds : [photoIds]).filter(Boolean);
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const targets = enrichedList.filter((it) => idSet.has(it.id));
    const hasInheritedInBatch = targets.some((it) => it.isInherited);
    local.confirmDelete = {
      photoIds: ids,
      title: customTitle || (ids.length === 1 ? '将从本聊天相册中移除这张照片，若其正被用作头像或动态配图也会同步解绑。' : `将从本聊天相册中移除所选的 ${ids.length} 张照片。`),
      buttonText: ids.length === 1 ? '删除照片' : `删除 ${ids.length} 张照片`,
      hasInheritedInBatch,
    };
    local.moreMenuOpen = false;
    local.shareMenuOpen = false;
    rerender();
  }

  function executeConfirmedDelete() {
    if (!local.confirmDelete) return;
    const ids = local.confirmDelete.photoIds.slice();
    local.confirmDelete = null;
    if (local.detailId && ids.includes(local.detailId)) {
      local.detailId = '';
      local.infoOpen = false;
      local.chromeHidden = false;
    }
    for (const id of ids) local.selectedIds.delete(id);
    if (local.selectMode && local.selectedIds.size === 0) {
      local.selectMode = false;
    }
    emit('onDeletePhotos', {
      photoIds: ids,
      deleteInheritedDisk: local.deleteInheritedDisk,
    });
    rerender();
  }

  function getAlbumDescriptors(enriched, unreferencedItems, inheritedItems) {
    return [
      {
        id: 'recents',
        title: '最近项目',
        items: enriched,
        icon: 'photo',
        isPrimary: true,
      },
      {
        id: 'favorites',
        title: '个人收藏',
        items: enriched.filter((x) => x.isFavorite),
        icon: 'heartFill',
        badgeIcon: 'heartFill',
        isPrimary: true,
      },
      {
        id: 'avatar',
        title: '人物与头像',
        items: enriched.filter((x) => x.kind === 'avatar'),
        icon: 'camera',
        isCollage: true,
        isPrimary: true,
      },
      {
        id: 'social',
        title: '社交动态',
        items: enriched.filter((x) => x.kind === 'social'),
        icon: 'sparkles',
        isPrimary: true,
      },
      {
        id: 'imessage',
        title: '信息私聊',
        items: enriched.filter((x) => x.kind === 'imessage'),
        icon: 'albums',
        isPrimary: true,
      },
      {
        id: 'unreferenced',
        title: '未引用历史备选',
        items: unreferencedItems,
        icon: 'clock',
        isPrimary: false,
      },
      {
        id: 'inherited',
        title: '父分支继承项目',
        items: inheritedItems,
        icon: 'branch',
        isPrimary: false,
      },
    ];
  }

  function buildPhotoTile(doc, item, visibleList) {
    const isSelected = local.selectedIds.has(item.id);
    const tile = makeEl(
      doc,
      'button',
      `st-cp-ph-tile${isSelected ? ' is-selected' : ''}${!local.squareCrop ? ' is-natural' : ''}`
    );
    tile.type = 'button';
    tile.setAttribute('data-photo-id', item.id);
    tile.setAttribute('aria-label', item.title || item.caption || '查看照片');
    tile.addEventListener('click', () => {
      if (local.moreMenuOpen) {
        local.moreMenuOpen = false;
      }
      if (local.selectMode) {
        if (local.selectedIds.has(item.id)) local.selectedIds.delete(item.id);
        else local.selectedIds.add(item.id);
        rerender();
      } else {
        local.detailId = item.id;
        local.chromeHidden = false;
        local.infoOpen = false;
        local.shareMenuOpen = false;
        local._activeViewerIds = visibleList.map((x) => x.id);
        rerender();
      }
    });

    const safeUrl = sanitizeGeneratedImageUrl(item.displayUrl);
    if (safeUrl) {
      const img = doc.createElement('img');
      img.className = 'st-cp-ph-tile__img';
      img.src = safeUrl;
      img.alt = item.title || item.caption || '相册照片';
      img.loading = 'lazy';
      tile.appendChild(img);
    }

    // Minimalist Apple corner glyphs (no bulky text stickers covering thumbnails)
    if (item.isFavorite && !local.selectMode) {
      const favGlyph = makeEl(doc, 'span', 'st-cp-ph-tile__fav');
      favGlyph.appendChild(createSvgIcon(doc, 'heartFill', 12, 1.8));
      tile.appendChild(favGlyph);
    }

    if (!item.isActive && !local.selectMode) {
      const dot = makeEl(doc, 'span', 'st-cp-ph-tile__unused-dot');
      dot.title = '未引用历史备选图';
      tile.appendChild(dot);
    }

    if (local.selectMode) {
      const checkCircle = makeEl(doc, 'span', `st-cp-ph-check${isSelected ? ' is-checked' : ''}`);
      if (isSelected) checkCircle.appendChild(createSvgIcon(doc, 'check', 12, 2.6));
      tile.appendChild(checkCircle);
    }

    return tile;
  }

  function renderPhotoGridContent(doc, itemsToRender, { groupedByDay = false, emptyTitle = '暂无照片', emptyDesc = '' } = {}) {
    const frag = doc.createDocumentFragment();
    if (itemsToRender.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-ph-empty');
      const iconRing = makeEl(doc, 'div', 'st-cp-ph-empty__ring');
      iconRing.appendChild(createSvgIcon(doc, 'photo', 30, 1.6));
      empty.appendChild(iconRing);
      empty.appendChild(makeEl(doc, 'p', 'st-cp-ph-empty__title', emptyTitle));
      if (emptyDesc) {
        empty.appendChild(makeEl(doc, 'p', 'st-cp-ph-empty__desc', emptyDesc));
      }
      const goCamBtn = makeEl(doc, 'button', 'st-cp-ph-empty__cta');
      goCamBtn.type = 'button';
      goCamBtn.appendChild(createSvgIcon(doc, 'camera', 14, 2));
      goCamBtn.appendChild(makeEl(doc, 'span', '', '前往相机头像工坊'));
      goCamBtn.addEventListener('click', () => emit('onSwitchScreen', 'camera'));
      empty.appendChild(goCamBtn);
      frag.appendChild(empty);
      return frag;
    }

    const gridCls = `st-cp-ph-grid st-cp-ph-grid--c${local.gridCols}${!local.squareCrop ? ' is-natural' : ''}`;

    if (groupedByDay) {
      const buckets = [];
      const bucketMap = new Map();
      const nowMs = Date.now();
      for (const it of itemsToRender) {
        const b = formatAppleDayBucket(it.createdAt, nowMs);
        if (!bucketMap.has(b.key)) {
          const group = { key: b.key, label: b.label, list: [] };
          bucketMap.set(b.key, group);
          buckets.push(group);
        }
        bucketMap.get(b.key).list.push(it);
      }
      for (const b of buckets) {
        const sec = makeEl(doc, 'section', 'st-cp-ph-daygroup');
        const head = makeEl(doc, 'div', 'st-cp-ph-dayhead');
        head.appendChild(makeEl(doc, 'span', 'st-cp-ph-dayhead__title', b.label));
        head.appendChild(makeEl(doc, 'span', 'st-cp-ph-dayhead__count', `${b.list.length} 张`));
        sec.appendChild(head);
        const grid = makeEl(doc, 'div', gridCls);
        for (const item of b.list) {
          grid.appendChild(buildPhotoTile(doc, item, itemsToRender));
        }
        sec.appendChild(grid);
        frag.appendChild(sec);
      }
    } else {
      const grid = makeEl(doc, 'div', gridCls);
      for (const item of itemsToRender) {
        grid.appendChild(buildPhotoTile(doc, item, itemsToRender));
      }
      frag.appendChild(grid);
    }

    const totalBytes = itemsToRender.reduce((s, it) => s + (Number(it.byteSize) || 0), 0);
    const foot = makeEl(
      doc,
      'div',
      'st-cp-ph-gridfoot',
      `${itemsToRender.length} 张照片 · 约 ${formatBytesMB(totalBytes)}`
    );
    frag.appendChild(foot);
    return frag;
  }

  function buildAlbumsHome(doc, albums, enriched, unreferencedItems, inheritedItems, totalBytes) {
    const wrap = makeEl(doc, 'div', 'st-cp-ph-albums');

    const heroHead = makeEl(doc, 'div', 'st-cp-ph-largehead');
    heroHead.appendChild(makeEl(doc, 'h2', 'st-cp-ph-largetitle', '相簿'));
    wrap.appendChild(heroHead);

    // 1. 我的相簿 (2-column Apple cover cards)
    const mySec = makeEl(doc, 'section', 'st-cp-ph-albsec');
    const myHead = makeEl(doc, 'div', 'st-cp-ph-albsec__head');
    myHead.appendChild(makeEl(doc, 'span', 'st-cp-ph-albsec__title', '我的相簿'));
    mySec.appendChild(myHead);

    const cardGrid = makeEl(doc, 'div', 'st-cp-ph-albgrid');
    for (const alb of albums.filter((a) => a.isPrimary)) {
      const card = makeEl(doc, 'button', 'st-cp-ph-albcard');
      card.type = 'button';
      card.setAttribute('data-album-id', alb.id);
      card.addEventListener('click', () => {
        local.openAlbumId = alb.id;
        local.selectMode = false;
        local.selectedIds.clear();
        local.lastScrollTop = 0;
        rerender();
      });

      const cover = makeEl(doc, 'div', 'st-cp-ph-albcard__cover');
      if (alb.isCollage && alb.items.length >= 2) {
        const collage = makeEl(doc, 'div', 'st-cp-ph-albcard__collage');
        for (let i = 0; i < 4; i += 1) {
          const cell = makeEl(doc, 'div', 'st-cp-ph-albcard__cell');
          const hit = alb.items[i];
          const u = hit ? sanitizeGeneratedImageUrl(hit.displayUrl) : '';
          if (u) {
            const img = doc.createElement('img');
            img.src = u;
            img.alt = hit.title || '头像';
            img.loading = 'lazy';
            cell.appendChild(img);
          }
          collage.appendChild(cell);
        }
        cover.appendChild(collage);
      } else if (alb.items.length > 0) {
        const u = sanitizeGeneratedImageUrl(alb.items[0].displayUrl);
        if (u) {
          const img = doc.createElement('img');
          img.className = 'st-cp-ph-albcard__img';
          img.src = u;
          img.alt = alb.title;
          img.loading = 'lazy';
          cover.appendChild(img);
        }
      } else {
        const ph = makeEl(doc, 'div', 'st-cp-ph-albcard__placeholder');
        ph.appendChild(createSvgIcon(doc, alb.icon || 'photo', 26, 1.6));
        cover.appendChild(ph);
      }

      if (alb.badgeIcon) {
        const badge = makeEl(doc, 'span', 'st-cp-ph-albcard__badge');
        badge.appendChild(createSvgIcon(doc, alb.badgeIcon, 12, 1.8));
        cover.appendChild(badge);
      }

      card.appendChild(cover);
      card.appendChild(makeEl(doc, 'div', 'st-cp-ph-albcard__name', alb.title));
      card.appendChild(makeEl(doc, 'div', 'st-cp-ph-albcard__count', String(alb.items.length)));
      cardGrid.appendChild(card);
    }
    mySec.appendChild(cardGrid);
    wrap.appendChild(mySec);

    // 2. 更多项目 (Apple Utilities Inset Grouped List)
    const utilSec = makeEl(doc, 'section', 'st-cp-ph-albsec');
    const utilHead = makeEl(doc, 'div', 'st-cp-ph-albsec__head');
    utilHead.appendChild(makeEl(doc, 'span', 'st-cp-ph-albsec__title', '更多项目与空间'));
    utilSec.appendChild(utilHead);

    const utilList = makeEl(doc, 'div', 'st-cp-ph-utillist');

    // Row A: Unreferenced historical reroll backups
    const unrefRow = makeEl(doc, 'div', 'st-cp-ph-utilrow');
    const unrefMain = makeEl(doc, 'button', 'st-cp-ph-utilrow__tap');
    unrefMain.type = 'button';
    unrefMain.setAttribute('data-album-id', 'unreferenced');
    const unrefLeft = makeEl(doc, 'div', 'st-cp-ph-utilrow__left');
    const unrefIcon = makeEl(doc, 'span', 'st-cp-ph-utilrow__icon is-amber');
    unrefIcon.appendChild(createSvgIcon(doc, 'clock', 16, 2));
    unrefLeft.appendChild(unrefIcon);
    unrefLeft.appendChild(makeEl(doc, 'span', 'st-cp-ph-utilrow__label', '未引用历史备选'));
    unrefMain.appendChild(unrefLeft);
    const unrefRight = makeEl(doc, 'div', 'st-cp-ph-utilrow__right');
    unrefRight.appendChild(makeEl(doc, 'span', 'st-cp-ph-utilrow__count', String(unreferencedItems.length)));
    unrefRight.appendChild(createSvgIcon(doc, 'forward', 14, 2.1, 'st-cp-ph-utilrow__chev'));
    unrefMain.appendChild(unrefRight);
    unrefMain.addEventListener('click', () => {
      local.openAlbumId = 'unreferenced';
      local.lastScrollTop = 0;
      rerender();
    });
    unrefRow.appendChild(unrefMain);

    if (unreferencedItems.length > 0) {
      const quickClean = makeEl(doc, 'button', 'st-cp-ph-utilrow__pill', '一键清理');
      quickClean.type = 'button';
      quickClean.setAttribute('data-ph-action', 'clean-unreferenced');
      quickClean.addEventListener('click', (e) => {
        e.stopPropagation();
        requestDeleteConfirmation(
          unreferencedItems.map((x) => x.id),
          enriched,
          `将一键清理 ${unreferencedItems.length} 张未被当前头像或帖子引用的重 Roll 历史备选图，释放磁盘空间。`
        );
      });
      unrefRow.appendChild(quickClean);
    }
    utilList.appendChild(unrefRow);

    // Row B: Parent-branch inherited photos + iOS protection switch
    const inhRow = makeEl(doc, 'div', 'st-cp-ph-utilrow');
    const inhMain = makeEl(doc, 'button', 'st-cp-ph-utilrow__tap');
    inhMain.type = 'button';
    inhMain.setAttribute('data-album-id', 'inherited');
    const inhLeft = makeEl(doc, 'div', 'st-cp-ph-utilrow__left');
    const inhIcon = makeEl(doc, 'span', 'st-cp-ph-utilrow__icon is-blue');
    inhIcon.appendChild(createSvgIcon(doc, 'branch', 16, 2));
    inhLeft.appendChild(inhIcon);
    inhLeft.appendChild(makeEl(doc, 'span', 'st-cp-ph-utilrow__label', '父分支继承项目'));
    inhMain.appendChild(inhLeft);
    const inhRight = makeEl(doc, 'div', 'st-cp-ph-utilrow__right');
    inhRight.appendChild(makeEl(doc, 'span', 'st-cp-ph-utilrow__count', String(inheritedItems.length)));
    inhRight.appendChild(createSvgIcon(doc, 'forward', 14, 2.1, 'st-cp-ph-utilrow__chev'));
    inhMain.appendChild(inhRight);
    inhMain.addEventListener('click', () => {
      local.openAlbumId = 'inherited';
      local.lastScrollTop = 0;
      rerender();
    });
    inhRow.appendChild(inhMain);
    utilList.appendChild(inhRow);

    if (inheritedItems.length > 0) {
      const guardRow = makeEl(doc, 'div', 'st-cp-ph-switchrow');
      const guardInfo = makeEl(doc, 'div', 'st-cp-ph-switchrow__info');
      guardInfo.appendChild(makeEl(doc, 'div', 'st-cp-ph-switchrow__title', '删除时连同父分支原文件物理删除'));
      guardInfo.appendChild(
        makeEl(doc, 'div', 'st-cp-ph-switchrow__sub', '默认关闭以保护原聊天分支不破图')
      );
      guardRow.appendChild(guardInfo);

      const sw = makeEl(doc, 'button', `st-cp-ph-ios-switch${local.deleteInheritedDisk ? ' is-on' : ''}`);
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', String(local.deleteInheritedDisk));
      sw.setAttribute('aria-label', '删除时连同父分支共享原文件物理删除');
      sw.appendChild(makeEl(doc, 'span', 'st-cp-ph-ios-switch__knob'));
      sw.addEventListener('click', () => {
        local.deleteInheritedDisk = !local.deleteInheritedDisk;
        rerender();
      });
      guardRow.appendChild(sw);
      utilList.appendChild(guardRow);
    }

    // Row C: Camera Studio shortcut
    const camRow = makeEl(doc, 'button', 'st-cp-ph-utilrow__tap st-cp-ph-utilrow--single');
    camRow.type = 'button';
    const camLeft = makeEl(doc, 'div', 'st-cp-ph-utilrow__left');
    const camIcon = makeEl(doc, 'span', 'st-cp-ph-utilrow__icon is-dark');
    camIcon.appendChild(createSvgIcon(doc, 'camera', 16, 2));
    camLeft.appendChild(camIcon);
    camLeft.appendChild(makeEl(doc, 'span', 'st-cp-ph-utilrow__label', '打开相机头像工坊'));
    camRow.appendChild(camLeft);
    const camRight = makeEl(doc, 'div', 'st-cp-ph-utilrow__right');
    camRight.appendChild(createSvgIcon(doc, 'forward', 14, 2.1, 'st-cp-ph-utilrow__chev'));
    camRow.appendChild(camRight);
    camRow.addEventListener('click', () => emit('onSwitchScreen', 'camera'));
    utilList.appendChild(camRow);

    utilSec.appendChild(utilList);
    utilSec.appendChild(
      makeEl(
        doc,
        'div',
        'st-cp-ph-storage-foot',
        `本聊天图库共 ${enriched.length} 张照片 · 磁盘占用约 ${formatBytesMB(totalBytes)}`
      )
    );
    wrap.appendChild(utilSec);

    return wrap;
  }

  function buildSinglePhotoViewer(doc, detail, viewerList, enriched) {
    const viewer = makeEl(
      doc,
      'div',
      `st-cp-ph-viewer${local.chromeHidden ? ' is-immersive' : ''}`
    );
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-label', '照片预览');
    viewer.tabIndex = -1;

    const currentIndex = Math.max(0, viewerList.findIndex((x) => x.id === detail.id));
    const goOffset = (delta) => {
      const nextIdx = currentIndex + delta;
      if (nextIdx < 0 || nextIdx >= viewerList.length) return;
      local.detailId = viewerList[nextIdx].id;
      local.shareMenuOpen = false;
      rerender();
    };

    viewer.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (local.confirmDelete) {
          local.confirmDelete = null;
        } else if (local.infoOpen) {
          local.infoOpen = false;
        } else if (local.shareMenuOpen) {
          local.shareMenuOpen = false;
        } else {
          local.detailId = '';
          local.chromeHidden = false;
        }
        rerender();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goOffset(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goOffset(1);
      }
    });

    // 1. Top Frosted Navigation Bar
    const vTop = makeEl(doc, 'header', 'st-cp-ph-viewer__top');
    const vBack = makeEl(doc, 'button', 'st-cp-ph-viewer__iconbtn');
    vBack.type = 'button';
    vBack.setAttribute('aria-label', '返回图库');
    vBack.setAttribute('data-ph-action', 'viewer-close');
    vBack.appendChild(createSvgIcon(doc, 'back', 20, 2.2));
    vBack.addEventListener('click', () => {
      local.detailId = '';
      local.infoOpen = false;
      local.chromeHidden = false;
      local.shareMenuOpen = false;
      rerender();
    });
    vTop.appendChild(vBack);

    const srcLabel = SOURCE_APP_LABELS[detail.sourceApp] || detail.sourceApp || (detail.kind === 'avatar' ? '头像工坊' : '照片');
    const vMeta = makeEl(doc, 'div', 'st-cp-ph-viewer__headmeta');
    vMeta.appendChild(
      makeEl(
        doc,
        'div',
        'st-cp-ph-viewer__title',
        detail.title ? `${detail.title}` : srcLabel
      )
    );
    const timeStr = formatFullDateTime(detail.createdAt);
    vMeta.appendChild(
      makeEl(
        doc,
        'div',
        'st-cp-ph-viewer__subtitle',
        [detail.title ? srcLabel : '', timeStr].filter(Boolean).join(' · ') || '刚刚'
      )
    );
    vTop.appendChild(vMeta);

    const vRight = makeEl(doc, 'div', 'st-cp-ph-viewer__topright');
    if (!detail.isActive) {
      const applyPill = makeEl(doc, 'button', 'st-cp-ph-viewer__applypill', '设为当前使用');
      applyPill.type = 'button';
      applyPill.setAttribute('data-ph-action', 'reapply-photo');
      applyPill.addEventListener('click', () => {
        emit('onReapplyPhoto', { photoId: detail.id });
      });
      vRight.appendChild(applyPill);
    } else {
      vRight.appendChild(makeEl(doc, 'span', 'st-cp-ph-viewer__activepill', '使用中'));
    }
    vTop.appendChild(vRight);
    viewer.appendChild(vTop);

    // 2. Center Photo Stage (tap to hide/show chrome, swipe left/right to navigate)
    const stage = makeEl(doc, 'div', 'st-cp-ph-viewer__stage');
    let touchStartX = 0;
    let touchStartY = 0;
    stage.addEventListener('touchstart', (e) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      touchStartX = t.clientX;
      touchStartY = t.clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        if (dx < 0) goOffset(1);
        else goOffset(-1);
      }
    }, { passive: true });

    stage.addEventListener('click', (e) => {
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('button')) return;
      if (local.shareMenuOpen) {
        local.shareMenuOpen = false;
        rerender();
        return;
      }
      if (local.infoOpen) {
        local.infoOpen = false;
        rerender();
        return;
      }
      local.chromeHidden = !local.chromeHidden;
      rerender();
    });

    if (currentIndex > 0) {
      const prevBtn = makeEl(doc, 'button', 'st-cp-ph-viewer__arrow is-prev');
      prevBtn.type = 'button';
      prevBtn.setAttribute('aria-label', '上一张');
      prevBtn.appendChild(createSvgIcon(doc, 'back', 18, 2.2));
      prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        goOffset(-1);
      });
      stage.appendChild(prevBtn);
    }

    const safeUrl = sanitizeGeneratedImageUrl(detail.displayUrl);
    if (safeUrl) {
      const img = doc.createElement('img');
      img.className = 'st-cp-ph-viewer__img';
      img.src = safeUrl;
      img.alt = detail.title || detail.caption || '高清照片';
      stage.appendChild(img);
    }

    if (currentIndex < viewerList.length - 1) {
      const nextBtn = makeEl(doc, 'button', 'st-cp-ph-viewer__arrow is-next');
      nextBtn.type = 'button';
      nextBtn.setAttribute('aria-label', '下一张');
      nextBtn.appendChild(createSvgIcon(doc, 'forward', 18, 2.2));
      nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        goOffset(1);
      });
      stage.appendChild(nextBtn);
    }
    viewer.appendChild(stage);

    // 3. Bottom Chrome: Interactive Apple Filmstrip Scrubber + 4-Icon Toolbar
    const bottomChrome = makeEl(doc, 'div', 'st-cp-ph-viewer__bottom');

    if (viewerList.length > 1) {
      const strip = makeEl(doc, 'div', 'st-cp-ph-filmstrip');
      for (const item of viewerList) {
        const isCur = item.id === detail.id;
        const thumb = makeEl(doc, 'button', `st-cp-ph-filmstrip__item${isCur ? ' is-current' : ''}`);
        thumb.type = 'button';
        thumb.setAttribute('aria-label', item.title || '切换照片');
        const u = sanitizeGeneratedImageUrl(item.displayUrl);
        if (u) {
          const tImg = doc.createElement('img');
          tImg.src = u;
          tImg.alt = '';
          tImg.loading = 'lazy';
          thumb.appendChild(tImg);
        }
        thumb.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!isCur) {
            local.detailId = item.id;
            local.shareMenuOpen = false;
            rerender();
          }
        });
        strip.appendChild(thumb);
      }
      bottomChrome.appendChild(strip);
    }

    if (local.shareMenuOpen) {
      const shareMenu = makeEl(doc, 'div', 'st-cp-ph-popmenu st-cp-ph-popmenu--share');

      const cleanBtn = makeEl(doc, 'button', 'st-cp-ph-popmenu__item is-accent');
      cleanBtn.type = 'button';
      cleanBtn.setAttribute('data-ph-action', 'export-clean-image');
      const cleanTextWrap = makeEl(doc, 'span', 'st-cp-ph-popmenu__textwrap');
      cleanTextWrap.appendChild(makeEl(doc, 'span', 'st-cp-ph-popmenu__label', '导出无元数据净图'));
      cleanTextWrap.appendChild(makeEl(doc, 'span', 'st-cp-ph-popmenu__sub', '清除 NAI 提示词与隐写信息'));
      cleanBtn.appendChild(cleanTextWrap);
      cleanBtn.appendChild(createSvgIcon(doc, 'shield', 16, 2));
      cleanBtn.addEventListener('click', () => {
        local.shareMenuOpen = false;
        rerender();
        exportCleanPhoto(detail, srcLabel);
      });
      shareMenu.appendChild(cleanBtn);

      const origBtn = makeEl(doc, 'button', 'st-cp-ph-popmenu__item');
      origBtn.type = 'button';
      origBtn.setAttribute('data-ph-action', 'export-original-image');
      origBtn.appendChild(makeEl(doc, 'span', 'st-cp-ph-popmenu__label', '导出原图（保留原始文件）'));
      origBtn.appendChild(createSvgIcon(doc, 'download', 15, 2));
      origBtn.addEventListener('click', () => {
        local.shareMenuOpen = false;
        rerender();
        exportOriginalPhoto(detail, srcLabel);
      });
      shareMenu.appendChild(origBtn);

      const negPromptText = String(detail.negative || detail.rawNegative || '').trim();
      if (detail.prompt || detail.nl || negPromptText || !detail.isActive) {
        shareMenu.appendChild(makeEl(doc, 'div', 'st-cp-ph-popmenu__sep'));
      }

      if (detail.prompt) {
        const b1 = makeEl(doc, 'button', 'st-cp-ph-popmenu__item');
        b1.type = 'button';
        b1.appendChild(makeEl(doc, 'span', 'st-cp-ph-popmenu__label', '复制正向生图 Tag'));
        b1.appendChild(createSvgIcon(doc, 'copy', 14, 2));
        b1.addEventListener('click', () => {
          local.shareMenuOpen = false;
          copyText(detail.prompt, '正向 Prompt');
          rerender();
        });
        shareMenu.appendChild(b1);
      }
      if (detail.nl) {
        const b2 = makeEl(doc, 'button', 'st-cp-ph-popmenu__item');
        b2.type = 'button';
        b2.appendChild(makeEl(doc, 'span', 'st-cp-ph-popmenu__label', '复制自然语言 NL'));
        b2.appendChild(createSvgIcon(doc, 'copy', 14, 2));
        b2.addEventListener('click', () => {
          local.shareMenuOpen = false;
          copyText(detail.nl, '自然语言描述');
          rerender();
        });
        shareMenu.appendChild(b2);
      }
      if (negPromptText) {
        const bNeg = makeEl(doc, 'button', 'st-cp-ph-popmenu__item');
        bNeg.type = 'button';
        bNeg.setAttribute('data-ph-action', 'copy-negative-prompt');
        bNeg.appendChild(makeEl(doc, 'span', 'st-cp-ph-popmenu__label', '复制负面生图词'));
        bNeg.appendChild(createSvgIcon(doc, 'copy', 14, 2));
        bNeg.addEventListener('click', () => {
          local.shareMenuOpen = false;
          copyText(negPromptText, '负面 Prompt');
          rerender();
        });
        shareMenu.appendChild(bNeg);
      }
      if (!detail.isActive) {
        const b3 = makeEl(doc, 'button', 'st-cp-ph-popmenu__item');
        b3.type = 'button';
        b3.appendChild(makeEl(doc, 'span', 'st-cp-ph-popmenu__label', '重新应用到原头像 / 动态位置'));
        b3.appendChild(createSvgIcon(doc, 'check', 14, 2.2));
        b3.addEventListener('click', () => {
          local.shareMenuOpen = false;
          emit('onReapplyPhoto', { photoId: detail.id });
          rerender();
        });
        shareMenu.appendChild(b3);
      }
      bottomChrome.appendChild(shareMenu);
    }

    const toolbar = makeEl(doc, 'div', 'st-cp-ph-toolbar');

    // Icon 1: Export / Copy Popover Menu
    const shareBtn = makeEl(doc, 'button', 'st-cp-ph-toolbar__btn' + (local.shareMenuOpen ? ' is-active' : ''));
    shareBtn.type = 'button';
    shareBtn.setAttribute('aria-label', '导出或复制');
    shareBtn.setAttribute('aria-expanded', String(local.shareMenuOpen));
    shareBtn.setAttribute('data-ph-action', 'share-copy');
    shareBtn.appendChild(createSvgIcon(doc, 'share', 20, 1.9));
    shareBtn.addEventListener('click', () => {
      local.shareMenuOpen = !local.shareMenuOpen;
      local.infoOpen = false;
      rerender();
    });
    toolbar.appendChild(shareBtn);

    // Icon 2: Favorite Heart
    const favBtn = makeEl(
      doc,
      'button',
      `st-cp-ph-toolbar__btn${detail.isFavorite ? ' is-fav' : ''}`
    );
    favBtn.type = 'button';
    favBtn.setAttribute('aria-label', detail.isFavorite ? '取消个人收藏' : '加入个人收藏');
    favBtn.setAttribute('aria-pressed', String(detail.isFavorite));
    favBtn.setAttribute('data-ph-action', 'toggle-favorite');
    favBtn.appendChild(createSvgIcon(doc, detail.isFavorite ? 'heartFill' : 'heart', 20, 1.9));
    favBtn.addEventListener('click', () => toggleFavoriteIds([detail.id]));
    toolbar.appendChild(favBtn);

    // Icon 3: Info (ⓘ EXIF & Prompt Sheet)
    const infoBtn = makeEl(
      doc,
      'button',
      `st-cp-ph-toolbar__btn${local.infoOpen ? ' is-active' : ''}`
    );
    infoBtn.type = 'button';
    infoBtn.setAttribute('aria-label', '查看照片 EXIF 与生图信息');
    infoBtn.setAttribute('data-ph-action', 'toggle-info');
    infoBtn.appendChild(createSvgIcon(doc, 'info', 20, 1.9));
    if (detail.prompt || detail.nl || detail.negative || detail.rawNegative) {
      infoBtn.appendChild(makeEl(doc, 'span', 'st-cp-ph-toolbar__sparkle'));
    }
    infoBtn.addEventListener('click', () => {
      local.infoOpen = !local.infoOpen;
      local.shareMenuOpen = false;
      rerender();
    });
    toolbar.appendChild(infoBtn);

    // Icon 4: Trash
    const trashBtn = makeEl(doc, 'button', 'st-cp-ph-toolbar__btn is-danger');
    trashBtn.type = 'button';
    trashBtn.setAttribute('aria-label', '删除照片');
    trashBtn.setAttribute('data-ph-action', 'delete-single');
    trashBtn.appendChild(createSvgIcon(doc, 'trash', 20, 1.9));
    trashBtn.addEventListener('click', () => {
      requestDeleteConfirmation([detail.id], enriched);
    });
    toolbar.appendChild(trashBtn);

    bottomChrome.appendChild(toolbar);
    viewer.appendChild(bottomChrome);

    // 4. Apple Photos ⓘ Info Bottom Sheet
    if (local.infoOpen) {
      const backdrop = makeEl(doc, 'div', 'st-cp-ph-sheet-mask');
      backdrop.addEventListener('click', () => {
        local.infoOpen = false;
        rerender();
      });

      const sheet = makeEl(doc, 'div', 'st-cp-ph-infosheet');
      sheet.addEventListener('click', (e) => e.stopPropagation());
      sheet.appendChild(makeEl(doc, 'div', 'st-cp-ph-infosheet__grabber'));

      const sHead = makeEl(doc, 'div', 'st-cp-ph-infosheet__head');
      sHead.appendChild(makeEl(doc, 'span', 'st-cp-ph-infosheet__heading', '照片信息'));
      const sDone = makeEl(doc, 'button', 'st-cp-ph-infosheet__done', '完成');
      sDone.type = 'button';
      sDone.addEventListener('click', () => {
        local.infoOpen = false;
        rerender();
      });
      sHead.appendChild(sDone);
      sheet.appendChild(sHead);

      const sBody = makeEl(doc, 'div', 'st-cp-ph-infosheet__body');

      if (detail.caption) {
        const capBox = makeEl(doc, 'div', 'st-cp-ph-exif-caption', detail.caption);
        sBody.appendChild(capBox);
      }

      // Apple Camera EXIF Metadata Card
      const exif = makeEl(doc, 'div', 'st-cp-ph-exif');
      const exifHead = makeEl(doc, 'div', 'st-cp-ph-exif__top');
      const lensLeft = makeEl(doc, 'div', 'st-cp-ph-exif__lens');
      lensLeft.appendChild(
        makeEl(doc, 'div', 'st-cp-ph-exif__camera', detail.backend ? `AI Studio · ${detail.backend}` : 'CyberPhone AI Studio')
      );
      lensLeft.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-ph-exif__sub',
          detail.artistName ? `画师串 — ${detail.artistName}` : `${srcLabel}${detail.title ? ` · ${detail.title}` : ''}`
        )
      );
      exifHead.appendChild(lensLeft);
      exifHead.appendChild(
        makeEl(doc, 'span', 'st-cp-ph-exif__fmt', (detail.format || 'webp').toUpperCase())
      );
      exif.appendChild(exifHead);

      const specStrip = makeEl(doc, 'div', 'st-cp-ph-exif__specs');
      const specs = [
        SIZE_LABELS[detail.size] || '1:1 正方形',
        detail.byteSize > 0 ? formatBytesMB(detail.byteSize) : '',
        detail.seed !== null && detail.seed !== undefined ? `Seed ${detail.seed}` : '',
        timeStr || '',
      ].filter(Boolean);
      for (const sp of specs) {
        specStrip.appendChild(makeEl(doc, 'span', 'st-cp-ph-exif__specitem', sp));
      }
      exif.appendChild(specStrip);

      const usageFoot = makeEl(doc, 'div', 'st-cp-ph-exif__usage');
      if (detail.isActive) {
        const whereText = detail.usageLabels.length > 0 ? detail.usageLabels.join('、') : srcLabel;
        usageFoot.appendChild(makeEl(doc, 'span', 'st-cp-ph-exif__pill is-active', `当前使用于：${whereText}`));
      } else {
        usageFoot.appendChild(makeEl(doc, 'span', 'st-cp-ph-exif__pill is-unused', '未引用历史备选'));
      }
      if (detail.isInherited) {
        usageFoot.appendChild(makeEl(doc, 'span', 'st-cp-ph-exif__pill', '父分支继承'));
      }
      exif.appendChild(usageFoot);
      sBody.appendChild(exif);

      // Multi-character slots if recorded
      if (Array.isArray(detail.characters) && detail.characters.length > 0) {
        const charBox = makeEl(doc, 'div', 'st-cp-ph-promptcard');
        const chHead = makeEl(doc, 'div', 'st-cp-ph-promptcard__head');
        chHead.appendChild(makeEl(doc, 'span', '', `角色分栏 (${detail.characters.length})`));
        charBox.appendChild(chHead);
        for (const ch of detail.characters) {
          if (!ch.name && !ch.tag && !ch.nl) continue;
          const line = makeEl(
            doc,
            'div',
            'st-cp-ph-promptcard__nl',
            `${ch.name ? `${ch.name}：` : ''}${ch.tag || ch.nl}`
          );
          charBox.appendChild(line);
        }
        sBody.appendChild(charBox);
      }

      // Prompt / NL Inspector Card
      if (detail.prompt || detail.nl) {
        const pCard = makeEl(doc, 'div', 'st-cp-ph-promptcard');
        const pHead = makeEl(doc, 'div', 'st-cp-ph-promptcard__head');
        pHead.appendChild(makeEl(doc, 'span', '', '生图 Prompt 词串'));
        const copyBtn = makeEl(doc, 'button', 'st-cp-ph-copybtn');
        copyBtn.type = 'button';
        copyBtn.appendChild(createSvgIcon(doc, 'copy', 12, 2));
        copyBtn.appendChild(makeEl(doc, 'span', '', '复制'));
        copyBtn.addEventListener('click', () => copyText(detail.prompt || detail.nl, 'Prompt'));
        pHead.appendChild(copyBtn);
        pCard.appendChild(pHead);
        if (detail.prompt) {
          pCard.appendChild(makeEl(doc, 'div', 'st-cp-ph-promptcard__code', detail.prompt));
        }
        if (detail.nl) {
          pCard.appendChild(makeEl(doc, 'div', 'st-cp-ph-promptcard__nl', `NL: ${detail.nl}`));
        }
        sBody.appendChild(pCard);
      }

      // Negative Prompt Inspector Card
      const fullNegText = String(detail.negative || detail.rawNegative || '').trim();
      const rawNegText = String(detail.rawNegative || '').trim();
      if (fullNegText) {
        const nCard = makeEl(doc, 'div', 'st-cp-ph-promptcard');
        const nHead = makeEl(doc, 'div', 'st-cp-ph-promptcard__head');
        nHead.appendChild(makeEl(doc, 'span', '', '负面提示词 (Negative)'));
        const copyNegBtn = makeEl(doc, 'button', 'st-cp-ph-copybtn');
        copyNegBtn.type = 'button';
        copyNegBtn.setAttribute('data-ph-action', 'copy-info-negative');
        copyNegBtn.appendChild(createSvgIcon(doc, 'copy', 12, 2));
        copyNegBtn.appendChild(makeEl(doc, 'span', '', '复制'));
        copyNegBtn.addEventListener('click', () => copyText(fullNegText, '负面 Prompt'));
        nHead.appendChild(copyNegBtn);
        nCard.appendChild(nHead);
        nCard.appendChild(makeEl(doc, 'div', 'st-cp-ph-promptcard__code', fullNegText));
        if (rawNegText && rawNegText !== fullNegText) {
          nCard.appendChild(
            makeEl(doc, 'div', 'st-cp-ph-promptcard__nl', `场景补充负面: ${rawNegText}`)
          );
        }
        sBody.appendChild(nCard);
      }

      sheet.appendChild(sBody);

      if (!detail.isActive) {
        const sFoot = makeEl(doc, 'div', 'st-cp-ph-infosheet__foot');
        const reapplyRowBtn = makeEl(doc, 'button', 'st-cp-ph-infosheet__reapply', '重新应用这张照片到原位置');
        reapplyRowBtn.type = 'button';
        reapplyRowBtn.addEventListener('click', () => {
          local.infoOpen = false;
          emit('onReapplyPhoto', { photoId: detail.id });
          rerender();
        });
        sFoot.appendChild(reapplyRowBtn);
        sheet.appendChild(sFoot);
      }

      backdrop.appendChild(sheet);
      viewer.appendChild(backdrop);
    }

    return viewer;
  }

  function buildDeleteActionSheet(doc) {
    if (!local.confirmDelete) return null;
    const mask = makeEl(doc, 'div', 'st-cp-ph-actionsheet-mask');
    mask.addEventListener('click', () => {
      local.confirmDelete = null;
      rerender();
    });

    const sheet = makeEl(doc, 'div', 'st-cp-ph-actionsheet');
    sheet.addEventListener('click', (e) => e.stopPropagation());

    const group = makeEl(doc, 'div', 'st-cp-ph-actionsheet__group');
    group.appendChild(makeEl(doc, 'div', 'st-cp-ph-actionsheet__msg', local.confirmDelete.title));

    if (local.confirmDelete.hasInheritedInBatch) {
      const inhOpt = makeEl(doc, 'button', 'st-cp-ph-actionsheet__opt');
      inhOpt.type = 'button';
      inhOpt.appendChild(
        makeEl(
          doc,
          'span',
          '',
          local.deleteInheritedDisk ? '✓ 同时物理删除父分支共享文件' : '保护父分支共享文件（仅移出本分支）'
        )
      );
      inhOpt.addEventListener('click', () => {
        local.deleteInheritedDisk = !local.deleteInheritedDisk;
        rerender();
      });
      group.appendChild(inhOpt);
    }

    const delBtn = makeEl(doc, 'button', 'st-cp-ph-actionsheet__del', local.confirmDelete.buttonText);
    delBtn.type = 'button';
    delBtn.setAttribute('data-ph-action', 'confirm-delete');
    delBtn.addEventListener('click', executeConfirmedDelete);
    group.appendChild(delBtn);
    sheet.appendChild(group);

    const cancelBtn = makeEl(doc, 'button', 'st-cp-ph-actionsheet__cancel', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.confirmDelete = null;
      rerender();
    });
    sheet.appendChild(cancelBtn);

    mask.appendChild(sheet);
    return mask;
  }

  function paintInto(container, vm, callbacks) {
    const doc = getDoc();
    if (!doc || !container) return;

    const prevScroll = container.querySelector?.('.st-cp-ph-scroll');
    if (prevScroll) local.lastScrollTop = prevScroll.scrollTop;

    const chatState = vm?.chatState || {};
    const chatKey = String(vm?.chatKey || '');
    if (chatKey && local.lastChatKey && local.lastChatKey !== chatKey) {
      local.optimisticFavs.clear();
      local.selectedIds.clear();
      local.selectMode = false;
      local.detailId = '';
      local.prevDetailId = '';
      local.infoOpen = false;
      local.chromeHidden = false;
      local.shareMenuOpen = false;
      local.confirmDelete = null;
      local.openAlbumId = '';
      local.moreMenuOpen = false;
      local.lastScrollTop = 0;
    }
    if (chatKey) local.lastChatKey = chatKey;
    const photosState = normalizePhotosState(chatState.apps?.photos);
    const allItems = photosState.items;
    const { urlSet, usageMap } = collectReferencedImageUrls(chatState);

    // Reconcile optimistic favorites with latest persisted state
    for (const item of allItems) {
      if (local.optimisticFavs.has(item.id) && Boolean(item.favorite) === local.optimisticFavs.get(item.id)) {
        local.optimisticFavs.delete(item.id);
      }
    }

    const enriched = allItems.map((item) => {
      const displayUrl = toDisplayImageUrl(item.url);
      const isActive = Boolean(displayUrl && urlSet.has(displayUrl));
      const isInherited = Boolean(item.originChatKey && chatKey && item.originChatKey !== chatKey);
      const isFavorite = local.optimisticFavs.has(item.id)
        ? Boolean(local.optimisticFavs.get(item.id))
        : Boolean(item.favorite);
      const usageLabels = humanizeUsageLabels(displayUrl ? usageMap.get(displayUrl) : []);
      return { ...item, displayUrl, isActive, isInherited, isFavorite, usageLabels };
    });

    const totalBytes = enriched.reduce((sum, it) => sum + (Number(it.byteSize) || 0), 0);
    const unreferencedItems = enriched.filter((it) => !it.isActive);
    const inheritedItems = enriched.filter((it) => it.isInherited);
    const albums = getAlbumDescriptors(enriched, unreferencedItems, inheritedItems);

    const validIdSet = new Set(enriched.map((x) => x.id));
    for (const sid of [...local.selectedIds]) {
      if (!validIdSet.has(sid)) local.selectedIds.delete(sid);
    }
    if (local.detailId && !validIdSet.has(local.detailId)) {
      local.detailId = '';
      local.infoOpen = false;
      local.chromeHidden = false;
    }

    const activeAlbum = local.mainTab === 'albums' && local.openAlbumId
      ? (albums.find((a) => a.id === local.openAlbumId) || null)
      : null;
    if (local.mainTab === 'albums' && local.openAlbumId && !activeAlbum) {
      local.openAlbumId = '';
    }

    const showingGridView = local.mainTab === 'library' || Boolean(activeAlbum);
    const currentGridItems = activeAlbum ? activeAlbum.items : enriched;

    container.replaceChildren();
    container.className = `st-cp-app st-cp-ph${showingGridView ? ' is-grid-view' : ' is-albums-view'}`;

    // 1. Top Translucent iOS Navigation Bar
    const nav = makeEl(doc, 'header', 'st-cp-ph-nav');
    const navLeft = makeEl(doc, 'div', 'st-cp-ph-nav__left');
    if (activeAlbum) {
      const albBack = makeEl(doc, 'button', 'st-cp-ph-backlink');
      albBack.type = 'button';
      albBack.appendChild(createSvgIcon(doc, 'back', 19, 2.2));
      albBack.appendChild(makeEl(doc, 'span', '', '相簿'));
      albBack.addEventListener('click', () => {
        local.openAlbumId = '';
        local.selectMode = false;
        local.selectedIds.clear();
        local.moreMenuOpen = false;
        local.lastScrollTop = 0;
        rerender();
      });
      navLeft.appendChild(albBack);
    } else {
      const homeBack = makeEl(doc, 'button', 'st-cp-ph-navbtn');
      homeBack.type = 'button';
      homeBack.setAttribute('aria-label', '返回桌面');
      homeBack.appendChild(createSvgIcon(doc, 'back', 20, 2.2));
      homeBack.addEventListener('click', () => emit('onSwitchScreen', 'home'));
      navLeft.appendChild(homeBack);
    }
    nav.appendChild(navLeft);

    const navCenterTitle = activeAlbum
      ? activeAlbum.title
      : (local.mainTab === 'library' ? '图库' : '相簿');
    nav.appendChild(makeEl(doc, 'div', 'st-cp-ph-nav__title', navCenterTitle));

    const navRight = makeEl(doc, 'div', 'st-cp-ph-nav__right');
    if (showingGridView && currentGridItems.length > 0) {
      const selPill = makeEl(
        doc,
        'button',
        `st-cp-ph-pillbtn${local.selectMode ? ' is-active' : ''}`,
        local.selectMode ? '取消' : '选择'
      );
      selPill.type = 'button';
      selPill.setAttribute('data-ph-action', 'toggle-select');
      selPill.addEventListener('click', () => {
        local.selectMode = !local.selectMode;
        local.moreMenuOpen = false;
        if (!local.selectMode) local.selectedIds.clear();
        rerender();
      });
      navRight.appendChild(selPill);
    }

    if (showingGridView && !local.selectMode) {
      const moreBtn = makeEl(
        doc,
        'button',
        `st-cp-ph-circlebtn${local.moreMenuOpen ? ' is-active' : ''}`
      );
      moreBtn.type = 'button';
      moreBtn.setAttribute('aria-label', '显示选项与空间工具');
      moreBtn.setAttribute('data-ph-action', 'toggle-more');
      moreBtn.appendChild(createSvgIcon(doc, 'more', 16, 2));
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        local.moreMenuOpen = !local.moreMenuOpen;
        rerender();
      });
      navRight.appendChild(moreBtn);
    }

    const closeBtn = makeEl(doc, 'button', 'st-cp-ph-navbtn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '收起小手机');
    closeBtn.appendChild(createSvgIcon(doc, 'close', 17, 2.1));
    closeBtn.addEventListener('click', () => emit('onToggleOpen', false));
    navRight.appendChild(closeBtn);
    nav.appendChild(navRight);
    container.appendChild(nav);

    // Top-right Apple Pull-Down View Menu (`•••`)
    if (local.moreMenuOpen && showingGridView) {
      const pop = makeEl(doc, 'div', 'st-cp-ph-popmenu st-cp-ph-popmenu--top');
      const addOpt = (label, iconName, isChecked, onClick, isDestructive = false) => {
        const b = makeEl(
          doc,
          'button',
          `st-cp-ph-popmenu__item${isDestructive ? ' is-danger' : ''}`
        );
        b.type = 'button';
        const left = makeEl(doc, 'span', 'st-cp-ph-popmenu__left');
        left.appendChild(makeEl(doc, 'span', 'st-cp-ph-popmenu__chk', isChecked ? '✓' : ''));
        left.appendChild(makeEl(doc, 'span', '', label));
        b.appendChild(left);
        b.appendChild(createSvgIcon(doc, iconName, 15, 1.9));
        b.addEventListener('click', () => {
          local.moreMenuOpen = false;
          onClick();
        });
        pop.appendChild(b);
      };

      addOpt('标准三列网格', 'grid', local.gridCols === 3, () => {
        local.gridCols = 3;
        rerender();
      });
      addOpt('紧凑四列网格', 'library', local.gridCols === 4, () => {
        local.gridCols = 4;
        rerender();
      });
      pop.appendChild(makeEl(doc, 'div', 'st-cp-ph-popmenu__sep'));
      addOpt('正方形照片网格', 'aspect', local.squareCrop, () => {
        local.squareCrop = true;
        rerender();
      });
      addOpt('全部原始长宽比', 'photo', !local.squareCrop, () => {
        local.squareCrop = false;
        rerender();
      });

      if (unreferencedItems.length > 0) {
        pop.appendChild(makeEl(doc, 'div', 'st-cp-ph-popmenu__sep'));
        addOpt(`清理未引用备选 (${unreferencedItems.length})`, 'trash', false, () => {
          requestDeleteConfirmation(
            unreferencedItems.map((x) => x.id),
            enriched,
            `将一键清理 ${unreferencedItems.length} 张未被当前头像或动态引用的重 Roll 历史备选图。`
          );
        }, true);
      }
      container.appendChild(pop);
    }

    // 2. Main Scroll Content
    const scroller = makeEl(doc, 'div', 'st-cp-ph-scroll');
    scroller.addEventListener('click', () => {
      if (local.moreMenuOpen) {
        local.moreMenuOpen = false;
        rerender();
      }
    });

    if (local.mainTab === 'library') {
      if (enriched.length > 0) {
        const libHero = makeEl(doc, 'div', 'st-cp-ph-libhero');
        libHero.appendChild(makeEl(doc, 'h2', 'st-cp-ph-libhero__title', '图库'));
        libHero.appendChild(
          makeEl(
            doc,
            'div',
            'st-cp-ph-libhero__sub',
            `${enriched.length} 张照片${unreferencedItems.length > 0 ? ` · 含 ${unreferencedItems.length} 张历史备选` : ''}`
          )
        );
        scroller.appendChild(libHero);
      }
      scroller.appendChild(
        renderPhotoGridContent(doc, enriched, {
          groupedByDay: local.libraryScope === 'days',
          emptyTitle: '图库暂无照片',
          emptyDesc: '在「相机」生成角色头像，或在微博、朋友圈、X、Facebook、Reddit、信息中点击配图显影后，照片会自动收入图库。',
        })
      );
    } else if (activeAlbum) {
      const albHeader = makeEl(doc, 'div', 'st-cp-ph-libhero');
      albHeader.appendChild(makeEl(doc, 'h2', 'st-cp-ph-libhero__title', activeAlbum.title));
      albHeader.appendChild(
        makeEl(doc, 'div', 'st-cp-ph-libhero__sub', `共 ${activeAlbum.items.length} 张照片`)
      );
      if (activeAlbum.id === 'unreferenced' && activeAlbum.items.length > 0 && !local.selectMode) {
        const cleanBannerBtn = makeEl(
          doc,
          'button',
          'st-cp-ph-album-cleanbtn',
          `一键清理全部 ${activeAlbum.items.length} 张未引用备选`
        );
        cleanBannerBtn.type = 'button';
        cleanBannerBtn.addEventListener('click', () => {
          requestDeleteConfirmation(
            activeAlbum.items.map((x) => x.id),
            enriched,
            `将清理全部 ${activeAlbum.items.length} 张未被当前头像或帖子引用的历史备选照片。`
          );
        });
        albHeader.appendChild(cleanBannerBtn);
      }
      scroller.appendChild(albHeader);
      scroller.appendChild(
        renderPhotoGridContent(doc, activeAlbum.items, {
          groupedByDay: false,
          emptyTitle: `「${activeAlbum.title}」暂无照片`,
          emptyDesc: activeAlbum.id === 'favorites'
            ? '点开任意照片轻点底部红心 ♥，即可将喜欢的出图收入个人收藏。'
            : '当前相簿下还没有归档照片。',
        })
      );
    } else {
      scroller.appendChild(
        buildAlbumsHome(doc, albums, enriched, unreferencedItems, inheritedItems, totalBytes)
      );
    }

    container.appendChild(scroller);
    if (local.lastScrollTop > 0) scroller.scrollTop = local.lastScrollTop;

    // 3. Floating Library Scope Pill (`按日` | `全部照片`) when in Library root & non-empty
    if (local.mainTab === 'library' && !local.selectMode && enriched.length > 0) {
      const floatWrap = makeEl(doc, 'div', 'st-cp-ph-floatscope');
      const seg = makeEl(doc, 'div', 'st-cp-ph-scopeseg');
      [
        ['days', '按日'],
        ['all', '全部照片'],
      ].forEach(([sid, label]) => {
        const b = makeEl(
          doc,
          'button',
          `st-cp-ph-scopeseg__btn${local.libraryScope === sid ? ' is-active' : ''}`,
          label
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          if (local.libraryScope !== sid) {
            local.libraryScope = sid;
            rerender();
          }
        });
        seg.appendChild(b);
      });
      floatWrap.appendChild(seg);
      container.appendChild(floatWrap);
    }

    // 4. Bottom Bar: Multi-Select Action Bar OR Apple `图库 / 相簿` Tab Bar
    if (local.selectMode && showingGridView) {
      const selBar = makeEl(doc, 'footer', 'st-cp-ph-selbar');
      const allSelected = currentGridItems.length > 0 && currentGridItems.every((x) => local.selectedIds.has(x.id));
      const toggleAllBtn = makeEl(
        doc,
        'button',
        'st-cp-ph-selbar__text',
        allSelected ? '取消全选' : '全选'
      );
      toggleAllBtn.type = 'button';
      toggleAllBtn.addEventListener('click', () => {
        if (allSelected) {
          for (const x of currentGridItems) local.selectedIds.delete(x.id);
        } else {
          for (const x of currentGridItems) local.selectedIds.add(x.id);
        }
        rerender();
      });
      selBar.appendChild(toggleAllBtn);

      const selBytes = enriched
        .filter((x) => local.selectedIds.has(x.id))
        .reduce((s, x) => s + (Number(x.byteSize) || 0), 0);
      const centerStatus = makeEl(doc, 'div', 'st-cp-ph-selbar__center');
      centerStatus.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-ph-selbar__title',
          local.selectedIds.size > 0 ? `已选择 ${local.selectedIds.size} 张照片` : '轻点照片以选择'
        )
      );
      if (local.selectedIds.size > 0 && selBytes > 0) {
        centerStatus.appendChild(
          makeEl(doc, 'div', 'st-cp-ph-selbar__sub', `约 ${formatBytesMB(selBytes)}`)
        );
      }
      selBar.appendChild(centerStatus);

      const rightIcons = makeEl(doc, 'div', 'st-cp-ph-selbar__acts');
      const batchFavBtn = makeEl(doc, 'button', 'st-cp-ph-selbar__icon');
      batchFavBtn.type = 'button';
      batchFavBtn.disabled = local.selectedIds.size === 0;
      batchFavBtn.setAttribute('aria-label', '批量收藏所选照片');
      batchFavBtn.appendChild(createSvgIcon(doc, 'heart', 18, 2));
      batchFavBtn.addEventListener('click', () => {
        toggleFavoriteIds([...local.selectedIds]);
      });
      rightIcons.appendChild(batchFavBtn);

      const batchDelBtn = makeEl(doc, 'button', 'st-cp-ph-selbar__icon is-danger');
      batchDelBtn.type = 'button';
      batchDelBtn.disabled = local.selectedIds.size === 0;
      batchDelBtn.setAttribute('aria-label', '删除所选照片');
      batchDelBtn.setAttribute('data-ph-action', 'batch-delete');
      batchDelBtn.appendChild(createSvgIcon(doc, 'trash', 18, 2));
      batchDelBtn.addEventListener('click', () => {
        requestDeleteConfirmation([...local.selectedIds], enriched);
      });
      rightIcons.appendChild(batchDelBtn);
      selBar.appendChild(rightIcons);

      container.appendChild(selBar);
    } else {
      const tabBar = makeEl(doc, 'nav', 'st-cp-ph-tabbar');
      tabBar.setAttribute('aria-label', '相册主导航');
      [
        ['library', '图库', 'library'],
        ['albums', '相簿', 'albums'],
      ].forEach(([tid, label, ic]) => {
        const active = local.mainTab === tid;
        const btn = makeEl(doc, 'button', `st-cp-ph-tabbar__item${active ? ' is-active' : ''}`);
        btn.type = 'button';
        btn.setAttribute('data-ph-tab', tid);
        btn.setAttribute('aria-selected', String(active));
        btn.appendChild(createSvgIcon(doc, ic, 20, active ? 2.1 : 1.8));
        btn.appendChild(makeEl(doc, 'span', '', label));
        btn.addEventListener('click', () => {
          local.moreMenuOpen = false;
          if (local.mainTab !== tid) {
            local.mainTab = tid;
            local.selectMode = false;
            local.selectedIds.clear();
            local.lastScrollTop = 0;
            rerender();
          } else if (tid === 'albums' && local.openAlbumId) {
            local.openAlbumId = '';
            local.lastScrollTop = 0;
            rerender();
          }
        });
        tabBar.appendChild(btn);
      });
      container.appendChild(tabBar);
    }

    // 5. Full-Screen Immersive Photo Viewer
    let mountedViewer = null;
    if (local.detailId) {
      const detail = enriched.find((x) => x.id === local.detailId);
      if (detail) {
        const scopedIds = Array.isArray(local._activeViewerIds) && local._activeViewerIds.length > 0
          ? local._activeViewerIds
          : currentGridItems.map((x) => x.id);
        const viewerList = scopedIds.map((id) => enriched.find((x) => x.id === id)).filter(Boolean);
        const finalList = viewerList.some((x) => x.id === detail.id) ? viewerList : [detail];
        mountedViewer = buildSinglePhotoViewer(doc, detail, finalList, enriched);
        container.appendChild(mountedViewer);
      }
    }

    // 6. iOS Bottom Delete Action Sheet
    const actionSheet = buildDeleteActionSheet(doc);
    if (actionSheet) {
      container.appendChild(actionSheet);
    }

    // Auto-focus newly opened photo viewer so Escape / Arrow keys work immediately
    const justOpenedViewer = Boolean(mountedViewer && local.detailId && local.prevDetailId !== local.detailId);
    local.prevDetailId = mountedViewer ? local.detailId : '';
    if (justOpenedViewer && typeof mountedViewer.focus === 'function') {
      try { mountedViewer.focus({ preventScroll: true }); } catch { /* ignore */ }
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
