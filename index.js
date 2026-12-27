import { createCyberPhoneUI } from './src/ui/phone-ui.js';
import { CURRENT_PHONE_VERSION } from './src/core/changelog.js';
import {
  extractWeiboPayload,
  hasWeiboBlockMarkup,
  stripWeiboBlockForDisplay,
  buildStandaloneSquarePrompt,
} from './src/core/protocol.js';
import {
  extractIMessagePayload,
  extractIMessageContactProfilePayload,
  extractIMessageMemoryUpdatePayload,
  hasIMessageBlockMarkup,
  stripIMessageBlockForDisplay,
  normalizeIMessageQuote,
  sanitizeIMessageImageUrl,
  buildIMessageReplyText,
  buildIMessageFaceTimeText,
  buildStandaloneIMessagePrompt,
  buildStandaloneIMessageProfilePrompt,
  buildStandaloneIMessageMemoryPrompt,
  formatIMessageDirectoryCard,
  formatIMessageContactProfileForPrompt,
  formatIMessageContactMemoryForPrompt,
  formatIMessageRelationshipForPrompt,
  formatIMessageOpenMattersForPrompt,
  formatIMessageLongTermMemoryForPrompt,
  formatIMessageMessagesSlice,
  planIMessageVisionAttachments,
} from './src/core/imessage-protocol.js';
import {
  extractRedditPayload,
  hasRedditBlockMarkup,
  stripRedditBlockForDisplay,
  buildRedditOpenCommand,
  buildRedditReplyCommand,
  buildStandaloneRedditPrompt,
  isRedditPlayerAuthor,
  collectTrailingRedditPlayerReplies,
} from './src/core/reddit-protocol.js';
import {
  extractFacebookPayload,
  hasFacebookBlockMarkup,
  stripFacebookBlockForDisplay,
  buildFacebookRoutePrompt,
  buildStandaloneFacebookPrompt,
  findFacebookComment,
  collectPendingFacebookVisionImages,
} from './src/core/facebook-protocol.js';
import {
  normalizeLiveState,
  extractLivePayload,
  hasLiveBlockMarkup,
  stripLiveBlockForDisplay,
  buildStandaloneLivePrompt,
  extractLiveLobbyPayload,
  buildStandaloneLiveLobbyPrompt,
  buildLiveStoryActionText,
} from './src/core/live-protocol.js';
import {
  extractXPayload,
  hasXBlockMarkup,
  stripXBlockForDisplay,
  buildStandaloneXPrompt,
  buildXStoryActionText,
} from './src/core/x-protocol.js';
import {
  extractWeChatPayload,
  hasWeChatBlockMarkup,
  stripWeChatBlockForDisplay,
  buildStandaloneWeChatPrompt,
  buildWeChatStoryActionText,
} from './src/core/wechat-protocol.js';
import {
  extractContactsPayload,
  hasContactsBlockMarkup,
  stripContactsBlockForDisplay,
  buildStandaloneContactsPrompt,
} from './src/core/contacts-protocol.js';
import {
  buildStandaloneAiPrompt,
  buildStandaloneAiDossierTriggerPrompt,
  normalizeAiSkillsList,
} from './src/core/ai-protocol.js';
import {
  createFreshNotesState,
  normalizeNotesState,
  collectNotesIncrementalDelta,
  advanceNotesCursor,
  extractNotesDigestPayload,
  buildStandaloneNotesDigestTriggerPrompt,
  commitGeneratedNoteDigest,
  replaceRegeneratedNoteDigest,
  createManualBlankNote,
  updateNoteItemState,
  deleteNoteItemState,
  setNotesFilterAppsState,
  setNotesPrefsState,
  bindQueuedNotesOnGenerationStart,
  reconcileNotesWithStoryFloor,
  buildCuratedNotesMainChatInjection,
} from './src/core/notes-protocol.js';
import {
  buildPublicDigest,
  buildContactsPoolSummary,
  buildAiPhoneSummary,
} from './src/core/public-digest.js';
import { buildCrossAppPhoneContext } from './src/core/cross-app-bridge.js';
import {
  createDefaultAppWorldbooks,
  loadWorldbooks,
  saveWorldbooks,
  evaluateAppWorldbooks,
  toWorldbookViewModel,
  importBookIntoApp,
  setAppWorldbookEnabled,
  toggleWorldbookBook,
  toggleWorldbookEntry,
  removeWorldbookBook,
  createDefaultHostWorldbookOverrides,
  loadHostWorldbookOverrides,
  saveHostWorldbookOverrides,
  setHostWorldbooksEnabled,
  toggleHostWorldbookBook,
  toggleHostWorldbookEntry,
  setBatchHostWorldbookEntries,
  resetHostWorldbookOverrides,
  discoverAndLoadHostWorldbooks,
  evaluateHostWorldbooks,
  toHostWorldbooksViewModel,
} from './src/core/worldbook.js';
import {
  createDefaultOnlinePresets,
  loadOnlinePresets,
  saveOnlinePresets,
  importPresetForScope,
  restoreBuiltinPresetForScope,
  exportPresetToStJson,
  setPresetScopeUseSampling,
  setPresetEntryEnabled,
  updatePresetEntry,
  createPresetEntry,
  deletePresetEntry,
  buildPresetsViewModel,
  applyOnlinePresetToOrderedPrompts,
  inspectPresetSlots,
  isLiveImagePresetEnabled,
  setLiveImagePresetEnabled,
} from './src/core/preset.js';
import {
  sanitizeMemoryConfig,
  probeAvailableMemorySources,
  buildMemoryBridgeSnapshot,
  stripBbiImageBlocks,
  estimateTokenCount,
  estimateMessagesTokenCount,
} from './src/core/memory-bridge.js';
import {
  createDefaultPrefs,
  createDefaultChatState,
  loadPrefs,
  savePrefs,
  loadChatState,
  saveChatState,
  saveChatStateAsync,
  flushPendingMetadataSave,
  cancelPendingMetadataSave,
  getCharacterKey,
  isEnabledForCharacter,
  mergeWeiboUpdate,
  switchWeiboAccount,
  updateWeiboProfile,
  togglePostLike,
  toggleCommentLike,
  appendPlayerPost,
  appendPlayerComment,
  deleteWeiboPost,
  deleteWeiboComment,
  clearUnreadCount,
  updateContactRelation,
  addManualContact,
  mergeIMessageUpdate,
  selectIMessageContact,
  setIMessageFilter,
  markAllIMessageRead,
  createIMessageContact,
  createIMessageGroup,
  updateIMessageGroupMembers,
  toggleIMessageTranslation,
  resetAllIMessageTranslations,
  deleteIMessageMessages,
  appendPendingIMessage,
  resolveIMessageMoney,
  sanitizeIMessageConfig,
  normalizeCustomAvatarKey,
  findIMessageContact,
  getIMessageUnsummarizedMessages,
  renameIMessageContact,
  saveIMessageContactProfile,
  saveIMessageRelationshipStatus,
  upsertIMessageMemoryEntry,
  deleteIMessageMemoryEntry,
  upsertIMessageOpenMatter,
  deleteIMessageOpenMatter,
  applyIMessageMemorySummaryUpdate,
  mergeRedditUpdate,
  selectForumPost,
  voteForum,
  toggleJoinForumCommunity,
  setForumPlayerHandle,
  appendPlayerForumPost,
  appendPlayerForumReply,
  deleteForumPost,
  deleteForumComment,
  clearForumUnread,
  mergeFacebookUpdate,
  publishPlayerFacebook,
  commentPlayerFacebook,
  reactFacebookContent,
  updateFacebookRelationState,
  markFacebookNotificationsRead,
  editFacebookCacheState,
  deleteFacebookPost,
  deleteFacebookComment,
  mergeLiveUpdate,
  sendPlayerLiveInteraction,
  togglePlayerLiveFollow,
  likePlayerLiveRoom,
  sharePlayerLiveRoom,
  setPlayerLiveRoomStatus,
  setPlayerLiveHandle,
  clearLiveUnread,
  mergeXUpdate,
  switchXAccount,
  updateXProfile,
  publishPlayerX,
  replyPlayerX,
  interactPlayerX,
  updatePlayerXFollow,
  markPlayerXNotificationsRead,
  deletePlayerXPost,
  deletePlayerXReply,
  mergeWeChatUpdate,
  publishPlayerWeChatMoment,
  togglePlayerWeChatLike,
  commentPlayerWeChatMoment,
  deletePlayerWeChatMoment,
  deletePlayerWeChatComment,
  editPlayerWeChatMoment,
  clearWeChatUnreadCount,
  mergeContactsUpdate,
  saveManualContactEntry,
  removeContactEntry,
  saveMyContactCard,
  toggleContactsAutoSyncState,
  clearContactsUnreadCount,
  toggleDesktopAppState,
  selectDesktopAiBrandState,
  createPlayerAiThread,
  selectPlayerAiThread,
  deletePlayerAiThread,
  setPlayerAiMode,
  appendPlayerAiMessage,
  appendAssistantAiReply,
  replaceAssistantAiReply,
  setAiChatError,
  savePlayerAiPublicDossier,
  ensurePlayerAiUserThread,
  mergeLiveLobbyUpdate,
  selectLiveRoom,
  summarizeChatStateCounts,
  buildPhoneDataExportPayload,
  parsePhoneDataImportPayload,
  clearPhoneChatData,
  setChatAvatar,
  removeChatAvatar,
  clearAllChatAvatars,
  upsertChatAppearance,
  deleteChatAppearance,
  applyAutoAppearancesFromParsed,
  setWeiboPostGeneratedImage,
  setWeChatMomentImageUrl,
  setXPostMediaUrl,
  setFacebookMediaUrl,
  setRedditPostGeneratedMedia,
  setIMessageGeneratedImage,
  setLiveRoomFrameUrl,
} from './src/core/storage.js';
import {
  describeApiConfig,
  describeAiApiConfig,
  resolveAiApiConfig,
  resolvePresetApiConfig,
  describePresetApiConfig,
  redactSensitiveText,
  discoverHostApiCatalog,
  runBackgroundGeneration,
  testModelConnection,
  dispatchStoryTurnAction,
} from './src/core/api-engine.js';
import {
  PROMPT_INSPECTOR_CATALOG,
  inspectActionPrompt,
} from './src/core/prompt-inspector.js';
import {
  sanitizeCameraConfig,
  sanitizeGeneratedImageUrl,
  resolveActiveImagePlan,
  probeImageBackendStatus,
  generateImageViaBridge,
  compressGeneratedImageDataUrl,
  generatePhotoThumbnailDataUrl,
  sniffImageDimensionsFromDataUrl,
  classifyStandardPhotoAspect,
  uploadCyberPhoneImage,
  deleteCyberPhoneImage,
  extractEmbeddedPngMetadata,
  parseImageGenPromptOutput,
  buildMediaTaggerContext,
  buildAvatarStudioContext,
  buildStandaloneMediaTaggerPrompt,
  buildStandaloneAvatarStudioPrompt,
  appendPhotoRecord,
  removePhotoRecords,
  reapplyPhotoRecord,
  togglePhotoRecordsFavorite,
  findRerollSpecForTarget,
  collectOrphanedVibeIds,
  deleteVibeVaultRecord,
} from './src/core/image-bridge.js';

const EXTENSION_ID = 'st_cyber_phone';
const PROMPT_KEY = 'st_cyber_phone_context';
const LEGACY_PROMPT_KEY = 'st_cyber_phone_weibo';
const SETTINGS_CONTAINER_ID = 'st_cyber_phone_settings';

let initialized = false;
let isActivated = false;
let uiInstance = null;
let disposers = [];
let liveLikeSaveTimer = null;
let liveLikeMetadata = null;

function cancelPendingLiveLikeSave() {
  liveLikeMetadata = null;
  if (liveLikeSaveTimer !== null) {
    clearTimeout(liveLikeSaveTimer);
    liveLikeSaveTimer = null;
  }
}

async function buildUploadedThumbnailFields({
  context = null,
  sourceDataUrl = '',
  sourceByteSize = 0,
  allowOfflineInline = false,
} = {}) {
  if (!sourceDataUrl) return { thumbUrl: '', thumbDiskPath: '', inferredSize: '', width: 0, height: 0 };
  const sniffed = sniffImageDimensionsFromDataUrl(sourceDataUrl);
  let naturalW = sniffed.width || 0;
  let naturalH = sniffed.height || 0;
  try {
    const thumb = await generatePhotoThumbnailDataUrl(sourceDataUrl, {
      maxEdge: 320,
      quality: 0.8,
    });
    if (!naturalW && Number(thumb?.naturalWidth) > 0) naturalW = Number(thumb.naturalWidth);
    if (!naturalH && Number(thumb?.naturalHeight) > 0) naturalH = Number(thumb.naturalHeight);
    const dimW = naturalW || Number(thumb?.width) || 0;
    const dimH = naturalH || Number(thumb?.height) || 0;
    const inferredSize = classifyStandardPhotoAspect(dimW, dimH);
    const baseDims = { inferredSize, width: naturalW, height: naturalH };
    if (!thumb || !thumb.ok || !thumb.base64) {
      return { thumbUrl: '', thumbDiskPath: '', ...baseDims };
    }
    if (sourceByteSize > 0 && thumb.byteSize >= sourceByteSize * 0.82) {
      return { thumbUrl: '', thumbDiskPath: '', ...baseDims };
    }
    const upThumb = await uploadCyberPhoneImage({
      context,
      base64: thumb.base64,
      format: thumb.format || 'webp',
      dataUrl: thumb.dataUrl,
      filenamePrefix: 'cp_th',
    });
    if (upThumb.ok && upThumb.url && !upThumb.offlineFallback) {
      return {
        thumbUrl: upThumb.url,
        thumbDiskPath: upThumb.diskPath || '',
        ...baseDims,
      };
    }
    if (allowOfflineInline && thumb.dataUrl && thumb.dataUrl.length <= 48000) {
      return {
        thumbUrl: thumb.dataUrl,
        thumbDiskPath: '',
        ...baseDims,
      };
    }
    return { thumbUrl: '', thumbDiskPath: '', ...baseDims };
  } catch {
    // Non-fatal: Photos falls back smoothly to runtime lazy thumbnail or original URL
  }
  return {
    thumbUrl: '',
    thumbDiskPath: '',
    inferredSize: classifyStandardPhotoAspect(naturalW, naturalH),
    width: naturalW,
    height: naturalH,
  };
}

function scheduleLiveLikeSave() {
  if (liveLikeSaveTimer !== null) {
    clearTimeout(liveLikeSaveTimer);
  }
  liveLikeMetadata = getHostContext()?.chatMetadata;
  liveLikeSaveTimer = setTimeout(flushLiveLikes, 450);
}

function flushLiveLikes() {
  if (liveLikeSaveTimer === null) return;
  const context = getHostContext();
  const sameChat = context?.chatMetadata === liveLikeMetadata;
  cancelPendingLiveLikeSave();
  if (sameChat) saveChatState(context, runtimeState.chatState);
}

const runtimeState = {
  prefs: createDefaultPrefs(),
  chatState: createDefaultChatState(),
  worldbooks: createDefaultAppWorldbooks(),
  hostWorldbookOverrides: createDefaultHostWorldbookOverrides(),
  loadedHostBooks: [],
  presets: createDefaultOnlinePresets(),
  isOpen: false,
  activeScreen: 'home',
  genEpoch: 0,
  isGenerating: false,
  liveFrameGenerating: false,
  generatingLabel: '',
  statusBanner: null,
  statusBannerTimer: null,
  apiCatalog: {
    source: '',
    currentModel: '',
    models: [],
    proxyPresets: [],
    byPreset: {},
  },
  lastPromptTrace: null,
  lastFinalizedMeta: null,
  activeHostGenType: '',
  imageStatus: null,
  cameraTask: {
    batchRunning: false,
    batchDone: 0,
    batchTotal: 0,
    batchLabel: '',
    activeTargetKey: '',
    abortController: null,
  },
};

function acquireGenerationLock(label = '') {
  runtimeState.genEpoch = (runtimeState.genEpoch || 0) + 1;
  runtimeState.isGenerating = true;
  runtimeState.generatingLabel = label;
  return runtimeState.genEpoch;
}

function releaseGenerationLock(epoch, { resetLiveFrame = false } = {}) {
  if (runtimeState.genEpoch !== epoch) return false;
  runtimeState.isGenerating = false;
  if (resetLiveFrame) runtimeState.liveFrameGenerating = false;
  runtimeState.generatingLabel = '';
  return true;
}

function cleanupOrphanUploadedDiskPaths(context, ...diskPaths) {
  const liveCtx = getHostContext() || context;
  for (const dp of diskPaths) {
    if (typeof dp === 'string' && dp.trim()) {
      void deleteCyberPhoneImage({ context: liveCtx, diskPath: dp.trim() }).catch(() => {});
    }
  }
}

// A chat can share images with older backups and branches. Removing a reference
// never proves a file is unused. Only the explicit album action may delete it.
let pendingChatChange = null;

async function commitPhoneChange(context, nextState) {
  const fail = (message) => {
    setStatusBanner(message, 'error', 5000);
    notifyIsland(message, 'error');
    return { ok: false, message };
  };
  if (pendingChatChange) return fail('正在保存，请稍后再试。');
  if (runtimeState.isGenerating || runtimeState.liveFrameGenerating || runtimeState.cameraTask?.batchRunning) {
    return fail('请等当前生成结束后再操作。');
  }
  const chatKey = getChatKey(context);
  const metadata = context?.chatMetadata;
  const token = {};
  pendingChatChange = token;
  const isCurrent = () => {
    const live = getHostContext();
    return pendingChatChange === token && getChatKey(live) === chatKey && live?.chatMetadata === metadata;
  };
  // Fold any delayed likes into the same rollback snapshot.
  try {
    flushLiveLikes();
    const saved = await saveChatStateAsync(context, nextState, isCurrent);
    if (!isCurrent()) return { ok: false, stale: true };
    if (!saved) return fail('保存期间聊天有新修改，已保留新内容，请重新检查。');
    runtimeState.chatState = saved;
    return { ok: true };
  } catch {
    if (!isCurrent()) return { ok: false, stale: true };
    return fail('酒馆未能保存，操作已中止，原图已保留。');
  } finally {
    if (pendingChatChange === token) pendingChatChange = null;
  }
}

function getHostContext() {
  try {
    return globalThis.SillyTavern?.getContext?.() || null;
  } catch {
    return null;
  }
}

function getCharName(context) {
  if (!context) return '角色';
  const charId = context.characterId;
  const charObj = Array.isArray(context.characters) && charId !== undefined && charId !== null
    ? context.characters[charId]
    : null;
  return String(charObj?.name || context.name2 || '角色');
}

function getUserName(context) {
  if (!context) return '玩家';
  return String(context.name1 || '玩家');
}

function getUserPersona(context) {
  if (!context) return '';
  const personaDesc = context.powerUserSettings?.persona_description;
  if (typeof personaDesc === 'string' && personaDesc.trim()) {
    return personaDesc.trim();
  }
  const textarea = globalThis.document?.querySelector?.('#persona_description');
  if (textarea && typeof textarea.value === 'string' && textarea.value.trim()) {
    return textarea.value.trim();
  }
  return '';
}

function getChatKey(context) {
  if (!context) return 'no-chat';
  if (typeof context.getCurrentChatId === 'function') {
    const id = context.getCurrentChatId();
    if (id) return String(id);
  }
  if (context.chatId) return String(context.chatId);
  return `${getCharacterKey(context) || 'default'}`;
}

function stableFingerprintHash(text) {
  let hash = 2166136261;
  const str = String(text || '');
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function recordPromptTrace({ appId = 'weibo', label = '', routeSummary = '', orderedPrompts = [], slotSummary = '' } = {}) {
  const safePrompts = (Array.isArray(orderedPrompts) ? orderedPrompts : []).map((m) => {
    const rawContent = redactSensitiveText(String(m?.content || ''));
    const imgCount = Array.isArray(m?.image) ? m.image.length : (m?.image ? 1 : 0);
    const content = imgCount > 0
      ? `${rawContent}${rawContent ? '\n' : ''}[已附多模态图片 ×${imgCount}，随请求直接发给视觉模型]`
      : rawContent;
    return {
      role: String(m?.role || 'user'),
      content,
      tokens: (rawContent ? estimateTokenCount(rawContent) + 4 : 0) + imgCount * 258,
    };
  });
  const totalChars = safePrompts.reduce((sum, item) => sum + item.content.length, 0);
  const totalTokens = estimateMessagesTokenCount(safePrompts);
  const pendingMeta = runtimeState.lastFinalizedMeta;
  const resolvedSlotSummary = slotSummary
    || (pendingMeta && pendingMeta.appId === String(appId || 'weibo') ? pendingMeta.slotSummary : '');
  runtimeState.lastFinalizedMeta = null;

  runtimeState.lastPromptTrace = {
    timestamp: new Date().toISOString(),
    appId: String(appId || 'weibo'),
    label: String(label || appId || '后台生成'),
    routeSummary: redactSensitiveText(String(routeSummary || '')),
    slotSummary: redactSensitiveText(String(resolvedSlotSummary || '')),
    totalChars,
    totalTokens,
    orderedPrompts: safePrompts,
  };
}

function getCurrentLastFloorIdx(context = getHostContext()) {
  const len = Array.isArray(context?.chat) ? context.chat.length : 0;
  return len > 0 ? len - 1 : 0;
}

function buildViewModel() {
  const context = getHostContext();
  const charKey = getCharacterKey(context);
  const enabled = isEnabledForCharacter(runtimeState.prefs, charKey);
  const injectEnabled = runtimeState.prefs.injectMainContext !== false;
  const charName = getCharName(context);
  const userName = getUserName(context);
  const currentStoryFloor = getCurrentLastFloorIdx(context);
  const notesState = normalizeNotesState(runtimeState.chatState.apps?.notes);
  const notesMode = notesState.injectionMode || 'notes_curated';
  const mainDigest = enabled && injectEnabled
    ? (notesMode === 'legacy_auto'
        ? buildPublicDigest(runtimeState.chatState, { charName, userName })
        : buildCuratedNotesMainChatInjection(notesState, {
            currentLastFloorIdx: currentStoryFloor,
            charName,
            generationType: runtimeState.activeHostGenType,
          }))
    : '';

  return {
    charName,
    userName,
    chatKey: getChatKey(context),
    currentStoryFloor,
    isEnabledForCurrentChar: enabled,
    isOpen: runtimeState.isOpen,
    activeScreen: runtimeState.activeScreen,
    isGenerating: runtimeState.isGenerating,
    liveImageGenEnabled: isLiveImagePresetEnabled(runtimeState.presets),
    liveFrameGenerating: Boolean(runtimeState.liveFrameGenerating),
    generatingLabel: runtimeState.generatingLabel,
    statusBanner: runtimeState.statusBanner,
    prefs: {
      theme: runtimeState.prefs.theme,
      defaultLanguage: runtimeState.prefs.defaultLanguage,
      shellMode: runtimeState.prefs.shellMode,
      orbStyle: runtimeState.prefs.orbStyle || 'tab',
      orbPosition: { ...runtimeState.prefs.orbPosition },
      enabledScope: runtimeState.prefs.enabledScope,
      refreshTriggerMode: runtimeState.prefs.refreshTriggerMode,
      injectMainContext: injectEnabled,
      apiConfig: { ...runtimeState.prefs.apiConfig },
      aiApiConfig: { ...runtimeState.prefs.aiApiConfig },
      presetApiOverrides: JSON.parse(JSON.stringify(runtimeState.prefs.presetApiOverrides || {})),
      imessageConfig: { ...sanitizeIMessageConfig(runtimeState.prefs.imessageConfig) },
      aiSkills: Array.isArray(runtimeState.prefs.aiSkills)
        ? runtimeState.prefs.aiSkills.map((sk) => ({ ...sk }))
        : undefined,
      memoryConfig: { ...runtimeState.prefs.memoryConfig },
      wallpaper: runtimeState.prefs.wallpaper || '',
      wallpaperTextMode: runtimeState.prefs.wallpaperTextMode || 'auto',
      wallpaperAutoTone: runtimeState.prefs.wallpaperAutoTone || 'light',
      customAvatars: { ...(runtimeState.prefs.customAvatars || {}) },
      chatAvatars: { ...(runtimeState.chatState.avatars || {}) },
      cameraConfig: sanitizeCameraConfig(runtimeState.prefs.cameraConfig),
    },
    imageStatus: runtimeState.imageStatus || probeImageBackendStatus({ globalObj: globalThis, context }),
    cameraTask: {
      batchRunning: Boolean(runtimeState.cameraTask.batchRunning),
      batchDone: runtimeState.cameraTask.batchDone || 0,
      batchTotal: runtimeState.cameraTask.batchTotal || 0,
      batchLabel: runtimeState.cameraTask.batchLabel || '',
      activeTargetKey: runtimeState.cameraTask.activeTargetKey || '',
    },
    memoryStatus: probeAvailableMemorySources({
      context,
      tavernHelper: globalThis.TavernHelper,
      globalObj: globalThis,
      memoryConfig: runtimeState.prefs.memoryConfig,
    }),
    desktop: {
      installedApps: runtimeState.chatState.desktop.installedApps.slice(),
      aiBrand: runtimeState.chatState.desktop.aiBrand,
    },
    chatState: runtimeState.chatState,
    dataStats: summarizeChatStateCounts(runtimeState.chatState),
    hostWorldbooks: toHostWorldbooksViewModel(runtimeState.loadedHostBooks, runtimeState.hostWorldbookOverrides),
    appWorldbooks: toWorldbookViewModel(runtimeState.worldbooks),
    onlinePresets: buildPresetsViewModel(runtimeState.presets),
    apiCatalog: {
      source: runtimeState.apiCatalog.source,
      currentModel: runtimeState.apiCatalog.currentModel,
      models: runtimeState.apiCatalog.models.slice(),
      proxyPresets: runtimeState.apiCatalog.proxyPresets.slice(),
      byPreset: { ...runtimeState.apiCatalog.byPreset },
    },
    promptInspector: {
      mainChatInjection: !injectEnabled
        ? {
            key: PROMPT_KEY,
            positionLabel: '测试隔离已开启（暂停向主聊天注入）',
            active: false,
            pausedByIsolation: true,
            charCount: 0,
            tokenCount: 0,
            text: '',
          }
        : {
            key: PROMPT_KEY,
            positionLabel: notesMode === 'legacy_auto'
              ? '系统提示词内 · 深度 2（旧版自动摘要防天眼）'
              : '系统提示词内 · 深度 2（精选备忘录防天眼回传）',
            active: Boolean(enabled && mainDigest),
            pausedByIsolation: false,
            charCount: mainDigest.length,
            tokenCount: mainDigest ? estimateTokenCount(mainDigest) : 0,
            text: mainDigest,
          },
      catalog: PROMPT_INSPECTOR_CATALOG,
      lastDispatched: runtimeState.lastPromptTrace,
    },
  };
}

function renderAll() {
  const vm = buildViewModel();
  if (uiInstance && typeof uiInstance.render === 'function') {
    uiInstance.render(vm);
  }
  syncSettingsDrawerUI(vm);
}

function setStatusBanner(text, kind = 'info', autoClearMs = 4500) {
  if (runtimeState.statusBannerTimer !== null) {
    clearTimeout(runtimeState.statusBannerTimer);
    runtimeState.statusBannerTimer = null;
  }
  runtimeState.statusBanner = text ? { kind, text } : null;
  renderAll();
  if (text && autoClearMs > 0) {
    runtimeState.statusBannerTimer = setTimeout(() => {
      runtimeState.statusBannerTimer = null;
      runtimeState.statusBanner = null;
      renderAll();
    }, autoClearMs);
  }
}

function notifyIsland(text, kind = 'info') {
  if (uiInstance && typeof uiInstance.notifyIsland === 'function' && text) {
    uiInstance.notifyIsland(text, kind);
  }
}

function stripAllPhoneBlocks(raw) {
  let text = stripBbiImageBlocks(String(raw || ''));
  text = stripWeiboBlockForDisplay(text);
  text = stripIMessageBlockForDisplay(text);
  text = stripRedditBlockForDisplay(text);
  text = stripFacebookBlockForDisplay(text);
  text = stripLiveBlockForDisplay(text);
  text = stripXBlockForDisplay(text);
  text = stripWeChatBlockForDisplay(text);
  text = stripContactsBlockForDisplay(text);
  text = text.replace(/<(?:cp_image_gen|cp_avatar_gen)\b[^>]*>[\s\S]*?<\/(?:cp_image_gen|cp_avatar_gen)\s*>/gi, '');
  return text;
}

function getRecentChatFloors(context, maxFloors = 16) {
  if (!context || !Array.isArray(context.chat)) return [];
  return context.chat
    .slice(-maxFloors)
    .map((msg) => stripAllPhoneBlocks(msg?.mes))
    .filter(Boolean);
}

function getRecentChatText(context) {
  return getRecentChatFloors(context, 8).join('\n');
}

function buildAppActionScanHint(appId) {
  const apps = runtimeState.chatState?.apps || {};
  const bits = [runtimeState.generatingLabel || ''];
  if (appId === 'imessage') {
    const im = apps.imessage || {};
    if (im.activeContact) bits.push(im.activeContact);
    const activeObj = Array.isArray(im.contacts)
      ? im.contacts.find((c) => c && c.name === im.activeContact)
      : null;
    if (Array.isArray(activeObj?.messages)) {
      activeObj.messages.slice(-4).forEach((m) => {
        if (m?.original) bits.push(m.original);
        if (m?.translation) bits.push(m.translation);
      });
    }
  } else if (appId === 'weibo') {
    const wb = apps.weibo || {};
    if (Array.isArray(wb.hotSearches)) {
      wb.hotSearches.slice(0, 4).forEach((h) => { if (h?.tag) bits.push(h.tag); });
    }
    if (Array.isArray(wb.posts) && wb.posts[0]?.content) bits.push(wb.posts[0].content);
  } else if (appId === 'live') {
    const lv = apps.live || {};
    if (lv.streamerName) bits.push(lv.streamerName);
    if (lv.title) bits.push(lv.title);
    if (lv.directionDraft) bits.push(lv.directionDraft);
  } else if (appId === 'x') {
    const x = apps.x || {};
    if (x.activeProfileHandle) bits.push(x.activeProfileHandle);
    if (Array.isArray(x.posts) && x.posts[0]?.content) bits.push(x.posts[0].content);
  } else if (appId === 'wechat') {
    const wc = apps.wechat || {};
    if (Array.isArray(wc.moments) && wc.moments[0]?.content) bits.push(wc.moments[0].content);
  }
  return bits.filter(Boolean).join('\n');
}

async function refreshHostWorldbooks(context = getHostContext(), { silentRender = false } = {}) {
  try {
    const books = await discoverAndLoadHostWorldbooks({
      context,
      tavernHelper: globalThis.TavernHelper,
      globalObj: globalThis,
    });
    runtimeState.loadedHostBooks = Array.isArray(books) ? books : [];
    if (!silentRender) {
      renderAll();
    }
    return runtimeState.loadedHostBooks;
  } catch {
    return runtimeState.loadedHostBooks;
  }
}

function getRecentChatMessagesForAi(context) {
  if (!context || !Array.isArray(context.chat)) return [];
  return context.chat.slice(-8).map((msg) => ({
    name: msg?.name,
    is_user: Boolean(msg?.is_user),
    mes: stripAllPhoneBlocks(msg?.mes),
  }));
}

function injectContactsPool(orderedPrompts, contactsState) {
  const summary = buildContactsPoolSummary(contactsState);
  if (!summary || !Array.isArray(orderedPrompts)) return orderedPrompts;
  const list = orderedPrompts.slice();
  const firstNonSystem = list.findIndex((m) => m?.role !== 'system');
  list.splice(firstNonSystem < 0 ? list.length : firstNonSystem, 0, { role: 'system', content: summary });
  return list;
}

async function prepareAppPromptContext(
  appId,
  context,
  {
    enabledForContext = true,
    includeContactsByDefault = false,
    extraActionText = '',
    activeAccountMode = 'main',
    isInteractiveAction = false,
    incognitoNoPersona = false,
    imessageContext = null,
    imessageContactRecord = null,
    directoryContact = null,
    notesContext = null,
    mediaTaggerContext = null,
    avatarStudioContext = null,
    liveStateSnapshot = null,
  } = {}
) {
  const isAiUserScope = appId === 'ai_user';
  const wbAppId = (appId === 'ai_user' || appId === 'ai_meta' || appId === 'ai_dossier')
    ? 'ai'
    : ((appId === 'imessage_profile' || appId === 'imessage_memory' || appId === 'imessage_group_memory')
        ? 'imessage'
        : (appId === 'notes_digest'
            ? 'notes'
            : ((appId === 'media_tagger' || appId === 'avatar_studio') ? 'weibo' : appId)));
  const emptyWbEval = {
    text: '',
    activeEntriesCount: 0,
    constantHitCount: 0,
    selectiveHitCount: 0,
    hasEnabledBooks: false,
    totalBoundBooks: 0,
  };
  if (!isAiUserScope && enabledForContext) {
    await refreshHostWorldbooks(context, { silentRender: true });
  }
  const charName = isAiUserScope ? '' : getCharName(context);
  const userName = getUserName(context);
  const rawPersona = (!enabledForContext || incognitoNoPersona) ? '' : getUserPersona(context);
  const slotInfo = inspectPresetSlots(runtimeState.presets, appId);
  const recentFloors = (isAiUserScope || !enabledForContext) ? [] : getRecentChatFloors(context, 16);
  const recentText = recentFloors.slice(-8).join('\n');
  const actionText = [buildAppActionScanHint(wbAppId), extraActionText].filter(Boolean).join('\n');
  let hostWbEval = (isAiUserScope || !enabledForContext)
    ? emptyWbEval
    : evaluateHostWorldbooks(
        runtimeState.loadedHostBooks,
        runtimeState.hostWorldbookOverrides,
        { recentText, recentFloors, actionText, charName, userName }
      );
  const appWbEval = !enabledForContext
    ? emptyWbEval
    : evaluateAppWorldbooks(runtimeState.worldbooks[wbAppId], {
        recentText,
        recentFloors,
        actionText,
        charName,
        userName,
      });
  let combinedWbText = !enabledForContext ? '' : [hostWbEval.text, appWbEval.text].filter(Boolean).join('\n\n');
  const contactsSummary = isAiUserScope ? '' : buildContactsPoolSummary(runtimeState.chatState.apps.contacts);
  const crossAppContextText = (!enabledForContext || isAiUserScope)
    ? ''
    : buildCrossAppPhoneContext({
        appId,
        chatState: runtimeState.chatState,
        charName,
        userName,
        focusText: extraActionText,
        activeAccountMode,
        isInteractiveAction,
        imessageContactName: imessageContext?.contactName || '',
        imessageContactRecord,
        directoryContact,
      });
  const effectiveMemoryConfig = isAiUserScope
    ? {
        ...runtimeState.prefs.memoryConfig,
        historyDepth: 0,
        enableBaiBai: false,
        enableHorae: false,
        enableShujuku: false,
        enableFloorSummary: false,
        enableExtPrompts: false,
        enableChatVars: false,
        customMacroTemplate: '',
        autoInjectWhenNoSlot: false,
      }
    : runtimeState.prefs.memoryConfig;
  let effectiveMediaTaggerContext = mediaTaggerContext;
  if (appId === 'live' && !effectiveMediaTaggerContext && isLiveImagePresetEnabled(runtimeState.presets)) {
    const camCfg = sanitizeCameraConfig(runtimeState.prefs.cameraConfig);
    const activeLivePlan = resolveActiveImagePlan(camCfg, 'live');
    const imgStatus = probeImageBackendStatus({ globalObj: globalThis, context });
    runtimeState.imageStatus = imgStatus;
    const lv = liveStateSnapshot || runtimeState.chatState.apps?.live || {};
    const lvRoom = (Array.isArray(lv.rooms) ? lv.rooms : []).find((r) => r && r.id === lv.activeRoomId) || null;
    const lvScenes = Array.isArray(lv.scenes) && lv.scenes.length > 0
      ? lv.scenes
      : (Array.isArray(lvRoom?.scenes) ? lvRoom.scenes : []);
    const latestSceneCaption = lvScenes.length > 0 ? lvScenes[lvScenes.length - 1]?.text : '';
    effectiveMediaTaggerContext = buildMediaTaggerContext({
      appId: 'live',
      chatState: runtimeState.chatState,
      context,
      charName,
      userName,
      userPersona: rawPersona,
      target: {
        postId: lv.activeRoomId || '',
        authorName: lv.streamerName || lvRoom?.hostName || charName,
        caption: latestSceneCaption || lv.title || lvRoom?.title || '竖屏直播间实时画面',
      },
      imageStatus: imgStatus,
      channel: camCfg.channel || 'baibai',
      selectedPlan: activeLivePlan.plan,
      selectedArtistId: camCfg.liveArtistId || camCfg.socialArtistId || 'follow_plugin',
      cameraConfig: camCfg,
      userDirection: '',
    });
  }
  const memorySnapshot = buildMemoryBridgeSnapshot({
    context: isAiUserScope ? null : context,
    tavernHelper: isAiUserScope ? null : globalThis.TavernHelper,
    globalObj: isAiUserScope ? null : globalThis,
    memoryConfig: effectiveMemoryConfig,
    charName,
    userName,
    userPersona: rawPersona,
    incognitoNoPersona,
    aiPublicDossierText: (isAiUserScope || appId === 'ai_dossier')
      ? String(runtimeState.chatState.apps.ai?.publicDossier?.text || '')
      : '',
    worldbookText: combinedWbText,
    hostWorldbookText: hostWbEval.text,
    appWorldbookText: appWbEval.text,
    contactsSummary: (wbAppId === 'imessage') ? '' : contactsSummary,
    crossAppContextText,
    imessageContext,
    notesContext,
    mediaTaggerContext: effectiveMediaTaggerContext,
    avatarStudioContext,
    maxRequestedHistoryDepth: isAiUserScope ? 0 : slotInfo.maxRequestedHistoryDepth,
    suppressHistory: isAiUserScope || Boolean(slotInfo.suppressesHistory && !slotInfo.usesHistorySlot),
    enabledForContext,
  });
  if (appId === 'ai_dossier' && memorySnapshot.combinedMemoryText) {
    hostWbEval = evaluateHostWorldbooks(
      runtimeState.loadedHostBooks,
      runtimeState.hostWorldbookOverrides,
      {
        recentText,
        recentFloors,
        actionText: [actionText, memorySnapshot.combinedMemoryText].filter(Boolean).join('\n'),
        charName,
        userName,
      }
    );
    combinedWbText = [hostWbEval.text, appWbEval.text].filter(Boolean).join('\n\n');
    memorySnapshot.hostWorldbookText = String(hostWbEval.text || '').trim();
    memorySnapshot.worldbookText = String(combinedWbText || '').trim();
  }

  return {
    charName,
    userName,
    userPersona: slotInfo.usesPersonaSlot ? '' : rawPersona,
    worldbookText: slotInfo.usesWorldbookSlot ? '' : combinedWbText,
    memorySnapshot,
    slotInfo,
    finalizePrompts: (baseOrderedPrompts) => {
      const withContacts = !isAiUserScope && includeContactsByDefault && !slotInfo.usesContactsSlot
        ? injectContactsPool(baseOrderedPrompts, runtimeState.chatState.apps.contacts)
        : baseOrderedPrompts;
      const applied = applyOnlinePresetToOrderedPrompts(withContacts, runtimeState.presets, appId, {
        charName,
        userName,
        memorySnapshot,
      });
      runtimeState.lastFinalizedMeta = {
        appId: String(appId || 'weibo'),
        slotSummary: applied.slotSummary || '',
      };
      return applied;
    },
  };
}

function syncExtensionPrompt() {
  const context = getHostContext();
  if (!context || typeof context.setExtensionPrompt !== 'function') return;

  const charKey = getCharacterKey(context);
  const enabled = isEnabledForCharacter(runtimeState.prefs, charKey);
  const injectEnabled = runtimeState.prefs.injectMainContext !== false;
  const position = context.extension_prompt_types?.IN_PROMPT ?? 1;
  const depth = 2;

  context.setExtensionPrompt(LEGACY_PROMPT_KEY, '', position, depth);
  if (!enabled || !injectEnabled) {
    context.setExtensionPrompt(PROMPT_KEY, '', position, depth);
    return;
  }

  // 主对话零协议污染 + 严格防天眼：
  // 默认 'notes_curated' 仅注入玩家勾选「待带入下一层」的精选备忘录（0 条时写空字符串 0 tokens）；
  // 若玩家切回 'legacy_auto'，沿用旧版公开近况摘要。
  const notesState = normalizeNotesState(runtimeState.chatState.apps?.notes);
  const notesMode = notesState.injectionMode || 'notes_curated';
  const charName = getCharName(context);
  const digest = notesMode === 'legacy_auto'
    ? buildPublicDigest(runtimeState.chatState, {
        charName,
        userName: getUserName(context),
      })
    : buildCuratedNotesMainChatInjection(notesState, {
        currentLastFloorIdx: getCurrentLastFloorIdx(context),
        charName,
        generationType: runtimeState.activeHostGenType,
      });
  context.setExtensionPrompt(PROMPT_KEY, digest, position, depth);
}

function clearExtensionPrompt() {
  const context = getHostContext();
  if (!context || typeof context.setExtensionPrompt !== 'function') return;
  const position = context.extension_prompt_types?.IN_PROMPT ?? 1;
  context.setExtensionPrompt(PROMPT_KEY, '', position, 2);
  context.setExtensionPrompt(LEGACY_PROMPT_KEY, '', position, 2);
}

/**
 * Visually hides raw or half-streamed Weibo & iMessage sync markers inside rendered .mes_text DOM ONLY.
 * NEVER mutates context.chat[id].mes or sets is_hidden.
 */
const CUSTOM_PROTOCOL_SELECTOR =
  'cyber_phone_weibo, imessage-app, reddit_home, reddit_post, facebook, live-room, live_room, livestream, x-app, x_app, twitter, wechat-moments, wechat_moments, moments, pyq, contacts-app, phone-contacts, contacts_app, phone_contacts, cp_image_gen, cp_avatar_gen';

function hideWeiboMarkupInElement(mesRoot) {
  if (!mesRoot || typeof mesRoot.querySelector !== 'function') return;
  const mesText = mesRoot.classList?.contains('mes_text')
    ? mesRoot
    : mesRoot.querySelector('.mes_text');
  if (!mesText) return;

  // 1. Hide custom protocol elements if rendered directly.
  for (const el of mesText.querySelectorAll(CUSTOM_PROTOCOL_SELECTOR)) {
    if (el.style.display !== 'none') el.style.display = 'none';
  }

  // Fast short-circuit for normal main-story streaming paragraphs without protocol markers.
  const quickText = mesText.textContent || '';
  if (
    !quickText.includes('<') &&
    !/```weibo\b|CYBER_PHONE_/i.test(quickText) &&
    !mesText.querySelector('pre')
  ) {
    return;
  }

  // 2. Hide fenced ```weibo-json``` or protocol code blocks if rendered as <pre>/<code>.
  const codeBlocks = mesText.querySelectorAll('pre');
  for (const pre of codeBlocks) {
    const code = pre.querySelector('code');
    const cls = code?.className || '';
    const txt = pre.textContent || '';
    if (
      /\blanguage-weibo-json\b/i.test(cls)
      || hasWeiboBlockMarkup(txt)
      || hasIMessageBlockMarkup(txt)
      || hasRedditBlockMarkup(txt)
      || hasFacebookBlockMarkup(txt)
      || hasLiveBlockMarkup(txt)
      || hasXBlockMarkup(txt)
      || hasWeChatBlockMarkup(txt)
      || hasContactsBlockMarkup(txt)
      || /<(?:cp_image_gen|cp_avatar_gen)\b/i.test(txt)
    ) {
      pre.style.display = 'none';
    }
  }

  // 3. Visually strip marker text in text nodes (complete or half-streamed).
  const doc = mesText.ownerDocument;
  const NodeFilterRef = doc?.defaultView?.NodeFilter || globalThis.NodeFilter;
  if (!doc || typeof doc.createTreeWalker !== 'function' || !NodeFilterRef) return;

  let hidingTailKind = null;
  const walker = doc.createTreeWalker(mesText, NodeFilterRef.SHOW_TEXT);
  const textNodes = [];
  let current = walker.nextNode();
  while (current) {
    textNodes.push(current);
    current = walker.nextNode();
  }

  for (const node of textNodes) {
    let value = node.nodeValue || '';
    if (hidingTailKind) {
      const endRe = hidingTailKind === 'imessage'
        ? /<\/imessage-app>|CYBER_PHONE_IMESSAGE_END\s*-->/i
        : hidingTailKind === 'reddit'
          ? /<\/reddit_home>|<\/reddit_post>/i
          : hidingTailKind === 'facebook'
            ? /<\/facebook>/i
            : hidingTailKind === 'live'
              ? /<\/(?:live[-_]?room|livestream)>/i
              : hidingTailKind === 'x'
                ? /<\/(?:x[-_]?app|twitter)>/i
                : hidingTailKind === 'wechat'
                  ? /<\/(?:wechat[-_]?moments|moments|pyq)>/i
                  : hidingTailKind === 'contacts'
                    ? /<\/(?:contacts[-_]?app|phone[-_]?contacts)>/i
                    : hidingTailKind === 'img_gen'
                      ? /<\/(?:cp_image_gen|cp_avatar_gen)\s*>/i
                      : /<\/weibo(?:-app)?>|CYBER_PHONE_WEIBO_END\s*-->|<\/cyber_phone_weibo>/i;
      const endMatch = value.match(endRe);
      if (endMatch) {
        const endIdx = (endMatch.index ?? 0) + endMatch[0].length;
        value = value.slice(endIdx);
        hidingTailKind = null;
      } else {
        node.nodeValue = '';
        continue;
      }
    }

    const hasWeibo = hasWeiboBlockMarkup(value);
    const hasIMsg = hasIMessageBlockMarkup(value);
    const hasReddit = hasRedditBlockMarkup(value);
    const hasFacebook = hasFacebookBlockMarkup(value);
    const hasLive = hasLiveBlockMarkup(value);
    const hasX = hasXBlockMarkup(value);
    const hasWeChat = hasWeChatBlockMarkup(value);
    const hasContacts = hasContactsBlockMarkup(value);
    const hasImgGen = /<(?:cp_image_gen|cp_avatar_gen)\b/i.test(value);
    if (hasWeibo || hasIMsg || hasReddit || hasFacebook || hasLive || hasX || hasWeChat || hasContacts || hasImgGen) {
      const weiboUnclosed = hasWeibo
        && /<weibo(?:-app)?>|<!--\s*CYBER_PHONE_WEIBO_START\b|<cyber_phone_weibo>|```weibo(?:-json)?\b/i.test(value)
        && !/<\/weibo(?:-app)?>|CYBER_PHONE_WEIBO_END\s*-->|<\/cyber_phone_weibo>|```weibo(?:-json)?[\s\S]*```/i.test(value);
      const imsgUnclosed = hasIMsg
        && /<imessage-app>|<!--\s*CYBER_PHONE_IMESSAGE_START\b/i.test(value)
        && !/<\/imessage-app>|CYBER_PHONE_IMESSAGE_END\s*-->/i.test(value);
      const redditUnclosed = hasReddit
        && /<reddit_home>|<reddit_post>/i.test(value)
        && !/<\/reddit_home>|<\/reddit_post>/i.test(value);
      const fbUnclosed = hasFacebook
        && /<facebook>/i.test(value)
        && !/<\/facebook>/i.test(value);
      const liveUnclosed = hasLive
        && /<(?:live[-_]?room|livestream)\b/i.test(value)
        && !/<\/(?:live[-_]?room|livestream)>/i.test(value);
      const xUnclosed = hasX
        && /<(?:x[-_]?app|twitter)\b/i.test(value)
        && !/<\/(?:x[-_]?app|twitter)>/i.test(value);
      const wechatUnclosed = hasWeChat
        && /<(?:wechat[-_]?moments|moments|pyq)\b/i.test(value)
        && !/<\/(?:wechat[-_]?moments|moments|pyq)>/i.test(value);
      const contactsUnclosed = hasContacts
        && /<(?:contacts[-_]?app|phone[-_]?contacts)\b/i.test(value)
        && !/<\/(?:contacts[-_]?app|phone[-_]?contacts)>/i.test(value);
      const imgGenUnclosed = hasImgGen
        && /<(?:cp_image_gen|cp_avatar_gen)\b/i.test(value)
        && !/<\/(?:cp_image_gen|cp_avatar_gen)\s*>/i.test(value);

      let cleaned = value;
      if (hasWeibo) cleaned = stripWeiboBlockForDisplay(cleaned);
      if (hasIMsg) cleaned = stripIMessageBlockForDisplay(cleaned);
      if (hasReddit) cleaned = stripRedditBlockForDisplay(cleaned);
      if (hasFacebook) cleaned = stripFacebookBlockForDisplay(cleaned);
      if (hasLive) cleaned = stripLiveBlockForDisplay(cleaned);
      if (hasX) cleaned = stripXBlockForDisplay(cleaned);
      if (hasWeChat) cleaned = stripWeChatBlockForDisplay(cleaned);
      if (hasContacts) cleaned = stripContactsBlockForDisplay(cleaned);
      if (hasImgGen) {
        cleaned = cleaned
          .replace(/<(?:cp_image_gen|cp_avatar_gen)\b[^>]*>[\s\S]*?<\/(?:cp_image_gen|cp_avatar_gen)\s*>/gi, '')
          .replace(/<(?:cp_image_gen|cp_avatar_gen)\b[^>]*>[\s\S]*$/gi, '');
      }
      node.nodeValue = cleaned;

      if (imgGenUnclosed) hidingTailKind = 'img_gen';
      else if (contactsUnclosed) hidingTailKind = 'contacts';
      else if (wechatUnclosed) hidingTailKind = 'wechat';
      else if (xUnclosed) hidingTailKind = 'x';
      else if (liveUnclosed) hidingTailKind = 'live';
      else if (fbUnclosed) hidingTailKind = 'facebook';
      else if (redditUnclosed) hidingTailKind = 'reddit';
      else if (imsgUnclosed) hidingTailKind = 'imessage';
      else if (weiboUnclosed) hidingTailKind = 'weibo';
    } else if (value !== node.nodeValue) {
      node.nodeValue = value;
    }
  }
}

