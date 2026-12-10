/**
 * 零依赖本地开发服务器 (node server.mjs)
 * 复用 functions/api/chat.js 的同一套 validateChatPayload 校验逻辑，确保本地与 Cloudflare 行为完全一致。
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ALLOWED_MODEL_IDS,
  DEFAULT_BASE_URL,
  DEFAULT_MODEL,
  MAX_OUTPUT_TOKENS,
  SOCRATIC_SYSTEM_PROMPT,
  UPSTREAM_TIMEOUT_MS,
} from "./socratic-prompt.js";
import { validateChatPayload } from "./functions/api/chat.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);

function loadDotEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadDotEnv();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_CONCURRENT = 10;
const ipHits = new Map();
let activeConcurrent = 0;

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

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function handleApiChat(req, res) {
  if (req.method === "GET") {
    return sendJson(res, 200, {
      configured: Boolean(process.env.DASHSCOPE_API_KEY),
      requiresAccessToken: Boolean(process.env.ACCESS_TOKEN),
      provider: "阿里云百炼 (DashScope)",
      defaultModel: process.env.DASHSCOPE_MODEL || DEFAULT_MODEL,
      allowedModels: [...ALLOWED_MODEL_IDS],
    });
  }

  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method Not Allowed" });
  }

  if (process.env.ACCESS_TOKEN) {
    const provided = req.headers["x-access-token"];
    if (provided !== process.env.ACCESS_TOKEN) {
      return sendJson(res, 401, { error: "访问口令无效或未填写。", code: "UNAUTHORIZED" });
    }
  }

  const apiKey = process.env.DASHSCOPE_API_KEY || "";
  if (!apiKey) {
    return sendJson(res, 503, {
      error: "服务端未配置 DASHSCOPE_API_KEY，请在 .env 文件中设置后重启 node server.mjs。",
      code: "NO_API_KEY",
    });
  }

  const clientIp = req.socket.remoteAddress || "127.0.0.1";
  if (!checkRateLimit(clientIp)) {
    return sendJson(res, 429, { error: "请求过于频繁，请稍等 1 分钟再试。", code: "RATE_LIMITED" });
  }

  if (activeConcurrent >= MAX_CONCURRENT) {
    return sendJson(res, 503, { error: "当前并发较高，请稍后重试。", code: "BUSY" });
  }
  activeConcurrent += 1;
  let released = false;
  const releaseSlot = () => {
    if (!released) {
      released = true;
      activeConcurrent = Math.max(0, activeConcurrent - 1);
    }
  };

  const controller = new AbortController();
  const totalTimer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS * 2);
  // 注意：Node.js 中 req.on('close') 在读完请求体后即触发，监听客户端提前断开必须用 res.on('close') 且 !res.writableEnded
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    let rawBody = "";
    let byteCount = 0;
    for await (const chunk of req) {
      byteCount += chunk.length;
      if (byteCount > MAX_BODY_BYTES) {
        return sendJson(res, 413, { error: "请求体超过大小限制（64KB）。" });
      }
      rawBody += chunk.toString("utf8");
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return sendJson(res, 400, { error: "请求体不是合法 JSON。" });
    }

    const defaultModel = (process.env.DASHSCOPE_MODEL || DEFAULT_MODEL).trim();
    const check = validateChatPayload(body, defaultModel);
    if (!check.ok) {
      return sendJson(res, check.status, {
        error: check.error,
        code: check.code || "INVALID_REQUEST",
      });
    }

    const baseUrl = (process.env.DASHSCOPE_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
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

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => "");
      return sendJson(res, upstream.status, {
        error: `阿里云百炼接口返回错误 (${upstream.status})：${errText.slice(0, 180)}`,
        code: "UPSTREAM_ERROR",
      });
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    const reader = upstream.body.getReader();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      res.write(value);
    }
    res.end();
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    if (!res.headersSent) {
      sendJson(res, isTimeout ? 504 : 502, {
        error: isTimeout
          ? "上游模型响应超时或连接已取消。"
          : `连接阿里云百炼失败：${err?.message || String(err)}`,
        code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
      });
    } else {
      res.end();
    }
  } finally {
    clearTimeout(totalTimer);
    releaseSlot();
  }
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath === "/api/chat") {
    return handleApiChat(req, res);
  }

  const normalized = path.normalize(urlPath === "/" ? "/index.html" : urlPath);
  const filePath = path.join(__dirname, normalized);
  if (
    !filePath.startsWith(__dirname) ||
    path.basename(filePath).startsWith(".env") ||
    normalized.includes("functions") ||
    normalized.includes("tests") ||
    path.basename(filePath) === "verify-remaining.mjs"
  ) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(content);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  const mode = process.env.DASHSCOPE_API_KEY
    ? `✅ 已检测到服务端阿里云百炼 Key（默认模型: ${process.env.DASHSCOPE_MODEL || DEFAULT_MODEL}）`
    : "🟡 服务端未配置 .env Key（当前使用内置本地离线引导引擎）";
  console.log(`启思小答已启动: http://127.0.0.1:${PORT}`);
  console.log(mode);
});
