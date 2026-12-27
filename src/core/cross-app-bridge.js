import { parseIMessageShareContent, parseIMessageMoneyContent, parseIMessageImageContent } from './imessage-protocol.js';
import { splitWeChatTranslation } from './wechat-protocol.js';
import { splitFacebookTranslation } from './facebook-protocol.js';
import { splitXTranslation } from './x-protocol.js';
import { splitWeiboTranslation } from './protocol.js';
import { extractWeiboMediaSegments } from './image-bridge.js';

const ORG_OR_FAN_ACCOUNT_RE = /(?:官微|官方|官博|工作室|集团|公司|事务所|实验室|战队|后援会|粉丝团|超话|站姐|资讯|日报|周刊|委员会|协会|学院|大学|\bbot\b|\bofficial\b|\bstudio\b|\bfanclub\b)/i;

function isObj(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanWeiboPostText(rawContent, maxLen = 68) {
  const seg = extractWeiboMediaSegments(rawContent || '');
  const textParts = splitWeiboTranslation(seg.cleanText || '');
  const textChosen = textParts.hasTranslation
    ? (textParts.translation || textParts.original)
    : textParts.original;
  const cleanBody = cleanOneLine(textChosen, maxLen);
  if (cleanBody) return cleanBody;
  if (seg.captions.length > 0) {
    const capParts = splitWeiboTranslation(seg.captions[0]);
    const capChosen = capParts.hasTranslation ? (capParts.translation || capParts.original) : capParts.original;
    const cleanCap = cleanOneLine(capChosen, Math.max(16, maxLen - 6));
    return cleanCap ? `[配图：${cleanCap}]` : '[分享图片]';
  }
  return '';
}

function cleanOneLine(value, maxLen = 80) {
  const s = String(value ?? '')
    .replace(/⟡[\s\S]*?⟡/g, ' ')
    .replace(/⟡[^⟡]*$/g, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  return s.length > maxLen ? `${s.slice(0, Math.max(1, maxLen - 1))}…` : s;
}

function normKey(value) {
  return String(value ?? '')
    .trim()
    .replace(/^@+/, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function compactKey(value) {
  return normKey(value).replace(/[\s_.\-·•()（）【】[\]「」]/g, '');
}

function isOrgOrFanName(name) {
  return ORG_OR_FAN_ACCOUNT_RE.test(String(name || ''));
}

function buildTargetMatcher(seedNames = [], seedHandles = []) {
  const exactSet = new Set();
  const compactList = [];
  const handleSet = new Set();
  let allowOrgMatch = false;

  for (const raw of seedNames) {
    const n = normKey(raw);
    if (!n) continue;
    if (isOrgOrFanName(raw)) allowOrgMatch = true;
    exactSet.add(n);
    const ck = compactKey(raw);
    if (ck.length >= 2 && !compactList.includes(ck)) {
      compactList.push(ck);
    }
  }
  for (const h of seedHandles) {
    const nh = normKey(h);
    if (nh) handleSet.add(nh);
  }

  return function matches(candidateName = '', candidateHandle = '') {
    const cn = normKey(candidateName);
    const ch = normKey(candidateHandle);
    if (ch && (handleSet.has(ch) || exactSet.has(ch))) return true;
    if (cn && (exactSet.has(cn) || handleSet.has(cn))) return true;
    if (!cn) return false;
    if (!allowOrgMatch && isOrgOrFanName(candidateName)) return false;
    const cck = compactKey(candidateName);
    if (!cck || cck.length < 2) return false;
    for (const targetCk of compactList) {
      if (cck === targetCk) return true;
      const minLen = /^[a-z0-9]+$/i.test(targetCk) ? 4 : 2;
      if (targetCk.length >= minLen && cck.length <= targetCk.length + 8 && cck.includes(targetCk)) {
        return true;
      }
    }
    return false;
  };
}

function formatReadableIMessageBubble(msg, userName, contactName) {
  if (!isObj(msg)) return '';
  const orig = String(msg.original || '').trim();
  if (!orig) return '';
  const speaker = msg.side === 'me'
    ? (cleanOneLine(userName, 14) || '我')
    : (cleanOneLine(msg.sender || contactName, 16) || '对方');
  const qText = isObj(msg.quote) && (msg.quote.sender || msg.quote.text)
    ? `〔引用 ${cleanOneLine(msg.quote.sender, 12)}：${cleanOneLine(msg.quote.text, 26)}〕`
    : '';
  const share = parseIMessageShareContent(orig);
  if (share && share.isShare) {
    return `${speaker}：[分享 ${cleanOneLine(share.appLabel, 14)} · ${cleanOneLine(share.author, 18)}：${cleanOneLine(share.snippet, 220)}]`;
  }
  const money = parseIMessageMoneyContent(orig);
  if (money && money.isMoney) {
    const kindLabel = money.kind === 'redpacket' ? '红包' : '转账';
    return `${speaker}：[${kindLabel} ${money.displayAmount}${money.note ? ` · ${cleanOneLine(money.note, 24)}` : ''}]`;
  }
  const img = parseIMessageImageContent(orig);
  if (img && img.isImage) {
    return `${speaker}：[发来照片：${cleanOneLine(img.caption, 42)}]`;
  }
  return `${speaker}：${qText}${cleanOneLine(orig, 76)}`;
}

function weiboVerifyText(verifyType, label = '') {
  const map = { gold_v: '金V', blue_v: '官方蓝V', red_v: '红V', marketing: '资讯号' };
  const tag = map[verifyType] || '';
  const cleanLbl = cleanOneLine(label, 22);
  if (tag && cleanLbl) return `${tag}：${cleanLbl}`;
  return tag || cleanLbl || '';
}

function weiboRelationText(relation, mainHandle) {
  const who = mainHandle ? `玩家实名大号「${mainHandle}」` : '玩家实名大号';
  if (relation === 'mutual') return `与${who}已【⇄ 互相关注】`;
  if (relation === 'following') return `${who}已单向关注你`;
  if (relation === 'follower') return `你已关注${who}`;
  return '';
}

/**
 * Mode A: Build Cross-App Social Account & Public Footprint Context for 1-on-1 iMessage
 * (`imessage` chat & `imessage_profile` persona card generation).
 * Strictly isolated to ONLY `contactName` + activity visible to `contactName` (zero cross-contact leak, zero alt leak, zero FB non-friend leak).
 */
export function buildCrossAppContextForIMessage(
  chatState,
  {
    contactName = '',
    contactRecord = null,
    directoryContact = null,
    charName = '',
    userName = '玩家',
    includePublicSocial = true,
  } = {}
) {
  const apps = isObj(chatState?.apps) ? chatState.apps : {};
  if (contactRecord?.isGroup && Array.isArray(contactRecord.members) && contactRecord.members.length >= 2) {
    if (!includePublicSocial) return '';
    const memberSnips = [];
    for (const memberName of contactRecord.members.slice(0, 6)) {
      const singleCtx = buildCrossAppContextForIMessage(chatState, {
        contactName: memberName,
        contactRecord: { name: memberName, isGroup: false, aliases: [] },
        directoryContact: null,
        charName,
        userName,
        includePublicSocial,
      });
      if (singleCtx) {
        const compactLines = singleCtx
          .split('\n')
          .filter((l) => l.startsWith('- ') && !l.startsWith('- 微博关注细节：'))
          .slice(0, 3);
        if (compactLines.length > 0) {
          memberSnips.push(`【群成员「${memberName}」的公开社交账号与动态】\n${compactLines.join('\n')}`);
        }
      }
    }
    if (memberSnips.length === 0) return '';
    return [
      `【群聊「${cleanOneLine(contactRecord.name, 28)}」跨应用公开社交情报（严格隔离任何单人私聊记录，仅含公域与群成员本人公开账号状态）】`,
      ...memberSnips,
    ].join('\n\n');
  }
  const targetDisplay = cleanOneLine(contactRecord?.name || contactName || charName, 32);
  if (!targetDisplay) return '';

  const seedNames = [
    targetDisplay,
    contactName,
    directoryContact?.name,
    ...(Array.isArray(contactRecord?.aliases) ? contactRecord.aliases : []),
    ...(Array.isArray(directoryContact?.aliases) ? directoryContact.aliases : []),
  ].filter(Boolean);
  if (charName && seedNames.some((n) => normKey(n) === normKey(charName))) {
    seedNames.push(charName);
  }

  const seedHandles = [];
  const wbContactsMain = Array.isArray(apps.weibo?.contacts?.main) ? apps.weibo.contacts.main : [];
  const wbContactsAlt = Array.isArray(apps.weibo?.contacts?.alt) ? apps.weibo.contacts.alt : [];
  const xProfiles = Array.isArray(apps.x?.profiles) ? apps.x.profiles : [];
  const initialMatch = buildTargetMatcher(seedNames, []);

  for (const c of wbContactsMain) {
    if (c && initialMatch(c.name, c.handle)) {
      if (c.name) seedNames.push(c.name);
      if (c.handle) seedHandles.push(c.handle);
    }
  }
  for (const p of xProfiles) {
    if (p && initialMatch(p.name, p.handle)) {
      if (p.name) seedNames.push(p.name);
      if (p.handle) seedHandles.push(p.handle);
    }
  }

  const matchesTarget = buildTargetMatcher(seedNames, seedHandles);
  const playerMainWbName = cleanOneLine(apps.weibo?.accounts?.main?.handle || userName, 20) || userName;

  const ownAccountsLines = [];
  const playerVisibleLines = [];
  const trendLines = [];

  // 1. Weibo presence of targetContact + visible player `main` Weibo activity
  const wb = apps.weibo;
  if (includePublicSocial && isObj(wb)) {
    const cMain = wbContactsMain.find((c) => c && matchesTarget(c.name, c.handle)) || null;
    const cAlt = wbContactsAlt.find((c) => c && matchesTarget(c.name, c.handle)) || null;
    const wbPosts = Array.isArray(wb.posts) ? wb.posts : [];
    const theirPosts = wbPosts.filter((p) => p && !p.isPlayerPost && matchesTarget(p.authorName, p.authorHandle));
    const theirCommentsOnPlayer = [];
    const theirPublicComments = [];
    const playerCommentsOnThem = [];
    const playerRepliesToTheirComment = [];

    for (const p of wbPosts) {
      if (!p || !Array.isArray(p.comments)) continue;
      const isSecretAltPost = p.isPlayerPost && p.accountMode === 'alt';
      if (p.isPlayerPost && p.accountMode !== 'alt') {
        for (const cm of p.comments) {
          if (cm && !cm.isPlayerReply && matchesTarget(cm.authorName)) {
            theirCommentsOnPlayer.push(cleanOneLine(cm.content, 42));
          }
        }
      } else if (!p.isPlayerPost && matchesTarget(p.authorName, p.authorHandle)) {
        for (const cm of p.comments) {
          if (cm && cm.isPlayerReply && cm.accountMode !== 'alt') {
            playerCommentsOnThem.push(cleanOneLine(cm.content, 42));
          }
        }
      }
      for (const cm of p.comments) {
        if (!cm) continue;
        if (!cm.isPlayerReply && !isSecretAltPost && matchesTarget(cm.authorName)) {
          theirPublicComments.push(cleanOneLine(cm.content, 42));
        }
        if (cm.isPlayerReply && cm.accountMode !== 'alt' && cm.replyToAuthor && matchesTarget(cm.replyToAuthor)) {
          playerRepliesToTheirComment.push(cleanOneLine(cm.content, 46));
        }
      }
    }

    if (cMain || theirPosts.length > 0 || theirCommentsOnPlayer.length > 0 || theirPublicComments.length > 0) {
      const wbNick = cleanOneLine(cMain?.name || theirPosts[0]?.authorName || targetDisplay, 22);
      const wbHandle = cleanOneLine(cMain?.handle || theirPosts[0]?.authorHandle || '', 24);
      const vText = weiboVerifyText(
        cMain?.verifyType || theirPosts[0]?.verifyType || 'none',
        cMain?.relationNote || cMain?.badgeText || theirPosts[0]?.badgeText || ''
      );
      const relText = cMain ? weiboRelationText(cMain.relation, playerMainWbName) : '';
      const latestBits = theirPosts.slice(0, 2).map((p) => `「${cleanWeiboPostText(p.content, 46)}」`).filter((x) => x !== '「」');
      const parts = [
        `你本人已开通微博账号「${wbNick}」${wbHandle ? `(${wbHandle})` : ''}${vText ? ` [${vText}]` : ''}`,
        relText,
        latestBits.length > 0 ? `你近期发过微博：${latestBits.join('；')}` : '',
        theirCommentsOnPlayer.length > 0
          ? `你刚在玩家微博下评论过：「${theirCommentsOnPlayer[0]}」`
          : (theirPublicComments.length > 0 ? `你近期在微博评论过：「${theirPublicComments[0]}」` : ''),
      ].filter(Boolean);
      ownAccountsLines.push(`- 微博（铁律已开通）：${parts.join('，')}`);
    }
    if (cAlt && (cAlt.relation === 'mutual' || cAlt.relation === 'follower')) {
      const altNick = cleanOneLine(wb.accounts?.alt?.handle || '某匿名吃瓜号', 20);
      if (altNick && normKey(altNick) !== normKey(userName)) {
        ownAccountsLines.push(
          `- 微博关注细节：你的微博还关注了一个叫「${altNick}」的账号（注：你目前不知道该匿名小号皮下是谁，除非玩家在私聊中主动承认）`
        );
      }
    }

    const playerMainPosts = wbPosts.filter((p) => p && p.isPlayerPost && p.accountMode !== 'alt');
    if (playerMainPosts.length > 0 || playerCommentsOnThem.length > 0 || playerRepliesToTheirComment.length > 0) {
      const postSnips = playerMainPosts.slice(0, 2).map((p) => {
        const text = cleanWeiboPostText(p.content, 54);
        const tagsYou = matchesTarget(text) || seedNames.some((n) => text.toLowerCase().includes(normKey(n)));
        return `${tagsYou ? '【艾特/提及了你】' : ''}「${text}」`;
      });
      const bits = [
        postSnips.length > 0 ? `玩家实名微博「${playerMainWbName}」近期发博：${postSnips.join('；')}` : '',
        playerCommentsOnThem.length > 0 ? `玩家在你微博下评论过：「${playerCommentsOnThem[0]}」` : '',
        playerRepliesToTheirComment.length > 0 ? `玩家在微博评论区回复过你：「${playerRepliesToTheirComment[0]}」` : '',
      ].filter(Boolean);
      if (bits.length > 0) playerVisibleLines.push(`- 微博公开互动：${bits.join('；')}`);
    }

    const hots = (Array.isArray(wb.hotSearches) ? wb.hotSearches : [])
      .slice(0, 3)
      .map((h) => cleanOneLine(h?.tag, 20))
      .filter(Boolean);
    if (hots.length > 0) trendLines.push(`微博热搜：${hots.join('、')}`);
  }

  // 2. X (Twitter) presence of targetContact + visible player `main` public tweets
  const xApp = apps.x;
  if (includePublicSocial && isObj(xApp)) {
    const xProf = xProfiles.find((p) => p && matchesTarget(p.name, p.handle)) || null;
    const xPosts = Array.isArray(xApp.posts) ? xApp.posts : [];
    const theirTweets = xPosts.filter((p) => p && !p.isPlayerPost && matchesTarget(p.authorName, p.authorHandle));
    if (xProf || theirTweets.length > 0) {
      const xName = cleanOneLine(xProf?.name || theirTweets[0]?.authorName || targetDisplay, 22);
      const xHandle = cleanOneLine(xProf?.handle || theirTweets[0]?.authorHandle || '', 24);
      const followBit = xProf?.following ? '玩家已关注你' : '';
      const lockBit = (xProf?.protected || theirTweets[0]?.protected) ? '🔒锁推账号' : '';
      const tweetBits = theirTweets.slice(0, 2).map((t) => `「${cleanOneLine(t.text, 48)}」`);
      ownAccountsLines.push(
        `- X / Twitter（铁律已开通）：你拥有账号「${xName}」${xHandle ? `(${xHandle})` : ''}${lockBit ? ` [${lockBit}]` : ''}${followBit ? `，${followBit}` : ''}${tweetBits.length ? `，近期推文：${tweetBits.join('；')}` : ''}`
      );
    }
    const playerPublicTweets = xPosts.filter(
      (p) => p && p.isPlayerPost && p.accountMode !== 'priv' && !p.protected
    );
    if (playerPublicTweets.length > 0) {
      const snips = playerPublicTweets.slice(0, 2).map((p) => `「${cleanOneLine(p.text, 52)}」`);
      playerVisibleLines.push(`- 玩家 X 公开推文：${snips.join('；')}`);
    }
    const xTrends = (Array.isArray(xApp.trends) ? xApp.trends : [])
      .slice(0, 3)
      .map((t) => cleanOneLine(t?.topic, 20))
      .filter(Boolean);
    if (xTrends.length > 0) trendLines.push(`X 趋势：${xTrends.join('、')}`);
  }

  // 3. Facebook presence of targetContact + visible player FB posts (`friends` posts ONLY if `fbPerson.friend === 'friends'`)
  const fb = apps.facebook;
  if (includePublicSocial && isObj(fb)) {
    const fbPeople = Array.isArray(fb.people) ? fb.people : [];
    const viewerId = fb.viewer?.id || 'me';
    const fbPerson = fbPeople.find((p) => p && p.id !== viewerId && matchesTarget(p.name, p.id)) || null;
    const fbPosts = Array.isArray(fb.posts) ? fb.posts : [];
    const theirFbPosts = fbPosts.filter((p) => {
      if (!p || p.author === viewerId) return false;
      const owner = fbPeople.find((o) => o && o.id === p.author);
      return matchesTarget(owner?.name || p.authorName || p.author);
    });
    if (fbPerson || theirFbPosts.length > 0) {
      const fbRel = fbPerson?.friend === 'friends'
        ? '已与玩家成为【Facebook 好友】'
        : fbPerson?.friend === 'incoming'
          ? '你已向玩家发送 Facebook 好友申请'
          : fbPerson?.friend === 'outgoing'
            ? '玩家已向你发送 Facebook 好友申请'
            : '拥有 Facebook 主页';
      const snips = theirFbPosts
        .slice(0, 2)
        .map((p) => `「${cleanOneLine(splitFacebookTranslation(p.text).original, 46)}」`);
      ownAccountsLines.push(
        `- Facebook（铁律已开通）：你${fbRel}${snips.length ? `，近期动态：${snips.join('；')}` : ''}`
      );
    }
    const isConfirmedFbFriend = Boolean(fbPerson && fbPerson.friend === 'friends');
    const playerFbPosts = fbPosts.filter(
      (p) => p && p.author === viewerId && (p.audience === 'public' || (isConfirmedFbFriend && p.audience === 'friends'))
    );
    if (playerFbPosts.length > 0) {
      const snips = playerFbPosts.slice(0, 2).map((p) => {
        const txt = cleanOneLine(splitFacebookTranslation(p.text).original, 50);
        const withWho = p.people ? `（圈了 ${cleanOneLine(p.people, 20)}）` : '';
        return `「${txt}」${withWho}`;
      });
      playerVisibleLines.push(`- 玩家 Facebook 动态：${snips.join('；')}`);
    }
  }

  // 4. WeChat Moments presence of targetContact + visible player Moments (only if acquaintance / non-private)
  const wx = apps.wechat;
  if (isObj(wx)) {
    const moments = Array.isArray(wx.moments) ? wx.moments : [];
    const theirMoments = moments.filter((m) => m && !m.isMine && matchesTarget(m.authorName));
    if (theirMoments.length > 0) {
      const snips = theirMoments
        .slice(0, 2)
        .map((m) => `「${cleanOneLine(splitWeChatTranslation(m.text).original, 46)}」`);
      ownAccountsLines.push(`- 微信朋友圈：你与玩家微信好友互通，你近期发过朋友圈：${snips.join('；')}`);
    }
    const isWeChatAcquaintance =
      theirMoments.length > 0
      || Boolean(directoryContact)
      || (charName && matchesTarget(charName));
    if (isWeChatAcquaintance) {
      const playerMoments = moments.filter((m) => m && m.isMine && m.visibility !== 'private');
      if (playerMoments.length > 0) {
        const snips = playerMoments
          .slice(0, 2)
          .map((m) => `「${cleanOneLine(splitWeChatTranslation(m.text).original, 50)}」`);
        playerVisibleLines.push(`- 玩家近期朋友圈：${snips.join('；')}`);
      }
    }
  }

  // 5. TikTok LIVE presence of targetContact
  const live = apps.live;
  if (includePublicSocial && isObj(live)) {
    const rooms = Array.isArray(live.rooms) ? live.rooms : [];
    const theirRoom = rooms.find((r) => r && matchesTarget(r.hostName));
    if (theirRoom) {
      ownAccountsLines.push(
        `- TikTok LIVE：你近期开播过直播间《${cleanOneLine(theirRoom.title, 28)}》（画面：${cleanOneLine(theirRoom.preview, 38)}）`
      );
    }
  }

  if (ownAccountsLines.length === 0 && playerVisibleLines.length === 0 && trendLines.length === 0) {
    return '';
  }

  const sections = ['【跨应用手机联动 · 社交账号实况与线上动态同步】'];
  if (ownAccountsLines.length > 0) {
    sections.push(
      `1. 「${targetDisplay}」本人在本手机已实锤开通的社交账号与互关状态：`,
      ...ownAccountsLines,
      '⚠️ 跨平台一致性铁律：凡上方列出的社交账号、与玩家的互关/好友状态及你本人发过的动态均为既定事实——严禁在聊天或档案中失忆声称“我没微博 / 我不玩社交软件 / 我们没加过好友”！（高冷或忙碌人设可表现为“平时少刷、刚看到通知或随手发的”，绝不可否认账号与互关事实！）'
    );
  }
  if (playerVisibleLines.length > 0) {
    sections.push(`2. 玩家（${userName}）近期对你可见的社交动态与互动（聊起时请自然接话）：`, ...playerVisibleLines);
  }
  if (trendLines.length > 0) {
    sections.push(`3. 当前手机全网热议榜（供私聊顺嘴吃瓜参考）：${trendLines.join(' ｜ ')}`);
  }
  return sections.join('\n');
}

/**
 * Mode B: Build Cross-App Phone Context for non-anonymous social apps (`weibo`, `x`, `facebook`, `wechat`, and `live` interactive room).
 * Privacy invariants:
 * - Anonymous `forum` (Reddit) and `contacts` NEVER call this (receive `''`).
 * - Generic feed refreshes (`!isInteractiveAction && !hasTargetedContact`) NEVER receive raw 1-on-1 iMessage private chat transcripts.
 * - Cross-platform feed summaries strictly exclude Facebook `friends`-only / `only_me` posts, WeChat Moments, X `protected` / `priv` tweets, and Weibo `alt` posts.
 */
export function buildCrossAppContextForSocialApp(
  chatState,
  {
    targetAppId = 'weibo',
    charName = '',
    userName = '玩家',
    focusText = '',
    activeAccountMode = 'main',
    isInteractiveAction = false,
  } = {}
) {
  const apps = isObj(chatState?.apps) ? chatState.apps : {};
  if (targetAppId === 'forum' || targetAppId === 'contacts') return '';

  const cleanFocus = String(focusText || '');
  const focusLower = cleanFocus.toLowerCase();

  const dirItems = Array.isArray(apps.contacts?.items) ? apps.contacts.items : [];
  const wbMainContacts = Array.isArray(apps.weibo?.contacts?.main) ? apps.weibo.contacts.main : [];
  const xProfiles = Array.isArray(apps.x?.profiles) ? apps.x.profiles : [];
  const fbPeople = Array.isArray(apps.facebook?.people) ? apps.facebook.people : [];
  const fbViewerId = apps.facebook?.viewer?.id || 'me';
  const imContacts = Array.isArray(apps.imessage?.contacts) ? apps.imessage.contacts : [];

  const isWeiboAlt = targetAppId === 'weibo' && activeAccountMode === 'alt';
  const isXPriv = targetAppId === 'x' && activeAccountMode === 'priv';

  // 1. Check iMessage contacts — ONLY include raw iMessage chat lines when explicitly targeted (`@mention` / reply / profile)
  //    OR when the player is actively publishing/commenting (`isInteractiveAction`) on a non-alt surface!
  const activeImList = [];
  for (let idx = 0; idx < imContacts.length; idx += 1) {
    const c = imContacts[idx];
    if (!c || !c.name) continue;
    const msgs = (Array.isArray(c.messages) ? c.messages : []).filter((m) => m && String(m.original || '').trim());
    const openMatters = (Array.isArray(c.memory?.openMatters) ? c.memory.openMatters : [])
      .filter((m) => m && !(typeof m === 'object' && m.done === true))
      .map((m) => cleanOneLine(typeof m === 'object' ? (m.text ?? m.content ?? '') : m, 36))
      .filter(Boolean);
    const relSummary = cleanOneLine(c.memory?.relationshipStatus || c.memory?.relationship || '', 48);
    if (msgs.length === 0 && openMatters.length === 0 && !relSummary) continue;

    const groupMembers = c.isGroup && Array.isArray(c.members) ? c.members.filter(Boolean) : [];
    const seeds = [c.name, ...groupMembers, ...(Array.isArray(c.aliases) ? c.aliases : [])];
    const seedHandles = [];
    const preMatch = buildTargetMatcher(seeds, []);
    for (const wbc of wbMainContacts) {
      if (wbc && preMatch(wbc.name, wbc.handle)) {
        if (wbc.name) seeds.push(wbc.name);
        if (wbc.handle) seedHandles.push(wbc.handle);
      }
    }
    let isInXPrivCircle = false;
    for (const xp of xProfiles) {
      if (xp && preMatch(xp.name, xp.handle)) {
        if (xp.followsViewer || xp.following) isInXPrivCircle = true;
        if (xp.name) seeds.push(xp.name);
        if (xp.handle) seedHandles.push(xp.handle);
      }
    }

    let isTargeted = false;
    if (focusLower) {
      const focusCompact = compactKey(cleanFocus);
      for (const token of [...seeds, ...seedHandles]) {
        const nk = normKey(token);
        const ck = compactKey(token);
        if ((nk && nk.length >= 2 && focusLower.includes(nk)) || (ck && ck.length >= 4 && focusCompact.includes(ck))) {
          isTargeted = true;
          break;
        }
      }
    }

    // On X `priv` locked account, untargeted subtweets are strictly restricted to 1-on-1 contacts inside the player's X circle
    const allowedUntargetedSubtweet =
      isInteractiveAction
      && !isWeiboAlt
      && targetAppId !== 'live'
      && (!isXPriv || (!c.isGroup && isInXPrivCircle));

    if (!isTargeted && !allowedUntargetedSubtweet) continue;

    activeImList.push({
      contact: c,
      msgs,
      openMatters,
      relSummary,
      isTargeted,
      recencyRank: (apps.imessage?.activeContact && normKey(apps.imessage.activeContact) === normKey(c.name)) ? -1 : idx,
    });
  }

  activeImList.sort((a, b) => {
    if (a.isTargeted !== b.isTargeted) return a.isTargeted ? -1 : 1;
    return a.recencyRank - b.recencyRank;
  });

  const hasTargeted = activeImList.some((x) => x.isTargeted);
  const selectedIm = hasTargeted
    ? activeImList.filter((x) => x.isTargeted).slice(0, 3)
    : activeImList.slice(0, 1);

  const imBridgeLines = [];
  for (const item of selectedIm) {
    const cName = cleanOneLine(item.contact.name, 20);
    const sliceLen = item.isTargeted ? 8 : 5;
    const recentBubbles = item.msgs
      .slice(-sliceLen)
      .map((m) => formatReadableIMessageBubble(m, userName, cName))
      .filter(Boolean);
    const gMembers = item.contact.isGroup && Array.isArray(item.contact.members) ? item.contact.members : [];
    const headerTag = item.contact.isGroup
      ? `iMessage 群聊「${cName}」（群内知情成员：${gMembers.join('、') || cName}，非本群成员零知情）`
      : (item.isTargeted
        ? `★ 本次互动直接艾特/关联的私聊对象「${cName}」`
        : `玩家刚刚在 iMessage 私聊过的「${cName}」（供识别玩家的隔空喊话/暗戳戳动态）`);
    const metaBits = [
      item.relSummary ? `关系：${item.relSummary}` : '',
      item.openMatters.length > 0 ? `约定/待办：${item.openMatters.slice(0, 2).join('；')}` : '',
    ].filter(Boolean);
    imBridgeLines.push(`- ${headerTag}${metaBits.length ? `（${metaBits.join(' ｜ ')}）` : ''}：`);
    for (const b of recentBubbles) {
      imBridgeLines.push(`    ${b}`);
    }
  }

  if (targetAppId === 'live') {
    if (imBridgeLines.length === 0) return '';
    return [
      '【跨应用手机内部记忆联动（主播与玩家刚发生的 iMessage 私聊记忆）】',
      ...imBridgeLines,
      '⚠️ 直播防天眼铁律：仅主播本人（即上述私聊对象）知晓该私聊细节并可在镜头互动中自然呼应；直播间其他公屏弹幕观众严禁开天眼知晓私聊内容！',
    ].join('\n');
  }

  // 2. Cross-platform social account & relationship roster (public handles & mutuals only)
  const personSeeds = [];
  const seenPersonKeys = new Set();
  const addPersonSeed = (name, aliases = []) => {
    const clean = cleanOneLine(name, 24);
    if (!clean || isOrgOrFanName(clean)) return;
    const k = normKey(clean);
    if (!k || k === normKey(userName) || seenPersonKeys.has(k)) return;
    seenPersonKeys.add(k);
    personSeeds.push({ name: clean, aliases: Array.isArray(aliases) ? aliases : [] });
  };

  if (charName) addPersonSeed(charName);
  for (const item of selectedIm) {
    if (item.contact.isGroup && Array.isArray(item.contact.members)) {
      for (const gm of item.contact.members) addPersonSeed(gm);
    } else {
      addPersonSeed(item.contact.name, item.contact.aliases);
    }
  }
  for (const c of imContacts.slice(0, 12)) {
    if (!c) continue;
    if (c.isGroup && Array.isArray(c.members)) {
      for (const gm of c.members.slice(0, 8)) addPersonSeed(gm);
    } else {
      addPersonSeed(c.name, c.aliases);
    }
  }
  for (const d of dirItems.slice(0, 24)) if (d) addPersonSeed(d.name, d.aliases);
  for (const w of wbMainContacts.slice(0, 24)) if (w && (w.relation === 'mutual' || w.relation === 'following')) addPersonSeed(w.name);

  const rosterLines = [];
  for (const p of personSeeds.slice(0, 24)) {
    const matcher = buildTargetMatcher([p.name, ...p.aliases], []);
    const badges = [];
    const dirHit = dirItems.find((d) => d && matcher(d.name));
    if (dirHit && (dirHit.relation || dirHit.title)) {
      badges.push(`身份：${[cleanOneLine(dirHit.relation, 12), cleanOneLine(dirHit.title, 14)].filter(Boolean).join('·')}`);
    }
    const wbHit = wbMainContacts.find((w) => w && matcher(w.name, w.handle));
    if (wbHit) {
      const relMap = { mutual: '与玩家大号⇄互关', following: '玩家大号已关注', follower: '已关注玩家大号' };
      const vMap = { gold_v: '金V', blue_v: '蓝V', red_v: '红V' };
      badges.push(
        `微博「${cleanOneLine(wbHit.name, 16)}」${wbHit.handle ? `(${cleanOneLine(wbHit.handle, 18)})` : ''}${vMap[wbHit.verifyType] ? `[${vMap[wbHit.verifyType]}]` : ''}${relMap[wbHit.relation] ? `·${relMap[wbHit.relation]}` : ''}`
      );
    }
    const xHit = xProfiles.find((x) => x && matcher(x.name, x.handle));
    if (xHit) {
      badges.push(`X「${cleanOneLine(xHit.name, 16)}」(${cleanOneLine(xHit.handle, 18)})${xHit.following ? '·已关注' : ''}${xHit.protected ? '·🔒' : ''}`);
    }
    const fbHit = fbPeople.find((f) => f && f.id !== fbViewerId && matcher(f.name, f.id));
    if (fbHit && fbHit.friend === 'friends') {
      badges.push('FB好友');
    }
    if (badges.length > 0) {
      rosterLines.push(`- ${p.name}：${badges.join(' ｜ ')}`);
    }
  }

  // 3. Strictly PUBLIC-ONLY cross-platform headlines (NEVER Facebook `friends`, NEVER WeChat Moments, NEVER X `protected`, NEVER Weibo `alt`)
  const crossFeedLines = [];
  if (targetAppId !== 'weibo' && isObj(apps.weibo)) {
    const hots = (Array.isArray(apps.weibo.hotSearches) ? apps.weibo.hotSearches : [])
      .slice(0, 3)
      .map((h) => cleanOneLine(h?.tag, 18))
      .filter(Boolean);
    if (hots.length > 0) crossFeedLines.push(`- 微博实时热搜：${hots.join('、')}`);
    const wbRecent = (Array.isArray(apps.weibo.posts) ? apps.weibo.posts : [])
      .filter((p) => p && !(p.isPlayerPost && p.accountMode === 'alt'))
      .slice(0, 2)
      .map((p) => {
        const txt = cleanWeiboPostText(p.content, 38);
        return txt ? `${cleanOneLine(p.authorName, 14)}：「${txt}」` : '';
      })
      .filter(Boolean);
    if (wbRecent.length > 0) crossFeedLines.push(`- 微博近期公开动态：${wbRecent.join('；')}`);
  }
  if (targetAppId !== 'x' && isObj(apps.x)) {
    const xTrends = (Array.isArray(apps.x.trends) ? apps.x.trends : [])
      .slice(0, 3)
      .map((t) => cleanOneLine(t?.topic, 20))
      .filter(Boolean);
    if (xTrends.length > 0) crossFeedLines.push(`- X 实时趋势：${xTrends.join('、')}`);
    const xRecent = (Array.isArray(apps.x.posts) ? apps.x.posts : [])
      .filter((p) => p && !p.protected && p.accountMode !== 'priv' && !p.isDeletedSnap)
      .slice(0, 2)
      .map((p) => `${cleanOneLine(p.authorName, 14)}(${cleanOneLine(p.authorHandle, 16)})：「${cleanOneLine(p.text, 38)}」`);
    if (xRecent.length > 0) crossFeedLines.push(`- X 近期公开推文：${xRecent.join('；')}`);
  }
  if (targetAppId !== 'facebook' && isObj(apps.facebook)) {
    const fbPpl = Array.isArray(apps.facebook.people) ? apps.facebook.people : [];
    const fbRecent = (Array.isArray(apps.facebook.posts) ? apps.facebook.posts : [])
      .filter((p) => p && p.audience === 'public')
      .slice(0, 2)
      .map((p) => {
        const owner = fbPpl.find((o) => o && o.id === p.author);
        const name = p.author === fbViewerId ? userName : (owner?.name || p.author);
        return `${cleanOneLine(name, 14)}：「${cleanOneLine(splitFacebookTranslation(p.text).original, 38)}」`;
      });
    if (fbRecent.length > 0) crossFeedLines.push(`- Facebook 近期公开动态：${fbRecent.join('；')}`);
  }

  // Collect already-registered organization / company / studio / institution official accounts across Weibo, X, and Facebook
  const orgSeeds = [];
  const seenOrgKeys = new Set();
  const addOrgSeed = (name) => {
    const clean = cleanOneLine(name, 28);
    if (!clean) return;
    const k = compactKey(clean.replace(/(?:的)?(?:官方微博|官方账号|官方帐号|官方主页|官方推特|官微|官博)$/i, ''));
    if (!k || k.length < 2 || seenOrgKeys.has(k) || seenPersonKeys.has(normKey(clean))) return;
    seenOrgKeys.add(k);
    orgSeeds.push(clean);
  };
  for (const w of wbMainContacts) {
    if (w && (w.verifyType === 'blue_v' || isOrgOrFanName(w.name))) addOrgSeed(w.name);
  }
  for (const wp of Array.isArray(apps.weibo?.posts) ? apps.weibo.posts : []) {
    if (wp && !wp.isPlayerPost && wp.accountMode !== 'alt' && (wp.verifyType === 'blue_v' || isOrgOrFanName(wp.authorName))) addOrgSeed(wp.authorName);
  }
  for (const xp of xProfiles) {
    if (xp && !xp.protected && !xp.viewerMain && !xp.viewerPriv && (xp.verified === 'gold' || isOrgOrFanName(xp.name))) addOrgSeed(xp.name);
  }
  for (const fp of fbPeople) {
    if (fp && fp.id !== fbViewerId && isOrgOrFanName(fp.name)) addOrgSeed(fp.name);
  }
  const orgLines = [];
  for (const orgName of orgSeeds.slice(0, 16)) {
    const matcher = buildTargetMatcher([orgName], []);
    const bits = [];
    const wbOrg = wbMainContacts.find((w) => w && matcher(w.name, w.handle))
      || (Array.isArray(apps.weibo?.posts) ? apps.weibo.posts.find((p) => p && !p.isPlayerPost && p.accountMode !== 'alt' && matcher(p.authorName, p.authorHandle)) : null);
    if (wbOrg) {
      const wn = cleanOneLine(wbOrg.name || wbOrg.authorName, 20);
      const wh = cleanOneLine(wbOrg.handle || wbOrg.authorHandle || '', 20);
      const rel = wbOrg.relation === 'mutual' ? '·与玩家大号互关' : wbOrg.relation === 'following' ? '·玩家大号已关注' : '';
      bits.push(`微博「${wn}」${wh ? `(${wh})` : ''}${rel}`);
    }
    const xOrg = xProfiles.find((x) => x && !x.protected && !x.viewerMain && !x.viewerPriv && matcher(x.name, x.handle));
    if (xOrg) {
      bits.push(`X「${cleanOneLine(xOrg.name, 20)}」(${cleanOneLine(xOrg.handle, 20)})${xOrg.following ? '·已关注' : ''}`);
    }
    const fbOrg = fbPeople.find((f) => f && f.id !== fbViewerId && matcher(f.name, f.id));
    if (fbOrg) {
      bits.push(`FB公共主页「${cleanOneLine(fbOrg.name, 20)}」`);
    }
    if (bits.length > 0) {
      orgLines.push(`- ${orgName}：${bits.join(' ｜ ')}`);
    }
  }

  const publicMemoryEnabled = apps.notes?.publicMemoryEnabled !== false;
  const pinnedPublicNote = publicMemoryEnabled
    ? String(apps.notes?.publicMemoryNote || '').trim().slice(0, 2400)
    : '';

  if (
    imBridgeLines.length === 0 &&
    rosterLines.length === 0 &&
    orgLines.length === 0 &&
    crossFeedLines.length === 0 &&
    !pinnedPublicNote
  ) {
    return '';
  }

  const out = ['【跨应用手机内部记忆联动（跨平台账号映射 & 关联互动互通）】'];
  let secNo = 1;
  if (imBridgeLines.length > 0) {
    const hasGroupInImBridge = selectedIm.some((item) => item?.contact?.isGroup);
    out.push(
      `${secNo++}. 关联的 iMessage ${hasGroupInImBridge ? '私聊/群聊' : '一对一私聊'}记录与约定：`,
      ...imBridgeLines,
      isWeiboAlt
        ? '⚠️ 匿名小号防掉马铁律：当前玩家使用的是微博匿名小号！除非玩家在帖文里主动自曝身份，否则任何人（包括上述私聊对象）均不得开天眼认出皮下是玩家！'
        : '⚠️ 私聊防天眼与当事人接梗铁律：① 上述 iMessage 私聊【仅玩家本人与对应的那位私聊对象本人】知晓内情！当玩家 @艾特 TA、回复 TA 或发动态暗指刚才聊过的事时，【该私聊对象本人】发帖、点赞或评论回复必须自然承接刚在 iMessage 聊过的话题与约定，绝不可失忆！② 未参与该段私聊的其他熟人与路人网友【严禁开天眼偷看私聊原话】，旁人只能针对公开帖面与 @艾特 字面看热闹或猜测！'
    );
  }

  if (publicMemoryEnabled && rosterLines.length > 0) {
    out.push(`${secNo++}. 熟人跨平台账号与互关对照（提及或登场时必须原名复用既有账号与亲疏关系，严禁另起新号）：`, ...rosterLines);
  }
  if (publicMemoryEnabled && orgLines.length > 0) {
    out.push(`${secNo++}. 已建档企业 / 机构 / 工作室跨平台对照（同一机构再次发声须原样复用既有的显示大名与 @handle，严禁同主体另起第二个名字）：`, ...orgLines);
  }
  if (publicMemoryEnabled && crossFeedLines.length > 0) {
    out.push(`${secNo++}. 手机其他平台公开动态速览：`, ...crossFeedLines);
  }
  if (pinnedPublicNote) {
    out.push(`${secNo++}. 玩家备忘录置顶《线上社媒公共记忆补充》（全网已知公域背景）：`, pinnedPublicNote);
  }
  return out.length > 1 ? out.join('\n') : '';
}

function readableZhOrOrig(parts, maxLen = 64) {
  const chosen = parts.hasTranslation ? (parts.translation || parts.original) : parts.original;
  return cleanOneLine(chosen, maxLen);
}

/**
 * Builds the real-time panoramic view of the phone's Cross-App Public Social Memory
 * for the pinned top card inside the Notes (`备忘录`) app.
 * Strictly includes ONLY public-facing social state (zero Weibo `alt`, zero X `priv`/`protected`,
 * zero Facebook `friends`-only posts, zero WeChat private Moments, zero 1-on-1 private iMessages).
 */
export function buildPublicSocialMemoryOverview(
  chatState,
  { charName = '', userName = '玩家' } = {}
) {
  const apps = isObj(chatState?.apps) ? chatState.apps : {};
  const fbViewerId = apps.facebook?.viewer?.id || 'me';
  const dirItems = Array.isArray(apps.contacts?.items) ? apps.contacts.items : [];
  const wbMainContacts = Array.isArray(apps.weibo?.contacts?.main) ? apps.weibo.contacts.main : [];
  const xProfiles = Array.isArray(apps.x?.profiles) ? apps.x.profiles : [];
  const fbPeople = Array.isArray(apps.facebook?.people) ? apps.facebook.people : [];
  const imContacts = Array.isArray(apps.imessage?.contacts) ? apps.imessage.contacts : [];

  // 1. Hot searches & global trends
  const trendSectionLines = [];
  let trendCount = 0;
  const wbHots = (Array.isArray(apps.weibo?.hotSearches) ? apps.weibo.hotSearches : [])
    .slice(0, 5)
    .map((h) => {
      const tag = cleanOneLine(h?.tag, 24);
      if (!tag) return '';
      const badge = cleanOneLine(h?.badge, 4);
      return `${tag}${badge ? `[${badge}]` : ''}`;
    })
    .filter(Boolean);
  if (wbHots.length > 0) {
    trendCount += wbHots.length;
    trendSectionLines.push(`· 微博热搜：${wbHots.join('、')}`);
  }

  const xTrends = (Array.isArray(apps.x?.trends) ? apps.x.trends : [])
    .slice(0, 5)
    .map((t) => readableZhOrOrig(splitXTranslation(t?.topic || ''), 24))
    .filter(Boolean);
  if (xTrends.length > 0) {
    trendCount += xTrends.length;
    trendSectionLines.push(`· X 实时趋势：${xTrends.join('、')}`);
  }

  // 2. Recent strictly-public posts across Weibo, X, Facebook & public Live rooms
  const feedSectionLines = [];
  let publicPostCount = 0;

  const wbPublicPosts = (Array.isArray(apps.weibo?.posts) ? apps.weibo.posts : [])
    .filter((p) => p && !(p.isPlayerPost && p.accountMode === 'alt'))
    .slice(0, 4);
  for (const p of wbPublicPosts) {
    const body = cleanWeiboPostText(p.content || '', 68);
    if (!body) continue;
    publicPostCount += 1;
    feedSectionLines.push(`· [微博] ${cleanOneLine(p.authorName, 16)}：「${body}」`);
  }

  const xPublicPosts = (Array.isArray(apps.x?.posts) ? apps.x.posts : [])
    .filter((p) => p && !p.protected && p.accountMode !== 'priv' && !p.isDeletedSnap)
    .slice(0, 4);
  for (const p of xPublicPosts) {
    const body = readableZhOrOrig(splitXTranslation(p.text || ''), 68);
    if (!body) continue;
    publicPostCount += 1;
    const hdl = cleanOneLine(p.authorHandle, 18);
    feedSectionLines.push(`· [X] ${cleanOneLine(p.authorName, 16)}${hdl ? ` (${hdl})` : ''}：「${body}」`);
  }

  const fbPublicPosts = (Array.isArray(apps.facebook?.posts) ? apps.facebook.posts : [])
    .filter((p) => p && p.audience === 'public')
    .slice(0, 4);
  for (const p of fbPublicPosts) {
    const owner = fbPeople.find((o) => o && o.id === p.author);
    const name = p.author === fbViewerId ? userName : (owner?.name || p.author);
    const body = readableZhOrOrig(splitFacebookTranslation(p.text || ''), 68);
    if (!body) continue;
    publicPostCount += 1;
    feedSectionLines.push(`· [Facebook] ${cleanOneLine(name, 16)}：「${body}」`);
  }

  const liveRooms = (Array.isArray(apps.live?.rooms) ? apps.live.rooms : []).slice(0, 2);
  for (const r of liveRooms) {
    if (!r || (!r.hostName && !r.title)) continue;
    publicPostCount += 1;
    feedSectionLines.push(
      `· [TikTok 直播] ${cleanOneLine(r.hostName, 16)}：《${cleanOneLine(r.title, 28)}》`
    );
  }

  // 3. Cross-platform person & organization account registries (exact logic from buildCrossAppContextForSocialApp)
  const personSeeds = [];
  const seenPersonKeys = new Set();
  const addPersonSeed = (name, aliases = []) => {
    const clean = cleanOneLine(name, 24);
    if (!clean || isOrgOrFanName(clean)) return;
    const k = normKey(clean);
    if (!k || k === normKey(userName) || seenPersonKeys.has(k)) return;
    seenPersonKeys.add(k);
    personSeeds.push({ name: clean, aliases: Array.isArray(aliases) ? aliases : [] });
  };
  if (charName) addPersonSeed(charName);
  for (const c of imContacts.slice(0, 16)) {
    if (!c) continue;
    if (c.isGroup && Array.isArray(c.members)) {
      for (const gm of c.members.slice(0, 8)) addPersonSeed(gm);
    } else {
      addPersonSeed(c.name, c.aliases);
    }
  }
  for (const d of dirItems.slice(0, 24)) if (d) addPersonSeed(d.name, d.aliases);
  for (const w of wbMainContacts.slice(0, 24)) {
    if (w && (w.relation === 'mutual' || w.relation === 'following' || w.relation === 'follower')) {
      addPersonSeed(w.name);
    }
  }
  for (const xp of xProfiles.slice(0, 20)) {
    if (xp && !xp.viewerMain && !xp.viewerPriv && !xp.protected) addPersonSeed(xp.name);
  }

  const rosterLines = [];
  for (const p of personSeeds.slice(0, 24)) {
    const matcher = buildTargetMatcher([p.name, ...p.aliases], []);
    const badges = [];
    const dirHit = dirItems.find((d) => d && matcher(d.name));
    if (dirHit && (dirHit.relation || dirHit.title)) {
      badges.push(`身份：${[cleanOneLine(dirHit.relation, 12), cleanOneLine(dirHit.title, 14)].filter(Boolean).join('·')}`);
    }
    const wbHit = wbMainContacts.find((w) => w && matcher(w.name, w.handle));
    if (wbHit) {
      const relMap = { mutual: '大号⇄互关', following: '大号已关注', follower: '关注了大号' };
      const vMap = { gold_v: '金V', blue_v: '蓝V', red_v: '红V' };
      badges.push(
        `微博「${cleanOneLine(wbHit.name, 16)}」${wbHit.handle ? `(${cleanOneLine(wbHit.handle, 18)})` : ''}${vMap[wbHit.verifyType] ? `[${vMap[wbHit.verifyType]}]` : ''}${relMap[wbHit.relation] ? `·${relMap[wbHit.relation]}` : ''}`
      );
    }
    const xHit = xProfiles.find((x) => x && !x.protected && matcher(x.name, x.handle));
    if (xHit) {
      badges.push(`X「${cleanOneLine(xHit.name, 16)}」(${cleanOneLine(xHit.handle, 18)})${xHit.following ? '·已关注' : ''}`);
    }
    const fbHit = fbPeople.find((f) => f && f.id !== fbViewerId && matcher(f.name, f.id));
    if (fbHit && fbHit.friend === 'friends') {
      badges.push('FB好友');
    }
    if (badges.length > 0) {
      rosterLines.push(`· ${p.name}：${badges.join(' ｜ ')}`);
    }
  }

  const orgSeeds = [];
  const seenOrgKeys = new Set();
  const addOrgSeed = (name) => {
    const clean = cleanOneLine(name, 28);
    if (!clean) return;
    const k = compactKey(clean.replace(/(?:的)?(?:官方微博|官方账号|官方帐号|官方主页|官方推特|官微|官博)$/i, ''));
    if (!k || k.length < 2 || seenOrgKeys.has(k) || seenPersonKeys.has(normKey(clean))) return;
    seenOrgKeys.add(k);
    orgSeeds.push(clean);
  };
  for (const w of wbMainContacts) {
    if (w && (w.verifyType === 'blue_v' || isOrgOrFanName(w.name))) addOrgSeed(w.name);
  }
  for (const wp of Array.isArray(apps.weibo?.posts) ? apps.weibo.posts : []) {
    if (wp && !wp.isPlayerPost && wp.accountMode !== 'alt' && (wp.verifyType === 'blue_v' || isOrgOrFanName(wp.authorName))) addOrgSeed(wp.authorName);
  }
  for (const xp of xProfiles) {
    if (xp && !xp.protected && !xp.viewerMain && !xp.viewerPriv && (xp.verified === 'gold' || isOrgOrFanName(xp.name))) addOrgSeed(xp.name);
  }
  for (const fp of fbPeople) {
    if (fp && fp.id !== fbViewerId && isOrgOrFanName(fp.name)) addOrgSeed(fp.name);
  }

  const orgLines = [];
  for (const orgName of orgSeeds.slice(0, 16)) {
    const matcher = buildTargetMatcher([orgName], []);
    const bits = [];
    const wbOrg = wbMainContacts.find((w) => w && matcher(w.name, w.handle))
      || (Array.isArray(apps.weibo?.posts) ? apps.weibo.posts.find((p) => p && !p.isPlayerPost && p.accountMode !== 'alt' && matcher(p.authorName, p.authorHandle)) : null);
    if (wbOrg) {
      const wn = cleanOneLine(wbOrg.name || wbOrg.authorName, 20);
      const wh = cleanOneLine(wbOrg.handle || wbOrg.authorHandle || '', 20);
      const rel = wbOrg.relation === 'mutual' ? '·大号互关' : wbOrg.relation === 'following' ? '·大号已关注' : '';
      bits.push(`微博「${wn}」${wh ? `(${wh})` : ''}${rel}`);
    }
    const xOrg = xProfiles.find((x) => x && !x.protected && !x.viewerMain && !x.viewerPriv && matcher(x.name, x.handle));
    if (xOrg) {
      bits.push(`X「${cleanOneLine(xOrg.name, 20)}」(${cleanOneLine(xOrg.handle, 20)})${xOrg.following ? '·已关注' : ''}`);
    }
    const fbOrg = fbPeople.find((f) => f && f.id !== fbViewerId && matcher(f.name, f.id));
    if (fbOrg) {
      bits.push(`FB公共主页「${cleanOneLine(fbOrg.name, 20)}」`);
    }
    if (bits.length > 0) {
      orgLines.push(`· ${orgName}：${bits.join(' ｜ ')}`);
    }
  }

  const hasLiveContent =
    trendSectionLines.length > 0 ||
    feedSectionLines.length > 0 ||
    rosterLines.length > 0 ||
    orgLines.length > 0;

  const blocks = [];
  if (trendSectionLines.length > 0) {
    blocks.push(`【全网实时热搜与趋势】\n${trendSectionLines.join('\n')}`);
  }
  if (feedSectionLines.length > 0) {
    blocks.push(`【各平台近期公开动态（跨 App 互通池）】\n${feedSectionLines.join('\n')}`);
  }
  if (rosterLines.length > 0) {
    blocks.push(`【熟人跨平台账号与互关映射】\n${rosterLines.join('\n')}`);
  }
  if (orgLines.length > 0) {
    blocks.push(`【已建档企业 / 机构 / 工作室官方号】\n${orgLines.join('\n')}`);
  }

  const sectionsText = hasLiveContent
    ? blocks.join('\n\n')
    : '当前暂无已缓存的跨平台公开社媒动态。\n去微博、X 或 Facebook 刷新一次动态后，这里会自动实时汇总线上刷新跨 App 发给 AI 的公域记忆（热搜趋势、公开动态、角色与机构跨平台账号唯一名录）。';

  const summaryBits = [];
  if (wbHots.length > 0) summaryBits.push(wbHots[0]);
  else if (xTrends.length > 0) summaryBits.push(xTrends[0]);
  if (publicPostCount > 0) summaryBits.push(`${publicPostCount} 条公域动态`);
  if (rosterLines.length > 0) summaryBits.push(`${rosterLines.length} 位跨平台角色`);
  if (orgLines.length > 0) summaryBits.push(`${orgLines.length} 家机构号`);

  const summaryLine = summaryBits.length > 0
    ? summaryBits.join(' · ')
    : '刷一次微博 / X / FB 后自动实时汇总跨 App 公域记忆';

  return {
    hasLiveContent,
    summaryLine,
    sectionsText,
    stats: {
      trendCount,
      publicPostCount,
      personCount: rosterLines.length,
      orgCount: orgLines.length,
    },
  };
}

export function buildCrossAppPhoneContext({
  appId = '',
  chatState = null,
  charName = '',
  userName = '玩家',
  focusText = '',
  activeAccountMode = 'main',
  isInteractiveAction = false,
  imessageContactName = '',
  imessageContactRecord = null,
  directoryContact = null,
} = {}) {
  const scope = String(appId || '').trim().toLowerCase();
  if (!isObj(chatState)) return '';
  if (scope === 'imessage' || scope === 'imessage_profile') {
    const publicEnabled = chatState.apps?.notes?.publicMemoryEnabled !== false;
    const baseIm = buildCrossAppContextForIMessage(chatState, {
      contactName: imessageContactName,
      contactRecord: imessageContactRecord,
      directoryContact,
      charName,
      userName,
      includePublicSocial: publicEnabled,
    });
    if (!publicEnabled) return baseIm;
    const extraNote = String(chatState.apps?.notes?.publicMemoryNote || '').trim().slice(0, 2400);
    if (extraNote) {
      return [baseIm, `【玩家备忘录置顶 · 线上社媒公共记忆补充】\n${extraNote}`].filter(Boolean).join('\n\n');
    }
    return baseIm;
  }
  if (['weibo', 'x', 'facebook', 'wechat', 'live'].includes(scope)) {
    return buildCrossAppContextForSocialApp(chatState, {
      targetAppId: scope,
      charName,
      userName,
      focusText,
      activeAccountMode,
      isInteractiveAction,
    });
  }
  return '';
}
