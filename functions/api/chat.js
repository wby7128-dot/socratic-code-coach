/**
 * Cloudflare Pages Function: /api/chat
 * 安全代理调用阿里云百炼（DashScope）OpenAI 兼容流式接口。
 * 第二轮加固：
 * - 严格校验请求体（null/数组/非对象/超长/非法字段直接 400/413，绝不抛出 TypeError）
 * - 原子并发名额预留 + 单次释放守卫 + 客户端断开联动上游 AbortController + 全程总超时
 * - 严格模型白名单、max_tokens 上限、IP 限流、可选 ACCESS_TOKEN 口令
 */

import {
  ALLOWED_MODEL_IDS,
  DEFAULT_BASE_URL,
  DEFAULT_MODEL,
  MAX_OUTPUT_TOKENS,
  SOCRATIC_SYSTEM_PROMPT,
  UPSTREAM_TIMEOUT_MS,
} from "../../socratic-prompt.js";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_MESSAGES = 16;
const MAX_MSG_CHARS = 4000;
const MAX_CONCURRENT = 10;

const ipHits = new Map();
let activeConcurrent = 0;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function checkRateLimit(ip) {
  const now = Date.now();
  const list = (ipHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, list);
    return false;
  }
  list.push(now);
  ipHits.set(ip, list);
  return true;
}

export function validateChatPayload(body, defaultModel) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "请求体必须是非空 JSON 对象。" };
  }

  let requestedModel = defaultModel;
  if (body.model !== undefined) {
    if (typeof body.model !== "string" || !body.model.trim()) {
      return { ok: false, status: 400, error: "model 字段必须是非空字符串。" };
    }
    requestedModel = body.model.trim();
  }

  if (!ALLOWED_MODEL_IDS.has(requestedModel) && requestedModel !== defaultModel) {
    return {
      ok: false,
      status: 400,
      error: `模型 "${requestedModel}" 不在允许的白名单内。`,
      code: "MODEL_NOT_ALLOWED",
    };
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return { ok: false, status: 400, error: "messages 必须是非空数组。" };
  }
  if (body.messages.length > MAX_MESSAGES) {
    return {
      ok: false,
      status: 400,
      error: `单次会话最多携带 ${MAX_MESSAGES} 条消息，请点击「开始新的探索」重新开始。`,
    };
  }

  const validatedMessages = [];
  for (const m of body.messages) {
    if (!m || typeof m !== "object" || Array.isArray(m)) {
      return { ok: false, status: 400, error: "messages 中每条记录必须是对象。" };
    }
    if (m.role !== "user" && m.role !== "assistant") {
      return { ok: false, status: 400, error: "消息 role 仅允许 user 或 assistant。" };
    }
    if (typeof m.content !== "string" || !m.content.trim()) {
      return { ok: false, status: 400, error: "消息 content 必须是非空字符串。" };
    }
    if (m.content.length > MAX_MSG_CHARS) {
      return {
        ok: false,
        status: 413,
        error: `单条消息长度不能超过 ${MAX_MSG_CHARS} 字符，请精简粘贴的代码片段。`,
      };
    }
    validatedMessages.push({ role: m.role, content: m.content });
  }

  if (validatedMessages[validatedMessages.length - 1].role !== "user") {
    return { ok: false, status: 400, error: "最后一条消息必须来自 user。" };
  }

  return { ok: true, model: requestedModel, messages: validatedMessages };
}

export async function onRequestGet({ env }) {
  return jsonResponse({
    configured: Boolean(env?.DASHSCOPE_API_KEY),
    requiresAccessToken: Boolean(env?.ACCESS_TOKEN),
    provider: "阿里云百炼 (DashScope)",
    defaultModel: env?.DASHSCOPE_MODEL || DEFAULT_MODEL,
    allowedModels: [...ALLOWED_MODEL_IDS],
  });
}

