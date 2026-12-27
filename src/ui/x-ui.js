import {
  MAX_X_THREAD_LEN,
  safeXUrl,
  splitXTranslation,
  normalizeXHandle,
  createFreshXState,
  normalizeXState,
} from '../core/x-protocol.js';
import { buildPersonAvatarKey, resolveCustomAvatarUrl } from '../core/storage.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const AVATAR_PALETTE = [
  '#1d9bf0',
  '#6366f1',
  '#0f766e',
  '#be185d',
  '#b45309',
  '#4338ca',
  '#0369a1',
];

const ICON_SPECS = {
  xLogo: {
    filled: true,
    shapes: [
      [
        'path',
        {
          d: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
          fill: 'currentColor',
          stroke: 'none',
        },
      ],
    ],
  },
  back: {
    shapes: [['path', { d: 'm15 18-6-6 6-6' }]],
  },
  close: {
    shapes: [['path', { d: 'M18 6 6 18M6 6l12 12' }]],
  },
  trash: {
    shapes: [
      ['path', { d: 'M4.5 7h15M9.5 7V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3V7' }],
      ['path', { d: 'M6.8 7l.9 12.2c.1.9.8 1.5 1.7 1.5h5.2c.9 0 1.6-.6 1.7-1.5L17.2 7' }],
    ],
  },
  refresh: {
    shapes: [
      ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
      ['path', { d: 'M20.5 3.5V9h-5.5' }],
    ],
  },
  verified: {
    filled: true,
    shapes: [
      [
        'path',
        {
          d: 'M12 2l2.4 1.8 3-.3.9 2.9 2.7 1.3-.8 2.9 1.6 2.5-2.1 2.2.2 3-2.9.6-1.5 2.6-2.8-1-2.8 1-1.5-2.6-2.9-.6.2-3-2.1-2.2 1.6-2.5-.8-2.9 2.7-1.3.9-2.9 3 .3L12 2z',
          fill: 'currentColor',
          stroke: 'none',
        },
      ],
      [
        'path',
        {
          d: 'm8.8 12.2 2.1 2.1 4.5-4.5',
          fill: 'none',
          stroke: '#ffffff',
          'stroke-width': '2.2',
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
  reply: {
    shapes: [
      [
        'path',
        {
          d: 'M21 11.5a8.4 8.4 0 0 1-9 8.5 9.7 9.7 0 0 1-4-.9L3 21l1.9-4.7A8.3 8.3 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z',
        },
      ],
    ],
  },
  repost: {
    shapes: [
      ['path', { d: 'm17 4 3 3-3 3' }],
      ['path', { d: 'M4 11V9a2 2 0 0 1 2-2h14' }],
      ['path', { d: 'm7 20-3-3 3-3' }],
      ['path', { d: 'M20 13v2a2 2 0 0 1-2 2H4' }],
    ],
  },
  heart: {
    shapes: [
      [
        'path',
        {
          d: 'M12 20.6 4.6 13.4a4.8 4.8 0 0 1 6.8-6.8L12 7.2l.6-.6a4.8 4.8 0 0 1 6.8 6.8L12 20.6Z',
        },
      ],
    ],
  },
  heartFilled: {
    filled: true,
    shapes: [
      [
        'path',
        {
          d: 'M12 20.6 4.6 13.4a4.8 4.8 0 0 1 6.8-6.8L12 7.2l.6-.6a4.8 4.8 0 0 1 6.8 6.8L12 20.6Z',
          fill: 'currentColor',
          stroke: 'none',
        },
      ],
    ],
  },
  views: {
    shapes: [
      ['path', { d: 'M6 20v-7' }],
      ['path', { d: 'M12 20V5' }],
      ['path', { d: 'M18 20v-11' }],
    ],
  },
  bookmark: {
    shapes: [['path', { d: 'M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1Z' }]],
  },
  bookmarkFilled: {
    filled: true,
    shapes: [
      [
        'path',
        {
          d: 'M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1Z',
          fill: 'currentColor',
          stroke: 'none',
        },
      ],
    ],
  },
  plus: {
    shapes: [['path', { d: 'M12 5v14M5 12h14' }]],
  },
  home: {
    shapes: [
      ['path', { d: 'm3 10.5 9-7.5 9 7.5' }],
      ['path', { d: 'M5 9.8V20h14V9.8M9.5 20v-6h5v6' }],
    ],
  },
  search: {
    shapes: [
      ['circle', { cx: '11', cy: '11', r: '7' }],
      ['path', { d: 'm20 20-4.2-4.2' }],
    ],
  },
  bell: {
    shapes: [['path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4' }]],
  },
  user: {
    shapes: [
      ['circle', { cx: '12', cy: '8', r: '4' }],
      ['path', { d: 'M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6' }],
    ],
  },
  note: {
    shapes: [
      ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }],
      ['circle', { cx: '9', cy: '7', r: '3.5' }],
      ['path', { d: 'M19 8v6M16 11h6' }],
    ],
  },
  bolt: {
    filled: true,
    shapes: [
      [
        'path',
        {
          d: 'M13 2 4 14h7l-1 8 10-12h-7l0-8Z',
          fill: 'currentColor',
          stroke: 'none',
        },
      ],
    ],
  },
  photo: {
    shapes: [
      ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '3' }],
      ['circle', { cx: '8.5', cy: '8.5', r: '1.5' }],
      ['path', { d: 'm21 15-5-5L5 21' }],
    ],
  },
  video: {
    shapes: [
      ['rect', { x: '2', y: '5', width: '14', height: '14', rx: '3' }],
      ['path', { d: 'm16 10 6-3v10l-6-3' }],
    ],
  },
  pin: {
    shapes: [
      ['path', { d: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z' }],
      ['circle', { cx: '12', cy: '10', r: '2.5' }],
    ],
  },
  calendar: {
    shapes: [
      ['rect', { x: '3', y: '5', width: '18', height: '16', rx: '2' }],
      ['path', { d: 'M16 3v4M8 3v4M3 10h18' }],
    ],
  },
  check: {
    shapes: [['path', { d: 'm5 12 4.2 4.2L19 6.5' }]],
  },
  edit: {
    shapes: [['path', { d: 'm14 5 5 5M4 20l5-1L20 8a2 2 0 0 0-4-4L5 15l-1 5Z' }]],
  },
  globe: {
    shapes: [
      ['circle', { cx: '12', cy: '12', r: '9' }],
      ['path', { d: 'M3 12h18M12 3c3 3.3 3 14.7 0 18M12 3c-3 3.3-3 14.7 0 18' }],
    ],
  },
  share: {
    shapes: [
      ['path', { d: 'M12 3v12' }],
      ['path', { d: 'm7 8 5-5 5 5' }],
      ['path', { d: 'M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5' }],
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
  const spec = ICON_SPECS[name] || ICON_SPECS.xLogo;
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', spec.filled ? 'none' : 'currentColor');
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

function avatarInitial(name, handle = '') {
  const raw = String(name || '').trim() || String(handle || '').replace(/^@+/, '').trim() || 'X';
  const ch = [...raw][0] || 'X';
  return /^[a-z]$/i.test(ch) ? ch.toUpperCase() : ch;
}

function formatCompactCount(value) {
  if (typeof value === 'string' && /[kKmMbBwW万亿]/.test(value)) return value;
  const n = Number(value) || 0;
  if (n <= 0) return '';
  if (n < 1000) return String(n);
  if (n < 1000000) {
    const k = n / 1000;
    return `${k >= 100 ? Math.round(k) : k.toFixed(n % 1000 >= 100 ? 1 : 0)}K`;
  }
  if (n < 1000000000) {
    return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  return `${(n / 1000000000).toFixed(2).replace(/\.?0+$/, '')}B`;
}

function formatExactOrCompact(value) {
  const n = Number(value) || 0;
  if (n < 10000) return String(Math.max(0, Math.round(n)));
  if (n < 1000000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  if (n < 1000000000) return `${(n / 1000000).toFixed(2).replace(/\.?0+$/, '')}M`;
  return `${(n / 1000000000).toFixed(2).replace(/\.?0+$/, '')}B`;
}

function handleLookupKey(handle) {
  return normalizeXHandle(handle).toLowerCase();
}

/**
 * Rich bilingual default mock data showcasing every signature X feature on first open:
 * 1. Overseas fashion-week late-night post (`@liyao_official`, blue verified) + bilingual `⟡译文⟡` + photo scene card
 * 2. Quote Post (`quoteOf`) + hilarious Community Note (`读者添加了背景信息`) debunking a PR denial
 * 3. `🔒` Protected Account 2-Tweet Thread (`threadGroupId`) from secret locked alt (`@afterhours_ly 🔒`) + `⚡ 秒删截屏`
 * 4. Worldwide & Entertainment Trending list (`#LiYaoMilan`, `Taro Boba Gate`, `#LongNightDrama`, etc.)
 * 5. Unread `🔒` Lock Follow Request notification with interactive `批准 / 忽略` buttons
 */
export function createDefaultXMockData(charName = '黎曜', userName = '夏知微') {
  const host = str(charName).trim() || '黎曜';
  const player = str(userName).trim() || '夏知微';
  const hostHandle = host === '黎曜' ? '@liyao_official' : normalizeXHandle('', host);
  const studioHandle = host === '黎曜' ? '@liyao_studio' : `${hostHandle}_studio`.slice(0, 28);
  const lockHandle = '@afterhours_ly';
  const playerHandle = player === '夏知微' ? '@xiazhiwei' : normalizeXHandle('', player);

  return normalizeXState(
    {
      activeAccount: 'main',
      accounts: {
        main: {
          name: player,
          handle: playerHandle,
          bio: 'Actor ·《长夜灯火》热拍中 | Coffee first, lines second.',
          location: 'Shanghai / Hengdian',
          joined: 'Joined March 2022',
          verified: 'blue',
          protected: false,
          followers: 482000,
          following: 86,
          initializedFromPersona: true,
        },
        priv: {
          name: '凌晨三点半不睡',
          handle: '@330am_taro',
          bio: '🔒 仅互关可见 · 废话回收站 / 截图拉黑',
          location: 'Nowhere',
          joined: 'Joined October 2024',
          verified: 'none',
          protected: true,
          followers: 9,
          following: 14,
        },
      },
      profiles: [
        {
          id: 'xp_host_main',
          handle: hostHandle,
          name: host,
          bio: `Actor. Milan Fashion Week AW26 ·《长夜灯火》饰 沈渡。`,
          location: 'Milan / Beijing',
          verified: 'blue',
          protected: false,
          following: true,
          followsViewer: true,
          pendingFollowRequest: false,
        },
        {
          id: 'xp_host_priv',
          handle: lockHandle,
          name: '3:15 AM',
          bio: `🔒 ${host}的私人失眠废片箱 · 严禁外传 / 认出也别戳穿`,
          location: '3:15 AM Balcony',
          verified: 'none',
          protected: true,
          following: true,
          followsViewer: false,
          pendingFollowRequest: true,
        },
        {
          id: 'xp_host_studio',
          handle: studioHandle,
          name: `${host}工作室 Official`,
          bio: `Official Studio of ${host} · 商务与媒体联络 studio@liyao.example`,
          location: 'Beijing',
          verified: 'gold',
          protected: false,
          following: true,
          followsViewer: true,
          pendingFollowRequest: false,
        },
        {
          id: 'xp_melon_bot',
          handle: '@cent_melon_bot',
          name: 'C-Ent Melon Daily',
          bio: 'Daily C-Drama & Fashion Week tea · 搬运海外瓜田，理性吃瓜',
          location: 'Worldwide',
          verified: 'blue',
          protected: false,
          following: false,
          followsViewer: false,
          pendingFollowRequest: false,
        },
        {
          id: 'xp_linqi',
          handle: '@linqi_35mm',
          name: '林栖 Lin Qi',
          bio: '🔒 Stylist & 35mm film hoarder · 剧组造型师的私密树洞',
          location: 'Shanghai',
          verified: 'none',
          protected: true,
          following: true,
          followsViewer: true,
          pendingFollowRequest: false,
        },
      ],
      trends: [
        {
          rank: 1,
          category: 'Fashion · Worldwide Trending',
          topic: '#LiYaoMilan',
          postsCount: '184K posts',
          summary: `${host}米兰秋冬大秀头排生图与雨夜阳台路透登顶多国世趋`,
        },
        {
          rank: 2,
          category: 'Entertainment · Trending',
          topic: 'Taro Boba Gate',
          postsCount: '92.4K posts',
          summary: '工作室“只喝美式”严正声明遭 X 社区注释光速拆台，海外剧粉笑疯',
        },
        {
          rank: 3,
          category: 'TV · Trending',
          topic: '#LongNightDrama',
          postsCount: '67.8K posts',
          summary: `《长夜灯火》雨夜庭院一镜到底路透热议，${host}与${player}对手戏张力拉满`,
        },
        {
          rank: 4,
          category: 'Trending in Entertainment',
          topic: 'Community Notes MVP',
          postsCount: '31.5K posts',
          summary: '网友盘点内娱工作室公关文在 X 被“读者添加了背景信息”公开处刑合集',
        },
        {
          rank: 5,
          category: 'Photography · Trending',
          topic: '#800TFilmSet',
          postsCount: '19.2K posts',
          summary: '横店夜戏 800T 电影胶片幕后原片引发复古胶片质感讨论',
        },
      ],
      posts: [
        {
          id: 'x_post_1',
          authorName: host,
          authorHandle: hostHandle,
          verified: 'blue',
          protected: false,
          accountMode: 'npc',
          isPlayerPost: false,
          isDeletedSnap: false,
          time: '14m',
          text: `Milan at 2:40 AM. Fitted the last velvet trench for tomorrow’s front row, yet my script margins still smell like Hengdian’s hot taro boba. Stop doomscrolling and get some sleep, ${playerHandle}. #LiYaoMilan⟡米兰凌晨两点四十。刚试完明天大秀头排的最后一件丝绒风衣，偏偏剧本页边好像还沾着横店热芋泥波波的甜味。别熬夜刷手机了，快去睡，${playerHandle}。#LiYaoMilan⟡`,
          media: [
            {
              type: 'photo',
              url: '',
              alt: 'Rainy night wrought-iron balcony in Milan: a black velvet trench draped over a chair beside an annotated script and half an espresso⟡米兰老城区雨夜铸铁阳台：黑色丝绒风衣搭在椅背上，圆桌旁放着写满批注的《长夜灯火》剧本与半杯意式浓缩⟡',
            },
          ],
          quoteOf: null,
          threadGroupId: '',
          threadIndex: 0,
          communityNote: '',
          repliesCount: 2,
          repostsCount: 4200,
          likesCount: 38900,
          viewsCount: '612K',
          likedByMe: false,
          repostedByMe: false,
          bookmarkedByMe: false,
          replies: [
            {
              id: 'xr_1',
              parent: null,
              authorName: '林栖 Lin Qi',
              authorHandle: '@linqi_35mm',
              verified: 'none',
              protected: true,
              time: '10m',
              text: `Bold words from someone who asked me three times if Hengdian woke up yet.⟡某人明明十分钟前还问了我三次国内天亮没有，嘴倒是挺硬。⟡`,
              likesCount: 618,
              likedByMe: false,
            },
            {
              id: 'xr_2',
              parent: 'xr_1',
              authorName: host,
              authorHandle: hostHandle,
              verified: 'blue',
              protected: false,
              time: '7m',
              text: `Go pack the cufflinks, Lin.⟡去收你的袖扣吧，林老师。⟡`,
              likesCount: 1240,
              likedByMe: false,
            },
          ],
        },
        {
          id: 'x_post_2',
          authorName: `${host}工作室 Official`,
          authorHandle: studioHandle,
          verified: 'gold',
          protected: false,
          accountMode: 'npc',
          isPlayerPost: false,
          isDeletedSnap: false,
          time: '42m',
          text: `Clarification: During Milan Fashion Week prep, Mr. ${host} strictly follows an iced-americano-only diet and NEVER orders sweet taro milk tea on set. Please stop spreading false rumors!⟡严正声明：米兰时装周备战期间，${host}先生严格执行黑咖啡自律食谱，绝无在片场点甜味芋泥奶茶一事，请勿轻信不实路透！⟡`,
          media: [],
          quoteOf: {
            id: 'x_post_gossip',
            authorName: 'C-Ent Melon Daily',
            authorHandle: '@cent_melon_bot',
            verified: 'blue',
            protected: false,
            time: '1h',
            text: `Spotted outside Gate 3 before departure: two identical taro boba cups with handwritten "less ice, extra taro" stickers heading straight into ${host}’s van 👀 #LongNightDrama⟡出发前横店三号门路透：两杯贴着同款手写“少冰多芋泥”标签的奶茶径直进了${host}的保姆车 👀 #长夜灯火⟡`,
            mediaAlt: 'Telephoto night shot: two identical taro boba cups with handwritten "less ice, extra taro" stickers carried into the van⟡夜拍长焦画面：两杯同款手写“少冰多芋泥”贴纸的芋泥波波奶茶被护在怀里带上保姆车⟡',
          },
          threadGroupId: '',
          threadIndex: 0,
          communityNote: `Readers added context: In backstage rehearsal footage uploaded by stylist @linqi_35mm 20 minutes earlier, Mr. ${host} is clearly cradling the "extra taro" cup and refusing to let the director touch it. The studio deleted the clip 4 minutes after posting this denial.⟡读者添加了背景信息：在造型师 @linqi_35mm 20分钟前上传的走戏花絮里，${host}本人正把那杯“多芋泥”宝贝地护在怀里不让导演碰。工作室发完本条辟谣 4 分钟后就心虚删掉了花絮切片。⟡`,
          repliesCount: 1,
          repostsCount: 8900,
          likesCount: 64200,
          viewsCount: '1.4M',
          likedByMe: false,
          repostedByMe: false,
          bookmarkedByMe: true,
          replies: [
            {
              id: 'xr_3',
              parent: null,
              authorName: 'C-Ent Melon Daily',
              authorHandle: '@cent_melon_bot',
              verified: 'blue',
              protected: false,
              time: '29m',
              text: `Getting cooked by X Community Notes within 15 minutes is a new C-Ent PR speedrun record 😭⟡发声明不到十五分钟就被 X 社区注释贴脸开大，内娱公关速通新纪录诞生了 😭⟡`,
              likesCount: 5420,
              likedByMe: false,
            },
          ],
        },
        {
          id: 'x_post_3',
          authorName: '3:15 AM',
          authorHandle: lockHandle,
          verified: 'none',
          protected: true,
          accountMode: 'npc',
          isPlayerPost: false,
          isDeletedSnap: false,
          time: '35m',
          text: `Jet lag is brutal. Just watched my own studio get ratioed by Community Notes in 4K and nearly choked on my espresso. Tell Zhao to confiscate the intern’s Wi-Fi.⟡倒时差真要命。刚在首页高清围观自家工作室被社区注释公开处刑，差点被浓缩咖啡呛死。谁去把赵哥的网线拔了。⟡`,
          media: [],
          quoteOf: null,
          threadGroupId: 'th_ly_lock_1',
          threadIndex: 1,
          communityNote: '',
          repliesCount: 0,
          repostsCount: 0,
          likesCount: 7,
          viewsCount: '19',
          likedByMe: false,
          repostedByMe: false,
          bookmarkedByMe: false,
          replies: [],
        },
        {
          id: 'x_post_4',
          authorName: '3:15 AM',
          authorHandle: lockHandle,
          verified: 'none',
          protected: true,
          accountMode: 'npc',
          isPlayerPost: false,
          isDeletedSnap: true,
          time: '33m',
          text: `And for the record, that cup wasn’t mine—I was keeping it warm against the van heater for someone whose fingers freeze before every night take. Deleting in 3 mins, screenshot = block.⟡顺便申明，那杯根本不是我喝的——我是替某个每次拍夜戏前手指都冰凉的人搁在暖风口温着。三分钟后删，截图拉黑。⟡`,
          media: [
            {
              type: 'photo',
              url: '',
              alt: '锁推秒删原图：保姆车暖风出风口前，一只骨节分明的手替人拢着半杯温热的少冰芋泥波波',
            },
          ],
          quoteOf: null,
          threadGroupId: 'th_ly_lock_1',
          threadIndex: 2,
          communityNote: '',
          repliesCount: 1,
          repostsCount: 0,
          likesCount: 11,
          viewsCount: '23',
          likedByMe: true,
          repostedByMe: false,
          bookmarkedByMe: true,
          replies: [
            {
              id: 'xr_4',
              parent: null,
              authorName: '林栖 Lin Qi',
              authorHandle: '@linqi_35mm',
              verified: 'none',
              protected: true,
              time: '31m',
              text: `Too late, already screenshotted for posterity 📸⟡晚了，已经截图留档准备随份子的时候放幻灯片了 📸⟡`,
              likesCount: 4,
              likedByMe: false,
            },
          ],
        },
        {
          id: 'x_post_gossip',
          authorName: 'C-Ent Melon Daily',
          authorHandle: '@cent_melon_bot',
          verified: 'blue',
          protected: false,
          accountMode: 'npc',
          isPlayerPost: false,
          isDeletedSnap: false,
          time: '1h',
          text: `Spotted outside Gate 3 before departure: two identical taro boba cups with handwritten "less ice, extra taro" stickers heading straight into ${host}’s van 👀 #LongNightDrama⟡出发前横店三号门路透：两杯贴着同款手写“少冰多芋泥”标签的奶茶径直进了${host}的保姆车 👀 #长夜灯火⟡`,
          media: [
            {
              type: 'photo',
              url: '',
              alt: '夜拍长焦画面：两杯同款手写“少冰多芋泥”贴纸的芋泥波波奶茶被护在怀里带上保姆车',
            },
          ],
          quoteOf: null,
          threadGroupId: '',
          threadIndex: 0,
          communityNote: '',
          repliesCount: 0,
          repostsCount: 3100,
          likesCount: 18400,
          viewsCount: '520K',
          likedByMe: false,
          repostedByMe: false,
          bookmarkedByMe: false,
          replies: [],
        },
      ],
      notifications: [
        {
          id: 'xn_lock_req_1',
          kind: 'lock_request',
          actorName: '3:15 AM',
          actorHandle: lockHandle,
          verified: 'none',
          protected: true,
          text: '🔒 请求关注你的锁推小号 @330am_taro',
          postId: '',
          time: '6m',
          read: false,
        },
        {
          id: 'xn_mention_1',
          kind: 'mention',
          actorName: host,
          actorHandle: hostHandle,
          verified: 'blue',
          protected: false,
          text: `在米兰凌晨推文中提及了你 ${playerHandle}`,
          postId: 'x_post_1',
          time: '14m',
          read: false,
        },
        {
          id: 'xn_snap_1',
          kind: 'deleted_catch',
          actorName: '3:15 AM',
          actorHandle: lockHandle,
          verified: 'none',
          protected: true,
          text: '⚡ 你关注的锁推小号刚秒删了一条串推（已自动保留截屏快照）',
          postId: 'x_post_4',
          time: '30m',
          read: false,
        },
        {
          id: 'xn_quote_1',
          kind: 'quote',
          actorName: `${host}工作室 Official`,
          actorHandle: studioHandle,
          verified: 'gold',
          protected: false,
          text: '引用辟谣了芋泥波波路透，并被读者添加了社区背景信息',
          postId: 'x_post_2',
          time: '42m',
          read: true,
        },
      ],
      activePostId: '',
      activeProfileHandle: '',
      unreadCount: 3,
      lastError: null,
    },
    player
  );
}

/**
 * Creates the X (Twitter) sub-app controller for Cyber Phone.
 * Contract: `createXSubApp({ getDoc, getWin, notifyIsland }) -> { render(vm, callbacks), resetState() }`
 */
export function createXSubApp({ getDoc, getWin, notifyIsland } = {}) {
  const local = {
    tab: 'home', // 'home' | 'explore' | 'notifications' | 'profile'
    returnTab: 'home',
    feedSubtab: 'for_you', // 'for_you' | 'following' | 'locked'
    manualFollowDraft: '',
    profileSubtab: 'posts', // 'posts' | 'replies' | 'likes' | 'bookmarks'
    viewingHandle: '', // empty => viewing own active account profile; '@...' => viewing NPC profile
    postId: '', // non-empty => viewing Post Detail
    searchQuery: '',
    topicFilter: '',
    defaultLang: 'en',
    translatedKeys: new Set(),
    helpfulNotes: new Map(), // postId -> 'yes' | 'no'
    replyDrafts: new Map(), // postId -> string
    replyParentMap: new Map(), // postId -> { id, authorHandle }
    replyDeliveryMode: 'silent_refresh', // 'silent_refresh' | 'story_turn'
    publishDeliveryMode: 'silent_refresh', // 'silent_refresh' | 'story_turn'
    refreshDeliveryMode: 'silent_refresh',
    followDeliveryMode: 'local',
    overlay: null, // null | { kind: 'accountSwitcher' | 'repostMenu' | 'composer' | 'profileEditor' | 'lightbox', ... }
    scrollPositions: new Map(),
  };

  let rootEl = null;
  let lastVm = null;
  let lastCallbacks = {};
  let lastState = null;
  let lastScrollEl = null;
  let lastScrollKey = '';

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
        // Ignore host island error.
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
    local.tab = 'home';
    local.returnTab = 'home';
    local.feedSubtab = 'for_you';
    local.profileSubtab = 'posts';
    local.viewingHandle = '';
    local.postId = '';
    local.searchQuery = '';
    local.topicFilter = '';
    local.defaultLang = 'en';
    local.translatedKeys.clear();
    local.helpfulNotes.clear();
    local.replyDrafts.clear();
    local.replyParentMap.clear();
    local.replyDeliveryMode = 'silent_refresh';
    local.publishDeliveryMode = 'silent_refresh';
    local.refreshDeliveryMode = 'silent_refresh';
    local.followDeliveryMode = 'local';
    local.overlay = null;
    local.scrollPositions.clear();
    lastScrollEl = null;
    lastScrollKey = '';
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
    const focusKey = active.getAttribute && active.getAttribute('data-x-focus');
    if (!focusKey) return null;
    return {
      key: focusKey,
      start: typeof active.selectionStart === 'number' ? active.selectionStart : null,
      end: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
    };
  }

  function restoreFocus(doc, focusInfo) {
    if (!focusInfo || !rootEl || typeof rootEl.querySelector !== 'function') return;
    const target = rootEl.querySelector(`[data-x-focus="${focusInfo.key}"]`);
    if (!target || typeof target.focus !== 'function') return;
    try {
      target.focus({ preventScroll: true });
      if (focusInfo.start !== null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(focusInfo.start, focusInfo.end ?? focusInfo.start);
      }
    } catch {
      // Ignore focus errors in minimal DOM tests.
    }
  }

  function rerenderSelf() {
    if (!lastVm) return;
    render(lastVm, lastCallbacks);
  }

  /* ------------------------------------------------------------------------ *
   * Navigation & Sheet Helpers
   * ------------------------------------------------------------------------ */

  function getActiveViewerAccount(state) {
    const mode = state.activeAccount === 'priv' ? 'priv' : 'main';
    return {
      mode,
      account: state.accounts[mode],
    };
  }

  function findPostById(state, postId) {
    if (!postId) return null;
    return state.posts.find((p) => p.id === postId) || null;
  }

  function findProfileByHandle(state, handle) {
    if (!handle) return null;
    const hKey = handleLookupKey(handle);
    return state.profiles.find((p) => handleLookupKey(p.handle) === hKey) || null;
  }

  function isViewerHandle(state, handle) {
    const hKey = handleLookupKey(handle);
    if (!hKey) return '';
    if (hKey === handleLookupKey(state.accounts.main.handle)) return 'main';
    if (hKey === handleLookupKey(state.accounts.priv.handle)) return 'priv';
    return '';
  }

  function openPostDetail(postId) {
    if (!lastState || !findPostById(lastState, postId)) return;
    local.returnTab = local.tab;
    local.postId = postId;
    local.overlay = null;
    rerenderSelf();
  }

  function openProfileByHandle(handle, authorFallback = null) {
    if (!lastState) return;
    const viewerMatch = isViewerHandle(lastState, handle);
    local.postId = '';
    local.overlay = null;
    if (viewerMatch) {
      if (viewerMatch !== lastState.activeAccount) {
        emit('onSwitchXAccount', viewerMatch);
      }
      local.viewingHandle = '';
      local.tab = 'profile';
      local.profileSubtab = 'posts';
      rerenderSelf();
      return;
    }
    local.returnTab = local.tab;
    local.viewingHandle = normalizeXHandle(handle, authorFallback?.name || '');
    local.tab = 'profile';
    local.profileSubtab = 'posts';
    rerenderSelf();
  }

  function openAccountSwitcher() {
    local.overlay = { kind: 'accountSwitcher' };
    rerenderSelf();
  }

  function openRepostSheet(postId) {
    local.overlay = { kind: 'repostMenu', postId };
    rerenderSelf();
  }

  function openThreadComposer({ quotePostId = '', initialText = '', accountMode = '' } = {}) {
    const defaultMode =
      accountMode === 'priv' || accountMode === 'main'
        ? accountMode
        : lastState?.activeAccount || 'main';
    local.overlay = {
      kind: 'composer',
      accountMode: defaultMode,
      drafts: [initialText || ''],
      quotePostId: quotePostId || '',
      mediaOpen: false,
      mediaUrl: '',
      mediaAlt: '',
    };
    rerenderSelf();
  }

  function openProfileEditor(accountMode) {
    const state = lastState;
    if (!state) return;
    const mode = accountMode === 'priv' ? 'priv' : 'main';
    const acct = state.accounts[mode];
    local.overlay = {
      kind: 'profileEditor',
      accountMode: mode,
      name: acct.name || '',
      handle: acct.handle || '',
      bio: acct.bio || '',
      location: acct.location || '',
    };
    rerenderSelf();
  }

  function isShowingXTranslation(key = '') {
    if (local.defaultLang === 'zh') {
      return key ? !local.translatedKeys.has(key) : true;
    }
    return key ? local.translatedKeys.has(key) : false;
  }

  function resolveXDisplayText(rawText, key = '', fallback = '') {
    const parts = splitXTranslation(rawText);
    if (!parts.hasTranslation) {
      return parts.original || fallback;
    }
    return (isShowingXTranslation(key) ? parts.translation : parts.original) || parts.original || fallback;
  }

  function buildSyncedAltNode(doc, rawAlt, key, className, fallback = 'Editorial scene') {
    const parts = splitXTranslation(rawAlt);
    if (!parts.hasTranslation) {
      return makeEl(doc, 'div', className, parts.original || fallback);
    }
    const showTr = isShowingXTranslation(key);
    const wrap = makeEl(doc, 'div', className);
    wrap.dataset.xSyncKey = key;
    const zhSpan = makeEl(doc, 'span', 'st-cp-x-alt-zh', parts.translation);
    zhSpan.hidden = !showTr;
    const origSpan = makeEl(doc, 'span', 'st-cp-x-alt-orig', parts.original);
    origSpan.hidden = showTr;
    wrap.appendChild(zhSpan);
    wrap.appendChild(origSpan);
    return wrap;
  }

  function syncXAltNodesForKey(key) {
    if (!key || !rootEl || typeof rootEl.querySelectorAll !== 'function') return;
    const showTr = isShowingXTranslation(key);
    const nodes = rootEl.querySelectorAll('[data-x-sync-key]');
    for (const node of nodes) {
      if (node.dataset.xSyncKey !== key) continue;
      const zhEl = node.querySelector('.st-cp-x-alt-zh');
      const origEl = node.querySelector('.st-cp-x-alt-orig');
      if (zhEl) zhEl.hidden = !showTr;
      if (origEl) origEl.hidden = showTr;
    }
  }

  function extractXHashtags(strVal) {
    const out = [];
    const rx = /#[\w\u4e00-\u9fa5]+/g;
    let m;
    while ((m = rx.exec(String(strVal || ''))) !== null) {
      out.push(m[0]);
    }
    return out;
  }

  function resolvePairedXTopicAliases(state, rawTopic) {
    const base = String(rawTopic || '').trim();
    if (!base) return { aliases: [], refreshTopic: '' };
    const aliasMap = new Map();
    const addAlias = (phrase) => {
      const clean = String(phrase || '').replace(/⟡+/g, '').trim();
      if (!clean) return;
      const k = clean.toLowerCase();
      if (!aliasMap.has(k)) aliasMap.set(k, clean);
      const bare = clean.replace(/^#+/, '').trim();
      if (bare && !aliasMap.has(bare.toLowerCase())) aliasMap.set(bare.toLowerCase(), bare);
    };

    const baseParts = splitXTranslation(base);
    if (baseParts.hasTranslation) {
      addAlias(baseParts.original);
      addAlias(baseParts.translation);
    } else {
      addAlias(baseParts.original || base);
    }

    const matchesKnownAlias = (candidate) => {
      const clean = String(candidate || '').replace(/⟡+/g, '').trim().toLowerCase();
      if (!clean) return false;
      const bare = clean.replace(/^#+/, '').trim();
      return aliasMap.has(clean) || (Boolean(bare) && aliasMap.has(bare));
    };

    const inspectBilingual = (rawText, { isTrendTopic = false } = {}) => {
      const parts = splitXTranslation(rawText);
      if (!parts.hasTranslation) return;
      if (isTrendTopic) {
        const origTopic = parts.original.trim();
        const trTopic = parts.translation.trim();
        if (origTopic && trTopic && (matchesKnownAlias(origTopic) || matchesKnownAlias(trTopic))) {
          addAlias(origTopic);
          addAlias(trTopic);
        }
      }
      const origTags = extractXHashtags(parts.original);
      const trTags = extractXHashtags(parts.translation);
      if (origTags.length === 0 || trTags.length === 0) return;
      if (origTags.length === trTags.length) {
        for (let i = 0; i < origTags.length; i += 1) {
          if (matchesKnownAlias(origTags[i]) || matchesKnownAlias(trTags[i])) {
            addAlias(origTags[i]);
            addAlias(trTags[i]);
          }
        }
      } else if (origTags.some(matchesKnownAlias) || trTags.some(matchesKnownAlias)) {
        origTags.forEach(addAlias);
        trTags.forEach(addAlias);
      }
    };

    for (const tr of Array.isArray(state?.trends) ? state.trends : []) {
      if (tr?.topic) inspectBilingual(tr.topic, { isTrendTopic: true });
    }
    for (const p of Array.isArray(state?.posts) ? state.posts : []) {
      if (!p) continue;
      inspectBilingual(p.text);
      if (p.quoteOf?.text) inspectBilingual(p.quoteOf.text);
      if (p.communityNote) inspectBilingual(p.communityNote);
    }

    const allCleanValues = [...aliasMap.values()];
    const fullHashtags = allCleanValues.filter((v) => v.startsWith('#'));
    const asciiHashtag = fullHashtags.find((v) => /^#[A-Za-z0-9_]+$/.test(v));
    const cjkHashtag = fullHashtags.find((v) => /[\u4e00-\u9fa5]/.test(v));

    let refreshTopic = '';
    if (baseParts.hasTranslation) {
      const origClean = baseParts.original.trim();
      const trClean = baseParts.translation.trim();
      refreshTopic =
        origClean && trClean && origClean.toLowerCase() !== trClean.toLowerCase()
          ? `${origClean} (${trClean})`
          : (origClean || trClean);
    } else if (asciiHashtag && cjkHashtag && asciiHashtag.toLowerCase() !== cjkHashtag.toLowerCase()) {
      refreshTopic = `${asciiHashtag} (${cjkHashtag})`;
    } else {
      const asciiPhrase = allCleanValues.find((v) => /[A-Za-z]/.test(v) && !/[\u4e00-\u9fa5]/.test(v));
      const cjkPhrase = allCleanValues.find((v) => /[\u4e00-\u9fa5]/.test(v));
      refreshTopic =
        asciiPhrase && cjkPhrase && asciiPhrase.toLowerCase() !== cjkPhrase.toLowerCase()
          ? `${asciiPhrase} (${cjkPhrase})`
          : (baseParts.original || base).replace(/⟡+/g, ' ').trim();
    }

    return {
      aliases: [...aliasMap.keys()],
      refreshTopic,
    };
  }

  function openMediaLightbox({ media, post = null, mediaIndex = 0, authorName, authorHandle, time }) {
    if (post && lastCallbacks && typeof lastCallbacks.onOpenMediaLightbox === 'function') {
      const mediaList = Array.isArray(post.media) && post.media.length > 0
        ? post.media
        : [media || { type: 'photo', url: '', alt: 'Post photo' }];
      const safeIdx = Math.max(0, Math.min(mediaList.length - 1, Number(mediaIndex) || 0));
      lastCallbacks.onOpenMediaLightbox({
        appId: 'x',
        postId: post.id,
        authorName: authorName || post.authorName || '',
        authorHandle: authorHandle || post.authorHandle || '',
        time: time || post.time || '',
        isPlayerPost: Boolean(post.isPlayerPost),
        isAltAccount: post.accountMode === 'priv',
        mediaIndex: safeIdx,
        totalMediaCount: mediaList.length,
        items: mediaList.map((m, i) => ({
          mediaIndex: i,
          caption: m?.alt || `推文配图 ${i + 1}`,
          url: safeXUrl(m?.url || ''),
        })),
      });
      return;
    }
    local.overlay = {
      kind: 'lightbox',
      media: media || { type: 'photo', url: '', alt: 'Post photo' },
      authorName: authorName || '',
      authorHandle: authorHandle || '',
      time: time || '',
    };
    rerenderSelf();
  }

  /* ------------------------------------------------------------------------ *
   * Reusable Atomic UI Builders (DOM-Only)
   * ------------------------------------------------------------------------ */

  function buildIconButton(doc, className, label, iconName, iconSize, onClick) {
    const btn = makeEl(doc, 'button', className);
    btn.type = 'button';
    if (label) {
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }
    const strokeW = iconName === 'refresh' ? 2 : 1.9;
    btn.appendChild(createSvgIcon(doc, iconName, iconSize, strokeW));
    if (typeof onClick === 'function') {
      btn.addEventListener('click', onClick);
    }
    return btn;
  }

  function buildAvatar(doc, { name = '', handle = '', size = 38, isPriv = false } = {}) {
    const av = makeEl(doc, 'span', 'st-cp-x-avatar');
    const seed = `${handle || ''}|${name || ''}`;
    const bg = isPriv
      ? '#4c1d95'
      : AVATAR_PALETTE[hashText(seed) % AVATAR_PALETTE.length];
    av.style.width = `${size}px`;
    av.style.height = `${size}px`;
    av.style.background = bg;
    av.style.fontSize = `${Math.max(11, Math.round(size * 0.43))}px`;
    const span = makeEl(doc, 'span', '', avatarInitial(name, handle));
    av.appendChild(span);
    const cleanH = str(handle).trim().replace(/^@+/, '').toLowerCase();
    const mainH = str(lastState?.accounts?.main?.handle).trim().replace(/^@+/, '').toLowerCase();
    const privH = str(lastState?.accounts?.priv?.handle).trim().replace(/^@+/, '').toLowerCase();
    const isOwnMain = Boolean(cleanH && mainH && cleanH === mainH);
    const isOwnPriv = Boolean(cleanH && privH && cleanH === privH);
    const customSrc = resolveCustomAvatarUrl(lastVm?.prefs, {
      isSelf: isOwnMain,
      altScope: isOwnPriv ? '__x_priv__' : '',
      name,
      handle,
    });
    if (customSrc) {
      const img = makeEl(doc, 'img', 'st-cp-custom-avatar-img');
      img.setAttribute('src', customSrc);
      img.setAttribute('alt', '');
      img.setAttribute('draggable', 'false');
      img.addEventListener('error', () => {
        if (typeof img.remove === 'function') img.remove();
      });
      av.appendChild(img);
    }
    return av;
  }

  function appendVerifiedAndLockBadges(doc, parent, { verified = 'none', isProtected = false, size = 15 } = {}) {
    if (verified === 'blue' || verified === 'gold') {
      const badge = makeEl(
        doc,
        'span',
        `st-cp-x-badge ${verified === 'gold' ? 'st-cp-x-badge--gold' : 'st-cp-x-badge--blue'}`
      );
      badge.setAttribute(
        'aria-label',
        verified === 'gold' ? 'Official Gold Verified' : 'Verified Account'
      );
      badge.appendChild(createSvgIcon(doc, 'verified', size, 0));
      parent.appendChild(badge);
    }
    if (isProtected) {
      const lockWrap = makeEl(doc, 'span', 'st-cp-x-lock-icon');
      lockWrap.setAttribute('aria-label', 'Protected Locked Account');
      lockWrap.appendChild(createSvgIcon(doc, 'lock', Math.max(12, size - 2), 2.1));
      parent.appendChild(lockWrap);
    }
  }

  /**
   * Renders rich text with `#hashtag` and `@mention` entity highlighting using pure DOM nodes.
   */
  function buildRichEntityText(doc, rawText, className = 'st-cp-x-text') {
    const container = makeEl(doc, 'div', className);
    const content = String(rawText ?? '');
    if (!content) return container;

    const entityRegex = /([#@][a-zA-Z0-9_\u4e00-\u9fff.-]+)/g;
    let cursor = 0;
    let match;

    while ((match = entityRegex.exec(content)) !== null) {
      if (match.index > cursor) {
        container.appendChild(doc.createTextNode(content.slice(cursor, match.index)));
      }
      const token = match[1];
      const entitySpan = makeEl(doc, 'span', 'st-cp-x-entity', token);
      entitySpan.addEventListener('click', (e) => {
        e.stopPropagation();
        if (token.startsWith('@')) {
          openProfileByHandle(token);
        } else if (token.startsWith('#')) {
          local.postId = '';
          local.tab = 'explore';
          local.topicFilter = token;
          rerenderSelf();
        }
      });
      container.appendChild(entitySpan);
      cursor = entityRegex.lastIndex;
    }

    if (cursor < content.length) {
      container.appendChild(doc.createTextNode(content.slice(cursor)));
    }
    return container;
  }

  function buildTranslatableBlock(
    doc,
    rawText,
    key,
    textClass = 'st-cp-x-text',
    labels = { show: 'Translate post', hide: 'Show original' }
  ) {
    const wrap = makeEl(doc, 'div', 'st-cp-x-body-wrap');
    const parts = splitXTranslation(rawText);

    if (!parts.hasTranslation) {
      wrap.appendChild(buildRichEntityText(doc, parts.original, textClass));
      return wrap;
    }

    if (local.defaultLang === 'zh') {
      const showOriginal = local.translatedKeys.has(key);
      const zhMainEl = buildRichEntityText(
        doc,
        parts.translation,
        `${textClass} st-cp-x-text--zh`
      );
      zhMainEl.hidden = showOriginal;

      const origEl = buildRichEntityText(
        doc,
        parts.original,
        `${textClass} st-cp-x-text--orig`
      );
      origEl.hidden = !showOriginal;

      const toggleBtn = makeEl(
        doc,
        'button',
        'st-cp-x-translate-btn',
        showOriginal ? labels.show : labels.hide
      );
      toggleBtn.type = 'button';
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextShowOrig = !local.translatedKeys.has(key);
        if (nextShowOrig) local.translatedKeys.add(key);
        else local.translatedKeys.delete(key);
        zhMainEl.hidden = nextShowOrig;
        origEl.hidden = !nextShowOrig;
        toggleBtn.textContent = nextShowOrig ? labels.show : labels.hide;
        syncXAltNodesForKey(key);
      });

      wrap.appendChild(zhMainEl);
      wrap.appendChild(origEl);
      wrap.appendChild(toggleBtn);
      return wrap;
    }

    wrap.appendChild(buildRichEntityText(doc, parts.original, textClass));
    const isTranslated = local.translatedKeys.has(key);
    const toggleBtn = makeEl(
      doc,
      'button',
      'st-cp-x-translate-btn',
      isTranslated ? labels.hide : labels.show
    );
    toggleBtn.type = 'button';

    const transBox = buildRichEntityText(doc, parts.translation, 'st-cp-x-translation-box');
    transBox.hidden = !isTranslated;

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextOpen = !local.translatedKeys.has(key);
      if (nextOpen) local.translatedKeys.add(key);
      else local.translatedKeys.delete(key);
      toggleBtn.textContent = nextOpen ? labels.hide : labels.show;
      transBox.hidden = !nextOpen;
      syncXAltNodesForKey(key);
    });

    wrap.appendChild(toggleBtn);
    wrap.appendChild(transBox);

    return wrap;
  }

  function buildStatusBanners(doc, state, isGenerating, generatingLabel = '') {
    const frag = doc.createDocumentFragment();
    if (isGenerating) {
      const loading = makeEl(doc, 'div', 'st-cp-x-banner st-cp-x-banner--loading');
      loading.appendChild(makeEl(doc, 'span', 'st-cp-x-spinner'));
      loading.appendChild(
        makeEl(doc, 'span', '', str(generatingLabel).trim() || '正在同步 X 全球时间线与大小号动态…')
      );
      frag.appendChild(loading);
    }
    if (state.lastError) {
      const err = makeEl(doc, 'div', 'st-cp-x-banner st-cp-x-banner--error', state.lastError);
      frag.appendChild(err);
    }
    return frag;
  }

  /* ------------------------------------------------------------------------ *
   * Header Builders (Main 44px X Header & Sub-View Detail Header)
   * ------------------------------------------------------------------------ */

  function buildMainHeader(doc, state, isGenerating) {
    const header = makeEl(doc, 'header', 'st-cp-x-topbar');
    const { mode, account } = getActiveViewerAccount(state);

    const left = makeEl(doc, 'div', 'st-cp-x-topbar-left');
    left.appendChild(
      buildIconButton(doc, 'st-cp-x-iconbtn', '返回桌面', 'back', 17, (e) => {
        e.stopPropagation();
        emit('onSwitchScreen', 'home');
      })
    );

    const acctPill = makeEl(
      doc,
      'button',
      `st-cp-x-account-pill${mode === 'priv' ? ' is-priv' : ''}`
    );
    acctPill.type = 'button';
    acctPill.setAttribute(
      'aria-label',
      mode === 'priv'
        ? `切换账号（当前：锁推小号 ${account.handle}）`
        : `切换账号（当前：公开大号 ${account.handle}）`
    );
    acctPill.title = '点击切换公开大号 / 🔒 锁推私密小号';
    acctPill.appendChild(
      buildAvatar(doc, {
        name: account.name,
        handle: account.handle,
        size: 22,
        isPriv: mode === 'priv',
      })
    );
    acctPill.appendChild(
      makeEl(
        doc,
        'span',
        'st-cp-x-account-pill-label',
        mode === 'priv' ? '锁推小号' : account.name || '大号'
      )
    );
    if (mode === 'priv' || account.protected) {
      const lockBadge = makeEl(doc, 'span', 'st-cp-x-account-lock-badge');
      lockBadge.appendChild(createSvgIcon(doc, 'lock', 11, 2.2));
      acctPill.appendChild(lockBadge);
    }
    acctPill.addEventListener('click', (e) => {
      e.stopPropagation();
      openAccountSwitcher();
    });
    left.appendChild(acctPill);
    header.appendChild(left);

    const center = makeEl(doc, 'div', 'st-cp-x-topbar-center');
    const logoWrap = makeEl(doc, 'span', 'st-cp-x-logo');
    logoWrap.appendChild(createSvgIcon(doc, 'xLogo', 20, 0));
    center.appendChild(logoWrap);
    header.appendChild(center);

    const right = makeEl(doc, 'div', 'st-cp-x-topbar-right');
    const refreshBtn = buildIconButton(
      doc,
      `st-cp-x-iconbtn${isGenerating ? ' is-spinning' : ''}`,
      '刷新 X',
      'refresh',
      18,
      (e) => {
        e.stopPropagation();
        if (local.tab === 'explore') {
          emit('onRefreshX', {
            kind: 'trend',
            topic: local.topicFilter || local.searchQuery.trim() || '',
            handle: '',
            postId: '',
            deliveryMode: local.refreshDeliveryMode,
          });
        } else if (local.tab === 'profile' && local.viewingHandle) {
          emit('onRefreshX', {
            kind: 'profile',
            topic: '',
            handle: local.viewingHandle,
            postId: '',
            deliveryMode: local.refreshDeliveryMode,
          });
        } else {
          const payload = {
            kind: 'timeline',
            topic: '',
            handle: '',
            postId: '',
            deliveryMode: local.refreshDeliveryMode,
          };
          if (local.feedSubtab && local.feedSubtab !== 'for_you') {
            payload.feedSubtab = local.feedSubtab;
          }
          emit('onRefreshX', payload);
        }
      }
    );
    refreshBtn.disabled = isGenerating;
    right.appendChild(refreshBtn);

    right.appendChild(
      buildIconButton(doc, 'st-cp-x-iconbtn', '收起手机', 'close', 16, (e) => {
        e.stopPropagation();
        emit('onToggleOpen', false);
      })
    );
    header.appendChild(right);

    return header;
  }

  function buildSubHeader(doc, { title, subtitle = '', onBack, onRefresh, isGenerating = false }) {
    const header = makeEl(doc, 'header', 'st-cp-x-topbar');
    const left = makeEl(doc, 'div', 'st-cp-x-topbar-left');
    left.style.flex = '1 1 auto';

    left.appendChild(
      buildIconButton(doc, 'st-cp-x-iconbtn st-cp-x-iconbtn--ghost', '返回上一页', 'back', 19, (e) => {
        e.stopPropagation();
        onBack();
      })
    );

    const titleWrap = makeEl(doc, 'div', 'st-cp-x-nav-title-wrap');
    titleWrap.appendChild(makeEl(doc, 'h1', 'st-cp-x-nav-title', title));
    if (subtitle) {
      titleWrap.appendChild(makeEl(doc, 'div', 'st-cp-x-nav-sub', subtitle));
    }
    left.appendChild(titleWrap);
    header.appendChild(left);

    const right = makeEl(doc, 'div', 'st-cp-x-topbar-right');
    if (typeof onRefresh === 'function') {
      const refreshBtn = buildIconButton(
        doc,
        `st-cp-x-iconbtn${isGenerating ? ' is-spinning' : ''}`,
        '刷新当前页',
        'refresh',
        18,
        (e) => {
          e.stopPropagation();
          onRefresh();
        }
      );
      refreshBtn.disabled = isGenerating;
      right.appendChild(refreshBtn);
    }

    right.appendChild(
      buildIconButton(doc, 'st-cp-x-iconbtn', '收起手机', 'close', 16, (e) => {
        e.stopPropagation();
        emit('onToggleOpen', false);
      })
    );
    header.appendChild(right);
    return header;
  }

  /* ------------------------------------------------------------------------ *
   * Tweet Media, Quote Card, Community Notes & 5-Icon Engagement Builders
   * ------------------------------------------------------------------------ */

  function buildMediaGrid(doc, post) {
    if (!Array.isArray(post.media) || post.media.length === 0) return null;
    const grid = makeEl(
      doc,
      'div',
      `st-cp-x-media-grid${post.media.length > 1 ? ' is-multi' : ''}`
    );

    post.media.slice(0, 4).forEach((item, index) => {
      const card = makeEl(doc, 'button', 'st-cp-x-media-card');
      card.type = 'button';
      card.dataset.sceneTone = String(hashText(item.alt || `${post.id}:${index}`) % 5);
      const postTransKey = `post:${post.id}`;
      const displayAlt = resolveXDisplayText(
        item.alt,
        postTransKey,
        item.type === 'video' ? '视频画面' : '推文图片'
      );
      card.setAttribute('aria-label', `查看媒体：${displayAlt}`);
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        openMediaLightbox({
          media: item,
          post,
          mediaIndex: index,
          authorName: post.authorName,
          authorHandle: post.authorHandle,
          time: post.time,
        });
      });

      const appendEditorialScene = () => {
        card.classList.add('is-scene-card');
        const fallback = makeEl(doc, 'div', 'st-cp-x-media-fallback');
        const top = makeEl(doc, 'div', 'st-cp-x-media-top');

        const kindPill = makeEl(doc, 'span', 'st-cp-x-media-pill');
        kindPill.appendChild(createSvgIcon(doc, item.type === 'video' ? 'video' : 'photo', 11, 2));
        kindPill.appendChild(makeEl(doc, 'span', '', item.type === 'video' ? 'VIDEO' : 'PHOTO'));
        top.appendChild(kindPill);

        top.appendChild(makeEl(doc, 'span', 'st-cp-x-media-pill', 'ALT'));
        fallback.appendChild(top);
        fallback.appendChild(
          buildSyncedAltNode(doc, item.alt, postTransKey, 'st-cp-x-media-caption', 'Editorial scene')
        );
        card.appendChild(fallback);
      };

      const safeUrl = safeXUrl(item.url);
      if (safeUrl) {
        const img = doc.createElement('img');
        img.src = safeUrl;
        img.alt = displayAlt || 'Post media';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
          if (typeof img.remove === 'function') img.remove();
          appendEditorialScene();
        });
        card.appendChild(img);
      } else {
        appendEditorialScene();
      }

      grid.appendChild(card);
    });

    return grid;
  }

  function buildQuoteCard(doc, state, quoteOf, keyPrefix) {
    if (!isObj(quoteOf)) return null;
    const card = makeEl(doc, 'div', 'st-cp-x-quote-card');
    card.setAttribute('role', 'link');
    card.setAttribute('aria-label', `引用 ${quoteOf.authorName} (${quoteOf.authorHandle}) 的推文`);

    card.addEventListener('click', (e) => {
      e.stopPropagation();
      if (quoteOf.id && findPostById(state, quoteOf.id)) {
        openPostDetail(quoteOf.id);
      } else if (quoteOf.authorHandle) {
        openProfileByHandle(quoteOf.authorHandle, { name: quoteOf.authorName });
      }
    });

    const head = makeEl(doc, 'div', 'st-cp-x-quote-head');
    head.appendChild(
      buildAvatar(doc, {
        name: quoteOf.authorName,
        handle: quoteOf.authorHandle,
        size: 18,
        isPriv: quoteOf.protected,
      })
    );
    head.appendChild(makeEl(doc, 'span', 'st-cp-x-quote-author', quoteOf.authorName));
    appendVerifiedAndLockBadges(doc, head, {
      verified: quoteOf.verified,
      isProtected: quoteOf.protected,
      size: 13,
    });
    head.appendChild(
      makeEl(doc, 'span', 'st-cp-x-quote-meta', `${quoteOf.authorHandle} · ${quoteOf.time}`)
    );
    card.appendChild(head);

    if (quoteOf.text) {
      card.appendChild(
        buildTranslatableBlock(
          doc,
          quoteOf.text,
          `${keyPrefix}:quote:${quoteOf.id || quoteOf.authorHandle}`,
          'st-cp-x-quote-text',
          { show: 'Translate quote', hide: 'Show original' }
        )
      );
    }

    if (quoteOf.mediaAlt) {
      const quoteKey = `${keyPrefix}:quote:${quoteOf.id || quoteOf.authorHandle}`;
      const mediaTag = makeEl(doc, 'div', 'st-cp-x-quote-media-tag');
      mediaTag.appendChild(createSvgIcon(doc, 'photo', 12, 1.9));
      mediaTag.appendChild(buildSyncedAltNode(doc, quoteOf.mediaAlt, quoteKey, 'st-cp-x-quote-alt-text', 'Photo'));
      card.appendChild(mediaTag);
    }

    return card;
  }

  function buildCommunityNote(doc, post) {
    if (!post.communityNote) return null;
    const note = makeEl(doc, 'section', 'st-cp-x-note');
    note.setAttribute('aria-label', 'Readers added context · 读者添加了背景信息');
    note.addEventListener('click', (e) => e.stopPropagation());

    const head = makeEl(doc, 'div', 'st-cp-x-note-head');
    const iconWrap = makeEl(doc, 'span', 'st-cp-x-note-icon');
    iconWrap.appendChild(createSvgIcon(doc, 'note', 15, 2.1));
    head.appendChild(iconWrap);
    head.appendChild(
      makeEl(doc, 'span', 'st-cp-x-note-title', 'Readers added context · 读者添加了背景信息')
    );
    note.appendChild(head);

    const bodyWrap = makeEl(doc, 'div', 'st-cp-x-note-body');
    bodyWrap.appendChild(
      buildTranslatableBlock(
        doc,
        post.communityNote,
        `note:${post.id}`,
        'st-cp-x-text',
        { show: 'Translate context · 查看中文背景信息', hide: 'Show original context' }
      )
    );
    note.appendChild(bodyWrap);

    const foot = makeEl(doc, 'div', 'st-cp-x-note-foot');
    const rated = local.helpfulNotes.get(post.id) || '';
    foot.appendChild(
      makeEl(
        doc,
        'span',
        '',
        rated ? '感谢你对背景信息的反馈' : '这条背景信息对你有帮助吗？'
      )
    );

    const btns = makeEl(doc, 'div', 'st-cp-x-note-btns');
    for (const [choice, label] of [
      ['yes', '有帮助'],
      ['no', '存疑'],
    ]) {
      const btn = makeEl(
        doc,
        'button',
        `st-cp-x-note-rate-btn${rated === choice ? ' is-selected' : ''}`,
        label
      );
      btn.type = 'button';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (local.helpfulNotes.get(post.id) === choice) {
          local.helpfulNotes.delete(post.id);
        } else {
          local.helpfulNotes.set(post.id, choice);
        }
        rerenderSelf();
      });
      btns.appendChild(btn);
    }
    foot.appendChild(btns);
    note.appendChild(foot);

    return note;
  }

  function buildTweetActions(doc, post) {
    const bar = makeEl(doc, 'div', 'st-cp-x-actions');

    // 1. Reply
    const replyBtn = makeEl(doc, 'button', 'st-cp-x-action-btn st-cp-x-action-btn--reply');
    replyBtn.type = 'button';
    replyBtn.setAttribute('aria-label', `回复 (${post.repliesCount})`);
    replyBtn.appendChild(createSvgIcon(doc, 'reply', 16, 1.85));
    const replyCountTxt = formatCompactCount(post.repliesCount);
    if (replyCountTxt) replyBtn.appendChild(makeEl(doc, 'span', '', replyCountTxt));
    replyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openPostDetail(post.id);
    });
    bar.appendChild(replyBtn);

    // 2. Repost / Quote menu
    const repostBtn = makeEl(
      doc,
      'button',
      `st-cp-x-action-btn st-cp-x-action-btn--repost${post.repostedByMe ? ' is-active' : ''}`
    );
    repostBtn.type = 'button';
    repostBtn.setAttribute('aria-label', `转推或引用 (${post.repostsCount})`);
    repostBtn.appendChild(createSvgIcon(doc, 'repost', 16, 1.85));
    const repostCountTxt = formatCompactCount(post.repostsCount);
    if (repostCountTxt) repostBtn.appendChild(makeEl(doc, 'span', '', repostCountTxt));
    repostBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openRepostSheet(post.id);
    });
    bar.appendChild(repostBtn);

    // 3. Like
    const likeBtn = makeEl(
      doc,
      'button',
      `st-cp-x-action-btn st-cp-x-action-btn--like${post.likedByMe ? ' is-active' : ''}`
    );
    likeBtn.type = 'button';
    likeBtn.setAttribute('aria-label', `喜欢 (${post.likesCount})`);
    likeBtn.appendChild(createSvgIcon(doc, post.likedByMe ? 'heartFilled' : 'heart', 16, 1.85));
    const likeCountTxt = formatCompactCount(post.likesCount);
    if (likeCountTxt) likeBtn.appendChild(makeEl(doc, 'span', '', likeCountTxt));
    likeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onInteractX', {
        postId: post.id,
        replyId: null,
        action: 'like',
      });
    });
    bar.appendChild(likeBtn);

    // 4. Views
    const viewsBtn = makeEl(doc, 'button', 'st-cp-x-action-btn st-cp-x-action-btn--views');
    viewsBtn.type = 'button';
    viewsBtn.setAttribute('aria-label', `查看量 ${post.viewsCount}`);
    viewsBtn.appendChild(createSvgIcon(doc, 'views', 16, 1.85));
    if (post.viewsCount) viewsBtn.appendChild(makeEl(doc, 'span', '', post.viewsCount));
    viewsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openPostDetail(post.id);
    });
    bar.appendChild(viewsBtn);

    // 5. Bookmark
    const bookmarkBtn = makeEl(
      doc,
      'button',
      `st-cp-x-action-btn st-cp-x-action-btn--bookmark${post.bookmarkedByMe ? ' is-active' : ''}`
    );
    bookmarkBtn.type = 'button';
    bookmarkBtn.setAttribute('aria-label', post.bookmarkedByMe ? '取消书签' : '加入书签');
    bookmarkBtn.appendChild(
      createSvgIcon(doc, post.bookmarkedByMe ? 'bookmarkFilled' : 'bookmark', 16, 1.85)
    );
    bookmarkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onInteractX', {
        postId: post.id,
        replyId: null,
        action: 'bookmark',
      });
    });
    bar.appendChild(bookmarkBtn);

    // 6. Share full tweet (including media, quote, note & replies) to iMessage / AI
    const shareBtn = makeEl(doc, 'button', 'st-cp-x-action-btn st-cp-x-action-btn--share');
    shareBtn.type = 'button';
    shareBtn.setAttribute('aria-label', '转发完整推文与评论到信息');
    shareBtn.appendChild(createSvgIcon(doc, 'share', 16, 1.85));
    shareBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const lines = [];
      const threadPeers = post.threadGroupId && Array.isArray(lastState?.posts)
        ? lastState.posts
            .filter((p) => p && p.threadGroupId === post.threadGroupId)
            .slice()
            .sort((a, b) => (Number(a.threadIndex) || 0) - (Number(b.threadIndex) || 0))
        : [];
      const targetPosts = threadPeers.length > 1 ? threadPeers : [post];
      const isMultiThread = targetPosts.length > 1;
      const mergedReplies = [];
      const seenReplyIds = new Set();

      targetPosts.forEach((tp, idx) => {
        if (idx > 0) lines.push('');
        const flags = [
          tp.protected ? '🔒锁推' : '',
          tp.isDeletedSnap ? '⚡秒删截屏' : '',
          isMultiThread ? `串推 ${idx + 1}/${targetPosts.length}` : '',
        ].filter(Boolean);
        const origBody = splitXTranslation(tp.text).original;
        if (flags.length > 0 || origBody) {
          lines.push(`${flags.length > 0 ? `[${flags.join(' · ')}] ` : ''}${origBody}`.trim());
        }
        if (Array.isArray(tp.media) && tp.media.length > 0) {
          const cleanAlts = tp.media.map((m) => {
            const mp = splitXTranslation(m?.alt || '');
            return mp.original || mp.translation || m?.kind || '图片';
          });
          lines.push(`[配图：${cleanAlts.join('；')}]`);
        }
        if (tp.quoteOf) {
          const qOrig = splitXTranslation(tp.quoteOf.text).original;
          const qAltParts = splitXTranslation(tp.quoteOf.mediaAlt || '');
          const qAlt = qAltParts.original || qAltParts.translation;
          lines.push(
            `[引用 ${tp.quoteOf.authorName || ''} ${tp.quoteOf.authorHandle || ''}：${qOrig}${qAlt ? ` (配图: ${qAlt})` : ''}]`
              .replace(/\s+/g, ' ')
              .trim()
          );
        }
        if (tp.communityNote) {
          lines.push(`[社区背景信息：${splitXTranslation(tp.communityNote).original}]`);
        }
        for (const r of Array.isArray(tp.replies) ? tp.replies : []) {
          if (!r) continue;
          const rKey = r.id || `${r.authorHandle}:${r.text}`;
          if (seenReplyIds.has(rKey)) continue;
          seenReplyIds.add(rKey);
          mergedReplies.push(r);
        }
      });

      const orderedReplies = buildOrderedReplyRows(mergedReplies);
      if (orderedReplies.length > 0) {
        lines.push('');
        lines.push(`【评论区 (${orderedReplies.length})】`);
        for (const { reply, nested } of orderedReplies) {
          const rOrig = splitXTranslation(reply.text).original;
          if (!rOrig) continue;
          const prefix = nested ? '  ↳ ' : '• ';
          const rAuthor = reply.authorHandle
            ? `${reply.authorName || reply.authorHandle} (${reply.authorHandle})`
            : (reply.authorName || '网友');
          lines.push(`${prefix}${rAuthor}：${rOrig}`);
        }
      }
      const authorLabel = post.authorName && post.authorHandle
        ? `${post.authorName} (${post.authorHandle})`
        : (post.authorName || post.authorHandle || 'X');
      emit('onOpenShareToIMessage', {
        appId: 'x',
        appLabel: isMultiThread ? `X 串推 (${targetPosts.length})` : 'X',
        itemId: post.id,
        author: authorLabel,
        snippet: lines.join('\n').trim() || '分享了一条推文',
      });
    });
    bar.appendChild(shareBtn);

    return bar;
  }

  function buildTweetRow(doc, state, post, { hasThreadNext = false, hasThreadPrev = false, threadTotal = 0 } = {}) {
    const cls = [
      'st-cp-x-tweet',
      hasThreadNext ? 'is-thread-connected' : '',
      hasThreadPrev ? 'is-thread-continuation' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const article = makeEl(doc, 'article', cls);
    article.dataset.postId = post.id;
    article.addEventListener('click', () => openPostDetail(post.id));

    // Left Gutter: 1-char Avatar + Thread vertical connector line
    const gutter = makeEl(doc, 'div', 'st-cp-x-gutter');
    const avatarBtn = makeEl(doc, 'button', 'st-cp-x-avatar-btn');
    avatarBtn.type = 'button';
    avatarBtn.setAttribute('aria-label', `查看 ${post.authorName} 的主页`);
    avatarBtn.appendChild(
      buildAvatar(doc, {
        name: post.authorName,
        handle: post.authorHandle,
        size: 38,
        isPriv: post.protected,
      })
    );
    avatarBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openProfileByHandle(post.authorHandle, { name: post.authorName });
    });
    gutter.appendChild(avatarBtn);

    if (hasThreadNext) {
      const line = makeEl(doc, 'span', 'st-cp-x-thread-line');
      line.setAttribute('aria-hidden', 'true');
      gutter.appendChild(line);
    }
    article.appendChild(gutter);

    // Main Content Column
    const main = makeEl(doc, 'div', 'st-cp-x-main');

    const authorRow = makeEl(doc, 'div', 'st-cp-x-author-row');
    const nameBtn = makeEl(doc, 'button', 'st-cp-x-author-name', post.authorName);
    nameBtn.type = 'button';
    nameBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openProfileByHandle(post.authorHandle, { name: post.authorName });
    });
    authorRow.appendChild(nameBtn);
    appendVerifiedAndLockBadges(doc, authorRow, {
      verified: post.verified,
      isProtected: post.protected,
      size: 15,
    });
    authorRow.appendChild(
      makeEl(doc, 'span', 'st-cp-x-author-meta', `${post.authorHandle} · ${post.time}`)
    );
    const delTweetBtn = makeEl(doc, 'button', 'st-cp-x-del-btn');
    delTweetBtn.type = 'button';
    delTweetBtn.title = '删除这条推文';
    delTweetBtn.setAttribute('aria-label', `删除 ${post.authorName} 的推文`);
    delTweetBtn.appendChild(createSvgIcon(doc, 'trash', 13.5, 1.85));
    delTweetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (local.postId === post.id) local.postId = '';
      local.replyParentMap.delete(post.id);
      emit('onDeleteXPost', { postId: post.id });
    });
    authorRow.appendChild(delTweetBtn);
    main.appendChild(authorRow);

    if (post.isDeletedSnap || (post.threadGroupId && threadTotal > 1)) {
      const flairs = makeEl(doc, 'div', 'st-cp-x-flairs');
      if (post.isDeletedSnap) {
        const snapPill = makeEl(doc, 'span', 'st-cp-x-snap-pill');
        snapPill.appendChild(createSvgIcon(doc, 'bolt', 11, 0));
        snapPill.appendChild(makeEl(doc, 'span', '', '⚡ 秒删截屏'));
        flairs.appendChild(snapPill);
      }
      if (post.threadGroupId && threadTotal > 1) {
        flairs.appendChild(
          makeEl(
            doc,
            'span',
            'st-cp-x-thread-pill',
            `串推 ${post.threadIndex || 1}/${threadTotal}`
          )
        );
      }
      main.appendChild(flairs);
    }

    if (post.text) {
      main.appendChild(buildTranslatableBlock(doc, post.text, `post:${post.id}`));
    }

    const mediaEl = buildMediaGrid(doc, post);
    if (mediaEl) main.appendChild(mediaEl);

    const quoteEl = buildQuoteCard(doc, state, post.quoteOf, `post:${post.id}`);
    if (quoteEl) main.appendChild(quoteEl);

    const noteEl = buildCommunityNote(doc, post);
    if (noteEl) main.appendChild(noteEl);

    main.appendChild(buildTweetActions(doc, post));
    article.appendChild(main);

    return article;
  }

  function renderPostFeedList(doc, state, posts, emptyTitle, emptySub, onEmptyCta = null) {
    const wrap = makeEl(doc, 'div', 'st-cp-x-feed-pad');
    if (!posts || posts.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-x-empty');
      empty.appendChild(makeEl(doc, 'div', 'st-cp-x-empty-title', emptyTitle));
      empty.appendChild(makeEl(doc, 'div', 'st-cp-x-empty-sub', emptySub));
      if (typeof onEmptyCta === 'function') {
        const ctaWrap = makeEl(doc, 'div', 'st-cp-x-empty-cta');
        const btn = makeEl(doc, 'button', 'st-cp-x-primary-btn', '立即刷新 X 动态');
        btn.type = 'button';
        btn.addEventListener('click', onEmptyCta);
        ctaWrap.appendChild(btn);
        empty.appendChild(ctaWrap);
      }
      wrap.appendChild(empty);
      return wrap;
    }

    const threadTotals = new Map();
    for (const p of posts) {
      if (p.threadGroupId) {
        threadTotals.set(p.threadGroupId, (threadTotals.get(p.threadGroupId) || 0) + 1);
      }
    }

    posts.forEach((post, idx) => {
      const prev = idx > 0 ? posts[idx - 1] : null;
      const next = idx + 1 < posts.length ? posts[idx + 1] : null;
      const hasThreadPrev = Boolean(
        post.threadGroupId && prev && prev.threadGroupId === post.threadGroupId
      );
      const hasThreadNext = Boolean(
        post.threadGroupId && next && next.threadGroupId === post.threadGroupId
      );
      wrap.appendChild(
        buildTweetRow(doc, state, post, {
          hasThreadPrev,
          hasThreadNext,
          threadTotal: post.threadGroupId ? threadTotals.get(post.threadGroupId) || 0 : 0,
        })
      );
    });

    return wrap;
  }

  /* ------------------------------------------------------------------------ *
   * 4 Primary Tab Views: Home / Explore / Notifications / Profile
   * ------------------------------------------------------------------------ */

  function buildHomeSubtabs(doc) {
    const bar = makeEl(doc, 'nav', 'st-cp-x-subtabs');
    bar.setAttribute('aria-label', 'X 时间线分区');

    const tabs = [
      ['for_you', 'For you'],
      ['following', 'Following'],
      ['locked', '🔒 锁推圈'],
    ];

    for (const [id, label] of tabs) {
      const btn = makeEl(
        doc,
        'button',
        `st-cp-x-subtab${local.feedSubtab === id ? ' is-active' : ''}`
      );
      btn.type = 'button';
      btn.setAttribute('aria-selected', local.feedSubtab === id ? 'true' : 'false');
      const inner = makeEl(doc, 'span', 'st-cp-x-subtab-inner', label);
      btn.appendChild(inner);
      btn.addEventListener('click', () => {
        local.feedSubtab = id;
        rerenderSelf();
      });
      bar.appendChild(btn);
    }
    return bar;
  }

  function buildHomeView(doc, state, isGenerating, generatingLabel) {
    const frag = doc.createDocumentFragment();
    frag.appendChild(buildStatusBanners(doc, state, isGenerating, generatingLabel));

    if (local.feedSubtab === 'locked') {
      const { mode, account } = getActiveViewerAccount(state);
      const strip = makeEl(doc, 'div', 'st-cp-x-lock-strip');
      const info = makeEl(doc, 'span', 'st-cp-x-lock-strip-info');
      info.appendChild(createSvgIcon(doc, 'lock', 13, 2.1));
      info.appendChild(
        makeEl(
          doc,
          'span',
          '',
          mode === 'priv'
            ? `正以锁推小号 ${account.handle} 潜伏浏览互关私密推文`
            : `当前为公开大号 ${account.handle} · 可一键切至锁推小号发言`
        )
      );
      strip.appendChild(info);

      const switchBtn = makeEl(
        doc,
        'button',
        'st-cp-x-lock-strip-btn',
        mode === 'priv' ? '切回大号' : '切锁推小号'
      );
      switchBtn.type = 'button';
      switchBtn.addEventListener('click', () => {
        emit('onSwitchXAccount', mode === 'priv' ? 'main' : 'priv');
      });
      strip.appendChild(switchBtn);
      frag.appendChild(strip);
    }

    if (local.feedSubtab === 'following') {
      const addFollowBar = makeEl(doc, 'form', 'st-cp-x-add-follow-bar');
      const addInput = makeEl(doc, 'input', 'st-cp-x-add-follow-input');
      addInput.type = 'text';
      addInput.maxLength = 48;
      addInput.placeholder = '输入角色名或 @账号直接加关注（下次刷新自动补全档案）…';
      addInput.setAttribute('aria-label', '输入名字手动加关注');
      addInput.setAttribute('data-x-focus', 'manual-follow-input');
      addInput.value = local.manualFollowDraft || '';
      const addBtn = makeEl(doc, 'button', 'st-cp-x-add-follow-btn', '+ 关注');
      addBtn.type = 'submit';
      addBtn.disabled = !str(addInput.value).trim();
      addInput.addEventListener('input', () => {
        local.manualFollowDraft = addInput.value;
        addBtn.disabled = !str(addInput.value).trim();
      });
      addFollowBar.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = str(local.manualFollowDraft).trim();
        if (!val) return;
        local.manualFollowDraft = '';
        emit('onUpdateXFollow', {
          name: val.startsWith('@') ? '' : val,
          handle: val.startsWith('@') ? val : '',
          action: 'follow',
          deliveryMode: 'local',
        });
      });
      addFollowBar.appendChild(addInput);
      addFollowBar.appendChild(addBtn);
      frag.appendChild(addFollowBar);
    }

    const followingHandles = new Set(
      state.profiles.filter((p) => p.following).map((p) => handleLookupKey(p.handle))
    );

    const visiblePosts = state.posts.filter((post) => {
      if (local.feedSubtab === 'following') {
        return post.isPlayerPost || followingHandles.has(handleLookupKey(post.authorHandle));
      }
      if (local.feedSubtab === 'locked') {
        return post.protected || post.accountMode === 'priv' || post.isDeletedSnap;
      }
      // For you: show public tweets + player tweets + protected tweets from followed accounts
      if (post.protected && !post.isPlayerPost) {
        const prof = findProfileByHandle(state, post.authorHandle);
        return prof ? prof.following : true;
      }
      return true;
    });

    frag.appendChild(
      renderPostFeedList(
        doc,
        state,
        visiblePosts,
        local.feedSubtab === 'locked' ? '锁推圈暂无私密动态' : '时间线暂无推文',
        local.feedSubtab === 'locked'
          ? '互关好友的 🔒 锁推碎碎念与 ⚡ 秒删截屏会出现在这里。'
          : '点击右上角刷新或右下角 + 发推，开启海外舆论与大小号暗流。',
        () => {
          const payload = {
            kind: 'timeline',
            topic: '',
            handle: '',
            postId: '',
            deliveryMode: local.refreshDeliveryMode,
          };
          if (local.feedSubtab && local.feedSubtab !== 'for_you') {
            payload.feedSubtab = local.feedSubtab;
          }
          emit('onRefreshX', payload);
        }
      )
    );
    return frag;
  }

  function buildExploreView(doc, state, isGenerating, generatingLabel) {
    const frag = doc.createDocumentFragment();

    const searchWrap = makeEl(doc, 'div', 'st-cp-x-search-wrap');
    const searchBox = makeEl(doc, 'div', 'st-cp-x-search-box');
    searchBox.appendChild(createSvgIcon(doc, 'search', 15, 2));
    const input = makeEl(doc, 'input', 'st-cp-x-search-input');
    input.type = 'search';
    input.placeholder = 'Search X trends, #hashtags, @handles';
    input.value = local.searchQuery;
    input.setAttribute('aria-label', '搜索 X 趋势与推文');
    input.setAttribute('data-x-focus', 'explore-search');
    input.addEventListener('input', (e) => {
      local.searchQuery = input.value;
      if (e && e.isComposing) return;
      rerenderSelf();
    });
    input.addEventListener('compositionend', () => {
      local.searchQuery = input.value;
      rerenderSelf();
    });
    searchBox.appendChild(input);
    searchWrap.appendChild(searchBox);
    frag.appendChild(searchWrap);

    frag.appendChild(buildStatusBanners(doc, state, isGenerating, generatingLabel));

    if (local.topicFilter) {
      const pairedTopic = resolvePairedXTopicAliases(state, local.topicFilter);
      const displayFilterTopic = resolveXDisplayText(local.topicFilter);
      const filterBar = makeEl(doc, 'div', 'st-cp-x-topic-filter-bar');
      filterBar.appendChild(makeEl(doc, 'strong', '', `话题聚焦：${displayFilterTopic}`));
      const actions = makeEl(doc, 'div', 'st-cp-x-notif-actions');
      actions.style.marginTop = '0';

      const fetchTopicBtn = makeEl(doc, 'button', 'st-cp-x-text-btn', '刷新该话题');
      fetchTopicBtn.type = 'button';
      fetchTopicBtn.addEventListener('click', () => {
        emit('onRefreshX', {
          kind: 'trend',
          topic: pairedTopic.refreshTopic || local.topicFilter,
          handle: '',
          postId: '',
          deliveryMode: local.refreshDeliveryMode,
        });
      });
      actions.appendChild(fetchTopicBtn);

      const clearBtn = makeEl(doc, 'button', 'st-cp-x-text-btn', '返回世趋榜');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        local.topicFilter = '';
        rerenderSelf();
      });
      actions.appendChild(clearBtn);
      filterBar.appendChild(actions);
      frag.appendChild(filterBar);

      const needles = pairedTopic.aliases.length > 0
        ? pairedTopic.aliases
        : [local.topicFilter.toLowerCase(), local.topicFilter.toLowerCase().replace(/^#/, '')].filter(Boolean);
      const matchingPosts = state.posts.filter((p) => {
        const hay = `${p.text} ${p.communityNote} ${p.quoteOf?.text || ''} ${p.authorName} ${p.authorHandle}`.toLowerCase();
        return needles.some((n) => n && hay.includes(n));
      });
      frag.appendChild(
        renderPostFeedList(
          doc,
          state,
          matchingPosts.length > 0 ? matchingPosts : state.posts.slice(0, 3),
          `暂无「${displayFilterTopic}」相关缓存推文`,
          '点击上方“刷新该话题”生成实时广场热议。',
          () =>
            emit('onRefreshX', {
              kind: 'trend',
              topic: pairedTopic.refreshTopic || local.topicFilter,
              handle: '',
              postId: '',
              deliveryMode: local.refreshDeliveryMode,
            })
        )
      );
      return frag;
    }

    const q = local.searchQuery.trim().toLowerCase();
    const qAliases = q ? resolvePairedXTopicAliases(state, q).aliases : [];
    const filteredTrends = q
      ? state.trends.filter((t) => {
          const hay = `${t.topic} ${t.category} ${t.summary}`.toLowerCase();
          return hay.includes(q) || qAliases.some((a) => a && hay.includes(a));
        })
      : state.trends;

    if (!q && filteredTrends.length > 0) {
      const top = filteredTrends[0];
      const hero = makeEl(doc, 'div', 'st-cp-x-hero-trend');
      hero.appendChild(makeEl(doc, 'div', 'st-cp-x-hero-kicker', `#1 ${top.category}`));
      hero.appendChild(makeEl(doc, 'div', 'st-cp-x-hero-topic', resolveXDisplayText(top.topic)));
      if (top.summary) {
        hero.appendChild(makeEl(doc, 'div', 'st-cp-x-hero-sub', resolveXDisplayText(top.summary)));
      }
      hero.addEventListener('click', () => {
        local.topicFilter = top.topic;
        const paired = resolvePairedXTopicAliases(state, top.topic);
        emit('onRefreshX', {
          kind: 'trend',
          topic: paired.refreshTopic || resolveXDisplayText(top.topic),
          handle: '',
          postId: '',
          deliveryMode: local.refreshDeliveryMode,
        });
        rerenderSelf();
      });
      frag.appendChild(hero);
    }

    const secHead = makeEl(doc, 'div', 'st-cp-x-section-head');
    secHead.appendChild(makeEl(doc, 'span', '', 'Trends for you · 全球与娱乐趋势'));
    frag.appendChild(secHead);

    const listWrap = makeEl(doc, 'div', 'st-cp-x-feed-pad');
    if (filteredTrends.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-x-empty');
      empty.appendChild(makeEl(doc, 'div', 'st-cp-x-empty-title', '暂无匹配的世趋词条'));
      empty.appendChild(
        makeEl(doc, 'div', 'st-cp-x-empty-sub', '点击右上角刷新按钮同步最新 Worldwide Trending。')
      );
      listWrap.appendChild(empty);
    } else {
      for (const trend of filteredTrends) {
        const row = makeEl(doc, 'button', 'st-cp-x-trend-row');
        row.type = 'button';
        const main = makeEl(doc, 'div', 'st-cp-x-trend-main');
        main.appendChild(
          makeEl(doc, 'div', 'st-cp-x-trend-meta', `${trend.rank} · ${trend.category}`)
        );
        main.appendChild(makeEl(doc, 'div', 'st-cp-x-trend-topic', resolveXDisplayText(trend.topic)));
        if (trend.summary) {
          main.appendChild(makeEl(doc, 'div', 'st-cp-x-trend-summary', resolveXDisplayText(trend.summary)));
        }
        main.appendChild(makeEl(doc, 'div', 'st-cp-x-trend-count', trend.postsCount));
        row.appendChild(main);
        row.addEventListener('click', () => {
          local.topicFilter = trend.topic;
          const paired = resolvePairedXTopicAliases(state, trend.topic);
          emit('onRefreshX', {
            kind: 'trend',
            topic: paired.refreshTopic || resolveXDisplayText(trend.topic),
            handle: '',
            postId: '',
            deliveryMode: local.refreshDeliveryMode,
          });
          rerenderSelf();
        });
        listWrap.appendChild(row);
      }
    }

    if (q) {
      const matchingPosts = state.posts.filter((p) => {
        const hay = `${p.text} ${p.authorName} ${p.authorHandle} ${p.communityNote}`.toLowerCase();
        return hay.includes(q) || qAliases.some((a) => a && hay.includes(a));
      });
      if (matchingPosts.length > 0) {
        const postHead = makeEl(doc, 'div', 'st-cp-x-section-head', 'Matching Posts');
        listWrap.appendChild(postHead);
        for (const p of matchingPosts) {
          listWrap.appendChild(buildTweetRow(doc, state, p));
        }
      }
    }

    frag.appendChild(listWrap);
    return frag;
  }

  function notifIconName(kind) {
    if (kind === 'like') return 'heartFilled';
    if (kind === 'repost') return 'repost';
    if (kind === 'lock_request') return 'lock';
    if (kind === 'deleted_catch') return 'bolt';
    return 'reply';
  }

  function buildNotificationsView(doc, state, isGenerating, generatingLabel) {
    const frag = doc.createDocumentFragment();
    frag.appendChild(buildStatusBanners(doc, state, isGenerating, generatingLabel));

    const toolbar = makeEl(doc, 'div', 'st-cp-x-notif-toolbar');
    toolbar.appendChild(
      makeEl(
        doc,
        'span',
        '',
        state.unreadCount > 0 ? `${state.unreadCount} 条未读互动与锁推提醒` : '全部通知已读'
      )
    );
    if (state.notifications.length > 0) {
      const markAllBtn = makeEl(doc, 'button', 'st-cp-x-text-btn', '全部标为已读');
      markAllBtn.type = 'button';
      markAllBtn.addEventListener('click', () => {
        emit('onMarkXNotificationsRead', { notificationId: '', all: true });
      });
      toolbar.appendChild(markAllBtn);
    }
    frag.appendChild(toolbar);

    const wrap = makeEl(doc, 'div', 'st-cp-x-feed-pad');
    if (state.notifications.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-x-empty');
      empty.appendChild(makeEl(doc, 'div', 'st-cp-x-empty-title', '暂无新通知'));
      empty.appendChild(
        makeEl(doc, 'div', 'st-cp-x-empty-sub', '提及、引用、秒删快照及 🔒 锁推小号关注请求会显示在这里。')
      );
      wrap.appendChild(empty);
      frag.appendChild(wrap);
      return frag;
    }

    for (const notif of state.notifications) {
      const row = makeEl(
        doc,
        'div',
        `st-cp-x-notif-row${!notif.read ? ' is-unread' : ''}`
      );
      row.dataset.notifId = notif.id;

      const kindBadge = makeEl(
        doc,
        'span',
        `st-cp-x-notif-kind st-cp-x-notif-kind--${notif.kind}`
      );
      kindBadge.appendChild(createSvgIcon(doc, notifIconName(notif.kind), 14, 2));
      row.appendChild(kindBadge);

      const main = makeEl(doc, 'div', 'st-cp-x-notif-main');
      const actorRow = makeEl(doc, 'div', 'st-cp-x-notif-actor-row');
      actorRow.appendChild(
        buildAvatar(doc, {
          name: notif.actorName,
          handle: notif.actorHandle,
          size: 26,
          isPriv: notif.protected,
        })
      );
      const actorNameEl = makeEl(doc, 'strong', '', notif.actorName);
      actorRow.appendChild(actorNameEl);
      appendVerifiedAndLockBadges(doc, actorRow, {
        verified: notif.verified,
        isProtected: notif.protected,
        size: 13,
      });
      actorRow.appendChild(
        makeEl(doc, 'span', 'st-cp-x-author-meta', `${notif.actorHandle} · ${notif.time}`)
      );
      main.appendChild(actorRow);

      main.appendChild(makeEl(doc, 'div', 'st-cp-x-notif-text', resolveXDisplayText(notif.text)));

      if (notif.kind === 'lock_request') {
        const linkedProf = findProfileByHandle(state, notif.actorHandle);
        const stillPending = linkedProf ? linkedProf.pendingFollowRequest : !notif.read;

        const actions = makeEl(doc, 'div', 'st-cp-x-notif-actions');
        if (stillPending) {
          const approveBtn = makeEl(doc, 'button', 'st-cp-x-btn-approve', '批准');
          approveBtn.type = 'button';
          approveBtn.setAttribute('aria-label', `批准 ${notif.actorHandle} 关注锁推小号`);
          approveBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            emit('onUpdateXFollow', {
              handle: notif.actorHandle,
              action: 'approve_request',
              deliveryMode: local.followDeliveryMode,
            });
            if (!notif.read) {
              emit('onMarkXNotificationsRead', { notificationId: notif.id, all: false });
            }
          });
          actions.appendChild(approveBtn);

          const rejectBtn = makeEl(doc, 'button', 'st-cp-x-btn-reject', '忽略');
          rejectBtn.type = 'button';
          rejectBtn.setAttribute('aria-label', `忽略 ${notif.actorHandle} 的关注请求`);
          rejectBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            emit('onUpdateXFollow', {
              handle: notif.actorHandle,
              action: 'reject_request',
              deliveryMode: local.followDeliveryMode,
            });
            if (!notif.read) {
              emit('onMarkXNotificationsRead', { notificationId: notif.id, all: false });
            }
          });
          actions.appendChild(rejectBtn);
        } else {
          actions.appendChild(
            makeEl(
              doc,
              'span',
              'st-cp-x-follows-you-tag',
              linkedProf?.followsViewer ? '已批准关注你的锁推小号' : '已处理该请求'
            )
          );
        }
        main.appendChild(actions);
      }

      row.appendChild(main);
      row.addEventListener('click', () => {
        if (!notif.read) {
          emit('onMarkXNotificationsRead', { notificationId: notif.id, all: false });
        }
        if (notif.postId && findPostById(state, notif.postId)) {
          openPostDetail(notif.postId);
        } else if (notif.actorHandle) {
          openProfileByHandle(notif.actorHandle, { name: notif.actorName });
        }
      });
      wrap.appendChild(row);
    }

    frag.appendChild(wrap);
    return frag;
  }

  function buildProfileView(doc, state, isGenerating, generatingLabel) {
    const frag = doc.createDocumentFragment();
    const isOwn = !local.viewingHandle;
    const { mode: activeMode, account: ownAccount } = getActiveViewerAccount(state);

    let profileData;
    if (isOwn) {
      profileData = {
        isOwn: true,
        accountMode: activeMode,
        name: ownAccount.name || '玩家',
        handle: ownAccount.handle || '@player',
        bio: ownAccount.bio || '点击右上角“编辑资料”完善你的人设签名。',
        location: ownAccount.location || '',
        joined: ownAccount.joined || 'Joined March 2022',
        verified: ownAccount.verified,
        protected: ownAccount.protected,
        followers: ownAccount.followers,
        followingCount: ownAccount.following,
        following: false,
        followsViewer: false,
        pendingFollowRequest: false,
      };
    } else {
      const found = findProfileByHandle(state, local.viewingHandle);
      const fromPost = state.posts.find(
        (p) => handleLookupKey(p.authorHandle) === handleLookupKey(local.viewingHandle)
      );
      const resolvedHandle = found?.handle || fromPost?.authorHandle || local.viewingHandle;
      const cleanResolvedHandle = str(resolvedHandle).trim().replace(/^@+/, '').toLowerCase();
      const explicitRealName = str(found?.name || fromPost?.authorName).trim();
      const hasDistinctRealName = Boolean(
        explicitRealName
        && !explicitRealName.startsWith('@')
        && explicitRealName.replace(/^@+/, '').toLowerCase() !== cleanResolvedHandle
      );
      profileData = {
        isOwn: false,
        accountMode: 'npc',
        hasDistinctRealName,
        name: explicitRealName || local.viewingHandle.replace(/^@+/, ''),
        handle: resolvedHandle,
        bio: found?.bio || '',
        location: found?.location || '',
        joined: 'Joined 2023',
        verified: found?.verified || fromPost?.verified || 'none',
        protected: found?.protected ?? fromPost?.protected ?? false,
        followers:
          typeof found?.followers === 'number' && Number.isFinite(found.followers)
            ? found.followers
            : (found?.verified || fromPost?.verified) === 'gold'
              ? 6400000
              : (found?.verified || fromPost?.verified) === 'blue'
                ? 280000
                : (found?.protected ?? fromPost?.protected)
                  ? 11
                  : 185,
        followingCount:
          typeof found?.followingCount === 'number' && Number.isFinite(found.followingCount)
            ? found.followingCount
            : (found?.protected ?? fromPost?.protected)
              ? 16
              : 142,
        following: found ? found.following : false,
        followsViewer: found ? found.followsViewer : false,
        pendingFollowRequest: found ? found.pendingFollowRequest : false,
      };
    }

    const banner = makeEl(
      doc,
      'div',
      `st-cp-x-profile-banner${profileData.protected ? ' is-priv' : ''}`
    );
    frag.appendChild(banner);

    const card = makeEl(doc, 'div', 'st-cp-x-profile-card');
    const topRow = makeEl(doc, 'div', 'st-cp-x-profile-top-row');

    const ring = makeEl(doc, 'div', 'st-cp-x-profile-avatar-ring st-cp-avatar-uploadable');
    ring.setAttribute('role', 'button');
    ring.tabIndex = 0;
    ring.title = `点击上传「${profileData.name || profileData.handle}」的头像`;
    ring.setAttribute('aria-label', `上传 ${profileData.name || profileData.handle} 的头像`);
    ring.addEventListener('click', (e) => {
      e.stopPropagation();
      const cleanH = str(profileData.handle).trim().replace(/^@+/, '').toLowerCase();
      const rawName = str(profileData.name).trim();
      const useHandleKey = !profileData.hasDistinctRealName
        || !rawName
        || rawName.startsWith('@')
        || rawName.toLowerCase() === cleanH;
      const targetKey = isOwn
        ? (activeMode === 'priv' ? '__x_priv__' : '__self__')
        : (useHandleKey && cleanH ? `handle:${cleanH}` : buildPersonAvatarKey(rawName || cleanH));
      emit('onRequestAvatarUpload', {
        targetKey,
        label: rawName || profileData.handle,
      });
    });
    ring.appendChild(
      buildAvatar(doc, {
        name: profileData.name,
        handle: profileData.handle,
        size: 56,
        isPriv: profileData.protected,
      })
    );
    topRow.appendChild(ring);

    const ctaRow = makeEl(doc, 'div', 'st-cp-x-profile-cta-row');
    if (isOwn) {
      const switchBtn = makeEl(
        doc,
        'button',
        'st-cp-x-outline-pill',
        activeMode === 'priv' ? '切公开大号' : '🔒 切锁推小号'
      );
      switchBtn.type = 'button';
      switchBtn.addEventListener('click', () => {
        emit('onSwitchXAccount', activeMode === 'priv' ? 'main' : 'priv');
      });
      ctaRow.appendChild(switchBtn);

      const editBtn = makeEl(doc, 'button', 'st-cp-x-outline-pill', 'Edit profile');
      editBtn.type = 'button';
      editBtn.setAttribute('aria-label', 'Edit profile');
      editBtn.addEventListener('click', () => openProfileEditor(activeMode));
      ctaRow.appendChild(editBtn);
    } else {
      const followBtn = makeEl(
        doc,
        'button',
        `st-cp-x-follow-pill${profileData.following ? ' is-following' : ''}`,
        profileData.following ? 'Following' : 'Follow'
      );
      followBtn.type = 'button';
      followBtn.setAttribute(
        'aria-label',
        profileData.following ? `Unfollow ${profileData.handle}` : `Follow ${profileData.handle}`
      );
      followBtn.addEventListener('click', () => {
        emit('onUpdateXFollow', {
          handle: profileData.handle,
          action: profileData.following ? 'unfollow' : 'follow',
          deliveryMode: local.followDeliveryMode,
        });
      });
      ctaRow.appendChild(followBtn);
    }
    topRow.appendChild(ctaRow);
    card.appendChild(topRow);

    const nameRow = makeEl(doc, 'div', 'st-cp-x-profile-name-row');
    nameRow.appendChild(makeEl(doc, 'span', '', profileData.name));
    appendVerifiedAndLockBadges(doc, nameRow, {
      verified: profileData.verified,
      isProtected: profileData.protected,
      size: 16,
    });
    card.appendChild(nameRow);

    const handleRow = makeEl(doc, 'div', 'st-cp-x-profile-handle-row');
    handleRow.appendChild(makeEl(doc, 'span', '', profileData.handle));
    if (!isOwn && profileData.followsViewer) {
      handleRow.appendChild(makeEl(doc, 'span', 'st-cp-x-follows-you-tag', 'Follows you'));
    } else if (isOwn && activeMode === 'priv') {
      handleRow.appendChild(makeEl(doc, 'span', 'st-cp-x-follows-you-tag', '🔒 锁推私密小号'));
    }
    card.appendChild(handleRow);

    if (profileData.bio) {
      card.appendChild(
        buildTranslatableBlock(
          doc,
          profileData.bio,
          `bio:${profileData.handle}`,
          'st-cp-x-profile-bio',
          { show: 'Translate bio', hide: 'Show original' }
        )
      );
    }

    const metaRow = makeEl(doc, 'div', 'st-cp-x-profile-meta-row');
    if (profileData.location) {
      const loc = makeEl(doc, 'span', 'st-cp-x-profile-meta-item');
      loc.appendChild(createSvgIcon(doc, 'pin', 13, 1.9));
      loc.appendChild(makeEl(doc, 'span', '', profileData.location));
      metaRow.appendChild(loc);
    }
    if (profileData.joined) {
      const joined = makeEl(doc, 'span', 'st-cp-x-profile-meta-item');
      joined.appendChild(createSvgIcon(doc, 'calendar', 13, 1.9));
      joined.appendChild(makeEl(doc, 'span', '', profileData.joined));
      metaRow.appendChild(joined);
    }
    card.appendChild(metaRow);

    const stats = makeEl(doc, 'div', 'st-cp-x-profile-stats');
    const followingStat = makeEl(doc, 'span');
    followingStat.appendChild(
      makeEl(doc, 'strong', '', formatExactOrCompact(profileData.followingCount))
    );
    followingStat.appendChild(doc.createTextNode(' Following'));
    stats.appendChild(followingStat);

    const followersStat = makeEl(doc, 'span');
    followersStat.appendChild(
      makeEl(doc, 'strong', '', formatExactOrCompact(profileData.followers))
    );
    followersStat.appendChild(doc.createTextNode(' Followers'));
    stats.appendChild(followersStat);
    card.appendChild(stats);

    if (!isOwn && profileData.pendingFollowRequest) {
      const reqActions = makeEl(doc, 'div', 'st-cp-x-notif-actions');
      reqActions.appendChild(
        makeEl(doc, 'span', 'st-cp-x-follows-you-tag', '🔒 请求关注你的锁推小号：')
      );
      const approveBtn = makeEl(doc, 'button', 'st-cp-x-btn-approve', '批准');
      approveBtn.type = 'button';
      approveBtn.addEventListener('click', () => {
        emit('onUpdateXFollow', {
          handle: profileData.handle,
          action: 'approve_request',
          deliveryMode: local.followDeliveryMode,
        });
      });
      reqActions.appendChild(approveBtn);

      const rejectBtn = makeEl(doc, 'button', 'st-cp-x-btn-reject', '忽略');
      rejectBtn.type = 'button';
      rejectBtn.addEventListener('click', () => {
        emit('onUpdateXFollow', {
          handle: profileData.handle,
          action: 'reject_request',
          deliveryMode: local.followDeliveryMode,
        });
      });
      reqActions.appendChild(rejectBtn);
      card.appendChild(reqActions);
    }

    frag.appendChild(card);

    // Profile sub-tabs
    const subBar = makeEl(doc, 'nav', 'st-cp-x-subtabs');
    const subTabs = isOwn
      ? [
          ['posts', 'Posts'],
          ['likes', 'Likes'],
          ['bookmarks', 'Bookmarks'],
        ]
      : [
          ['posts', 'Posts'],
          ['media', 'Media'],
        ];
    for (const [subId, subLabel] of subTabs) {
      const btn = makeEl(
        doc,
        'button',
        `st-cp-x-subtab${local.profileSubtab === subId ? ' is-active' : ''}`
      );
      btn.type = 'button';
      btn.appendChild(makeEl(doc, 'span', 'st-cp-x-subtab-inner', subLabel));
      btn.addEventListener('click', () => {
        local.profileSubtab = subId;
        rerenderSelf();
      });
      subBar.appendChild(btn);
    }
    frag.appendChild(subBar);
    frag.appendChild(buildStatusBanners(doc, state, isGenerating, generatingLabel));

    if (!isOwn && profileData.protected && !profileData.following) {
      const wall = makeEl(doc, 'div', 'st-cp-x-protected-wall');
      wall.appendChild(makeEl(doc, 'div', 'st-cp-x-empty-title', 'These posts are protected · 这些推文受保护'));
      wall.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-x-empty-sub',
          `只有经 ${profileData.handle} 批准的关注者才能查看其锁推动态。点击上方 Follow 解锁。`
        )
      );
      frag.appendChild(wall);
      return frag;
    }

    const hKey = handleLookupKey(profileData.handle);
    let profilePosts;
    if (isOwn && local.profileSubtab === 'likes') {
      profilePosts = state.posts.filter((p) => p.likedByMe);
    } else if (isOwn && local.profileSubtab === 'bookmarks') {
      profilePosts = state.posts.filter((p) => p.bookmarkedByMe);
    } else if (!isOwn && local.profileSubtab === 'media') {
      profilePosts = state.posts.filter(
        (p) => handleLookupKey(p.authorHandle) === hKey && p.media.length > 0
      );
    } else if (isOwn) {
      profilePosts = state.posts.filter(
        (p) =>
          (p.isPlayerPost && p.accountMode === activeMode) ||
          handleLookupKey(p.authorHandle) === hKey
      );
    } else {
      profilePosts = state.posts.filter((p) => handleLookupKey(p.authorHandle) === hKey);
    }

    frag.appendChild(
      renderPostFeedList(
        doc,
        state,
        profilePosts,
        '暂无推文记录',
        isOwn
          ? '点击右下角 + 发布单条推文或连发多条 Thread 串推。'
          : '点击右上角刷新同步该账号的最新 X 推文。'
      )
    );

    return frag;
  }

  /* ------------------------------------------------------------------------ *
   * Post Detail View (with Thread Siblings, Nested Replies & 秒回/推剧情 Reply Bar)
   * ------------------------------------------------------------------------ */

  function buildOrderedReplyRows(replies) {
    const list = Array.isArray(replies) ? replies : [];
    const byParent = new Map();
    const roots = [];
    const ids = new Set(list.map((r) => r.id));

    for (const r of list) {
      if (!r.parent || !ids.has(r.parent) || r.parent === r.id) {
        roots.push(r);
      } else {
        if (!byParent.has(r.parent)) byParent.set(r.parent, []);
        byParent.get(r.parent).push(r);
      }
    }

    const flattened = [];
    const visited = new Set();
    const walkReplies = (node, depth) => {
      if (visited.has(node.id) || depth > 16) return;
      visited.add(node.id);
      flattened.push({ reply: node, nested: depth > 0 });
      const children = byParent.get(node.id) || [];
      for (const child of children) {
        walkReplies(child, depth + 1);
      }
    };

    for (const root of roots) {
      walkReplies(root, 0);
    }
    for (const r of list) {
      if (!visited.has(r.id)) {
        flattened.push({ reply: r, nested: false });
      }
    }
    return flattened;
  }

  function buildPostDetailScreen(doc, state, post, isGenerating, generatingLabel) {
    const header = buildSubHeader(doc, {
      title: 'Post',
      subtitle: post.threadGroupId ? `Thread · ${post.authorHandle}` : post.authorHandle,
      isGenerating,
      onBack: () => {
        local.postId = '';
        rerenderSelf();
      },
      onRefresh: () => {
        emit('onRefreshX', {
          kind: 'post',
          topic: '',
          handle: '',
          postId: post.id,
          deliveryMode: 'silent_refresh',
        });
      },
    });

    const scrollEl = makeEl(doc, 'div', 'st-cp-x-scroll');
    scrollEl.appendChild(buildStatusBanners(doc, state, isGenerating, generatingLabel));

    // If part of a Thread, render preceding thread tweets right above the focal post
    if (post.threadGroupId) {
      const siblings = state.posts
        .filter((p) => p.threadGroupId === post.threadGroupId)
        .sort((a, b) => (a.threadIndex || 0) - (b.threadIndex || 0));
      for (const sib of siblings) {
        if (sib.id === post.id) break;
        scrollEl.appendChild(
          buildTweetRow(doc, state, sib, {
            hasThreadNext: true,
            threadTotal: siblings.length,
          })
        );
      }
    }

    const detail = makeEl(doc, 'article', 'st-cp-x-detail-card');
    const head = makeEl(doc, 'div', 'st-cp-x-detail-head');
    const avBtn = makeEl(doc, 'button', 'st-cp-x-avatar-btn');
    avBtn.type = 'button';
    avBtn.appendChild(
      buildAvatar(doc, {
        name: post.authorName,
        handle: post.authorHandle,
        size: 42,
        isPriv: post.protected,
      })
    );
    avBtn.addEventListener('click', () =>
      openProfileByHandle(post.authorHandle, { name: post.authorName })
    );
    head.appendChild(avBtn);

    const authorCol = makeEl(doc, 'div', 'st-cp-x-detail-author-col');
    const nameRow = makeEl(doc, 'div', 'st-cp-x-author-row');
    const nameBtn = makeEl(doc, 'button', 'st-cp-x-author-name', post.authorName);
    nameBtn.type = 'button';
    nameBtn.style.maxWidth = '75%';
    nameBtn.addEventListener('click', () =>
      openProfileByHandle(post.authorHandle, { name: post.authorName })
    );
    nameRow.appendChild(nameBtn);
    appendVerifiedAndLockBadges(doc, nameRow, {
      verified: post.verified,
      isProtected: post.protected,
      size: 15,
    });
    authorCol.appendChild(nameRow);
    authorCol.appendChild(makeEl(doc, 'div', 'st-cp-x-author-meta', post.authorHandle));
    head.appendChild(authorCol);

    if (post.isDeletedSnap) {
      const snap = makeEl(doc, 'span', 'st-cp-x-snap-pill');
      snap.appendChild(makeEl(doc, 'span', '', '⚡ 秒删截屏'));
      head.appendChild(snap);
    }
    const detailDelBtn = makeEl(doc, 'button', 'st-cp-x-del-btn st-cp-x-del-btn--detail');
    detailDelBtn.type = 'button';
    detailDelBtn.title = '删除这条推文';
    detailDelBtn.setAttribute('aria-label', `删除 ${post.authorName} 的推文`);
    detailDelBtn.appendChild(createSvgIcon(doc, 'trash', 15, 1.85));
    detailDelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      local.postId = '';
      local.replyParentMap.delete(post.id);
      emit('onDeleteXPost', { postId: post.id });
    });
    head.appendChild(detailDelBtn);
    detail.appendChild(head);

    if (post.text) {
      detail.appendChild(
        buildTranslatableBlock(doc, post.text, `post:${post.id}`, 'st-cp-x-detail-text')
      );
    }

    const mediaEl = buildMediaGrid(doc, post);
    if (mediaEl) detail.appendChild(mediaEl);

    const quoteEl = buildQuoteCard(doc, state, post.quoteOf, `post:${post.id}`);
    if (quoteEl) detail.appendChild(quoteEl);

    const noteEl = buildCommunityNote(doc, post);
    if (noteEl) detail.appendChild(noteEl);

    detail.appendChild(
      makeEl(doc, 'div', 'st-cp-x-detail-time', `${post.time} · ${post.viewsCount} Views · X for iPhone`)
    );

    const statsRow = makeEl(doc, 'div', 'st-cp-x-detail-stats');
    for (const [cnt, label] of [
      [post.repostsCount, 'Reposts'],
      [post.likesCount, 'Likes'],
      [post.repliesCount, 'Replies'],
    ]) {
      const item = makeEl(doc, 'span');
      item.appendChild(makeEl(doc, 'strong', '', formatExactOrCompact(cnt)));
      item.appendChild(doc.createTextNode(` ${label}`));
      statsRow.appendChild(item);
    }
    detail.appendChild(statsRow);
    detail.appendChild(buildTweetActions(doc, post));
    scrollEl.appendChild(detail);

    // If part of a Thread, render subsequent thread tweets before replies
    if (post.threadGroupId) {
      const siblings = state.posts
        .filter((p) => p.threadGroupId === post.threadGroupId)
        .sort((a, b) => (a.threadIndex || 0) - (b.threadIndex || 0));
      const idx = siblings.findIndex((s) => s.id === post.id);
      if (idx >= 0) {
        for (let j = idx + 1; j < siblings.length; j += 1) {
          scrollEl.appendChild(
            buildTweetRow(doc, state, siblings[j], {
              hasThreadPrev: j > idx + 1,
              hasThreadNext: j + 1 < siblings.length,
              threadTotal: siblings.length,
            })
          );
        }
      }
    }

    // Replies list
    const orderedReplies = buildOrderedReplyRows(post.replies);
    if (orderedReplies.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-x-empty');
      empty.appendChild(makeEl(doc, 'div', 'st-cp-x-empty-title', '还没有回复'));
      empty.appendChild(
        makeEl(doc, 'div', 'st-cp-x-empty-sub', '在下方输入回复或点右上角刷新加载网友热评。')
      );
      scrollEl.appendChild(empty);
    } else {
      for (const { reply, nested } of orderedReplies) {
        const row = makeEl(
          doc,
          'div',
          `st-cp-x-reply-row${nested ? ' is-nested' : ''}`
        );
        row.dataset.replyId = reply.id;

        const rAv = makeEl(doc, 'button', 'st-cp-x-avatar-btn');
        rAv.type = 'button';
        rAv.appendChild(
          buildAvatar(doc, {
            name: reply.authorName,
            handle: reply.authorHandle,
            size: nested ? 28 : 34,
            isPriv: reply.protected,
          })
        );
        rAv.addEventListener('click', () =>
          openProfileByHandle(reply.authorHandle, { name: reply.authorName })
        );
        row.appendChild(rAv);

        const rMain = makeEl(doc, 'div', 'st-cp-x-main');
        const rHead = makeEl(doc, 'div', 'st-cp-x-author-row');
        const rName = makeEl(doc, 'button', 'st-cp-x-author-name', reply.authorName);
        rName.type = 'button';
        rName.addEventListener('click', () =>
          openProfileByHandle(reply.authorHandle, { name: reply.authorName })
        );
        rHead.appendChild(rName);
        appendVerifiedAndLockBadges(doc, rHead, {
          verified: reply.verified,
          isProtected: reply.protected,
          size: 13,
        });
        rHead.appendChild(
          makeEl(doc, 'span', 'st-cp-x-author-meta', `${reply.authorHandle} · ${reply.time}`)
        );
        rMain.appendChild(rHead);

        rMain.appendChild(
          buildTranslatableBlock(
            doc,
            reply.text,
            `reply:${reply.id}`,
            'st-cp-x-text',
            { show: 'Translate reply', hide: 'Show original' }
          )
        );

        const rActions = makeEl(doc, 'div', 'st-cp-x-actions');
        rActions.style.justifyContent = 'flex-start';
        rActions.style.gap = '16px';

        const rReplyBtn = makeEl(doc, 'button', 'st-cp-x-action-btn st-cp-x-action-btn--reply', 'Reply');
        rReplyBtn.type = 'button';
        rReplyBtn.prepend(createSvgIcon(doc, 'reply', 14, 1.85));
        rReplyBtn.addEventListener('click', () => {
          local.replyParentMap.set(post.id, {
            id: reply.id,
            authorHandle: reply.authorHandle,
          });
          rerenderSelf();
        });
        rActions.appendChild(rReplyBtn);

        const rLikeBtn = makeEl(
          doc,
          'button',
          `st-cp-x-action-btn st-cp-x-action-btn--like${reply.likedByMe ? ' is-active' : ''}`
        );
        rLikeBtn.type = 'button';
        rLikeBtn.setAttribute('aria-label', `喜欢回复 (${reply.likesCount})`);
        rLikeBtn.appendChild(
          createSvgIcon(doc, reply.likedByMe ? 'heartFilled' : 'heart', 14, 1.85)
        );
        const rLikesTxt = formatCompactCount(reply.likesCount);
        if (rLikesTxt) rLikeBtn.appendChild(makeEl(doc, 'span', '', rLikesTxt));
        rLikeBtn.addEventListener('click', () => {
          emit('onInteractX', {
            postId: post.id,
            replyId: reply.id,
            action: 'like',
          });
        });
        rActions.appendChild(rLikeBtn);

        const rDelBtn = makeEl(doc, 'button', 'st-cp-x-action-btn st-cp-x-action-btn--del', '删除');
        rDelBtn.type = 'button';
        rDelBtn.title = '删除这条回复';
        rDelBtn.setAttribute('aria-label', `删除 ${reply.authorName} 的回复`);
        rDelBtn.prepend(createSvgIcon(doc, 'trash', 13.5, 1.85));
        rDelBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const curTarget = local.replyParentMap.get(post.id);
          if (curTarget && curTarget.id === reply.id) {
            local.replyParentMap.delete(post.id);
          }
          emit('onDeleteXReply', {
            postId: post.id,
            replyId: reply.id,
          });
        });
        rActions.appendChild(rDelBtn);

        rMain.appendChild(rActions);
        row.appendChild(rMain);
        scrollEl.appendChild(row);
      }
    }

    // Bottom Reply Composer Bar (always silent_refresh)
    const { mode: activeMode, account: activeAcct } = getActiveViewerAccount(state);
    const parentTarget = local.replyParentMap.get(post.id) || null;
    const replyBar = makeEl(doc, 'div', 'st-cp-x-reply-composer');

    const targetStrip = makeEl(doc, 'div', 'st-cp-x-reply-target-strip');
    const targetLabel = makeEl(
      doc,
      'span',
      '',
      parentTarget
        ? `以 ${activeMode === 'priv' ? '🔒 ' : ''}${activeAcct.handle} 回复 ${parentTarget.authorHandle}`
        : `以 ${activeMode === 'priv' ? '🔒 ' : ''}${activeAcct.handle} 回复 ${post.authorHandle}`
    );
    targetStrip.appendChild(targetLabel);

    const rightControls = makeEl(doc, 'div', 'st-cp-x-profile-cta-row');
    if (parentTarget) {
      const cancelParent = makeEl(doc, 'button', 'st-cp-x-text-btn', '取消楼中楼');
      cancelParent.type = 'button';
      cancelParent.addEventListener('click', () => {
        local.replyParentMap.delete(post.id);
        rerenderSelf();
      });
      rightControls.appendChild(cancelParent);
    }
    targetStrip.appendChild(rightControls);
    replyBar.appendChild(targetStrip);

    const form = makeEl(doc, 'form', 'st-cp-x-reply-form');
    const draft = local.replyDrafts.get(post.id) || '';
    const input = makeEl(doc, 'input', 'st-cp-x-reply-input');
    input.type = 'text';
    input.placeholder = 'Post your reply';
    input.value = draft;
    input.setAttribute('aria-label', '回复推文');
    input.setAttribute('data-x-focus', 'reply-input');
    input.addEventListener('input', () => {
      local.replyDrafts.set(post.id, input.value);
    });
    form.appendChild(input);

    const sendBtn = makeEl(doc, 'button', 'st-cp-x-primary-btn', 'Reply');
    sendBtn.type = 'submit';
    sendBtn.disabled = isGenerating;
    form.appendChild(sendBtn);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (local.replyDrafts.get(post.id) || input.value || '').trim();
      if (!text) {
        toast('请输入回复内容', 'info');
        return;
      }
      local.replyDrafts.delete(post.id);
      local.replyParentMap.delete(post.id);
      emit('onReplyX', {
        postId: post.id,
        parentReplyId: parentTarget ? parentTarget.id : null,
        accountMode: activeMode,
        text,
        deliveryMode: 'silent_refresh',
      });
      rerenderSelf();
    });
    replyBar.appendChild(form);

    return { header, scrollEl, replyBar };
  }

  /* ------------------------------------------------------------------------ *
   * Bottom 4-Tab Bar & Floating Compose FAB
   * ------------------------------------------------------------------------ */

  function buildBottomTabbar(doc, state) {
    const nav = makeEl(doc, 'nav', 'st-cp-x-tabbar');
    nav.setAttribute('aria-label', 'X 底部导航');

    const tabs = [
      ['home', 'Home', 'home'],
      ['explore', 'Explore', 'search'],
      ['notifications', 'Notifications', 'bell'],
      ['profile', 'Profile', 'user'],
    ];

    for (const [id, label, icon] of tabs) {
      const isActive =
        local.tab === id && !(id === 'profile' && local.viewingHandle);
      const btn = makeEl(doc, 'button', `st-cp-x-tab${isActive ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-label', label);

      const iconWrap = makeEl(doc, 'span', 'st-cp-x-tab-icon-wrap');
      iconWrap.appendChild(createSvgIcon(doc, icon, 19, isActive ? 2.25 : 1.85));

      if (id === 'notifications' && state.unreadCount > 0) {
        iconWrap.appendChild(
          makeEl(
            doc,
            'span',
            'st-cp-x-tab-badge',
            state.unreadCount > 99 ? '99+' : String(state.unreadCount)
          )
        );
      }
      btn.appendChild(iconWrap);
      btn.appendChild(makeEl(doc, 'span', '', label));

      btn.addEventListener('click', () => {
        local.postId = '';
        local.overlay = null;
        if (id === 'profile') {
          local.viewingHandle = '';
          local.profileSubtab = 'posts';
        }
        local.tab = id;
        rerenderSelf();
      });

      nav.appendChild(btn);
    }

    return nav;
  }

  /* ------------------------------------------------------------------------ *
   * Overlays & Sheets (Strictly inside .st-cp-x, z-index: 40)
   * ------------------------------------------------------------------------ */

  function buildAccountSwitcherOverlay(doc, state) {
    const overlay = makeEl(doc, 'div', 'st-cp-x-overlay');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        local.overlay = null;
        rerenderSelf();
      }
    });

    const sheet = makeEl(doc, 'div', 'st-cp-x-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '切换 X 大小号');
    sheet.appendChild(makeEl(doc, 'div', 'st-cp-x-sheet-handle'));
    sheet.appendChild(makeEl(doc, 'h2', 'st-cp-x-sheet-title', 'Accounts · 切换公开大号 / 锁推小号'));

    const entries = [
      ['main', '公开蓝标大号', state.accounts.main],
      ['priv', '🔒 锁推私密小号', state.accounts.priv],
    ];

    for (const [mode, tagLabel, acct] of entries) {
      const isCurrent = state.activeAccount === mode;
      const card = makeEl(
        doc,
        'button',
        `st-cp-x-account-card${isCurrent ? ' is-active' : ''}`
      );
      card.type = 'button';
      card.dataset.accountMode = mode;
      card.setAttribute('aria-label', `切换到 ${tagLabel} ${acct.handle}`);

      card.appendChild(
        buildAvatar(doc, {
          name: acct.name,
          handle: acct.handle,
          size: 40,
          isPriv: mode === 'priv',
        })
      );

      const mainCol = makeEl(doc, 'div', 'st-cp-x-account-card-main');
      const titleRow = makeEl(doc, 'div', 'st-cp-x-account-card-title');
      titleRow.appendChild(makeEl(doc, 'span', '', acct.name || tagLabel));
      appendVerifiedAndLockBadges(doc, titleRow, {
        verified: acct.verified,
        isProtected: acct.protected,
        size: 14,
      });
      mainCol.appendChild(titleRow);
      mainCol.appendChild(
        makeEl(
          doc,
          'div',
          'st-cp-x-account-card-sub',
          `${acct.handle} · ${tagLabel} · ${formatExactOrCompact(acct.followers)} Followers`
        )
      );
      card.appendChild(mainCol);

      if (isCurrent) {
        const dot = makeEl(doc, 'span', 'st-cp-x-check-dot');
        dot.appendChild(createSvgIcon(doc, 'check', 12, 2.4));
        card.appendChild(dot);
      }

      card.addEventListener('click', (e) => {
        e.stopPropagation();
        local.overlay = null;
        emit('onSwitchXAccount', mode);
        rerenderSelf();
      });

      sheet.appendChild(card);
    }

    const editBtn = makeEl(doc, 'button', 'st-cp-x-menu-item');
    editBtn.type = 'button';
    editBtn.appendChild(createSvgIcon(doc, 'edit', 17, 1.9));
    editBtn.appendChild(
      makeEl(
        doc,
        'span',
        '',
        `编辑当前${state.activeAccount === 'priv' ? '锁推小号' : '公开大号'}资料`
      )
    );
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openProfileEditor(state.activeAccount);
    });
    sheet.appendChild(editBtn);

    overlay.appendChild(sheet);
    return overlay;
  }

  function buildRepostMenuOverlay(doc, state, postId) {
    const post = findPostById(state, postId);
    if (!post) return null;

    const overlay = makeEl(doc, 'div', 'st-cp-x-overlay');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        local.overlay = null;
        rerenderSelf();
      }
    });

    const sheet = makeEl(doc, 'div', 'st-cp-x-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '转推或引用');
    sheet.appendChild(makeEl(doc, 'div', 'st-cp-x-sheet-handle'));

    const repostItem = makeEl(doc, 'button', 'st-cp-x-menu-item');
    repostItem.type = 'button';
    repostItem.appendChild(createSvgIcon(doc, 'repost', 18, 2));
    repostItem.appendChild(
      makeEl(doc, 'span', '', post.repostedByMe ? 'Undo Repost · 取消转推' : 'Repost · 直接转推')
    );
    repostItem.addEventListener('click', (e) => {
      e.stopPropagation();
      local.overlay = null;
      emit('onInteractX', {
        postId: post.id,
        replyId: null,
        action: 'repost',
      });
      rerenderSelf();
    });
    sheet.appendChild(repostItem);

    const quoteItem = makeEl(doc, 'button', 'st-cp-x-menu-item');
    quoteItem.type = 'button';
    quoteItem.appendChild(createSvgIcon(doc, 'edit', 18, 2));
    quoteItem.appendChild(makeEl(doc, 'span', '', 'Quote · 引用推文并评论'));
    quoteItem.addEventListener('click', (e) => {
      e.stopPropagation();
      openThreadComposer({ quotePostId: post.id });
    });
    sheet.appendChild(quoteItem);

    overlay.appendChild(sheet);
    return overlay;
  }

  function buildThreadComposerOverlay(doc, state, isGenerating) {
    const comp = local.overlay;
    const mode = comp.accountMode === 'priv' ? 'priv' : 'main';
    const acct = state.accounts[mode];
    const quotedPost = comp.quotePostId ? findPostById(state, comp.quotePostId) : null;

    const overlay = makeEl(doc, 'div', 'st-cp-x-overlay st-cp-x-overlay--full');
    const modal = makeEl(doc, 'div', 'st-cp-x-composer');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', '发布 X 推文或串推');

    const top = makeEl(doc, 'div', 'st-cp-x-composer-top');
    const cancelBtn = makeEl(doc, 'button', 'st-cp-x-text-btn', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.overlay = null;
      rerenderSelf();
    });
    top.appendChild(cancelBtn);

    const postBtn = makeEl(
      doc,
      'button',
      'st-cp-x-primary-btn',
      comp.drafts.length > 1 ? `Post all (${comp.drafts.length})` : 'Post'
    );
    postBtn.type = 'button';
    postBtn.disabled = isGenerating;
    postBtn.addEventListener('click', () => {
      const texts = comp.drafts.map((d) => String(d || '').trim()).filter(Boolean);
      const mediaUrl = String(comp.mediaUrl || '').trim();
      const mediaAlt = String(comp.mediaAlt || '').trim();
      if (texts.length === 0 && !comp.quotePostId && !mediaUrl && !mediaAlt) {
        toast('请填写推文内容后再发送', 'info');
        return;
      }
      const finalTexts = texts.length > 0 ? texts : [''];
      local.overlay = null;
      emit('onPublishX', {
        accountMode: mode,
        texts: finalTexts,
        quotePostId: comp.quotePostId || '',
        mediaUrl,
        mediaAlt,
        deliveryMode: 'silent_refresh',
      });
      rerenderSelf();
    });
    top.appendChild(postBtn);
    modal.appendChild(top);

    const body = makeEl(doc, 'div', 'st-cp-x-composer-body');

    // Account Switcher Chips inside Composer
    const acctBar = makeEl(doc, 'div', 'st-cp-x-composer-acct-bar');
    for (const [m, label] of [
      ['main', `公开大号 ${state.accounts.main.handle}`],
      ['priv', `🔒 锁推小号 ${state.accounts.priv.handle}`],
    ]) {
      const chip = makeEl(
        doc,
        'button',
        `st-cp-x-acct-chip${mode === m ? ' is-active' : ''}`,
        label
      );
      chip.type = 'button';
      chip.addEventListener('click', () => {
        comp.accountMode = m;
        rerenderSelf();
      });
      acctBar.appendChild(chip);
    }
    body.appendChild(acctBar);

    // 1..4 Connected Thread Draft Rows
    comp.drafts.forEach((draftText, idx) => {
      const row = makeEl(doc, 'div', 'st-cp-x-thread-draft-row');
      const gutter = makeEl(doc, 'div', 'st-cp-x-gutter');
      gutter.appendChild(
        buildAvatar(doc, {
          name: acct.name,
          handle: acct.handle,
          size: 34,
          isPriv: mode === 'priv',
        })
      );
      if (idx + 1 < comp.drafts.length) {
        gutter.appendChild(makeEl(doc, 'span', 'st-cp-x-thread-line'));
      }
      row.appendChild(gutter);

      const draftCol = makeEl(doc, 'div', 'st-cp-x-draft-col');
      const draftHead = makeEl(doc, 'div', 'st-cp-x-draft-head');
      draftHead.appendChild(
        makeEl(
          doc,
          'span',
          '',
          comp.drafts.length > 1
            ? `串推 #${idx + 1}/${comp.drafts.length} · ${acct.handle}`
            : `${acct.name} (${acct.handle})`
        )
      );
      if (comp.drafts.length > 1) {
        const removeBtn = makeEl(doc, 'button', 'st-cp-x-text-btn', '移除此条');
        removeBtn.type = 'button';
        removeBtn.addEventListener('click', () => {
          comp.drafts.splice(idx, 1);
          rerenderSelf();
        });
        draftHead.appendChild(removeBtn);
      }
      draftCol.appendChild(draftHead);

      const area = makeEl(doc, 'textarea', 'st-cp-x-draft-textarea');
      area.placeholder =
        idx === 0
          ? mode === 'priv'
            ? '🔒 在锁推私密小号发点不给外人看的真心话…'
            : 'What is happening?! · 写下你的推文…'
          : '继续补充下一条串推 (Add another post)…';
      area.value = draftText;
      area.setAttribute('aria-label', `推文草稿 ${idx + 1}`);
      area.setAttribute('data-x-focus', `composer-draft-${idx}`);
      area.addEventListener('input', () => {
        comp.drafts[idx] = area.value;
      });
      draftCol.appendChild(area);
      row.appendChild(draftCol);
      body.appendChild(row);
    });

    const mentionTargets = [];
    const seenMentionKeys = new Set();
    const pushMention = (label, insertToken) => {
      const k = str(insertToken).trim().toLowerCase();
      if (!k || seenMentionKeys.has(k)) return;
      seenMentionKeys.add(k);
      mentionTargets.push({ label, insertToken });
    };
    for (const p of state.profiles.slice(0, 6)) {
      if (p && p.handle && !p.viewerMain && !p.viewerPriv) {
        const hdl = p.handle.startsWith('@') ? p.handle : `@${p.handle}`;
        pushMention(p.name ? `@${p.name}` : hdl, hdl);
      }
    }
    const extraKnown = Array.isArray(lastVm?.knownContacts) ? lastVm.knownContacts : [];
    for (const rawName of extraKnown) {
      const cleanN = str(rawName).trim();
      if (!cleanN) continue;
      const matchedProf = state.profiles.find(
        (p) => p && str(p.name).trim().toLowerCase() === cleanN.toLowerCase()
      );
      const token = matchedProf?.handle
        ? (matchedProf.handle.startsWith('@') ? matchedProf.handle : `@${matchedProf.handle}`)
        : `@${cleanN}`;
      pushMention(`@${cleanN}`, token);
    }
    if (mentionTargets.length > 0) {
      const atRow = makeEl(doc, 'div', 'st-cp-x-mention-picker');
      atRow.appendChild(makeEl(doc, 'span', 'st-cp-x-mention-label', '@提及'));
      for (const item of mentionTargets.slice(0, 7)) {
        const activeIdx = Math.max(0, comp.drafts.length - 1);
        const alreadyIn = str(comp.drafts[activeIdx]).includes(item.insertToken);
        const chip = makeEl(
          doc,
          'button',
          `st-cp-x-mention-chip${alreadyIn ? ' is-active' : ''}`,
          item.label
        );
        chip.type = 'button';
        chip.addEventListener('click', () => {
          const cur = str(comp.drafts[activeIdx]);
          if (!cur.includes(item.insertToken)) {
            const sep = cur && !/\s$/.test(cur) ? ' ' : '';
            comp.drafts[activeIdx] = `${cur}${sep}${item.insertToken} `;
          }
          local.pendingFocusKey = `composer-draft-${activeIdx}`;
          rerenderSelf();
        });
        atRow.appendChild(chip);
      }
      body.appendChild(atRow);
    }

    if (comp.drafts.length < MAX_X_THREAD_LEN) {
      const addThreadBtn = makeEl(doc, 'button', 'st-cp-x-add-thread-btn');
      addThreadBtn.type = 'button';
      addThreadBtn.appendChild(createSvgIcon(doc, 'plus', 14, 2.2));
      addThreadBtn.appendChild(
        makeEl(doc, 'span', '', `+ 添加下一条串推 (${comp.drafts.length}/${MAX_X_THREAD_LEN})`)
      );
      addThreadBtn.addEventListener('click', () => {
        comp.drafts.push('');
        rerenderSelf();
      });
      body.appendChild(addThreadBtn);
    }

    // Optional Media Scene / URL inputs
    if (comp.mediaOpen) {
      const altGroup = makeEl(doc, 'div', 'st-cp-x-field-group');
      altGroup.appendChild(makeEl(doc, 'label', 'st-cp-x-field-label', '配图画面描述 (ALT / 电影感场景卡)'));
      const altInput = makeEl(doc, 'input', 'st-cp-x-input');
      altInput.type = 'text';
      altInput.placeholder = '例如：保姆车窗外横店夜雨与剧本一角';
      altInput.value = comp.mediaAlt;
      altInput.setAttribute('data-x-focus', 'composer-media-alt');
      altInput.addEventListener('input', () => {
        comp.mediaAlt = altInput.value;
      });
      altGroup.appendChild(altInput);
      body.appendChild(altGroup);

      const urlGroup = makeEl(doc, 'div', 'st-cp-x-field-group');
      urlGroup.appendChild(makeEl(doc, 'label', 'st-cp-x-field-label', 'HTTPS 图片链接（选填）'));
      const urlInput = makeEl(doc, 'input', 'st-cp-x-input');
      urlInput.type = 'url';
      urlInput.placeholder = 'https://...';
      urlInput.value = comp.mediaUrl;
      urlInput.setAttribute('data-x-focus', 'composer-media-url');
      urlInput.addEventListener('input', () => {
        comp.mediaUrl = urlInput.value;
      });
      urlGroup.appendChild(urlInput);
      body.appendChild(urlGroup);
    }

    // Quote Post Preview inside Composer
    if (quotedPost) {
      const qWrap = makeEl(doc, 'div', 'st-cp-x-field-group');
      const qHeader = makeEl(doc, 'div', 'st-cp-x-draft-head');
      qHeader.appendChild(makeEl(doc, 'span', '', `引用推文预览 (${quotedPost.authorHandle})`));
      const clearQuote = makeEl(doc, 'button', 'st-cp-x-text-btn', '移除引用');
      clearQuote.type = 'button';
      clearQuote.addEventListener('click', () => {
        comp.quotePostId = '';
        rerenderSelf();
      });
      qHeader.appendChild(clearQuote);
      qWrap.appendChild(qHeader);

      const previewQuote = buildQuoteCard(
        doc,
        state,
        {
          id: quotedPost.id,
          authorName: quotedPost.authorName,
          authorHandle: quotedPost.authorHandle,
          verified: quotedPost.verified,
          protected: quotedPost.protected,
          time: quotedPost.time,
          text: quotedPost.text,
          mediaAlt: quotedPost.media?.[0]?.alt || '',
        },
        'composer'
      );
      if (previewQuote) qWrap.appendChild(previewQuote);
      body.appendChild(qWrap);
    }

    modal.appendChild(body);

    const foot = makeEl(doc, 'div', 'st-cp-x-composer-foot');
    const mediaToggle = makeEl(
      doc,
      'button',
      'st-cp-x-acct-chip',
      comp.mediaOpen ? '收起配图' : '添加配图 / 场景卡'
    );
    mediaToggle.type = 'button';
    mediaToggle.prepend(createSvgIcon(doc, 'photo', 14, 2));
    mediaToggle.addEventListener('click', () => {
      comp.mediaOpen = !comp.mediaOpen;
      rerenderSelf();
    });
    foot.appendChild(mediaToggle);
    modal.appendChild(foot);

    overlay.appendChild(modal);
    return overlay;
  }

  function buildProfileEditorOverlay(doc) {
    const ed = local.overlay;
    const mode = ed.accountMode === 'priv' ? 'priv' : 'main';

    const overlay = makeEl(doc, 'div', 'st-cp-x-overlay');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        local.overlay = null;
        rerenderSelf();
      }
    });

    const sheet = makeEl(doc, 'form', 'st-cp-x-sheet');
    sheet.setAttribute('aria-label', '编辑 X 账号资料');
    sheet.appendChild(makeEl(doc, 'div', 'st-cp-x-sheet-handle'));
    sheet.appendChild(
      makeEl(
        doc,
        'h2',
        'st-cp-x-sheet-title',
        mode === 'priv' ? '编辑 🔒 锁推私密小号资料' : '编辑公开蓝标大号资料'
      )
    );

    const fields = [
      ['name', 'Display Name · 昵称', ed.name],
      ['handle', 'Handle · @账号', ed.handle],
      ['bio', 'Bio · 个人简介', ed.bio],
      ['location', 'Location · 位置', ed.location],
    ];

    for (const [key, label, val] of fields) {
      const grp = makeEl(doc, 'div', 'st-cp-x-field-group');
      grp.appendChild(makeEl(doc, 'label', 'st-cp-x-field-label', label));
      const inp = makeEl(doc, 'input', 'st-cp-x-input');
      inp.type = 'text';
      inp.value = val;
      inp.setAttribute('aria-label', label);
      inp.setAttribute('data-x-focus', `profile-edit-${key}`);
      inp.addEventListener('input', () => {
        ed[key] = inp.value;
      });
      grp.appendChild(inp);
      sheet.appendChild(grp);
    }

    const actions = makeEl(doc, 'div', 'st-cp-x-notif-actions');
    actions.style.justifyContent = 'flex-end';
    actions.style.marginTop = '14px';

    const cancelBtn = makeEl(doc, 'button', 'st-cp-x-btn-reject', '取消');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      local.overlay = null;
      rerenderSelf();
    });
    actions.appendChild(cancelBtn);

    const saveBtn = makeEl(doc, 'button', 'st-cp-x-btn-approve', '保存资料');
    saveBtn.type = 'submit';
    actions.appendChild(saveBtn);
    sheet.appendChild(actions);

    sheet.addEventListener('submit', (e) => {
      e.preventDefault();
      const patch = {
        name: String(ed.name || '').trim(),
        handle: String(ed.handle || '').trim(),
        bio: String(ed.bio || '').trim(),
        location: String(ed.location || '').trim(),
      };
      if (doc && doc.activeElement && sheet.contains(doc.activeElement) && typeof doc.activeElement.blur === 'function') {
        try { doc.activeElement.blur(); } catch { /* ignore */ }
      }
      local.overlay = null;
      const vmBefore = lastVm;
      emit('onUpdateXProfile', {
        accountMode: mode,
        patch,
      });
      if (lastVm === vmBefore) rerenderSelf();
    });

    overlay.appendChild(sheet);
    return overlay;
  }

  function buildMediaLightboxOverlay(doc) {
    const lb = local.overlay;
    const box = makeEl(doc, 'div', 'st-cp-x-lightbox');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', '媒体预览');

    const top = makeEl(doc, 'div', 'st-cp-x-lightbox-top');
    top.appendChild(
      makeEl(
        doc,
        'span',
        '',
        `${lb.authorName} (${lb.authorHandle})${lb.time ? ` · ${lb.time}` : ''}`
      )
    );
    const closeBtn = buildIconButton(doc, 'st-cp-x-iconbtn', '关闭预览', 'close', 16, (e) => {
      e.stopPropagation();
      local.overlay = null;
      rerenderSelf();
    });
    top.appendChild(closeBtn);
    box.appendChild(top);

    const stage = makeEl(doc, 'div', 'st-cp-x-lightbox-stage');
    const cleanLbAlt = resolveXDisplayText(lb.media?.alt || '', '', '');
    const safeUrl = safeXUrl(lb.media?.url || '');
    if (safeUrl) {
      const img = doc.createElement('img');
      img.src = safeUrl;
      img.alt = cleanLbAlt || 'Media preview';
      stage.appendChild(img);
    } else {
      const sceneCard = makeEl(doc, 'div', 'st-cp-x-lightbox-card');
      sceneCard.textContent = cleanLbAlt || '画面场景预览';
      stage.appendChild(sceneCard);
    }
    box.appendChild(stage);

    if (cleanLbAlt) {
      box.appendChild(
        makeEl(doc, 'div', 'st-cp-x-lightbox-caption', `ALT · ${cleanLbAlt}`)
      );
    }

    return box;
  }

  function buildOverlay(doc, state, isGenerating) {
    if (!local.overlay) return null;
    if (local.overlay.kind === 'accountSwitcher') {
      return buildAccountSwitcherOverlay(doc, state);
    }
    if (local.overlay.kind === 'repostMenu') {
      return buildRepostMenuOverlay(doc, state, local.overlay.postId);
    }
    if (local.overlay.kind === 'composer') {
      return buildThreadComposerOverlay(doc, state, isGenerating);
    }
    if (local.overlay.kind === 'profileEditor') {
      return buildProfileEditorOverlay(doc);
    }
    if (local.overlay.kind === 'lightbox') {
      return buildMediaLightboxOverlay(doc);
    }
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
      throw new Error('X UI requires a valid Document via getDoc().');
    }

    saveCurrentScroll();
    const focusInfo = captureFocus(doc);

    if (!rootEl || rootEl.ownerDocument !== doc) {
      rootEl = doc.createElement('section');
      rootEl.className = 'st-cp-app st-cp-x';
      rootEl.setAttribute('aria-label', 'X (Twitter)');
    }

    const nextLang = vm?.prefs?.defaultLanguage === 'zh' ? 'zh' : 'en';
    if (nextLang !== local.defaultLang) {
      local.defaultLang = nextLang;
      local.translatedKeys.clear();
    }

    const rawX = isObj(vm?.chatState?.apps?.x)
      ? vm.chatState.apps.x
      : isObj(vm?.x)
        ? vm.x
        : null;
    const userName =
      str(vm?.userName || vm?.chatState?.userName || rawX?.accounts?.main?.name || '玩家').trim() ||
      '玩家';
    const state = rawX ? normalizeXState(rawX, userName) : createFreshXState(userName);
    lastState = state;

    const isGenerating = Boolean(vm?.isGenerating);
    const generatingLabel = str(vm?.generatingLabel);

    if (local.postId && !findPostById(state, local.postId)) {
      local.postId = '';
    }

    const activeView = local.postId ? 'post' : local.tab;
    rootEl.dataset.xView = activeView;
    rootEl.dataset.xAccount = state.activeAccount;
    rootEl.dataset.xLang = local.defaultLang;

    const children = [];
    let scrollEl = null;
    let scrollKey = activeView;

    if (local.postId) {
      const targetPost = findPostById(state, local.postId);
      const built = buildPostDetailScreen(doc, state, targetPost, isGenerating, generatingLabel);
      children.push(built.header, built.scrollEl, built.replyBar);
      scrollEl = built.scrollEl;
      scrollKey = `post:${targetPost.id}`;
    } else {
      if (local.tab === 'profile' && local.viewingHandle) {
        const npc = findProfileByHandle(state, local.viewingHandle);
        children.push(
          buildSubHeader(doc, {
            title: npc ? npc.name : local.viewingHandle,
            subtitle: local.viewingHandle,
            isGenerating,
            onBack: () => {
              local.viewingHandle = '';
              local.tab = local.returnTab || 'home';
              rerenderSelf();
            },
            onRefresh: () => {
              emit('onRefreshX', {
                kind: 'profile',
                topic: '',
                handle: local.viewingHandle,
                postId: '',
                deliveryMode: local.refreshDeliveryMode,
              });
            },
          })
        );
      } else {
        children.push(buildMainHeader(doc, state, isGenerating));
      }

      if (local.tab === 'home') {
        children.push(buildHomeSubtabs(doc));
      }

      scrollEl = makeEl(doc, 'div', 'st-cp-x-scroll');
      if (local.tab === 'home') {
        scrollKey = `home:${local.feedSubtab}`;
        scrollEl.appendChild(buildHomeView(doc, state, isGenerating, generatingLabel));
      } else if (local.tab === 'explore') {
        scrollKey = `explore:${local.topicFilter || 'all'}`;
        scrollEl.appendChild(buildExploreView(doc, state, isGenerating, generatingLabel));
      } else if (local.tab === 'notifications') {
        scrollKey = 'notifications';
        scrollEl.appendChild(buildNotificationsView(doc, state, isGenerating, generatingLabel));
      } else if (local.tab === 'profile') {
        scrollKey = `profile:${local.viewingHandle || state.activeAccount}`;
        scrollEl.appendChild(buildProfileView(doc, state, isGenerating, generatingLabel));
      }
      children.push(scrollEl);

      // Floating + Compose FAB
      const fab = buildIconButton(
        doc,
        'st-cp-x-fab',
        '发布推文或串推',
        'plus',
        22,
        (e) => {
          e.stopPropagation();
          openThreadComposer();
        }
      );
      children.push(fab);

      children.push(buildBottomTabbar(doc, state));
    }

    const overlayEl = buildOverlay(doc, state, isGenerating);
    if (overlayEl) {
      children.push(overlayEl);
    }

    rootEl.replaceChildren(...children);
    if (scrollEl) restoreScroll(scrollEl, scrollKey);
    restoreFocus(doc, focusInfo);
    return rootEl;
  }

  function openPost(postId) {
    const cleanId = str(postId).trim();
    if (!cleanId) return;
    local.tab = 'home';
    local.viewingHandle = '';
    local.postId = cleanId;
    local.overlay = null;
    if (lastState && findPostById(lastState, cleanId)) {
      rerenderSelf();
    }
  }

  return {
    render,
    resetState,
    openPost,
  };
}
