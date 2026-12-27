import { buildStandaloneSquarePrompt } from './protocol.js';
import {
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
} from './imessage-protocol.js';
import { buildStandaloneRedditPrompt } from './reddit-protocol.js';
import { buildStandaloneFacebookPrompt } from './facebook-protocol.js';
import { buildStandaloneLivePrompt, buildStandaloneLiveLobbyPrompt } from './live-protocol.js';
import { buildStandaloneXPrompt } from './x-protocol.js';
import { buildStandaloneWeChatPrompt } from './wechat-protocol.js';
import { buildStandaloneContactsPrompt } from './contacts-protocol.js';
import {
  buildStandaloneAiPrompt,
  buildStandaloneAiDossierTriggerPrompt,
} from './ai-protocol.js';
import {
  collectNotesIncrementalDelta,
  buildStandaloneNotesDigestTriggerPrompt,
} from './notes-protocol.js';
import {
  probeImageBackendStatus,
  resolveActiveImagePlan,
  buildMediaTaggerContext,
  buildAvatarStudioContext,
  buildStandaloneMediaTaggerPrompt,
  buildStandaloneAvatarStudioPrompt,
} from './image-bridge.js';
import { evaluateAppWorldbooks, evaluateHostWorldbooks } from './worldbook.js';
import {
  applyOnlinePresetToOrderedPrompts,
  inspectPresetSlots,
  isLiveImagePresetEnabled,
} from './preset.js';
import { buildContactsPoolSummary, buildAiPhoneSummary } from './public-digest.js';
import { buildCrossAppPhoneContext } from './cross-app-bridge.js';
import {
  buildMemoryBridgeSnapshot,
  cleanChatMessageForHistory,
  estimateTokenCount,
  estimateMessagesTokenCount,
} from './memory-bridge.js';
import {
  describeApiConfig,
  describeAiApiConfig,
  describePresetApiConfig,
  redactSensitiveText,
} from './api-engine.js';
import {
  findIMessageContact,
  getIMessageUnsummarizedMessages,
  sanitizeIMessageConfig,
} from './storage.js';

export const PROMPT_INSPECTOR_CATALOG = Object.freeze([
  {
    appId: 'weibo',
    appLabel: '微博',
    actions: [
      { id: 'refresh_square', label: '刷新广场 / 热搜', desc: '点微博顶栏 ↻ 时发给后台模型的完整提示词' },
      { id: 'topic_deep_dive', label: '深挖当前热搜', desc: '点击某条 #热搜话题# 深挖广场帖子时发出的提示词' },
      { id: 'publish_post', label: '发博后网友反馈', desc: '玩家发布新微博后触发网友评论与转发时发出的提示词' },
      { id: 'comment_post', label: '评论区互动', desc: '玩家在帖子下评论后触发楼中楼回复时发出的提示词' },
      { id: 'sync_contacts', label: '同步人脉', desc: '在互关页点「同步人脉」生成圈内联系人时发出的提示词' },
    ],
  },
  {
    appId: 'wechat',
    appLabel: '微信朋友圈',
    actions: [
      { id: 'refresh_moments', label: '刷新朋友圈', desc: '点朋友圈顶栏 ↻ 时发出的提示词（含通讯录熟人池）' },
      { id: 'publish_moment', label: '发朋友圈后反馈', desc: '发布朋友圈后触发熟人点赞与评论时发出的提示词' },
      { id: 'comment_moment', label: '回复好友评论', desc: '评论某条朋友圈后触发好友续聊时发出的提示词' },
    ],
  },
  {
    appId: 'imessage',
    appLabel: 'iMessage 信息',
    actions: [
      { id: 'send_message', label: '发消息等回复', desc: '给联系人发文字消息后等待对方回复的一对一私密提示词（走信息·聊天预设）' },
      { id: 'send_photo', label: '发照片等点评', desc: '点 + 发照片卡片后触发对方点评照片的提示词（仅传画面描述，绝不拼 base64）' },
      { id: 'facetime', label: '发起 FaceTime', desc: '点击 FaceTime 按钮时发出的提示词' },
      { id: 'generate_profile', label: '生成线上人物档案', desc: '首次通讯或重新生成该联系人线上人物档案时的提示词（走信息·档案预设）' },
      { id: 'summarize_memory', label: '总结单聊内部记忆', desc: '对一对一联系人执行增量/手动记忆总结时的提示词（走信息·总结预设）' },
      { id: 'summarize_group_memory', label: '总结群聊内部记忆', desc: '对多人群聊执行增量/手动记忆总结时的提示词（走信息·群总结预设）' },
    ],
  },
  {
    appId: 'forum',
    appLabel: 'Reddit',
    actions: [
      { id: 'refresh_home', label: '刷新首页热帖', desc: '点 Reddit 顶栏 ↻ 刷新首页列表时发出的提示词' },
      { id: 'open_post', label: '展开帖子楼中楼', desc: '点开帖子或点详情页 ↻ 拉取多层评论时发出的提示词' },
      { id: 'create_post', label: '发新帖等讨论', desc: '发布新 Reddit 帖子后触发社区楼中楼时发出的提示词' },
      { id: 'reply_post', label: '回复楼层', desc: '在帖子内回复某层评论后触发后续跟帖时发出的提示词' },
    ],
  },
  {
    appId: 'facebook',
    appLabel: 'Facebook',
    actions: [
      { id: 'refresh_feed', label: '刷新动态与通知', desc: '点 Facebook 顶栏 ↻ 时发出的提示词' },
      { id: 'publish_post', label: '发帖 / Story 反馈', desc: '发布动态或 Story 后触发好友互动时发出的提示词' },
      { id: 'comment_post', label: '评论帖子', desc: '在帖子下评论后触发嵌套回复时发出的提示词' },
    ],
  },
  {
    appId: 'live',
    appLabel: 'TikTok 直播',
    actions: [
      { id: 'refresh_lobby', label: '刷新直播大厅', desc: '在直播发现大厅按方向刷新多房间卡片时发出的提示词' },
      { id: 'continue_room', label: '续写直播间画面', desc: '在直播间点 ↻ 续写文学画面与实时弹幕时发出的提示词' },
      { id: 'send_gift', label: '送礼 / 弹幕互动', desc: '发弹幕或送出礼物后触发主播与弹幕反应时发出的提示词' },
    ],
  },
  {
    appId: 'x',
    appLabel: 'X',
    actions: [
      { id: 'refresh_timeline', label: '刷新时间线 / 世趋', desc: '点 X 顶栏 ↻ 刷新推文与世趋榜时发出的提示词' },
      { id: 'publish_tweet', label: '发推 / 串推反馈', desc: '发推或串联多推后触发回复与社区注记时发出的提示词' },
      { id: 'reply_tweet', label: '回复推文', desc: '回复某条推文后触发后续互动时发出的提示词' },
    ],
  },
  {
    appId: 'contacts',
    appLabel: '通讯录',
    actions: [
      { id: 'sync_story', label: '根据剧情生成联系人', desc: '点通讯录顶栏 ↻ 提取剧情人物名片时发出的提示词' },
    ],
  },
  {
    appId: 'ai',
    appLabel: 'AI 助手',
    actions: [
      { id: 'chat_user', label: 'A · 作为 User 聊', desc: '以玩家手机随身 AI 助手视角聊天时发出的提示词（走 AI 专属卡）' },
      { id: 'chat_meta', label: 'B · Meta / 人设创作', desc: '戏外创作者/人设打磨视角对话时发出的提示词（走 AI 专属卡）' },
      { id: 'distill_dossier', label: '蒸馏 AI 公共常识档案', desc: '生成/更新 User 模式公共常识库时发出的完整提示词' },
    ],
  },
  {
    appId: 'notes',
    appLabel: '备忘录',
    actions: [
      { id: 'notes_digest', label: '生成跨应用增量纪要', desc: '按水位线采集勾选 App 新增动态并生成防天眼备忘录时发出的提示词（走备忘录·总结预设）' },
    ],
  },
  {
    appId: 'camera',
    appLabel: '相机 · 生图',
    actions: [
      { id: 'media_tagger', label: '配图显影写词', desc: '点击六大应用配图原地显影或改词重绘时发出的提示词（走配图·生图预设）' },
      { id: 'avatar_studio', label: '全员头像工坊写词', desc: '在相机头像工坊为玩家/小号/角色生成头像时发出的提示词（走相机·头像预设）' },
    ],
  },
]);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function summarizeRecentText(recentMessages) {
  if (!Array.isArray(recentMessages)) return '';
  return recentMessages
    .slice(-8)
    .map((m) => String(m?.mes ?? m?.content ?? m?.text ?? '').trim())
    .filter(Boolean)
    .join('\n');
}

