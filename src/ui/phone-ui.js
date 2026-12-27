/**
 * 赛博小手机 (Cyber Phone) · 前端 UI 层
 *
 * 纯原生 ES Module，无任何框架依赖。
 * 安全约定：
 *   - 所有动态文本（正文、昵称、话题、简介、报错、角色名、用户名……）只经由
 *     textContent / createTextNode / setAttribute 写入，绝不拼接 HTML 字符串。
 *   - 图标只用 createElementNS 构造的静态 SVG。
 * 打包约定：本文件顶层只声明一个导出函数，内部全部闭包化，方便预览构建脚本拼接成单个 IIFE。
 */
import { createRedditSubApp } from './reddit-ui.js';
import { createFacebookSubApp } from './facebook-ui.js';
import { createLiveSubApp } from './live-ui.js';
import { createXSubApp } from './x-ui.js';
import { createWeChatSubApp } from './wechat-ui.js';
import { createContactsSubApp } from './contacts-ui.js';
import { createAiSubApp } from './ai-ui.js';
import { createNotesSubApp } from './notes-ui.js';
import { createCameraSubApp } from './camera-ui.js';
import { createPhotosSubApp } from './photos-ui.js';
import { NATIVE_APP_ICONS } from './app-icons.js';
import {
  sanitizeCameraConfig,
  normalizePhotosState,
  sanitizeChatAppearancesMap,
  extractWeiboMediaSegments,
  sanitizeGeneratedImageUrl,
  toDisplayImageUrl,
} from '../core/image-bridge.js';
import {
  createFreshNotesState,
  normalizeNotesState,
  collectNotesIncrementalDelta,
} from '../core/notes-protocol.js';
import {
  sanitizeIMessageImageUrl,
  parseIMessageImageContent,
  VALID_IMESSAGE_CURRENCIES,
  formatIMessageShareToken,
  parseIMessageShareContent,
  formatIMessageMoneyToken,
  parseIMessageMoneyContent,
  parseIMessageMoneyReceipt,
  normalizeIMessageQuote,
  parseIMessageQuotePrefix,
  summarizeIMessageTextForQuote,
} from '../core/imessage-protocol.js';
import { parseHumanSocialCount, splitWeiboTranslation } from '../core/protocol.js';
import { PRESET_SLOT_CATALOG } from '../core/memory-bridge.js';
import {
  sanitizeCustomMediaUrl,
  normalizeCustomAvatarKey,
  buildPersonAvatarKey,
  resolveCustomAvatarUrl,
} from '../core/storage.js';
import {
  CURRENT_PHONE_VERSION,
  PHONE_CHANGELOG_HISTORY,
} from '../core/changelog.js';

export function createCyberPhoneUI(callbacks) {
  const cb = callbacks && typeof callbacks === 'object' ? callbacks : {};

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ROOT_ID = 'st-cyber-phone-root';
  const ORB_ID = 'st-cyber-phone-orb';
  const SCREENS = ['home', 'weibo', 'wechat', 'imessage', 'forum', 'facebook', 'live', 'x', 'ai', 'notes', 'camera', 'photos', 'wallet', 'appstore', 'contacts', 'settings'];
  const TOGGLEABLE_APPS = ['weibo', 'wechat', 'forum', 'facebook', 'live', 'x', 'ai'];
  const WEIBO_TABS = ['feed', 'following', 'hot', 'mutual', 'me'];
  const RELATIONS = ['mutual', 'following', 'follower', 'none'];
  const MUTUAL_FILTERS = ['mutual', 'following', 'follower'];
  const RELATION_DELIVERY = ['local', 'silent_refresh'];
  const WB_APPS = [
    ['weibo', '微博'],
    ['wechat', '微信'],
    ['imessage', '信息'],
    ['facebook', 'Facebook'],
    ['forum', 'Reddit'],
    ['live', 'TikTok'],
    ['x', 'X'],
    ['contacts', '通讯录'],
    ['ai', 'AI 助手'],
    ['notes', '备忘录'],
  ];
  const WB_APP_IDS = WB_APPS.map(([id]) => id);
  const PRESET_SCOPES = [
    ['weibo', '微博'],
    ['wechat', '微信'],
    ['imessage', '信息·聊天'],
    ['imessage_profile', '信息·档案'],
    ['imessage_memory', '信息·总结'],
    ['imessage_group_memory', '信息·群总结'],
    ['facebook', 'Facebook'],
    ['forum', 'Reddit'],
    ['live', 'TikTok'],
    ['x', 'X'],
    ['contacts', '通讯录'],
    ['ai_user', 'AI·User'],
    ['ai_meta', 'AI·Meta'],
    ['ai_dossier', 'AI·蒸馏'],
    ['notes_digest', '备忘录·总结'],
    ['media_tagger', '配图·生图'],
    ['avatar_studio', '相机·头像'],
  ];
  const PRESET_SCOPE_IDS = PRESET_SCOPES.map(([id]) => id);
  const AI_SHARE_RECIPIENT = '__ai_assistant__';
  const SHELL_POS_KEY = 'st_cyber_phone_shell_pos_v1';
  const SHELL_POS_LEGACY_KEY = 'st_cp_shell_pos_v1';
  const BASE_SHELL_W = 385;
  const BASE_SHELL_H = 780;
  const MIN_SHELL_SCALE = 0.52;
  const MAX_SHELL_SCALE = 1.45;
  const RESIZE_DIRS = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];
  const ORB_SIZE = 56;
  const ORB_IDLE_DELAY = 2500;
  const ORB_STYLE_PREFS = ['auto', 'tab', 'bar', 'classic'];
  const POST_MAX = 500;
  const COMMENT_MAX = 200;
  const DELIVERY = ['silent_refresh', 'story_turn'];
  const WEEKDAYS = '日一二三四五六';

  /* ------------------------------------------------------------------ *
   * 基础工具
   * ------------------------------------------------------------------ */
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function str(v, fb = '') {
    if (typeof v === 'string') return v;
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
    return fb;
  }
  function num(v) {
    let n = NaN;
    if (typeof v === 'number') n = v;
    else if (typeof v === 'string' && v.trim() !== '') n = Number(v.trim());
    return Number.isFinite(n) ? n : null;
  }
  function oneOf(v, list, fb) { return list.includes(v) ? v : fb; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function trim1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, ''); }
  function fmtCount(v, emptyLabel) {
    const n = num(v);
    if (n === null) return emptyLabel != null ? emptyLabel : '—';
    if (n === 0 && emptyLabel != null) return emptyLabel;
    const a = Math.abs(n);
    if (a >= 1e8) return `${trim1(n / 1e8)}亿`;
    if (a >= 1e4) return `${trim1(n / 1e4)}万`;
    return String(Math.round(n));
  }
  function firstChar(s, fb) {
    const t = str(s).replace(/^[@#\s]+/, '').trim();
    return t ? Array.from(t)[0] : fb;
  }
  function hashIndex(s, mod) {
    let h = 0;
    const t = str(s);
    for (let i = 0; i < t.length; i += 1) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    return h % mod;
  }
  function normalizeTag(t) {
    const s = str(t).trim().replace(/^#+/, '').replace(/#+$/, '').trim();
    return s ? `#${s}#` : '';
  }
  const CURRENCY_LIST = Array.isArray(VALID_IMESSAGE_CURRENCIES) && VALID_IMESSAGE_CURRENCIES.length
    ? VALID_IMESSAGE_CURRENCIES
    : ['¥', '$', '€', '£'];
  const SHARE_APP_LABELS = {
    weibo: '微博',
    wechat: '朋友圈',
    forum: 'Reddit',
    facebook: 'Facebook',
    x: 'X',
    live: 'TikTok LIVE',
    ai: 'AI 助手',
  };

  function stripTag(t) { return str(t).replace(/^#+/, '').replace(/#+$/, ''); }
  function formatIMessagePreviewLabel(rawText, hasImageUrl) {
    const t = str(rawText).trim();
    if (t) {
      const share = typeof parseIMessageShareContent === 'function' ? parseIMessageShareContent(t) : null;
      if (share && share.isShare) {
        const label = share.appLabel || SHARE_APP_LABELS[share.appId] || '动态';
        return `[分享] ${label}${share.author ? ` · ${share.author}` : ''}`;
      }
      const money = typeof parseIMessageMoneyContent === 'function' ? parseIMessageMoneyContent(t) : null;
      if (money && money.isMoney) {
        if (money.kind === 'redpacket') return `[红包] ${money.note || money.displayAmount}`;
        return `[转账] ${money.displayAmount}`;
      }
      const receipt = typeof parseIMessageMoneyReceipt === 'function' ? parseIMessageMoneyReceipt(t) : null;
      if (receipt && receipt.isReceipt) {
        return `[回执] ${receipt.action === 'returned' ? '已退回' : '已收款'}`;
      }
    }
    const parsed = parseIMessageImageContent(t);
    if (parsed.isImage) return `[图片] ${parsed.caption}`;
    if (hasImageUrl) return t ? `[图片] ${t}` : '[图片] 照片';
    return t;
  }
  function errText(err, fb) {
    let t = '';
    if (typeof err === 'string') t = err;
    else if (err && typeof err.message === 'string') t = err.message;
    t = t.trim();
    if (!t) return fb;
    return t.length > 120 ? `${t.slice(0, 118)}…` : t;
  }
  function safeGetState() {
    try { return typeof cb.getState === 'function' ? cb.getState() : null; } catch (_) { return null; }
  }
  function nowMs() { return (win && win.performance && win.performance.now) ? win.performance.now() : Date.now(); }

  /* ------------------------------------------------------------------ *
   * ViewModel 归一化：任何残缺/畸形输入都不会让 UI 崩掉
   * ------------------------------------------------------------------ */
  function normAccount(a, mode) {
    const o = isObj(a) ? a : {};
    return {
      handle: str(o.handle),
      verifyType: oneOf(o.verifyType, ['gold_v', 'red_v', 'blue_v', 'none'], 'none'),
      verifyLabel: str(o.verifyLabel),
      bio: str(o.bio),
      followers: num(o.followers),
      following: num(o.following),
      followerDeltaText: str(o.followerDeltaText),
      initializedFromPersona: o.initializedFromPersona === true,
      mode,
    };
  }
  const HOT_BADGES = ['爆', '沸', '热', '新'];
  function normHot(x, i) {
    if (!isObj(x)) return null;
    const rawTag = str(x.tag).trim();
    const strippedRawTag = stripTag(rawTag).trim();
    const rawTagIsBadge = HOT_BADGES.includes(strippedRawTag);
    const explicitBadge = stripTag(str(x.badge !== undefined ? x.badge : (x.label !== undefined ? x.label : x.flag))).trim();
    const badge = HOT_BADGES.includes(explicitBadge)
      ? explicitBadge
      : (rawTagIsBadge ? strippedRawTag : '');

    let topic = (!rawTagIsBadge && strippedRawTag) ? normalizeTag(strippedRawTag) : '';
    if (!topic) {
      for (const cand of [x.title, x.topic, x.keyword, x.word, x.name]) {
        const sc = stripTag(str(cand)).trim();
        if (sc && !HOT_BADGES.includes(sc)) {
          topic = normalizeTag(sc);
          break;
        }
      }
    }
    if (!topic) return null;
    return {
      rank: num(x.rank) !== null ? Math.max(1, Math.round(num(x.rank))) : i + 1,
      tag: topic,
      heat: str(x.heat),
      badge,
    };
  }
  function normComment(c, i, postId) {
    if (!isObj(c)) return null;
    return {
      id: str(c.id) || `${postId}_c${i}`,
      authorName: str(c.authorName) || '匿名网友',
      badgeText: str(c.badgeText),
      content: str(c.content),
      likes: num(c.likes),
      likedByMe: c.likedByMe === true,
      isPlayerReply: c.isPlayerReply === true,
      accountMode: oneOf(c.accountMode, ['main', 'alt'], ''),
      replyToCommentId: str(c.replyToCommentId),
      replyToAuthor: str(c.replyToAuthor),
      replyToSnippet: str(c.replyToSnippet),
    };
  }
  function normContact(c, i, mode) {
    if (!isObj(c)) return null;
    const name = str(c.name).trim();
    if (!name) return null;
    return {
      id: str(c.id) || `${mode}_contact_${i}`,
      name,
      handle: str(c.handle),
      avatarText: str(c.avatarText),
      verifyType: oneOf(c.verifyType, ['gold_v', 'red_v', 'blue_v', 'none'], 'none'),
      badgeText: str(c.badgeText),
      bio: str(c.bio),
      relationNote: str(c.relationNote),
      followers: num(c.followers),
      relation: oneOf(c.relation, RELATIONS, 'none'),
    };
  }
  function normPost(p, i) {
    if (!isObj(p)) return null;
    const id = str(p.id) || `post_idx_${i}`;
    return {
      id,
      authorName: str(p.authorName) || '匿名网友',
      authorHandle: str(p.authorHandle),
      avatarText: str(p.avatarText),
      verifyType: oneOf(p.verifyType, ['gold_v', 'red_v', 'blue_v', 'marketing', 'fan', 'passerby'], 'passerby'),
      badgeText: str(p.badgeText),
      createdAtLabel: str(p.createdAtLabel),
      topicTag: str(p.topicTag),
      content: str(p.content),
      reposts: num(p.reposts),
      commentsCount: num(p.commentsCount),
      likes: num(p.likes),
      likedByMe: p.likedByMe === true,
      isPlayerPost: p.isPlayerPost === true,
      accountMode: oneOf(p.accountMode, ['main', 'alt'], 'main'),
      generatedImages: (() => {
        const out = {};
        if (isObj(p.generatedImages)) {
          for (const [k, v] of Object.entries(p.generatedImages)) {
            const cu = toDisplayImageUrl(v);
            if (cu) out[String(k)] = cu;
          }
        } else if (Array.isArray(p.generatedImages)) {
          p.generatedImages.forEach((v, idx) => {
            const cu = toDisplayImageUrl(v);
            if (cu) out[String(idx)] = cu;
          });
        }
        return out;
      })(),
      comments: arr(p.comments).map((c, ci) => normComment(c, ci, id)).filter(Boolean),
    };
  }
  function normalizeVM(raw) {
    const r = isObj(raw) ? raw : {};
    const prefs = isObj(r.prefs) ? r.prefs : {};
    const orbPos = isObj(prefs.orbPosition) ? prefs.orbPosition : {};
    const api = isObj(prefs.apiConfig) ? prefs.apiConfig : {};
    const aiApi = isObj(prefs.aiApiConfig) ? prefs.aiApiConfig : {};
    const memRaw = isObj(prefs.memoryConfig) ? prefs.memoryConfig : {};
    const memStatusRaw = isObj(r.memoryStatus) ? r.memoryStatus : {};
    const deskRaw = isObj(r.desktop) ? r.desktop : (isObj(prefs.desktop) ? prefs.desktop : {});
    const rawInstalled = Array.isArray(deskRaw.installedApps)
      ? deskRaw.installedApps.filter((id) => TOGGLEABLE_APPS.includes(id))
      : TOGGLEABLE_APPS.slice();
    const cs = isObj(r.chatState) ? r.chatState : {};
    const apps = isObj(cs.apps) ? cs.apps : {};
    const wb = isObj(apps.weibo) ? apps.weibo : {};
    const accounts = isObj(wb.accounts) ? wb.accounts : {};
    const contacts = isObj(wb.contacts) ? wb.contacts : {};
    const imRaw = isObj(apps.imessage) ? apps.imessage : {};
    const imContacts = arr(imRaw.contacts).map(normIMessageContact).filter(Boolean);
    const imUnreadNum = num(imRaw.unreadCount);
    let imLastError = '';
    if (typeof imRaw.lastError === 'string') imLastError = imRaw.lastError;
    else if (isObj(imRaw.lastError)) imLastError = str(imRaw.lastError.message) || str(imRaw.lastError.text) || '消息发送出了点小状况';
    const forumRaw = isObj(apps.forum) ? apps.forum : {};
    const facebookRaw = isObj(apps.facebook) ? apps.facebook : {};
    const liveRaw = isObj(apps.live) ? apps.live : {};
    const xRaw = isObj(apps.x) ? apps.x : {};
    const wechatRaw = isObj(apps.wechat) ? apps.wechat : {};
    const contactsRaw = isObj(apps.contacts) ? apps.contacts : {};
    const aiRaw = isObj(apps.ai) ? apps.ai : {};
    const notesNorm = isObj(apps.notes) ? normalizeNotesState(apps.notes) : createFreshNotesState();
    const currentStoryFloor = Math.max(
      0,
      num(r.currentStoryFloor) !== null
        ? Math.floor(num(r.currentStoryFloor))
        : Math.max(0, (num(memStatusRaw.totalChatFloors) || 1) - 1)
    );
    const charNameNorm = str(r.charName).trim();
    const userNameNorm = str(r.userName).trim();
    const isPhoneOpenNow = r.isOpen === true;
    const notesDeltaReport = isPhoneOpenNow
      ? collectNotesIncrementalDelta(
          { apps: { ...apps, notes: notesNorm } },
          {
            currentStoryFloor,
            charName: charNameNorm || '角色',
            userName: userNameNorm || '玩家',
            selectedApps: notesNorm.selectedDeltaApps,
          }
        )
      : {
          perApp: {},
          totalUnarchivedCount: 0,
          selectedUnarchivedCount: 0,
          availableApps: [],
          includedApps: [],
          includedAppLabels: [],
          deltaText: '',
          floorStart: notesNorm.cursor?.lastArchivedFloor || 0,
          floorEnd: currentStoryFloor,
          floorSpanShort: currentStoryFloor > 0 ? `第 ${currentStoryFloor} 楼后` : '开局期间',
          floorSpanText: '',
        };
    const sb = isObj(r.statusBanner) ? r.statusBanner : null;
    let lastError = '';
    if (typeof wb.lastError === 'string') lastError = wb.lastError;
    else if (isObj(wb.lastError)) lastError = str(wb.lastError.message) || str(wb.lastError.text) || '刷帖出了点小状况';
    const topRatio = num(orbPos.topRatio);
    const injectMainContext = prefs.injectMainContext !== false;
    const weiboNorm = {
      activeAccount: oneOf(wb.activeAccount, ['main', 'alt'], 'main'),
      accounts: { main: normAccount(accounts.main, 'main'), alt: normAccount(accounts.alt, 'alt') },
      hotSearches: arr(wb.hotSearches).map(normHot).filter(Boolean).sort((a, b) => a.rank - b.rank),
      posts: arr(wb.posts).map(normPost).filter(Boolean),
      unreadCount: Math.max(0, Math.floor(num(wb.unreadCount) || 0)),
      lastSummary: str(wb.lastSummary),
      lastError,
      contacts: {
        main: arr(contacts.main).map((c, i) => normContact(c, i, 'main')).filter(Boolean),
        alt: arr(contacts.alt).map((c, i) => normContact(c, i, 'alt')).filter(Boolean),
      },
      recentRelationLog: str(wb.recentRelationLog),
    };
    const imessageNorm = {
      activeContact: str(imRaw.activeContact).trim(),
      activeContactId: str(imRaw.activeContactId).trim(),
      filter: oneOf(imRaw.filter, ['all', 'unread'], 'all'),
      unreadCount: imUnreadNum !== null
        ? Math.max(0, Math.floor(imUnreadNum))
        : imContacts.filter((c) => c.unread).length,
      lastError: imLastError,
      contacts: imContacts,
    };
    const forumNorm = normForum(forumRaw);
    const facebookNorm = normFacebook(facebookRaw);
    const liveNorm = normLive(liveRaw);
    const xNorm = normX(xRaw);
    const wechatNorm = normWeChat(wechatRaw);
    const contactsNorm = normContacts(contactsRaw);
    const aiNorm = normAi(aiRaw);
    return {
      charName: str(r.charName).trim(),
      chatKey: str(r.chatKey),
      userName: str(r.userName).trim(),
      isEnabledForCurrentChar: r.isEnabledForCurrentChar !== false,
      isOpen: r.isOpen === true,
      activeScreen: oneOf(r.activeScreen, SCREENS, 'home'),
      isGenerating: r.isGenerating === true,
      generatingLabel: str(r.generatingLabel),
      liveImageGenEnabled: r.liveImageGenEnabled === true,
      liveFrameGenerating: r.liveFrameGenerating === true,
      statusBanner: sb && str(sb.text).trim()
        ? { kind: oneOf(sb.kind, ['info', 'error', 'success'], 'info'), text: str(sb.text) }
        : null,
      prefs: {
        theme: oneOf(prefs.theme, ['day', 'night'], 'day'),
        defaultLanguage: oneOf(prefs.defaultLanguage, ['zh', 'en'], 'zh'),
        shellMode: oneOf(prefs.shellMode, ['auto', 'floating', 'fullscreen'], 'auto'),
        orbStyle: oneOf(prefs.orbStyle, ORB_STYLE_PREFS, 'tab'),
        refreshTriggerMode: oneOf(prefs.refreshTriggerMode, ['manual_only', 'auto_on_post'], 'manual_only'),
        injectMainContext,
        orbPosition: {
          side: oneOf(orbPos.side, ['left', 'right'], 'left'),
          topRatio: clamp(topRatio === null ? 0.72 : topRatio, 0, 1),
        },
        enabledScope: oneOf(prefs.enabledScope, ['per_character', 'all'], 'per_character'),
        apiConfig: {
          mode: api.mode === 'proxy_preset'
            ? (str(api.customModel).trim() ? 'custom_model' : 'main')
            : oneOf(api.mode, ['main', 'custom_model'], 'main'),
          customModel: str(api.customModel),
          reasoningEffort: oneOf(api.reasoningEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow'),
        },
        aiApiConfig: {
          mode: aiApi.mode === 'proxy_preset'
            ? (str(aiApi.customModel).trim() ? 'custom_model' : 'main')
            : oneOf(aiApi.mode, ['follow_phone', 'main', 'custom_model'], 'follow_phone'),
          customModel: str(aiApi.customModel),
          reasoningEffort: oneOf(aiApi.reasoningEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow'),
        },
        presetApiOverrides: (() => {
          const rawOv = isObj(prefs.presetApiOverrides) ? prefs.presetApiOverrides : {};
          const outOv = {};
          for (const sid of PRESET_SCOPE_IDS) {
            const v = rawOv[sid];
            if (!isObj(v)) continue;
            const cm = str(v.customModel).trim();
            outOv[sid] = {
              enabled: v.enabled === true,
              mode: v.mode === 'proxy_preset' ? (cm ? 'custom_model' : 'main') : oneOf(v.mode, ['main', 'custom_model'], cm ? 'custom_model' : 'main'),
              customModel: cm,
              reasoningEffort: oneOf(v.reasoningEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow'),
            };
          }
          return outOv;
        })(),
        imessageConfig: (() => {
          const ic = isObj(prefs.imessageConfig) ? prefs.imessageConfig : {};
          return {
            contextMessageCount: clamp(Math.round(num(ic.contextMessageCount) === null ? 20 : num(ic.contextMessageCount)), 1, 200),
            maxStoredMessages: clamp(Math.round(num(ic.maxStoredMessages) === null ? 2000 : num(ic.maxStoredMessages)), 80, 10000),
            autoSummaryEnabled: ic.autoSummaryEnabled !== false,
            autoSummaryThreshold: clamp(Math.round(num(ic.autoSummaryThreshold) === null ? 24 : num(ic.autoSummaryThreshold)), 4, 200),
            autoGenerateProfileOnFirstChat: ic.autoGenerateProfileOnFirstChat !== false,
          };
        })(),
        aiSkills: Array.isArray(prefs.aiSkills) ? prefs.aiSkills : undefined,
        memoryConfig: {
          historyDepth: clamp(Math.round(num(memRaw.historyDepth) === null ? 2 : num(memRaw.historyDepth)), 0, 200),
          historyExtractTags: str(memRaw.historyExtractTags).slice(0, 200),
          enableBaiBai: memRaw.enableBaiBai !== false,
          enableHorae: memRaw.enableHorae !== false,
          enableShujuku: memRaw.enableShujuku !== false,
          enableFloorSummary: memRaw.enableFloorSummary === true,
          floorSummaryTags: typeof memRaw.floorSummaryTags === 'string' ? str(memRaw.floorSummaryTags).slice(0, 200) : '<draft>',
          floorSummaryDepth: clamp(Math.round(num(memRaw.floorSummaryDepth) === null ? 20 : num(memRaw.floorSummaryDepth)), 0, 500),
          // Preserved in data layer for backward compatibility, hidden from main UI
          enableExtPrompts: memRaw.enableExtPrompts === true,
          enableChatVars: memRaw.enableChatVars === true,
          customMacroTemplate: str(memRaw.customMacroTemplate).slice(0, 2000),
          autoInjectWhenNoSlot: memRaw.autoInjectWhenNoSlot !== false,
        },
        wallpaper: sanitizeCustomMediaUrl(prefs.wallpaper, { maxDataLen: 420000 }),
        wallpaperTextMode: oneOf(prefs.wallpaperTextMode, ['auto', 'light', 'dark'], 'auto'),
        wallpaperAutoTone: oneOf(prefs.wallpaperAutoTone, ['light', 'dark'], 'light'),
        customAvatars: (() => {
          const rawMap = isObj(prefs.customAvatars) ? prefs.customAvatars : {};
          const outMap = {};
          for (const [k, v] of Object.entries(rawMap)) {
            const ck = normalizeCustomAvatarKey(k);
            const cv = sanitizeCustomMediaUrl(v, { maxDataLen: 4000000 });
            if (ck && cv) outMap[ck] = cv;
          }
          return outMap;
        })(),
        chatAvatars: (() => {
          const rawMap = isObj(cs.avatars) ? cs.avatars : (isObj(prefs.chatAvatars) ? prefs.chatAvatars : {});
          const outMap = {};
          for (const [k, v] of Object.entries(rawMap)) {
            const ck = normalizeCustomAvatarKey(k);
            const cv = sanitizeCustomMediaUrl(v, { maxDataLen: 4000000 });
            if (ck && cv) outMap[ck] = cv;
          }
          return outMap;
        })(),
        cameraConfig: sanitizeCameraConfig(prefs.cameraConfig),
      },
      memoryStatus: {
        baibaiDetected: memStatusRaw.baibaiDetected === true,
        horaeDetected: memStatusRaw.horaeDetected === true,
        horaeEnabled: memStatusRaw.horaeEnabled === true,
        shujukuDetected: memStatusRaw.shujukuDetected === true,
        shujukuActive: memStatusRaw.shujukuActive === true,
        shujukuSheetCount: Math.max(0, Math.floor(num(memStatusRaw.shujukuSheetCount) || 0)),
        shujukuNonEmptyCount: Math.max(0, Math.floor(num(memStatusRaw.shujukuNonEmptyCount) || 0)),
        shujukuSheetNames: arr(memStatusRaw.shujukuSheetNames).map((k) => str(k)).filter(Boolean).slice(0, 10),
        floorSummaryCount: Math.max(0, Math.floor(num(memStatusRaw.floorSummaryCount) || 0)),
        floorSummaryTagsLabel: str(memStatusRaw.floorSummaryTagsLabel),
        extPromptCount: Math.max(0, Math.floor(num(memStatusRaw.extPromptCount) || 0)),
        extPromptKeys: arr(memStatusRaw.extPromptKeys).map((k) => str(k)).filter(Boolean).slice(0, 6),
        chatVarCount: Math.max(0, Math.floor(num(memStatusRaw.chatVarCount) || 0)),
        totalChatFloors: Math.max(0, Math.floor(num(memStatusRaw.totalChatFloors) || 0)),
      },
      desktop: {
        installedApps: Array.from(new Set(rawInstalled)),
        aiBrand: deskRaw.aiBrand === 'gemini' ? 'gemini' : 'chatgpt',
      },
      weibo: weiboNorm,
      imessage: imessageNorm,
      forum: forumNorm,
      facebook: facebookNorm,
      live: liveNorm,
      x: xNorm,
      wechat: wechatNorm,
      contacts: contactsNorm,
      ai: aiNorm,
      notes: notesNorm,
      photos: normalizePhotosState(apps.photos),
      avatars: (() => {
        const rawMap = isObj(cs.avatars) ? cs.avatars : {};
        const outMap = {};
        for (const [k, v] of Object.entries(rawMap)) {
          const ck = normalizeCustomAvatarKey(k);
          const cv = sanitizeCustomMediaUrl(v, { maxDataLen: 4000000 });
          if (ck && cv) outMap[ck] = cv;
        }
        return outMap;
      })(),
      appearances: sanitizeChatAppearancesMap(cs.appearances),
      imageStatus: isObj(r.imageStatus) ? r.imageStatus : null,
      cameraTask: isObj(r.cameraTask) ? r.cameraTask : null,
      notesDeltaReport,
      currentStoryFloor,
      dataStats: normDataStats(r.dataStats, {
        weibo: weiboNorm,
        imessage: imessageNorm,
        forum: forumNorm,
        facebook: facebookNorm,
        live: liveNorm,
        x: xNorm,
        wechat: wechatNorm,
        contacts: contactsNorm,
        ai: aiNorm,
        notes: notesNorm,
      }),
      hostWorldbooks: normHostWorldbooks(r.hostWorldbooks),
      appWorldbooks: normAppWorldbooks(r.appWorldbooks),
      onlinePresets: normOnlinePresets(r.onlinePresets),
      apiCatalog: normApiCatalog(r.apiCatalog),
      promptInspector: normPromptInspector(r.promptInspector, injectMainContext),
    };
  }
  function normDataStats(rawStats, appsNorm) {
    if (isObj(rawStats) && num(rawStats.totalItems) !== null) {
      const n = (k) => Math.max(0, Math.floor(num(rawStats[k]) || 0));
      return {
        weiboPosts: n('weiboPosts'),
        weiboHotSearches: n('weiboHotSearches'),
        wechatMoments: n('wechatMoments'),
        imessageContacts: n('imessageContacts'),
        imessageMessages: n('imessageMessages'),
        forumPosts: n('forumPosts'),
        facebookPosts: n('facebookPosts'),
        liveItems: n('liveItems'),
        xPosts: n('xPosts'),
        contactsCount: n('contactsCount'),
        aiMessages: n('aiMessages'),
        notesCount: n('notesCount'),
        totalItems: n('totalItems'),
      };
    }
    const weiboPosts = arr(appsNorm.weibo.posts).length;
    const weiboHotSearches = arr(appsNorm.weibo.hotSearches).length;
    const wechatMoments = arr(appsNorm.wechat.moments).length;
    const imContactsArr = arr(appsNorm.imessage.contacts);
    const imessageContacts = imContactsArr.length;
    const imessageMessages = imContactsArr.reduce((acc, c) => acc + arr(c.messages).length, 0);
    const forumPosts = arr(appsNorm.forum.posts).length;
    const facebookPosts = arr(appsNorm.facebook.posts).length;
    const liveItems = arr(appsNorm.live.rooms).length + arr(appsNorm.live.scenes).length + arr(appsNorm.live.comments).length;
    const xPosts = arr(appsNorm.x.posts).length;
    const contactsCount = arr(appsNorm.contacts.entries).length;
    const aiMessages = arr(appsNorm.ai.threads).reduce((acc, t) => acc + arr(t.messages).length, 0);
    const notesCount = arr(appsNorm.notes && appsNorm.notes.items).length;
    const totalItems = weiboPosts + weiboHotSearches + wechatMoments + imessageMessages + forumPosts + facebookPosts + liveItems + xPosts + contactsCount + aiMessages + notesCount;
    return {
      weiboPosts,
      weiboHotSearches,
      wechatMoments,
      imessageContacts,
      imessageMessages,
      forumPosts,
      facebookPosts,
      liveItems,
      xPosts,
      contactsCount,
      aiMessages,
      notesCount,
      totalItems,
    };
  }
  function normApiCatalog(raw) {
    const c = isObj(raw) ? raw : {};
    const bpRaw = isObj(c.byPreset) ? c.byPreset : {};
    const byPreset = {};
    for (const k of Object.keys(bpRaw)) {
      byPreset[k] = arr(bpRaw[k]).map((x) => str(x).trim()).filter(Boolean);
    }
    return {
      source: str(c.source).trim(),
      currentModel: str(c.currentModel).trim(),
      models: arr(c.models).map((x) => str(x).trim()).filter(Boolean),
      proxyPresets: arr(c.proxyPresets).map((x) => str(x).trim()).filter(Boolean),
      byPreset,
    };
  }
  function normPromptInspector(raw, injectMainContext) {
    const p = isObj(raw) ? raw : {};
    const mci = isObj(p.mainChatInjection) ? p.mainChatInjection : {};
    const ld = isObj(p.lastDispatched) ? p.lastDispatched : null;
    const mciText = str(mci.text);
    const pausedByIsolation = mci.pausedByIsolation === true || injectMainContext === false;
    return {
      mainChatInjection: {
        key: str(mci.key) || 'st_cyber_phone_context',
        positionLabel: pausedByIsolation
          ? (str(mci.positionLabel) || '测试隔离已开启（暂停向主聊天注入）')
          : (str(mci.positionLabel) || '主聊天上下文'),
        active: pausedByIsolation ? false : mci.active === true,
        pausedByIsolation,
        charCount: pausedByIsolation
          ? 0
          : (num(mci.charCount) !== null ? Math.max(0, Math.floor(num(mci.charCount))) : mciText.length),
        tokenCount: pausedByIsolation
          ? 0
          : Math.max(0, Math.floor(num(mci.tokenCount) || 0)),
        text: pausedByIsolation ? '' : mciText,
      },
      catalog: arr(p.catalog).map((cat) => {
        if (!isObj(cat) || !str(cat.appId).trim()) return null;
        return {
          appId: str(cat.appId).trim(),
          appLabel: str(cat.appLabel).trim() || str(cat.appId).trim(),
          actions: arr(cat.actions).map((act) => (isObj(act) && str(act.id).trim()
            ? { id: str(act.id).trim(), label: str(act.label).trim() || str(act.id).trim(), desc: str(act.desc).trim() }
            : null)).filter(Boolean),
        };
      }).filter(Boolean),
      lastDispatched: ld ? {
        timestamp: str(ld.timestamp),
        appId: str(ld.appId),
        label: str(ld.label),
        routeSummary: str(ld.routeSummary),
        slotSummary: str(ld.slotSummary),
        totalChars: Math.max(0, Math.floor(num(ld.totalChars) || 0)),
        totalTokens: Math.max(0, Math.floor(num(ld.totalTokens) || 0)),
        orderedPrompts: arr(ld.orderedPrompts).filter(isObj).map((item) => ({
          role: str(item.role) || 'system',
          content: str(item.content),
          tokens: Math.max(0, Math.floor(num(item.tokens) || 0)),
        })),
      } : null,
    };
  }
  function normAi(raw) {
    const a = isObj(raw) ? raw : {};
    let lastError = null;
    if (typeof a.lastError === 'string' && a.lastError.trim()) lastError = a.lastError.trim();
    else if (isObj(a.lastError)) lastError = str(a.lastError.message || a.lastError.text).trim() || null;
    const pd = isObj(a.publicDossier) ? a.publicDossier : {};
    return {
      ...a,
      mode: a.mode === 'meta' ? 'meta' : 'user',
      activeThreadId: str(a.activeThreadId).trim(),
      lastError,
      publicDossier: {
        text: str(pd.text),
        updatedAt: Math.max(0, Math.floor(num(pd.updatedAt) || 0)),
      },
      threads: arr(a.threads).filter(isObj),
    };
  }
  function normWeChat(raw) {
    const w = isObj(raw) ? raw : {};
    let lastError = null;
    if (typeof w.lastError === 'string' && w.lastError.trim()) lastError = w.lastError.trim();
    else if (isObj(w.lastError)) lastError = str(w.lastError.message || w.lastError.text).trim() || null;
    return {
      ...w,
      coverTitle: str(w.coverTitle).trim() || '朋友圈',
      signature: str(w.signature).trim(),
      unreadCount: Math.max(0, Math.floor(num(w.unreadCount) || 0)),
      lastError,
      moments: arr(w.moments).filter(isObj),
    };
  }
  function normContacts(raw) {
    const c = isObj(raw) ? raw : {};
    let lastError = null;
    if (typeof c.lastError === 'string' && c.lastError.trim()) lastError = c.lastError.trim();
    else if (isObj(c.lastError)) lastError = str(c.lastError.message || c.lastError.text).trim() || null;
    const mc = isObj(c.myCard) ? c.myCard : {};
    return {
      ...c,
      myCard: {
        name: str(mc.name).trim(),
        avatarText: str(mc.avatarText).trim(),
        avatarTone: str(mc.avatarTone).trim(),
        phone: str(mc.phone).trim(),
        title: str(mc.title).trim(),
        note: str(mc.note).trim(),
      },
      autoSyncFromStory: c.autoSyncFromStory !== false,
      unreadCount: Math.max(0, Math.floor(num(c.unreadCount) || 0)),
      lastError,
      items: arr(c.items).filter(isObj),
    };
  }
  function normPresetEntry(e, i) {
    if (!isObj(e)) return null;
    const uid = e.uid !== undefined && e.uid !== null ? e.uid : (str(e.identifier) || i);
    const fullContent = str(e.fullContent !== undefined ? e.fullContent : e.contentPreview);
    return {
      uid,
      identifier: str(e.identifier),
      name: str(e.name).trim() || str(e.identifier).trim() || `条目 ${i + 1}`,
      role: oneOf(str(e.role).toLowerCase(), ['system', 'user', 'assistant'], 'system'),
      position: e.position === 'after' ? 'after' : 'before',
      enabled: e.enabled !== false,
      contentPreview: str(e.contentPreview),
      fullContent,
      charCount: Math.max(0, Math.floor(num(e.charCount) || fullContent.length)),
      hasDynamicSlots: e.hasDynamicSlots === true || /\{\{\s*cp_[a-z0-9_]+/i.test(fullContent),
    };
  }
  function normPresetSampling(raw) {
    const s = isObj(raw) ? raw : {};
    return {
      temperature: num(s.temperature),
      topP: num(s.topP),
      frequencyPenalty: num(s.frequencyPenalty),
      presencePenalty: num(s.presencePenalty),
      maxTokens: num(s.maxTokens),
    };
  }
  function normOnlinePresets(raw) {
    const src = isObj(raw) ? raw : {};
    const out = {};
    for (const scopeId of PRESET_SCOPE_IDS) {
      const cfg = isObj(src[scopeId]) ? src[scopeId] : {};
      const p = isObj(cfg.preset) ? cfg.preset : null;
      out[scopeId] = {
        enabled: true,
        isBuiltin: cfg.isBuiltin === true || cfg.effectiveSource === 'builtin',
        useSampling: cfg.useSampling === true,
        effectiveSource: oneOf(cfg.effectiveSource, ['self', 'builtin'], 'builtin'),
        preset: p ? {
          id: str(p.id) || `preset_${scopeId}`,
          name: str(p.name).trim() || '内置默认预设',
          isBuiltin: p.isBuiltin === true || cfg.effectiveSource === 'builtin',
          importedAt: str(p.importedAt),
          sampling: normPresetSampling(p.sampling),
          entries: arr(p.entries).map(normPresetEntry).filter(Boolean),
        } : null,
      };
    }
    return out;
  }
  function normX(raw) {
    const x = isObj(raw) ? raw : {};
    const notifs = arr(x.notifications).filter(isObj);
    const unreadNum = num(x.unreadCount);
    let lastError = null;
    if (typeof x.lastError === 'string' && x.lastError.trim()) lastError = x.lastError.trim();
    else if (isObj(x.lastError)) lastError = str(x.lastError.message || x.lastError.text).trim() || null;
    return {
      ...x,
      activeAccount: x.activeAccount === 'priv' ? 'priv' : 'main',
      accounts: isObj(x.accounts) ? x.accounts : {},
      profiles: arr(x.profiles).filter(isObj),
      trends: arr(x.trends).filter(isObj),
      posts: arr(x.posts).filter(isObj),
      notifications: notifs,
      activePostId: str(x.activePostId).trim(),
      activeProfileHandle: str(x.activeProfileHandle).trim(),
      unreadCount: unreadNum !== null
        ? Math.max(0, Math.floor(unreadNum))
        : notifs.filter((n) => !n.read).length,
      lastError,
    };
  }
  function normLive(raw) {
    const l = isObj(raw) ? raw : {};
    let lastError = null;
    if (typeof l.lastError === 'string' && l.lastError.trim()) lastError = l.lastError.trim();
    else if (isObj(l.lastError)) lastError = str(l.lastError.message || l.lastError.text).trim() || null;
    return {
      ...l,
      viewMode: l.viewMode === 'room' ? 'room' : 'lobby',
      activeRoomId: str(l.activeRoomId).trim(),
      directionDraft: str(l.directionDraft),
      frameUrl: str(l.frameUrl).trim(),
      rooms: arr(l.rooms).filter(isObj),
      streamerName: str(l.streamerName).trim(),
      streamerAvatarText: str(l.streamerAvatarText).trim(),
      title: str(l.title).trim() || '深夜小剧场直播',
      status: l.status === 'ended' ? 'ended' : 'live',
      onlineCount: Math.max(0, Math.floor(num(l.onlineCount) !== null ? num(l.onlineCount) : 1284)),
      likes: Math.max(0, Math.floor(num(l.likes) || 0)),
      followed: l.followed === true,
      ambientOn: l.ambientOn !== false,
      playerLevel: Math.max(1, Math.floor(num(l.playerLevel) || 9)),
      scenes: arr(l.scenes).filter(isObj),
      comments: arr(l.comments).filter(isObj),
      contributions: arr(l.contributions).filter(isObj),
      lastGiftEvent: isObj(l.lastGiftEvent) ? l.lastGiftEvent : null,
      unreadCount: Math.max(0, Math.floor(num(l.unreadCount) || 0)),
      lastError,
    };
  }
  function normFacebook(raw) {
    const f = isObj(raw) ? raw : {};
    const notifs = arr(f.notifications).filter(isObj);
    const unreadNum = num(f.unreadCount);
    let lastError = null;
    if (typeof f.lastError === 'string' && f.lastError.trim()) lastError = f.lastError.trim();
    else if (isObj(f.lastError)) lastError = str(f.lastError.message || f.lastError.text).trim() || null;
    return {
      ...f,
      version: num(f.version) || 2,
      seq: Math.max(0, Math.floor(num(f.seq) || 0)),
      viewer: isObj(f.viewer) ? f.viewer : { id: 'viewer', name: '玩家' },
      people: arr(f.people).filter(isObj),
      posts: arr(f.posts).filter(isObj),
      feedIds: arr(f.feedIds).map((id) => str(id)).filter(Boolean),
      stories: arr(f.stories).filter(isObj),
      notifications: notifs,
      processed: arr(f.processed).map((id) => str(id)).filter(Boolean),
      events: arr(f.events).filter(isObj),
      unreadCount: unreadNum !== null
        ? Math.max(0, Math.floor(unreadNum))
        : notifs.filter((n) => !n.read).length,
      lastError,
    };
  }
  function normForum(raw) {
    const f = isObj(raw) ? raw : {};
    let lastError = null;
    if (typeof f.lastError === 'string' && f.lastError.trim()) lastError = f.lastError.trim();
    else if (isObj(f.lastError)) lastError = str(f.lastError.message || f.lastError.text).trim() || null;
    return {
      ...f,
      activePostId: str(f.activePostId).trim(),
      tab: f.tab === 'following' ? 'following' : 'for_you',
      searchQuery: str(f.searchQuery),
      playerHandle: str(f.playerHandle).trim().replace(/^[@u]\/|^@+/i, '').replace(/\s+/g, '_'),
      joinedCommunities: arr(f.joinedCommunities).map((c) => str(c).trim()).filter(Boolean),
      unreadCount: Math.max(0, Math.floor(num(f.unreadCount) || 0)),
      lastError,
      posts: arr(f.posts).filter(isObj),
    };
  }
  function normIMessageMessage(m, i, contactName) {
    if (!isObj(m)) return null;
    const imageUrl = sanitizeIMessageImageUrl(m.imageUrl);
    const rawOrig = str(m.original) || (imageUrl ? '[图片：照片]' : '');
    if (!rawOrig && !str(m.translation) && !imageUrl) return null;
    const qPrefix = typeof parseIMessageQuotePrefix === 'function' ? parseIMessageQuotePrefix(rawOrig) : { hasQuote: false, quote: null, body: rawOrig };
    const original = qPrefix.hasQuote ? qPrefix.body : rawOrig;
    const quote = (typeof normalizeIMessageQuote === 'function' ? normalizeIMessageQuote(m.quote) : null)
      || (qPrefix.hasQuote ? qPrefix.quote : null);
    const rawMoneyStatus = oneOf(str(m.moneyStatus).trim(), ['pending', 'accepted', 'returned', ''], '');
    const parsedMoney = typeof parseIMessageMoneyContent === 'function' ? parseIMessageMoneyContent(original) : null;
    const moneyStatus = rawMoneyStatus || (parsedMoney && parsedMoney.isMoney ? (parsedMoney.inlineStatus || 'pending') : '');
    return {
      id: str(m.id) || `im_${contactName}_${i}`,
      sender: str(m.sender) || contactName || '对方',
      side: m.side === 'me' ? 'me' : 'other',
      time: str(m.time) || '今天',
      original,
      translation: str(m.translation),
      imageUrl,
      moneyStatus,
      quote,
      pending: m.pending === true,
    };
  }
  function normIMessageContact(c, i) {
    if (!isObj(c)) return null;
    const rawMembers = arr(c.members).map((m) => str(m).trim()).filter(Boolean);
    const members = [...new Set(rawMembers)];
    const isGroup = c.isGroup === true || members.length >= 2;
    const name = str(c.name).trim() || (isGroup ? members.slice(0, 3).join('、') : '');
    if (!name) return null;
    const fallbackSender = isGroup && members.length ? members[0] : name;
    const messages = arr(c.messages).map((m, mi) => normIMessageMessage(m, mi, fallbackSender)).filter(Boolean);
    const last = messages.length ? messages[messages.length - 1] : null;
    const profRaw = isObj(c.profile) ? c.profile : {};
    const profContent = str(profRaw.content).trim();
    const memRaw = isObj(c.memory) ? c.memory : {};
    return {
      id: str(c.id).trim() || `imc_${i}`,
      directoryContactId: isGroup ? '' : str(c.directoryContactId).trim(),
      name,
      isGroup,
      members: isGroup ? members : [],
      aliases: arr(c.aliases).map((a) => str(a).trim()).filter(Boolean),
      time: str(c.time) || (last ? last.time : '刚刚'),
      original: str(c.original) || (last ? last.original : ''),
      translation: str(c.translation) || (last ? last.translation : ''),
      unread: c.unread === true,
      translatedMessageIds: arr(c.translatedMessageIds).map((id) => str(id)).filter(Boolean),
      profile: {
        status: profContent ? 'ready' : 'empty',
        content: profContent,
        revisionPrompt: str(profRaw.revisionPrompt),
        version: profContent ? Math.max(1, Math.floor(num(profRaw.version) || 1)) : 0,
        updatedAt: Math.max(0, Math.floor(num(profRaw.updatedAt) || 0)),
      },
      memory: {
        relationshipStatus: str(memRaw.relationshipStatus),
        openMatters: arr(memRaw.openMatters).filter(isObj).map((m, mi) => ({
          id: str(m.id) || `om_${mi}`,
          text: str(m.text).trim(),
          done: m.done === true,
          updatedAt: Math.max(0, Math.floor(num(m.updatedAt) || 0)),
        })).filter((m) => m.text),
        longTermEntries: arr(memRaw.longTermEntries).filter(isObj).map((e, ei) => ({
          id: str(e.id) || `ltm_${ei}`,
          tag: str(e.tag).trim(),
          content: str(e.content).trim(),
          createdAt: Math.max(0, Math.floor(num(e.createdAt) || 0)),
          updatedAt: Math.max(0, Math.floor(num(e.updatedAt) || 0)),
        })).filter((e) => e.content),
        lastSummarizedMsgId: str(memRaw.lastSummarizedMsgId).trim(),
        lastSummarizedCount: Math.max(0, Math.floor(num(memRaw.lastSummarizedCount) || 0)),
        updatedAt: Math.max(0, Math.floor(num(memRaw.updatedAt) || 0)),
      },
      messages,
    };
  }
  function normWorldbookEntry(e, i) {
    if (!isObj(e)) return null;
    const uid = e.uid !== undefined && e.uid !== null ? e.uid : i;
    const constant = e.constant === true;
    const vectorized = !constant && e.vectorized === true;
    const lightType = oneOf(str(e.lightType), ['constant', 'selective', 'vectorized'], constant ? 'constant' : (vectorized ? 'vectorized' : 'selective'));
    const enabled = e.enabled !== false;
    const hostEnabled = typeof e.hostEnabled === 'boolean' ? e.hostEnabled : enabled;
    return {
      uid,
      comment: str(e.comment).trim() || '未命名条目',
      keys: arr(e.keys).map((k) => str(k).trim()).filter(Boolean),
      secondaryKeys: arr(e.secondaryKeys).map((k) => str(k).trim()).filter(Boolean),
      secondaryLogicLabel: str(e.secondaryLogicLabel).trim() || '与任意',
      constant,
      vectorized,
      lightType,
      enabled,
      hostEnabled,
      isOverridden: e.isOverridden === true,
      order: num(e.order) !== null ? num(e.order) : 100,
      scanDepth: num(e.scanDepth) !== null && num(e.scanDepth) > 0 ? Math.floor(num(e.scanDepth)) : null,
      contentPreview: str(e.contentPreview),
      charCount: Math.max(0, Math.floor(num(e.charCount) || 0)),
    };
  }
  function normWorldbookBook(b, i) {
    if (!isObj(b)) return null;
    const id = str(b.id) || `wb_${i}`;
    return {
      id,
      name: str(b.name).trim() || `世界书 ${i + 1}`,
      scopeBadge: str(b.scopeBadge).trim(),
      enabled: b.enabled !== false,
      overrideCount: Math.max(0, Math.floor(num(b.overrideCount) || 0)),
      importedAt: str(b.importedAt),
      entries: arr(b.entries).map(normWorldbookEntry).filter(Boolean),
    };
  }
  function normHostWorldbooks(raw) {
    const src = isObj(raw) ? raw : {};
    return {
      enabled: src.enabled !== false,
      books: arr(src.books).map(normWorldbookBook).filter(Boolean),
    };
  }
  function normAppWorldbooks(raw) {
    const src = isObj(raw) ? raw : {};
    const out = {};
    for (const appId of WB_APP_IDS) {
      const cfg = isObj(src[appId]) ? src[appId] : {};
      out[appId] = {
        enabled: cfg.enabled !== false,
        mode: 'append',
        books: arr(cfg.books).map(normWorldbookBook).filter(Boolean),
      };
    }
    return out;
  }

  /* ------------------------------------------------------------------ *
   * 状态
   * ------------------------------------------------------------------ */
  let doc = null;
  let win = null;
  let mounted = false;
  let destroyed = false;
  let vm = normalizeVM(safeGetState());

  const ui = {
    weiboTab: 'feed',
    weiboVisitor: null,
    weiboVisitorTab: 'posts',
    weiboNavStack: [],
    topicFilter: '',
    personFilter: null,
    mutualFilter: 'mutual',
    relationEditing: '',
    relationDelivery: {},
    addContactOpen: false,
    addDraft: null,
    expanded: new Set(),
    activeReplyPostId: '',
    drafts: {
      post: '',
      postTopic: '',
      customTopic: '',
      postDelivery: 'silent_refresh',
      composerOpen: false,
      comments: {},
      commentReplyTargets: {},
      commentDelivery: {},
    },
    chatEpoch: 0,
    pending: { post: false, comments: new Set(), refresh: false, test: false, aiTest: false, catalogPhone: false, catalogAi: false, inspect: false, relation: new Set(), sync: false, imessage: false, wbImport: false, hostWbSync: false, presetImport: false, dataImport: false, dataClear: false, dataExport: false },
    walletTab: 'phone',
    localCatalog: { source: '', currentModel: '', models: [], proxyPresets: [], byPreset: {} },
    catalogStatus: { phone: null, ai: null },
    modelListOpen: { phone: true, ai: true },
    presetListOpen: { phone: true, ai: true },
    imLightbox: null,
    wbCollapsedTranslations: new Set(),
    mediaLightbox: null,
    shareSheet: null,
    imCurrency: '',
    inspectorTab: 'main',
    inspectorAppId: 'weibo',
    inspectorActionId: '',
    inspectorKey: '',
    inspectorResult: null,
    imFilterMenu: false,
    imMoreMenu: false,
    imComposeOpen: false,
    imComposeMode: 'direct',
    imNewContact: '',
    imGroupNameDraft: '',
    imGroupMembersDraft: [],
    imGroupMemberInput: '',
    imGroupDetailAddInput: '',
    imDrafts: {},
    imDelivery: 'silent_refresh',
    imAutoScroll: false,
    imSelectMode: false,
    imSelectedIds: new Set(),
    imActionBubble: null,
    imFlashMsgId: '',
    imSuppressClickUntil: 0,
    wbAppId: 'weibo',
    wbExpandedBooks: new Set(),
    wbStatus: null,
    hostWbExpandedBooks: new Set(),
    hostWbSearch: {},
    hostWbLightFilter: {},
    presetScopeId: 'weibo',
    presetExpanded: new Set(),
    presetViewedEntries: new Set(),
    presetEditingEntry: null,
    presetCreatingForScope: '',
    presetCreateDraft: null,
    presetStatus: null,
    settingsReturnScreen: '',
    scrollToSection: '',
    walletPresetScopeId: 'ai_dossier',
    walletPresetDrafts: {},
    imDetailOpen: false,
    imDetailTab: 'profile',
    imProfileEditing: false,
    imProfileDraft: '',
    imProfileRevision: '',
    imProfileKeepPrev: true,
    imMemorySearch: '',
    imMemorySummaryFocus: '',
    imRelationshipEditing: false,
    imRelationshipDraft: '',
    imMemoryEntryForm: null,
    imMatterDraft: '',
    imMatterEditing: null,
    imRenameDraft: '',
    scroll: {},
    editingProfile: false,
    profileDraft: null,
    apiDraft: null,
    apiDirty: false,
    apiTest: null,
    aiApiDraft: null,
    aiApiDirty: false,
    aiApiTest: null,
    confirmDisable: false,
    confirmClearData: false,
    changelogShowAll: false,
    changelogExpanded: new Set(),
    dataStatus: null,
    islandNote: null,
    islandSeq: 0,
    likePulse: new Set(),
    tickerIndex: 0,
    focusRequest: '',
  };

  const refs = {};
  const timers = { clock: 0, ticker: 0, island: 0, flush: 0, notesToast: 0, orbIdle: 0, orbKbd: 0, replyDockHold: 0 };
  const listeners = [];
  let composing = false;
  let composingEl = null;
  let replyDockPointerHold = false;
  let replyDockFocusEpoch = 0;
  let screenPointerDown = false;
  function isScreenPointerActive() {
    return Boolean(screenPointerDown || timers.screenPointerHold);
  }
  let deferred = false;
  let isFullscreen = false;
  let shellPos = null;
  let shellScale = 1;
  let orbDrag = null;
  let resolvedOrbStyle = 'tab';
  let lastOrbUnreadCount = 0;
  let orbWasIdleOnDown = false;
  let shellDrag = null;
  let shellResize = null;
  let suppressOrbClickUntil = 0;
  const emitting = new Set();
  const redditSubApp = createRedditSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const facebookSubApp = createFacebookSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const liveSubApp = createLiveSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const xSubApp = createXSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const wechatSubApp = createWeChatSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const contactsSubApp = createContactsSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const aiSubApp = createAiSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const cameraSubApp = createCameraSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const photosSubApp = createPhotosSubApp({
    getDoc: () => doc,
    getWin: () => win,
    notifyIsland: (text, kind) => notifyIsland(text, kind),
  });
  const safeNotesCall = (name, payload) => {
    try {
      const res = payload === undefined ? emit(name) : emit(name, payload);
      if (res && typeof res.then === 'function') {
        return res.catch((err) => {
          notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
        });
      }
      return res;
    } catch (err) {
      notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
      return undefined;
    }
  };
  const notesSubApp = createNotesSubApp({
    onClosePhone: () => setOpen(false),
    onBackHome: () => switchScreen('home'),
    onToggleNotesDeltaApp: (payload) => safeNotesCall('onToggleNotesDeltaApp', payload),
    onUpdateNotesPrefs: (payload) => safeNotesCall('onUpdateNotesPrefs', payload),
    onGenerateNotesDigest: (payload) => safeNotesCall('onGenerateNotesDigest', payload),
    onDismissNotesDelta: () => safeNotesCall('onDismissNotesDelta'),
    onCreateManualNote: () => safeNotesCall('onCreateManualNote'),
    onSelectNote: (payload) => safeNotesCall('onSelectNote', payload),
    onToggleNoteStatus: (payload) => safeNotesCall('onToggleNoteStatus', payload),
    onRegenerateNoteDigest: (payload) => safeNotesCall('onRegenerateNoteDigest', payload),
    onDeleteNoteItem: (payload) => safeNotesCall('onDeleteNoteItem', payload),
    onUpdateNoteItem: (payload) => safeNotesCall('onUpdateNoteItem', payload),
  });

  function syncComposingLiveness() {
    if (!composing) return;
    if (!composingEl || !composingEl.isConnected || (doc && doc.activeElement && doc.activeElement !== composingEl)) {
      composing = false;
      composingEl = null;
    }
  }

  function hideNotesCloseToast() {
    if (win && timers.notesToast) {
      win.clearTimeout(timers.notesToast);
      timers.notesToast = 0;
    }
    if (refs.notesCloseToast && refs.notesCloseToast.parentNode) {
      refs.notesCloseToast.parentNode.removeChild(refs.notesCloseToast);
    }
    refs.notesCloseToast = null;
  }

  function showNotesCloseToast(unarchivedCount) {
    if (!mounted || destroyed || !refs.root || !doc || !win) return;
    const count = Math.max(0, Math.floor(Number(unarchivedCount) || 0));
    if (count <= 0) return;
    hideNotesCloseToast();
    const toast = h('div', {
      class: 'st-cp-notes-close-toast',
      role: 'status',
      'aria-live': 'polite',
    },
      h('div', {
        class: 'st-cp-notes-close-toast__text',
        text: `📱 本段有 ${count} 条新手机动态尚未记入备忘录`,
      }),
      h('div', { class: 'st-cp-notes-close-toast__actions' },
        h('button', {
          type: 'button',
          class: 'st-cp-notes-close-toast__btn st-cp-notes-close-toast__btn--primary',
          onclick: () => {
            hideNotesCloseToast();
            open('notes');
          },
        }, '立即总结'),
        h('button', {
          type: 'button',
          class: 'st-cp-notes-close-toast__btn',
          onclick: () => hideNotesCloseToast(),
        }, '直接回正戏')));
    refs.root.appendChild(toast);
    refs.notesCloseToast = toast;
    timers.notesToast = win.setTimeout(() => {
      timers.notesToast = 0;
      hideNotesCloseToast();
    }, 4000);
  }

  function on(target, type, fn, opts) {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(type, fn, opts);
    listeners.push([target, type, fn, opts]);
  }

  function emit(name, ...args) {
    const fn = cb[name];
    if (typeof fn !== 'function' || emitting.has(name)) return undefined;
    emitting.add(name);
    try {
      return fn(...args);
    } catch (err) {
      try { console.warn('[赛博小手机] 回调出错：', name, err); } catch (_) { /* ignore */ }
      return undefined;
    } finally {
      emitting.delete(name);
    }
  }
  async function callAsync(name, ...args) {
    const fn = cb[name];
    if (typeof fn !== 'function') throw new Error('这个功能还没接好，稍后再试');
    return fn(...args);
  }

  /* ------------------------------------------------------------------ *
   * DOM 构造（安全）
   * ------------------------------------------------------------------ */
  function append(el, kids) {
    for (const k of kids) {
      if (k == null || k === false) continue;
      if (Array.isArray(k)) append(el, k);
      else if (typeof k === 'string' || typeof k === 'number') el.appendChild(doc.createTextNode(String(k)));
      else el.appendChild(k);
    }
  }
  function h(tag, props, ...kids) {
    const el = doc.createElement(tag);
    if (props) {
      for (const k of Object.keys(props)) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = String(v);
        else if (k === 'value') el.value = String(v);
        else if (k === 'checked') el.checked = !!v;
        else if (k.length > 2 && k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, String(v));
      }
    }
    append(el, kids);
    return el;
  }

  const ICONS = {
    home: { els: [['path', { d: 'M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z' }]] },
    refresh: { els: [['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }], ['path', { d: 'M20.5 3.5V9h-5.5' }]] },
    sun: { els: [['circle', { cx: 12, cy: 12, r: 4 }], ['path', { d: 'M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4' }]] },
    moon: { els: [['path', { d: 'M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z' }]] },
    close: { els: [['path', { d: 'M6.5 6.5l11 11M17.5 6.5l-11 11' }]] },
    back: { els: [['path', { d: 'M15 4.5 7.5 12l7.5 7.5' }]] },
    chevron: { els: [['path', { d: 'M9 5l7 7-7 7' }]] },
    comment: { els: [['path', { d: 'M20.5 11.5a8.5 8 0 0 1-12.2 7.2L3.5 20l1.3-4.1A8.5 8 0 1 1 20.5 11.5z' }]] },
    repost: { els: [['path', { d: 'M16.5 3 20 6.5 16.5 10' }], ['path', { d: 'M4 11V9.5a3 3 0 0 1 3-3h13' }], ['path', { d: 'M7.5 21 4 17.5 7.5 14' }], ['path', { d: 'M20 13v1.5a3 3 0 0 1-3 3H4' }]] },
    heart: { els: [['path', { d: 'M12 20.3s-7.6-4.6-9.2-9.3C1.6 7.6 3.8 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.2 0 5.4 3.1 4.2 6.5-1.6 4.7-9.2 9.3-9.2 9.3z' }]] },
    send: { els: [['path', { d: 'M4 11.5 20.5 4 14 20.5l-2.8-6.7z' }], ['path', { d: 'M11.2 13.8 20.5 4' }]] },
    edit: { els: [['path', { d: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z' }], ['path', { d: 'M13.5 6.5l4 4' }]] },
    gear: { els: [['circle', { cx: 12, cy: 12, r: 3.2 }], ['path', { d: 'M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5' }]] },
    flame: { els: [['path', { d: 'M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.3 2.4-5.5 3.9-7.6.5 1.7 1.4 2.8 2.6 3.4-.2-3 .9-5.9 3.3-7.6-.1 3.3 4.7 5.6 4.7 11.4C20 18.2 16.3 21 12 21z' }]] },
    plus: { els: [['path', { d: 'M12 5v14M5 12h14' }]] },
    user: { els: [['circle', { cx: 12, cy: 8.5, r: 4 }], ['path', { d: 'M4 20.5c1.3-3.7 4.3-5.5 8-5.5s6.7 1.8 8 5.5' }]] },
    swap: { els: [['path', { d: 'M7 4 3.5 7.5 7 11' }], ['path', { d: 'M3.5 7.5h13' }], ['path', { d: 'M17 13l3.5 3.5L17 20' }], ['path', { d: 'M20.5 16.5h-13' }]] },
    check: { els: [['path', { d: 'M5 12.5 10 17.5 19.5 7' }]] },
    phone: { els: [['rect', { x: 6.5, y: 2.5, width: 11, height: 19, rx: 3 }], ['path', { d: 'M10.5 5.2h3' }], ['path', { d: 'M10.5 18.5h3' }]] },
    handset: { els: [['path', { d: 'M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z', fill: 'currentColor', stroke: 'none' }]] },
    bubble: { els: [['path', { d: 'M12 3.5c-5 0-9 3.3-9 7.4 0 2.4 1.4 4.5 3.5 5.9-.2 1.3-.9 2.6-1.9 3.6 2 0 3.8-.8 5-1.8.8.2 1.6.3 2.4.3 5 0 9-3.3 9-7.4S17 3.5 12 3.5z', fill: 'currentColor', stroke: 'none' }]] },
    flower: {
      els: [
        ['ellipse', { cx: 12, cy: 6.4, rx: 2.5, ry: 4.3, fill: '#FF9500', stroke: 'none', opacity: 0.9, transform: 'rotate(0 12 12)' }],
        ['ellipse', { cx: 12, cy: 6.4, rx: 2.5, ry: 4.3, fill: '#FFCC00', stroke: 'none', opacity: 0.9, transform: 'rotate(45 12 12)' }],
        ['ellipse', { cx: 12, cy: 6.4, rx: 2.5, ry: 4.3, fill: '#34C759', stroke: 'none', opacity: 0.9, transform: 'rotate(90 12 12)' }],
        ['ellipse', { cx: 12, cy: 6.4, rx: 2.5, ry: 4.3, fill: '#5AC8FA', stroke: 'none', opacity: 0.9, transform: 'rotate(135 12 12)' }],
        ['ellipse', { cx: 12, cy: 6.4, rx: 2.5, ry: 4.3, fill: '#007AFF', stroke: 'none', opacity: 0.9, transform: 'rotate(180 12 12)' }],
        ['ellipse', { cx: 12, cy: 6.4, rx: 2.5, ry: 4.3, fill: '#AF52DE', stroke: 'none', opacity: 0.9, transform: 'rotate(225 12 12)' }],
        ['ellipse', { cx: 12, cy: 6.4, rx: 2.5, ry: 4.3, fill: '#FF2D55', stroke: 'none', opacity: 0.9, transform: 'rotate(270 12 12)' }],
        ['ellipse', { cx: 12, cy: 6.4, rx: 2.5, ry: 4.3, fill: '#FF3B30', stroke: 'none', opacity: 0.9, transform: 'rotate(315 12 12)' }],
      ],
    },
    livecam: {
      els: [
        ['rect', { x: 2.8, y: 6.2, width: 13.4, height: 11.6, rx: 3, fill: 'currentColor', stroke: 'none' }],
        ['path', { d: 'M16.2 10.2 21.2 7.2v9.6l-5-3z', fill: 'currentColor', stroke: 'none' }],
        ['circle', { cx: 6.5, cy: 10, r: 1.5, fill: '#FF4D6A', stroke: 'none' }],
      ],
    },
    xlogo: { els: [['path', { d: 'M4.6 4h4.3l10.5 16h-4.3z', fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M18.8 4 5.2 20', 'stroke-width': 1.9 }]] },
    forum: { els: [['path', { d: 'M4 4.5h10.5a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z' }], ['path', { d: 'M19.5 9H20a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v3l-3.6-3H12' }]] },
    fblogo: { els: [['path', { d: 'M14.2 21v-8.1h2.7l.4-3.2h-3.1V7.6c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H8v3.2h2.8V21h3.4z', fill: 'currentColor', stroke: 'none' }]] },
    wallet: {
      els: [
        ['rect', { x: 2.8, y: 5.2, width: 18.4, height: 13.6, rx: 3.2, 'stroke-width': 1.8 }],
        ['path', { d: 'M3.2 9.4h17.6', 'stroke-width': 1.8 }],
        ['rect', { x: 14.2, y: 12.6, width: 4.2, height: 2.6, rx: 1, fill: 'currentColor', stroke: 'none' }],
      ],
    },
    copy: {
      els: [
        ['rect', { x: 8.5, y: 8.5, width: 11, height: 11, rx: 2.2, 'stroke-width': 1.8 }],
        ['path', { d: 'M5.5 15.5H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8.5a2 2 0 0 1 2 2v.5', 'stroke-width': 1.8 }],
      ],
    },
    photo: {
      els: [
        ['rect', { x: 3.2, y: 4.5, width: 17.6, height: 15, rx: 2.8, 'stroke-width': 1.8 }],
        ['circle', { cx: 8.6, cy: 9.4, r: 1.7, fill: 'currentColor', stroke: 'none' }],
        ['path', { d: 'M4 17.2l4.8-4.4a1.4 1.4 0 0 1 1.9 0l2.6 2.4 2.3-2.1a1.4 1.4 0 0 1 1.9 0L20 15.5', 'stroke-width': 1.8 }],
      ],
    },
    contactsbook: {
      els: [
        ['rect', { x: 4.2, y: 3.2, width: 15.6, height: 17.6, rx: 2.6, 'stroke-width': 1.8 }],
        ['circle', { cx: 12, cy: 9.8, r: 2.4, 'stroke-width': 1.7 }],
        ['path', { d: 'M8.2 16.6c.8-2 2.2-3 3.8-3s3 1 3.8 3', 'stroke-width': 1.7 }],
      ],
    },
    wechatlogo: {
      els: [
        ['path', { d: 'M9.4 5.2c-3.5 0-6.3 2.3-6.3 5.2 0 1.6.9 3.1 2.3 4l-.6 2.1 2.2-1.1c.8.2 1.6.3 2.4.3 3.5 0 6.3-2.3 6.3-5.2s-2.8-5.3-6.3-5.3z', fill: 'currentColor', stroke: 'none' }],
        ['path', { d: 'M15.6 10.6c-2.7 0-4.9 1.8-4.9 4.1 0 2.3 2.2 4.1 4.9 4.1.6 0 1.2-.1 1.8-.3l1.7.9-.5-1.6c1.1-.8 1.9-1.9 1.9-3.1 0-2.3-2.2-4.1-4.9-4.1z', fill: 'currentColor', stroke: 'none', opacity: 0.78 }],
      ],
    },
    at: { els: [['circle', { cx: 12, cy: 12, r: 3.6 }], ['path', { d: 'M15.6 12v1.4a2.6 2.6 0 0 0 5.2 0V12a8.8 8.8 0 1 0-3.4 6.9' }]] },
    eye: { els: [['path', { d: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z' }], ['circle', { cx: 12, cy: 12, r: 3 }]] },
    userplus: { els: [['circle', { cx: 10, cy: 8.5, r: 3.8 }], ['path', { d: 'M3 20c1.1-3.5 3.8-5.2 7-5.2 1.6 0 3 .4 4.2 1.2' }], ['path', { d: 'M18.5 13.5v6M15.5 16.5h6' }]] },
    more: {
      els: [
        ['circle', { cx: 12, cy: 12, r: 9.2, 'stroke-width': 1.6 }],
        ['circle', { cx: 7.7, cy: 12, r: 1.25, fill: 'currentColor', stroke: 'none' }],
        ['circle', { cx: 12, cy: 12, r: 1.25, fill: 'currentColor', stroke: 'none' }],
        ['circle', { cx: 16.3, cy: 12, r: 1.25, fill: 'currentColor', stroke: 'none' }],
      ],
    },
    compose: {
      els: [
        ['path', { d: 'M13.6 5.2H6.4c-1.2 0-2.2 1-2.2 2.2v10.2c0 1.2 1 2.2 2.2 2.2h10.2c1.2 0 2.2-1 2.2-2.2V10.4', 'stroke-width': 1.7 }],
        ['path', { d: 'M11.7 12.3 19.5 4.5M14.2 4.2h5.6v5.6', 'stroke-width': 1.7 }],
      ],
    },
    facetime: {
      els: [
        ['rect', { x: 2, y: 7, width: 13, height: 10, rx: 2.5, 'stroke-width': 1.8 }],
        ['path', { d: 'M15 10l4.5-2.5c.6-.3 1.5.1 1.5.9v7.2c0 .8-.9 1.3-1.5.9L15 14', 'stroke-width': 1.8 }],
      ],
    },
    arrowup: { els: [['path', { d: 'M12 20V4m-6.5 6.5L12 4l6.5 6.5', 'stroke-width': 2.5 }]] },
    mic: {
      vb: '0 0 24 24',
      els: [
        ['rect', { x: 9, y: 3, width: 6, height: 11, rx: 3, fill: 'currentColor', stroke: 'none' }],
        ['path', { d: 'M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6', 'stroke-width': 2 }],
      ],
    },
    book: {
      els: [
        ['path', { d: 'M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16H7a2.5 2.5 0 0 0-2.5 2.5z', 'stroke-width': 1.8 }],
        ['path', { d: 'M4.5 18.5A2.5 2.5 0 0 1 7 16h12.5', 'stroke-width': 1.8 }],
      ],
    },
    upload: {
      els: [
        ['path', { d: 'M12 15V4m-4.5 4.5L12 4l4.5 4.5', 'stroke-width': 2 }],
        ['path', { d: 'M4.5 15.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3', 'stroke-width': 2 }],
      ],
    },
    trash: {
      els: [
        ['path', { d: 'M4.5 7h15M9.5 7V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3V7', 'stroke-width': 1.8 }],
        ['path', { d: 'M6.8 7l.9 12.2c.1.9.8 1.5 1.7 1.5h5.2c.9 0 1.6-.6 1.7-1.5L17.2 7', 'stroke-width': 1.8 }],
      ],
    },
    share: {
      els: [
        ['path', { d: 'M12 15V4m-4.2 4.2L12 4l4.2 4.2', 'stroke-width': 2 }],
        ['path', { d: 'M5.5 13.5v4.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4.5', 'stroke-width': 1.9 }],
      ],
    },
    download: {
      els: [
        ['path', { d: 'M12 4v11m-4.2-4.2L12 15l4.2-4.2', 'stroke-width': 2 }],
        ['path', { d: 'M5.5 14.5v3.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-3.5', 'stroke-width': 1.9 }],
      ],
    },
    transfer: {
      els: [
        ['path', { d: 'M5 8.5h13m-3.5-3.5L18 8.5 14.5 12', 'stroke-width': 2 }],
        ['path', { d: 'M19 15.5H6m3.5 3.5L6 15.5 9.5 12', 'stroke-width': 2 }],
      ],
    },
    redpacket: {
      els: [
        ['rect', { x: 4.5, y: 3.2, width: 15, height: 17.6, rx: 2.6, 'stroke-width': 1.8 }],
        ['path', { d: 'M4.8 9.2c2.2 1.8 4.6 2.7 7.2 2.7s5-0.9 7.2-2.7', 'stroke-width': 1.7 }],
        ['circle', { cx: 12, cy: 11.8, r: 2, fill: 'currentColor', stroke: 'none' }],
      ],
    },
    replyturn: {
      els: [
        ['path', { d: 'M9 14 4 9l5-5' }],
        ['path', { d: 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v3.5' }],
      ],
    },
    checklist: {
      els: [
        ['circle', { cx: 12, cy: 12, r: 9 }],
        ['path', { d: 'm8.5 12.2 2.3 2.3 4.8-5' }],
      ],
    },
    group: {
      els: [
        ['circle', { cx: 9, cy: 8.5, r: 3.2 }],
        ['path', { d: 'M3.2 19a5.8 5.8 0 0 1 11.6 0' }],
        ['circle', { cx: 16.5, cy: 9.5, r: 2.5 }],
        ['path', { d: 'M15.5 19h5.3a4.4 4.4 0 0 0-4.3-4.2' }],
      ],
    },
    vbadge: { els: [['circle', { cx: 12, cy: 12, r: 10, fill: 'currentColor', stroke: 'none' }], ['path', { d: 'M7.6 8.6 12 16l4.4-7.4', stroke: '#fff', 'stroke-width': 2.6 }]] },
    signal: {
      vb: '0 0 18 12',
      els: [
        ['rect', { x: 0, y: 8, width: 3, height: 4, rx: 0.8, fill: 'currentColor', stroke: 'none' }],
        ['rect', { x: 5, y: 5.5, width: 3, height: 6.5, rx: 0.8, fill: 'currentColor', stroke: 'none' }],
        ['rect', { x: 10, y: 3, width: 3, height: 9, rx: 0.8, fill: 'currentColor', stroke: 'none' }],
        ['rect', { x: 15, y: 0, width: 3, height: 12, rx: 0.8, fill: 'currentColor', stroke: 'none' }],
      ],
    },
    wifi: {
      vb: '0 0 16 12',
      els: [
        ['path', { d: 'M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0z', fill: 'currentColor', stroke: 'none' }],
        ['path', { d: 'M3.6 7a6.3 6.3 0 0 1 8.8 0', 'stroke-width': 1.7 }],
        ['path', { d: 'M1.2 4.4a9.8 9.8 0 0 1 13.6 0', 'stroke-width': 1.7 }],
      ],
    },
    battery: {
      vb: '0 0 27 12',
      els: [
        ['rect', { x: 0.6, y: 0.6, width: 22.8, height: 10.8, rx: 3.2, 'stroke-width': 1.1, opacity: 0.45 }],
        ['rect', { x: 2.2, y: 2.2, width: 17.6, height: 7.6, rx: 1.8, fill: 'currentColor', stroke: 'none' }],
        ['path', { d: 'M25 4.2v3.6c.9-.3 1.4-1 1.4-1.8s-.5-1.5-1.4-1.8z', fill: 'currentColor', stroke: 'none', opacity: 0.5 }],
      ],
    },
  };
  function icon(name, cls) {
    const spec = ICONS[name] || ICONS.plus;
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', spec.vb || '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', `st-cp-icon st-cp-icon--${name}${cls ? ` ${cls}` : ''}`);
    for (const [tag, attrs] of spec.els) {
      const el = doc.createElementNS(SVG_NS, tag);
      for (const k of Object.keys(attrs)) el.setAttribute(k, String(attrs[k]));
      svg.appendChild(el);
    }
    return svg;
  }

  const EN_MENTION_STOPWORDS = new Set([
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'but', 'by', 'can', 'could',
    'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have', 'he', 'her', 'here',
    'him', 'his', 'how', 'i', 'idk', 'if', 'imo', 'in', 'into', 'is', 'it', 'its',
    'just', 'like', 'lol', 'me', 'my', 'no', 'not', 'now', 'of', 'ok', 'omg', 'on',
    'or', 'our', 'out', 'please', 'say', 'says', 'see', 'she', 'should', 'so', 'some',
    'tbh', 'than', 'thanks', 'that', 'the', 'their', 'them', 'then', 'there', 'these',
    'they', 'this', 'to', 'too', 'up', 'us', 'very', 'was', 'we', 'were', 'what',
    'when', 'where', 'which', 'who', 'why', 'will', 'with', 'would', 'wtf', 'yes',
    'you', 'your',
  ]);

  function escapeRegexChar(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function collectKnownWeiboMentionEntries() {
    const map = new Map();
    const addCandidate = (rawVal) => {
      const cleaned = str(rawVal).trim().replace(/^@+/, '').replace(/\s+/g, ' ').trim();
      if (!cleaned || cleaned.length > 48) return;
      const lower = cleaned.toLowerCase();
      if (!map.has(lower)) {
        const parts = cleaned.split(' ').map(escapeRegexChar);
        const endsAscii = /[A-Za-z0-9_]$/.test(cleaned);
        const pattern = new RegExp(
          `^${parts.join('[ \\t]+')}${endsAscii ? '(?![A-Za-z0-9_])' : ''}`,
          'iu'
        );
        map.set(lower, { canonical: cleaned, lower, len: cleaned.length, pattern });
      }
    };

    addCandidate(vm.userName);
    addCandidate(vm.charName);
    if (vm.weibo) {
      addCandidate(vm.weibo.accounts?.main?.handle);
      addCandidate(vm.weibo.accounts?.alt?.handle);
      for (const mode of ['main', 'alt']) {
        for (const c of arr(vm.weibo.contacts?.[mode])) {
          if (!c) continue;
          addCandidate(c.name);
          addCandidate(c.handle);
        }
      }
      for (const p of arr(vm.weibo.posts)) {
        if (!p) continue;
        addCandidate(p.authorName);
        addCandidate(p.authorHandle);
        for (const cm of arr(p.comments)) {
          if (cm) addCandidate(cm.authorName);
        }
      }
    }
    for (const c of arr(vm.contacts?.items)) {
      if (!c) continue;
      addCandidate(c.name);
      addCandidate(c.handle);
      for (const al of arr(c.aliases)) addCandidate(al);
    }
    for (const c of arr(vm.imessage?.contacts)) {
      if (!c) continue;
      addCandidate(c.name);
      for (const al of arr(c.aliases)) addCandidate(al);
    }
    for (const p of arr(vm.x?.profiles)) {
      if (!p) continue;
      addCandidate(p.name);
      addCandidate(p.handle);
    }
    for (const p of arr(vm.facebook?.people)) {
      if (p) addCandidate(p.name);
    }

    return [...map.values()].sort((a, b) => b.len - a.len);
  }

  function matchWeiboMentionAt(source, atIdx, knownEntries) {
    const rest = source.slice(atIdx + 1);
    if (!rest) return null;

    // 1. Longest-first case-insensitive match against all known people / handles (e.g. `@eunice winslow` -> `Eunice Winslow`)
    for (const entry of knownEntries) {
      const hit = entry.pattern.exec(rest);
      if (hit && hit[0]) {
        return {
          rawMention: `@${hit[0]}`,
          targetName: entry.canonical,
        };
      }
    }

    // 2. Capitalized Title-Case multi-word Latin full name (e.g. `@Marcus Vance`, `@Eunice Winslow`)
    const titleCaseHit = /^[A-Z][A-Za-z'’-]{1,24}(?:[ \t]+[A-Z][A-Za-z'’-]{1,24}){1,2}(?![A-Za-z0-9_])/.exec(rest);
    if (titleCaseHit && titleCaseHit[0]) {
      const rawBody = titleCaseHit[0];
      return {
        rawMention: `@${rawBody}`,
        targetName: rawBody.replace(/\s+/g, ' ').trim(),
      };
    }

    // 3. Lowercase 2-word ASCII Latin full name followed by CJK / punctuation / newline / end (e.g. `@eunice winslow 出来看`)
    const lowerTwoWordHit = /^([a-z]{2,22})[ \t]+([a-z]{2,22})(?=$|[\r\n]|[\s,.;:!?，。！？；：、（）()【】「」"'“”]|[^\x00-\x7F])/.exec(rest);
    if (lowerTwoWordHit) {
      const w1 = lowerTwoWordHit[1].toLowerCase();
      const w2 = lowerTwoWordHit[2].toLowerCase();
      const afterTwo = rest.slice(lowerTwoWordHit[0].length);
      const followedByMoreAsciiWords = /^[ \t]+[A-Za-z]/.test(afterTwo);
      if (!followedByMoreAsciiWords && !EN_MENTION_STOPWORDS.has(w1) && !EN_MENTION_STOPWORDS.has(w2)) {
        const rawBody = lowerTwoWordHit[0];
        return {
          rawMention: `@${rawBody}`,
          targetName: rawBody.replace(/\s+/g, ' ').trim(),
        };
      }
    }

    // 4. Standard single-token @handle / @昵称
    const singleHit = /^[\p{L}\p{N}_-]{1,30}/u.exec(rest);
    if (singleHit && singleHit[0]) {
      return {
        rawMention: `@${singleHit[0]}`,
        targetName: singleHit[0],
      };
    }
    return null;
  }

  /** 把正文里的 #话题# 与 @昵称（支持双词英文全名如 @eunice winslow）切成文字节点 + 高亮可点击按钮 */
  function richText(text, cls) {
    const wrap = h('span', { class: cls });
    const s = str(text);
    if (!s) return wrap;
    const knownEntries = s.includes('@') ? collectKnownWeiboMentionEntries() : [];
    const triggerRe = /(#[^#\n]{1,40}#)|@/g;
    let last = 0;
    let m;
    while ((m = triggerRe.exec(s)) !== null) {
      if (m[1]) {
        if (m.index > last) wrap.appendChild(doc.createTextNode(s.slice(last, m.index)));
        const tag = m[1];
        wrap.appendChild(h('button', {
          type: 'button',
          class: 'st-cp-topic',
          text: tag,
          'aria-label': `查看话题 ${tag}`,
          onclick: (e) => { e.stopPropagation(); setTopicFilter(tag); },
        }));
        last = m.index + tag.length;
        triggerRe.lastIndex = last;
      } else {
        const prevChar = m.index > 0 ? s[m.index - 1] : '';
        if (prevChar && /[A-Za-z0-9._-]/.test(prevChar)) {
          continue;
        }
        const matched = matchWeiboMentionAt(s, m.index, knownEntries);
        if (!matched) continue;
        if (m.index > last) wrap.appendChild(doc.createTextNode(s.slice(last, m.index)));
        const { rawMention, targetName } = matched;
        wrap.appendChild(h('button', {
          type: 'button',
          class: 'st-cp-mention',
          text: rawMention,
          'aria-label': `查看 ${rawMention} 的微博主页`,
          onclick: (e) => {
            e.stopPropagation();
            openWeiboPersonProfile({ name: targetName, handle: `@${targetName.replace(/\s+/g, '')}` });
          },
        }));
        last = m.index + rawMention.length;
        triggerRe.lastIndex = last;
      }
    }
    if (last < s.length) wrap.appendChild(doc.createTextNode(s.slice(last)));
    return wrap;
  }

  function segmented(options, current, onPick, ariaLabel, focusPrefix, extraCls) {
    return h('div', { class: `st-cp-seg${extraCls ? ` ${extraCls}` : ''}`, role: 'radiogroup', 'aria-label': ariaLabel },
      options.map((o) => h('button', {
        type: 'button',
        role: 'radio',
        class: `st-cp-seg__btn${o.value === current ? ' is-active' : ''}`,
        'aria-checked': o.value === current ? 'true' : 'false',
        'data-cp-focus': `${focusPrefix}:${o.value}`,
        disabled: o.disabled ? true : null,
        onclick: () => { if (o.value !== current) onPick(o.value); },
      }, o.label)));
  }

  function switchEl(checked, label, onToggle, focusKey) {
    return h('button', {
      type: 'button',
      role: 'switch',
      class: `st-cp-switch${checked ? ' is-on' : ''}`,
      'aria-checked': checked ? 'true' : 'false',
      'aria-label': label,
      'data-cp-focus': focusKey,
      onclick: () => onToggle(!checked),
    }, h('span', { class: 'st-cp-switch__knob' }));
  }

  function verifyIcon(type) {
    if (!['gold_v', 'red_v', 'blue_v'].includes(type)) return null;
    const label = { gold_v: '金V认证', red_v: '红V认证', blue_v: '蓝V认证' }[type];
    const wrap = h('span', { class: `st-cp-vbadge st-cp-vbadge--${type}`, title: label, role: 'img', 'aria-label': label });
    wrap.appendChild(icon('vbadge'));
    return wrap;
  }

  function tagTone(text) {
    const t = str(text);
    if (!t) return 'default';
    if (/钻粉/.test(t)) return 'diamond';
    if (/铁粉/.test(t)) return 'iron';
    if (/cp/i.test(t)) return 'cp';
    if (/唯粉|大粉|站姐/.test(t)) return 'solo';
    if (/营销|娱乐博主|八卦|娱记/.test(t)) return 'marketing';
    if (/工作室|官方|剧组|经纪/.test(t)) return 'studio';
    if (/狗仔|爆料|扒/.test(t)) return 'paparazzi';
    if (/路人|吃瓜/.test(t)) return 'passerby';
    if (/黑/.test(t)) return 'anti';
    return 'default';
  }
  function fanTag(text) {
    const t = str(text).trim();
    if (!t) return null;
    return h('span', { class: `st-cp-tag st-cp-tag--${tagTone(t)}`, text: t });
  }

  /* ------------------------------------------------------------------ *
   * 计算属性
   * ------------------------------------------------------------------ */
  function isCompactOrTouch() {
    if (!win) return false;
    let coarse = false;
    try { coarse = !!(win.matchMedia && win.matchMedia('(pointer: coarse)').matches); } catch (_) { coarse = false; }
    return win.innerWidth <= 768 || coarse;
  }
  function computeFullscreen() {
    const mode = vm.prefs.shellMode;
    if (mode === 'fullscreen') return true;
    if (mode === 'floating') return false;
    return isCompactOrTouch();
  }
  function computeOrbStyle() {
    const mode = vm.prefs.orbStyle;
    if (mode === 'tab' || mode === 'bar' || mode === 'classic') return mode;
    return isCompactOrTouch() ? 'bar' : 'tab';
  }
  function activeAccount() { return vm.weibo.accounts[vm.weibo.activeAccount]; }
  function accountName(acc) {
    if (!acc) return '我';
    if (acc.handle) return acc.handle;
    if (acc.mode === 'main') return vm.userName || '我的大号';
    return '我的小号';
  }
  function modeLabel(mode) { return mode === 'alt' ? '小号' : '大号'; }
  function postMatchesPerson(p, person) {
    if (!person || !person.name) return true;
    const nameLower = str(person.name).trim().toLowerCase();
    const nameCompact = nameLower.replace(/\s+/g, '');
    const handleLower = str(person.handle).trim().replace(/^@+/, '').toLowerCase();
    const pAuthorLower = str(p.authorName).trim().toLowerCase();
    const pHandleLower = str(p.authorHandle).trim().replace(/^@+/, '').toLowerCase();
    const pContentLower = str(p.content).toLowerCase();
    if (nameLower && (pAuthorLower === nameLower || pContentLower.includes(nameLower))) return true;
    if (nameCompact && (pHandleLower === nameCompact || pContentLower.includes(`@${nameCompact}`))) return true;
    if (handleLower && (pHandleLower === handleLower || pContentLower.includes(`@${handleLower}`))) return true;
    return p.comments.some((c) => {
      const ca = str(c.authorName).trim().toLowerCase();
      const cc = str(c.content).toLowerCase();
      return (nameLower && (ca === nameLower || cc.includes(nameLower)))
        || (nameCompact && cc.includes(`@${nameCompact}`));
    });
  }
  function postMatchesFilter(p, tag) {
    if (!tag) return true;
    const bare = stripTag(tag);
    return stripTag(p.topicTag) === bare || p.content.includes(tag);
  }

  /* ------------------------------------------------------------------ *
   * 交互动作
   * ------------------------------------------------------------------ */
  function setOpen(next) {
    const open = !!next;
    if (vm.isOpen === open) return;
    const wasOpen = vm.isOpen;
    vm.isOpen = open;
    if (open) {
      hideNotesCloseToast();
      try {
        const storage = win && win.localStorage;
        if (storage) {
          const seenKey = 'st_cyber_phone_seen_version_v1';
          const prevSeen = str(storage.getItem(seenKey)).trim();
          if (prevSeen !== CURRENT_PHONE_VERSION) {
            storage.setItem(seenKey, CURRENT_PHONE_VERSION);
            if (prevSeen) {
              notifyIsland(`已更新至 v${CURRENT_PHONE_VERSION} · 可在设置查看更新记录`, 'success');
            }
          }
        }
      } catch (_) { /* ignore storage restrictions */ }
    } else {
      composing = false;
      composingEl = null;
    }
    if (wasOpen && !open && vm.activeScreen === 'live') {
      try { liveSubApp.resetState(); } catch (_) { /* ignore */ }
    }
    if (!open) {
      ui.activeReplyPostId = '';
      const a = doc && doc.activeElement;
      if (a && refs.root && refs.root.contains(a)) {
        try { a.blur(); } catch (_) { /* ignore */ }
        if (refs.orb && !refs.orb.hidden) { try { refs.orb.focus({ preventScroll: true }); } catch (_) { /* ignore */ } }
      }
      const unarchived = vm.notesDeltaReport ? vm.notesDeltaReport.totalUnarchivedCount : 0;
      if (wasOpen && unarchived > 0 && vm.notes && vm.notes.closeReminderEnabled !== false) {
        showNotesCloseToast(unarchived);
      }
    }
    paint(true);
    emit('onToggleOpen', open);
    if (open && refs.shell) {
      win.setTimeout(() => {
        if (vm.isOpen && refs.shell && !refs.shell.contains(doc.activeElement)) {
          try { refs.shell.focus({ preventScroll: true }); } catch (_) { /* ignore */ }
        }
      }, 60);
    }
  }
  function switchScreen(screen, opts) {
    composing = false;
    composingEl = null;
    ui.activeReplyPostId = '';
    const s = oneOf(screen, SCREENS, 'home');
    if (isObj(opts) && (opts.walletTab === 'ai' || opts.walletTab === 'phone')) {
      ui.walletTab = opts.walletTab;
    }
    if (s === 'settings') {
      if (isObj(opts) && opts.returnScreen && SCREENS.includes(opts.returnScreen)) {
        ui.settingsReturnScreen = opts.returnScreen;
      } else if (!isObj(opts) || !opts.preserveReturnScreen) {
        ui.settingsReturnScreen = '';
      }
    } else if (s === 'home') {
      ui.settingsReturnScreen = '';
    }
    ui.imFilterMenu = false;
    ui.imMoreMenu = false;
    if (s !== vm.activeScreen) {
      ui.shareSheet = null;
      ui.mediaLightbox = null;
      ui.imLightbox = null;
    }
    if (s !== 'imessage') {
      ui.imSelectMode = false;
      ui.imSelectedIds.clear();
      ui.imActionBubble = null;
    }
    if (s === 'imessage' && vm.imessage.activeContact) ui.imAutoScroll = true;
    if (s === vm.activeScreen) { paint(true); return; }
    if (vm.activeScreen === 'live' && s !== 'live') {
      try { liveSubApp.resetState(); } catch (_) { /* ignore */ }
    }
    vm.activeScreen = s;
    if (s === 'weibo') vm.weibo.unreadCount = 0;
    if (s === 'wechat') vm.wechat.unreadCount = 0;
    if (s === 'forum') vm.forum.unreadCount = 0;
    if (s === 'live') vm.live.unreadCount = 0;
    if (s === 'contacts') vm.contacts.unreadCount = 0;
    paint(true);
    emit('onSwitchScreen', s);
  }
  function openWeibo(tab, extra) {
    ui.activeReplyPostId = '';
    ui.weiboVisitor = null;
    ui.weiboNavStack = [];
    ui.weiboTab = oneOf(tab, WEIBO_TABS, ui.weiboTab);
    if (extra && extra.composer) { ui.drafts.composerOpen = true; ui.focusRequest = 'composer'; }
    switchScreen('weibo');
  }
  function toggleTheme() {
    const next = vm.prefs.theme === 'night' ? 'day' : 'night';
    vm.prefs.theme = next;
    paint(true);
    emit('onChangeTheme', next);
  }
  function setTheme(t) {
    if (t === vm.prefs.theme) return;
    vm.prefs.theme = t;
    paint(true);
    emit('onChangeTheme', t);
  }
  function setDefaultLanguage(lang) {
    const next = oneOf(lang, ['zh', 'en'], 'zh');
    if (next === vm.prefs.defaultLanguage) return;
    vm.prefs.defaultLanguage = next;
    for (const c of vm.imessage.contacts) c.translatedMessageIds = [];
    paint(true);
    emit('onChangeDefaultLanguage', next);
    notifyIsland(next === 'zh' ? '默认显示语言已设为中文' : '默认显示语言已设为英文', 'info');
  }
  function setShellMode(m) {
    if (m === vm.prefs.shellMode) return;
    vm.prefs.shellMode = m;
    paint(true);
    emit('onChangeShellMode', m);
  }
  function setOrbStyle(m) {
    const next = oneOf(m, ORB_STYLE_PREFS, 'tab');
    if (next === vm.prefs.orbStyle) return;
    vm.prefs.orbStyle = next;
    wakeOrb();
    paint(true);
    emit('onChangeOrbStyle', next);
  }
  function setRefreshTriggerMode(mode) {
    const next = oneOf(mode, ['manual_only', 'auto_on_post'], 'manual_only');
    if (next === vm.prefs.refreshTriggerMode) return;
    vm.prefs.refreshTriggerMode = next;
    paint(true);
    emit('onChangeRefreshTriggerMode', next);
    notifyIsland(
      next === 'manual_only'
        ? '已设为手动刷新：可连发多条后再点 ↻ 统一刷回复'
        : '已设为即发即刷：发帖或评论后立即自动生成回复',
      'info',
    );
  }
  function switchAccount(mode) {
    if (mode === vm.weibo.activeAccount) return;
    vm.weibo.activeAccount = mode;
    ui.editingProfile = false;
    ui.profileDraft = null;
    ui.relationEditing = '';
    ui.addContactOpen = false;
    ui.addDraft = null;
    paint(true);
    emit('onSwitchAccount', mode);
    notifyIsland(mode === 'alt' ? '已切到小号，放心吃瓜' : '已切回大号，注意形象管理', 'info');
  }
  function normalizeWeiboLookup(val) {
    return str(val).trim().replace(/^@+/, '').replace(/\s+/g, ' ').toLowerCase();
  }
  function matchOwnWeiboAccountMode(name, handle) {
    const n = normalizeWeiboLookup(name);
    const nCompact = n.replace(/\s+/g, '');
    const hdl = normalizeWeiboLookup(handle);
    const hdlCompact = hdl.replace(/\s+/g, '');
    const vmUser = normalizeWeiboLookup(vm.userName);
    const vmUserCompact = vmUser.replace(/\s+/g, '');
    for (const m of ['main', 'alt']) {
      const acc = vm.weibo && vm.weibo.accounts ? vm.weibo.accounts[m] : null;
      if (!acc) continue;
      const accN = normalizeWeiboLookup(accountName(acc));
      const accNCompact = accN.replace(/\s+/g, '');
      const rawH = normalizeWeiboLookup(acc.handle);
      const rawHCompact = rawH.replace(/\s+/g, '');
      if (
        (n && (n === accN || (rawH && n === rawH)))
        || (nCompact && (nCompact === accNCompact || (rawHCompact && nCompact === rawHCompact)))
        || (hdl && (hdl === accN || (rawH && hdl === rawH)))
        || (hdlCompact && (hdlCompact === accNCompact || (rawHCompact && hdlCompact === rawHCompact)))
      ) {
        return m;
      }
      if (m === 'main' && vmUser && (
        n === vmUser
        || (nCompact && nCompact === vmUserCompact)
        || hdl === vmUser
        || (hdlCompact && hdlCompact === vmUserCompact)
      )) {
        return 'main';
      }
    }
    return '';
  }
  function pushWeiboNavSnapshot() {
    const snap = {
      tab: ui.weiboTab || 'feed',
      accountMode: vm.weibo.activeAccount,
      visitor: ui.weiboVisitor ? { ...ui.weiboVisitor } : null,
      visitorTab: ui.weiboVisitorTab || 'posts',
      topicFilter: ui.topicFilter || '',
      personFilter: ui.personFilter ? { ...ui.personFilter } : null,
    };
    const top = ui.weiboNavStack.length > 0 ? ui.weiboNavStack[ui.weiboNavStack.length - 1] : null;
    if (
      top &&
      top.tab === snap.tab &&
      top.accountMode === snap.accountMode &&
      top.visitor?.name === snap.visitor?.name &&
      top.visitor?.handle === snap.visitor?.handle &&
      top.visitorTab === snap.visitorTab &&
      top.topicFilter === snap.topicFilter
    ) {
      return;
    }
    ui.weiboNavStack.push(snap);
    if (ui.weiboNavStack.length > 20) ui.weiboNavStack.shift();
  }
  function weiboBackOrHome() {
    ui.activeReplyPostId = '';
    if (ui.weiboNavStack.length > 0) {
      const prev = ui.weiboNavStack.pop();
      if (prev) {
        ui.weiboTab = WEIBO_TABS.includes(prev.tab) ? prev.tab : 'feed';
        ui.weiboVisitor = prev.visitor || null;
        ui.weiboVisitorTab = prev.visitorTab || 'posts';
        ui.topicFilter = prev.topicFilter || '';
        ui.personFilter = prev.personFilter || null;
        ui.relationEditing = '';
        if (vm.weibo.activeAccount !== prev.accountMode) switchAccount(prev.accountMode);
        else paint(true);
        return;
      }
    }
    if (ui.weiboVisitor) {
      ui.weiboVisitor = null;
      ui.relationEditing = '';
      paint(true);
      return;
    }
    switchScreen('home');
  }
  function openWeiboPersonProfile(target) {
    const t = isObj(target) ? target : { name: str(target) };
    const cleanName = str(t.name).trim().replace(/^@+/, '').trim();
    const rawHandle = str(t.handle).trim();
    const cleanHandle = rawHandle ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`) : '';
    const displayName = cleanName || cleanHandle.replace(/^@+/, '');
    if (!displayName) return;

    const ownMode = t.isSelf
      ? (t.accountMode === 'alt' ? 'alt' : (t.accountMode === 'main' ? 'main' : vm.weibo.activeAccount))
      : matchOwnWeiboAccountMode(displayName, cleanHandle);
    if (ownMode) {
      if (!(ui.weiboTab === 'me' && !ui.weiboVisitor && vm.weibo.activeAccount === ownMode)) {
        pushWeiboNavSnapshot();
      }
      ui.activeReplyPostId = '';
      ui.weiboVisitor = null;
      ui.relationEditing = '';
      ui.weiboTab = 'me';
      if (vm.weibo.activeAccount !== ownMode) switchAccount(ownMode);
      if (vm.activeScreen !== 'weibo') switchScreen('weibo');
      else paint(true);
      return;
    }

    const curVis = ui.weiboVisitor;
    if (curVis && normalizeWeiboLookup(curVis.name) === normalizeWeiboLookup(displayName) &&
      (!cleanHandle || normalizeWeiboLookup(curVis.handle) === normalizeWeiboLookup(cleanHandle)) &&
      vm.activeScreen === 'weibo') {
      return;
    }
    pushWeiboNavSnapshot();
    const nameKey = normalizeWeiboLookup(displayName);
    const handleKey = normalizeWeiboLookup(cleanHandle);
    const hasAuthored = vm.weibo.posts.some((p) => !p.isPlayerPost && (
      normalizeWeiboLookup(p.authorName) === nameKey ||
      (handleKey && normalizeWeiboLookup(p.authorHandle) === handleKey)
    ));
    ui.activeReplyPostId = '';
    ui.weiboVisitor = { name: displayName, handle: cleanHandle };
    ui.weiboVisitorTab = hasAuthored ? 'posts' : 'related';
    ui.relationEditing = '';
    ui.scroll[`weibo:visitor:${displayName}`] = 0;
    if (vm.activeScreen !== 'weibo') switchScreen('weibo');
    else paint(true);
  }
  function encodeWeiboProfileAnchor(rawName) {
    const base = str(rawName)
      .trim()
      .replace(/^@+/, '')
      .replace(/[|｜\[\]]/g, '')
      .slice(0, 42);
    if (!base) return '';
    return `profile:${base.replace(/%/g, '%25').replace(/\s+/g, '%20')}`;
  }
  function decodeWeiboProfileAnchor(rawVal) {
    const body = str(rawVal).trim().replace(/^profile:/i, '');
    if (!body) return '';
    try {
      return decodeURIComponent(body).trim();
    } catch (_) {
      return body.replace(/%20/g, ' ').trim();
    }
  }
  function shareWeiboProfileToIMessage(target) {
    const info = resolveWeiboVisitorInfo(target);
    const authorLabel = info.handle ? `${info.name} (${info.handle})` : info.name;
    const verifyPart = info.verifyLabel
      ? `认证：${info.verifyLabel}`
      : (info.badgeText ? `标签：${info.badgeText}` : '');
    const statsPart = `粉丝 ${fmtCount(info.followers, '0')} · 微博 ${info.authoredPosts.length}`;
    const cleanBio = splitWeiboTranslation(str(info.bio)).original.replace(/\s+/g, ' ').trim().slice(0, 240);
    const bioPart = cleanBio ? `简介：${cleanBio}` : '';
    const latestParts = info.authoredPosts[0] && info.authoredPosts[0].content
      ? splitWeiboTranslation(str(info.authoredPosts[0].content))
      : { original: '', translation: '' };
    const latestText = (latestParts.translation || latestParts.original).replace(/\s+/g, ' ').trim().slice(0, 240);
    const latestPart = latestText ? `近况：「${latestText}」` : '';
    const snippet = [verifyPart, statsPart, bioPart, latestPart].filter(Boolean).join(' · ') || `${info.name} 的微博个人主页`;
    openShareToIMessage({
      appId: 'weibo',
      appLabel: '微博主页',
      itemId: encodeWeiboProfileAnchor(info.name),
      author: authorLabel,
      snippet,
    });
  }
  function shareOwnWeiboProfileToIMessage() {
    const wb = vm.weibo;
    const mode = wb.activeAccount === 'alt' ? 'alt' : 'main';
    const acc = activeAccount();
    const name = accountName(acc);
    const mine = wb.posts.filter((p) => p.isPlayerPost && p.accountMode === mode);
    const verifyPart = acc.verifyLabel
      ? (acc.verifyType !== 'none' ? `认证：${acc.verifyLabel}` : `头衔：${acc.verifyLabel}`)
      : '';
    const statsPart = `粉丝 ${fmtCount(acc.followers, '0')} · 微博 ${mine.length}`;
    const cleanBio = splitWeiboTranslation(str(acc.bio)).original.replace(/\s+/g, ' ').trim().slice(0, 240);
    const bioPart = cleanBio ? `简介：${cleanBio}` : '';
    const latestParts = mine[0] && mine[0].content
      ? splitWeiboTranslation(str(mine[0].content))
      : { original: '', translation: '' };
    const latestText = (latestParts.translation || latestParts.original).replace(/\s+/g, ' ').trim().slice(0, 240);
    const latestPart = latestText ? `近况：「${latestText}」` : '';
    const snippet = [verifyPart, statsPart, bioPart, latestPart].filter(Boolean).join(' · ') || `${name} 的微博个人主页`;
    openShareToIMessage({
      appId: 'weibo',
      appLabel: '微博主页',
      itemId: `self:${mode}`,
      author: name,
      snippet,
    });
  }
  function composeAt(contact) {
    const tag = `@${contact.name} `;
    const cur = ui.drafts.post;
    if (!cur.includes(`@${contact.name}`)) ui.drafts.post = cur.trim() ? `${tag}${cur}` : tag;
    ui.activeReplyPostId = '';
    ui.drafts.composerOpen = true;
    if (!ui.weiboVisitor) ui.weiboTab = 'feed';
    ui.focusRequest = 'composer';
    if (vm.activeScreen !== 'weibo') switchScreen('weibo');
    else paint(true);
  }
  function relationTarget(rel) {
    if (rel === 'mutual') return { next: 'follower', verb: '取关', confirm: '确认取关' };
    if (rel === 'following') return { next: 'none', verb: '取关', confirm: '确认取关' };
    if (rel === 'follower') return { next: 'mutual', verb: '回关', confirm: '确认回关' };
    return { next: 'following', verb: '关注', confirm: '确认关注' };
  }
  async function submitRelation(contact, deliveryMode = oneOf(ui.relationDelivery[contact.id], RELATION_DELIVERY, 'local')) {
    if (ui.pending.relation.has(contact.id)) return;
    const accountMode = vm.weibo.activeAccount;
    const target = relationTarget(contact.relation);
    if (deliveryMode !== 'local' && vm.isGenerating) { notifyIsland('上一轮还在刷，稍等一下', 'info'); return; }
    const reqChatEpoch = ui.chatEpoch;
    ui.pending.relation.add(contact.id);
    const seq = ui.islandSeq;
    paint(true);
    try {
      await callAsync('onUpdateRelation', { contactId: contact.id, accountMode, nextRelation: target.next, deliveryMode });
      if (ui.chatEpoch !== reqChatEpoch) return;
      if (ui.relationEditing === contact.id) ui.relationEditing = '';
      if (ui.islandSeq === seq) notifyIsland(`已${target.verb} @${contact.name}`, 'success');
    } catch (err) {
      if (ui.chatEpoch === reqChatEpoch) notifyIsland(errText(err, `${target.verb}没成功，稍后再试`), 'error');
    } finally {
      if (ui.chatEpoch === reqChatEpoch) {
        ui.pending.relation.delete(contact.id);
        paint(true);
      }
    }
  }
  async function syncContacts() {
    if (ui.pending.sync || vm.isGenerating) {
      notifyIsland(vm.generatingLabel || '上一轮后台请求仍在进行中，请稍候…', 'info');
      return;
    }
    const accountMode = vm.weibo.activeAccount;
    const reqChatEpoch = ui.chatEpoch;
    ui.pending.sync = true;
    const seq = ui.islandSeq;
    paint(true);
    try {
      await callAsync('onSyncContacts', { accountMode });
      if (ui.chatEpoch === reqChatEpoch && ui.islandSeq === seq) notifyIsland(accountMode === 'alt' ? '小号人脉同步好了' : '圈内人脉同步好了', 'success');
    } catch (err) {
      if (ui.chatEpoch === reqChatEpoch) notifyIsland(errText(err, '人脉同步失败，稍后再试'), 'error');
    } finally {
      if (ui.chatEpoch === reqChatEpoch) {
        ui.pending.sync = false;
        paint(true);
      }
    }
  }
  function newAddDraft() {
    return { name: '', handle: '', verifyType: 'none', badgeText: '', bio: '', relationNote: '', relation: ui.mutualFilter === 'follower' ? 'follower' : (ui.mutualFilter === 'following' ? 'following' : 'mutual') };
  }
  function submitAddContact() {
    const d = ui.addDraft;
    if (!d) return;
    const name = str(d.name).trim().slice(0, 30);
    if (!name) { notifyIsland('先填个名字吧', 'info'); ui.focusRequest = 'ac-name'; paint(true); return; }
    let handle = str(d.handle).trim().slice(0, 40);
    if (handle && !handle.startsWith('@')) handle = `@${handle}`;
    const payload = {
      accountMode: vm.weibo.activeAccount,
      name,
      handle,
      verifyType: oneOf(d.verifyType, ['gold_v', 'red_v', 'blue_v', 'none'], 'none'),
      badgeText: str(d.badgeText).trim().slice(0, 20),
      bio: str(d.bio).trim().slice(0, 120),
      relationNote: str(d.relationNote).trim().slice(0, 60),
      relation: oneOf(d.relation, RELATIONS, 'mutual'),
    };
    ui.addContactOpen = false;
    ui.addDraft = null;
    const seq = ui.islandSeq;
    paint(true);
    emit('onAddContact', payload);
    if (ui.islandSeq === seq) notifyIsland(`已添加 ${name}`, 'success');
  }
  function setTopicFilter(tag) {
    ui.activeReplyPostId = '';
    if (ui.weiboVisitor) {
      pushWeiboNavSnapshot();
      ui.weiboVisitor = null;
    }
    ui.personFilter = null;
    ui.topicFilter = str(tag);
    ui.weiboTab = 'feed';
    ui.scroll['weibo:feed'] = 0;
    if (ui.topicFilter && !ui.drafts.postTopic && !ui.drafts.customTopic) ui.drafts.postTopic = normalizeTag(ui.topicFilter);
    if (vm.activeScreen !== 'weibo') switchScreen('weibo');
    else paint(true);
  }
  function toggleComments(postId) {
    if (ui.expanded.has(postId)) {
      ui.expanded.delete(postId);
      if (ui.justExpandedPostId === postId) ui.justExpandedPostId = '';
      if (ui.activeReplyPostId === postId) ui.activeReplyPostId = '';
    } else {
      ui.expanded.add(postId);
      ui.justExpandedPostId = postId;
    }
    paint(true);
  }
  function syncLikeButtonDom(btnEl, liked, likes, labelPrefix = '点赞') {
    if (!btnEl || !btnEl.classList) return false;
    btnEl.classList.toggle('is-liked', Boolean(liked));
    btnEl.classList.remove('is-pulse');
    if (liked) {
      try { void btnEl.offsetWidth; } catch (_) { /* ignore */ }
      btnEl.classList.add('is-pulse');
    }
    btnEl.setAttribute('aria-pressed', liked ? 'true' : 'false');
    btnEl.setAttribute('aria-label', `${liked ? `取消${labelPrefix}` : labelPrefix}，${fmtCount(likes, '0')} 人赞过`);
    const svg = typeof btnEl.querySelector === 'function' ? btnEl.querySelector('svg') : null;
    if (svg) {
      svg.setAttribute('class', `st-cp-icon st-cp-icon--heart${liked ? ' st-cp-icon--fill' : ''}`);
    }
    const span = typeof btnEl.querySelector === 'function' ? btnEl.querySelector('span') : null;
    if (span) {
      span.textContent = fmtCount(likes, '赞');
    }
    return true;
  }
  function toggleLike(post, btnEl = null) {
    const p = vm.weibo.posts.find((x) => x.id === post.id);
    if (p) {
      p.likedByMe = !p.likedByMe;
      const base = p.likes === null ? 0 : p.likes;
      p.likes = Math.max(0, base + (p.likedByMe ? 1 : -1));
      if (p.likedByMe) {
        ui.likePulse.add(p.id);
        if (win) win.setTimeout(() => ui.likePulse.delete(p.id), 700);
      }
      if (!syncLikeButtonDom(btnEl, p.likedByMe, p.likes, '点赞')) {
        paint(true);
      }
    } else {
      paint(true);
    }
    emit('onToggleLike', post.id);
  }
  function toggleCommentLike(postId, comment, btnEl = null) {
    const p = vm.weibo.posts.find((x) => x.id === postId);
    const c = p && Array.isArray(p.comments) ? p.comments.find((x) => x.id === comment.id) : null;
    const pulseKey = `c:${postId}:${comment.id}`;
    if (c) {
      c.likedByMe = !c.likedByMe;
      const base = c.likes === null ? 0 : c.likes;
      c.likes = Math.max(0, base + (c.likedByMe ? 1 : -1));
      if (c.likedByMe) {
        ui.likePulse.add(pulseKey);
        if (win) win.setTimeout(() => ui.likePulse.delete(pulseKey), 700);
      }
      if (!syncLikeButtonDom(btnEl, c.likedByMe, c.likes, '点赞评论')) {
        paint(true);
      }
    } else {
      paint(true);
    }
    emit('onToggleCommentLike', { postId, commentId: comment.id });
  }

  async function refreshSquare(topicOverride = '') {
    if (ui.pending.refresh || vm.isGenerating) {
      notifyIsland(vm.generatingLabel || '上一轮后台刷新仍在进行中，请稍候…', 'info');
      return;
    }
    if (ui.activeReplyPostId) {
      replyDockFocusEpoch += 1;
      ui.activeReplyPostId = '';
    }
    const reqChatEpoch = ui.chatEpoch;
    ui.pending.refresh = true;
    const seq = ui.islandSeq;
    const overrideStr = typeof topicOverride === 'string' ? topicOverride.trim() : '';
    const rawTopic = overrideStr || (ui.weiboVisitor ? ui.weiboVisitor.name : ui.topicFilter);
    const topicTag = rawTopic ? normalizeTag(rawTopic) : '';
    const isFollowingFeed = !ui.weiboVisitor && !topicTag && ui.weiboTab === 'following';
    const feedScope = isFollowingFeed ? 'following' : 'square';
    paint(true);
    try {
      const payload = {};
      if (topicTag) payload.topicTag = topicTag;
      if (isFollowingFeed) payload.feedScope = 'following';
      await callAsync('onRefreshSquare', payload);
      if (ui.chatEpoch === reqChatEpoch && ui.islandSeq === seq) {
        notifyIsland(
          topicTag ? `${topicTag} 刷新好了` : (feedScope === 'following' ? '关注流刷新好了' : '广场刷新好了'),
          'success'
        );
      }
    } catch (err) {
      if (ui.chatEpoch === reqChatEpoch) notifyIsland(errText(err, '刷新失败了，稍后再试试'), 'error');
    } finally {
      if (ui.chatEpoch === reqChatEpoch) {
        ui.pending.refresh = false;
        paint(true);
      }
    }
  }

  function composerTopic() {
    const custom = normalizeTag(ui.drafts.customTopic);
    return custom || normalizeTag(ui.drafts.postTopic);
  }
  async function submitPost() {
    const content = ui.drafts.post.trim();
    if (!content || ui.pending.post || vm.isGenerating) return;
    const topicTag = composerTopic();
    const accountMode = vm.weibo.activeAccount;
    const deliveryMode = 'silent_refresh';
    const reqChatEpoch = ui.chatEpoch;
    ui.pending.post = true;
    const seq = ui.islandSeq;
    paint(true);
    try {
      await callAsync('onCreatePost', { content, topicTag, accountMode, deliveryMode });
      if (ui.chatEpoch !== reqChatEpoch) return;
      if (ui.drafts.post.trim() === content) {
        ui.drafts.post = '';
        ui.drafts.customTopic = '';
        ui.drafts.composerOpen = false;
      }
      if (ui.islandSeq === seq) {
        notifyIsland(
          vm.prefs.refreshTriggerMode === 'manual_only'
            ? '已发出 · 可继续操作后点右上角 ↻ 统一刷新'
            : '发出去啦，网友正在赶来',
          'success',
        );
      }
    } catch (err) {
      if (ui.chatEpoch === reqChatEpoch) notifyIsland(errText(err, '没发出去，草稿帮你留着'), 'error');
    } finally {
      if (ui.chatEpoch === reqChatEpoch) {
        ui.pending.post = false;
        paint(true);
      }
    }
  }
  async function submitComment(postId) {
    const content = str(ui.drafts.comments[postId]).trim();
    if (!content || ui.pending.comments.has(postId) || vm.isGenerating) return;
    const accountMode = vm.weibo.activeAccount;
    const deliveryMode = 'silent_refresh';
    const replyTarget = ui.drafts.commentReplyTargets[postId] || null;
    const reqChatEpoch = ui.chatEpoch;
    ui.pending.comments.add(postId);
    const seq = ui.islandSeq;
    paint(true);
    try {
      await callAsync('onCreateComment', {
        postId,
        content,
        accountMode,
        deliveryMode,
        replyToCommentId: replyTarget ? str(replyTarget.commentId) : '',
        replyToAuthor: replyTarget ? str(replyTarget.authorName) : '',
      });
      if (ui.chatEpoch !== reqChatEpoch) return;
      if (str(ui.drafts.comments[postId]).trim() === content) delete ui.drafts.comments[postId];
      if (replyTarget && ui.drafts.commentReplyTargets[postId]?.commentId === replyTarget.commentId) {
        delete ui.drafts.commentReplyTargets[postId];
      }
      if (ui.activeReplyPostId === postId) ui.activeReplyPostId = '';
      if (ui.islandSeq === seq) {
        notifyIsland(
          vm.prefs.refreshTriggerMode === 'manual_only'
            ? '已发出 · 可继续操作后点右上角 ↻ 统一刷新'
            : (replyTarget ? `已回复 @${replyTarget.authorName}，坐等回应` : '评论成功，坐等楼中楼'),
          'success',
        );
      }
    } catch (err) {
      if (ui.chatEpoch === reqChatEpoch) notifyIsland(errText(err, '评论没发出去，草稿帮你留着'), 'error');
    } finally {
      if (ui.chatEpoch === reqChatEpoch) {
        ui.pending.comments.delete(postId);
        paint(true);
      }
    }
  }

  function startEditProfile() {
    ui.activeReplyPostId = '';
    const acc = activeAccount();
    ui.profileDraft = {
      handle: acc.handle,
      verifyType: acc.verifyType,
      verifyLabel: acc.verifyLabel,
      bio: acc.bio,
      followers: acc.followers === null ? '' : String(acc.followers),
    };
    ui.editingProfile = true;
    ui.focusRequest = 'pf-handle';
    paint(true);
  }
  function saveProfile() {
    const d = ui.profileDraft;
    if (!d) return;
    const mode = vm.weibo.activeAccount;
    const acc = activeAccount();
    const f = parseHumanSocialCount(String(d.followers ?? ''), { allowLowerM: true });
    const patch = {
      handle: str(d.handle).trim().slice(0, 30),
      verifyType: oneOf(d.verifyType, ['gold_v', 'red_v', 'blue_v', 'none'], 'none'),
      verifyLabel: str(d.verifyLabel).trim().slice(0, 30),
      bio: str(d.bio).trim().slice(0, 120),
      followers: f === null ? (acc.followers === null ? 0 : acc.followers) : Math.max(0, Math.round(f)),
    };
    Object.assign(acc, patch);
    ui.editingProfile = false;
    ui.profileDraft = null;
    paint(true);
    emit('onUpdateProfile', mode, patch);
    notifyIsland('资料已更新', 'success');
  }

  function getApiDraft() {
    if (!ui.apiDraft) ui.apiDraft = { ...vm.prefs.apiConfig };
    return ui.apiDraft;
  }
  function saveApi() {
    const d = { ...getApiDraft() };
    d.customModel = str(d.customModel).trim();
    d.reasoningEffort = oneOf(d.reasoningEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow');
    delete d.proxyPreset;
    vm.prefs.apiConfig = { ...d };
    ui.apiDraft = { ...d };
    ui.apiDirty = false;
    paint(true);
    emit('onSaveApiConfig', d);
    notifyIsland('刷帖模型与思维强度已保存', 'success');
  }
  async function testApi() {
    if (ui.pending.test) return;
    const d = { ...getApiDraft() };
    d.customModel = str(d.customModel).trim();
    d.reasoningEffort = oneOf(d.reasoningEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow');
    delete d.proxyPreset;
    ui.pending.test = true;
    ui.apiTest = null;
    paint(true);
    try {
      const res = await callAsync('onTestApiConfig', d);
      const r = isObj(res) ? res : {};
      ui.apiTest = {
        ok: r.ok === true,
        message: str(r.message) || (r.ok === true ? '一切正常' : '没有收到有效回复'),
        latencyMs: num(r.latencyMs),
      };
    } catch (err) {
      ui.apiTest = { ok: false, message: errText(err, '测试失败，请检查设置'), latencyMs: null };
    } finally {
      ui.pending.test = false;
      paint(true);
    }
  }
  function getAiApiDraft() {
    if (!ui.aiApiDraft) ui.aiApiDraft = { ...vm.prefs.aiApiConfig };
    return ui.aiApiDraft;
  }
  function saveAiApi() {
    const d = { ...getAiApiDraft() };
    d.customModel = str(d.customModel).trim();
    d.reasoningEffort = oneOf(d.reasoningEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow');
    delete d.proxyPreset;
    vm.prefs.aiApiConfig = { ...d };
    ui.aiApiDraft = { ...d };
    ui.aiApiDirty = false;
    paint(true);
    emit('onSaveAiApiConfig', d);
    notifyIsland('AI 助手模型与思维强度已保存', 'success');
  }
  async function testAiApi() {
    if (ui.pending.aiTest) return;
    const d = { ...getAiApiDraft() };
    d.customModel = str(d.customModel).trim();
    d.reasoningEffort = oneOf(d.reasoningEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow');
    delete d.proxyPreset;
    ui.pending.aiTest = true;
    ui.aiApiTest = null;
    paint(true);
    try {
      const res = await callAsync('onTestAiModelConnection', d);
      const r = isObj(res) ? res : {};
      ui.aiApiTest = {
        ok: r.ok === true,
        message: str(r.message) || (r.ok === true ? '一切正常' : '没有收到有效回复'),
        latencyMs: num(r.latencyMs),
      };
    } catch (err) {
      ui.aiApiTest = { ok: false, message: errText(err, '测试失败，请检查设置'), latencyMs: null };
    } finally {
      ui.pending.aiTest = false;
      paint(true);
    }
  }
  function toggleDesktopApp(appId, installed) {
    if (!TOGGLEABLE_APPS.includes(appId)) return;
    const set = new Set(vm.desktop.installedApps);
    if (installed) set.add(appId);
    else set.delete(appId);
    vm.desktop.installedApps = TOGGLEABLE_APPS.filter((id) => set.has(id));
    paint(true);
    emit('onToggleDesktopApp', { appId, installed: !!installed });
  }
  function selectAiBrand(brand, installed) {
    const nextBrand = brand === 'gemini' ? 'gemini' : 'chatgpt';
    const nextInstalled = installed !== false;
    vm.desktop.aiBrand = nextBrand;
    const set = new Set(vm.desktop.installedApps);
    if (nextInstalled) set.add('ai');
    else set.delete('ai');
    vm.desktop.installedApps = TOGGLEABLE_APPS.filter((id) => set.has(id));
    paint(true);
    emit('onSelectAiBrand', { brand: nextBrand, installed: nextInstalled });
  }
  async function fetchApiCatalog(target, opts) {
    const t = target === 'ai' ? 'ai' : 'phone';
    const pendKey = t === 'ai' ? 'catalogAi' : 'catalogPhone';
    if (ui.pending[pendKey]) return;
    const o = isObj(opts) ? opts : {};
    const proxyPreset = str(o.proxyPreset).trim();
    ui.pending[pendKey] = true;
    ui.catalogStatus[t] = null;
    paint(true);
    try {
      const res = await callAsync('onFetchApiCatalog', {
        target: t,
        proxyPreset,
        forceRefresh: o.forceRefresh !== false,
      });
      const r = isObj(res) ? res : {};
      const ok = r.ok !== false;
      const models = arr(r.models).map((x) => str(x).trim()).filter(Boolean);
      const presets = arr(r.proxyPresets).map((x) => str(x).trim()).filter(Boolean);
      if (str(r.source).trim()) ui.localCatalog.source = str(r.source).trim();
      if (str(r.currentModel).trim()) ui.localCatalog.currentModel = str(r.currentModel).trim();
      if (presets.length) {
        ui.localCatalog.proxyPresets = Array.from(new Set([...presets, ...ui.localCatalog.proxyPresets]));
      }
      if (proxyPreset && models.length) {
        ui.localCatalog.byPreset[proxyPreset] = models;
      } else if (models.length) {
        ui.localCatalog.models = models;
      }
      if (o.kind === 'presets') ui.presetListOpen[t] = true;
      else ui.modelListOpen[t] = true;
      const msg = str(r.message) || (ok
        ? (o.kind === 'presets' ? `读取到 ${presets.length} 个代理预设` : `拉取到 ${models.length} 个可用模型`)
        : '暂时没有读取到列表，可直接手动输入');
      ui.catalogStatus[t] = { ok, text: msg };
      notifyIsland(msg, ok ? 'success' : 'info');
    } catch (err) {
      const msg = errText(err, '拉取目录失败，可直接手动输入');
      ui.catalogStatus[t] = { ok: false, text: msg };
      notifyIsland(msg, 'error');
    } finally {
      ui.pending[pendKey] = false;
      paint(true);
    }
  }
  function getMergedCatalog() {
    const host = vm.apiCatalog || { source: '', currentModel: '', models: [], proxyPresets: [], byPreset: {} };
    const loc = ui.localCatalog;
    const byPreset = { ...host.byPreset, ...loc.byPreset };
    return {
      source: loc.source || host.source,
      currentModel: loc.currentModel || host.currentModel,
      models: loc.models.length ? loc.models : host.models,
      proxyPresets: Array.from(new Set([...(loc.proxyPresets || []), ...(host.proxyPresets || [])])),
      byPreset,
    };
  }
  async function copyPlainText(text, okMsg) {
    const val = str(text);
    if (!val.trim()) {
      notifyIsland('当前没有可复制的内容', 'info');
      return;
    }
    let copied = false;
    try {
      if (win && win.navigator && win.navigator.clipboard && typeof win.navigator.clipboard.writeText === 'function') {
        await win.navigator.clipboard.writeText(val);
        copied = true;
      }
    } catch (_) { copied = false; }
    if (!copied && doc && doc.body) {
      try {
        const ta = doc.createElement('textarea');
        ta.value = val;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        doc.body.appendChild(ta);
        ta.select();
        doc.execCommand('copy');
        doc.body.removeChild(ta);
        copied = true;
      } catch (_) { copied = false; }
    }
    notifyIsland(copied ? (okMsg || '已复制到剪贴板') : '复制未成功，可手动选中文本复制', copied ? 'success' : 'info');
  }
  async function inspectPrompt(appId, actionId) {
    const aid = str(appId).trim() || 'weibo';
    const act = str(actionId).trim();
    const key = `${aid}:${act}`;
    ui.inspectorKey = key;
    ui.pending.inspect = true;
    paint(true);
    try {
      const res = await callAsync('onInspectPrompt', { appId: aid, actionId: act });
      if (isObj(res)) {
        ui.inspectorResult = {
          ok: res.ok !== false,
          appId: str(res.appId) || aid,
          actionId: str(res.actionId) || act,
          actionLabel: str(res.actionLabel),
          routeSummary: str(res.routeSummary),
          worldbookSummary: str(res.worldbookSummary),
          presetSummary: str(res.presetSummary),
          totalChars: Math.max(0, Math.floor(num(res.totalChars) || 0)),
          orderedPrompts: arr(res.orderedPrompts).filter(isObj).map((p) => ({
            role: str(p.role) || 'system',
            content: str(p.content),
          })),
        };
      }
    } catch (err) {
      ui.inspectorResult = {
        ok: false,
        appId: aid,
        actionId: act,
        actionLabel: '预览失败',
        routeSummary: errText(err, '读取提示词预览失败'),
        worldbookSummary: '',
        presetSummary: '',
        totalChars: 0,
        orderedPrompts: [],
      };
    } finally {
      ui.pending.inspect = false;
      paint(true);
    }
  }
  function toggleEnabled(next) {
    if (!next) {
      if (!ui.confirmDisable) { ui.confirmDisable = true; paint(true); return; }
    }
    ui.confirmDisable = false;
    vm.isEnabledForCurrentChar = !!next;
    paint(true);
    emit('onToggleEnabledForChar', !!next, vm.prefs.enabledScope);
  }
  function setScope(scope) {
    vm.prefs.enabledScope = scope;
    paint(true);
    emit('onToggleEnabledForChar', vm.isEnabledForCurrentChar, scope);
  }

  /* ------------------------------------------------------------------ *
   * 灵动岛
   * ------------------------------------------------------------------ */
  function notifyIsland(text, kind) {
    const k = oneOf(kind, ['loading', 'hot', 'success', 'error', 'info'], 'info');
    const t = str(text).trim();
    ui.islandSeq += 1;
    if (win && timers.island) win.clearTimeout(timers.island);
    if (!t) { ui.islandNote = null; paintIsland(); return; }
    ui.islandNote = { text: t, kind: k };
    const dur = { loading: 12000, error: 4600, hot: 3600, success: 2600, info: 2600 }[k];
    if (win) {
      timers.island = win.setTimeout(() => {
        ui.islandNote = null;
        timers.island = 0;
        paintIsland();
      }, dur);
    }
    paintIsland();
  }
  function paintIsland() {
    if (!mounted || !refs.island) return;
    let text = '';
    let kind = 'idle';
    if (ui.islandNote) { text = ui.islandNote.text; kind = ui.islandNote.kind; }
    else if (vm.isGenerating) { text = vm.generatingLabel || '正在刷新微博…'; kind = 'loading'; }
    refs.island.setAttribute('data-kind', kind);
    refs.island.classList.toggle('st-cp-island--active', kind !== 'idle');
    refs.islandText.textContent = text;
    if (refs.live.textContent !== text) refs.live.textContent = text;
  }

  /* ------------------------------------------------------------------ *
   * 挂载
   * ------------------------------------------------------------------ */
  function mount(targetDoc) {
    if (destroyed) return;
    const d = targetDoc && targetDoc.createElement ? targetDoc : (typeof document !== 'undefined' ? document : null);
    if (!d || !d.body) return;
    if (mounted && d === doc) { paint(true); return; }
    if (mounted) teardownDom();
    doc = d;
    win = d.defaultView || (typeof window !== 'undefined' ? window : null);
    if (!win) return;

    const stale = [d.getElementById(ROOT_ID), d.getElementById(ORB_ID)];
    for (const el of stale) if (el && el.parentNode) el.parentNode.removeChild(el);

    shellPos = null;
    shellScale = 1;
    try {
      const rawSaved = win.localStorage.getItem(SHELL_POS_KEY) || win.localStorage.getItem(SHELL_POS_LEGACY_KEY);
      const saved = JSON.parse(rawSaved || 'null');
      if (isObj(saved)) {
        if (num(saved.left) !== null && num(saved.top) !== null) {
          shellPos = { left: num(saved.left), top: num(saved.top) };
        }
        if (num(saved.scale) !== null) {
          shellScale = clamp(num(saved.scale), MIN_SHELL_SCALE, MAX_SHELL_SCALE);
        }
      }
    } catch (_) {
      shellPos = null;
      shellScale = 1;
    }

    buildChrome();
    mounted = true;

    on(win, 'resize', onViewportChange, { passive: true });
    on(win, 'orientationchange', onViewportChange, { passive: true });
    if (win.visualViewport) {
      on(win.visualViewport, 'resize', onViewportChange, { passive: true });
      on(win.visualViewport, 'scroll', onViewportChange, { passive: true });
    }
    try {
      const mq = win.matchMedia && win.matchMedia('(pointer: coarse)');
      if (mq && mq.addEventListener) on(mq, 'change', onViewportChange);
    } catch (_) { /* ignore */ }

    syncActiveTimers();
    syncViewport();
    paint(true);
    if (ui.islandNote) notifyIsland(ui.islandNote.text, ui.islandNote.kind);
  }

  function buildChrome() {
    const root = h('div', {
      id: ROOT_ID,
      class: 'st-cp-root',
      'data-cp-theme': vm.prefs.theme,
    });
    const live = h('span', { class: 'st-cp-sr-only', role: 'status', 'aria-live': 'polite' });

    const islandIcon = h('span', { class: 'st-cp-island__icon', 'aria-hidden': 'true' });
    const islandText = h('span', { class: 'st-cp-island__text' });
    const island = h('div', { class: 'st-cp-island', 'data-kind': 'idle', 'aria-hidden': 'true' },
      h('span', { class: 'st-cp-island__cam', 'aria-hidden': 'true' }), islandIcon, islandText);

    const clock = h('span', { class: 'st-cp-statusbar__time' });
    const statusbar = h('div', { class: 'st-cp-statusbar' },
      clock,
      h('span', { class: 'st-cp-statusbar__icons', 'aria-hidden': 'true' }, icon('signal'), icon('wifi'), icon('battery')));

    const screen = h('div', { class: 'st-cp-screen' });
    const homeBar = h('button', {
      type: 'button',
      class: 'st-cp-homebar',
      'aria-label': '回到桌面',
      onclick: () => switchScreen('home'),
    }, h('span', { class: 'st-cp-homebar__pill' }));

    const display = h('div', { class: 'st-cp-display' }, statusbar, island, screen, homeBar);
    const shellFrame = h('div', { class: 'st-cp-shell__frame' },
      h('span', { class: 'st-cp-shell__btn st-cp-shell__btn--l1', 'aria-hidden': 'true' }),
      h('span', { class: 'st-cp-shell__btn st-cp-shell__btn--l2', 'aria-hidden': 'true' }),
      h('span', { class: 'st-cp-shell__btn st-cp-shell__btn--r', 'aria-hidden': 'true' }),
      display);
    const resizeHandles = RESIZE_DIRS.map((dir) => h('div', {
      class: `st-cp-shell__resize st-cp-shell__resize--${dir}`,
      'data-cp-resize': dir,
      'aria-hidden': 'true',
    }));
    const shell = h('div', {
      class: 'st-cp-shell st-cp-shell--floating',
      role: 'dialog',
      'aria-modal': 'false',
      'aria-label': '赛博小手机',
      tabindex: '-1',
      'data-cp-open': 'false',
    }, shellFrame, resizeHandles);
    root.appendChild(shell);
    root.appendChild(live);

    const orbBadge = h('span', { class: 'st-cp-orb__badge', 'aria-hidden': 'true' });
    const orb = h('button', {
      id: ORB_ID,
      type: 'button',
      class: 'st-cp-orb',
      'aria-haspopup': 'dialog',
      'aria-expanded': 'false',
      'aria-label': '打开赛博小手机',
      'data-cp-theme': vm.prefs.theme,
      'data-cp-orb-style': resolvedOrbStyle,
      'data-cp-side': vm.prefs.orbPosition.side,
    }, h('span', { class: 'st-cp-orb__glass', 'aria-hidden': 'true' }, icon('phone')), orbBadge);

    doc.body.appendChild(root);
    doc.body.appendChild(orb);

    Object.assign(refs, { root, live, island, islandIcon, islandText, clock, statusbar, screen, homeBar, display, shellFrame, resizeHandles, shell, orb, orbBadge });

    // 键盘事件不冒泡给酒馆（防止触发酒馆快捷键），Escape 优先收起分享浮层，再收起小手机
    const keyGuard = (e) => {
      if (e.type === 'keydown' && e.key === 'Escape' && vm.isOpen) {
        e.preventDefault();
        if (ui.shareSheet) {
          ui.shareSheet = null;
          paint(true);
        } else {
          setOpen(false);
        }
      }
      e.stopPropagation();
    };
    on(root, 'keydown', keyGuard);
    on(root, 'keyup', (e) => e.stopPropagation());
    on(root, 'keypress', (e) => e.stopPropagation());
    on(root, 'compositionstart', (e) => { composing = true; composingEl = e.target || null; });
    on(root, 'compositionend', () => { composing = false; composingEl = null; scheduleFlush(); });
    on(root, 'compositioncancel', () => { composing = false; composingEl = null; scheduleFlush(); });
    const beginScreenPointerHold = () => {
      screenPointerDown = true;
      if (timers.screenPointerHold && win) {
        win.clearTimeout(timers.screenPointerHold);
        timers.screenPointerHold = 0;
      }
      if (win && typeof win.setTimeout === 'function') {
        timers.screenPointerHold = win.setTimeout(() => {
          screenPointerDown = false;
          timers.screenPointerHold = 0;
        }, 1200);
      }
    };
    const endScreenPointerHold = (holdMs = 150) => {
      screenPointerDown = false;
      if (timers.screenPointerHold && win) {
        win.clearTimeout(timers.screenPointerHold);
        timers.screenPointerHold = 0;
      }
      if (holdMs > 0 && win && typeof win.setTimeout === 'function') {
        timers.screenPointerHold = win.setTimeout(() => {
          timers.screenPointerHold = 0;
        }, holdMs);
      }
    };
    on(screen, 'pointerdown', beginScreenPointerHold, true);
    on(screen, 'mousedown', beginScreenPointerHold, true);
    on(screen, 'touchstart', beginScreenPointerHold, { capture: true, passive: true });
    on(doc, 'pointerup', () => { if (screenPointerDown) endScreenPointerHold(150); }, true);
    on(doc, 'mouseup', () => { if (screenPointerDown) endScreenPointerHold(150); }, true);
    on(doc, 'touchend', () => { if (screenPointerDown) endScreenPointerHold(240); }, { capture: true, passive: true });
    on(doc, 'pointercancel', () => { if (screenPointerDown) endScreenPointerHold(0); }, true);
    on(doc, 'touchcancel', () => { if (screenPointerDown) endScreenPointerHold(0); }, { capture: true, passive: true });
    on(screen, 'click', () => { endScreenPointerHold(0); }, false);
    on(root, 'focusout', () => scheduleFlush());
    on(root, 'blur', () => scheduleFlush(), true);
    on(root, 'wheel', (e) => e.stopPropagation(), { passive: true });
    on(root, 'touchmove', (e) => e.stopPropagation(), { passive: true });

    on(orb, 'pointerenter', (e) => { if (e.pointerType === 'mouse') wakeOrb(); });
    on(orb, 'pointerleave', (e) => { if (e.pointerType === 'mouse') scheduleOrbIdle(); });
    on(orb, 'focus', wakeOrb);
    on(orb, 'blur', scheduleOrbIdle);
    on(orb, 'pointerdown', onOrbPointerDown);
    on(orb, 'pointermove', onOrbPointerMove);
    on(orb, 'pointerup', onOrbPointerUp);
    on(orb, 'pointercancel', onOrbPointerUp);
    on(orb, 'click', (e) => {
      if (nowMs() < suppressOrbClickUntil) return;
      const isPointerClick = !e || e.detail !== 0;
      const twoStepGuard = isPointerClick
        && resolvedOrbStyle !== 'classic'
        && !vm.isOpen
        && isCompactOrTouch()
        && orbWasIdleOnDown
        && lastOrbUnreadCount === 0;
      orbWasIdleOnDown = false;
      if (twoStepGuard) {
        wakeOrb();
        return;
      }
      setOpen(!vm.isOpen);
    });
    on(doc, 'focusin', scheduleHostKeyboardCheck);
    on(doc, 'focusout', scheduleHostKeyboardCheck);
    on(orb, 'keydown', (e) => {
      if (e.key === 'Escape' && vm.isOpen) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    });

    on(statusbar, 'pointerdown', onShellPointerDown);
    on(statusbar, 'pointermove', onShellPointerMove);
    on(statusbar, 'pointerup', onShellPointerUp);
    on(statusbar, 'pointercancel', onShellPointerUp);

    for (const handle of resizeHandles) {
      on(handle, 'pointerdown', onResizePointerDown);
      on(handle, 'pointermove', onResizePointerMove);
      on(handle, 'pointerup', onResizePointerUp);
      on(handle, 'pointercancel', onResizePointerUp);
      on(handle, 'dblclick', onResizeDoubleClick);
    }

    updateClock();
  }

  function scheduleFlush() {
    if (!win) return;
    if (timers.flush) win.clearTimeout(timers.flush);
    timers.flush = win.setTimeout(() => {
      timers.flush = 0;
      if (isScreenPointerActive()) {
        scheduleFlush();
        return;
      }
      syncComposingLiveness();
      if (deferred && !composing && !isTypingInPhone()) paint(true);
    }, 260);
  }

  function updateClock() {
    if (!refs.clock) return;
    const d = new Date();
    const nextText = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (refs.clock.textContent !== nextText) refs.clock.textContent = nextText;
  }

  function rotateTicker() {
    if (vm.activeScreen !== 'weibo') return;
    if (!vm.isOpen || !refs.ticker || !refs.ticker.isConnected) return;
    const list = vm.weibo.hotSearches;
    if (list.length < 2) return;
    ui.tickerIndex = (ui.tickerIndex + 1) % list.length;
    fillTicker(refs.ticker, list[ui.tickerIndex], true);
  }

  function syncActiveTimers() {
    if (!win) return;
    if (mounted && vm.isOpen && vm.isEnabledForCurrentChar) {
      updateClock();
      if (!timers.clock) timers.clock = win.setInterval(updateClock, 10000);
      if (!timers.ticker) timers.ticker = win.setInterval(rotateTicker, 4200);
    } else {
      if (timers.clock) { win.clearInterval(timers.clock); timers.clock = 0; }
      if (timers.ticker) { win.clearInterval(timers.ticker); timers.ticker = 0; }
    }
  }

  /* ------------------------------------------------------------------ *
   * 视口 / 拖拽
   * ------------------------------------------------------------------ */
  function onViewportChange() { syncViewport(); }
  function syncViewport() {
    if (!mounted || !win) return;
    const vv = win.visualViewport;
    const hgt = vv && vv.height ? vv.height : win.innerHeight;
    const top = vv && Number.isFinite(vv.offsetTop) ? vv.offsetTop : 0;
    refs.root.style.setProperty('--st-cp-vvh', `${Math.round(hgt)}px`);
    refs.root.style.setProperty('--st-cp-vvtop', `${Math.max(0, Math.round(top))}px`);
    const fs = computeFullscreen();
    const nextOrb = computeOrbStyle();
    if (fs !== isFullscreen || nextOrb !== resolvedOrbStyle) { applyRootState(); paintOrb(); }
    applyShellPos();
    syncHostKeyboardDodge();
    positionOrb();
  }

  function computeShellScaleBounds() {
    const vw = win && win.innerWidth ? win.innerWidth : 1280;
    const vh = win && win.innerHeight ? win.innerHeight : 900;
    const fitScale = Math.min((vw - 16) / BASE_SHELL_W, (vh - 16) / BASE_SHELL_H);
    const maxScale = clamp(fitScale, 0.35, MAX_SHELL_SCALE);
    const minScale = Math.min(MIN_SHELL_SCALE, maxScale);
    return { minScale, maxScale };
  }

  function computeEffectiveShellScale(desired = shellScale) {
    const d = num(desired) !== null ? num(desired) : 1;
    const { minScale, maxScale } = computeShellScaleBounds();
    return clamp(d, minScale, maxScale);
  }

  function persistShellGeometry() {
    if (!win) return;
    const payload = JSON.stringify({
      left: shellPos ? Math.round(shellPos.left) : null,
      top: shellPos ? Math.round(shellPos.top) : null,
      scale: Math.round(shellScale * 1000) / 1000,
    });
    try {
      win.localStorage.setItem(SHELL_POS_KEY, payload);
      win.localStorage.setItem(SHELL_POS_LEGACY_KEY, payload);
    } catch (_) { /* ignore */ }
  }

  function resetShellGeometry() {
    shellScale = 1;
    shellPos = null;
    if (win) {
      try {
        win.localStorage.removeItem(SHELL_POS_KEY);
        win.localStorage.removeItem(SHELL_POS_LEGACY_KEY);
      } catch (_) { /* ignore */ }
    }
    applyShellPos();
    notifyIsland('已恢复默认尺寸与位置 (100%)', 'success');
    paint(true);
  }

  function applyShellPos() {
    const s = refs.shell;
    if (!s) return;
    if (isFullscreen) {
      s.style.left = '';
      s.style.top = '';
      s.style.right = '';
      s.style.bottom = '';
      s.style.width = '';
      s.style.height = '';
      s.style.removeProperty('--st-cp-scale');
      return;
    }
    const eff = computeEffectiveShellScale(shellScale);
    const w = Math.round(BASE_SHELL_W * eff);
    const hh = Math.round(BASE_SHELL_H * eff);
    const exactScale = Math.round((w / BASE_SHELL_W) * 10000) / 10000;
    s.style.width = `${w}px`;
    s.style.height = `${hh}px`;
    s.style.setProperty('--st-cp-scale', String(exactScale));
    if (!shellPos) {
      s.style.left = '';
      s.style.top = '';
      s.style.right = '';
      s.style.bottom = '';
      return;
    }
    const vw = win && win.innerWidth ? win.innerWidth : w + 16;
    const vh = win && win.innerHeight ? win.innerHeight : hh + 16;
    const left = clamp(shellPos.left, 8, Math.max(8, vw - w - 8));
    const top = clamp(shellPos.top, 8, Math.max(8, vh - hh - 8));
    s.style.left = `${Math.round(left)}px`;
    s.style.top = `${Math.round(top)}px`;
    s.style.right = 'auto';
    s.style.bottom = 'auto';
  }

  function onShellPointerDown(e) {
    if (isFullscreen || shellResize || (e.button !== undefined && e.button !== 0)) return;
    if (e.target && e.target.closest && e.target.closest('button, input, textarea, select, a')) return;
    const rect = refs.shell.getBoundingClientRect();
    shellDrag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: rect.left, oy: rect.top, moved: false };
    try { refs.statusbar.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
  }
  function onShellPointerMove(e) {
    if (!shellDrag || e.pointerId !== shellDrag.id) return;
    const dx = e.clientX - shellDrag.sx;
    const dy = e.clientY - shellDrag.sy;
    if (!shellDrag.moved && Math.hypot(dx, dy) < 4) return;
    shellDrag.moved = true;
    refs.shell.classList.add('st-cp-shell--dragging');
    shellPos = { left: shellDrag.ox + dx, top: shellDrag.oy + dy };
    applyShellPos();
    e.preventDefault();
  }
  function onShellPointerUp(e) {
    if (!shellDrag || (e.pointerId !== undefined && e.pointerId !== shellDrag.id)) return;
    const moved = shellDrag.moved;
    shellDrag = null;
    try { refs.statusbar.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    refs.shell.classList.remove('st-cp-shell--dragging');
    if (moved && shellPos) {
      const r = refs.shell.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        shellPos = { left: Math.round(r.left), top: Math.round(r.top) };
      }
      persistShellGeometry();
    }
  }

  function onResizePointerDown(e) {
    if (isFullscreen || (e.button !== undefined && e.button !== 0)) return;
    const handle = e.currentTarget;
    const dir = handle && handle.getAttribute('data-cp-resize');
    if (!dir || !RESIZE_DIRS.includes(dir)) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = refs.shell.getBoundingClientRect();
    const curEff = computeEffectiveShellScale(shellScale);
    const fallbackW = parseFloat(refs.shell.style.width) || Math.round(BASE_SHELL_W * curEff);
    const fallbackH = parseFloat(refs.shell.style.height) || Math.round(BASE_SHELL_H * curEff);
    const vw = win && win.innerWidth ? win.innerWidth : 1280;
    const vh = win && win.innerHeight ? win.innerHeight : 900;
    const startW = rect.width > 0 ? rect.width : fallbackW;
    const startH = rect.height > 0 ? rect.height : fallbackH;
    const startLeft = rect.width > 0 ? rect.left : (shellPos ? shellPos.left : vw - 28 - startW);
    const startTop = rect.height > 0 ? rect.top : (shellPos ? shellPos.top : vh - 18 - startH);
    const startRight = startLeft + startW;
    const startBottom = startTop + startH;
    shellResize = {
      id: e.pointerId,
      dir,
      handle,
      sx: e.clientX,
      sy: e.clientY,
      startLeft,
      startTop,
      startRight,
      startBottom,
      startW,
      startH,
      cx: (startLeft + startRight) / 2,
      cy: (startTop + startBottom) / 2,
      moved: false,
    };
    try { handle.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
  }

  function onResizePointerMove(e) {
    if (!shellResize || e.pointerId !== shellResize.id) return;
    const r = shellResize;
    const dx = e.clientX - r.sx;
    const dy = e.clientY - r.sy;
    if (!r.moved && Math.hypot(dx, dy) < 2) return;
    r.moved = true;
    refs.shell.classList.add('st-cp-shell--resizing');

    const dir = r.dir;
    const diagDenom = BASE_SHELL_W * BASE_SHELL_W + BASE_SHELL_H * BASE_SHELL_H;
    let rawScale = shellScale;
    if (dir.length === 2) {
      const candW = dir.includes('e') ? (r.startW + dx) : (r.startW - dx);
      const candH = dir.includes('s') ? (r.startH + dy) : (r.startH - dy);
      rawScale = (candW * BASE_SHELL_W + candH * BASE_SHELL_H) / diagDenom;
    } else if (dir === 'e' || dir === 'w') {
      const candW = dir === 'e' ? (r.startW + dx) : (r.startW - dx);
      rawScale = candW / BASE_SHELL_W;
    } else {
      const candH = dir === 's' ? (r.startH + dy) : (r.startH - dy);
      rawScale = candH / BASE_SHELL_H;
    }

    const { minScale, maxScale } = computeShellScaleBounds();
    const vw = win && win.innerWidth ? win.innerWidth : 1280;
    const vh = win && win.innerHeight ? win.innerHeight : 900;
    let dirCap = maxScale;
    if (dir.includes('w')) dirCap = Math.min(dirCap, (r.startRight - 8) / BASE_SHELL_W);
    if (dir.includes('e')) dirCap = Math.min(dirCap, (vw - 8 - r.startLeft) / BASE_SHELL_W);
    if (dir.includes('n')) dirCap = Math.min(dirCap, (r.startBottom - 8) / BASE_SHELL_H);
    if (dir.includes('s')) dirCap = Math.min(dirCap, (vh - 8 - r.startTop) / BASE_SHELL_H);
    const nextScale = clamp(rawScale, minScale, Math.max(minScale, dirCap));

    const w = Math.round(BASE_SHELL_W * nextScale);
    const hh = Math.round(BASE_SHELL_H * nextScale);
    let nextLeft;
    if (dir.includes('w')) nextLeft = r.startRight - w;
    else if (dir.includes('e')) nextLeft = r.startLeft;
    else nextLeft = clamp(r.cx - w / 2, 8, Math.max(8, vw - w - 8));

    let nextTop;
    if (dir.includes('n')) nextTop = r.startBottom - hh;
    else if (dir.includes('s')) nextTop = r.startTop;
    else nextTop = clamp(r.cy - hh / 2, 8, Math.max(8, vh - hh - 8));

    shellScale = nextScale;
    shellPos = {
      left: clamp(Math.round(nextLeft), 8, Math.max(8, vw - w - 8)),
      top: clamp(Math.round(nextTop), 8, Math.max(8, vh - hh - 8)),
    };
    applyShellPos();
    e.preventDefault();
  }

  function onResizePointerUp(e) {
    if (!shellResize || (e.pointerId !== undefined && e.pointerId !== shellResize.id)) return;
    const r = shellResize;
    shellResize = null;
    try { r.handle.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    refs.shell.classList.remove('st-cp-shell--resizing');
    if (r.moved) {
      const rect = refs.shell.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        shellPos = { left: Math.round(rect.left), top: Math.round(rect.top) };
      }
      persistShellGeometry();
      if (vm.activeScreen === 'settings') paint(true);
    }
  }

  function onResizeDoubleClick(e) {
    if (isFullscreen) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = refs.shell.getBoundingClientRect();
    const prevW = rect.width > 0 ? rect.width : (parseFloat(refs.shell.style.width) || BASE_SHELL_W);
    const prevH = rect.height > 0 ? rect.height : (parseFloat(refs.shell.style.height) || BASE_SHELL_H);
    shellScale = 1;
    if (shellPos) {
      const eff = computeEffectiveShellScale(1);
      const w = Math.round(BASE_SHELL_W * eff);
      const hh = Math.round(BASE_SHELL_H * eff);
      const vw = win && win.innerWidth ? win.innerWidth : w + 16;
      const vh = win && win.innerHeight ? win.innerHeight : hh + 16;
      const cx = (rect.width > 0 ? rect.left : shellPos.left) + prevW / 2;
      const cy = (rect.height > 0 ? rect.top : shellPos.top) + prevH / 2;
      shellPos = {
        left: Math.round(clamp(cx - w / 2, 8, Math.max(8, vw - w - 8))),
        top: Math.round(clamp(cy - hh / 2, 8, Math.max(8, vh - hh - 8))),
      };
    }
    applyShellPos();
    persistShellGeometry();
    notifyIsland('已恢复默认尺寸 (100%)', 'info');
    if (vm.activeScreen === 'settings') paint(true);
  }

  function fallbackOrbHeight() {
    if (resolvedOrbStyle === 'classic') return 56;
    if (resolvedOrbStyle === 'bar') return 46;
    return 50;
  }
  function fallbackOrbWidth() {
    if (resolvedOrbStyle === 'classic') return 56;
    if (resolvedOrbStyle === 'bar') return 6;
    return 24;
  }
  function isTypingInHostPage() {
    if (!doc) return false;
    const a = doc.activeElement;
    if (!a || (refs.root && refs.root.contains(a))) return false;
    if (a.isContentEditable) return true;
    if (a.tagName === 'TEXTAREA') return true;
    if (a.tagName === 'INPUT') {
      return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file', 'color', 'hidden'].includes(a.type);
    }
    return false;
  }
  function syncHostKeyboardDodge() {
    if (!refs.orb || !win) return;
    if (resolvedOrbStyle === 'classic' || vm.isOpen || !isCompactOrTouch()) {
      refs.orb.classList.remove('st-cp-orb--kbd-dodge');
      return;
    }
    const vv = win.visualViewport;
    const kbdShrunk = !!(vv && win.innerHeight - vv.height > 140);
    refs.orb.classList.toggle('st-cp-orb--kbd-dodge', isTypingInHostPage() || kbdShrunk);
  }
  function scheduleHostKeyboardCheck() {
    if (!win) return;
    if (timers.orbKbd) win.clearTimeout(timers.orbKbd);
    timers.orbKbd = win.setTimeout(() => {
      timers.orbKbd = 0;
      syncHostKeyboardDodge();
    }, 90);
  }
  function scheduleOrbIdle() {
    if (!win || !refs.orb) return;
    if (timers.orbIdle) { win.clearTimeout(timers.orbIdle); timers.orbIdle = 0; }
    if (!vm.isEnabledForCurrentChar || resolvedOrbStyle === 'classic' || vm.isOpen || vm.isGenerating || orbDrag) {
      refs.orb.classList.remove('st-cp-orb--idle');
      return;
    }
    timers.orbIdle = win.setTimeout(() => {
      timers.orbIdle = 0;
      if (!refs.orb || !vm.isEnabledForCurrentChar || resolvedOrbStyle === 'classic' || vm.isOpen || vm.isGenerating || orbDrag) return;
      refs.orb.classList.add('st-cp-orb--idle');
    }, ORB_IDLE_DELAY);
  }
  function wakeOrb() {
    if (!refs.orb) return;
    refs.orb.classList.remove('st-cp-orb--idle');
    scheduleOrbIdle();
  }
  function positionOrb() {
    const o = refs.orb;
    if (!o || orbDrag) return;
    const pos = vm.prefs.orbPosition;
    const oh = o.offsetHeight || fallbackOrbHeight();
    const touch = resolvedOrbStyle !== 'classic' && isCompactOrTouch();
    const minTop = touch ? 48 : 8;
    const bottomPad = touch ? 64 : 8;
    const maxTop = Math.max(minTop, win.innerHeight - oh - bottomPad);
    const top = clamp(pos.topRatio * (win.innerHeight - oh), minTop, maxTop);
    o.style.top = `${Math.round(top)}px`;
    o.style.left = '';
    o.style.right = '';
    o.setAttribute('data-cp-side', pos.side);
  }
  function onOrbPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    orbWasIdleOnDown = refs.orb.classList.contains('st-cp-orb--idle');
    const r = refs.orb.getBoundingClientRect();
    orbDrag = {
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      ox: r.left,
      oy: r.top,
      w: r.width || fallbackOrbWidth(),
      h: r.height || fallbackOrbHeight(),
      moved: false,
    };
    try { refs.orb.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
  }
  function onOrbPointerMove(e) {
    if (!orbDrag || e.pointerId !== orbDrag.id) return;
    const dx = e.clientX - orbDrag.sx;
    const dy = e.clientY - orbDrag.sy;
    if (!orbDrag.moved && Math.hypot(dx, dy) < 6) return;
    orbDrag.moved = true;
    orbWasIdleOnDown = false;
    refs.orb.classList.remove('st-cp-orb--idle');
    refs.orb.classList.add('st-cp-orb--dragging');
    const isClassic = resolvedOrbStyle === 'classic';
    const touch = !isClassic && isCompactOrTouch();
    const padX = isClassic ? 4 : (resolvedOrbStyle === 'bar' ? 2 : 0);
    const minTop = touch ? 44 : (isClassic ? 4 : 8);
    const bottomPad = touch ? 56 : (isClassic ? 4 : 8);
    const dragW = isClassic ? ORB_SIZE : (resolvedOrbStyle === 'bar' ? 6 : 34);
    const dragH = isClassic ? ORB_SIZE : (resolvedOrbStyle === 'bar' ? 50 : orbDrag.h);
    const left = clamp(orbDrag.ox + dx, padX, Math.max(padX, win.innerWidth - dragW - padX));
    const top = clamp(orbDrag.oy + dy, minTop, Math.max(minTop, win.innerHeight - dragH - bottomPad));
    refs.orb.style.left = `${Math.round(left)}px`;
    refs.orb.style.right = 'auto';
    refs.orb.style.top = `${Math.round(top)}px`;
    e.preventDefault();
  }
  function onOrbPointerUp(e) {
    if (!orbDrag || (e.pointerId !== undefined && e.pointerId !== orbDrag.id)) return;
    const d = orbDrag;
    orbDrag = null;
    try { refs.orb.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    refs.orb.classList.remove('st-cp-orb--dragging');
    if (e.type === 'pointercancel') {
      orbWasIdleOnDown = false;
      scheduleOrbIdle();
      return;
    }
    if (!d.moved) return;
    scheduleOrbIdle();
    suppressOrbClickUntil = nowMs() + 400;
    const r = refs.orb.getBoundingClientRect();
    const oh = r.height || fallbackOrbHeight();
    const side = r.left + r.width / 2 < win.innerWidth / 2 ? 'left' : 'right';
    const topRatio = Math.round(clamp(r.top / Math.max(1, win.innerHeight - oh), 0, 1) * 1000) / 1000;
    vm.prefs.orbPosition = { side, topRatio };
    positionOrb();
    emit('onSaveOrbPosition', { side, topRatio });
  }

  /* ------------------------------------------------------------------ *
   * 绘制
   * ------------------------------------------------------------------ */
  function isTypingInPhone() {
    if (!doc || !refs.screen) return false;
    const a = doc.activeElement;
    if (!a || !refs.screen.contains(a)) return false;
    if (a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') return true;
    if (a.tagName === 'INPUT') return !['checkbox', 'radio', 'button', 'submit', 'range'].includes(a.type);
    return false;
  }

  function applyRootState() {
    if (!refs.root) return;
    isFullscreen = computeFullscreen();
    const theme = vm.prefs.theme;
    refs.root.setAttribute('data-cp-theme', theme);
    refs.orb.setAttribute('data-cp-theme', theme);
    refs.root.hidden = !vm.isEnabledForCurrentChar;
    refs.root.setAttribute('data-cp-open', vm.isOpen ? 'true' : 'false');
    refs.root.setAttribute('data-cp-screen', vm.activeScreen);
    const wallUrl = sanitizeCustomMediaUrl(vm.prefs.wallpaper, { maxDataLen: 420000 });
    if (wallUrl) {
      const inkMode = vm.prefs.wallpaperTextMode === 'light'
        ? 'light'
        : (vm.prefs.wallpaperTextMode === 'dark' ? 'dark' : (vm.prefs.wallpaperAutoTone || 'light'));
      refs.root.setAttribute('data-cp-has-wall', 'true');
      refs.root.setAttribute('data-cp-wall-ink', inkMode);
      refs.root.style.setProperty('--st-cp-custom-wall', `url("${wallUrl}")`);
    } else {
      refs.root.removeAttribute('data-cp-has-wall');
      refs.root.removeAttribute('data-cp-wall-ink');
      refs.root.style.removeProperty('--st-cp-custom-wall');
    }
    const subview = vm.activeScreen === 'imessage' && vm.imessage && vm.imessage.activeContact
      ? 'im-chat'
      : '';
    refs.root.setAttribute('data-cp-subview', subview);
    const s = refs.shell;
    s.classList.toggle('st-cp-shell--fullscreen', isFullscreen);
    s.classList.toggle('st-cp-shell--floating', !isFullscreen);
    s.setAttribute('data-cp-open', vm.isOpen ? 'true' : 'false');
    s.setAttribute('data-cp-busy', vm.isGenerating ? 'true' : 'false');
    s.setAttribute('aria-modal', isFullscreen ? 'true' : 'false');
    s.setAttribute('aria-hidden', vm.isOpen ? 'false' : 'true');
    try { s.inert = !vm.isOpen; } catch (_) { /* ignore */ }
    if (!vm.isOpen) s.setAttribute('inert', ''); else s.removeAttribute('inert');
    applyShellPos();
  }

  function paintOrb() {
    const o = refs.orb;
    if (!o) return;
    o.hidden = !vm.isEnabledForCurrentChar || (vm.isOpen && isFullscreen);
    const has = (id) => vm.desktop.installedApps.includes(id);
    const n = (has('weibo') ? vm.weibo.unreadCount : 0)
      + (has('wechat') ? vm.wechat.unreadCount : 0)
      + vm.imessage.unreadCount
      + (has('forum') ? vm.forum.unreadCount : 0)
      + (has('facebook') ? vm.facebook.unreadCount : 0)
      + (has('live') ? vm.live.unreadCount : 0)
      + (has('x') ? vm.x.unreadCount : 0)
      + vm.contacts.unreadCount;
    const prevStyle = resolvedOrbStyle;
    resolvedOrbStyle = computeOrbStyle();
    o.setAttribute('data-cp-orb-style', resolvedOrbStyle);
    refs.orbBadge.textContent = '';
    o.classList.toggle('st-cp-orb--unread', n > 0);
    o.classList.toggle('st-cp-orb--open', vm.isOpen);
    o.classList.toggle('st-cp-orb--busy', vm.isGenerating);
    if (!vm.isEnabledForCurrentChar || resolvedOrbStyle === 'classic') {
      if (timers.orbIdle) { win.clearTimeout(timers.orbIdle); timers.orbIdle = 0; }
      o.classList.remove('st-cp-orb--idle');
    } else if (prevStyle !== resolvedOrbStyle || n > lastOrbUnreadCount || vm.isGenerating || vm.isOpen) {
      wakeOrb();
    } else if (!timers.orbIdle && !o.classList.contains('st-cp-orb--idle')) {
      scheduleOrbIdle();
    }
    lastOrbUnreadCount = n;
    syncHostKeyboardDodge();
    o.setAttribute('aria-expanded', vm.isOpen ? 'true' : 'false');
    o.setAttribute('aria-label', `${vm.isOpen ? '收起' : '打开'}赛博小手机${n > 0 ? `，有 ${n} 条未读消息` : ''}`);
    positionOrb();
  }

  let hasInitialScreenPaint = false;
  function paint(force) {
    if (!mounted || destroyed) return;
    syncComposingLiveness();
    syncActiveTimers();
    applyRootState();
    paintOrb();
    if (!vm.isOpen) {
      if (hasInitialScreenPaint) {
        deferred = true;
        return;
      }
    }
    paintIsland();
    if (composing || (!force && isTypingInPhone())) { deferred = true; return; }
    deferred = false;
    hasInitialScreenPaint = true;
    paintScreen();
  }

  const FOCUS_ATTRS = [
    'data-cp-focus',
    'data-ai-focus',
    'data-rd-focus',
    'data-fb-focus',
    'data-x-focus',
    'data-ct-focus',
    'data-wx-focus',
    'data-nt-focus',
    'data-live-focus',
  ];
  function captureFocus() {
    const a = doc.activeElement;
    if (!a || !refs.screen.contains(a)) return null;
    let key = '';
    let attr = '';
    for (const candidate of FOCUS_ATTRS) {
      const v = a.getAttribute(candidate);
      if (v) {
        key = v;
        attr = candidate;
        break;
      }
    }
    if (!key) return null;
    const info = { key, attr, start: null, end: null };
    try {
      if (typeof a.selectionStart === 'number') { info.start = a.selectionStart; info.end = a.selectionEnd; }
    } catch (_) { /* ignore */ }
    return info;
  }
  function findFocusKey(key, attr = 'data-cp-focus') {
    const all = refs.screen.querySelectorAll(`[${attr}]`);
    for (const el of all) if (el.getAttribute(attr) === key) return el;
    return null;
  }
  function restoreFocus(info) {
    if (!info) return;
    const el = findFocusKey(info.key, info.attr || 'data-cp-focus');
    if (!el || el.disabled) return;
    try {
      el.focus({ preventScroll: true });
      if (info.start !== null && typeof el.setSelectionRange === 'function') el.setSelectionRange(info.start, info.end);
    } catch (_) { /* ignore */ }
  }

  function paintScreen() {
    const host = refs.screen;
    for (const el of host.querySelectorAll('[data-cp-scroll-key]')) {
      ui.scroll[el.getAttribute('data-cp-scroll-key')] = el.scrollTop;
    }
    const focus = captureFocus();
    let view;
    try {
      view = buildScreen();
    } catch (err) {
      try { console.error('[赛博小手机] 绘制失败：', err); } catch (_) { /* ignore */ }
      view = h('div', { class: 'st-cp-app st-cp-crash' },
        h('div', { class: 'st-cp-empty' },
          h('div', { class: 'st-cp-empty__title', text: '屏幕卡了一下' }),
          h('div', { class: 'st-cp-empty__desc', text: '数据有点乱，回桌面重新进一次试试。' }),
          h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--primary', onclick: () => switchScreen('home') }, '回到桌面')));
    }
    const overlays = [];
    if (ui.shareSheet) {
      const sh = buildShareSheetOverlay();
      if (sh) overlays.push(sh);
    }
    if (ui.mediaLightbox) {
      const ml = buildGlobalMediaLightbox();
      if (ml) overlays.push(ml);
    }
    if (overlays.length > 0) {
      if (host.firstChild === view) {
        while (host.childNodes.length > 1) host.removeChild(host.lastChild);
        for (const ov of overlays) host.appendChild(ov);
      } else {
        host.replaceChildren(view, ...overlays);
      }
    } else if (host.childNodes.length !== 1 || host.firstChild !== view) {
      host.replaceChildren(view);
    }
    for (const el of host.querySelectorAll('[data-cp-scroll-key]')) {
      const k = el.getAttribute('data-cp-scroll-key');
      if (ui.imAutoScroll && k && k.startsWith('imessage:chat:')) {
        el.scrollTop = el.scrollHeight;
        ui.scroll[k] = el.scrollTop;
        ui.imAutoScroll = false;
      } else {
        el.scrollTop = ui.scroll[k] || 0;
      }
      el.__cpRestoredAt = Date.now();
      if (ui.imActionBubble && k && k.startsWith('imessage:chat:')) {
        ui.imActionBubble.openScrollTop = el.scrollTop;
      }
    }
    if (ui.scrollToSection) {
      const secName = ui.scrollToSection;
      ui.scrollToSection = '';
      const targetSec = host.querySelector(`[data-cp-section="${secName}"]`);
      const setScroller = host.querySelector('[data-cp-scroll-key="settings"]');
      if (targetSec && setScroller) {
        if (typeof targetSec.offsetTop === 'number' && targetSec.offsetTop > 0) {
          setScroller.scrollTop = Math.max(0, targetSec.offsetTop - 52);
          ui.scroll.settings = setScroller.scrollTop;
        } else if (typeof targetSec.scrollIntoView === 'function') {
          try { targetSec.scrollIntoView({ block: 'start' }); } catch (_) { /* ignore */ }
        }
      }
    }
    if (ui.focusRequest) {
      const el = findFocusKey(ui.focusRequest);
      ui.focusRequest = '';
      if (el) {
        try {
          el.focus({ preventScroll: false });
          if (typeof el.setSelectionRange === 'function' && typeof el.value === 'string') el.setSelectionRange(el.value.length, el.value.length);
        } catch (_) { /* ignore */ }
      }
    } else {
      restoreFocus(focus);
    }
    ui.justExpandedPostId = '';
  }

  function buildScreen() {
    if (vm.activeScreen === 'weibo') return buildWeibo();
    if (vm.activeScreen === 'wechat') return buildWeChat();
    if (vm.activeScreen === 'imessage') return buildIMessage();
    if (vm.activeScreen === 'forum') return buildForum();
    if (vm.activeScreen === 'facebook') return buildFacebook();
    if (vm.activeScreen === 'live') return buildLive();
    if (vm.activeScreen === 'x') return buildX();
    if (vm.activeScreen === 'ai') return buildAi();
    if (vm.activeScreen === 'notes') return buildNotes();
    if (vm.activeScreen === 'camera') return buildCamera();
    if (vm.activeScreen === 'photos') return buildPhotos();
    if (vm.activeScreen === 'wallet') return buildWallet();
    if (vm.activeScreen === 'appstore') return buildAppStore();
    if (vm.activeScreen === 'contacts') return buildContacts();
    if (vm.activeScreen === 'settings') return buildSettings();
    return buildHome();
  }

  function buildAi() {
    const aiVm = {
      isOpen: vm.isOpen,
      charName: vm.charName,
      userName: vm.userName,
      isGenerating: vm.isGenerating,
      generatingLabel: vm.generatingLabel,
      prefs: vm.prefs,
      desktop: vm.desktop,
      ai: vm.ai,
      chatState: { apps: { ai: vm.ai } },
    };
    const safeAiCall = (name, payload, { rethrow = false } = {}) => {
      try {
        const res = payload === undefined ? emit(name) : emit(name, payload);
        if (res && typeof res.then === 'function') {
          if (rethrow) return res;
          return res.catch((err) => {
            notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
          });
        }
        return res;
      } catch (err) {
        if (rethrow) throw err;
        notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
        return undefined;
      }
    };
    const aiCallbacks = {
      onSwitchScreen: (s, opts) => switchScreen(s, opts),
      onToggleOpen: (next) => setOpen(next),
      onOpenWalletAiApi: () => switchScreen('wallet', { walletTab: 'ai' }),
      onSendAiMessage: (payload) => safeAiCall('onSendAiMessage', payload, { rethrow: true }),
      onRegenerateAiMessage: (payload) => safeAiCall('onRegenerateAiMessage', payload),
      onNewAiThread: (payload) => safeAiCall('onNewAiThread', payload),
      onSelectAiThread: (payload) => safeAiCall('onSelectAiThread', payload),
      onDeleteAiThread: (payload) => safeAiCall('onDeleteAiThread', payload),
      onSetAiMode: (payload) => safeAiCall('onSetAiMode', payload),
      onRefreshAiPublicDossier: () => safeAiCall('onRefreshAiPublicDossier'),
      onSaveAiSkills: (payload) => safeAiCall('onSaveAiSkills', payload),
      onOpenShareToIMessage: (payload) => openShareToIMessage(payload),
    };
    return aiSubApp.render(aiVm, aiCallbacks);
  }

  function buildNotes() {
    const notesVm = {
      charName: vm.charName,
      userName: vm.userName,
      isGenerating: vm.isGenerating,
      currentStoryFloor: vm.currentStoryFloor,
      notes: vm.notes,
      notesDeltaReport: vm.notesDeltaReport,
      chatState: {
        apps: {
          weibo: vm.weibo,
          wechat: vm.wechat,
          imessage: vm.imessage,
          forum: vm.forum,
          facebook: vm.facebook,
          live: vm.live,
          x: vm.x,
          contacts: vm.contacts,
          notes: vm.notes,
        },
      },
    };
    return notesSubApp.render(doc, notesVm);
  }

  function openPresetEditorFromApp(scopeId, returnScreen = '') {
    const targetScope = oneOf(scopeId, PRESET_SCOPE_IDS, 'avatar_studio');
    ui.presetScopeId = targetScope;
    ui.presetExpanded.add(targetScope);
    ui.scrollToSection = 'online-preset';
    switchScreen('settings', returnScreen ? { returnScreen } : undefined);
  }

  function buildCamera() {
    const safeCamCall = (name, payload) => {
      try {
        const res = payload === undefined ? emit(name) : emit(name, payload);
        if (res && typeof res.then === 'function') {
          return res.catch((err) => notifyIsland(errText(err, '相机操作失败'), 'error'));
        }
        return res;
      } catch (err) {
        notifyIsland(errText(err, '相机操作失败'), 'error');
        return undefined;
      }
    };
    const describeImagePreset = (scopeId, fallbackName) => {
      const cfg = vm.onlinePresets && vm.onlinePresets[scopeId];
      const isCustom = Boolean(cfg && cfg.effectiveSource === 'self' && !cfg.isBuiltin);
      const activeVariant = Array.isArray(cfg && cfg.builtinVariants)
        ? cfg.builtinVariants.find((v) => v && v.active)
        : null;
      const p = cfg && cfg.preset ? cfg.preset : null;
      const entries = p && Array.isArray(p.entries) ? p.entries : [];
      const activeEntries = entries.filter((e) => e && e.enabled).length;
      const hasDisabled = entries.length > 0 && activeEntries < entries.length;
      const badge = isCustom
        ? '自定义预设'
        : (activeVariant && !hasDisabled ? activeVariant.shortLabel : '内置 v6');
      return {
        scopeId,
        name: (p && p.name) || fallbackName,
        badge,
        isCustom,
        entrySummary: entries.length > 0 ? `已启 ${activeEntries}/${entries.length} 条` : '常驻生效',
      };
    };
    const livePresetCfg = vm.onlinePresets && vm.onlinePresets.live;
    const livePresetIsCustom = Boolean(
      livePresetCfg && livePresetCfg.effectiveSource === 'self' && !livePresetCfg.isBuiltin
    );
    const livePresetIsBuiltin = !livePresetIsCustom;
    const livePresetName =
      (livePresetCfg && livePresetCfg.preset && livePresetCfg.preset.name) || 'TikTok 直播预设';
    const camVm = {
      charName: vm.charName,
      userName: vm.userName,
      chatKey: vm.chatKey,
      isGenerating: vm.isGenerating,
      generatingLabel: vm.generatingLabel,
      prefs: vm.prefs,
      imageStatus: vm.imageStatus,
      cameraTask: vm.cameraTask,
      imagePresets: {
        avatarStudio: describeImagePreset('avatar_studio', '相机·头像预设'),
        mediaTagger: describeImagePreset('media_tagger', '配图·生图预设'),
        liveStream: {
          scopeId: 'live',
          name: livePresetName,
          badge: livePresetIsBuiltin ? '内置 v6' : '自定义',
          isCustom: !livePresetIsBuiltin,
          entrySummary: vm.liveImageGenEnabled ? '续写同步生图：已开启' : '续写同步生图：未开启',
        },
      },
      chatState: {
        avatars: vm.avatars,
        appearances: vm.appearances,
        apps: {
          weibo: vm.weibo,
          wechat: vm.wechat,
          imessage: vm.imessage,
          x: vm.x,
          contacts: vm.contacts,
          photos: vm.photos,
        },
      },
    };
    const camCallbacks = {
      onSwitchScreen: (s) => switchScreen(s),
      onToggleOpen: (next) => setOpen(next),
      onOpenImagePreset: (scopeId) => openPresetEditorFromApp(scopeId, 'camera'),
      onUpdateCameraConfig: (patch) => safeCamCall('onUpdateCameraConfig', patch),
      onRefreshImageBackend: () => safeCamCall('onRefreshImageBackend'),
      onGenerateAvatar: (payload) => safeCamCall('onGenerateAvatar', payload),
      onBatchGenerateAvatars: (payload) => safeCamCall('onBatchGenerateAvatars', payload),
      onCancelBatchAvatars: () => safeCamCall('onCancelBatchAvatars'),
      onResetChatAvatar: (payload) => safeCamCall('onResetChatAvatar', payload),
      onResetAllChatAvatars: () => safeCamCall('onResetAllChatAvatars'),
      onUpsertChatAppearance: (payload) => safeCamCall('onUpsertChatAppearance', payload),
      onDeleteChatAppearance: (payload) => safeCamCall('onDeleteChatAppearance', payload),
    };
    return cameraSubApp.render(camVm, camCallbacks);
  }

  function buildPhotos() {
    const safePhCall = (name, payload) => {
      try {
        const res = payload === undefined ? emit(name) : emit(name, payload);
        if (res && typeof res.then === 'function') {
          return res.catch((err) => notifyIsland(errText(err, '相册操作失败'), 'error'));
        }
        return res;
      } catch (err) {
        notifyIsland(errText(err, '相册操作失败'), 'error');
        return undefined;
      }
    };
    const phVm = {
      charName: vm.charName,
      userName: vm.userName,
      chatKey: vm.chatKey,
      prefs: vm.prefs,
      chatState: {
        avatars: vm.avatars,
        apps: {
          weibo: vm.weibo,
          wechat: vm.wechat,
          imessage: vm.imessage,
          forum: vm.forum,
          facebook: vm.facebook,
          live: vm.live,
          x: vm.x,
          photos: vm.photos,
        },
      },
    };
    const phCallbacks = {
      onSwitchScreen: (s) => switchScreen(s),
      onToggleOpen: (next) => setOpen(next),
      onDeletePhotos: (payload) => safePhCall('onDeletePhotos', payload),
      onReapplyPhoto: (payload) => safePhCall('onReapplyPhoto', payload),
      onToggleFavoritePhoto: (payload) => safePhCall('onToggleFavoritePhoto', payload),
      onUploadLocalPhotos: (payload) => safePhCall('onUploadLocalPhotos', payload),
    };
    return photosSubApp.render(phVm, phCallbacks);
  }

  function resolveLiveMediaUrl(lb, mediaIdx) {
    if (!lb) return '';
    const idx = Math.max(0, Number(mediaIdx) || 0);
    if (lb.appId === 'weibo') {
      const p = arr(vm.weibo.posts).find((x) => x && x.id === lb.postId);
      if (p && isObj(p.generatedImages) && p.generatedImages[String(idx)]) {
        return sanitizeGeneratedImageUrl(p.generatedImages[String(idx)]);
      }
    } else if (lb.appId === 'wechat') {
      const m = arr(vm.wechat.moments).find((x) => x && x.id === lb.postId);
      if (m && Array.isArray(m.images) && m.images[idx]?.url) {
        return sanitizeGeneratedImageUrl(m.images[idx].url);
      }
    } else if (lb.appId === 'x') {
      const p = arr(vm.x.posts).find((x) => x && x.id === lb.postId);
      if (p && Array.isArray(p.media) && p.media[idx]?.url) {
        return sanitizeGeneratedImageUrl(p.media[idx].url);
      }
    } else if (lb.appId === 'facebook') {
      const p = arr(vm.facebook.posts).find((x) => x && x.id === lb.postId);
      if (p) {
        if (lb.commentId && Array.isArray(p.comments)) {
          const findFbCmt = (list, depth = 0) => {
            if (!Array.isArray(list) || depth > 32) return null;
            for (const x of list) {
              if (!x) continue;
              if (x.id === lb.commentId) return x;
              const hit = findFbCmt(x.replies, depth + 1);
              if (hit) return hit;
            }
            return null;
          };
          const c = findFbCmt(p.comments);
          const cUrl = c?.image || c?.imageUrl || '';
          if (cUrl) return sanitizeGeneratedImageUrl(toDisplayImageUrl(cUrl) || cUrl);
        }
        if (Array.isArray(p.images) && p.images[idx]?.url) {
          return sanitizeGeneratedImageUrl(p.images[idx].url);
        }
      }
      const st = arr(vm.facebook.stories).find((x) => x && x.id === lb.postId);
      if (st?.image?.url) {
        return sanitizeGeneratedImageUrl(toDisplayImageUrl(st.image.url) || st.image.url);
      }
    } else if (lb.appId === 'forum') {
      const p = arr(vm.forum.posts).find((x) => x && x.id === lb.postId);
      if (p && isObj(p.generatedMedia) && p.generatedMedia[String(idx)]) {
        return sanitizeGeneratedImageUrl(p.generatedMedia[String(idx)]);
      }
    } else if (lb.appId === 'imessage') {
      for (const c of arr(vm.imessage.contacts)) {
        const m = arr(c.messages).find((x) => x && x.id === (lb.messageId || lb.postId));
        if (m?.imageUrl) return sanitizeGeneratedImageUrl(m.imageUrl);
      }
    } else if (lb.appId === 'live') {
      const matchedRoom = arr(vm.live?.rooms).find((x) => x && x.id === lb.postId);
      return sanitizeGeneratedImageUrl(
        toDisplayImageUrl(matchedRoom?.frameUrl || vm.live?.frameUrl || '')
        || matchedRoom?.frameUrl
        || vm.live?.frameUrl
        || ''
      );
    }
    const fallbackItem = Array.isArray(lb.items) ? lb.items[idx] : null;
    return sanitizeGeneratedImageUrl(fallbackItem?.url || '');
  }

  function findLatestPhotoForLightbox(lb, mediaIdx) {
    if (!lb) return null;
    const pid = String(lb.messageId || lb.postId || '');
    const cid = str(lb.commentId);
    const idx = Math.max(0, Number(mediaIdx) || 0);
    return arr(vm.photos?.items).find((it) => (
      it
      && it.sourceApp === lb.appId
      && it.sourcePostId === pid
      && str(it.sourceCommentId) === cid
      && Number(it.mediaIndex || 0) === idx
    )) || null;
  }

  function formatLightboxItemCaption(rawCap, fallbackLabel) {
    const raw = str(rawCap).trim();
    if (!raw) return { displayCaption: fallbackLabel, developCaption: fallbackLabel };
    const parts = splitWeiboTranslation(raw);
    if (!parts.hasTranslation) {
      const clean = parts.original.trim() || fallbackLabel;
      return { displayCaption: clean, developCaption: clean };
    }
    const preferZh = vm.prefs?.defaultLanguage !== 'en';
    const displayCaption = (preferZh ? parts.translation : parts.original).trim() || parts.original.trim() || fallbackLabel;
    const developCaption = parts.translation && parts.original && parts.translation !== parts.original
      ? `${parts.translation.trim()} (${parts.original.trim()})`
      : displayCaption;
    return { displayCaption, developCaption };
  }

  function openMediaLightbox(payload) {
    if (!isObj(payload)) return;
    const items = Array.isArray(payload.items) && payload.items.length > 0
      ? payload.items.map((it, i) => {
          const caps = formatLightboxItemCaption(it?.rawCaption ?? it?.caption, `配图 ${i + 1}`);
          return {
            mediaIndex: Number.isFinite(Number(it?.mediaIndex)) ? Number(it.mediaIndex) : i,
            caption: caps.displayCaption,
            developCaption: caps.developCaption,
            url: sanitizeGeneratedImageUrl(it?.url || ''),
          };
        })
      : (() => {
          const caps = formatLightboxItemCaption(payload.rawCaption ?? payload.caption, '配图');
          return [{
            mediaIndex: 0,
            caption: caps.displayCaption,
            developCaption: caps.developCaption,
            url: sanitizeGeneratedImageUrl(payload.url || ''),
          }];
        })();
    const idx = clamp(Number(payload.mediaIndex) || 0, 0, Math.max(0, items.length - 1));
    ui.mediaLightbox = {
      appId: str(payload.appId) || 'weibo',
      postId: str(payload.postId),
      commentId: str(payload.commentId),
      isStory: Boolean(payload.isStory),
      messageId: str(payload.messageId),
      contactId: str(payload.contactId),
      contactName: str(payload.contactName),
      authorName: str(payload.authorName),
      authorHandle: str(payload.authorHandle),
      time: str(payload.time),
      isPlayerPost: Boolean(payload.isPlayerPost),
      isAltAccount: Boolean(payload.isAltAccount),
      index: idx,
      totalMediaCount: Math.max(items.length, Number(payload.totalMediaCount) || 1),
      items,
      redrawOpen: false,
      redrawMode: 'direction', // 'direction' | 'direct_tag'
      userDirection: '',
      directPrompt: '',
      directNegative: '',
      directSize: 'portrait',
      busy: false,
      activeMode: '', // '' | 'reroll' | 'rewrite' | 'direct'
      progressText: '',
      error: '',
    };
    const prevPhoto = findLatestPhotoForLightbox(ui.mediaLightbox, items[idx].mediaIndex);
    if (prevPhoto) {
      ui.mediaLightbox.directPrompt = prevPhoto.prompt || '';
      ui.mediaLightbox.directNegative = prevPhoto.negative || '';
      ui.mediaLightbox.directSize = prevPhoto.size || 'portrait';
    }
    paint(true);
  }

  async function triggerMediaDevelop({ useDirectTag = false, rerollImageOnly = false } = {}) {
    const lb = ui.mediaLightbox;
    if (!lb || lb.busy) return;
    const curItem = lb.items[lb.index] || lb.items[0];
    if (!curItem) return;
    if (useDirectTag && !lb.directPrompt.trim()) {
      notifyIsland('请先输入英文生图 Tag 再直出', 'info');
      return;
    }
    const isRerollOnly = Boolean(rerollImageOnly) && !useDirectTag;
    lb.busy = true;
    lb.error = '';
    lb.activeMode = useDirectTag ? 'direct' : (isRerollOnly ? 'reroll' : 'rewrite');
    if (useDirectTag) {
      lb.progressText = '正在按手改 Tag 直连绘制…';
    } else if (isRerollOnly) {
      lb.progressText = '正在用原提示词重Roll新图（不消耗 LLM）…';
    } else {
      lb.progressText = '正在按预设重写生图词并绘制…';
    }
    paint(true);
    try {
      const res = await emit('onDevelopMedia', {
        appId: lb.appId,
        postId: lb.postId,
        commentId: lb.commentId,
        isStory: Boolean(lb.isStory),
        messageId: lb.messageId,
        contactId: lb.contactId,
        contactName: lb.contactName,
        authorName: lb.authorName,
        authorHandle: lb.authorHandle,
        isPlayerPost: lb.isPlayerPost,
        isAltAccount: lb.isAltAccount,
        mediaIndex: curItem.mediaIndex,
        totalMediaCount: lb.totalMediaCount,
        caption: curItem.developCaption || curItem.caption,
        currentUrl: resolveLiveMediaUrl(lb, curItem.mediaIndex) || curItem.url,
        rerollImageOnly: isRerollOnly,
        userDirection: (useDirectTag || isRerollOnly) ? '' : lb.userDirection.trim(),
        directPrompt: useDirectTag ? lb.directPrompt.trim() : '',
        directNegative: useDirectTag ? lb.directNegative.trim() : '',
        directSize: useDirectTag ? lb.directSize : '',
      });
      if (ui.mediaLightbox === lb) {
        if (res && res.ok && res.url) {
          curItem.url = sanitizeGeneratedImageUrl(res.url);
          if (res.prompt) lb.directPrompt = res.prompt;
          if (res.negative !== undefined) lb.directNegative = res.negative;
          if (res.size) lb.directSize = res.size;
          lb.redrawOpen = false;
        } else if (res && res.error) {
          lb.error = str(res.error);
        }
      }
    } catch (err) {
      if (ui.mediaLightbox === lb) {
        lb.error = errText(err, '配图显影失败');
      }
    } finally {
      if (ui.mediaLightbox === lb) {
        lb.busy = false;
        lb.activeMode = '';
        lb.progressText = '';
        paint(true);
      }
    }
  }

  function buildGlobalMediaLightbox() {
    const lb = ui.mediaLightbox;
    if (!lb) return null;
    const curItem = lb.items[lb.index] || lb.items[0];
    if (!curItem) return null;
    const liveUrl = resolveLiveMediaUrl(lb, curItem.mediaIndex) || curItem.url;
    const appTitleMap = { weibo: '微博', wechat: '朋友圈', x: 'X', facebook: lb.isStory ? 'FB 快拍' : 'Facebook', forum: 'Reddit', imessage: 'iMessage', live: 'TikTok 直播' };
    const headTitle = [
      appTitleMap[lb.appId] || lb.appId,
      lb.authorName,
      lb.items.length > 1 ? `(${lb.index + 1}/${lb.items.length})` : '',
    ].filter(Boolean).join(' · ');

    const switchIdx = (nextIdx) => {
      lb.index = clamp(nextIdx, 0, lb.items.length - 1);
      const nextIt = lb.items[lb.index];
      const prevPh = findLatestPhotoForLightbox(lb, nextIt.mediaIndex);
      lb.directPrompt = prevPh?.prompt || '';
      lb.directNegative = prevPh?.negative || '';
      lb.directSize = prevPh?.size || 'portrait';
      lb.error = '';
      paint(true);
    };

    const redrawPanel = lb.redrawOpen
      ? h('div', { class: 'st-cp-ml-redraw', onclick: (e) => e.stopPropagation() },
        h('div', { class: 'st-cp-ml-redraw__tabs' },
          h('button', {
            type: 'button',
            class: `st-cp-ml-rtab${lb.redrawMode === 'direction' ? ' is-active' : ''}`,
            onclick: () => { lb.redrawMode = 'direction'; paint(true); },
          }, '中文改词（走预设）'),
          h('button', {
            type: 'button',
            class: `st-cp-ml-rtab${lb.redrawMode === 'direct_tag' ? ' is-active' : ''}`,
            onclick: () => { lb.redrawMode = 'direct_tag'; paint(true); },
          }, '手改英文 Tag 直出（省 LLM）')),
        lb.redrawMode === 'direction'
          ? h('div', { class: 'st-cp-ml-redraw__body' },
            h('input', {
              type: 'text',
              class: 'st-cp-ml-input',
              'data-cp-focus': 'ml-direction',
              placeholder: '输入补充画面要求（如：改成侧颜夜景、温暖咖啡馆光线）',
              value: lb.userDirection,
              oninput: (e) => { lb.userDirection = e.target.value; },
            }),
            h('button', {
              type: 'button',
              class: 'st-cp-ml-submit',
              disabled: lb.busy ? true : null,
              onclick: () => triggerMediaDevelop({ useDirectTag: false, rerollImageOnly: false }),
            }, lb.busy ? '重写中…' : '✨ 按此要求重写并出图'))
          : h('div', { class: 'st-cp-ml-redraw__body' },
            h('textarea', {
              class: 'st-cp-ml-textarea',
              rows: '3',
              'data-cp-focus': 'ml-direct-prompt',
              placeholder: '输入或修改英文生图 Tag（直接发给生图插件，不消耗 LLM）',
              value: lb.directPrompt,
              oninput: (e) => { lb.directPrompt = e.target.value; },
            }),
            h('div', { class: 'st-cp-ml-size-row' },
              ['portrait', 'square', 'landscape'].map((sz) => h('button', {
                type: 'button',
                class: `st-cp-ml-szbtn${lb.directSize === sz ? ' is-active' : ''}`,
                onclick: () => { lb.directSize = sz; paint(true); },
              }, sz === 'portrait' ? '竖图' : (sz === 'square' ? '方图 1:1' : '横图')))),
            h('button', {
              type: 'button',
              class: 'st-cp-ml-submit',
              disabled: lb.busy ? true : null,
              onclick: () => triggerMediaDevelop({ useDirectTag: true, rerollImageOnly: false }),
            }, lb.busy ? '绘制中…' : '⚡ 按此 Tag 直出')))
      : null;

    return h('div', {
      class: 'st-cp-ml-overlay',
      role: 'dialog',
      'aria-label': '配图显影与预览',
      onclick: () => { if (!lb.busy) { ui.mediaLightbox = null; paint(true); } },
    },
    h('div', { class: 'st-cp-ml-top', onclick: (e) => e.stopPropagation() },
      h('span', { class: 'st-cp-ml-title', text: headTitle }),
      h('button', {
        type: 'button',
        class: 'st-cp-ml-close',
        'aria-label': '关闭配图预览',
        onclick: () => { ui.mediaLightbox = null; paint(true); },
      }, icon('close'))),
    h('div', { class: 'st-cp-ml-stage', onclick: (e) => e.stopPropagation() },
      liveUrl
        ? h('img', { class: 'st-cp-ml-img', src: liveUrl, alt: curItem.caption })
        : h('div', { class: 'st-cp-ml-scene' },
          h('div', { class: 'st-cp-ml-scene__badge', text: '尚未显影 · 文字画面描述' }),
          h('div', { class: 'st-cp-ml-scene__text', text: curItem.caption })),
      lb.busy
        ? h('div', { class: 'st-cp-ml-loading', text: lb.progressText || '正在显影生图…' })
        : null,
      lb.error
        ? h('div', { class: 'st-cp-ml-error', text: lb.error })
        : null),
    h('div', { class: 'st-cp-ml-caption', onclick: (e) => e.stopPropagation(), text: curItem.caption }),
    redrawPanel,
    h('div', { class: 'st-cp-ml-actions', onclick: (e) => e.stopPropagation() },
      lb.items.length > 1
        ? h('button', {
          type: 'button',
          class: 'st-cp-ml-btn st-cp-ml-btn--nav',
          'aria-label': '上一张',
          disabled: lb.index <= 0 || lb.busy ? true : null,
          onclick: () => switchIdx(lb.index - 1),
        }, '‹')
        : null,
      liveUrl
        ? h('button', {
          type: 'button',
          class: 'st-cp-ml-btn st-cp-ml-btn--primary',
          'data-ml-act': 'reroll',
          title: '保持当前提示词不变，仅换随机种子重新画图（省 LLM）',
          disabled: lb.busy ? true : null,
          onclick: () => triggerMediaDevelop({ useDirectTag: false, rerollImageOnly: true }),
        }, lb.busy ? (lb.activeMode === 'reroll' ? '重Roll中…' : '生成中…') : '↻ 重Roll图')
        : h('button', {
          type: 'button',
          class: 'st-cp-ml-btn st-cp-ml-btn--primary',
          'data-ml-act': 'develop',
          title: '调用写词预设生成构图提示词并显影生图',
          disabled: lb.busy ? true : null,
          onclick: () => triggerMediaDevelop({ useDirectTag: false, rerollImageOnly: false }),
        }, lb.busy ? '生成中…' : '✨ 显影生图'),
      liveUrl
        ? h('button', {
          type: 'button',
          class: 'st-cp-ml-btn st-cp-ml-btn--secondary',
          'data-ml-act': 'rewrite',
          title: '重新调用写词预设生成新构图提示词并出图',
          disabled: lb.busy ? true : null,
          onclick: () => triggerMediaDevelop({ useDirectTag: false, rerollImageOnly: false }),
        }, lb.busy && lb.activeMode === 'rewrite' ? '重写中…' : '✍️ 重写词')
        : null,
      h('button', {
        type: 'button',
        class: `st-cp-ml-btn st-cp-ml-btn--ghost${lb.redrawOpen ? ' is-active' : ''}`,
        'data-ml-act': 'edit',
        title: '补充中文画面要求或手改英文 Tag',
        disabled: lb.busy ? true : null,
        onclick: () => { lb.redrawOpen = !lb.redrawOpen; paint(true); },
      }, '✏️ 改词'),
      lb.items.length > 1
        ? h('button', {
          type: 'button',
          class: 'st-cp-ml-btn st-cp-ml-btn--nav',
          'aria-label': '下一张',
          disabled: lb.index >= lb.items.length - 1 || lb.busy ? true : null,
          onclick: () => switchIdx(lb.index + 1),
        }, '›')
        : null));
  }

  function buildWeChat() {
    const wechatVm = {
      isOpen: vm.isOpen,
      charName: vm.charName,
      userName: vm.userName,
      isGenerating: vm.isGenerating,
      generatingLabel: vm.generatingLabel,
      prefs: vm.prefs,
      wechat: vm.wechat,
      knownContacts: collectShareRecipients().slice(0, 8),
      chatState: { apps: { wechat: vm.wechat } },
    };
    const safeWeChatCall = (name, payload) => {
      try {
        const res = payload === undefined ? emit(name) : emit(name, payload);
        if (res && typeof res.then === 'function') {
          return res.catch((err) => {
            notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
          });
        }
        return res;
      } catch (err) {
        notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
        return undefined;
      }
    };
    const wechatCallbacks = {
      onSwitchScreen: (s) => switchScreen(s),
      onToggleOpen: (next) => setOpen(next),
      onOpenShareToIMessage: (payload) => openShareToIMessage(payload),
      onRefreshWeChat: (payload) => safeWeChatCall('onRefreshWeChat', payload),
      onPublishWeChatMoment: (payload) => safeWeChatCall('onPublishWeChatMoment', payload),
      onToggleWeChatLike: (payload) => safeWeChatCall('onToggleWeChatLike', payload),
      onCommentWeChatMoment: (payload) => safeWeChatCall('onCommentWeChatMoment', payload),
      onDeleteWeChatMoment: (payload) => safeWeChatCall('onDeleteWeChatMoment', payload),
      onDeleteWeChatComment: (payload) => safeWeChatCall('onDeleteWeChatComment', payload),
      onEditWeChatMoment: (payload) => safeWeChatCall('onEditWeChatMoment', payload),
      onRequestAvatarUpload: (payload) => openAvatarFilePicker(payload),
      onOpenMediaLightbox: (payload) => openMediaLightbox(payload),
    };
    return wechatSubApp.render(wechatVm, wechatCallbacks);
  }

  function buildContacts() {
    const contactsVm = {
      isOpen: vm.isOpen,
      charName: vm.charName,
      userName: vm.userName,
      isGenerating: vm.isGenerating,
      generatingLabel: vm.generatingLabel,
      prefs: vm.prefs,
      contacts: vm.contacts,
      chatState: { apps: { contacts: vm.contacts } },
    };
    const safeContactsCall = (name, payload) => {
      try {
        const res = payload === undefined ? emit(name) : emit(name, payload);
        if (res && typeof res.then === 'function') {
          return res.catch((err) => {
            notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
          });
        }
        return res;
      } catch (err) {
        notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
        return undefined;
      }
    };
    const contactsCallbacks = {
      onSwitchScreen: (s) => switchScreen(s),
      onToggleOpen: (next) => setOpen(next),
      onOpenContactMessage: (payload) => {
        const contactName = str(typeof payload === 'string' ? payload : (payload && payload.name)).trim();
        if (contactName) {
          vm.imessage.activeContact = contactName;
          safeContactsCall('onCreateIMessageContact', { name: contactName });
        }
        switchScreen('imessage');
      },
      onOpenWeChatMoments: () => switchScreen('wechat'),
      onSyncContactsFromStory: (payload) => safeContactsCall('onSyncContactsFromStory', payload),
      onSaveContactEntry: (payload) => safeContactsCall('onSaveContactEntry', payload),
      onDeleteContactEntry: (payload) => safeContactsCall('onDeleteContactEntry', payload),
      onUpdateMyContactCard: (payload) => safeContactsCall('onUpdateMyContactCard', payload),
      onToggleContactsAutoSync: (payload) => safeContactsCall('onToggleContactsAutoSync', payload),
      onRequestAvatarUpload: (payload) => openAvatarFilePicker(payload),
    };
    return contactsSubApp.render(contactsVm, contactsCallbacks);
  }

  function buildX() {
    const xVm = {
      isOpen: vm.isOpen,
      charName: vm.charName,
      userName: vm.userName,
      isGenerating: vm.isGenerating,
      generatingLabel: vm.generatingLabel,
      prefs: vm.prefs,
      x: vm.x,
      knownContacts: collectShareRecipients().slice(0, 8),
      chatState: { apps: { x: vm.x } },
    };
    const safeXCall = (name, payload) => {
      try {
        const res = payload === undefined ? emit(name) : emit(name, payload);
        if (res && typeof res.catch === 'function') {
          res.catch((err) => notifyIsland(errText(err, '操作失败，请稍后重试'), 'error'));
        }
      } catch (err) {
        notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
      }
    };
    const xCallbacks = {
      onSwitchScreen: (s) => switchScreen(s),
      onToggleOpen: (next) => setOpen(next),
      onOpenShareToIMessage: (payload) => openShareToIMessage(payload),
      onSwitchXAccount: (mode) => safeXCall('onSwitchXAccount', mode),
      onUpdateXProfile: (payload) => safeXCall('onUpdateXProfile', payload),
      onRefreshX: (payload) => safeXCall('onRefreshX', payload),
      onPublishX: (payload) => safeXCall('onPublishX', payload),
      onReplyX: (payload) => safeXCall('onReplyX', payload),
      onInteractX: (payload) => safeXCall('onInteractX', payload),
      onDeleteXPost: (payload) => safeXCall('onDeleteXPost', payload),
      onDeleteXReply: (payload) => safeXCall('onDeleteXReply', payload),
      onUpdateXFollow: (payload) => safeXCall('onUpdateXFollow', payload),
      onMarkXNotificationsRead: (payload) => safeXCall('onMarkXNotificationsRead', payload),
      onRequestAvatarUpload: (payload) => openAvatarFilePicker(payload),
      onOpenMediaLightbox: (payload) => openMediaLightbox(payload),
    };
    return xSubApp.render(xVm, xCallbacks);
  }

  function buildLive() {
    const liveVm = {
      isOpen: vm.isOpen,
      chatKey: vm.chatKey,
      charName: vm.charName,
      userName: vm.userName,
      isGenerating: vm.isGenerating,
      generatingLabel: vm.generatingLabel,
      liveImageGenEnabled: Boolean(vm.liveImageGenEnabled),
      liveFrameGenerating: Boolean(vm.liveFrameGenerating),
      prefs: vm.prefs,
      live: vm.live,
      chatState: { apps: { live: vm.live } },
    };
    const safeLiveCall = (name, payload) => {
      try {
        const res = payload === undefined ? emit(name) : emit(name, payload);
        if (res && typeof res.then === 'function') {
          return res.catch((err) => {
            notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
          });
        }
        return res;
      } catch (err) {
        notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
        return undefined;
      }
    };
    const liveCallbacks = {
      onSwitchScreen: (s) => switchScreen(s),
      onToggleOpen: (next) => setOpen(next),
      onOpenShareToIMessage: (payload) => openShareToIMessage(payload),
      onRefreshLiveLobby: (payload) => safeLiveCall('onRefreshLiveLobby', payload),
      onSelectLiveRoom: (payload) => safeLiveCall('onSelectLiveRoom', payload),
      onRefreshLiveRoom: (payload) => safeLiveCall('onRefreshLiveRoom', payload),
      onSendLiveComment: (payload) => safeLiveCall('onSendLiveComment', payload),
      onToggleLiveFollow: (payload) => safeLiveCall('onToggleLiveFollow', payload),
      onLikeLiveRoom: (payload) => safeLiveCall('onLikeLiveRoom', payload),
      onShareLiveRoom: () => safeLiveCall('onShareLiveRoom'),
      onSetLiveStatus: (payload) => safeLiveCall('onSetLiveStatus', payload),
      onSetLivePlayerHandle: (payload) => safeLiveCall('onSetLivePlayerHandle', payload),
      onToggleLiveImageGen: (payload) => safeLiveCall('onToggleLiveImageGen', payload),
      onGenerateLiveFrame: (payload) => safeLiveCall('onGenerateLiveFrame', payload),
      onClearLiveFrame: (payload) => safeLiveCall('onClearLiveFrame', payload),
      onOpenMediaLightbox: (payload) => openMediaLightbox(payload),
      onOpenCameraLivePlan: () => {
        try { cameraSubApp.setTab?.('settings'); } catch (_) { /* ignore */ }
        switchScreen('camera');
      },
    };
    return liveSubApp.render(liveVm, liveCallbacks);
  }

  function buildFacebook() {
    const fbVm = {
      chatKey: vm.chatKey,
      charName: vm.charName,
      userName: vm.userName,
      isGenerating: vm.isGenerating,
      generatingLabel: vm.generatingLabel,
      prefs: vm.prefs,
      facebook: vm.facebook,
      knownContacts: collectShareRecipients().slice(0, 8),
      chatState: { apps: { facebook: vm.facebook } },
    };
    const safeFbCall = (name, payload) => {
      try {
        const res = emit(name, payload);
        if (res && typeof res.then === 'function') {
          return res.catch((err) => {
            const msg = errText(err, '操作失败，请稍后重试');
            notifyIsland(msg, 'error');
            return { ok: false, error: msg };
          });
        }
        return res;
      } catch (err) {
        const msg = errText(err, '操作失败，请稍后重试');
        notifyIsland(msg, 'error');
        return { ok: false, error: msg };
      }
    };
    const fbCallbacks = {
      onSwitchScreen: (s) => switchScreen(s),
      onToggleOpen: (next) => setOpen(next),
      onOpenShareToIMessage: (payload) => openShareToIMessage(payload),
      onCreateIMessageContact: (payload) => {
        const contactName = str(payload && payload.name).trim();
        if (contactName) vm.imessage.activeContact = contactName;
        safeFbCall('onCreateIMessageContact', payload);
      },
      onRefreshFacebook: (payload) => safeFbCall('onRefreshFacebook', payload),
      onPublishFacebook: (payload) => safeFbCall('onPublishFacebook', payload),
      onCommentFacebook: (payload) => safeFbCall('onCommentFacebook', payload),
      onReactFacebook: (payload) => safeFbCall('onReactFacebook', payload),
      onDeleteFacebookPost: (payload) => safeFbCall('onDeleteFacebookPost', payload),
      onDeleteFacebookComment: (payload) => safeFbCall('onDeleteFacebookComment', payload),
      onUpdateFacebookRelation: (payload) => safeFbCall('onUpdateFacebookRelation', payload),
      onMarkFacebookNotificationRead: (payload) => safeFbCall('onMarkFacebookNotificationRead', payload),
      onEditFacebookCache: (payload) => safeFbCall('onEditFacebookCache', payload),
      onRequestAvatarUpload: (payload) => openAvatarFilePicker(payload),
      onOpenMediaLightbox: (payload) => openMediaLightbox(payload),
    };
    return facebookSubApp.render(fbVm, fbCallbacks);
  }

  function buildForum() {
    const forumVm = {
      charName: vm.charName,
      userName: vm.userName,
      isGenerating: vm.isGenerating,
      generatingLabel: vm.generatingLabel,
      prefs: vm.prefs,
      forum: vm.forum,
      chatState: { apps: { forum: vm.forum } },
    };
    const safeForumCall = (name, payload) => {
      try {
        const res = emit(name, payload);
        if (res && typeof res.catch === 'function') {
          res.catch((err) => notifyIsland(errText(err, '操作失败，请稍后重试'), 'error'));
        }
      } catch (err) {
        notifyIsland(errText(err, '操作失败，请稍后重试'), 'error');
      }
    };
    const forumCallbacks = {
      onSwitchScreen: (s) => switchScreen(s),
      onToggleOpen: (next) => setOpen(next),
      onOpenShareToIMessage: (payload) => openShareToIMessage(payload),
      onSelectForumPost: (payload) => safeForumCall('onSelectForumPost', payload),
      onRefreshForumHome: (payload) => safeForumCall('onRefreshForumHome', payload),
      onCreateForumPost: (payload) => safeForumCall('onCreateForumPost', payload),
      onReplyForum: (payload) => safeForumCall('onReplyForum', payload),
      onVoteForum: (payload) => safeForumCall('onVoteForum', payload),
      onDeleteForumPost: (payload) => safeForumCall('onDeleteForumPost', payload),
      onDeleteForumComment: (payload) => safeForumCall('onDeleteForumComment', payload),
      onToggleJoinForumCommunity: (payload) => safeForumCall('onToggleJoinForumCommunity', payload),
      onSetForumPlayerHandle: (payload) => safeForumCall('onSetForumPlayerHandle', payload),
      onOpenMediaLightbox: (payload) => openMediaLightbox(payload),
    };
    return redditSubApp.render(forumVm, forumCallbacks);
  }

  function scroller(key, cls, ...kids) {
    const el = h('div', { class: `st-cp-scroll${cls ? ` ${cls}` : ''}`, 'data-cp-scroll-key': key }, ...kids);
    el.addEventListener('scroll', () => { ui.scroll[key] = el.scrollTop; }, { passive: true });
    return el;
  }

  function closeBtn() {
    return h('button', {
      type: 'button',
      class: 'st-cp-iconbtn st-cp-btn--close',
      'aria-label': '收起手机',
      title: '收起手机',
      'data-cp-focus': 'close',
      onclick: () => setOpen(false),
    }, icon('close'));
  }

  function bannerEls(includeWeiboError) {
    const out = [];
    if (vm.statusBanner) {
      out.push(h('div', { class: `st-cp-banner st-cp-banner--${vm.statusBanner.kind}`, role: vm.statusBanner.kind === 'error' ? 'alert' : 'status' },
        h('span', { class: 'st-cp-banner__dot', 'aria-hidden': 'true' }),
        h('span', { class: 'st-cp-banner__text', text: vm.statusBanner.text })));
    }
    if (includeWeiboError && vm.weibo.lastError) {
      out.push(h('div', { class: 'st-cp-banner st-cp-banner--error', role: 'alert' },
        h('span', { class: 'st-cp-banner__dot', 'aria-hidden': 'true' }),
        h('span', { class: 'st-cp-banner__text', text: `上一轮刷帖没成功：${vm.weibo.lastError}` }),
        h('button', {
          type: 'button',
          class: 'st-cp-banner__action',
          disabled: vm.isGenerating || ui.pending.refresh ? true : null,
          onmousedown: (e) => e.preventDefault(),
          onclick: () => refreshSquare(),
        }, '重试')));
    }
    return out;
  }

  /* ---------------------------- 桌面 ---------------------------- */
  function nativeIconImg(key) {
    const src = NATIVE_APP_ICONS && NATIVE_APP_ICONS[key];
    if (!src) return null;
    return h('img', {
      class: `st-cp-native-icon st-cp-native-icon--${key}`,
      src,
      alt: '',
      draggable: 'false',
      'aria-hidden': 'true',
    });
  }

  function appIcon(opts) {
    const badge = opts.badge > 0 ? h('span', { class: 'st-cp-appicon__badge', text: opts.badge > 99 ? '99+' : String(opts.badge) }) : null;
    const hasImg = opts.hasImg === true;
    return h('button', {
      type: 'button',
      class: `st-cp-appicon${opts.placeholder ? ' st-cp-appicon--placeholder' : ''}`,
      'aria-label': opts.aria || opts.label,
      title: opts.label,
      'data-cp-focus': `app:${opts.key}`,
      onclick: opts.onClick,
    },
    h('span', { class: `st-cp-appicon__tile st-cp-appicon__tile--${opts.key}${hasImg ? ' st-cp-appicon__tile--has-img' : ''}` }, opts.glyph),
    opts.placeholder ? h('span', { class: 'st-cp-appicon__dot', 'aria-hidden': 'true' }) : null,
    badge,
    h('span', { class: 'st-cp-appicon__label', text: opts.label }));
  }
  function placeholderTap() { notifyIsland('预留应用 · 后续版本解锁', 'info'); }

  function dockIcon(key, label, glyph, onClick, badge, hasImg) {
    const n = num(badge) || 0;
    return h('button', {
      type: 'button',
      class: `st-cp-dock__btn st-cp-dock__btn--${key}`,
      'aria-label': n > 0 ? `${label}，${n} 条未读` : label,
      title: label,
      'data-cp-focus': `dock:${key}`,
      onclick: onClick,
    },
    h('span', { class: `st-cp-dock__tile st-cp-dock__tile--${key}${hasImg ? ' st-cp-dock__tile--has-img' : ''}` }, glyph),
    n > 0 ? h('span', { class: 'st-cp-dock__badge', text: n > 99 ? '99+' : String(n) }) : null);
  }

  const SHOW_CALENDAR_WIDGET = false;

  function buildCalendarWidget() {
    const d = new Date();
    const acc = activeAccount();
    let line1 = '今日通告';
    let line2 = '正常营业';
    const has = (id) => vm.desktop.installedApps.includes(id);
    const unreadParts = [];
    if (has('weibo') && vm.weibo.unreadCount > 0) unreadParts.push(`微博 ${vm.weibo.unreadCount}`);
    if (has('wechat') && vm.wechat.unreadCount > 0) unreadParts.push(`微信 ${vm.wechat.unreadCount}`);
    if (vm.imessage.unreadCount > 0) unreadParts.push(`信息 ${vm.imessage.unreadCount}`);
    if (has('facebook') && vm.facebook.unreadCount > 0) unreadParts.push(`FB ${vm.facebook.unreadCount}`);
    if (has('forum') && vm.forum.unreadCount > 0) unreadParts.push(`Reddit ${vm.forum.unreadCount}`);
    if (has('live') && vm.live.unreadCount > 0) unreadParts.push(`TikTok ${vm.live.unreadCount}`);
    if (has('x') && vm.x.unreadCount > 0) unreadParts.push(`X ${vm.x.unreadCount}`);
    if (vm.contacts.unreadCount > 0) unreadParts.push(`通讯录 ${vm.contacts.unreadCount}`);
    if (vm.isGenerating) { line1 = '小手机'; line2 = vm.generatingLabel || '内容更新中…'; }
    else if (unreadParts.length > 1) { line1 = '未读提醒'; line2 = unreadParts.slice(0, 2).join(' · '); }
    else if (unreadParts.length === 1) { line1 = '新消息提醒'; line2 = `${unreadParts[0]} 条未读`; }
    else if (vm.weibo.activeAccount === 'alt') { line1 = '小号潜水中'; line2 = accountName(acc); }
    return h('div', { class: 'st-cp-widgetbox' },
      h('button', {
        type: 'button',
        class: 'st-cp-wcal',
        'aria-label': `日历，${d.getMonth() + 1}月${d.getDate()}日 星期${WEEKDAYS[d.getDay()]}，${line1}${line2}`,
        'data-cp-focus': 'widget-cal',
        onclick: () => notifyIsland('日历 · 后续版本解锁', 'info'),
      },
      h('span', { class: 'st-cp-wcal__weekday', text: `星期${WEEKDAYS[d.getDay()]}` }),
      h('span', { class: 'st-cp-wcal__day', text: String(d.getDate()) }),
      h('span', { class: 'st-cp-wcal__event' },
        h('span', { class: 'st-cp-wcal__bar', 'aria-hidden': 'true' }),
        h('span', { class: 'st-cp-wcal__eventtext' },
          h('span', { class: 'st-cp-wcal__l1', text: line1 }),
          h('span', { class: 'st-cp-wcal__l2', text: line2 })))),
      h('span', { class: 'st-cp-widgetbox__caption', text: '日历' }));
  }

  function buildHotWidget() {
    const hot = vm.weibo.hotSearches.slice(0, 3);
    const body = hot.length
      ? h('ol', { class: 'st-cp-whot__list' }, hot.map((x) => h('li', null,
        h('button', {
          type: 'button',
          class: 'st-cp-whot__item',
          'data-cp-focus': `whot:${x.tag}`,
          'aria-label': `热搜第 ${x.rank} 名：${stripTag(x.tag)}`,
          onclick: () => setTopicFilter(x.tag),
        },
        h('span', { class: `st-cp-rank st-cp-rank--${x.rank <= 3 ? `top${x.rank}` : 'n'}`, text: String(x.rank) }),
        h('span', { class: 'st-cp-whot__tag', text: stripTag(x.tag) }),
        x.badge ? h('span', { class: `st-cp-hotbadge st-cp-hotbadge--${hotBadgeKey(x.badge)}`, text: x.badge }) : null))))
      : h('button', {
        type: 'button',
        class: 'st-cp-whot__empty',
        'data-cp-focus': 'whot-empty',
        onclick: () => openWeibo('hot'),
      }, vm.isGenerating ? '热搜加载中…' : '热搜还空着，点我去刷新');
    return h('div', { class: 'st-cp-widgetbox' },
      h('div', { class: 'st-cp-whot' },
        h('button', {
          type: 'button',
          class: 'st-cp-whot__head',
          'aria-label': '打开微博热搜榜',
          'data-cp-focus': 'whot-head',
          onclick: () => openWeibo('hot'),
        },
        h('span', { class: 'st-cp-whot__logo', 'aria-hidden': 'true' }, icon('flame')),
        h('span', { class: 'st-cp-whot__title', text: '热搜' }),
        h('span', { class: `st-cp-whot__live${vm.isGenerating ? ' is-busy' : ''}`, text: vm.isGenerating ? '更新中' : '实时' })),
        body),
      h('span', { class: 'st-cp-widgetbox__caption', text: '微博' }));
  }

  function buildXTrendWidget() {
    const trends = arr(vm.x && vm.x.trends).slice(0, 3);
    const shortPosts = (raw) => {
      const s = str(raw).replace(/\s*posts?\s*$/i, '').trim();
      return s.length > 7 ? '' : s;
    };
    const body = trends.length
      ? h('ol', { class: 'st-cp-whot__list' }, trends.map((t, idx) => {
        const heat = shortPosts(t.posts);
        return h('li', null,
          h('button', {
            type: 'button',
            class: 'st-cp-whot__item',
            'data-cp-focus': `wxtrend:${idx}`,
            'aria-label': `世界趋势第 ${idx + 1} 名：${str(t.topic || t.title)}`,
            onclick: () => switchScreen('x'),
          },
          h('span', { class: `st-cp-rank st-cp-rank--${idx < 3 ? `top${idx + 1}` : 'n'}`, text: String(idx + 1) }),
          h('span', { class: 'st-cp-whot__tag', text: str(t.topic || t.title || '热门趋势') }),
          heat ? h('span', { class: 'st-cp-whot__meta', text: heat }) : null));
      }))
      : h('button', {
        type: 'button',
        class: 'st-cp-whot__empty',
        'data-cp-focus': 'wxtrend-empty',
        onclick: () => switchScreen('x'),
      }, '打开 X 刷一波世界趋势');
    return h('div', { class: 'st-cp-widgetbox' },
      h('div', { class: 'st-cp-whot st-cp-wxtrend' },
        h('button', {
          type: 'button',
          class: 'st-cp-whot__head',
          'aria-label': '打开 X 趋势',
          'data-cp-focus': 'wxtrend-head',
          onclick: () => switchScreen('x'),
        },
        h('span', { class: 'st-cp-whot__logo st-cp-whot__logo--x', 'aria-hidden': 'true' }, icon('xlogo')),
        h('span', { class: 'st-cp-whot__title', text: '趋势' }),
        h('span', { class: 'st-cp-whot__live st-cp-whot__live--x', text: '世趋' })),
        body),
      h('span', { class: 'st-cp-widgetbox__caption', text: 'X' }));
  }

  function buildAiWidget() {
    const brand = vm.desktop.aiBrand === 'gemini' ? 'gemini' : 'chatgpt';
    const label = brand === 'gemini' ? 'Gemini' : 'ChatGPT';
    const aiInstalled = vm.desktop.installedApps.includes('ai');
    const brandImg = nativeIconImg(brand);
    const threadCount = arr(vm.ai && vm.ai.threads).length;
    const modeTag = vm.ai && vm.ai.mode === 'meta' ? '人设' : '陪聊';
    return h('div', { class: 'st-cp-widgetbox' },
      h('button', {
        type: 'button',
        class: `st-cp-wai st-cp-wai--${brand}`,
        'aria-label': aiInstalled ? `打开 ${label}` : `前往 App Store 启用 ${label}`,
        'data-cp-focus': 'widget-ai',
        onclick: () => switchScreen(aiInstalled ? 'ai' : 'appstore'),
      },
      h('span', { class: 'st-cp-wai__top' },
        h('span', { class: 'st-cp-wai__brandwrap' },
          h('span', { class: 'st-cp-wai__icon', 'aria-hidden': 'true' }, brandImg || icon('plus')),
          h('span', { class: 'st-cp-wai__brand', text: label })),
        aiInstalled ? h('span', { class: 'st-cp-wai__tag', text: modeTag }) : null),
      h('span', { class: 'st-cp-wai__prompt', text: aiInstalled ? '随时聊剧情灵感，或共创打磨专属人设' : '前往 App Store 启用你的随身 AI 助手' }),
      h('span', { class: 'st-cp-wai__pill' },
        h('span', { text: aiInstalled ? (threadCount ? `${threadCount} 段对话 · 继续聊` : '开始新对话') : '去 App Store 获取' }),
        h('span', { 'aria-hidden': 'true', text: '›' }))),
      h('span', { class: 'st-cp-widgetbox__caption', text: label }));
  }

  function buildTopRightWidget() {
    if (vm.desktop.installedApps.includes('weibo')) return buildHotWidget();
    if (vm.desktop.installedApps.includes('x')) return buildXTrendWidget();
    return buildAiWidget();
  }

  function buildHome() {
    const installed = vm.desktop.installedApps;
    const aiBrand = vm.desktop.aiBrand === 'gemini' ? 'gemini' : 'chatgpt';
    const aiLabel = aiBrand === 'gemini' ? 'Gemini' : 'ChatGPT';
    const unread = vm.weibo.unreadCount;
    const wechatUnread = vm.wechat.unreadCount;
    const forumUnread = vm.forum.unreadCount;
    const fbUnread = vm.facebook.unreadCount;
    const liveUnread = vm.live.unreadCount;
    const xUnread = vm.x.unreadCount;
    const contactsUnread = vm.contacts.unreadCount;

    const weiboImg = nativeIconImg('weibo');
    const wechatImg = nativeIconImg('wechat');
    const forumImg = nativeIconImg('forum');
    const fbImg = nativeIconImg('facebook');
    const liveImg = nativeIconImg('live');
    const xImg = nativeIconImg('x');
    const aiImg = nativeIconImg(aiBrand);
    const notesImg = nativeIconImg('notes');
    const cameraImg = nativeIconImg('camera');
    const walletImg = nativeIconImg('wallet');
    const appstoreImg = nativeIconImg('appstore');
    const msgImg = nativeIconImg('messages');
    const contactsImg = nativeIconImg('contacts');
    const photosImg = nativeIconImg('photos');
    const settingsImg = nativeIconImg('settings');

    const toggleableDefs = {
      weibo: () => appIcon({ key: 'weibo', label: '微博', glyph: weiboImg || h('span', { class: 'st-cp-glyph', text: '微' }), hasImg: !!weiboImg, badge: unread, aria: unread ? `微博，${unread} 条新动态` : '微博', onClick: () => openWeibo(ui.weiboTab) }),
      wechat: () => appIcon({ key: 'wechat', label: '微信', glyph: wechatImg || icon('wechatlogo', 'st-cp-glyph-icon'), hasImg: !!wechatImg, badge: wechatUnread, aria: wechatUnread ? `微信，${wechatUnread} 条新朋友圈` : '微信', onClick: () => switchScreen('wechat') }),
      forum: () => appIcon({ key: 'forum', label: 'Reddit', glyph: forumImg || icon('forum', 'st-cp-glyph-icon'), hasImg: !!forumImg, badge: forumUnread, aria: forumUnread ? `Reddit，${forumUnread} 条新帖` : 'Reddit', onClick: () => switchScreen('forum') }),
      facebook: () => appIcon({ key: 'facebook', label: 'Facebook', glyph: fbImg || icon('fblogo', 'st-cp-glyph-icon'), hasImg: !!fbImg, badge: fbUnread, aria: fbUnread ? `Facebook，${fbUnread} 条未读通知` : 'Facebook', onClick: () => switchScreen('facebook') }),
      live: () => appIcon({ key: 'live', label: 'TikTok', glyph: liveImg || icon('livecam', 'st-cp-glyph-icon'), hasImg: !!liveImg, badge: liveUnread, aria: liveUnread ? `TikTok，${liveUnread} 条高能动态` : 'TikTok', onClick: () => switchScreen('live') }),
      x: () => appIcon({ key: 'x', label: 'X', glyph: xImg || icon('xlogo', 'st-cp-glyph-icon'), hasImg: !!xImg, badge: xUnread, aria: xUnread ? `X，${xUnread} 条新通知` : 'X', onClick: () => switchScreen('x') }),
      ai: () => appIcon({ key: 'ai', label: aiLabel, glyph: aiImg || h('span', { class: 'st-cp-glyph', text: 'AI' }), hasImg: !!aiImg, badge: 0, aria: `${aiLabel} AI 助手`, onClick: () => switchScreen('ai') }),
    };

    const gridIcons = [];
    for (const id of TOGGLEABLE_APPS) {
      if (installed.includes(id) && toggleableDefs[id]) gridIcons.push(toggleableDefs[id]());
    }
    const notesUnarchived = vm.notesDeltaReport ? vm.notesDeltaReport.totalUnarchivedCount : 0;
    const notesQueued = arr(vm.notes && vm.notes.items).filter((it) => it && it.status === 'queued').length;
    const notesBadge = notesUnarchived > 0 ? notesUnarchived : notesQueued;
    gridIcons.push(
      appIcon({
        key: 'notes',
        label: '备忘录',
        glyph: notesImg || h('span', { class: 'st-cp-glyph', text: '记' }),
        hasImg: !!notesImg,
        badge: notesBadge,
        aria: notesUnarchived > 0
          ? `备忘录，${notesUnarchived} 条待总结动态`
          : (notesQueued > 0 ? `备忘录，${notesQueued} 条待带入正戏` : '备忘录'),
        onClick: () => switchScreen('notes'),
      }),
      appIcon({
        key: 'camera',
        label: '相机',
        glyph: cameraImg || icon('camera', 'st-cp-glyph-icon'),
        hasImg: !!cameraImg,
        badge: 0,
        aria: '相机 · 全员头像工坊与生图设置',
        onClick: () => switchScreen('camera'),
      }),
      appIcon({ key: 'wallet', label: '钱包', glyph: walletImg || icon('wallet', 'st-cp-glyph-icon'), hasImg: !!walletImg, badge: 0, aria: '钱包 · API 与算力中心', onClick: () => switchScreen('wallet') }),
      appIcon({ key: 'appstore', label: 'App Store', glyph: appstoreImg || h('span', { class: 'st-cp-glyph', text: 'A' }), hasImg: !!appstoreImg, badge: 0, aria: 'App Store · 管理桌面应用', onClick: () => switchScreen('appstore') }),
    );

    const grid = SHOW_CALENDAR_WIDGET
      ? h('div', { class: 'st-cp-appgrid' }, gridIcons)
      : h('div', { class: 'st-cp-appgrid st-cp-appgrid--with-widget' }, buildTopRightWidget(), gridIcons);

    const dock = h('nav', { class: 'st-cp-dock', 'aria-label': '程序坞' },
      dockIcon('msg', '信息', msgImg || icon('bubble'), () => switchScreen('imessage'), vm.imessage.unreadCount, !!msgImg),
      dockIcon('contacts', '通讯录', contactsImg || icon('contactsbook'), () => switchScreen('contacts'), contactsUnread, !!contactsImg),
      dockIcon('photos', '相册', photosImg || icon('flower'), () => switchScreen('photos'), 0, !!photosImg),
      dockIcon('settings', '设置', settingsImg || icon('gear'), () => switchScreen('settings'), 0, !!settingsImg));

    return h('div', { class: 'st-cp-app st-cp-home' },
      scroller('home', 'st-cp-home__scroll',
        h('div', { class: 'st-cp-home__bar' }, closeBtn()),
        bannerEls(false),
        SHOW_CALENDAR_WIDGET ? h('div', { class: 'st-cp-widgets' }, buildCalendarWidget(), buildTopRightWidget()) : null,
        grid),
      h('div', { class: 'st-cp-pagedots', 'aria-hidden': 'true' },
        h('span', { class: 'st-cp-pagedots__dot is-active' }),
        h('span', { class: 'st-cp-pagedots__dot' })),
      dock);
  }
  function hotBadgeKey(b) { return { 爆: 'bao', 沸: 'fei', 热: 're', 新: 'xin' }[b] || 'none'; }

  /* ---------------------------- 微博 ---------------------------- */
  function fillTicker(btn, item, animate) {
    btn.replaceChildren();
    if (!item) {
      btn.appendChild(h('span', { class: 'st-cp-ticker__label' }, icon('flame')));
      btn.appendChild(h('span', { class: 'st-cp-ticker__text', text: '大家都在搜：点右上角刷新热搜榜' }));
      btn.setAttribute('aria-label', '热搜榜为空，点击刷新');
      return;
    }
    const inner = h('span', { class: `st-cp-ticker__inner${animate ? ' is-rolling' : ''}` },
      h('span', { class: `st-cp-rank st-cp-rank--${item.rank <= 3 ? `top${item.rank}` : 'n'}`, text: String(item.rank) }),
      h('span', { class: 'st-cp-ticker__text', text: stripTag(item.tag) }),
      item.badge ? h('span', { class: `st-cp-hotbadge st-cp-hotbadge--${hotBadgeKey(item.badge)}`, text: item.badge }) : null,
      item.heat ? h('span', { class: 'st-cp-ticker__heat', text: item.heat }) : null);
    btn.appendChild(h('span', { class: 'st-cp-ticker__label' }, icon('flame')));
    btn.appendChild(inner);
    btn.setAttribute('aria-label', `热搜第 ${item.rank} 名：${stripTag(item.tag)}，点击查看`);
    btn.setAttribute('data-cp-tag', item.tag);
  }

  function attachCustomAvatarImg(el, url) {
    const clean = sanitizeCustomMediaUrl(url, { maxDataLen: 4000000 });
    if (!clean || !el) return el;
    const img = h('img', {
      class: 'st-cp-custom-avatar-img',
      src: clean,
      alt: '',
      draggable: 'false',
    });
    img.addEventListener('error', () => {
      if (typeof img.remove === 'function') img.remove();
    });
    el.appendChild(img);
    return el;
  }

  function saveAppearancePatch(patch, toastText = '', toastKind = 'success') {
    const p = isObj(patch) ? patch : {};
    if (p.wallpaper !== undefined) {
      vm.prefs.wallpaper = sanitizeCustomMediaUrl(p.wallpaper, { maxDataLen: 420000 });
    }
    if (p.wallpaperTextMode !== undefined) {
      vm.prefs.wallpaperTextMode = oneOf(p.wallpaperTextMode, ['auto', 'light', 'dark'], 'auto');
    }
    if (p.wallpaperAutoTone !== undefined) {
      vm.prefs.wallpaperAutoTone = oneOf(p.wallpaperAutoTone, ['light', 'dark'], 'light');
    }
    if (p.clearAllAvatars === true) {
      vm.prefs.customAvatars = {};
      if (p.clearShadowedChatAvatar) {
        vm.prefs.chatAvatars = {};
        if (isObj(vm.avatars)) vm.avatars = {};
      }
    } else if (isObj(p.avatarPatch)) {
      const nextMap = { ...(vm.prefs.customAvatars || {}) };
      const nextChatMap = p.clearShadowedChatAvatar && isObj(vm.prefs.chatAvatars)
        ? { ...vm.prefs.chatAvatars }
        : null;
      for (const [rk, rv] of Object.entries(p.avatarPatch)) {
        const ck = normalizeCustomAvatarKey(rk);
        if (!ck) continue;
        const cv = sanitizeCustomMediaUrl(rv, { maxDataLen: 4000000 });
        if (cv) {
          nextMap[ck] = cv;
        } else {
          delete nextMap[ck];
        }
        if (nextChatMap && nextChatMap[ck]) {
          delete nextChatMap[ck];
          if (isObj(vm.avatars)) delete vm.avatars[ck];
        }
      }
      vm.prefs.customAvatars = nextMap;
      if (nextChatMap) vm.prefs.chatAvatars = nextChatMap;
    }
    emit('onSaveAppearancePrefs', p);
    if (toastText) notifyIsland(toastText, toastKind);
    paint(true);
  }

  function compressAvatarFileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file || typeof FileReader === 'undefined') {
        reject(new Error('当前环境不支持读取本地图片'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取头像图片失败'));
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        if (!win || typeof win.Image !== 'function' || !doc) {
          const clean = sanitizeCustomMediaUrl(rawDataUrl, { maxDataLen: 4000000 });
          if (clean) resolve(clean);
          else reject(new Error('头像体积过大，请换一张小一点的图片'));
          return;
        }
        const img = new win.Image();
        img.onerror = () => reject(new Error('头像图片解码失败'));
        img.onload = () => {
          try {
            const maxSide = 512;
            const maxEncodedLen = 380000;
            const w = Math.max(1, img.naturalWidth || img.width || maxSide);
            const hgt = Math.max(1, img.naturalHeight || img.height || maxSide);
            const crop = Math.min(w, hgt);
            const side = Math.max(1, Math.min(maxSide, crop));
            const sx = Math.max(0, Math.round((w - crop) / 2));
            const sy = Math.max(0, Math.round((hgt - crop) / 2));
            const canvas = doc.createElement('canvas');
            canvas.width = side;
            canvas.height = side;
            const ctx = canvas.getContext && canvas.getContext('2d');
            if (!ctx) {
              const fallback = sanitizeCustomMediaUrl(rawDataUrl, { maxDataLen: 4000000 });
              if (fallback) resolve(fallback);
              else reject(new Error('浏览器无法处理头像画布'));
              return;
            }

            // Progressive 2x halving downsampler avoids single-pass box-filter aliasing
            // when shrinking 1024px–4096px illustrations/screenshots down to 512x512.
            const drawSquareCropHighQuality = (destCtx) => {
              destCtx.imageSmoothingEnabled = true;
              destCtx.imageSmoothingQuality = 'high';
              if (crop <= side * 1.75) {
                destCtx.drawImage(img, sx, sy, crop, crop, 0, 0, side, side);
                return;
              }
              let curSide = Math.max(side, Math.round(crop * 0.5));
              let stepCanvas = doc.createElement('canvas');
              stepCanvas.width = curSide;
              stepCanvas.height = curSide;
              let stepCtx = stepCanvas.getContext && stepCanvas.getContext('2d');
              if (!stepCtx) {
                destCtx.drawImage(img, sx, sy, crop, crop, 0, 0, side, side);
                return;
              }
              stepCtx.imageSmoothingEnabled = true;
              stepCtx.imageSmoothingQuality = 'high';
              stepCtx.drawImage(img, sx, sy, crop, crop, 0, 0, curSide, curSide);
              while (curSide > side * 1.75) {
                const nextSide = Math.max(side, Math.round(curSide * 0.5));
                const nextCanvas = doc.createElement('canvas');
                nextCanvas.width = nextSide;
                nextCanvas.height = nextSide;
                const nextCtx = nextCanvas.getContext && nextCanvas.getContext('2d');
                if (!nextCtx) break;
                nextCtx.imageSmoothingEnabled = true;
                nextCtx.imageSmoothingQuality = 'high';
                nextCtx.drawImage(stepCanvas, 0, 0, curSide, curSide, 0, 0, nextSide, nextSide);
                stepCanvas = nextCanvas;
                stepCtx = nextCtx;
                curSide = nextSide;
              }
              destCtx.drawImage(stepCanvas, 0, 0, curSide, curSide, 0, 0, side, side);
            };

            let out = '';
            try {
              ctx.clearRect(0, 0, side, side);
              drawSquareCropHighQuality(ctx);
              for (const q of [0.92, 0.86, 0.78]) {
                const webp = canvas.toDataURL('image/webp', q);
                if (typeof webp === 'string' && webp.startsWith('data:image/webp') && webp.length <= maxEncodedLen) {
                  out = webp;
                  break;
                }
              }
            } catch (_) { /* fallback to jpeg */ }
            if (!out) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, side, side);
              drawSquareCropHighQuality(ctx);
              for (const q of [0.92, 0.84, 0.74, 0.62]) {
                out = canvas.toDataURL('image/jpeg', q);
                if (out.length <= maxEncodedLen) break;
              }
            }
            const clean = sanitizeCustomMediaUrl(out, { maxDataLen: 4000000 });
            if (clean) resolve(clean);
            else reject(new Error('压缩后头像仍过大，请换一张图片'));
          } catch (err) {
            reject(err);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function compressWallpaperFileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file || typeof FileReader === 'undefined') {
        reject(new Error('当前环境不支持读取本地图片'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取壁纸图片失败'));
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        if (!win || typeof win.Image !== 'function' || !doc) {
          const clean = sanitizeCustomMediaUrl(rawDataUrl, { maxDataLen: 420000 });
          if (clean) resolve({ dataUrl: clean, autoTone: 'light' });
          else reject(new Error('壁纸体积过大，请换一张图片'));
          return;
        }
        const img = new win.Image();
        img.onerror = () => reject(new Error('壁纸图片解码失败'));
        img.onload = () => {
          try {
            const maxW = 440;
            const maxH = 880;
            const w = Math.max(1, img.naturalWidth || img.width || maxW);
            const hgt = Math.max(1, img.naturalHeight || img.height || maxH);
            const scale = Math.min(1, maxW / w, maxH / hgt);
            const cw = Math.max(1, Math.round(w * scale));
            const ch = Math.max(1, Math.round(hgt * scale));
            const canvas = doc.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext && canvas.getContext('2d');
            if (!ctx) {
              const fallback = sanitizeCustomMediaUrl(rawDataUrl, { maxDataLen: 420000 });
              if (fallback) resolve({ dataUrl: fallback, autoTone: 'light' });
              else reject(new Error('浏览器无法处理壁纸画布'));
              return;
            }
            ctx.drawImage(img, 0, 0, cw, ch);
            let autoTone = 'light';
            try {
              const sample = ctx.getImageData(0, 0, cw, ch).data;
              let lumaSum = 0;
              let count = 0;
              const step = Math.max(4, Math.floor(sample.length / 4 / 800) * 4);
              for (let i = 0; i < sample.length; i += step) {
                lumaSum += 0.299 * sample[i] + 0.587 * sample[i + 1] + 0.114 * sample[i + 2];
                count += 1;
              }
              const avgLuma = count > 0 ? lumaSum / count : 90;
              autoTone = avgLuma > 168 ? 'dark' : 'light';
            } catch (_) {
              autoTone = 'light';
            }
            let out = '';
            for (const q of [0.82, 0.68, 0.54, 0.42]) {
              out = canvas.toDataURL('image/jpeg', q);
              if (out.length <= 400000) break;
            }
            const clean = sanitizeCustomMediaUrl(out, { maxDataLen: 420000 });
            if (clean) resolve({ dataUrl: clean, autoTone });
            else reject(new Error('压缩后壁纸仍过大，请换一张图片'));
          } catch (err) {
            reject(err);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  let sharedAvatarInput = null;
  let pendingAvatarTarget = null;
  function ensureSharedAvatarInput() {
    if (sharedAvatarInput && sharedAvatarInput.ownerDocument === doc) return sharedAvatarInput;
    const inp = h('input', {
      type: 'file',
      accept: 'image/*',
      class: 'st-cp-sr-only',
      tabindex: '-1',
    });
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0];
      const target = pendingAvatarTarget;
      inp.value = '';
      if (!f || !target) return;
      try {
        const dataUrl = await compressAvatarFileToDataUrl(f);
        saveAppearancePatch(
          { avatarPatch: { [target.targetKey]: dataUrl }, clearShadowedChatAvatar: true },
          `已更新「${target.label || '头像'}」的自定义头像`,
          'success'
        );
      } catch (err) {
        notifyIsland(errText(err, '上传头像失败'), 'error');
      }
    });
    sharedAvatarInput = inp;
    return inp;
  }

  function openAvatarFilePicker(rawTarget = {}) {
    const t = isObj(rawTarget) ? rawTarget : {};
    const targetKey = normalizeCustomAvatarKey(t.targetKey || (t.isSelf ? '__self__' : buildPersonAvatarKey(t.label || t.name || '')));
    if (!targetKey) return;
    const label = str(t.label || t.name || (targetKey === '__self__' ? '我' : targetKey.replace(/^(?:name|handle):/, ''))).trim() || '头像';
    pendingAvatarTarget = { targetKey, label };
    const inp = ensureSharedAvatarInput();
    const hostEl = refs.shell || refs.root;
    if (hostEl && !hostEl.contains(inp)) hostEl.appendChild(inp);
    inp.click();
  }

  let sharedWallpaperInput = null;
  function openWallpaperFilePicker() {
    if (!sharedWallpaperInput || sharedWallpaperInput.ownerDocument !== doc) {
      const inp = h('input', {
        type: 'file',
        accept: 'image/*',
        class: 'st-cp-sr-only',
        tabindex: '-1',
      });
      inp.addEventListener('change', async () => {
        const f = inp.files && inp.files[0];
        inp.value = '';
        if (!f) return;
        try {
          const { dataUrl, autoTone } = await compressWallpaperFileToDataUrl(f);
          saveAppearancePatch(
            { wallpaper: dataUrl, wallpaperAutoTone: autoTone },
            '主屏壁纸已更换',
            'success'
          );
        } catch (err) {
          notifyIsland(errText(err, '上传主屏壁纸失败'), 'error');
        }
      });
      sharedWallpaperInput = inp;
    }
    const hostEl = refs.shell || refs.root;
    if (hostEl && !hostEl.contains(sharedWallpaperInput)) {
      hostEl.appendChild(sharedWallpaperInput);
    }
    sharedWallpaperInput.click();
  }

  function wbAvatar(name, avatarText, verifyType, sizeMod, opts = {}) {
    const isLg = sizeMod === 'lg';
    const isSelf = Boolean(opts.isSelf);
    const altScope = str(opts.altScope);
    const targetKey = altScope || (isSelf ? '__self__' : buildPersonAvatarKey(name));
    const customUrl = resolveCustomAvatarUrl(vm.prefs, { isSelf, altScope, name });
    const av = h('span', {
      class: `st-cp-avatar${isLg ? ' st-cp-avatar--lg' : ''} st-cp-avatar--c${hashIndex(name, 6)}`,
      'aria-hidden': 'true',
      text: firstChar(avatarText || name, '友'),
    });
    attachCustomAvatarImg(av, customUrl);
    const vNode = verifyIcon(verifyType);
    const camNode = opts.showCamBadge
      ? h('span', { class: 'st-cp-avatar-cam-badge', 'aria-hidden': 'true' }, icon('photo'))
      : null;
    const wrap = h('span', {
      class: `st-cp-wb-avatarwrap${isLg ? ' st-cp-wb-avatarwrap--lg' : ''} st-cp-avatar-uploadable`,
      role: 'button',
      tabindex: '0',
      title: `点击上传「${name || '我'}」的头像`,
      'aria-label': `上传 ${name || '我'} 的头像`,
      onclick: (e) => {
        e.stopPropagation();
        openAvatarFilePicker({ targetKey, label: name || '我' });
      },
    }, av, vNode, camNode);
    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        openAvatarFilePicker({ targetKey, label: name || '我' });
      }
    });
    return wrap;
  }

  function buildWeibo() {
    const wb = vm.weibo;
    const acc = activeAccount();
    if (!WEIBO_TABS.includes(ui.weiboTab)) ui.weiboTab = 'feed';
    const tab = ui.weiboTab;
    const visitor = ui.weiboVisitor;
    const isMutualTab = !visitor && tab === 'mutual';
    const busy = vm.isGenerating || ui.pending.refresh || (isMutualTab && ui.pending.sync);
    const canGoBackInWeibo = Boolean(visitor || ui.weiboNavStack.length > 0);
    const nextAcctMode = wb.activeAccount === 'main' ? 'alt' : 'main';
    const acctShort = wb.activeAccount === 'alt' ? '小号' : '大号';

    const centerNav = visitor
      ? h('div', { class: 'st-cp-wb-header__center' },
        h('span', { class: 'st-cp-wb-header__pagetitle', text: `${visitor.name} 的主页` }))
      : (tab === 'feed' || tab === 'following' || tab === 'hot')
        ? h('div', { class: 'st-cp-wb-header__center', role: 'tablist', 'aria-label': '广场、关注与热搜切换' },
          [['feed', '广场'], ['following', '关注'], ['hot', '热搜']].map(([k, label]) => h('button', {
            type: 'button',
            role: 'tab',
            class: `st-cp-wb-toptab${tab === k ? ' is-active' : ''}`,
            'aria-selected': tab === k ? 'true' : 'false',
            'data-cp-focus': `top-tab:${k}`,
            onclick: () => { if (ui.weiboTab !== k) { ui.activeReplyPostId = ''; ui.weiboTab = k; paint(true); } },
          }, label)))
        : h('div', { class: 'st-cp-wb-header__center' },
          h('span', { class: 'st-cp-wb-header__pagetitle', text: tab === 'mutual' ? '互关人脉' : '我的主页' }));

    const header = h('header', { class: 'st-cp-wb-header' },
      h('div', { class: 'st-cp-wb-header__left' },
        h('button', {
          type: 'button',
          class: 'st-cp-iconbtn st-cp-btn--home',
          'aria-label': canGoBackInWeibo ? '返回上一页' : '返回桌面',
          title: canGoBackInWeibo ? '返回上一页' : '返回桌面',
          'data-cp-focus': 'wb-home',
          onclick: () => weiboBackOrHome(),
        }, icon('back')),
        h('button', {
          type: 'button',
          class: `st-cp-wb-acctpill${wb.activeAccount === 'alt' ? ' st-cp-wb-acctpill--alt' : ''}`,
          'aria-label': `当前${acctShort}（${accountName(acc)}），点击切换到${wb.activeAccount === 'main' ? '小号' : '大号'}`,
          title: `当前${acctShort}：${accountName(acc)}（点此切换大小号）`,
          'data-cp-focus': `acct:${nextAcctMode}`,
          onclick: () => switchAccount(nextAcctMode),
        },
        (() => {
          const pillDot = h('span', { class: 'st-cp-wb-acctpill__dot', 'aria-hidden': 'true', text: firstChar(accountName(acc), wb.activeAccount === 'alt' ? '小' : '大') });
          attachCustomAvatarImg(pillDot, resolveCustomAvatarUrl(vm.prefs, { isSelf: true, altScope: wb.activeAccount === 'alt' ? '__weibo_alt__' : '' }));
          return pillDot;
        })(),
        h('span', { text: acctShort }),
        h('span', { class: 'st-cp-wb-acctpill__caret', 'aria-hidden': 'true', text: '▾' }))),
      centerNav,
      h('div', { class: 'st-cp-wb-header__actions' },
        h('button', {
          type: 'button',
          class: `st-cp-iconbtn${busy ? ' is-spinning' : ''}`,
          'aria-label': isMutualTab
            ? '同步人脉'
            : (visitor ? `刷新 ${visitor.name} 相关动态` : (ui.topicFilter ? `刷新话题 ${ui.topicFilter}` : '刷新广场')),
          title: isMutualTab ? '同步人脉' : '刷新',
          'data-cp-focus': 'wb-refresh',
          disabled: busy ? true : null,
          onmousedown: (e) => e.preventDefault(),
          onclick: () => (isMutualTab ? syncContacts() : refreshSquare()),
        }, icon('refresh')),
        closeBtn()),
      busy ? h('div', { class: 'st-cp-progress', role: 'progressbar', 'aria-label': vm.generatingLabel || '正在刷新' }) : null);

    const canShowReplyDock = !ui.drafts.composerOpen
      && !ui.editingProfile
      && (Boolean(visitor) || tab === 'feed' || tab === 'following' || tab === 'me');
    const activeReplyPost = (canShowReplyDock && ui.activeReplyPostId)
      ? arr(wb.posts).find((x) => x && x.id === ui.activeReplyPostId) || null
      : null;
    if (ui.activeReplyPostId && !activeReplyPost) {
      ui.activeReplyPostId = '';
    }

    let body;
    if (visitor) { refs.ticker = null; body = buildWeiboVisitorProfile(visitor); }
    else if (tab === 'hot') { refs.ticker = null; body = buildHotTab(); }
    else if (tab === 'mutual') { refs.ticker = null; body = buildMutualTab(); }
    else if (tab === 'me') { refs.ticker = null; body = buildMeTab(); }
    else body = buildFeedTab();

    const tabBtn = (k, label, iconName) => {
      const isTabActive = !visitor && tab === k;
      return h('button', {
        type: 'button',
        role: 'tab',
        class: `st-cp-wb-tabbar__item${isTabActive ? ' is-active' : ''}`,
        'aria-selected': isTabActive ? 'true' : 'false',
        'data-cp-focus': `tab:${k}`,
        onclick: () => {
          ui.activeReplyPostId = '';
          ui.weiboVisitor = null;
          ui.weiboNavStack = [];
          ui.relationEditing = '';
          if (ui.weiboTab !== k) ui.weiboTab = k;
          paint(true);
        },
      }, icon(iconName), h('span', { text: label }));
    };

    const hasDraft = !!ui.drafts.post.trim();
    const tabbar = h('nav', { class: 'st-cp-wb-tabbar', role: 'tablist', 'aria-label': '微博底部导航' },
      tabBtn('feed', '首页', 'home'),
      tabBtn('hot', '热搜', 'flame'),
      h('button', {
        type: 'button',
        class: 'st-cp-wb-tabbar__compose',
        'aria-label': hasDraft ? '继续编辑微博草稿' : '发微博',
        title: '发微博',
        'data-cp-focus': 'composer-open',
        onclick: () => { ui.activeReplyPostId = ''; ui.drafts.composerOpen = true; ui.focusRequest = 'composer'; paint(true); },
      },
      icon('plus'),
      hasDraft ? h('span', { class: 'st-cp-wb-tabbar__draftdot', 'aria-hidden': 'true' }) : null),
      tabBtn('mutual', '互关', 'userplus'),
      tabBtn('me', '我', 'user'));

    const bottomBar = activeReplyPost ? buildWeiboReplyDock(activeReplyPost) : tabbar;
    const scrollKey = visitor ? `weibo:visitor:${visitor.name}` : `weibo:${tab}`;
    return h('div', { class: `st-cp-app st-cp-weibo${activeReplyPost ? ' is-replydock-open' : ''}` },
      header,
      scroller(scrollKey, 'st-cp-wb-scroll',
        h('div', { class: 'st-cp-wb-body' }, bannerEls(true), body)),
      bottomBar,
      ui.drafts.composerOpen ? buildComposer() : null);
  }

  function skeletonCards(n) {
    const out = [];
    for (let i = 0; i < n; i += 1) {
      out.push(h('div', { class: 'st-cp-card st-cp-post st-cp-skeleton', 'aria-hidden': 'true' },
        h('div', { class: 'st-cp-skeleton__row' }, h('span', { class: 'st-cp-skeleton__avatar' }), h('span', { class: 'st-cp-skeleton__line st-cp-skeleton__line--short' })),
        h('span', { class: 'st-cp-skeleton__line' }),
        h('span', { class: 'st-cp-skeleton__line' }),
        h('span', { class: 'st-cp-skeleton__line st-cp-skeleton__line--mid' })));
    }
    return out;
  }

  function emptyState(title, desc, actionLabel, action, disabled) {
    return h('div', { class: 'st-cp-card st-cp-empty' },
      h('div', { class: 'st-cp-empty__art', 'aria-hidden': 'true' }, icon('flame')),
      h('div', { class: 'st-cp-empty__title', text: title }),
      desc ? h('div', { class: 'st-cp-empty__desc', text: desc }) : null,
      actionLabel ? h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--primary', disabled: disabled ? true : null, onclick: action }, actionLabel) : null);
  }

  function isPostInWeiboFollowing(p) {
    const wb = vm.weibo;
    const mode = wb.activeAccount === 'alt' ? 'alt' : 'main';
    if (p.isPlayerPost && (p.accountMode || 'main') === mode) return true;
    const contacts = contactsOf(mode).filter((c) => c.relation === 'mutual' || c.relation === 'following');
    const authorNameLower = str(p.authorName).trim().toLowerCase();
    const authorHandleLower = str(p.authorHandle).trim().replace(/^@+/, '').toLowerCase();
    for (const c of contacts) {
      const cName = str(c.name).trim().toLowerCase();
      const cHandle = str(c.handle).trim().replace(/^@+/, '').toLowerCase();
      if ((cName && cName === authorNameLower) || (cHandle && (cHandle === authorHandleLower || cHandle === authorNameLower))) {
        return true;
      }
    }
    if (mode === 'main' && vm.charName && authorNameLower === str(vm.charName).trim().toLowerCase()) {
      return true;
    }
    return false;
  }

  function buildFeedTab() {
    const wb = vm.weibo;
    const onlyFollowing = ui.weiboTab === 'following';
    const busy = vm.isGenerating || ui.pending.refresh;
    const filter = ui.topicFilter;
    const person = ui.personFilter;
    const list = wb.posts.filter(
      (p) => (!onlyFollowing || isPostInWeiboFollowing(p)) && postMatchesFilter(p, filter) && postMatchesPerson(p, person)
    );
    const out = [];

    if (ui.tickerIndex >= wb.hotSearches.length) ui.tickerIndex = 0;
    const ticker = h('button', {
      type: 'button',
      class: 'st-cp-ticker',
      'data-cp-focus': 'ticker',
      onclick: () => {
        const item = wb.hotSearches[ui.tickerIndex];
        if (item) setTopicFilter(item.tag);
        else refreshSquare();
      },
    });
    fillTicker(ticker, wb.hotSearches[ui.tickerIndex], false);
    refs.ticker = ticker;
    out.push(h('div', { class: 'st-cp-wb-searchwrap' }, ticker));

    if (person) {
      out.push(h('div', { class: 'st-cp-filterbar' },
        h('span', { class: 'st-cp-filterbar__label', text: '正在看' }),
        h('span', { class: 'st-cp-filterbar__tag st-cp-filterbar__tag--person', text: `${person.name} 相关` }),
        h('button', { type: 'button', class: 'st-cp-chip st-cp-chip--accent', 'data-cp-focus': 'person-at', onclick: () => composeAt(person) }, icon('edit'), '@TA发博'),
        h('button', { type: 'button', class: 'st-cp-chip', 'aria-label': '清除人物筛选', 'data-cp-focus': 'person-clear', onclick: () => { ui.personFilter = null; paint(true); } }, '全部', icon('close'))));
    }

    if (filter) {
      out.push(h('div', { class: 'st-cp-filterbar' },
        h('span', { class: 'st-cp-filterbar__label', text: '正在围观' }),
        h('span', { class: 'st-cp-filterbar__tag', text: filter }),
        h('button', { type: 'button', class: 'st-cp-chip st-cp-chip--accent', disabled: busy ? true : null, 'data-cp-focus': 'filter-refresh', onmousedown: (e) => e.preventDefault(), onclick: () => refreshSquare() }, '刷这个话题'),
        h('button', { type: 'button', class: 'st-cp-chip', 'aria-label': '清除话题筛选', 'data-cp-focus': 'filter-clear', onclick: () => { ui.topicFilter = ''; paint(true); } }, '全部', icon('close'))));
    }

    if (wb.lastSummary && !filter && !person) {
      out.push(h('div', { class: 'st-cp-summary' },
        h('span', { class: 'st-cp-summary__label', text: '热议风向' }),
        h('span', { class: 'st-cp-summary__text', text: wb.lastSummary })));
    }

    if (!list.length) {
      if (busy) out.push(...skeletonCards(3));
      else if (person) out.push(emptyState(`还没刷到 ${person.name} 相关的微博`, '可以先 @TA 发一条，或者刷新广场看看', '@TA发博', () => composeAt(person), false));
      else if (filter) out.push(emptyState('这个话题下还很安静', '让网友们围绕这个话题刷一波吧', '按这个话题刷一波', refreshSquare, busy));
      else if (onlyFollowing) {
        const modeLabel = wb.activeAccount === 'alt' ? '小号悄悄关注的人' : '关注与互关好友';
        out.push(emptyState('关注流还没有新动态', `点下方按钮专门刷一波你${modeLabel}的最新微博`, '刷关注动态', refreshSquare, busy));
      }
      else out.push(emptyState('广场还很安静', vm.charName ? `刷新一下，看看大家都在聊 ${vm.charName} 什么` : '刷新一下，看看大家都在聊什么', '刷新广场', refreshSquare, busy));
      return out;
    }
    if (busy) out.push(h('div', { class: 'st-cp-loadingline', text: vm.generatingLabel || '新微博正在路上…' }));
    for (const p of list) out.push(buildPost(p));
    out.push(h('div', { class: 'st-cp-endline', text: '— 已经刷到底啦 —' }));
    return out;
  }

  function buildWeiboBilingualNodes(rawText, key, contentClass) {
    const parts = splitWeiboTranslation(rawText);
    if (!parts.hasTranslation) {
      return [richText(parts.original, contentClass)];
    }
    const collapsed = ui.wbCollapsedTranslations.has(key);
    const toggleBtn = h('button', {
      type: 'button',
      class: 'st-cp-wb-trans-toggle',
      text: collapsed ? '查看译文' : '收起译文',
      onclick: (e) => {
        e.stopPropagation();
        if (ui.wbCollapsedTranslations.has(key)) ui.wbCollapsedTranslations.delete(key);
        else ui.wbCollapsedTranslations.add(key);
        paint(true);
      },
    });
    const out = [richText(parts.original, contentClass), toggleBtn];
    if (!collapsed) {
      out.push(
        h('div', { class: 'st-cp-wb-trans-box' },
          richText(parts.translation, 'st-cp-wb-trans-text'))
      );
    }
    return out;
  }

  function formatWeiboPostFullShareText(p) {
    const lines = [];
    const topic = str(p.topicTag).trim();
    const wbMedia = extractWeiboMediaSegments(p.content);
    const bodyParts = splitWeiboTranslation(wbMedia.cleanText);
    const body = bodyParts.hasTranslation && bodyParts.translation
      ? `${bodyParts.original}\n[译文：${bodyParts.translation}]`
      : bodyParts.original.trim();
    if (topic && !body.includes(topic)) lines.push(topic);
    if (body) lines.push(body);
    if (wbMedia.captions.length > 0) {
      const cleanCaps = wbMedia.captions.map((cap) => {
        const cp = splitWeiboTranslation(cap);
        return cp.translation || cp.original || cap;
      });
      lines.push(`[配图：${cleanCaps.join('；')}]`);
    }
    const comments = arr(p.comments).filter((c) => c && str(c.content).trim());
    if (comments.length > 0) {
      lines.push('');
      lines.push(`【评论区 (${comments.length})】`);
      for (const c of comments) {
        const badge = str(c.badgeText).trim();
        const cp = splitWeiboTranslation(c.content);
        const cText = cp.hasTranslation && cp.translation
          ? `${cp.original}（译：${cp.translation}）`
          : cp.original.trim();
        lines.push(`• ${str(c.authorName).trim() || '网友'}${badge ? ` [${badge}]` : ''}：${cText}`);
      }
    }
    return lines.join('\n').trim() || '分享了一条微博';
  }

  function armReplyDockPointerHold() {
    replyDockPointerHold = true;
    if (timers.replyDockHold && win) {
      win.clearTimeout(timers.replyDockHold);
      timers.replyDockHold = 0;
    }
    if (win && typeof win.setTimeout === 'function') {
      timers.replyDockHold = win.setTimeout(() => {
        replyDockPointerHold = false;
        timers.replyDockHold = 0;
      }, 260);
    } else {
      replyDockPointerHold = false;
    }
  }

  function scrollWeiboReplyIntoView(postId) {
    const cleanPid = str(postId).trim();
    if (!cleanPid || !refs.screen || typeof refs.screen.querySelector !== 'function') return;
    const scrollerEl = refs.screen.querySelector('.st-cp-wb-scroll');
    if (!scrollerEl || typeof scrollerEl.querySelectorAll !== 'function') return;
    const rt = ui.drafts.commentReplyTargets[cleanPid] || null;
    let targetEl = null;
    if (rt && rt.commentId) {
      for (const node of scrollerEl.querySelectorAll('[data-wb-comment-id]')) {
        if (node.getAttribute('data-wb-comment-id') === rt.commentId &&
            (!node.getAttribute('data-wb-post-id') || node.getAttribute('data-wb-post-id') === cleanPid)) {
          targetEl = node;
          break;
        }
      }
    }
    if (!targetEl) {
      for (const node of scrollerEl.querySelectorAll('[data-wb-reply-entry]')) {
        if (node.getAttribute('data-wb-reply-entry') === cleanPid) {
          targetEl = node;
          break;
        }
      }
    }
    if (!targetEl) {
      for (const node of scrollerEl.querySelectorAll('[data-wb-post-id]')) {
        if (node.getAttribute('data-wb-post-id') === cleanPid) {
          targetEl = node;
          break;
        }
      }
    }
    if (!targetEl || typeof targetEl.getBoundingClientRect !== 'function' || typeof scrollerEl.getBoundingClientRect !== 'function') return;
    const sRect = scrollerEl.getBoundingClientRect();
    const tRect = targetEl.getBoundingClientRect();
    if (!sRect.height) return;
    const pad = 12;
    let nextTop = scrollerEl.scrollTop;
    if (tRect.height > sRect.height - pad * 2) {
      const deltaBottom = tRect.bottom - (sRect.bottom - pad);
      if (deltaBottom > 0 || tRect.top < sRect.top) {
        nextTop = scrollerEl.scrollTop + deltaBottom;
      }
    } else if (tRect.bottom > sRect.bottom - pad) {
      nextTop = scrollerEl.scrollTop + (tRect.bottom - (sRect.bottom - pad));
    } else if (tRect.top < sRect.top + pad) {
      nextTop = scrollerEl.scrollTop - ((sRect.top + pad) - tRect.top);
    }
    nextTop = Math.max(0, nextTop);
    if (Math.abs(nextTop - scrollerEl.scrollTop) > 1) {
      scrollerEl.scrollTop = nextTop;
      const sk = scrollerEl.getAttribute('data-cp-scroll-key');
      if (sk) ui.scroll[sk] = nextTop;
    }
  }

  function scheduleWeiboReplyScroll(postId) {
    const cleanPid = str(postId).trim();
    if (!cleanPid) return;
    scrollWeiboReplyIntoView(cleanPid);
    if (win && typeof win.setTimeout === 'function') {
      win.setTimeout(() => {
        if (ui.activeReplyPostId === cleanPid) scrollWeiboReplyIntoView(cleanPid);
      }, 100);
      win.setTimeout(() => {
        if (ui.activeReplyPostId === cleanPid) scrollWeiboReplyIntoView(cleanPid);
      }, 280);
    }
  }

  function activateWeiboReplyDock(postId) {
    const cleanPid = str(postId).trim();
    if (!cleanPid) return;
    replyDockFocusEpoch += 1;
    ui.expanded.add(cleanPid);
    ui.activeReplyPostId = cleanPid;
    ui.focusRequest = `reply:${cleanPid}`;
    paint(true);
    scheduleWeiboReplyScroll(cleanPid);
  }

  function setWeiboReplyTarget(postId, comment) {
    const cleanPid = str(postId).trim();
    if (!cleanPid || !comment) return;
    ui.expanded.add(cleanPid);
    const cur = ui.drafts.commentReplyTargets[cleanPid];
    if (cur && cur.commentId === comment.id) {
      delete ui.drafts.commentReplyTargets[cleanPid];
      if (ui.activeReplyPostId === cleanPid) {
        if (str(ui.drafts.comments[cleanPid]).trim()) {
          replyDockFocusEpoch += 1;
          ui.focusRequest = `reply:${cleanPid}`;
        } else {
          ui.activeReplyPostId = '';
        }
      }
      paint(true);
      return;
    }
    ui.drafts.commentReplyTargets[cleanPid] = {
      commentId: str(comment.id),
      authorName: str(comment.authorName) || '网友',
      badgeText: str(comment.badgeText),
      snippet: str(comment.content).replace(/\s+/g, ' ').trim().slice(0, 120),
    };
    replyDockFocusEpoch += 1;
    ui.activeReplyPostId = cleanPid;
    ui.focusRequest = `reply:${cleanPid}`;
    paint(true);
    scheduleWeiboReplyScroll(cleanPid);
  }

  function clearWeiboReplyTarget(postId, focusInput = true) {
    const cleanPid = str(postId).trim();
    if (!cleanPid || !ui.drafts.commentReplyTargets[cleanPid]) return;
    delete ui.drafts.commentReplyTargets[cleanPid];
    if (focusInput) {
      replyDockFocusEpoch += 1;
      ui.activeReplyPostId = cleanPid;
      ui.focusRequest = `reply:${cleanPid}`;
    }
    paint(true);
  }

  function removeWeiboPost(postId) {
    const cleanId = str(postId).trim();
    if (!cleanId) return;
    ui.expanded.delete(cleanId);
    if (ui.activeReplyPostId === cleanId) ui.activeReplyPostId = '';
    delete ui.drafts.comments[cleanId];
    delete ui.drafts.commentReplyTargets[cleanId];
    vm.weibo.posts = arr(vm.weibo.posts).filter((x) => x && x.id !== cleanId);
    paint(true);
    emit('onDeleteWeiboPost', { postId: cleanId });
  }

  function removeWeiboComment(postId, commentId) {
    const cleanPid = str(postId).trim();
    const cleanCid = str(commentId).trim();
    if (!cleanPid || !cleanCid) return;
    if (ui.drafts.commentReplyTargets[cleanPid]?.commentId === cleanCid) {
      delete ui.drafts.commentReplyTargets[cleanPid];
    }
    const target = arr(vm.weibo.posts).find((x) => x && x.id === cleanPid);
    if (target && Array.isArray(target.comments)) {
      const before = target.comments.length;
      target.comments = target.comments.filter((c) => c && c.id !== cleanCid);
      if (target.comments.length < before && target.commentsCount !== null) {
        target.commentsCount = Math.max(target.comments.length, Math.max(0, Number(target.commentsCount || 0) - 1));
      }
    }
    paint(true);
    emit('onDeleteWeiboComment', { postId: cleanPid, commentId: cleanCid });
  }

  function buildPost(p) {
    const expanded = ui.expanded.has(p.id);
    const pulse = ui.likePulse.has(p.id);
    const avatar = wbAvatar(p.authorName, p.avatarText, p.verifyType, 'md', { isSelf: p.isPlayerPost, altScope: p.isPlayerPost && p.accountMode === 'alt' ? '__weibo_alt__' : '' });
    const metaBits = [p.createdAtLabel, p.authorHandle].filter(Boolean).join(' · ');
    const shownComments = p.commentsCount !== null ? Math.max(p.commentsCount, p.comments.length) : (p.comments.length || null);

    const card = h('article', { class: `st-cp-card st-cp-post${p.isPlayerPost ? ' st-cp-post--mine' : ''}`, 'aria-label': `${p.authorName} 的微博` },
      h('div', { class: 'st-cp-post__head' },
        avatar,
        h('div', { class: 'st-cp-post__who' },
          h('div', { class: 'st-cp-post__nameline' },
            h('button', {
              type: 'button',
              class: `st-cp-post__name st-cp-post__name--btn${['gold_v', 'red_v'].includes(p.verifyType) ? ' st-cp-post__name--vip' : ''}`,
              text: p.authorName,
              title: `查看 ${p.authorName} 的微博主页`,
              'aria-label': `查看 ${p.authorName} 的微博主页`,
              onclick: (e) => {
                e.stopPropagation();
                openWeiboPersonProfile({ name: p.authorName, handle: p.authorHandle, isSelf: p.isPlayerPost, accountMode: p.accountMode });
              },
            }),
            fanTag(p.badgeText),
            p.isPlayerPost ? h('span', { class: 'st-cp-tag st-cp-tag--me', text: `我 · ${modeLabel(p.accountMode)}` }) : null),
          metaBits ? h('div', { class: 'st-cp-post__meta', text: metaBits }) : null),
        h('button', {
          type: 'button',
          class: 'st-cp-post__del',
          title: '删除这条微博',
          'aria-label': `删除 ${p.authorName} 的这条微博`,
          'data-cp-focus': `wb-del:${p.id}`,
          onclick: (e) => {
            e.stopPropagation();
            removeWeiboPost(p.id);
          },
        }, icon('trash'))),
      p.topicTag && !p.content.includes(p.topicTag)
        ? h('div', { class: 'st-cp-post__topicline' }, richText(p.topicTag, 'st-cp-post__topicwrap'))
        : null,
      (() => {
        const wbMedia = extractWeiboMediaSegments(p.content);
        const nodes = [];
        if (wbMedia.cleanText) {
          nodes.push(...buildWeiboBilingualNodes(wbMedia.cleanText, `wb:post:${p.id}`, 'st-cp-post__content'));
        } else if (wbMedia.captions.length === 0) {
          nodes.push(h('div', { class: 'st-cp-post__content st-cp-muted', text: '（这条微博没有文字）' }));
        }
        if (wbMedia.captions.length > 0) {
          const genMap = isObj(p.generatedImages) ? p.generatedImages : {};
          const items = wbMedia.captions.map((cap, idx) => {
            const cp = splitWeiboTranslation(cap);
            return {
              mediaIndex: idx,
              caption: (cp.translation || cp.original || cap).trim(),
              rawCaption: cap,
              url: sanitizeGeneratedImageUrl(genMap[String(idx)] || ''),
            };
          });
          const mediaGrid = h('div', { class: `st-cp-wb-media-grid${items.length === 1 ? ' is-single' : ''}` },
            items.map((it) => h('button', {
              type: 'button',
              class: `st-cp-wb-media-card${it.url ? ' has-img' : ''}`,
              'aria-label': `查看或显影微博配图：${it.caption}`,
              onclick: (e) => {
                e.stopPropagation();
                openMediaLightbox({
                  appId: 'weibo',
                  postId: p.id,
                  authorName: p.authorName,
                  authorHandle: p.authorHandle || '',
                  time: p.createdAtLabel || '',
                  isPlayerPost: Boolean(p.isPlayerPost),
                  isAltAccount: p.accountMode === 'alt',
                  mediaIndex: it.mediaIndex,
                  totalMediaCount: items.length,
                  items,
                });
              },
            },
            it.url
              ? h('img', { class: 'st-cp-wb-media-img', src: it.url, alt: it.caption, loading: 'lazy' })
              : h('div', { class: 'st-cp-wb-media-scene' },
                h('span', { class: 'st-cp-wb-media-badge', text: items.length > 1 ? `配图 ${it.mediaIndex + 1}/${items.length} · 点击显影` : '配图 · 点击显影' }),
                h('span', { class: 'st-cp-wb-media-cap', text: it.caption })))));
          nodes.push(mediaGrid);
        }
        return nodes;
      })(),
      h('div', { class: 'st-cp-post__actions' },
        h('button', {
          type: 'button',
          class: 'st-cp-action',
          'aria-label': '转发完整微博与评论到信息',
          title: '转发完整微博（含评论）',
          'data-cp-focus': `share:${p.id}`,
          onclick: () => openShareToIMessage({
            appId: 'weibo',
            appLabel: '微博',
            itemId: p.id,
            author: p.authorHandle ? `${p.authorName} (${p.authorHandle})` : p.authorName,
            title: '',
            snippet: formatWeiboPostFullShareText(p),
          }),
        }, icon('repost'), h('span', { text: fmtCount(p.reposts, '转发') })),
        h('button', {
          type: 'button',
          class: `st-cp-action${expanded ? ' is-active' : ''}`,
          'aria-expanded': expanded ? 'true' : 'false',
          'aria-label': `${expanded ? '收起' : '展开'}评论，共 ${fmtCount(shownComments, '0')} 条`,
          'data-cp-focus': `cmt:${p.id}`,
          onclick: () => toggleComments(p.id),
        }, icon('comment'), h('span', { text: fmtCount(shownComments, '评论') })),
        h('button', {
          type: 'button',
          class: `st-cp-action st-cp-action--like${p.likedByMe ? ' is-liked' : ''}${pulse ? ' is-pulse' : ''}`,
          'aria-pressed': p.likedByMe ? 'true' : 'false',
          'aria-label': `${p.likedByMe ? '取消点赞' : '点赞'}，${fmtCount(p.likes, '0')} 人赞过`,
          'data-cp-focus': `like:${p.id}`,
          onclick: (e) => toggleLike(p, e?.currentTarget || null),
        }, icon('heart', p.likedByMe ? 'st-cp-icon--fill' : ''), h('span', { text: fmtCount(p.likes, '赞') }))),
      expanded ? buildComments(p) : null);
    return card;
  }

  function buildComments(p) {
    const wb = vm.weibo;
    const pid = p.id;
    const draft = str(ui.drafts.comments[pid]);
    const replyTarget = ui.drafts.commentReplyTargets[pid] || null;
    const pending = ui.pending.comments.has(pid);
    const disabled = pending || vm.isGenerating;
    const acc = activeAccount();
    const isAltAcct = wb.activeAccount === 'alt';

    const list = p.comments.length
      ? h('ul', { class: 'st-cp-comments__list' }, p.comments.map((c) => {
        const cPulse = ui.likePulse.has(`c:${pid}:${c.id}`);
        const isReplyTarget = Boolean(replyTarget && replyTarget.commentId === c.id);
        return h('li', {
          class: `st-cp-comment${c.isPlayerReply ? ' st-cp-comment--mine' : ''}${isReplyTarget ? ' is-reply-target' : ''}`,
          'data-wb-comment-id': str(c.id),
          'data-wb-post-id': str(pid),
        },
          (() => {
            const cAlt = c.isPlayerReply && c.accountMode === 'alt' ? '__weibo_alt__' : '';
            const cKey = cAlt || (c.isPlayerReply ? '__self__' : buildPersonAvatarKey(c.authorName));
            const cAv = h('span', {
              class: `st-cp-avatar st-cp-avatar--sm st-cp-avatar--c${hashIndex(c.authorName, 6)} st-cp-avatar-uploadable`,
              role: 'button',
              tabindex: '0',
              title: `点击上传「${c.authorName}」的头像`,
              'aria-label': `上传 ${c.authorName} 的头像`,
              text: firstChar(c.authorName, '友'),
              onclick: (e) => {
                e.stopPropagation();
                openAvatarFilePicker({ targetKey: cKey, label: c.authorName });
              },
            });
            attachCustomAvatarImg(cAv, resolveCustomAvatarUrl(vm.prefs, { isSelf: c.isPlayerReply, altScope: cAlt, name: c.authorName }));
            return cAv;
          })(),
          h('div', { class: 'st-cp-comment__main' },
            h('div', { class: 'st-cp-comment__nameline' },
              h('button', {
                type: 'button',
                class: 'st-cp-comment__name st-cp-comment__name--btn',
                text: c.authorName,
                title: `查看 ${c.authorName} 的微博主页`,
                'aria-label': `查看 ${c.authorName} 的微博主页`,
                onclick: (e) => {
                  e.stopPropagation();
                  openWeiboPersonProfile({ name: c.authorName, isSelf: c.isPlayerReply, accountMode: c.accountMode });
                },
              }),
              fanTag(c.badgeText),
              c.isPlayerReply ? h('span', { class: 'st-cp-tag st-cp-tag--me', text: c.accountMode ? `我 · ${modeLabel(c.accountMode)}` : '我' }) : null),
            h('div', {
              class: 'st-cp-comment__body',
              title: `点击回复 @${c.authorName}`,
              onclick: (e) => {
                if (disabled) return;
                if (e?.target && typeof e.target.closest === 'function' && e.target.closest('button, a')) return;
                if (win && typeof win.getSelection === 'function' && String(win.getSelection() || '').trim()) return;
                setWeiboReplyTarget(pid, c);
              },
            }, ...buildWeiboBilingualNodes(c.content || '（空评论）', `wb:cmt:${pid}:${c.id}`, 'st-cp-comment__content')),
            h('div', { class: 'st-cp-comment__foot' },
              h('button', {
                type: 'button',
                class: `st-cp-comment__likes${c.likedByMe ? ' is-liked' : ''}${cPulse ? ' is-pulse' : ''}`,
                'aria-pressed': c.likedByMe ? 'true' : 'false',
                'aria-label': `${c.likedByMe ? '取消点赞评论' : '点赞评论'}，${fmtCount(c.likes, '0')} 人赞过`,
                'data-cp-focus': `clike:${pid}:${c.id}`,
                onclick: (e) => toggleCommentLike(pid, c, e?.currentTarget || null),
              }, icon('heart', c.likedByMe ? 'st-cp-icon--fill' : ''), h('span', { text: fmtCount(c.likes, '赞') })),
              h('button', {
                type: 'button',
                class: `st-cp-comment__reply-btn${isReplyTarget ? ' is-active' : ''}`,
                title: isReplyTarget ? '取消回复这条评论' : `回复 @${c.authorName}`,
                'aria-pressed': isReplyTarget ? 'true' : 'false',
                'aria-label': isReplyTarget ? `取消回复 ${c.authorName}` : `回复 ${c.authorName} 的评论`,
                'data-cp-focus': `creply:${pid}:${c.id}`,
                disabled: disabled ? true : null,
                onclick: (e) => {
                  e.stopPropagation();
                  setWeiboReplyTarget(pid, c);
                },
              }, isReplyTarget ? '取消回复' : '回复'),
              h('button', {
                type: 'button',
                class: 'st-cp-comment__del',
                title: '删除这条评论',
                'aria-label': `删除 ${c.authorName} 的评论`,
                'data-cp-focus': `cdel:${pid}:${c.id}`,
                onclick: (e) => {
                  e.stopPropagation();
                  removeWeiboComment(pid, c.id);
                },
              }, '删除'))));
      }))
      : h('div', { class: 'st-cp-comments__empty', text: '还没有评论，快来抢沙发' });

    const isDocked = ui.activeReplyPostId === pid;
    const trimmedDraft = draft.trim();
    const hasDraftOrTarget = Boolean(trimmedDraft || replyTarget);
    const acctHint = isAltAcct
      ? `当前用匿名小号 @${accountName(acc)} 评论（外人不知皮下是你）· 点击切换为大号`
      : `当前用公开大号 @${accountName(acc)} 评论 · 点击切换为匿名小号`;
    const entryAcctBtn = h('button', {
      type: 'button',
      class: `st-cp-reply__acct ${isAltAcct ? 'is-alt' : 'is-main'}`,
      'data-cp-action': 'toggle-comment-account',
      'data-cp-focus': `reply-entry-acct:${pid}`,
      title: acctHint,
      'aria-label': acctHint,
      disabled: disabled ? true : null,
      onmousedown: isDocked ? (e) => e.preventDefault() : null,
      onclick: (e) => {
        e.stopPropagation();
        if (ui.activeReplyPostId === pid) {
          replyDockFocusEpoch += 1;
          ui.focusRequest = `reply:${pid}`;
        } else {
          ui.focusRequest = `reply-entry-acct:${pid}`;
        }
        switchAccount(wb.activeAccount === 'main' ? 'alt' : 'main');
      },
    },
    h('span', { class: 'st-cp-reply__acct-dot', 'aria-hidden': 'true' }),
    h('span', { class: 'st-cp-reply__acct-label', text: isAltAcct ? '小号' : '大号' }));

    const triggerKids = [];
    if (pending) {
      triggerKids.push(h('span', { class: 'st-cp-wb-reply-trigger__tag', text: '发送中…' }));
      if (trimmedDraft) {
        triggerKids.push(h('span', { class: 'st-cp-wb-reply-trigger__text', text: trimmedDraft }));
      }
    } else if (isDocked) {
      triggerKids.push(h('span', { class: 'st-cp-wb-reply-trigger__tag', text: '正在输入' }));
      triggerKids.push(h('span', {
        class: 'st-cp-wb-reply-trigger__text',
        text: trimmedDraft || (replyTarget ? `回复 @${replyTarget.authorName}…` : '正在底部输入评论…'),
      }));
    } else if (hasDraftOrTarget) {
      if (trimmedDraft) {
        triggerKids.push(h('span', { class: 'st-cp-wb-reply-trigger__tag', text: '[草稿]' }));
      }
      if (replyTarget) {
        triggerKids.push(h('span', { class: 'st-cp-wb-reply-trigger__target', text: `回复 @${replyTarget.authorName}：` }));
      }
      triggerKids.push(h('span', {
        class: 'st-cp-wb-reply-trigger__text',
        text: trimmedDraft || replyTarget.snippet || '点击继续输入回复…',
      }));
    } else {
      triggerKids.push(h('span', {
        class: 'st-cp-wb-reply-trigger__ph',
        text: `写评论（${accountName(acc)}）…`,
      }));
    }

    const triggerBtn = h('button', {
      type: 'button',
      class: `st-cp-wb-reply-trigger${isDocked ? ' is-docked' : ''}${hasDraftOrTarget ? ' has-draft' : ''}`,
      'data-cp-focus': `reply-trigger:${pid}`,
      'aria-label': replyTarget
        ? `在底部输入栏回复 ${replyTarget.authorName} 的评论`
        : `在底部输入栏评论 ${p.authorName} 的微博`,
      disabled: pending ? true : null,
      onmousedown: isDocked ? (e) => e.preventDefault() : null,
      onclick: (e) => {
        e.stopPropagation();
        activateWeiboReplyDock(pid);
      },
    }, ...triggerKids);

    return h('div', {
      class: `st-cp-comments${ui.justExpandedPostId === pid ? ' is-entering' : ''}`,
      'data-wb-post-id': str(pid),
    },
    list,
    h('div', { class: 'st-cp-wb-reply-entry', 'data-wb-reply-entry': str(pid) }, entryAcctBtn, triggerBtn));
  }

  function buildWeiboReplyDock(p) {
    const wb = vm.weibo;
    const pid = p.id;
    const draft = str(ui.drafts.comments[pid]);
    const replyTarget = ui.drafts.commentReplyTargets[pid] || null;
    const pending = ui.pending.comments.has(pid);
    const disabled = pending || vm.isGenerating;
    const acc = activeAccount();
    const isAltAcct = wb.activeAccount === 'alt';
    const postMedia = extractWeiboMediaSegments(p.content);
    const postCleanParts = splitWeiboTranslation(postMedia.cleanText || p.content);
    const postSnippet = str(postCleanParts.translation || postCleanParts.original).replace(/\s+/g, ' ').trim().slice(0, 72);

    const acctHint = isAltAcct
      ? `当前用匿名小号 @${accountName(acc)} 评论（外人不知皮下是你）· 点击切换为大号`
      : `当前用公开大号 @${accountName(acc)} 评论 · 点击切换为匿名小号`;
    const acctToggleBtn = h('button', {
      type: 'button',
      class: `st-cp-reply__acct ${isAltAcct ? 'is-alt' : 'is-main'}`,
      'data-cp-action': 'toggle-comment-account',
      'data-cp-focus': `reply-acct:${pid}`,
      title: acctHint,
      'aria-label': acctHint,
      disabled: disabled ? true : null,
      onmousedown: (e) => e.preventDefault(),
      onclick: (e) => {
        e.stopPropagation();
        replyDockFocusEpoch += 1;
        ui.activeReplyPostId = pid;
        ui.focusRequest = `reply:${pid}`;
        switchAccount(wb.activeAccount === 'main' ? 'alt' : 'main');
      },
    },
    h('span', { class: 'st-cp-reply__acct-dot', 'aria-hidden': 'true' }),
    h('span', { class: 'st-cp-reply__acct-label', text: isAltAcct ? '小号' : '大号' }));

    const inputEl = h('input', {
      class: 'st-cp-input st-cp-input--reply',
      type: 'text',
      enterkeyhint: 'send',
      maxlength: String(COMMENT_MAX),
      placeholder: replyTarget
        ? `回复 @${replyTarget.authorName}（${accountName(acc)}）…`
        : `写评论（${accountName(acc)}）…`,
      'aria-label': replyTarget
        ? `回复 ${replyTarget.authorName} 的评论`
        : `评论 ${p.authorName} 的微博`,
      'data-cp-focus': `reply:${pid}`,
      value: draft,
      disabled: pending ? true : null,
    });
    const sendBtn = h('button', {
      type: 'button',
      class: 'st-cp-reply__send',
      'data-cp-focus': `reply-send:${pid}`,
      disabled: disabled || !draft.trim() ? true : null,
      onmousedown: (e) => e.preventDefault(),
      onclick: (e) => {
        e.stopPropagation();
        submitComment(pid);
      },
    }, pending ? '发送中…' : '发送');

    inputEl.addEventListener('input', () => {
      ui.drafts.comments[pid] = inputEl.value;
      sendBtn.disabled = disabled || !inputEl.value.trim();
    });
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        replyDockFocusEpoch += 1;
        if (ui.drafts.commentReplyTargets[pid]) {
          clearWeiboReplyTarget(pid, true);
        } else {
          ui.activeReplyPostId = '';
          paint(true);
        }
        return;
      }
      if (e.key === 'Enter' && !e.isComposing && !composing) {
        e.preventDefault();
        submitComment(pid);
      }
    });
    inputEl.addEventListener('blur', () => {
      if (!win || typeof win.setTimeout !== 'function') return;
      const blurEpoch = replyDockFocusEpoch;
      const checkReplyDockClose = () => {
        if (destroyed || !mounted) return;
        if (replyDockFocusEpoch !== blurEpoch) return;
        if (ui.activeReplyPostId !== pid) return;
        if (replyDockPointerHold || ui.pending.comments.has(pid) || ui.pending.refresh || composing) return;
        if (isScreenPointerActive()) {
          win.setTimeout(checkReplyDockClose, 120);
          return;
        }
        const liveDock = refs.screen && typeof refs.screen.querySelector === 'function'
          ? refs.screen.querySelector('.st-cp-wb-replydock')
          : null;
        const activeEl = doc ? doc.activeElement : null;
        if (liveDock && activeEl && liveDock.contains(activeEl)) return;
        ui.activeReplyPostId = '';
        paint(true);
      };
      win.setTimeout(checkReplyDockClose, 180);
    });

    const headEl = h('div', { class: 'st-cp-wb-replydock__head' },
      h('div', { class: 'st-cp-wb-replydock__ctx' },
        h('span', {
          class: `st-cp-wb-replydock__who${replyTarget ? ' is-reply' : ''}`,
          text: replyTarget ? `回复 @${replyTarget.authorName}` : `评论 @${p.authorName}`,
        }),
        replyTarget
          ? (replyTarget.snippet ? h('span', { class: 'st-cp-wb-replydock__quote', text: `：${replyTarget.snippet}` }) : null)
          : (postSnippet ? h('span', { class: 'st-cp-wb-replydock__quote', text: `：${postSnippet}` }) : null)),
      h('div', { class: 'st-cp-wb-replydock__head-acts' },
        replyTarget
          ? h('button', {
              type: 'button',
              class: 'st-cp-wb-replydock__clear-target',
              title: '取消定点回复，改为直接评论原博',
              'aria-label': `取消回复 ${replyTarget.authorName}，改为评论原博`,
              'data-cp-focus': `reply-cancel:${pid}`,
              onmousedown: (e) => e.preventDefault(),
              onclick: (e) => {
                e.stopPropagation();
                clearWeiboReplyTarget(pid, true);
              },
            }, '改评原博')
          : null,
        h('button', {
          type: 'button',
          class: 'st-cp-wb-replydock__close',
          title: '收起评论输入框',
          'aria-label': '收起评论输入框',
          'data-cp-focus': `reply-dock-close:${pid}`,
          onclick: (e) => {
            e.stopPropagation();
            replyDockFocusEpoch += 1;
            ui.activeReplyPostId = '';
            paint(true);
          },
        }, '收起')));

    const dockEl = h('div', {
      class: 'st-cp-wb-replydock',
      role: 'region',
      'aria-label': '微博评论输入栏',
    },
    headEl,
    h('div', { class: 'st-cp-reply st-cp-wb-replydock__row' }, acctToggleBtn, inputEl, sendBtn));

    dockEl.addEventListener('pointerdown', armReplyDockPointerHold);
    dockEl.addEventListener('touchstart', armReplyDockPointerHold, { passive: true });
    dockEl.addEventListener('mousedown', armReplyDockPointerHold);
    return dockEl;
  }

  function buildHotTab() {
    const wb = vm.weibo;
    const busy = vm.isGenerating || ui.pending.refresh;
    const head = h('div', { class: 'st-cp-hothead' },
      h('div', null,
        h('div', { class: 'st-cp-hothead__title', text: '微博热搜榜' }),
        h('div', { class: 'st-cp-hothead__sub', text: busy ? (vm.generatingLabel || '正在刷新热搜…') : '实时更新 · 点词条看广场热议' })),
      h('button', { type: 'button', class: 'st-cp-chip st-cp-chip--accent', disabled: busy ? true : null, 'data-cp-focus': 'hot-refresh', onmousedown: (e) => e.preventDefault(), onclick: () => refreshSquare() }, icon('refresh'), '刷新'));
    if (!wb.hotSearches.length) {
      return [head, busy ? skeletonCards(2) : emptyState('热搜榜暂时空空如也', '刷新一下，让热搜飞一会儿', '刷新热搜', refreshSquare, busy)];
    }
    return [head, h('ol', { class: 'st-cp-card st-cp-hotlist' }, wb.hotSearches.map((x) => h('li', null,
      h('button', {
        type: 'button',
        class: `st-cp-hotitem${ui.topicFilter === x.tag ? ' is-active' : ''}`,
        'data-cp-focus': `hot:${x.tag}`,
        'aria-label': `第 ${x.rank} 名 ${stripTag(x.tag)}${x.heat ? `，热度 ${x.heat}` : ''}${x.badge ? `，${x.badge}` : ''}`,
        onclick: () => setTopicFilter(x.tag),
      },
      h('span', { class: `st-cp-rank st-cp-rank--${x.rank <= 3 ? `top${x.rank}` : 'n'}`, text: String(x.rank) }),
      h('span', { class: 'st-cp-hotitem__main' },
        h('span', { class: 'st-cp-hotitem__tag', text: stripTag(x.tag) }),
        x.heat ? h('span', { class: 'st-cp-hotitem__heat', text: x.heat }) : null),
      x.badge ? h('span', { class: `st-cp-hotbadge st-cp-hotbadge--${hotBadgeKey(x.badge)}`, text: x.badge }) : null))))];
  }

  function buildMeTab() {
    const wb = vm.weibo;
    const mode = wb.activeAccount;
    const acc = activeAccount();
    const other = wb.accounts[mode === 'main' ? 'alt' : 'main'];
    const mine = wb.posts.filter((p) => p.isPlayerPost && p.accountMode === mode);
    const notReady = mode === 'main' && !acc.handle && !acc.initializedFromPersona;
    const out = [];

    if (ui.editingProfile && ui.profileDraft) {
      out.push(buildProfileEditor(acc));
    } else {
      const delta = acc.followerDeltaText.trim();
      const deltaNeg = /^[-−]/.test(delta);
      out.push(h('section', { class: `st-cp-card st-cp-profile st-cp-profile--${mode}` },
        h('div', { class: 'st-cp-profile__cover', 'aria-hidden': 'true' }),
        h('div', { class: 'st-cp-profile__head' },
          wbAvatar(accountName(acc), firstChar(accountName(acc), '我'), acc.verifyType, 'lg', { isSelf: true, altScope: mode === 'alt' ? '__weibo_alt__' : '', showCamBadge: true }),
          h('div', { class: 'st-cp-wb-visitor__head-actions' },
            h('button', {
              type: 'button',
              class: 'st-cp-chip',
              'data-cp-focus': 'pf-share',
              'aria-label': '转发当前微博主页到信息或 AI 助手',
              title: '转发主页到信息 / AI 助手',
              onclick: shareOwnWeiboProfileToIMessage,
            }, icon('repost'), '转发主页'),
            h('button', { type: 'button', class: 'st-cp-chip', 'data-cp-focus': 'pf-edit', onclick: startEditProfile }, icon('edit'), '编辑资料'))),
        h('div', { class: 'st-cp-profile__nameline' },
          h('span', { class: 'st-cp-profile__name', text: accountName(acc) }),
          h('span', { class: `st-cp-tag st-cp-tag--${mode === 'alt' ? 'passerby' : 'me'}`, text: modeLabel(mode) })),
        acc.verifyLabel ? h('div', { class: 'st-cp-profile__verify', text: acc.verifyType !== 'none' ? `微博认证：${acc.verifyLabel}` : acc.verifyLabel }) : null,
        h('div', { class: `st-cp-profile__bio${acc.bio ? '' : ' st-cp-muted'}`, text: acc.bio || '暂无简介' }),
        h('div', { class: 'st-cp-profile__stats' },
          stat(String(contactsOf(mode).filter((c) => c.relation === 'mutual').length), '互关', 'mutual'),
          stat(acc.following !== null ? fmtCount(acc.following) : String(contactsOf(mode).filter((c) => c.relation === 'mutual' || c.relation === 'following').length), '关注', 'following'),
          stat(fmtCount(acc.followers), '粉丝', 'follower'),
          stat(String(mine.length), '微博'),
          delta ? h('span', { class: `st-cp-deltapill${deltaNeg ? ' is-down' : ''}`, text: `粉丝 ${delta}` }) : null),
        notReady ? h('div', { class: 'st-cp-profile__hint', text: '大号资料还没建档：发一条微博或刷新广场会按人设自动生成，也可点「编辑资料」手动填写。' }) : null));
    }

    out.push(h('button', {
      type: 'button',
      class: 'st-cp-card st-cp-switchcard',
      'data-cp-focus': 'switch-acct',
      onclick: () => switchAccount(mode === 'main' ? 'alt' : 'main'),
    },
    h('span', { class: 'st-cp-switchcard__icon', 'aria-hidden': 'true' }, icon('swap')),
    h('span', { class: 'st-cp-switchcard__main' },
      h('span', { class: 'st-cp-switchcard__title', text: mode === 'main' ? '切到小号匿名吃瓜' : '切回大号营业' }),
      h('span', { class: 'st-cp-switchcard__sub', text: `${modeLabel(other.mode)}：${accountName(other)}` })),
    icon('chevron')));

    out.push(h('div', { class: 'st-cp-sectiontitle', text: `全部微博（${mine.length}）` }));
    if (!mine.length) out.push(h('div', { class: 'st-cp-card st-cp-inline-empty', text: '还没发过微博，点底部橙色「+」写第一条吧' }));
    else for (const p of mine) out.push(buildPost(p));
    return out;
  }

  function resolveWeiboVisitorInfo(visitorRef) {
    const mode = vm.weibo.activeAccount;
    const otherMode = mode === 'main' ? 'alt' : 'main';
    const rawName = str(visitorRef && visitorRef.name).trim().replace(/^@+/, '').trim() || '微博用户';
    const rawHandle = str(visitorRef && visitorRef.handle).trim();
    const nKey = normalizeWeiboLookup(rawName);
    const hKey = normalizeWeiboLookup(rawHandle);

    const matchContact = (list) => list.find((c) => (
      normalizeWeiboLookup(c.name) === nKey ||
      (hKey && normalizeWeiboLookup(c.handle) === hKey)
    ));
    const activeContact = matchContact(contactsOf(mode)) || null;
    const fallbackContact = activeContact || matchContact(contactsOf(otherMode)) || null;

    const authoredPosts = vm.weibo.posts.filter((p) => !p.isPlayerPost && (
      normalizeWeiboLookup(p.authorName) === nKey ||
      (hKey && normalizeWeiboLookup(p.authorHandle) === hKey)
    ));
    const samplePost = authoredPosts[0] || null;
    const sampleComment = !samplePost
      ? (() => {
          for (const p of vm.weibo.posts) {
            const hit = p.comments.find((c) => !c.isPlayerReply && normalizeWeiboLookup(c.authorName) === nKey);
            if (hit) return hit;
          }
          return null;
        })()
      : null;

    const relatedPosts = vm.weibo.posts.filter((p) => {
      if (authoredPosts.some((ap) => ap.id === p.id)) return false;
      return postMatchesPerson(p, { name: rawName, handle: rawHandle });
    });

    const dirItem = Array.isArray(vm.contacts && vm.contacts.items)
      ? vm.contacts.items.find((it) => normalizeWeiboLookup(it && it.name) === nKey)
      : null;

    const name = (fallbackContact && fallbackContact.name) || (samplePost && samplePost.authorName) || rawName;
    const handle = (fallbackContact && fallbackContact.handle)
      || (samplePost && samplePost.authorHandle)
      || (rawHandle ? (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`) : `@wb_${hashIndex(name, 89999) + 10000}`);
    const rawVerify = (fallbackContact && fallbackContact.verifyType && fallbackContact.verifyType !== 'none')
      ? fallbackContact.verifyType
      : (samplePost ? samplePost.verifyType : 'none');
    const verifyType = ['gold_v', 'red_v', 'blue_v', 'marketing', 'fan', 'passerby'].includes(rawVerify)
      ? rawVerify
      : 'none';
    const badgeText = (fallbackContact && fallbackContact.badgeText)
      || (samplePost && samplePost.badgeText)
      || (sampleComment && sampleComment.badgeText)
      || '';
    const avatarText = (fallbackContact && fallbackContact.avatarText)
      || (samplePost && samplePost.avatarText)
      || firstChar(name, '友');

    let verifyLabel = '';
    if (fallbackContact && fallbackContact.relationNote && ['gold_v', 'red_v', 'blue_v'].includes(verifyType)) {
      verifyLabel = fallbackContact.relationNote;
    } else if (dirItem && (dirItem.title || dirItem.company) && ['gold_v', 'red_v', 'blue_v'].includes(verifyType)) {
      verifyLabel = [dirItem.company, dirItem.title].filter(Boolean).join(' · ');
    } else if (verifyType === 'gold_v') {
      verifyLabel = name === vm.charName ? '超话高热人物 · 金V认证博主' : '知名博主 · 微博金V认证';
    } else if (verifyType === 'blue_v') {
      verifyLabel = '官方机构 / 工作室蓝V认证';
    } else if (verifyType === 'red_v') {
      verifyLabel = '微博高热红人认证';
    } else if (verifyType === 'marketing') {
      verifyLabel = '娱乐资讯博主';
    }

    const bio = (fallbackContact && fallbackContact.bio)
      || (fallbackContact && !verifyLabel ? fallbackContact.relationNote : '')
      || (dirItem && dirItem.note)
      || '';

    const seed = hashIndex(name, 997);
    let followers = fallbackContact && fallbackContact.followers !== null ? fallbackContact.followers : null;
    if (followers === null) {
      if (verifyType === 'gold_v') followers = 1280000 + (seed % 720) * 10000;
      else if (verifyType === 'blue_v') followers = 360000 + (seed % 180) * 10000;
      else if (verifyType === 'red_v' || verifyType === 'marketing') followers = 185000 + (seed % 95) * 10000;
      else followers = 160 + (seed % 3400);
    }
    const followingCount = 48 + (seed % 260);
    const relation = activeContact ? activeContact.relation : 'none';

    return {
      name,
      handle,
      avatarText,
      verifyType,
      verifyLabel,
      badgeText,
      bio,
      followers,
      followingCount,
      relation,
      activeContact,
      authoredPosts,
      relatedPosts,
    };
  }

  async function toggleWeiboVisitorFollow(info) {
    const mode = vm.weibo.activeAccount;
    if (info.activeContact) {
      await submitRelation(info.activeContact, 'local');
      return;
    }
    const pendingKey = `visitor:${mode}:${info.handle}`;
    if (ui.pending.relation.has(pendingKey)) return;
    const cleanV = ['gold_v', 'red_v', 'blue_v'].includes(info.verifyType) ? info.verifyType : 'none';
    const payload = {
      accountMode: mode,
      name: info.name,
      handle: info.handle,
      verifyType: cleanV,
      badgeText: info.badgeText,
      bio: info.bio,
      relationNote: info.verifyLabel,
      relation: 'following',
      followers: info.followers,
    };
    const reqChatEpoch = ui.chatEpoch;
    ui.pending.relation.add(pendingKey);
    paint(true);
    try {
      await callAsync('onAddContact', payload);
    } catch (err) {
      if (ui.chatEpoch === reqChatEpoch) notifyIsland(errText(err, '关注没成功，稍后再试'), 'error');
    } finally {
      if (ui.chatEpoch === reqChatEpoch) {
        ui.pending.relation.delete(pendingKey);
        paint(true);
      }
    }
  }

  function buildWeiboVisitorProfile(visitorRef) {
    const info = resolveWeiboVisitorInfo(visitorRef);
    const busy = vm.isGenerating || ui.pending.refresh;
    const pendingRel = ui.pending.relation.has(`visitor:${vm.weibo.activeAccount}:${info.handle}`) ||
      (info.activeContact && ui.pending.relation.has(info.activeContact.id));
    const isFollowed = info.relation === 'following' || info.relation === 'mutual';
    const followLabel = pendingRel
      ? '处理中…'
      : info.relation === 'mutual'
        ? '⇄ 互相关注'
        : info.relation === 'following'
          ? '✓ 已关注'
          : info.relation === 'follower'
            ? '+ 回关'
            : '+ 关注';

    const coverTone = hashIndex(info.name, 5);
    const subTab = ui.weiboVisitorTab === 'related' ? 'related' : 'posts';
    const activeList = subTab === 'related' ? info.relatedPosts : info.authoredPosts;
    const out = [];

    out.push(h('section', { class: 'st-cp-card st-cp-profile st-cp-wb-visitor' },
      h('div', { class: `st-cp-profile__cover st-cp-profile__cover--v${coverTone}`, 'aria-hidden': 'true' }),
      h('div', { class: 'st-cp-profile__head' },
        wbAvatar(info.name, info.avatarText, ['gold_v', 'red_v', 'blue_v'].includes(info.verifyType) ? info.verifyType : 'none', 'lg', { showCamBadge: true }),
        h('div', { class: 'st-cp-wb-visitor__head-actions' },
          h('button', {
            type: 'button',
            class: 'st-cp-chip',
            'data-cp-focus': 'vis-share',
            'aria-label': `转发 ${info.name} 的微博主页到信息或 AI 助手`,
            title: '转发主页到信息 / AI 助手',
            onclick: () => shareWeiboProfileToIMessage(info),
          }, icon('repost'), '转发'),
          h('button', {
            type: 'button',
            class: 'st-cp-chip',
            'data-cp-focus': 'vis-at',
            onclick: () => composeAt(info),
          }, icon('edit'), '@TA发博'),
          h('button', {
            type: 'button',
            class: `st-cp-wb-followbtn${isFollowed ? ' is-followed' : ''}`,
            'data-cp-focus': 'vis-follow',
            'aria-pressed': isFollowed ? 'true' : 'false',
            disabled: pendingRel ? true : null,
            onclick: () => toggleWeiboVisitorFollow(info),
          }, followLabel))),
      h('div', { class: 'st-cp-profile__nameline' },
        h('span', { class: `st-cp-profile__name${['gold_v', 'red_v'].includes(info.verifyType) ? ' st-cp-post__name--vip' : ''}`, text: info.name }),
        fanTag(info.badgeText),
        info.relation === 'follower' ? h('span', { class: 'st-cp-tag st-cp-tag--passerby', text: '关注了你' }) : null),
      h('div', { class: 'st-cp-wb-visitor__handle', text: info.handle }),
      info.verifyLabel ? h('div', { class: 'st-cp-profile__verify', text: `微博认证：${info.verifyLabel}` }) : null,
      h('div', { class: `st-cp-profile__bio${info.bio ? '' : ' st-cp-muted'}`, text: info.bio ? `简介：${info.bio}` : '简介：这位博主很低调，暂时还没写简介～' }),
      h('div', { class: 'st-cp-profile__stats' },
        stat(fmtCount(info.followingCount), '关注'),
        stat(fmtCount(info.followers), '粉丝'),
        stat(String(info.authoredPosts.length), '微博'))));

    out.push(h('div', { class: 'st-cp-wb-visitor__tabs', role: 'tablist', 'aria-label': '主页内容切换' },
      [
        ['posts', `微博 (${info.authoredPosts.length})`],
        ['related', `相关提及 (${info.relatedPosts.length})`],
      ].map(([k, label]) => h('button', {
        type: 'button',
        role: 'tab',
        class: `st-cp-wb-visitor__tab${subTab === k ? ' is-active' : ''}`,
        'aria-selected': subTab === k ? 'true' : 'false',
        onclick: () => {
          if (ui.weiboVisitorTab !== k) {
            ui.activeReplyPostId = '';
            ui.weiboVisitorTab = k;
            paint(true);
          }
        },
      }, label))));

    if (busy) {
      out.push(h('div', { class: 'st-cp-loadingline', text: vm.generatingLabel || `正在刷 ${info.name} 相关动态…` }));
    }

    if (!activeList.length) {
      if (busy) {
        out.push(...skeletonCards(2));
      } else if (subTab === 'posts') {
        out.push(emptyState(
          `暂时还没刷到 ${info.name} 亲自发的微博`,
          info.relatedPosts.length > 0
            ? `广场上有 ${info.relatedPosts.length} 条提及 TA 的相关动态，也可以点右上角 ↻ 刷一波 TA 的最新动态`
            : '点下方按钮围绕 TA 刷一波新微博，或者直接 @TA 发博互动',
          busy ? '正在刷新…' : `刷 ${info.name} 相关微博`,
          () => refreshSquare(info.name),
          busy
        ));
      } else {
        out.push(emptyState(
          `还没有其他提及 ${info.name} 的微博`,
          '你可以直接发一条带 @TA 的微博开启互动',
          '@TA发博',
          () => composeAt(info),
          false
        ));
      }
      return out;
    }

    for (const p of activeList) out.push(buildPost(p));
    out.push(h('div', { class: 'st-cp-endline', text: '— 已经刷到底啦 —' }));
    return out;
  }
  function stat(value, label, jump) {
    const kids = [h('span', { class: 'st-cp-stat__num', text: value }), h('span', { class: 'st-cp-stat__label', text: label })];
    if (!jump) return h('span', { class: 'st-cp-stat' }, kids);
    return h('button', {
      type: 'button',
      class: 'st-cp-stat st-cp-stat--btn',
      'aria-label': `${label} ${value}，查看列表`,
      'data-cp-focus': `stat:${jump}`,
      onclick: () => { ui.activeReplyPostId = ''; ui.mutualFilter = jump; ui.weiboTab = 'mutual'; ui.scroll['weibo:mutual'] = 0; paint(true); },
    }, kids);
  }

  /* ---------------------------- 互关 ---------------------------- */
  function contactsOf(mode) { return vm.weibo.contacts[mode === 'alt' ? 'alt' : 'main']; }
  function contactMatches(c, f) {
    if (f === 'following') return c.relation === 'mutual' || c.relation === 'following';
    if (f === 'follower') return c.relation === 'mutual' || c.relation === 'follower';
    return c.relation === 'mutual';
  }
  const REL_PILL = {
    mutual: { text: '⇄ 互相关注', aria: '互相关注，点击可取关' },
    following: { text: '✓ 已关注', aria: '已关注，点击可取关' },
    follower: { text: '+ 回关', aria: 'TA 关注了你，点击回关' },
    none: { text: '+ 关注', aria: '未关注，点击关注' },
  };

  function buildMutualTab() {
    const mode = vm.weibo.activeAccount;
    const all = contactsOf(mode);
    if (!MUTUAL_FILTERS.includes(ui.mutualFilter)) ui.mutualFilter = 'mutual';
    const f = ui.mutualFilter;
    const counts = {
      mutual: all.filter((c) => contactMatches(c, 'mutual')).length,
      following: all.filter((c) => contactMatches(c, 'following')).length,
      follower: all.filter((c) => contactMatches(c, 'follower')).length,
    };
    const list = all.filter((c) => contactMatches(c, f));
    const busy = vm.isGenerating || ui.pending.sync;
    const out = [];

    out.push(h('div', { class: 'st-cp-mutualbar' },
      h('div', { class: 'st-cp-mutualbar__chips', role: 'radiogroup', 'aria-label': '人脉筛选' },
        [['mutual', '互关好友'], ['following', '我关注的'], ['follower', '关注我的']].map(([k, label]) => h('button', {
          type: 'button',
          role: 'radio',
          class: `st-cp-chip${f === k ? ' is-active' : ''}`,
          'aria-checked': f === k ? 'true' : 'false',
          'data-cp-focus': `mf:${k}`,
          onclick: () => { if (ui.mutualFilter !== k) { ui.mutualFilter = k; ui.relationEditing = ''; paint(true); } },
        }, `${label} (${counts[k]})`))),
      h('div', { class: 'st-cp-mutualbar__actions' },
        h('span', { class: 'st-cp-mutualbar__who', text: `${modeLabel(mode)} · ${accountName(activeAccount())}` }),
        h('button', {
          type: 'button',
          class: `st-cp-chip st-cp-chip--accent${ui.pending.sync ? ' is-busy' : ''}`,
          disabled: busy ? true : null,
          'data-cp-focus': 'mf-sync',
          onclick: syncContacts,
        }, icon('refresh'), ui.pending.sync ? '同步中…' : '同步人脉'),
        h('button', {
          type: 'button',
          class: `st-cp-chip${ui.addContactOpen ? ' is-active' : ''}`,
          'aria-expanded': ui.addContactOpen ? 'true' : 'false',
          'data-cp-focus': 'mf-add',
          onclick: () => {
            ui.addContactOpen = !ui.addContactOpen;
            if (ui.addContactOpen) { ui.addDraft = ui.addDraft || newAddDraft(); ui.focusRequest = 'ac-name'; }
            paint(true);
          },
        }, icon('userplus'), '+ 加人'))));

    if (vm.weibo.recentRelationLog) {
      out.push(h('div', { class: 'st-cp-relationlog' },
        h('span', { class: 'st-cp-relationlog__label', text: '最近变动' }),
        h('span', { class: 'st-cp-relationlog__text', text: vm.weibo.recentRelationLog })));
    }

    if (ui.addContactOpen) out.push(buildAddContactForm(mode));

    if (!list.length) {
      if (busy && !all.length) out.push(...skeletonCards(2));
      else {
        const title = { mutual: '还没有互关好友', following: '还没有关注任何人', follower: '暂时没有人关注你' }[f];
        const desc = mode === 'alt'
          ? '小号的关注列表是秘密基地，同步一下看看你都在悄悄关注谁'
          : '同步一下，按剧情生成圈内的人脉关系；也可以点「+ 加人」手动添加';
        out.push(emptyState(title, desc, '同步人脉', syncContacts, busy));
      }
      return out;
    }
    out.push(h('div', { class: 'st-cp-contactlist' }, list.map((c) => buildContactCard(c))));
    return out;
  }

  function buildContactCard(c) {
    const editing = ui.relationEditing === c.id;
    const pending = ui.pending.relation.has(c.id);
    const pill = REL_PILL[c.relation] || REL_PILL.none;
    const note = c.relationNote || c.bio;
    const meta = [c.handle, c.followers !== null ? `粉丝 ${fmtCount(c.followers)}` : ''].filter(Boolean).join(' · ');
    const card = h('article', { class: `st-cp-card st-cp-contact${editing ? ' is-editing' : ''}`, 'aria-label': `${c.name}，${pill.text.replace(/^[^\s]+\s/, '')}` },
      h('div', { class: 'st-cp-contact__main' },
        wbAvatar(c.name, c.avatarText, c.verifyType, 'md'),
        h('div', { class: 'st-cp-contact__info' },
          h('div', { class: 'st-cp-contact__nameline' },
            h('button', {
              type: 'button',
              class: `st-cp-contact__name st-cp-post__name--btn${['gold_v', 'red_v'].includes(c.verifyType) ? ' st-cp-post__name--vip' : ''}`,
              text: c.name,
              title: `查看 ${c.name} 的微博主页`,
              onclick: () => openWeiboPersonProfile(c),
            }),
            fanTag(c.badgeText)),
          note ? h('div', { class: 'st-cp-contact__note', text: note }) : null,
          meta ? h('div', { class: 'st-cp-contact__meta', text: meta }) : null),
        h('button', {
          type: 'button',
          class: `st-cp-relpill st-cp-relpill--${c.relation}${editing ? ' is-open' : ''}`,
          'aria-expanded': editing ? 'true' : 'false',
          'aria-label': pill.aria,
          'data-cp-focus': `rel:${c.id}`,
          disabled: pending ? true : null,
          onclick: () => { ui.relationEditing = editing ? '' : c.id; paint(true); },
        }, pending ? '处理中…' : pill.text)),
      h('div', { class: 'st-cp-contact__actions' },
        h('button', { type: 'button', class: 'st-cp-chip', 'data-cp-focus': `look:${c.id}`, onclick: () => openWeiboPersonProfile(c) }, icon('eye'), '看TA主页'),
        h('button', { type: 'button', class: 'st-cp-chip', 'data-cp-focus': `at:${c.id}`, onclick: () => composeAt(c) }, icon('edit'), '@TA发博'),
        h('button', {
          type: 'button',
          class: 'st-cp-chip',
          'data-cp-focus': `share-pf:${c.id}`,
          'aria-label': `转发 ${c.name} 的微博主页到信息或 AI 助手`,
          title: '转发主页到信息 / AI 助手',
          onclick: () => shareWeiboProfileToIMessage(c),
        }, icon('repost'), '转发主页')),
      editing ? buildRelationBar(c, pending) : null);
    return card;
  }

  function buildRelationBar(c, pending) {
    const target = relationTarget(c.relation);
    const delivery = oneOf(ui.relationDelivery[c.id], RELATION_DELIVERY, 'local');
    const who = modeLabel(vm.weibo.activeAccount);
    const hint = {
      local: `只改关系，不惊动任何人。${c.name} 会在下一轮剧情里知道。`,
      silent_refresh: `用${who}${target.verb}后，让网友和营销号刷一波吃瓜反应。`,
    }[delivery];
    const needsGen = delivery !== 'local';
    return h('div', { class: 'st-cp-relbar', role: 'group', 'aria-label': `${target.verb} ${c.name}` },
      segmented([
        { value: 'local', label: '仅改关系' },
        { value: 'silent_refresh', label: '刷微博舆论' },
      ], delivery, (v) => { ui.relationDelivery[c.id] = v; paint(true); }, '关系变更方式', `rdel:${c.id}`, 'st-cp-seg--block st-cp-seg--sm'),
      h('div', { class: 'st-cp-relbar__hint', text: hint }),
      h('div', { class: 'st-cp-relbar__btns' },
        h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', 'data-cp-focus': `rel-cancel:${c.id}`, onclick: () => { ui.relationEditing = ''; paint(true); } }, '取消'),
        h('button', {
          type: 'button',
          class: `st-cp-btn st-cp-btn--sm ${target.verb === '取关' ? 'st-cp-btn--danger' : 'st-cp-btn--primary'}`,
          'data-cp-focus': `rel-ok:${c.id}`,
          disabled: pending || (needsGen && vm.isGenerating) ? true : null,
          onclick: () => submitRelation(c),
        }, pending ? '处理中…' : target.confirm)));
  }

  function buildAddContactForm(mode) {
    const d = ui.addDraft || (ui.addDraft = newAddDraft());
    const input = (key, placeholder, max) => {
      const el = h('input', { class: 'st-cp-input', type: 'text', maxlength: String(max), placeholder, 'aria-label': placeholder, 'data-cp-focus': `ac-${key}`, value: str(d[key]) });
      el.addEventListener('input', () => { d[key] = el.value; });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !composing) { e.preventDefault(); submitAddContact(); } });
      return el;
    };
    const select = (key, options, label) => {
      const el = h('select', { class: 'st-cp-input st-cp-select', 'aria-label': label, 'data-cp-focus': `ac-${key}` },
        options.map(([v, l]) => { const o = h('option', { value: v, text: l }); if (d[key] === v) o.selected = true; return o; }));
      el.addEventListener('change', () => { d[key] = el.value; });
      return el;
    };
    const field = (label, el) => h('label', { class: 'st-cp-field' }, h('span', { class: 'st-cp-field__label', text: label }), el);
    return h('section', { class: 'st-cp-card st-cp-addform', 'aria-label': `给${modeLabel(mode)}添加人脉` },
      h('div', { class: 'st-cp-editor__title', text: `给${modeLabel(mode)}加个人` }),
      h('div', { class: 'st-cp-addform__grid' },
        field('名字', input('name', '必填，例如：林栖', 30)),
        field('微博号', input('handle', '例如：@linqi', 40)),
        field('认证', select('verifyType', [['none', '无认证'], ['gold_v', '金V'], ['red_v', '红V'], ['blue_v', '蓝V']], '认证类型')),
        field('关系', select('relation', [['mutual', '互相关注'], ['following', '我关注TA'], ['follower', 'TA关注我'], ['none', '暂无关系']], '关系')),
        field('标签', input('badgeText', '例如：同组女二', 20)),
        field('关系备注', input('relationNote', '例如：拍戏时很照顾我', 60))),
      field('简介', input('bio', '可选', 120)),
      h('div', { class: 'st-cp-editor__actions' },
        h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', 'data-cp-focus': 'ac-cancel', onclick: () => { ui.addContactOpen = false; ui.addDraft = null; paint(true); } }, '取消'),
        h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm', 'data-cp-focus': 'ac-save', onclick: submitAddContact }, '添加')));
  }

  function buildProfileEditor(acc) {
    const d = ui.profileDraft;
    function field(key, label, el) {
      return h('label', { class: 'st-cp-field' }, h('span', { class: 'st-cp-field__label', text: label }), el);
    }
    function textInput(key, placeholder, max, type) {
      const el = h('input', {
        class: 'st-cp-input',
        type: type || 'text',
        inputmode: type === 'number' ? 'numeric' : null,
        maxlength: max ? String(max) : null,
        placeholder,
        'data-cp-focus': `pf-${key}`,
        value: str(d[key]),
      });
      el.addEventListener('input', () => { d[key] = el.value; });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !composing) { e.preventDefault(); saveProfile(); } });
      return el;
    }
    const select = h('select', { class: 'st-cp-input st-cp-select', 'data-cp-focus': 'pf-verifyType' },
      [['none', '无认证'], ['gold_v', '金V（顶流 / 大V）'], ['red_v', '红V（个人认证）'], ['blue_v', '蓝V（机构 / 工作室）']]
        .map(([v, l]) => {
          const o = h('option', { value: v, text: l });
          if (d.verifyType === v) o.selected = true;
          return o;
        }));
    select.addEventListener('change', () => { d.verifyType = select.value; });
    const bio = h('textarea', { class: 'st-cp-input', rows: '2', maxlength: '120', placeholder: '一句话介绍自己', 'data-cp-focus': 'pf-bio', value: str(d.bio) });
    bio.addEventListener('input', () => { d.bio = bio.value; });

    return h('section', { class: 'st-cp-card st-cp-editor', 'aria-label': `编辑${modeLabel(acc.mode)}资料` },
      h('div', { class: 'st-cp-editor__title', text: `编辑${modeLabel(acc.mode)}资料` }),
      field('handle', '昵称', textInput('handle', '微博昵称', 30)),
      field('verifyType', '认证类型', select),
      field('verifyLabel', '认证说明', textInput('verifyLabel', '例如：青年演员', 30)),
      field('bio', '简介', bio),
      field('followers', '粉丝数', textInput('followers', '例如：1285000', 12, 'number')),
      h('div', { class: 'st-cp-editor__actions' },
        h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost', 'data-cp-focus': 'pf-cancel', onclick: () => { ui.editingProfile = false; ui.profileDraft = null; paint(true); } }, '取消'),
        h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--primary', 'data-cp-focus': 'pf-save', onclick: saveProfile }, '保存')));
  }

  function buildComposer() {
    if (!ui.drafts.composerOpen) return null;
    const acc = activeAccount();
    const mode = vm.weibo.activeAccount;
    const pending = ui.pending.post;
    const disabled = pending || vm.isGenerating;

    const textarea = h('textarea', {
      class: 'st-cp-input st-cp-input--composer',
      rows: '4',
      maxlength: String(POST_MAX),
      placeholder: '分享新鲜事…',
      'aria-label': '微博正文',
      'data-cp-focus': 'composer',
      value: ui.drafts.post,
      disabled: pending ? true : null,
    });
    const counter = h('span', { class: 'st-cp-composer__count', text: `${Array.from(ui.drafts.post).length}/${POST_MAX}` });
    const sendBtn = h('button', {
      type: 'button',
      class: 'st-cp-composer__sendpill',
      'data-cp-focus': 'composer-send',
      disabled: disabled || !ui.drafts.post.trim() ? true : null,
      onclick: submitPost,
    }, pending ? '发送中…' : '发送');
    textarea.addEventListener('input', () => {
      ui.drafts.post = textarea.value;
      counter.textContent = `${Array.from(textarea.value).length}/${POST_MAX}`;
      sendBtn.disabled = disabled || !textarea.value.trim();
    });
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submitPost(); }
    });

    const currentTopic = composerTopic();
    const topicSet = [];
    const pushTopic = (t) => { const n = normalizeTag(t); if (n && !topicSet.includes(n)) topicSet.push(n); };
    if (ui.topicFilter) pushTopic(ui.topicFilter);
    if (ui.drafts.postTopic) pushTopic(ui.drafts.postTopic);
    for (const x of vm.weibo.hotSearches.slice(0, 6)) pushTopic(x.tag);

    const customInput = h('input', {
      class: 'st-cp-input st-cp-input--topic',
      type: 'text',
      maxlength: '30',
      placeholder: '自定义话题',
      'aria-label': '自定义话题',
      'data-cp-focus': 'composer-topic',
      value: ui.drafts.customTopic,
    });
    const topicLabel = h('span', { class: 'st-cp-composer__topic', text: currentTopic });
    topicLabel.hidden = !currentTopic;
    customInput.addEventListener('input', () => {
      ui.drafts.customTopic = customInput.value;
      const t = composerTopic();
      topicLabel.textContent = t;
      topicLabel.hidden = !t;
    });
    customInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !composing) { e.preventDefault(); paint(true); } });

    const mentionCandidates = collectShareRecipients().slice(0, 7);
    const mentionsBar = mentionCandidates.length
      ? h('div', { class: 'st-cp-topicpicker', role: 'group', 'aria-label': '@提及熟人' },
          h('span', { class: 'st-cp-topicpicker__label', text: '@提及' }),
          mentionCandidates.map((mName) => {
            const atTag = `@${mName}`;
            const hasAt = ui.drafts.post.includes(atTag);
            return h('button', {
              type: 'button',
              class: `st-cp-chip${hasAt ? ' is-active' : ''}`,
              'data-cp-focus': `composer-at:${mName}`,
              onclick: () => {
                if (!ui.drafts.post.includes(atTag)) {
                  const prefix = ui.drafts.post && !/\s$/.test(ui.drafts.post) ? ' ' : '';
                  ui.drafts.post = `${ui.drafts.post}${prefix}${atTag} `.slice(0, POST_MAX);
                }
                ui.focusRequest = 'composer';
                paint(true);
              },
            }, atTag);
          }))
      : null;

    const topics = h('div', { class: 'st-cp-topicpicker', role: 'radiogroup', 'aria-label': '#带话题#' },
      h('span', { class: 'st-cp-topicpicker__label', text: '#话题#' }),
      h('button', {
        type: 'button',
        role: 'radio',
        class: `st-cp-chip${!currentTopic ? ' is-active' : ''}`,
        'aria-checked': !currentTopic ? 'true' : 'false',
        'data-cp-focus': 'topic:none',
        onclick: () => { ui.drafts.postTopic = ''; ui.drafts.customTopic = ''; paint(true); },
      }, '不带话题'),
      topicSet.map((t) => h('button', {
        type: 'button',
        role: 'radio',
        class: `st-cp-chip${currentTopic === t ? ' is-active' : ''}`,
        'aria-checked': currentTopic === t ? 'true' : 'false',
        'data-cp-focus': `topic:${t}`,
        onclick: () => { ui.drafts.postTopic = t; ui.drafts.customTopic = ''; paint(true); },
      }, t)),
      customInput);

    const sheet = h('div', {
      class: 'st-cp-composer st-cp-composer--open',
      role: 'dialog',
      'aria-label': '发微博',
      onclick: (e) => e.stopPropagation(),
    },
    h('div', { class: 'st-cp-composer__head' },
      h('button', {
        type: 'button',
        class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
        'data-cp-focus': 'composer-fold',
        onclick: () => { ui.drafts.composerOpen = false; paint(true); },
      }, '取消'),
      h('span', { class: 'st-cp-composer__title' }, '发微博', h('span', { class: 'st-cp-composer__as', text: ` · ${modeLabel(mode)}「${accountName(acc)}」` })),
      sendBtn),
    textarea,
    mentionsBar,
    topics,
    h('div', { class: 'st-cp-composer__foot' }, topicLabel, counter));

    return h('div', {
      class: 'st-cp-wb-sheet-backdrop',
      onclick: () => { ui.drafts.composerOpen = false; paint(true); },
    }, sheet);
  }

  /* ---------------------------- 跨 App 转发到信息 & 信息 (iMessage) ---------------------------- */
  function collectShareRecipients() {
    const seen = new Set();
    const selfSet = new Set(['我', 'me', 'self', str(vm.userName).trim()].filter(Boolean).map((s) => s.toLowerCase()));
    const out = [];
    const pushName = (raw) => {
      const n = str(raw).trim();
      if (!n || selfSet.has(n.toLowerCase()) || seen.has(n)) return;
      seen.add(n);
      out.push(n);
    };
    for (const c of arr(vm.imessage && vm.imessage.contacts)) pushName(c && c.name);
    for (const c of arr(vm.contacts && vm.contacts.items)) pushName(c && c.name);
    const wbMode = (vm.weibo && vm.weibo.activeAccount) === 'alt' ? 'alt' : 'main';
    const wbPool = (vm.weibo && vm.weibo.contacts && vm.weibo.contacts[wbMode]) || [];
    for (const c of arr(wbPool)) pushName(c && c.name);
    pushName(vm.charName);
    if (!out.length) pushName('黎曜');
    return out;
  }

  function openShareToIMessage(rawItem) {
    const src = isObj(rawItem) ? rawItem : {};
    const appId = oneOf(str(src.appId).trim(), ['weibo', 'wechat', 'forum', 'facebook', 'x', 'live', 'ai'], 'weibo');
    const appLabel = str(src.appLabel).trim() || SHARE_APP_LABELS[appId] || '动态';
    const itemId = str(src.itemId).trim();
    const author = str(src.author).trim() || appLabel;
    const rawTitle = str(src.title).trim();
    const rawSnippet = str(src.snippet).trim();
    let snippet = rawSnippet || rawTitle || '分享了一条动态';
    if (rawTitle && rawSnippet && !rawSnippet.includes(rawTitle)) {
      snippet = `${rawTitle}\n${rawSnippet}`;
    }
    const cleanSnippet = snippet
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trimEnd())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const candidates = collectShareRecipients();
    const activeIm = str(vm.imessage && vm.imessage.activeContact).trim();
    const defaultRecipient = (activeIm && candidates.includes(activeIm)) ? activeIm : (candidates[0] || '');
    ui.shareSheet = {
      item: {
        appId,
        appLabel,
        itemId,
        author,
        title: rawTitle,
        snippet: cleanSnippet,
        isLive: Boolean(src.isLive || appId === 'live'),
      },
      recipient: defaultRecipient,
      note: '',
      customMode: !defaultRecipient,
      customName: '',
    };
    paint(true);
  }

  function confirmShareToIMessage() {
    const sh = ui.shareSheet;
    if (!sh || !sh.item) return;

    if (!sh.customMode && sh.recipient === AI_SHARE_RECIPIENT) {
      const aiBrandKey = vm.desktop.aiBrand === 'gemini' ? 'gemini' : 'chatgpt';
      const aiBrandName = aiBrandKey === 'gemini' ? 'Gemini' : 'ChatGPT';
      const cleanNote = str(sh.note).trim();

      ui.shareSheet = null;
      if (vm.ai) {
        const curActive = arr(vm.ai.threads).find((t) => str(t.id) === vm.ai.activeThreadId);
        if (!curActive || curActive.mode !== 'user') {
          const recentUser = arr(vm.ai.threads).find((t) => t && t.mode === 'user');
          if (recentUser) {
            vm.ai.activeThreadId = str(recentUser.id);
          }
          vm.ai.mode = 'user';
        }
      }
      emit('onEnsureAiUserThread');
      aiSubApp.setSharedQuote({
        appLabel: str(sh.item.appLabel).trim() || '分享',
        author: str(sh.item.author).trim(),
        snippet: str(sh.item.snippet || '分享了一条动态'),
        note: cleanNote,
        focus: true,
      });
      switchScreen('ai');
      try {
        const aiInp = findFocusKey('composer-input', 'data-ai-focus');
        if (aiInp && typeof aiInp.focus === 'function') {
          aiInp.focus({ preventScroll: false });
          if (typeof aiInp.setSelectionRange === 'function' && typeof aiInp.value === 'string') {
            aiInp.setSelectionRange(aiInp.value.length, aiInp.value.length);
          }
        }
      } catch (_) { /* ignore */ }
      notifyIsland(`已转入 ${aiBrandName} 输入框 · 可补话或搭配 @技能 发送`, 'success');
      return;
    }

    const recipient = (sh.customMode ? str(sh.customName).trim() : str(sh.recipient).trim()).slice(0, 30);
    if (!recipient) {
      notifyIsland('请先选择或输入要转发给谁', 'info');
      sh.customMode = true;
      ui.focusRequest = 'share-custom-name';
      paint(true);
      return;
    }
    if (!vm.imessage.contacts.some((c) => c.name === recipient)) {
      vm.imessage.contacts.unshift({
        name: recipient,
        time: '刚刚',
        original: '',
        translation: '',
        unread: false,
        translatedMessageIds: [],
        messages: [],
      });
      emit('onCreateIMessageContact', { name: recipient });
    }
    const token = formatIMessageShareToken({
      appId: sh.item.appId,
      appLabel: sh.item.appLabel,
      author: sh.item.author,
      snippet: sh.item.snippet,
      itemId: sh.item.itemId,
    });
    const draft = getImDraft(recipient);
    draft.parts.push(token);
    const cleanNote = str(sh.note).trim();
    if (cleanNote) draft.parts.push(cleanNote);

    ui.shareSheet = null;
    ui.imFilterMenu = false;
    ui.imMoreMenu = false;
    ui.imComposeOpen = false;
    vm.imessage.activeContact = recipient;
    const targetContact = vm.imessage.contacts.find((c) => c.name === recipient);
    if (targetContact && targetContact.unread) {
      targetContact.unread = false;
      vm.imessage.unreadCount = Math.max(0, vm.imessage.contacts.filter((x) => x.unread).length);
    }
    emit('onSelectIMessageContact', recipient);
    ui.imAutoScroll = true;
    ui.focusRequest = 'im-input';
    switchScreen('imessage');
    notifyIsland(`已塞进与 ${recipient} 的聊天框 · 点绿键发送`, 'success');
  }

  function renderShareBrandBadge(appId, appLabel, isLive) {
    const cleanId = oneOf(appId, ['weibo', 'wechat', 'forum', 'facebook', 'x', 'live', 'ai'], 'weibo');
    const label = str(appLabel).trim() || SHARE_APP_LABELS[cleanId] || '动态';
    const liveFlag = Boolean(isLive || cleanId === 'live');
    return h('span', { class: `st-cp-share-badge st-cp-share-badge--${cleanId}` },
      liveFlag ? h('span', { class: 'st-cp-share-badge__livedot', 'aria-hidden': 'true' }) : null,
      h('span', { text: label }));
  }

  function buildShareSheetOverlay() {
    const sh = ui.shareSheet;
    if (!sh || !sh.item) return null;
    const aiBrandKey = vm.desktop.aiBrand === 'gemini' ? 'gemini' : 'chatgpt';
    const aiBrandName = aiBrandKey === 'gemini' ? 'Gemini' : 'ChatGPT';
    const isAiSelected = !sh.customMode && sh.recipient === AI_SHARE_RECIPIENT;
    const candidates = collectShareRecipients();
    if (!sh.customMode && sh.recipient && sh.recipient !== AI_SHARE_RECIPIENT && !candidates.includes(sh.recipient)) {
      candidates.unshift(sh.recipient);
    }

    const customInput = sh.customMode
      ? h('input', {
        class: 'st-cp-input st-cp-share-custom',
        type: 'text',
        maxlength: '30',
        placeholder: '输入任意角色名…',
        'aria-label': '自定义收件人名字',
        'data-cp-focus': 'share-custom-name',
        value: str(sh.customName),
      })
      : null;
    if (customInput) {
      customInput.addEventListener('input', () => { sh.customName = customInput.value; });
      customInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing && !composing) {
          e.preventDefault();
          confirmShareToIMessage();
        }
      });
    }

    const noteInput = h('input', {
      class: 'st-cp-input st-cp-share-note',
      type: 'text',
      maxlength: '160',
      placeholder: isAiSelected
        ? '顺手补一句想让 AI 参谋的话（可选，如：帮我高情商回他）…'
        : '顺手附言（可选，会一起暂存进聊天框）…',
      'aria-label': '转发附言',
      'data-cp-focus': 'share-note',
      value: str(sh.note),
    });
    noteInput.addEventListener('input', () => { sh.note = noteInput.value; });
    noteInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && !composing) {
        e.preventDefault();
        confirmShareToIMessage();
      }
    });

    const aiAvatarImg = nativeIconImg(aiBrandKey);
    const aiContactNode = h('button', {
      type: 'button',
      class: `st-cp-share-contact st-cp-share-contact--ai${isAiSelected ? ' is-selected' : ''}`,
      'aria-pressed': isAiSelected ? 'true' : 'false',
      'aria-label': `✦ AI 助手（${aiBrandName}）`,
      title: '✦ AI 助手（ChatGPT / Gemini）· 转发到随身 AI 输入框',
      'data-cp-focus': `share-to:${AI_SHARE_RECIPIENT}`,
      onclick: () => {
        sh.customMode = false;
        sh.recipient = AI_SHARE_RECIPIENT;
        paint(true);
      },
    },
    h('span', { class: 'st-cp-share-contact__ring' },
      h('span', { class: 'st-cp-share-contact__avatar st-cp-share-contact__avatar--ai' },
        aiAvatarImg || h('span', { text: '✦' })),
      isAiSelected ? h('span', { class: 'st-cp-share-contact__check', 'aria-hidden': 'true' }, icon('check')) : null),
    h('span', { class: 'st-cp-share-contact__name', text: '✦ AI 助手' }));

    const isFromAi = sh.item.appId === 'ai';
    const contactNodes = [
      ...(isFromAi ? [] : [aiContactNode]),
      ...candidates.map((name) => {
        const selected = !sh.customMode && sh.recipient === name;
        const avSpan = h('span', { class: `st-cp-share-contact__avatar st-cp-imapp-avatar-tone-${imAvatarTone(name)}`, text: imFirstLetter(name) });
        attachCustomAvatarImg(avSpan, resolveCustomAvatarUrl(vm.prefs, { name }));
        return h('button', {
          type: 'button',
          class: `st-cp-share-contact${selected ? ' is-selected' : ''}`,
          'aria-pressed': selected ? 'true' : 'false',
          'data-cp-focus': `share-to:${name}`,
          onclick: () => {
            sh.customMode = false;
            sh.recipient = name;
            paint(true);
          },
        },
        h('span', { class: 'st-cp-share-contact__ring' },
          avSpan,
          selected ? h('span', { class: 'st-cp-share-contact__check', 'aria-hidden': 'true' }, icon('check')) : null),
        h('span', { class: 'st-cp-share-contact__name', text: name }));
      }),
    ];

    contactNodes.push(h('button', {
      type: 'button',
      class: `st-cp-share-contact st-cp-share-contact--new${sh.customMode ? ' is-selected' : ''}`,
      'aria-pressed': sh.customMode ? 'true' : 'false',
      'data-cp-focus': 'share-new-toggle',
      onclick: () => {
        sh.customMode = !sh.customMode;
        if (sh.customMode) ui.focusRequest = 'share-custom-name';
        paint(true);
      },
    },
    h('span', { class: 'st-cp-share-contact__ring' },
      h('span', { class: 'st-cp-share-contact__avatar' }, icon('plus')),
      sh.customMode ? h('span', { class: 'st-cp-share-contact__check', 'aria-hidden': 'true' }, icon('check')) : null),
    h('span', { class: 'st-cp-share-contact__name', text: '新联系人' })));

    const sheet = h('div', {
      class: 'st-cp-share-sheet',
      role: 'dialog',
      'aria-label': '转发到信息或 AI 助手',
      onclick: (e) => e.stopPropagation(),
    },
    h('span', { class: 'st-cp-share-sheet__grabber', 'aria-hidden': 'true' }),
    h('div', { class: 'st-cp-share-sheet__head' },
      h('span', { class: 'st-cp-share-sheet__title', text: isFromAi ? '转发 AI 内容到信息' : '转发到信息 / AI 助手' }),
      h('button', {
        type: 'button',
        class: 'st-cp-share-sheet__close',
        'aria-label': '关闭转发面板',
        'data-cp-focus': 'share-close',
        onclick: () => { ui.shareSheet = null; paint(true); },
      }, icon('close'))),
    h('div', { class: 'st-cp-share-preview' },
      h('div', { class: 'st-cp-share-preview__top' },
        renderShareBrandBadge(sh.item.appId, sh.item.appLabel, sh.item.isLive),
        h('span', { class: 'st-cp-share-preview__author', text: sh.item.author })),
      h('div', { class: `st-cp-share-preview__snippet${(isFromAi || sh.item.snippet.includes('\n') || sh.item.snippet.length > 90) ? ' is-multiline' : ''}`, text: sh.item.snippet })),
    h('div', { class: 'st-cp-share-contacts', role: 'group', 'aria-label': '选择转发收件人' }, contactNodes),
    customInput,
    noteInput,
    h('button', {
      type: 'button',
      class: 'st-cp-share-submit',
      'data-cp-focus': 'share-confirm',
      onclick: confirmShareToIMessage,
    }, icon('send'), h('span', { text: isAiSelected ? `塞进 ${aiBrandName} 输入框并跳转` : '塞进聊天框并跳转' })));

    const scrollShareSheetControlsIntoView = (targetInput) => {
      if (!sheet || !sheet.isConnected || !ui.shareSheet) return;
      if (doc && doc.activeElement && sheet.contains(doc.activeElement) && doc.activeElement !== targetInput) return;
      const maxScroll = sheet.scrollHeight - sheet.clientHeight;
      if (maxScroll <= 1) return;
      let nextTop = maxScroll;
      if (targetInput && typeof targetInput.getBoundingClientRect === 'function' && typeof sheet.getBoundingClientRect === 'function') {
        const sheetRect = sheet.getBoundingClientRect();
        const inputRect = targetInput.getBoundingClientRect();
        if (sheetRect.height > 0 && inputRect.height > 0) {
          const inputTopInSheet = (inputRect.top - sheetRect.top) + sheet.scrollTop;
          nextTop = Math.min(maxScroll, Math.max(0, Math.round(inputTopInSheet - 8)));
        }
      }
      if (nextTop > sheet.scrollTop) {
        if (typeof sheet.scrollTo === 'function') {
          try {
            sheet.scrollTo({ top: nextTop, behavior: 'smooth' });
            return;
          } catch (_) { /* fallback to scrollTop */ }
        }
        sheet.scrollTop = nextTop;
      }
    };

    const bindShareInputFocusScroll = (inp) => {
      if (!inp) return;
      let t1 = 0;
      let t2 = 0;
      let vvBound = null;
      const timerHost = win || globalThis;
      const cleanup = () => {
        if (t1) { timerHost.clearTimeout(t1); t1 = 0; }
        if (t2) { timerHost.clearTimeout(t2); t2 = 0; }
        if (vvBound && vvBound.vv) {
          vvBound.vv.removeEventListener('resize', vvBound.fn);
          vvBound = null;
        }
      };
      inp.addEventListener('focus', () => {
        cleanup();
        if (win && typeof win.requestAnimationFrame === 'function') {
          win.requestAnimationFrame(() => scrollShareSheetControlsIntoView(inp));
        } else {
          scrollShareSheetControlsIntoView(inp);
        }
        t1 = timerHost.setTimeout(() => {
          t1 = 0;
          scrollShareSheetControlsIntoView(inp);
        }, 90);
        t2 = timerHost.setTimeout(() => {
          t2 = 0;
          scrollShareSheetControlsIntoView(inp);
        }, 240);
        if (win && win.visualViewport && typeof win.visualViewport.addEventListener === 'function') {
          const onVvResize = () => {
            if (!sheet.isConnected || !ui.shareSheet) {
              cleanup();
              return;
            }
            scrollShareSheetControlsIntoView(inp);
          };
          win.visualViewport.addEventListener('resize', onVvResize, { passive: true });
          vvBound = { vv: win.visualViewport, fn: onVvResize };
        }
      });
      inp.addEventListener('blur', cleanup);
    };

    bindShareInputFocusScroll(customInput);
    bindShareInputFocusScroll(noteInput);

    return h('div', {
      class: 'st-cp-share-backdrop',
      onclick: () => { ui.shareSheet = null; paint(true); },
    }, sheet);
  }

  function jumpToSharedSource(parsed) {
    if (!parsed || !parsed.isShare) return;
    const appId = oneOf(str(parsed.appId).trim(), ['weibo', 'wechat', 'forum', 'facebook', 'x', 'live', 'ai'], 'weibo');
    const targetId = str(parsed.targetId).trim();
    if (appId === 'ai') {
      if (targetId && vm.ai) {
        vm.ai.activeThreadId = targetId;
        emit('onSelectAiThread', { threadId: targetId });
      }
      switchScreen('ai');
      return;
    }
    if (appId === 'weibo') {
      if (/^self:(?:main|alt)$/i.test(targetId)) {
        const targetMode = targetId.toLowerCase().endsWith(':alt') ? 'alt' : 'main';
        ui.activeReplyPostId = '';
        ui.weiboVisitor = null;
        ui.weiboNavStack = [];
        ui.relationEditing = '';
        ui.weiboTab = 'me';
        if (vm.weibo.activeAccount !== targetMode) switchAccount(targetMode);
        switchScreen('weibo');
        return;
      }
      if (/^profile:/i.test(targetId)) {
        const targetName = decodeWeiboProfileAnchor(targetId);
        if (targetName) {
          openWeiboPersonProfile({ name: targetName });
          return;
        }
      }
      if (/主页/.test(str(parsed.appLabel)) && str(parsed.author).trim()) {
        const rawAuthor = str(parsed.author).replace(/\s*[（(]@[^)）]+[)）]\s*$/, '').trim();
        if (rawAuthor) {
          openWeiboPersonProfile({ name: rawAuthor });
          return;
        }
      }
      ui.activeReplyPostId = '';
      ui.weiboVisitor = null;
      ui.weiboNavStack = [];
      ui.topicFilter = '';
      ui.personFilter = null;
      ui.weiboTab = 'feed';
      if (targetId) ui.expanded.add(targetId);
      switchScreen('weibo');
      return;
    }
    if (appId === 'forum') {
      if (targetId) {
        vm.forum.activePostId = targetId;
        emit('onSelectForumPost', { postId: targetId });
      }
      switchScreen('forum');
      return;
    }
    if (appId === 'x') {
      if (targetId && xSubApp && typeof xSubApp.openPost === 'function') {
        try { xSubApp.openPost(targetId); } catch (_) { /* ignore */ }
      }
      switchScreen('x');
      return;
    }
    if (appId === 'live') {
      if (targetId) emit('onSelectLiveRoom', { roomId: targetId });
      switchScreen('live');
      return;
    }
    switchScreen(appId);
  }

  function getActiveImCurrency() {
    const def = vm.prefs.defaultLanguage === 'en' ? '$' : '¥';
    return oneOf(ui.imCurrency, CURRENCY_LIST, def);
  }

  function resolveIncomingMoney(contactName, msg, parsedMoney, action) {
    const resolved = action === 'returned' ? 'returned' : 'accepted';
    if (msg) msg.moneyStatus = resolved;
    paint(true);
    emit('onResolveIMessageMoney', {
      contactName,
      messageId: msg ? msg.id : '',
      action: resolved,
    });
    const amt = (parsedMoney && parsedMoney.displayAmount) || '';
    if (resolved === 'returned') {
      notifyIsland(`已退回 ${amt}`.trim(), 'info');
    } else if (parsedMoney && parsedMoney.kind === 'redpacket') {
      notifyIsland(`已拆开红包 ${amt}`.trim(), 'success');
    } else {
      notifyIsland(`已收款 ${amt}`.trim(), 'success');
    }
  }

  function imHash(text) {
    let hash = 2166136261;
    const s = str(text);
    for (let i = 0; i < s.length; i += 1) {
      hash ^= s.charCodeAt(i);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return (hash >>> 0).toString(36);
  }
  function imAvatarTone(name) {
    return Math.abs(parseInt(imHash(str(name || 'I')), 36) || 0) % 6;
  }
  function imFirstLetter(name) {
    const v = str(name || 'I').trim();
    const m = v.match(/[A-Za-z0-9]/);
    if (m) return m[0].toUpperCase();
    return Array.from(v)[0] || 'I';
  }
  function getImDraft(contactName) {
    const key = str(contactName);
    if (!ui.imDrafts[key]) {
      ui.imDrafts[key] = {
        text: '',
        parts: [],
        replyQuote: null,
        photoOpen: false,
        attachTab: 'photo',
        photoCaption: '',
        photoUrl: '',
        photoUrlInput: '',
        transferAmount: '',
        transferNote: '',
        redpacketAmount: '',
        redpacketNote: '',
      };
    }
    return ui.imDrafts[key];
  }
  function normalizeImDraftPart(part) {
    if (typeof part === 'string') {
      const text = part.trim();
      return text ? text : null;
    }
    if (isObj(part)) {
      const imageUrl = sanitizeIMessageImageUrl(part.imageUrl);
      const quote = typeof normalizeIMessageQuote === 'function' ? normalizeIMessageQuote(part.quote) : null;
      const rawText = str(part.text).trim();
      const text = rawText || (imageUrl ? '[图片：照片]' : '');
      if (!text && !imageUrl) return null;
      if (imageUrl || quote) {
        return {
          text,
          ...(imageUrl ? { imageUrl } : {}),
          ...(part.hasUserCaption !== undefined ? { hasUserCaption: Boolean(part.hasUserCaption) } : {}),
          ...(quote ? { quote } : {}),
        };
      }
      return text;
    }
    return null;
  }
  function collectIMessagePeopleCandidates(excludeNames = []) {
    const selfSet = new Set(
      ['我', 'me', 'self', '{{user}}', str(vm.userName).trim(), ...excludeNames]
        .map((s) => str(s).trim().toLowerCase())
        .filter(Boolean)
    );
    const seen = new Set();
    const out = [];
    const addPerson = (raw) => {
      const n = str(raw).trim();
      if (!n || n.length > 36) return;
      const k = n.toLowerCase();
      if (selfSet.has(k) || seen.has(k)) return;
      seen.add(k);
      out.push(n);
    };
    addPerson(vm.charName);
    for (const c of arr(vm.imessage && vm.imessage.contacts)) {
      if (!c) continue;
      if (c.isGroup) {
        for (const gm of arr(c.members)) addPerson(gm);
      } else {
        addPerson(c.name);
      }
    }
    for (const c of arr(vm.contacts && vm.contacts.items)) addPerson(c && c.name);
    for (const c of arr(vm.weibo && vm.weibo.contacts && vm.weibo.contacts.main)) addPerson(c && c.name);
    for (const p of arr(vm.x && vm.x.profiles)) addPerson(p && p.name);
    for (const p of arr(vm.facebook && vm.facebook.people)) {
      if (p && p.id !== 'me') addPerson(p.name);
    }
    return out;
  }
  function renderIMessageGroupAvatar(members, variant = 'home') {
    const list = arr(members).filter(Boolean);
    const entries = list.slice(0, 4).map((mName) => ({ name: mName, isMe: false }));
    if (entries.length >= 2 && entries.length < 4) {
      const meLabel = str(vm.userName).trim() || '我';
      if (!entries.some((it) => it.name.toLowerCase() === meLabel.toLowerCase())) {
        entries.push({ name: meLabel, isMe: true });
      }
    }
    const shown = entries.length ? entries.slice(0, 4) : [{ name: '群', isMe: false }, { name: '聊', isMe: false }];
    const countCls = `st-cp-imapp-group-avatar--n${Math.min(4, Math.max(2, shown.length))}`;
    const tiles = shown.map((item) => {
      const mName = item.name;
      const tile = h('span', {
        class: `st-cp-imapp-group-avatar__tile st-cp-imapp-avatar-tone-${imAvatarTone(mName)}`,
        text: imFirstLetter(mName),
      });
      const avUrl = item.isMe
        ? (resolveCustomAvatarUrl(vm.prefs, { key: 'me:main', name: mName }) || resolveCustomAvatarUrl(vm.prefs, { name: mName }))
        : resolveCustomAvatarUrl(vm.prefs, { name: mName });
      attachCustomAvatarImg(tile, avUrl);
      return tile;
    });
    return h('div', {
      class: `st-cp-imapp-group-avatar st-cp-imapp-group-avatar--${variant} ${countCls}`,
      'aria-hidden': 'true',
    }, tiles);
  }
  function compressImageFileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file || typeof FileReader === 'undefined') {
        reject(new Error('当前环境不支持读取本地图片'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        if (!win || typeof win.Image !== 'function' || !doc) {
          const clean = sanitizeIMessageImageUrl(rawDataUrl);
          if (clean) resolve(clean);
          else reject(new Error('图片体积过大，请换一张小一点的图'));
          return;
        }
        const img = new win.Image();
        img.onerror = () => reject(new Error('图片解码失败'));
        img.onload = () => {
          try {
            const maxSide = 960;
            const maxEncodedLen = 420000;
            const w = Math.max(1, img.naturalWidth || img.width || maxSide);
            const hgt = Math.max(1, img.naturalHeight || img.height || maxSide);
            const scale = Math.min(1, maxSide / Math.max(1, w, hgt));
            const cw = Math.max(1, Math.round(w * scale));
            const ch = Math.max(1, Math.round(hgt * scale));
            const canvas = doc.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext && canvas.getContext('2d');
            if (!ctx) {
              const clean = sanitizeIMessageImageUrl(rawDataUrl);
              if (clean) resolve(clean);
              else reject(new Error('当前浏览器不支持压缩图片'));
              return;
            }

            const drawHighQuality = (destCtx) => {
              destCtx.imageSmoothingEnabled = true;
              destCtx.imageSmoothingQuality = 'high';
              if (Math.max(w, hgt) <= Math.max(cw, ch) * 1.75) {
                destCtx.drawImage(img, 0, 0, cw, ch);
                return;
              }
              let curW = Math.max(cw, Math.round(w * 0.5));
              let curH = Math.max(ch, Math.round(hgt * 0.5));
              let stepCanvas = doc.createElement('canvas');
              stepCanvas.width = curW;
              stepCanvas.height = curH;
              let stepCtx = stepCanvas.getContext && stepCanvas.getContext('2d');
              if (!stepCtx) {
                destCtx.drawImage(img, 0, 0, cw, ch);
                return;
              }
              stepCtx.imageSmoothingEnabled = true;
              stepCtx.imageSmoothingQuality = 'high';
              stepCtx.drawImage(img, 0, 0, curW, curH);
              while (Math.max(curW, curH) > Math.max(cw, ch) * 1.75) {
                const nextW = Math.max(cw, Math.round(curW * 0.5));
                const nextH = Math.max(ch, Math.round(curH * 0.5));
                const nextCanvas = doc.createElement('canvas');
                nextCanvas.width = nextW;
                nextCanvas.height = nextH;
                const nextCtx = nextCanvas.getContext && nextCanvas.getContext('2d');
                if (!nextCtx) break;
                nextCtx.imageSmoothingEnabled = true;
                nextCtx.imageSmoothingQuality = 'high';
                nextCtx.drawImage(stepCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
                stepCanvas = nextCanvas;
                stepCtx = nextCtx;
                curW = nextW;
                curH = nextH;
              }
              destCtx.drawImage(stepCanvas, 0, 0, curW, curH, 0, 0, cw, ch);
            };

            let out = '';
            try {
              ctx.clearRect(0, 0, cw, ch);
              drawHighQuality(ctx);
              for (const q of [0.86, 0.78, 0.68]) {
                const webp = canvas.toDataURL('image/webp', q);
                if (typeof webp === 'string' && webp.startsWith('data:image/webp') && webp.length <= maxEncodedLen) {
                  out = webp;
                  break;
                }
              }
            } catch (_) { /* fallback to jpeg */ }
            if (!out) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, cw, ch);
              drawHighQuality(ctx);
              for (const q of [0.86, 0.76, 0.64]) {
                out = canvas.toDataURL('image/jpeg', q);
                if (out.length <= maxEncodedLen) break;
              }
            }
            const clean = sanitizeIMessageImageUrl(out);
            if (!clean) reject(new Error('压缩后图片仍超出大小限制'));
            else resolve(clean);
          } catch (err) {
            const clean = sanitizeIMessageImageUrl(rawDataUrl);
            if (clean) resolve(clean);
            else reject(err);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }
  function appendSafeLinkText(el, text) {
    const v = str(text);
    const re = /(https?:\/\/[^\s]+)/g;
    let last = 0;
    let m;
    while ((m = re.exec(v)) !== null) {
      if (m.index > last) el.appendChild(doc.createTextNode(v.slice(last, m.index)));
      const url = m[0];
      const a = h('a', {
        class: 'st-cp-imapp-message-link',
        href: url,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: url,
      });
      el.appendChild(a);
      last = re.lastIndex;
    }
    if (last < v.length) el.appendChild(doc.createTextNode(v.slice(last)));
  }

  function selectIMessageContact(contactName) {
    const name = str(contactName).trim();
    ui.imSelectMode = false;
    ui.imSelectedIds.clear();
    ui.imActionBubble = null;
    ui.imFlashMsgId = '';
    ui.imFilterMenu = false;
    ui.imMoreMenu = false;
    ui.imComposeOpen = false;
    ui.imDetailOpen = false;
    ui.imProfileEditing = false;
    ui.imRelationshipEditing = false;
    ui.imMemoryEntryForm = null;
    ui.imMatterEditing = null;
    ui.imGroupDetailAddInput = '';
    vm.imessage.activeContact = name;
    if (name) {
      const c = vm.imessage.contacts.find((x) => x.name === name);
      if (c) {
        vm.imessage.activeContactId = c.id || '';
        if (c.unread) {
          c.unread = false;
          vm.imessage.unreadCount = Math.max(0, vm.imessage.contacts.filter((x) => x.unread).length);
        }
      }
      ui.imAutoScroll = true;
    } else {
      vm.imessage.activeContactId = '';
    }
    paint(true);
    emit('onSelectIMessageContact', name);
  }
  function setIMessageFilter(filter) {
    const f = oneOf(filter, ['all', 'unread'], 'all');
    ui.imFilterMenu = false;
    ui.imMoreMenu = false;
    vm.imessage.filter = f;
    ui.scroll['imessage:list'] = 0;
    paint(true);
    emit('onSetIMessageFilter', f);
  }
  function markAllIMessageRead() {
    ui.imFilterMenu = false;
    ui.imMoreMenu = false;
    for (const c of vm.imessage.contacts) c.unread = false;
    vm.imessage.unreadCount = 0;
    paint(true);
    emit('onMarkAllIMessageRead');
  }
  function submitNewIMessageContact() {
    const name = str(ui.imNewContact).trim().slice(0, 30);
    if (!name) {
      notifyIsland('先输入联系人名字吧', 'info');
      ui.focusRequest = 'im-new-name';
      paint(true);
      return;
    }
    ui.imNewContact = '';
    ui.imComposeOpen = false;
    ui.imAutoScroll = true;
    if (!vm.imessage.contacts.some((c) => c.name === name)) {
      vm.imessage.contacts.unshift({ name, isGroup: false, members: [], time: '刚刚', original: '', translation: '', unread: false, translatedMessageIds: [], messages: [] });
    }
    vm.imessage.activeContact = name;
    paint(true);
    emit('onCreateIMessageContact', { name });
  }
  function addDraftGroupMembersFromText(rawText) {
    const chunks = str(rawText).split(/[,，、;/／\r\n]+/).map((s) => s.trim().slice(0, 32)).filter(Boolean);
    if (!chunks.length) return false;
    const selfLower = new Set(['我', 'me', 'self', str(vm.userName).trim().toLowerCase()].filter(Boolean));
    let added = false;
    for (const item of chunks) {
      const lower = item.toLowerCase();
      if (selfLower.has(lower)) continue;
      if (!ui.imGroupMembersDraft.some((m) => m.toLowerCase() === lower)) {
        ui.imGroupMembersDraft.push(item);
        added = true;
      }
    }
    return added;
  }
  function toggleDraftGroupMember(memberName) {
    const clean = str(memberName).trim().slice(0, 32);
    if (!clean) return;
    const idx = ui.imGroupMembersDraft.findIndex((m) => m.toLowerCase() === clean.toLowerCase());
    if (idx >= 0) ui.imGroupMembersDraft.splice(idx, 1);
    else ui.imGroupMembersDraft.push(clean);
    paint(true);
  }
  function submitNewIMessageGroup() {
    if (str(ui.imGroupMemberInput).trim()) {
      addDraftGroupMembersFromText(ui.imGroupMemberInput);
      ui.imGroupMemberInput = '';
    }
    const members = ui.imGroupMembersDraft.slice(0, 16);
    if (members.length < 2) {
      notifyIsland('群聊请至少点选或输入 2 位成员', 'info');
      ui.focusRequest = 'im-group-member-inp';
      paint(true);
      return;
    }
    const customTitle = str(ui.imGroupNameDraft).trim().slice(0, 36);
    const title = customTitle || `${members.slice(0, 3).join('、')}${members.length > 3 ? ` 等${members.length}人` : ''}`;
    ui.imGroupNameDraft = '';
    ui.imGroupMembersDraft = [];
    ui.imGroupMemberInput = '';
    ui.imComposeOpen = false;
    ui.imAutoScroll = true;
    emit('onCreateIMessageGroup', { name: title, members });
    if (vm.imessage.activeContact !== title) {
      const found = vm.imessage.contacts.find((c) => c.isGroup && c.name === title);
      if (found) vm.imessage.activeContact = found.name;
    }
    paint(true);
  }
  function toggleIMessageTranslation(contactName, messageId) {
    const c = vm.imessage.contacts.find((x) => x.name === contactName);
    if (c) {
      const idx = c.translatedMessageIds.indexOf(messageId);
      if (idx >= 0) c.translatedMessageIds.splice(idx, 1);
      else c.translatedMessageIds.push(messageId);
    }
    paint(true);
    emit('onToggleIMessageTranslation', { contactName, messageId });
  }
  function buildQuoteFromIMessage(msg, contact) {
    if (!msg) return null;
    const senderLabel = msg.side === 'me'
      ? (str(vm.userName).trim() || '我')
      : (str(msg.sender).trim() || (contact && !contact.isGroup ? contact.name : '群成员'));
    const snippet = typeof summarizeIMessageTextForQuote === 'function'
      ? summarizeIMessageTextForQuote(msg.original, { hasImageUrl: Boolean(msg.imageUrl) })
      : str(msg.original).replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!snippet) return null;
    return {
      messageId: str(msg.id).trim(),
      sender: senderLabel,
      text: snippet,
    };
  }
  function activateIMessageQuote(contactName, msg, contact) {
    const q = buildQuoteFromIMessage(msg, contact);
    if (!q) return;
    const d = getImDraft(contactName);
    d.replyQuote = q;
    ui.imActionBubble = null;
    ui.imPointerHoldingMenu = false;
    ui.imSuppressClickUntil = 0;
    ui.imSuppressClickRowId = '';
    ui.focusRequest = 'im-input';
    paint(true);
  }
  function clearIMessageQuote(contactName, focusInput = true) {
    const d = getImDraft(contactName);
    if (!d.replyQuote) return;
    d.replyQuote = null;
    if (focusInput) ui.focusRequest = 'im-input';
    paint(true);
  }
  function collectIMessageParts(contactName) {
    const d = getImDraft(contactName);
    const parts = d.parts.map(normalizeImDraftPart).filter(Boolean);
    const pendingImgUrl = sanitizeIMessageImageUrl(d.photoUrl || d.photoUrlInput);
    const pendingCap = str(d.photoCaption).trim();
    let activeQuote = d.replyQuote && typeof normalizeIMessageQuote === 'function'
      ? normalizeIMessageQuote(d.replyQuote)
      : null;
    if (pendingImgUrl || (d.photoOpen && d.attachTab === 'photo' && pendingCap)) {
      const finalCap = pendingCap || '分享了一张照片';
      parts.push({
        text: `[图片：${finalCap}]`,
        ...(pendingImgUrl ? { imageUrl: pendingImgUrl } : {}),
        hasUserCaption: Boolean(pendingCap),
        ...(activeQuote ? { quote: activeQuote } : {}),
      });
      activeQuote = null;
    }
    const cur = str(d.text).trim();
    if (cur) {
      parts.push(activeQuote ? { text: cur, quote: activeQuote } : cur);
    } else if (activeQuote && parts.length > 0) {
      const lastIdx = parts.length - 1;
      const tail = parts[lastIdx];
      if (typeof tail === 'string') {
        parts[lastIdx] = { text: tail, quote: activeQuote };
      } else if (isObj(tail) && !tail.quote) {
        parts[lastIdx] = { ...tail, quote: activeQuote };
      }
    }
    return parts;
  }
  async function submitIMessage(contactName) {
    const parts = collectIMessageParts(contactName);
    if (!parts.length) {
      notifyIsland('先输入内容再发送吧', 'info');
      return;
    }
    if (ui.pending.imessage || vm.isGenerating) return;
    const deliveryMode = 'silent_refresh';
    const draft = getImDraft(contactName);
    const snapText = draft.text;
    const snapParts = draft.parts.slice();
    const snapQuote = draft.replyQuote ? { ...draft.replyQuote } : null;
    const snapPhoto = {
      photoOpen: draft.photoOpen,
      photoCaption: draft.photoCaption,
      photoUrl: draft.photoUrl,
      photoUrlInput: draft.photoUrlInput,
    };
    const prevContact = vm.imessage.contacts.find((c) => c.name === contactName);
    const prevMsgCount = prevContact && Array.isArray(prevContact.messages) ? prevContact.messages.length : 0;
    draft.text = '';
    draft.parts = [];
    draft.replyQuote = null;
    draft.photoCaption = '';
    draft.photoUrl = '';
    draft.photoUrlInput = '';
    draft.photoOpen = false;
    const reqChatEpoch = ui.chatEpoch;
    ui.pending.imessage = true;
    ui.imAutoScroll = true;
    const seq = ui.islandSeq;
    paint(true);
    try {
      await callAsync('onSendIMessage', { contactName, parts, deliveryMode });
      if (ui.chatEpoch !== reqChatEpoch) return;
      ui.imAutoScroll = true;
      if (ui.islandSeq === seq) {
        notifyIsland('已发送', 'success');
      }
    } catch (err) {
      if (ui.chatEpoch !== reqChatEpoch) return;
      const afterContact = vm.imessage.contacts.find((c) => c.name === contactName);
      const afterMsgCount = afterContact && Array.isArray(afterContact.messages) ? afterContact.messages.length : 0;
      if (afterMsgCount <= prevMsgCount && !draft.text && draft.parts.length === 0 && !draft.photoUrl) {
        draft.text = snapText;
        draft.parts = snapParts;
        draft.replyQuote = snapQuote;
        draft.photoOpen = snapPhoto.photoOpen;
        draft.photoCaption = snapPhoto.photoCaption;
        draft.photoUrl = snapPhoto.photoUrl;
        draft.photoUrlInput = snapPhoto.photoUrlInput;
      }
      notifyIsland(errText(err, '消息没发出去，稍后再试'), 'error');
    } finally {
      if (ui.chatEpoch === reqChatEpoch) {
        ui.pending.imessage = false;
        paint(true);
      }
    }
  }
  async function submitIMessageFaceTime(contactName) {
    if (ui.pending.imessage || vm.isGenerating) return;
    const parts = collectIMessageParts(contactName);
    const deliveryMode = 'silent_refresh';
    const draft = getImDraft(contactName);
    const snapText = draft.text;
    const snapParts = draft.parts.slice();
    const snapQuote = draft.replyQuote ? { ...draft.replyQuote } : null;
    const snapPhoto = {
      photoOpen: draft.photoOpen,
      photoCaption: draft.photoCaption,
      photoUrl: draft.photoUrl,
      photoUrlInput: draft.photoUrlInput,
    };
    const prevContact = vm.imessage.contacts.find((c) => c.name === contactName);
    const prevMsgCount = prevContact && Array.isArray(prevContact.messages) ? prevContact.messages.length : 0;
    if (parts.length) {
      draft.text = '';
      draft.parts = [];
      draft.replyQuote = null;
      draft.photoCaption = '';
      draft.photoUrl = '';
      draft.photoUrlInput = '';
      draft.photoOpen = false;
    }
    const reqChatEpoch = ui.chatEpoch;
    ui.pending.imessage = true;
    ui.imAutoScroll = true;
    const seq = ui.islandSeq;
    paint(true);
    try {
      await callAsync('onSendIMessageFaceTime', { contactName, parts, deliveryMode });
      if (ui.chatEpoch !== reqChatEpoch) return;
      ui.imAutoScroll = true;
      if (ui.islandSeq === seq) {
        notifyIsland(`已向 ${contactName} 发起 FaceTime`, 'info');
      }
    } catch (err) {
      if (ui.chatEpoch !== reqChatEpoch) return;
      const afterContact = vm.imessage.contacts.find((c) => c.name === contactName);
      const afterMsgCount = afterContact && Array.isArray(afterContact.messages) ? afterContact.messages.length : 0;
      if (parts.length && afterMsgCount <= prevMsgCount && !draft.text && draft.parts.length === 0 && !draft.photoUrl) {
        draft.text = snapText;
        draft.parts = snapParts;
        draft.replyQuote = snapQuote;
        draft.photoOpen = snapPhoto.photoOpen;
        draft.photoCaption = snapPhoto.photoCaption;
        draft.photoUrl = snapPhoto.photoUrl;
        draft.photoUrlInput = snapPhoto.photoUrlInput;
      }
      notifyIsland(errText(err, 'FaceTime 没发出去，稍后再试'), 'error');
    } finally {
      if (ui.chatEpoch === reqChatEpoch) {
        ui.pending.imessage = false;
        paint(true);
      }
    }
  }

  function countUnsummarizedIMessages(contact) {
    const committed = arr(contact && contact.messages).filter((m) => m && !m.pending);
    if (!committed.length) return { committedCount: 0, unsummarizedCount: 0 };
    const anchorId = str(contact && contact.memory && contact.memory.lastSummarizedMsgId).trim();
    if (anchorId) {
      const idx = committed.findIndex((m) => m.id === anchorId);
      if (idx >= 0) return { committedCount: committed.length, unsummarizedCount: committed.length - idx - 1 };
    }
    const prevCount = num(contact && contact.memory && contact.memory.lastSummarizedCount) || 0;
    if (prevCount > 0 && prevCount <= committed.length) {
      return { committedCount: committed.length, unsummarizedCount: committed.length - prevCount };
    }
    return { committedCount: committed.length, unsummarizedCount: committed.length };
  }

  function buildIMessageContactDetail() {
    const im = vm.imessage;
    const contactName = im.activeContact;
    const contact = im.contacts.find((c) => (im.activeContactId && c.id === im.activeContactId) || c.name === contactName)
      || {
        id: im.activeContactId || '',
        directoryContactId: '',
        name: contactName,
        isGroup: false,
        members: [],
        aliases: [],
        profile: { status: 'empty', content: '', revisionPrompt: '', version: 0, updatedAt: 0 },
        memory: { relationshipStatus: '', openMatters: [], longTermEntries: [], lastSummarizedMsgId: '', lastSummarizedCount: 0, updatedAt: 0 },
        messages: [],
      };
    const isGroup = Boolean(contact.isGroup);
    const groupMembers = isGroup ? arr(contact.members) : [];
    const tone = imAvatarTone(contact.name);
    const busy = ui.pending.imessage || vm.isGenerating;
    const tab = oneOf(ui.imDetailTab, ['profile', 'memory', 'settings'], 'profile');
    const imCfg = vm.prefs.imessageConfig;
    const { committedCount, unsummarizedCount } = countUnsummarizedIMessages(contact);
    const activeMattersCount = contact.memory.openMatters.filter((m) => !m.done).length;

    const header = h('header', { class: 'st-cp-imapp-chat-header st-cp-glass' },
      h('button', {
        type: 'button',
        class: 'st-cp-imapp-chat-back',
        'aria-label': '返回聊天对话',
        'data-cp-focus': 'im-detail-back',
        onclick: () => { ui.imDetailOpen = false; paint(true); },
      }, icon('back'), h('span', { class: 'st-cp-imapp-back-txt', text: '聊天' })),
      h('div', { class: 'st-cp-imapp-detail-navtitle', text: isGroup ? '群聊成员与记忆' : '联系人档案与记忆' }),
      h('div', { class: 'st-cp-imapp-chat-right' }, closeBtn()));

    const detailCustomAv = !isGroup ? resolveCustomAvatarUrl(vm.prefs, { name: contact.name }) : '';
    const detailAvBox = isGroup
      ? renderIMessageGroupAvatar(groupMembers, 'detail')
      : (() => {
          const btn = h('button', {
            type: 'button',
            class: `st-cp-im-detail-avatar st-cp-imapp-avatar-tone-${tone} st-cp-avatar-uploadable`,
            title: `点击上传「${contact.name}」的头像`,
            'aria-label': `上传 ${contact.name} 的头像`,
            'data-cp-focus': 'im-detail-avatar-upload',
            onclick: () => openAvatarFilePicker({ targetKey: buildPersonAvatarKey(contact.name), label: contact.name }),
          },
          h('span', { class: 'st-cp-imapp-avatar-letter', text: imFirstLetter(contact.name) }),
          h('span', { class: 'st-cp-avatar-cam-badge', 'aria-hidden': 'true' }, icon('photo')));
          attachCustomAvatarImg(btn, detailCustomAv);
          return btn;
        })();

    const hero = h('section', { class: 'st-cp-im-detail-hero' },
      detailAvBox,
      !isGroup && detailCustomAv ? h('button', {
        type: 'button',
        class: 'st-cp-avatar-reset-link',
        onclick: () => saveAppearancePatch(
          { avatarPatch: { [buildPersonAvatarKey(contact.name)]: '' }, clearShadowedChatAvatar: true },
          `已恢复「${contact.name}」默认头像`,
          'info'
        ),
      }, '恢复默认头像') : null,
      h('div', { class: 'st-cp-im-detail-name', text: contact.name }),
      isGroup
        ? h('div', { class: 'st-cp-im-detail-sub', text: `群成员 (${groupMembers.length}人 + 我)：${groupMembers.join('、')}` })
        : (contact.aliases.length
          ? h('div', { class: 'st-cp-im-detail-sub', text: `曾用名：${contact.aliases.join('、')}` })
          : null),
      h('div', { class: 'st-cp-im-detail-pills' },
        isGroup
          ? h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--const', text: `群聊 · ${groupMembers.length} 位角色` })
          : h('span', { class: `st-cp-wb-pill ${contact.profile.content ? 'st-cp-wb-pill--const' : 'st-cp-wb-pill--muted'}`, text: contact.profile.content ? `已建档 v${contact.profile.version}` : '待首次私聊建档' }),
        h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--scope', text: `长期记忆 ${contact.memory.longTermEntries.length} 条` }),
        activeMattersCount > 0 ? h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--key', text: `待办 ${activeMattersCount} 项` }) : null,
        h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--muted', text: `已存 ${committedCount} 条 · 注入近 ${imCfg.contextMessageCount} 条` })));

    const tabBar = h('div', { class: 'st-cp-im-detail-tabs' },
      segmented([
        { value: 'profile', label: isGroup ? `群成员 (${groupMembers.length})` : '线上人物档案' },
        { value: 'memory', label: `内部记忆 (${contact.memory.longTermEntries.length})` },
        { value: 'settings', label: isGroup ? '群名称与设置' : '会话与设置' },
      ], tab, (v) => { ui.imDetailTab = v; paint(true); }, '切换详情页签', 'im-detail-tab', 'st-cp-seg--block'));

    const bodySections = [hero, tabBar];
    const banners = bannerEls(false);
    if (banners.length) bodySections.unshift(h('div', { class: 'st-cp-imapp-banners' }, banners));

    if (tab === 'profile' && isGroup) {
      const unaddedCandidates = collectIMessagePeopleCandidates(groupMembers);
      const addInp = h('input', {
        class: 'st-cp-input',
        type: 'text',
        maxlength: '48',
        placeholder: '输入角色名字拉人进群（支持顿号/逗号分隔多人）…',
        value: ui.imGroupDetailAddInput,
        'data-cp-focus': 'im-group-add-inp',
      });
      addInp.addEventListener('input', () => { ui.imGroupDetailAddInput = addInp.value; });
      const commitAddGroupMembers = (namesList) => {
        const toAdd = arr(namesList).map((s) => str(s).trim()).filter(Boolean);
        if (!toAdd.length) return;
        ui.imGroupDetailAddInput = '';
        emit('onUpdateIMessageGroupMembers', {
          contactId: contact.id,
          contactName: contact.name,
          addMembers: toAdd,
        });
      };
      addInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing && !composing) {
          e.preventDefault();
          const parsed = str(ui.imGroupDetailAddInput).split(/[,，、;/／]+/).map((s) => s.trim()).filter(Boolean);
          commitAddGroupMembers(parsed);
        }
      });

      const memberRows = groupMembers.map((mName) => {
        const mLower = mName.toLowerCase();
        const singleConv = im.contacts.find((c) => !c.isGroup && c.name.toLowerCase() === mLower);
        const dirEntry = arr(vm.contacts && vm.contacts.items).find((d) => d && str(d.name).trim().toLowerCase() === mLower);
        const avEl = h('button', {
          type: 'button',
          class: `st-cp-imapp-member-row__av st-cp-imapp-avatar-tone-${imAvatarTone(mName)} st-cp-avatar-uploadable`,
          title: `点击上传「${mName}」的头像`,
          onclick: () => openAvatarFilePicker({ targetKey: buildPersonAvatarKey(mName), label: mName }),
        }, imFirstLetter(mName));
        attachCustomAvatarImg(avEl, resolveCustomAvatarUrl(vm.prefs, { name: mName }));
        const subBadges = [
          singleConv && singleConv.profile && singleConv.profile.content ? '已同步单聊声纹档案' : '',
          dirEntry ? (dirEntry.relation || dirEntry.company || '通讯录已录') : '',
        ].filter(Boolean).join(' · ') || '点击左侧头像可自定义照片';

        return h('div', { class: 'st-cp-row st-cp-imapp-member-row' },
          avEl,
          h('div', { class: 'st-cp-row__text' },
            h('span', { class: 'st-cp-row__label', text: mName }),
            h('span', { class: 'st-cp-row__desc', text: subBadges })),
          h('div', { class: 'st-cp-im-item-actions' },
            h('button', {
              type: 'button',
              class: 'st-cp-chip',
              title: `去和 ${mName} 单聊`,
              onclick: () => {
                if (!singleConv) emit('onCreateIMessageContact', { name: mName });
                selectIMessageContact(mName);
              },
            }, '私聊'),
            groupMembers.length > 2 ? h('button', {
              type: 'button',
              class: 'st-cp-chip st-cp-chip--danger',
              'data-cp-focus': `im-group-rm:${mName}`,
              onclick: () => emit('onUpdateIMessageGroupMembers', {
                contactId: contact.id,
                contactName: contact.name,
                removeMember: mName,
              }),
            }, '移出') : null));
      });

      const addSectionRows = [
        h('div', { class: 'st-cp-row st-cp-im-inline-add' },
          addInp,
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
            'data-cp-focus': 'im-group-add-btn',
            onclick: () => {
              const parsed = str(ui.imGroupDetailAddInput).split(/[,，、;/／]+/).map((s) => s.trim()).filter(Boolean);
              commitAddGroupMembers(parsed);
            },
          }, '+ 拉入')),
        unaddedCandidates.length
          ? h('div', { class: 'st-cp-row st-cp-row--stack' },
              h('span', { class: 'st-cp-row__desc', text: '快速点选熟人拉入群聊：' }),
              h('div', { class: 'st-cp-imapp-chipwrap' },
                unaddedCandidates.slice(0, 14).map((cand) => h('button', {
                  type: 'button',
                  class: 'st-cp-chip',
                  'data-cp-focus': `im-group-quickadd:${cand}`,
                  onclick: () => commitAddGroupMembers([cand]),
                }, `+ ${cand}`))))
          : null,
      ].filter(Boolean);

      const groupVibeRows = [];
      if (ui.imProfileEditing) {
        const ta = h('textarea', {
          class: 'st-cp-textarea st-cp-im-detail-textarea',
          rows: '5',
          placeholder: '填写本群关系背景与群聊氛围（选填，例如：“核心项目攻坚工作群，白天聊公事晚上吐槽甲方”或“大学宿舍损友群”）…',
          'data-cp-focus': 'im-profile-editor',
        });
        ta.value = ui.imProfileDraft;
        ta.addEventListener('input', () => { ui.imProfileDraft = ta.value; });
        groupVibeRows.push(h('div', { class: 'st-cp-row st-cp-row--stack' },
          ta,
          h('div', { class: 'st-cp-row__btns' },
            h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', onclick: () => { ui.imProfileEditing = false; paint(true); } }, '取消'),
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
              onclick: () => {
                emit('onSaveIMessageContactProfile', {
                  contactId: contact.id,
                  contactName: contact.name,
                  content: ui.imProfileDraft,
                });
                ui.imProfileEditing = false;
                paint(true);
              },
            }, '保存群设定'))));
      } else {
        groupVibeRows.push(h('div', { class: 'st-cp-row st-cp-row--stack' },
          h('div', { class: 'st-cp-im-detail-cardhead' },
            h('span', { class: 'st-cp-row__label', text: contact.profile.content ? '当前群聊背景与群风设定' : '群聊背景设定（选填）' }),
            h('button', {
              type: 'button',
              class: 'st-cp-chip',
              'data-cp-focus': 'im-profile-edit-btn',
              onclick: () => {
                ui.imProfileDraft = contact.profile.content || '';
                ui.imProfileEditing = true;
                paint(true);
              },
            }, contact.profile.content ? '编辑' : '填写设定')),
          h('div', {
            class: contact.profile.content ? 'st-cp-im-detail-pre' : 'st-cp-row__desc',
            text: contact.profile.content || '系统每次群聊发包会自动读取每位群成员既有的单聊《线上人物档案》声纹与通讯录名片（严格隔离单聊隐私记录）；你也可在此补充本群专属的建群缘由或群内气氛。',
          })));
      }

      bodySections.push(
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: `当前群成员（${groupMembers.length} 位角色 + 我）` }),
          h('div', { class: 'st-cp-group__body' }, memberRows)),
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: '拉人进群' }),
          h('div', { class: 'st-cp-group__body' }, addSectionRows)),
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: '群聊定位与群风设定' }),
          h('div', { class: 'st-cp-group__body' }, groupVibeRows)));
    } else if (tab === 'profile') {
      const hasProfile = Boolean(contact.profile.content);
      const profileCardRows = [];

      if (ui.imProfileEditing) {
        const ta = h('textarea', {
          class: 'st-cp-textarea st-cp-im-detail-textarea',
          rows: '10',
          placeholder: '在此编写或修改该联系人的 iMessage 线上人物档案（身份基调、打字习惯、话题边界等）…',
          'aria-label': '编辑线上人物档案',
          'data-cp-focus': 'im-profile-editor',
        });
        ta.value = ui.imProfileDraft;
        ta.addEventListener('input', () => { ui.imProfileDraft = ta.value; });
        profileCardRows.push(
          h('div', { class: 'st-cp-row st-cp-row--stack' },
            h('span', { class: 'st-cp-row__label', text: '手动编辑线上人物档案' }),
            ta,
            h('div', { class: 'st-cp-row__btns' },
              h('button', {
                type: 'button',
                class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
                onclick: () => { ui.imProfileEditing = false; paint(true); },
              }, '取消'),
              h('button', {
                type: 'button',
                class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
                onclick: () => {
                  emit('onSaveIMessageContactProfile', {
                    contactId: contact.id,
                    contactName: contact.name,
                    content: ui.imProfileDraft,
                  });
                  ui.imProfileEditing = false;
                  paint(true);
                },
              }, '保存档案'))));
      } else {
        profileCardRows.push(
          h('div', { class: 'st-cp-row st-cp-row--stack' },
            h('div', { class: 'st-cp-im-detail-cardhead' },
              h('span', { class: 'st-cp-row__label', text: hasProfile ? `当前生效的人物档案（v${contact.profile.version}）` : '尚未生成线上人物档案' }),
              h('button', {
                type: 'button',
                class: 'st-cp-chip',
                'data-cp-focus': 'im-profile-edit-btn',
                onclick: () => {
                  ui.imProfileDraft = contact.profile.content || '';
                  ui.imProfileEditing = true;
                  paint(true);
                },
              }, hasProfile ? '手动编辑' : '手动填写')),
            hasProfile
              ? h('div', { class: 'st-cp-im-detail-pre', text: contact.profile.content })
              : h('div', { class: 'st-cp-row__desc', text: '首次与该联系人实际发送 iMessage 时会自动根据「信息·档案」预设生成并持久化复用；你也可以直接在下方点击生成或手动填写。' })));
      }

      const revInput = h('textarea', {
        class: 'st-cp-textarea',
        rows: '3',
        placeholder: '额外修改要求（选填）：例如“补充他刚接手海外分部”、“线上打字更惜字如金、不用表情符号”…',
        'aria-label': '重新生成档案的额外修改要求',
        'data-cp-focus': 'im-profile-revision',
      });
      revInput.value = ui.imProfileRevision;
      revInput.addEventListener('input', () => { ui.imProfileRevision = revInput.value; });

      const regenRows = [
        h('div', { class: 'st-cp-row st-cp-row--stack' },
          h('span', { class: 'st-cp-row__label', text: hasProfile ? '按预设重新生成 / 迭代档案' : '按「信息·档案」预设立即生成档案' }),
          revInput),
        hasProfile ? h('div', { class: 'st-cp-row' },
          h('div', { class: 'st-cp-row__text' },
            h('span', { class: 'st-cp-row__label', text: '携带上一版档案作为修订底稿' }),
            h('span', { class: 'st-cp-row__desc', text: '开启后将上一版档案放入 {{cp_im_contact_profile}} 供模型增量修订；关闭则完全从零重写的。' })),
          switchEl(ui.imProfileKeepPrev !== false, '携带上一版档案', (next) => {
            ui.imProfileKeepPrev = next;
            paint(true);
          }, 'im-profile-keep-prev')) : null,
        h('div', { class: 'st-cp-row st-cp-row--actions' },
          h('button', {
            type: 'button',
            class: 'st-cp-chip',
            onclick: () => {
              ui.walletPresetScopeId = 'imessage_profile';
              switchScreen('wallet');
            },
          }, '去钱包指定档案专属模型'),
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
            disabled: busy ? true : null,
            'data-cp-focus': 'im-profile-regen-btn',
            onclick: () => {
              callAsync('onRegenerateIMessageContactProfile', {
                contactId: contact.id,
                contactName: contact.name,
                revisionPrompt: ui.imProfileRevision,
                includePreviousProfile: hasProfile && ui.imProfileKeepPrev !== false,
              });
            },
          }, busy ? '生成中…' : (hasProfile ? '重新生成档案' : '立即生成档案'))),
      ].filter(Boolean);

      bodySections.push(
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: '线上人物档案（每次私聊自动注入）' }),
          h('div', { class: 'st-cp-group__body' }, profileCardRows)),
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: 'AI 建档与修订' }),
          h('div', { class: 'st-cp-group__body' }, regenRows)));
    } else if (tab === 'memory') {
      // 1. Incremental Summary Console
      const focusInp = h('input', {
        class: 'st-cp-input',
        type: 'text',
        placeholder: '本次总结侧重提示（选填，如：重点记录昨晚关于并购案的承诺）',
        value: ui.imMemorySummaryFocus,
        'data-cp-focus': 'im-mem-focus',
      });
      focusInp.addEventListener('input', () => { ui.imMemorySummaryFocus = focusInp.value; });

      const memPresetLabel = isGroup ? '信息·群总结' : '信息·总结';
      const memPresetScopeId = isGroup ? 'imessage_group_memory' : 'imessage_memory';
      const summaryGroup = h('section', { class: 'st-cp-group' },
        h('div', { class: 'st-cp-group__title', text: `增量记忆总结（走「${memPresetLabel}」预设）` }),
        h('div', { class: 'st-cp-group__body' }, [
          h('div', { class: 'st-cp-row st-cp-row--stack' },
            h('span', {
              class: 'st-cp-row__desc',
              text: `当前共保存 ${committedCount} 条${isGroup ? '群聊' : '私聊'}消息，其中新增待总结 ${unsummarizedCount} 条（${imCfg.autoSummaryEnabled ? `满 ${imCfg.autoSummaryThreshold} 条自动触发增量总结` : '自动总结已关闭'}）。`,
            }),
            focusInp,
            h('div', { class: 'st-cp-row__btns' },
              h('button', {
                type: 'button',
                class: 'st-cp-chip',
                onclick: () => {
                  ui.walletPresetScopeId = memPresetScopeId;
                  switchScreen('wallet');
                },
              }, `去钱包指定${isGroup ? '群总结' : '总结'}专属模型`),
              h('button', {
                type: 'button',
                class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
                disabled: (busy || !committedCount) ? true : null,
                onclick: () => callAsync('onSummarizeIMessageContactMemory', {
                  contactId: contact.id,
                  contactName: contact.name,
                  summaryFocus: ui.imMemorySummaryFocus,
                  fullResummarize: true,
                }),
              }, '全量重总结'),
              h('button', {
                type: 'button',
                class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
                disabled: (busy || (!unsummarizedCount && !str(ui.imMemorySummaryFocus).trim())) ? true : null,
                'data-cp-focus': 'im-mem-summarize-btn',
                onclick: () => callAsync('onSummarizeIMessageContactMemory', {
                  contactId: contact.id,
                  contactName: contact.name,
                  summaryFocus: ui.imMemorySummaryFocus,
                  fullResummarize: false,
                }),
              }, busy ? '总结中…' : `立即增量总结 (${unsummarizedCount})`))),
        ]));

      // 2. Relationship Status / Group Vibe
      const relRows = [];
      if (ui.imRelationshipEditing) {
        const relTa = h('textarea', {
          class: 'st-cp-textarea',
          rows: '3',
          placeholder: isGroup
            ? '描述本群当前的整体活跃气氛、成员关系张力与对你的群内态度格局…'
            : '描述双方当前的线上线下关系温度、默契或张力…',
          'data-cp-focus': 'im-rel-input',
        });
        relTa.value = ui.imRelationshipDraft;
        relTa.addEventListener('input', () => { ui.imRelationshipDraft = relTa.value; });
        relRows.push(h('div', { class: 'st-cp-row st-cp-row--stack' },
          relTa,
          h('div', { class: 'st-cp-row__btns' },
            h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', onclick: () => { ui.imRelationshipEditing = false; paint(true); } }, '取消'),
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
              onclick: () => {
                emit('onSaveIMessageRelationship', {
                  contactId: contact.id,
                  contactName: contact.name,
                  relationshipStatus: ui.imRelationshipDraft,
                });
                ui.imRelationshipEditing = false;
                paint(true);
              },
            }, '保存状态'))));
      } else {
        relRows.push(h('div', { class: 'st-cp-row st-cp-row--stack' },
          h('div', { class: 'st-cp-im-detail-cardhead' },
            h('span', { class: 'st-cp-row__label', text: isGroup ? '本群当前氛围与关系格局' : '双方当前关系状态' }),
            h('button', {
              type: 'button',
              class: 'st-cp-chip',
              onclick: () => {
                ui.imRelationshipDraft = contact.memory.relationshipStatus || '';
                ui.imRelationshipEditing = true;
                paint(true);
              },
            }, '编辑')),
          h('div', {
            class: contact.memory.relationshipStatus ? 'st-cp-im-detail-pre' : 'st-cp-row__desc',
            text: contact.memory.relationshipStatus || '暂无记录（总结时会自动提炼，也可手动填写）',
          })));
      }

      // 3. Open Matters / Promises
      const matterAddInp = h('input', {
        class: 'st-cp-input',
        type: 'text',
        placeholder: '新增未完成约定或待办事项…',
        value: ui.imMatterDraft,
        'data-cp-focus': 'im-matter-add-input',
      });
      matterAddInp.addEventListener('input', () => { ui.imMatterDraft = matterAddInp.value; });
      const addMatter = () => {
        const text = str(ui.imMatterDraft).trim();
        if (!text) return;
        ui.imMatterDraft = '';
        emit('onUpsertIMessageOpenMatter', { contactId: contact.id, contactName: contact.name, text, done: false });
      };
      matterAddInp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !composing) { e.preventDefault(); addMatter(); } });

      const matterRows = [
        h('div', { class: 'st-cp-row st-cp-im-inline-add' },
          matterAddInp,
          h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm', onclick: addMatter }, '添加')),
        ...contact.memory.openMatters.map((m, idx) => {
          const isEditingThis = ui.imMatterEditing && ui.imMatterEditing.id === m.id;
          if (isEditingThis) {
            const editInp = h('input', { class: 'st-cp-input', type: 'text', value: ui.imMatterEditing.text });
            editInp.addEventListener('input', () => { ui.imMatterEditing.text = editInp.value; });
            return h('div', { class: 'st-cp-row st-cp-im-inline-add' },
              editInp,
              h('button', {
                type: 'button',
                class: 'st-cp-chip',
                onclick: () => {
                  emit('onUpsertIMessageOpenMatter', { contactId: contact.id, contactName: contact.name, matterId: m.id, text: ui.imMatterEditing.text, done: m.done });
                  ui.imMatterEditing = null;
                  paint(true);
                },
              }, '保存'),
              h('button', { type: 'button', class: 'st-cp-chip', onclick: () => { ui.imMatterEditing = null; paint(true); } }, '取消'));
          }
          return h('div', { class: `st-cp-row st-cp-im-matter-row${m.done ? ' is-done' : ''}` },
            h('button', {
              type: 'button',
              class: `st-cp-chip${m.done ? ' is-active' : ''}`,
              title: m.done ? '标为未完成' : '标为已完成',
              onclick: () => emit('onUpsertIMessageOpenMatter', { contactId: contact.id, contactName: contact.name, matterId: m.id, text: m.text, done: !m.done }),
            }, m.done ? '✓ 已完成' : `O${idx + 1} 待办`),
            h('span', { class: 'st-cp-im-matter-text', text: m.text }),
            h('div', { class: 'st-cp-im-item-actions' },
              h('button', { type: 'button', class: 'st-cp-chip', onclick: () => { ui.imMatterEditing = { id: m.id, text: m.text }; paint(true); } }, '改'),
              h('button', { type: 'button', class: 'st-cp-chip', onclick: () => emit('onDeleteIMessageOpenMatter', { contactId: contact.id, contactName: contact.name, matterId: m.id }) }, '删')));
        }),
      ];
      if (!contact.memory.openMatters.length) {
        matterRows.push(h('div', { class: 'st-cp-wb-empty', text: '暂无未完成事项或约定' }));
      }

      // 4. Long-Term Memory CRUD (Search + Add + Edit + Delete)
      const searchQ = str(ui.imMemorySearch).trim().toLowerCase();
      const searchInp = h('input', {
        class: 'st-cp-input',
        type: 'search',
        placeholder: '检索长期记忆关键词或标签…',
        value: ui.imMemorySearch,
        'data-cp-focus': 'im-ltm-search',
      });
      searchInp.addEventListener('input', (e) => {
        ui.imMemorySearch = searchInp.value;
        if ((e && e.isComposing) || composing) return;
        paint(true);
      });
      searchInp.addEventListener('compositionend', () => {
        ui.imMemorySearch = searchInp.value;
        paint(true);
      });

      const ltmRows = [
        h('div', { class: 'st-cp-row st-cp-im-inline-add' },
          searchInp,
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
            onclick: () => {
              ui.imMemoryEntryForm = { entryId: '', tag: '', content: '' };
              paint(true);
            },
          }, '+ 新增记忆')),
      ];

      if (ui.imMemoryEntryForm) {
        const tagInp = h('input', {
          class: 'st-cp-input',
          type: 'text',
          placeholder: '分类或阶段标签（选填，如：喜好 / 秘密 / 深夜通话）',
          value: ui.imMemoryEntryForm.tag,
        });
        tagInp.addEventListener('input', () => { ui.imMemoryEntryForm.tag = tagInp.value; });
        const contentTa = h('textarea', {
          class: 'st-cp-textarea',
          rows: '3',
          placeholder: '填写需要该联系人长期记住的事实…',
        });
        contentTa.value = ui.imMemoryEntryForm.content;
        contentTa.addEventListener('input', () => { ui.imMemoryEntryForm.content = contentTa.value; });

        ltmRows.push(h('div', { class: 'st-cp-row st-cp-row--stack st-cp-im-editbox' },
          h('span', { class: 'st-cp-row__label', text: ui.imMemoryEntryForm.entryId ? '编辑长期记忆条目' : '新增长期记忆条目' }),
          tagInp,
          contentTa,
          h('div', { class: 'st-cp-row__btns' },
            h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', onclick: () => { ui.imMemoryEntryForm = null; paint(true); } }, '取消'),
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
              onclick: () => {
                if (!str(ui.imMemoryEntryForm.content).trim()) return;
                emit('onUpsertIMessageMemoryEntry', {
                  contactId: contact.id,
                  contactName: contact.name,
                  entryId: ui.imMemoryEntryForm.entryId,
                  tag: ui.imMemoryEntryForm.tag,
                  content: ui.imMemoryEntryForm.content,
                });
                ui.imMemoryEntryForm = null;
                paint(true);
              },
            }, '保存记忆'))));
      }

      const filteredLtm = contact.memory.longTermEntries
        .map((e, idx) => ({ ...e, seqIdx: idx + 1 }))
        .filter((e) => !searchQ || e.content.toLowerCase().includes(searchQ) || e.tag.toLowerCase().includes(searchQ));

      if (filteredLtm.length) {
        for (const item of filteredLtm) {
          ltmRows.push(h('div', { class: 'st-cp-row st-cp-row--stack st-cp-im-ltm-card' },
            h('div', { class: 'st-cp-im-detail-cardhead' },
              h('div', { class: 'st-cp-wb-entry__top' },
                h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--const', text: `M${item.seqIdx}` }),
                item.tag ? h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--key', text: item.tag }) : null),
              h('div', { class: 'st-cp-im-item-actions' },
                h('button', {
                  type: 'button',
                  class: 'st-cp-chip',
                  onclick: () => {
                    ui.imMemoryEntryForm = { entryId: item.id, tag: item.tag, content: item.content };
                    paint(true);
                  },
                }, '编辑'),
                h('button', {
                  type: 'button',
                  class: 'st-cp-chip',
                  onclick: () => emit('onDeleteIMessageMemoryEntry', { contactId: contact.id, contactName: contact.name, entryId: item.id }),
                }, '删除'))),
            h('div', { class: 'st-cp-im-ltm-body', text: item.content })));
        }
      } else {
        ltmRows.push(h('div', { class: 'st-cp-wb-empty', text: searchQ ? '未搜到匹配的记忆条目' : '暂无长期记忆条目，可点上方增量总结或手动新增' }));
      }

      bodySections.push(
        summaryGroup,
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: '当前关系状态' }),
          h('div', { class: 'st-cp-group__body' }, relRows)),
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: '未完成事项与约定' }),
          h('div', { class: 'st-cp-group__body' }, matterRows)),
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: `长期记忆库（共 ${contact.memory.longTermEntries.length} 条）` }),
          h('div', { class: 'st-cp-group__body' }, ltmRows)));
    } else {
      // Settings Tab: Rename (preserving stable ID) + Separate Storage vs Injection Counts + Auto Summary Threshold
      if (!ui.imRenameDraft) ui.imRenameDraft = contact.name;
      const commitImContactRename = () => {
        const nextName = str(ui.imRenameDraft).trim();
        if (!nextName || nextName === contact.name) return;
        if (doc && doc.activeElement === renameInp && typeof renameInp.blur === 'function') {
          try { renameInp.blur(); } catch (_) { /* ignore */ }
        }
        ui.imRenameDraft = '';
        emit('onRenameIMessageContact', {
          contactId: contact.id,
          oldName: contact.name,
          newName: nextName,
        });
      };
      const renameInp = h('input', {
        class: 'st-cp-input',
        type: 'text',
        placeholder: '输入新的联系人显示名称…',
        value: ui.imRenameDraft,
        'data-cp-focus': 'im-rename-input',
      });
      renameInp.addEventListener('input', () => { ui.imRenameDraft = renameInp.value; });
      renameInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing && !composing) {
          e.preventDefault();
          commitImContactRename();
        }
      });

      const saveImCfgPatch = (patch) => {
        Object.assign(vm.prefs.imessageConfig, patch);
        paint(true);
        emit('onSaveIMessageConfig', { ...vm.prefs.imessageConfig, ...patch });
      };

      const ctxChoices = [8, 12, 20, 35, 50, 80];
      const storedChoices = [200, 500, 2000, 5000, 10000];
      const threshChoices = [10, 16, 24, 40, 60];

      bodySections.push(
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: '联系人改名（稳定 ID 绑定 · 不丢历史与记忆）' }),
          h('div', { class: 'st-cp-group__body' }, [
            h('div', { class: 'st-cp-row st-cp-im-inline-add' },
              renameInp,
              h('button', {
                type: 'button',
                class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
                onclick: commitImContactRename,
              }, '保存改名')),
            h('div', { class: 'st-cp-row' },
              h('span', { class: 'st-cp-row__desc', text: `稳定关联 ID：${contact.id || '自动分配'}（不同酒馆聊天存档物理隔离，改名后档案、长期记忆与全部历史聊天自动延续）` })),
          ])),
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: '消息存储上限 vs 注入模型条数（分开管理）' }),
          h('div', { class: 'st-cp-group__body' }, [
            h('div', { class: 'st-cp-row st-cp-row--stack' },
              h('span', { class: 'st-cp-row__label', text: `下一次回答注入模型的近期消息数：最近 ${imCfg.contextMessageCount} 条` }),
              h('div', { class: 'st-cp-mem-depths' },
                ctxChoices.map((n) => h('button', {
                  type: 'button',
                  class: `st-cp-chip${imCfg.contextMessageCount === n ? ' is-active' : ''}`,
                  onclick: () => saveImCfgPatch({ contextMessageCount: n }),
                }, `${n} 条`))),
              h('span', { class: 'st-cp-row__desc', text: '仅把最近 N 条私聊原文塞给模型省 Token；更早的对话由上方「长期记忆」接力，不会失忆。' })),
            h('div', { class: 'st-cp-row st-cp-row--stack' },
              h('span', { class: 'st-cp-row__label', text: `单联系人本地保存消息上限：${imCfg.maxStoredMessages} 条` }),
              h('div', { class: 'st-cp-mem-depths' },
                storedChoices.map((n) => h('button', {
                  type: 'button',
                  class: `st-cp-chip${imCfg.maxStoredMessages === n ? ' is-active' : ''}`,
                  onclick: () => saveImCfgPatch({ maxStoredMessages: n }),
                }, `${n} 条`))),
              h('span', { class: 'st-cp-row__desc', text: '彻底取消旧版 50 人 / 80 条硬截断，聊天界面可随时往上翻阅完整历史记录。' })),
          ])),
        h('section', { class: 'st-cp-group' },
          h('div', { class: 'st-cp-group__title', text: '自动建档与自动增量总结策略' }),
          h('div', { class: 'st-cp-group__body' }, [
            h('div', { class: 'st-cp-row' },
              h('div', { class: 'st-cp-row__text' },
                h('span', { class: 'st-cp-row__label', text: '首次实际通讯时自动生成线上人物档案' }),
                h('span', { class: 'st-cp-row__desc', text: '开启后，第一次给某位联系人发消息时自动建档并持久化复用；通讯录生成时不耗费算力。' })),
              switchEl(imCfg.autoGenerateProfileOnFirstChat, '首次私聊自动建档', (next) => saveImCfgPatch({ autoGenerateProfileOnFirstChat: next }), 'im-cfg-autoprofile')),
            h('div', { class: 'st-cp-row' },
              h('div', { class: 'st-cp-row__text' },
                h('span', { class: 'st-cp-row__label', text: '未总结消息达到阈值时自动增量总结' }),
                h('span', { class: 'st-cp-row__desc', text: '收到新回复后若未归档消息达到下方条数，自动调用「信息·总结」预设归档。' })),
              switchEl(imCfg.autoSummaryEnabled, '自动增量总结', (next) => saveImCfgPatch({ autoSummaryEnabled: next }), 'im-cfg-autosummary')),
            h('div', { class: 'st-cp-row st-cp-row--stack' },
              h('span', { class: 'st-cp-row__label', text: `自动增量总结阈值：每满 ${imCfg.autoSummaryThreshold} 条新消息` }),
              h('div', { class: 'st-cp-mem-depths' },
                threshChoices.map((n) => h('button', {
                  type: 'button',
                  class: `st-cp-chip${imCfg.autoSummaryThreshold === n ? ' is-active' : ''}`,
                  onclick: () => saveImCfgPatch({ autoSummaryThreshold: n }),
                }, `${n} 条`)))),
            h('div', { class: 'st-cp-row st-cp-row--actions' },
              h('button', {
                type: 'button',
                class: 'st-cp-chip',
                onclick: () => {
                  ui.presetScopeId = 'imessage_profile';
                  switchScreen('settings');
                },
              }, '编辑 3 套 iMessage 预设'),
              h('button', {
                type: 'button',
                class: 'st-cp-chip',
                onclick: () => {
                  ui.walletPresetScopeId = 'imessage_profile';
                  switchScreen('wallet');
                },
              }, '钱包指定档案/总结模型')),
          ])));
    }

    return h('div', { class: 'st-cp-app st-cp-imapp st-cp-imapp--detail' },
      header,
      scroller(`imessage:detail:${contact.id || contact.name}`, 'st-cp-imapp-detail-scroll', bodySections));
  }

  function buildIMessage() {
    if (!vm.imessage.activeContact) return buildIMessageHome();
    return ui.imDetailOpen ? buildIMessageContactDetail() : buildIMessageChat();
  }

  function buildIMessageHome() {
    const im = vm.imessage;
    const visibleContacts = im.contacts.filter((c) => (im.filter === 'unread' ? c.unread : true));
    const closeMenus = () => {
      if (ui.imFilterMenu || ui.imMoreMenu) {
        ui.imFilterMenu = false;
        ui.imMoreMenu = false;
        paint(true);
      }
    };

    const nav = h('nav', { class: 'st-cp-imapp-nav', 'aria-label': '信息导航' },
      h('div', { class: 'st-cp-imapp-nav-left' },
        h('button', {
          type: 'button',
          class: 'st-cp-imapp-icon-button',
          'aria-label': '返回桌面',
          title: '返回桌面',
          'data-cp-focus': 'im-home',
          onclick: (e) => { e.stopPropagation(); switchScreen('home'); },
        }, icon('back')),
        h('button', {
          type: 'button',
          class: `st-cp-imapp-navbtn st-cp-imapp-filters${im.filter === 'unread' ? ' is-filtered' : ''}`,
          'aria-expanded': ui.imFilterMenu ? 'true' : 'false',
          'data-cp-focus': 'im-filters',
          onclick: (e) => {
            e.stopPropagation();
            const next = !ui.imFilterMenu;
            ui.imFilterMenu = next;
            ui.imMoreMenu = false;
            paint(true);
          },
        }, h('span', { text: im.filter === 'unread' ? '未读' : '筛选' }))),
      h('div', { class: 'st-cp-imapp-nav-actions' },
        h('button', {
          type: 'button',
          class: 'st-cp-imapp-icon-button',
          'aria-label': '更多选项',
          'aria-expanded': ui.imMoreMenu ? 'true' : 'false',
          'data-cp-focus': 'im-more',
          onclick: (e) => {
            e.stopPropagation();
            const next = !ui.imMoreMenu;
            ui.imMoreMenu = next;
            ui.imFilterMenu = false;
            paint(true);
          },
        }, icon('more')),
        h('button', {
          type: 'button',
          class: `st-cp-imapp-icon-button${ui.imComposeOpen ? ' is-active' : ''}`,
          'aria-label': '新建会话',
          'aria-expanded': ui.imComposeOpen ? 'true' : 'false',
          'data-cp-focus': 'im-compose',
          onclick: (e) => {
            e.stopPropagation();
            ui.imFilterMenu = false;
            ui.imMoreMenu = false;
            ui.imComposeOpen = !ui.imComposeOpen;
            if (ui.imComposeOpen) ui.focusRequest = 'im-new-name';
            paint(true);
          },
        }, icon('compose')),
        closeBtn()));

    const filterMenu = ui.imFilterMenu
      ? h('div', { class: 'st-cp-imapp-menu st-cp-imapp-filter-menu', role: 'menu', onclick: (e) => e.stopPropagation() },
        h('div', { class: 'st-cp-imapp-menu-title', text: '筛选' }),
        h('button', {
          type: 'button',
          role: 'menuitemradio',
          'aria-checked': im.filter === 'all' ? 'true' : 'false',
          'aria-pressed': im.filter === 'all' ? 'true' : 'false',
          'data-cp-focus': 'im-filter-all',
          onclick: () => setIMessageFilter('all'),
        }, '全部信息'),
        h('button', {
          type: 'button',
          role: 'menuitemradio',
          'aria-checked': im.filter === 'unread' ? 'true' : 'false',
          'aria-pressed': im.filter === 'unread' ? 'true' : 'false',
          'data-cp-focus': 'im-filter-unread',
          onclick: () => setIMessageFilter('unread'),
        }, '未读'))
      : null;

    const moreMenu = ui.imMoreMenu
      ? h('div', { class: 'st-cp-imapp-menu st-cp-imapp-more-menu', role: 'menu', onclick: (e) => e.stopPropagation() },
        h('button', {
          type: 'button',
          role: 'menuitem',
          'data-cp-focus': 'im-read-all',
          onclick: markAllIMessageRead,
        }, '全部标为已读'),
        h('button', {
          type: 'button',
          role: 'menuitem',
          'data-cp-focus': 'im-show-all',
          onclick: () => setIMessageFilter('all'),
        }, '显示全部'))
      : null;

    let composeBar = null;
    if (ui.imComposeOpen) {
      const composeMode = ui.imComposeMode === 'group' ? 'group' : 'direct';
      const modeTabs = h('div', { class: 'st-cp-imapp-compose-tabs', role: 'tablist', 'aria-label': '新建会话类型' },
        h('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': composeMode === 'direct' ? 'true' : 'false',
          class: `st-cp-imapp-compose-tab${composeMode === 'direct' ? ' is-active' : ''}`,
          'data-cp-focus': 'im-compose-tab:direct',
          onclick: () => {
            ui.imComposeMode = 'direct';
            ui.focusRequest = 'im-new-name';
            paint(true);
          },
        }, '一对一私聊'),
        h('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': composeMode === 'group' ? 'true' : 'false',
          class: `st-cp-imapp-compose-tab${composeMode === 'group' ? ' is-active' : ''}`,
          'data-cp-focus': 'im-compose-tab:group',
          onclick: () => {
            ui.imComposeMode = 'group';
            ui.focusRequest = 'im-group-member-inp';
            paint(true);
          },
        }, icon('group'), h('span', { text: '发起群聊' })));

      if (composeMode === 'direct') {
        const nameInput = h('input', {
          class: 'st-cp-input st-cp-imapp-newinput',
          type: 'text',
          maxlength: '30',
          placeholder: '输入联系人名字，例如：黎曜',
          'aria-label': '新会话联系人名字',
          'data-cp-focus': 'im-new-name',
          value: ui.imNewContact,
        });
        nameInput.addEventListener('input', () => { ui.imNewContact = nameInput.value; });
        nameInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing && !composing) { e.preventDefault(); submitNewIMessageContact(); }
        });
        composeBar = h('div', { class: 'st-cp-imapp-compose-panel', onclick: (e) => e.stopPropagation() },
          modeTabs,
          h('div', { class: 'st-cp-imapp-newbar' },
            nameInput,
            h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm', 'data-cp-focus': 'im-new-ok', onclick: submitNewIMessageContact }, '新建'),
            h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', 'data-cp-focus': 'im-new-cancel', onclick: () => { ui.imComposeOpen = false; paint(true); } }, '取消')));
      } else {
        const knownPeople = collectIMessagePeopleCandidates();
        const groupTitleInp = h('input', {
          class: 'st-cp-input',
          type: 'text',
          maxlength: '36',
          placeholder: '群聊名称（选填，留空则自动按成员拼接）',
          'aria-label': '群聊名称',
          'data-cp-focus': 'im-group-name',
          value: ui.imGroupNameDraft,
        });
        groupTitleInp.addEventListener('input', () => { ui.imGroupNameDraft = groupTitleInp.value; });

        const memberInp = h('input', {
          class: 'st-cp-input st-cp-imapp-newinput',
          type: 'text',
          maxlength: '60',
          placeholder: '输入角色名回车添加（可顿号/逗号分隔多人）',
          'aria-label': '添加群聊成员',
          'data-cp-focus': 'im-group-member-inp',
          value: ui.imGroupMemberInput,
        });
        memberInp.addEventListener('input', () => { ui.imGroupMemberInput = memberInp.value; });
        const pushTypedMembers = () => {
          if (addDraftGroupMembersFromText(ui.imGroupMemberInput)) {
            ui.imGroupMemberInput = '';
            ui.focusRequest = 'im-group-member-inp';
            paint(true);
          }
        };
        memberInp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing && !composing) {
            e.preventDefault();
            if (str(ui.imGroupMemberInput).trim()) pushTypedMembers();
            else submitNewIMessageGroup();
          }
        });

        const selectedPills = ui.imGroupMembersDraft.length
          ? h('div', { class: 'st-cp-imapp-group-selected' },
              ui.imGroupMembersDraft.map((mName) => h('button', {
                type: 'button',
                class: 'st-cp-imapp-group-pill',
                title: `移除 ${mName}`,
                'data-cp-focus': `im-group-sel:${mName}`,
                onclick: () => toggleDraftGroupMember(mName),
              }, h('span', { text: mName }), h('span', { class: 'st-cp-imapp-group-pill__x', text: '×' }))))
          : null;

        const candidateChips = knownPeople.length
          ? h('div', { class: 'st-cp-imapp-chipwrap' },
              knownPeople.slice(0, 14).map((cand) => {
                const picked = ui.imGroupMembersDraft.some((m) => m.toLowerCase() === cand.toLowerCase());
                return h('button', {
                  type: 'button',
                  class: `st-cp-chip${picked ? ' is-active' : ''}`,
                  'aria-pressed': picked ? 'true' : 'false',
                  'data-cp-focus': `im-group-cand:${cand}`,
                  onclick: () => toggleDraftGroupMember(cand),
                }, picked ? `✓ ${cand}` : `+ ${cand}`);
              }))
          : null;

        composeBar = h('div', { class: 'st-cp-imapp-compose-panel st-cp-imapp-compose-panel--group', onclick: (e) => e.stopPropagation() },
          modeTabs,
          groupTitleInp,
          selectedPills,
          h('div', { class: 'st-cp-imapp-newbar' },
            memberInp,
            h('button', { type: 'button', class: 'st-cp-chip', 'data-cp-focus': 'im-group-add-member', onclick: pushTypedMembers }, '添加')),
          candidateChips,
          h('div', { class: 'st-cp-imapp-compose-foot' },
            h('span', { class: 'st-cp-imapp-compose-hint', text: ui.imGroupMembersDraft.length >= 2 ? `已选 ${ui.imGroupMembersDraft.length} 位群友（含我共 ${ui.imGroupMembersDraft.length + 1} 人）` : '请至少选择或输入 2 位群成员' }),
            h('div', { class: 'st-cp-imapp-compose-btns' },
              h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', 'data-cp-focus': 'im-new-cancel', onclick: () => { ui.imComposeOpen = false; paint(true); } }, '取消'),
              h('button', {
                type: 'button',
                class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
                'data-cp-focus': 'im-group-create-ok',
                onclick: submitNewIMessageGroup,
              }, ui.imGroupMembersDraft.length >= 2 ? `创建群聊 (${ui.imGroupMembersDraft.length})` : '创建群聊'))));
      }
    }

    const banners = bannerEls(false);
    if (im.lastError) {
      banners.push(h('div', { class: 'st-cp-banner st-cp-banner--error', role: 'alert' },
        h('span', { class: 'st-cp-banner__dot', 'aria-hidden': 'true' }),
        h('span', { class: 'st-cp-banner__text', text: im.lastError })));
    }

    const preferZh = vm.prefs.defaultLanguage === 'zh';
    const rows = visibleContacts.length
      ? visibleContacts.map((c) => {
        const lastMsg = c.messages && c.messages.length ? c.messages[c.messages.length - 1] : null;
        const rawPreview = preferZh
          ? (c.translation || c.original || '')
          : (c.original || '');
        let basePreview = formatIMessagePreviewLabel(rawPreview, !!(lastMsg && lastMsg.imageUrl));
        if (c.isGroup && lastMsg && basePreview) {
          const spk = lastMsg.side === 'me' ? '我' : (str(lastMsg.sender).trim() || '');
          if (spk && !basePreview.startsWith(`${spk}：`)) {
            basePreview = `${spk}：${basePreview}`;
          }
        }
        const previewText = basePreview || (c.isGroup ? `群成员：${c.members.join('、')}` : '点击开始发消息');
        const row = h('div', {
          class: `st-cp-imapp-conversation${c.isGroup ? ' is-group' : ''}`,
          role: 'button',
          tabindex: '0',
          'data-cp-focus': `im-row:${c.name}`,
          'aria-label': `打开${c.isGroup ? '群聊 ' : '和 '}${c.name} 的对话${c.unread ? '，有未读消息' : ''}`,
          onclick: () => selectIMessageContact(c.name),
        },
        c.unread ? h('span', { class: 'st-cp-imapp-unread-dot', 'aria-label': '未读' }) : null,
        c.isGroup
          ? renderIMessageGroupAvatar(c.members, 'home')
          : (() => {
              const homeAv = h('div', {
                class: `st-cp-imapp-home-avatar st-cp-imapp-avatar-tone-${imAvatarTone(c.name)} st-cp-avatar-uploadable`,
                role: 'button',
                tabindex: '0',
                title: `点击上传「${c.name}」的头像`,
                'aria-label': `上传 ${c.name} 的头像`,
                text: imFirstLetter(c.name),
                onclick: (e) => {
                  e.stopPropagation();
                  openAvatarFilePicker({ targetKey: buildPersonAvatarKey(c.name), label: c.name });
                },
              });
              attachCustomAvatarImg(homeAv, resolveCustomAvatarUrl(vm.prefs, { name: c.name }));
              return homeAv;
            })(),
        h('div', { class: 'st-cp-imapp-home-main' },
          h('div', { class: 'st-cp-imapp-home-topline' },
            h('div', { class: 'st-cp-imapp-home-contact-wrap' },
              h('div', { class: 'st-cp-imapp-home-contact', text: c.name }),
              c.isGroup ? h('span', { class: 'st-cp-imapp-group-countbadge', text: `${c.members.length + 1}人` }) : null),
            h('div', { class: 'st-cp-imapp-home-time', text: c.time || '刚刚' }),
            icon('chevron', 'st-cp-imapp-home-chevron')),
          h('div', { class: 'st-cp-imapp-preview' },
            h('div', { class: 'st-cp-imapp-preview-text', text: previewText }))),
        h('div', { class: 'st-cp-imapp-separator', 'aria-hidden': 'true' }));
        row.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectIMessageContact(c.name); }
        });
        return row;
      })
      : [h('div', { class: 'st-cp-imapp-empty', text: im.filter === 'unread' ? '没有未读信息' : '还没有对话，点右上角新建一个吧' })];

    return h('section', { class: 'st-cp-app st-cp-imapp st-cp-imapp-home', 'aria-label': '信息会话列表', onclick: closeMenus },
      nav,
      filterMenu,
      moreMenu,
      h('h1', { class: 'st-cp-imapp-large-title', text: '信息' }),
      composeBar,
      banners.length ? h('div', { class: 'st-cp-imapp-banners' }, banners) : null,
      scroller('imessage:list', 'st-cp-imapp-home-list', rows));
  }

  function buildIMessageChat() {
    const im = vm.imessage;
    const rawActiveName = im.activeContact;
    const contact = im.contacts.find((c) => (im.activeContactId && c.id === im.activeContactId) || c.name === rawActiveName)
      || { name: rawActiveName, time: '刚刚', original: '', translation: '', unread: false, translatedMessageIds: [], messages: [] };
    const contactName = contact.name || rawActiveName;
    const otherUnread = im.contacts.filter((c) => c.unread && c.name !== contactName).length;
    const draft = getImDraft(contactName);
    const delivery = oneOf(ui.imDelivery, DELIVERY, 'silent_refresh');
    const busy = ui.pending.imessage || vm.isGenerating;
    const tone = imAvatarTone(contactName);

    const allSelectableIds = (Array.isArray(contact.messages) ? contact.messages : [])
      .map((m) => m && str(m.id).trim())
      .filter(Boolean);
    if (ui.imSelectMode) {
      const validSet = new Set(allSelectableIds);
      for (const sid of [...ui.imSelectedIds]) {
        if (!validSet.has(sid)) ui.imSelectedIds.delete(sid);
      }
      if (allSelectableIds.length === 0) {
        ui.imSelectMode = false;
        ui.imSelectedIds.clear();
      }
    }
    const isSelectMode = Boolean(ui.imSelectMode);
    const selectedCount = ui.imSelectedIds.size;
    const allSelected = allSelectableIds.length > 0 && selectedCount === allSelectableIds.length;

    const exitImSelectMode = () => {
      ui.imSelectMode = false;
      ui.imSelectedIds.clear();
      paint(true);
    };

    const toggleImSelectRow = (msgId) => {
      const cleanId = str(msgId).trim();
      if (!cleanId) return;
      if (ui.imSelectedIds.has(cleanId)) ui.imSelectedIds.delete(cleanId);
      else ui.imSelectedIds.add(cleanId);
      paint(true);
    };

    const confirmDeleteSelectedIMessages = async () => {
      if (ui.imSelectedIds.size === 0) return;
      const epoch = ui.chatEpoch;
      const result = await emit('onDeleteIMessageMessages', {
        contactId: str(contact.id).trim(),
        contactName,
        messageIds: [...ui.imSelectedIds],
      });
      if (!result?.ok || epoch !== ui.chatEpoch) return;
      ui.imSelectMode = false;
      ui.imSelectedIds.clear();
      paint(true);
    };

    const isGroup = Boolean(contact.isGroup);
    const groupMembers = isGroup ? arr(contact.members) : [];

    const closeBubbleActionMenuInPlace = () => {
      ui.imActionBubble = null;
      if (refs.screen && typeof refs.screen.querySelectorAll === 'function') {
        refs.screen.querySelectorAll('.st-cp-imapp-popmenu').forEach((n) => n.remove());
        refs.screen.querySelectorAll('.st-cp-imapp-bubble-row.is-menu-open').forEach((n) => n.classList.remove('is-menu-open'));
      }
    };

    const createBubbleDualPopoverNode = (msgObj, sideCls, showBelow) => h('div', {
      class: `st-cp-imapp-popmenu ${sideCls}${showBelow ? ' is-below' : ''}`,
      role: 'menu',
      'aria-label': '消息操作：多选删除或引用回复',
      onclick: (e) => e.stopPropagation(),
      oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); },
    },
    h('button', {
      type: 'button',
      role: 'menuitem',
      class: 'st-cp-imapp-popmenu__btn',
      'data-cp-focus': `im-pop-select:${msgObj.id}`,
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        enterMultiSelectWith(msgObj.id);
      },
    }, icon('checklist'), h('span', { text: '多选' })),
    h('span', { class: 'st-cp-imapp-popmenu__sep', 'aria-hidden': 'true' }),
    h('button', {
      type: 'button',
      role: 'menuitem',
      class: 'st-cp-imapp-popmenu__btn',
      'data-cp-focus': `im-pop-quote:${msgObj.id}`,
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        activateIMessageQuote(contactName, msgObj, contact);
      },
    }, icon('replyturn'), h('span', { text: '引用' })));

    const clearWindowSelection = () => {
      try {
        win?.getSelection?.()?.removeAllRanges?.();
      } catch (_) { /* ignore */ }
    };

    const openBubbleActionMenu = (cleanId, anchorNode = null, msgObj = null, { fromHold = false } = {}) => {
      clearWindowSelection();
      let flipBelow = false;
      let scrollerEl = null;
      let anchorEl = null;
      try {
        if (anchorNode) {
          anchorEl = (typeof anchorNode.querySelector === 'function' && anchorNode.querySelector('.st-cp-imapp-bubble-anchor')) || anchorNode;
          scrollerEl = typeof anchorNode.closest === 'function' ? anchorNode.closest('.st-cp-imapp-message-list') : null;
          if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
            const aRect = anchorEl.getBoundingClientRect();
            const sRect = scrollerEl && typeof scrollerEl.getBoundingClientRect === 'function'
              ? scrollerEl.getBoundingClientRect()
              : null;
            if (aRect && sRect && (aRect.top - sRect.top) < 54) {
              flipBelow = true;
            }
          }
        }
      } catch (_) { /* ignore */ }

      const resolvedMsg = msgObj || contact.messages.find((m) => m && m.id === cleanId) || null;
      const isFirstMsg = Boolean(contact.messages.length > 0 && contact.messages[0] && contact.messages[0].id === cleanId);
      const sideCls = resolvedMsg && resolvedMsg.side === 'me' ? 'me' : 'other';
      const now = Date.now();

      ui.imSuppressClickUntil = fromHold ? (now + 450) : (now + 80);
      ui.imSuppressClickRowId = cleanId;
      if (fromHold) {
        ui.imPointerHoldingMenu = true;
        if (win && typeof win.addEventListener === 'function') {
          let released = false;
          const onRelease = () => {
            if (released) return;
            released = true;
            ui.imPointerHoldingMenu = false;
            ui.imSuppressClickUntil = Date.now() + 380;
            win.removeEventListener('mouseup', onRelease, true);
            win.removeEventListener('touchend', onRelease, true);
            win.removeEventListener('touchcancel', onRelease, true);
          };
          win.addEventListener('mouseup', onRelease, true);
          win.addEventListener('touchend', onRelease, true);
          win.addEventListener('touchcancel', onRelease, true);
        }
      }

      closeBubbleActionMenuInPlace();
      ui.imActionBubble = {
        contactName,
        msgId: cleanId,
        flipBelow,
        openedAt: now,
        openScrollTop: scrollerEl ? (scrollerEl.scrollTop || 0) : (ui.scroll[`imessage:chat:${contactName}`] || 0),
      };

      try {
        if (win && win.navigator && typeof win.navigator.vibrate === 'function') {
          win.navigator.vibrate(10);
        }
      } catch (_) { /* ignore */ }

      // Mount directly in-place without rebuilding chatScroller (prevents programmatic scrollTop restore from firing scroll & self-closing!)
      if (resolvedMsg && anchorEl && anchorNode && anchorNode.isConnected !== false) {
        const popNode = createBubbleDualPopoverNode(resolvedMsg, sideCls, Boolean(isFirstMsg || flipBelow));
        anchorEl.insertBefore(popNode, anchorEl.firstChild || null);
        if (anchorNode.classList) anchorNode.classList.add('is-menu-open');
      } else {
        paint(true);
      }
    };

    const enterMultiSelectWith = (cleanId) => {
      clearWindowSelection();
      ui.imActionBubble = null;
      ui.imPointerHoldingMenu = false;
      ui.imSuppressClickUntil = 0;
      ui.imSuppressClickRowId = '';
      ui.imSelectMode = true;
      ui.imSelectedIds = new Set([cleanId]);
      paint(true);
    };

    const isInteractiveSubControl = (targetEl) => {
      if (!targetEl || typeof targetEl.closest !== 'function') return false;
      return Boolean(targetEl.closest(
        '.st-cp-imapp-popmenu, .st-cp-imapp-money-actions, .st-cp-imapp-chat-translation, .st-cp-imapp-quote-ref, .st-cp-imapp-sender-avatar, .st-cp-imapp-sender-name, a'
      ));
    };

    const attachIMessageLongPress = (rowEl, msgObj, { allowQuote = true } = {}) => {
      const cleanId = str(msgObj && msgObj.id).trim();
      if (!rowEl || !cleanId) return rowEl;
      let pressTimer = 0;
      let startX = 0;
      let startY = 0;
      const clearPress = () => {
        if (pressTimer && win) {
          win.clearTimeout(pressTimer);
          pressTimer = 0;
        }
      };
      const triggerMenu = () => {
        clearPress();
        if (!allowQuote) {
          enterMultiSelectWith(cleanId);
          return;
        }
        openBubbleActionMenu(cleanId, rowEl, msgObj, { fromHold: true });
      };

      rowEl.addEventListener('touchstart', (e) => {
        if (ui.imSelectMode || isInteractiveSubControl(e.target)) return;
        const t = e.touches && e.touches[0];
        if (!t || (e.touches && e.touches.length > 1)) return;
        startX = t.clientX;
        startY = t.clientY;
        clearPress();
        if (win) pressTimer = win.setTimeout(triggerMenu, 400);
      }, { passive: true });

      rowEl.addEventListener('touchmove', (e) => {
        if (!pressTimer) return;
        const t = e.touches && e.touches[0];
        if (!t) { clearPress(); return; }
        if (Math.abs(t.clientX - startX) > 10 || Math.abs(t.clientY - startY) > 10) {
          clearPress();
        }
      }, { passive: true });

      rowEl.addEventListener('touchend', clearPress, { passive: true });
      rowEl.addEventListener('touchcancel', clearPress, { passive: true });

      rowEl.addEventListener('mousedown', (e) => {
        if (ui.imSelectMode || e.button !== 0 || e.ctrlKey || isInteractiveSubControl(e.target)) return;
        startX = e.clientX;
        startY = e.clientY;
        clearPress();
        if (win) pressTimer = win.setTimeout(triggerMenu, 420);
      });
      rowEl.addEventListener('mousemove', (e) => {
        if (!pressTimer) return;
        if (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8) {
          clearPress();
        }
      });
      rowEl.addEventListener('mouseup', clearPress);
      rowEl.addEventListener('mouseleave', clearPress);

      rowEl.addEventListener('contextmenu', (e) => {
        if (e.target && typeof e.target.closest === 'function' && e.target.closest('.st-cp-imapp-popmenu')) {
          e.preventDefault();
          e.stopPropagation();
          clearWindowSelection();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        clearWindowSelection();
        clearPress();
        if (!ui.imSelectMode) {
          if (allowQuote) openBubbleActionMenu(cleanId, rowEl, msgObj, { fromHold: false });
          else enterMultiSelectWith(cleanId);
        } else {
          if (ui.imSelectedIds.has(cleanId)) ui.imSelectedIds.delete(cleanId);
          else ui.imSelectedIds.add(cleanId);
          paint(true);
        }
      });

      rowEl.addEventListener('click', (e) => {
        if (!ui.imSelectMode && isInteractiveSubControl(e.target)) {
          return;
        }
        if (ui.imPointerHoldingMenu || (ui.imSuppressClickRowId === cleanId && Date.now() < (ui.imSuppressClickUntil || 0))) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (ui.imSelectMode) {
          e.preventDefault();
          e.stopPropagation();
          toggleImSelectRow(cleanId);
          return;
        }
        if (ui.imActionBubble) {
          e.preventDefault();
          e.stopPropagation();
          closeBubbleActionMenuInPlace();
        }
      }, true);

      return rowEl;
    };

    const renderBubbleDualPopover = (msgObj, sideCls, isFirstMsg) => {
      if (
        isSelectMode
        || !ui.imActionBubble
        || ui.imActionBubble.contactName !== contactName
        || ui.imActionBubble.msgId !== msgObj.id
      ) {
        return null;
      }
      const showBelow = Boolean(isFirstMsg || ui.imActionBubble.flipBelow);
      return createBubbleDualPopoverNode(msgObj, sideCls, showBelow);
    };

    const jumpToQuotedMessage = (quoteObj) => {
      if (!quoteObj) return;
      const needle = str(quoteObj.text).replace(/\s+/g, ' ').trim().slice(0, 18);
      const targetMsg = quoteObj.messageId
        ? contact.messages.find((x) => x && x.id === quoteObj.messageId)
        : (needle.length >= 2
          ? contact.messages.find((x) => x && (str(x.original).includes(needle) || str(x.translation).includes(needle)))
          : null);
      if (!targetMsg || !targetMsg.id) {
        notifyIsland('原消息已删除或不在当前记录中', 'info');
        return;
      }
      ui.imFlashMsgId = targetMsg.id;
      paint(true);
      if (refs.root && typeof refs.root.querySelectorAll === 'function') {
        let node = null;
        const candidates = refs.root.querySelectorAll('[data-msg-id]');
        for (let ci = 0; ci < candidates.length; ci += 1) {
          if (candidates[ci].getAttribute && candidates[ci].getAttribute('data-msg-id') === targetMsg.id) {
            node = candidates[ci];
            break;
          }
        }
        if (node && typeof node.scrollIntoView === 'function') {
          try { node.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) { /* ignore */ }
        }
      }
      if (win) {
        win.setTimeout(() => {
          if (ui.imFlashMsgId === targetMsg.id) {
            ui.imFlashMsgId = '';
            paint(true);
          }
        }, 1200);
      }
    };

    const resolveQuoteVisualMeta = (quoteObj) => {
      if (!quoteObj) return null;
      const rawSender = str(quoteObj.sender).trim();
      const rawText = str(quoteObj.text).trim();
      if (!rawSender && !rawText) return null;
      const needle = rawText.replace(/\s+/g, ' ').trim().slice(0, 18);
      const targetMsg = quoteObj.messageId
        ? contact.messages.find((x) => x && x.id === quoteObj.messageId)
        : (needle.length >= 2
          ? contact.messages.find((x) => x && (str(x.original).includes(needle) || str(x.translation).includes(needle)))
          : null);
      const myName = str(vm.userName).trim();
      const isFromMe = targetMsg
        ? targetMsg.side === 'me'
        : Boolean(rawSender === '我' || (myName && rawSender === myName));
      const thumbUrl = targetMsg
        ? sanitizeIMessageImageUrl(toDisplayImageUrl(targetMsg.imageUrl) || targetMsg.imageUrl)
        : '';
      let badgeIcon = '';
      let displayTxt = rawText;
      const imgMatch = rawText.match(/^\[图片\]\s*([\s\S]*)$/);
      const moneyMatch = !imgMatch && rawText.match(/^\[(红包|转账)\]\s*([\s\S]*)$/);
      const shareMatch = !imgMatch && !moneyMatch && rawText.match(/^\[分享(?:·([^\]]+))?\]\s*([\s\S]*)$/);
      if (imgMatch) {
        badgeIcon = 'photo';
        displayTxt = imgMatch[1].trim() || '照片';
      } else if (moneyMatch) {
        badgeIcon = moneyMatch[1] === '红包' ? 'redpacket' : 'transfer';
        const rest = moneyMatch[2].trim();
        displayTxt = rest ? `${moneyMatch[1]} · ${rest}` : moneyMatch[1];
      } else if (shareMatch) {
        badgeIcon = 'share';
        const appPart = str(shareMatch[1]).trim();
        const restPart = str(shareMatch[2]).trim();
        displayTxt = appPart ? `${appPart} · ${restPart}` : (restPart || '分享内容');
      }
      return {
        sender: rawSender || '消息',
        displayTxt: displayTxt || rawText || '原消息',
        isFromMe,
        thumbUrl,
        badgeIcon,
      };
    };

    const renderConnectedQuoteRef = (quoteObj, sideCls) => {
      const meta = resolveQuoteVisualMeta(quoteObj);
      if (!meta) return null;
      const originCls = meta.isFromMe ? ' is-quoted-me' : ' is-quoted-other';
      return h('button', {
        type: 'button',
        class: `st-cp-imapp-quote-ref ${sideCls}${originCls}`,
        'aria-label': `回复 ${meta.sender}：${meta.displayTxt}`,
        onclick: (e) => {
          e.stopPropagation();
          jumpToQuotedMessage(quoteObj);
        },
      },
      h('span', { class: 'st-cp-imapp-quote-ref__meta' },
        icon('replyturn', 'st-cp-imapp-quote-ref__reply-icon'),
        h('span', { class: 'st-cp-imapp-quote-ref__who', text: meta.sender })),
      h('span', { class: 'st-cp-imapp-quote-ref__track' },
        h('span', { class: 'st-cp-imapp-quote-ref__thread', 'aria-hidden': 'true' }),
        h('span', { class: 'st-cp-imapp-quote-ref__bubble' },
          meta.thumbUrl
            ? h('img', { class: 'st-cp-imapp-quote-ref__thumb', src: meta.thumbUrl, alt: '', draggable: 'false' })
            : (meta.badgeIcon ? icon(meta.badgeIcon, 'st-cp-imapp-quote-ref__kind-icon') : null),
          h('span', { class: 'st-cp-imapp-quote-ref__txt', text: meta.displayTxt }))));
    };

    const header = isSelectMode
      ? h('header', { class: 'st-cp-imapp-chat-header st-cp-imapp-chat-header--select st-cp-glass' },
        h('button', {
          type: 'button',
          class: 'st-cp-imapp-select-navbtn',
          'data-cp-focus': 'im-select-all',
          onclick: () => {
            if (allSelected) ui.imSelectedIds.clear();
            else ui.imSelectedIds = new Set(allSelectableIds);
            paint(true);
          },
        }, allSelected ? '取消全选' : '全选'),
        h('div', { class: 'st-cp-imapp-select-title', text: `已选 ${selectedCount} 条` }),
        h('button', {
          type: 'button',
          class: 'st-cp-imapp-select-navbtn st-cp-imapp-select-navbtn--done',
          'data-cp-focus': 'im-select-cancel',
          onclick: exitImSelectMode,
        }, '取消'))
      : h('header', { class: 'st-cp-imapp-chat-header st-cp-glass' },
        h('button', {
          type: 'button',
          class: 'st-cp-imapp-chat-back',
          'aria-label': '返回会话列表',
          'data-cp-focus': 'im-back',
          onclick: () => selectIMessageContact(''),
        },
        icon('back'),
        otherUnread > 0 ? h('span', { class: 'st-cp-imapp-unread-badge', text: String(otherUnread) }) : null),
        h('button', {
          type: 'button',
          class: 'st-cp-imapp-chat-center st-cp-imapp-chat-center--btn',
          title: isGroup ? '点击管理群成员、群设定与群记忆' : '点击查看或编辑线上人物档案与内部记忆',
          'aria-label': isGroup ? `查看群聊 ${contactName} 详情` : `查看 ${contactName} 的人物档案与长期记忆`,
          'data-cp-focus': 'im-open-detail',
          onclick: () => {
            ui.imActionBubble = null;
            ui.imRenameDraft = contact.name || contactName;
            ui.imDetailOpen = true;
            paint(true);
          },
        },
        isGroup
          ? renderIMessageGroupAvatar(groupMembers, 'chat')
          : (() => {
              const chatAv = h('div', { class: `st-cp-imapp-chat-avatar st-cp-imapp-avatar-tone-${tone}`, 'aria-hidden': 'true' },
                h('span', { class: 'st-cp-imapp-avatar-letter', text: imFirstLetter(contactName) }));
              attachCustomAvatarImg(chatAv, resolveCustomAvatarUrl(vm.prefs, { name: contactName }));
              return chatAv;
            })(),
        h('div', { class: 'st-cp-imapp-contact-name-row' },
          h('span', { class: 'st-cp-imapp-contact-name', text: contactName }),
          isGroup ? h('span', { class: 'st-cp-imapp-chat-groupcount', text: `(${groupMembers.length + 1})` }) : null,
          icon('chevron', 'st-cp-imapp-name-arrow'))),
        h('div', { class: 'st-cp-imapp-chat-right' },
          h('button', {
            type: 'button',
            class: 'st-cp-imapp-facetime-btn',
            'aria-label': `向 ${contactName} 发起 FaceTime`,
            title: 'FaceTime',
            'data-cp-focus': 'im-facetime',
            disabled: busy ? true : null,
            onclick: () => submitIMessageFaceTime(contactName),
          }, icon('facetime', 'st-cp-imapp-facetime-icon')),
          closeBtn()));

    const msgNodes = [];
    const banners = bannerEls(false);
    if (im.lastError) {
      banners.push(h('div', { class: 'st-cp-banner st-cp-banner--error', role: 'alert' },
        h('span', { class: 'st-cp-banner__dot', 'aria-hidden': 'true' }),
        h('span', { class: 'st-cp-banner__text', text: im.lastError })));
    }
    if (banners.length) msgNodes.push(h('div', { class: 'st-cp-imapp-banners' }, banners));

    const renderPhotoCard = ({ text, imageUrl, messageId = '', senderName = '', isMe = false, pendingFlag, draftFlag, focusKey }) => {
      const cleanUrl = sanitizeIMessageImageUrl(imageUrl);
      const parsed = parseIMessageImageContent(text);
      const caption = parsed.isImage ? parsed.caption : (str(text).trim() || '照片');
      const stateCls = `${pendingFlag ? ' is-pending' : ''}${draftFlag ? ' is-draft' : ''}`;
      const canDevelop = !draftFlag && Boolean(messageId);
      const openImMedia = () => {
        if (canDevelop) {
          openMediaLightbox({
            appId: 'imessage',
            postId: messageId,
            messageId,
            contactId: str(contact?.id).trim(),
            contactName,
            authorName: isMe ? (vm.userName || '我') : (senderName || contactName),
            authorHandle: '',
            time: '',
            isPlayerPost: Boolean(isMe),
            isAltAccount: false,
            mediaIndex: 0,
            totalMediaCount: 1,
            items: [{ mediaIndex: 0, caption, url: cleanUrl }],
          });
          return;
        }
        if (cleanUrl) {
          ui.imLightbox = { url: cleanUrl, caption };
          paint(true);
        }
      };
      if (cleanUrl) {
        return h('button', {
          type: 'button',
          class: `st-cp-imapp-photo-card st-cp-imapp-photo-card--img${stateCls}`,
          'data-cp-focus': focusKey || null,
          'aria-label': `查看照片大图或重绘：${caption}`,
          onclick: openImMedia,
        },
        h('img', { class: 'st-cp-imapp-photo-img', src: cleanUrl, alt: caption, draggable: 'false' }),
        caption ? h('span', { class: 'st-cp-imapp-photo-captionbar', text: caption }) : null);
      }
      if (canDevelop) {
        return h('button', {
          type: 'button',
          class: `st-cp-imapp-photo-card st-cp-imapp-photo-card--scene${stateCls}`,
          'data-cp-focus': focusKey || null,
          'aria-label': `点击显影照片：${caption}`,
          onclick: openImMedia,
        },
        h('div', { class: 'st-cp-imapp-photo-head' },
          h('span', { class: 'st-cp-imapp-photo-badge' }, icon('photo'), h('span', { text: 'PHOTO · 点击显影' })),
          h('span', { class: 'st-cp-imapp-photo-lens', 'aria-hidden': 'true' })),
        h('div', { class: 'st-cp-imapp-photo-scene', text: caption }));
      }
      return h('div', {
        class: `st-cp-imapp-photo-card st-cp-imapp-photo-card--scene${stateCls}`,
        role: 'img',
        'aria-label': `照片画面：${caption}`,
      },
      h('div', { class: 'st-cp-imapp-photo-head' },
        h('span', { class: 'st-cp-imapp-photo-badge' }, icon('photo'), h('span', { text: 'PHOTO' })),
        h('span', { class: 'st-cp-imapp-photo-lens', 'aria-hidden': 'true' })),
      h('div', { class: 'st-cp-imapp-photo-scene', text: caption }));
    };

    const renderShareCard = ({ parsed, pendingFlag, draftFlag, focusKey }) => {
      const appId = oneOf(str(parsed.appId).trim(), ['weibo', 'wechat', 'forum', 'facebook', 'x', 'live', 'ai'], 'weibo');
      const appLabel = str(parsed.appLabel).trim() || SHARE_APP_LABELS[appId] || '动态';
      const isLive = appId === 'live' || /live|直播/i.test(appLabel);
      const isAi = appId === 'ai';
      const rawText = str(parsed.snippet).trim() || '分享了一条动态';
      const cmtIdx = rawText.indexOf('\n\n【评论区');
      const mainBody = cmtIdx >= 0 ? rawText.slice(0, cmtIdx).trim() : rawText;
      const commentsBody = cmtIdx >= 0 ? rawText.slice(cmtIdx + 2).trim() : '';
      const isFullPost = Boolean(commentsBody || mainBody.includes('\n') || mainBody.length > 90);
      const stateCls = `${isAi ? ' st-cp-imapp-share-card--ai' : ''}${isFullPost ? ' st-cp-imapp-share-card--full' : ''}${pendingFlag ? ' is-pending' : ''}${draftFlag ? ' is-draft' : ''}`;
      const isProfileShare = /^(?:profile|self):/i.test(str(parsed.targetId).trim()) || /主页/.test(appLabel);
      const ctaText = isLive ? '进入直播间' : (isAi ? '查看 AI 对话' : (isProfileShare ? '进入主页' : '查看原帖'));
      return h('button', {
        type: 'button',
        class: `st-cp-imapp-share-card${stateCls}`,
        'data-cp-focus': focusKey || null,
        'aria-label': `${appLabel} 分享卡片：${parsed.author || ''} ${mainBody.slice(0, 80)}，点击${ctaText}`,
        onclick: () => jumpToSharedSource(parsed),
      },
      h('div', { class: 'st-cp-imapp-share-card__top' },
        renderShareBrandBadge(appId, appLabel, isLive),
        parsed.author ? h('span', { class: 'st-cp-imapp-share-card__author', text: parsed.author }) : null),
      h('div', { class: 'st-cp-imapp-share-card__snippet', text: mainBody || '分享了一条动态' }),
      commentsBody
        ? h('div', { class: 'st-cp-imapp-share-card__comments', text: commentsBody })
        : null,
      h('div', { class: 'st-cp-imapp-share-card__foot' },
        h('span', { text: ctaText }),
        icon('chevron')));
    };

    const renderMoneyCard = ({ msg, parsed, pendingFlag, draftFlag }) => {
      const isRed = parsed.kind === 'redpacket';
      const status = draftFlag
        ? 'pending'
        : oneOf((msg && msg.moneyStatus) || parsed.inlineStatus, ['pending', 'accepted', 'returned'], 'pending');
      const settled = !draftFlag && (status === 'accepted' || status === 'returned');
      const canAct = !draftFlag && msg && msg.side === 'other' && status === 'pending';
      const stateCls = `${settled ? ' is-settled' : ''}${pendingFlag ? ' is-pending' : ''}${draftFlag ? ' is-draft' : ''}`;

      const actionsNode = canAct
        ? h('div', { class: 'st-cp-imapp-money-actions' },
          h('button', {
            type: 'button',
            class: 'st-cp-imapp-money-btn st-cp-imapp-money-btn--accept',
            'data-cp-focus': `im-money-accept:${msg.id}`,
            onclick: () => resolveIncomingMoney(contactName, msg, parsed, 'accepted'),
          }, isRed ? '拆红包' : '收款'),
          h('button', {
            type: 'button',
            class: 'st-cp-imapp-money-btn st-cp-imapp-money-btn--return',
            'data-cp-focus': `im-money-return:${msg.id}`,
            onclick: () => resolveIncomingMoney(contactName, msg, parsed, 'returned'),
          }, '退回'))
        : null;

      if (isRed) {
        const statusLabel = draftFlag
          ? '待发送'
          : (status === 'accepted' ? '已领取' : status === 'returned' ? '已退回' : '待拆开');
        const sealChar = status === 'accepted' ? '✓' : (status === 'returned' ? '退' : '開');
        return h('div', {
          class: `st-cp-imapp-money-card st-cp-imapp-money-card--redpacket${stateCls}`,
          role: 'group',
          'aria-label': `红包 ${parsed.displayAmount}，${parsed.note || '恭喜发财，大吉大利'}，${statusLabel}`,
        },
        h('div', { class: 'st-cp-imapp-rp-body' },
          h('div', { class: 'st-cp-imapp-rp-info' },
            h('div', { class: 'st-cp-imapp-rp-wish', text: parsed.note || '恭喜发财，大吉大利' }),
            h('div', { class: 'st-cp-imapp-rp-amount', text: parsed.displayAmount })),
          h('span', { class: 'st-cp-imapp-rp-seal', 'aria-hidden': 'true', text: sealChar })),
        actionsNode,
        h('div', { class: 'st-cp-imapp-money-card__foot' },
          h('span', { text: '红包' }),
          h('span', { text: statusLabel })));
      }

      const statusLabel = draftFlag
        ? '待发送 · 转账'
        : (status === 'accepted' ? '✓ 已收款' : status === 'returned' ? '↩ 已退回' : '待收款');
      return h('div', {
        class: `st-cp-imapp-money-card st-cp-imapp-money-card--transfer${stateCls}`,
        role: 'group',
        'aria-label': `转账 ${parsed.displayAmount}${parsed.note ? `，${parsed.note}` : ''}，${statusLabel}`,
      },
      h('div', { class: 'st-cp-imapp-money-card__top' },
        h('span', { class: 'st-cp-imapp-money-card__kind' }, icon('transfer'), h('span', { text: '转账' })),
        h('span', { class: 'st-cp-imapp-money-card__chip', 'aria-hidden': 'true' })),
      h('div', { class: 'st-cp-imapp-money-card__amount', text: parsed.displayAmount }),
      parsed.note ? h('div', { class: 'st-cp-imapp-money-card__note', text: parsed.note }) : null,
      actionsNode,
      h('div', { class: 'st-cp-imapp-money-card__foot' },
        h('span', { text: 'iMessage 转账' }),
        h('span', { text: statusLabel })));
    };

    const msgs = contact.messages;
    if (!msgs.length && !draft.parts.length) {
      msgNodes.push(h('div', { class: 'st-cp-imapp-empty', text: `和 ${contactName} 的对话从这里开始` }));
    } else {
      let prevTime = '';
      for (let i = 0; i < msgs.length; i += 1) {
        const m = msgs[i];
        const prev = i > 0 ? msgs[i - 1] : null;
        const next = i < msgs.length - 1 ? msgs[i + 1] : null;
        if (m.time !== prevTime) {
          msgNodes.push(h('div', { class: 'st-cp-imapp-time-separator', text: m.time || '今天' }));
          prevTime = m.time;
        }
        const parsedReceipt = typeof parseIMessageMoneyReceipt === 'function' ? parseIMessageMoneyReceipt(m.original) : null;
        if (parsedReceipt && parsedReceipt.isReceipt) {
          const actor = m.side === 'me' ? '你' : (str(m.sender).trim() || contactName);
          const amtSuffix = parsedReceipt.amountText ? ` ${parsedReceipt.amountText}` : '';
          let pillText;
          if (parsedReceipt.action === 'returned') {
            pillText = `${actor} 已退回${parsedReceipt.kind === 'redpacket' ? '红包' : ''}${amtSuffix}`;
          } else if (parsedReceipt.kind === 'redpacket') {
            pillText = `${actor} 已领取红包${amtSuffix}`;
          } else {
            pillText = `${actor} 已收款${amtSuffix}`;
          }
          const isRcptSelected = isSelectMode && ui.imSelectedIds.has(m.id);
          const rcptRow = h('div', {
            class: `st-cp-imapp-receipt-row${isSelectMode ? ' is-selectable' : ''}${isRcptSelected ? ' is-selected' : ''}`,
            'data-msg-id': m.id || null,
          },
            isSelectMode
              ? h('span', {
                class: `st-cp-imapp-select-check${isRcptSelected ? ' is-checked' : ''}`,
                'aria-hidden': 'true',
              }, isRcptSelected ? icon('check') : null)
              : null,
            h('span', { class: 'st-cp-imapp-receipt-pill', role: 'status', text: pillText }));
          attachIMessageLongPress(rcptRow, m, { allowQuote: false });
          msgNodes.push(rcptRow);
          continue;
        }

        const samePrevSpeaker = !isGroup || !prev || prev.side !== 'other' || m.side !== 'other' || str(prev.sender).trim() === str(m.sender).trim();
        const sameNextSpeaker = !isGroup || !next || next.side !== 'other' || m.side !== 'other' || str(next.sender).trim() === str(m.sender).trim();
        const continuous = !!(prev && prev.side === m.side && prev.time === m.time && samePrevSpeaker);
        const hasTail = !next || next.side !== m.side || next.time !== m.time || !sameNextSpeaker;
        const preferZh = vm.prefs.defaultLanguage === 'zh';
        const isToggled = contact.translatedMessageIds.includes(m.id);
        const showTr = !!m.translation && (preferZh ? !isToggled : isToggled);
        const shownText = showTr ? m.translation : m.original;
        const parsedShare = typeof parseIMessageShareContent === 'function'
          ? (parseIMessageShareContent(m.original).isShare ? parseIMessageShareContent(m.original) : parseIMessageShareContent(shownText))
          : null;
        const parsedMoney = typeof parseIMessageMoneyContent === 'function'
          ? (parseIMessageMoneyContent(m.original).isMoney ? parseIMessageMoneyContent(m.original) : parseIMessageMoneyContent(shownText))
          : null;
        const parsedOrig = parseIMessageImageContent(m.original);
        const parsedShown = parseIMessageImageContent(shownText);
        const isPhotoMsg = !!(m.imageUrl || parsedOrig.isImage || parsedShown.isImage);

        let contentNode;
        if (parsedShare && parsedShare.isShare) {
          contentNode = renderShareCard({
            parsed: parsedShare,
            pendingFlag: m.pending,
            draftFlag: false,
            focusKey: `im-share-view:${m.id}`,
          });
        } else if (parsedMoney && parsedMoney.isMoney) {
          contentNode = renderMoneyCard({
            msg: m,
            parsed: parsedMoney,
            pendingFlag: m.pending,
            draftFlag: false,
          });
        } else if (isPhotoMsg) {
          const photoText = parsedShown.isImage
            ? shownText
            : (showTr && m.translation ? `[图片：${m.translation}]` : m.original);
          contentNode = renderPhotoCard({
            text: photoText,
            imageUrl: m.imageUrl,
            messageId: m.id,
            senderName: m.sender || contactName,
            isMe: m.side === 'me',
            pendingFlag: m.pending,
            draftFlag: false,
            focusKey: `im-photo-view:${m.id}`,
          });
        } else {
          const textSpan = h('span', { class: 'st-cp-imapp-bubble-text' });
          appendSafeLinkText(textSpan, shownText);
          contentNode = h('div', { class: `st-cp-imapp-bubble ${m.side}${hasTail ? ' tail' : ''}${m.pending ? ' is-pending' : ''}` }, textSpan);
        }

        const isRowSelected = isSelectMode && ui.imSelectedIds.has(m.id);
        const isMenuOpenOnRow = Boolean(
          !isSelectMode && ui.imActionBubble && ui.imActionBubble.contactName === contactName && ui.imActionBubble.msgId === m.id
        );
        const isFlashing = Boolean(ui.imFlashMsgId && ui.imFlashMsgId === m.id);
        const senderDisplay = str(m.sender).trim() || (groupMembers[0] || contactName);
        const showGroupSenderName = isGroup && m.side === 'other' && !continuous;
        const showGroupSenderAvatar = isGroup && m.side === 'other';

        const bubbleAnchor = h('div', { class: `st-cp-imapp-bubble-anchor ${m.side}` },
          renderBubbleDualPopover(m, m.side, i === 0),
          renderConnectedQuoteRef(m.quote, m.side),
          contentNode);

        const bubbleBodyCol = h('div', { class: `st-cp-imapp-bubble-col ${m.side}` },
          showGroupSenderName
            ? h('button', {
                type: 'button',
                class: 'st-cp-imapp-sender-name',
                title: `点击在输入框 @${senderDisplay}`,
                onclick: (e) => {
                  e.stopPropagation();
                  const atTag = `@${senderDisplay} `;
                  if (!str(draft.text).includes(`@${senderDisplay}`)) {
                    draft.text = `${draft.text}${draft.text && !/\s$/.test(draft.text) ? ' ' : ''}${atTag}`;
                  }
                  ui.focusRequest = 'im-input';
                  paint(true);
                },
              }, senderDisplay)
            : null,
          bubbleAnchor,
          m.translation ? h('button', {
            type: 'button',
            class: 'st-cp-imapp-chat-translation',
            'data-cp-focus': `im-tr:${m.id}`,
            'aria-label': showTr ? '查看原文' : '查看译文',
            onclick: () => toggleIMessageTranslation(contactName, m.id),
          }, showTr ? '查看原文' : '查看译文') : null);

        let groupLeadAvatar = null;
        if (showGroupSenderAvatar) {
          if (hasTail) {
            const sAv = h('button', {
              type: 'button',
              class: `st-cp-imapp-sender-avatar st-cp-imapp-avatar-tone-${imAvatarTone(senderDisplay)} st-cp-avatar-uploadable`,
              title: `点击上传「${senderDisplay}」的头像`,
              'aria-label': `${senderDisplay} 头像`,
              onclick: (e) => {
                e.stopPropagation();
                openAvatarFilePicker({ targetKey: buildPersonAvatarKey(senderDisplay), label: senderDisplay });
              },
            }, imFirstLetter(senderDisplay));
            attachCustomAvatarImg(sAv, resolveCustomAvatarUrl(vm.prefs, { name: senderDisplay }));
            groupLeadAvatar = sAv;
          } else {
            groupLeadAvatar = h('span', { class: 'st-cp-imapp-sender-avatar-spacer', 'aria-hidden': 'true' });
          }
        }

        const innerNode = showGroupSenderAvatar
          ? h('div', { class: 'st-cp-imapp-group-other-wrap' }, groupLeadAvatar, bubbleBodyCol)
          : bubbleBodyCol;

        const row = h('div', {
          class: `st-cp-imapp-bubble-row ${m.side}${isGroup ? ' is-group-msg' : ''}${continuous ? ' continuous' : ''}${m.quote ? ' has-quote' : ''}${isSelectMode ? ' is-selectable' : ''}${isRowSelected ? ' is-selected' : ''}${isMenuOpenOnRow ? ' is-menu-open' : ''}${isFlashing ? ' is-flash-target' : ''}`,
          'data-msg-id': m.id || null,
        },
          isSelectMode
            ? h('span', {
              class: `st-cp-imapp-select-check${isRowSelected ? ' is-checked' : ''}`,
              'aria-hidden': 'true',
            }, isRowSelected ? icon('check') : null)
            : null,
          innerNode);
        attachIMessageLongPress(row, m, { allowQuote: true });
        msgNodes.push(row);
      }
      if (draft.parts.length) {
        msgNodes.push(h('div', { class: 'st-cp-imapp-time-separator st-cp-imapp-time-separator--draft', text: '待发送' }));
        draft.parts.forEach((part, idx) => {
          const isLast = idx === draft.parts.length - 1;
          const partText = isObj(part) ? str(part.text) : str(part);
          const partImg = isObj(part) ? sanitizeIMessageImageUrl(part.imageUrl) : '';
          const partQuote = isObj(part) && typeof normalizeIMessageQuote === 'function' ? normalizeIMessageQuote(part.quote) : null;
          const parsedDraftShare = !partImg && typeof parseIMessageShareContent === 'function' ? parseIMessageShareContent(partText) : null;
          const parsedDraftMoney = !partImg && typeof parseIMessageMoneyContent === 'function' ? parseIMessageMoneyContent(partText) : null;
          const parsedPart = parseIMessageImageContent(partText);
          const isPhotoDraft = !!(partImg || parsedPart.isImage);
          let draftBubble;
          if (parsedDraftShare && parsedDraftShare.isShare) {
            draftBubble = renderShareCard({
              parsed: parsedDraftShare,
              pendingFlag: false,
              draftFlag: true,
              focusKey: `im-draft-share:${idx}`,
            });
          } else if (parsedDraftMoney && parsedDraftMoney.isMoney) {
            draftBubble = renderMoneyCard({
              msg: null,
              parsed: parsedDraftMoney,
              pendingFlag: false,
              draftFlag: true,
            });
          } else if (isPhotoDraft) {
            draftBubble = renderPhotoCard({
              text: partText,
              imageUrl: partImg,
              pendingFlag: false,
              draftFlag: true,
              focusKey: `im-draft-photo:${idx}`,
            });
          } else {
            const textSpan = h('span', { class: 'st-cp-imapp-bubble-text' });
            appendSafeLinkText(textSpan, partText);
            draftBubble = h('div', { class: `st-cp-imapp-bubble me is-draft${isLast ? ' tail' : ''}` }, textSpan);
          }
          msgNodes.push(h('div', { class: `st-cp-imapp-bubble-row me is-draft${idx > 0 ? ' continuous' : ''}${partQuote ? ' has-quote' : ''}` },
            h('div', { class: 'st-cp-imapp-draft-line' },
              h('button', {
                type: 'button',
                class: 'st-cp-imapp-draft-rm',
                'aria-label': '删除这条待发消息',
                'data-cp-focus': `im-draft-rm:${idx}`,
                onclick: () => { draft.parts.splice(idx, 1); paint(true); },
              }, '×'),
              h('div', { class: 'st-cp-imapp-bubble-col me' },
                renderConnectedQuoteRef(partQuote, 'me'),
                draftBubble))));
        });
      }
    }

    if (busy) {
      msgNodes.push(h('div', { class: 'st-cp-imapp-bubble-row other', 'aria-label': '对方正在输入' },
        h('div', { class: 'st-cp-imapp-bubble other tail st-cp-imapp-typing' },
          h('span', { class: 'st-cp-imapp-dot' }),
          h('span', { class: 'st-cp-imapp-dot' }),
          h('span', { class: 'st-cp-imapp-dot' }))));
    }

    const activeQuote = draft.replyQuote;
    const activeQuoteMeta = activeQuote ? resolveQuoteVisualMeta(activeQuote) : null;
    const inputPlaceholder = activeQuote
      ? `回复 ${activeQuote.sender}…`
      : (draft.parts.length ? `已暂存 ${draft.parts.length} 条 · 点绿键发送` : (isGroup ? '在群里发消息（可点上方 @成员）…' : '回车暂存多条 · 点绿键发送'));

    const inputEl = h('textarea', {
      class: 'st-cp-imapp-input',
      rows: '1',
      placeholder: inputPlaceholder,
      'aria-label': activeQuote ? `回复 ${activeQuote.sender}` : `给 ${contactName} 发信息`,
      'data-cp-focus': 'im-input',
      value: draft.text,
      disabled: ui.pending.imessage ? true : null,
    });
    const hasPendingPhoto = Boolean(
      sanitizeIMessageImageUrl(draft.photoUrl || draft.photoUrlInput)
      || (draft.photoOpen && draft.attachTab === 'photo' && str(draft.photoCaption).trim())
    );
    const sendBtn = h('button', {
      type: 'button',
      class: `st-cp-imapp-action-btn${draft.text.trim() || draft.parts.length || hasPendingPhoto ? ' send' : ''}`,
      'aria-label': '发送信息',
      'data-cp-focus': 'im-send',
      disabled: busy ? true : null,
      onclick: () => submitIMessage(contactName),
    }, icon('mic', 'st-cp-imapp-mic-icon'), icon('arrowup', 'st-cp-imapp-send-icon'));

    const syncInputHeight = () => {
      inputEl.style.height = '28px';
      const sh = inputEl.scrollHeight || 28;
      if (sh > 110) {
        inputEl.style.height = '110px';
        inputEl.style.overflowY = 'auto';
      } else {
        inputEl.style.height = `${Math.max(28, sh)}px`;
        inputEl.style.overflowY = 'hidden';
      }
      const pendingImgNow = Boolean(
        sanitizeIMessageImageUrl(draft.photoUrl || draft.photoUrlInput)
        || (draft.photoOpen && draft.attachTab === 'photo' && str(draft.photoCaption).trim())
      );
      sendBtn.classList.toggle('send', !!(inputEl.value.trim() || draft.parts.length || pendingImgNow));
    };

    const countStagedAndPendingImImages = () => {
      let n = draft.parts.filter((p) => isObj(p) && Boolean(sanitizeIMessageImageUrl(p.imageUrl))).length;
      if (sanitizeIMessageImageUrl(draft.photoUrl || draft.photoUrlInput)) n += 1;
      return n;
    };

    const handleImPasteImage = async (e) => {
      const items = e?.clipboardData?.items;
      if (!items) return;
      const imageFiles = [];
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        if (it && typeof it.type === 'string' && it.type.startsWith('image/') && typeof it.getAsFile === 'function') {
          const f = it.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length === 0) return;
      e.preventDefault();
      if (draft.pastingImage) return;
      const remain = 4 - countStagedAndPendingImImages();
      if (remain <= 0) {
        notifyIsland('单次最多连发 4 张图片', 'info');
        return;
      }
      const picked = imageFiles.slice(0, remain);
      const pasteEpoch = ui.chatEpoch;
      draft.pastingImage = true;
      try {
        let added = 0;
        for (const imgFile of picked) {
          const dataUrl = await compressImageFileToDataUrl(imgFile);
          if (ui.chatEpoch !== pasteEpoch) return;
          if (countStagedAndPendingImImages() >= 4) break;
          // Auto-stage any previously pasted/selected pending photo so consecutive Ctrl+V never overwrites it
          if (sanitizeIMessageImageUrl(draft.photoUrl || draft.photoUrlInput)) {
            stagePhotoPart();
          }
          draft.photoOpen = true;
          draft.attachTab = 'photo';
          draft.photoUrl = dataUrl;
          draft.photoUrlInput = '';
          added += 1;
        }
        if (added > 0) {
          const totalNow = countStagedAndPendingImImages();
          notifyIsland(
            totalNow > 1
              ? `已粘贴第 ${totalNow} 张图片（单次最多 4 张 · 对方可直接看图）`
              : '已粘贴图片（对方可直接看图）',
            'success'
          );
          paint(true);
        }
      } catch (err) {
        if (ui.chatEpoch !== pasteEpoch) return;
        notifyIsland(errText(err, '粘贴图片读取失败'), 'error');
      } finally {
        draft.pastingImage = false;
      }
    };

    inputEl.addEventListener('input', () => {
      draft.text = inputEl.value;
      syncInputHeight();
    });
    inputEl.addEventListener('paste', handleImPasteImage);
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && draft.replyQuote) {
        e.preventDefault();
        e.stopPropagation();
        clearIMessageQuote(contactName, true);
        return;
      }
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        submitIMessage(contactName);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !composing) {
        e.preventDefault();
        const cur = inputEl.value.trim();
        if (!cur) return;
        if (draft.replyQuote) {
          draft.parts.push({ text: cur, quote: { ...draft.replyQuote } });
          draft.replyQuote = null;
        } else {
          draft.parts.push(cur);
        }
        draft.text = '';
        ui.imAutoScroll = true;
        ui.focusRequest = 'im-input';
        paint(true);
      }
    });

    const plusBtn = h('button', {
      type: 'button',
      class: `st-cp-imapp-plus-btn${draft.photoOpen ? ' is-open' : ''}`,
      'aria-label': draft.photoOpen ? '收起附件面板' : '打开照片、转账与红包面板',
      'aria-expanded': draft.photoOpen ? 'true' : 'false',
      title: '照片 / 转账 / 红包',
      'data-cp-focus': 'im-plus',
      disabled: ui.pending.imessage ? true : null,
      onclick: (e) => {
        e.preventDefault();
        draft.photoOpen = !draft.photoOpen;
        if (draft.photoOpen) {
          const tab = oneOf(draft.attachTab, ['photo', 'transfer', 'redpacket'], 'photo');
          ui.focusRequest = tab === 'photo' ? 'im-photo-caption' : 'im-money-amount';
        }
        paint(true);
      },
    }, icon('plus', 'st-cp-imapp-plus-icon'));

    const stagePhotoPart = () => {
      const cap = str(draft.photoCaption).trim();
      const cleanUrl = sanitizeIMessageImageUrl(draft.photoUrl || draft.photoUrlInput);
      if (!cap && !cleanUrl) {
        notifyIsland('先写一句画面描述，或选一张图片吧', 'info');
        ui.focusRequest = 'im-photo-caption';
        paint(true);
        return false;
      }
      const finalCap = cap || '分享了一张照片';
      const formatted = `[图片：${finalCap}]`;
      const q = draft.replyQuote ? { ...draft.replyQuote } : null;
      draft.parts.push(
        cleanUrl || q
          ? {
              text: formatted,
              ...(cleanUrl ? { imageUrl: cleanUrl, hasUserCaption: Boolean(cap) } : {}),
              ...(q ? { quote: q } : {}),
            }
          : formatted
      );
      if (q) draft.replyQuote = null;
      draft.photoCaption = '';
      draft.photoUrl = '';
      draft.photoUrlInput = '';
      draft.photoOpen = false;
      ui.imAutoScroll = true;
      return true;
    };

    const stageMoneyPart = (kind) => {
      const isRed = kind === 'redpacket';
      const amtKey = isRed ? 'redpacketAmount' : 'transferAmount';
      const noteKey = isRed ? 'redpacketNote' : 'transferNote';
      const rawAmt = str(draft[amtKey]).replace(/[^\d.,]/g, '').trim();
      const numeric = parseFloat(rawAmt.replace(/,/g, ''));
      if (!rawAmt || !Number.isFinite(numeric) || numeric <= 0) {
        notifyIsland('请先输入大于 0 的金额', 'info');
        ui.focusRequest = 'im-money-amount';
        paint(true);
        return false;
      }
      const cur = getActiveImCurrency();
      const rawNote = str(draft[noteKey]).trim();
      const finalNote = rawNote || (isRed ? '恭喜发财，大吉大利' : '');
      const token = formatIMessageMoneyToken({
        kind: isRed ? 'redpacket' : 'transfer',
        currency: cur,
        amount: rawAmt,
        note: finalNote,
      });
      draft.parts.push(token);
      draft[amtKey] = '';
      draft[noteKey] = '';
      draft.photoOpen = false;
      ui.imAutoScroll = true;
      return true;
    };

    let photoSheet = null;
    if (draft.photoOpen) {
      const attachTab = oneOf(draft.attachTab, ['photo', 'transfer', 'redpacket'], 'photo');
      draft.attachTab = attachTab;

      const tabHead = h('div', { class: 'st-cp-imapp-photo-sheet__head' },
        h('div', { class: 'st-cp-imapp-attach-tabs', role: 'tablist', 'aria-label': '附件类型' },
          [
            ['photo', '照片', 'photo'],
            ['transfer', '转账', 'transfer'],
            ['redpacket', '红包', 'redpacket'],
          ].map(([tKey, tLabel, tIcon]) => h('button', {
            type: 'button',
            role: 'tab',
            'aria-selected': attachTab === tKey ? 'true' : 'false',
            class: `st-cp-imapp-attach-tab st-cp-imapp-attach-tab--${tKey}${attachTab === tKey ? ' is-active' : ''}`,
            'data-cp-focus': `im-attach-tab:${tKey}`,
            onclick: () => {
              draft.attachTab = tKey;
              ui.focusRequest = tKey === 'photo' ? 'im-photo-caption' : 'im-money-amount';
              paint(true);
            },
          }, icon(tIcon), h('span', { text: tLabel })))),
        h('button', {
          type: 'button',
          class: 'st-cp-chip',
          'data-cp-focus': 'im-photo-fold',
          onclick: () => { draft.photoOpen = false; paint(true); },
        }, '收起'));

      if (attachTab === 'photo') {
        const capInput = h('input', {
          class: 'st-cp-input',
          type: 'text',
          maxlength: '140',
          placeholder: '画面说明（选填 · 已传真图时对方可直接看图）',
          'aria-label': '照片画面描述',
          'data-cp-focus': 'im-photo-caption',
          value: str(draft.photoCaption),
        });
        capInput.addEventListener('input', () => {
          draft.photoCaption = capInput.value;
          syncInputHeight();
        });
        capInput.addEventListener('paste', handleImPasteImage);
        capInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing && !composing) {
            e.preventDefault();
            if (stagePhotoPart()) paint(true);
          }
        });

        const fileInput = h('input', {
          type: 'file',
          accept: 'image/*',
          class: 'st-cp-sr-only',
          tabindex: '-1',
        });
        fileInput.addEventListener('change', async () => {
          const f = fileInput.files && fileInput.files[0];
          fileInput.value = '';
          if (!f) return;
          try {
            const dataUrl = await compressImageFileToDataUrl(f);
            draft.photoUrl = dataUrl;
            draft.photoUrlInput = '';
            notifyIsland('照片已压缩就绪', 'success');
            paint(true);
          } catch (err) {
            notifyIsland(errText(err, '读取本地图片失败'), 'error');
          }
        });

        const urlInput = h('input', {
          class: 'st-cp-input st-cp-imapp-photo-sheet__url',
          type: 'text',
          inputmode: 'url',
          autocomplete: 'off',
          spellcheck: 'false',
          placeholder: '或贴 https:// 图片链接（选填）',
          'aria-label': '可选图片链接',
          'data-cp-focus': 'im-photo-url',
          value: str(draft.photoUrlInput),
        });
        urlInput.addEventListener('input', () => {
          draft.photoUrlInput = urlInput.value;
          const prevUrl = draft.photoUrl;
          const clean = sanitizeIMessageImageUrl(urlInput.value);
          if (clean) draft.photoUrl = clean;
          else if (!str(draft.photoUrl).startsWith('data:image/')) draft.photoUrl = '';
          if (draft.photoUrl !== prevUrl) paint(true);
        });

        const activePreviewUrl = sanitizeIMessageImageUrl(draft.photoUrl || draft.photoUrlInput);
        photoSheet = h('div', { class: 'st-cp-imapp-photo-sheet', role: 'region', 'aria-label': '发送照片卡片' },
          tabHead,
          capInput,
          h('div', { class: 'st-cp-imapp-photo-sheet__row' },
            fileInput,
            h('button', {
              type: 'button',
              class: 'st-cp-chip',
              'data-cp-focus': 'im-photo-file',
              onclick: () => fileInput.click(),
            }, icon('upload'), '本地选图'),
            urlInput),
          activePreviewUrl
            ? h('div', { class: 'st-cp-imapp-photo-preview' },
              h('img', { class: 'st-cp-imapp-photo-preview__img', src: activePreviewUrl, alt: '已选照片缩略图' }),
              h('span', { class: 'st-cp-imapp-photo-preview__meta', text: activePreviewUrl.startsWith('data:image/') ? '已附高清图片（≤960px · AI 可直接识图）' : activePreviewUrl }),
              h('button', {
                type: 'button',
                class: 'st-cp-chip st-cp-chip--danger',
                'data-cp-focus': 'im-photo-clear',
                onclick: () => { draft.photoUrl = ''; draft.photoUrlInput = ''; paint(true); },
              }, '清除'))
            : null,
          h('div', { class: 'st-cp-imapp-photo-sheet__actions' },
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
              'data-cp-focus': 'im-photo-stage',
              disabled: busy ? true : null,
              onclick: () => { if (stagePhotoPart()) paint(true); },
            }, '暂存进聊天框'),
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
              'data-cp-focus': 'im-photo-send',
              disabled: busy ? true : null,
              onclick: () => { if (stagePhotoPart()) submitIMessage(contactName); },
            }, '直接发送')));
      } else {
        const isRed = attachTab === 'redpacket';
        const amtKey = isRed ? 'redpacketAmount' : 'transferAmount';
        const noteKey = isRed ? 'redpacketNote' : 'transferNote';
        const cur = getActiveImCurrency();

        const currencyBar = h('div', { class: 'st-cp-imapp-currencies' },
          h('span', { class: 'st-cp-imapp-currencies__label', text: isRed ? '红包币种' : '转账币种' }),
          h('div', { class: 'st-cp-imapp-currencies__pills', role: 'radiogroup', 'aria-label': '选择币种' },
            CURRENCY_LIST.map((sym) => h('button', {
              type: 'button',
              role: 'radio',
              'aria-checked': cur === sym ? 'true' : 'false',
              class: `st-cp-imapp-curbtn${isRed ? ' st-cp-imapp-curbtn--rp' : ''}${cur === sym ? ' is-active' : ''}`,
              'data-cp-focus': `im-cur:${sym}`,
              onclick: () => {
                ui.imCurrency = sym;
                paint(true);
              },
            }, sym))));

        const amtInput = h('input', {
          class: 'st-cp-imapp-amountbox__input',
          type: 'text',
          inputmode: 'decimal',
          autocomplete: 'off',
          maxlength: '16',
          placeholder: isRed ? '8888' : '5200',
          'aria-label': isRed ? '红包金额' : '转账金额',
          'data-cp-focus': 'im-money-amount',
          value: str(draft[amtKey]),
        });
        amtInput.addEventListener('input', () => { draft[amtKey] = amtInput.value; });
        amtInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing && !composing) {
            e.preventDefault();
            if (stageMoneyPart(attachTab)) paint(true);
          }
        });

        const quickAmts = h('div', { class: 'st-cp-imapp-quickamts', 'aria-label': '快捷金额' },
          ['520', '1314', '8888', '52000'].map((val) => h('button', {
            type: 'button',
            class: 'st-cp-imapp-quickamt',
            'data-cp-focus': `im-quick-amt:${val}`,
            onclick: () => {
              draft[amtKey] = val;
              paint(true);
            },
          }, `${cur}${val}`)));

        const noteInput = h('input', {
          class: 'st-cp-input',
          type: 'text',
          maxlength: '60',
          placeholder: isRed ? '恭喜发财，大吉大利' : '转账说明（可选，如：拿去买包）',
          'aria-label': isRed ? '红包祝福语' : '转账说明',
          'data-cp-focus': 'im-money-note',
          value: str(draft[noteKey]),
        });
        noteInput.addEventListener('input', () => { draft[noteKey] = noteInput.value; });
        noteInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing && !composing) {
            e.preventDefault();
            if (stageMoneyPart(attachTab)) paint(true);
          }
        });

        photoSheet = h('div', {
          class: 'st-cp-imapp-photo-sheet',
          role: 'region',
          'aria-label': isRed ? '发送红包' : '发送转账',
        },
        tabHead,
        currencyBar,
        h('div', { class: 'st-cp-imapp-amountbox' },
          h('span', { class: 'st-cp-imapp-amountbox__sym', text: cur }),
          amtInput),
        quickAmts,
        noteInput,
        h('div', { class: 'st-cp-imapp-photo-sheet__actions' },
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
            'data-cp-focus': 'im-money-stage',
            disabled: busy ? true : null,
            onclick: () => { if (stageMoneyPart(attachTab)) paint(true); },
          }, '暂存进聊天框'),
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
            'data-cp-focus': 'im-money-send',
            disabled: busy ? true : null,
            onclick: () => { if (stageMoneyPart(attachTab)) submitIMessage(contactName); },
          }, '直接发送')));
      }
    }

    const inputArea = isSelectMode
      ? h('div', { class: 'st-cp-imapp-select-bar st-cp-glass', role: 'toolbar', 'aria-label': '批量删除聊天记录操作栏' },
        h('span', {
          class: 'st-cp-imapp-select-hint',
          text: selectedCount > 0 ? `将删除所选 ${selectedCount} 条消息` : '点选气泡可批量删减记录',
        }),
        h('button', {
          type: 'button',
          class: 'st-cp-imapp-select-del',
          'data-cp-focus': 'im-select-delete',
          disabled: selectedCount === 0 ? true : null,
          onclick: confirmDeleteSelectedIMessages,
        }, icon('trash'), h('span', { text: selectedCount > 0 ? `删除 (${selectedCount})` : '删除' })))
      : h('div', { class: 'st-cp-imapp-input-area st-cp-glass' },
        photoSheet,
        isGroup && groupMembers.length > 0
          ? h('div', { class: 'st-cp-imapp-at-strip', 'aria-label': '快速艾特群成员' },
              ['所有人', ...groupMembers].map((mName) => h('button', {
                type: 'button',
                class: `st-cp-imapp-at-pill${str(draft.text).includes(`@${mName}`) ? ' is-active' : ''}`,
                'data-cp-focus': `im-at:${mName}`,
                onclick: () => {
                  const tag = `@${mName} `;
                  if (!str(draft.text).includes(`@${mName}`)) {
                    draft.text = `${draft.text}${draft.text && !/\s$/.test(draft.text) ? ' ' : ''}${tag}`;
                  }
                  ui.focusRequest = 'im-input';
                  paint(true);
                },
              }, `@${mName}`)))
          : null,
        h('div', { class: 'st-cp-imapp-input-row' },
          plusBtn,
          h('div', { class: `st-cp-imapp-input-wrapper${activeQuoteMeta ? ' has-quote' : ''}` },
            activeQuoteMeta
              ? h('div', { class: `st-cp-imapp-replybar${activeQuoteMeta.isFromMe ? ' is-quoted-me' : ''}` },
                  h('button', {
                    type: 'button',
                    class: 'st-cp-imapp-replybar__body',
                    'aria-label': `定位到 ${activeQuoteMeta.sender} 的原消息：${activeQuoteMeta.displayTxt}`,
                    onclick: (e) => {
                      e.stopPropagation();
                      jumpToQuotedMessage(activeQuote);
                    },
                  },
                  activeQuoteMeta.thumbUrl
                    ? h('img', { class: 'st-cp-imapp-replybar__thumb', src: activeQuoteMeta.thumbUrl, alt: '', draggable: 'false' })
                    : null,
                  h('span', { class: 'st-cp-imapp-replybar__main' },
                    h('span', { class: 'st-cp-imapp-replybar__head' },
                      icon('replyturn', 'st-cp-imapp-replybar__icon'),
                      h('span', { class: 'st-cp-imapp-replybar__label', text: '回复' }),
                      h('span', { class: 'st-cp-imapp-replybar__who', text: activeQuoteMeta.sender })),
                    h('span', { class: 'st-cp-imapp-replybar__txt-wrap' },
                      !activeQuoteMeta.thumbUrl && activeQuoteMeta.badgeIcon
                        ? icon(activeQuoteMeta.badgeIcon, 'st-cp-imapp-replybar__kind-icon')
                        : null,
                      h('span', { class: 'st-cp-imapp-replybar__txt', text: activeQuoteMeta.displayTxt })))),
                  h('button', {
                    type: 'button',
                    class: 'st-cp-imapp-replybar__cancel',
                    'aria-label': `取消回复 ${activeQuoteMeta.sender}`,
                    'data-cp-focus': 'im-quote-cancel',
                    onclick: (e) => {
                      e.stopPropagation();
                      clearIMessageQuote(contactName, true);
                    },
                  }, icon('close', 'st-cp-imapp-replybar__cancel-icon')))
              : null,
            h('div', { class: 'st-cp-imapp-input-fieldrow' }, inputEl, sendBtn))));

    const lightboxNode = ui.imLightbox && sanitizeIMessageImageUrl(ui.imLightbox.url)
      ? h('div', {
        class: 'st-cp-imapp-lightbox',
        role: 'dialog',
        'aria-label': '照片大图预览',
        onclick: () => { ui.imLightbox = null; paint(true); },
      },
      h('img', {
        class: 'st-cp-imapp-lightbox__img',
        src: sanitizeIMessageImageUrl(ui.imLightbox.url),
        alt: str(ui.imLightbox.caption) || '照片大图',
        onclick: (e) => e.stopPropagation(),
      }),
      ui.imLightbox.caption ? h('div', { class: 'st-cp-imapp-lightbox__cap', text: ui.imLightbox.caption }) : null,
      h('button', {
        type: 'button',
        class: 'st-cp-imapp-lightbox__close',
        'data-cp-focus': 'im-lightbox-close',
        onclick: () => { ui.imLightbox = null; paint(true); },
      }, '关闭 ×'))
      : null;

    const chatScroller = scroller(`imessage:chat:${contactName}`, 'st-cp-imapp-message-list', msgNodes);
    chatScroller.addEventListener('scroll', () => {
      if (!ui.imActionBubble) return;
      const now = Date.now();
      if (now - (chatScroller.__cpRestoredAt || 0) < 120 || now - (ui.imActionBubble.openedAt || 0) < 120) {
        return;
      }
      const baseScroll = typeof ui.imActionBubble.openScrollTop === 'number'
        ? ui.imActionBubble.openScrollTop
        : chatScroller.scrollTop;
      if (Math.abs((chatScroller.scrollTop || 0) - baseScroll) > 8) {
        closeBubbleActionMenuInPlace();
      }
    }, { passive: true });

    const chatSection = h('section', {
      class: 'st-cp-app st-cp-imapp st-cp-imapp-chat',
      'aria-label': `与 ${contactName} 的聊天`,
    },
      header,
      chatScroller,
      inputArea,
      lightboxNode);

    chatSection.addEventListener('click', (e) => {
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('.st-cp-imapp-popmenu')) {
        return;
      }
      if (ui.imPointerHoldingMenu || Date.now() < (ui.imSuppressClickUntil || 0)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (ui.imActionBubble) {
        closeBubbleActionMenuInPlace();
      }
    }, true);

    return chatSection;
  }

  /* ---------------------------- 线上专属预设（设置内） ---------------------------- */
  function formatSamplingSummary(sampling) {
    if (!isObj(sampling)) return '';
    const parts = [];
    if (sampling.temperature !== null) parts.push(`Temp ${sampling.temperature}`);
    if (sampling.topP !== null) parts.push(`Top P ${sampling.topP}`);
    if (sampling.maxTokens !== null) parts.push(`Max ${sampling.maxTokens}`);
    return parts.join(' · ');
  }
  async function handlePresetFile(scopeId, file) {
    if (!file || ui.pending.presetImport) return;
    ui.pending.presetImport = true;
    ui.presetStatus = null;
    const seq = ui.islandSeq;
    paint(true);
    try {
      const jsonText = await readFileText(file);
      const res = await callAsync('onImportOnlinePreset', { scopeId, fileName: str(file.name) || 'preset.json', jsonText });
      const r = isObj(res) ? res : { ok: false, message: '导入没有返回结果' };
      const ok = r.ok === true;
      const msg = str(r.message) || (ok ? `已导入预设「${str(r.presetName) || file.name}」` : '预设 JSON 格式无法识别');
      ui.presetStatus = { scopeId, ok, text: msg };
      if (ui.islandSeq === seq) notifyIsland(msg, ok ? 'success' : 'error');
    } catch (err) {
      const msg = errText(err, '导入预设失败');
      ui.presetStatus = { scopeId, ok: false, text: msg };
      notifyIsland(msg, 'error');
    } finally {
      ui.pending.presetImport = false;
      paint(true);
    }
  }
  function triggerTextFileDownload(fileName, textContent) {
    if (!doc || typeof Blob === 'undefined' || typeof URL === 'undefined') return false;
    try {
      const blob = new Blob([String(textContent || '')], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = url;
      a.download = str(fileName).trim() || 'cyberphone_preset.json';
      a.style.display = 'none';
      doc.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 200);
      return true;
    } catch (_) {
      return false;
    }
  }

  function buildOnlinePresetSection(group) {
    const scopeId = oneOf(ui.presetScopeId, PRESET_SCOPE_IDS, 'weibo');
    const cfg = vm.onlinePresets[scopeId] || { enabled: true, isBuiltin: true, useSampling: false, effectiveSource: 'builtin', preset: null };
    const scopeLabel = (PRESET_SCOPES.find(([id]) => id === scopeId) || ['', scopeId])[1];
    const isCustom = cfg.effectiveSource === 'self' && !cfg.isBuiltin;

    const scopeTabs = h('div', { class: 'st-cp-wb-apps', role: 'tablist', 'aria-label': '选择要配置预设的应用' },
      PRESET_SCOPES.map(([id, label]) => {
        const sc = vm.onlinePresets[id];
        const hasCustom = !!(sc && sc.effectiveSource === 'self' && !sc.isBuiltin);
        return h('button', {
          type: 'button',
          role: 'tab',
          class: `st-cp-chip st-cp-wb-appbtn${scopeId === id ? ' is-active' : ''}`,
          'aria-selected': scopeId === id ? 'true' : 'false',
          'data-cp-focus': `preset-scope:${id}`,
          onclick: () => { if (ui.presetScopeId !== id) { ui.presetScopeId = id; paint(true); } },
        },
        label,
        hasCustom ? h('span', { class: 'st-cp-wb-count', text: '自' }) : null);
      }));

    const fileInput = h('input', {
      type: 'file',
      accept: '.json,application/json',
      class: 'st-cp-sr-only',
      'data-cp-focus': 'preset-file',
      tabindex: '-1',
    });
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (file) handlePresetFile(scopeId, file);
    });

    const samplingSummary = cfg.preset ? formatSamplingSummary(cfg.preset.sampling) : '';

    const rows = [
      ui.settingsReturnScreen === 'camera'
        ? h('div', { class: 'st-cp-row st-cp-row--actions' },
            h('span', { class: 'st-cp-row__desc', text: `已定位至「${scopeLabel}」预设，可直接展开修改条目或切换版本` }),
            h('button', {
              type: 'button',
              class: 'st-cp-chip is-active',
              'data-cp-focus': 'preset-return-camera',
              onclick: () => {
                ui.settingsReturnScreen = '';
                switchScreen('camera');
              },
            }, '← 返回相机'))
        : null,
      h('div', { class: 'st-cp-row st-cp-row--wbapps' }, scopeTabs),
      h('div', { class: 'st-cp-row' },
        h('div', { class: 'st-cp-row__text' },
          h('span', { class: 'st-cp-row__label', text: '应用预设采样参数（温度 / Top P）' }),
          h('span', { class: 'st-cp-row__desc', text: samplingSummary ? `当前预设参数：${samplingSummary}` : '开启后会把预设里的温度与 Top P 仅用于小手机后台刷帖' })),
        switchEl(cfg.useSampling, '应用预设采样参数', (next) => {
          cfg.useSampling = next;
          paint(true);
          emit('onToggleOnlinePresetSampling', { scopeId, useSampling: next });
        }, 'preset-sampling')),
      h('div', { class: 'st-cp-row st-cp-row--actions' },
        fileInput,
        h('span', { class: 'st-cp-row__desc', text: `每个 App 均常驻一份预设（不可删空）；可导入酒馆预设 JSON 覆盖「${scopeLabel}」，或随时恢复内置默认` }),
        h('button', {
          type: 'button',
          class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
          'data-cp-focus': 'preset-import',
          disabled: ui.pending.presetImport ? true : null,
          onclick: () => fileInput.click(),
        }, icon('upload'), ui.pending.presetImport ? '导入中…' : '导入 JSON 覆盖')),
    ];

    if (ui.presetStatus && ui.presetStatus.scopeId === scopeId) {
      rows.push(h('div', {
        class: `st-cp-testline st-cp-testline--${ui.presetStatus.ok ? 'ok' : 'fail'}`,
        role: ui.presetStatus.ok ? 'status' : 'alert',
      },
      h('span', { class: 'st-cp-testline__dot', 'aria-hidden': 'true' }),
      h('span', { text: ui.presetStatus.text })));
    }

    if (cfg.preset) {
      const p = cfg.preset;
      const expanded = ui.presetExpanded.has(scopeId);
      const activeCount = p.entries.filter((e) => e.enabled).length;
      const hasDisabledEntry = activeCount < p.entries.length;
      const beforeCount = p.entries.filter((e) => e.position !== 'after').length;
      const afterCount = p.entries.length - beforeCount;
      const metaParts = [`已启 ${activeCount}/${p.entries.length} · 前置 ${beforeCount} · 后置 ${afterCount}`];
      if (samplingSummary) metaParts.push(samplingSummary);

      rows.push(h('div', { class: 'st-cp-wb-book' },
        h('div', { class: 'st-cp-wb-book__head' },
          h('span', { class: 'st-cp-wb-book__icon', 'aria-hidden': 'true' }, icon('gear')),
          h('div', { class: 'st-cp-wb-book__info' },
            h('div', { class: 'st-cp-wb-entry__top' },
              h('span', {
                class: `st-cp-wb-pill ${isCustom ? 'st-cp-wb-pill--scope' : 'st-cp-wb-pill--const'}`,
                text: isCustom ? '自定义预设' : '内置默认',
              }),
              h('div', { class: 'st-cp-wb-book__name', text: p.name })),
            h('div', { class: 'st-cp-wb-book__meta', text: metaParts.join(' · ') }))),
        h('div', { class: 'st-cp-wb-book__btns' },
          h('button', {
            type: 'button',
            class: 'st-cp-chip',
            'aria-expanded': expanded ? 'true' : 'false',
            'data-cp-focus': `preset-expand:${scopeId}`,
            onclick: () => {
              if (expanded) ui.presetExpanded.delete(scopeId);
              else ui.presetExpanded.add(scopeId);
              paint(true);
            },
          }, expanded ? '收起条目' : `展开条目 (${p.entries.length})`),
          h('button', {
            type: 'button',
            class: 'st-cp-chip',
            'data-cp-focus': `preset-add-entry:${scopeId}`,
            onclick: () => {
              ui.presetExpanded.add(scopeId);
              if (ui.presetCreatingForScope === scopeId) {
                ui.presetCreatingForScope = '';
                ui.presetCreateDraft = null;
              } else {
                ui.presetCreatingForScope = scopeId;
                ui.presetCreateDraft = { name: '新增自定义条目', role: 'system', position: 'before', content: '' };
              }
              paint(true);
            },
          }, ui.presetCreatingForScope === scopeId ? '取消新增' : '+ 新增条目'),
          h('button', {
            type: 'button',
            class: 'st-cp-chip',
            'data-cp-focus': `preset-export:${scopeId}`,
            onclick: async () => {
              try {
                const res = await callAsync('onExportOnlinePreset', { scopeId });
                if (isObj(res) && res.jsonText) {
                  const ok = triggerTextFileDownload(res.fileName || `cyberphone_${scopeId}_preset.json`, res.jsonText);
                  notifyIsland(ok ? `已导出「${scopeLabel}」预设 JSON` : '导出未成功', ok ? 'success' : 'info');
                }
              } catch (err) {
                notifyIsland(errText(err, '导出预设失败'), 'error');
              }
            },
          }, '导出 JSON'),
          ...(Array.isArray(cfg.builtinVariants) && cfg.builtinVariants.length > 1
            ? cfg.builtinVariants.map((bv) => h('button', {
                type: 'button',
                class: `st-cp-chip${bv.active && !hasDisabledEntry ? ' is-active' : ''}`,
                title: bv.description || bv.shortLabel,
                'data-cp-focus': `preset-variant:${scopeId}:${bv.variantId}`,
                onclick: () => {
                  ui.presetStatus = null;
                  ui.presetEditingEntry = null;
                  emit('onRestoreBuiltinPreset', { scopeId, variantId: bv.variantId, label: bv.shortLabel });
                },
              }, bv.shortLabel))
            : [(isCustom || hasDisabledEntry) ? h('button', {
                type: 'button',
                class: 'st-cp-chip',
                'data-cp-focus': `preset-restore:${scopeId}`,
                onclick: () => {
                  ui.presetStatus = null;
                  ui.presetEditingEntry = null;
                  emit('onRestoreBuiltinPreset', { scopeId });
                },
              }, '恢复内置默认') : null])),
        expanded ? h('div', { class: 'st-cp-wb-entries' },
          ui.presetCreatingForScope === scopeId && ui.presetCreateDraft ? (() => {
            const cd = ui.presetCreateDraft;
            const nameInp = h('input', { class: 'st-cp-input', type: 'text', placeholder: '条目名称', value: cd.name });
            nameInp.addEventListener('input', () => { cd.name = nameInp.value; });
            const contentTa = h('textarea', { class: 'st-cp-textarea st-cp-preset-editor__ta', rows: '6', placeholder: '输入提示词正文（支持 {{char}}、{{user}} 及所有 {{cp_*}} 插口宏）…' });
            contentTa.value = cd.content;
            contentTa.addEventListener('input', () => { cd.content = contentTa.value; });
            return h('div', { class: 'st-cp-preset-editor' },
              h('div', { class: 'st-cp-row__label', text: `新增「${scopeLabel}」提示词条目` }),
              nameInp,
              h('div', { class: 'st-cp-preset-editor__meta' },
                segmented([{ value: 'before', label: '前置' }, { value: 'after', label: '后置' }], cd.position, (v) => { cd.position = v; paint(true); }, '条目位置', 'preset-new-pos'),
                segmented([{ value: 'system', label: 'system' }, { value: 'user', label: 'user' }, { value: 'assistant', label: 'assistant' }], cd.role, (v) => { cd.role = v; paint(true); }, '条目角色', 'preset-new-role')),
              contentTa,
              h('div', { class: 'st-cp-row__btns' },
                h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', onclick: () => { ui.presetCreatingForScope = ''; ui.presetCreateDraft = null; paint(true); } }, '取消'),
                h('button', {
                  type: 'button',
                  class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
                  onclick: async () => {
                    if (!str(cd.content).trim()) { notifyIsland('请先填写条目正文内容', 'info'); return; }
                    await callAsync('onCreateOnlinePresetEntry', { scopeId, name: cd.name, role: cd.role, position: cd.position, content: cd.content });
                    ui.presetCreatingForScope = '';
                    ui.presetCreateDraft = null;
                    paint(true);
                  },
                }, '保存新增')));
          })() : null,
          p.entries.length
            ? p.entries.map((entry) => {
              const viewKey = `${scopeId}:${entry.uid}`;
              const isViewing = ui.presetViewedEntries.has(viewKey);
              const isEditing = ui.presetEditingEntry
                && ui.presetEditingEntry.scopeId === scopeId
                && String(ui.presetEditingEntry.entryUid) === String(entry.uid);
              const fullText = str(entry.fullContent || entry.contentPreview);

              let editorNode = null;
              if (isEditing) {
                const ed = ui.presetEditingEntry;
                const nameInp = h('input', {
                  class: 'st-cp-input',
                  type: 'text',
                  placeholder: '条目名称',
                  value: ed.name,
                  'data-cp-focus': `preset-edit-name:${viewKey}`,
                });
                nameInp.addEventListener('input', () => { ed.name = nameInp.value; });
                const contentTa = h('textarea', {
                  class: 'st-cp-textarea st-cp-preset-editor__ta',
                  rows: '8',
                  placeholder: '编辑条目完整内容…',
                  'data-cp-focus': `preset-edit-content:${viewKey}`,
                });
                contentTa.value = ed.content;
                contentTa.addEventListener('input', () => { ed.content = contentTa.value; });

                editorNode = h('div', { class: 'st-cp-preset-editor' },
                  nameInp,
                  h('div', { class: 'st-cp-preset-editor__meta' },
                    segmented([{ value: 'before', label: '前置' }, { value: 'after', label: '后置' }], ed.position, (v) => { ed.position = v; paint(true); }, '条目位置', `preset-pos:${viewKey}`),
                    segmented([{ value: 'system', label: 'system' }, { value: 'user', label: 'user' }, { value: 'assistant', label: 'assistant' }], ed.role, (v) => { ed.role = v; paint(true); }, '条目角色', `preset-role:${viewKey}`)),
                  contentTa,
                  h('div', { class: 'st-cp-preset-editor__foot' },
                    p.entries.length > 1 ? h('button', {
                      type: 'button',
                      class: 'st-cp-chip',
                      onclick: async () => {
                        await callAsync('onDeleteOnlinePresetEntry', { scopeId, entryUid: entry.uid });
                        ui.presetEditingEntry = null;
                        paint(true);
                      },
                    }, '删除此条') : h('span'),
                    h('div', { class: 'st-cp-row__btns' },
                      h('button', {
                        type: 'button',
                        class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
                        onclick: () => { ui.presetEditingEntry = null; paint(true); },
                      }, '取消'),
                      h('button', {
                        type: 'button',
                        class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
                        'data-cp-focus': `preset-save:${viewKey}`,
                        onclick: async () => {
                          if (!str(ed.content).trim()) {
                            notifyIsland('预设条目内容不能为空', 'error');
                            return;
                          }
                          await callAsync('onUpdateOnlinePresetEntry', {
                            scopeId,
                            entryUid: entry.uid,
                            name: ed.name,
                            role: ed.role,
                            position: ed.position,
                            content: ed.content,
                          });
                          ui.presetEditingEntry = null;
                          paint(true);
                        },
                      }, '保存修改'))));
              }

              return h('div', { class: `st-cp-wb-entry st-cp-wb-entry--preset${entry.enabled ? '' : ' is-off'}` },
                h('div', { class: 'st-cp-wb-entry__row' },
                  h('div', { class: 'st-cp-wb-entry__main' },
                    h('div', { class: 'st-cp-wb-entry__top' },
                      h('span', { class: `st-cp-wb-pill st-cp-wb-pill--${entry.position === 'after' ? 'after' : 'before'}`, text: entry.position === 'after' ? '后置' : '前置' }),
                      h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--role', text: entry.role }),
                      entry.hasDynamicSlots ? h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--key', text: '动态接口' }) : null,
                      h('span', { class: 'st-cp-wb-entry__title', text: entry.name }),
                      entry.charCount
                        ? h('span', {
                            class: 'st-cp-wb-entry__chars',
                            text: entry.hasDynamicSlots ? `模板 ${entry.charCount} 字 · 实填见透视镜` : `${entry.charCount} 字`,
                          })
                        : null),
                    (!isViewing && !isEditing && entry.contentPreview)
                      ? h('div', { class: 'st-cp-wb-entry__preview', text: entry.contentPreview })
                      : null,
                    h('div', { class: 'st-cp-preset-entry-actions' },
                      h('button', {
                        type: 'button',
                        class: `st-cp-chip st-cp-chip--xs${isViewing ? ' is-active' : ''}`,
                        'data-cp-focus': `preset-view:${viewKey}`,
                        onclick: () => {
                          if (isViewing) ui.presetViewedEntries.delete(viewKey);
                          else ui.presetViewedEntries.add(viewKey);
                          paint(true);
                        },
                      }, isViewing ? '收起全文' : '展开查看'),
                      h('button', {
                        type: 'button',
                        class: `st-cp-chip st-cp-chip--xs${isEditing ? ' is-active' : ''}`,
                        'data-cp-focus': `preset-edit:${viewKey}`,
                        onclick: () => {
                          if (isEditing) {
                            ui.presetEditingEntry = null;
                          } else {
                            ui.presetEditingEntry = {
                              scopeId,
                              entryUid: entry.uid,
                              name: entry.name,
                              role: entry.role,
                              position: entry.position,
                              content: fullText,
                            };
                          }
                          paint(true);
                        },
                      }, isEditing ? '收起编辑' : '编辑内容'))),
                  switchEl(entry.enabled, `开关预设条目 ${entry.name}`, (next) => {
                    entry.enabled = next;
                    paint(true);
                    emit('onToggleOnlinePresetEntry', { scopeId, entryUid: entry.uid, enabled: next });
                  }, `preset-entry:${scopeId}:${entry.uid}`)),
                (isViewing && !isEditing)
                  ? h('div', { class: 'st-cp-preset-fullview', text: fullText || '（空条目）' })
                  : null,
                editorNode);
            })
            : h('div', { class: 'st-cp-wb-empty', text: '这份预设里没有可用的提示词条目' })) : null));
    }

    const sec = group('线上专属预设（JSON）', rows.filter(Boolean), '可导入酒馆预设作为小手机专属文风/破限提示词（全局通用或按 App 独立覆盖），绝不修改酒馆线下主预设，也不保存任何 API 密钥。');
    sec.setAttribute('data-cp-section', 'online-preset');
    return sec;
  }

  /* ---------------------------- 世界书挂载（设置内） ---------------------------- */
  function readFileText(file) {
    if (file && typeof file.text === 'function') return file.text();
    return new Promise((resolve, reject) => {
      if (typeof FileReader === 'undefined') { reject(new Error('当前浏览器不支持读取本地文件')); return; }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('读取世界书文件失败'));
      reader.readAsText(file);
    });
  }
  async function handleWorldbookFile(appId, file) {
    if (!file || ui.pending.wbImport) return;
    ui.pending.wbImport = true;
    ui.wbStatus = null;
    const seq = ui.islandSeq;
    paint(true);
    try {
      const jsonText = await readFileText(file);
      const res = await callAsync('onImportWorldbook', { appId, fileName: str(file.name) || 'worldbook.json', jsonText });
      const r = isObj(res) ? res : { ok: false, message: '导入没有返回结果' };
      const ok = r.ok === true;
      const msg = str(r.message) || (ok ? `已导入「${str(r.bookName) || file.name}」` : '世界书 JSON 格式无法识别');
      ui.wbStatus = { appId, ok, text: msg };
      if (ui.islandSeq === seq) notifyIsland(msg, ok ? 'success' : 'error');
    } catch (err) {
      const msg = errText(err, '导入世界书失败');
      ui.wbStatus = { appId, ok: false, text: msg };
      notifyIsland(msg, 'error');
    } finally {
      ui.pending.wbImport = false;
      paint(true);
    }
  }
  function buildLightPill(entry) {
    if (entry.constant || entry.lightType === 'constant') {
      return h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--const', text: '🔵 蓝灯常驻' });
    }
    if (entry.vectorized || entry.lightType === 'vectorized') {
      return h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--vec', text: '🔗 向量' });
    }
    return h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--key', text: '🟢 绿灯触发' });
  }

  function buildHostWorldbookSection(group) {
    const hostCfg = vm.hostWorldbooks || { enabled: true, books: [] };
    const books = arr(hostCfg.books);
    const totalEntries = books.reduce((s, b) => s + b.entries.length, 0);
    const enabledEntries = books.reduce((s, b) => s + (b.enabled ? b.entries.filter((e) => e.enabled).length : 0), 0);

    const rows = [
      h('div', { class: 'st-cp-row' },
        h('div', { class: 'st-cp-row__text' },
          h('span', { class: 'st-cp-row__label', text: '启用本角色与本聊天世界书' }),
          h('span', {
            class: 'st-cp-row__desc',
            text: books.length
              ? `已自动同步 ${books.length} 本（小手机内启用 ${enabledEntries}/${totalEntries} 条） · 这里开关条目只对小手机生效，绝不改动酒馆主聊天的状态栏/世界书开关`
              : '自动只读同步当前角色卡（主书/附加书/内嵌书）与当前聊天绑定的世界书，可单独关掉状态栏或正文格式条目',
          })),
        switchEl(hostCfg.enabled, '启用本角色与本聊天世界书', (next) => {
          hostCfg.enabled = next;
          paint(true);
          emit('onToggleHostWorldbooksEnabled', { enabled: next });
        }, 'host-wb-enabled')),
      h('div', { class: 'st-cp-row st-cp-row--actions' },
        h('span', { class: 'st-cp-row__desc', text: '🔵 蓝灯=每次必带常驻 ｜ 🟢 绿灯=按近期剧情+小手机当前聊天对象/热搜关键词+链式递归点亮' }),
        h('button', {
          type: 'button',
          class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
          'data-cp-focus': 'host-wb-refresh',
          disabled: ui.pending.hostWbSync ? true : null,
          onclick: async () => {
            if (ui.pending.hostWbSync) return;
            ui.pending.hostWbSync = true;
            paint(true);
            try {
              await callAsync('onRefreshHostWorldbooks');
            } catch (_) { /* ignore */ }
            finally {
              ui.pending.hostWbSync = false;
              paint(true);
            }
          },
        }, icon('refresh'), ui.pending.hostWbSync ? '同步中…' : '刷新同步')),
    ];

    if (!books.length) {
      rows.push(h('div', {
        class: 'st-cp-wb-empty',
        text: '当前角色与聊天暂未检测到绑定的酒馆世界书（如果你刚在酒馆绑定了世界书，点上方「刷新同步」即可）',
      }));
    } else {
      for (const book of books) {
        const expanded = ui.hostWbExpandedBooks.has(book.id);
        const activeEntries = book.entries.filter((e) => e.enabled);
        const constCount = book.entries.filter((e) => e.constant).length;
        const keyCount = book.entries.filter((e) => !e.constant && !e.vectorized).length;
        const searchQ = str(ui.hostWbSearch[book.id]).trim().toLowerCase();
        const lightFilter = oneOf(ui.hostWbLightFilter[book.id], ['all', 'const', 'key', 'on'], 'all');

        const filteredEntries = book.entries.filter((entry) => {
          if (lightFilter === 'const' && !entry.constant) return false;
          if (lightFilter === 'key' && (entry.constant || entry.vectorized)) return false;
          if (lightFilter === 'on' && !entry.enabled) return false;
          if (!searchQ) return true;
          const hay = `${entry.comment} ${entry.keys.join(' ')} ${entry.secondaryKeys.join(' ')} ${entry.contentPreview}`.toLowerCase();
          return hay.includes(searchQ);
        });

        rows.push(h('div', { class: `st-cp-wb-book${book.enabled && hostCfg.enabled ? '' : ' is-off'}` },
          h('div', { class: 'st-cp-wb-book__head' },
            h('span', { class: 'st-cp-wb-book__icon', 'aria-hidden': 'true' }, icon('book')),
            h('div', { class: 'st-cp-wb-book__info' },
              h('div', { class: 'st-cp-wb-entry__top' },
                book.scopeBadge ? h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--scope', text: book.scopeBadge }) : null,
                h('div', { class: 'st-cp-wb-book__name', text: book.name })),
              h('div', {
                class: 'st-cp-wb-book__meta',
                text: `已启 ${activeEntries.length}/${book.entries.length} · 🔵蓝灯 ${constCount} · 🟢绿灯 ${keyCount}${book.overrideCount > 0 ? ` · 小手机已改 ${book.overrideCount} 项` : ''}`,
              })),
            switchEl(book.enabled, `开关绑定世界书 ${book.name}`, (next) => {
              book.enabled = next;
              paint(true);
              emit('onToggleHostWorldbookBook', { bookId: book.id, enabled: next });
            }, `host-wb-book:${book.id}`)),
          h('div', { class: 'st-cp-wb-book__btns' },
            h('button', {
              type: 'button',
              class: 'st-cp-chip',
              'aria-expanded': expanded ? 'true' : 'false',
              'data-cp-focus': `host-wb-expand:${book.id}`,
              onclick: () => {
                if (expanded) ui.hostWbExpandedBooks.delete(book.id);
                else ui.hostWbExpandedBooks.add(book.id);
                paint(true);
              },
            }, expanded ? '收起条目' : `展开开关条目 (${book.entries.length})`),
            book.overrideCount > 0 ? h('button', {
              type: 'button',
              class: 'st-cp-chip',
              'data-cp-focus': `host-wb-reset:${book.id}`,
              onclick: () => {
                emit('onResetHostWorldbookOverrides', { bookId: book.id });
              },
            }, '恢复跟随酒馆') : null),
          expanded ? h('div', { class: 'st-cp-wb-entries' },
            h('div', { class: 'st-cp-wb-toolbar' },
              h('input', {
                type: 'text',
                class: 'st-cp-wb-search',
                'data-cp-focus': `host-wb-search:${book.id}`,
                placeholder: '搜索条目名 / 关键词 / 内容（例如搜：状态栏、思维链、格式）…',
                value: str(ui.hostWbSearch[book.id]),
                oninput: (ev) => {
                  ui.hostWbSearch[book.id] = ev.target.value;
                  paint(true);
                },
              }),
              h('div', { class: 'st-cp-wb-toolbar__filters' },
                [
                  ['all', `全部 (${book.entries.length})`],
                  ['const', `🔵蓝灯 (${constCount})`],
                  ['key', `🟢绿灯 (${keyCount})`],
                  ['on', `已开 (${activeEntries.length})`],
                ].map(([code, lbl]) => h('button', {
                  type: 'button',
                  class: `st-cp-chip${lightFilter === code ? ' is-active' : ''}`,
                  'data-cp-focus': `host-wb-flt:${book.id}:${code}`,
                  onclick: () => {
                    ui.hostWbLightFilter[book.id] = code;
                    paint(true);
                  },
                }, lbl)),
                filteredEntries.length > 0 ? h('button', {
                  type: 'button',
                  class: 'st-cp-chip',
                  'data-cp-focus': `host-wb-batch-off:${book.id}`,
                  onclick: () => {
                    filteredEntries.forEach((e) => { e.enabled = false; });
                    paint(true);
                    emit('onBatchHostWorldbookEntries', {
                      bookId: book.id,
                      entries: filteredEntries.map((e) => ({ uid: e.uid, hostEnabled: e.hostEnabled })),
                      enabled: false,
                    });
                  },
                }, searchQ ? `关掉筛出 (${filteredEntries.length})` : '本筛选全关') : null,
                filteredEntries.length > 0 ? h('button', {
                  type: 'button',
                  class: 'st-cp-chip',
                  'data-cp-focus': `host-wb-batch-on:${book.id}`,
                  onclick: () => {
                    filteredEntries.forEach((e) => { e.enabled = true; });
                    paint(true);
                    emit('onBatchHostWorldbookEntries', {
                      bookId: book.id,
                      entries: filteredEntries.map((e) => ({ uid: e.uid, hostEnabled: e.hostEnabled })),
                      enabled: true,
                    });
                  },
                }, searchQ ? `开启筛出 (${filteredEntries.length})` : '本筛选全开') : null)),
            filteredEntries.length
              ? filteredEntries.map((entry) => {
                const secNote = !entry.constant && entry.secondaryKeys.length
                  ? ` ｜ 次要词(${entry.secondaryLogicLabel})：${entry.secondaryKeys.slice(0, 4).join('、')}`
                  : '';
                const depthNote = !entry.constant && entry.scanDepth
                  ? ` ｜ 仅扫近 ${entry.scanDepth} 楼`
                  : '';
                return h('div', { class: `st-cp-wb-entry${entry.enabled ? '' : ' is-off'}` },
                  h('div', { class: 'st-cp-wb-entry__main' },
                    h('div', { class: 'st-cp-wb-entry__top' },
                      buildLightPill(entry),
                      !entry.hostEnabled ? h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--muted', text: '酒馆原关' }) : null,
                      entry.isOverridden ? h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--isolated', text: entry.enabled ? '小手机特开' : '小手机已关' }) : null,
                      h('span', { class: 'st-cp-wb-entry__title', text: entry.comment }),
                      entry.charCount ? h('span', { class: 'st-cp-wb-entry__chars', text: `${entry.charCount} 字` }) : null),
                    !entry.constant && entry.keys.length
                      ? h('div', { class: 'st-cp-wb-entry__keys', text: `触发词：${entry.keys.slice(0, 8).join('、')}${secNote}${depthNote}` })
                      : null,
                    entry.contentPreview
                      ? h('div', { class: 'st-cp-wb-entry__preview', text: entry.contentPreview })
                      : null),
                  switchEl(entry.enabled, `开关条目 ${entry.comment}`, (next) => {
                    entry.enabled = next;
                    entry.isOverridden = next !== entry.hostEnabled;
                    paint(true);
                    emit('onToggleHostWorldbookEntry', {
                      bookId: book.id,
                      entryUid: entry.uid,
                      enabled: next,
                      hostEnabled: entry.hostEnabled,
                    });
                  }, `host-wb-entry:${book.id}:${entry.uid}`));
              })
              : h('div', { class: 'st-cp-wb-empty', text: '没有匹配筛选条件的条目' })) : null));
      }
    }

    return group(
      '本角色 / 本聊天世界书（实时同步 · 独立开关）',
      rows,
      '命中内容默认汇入 {{cp_worldbook}}（也可在预设用 {{cp_char_worldbook}} 单独定位）；关掉状态栏/格式条目不影响主聊天。'
    );
  }
  function buildWorldbookSection(group) {
    const appId = oneOf(ui.wbAppId, WB_APP_IDS, 'weibo');
    const cfg = vm.appWorldbooks[appId] || { enabled: true, mode: 'append', books: [] };
    const appLabel = (WB_APPS.find(([id]) => id === appId) || ['', appId])[1];

    const appTabs = h('div', { class: 'st-cp-wb-apps', role: 'tablist', 'aria-label': '选择要挂载世界书的应用' },
      WB_APPS.map(([id, label]) => {
        const count = (vm.appWorldbooks[id] && vm.appWorldbooks[id].books.length) || 0;
        return h('button', {
          type: 'button',
          role: 'tab',
          class: `st-cp-chip st-cp-wb-appbtn${appId === id ? ' is-active' : ''}`,
          'aria-selected': appId === id ? 'true' : 'false',
          'data-cp-focus': `wb-app:${id}`,
          onclick: () => { if (ui.wbAppId !== id) { ui.wbAppId = id; paint(true); } },
        },
        label,
        count > 0 ? h('span', { class: 'st-cp-wb-count', text: String(count) }) : null);
      }));

    const fileInput = h('input', {
      type: 'file',
      accept: '.json,application/json',
      class: 'st-cp-sr-only',
      'data-cp-focus': 'wb-file',
      tabindex: '-1',
    });
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (file) handleWorldbookFile(appId, file);
    });

    const rows = [
      h('div', { class: 'st-cp-row st-cp-row--wbapps' }, appTabs),
      h('div', { class: 'st-cp-row' },
        h('div', { class: 'st-cp-row__text' },
          h('span', { class: 'st-cp-row__label', text: `启用「${appLabel}」挂载的世界书` }),
          h('span', {
            class: 'st-cp-row__desc',
            text: cfg.books.length
              ? `已挂载 ${cfg.books.length} 本 · 保留内置格式识别，挂载的世界书作为补充设定注入`
              : '保留内置格式识别，挂载的世界书作为补充设定注入',
          })),
        switchEl(cfg.enabled, `启用${appLabel}世界书`, (next) => {
          cfg.enabled = next;
          paint(true);
          emit('onToggleAppWorldbookEnabled', { appId, enabled: next });
        }, 'wb-enabled')),
      h('div', { class: 'st-cp-row st-cp-row--actions' },
        fileInput,
        h('span', { class: 'st-cp-row__desc', text: '支持酒馆导出的标准 .json 世界书' }),
        h('button', {
          type: 'button',
          class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
          'data-cp-focus': 'wb-import',
          disabled: ui.pending.wbImport ? true : null,
          onclick: () => fileInput.click(),
        }, icon('upload'), ui.pending.wbImport ? '导入中…' : '导入世界书 JSON')),
    ];

    if (ui.wbStatus && ui.wbStatus.appId === appId) {
      rows.push(h('div', {
        class: `st-cp-testline st-cp-testline--${ui.wbStatus.ok ? 'ok' : 'fail'}`,
        role: ui.wbStatus.ok ? 'status' : 'alert',
      },
      h('span', { class: 'st-cp-testline__dot', 'aria-hidden': 'true' }),
      h('span', { text: ui.wbStatus.text })));
    }

    if (!cfg.books.length) {
      rows.push(h('div', { class: 'st-cp-wb-empty', text: `「${appLabel}」还没有挂载世界书` }));
    } else {
      for (const book of cfg.books) {
        const expKey = `${appId}:${book.id}`;
        const expanded = ui.wbExpandedBooks.has(expKey);
        const activeEntries = book.entries.filter((e) => e.enabled);
        const constCount = book.entries.filter((e) => e.constant).length;
        const keyCount = book.entries.length - constCount;
        rows.push(h('div', { class: `st-cp-wb-book${book.enabled ? '' : ' is-off'}` },
          h('div', { class: 'st-cp-wb-book__head' },
            h('span', { class: 'st-cp-wb-book__icon', 'aria-hidden': 'true' }, icon('book')),
            h('div', { class: 'st-cp-wb-book__info' },
              h('div', { class: 'st-cp-wb-book__name', text: book.name }),
              h('div', { class: 'st-cp-wb-book__meta', text: `已启 ${activeEntries.length}/${book.entries.length} · 常驻 ${constCount} · 关键词 ${keyCount}` })),
            switchEl(book.enabled, `开关世界书 ${book.name}`, (next) => {
              book.enabled = next;
              paint(true);
              emit('onToggleWorldbookBook', { appId, bookId: book.id, enabled: next });
            }, `wb-book:${book.id}`)),
          h('div', { class: 'st-cp-wb-book__btns' },
            h('button', {
              type: 'button',
              class: 'st-cp-chip',
              'aria-expanded': expanded ? 'true' : 'false',
              'data-cp-focus': `wb-expand:${book.id}`,
              onclick: () => {
                if (expanded) ui.wbExpandedBooks.delete(expKey);
                else ui.wbExpandedBooks.add(expKey);
                paint(true);
              },
            }, expanded ? '收起条目' : `展开条目 (${book.entries.length})`),
            h('button', {
              type: 'button',
              class: 'st-cp-chip st-cp-chip--danger',
              'data-cp-focus': `wb-rm:${book.id}`,
              onclick: () => {
                ui.wbExpandedBooks.delete(expKey);
                cfg.books = cfg.books.filter((b) => b.id !== book.id);
                paint(true);
                emit('onRemoveWorldbook', { appId, bookId: book.id });
              },
            }, icon('trash'), '移除')),
          expanded ? h('div', { class: 'st-cp-wb-entries' },
            book.entries.length
              ? book.entries.map((entry) => h('div', { class: `st-cp-wb-entry${entry.enabled ? '' : ' is-off'}` },
                h('div', { class: 'st-cp-wb-entry__main' },
                  h('div', { class: 'st-cp-wb-entry__top' },
                    buildLightPill(entry),
                    h('span', { class: 'st-cp-wb-entry__title', text: entry.comment }),
                    entry.charCount ? h('span', { class: 'st-cp-wb-entry__chars', text: `${entry.charCount} 字` }) : null),
                  !entry.constant && entry.keys.length
                    ? h('div', { class: 'st-cp-wb-entry__keys', text: `触发词：${entry.keys.slice(0, 6).join('、')}` })
                    : null,
                  entry.contentPreview
                    ? h('div', { class: 'st-cp-wb-entry__preview', text: entry.contentPreview })
                    : null),
                switchEl(entry.enabled, `开关条目 ${entry.comment}`, (next) => {
                  entry.enabled = next;
                  paint(true);
                  emit('onToggleWorldbookEntry', { appId, bookId: book.id, entryUid: entry.uid, enabled: next });
                }, `wb-entry:${book.id}:${entry.uid}`)))
              : h('div', { class: 'st-cp-wb-empty', text: '这本世界书里没有条目' })) : null));
      }
    }

    return group('应用专属世界书（JSON）', rows, '每个 App 可单独挂载酒馆世界书，只在对应 App 生效，不污染其他角色卡。');
  }

  /* ---------------------------- App Store（桌面应用管理） ---------------------------- */
  function buildAppStore() {
    const installed = vm.desktop.installedApps;
    const aiInstalled = installed.includes('ai');
    const aiBrand = vm.desktop.aiBrand === 'gemini' ? 'gemini' : 'chatgpt';

    const group = (title, rows, footer) => h('section', { class: 'st-cp-group' },
      title ? h('div', { class: 'st-cp-group__title', text: title }) : null,
      h('div', { class: 'st-cp-group__body' }, rows),
      footer ? h('div', { class: 'st-cp-group__footer', text: footer }) : null);

    const iconBox = (key, fallbackTxt) => {
      const img = nativeIconImg(key);
      return h('span', { class: 'st-cp-as-icon', 'aria-hidden': 'true' },
        img || h('span', { class: 'st-cp-glyph', text: fallbackTxt }));
    };

    const aiBrandRow = (brandKey, name, desc) => {
      const isCurrent = aiInstalled && aiBrand === brandKey;
      const actions = isCurrent
        ? [
          h('button', {
            type: 'button',
            class: 'st-cp-as-btn st-cp-as-btn--active',
            'data-cp-focus': `as-ai-open:${brandKey}`,
            onclick: () => switchScreen('ai'),
          }, '打开'),
          h('button', {
            type: 'button',
            class: 'st-cp-as-btn st-cp-as-btn--remove',
            'data-cp-focus': `as-ai-rm:${brandKey}`,
            onclick: () => {
              selectAiBrand(brandKey, false);
              notifyIsland(`已从桌面隐藏 ${name}`, 'info');
            },
          }, '移除'),
        ]
        : [
          h('button', {
            type: 'button',
            class: 'st-cp-as-btn st-cp-as-btn--get',
            'data-cp-focus': `as-ai-use:${brandKey}`,
            onclick: () => {
              selectAiBrand(brandKey, true);
              notifyIsland(`桌面 AI 助手已切换为 ${name}`, 'success');
            },
          }, '使用'),
        ];
      return h('div', { class: 'st-cp-as-row', 'data-cp-as-app': `ai:${brandKey}` },
        iconBox(brandKey, name[0]),
        h('div', { class: 'st-cp-as-info' },
          h('span', { class: 'st-cp-as-name', text: name }),
          h('span', { class: 'st-cp-as-desc', text: desc })),
        h('div', { class: 'st-cp-as-actions' }, actions));
    };

    const appCatalog = [
      ['weibo', '微博', '全网广场、热搜榜、大小号互关冲浪'],
      ['wechat', '微信', '朋友圈动态、配图九宫格、好友赞评'],
      ['forum', 'Reddit', '海外双语论坛、社区热帖与楼中楼'],
      ['facebook', 'Facebook', '个人主页、好友动态与互动通知'],
      ['live', 'TikTok', '直播发现大厅、自选方向刷直播间'],
      ['x', 'X', '外网时间线、世界趋势、锁推私密小号'],
    ];
    const toggleRows = appCatalog.map(([id, name, desc]) => {
      const on = installed.includes(id);
      return h('div', { class: 'st-cp-as-row', 'data-cp-as-app': id },
        iconBox(id, name[0]),
        h('div', { class: 'st-cp-as-info' },
          h('span', { class: 'st-cp-as-name', text: name }),
          h('span', { class: 'st-cp-as-desc', text: desc })),
        h('div', { class: 'st-cp-as-actions' },
          h('button', {
            type: 'button',
            class: `st-cp-as-btn ${on ? 'st-cp-as-btn--remove' : 'st-cp-as-btn--get'}`,
            'data-cp-focus': `as-toggle:${id}`,
            onclick: () => {
              toggleDesktopApp(id, !on);
              notifyIsland(on ? `已从桌面隐藏「${name}」` : `已添加「${name}」到桌面`, on ? 'info' : 'success');
            },
          }, on ? '移除' : '获取')));
    });

    const systemCatalog = [
      ['notes', '备忘录', '跨应用增量纪要与防天眼主线同步'],
      ['camera', '相机', '全员头像工坊、外貌锚点本、自建 NAI 出图方案与生图设置'],
      ['wallet', '钱包', '社交刷帖与 AI 助手双算力路由中心'],
      ['messages', '信息（Dock）', '双语私聊、多条暂存与 FaceTime'],
      ['contacts', '通讯录（Dock）', '剧情自动建档、拼音索引与一键私聊'],
      ['photos', '相册（Dock）', '按聊天隔离归档生图产物与物理删盘'],
      ['settings', '设置（Dock）', '主题、语言、线上专属预设与世界书'],
    ];
    const systemRows = systemCatalog.map(([iconKey, name, desc]) => h('div', { class: 'st-cp-as-row' },
      iconBox(iconKey, name[0]),
      h('div', { class: 'st-cp-as-info' },
        h('span', { class: 'st-cp-as-name', text: name }),
        h('span', { class: 'st-cp-as-desc', text: desc })),
      h('span', { class: 'st-cp-as-badge', text: '系统内置' })));

    const header = h('header', { class: 'st-cp-navbar st-cp-glass' },
      h('button', { type: 'button', class: 'st-cp-iconbtn st-cp-btn--back', 'data-cp-focus': 'as-back', 'aria-label': '返回桌面', title: '返回桌面', onclick: () => switchScreen('home') }, icon('back')),
      h('span', { class: 'st-cp-navbar__title', text: 'App Store' }),
      closeBtn());

    return h('div', { class: 'st-cp-app st-cp-appstore' },
      scroller('appstore', 'st-cp-appstore__scroll',
        header,
        h('div', { class: 'st-cp-appstore__body' },
          h('h2', { class: 'st-cp-largetitle', text: 'App Store' }),
          bannerEls(false),
          group('AI 助手（二选一或隐藏）', [
            aiBrandRow('chatgpt', 'ChatGPT', '日常陪聊、剧情探讨与人设打磨'),
            aiBrandRow('gemini', 'Gemini', '灵感碰撞、角色分析与人设共创'),
          ], '桌面只展示当前选中的 AI 图标；移除后随时可重新开启，历史对话保留。'),
          group('桌面应用', toggleRows, '隐藏不需要的社交平台可保持桌面清爽，已有聊天记录不会被删除。'),
          group('系统常驻', systemRows))));
  }

  /* ---------------------------- 钱包（API 与算力中心） ---------------------------- */
  const REASONING_EFFORT_CHOICES = [
    { value: 'follow', label: '跟随主设置', aiLabel: '跟随刷帖卡/主设', desc: '不覆盖思维强度，完全沿用上层当前设置。' },
    { value: 'auto', label: '自动', aiLabel: '自动', desc: '交由模型自决（Claude/OpenAI 不额外强开长思考，最快最省）。' },
    { value: 'min', label: '最低', aiLabel: '最低', desc: '极速浅层思考（Claude 1024t / Gemini Minimal / OpenAI Low），刷帖推荐。' },
    { value: 'low', label: '低', aiLabel: '低', desc: '轻量思考（约 10% 预算），兼顾网感细节与出字速度。' },
    { value: 'medium', label: '中', aiLabel: '中', desc: '均衡思考（约 25% 预算），适合多人互动或长帖楼中楼。' },
    { value: 'high', label: '高', aiLabel: '高', desc: '深度推理（约 50% 预算），适合复杂暗线或 AI 助手深聊。' },
    { value: 'max', label: '最高', aiLabel: '最高', desc: '满配推理预算，耗时与思考 Token 消耗较高。' },
  ];
  function shortEffortBadge(rawEffort) {
    const val = oneOf(rawEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow');
    if (val === 'follow') return '';
    const hit = REASONING_EFFORT_CHOICES.find((c) => c.value === val);
    return hit ? `思维：${hit.label} (${val})` : '';
  }

  function describeAiApiCard(aiApi) {
    const customModel = str(aiApi && aiApi.customModel).trim();
    const rawMode = aiApi && aiApi.mode === 'proxy_preset'
      ? (customModel ? 'custom_model' : 'main')
      : (aiApi && aiApi.mode);
    const mode = oneOf(rawMode, ['follow_phone', 'main', 'custom_model'], 'follow_phone');
    const effortTag = shortEffortBadge(aiApi && aiApi.reasoningEffort);
    const brandLabel = vm.desktop.aiBrand === 'gemini' ? 'Gemini' : 'ChatGPT';
    if (mode === 'main') {
      return {
        mode,
        title: `${brandLabel} 主连直通卡`,
        kicker: effortTag ? `沿用酒馆主连接 · ${effortTag}` : '直接沿用酒馆主 API 与主模型',
        targetCaption: 'AI 助手当前路由',
        targetValue: effortTag ? `跟随酒馆主模型 · ${effortTag}` : '跟随酒馆当前主模型',
        summary: '独立跟随主 API',
      };
    }
    if (mode === 'custom_model') {
      const baseTarget = customModel || '未填模型名（将回退主模型）';
      return {
        mode,
        title: `${brandLabel} 独立模型卡`,
        kicker: effortTag ? `沿用主连接 · ${effortTag}` : '沿用主连接 · 独立切换模型',
        targetCaption: 'AI 助手分流模型',
        targetValue: effortTag ? `${baseTarget} · ${effortTag}` : baseTarget,
        summary: `独立模型 · ${customModel || '待填模型名'}`,
      };
    }
    const phoneCard = describeApiCard(getApiDraft());
    return {
      mode: 'follow_phone',
      title: `${brandLabel} 随行卡`,
      kicker: effortTag ? `跟随刷帖卡模型 · AI 专属${effortTag}` : '自动跟随「社交刷帖算力卡」配置',
      targetCaption: 'AI 助手当前路由',
      targetValue: effortTag ? `${phoneCard.targetValue}（AI ${effortTag}）` : phoneCard.targetValue,
      summary: '跟随社交刷帖卡',
    };
  }

  function describeApiCard(api) {
    const customModel = str(api && api.customModel).trim();
    const rawMode = api && api.mode === 'proxy_preset'
      ? (customModel ? 'custom_model' : 'main')
      : (api && api.mode);
    const mode = oneOf(rawMode, ['main', 'custom_model'], 'main');
    const effortTag = shortEffortBadge(api && api.reasoningEffort);
    if (mode === 'custom_model') {
      const baseTarget = customModel || '未填模型名（将回退主模型）';
      return {
        mode,
        title: '轻量模型分流卡',
        kicker: effortTag ? `沿用主连接 · ${effortTag}` : '沿用主连接 · 独立切换模型',
        targetCaption: '当前分流模型',
        targetValue: effortTag ? `${baseTarget} · ${effortTag}` : baseTarget,
        summary: `轻量模型分流卡 · ${customModel || '待填模型名'}`,
      };
    }
    return {
      mode: 'main',
      title: '主连接直通卡',
      kicker: effortTag ? `共用酒馆主 API · ${effortTag}` : '与主剧情共用酒馆主 API',
      targetCaption: '当前刷帖路由',
      targetValue: effortTag ? `跟随酒馆主模型 · ${effortTag}` : '跟随酒馆当前主模型',
      summary: '主连接直通卡 · 跟随主 API 与主模型',
    };
  }

  function summarizeOnlinePreset() {
    const customCount = PRESET_SCOPE_IDS.filter(
      (id) => vm.onlinePresets[id] && vm.onlinePresets[id].effectiveSource === 'self' && !vm.onlinePresets[id].isBuiltin
    ).length;
    if (customCount > 0) {
      return {
        active: true,
        badge: `线上预设：${customCount} 套自定义 + ${PRESET_SCOPE_IDS.length - customCount} 套内置`,
        desc: `当前有 ${customCount} 个作用域使用了导入的自定义预设，其余使用官方内置 v6 预设`,
      };
    }
    return {
      active: true,
      badge: `线上预设：${PRESET_SCOPE_IDS.length} 套内置 v6 生效中`,
      desc: '各 App 与 AI (User/Meta) 均独立挂载内置 v6 预设，可到设置按作用域开关条目或导入覆盖',
    };
  }

  function buildWallet() {
    const walletTab = ui.walletTab === 'ai' ? 'ai' : 'phone';
    const api = getApiDraft();
    const aiApi = getAiApiDraft();
    const brandLabel = vm.desktop.aiBrand === 'gemini' ? 'Gemini' : 'ChatGPT';
    const cardMeta = walletTab === 'ai' ? describeAiApiCard(aiApi) : describeApiCard(api);
    const presetInfo = summarizeOnlinePreset();

    const group = (title, rows, footer) => h('section', { class: 'st-cp-group' },
      title ? h('div', { class: 'st-cp-group__title', text: title }) : null,
      h('div', { class: 'st-cp-group__body' }, rows),
      footer ? h('div', { class: 'st-cp-group__footer', text: footer }) : null);
    const row = (label, control, desc) => h('div', { class: 'st-cp-row' },
      h('div', { class: 'st-cp-row__text' },
        h('span', { class: 'st-cp-row__label', text: label }),
        desc ? h('span', { class: 'st-cp-row__desc', text: desc }) : null),
      control);
    const radioRow = (key, label, desc, checked, onPick) => h('button', {
      type: 'button',
      role: 'radio',
      class: `st-cp-row st-cp-row--radio${checked ? ' is-checked' : ''}`,
      'aria-checked': checked ? 'true' : 'false',
      'data-cp-focus': key,
      onclick: onPick,
    },
    h('span', { class: 'st-cp-row__text' },
      h('span', { class: 'st-cp-row__label', text: label }),
      desc ? h('span', { class: 'st-cp-row__desc', text: desc }) : null),
    h('span', { class: 'st-cp-row__check', 'aria-hidden': 'true' }, checked ? icon('check') : null));

    const isPendingTest = walletTab === 'ai' ? ui.pending.aiTest : ui.pending.test;
    const testResult = walletTab === 'ai' ? ui.aiApiTest : ui.apiTest;
    const isDirty = walletTab === 'ai' ? ui.aiApiDirty : ui.apiDirty;

    let badgeCls = 'st-cp-wallet-pass__badge';
    let badgeText = isDirty ? '改动待保存' : '随时可用';
    if (isPendingTest) {
      badgeCls += ' st-cp-wallet-pass__badge--pending';
      badgeText = '测速中…';
    } else if (testResult) {
      if (testResult.ok) {
        badgeCls += ' st-cp-wallet-pass__badge--ok';
        badgeText = testResult.latencyMs !== null ? `连通 · ${Math.round(testResult.latencyMs)}ms` : '连通正常';
      } else {
        badgeCls += ' st-cp-wallet-pass__badge--fail';
        badgeText = '连接异常';
      }
    }

    const passModCls = walletTab === 'ai'
      ? `st-cp-wallet-pass--ai-${cardMeta.mode}`
      : `st-cp-wallet-pass--${cardMeta.mode}`;

    const aiBrandKey = vm.desktop.aiBrand === 'gemini' ? 'gemini' : 'chatgpt';
    const aiEmblemImg = walletTab === 'ai' ? nativeIconImg(aiBrandKey) : null;
    const leadVisual = walletTab === 'ai' && aiEmblemImg
      ? h('span', { class: 'st-cp-wallet-pass__aiemblem', 'aria-hidden': 'true' }, aiEmblemImg)
      : h('span', { class: 'st-cp-wallet-pass__chip', 'aria-hidden': 'true' });

    const passCard = h('div', {
      class: `st-cp-wallet-hero${walletTab === 'ai' ? ' st-cp-wallet-hero--ai' : ''}`,
      onclick: () => {
        ui.walletTab = walletTab === 'ai' ? 'phone' : 'ai';
        paint(true);
      },
      title: '点击卡包也可快速切换另一张算力卡',
    },
    h('div', {
      class: `st-cp-wallet-pass ${passModCls}`,
      'data-cp-wallet-tab': walletTab,
      'data-cp-wallet-mode': cardMeta.mode,
    },
    h('div', { class: 'st-cp-wallet-pass__top' },
      h('div', { class: 'st-cp-wallet-pass__brand' },
        leadVisual,
        h('div', { class: 'st-cp-wallet-pass__titles' },
          h('span', { class: 'st-cp-wallet-pass__name', text: cardMeta.title }),
          h('span', { class: 'st-cp-wallet-pass__kicker', text: cardMeta.kicker }))),
      h('span', { class: badgeCls },
        h('span', { class: 'st-cp-wallet-pass__dot', 'aria-hidden': 'true' }),
        h('span', { text: badgeText }))),
    h('div', { class: 'st-cp-wallet-pass__mid' },
      h('span', { class: 'st-cp-wallet-pass__caption', text: cardMeta.targetCaption }),
      h('span', { class: 'st-cp-wallet-pass__target', text: cardMeta.targetValue })),
    h('div', { class: 'st-cp-wallet-pass__foot' },
      h('span', { class: `st-cp-wallet-pass__pill${presetInfo.active ? ' st-cp-wallet-pass__pill--preset' : ''}`, text: presetInfo.badge }),
      h('span', { class: 'st-cp-wallet-pass__security', text: '零密钥 · 仅记路由名' }))));

    const catalog = getMergedCatalog();
    const buildReasoningEffortRow = ({ target, draftObj, setDirty, focusPrefix }) => {
      const curEffort = oneOf(draftObj.reasoningEffort, ['follow', 'auto', 'min', 'low', 'medium', 'high', 'max'], 'follow');
      const curMeta = REASONING_EFFORT_CHOICES.find((c) => c.value === curEffort) || REASONING_EFFORT_CHOICES[0];
      return h('div', { class: 'st-cp-row st-cp-row--stack', 'data-cp-effort-group': target },
        h('span', { class: 'st-cp-row__label', text: '思维强度（Reasoning Effort）' }),
        h('div', { class: 'st-cp-mem-depths', role: 'radiogroup', 'aria-label': '选择思维强度' },
          ...REASONING_EFFORT_CHOICES.map((opt) => {
            const active = opt.value === curEffort;
            return h('button', {
              type: 'button',
              role: 'radio',
              'aria-checked': active ? 'true' : 'false',
              class: `st-cp-chip${active ? ' is-active' : ''}`,
              'data-cp-focus': `${focusPrefix}-effort:${opt.value}`,
              onclick: () => {
                if (draftObj.reasoningEffort === opt.value) return;
                draftObj.reasoningEffort = opt.value;
                setDirty();
                if (target === 'ai') ui.aiApiTest = null;
                else ui.apiTest = null;
                paint(true);
              },
            }, target === 'ai' ? opt.aiLabel : opt.label);
          })),
        h('span', {
          class: 'st-cp-row__desc',
          text: `${curMeta.desc} 仅在小手机发起后台请求瞬间临时生效，绝不改动酒馆正文的思维强度。`,
        }));
    };

    const buildCatalogPickers = ({ target, draftObj, setDirty, describeFn, focusPrefix }) => {
      const isFetching = target === 'ai' ? ui.pending.catalogAi : ui.pending.catalogPhone;
      const availModels = catalog.models;

      const fieldWithBtn = (key, label, placeholder, btnText, btnFocus, onFetch) => {
        const el = h('input', {
          class: 'st-cp-input',
          type: 'text',
          placeholder,
          autocomplete: 'off',
          spellcheck: 'false',
          'aria-label': label,
          'data-cp-focus': `${focusPrefix}-${key}`,
          value: draftObj[key],
        });
        el.addEventListener('input', (e) => {
          draftObj[key] = el.value;
          const targetEl = refs.screen && refs.screen.querySelector('.st-cp-wallet-pass__target');
          if (targetEl) targetEl.textContent = describeFn(draftObj).targetValue;
          setDirty();
          if (key === 'customModel' && availModels.length && !(e && e.isComposing) && !composing) {
            paint(true);
          }
        });
        if (key === 'customModel') {
          el.addEventListener('compositionend', () => {
            draftObj[key] = el.value;
            if (availModels.length) paint(true);
          });
        }
        return h('div', { class: 'st-cp-field st-cp-field--inset' },
          h('div', { class: 'st-cp-field__head' },
            h('span', { class: 'st-cp-field__label', text: label }),
            h('button', {
              type: 'button',
              class: `st-cp-fetchbtn${isFetching ? ' is-spinning' : ''}`,
              'data-cp-focus': btnFocus,
              disabled: isFetching ? true : null,
              onclick: (e) => { e.preventDefault(); onFetch(); },
            }, icon('refresh'), isFetching ? '拉取中…' : btnText)),
          el);
      };

      const renderModelList = () => {
        if (!availModels.length) return null;
        const open = ui.modelListOpen[target] !== false;
        const cur = str(draftObj.customModel).trim();
        const q = cur.toLowerCase();
        const list = (q && !availModels.includes(cur))
          ? availModels.filter((m) => m.toLowerCase().includes(q))
          : availModels;
        const srcHint = catalog.source ? `（${catalog.source}）` : '';
        return h('div', { class: 'st-cp-catalog', 'data-cp-catalog': `${target}-models` },
          h('button', {
            type: 'button',
            class: 'st-cp-catalog__head',
            'aria-expanded': open ? 'true' : 'false',
            'data-cp-focus': `${focusPrefix}-models-toggle`,
            onclick: () => { ui.modelListOpen[target] = !open; paint(true); },
          },
          h('span', { text: `已拉取 ${availModels.length} 个模型${srcHint}` }),
          h('span', { class: 'st-cp-catalog__toggle', text: open ? '收起' : '展开选择' })),
          open ? h('div', { class: 'st-cp-catalog__list', role: 'listbox', 'aria-label': '选择模型' },
            list.length
              ? list.map((mName) => {
                const selected = mName === cur;
                return h('button', {
                  type: 'button',
                  role: 'option',
                  'aria-selected': selected ? 'true' : 'false',
                  class: `st-cp-catalog__item${selected ? ' is-selected' : ''}`,
                  'data-cp-focus': `${focusPrefix}-pick-model:${mName}`,
                  onclick: () => {
                    draftObj.customModel = mName;
                    setDirty();
                    paint(true);
                  },
                },
                h('span', { class: 'st-cp-catalog__name', text: mName }),
                selected ? h('span', { class: 'st-cp-catalog__check', 'aria-hidden': 'true' }, icon('check')) : null);
              })
              : h('div', { class: 'st-cp-wb-empty', text: '列表中无匹配项，可直接保存手输模型名' })) : null);
      };

      const out = [];
      if (draftObj.mode === 'custom_model') {
        out.push(fieldWithBtn(
          'customModel',
          target === 'ai' ? 'AI 助手模型名' : '模型名',
          target === 'ai' ? '例如 claude-sonnet-4-5 或 gemini-2.5-pro' : '例如 gemini-2.5-flash',
          '拉取模型',
          `${focusPrefix}-fetch-models`,
          () => fetchApiCatalog(target, { proxyPreset: '', forceRefresh: true, kind: 'models' }),
        ));
        const mList = renderModelList();
        if (mList) out.push(mList);
      }
      return out;
    };

    let formGroup;
    if (walletTab === 'ai') {
      const markAiDirty = () => {
        if (!ui.aiApiDirty) {
          ui.aiApiDirty = true;
          const tag = refs.screen && refs.screen.querySelector('.st-cp-dirty');
          if (tag) tag.hidden = false;
        }
      };
      const pickAiMode = (m) => () => {
        if (aiApi.mode === m) return;
        aiApi.mode = m;
        ui.aiApiDirty = true;
        ui.aiApiTest = null;
        paint(true);
      };
      let aiTestLine = null;
      if (ui.pending.aiTest) aiTestLine = h('div', { class: 'st-cp-testline st-cp-testline--pending', role: 'status' }, h('span', { class: 'st-cp-spinner', 'aria-hidden': 'true' }), '正在测试 AI 助手连通性…');
      else if (ui.aiApiTest) {
        const t = ui.aiApiTest;
        aiTestLine = h('div', { class: `st-cp-testline st-cp-testline--${t.ok ? 'ok' : 'fail'}`, role: t.ok ? 'status' : 'alert' },
          h('span', { class: 'st-cp-testline__dot', 'aria-hidden': 'true' }),
          h('span', { text: t.ok ? `连通正常${t.latencyMs !== null ? ` · ${Math.round(t.latencyMs)}ms` : ''}` : '没连上' }),
          h('span', { class: 'st-cp-testline__msg', text: t.message }));
      }
      const aiRows = [
        radioRow('ai-api:follow_phone', '跟随社交刷帖卡', '与微博/微信/X 等社交 App 共用同一套刷帖模型配置。', aiApi.mode === 'follow_phone', pickAiMode('follow_phone')),
        radioRow('ai-api:main', '跟随酒馆主 API 与主模型', '无视社交刷帖卡分流，直接用酒馆当前主力大模型陪聊/写人设。', aiApi.mode === 'main', pickAiMode('main')),
        radioRow('ai-api:custom_model', '跟随主 API，单独换模型', '沿用酒馆主 API 连接，但为 AI 助手指定单独模型名（需要酒馆助手）。', aiApi.mode === 'custom_model', pickAiMode('custom_model')),
        ...buildCatalogPickers({
          target: 'ai',
          draftObj: aiApi,
          setDirty: markAiDirty,
          describeFn: describeAiApiCard,
          focusPrefix: 'ai-api',
        }),
        buildReasoningEffortRow({
          target: 'ai',
          draftObj: aiApi,
          setDirty: markAiDirty,
          focusPrefix: 'ai-api',
        }),
      ];
      const dirtyTag = h('span', { class: 'st-cp-dirty', text: '有改动未保存' });
      dirtyTag.hidden = !ui.aiApiDirty;
      aiRows.push(h('div', { class: 'st-cp-row st-cp-row--actions' },
        dirtyTag,
        h('div', { class: 'st-cp-row__btns' },
          h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', disabled: ui.pending.aiTest ? true : null, 'data-cp-focus': 'ai-api-test', onclick: testAiApi }, ui.pending.aiTest ? '测试中…' : '测一下连通性'),
          h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm', 'data-cp-focus': 'ai-api-save', onclick: saveAiApi }, '保存'))));
      if (aiTestLine) aiRows.push(aiTestLine);
      formGroup = group(`AI 助手专属路由（${brandLabel}）`, aiRows, '可一键拉取模型列表点选或单独设定思维强度；绝不保存任何 API 密钥。');
    } else {
      const markPhoneDirty = () => {
        if (!ui.apiDirty) {
          ui.apiDirty = true;
          const tag = refs.screen && refs.screen.querySelector('.st-cp-dirty');
          if (tag) tag.hidden = false;
        }
      };
      const pickMode = (m) => () => {
        if (api.mode === m) return;
        api.mode = m;
        ui.apiDirty = true;
        ui.apiTest = null;
        paint(true);
      };

      let testLine = null;
      if (ui.pending.test) testLine = h('div', { class: 'st-cp-testline st-cp-testline--pending', role: 'status' }, h('span', { class: 'st-cp-spinner', 'aria-hidden': 'true' }), '正在敲门，看看模型在不在…');
      else if (ui.apiTest) {
        const t = ui.apiTest;
        testLine = h('div', { class: `st-cp-testline st-cp-testline--${t.ok ? 'ok' : 'fail'}`, role: t.ok ? 'status' : 'alert' },
          h('span', { class: 'st-cp-testline__dot', 'aria-hidden': 'true' }),
          h('span', { text: t.ok ? `连通正常${t.latencyMs !== null ? ` · ${Math.round(t.latencyMs)}ms` : ''}` : '没连上' }),
          h('span', { class: 'st-cp-testline__msg', text: t.message }));
      }

      const apiRows = [
        radioRow('api:main', '完全跟随主 API 与主模型', '刷帖和正文共用同一个连接和模型，最省心。', api.mode === 'main', pickMode('main')),
        radioRow('api:custom_model', '跟随主 API，仅切换模型名', '沿用当前 API 连接，只把刷帖换成另一个模型（比如更快更便宜的）。需要安装酒馆助手。', api.mode === 'custom_model', pickMode('custom_model')),
        ...buildCatalogPickers({
          target: 'phone',
          draftObj: api,
          setDirty: markPhoneDirty,
          describeFn: describeApiCard,
          focusPrefix: 'api',
        }),
        buildReasoningEffortRow({
          target: 'phone',
          draftObj: api,
          setDirty: markPhoneDirty,
          focusPrefix: 'api',
        }),
      ];
      const dirtyTag = h('span', { class: 'st-cp-dirty', text: '有改动未保存' });
      dirtyTag.hidden = !ui.apiDirty;
      apiRows.push(h('div', { class: 'st-cp-row st-cp-row--actions' },
        dirtyTag,
        h('div', { class: 'st-cp-row__btns' },
          h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', disabled: ui.pending.test ? true : null, 'data-cp-focus': 'api-test', onclick: testApi }, ui.pending.test ? '测试中…' : '测一下连通性'),
          h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm', 'data-cp-focus': 'api-save', onclick: saveApi }, '保存'))));
      if (testLine) apiRows.push(testLine);
      formGroup = group('算力与刷帖模型路由', apiRows, '支持拉取主连接下的可用模型列表并单独调节刷帖思维强度，也保留手动输入兜底。');
    }

    const presetJumpRow = h('button', {
      type: 'button',
      class: 'st-cp-row st-cp-row--link',
      'data-cp-focus': 'wallet-jump-preset',
      onclick: () => {
        const targetScope = walletTab === 'ai' ? 'ai_user' : 'weibo';
        ui.presetScopeId = targetScope;
        ui.focusRequest = `preset-scope:${targetScope}`;
        switchScreen('settings');
      },
    },
    h('span', { class: 'st-cp-row__lead st-cp-row__lead--preset', 'aria-hidden': 'true' }, icon('gear')),
    h('span', { class: 'st-cp-row__text' },
      h('span', { class: 'st-cp-row__label', text: '线上专属预设' }),
      h('span', { class: 'st-cp-row__desc', text: presetInfo.desc })),
    h('span', { class: 'st-cp-row__trail' }, '去设置', icon('chevron')));

    const linkRows = [presetJumpRow];
    if (walletTab === 'ai' && vm.desktop.installedApps.includes('ai')) {
      linkRows.unshift(h('button', {
        type: 'button',
        class: 'st-cp-row st-cp-row--link',
        'data-cp-focus': 'wallet-jump-ai',
        onclick: () => switchScreen('ai'),
      },
      h('span', { class: 'st-cp-row__lead', 'aria-hidden': 'true' }, icon('wallet')),
      h('span', { class: 'st-cp-row__text' },
        h('span', { class: 'st-cp-row__label', text: `返回 ${brandLabel}` }),
        h('span', { class: 'st-cp-row__desc', text: '保存后立即用新配置继续对话' })),
      h('span', { class: 'st-cp-row__trail' }, '打开', icon('chevron'))));
    }

    const header = h('header', { class: 'st-cp-navbar st-cp-glass' },
      h('button', { type: 'button', class: 'st-cp-iconbtn st-cp-btn--back', 'data-cp-focus': 'wallet-back', 'aria-label': '返回桌面', title: '返回桌面', onclick: () => switchScreen('home') }, icon('back')),
      h('span', { class: 'st-cp-navbar__title', text: '钱包' }),
      closeBtn());

    // Per-preset dedicated model routing card (e.g. assigning a flagship model to ai_dossier / imessage_profile / imessage_memory)
    const pScopeId = oneOf(ui.walletPresetScopeId, PRESET_SCOPE_IDS, 'ai_dossier');
    const pScopeLabel = (PRESET_SCOPES.find(([id]) => id === pScopeId) || ['', pScopeId])[1];
    const savedOverrides = vm.prefs.presetApiOverrides || {};
    const activeOverrideScopes = PRESET_SCOPES.filter(([id]) => savedOverrides[id] && savedOverrides[id].enabled);
    if (!ui.walletPresetDrafts[pScopeId]) {
      const savedOv = savedOverrides[pScopeId];
      ui.walletPresetDrafts[pScopeId] = savedOv
        ? { enabled: savedOv.enabled === true, mode: savedOv.mode || 'custom_model', customModel: str(savedOv.customModel), reasoningEffort: savedOv.reasoningEffort || 'follow', dirty: false }
        : { enabled: false, mode: 'custom_model', customModel: '', reasoningEffort: 'follow', dirty: false };
    }
    const pDraft = ui.walletPresetDrafts[pScopeId];
    const markPresetOvDirty = () => { pDraft.dirty = true; };

    const presetOverrideTabs = h('div', { class: 'st-cp-wb-apps', role: 'tablist', 'aria-label': '选择要单独指定模型的预设' },
      PRESET_SCOPES.map(([id, label]) => {
        const hasOv = !!(savedOverrides[id] && savedOverrides[id].enabled);
        return h('button', {
          type: 'button',
          role: 'tab',
          class: `st-cp-chip st-cp-wb-appbtn${pScopeId === id ? ' is-active' : ''}`,
          'aria-selected': pScopeId === id ? 'true' : 'false',
          'data-cp-focus': `wallet-preset-scope:${id}`,
          onclick: () => {
            if (ui.walletPresetScopeId !== id) {
              ui.walletPresetScopeId = id;
              paint(true);
            }
          },
        },
        label,
        hasOv ? h('span', { class: 'st-cp-wb-count', text: '专' }) : null);
      }));

    const presetOverrideRows = [
      h('div', { class: 'st-cp-row st-cp-row--wbapps' }, presetOverrideTabs),
      h('div', { class: 'st-cp-row' },
        h('div', { class: 'st-cp-row__text' },
          h('span', { class: 'st-cp-row__label', text: `为「${pScopeLabel}」预设单独指定模型` }),
          h('span', {
            class: 'st-cp-row__desc',
            text: pDraft.enabled
              ? `当前已为「${pScopeLabel}」启用专属模型路由（优先级高于上方总卡）`
              : `未开启时，「${pScopeLabel}」自动跟随上方默认算力卡`,
          })),
        switchEl(pDraft.enabled, `为${pScopeLabel}启用独立模型路由`, (next) => {
          pDraft.enabled = next;
          pDraft.dirty = true;
          if (!next) {
            emit('onSavePresetApiOverride', { scopeId: pScopeId, override: { clear: true } });
            delete ui.walletPresetDrafts[pScopeId];
          }
          paint(true);
        }, `wallet-preset-enable:${pScopeId}`)),
    ];

    if (pDraft.enabled) {
      presetOverrideRows.push(
        radioRow(`wp-mode:${pScopeId}:custom_model`, '跟随主 API，单独指定更强/特定模型', `例如给「${pScopeLabel}」单独挂更全面高级的大模型。`, pDraft.mode === 'custom_model', () => {
          pDraft.mode = 'custom_model';
          pDraft.dirty = true;
          paint(true);
        }),
        radioRow(`wp-mode:${pScopeId}:main`, '直接使用酒馆当前主力正文模型', '无视轻量刷帖卡分流，直接调用酒馆主聊天当前模型。', pDraft.mode === 'main', () => {
          pDraft.mode = 'main';
          pDraft.dirty = true;
          paint(true);
        }),
        ...buildCatalogPickers({
          target: 'phone',
          draftObj: pDraft,
          setDirty: markPresetOvDirty,
          describeFn: describeApiCard,
          focusPrefix: `wp-${pScopeId}`,
        }),
        buildReasoningEffortRow({
          target: 'phone',
          draftObj: pDraft,
          setDirty: markPresetOvDirty,
          focusPrefix: `wp-${pScopeId}`,
        }),
        h('div', { class: 'st-cp-row st-cp-row--actions' },
          h('span', { class: 'st-cp-row__desc', text: pDraft.dirty ? '有改动待保存' : '该预设专属路由已生效' }),
          h('div', { class: 'st-cp-row__btns' },
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
              onclick: () => {
                delete ui.walletPresetDrafts[pScopeId];
                emit('onSavePresetApiOverride', { scopeId: pScopeId, override: { clear: true } });
              },
            }, '恢复跟随默认'),
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
              'data-cp-focus': `wp-save:${pScopeId}`,
              onclick: () => {
                pDraft.dirty = false;
                emit('onSavePresetApiOverride', {
                  scopeId: pScopeId,
                  override: {
                    enabled: true,
                    mode: pDraft.mode,
                    customModel: pDraft.customModel,
                    reasoningEffort: pDraft.reasoningEffort,
                  },
                });
              },
            }, '保存此预设路由')))
      );
    }

    const presetOverrideGroup = group(
      activeOverrideScopes.length
        ? `按预设单独指定模型（已启用 ${activeOverrideScopes.length} 项）`
        : '按预设单独指定模型（高级分流）',
      presetOverrideRows,
      '可把「AI·蒸馏」「信息·档案」「信息·总结」等高要求预设单独指向更高级全面的模型，日常刷帖仍走轻量模型。'
    );

    return h('div', { class: 'st-cp-app st-cp-wallet' },
      scroller('wallet', 'st-cp-wallet__scroll',
        header,
        h('div', { class: 'st-cp-wallet__body' },
          h('h2', { class: 'st-cp-largetitle', text: '钱包' }),
          bannerEls(false),
          h('div', { class: 'st-cp-wallet-tabs' },
            segmented([
              { value: 'phone', label: '社交刷帖算力卡' },
              { value: 'ai', label: 'AI 助手专属卡' },
            ], walletTab, (v) => { ui.walletTab = v; paint(true); }, '切换算力卡', 'wallet-tab', 'st-cp-seg--block')),
          passCard,
          formGroup,
          presetOverrideGroup,
          group('联动配置', linkRows),
          group('安全与隔离', [
            row('密钥管理', h('span', { class: 'st-cp-row__value', text: '零密钥保存' }), '所有鉴权完全交由酒馆主连接或酒馆代理预设完成。'),
            row('生效范围', h('span', { class: 'st-cp-row__value', text: '仅线上小手机' }), '只影响小手机后台刷帖、AI 助手与联系人提取，绝不改主对话。'),
          ]))));
  }

  /* ---------------------------- 提示词透视镜（设置内实时查看） ---------------------------- */
  const FALLBACK_INSPECTOR_CATALOG = [
    { appId: 'weibo', appLabel: '微博', actions: [{ id: 'refresh', label: '刷新广场', desc: '生成热搜与广场微博' }, { id: 'post', label: '发微博反馈', desc: '玩家发博后生成评论' }] },
    { appId: 'wechat', appLabel: '微信', actions: [{ id: 'refresh', label: '刷新朋友圈', desc: '生成好友朋友圈动态' }, { id: 'publish', label: '发朋友圈反馈', desc: '发布动态后好友赞评' }] },
    { appId: 'imessage', appLabel: '信息', actions: [{ id: 'send_message', label: '发送 iMessage', desc: '发送文字后对方回复' }, { id: 'generate_profile', label: '生成人物档案', desc: '生成联系人线上人物档案' }, { id: 'summarize_memory', label: '总结内部记忆', desc: '增量总结联系人长期记忆' }] },
    { appId: 'forum', appLabel: 'Reddit', actions: [{ id: 'refresh', label: '刷新论坛首页', desc: '生成双语社区热帖' }, { id: 'open_post', label: '展开帖子评论楼', desc: '生成楼中楼回复' }] },
    { appId: 'facebook', appLabel: 'Facebook', actions: [{ id: 'refresh', label: '刷新动态流', desc: '生成好友动态与通知' }] },
    { appId: 'live', appLabel: 'TikTok', actions: [{ id: 'lobby', label: '刷新直播大厅', desc: '按方向发现直播间' }, { id: 'room', label: '刷新直播间画面', desc: '推进直播画面与弹幕' }] },
    { appId: 'x', appLabel: 'X', actions: [{ id: 'refresh', label: '刷新时间线', desc: '生成外网推文与趋势' }] },
    { appId: 'contacts', appLabel: '通讯录', actions: [{ id: 'sync', label: '根据剧情生成', desc: '从最近剧情提取联系人' }] },
    { appId: 'ai', appLabel: 'AI 助手', actions: [{ id: 'chat_user', label: 'User 随身陪聊', desc: '手机内随身 AI 对话' }, { id: 'chat_meta', label: 'Meta / 人设工坊', desc: '戏外聊剧情与打磨人设' }, { id: 'distill_dossier', label: '蒸馏 AI 公共常识档案', desc: '生成/更新 User 模式公共常识库时发出的完整提示词' }] },
    { appId: 'notes', appLabel: '备忘录', actions: [{ id: 'notes_digest', label: '生成增量备忘录', desc: '跨应用增量动态总结' }] },
    { appId: 'camera', appLabel: '相机 · 生图', actions: [{ id: 'media_tagger', label: '配图显影写词', desc: '六大应用配图原地显影与改词重绘' }, { id: 'avatar_studio', label: '全员头像工坊写词', desc: '为玩家/小号/角色生成头像' }] },
  ];
  function approxUiTokenCount(rawText, precomputed) {
    const pre = num(precomputed);
    if (pre !== null && pre > 0) return Math.floor(pre);
    const s = str(rawText);
    if (!s) return 0;
    let cjk = 0;
    let alnum = 0;
    let ws = 0;
    let sym = 0;
    for (let i = 0; i < s.length; i += 1) {
      const code = s.charCodeAt(i);
      if ((code >= 0x4e00 && code <= 0x9fff) || (code >= 0x3400 && code <= 0x4dbf) || (code >= 0x3000 && code <= 0x30ff) || (code >= 0xac00 && code <= 0xd7af) || (code >= 0xff00 && code <= 0xffef)) cjk += 1;
      else if ((code >= 0x30 && code <= 0x39) || (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) alnum += 1;
      else if (code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d) ws += 1;
      else sym += 1;
    }
    return Math.max(1, Math.round(cjk * 0.85 + alnum * 0.27 + ws * 0.08 + sym * 0.45));
  }
  function approxMessagesTokenCount(list, precomputed) {
    const pre = num(precomputed);
    if (pre !== null && pre > 0) return Math.floor(pre);
    return arr(list).reduce((acc, item) => {
      const c = str(item && item.content);
      return c ? acc + approxUiTokenCount(c, item && item.tokens ? item.tokens - 4 : 0) + 4 : acc;
    }, 0);
  }
  function formatOrderedPromptsForCopy(orderedPrompts) {
    return arr(orderedPrompts).map((p, idx) => `### [${idx + 1}] ${str(p.role || 'system').toUpperCase()}\n${str(p.content)}`).join('\n\n');
  }
  function renderOrderedPromptBlocks(orderedPrompts) {
    const list = arr(orderedPrompts);
    if (!list.length) return h('div', { class: 'st-cp-wb-empty', text: '暂无提示词消息块' });
    return h('div', { class: 'st-cp-insp-prompts' },
      list.map((item, idx) => {
        const role = oneOf(str(item.role).toLowerCase(), ['system', 'user', 'assistant'], 'system');
        const content = str(item.content);
        const msgTokens = content ? (num(item.tokens) > 0 ? Math.floor(num(item.tokens)) : approxUiTokenCount(content, 0) + 4) : 0;
        return h('div', { class: 'st-cp-insp-block' },
          h('div', { class: 'st-cp-insp-block__head' },
            h('span', { class: `st-cp-insp-role st-cp-insp-role--${role}`, text: `[${role}] #${idx + 1}` }),
            h('span', { class: 'st-cp-wb-entry__chars', text: `${content.length} 字 · ≈ ${msgTokens} tokens` })),
          h('div', { class: 'st-cp-insp-block__body', text: content }));
      }));
  }
  function buildPromptInspectorSection(group) {
    const tab = oneOf(ui.inspectorTab, ['main', 'preview', 'last'], 'main');
    const pi = vm.promptInspector || { mainChatInjection: { key: 'st_cyber_phone_context', positionLabel: '主聊天上下文', active: false, charCount: 0, text: '' }, catalog: [], lastDispatched: null };
    const catalog = pi.catalog && pi.catalog.length ? pi.catalog : FALLBACK_INSPECTOR_CATALOG;

    const rows = [
      h('div', { class: 'st-cp-row st-cp-row--stack' },
        segmented([
          { value: 'main', label: '主对话注入' },
          { value: 'preview', label: '按按钮预览' },
          { value: 'last', label: '最近一次实发' },
        ], tab, (nextTab) => { ui.inspectorTab = nextTab; paint(true); }, '提示词透视镜模式', 'insp-tab', 'st-cp-seg--block st-cp-seg--sm')),
    ];

    if (tab === 'main') {
      const mci = pi.mainChatInjection;
      const isIsolated = !vm.prefs.injectMainContext || mci.pausedByIsolation === true;
      const hasText = !isIsolated && !!(mci.active && str(mci.text).trim());
      const shownChars = isIsolated ? 0 : mci.charCount;
      const shownTokens = isIsolated || !hasText ? 0 : approxUiTokenCount(mci.text, mci.tokenCount);
      rows.push(
        h('div', { class: 'st-cp-insp-meta' },
          h('span', {
            class: `st-cp-wb-pill ${isIsolated ? 'st-cp-wb-pill--isolated' : (hasText ? 'st-cp-wb-pill--key' : 'st-cp-wb-pill--role')}`,
            text: isIsolated ? '测试隔离中 · 0 字注入' : (hasText ? '实时生效中' : '当前为空（零 Token）'),
          }),
          h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--const', text: mci.positionLabel || '主聊天上下文' }),
          h('span', { class: 'st-cp-wb-pill st-cp-wb-pill--role', text: `${shownChars} 字 · ≈ ${shownTokens} tokens` })),
        h('div', { class: 'st-cp-insp-note', text: `注入键：${mci.key} · 严格防天眼：仅含角色合理已知的线上公开近况，零 XML/JSON 协议代码，绝不泄露匿名小号、锁推、他人私聊与 AI 助手记录。` }),
        h('div', {
          class: 'st-cp-insp-code',
          'data-cp-inspector': 'main-text',
          text: isIsolated
            ? '（测试隔离模式已开启：暂停向主聊天注入任何小手机上下文，0 字 / 0 Token 占用）'
            : (str(mci.text).trim() || '（当前没有需要注入主对话的公开近况，零额外 Token 占用）'),
        }),
        h('div', { class: 'st-cp-row st-cp-row--actions' },
          h('span', { class: 'st-cp-row__desc', text: '随桌面开关与各 App 公开动态实时更新' }),
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
            'data-cp-focus': 'insp-copy-main',
            onclick: () => copyPlainText(mci.text, '主对话注入内容已复制'),
          }, icon('copy'), '复制内容')),
      );
    } else if (tab === 'preview') {
      const appIds = catalog.map((c) => c.appId);
      const curAppId = oneOf(ui.inspectorAppId, appIds, appIds[0] || 'weibo');
      ui.inspectorAppId = curAppId;
      const appEntry = catalog.find((c) => c.appId === curAppId) || catalog[0];
      const actions = appEntry ? appEntry.actions : [];
      const actionIds = actions.map((a) => a.id);
      const curActionId = actionIds.length ? oneOf(ui.inspectorActionId, actionIds, actionIds[0]) : '';
      ui.inspectorActionId = curActionId;

      const wantedKey = `${curAppId}:${curActionId}`;
      if (ui.inspectorKey !== wantedKey && !ui.pending.inspect && typeof cb.onInspectPrompt === 'function') {
        win.setTimeout(() => {
          if (ui.inspectorTab === 'preview' && `${ui.inspectorAppId}:${ui.inspectorActionId}` === wantedKey && ui.inspectorKey !== wantedKey && !ui.pending.inspect) {
            inspectPrompt(curAppId, curActionId);
          }
        }, 0);
      }

      const appTabs = h('div', { class: 'st-cp-wb-apps', role: 'tablist', 'aria-label': '选择要预览提示词的应用' },
        catalog.map((cat) => h('button', {
          type: 'button',
          role: 'tab',
          class: `st-cp-chip st-cp-wb-appbtn${cat.appId === curAppId ? ' is-active' : ''}`,
          'aria-selected': cat.appId === curAppId ? 'true' : 'false',
          'data-cp-focus': `insp-app:${cat.appId}`,
          onclick: () => {
            if (ui.inspectorAppId !== cat.appId) {
              ui.inspectorAppId = cat.appId;
              const firstAct = (cat.actions && cat.actions[0] && cat.actions[0].id) || '';
              ui.inspectorActionId = firstAct;
              inspectPrompt(cat.appId, firstAct);
            }
          },
        }, cat.appLabel)));

      const actTabs = h('div', { class: 'st-cp-wb-apps', role: 'tablist', 'aria-label': '选择具体按钮动作' },
        actions.map((act) => h('button', {
          type: 'button',
          role: 'tab',
          class: `st-cp-chip${act.id === curActionId ? ' is-active' : ''}`,
          'aria-selected': act.id === curActionId ? 'true' : 'false',
          'data-cp-focus': `insp-act:${act.id}`,
          onclick: () => {
            ui.inspectorActionId = act.id;
            inspectPrompt(curAppId, act.id);
          },
        }, act.label)),
        h('button', {
          type: 'button',
          class: `st-cp-fetchbtn${ui.pending.inspect ? ' is-spinning' : ''}`,
          'data-cp-focus': 'insp-refresh',
          disabled: ui.pending.inspect ? true : null,
          onclick: () => inspectPrompt(curAppId, curActionId),
        }, icon('refresh'), ui.pending.inspect ? '生成预览…' : '刷新预览'));

      rows.push(
        h('div', { class: 'st-cp-row st-cp-row--wbapps' }, appTabs),
        h('div', { class: 'st-cp-row st-cp-row--wbapps' }, actTabs),
      );

      const res = ui.inspectorResult && ui.inspectorResult.appId === curAppId ? ui.inspectorResult : null;
      if (ui.pending.inspect && !res) {
        rows.push(h('div', { class: 'st-cp-testline st-cp-testline--pending', role: 'status' }, h('span', { class: 'st-cp-spinner', 'aria-hidden': 'true' }), '正在实时拼装该按钮将发出的提示词…'));
      } else if (res) {
        const previewTokens = approxMessagesTokenCount(res.orderedPrompts, res.totalTokens);
        rows.push(
          h('div', { class: 'st-cp-insp-summary' },
            res.actionLabel ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '动作：' }), h('span', { class: 'st-cp-insp-summary__v', text: res.actionLabel })) : null,
            res.routeSummary ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '算力路由：' }), h('span', { class: 'st-cp-insp-summary__v', text: res.routeSummary })) : null,
            res.memorySummary ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '记忆与历史：' }), h('span', { class: 'st-cp-insp-summary__v', text: res.memorySummary })) : null,
            res.slotSummary ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '接口 Token：' }), h('span', { class: 'st-cp-insp-summary__v', text: res.slotSummary })) : null,
            res.worldbookSummary ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '世界书：' }), h('span', { class: 'st-cp-insp-summary__v', text: res.worldbookSummary })) : null,
            res.presetSummary ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '线上预设：' }), h('span', { class: 'st-cp-insp-summary__v', text: res.presetSummary })) : null,
            h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '总规模：' }), h('span', { class: 'st-cp-insp-summary__v', text: `${res.totalChars} 字（≈ ${previewTokens} tokens）· ${res.orderedPrompts.length} 段消息` }))),
          renderOrderedPromptBlocks(res.orderedPrompts),
          h('div', { class: 'st-cp-row st-cp-row--actions' },
            h('span', { class: 'st-cp-row__desc', text: '已自动完成敏感字段脱敏' }),
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
              'data-cp-focus': 'insp-copy-preview',
              onclick: () => copyPlainText(formatOrderedPromptsForCopy(res.orderedPrompts), '完整提示词已复制'),
            }, icon('copy'), '复制完整提示词')),
        );
      } else {
        rows.push(h('div', { class: 'st-cp-wb-empty', text: '点上方任意动作按钮，即可实时预览真实发给模型的完整提示词' }));
      }
    } else {
      const last = pi.lastDispatched;
      if (!last || !last.orderedPrompts || !last.orderedPrompts.length) {
        rows.push(h('div', { class: 'st-cp-wb-empty', text: '本次会话还没有点过生成或刷新按钮。去任意 App 刷一次动态或发条消息，这里就会完整记录实际发出的提示词。' }));
      } else {
        const lastTokens = approxMessagesTokenCount(last.orderedPrompts, last.totalTokens);
        rows.push(
          h('div', { class: 'st-cp-insp-summary' },
            last.timestamp ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '发送时间：' }), h('span', { class: 'st-cp-insp-summary__v', text: last.timestamp })) : null,
            last.label ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '触发动作：' }), h('span', { class: 'st-cp-insp-summary__v', text: `${last.label}${last.appId ? ` (${last.appId})` : ''}` })) : null,
            last.routeSummary ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '算力路由：' }), h('span', { class: 'st-cp-insp-summary__v', text: last.routeSummary })) : null,
            last.slotSummary ? h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '接口 Token：' }), h('span', { class: 'st-cp-insp-summary__v', text: last.slotSummary })) : null,
            h('div', { class: 'st-cp-insp-summary__row' }, h('span', { class: 'st-cp-insp-summary__k', text: '总规模：' }), h('span', { class: 'st-cp-insp-summary__v', text: `${last.totalChars} 字（≈ ${lastTokens} tokens）· ${last.orderedPrompts.length} 段消息` }))),
          renderOrderedPromptBlocks(last.orderedPrompts),
          h('div', { class: 'st-cp-row st-cp-row--actions' },
            h('span', { class: 'st-cp-row__desc', text: '最近一次后台请求实发记录（已脱敏）' }),
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
              'data-cp-focus': 'insp-copy-last',
              onclick: () => copyPlainText(formatOrderedPromptsForCopy(last.orderedPrompts), '最近一次实发提示词已复制'),
            }, icon('copy'), '复制')),
        );
      }
    }

    return group('提示词透视镜（实时查看）', rows, '透明查看小手机注入主聊天的公开摘要、每个按钮将发出的完整提示词与最近一次实发记录。');
  }

  /* ---------------------------- 记忆插件适配 & 预设插口速查 ---------------------------- */
  function saveMemoryPatch(patch, toastText = '') {
    const cur = vm.prefs.memoryConfig || {};
    const merged = { ...cur, ...(isObj(patch) ? patch : {}) };
    vm.prefs.memoryConfig = merged;
    ui.inspectorResult = null;
    ui.inspectorKey = '';
    emit('onSaveMemoryConfig', patch);
    if (toastText) notifyIsland(toastText, 'info');
    paint(true);
  }

  function buildMemoryBridgeSection(group, row) {
    const mc = vm.prefs.memoryConfig;
    const ms = vm.memoryStatus || {};
    const quickDepths = [0, 1, 2, 5, 10, 20];

    const statusBadge = (label, ok, detail) => h('span', {
      class: `st-cp-wb-pill ${ok ? 'st-cp-wb-pill--key' : 'st-cp-wb-pill--role'}`,
      text: `${label}：${detail}`,
    });

    const depthChips = h('div', { class: 'st-cp-mem-depths' },
      ...quickDepths.map((d) => h('button', {
        type: 'button',
        class: `st-cp-chip${mc.historyDepth === d ? ' is-active' : ''}`,
        'data-cp-focus': `mem-depth:${d}`,
        onclick: () => saveMemoryPatch({ historyDepth: d }, d === 0 ? '默认历史层数已设为 0 层' : `默认读取最近 ${d} 层聊天历史`),
      }, d === 2 ? '2 层（默认）' : `${d} 层`)),
      (() => {
        const customInput = h('input', {
          class: 'st-cp-input st-cp-mem-depth-input',
          type: 'number',
          min: '0',
          max: '200',
          value: String(mc.historyDepth),
          'aria-label': '自定义读取历史楼层数',
          'data-cp-focus': 'mem-depth-custom',
        });
        customInput.addEventListener('change', () => {
          const parsed = Math.max(0, Math.min(200, Math.round(Number(customInput.value) || 0)));
          customInput.value = String(parsed);
          saveMemoryPatch({ historyDepth: parsed }, `默认读取最近 ${parsed} 层聊天历史`);
        });
        return customInput;
      })());

    const curExtractTagStr = str(mc.historyExtractTags).trim();
    const tagDraft = ui.memTagDirty ? str(ui.memTagDraft) : curExtractTagStr;
    const tagInput = h('input', {
      class: 'st-cp-input',
      type: 'text',
      maxlength: '120',
      placeholder: '例如：<content>（留空读整层；多标签用逗号分隔）',
      'aria-label': '仅读取指定标签内的历史正文',
      'data-cp-focus': 'mem-extract-tag-input',
      value: tagDraft,
    });
    const commitTagDraft = (nextVal) => {
      const clean = str(nextVal).trim();
      ui.memTagDraft = clean;
      ui.memTagDirty = false;
      saveMemoryPatch(
        { historyExtractTags: clean },
        clean ? `历史原文仅提取 ${clean} 标签` : '已恢复读取完整历史楼层'
      );
    };
    tagInput.addEventListener('input', () => {
      ui.memTagDraft = tagInput.value;
      ui.memTagDirty = tagInput.value.trim() !== curExtractTagStr;
    });
    tagInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.isComposing && !composing) {
        ev.preventDefault();
        commitTagDraft(tagInput.value);
      }
    });
    const quickTagPresets = [
      { label: '整层（不限）', val: '' },
      { label: '仅 <content>', val: '<content>' },
      { label: '仅 <正文>', val: '<正文>' },
    ];

    const curSummaryTagStr = str(mc.floorSummaryTags).trim();
    const sumTagDraft = ui.memSumTagDirty ? str(ui.memSumTagDraft) : curSummaryTagStr;
    const sumTagInput = h('input', {
      class: 'st-cp-input',
      type: 'text',
      maxlength: '120',
      placeholder: '填入摘要标签，如 <draft>、<摘要>、<summary>',
      'aria-label': '楼层摘要提取标签',
      'data-cp-focus': 'mem-sum-tag-input',
      value: sumTagDraft,
    });
    const commitSumTagDraft = (nextVal) => {
      const clean = str(nextVal).trim();
      ui.memSumTagDraft = clean;
      ui.memSumTagDirty = false;
      saveMemoryPatch(
        { floorSummaryTags: clean },
        clean ? `楼层摘要标签已设为 ${clean}` : '已清空楼层摘要标签'
      );
    };
    sumTagInput.addEventListener('input', () => {
      ui.memSumTagDraft = sumTagInput.value;
      ui.memSumTagDirty = sumTagInput.value.trim() !== curSummaryTagStr;
    });
    sumTagInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.isComposing && !composing) {
        ev.preventDefault();
        commitSumTagDraft(sumTagInput.value);
      }
    });
    const quickSumTagPresets = [
      { label: '<draft>', val: '<draft>' },
      { label: '<摘要>', val: '<摘要>' },
      { label: '<summary>', val: '<summary>' },
      { label: '<memory>', val: '<memory>' },
    ];
    const quickSumDepths = [
      { label: '最近 10 层', val: 10 },
      { label: '最近 20 层', val: 20 },
      { label: '最近 50 层', val: 50 },
      { label: '全部楼层', val: 0 },
    ];

    const slotsExpanded = Boolean(ui.memSlotsOpen);
    const slotList = Array.isArray(PRESET_SLOT_CATALOG) ? PRESET_SLOT_CATALOG : [];

    const rows = [
      h('div', { class: 'st-cp-row st-cp-row--stack' },
        h('span', { class: 'st-cp-row__label', text: '当前环境状态' }),
        h('div', { class: 'st-cp-insp-meta' },
          statusBadge('柏宝书', ms.baibaiDetected, ms.baibaiDetected ? '已就绪' : '未检出'),
          statusBadge('Horae', ms.horaeEnabled, ms.horaeEnabled ? '已就绪' : (ms.horaeDetected ? '已装未启' : '未检出')),
          statusBadge('龙血玄黄', ms.shujukuDetected, ms.shujukuActive ? `已就绪(${ms.shujukuNonEmptyCount}表)` : (ms.shujukuDetected ? '已装空表' : '未检出')),
          statusBadge('楼层摘要', mc.enableFloorSummary && ms.floorSummaryCount > 0, mc.enableFloorSummary ? (ms.floorSummaryCount > 0 ? `命中 ${ms.floorSummaryCount} 层` : '待匹配') : '未开启'),
          statusBadge('当前聊天', ms.totalChatFloors > 0, `${ms.totalChatFloors} 层`))),
      h('div', { class: 'st-cp-row st-cp-row--stack' },
        h('span', { class: 'st-cp-row__label', text: '近期历史原文层数（完整发送 · 零字数截断）' }),
        depthChips,
        h('div', { class: 'st-cp-mem-depths' },
          ...quickTagPresets.map((qp) => {
            const isHit = curExtractTagStr.toLowerCase() === qp.val.toLowerCase();
            return h('button', {
              type: 'button',
              class: `st-cp-chip${isHit ? ' is-active' : ''}`,
              'data-cp-focus': `mem-tag-preset:${qp.val || 'all'}`,
              onclick: () => commitTagDraft(qp.val),
            }, qp.label);
          })),
        h('div', { class: 'st-cp-mem-macro-bar' },
          tagInput,
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
            'data-cp-focus': 'mem-extract-tag-save',
            onclick: () => commitTagDraft(tagInput.value),
          }, '应用')),
        h('span', {
          class: 'st-cp-row__desc',
          text: '选几层就完整发送几层（绝不半截掐断）；填 <content> 可只取正文标签内部，干净过滤掉状态头与小剧场。',
        })),
      row(
        '柏宝书 (ST-BaiBai-Book)',
        switchEl(mc.enableBaiBai, '适配柏宝书记忆', (next) => saveMemoryPatch({ enableBaiBai: next }), 'mem-baibai'),
        '只读提取时间地点、主角穿搭状态、NPC 内心好感/外在态度、生活小档案及压缩历史摘要。',
      ),
      row(
        'Horae 时间轴与自定义表格',
        switchEl(mc.enableHorae, '适配 Horae 记忆', (next) => saveMemoryPatch({ enableHorae: next }), 'mem-horae'),
        '只读提取剧情时间、当前场景/服装/情绪/好感、历史事件轴及第一楼自定义记忆表格。',
      ),
      row(
        '龙血玄黄·数据库 (shujuku / ACU)',
        switchEl(mc.enableShujuku, '适配龙血玄黄数据库', (next) => saveMemoryPatch({ enableShujuku: next }), 'mem-shujuku'),
        ms.shujukuSheetNames && ms.shujukuSheetNames.length
          ? `当前可读表：${ms.shujukuSheetNames.join('、')}（支持 {{cp_shujuku}} 全表、纪要/人物分表及 {{cp_shujuku_sheet::表名}}）`
          : '只读读取 window.AutoCardUpdaterAPI 实时合并表格（大纲/纪要/重要角色/自定义表），不改表、不触发自动填表。',
      ),
      row(
        '读取楼层内嵌摘要（自填标签）',
        switchEl(mc.enableFloorSummary, '开启读取楼层内嵌摘要', (next) => saveMemoryPatch(
          { enableFloorSummary: next },
          next ? `已开启读取楼层摘要（${curSummaryTagStr || '<draft>'}）` : '已关闭楼层摘要提取'
        ), 'mem-floor-sum'),
        '适合不挂外部记忆插件、靠主预设每楼自带折叠摘要块（如 <draft>、<摘要>）记剧情的卡片。',
      ),
      ...(mc.enableFloorSummary ? [
        h('div', { class: 'st-cp-row st-cp-row--stack' },
          h('span', { class: 'st-cp-row__label', text: '摘要标签与回溯层数' }),
          h('div', { class: 'st-cp-mem-depths' },
            ...quickSumTagPresets.map((qp) => {
              const isHit = curSummaryTagStr.toLowerCase() === qp.val.toLowerCase();
              return h('button', {
                type: 'button',
                class: `st-cp-chip${isHit ? ' is-active' : ''}`,
                'data-cp-focus': `mem-sum-preset:${qp.val}`,
                onclick: () => commitSumTagDraft(qp.val),
              }, qp.label);
            })),
          h('div', { class: 'st-cp-mem-macro-bar' },
            sumTagInput,
            h('button', {
              type: 'button',
              class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
              'data-cp-focus': 'mem-sum-tag-save',
              onclick: () => commitSumTagDraft(sumTagInput.value),
            }, '保存')),
          h('div', { class: 'st-cp-mem-depths' },
            ...quickSumDepths.map((qd) => {
              const isHit = mc.floorSummaryDepth === qd.val;
              return h('button', {
                type: 'button',
                class: `st-cp-chip${isHit ? ' is-active' : ''}`,
                'data-cp-focus': `mem-sum-depth:${qd.val}`,
                onclick: () => saveMemoryPatch(
                  { floorSummaryDepth: qd.val },
                  qd.val === 0 ? '已设为读取全部楼层的摘要' : `已设为读取最近 ${qd.val} 层摘要`
                ),
              }, qd.label);
            })),
          h('span', {
            class: 'st-cp-row__desc',
            text: ms.floorSummaryCount > 0
              ? `当前聊天已匹配到 ${ms.floorSummaryCount} 层 ${ms.floorSummaryTagsLabel || curSummaryTagStr} 摘要（自动剥离 <details> 折叠外壳，可通过 {{cp_memory}} 或 {{cp_floor_summary}} 插入）。`
              : `当前聊天暂未扫到 ${curSummaryTagStr || '指定标签'} 摘要块；请确认标签名与正文源码中的摘要标签一致。`,
          })),
      ] : []),
      row(
        '未写插口时自动附加记忆',
        switchEl(mc.autoInjectWhenNoSlot, '未写插口时自动附加记忆', (next) => saveMemoryPatch(
          { autoInjectWhenNoSlot: next },
          next ? '已开启默认自动附加记忆' : '已设为仅按预设插口注入记忆'
        ), 'mem-autoinject'),
        '开启时：没写记忆插口的 App 会自动带上已开启的记忆；关闭时：仅在预设写了 {{cp_memory}} 等插口处按位插入。',
      ),
      h('div', { class: 'st-cp-row st-cp-row--stack' },
        h('div', { class: 'st-cp-mem-slots-head' },
          h('div', { class: 'st-cp-row__text' },
            h('span', { class: 'st-cp-row__label', text: '预设自定义定位插口速查（点插口即复制）' }),
            h('span', { class: 'st-cp-row__desc', text: '在你为各 App 编写的预设条目里放上对应插口，小手机就会把历史或插件记忆精准塞进那个位置，绝不重复注入。' })),
          h('button', {
            type: 'button',
            class: 'st-cp-chip',
            'aria-expanded': slotsExpanded ? 'true' : 'false',
            'data-cp-focus': 'mem-slots-toggle',
            onclick: () => { ui.memSlotsOpen = !slotsExpanded; paint(true); },
          }, slotsExpanded ? '收起插口表' : `展开插口表 (${slotList.length})`)),
        slotsExpanded ? h('div', { class: 'st-cp-mem-slots' },
          slotList.map((item) => h('button', {
            type: 'button',
            class: 'st-cp-mem-slot',
            'data-cp-focus': `mem-slot:${item.token}`,
            onclick: () => copyPlainText(item.token, `已复制插口 ${item.token}`),
          },
          h('code', { class: 'st-cp-mem-slot__code', text: item.token }),
          h('span', { class: 'st-cp-mem-slot__desc', text: item.label })))) : null),
    ];

    return group(
      '记忆插件与历史上下文',
      rows,
      '所有读取均为纯只读快照，绝不反向修改柏宝书、Horae 或酒馆原聊天记录；可在下方「提示词透视镜 → 按按钮预览」实时验证每个 App 预设的插口展开效果。'
    );
  }

  /* ---------------------------- 数据管理与测试隔离 ---------------------------- */
  function formatDataStatsSummary(ds) {
    const s = isObj(ds) ? ds : {};
    const total = Math.max(0, Math.floor(num(s.totalItems) || 0));
    if (total === 0) return '当前聊天小手机暂无数据（主聊天零注入）';
    const parts = [];
    const wbCount = (num(s.weiboPosts) || 0) + (num(s.weiboHotSearches) || 0);
    if (wbCount > 0) parts.push(`微博 ${wbCount}`);
    if ((num(s.imessageMessages) || 0) > 0) parts.push(`信息 ${s.imessageMessages}`);
    if ((num(s.wechatMoments) || 0) > 0) parts.push(`朋友圈 ${s.wechatMoments}`);
    if ((num(s.forumPosts) || 0) > 0) parts.push(`Reddit ${s.forumPosts}`);
    if ((num(s.facebookPosts) || 0) > 0) parts.push(`Facebook ${s.facebookPosts}`);
    if ((num(s.liveItems) || 0) > 0) parts.push(`直播 ${s.liveItems}`);
    if ((num(s.xPosts) || 0) > 0) parts.push(`X ${s.xPosts}`);
    if ((num(s.contactsCount) || 0) > 0) parts.push(`通讯录 ${s.contactsCount}`);
    if ((num(s.aiMessages) || 0) > 0) parts.push(`AI ${s.aiMessages}`);
    if ((num(s.notesCount) || 0) > 0) parts.push(`备忘录 ${s.notesCount}`);
    return parts.length
      ? `当前聊天存档：共 ${total} 条数据（${parts.join(' · ')}）`
      : `当前聊天存档：共 ${total} 条数据`;
  }

  function setInjectMainContext(next) {
    const enabled = !!next;
    vm.prefs.injectMainContext = enabled;
    vm.promptInspector.mainChatInjection.pausedByIsolation = !enabled;
    if (!enabled) {
      vm.promptInspector.mainChatInjection.active = false;
      vm.promptInspector.mainChatInjection.charCount = 0;
      vm.promptInspector.mainChatInjection.text = '';
    }
    emit('onSetInjectMainContext', enabled);
    notifyIsland(enabled ? '已恢复同步公开动态到主聊天' : '已开启测试隔离（主聊天零注入）', 'info');
    paint(true);
  }

  async function handleExportPhoneData() {
    if (ui.pending.dataExport) return;
    ui.pending.dataExport = true;
    ui.dataStatus = null;
    paint(true);
    try {
      const res = await callAsync('onExportPhoneData');
      const r = isObj(res) ? res : { ok: true };
      const ok = r.ok !== false;
      const msg = str(r.message) || (ok ? `已导出小手机备份${r.fileName ? `（${r.fileName}）` : ' (.json)'}` : (str(r.error) || '导出小手机数据失败'));
      ui.dataStatus = { ok, text: msg };
      if (!ok) notifyIsland(msg, 'error');
    } catch (err) {
      const msg = errText(err, '导出小手机数据失败');
      ui.dataStatus = { ok: false, text: msg };
      notifyIsland(msg, 'error');
    } finally {
      ui.pending.dataExport = false;
      paint(true);
    }
  }

  async function handleImportPhoneDataFile(file) {
    if (!file || ui.pending.dataImport || ui.pending.dataClear) return;
    const epoch = ui.chatEpoch;
    ui.pending.dataImport = true;
    ui.dataStatus = null;
    paint(true);
    try {
      const jsonText = await readFileText(file);
      if (epoch !== ui.chatEpoch) return;
      const res = await callAsync('onImportPhoneData', {
        jsonText,
        fileName: str(file.name) || 'cyber-phone-backup.json',
      });
      if (epoch !== ui.chatEpoch || res?.stale) return;
      const msg = str(res?.message) || '导入未返回结果';
      ui.dataStatus = res?.cancelled ? null : { ok: res?.ok === true, text: msg };
      ui.confirmClearData = false;
      if (res?.ok || res?.cancelled) notifyIsland(msg, 'info');
    } catch (err) {
      if (epoch !== ui.chatEpoch) return;
      const msg = errText(err, '导入小手机数据失败');
      ui.dataStatus = { ok: false, text: msg };
      notifyIsland(msg, 'error');
    } finally {
      if (epoch === ui.chatEpoch) {
        ui.pending.dataImport = false;
        paint(true);
      }
    }
  }

  async function handleConfirmClearPhoneData() {
    if (ui.pending.dataImport || ui.pending.dataClear) return;
    const epoch = ui.chatEpoch;
    ui.pending.dataClear = true;
    ui.confirmClearData = false;
    ui.dataStatus = null;
    paint(true);
    try {
      const result = await callAsync('onClearPhoneData');
      if (epoch !== ui.chatEpoch || result?.stale) return;
      if (result?.ok) {
        ui.inspectorResult = null;
        ui.inspectorKey = '';
      }
      ui.dataStatus = { ok: result?.ok === true, text: result?.message || '清空未完成' };
    } catch (err) {
      if (epoch === ui.chatEpoch) ui.dataStatus = { ok: false, text: errText(err, '清空失败') };
    } finally {
      if (epoch === ui.chatEpoch) {
        ui.pending.dataClear = false;
        paint(true);
      }
    }
  }

  /* ---------------------------- 版本与更新记录 ---------------------------- */
  function buildChangelogSection(group) {
    const history = Array.isArray(PHONE_CHANGELOG_HISTORY) ? PHONE_CHANGELOG_HISTORY : [];
    const showAll = Boolean(ui.changelogShowAll);
    const visibleReleases = showAll ? history : history.slice(0, 1);
    const hiddenCount = Math.max(0, history.length - visibleReleases.length);

    const rows = visibleReleases.map((rel, idx) => {
      const isLatest = idx === 0;
      const verKey = str(rel.version);
      const isExpanded = Boolean(ui.changelogExpanded && ui.changelogExpanded.has(verKey));
      const added = Array.isArray(rel.added) ? rel.added.filter(Boolean) : [];
      const fixed = Array.isArray(rel.fixed) ? rel.fixed.filter(Boolean) : [];
      const hasGroups = added.length > 0 || fixed.length > 0;
      const fallbackItems = !hasGroups && Array.isArray(rel.items) ? rel.items.filter(Boolean) : [];
      const hasDetails = hasGroups || fallbackItems.length > 0;

      const renderGroup = (kindKey, label, lines) => (
        lines.length > 0
          ? h('div', { class: `st-cp-changelog-group is-${kindKey}` },
            h('div', { class: 'st-cp-changelog-group__head' },
              h('span', { class: `st-cp-changelog-kind is-${kindKey}`, text: label })),
            h('ul', { class: 'st-cp-changelog-list' },
              ...lines.map((line) => h('li', { class: 'st-cp-changelog-item', text: str(line) }))))
          : null
      );

      const toggleCard = () => {
        if (!hasDetails) return;
        if (!ui.changelogExpanded) ui.changelogExpanded = new Set();
        if (ui.changelogExpanded.has(verKey)) ui.changelogExpanded.delete(verKey);
        else ui.changelogExpanded.add(verKey);
        paint(true);
      };

      const summaryBtn = h('button', {
        type: 'button',
        class: `st-cp-changelog-toggle${isExpanded ? ' is-open' : ''}`,
        'aria-expanded': isExpanded ? 'true' : 'false',
        'data-cp-focus': `set-changelog-ver-${verKey}`,
        onclick: toggleCard,
      },
      h('div', { class: 'st-cp-changelog-head' },
        h('div', { class: 'st-cp-changelog-badges' },
          h('span', {
            class: `st-cp-changelog-ver${isLatest ? ' is-latest' : ''}`,
            text: `v${verKey}`,
          }),
          isLatest ? h('span', { class: 'st-cp-changelog-tag', text: '当前版本' }) : null,
          rel.date ? h('span', { class: 'st-cp-changelog-date', text: str(rel.date) }) : null),
        hasDetails
          ? h('span', { class: 'st-cp-changelog-more', text: isExpanded ? '收起 ▴' : '详情 ▾' })
          : null),
      rel.title ? h('div', { class: 'st-cp-changelog-title', text: str(rel.title) }) : null);

      return h('div', {
        class: `st-cp-row st-cp-row--stack st-cp-changelog-card${isLatest ? ' is-latest' : ''}${isExpanded ? ' is-expanded' : ''}`,
        'data-cp-version': verKey,
      },
      summaryBtn,
      isExpanded
        ? (hasGroups
          ? h('div', { class: 'st-cp-changelog-groups' },
            renderGroup('added', '新增', added),
            renderGroup('fixed', '修正', fixed))
          : (fallbackItems.length > 0
            ? h('ul', { class: 'st-cp-changelog-list' },
              ...fallbackItems.map((line) => h('li', { class: 'st-cp-changelog-item', text: str(line) })))
            : null))
        : null);
    });

    if (history.length > 1) {
      rows.push(h('div', { class: 'st-cp-row st-cp-row--actions st-cp-changelog-actions' },
        h('span', {
          class: 'st-cp-row__desc',
          text: showAll
            ? `已展开全部 ${history.length} 个版本的迭代记录`
            : `还有 ${hiddenCount} 个历史版本记录已折叠`,
        }),
        h('button', {
          type: 'button',
          class: 'st-cp-chip',
          'aria-expanded': showAll ? 'true' : 'false',
          'data-cp-focus': 'set-changelog-toggle',
          onclick: () => {
            ui.changelogShowAll = !showAll;
            paint(true);
          },
        }, showAll ? '收起历史版本' : `查看历次更新 (${history.length})`)));
    }

    return group(
      `版本与更新记录（当前 v${CURRENT_PHONE_VERSION}）`,
      rows,
      '完整 Markdown 版更新日志同步保存在扩展目录 CHANGELOG.md 中。'
    );
  }

  /* ---------------------------- 设置 ---------------------------- */
  function buildSettings() {
    const api = getApiDraft();
    const apiCard = describeApiCard(api);
    const effScalePct = Math.round(computeEffectiveShellScale(shellScale) * 100);
    const shellModeNow = isFullscreen
      ? '手机全屏'
      : `小手机浮窗（${effScalePct}%）· 拖动外壳边角可等比缩放，双击边沿恢复 100%`;
    const group = (title, rows, footer) => h('section', { class: 'st-cp-group' },
      title ? h('div', { class: 'st-cp-group__title', text: title }) : null,
      h('div', { class: 'st-cp-group__body' }, rows),
      footer ? h('div', { class: 'st-cp-group__footer', text: footer }) : null);
    const row = (label, control, desc) => h('div', { class: 'st-cp-row' },
      h('div', { class: 'st-cp-row__text' },
        h('span', { class: 'st-cp-row__label', text: label }),
        desc ? h('span', { class: 'st-cp-row__desc', text: desc }) : null),
      control);
    const radioRow = (key, label, desc, checked, onPick) => h('button', {
      type: 'button',
      role: 'radio',
      class: `st-cp-row st-cp-row--radio${checked ? ' is-checked' : ''}`,
      'aria-checked': checked ? 'true' : 'false',
      'data-cp-focus': key,
      onclick: onPick,
    },
    h('span', { class: 'st-cp-row__text' },
      h('span', { class: 'st-cp-row__label', text: label }),
      desc ? h('span', { class: 'st-cp-row__desc', text: desc }) : null),
    h('span', { class: 'st-cp-row__check', 'aria-hidden': 'true' }, checked ? icon('check') : null));

    const who = vm.charName || '当前角色';
    const enableRows = [
      row(`在「${who}」启用小手机`, switchEl(vm.isEnabledForCurrentChar, `在${who}启用小手机`, toggleEnabled, 'set-enabled')),
    ];
    if (ui.confirmDisable) {
      enableRows.push(h('div', { class: 'st-cp-row st-cp-row--confirm', role: 'alert' },
        h('span', { class: 'st-cp-row__desc', text: '关掉后小手机和悬浮球会一起隐藏，可以在酒馆的扩展设置里重新打开。' }),
        h('div', { class: 'st-cp-row__btns' },
          h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm', 'data-cp-focus': 'set-disable-cancel', onclick: () => { ui.confirmDisable = false; paint(true); } }, '再想想'),
          h('button', { type: 'button', class: 'st-cp-btn st-cp-btn--danger st-cp-btn--sm', 'data-cp-focus': 'set-disable-ok', onclick: () => toggleEnabled(false) }, '确定关闭'))));
    }
    enableRows.push(row('生效范围', segmented([
      { value: 'per_character', label: '仅当前角色' },
      { value: 'all', label: '全部角色' },
    ], vm.prefs.enabledScope, setScope, '生效范围', 'set-scope')));
    enableRows.push(h('div', { class: 'st-cp-row st-cp-row--stack' },
      h('span', { class: 'st-cp-row__label', text: '刷帖触发方式' }),
      segmented([
        { value: 'manual_only', label: '手动点 ↻ 刷新（省次数）' },
        { value: 'auto_on_post', label: '发帖/评论即刷' },
      ], vm.prefs.refreshTriggerMode, setRefreshTriggerMode, '刷帖触发方式', 'set-refresh-mode', 'st-cp-seg--block st-cp-seg--sm'),
      h('span', {
        class: 'st-cp-row__desc',
        text: '手动模式下发帖或连评多条只先上屏、不耗 API，点右上角 ↻ 一次性把所有待回应动态与新广场打包刷出；私聊信息与 AI 助手保持点发送即回。',
      })));

    const dataFileInput = h('input', {
      type: 'file',
      accept: '.json,application/json',
      class: 'st-cp-sr-only',
      'data-cp-focus': 'set-import-file',
      tabindex: '-1',
    });
    dataFileInput.addEventListener('change', () => {
      const file = dataFileInput.files && dataFileInput.files[0];
      dataFileInput.value = '';
      if (file) handleImportPhoneDataFile(file);
    });

    const dataRows = [
      row(
        '同步公开动态到主聊天',
        switchEl(vm.prefs.injectMainContext, '同步公开动态到主聊天', setInjectMainContext, 'set-inject-context'),
        '关闭后进入「测试隔离模式」：在小手机里随便刷帖、发私信都不会往主聊天上下文注入任何文字。',
      ),
      h('div', { class: 'st-cp-row st-cp-row--stack' },
        dataFileInput,
        h('div', { class: 'st-cp-data-summary', text: formatDataStatsSummary(vm.dataStats) }),
        h('div', { class: 'st-cp-data-actions' },
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
            'data-cp-focus': 'set-export-data',
            disabled: ui.pending.dataExport ? true : null,
            onclick: handleExportPhoneData,
          }, icon('download'), ui.pending.dataExport ? '导出中…' : '导出数据 (.json)'),
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
            'data-cp-focus': 'set-import-data',
            disabled: ui.pending.dataImport || ui.pending.dataClear ? true : null,
            onclick: () => dataFileInput.click(),
          }, icon('upload'), ui.pending.dataImport ? '导入中…' : '导入恢复 (.json)'),
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--danger st-cp-btn--sm',
            'data-cp-focus': 'set-clear-data',
            disabled: ui.pending.dataImport || ui.pending.dataClear ? true : null,
            onclick: () => { ui.confirmClearData = true; paint(true); },
          }, icon('trash'), ui.pending.dataClear ? '清空中…' : '一键清空小手机数据'))),
    ];
    if (ui.confirmClearData) {
      dataRows.push(h('div', { class: 'st-cp-row st-cp-row--confirm', role: 'alert' },
        h('span', {
          class: 'st-cp-row__desc',
          text: '确定清空当前聊天的小手机记录和相册索引吗？保留磁盘图片、全局设置、世界书、预设和桌面布局。请先导出 JSON，清空后需要备份才能恢复记录。',
        }),
        h('div', { class: 'st-cp-row__btns' },
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
            'data-cp-focus': 'set-clear-cancel',
            onclick: () => { ui.confirmClearData = false; paint(true); },
          }, '再想想'),
          h('button', {
            type: 'button',
            class: 'st-cp-btn st-cp-btn--danger st-cp-btn--sm',
            'data-cp-focus': 'set-clear-ok',
            onclick: handleConfirmClearPhoneData,
          }, '确定清空'))));
    }
    if (ui.dataStatus) {
      dataRows.push(h('div', {
        class: `st-cp-testline st-cp-testline--${ui.dataStatus.ok ? 'ok' : 'fail'}`,
        role: ui.dataStatus.ok ? 'status' : 'alert',
      },
      h('span', { class: 'st-cp-testline__dot', 'aria-hidden': 'true' }),
      h('span', { text: ui.dataStatus.text })));
    }
    const dataFooter = vm.prefs.injectMainContext
      ? '当前状态：已允许将公开线上近况同步给主聊天角色（可在下方「提示词透视镜」查看实时注入全文）。'
      : '当前状态：测试隔离中（0 字注入主聊天），可放心单独测试刷帖或先导出备份再清空重来。';

    const walletEntryRow = h('button', {
      type: 'button',
      class: 'st-cp-row st-cp-row--link',
      'data-cp-focus': 'set-open-wallet',
      onclick: () => switchScreen('wallet'),
    },
    h('span', { class: 'st-cp-row__lead', 'aria-hidden': 'true' }, icon('wallet')),
    h('span', { class: 'st-cp-row__text' },
      h('span', { class: 'st-cp-row__label', text: 'API 与刷帖模型' }),
      h('span', { class: 'st-cp-row__desc', text: apiCard.summary })),
    h('span', { class: 'st-cp-row__trail' }, '去钱包设置', icon('chevron')));

    const backTarget = ui.settingsReturnScreen && SCREENS.includes(ui.settingsReturnScreen)
      ? ui.settingsReturnScreen
      : 'home';
    const backLabel = backTarget === 'camera' ? '返回相机' : '返回桌面';
    const header = h('header', { class: 'st-cp-navbar st-cp-glass' },
      h('button', {
        type: 'button',
        class: 'st-cp-iconbtn st-cp-btn--back',
        'data-cp-focus': 'set-back',
        'aria-label': backLabel,
        title: backLabel,
        onclick: () => {
          ui.settingsReturnScreen = '';
          switchScreen(backTarget);
        },
      }, icon('back')),
      h('span', { class: 'st-cp-navbar__title', text: '设置' }),
      closeBtn());

    return h('div', { class: 'st-cp-app st-cp-settings' },
      scroller('settings', 'st-cp-settings__scroll',
        header,
        h('div', { class: 'st-cp-settings__body' },
          h('h2', { class: 'st-cp-largetitle', text: '设置' }),
          bannerEls(false),
          group('小手机', enableRows, `当前角色：${vm.charName || '未选择'}${vm.userName ? ` · 当前人设：${vm.userName}` : ''}`),
          buildChangelogSection(group),
          group('数据管理与测试隔离', dataRows, dataFooter),
          group('外观与个性化', (() => {
            const selfName = vm.userName || '我';
            const selfAvatarUrl = resolveCustomAvatarUrl(vm.prefs, { isSelf: true });
            const selfAvPreview = h('button', {
              type: 'button',
              class: `st-cp-avatar st-cp-avatar--c${hashIndex(selfName, 6)} st-cp-set-avatar-btn st-cp-avatar-uploadable`,
              title: '点击上传我的全局头像',
              'aria-label': '上传我的头像',
              'data-cp-focus': 'set-upload-self-avatar',
              onclick: () => openAvatarFilePicker({ targetKey: '__self__', label: selfName }),
            },
            firstChar(selfName, '我'),
            h('span', { class: 'st-cp-avatar-cam-badge', 'aria-hidden': 'true' }, icon('photo')));
            attachCustomAvatarImg(selfAvPreview, selfAvatarUrl);

            const combinedOtherAvatarKeys = new Set([
              ...Object.keys(vm.prefs.customAvatars || {}),
              ...Object.keys(vm.prefs.chatAvatars || {}),
            ]);
            combinedOtherAvatarKeys.delete('__self__');
            const otherAvatarEntries = Array.from(combinedOtherAvatarKeys);
            const labelForAvatarKey = (k) => {
              if (k === '__weibo_alt__') return '微博小号';
              if (k === '__x_priv__') return 'X 锁推小号';
              if (k === '__forum_self__') return 'Reddit 账号';
              if (k === '__live_self__') return 'TikTok 账号';
              if (k.startsWith('handle:')) return `@${k.slice(7)}`;
              return k.replace(/^(?:name|handle):/, '');
            };

            const hasWall = Boolean(vm.prefs.wallpaper);
            const wallThumb = h('button', {
              type: 'button',
              class: `st-cp-set-wall-thumb${hasWall ? ' has-custom' : ''}`,
              title: '点击上传主屏壁纸',
              'aria-label': '点击上传主屏壁纸',
              'data-cp-focus': 'set-wall-thumb',
              onclick: openWallpaperFilePicker,
            },
            h('span', { class: 'st-cp-set-wall-thumb__island', 'aria-hidden': 'true' }),
            h('span', { class: 'st-cp-set-wall-thumb__dock', 'aria-hidden': 'true' }));
            if (hasWall) {
              wallThumb.style.backgroundImage = `url("${vm.prefs.wallpaper}")`;
            }

            const wallUrlDraftVal = ui.wallUrlDraft !== undefined
              ? str(ui.wallUrlDraft)
              : (str(vm.prefs.wallpaper).startsWith('http') ? str(vm.prefs.wallpaper) : '');
            const wallUrlInput = h('input', {
              class: 'st-cp-input',
              type: 'url',
              placeholder: '或粘贴 https:// 壁纸图片直链…',
              'aria-label': '主屏壁纸图片链接',
              'data-cp-focus': 'set-wall-url',
              value: wallUrlDraftVal,
            });
            wallUrlInput.addEventListener('input', () => { ui.wallUrlDraft = wallUrlInput.value; });
            const applyWallUrl = () => {
              const raw = str(wallUrlInput.value).trim();
              if (!raw) {
                ui.wallUrlDraft = '';
                saveAppearancePatch({ wallpaper: '' }, '已恢复默认主屏壁纸', 'info');
                return;
              }
              const clean = sanitizeCustomMediaUrl(raw, { maxDataLen: 420000 });
              if (!clean) {
                notifyIsland('请输入有效的 https:// 图片直链', 'error');
                return;
              }
              ui.wallUrlDraft = clean;
              saveAppearancePatch({ wallpaper: clean, wallpaperAutoTone: 'light' }, '已应用主屏壁纸链接', 'success');
            };
            wallUrlInput.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' && !e.isComposing && !composing) {
                e.preventDefault();
                applyWallUrl();
              }
            });

            return [
              row('主题', segmented([{ value: 'day', label: '日间' }, { value: 'night', label: '夜间' }], vm.prefs.theme, setTheme, '主题', 'set-theme')),
              h('div', { class: 'st-cp-row st-cp-row--stack' },
                h('span', { class: 'st-cp-row__label', text: '缩小悬浮样式' }),
                segmented([
                  { value: 'tab', label: '侧签' },
                  { value: 'bar', label: '呼吸条' },
                  { value: 'classic', label: '原本' },
                  { value: 'auto', label: '自动' },
                ], vm.prefs.orbStyle || 'tab', setOrbStyle, '缩小悬浮样式', 'set-orb-style', 'st-cp-seg--block st-cp-seg--sm'),
                h('span', {
                  class: 'st-cp-row__desc',
                  text: `所有设备默认左侧「灵动侧签」，可随时拖动换边；选「自动」时电脑为侧签、手机为呼吸条（当前生效：${resolvedOrbStyle === 'bar' ? '极简呼吸条' : resolvedOrbStyle === 'classic' ? '原版圆球' : '灵动侧签'}）。`,
                })),
              row('默认显示语言', segmented([{ value: 'zh', label: '中文' }, { value: 'en', label: '英文' }], vm.prefs.defaultLanguage, setDefaultLanguage, '默认显示语言', 'set-lang'), '双语消息与海外帖子默认先看中文译文还是英文原文，单条仍可随时点按钮切换。'),
              h('div', { class: 'st-cp-row st-cp-row--stack' },
                h('div', { class: 'st-cp-set-media-line' },
                  selfAvPreview,
                  h('div', { class: 'st-cp-row__text' },
                    h('span', { class: 'st-cp-row__label', text: '个人与角色头像' }),
                    h('span', { class: 'st-cp-row__desc', text: '点左侧头像可上传「我」的全局头像；在微博、信息、通讯录、朋友圈、Facebook 或 X 主页直接点击任意角色头像也能单独上传。' })),
                  h('div', { class: 'st-cp-set-media-btns' },
                    h('button', {
                      type: 'button',
                      class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
                      'data-cp-focus': 'set-avatar-pick',
                      onclick: () => openAvatarFilePicker({ targetKey: '__self__', label: selfName }),
                    }, icon('upload'), '上传'),
                    selfAvatarUrl ? h('button', {
                      type: 'button',
                      class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
                      'data-cp-focus': 'set-avatar-clear-self',
                      onclick: () => saveAppearancePatch(
                        { avatarPatch: { __self__: '' }, clearShadowedChatAvatar: true },
                        '已恢复我的默认头像',
                        'info'
                      ),
                    }, '重置') : null)),
                otherAvatarEntries.length > 0 ? h('div', { class: 'st-cp-set-avatar-chips' },
                  ...otherAvatarEntries.map((ak) => h('button', {
                    type: 'button',
                    class: 'st-cp-chip',
                    title: '点击恢复该角色默认头像',
                    onclick: () => saveAppearancePatch(
                      { avatarPatch: { [ak]: '' }, clearShadowedChatAvatar: true },
                      `已恢复「${labelForAvatarKey(ak)}」默认头像`,
                      'info'
                    ),
                  }, `${labelForAvatarKey(ak)} ×`)),
                  otherAvatarEntries.length > 1 ? h('button', {
                    type: 'button',
                    class: 'st-cp-chip st-cp-chip--danger',
                    onclick: () => saveAppearancePatch(
                      { clearAllAvatars: true, clearShadowedChatAvatar: true },
                      '已清空全部自定义头像',
                      'info'
                    ),
                  }, '全部重置') : null) : null),
              h('div', { class: 'st-cp-row st-cp-row--stack' },
                h('div', { class: 'st-cp-set-media-line' },
                  wallThumb,
                  h('div', { class: 'st-cp-row__text' },
                    h('span', { class: 'st-cp-row__label', text: '主屏壁纸（桌面背景）' }),
                    h('span', { class: 'st-cp-row__desc', text: hasWall ? '已启用自定义桌面壁纸（自动压缩适配手机视口）。' : '支持上传本地照片或粘贴图片直链作为主屏幕壁纸。' })),
                  h('div', { class: 'st-cp-set-media-btns' },
                    h('button', {
                      type: 'button',
                      class: 'st-cp-btn st-cp-btn--primary st-cp-btn--sm',
                      'data-cp-focus': 'set-wall-pick',
                      onclick: openWallpaperFilePicker,
                    }, icon('upload'), hasWall ? '更换' : '上传壁纸'),
                    hasWall ? h('button', {
                      type: 'button',
                      class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
                      'data-cp-focus': 'set-wall-reset',
                      onclick: () => {
                        ui.wallUrlDraft = '';
                        saveAppearancePatch({ wallpaper: '', wallpaperTextMode: 'auto' }, '已恢复默认渐变壁纸', 'info');
                      },
                    }, '恢复默认') : null)),
                h('div', { class: 'st-cp-mem-macro-bar' },
                  wallUrlInput,
                  h('button', {
                    type: 'button',
                    class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
                    'data-cp-focus': 'set-wall-url-apply',
                    onclick: applyWallUrl,
                  }, '应用链接')),
                hasWall ? h('div', { class: 'st-cp-set-wall-tone' },
                  h('span', { class: 'st-cp-row__desc', text: '桌面图标与状态栏字色' }),
                  segmented([
                    { value: 'auto', label: '智能识别' },
                    { value: 'light', label: '浅色白字' },
                    { value: 'dark', label: '深色黑字' },
                  ], vm.prefs.wallpaperTextMode || 'auto', (v) => saveAppearancePatch({ wallpaperTextMode: v }), '桌面图标字色', 'set-wall-tone', 'st-cp-seg--sm')) : null),
            ];
          })()),
          group('显示方式', [
            radioRow('shell:auto', '自动：电脑小手机 / 手机全屏', '大屏显示小手机浮窗，手机上自动铺满全屏。', vm.prefs.shellMode === 'auto', () => setShellMode('auto')),
            radioRow('shell:floating', '强制小手机浮窗', '无论屏幕大小都用浮窗，可以拖动状态栏挪位置、拖边角等比缩放。', vm.prefs.shellMode === 'floating', () => setShellMode('floating')),
            radioRow('shell:fullscreen', '强制全屏', '始终铺满整个屏幕，适合平板。', vm.prefs.shellMode === 'fullscreen', () => setShellMode('fullscreen')),
            !isFullscreen ? h('div', { class: 'st-cp-row st-cp-row--actions' },
              h('span', { class: 'st-cp-row__desc', text: `当前缩放：${effScalePct}%（固定 385:780 比例）` }),
              h('button', {
                type: 'button',
                class: 'st-cp-btn st-cp-btn--ghost st-cp-btn--sm',
                'data-cp-focus': 'shell:reset-geom',
                onclick: resetShellGeometry,
              }, '恢复默认尺寸与位置')) : null,
          ], `现在显示为：${shellModeNow}`),
          group('刷帖模型设置', [walletEntryRow], '已在桌面「钱包」中统一管理 3 档零密钥模型分流与连通性测试。'),
          buildMemoryBridgeSection(group, row),
          buildOnlinePresetSection(group),
          buildHostWorldbookSection(group),
          buildWorldbookSection(group),
          buildPromptInspectorSection(group))));
  }

  /* ------------------------------------------------------------------ *
   * 对外 API
   * ------------------------------------------------------------------ */
  function computeAiStreamSig(v) {
    const a = v && isObj(v.ai) ? v.ai : null;
    if (!a) return '';
    const threads = arr(a.threads);
    const active = threads.find((t) => str(t.id) === a.activeThreadId) || threads[0] || null;
    const msgs = active ? arr(active.messages) : [];
    const lastMsg = msgs.length ? msgs[msgs.length - 1] : null;
    return [
      a.mode,
      a.activeThreadId,
      threads.length,
      msgs.length,
      lastMsg ? `${str(lastMsg.id)}:${str(lastMsg.role)}:${str(lastMsg.content).length}` : '',
      str(a.lastError),
      str(a.publicDossier && a.publicDossier.updatedAt),
      arr(v && v.prefs && v.prefs.aiSkills).map((s) => `${str(s && s.id)}:${str(s && s.trigger)}`).join(','),
    ].join('|');
  }

  function computeIdentitySig(v) {
    if (!v || !isObj(v)) return '';
    const wbMain = v.weibo?.accounts?.main || {};
    const wbAlt = v.weibo?.accounts?.alt || {};
    const xMain = v.x?.accounts?.main || {};
    const xPriv = v.x?.accounts?.priv || {};
    const fbViewer = v.facebook?.viewer || {};
    const ctCard = v.contacts?.myCard || {};
    const ctNames = arr(v.contacts?.items).map((c) => `${str(c?.id)}:${str(c?.name)}`).join(',');
    const imNames = arr(v.imessage?.contacts).map((c) => `${str(c?.id)}:${str(c?.name)}`).join(',');
    return [
      str(v.userName),
      str(v.charName),
      str(v.forum?.playerHandle),
      str(v.live?.playerHandle),
      `${str(wbMain.handle)}|${str(wbMain.verifyType)}|${str(wbMain.verifyLabel)}|${str(wbMain.bio)}`,
      `${str(wbAlt.handle)}|${str(wbAlt.verifyType)}|${str(wbAlt.verifyLabel)}|${str(wbAlt.bio)}`,
      `${str(xMain.name)}|${str(xMain.handle)}|${str(xMain.bio)}`,
      `${str(xPriv.name)}|${str(xPriv.handle)}|${str(xPriv.bio)}`,
      `${str(fbViewer.name)}|${str(fbViewer.bio)}|${str(fbViewer.work)}|${str(fbViewer.location)}`,
      `${str(v.wechat?.coverTitle)}|${str(v.wechat?.signature)}`,
      `${str(ctCard.name)}|${str(ctCard.title)}|${str(ctCard.phone)}`,
      ctNames,
      str(v.imessage?.activeContact),
      imNames,
    ].join('§');
  }

  function render(next) {
    if (destroyed) return;
    const prevGen = vm.isGenerating;
    const prevLiveImgGen = vm.liveImageGenEnabled;
    const prevLiveFrameGen = vm.liveFrameGenerating;
    const prevLiveFrameSig = `${str(vm.live?.frameUrl)}|${arr(vm.live?.rooms).map((r) => `${str(r?.id)}:${str(r?.frameUrl)}`).join(',')}`;
    const prevApi = vm.prefs.apiConfig;
    const prevAiApi = vm.prefs.aiApiConfig;
    const prevScreen = vm.activeScreen;
    const prevOpen = vm.isOpen;
    const prevChatKey = vm.chatKey;
    const prevPrefs = vm.prefs;
    const prevAiSig = computeAiStreamSig(vm);
    const prevIdentitySig = computeIdentitySig(vm);
    const computePhotosSig = (v) => {
      const list = arr(v?.photos?.items);
      let s = `${list.length}|${str(v?.prefs?.theme)}`;
      for (let i = 0; i < list.length; i += 1) {
        const it = list[i];
        if (!it) continue;
        s += `;${str(it.id)}:${it.favorite ? 1 : 0}:${str(it.thumbUrl || '').length}`;
      }
      if (v?.activeScreen === 'photos') {
        const avs = v?.avatars && typeof v.avatars === 'object' ? Object.entries(v.avatars) : [];
        s += `|av:${avs.length}`;
        for (let i = 0; i < avs.length; i += 1) s += `,${avs[i][0]}=${String(avs[i][1] || '').slice(-24)}`;
        s += `|wb:${arr(v?.weibo?.posts).length}|wx:${arr(v?.wechat?.moments).length}|x:${arr(v?.x?.posts).length}|fb:${arr(v?.facebook?.posts).length}|rd:${arr(v?.forum?.posts).length}|im:${arr(v?.imessage?.contacts).length}`;
      }
      return s;
    };
    const prevPhotosSig = computePhotosSig(vm);
    const prevImContact = vm.imessage.activeContact;
    const prevImMsgCount = prevImContact
      ? ((vm.imessage.contacts.find((c) => c.name === prevImContact) || {}).messages || []).length
      : 0;
    vm = normalizeVM(next === undefined ? safeGetState() : next);
    const chatChanged = prevChatKey !== vm.chatKey;
    if (chatChanged) {
      ui.chatEpoch = (ui.chatEpoch || 0) + 1;
      screenPointerDown = false;
      if (timers.screenPointerHold && win) {
        win.clearTimeout(timers.screenPointerHold);
        timers.screenPointerHold = 0;
      }
      ui.pending.refresh = false;
      ui.pending.post = false;
      ui.pending.sync = false;
      ui.pending.imessage = false;
      ui.pending.comments.clear();
      ui.pending.relation.clear();
      ui.activeReplyPostId = '';
      ui.weiboVisitor = null;
      ui.weiboNavStack = [];
      ui.weiboTab = 'feed';
      ui.topicFilter = '';
      ui.personFilter = null;
      ui.relationEditing = '';
      ui.wbCollapsedTranslations.clear();
      ui.mediaLightbox = null;
      ui.shareSheet = null;
      ui.drafts = {
        post: '',
        postTopic: '',
        customTopic: '',
        postDelivery: 'silent_refresh',
        composerOpen: false,
        comments: {},
        commentReplyTargets: {},
        commentDelivery: {},
      };
      ui.imDrafts = {};
      ui.expanded.clear();
      ui.addContactOpen = false;
      ui.addDraft = null;
      ui.editingProfile = false;
      ui.profileDraft = null;
      ui.imLightbox = null;
      ui.imFilterMenu = false;
      ui.imMoreMenu = false;
      ui.imComposeOpen = false;
      ui.imComposeMode = 'direct';
      ui.imNewContact = '';
      ui.imGroupNameDraft = '';
      ui.imGroupMembersDraft = [];
      ui.imGroupMemberInput = '';
      ui.imGroupDetailAddInput = '';
      ui.imDetailOpen = false;
      ui.imProfileEditing = false;
      ui.imProfileDraft = '';
      ui.imProfileRevision = '';
      ui.imMemorySearch = '';
      ui.imMemorySummaryFocus = '';
      ui.imRelationshipEditing = false;
      ui.imRelationshipDraft = '';
      ui.imMemoryEntryForm = null;
      ui.imMatterDraft = '';
      ui.imMatterEditing = null;
      ui.imRenameDraft = '';
      ui.confirmClearData = false;
      ui.pending.dataImport = false;
      ui.pending.dataClear = false;
      ui.dataStatus = null;
      ui.scroll = {};
      ui.imSelectMode = false;
      ui.imSelectedIds.clear();
      ui.imActionBubble = null;
      try { redditSubApp.resetState(); } catch (_) { /* ignore */ }
      try { facebookSubApp.resetState(); } catch (_) { /* ignore */ }
      try { liveSubApp.resetState(); } catch (_) { /* ignore */ }
      try { xSubApp.resetState(); } catch (_) { /* ignore */ }
      try { wechatSubApp.resetState(); } catch (_) { /* ignore */ }
      try { contactsSubApp.resetState(); } catch (_) { /* ignore */ }
      try { aiSubApp.resetState(); } catch (_) { /* ignore */ }
      try { notesSubApp.resetState(); } catch (_) { /* ignore */ }
      try { cameraSubApp.resetState(); } catch (_) { /* ignore */ }
      try { photosSubApp.resetState(); } catch (_) { /* ignore */ }
    }
    const nextAiSig = computeAiStreamSig(vm);
    const forceAiPaint =
      vm.activeScreen === 'ai' &&
      (prevScreen !== 'ai' || prevGen !== vm.isGenerating || prevAiSig !== nextAiSig);
    if (prevScreen !== vm.activeScreen) {
      ui.shareSheet = null;
      ui.mediaLightbox = null;
      ui.imLightbox = null;
    }
    if ((prevScreen === 'live' && vm.activeScreen !== 'live') || (prevOpen && !vm.isOpen && (prevScreen === 'live' || vm.activeScreen === 'live'))) {
      try { liveSubApp.resetState(); } catch (_) { /* ignore */ }
    }
    if (vm.imessage.activeContact) {
      const nextImMsgCount = ((vm.imessage.contacts.find((c) => c.name === vm.imessage.activeContact) || {}).messages || []).length;
      if (vm.imessage.activeContact !== prevImContact || nextImMsgCount > prevImMsgCount) {
        ui.imAutoScroll = true;
      }
    }
    if (prevGen && !vm.isGenerating && ui.islandNote && ui.islandNote.kind === 'loading') ui.islandNote = null;
    if (!ui.apiDirty) ui.apiDraft = { ...vm.prefs.apiConfig };
    else if (prevApi && JSON.stringify(prevApi) !== JSON.stringify(vm.prefs.apiConfig) && ui.apiDraft
      && JSON.stringify(ui.apiDraft) === JSON.stringify(vm.prefs.apiConfig)) ui.apiDirty = false;
    if (!ui.aiApiDirty) ui.aiApiDraft = { ...vm.prefs.aiApiConfig };
    else if (prevAiApi && JSON.stringify(prevAiApi) !== JSON.stringify(vm.prefs.aiApiConfig) && ui.aiApiDraft
      && JSON.stringify(ui.aiApiDraft) === JSON.stringify(vm.prefs.aiApiConfig)) ui.aiApiDirty = false;
    if (vm.isEnabledForCurrentChar) ui.confirmDisable = false;
    for (const id of Array.from(ui.expanded)) if (!vm.weibo.posts.some((p) => p.id === id)) ui.expanded.delete(id);
    if (ui.relationEditing && !vm.weibo.contacts[vm.weibo.activeAccount].some((c) => c.id === ui.relationEditing)) ui.relationEditing = '';
    const avatarEntries = Object.entries(vm.prefs.customAvatars);
    const chatAvatarEntries = Object.entries(vm.prefs.chatAvatars || {});
    const prevChatAvatars = prevPrefs.chatAvatars || {};
    const appearanceChanged = prevPrefs.orbStyle !== vm.prefs.orbStyle ||
      prevPrefs.wallpaper !== vm.prefs.wallpaper ||
      prevPrefs.wallpaperTextMode !== vm.prefs.wallpaperTextMode ||
      prevPrefs.wallpaperAutoTone !== vm.prefs.wallpaperAutoTone ||
      Object.keys(prevPrefs.customAvatars).length !== avatarEntries.length ||
      avatarEntries.some(([key, url]) => prevPrefs.customAvatars[key] !== url) ||
      Object.keys(prevChatAvatars).length !== chatAvatarEntries.length ||
      chatAvatarEntries.some(([key, url]) => prevChatAvatars[key] !== url);
    const photosChanged = prevPhotosSig !== computePhotosSig(vm);
    const mediaScreensActive = vm.activeScreen === 'camera' || Boolean(ui.mediaLightbox);
    const identityChanged = prevIdentitySig !== computeIdentitySig(vm);
    const nextLiveFrameSig = `${str(vm.live?.frameUrl)}|${arr(vm.live?.scenes).length}:${str(arr(vm.live?.scenes).at(-1)?.id)}:${arr(vm.live?.comments).length}:${str(arr(vm.live?.comments).at(-1)?.id)}|${arr(vm.live?.rooms).map((r) => `${str(r?.id)}:${str(r?.frameUrl)}:${arr(r?.scenes).length}:${str(arr(r?.scenes).at(-1)?.id)}:${arr(r?.comments).length}:${str(arr(r?.comments).at(-1)?.id)}`).join(',')}`;
    const liveFrameChanged = prevLiveImgGen !== vm.liveImageGenEnabled ||
      prevLiveFrameGen !== vm.liveFrameGenerating ||
      prevLiveFrameSig !== nextLiveFrameSig;
    const shouldForcePaint = chatChanged || appearanceChanged || photosChanged || identityChanged || forceAiPaint || mediaScreensActive ||
      liveFrameChanged || prevGen !== vm.isGenerating || prevScreen !== vm.activeScreen || prevOpen !== vm.isOpen ||
      (vm.isOpen && !prevOpen);
    paint(shouldForcePaint);
  }

  function open(screen) {
    if (destroyed) return;
    if (screen && SCREENS.includes(screen) && screen !== vm.activeScreen) switchScreen(screen);
    setOpen(true);
  }

  function close() {
    if (destroyed) return;
    setOpen(false);
  }

  function teardownDom() {
    for (const [t, type, fn, opts] of listeners.splice(0)) {
      try { t.removeEventListener(type, fn, opts); } catch (_) { /* ignore */ }
    }
    if (win) {
      for (const k of Object.keys(timers)) {
        if (timers[k]) { win.clearTimeout(timers[k]); win.clearInterval(timers[k]); timers[k] = 0; }
      }
    }
    for (const el of [refs.root, refs.orb]) if (el && el.parentNode) el.parentNode.removeChild(el);
    for (const k of Object.keys(refs)) delete refs[k];
    screenPointerDown = false;
    mounted = false;
  }

  function destroy() {
    if (destroyed) return;
    try { redditSubApp.resetState(); } catch (_) { /* ignore */ }
    try { facebookSubApp.resetState(); } catch (_) { /* ignore */ }
    try { liveSubApp.resetState(); } catch (_) { /* ignore */ }
    try { xSubApp.resetState(); } catch (_) { /* ignore */ }
    try { wechatSubApp.resetState(); } catch (_) { /* ignore */ }
    try { contactsSubApp.resetState(); } catch (_) { /* ignore */ }
    try { aiSubApp.resetState(); } catch (_) { /* ignore */ }
    try { notesSubApp.resetState(); } catch (_) { /* ignore */ }
    try { cameraSubApp.resetState(); } catch (_) { /* ignore */ }
    try { photosSubApp.destroy(); } catch (_) { /* ignore */ }
    hideNotesCloseToast();
    teardownDom();
    destroyed = true;
  }

  return { mount, render, notifyIsland, open, close, destroy };
}