export async function onRequestPost({ request, env }) {
  if (env?.ACCESS_TOKEN) {
    const provided = request.headers.get("X-Access-Token") || "";
    if (provided !== env.ACCESS_TOKEN) {
      return jsonResponse(
        { error: "访问口令无效或未填写。", code: "UNAUTHORIZED" },
        401
      );
    }
  }

  const apiKey = env?.DASHSCOPE_API_KEY || "";
  if (!apiKey) {
    return jsonResponse(
      {
        error: "服务端未配置 DASHSCOPE_API_KEY（请通过 Cloudflare Pages Secret 环境变量配置）。",
        code: "NO_API_KEY",
      },
      503
    );
  }

  const clientIp =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For") ||
    "unknown";
  if (!checkRateLimit(clientIp)) {
    return jsonResponse(
      { error: "请求过于频繁，请稍等 1 分钟再继续提问。", code: "RATE_LIMITED" },
      429
    );
  }

  // 原子预留并发名额（在 await 读取 body 之前，杜绝并发竞态穿透）
  if (activeConcurrent >= MAX_CONCURRENT) {
    return jsonResponse(
      { error: "当前同时提问人数较多，请稍后重试。", code: "BUSY" },
      503
    );
  }
  activeConcurrent += 1;
  let released = false;
  const releaseSlot = () => {
    if (!released) {
      released = true;
      activeConcurrent = Math.max(0, activeConcurrent - 1);
    }
  };

  try {
    const contentLen = Number(request.headers.get("Content-Length") || 0);
    if (contentLen > MAX_BODY_BYTES) {
      releaseSlot();
      return jsonResponse({ error: "请求体超过大小限制（64KB）。" }, 413);
    }

    const rawText = await request.text();
    if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
      releaseSlot();
      return jsonResponse({ error: "请求体超过大小限制（64KB）。" }, 413);
    }

    let body;
    try {
      body = JSON.parse(rawText);
    } catch {
      releaseSlot();
      return jsonResponse({ error: "请求体不是合法 JSON。" }, 400);
    }

    const defaultModel = (env?.DASHSCOPE_MODEL || DEFAULT_MODEL).trim();
    const check = validateChatPayload(body, defaultModel);
    if (!check.ok) {
      releaseSlot();
      return jsonResponse({ error: check.error, code: check.code || "INVALID_REQUEST" }, check.status);
    }

    const baseUrl = (env?.DASHSCOPE_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    const controller = new AbortController();
    // 整个请求（含流式阶段）总超时，收到响应头后不清除，直到流彻底结束才清除
    const totalTimer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS * 2);
    const onClientAbort = () => controller.abort();
    if (request.signal) {
      if (request.signal.aborted) controller.abort();
      else request.signal.addEventListener("abort", onClientAbort, { once: true });
    }

    const upstreamRes = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: check.model,
        stream: true,
        temperature: 0.5,
        max_tokens: MAX_OUTPUT_TOKENS,
        messages: [
          { role: "system", content: SOCRATIC_SYSTEM_PROMPT },
          ...check.messages,
        ],
      }),
    });

    if (!upstreamRes.ok) {
      clearTimeout(totalTimer);
      const errText = await upstreamRes.text().catch(() => "");
      releaseSlot();
      return jsonResponse(
        {
          error: `阿里云百炼接口返回错误 (${upstreamRes.status})：${errText.slice(0, 180)}`,
          code: "UPSTREAM_ERROR",
        },
        upstreamRes.status
      );
    }

    const { readable, writable } = new TransformStream();
    upstreamRes.body
      .pipeTo(writable)
      .catch(() => {})
      .finally(() => {
        clearTimeout(totalTimer);
        if (request.signal) request.signal.removeEventListener("abort", onClientAbort);
        releaseSlot();
      });

    return new Response(readable, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    releaseSlot();
    const isTimeout = err?.name === "AbortError";
    return jsonResponse(
      {
        error: isTimeout
          ? "上游模型响应超时或连接已取消。"
          : `请求上游失败：${err?.message || String(err)}`,
        code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
      },
      isTimeout ? 504 : 502
    );
  }
}
