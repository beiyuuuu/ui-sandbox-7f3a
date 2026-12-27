import {
  safeFacebookUrl,
  createFreshFacebookState,
  normalizeFacebookState,
  findFacebookPerson,
  findFacebookPost,
  findFacebookComment,
  getFacebookProfilePosts,
  isFacebookPostVisible,
  getFacebookCacheRecords,
  getFacebookCacheFields,
  getFacebookCacheValues,
  applyFacebookCacheEdit,
  splitFacebookTranslation,
} from '../core/facebook-protocol.js';
import { buildPersonAvatarKey, resolveCustomAvatarUrl } from '../core/storage.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const AVATAR_COLORS = ['#4b6b94', '#7b639e', '#4c7c6b', '#9d6550', '#4a7a8c', '#885b7c'];
const REACTION_EMOJI = {
  like: '👍',
  love: '❤️',
  care: '🙌',
  haha: '😂',
  wow: '😮',
  sad: '😢',
  angry: '🔥',
  dislike: '👎',
};
const REACTION_LABELS = {
  like: 'Like',
  love: 'Love',
  care: 'Care',
  haha: 'Haha',
  wow: 'Wow',
  sad: 'Sad',
  angry: 'Fire',
  dislike: 'Dislike',
};
const QUICK_REACTIONS = ['love', 'care', 'angry', 'like', 'sad', 'wow', 'haha'];
const CACHE_SECTIONS = {
  profiles: 'Profiles',
  posts: 'Posts',
  comments: 'Comments & replies',
  stories: 'Stories',
  notifications: 'Notifications',
};

/**
 * All 30+ SVG icons expressed as pure DOM element specs (DOM-only SVG creation).
 */
const ICON_SPECS = {
  back: [['path', { d: 'm15 18-6-6 6-6' }]],
  search: [
    ['circle', { cx: '11', cy: '11', r: '7' }],
    ['path', { d: 'm20 20-4-4' }],
  ],
  close: [['path', { d: 'M18 6 6 18M6 6l12 12' }]],
  trash: [
    ['path', { d: 'M4.5 7h15M9.5 7V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3V7' }],
    ['path', { d: 'M6.8 7l.9 12.2c.1.9.8 1.5 1.7 1.5h5.2c.9 0 1.6-.6 1.7-1.5L17.2 7' }],
  ],
  more: [
    ['circle', { cx: '5', cy: '12', r: '1.2', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '12', cy: '12', r: '1.2', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '19', cy: '12', r: '1.2', fill: 'currentColor', stroke: 'none' }],
  ],
  globe: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M3 12h18M12 3c3 3.3 3 14.7 0 18M12 3c-3 3.3-3 14.7 0 18' }],
  ],
  friends: [
    ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }],
    ['circle', { cx: '9', cy: '7', r: '4' }],
    ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' }],
  ],
  like: [
    ['path', { d: 'M7 10v12H3V10h4Zm0 0 5-9c2 0 3 1.5 2.5 3.5L13.5 9H19a3 3 0 0 1 3 3l-2 8a3 3 0 0 1-3 2H7' }],
  ],
  dislike: [
    ['path', { d: 'M7 14V2H3v12h4Zm0 0 5 9c2 0 3-1.5 2.5-3.5l1-4.5H19a3 3 0 0 0 3-3l-2-8a3 3 0 0 0-3-2H7' }],
  ],
  comment: [
    ['path', { d: 'M21 11.5a8.4 8.4 0 0 1-9 8.5 9.7 9.7 0 0 1-4-.9L3 21l1.9-4.7A8.3 8.3 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z' }],
  ],
  share: [
    ['path', { d: 'm22 2-7 20-4-9-9-4 20-7Z' }],
    ['path', { d: 'M22 2 11 13' }],
  ],
  home: [
    ['path', { d: 'm3 11 9-8 9 8' }],
    ['path', { d: 'M5 10v11h14V10M9 21v-7h6v7' }],
  ],
  bell: [['path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4' }]],
  plus: [['path', { d: 'M12 5v14M5 12h14' }]],
  photo: [
    ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '3' }],
    ['circle', { cx: '8.5', cy: '8.5', r: '1.5' }],
    ['path', { d: 'm21 15-5-5L5 21' }],
  ],
  upload: [
    ['path', { d: 'M12 15V4M7 9l5-5 5 5M4 19h16' }],
  ],
  camera: [
    ['path', { d: 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z' }],
    ['circle', { cx: '12', cy: '13', r: '4' }],
  ],
  send: [
    ['path', { d: 'm22 2-7 20-4-9-9-4 20-7Z' }],
    ['path', { d: 'M22 2 11 13' }],
  ],
  chevron: [['path', { d: 'm6 9 6 6 6-6' }]],
  edit: [['path', { d: 'm14 5 5 5M4 20l5-1L20 8a2 2 0 0 0-4-4L5 15l-1 5Z' }]],
  work: [
    ['rect', { x: '3', y: '7', width: '18', height: '13', rx: '2' }],
    ['path', { d: 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18' }],
  ],
  pin: [
    ['path', { d: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z' }],
    ['circle', { cx: '12', cy: '10', r: '2.5' }],
  ],
  check: [['path', { d: 'm5 12 4 4L19 6' }]],
  menu: [['path', { d: 'M4 6h16M4 12h16M4 18h16' }]],
  reels: [
    ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '3' }],
    ['path', { d: 'm3 8 18 0M8 3l3 5M14 3l3 5M10 12l6 4-6 4v-8Z' }],
  ],
  music: [
    ['path', { d: 'M9 18V5l11-2v13' }],
    ['circle', { cx: '6', cy: '18', r: '3' }],
    ['circle', { cx: '17', cy: '16', r: '3' }],
  ],
  smile: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M8 14c1 2 2.5 3 4 3s3-1 4-3M9 9h.01M15 9h.01' }],
  ],
  messenger: [
    ['path', { d: 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.6A10 10 0 1 0 12 2Z' }],
    ['path', { d: 'm7 14 3.5-4.5 2.7 1.8L17 8l-3.5 4.5-2.7-1.8L7 14Z' }],
  ],
  star: [
    ['path', { d: 'm12 2 3 6 7 .8-5 4.8 1.4 7-6.4-3.5-6.4 3.5 1.4-7-5-4.8L9 8l3-6Z' }],
    ['path', { d: 'M5 21h14' }],
  ],
  video: [
    ['rect', { x: '2', y: '5', width: '14', height: '14', rx: '3' }],
    ['path', { d: 'm16 10 6-3v10l-6-3' }],
    ['circle', { cx: '9', cy: '12', r: '2' }],
  ],
  follow: [
    ['rect', { x: '4', y: '5', width: '16', height: '15', rx: '3' }],
    ['path', { d: 'M7 5V3h10v2M9 12h6M12 9v6' }],
  ],
  shareProfile: [['path', { d: 'm14 4 9 8-9 8v-5C6 15 3 18 1 21c0-9 5-13 13-13V4Z' }]],
  education: [
    ['path', { d: 'm2 9 10-5 10 5-10 5L2 9Z' }],
    ['path', { d: 'M6 11v5c3 2 9 2 12 0v-5M22 9v6' }],
  ],
  link: [
    ['path', { d: 'm10 13 4-4M7 16l-2 2a4 4 0 0 1-5-5l4-4a4 4 0 0 1 5 0M17 8l2-2a4 4 0 0 1 5 5l-4 4a4 4 0 0 1-5 0' }],
  ],
  at: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['circle', { cx: '12', cy: '12', r: '4' }],
    ['path', { d: 'M16 8v5a3 3 0 0 0 6 0' }],
  ],
  mail: [
    ['rect', { x: '2', y: '4', width: '20', height: '16', rx: '2' }],
    ['path', { d: 'm3 6 9 7 9-7' }],
  ],
  phone: [['path', { d: 'M7 2 3 4c0 8 7 15 15 15l2-4-5-2-2 2c-3-1-6-4-7-7l2-2-1-4Z' }]],
  refresh: [
    ['path', { d: 'M20 11.5A8 8 0 1 1 17.7 6' }],
    ['path', { d: 'M20.5 3.5V9h-5.5' }],
  ],
  shareCurved: [['path', { d: 'm14 4 8 7-8 7v-4.5C7.2 13.5 4 16 2 19.5c.9-7.4 4.9-11 12-11V4Z' }]],
  heartFilled: [
    [
      'path',
      {
        d: 'M12 20.6 4.6 13.4a4.8 4.8 0 0 1 6.8-6.8L12 7.2l.6-.6a4.8 4.8 0 0 1 6.8 6.8L12 20.6Z',
        fill: 'currentColor',
        stroke: 'none',
      },
    ],
  ],
  thumbFilled: [
    [
      'path',
      {
        d: 'M7 10v11H3.5A1.5 1.5 0 0 1 2 19.5v-8A1.5 1.5 0 0 1 3.5 10H7Zm2 11h8.2a2.8 2.8 0 0 0 2.7-2.1l1.6-6.5A2.5 2.5 0 0 0 19.1 9H14l.8-3.6A2.6 2.6 0 0 0 12.3 2.2L11.6 2 7.8 9.2V21H9Z',
        fill: 'currentColor',
        stroke: 'none',
      },
    ],
  ],
  globeFilled: [
    ['circle', { cx: '12', cy: '12', r: '9.5', fill: 'currentColor', opacity: '0.28', stroke: 'none' }],
    ['path', { d: 'M11.2 2.6c-2.6.3-4.9 1.7-6.4 3.8l1.7 1.3c.8.6 1.9.5 2.6-.2l1.2-1.2c.6-.6.9-1.5.9-2.4V2.6Zm5.9 2.2-1.5 1.6c-.7.7-.8 1.8-.2 2.6l1.3 1.7c.5.7.5 1.6 0 2.3l-1.6 2.3c-.5.7-1.4.8-2.1.3l-1.4-1c-.8-.6-1.9-.4-2.4.4l-.8 1.3c-.4.7-.3 1.6.3 2.2l1.9 1.9c.2 0 .4 0 .6 0 5.1 0 9.2-4.1 9.2-9.2 0-2.5-1-4.8-2.3-6.4ZM3.1 10.1c-.2.6-.3 1.2-.3 1.9 0 3.7 2.2 6.9 5.4 8.4l.4-1.8c.2-.9-.2-1.8-1-2.3l-2.1-1.3c-.8-.5-1.3-1.4-1.3-2.3l-1.1-2.6Z', fill: 'currentColor', stroke: 'none' }],
  ],
  commentBubble: [
    ['path', { d: 'M20.5 11.8c0 4.6-3.8 8.2-8.5 8.2-1.4 0-2.8-.3-4-.9L3.5 20.5l1.3-4.2C3.9 15 3.5 13.5 3.5 11.8 3.5 7.2 7.3 3.5 12 3.5s8.5 3.7 8.5 8.3Z' }],
  ],
  shareForward: [
    ['path', { d: 'm14.2 4.5 7.3 6.8-7.3 6.8v-4.2c-5.6 0-9.1 1.9-11.2 5.6.8-6.8 4.4-10.7 11.2-10.7V4.5Z' }],
  ],
  bookmark: [
    ['path', { d: 'M6 4.2A1.7 1.7 0 0 1 7.7 2.5h8.6A1.7 1.7 0 0 1 18 4.2v16.6l-6-4.1-6 4.1V4.2Z' }],
  ],
  bookmarkFilled: [
    ['path', { d: 'M6 4.2A1.7 1.7 0 0 1 7.7 2.5h8.6A1.7 1.7 0 0 1 18 4.2v16.6l-6-4.1-6 4.1V4.2Z', fill: 'currentColor', stroke: 'none' }],
  ],
  plusCircle: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M12 8.2v7.6M8.2 12h7.6' }],
  ],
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

  const specs = ICON_SPECS[name] || ICON_SPECS.more;
  for (const [tag, attrs] of specs) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    svg.appendChild(node);
  }
  return svg;
}

function createPullSvg(doc) {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 36 36');
  svg.setAttribute('width', '28');
  svg.setAttribute('height', '28');
  svg.setAttribute('aria-hidden', 'true');

  const track = doc.createElementNS(SVG_NS, 'circle');
  track.setAttribute('class', 'st-cp-fb-pull-track');
  track.setAttribute('cx', '18');
  track.setAttribute('cy', '18');
  track.setAttribute('r', '15');
  track.setAttribute('pathLength', '100');

  const progress = doc.createElementNS(SVG_NS, 'circle');
  progress.setAttribute('class', 'st-cp-fb-pull-progress');
  progress.setAttribute('cx', '18');
  progress.setAttribute('cy', '18');
  progress.setAttribute('r', '15');
  progress.setAttribute('pathLength', '100');

  svg.appendChild(track);
  svg.appendChild(progress);
  return svg;
}

function createPortraitSilhouetteSvg(doc) {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 104 116');
  svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  svg.setAttribute('class', 'st-cp-fb-story-silhouette');
  if (svg.classList && typeof svg.classList.add === 'function') {
    svg.classList.add('st-cp-fb-story-silhouette');
  }
  svg.setAttribute('aria-hidden', 'true');

  const head = doc.createElementNS(SVG_NS, 'circle');
  head.setAttribute('cx', '52');
  head.setAttribute('cy', '43');
  head.setAttribute('r', '19');
  head.setAttribute('fill', 'currentColor');

  const shoulders = doc.createElementNS(SVG_NS, 'path');
  shoulders.setAttribute('d', 'M14 116c4-23 18.5-36 38-36s34 13 38 36H14Z');
  shoulders.setAttribute('fill', 'currentColor');

  svg.appendChild(head);
  svg.appendChild(shoulders);
  return svg;
}

function initials(name, size = 38) {
  const parts = String(name || 'F').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1 || size <= 26) {
    return ([...parts[0]][0] || 'F').toUpperCase();
  }
  return parts
    .slice(0, 2)
    .map((part) => [...part][0] || '')
    .join('')
    .toUpperCase();
}

function hashText(value) {
  let sum = 0;
  for (const ch of String(value || '')) sum += ch.charCodeAt(0);
  return sum;
}

function formatCount(value) {
  const n = Number(value) || 0;
  if (n < 1000) return String(n);
  if (n < 1000000) return `${(n / 1000).toFixed(n % 1000 >= 100 ? 1 : 0)}K`;
  return `${(n / 1000000).toFixed(1)}M`;
}

function countPostComments(post) {
  const walk = (rows) =>
    (Array.isArray(rows) ? rows : []).reduce((sum, row) => sum + 1 + walk(row.replies), 0);
  return walk(post?.comments);
}

/**
 * Rich fictional C-ent bilingual default mock data matching the frozen Facebook v2 state shape.
 */
export function createDefaultFacebookMockData() {
  return normalizeFacebookState(
    {
      version: 2,
      seq: 28,
      viewer: {
        id: 'viewer',
        name: '夏知微',
        bio: '在横店夜戏与剧本批注之间穿梭的演员 · Coffee first, lines second.',
        avatar: '',
        cover: '',
        coverColor: '',
        work: '演员 · 拾光影业签约艺人',
        location: '上海 / 横店影视城',
        education: '中央戏剧学院 · 表演系',
        links: 'https://weibo.com/xiazhiwei',
        contact: 'studio@xiazhiwei.example',
        friends: '428 friends',
        friend: 'none',
        following: false,
        friendCycle: 0,
        initialized: true,
      },
      people: [
        {
          id: 'u_fb_1',
          name: '黎曜',
          bio: 'Actor. Half awake before 10 AM, fully alive on night shoots.',
          avatar: '',
          cover: '',
          work: '演员 · 黎曜工作室',
          location: '北京 / 横店',
          education: '北京电影学院',
          links: '',
          contact: 'liyao@studio.example',
          friends: '1.2K friends',
          friend: 'friends',
          following: true,
          friendCycle: 0,
          initialized: true,
        },
        {
          id: 'u_fb_2',
          name: '林栖',
          bio: 'Stylist & Film Photographer. Capturing backstage chaos on 35mm.',
          avatar: '',
          cover: '',
          work: '剧组造型顾问 · 独立摄影',
          location: '上海',
          education: '伦敦艺术大学',
          links: '',
          contact: '',
          friends: '860 friends',
          friend: 'friends',
          following: true,
          friendCycle: 0,
          initialized: true,
        },
        {
          id: 'u_fb_3',
          name: '陈敬导演',
          bio: 'Director of《长夜灯火》. Looking for honest eyes in front of the lens.',
          avatar: '',
          cover: '',
          work: '导演 · 映尘影业',
          location: '横店影视城',
          education: '北京电影学院导演系',
          links: '',
          contact: '',
          friends: '640 friends',
          friend: 'incoming',
          following: false,
          friendCycle: 0,
          initialized: true,
        },
        {
          id: 'u_fb_4',
          name: '赵经纪',
          bio: '24/7 PR & Schedule Firefighter. Do not ask about Hot Search.',
          avatar: '',
          cover: '',
          work: '资深艺人经纪人',
          location: '北京',
          education: '',
          links: '',
          contact: 'zhao.pr@studio.example',
          friends: '2.1K friends',
          friend: 'none',
          following: true,
          friendCycle: 0,
          initialized: true,
        },
      ],
      posts: [
        {
          id: 'p_fb_1',
          author: 'u_fb_1',
          time: '12m',
          audience: 'public',
          text: 'Someone left half a cup of taro boba in the van and disappeared to rehearse the lantern scene. Guess I am officially on drink-guard duty tonight @夏知微.⟡有人把半杯芋泥波波忘在保姆车里就溜去对灯下审讯那场戏了。看来今晚我正式兼职奶茶看守员了 @夏知微。⟡',
          images: [
            {
              url: '',
              alt: 'Close-up of the van cupholder outside Gate 3 at night: half a taro boba cup beside the open Episode 14 script⟡横店三号门夜色保姆车杯架特写：半杯插着吸管的芋泥波波奶茶旁放着翻开的《长夜灯火》第14集台词本⟡',
            },
          ],
          music: 'Midnight Rain - Acoustic Set',
          taggedPeople: '夏知微',
          location: '横店影视城 · 明清宫苑',
          feeling: 'amused',
          likes: 184,
          shares: 19,
          reaction: null,
          comments: [
            {
              id: 'c_fb_1',
              author: 'u_fb_2',
              text: 'Wait—didn’t paparazzi outside Gate 3 just post that exact cup five minutes ago?! Check Weibo before Zhao starts calling!⟡等等——三号门外的代拍五分钟前是不是刚发了同款杯子的图？！快看微博，趁赵哥还没打爆你电话！⟡',
              originalText: '',
              time: '8m',
              likes: 42,
              reaction: null,
              badge: 'Top fan',
              image: '',
              replies: [
                {
                  id: 'c_fb_2',
                  author: 'u_fb_1',
                  text: 'Too late, he already walked into the lounge holding two iPads.⟡晚了，他已经抱着两台 iPad 杀进休息室了。⟡',
                  originalText: '',
                  time: '5m',
                  likes: 31,
                  reaction: null,
                  badge: '',
                  image: '',
                  replies: [
                    {
                      id: 'c_fb_3',
                      author: 'u_fb_4',
                      text: 'Put the phone down and come review the PR draft, BOTH of you.⟡把手机放下，你们俩现在立刻过来核对公关通稿。⟡',
                      originalText: '',
                      time: '2m',
                      likes: 68,
                      reaction: null,
                      badge: '',
                      image: '',
                      replies: [],
                    },
                  ],
                },
              ],
            },
            {
              id: 'c_fb_4',
              author: 'u_fb_3',
              text: 'Good focus on the courtyard take tonight. Take ten minutes, then we shoot the close-up.⟡今晚庭院那条一镜到底状态很准。歇十分钟，马上拍特写。⟡',
              originalText: '',
              time: '4m',
              likes: 27,
              reaction: null,
              badge: '',
              image: '',
              replies: [],
            },
          ],
        },
        {
          id: 'p_fb_2',
          author: 'u_fb_2',
          time: '2h',
          audience: 'public',
          text: 'Developed the first roll from the《长夜灯火》rainy courtyard night shoot. Warm lantern glow against wet slate tiles never misses on 800T film.⟡洗出了《长夜灯火》雨夜庭院戏的第一卷胶片。暖黄灯笼映在湿漉漉的青石板上，800T电影卷果然从不失手。⟡',
          images: [
            {
              url: '',
              alt: '800T film still 1: warm palace lanterns reflecting in wet slate puddles under rainy courtyard eaves⟡胶片剧照 1：细雨中的古装庭院檐下，暖光宫灯倒映在石板水洼里⟡',
            },
            {
              url: '',
              alt: '800T film still 2: behind the clapperboard and reflector, the leads lean close checking blocking notes⟡胶片剧照 2：场记板与反光板后方，黎曜与夏知微低头核对走位⟡',
            },
          ],
          music: 'Rainy Courtyard OST (Demo)',
          taggedPeople: '陈敬导演',
          location: '横店 · 秦王宫西侧棚',
          feeling: 'inspired',
          likes: 96,
          shares: 14,
          reaction: null,
          comments: [
            {
              id: 'c_fb_5',
              author: 'u_fb_1',
              text: 'Send me frame #12 in full res, I owe you iced Americano tomorrow.⟡第12张原图发我，明天请你喝冰美式。⟡',
              originalText: '',
              time: '1h',
              likes: 18,
              reaction: null,
              badge: '',
              image: '',
              replies: [],
            },
          ],
        },
        {
          id: 'p_fb_3',
          author: 'u_fb_4',
          time: '4h',
          audience: 'public',
          text: 'Friendly reminder to every actor under my watch: if you plan to trend at #1 before the drama trailer drops, at least let me finish dinner first.⟡友情提醒我手下所有艺人：如果打算在预告片发布前空降热搜第一，至少先让我把晚饭吃完。⟡',
          images: [],
          music: '',
          taggedPeople: '',
          location: '北京 · 工作室会议室',
          feeling: 'exhausted',
          likes: 215,
          shares: 33,
          reaction: null,
          comments: [],
        },
      ],
      feedIds: ['p_fb_1', 'p_fb_2', 'p_fb_3'],
      stories: [
        {
          id: 's_fb_1',
          author: 'u_fb_1',
          image: {
            url: '',
            alt: '片场化妆间镜前抓拍：古装发冠刚戴好，桌上摆着半杯芋泥波波奶茶',
          },
          text: 'Night shoot round 2 · 夜戏第二场开拍前',
          time: '18m',
          viewed: false,
        },
        {
          id: 's_fb_2',
          author: 'u_fb_2',
          image: {
            url: '',
            alt: '暗房红灯下晾晒的一整条 35mm 剧组花絮胶片底片',
          },
          text: 'Fresh 35mm scans · 刚出炉的片场胶片',
          time: '2h',
          viewed: false,
        },
      ],
      notifications: [
        {
          id: 'n:mention:p_fb_1',
          actor: 'u_fb_1',
          type: 'mention',
          text: 'mentioned you in a post.',
          postId: 'p_fb_1',
          time: '12m',
          read: false,
        },
        {
          id: 'n:friend_request:u_fb_3:viewer:0',
          actor: 'u_fb_3',
          type: 'friend_request',
          text: 'sent you a friend request.',
          postId: '',
          time: '35m',
          read: false,
        },
        {
          id: 'n:like:u_fb_2:p_fb_1',
          actor: 'u_fb_2',
          type: 'like',
          text: 'tagged you in backstage film notes.',
          postId: 'p_fb_2',
          time: '2h',
          read: true,
        },
      ],
      processed: [],
      events: [],
      unreadCount: 2,
      lastError: null,
    },
    '夏知微'
  );
}