function injectContactsPool(orderedPrompts, contactsState) {
  const summary = buildContactsPoolSummary(contactsState);
  if (!summary || !Array.isArray(orderedPrompts)) return orderedPrompts;
  const list = orderedPrompts.slice();
  const firstNonSystem = list.findIndex((m) => m?.role !== 'system');
  list.splice(firstNonSystem < 0 ? list.length : firstNonSystem, 0, { role: 'system', content: summary });
  return list;
}

function formatWorldbookSummary(hostWbEval, appWbEval) {
  const parts = [];
  if (hostWbEval && hostWbEval.hasEnabledBooks) {
    parts.push(
      hostWbEval.activeEntriesCount > 0
        ? `角色/聊天书命中 ${hostWbEval.activeEntriesCount} 条（🔵${hostWbEval.constantHitCount || 0} · 🟢${hostWbEval.selectiveHitCount || 0}）`
        : '角色/聊天书已启用（当前未触发）'
    );
  } else if (hostWbEval && hostWbEval.totalBoundBooks > 0) {
    parts.push('角色/聊天书已在小手机关闭');
  }

  if (appWbEval && appWbEval.hasEnabledBooks) {
    parts.push(
      appWbEval.activeEntriesCount > 0
        ? `App专属书命中 ${appWbEval.activeEntriesCount} 条（🔵${appWbEval.constantHitCount || 0} · 🟢${appWbEval.selectiveHitCount || 0}）`
        : 'App专属书已启用（当前未触发）'
    );
  }

  if (parts.length === 0) return '未挂载或未启用世界书';
  return parts.join(' ｜ ');
}

function formatPresetSummary(presetApplied) {
  if (!presetApplied || presetApplied.effectiveSource === 'none') {
    return '内置默认预设';
  }
  const srcLabel = presetApplied.effectiveSource === 'builtin'
    ? '内置默认预设'
    : '自定义专属预设';
  const samplingLabel = presetApplied.sampling ? ' · 应用采样参数' : '';
  return `${srcLabel}「${presetApplied.presetName || '未命名'}」${samplingLabel}`;
}

