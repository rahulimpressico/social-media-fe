// Netlify build step: forwards /api/* to the backend named in the BACKEND_URL env var (set it in Netlify -> Site settings -> Environment variables).
// Netlify's toml redirects cannot read env vars, so this writes dist/_redirects instead. The browser only ever talks to the Netlify domain,
// which keeps the SameSite=strict login cookie first-party and needs no CORS setup.
import { writeFileSync } from "node:fs";

if ((process.env.VITE_API_URL ?? "").trim()) {
  console.log("Netlify: VITE_API_URL is set, the browser calls the backend directly, so no /api proxy redirect is written.");
  process.exit(0);
}
const raw = (process.env.BACKEND_URL ?? "").trim().replace(/\/+$/, "");
let url;
try { url = new URL(raw); } catch { /* handled below */ }
if (!url || url.protocol !== "https:" || /your-service|example\.com/i.test(url.hostname)) {
  console.error(`\nBACKEND_URL is missing or invalid (got "${raw}").\nSet it in Netlify to your deployed backend, e.g. https://my-api.onrender.com (https, no /api suffix).\n`);
  process.exit(1);
}
writeFileSync("dist/_redirects", `/api/*  ${url.origin}/api/:splat  200!\n`);
console.log(`Netlify: /api/* -> ${url.origin}/api/*`);
