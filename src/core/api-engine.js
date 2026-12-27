let isDispatchingTurn = false;

export function redactSensitiveText(text) {
  return String(text || '')
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/\bpst-[A-Za-z0-9_\-]{12,}\b/g, 'pst-[REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_\-]{10,}\b/g, 'sk-[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z\-_]{20,}\b/g, 'AIza[REDACTED]');
}

export function detectCurrentChatSource(context) {
  const source = context?.chatCompletionSettings?.chat_completion_source;
  if (typeof source === 'string' && source.trim()) {
    return source.trim();
  }
  return '';
}

const HOST_REASONING_EFFORT_SET = new Set(['auto', 'min', 'low', 'medium', 'high', 'max']);

const REASONING_EFFORT_LABELS = {
  follow: '跟随酒馆主设置',
  auto: '自动 (auto)',
  min: '最低 (min)',
  low: '低 (low)',
  medium: '中 (medium)',
  high: '高 (high)',
  max: '最高 (max)',
};

export function normalizeReasoningEffort(raw) {
  const val = String(raw || '').trim().toLowerCase();
  return HOST_REASONING_EFFORT_SET.has(val) ? val : 'follow';
}

export function formatReasoningEffortLabel(raw) {
  const key = normalizeReasoningEffort(raw);
  return REASONING_EFFORT_LABELS[key] || REASONING_EFFORT_LABELS.follow;
}

function normalizePhoneApiMode(mode, customModel) {
  if (mode === 'custom_model') return 'custom_model';
  if (mode === 'proxy_preset') return String(customModel || '').trim() ? 'custom_model' : 'main';
  return 'main';
}

/**
 * AI 助手独立算力路由：`aiApiConfig.mode === 'follow_phone'` 时跟随社交刷帖卡（`prefs.apiConfig`），
 * 若 AI 助手单独指定了非 `follow` 的思维强度，也可在跟随刷帖卡模型的同时覆盖思维强度。绝不读取或存储任何 API Key。
 */
export function resolveAiApiConfig(prefs) {
  const phoneModel = String(prefs?.apiConfig?.customModel || '');
  const phoneEffort = normalizeReasoningEffort(prefs?.apiConfig?.reasoningEffort);
  const phone = {
    mode: normalizePhoneApiMode(prefs?.apiConfig?.mode, phoneModel),
    customModel: phoneModel,
    reasoningEffort: phoneEffort,
  };
  const ai = prefs?.aiApiConfig;
  const aiModeRaw = ai?.mode;
  const aiEffort = normalizeReasoningEffort(ai?.reasoningEffort);
  if (!ai || !aiModeRaw || aiModeRaw === 'follow_phone') {
    return {
      ...phone,
      reasoningEffort: aiEffort !== 'follow' ? aiEffort : phone.reasoningEffort,
    };
  }
  const aiModel = String(ai.customModel || '');
  const resolvedMode = normalizePhoneApiMode(aiModeRaw, aiModel);
  return {
    mode: resolvedMode,
    customModel: aiModel,
    reasoningEffort: aiEffort,
  };
}

export function describeAiApiConfig(aiApiConfig, phoneApiConfig) {
  const mode = aiApiConfig?.mode || 'follow_phone';
  const aiEffort = normalizeReasoningEffort(aiApiConfig?.reasoningEffort);
  if (mode === 'follow_phone') {
    const baseDesc = describeApiConfig(phoneApiConfig);
    if (aiEffort !== 'follow') {
      return `跟随社交刷帖卡（${baseDesc}） · AI 专属思维强度：${formatReasoningEffortLabel(aiEffort)}`;
    }
    return `跟随社交刷帖卡（${baseDesc}）`;
  }
  return `AI 助手专属：${describeApiConfig(aiApiConfig)}`;
}

export function describeApiConfig(apiConfig) {
  const model = String(apiConfig?.customModel || '').trim();
  const mode = normalizePhoneApiMode(apiConfig?.mode, model);
  const effort = normalizeReasoningEffort(apiConfig?.reasoningEffort);
  const effortSuffix = effort !== 'follow' ? ` · 思维强度：${formatReasoningEffortLabel(effort)}` : '';
  if (mode === 'custom_model') {
    const base = model ? `跟随主 API · 仅切换模型：${model}` : '跟随主 API · 仅切换模型（待填写模型名）';
    return `${base}${effortSuffix}`;
  }
  return `完全跟随主 API 与主模型${effortSuffix}`;
}

const AI_FAMILY_PRESET_SCOPES = new Set(['ai', 'ai_user', 'ai_meta', 'ai_dossier']);

/**
 * Resolves the effective API routing config for a specific preset `scopeId`.
 * Priority:
 *   1. Explicit per-preset override in `prefs.presetApiOverrides[scopeId]` when `enabled === true`
 *   2. AI family card (`resolveAiApiConfig(prefs)`) for `ai_user` / `ai_meta` / `ai_dossier`
 *   3. Default social phone card (`prefs.apiConfig`) for all other scopes
 */
export function resolvePresetApiConfig(prefs, scopeId = '') {
  const key = String(scopeId || '').trim();
  const fallback = AI_FAMILY_PRESET_SCOPES.has(key)
    ? resolveAiApiConfig(prefs)
    : {
        mode: normalizePhoneApiMode(prefs?.apiConfig?.mode, prefs?.apiConfig?.customModel),
        customModel: String(prefs?.apiConfig?.customModel || ''),
        reasoningEffort: normalizeReasoningEffort(prefs?.apiConfig?.reasoningEffort),
      };

  const ov = key && prefs?.presetApiOverrides && typeof prefs.presetApiOverrides === 'object'
    ? prefs.presetApiOverrides[key]
    : null;
  if (!ov || ov.enabled !== true) {
    return fallback;
  }

  const ovModel = String(ov.customModel || '').trim();
  const ovMode = normalizePhoneApiMode(ov.mode, ovModel);
  const ovEffort = normalizeReasoningEffort(ov.reasoningEffort);
  return {
    mode: ovMode,
    customModel: ovMode === 'custom_model' ? ovModel : '',
    reasoningEffort: ovEffort !== 'follow' ? ovEffort : fallback.reasoningEffort,
  };
}

export function describePresetApiConfig(prefs, scopeId = '', scopeLabel = '') {
  const key = String(scopeId || '').trim();
  const ov = key && prefs?.presetApiOverrides && typeof prefs.presetApiOverrides === 'object'
    ? prefs.presetApiOverrides[key]
    : null;
  if (ov && ov.enabled === true) {
    const tag = scopeLabel ? `预设专属路由（${scopeLabel}）` : `预设专属路由（${key}）`;
    return `${tag}：${describeApiConfig(ov)}`;
  }
  if (AI_FAMILY_PRESET_SCOPES.has(key)) {
    return describeAiApiConfig(prefs?.aiApiConfig, prefs?.apiConfig);
  }
  return describeApiConfig(prefs?.apiConfig);
}

