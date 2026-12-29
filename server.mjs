import { readFile, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname);
const DEFAULT_PORT = Number(process.env.PORT || 5178);
const CACHE_TTL_MS = 10 * 60 * 1000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8"
};

const apiCache = new Map();

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function getCached(key) {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    apiCache.delete(key);
    return null;
  }
  return entry.payload;
}

function setCached(key, payload) {
  if (apiCache.size > 80) {
    const firstKey = apiCache.keys().next().value;
    if (firstKey) apiCache.delete(firstKey);
  }
  apiCache.set(key, { ts: Date.now(), payload });
}

async function readBody(req, maxBytes = 512 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("Request body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function resolveStaticPath(pathname) {
  const decoded = decodeURIComponent(pathname);
  const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const resolved = path.resolve(ROOT_DIR, rel);
  if (!resolved.startsWith(ROOT_DIR + path.sep) && resolved !== ROOT_DIR) {
    return null;
  }
  return resolved;
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = reqUrl.pathname;

    // 1. Health endpoint
    if (pathname === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, {
        ok: true,
        mode: "local",
        hasDeepSeekKey: Boolean(process.env.DEEPSEEK_API_KEY),
        hasOpenReviewToken: Boolean(process.env.OPENREVIEW_TOKEN)
      });
    }

    // 2. HuggingFace Papers cached proxy
    if (pathname.startsWith("/api/hf/") && req.method === "GET") {
      const upstreamPath = pathname.slice("/api/hf".length) + reqUrl.search;
      const cached = getCached(upstreamPath);
      if (cached) {
        return sendJson(res, 200, cached);
      }
      try {
        const upRes = await fetch(`https://huggingface.co/api${upstreamPath}`, {
          headers: { Accept: "application/json", "User-Agent": "openreview-xhs-local/2.0" }
        });
        const data = await upRes.json();
        if (upRes.ok) setCached(upstreamPath, data);
        return sendJson(res, upRes.status, data);
      } catch (err) {
        return sendJson(res, 502, { error: String(err?.message || "HF proxy failed") });
      }
    }

    // 3. OpenReview v2 optional token proxy
    if (pathname === "/api/openreview" && req.method === "GET") {
      const headers = { Accept: "application/json", "User-Agent": "openreview-xhs-local/2.0" };
      if (process.env.OPENREVIEW_TOKEN) {
        headers.Authorization = `Bearer ${process.env.OPENREVIEW_TOKEN}`;
      }
      try {
        const upRes = await fetch(`https://api2.openreview.net/notes${reqUrl.search}`, { headers });
        const data = await upRes.json().catch(() => ({ error: "Invalid upstream response" }));
        return sendJson(res, upRes.status, data);
      } catch (err) {
        return sendJson(res, 502, { error: String(err?.message || "OpenReview proxy failed") });
      }
    }

    // 4. DeepSeek AI proxy (server key is ONLY sent to api.deepseek.com)
    if (pathname === "/api/ai/chat" && req.method === "POST") {
      const key = process.env.DEEPSEEK_API_KEY;
      if (!key) {
        return sendJson(res, 400, {
          error: "本地服务未设置 DEEPSEEK_API_KEY 环境变量，请设置后重启或在前端填写密钥。"
        });
      }
      try {
        const raw = await readBody(req);
        const body = JSON.parse(raw || "{}");
        const payload = {
          model: body.model || "deepseek-chat",
          messages: Array.isArray(body.messages) ? body.messages : [],
          temperature: typeof body.temperature === "number" ? body.temperature : 0.3,
          max_tokens: Math.min(2000, Math.max(64, Number(body.max_tokens || 900)))
        };
        const upRes = await fetch("https://api.deepseek.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`
          },
          body: JSON.stringify(payload)
        });
        const data = await upRes.json().catch(() => ({ error: "Invalid AI response" }));
        return sendJson(res, upRes.status, data);
      } catch (err) {
        return sendJson(res, 502, { error: String(err?.message || "AI proxy failed") });
      }
    }

    // 5. Static file server (with path traversal guard)
    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendJson(res, 405, { error: "Method not allowed" });
    }

    // Reject obvious raw or encoded traversal sequences before normalizing
    if ((req.url || "").includes("..") || (req.url || "").toLowerCase().includes("%2e%2e")) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    let filePath;
    try {
      filePath = resolveStaticPath(pathname);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }

    if (!filePath) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    // Disallow dotfiles such as .env / .git
    const base = path.basename(filePath);
    if (base.startsWith(".") || filePath.includes(`${path.sep}.git${path.sep}`)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    try {
      const info = await stat(filePath);
      if (info.isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      const ext = path.extname(filePath).toLowerCase();
      const content = await readFile(filePath);
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=300"
      });
      res.end(req.method === "HEAD" ? undefined : content);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
    }
  });
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const server = createServer();
  server.listen(DEFAULT_PORT, "127.0.0.1", () => {
    console.log(`小论书 · OpenReview XHS 本地服务已启动：http://127.0.0.1:${DEFAULT_PORT}`);
    console.log(`DeepSeek 代理密钥：${process.env.DEEPSEEK_API_KEY ? "已配置" : "未配置（可在前端填写）"}`);
  });
}