/**
 * Creates the Facebook sub-app controller for Cyber Phone.
 * Contract: `createFacebookSubApp({ getDoc, getWin, notifyIsland }) -> { render(vm, callbacks), resetState() }`
 */
export function createFacebookSubApp({ getDoc, getWin, notifyIsland } = {}) {
  const local = {
    view: 'feed', // 'feed' | 'reels' | 'friends' | 'notifications' | 'profile' | 'post' | 'composer'
    returnView: 'feed',
    navStack: [],
    profileId: '',
    profileTab: 'all', // 'all' | 'photos'
    postId: '',
    searchOpen: false,
    searchQuery: '',
    coverColor: '',
    expandedText: new Set(),
    expandedReplies: new Set(),
    hiddenPosts: new Set(),
    defaultLang: 'en',
    translatedKeys: new Set(),
    showOriginalComments: new Set(),
    viewedStories: new Set(),
    savedPosts: new Set(),
    commentSort: 'relevant', // 'relevant' | 'newest' | 'all'
    commentDrafts: new Map(),
    commentReplyTo: new Map(),
    commentPhotoOpen: new Map(),
    commentImageUrl: new Map(),
    composer: null,
    overlay: null,
    scrollPositions: new Map(),
  };

  let rootEl = null;
  let lastVm = null;
  let lastCallbacks = {};
  let lastState = null;
  let lastScrollEl = null;
  let lastScrollKey = '';
  let resetEpoch = 0;
  let lastChatKey = '';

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
      if (res && typeof res.then === 'function') {
        return res.catch((err) => {
          const msg = err instanceof Error ? err.message : '操作未能完成';
          toast(msg, 'error');
          return { ok: false, error: msg };
        });
      }
      return res !== undefined ? res : true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '操作未能完成';
      toast(msg, 'error');
      return { ok: false, error: msg };
    }
  }

  function resetState() {
    resetEpoch += 1;
    lastChatKey = '';
    local.view = 'feed';
    local.feedScope = 'all';
    local.manualFriendDraft = '';
    local.returnView = 'feed';
    local.navStack = [];
    local.profileId = '';
    local.profileTab = 'all';
    local.postId = '';
    local.searchOpen = false;
    local.searchQuery = '';
    local.coverColor = '';
    local.expandedText.clear();
    local.expandedReplies.clear();
    local.hiddenPosts.clear();
    local.defaultLang = 'en';
    local.translatedKeys.clear();
    local.showOriginalComments.clear();
    local.viewedStories.clear();
    local.commentSort = 'relevant';
    local.commentDrafts.clear();
    local.commentReplyTo.clear();
    local.commentPhotoOpen.clear();
    local.commentImageUrl.clear();
    local.composer = null;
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
    const focusKey = active.getAttribute && active.getAttribute('data-fb-focus');
    if (!focusKey) return null;
    return {
      key: focusKey,
      start: typeof active.selectionStart === 'number' ? active.selectionStart : null,
      end: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
    };
  }

  function restoreFocus(doc, focusInfo) {
    if (!focusInfo || !rootEl || typeof rootEl.querySelector !== 'function') return;
    const target = rootEl.querySelector(`[data-fb-focus="${focusInfo.key}"]`);
    if (!target || typeof target.focus !== 'function') return;
    try {
      target.focus({ preventScroll: true });
      if (focusInfo.start !== null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(focusInfo.start, focusInfo.end ?? focusInfo.start);
      }
    } catch {
      // Ignore focus errors in minimal DOM environments.
    }
  }

  function rerenderSelf() {
    if (!lastVm) return;
    render(lastVm, lastCallbacks);
  }

  function resolvePerson(state, id, fallbackMeta = {}) {
    const rawRef = isObj(id)
      ? str(id.id || id.authorId || id.name || id.authorName).trim()
      : str(id).trim();
    const viewer = state?.viewer || { id: 'viewer', name: '玩家' };
    const viewerId = str(viewer.id, 'viewer').trim() || 'viewer';
    const refLower = rawRef.toLowerCase();

    if (!rawRef) {
      return {
        id: 'unknown',
        name: str(fallbackMeta?.name).trim() || 'Facebook User',
        bio: str(fallbackMeta?.bio).trim(),
        avatar: str(fallbackMeta?.avatar).trim(),
        cover: str(fallbackMeta?.cover).trim(),
        work: str(fallbackMeta?.work).trim(),
        location: str(fallbackMeta?.location).trim(),
        education: '',
        links: '',
        contact: '',
        friends: '',
        friend: 'none',
        following: false,
        friendCycle: 0,
        initialized: false,
      };
    }

    if (refLower === 'viewer' || rawRef === viewerId) {
      return viewer;
    }

    const people = Array.isArray(state?.people) ? state.people : [];
    const exactIdHit = people.find((owner) => owner && str(owner.id) === rawRef);
    if (exactIdHit) return exactIdHit;
    const lowerIdHit = people.find((owner) => owner && str(owner.id).trim().toLowerCase() === refLower);
    if (lowerIdHit) return lowerIdHit;
    const nameHit = people.find((owner) => owner && str(owner.name).trim().toLowerCase() === refLower);
    if (nameHit) return nameHit;

    const protoHit = findFacebookPerson(state, rawRef);
    if (protoHit && protoHit.id !== viewerId) return protoHit;
    if (
      protoHit &&
      protoHit.id === viewerId &&
      refLower === str(viewer.name).trim().toLowerCase()
    ) {
      return protoHit;
    }

    const posts = Array.isArray(state?.posts) ? state.posts : [];
    const stories = Array.isArray(state?.stories) ? state.stories : [];
    const matchingPost = posts.find(
      (p) =>
        p &&
        (str(p.author).trim().toLowerCase() === refLower ||
          str(p.authorId).trim().toLowerCase() === refLower ||
          str(p.authorName).trim().toLowerCase() === refLower)
    );
    const matchingStory = stories.find(
      (s) =>
        s &&
        (str(s.author).trim().toLowerCase() === refLower ||
          str(s.authorId).trim().toLowerCase() === refLower ||
          str(s.authorName).trim().toLowerCase() === refLower)
    );
    const guestName =
      str(fallbackMeta?.name || matchingPost?.authorName || matchingStory?.authorName).trim() ||
      (!/^u_fb_/i.test(rawRef) && !/^unknown$/i.test(rawRef) ? rawRef : 'Facebook User');

    return {
      id: rawRef,
      name: guestName,
      bio: str(fallbackMeta?.bio || matchingPost?.authorBio || '').trim(),
      avatar: str(fallbackMeta?.avatar || matchingPost?.authorAvatar || matchingStory?.authorAvatar || '').trim(),
      cover: str(fallbackMeta?.cover || '').trim(),
      work: str(fallbackMeta?.work || '').trim(),
      location: str(fallbackMeta?.location || matchingPost?.location || '').trim(),
      education: '',
      links: '',
      contact: '',
      friends: '',
      friend: 'none',
      following: false,
      friendCycle: 0,
      initialized: false,
    };
  }

  function buildButton(
    doc,
    className,
    label,
    onClick,
    iconName = null,
    iconSize = 18,
    strokeWidth = 1.9
  ) {
    const btn = makeEl(doc, 'button', className);
    btn.type = 'button';
    if (label) {
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }
    if (iconName) btn.appendChild(createSvgIcon(doc, iconName, iconSize, strokeWidth));
    if (onClick) btn.addEventListener('click', onClick);
    return btn;
  }

  function createAvatarSilhouetteSvg(doc) {
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 40 40');
    svg.setAttribute('class', 'st-cp-fb-avatar-silhouette');
    svg.setAttribute('aria-hidden', 'true');
    const head = doc.createElementNS(SVG_NS, 'circle');
    head.setAttribute('cx', '20');
    head.setAttribute('cy', '14.6');
    head.setAttribute('r', '7.2');
    head.setAttribute('fill', 'currentColor');
    const body = doc.createElementNS(SVG_NS, 'path');
    body.setAttribute('d', 'M5.6 38.5c1.8-8.6 7.4-13.4 14.4-13.4s12.6 4.8 14.4 13.4H5.6Z');
    body.setAttribute('fill', 'currentColor');
    svg.appendChild(head);
    svg.appendChild(body);
    return svg;
  }

  function buildAvatar(doc, owner, size = 38) {
    const el = makeEl(doc, 'span', 'st-cp-fb-avatar');
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.appendChild(createAvatarSilhouetteSvg(doc));
    const isViewer = Boolean(owner && lastState?.viewer && str(owner.id) === str(lastState.viewer.id));
    const resolvedSrc = resolveCustomAvatarUrl(lastVm?.prefs, {
      isSelf: isViewer,
      name: owner?.name,
      fallbackUrl: owner?.avatar,
    });
    if (resolvedSrc) {
      const img = doc.createElement('img');
      img.src = resolvedSrc;
      img.alt = `${owner?.name || 'User'}'s profile picture`;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        if (typeof img.remove === 'function') img.remove();
      });
      el.appendChild(img);
    }
    return el;
  }

  function buildModeToggle(doc, currentValue, options, ariaLabel, onSelect) {
    const seg = makeEl(doc, 'div', 'st-cp-fb-mode-seg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', ariaLabel);
    for (const [val, label] of options) {
      const btn = makeEl(
        doc,
        'button',
        `st-cp-fb-mode-btn${currentValue === val ? ' is-active' : ''}`,
        label
      );
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(currentValue === val));
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelect(val);
      });
      seg.appendChild(btn);
    }
    return seg;
  }

  function buildTranslatableText(
    doc,
    text,
    className,
    tag,
    translationKey,
    truncateFn = null,
    onLanguageToggle = null
  ) {
    const parts = splitFacebookTranslation(text);
    const format = typeof truncateFn === 'function' ? truncateFn : (v) => v;
    const container = makeEl(doc, tag || 'div', `${className} st-cp-fb-translatable`);
    const preferZh = local.defaultLang === 'zh';
    const showTr =
      parts.hasTranslation &&
      (preferZh ? !local.translatedKeys.has(translationKey) : local.translatedKeys.has(translationKey));

    const origSpan = makeEl(doc, 'span', 'st-cp-fb-text-original', format(parts.original));
    origSpan.hidden = showTr;
    container.appendChild(origSpan);

    if (parts.hasTranslation) {
      const trSpan = makeEl(doc, 'span', 'st-cp-fb-text-translation', format(parts.translation));
      trSpan.hidden = !showTr;
      container.appendChild(trSpan);

      const toggle = makeEl(
        doc,
        'button',
        'st-cp-fb-translation-toggle',
        showTr ? 'See original' : 'See translation'
      );
      toggle.type = 'button';
      toggle.dataset.fbStatic = 'true';
      toggle.setAttribute('aria-pressed', String(showTr));
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        if (local.translatedKeys.has(translationKey)) {
          local.translatedKeys.delete(translationKey);
        } else {
          local.translatedKeys.add(translationKey);
        }
        const nextPreferZh = local.defaultLang === 'zh';
        const nextShowTr = nextPreferZh
          ? !local.translatedKeys.has(translationKey)
          : local.translatedKeys.has(translationKey);
        origSpan.hidden = nextShowTr;
        trSpan.hidden = !nextShowTr;
        toggle.textContent = nextShowTr ? 'See original' : 'See translation';
        toggle.setAttribute('aria-pressed', String(nextShowTr));
        syncFacebookAltNodesForKey(translationKey, nextShowTr);
        if (typeof onLanguageToggle === 'function') {
          onLanguageToggle(nextShowTr);
        }
      });
      container.appendChild(toggle);
    }

    return container;
  }

  /* ------------------------------------------------------------------------ *
   * Navigation & Actions
   * ------------------------------------------------------------------------ */

  function pushNavSnapshot() {
    if (local.view === 'composer') return;
    const snap = {
      view: local.view || 'feed',
      profileId: local.profileId || '',
      profileTab: local.profileTab || 'all',
      postId: local.postId || '',
    };
    const top = local.navStack.length > 0 ? local.navStack[local.navStack.length - 1] : null;
    if (
      top &&
      top.view === snap.view &&
      top.profileId === snap.profileId &&
      top.profileTab === snap.profileTab &&
      top.postId === snap.postId
    ) {
      return;
    }
    local.navStack.push(snap);
    if (local.navStack.length > 20) {
      local.navStack.shift();
    }
  }

  function navigateBackOrHome() {
    const state = lastState;
    while (local.navStack.length > 0) {
      const prev = local.navStack.pop();
      if (!prev) continue;
      if (prev.view === 'post' && (!state || !findFacebookPost(state, prev.postId))) {
        continue;
      }
      local.view = prev.view || 'feed';
      local.profileId = prev.profileId || '';
      local.profileTab = prev.profileTab || 'all';
      local.postId = prev.postId || '';
      local.overlay = null;
      rerenderSelf();
      return;
    }
    if (local.view === 'post') {
      local.view = 'feed';
      local.profileId = '';
      local.profileTab = 'all';
      local.postId = '';
      local.overlay = null;
      rerenderSelf();
      return;
    }
    emit('onSwitchScreen', 'home');
  }

  function openProfile(personId, { fetchRemote = false, fromTab = false } = {}) {
    const state = lastState;
    if (!state) return;
    const targetId = personId || state.viewer.id;
    if (fromTab) {
      local.navStack = [];
    } else if (!(local.view === 'profile' && local.profileId === targetId)) {
      pushNavSnapshot();
    }
    local.view = 'profile';
    local.profileId = targetId;
    local.profileTab = 'all';
    local.overlay = null;
    rerenderSelf();
    if (fetchRemote && targetId !== state.viewer.id) {
      const owner = resolvePerson(state, targetId);
      emit('onRefreshFacebook', {
        kind: 'profile',
        target: owner.name.replace(/[\r\n]/g, ' '),
        personId: owner.id,
        deliveryMode: 'silent_refresh',
      });
    }
  }

  function openPostDetail(postId) {
    const state = lastState;
    if (!state || !findFacebookPost(state, postId)) return;
    if (!(local.view === 'post' && local.postId === postId)) {
      pushNavSnapshot();
    }
    local.view = 'post';
    local.postId = postId;
    local.overlay = null;
    rerenderSelf();
  }

  function compressFacebookPhotoFile(doc, file) {
    return new Promise((resolve, reject) => {
      if (!file || typeof FileReader === 'undefined') {
        reject(new Error('当前环境不支持读取手机照片'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取照片失败'));
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        const win = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
        if (!win || typeof win.Image !== 'function' || !doc) {
          const clean = safeFacebookUrl(rawDataUrl);
          if (clean) resolve(clean);
          else reject(new Error('照片体积过大，请换一张小一点的照片'));
          return;
        }
        const img = new win.Image();
        img.onerror = () => reject(new Error('照片解码失败'));
        img.onload = () => {
          try {
            const maxSide = 640;
            const w = img.naturalWidth || img.width || 640;
            const hgt = img.naturalHeight || img.height || 480;
            const scale = Math.min(1, maxSide / Math.max(1, w, hgt));
            const cw = Math.max(1, Math.round(w * scale));
            const ch = Math.max(1, Math.round(hgt * scale));
            const canvas = doc.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              const clean = safeFacebookUrl(rawDataUrl);
              if (clean) resolve(clean);
              else reject(new Error('当前浏览器不支持压缩照片'));
              return;
            }
            ctx.fillStyle = '#18191a';
            ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(img, 0, 0, cw, ch);
            let out = canvas.toDataURL('image/jpeg', 0.78);
            if (out.length > 220000) out = canvas.toDataURL('image/jpeg', 0.58);
            if (out.length > 290000) out = canvas.toDataURL('image/jpeg', 0.44);
            const clean = safeFacebookUrl(out);
            if (!clean) reject(new Error('压缩后照片仍超出大小限制'));
            else resolve(clean);
          } catch (err) {
            const clean = safeFacebookUrl(rawDataUrl);
            if (clean) resolve(clean);
            else reject(err);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function openPhotoPickerSheet() {
    const composer = local.composer;
    const initPhotos = Array.isArray(composer?.photos) && composer.photos.length > 0
      ? composer.photos.slice(0, composer?.storyMode ? 1 : 4)
      : (composer?.photo ? [composer.photo] : []);
    local.overlay = {
      kind: 'mediaSheet',
      draftPhotos: initPhotos,
      draftPhoto: initPhotos[0] || '',
      draftDesc: composer?.photoDesc || '',
      uploading: false,
      error: '',
    };
    rerenderSelf();
  }

  function openComposer({ storyMode = false, openPhotoSheet = false } = {}) {
    if (local.view !== 'composer') {
      local.returnView = local.view;
    }
    local.view = 'composer';
    local.composer = {
      storyMode: Boolean(storyMode),
      draft: '',
      photos: [],
      photo: '',
      photoDesc: '',
      audience: 'public',
      activeExtra: '',
      extras: {
        music: '',
        taggedPeople: '',
        location: '',
        feeling: '',
      },
    };
    local.overlay = openPhotoSheet
      ? { kind: 'mediaSheet', draftPhotos: [], draftPhoto: '', draftDesc: '', uploading: false, error: '' }
      : null;
    rerenderSelf();
  }

  function closeComposer() {
    local.view = local.returnView || 'feed';
    local.composer = null;
    local.overlay = null;
    rerenderSelf();
  }

  function navigateTab(nextView) {
    if (nextView === 'profile') {
      openProfile(lastState?.viewer?.id || 'viewer', { fetchRemote: false, fromTab: true });
      return;
    }
    local.navStack = [];
    local.view = nextView;
    local.overlay = null;
    rerenderSelf();
  }

  function triggerRelation(personId, action, deliveryModeOverride = null) {
    emit('onUpdateFacebookRelation', {
      personId,
      action,
      deliveryMode: deliveryModeOverride || 'local',
    });
  }

  function openLightbox({ image, post = null, story = null, commentId = '', mediaIndex = 0, authorName = '', time = '', caption = '', isStory = false }) {
    if (isStory && story && lastCallbacks && typeof lastCallbacks.onOpenMediaLightbox === 'function') {
      const storyUrl = story.image?.url || image?.url || '';
      const storyCap = caption || story.image?.alt || story.text || 'Facebook 快拍';
      lastCallbacks.onOpenMediaLightbox({
        appId: 'facebook',
        postId: story.id,
        commentId: '',
        isStory: true,
        authorName: authorName || '',
        authorHandle: '',
        time: time || story.time || '',
        isPlayerPost: Boolean(story.author === 'me' || (lastState?.viewer?.id && story.author === lastState.viewer.id)),
        isAltAccount: false,
        mediaIndex: 0,
        totalMediaCount: 1,
        items: [{ mediaIndex: 0, caption: storyCap, url: storyUrl }],
      });
      return;
    }
    if (!isStory && post && lastCallbacks && typeof lastCallbacks.onOpenMediaLightbox === 'function') {
      const items = commentId
        ? [{ mediaIndex: 0, caption: caption || image?.alt || '评论配图', url: image?.url || '' }]
        : (Array.isArray(post.images) && post.images.length > 0
            ? post.images.map((im, i) => ({
                mediaIndex: i,
                caption: im?.alt || `帖子配图 ${i + 1}`,
                url: im?.url || '',
              }))
            : [{ mediaIndex: 0, caption: caption || image?.alt || 'Photo', url: image?.url || '' }]);
      const safeIdx = Math.max(0, Math.min(items.length - 1, Number(mediaIndex) || 0));
      lastCallbacks.onOpenMediaLightbox({
        appId: 'facebook',
        postId: post.id,
        commentId: commentId || '',
        authorName: authorName || '',
        authorHandle: '',
        time: time || post.time || '',
        isPlayerPost: Boolean(post.author === 'me'),
        isAltAccount: false,
        mediaIndex: safeIdx,
        totalMediaCount: items.length,
        items,
      });
      return;
    }
    local.overlay = {
      kind: 'lightbox',
      image: image || { url: '', alt: caption || 'Photo' },
      authorName,
      time,
      caption,
      isStory,
    };
    rerenderSelf();
  }

  function openCacheEditor({ ownProfile = false, category = 'profiles' } = {}) {
    const state = lastState;
    if (!state) return;
    if (ownProfile) {
      const ownItem = getFacebookCacheRecords(state, 'profiles').find((r) => r.own);
      local.overlay = {
        kind: 'cacheEditor',
        ownProfile: true,
        category: 'profiles',
        selectedKey: ownItem ? ownItem.key : state.viewer.id,
        error: '',
      };
    } else {
      local.overlay = {
        kind: 'cacheEditor',
        ownProfile: false,
        category,
        selectedKey: '',
        error: '',
      };
    }
    rerenderSelf();
  }

  /* ------------------------------------------------------------------------ *
   * Shared Post / Comment Builders
   * ------------------------------------------------------------------------ */

  function isVisible(state, post) {
    return Boolean(post) && !local.hiddenPosts.has(post.id) && isFacebookPostVisible(state, post);
  }

  function buildPostAuthorCluster(doc, state, post, { inNavbar = false } = {}) {
    const owner = resolvePerson(state, post.author || post.authorId || post.authorName, {
      name: post.authorName || '',
      avatar: post.authorAvatar || '',
      bio: post.authorBio || '',
      location: post.location || '',
    });
    const hasStory = Array.isArray(state.stories) && state.stories.some(
      (s) => s && resolvePerson(state, s.author).id === owner.id
    );

    const avatarBtn = buildButton(
      doc,
      `st-cp-fb-avatar-btn${(inNavbar || hasStory) ? ' has-story-ring' : ''}`,
      `${owner.name}'s profile`,
      (e) => {
        e.stopPropagation();
        openProfile(owner.id, { fetchRemote: false });
      }
    );
    avatarBtn.dataset.fbStatic = 'true';
    avatarBtn.appendChild(buildAvatar(doc, owner, inNavbar ? 36 : 38));

    const block = makeEl(doc, 'div', 'st-cp-fb-author-block');
    const headline = makeEl(doc, 'div', 'st-cp-fb-author-headline');
    const authorBtn = makeEl(doc, 'button', 'st-cp-fb-author', owner.name);
    authorBtn.type = 'button';
    authorBtn.dataset.fbStatic = 'true';
    authorBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openProfile(owner.id, { fetchRemote: false });
    });
    headline.appendChild(authorBtn);

    if (post.feeling) {
      headline.appendChild(makeEl(doc, 'span', 'st-cp-fb-headline-sep', ` is feeling ${post.feeling}`));
    }
    if (post.taggedPeople) {
      headline.appendChild(
        makeEl(doc, 'span', 'st-cp-fb-headline-sep', post.feeling ? ' with ' : ' is with ')
      );
      headline.appendChild(makeEl(doc, 'span', 'st-cp-fb-headline-entity', post.taggedPeople));
    }
    if (post.location) {
      headline.appendChild(
        makeEl(
          doc,
          'span',
          'st-cp-fb-headline-sep',
          post.feeling || post.taggedPeople ? ' at ' : ' is at '
        )
      );
      headline.appendChild(makeEl(doc, 'span', 'st-cp-fb-headline-entity', `${post.location}.`));
    }

    if (owner.id !== state.viewer.id && owner.friend !== 'friends') {
      const dot = makeEl(doc, 'span', 'st-cp-fb-headline-sep', ' · ');
      dot.setAttribute('aria-hidden', 'true');
      headline.appendChild(dot);

      const followBtn = makeEl(
        doc,
        'button',
        'st-cp-fb-follow',
        owner.following ? 'Following' : 'Follow'
      );
      followBtn.type = 'button';
      followBtn.dataset.fbStatic = 'true';
      followBtn.setAttribute('aria-label', owner.following ? 'Unfollow' : 'Follow');
      followBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerRelation(owner.id, owner.following ? 'unfollow' : 'follow');
      });
      headline.appendChild(followBtn);
    }
    block.appendChild(headline);

    const meta = makeEl(doc, 'div', 'st-cp-fb-meta');
    meta.appendChild(makeEl(doc, 'span', 'st-cp-fb-meta-time', post.time));
    const audienceDot = makeEl(doc, 'span', 'st-cp-fb-meta-dot', '·');
    audienceDot.setAttribute('aria-hidden', 'true');
    meta.appendChild(audienceDot);
    meta.appendChild(
      post.audience === 'friends'
        ? createSvgIcon(doc, 'friends', 12, 1.9)
        : createSvgIcon(doc, 'globeFilled', 12, 0)
    );

    if (post.music) {
      const musicDot = makeEl(doc, 'span', 'st-cp-fb-meta-dot', '·');
      musicDot.setAttribute('aria-hidden', 'true');
      meta.appendChild(musicDot);

      const musicWrap = makeEl(doc, 'span', 'st-cp-fb-meta-music');
      musicWrap.appendChild(createSvgIcon(doc, 'music', 11, 2));
      musicWrap.appendChild(makeEl(doc, 'span', 'st-cp-fb-meta-music-text', post.music));
      meta.appendChild(musicWrap);
    }
    block.appendChild(meta);

    return { avatarBtn, block };
  }

  function buildDetailNavbar(doc, state, post, isGenerating = false) {
    const navbar = makeEl(doc, 'header', 'st-cp-fb-detail-navbar');

    const backBtn = buildButton(
      doc,
      'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost st-cp-fb-detail-back',
      '返回上一页',
      (e) => {
        e.stopPropagation();
        navigateBackOrHome();
      },
      'back',
      22,
      1.85
    );
    backBtn.dataset.fbStatic = 'true';
    navbar.appendChild(backBtn);

    const { avatarBtn, block } = buildPostAuthorCluster(doc, state, post, { inNavbar: true });
    navbar.appendChild(avatarBtn);
    navbar.appendChild(block);

    const actions = makeEl(doc, 'div', 'st-cp-fb-detail-nav-actions');
    const refreshPostBtn = buildButton(
      doc,
      `st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost st-cp-fb-iconbtn--refresh${isGenerating ? ' is-spinning' : ''}`,
      '刷新帖子评论',
      (e) => {
        e.stopPropagation();
        emit('onRefreshFacebook', {
          kind: 'post',
          target: post.id,
          postId: post.id,
          deliveryMode: 'silent_refresh',
        });
      },
      'refresh',
      16,
      1.95
    );
    refreshPostBtn.disabled = isGenerating;
    refreshPostBtn.dataset.fbStatic = 'true';
    actions.appendChild(refreshPostBtn);

    const delNavBtn = buildButton(
      doc,
      'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost st-cp-fb-post-del',
      '删除这条动态',
      (e) => {
        e.stopPropagation();
        if (local.view === 'post' && local.postId === post.id) {
          local.view = 'feed';
          local.postId = '';
        }
        emit('onDeleteFacebookPost', { postId: post.id });
      },
      'trash',
      16.5,
      1.85
    );
    delNavBtn.dataset.fbStatic = 'true';
    actions.appendChild(delNavBtn);

    const moreBtn = buildButton(
      doc,
      'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost',
      'Post options',
      (e) => {
        e.stopPropagation();
        local.overlay = { kind: 'postOptions', postId: post.id };
        rerenderSelf();
      },
      'more',
      19
    );
    moreBtn.dataset.fbStatic = 'true';
    actions.appendChild(moreBtn);

    navbar.appendChild(actions);
    return navbar;
  }

  function buildPostHeader(doc, state, post) {
    const header = makeEl(doc, 'header', 'st-cp-fb-post-header');
    const { avatarBtn, block } = buildPostAuthorCluster(doc, state, post, { inNavbar: false });
    header.appendChild(avatarBtn);
    header.appendChild(block);

    const delBtn = buildButton(
      doc,
      'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost st-cp-fb-post-del',
      '删除这条动态',
      (e) => {
        e.stopPropagation();
        if (local.view === 'post' && local.postId === post.id) {
          local.view = 'feed';
          local.postId = '';
        }
        emit('onDeleteFacebookPost', { postId: post.id });
      },
      'trash',
      16,
      1.85
    );
    delBtn.dataset.fbStatic = 'true';
    header.appendChild(delBtn);

    const moreBtn = buildButton(
      doc,
      'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost st-cp-fb-post-more',
      'Post options',
      (e) => {
        e.stopPropagation();
        local.overlay = { kind: 'postOptions', postId: post.id };
        rerenderSelf();
      },
      'more',
      18
    );
    moreBtn.dataset.fbStatic = 'true';
    header.appendChild(moreBtn);

    return header;
  }

  function isShowingFacebookTranslation(translationKey = '') {
    const preferZh = local.defaultLang === 'zh';
    if (!translationKey) return preferZh;
    return preferZh
      ? !local.translatedKeys.has(translationKey)
      : local.translatedKeys.has(translationKey);
  }

  function resolveFacebookDisplayText(rawText, translationKey = '', fallback = '') {
    const parts = splitFacebookTranslation(rawText);
    if (!parts.hasTranslation) return parts.original || fallback;
    return (
      (isShowingFacebookTranslation(translationKey) ? parts.translation : parts.original) ||
      parts.original ||
      fallback
    );
  }

  function buildSyncedFacebookAltNode(doc, rawAlt, translationKey, className, fallback = 'Post photo') {
    const parts = splitFacebookTranslation(rawAlt);
    if (!parts.hasTranslation) {
      return makeEl(doc, 'span', className, parts.original || fallback);
    }
    const showTr = isShowingFacebookTranslation(translationKey);
    const wrap = makeEl(doc, 'span', className);
    wrap.dataset.fbSyncKey = translationKey;
    const origSpan = makeEl(doc, 'span', 'st-cp-fb-alt-orig', parts.original);
    origSpan.hidden = showTr;
    const trSpan = makeEl(doc, 'span', 'st-cp-fb-alt-tr', parts.translation);
    trSpan.hidden = !showTr;
    wrap.appendChild(origSpan);
    wrap.appendChild(trSpan);
    return wrap;
  }

  function syncFacebookAltNodesForKey(translationKey, showTr) {
    if (!translationKey || !rootEl || typeof rootEl.querySelectorAll !== 'function') return;
    const nodes = rootEl.querySelectorAll('[data-fb-sync-key]');
    for (const node of nodes) {
      if (node.dataset.fbSyncKey !== translationKey) continue;
      const origEl = node.querySelector('.st-cp-fb-alt-orig');
      const trEl = node.querySelector('.st-cp-fb-alt-tr');
      if (origEl) origEl.hidden = showTr;
      if (trEl) trEl.hidden = !showTr;
    }
  }

  function buildPostText(doc, post) {
    const translationKey = `post:${post.id}`;
    return buildTranslatableText(
      doc,
      post.text,
      'st-cp-fb-post-text',
      'div',
      translationKey
    );
  }

  function buildPostImages(doc, state, post) {
    if (!Array.isArray(post.images) || post.images.length === 0) return null;
    const owner = resolvePerson(state, post.author);
    const grid = makeEl(
      doc,
      'div',
      `st-cp-fb-images${post.images.length === 1 ? ' st-cp-fb-single' : ''}`
    );

    const translationKey = `post:${post.id}`;
    post.images.slice(0, 4).forEach((image, index) => {
      const displayAlt = resolveFacebookDisplayText(image.alt, translationKey, 'Post photo');
      const imgBtn = buildButton(
        doc,
        'st-cp-fb-image-button',
        `Open photo ${index + 1} of ${post.images.length}: ${displayAlt}`,
        (e) => {
          e.stopPropagation();
          openLightbox({
            image,
            post,
            mediaIndex: index,
            authorName: owner.name,
            time: post.time,
            caption: image.alt || '',
            isStory: false,
          });
        }
      );
      imgBtn.dataset.fbStatic = 'true';

      const appendFallback = () => {
        imgBtn.classList.add('is-scene-card');
        imgBtn.dataset.sceneTone = String(hashText(image.alt || `${post.id}:${index}`) % 5);
        if (index === 3 && post.images.length > 4) return;
        const fallback = makeEl(doc, 'span', 'st-cp-fb-image-fallback');
        const topRow = makeEl(doc, 'span', 'st-cp-fb-scene-top');
        const badge = makeEl(doc, 'span', 'st-cp-fb-scene-badge');
        badge.appendChild(createSvgIcon(doc, 'camera', 12, 1.9));
        badge.appendChild(
          makeEl(
            doc,
            'span',
            '',
            post.images.length > 1 ? `Photo ${index + 1}/${post.images.length}` : 'Photo'
          )
        );
        topRow.appendChild(badge);
        fallback.appendChild(topRow);
        fallback.appendChild(
          buildSyncedFacebookAltNode(doc, image.alt, translationKey, 'st-cp-fb-scene-caption', 'Post photo')
        );
        imgBtn.appendChild(fallback);
      };

      if (image.url) {
        const photo = doc.createElement('img');
        photo.src = image.url;
        photo.alt = displayAlt;
        photo.loading = 'lazy';
        photo.referrerPolicy = 'no-referrer';
        photo.addEventListener('error', () => {
          if (typeof photo.remove === 'function') photo.remove();
          appendFallback();
        });
        imgBtn.appendChild(photo);
      } else {
        appendFallback();
      }

      if (index === 3 && post.images.length > 4) {
        imgBtn.appendChild(makeEl(doc, 'span', 'st-cp-fb-more-images', `+${post.images.length - 4}`));
      }
      grid.appendChild(imgBtn);
    });

    return grid;
  }

  function buildEngagementBar(doc, post, detail = false) {
    const wrap = makeEl(doc, 'div', `st-cp-fb-engagement-wrap${detail ? ' is-detail' : ''}`);
    const totalComments = countPostComments(post);
    const totalShares = Number(post.shares) || 0;
    const displayLikes = Math.max(Number(post.likes) || 0, post.reaction ? 1 : 0);

    const bar = makeEl(doc, 'div', 'st-cp-fb-engagement');
    const isCustomReaction = Boolean(post.reaction && post.reaction !== 'like');
    const isWarmReaction = Boolean(
      post.reaction && ['love', 'care', 'angry', 'haha', 'wow', 'sad'].includes(post.reaction)
    );

    const likeBtn = buildButton(
      doc,
      `st-cp-fb-engagement-button${post.reaction ? ' st-cp-fb-active' : ''}${isWarmReaction ? ' is-warm' : ''}`,
      `${post.reaction ? 'Remove reaction' : 'Like'}, ${formatCount(displayLikes)} likes`,
      (e) => {
        e.stopPropagation();
        emit('onReactFacebook', {
          postId: post.id,
          commentId: null,
          reaction: post.reaction ? null : 'like',
        });
      },
      isCustomReaction ? null : (post.reaction === 'like' ? 'thumbFilled' : 'like'),
      19,
      1.75
    );
    likeBtn.dataset.fbStatic = 'true';
    likeBtn.setAttribute('aria-pressed', String(Boolean(post.reaction)));
    if (isCustomReaction) {
      likeBtn.appendChild(
        makeEl(doc, 'span', 'st-cp-fb-reaction-emoji', REACTION_EMOJI[post.reaction] || '👍')
      );
    }
    if (displayLikes > 0) {
      likeBtn.appendChild(makeEl(doc, 'span', 'st-cp-fb-engagement-num', formatCount(displayLikes)));
    }

    const commentBtn = buildButton(
      doc,
      'st-cp-fb-engagement-button',
      `Comment, ${formatCount(totalComments)} comments`,
      (e) => {
        e.stopPropagation();
        if (detail) {
          const input =
            rootEl && typeof rootEl.querySelector === 'function'
              ? rootEl.querySelector('[data-fb-focus="comment-input"]')
              : null;
          if (input && typeof input.focus === 'function') input.focus();
        } else {
          openPostDetail(post.id);
        }
      },
      'commentBubble',
      19,
      1.75
    );
    commentBtn.dataset.fbStatic = 'true';
    if (totalComments > 0) {
      commentBtn.appendChild(makeEl(doc, 'span', 'st-cp-fb-engagement-num', formatCount(totalComments)));
    }

    const formatFacebookPostFullShareText = (targetPost) => {
      const lines = [];
      const metaBits = [
        targetPost.feeling ? `状态：${targetPost.feeling}` : '',
        targetPost.people ? `与 ${targetPost.people}` : '',
        targetPost.location ? `在 ${targetPost.location}` : '',
        targetPost.music ? `🎵 ${targetPost.music}` : '',
      ].filter(Boolean);
      if (metaBits.length > 0) {
        lines.push(`[${metaBits.join(' · ')}]`);
      }
      const origText = splitFacebookTranslation(targetPost.text).original.trim();
      if (origText) lines.push(origText);
      if (Array.isArray(targetPost.images) && targetPost.images.length > 0) {
        lines.push(
          `[配图：${targetPost.images.map((img, i) => {
            const ap = splitFacebookTranslation(img?.alt || '');
            return ap.original || ap.translation || `照片${i + 1}`;
          }).join('；')}]`
        );
      }
      const commentLines = [];
      const walkComments = (list, depth = 0, parentAuthor = '') => {
        for (const c of Array.isArray(list) ? list : []) {
          if (!c) continue;
          const cOwner = lastState
            ? resolvePerson(lastState, c.author || c.authorId || c.authorName, { name: c.authorName || '' })
            : { name: c.authorName || c.author || '好友' };
          const cBody = splitFacebookTranslation(c.text).original.trim();
          if (cBody) {
            const prefix = depth > 0 ? `${'  '.repeat(Math.min(depth, 3))}↳ ` : '• ';
            const replyHint = depth > 0 && parentAuthor && parentAuthor !== cOwner.name
              ? ` 回复 ${parentAuthor}`
              : '';
            commentLines.push(`${prefix}${cOwner.name}${replyHint}：${cBody}`);
          }
          if (Array.isArray(c.replies) && c.replies.length > 0) {
            walkComments(c.replies, depth + 1, cOwner.name);
          }
        }
      };
      walkComments(targetPost.comments, 0, '');
      if (commentLines.length > 0) {
        lines.push('');
        lines.push(`【评论区 (${commentLines.length})】`);
        lines.push(...commentLines);
      }
      return lines.join('\n').trim() || '分享了一条 Facebook 动态';
    };

    const shareBtn = buildButton(
      doc,
      'st-cp-fb-engagement-button',
      `Share, ${formatCount(totalShares)} shares`,
      (e) => {
        e.stopPropagation();
        emit('onReactFacebook', { postId: post.id, commentId: null, reaction: 'share' });
        const owner = lastState ? resolvePerson(lastState, post.author) : null;
        const opened = emit('onOpenShareToIMessage', {
          appId: 'facebook',
          appLabel: 'Facebook',
          itemId: post.id,
          author: owner?.name || post.author || 'Facebook',
          snippet: formatFacebookPostFullShareText(post),
        });
        if (!opened) {
          toast('已转发动态', 'info');
        }
      },
      'shareForward',
      19,
      1.75
    );
    shareBtn.dataset.fbStatic = 'true';
    if (totalShares > 0) {
      shareBtn.appendChild(makeEl(doc, 'span', 'st-cp-fb-engagement-num', formatCount(totalShares)));
    }

    const isSaved = local.savedPosts.has(post.id);
    const saveBtn = buildButton(
      doc,
      `st-cp-fb-engagement-button st-cp-fb-engagement-save${isSaved ? ' st-cp-fb-active' : ''}`,
      isSaved ? 'Remove bookmark' : 'Bookmark post',
      (e) => {
        e.stopPropagation();
        if (isSaved) local.savedPosts.delete(post.id);
        else local.savedPosts.add(post.id);
        rerenderSelf();
      },
      isSaved ? 'bookmarkFilled' : 'bookmark',
      18,
      1.75
    );
    saveBtn.dataset.fbStatic = 'true';

    bar.appendChild(likeBtn);
    bar.appendChild(commentBtn);
    bar.appendChild(shareBtn);
    bar.appendChild(saveBtn);

    if (displayLikes > 0) {
      const summary = makeEl(doc, 'div', 'st-cp-fb-reaction-summary');
      summary.setAttribute('aria-label', `${formatCount(displayLikes)} reactions`);
      const stack = makeEl(doc, 'span', 'st-cp-fb-reaction-stack');

      const miniLike = makeEl(doc, 'span', 'st-cp-fb-reaction-mini');
      miniLike.appendChild(createSvgIcon(doc, 'thumbFilled', 10.5, 0));
      stack.appendChild(miniLike);

      if (displayLikes > 1 || post.reaction === 'love') {
        const miniLove = makeEl(doc, 'span', 'st-cp-fb-reaction-mini st-cp-fb-love');
        miniLove.appendChild(createSvgIcon(doc, 'heartFilled', 10.5, 0));
        stack.appendChild(miniLove);
      }

      if (post.reaction && post.reaction !== 'like' && post.reaction !== 'love') {
        stack.appendChild(
          makeEl(
            doc,
            'span',
            'st-cp-fb-reaction-mini st-cp-fb-custom-mini',
            REACTION_EMOJI[post.reaction] || '👍'
          )
        );
      }
      summary.appendChild(stack);
      bar.appendChild(summary);
    }

    wrap.appendChild(bar);
    return wrap;
  }

  function buildCommentNode(doc, state, post, comment, isReply = false, parentAuthorName = '') {
    const owner = resolvePerson(state, comment.author || comment.authorId || comment.authorName, {
      name: comment.authorName || '',
      avatar: comment.authorAvatar || '',
    });
    const hasReplies = Array.isArray(comment.replies) && comment.replies.length > 0;
    const row = makeEl(
      doc,
      'article',
      `st-cp-fb-comment${isReply ? ' st-cp-fb-reply' : ''}${hasReplies ? ' has-replies' : ''}`
    );
    row.dataset.commentId = comment.id;
    if (isReply) {
      const branch = makeEl(doc, 'span', 'st-cp-fb-thread-branch');
      branch.setAttribute('aria-hidden', 'true');
      row.appendChild(branch);
    }

    const avBtn = buildButton(
      doc,
      'st-cp-fb-avatar-btn st-cp-fb-comment-avatar',
      `${owner.name}'s profile`,
      () => openProfile(owner.id, { fetchRemote: false })
    );
    avBtn.appendChild(buildAvatar(doc, owner, isReply ? 24 : 36));
    row.appendChild(avBtn);

    const main = makeEl(doc, 'div', 'st-cp-fb-comment-main');
    const bubble = makeEl(doc, 'div', 'st-cp-fb-comment-bubble');
    const title = makeEl(doc, 'div', 'st-cp-fb-comment-title');
    const commentNameEl = makeEl(doc, 'span', 'st-cp-fb-comment-name', owner.name);
    commentNameEl.setAttribute('role', 'button');
    commentNameEl.tabIndex = 0;
    commentNameEl.style.cursor = 'pointer';
    commentNameEl.dataset.fbStatic = 'true';
    commentNameEl.addEventListener('click', (e) => {
      e.stopPropagation();
      openProfile(owner.id, { fetchRemote: false });
    });
    commentNameEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        openProfile(owner.id, { fetchRemote: false });
      }
    });
    title.appendChild(commentNameEl);
    title.appendChild(makeEl(doc, 'span', 'st-cp-fb-comment-time', `· ${comment.time}`));

    if (comment.author === post.author) {
      const badge = makeEl(doc, 'span', 'st-cp-fb-comment-badge st-cp-fb-author-badge');
      badge.appendChild(createSvgIcon(doc, 'like', 11, 2.1));
      badge.appendChild(makeEl(doc, 'span', '', 'Author'));
      title.appendChild(makeEl(doc, 'span', '', '·'));
      title.appendChild(badge);
    } else if (comment.badge) {
      title.appendChild(makeEl(doc, 'span', 'st-cp-fb-comment-badge', `· ${comment.badge}`));
    }
    bubble.appendChild(title);

    const showingOriginal = local.showOriginalComments.has(comment.id);
    const rawBody = showingOriginal && comment.originalText ? comment.originalText : comment.text;
    const bodyEl = buildTranslatableText(
      doc,
      rawBody,
      'st-cp-fb-comment-text',
      'div',
      `comment:${post.id}:${comment.id}`
    );

    if (isReply && parentAuthorName && parentAuthorName !== owner.name) {
      const mentionOrig = makeEl(doc, 'span', 'st-cp-fb-mention', `${parentAuthorName} `);
      const origSpan = bodyEl.children[0];
      if (origSpan && typeof origSpan.prepend === 'function') {
        origSpan.prepend(mentionOrig);
      } else if (origSpan) {
        origSpan.textContent = `${parentAuthorName} ${origSpan.textContent}`;
      }
      const trSpan = bodyEl.children[1];
      if (trSpan && trSpan.classList && trSpan.classList.contains('st-cp-fb-text-translation')) {
        const mentionTr = makeEl(doc, 'span', 'st-cp-fb-mention', `${parentAuthorName} `);
        if (typeof trSpan.prepend === 'function') {
          trSpan.prepend(mentionTr);
        } else {
          trSpan.textContent = `${parentAuthorName} ${trSpan.textContent}`;
        }
      }
    }
    bubble.appendChild(bodyEl);
    main.appendChild(bubble);

    if (comment.originalText && comment.originalText !== comment.text) {
      const origBtn = makeEl(
        doc,
        'button',
        'st-cp-fb-original-button',
        showingOriginal ? 'Hide Original' : 'See Original'
      );
      origBtn.type = 'button';
      origBtn.addEventListener('click', () => {
        if (showingOriginal) local.showOriginalComments.delete(comment.id);
        else local.showOriginalComments.add(comment.id);
        rerenderSelf();
      });
      main.appendChild(origBtn);
    }

    if (comment.image) {
      const img = doc.createElement('img');
      img.src = comment.image;
      img.alt = 'Comment photo';
      img.className = 'st-cp-fb-comment-image';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        if (typeof img.remove === 'function') img.remove();
      });
      main.appendChild(img);
    }

    const actions = makeEl(doc, 'div', 'st-cp-fb-comment-actions');
    const replyBtn = makeEl(doc, 'button', 'st-cp-fb-comment-action', 'Reply');
    replyBtn.type = 'button';
    replyBtn.setAttribute('aria-label', `Reply to ${owner.name}`);
    replyBtn.addEventListener('click', () => {
      local.commentReplyTo.set(post.id, comment.id);
      rerenderSelf();
      const input = rootEl && typeof rootEl.querySelector === 'function'
        ? rootEl.querySelector('[data-fb-focus="comment-input"]')
        : null;
      if (input && typeof input.focus === 'function') input.focus();
    });
    actions.appendChild(replyBtn);

    const delCommentBtn = makeEl(
      doc,
      'button',
      'st-cp-fb-comment-action st-cp-fb-comment-action--danger',
      'Delete'
    );
    delCommentBtn.type = 'button';
    delCommentBtn.title = '删除这条评论';
    delCommentBtn.setAttribute('aria-label', `Delete ${owner.name}'s comment`);
    delCommentBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (local.commentReplyTo.get(post.id) === comment.id) {
        local.commentReplyTo.delete(post.id);
      }
      emit('onDeleteFacebookComment', {
        postId: post.id,
        commentId: comment.id,
      });
    });
    actions.appendChild(delCommentBtn);

    if (comment.likes > 0 || comment.reaction === 'like') {
      const displayCommentLikes = Math.max(Number(comment.likes) || 0, comment.reaction === 'like' ? 1 : 0);
      const score = makeEl(doc, 'span', 'st-cp-fb-comment-score');
      const mini = makeEl(doc, 'span', 'st-cp-fb-reaction-mini');
      mini.appendChild(createSvgIcon(doc, 'thumbFilled', 10, 0));
      score.appendChild(mini);
      score.appendChild(makeEl(doc, 'span', '', formatCount(displayCommentLikes)));
      actions.appendChild(score);
    }

    const votes = makeEl(doc, 'div', 'st-cp-fb-comment-votes');
    const likeVote = buildButton(
      doc,
      `st-cp-fb-comment-vote${comment.reaction === 'like' ? ' st-cp-fb-active' : ''}`,
      `Like ${owner.name}'s comment`,
      () => {
        emit('onReactFacebook', {
          postId: post.id,
          commentId: comment.id,
          reaction: comment.reaction === 'like' ? null : 'like',
        });
      },
      'like',
      17
    );
    likeVote.setAttribute('aria-pressed', String(comment.reaction === 'like'));

    const dislikeVote = buildButton(
      doc,
      `st-cp-fb-comment-vote${comment.reaction === 'dislike' ? ' st-cp-fb-active' : ''}`,
      `Dislike ${owner.name}'s comment`,
      () => {
        emit('onReactFacebook', {
          postId: post.id,
          commentId: comment.id,
          reaction: comment.reaction === 'dislike' ? null : 'dislike',
        });
      },
      'dislike',
      17
    );
    dislikeVote.setAttribute('aria-pressed', String(comment.reaction === 'dislike'));

    votes.appendChild(likeVote);
    votes.appendChild(dislikeVote);
    actions.appendChild(votes);
    main.appendChild(actions);

    if (hasReplies) {
      row.classList.add('is-replies-open');
      const repliesBox = makeEl(doc, 'div', 'st-cp-fb-replies');
      for (const replyComment of comment.replies) {
        repliesBox.appendChild(buildCommentNode(doc, state, post, replyComment, true, owner.name));
      }
      main.appendChild(repliesBox);
    }

    row.appendChild(main);
    return row;
  }

  function buildPostCard(doc, state, post, detail = false) {
    const article = makeEl(doc, 'article', detail ? 'st-cp-fb-detail-post' : 'st-cp-fb-card');
    article.dataset.postId = post.id;

    if (!detail) {
      article.classList.add('st-cp-fb-post-openable');
      article.addEventListener('click', (e) => {
        if (
          e.target &&
          typeof e.target.closest === 'function' &&
          e.target.closest('button,a,input,textarea,select,[data-fb-static]')
        ) {
          return;
        }
        openPostDetail(post.id);
      });
    }

    if (!detail) {
      article.appendChild(buildPostHeader(doc, state, post));
    }

    if (post.text) {
      article.appendChild(buildPostText(doc, post));
    }

    const images = buildPostImages(doc, state, post);
    if (images) article.appendChild(images);

    article.appendChild(buildEngagementBar(doc, post, detail));

    if (detail) {
      const commentsSection = makeEl(doc, 'section', 'st-cp-fb-comments');
      commentsSection.setAttribute('aria-label', 'Comments');

      const sortLabel =
        local.commentSort === 'newest'
          ? 'Newest'
          : local.commentSort === 'all'
            ? 'All comments'
            : 'Most relevant';
      const sortBtn = makeEl(doc, 'button', 'st-cp-fb-comment-sort');
      sortBtn.type = 'button';
      sortBtn.setAttribute('aria-label', 'Change comment order');
      sortBtn.appendChild(makeEl(doc, 'span', '', sortLabel));
      sortBtn.appendChild(createSvgIcon(doc, 'chevron', 15, 2));
      sortBtn.addEventListener('click', () => {
        const orders = ['relevant', 'newest', 'all'];
        local.commentSort = orders[(orders.indexOf(local.commentSort) + 1) % orders.length];
        rerenderSelf();
      });
      commentsSection.appendChild(sortBtn);

      const list = [...(post.comments || [])];
      if (local.commentSort === 'newest') {
        list.reverse();
      } else if (local.commentSort === 'relevant') {
        list.sort(
          (a, b) =>
            Number(b.author === post.author) - Number(a.author === post.author) ||
            (b.likes || 0) - (a.likes || 0)
        );
      }

      if (list.length === 0) {
        commentsSection.appendChild(
          makeEl(doc, 'div', 'st-cp-fb-empty', 'No comments yet. Start the conversation.')
        );
      } else {
        for (const comment of list) {
          commentsSection.appendChild(buildCommentNode(doc, state, post, comment, false, ''));
        }
      }
      article.appendChild(commentsSection);
    }

    return article;
  }

  /* ------------------------------------------------------------------------ *
   * Top Brandbar & Bottom 5 Tabs
   * ------------------------------------------------------------------------ */

  function buildGlobalHeader(doc, state, isGenerating) {
    const header = makeEl(doc, 'header', 'st-cp-fb-top');
    const bar = makeEl(doc, 'div', 'st-cp-fb-brandbar');

    const isSubPage = local.navStack.length > 0;
    const homeBtn = buildButton(
      doc,
      'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost',
      isSubPage ? '返回上一页' : '返回桌面',
      () => navigateBackOrHome(),
      'back',
      19,
      2.1
    );
    homeBtn.style.width = '34px';
    homeBtn.style.height = '34px';
    bar.appendChild(homeBtn);

    if (local.view === 'friends') {
      bar.appendChild(makeEl(doc, 'h1', 'st-cp-fb-header-title', 'Friends'));
    } else if (local.view === 'notifications') {
      bar.appendChild(makeEl(doc, 'h1', 'st-cp-fb-header-title', 'Notifications'));
    } else if (local.view === 'profile') {
      const owner = resolvePerson(state, local.profileId || state.viewer.id);
      bar.appendChild(makeEl(doc, 'h1', 'st-cp-fb-header-title', owner.name));
    } else {
      bar.appendChild(makeEl(doc, 'div', 'st-cp-fb-brand', 'facebook'));
    }

    bar.appendChild(makeEl(doc, 'div', 'st-cp-fb-spacer'));

    const createBtn = buildButton(
      doc,
      'st-cp-fb-iconbtn',
      'Create a post',
      () => openComposer({ storyMode: false }),
      'plus',
      16
    );
    bar.appendChild(createBtn);

    const searchBtn = buildButton(
      doc,
      `st-cp-fb-iconbtn${local.searchOpen ? ' is-active' : ''}`,
      local.searchOpen ? 'Close search' : 'Search Facebook',
      () => {
        local.searchOpen = !local.searchOpen;
        if (!local.searchOpen) local.searchQuery = '';
        rerenderSelf();
      },
      local.searchOpen ? 'close' : 'search',
      15
    );
    bar.appendChild(searchBtn);

    const refreshBtn = buildButton(
      doc,
      `st-cp-fb-iconbtn st-cp-fb-iconbtn--refresh${isGenerating ? ' is-spinning' : ''}`,
      '刷新 Facebook',
      () => {
        if (
          local.view === 'profile' &&
          resolvePerson(state, local.profileId || state.viewer.id).id !== state.viewer.id
        ) {
          const owner = resolvePerson(state, local.profileId);
          emit('onRefreshFacebook', {
            kind: 'profile',
            target: owner.name.replace(/[\r\n]/g, ' '),
            personId: owner.id,
            deliveryMode: 'silent_refresh',
          });
        } else {
          const payload = {
            kind: 'refresh',
            target: '',
            personId: '',
            postId: '',
            deliveryMode: 'silent_refresh',
          };
          if (local.view === 'feed' && local.feedScope === 'friends') {
            payload.feedScope = 'friends';
          }
          const sq = local.searchOpen ? local.searchQuery.trim() : '';
          if (sq) {
            payload.searchQuery = sq;
          }
          emit('onRefreshFacebook', payload);
        }
      },
      'refresh',
      18,
      2
    );
    refreshBtn.disabled = isGenerating;
    bar.appendChild(refreshBtn);

    const closeBtn = buildButton(
      doc,
      'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost',
      '收起手机',
      () => emit('onToggleOpen', false),
      'close',
      17,
      2.1
    );
    closeBtn.style.width = '34px';
    closeBtn.style.height = '34px';
    bar.appendChild(closeBtn);

    header.appendChild(bar);

    if (local.searchOpen) {
      const searchBar = makeEl(doc, 'div', 'st-cp-fb-searchbar');
      const pill = makeEl(doc, 'div', 'st-cp-fb-search-pill');
      pill.appendChild(createSvgIcon(doc, 'search', 15, 1.9));
      const input = makeEl(doc, 'input', 'st-cp-fb-search');
      input.type = 'search';
      input.placeholder = 'Search Facebook';
      input.setAttribute('aria-label', 'Search posts and people');
      input.setAttribute('data-fb-focus', 'search-input');
      input.value = local.searchQuery;
      input.addEventListener('input', (e) => {
        local.searchQuery = input.value;
        if (e && e.isComposing) return;
        rerenderSelf();
      });
      input.addEventListener('compositionend', () => {
        local.searchQuery = input.value;
        rerenderSelf();
      });
      pill.appendChild(input);
      searchBar.appendChild(pill);
      header.appendChild(searchBar);
    }

    return header;
  }

  function buildGlobalTabs(doc, state) {
    const nav = makeEl(doc, 'nav', 'st-cp-fb-tabbar');
    nav.setAttribute('aria-label', 'Facebook navigation');

    const unread = state.notifications.filter((n) => !n.read).length;
    const tabs = [
      ['feed', 'Home', 'home', 0],
      ['reels', 'Reels', 'reels', 0],
      ['friends', 'Friends', 'friends', state.people.filter((p) => p.friend === 'incoming').length],
      ['notifications', 'Notifications', 'bell', unread],
      ['profile', 'Profile', null, 0],
    ];

    const viewingOwnProfile =
      local.view === 'profile' &&
      resolvePerson(state, local.profileId || state.viewer.id).id === state.viewer.id;

    for (const [view, label, iconName, badge] of tabs) {
      const active = view === 'profile' ? viewingOwnProfile : local.view === view;
      const btn = buildButton(
        doc,
        `st-cp-fb-tab${active ? ' st-cp-fb-active' : ''}`,
        label,
        () => navigateTab(view),
        iconName,
        20
      );
      btn.setAttribute('aria-current', active ? 'page' : 'false');
      if (view === 'profile') {
        const avWrap = makeEl(doc, 'span', 'st-cp-fb-tab-profile-avatar');
        avWrap.appendChild(buildAvatar(doc, state.viewer, 22));
        btn.appendChild(avWrap);
      }
      btn.appendChild(makeEl(doc, 'span', 'st-cp-fb-tab-label', label));
      if (badge > 0) {
        btn.appendChild(makeEl(doc, 'span', 'st-cp-fb-badge', badge > 99 ? '99+' : String(badge)));
      }
      nav.appendChild(btn);
    }
    return nav;
  }

  /* ------------------------------------------------------------------------ *
   * View Renderers: Feed, Reels, Friends, Notifications, Profile, Post, Composer
   * ------------------------------------------------------------------------ */

  function appendStatusBanners(doc, container, state, isGenerating) {
    if (isGenerating) {
      const loading = makeEl(doc, 'div', 'st-cp-fb-banner st-cp-fb-banner--loading');
      loading.appendChild(makeEl(doc, 'span', 'st-cp-fb-spinner'));
      loading.appendChild(makeEl(doc, 'span', '', 'Updating Facebook…'));
      container.appendChild(loading);
    }
    if (state.lastError) {
      const errBanner = makeEl(doc, 'div', 'st-cp-fb-banner st-cp-fb-banner--error', state.lastError);
      errBanner.setAttribute('role', 'alert');
      container.appendChild(errBanner);
    }
  }

  function appendFilteredPosts(doc, container, state, posts, isGenerating) {
    const query = local.searchQuery.trim().toLowerCase();
    const visible = posts
      .filter((post) => isVisible(state, post))
      .filter((post) => {
        if (!query) return true;
        const owner = resolvePerson(state, post.author);
        const hay = `${owner.name}\n${post.text}\n${post.location}\n${post.taggedPeople}\n${post.music}`.toLowerCase();
        return hay.includes(query);
      });

    if (visible.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-fb-empty');
      empty.appendChild(makeEl(doc, 'strong', '', 'No posts to show'));
      empty.appendChild(
        makeEl(
          doc,
          'span',
          '',
          query ? 'Try another name or keyword.' : 'New posts will appear here.'
        )
      );
      container.appendChild(empty);
      return;
    }

    for (const post of visible) {
      container.appendChild(buildPostCard(doc, state, post, false));
    }
  }

  function buildFeedView(doc, state, isGenerating) {
    const main = makeEl(doc, 'main', 'st-cp-fb-content');
    appendStatusBanners(doc, main, state, isGenerating);

    // Composer preview card
    const composerCard = makeEl(doc, 'section', 'st-cp-fb-card st-cp-fb-composer-preview');
    const line = makeEl(doc, 'div', 'st-cp-fb-composer-line');
    const avBtn = buildButton(doc, 'st-cp-fb-avatar-btn', 'View your profile', () =>
      openProfile(state.viewer.id)
    );
    avBtn.appendChild(buildAvatar(doc, state.viewer, 38));
    line.appendChild(avBtn);

    const promptBtn = makeEl(doc, 'button', 'st-cp-fb-composer-prompt', "What's on your mind?");
    promptBtn.type = 'button';
    promptBtn.setAttribute('aria-label', 'Create a Facebook post');
    promptBtn.addEventListener('click', () => openComposer({ storyMode: false }));
    line.appendChild(promptBtn);

    line.appendChild(
      buildButton(
        doc,
        'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost st-cp-fb-iconbtn--photo',
        'Add photo or scene description',
        () => openComposer({ storyMode: false, openPhotoSheet: true }),
        'photo',
        21
      )
    );
    composerCard.appendChild(line);
    main.appendChild(composerCard);

    // Horizontal Stories strip
    const strip = makeEl(doc, 'section', 'st-cp-fb-stories');
    strip.setAttribute('aria-label', 'Stories');

    const createStoryBtn = buildButton(doc, 'st-cp-fb-story-create', 'Create story', () =>
      openComposer({ storyMode: true })
    );
    const createAv = makeEl(doc, 'span', 'st-cp-fb-story-create-avatar');
    createAv.appendChild(createPortraitSilhouetteSvg(doc));
    const viewerPortraitUrl = resolveCustomAvatarUrl(lastVm?.prefs, {
      isSelf: true,
      name: state.viewer?.name,
      fallbackUrl: state.viewer?.avatar,
    });
    if (viewerPortraitUrl) {
      const portraitImg = doc.createElement('img');
      portraitImg.src = viewerPortraitUrl;
      portraitImg.alt = `${state.viewer.name}'s profile picture`;
      portraitImg.loading = 'lazy';
      portraitImg.referrerPolicy = 'no-referrer';
      portraitImg.addEventListener('error', () => {
        if (typeof portraitImg.remove === 'function') portraitImg.remove();
      });
      createAv.appendChild(portraitImg);
    }
    const plusBadge = makeEl(doc, 'span', 'st-cp-fb-story-plus');
    plusBadge.appendChild(createSvgIcon(doc, 'plus', 17, 2.5));
    createStoryBtn.appendChild(createAv);
    createStoryBtn.appendChild(plusBadge);
    createStoryBtn.appendChild(makeEl(doc, 'span', 'st-cp-fb-story-create-label', 'Create story'));
    strip.appendChild(createStoryBtn);

    for (const story of state.stories) {
      const owner = resolvePerson(state, story.author);
      const isViewed = story.viewed || local.viewedStories.has(story.id);
      const storyCard = buildButton(
        doc,
        `st-cp-fb-story${isViewed ? ' is-viewed' : ''}`,
        `View ${owner.name}'s story`,
        () => {
          local.viewedStories.add(story.id);
          if (!story.viewed) {
            const records = getFacebookCacheRecords(state, 'stories');
            const match = records.find((r) => r.key === story.id);
            if (match) {
              const base = getFacebookCacheValues('stories', match);
              emit('onEditFacebookCache', {
                type: 'stories',
                key: story.id,
                base,
                values: { ...base, viewed: true },
              });
            }
          }
          const storyParts = splitFacebookTranslation(story.text || '');
          const resolvedStoryText =
            storyParts.hasTranslation && local.defaultLang === 'zh'
              ? storyParts.translation
              : storyParts.original || story.text || '';
          const altRaw = String(story.image?.alt || '').trim();
          const altParts = splitFacebookTranslation(altRaw);
          const resolvedAlt =
            altParts.hasTranslation && local.defaultLang === 'zh'
              ? altParts.translation
              : altParts.original || altRaw;
          const meaningfulAlt = resolvedAlt && !/^story\s+(?:moment|photo)$/i.test(resolvedAlt) ? resolvedAlt : '';
          const combinedStoryCaption = meaningfulAlt
            ? (resolvedStoryText && resolvedStoryText !== meaningfulAlt
                ? `${meaningfulAlt}（快拍配文：${resolvedStoryText}）`
                : meaningfulAlt)
            : (resolvedStoryText || resolvedAlt || '快拍日常画面');
          openLightbox({
            image: story.image,
            story,
            authorName: owner.name,
            time: story.time,
            caption: combinedStoryCaption,
            isStory: true,
          });
        }
      );
      storyCard.dataset.storyTone = String(hashText(story.id || story.author) % 6);

      if (story.image?.url) {
        const img = doc.createElement('img');
        const rawStoryUrl = String(story.image.url).trim();
        img.src = /^user\/images\//.test(rawStoryUrl) ? `/${rawStoryUrl}` : rawStoryUrl;
        img.alt = story.image.alt || 'Story photo';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
          if (typeof img.remove === 'function') img.remove();
        });
        storyCard.appendChild(img);
      } else if (story.text || story.image?.alt) {
        const rawStoryFallback = story.text || story.image?.alt || '';
        const captionParts = splitFacebookTranslation(rawStoryFallback);
        const storyCaption =
          captionParts.hasTranslation && local.defaultLang === 'zh'
            ? captionParts.translation
            : captionParts.original || rawStoryFallback;
        storyCard.appendChild(makeEl(doc, 'span', 'st-cp-fb-story-alt', storyCaption));
      }

      storyCard.appendChild(makeEl(doc, 'span', 'st-cp-fb-story-shade'));
      const storyAv = makeEl(doc, 'span', 'st-cp-fb-story-avatar');
      storyAv.appendChild(buildAvatar(doc, owner, 30));
      storyCard.appendChild(storyAv);

      const nameEl = makeEl(doc, 'span', 'st-cp-fb-story-name', owner.name);
      if (story.time) nameEl.appendChild(makeEl(doc, 'span', 'st-cp-fb-story-time', story.time));
      storyCard.appendChild(nameEl);
      strip.appendChild(storyCard);
    }
    main.appendChild(strip);

    const currentScope = local.feedScope === 'friends' ? 'friends' : 'all';
    const scopeBar = makeEl(doc, 'div', 'st-cp-fb-feed-scope');
    scopeBar.setAttribute('role', 'tablist');
    scopeBar.setAttribute('aria-label', 'Feed filter');
    for (const [scopeId, labelText] of [
      ['all', 'All posts'],
      ['friends', 'Friends only'],
    ]) {
      const pill = makeEl(
        doc,
        'button',
        `st-cp-fb-scope-pill${currentScope === scopeId ? ' is-active' : ''}`,
        labelText
      );
      pill.type = 'button';
      pill.setAttribute('role', 'tab');
      pill.setAttribute('aria-selected', String(currentScope === scopeId));
      pill.addEventListener('click', () => {
        if (local.feedScope !== scopeId) {
          local.feedScope = scopeId;
          rerenderSelf();
        }
      });
      scopeBar.appendChild(pill);
    }
    main.appendChild(scopeBar);

    const allFeedPosts = state.feedIds.map((id) => findFacebookPost(state, id)).filter(Boolean);
    const feedPosts = currentScope === 'friends'
      ? allFeedPosts.filter((post) => {
          if (post.author === state.viewer.id) return true;
          const owner = resolvePerson(state, post.author);
          return post.audience === 'friends' || owner.friend === 'friends';
        })
      : allFeedPosts;
    appendFilteredPosts(doc, main, state, feedPosts, isGenerating);
    return main;
  }

  function buildReelsView(doc, state, isGenerating) {
    const main = makeEl(doc, 'main', 'st-cp-fb-content');
    appendStatusBanners(doc, main, state, isGenerating);
    const head = makeEl(doc, 'div', 'st-cp-fb-section-head');
    head.appendChild(makeEl(doc, 'h2', 'st-cp-fb-section-title', 'Reels & Photos'));
    main.appendChild(head);
    const photoPosts = state.posts.filter((p) => Array.isArray(p.images) && p.images.length > 0);
    appendFilteredPosts(doc, main, state, photoPosts, isGenerating);
    return main;
  }

  function buildFriendsView(doc, state, isGenerating) {
    const main = makeEl(doc, 'main', 'st-cp-fb-friends-page');
    appendStatusBanners(doc, main, state, isGenerating);

    const manualForm = makeEl(doc, 'form', 'st-cp-fb-add-friend-bar');
    const manualInput = makeEl(doc, 'input', 'st-cp-fb-add-friend-input');
    manualInput.type = 'text';
    manualInput.maxLength = 60;
    manualInput.placeholder = '只填名字直接加为好友（下次刷新自动补全职业与简介）…';
    manualInput.setAttribute('aria-label', '输入名字手动加好友');
    manualInput.setAttribute('data-fb-focus', 'manual-friend-input');
    manualInput.value = local.manualFriendDraft || '';
    const manualBtn = makeEl(doc, 'button', 'st-cp-fb-primary-button st-cp-fb-add-friend-btn', '+ 加好友');
    manualBtn.type = 'submit';
    manualBtn.disabled = !str(manualInput.value).trim();
    manualInput.addEventListener('input', () => {
      local.manualFriendDraft = manualInput.value;
      manualBtn.disabled = !str(manualInput.value).trim();
    });
    manualForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = str(local.manualFriendDraft).trim();
      if (!val) return;
      local.manualFriendDraft = '';
      emit('onUpdateFacebookRelation', {
        name: val,
        action: 'add_manual_friend',
        deliveryMode: 'local',
      });
    });
    manualForm.appendChild(manualInput);
    manualForm.appendChild(manualBtn);
    main.appendChild(manualForm);

    const query = local.searchQuery.trim().toLowerCase();
    const filterPeople = (list) =>
      query ? list.filter((p) => p.name.toLowerCase().includes(query)) : list;

    const incoming = filterPeople(state.people.filter((p) => p.friend === 'incoming'));
    const outgoing = filterPeople(state.people.filter((p) => p.friend === 'outgoing'));
    const friendsAndFollowing = filterPeople(
      state.people.filter((p) => p.friend === 'friends' || (p.friend === 'none' && p.following))
    );

    if (incoming.length === 0 && outgoing.length === 0 && friendsAndFollowing.length === 0) {
      const empty = makeEl(doc, 'div', 'st-cp-fb-friends-empty');
      empty.appendChild(makeEl(doc, 'span', 'st-cp-fb-friends-illustration'));
      empty.appendChild(makeEl(doc, 'strong', '', 'No new requests'));
      empty.appendChild(
        makeEl(doc, 'span', '', "When people send you friend requests, they'll appear here.")
      );
      main.appendChild(empty);
      return main;
    }

    const appendRow = (owner, metaText, buttons) => {
      const row = makeEl(doc, 'div', 'st-cp-fb-friend-row');
      const avBtn = buildButton(doc, 'st-cp-fb-avatar-btn', `${owner.name}'s profile`, () =>
        openProfile(owner.id)
      );
      avBtn.appendChild(buildAvatar(doc, owner, 44));
      row.appendChild(avBtn);

      const info = makeEl(doc, 'div', 'st-cp-fb-friend-info');
      const friendNameEl = makeEl(doc, 'div', 'st-cp-fb-friend-name', owner.name);
      friendNameEl.setAttribute('role', 'button');
      friendNameEl.tabIndex = 0;
      friendNameEl.style.cursor = 'pointer';
      friendNameEl.addEventListener('click', () => openProfile(owner.id));
      friendNameEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openProfile(owner.id);
        }
      });
      info.appendChild(friendNameEl);
      info.appendChild(makeEl(doc, 'div', 'st-cp-fb-friend-meta', metaText));
      row.appendChild(info);

      const btns = makeEl(doc, 'div', 'st-cp-fb-friend-btns');
      buttons.forEach((b) => btns.appendChild(b));
      row.appendChild(btns);
      main.appendChild(row);
    };

    if (incoming.length > 0) {
      const head = makeEl(doc, 'div', 'st-cp-fb-section-head');
      head.appendChild(makeEl(doc, 'h2', 'st-cp-fb-section-title', `Friend requests (${incoming.length})`));
      main.appendChild(head);
      for (const owner of incoming) {
        const acceptBtn = makeEl(doc, 'button', 'st-cp-fb-primary-button', 'Accept');
        acceptBtn.type = 'button';
        acceptBtn.addEventListener('click', () => triggerRelation(owner.id, 'accept'));

        const declineBtn = makeEl(doc, 'button', 'st-cp-fb-secondary-button', 'Decline');
        declineBtn.type = 'button';
        declineBtn.addEventListener('click', () => triggerRelation(owner.id, 'decline'));

        appendRow(owner, 'Friend request', [acceptBtn, declineBtn]);
      }
    }

    if (outgoing.length > 0) {
      const head = makeEl(doc, 'div', 'st-cp-fb-section-head');
      head.appendChild(makeEl(doc, 'h2', 'st-cp-fb-section-title', `Sent requests (${outgoing.length})`));
      main.appendChild(head);
      for (const owner of outgoing) {
        const cancelBtn = makeEl(doc, 'button', 'st-cp-fb-secondary-button', 'Cancel');
        cancelBtn.type = 'button';
        cancelBtn.addEventListener('click', () => triggerRelation(owner.id, 'cancel'));

        const profileBtn = makeEl(doc, 'button', 'st-cp-fb-secondary-button', 'Profile');
        profileBtn.type = 'button';
        profileBtn.addEventListener('click', () => openProfile(owner.id));

        appendRow(owner, 'Request sent', [cancelBtn, profileBtn]);
      }
    }

    if (friendsAndFollowing.length > 0) {
      const head = makeEl(doc, 'div', 'st-cp-fb-section-head');
      head.appendChild(makeEl(doc, 'h2', 'st-cp-fb-section-title', 'Your friends & following'));
      main.appendChild(head);
      for (const owner of friendsAndFollowing) {
        const profileBtn = makeEl(doc, 'button', 'st-cp-fb-secondary-button', 'Profile');
        profileBtn.type = 'button';
        profileBtn.addEventListener('click', () => openProfile(owner.id));

        appendRow(owner, owner.friend === 'friends' ? 'Friends' : 'Following', [profileBtn]);
      }
    }

    return main;
  }

  function buildNotificationsView(doc, state, isGenerating) {
    const main = makeEl(doc, 'main', 'st-cp-fb-notifications-page');
    appendStatusBanners(doc, main, state, isGenerating);

    const head = makeEl(doc, 'div', 'st-cp-fb-section-head');
    head.appendChild(makeEl(doc, 'h2', 'st-cp-fb-section-title', 'Recent'));
    const hasUnread = state.notifications.some((n) => !n.read);
    const readAllBtn = makeEl(doc, 'button', 'st-cp-fb-secondary-button', '全部已读');
    readAllBtn.type = 'button';
    readAllBtn.disabled = !hasUnread;
    readAllBtn.addEventListener('click', () => {
      emit('onMarkFacebookNotificationRead', { notificationId: '', all: true });
    });
    head.appendChild(readAllBtn);
    main.appendChild(head);

    if (state.notifications.length === 0) {
      main.appendChild(makeEl(doc, 'div', 'st-cp-fb-empty', 'You’re all caught up.'));
      return main;
    }

    for (const item of state.notifications) {
      const owner = resolvePerson(state, item.actor || item.actorId || item.actorName, {
        name: item.actorName || '',
      });
      const row = buildButton(
        doc,
        `st-cp-fb-notification${item.read ? '' : ' st-cp-fb-unread'}`,
        `${owner.name} ${item.text} ${item.time}`,
        () => {
          if (!item.read) {
            emit('onMarkFacebookNotificationRead', { notificationId: item.id, all: false });
          }
          if (item.postId && findFacebookPost(state, item.postId)) {
            openPostDetail(item.postId);
          } else {
            openProfile(owner.id, { fetchRemote: false });
          }
        }
      );

      const avWrap = makeEl(doc, 'span', 'st-cp-fb-notification-avatar-wrap');
      avWrap.appendChild(buildAvatar(doc, owner, 46));
      const isCommentType = ['comment', 'reply', 'mention'].includes(item.type);
      const badgeIcon = item.type.startsWith('friend')
        ? 'friends'
        : isCommentType
          ? 'comment'
          : item.type === 'share'
            ? 'shareCurved'
            : 'like';
      const badge = makeEl(
        doc,
        'span',
        `st-cp-fb-notification-icon${isCommentType ? ' is-comment' : ''}`
      );
      badge.appendChild(createSvgIcon(doc, badgeIcon, 12, 2.1));
      avWrap.appendChild(badge);
      row.appendChild(avWrap);

      const copy = makeEl(doc, 'div', 'st-cp-fb-notification-text');
      copy.appendChild(makeEl(doc, 'span', 'st-cp-fb-notification-actor', owner.name));
      copy.appendChild(makeEl(doc, 'span', '', ` ${item.text}`));
      copy.appendChild(makeEl(doc, 'span', 'st-cp-fb-notification-time', item.time));
      row.appendChild(copy);

      if (!item.read) {
        row.appendChild(makeEl(doc, 'span', 'st-cp-fb-unread-dot'));
      }
      main.appendChild(row);
    }

    return main;
  }

  function buildProfileDetailSections(doc, owner, own) {
    const frag = doc.createDocumentFragment();
    const sections = [
      ['Personal details', owner.location, 'pin'],
      ['Work', owner.work, 'work'],
      ['Education', owner.education, 'education'],
      ['Links', String(owner.links || '').split(/\r?\n/), 'link'],
      ['Contact info', String(owner.contact || '').split(/\r?\n/), 'at'],
    ];

    for (const [title, rawValues, defaultGlyph] of sections) {
      const rows = (Array.isArray(rawValues) ? rawValues : [rawValues])
        .map((v) => String(v || '').trim())
        .filter(Boolean);
      if (rows.length === 0) continue;

      const section = makeEl(doc, 'section', 'st-cp-fb-profile-detail-section');
      const head = makeEl(doc, 'div', 'st-cp-fb-profile-detail-head');
      head.appendChild(makeEl(doc, 'h2', '', title));
      if (own) {
        head.appendChild(
          buildButton(
            doc,
            'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost',
            `Edit ${title}`,
            () => openCacheEditor({ ownProfile: true }),
            'edit',
            15
          )
        );
      }
      section.appendChild(head);

      for (const value of rows) {
        const row = makeEl(doc, 'div', 'st-cp-fb-profile-detail-row');
        let glyph = defaultGlyph;
        if (title === 'Contact info') {
          glyph = /^[+()\d\s-]+$/.test(value)
            ? 'phone'
            : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
              ? 'mail'
              : 'at';
        }
        row.appendChild(createSvgIcon(doc, glyph, 18, 1.9));
        row.appendChild(makeEl(doc, 'span', '', value));
        section.appendChild(row);
      }
      frag.appendChild(section);
    }
    return frag;
  }

  function buildProfilePhotos(doc, state, posts) {
    const gallery = makeEl(doc, 'section', 'st-cp-fb-profile-gallery');
    let count = 0;
    for (const post of posts.filter((p) => isVisible(state, p))) {
      const owner = resolvePerson(state, post.author);
      (post.images || []).forEach((item, idx) => {
        count += 1;
        const photoBtn = buildButton(doc, 'st-cp-fb-profile-photo', item.alt || 'Photo', () =>
          openLightbox({
            image: item,
            post,
            mediaIndex: idx,
            authorName: owner.name,
            time: post.time,
            caption: item.alt || '',
            isStory: false,
          })
        );
        if (item.url) {
          const img = doc.createElement('img');
          img.src = item.url;
          img.alt = item.alt || 'Photo';
          img.loading = 'lazy';
          img.referrerPolicy = 'no-referrer';
          img.addEventListener('error', () => {
            if (typeof img.remove === 'function') img.remove();
          });
          photoBtn.appendChild(img);
        } else {
          photoBtn.appendChild(createSvgIcon(doc, 'camera', 13, 1.9));
          photoBtn.appendChild(makeEl(doc, 'span', '', resolveFacebookDisplayText(item.alt, '', 'Photo').slice(0, 32)));
        }
        gallery.appendChild(photoBtn);
      });
    }
    if (count === 0) {
      return makeEl(doc, 'div', 'st-cp-fb-empty', 'No photos to show.');
    }
    return gallery;
  }

  function buildProfileView(doc, state, isGenerating) {
    const owner = resolvePerson(state, local.profileId || state.viewer.id);
    const own = owner.id === state.viewer.id;
    const container = makeEl(doc, 'main', 'st-cp-fb-content');
    appendStatusBanners(doc, container, state, isGenerating);

    const head = makeEl(doc, 'section', 'st-cp-fb-profile-head');
    const cover = makeEl(doc, 'div', 'st-cp-fb-cover');
    if (owner.cover) {
      const img = doc.createElement('img');
      img.src = owner.cover;
      img.alt = `${owner.name}'s cover photo`;
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        if (typeof img.remove === 'function') img.remove();
      });
      cover.appendChild(img);
    }

    const activeCoverColor = own ? local.coverColor || state.viewer.coverColor || '' : '';
    if (own && activeCoverColor) {
      cover.style.background = activeCoverColor;
      cover.classList.add('st-cp-fb-custom-color');
    }

    if (own) {
      const coverCamera = makeEl(doc, 'label', 'st-cp-fb-profile-cover-camera');
      coverCamera.title = 'Choose cover background color';
      coverCamera.appendChild(createSvgIcon(doc, 'camera', 17, 2));
      const picker = makeEl(doc, 'input', 'st-cp-fb-cover-color-input');
      picker.type = 'color';
      picker.value = activeCoverColor || '#696a6c';
      picker.setAttribute('aria-label', 'Choose cover background color');
      picker.addEventListener('input', () => {
        local.coverColor = picker.value;
        cover.style.background = picker.value;
        cover.classList.add('st-cp-fb-custom-color');
      });
      picker.addEventListener('change', () => {
        local.coverColor = picker.value;
        emit('onEditFacebookCache', { type: 'coverColor', coverColor: picker.value });
      });
      coverCamera.appendChild(picker);
      cover.appendChild(coverCamera);
    }
    head.appendChild(cover);

    const surface = makeEl(doc, 'div', 'st-cp-fb-profile-surface');
    const avatarRow = makeEl(doc, 'div', 'st-cp-fb-profile-avatar-row');
    const avatarHolder = makeEl(doc, 'span', 'st-cp-fb-profile-avatar st-cp-avatar-uploadable');
    avatarHolder.setAttribute('role', 'button');
    avatarHolder.tabIndex = 0;
    avatarHolder.title = `点击上传「${owner.name}」的头像`;
    avatarHolder.setAttribute('aria-label', `上传 ${owner.name} 的头像`);
    avatarHolder.addEventListener('click', (e) => {
      e.stopPropagation();
      emit('onRequestAvatarUpload', {
        targetKey: own ? '__self__' : buildPersonAvatarKey(owner.name),
        label: owner.name,
      });
    });
    avatarHolder.appendChild(buildAvatar(doc, owner, 96));
    avatarRow.appendChild(avatarHolder);
    surface.appendChild(avatarRow);

    surface.appendChild(makeEl(doc, 'h1', 'st-cp-fb-profile-name', owner.name));
    if (owner.friends) {
      surface.appendChild(makeEl(doc, 'div', 'st-cp-fb-profile-friends', owner.friends));
    }
    if (owner.bio) {
      surface.appendChild(
        buildTranslatableText(doc, owner.bio, 'st-cp-fb-profile-bio', 'div', `bio:${owner.id}`)
      );
    }

    if (owner.work || owner.location) {
      const facts = makeEl(doc, 'div', 'st-cp-fb-profile-facts');
      if (owner.work) {
        const f1 = makeEl(doc, 'span', 'st-cp-fb-profile-fact');
        f1.appendChild(createSvgIcon(doc, 'work', 14, 1.9));
        f1.appendChild(makeEl(doc, 'span', '', owner.work));
        facts.appendChild(f1);
      }
      if (owner.location) {
        const f2 = makeEl(doc, 'span', 'st-cp-fb-profile-fact');
        f2.appendChild(createSvgIcon(doc, 'pin', 14, 1.9));
        f2.appendChild(makeEl(doc, 'span', '', owner.location));
        facts.appendChild(f2);
      }
      surface.appendChild(facts);
    }

    if (own) {
      const actions = makeEl(doc, 'div', 'st-cp-fb-profile-actions');
      const addStoryBtn = buildButton(
        doc,
        'st-cp-fb-primary-button',
        'Add to story',
        () => openComposer({ storyMode: true }),
        'plus',
        16
      );
      addStoryBtn.appendChild(makeEl(doc, 'span', '', 'Add to story'));

      const editBtn = buildButton(
        doc,
        'st-cp-fb-secondary-button',
        'Edit profile',
        () => openCacheEditor({ ownProfile: true }),
        'edit',
        16
      );
      editBtn.appendChild(makeEl(doc, 'span', '', 'Edit profile'));

      actions.appendChild(addStoryBtn);
      actions.appendChild(editBtn);
      surface.appendChild(actions);
    } else {
      const actions = makeEl(doc, 'div', 'st-cp-fb-profile-actions st-cp-fb-profile-actions--triple');
      const friendMap = {
        none: ['Add friend', 'request', 'st-cp-fb-primary-button'],
        outgoing: ['Cancel', 'cancel', 'st-cp-fb-secondary-button'],
        incoming: ['Accept', 'accept', 'st-cp-fb-primary-button'],
        friends: ['Friends', 'unfriend', 'st-cp-fb-secondary-button'],
      };
      const [friendLabel, friendAction, friendClass] = friendMap[owner.friend] || friendMap.none;
      const friendBtn = buildButton(
        doc,
        friendClass,
        friendLabel,
        () => triggerRelation(owner.id, friendAction),
        'friends',
        15
      );
      friendBtn.appendChild(makeEl(doc, 'span', '', friendLabel));

      const followBtn = buildButton(
        doc,
        owner.following ? 'st-cp-fb-secondary-button' : 'st-cp-fb-primary-button',
        owner.following ? 'Following' : 'Follow',
        () => triggerRelation(owner.id, owner.following ? 'unfollow' : 'follow'),
        'follow',
        15
      );
      followBtn.appendChild(makeEl(doc, 'span', '', owner.following ? 'Following' : 'Follow'));

      const msgBtn = buildButton(
        doc,
        'st-cp-fb-secondary-button',
        `Message ${owner.name}`,
        () => {
          if (typeof lastCallbacks?.onCreateIMessageContact === 'function') {
            emit('onCreateIMessageContact', { name: owner.name });
            emit('onSwitchScreen', 'imessage');
          } else {
            toast(`暂未接入与 ${owner.name} 的私信会话`, 'info');
          }
        },
        'messenger',
        15
      );
      msgBtn.appendChild(makeEl(doc, 'span', '', 'Message'));

      actions.appendChild(friendBtn);
      actions.appendChild(followBtn);
      actions.appendChild(msgBtn);
      surface.appendChild(actions);
    }

    head.appendChild(surface);
    container.appendChild(head);

    // Filter tabs: All / Photos
    const filters = makeEl(doc, 'div', 'st-cp-fb-profile-filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Profile content');
    for (const [val, label] of [
      ['all', 'All'],
      ['photos', 'Photos'],
    ]) {
      const tab = makeEl(doc, 'button', 'st-cp-fb-profile-filter', label);
      tab.type = 'button';
      tab.setAttribute('aria-pressed', String(local.profileTab === val));
      tab.addEventListener('click', () => {
        local.profileTab = val;
        rerenderSelf();
      });
      filters.appendChild(tab);
    }
    container.appendChild(filters);

    let posts = getFacebookProfilePosts(state, owner.id);
    if (posts.length === 0 && !own) {
      const ownerIdLower = str(owner.id).trim().toLowerCase();
      const ownerNameLower = str(owner.name).trim().toLowerCase();
      posts = (Array.isArray(state.posts) ? state.posts : []).filter((p) => {
        if (!p) return false;
        const a = str(p.author).trim().toLowerCase();
        const aid = str(p.authorId).trim().toLowerCase();
        const an = str(p.authorName).trim().toLowerCase();
        return (
          (ownerIdLower && (a === ownerIdLower || aid === ownerIdLower)) ||
          (ownerNameLower &&
            ownerNameLower !== 'facebook user' &&
            (a === ownerNameLower || an === ownerNameLower))
        );
      });
    }
    if (local.profileTab === 'photos') {
      container.appendChild(buildProfilePhotos(doc, state, posts));
      return container;
    }

    container.appendChild(buildProfileDetailSections(doc, owner, own));

    if (own) {
      const sections = makeEl(doc, 'section', 'st-cp-fb-profile-sections');
      const friendsHead = makeEl(doc, 'div', 'st-cp-fb-profile-detail-head');
      friendsHead.appendChild(makeEl(doc, 'h2', '', 'Friends'));
      const seeAllBtn = makeEl(doc, 'button', 'st-cp-fb-follow', 'See all');
      seeAllBtn.type = 'button';
      seeAllBtn.addEventListener('click', () => navigateTab('friends'));
      friendsHead.appendChild(seeAllBtn);
      sections.appendChild(friendsHead);

      const friendList = state.people.filter((p) => p.friend === 'friends').slice(0, 6);
      if (friendList.length > 0) {
        const friendsRow = makeEl(doc, 'div', 'st-cp-fb-profile-friends-row');
        for (const account of friendList) {
          const item = buildButton(doc, 'st-cp-fb-profile-friend', account.name, () =>
            openProfile(account.id)
          );
          item.appendChild(buildAvatar(doc, account, 42));
          item.appendChild(makeEl(doc, 'span', '', account.name));
          friendsRow.appendChild(item);
        }
        sections.appendChild(friendsRow);
      }

      const manageBtn = buildButton(
        doc,
        'st-cp-fb-secondary-button st-cp-fb-profile-manage',
        'Manage posts',
        () => openCacheEditor({ ownProfile: false, category: 'posts' }),
        'work',
        16
      );
      manageBtn.appendChild(makeEl(doc, 'span', '', 'Manage posts'));
      sections.appendChild(manageBtn);
      container.appendChild(sections);
    }

    const postsHead = makeEl(doc, 'div', 'st-cp-fb-section-head');
    postsHead.appendChild(makeEl(doc, 'h2', 'st-cp-fb-section-title', 'All posts'));
    container.appendChild(postsHead);
    appendFilteredPosts(doc, container, state, posts, isGenerating);
    return container;
  }

  function buildDetailScreen(doc, state, post, isGenerating) {
    const frag = doc.createDocumentFragment();
    frag.appendChild(buildDetailNavbar(doc, state, post, isGenerating));

    const scroll = makeEl(doc, 'div', 'st-cp-fb-scroll st-cp-fb-detail');
    appendStatusBanners(doc, scroll, state, isGenerating);
    scroll.appendChild(buildPostCard(doc, state, post, true));
    frag.appendChild(scroll);

    // Authentic 8-emoji quick reaction dock matching iOS Facebook (IMG_5460-5463)
    const DOCK_EMOJI_SPECS = [
      ['love', '❤️'],
      ['care', '🙌'],
      ['angry', '🔥'],
      ['like', '👏'],
      ['sad', '😢'],
      ['love', '😍'],
      ['wow', '😮'],
      ['haha', '😂'],
    ];
    const quickBar = makeEl(doc, 'div', 'st-cp-fb-quick-reactions');
    quickBar.setAttribute('aria-label', 'Quick reactions');
    for (const [reaction, emoji] of DOCK_EMOJI_SPECS) {
      const active = post.reaction === reaction && !(emoji === '😍' && post.reaction === 'love');
      const btn = makeEl(
        doc,
        'button',
        `st-cp-fb-quick-reaction${active ? ' st-cp-fb-active' : ''}`,
        emoji
      );
      btn.type = 'button';
      btn.setAttribute('aria-label', `${reaction} reaction`);
      btn.setAttribute('aria-pressed', String(active));
      btn.addEventListener('click', () => {
        emit('onReactFacebook', {
          postId: post.id,
          commentId: null,
          reaction: post.reaction === reaction ? null : reaction,
        });
      });
      quickBar.appendChild(btn);
    }
    frag.appendChild(quickBar);

    // Compact single-row comment composer dock
    const commentBar = makeEl(doc, 'div', 'st-cp-fb-comment-bar');
    const replyToId = local.commentReplyTo.get(post.id) || null;
    const replyEntry = replyToId ? findFacebookComment(post, replyToId) : null;
    const replyTarget = replyEntry ? replyEntry.row : null;

    if (replyTarget) {
      const replyRow = makeEl(doc, 'div', 'st-cp-fb-reply-row');
      const replyBanner = makeEl(doc, 'span', 'st-cp-fb-reply-banner');
      replyBanner.appendChild(
        makeEl(doc, 'span', '', `Replying to ${resolvePerson(state, replyTarget.author).name}`)
      );
      const cancelBtn = makeEl(doc, 'button', 'st-cp-fb-reply-cancel', '×');
      cancelBtn.type = 'button';
      cancelBtn.setAttribute('aria-label', 'Cancel reply');
      cancelBtn.addEventListener('click', () => {
        local.commentReplyTo.delete(post.id);
        rerenderSelf();
      });
      replyBanner.appendChild(cancelBtn);
      replyRow.appendChild(replyBanner);
      commentBar.appendChild(replyRow);
    }

    const form = makeEl(doc, 'form', 'st-cp-fb-comment-form');
    const showPhoto = Boolean(local.commentPhotoOpen.get(post.id));
    let photoInput = null;
    if (showPhoto) {
      photoInput = makeEl(doc, 'input', 'st-cp-fb-comment-image-url');
      photoInput.type = 'url';
      photoInput.placeholder = 'https://example.com/photo.jpg';
      photoInput.setAttribute('aria-label', 'Comment photo URL');
      photoInput.setAttribute('data-fb-focus', 'comment-photo');
      photoInput.value = local.commentImageUrl.get(post.id) || '';
      photoInput.addEventListener('input', () => {
        local.commentImageUrl.set(post.id, photoInput.value);
      });
      form.appendChild(photoInput);
    }

    const composeRow = makeEl(doc, 'div', 'st-cp-fb-comment-compose-row');

    const inputWrap = makeEl(doc, 'div', 'st-cp-fb-comment-input-wrap');
    const textarea = makeEl(doc, 'textarea', 'st-cp-fb-comment-input');
    textarea.rows = 1;
    textarea.maxLength = 4000;
    textarea.placeholder = replyTarget
      ? `Reply to ${resolvePerson(state, replyTarget.author).name}…`
      : 'Write a comment...';
    textarea.setAttribute('aria-label', textarea.placeholder);
    textarea.setAttribute('data-fb-focus', 'comment-input');
    textarea.value = local.commentDrafts.get(post.id) || '';

    const hasDraftNow = () =>
      Boolean(textarea.value.trim() || (local.commentImageUrl.get(post.id) || '').trim());
    const sendBtn = buildButton(
      doc,
      `st-cp-fb-comment-send${hasDraftNow() ? ' has-draft' : ''}`,
      replyTarget ? 'Send reply' : 'Send comment',
      null,
      hasDraftNow() ? 'send' : 'plusCircle',
      hasDraftNow() ? 17 : 20,
      1.75
    );
    sendBtn.type = 'submit';
    sendBtn.disabled = isGenerating || !hasDraftNow();

    textarea.addEventListener('input', () => {
      local.commentDrafts.set(post.id, textarea.value);
      const ready = hasDraftNow();
      sendBtn.disabled = isGenerating || !ready;
      sendBtn.classList.toggle('has-draft', ready);
      sendBtn.replaceChildren(createSvgIcon(doc, ready ? 'send' : 'plusCircle', ready ? 17 : 20, 1.75));
    });
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
      }
    });

    const photoBtn = buildButton(
      doc,
      'st-cp-fb-comment-photo',
      showPhoto ? 'Remove photo URL' : 'Add a photo URL',
      () => {
        local.commentPhotoOpen.set(post.id, !showPhoto);
        if (showPhoto) local.commentImageUrl.delete(post.id);
        rerenderSelf();
      },
      'camera',
      20,
      1.7
    );

    inputWrap.appendChild(textarea);
    inputWrap.appendChild(photoBtn);
    inputWrap.appendChild(sendBtn);
    composeRow.appendChild(inputWrap);
    form.appendChild(composeRow);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (isGenerating) return;
      const textVal = textarea.value.trim();
      const rawImg = showPhoto ? (local.commentImageUrl.get(post.id) || '').trim() : '';
      const validImg = rawImg ? safeFacebookUrl(rawImg) : '';
      if (rawImg && !validImg) {
        toast('请输入有效的 https:// 图片链接', 'error');
        return;
      }
      if (!textVal && !validImg) return;

      const parentCommentId = replyTarget ? replyTarget.id : null;
      const savedReplyTarget = replyTarget;
      const savedPhotoOpen = showPhoto;
      const savedRawImg = rawImg;
      if (parentCommentId) local.expandedReplies.add(parentCommentId);
      local.commentDrafts.set(post.id, '');
      local.commentReplyTo.delete(post.id);
      local.commentPhotoOpen.delete(post.id);
      local.commentImageUrl.delete(post.id);
      const restoreCommentDraft = () => {
        if (!local.commentDrafts.get(post.id)) {
          local.commentDrafts.set(post.id, textVal);
        }
        if (savedReplyTarget && !local.commentReplyTo.has(post.id)) {
          local.commentReplyTo.set(post.id, savedReplyTarget);
        }
        if (savedPhotoOpen) {
          local.commentPhotoOpen.add(post.id);
          if (savedRawImg && !local.commentImageUrl.get(post.id)) {
            local.commentImageUrl.set(post.id, savedRawImg);
          }
        }
        rerenderSelf();
      };
      const reqResetEpoch = resetEpoch;
      Promise.resolve(emit('onCommentFacebook', {
        postId: post.id,
        parentCommentId,
        text: textVal,
        image: validImg,
        deliveryMode: 'silent_refresh',
      })).then((res) => {
        if (!res || res.aborted || resetEpoch !== reqResetEpoch) return;
        if (res.ok === false) restoreCommentDraft();
      }).catch(() => {
        if (resetEpoch !== reqResetEpoch) return;
        restoreCommentDraft();
      });
      rerenderSelf();
    });

    commentBar.appendChild(form);
    frag.appendChild(commentBar);

    return { fragment: frag, scrollEl: scroll };
  }

  function buildComposerScreen(doc, state, isGenerating) {
    const composer = local.composer || {
      storyMode: false,
      draft: '',
      photo: '',
      photoDesc: '',
      audience: 'public',
      activeExtra: '',
      extras: { music: '', taggedPeople: '', location: '', feeling: '' },
    };
    if (typeof composer.photoDesc !== 'string') composer.photoDesc = '';
    local.composer = composer;

    const page = makeEl(doc, 'main', 'st-cp-fb-newpost-page');
    const header = makeEl(doc, 'header', 'st-cp-fb-newpost-header');
    header.appendChild(
      buildButton(doc, 'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost', 'Cancel and return', closeComposer, 'close', 20)
    );
    header.appendChild(
      makeEl(doc, 'h1', 'st-cp-fb-newpost-title', composer.storyMode ? 'New story' : 'New post')
    );
    header.appendChild(
      buildModeToggle(
        doc,
        composer.storyMode ? 'story' : 'post',
        [
          ['post', 'Post'],
          ['story', 'Story'],
        ],
        '发布类型',
        (val) => {
          composer.storyMode = val === 'story';
          rerenderSelf();
        }
      )
    );
    page.appendChild(header);

    const body = makeEl(doc, 'div', 'st-cp-fb-scroll st-cp-fb-newpost-body');
    const authorRow = makeEl(doc, 'div', 'st-cp-fb-dialog-author');
    authorRow.appendChild(buildAvatar(doc, state.viewer, 44));
    const authorInfo = makeEl(doc, 'div');
    authorInfo.appendChild(makeEl(doc, 'div', 'st-cp-fb-friend-name', state.viewer.name));

    if (!composer.storyMode) {
      const audience = makeEl(doc, 'select', 'st-cp-fb-audience-select');
      audience.setAttribute('aria-label', 'Post audience');
      for (const [val, label] of [
        ['public', 'Public'],
        ['friends', 'Friends'],
      ]) {
        const opt = makeEl(doc, 'option', '', label);
        opt.value = val;
        opt.selected = composer.audience === val;
        audience.appendChild(opt);
      }
      audience.addEventListener('change', () => {
        composer.audience = audience.value === 'friends' ? 'friends' : 'public';
      });
      authorInfo.appendChild(audience);
    }
    authorRow.appendChild(authorInfo);
    body.appendChild(authorRow);

    if (!composer.storyMode) {
      const chips = makeEl(doc, 'div', 'st-cp-fb-composer-chips');
      const defs = [
        ['music', 'Music', 'music'],
        ['taggedPeople', 'People', 'friends'],
        ['location', 'Location', 'pin'],
        ['feeling', 'Feeling', 'smile'],
      ];
      for (const [key, label, iconName] of defs) {
        const active = composer.activeExtra === key || Boolean(composer.extras[key]);
        const chip = buildButton(
          doc,
          `st-cp-fb-chip${active ? ' st-cp-fb-active' : ''}`,
          label,
          () => {
            composer.activeExtra = composer.activeExtra === key ? '' : key;
            rerenderSelf();
          },
          iconName,
          15
        );
        chip.appendChild(makeEl(doc, 'span', '', label));
        chips.appendChild(chip);
      }
      body.appendChild(chips);

      if (composer.activeExtra) {
        const extraInput = makeEl(doc, 'input', 'st-cp-fb-extra-input');
        extraInput.maxLength = 240;
        const label =
          composer.activeExtra === 'taggedPeople'
            ? 'People'
            : composer.activeExtra[0].toUpperCase() + composer.activeExtra.slice(1);
        extraInput.placeholder = `${label}…`;
        extraInput.setAttribute('aria-label', label);
        extraInput.setAttribute('data-fb-focus', 'composer-extra');
        extraInput.value = composer.extras[composer.activeExtra] || '';
        extraInput.addEventListener('input', () => {
          composer.extras[composer.activeExtra] = extraInput.value;
        });
        body.appendChild(extraInput);

        if (composer.activeExtra === 'taggedPeople') {
          const fbPeopleNames = [];
          const seenFbPpl = new Set();
          const addFbCandidate = (n) => {
            const clean = str(n).trim();
            if (!clean || clean.toLowerCase() === str(state.viewer.name).trim().toLowerCase()) return;
            const k = clean.toLowerCase();
            if (seenFbPpl.has(k)) return;
            seenFbPpl.add(k);
            fbPeopleNames.push(clean);
          };
          for (const p of state.people) {
            if (p && p.id !== state.viewer.id) addFbCandidate(p.name);
          }
          for (const n of (Array.isArray(lastVm?.knownContacts) ? lastVm.knownContacts : [])) {
            addFbCandidate(n);
          }
          if (fbPeopleNames.length > 0) {
            const quickRow = makeEl(doc, 'div', 'st-cp-fb-people-quick');
            for (const pName of fbPeopleNames.slice(0, 8)) {
              const curVal = str(composer.extras.taggedPeople);
              const curParts = curVal.split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
              const isTagged = curParts.some((s) => s.toLowerCase() === pName.toLowerCase());
              const pChip = makeEl(
                doc,
                'button',
                `st-cp-fb-scope-pill${isTagged ? ' is-active' : ''}`,
                `@${pName}`
              );
              pChip.type = 'button';
              pChip.addEventListener('click', () => {
                const nextParts = isTagged
                  ? curParts.filter((s) => s.toLowerCase() !== pName.toLowerCase())
                  : [...curParts, pName];
                composer.extras.taggedPeople = nextParts.join('、');
                rerenderSelf();
              });
              quickRow.appendChild(pChip);
            }
            body.appendChild(quickRow);
          }
        }
      }
    }

    const draft = makeEl(doc, 'textarea', 'st-cp-fb-post-draft');
    draft.maxLength = 6000;
    draft.placeholder = composer.storyMode ? 'Add a story caption…' : "What's on your mind?";
    draft.setAttribute('aria-label', composer.storyMode ? 'Story text' : 'Post text');
    draft.setAttribute('data-fb-focus', 'composer-draft');
    draft.value = composer.draft;
    body.appendChild(draft);

    const composerPhotos = Array.isArray(composer.photos) && composer.photos.length > 0
      ? composer.photos
      : (composer.photo ? [composer.photo] : []);
    const hasMediaAttachment = Boolean(composerPhotos.length > 0 || composer.photoDesc.trim());
    if (hasMediaAttachment) {
      const attachment = makeEl(doc, 'div', 'st-cp-fb-attachment');
      const mainArea = makeEl(doc, 'div', 'st-cp-fb-attachment-main');
      mainArea.addEventListener('click', openPhotoPickerSheet);

      const thumb = makeEl(doc, 'div', 'st-cp-fb-attachment-thumb');
      if (composerPhotos[0]) {
        const thumbImg = doc.createElement('img');
        thumbImg.src = composerPhotos[0];
        thumbImg.alt = composer.photoDesc.trim() || 'Selected photo';
        thumbImg.referrerPolicy = 'no-referrer';
        thumb.appendChild(thumbImg);
      } else {
        thumb.appendChild(createSvgIcon(doc, 'camera', 20, 1.8));
      }
      mainArea.appendChild(thumb);

      const photoCountLabel = composerPhotos.length > 1 ? `已附 ${composerPhotos.length} 张手机照片` : '已附手机照片';
      const info = makeEl(doc, 'div', 'st-cp-fb-attachment-info');
      info.appendChild(
        makeEl(
          doc,
          'span',
          'st-cp-fb-attachment-title',
          composerPhotos.length > 0
            ? (composer.photoDesc.trim() ? `${photoCountLabel}与画面描述` : photoCountLabel)
            : '已添加照片画面描述'
        )
      );
      info.appendChild(
        makeEl(
          doc,
          'span',
          'st-cp-fb-attachment-desc',
          composer.photoDesc.trim() || '点击可补充照片描述或更换照片'
        )
      );
      mainArea.appendChild(info);
      attachment.appendChild(mainArea);

      const actions = makeEl(doc, 'div', 'st-cp-fb-attachment-actions');
      actions.appendChild(
        buildButton(
          doc,
          'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost',
          '编辑照片或描述',
          openPhotoPickerSheet,
          'edit',
          15
        )
      );
      actions.appendChild(
        buildButton(
          doc,
          'st-cp-fb-iconbtn st-cp-fb-iconbtn--ghost',
          '移除照片或描述',
          () => {
            composer.photos = [];
            composer.photo = '';
            composer.photoDesc = '';
            rerenderSelf();
          },
          'close',
          16
        )
      );
      attachment.appendChild(actions);
      body.appendChild(attachment);
    }

    page.appendChild(body);

    const footer = makeEl(doc, 'div', 'st-cp-fb-newpost-footer');
    const photoToolBtn = makeEl(doc, 'button', 'st-cp-fb-photo-toolbtn');
    photoToolBtn.type = 'button';
    photoToolBtn.setAttribute('aria-label', '上传手机照片或填写画面描述');
    photoToolBtn.appendChild(createSvgIcon(doc, 'photo', 18, 1.9));
    photoToolBtn.appendChild(
      makeEl(doc, 'span', '', hasMediaAttachment ? '修改照片/描述' : '照片 / 描述')
    );
    photoToolBtn.addEventListener('click', openPhotoPickerSheet);
    footer.appendChild(photoToolBtn);

    const submitBtn = makeEl(
      doc,
      'button',
      'st-cp-fb-primary-button',
      composer.storyMode ? 'Share' : 'Post'
    );
    submitBtn.type = 'button';
    submitBtn.style.marginLeft = 'auto';
    const canSubmit = () =>
      !isGenerating && Boolean(
        composer.draft.trim()
        || (Array.isArray(composer.photos) && composer.photos.length > 0)
        || composer.photo
        || composer.photoDesc.trim()
      );
    submitBtn.disabled = !canSubmit();

    draft.addEventListener('input', () => {
      composer.draft = draft.value;
      submitBtn.disabled = !canSubmit();
    });

    submitBtn.addEventListener('click', () => {
      if (!canSubmit()) return;
      const outPhotos = Array.isArray(composer.photos) && composer.photos.length > 0
        ? composer.photos.slice(0, composer.storyMode ? 1 : 4)
        : (composer.photo ? [composer.photo] : []);
      const savedComposer = {
        ...composer,
        photos: [...outPhotos],
        extras: { ...composer.extras },
      };
      local.view = 'feed';
      local.composer = null;
      local.overlay = null;
      const restoreComposerDraft = () => {
        if (!local.composer) {
          local.composer = savedComposer;
          local.view = 'composer';
          rerenderSelf();
        }
      };
      const reqResetEpoch = resetEpoch;
      Promise.resolve(emit('onPublishFacebook', {
        storyMode: savedComposer.storyMode,
        text: savedComposer.draft.trim(),
        image: outPhotos[0] || '',
        images: outPhotos,
        alt: savedComposer.photoDesc.trim(),
        audience: savedComposer.audience,
        music: savedComposer.extras.music.trim(),
        taggedPeople: savedComposer.extras.taggedPeople.trim(),
        location: savedComposer.extras.location.trim(),
        feeling: savedComposer.extras.feeling.trim(),
        deliveryMode: 'silent_refresh',
      })).then((res) => {
        if (!res || res.aborted || resetEpoch !== reqResetEpoch) return;
        if (res.ok === false) restoreComposerDraft();
      }).catch(() => {
        if (resetEpoch !== reqResetEpoch) return;
        restoreComposerDraft();
      });
      rerenderSelf();
    });

    footer.appendChild(submitBtn);
    page.appendChild(footer);
    return { page, scrollEl: body };
  }

  /* ------------------------------------------------------------------------ *
   * In-App Overlays (strictly inside .st-cp-fb phone container)
   * ------------------------------------------------------------------------ */

  function buildOverlay(doc, state) {
    const ov = local.overlay;
    if (!ov) return null;

    const closeOverlay = () => {
      local.overlay = null;
      rerenderSelf();
    };

    if (ov.kind === 'postOptions') {
      const modal = makeEl(doc, 'div', 'st-cp-fb-modal');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-label', 'Post options');
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeOverlay();
      });

      const card = makeEl(doc, 'div', 'st-cp-fb-modal-card');
      const head = makeEl(doc, 'div', 'st-cp-fb-dialog-head');
      head.appendChild(makeEl(doc, 'h2', 'st-cp-fb-dialog-title', 'Post options'));
      head.appendChild(
        buildButton(doc, 'st-cp-fb-iconbtn st-cp-fb-dialog-close', 'Close', closeOverlay, 'close', 17)
      );
      card.appendChild(head);

      const body = makeEl(doc, 'div', 'st-cp-fb-dialog-body');
      const deletePostBtn = makeEl(doc, 'button', 'st-cp-fb-danger-button', 'Delete post · 删除这条动态');
      deletePostBtn.type = 'button';
      deletePostBtn.style.width = '100%';
      deletePostBtn.style.marginBottom = '8px';
      deletePostBtn.addEventListener('click', () => {
        const targetId = ov.postId;
        local.overlay = null;
        if (local.view === 'post' && local.postId === targetId) {
          local.view = 'feed';
          local.postId = '';
        }
        emit('onDeleteFacebookPost', { postId: targetId });
      });
      body.appendChild(deletePostBtn);

      const hideBtn = makeEl(doc, 'button', 'st-cp-fb-secondary-button', 'Hide this post · 仅暂时隐藏');
      hideBtn.type = 'button';
      hideBtn.style.width = '100%';
      hideBtn.addEventListener('click', () => {
        local.hiddenPosts.add(ov.postId);
        local.overlay = null;
        if (local.view === 'post' && local.postId === ov.postId) local.view = 'feed';
        rerenderSelf();
      });
      body.appendChild(hideBtn);

      card.appendChild(body);
      modal.appendChild(card);
      return modal;
    }

    if (ov.kind === 'lightbox') {
      const box = makeEl(doc, 'div', 'st-cp-fb-lightbox');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', ov.isStory ? 'Story viewer' : 'Media viewer');

      const head = makeEl(doc, 'div', 'st-cp-fb-lightbox-head');
      const meta = makeEl(doc, 'div', 'st-cp-fb-lightbox-meta');
      if (ov.authorName) meta.appendChild(makeEl(doc, 'div', 'st-cp-fb-lightbox-name', ov.authorName));
      if (ov.time) meta.appendChild(makeEl(doc, 'div', 'st-cp-fb-lightbox-time', ov.time));
      head.appendChild(meta);
      head.appendChild(
        buildButton(doc, 'st-cp-fb-iconbtn', 'Close viewer', closeOverlay, 'close', 18)
      );
      box.appendChild(head);

      const body = makeEl(doc, 'div', 'st-cp-fb-lightbox-body');
      body.addEventListener('click', (e) => {
        if (e.target === body) closeOverlay();
      });

      if (ov.image?.url) {
        const img = doc.createElement('img');
        img.src = ov.image.url;
        img.alt = ov.image.alt || 'Photo';
        img.referrerPolicy = 'no-referrer';
        body.appendChild(img);
      } else {
        body.appendChild(createSvgIcon(doc, 'photo', 48, 1.5));
      }

      if (ov.caption || ov.image?.alt) {
        body.appendChild(
          makeEl(doc, 'div', 'st-cp-fb-lightbox-caption', ov.caption || ov.image?.alt)
        );
      }
      box.appendChild(body);
      return box;
    }

    if (ov.kind === 'mediaSheet') {
      if (typeof ov.draftPhoto !== 'string') ov.draftPhoto = local.composer?.photo || '';
      if (typeof ov.draftDesc !== 'string') ov.draftDesc = local.composer?.photoDesc || '';

      const sheet = makeEl(doc, 'div', 'st-cp-fb-sheet');
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-label', '添加照片或画面描述');
      sheet.addEventListener('click', (e) => {
        if (e.target === sheet) closeOverlay();
      });

      const panel = makeEl(doc, 'div', 'st-cp-fb-sheet-panel');
      const head = makeEl(doc, 'div', 'st-cp-fb-dialog-head');
      head.appendChild(makeEl(doc, 'h2', 'st-cp-fb-dialog-title', '添加照片 / 画面描述'));
      head.appendChild(
        buildButton(doc, 'st-cp-fb-iconbtn st-cp-fb-dialog-close', 'Close media picker', closeOverlay, 'close', 17)
      );
      panel.appendChild(head);

      const form = makeEl(doc, 'form', 'st-cp-fb-dialog-body');

      const isStorySheet = Boolean(local.composer?.storyMode);
      const maxSheetPhotos = isStorySheet ? 1 : 4;
      if (!Array.isArray(ov.draftPhotos)) {
        ov.draftPhotos = ov.draftPhoto ? [ov.draftPhoto] : [];
      }

      const fileInput = doc.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      if (!isStorySheet) {
        fileInput.multiple = true;
        fileInput.setAttribute('multiple', 'multiple');
      }
      fileInput.className = 'st-cp-sr-only';
      fileInput.tabIndex = -1;
      form.appendChild(fileInput);

      const uploadRow = makeEl(doc, 'div', 'st-cp-fb-photo-upload-row');
      const uploadBtn = makeEl(doc, 'button', 'st-cp-fb-photo-upload-btn');
      uploadBtn.type = 'button';
      uploadBtn.disabled = Boolean(ov.uploading);
      uploadBtn.appendChild(createSvgIcon(doc, 'upload', 16, 2));
      const btnText = ov.uploading
        ? '正在读取压缩…'
        : isStorySheet
          ? (ov.draftPhotos.length > 0 ? '更换手机相册照片' : '上传手机相册照片')
          : (ov.draftPhotos.length >= maxSheetPhotos
              ? '已满 4 张（点击重新选择）'
              : ov.draftPhotos.length > 0
                ? `继续添加照片（${ov.draftPhotos.length}/4）`
                : '上传手机相册照片（最多 4 张）');
      uploadBtn.appendChild(makeEl(doc, 'span', '', btnText));
      uploadBtn.addEventListener('click', () => {
        if (!ov.uploading) fileInput.click();
      });
      uploadRow.appendChild(uploadBtn);
      form.appendChild(uploadRow);

      if (ov.draftPhotos.length > 0) {
        ov.draftPhotos.forEach((photoSrc, pIdx) => {
          const previewCard = makeEl(doc, 'div', 'st-cp-fb-photo-preview-card');
          const previewImg = doc.createElement('img');
          previewImg.src = photoSrc;
          previewImg.alt = ov.draftDesc.trim() || `已选照片预览 ${pIdx + 1}`;
          previewImg.referrerPolicy = 'no-referrer';
          previewCard.appendChild(previewImg);

          const clearPhotoBtn = makeEl(
            doc,
            'button',
            'st-cp-fb-photo-preview-clear',
            ov.draftPhotos.length > 1 ? `移除第 ${pIdx + 1} 张` : '移除照片'
          );
          clearPhotoBtn.type = 'button';
          clearPhotoBtn.addEventListener('click', () => {
            ov.draftPhotos.splice(pIdx, 1);
            ov.draftPhoto = ov.draftPhotos[0] || '';
            ov.error = '';
            rerenderSelf();
          });
          previewCard.appendChild(clearPhotoBtn);
          form.appendChild(previewCard);
        });
      }

      form.appendChild(makeEl(doc, 'label', 'st-cp-fb-cache-field', '照片画面描述（可只写描述不传图）'));
      const descInput = makeEl(doc, 'textarea', 'st-cp-fb-photo-desc-input');
      descInput.rows = 3;
      descInput.maxLength = 300;
      descInput.placeholder = '例如：落地窗外的晚霞与两杯冰美式（不传真图也会生成画面卡片，传图后补充描述可让角色看懂照片）…';
      descInput.setAttribute('aria-label', '照片画面描述');
      descInput.setAttribute('data-fb-focus', 'media-sheet-desc');
      descInput.value = ov.draftDesc;
      descInput.addEventListener('input', () => {
        ov.draftDesc = descInput.value;
        if (ov.error) {
          ov.error = '';
          errEl.hidden = true;
        }
      });
      form.appendChild(descInput);

      form.appendChild(
        makeEl(
          doc,
          'p',
          'st-cp-fb-photo-hint',
          '支持单独上传手机照片、单独填写画面描述，或两者同时使用。'
        )
      );

      const errEl = makeEl(doc, 'p', 'st-cp-fb-sheet-error', ov.error || '');
      errEl.hidden = !ov.error;
      form.appendChild(errEl);

      fileInput.addEventListener('change', async () => {
        const chosen = Array.from(fileInput.files || []).filter(Boolean);
        fileInput.value = '';
        if (chosen.length === 0) return;
        ov.uploading = true;
        ov.error = '';
        rerenderSelf();
        try {
          const baseList = (isStorySheet || ov.draftPhotos.length >= maxSheetPhotos)
            ? []
            : ov.draftPhotos.slice();
          const remain = Math.max(1, maxSheetPhotos - baseList.length);
          for (const f of chosen.slice(0, remain)) {
            const compressed = await compressFacebookPhotoFile(doc, f);
            if (compressed && !baseList.includes(compressed)) {
              baseList.push(compressed);
            }
          }
          ov.draftPhotos = baseList.slice(0, maxSheetPhotos);
          ov.draftPhoto = ov.draftPhotos[0] || '';
        } catch (err) {
          ov.error = err instanceof Error ? err.message : '读取手机照片失败';
        } finally {
          ov.uploading = false;
          if (local.overlay === ov) rerenderSelf();
        }
      });

      const submitBtn = makeEl(
        doc,
        'button',
        'st-cp-fb-primary-button',
        local.composer?.storyMode ? '添加到快拍' : '添加到动态'
      );
      submitBtn.type = 'submit';
      submitBtn.style.width = '100%';
      submitBtn.disabled = Boolean(ov.uploading);
      form.appendChild(submitBtn);

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (ov.uploading) return;
        const cleanPhotos = (Array.isArray(ov.draftPhotos) ? ov.draftPhotos : (ov.draftPhoto ? [ov.draftPhoto] : []))
          .map((u) => safeFacebookUrl(u))
          .filter(Boolean)
          .slice(0, maxSheetPhotos);
        const cleanDesc = ov.draftDesc.trim();
        if (cleanPhotos.length === 0 && !cleanDesc) {
          ov.error = '请上传手机照片，或填写照片画面描述。';
          errEl.textContent = ov.error;
          errEl.hidden = false;
          return;
        }
        if (local.composer) {
          local.composer.photos = cleanPhotos;
          local.composer.photo = cleanPhotos[0] || '';
          local.composer.photoDesc = cleanDesc;
        }
        closeOverlay();
      });

      panel.appendChild(form);
      sheet.appendChild(panel);
      return sheet;
    }

    if (ov.kind === 'cacheEditor') {
      const modal = makeEl(doc, 'div', 'st-cp-fb-modal');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-label', ov.ownProfile ? 'Edit profile' : 'Manage cache');
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeOverlay();
      });

      const card = makeEl(doc, 'div', 'st-cp-fb-modal-card');
      const head = makeEl(doc, 'div', 'st-cp-fb-dialog-head');
      const titleEl = makeEl(
        doc,
        'h2',
        'st-cp-fb-dialog-title',
        ov.ownProfile ? 'Edit profile' : ov.selectedKey ? 'Edit cache record' : 'Manage cache'
      );
      head.appendChild(titleEl);
      head.appendChild(
        buildButton(doc, 'st-cp-fb-iconbtn st-cp-fb-dialog-close', 'Close editor', closeOverlay, 'close', 17)
      );
      card.appendChild(head);

      const body = makeEl(doc, 'div', 'st-cp-fb-dialog-body');
      const footer = makeEl(doc, 'div', 'st-cp-fb-dialog-footer');

      const records = getFacebookCacheRecords(state, ov.category);
      const selectedItem = ov.selectedKey ? records.find((r) => r.key === ov.selectedKey) || null : null;

      if (!selectedItem) {
        body.appendChild(makeEl(doc, 'p', 'st-cp-fb-cache-note', 'Facebook data for this chat'));
        const catSelect = makeEl(doc, 'select', 'st-cp-fb-cache-input');
        catSelect.setAttribute('aria-label', 'Cache category');
        for (const [val, label] of Object.entries(CACHE_SECTIONS)) {
          const opt = makeEl(doc, 'option', '', label);
          opt.value = val;
          opt.selected = ov.category === val;
          catSelect.appendChild(opt);
        }
        catSelect.addEventListener('change', () => {
          ov.category = catSelect.value;
          ov.selectedKey = '';
          ov.error = '';
          rerenderSelf();
        });
        body.appendChild(catSelect);

        if (records.length === 0) {
          body.appendChild(makeEl(doc, 'p', 'st-cp-fb-cache-note', 'No saved records in this category.'));
        } else {
          for (const item of records) {
            const rec = item.record;
            const label =
              ov.category === 'profiles'
                ? rec.name
                : (rec.text || '').trim().replace(/\s+/g, ' ').slice(0, 64) || 'Media';
            const authorName = findFacebookPerson(state, rec.author || rec.actor)?.name || '';
            const detail = [authorName, item.depth ? 'Reply' : '', item.postId, rec.id]
              .filter(Boolean)
              .join(' · ');
            const row = buildButton(doc, 'st-cp-fb-cache-record', label, () => {
              ov.selectedKey = item.key;
              ov.error = '';
              rerenderSelf();
            });
            row.appendChild(makeEl(doc, 'strong', '', label));
            row.appendChild(makeEl(doc, 'small', '', detail));
            body.appendChild(row);
          }
        }
        const closeBtn = makeEl(doc, 'button', 'st-cp-fb-secondary-button', 'Close');
        closeBtn.type = 'button';
        closeBtn.addEventListener('click', closeOverlay);
        footer.appendChild(closeBtn);
      } else {
        const fields = getFacebookCacheFields(ov.category, selectedItem);
        const base = getFacebookCacheValues(ov.category, selectedItem);
        const form = makeEl(doc, 'form', 'st-cp-fb-cache-form');
        const controls = {};

        for (const [fieldKey, label, kind, limit] of fields) {
          const wrap = makeEl(
            doc,
            'label',
            kind === 'checkbox' ? 'st-cp-fb-cache-field st-cp-fb-cache-check' : 'st-cp-fb-cache-field'
          );
          wrap.appendChild(makeEl(doc, 'span', '', label));

          const tag = Array.isArray(kind)
            ? 'select'
            : kind === 'long' || kind === 'urls'
              ? 'textarea'
              : 'input';
          const control = makeEl(doc, tag, 'st-cp-fb-cache-input');
          if (Array.isArray(kind)) {
            for (const optVal of kind) {
              const opt = makeEl(doc, 'option', '', optVal);
              opt.value = optVal;
              opt.selected = base[fieldKey] === optVal;
              control.appendChild(opt);
            }
          } else if (kind === 'checkbox') {
            control.type = 'checkbox';
            control.checked = Boolean(base[fieldKey]);
          } else if (tag === 'input') {
            control.type = kind === 'number' ? 'number' : kind === 'url' ? 'url' : 'text';
            control.value = base[fieldKey] ?? '';
          } else {
            control.rows = kind === 'urls' ? 3 : 3;
            control.value = base[fieldKey] ?? '';
          }
          if (limit && tag !== 'select' && kind !== 'checkbox') {
            control.maxLength = limit;
          }
          controls[fieldKey] = control;
          wrap.appendChild(control);
          form.appendChild(wrap);
        }

        const errEl = makeEl(doc, 'p', 'st-cp-fb-cache-error', ov.error || '');
        errEl.setAttribute('role', 'alert');
        errEl.hidden = !ov.error;
        form.appendChild(errEl);

        const handleSave = (e) => {
          e.preventDefault();
          const values = Object.fromEntries(
            Object.entries(controls).map(([k, ctrl]) => [
              k,
              ctrl.type === 'checkbox' ? Boolean(ctrl.checked) : ctrl.value,
            ])
          );
          try {
            // Pre-validate locally before emitting to host so validation errors stay in-modal.
            applyFacebookCacheEdit(state, {
              type: ov.category,
              key: selectedItem.key,
              base,
              values,
            });
            if (doc && doc.activeElement && card.contains(doc.activeElement) && typeof doc.activeElement.blur === 'function') {
              try { doc.activeElement.blur(); } catch { /* ignore */ }
            }
            local.overlay = null;
            const vmBefore = lastVm;
            emit('onEditFacebookCache', {
              type: ov.category,
              key: selectedItem.key,
              base,
              values,
            });
            if (lastVm === vmBefore) rerenderSelf();
          } catch (err) {
            ov.error = err instanceof Error ? err.message : String(err);
            errEl.textContent = ov.error;
            errEl.hidden = false;
          }
        };

        form.addEventListener('submit', handleSave);
        body.appendChild(form);

        const cancelBtn = makeEl(doc, 'button', 'st-cp-fb-secondary-button', 'Cancel');
        cancelBtn.type = 'button';
        cancelBtn.addEventListener('click', () => {
          if (ov.ownProfile) closeOverlay();
          else {
            ov.selectedKey = '';
            ov.error = '';
            rerenderSelf();
          }
        });

        const saveBtn = makeEl(doc, 'button', 'st-cp-fb-primary-button', 'Save');
        saveBtn.type = 'button';
        saveBtn.addEventListener('click', handleSave);
        footer.appendChild(cancelBtn);
        footer.appendChild(saveBtn);
      }

      card.appendChild(body);
      card.appendChild(footer);
      modal.appendChild(card);
      return modal;
    }

    return null;
  }

  /* ------------------------------------------------------------------------ *
   * Pull-to-Refresh Gesture (Feed only)
   * ------------------------------------------------------------------------ */

  function bindPullRefresh(scrollEl, indicator, isGenerating) {
    let pointerId = null;
    let startY = 0;
    let distance = 0;

    const reset = () => {
      pointerId = null;
      distance = 0;
      indicator.classList.remove('is-visible', 'is-ready');
      if (indicator.style && typeof indicator.style.setProperty === 'function') {
        indicator.style.setProperty('--fb-pull-offset', '100');
      }
    };

    scrollEl.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || scrollEl.scrollTop > 0 || isGenerating) return;
      pointerId = e.pointerId;
      startY = e.clientY;
      distance = 0;
    });

    scrollEl.addEventListener('pointermove', (e) => {
      if (pointerId !== e.pointerId) return;
      distance = Math.max(0, Math.min(100, e.clientY - startY));
      if (distance < 8) return;
      const progress = Math.min(1, distance / 72);
      if (indicator.style && typeof indicator.style.setProperty === 'function') {
        indicator.style.setProperty('--fb-pull-offset', String(100 - progress * 100));
      }
      indicator.classList.add('is-visible');
      indicator.classList.toggle('is-ready', progress === 1);
      if (e.cancelable) e.preventDefault();
    });

    scrollEl.addEventListener('pointerup', (e) => {
      if (pointerId !== e.pointerId) return;
      const shouldRefresh = distance >= 72;
      reset();
      if (shouldRefresh) {
        const payload = { kind: 'refresh', deliveryMode: 'silent_refresh' };
        if (local.feedScope === 'friends') payload.feedScope = 'friends';
        const sq = local.searchOpen ? local.searchQuery.trim() : '';
        if (sq) payload.searchQuery = sq;
        emit('onRefreshFacebook', payload);
      }
    });

    scrollEl.addEventListener('pointercancel', reset);
  }

  /* ------------------------------------------------------------------------ *
   * Main Render Entry
   * ------------------------------------------------------------------------ */

  function render(vm, callbacks) {
    const nextChatKey = str(vm?.chatKey || '').trim();
    if (lastChatKey && nextChatKey && lastChatKey !== nextChatKey) {
      resetEpoch += 1;
    }
    if (nextChatKey) lastChatKey = nextChatKey;
    lastVm = vm;
    lastCallbacks = isObj(callbacks) ? callbacks : {};
    const doc = resolveDoc();
    if (!doc) {
      throw new Error('Facebook UI requires a valid Document via getDoc().');
    }

    saveCurrentScroll();
    const focusInfo = captureFocus(doc);

    if (!rootEl || rootEl.ownerDocument !== doc) {
      rootEl = doc.createElement('section');
      rootEl.className = 'st-cp-app st-cp-fb';
      rootEl.setAttribute('aria-label', 'Facebook 社交');
    }

    const nextLang = vm?.prefs?.defaultLanguage === 'zh' ? 'zh' : 'en';
    if (local.defaultLang !== nextLang) {
      local.defaultLang = nextLang;
      local.translatedKeys.clear();
    }

    const rawFb = isObj(vm?.chatState?.apps?.facebook)
      ? vm.chatState.apps.facebook
      : isObj(vm?.facebook)
        ? vm.facebook
        : null;
    const viewerName =
      str(vm?.userName || vm?.chatState?.userName || rawFb?.viewer?.name || '玩家').trim() || '玩家';
    const state = rawFb
      ? normalizeFacebookState(rawFb, viewerName)
      : createFreshFacebookState(viewerName);
    lastState = state;
    const isGenerating = Boolean(vm?.isGenerating);

    if (local.view === 'post' && !findFacebookPost(state, local.postId)) {
      local.view = 'feed';
      local.postId = '';
    }

    rootEl.dataset.fbView = local.view;
    const children = [];
    let scrollEl = null;
    let scrollKey = local.view;

    if (local.view === 'post') {
      const post = findFacebookPost(state, local.postId);
      const built = buildDetailScreen(doc, state, post, isGenerating);
      children.push(built.fragment);
      scrollEl = built.scrollEl;
      scrollKey = `post:${post.id}`;
    } else if (local.view === 'composer') {
      const built = buildComposerScreen(doc, state, isGenerating);
      children.push(built.page);
      scrollEl = built.scrollEl;
      scrollKey = 'composer';
    } else {
      children.push(buildGlobalHeader(doc, state, isGenerating));
      scrollEl = makeEl(doc, 'div', 'st-cp-fb-scroll');

      if (local.view === 'feed') {
        scrollEl.appendChild(buildFeedView(doc, state, isGenerating));
      } else if (local.view === 'reels') {
        scrollEl.appendChild(buildReelsView(doc, state, isGenerating));
      } else if (local.view === 'friends') {
        scrollEl.appendChild(buildFriendsView(doc, state, isGenerating));
      } else if (local.view === 'notifications') {
        scrollEl.appendChild(buildNotificationsView(doc, state, isGenerating));
      } else if (local.view === 'profile') {
        scrollKey = `profile:${local.profileId || state.viewer.id}`;
        scrollEl.appendChild(buildProfileView(doc, state, isGenerating));
      }

      children.push(scrollEl);
      children.push(buildGlobalTabs(doc, state));

      if (local.view === 'feed') {
        const indicator = makeEl(doc, 'div', 'st-cp-fb-pull-indicator');
        indicator.setAttribute('aria-hidden', 'true');
        indicator.appendChild(createPullSvg(doc));
        bindPullRefresh(scrollEl, indicator, isGenerating);
        children.push(indicator);
      }
    }

    const overlayEl = buildOverlay(doc, state);
    if (overlayEl) children.push(overlayEl);

    rootEl.replaceChildren(...children);
    if (scrollEl) restoreScroll(scrollEl, scrollKey);
    restoreFocus(doc, focusInfo);
    return rootEl;
  }

  return {
    render,
    resetState,
  };
}
