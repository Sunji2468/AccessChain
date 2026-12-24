// Serves apps/web/dist the way GitHub Pages serves a project site, so the production build can be checked under a sub-path
// before it is published: files under /<name>/, CORS "*" on every file, no caching, and the 404.html page (with status 404)
// for any path that is not a file.
// Usage: node scripts/pages-emulator.mjs [--name AccessChain] [--port 8090] [--dir apps/web/dist]
import { readFile, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const name = arg("name", "AccessChain");
const port = Number(arg("port", "8090"));
const dir = path.resolve(arg("dir", "apps/web/dist"));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".md": "text/markdown; charset=utf-8", ".hocon": "text/plain; charset=utf-8" };
const base = `/${name}/`;
async function fileFor(rel) {
  const full = path.resolve(dir, rel);
  if (!full.startsWith(dir)) return null;
  let target = full;
  try { const s = await stat(full); if (s.isDirectory()) target = path.join(full, "index.html"); } catch { return null; }
  try { await stat(target); return target; } catch { return null; }
}
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "max-age=0, no-cache" };
  if (url.pathname === `/${name}`) { res.writeHead(301, { ...headers, Location: base }); return res.end(); }
  if (!url.pathname.startsWith(base)) { res.writeHead(404, { ...headers, "Content-Type": "text/html" }); return res.end("<h1>404</h1>"); }
  const rel = decodeURIComponent(url.pathname.slice(base.length));
  const file = await fileFor(rel);
  if (file) { res.writeHead(200, { ...headers, "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" }); return res.end(await readFile(file)); }
  const page = await readFile(path.join(dir, "404.html")).catch(() => Buffer.from("<h1>404</h1>"));
  res.writeHead(404, { ...headers, "Content-Type": TYPES[".html"] });
  res.end(page);
}).listen(port, "127.0.0.1", () => console.log(`Pages emulator: http://127.0.0.1:${port}${base}`));
