// Mahalliy sinov serveri: node test/server.js → http://localhost:4173  (soxta baza, haqiqiy tarmoqsiz)
const http = require('http'), fs = require('fs'), path = require('path');
const { api, init, T, R, ai } = require('./fake.js');
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', mp3: 'audio/mpeg', mp4: 'video/mp4', svg: 'image/svg+xml' };
const srv = http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname !== '/api/posts') { const f = path.join(R, path.normalize(decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))); if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': MIME[f.split('.').pop()] || 'application/octet-stream' }); return fs.createReadStream(f).pipe(s); }
  let b = ''; for await (const c of q) b += c; let body = {}; try { body = b ? JSON.parse(b) : {}; } catch (e) {}
  const res = { setHeader: (k, v) => s.setHeader(k, v), status(c) { s.statusCode = c; return this; }, json(d) { s.setHeader('Content-Type', 'application/json'); s.end(JSON.stringify(d)); return this; }, send(d) { s.end(d); return this; }, end(d) { s.end(d); return this; }, write: d => s.write(d), flushHeaders: () => s.flushHeaders() };
  try { await api({ query: Object.fromEntries(u.searchParams), headers: q.headers, method: q.method, body }, res); } catch (e) { console.error(e); s.statusCode = 500; s.end(); }
});
module.exports = { srv, init, T, ai };
if (require.main === module) srv.listen(4173, () => console.log('http://localhost:4173'));
