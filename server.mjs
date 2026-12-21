// Production server for the Docker image (no nginx): serves the built app from ./dist and forwards /api/* to the backend.
// Runtime settings (plain env vars, no rebuild):
//   BACKEND_URL  where the API lives, e.g. https://my-api.onrender.com  (scheme optional; a trailing / or /api is tolerated)
//   PORT         port to listen on (hosts such as Render set it)
// The browser only ever talks to this server, so the login cookie stays first-party (SameSite=strict) and no CORS is needed.
import { createReadStream, statSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { extname, join, normalize, resolve, sep } from "node:path";
import { createGzip } from "node:zlib";

const ROOT = resolve(process.env.DIST_DIR ?? "dist");
const PORT = Number(process.env.PORT ?? 8080);
const TIMEOUT_MS = 120_000;

export function normalizeBackendUrl(raw = "") {
  let u = raw.replace(/\s+/g, "");
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  u = u.replace(/\/+$/, "").replace(/\/api(\/v1)?$/i, "").replace(/\/+$/, "");
  try { return new URL(u); } catch { return null; }
}
const backend = normalizeBackendUrl(process.env.BACKEND_URL);
if (!backend) { console.error("BACKEND_URL is missing or invalid. Set it to your backend, e.g. https://my-api.onrender.com"); process.exit(1); }

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".map": "application/json", ".webmanifest": "application/manifest+json" };
const GZIP = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".txt", ".map"]);
const HOP = new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "host"]);

function proxy(req, res) {
  const lib = backend.protocol === "https:" ? https : http;
  const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !HOP.has(k)));
  headers["x-forwarded-for"] = [req.headers["x-forwarded-for"], req.socket.remoteAddress].filter(Boolean).join(", ");
  headers["x-forwarded-proto"] = req.headers["x-forwarded-proto"] ?? "https";
  const up = lib.request({ protocol: backend.protocol, hostname: backend.hostname, port: backend.port || undefined, method: req.method, path: req.url, headers: { ...headers, host: backend.host }, timeout: TIMEOUT_MS }, (r) => {
    res.writeHead(r.statusCode ?? 502, Object.fromEntries(Object.entries(r.headers).filter(([k]) => !HOP.has(k))));
    r.pipe(res);
  });
  const fail = (e) => { if (res.headersSent) return res.destroy(); res.writeHead(502, { "content-type": "application/json" }); res.end(JSON.stringify({ error: { code: "bad_gateway", message: "The backend is unreachable right now. Please try again." } })); console.error("proxy error:", e.message); };
  up.on("timeout", () => up.destroy(new Error("upstream timeout")));
  up.on("error", fail);
  req.on("aborted", () => up.destroy());
  req.pipe(up);
}

function send(req, res, file, st) {
  const ext = extname(file).toLowerCase();
  const h = { "content-type": TYPES[ext] ?? "application/octet-stream", "x-content-type-options": "nosniff",
    "cache-control": file.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache" };
  const gz = GZIP.has(ext) && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
  if (gz) { h["content-encoding"] = "gzip"; h.vary = "Accept-Encoding"; } else h["content-length"] = st.size;
  res.writeHead(200, h);
  if (req.method === "HEAD") return res.end();
  const s = createReadStream(file);
  s.on("error", () => res.destroy());
  gz ? s.pipe(createGzip()).pipe(res) : s.pipe(res);
}

const server = http.createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? "/").split("?")[0]);
  if (path === "/api" || path.startsWith("/api/")) return proxy(req, res);
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { allow: "GET, HEAD" }); return res.end(); }
  const file = normalize(join(ROOT, path));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403); return res.end(); }
  try { const st = statSync(file); if (st.isFile()) return send(req, res, file, st); } catch { /* not a file: fall through */ }
  if (extname(path)) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("Not found"); } // a missing .js/.css must be a 404, never index.html
  const index = join(ROOT, "index.html");
  send(req, res, index, statSync(index)); // single-page app: any other path is a client route
});
server.requestTimeout = 0; // large uploads
server.listen(PORT, () => console.log(`frontend on :${PORT}, /api -> ${backend.origin}`));