function flattenPromptsForHost(orderedPrompts) {
  const list = Array.isArray(orderedPrompts) ? orderedPrompts : [];
  const hasAssistantTurn = list.some((item) => item && item.role === 'assistant' && typeof item.content === 'string');
  const systemParts = [];
  const userParts = [];
  for (const item of list) {
    if (!item || typeof item.content !== 'string') continue;
    if (item.role === 'system') {
      systemParts.push(item.content);
    } else if (hasAssistantTurn) {
      // 多轮对话（如 AI 助手）降级为单条文本时保留说话人，避免上下文糊成一团
      userParts.push(`${item.role === 'assistant' ? 'AI' : '用户'}：${item.content}`);
    } else {
      userParts.push(item.content);
    }
  }
  return {
    systemPrompt: systemParts.join('\n\n'),
    userPrompt: userParts.join('\n\n'),
  };
}

function extractTextFromGenerationResult(result) {
  if (typeof result === 'string') return result;
  if (result && typeof result === 'object') {
    if (typeof result.content === 'string') return result.content;
    if (typeof result.text === 'string') return result.text;
    if (typeof result.message === 'string') return result.message;
  }
  return '';
}

function isNonRetryableUpstreamApiError(msg) {
  if (!msg) return true;
  return (
    /\b(401|402|403|404|408|409|413|429|500|502|503|504|520|522|524)\b/.test(msg)
    || msg.includes('timeout')
    || msg.includes('timed out')
    || msg.includes('abort')
    || msg.includes('cancel')
    || msg.includes('rate limit')
    || msg.includes('too many requests')
    || msg.includes('quota')
    || msg.includes('insufficient')
    || msg.includes('credit balance')
    || msg.includes('balance is too low')
    || msg.includes('billing')
    || msg.includes('payment required')
    || msg.includes('unauthorized')
    || msg.includes('forbidden')
    || msg.includes('api key')
    || msg.includes('authentication')
    || msg.includes('network')
    || msg.includes('failed to fetch')
    || msg.includes('econnreset')
    || msg.includes('econnrefused')
    || msg.includes('socket hang up')
    || msg.includes('overloaded')
    || msg.includes('context_length')
    || msg.includes('context length')
    || msg.includes('maximum context')
    || msg.includes('max context')
    || msg.includes('prompt is too long')
    || msg.includes('too many tokens')
    || msg.includes('reduce the length')
    || msg.includes('token limit')
    || msg.includes('input length')
    || msg.includes('exceeds the model')
    || msg.includes('content_filter')
    || msg.includes('content filter')
    || msg.includes('content_policy')
    || msg.includes('content policy')
    || msg.includes('safety')
    || msg.includes('moderation')
    || msg.includes('blocked by')
    || msg.includes('model_not_found')
    || msg.includes('model not found')
    || msg.includes('does not exist')
    || msg.includes('unknown model')
    || msg.includes('invalid model')
    || msg.includes('no endpoints found')
    || msg.includes('decommissioned')
  );
}

function shouldRetryCustomModelWithSource(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  if (isNonRetryableUpstreamApiError(msg)) return false;
  return (
    msg.includes('chat_completion_source')
    || msg.includes('api_source')
    || msg.includes('custom_api')
    || msg.includes('source')
    || (msg.includes('provider') && (msg.includes('required') || msg.includes('missing') || msg.includes('invalid')))
  );
}

function shouldFallbackWithoutSamplingPatch(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  if (isNonRetryableUpstreamApiError(msg)) {
    return false;
  }
  if (msg.includes('custom_api') || msg.includes('apiurl')) {
    return true;
  }
  const mentionsSamplingField = /\b(max_tokens|temperature|top_p|frequency_penalty|presence_penalty)\b/.test(msg);
  const hasParamRejectionQualifier =
    /(unsupported|unknown|unrecognized|not\s+supported|not\s+permitted|not\s+allowed|does\s+not\s+support|extra\s+inputs|additional\s+properties|unexpected\s+(?:field|parameter|property|keyword|argument)|invalid\s+(?:parameter|field|option|argument|value))/.test(msg);
  if (mentionsSamplingField && hasParamRejectionQualifier) {
    return true;
  }
  return (
    msg.includes('unsupported parameter')
    || msg.includes('unknown parameter')
    || msg.includes('unknown field')
    || msg.includes('unrecognized field')
    || msg.includes('unrecognized parameter')
    || msg.includes('extra inputs are not permitted')
    || msg.includes('additional properties are not allowed')
  );
}

function buildSamplingPatch(sampling) {
  if (!sampling || typeof sampling !== 'object') return null;
  const patch = {};
  const addNum = (val, key) => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      patch[key] = val;
    }
  };
  addNum(sampling.temperature, 'temperature');
  addNum(sampling.topP ?? sampling.top_p, 'top_p');
  addNum(sampling.frequencyPenalty ?? sampling.frequency_penalty, 'frequency_penalty');
  addNum(sampling.presencePenalty ?? sampling.presence_penalty, 'presence_penalty');
  addNum(sampling.maxTokens ?? sampling.max_tokens, 'max_tokens');
  return Object.keys(patch).length > 0 ? patch : null;
}

/**
 * When SillyTavern-Horae is loaded in the host window, its `CHAT_COMPLETION_PROMPT_READY`
 * listener (`onPromptReady`) injects `<horae>` tag instructions on real non-dryRun requests
 * unless it sees Horae's own internal no-context marker `[HORAE_INTERNAL:NO_CONTEXT_INJECTION:...]`.
 * Horae strips that marker cleanly and skips injection. Only attach when `globalThis.Horae` exists
 * so users without Horae never send the marker string to the LLM.
 */
const MAX_VISION_FETCH_BYTES = 6 * 1024 * 1024;

function encodeUint8ToBase64(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) return '';
  if (typeof globalThis.Buffer === 'function') {
    return globalThis.Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return typeof globalThis.btoa === 'function' ? globalThis.btoa(binary) : '';
}