function formatMemorySummary(memorySnapshot, slotInfo, enabledForContext = true) {
  if (!enabledForContext) return '当前会话已关闭上下文注入';
  const parts = [];
  const tagNote = memorySnapshot?.historyExtractTags ? `（仅取 ${memorySnapshot.historyExtractTags}）` : '';
  if (slotInfo?.suppressesHistory) {
    parts.push('历史：已由预设 {{cp_no_history}} 屏蔽');
  } else if (slotInfo?.usesHistorySlot) {
    parts.push(`历史：由预设插口精准定位${tagNote}`);
  } else {
    parts.push(`历史：最近 ${memorySnapshot.defaultHistoryFloorsCount}/${memorySnapshot.defaultHistoryDepth} 层${tagNote}`);
  }

  if (slotInfo?.suppressesMemory) {
    parts.push('记忆：已由预设 {{cp_no_memory}} 屏蔽');
  } else if (memorySnapshot.activeSources.length > 0) {
    parts.push(
      `${slotInfo?.usesMemorySlot ? '插口记忆' : (memorySnapshot.autoInjectWhenNoSlot ? '自动记忆' : '待插口调用')}：${memorySnapshot.activeSources.join('、')}`
    );
  } else {
    parts.push('记忆插件：当前无激活数据');
  }

  if (Array.isArray(slotInfo?.activeSlotNames) && slotInfo.activeSlotNames.length > 0) {
    parts.push(`生效插口：${slotInfo.activeSlotNames.join(' ')}`);
  }
  return parts.join(' · ');
}

/**
 * Dry-runs the exact prompt assembly pipeline for any of the 9 generative apps + actions
 * without firing any network request. All returned text is redacted via `redactSensitiveText`.
 */