function hideAllVisibleWeiboMarkup() {
  const doc = globalThis.document;
  if (!doc) return;
  const nodes = doc.querySelectorAll('#chat .mes');
  for (const mes of nodes) {
    hideWeiboMarkupInElement(mes);
  }
}

function processChatMessageAt(messageIndex) {
  const context = getHostContext();
  if (!context || !Array.isArray(context.chat) || context.chat.length === 0) return;

  const charKey = getCharacterKey(context);
  if (!isEnabledForCharacter(runtimeState.prefs, charKey)) return;

  const idx = typeof messageIndex === 'number' && messageIndex >= 0 && messageIndex < context.chat.length
    ? messageIndex
    : context.chat.length - 1;

  const msg = context.chat[idx];
  if (!msg || msg.is_user || typeof msg.mes !== 'string') return;

  const swipeId = msg.swipe_id ?? 0;
  const chatKey = getChatKey(context);
  const userName = getUserName(context);
  let stateChanged = false;
  let islandToast = null;

  // 1. Parse Weibo payload if present
  const extractedWeibo = extractWeiboPayload(msg.mes);
  if (extractedWeibo.found) {
    if (!extractedWeibo.ok) {
      runtimeState.chatState.apps.weibo.lastError = extractedWeibo.error || '微博同步块格式异常';
      stateChanged = true;
    } else {
      const fingerprint = `weibo:${chatKey}:${idx}:${swipeId}:${stableFingerprintHash(JSON.stringify(extractedWeibo.data))}`;
      const result = mergeWeiboUpdate(runtimeState.chatState, extractedWeibo.data, fingerprint, {
        isOpen: runtimeState.isOpen && runtimeState.activeScreen === 'weibo',
      });
      if (result.applied) {
        runtimeState.chatState = result.state;
        stateChanged = true;
        if (result.addedPosts > 0) {
          islandToast = { text: `内娱微博有 ${result.addedPosts} 条新动态`, kind: 'info' };
        } else if (result.addedComments > 0) {
          islandToast = { text: `微博收到 ${result.addedComments} 条新评论`, kind: 'info' };
        } else if (result.addedContacts > 0) {
          islandToast = { text: `微博人脉已更新 (+${result.addedContacts})`, kind: 'info' };
        } else if (result.profileInitialized) {
          islandToast = { text: '已按人设自动初始化你的微博大号', kind: 'success' };
        } else if (extractedWeibo.data.hotSearches?.length > 0) {
          islandToast = { text: '微博热搜榜已更新', kind: 'info' };
        }
      }
    }
  }

  // 2. Parse <imessage-app> payload if present
  const extractedIMsg = extractIMessagePayload(msg.mes, { userName });
  if (extractedIMsg.found) {
    if (!extractedIMsg.ok) {
      runtimeState.chatState.apps.imessage.lastError = extractedIMsg.error || 'iMessage 同步块格式异常';
      stateChanged = true;
    } else {
      const fingerprint = `imsg:${chatKey}:${idx}:${swipeId}:${stableFingerprintHash(JSON.stringify(extractedIMsg.blocks))}`;
      const imResult = mergeIMessageUpdate(runtimeState.chatState, extractedIMsg.blocks, fingerprint, {
        isOpen: runtimeState.isOpen,
        activeScreen: runtimeState.activeScreen,
        maxStoredMessages: runtimeState.prefs.imessageConfig?.maxStoredMessages,
      });
      if (imResult.applied) {
        runtimeState.chatState = imResult.state;
        stateChanged = true;
        if (imResult.addedMessages > 0) {
          const contactLabel = extractedIMsg.data?.contact ? `${extractedIMsg.data.contact} 发来新 iMessage` : `收到 ${imResult.addedMessages} 条新 iMessage`;
          islandToast = { text: contactLabel, kind: 'info' };
        } else if (imResult.updatedContacts > 0 && !islandToast) {
          islandToast = { text: 'iMessage 会话列表已更新', kind: 'info' };
        }
      }
    }
  }

  // 3. Parse <reddit_home> / <reddit_post> payload if present
  const forumState = runtimeState.chatState.apps.forum;
  const extractedReddit = extractRedditPayload(msg.mes, {
    cachedPosts: forumState.posts,
    targetPostId: forumState.activePostId,
  });
  if (extractedReddit.found) {
    if (!extractedReddit.ok) {
      runtimeState.chatState.apps.forum.lastError = extractedReddit.error || 'Reddit 协议块格式异常';
      stateChanged = true;
    } else {
      const fingerprint = `reddit:${chatKey}:${idx}:${swipeId}:${stableFingerprintHash(JSON.stringify({ homes: extractedReddit.homes, posts: extractedReddit.posts }))}`;
      const rdResult = mergeRedditUpdate(runtimeState.chatState, extractedReddit, fingerprint, {
        targetPostId: forumState.activePostId,
        isOpen: runtimeState.isOpen,
        activeScreen: runtimeState.activeScreen,
        selectDetailPost: extractedReddit.posts.length > 0 && runtimeState.activeScreen === 'forum',
      });
      if (rdResult.applied) {
        runtimeState.chatState = rdResult.state;
        stateChanged = true;
        if (rdResult.updatedDetailPosts > 0) {
          islandToast = { text: 'Reddit 帖子与楼中楼已更新', kind: 'info' };
        } else if (rdResult.addedPosts > 0) {
          islandToast = { text: `Reddit 新增 ${rdResult.addedPosts} 条热帖`, kind: 'info' };
        }
      }
    }
  }

  // 4. Parse <facebook> payload if present
  const extractedFb = extractFacebookPayload(msg.mes);
  if (extractedFb.found) {
    if (!extractedFb.ok) {
      runtimeState.chatState.apps.facebook.lastError = extractedFb.error || 'Facebook 协议块格式异常';
      stateChanged = true;
    } else {
      const fbHash = stableFingerprintHash(JSON.stringify({ blocks: extractedFb.blocks, legacy: extractedFb.legacy }));
      const fingerprint = `fb:${chatKey}:${idx}:${swipeId}:${fbHash}`;
      const fbResult = mergeFacebookUpdate(runtimeState.chatState, extractedFb, fingerprint, {
        viewerName: userName,
        strict: false,
      });
      if (fbResult.applied) {
        runtimeState.chatState = fbResult.state;
        stateChanged = true;
        if (fbResult.addedPosts.length > 0) {
          islandToast = { text: `Facebook 有 ${fbResult.addedPosts.length} 条新动态`, kind: 'info' };
        } else if (fbResult.addedComments.length > 0) {
          islandToast = { text: `Facebook 收到 ${fbResult.addedComments.length} 条新评论`, kind: 'info' };
        } else if (fbResult.addedNotifications.length > 0) {
          islandToast = { text: `Facebook 有 ${fbResult.addedNotifications.length} 条新通知`, kind: 'info' };
        }
      }
    }
  }

  // 5. Parse <live-room> / <live_room> / <livestream> payload if present
  const extractedLive = extractLivePayload(msg.mes);
  if (extractedLive.found) {
    if (!extractedLive.ok) {
      runtimeState.chatState.apps.live.lastError = extractedLive.error || '直播间协议块格式异常';
      stateChanged = true;
    } else {
      const liveHash = stableFingerprintHash(JSON.stringify(extractedLive.items));
      const fingerprint = `live:${chatKey}:${idx}:${swipeId}:${liveHash}`;
      const liveResult = mergeLiveUpdate(runtimeState.chatState, extractedLive, fingerprint, {
        charName: getCharName(context),
        userName,
        isOpen: runtimeState.isOpen,
        activeScreen: runtimeState.activeScreen,
      });
      if (liveResult.applied) {
        runtimeState.chatState = liveResult.state;
        stateChanged = true;
        if (liveResult.addedGifts > 0) {
          islandToast = { text: `直播间收到 ${liveResult.addedGifts} 份新礼物`, kind: 'info' };
        } else if (liveResult.addedScenes > 0) {
          islandToast = { text: '小剧场直播间画面已更新', kind: 'info' };
        }
      }
    }
  }

  // 6. Parse <x-app> / <x_app> / <twitter> payload if present
  const extractedX = extractXPayload(msg.mes);
  if (extractedX.found) {
    if (!extractedX.ok) {
      runtimeState.chatState.apps.x.lastError = extractedX.error || 'X 协议块格式异常';
      stateChanged = true;
    } else {
      const xHash = stableFingerprintHash(JSON.stringify(extractedX.items));
      const fingerprint = `x:${chatKey}:${idx}:${swipeId}:${xHash}`;
      const xResult = mergeXUpdate(runtimeState.chatState, extractedX, fingerprint, { userName });
      if (xResult.applied) {
        runtimeState.chatState = xResult.state;
        stateChanged = true;
        if (xResult.addedNotifications > 0) {
          islandToast = { text: `X 收到 ${xResult.addedNotifications} 条新通知`, kind: 'info' };
        } else if (xResult.addedPosts > 0) {
          islandToast = { text: `X 时间线新增 ${xResult.addedPosts} 条推文`, kind: 'info' };
        } else if (xResult.addedReplies > 0) {
          islandToast = { text: `X 推文收到 ${xResult.addedReplies} 条新回复`, kind: 'info' };
        }
      }
    }
  }

  // 7. Parse <wechat-moments> / <moments> / <pyq> payload if present
  const extractedWeChat = extractWeChatPayload(msg.mes);
  if (extractedWeChat.found) {
    if (!extractedWeChat.ok) {
      runtimeState.chatState.apps.wechat.lastError = extractedWeChat.error || '微信朋友圈协议块格式异常';
      stateChanged = true;
    } else {
      const wxHash = stableFingerprintHash(JSON.stringify(extractedWeChat.items));
      const fingerprint = `wx:${chatKey}:${idx}:${swipeId}:${wxHash}`;
      const wxResult = mergeWeChatUpdate(runtimeState.chatState, extractedWeChat, fingerprint, {
        charName: getCharName(context),
        userName,
        isOpen: runtimeState.isOpen,
        activeScreen: runtimeState.activeScreen,
      });
      if (wxResult.applied) {
        runtimeState.chatState = wxResult.state;
        stateChanged = true;
        if (wxResult.addedMoments > 0) {
          islandToast = { text: `朋友圈新增 ${wxResult.addedMoments} 条新动态`, kind: 'info' };
        } else if (wxResult.addedComments > 0) {
          islandToast = { text: `朋友圈收到 ${wxResult.addedComments} 条新评论`, kind: 'info' };
        }
      }
    }
  }

  // 8. Parse <contacts-app> / <phone-contacts> payload if present (respecting autoSyncFromStory)
  if (runtimeState.chatState.apps.contacts?.autoSyncFromStory !== false) {
    const extractedContacts = extractContactsPayload(msg.mes);
    if (extractedContacts.found) {
      if (!extractedContacts.ok) {
        runtimeState.chatState.apps.contacts.lastError = extractedContacts.error || '通讯录协议块格式异常';
        stateChanged = true;
      } else {
        const ctHash = stableFingerprintHash(JSON.stringify(extractedContacts.contacts || []));
        const fingerprint = `ct:${chatKey}:${idx}:${swipeId}:${ctHash}`;
        const ctResult = mergeContactsUpdate(runtimeState.chatState, extractedContacts, fingerprint, {
          userName,
          isOpen: runtimeState.isOpen,
          activeScreen: runtimeState.activeScreen,
          respectAutoSync: true,
        });
        if (ctResult.applied) {
          runtimeState.chatState = ctResult.state;
          stateChanged = true;
          if (ctResult.addedCount > 0) {
            islandToast = { text: `通讯录自动收录 ${ctResult.addedCount} 位新联系人`, kind: 'info' };
          }
        }
      }
    }
  }

  if (!stateChanged) return;

  saveChatState(context, runtimeState.chatState);
  syncExtensionPrompt();
  renderAll();
  if (islandToast) {
    notifyIsland(islandToast.text, islandToast.kind);
  }
}

