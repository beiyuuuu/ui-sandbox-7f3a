/**
 * 赛博小手机 (Cyber Phone) · 通用多段双语 `⟡...⟡` 拆分与无损清洗工具
 *
 * 统一供 X、Facebook、Reddit、微信朋友圈、iMessage、微博、备忘录与生图桥接复用：
 * - 支持单对 `Original⟡中文译文⟡` 与多段逐句成对 `Line 1⟡第一段⟡\nLine 2⟡第二段⟡`；
 * - 自动保留段落空行 `\n\n` 与单行换行 `\n`；
 * - 兜底截断未闭合的尾部单边 `⟡半截译文`，确保 UI 与生图提示词永远不裸露 `⟡`。
 */

export function splitMultiPairBilingualText(text) {
  const value = String(text ?? '');
  if (!value.includes('⟡')) {
    return { original: value, translation: '', hasTranslation: false };
  }
  const origParts = [];
  const trParts = [];
  let cursor = 0;
  while (cursor < value.length) {
    const start = value.indexOf('⟡', cursor);
    if (start < 0) {
      origParts.push(value.slice(cursor));
      break;
    }
    const beforeChunk = value.slice(cursor, start);
    origParts.push(beforeChunk);
    const end = value.indexOf('⟡', start + 1);
    if (end < 0) {
      const unclosed = value.slice(start + 1).trim();
      const hasPriorOrig = origParts.some((p) => p.trim().length > 0);
      if (hasPriorOrig && unclosed) {
        trParts.push({ text: unclosed, gap: beforeChunk });
      } else if (unclosed) {
        origParts.push(unclosed);
      }
      break;
    }
    const trChunk = value.slice(start + 1, end);
    if (trChunk.trim()) {
      trParts.push({ text: trChunk.trim(), gap: beforeChunk });
    }
    cursor = end + 1;
  }

  let mergedOriginal = '';
  for (const piece of origParts) {
    if (!piece) continue;
    if (!mergedOriginal) {
      mergedOriginal = piece;
    } else if (/^[ \t]*[\r\n]/.test(piece) || /[\r\n][ \t]*$/.test(mergedOriginal)) {
      mergedOriginal = `${mergedOriginal.replace(/[ \t]+$/, '')}${piece.replace(/^[ \t]+(?=[\r\n])/, '')}`;
    } else if (/\s$/.test(mergedOriginal) || /^\s/.test(piece)) {
      mergedOriginal = `${mergedOriginal.replace(/[ \t]+$/, '')} ${piece.replace(/^[ \t]+/, '')}`;
    } else {
      mergedOriginal += piece;
    }
  }
  mergedOriginal = mergedOriginal.replace(/⟡+/g, '');

  if (trParts.length === 0) {
    return {
      original: mergedOriginal.replace(/^[ \t]+|[ \t]+$/g, ''),
      translation: '',
      hasTranslation: false,
    };
  }

  let mergedTranslation = '';
  for (let i = 0; i < trParts.length; i += 1) {
    const item = trParts[i];
    if (i === 0) {
      mergedTranslation = item.text;
    } else if (/\n\s*\n/.test(item.gap)) {
      mergedTranslation += `\n\n${item.text}`;
    } else if (/[\r\n]/.test(item.gap)) {
      mergedTranslation += `\n${item.text}`;
    } else {
      const sep = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]$/.test(mergedTranslation) ? '' : ' ';
      mergedTranslation += `${sep}${item.text}`;
    }
  }

  if (!mergedOriginal.trim()) {
    return { original: mergedTranslation, translation: '', hasTranslation: false };
  }

  return {
    original: mergedOriginal.replace(/^[ \t]+|[ \t]+$/g, ''),
    translation: mergedTranslation,
    hasTranslation: true,
  };
}

/**
 * Formats bilingual text cleanly for downstream prompt contexts (e.g. `media_tagger` / Notes)
 * with zero raw `⟡` markers.
 */
export function formatCleanBilingualContext(text, { both = false, preferTranslation = true } = {}) {
  const raw = String(text ?? '');
  if (!raw) return '';
  if (!raw.includes('⟡')) return raw.trim();
  const parts = splitMultiPairBilingualText(raw);
  const orig = parts.original.trim();
  const tr = parts.translation.trim();
  if (!parts.hasTranslation || !tr) return orig;
  if (both && orig && orig !== tr) {
    return `${tr} (${orig})`;
  }
  return preferTranslation ? (tr || orig) : (orig || tr);
}
