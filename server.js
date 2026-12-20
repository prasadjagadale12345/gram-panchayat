/* Smart Gram Panchayat - web server (no npm packages needed, Node 18+).
   Serves the website from /public and the REST API under /api, with one shared database for all users.
   Run:  node server.js        then open  http://localhost:3000                                      */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const api = require('./logic');
const PORT = +process.env.PORT || 3000, HOST = process.env.HOST || '0.0.0.0';
const PUBLIC = __dirname;
// only these files are public (server code, data and package files are never served)
const ALLOWED = new Set(['index.html', 'style.css', 'app.js', 'config.js', 'pwa.js', 'qrcode.js', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'village.svg']);
const MAX_BODY = 8 * 1024 * 1024;           // photos are sent as base64 inside JSON
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const SEC = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin' };

// very small brute-force guard for login/register: 15 tries per 10 minutes per IP
const tries = new Map();
function limited(ip) {
  const now = Date.now(), t = (tries.get(ip) || []).filter(x => now - x < 6e5); t.push(now); tries.set(ip, t); return t.length > 15;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of tries) if (!v.some(x => now - x < 6e5)) tries.delete(k); }, 6e5).unref();

function send(res, status, data) {
  const body = JSON.stringify(data === undefined ? null : data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error('फोटो/डेटा खूप मोठा आहे (कमाल 8 MB)'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { if (!chunks.length) return resolve({}); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const ip = req.socket.remoteAddress || '';
  if (/^\/api\/auth\//.test(url.pathname) && req.method === 'POST' && limited(ip)) return send(res, 429, { message: 'खूप प्रयत्न झाले. १० मिनिटांनी पुन्हा प्रयत्न करा.' });
  try {
    const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readBody(req) : undefined;
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const out = api.call(url.pathname.replace(/^\/api/, '') + url.search, req.method, body, token);
    send(res, 200, out);
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    send(res, status, { message: status === 500 ? 'सर्व्हर एरर. कृपया पुन्हा प्रयत्न करा.' : e.message });
  }
}

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
  const name = p.slice(1);
  if (!ALLOWED.has(name)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 — पान सापडले नाही'); }
  const file = path.join(PUBLIC, name);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 — पान सापडले नाही'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...SEC });
    res.end(data);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') return send(res, 200, { ok: true });
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res, url);
}).listen(PORT, HOST, () => {
  console.log(`\n  ✔ Smart Gram Panchayat is running\n    Open on this computer : http://localhost:${PORT}\n    Same Wi-Fi / mobile   : http://<this-computer-IP>:${PORT}\n`);
});