async function runSilentWeiboUpdate({
  topicTag = '',
  feedScope = 'square',
  playerAction = null,
  label = '正在刷热搜广场…',
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  if (runtimeState.isGenerating) {
    notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }

  const genEpoch = acquireGenerationLock(label);
  runtimeState.chatState.apps.weibo.lastError = null;
  renderAll();

  try {
    const wbStateNow = runtimeState.chatState.apps.weibo || {};
    const wbTargetPost = playerAction?.postId
      ? (wbStateNow.posts || []).find((p) => p && p.id === playerAction.postId) || null
      : null;
    const wbFocusText = [
      topicTag,
      playerAction?.content,
      playerAction?.replyToAuthor,
      playerAction?.replyToContent,
      playerAction?.contactName,
      wbTargetPost?.authorName,
      wbTargetPost?.authorHandle,
      wbTargetPost?.content,
    ].filter(Boolean).join('\n');
    const wbActiveMode = (playerAction?.accountMode || wbStateNow.activeAccount) === 'alt' ? 'alt' : 'main';
    const ctxPack = await prepareAppPromptContext('weibo', context, {
      extraActionText: wbFocusText,
      activeAccountMode: wbActiveMode,
      isInteractiveAction: Boolean(playerAction && (playerAction.type === 'post' || playerAction.type === 'comment')),
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    const baseOrderedPrompts = buildStandaloneSquarePrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      weiboState: runtimeState.chatState.apps.weibo,
      topicTag,
      feedScope,
      playerAction,
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'weibo',
      label: label,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'weibo'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'weibo'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    const extracted = extractWeiboPayload(rawText);
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的微博数据块，请重试或检查刷帖模型设置。';
      runtimeState.chatState.apps.weibo.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('刷帖解析失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const merged = mergeWeiboUpdate(runtimeState.chatState, extracted.data, fingerprint, {
      isOpen: runtimeState.isOpen && runtimeState.activeScreen === 'weibo',
      fallbackToLatestPost: Boolean(playerAction?.type === 'comment'),
      defaultContactAccountMode: playerAction?.accountMode || runtimeState.chatState.apps.weibo.activeAccount,
      autoFollowOnFollowingScope: feedScope === 'following',
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();

    const okMsg = playerAction?.type === 'sync_contacts' && merged.addedContacts > 0
      ? `已同步 ${merged.addedContacts} 位微博人脉`
      : merged.addedPosts > 0
        ? `${feedScope === 'following' ? '关注流' : '广场'}已刷新，新增 ${merged.addedPosts} 条动态`
        : merged.addedComments > 0
          ? `已收到 ${merged.addedComments} 条网友评论`
          : merged.addedContacts > 0
            ? `已同步 ${merged.addedContacts} 位微博人脉`
            : '微博热搜与舆论已刷新';
    setStatusBanner(okMsg, 'success', 3500);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.weibo.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('后台刷帖出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

function buildIsolatedIMessageSnapshotContext(
  context,
  {
    contactId = '',
    contactName = '',
    playerParts = [],
    enableVisionAnnotations = false,
    forProfileGen = false,
    revisionPrompt = '',
    includePreviousProfile = true,
    summaryFocus = '',
    fullResummarize = false,
    excludePendingForChat = false,
  } = {}
) {
  const imState = runtimeState.chatState.apps.imessage || {};
  const charName = getCharName(context);
  const userName = getUserName(context);
  const imCfg = sanitizeIMessageConfig(runtimeState.prefs.imessageConfig);
  const targetContact = findIMessageContact(imState, {
    contactId: contactId || imState.activeContactId || '',
    contactName: contactName || imState.activeContact || charName,
  });
  const resolvedName = targetContact?.name || String(contactName || imState.activeContact || charName).trim() || charName;
  const dirItems = Array.isArray(runtimeState.chatState.apps.contacts?.items)
    ? runtimeState.chatState.apps.contacts.items
    : [];
  const isGroup = Boolean(
    targetContact?.isGroup
    || (Array.isArray(targetContact?.members) && targetContact.members.length >= 2)
  );
  const groupMembers = isGroup
    ? (Array.isArray(targetContact?.members) ? targetContact.members.filter(Boolean) : [])
    : [];

  let matchedDir = null;
  let directoryCardText = '';
  if (isGroup) {
    const memberCards = [];
    for (const mName of groupMembers) {
      const mLower = String(mName).trim().toLowerCase();
      const dHit = dirItems.find((it) => it && String(it.name || '').trim().toLowerCase() === mLower);
      if (dHit) {
        const cardTxt = formatIMessageDirectoryCard(dHit);
        if (cardTxt) memberCards.push(`--- 群成员：${mName} ---\n${cardTxt}`);
      }
    }
    directoryCardText = memberCards.join('\n\n');
  } else {
    matchedDir = dirItems.find(
      (it) => it && (
        (targetContact?.directoryContactId && it.id === targetContact.directoryContactId)
        || String(it.name || '').trim().toLowerCase() === resolvedName.toLowerCase()
      )
    ) || null;
    directoryCardText = formatIMessageDirectoryCard(matchedDir);
  }

  const allMsgs = Array.isArray(targetContact?.messages) ? targetContact.messages : [];
  const chatSliceMsgs = excludePendingForChat ? allMsgs.filter((m) => m && !m.pending) : allMsgs;
  const visionPlan = enableVisionAnnotations
    ? planIMessageVisionAttachments({ contactRecord: targetContact, playerParts })
    : null;
  const unsummarizedInfo = getIMessageUnsummarizedMessages(targetContact, { fullResummarize });
  const rawPrevProfile = String(targetContact?.profile?.content || '').trim();

  let compiledProfileText = '';
  if (forProfileGen) {
    compiledProfileText = includePreviousProfile ? rawPrevProfile : '';
  } else if (isGroup) {
    const chunks = [
      `【当前为多人 iMessage 群聊：「${resolvedName}」｜群内全部 NPC 成员：${groupMembers.join('、')}（外加手机主人 ${userName}）】`,
      '（群聊发言铁律：首行写 [页面|聊天|' + resolvedName + ']，下方每条 [iMessage|具体成员真名：内容] 的发送者必须写上述群成员真名，严禁用群名当发送者，且仅注入群成员公开声纹设定，绝不跨窗泄露单聊隐私！）',
    ];
    if (rawPrevProfile) {
      chunks.push(`【本群定位与群内氛围设定】\n${rawPrevProfile}`);
    }
    const allImConvs = Array.isArray(imState.contacts) ? imState.contacts : [];
    for (const mName of groupMembers) {
      const mLower = String(mName).trim().toLowerCase();
      const singleConv = allImConvs.find((c) => c && !c.isGroup && (
        String(c.name || '').trim().toLowerCase() === mLower
        || (Array.isArray(c.aliases) && c.aliases.some((a) => String(a || '').trim().toLowerCase() === mLower))
      ));
      const pTxt = String(singleConv?.profile?.content || '').trim();
      if (pTxt) {
        chunks.push(`【群成员「${mName}」线上打字声纹档案参考】\n${pTxt.slice(0, 1800)}`);
      }
    }
    compiledProfileText = chunks.join('\n\n');
  } else {
    compiledProfileText = formatIMessageContactProfileForPrompt(targetContact?.profile, resolvedName);
  }

  const imessageContext = {
    contactId: targetContact?.id || contactId || '',
    contactName: resolvedName,
    isGroup,
    groupMembers,
    groupMembersText: isGroup && groupMembers.length > 0
      ? `${groupMembers.join('、')}（外加手机主人 ${userName}）`
      : '',
    directoryCardText,
    profileText: compiledProfileText,
    profileRevisionText: String(revisionPrompt || '').trim(),
    memoryFullText: formatIMessageContactMemoryForPrompt(targetContact?.memory, resolvedName),
    relationshipText: formatIMessageRelationshipForPrompt(targetContact?.memory),
    openMattersText: formatIMessageOpenMattersForPrompt(targetContact?.memory),
    longTermMemoryText: formatIMessageLongTermMemoryForPrompt(targetContact?.memory),
    recentMessagesText: formatIMessageMessagesSlice(chatSliceMsgs, {
      userName,
      contactName: resolvedName,
      limit: imCfg.contextMessageCount,
      isGroup,
      visionPlan,
    }),
    getRecentMessages: (overrideLimit) => formatIMessageMessagesSlice(chatSliceMsgs, {
      userName,
      contactName: resolvedName,
      limit: overrideLimit || imCfg.contextMessageCount,
      isGroup,
      visionPlan,
    }),
    unsummarizedMessagesText: formatIMessageMessagesSlice(unsummarizedInfo.unsummarizedMessages, {
      userName,
      contactName: resolvedName,
      limit: 300,
      isGroup,
    }),
    summaryFocusText: String(summaryFocus || '').trim(),
  };

  return {
    targetContact,
    matchedDir,
    resolvedName,
    isGroup,
    groupMembers,
    directoryCardText,
    unsummarizedInfo,
    imCfg,
    imessageContext,
  };
}

function resolveSafeBackgroundSampling(presetSampling, context, fallbackDefaults = null, minMaxTokens = 8192) {
  const hostMax = Number(context?.chatCompletionSettings?.openai_max_tokens) || 0;
  const floor = Math.max(minMaxTokens, hostMax);
  if (presetSampling && typeof presetSampling === 'object') {
    const cur = Number(presetSampling.maxTokens ?? presetSampling.max_tokens) || 0;
    return {
      ...presetSampling,
      maxTokens: Math.max(cur, floor),
    };
  }
  if (fallbackDefaults && typeof fallbackDefaults === 'object') {
    const cur = Number(fallbackDefaults.maxTokens ?? fallbackDefaults.max_tokens) || 0;
    return {
      ...fallbackDefaults,
      maxTokens: Math.max(cur, floor),
    };
  }
  if (hostMax >= minMaxTokens) {
    return null;
  }
  return { maxTokens: floor };
}

async function generateIMessageContactProfileInternal({
  context = getHostContext(),
  contactId = '',
  contactName = '',
  revisionPrompt = '',
  includePreviousProfile = true,
} = {}) {
  const startChatKey = getChatKey(context);
  const iso = buildIsolatedIMessageSnapshotContext(context, {
    contactId,
    contactName,
    forProfileGen: true,
    revisionPrompt,
    includePreviousProfile,
    excludePendingForChat: true,
  });

  const ctxPack = await prepareAppPromptContext('imessage_profile', context, {
    includeContactsByDefault: false,
    extraActionText: iso.resolvedName,
    imessageContext: iso.imessageContext,
    imessageContactRecord: iso.targetContact,
    directoryContact: iso.matchedDir,
  });
  if (getChatKey(getHostContext()) !== startChatKey) {
    return { state: runtimeState.chatState, applied: false, abortedByChatSwitch: true };
  }

  const basePrompts = buildStandaloneIMessageProfilePrompt({
    charName: ctxPack.charName,
    userName: ctxPack.userName,
    contactName: iso.resolvedName,
    directoryCardText: iso.directoryCardText,
    previousProfileText: iso.imessageContext.profileText,
    revisionPrompt: iso.imessageContext.profileRevisionText,
    recentChatText: iso.imessageContext.recentMessagesText,
    suppressDirectoryInBase: Boolean(ctxPack.slotInfo.usesImDirectoryCardSlot),
    suppressPreviousInBase: Boolean(ctxPack.slotInfo.usesImContactProfileSlot),
    suppressRevisionInBase: Boolean(ctxPack.slotInfo.usesImProfileRevisionSlot),
    suppressRecentInBase: Boolean(ctxPack.slotInfo.usesImRecentMessagesSlot),
  });

  const presetApplied = ctxPack.finalizePrompts(basePrompts);
  recordPromptTrace({
    appId: 'imessage_profile',
    label: runtimeState.generatingLabel || `生成 ${iso.resolvedName} 线上人物档案`,
    routeSummary: describePresetApiConfig(runtimeState.prefs, 'imessage_profile'),
    orderedPrompts: presetApplied.orderedPrompts,
  });

  const sampling = resolveSafeBackgroundSampling(
    presetApplied.sampling,
    context,
    { temperature: 0.65, topP: 0.92, maxTokens: 8192 },
    8192
  );

  const rawText = await runBackgroundGeneration({
    orderedPrompts: presetApplied.orderedPrompts,
    apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'imessage_profile'),
    sampling,
    context,
    tavernHelper: globalThis.TavernHelper,
  });

  if (getChatKey(getHostContext()) !== startChatKey) {
    return { state: runtimeState.chatState, applied: false, abortedByChatSwitch: true };
  }

  const extracted = extractIMessageContactProfilePayload(rawText);
  if (!extracted.ok || !extracted.content) {
    throw new Error(extracted.error || '未能从模型回复中提取有效的线上人物档案');
  }

  const saved = saveIMessageContactProfile(runtimeState.chatState, {
    contactId: iso.targetContact?.id || contactId,
    contactName: iso.resolvedName,
    content: extracted.content,
    revisionPrompt,
  });
  runtimeState.chatState = saved.state;
  saveChatState(getHostContext() || context, runtimeState.chatState);
  return saved;
}

async function summarizeIMessageContactMemoryInternal({
  context = getHostContext(),
  contactId = '',
  contactName = '',
  summaryFocus = '',
  fullResummarize = false,
} = {}) {
  const startChatKey = getChatKey(context);
  const iso = buildIsolatedIMessageSnapshotContext(context, {
    contactId,
    contactName,
    summaryFocus,
    fullResummarize,
    excludePendingForChat: true,
  });

  if (!iso.targetContact) {
    throw new Error('尚未找到该联系人的会话记录');
  }
  if (iso.unsummarizedInfo.unsummarizedMessages.length === 0 && !summaryFocus) {
    return { applied: false, reason: 'no_unsummarized' };
  }

  const memoryScopeId = iso.isGroup ? 'imessage_group_memory' : 'imessage_memory';
  const ctxPack = await prepareAppPromptContext(memoryScopeId, context, {
    includeContactsByDefault: false,
    extraActionText: [iso.resolvedName, ...(iso.isGroup ? iso.groupMembers : [])].filter(Boolean).join('\n'),
    imessageContext: iso.imessageContext,
  });
  if (getChatKey(getHostContext()) !== startChatKey) {
    return { state: runtimeState.chatState, applied: false, abortedByChatSwitch: true };
  }

  const basePrompts = buildStandaloneIMessageMemoryPrompt({
    userName: ctxPack.userName,
    contactName: iso.resolvedName,
    isGroup: iso.isGroup,
    groupMembers: iso.groupMembers,
    unsummarizedText: iso.imessageContext.unsummarizedMessagesText,
    existingMemoryText: fullResummarize ? '' : iso.imessageContext.memoryFullText,
    summaryFocus: iso.imessageContext.summaryFocusText,
    isFullResummarize: fullResummarize,
    suppressExistingInBase: Boolean(ctxPack.slotInfo.usesImContactMemorySlot),
    suppressUnsummarizedInBase: Boolean(ctxPack.slotInfo.usesImUnsummarizedSlot),
    suppressFocusInBase: Boolean(ctxPack.slotInfo.usesImSummaryFocusSlot),
  });

  const presetApplied = ctxPack.finalizePrompts(basePrompts);
  recordPromptTrace({
    appId: memoryScopeId,
    label: runtimeState.generatingLabel || (iso.isGroup ? `总结群聊「${iso.resolvedName}」内部记忆` : `总结 ${iso.resolvedName} 私聊记忆`),
    routeSummary: describePresetApiConfig(runtimeState.prefs, memoryScopeId),
    orderedPrompts: presetApplied.orderedPrompts,
  });

  const sampling = resolveSafeBackgroundSampling(
    presetApplied.sampling,
    context,
    { temperature: 0.35, topP: 0.9, maxTokens: 8192 },
    8192
  );

  const rawText = await runBackgroundGeneration({
    orderedPrompts: presetApplied.orderedPrompts,
    apiConfig: resolvePresetApiConfig(runtimeState.prefs, memoryScopeId),
    sampling,
    context,
    tavernHelper: globalThis.TavernHelper,
  });

  if (getChatKey(getHostContext()) !== startChatKey) {
    return { state: runtimeState.chatState, applied: false, abortedByChatSwitch: true };
  }

  const extracted = extractIMessageMemoryUpdatePayload(rawText);
  if (!extracted.found || !extracted.ok) {
    throw new Error(extracted.error || '未能从模型回复中解析 <imessage_memory_update> 记忆总结块');
  }

  const applied = applyIMessageMemorySummaryUpdate(runtimeState.chatState, {
    contactId: iso.targetContact.id,
    contactName: iso.resolvedName,
    parsedUpdate: extracted.data,
    summarizedThroughMsgId: iso.unsummarizedInfo.lastMsgId,
    summarizedCount: iso.unsummarizedInfo.committedMessages.length,
    replaceAll: fullResummarize,
  });
  runtimeState.chatState = applied.state;
  saveChatState(getHostContext() || context, runtimeState.chatState);
  return applied;
}

async function runSilentIMessageUpdate({
  contactId = '',
  contactName = '',
  playerParts = [],
  isFaceTime = false,
  label = '正在等待对方回复…',
  preAcquiredGenEpoch = null,
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  let genEpoch = preAcquiredGenEpoch;
  if (genEpoch === null) {
    if (runtimeState.isGenerating || pendingChatChange) {
      notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
      return;
    }
    genEpoch = acquireGenerationLock(label);
  } else {
    if (runtimeState.genEpoch !== genEpoch) return;
    runtimeState.generatingLabel = label;
  }
  runtimeState.chatState.apps.imessage.lastError = null;
  renderAll();

  try {
    const preIso = buildIsolatedIMessageSnapshotContext(context, {
      contactId,
      contactName,
      playerParts,
      enableVisionAnnotations: true,
      excludePendingForChat: playerParts.length > 0,
    });

    // 首次实际一对一私聊通讯时自动生成该联系人的《线上人物档案》（群聊自动聚合各成员既有档案，不阻断群聊发信）
    if (
      !preIso.isGroup
      && preIso.imCfg.autoGenerateProfileOnFirstChat !== false
      && !String(preIso.targetContact?.profile?.content || '').trim()
    ) {
      runtimeState.generatingLabel = `首次私聊：正在为 ${preIso.resolvedName} 建立线上人物档案…`;
      renderAll();
      try {
        await generateIMessageContactProfileInternal({
          context,
          contactId: preIso.targetContact?.id || contactId,
          contactName: preIso.resolvedName,
          includePreviousProfile: false,
        });
      } catch {
        // Non-fatal: continue sending the chat message even if background profile init fails
      }
      if (getChatKey(getHostContext()) !== startChatKey) return;
      runtimeState.generatingLabel = label;
      renderAll();
    }

    const iso = buildIsolatedIMessageSnapshotContext(context, {
      contactId: preIso.targetContact?.id || contactId,
      contactName: preIso.resolvedName,
      playerParts,
      enableVisionAnnotations: true,
      excludePendingForChat: playerParts.length > 0,
    });

    const ctxPack = await prepareAppPromptContext('imessage', context, {
      includeContactsByDefault: false,
      extraActionText: [
        iso.resolvedName,
        ...(iso.isGroup ? iso.groupMembers : []),
        ...(Array.isArray(playerParts)
          ? playerParts.map((p) => {
              if (typeof p === 'string') return p;
              const q = p?.quote ? `${p.quote.sender || ''} ${p.quote.text || ''}` : '';
              return `${q} ${p?.text || ''}`.trim();
            })
          : []),
      ].filter(Boolean).join('\n'),
      imessageContext: iso.imessageContext,
      imessageContactRecord: iso.targetContact,
      directoryContact: iso.matchedDir,
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    // 严格只传入当前联系人的隔离数据，绝不传整个 imessageState 或其他联系人摘要
    const baseOrderedPrompts = buildStandaloneIMessagePrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      contactRecord: iso.targetContact,
      contactId: iso.targetContact?.id || contactId,
      contactName: iso.resolvedName,
      directoryCardText: iso.directoryCardText,
      playerParts,
      isFaceTime,
      contextMessageCount: iso.imCfg.contextMessageCount,
      suppressProfileInBase: Boolean(ctxPack.slotInfo.usesImContactProfileSlot),
      suppressMemoryInBase: Boolean(ctxPack.slotInfo.usesImContactMemorySlot),
      suppressRecentInBase: Boolean(ctxPack.slotInfo.usesImRecentMessagesSlot),
      suppressDirectoryInBase: Boolean(ctxPack.slotInfo.usesImDirectoryCardSlot),
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'imessage',
      label: label,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'imessage'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'imessage'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      onVisionFallback: ({ reason, failedCount = 0, loadedCount = 0 } = {}) => {
        notifyIsland(
          reason === 'no_tavern_helper'
            ? '未启用酒馆助手，图片已自动降级按文字描述发送'
            : reason === 'image_load_failed'
              ? '图片读取失败，已自动降级按文字描述发送'
              : reason === 'partial_image_load_failed'
                ? `有 ${failedCount} 张图片读取失败已跳过，已附其余 ${loadedCount} 张图并重排编号`
                : '当前刷帖模型不支持直接识图，已自动降级按文字描述发送',
          'info'
        );
      },
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    const extracted = extractIMessagePayload(rawText, { userName });
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的 <imessage-app> 数据块，请重试或检查刷帖模型设置。';
      runtimeState.chatState.apps.imessage.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('iMessage 解析失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg_imsg:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const prevImState = runtimeState.chatState;
    const merged = mergeIMessageUpdate(prevImState, extracted.blocks, fingerprint, {
      isOpen: runtimeState.isOpen,
      activeScreen: runtimeState.activeScreen,
      commitPending: true,
      targetContactId: iso.targetContact?.id || contactId,
      maxStoredMessages: iso.imCfg.maxStoredMessages,
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();

    // 检查是否达到自动增量总结阈值
    const afterContact = findIMessageContact(runtimeState.chatState.apps.imessage, {
      contactId: iso.targetContact?.id || contactId,
      contactName: iso.resolvedName,
    });
    if (afterContact && iso.imCfg.autoSummaryEnabled !== false) {
      const unsummarized = getIMessageUnsummarizedMessages(afterContact);
      if (unsummarized.unsummarizedMessages.length >= iso.imCfg.autoSummaryThreshold) {
        runtimeState.generatingLabel = afterContact.isGroup
          ? `正在自动总结群聊「${afterContact.name}」的内部记忆…`
          : `正在自动总结与 ${afterContact.name} 的私聊记忆…`;
        renderAll();
        try {
          await summarizeIMessageContactMemoryInternal({
            context,
            contactId: afterContact.id,
            contactName: afterContact.name,
            fullResummarize: false,
          });
        } catch {
          // Non-fatal: keep new chat messages intact even if auto-summary fails
        }
        if (getChatKey(getHostContext()) !== startChatKey) return;
      }
    }

    const okMsg = merged.addedMessages > 0
      ? `收到 ${iso.resolvedName || '对方'} 的新回复`
      : 'iMessage 已刷新';
    setStatusBanner(okMsg, 'success', 3000);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.imessage.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('iMessage 后台生成出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

async function runSilentRedditUpdate({
  action = { type: 'refresh_home' },
  label = '正在刷新 Reddit…',
  selectDetailPost = false,
} = {}) {
  const context = getHostContext();
  if (runtimeState.isGenerating) {
    notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }

  const startChatKey = getChatKey(context);
  const genEpoch = acquireGenerationLock(label);
  runtimeState.chatState.apps.forum.lastError = null;
  renderAll();

  try {
    const rdParentBody = action?.parentCommentId && Array.isArray(action?.post?.comments)
      ? action.post.comments.find((c) => c && c.id === action.parentCommentId)?.body || ''
      : '';
    const rdFocusText = [
      action?.query,
      action?.title,
      action?.body,
      action?.content,
      action?.replyContent,
      action?.targetAuthor,
      rdParentBody,
      action?.post?.title,
      action?.post?.body,
    ].filter(Boolean).join('\n');
    const ctxPack = await prepareAppPromptContext('forum', context, {
      extraActionText: rdFocusText,
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    const baseOrderedPrompts = buildStandaloneRedditPrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      forumState: runtimeState.chatState.apps.forum,
      action,
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'forum',
      label: label,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'forum'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'forum'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    const targetPostId = String(action?.postId || action?.post?.id || '').trim();
    const bindToTargetPost = Boolean(
      targetPostId && (action?.type === 'reply' || action?.type === 'create_post' || action?.type === 'open_post')
    );
    const forumState = runtimeState.chatState.apps.forum;
    if (
      bindToTargetPost
      && targetPostId
      && (
        (Array.isArray(forumState.deletedPostIds) && forumState.deletedPostIds.includes(targetPostId))
        || !forumState.posts.some((p) => p && p.id === targetPostId)
      )
    ) {
      return;
    }
    const extracted = extractRedditPayload(rawText, {
      cachedPosts: forumState.posts,
      targetPostId: targetPostId || forumState.activePostId,
      bindToTargetPost,
    });
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的 <reddit_home> / <reddit_post> 数据块，请重试或检查刷帖模型设置。';
      runtimeState.chatState.apps.forum.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('论坛解析失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg_rd:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const merged = mergeRedditUpdate(runtimeState.chatState, extracted, fingerprint, {
      isOpen: runtimeState.isOpen,
      activeScreen: runtimeState.activeScreen,
      selectDetailPost,
      targetPostId,
      bindToTargetPost,
      ensureJoinedOnFollowing: action?.type === 'refresh_home' && action?.tab === 'following',
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();

    const okMsg = merged.updatedDetailPosts > 0
      ? '帖子详情与楼中楼已更新'
      : merged.addedPosts > 0
        ? `Reddit 已刷新，新增 ${merged.addedPosts} 条热帖`
        : 'Reddit 已刷新';
    setStatusBanner(okMsg, 'success', 3500);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.forum.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('论坛后台生成出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

async function runSilentFacebookUpdate({
  request = { kind: 'refresh' },
  label = '正在刷新 Facebook…',
  preAcquiredGenEpoch = null,
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  let genEpoch = preAcquiredGenEpoch;
  if (genEpoch === null) {
    if (runtimeState.isGenerating || pendingChatChange) {
      notifyIsland('上一轮后台请求或保存仍在进行中，请稍候', 'info');
      return;
    }
    genEpoch = acquireGenerationLock(label);
  } else {
    if (runtimeState.genEpoch !== genEpoch) return;
    runtimeState.generatingLabel = label;
  }
  runtimeState.chatState.apps.facebook.lastError = null;
  renderAll();

  try {
    const fbNow = runtimeState.chatState.apps.facebook || {};
    const fbTargetPost = request?.postId ? (fbNow.posts || []).find((p) => p && p.id === request.postId) || null : null;
    const fbTargetOwner = fbTargetPost
      ? (fbNow.people || []).find((o) => o && o.id === fbTargetPost.author) || null
      : null;
    const fbFocusText = [
      request?.searchQuery,
      request?.target,
      request?.text,
      request?.taggedPeople,
      fbTargetOwner?.name,
      fbTargetPost?.text,
    ].filter(Boolean).join('\n');
    const ctxPack = await prepareAppPromptContext('facebook', context, {
      extraActionText: fbFocusText,
      isInteractiveAction: Boolean(request && (request.kind === 'publish' || request.kind === 'comment')),
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    const baseOrderedPrompts = buildStandaloneFacebookPrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      fbState: runtimeState.chatState.apps.facebook,
      request,
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    // Attach real uploaded player photo(s) onto the Facebook action user prompt BEFORE preset finalization
    // (covering immediate `publish`/`comment` AND default `manual_only` `refresh`/`feed`/`post` pending activities).
    if (request && ['publish', 'comment', 'refresh', 'feed', 'post'].includes(request.kind)) {
      const fbVisionUrls = [];
      let fbVisionLabels = [];
      const pushFbVisionUrl = (rawU) => {
        const cleanU = sanitizeGeneratedImageUrl(rawU || '', { maxDataLen: 8000000 });
        if (cleanU && !fbVisionUrls.includes(cleanU) && fbVisionUrls.length < 4) {
          fbVisionUrls.push(cleanU);
        }
      };
      if (request.kind === 'comment') {
        const foundFbComment = (fbTargetPost && request.commentId)
          ? findFacebookComment(fbTargetPost, request.commentId)
          : null;
        pushFbVisionUrl(foundFbComment?.row?.image);
      } else if (request.kind === 'publish') {
        if (request.storyId) {
          const fbStory = (fbNow.stories || []).find((s) => s && s.id === request.storyId) || null;
          pushFbVisionUrl(fbStory?.image?.url);
        } else if (Array.isArray(fbTargetPost?.images)) {
          for (const imgEntry of fbTargetPost.images) {
            pushFbVisionUrl(typeof imgEntry === 'string' ? imgEntry : imgEntry?.url);
          }
        }
      } else {
        const pendingVision = collectPendingFacebookVisionImages(fbNow, {
          targetPostId: request.kind === 'post' ? (request.postId || '') : '',
        });
        for (const u of pendingVision.urls) pushFbVisionUrl(u);
        fbVisionLabels = pendingVision.labels;
      }
      if (fbVisionUrls.length > 0 && Array.isArray(baseOrderedPrompts)) {
        for (let i = baseOrderedPrompts.length - 1; i >= 0; i -= 1) {
          const pm = baseOrderedPrompts[i];
          if (pm && pm.role === 'user') {
            const origContent = String(pm.content || '');
            const visionHint = fbVisionLabels.length > 0
              ? `\n\n（已同步附上待互动的真实上传图片 ×${fbVisionUrls.length}：${fbVisionLabels.join('；')}。请直接观察真实画面细节，让好友在对应动态或评论下自然互动）`
              : `\n\n（已同步附上本条 Facebook ${request.kind === 'comment' ? '评论' : request.storyId ? '快拍' : '动态'}的真实图片 ×${fbVisionUrls.length}，请直接观察画面细节让好友自然互动评论）`;
            baseOrderedPrompts[i] = {
              ...pm,
              content: `${origContent}${visionHint}`,
              image: fbVisionUrls,
              fallbackContent: origContent,
            };
            break;
          }
        }
      }
    }
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'facebook',
      label: label,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'facebook'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'facebook'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      onVisionFallback: ({ reason, failedCount = 0, loadedCount = 0 } = {}) => {
        notifyIsland(
          reason === 'no_tavern_helper'
            ? '未启用酒馆助手，Facebook 图片已按文字描述生成互动'
            : reason === 'image_load_failed'
              ? 'Facebook 图片读取失败，已按文字描述生成互动'
              : reason === 'partial_image_load_failed'
                ? `有 ${failedCount} 张 Facebook 图片读取失败已跳过，已附其余 ${loadedCount} 张图识图`
                : '当前模型不支持识图，Facebook 动态已按文字描述生成互动',
          'info'
        );
      },
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    let extracted = extractFacebookPayload(rawText);
    if ((!extracted.found || !extracted.ok) && typeof rawText === 'string' && rawText.trim()) {
      const cleanedRaw = rawText
        .replace(/<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi, '')
        .replace(/<\/?facebook\b[^>]*>/gi, '')
        .trim();
      if (cleanedRaw) {
        const rescued = extractFacebookPayload(`<facebook>\n${cleanedRaw}\n</facebook>`);
        if (rescued.ok && (!rescued.empty || /<facebook\s*>\s*<\/facebook\s*>/i.test(rawText))) {
          extracted = rescued;
        }
      }
    }
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的 <facebook> 数据块，请重试或检查刷帖模型设置。';
      runtimeState.chatState.apps.facebook.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('Facebook 解析失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg_fb:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const merged = mergeFacebookUpdate(runtimeState.chatState, extracted, fingerprint, {
      viewerName: userName,
      request,
      strict: false,
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();

    const okMsg = merged.addedPosts.length > 0
      ? `Facebook 新增 ${merged.addedPosts.length} 条动态`
      : merged.addedComments.length > 0
        ? `Facebook 收到 ${merged.addedComments.length} 条评论`
        : merged.addedNotifications.length > 0
          ? `Facebook 收到 ${merged.addedNotifications.length} 条通知`
          : 'Facebook 已刷新';
    setStatusBanner(okMsg, 'success', 3500);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.facebook.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('Facebook 后台生成出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

async function generateLiveFrameForCurrentScene({
  roomId = '',
  userDirection = '',
  inlineRawText = '',
  rerollImageOnly = false,
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  const camCfg = sanitizeCameraConfig(runtimeState.prefs.cameraConfig);
  const activeLivePlan = resolveActiveImagePlan(camCfg, 'live');
  const imageStatus = probeImageBackendStatus({ globalObj: globalThis, context });
  runtimeState.imageStatus = imageStatus;

  const lv = runtimeState.chatState.apps?.live || {};
  const targetRoomId = String(roomId || lv.activeRoomId || '').trim();
  const roomObj = targetRoomId
    ? ((Array.isArray(lv.rooms) ? lv.rooms : []).find((r) => r && r.id === targetRoomId) || null)
    : null;
  const streamerName = String(roomObj?.hostName || lv.streamerName || getCharName(context) || '主播').trim();
  const scenesList = (targetRoomId && targetRoomId !== lv.activeRoomId && Array.isArray(roomObj?.scenes))
    ? roomObj.scenes
    : (Array.isArray(lv.scenes) && lv.scenes.length > 0
        ? lv.scenes
        : (Array.isArray(roomObj?.scenes) ? roomObj.scenes : []));
  const latestScene = scenesList.length > 0 ? scenesList[scenesList.length - 1] : null;
  const latestSceneId = latestScene?.id || '';
  const caption = String(latestScene?.text || roomObj?.title || lv.title || '竖屏直播间实时画面').trim();
  const selectedArtistId = camCfg.liveArtistId || camCfg.socialArtistId || 'follow_plugin';

  let genSpec = null;
  let usedCachedSpec = false;

  if (Boolean(rerollImageOnly)) {
    const cachedSpec = findRerollSpecForTarget(runtimeState.chatState, {
      kind: 'social',
      appId: 'live',
      postId: targetRoomId || 'live_room',
      currentUrl:
        targetRoomId && targetRoomId !== lv.activeRoomId
          ? (roomObj?.frameUrl || '')
          : (roomObj?.frameUrl || lv.frameUrl || ''),
    });
    if (cachedSpec) {
      genSpec = {
        ...cachedSpec,
        baseAppearances: [],
      };
      usedCachedSpec = true;
    } else {
      notifyIsland('未找到该直播画面的缓存提示词，已自动为你走预设生成新词并出图', 'info');
    }
  }

  if (!genSpec && typeof inlineRawText === 'string' && inlineRawText.trim()) {
    const inlineParsed = parseImageGenPromptOutput(inlineRawText, {
      defaultTagType: 'image',
      defaultSize: 'portrait',
    });
    if (inlineParsed.ok) {
      genSpec = inlineParsed;
    }
  }

  if (!genSpec) {
    const mediaTaggerContext = buildMediaTaggerContext({
      appId: 'live',
      chatState: runtimeState.chatState,
      context,
      charName: getCharName(context),
      userName: getUserName(context),
      userPersona: getUserPersona(context),
      target: {
        postId: targetRoomId,
        authorName: streamerName,
        caption,
        mediaIndex: 0,
        totalMediaCount: 1,
      },
      imageStatus,
      channel: camCfg.channel,
      selectedPlan: activeLivePlan.plan,
      selectedArtistId,
      cameraConfig: camCfg,
      userDirection: String(userDirection || '').trim(),
    });

    const ctxPack = await prepareAppPromptContext('media_tagger', context, {
      includeContactsByDefault: false,
      mediaTaggerContext,
    });
    if (getChatKey(getHostContext()) !== startChatKey) {
      return { ok: false, error: '已切换聊天角色卡，放弃写入旧直播画面' };
    }
    const basePrompts = buildStandaloneMediaTaggerPrompt({
      sceneKind: mediaTaggerContext.sceneKind,
      targetCaption: mediaTaggerContext.targetCaption,
      userDirection: mediaTaggerContext.userDirection,
    });
    const presetApplied = ctxPack.finalizePrompts(basePrompts);
    recordPromptTrace({
      appId: 'media_tagger',
      label: `直播画面显影 · ${streamerName}`,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'media_tagger'),
      orderedPrompts: presetApplied.orderedPrompts,
    });
    const rawOut = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'media_tagger'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      context,
      tavernHelper: globalThis.TavernHelper,
    });
    const parsed = parseImageGenPromptOutput(rawOut, {
      defaultTagType: 'image',
      defaultSize: 'portrait',
    });
    if (!parsed.ok) {
      return { ok: false, error: parsed.error || '写词失败：未能解析出 <cp_image_gen> 数据块' };
    }
    genSpec = parsed;
  }

  if (!usedCachedSpec) {
    if (getChatKey(getHostContext()) !== startChatKey) {
      return { ok: false, error: '已切换聊天角色卡，放弃写入旧直播画面' };
    }
    const autoApp = applyAutoAppearancesFromParsed(runtimeState.chatState, {
      baseAppearances: genSpec.baseAppearances,
      characters: genSpec.characters,
      baibaiCharacters: imageStatus.baibaiCharacters,
      userName: getUserName(getHostContext() || context),
    });
    if (autoApp.changed) {
      runtimeState.chatState = autoApp.state;
      saveChatState(getHostContext() || context, runtimeState.chatState);
    }
  }

  const imgRes = await generateImageViaBridge({
    channel: camCfg.channel,
    prompt: genSpec.prompt,
    nl: genSpec.nl,
    negative: genSpec.negative,
    characters: genSpec.characters,
    size: genSpec.size || 'portrait',
    seed: undefined,
    forceRandomSeed: Boolean(rerollImageOnly),
    cameraConfig: camCfg,
    selectedPlanId: camCfg.livePlanId,
    selectedArtistId,
    globalObj: globalThis,
    context,
  });

  if (getChatKey(getHostContext()) !== startChatKey) {
    return { ok: false, error: '已切换聊天角色卡，放弃写入旧直播画面' };
  }

  const compressed = await compressGeneratedImageDataUrl(imgRes.dataUrl, {
    compressionMode: camCfg.compressionMode,
    isAvatar: false,
  });
  const uploaded = await uploadCyberPhoneImage({
    context,
    base64: compressed.base64,
    format: compressed.format || imgRes.format,
    dataUrl: compressed.dataUrl,
    filenamePrefix: 'cp_live',
  });
  if (!uploaded.ok || !uploaded.url) {
    return { ok: false, error: '保存直播画面图片失败' };
  }

  if (getChatKey(getHostContext()) !== startChatKey) {
    cleanupOrphanUploadedDiskPaths(context, uploaded.diskPath);
    return { ok: false, error: '已切换聊天角色卡，放弃写入旧直播画面' };
  }

  const liveThumbFields = (camCfg.compressionMode === 'original_png' || (compressed.byteSize || 0) > 72 * 1024)
    ? await buildUploadedThumbnailFields({
        context,
        sourceDataUrl: compressed.dataUrl || imgRes.dataUrl,
        sourceByteSize: compressed.byteSize || 0,
        allowOfflineInline: Boolean(uploaded.offlineFallback),
      })
    : { thumbUrl: '', thumbDiskPath: '' };

  if (getChatKey(getHostContext()) !== startChatKey) {
    cleanupOrphanUploadedDiskPaths(context, uploaded.diskPath, liveThumbFields.thumbDiskPath);
    return { ok: false, error: '已切换聊天角色卡，放弃写入旧直播画面' };
  }

  runtimeState.chatState = setLiveRoomFrameUrl(runtimeState.chatState, {
    roomId: targetRoomId,
    sceneId: latestSceneId,
    url: uploaded.url,
  });

  const appended = appendPhotoRecord(runtimeState.chatState, {
    url: uploaded.url,
    diskPath: uploaded.diskPath,
    thumbUrl: liveThumbFields.thumbUrl,
    thumbDiskPath: liveThumbFields.thumbDiskPath,
    originChatKey: startChatKey,
    kind: 'social',
    sourceApp: 'live',
    sourcePostId: targetRoomId || 'live_room',
    mediaIndex: 0,
    title: streamerName || 'TikTok 直播',
    caption,
    prompt: imgRes.finalPrompt,
    rawPrompt: genSpec.prompt,
    nl: genSpec.nl || imgRes.finalNl,
    negative: imgRes.finalNegative,
    rawNegative: genSpec.negative,
    characters: genSpec.characters || [],
    artistName: imgRes.artistName || '',
    seed: imgRes.seed,
    backend: imgRes.backend,
    format: uploaded.format,
    size: genSpec.size || 'portrait',
    byteSize: compressed.byteSize || 0,
    createdAt: Date.now(),
  });
  runtimeState.chatState = appended.state;
  saveChatState(getHostContext() || context, runtimeState.chatState);

  return {
    ok: true,
    url: uploaded.url,
    prompt: imgRes.finalPrompt,
    rawPrompt: genSpec.prompt,
    negative: imgRes.finalNegative,
    rawNegative: genSpec.negative,
    size: genSpec.size || 'portrait',
    usedCachedSpec,
  };
}

async function runSilentLiveUpdate({
  action = 'continue',
  playerInteraction = null,
  label = '正在续写直播间画面…',
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  if (runtimeState.isGenerating || runtimeState.liveFrameGenerating) {
    notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }

  // Pin target room & immutable snapshot synchronously before any `await` so leaving to lobby
  // or switching to another room mid-refresh never loses or cross-pollutes the refreshed content.
  const snapshotLiveState = normalizeLiveState(
    runtimeState.chatState.apps.live,
    getCharName(context)
  );
  const snapshotActiveRoom = snapshotLiveState.activeRoomId
    ? (snapshotLiveState.rooms.find((r) => r && r.id === snapshotLiveState.activeRoomId) || null)
    : null;
  const targetRoomId = String(snapshotLiveState.activeRoomId || snapshotActiveRoom?.id || '').trim();
  const targetHostName = String(
    snapshotActiveRoom?.hostName || snapshotLiveState.streamerName || ''
  ).trim();

  const genEpoch = acquireGenerationLock(label);
  runtimeState.chatState.apps.live.lastError = null;
  renderAll();

  try {
    const liveFocusText = [
      snapshotLiveState.streamerName,
      snapshotActiveRoom?.hostName,
      snapshotActiveRoom?.title || snapshotLiveState.title,
      playerInteraction?.text,
      playerInteraction?.gift?.name || playerInteraction?.giftName,
    ].filter(Boolean).join('\n');
    const ctxPack = await prepareAppPromptContext('live', context, {
      extraActionText: liveFocusText,
      isInteractiveAction: Boolean(action === 'interact' && playerInteraction),
      liveStateSnapshot: snapshotLiveState,
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    const baseOrderedPrompts = buildStandaloneLivePrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      liveState: snapshotLiveState,
      action,
      playerInteraction,
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'live',
      label: label,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'live'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'live'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    let extracted = extractLivePayload(rawText);
    if ((!extracted.found || !extracted.ok) && typeof rawText === 'string' && rawText.trim()) {
      const cleanedRaw = rawText
        .replace(/<(think|thinking|reasoning|analysis)\b[^>]*>[\s\S]*?(?:<\/\1[ \t]*>|$)/gi, '')
        .replace(/<\/?(?:live-room|live_room|livestream)\b[^>]*>/gi, '')
        .trim();
      if (cleanedRaw) {
        const rescued = extractLivePayload(`<live-room>\n${cleanedRaw}\n</live-room>`);
        if (rescued.ok && !rescued.empty) {
          extracted = rescued;
        }
      }
    }
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的 <live-room> 数据块，请重试或检查刷帖模型设置。';
      runtimeState.chatState.apps.live.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('直播间解析失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg_live:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const merged = mergeLiveUpdate(runtimeState.chatState, extracted, fingerprint, {
      charName,
      userName,
      targetRoomId,
      targetHostName,
      isOpen: runtimeState.isOpen,
      activeScreen: runtimeState.activeScreen,
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();
    renderAll();

    const effectiveFrameRoomId =
      merged.targetRoomId || targetRoomId || runtimeState.chatState.apps.live?.activeRoomId || '';
    if (
      merged.applied
      && isLiveImagePresetEnabled(runtimeState.presets)
      && (effectiveFrameRoomId || runtimeState.chatState.apps.live?.viewMode === 'room')
    ) {
      runtimeState.liveFrameGenerating = true;
      runtimeState.generatingLabel = targetHostName
        ? `正在渲染「${targetHostName}」直播画面…`
        : '正在渲染直播实时画面…';
      renderAll();
      try {
        const frameRes = await generateLiveFrameForCurrentScene({
          roomId: effectiveFrameRoomId,
          inlineRawText: rawText,
        });
        if (getChatKey(getHostContext()) !== startChatKey) return;
        if (frameRes?.ok) {
          const okMsg = merged.addedGifts > 0
            ? `直播间收到 ${merged.addedGifts} 份礼物，实时画面已同步显影`
            : '直播间画面、弹幕与实时图像已更新';
          setStatusBanner(okMsg, 'success', 3200);
          notifyIsland(okMsg, 'success');
        } else {
          const imgErr = frameRes?.error || '生图通道未就绪';
          setStatusBanner(`直播文字已更新，实时画面未出图：${imgErr}`, 'info', 5000);
          notifyIsland(`直播文字已更新，实时画面未出图：${imgErr}`, 'info');
        }
      } catch (frameError) {
        if (getChatKey(getHostContext()) !== startChatKey) return;
        const imgErr = frameError instanceof Error ? frameError.message : String(frameError);
        setStatusBanner(`直播文字已更新，实时画面未出图：${imgErr}`, 'info', 5000);
        notifyIsland(`直播文字已更新，实时画面未出图：${imgErr}`, 'info');
      } finally {
        if (runtimeState.genEpoch === genEpoch) {
          runtimeState.liveFrameGenerating = false;
        }
      }
      return;
    }

    const okMsg = merged.addedGifts > 0
      ? `直播间收到 ${merged.addedGifts} 份礼物`
      : merged.addedScenes > 0
        ? '直播间画面与弹幕已更新'
        : '直播间已刷新';
    setStatusBanner(okMsg, 'success', 3000);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.live.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('直播间后台生成出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch, { resetLiveFrame: true })) renderAll();
  }
}

async function runSilentXUpdate({
  action = { kind: 'timeline' },
  label = '正在刷新 X 时间线…',
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  if (runtimeState.isGenerating) {
    notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }

  const genEpoch = acquireGenerationLock(label);
  runtimeState.chatState.apps.x.lastError = null;
  renderAll();

  try {
    const xNow = runtimeState.chatState.apps.x || {};
    const xTargetPost = action?.postId ? (xNow.posts || []).find((p) => p && p.id === action.postId) || null : null;
    const xFocusText = [
      action?.query,
      action?.topic,
      action?.handle,
      action?.text,
      ...(Array.isArray(action?.texts) ? action.texts : []),
      xTargetPost?.authorName,
      xTargetPost?.authorHandle,
      xTargetPost?.text,
    ].filter(Boolean).join('\n');
    const xActiveMode = (action?.accountMode || xNow.activeAccount) === 'priv' ? 'priv' : 'main';
    const ctxPack = await prepareAppPromptContext('x', context, {
      extraActionText: xFocusText,
      activeAccountMode: xActiveMode,
      isInteractiveAction: Boolean(action && (action.kind === 'publish' || action.kind === 'reply')),
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    const baseOrderedPrompts = buildStandaloneXPrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      xState: runtimeState.chatState.apps.x,
      action,
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'x',
      label: label,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'x'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'x'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    const extracted = extractXPayload(rawText);
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的 <x-app> 数据块，请重试或检查刷帖模型设置。';
      runtimeState.chatState.apps.x.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('X 解析失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg_x:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const feedSubtab = String(action?.feedSubtab || '').toLowerCase();
    const merged = mergeXUpdate(runtimeState.chatState, extracted, fingerprint, {
      userName,
      autoFollowAuthors: action?.kind === 'timeline' && feedSubtab === 'following',
      forceProtectedPosts: action?.kind === 'timeline' && feedSubtab === 'locked',
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();

    const okMsg = merged.addedPosts > 0
      ? `X 时间线新增 ${merged.addedPosts} 条推文`
      : merged.addedReplies > 0
        ? `X 推文收到 ${merged.addedReplies} 条新回复`
        : merged.addedNotifications > 0
          ? `X 收到 ${merged.addedNotifications} 条新通知`
          : 'X 时间线已刷新';
    setStatusBanner(okMsg, 'success', 3500);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.x.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('X 后台生成出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

async function runSilentWeChatUpdate({
  action = { kind: 'refresh' },
  label = '正在刷新微信朋友圈…',
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  if (runtimeState.isGenerating) {
    notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }

  const genEpoch = acquireGenerationLock(label);
  runtimeState.chatState.apps.wechat.lastError = null;
  renderAll();

  try {
    const wxNow = runtimeState.chatState.apps.wechat || {};
    const wxTargetMoment = action?.momentId ? (wxNow.moments || []).find((m) => m && m.id === action.momentId) || null : null;
    const wxFocusText = [
      action?.text,
      action?.content,
      action?.target,
      wxTargetMoment?.authorName,
      wxTargetMoment?.text,
    ].filter(Boolean).join('\n');
    const ctxPack = await prepareAppPromptContext('wechat', context, {
      includeContactsByDefault: true,
      extraActionText: wxFocusText,
      isInteractiveAction: Boolean(action && (action.kind === 'publish' || action.kind === 'comment')),
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    const baseOrderedPrompts = buildStandaloneWeChatPrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      wechatState: runtimeState.chatState.apps.wechat,
      action,
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'wechat',
      label: label,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'wechat'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'wechat'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    const extracted = extractWeChatPayload(rawText);
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的 <wechat-moments> 数据块，请重试或检查钱包中的 API 设置。';
      runtimeState.chatState.apps.wechat.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('朋友圈解析失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg_wx:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const merged = mergeWeChatUpdate(runtimeState.chatState, extracted, fingerprint, {
      charName,
      userName,
      isOpen: runtimeState.isOpen,
      activeScreen: runtimeState.activeScreen,
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();

    const okMsg = merged.addedMoments > 0
      ? `朋友圈新增 ${merged.addedMoments} 条新动态`
      : merged.addedComments > 0
        ? `朋友圈收到 ${merged.addedComments} 条新评论`
        : merged.addedLikes > 0
          ? `朋友圈收到 ${merged.addedLikes} 个新赞`
          : '微信朋友圈已刷新';
    setStatusBanner(okMsg, 'success', 3500);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.wechat.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('朋友圈后台生成出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

async function runSilentContactsSync({
  reason = 'sync',
  label = '正在从最近剧情提取联系人…',
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  if (runtimeState.isGenerating) {
    notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }

  const genEpoch = acquireGenerationLock(label);
  runtimeState.chatState.apps.contacts.lastError = null;
  renderAll();

  try {
    const ctxPack = await prepareAppPromptContext('contacts', context);
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    const baseOrderedPrompts = buildStandaloneContactsPrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      contactsState: runtimeState.chatState.apps.contacts,
      reason,
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'contacts',
      label: label,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'contacts'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'contacts'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    const extracted = extractContactsPayload(rawText);
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的 <contacts-app> 数据块，请重试或检查钱包中的 API 设置。';
      runtimeState.chatState.apps.contacts.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('通讯录提取失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg_ct:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const merged = mergeContactsUpdate(runtimeState.chatState, extracted, fingerprint, {
      userName,
      isOpen: runtimeState.isOpen,
      activeScreen: runtimeState.activeScreen,
      respectAutoSync: false,
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();

    const okMsg = merged.addedCount > 0
      ? `从剧情新增了 ${merged.addedCount} 位联系人`
      : merged.updatedCount > 0
        ? `更新了 ${merged.updatedCount} 位联系人备注`
        : '剧情里的人物都已在通讯录中';
    setStatusBanner(okMsg, 'success', 3500);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.contacts.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('通讯录后台生成出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

function getAiBrandLabel() {
  return runtimeState.chatState.desktop?.aiBrand === 'gemini' ? 'Gemini' : 'ChatGPT';
}

function readCharacterSourceForDossier(context) {
  if (!context || typeof context !== 'object') {
    return { charDescription: '', charPersonality: '', scenario: '' };
  }
  const charId = context.characterId;
  const charObj = (charId !== undefined && charId !== null && Array.isArray(context.characters))
    ? context.characters[charId]
    : null;
  const charDescription = String(
    context.description || charObj?.description || charObj?.data?.description || ''
  ).trim();
  const charPersonality = String(
    context.personality || charObj?.personality || charObj?.data?.personality || ''
  ).trim();
  const scenario = String(
    context.scenario || charObj?.scenario || charObj?.data?.scenario || ''
  ).trim();
  return { charDescription, charPersonality, scenario };
}

async function distillAiPublicDossierIfNeeded({ context = getHostContext(), force = false } = {}) {
  const startChatKey = getChatKey(context);
  const existing = String(runtimeState.chatState.apps.ai?.publicDossier?.text || '').trim();
  if (!force && existing) {
    return { distilled: false, text: existing, skippedReason: 'cached' };
  }

  const ctxPack = await prepareAppPromptContext('ai_dossier', context, { enabledForContext: true });
  if (getChatKey(getHostContext()) !== startChatKey) {
    return { distilled: false, text: '', skippedReason: 'chat_switched' };
  }
  const { charDescription, scenario } = readCharacterSourceForDossier(context);
  const snap = ctxPack.memorySnapshot || {};
  const historyText = String(
    (typeof snap.getHistoryBody === 'function' ? snap.getHistoryBody() : snap.defaultHistoryBlockText) || ''
  ).trim();
  const hasAnySource = Boolean(
    charDescription ||
    scenario ||
    String(snap.hostWorldbookText || '').trim() ||
    String(snap.combinedMemoryText || '').trim() ||
    historyText
  );

  if (!hasAnySource) {
    return { distilled: false, text: '', skippedReason: 'no_source' };
  }

  const basePrompts = buildStandaloneAiDossierTriggerPrompt({
    weiboHotSearches: runtimeState.chatState.apps.weibo?.hotSearches,
    xTrends: runtimeState.chatState.apps.x?.trends,
  });
  const presetApplied = ctxPack.finalizePrompts(basePrompts);
  recordPromptTrace({
    appId: 'ai_dossier',
    label: runtimeState.generatingLabel || '蒸馏 AI 公共常识档案',
    routeSummary: describePresetApiConfig(runtimeState.prefs, 'ai_dossier'),
    orderedPrompts: presetApplied.orderedPrompts,
  });

  const sampling = resolveSafeBackgroundSampling(
    presetApplied.sampling,
    context,
    { temperature: 0.35, topP: 0.92, maxTokens: 8192 },
    8192
  );

  const rawDossier = await runBackgroundGeneration({
    orderedPrompts: presetApplied.orderedPrompts,
    apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'ai_dossier'),
    sampling,
    context,
    tavernHelper: globalThis.TavernHelper,
  });

  if (getChatKey(getHostContext()) !== startChatKey) {
    return { distilled: false, text: '', skippedReason: 'chat_switched' };
  }

  const saved = savePlayerAiPublicDossier(runtimeState.chatState, { text: rawDossier });
  runtimeState.chatState = saved.state;
  saveChatState(getHostContext() || context, runtimeState.chatState);
  return {
    distilled: Boolean(saved.publicDossier.text),
    text: saved.publicDossier.text,
    skippedReason: saved.publicDossier.text ? '' : 'empty_reply',
  };
}

async function runSilentNotesDigest({ focusText = '', regenerateNoteId = '' } = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  if (runtimeState.isGenerating) {
    notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }
  const currentStoryFloor = getCurrentLastFloorIdx(context);
  const charName = getCharName(context);
  const userName = getUserName(context);
  const currentNotes = normalizeNotesState(runtimeState.chatState.apps?.notes);
  runtimeState.chatState.apps.notes = currentNotes;

  let existingNote = null;
  let deltaReport = null;
  let notesContext = null;
  let floorSpanText = '';
  let includedAppLabels = [];

  if (regenerateNoteId) {
    existingNote = currentNotes.items.find((it) => it && it.id === regenerateNoteId) || null;
    if (!existingNote) {
      notifyIsland('未找到要重新总结的备忘录', 'error');
      return;
    }
    const snapText = String(existingNote.rawDeltaSnapshot || '').trim();
    if (!snapText) {
      notifyIsland('这条备忘录没有保存原始增量快照，无法重总结', 'info');
      return;
    }
    floorSpanText = existingNote.floorEnd > 0
      ? (existingNote.floorStart > 0 && existingNote.floorEnd > existingNote.floorStart
        ? `第 ${existingNote.floorEnd} 楼之后（涵盖第 ${existingNote.floorStart} 楼～第 ${existingNote.floorEnd} 楼间隙）`
        : `第 ${existingNote.floorEnd} 楼之后`)
      : '开局期间';
    notesContext = {
      deltaText: snapText,
      floorSpanText,
      focusText: String(focusText || currentNotes.focusDraft || '').trim(),
    };
    includedAppLabels = existingNote.includedApps || [];
  } else {
    deltaReport = collectNotesIncrementalDelta(runtimeState.chatState, {
      currentStoryFloor,
      charName,
      userName,
      selectedApps: currentNotes.selectedDeltaApps,
    });
    if (!String(deltaReport.deltaText || '').trim()) {
      notifyIsland('请至少勾选一个有新增动态的应用', 'info');
      return;
    }
    floorSpanText = deltaReport.floorSpanText;
    includedAppLabels = deltaReport.includedAppLabels;
    notesContext = {
      deltaText: deltaReport.deltaText,
      floorSpanText: deltaReport.floorSpanText,
      focusText: String(focusText || currentNotes.focusDraft || '').trim(),
    };
  }

  const genEpoch = acquireGenerationLock(regenerateNoteId ? '备忘录正在重新总结…' : '备忘录正在整理本段增量…');
  runtimeState.chatState.apps.notes = setNotesPrefsState(runtimeState.chatState.apps.notes, { lastError: null });
  renderAll();

  try {
    const ctxPack = await prepareAppPromptContext('notes_digest', context, {
      includeContactsByDefault: true,
      notesContext,
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const basePrompts = buildStandaloneNotesDigestTriggerPrompt({
      floorSpanText,
      includedAppLabels,
    });
    const presetApplied = ctxPack.finalizePrompts(basePrompts);
    recordPromptTrace({
      appId: 'notes_digest',
      label: runtimeState.generatingLabel,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'notes_digest'),
      orderedPrompts: presetApplied.orderedPrompts,
    });
    const sampling = resolveSafeBackgroundSampling(
      presetApplied.sampling,
      context,
      { temperature: 0.4, topP: 0.92, maxTokens: 8192 },
      8192
    );

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'notes_digest'),
      sampling,
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    const parsed = extractNotesDigestPayload(rawText, {
      fallbackFloorSpan: existingNote
        ? (existingNote.floorEnd > 0 ? `第 ${existingNote.floorEnd} 楼后` : '开局期间')
        : (deltaReport?.floorSpanShort || '本段剧情后'),
    });
    if (!parsed.ok) {
      const errMsg = parsed.error || '未能解析出有效的备忘录总结';
      runtimeState.chatState.apps.notes = setNotesPrefsState(runtimeState.chatState.apps.notes, { lastError: errMsg });
      saveChatState(getHostContext() || context, runtimeState.chatState);
      notifyIsland(errMsg, 'error');
      return;
    }

    if (existingNote) {
      runtimeState.chatState.apps.notes = replaceRegeneratedNoteDigest(runtimeState.chatState.apps.notes, {
        noteId: existingNote.id,
        title: parsed.title,
        content: parsed.content,
      });
      notifyIsland('备忘录已重新总结', 'success');
    } else {
      const committed = commitGeneratedNoteDigest(runtimeState.chatState.apps.notes, {
        title: parsed.title,
        content: parsed.content,
        floorStart: deltaReport.floorStart,
        floorEnd: deltaReport.floorEnd,
        includedApps: deltaReport.includedApps,
        rawDeltaSnapshot: deltaReport.deltaText,
        deltaReport,
        currentStoryFloor,
      });
      runtimeState.chatState.apps.notes = committed.state;
      notifyIsland('已生成备忘录（待带入下一层正戏）', 'success');
    }

    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.notes = setNotesPrefsState(runtimeState.chatState.apps.notes, { lastError: errMsg });
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 5500);
    notifyIsland('备忘录总结失败', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

async function runManualRefreshAiPublicDossier({ silentIfNoSource = false } = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  if (runtimeState.isGenerating) {
    if (!silentIfNoSource) notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }
  const brandLabel = getAiBrandLabel();
  const genEpoch = acquireGenerationLock(`${brandLabel} 正在蒸馏世界公共常识…`);
  renderAll();
  try {
    const res = await distillAiPublicDossierIfNeeded({ context, force: !silentIfNoSource });
    if (res.skippedReason === 'chat_switched' || getChatKey(getHostContext()) !== startChatKey) return;
    if (res.distilled) {
      notifyIsland('AI 公共常识档案已缓存就绪', 'success');
    } else if (!silentIfNoSource) {
      notifyIsland(
        res.skippedReason === 'no_source'
          ? '当前暂无设定、世界书、故事梗概或近期正文可供提取公共常识'
          : '未能生成常识档案，请检查 AI 模型连接后重试',
        'info'
      );
    }
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    if (!silentIfNoSource) {
      const errMsg = error instanceof Error ? error.message : String(error);
      setStatusBanner(errMsg, 'error', 5500);
      notifyIsland('刷新 AI 常识档案失败', 'error');
    }
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

async function offloadInlineChatImageIfOnline(context, rawUrl, filenamePrefix = 'cp_chat') {
  const strUrl = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!strUrl) {
    return { url: '', diskPath: '', format: '', width: 0, height: 0, size: '', byteSize: 0 };
  }
  const dataMatch = /^data:image\/(webp|png|jpeg|jpg|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(strUrl);
  if (!dataMatch) {
    const extMatch = /\.(png|webp|jpe?g|gif)(?:[?#]|$)/i.exec(strUrl);
    const guessedFmt = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : '';
    return { url: strUrl, diskPath: '', format: guessedFmt, width: 0, height: 0, size: '', byteSize: 0 };
  }
  const cleanB64 = dataMatch[2].replace(/\s+/g, '');
  const format = dataMatch[1].toLowerCase().replace('jpeg', 'jpg');
  const padLen = cleanB64.endsWith('==') ? 2 : (cleanB64.endsWith('=') ? 1 : 0);
  const byteSize = Math.max(0, Math.floor((cleanB64.length * 3) / 4) - padLen);
  const dims = sniffImageDimensionsFromDataUrl(strUrl);
  const width = dims.width || 0;
  const height = dims.height || 0;
  const size = classifyStandardPhotoAspect(width, height);
  const metaFields = { format, width, height, size, byteSize };

  if (typeof context?.getRequestHeaders !== 'function') {
    return { url: strUrl, diskPath: '', ...metaFields };
  }
  const uploaded = await uploadCyberPhoneImage({
    context,
    base64: cleanB64,
    format,
    dataUrl: strUrl,
    filenamePrefix,
  });
  if (uploaded.ok && uploaded.url) {
    return {
      url: uploaded.url,
      diskPath: uploaded.offlineFallback ? '' : (uploaded.diskPath || ''),
      ...metaFields,
      format: uploaded.format || format,
    };
  }
  return { url: strUrl, diskPath: '', ...metaFields };
}

async function runSilentAiChat({
  threadId = '',
  mode = '',
  text = '',
  images = [],
  includeContext = true,
  skillId = '',
  regenerate = false,
} = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  const cleanText = String(text || '').trim();
  const rawImages = Array.isArray(images)
    ? images.map((u) => String(u || '').trim()).filter(Boolean).slice(0, 4)
    : [];
  if (!regenerate && !cleanText && rawImages.length === 0) {
    throw new Error('先输入想问的内容或添加一张图片吧');
  }
  if (runtimeState.isGenerating || pendingChatChange) {
    throw new Error('上一条还在回复或正在保存，稍等一下');
  }

  const brandLabel = getAiBrandLabel();
  let targetThreadId = String(threadId || '').trim();
  const requestedMode = mode === 'meta' || mode === 'user' ? mode : runtimeState.chatState.apps.ai.mode;

  if (regenerate) {
    const aiState = runtimeState.chatState.apps.ai;
    const found = aiState.threads.find((t) => t.id === (targetThreadId || aiState.activeThreadId));
    if (!found || !found.messages.some((m) => m.role === 'user')) return;
    targetThreadId = found.id;
  }

  // Acquire generation lock BEFORE any async image upload so rapid sends never interleave or race.
  const genEpoch = acquireGenerationLock(
    regenerate
      ? `${brandLabel} 正在重新生成…`
      : (rawImages.length > 0 ? `${brandLabel} 正在接收图片…` : `${brandLabel} 正在思考…`)
  );
  runtimeState.chatState.apps.ai.lastError = null;
  renderAll();

  let userMsgCommitted = Boolean(regenerate);
  try {
    if (!regenerate) {
      const persistedImages = [];
      const uploadedItems = [];
      for (const imgUrl of rawImages) {
        const offloaded = await offloadInlineChatImageIfOnline(context, imgUrl, 'cp_ai_usr');
        if (offloaded.diskPath) {
          uploadedItems.push(offloaded);
        }
        if (getChatKey(getHostContext()) !== startChatKey || runtimeState.genEpoch !== genEpoch) {
          cleanupOrphanUploadedDiskPaths(context, ...uploadedItems.map((x) => x.diskPath));
          return;
        }
        if (offloaded.url) persistedImages.push(offloaded.url);
      }

      const appended = appendPlayerAiMessage(runtimeState.chatState, {
        threadId: targetThreadId,
        mode: requestedMode,
        text: cleanText,
        images: persistedImages,
      });
      if (!appended.applied) {
        cleanupOrphanUploadedDiskPaths(context, ...uploadedItems.map((x) => x.diskPath));
        throw new Error('这条消息没能发出去，请再试一次');
      }
      let nextState = appended.state;
      for (let idx = 0; idx < uploadedItems.length; idx += 1) {
        const up = uploadedItems[idx];
        nextState = appendPhotoRecord(nextState, {
          url: up.url,
          diskPath: up.diskPath,
          originChatKey: startChatKey,
          kind: 'upload',
          sourceApp: 'ai',
          backend: '玩家上传',
          format: up.format || 'png',
          size: up.size || '',
          width: up.width || 0,
          height: up.height || 0,
          byteSize: up.byteSize || 0,
          title: `${brandLabel} 识图附图`,
          caption: cleanText ? cleanText.slice(0, 120) : '发送给 AI 助手的图片',
        }).state;
      }
      runtimeState.chatState = nextState;
      targetThreadId = appended.threadId;
      userMsgCommitted = true;
      runtimeState.generatingLabel = `${brandLabel} 正在思考…`;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      renderAll();
    }
    const aiState = runtimeState.chatState.apps.ai;
    const thread = aiState.threads.find((t) => t.id === targetThreadId);
    if (!thread) throw new Error('找不到这个对话了，请新建一个再试');

    const isUserMode = thread.mode !== 'meta';
    if (isUserMode && !String(aiState.publicDossier?.text || '').trim()) {
      runtimeState.generatingLabel = `${brandLabel} 正在建立世界公共常识档案…`;
      renderAll();
      try {
        await distillAiPublicDossierIfNeeded({ context, force: false });
      } catch {
        // Non-fatal: proceed with User-mode chat even if background dossier distillation failed.
      }
      if (getChatKey(getHostContext()) !== startChatKey) return;
      runtimeState.generatingLabel = regenerate ? `${brandLabel} 正在重新生成…` : `${brandLabel} 正在思考…`;
      renderAll();
    }

    const useContext = includeContext !== false;
    const presetScopeId = isUserMode ? 'ai_user' : 'ai_meta';
    const ctxPack = await prepareAppPromptContext(presetScopeId, context, {
      enabledForContext: isUserMode ? true : useContext,
      incognitoNoPersona: isUserMode && !useContext,
    });
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;
    const baseOrderedPrompts = buildStandaloneAiPrompt({
      mode: thread.mode,
      brand: runtimeState.chatState.desktop.aiBrand,
      charName: isUserMode ? '' : charName,
      userName,
      userPersona: useContext ? ctxPack.userPersona : '',
      recentMessages: [],
      phoneSummary: (!isUserMode && useContext) ? buildAiPhoneSummary(runtimeState.chatState, { userName }) : '',
      threadMessages: thread.messages,
      includeContext: useContext,
      worldbookText: useContext ? ctxPack.worldbookText : '',
      skillId,
      skills: runtimeState.prefs.aiSkills,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'ai',
      label: runtimeState.generatingLabel,
      routeSummary: describePresetApiConfig(runtimeState.prefs, presetScopeId),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, presetScopeId),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      onVisionFallback: ({ reason, failedCount = 0, loadedCount = 0 } = {}) => {
        notifyIsland(
          reason === 'no_tavern_helper'
            ? '未启用酒馆助手，图片无法多模态直传，已按纯文本发送'
            : reason === 'image_load_failed'
              ? '图片读取失败，已自动降级为纯文本回复'
              : reason === 'partial_image_load_failed'
                ? `有 ${failedCount} 张图片读取失败已跳过，已附其余 ${loadedCount} 张图识图`
                : `当前 ${brandLabel} 所连模型不支持识图，已自动降级为纯文本回复`,
          'info'
        );
      },
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey || runtimeState.genEpoch !== genEpoch) return;
    const liveThreadStillExists = Array.isArray(runtimeState.chatState?.apps?.ai?.threads)
      && runtimeState.chatState.apps.ai.threads.some((t) => t && t.id === targetThreadId);
    if (!liveThreadStillExists) return;

    const replyPayload = { threadId: targetThreadId, content: rawText };
    const result = regenerate
      ? replaceAssistantAiReply(runtimeState.chatState, replyPayload)
      : appendAssistantAiReply(runtimeState.chatState, replyPayload);
    if (!result.applied) {
      const stillThereAfter = Array.isArray(runtimeState.chatState?.apps?.ai?.threads)
        && runtimeState.chatState.apps.ai.threads.some((t) => t && t.id === targetThreadId);
      if (!stillThereAfter) return;
      throw new Error(`${brandLabel} 这次没有返回内容，请再试一次或到钱包检查 AI 助手模型设置。`);
    }
    runtimeState.chatState = result.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    notifyIsland(regenerate ? `${brandLabel} 已重新生成` : `${brandLabel} 已回复`, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey || runtimeState.genEpoch !== genEpoch) return;
    if (!userMsgCommitted) {
      throw error;
    }
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState = setAiChatError(runtimeState.chatState, errMsg);
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland(`${brandLabel} 回复出错`, 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

async function runSilentLiveLobbyRefresh({ direction = '' } = {}) {
  const context = getHostContext();
  const startChatKey = getChatKey(context);
  if (runtimeState.isGenerating || runtimeState.liveFrameGenerating) {
    notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
    return;
  }

  const cleanDirection = String(direction || '').trim().slice(0, 160);
  const genEpoch = acquireGenerationLock(
    cleanDirection
      ? `正在按「${cleanDirection.slice(0, 14)}」刷直播大厅…`
      : '正在刷新 TikTok 直播大厅…'
  );
  runtimeState.chatState.apps.live.lastError = null;
  runtimeState.chatState.apps.live.directionDraft = cleanDirection;
  renderAll();

  try {
    const ctxPack = await prepareAppPromptContext('live', context);
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const { charName, userName } = ctxPack;

    const baseOrderedPrompts = buildStandaloneLiveLobbyPrompt({
      charName,
      userName,
      userPersona: ctxPack.userPersona,
      recentMessages: [],
      liveState: runtimeState.chatState.apps.live,
      direction: cleanDirection,
      worldbookText: ctxPack.worldbookText,
      includeBuiltinFormat: !ctxPack.slotInfo.hasPreset,
    });
    const presetApplied = ctxPack.finalizePrompts(baseOrderedPrompts);
    recordPromptTrace({
      appId: 'live',
      label: runtimeState.generatingLabel,
      routeSummary: describePresetApiConfig(runtimeState.prefs, 'live'),
      orderedPrompts: presetApplied.orderedPrompts,
    });

    const rawText = await runBackgroundGeneration({
      orderedPrompts: presetApplied.orderedPrompts,
      apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'live'),
      sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
      context,
      tavernHelper: globalThis.TavernHelper,
    });

    if (getChatKey(getHostContext()) !== startChatKey) return;

    const extracted = extractLiveLobbyPayload(rawText);
    if (!extracted.found || !extracted.ok) {
      const errMsg = extracted.error || '后台模型未返回可解析的 <live-lobby> 数据块，请重试或到钱包检查刷帖模型设置。';
      runtimeState.chatState.apps.live.lastError = errMsg;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      setStatusBanner(errMsg, 'error', 6500);
      notifyIsland('直播大厅解析失败，请查看提示', 'error');
      return;
    }

    const fingerprint = `bg_lobby:${getChatKey(context)}:${Date.now()}:${stableFingerprintHash(rawText)}`;
    const merged = mergeLiveLobbyUpdate(runtimeState.chatState, extracted, fingerprint, {
      charName,
      direction: cleanDirection,
      isOpen: runtimeState.isOpen,
      activeScreen: runtimeState.activeScreen,
    });

    runtimeState.chatState = merged.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    syncExtensionPrompt();

    const okMsg = merged.addedRooms > 0
      ? (cleanDirection ? '已按你的方向刷出新直播间' : `直播大厅已刷新，共 ${merged.totalRooms} 个直播间`)
      : '直播大厅已刷新';
    setStatusBanner(okMsg, 'success', 3500);
    notifyIsland(okMsg, 'success');
  } catch (error) {
    if (getChatKey(getHostContext()) !== startChatKey) return;
    const errMsg = error instanceof Error ? error.message : String(error);
    runtimeState.chatState.apps.live.lastError = errMsg;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    setStatusBanner(errMsg, 'error', 6500);
    notifyIsland('直播大厅后台生成出错', 'error');
  } finally {
    if (releaseGenerationLock(genEpoch)) renderAll();
  }
}

function isManualRefreshOnly() {
  return runtimeState.prefs.refreshTriggerMode === 'manual_only';
}

function createUICallbacks() {
  return {
    getState: () => buildViewModel(),

    onToggleOpen: (nextOpen) => {
      runtimeState.isOpen = Boolean(nextOpen);
      if (runtimeState.isOpen && runtimeState.chatState.apps.weibo.unreadCount > 0) {
        runtimeState.chatState = clearUnreadCount(runtimeState.chatState);
        saveChatState(getHostContext(), runtimeState.chatState);
      }
      renderAll();
    },

    onSwitchScreen: (screen) => {
      if (
        screen === 'home'
        || screen === 'weibo'
        || screen === 'wechat'
        || screen === 'imessage'
        || screen === 'forum'
        || screen === 'facebook'
        || screen === 'live'
        || screen === 'x'
        || screen === 'ai'
        || screen === 'notes'
        || screen === 'camera'
        || screen === 'photos'
        || screen === 'wallet'
        || screen === 'appstore'
        || screen === 'contacts'
        || screen === 'settings'
      ) {
        runtimeState.activeScreen = screen;
        if (screen === 'weibo' && runtimeState.chatState.apps.weibo.unreadCount > 0) {
          runtimeState.chatState = clearUnreadCount(runtimeState.chatState);
          saveChatState(getHostContext(), runtimeState.chatState);
        } else if (screen === 'wechat' && runtimeState.chatState.apps.wechat.unreadCount > 0) {
          runtimeState.chatState = clearWeChatUnreadCount(runtimeState.chatState);
          saveChatState(getHostContext(), runtimeState.chatState);
        } else if (screen === 'forum' && runtimeState.chatState.apps.forum.unreadCount > 0) {
          runtimeState.chatState = clearForumUnread(runtimeState.chatState);
          saveChatState(getHostContext(), runtimeState.chatState);
        } else if (screen === 'live' && runtimeState.chatState.apps.live.unreadCount > 0) {
          runtimeState.chatState = clearLiveUnread(runtimeState.chatState);
          saveChatState(getHostContext(), runtimeState.chatState);
        } else if (screen === 'contacts' && runtimeState.chatState.apps.contacts.unreadCount > 0) {
          runtimeState.chatState = clearContactsUnreadCount(runtimeState.chatState, {
            userName: getUserName(getHostContext()),
          });
          saveChatState(getHostContext(), runtimeState.chatState);
        }
        renderAll();
      }
    },

    onChangeTheme: (theme) => {
      if (theme !== 'day' && theme !== 'night') return;
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        theme,
      });
      renderAll();
    },

    onChangeDefaultLanguage: (lang) => {
      if (lang !== 'zh' && lang !== 'en') return;
      const context = getHostContext();
      runtimeState.prefs = savePrefs(context, {
        ...runtimeState.prefs,
        defaultLanguage: lang,
      });
      runtimeState.chatState = resetAllIMessageTranslations(runtimeState.chatState);
      saveChatState(getHostContext() || context, runtimeState.chatState);
      notifyIsland(lang === 'zh' ? '默认显示语言已切换为中文' : '默认显示语言已切换为英文', 'info');
      renderAll();
    },

    onChangeShellMode: (shellMode) => {
      if (shellMode !== 'auto' && shellMode !== 'floating' && shellMode !== 'fullscreen') return;
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        shellMode,
      });
      renderAll();
    },

    onChangeOrbStyle: (orbStyle) => {
      if (orbStyle !== 'auto' && orbStyle !== 'tab' && orbStyle !== 'bar' && orbStyle !== 'classic') return;
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        orbStyle,
      });
      renderAll();
    },

    onChangeRefreshTriggerMode: (mode) => {
      if (mode !== 'manual_only' && mode !== 'auto_on_post') return;
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        refreshTriggerMode: mode,
      });
      notifyIsland(
        mode === 'manual_only'
          ? '已切为手动点 ↻ 刷新（发帖/评论不耗 API）'
          : '已切为发帖/评论即刷',
        'info'
      );
      renderAll();
    },

    onSaveOrbPosition: (pos) => {
      if (!pos || typeof pos !== 'object') return;
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        orbPosition: {
          side: pos.side === 'right' ? 'right' : 'left',
          topRatio: Number(pos.topRatio),
        },
      });
      renderAll();
    },

    onToggleEnabledForChar: (enabledBool, scope) => {
      const context = getHostContext();
      const charKey = getCharacterKey(context);
      const nextEnabledCharacters = { ...runtimeState.prefs.enabledCharacters };
      const nextScope = scope === 'all' || scope === 'per_character'
        ? scope
        : runtimeState.prefs.enabledScope;

      if (charKey && typeof enabledBool === 'boolean') {
        nextEnabledCharacters[charKey] = enabledBool;
      }

      runtimeState.prefs = savePrefs(context, {
        ...runtimeState.prefs,
        enabledScope: nextScope,
        enabledCharacters: nextEnabledCharacters,
      });
      syncExtensionPrompt();
      renderAll();
    },

    onSwitchAccount: (accountMode) => {
      runtimeState.chatState = switchWeiboAccount(runtimeState.chatState, accountMode);
      saveChatState(getHostContext(), runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(accountMode === 'alt' ? '已切换至匿名吃瓜小号' : '已切换回本人大号', 'info');
      renderAll();
    },

    onUpdateProfile: (accountMode, patch) => {
      const context = getHostContext();
      runtimeState.chatState = updateWeiboProfile(runtimeState.chatState, accountMode, patch, {
        fallbackUserName: getUserName(context),
      });
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('微博资料已保存', 'success');
      renderAll();
    },

    onToggleLike: (postId) => {
      runtimeState.chatState = togglePostLike(runtimeState.chatState, postId);
      saveChatState(getHostContext(), runtimeState.chatState);
    },

    onToggleCommentLike: ({ postId, commentId } = {}) => {
      runtimeState.chatState = toggleCommentLike(runtimeState.chatState, { postId, commentId });
      saveChatState(getHostContext(), runtimeState.chatState);
    },

    onDeleteWeiboPost: ({ postId } = {}) => {
      const context = getHostContext();
      const res = deleteWeiboPost(runtimeState.chatState, { postId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('已删除该条微博', 'info');
      renderAll();
    },

    onDeleteWeiboComment: ({ postId, commentId } = {}) => {
      const context = getHostContext();
      const res = deleteWeiboComment(runtimeState.chatState, { postId, commentId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('已删除该条微博评论', 'info');
      renderAll();
    },

    onCreatePost: async ({ content, topicTag = '', accountMode, deliveryMode = 'silent_refresh' } = {}) => {
      const context = getHostContext();
      const cleanContent = String(content || '').trim();
      if (!cleanContent) return;

      const mode = accountMode === 'alt' ? 'alt' : (accountMode === 'main' ? 'main' : runtimeState.chatState.apps.weibo.activeAccount);
      const { state, post } = appendPlayerPost(runtimeState.chatState, {
        content: cleanContent,
        topicTag,
        accountMode: mode,
        fallbackUserName: getUserName(context),
      });
      if (!post) return;

      runtimeState.chatState = state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      if (deliveryMode === 'story_turn') {
        const accDesc = mode === 'alt'
          ? `匿名吃瓜小号「@${post.authorName}」`
          : `微博大号「@${post.authorName}」`;
        const topicPrefix = post.topicTag ? `${post.topicTag} ` : '';
        const actionText = `*我打开微博，用${accDesc}发了一条动态：*「${topicPrefix}${post.content}」`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已发博并推送至主剧情回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentWeiboUpdate({
        playerAction: {
          type: 'post',
          postId: post.id,
          content: post.content,
          topicTag: post.topicTag,
          accountMode: mode,
        },
        label: '正在生成网友与粉丝反馈…',
      });
    },

    onCreateComment: async ({
      postId,
      content,
      accountMode,
      deliveryMode = 'silent_refresh',
      replyToCommentId = '',
      replyToAuthor = '',
    } = {}) => {
      const context = getHostContext();
      const cleanContent = String(content || '').trim();
      if (!cleanContent || !postId) return;

      const mode = accountMode === 'alt' ? 'alt' : (accountMode === 'main' ? 'main' : runtimeState.chatState.apps.weibo.activeAccount);
      const { state, comment, targetPost, targetComment } = appendPlayerComment(runtimeState.chatState, {
        postId,
        content: cleanContent,
        accountMode: mode,
        fallbackUserName: getUserName(context),
        replyToCommentId,
        replyToAuthor,
      });
      if (!comment || !targetPost) return;

      runtimeState.chatState = state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      if (deliveryMode === 'story_turn') {
        const accDesc = mode === 'alt'
          ? `匿名吃瓜小号「@${comment.authorName}」`
          : `微博大号「@${comment.authorName}」`;
        const actionText = comment.replyToAuthor
          ? `*我在 @${targetPost.authorName} 的微博评论区，用${accDesc}回复了 @${comment.replyToAuthor} 的评论${targetComment?.content ? `（「${targetComment.content.slice(0, 60)}」）` : ''}：*「${comment.content}」`
          : `*我在 @${targetPost.authorName} 的微博下，用${accDesc}留了条评论：*「${comment.content}」`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已发评并推送至主剧情回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentWeiboUpdate({
        playerAction: {
          type: 'comment',
          postId: targetPost.id,
          targetPostSnippet: `${targetPost.authorName}：${targetPost.content.slice(0, 1600)}`,
          content: comment.content,
          accountMode: mode,
          ...(comment.replyToCommentId ? { replyToCommentId: comment.replyToCommentId } : {}),
          ...(comment.replyToAuthor ? { replyToAuthor: comment.replyToAuthor } : {}),
          ...(targetComment?.content ? { replyToContent: targetComment.content.slice(0, 600) } : {}),
        },
        label: comment.replyToAuthor ? `正在等待 @${comment.replyToAuthor} 与网友回复…` : '正在刷评论区互动回复…',
      });
    },

    onRefreshSquare: async ({ topicTag = '', feedScope = 'square' } = {}) => {
      const cleanTopic = String(topicTag || '').trim();
      const cleanScope = feedScope === 'following' ? 'following' : 'square';
      const label = cleanTopic
        ? `正在深挖 ${cleanTopic} …`
        : cleanScope === 'following'
          ? '正在刷新关注流微博…'
          : '正在刷热搜广场…';
      await runSilentWeiboUpdate({
        topicTag: cleanTopic,
        feedScope: cleanScope,
        label,
      });
    },

    onUpdateRelation: async ({ contactId, accountMode, nextRelation, deliveryMode = 'local' } = {}) => {
      const context = getHostContext();
      const mode = accountMode === 'alt' ? 'alt' : (accountMode === 'main' ? 'main' : runtimeState.chatState.apps.weibo.activeAccount);
      const updated = updateContactRelation(runtimeState.chatState, {
        contactId,
        accountMode: mode,
        nextRelation,
      });
      if (!updated.contact) return;

      runtimeState.chatState = updated.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      if (deliveryMode === 'story_turn') {
        const accDesc = mode === 'alt' ? '匿名吃瓜小号' : '微博大号';
        const actionText = `*我打开微博，用${accDesc}${updated.verb}了 @${updated.contact.name}。*`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland(`${updated.actionDesc}，已推进剧情回合`, 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (deliveryMode === 'silent_refresh') {
        await runSilentWeiboUpdate({
          playerAction: {
            type: 'relation_change',
            accountMode: mode,
            contactName: updated.contact.name,
            prevRelation: updated.prevRelation,
            nextRelation: updated.nextRelation,
          },
          label: '正在生成网友吃瓜反应…',
        });
        return;
      }

      notifyIsland(`已更新关系：${updated.actionDesc}`, 'success');
    },

    onAddContact: ({ accountMode, name, handle, verifyType, badgeText, bio, relationNote, relation, followers } = {}) => {
      const context = getHostContext();
      const mode = accountMode === 'alt' ? 'alt' : (accountMode === 'main' ? 'main' : runtimeState.chatState.apps.weibo.activeAccount);
      const added = addManualContact(runtimeState.chatState, {
        accountMode: mode,
        name,
        handle,
        verifyType,
        badgeText,
        bio,
        relationNote,
        relation,
        followers,
      });
      if (!added.contact) return;

      runtimeState.chatState = added.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(
        added.duplicated ? `已更新联系人 @${added.contact.name}` : `已添加联系人 @${added.contact.name}`,
        'success'
      );
      renderAll();
    },

    onSyncContacts: async ({ accountMode } = {}) => {
      const mode = accountMode === 'alt' ? 'alt' : (accountMode === 'main' ? 'main' : runtimeState.chatState.apps.weibo.activeAccount);
      await runSilentWeiboUpdate({
        playerAction: {
          type: 'sync_contacts',
          accountMode: mode,
        },
        label: '正在同步圈内人脉…',
      });
    },

    onSaveApiConfig: (apiConfig) => {
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        apiConfig: {
          mode: apiConfig?.mode || 'main',
          customModel: String(apiConfig?.customModel || '').trim(),
          reasoningEffort: String(apiConfig?.reasoningEffort || 'follow').trim(),
        },
      });
      setStatusBanner(`刷帖模型配置已保存：${describeApiConfig(runtimeState.prefs.apiConfig)}`, 'success', 3500);
      notifyIsland('刷帖模型与思维强度已保存', 'success');
      renderAll();
    },

    onTestApiConfig: async (apiConfigOverride) => {
      const targetConfig = apiConfigOverride || runtimeState.prefs.apiConfig;
      setStatusBanner('正在测试刷帖模型连通性…', 'info', 0);
      const result = await testModelConnection(targetConfig, {
        context: getHostContext(),
        tavernHelper: globalThis.TavernHelper,
      });
      setStatusBanner(result.message, result.ok ? 'success' : 'error', 6500);
      notifyIsland(result.ok ? `模型连通（${result.latencyMs}ms）` : '模型连通测试失败', result.ok ? 'success' : 'error');
      return result;
    },

    onSelectIMessageContact: (contactName) => {
      runtimeState.chatState = selectIMessageContact(runtimeState.chatState, contactName);
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
    },

    onSetIMessageFilter: (filter) => {
      runtimeState.chatState = setIMessageFilter(runtimeState.chatState, filter);
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
    },

    onMarkAllIMessageRead: () => {
      runtimeState.chatState = markAllIMessageRead(runtimeState.chatState);
      saveChatState(getHostContext(), runtimeState.chatState);
      notifyIsland('已全部标为已读', 'info');
      renderAll();
    },

    onCreateIMessageContact: ({ name } = {}) => {
      const res = createIMessageContact(runtimeState.chatState, { name });
      if (!res.contact) return;
      runtimeState.chatState = res.state;
      saveChatState(getHostContext(), runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(res.created ? `已新建与 ${res.contact.name} 的会话` : `已打开 ${res.contact.name} 的会话`, 'success');
      renderAll();
    },

    onCreateIMessageGroup: ({ name = '', members = [] } = {}) => {
      const context = getHostContext();
      const res = createIMessageGroup(runtimeState.chatState, {
        name,
        members,
        fallbackUserName: getUserName(context),
      });
      if (!res.contact) {
        if (res.error) notifyIsland(res.error, 'info');
        return res;
      }
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(
        res.created
          ? `已发起群聊「${res.contact.name}」（${res.contact.members.length}人）`
          : `已打开群聊「${res.contact.name}」`,
        'success'
      );
      renderAll();
      return res;
    },

    onUpdateIMessageGroupMembers: ({ contactId = '', contactName = '', members = null, addMembers = [], removeMember = '' } = {}) => {
      const context = getHostContext();
      const res = updateIMessageGroupMembers(runtimeState.chatState, {
        contactId,
        contactName,
        members,
        addMembers,
        removeMember,
        fallbackUserName: getUserName(context),
      });
      if (!res.updated) {
        if (res.error) notifyIsland(res.error, 'info');
        return res;
      }
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(removeMember ? `已将 ${removeMember} 移出群聊` : '群成员已更新', 'success');
      renderAll();
      return res;
    },

    onToggleIMessageTranslation: ({ contactName, messageId } = {}) => {
      runtimeState.chatState = toggleIMessageTranslation(runtimeState.chatState, { contactName, messageId });
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
    },

    onDeleteIMessageMessages: async ({ contactId = '', contactName = '', messageIds = [] } = {}) => {
      const context = getHostContext();
      const prevState = runtimeState.chatState;
      const res = deleteIMessageMessages(prevState, { contactId, contactName, messageIds });
      if (res.deletedCount <= 0) return { ok: false, deletedCount: 0 };
      const result = await commitPhoneChange(context, res.state);
      if (!result.ok) return result;
      syncExtensionPrompt();
      notifyIsland(`已删除 ${res.deletedCount} 条聊天记录`, 'info');
      renderAll();
      return { ok: true, deletedCount: res.deletedCount };
    },

    onResolveIMessageMoney: ({ contactName, messageId, action } = {}) => {
      const context = getHostContext();
      const res = resolveIMessageMoney(runtimeState.chatState, {
        contactName,
        messageId,
        action,
        fallbackUserName: getUserName(context),
      });
      if (!res.updated) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(res.status === 'returned' ? '已退回给对方' : '已收下对方款项', 'success');
      renderAll();
    },

    onSendIMessage: async ({ contactName, parts = [], deliveryMode = 'silent_refresh' } = {}) => {
      const context = getHostContext();
      const startChatKey = getChatKey(context);
      const target = String(contactName || runtimeState.chatState.apps.imessage.activeContact || '').trim();
      const rawParts = (Array.isArray(parts) ? parts : [])
        .map((p) => {
          if (typeof p === 'string') {
            const text = p.trim();
            return text ? { text, imageUrl: '', quote: null } : null;
          }
          if (p && typeof p === 'object') {
            const imageUrl = sanitizeIMessageImageUrl(p.imageUrl);
            const quote = normalizeIMessageQuote(p.quote);
            const text = String(p.text ?? p.original ?? '').trim() || (imageUrl ? '[图片：分享了一张照片]' : '');
            return text
              ? {
                  text,
                  imageUrl,
                  ...(p.hasUserCaption !== undefined ? { hasUserCaption: Boolean(p.hasUserCaption) } : {}),
                  ...(quote ? { quote } : {}),
                }
              : null;
          }
          return null;
        })
        .filter(Boolean);
      if (!target || rawParts.length === 0) return;
      if (runtimeState.isGenerating || pendingChatChange) {
        throw new Error('上一轮后台请求或保存仍在进行中，请稍候');
      }

      const hasInlineImUpload = rawParts.some((p) => p.imageUrl && p.imageUrl.startsWith('data:image/'));
      const preGenEpoch = (deliveryMode === 'story_turn' && !hasInlineImUpload)
        ? null
        : acquireGenerationLock(`正在向 ${target} 发送消息…`);
      if (preGenEpoch !== null) renderAll();

      const structuredParts = [];
      const uploadedItems = [];
      try {
        for (const p of rawParts) {
          if (p.imageUrl && p.imageUrl.startsWith('data:image/')) {
            const offloaded = await offloadInlineChatImageIfOnline(context, p.imageUrl, 'cp_im_usr');
            if (offloaded.diskPath) {
              uploadedItems.push({ ...offloaded, caption: p.text });
            }
            if (
              getChatKey(getHostContext()) !== startChatKey
              || (preGenEpoch !== null && runtimeState.genEpoch !== preGenEpoch)
            ) {
              cleanupOrphanUploadedDiskPaths(context, ...uploadedItems.map((x) => x.diskPath));
              if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
              return;
            }
            structuredParts.push({ ...p, imageUrl: sanitizeIMessageImageUrl(offloaded.url) || p.imageUrl });
          } else {
            structuredParts.push(p);
          }
        }
      } catch (uploadErr) {
        cleanupOrphanUploadedDiskPaths(context, ...uploadedItems.map((x) => x.diskPath));
        if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
        throw uploadErr;
      }

      const appended = appendPendingIMessage(runtimeState.chatState, {
        contactName: target,
        parts: structuredParts,
        isFaceTime: false,
        fallbackUserName: getUserName(context),
        maxStoredMessages: runtimeState.prefs.imessageConfig?.maxStoredMessages,
      });
      let nextImState = appended.state;
      for (let idx = 0; idx < uploadedItems.length; idx += 1) {
        const up = uploadedItems[idx];
        const matchedMsg = (appended.messages || []).find((m) => m && m.imageUrl === up.url);
        nextImState = appendPhotoRecord(nextImState, {
          url: up.url,
          diskPath: up.diskPath,
          originChatKey: startChatKey,
          kind: 'upload',
          sourceApp: 'imessage',
          sourcePostId: matchedMsg?.id || '',
          sourceContactId: appended.contact?.id || '',
          sourceContactName: target,
          backend: '玩家上传',
          format: up.format || 'png',
          size: up.size || '',
          width: up.width || 0,
          height: up.height || 0,
          byteSize: up.byteSize || 0,
          title: `发给 ${target} 的照片`,
          caption: String(up.caption || '').slice(0, 120),
        }).state;
      }
      runtimeState.chatState = nextImState;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      if (deliveryMode === 'story_turn' && preGenEpoch !== null) {
        releaseGenerationLock(preGenEpoch);
      }
      renderAll();

      const conv = appended.contact;
      const isGroup = Boolean(conv?.isGroup);
      const members = Array.isArray(conv?.members) ? conv.members : [];

      if (deliveryMode === 'story_turn') {
        const suffixInstruction = isGroup
          ? `请继续使用<imessage-app>以 [页面|聊天|${target}] 输出群成员（${members.join('、')}）的自然群聊回复。`
          : '请继续使用<imessage-app>输出该联系人的完整聊天记录。';
        const actionText = `${buildIMessageReplyText(target, structuredParts, { isGroup, members })}\n${suffixInstruction}`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已发送 iMessage 并推进剧情回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      await runSilentIMessageUpdate({
        contactId: conv?.id || '',
        contactName: target,
        playerParts: structuredParts,
        isFaceTime: false,
        label: isGroup ? `正在等待「${target}」群友回复…` : `正在等待 ${target} 回复…`,
        preAcquiredGenEpoch: preGenEpoch,
      });
    },

    onSendIMessageFaceTime: async ({ contactName, parts = [], deliveryMode = 'silent_refresh' } = {}) => {
      const context = getHostContext();
      const startChatKey = getChatKey(context);
      const target = String(contactName || runtimeState.chatState.apps.imessage.activeContact || '').trim();
      if (!target) return;
      const rawParts = (Array.isArray(parts) ? parts : [])
        .map((p) => {
          if (typeof p === 'string') {
            const text = p.trim();
            return text ? { text, imageUrl: '', quote: null } : null;
          }
          if (p && typeof p === 'object') {
            const imageUrl = sanitizeIMessageImageUrl(p.imageUrl);
            const quote = normalizeIMessageQuote(p.quote);
            const text = String(p.text ?? p.original ?? '').trim() || (imageUrl ? '[图片：分享了一张照片]' : '');
            return text
              ? {
                  text,
                  imageUrl,
                  ...(p.hasUserCaption !== undefined ? { hasUserCaption: Boolean(p.hasUserCaption) } : {}),
                  ...(quote ? { quote } : {}),
                }
              : null;
          }
          return null;
        })
        .filter(Boolean);

      if (runtimeState.isGenerating || pendingChatChange) {
        throw new Error('上一轮后台请求或保存仍在进行中，请稍候');
      }

      const hasInlineFtUpload = rawParts.some((p) => p.imageUrl && p.imageUrl.startsWith('data:image/'));
      const preGenEpoch = (deliveryMode === 'story_turn' && !hasInlineFtUpload)
        ? null
        : acquireGenerationLock(`正在呼叫 ${target}…`);
      if (preGenEpoch !== null) renderAll();

      const structuredParts = [];
      const uploadedItems = [];
      try {
        for (const p of rawParts) {
          if (p.imageUrl && p.imageUrl.startsWith('data:image/')) {
            const offloaded = await offloadInlineChatImageIfOnline(context, p.imageUrl, 'cp_im_usr');
            if (offloaded.diskPath) {
              uploadedItems.push({ ...offloaded, caption: p.text });
            }
            if (
              getChatKey(getHostContext()) !== startChatKey
              || (preGenEpoch !== null && runtimeState.genEpoch !== preGenEpoch)
            ) {
              cleanupOrphanUploadedDiskPaths(context, ...uploadedItems.map((x) => x.diskPath));
              if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
              return;
            }
            structuredParts.push({ ...p, imageUrl: sanitizeIMessageImageUrl(offloaded.url) || p.imageUrl });
          } else {
            structuredParts.push(p);
          }
        }
      } catch (uploadErr) {
        cleanupOrphanUploadedDiskPaths(context, ...uploadedItems.map((x) => x.diskPath));
        if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
        throw uploadErr;
      }

      const appended = appendPendingIMessage(runtimeState.chatState, {
        contactName: target,
        parts: structuredParts,
        isFaceTime: true,
        fallbackUserName: getUserName(context),
        maxStoredMessages: runtimeState.prefs.imessageConfig?.maxStoredMessages,
      });
      let nextFtState = appended.state;
      for (let idx = 0; idx < uploadedItems.length; idx += 1) {
        const up = uploadedItems[idx];
        const matchedMsg = (appended.messages || []).find((m) => m && m.imageUrl === up.url);
        nextFtState = appendPhotoRecord(nextFtState, {
          url: up.url,
          diskPath: up.diskPath,
          originChatKey: startChatKey,
          kind: 'upload',
          sourceApp: 'imessage',
          sourcePostId: matchedMsg?.id || '',
          sourceContactId: appended.contact?.id || '',
          sourceContactName: target,
          backend: '玩家上传',
          format: up.format || 'png',
          size: up.size || '',
          width: up.width || 0,
          height: up.height || 0,
          byteSize: up.byteSize || 0,
          title: `FaceTime 附带照片（${target}）`,
          caption: String(up.caption || '').slice(0, 120),
        }).state;
      }
      runtimeState.chatState = nextFtState;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      if (deliveryMode === 'story_turn' && preGenEpoch !== null) {
        releaseGenerationLock(preGenEpoch);
      }
      renderAll();

      const conv = appended.contact;
      const isGroup = Boolean(conv?.isGroup);
      const members = Array.isArray(conv?.members) ? conv.members : [];

      if (deliveryMode === 'story_turn') {
        const actionText = buildIMessageFaceTimeText(target, structuredParts, { isGroup, members });
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland(isGroup ? `已在「${target}」发起群聊 FaceTime` : `已向 ${target} 发起 FaceTime`, 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发起 FaceTime 失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      await runSilentIMessageUpdate({
        contactId: conv?.id || '',
        contactName: target,
        playerParts: structuredParts,
        isFaceTime: true,
        label: isGroup ? `正在呼叫「${target}」群成员…` : `正在接通 ${target} 的 FaceTime…`,
        preAcquiredGenEpoch: preGenEpoch,
      });
    },

    onImportWorldbook: async ({ appId, fileName = '', jsonText = '' } = {}) => {
      const res = importBookIntoApp(runtimeState.worldbooks, { appId, fileName, jsonText });
      if (!res.ok) {
        setStatusBanner(res.message, 'error', 6000);
        notifyIsland('世界书导入失败', 'error');
        return { ok: false, message: res.message };
      }

      runtimeState.worldbooks = saveWorldbooks(getHostContext(), res.state);
      syncExtensionPrompt();
      setStatusBanner(res.message, 'success', 5000);
      notifyIsland(`已挂载「${res.bookName}」(${res.entryCount} 条)`, 'success');
      renderAll();
      return {
        ok: true,
        message: res.message,
        bookName: res.bookName,
        entryCount: res.entryCount,
      };
    },

    onToggleAppWorldbookEnabled: ({ appId, enabled } = {}) => {
      runtimeState.worldbooks = saveWorldbooks(
        getHostContext(),
        setAppWorldbookEnabled(runtimeState.worldbooks, { appId, enabled })
      );
      syncExtensionPrompt();
      renderAll();
    },

    onToggleWorldbookBook: ({ appId, bookId, enabled } = {}) => {
      runtimeState.worldbooks = saveWorldbooks(
        getHostContext(),
        toggleWorldbookBook(runtimeState.worldbooks, { appId, bookId, enabled })
      );
      syncExtensionPrompt();
      renderAll();
    },

    onToggleWorldbookEntry: ({ appId, bookId, entryUid, enabled } = {}) => {
      runtimeState.worldbooks = saveWorldbooks(
        getHostContext(),
        toggleWorldbookEntry(runtimeState.worldbooks, { appId, bookId, entryUid, enabled })
      );
      syncExtensionPrompt();
      renderAll();
    },

    onRemoveWorldbook: ({ appId, bookId } = {}) => {
      runtimeState.worldbooks = saveWorldbooks(
        getHostContext(),
        removeWorldbookBook(runtimeState.worldbooks, { appId, bookId })
      );
      syncExtensionPrompt();
      notifyIsland('已移除挂载的世界书', 'info');
      renderAll();
    },

    onToggleHostWorldbooksEnabled: ({ enabled } = {}) => {
      runtimeState.hostWorldbookOverrides = saveHostWorldbookOverrides(
        getHostContext(),
        setHostWorldbooksEnabled(runtimeState.hostWorldbookOverrides, enabled)
      );
      renderAll();
    },

    onToggleHostWorldbookBook: ({ bookId, enabled } = {}) => {
      runtimeState.hostWorldbookOverrides = saveHostWorldbookOverrides(
        getHostContext(),
        toggleHostWorldbookBook(runtimeState.hostWorldbookOverrides, { bookId, enabled })
      );
      renderAll();
    },

    onToggleHostWorldbookEntry: ({ bookId, entryUid, enabled, hostEnabled } = {}) => {
      runtimeState.hostWorldbookOverrides = saveHostWorldbookOverrides(
        getHostContext(),
        toggleHostWorldbookEntry(runtimeState.hostWorldbookOverrides, {
          bookId,
          entryUid,
          enabled,
          hostEnabled,
        })
      );
      renderAll();
    },

    onBatchHostWorldbookEntries: ({ bookId, entries = [], enabled } = {}) => {
      runtimeState.hostWorldbookOverrides = saveHostWorldbookOverrides(
        getHostContext(),
        setBatchHostWorldbookEntries(runtimeState.hostWorldbookOverrides, { bookId, entries, enabled })
      );
      notifyIsland(enabled ? '已在小手机批量开启所选条目' : '已在小手机批量关闭所选条目', 'success');
      renderAll();
    },

    onResetHostWorldbookOverrides: ({ bookId = '' } = {}) => {
      runtimeState.hostWorldbookOverrides = saveHostWorldbookOverrides(
        getHostContext(),
        resetHostWorldbookOverrides(runtimeState.hostWorldbookOverrides, { bookId })
      );
      notifyIsland('已恢复跟随酒馆原世界书开关', 'info');
      renderAll();
    },

    onRefreshHostWorldbooks: async () => {
      const books = await refreshHostWorldbooks(getHostContext());
      notifyIsland(
        books.length > 0
          ? `已同步 ${books.length} 本角色/聊天世界书`
          : '当前角色与聊天未绑定酒馆世界书',
        books.length > 0 ? 'success' : 'info'
      );
      return { ok: true, count: books.length };
    },

    onImportOnlinePreset: async ({ scopeId, fileName = '', jsonText = '' } = {}) => {
      const res = importPresetForScope(runtimeState.presets, { scopeId, fileName, jsonText });
      if (!res.ok) {
        setStatusBanner(res.message, 'error', 6000);
        notifyIsland('线上预设导入失败', 'error');
        return { ok: false, message: res.message, presetName: '', entryCount: 0 };
      }

      runtimeState.presets = saveOnlinePresets(getHostContext(), res.state);
      setStatusBanner(res.message, 'success', 5000);
      notifyIsland(`已挂载线上预设「${res.presetName}」(${res.entryCount} 条)`, 'success');
      renderAll();
      return {
        ok: true,
        message: res.message,
        presetName: res.presetName,
        entryCount: res.entryCount,
      };
    },

    onRestoreBuiltinPreset: ({ scopeId, variantId = '', label = '' } = {}) => {
      runtimeState.presets = saveOnlinePresets(
        getHostContext(),
        restoreBuiltinPresetForScope(runtimeState.presets, { scopeId, variantId })
      );
      notifyIsland(label ? `已切换为「${label}」` : '已恢复为该应用的内置默认预设', 'success');
      renderAll();
    },

    onRemoveOnlinePreset: ({ scopeId } = {}) => {
      runtimeState.presets = saveOnlinePresets(
        getHostContext(),
        restoreBuiltinPresetForScope(runtimeState.presets, { scopeId })
      );
      notifyIsland('已恢复为该应用的内置默认预设', 'info');
      renderAll();
    },

    onExportOnlinePreset: async ({ scopeId } = {}) => {
      const exported = exportPresetToStJson(runtimeState.presets, scopeId);
      return {
        ok: true,
        fileName: exported.fileName,
        presetName: exported.presetName,
        jsonText: exported.jsonText,
      };
    },

    onToggleOnlinePresetSampling: ({ scopeId, useSampling } = {}) => {
      runtimeState.presets = saveOnlinePresets(
        getHostContext(),
        setPresetScopeUseSampling(runtimeState.presets, { scopeId, useSampling })
      );
      renderAll();
    },

    onToggleOnlinePresetEntry: ({ scopeId, entryUid, enabled } = {}) => {
      runtimeState.presets = saveOnlinePresets(
        getHostContext(),
        setPresetEntryEnabled(runtimeState.presets, { scopeId, entryUid, enabled })
      );
      renderAll();
    },

    onUpdateOnlinePresetEntry: ({ scopeId, entryUid, name, role, position, content, enabled } = {}) => {
      const res = updatePresetEntry(runtimeState.presets, { scopeId, entryUid, name, role, position, content, enabled });
      if (res.ok) {
        runtimeState.presets = saveOnlinePresets(getHostContext(), res.state);
        notifyIsland(res.message || '预设条目已保存', 'success');
        renderAll();
      } else {
        notifyIsland(res.message || '保存预设条目失败', 'error');
      }
      return { ok: res.ok, message: res.message };
    },

    onCreateOnlinePresetEntry: ({ scopeId, name, role, position, content } = {}) => {
      const res = createPresetEntry(runtimeState.presets, { scopeId, name, role, position, content });
      if (res.ok) {
        runtimeState.presets = saveOnlinePresets(getHostContext(), res.state);
        notifyIsland(res.message || '已新增预设条目', 'success');
        renderAll();
      } else {
        notifyIsland(res.message || '新增预设条目失败', 'error');
      }
      return { ok: res.ok, message: res.message, entry: res.entry };
    },

    onDeleteOnlinePresetEntry: ({ scopeId, entryUid } = {}) => {
      const res = deletePresetEntry(runtimeState.presets, { scopeId, entryUid });
      if (res.ok) {
        runtimeState.presets = saveOnlinePresets(getHostContext(), res.state);
        notifyIsland(res.message || '已删除预设条目', 'info');
        renderAll();
      } else {
        notifyIsland(res.message || '删除预设条目失败', 'error');
      }
      return { ok: res.ok, message: res.message };
    },

    onSavePresetApiOverride: ({ scopeId, override } = {}) => {
      const cleanScope = String(scopeId || '').trim();
      if (!cleanScope) return;
      const nextOverrides = { ...(runtimeState.prefs.presetApiOverrides || {}) };
      if (!override || override.clear === true) {
        delete nextOverrides[cleanScope];
      } else {
        nextOverrides[cleanScope] = {
          enabled: override.enabled !== false,
          mode: override.mode || 'custom_model',
          customModel: String(override.customModel || '').trim(),
          reasoningEffort: String(override.reasoningEffort || 'follow').trim(),
        };
      }
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        presetApiOverrides: nextOverrides,
      });
      notifyIsland(
        nextOverrides[cleanScope]?.enabled
          ? `已保存预设「${cleanScope}」专属模型路由`
          : `已恢复预设「${cleanScope}」跟随默认路由`,
        'success'
      );
      renderAll();
    },

    onSaveAppearancePrefs: (patch = {}) => {
      const context = getHostContext();
      const p = patch && typeof patch === 'object' ? patch : {};
      const prevAvatars = { ...(runtimeState.prefs.customAvatars || {}) };
      const nextAvatars = p.clearAllAvatars === true
        ? {}
        : { ...prevAvatars };
      const pendingDiskUploads = [];
      let chatAvatarsChanged = false;

      if (
        p.clearAllAvatars === true
        && p.clearShadowedChatAvatar === true
        && runtimeState.chatState?.avatars
        && Object.keys(runtimeState.chatState.avatars).length > 0
      ) {
        runtimeState.chatState = clearAllChatAvatars(runtimeState.chatState);
        chatAvatarsChanged = true;
      }

      if (p.avatarPatch && typeof p.avatarPatch === 'object') {
        for (const [rawKey, rawVal] of Object.entries(p.avatarPatch)) {
          const k = normalizeCustomAvatarKey(rawKey);
          if (!k) continue;
          if (!rawVal) {
            delete nextAvatars[k];
            if (p.clearShadowedChatAvatar === true && runtimeState.chatState?.avatars?.[k]) {
              runtimeState.chatState = removeChatAvatar(runtimeState.chatState, { key: k });
              chatAvatarsChanged = true;
            }
          } else {
            const valStr = String(rawVal);
            nextAvatars[k] = valStr;
            if (p.clearShadowedChatAvatar === true && runtimeState.chatState?.avatars?.[k]) {
              runtimeState.chatState = removeChatAvatar(runtimeState.chatState, { key: k });
              chatAvatarsChanged = true;
            }
            const dataMatch = /^data:image\/(webp|png|jpeg|jpg|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(valStr);
            if (dataMatch) {
              pendingDiskUploads.push({
                key: k,
                dataUrl: valStr,
                format: dataMatch[1].toLowerCase().replace('jpeg', 'jpg'),
                base64: dataMatch[2],
              });
            }
          }
        }
      }

      if (chatAvatarsChanged) {
        saveChatState(context, runtimeState.chatState);
      }

      runtimeState.prefs = savePrefs(context, {
        ...runtimeState.prefs,
        ...(p.wallpaper !== undefined ? { wallpaper: String(p.wallpaper || '') } : {}),
        ...(p.wallpaperTextMode !== undefined ? { wallpaperTextMode: String(p.wallpaperTextMode || 'auto') } : {}),
        ...(p.wallpaperAutoTone !== undefined ? { wallpaperAutoTone: String(p.wallpaperAutoTone || 'light') } : {}),
        customAvatars: nextAvatars,
      });

      // Reclaim any replaced or cleared custom-avatar disk files (`cp_custav_*`)
      const activeUrls = new Set(Object.values(runtimeState.prefs.customAvatars || {}));
      for (const oldUrl of Object.values(prevAvatars)) {
        if (
          typeof oldUrl === 'string'
          && /^\/?user\/images\/st_cyber_phone\/cp_custav_[A-Za-z0-9_.-]+$/.test(oldUrl)
          && !activeUrls.has(oldUrl)
        ) {
          cleanupOrphanUploadedDiskPaths(context, oldUrl.replace(/^\/+/, ''));
        }
      }

      renderAll();

      // Asynchronously offload 512x512 HD base64 custom avatars to SillyTavern disk (`/api/images/upload`)
      // when online so `localStorage` stays tiny even with dozens of custom avatars.
      if (pendingDiskUploads.length > 0 && typeof context?.getRequestHeaders === 'function') {
        void (async () => {
          let swappedAny = false;
          for (const item of pendingDiskUploads) {
            try {
              const liveCtx = getHostContext() || context;
              const uploaded = await uploadCyberPhoneImage({
                context: liveCtx,
                base64: item.base64,
                format: item.format,
                dataUrl: item.dataUrl,
                filenamePrefix: 'cp_custav',
              });
              if (!uploaded.ok || !uploaded.url || uploaded.offlineFallback) continue;
              if (runtimeState.prefs?.customAvatars?.[item.key] !== item.dataUrl) {
                cleanupOrphanUploadedDiskPaths(liveCtx, uploaded.diskPath);
                continue;
              }
              runtimeState.prefs = savePrefs(liveCtx, {
                ...runtimeState.prefs,
                customAvatars: {
                  ...(runtimeState.prefs.customAvatars || {}),
                  [item.key]: uploaded.url,
                },
              });
              swappedAny = true;
            } catch {
              // Keep inline 512x512 DataURL fallback seamlessly on upload error
            }
          }
          if (swappedAny) renderAll();
        })();
      }

      return runtimeState.prefs;
    },

    onSaveIMessageConfig: (patch = {}) => {
      const nextImCfg = sanitizeIMessageConfig({
        ...(runtimeState.prefs.imessageConfig || {}),
        ...(patch && typeof patch === 'object' ? patch : {}),
      });
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        imessageConfig: nextImCfg,
      });
      notifyIsland('iMessage 记忆与消息注入设置已保存', 'success');
      renderAll();
    },

    onSaveIMessageContactProfile: ({ contactId = '', contactName = '', content = '' } = {}) => {
      const context = getHostContext();
      const res = saveIMessageContactProfile(runtimeState.chatState, { contactId, contactName, content });
      if (res.saved) {
        runtimeState.chatState = res.state;
        saveChatState(context, runtimeState.chatState);
        notifyIsland('线上人物档案已保存', 'success');
        renderAll();
      }
      return { ok: res.saved, profile: res.profile };
    },

    onRegenerateIMessageContactProfile: async ({
      contactId = '',
      contactName = '',
      revisionPrompt = '',
      includePreviousProfile = true,
    } = {}) => {
      const context = getHostContext();
      const startChatKey = getChatKey(context);
      if (runtimeState.isGenerating) {
        notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
        return { ok: false };
      }
      const targetLabel = String(contactName || runtimeState.chatState.apps.imessage.activeContact || '联系人').trim();
      const genEpoch = acquireGenerationLock(`正在生成 ${targetLabel} 的线上人物档案…`);
      runtimeState.chatState.apps.imessage.lastError = null;
      renderAll();
      try {
        const saved = await generateIMessageContactProfileInternal({
          context,
          contactId,
          contactName: targetLabel,
          revisionPrompt,
          includePreviousProfile: includePreviousProfile !== false,
        });
        if (saved?.abortedByChatSwitch || getChatKey(getHostContext()) !== startChatKey) return { ok: false };
        notifyIsland(`已更新 ${targetLabel} 的线上人物档案（v${saved.profile?.version || 1}）`, 'success');
        return { ok: true, profile: saved.profile };
      } catch (error) {
        if (getChatKey(getHostContext()) !== startChatKey) return { ok: false };
        const errMsg = error instanceof Error ? error.message : String(error);
        runtimeState.chatState.apps.imessage.lastError = errMsg;
        saveChatState(getHostContext() || context, runtimeState.chatState);
        setStatusBanner(errMsg, 'error', 6500);
        notifyIsland('生成线上人物档案失败', 'error');
        return { ok: false, message: errMsg };
      } finally {
        if (releaseGenerationLock(genEpoch)) renderAll();
      }
    },

    onSummarizeIMessageContactMemory: async ({
      contactId = '',
      contactName = '',
      summaryFocus = '',
      fullResummarize = false,
    } = {}) => {
      const context = getHostContext();
      const startChatKey = getChatKey(context);
      if (runtimeState.isGenerating) {
        notifyIsland('上一轮后台请求仍在进行中，请稍候', 'info');
        return { ok: false };
      }
      const targetLabel = String(contactName || runtimeState.chatState.apps.imessage.activeContact || '联系人').trim();
      const genEpoch = acquireGenerationLock(`正在总结与 ${targetLabel} 的私聊记忆…`);
      runtimeState.chatState.apps.imessage.lastError = null;
      renderAll();
      try {
        const res = await summarizeIMessageContactMemoryInternal({
          context,
          contactId,
          contactName: targetLabel,
          summaryFocus,
          fullResummarize: Boolean(fullResummarize),
        });
        if (res?.abortedByChatSwitch || getChatKey(getHostContext()) !== startChatKey) return { ok: false };
        if (!res.applied && res.reason === 'no_unsummarized') {
          notifyIsland('当前没有新增未总结的私聊消息', 'info');
          return { ok: false, reason: 'no_unsummarized' };
        }
        notifyIsland(
          `记忆归档完成（新增 ${res.addedEntries || 0} 条记忆 · ${res.addedMatters || 0} 项待办）`,
          'success'
        );
        return { ok: true, memory: res.memory };
      } catch (error) {
        if (getChatKey(getHostContext()) !== startChatKey) return { ok: false };
        const errMsg = error instanceof Error ? error.message : String(error);
        runtimeState.chatState.apps.imessage.lastError = errMsg;
        saveChatState(getHostContext() || context, runtimeState.chatState);
        setStatusBanner(errMsg, 'error', 6500);
        notifyIsland('私聊记忆总结失败', 'error');
        return { ok: false, message: errMsg };
      } finally {
        if (releaseGenerationLock(genEpoch)) renderAll();
      }
    },

    onSaveIMessageRelationship: ({ contactId = '', contactName = '', relationshipStatus = '' } = {}) => {
      const context = getHostContext();
      const res = saveIMessageRelationshipStatus(runtimeState.chatState, { contactId, contactName, relationshipStatus });
      if (res.saved) {
        runtimeState.chatState = res.state;
        saveChatState(getHostContext() || context, runtimeState.chatState);
        notifyIsland('当前关系状态已保存', 'success');
        renderAll();
      }
    },

    onUpsertIMessageMemoryEntry: ({ contactId = '', contactName = '', entryId = '', tag = '', content = '' } = {}) => {
      const context = getHostContext();
      const res = upsertIMessageMemoryEntry(runtimeState.chatState, { contactId, contactName, entryId, tag, content });
      if (res.saved) {
        runtimeState.chatState = res.state;
        saveChatState(getHostContext() || context, runtimeState.chatState);
        notifyIsland(entryId ? '长期记忆已修改' : '已新增长期记忆', 'success');
        renderAll();
      }
      return { ok: res.saved, entry: res.entry };
    },

    onDeleteIMessageMemoryEntry: ({ contactId = '', contactName = '', entryId = '' } = {}) => {
      const context = getHostContext();
      const res = deleteIMessageMemoryEntry(runtimeState.chatState, { contactId, contactName, entryId });
      if (res.deleted) {
        runtimeState.chatState = res.state;
        saveChatState(getHostContext() || context, runtimeState.chatState);
        notifyIsland('已删除该条长期记忆', 'info');
        renderAll();
      }
    },

    onUpsertIMessageOpenMatter: ({ contactId = '', contactName = '', matterId = '', text = '', done } = {}) => {
      const context = getHostContext();
      const res = upsertIMessageOpenMatter(runtimeState.chatState, { contactId, contactName, matterId, text, done });
      if (res.saved) {
        runtimeState.chatState = res.state;
        saveChatState(context, runtimeState.chatState);
        renderAll();
      }
      return { ok: res.saved, matter: res.matter };
    },

    onDeleteIMessageOpenMatter: ({ contactId = '', contactName = '', matterId = '' } = {}) => {
      const context = getHostContext();
      const res = deleteIMessageOpenMatter(runtimeState.chatState, { contactId, contactName, matterId });
      if (res.deleted) {
        runtimeState.chatState = res.state;
        saveChatState(context, runtimeState.chatState);
        renderAll();
      }
    },

    onRenameIMessageContact: ({ contactId = '', oldName = '', newName = '' } = {}) => {
      const context = getHostContext();
      const res = renameIMessageContact(runtimeState.chatState, { contactId, oldName, newName });
      if (res.updated) {
        const resolvedNewName = res.contact?.name || String(newName || '').trim();
        // Migrate custom avatar key (`name:old` -> `name:new`) so uploaded avatar stays bound
        const oldAvatarKey = normalizeCustomAvatarKey(`name:${String(oldName || '').trim()}`);
        const newAvatarKey = normalizeCustomAvatarKey(`name:${resolvedNewName}`);
        const curAvatars = runtimeState.prefs.customAvatars || {};
        if (oldAvatarKey && newAvatarKey && oldAvatarKey !== newAvatarKey && curAvatars[oldAvatarKey] && !curAvatars[newAvatarKey]) {
          const nextAvatars = { ...curAvatars, [newAvatarKey]: curAvatars[oldAvatarKey] };
          runtimeState.prefs = savePrefs(context, { ...runtimeState.prefs, customAvatars: nextAvatars });
        }
        runtimeState.chatState = res.state;
        saveChatState(context, runtimeState.chatState);
        syncExtensionPrompt();
        notifyIsland(`联系人已改名为「${resolvedNewName}」（历史与记忆完整保留）`, 'success');
        renderAll();
      } else if (res.error) {
        notifyIsland(res.error, 'error');
      }
      return { ok: res.updated, contact: res.contact, message: res.error };
    },

    onSelectForumPost: async ({ postId = '', deliveryMode = 'open_cached_or_silent' } = {}) => {
      const cleanId = String(postId || '').trim();
      runtimeState.chatState = selectForumPost(runtimeState.chatState, cleanId);
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
      if (!cleanId) return;

      const targetPost = runtimeState.chatState.apps.forum.posts.find((p) => p.id === cleanId);
      if (!targetPost) return;

      if (deliveryMode === 'story_turn') {
        const cmd = buildRedditOpenCommand(targetPost);
        const sent = dispatchStoryTurnAction(cmd);
        if (sent.ok) {
          notifyIsland('已推送开帖指令至主剧情回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (deliveryMode === 'silent_refresh' || (deliveryMode === 'open_cached_or_silent' && !targetPost.commentsLoaded)) {
        if (deliveryMode === 'open_cached_or_silent' && isManualRefreshOnly()) {
          notifyIsland('已打开帖子 · 点右上角 ↻ 加载楼中楼评论', 'info');
          return;
        }
        const context = getHostContext();
        const userNameNow = getUserName(context);
        const playerHandleNow = runtimeState.chatState.apps.forum?.playerHandle || '';
        const pendingReplies = collectTrailingRedditPlayerReplies(targetPost, userNameNow, playerHandleNow);
        if (deliveryMode === 'silent_refresh' && pendingReplies.length > 0) {
          const lastPending = pendingReplies[pendingReplies.length - 1];
          await runSilentRedditUpdate({
            action: {
              type: 'reply',
              postId: cleanId,
              post: targetPost,
              parentCommentId: lastPending.parent || null,
              replyCommentId: lastPending.id,
              content: lastPending.body || '',
            },
            label: '正在等待楼中楼回复…',
            selectDetailPost: true,
          });
          return;
        }
        const hasNpcComments = Array.isArray(targetPost.comments)
          && targetPost.comments.some((c) => c && !isRedditPlayerAuthor(c.author, userNameNow, c.id, playerHandleNow));
        if (
          deliveryMode === 'silent_refresh'
          && !hasNpcComments
          && isRedditPlayerAuthor(targetPost.author, userNameNow, targetPost.id, playerHandleNow)
        ) {
          await runSilentRedditUpdate({
            action: {
              type: 'create_post',
              postId: cleanId,
              post: targetPost,
              community: targetPost.community,
              title: targetPost.title,
              body: targetPost.body,
            },
            label: '正在等待社区网友回帖…',
            selectDetailPost: true,
          });
          return;
        }
        await runSilentRedditUpdate({
          action: { type: 'open_post', postId: cleanId, post: targetPost },
          label: targetPost.commentsLoaded ? '正在刷新楼中楼评论…' : '正在加载楼中楼评论…',
          selectDetailPost: true,
        });
      }
    },

    onRefreshForumHome: async ({
      tab = 'for_you',
      community = '',
      query = '',
      joinedCommunities = null,
    } = {}) => {
      const cleanCommunity = String(community || '').trim();
      const cleanQuery = String(query || '').trim();
      const cleanTab = tab === 'following' ? 'following' : 'for_you';
      const joined = Array.isArray(joinedCommunities)
        ? joinedCommunities
        : runtimeState.chatState.apps.forum.joinedCommunities;
      const label = cleanCommunity
        ? `正在刷新 ${cleanCommunity} …`
        : cleanQuery
          ? `正在按「${cleanQuery.slice(0, 14)}」刷帖…`
          : cleanTab === 'following'
            ? '正在刷新已关注频道…'
            : '正在刷新 Reddit 首页…';
      await runSilentRedditUpdate({
        action: {
          type: 'refresh_home',
          tab: cleanTab,
          community: cleanCommunity,
          query: cleanQuery,
          joinedCommunities: joined,
        },
        label,
        selectDetailPost: false,
      });
    },

    onCreateForumPost: async ({ community = 'r/CpopGossip', title = '', body = '', deliveryMode = 'silent_refresh' } = {}) => {
      const context = getHostContext();
      const cleanTitle = String(title || '').trim();
      if (!cleanTitle) return;

      const appended = appendPlayerForumPost(runtimeState.chatState, {
        community,
        title: cleanTitle,
        body,
        fallbackUserName: getUserName(context),
      });
      if (!appended.post) return;

      runtimeState.chatState = appended.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      if (deliveryMode === 'story_turn') {
        const post = appended.post;
        const actionText = `*我在 Reddit ${post.community} 发了一条新帖《${post.title}》：*${post.body ? `\n${post.body}` : ''}\n请使用 <reddit_post> 输出该帖子与社区楼中楼回复。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已发帖并推送至主剧情回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentRedditUpdate({
        action: {
          type: 'create_post',
          postId: appended.post.id,
          post: appended.post,
          community: appended.post.community,
          title: appended.post.title,
          body: appended.post.body,
        },
        label: '正在等待社区网友回帖…',
        selectDetailPost: true,
      });
    },

    onReplyForum: async ({ postId, parentCommentId = null, content = '', deliveryMode = 'silent_refresh' } = {}) => {
      const context = getHostContext();
      const cleanContent = String(content || '').trim();
      if (!postId || !cleanContent) return;

      const appended = appendPlayerForumReply(runtimeState.chatState, {
        postId,
        parentCommentId,
        content: cleanContent,
        fallbackUserName: getUserName(context),
      });
      if (!appended.comment || !appended.targetPost) return;

      runtimeState.chatState = appended.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      if (deliveryMode === 'story_turn') {
        const cmd = buildRedditReplyCommand({
          postTitle: appended.targetPost.title,
          postId: appended.targetPost.id,
          parentId: parentCommentId,
          targetAuthor: appended.targetAuthor,
          targetCommentBody: appended.parentComment?.body || '',
          replyCommentId: appended.comment.id,
          content: cleanContent,
        });
        const sent = dispatchStoryTurnAction(cmd);
        if (sent.ok) {
          notifyIsland('已回复并推送至主剧情回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentRedditUpdate({
        action: {
          type: 'reply',
          postId: appended.targetPost.id,
          post: appended.targetPost,
          parentCommentId,
          replyCommentId: appended.comment.id,
          content: cleanContent,
        },
        label: '正在等待楼中楼回复…',
        selectDetailPost: true,
      });
    },

    onVoteForum: ({ postId, commentId = '', dir = 0 } = {}) => {
      runtimeState.chatState = voteForum(runtimeState.chatState, { postId, commentId, dir });
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
    },

    onDeleteForumPost: ({ postId } = {}) => {
      const context = getHostContext();
      const res = deleteForumPost(runtimeState.chatState, { postId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('已删除该条 Reddit 帖子', 'info');
      renderAll();
    },

    onDeleteForumComment: ({ postId, commentId } = {}) => {
      const context = getHostContext();
      const res = deleteForumComment(runtimeState.chatState, { postId, commentId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(
        res.removedCount > 1 ? `已删除该条评论及 ${res.removedCount - 1} 条子回复` : '已删除该条 Reddit 评论',
        'info'
      );
      renderAll();
    },

    onToggleJoinForumCommunity: ({ community = '' } = {}) => {
      const res = toggleJoinForumCommunity(runtimeState.chatState, { community });
      if (!res.community) return;
      runtimeState.chatState = res.state;
      saveChatState(getHostContext(), runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(res.joined ? `已加入 ${res.community}` : `已退出 ${res.community}`, 'info');
      renderAll();
    },

    onSetForumPlayerHandle: ({ handle = '' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState = setForumPlayerHandle(runtimeState.chatState, {
        handle,
        fallbackUserName: getUserName(context),
      });
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      const effective = runtimeState.chatState.apps.forum.playerHandle;
      notifyIsland(effective ? `Reddit 网名已设为 u/${effective}` : '已恢复使用默认网名', 'success');
      renderAll();
    },

    onRefreshFacebook: async ({
      kind = 'refresh',
      feedScope = 'all',
      searchQuery = '',
      target = '',
      personId = '',
      postId = '',
      deliveryMode = 'silent_refresh',
    } = {}) => {
      const cleanScope = feedScope === 'friends' ? 'friends' : 'all';
      const cleanQuery = String(searchQuery || '').trim();
      const request = { kind, feedScope: cleanScope, searchQuery: cleanQuery, target, personId, postId };
      if (deliveryMode === 'story_turn') {
        try {
          const cmd = buildFacebookRoutePrompt(runtimeState.chatState.apps.facebook, request);
          const sent = dispatchStoryTurnAction(cmd);
          if (sent.ok) {
            notifyIsland('已推送 Facebook 指令至主剧情回合', 'success');
            runtimeState.isOpen = false;
            renderAll();
          } else {
            const errMsg = sent.reason || '发送剧情回合失败';
            setStatusBanner(errMsg, 'error', 5000);
            notifyIsland(errMsg, 'error');
          }
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      const labelMap = {
        refresh: cleanQuery
          ? `正在按「${cleanQuery.slice(0, 14)}」刷新 Facebook…`
          : cleanScope === 'friends'
            ? '正在刷新 Facebook 好友私密圈…'
            : '正在刷新 Facebook…',
        feed: '正在加载 Facebook 首页…',
        profile: '正在加载 Facebook 主页…',
        post: '正在加载 Facebook 评论…',
      };
      await runSilentFacebookUpdate({
        request,
        label: labelMap[kind] || '正在刷新 Facebook…',
      });
    },

    onPublishFacebook: async ({
      storyMode = false,
      text = '',
      image = '',
      images = [],
      alt = '',
      audience = 'public',
      music = '',
      taggedPeople = '',
      location = '',
      feeling = '',
      deliveryMode = 'silent_refresh',
    } = {}) => {
      if (runtimeState.isGenerating || pendingChatChange) {
        const busyMsg = '上一轮后台请求或保存仍在进行中，请稍候';
        notifyIsland(busyMsg, 'info');
        return { ok: false, error: busyMsg };
      }
      const context = getHostContext();
      const startChatKey = getChatKey(context);
      const rawImgCandidates = (Array.isArray(images) && images.length > 0
        ? images.slice(0, storyMode ? 1 : 4)
        : (image ? [image] : []))
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter(Boolean);
      const hasInlineUpload = rawImgCandidates.some((u) => u.startsWith('data:image/'));
      const willAutoRefresh = deliveryMode !== 'story_turn' && !isManualRefreshOnly();
      const preGenEpoch = (hasInlineUpload || willAutoRefresh)
        ? acquireGenerationLock(
            hasInlineUpload
              ? (storyMode ? '正在上传 Facebook 快拍图片…' : '正在上传 Facebook 动态图片…')
              : (storyMode ? '正在生成 Story 好友互动…' : '正在生成 Facebook 好友互动…')
          )
        : null;
      if (preGenEpoch !== null) renderAll();

      const persistedFbUrls = [];
      const uploadedFbItems = [];
      try {
        for (const strU of rawImgCandidates) {
          if (strU.startsWith('data:image/')) {
            const offloaded = await offloadInlineChatImageIfOnline(context, strU, 'cp_fb_usr');
            if (offloaded.diskPath) uploadedFbItems.push(offloaded);
            if (
              getChatKey(getHostContext()) !== startChatKey
              || (preGenEpoch !== null && runtimeState.genEpoch !== preGenEpoch)
            ) {
              cleanupOrphanUploadedDiskPaths(context, ...uploadedFbItems.map((x) => x.diskPath));
              if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
              return { ok: false, aborted: true };
            }
            if (offloaded.url) persistedFbUrls.push(offloaded.url);
          } else {
            persistedFbUrls.push(strU);
          }
        }
      } catch (uploadErr) {
        cleanupOrphanUploadedDiskPaths(context, ...uploadedFbItems.map((x) => x.diskPath));
        if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
        const errMsg = uploadErr instanceof Error ? uploadErr.message : String(uploadErr);
        setStatusBanner(errMsg, 'error', 5000);
        notifyIsland(errMsg, 'error');
        return { ok: false, error: errMsg };
      }

      let published;
      try {
        published = publishPlayerFacebook(runtimeState.chatState, {
          storyMode,
          text,
          image: persistedFbUrls[0] || '',
          images: persistedFbUrls,
          alt,
          audience,
          music,
          taggedPeople,
          location,
          feeling,
          viewerName: getUserName(context),
        });
      } catch (error) {
        cleanupOrphanUploadedDiskPaths(context, ...uploadedFbItems.map((x) => x.diskPath));
        if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
        const errMsg = error instanceof Error ? error.message : String(error);
        setStatusBanner(errMsg, 'error', 5000);
        notifyIsland(errMsg, 'error');
        return { ok: false, error: errMsg };
      }

      let nextFbState = published.state;
      for (let idx = 0; idx < uploadedFbItems.length; idx += 1) {
        const up = uploadedFbItems[idx];
        nextFbState = appendPhotoRecord(nextFbState, {
          url: up.url,
          diskPath: up.diskPath,
          originChatKey: startChatKey,
          kind: 'upload',
          sourceApp: 'facebook',
          sourcePostId: published.post?.id || published.story?.id || '',
          mediaIndex: idx,
          backend: '玩家上传',
          format: up.format || 'png',
          size: up.size || '',
          width: up.width || 0,
          height: up.height || 0,
          byteSize: up.byteSize || 0,
          title: storyMode ? 'Facebook 快拍照片' : 'Facebook 动态照片',
          caption: String(alt || text || '').slice(0, 120),
        }).state;
      }
      runtimeState.chatState = nextFbState;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();

      const request = storyMode
        ? { kind: 'publish', storyId: published.story?.id || '' }
        : { kind: 'publish', postId: published.post?.id || '' };

      if (deliveryMode === 'story_turn') {
        if (preGenEpoch !== null) releaseGenerationLock(preGenEpoch);
        renderAll();
        try {
          const cmd = buildFacebookRoutePrompt(runtimeState.chatState.apps.facebook, request);
          const sent = dispatchStoryTurnAction(cmd);
          if (sent.ok) {
            notifyIsland(storyMode ? '已发布 Story 并推进剧情回合' : '已发布 Facebook 动态并推进剧情回合', 'success');
            runtimeState.isOpen = false;
            renderAll();
          } else {
            const errMsg = sent.reason || '发送剧情回合失败';
            setStatusBanner(errMsg, 'error', 5000);
            notifyIsland(errMsg, 'error');
          }
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return { ok: true };
      }

      if (isManualRefreshOnly()) {
        if (preGenEpoch !== null) releaseGenerationLock(preGenEpoch);
        renderAll();
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return { ok: true };
      }

      renderAll();
      await runSilentFacebookUpdate({
        request,
        label: storyMode ? '正在生成 Story 好友互动…' : '正在生成 Facebook 好友互动…',
        preAcquiredGenEpoch: preGenEpoch,
      });
      return { ok: true };
    },

    onCommentFacebook: async ({
      postId,
      parentCommentId = null,
      text = '',
      image = '',
      deliveryMode = 'silent_refresh',
    } = {}) => {
      if (runtimeState.isGenerating || pendingChatChange) {
        const busyMsg = '上一轮后台请求或保存仍在进行中，请稍候';
        notifyIsland(busyMsg, 'info');
        return { ok: false, error: busyMsg };
      }
      const context = getHostContext();
      const startChatKey = getChatKey(context);
      let persistedCmtImage = typeof image === 'string' ? image.trim() : '';
      const hasInlineCmtUpload = persistedCmtImage.startsWith('data:image/');
      const willAutoRefresh = deliveryMode !== 'story_turn' && !isManualRefreshOnly();
      const preGenEpoch = (hasInlineCmtUpload || willAutoRefresh)
        ? acquireGenerationLock(hasInlineCmtUpload ? '正在上传 Facebook 评论配图…' : '正在生成 Facebook 评论回复…')
        : null;
      if (preGenEpoch !== null) renderAll();

      let uploadedCmtMeta = null;
      try {
        if (hasInlineCmtUpload) {
          const offloaded = await offloadInlineChatImageIfOnline(context, persistedCmtImage, 'cp_fb_usr');
          if (offloaded.diskPath) uploadedCmtMeta = offloaded;
          if (
            getChatKey(getHostContext()) !== startChatKey
            || (preGenEpoch !== null && runtimeState.genEpoch !== preGenEpoch)
          ) {
            if (uploadedCmtMeta?.diskPath) cleanupOrphanUploadedDiskPaths(context, uploadedCmtMeta.diskPath);
            if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
            return { ok: false, aborted: true };
          }
          if (offloaded.url) persistedCmtImage = offloaded.url;
        }
      } catch (uploadErr) {
        if (uploadedCmtMeta?.diskPath) cleanupOrphanUploadedDiskPaths(context, uploadedCmtMeta.diskPath);
        if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
        const errMsg = uploadErr instanceof Error ? uploadErr.message : String(uploadErr);
        setStatusBanner(errMsg, 'error', 5000);
        notifyIsland(errMsg, 'error');
        return { ok: false, error: errMsg };
      }

      let added;
      try {
        added = commentPlayerFacebook(runtimeState.chatState, {
          postId,
          parentCommentId,
          text,
          image: persistedCmtImage,
          viewerName: getUserName(context),
        });
      } catch (error) {
        if (uploadedCmtMeta?.diskPath) cleanupOrphanUploadedDiskPaths(context, uploadedCmtMeta.diskPath);
        if (preGenEpoch !== null && releaseGenerationLock(preGenEpoch)) renderAll();
        const errMsg = error instanceof Error ? error.message : String(error);
        setStatusBanner(errMsg, 'error', 5000);
        notifyIsland(errMsg, 'error');
        return { ok: false, error: errMsg };
      }

      let nextFbCmtState = added.state;
      if (uploadedCmtMeta?.diskPath && persistedCmtImage) {
        nextFbCmtState = appendPhotoRecord(nextFbCmtState, {
          url: persistedCmtImage,
          diskPath: uploadedCmtMeta.diskPath,
          originChatKey: startChatKey,
          kind: 'upload',
          sourceApp: 'facebook',
          sourcePostId: added.post?.id || postId || '',
          sourceCommentId: added.comment?.id || '',
          backend: '玩家上传',
          format: uploadedCmtMeta.format || 'png',
          size: uploadedCmtMeta.size || '',
          width: uploadedCmtMeta.width || 0,
          height: uploadedCmtMeta.height || 0,
          byteSize: uploadedCmtMeta.byteSize || 0,
          title: 'Facebook 评论配图',
          caption: String(text || '评论配图').slice(0, 120),
        }).state;
      }
      runtimeState.chatState = nextFbCmtState;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();

      const request = {
        kind: 'comment',
        postId: added.post?.id || postId,
        commentId: added.comment?.id || '',
      };

      if (deliveryMode === 'story_turn') {
        if (preGenEpoch !== null) releaseGenerationLock(preGenEpoch);
        renderAll();
        try {
          const cmd = buildFacebookRoutePrompt(runtimeState.chatState.apps.facebook, request);
          const sent = dispatchStoryTurnAction(cmd);
          if (sent.ok) {
            notifyIsland('已评论并推送至主剧情回合', 'success');
            runtimeState.isOpen = false;
            renderAll();
          } else {
            const errMsg = sent.reason || '发送剧情回合失败';
            setStatusBanner(errMsg, 'error', 5000);
            notifyIsland(errMsg, 'error');
          }
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return { ok: true };
      }

      if (isManualRefreshOnly()) {
        if (preGenEpoch !== null) releaseGenerationLock(preGenEpoch);
        renderAll();
        notifyIsland('评论已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return { ok: true };
      }

      renderAll();
      await runSilentFacebookUpdate({
        request,
        label: '正在生成 Facebook 评论回复…',
        preAcquiredGenEpoch: preGenEpoch,
      });
      return { ok: true };
    },

    onReactFacebook: ({ postId, commentId = null, reaction = null } = {}) => {
      runtimeState.chatState = reactFacebookContent(runtimeState.chatState, { postId, commentId, reaction });
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
    },

    onDeleteFacebookPost: ({ postId } = {}) => {
      const context = getHostContext();
      const res = deleteFacebookPost(runtimeState.chatState, { postId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('已删除该条 Facebook 动态', 'info');
      renderAll();
    },

    onDeleteFacebookComment: ({ postId, commentId } = {}) => {
      const context = getHostContext();
      const res = deleteFacebookComment(runtimeState.chatState, { postId, commentId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(
        res.removedCount > 1 ? `已删除该条评论及 ${res.removedCount - 1} 条子回复` : '已删除该条 Facebook 评论',
        'info'
      );
      renderAll();
    },

    onUpdateFacebookRelation: async ({ personId = '', name = '', action, deliveryMode = 'local' } = {}) => {
      const context = getHostContext();
      let updated;
      try {
        updated = updateFacebookRelationState(runtimeState.chatState, { personId, name, action });
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        setStatusBanner(errMsg, 'error', 5000);
        notifyIsland(errMsg, 'error');
        return;
      }

      runtimeState.chatState = updated.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      const request = {
        kind: 'relation',
        personId: updated.person?.id || personId,
        action,
        previousRelation: updated.previousRelation,
      };

      if (deliveryMode === 'story_turn') {
        try {
          const cmd = buildFacebookRoutePrompt(runtimeState.chatState.apps.facebook, request);
          const sent = dispatchStoryTurnAction(cmd);
          if (sent.ok) {
            notifyIsland('已更新 Facebook 好友关系并推进剧情', 'success');
            runtimeState.isOpen = false;
            renderAll();
          } else {
            const errMsg = sent.reason || '发送剧情回合失败';
            setStatusBanner(errMsg, 'error', 5000);
            notifyIsland(errMsg, 'error');
          }
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (deliveryMode === 'silent_refresh') {
        await runSilentFacebookUpdate({
          request,
          label: '正在同步对方 Facebook 反应…',
        });
        return;
      }

      notifyIsland(`已更新与 ${updated.person?.name || '对方'} 的 Facebook 关系`, 'success');
    },

    onMarkFacebookNotificationRead: ({ notificationId = '', all = false } = {}) => {
      runtimeState.chatState = markFacebookNotificationsRead(runtimeState.chatState, { notificationId, all });
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
    },

    onEditFacebookCache: ({ type, key, base, values, coverColor } = {}) => {
      try {
        runtimeState.chatState = editFacebookCacheState(runtimeState.chatState, {
          type,
          key,
          base,
          values,
          coverColor,
        });
        saveChatState(getHostContext(), runtimeState.chatState);
        syncExtensionPrompt();
        if (type !== 'coverColor') {
          notifyIsland('Facebook 资料与缓存已保存', 'success');
        }
        renderAll();
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        setStatusBanner(errMsg, 'error', 5000);
        notifyIsland(errMsg, 'error');
      }
    },

    onRefreshLiveRoom: async ({ action = 'continue', deliveryMode = 'silent_refresh' } = {}) => {
      const context = getHostContext();
      const hostName = runtimeState.chatState.apps.live.streamerName || getCharName(context);
      const userName = getUserName(context);

      if (deliveryMode === 'story_turn') {
        const actionText = `${buildLiveStoryActionText({ charName: hostName, userName, action })}\n请继续使用 <live-room> 输出直播间画面与实时弹幕。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已推送直播续写至主剧情回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      await runSilentLiveUpdate({
        action,
        label: action === 'open' || action === 'start' ? '正在进入直播间…' : '正在续写直播间画面…',
      });
    },

    onSendLiveComment: async ({
      text = '',
      giftId = '',
      qty = 1,
      deliveryMode = 'silent_refresh',
      triggerAi = true,
    } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const hostName = runtimeState.chatState.apps.live.streamerName || getCharName(context);

      const res = sendPlayerLiveInteraction(runtimeState.chatState, {
        userName,
        text,
        giftId,
        qty,
      });
      if (!res.comment && !res.gift) return;

      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      if (triggerAi === false) return;

      if (deliveryMode === 'story_turn') {
        const actionText = `${buildLiveStoryActionText({
          charName: hostName,
          userName,
          text,
          gift: res.gift,
          qty,
        })}\n请使用 <live-room> 输出主播现场回应与弹幕反应。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland(res.gift ? `已送出 ${res.gift.name} 并推进剧情` : '已发弹幕并推进剧情', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentLiveUpdate({
        action: 'interact',
        playerInteraction: {
          text,
          gift: res.gift,
          giftId,
          qty,
        },
        label: res.gift ? `正在等待 ${hostName} 回应礼物…` : `正在等待 ${hostName} 回应弹幕…`,
      });
    },

    onToggleLiveFollow: async ({ followed, deliveryMode = 'local' } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const hostName = runtimeState.chatState.apps.live.streamerName || getCharName(context);

      runtimeState.chatState = togglePlayerLiveFollow(runtimeState.chatState, { userName, followed });
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      const nowFollowed = runtimeState.chatState.apps.live.followed;
      renderAll();

      if (deliveryMode === 'story_turn') {
        const actionText = `*${userName}在「${hostName}」的直播间${nowFollowed ? '点击了关注' : '取消了关注'}。*`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland(nowFollowed ? '已关注主播并推进剧情' : '已取消关注并推进剧情', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (deliveryMode === 'silent_refresh' && nowFollowed) {
        await runSilentLiveUpdate({
          action: 'interact',
          playerInteraction: { text: `${userName} 刚刚关注了主播` },
          label: '正在同步直播间反应…',
        });
        return;
      }

      notifyIsland(nowFollowed ? `已关注 ${hostName}` : `已取消关注 ${hostName}`, 'info');
    },

    onLikeLiveRoom: ({ countDelta = 1 } = {}) => {
      if (pendingChatChange) return;
      runtimeState.chatState = likePlayerLiveRoom(runtimeState.chatState, countDelta);
      scheduleLiveLikeSave();
    },

    onShareLiveRoom: () => {
      const context = getHostContext();
      runtimeState.chatState = sharePlayerLiveRoom(runtimeState.chatState, { userName: getUserName(context) });
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('已分享直播间链接', 'success');
      renderAll();
    },

    onSetLiveStatus: ({ status, ambientOn, streamerName, title } = {}) => {
      runtimeState.chatState = setPlayerLiveRoomStatus(runtimeState.chatState, {
        status,
        ambientOn,
        streamerName,
        title,
      });
      saveChatState(getHostContext(), runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();
    },

    onSetLivePlayerHandle: ({ handle = '' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState = setPlayerLiveHandle(runtimeState.chatState, { handle });
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      const effective = runtimeState.chatState.apps.live.playerHandle;
      notifyIsland(effective ? `TikTok 直播网名已设为 @${effective}` : '已恢复使用默认昵称', 'success');
      renderAll();
    },

    onToggleLiveImageGen: ({ enabled } = {}) => {
      const context = getHostContext();
      runtimeState.presets = setLiveImagePresetEnabled(runtimeState.presets, Boolean(enabled));
      saveOnlinePresets(context, runtimeState.presets);
      const nowOn = isLiveImagePresetEnabled(runtimeState.presets);
      notifyIsland(
        nowOn
          ? '已开启续写同步生图（直播预设生图条目已同步开启）'
          : '已关闭续写同步生图（直播预设生图条目已同步关闭）',
        'success'
      );
      renderAll();
    },

    onGenerateLiveFrame: async ({ roomId = '', userDirection = '', rerollImageOnly = false } = {}) => {
      if (runtimeState.isGenerating || runtimeState.liveFrameGenerating) {
        notifyIsland('后台正在生成中，请稍候', 'info');
        return { ok: false, error: '后台正在生成中，请稍候' };
      }
      const startChatKey = getChatKey(getHostContext());
      const isRerollOnly = Boolean(rerollImageOnly);
      const frameEpoch = (runtimeState.genEpoch = (runtimeState.genEpoch || 0) + 1);
      runtimeState.liveFrameGenerating = true;
      runtimeState.generatingLabel = isRerollOnly ? '正在用原提示词重Roll直播画面…' : '正在渲染当前直播画面…';
      renderAll();
      try {
        const res = await generateLiveFrameForCurrentScene({
          roomId: roomId || runtimeState.chatState.apps.live?.activeRoomId || '',
          userDirection,
          inlineRawText: '',
          rerollImageOnly: isRerollOnly,
        });
        if (getChatKey(getHostContext()) !== startChatKey) {
          return { ok: false, abortedByChatSwitch: true };
        }
        if (res.ok) {
          notifyIsland(
            isRerollOnly && res.usedCachedSpec
              ? '已用原提示词重Roll直播新画面，并存入相册'
              : '直播实时画面已显影，并存入本聊天相册',
            'success'
          );
        } else {
          const msg = res.error || '生成直播画面失败';
          setStatusBanner(msg, 'error', 5500);
          notifyIsland(msg, 'error');
        }
        return res;
      } catch (err) {
        if (getChatKey(getHostContext()) !== startChatKey) {
          return { ok: false, abortedByChatSwitch: true };
        }
        const msg = err instanceof Error ? err.message : String(err);
        setStatusBanner(msg || '生成直播画面失败', 'error', 5500);
        notifyIsland(msg || '生成直播画面失败', 'error');
        return { ok: false, error: msg || '生成直播画面失败' };
      } finally {
        if (runtimeState.genEpoch === frameEpoch) {
          runtimeState.liveFrameGenerating = false;
          runtimeState.generatingLabel = '';
          renderAll();
        }
      }
    },

    onClearLiveFrame: ({ roomId = '' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState = setLiveRoomFrameUrl(runtimeState.chatState, {
        roomId: roomId || runtimeState.chatState.apps.live?.activeRoomId || '',
        url: '',
      });
      saveChatState(context, runtimeState.chatState);
      notifyIsland('已切回纯文字渐变背景（原图仍保留在相册）', 'info');
      renderAll();
    },

    onSwitchXAccount: (accountMode) => {
      runtimeState.chatState = switchXAccount(runtimeState.chatState, accountMode);
      saveChatState(getHostContext(), runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(accountMode === 'priv' ? '已切到 🔒 锁推私密小号' : '已切回公开蓝标大号', 'info');
      renderAll();
    },

    onUpdateXProfile: ({ accountMode = 'main', patch = {} } = {}) => {
      runtimeState.chatState = updateXProfile(runtimeState.chatState, { accountMode, patch });
      saveChatState(getHostContext(), runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('X 账号资料已保存', 'success');
      renderAll();
    },

    onRefreshX: async ({
      kind = 'timeline',
      feedSubtab = 'for_you',
      topic = '',
      handle = '',
      postId = '',
      deliveryMode = 'silent_refresh',
    } = {}) => {
      const xState = runtimeState.chatState.apps.x;
      const acct = xState.accounts[xState.activeAccount] || xState.accounts.main;
      const accountLabel = xState.activeAccount === 'priv'
        ? `🔒 锁推小号(${acct.handle})`
        : `公开大号(${acct.handle || getUserName(getHostContext())})`;
      const cleanSubtab = String(feedSubtab || 'for_you').toLowerCase();

      if (deliveryMode === 'story_turn') {
        const subHint = kind === 'timeline'
          ? (cleanSubtab === 'locked' ? '（专刷 🔒 锁推私密圈）' : cleanSubtab === 'following' ? '（专刷已关注动态）' : '')
          : '';
        const actionText = `${buildXStoryActionText({ accountLabel, action: kind })}${subHint}${topic ? `（话题：${topic}）` : ''}\n请使用 <x-app> 输出最新 X 动态或世趋。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已推送 X 刷新指令至主剧情回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      const timelineLabel = cleanSubtab === 'locked'
        ? '正在刷新 🔒 锁推私密圈…'
        : cleanSubtab === 'following'
          ? '正在刷新 X 关注动态…'
          : '正在刷新 X 时间线…';
      const labelMap = {
        timeline: timelineLabel,
        trend: topic ? `正在深挖 ${topic} …` : '正在刷新 X 世趋榜…',
        profile: handle ? `正在加载 ${handle} 主页…` : '正在刷新 X 主页…',
        post: '正在加载 X 评论区…',
      };
      await runSilentXUpdate({
        action: { kind, feedSubtab: cleanSubtab, topic, handle, postId },
        label: labelMap[kind] || '正在刷新 X…',
      });
    },

    onPublishX: async ({
      accountMode = 'main',
      texts = [],
      quotePostId = '',
      mediaUrl = '',
      mediaAlt = '',
      deliveryMode = 'silent_refresh',
    } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const quoteTarget = quotePostId
        ? runtimeState.chatState.apps.x.posts.find((p) => p.id === quotePostId) || null
        : null;

      const published = publishPlayerX(runtimeState.chatState, {
        accountMode,
        texts,
        quotePostId,
        mediaUrl,
        mediaAlt,
        userName,
      });
      if (!published.posts || published.posts.length === 0) return;

      runtimeState.chatState = published.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      const acct = runtimeState.chatState.apps.x.accounts[accountMode === 'priv' ? 'priv' : 'main'];
      const accountLabel = accountMode === 'priv'
        ? `🔒 锁推小号(${acct.handle})`
        : `公开大号(${acct.handle || userName})`;

      if (deliveryMode === 'story_turn') {
        const actionText = `${buildXStoryActionText({
          accountLabel,
          texts,
          quotePost: quoteTarget,
        })}\n请使用 <x-app> 输出 X 评论区及角色反应。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland(published.posts.length > 1 ? '串推已发出并推进剧情' : '推文已发出并推进剧情', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentXUpdate({
        action: {
          kind: 'publish',
          accountMode,
          texts,
          quotePostId,
        },
        label: published.posts.length > 1 ? '正在等待串推评论区反应…' : '正在等待推文互动反馈…',
      });
    },

    onReplyX: async ({
      postId,
      parentReplyId = null,
      accountMode = 'main',
      text = '',
      deliveryMode = 'silent_refresh',
    } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const res = replyPlayerX(runtimeState.chatState, {
        postId,
        parentReplyId,
        accountMode,
        text,
        userName,
      });
      if (!res.reply || !res.post) return;

      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      const acct = runtimeState.chatState.apps.x.accounts[accountMode === 'priv' ? 'priv' : 'main'];
      const accountLabel = accountMode === 'priv'
        ? `🔒 锁推小号(${acct.handle})`
        : `公开大号(${acct.handle || userName})`;

      const parentReplyObj = parentReplyId && Array.isArray(res.post.replies)
        ? res.post.replies.find((r) => r && r.id === parentReplyId) || null
        : null;

      if (deliveryMode === 'story_turn') {
        const actionText = `${buildXStoryActionText({
          accountLabel,
          texts: [text],
          replyTarget: res.post,
          parentReply: parentReplyObj,
        })}\n请使用 <x-app> 输出推文后续回复。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已回复推文并推进剧情', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentXUpdate({
        action: {
          kind: 'reply',
          postId: res.post.id,
          parentReplyId,
          replyId: res.reply.id,
          accountMode,
          text,
        },
        label: '正在等待推文评论区回复…',
      });
    },

    onInteractX: ({ postId, replyId = null, action = 'like' } = {}) => {
      runtimeState.chatState = interactPlayerX(runtimeState.chatState, { postId, replyId, action });
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
    },

    onDeleteXPost: ({ postId } = {}) => {
      const context = getHostContext();
      const res = deletePlayerXPost(runtimeState.chatState, { postId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('已删除该条推文', 'info');
      renderAll();
    },

    onDeleteXReply: ({ postId, replyId } = {}) => {
      const context = getHostContext();
      const res = deletePlayerXReply(runtimeState.chatState, { postId, replyId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(
        res.removedCount > 1 ? `已删除该条回复及 ${res.removedCount - 1} 条子回复` : '已删除该条回复',
        'info'
      );
      renderAll();
    },

    onUpdateXFollow: async ({ handle = '', name = '', action = 'follow', deliveryMode = 'local' } = {}) => {
      const context = getHostContext();
      const res = updatePlayerXFollow(runtimeState.chatState, { handle, name, action });
      if (!res.profile) return;

      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      const actionLabelMap = {
        follow: `关注了 ${res.profile.handle}`,
        unfollow: `取关了 ${res.profile.handle}`,
        approve_request: `批准了 ${res.profile.handle} 关注你的锁推小号`,
        reject_request: `忽略了 ${res.profile.handle} 的锁推关注请求`,
      };
      const desc = actionLabelMap[action] || `更新了与 ${res.profile.handle} 的关系`;

      if (deliveryMode === 'story_turn') {
        const actionText = `*我在 X 上${desc}。*\n请使用 <x-app> 输出后续动态或互动反应。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland(`已${desc}并推进剧情`, 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (deliveryMode === 'silent_refresh') {
        await runSilentXUpdate({
          action: { kind: 'profile', handle: res.profile.handle },
          label: '正在同步对方 X 反应…',
        });
        return;
      }

      notifyIsland(`已${desc}`, 'success');
    },

    onMarkXNotificationsRead: ({ notificationId = '', all = false } = {}) => {
      runtimeState.chatState = markPlayerXNotificationsRead(runtimeState.chatState, { notificationId, all });
      saveChatState(getHostContext(), runtimeState.chatState);
      renderAll();
    },

    onRefreshWeChat: async ({ deliveryMode = 'silent_refresh' } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);

      if (deliveryMode === 'story_turn') {
        const actionText = `${buildWeChatStoryActionText({ userName, action: 'refresh' })}\n请使用 <wechat-moments> 输出最新的微信朋友圈动态与评论。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已推送朋友圈刷新回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      await runSilentWeChatUpdate({
        action: { kind: 'refresh' },
        label: '正在刷朋友圈动态…',
      });
    },

    onPublishWeChatMoment: async ({
      text = '',
      images = [],
      location = '',
      visibility = 'public',
      deliveryMode = 'silent_refresh',
    } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const res = publishPlayerWeChatMoment(runtimeState.chatState, {
        userName,
        text,
        images,
        location,
        visibility,
      });
      if (!res.moment) return;

      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      if (deliveryMode === 'story_turn') {
        const actionText = `${buildWeChatStoryActionText({
          userName,
          action: 'publish',
          text: res.moment.text,
          images: res.moment.images,
          location: res.moment.location,
        })}\n请使用 <wechat-moments> 输出好友们对该条朋友圈（动态=${res.moment.id}）的点赞与评论反应。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('朋友圈已发给主剧情', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (visibility === 'private') {
        notifyIsland('已发布（仅自己可见）', 'success');
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentWeChatUpdate({
        action: {
          kind: 'publish',
          momentId: res.moment.id,
          text: res.moment.text,
        },
        label: '好友们正在刷到你的朋友圈…',
      });
    },

    onToggleWeChatLike: ({ momentId } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const res = togglePlayerWeChatLike(runtimeState.chatState, { momentId, userName });
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      renderAll();
    },

    onCommentWeChatMoment: async ({
      momentId,
      content = '',
      target = '',
      deliveryMode = 'silent_refresh',
    } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const res = commentPlayerWeChatMoment(runtimeState.chatState, {
        momentId,
        author: userName,
        target,
        content,
      });
      if (!res.comment || !res.moment) return;

      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();

      if (deliveryMode === 'story_turn') {
        const actionText = `${buildWeChatStoryActionText({
          userName,
          action: 'comment',
          targetMoment: res.moment,
          replyTarget: target,
          commentText: content,
        })}\n请使用 <wechat-moments> 输出动态=${res.moment.id} 的后续好友回复。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('评论已发给主剧情', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      if (isManualRefreshOnly()) {
        notifyIsland('已发出 · 可继续操作后点右上角 ↻ 统一刷新', 'success');
        return;
      }

      await runSilentWeChatUpdate({
        action: {
          kind: 'comment',
          momentId: res.moment.id,
          target,
          content,
        },
        label: '正在等待好友回复评论…',
      });
    },

    onDeleteWeChatMoment: ({ momentId } = {}) => {
      const context = getHostContext();
      const res = deletePlayerWeChatMoment(runtimeState.chatState, { momentId });
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      if (res.deleted) notifyIsland('已删除该条朋友圈', 'info');
      renderAll();
    },

    onDeleteWeChatComment: ({ momentId, commentId } = {}) => {
      const context = getHostContext();
      const res = deletePlayerWeChatComment(runtimeState.chatState, { momentId, commentId });
      if (!res.deleted) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('已删除该条朋友圈评论', 'info');
      renderAll();
    },

    onEditWeChatMoment: (payload = {}) => {
      const context = getHostContext();
      const res = editPlayerWeChatMoment(runtimeState.chatState, payload);
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(payload?.momentId ? '朋友圈动态已更新' : '朋友圈资料已保存', 'success');
      renderAll();
    },

    onSyncContactsFromStory: async ({ deliveryMode = 'silent_refresh' } = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);

      if (deliveryMode === 'story_turn') {
        const actionText = `*${userName}打开手机通讯录，整理并补全近期剧情中出现的人物联系方式与备注。*\n请使用 <contacts-app> 输出最新联系人名片列表。`;
        const sent = dispatchStoryTurnAction(actionText);
        if (sent.ok) {
          notifyIsland('已推送通讯录提取回合', 'success');
          runtimeState.isOpen = false;
          renderAll();
        } else {
          const errMsg = sent.reason || '发送剧情回合失败';
          setStatusBanner(errMsg, 'error', 5000);
          notifyIsland(errMsg, 'error');
        }
        return;
      }

      await runSilentContactsSync({
        reason: 'manual_sync',
        label: '正在从最近剧情提取联系人…',
      });
    },

    onSaveContactEntry: (entry = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const prevDirItem = entry?.id
        ? (runtimeState.chatState.apps.contacts?.items || []).find((it) => it && it.id === entry.id)
        : null;
      const res = saveManualContactEntry(runtimeState.chatState, entry, { userName });
      if (!res.item) return;
      let nextState = res.state;
      if (prevDirItem && prevDirItem.name && prevDirItem.name !== res.item.name) {
        const duplicate = runtimeState.chatState.apps.contacts.items.some(
          (item) => item.id !== res.item.id && item.name.toLowerCase() === res.item.name.toLowerCase()
        );
        if (duplicate) {
          notifyIsland('通讯录里已存在同名联系人', 'error');
          return;
        }
        const synced = renameIMessageContact(nextState, {
          directoryContactId: res.item.id,
          oldName: prevDirItem.name,
          newName: res.item.name,
        });
        if (synced.error) {
          notifyIsland(synced.error, 'error');
          return;
        }
        if (synced.updated) nextState = synced.state;
        const oldAvatarKey = normalizeCustomAvatarKey(`name:${prevDirItem.name}`);
        const newAvatarKey = normalizeCustomAvatarKey(`name:${res.item.name}`);
        const curAvatars = runtimeState.prefs.customAvatars || {};
        if (oldAvatarKey && newAvatarKey && oldAvatarKey !== newAvatarKey && curAvatars[oldAvatarKey] && !curAvatars[newAvatarKey]) {
          const nextAvatars = { ...curAvatars, [newAvatarKey]: curAvatars[oldAvatarKey] };
          runtimeState.prefs = savePrefs(context, { ...runtimeState.prefs, customAvatars: nextAvatars });
        }
      }
      runtimeState.chatState = nextState;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(res.created ? `已保存联系人「${res.item.name}」` : `已更新「${res.item.name}」的名片`, 'success');
      renderAll();
    },

    onDeleteContactEntry: (payload = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const res = removeContactEntry(runtimeState.chatState, payload, { userName });
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      if (res.removed) notifyIsland('已删除联系人', 'info');
      renderAll();
    },

    onUpdateMyContactCard: (patch = {}) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const res = saveMyContactCard(runtimeState.chatState, patch, { userName });
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('我的名片已保存', 'success');
      renderAll();
    },

    onToggleContactsAutoSync: (payload) => {
      const context = getHostContext();
      const userName = getUserName(context);
      const res = toggleContactsAutoSyncState(runtimeState.chatState, payload, { userName });
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland(res.autoSyncFromStory ? '已开启剧情自动建档' : '已关闭剧情自动建档', 'info');
      renderAll();
    },

    onToggleDesktopApp: ({ appId, installed } = {}) => {
      const context = getHostContext();
      runtimeState.chatState = toggleDesktopAppState(runtimeState.chatState, { appId, installed: Boolean(installed) });
      if (runtimeState.activeScreen === appId && !installed) {
        runtimeState.activeScreen = 'home';
      }
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();
    },

    onSelectAiBrand: ({ brand, installed = true } = {}) => {
      const context = getHostContext();
      runtimeState.chatState = selectDesktopAiBrandState(runtimeState.chatState, {
        brand,
        installed: installed !== false,
      });
      if (runtimeState.activeScreen === 'ai' && installed === false) {
        runtimeState.activeScreen = 'home';
      }
      saveChatState(context, runtimeState.chatState);
      renderAll();
    },

    onSaveAiApiConfig: (aiApiConfig) => {
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        aiApiConfig: {
          mode: aiApiConfig?.mode || 'follow_phone',
          customModel: String(aiApiConfig?.customModel || '').trim(),
          reasoningEffort: String(aiApiConfig?.reasoningEffort || 'follow').trim(),
        },
      });
      const summary = describeAiApiConfig(runtimeState.prefs.aiApiConfig, runtimeState.prefs.apiConfig);
      setStatusBanner(`AI 助手模型配置已保存：${summary}`, 'success', 3500);
      notifyIsland('AI 助手模型与思维强度已保存', 'success');
      renderAll();
    },

    onTestAiModelConnection: async (aiApiConfigOverride) => {
      const candidate = aiApiConfigOverride || runtimeState.prefs.aiApiConfig;
      const targetConfig = resolveAiApiConfig({
        apiConfig: runtimeState.prefs.apiConfig,
        aiApiConfig: {
          mode: candidate?.mode || 'follow_phone',
          customModel: String(candidate?.customModel || ''),
          reasoningEffort: String(candidate?.reasoningEffort || 'follow'),
        },
      });
      setStatusBanner('正在测试 AI 助手模型连通性…', 'info', 0);
      const result = await testModelConnection(targetConfig, {
        context: getHostContext(),
        tavernHelper: globalThis.TavernHelper,
      });
      setStatusBanner(result.message, result.ok ? 'success' : 'error', 6500);
      notifyIsland(result.ok ? `AI 模型连通（${result.latencyMs}ms）` : 'AI 模型连通测试失败', result.ok ? 'success' : 'error');
      return result;
    },

    onSendAiMessage: async ({ threadId = '', mode = '', text = '', images = [], includeContext = true, skillId = '' } = {}) => {
      await runSilentAiChat({ threadId, mode, text, images, includeContext, skillId, regenerate: false });
    },

    onRegenerateAiMessage: async ({ threadId = '', includeContext = true } = {}) => {
      await runSilentAiChat({ threadId, includeContext, regenerate: true });
    },

    onNewAiThread: ({ mode } = {}) => {
      const context = getHostContext();
      const res = createPlayerAiThread(runtimeState.chatState, { mode });
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      renderAll();
    },

    onSelectAiThread: ({ threadId } = {}) => {
      const context = getHostContext();
      const res = selectPlayerAiThread(runtimeState.chatState, { threadId });
      if (!res.changed) return;
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      renderAll();
    },

    onDeleteAiThread: async ({ threadId } = {}) => {
      const context = getHostContext();
      const prevState = runtimeState.chatState;
      const res = deletePlayerAiThread(prevState, { threadId });
      if (!res.deletedId) return { ok: false };
      const result = await commitPhoneChange(context, res.state);
      if (!result.ok) return result;
      notifyIsland('已移除对话，原图保留', 'info');
      renderAll();
      return result;
    },

    onSetAiMode: ({ mode } = {}) => {
      const context = getHostContext();
      const res = setPlayerAiMode(runtimeState.chatState, { mode });
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      notifyIsland(res.mode === 'meta' ? '已切到 Meta / 人设创作模式' : '已切到 User 随身陪聊模式', 'info');
      renderAll();
      if (
        res.mode === 'user'
        && !String(runtimeState.chatState.apps.ai?.publicDossier?.text || '').trim()
        && !runtimeState.isGenerating
      ) {
        void runManualRefreshAiPublicDossier({ silentIfNoSource: true });
      }
    },

    onEnsureAiUserThread: () => {
      const context = getHostContext();
      const res = ensurePlayerAiUserThread(runtimeState.chatState);
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      renderAll();
    },

    onRefreshAiPublicDossier: async () => {
      await runManualRefreshAiPublicDossier({ silentIfNoSource: false });
    },

    onSaveAiSkills: ({ skills } = {}) => {
      const cleanSkills = normalizeAiSkillsList(skills);
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        aiSkills: cleanSkills,
      });
      renderAll();
    },

    onRefreshLiveLobby: async ({ direction = '' } = {}) => {
      await runSilentLiveLobbyRefresh({ direction });
    },

    onSelectLiveRoom: ({ roomId = '' } = {}) => {
      const context = getHostContext();
      const cleanId = String(roomId || '').trim();
      const charName = getCharName(context);
      const userName = getUserName(context);
      let res = selectLiveRoom(runtimeState.chatState, { roomId: cleanId }, { charName, userName });
      if (cleanId && !res.room) {
        res = selectLiveRoom(runtimeState.chatState, { roomId: '' }, { charName, userName });
        notifyIsland('这个直播间刚刚下播了', 'info');
      }
      runtimeState.chatState = res.state;
      saveChatState(context, runtimeState.chatState);
      renderAll();
      return true;
    },

    onFetchApiCatalog: async ({ target = 'phone', proxyPreset = '', forceRefresh = false } = {}) => {
      const context = getHostContext();
      const cleanPreset = String(proxyPreset || '').trim();
      const res = await discoverHostApiCatalog({
        proxyPreset: cleanPreset,
        forceRefresh: Boolean(forceRefresh),
        context,
        tavernHelper: globalThis.TavernHelper,
        doc: globalThis.document,
      });
      const nextByPreset = { ...runtimeState.apiCatalog.byPreset };
      if (cleanPreset && res.models.length > 0) {
        nextByPreset[cleanPreset] = res.models.slice();
      }
      runtimeState.apiCatalog = {
        source: res.source || runtimeState.apiCatalog.source,
        currentModel: res.currentModel || runtimeState.apiCatalog.currentModel,
        models: cleanPreset ? runtimeState.apiCatalog.models : (res.models.length > 0 ? res.models.slice() : runtimeState.apiCatalog.models),
        proxyPresets: res.proxyPresets.length > 0 ? res.proxyPresets.slice() : runtimeState.apiCatalog.proxyPresets,
        byPreset: nextByPreset,
      };
      if (res.message) {
        notifyIsland(res.message, res.ok ? 'success' : 'info');
      }
      renderAll();
      return {
        ok: res.ok,
        target,
        source: res.source,
        currentModel: res.currentModel,
        models: res.models,
        proxyPresets: res.proxyPresets,
        message: res.message,
      };
    },

    onInspectPrompt: async ({ appId = 'weibo', actionId = '' } = {}) => {
      const context = getHostContext();
      await refreshHostWorldbooks(context, { silentRender: true });
      return inspectActionPrompt({
        appId,
        actionId,
        chatState: runtimeState.chatState,
        worldbooks: runtimeState.worldbooks,
        hostWorldbooks: runtimeState.loadedHostBooks,
        hostWorldbookOverrides: runtimeState.hostWorldbookOverrides,
        presets: runtimeState.presets,
        prefs: runtimeState.prefs,
        charName: getCharName(context),
        userName: getUserName(context),
        userPersona: getUserPersona(context),
        recentMessages: getRecentChatMessagesForAi(context),
        context,
        tavernHelper: globalThis.TavernHelper,
        globalObj: globalThis,
      });
    },

    onSaveMemoryConfig: (patch = {}) => {
      const merged = sanitizeMemoryConfig({
        ...runtimeState.prefs.memoryConfig,
        ...(patch && typeof patch === 'object' ? patch : {}),
      });
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        memoryConfig: merged,
      });
      renderAll();
      return merged;
    },

    onSetInjectMainContext: (enabled) => {
      const next = typeof enabled === 'object' && enabled !== null
        ? enabled.enabled !== false
        : Boolean(enabled);
      runtimeState.prefs = savePrefs(getHostContext(), {
        ...runtimeState.prefs,
        injectMainContext: next,
      });
      syncExtensionPrompt();
      notifyIsland(
        next ? '已恢复向主聊天同步线上动态' : '测试隔离已开启：暂停向主聊天注入',
        'info'
      );
      renderAll();
    },

    onExportPhoneData: () => {
      const context = getHostContext();
      const charName = getCharName(context);
      const userName = getUserName(context);
      const chatId = getChatKey(context);
      const payload = buildPhoneDataExportPayload({
        chatState: runtimeState.chatState,
        charName,
        userName,
        chatId,
      });
      const jsonText = JSON.stringify(payload, null, 2);
      const counts = summarizeChatStateCounts(payload.chatState);
      const safeChar = String(charName || 'chat').replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 24) || 'chat';
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
      const fileName = `st-cyber-phone-${safeChar}-${stamp}.json`;

      const doc = globalThis.document;
      const urlApi = globalThis.URL || globalThis.webkitURL;
      let downloaded = false;
      let downloadErrMsg = '';
      if (doc && typeof doc.createElement === 'function' && typeof Blob === 'function' && urlApi && typeof urlApi.createObjectURL === 'function') {
        let objectUrl = '';
        try {
          const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
          objectUrl = urlApi.createObjectURL(blob);
          const link = doc.createElement('a');
          link.href = objectUrl;
          link.download = fileName;
          link.style.display = 'none';
          doc.body?.appendChild(link);
          if (typeof link.click !== 'function') {
            throw new Error('当前页面不支持自动触发下载链接');
          }
          link.click();
          if (typeof link.remove === 'function') link.remove();
          downloaded = true;
          setTimeout(() => {
            try { urlApi.revokeObjectURL(objectUrl); } catch { /* ignore */ }
          }, 1000);
        } catch (err) {
          if (objectUrl) {
            try { urlApi.revokeObjectURL(objectUrl); } catch { /* ignore */ }
          }
          downloadErrMsg = err instanceof Error ? err.message : '浏览器拦截了文件下载';
        }
      } else {
        downloadErrMsg = '当前环境不支持浏览器文件下载接口';
      }

      if (!downloaded) {
        const error = `导出小手机数据失败：${downloadErrMsg || '未能触发文件下载'}`;
        setStatusBanner(error, 'error', 5000);
        notifyIsland(error, 'error');
        return { ok: false, error, message: error, fileName, jsonText, counts };
      }

      notifyIsland('已导出小手机数据 (.json)', 'success');
      return { ok: true, fileName, jsonText, counts };
    },

    onImportPhoneData: async ({ jsonText = '' } = {}) => {
      const context = getHostContext();
      const parsed = parsePhoneDataImportPayload(jsonText);
      if (!parsed.ok) {
        const message = parsed.error || '这不是有效的小手机数据备份 JSON 文件';
        setStatusBanner(message, 'error', 5000);
        notifyIsland('导入失败：JSON 备份格式无效', 'error');
        return {
          ok: false,
          counts: summarizeChatStateCounts(runtimeState.chatState),
          message,
        };
      }

      const before = summarizeChatStateCounts(runtimeState.chatState).totalItems;
      const count = parsed.counts.totalItems;
      const prompt = '将用备份中的 ' + count + ' 条数据覆盖当前聊天的 ' + before
        + ' 条数据。原图会保留，JSON 不含本地图片文件。建议先导出当前数据。继续导入吗？';
      if (typeof globalThis.window?.confirm === 'function' && !globalThis.window.confirm(prompt)) {
        return { ok: false, cancelled: true, message: '已取消导入，当前聊天未修改。' };
      }
      const result = await commitPhoneChange(context, parsed.state);
      if (!result.ok) return result;
      runtimeState.genEpoch = (runtimeState.genEpoch || 0) + 1;
      runtimeState.lastPromptTrace = null;
      syncExtensionPrompt();
      const message = '已导入 ' + count + ' 条数据并向酒馆提交保存，原图保留。';
      setStatusBanner(message, 'info', 4000);
      return { ok: true, counts: parsed.counts, message };
    },

    onClearPhoneData: async () => {
      const cleared = clearPhoneChatData(runtimeState.chatState, { keepDesktop: true });
      const result = await commitPhoneChange(getHostContext(), cleared);
      if (!result.ok) return result;
      runtimeState.genEpoch = (runtimeState.genEpoch || 0) + 1;
      runtimeState.lastPromptTrace = null;
      syncExtensionPrompt();
      const message = '已清空当前聊天的小手机记录并向酒馆提交保存，原图保留。';
      setStatusBanner(message, 'info', 4000);
      notifyIsland(message, 'info');
      return { ok: true, purgedDiskFiles: 0, message };
    },

    onToggleNotesDeltaApp: ({ appId, selected } = {}) => {
      const context = getHostContext();
      const cur = normalizeNotesState(runtimeState.chatState.apps?.notes);
      const nextSet = new Set(cur.selectedDeltaApps || []);
      if (selected) nextSet.add(appId);
      else nextSet.delete(appId);
      runtimeState.chatState.apps.notes = setNotesFilterAppsState(cur, [...nextSet]);
      saveChatState(context, runtimeState.chatState);
      renderAll();
    },

    onUpdateNotesPrefs: (patch = {}) => {
      const context = getHostContext();
      const safePatch = patch && typeof patch === 'object' ? patch : {};
      runtimeState.chatState.apps.notes = setNotesPrefsState(runtimeState.chatState.apps?.notes, safePatch);
      saveChatState(context, runtimeState.chatState);
      if (Object.prototype.hasOwnProperty.call(safePatch, 'injectionMode')) {
        syncExtensionPrompt();
      }
      if (!safePatch.silent) {
        renderAll();
      }
    },

    onGenerateNotesDigest: async ({ focusText = '' } = {}) => {
      await runSilentNotesDigest({ focusText });
    },

    onRegenerateNoteDigest: async ({ noteId = '' } = {}) => {
      await runSilentNotesDigest({ regenerateNoteId: noteId });
    },

    onDismissNotesDelta: () => {
      const context = getHostContext();
      const currentStoryFloor = getCurrentLastFloorIdx(context);
      const cur = normalizeNotesState(runtimeState.chatState.apps?.notes);
      const deltaReport = collectNotesIncrementalDelta(runtimeState.chatState, {
        currentStoryFloor,
        charName: getCharName(context),
        userName: getUserName(context),
      });
      runtimeState.chatState.apps.notes = advanceNotesCursor(cur, deltaReport, {
        selectedAppsOnly: false,
        currentStoryFloor,
      });
      saveChatState(context, runtimeState.chatState);
      notifyIsland('已忽略本段未归档动态', 'info');
      renderAll();
    },

    onCreateManualNote: () => {
      const context = getHostContext();
      const currentStoryFloor = getCurrentLastFloorIdx(context);
      const created = createManualBlankNote(runtimeState.chatState.apps?.notes, { currentStoryFloor });
      runtimeState.chatState.apps.notes = created.state;
      saveChatState(context, runtimeState.chatState);
      renderAll();
    },

    onSelectNote: ({ noteId = '' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState.apps.notes = setNotesPrefsState(runtimeState.chatState.apps?.notes, {
        activeNoteId: noteId || '',
      });
      saveChatState(context, runtimeState.chatState);
      renderAll();
    },

    onToggleNoteStatus: ({ noteId = '', status = 'queued' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState.apps.notes = updateNoteItemState(runtimeState.chatState.apps?.notes, {
        noteId,
        status,
      });
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      renderAll();
    },

    onUpdateNoteItem: ({ noteId = '', title, content } = {}) => {
      const context = getHostContext();
      runtimeState.chatState.apps.notes = updateNoteItemState(runtimeState.chatState.apps?.notes, {
        noteId,
        title,
        content,
      });
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
    },

    onDeleteNoteItem: ({ noteId = '' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState.apps.notes = deleteNoteItemState(runtimeState.chatState.apps?.notes, { noteId });
      saveChatState(context, runtimeState.chatState);
      syncExtensionPrompt();
      notifyIsland('已删除备忘录（游标不回滚）', 'info');
      renderAll();
    },

    /* ---------------- v0.6.0 相机 · 头像工坊 · 配图显影 · 相册真删 ---------------- */
    onUpdateCameraConfig: (patch = {}) => {
      const context = getHostContext();
      const prevCameraConfig = runtimeState.prefs.cameraConfig || {};
      const merged = sanitizeCameraConfig({
        ...prevCameraConfig,
        ...(patch && typeof patch === 'object' ? patch : {}),
      });
      runtimeState.prefs = savePrefs(context, { ...runtimeState.prefs, cameraConfig: merged });
      if (patch && typeof patch === 'object' && Array.isArray(patch.plans)) {
        const orphanedVibeIds = collectOrphanedVibeIds(prevCameraConfig, merged);
        for (const vid of orphanedVibeIds) {
          deleteVibeVaultRecord(vid).catch(() => {});
        }
      }
      renderAll();
    },

    onRefreshImageBackend: () => {
      const context = getHostContext();
      runtimeState.imageStatus = probeImageBackendStatus({ globalObj: globalThis, context });
      const bbi = runtimeState.imageStatus.baibai;
      const artistsCount = runtimeState.imageStatus.baibaiArtists?.artistPresets?.length || 0;
      notifyIsland(
        bbi.available
          ? `已刷新：柏宝绘(${bbi.backend || 'NAI'}) · 外貌库 ${runtimeState.imageStatus.baibaiCharacterCount} 人 · 画师串 ${artistsCount} 条`
          : '已刷新生图插件状态',
        bbi.available ? 'success' : 'info'
      );
      renderAll();
    },

    onGenerateAvatar: async ({ targetKey = '__self__', targetMeta = {}, userDirection = '', styleMode = '', rerollImageOnly = false } = {}) => {
      if (
        runtimeState.isGenerating
        || runtimeState.liveFrameGenerating
        || runtimeState.cameraTask.batchRunning
        || runtimeState.cameraTask.activeTargetKey
      ) {
        notifyIsland('上一轮后台请求或头像拍摄仍在进行中，请稍候', 'info');
        return { ok: false, busy: true };
      }
      const context = getHostContext();
      const startChatKey = getChatKey(context);
      const camCfg = sanitizeCameraConfig(runtimeState.prefs.cameraConfig);
      const effectiveStyle = styleMode || camCfg.avatarStyleMode || 'realistic_vibe';
      const cleanKey = normalizeCustomAvatarKey(targetKey);
      if (!cleanKey) return { ok: false, error: '无效的头像目标' };

      const isRerollOnly = Boolean(rerollImageOnly);
      const targetName = String(targetMeta?.name || cleanKey).trim();
      const abortCtrl = typeof AbortController === 'function' ? new AbortController() : null;
      runtimeState.cameraTask.activeTargetKey = cleanKey;
      runtimeState.cameraTask.abortController = abortCtrl;
      const genEpoch = acquireGenerationLock(
        isRerollOnly
          ? `正在用原提示词重Roll「${targetName}」头像…`
          : `正在为「${targetName}」生成头像…`
      );
      renderAll();

      try {
        const res = await generateSingleAvatarFlow({
          context,
          expectedChatKey: startChatKey,
          targetKey: cleanKey,
          targetMeta,
          userDirection,
          styleMode: effectiveStyle,
          rerollImageOnly: isRerollOnly,
          signal: abortCtrl?.signal,
        });
        if (getChatKey(getHostContext()) !== startChatKey || res?.abortedByChatSwitch) {
          return { ok: false, abortedByChatSwitch: true };
        }
        if (res.ok) {
          notifyIsland(
            isRerollOnly && res.usedCachedSpec
              ? `已用原提示词重Roll新头像（${targetName}）`
              : `「${targetName}」头像已显影并应用到本聊天`,
            'success'
          );
        } else if (res.error) {
          notifyIsland(res.error, 'error');
        }
        return res;
      } finally {
        let shouldRender = false;
        if (runtimeState.cameraTask.abortController === abortCtrl) {
          runtimeState.cameraTask.activeTargetKey = '';
          runtimeState.cameraTask.abortController = null;
          shouldRender = true;
        }
        if (releaseGenerationLock(genEpoch)) shouldRender = true;
        if (shouldRender) renderAll();
      }
    },

    onBatchGenerateAvatars: async ({ targets = [], styleMode = '' } = {}) => {
      if (!Array.isArray(targets) || targets.length === 0) return;
      if (
        runtimeState.isGenerating
        || runtimeState.liveFrameGenerating
        || runtimeState.cameraTask.batchRunning
        || runtimeState.cameraTask.activeTargetKey
      ) {
        notifyIsland('上一轮后台请求或头像拍摄仍在进行中，请稍候', 'info');
        return;
      }
      const context = getHostContext();
      const startChatKey = getChatKey(context);
      const camCfg = sanitizeCameraConfig(runtimeState.prefs.cameraConfig);
      const effectiveStyle = styleMode || camCfg.avatarStyleMode || 'realistic_vibe';
      const abortCtrl = typeof AbortController === 'function' ? new AbortController() : null;

      runtimeState.cameraTask.batchRunning = true;
      runtimeState.cameraTask.batchDone = 0;
      runtimeState.cameraTask.batchTotal = targets.length;
      runtimeState.cameraTask.abortController = abortCtrl;
      const genEpoch = acquireGenerationLock('');
      renderAll();

      let successCount = 0;
      let failCount = 0;
      let switchedChat = false;
      try {
        for (let i = 0; i < targets.length; i += 1) {
          if (getChatKey(getHostContext()) !== startChatKey) {
            switchedChat = true;
            break;
          }
          if (abortCtrl?.signal?.aborted) break;
          const t = targets[i];
          const cleanKey = normalizeCustomAvatarKey(t?.targetKey);
          if (!cleanKey) continue;
          const tName = String(t?.targetMeta?.name || cleanKey).trim();
          runtimeState.cameraTask.batchDone = i + 1;
          runtimeState.cameraTask.activeTargetKey = cleanKey;
          runtimeState.cameraTask.batchLabel = `正在生成 ${i + 1}/${targets.length}：${tName}…`;
          runtimeState.generatingLabel = runtimeState.cameraTask.batchLabel;
          renderAll();

          const res = await generateSingleAvatarFlow({
            context,
            expectedChatKey: startChatKey,
            targetKey: cleanKey,
            targetMeta: t?.targetMeta || {},
            userDirection: t?.userDirection || '',
            styleMode: effectiveStyle,
            signal: abortCtrl?.signal,
          });
          if (res?.abortedByChatSwitch || getChatKey(getHostContext()) !== startChatKey) {
            switchedChat = true;
            break;
          }
          if (res.ok) successCount += 1;
          else failCount += 1;
        }
        if (!switchedChat && getChatKey(getHostContext()) === startChatKey) {
          const cancelled = Boolean(abortCtrl?.signal?.aborted);
          notifyIsland(
            cancelled
              ? `已取消批量头像生成（已完成 ${successCount} 张）`
              : `全员头像生成完成：成功 ${successCount} 张${failCount > 0 ? `，失败 ${failCount} 张` : ''}`,
            failCount > 0 && successCount === 0 ? 'error' : 'success'
          );
        }
      } finally {
        let shouldRender = false;
        if (runtimeState.cameraTask.abortController === abortCtrl) {
          runtimeState.cameraTask.batchRunning = false;
          runtimeState.cameraTask.batchDone = 0;
          runtimeState.cameraTask.batchTotal = 0;
          runtimeState.cameraTask.batchLabel = '';
          runtimeState.cameraTask.activeTargetKey = '';
          runtimeState.cameraTask.abortController = null;
          shouldRender = true;
        }
        if (releaseGenerationLock(genEpoch)) shouldRender = true;
        if (shouldRender) renderAll();
      }
    },

    onCancelBatchAvatars: () => {
      if (runtimeState.cameraTask.abortController) {
        try { runtimeState.cameraTask.abortController.abort(); } catch { /* ignore */ }
      }
      notifyIsland('正在取消后续头像生成…', 'info');
    },

    onResetChatAvatar: ({ targetKey = '' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState = removeChatAvatar(runtimeState.chatState, { key: targetKey });
      saveChatState(context, runtimeState.chatState);
      notifyIsland('已恢复默认头像（历史图保留在相册中）', 'info');
      renderAll();
    },

    onResetAllChatAvatars: () => {
      const context = getHostContext();
      runtimeState.chatState = clearAllChatAvatars(runtimeState.chatState);
      saveChatState(context, runtimeState.chatState);
      notifyIsland('已清除本聊天全部专属头像，恢复默认', 'info');
      renderAll();
    },

    onUpsertChatAppearance: ({ key = '', name = '', tag = '', nl = '', source = 'manual' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState = upsertChatAppearance(runtimeState.chatState, {
        key,
        name,
        tag,
        nl,
        source: source === 'auto' ? 'auto' : 'manual',
      });
      saveChatState(context, runtimeState.chatState);
      notifyIsland(`已锁定「${name || key}」在本聊天的固定外貌锚点`, 'success');
      renderAll();
    },

    onDeleteChatAppearance: ({ key = '', name = '' } = {}) => {
      const context = getHostContext();
      runtimeState.chatState = deleteChatAppearance(runtimeState.chatState, { key, name });
      saveChatState(context, runtimeState.chatState);
      notifyIsland(`已清空「${name || key}」在本聊天的外貌锚点`, 'info');
      renderAll();
    },

    onDevelopMedia: async (payload = {}) => {
      const context = getHostContext();
      const camCfg = sanitizeCameraConfig(runtimeState.prefs.cameraConfig);
      const imageStatus = probeImageBackendStatus({ globalObj: globalThis, context });
      runtimeState.imageStatus = imageStatus;
      const chatKey = getChatKey(context);
      const appId = String(payload.appId || 'weibo');
      const planSlot = appId === 'live' ? 'live' : 'social';
      const activeMediaPlan = resolveActiveImagePlan(camCfg, planSlot);
      const selectedMediaPlanId = appId === 'live' ? camCfg.livePlanId : camCfg.socialPlanId;
      const selectedMediaArtistId = appId === 'live'
        ? (camCfg.liveArtistId || camCfg.socialArtistId)
        : camCfg.socialArtistId;
      const mediaIndex = Math.max(0, Number(payload.mediaIndex) || 0);
      const caption = String(payload.caption || '').trim() || '手机日常配图';
      const rerollImageOnly = Boolean(payload.rerollImageOnly);
      const resolvedPostId = payload.postId
        || (appId === 'live' ? (runtimeState.chatState.apps.live?.activeRoomId || 'live_room') : '');

      try {
        let genSpec = null;
        let usedCachedSpec = false;

        if (payload.directPrompt && String(payload.directPrompt).trim()) {
          genSpec = {
            size: payload.directSize || 'portrait',
            prompt: String(payload.directPrompt).trim(),
            nl: '',
            negative: String(payload.directNegative || '').trim(),
            characters: [],
            baseAppearances: [],
          };
        } else if (rerollImageOnly) {
          const cachedSpec = findRerollSpecForTarget(runtimeState.chatState, {
            kind: appId === 'imessage' ? 'imessage' : 'social',
            appId,
            postId: resolvedPostId,
            commentId: payload.commentId || '',
            messageId: payload.messageId || '',
            mediaIndex,
            currentUrl: payload.currentUrl || '',
          });
          if (cachedSpec) {
            genSpec = {
              ...cachedSpec,
              baseAppearances: [],
            };
            usedCachedSpec = true;
          } else {
            notifyIsland('未找到该图的缓存提示词，已自动为你走预设生成新词并出图', 'info');
          }
        }

        if (!genSpec) {
          const mediaTaggerContext = buildMediaTaggerContext({
            appId,
            chatState: runtimeState.chatState,
            context,
            charName: getCharName(context),
            userName: getUserName(context),
            userPersona: getUserPersona(context),
            target: {
              postId: resolvedPostId,
              commentId: payload.commentId || '',
              isStory: Boolean(payload.isStory),
              messageId: payload.messageId,
              contactId: payload.contactId,
              contactName: payload.contactName,
              authorName: payload.authorName,
              authorHandle: payload.authorHandle,
              isPlayerPost: Boolean(payload.isPlayerPost),
              isAltAccount: Boolean(payload.isAltAccount),
              mediaIndex,
              totalMediaCount: Number(payload.totalMediaCount) || 1,
              caption,
            },
            imageStatus,
            channel: camCfg.channel,
            selectedPlan: activeMediaPlan.plan,
            selectedArtistId: selectedMediaArtistId,
            cameraConfig: camCfg,
            userDirection: payload.userDirection || '',
          });

          const ctxPack = await prepareAppPromptContext('media_tagger', context, {
            includeContactsByDefault: false,
            mediaTaggerContext,
          });
          if (getChatKey(getHostContext()) !== chatKey) {
            return { ok: false, error: '已切换聊天角色卡，放弃写入旧画面' };
          }
          const basePrompts = buildStandaloneMediaTaggerPrompt({
            sceneKind: mediaTaggerContext.sceneKind,
            targetCaption: mediaTaggerContext.targetCaption,
            userDirection: mediaTaggerContext.userDirection,
          });
          const presetApplied = ctxPack.finalizePrompts(basePrompts);
          recordPromptTrace({
            appId: 'media_tagger',
            label: `配图显影 · ${mediaTaggerContext.sceneKind}`,
            routeSummary: describePresetApiConfig(runtimeState.prefs, 'media_tagger'),
            orderedPrompts: presetApplied.orderedPrompts,
          });
          const rawOut = await runBackgroundGeneration({
            orderedPrompts: presetApplied.orderedPrompts,
            apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'media_tagger'),
            sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
            context,
            tavernHelper: globalThis.TavernHelper,
          });
          const parsed = parseImageGenPromptOutput(rawOut, { defaultTagType: 'image', defaultSize: 'portrait' });
          if (!parsed.ok) {
            return { ok: false, error: parsed.error || '写词失败：未能解析出 <cp_image_gen> 数据块' };
          }
          genSpec = parsed;

          // Auto-lock newly generated base appearances into chatState.appearances
          if (getChatKey(getHostContext()) !== chatKey) {
            return { ok: false, error: '已切换聊天角色卡，放弃写入旧画面' };
          }
          const autoApp = applyAutoAppearancesFromParsed(runtimeState.chatState, {
            baseAppearances: parsed.baseAppearances,
            characters: parsed.characters,
            baibaiCharacters: imageStatus.baibaiCharacters,
            userName: getUserName(getHostContext() || context),
          });
          if (autoApp.changed) {
            runtimeState.chatState = autoApp.state;
            saveChatState(getHostContext() || context, runtimeState.chatState);
          }
        }

        const imgRes = await generateImageViaBridge({
          channel: camCfg.channel,
          prompt: genSpec.prompt,
          nl: genSpec.nl,
          negative: genSpec.negative,
          characters: genSpec.characters,
          size: genSpec.size,
          seed: undefined,
          forceRandomSeed: Boolean(rerollImageOnly),
          cameraConfig: camCfg,
          selectedPlanId: selectedMediaPlanId,
          selectedArtistId: selectedMediaArtistId,
          globalObj: globalThis,
          context,
        });

        if (getChatKey(getHostContext()) !== chatKey) {
          return { ok: false, error: '已切换聊天角色卡，放弃写入旧画面' };
        }

        const compressed = await compressGeneratedImageDataUrl(imgRes.dataUrl, {
          compressionMode: camCfg.compressionMode,
          isAvatar: false,
        });
        const uploaded = await uploadCyberPhoneImage({
          context,
          base64: compressed.base64,
          format: compressed.format || imgRes.format,
          dataUrl: compressed.dataUrl,
          filenamePrefix: `cp_${appId}`,
        });
        if (!uploaded.ok || !uploaded.url) {
          return { ok: false, error: '保存显影图片失败' };
        }

        if (getChatKey(getHostContext()) !== chatKey) {
          cleanupOrphanUploadedDiskPaths(context, uploaded.diskPath);
          return { ok: false, abortedByChatSwitch: true, error: '已切换聊天角色卡，放弃写入旧画面' };
        }

        const mediaThumbFields = (camCfg.compressionMode === 'original_png' || (compressed.byteSize || 0) > 72 * 1024)
          ? await buildUploadedThumbnailFields({
              context,
              sourceDataUrl: compressed.dataUrl || imgRes.dataUrl,
              sourceByteSize: compressed.byteSize || 0,
              allowOfflineInline: Boolean(uploaded.offlineFallback),
            })
          : { thumbUrl: '', thumbDiskPath: '' };
        if (getChatKey(getHostContext()) !== chatKey) {
          cleanupOrphanUploadedDiskPaths(context, uploaded.diskPath, mediaThumbFields.thumbDiskPath);
          return { ok: false, abortedByChatSwitch: true, error: '已切换聊天角色卡，放弃写入旧画面' };
        }

        // Synchronously commit URL + Photos record together after all awaits & chatKey verification pass
        let nextState = runtimeState.chatState;
        if (appId === 'weibo') {
          nextState = setWeiboPostGeneratedImage(nextState, {
            postId: payload.postId,
            mediaIndex,
            url: uploaded.url,
          });
        } else if (appId === 'wechat') {
          nextState = setWeChatMomentImageUrl(nextState, {
            momentId: payload.postId,
            mediaIndex,
            url: uploaded.url,
          });
        } else if (appId === 'x') {
          nextState = setXPostMediaUrl(nextState, {
            postId: payload.postId,
            mediaIndex,
            url: uploaded.url,
          });
        } else if (appId === 'facebook') {
          nextState = setFacebookMediaUrl(nextState, {
            postId: payload.postId,
            commentId: payload.commentId || '',
            mediaIndex,
            url: uploaded.url,
          });
        } else if (appId === 'forum') {
          nextState = setRedditPostGeneratedMedia(nextState, {
            postId: payload.postId,
            mediaIndex,
            url: uploaded.url,
          });
        } else if (appId === 'imessage') {
          nextState = setIMessageGeneratedImage(nextState, {
            contactId: payload.contactId || '',
            contactName: payload.contactName || '',
            messageId: payload.messageId || payload.postId,
            url: uploaded.url,
          });
        } else if (appId === 'live') {
          const pinnedLiveRoomId =
            (resolvedPostId && resolvedPostId !== 'live_room' ? resolvedPostId : payload.postId) ||
            nextState.apps.live?.activeRoomId ||
            '';
          nextState = setLiveRoomFrameUrl(nextState, {
            roomId: pinnedLiveRoomId,
            url: uploaded.url,
          });
        }

        // Always append to current chat Photos (never auto-delete previous re-rolls)
        const appended = appendPhotoRecord(nextState, {
          url: uploaded.url,
          diskPath: uploaded.diskPath,
          thumbUrl: mediaThumbFields.thumbUrl,
          thumbDiskPath: mediaThumbFields.thumbDiskPath,
          originChatKey: chatKey,
          kind: appId === 'imessage' ? 'imessage' : 'social',
          sourceApp: appId,
          sourcePostId: payload.messageId || resolvedPostId || '',
          sourceCommentId: payload.commentId || '',
          sourceContactId: payload.contactId || '',
          sourceContactName: payload.contactName || '',
          mediaIndex,
          title: payload.authorName || appId,
          caption,
          prompt: imgRes.finalPrompt,
          rawPrompt: genSpec.prompt,
          nl: genSpec.nl || imgRes.finalNl,
          negative: imgRes.finalNegative,
          rawNegative: genSpec.negative,
          characters: genSpec.characters || [],
          artistName: imgRes.artistName || '',
          seed: imgRes.seed,
          backend: imgRes.backend,
          format: uploaded.format,
          size: genSpec.size,
          byteSize: compressed.byteSize || 0,
          createdAt: Date.now(),
        });
        runtimeState.chatState = appended.state;
        saveChatState(getHostContext() || context, runtimeState.chatState);
        notifyIsland(
          rerollImageOnly && usedCachedSpec
            ? '已用原提示词重Roll新图，并存入相册'
            : '配图显影完成，已存入本聊天相册',
          'success'
        );
        renderAll();

        return {
          ok: true,
          url: uploaded.url,
          prompt: imgRes.finalPrompt,
          rawPrompt: genSpec.prompt,
          negative: imgRes.finalNegative,
          rawNegative: genSpec.negative,
          size: genSpec.size,
          usedCachedSpec,
        };
      } catch (err) {
        if (getChatKey(getHostContext()) !== chatKey) {
          return { ok: false, abortedByChatSwitch: true };
        }
        const msg = err instanceof Error ? err.message : String(err);
        notifyIsland(msg || '配图显影失败', 'error');
        return { ok: false, error: msg || '配图显影失败' };
      }
    },

    onDeletePhotos: async ({ photoIds = [], deleteLocalDisk = false, deleteInheritedDisk = false } = {}) => {
      const context = getHostContext();
      const chatKey = getChatKey(context);
      const metadata = context?.chatMetadata;
      const removed = removePhotoRecords(runtimeState.chatState, photoIds, { currentChatKey: chatKey });
      if (!removed.removedItems.length) return { ok: false };
      const result = await commitPhoneChange(context, removed.state);
      if (!result.ok) return result;

      // Imported metadata must not turn an album action into deletion of an unrelated file.
      const selectedUrls = new Set(removed.removedItems.flatMap(item => [item.url, item.thumbUrl]));
      const diskTargets = new Set([
        ...(deleteLocalDisk === true ? removed.diskPathsToDeleteLocal : []),
        ...(deleteInheritedDisk === true ? removed.diskPathsInherited : []),
      ].filter(dp => /^user\/images\/st_cyber_phone\/cp_[A-Za-z0-9_.-]+$/.test(dp)
        && (selectedUrls.has('/' + dp) || selectedUrls.has(dp))));
      let physicalDeleted = 0;
      const stillHere = () => getChatKey(getHostContext()) === chatKey
        && getHostContext()?.chatMetadata === metadata;
      for (const dp of diskTargets) {
        if (!stillHere()) break;
        const res = await deleteCyberPhoneImage({ context, diskPath: dp });
        if (res.ok && res.deleted) physicalDeleted += 1;
      }
      if (stillHere()) {
        const detail = diskTargets.size
          ? '已删除磁盘文件 ' + physicalDeleted + '/' + diskTargets.size + ' 个'
          : '磁盘文件保留';
        notifyIsland('已移除 ' + removed.removedItems.length + ' 张照片，' + detail, 'info');
        renderAll();
      }
      return { ok: true, physicalDeleted };
    },

    onReapplyPhoto: ({ photoId = '' } = {}) => {
      const context = getHostContext();
      const res = reapplyPhotoRecord(runtimeState.chatState, photoId);
      if (!res.ok) {
        notifyIsland(res.message || '重新应用失败', 'error');
        return;
      }
      runtimeState.chatState = res.state;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      notifyIsland(res.message || '已重新应用', 'success');
      renderAll();
    },

    onToggleFavoritePhoto: ({ photoIds = [], photoId = '', favorite = undefined } = {}) => {
      const ids = Array.isArray(photoIds) && photoIds.length > 0 ? photoIds : (photoId ? [photoId] : []);
      if (ids.length === 0) return;
      const context = getHostContext();
      const res = togglePhotoRecordsFavorite(runtimeState.chatState, ids, favorite);
      if (res.changedCount <= 0) return;
      runtimeState.chatState = res.state;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      notifyIsland(
        ids.length > 1
          ? (res.favorite ? `已将 ${ids.length} 张照片加入个人收藏` : `已取消 ${ids.length} 张照片的收藏`)
          : (res.favorite ? '已加入个人收藏' : '已取消收藏'),
        'info'
      );
      renderAll();
    },

    onUploadLocalPhotos: async ({ files = [] } = {}) => {
      const list = Array.isArray(files) ? files.slice(0, 12) : [];
      if (list.length === 0) {
        return { ok: false, importedIds: [], count: 0, recognizedMetaCount: 0, error: '未选择可导入的图片' };
      }

      const context = getHostContext();
      const chatKey = getChatKey(context);
      const batchUploadedDiskPaths = [];
      const stagedPhotoPayloads = [];

      for (const file of list) {
        if (!file || typeof file !== 'object') continue;
        const safeDataUrl = sanitizeGeneratedImageUrl(String(file.dataUrl || ''), { maxDataLen: 30000000 });
        if (!safeDataUrl || !safeDataUrl.startsWith('data:image/')) continue;

        const fmtMatch = /^data:image\/(png|webp|jpeg|jpg|gif);base64,/i.exec(safeDataUrl);
        const fmt = fmtMatch ? fmtMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'png';
        const meta = extractEmbeddedPngMetadata(safeDataUrl);

        // Lossless disk upload — never pass through lossy WebP compression
        const uploaded = await uploadCyberPhoneImage({
          context,
          base64: safeDataUrl,
          format: fmt,
          dataUrl: safeDataUrl,
          filenamePrefix: 'cp_upload',
        });
        if (uploaded?.diskPath) {
          batchUploadedDiskPaths.push(uploaded.diskPath);
        }

        if (getChatKey(getHostContext()) !== chatKey) {
          cleanupOrphanUploadedDiskPaths(context, ...batchUploadedDiskPaths);
          return { ok: false, importedIds: [], error: '已切换聊天角色卡，已中止导入' };
        }
        if (!uploaded.ok || !uploaded.url) continue;

        const cleanTitle = String(file.name || '')
          .trim()
          .replace(/\.(png|webp|jpg|jpeg|gif)$/i, '')
          .trim()
          .slice(0, 80) || '本地导入图片';

        const commaIdx = safeDataUrl.indexOf(',');
        const b64Len = commaIdx >= 0 ? (safeDataUrl.length - commaIdx - 1) : safeDataUrl.length;
        const rawByteSize = Number(file.byteSize);
        const byteSize = Number.isFinite(rawByteSize) && rawByteSize > 0
          ? Math.round(rawByteSize)
          : Math.round(b64Len * 0.75);

        // Generate lightweight 320px WebP thumbnail alongside the untouched lossless original
        const uploadThumbFields = await buildUploadedThumbnailFields({
          context,
          sourceDataUrl: safeDataUrl,
          sourceByteSize: byteSize,
          allowOfflineInline: Boolean(uploaded.offlineFallback),
        });
        if (uploadThumbFields?.thumbDiskPath) {
          batchUploadedDiskPaths.push(uploadThumbFields.thumbDiskPath);
        }
        if (getChatKey(getHostContext()) !== chatKey) {
          cleanupOrphanUploadedDiskPaths(context, ...batchUploadedDiskPaths);
          return { ok: false, importedIds: [], error: '已切换聊天角色卡，已中止导入' };
        }

        stagedPhotoPayloads.push({
          hasEmbeddedMetadata: Boolean(meta.hasEmbeddedMetadata),
          record: {
            url: uploaded.url,
            diskPath: uploaded.diskPath,
            thumbUrl: uploadThumbFields.thumbUrl,
            thumbDiskPath: uploadThumbFields.thumbDiskPath,
            originChatKey: chatKey,
            kind: 'upload',
            sourceApp: 'upload',
            title: cleanTitle,
            prompt: meta.prompt || '',
            rawPrompt: meta.prompt || '',
            negative: meta.negative || '',
            rawNegative: '',
            characters: meta.characters || [],
            seed: meta.seed,
            backend: meta.backend || '本地导入',
            format: uploaded.format || fmt,
            size: meta.size || uploadThumbFields.inferredSize || '',
            width: uploadThumbFields.width || meta.width || 0,
            height: uploadThumbFields.height || meta.height || 0,
            byteSize,
            createdAt: Date.now(),
          },
        });
      }

      if (getChatKey(getHostContext()) !== chatKey) {
        cleanupOrphanUploadedDiskPaths(context, ...batchUploadedDiskPaths);
        return { ok: false, importedIds: [], error: '已切换聊天角色卡，已中止导入' };
      }

      if (stagedPhotoPayloads.length === 0) {
        notifyIsland('未能导入有效图片（仅支持 PNG / JPG / WebP / GIF）', 'error');
        return { ok: false, importedIds: [], count: 0, recognizedMetaCount: 0, error: '未能导入有效图片' };
      }

      const importedIds = [];
      let recognizedMetaCount = 0;
      let nextState = runtimeState.chatState;
      for (const item of stagedPhotoPayloads) {
        const appended = appendPhotoRecord(nextState, item.record);
        nextState = appended.state;
        if (appended.item?.id) {
          importedIds.push(appended.item.id);
          if (item.hasEmbeddedMetadata) recognizedMetaCount += 1;
        }
      }
      runtimeState.chatState = nextState;
      saveChatState(getHostContext() || context, runtimeState.chatState);
      renderAll();
      notifyIsland(
        recognizedMetaCount > 0
          ? `已导入 ${importedIds.length} 张照片（已识别内嵌提示词，可一键导出无元数据净图）`
          : `已导入 ${importedIds.length} 张照片至本聊天相册`,
        'success'
      );
      return {
        ok: true,
        importedIds,
        count: importedIds.length,
        recognizedMetaCount,
      };
    },
  };
}

async function generateSingleAvatarFlow({
  context,
  expectedChatKey = '',
  targetKey,
  targetMeta = {},
  userDirection = '',
  styleMode = 'realistic_vibe',
  rerollImageOnly = false,
  signal = undefined,
}) {
  const camCfg = sanitizeCameraConfig(runtimeState.prefs.cameraConfig);
  const imageStatus = probeImageBackendStatus({ globalObj: globalThis, context });
  runtimeState.imageStatus = imageStatus;
  const chatKey = String(expectedChatKey || getChatKey(context));
  const targetName = String(targetMeta?.name || targetKey).trim();

  try {
    let usedSpec = null;
    let usedCachedSpec = false;

    if (Boolean(rerollImageOnly)) {
      const cachedSpec = findRerollSpecForTarget(runtimeState.chatState, {
        kind: 'avatar',
        avatarTargetKey: targetKey,
        currentUrl: runtimeState.chatState.avatars?.[targetKey] || '',
      });
      if (cachedSpec) {
        usedSpec = {
          ...cachedSpec,
          size: 'square',
          baseAppearances: [],
        };
        usedCachedSpec = true;
      } else {
        notifyIsland('未找到该头像的原提示词记录，已自动走预设重写并拍摄', 'info');
      }
    }

    if (!usedSpec) {
      const activeAvatarPlan = resolveActiveImagePlan(camCfg, 'avatar');
      const avatarStudioContext = buildAvatarStudioContext({
        targetKey,
        targetMeta,
        chatState: runtimeState.chatState,
        context,
        charName: getCharName(context),
        userName: getUserName(context),
        userPersona: getUserPersona(context),
        styleMode,
        imageStatus,
        channel: camCfg.channel,
        selectedPlan: activeAvatarPlan.plan,
        selectedArtistId: camCfg.avatarArtistId,
        cameraConfig: camCfg,
        userDirection,
      });
      const ctxPack = await prepareAppPromptContext('avatar_studio', context, {
        includeContactsByDefault: false,
        avatarStudioContext,
      });
      if (getChatKey(getHostContext()) !== chatKey) {
        return { ok: false, abortedByChatSwitch: true, error: '已切换聊天角色卡，放弃写入旧头像' };
      }
      const basePrompts = buildStandaloneAvatarStudioPrompt({
        targetName,
        styleMode,
        userDirection,
      });
      const presetApplied = ctxPack.finalizePrompts(basePrompts);
      recordPromptTrace({
        appId: 'avatar_studio',
        label: `头像工坊 · ${targetName}`,
        routeSummary: describePresetApiConfig(runtimeState.prefs, 'avatar_studio'),
        orderedPrompts: presetApplied.orderedPrompts,
      });

      const rawOut = await runBackgroundGeneration({
        orderedPrompts: presetApplied.orderedPrompts,
        apiConfig: resolvePresetApiConfig(runtimeState.prefs, 'avatar_studio'),
        sampling: resolveSafeBackgroundSampling(presetApplied.sampling, context, null, 8192),
        context,
        tavernHelper: globalThis.TavernHelper,
      });
      if (signal?.aborted) return { ok: false, error: '已取消头像生成' };

      const parsed = parseImageGenPromptOutput(rawOut, { defaultTagType: 'avatar', defaultSize: 'square' });
      if (!parsed.ok) {
        return { ok: false, error: parsed.error || '未能解析出 <cp_avatar_gen> 头像提示词' };
      }

      if (getChatKey(getHostContext()) !== chatKey) {
        return { ok: false, abortedByChatSwitch: true, error: '已切换聊天角色卡，放弃写入旧外貌锚点' };
      }
      // Auto-lock newly generated base appearance into chatState.appearances
      const liveCtxForApp = getHostContext() || context;
      const autoApp = applyAutoAppearancesFromParsed(runtimeState.chatState, {
        baseAppearances: parsed.baseAppearances,
        characters: parsed.characters,
        baibaiCharacters: imageStatus.baibaiCharacters,
        fallbackTargetKey: targetKey,
        fallbackTargetName: targetName,
        userName: getUserName(liveCtxForApp),
      });
      if (autoApp.changed) {
        runtimeState.chatState = autoApp.state;
        saveChatState(liveCtxForApp, runtimeState.chatState);
      }

      usedSpec = parsed;
    }

    const imgRes = await generateImageViaBridge({
      channel: camCfg.channel,
      prompt: usedSpec.prompt,
      nl: usedSpec.nl,
      negative: usedSpec.negative,
      characters: usedSpec.characters,
      size: 'square',
      seed: undefined,
      forceRandomSeed: Boolean(rerollImageOnly),
      cameraConfig: camCfg,
      selectedPlanId: camCfg.avatarPlanId,
      selectedArtistId: camCfg.avatarArtistId,
      globalObj: globalThis,
      context,
      signal,
    });
    if (signal?.aborted) return { ok: false, error: '已取消头像生成' };
    if (getChatKey(getHostContext()) !== chatKey) {
      return { ok: false, abortedByChatSwitch: true, error: '已切换聊天角色卡，放弃写入旧头像' };
    }

    const compressed = await compressGeneratedImageDataUrl(imgRes.dataUrl, {
      compressionMode: camCfg.compressionMode,
      isAvatar: true,
    });
    const uploaded = await uploadCyberPhoneImage({
      context,
      base64: compressed.base64,
      format: compressed.format || imgRes.format,
      dataUrl: compressed.dataUrl,
      filenamePrefix: 'cp_av',
    });
    if (!uploaded.ok || !uploaded.url) {
      return { ok: false, error: '头像保存失败' };
    }
    if (getChatKey(getHostContext()) !== chatKey) {
      cleanupOrphanUploadedDiskPaths(context, uploaded.diskPath);
      return { ok: false, abortedByChatSwitch: true, error: '已切换聊天角色卡，放弃写入旧头像' };
    }
    if (signal?.aborted) {
      cleanupOrphanUploadedDiskPaths(context, uploaded.diskPath);
      return { ok: false, error: '已取消头像生成' };
    }

    const avThumbFields = (camCfg.compressionMode === 'original_png' || (compressed.byteSize || 0) > 72 * 1024)
      ? await buildUploadedThumbnailFields({
          context,
          sourceDataUrl: compressed.dataUrl || imgRes.dataUrl,
          sourceByteSize: compressed.byteSize || 0,
          allowOfflineInline: Boolean(uploaded.offlineFallback),
        })
      : { thumbUrl: '', thumbDiskPath: '' };

    if (getChatKey(getHostContext()) !== chatKey) {
      cleanupOrphanUploadedDiskPaths(context, uploaded.diskPath, avThumbFields.thumbDiskPath);
      return { ok: false, abortedByChatSwitch: true, error: '已切换聊天角色卡，放弃写入旧头像' };
    }
    if (signal?.aborted) {
      cleanupOrphanUploadedDiskPaths(context, uploaded.diskPath, avThumbFields.thumbDiskPath);
      return { ok: false, error: '已取消头像生成' };
    }

    runtimeState.chatState = setChatAvatar(runtimeState.chatState, { key: targetKey, url: uploaded.url });
    const appended = appendPhotoRecord(runtimeState.chatState, {
      url: uploaded.url,
      diskPath: uploaded.diskPath,
      thumbUrl: avThumbFields.thumbUrl,
      thumbDiskPath: avThumbFields.thumbDiskPath,
      originChatKey: chatKey,
      kind: 'avatar',
      sourceApp: 'camera',
      avatarTargetKey: targetKey,
      title: targetName,
      caption: `${targetName} · ${styleMode === 'portrait_face' ? '露脸肖像头像' : '真实网感头像'}`,
      prompt: imgRes.finalPrompt,
      rawPrompt: usedSpec.prompt,
      nl: usedSpec.nl || imgRes.finalNl,
      negative: imgRes.finalNegative,
      rawNegative: usedSpec.negative,
      characters: usedSpec.characters || [],
      artistName: imgRes.artistName || '',
      seed: imgRes.seed,
      backend: imgRes.backend,
      format: uploaded.format,
      size: 'square',
      byteSize: compressed.byteSize || 0,
      createdAt: Date.now(),
    });
    runtimeState.chatState = appended.state;
    saveChatState(getHostContext() || context, runtimeState.chatState);
    renderAll();
    return { ok: true, url: uploaded.url, usedCachedSpec };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function syncSettingsDrawerUI(vm) {
  const doc = globalThis.document;
  if (!doc) return;
  const root = doc.getElementById(SETTINGS_CONTAINER_ID);
  if (!root) return;

  const chkCurrent = root.querySelector('#st_cp_toggle_current_char');
  const chkAll = root.querySelector('#st_cp_toggle_all_chars');
  const chkInject = root.querySelector('#st_cp_toggle_inject_context');
  const selMode = root.querySelector('#st_cp_select_shell_mode');
  const selOrbStyle = root.querySelector('#st_cp_select_orb_style');
  const modelStatus = root.querySelector('#st_cp_model_status_text');

  if (chkCurrent) chkCurrent.checked = Boolean(vm.isEnabledForCurrentChar);
  if (chkAll) chkAll.checked = vm.prefs.enabledScope === 'all';
  if (chkInject) chkInject.checked = vm.prefs.injectMainContext !== false;
  if (selMode) selMode.value = vm.prefs.shellMode;
  if (selOrbStyle) selOrbStyle.value = vm.prefs.orbStyle || 'tab';
  if (modelStatus) modelStatus.textContent = describeApiConfig(vm.prefs.apiConfig);
}

async function mountSettingsDrawer(callbacks) {
  const doc = globalThis.document;
  if (!doc) return;
  const hostContainer = doc.querySelector('#extensions_settings2') || doc.querySelector('#extensions_settings');
  if (!hostContainer) return;

  const existing = doc.getElementById(SETTINGS_CONTAINER_ID);
  if (existing) existing.remove();

  let htmlText = '';
  try {
    const res = await fetch(new URL('./settings.html', import.meta.url));
    if (res.ok) {
      htmlText = await res.text();
    }
  } catch {
    htmlText = '';
  }

  let settingsNode = null;
  if (htmlText) {
    const cleanHtml = typeof globalThis.DOMPurify?.sanitize === 'function'
      ? globalThis.DOMPurify.sanitize(htmlText)
      : htmlText;
    const parser = new DOMParser();
    const parsedDoc = parser.parseFromString(cleanHtml, 'text/html');
    const parsedRoot = parsedDoc.getElementById(SETTINGS_CONTAINER_ID);
    if (parsedRoot) {
      settingsNode = doc.importNode(parsedRoot, true);
    }
  }

  if (!settingsNode) {
    // Minimal safe DOM fallback if settings.html fetch fails
    settingsNode = doc.createElement('div');
    settingsNode.id = SETTINGS_CONTAINER_ID;
    const btn = doc.createElement('button');
    btn.id = 'st_cp_btn_open';
    btn.type = 'button';
    btn.className = 'menu_button';
    btn.textContent = '打开赛博小手机';
    settingsNode.appendChild(btn);
  }

  hostContainer.appendChild(settingsNode);

  const onOpenClick = () => {
    const context = getHostContext();
    const charKey = getCharacterKey(context);
    if (!isEnabledForCharacter(runtimeState.prefs, charKey)) {
      callbacks.onToggleEnabledForChar(true, charKey ? undefined : 'all');
      notifyIsland(charKey ? '已为当前角色启用赛博小手机' : '已启用赛博小手机', 'success');
    }
    callbacks.onToggleOpen(true);
  };
  const onResetOrbClick = () => {
    callbacks.onSaveOrbPosition({ side: 'left', topRatio: 0.72 });
    notifyIsland('悬浮球位置已重置', 'info');
  };
  const onCurrentCharChange = (e) => {
    callbacks.onToggleEnabledForChar(Boolean(e.target.checked));
  };
  const onAllCharsChange = (e) => {
    const nextScope = e.target.checked ? 'all' : 'per_character';
    callbacks.onToggleEnabledForChar(Boolean(e.target.checked), nextScope);
  };
  const onInjectContextChange = (e) => {
    callbacks.onSetInjectMainContext(Boolean(e.target.checked));
  };
  const onExportDataClick = () => {
    callbacks.onExportPhoneData();
  };
  const onClearDataClick = async () => {
    const confirmed = typeof globalThis.window?.confirm === 'function'
      ? globalThis.window.confirm('确定清空当前聊天的小手机记录吗？磁盘原图会保留，建议先导出 JSON 备份。')
      : true;
    if (!confirmed) return;
    await callbacks.onClearPhoneData();
  };
  const onShellModeChange = (e) => {
    callbacks.onChangeShellMode(e.target.value);
  };
  const onOrbStyleChange = (e) => {
    callbacks.onChangeOrbStyle(e.target.value);
  };

  const btnOpen = settingsNode.querySelector('#st_cp_btn_open');
  const btnReset = settingsNode.querySelector('#st_cp_btn_reset_orb');
  const chkCurrent = settingsNode.querySelector('#st_cp_toggle_current_char');
  const chkAll = settingsNode.querySelector('#st_cp_toggle_all_chars');
  const chkInject = settingsNode.querySelector('#st_cp_toggle_inject_context');
  const btnExport = settingsNode.querySelector('#st_cp_btn_export_data');
  const btnClear = settingsNode.querySelector('#st_cp_btn_clear_data');
  const selMode = settingsNode.querySelector('#st_cp_select_shell_mode');
  const selOrbStyle = settingsNode.querySelector('#st_cp_select_orb_style');

  btnOpen?.addEventListener('click', onOpenClick);
  btnReset?.addEventListener('click', onResetOrbClick);
  chkCurrent?.addEventListener('change', onCurrentCharChange);
  chkAll?.addEventListener('change', onAllCharsChange);
  chkInject?.addEventListener('change', onInjectContextChange);
  btnExport?.addEventListener('click', onExportDataClick);
  btnClear?.addEventListener('click', onClearDataClick);
  selMode?.addEventListener('change', onShellModeChange);
  selOrbStyle?.addEventListener('change', onOrbStyleChange);

  disposers.push(() => {
    btnOpen?.removeEventListener('click', onOpenClick);
    btnReset?.removeEventListener('click', onResetOrbClick);
    chkCurrent?.removeEventListener('change', onCurrentCharChange);
    chkAll?.removeEventListener('change', onAllCharsChange);
    chkInject?.removeEventListener('change', onInjectContextChange);
    btnExport?.removeEventListener('click', onExportDataClick);
    btnClear?.removeEventListener('click', onClearDataClick);
    selMode?.removeEventListener('change', onShellModeChange);
    selOrbStyle?.removeEventListener('change', onOrbStyleChange);
    settingsNode.remove();
  });

  syncSettingsDrawerUI(buildViewModel());
}

function attachHostEvents(context) {
  const win = globalThis.window;
  if (win && typeof win.addEventListener === 'function') {
    const doc = globalThis.document;
    const flush = () => {
      const live = getHostContext();
      flushLiveLikes();
      flushPendingMetadataSave(live);
    };
    const onVisibility = () => { if (doc?.visibilityState === 'hidden') flush(); };
    win.addEventListener('beforeunload', flush);
    doc?.addEventListener('visibilitychange', onVisibility);
    disposers.push(() => {
      win.removeEventListener('beforeunload', flush);
      doc?.removeEventListener('visibilitychange', onVisibility);
    });
    const onBaiBaiEvent = () => {
      runtimeState.imageStatus = probeImageBackendStatus({ globalObj: globalThis, context: getHostContext() });
      renderAll();
    };
    win.addEventListener('st-baibai-image:ready', onBaiBaiEvent);
    win.addEventListener('st-baibai-image:changed', onBaiBaiEvent);
    disposers.push(() => {
      win.removeEventListener('st-baibai-image:ready', onBaiBaiEvent);
      win.removeEventListener('st-baibai-image:changed', onBaiBaiEvent);
    });
  }

  const eventSource = context?.eventSource;
  const eventTypes = context?.eventTypes || context?.event_types;
  if (!eventSource || !eventTypes) return;

  const subscribe = (eventName, handler) => {
    if (!eventName || typeof eventSource.on !== 'function') return;
    eventSource.on(eventName, handler);
    disposers.push(() => {
      if (typeof eventSource.removeListener === 'function') {
        eventSource.removeListener(eventName, handler);
      } else if (typeof eventSource.off === 'function') {
        eventSource.off(eventName, handler);
      }
    });
  };

  subscribe(eventTypes.CHAT_CHANGED, () => {
    pendingChatChange = null;
    cancelPendingMetadataSave();
    cancelPendingLiveLikeSave();
    runtimeState.genEpoch = (runtimeState.genEpoch || 0) + 1;
    runtimeState.isGenerating = false;
    runtimeState.liveFrameGenerating = false;
    runtimeState.generatingLabel = '';
    if (runtimeState.cameraTask?.abortController) {
      try { runtimeState.cameraTask.abortController.abort(); } catch { /* ignore */ }
    }
    runtimeState.cameraTask.batchRunning = false;
    runtimeState.cameraTask.batchDone = 0;
    runtimeState.cameraTask.batchTotal = 0;
    runtimeState.cameraTask.batchLabel = '';
    runtimeState.cameraTask.activeTargetKey = '';
    runtimeState.cameraTask.abortController = null;
    const ctx = getHostContext();
    runtimeState.activeHostGenType = '';
    runtimeState.chatState = loadChatState(ctx);
    runtimeState.statusBanner = null;
    syncExtensionPrompt();
    renderAll();
    hideAllVisibleWeiboMarkup();
    void refreshHostWorldbooks(ctx);
  });

  if (eventTypes.WORLDINFO_UPDATED) {
    subscribe(eventTypes.WORLDINFO_UPDATED, () => {
      void refreshHostWorldbooks(getHostContext());
    });
  }
  if (eventTypes.WORLDINFO_SETTINGS_UPDATED) {
    subscribe(eventTypes.WORLDINFO_SETTINGS_UPDATED, () => {
      void refreshHostWorldbooks(getHostContext());
    });
  }

  subscribe(eventTypes.MESSAGE_RECEIVED, (messageId) => {
    processChatMessageAt(typeof messageId === 'number' ? messageId : undefined);
    if (!runtimeState.isGenerating) {
      runtimeState.activeHostGenType = '';
      const ctx = getHostContext();
      const rec = reconcileNotesWithStoryFloor(runtimeState.chatState.apps?.notes, {
        currentLastFloorIdx: getCurrentLastFloorIdx(ctx),
        eventType: 'message_received',
      });
      if (rec.changed) {
        runtimeState.chatState.apps.notes = rec.state;
        saveChatState(ctx, runtimeState.chatState);
      }
      syncExtensionPrompt();
      renderAll();
    }
    hideAllVisibleWeiboMarkup();
  });

  if (eventTypes.MESSAGE_SENT) {
    subscribe(eventTypes.MESSAGE_SENT, () => {
      if (runtimeState.isGenerating) return;
      const ctx = getHostContext();
      const rec = reconcileNotesWithStoryFloor(runtimeState.chatState.apps?.notes, {
        currentLastFloorIdx: getCurrentLastFloorIdx(ctx),
        eventType: 'user_message',
      });
      if (rec.changed) {
        runtimeState.chatState.apps.notes = rec.state;
        saveChatState(ctx, runtimeState.chatState);
      }
      syncExtensionPrompt();
      renderAll();
    });
  }

  if (eventTypes.USER_MESSAGE_RENDERED) {
    subscribe(eventTypes.USER_MESSAGE_RENDERED, () => {
      if (runtimeState.isGenerating) return;
      const ctx = getHostContext();
      const rec = reconcileNotesWithStoryFloor(runtimeState.chatState.apps?.notes, {
        currentLastFloorIdx: getCurrentLastFloorIdx(ctx),
        eventType: 'user_message',
      });
      if (rec.changed) {
        runtimeState.chatState.apps.notes = rec.state;
        saveChatState(ctx, runtimeState.chatState);
      }
      syncExtensionPrompt();
      renderAll();
    });
  }

  subscribe(eventTypes.MESSAGE_UPDATED, (messageId) => {
    processChatMessageAt(typeof messageId === 'number' ? messageId : undefined);
    hideAllVisibleWeiboMarkup();
  });

  subscribe(eventTypes.MESSAGE_SWIPED, (messageId) => {
    processChatMessageAt(typeof messageId === 'number' ? messageId : undefined);
    syncExtensionPrompt();
    renderAll();
    hideAllVisibleWeiboMarkup();
  });

  subscribe(eventTypes.MESSAGE_DELETED, () => {
    const ctx = getHostContext();
    const rec = reconcileNotesWithStoryFloor(runtimeState.chatState.apps?.notes, {
      currentLastFloorIdx: getCurrentLastFloorIdx(ctx),
      eventType: 'message_deleted',
    });
    if (rec.changed) {
      runtimeState.chatState.apps.notes = rec.state;
      saveChatState(ctx, runtimeState.chatState);
    }
    syncExtensionPrompt();
    renderAll();
  });

  subscribe(eventTypes.CHARACTER_MESSAGE_RENDERED, (messageId) => {
    if (!runtimeState.isGenerating) {
      const ctx = getHostContext();
      const rec = reconcileNotesWithStoryFloor(runtimeState.chatState.apps?.notes, {
        currentLastFloorIdx: getCurrentLastFloorIdx(ctx),
        eventType: 'message_received',
      });
      if (rec.changed) {
        runtimeState.chatState.apps.notes = rec.state;
        saveChatState(ctx, runtimeState.chatState);
        syncExtensionPrompt();
        renderAll();
      }
    }
    const doc = globalThis.document;
    if (doc && typeof messageId === 'number') {
      const mesEl = doc.querySelector(`#chat .mes[mesid="${messageId}"]`);
      if (mesEl) hideWeiboMarkupInElement(mesEl);
    } else {
      hideAllVisibleWeiboMarkup();
    }
  });

  subscribe(eventTypes.GENERATION_STARTED, (type, _option, dryRun) => {
    if (runtimeState.isGenerating) return;
    if (dryRun === true) return;
    const genType = typeof type === 'string' && type.trim() ? type.trim().toLowerCase() : 'normal';
    runtimeState.activeHostGenType = genType;
    if (genType !== 'quiet' && genType !== 'impersonate' && genType !== 'continue') {
      const ctx = getHostContext();
      const bound = bindQueuedNotesOnGenerationStart(runtimeState.chatState.apps?.notes, {
        currentLastFloorIdx: getCurrentLastFloorIdx(ctx),
        generationType: genType,
        dryRun: false,
      });
      if (bound.changed) {
        runtimeState.chatState.apps.notes = bound.state;
        saveChatState(ctx, runtimeState.chatState);
      }
    }
    syncExtensionPrompt();
  });

  subscribe(eventTypes.GENERATION_ENDED, () => {
    if (!runtimeState.isGenerating && runtimeState.activeHostGenType) {
      runtimeState.activeHostGenType = '';
      syncExtensionPrompt();
      renderAll();
    }
    hideAllVisibleWeiboMarkup();
  });

  subscribe(eventTypes.GENERATION_STOPPED, () => {
    if (!runtimeState.isGenerating && runtimeState.activeHostGenType) {
      runtimeState.activeHostGenType = '';
      syncExtensionPrompt();
      renderAll();
    }
    hideAllVisibleWeiboMarkup();
  });
}

function attachChatDomObserver() {
  const doc = globalThis.document;
  if (!doc || typeof MutationObserver !== 'function') return;
  const chatEl = doc.querySelector('#chat');
  if (!chatEl) return;

  const win = doc.defaultView || globalThis;
  const pendingMes = new Set();
  let rafId = 0;
  let timerId = null;

  const flushPendingMes = () => {
    rafId = 0;
    timerId = null;
    if (pendingMes.size === 0) return;
    const batch = Array.from(pendingMes);
    pendingMes.clear();
    for (const mes of batch) {
      if (mes && mes.isConnected !== false) {
        hideWeiboMarkupInElement(mes);
      }
    }
  };

  const scheduleMesFlush = () => {
    if (rafId || timerId !== null) return;
    if (typeof win?.requestAnimationFrame === 'function') {
      rafId = win.requestAnimationFrame(flushPendingMes);
    } else {
      timerId = setTimeout(flushPendingMes, 16);
    }
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'characterData') {
        const mes = mutation.target.parentElement?.closest?.('.mes');
        if (mes) pendingMes.add(mes);
      } else if (mutation.addedNodes?.length) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === 1) {
            const mes = node.classList?.contains('mes') ? node : node.closest?.('.mes');
            if (mes) pendingMes.add(mes);
          }
        }
      }
    }
    if (pendingMes.size > 0) scheduleMesFlush();
  });

  observer.observe(chatEl, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  disposers.push(() => {
    observer.disconnect();
    if (rafId && typeof win?.cancelAnimationFrame === 'function') win.cancelAnimationFrame(rafId);
    if (timerId !== null) clearTimeout(timerId);
    pendingMes.clear();
  });
}

function initOnce() {
  if (initialized) return;
  const doc = globalThis.document;
  if (!doc?.body) return;

  const context = getHostContext();
  initialized = true;

  try {
    const links = doc.querySelectorAll?.('link[rel="stylesheet"]');
    if (links) {
      for (const link of links) {
        const href = String(link.getAttribute('href') || '');
        if (href.includes('st-cyber-phone/style.css') && !href.includes(`v=${CURRENT_PHONE_VERSION}`)) {
          const baseHref = href.split('?')[0];
          link.setAttribute('href', `${baseHref}?v=${encodeURIComponent(CURRENT_PHONE_VERSION)}`);
        }
      }
    }
  } catch {
    // Ignore stylesheet cache-bust errors in restricted hosts.
  }

  runtimeState.prefs = loadPrefs(context);
  runtimeState.chatState = loadChatState(context);
  runtimeState.worldbooks = loadWorldbooks(context);
  runtimeState.hostWorldbookOverrides = loadHostWorldbookOverrides(context);
  runtimeState.presets = loadOnlinePresets(context);

  const callbacks = createUICallbacks();
  uiInstance = createCyberPhoneUI(callbacks);
  uiInstance.mount(doc);
  disposers.push(() => {
    if (uiInstance && typeof uiInstance.destroy === 'function') {
      uiInstance.destroy();
    }
    uiInstance = null;
  });

  attachHostEvents(context);
  attachChatDomObserver();
  void mountSettingsDrawer(callbacks);

  syncExtensionPrompt();
  hideAllVisibleWeiboMarkup();
  renderAll();
  void refreshHostWorldbooks(context);
}

function teardown() {
  if (runtimeState.statusBannerTimer !== null) {
    clearTimeout(runtimeState.statusBannerTimer);
    runtimeState.statusBannerTimer = null;
  }
  pendingChatChange = null;
  cancelPendingMetadataSave();
  cancelPendingLiveLikeSave();
  clearExtensionPrompt();

  while (disposers.length > 0) {
    const dispose = disposers.pop();
    try {
      dispose();
    } catch {
      // Ignore individual cleanup errors.
    }
  }
  initialized = false;
  isActivated = false;
}

export function onActivate() {
  isActivated = true;
  if (globalThis.document?.readyState === 'complete' || globalThis.document?.readyState === 'interactive') {
    queueMicrotask(() => {
      if (isActivated) initOnce();
    });
  }
}

export function onDisable() {
  teardown();
}

export function onClean() {
  teardown();
}

// Auto-bootstrap for SillyTavern 1.14–1.18+ (compatible whether or not manifest hooks fire)
function scheduleBootstrap() {
  if (typeof globalThis.jQuery === 'function') {
    globalThis.jQuery(() => {
      initOnce();
    });
  } else if (globalThis.document) {
    if (globalThis.document.readyState === 'loading') {
      globalThis.document.addEventListener('DOMContentLoaded', initOnce, { once: true });
    } else {
      initOnce();
    }
  }

  const ctx = getHostContext();
  const appReady = ctx?.eventTypes?.APP_READY || ctx?.event_types?.APP_READY;
  if (ctx?.eventSource && appReady && typeof ctx.eventSource.on === 'function') {
    ctx.eventSource.on(appReady, initOnce);
  }
}

if (typeof globalThis.window !== 'undefined' && typeof globalThis.document !== 'undefined') {
  scheduleBootstrap();
}

export { EXTENSION_ID };