export function inspectActionPrompt({
  appId = 'weibo',
  actionId = '',
  chatState = null,
  worldbooks = null,
  hostWorldbooks = [],
  hostWorldbookOverrides = null,
  presets = null,
  prefs = null,
  charName = '角色',
  userName = '玩家',
  userPersona = '',
  recentMessages = [],
  context = null,
  tavernHelper = globalThis.TavernHelper,
  globalObj = globalThis,
} = {}) {
  const appDef = PROMPT_INSPECTOR_CATALOG.find((item) => item.appId === appId)
    || PROMPT_INSPECTOR_CATALOG[0];
  const resolvedAppId = appDef.appId;
  const actionDef = appDef.actions.find((a) => a.id === actionId) || appDef.actions[0];
  const resolvedActionId = actionDef.id;

  const apps = isPlainObject(chatState?.apps) ? chatState.apps : {};
  const isAiDossierAction = resolvedAppId === 'ai' && resolvedActionId === 'distill_dossier';
  const isAiUserAction = resolvedAppId === 'ai' && resolvedActionId === 'chat_user';
  const isImProfileAction = resolvedAppId === 'imessage' && resolvedActionId === 'generate_profile';
  const isImMemoryAction = resolvedAppId === 'imessage' && resolvedActionId === 'summarize_memory';
  const isImGroupMemoryAction = resolvedAppId === 'imessage' && resolvedActionId === 'summarize_group_memory';
  const isNotesDigestAction = resolvedAppId === 'notes';
  const isMediaTaggerAction = resolvedAppId === 'camera' && resolvedActionId === 'media_tagger';
  const isAvatarStudioAction = resolvedAppId === 'camera' && resolvedActionId === 'avatar_studio';
  const presetScopeId = resolvedAppId === 'ai'
    ? (isAiDossierAction ? 'ai_dossier' : (isAiUserAction ? 'ai_user' : 'ai_meta'))
    : resolvedAppId === 'imessage'
      ? (isImProfileAction
          ? 'imessage_profile'
          : (isImGroupMemoryAction ? 'imessage_group_memory' : (isImMemoryAction ? 'imessage_memory' : 'imessage')))
      : (isNotesDigestAction
          ? 'notes_digest'
          : (isMediaTaggerAction ? 'media_tagger' : (isAvatarStudioAction ? 'avatar_studio' : resolvedAppId)));
  const effectiveContext = isAiUserAction
    ? null
    : (context || (Array.isArray(recentMessages) ? { chat: recentMessages } : null));
  const slotInfo = inspectPresetSlots(presets, presetScopeId);
  const contactsSummary = isAiUserAction ? '' : buildContactsPoolSummary(apps.contacts);
  const rawChatList = isAiUserAction
    ? []
    : (Array.isArray(effectiveContext?.chat) ? effectiveContext.chat : recentMessages);
  const recentFloors = (Array.isArray(rawChatList) ? rawChatList : [])
    .slice(-16)
    .map((m) => cleanChatMessageForHistory(m?.mes ?? m?.content ?? m?.text ?? ''))
    .filter(Boolean);
  const recentText = summarizeRecentText(rawChatList);
  const actionHintText = [charName, userName, resolvedAppId, resolvedActionId].filter(Boolean).join(' ');
  let hostWbEval = isAiUserAction
    ? { text: '', activeEntriesCount: 0, constantHitCount: 0, selectiveHitCount: 0, hasEnabledBooks: false, totalBoundBooks: 0 }
    : evaluateHostWorldbooks(hostWorldbooks, hostWorldbookOverrides, {
        recentText,
        recentFloors,
        actionText: actionHintText,
        charName,
        userName,
      });
  const appWbEval = evaluateAppWorldbooks(worldbooks?.[resolvedAppId], {
    recentText,
    recentFloors,
    actionText: actionHintText,
    charName,
    userName,
  });
  let combinedWbText = [hostWbEval.text, appWbEval.text].filter(Boolean).join('\n\n');
  const effectiveMemoryConfig = isAiUserAction
    ? {
        ...prefs?.memoryConfig,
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
    : prefs?.memoryConfig;
  // Build isolated 1-on-1 iMessage context when inspecting any iMessage action (zero cross-contact leakage)
  const imCfg = sanitizeIMessageConfig(prefs?.imessageConfig);
  let imessageContext = null;
  let isolatedImContact = null;
  let isolatedImDir = null;
  let isolatedImName = charName;
  let isolatedDirCardText = '';
  if (resolvedAppId === 'imessage') {
    const imState = apps.imessage || {};
    const contactsArr = Array.isArray(imState.contacts) ? imState.contacts : [];
    if (isImGroupMemoryAction) {
      const existingGroup = contactsArr.find((c) => c && c.isGroup);
      isolatedImContact = existingGroup || {
        id: 'im_preview_group',
        name: `${charName}、好友小群`,
        isGroup: true,
        members: [charName, '同行挚友'],
        profile: { status: 'ready', content: '日常闲聊与约饭吃瓜小群', revisionPrompt: '', version: 1, updatedAt: 0 },
        memory: { relationshipStatus: '', openMatters: [], longTermEntries: [], lastSummarizedMsgId: '', lastSummarizedCount: 0, updatedAt: 0 },
        messages: [
          { id: 'img_m1', sender: charName, side: 'other', time: 'Today 21:10', original: '刚下戏，群里有人还没睡吗？', translation: '', pending: false },
          { id: 'img_m2', sender: '同行挚友', side: 'other', time: 'Today 21:12', original: `[引用｜${charName}｜刚下戏，群里有人还没睡吗？] 我在！宵夜走起？`, translation: '', pending: false },
        ],
      };
    } else if (isImMemoryAction || isImProfileAction) {
      const activeHit = findIMessageContact(imState, {
        contactId: imState.activeContactId || '',
        contactName: imState.activeContact || contactsArr[0]?.name || charName,
      });
      isolatedImContact = (activeHit && !activeHit.isGroup)
        ? activeHit
        : (contactsArr.find((c) => c && !c.isGroup) || activeHit || null);
    } else {
      isolatedImContact = findIMessageContact(imState, {
        contactId: imState.activeContactId || '',
        contactName: imState.activeContact || contactsArr[0]?.name || charName,
      }) || contactsArr[0] || null;
    }
    const isPreviewGroup = Boolean(
      isolatedImContact?.isGroup
      || (Array.isArray(isolatedImContact?.members) && isolatedImContact.members.length >= 2)
    );
    const previewMembers = isPreviewGroup
      ? (Array.isArray(isolatedImContact?.members) ? isolatedImContact.members.filter(Boolean) : [])
      : [];
    isolatedImName = isolatedImContact?.name || imState.activeContact || charName;
    const dirItems = Array.isArray(apps.contacts?.items) ? apps.contacts.items : [];
    const matchedDir = !isPreviewGroup
      ? (dirItems.find(
          (it) => it && (
            (isolatedImContact?.directoryContactId && it.id === isolatedImContact.directoryContactId)
            || String(it.name || '').toLowerCase() === String(isolatedImName || '').toLowerCase()
          )
        ) || null)
      : null;
    isolatedImDir = matchedDir;
    isolatedDirCardText = isPreviewGroup
      ? previewMembers
          .map((mName) => {
            const dHit = dirItems.find((it) => it && String(it.name || '').trim().toLowerCase() === String(mName).trim().toLowerCase());
            const txt = formatIMessageDirectoryCard(dHit);
            return txt ? `--- 群成员：${mName} ---\n${txt}` : '';
          })
          .filter(Boolean)
          .join('\n\n')
      : formatIMessageDirectoryCard(matchedDir);
    const previewIsChatAction = !isImProfileAction && !isImMemoryAction && !isImGroupMemoryAction;
    let previewPlayerParts = ['（示例预览：玩家刚发出的 iMessage 文字）'];
    if (resolvedActionId === 'send_photo') {
      previewPlayerParts = ['[图片：深夜桌边刚买来的半杯冰美式]'];
    } else if (resolvedActionId === 'facetime') {
      previewPlayerParts = [];
    }
    const previewVisionPlan = previewIsChatAction
      ? planIMessageVisionAttachments({ contactRecord: isolatedImContact, playerParts: previewPlayerParts })
      : null;
    const committedMsgs = Array.isArray(isolatedImContact?.messages)
      ? isolatedImContact.messages.filter((m) => !(previewIsChatAction && previewPlayerParts.length > 0 && m?.pending) && Boolean(m))
      : [];
    const unsummarizedInfo = getIMessageUnsummarizedMessages(isolatedImContact);
    let previewProfileText = '';
    if (isImProfileAction) {
      previewProfileText = String(isolatedImContact?.profile?.content || '').trim();
    } else if (isPreviewGroup) {
      const pChunks = [
        `【当前为多人 iMessage 群聊：「${isolatedImName}」｜群内全部 NPC 成员：${previewMembers.join('、')}（外加手机主人 ${userName}）】`,
      ];
      if (isolatedImContact?.profile?.content) {
        pChunks.push(`【本群定位与群内氛围设定】\n${String(isolatedImContact.profile.content).trim()}`);
      }
      for (const mName of previewMembers) {
        const singleConv = contactsArr.find((c) => c && !c.isGroup && String(c.name || '').trim().toLowerCase() === String(mName).trim().toLowerCase());
        const sTxt = String(singleConv?.profile?.content || '').trim();
        if (sTxt) pChunks.push(`【群成员「${mName}」线上打字声纹档案参考】\n${sTxt.slice(0, 1800)}`);
      }
      previewProfileText = pChunks.join('\n\n');
    } else {
      previewProfileText = formatIMessageContactProfileForPrompt(isolatedImContact?.profile, isolatedImName);
    }
    imessageContext = {
      contactId: isolatedImContact?.id || '',
      contactName: isolatedImName,
      isGroup: isPreviewGroup,
      groupMembers: previewMembers,
      groupMembersText: isPreviewGroup && previewMembers.length > 0
        ? `${previewMembers.join('、')}（外加手机主人 ${userName}）`
        : '',
      directoryCardText: isolatedDirCardText,
      profileText: previewProfileText,
      profileRevisionText: String(isolatedImContact?.profile?.revisionPrompt || '').trim(),
      memoryFullText: formatIMessageContactMemoryForPrompt(isolatedImContact?.memory, isolatedImName),
      relationshipText: formatIMessageRelationshipForPrompt(isolatedImContact?.memory),
      openMattersText: formatIMessageOpenMattersForPrompt(isolatedImContact?.memory),
      longTermMemoryText: formatIMessageLongTermMemoryForPrompt(isolatedImContact?.memory),
      recentMessagesText: formatIMessageMessagesSlice(committedMsgs, {
        userName,
        contactName: isolatedImName,
        limit: imCfg.contextMessageCount,
        isGroup: isPreviewGroup,
        visionPlan: previewVisionPlan,
      }),
      getRecentMessages: (overrideLimit) => formatIMessageMessagesSlice(committedMsgs, {
        userName,
        contactName: isolatedImName,
        limit: overrideLimit || imCfg.contextMessageCount,
        isGroup: isPreviewGroup,
        visionPlan: previewVisionPlan,
      }),
      unsummarizedMessagesText: formatIMessageMessagesSlice(unsummarizedInfo.unsummarizedMessages, {
        userName,
        contactName: isolatedImName,
        limit: 200,
        isGroup: isPreviewGroup,
      }),
      summaryFocusText: '',
    };
  }

  let notesContext = null;
  let notesDelta = null;
  if (isNotesDigestAction) {
    const currentStoryFloor = Math.max(0, (Array.isArray(rawChatList) ? rawChatList.length : 0) - 1);
    notesDelta = collectNotesIncrementalDelta(chatState, { currentStoryFloor, charName, userName });
    notesContext = {
      deltaText: notesDelta.deltaText || '（示例预览：自上次归档水位线以来各勾选 App 的新增互动记录）',
      floorSpanText: notesDelta.floorSpanText,
      focusText: apps.notes?.focusDraft || '',
    };
  }

  let mediaTaggerContext = null;
  let avatarStudioContext = null;
  if (isMediaTaggerAction || isAvatarStudioAction) {
    const imgStatus = probeImageBackendStatus({ globalObj, context: effectiveContext });
    const camCfg = prefs?.cameraConfig || {};
    if (isMediaTaggerAction) {
      const firstMoment = apps.wechat?.moments?.[0];
      const firstPost = apps.weibo?.posts?.[0];
      const sampleCaption = firstMoment?.images?.[0]?.caption
        || '（示例预览：深夜车窗外的霓虹雨滴与副驾放着的一杯半糖芋泥奶茶）';
      const activeSocial = resolveActiveImagePlan(camCfg, 'social');
      mediaTaggerContext = buildMediaTaggerContext({
        appId: firstMoment ? 'wechat' : 'weibo',
        chatState,
        context: effectiveContext,
        charName,
        userName,
        userPersona,
        target: {
          postId: firstMoment?.id || firstPost?.id || '',
          authorName: firstMoment?.authorName || firstPost?.authorName || charName,
          caption: sampleCaption,
          mediaIndex: 0,
          totalMediaCount: firstMoment?.images?.length || 1,
        },
        imageStatus: imgStatus,
        channel: camCfg.channel || 'baibai',
        selectedPlan: activeSocial.plan,
        selectedArtistId: camCfg.socialArtistId || 'follow_plugin',
        cameraConfig: camCfg,
        userDirection: '',
      });
    } else if (isAvatarStudioAction) {
      const activeAvatar = resolveActiveImagePlan(camCfg, 'avatar');
      avatarStudioContext = buildAvatarStudioContext({
        targetKey: `name:${String(charName || '角色').toLowerCase()}`,
        targetMeta: { name: charName, isMainChar: true },
        chatState,
        context: effectiveContext,
        charName,
        userName,
        userPersona,
        styleMode: camCfg.avatarStyleMode || 'realistic_vibe',
        imageStatus: imgStatus,
        channel: camCfg.channel || 'baibai',
        selectedPlan: activeAvatar.plan,
        selectedArtistId: camCfg.avatarArtistId || 'follow_plugin',
        cameraConfig: camCfg,
        userDirection: '',
      });
    }
  } else if (resolvedAppId === 'live' && isLiveImagePresetEnabled(presets)) {
    const imgStatus = probeImageBackendStatus({ globalObj, context: effectiveContext });
    const camCfg = prefs?.cameraConfig || {};
    const activeLivePlan = resolveActiveImagePlan(camCfg, 'live');
    mediaTaggerContext = buildMediaTaggerContext({
      appId: 'live',
      chatState,
      context: effectiveContext,
      charName,
      userName,
      userPersona,
      target: {
        postId: apps.live?.activeRoomId || '',
        authorName: apps.live?.streamerName || charName,
        caption: apps.live?.scenes?.[apps.live.scenes.length - 1]?.text || apps.live?.title || '竖屏直播间实时画面',
      },
      imageStatus: imgStatus,
      channel: camCfg.channel || 'baibai',
      selectedPlan: activeLivePlan.plan,
      selectedArtistId: camCfg.liveArtistId || camCfg.socialArtistId || 'follow_plugin',
      cameraConfig: camCfg,
      userDirection: '',
    });
  }

  const isInspectorInteractive = [
    'publish_post',
    'comment_post',
    'publish_tweet',
    'reply_tweet',
    'publish_moment',
    'comment_moment',
    'send_gift',
  ].includes(resolvedActionId);
  const inspectorFocusText = isInspectorInteractive ? actionHintText : '';
  const inspectorCrossAppText = isAiUserAction
    ? ''
    : buildCrossAppPhoneContext({
        appId: presetScopeId,
        chatState,
        charName,
        userName,
        focusText: inspectorFocusText,
        activeAccountMode: resolvedAppId === 'weibo'
          ? (apps.weibo?.activeAccount || 'main')
          : (resolvedAppId === 'x' ? (apps.x?.activeAccount || 'main') : 'main'),
        isInteractiveAction: isInspectorInteractive,
        imessageContactName: isolatedImName,
        imessageContactRecord: isolatedImContact,
        directoryContact: isolatedImDir,
      });

  const memorySnapshot = buildMemoryBridgeSnapshot({
    context: effectiveContext,
    tavernHelper,
    globalObj,
    memoryConfig: effectiveMemoryConfig,
    charName: isAiUserAction ? '' : charName,
    userName,
    userPersona,
    worldbookText: combinedWbText,
    hostWorldbookText: hostWbEval.text,
    appWorldbookText: appWbEval.text,
    contactsSummary: resolvedAppId === 'imessage' ? '' : contactsSummary,
    crossAppContextText: inspectorCrossAppText,
    aiPublicDossierText: (isAiUserAction || isAiDossierAction) ? String(apps.ai?.publicDossier?.text || '') : '',
    imessageContext,
    notesContext,
    mediaTaggerContext,
    avatarStudioContext,
    maxRequestedHistoryDepth: isAiUserAction ? 0 : slotInfo.maxRequestedHistoryDepth,
    suppressHistory: isAiUserAction || Boolean(slotInfo.suppressesHistory && !slotInfo.usesHistorySlot),
    enabledForContext: true,
  });
  if (isAiDossierAction && memorySnapshot.combinedMemoryText) {
    hostWbEval = evaluateHostWorldbooks(hostWorldbooks, hostWorldbookOverrides, {
      recentText,
      recentFloors,
      actionText: [actionHintText, memorySnapshot.combinedMemoryText].filter(Boolean).join('\n'),
      charName,
      userName,
    });
    combinedWbText = [hostWbEval.text, appWbEval.text].filter(Boolean).join('\n\n');
    memorySnapshot.hostWorldbookText = String(hostWbEval.text || '').trim();
    memorySnapshot.worldbookText = String(combinedWbText || '').trim();
  }

  const effectivePersona = slotInfo.usesPersonaSlot ? '' : userPersona;
  const effectiveWbText = slotInfo.usesWorldbookSlot ? '' : combinedWbText;
  const maybeInjectContacts = (prompts) => (
    slotInfo.usesContactsSlot ? prompts : injectContactsPool(prompts, apps.contacts)
  );

  let baseOrderedPrompts = [];

  if (resolvedAppId === 'weibo') {
    const wbState = apps.weibo || {};
    const firstTopic = wbState.hotSearches?.[0]?.tag || `#${charName}最新动态#`;
    const firstPost = wbState.posts?.[0] || null;
    let topicTag = '';
    let playerAction = null;
    if (resolvedActionId === 'topic_deep_dive') {
      topicTag = firstTopic;
    } else if (resolvedActionId === 'publish_post') {
      playerAction = {
        type: 'post',
        accountMode: wbState.activeAccount || 'main',
        content: '（示例预览：玩家刚发布的新微博内容）',
      };
    } else if (resolvedActionId === 'comment_post') {
      playerAction = {
        type: 'comment',
        accountMode: wbState.activeAccount || 'main',
        postId: firstPost?.id || 'latest',
        content: '（示例预览：玩家在评论区的回复）',
      };
    } else if (resolvedActionId === 'sync_contacts') {
      playerAction = {
        type: 'sync_contacts',
        accountMode: wbState.activeAccount || 'main',
      };
    }
    baseOrderedPrompts = buildStandaloneSquarePrompt({
      charName,
      userName,
      userPersona: effectivePersona,
      recentMessages: [],
      weiboState: wbState,
      topicTag,
      playerAction,
      worldbookText: effectiveWbText,
      includeBuiltinFormat: !slotInfo.hasPreset,
    });
  } else if (resolvedAppId === 'wechat') {
    const wxState = apps.wechat || {};
    const firstMoment = wxState.moments?.[0] || null;
    let action = { kind: 'refresh' };
    if (resolvedActionId === 'publish_moment') {
      action = {
        kind: 'publish',
        momentId: firstMoment?.id || 'latest',
        text: '（示例预览：玩家刚发布的朋友圈文案）',
      };
    } else if (resolvedActionId === 'comment_moment') {
      action = {
        kind: 'comment',
        momentId: firstMoment?.id || 'latest',
        target: firstMoment?.authorName || charName,
        content: '（示例预览：玩家的朋友圈评论）',
      };
    }
    baseOrderedPrompts = maybeInjectContacts(
      buildStandaloneWeChatPrompt({
        charName,
        userName,
        userPersona: effectivePersona,
        recentMessages: [],
        wechatState: wxState,
        action,
        worldbookText: effectiveWbText,
        includeBuiltinFormat: !slotInfo.hasPreset,
      })
    );
  } else if (resolvedAppId === 'imessage') {
    if (isImProfileAction) {
      baseOrderedPrompts = buildStandaloneIMessageProfilePrompt({
        charName,
        userName,
        contactName: isolatedImName,
        directoryCardText: isolatedDirCardText,
        previousProfileText: imessageContext?.profileText || '',
        revisionPrompt: imessageContext?.profileRevisionText || '',
        recentChatText: imessageContext?.recentMessagesText || '',
        suppressDirectoryInBase: Boolean(slotInfo.usesImDirectoryCardSlot),
        suppressPreviousInBase: Boolean(slotInfo.usesImContactProfileSlot),
        suppressRevisionInBase: Boolean(slotInfo.usesImProfileRevisionSlot),
        suppressRecentInBase: Boolean(slotInfo.usesImRecentMessagesSlot),
      });
    } else if (isImMemoryAction || isImGroupMemoryAction) {
      baseOrderedPrompts = buildStandaloneIMessageMemoryPrompt({
        userName,
        contactName: isolatedImName,
        isGroup: Boolean(imessageContext?.isGroup),
        groupMembers: imessageContext?.groupMembers || [],
        unsummarizedText: imessageContext?.unsummarizedMessagesText || '',
        existingMemoryText: imessageContext?.memoryFullText || '',
        summaryFocus: imessageContext?.summaryFocusText || '',
        isFullResummarize: false,
        suppressExistingInBase: Boolean(slotInfo.usesImContactMemorySlot),
        suppressUnsummarizedInBase: Boolean(slotInfo.usesImUnsummarizedSlot),
        suppressFocusInBase: Boolean(slotInfo.usesImSummaryFocusSlot),
      });
    } else {
      let playerParts = ['（示例预览：玩家刚发出的 iMessage 文字）'];
      let isFaceTime = false;
      if (resolvedActionId === 'send_photo') {
        playerParts = ['[图片：深夜桌边刚买来的半杯冰美式]'];
      } else if (resolvedActionId === 'facetime') {
        playerParts = [];
        isFaceTime = true;
      }
      baseOrderedPrompts = buildStandaloneIMessagePrompt({
        charName,
        userName,
        userPersona: effectivePersona,
        recentMessages: [],
        contactRecord: isolatedImContact,
        contactId: isolatedImContact?.id || '',
        contactName: isolatedImName,
        directoryCardText: isolatedDirCardText,
        playerParts,
        isFaceTime,
        contextMessageCount: imCfg.contextMessageCount,
        suppressProfileInBase: Boolean(slotInfo.usesImContactProfileSlot),
        suppressMemoryInBase: Boolean(slotInfo.usesImContactMemorySlot),
        suppressRecentInBase: Boolean(slotInfo.usesImRecentMessagesSlot),
        suppressDirectoryInBase: Boolean(slotInfo.usesImDirectoryCardSlot),
        worldbookText: effectiveWbText,
        includeBuiltinFormat: !slotInfo.hasPreset,
      });
    }
  } else if (resolvedAppId === 'forum') {
    const forumState = apps.forum || {};
    const firstPost = forumState.posts?.[0] || null;
    let action = { type: 'refresh_home' };
    if (resolvedActionId === 'open_post') {
      action = { type: 'open_post', post: firstPost, postId: firstPost?.id || '' };
    } else if (resolvedActionId === 'create_post') {
      action = {
        type: 'create_post',
        community: firstPost?.community || 'r/CasualConversation',
        title: '（示例预览：玩家新发帖子标题）',
        body: '（示例预览：帖子正文）',
      };
    } else if (resolvedActionId === 'reply_post') {
      action = {
        type: 'reply_post',
        post: firstPost,
        postId: firstPost?.id || '',
        body: '（示例预览：玩家回复楼层的内容）',
      };
    }
    baseOrderedPrompts = buildStandaloneRedditPrompt({
      charName,
      userName,
      userPersona: effectivePersona,
      recentMessages: [],
      forumState,
      action,
      worldbookText: effectiveWbText,
      includeBuiltinFormat: !slotInfo.hasPreset,
    });
  } else if (resolvedAppId === 'facebook') {
    const fbState = apps.facebook || {};
    const firstPost = fbState.posts?.[0] || null;
    let request = { kind: 'refresh' };
    if (resolvedActionId === 'publish_post') {
      request = { kind: 'publish', text: '（示例预览：玩家新发 Facebook 动态）' };
    } else if (resolvedActionId === 'comment_post') {
      request = {
        kind: 'comment',
        postId: firstPost?.id || '',
        text: '（示例预览：玩家在 Facebook 的评论）',
      };
    }
    baseOrderedPrompts = buildStandaloneFacebookPrompt({
      charName,
      userName,
      userPersona: effectivePersona,
      recentMessages: [],
      fbState,
      request,
      worldbookText: effectiveWbText,
      includeBuiltinFormat: !slotInfo.hasPreset,
    });
  } else if (resolvedAppId === 'live') {
    const liveState = apps.live || {};
    if (resolvedActionId === 'refresh_lobby') {
      baseOrderedPrompts = buildStandaloneLiveLobbyPrompt({
        charName,
        userName,
        userPersona: effectivePersona,
        recentMessages: [],
        liveState,
        direction: liveState.directionDraft || '',
        worldbookText: effectiveWbText,
        includeBuiltinFormat: !slotInfo.hasPreset,
      });
    } else if (resolvedActionId === 'send_gift') {
      baseOrderedPrompts = buildStandaloneLivePrompt({
        charName,
        userName,
        userPersona: effectivePersona,
        recentMessages: [],
        liveState,
        action: 'interact',
        playerInteraction: { type: 'gift', giftName: '心动玫瑰', qty: 10, text: '主播今晚状态绝了！' },
        worldbookText: effectiveWbText,
        includeBuiltinFormat: !slotInfo.hasPreset,
      });
    } else {
      baseOrderedPrompts = buildStandaloneLivePrompt({
        charName,
        userName,
        userPersona: effectivePersona,
        recentMessages: [],
        liveState,
        action: 'continue',
        worldbookText: effectiveWbText,
        includeBuiltinFormat: !slotInfo.hasPreset,
      });
    }
  } else if (resolvedAppId === 'x') {
    const xState = apps.x || {};
    const firstPost = xState.posts?.[0] || null;
    let action = { kind: 'timeline' };
    if (resolvedActionId === 'publish_tweet') {
      action = {
        kind: 'publish',
        accountMode: xState.activeAccount || 'main',
        texts: ['（示例预览：玩家新发推文内容）'],
      };
    } else if (resolvedActionId === 'reply_tweet') {
      action = {
        kind: 'reply',
        postId: firstPost?.id || '',
        accountMode: xState.activeAccount || 'main',
        text: '（示例预览：玩家回复推文的内容）',
      };
    }
    baseOrderedPrompts = buildStandaloneXPrompt({
      charName,
      userName,
      userPersona: effectivePersona,
      recentMessages: [],
      xState,
      action,
      worldbookText: effectiveWbText,
      includeBuiltinFormat: !slotInfo.hasPreset,
    });
  } else if (resolvedAppId === 'contacts') {
    baseOrderedPrompts = buildStandaloneContactsPrompt({
      charName,
      userName,
      userPersona: effectivePersona,
      recentMessages: [],
      contactsState: apps.contacts || {},
      reason: 'preview_inspect',
      worldbookText: effectiveWbText,
      includeBuiltinFormat: !slotInfo.hasPreset,
    });
  } else if (resolvedAppId === 'ai') {
    if (isAiDossierAction) {
      baseOrderedPrompts = buildStandaloneAiDossierTriggerPrompt({
        weiboHotSearches: apps.weibo?.hotSearches,
        xTrends: apps.x?.trends,
      });
    } else {
      const aiState = apps.ai || {};
      const mode = resolvedActionId === 'chat_meta' ? 'meta' : 'user';
      const matchingThread = (Array.isArray(aiState.threads) ? aiState.threads : []).find(
        (t) => t && t.mode === mode
      ) || aiState.threads?.[0] || null;
      const threadMessages = Array.isArray(matchingThread?.messages) && matchingThread.messages.length > 0
        ? matchingThread.messages
        : [{ role: 'user', content: mode === 'meta' ? '帮我看看现在的互动张力或打磨一下 User 人设。' : '帮我看看刚才转发给你的这段话怎么回比较得体？' }];
      baseOrderedPrompts = buildStandaloneAiPrompt({
        mode,
        brand: chatState?.desktop?.aiBrand === 'gemini' ? 'gemini' : 'chatgpt',
        charName: mode === 'meta' ? charName : '',
        userName,
        userPersona: effectivePersona,
        recentMessages: [],
        phoneSummary: mode === 'meta' ? buildAiPhoneSummary(chatState, { userName }) : '',
        threadMessages,
        includeContext: true,
        worldbookText: effectiveWbText,
        skills: prefs?.aiSkills,
      });
    }
  } else if (isNotesDigestAction) {
    baseOrderedPrompts = buildStandaloneNotesDigestTriggerPrompt({
      floorSpanText: notesDelta?.floorSpanText || '',
      includedAppLabels: notesDelta?.includedAppLabels || [],
    });
  } else if (isMediaTaggerAction) {
    baseOrderedPrompts = buildStandaloneMediaTaggerPrompt({
      sceneKind: mediaTaggerContext?.sceneKind || '朋友圈动态配图',
      targetCaption: mediaTaggerContext?.targetCaption || '',
      userDirection: mediaTaggerContext?.userDirection || '',
    });
  } else if (isAvatarStudioAction) {
    baseOrderedPrompts = buildStandaloneAvatarStudioPrompt({
      targetName: charName,
      styleMode: prefs?.cameraConfig?.avatarStyleMode || 'realistic_vibe',
      userDirection: avatarStudioContext?.userDirection || '',
    });
  }

  const presetApplied = applyOnlinePresetToOrderedPrompts(baseOrderedPrompts, presets, presetScopeId, {
    charName: isAiUserAction ? '' : charName,
    userName,
    memorySnapshot,
  });

  const orderedPrompts = (Array.isArray(presetApplied.orderedPrompts) ? presetApplied.orderedPrompts : []).map((m) => {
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

  const totalChars = orderedPrompts.reduce((sum, item) => sum + item.content.length, 0);
  const totalTokens = estimateMessagesTokenCount(orderedPrompts);
  const routeSummary = describePresetApiConfig(prefs, presetScopeId);

  return {
    ok: true,
    appId: resolvedAppId,
    actionId: resolvedActionId,
    actionLabel: `${appDef.appLabel} · ${actionDef.label}`,
    routeSummary,
    memorySummary: formatMemorySummary(memorySnapshot, slotInfo, true),
    slotSummary: presetApplied.slotSummary || '未使用动态接口（0 字 / 0 tokens）',
    slotStats: presetApplied.slotStats || { totalChars: 0, totalTokens: 0, items: [] },
    worldbookSummary: formatWorldbookSummary(hostWbEval, appWbEval),
    presetSummary: formatPresetSummary(presetApplied),
    totalChars,
    totalTokens,
    orderedPrompts,
  };
}