function sniffImageMimeFromBytes(bytes, headerMime = '', urlHint = '') {
  if (bytes instanceof Uint8Array && bytes.length >= 12) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
    if (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
      && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return 'image/gif';
  }
  const cleanHeader = String(headerMime || '').split(';')[0].trim().toLowerCase();
  if (/^image\/(jpeg|png|webp|gif)$/.test(cleanHeader)) return cleanHeader;
  if (cleanHeader === 'image/jpg') return 'image/jpeg';
  const extMatch = /\.(webp|png|jpe?g|gif)(?:[?#]|$)/i.exec(String(urlHint || ''));
  if (extMatch) {
    const ext = extMatch[1].toLowerCase();
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    return `image/${ext}`;
  }
  return 'image/png';
}

function scrubVisionPromptTextForFallback(rawContent) {
  if (typeof rawContent !== 'string' || !rawContent) return rawContent;
  let txt = rawContent;
  if (txt.trim() === '请查看我发送的图片并详细回应。') {
    return '[我发送了图片，但当前模型为纯文本通道无法直接接收图像，请自然礼貌地说明当前无法直接看图，并请我用文字描述画面内容或复制图内文字]';
  }
  txt = txt
    .replace(
      /\[玩家发来了一张真实图片（见多模态附图#\d+）[^\]]*\]/g,
      '[玩家发来了一张照片（当前纯文本模型通道无法直接查看原图画面，请结合当前聊天语境自然接话或顺口问一句拍了什么，切勿脱离角色说系统报错）]'
    )
    .replace(/（已同步附上真实原图：见多模态附图#\d+[^）]*）/g, '')
    .replace(
      /（对应多模态附图#\d+\s*·\s*玩家已发出待你回复的真实[^）]*）/g,
      '（玩家刚发来待回复的照片，当前纯文本通道无法直接查看原图，请结合文字或语境自然回应）'
    )
    .replace(/（对应多模态附图#\d+[^）]*）/g, '')
    .replace(/（其中待回复消息包含真实图片：见多模态附图#[^）]*）/g, '')
    .replace(/\n?（附图序号区分：多模态附图#[^）]*）/g, '')
    .replace(/\n?\[系统提示：[^\]]*切勿猜测读取失败的图片内容\]/g, '');
  return txt;
}

function normalizeInlineImageDetail(raw) {
  const v = String(raw || '').trim().toLowerCase();
  return (v === 'low' || v === 'high' || v === 'auto') ? v : 'auto';
}

/**
 * Serializes resolved `RolePrompt.image` fields into standard OpenAI Chat Completion multimodal
 * `content` part arrays (`[{ type: 'text', text }, { type: 'image_url', image_url: { url, detail } }]`)
 * right before invoking `TavernHelper.generateRaw`.
 *
 * Why this is mandatory:
 * In JS-Slash-Runner (`TavernHelper.generateRaw`), `handleCustomPath` creates messages from
 * `ordered_prompts` via `Message.createAsync(source.role, source.content, ...)` and silently ignores
 * `source.image`. Passing standard OpenAI content-part arrays in `content` passes cleanly through
 * `Message.createAsync` -> `ChatCompletion.getChat()` -> SillyTavern's `prompt-converters.js`
 * (which natively converts `image_url` parts for OpenAI, Claude, Gemini/MakerSuite, OpenRouter, etc.,
 * and triggers HTTP 400/422 fallback on pure-text backends like DeepSeek/vLLM).
 */
export function serializeVisionPromptsForTavernHelper(orderedPrompts, { detail = 'auto' } = {}) {
  if (!Array.isArray(orderedPrompts)) return [];
  const safeDetail = normalizeInlineImageDetail(detail);
  return orderedPrompts.map((m) => {
    if (!m || typeof m !== 'object') return m;
    const { image, fallbackContent: _fb, ...rest } = m;
    const imgs = (Array.isArray(image) ? image : (image ? [image] : []))
      .map((u) => (typeof u === 'string' ? u.trim() : ''))
      .filter(Boolean);
    if (imgs.length === 0 || rest.role === 'system') {
      return rest;
    }
    const parts = [];
    if (typeof rest.content === 'string' && rest.content.length > 0) {
      parts.push({ type: 'text', text: rest.content });
    } else if (Array.isArray(rest.content)) {
      parts.push(...rest.content);
    }
    for (const url of imgs) {
      parts.push({
        type: 'image_url',
        image_url: { url, detail: safeDetail },
      });
    }
    return {
      ...rest,
      content: parts,
    };
  });
}

export function stripPromptImages(orderedPrompts) {
  if (!Array.isArray(orderedPrompts)) return [];
  return orderedPrompts.map((m) => {
    if (!m || typeof m !== 'object') return m;
    const { image: _dropped, fallbackContent, ...rest } = m;
    const baseText = (typeof fallbackContent === 'string' && fallbackContent.trim())
      ? fallbackContent
      : rest.content;
    return {
      ...rest,
      ...(typeof baseText === 'string' ? { content: scrubVisionPromptTextForFallback(baseText) } : {}),
    };
  });
}

export function shouldFallbackWithoutVisionImages(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  if (!msg) return false;
  // Exclude auth, billing, rate-limit, timeout, network, context-length overflow, safety/moderation, and model-not-found
  if (isNonRetryableUpstreamApiError(msg)) {
    return false;
  }
  return (
    /\b(image|images|image_url|vision|multimodal|inline_data|media_type|picture|400|415|422)\b/.test(msg)
    || /(bad\s+request|unprocessable|untagged\s+enum|failed\s+to\s+deserialize|chatcompletionrequestcontent|input\s+should\s+be\s+a\s+valid\s+string|string_type|validation\s+error|expected\s+a?\s*string|must\s+be\s+a\s+string|cannot\s+unmarshal\s+array|invalid\s+type:\s*sequence|unsupported\s+content|unsupported\s+media|does\s+not\s+support)/.test(msg)
  );
}

/**
 * Resolves `RolePrompt.image` entries into self-contained `data:image/<mime>;base64,...` strings
 * (converting same-origin SillyTavern `/user/images/...` disk files and CORS-accessible HTTP URLs)
 * so OpenAI, Claude, Gemini, and OpenRouter backends all receive valid multimodal payloads via TavernHelper.
 */
export async function resolveVisionPromptsForApi(
  orderedPrompts,
  { fetchImpl = globalThis.fetch } = {}
) {
  const list = Array.isArray(orderedPrompts) ? orderedPrompts : [];
  const hasRawImages = list.some((m) => m && typeof m === 'object' && m.image && (!Array.isArray(m.image) || m.image.length > 0));
  if (!hasRawImages) {
    return { prompts: list, hasImages: false };
  }

  const cache = new Map();
  const resolveSingleImage = async (rawUrl) => {
    if (typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (!trimmed) return '';
    if (cache.has(trimmed)) return cache.get(trimmed);

    const dataMatch = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
    if (dataMatch) {
      const fmt = dataMatch[1].toLowerCase() === 'jpg' ? 'jpeg' : dataMatch[1].toLowerCase();
      const cleanDataUrl = `data:image/${fmt};base64,${dataMatch[2].replace(/\s+/g, '')}`;
      cache.set(trimmed, cleanDataUrl);
      return cleanDataUrl;
    }

    const isLocalDisk = /^\/?user\/images\/[A-Za-z0-9_.\-\/%+@]+$/.test(trimmed) && !trimmed.includes('..');
    const isHttp = /^https?:\/\/[^\s"'<>`()\\]+$/i.test(trimmed);
    if (!isLocalDisk && !isHttp) {
      cache.set(trimmed, '');
      return '';
    }

    if (typeof fetchImpl === 'function') {
      try {
        const fetchTarget = isLocalDisk ? (trimmed.startsWith('/') ? trimmed : `/${trimmed}`) : trimmed;
        const resp = await fetchImpl(
          fetchTarget,
          isLocalDisk ? { credentials: 'same-origin' } : undefined
        );
        if (resp && resp.ok && typeof resp.arrayBuffer === 'function') {
          const ab = await resp.arrayBuffer();
          if (ab && ab.byteLength > 0 && ab.byteLength <= MAX_VISION_FETCH_BYTES) {
            const bytes = new Uint8Array(ab);
            const headerType = typeof resp.headers?.get === 'function' ? resp.headers.get('content-type') : '';
            const mime = sniffImageMimeFromBytes(bytes, headerType, fetchTarget);
            const b64 = encodeUint8ToBase64(bytes);
            if (b64) {
              const resolvedDataUrl = `data:${mime};base64,${b64}`;
              cache.set(trimmed, resolvedDataUrl);
              return resolvedDataUrl;
            }
          }
        }
      } catch {
        // Local disk failure drops unreadable local path; external HTTP falls back to URL string below
      }
    }

    const fallback = isHttp ? trimmed : '';
    cache.set(trimmed, fallback);
    return fallback;
  };

  const staged = [];
  let totalLoadedCount = 0;
  let totalFailedCount = 0;

  for (const m of list) {
    if (!m || typeof m !== 'object' || !m.image) {
      staged.push({ kind: 'plain', msg: m });
      continue;
    }
    const rawArr = (Array.isArray(m.image) ? m.image : [m.image])
      .map((u) => (typeof u === 'string' ? u.trim() : ''))
      .filter(Boolean);
    if (rawArr.length === 0) {
      const { image: _emptyImg, fallbackContent: _emptyFb, ...rest } = m;
      staged.push({ kind: 'plain', msg: rest });
      continue;
    }
    const cappedRaw = rawArr.slice(0, 4);
    const resolvedImgs = [];
    const origToNewIdx = new Map();
    const failedOrigIndices = [];
    for (let idx = 0; idx < cappedRaw.length; idx += 1) {
      const origNum = idx + 1;
      const r = await resolveSingleImage(cappedRaw[idx]);
      if (r) {
        let existingPos = resolvedImgs.indexOf(r);
        if (existingPos === -1) {
          resolvedImgs.push(r);
          existingPos = resolvedImgs.length - 1;
        }
        origToNewIdx.set(origNum, existingPos + 1);
      } else {
        failedOrigIndices.push(origNum);
      }
    }
    totalLoadedCount += resolvedImgs.length;
    totalFailedCount += failedOrigIndices.length;
    staged.push({
      kind: 'vision',
      msg: m,
      resolvedImgs,
      origToNewIdx,
      failedOrigIndices,
    });
  }

  const resolvedAny = totalLoadedCount > 0;
  if (!resolvedAny && totalFailedCount > 0) {
    return {
      prompts: stripPromptImages(list),
      hasImages: false,
      allImagesFailed: true,
      partialImagesFailed: false,
      failedImageCount: totalFailedCount,
      loadedImageCount: 0,
    };
  }

  const outPrompts = [];
  for (const entry of staged) {
    if (entry.kind === 'plain') {
      outPrompts.push(entry.msg);
      continue;
    }
    const { image: _origImg, fallbackContent, ...cleanRest } = entry.msg;
    const { resolvedImgs, origToNewIdx, failedOrigIndices } = entry;

    if (resolvedImgs.length > 0) {
      let nextContent = cleanRest.content;
      if (failedOrigIndices.length > 0 && typeof nextContent === 'string') {
        const hadExplicitRef = /多模态附图#\d+/.test(nextContent);
        nextContent = nextContent.replace(/多模态附图#(\d+)/g, (_full, digits) => {
          const origNum = Number(digits);
          if (origToNewIdx.has(origNum)) {
            return `多模态附图#${origToNewIdx.get(origNum)}`;
          }
          return `原附图#${origNum}（图片读取失败未附带）`;
        });
        const skippedLabel = failedOrigIndices.map((n) => `#${n}`).join('、');
        nextContent = `${nextContent}\n[系统提示：原图 ${skippedLabel} 读取失败已跳过，本条消息实际成功附带 ${resolvedImgs.length} 张图片${hadExplicitRef ? '，上文多模态附图编号已按实际顺序重排为 #1' + (resolvedImgs.length > 1 ? `～#${resolvedImgs.length}` : '') : ''}，请仅基于实际收到的图片作答，切勿猜测读取失败的图片内容]`;
      }
      outPrompts.push({
        ...cleanRest,
        ...(typeof nextContent === 'string' ? { content: nextContent } : {}),
        ...(typeof fallbackContent === 'string' && fallbackContent.trim() ? { fallbackContent } : {}),
        image: resolvedImgs.length === 1 ? resolvedImgs[0] : resolvedImgs,
      });
    } else {
      // Another message in the same request loaded images (Vision channel is active!),
      // so do NOT use pure-text-channel `fallbackContent` ("当前纯文本模型通道未能传入原图画面").
      let nextContent = typeof cleanRest.content === 'string' ? cleanRest.content : '';
      if (nextContent === '请查看我发送的图片并详细回应。') {
        nextContent = `[本条消息原附带的 ${failedOrigIndices.length} 张图片读取失败未附带]`;
      } else if (nextContent) {
        nextContent = nextContent
          .replace(/（已附多模态附图#\d+）/g, '（原附图读取失败未附带）')
          .replace(/多模态附图#(\d+)/g, '原附图#$1（图片读取失败未附带）');
        nextContent = `${nextContent}\n[系统提示：本条消息原附带的 ${failedOrigIndices.length} 张图片读取失败未附带，请仅基于其他消息实际收到的图片作答，切勿猜测读取失败的图片内容]`;
      }
      outPrompts.push({
        ...cleanRest,
        ...(typeof cleanRest.content === 'string' ? { content: nextContent } : {}),
        ...(typeof fallbackContent === 'string' && fallbackContent.trim() ? { fallbackContent } : {}),
      });
    }
  }

  return {
    prompts: outPrompts,
    hasImages: resolvedAny,
    allImagesFailed: false,
    partialImagesFailed: resolvedAny && totalFailedCount > 0,
    failedImageCount: totalFailedCount,
    loadedImageCount: totalLoadedCount,
  };
}

export function attachHoraeNoInjectionMarkerIfLoaded(orderedPrompts, globalObj = globalThis) {
  if (!globalObj?.Horae || !Array.isArray(orderedPrompts) || orderedPrompts.length === 0) {
    return orderedPrompts;
  }
  const cloned = orderedPrompts.map((m) => (m && typeof m === 'object' ? { ...m } : m));
  let targetIdx = cloned.findIndex((m) => m && m.role === 'system' && typeof m.content === 'string');
  if (targetIdx < 0) {
    targetIdx = cloned.findIndex((m) => m && typeof m.content === 'string');
  }
  if (
    targetIdx >= 0
    && !cloned[targetIdx].content.includes('[HORAE_INTERNAL:NO_CONTEXT_INJECTION:')
  ) {
    cloned[targetIdx] = {
      ...cloned[targetIdx],
      content: `${cloned[targetIdx].content}\n[HORAE_INTERNAL:NO_CONTEXT_INJECTION:cp]`,
    };
  }
  return cloned;
}

async function runViaHostMainModel(orderedPrompts, context, tavernHelper, samplingPatch = null) {
  if (typeof tavernHelper?.generateRaw === 'function') {
    if (samplingPatch) {
      try {
        const resWithSampling = await tavernHelper.generateRaw({
          ordered_prompts: orderedPrompts,
          should_silence: true,
          max_chat_history: 0,
          custom_api: { ...samplingPatch },
        });
        return extractTextFromGenerationResult(resWithSampling);
      } catch (samplingErr) {
        // Only fall back without samplingPatch when TavernHelper/provider explicitly rejects sampling/custom_api fields
        if (!shouldFallbackWithoutSamplingPatch(samplingErr)) {
          throw samplingErr;
        }
      }
    }
    const res = await tavernHelper.generateRaw({
      ordered_prompts: orderedPrompts,
      should_silence: true,
      max_chat_history: 0,
    });
    return extractTextFromGenerationResult(res);
  }

  const { systemPrompt, userPrompt } = flattenPromptsForHost(orderedPrompts);
  if (typeof context?.generateRaw === 'function') {
    const res = await context.generateRaw({
      prompt: userPrompt,
      systemPrompt,
      quietToLoud: false,
    });
    return extractTextFromGenerationResult(res);
  }

  if (typeof context?.generateQuietPrompt === 'function') {
    const combined = systemPrompt ? `${systemPrompt}\n\n${userPrompt}` : userPrompt;
    const res = await context.generateQuietPrompt({
      quietPrompt: combined,
      quietName: 'CyberPhone',
    });
    return extractTextFromGenerationResult(res);
  }

  throw new Error('未检测到 SillyTavern 生成接口，请在真实酒馆页面中运行或检查主 API 连接。');
}

/**
 * Temporarily scopes SillyTavern's `chatCompletionSettings.reasoning_effort` (`oai_settings.reasoning_effort`)
 * for the duration of a silent Cyber Phone generation without triggering settings save or altering main chat.
 */
async function withTemporaryReasoningEffort(context, rawReasoningEffort, asyncFn) {
  const effort = normalizeReasoningEffort(rawReasoningEffort);
  if (effort === 'follow') {
    return asyncFn();
  }
  const settings = context?.chatCompletionSettings && typeof context.chatCompletionSettings === 'object'
    ? context.chatCompletionSettings
    : null;
  const domSelect = globalThis.document?.querySelector?.('#openai_reasoning_effort') || null;

  const hadOwn = settings ? Object.prototype.hasOwnProperty.call(settings, 'reasoning_effort') : false;
  const prevSettingVal = settings ? settings.reasoning_effort : undefined;
  const prevDomVal = domSelect && typeof domSelect.value === 'string' ? domSelect.value : undefined;

  if (settings) {
    settings.reasoning_effort = effort;
  }
  if (domSelect && prevDomVal !== undefined) {
    domSelect.value = effort;
  }

  try {
    return await asyncFn();
  } finally {
    if (settings) {
      if (hadOwn) {
        settings.reasoning_effort = prevSettingVal;
      } else {
        delete settings.reasoning_effort;
      }
    }
    if (domSelect && prevDomVal !== undefined) {
      domSelect.value = prevDomVal;
    }
  }
}

/**
 * 2-tier keyless background generation engine + per-card Reasoning Effort control:
 * 1) main: follow main SillyTavern API & model
 * 2) custom_model: follow main API, override model name only (via TavernHelper)
 */
export async function runBackgroundGeneration({
  orderedPrompts,
  apiConfig = { mode: 'main', customModel: '', reasoningEffort: 'follow' },
  sampling = null,
  onVisionFallback = null,
  fetchImpl = globalThis.fetch,
  context = globalThis.SillyTavern?.getContext?.(),
  tavernHelper = globalThis.TavernHelper,
} = {}) {
  const customModel = String(apiConfig?.customModel || '').trim();
  const mode = normalizePhoneApiMode(apiConfig?.mode, customModel);
  const reasoningEffort = normalizeReasoningEffort(apiConfig?.reasoningEffort);
  const samplingPatch = buildSamplingPatch(sampling);
  const baseSafePrompts = attachHoraeNoInjectionMarkerIfLoaded(orderedPrompts);
  const {
    prompts: visionReadyPrompts,
    hasImages,
    allImagesFailed = false,
    partialImagesFailed = false,
    failedImageCount = 0,
    loadedImageCount = 0,
  } = await resolveVisionPromptsForApi(baseSafePrompts, { fetchImpl });
  const inlineImageDetail = normalizeInlineImageDetail(context?.chatCompletionSettings?.inline_image_quality);

  const executeWithPrompts = async (activePrompts) => {
    if (mode === 'main') {
      return runViaHostMainModel(activePrompts, context, tavernHelper, samplingPatch);
    }

    if (mode === 'custom_model') {
      if (!customModel) {
        throw new Error('请先填写要切换的模型名称（例如 gemini-2.5-flash 或 gpt-4o-mini）。');
      }
      if (typeof tavernHelper?.generateRaw !== 'function') {
        throw new Error(
          '“跟随主 API，仅切换模型名”需要酒馆助手（TavernHelper / JS-Slash-Runner）。当前未检测到 TavernHelper，请启用后再试，或切回“完全跟随主 API 与主模型”。'
        );
      }

      const runCustomModelOnce = async (extraSampling) => {
        const customApiBase = {
          model: customModel,
          ...(extraSampling || {}),
        };
        try {
          const res = await tavernHelper.generateRaw({
            ordered_prompts: activePrompts,
            should_silence: true,
            max_chat_history: 0,
            custom_api: customApiBase,
          });
          return extractTextFromGenerationResult(res);
        } catch (firstError) {
          const detectedSource = detectCurrentChatSource(context);
          if (detectedSource && shouldRetryCustomModelWithSource(firstError)) {
            const retryRes = await tavernHelper.generateRaw({
              ordered_prompts: activePrompts,
              should_silence: true,
              max_chat_history: 0,
              custom_api: {
                source: detectedSource,
                model: customModel,
                ...(extraSampling || {}),
              },
            });
            return extractTextFromGenerationResult(retryRes);
          }
          throw firstError;
        }
      };

      if (samplingPatch) {
        try {
          return await runCustomModelOnce(samplingPatch);
        } catch (samplingErr) {
          if (!shouldFallbackWithoutSamplingPatch(samplingErr)) {
            throw samplingErr;
          }
          return await runCustomModelOnce(null);
        }
      }
      return runCustomModelOnce(null);
    }

    return runViaHostMainModel(activePrompts, context, tavernHelper, samplingPatch);
  };

  try {
    return await withTemporaryReasoningEffort(context, reasoningEffort, async () => {
      if (allImagesFailed) {
        if (typeof onVisionFallback === 'function') {
          try { onVisionFallback({ reason: 'image_load_failed' }); } catch { /* ignore */ }
        }
        return executeWithPrompts(stripPromptImages(visionReadyPrompts));
      }

      if (partialImagesFailed && typeof onVisionFallback === 'function') {
        try {
          onVisionFallback({
            reason: 'partial_image_load_failed',
            failedCount: failedImageCount,
            loadedCount: loadedImageCount,
          });
        } catch { /* ignore */ }
      }

      if (hasImages && typeof tavernHelper?.generateRaw !== 'function' && mode === 'main') {
        if (typeof onVisionFallback === 'function') {
          try { onVisionFallback({ reason: 'no_tavern_helper' }); } catch { /* ignore */ }
        }
        return executeWithPrompts(stripPromptImages(visionReadyPrompts));
      }

      try {
        const payloadPrompts = hasImages
          ? serializeVisionPromptsForTavernHelper(visionReadyPrompts, { detail: inlineImageDetail })
          : stripPromptImages(visionReadyPrompts);
        return await executeWithPrompts(payloadPrompts);
      } catch (visionErr) {
        if (hasImages && shouldFallbackWithoutVisionImages(visionErr)) {
          if (typeof onVisionFallback === 'function') {
            try { onVisionFallback({ reason: 'model_no_vision', error: visionErr }); } catch { /* ignore */ }
          }
          return executeWithPrompts(stripPromptImages(visionReadyPrompts));
        }
        throw visionErr;
      }
    });
  } catch (error) {
    const safeMsg = redactSensitiveText(error instanceof Error ? error.message : String(error));
    throw new Error(safeMsg || '后台刷帖生成失败');
  }
}

export async function testModelConnection(
  apiConfig,
  {
    context = globalThis.SillyTavern?.getContext?.(),
    tavernHelper = globalThis.TavernHelper,
  } = {}
) {
  const startedAt = Date.now();
  const mode = apiConfig?.mode || 'main';
  const pingPrompts = [
    { role: 'system', content: '你是连通性探测助手，仅回复简短中文或 OK。' },
    { role: 'user', content: '连通性测试：请仅回复 OK' },
  ];
  try {
    const raw = await runBackgroundGeneration({
      orderedPrompts: pingPrompts,
      apiConfig,
      context,
      tavernHelper,
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const preview = redactSensitiveText(String(raw || '').trim()).slice(0, 60);
    return {
      ok: true,
      mode,
      latencyMs,
      preview,
      message: `连通成功（${latencyMs}ms）· ${describeApiConfig(apiConfig)}`,
    };
  } catch (error) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const safeMsg = redactSensitiveText(error instanceof Error ? error.message : String(error));
    return {
      ok: false,
      mode,
      latencyMs,
      preview: '',
      message: `连通失败：${safeMsg}`,
    };
  }
}

/**
 * Sends a real user story turn via SillyTavern's normal chat input (#send_textarea + #send_but),
 * preserving any unsent user draft text and guarding against duplicate clicks.
 */
export function dispatchStoryTurnAction(
  actionText,
  { doc = globalThis.document, restoreDelayMs = 120 } = {}
) {
  const cleanText = String(actionText || '').trim();
  if (!cleanText) {
    return { ok: false, reason: '发送内容不能为空' };
  }
  if (isDispatchingTurn) {
    return { ok: false, reason: '正在发送上一条剧情动作，请稍候' };
  }
  if (!doc || typeof doc.querySelector !== 'function') {
    return { ok: false, reason: '当前环境无可用的聊天输入框' };
  }

  const textarea = doc.querySelector('#send_textarea');
  const sendBtn = doc.querySelector('#send_but');
  if (!textarea || !sendBtn) {
    return { ok: false, reason: '未找到 SillyTavern 聊天输入框（#send_textarea / #send_but）' };
  }

  isDispatchingTurn = true;
  const previousDraft = typeof textarea.value === 'string' ? textarea.value : '';

  try {
    textarea.value = cleanText;
    const InputEvt = doc.defaultView?.Event || globalThis.Event;
    if (typeof InputEvt === 'function') {
      textarea.dispatchEvent(new InputEvt('input', { bubbles: true }));
      textarea.dispatchEvent(new InputEvt('change', { bubbles: true }));
    }
    sendBtn.click();

    setTimeout(() => {
      try {
        if (previousDraft && (!textarea.value || textarea.value === cleanText)) {
          textarea.value = previousDraft;
          if (typeof InputEvt === 'function') {
            textarea.dispatchEvent(new InputEvt('input', { bubbles: true }));
          }
        }
      } finally {
        isDispatchingTurn = false;
      }
    }, restoreDelayMs);

    return { ok: true, reason: '' };
  } catch (error) {
    isDispatchingTurn = false;
    return {
      ok: false,
      reason: redactSensitiveText(error instanceof Error ? error.message : String(error)),
    };
  }
}

const SOURCE_MODEL_SETTING_KEYS = Object.freeze({
  openai: 'openai_model',
  claude: 'claude_model',
  makersuite: 'google_model',
  vertexai: 'vertexai_model',
  openrouter: 'openrouter_model',
  custom: 'custom_model',
  deepseek: 'deepseek_model',
  mistralai: 'mistralai_model',
  groq: 'groq_model',
  perplexity: 'perplexity_model',
  xai: 'xai_model',
  cohere: 'cohere_model',
  ai21: 'ai21_model',
  aimlapi: 'aimlapi_model',
  chutes: 'chutes_model',
  siliconflow: 'siliconflow_model',
  nanogpt: 'nanogpt_model',
  pollinations: 'pollinations_model',
  moonshot: 'moonshot_model',
  fireworks: 'fireworks_model',
  cometapi: 'cometapi_model',
  azure_openai: 'azure_openai_model',
});

const SOURCE_SELECT_IDS = Object.freeze({
  openai: ['#model_openai_select'],
  claude: ['#model_claude_select'],
  makersuite: ['#model_google_select', '#model_makersuite_select'],
  vertexai: ['#model_vertexai_select'],
  openrouter: ['#model_openrouter_select'],
  custom: ['#model_custom_select', '.model_custom_select'],
  deepseek: ['#model_deepseek_select'],
  mistralai: ['#model_mistralai_select'],
  groq: ['#model_groq_select'],
  perplexity: ['#model_perplexity_select'],
  xai: ['#model_xai_select'],
  cohere: ['#model_cohere_select'],
});

function dedupeStrings(items, { max = 400, maxLen = 160 } = {}) {
  const seen = new Set();
  const out = [];
  for (const raw of items) {
    const clean = String(raw ?? '').trim().slice(0, maxLen);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

function isPlaceholderOption(val, label = '') {
  const v = String(val || '').trim();
  const l = String(label || '').trim().toLowerCase();
  if (!v) return true;
  if (/^(none|null|undefined|-|--|select|请选择|无)$/i.test(v)) return true;
  if (!v && /^(none|无|请选择)$/i.test(l)) return true;
  return false;
}

function extractModelsFromStatusPayload(payload) {
  if (!payload) return [];
  const rawList = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(payload.models)
        ? payload.models
        : Array.isArray(payload.result)
          ? payload.result
          : [];
  const names = [];
  for (const item of rawList) {
    if (typeof item === 'string') {
      names.push(item);
    } else if (item && typeof item === 'object') {
      const id = item.id ?? item.name ?? item.model ?? item.value;
      if (typeof id === 'string' && id.trim()) {
        names.push(id.trim());
      }
    }
  }
  return dedupeStrings(names);
}

function readModelsFromDom(doc, source) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return { models: [], selected: '' };
  const selectors = [];
  if (source && SOURCE_SELECT_IDS[source]) {
    selectors.push(...SOURCE_SELECT_IDS[source]);
  } else if (source) {
    selectors.push(`#model_${source}_select`);
  }
  selectors.push('.model_custom_select', '#model_custom_select');

  const collected = [];
  let selected = '';
  const visited = new Set();

  for (const sel of selectors) {
    let nodes = [];
    try {
      nodes = Array.from(doc.querySelectorAll(sel));
    } catch {
      nodes = [];
    }
    for (const selectEl of nodes) {
      if (!selectEl || visited.has(selectEl)) continue;
      visited.add(selectEl);
      if (!selected && typeof selectEl.value === 'string' && !isPlaceholderOption(selectEl.value)) {
        selected = selectEl.value.trim();
      }
      const opts = typeof selectEl.querySelectorAll === 'function'
        ? Array.from(selectEl.querySelectorAll('option'))
        : Array.isArray(selectEl.options)
          ? Array.from(selectEl.options)
          : [];
      for (const opt of opts) {
        const val = String(opt?.value ?? '').trim();
        const txt = String(opt?.textContent ?? '').trim();
        if (!isPlaceholderOption(val, txt)) {
          collected.push(val);
        }
      }
    }
  }

  return { models: dedupeStrings(collected), selected };
}

function isFileProtocolEnv() {
  try {
    const proto = globalThis.location?.protocol;
    return typeof proto === 'string' && proto.toLowerCase() === 'file:';
  } catch {
    return false;
  }
}

async function fetchStatusModels(body, { context, fetchImpl }) {
  if (typeof fetchImpl !== 'function' || isFileProtocolEnv()) {
    return { ok: false, models: [], error: '' };
  }
  try {
    const hostHeaders = typeof context?.getRequestHeaders === 'function'
      ? context.getRequestHeaders()
      : {};
    const headers = {
      'Content-Type': 'application/json',
      ...(hostHeaders && typeof hostHeaders === 'object' ? hostHeaders : {}),
    };
    const resp = await fetchImpl('/api/backends/chat-completions/status', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (!resp || !resp.ok) {
      return { ok: false, models: [], error: `状态码 ${resp?.status || 'unknown'}` };
    }
    const json = await resp.json();
    const models = extractModelsFromStatusPayload(json);
    return { ok: models.length > 0, models, error: '' };
  } catch (error) {
    return {
      ok: false,
      models: [],
      error: redactSensitiveText(error instanceof Error ? error.message : String(error)),
    };
  }
}

/**
 * Discovers available proxy presets and model names from the live SillyTavern host
 * without EVER storing, returning, or logging any API keys or proxy passwords.
 */
export async function discoverHostApiCatalog({
  proxyPreset = '',
  forceRefresh = false,
  context = globalThis.SillyTavern?.getContext?.(),
  tavernHelper = globalThis.TavernHelper,
  doc = globalThis.document,
  fetchImpl = globalThis.fetch,
} = {}) {
  const cleanPreset = String(proxyPreset || '').trim();
  const ccs = (context && typeof context.chatCompletionSettings === 'object' && context.chatCompletionSettings) || {};
  const source = detectCurrentChatSource(context);

  // 1. Collect proxy preset names from TavernHelper + DOM + Connection Manager + ST proxies
  const presetCandidates = [];
  if (typeof tavernHelper?.getProxyPresetNames === 'function') {
    try {
      const helperPresets = await Promise.resolve(tavernHelper.getProxyPresetNames());
      if (Array.isArray(helperPresets)) {
        for (const p of helperPresets) {
          if (typeof p === 'string') presetCandidates.push(p);
          else if (p && typeof p.name === 'string') presetCandidates.push(p.name);
        }
      }
    } catch {
      // Ignore helper errors cleanly
    }
  }

  if (doc && typeof doc.querySelectorAll === 'function') {
    try {
      const optNodes = Array.from(doc.querySelectorAll('#openai_proxy_preset option'));
      for (const opt of optNodes) {
        const val = String(opt?.value ?? '').trim();
        const txt = String(opt?.textContent ?? '').trim();
        const candidate = !isPlaceholderOption(val, txt) ? val : (!isPlaceholderOption(txt) ? txt : '');
        if (candidate) presetCandidates.push(candidate);
      }
    } catch {
      // Ignore DOM query errors
    }
  }

  const cmProfiles = Array.isArray(context?.extensionSettings?.connectionManager?.profiles)
    ? context.extensionSettings.connectionManager.profiles
    : [];
  for (const prof of cmProfiles) {
    if (prof && typeof prof.name === 'string' && prof.name.trim()) {
      presetCandidates.push(prof.name.trim());
    }
  }

  const stProxies = Array.isArray(ccs.proxies)
    ? ccs.proxies
    : Array.isArray(context?.chatCompletionSettings?.proxies)
      ? context.chatCompletionSettings.proxies
      : [];
  for (const pr of stProxies) {
    if (pr && typeof pr.name === 'string' && pr.name.trim()) {
      presetCandidates.push(pr.name.trim());
    }
  }

  const proxyPresets = dedupeStrings(presetCandidates, { max: 120, maxLen: 120 });

  // 2. Detect current model name
  const settingKey = source ? SOURCE_MODEL_SETTING_KEYS[source] : '';
  let currentModel = settingKey && typeof ccs[settingKey] === 'string' ? ccs[settingKey].trim() : '';
  const domResult = readModelsFromDom(doc, source);
  if (!currentModel && domResult.selected) {
    currentModel = domResult.selected;
  }

  // 3. Collect models (proxyPreset branch vs current main source branch)
  let collectedModels = [];
  let fetchError = '';

  if (cleanPreset) {
    // Look up matching proxy config in memory ONLY (never return/log secrets!)
    const matchedProxy = stProxies.find(
      (p) => p && typeof p.name === 'string' && p.name.trim() === cleanPreset
    ) || null;
    const matchedProfile = cmProfiles.find(
      (p) => p && typeof p.name === 'string' && p.name.trim() === cleanPreset
    ) || null;

    let helperPresetObj = null;
    if (!matchedProxy && typeof tavernHelper?.getProxyPreset === 'function') {
      try {
        const res = await Promise.resolve(tavernHelper.getProxyPreset(cleanPreset));
        if (res && typeof res === 'object') helperPresetObj = res;
      } catch {
        // Ignore
      }
    }

    if (matchedProfile && typeof matchedProfile.model === 'string' && matchedProfile.model.trim()) {
      collectedModels.push(matchedProfile.model.trim());
    }

    const proxyUrl = String(
      matchedProxy?.url
      || matchedProxy?.apiurl
      || helperPresetObj?.url
      || helperPresetObj?.apiurl
      || matchedProfile?.['api-url']
      || matchedProfile?.api_url
      || ''
    ).trim();
    const proxyKey = String(
      matchedProxy?.password
      || matchedProxy?.key
      || helperPresetObj?.password
      || helperPresetObj?.key
      || ''
    );
    const proxySource = String(
      matchedProfile?.api
      || matchedProxy?.source
      || source
      || 'openai'
    ).trim();

    if (typeof tavernHelper?.getModelList === 'function' && (proxyUrl || cleanPreset)) {
      try {
        const helperList = await Promise.resolve(
          tavernHelper.getModelList({
            ...(proxyUrl ? { apiurl: proxyUrl } : {}),
            ...(proxyKey ? { key: proxyKey } : {}),
            proxy_preset: cleanPreset,
          })
        );
        collectedModels.push(...extractModelsFromStatusPayload(helperList));
      } catch (err) {
        fetchError = redactSensitiveText(err instanceof Error ? err.message : String(err));
      }
    }

    if ((collectedModels.length === 0 || forceRefresh) && proxyUrl) {
      const statusRes = await fetchStatusModels(
        {
          chat_completion_source: proxySource,
          reverse_proxy: proxyUrl,
          ...(proxyKey ? { proxy_password: proxyKey } : {}),
        },
        { context, fetchImpl }
      );
      if (statusRes.models.length > 0) {
        collectedModels.push(...statusRes.models);
      } else if (statusRes.error && !fetchError) {
        fetchError = statusRes.error;
      }
    }
  } else {
    if (forceRefresh) {
      const statusBody = {
        chat_completion_source: source || 'openai',
        reverse_proxy: typeof ccs.reverse_proxy === 'string' ? ccs.reverse_proxy : '',
        proxy_password: typeof ccs.proxy_password === 'string' ? ccs.proxy_password : '',
        custom_url: typeof ccs.custom_url === 'string' ? ccs.custom_url : '',
        custom_include_headers: typeof ccs.custom_include_headers === 'string' ? ccs.custom_include_headers : '',
      };
      const statusRes = await fetchStatusModels(statusBody, { context, fetchImpl });
      if (statusRes.models.length > 0) {
        collectedModels.push(...statusRes.models);
      } else if (statusRes.error) {
        fetchError = statusRes.error;
      }
    }
    collectedModels.push(...domResult.models);
    if (currentModel) {
      collectedModels.unshift(currentModel);
    }
  }

  const models = dedupeStrings(collectedModels, { max: 400, maxLen: 160 });
  const ok = models.length > 0 || proxyPresets.length > 0;

  let message = '';
  if (cleanPreset) {
    if (models.length > 0) {
      message = `已从预设「${cleanPreset}」读取 ${models.length} 个模型`;
    } else if (fetchError) {
      message = `读取预设「${cleanPreset}」模型列表失败（${fetchError}），仍可手动输入模型名`;
    } else {
      message = `已发现 ${proxyPresets.length} 个预设，未从「${cleanPreset}」拉取到模型列表，可手动输入模型名`;
    }
  } else if (models.length > 0) {
    message = `已拉取 ${models.length} 个模型${proxyPresets.length > 0 ? `，检测到 ${proxyPresets.length} 个代理预设` : ''}`;
  } else if (proxyPresets.length > 0) {
    message = `已检测到 ${proxyPresets.length} 个代理预设（暂未读取到模型列表，可手动输入模型名）`;
  } else {
    message = fetchError
      ? `未能拉取宿主模型列表（${fetchError}），仍可直接手输模型名`
      : '当前环境未检测到 SillyTavern 模型列表，仍可直接手输模型名';
  }

  return {
    ok,
    source,
    currentModel,
    models,
    proxyPresets,
    message: redactSensitiveText(message),
  };
}
