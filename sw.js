// ถอดรหัสไฟล์เกมในเครื่องของผู้เล่น · ไม่มีกุญแจ = ปล่อยผ่านไปหน้าใส่ token
const BASE = new URL('./', self.location).pathname, OPEN = new Set(['sw.js', 'gate.json', 'gate.webp', 'gate.png', 'gate.woff2', 'README.md']);
let list = null, key = null;
const db = () => new Promise((ok, no) => { const r = indexedDB.open('gate', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const readKey = async () => { const d = await db(); return new Promise((ok) => { const r = d.transaction('k').objectStore('k').get('key'); r.onsuccess = () => { d.close(); ok(r.result ?? null); }; r.onerror = () => { d.close(); ok(null); }; }); };
const open = async (buf) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
async function index(fresh) {
  if (list && !fresh) return list; key = await readKey(); if (!key) return (list = null);
  try { const r = await fetch(BASE + 'm.bin', { cache: 'no-cache' }); if (!r.ok) throw 0; const b = await r.arrayBuffer(); try { list = JSON.parse(new TextDecoder().decode(await open(b))); } catch { list = null; } } catch { /* ออฟไลน์: ใช้รายการเดิม */ }
  return list;
}
async function serve(req, path) {
  const page = req.mode === 'navigate'; const all = await index(page || path.endsWith('version.json')); if (!all) return fetch(req);
  const name = page ? 'index.html' : path; let e = all[name]; if (!e) return new Response('', { status: 404 });
  let r = await fetch(BASE + 'd/' + e[0]); if (r.status === 404) { e = (await index(true))?.[name]; if (!e) return new Response('', { status: 404 }); r = await fetch(BASE + 'd/' + e[0]); } if (!r.ok) return new Response('', { status: r.status });
  const body = await open(await r.arrayBuffer()), n = body.byteLength, h = { 'content-type': e[1], 'accept-ranges': 'bytes', 'cache-control': 'no-store' }, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  if (m && (m[1] || m[2])) { const a = m[1] ? +m[1] : Math.max(0, n - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1; if (a > b) return new Response('', { status: 416, headers: { 'content-range': `bytes */${n}` } }); return new Response(body.slice(a, b + 1), { status: 206, headers: { ...h, 'content-range': `bytes ${a}-${b}/${n}`, 'content-length': String(b - a + 1) } }); }
  return new Response(body, { headers: { ...h, 'content-length': String(n) } });
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'key') { list = null; e.waitUntil(index(true).then(l => e.source?.postMessage(l ? 'open' : 'shut'))); } });
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (u.origin !== self.location.origin || !u.pathname.startsWith(BASE) || !['GET', 'HEAD'].includes(e.request.method)) return; const p = decodeURIComponent(u.pathname.slice(BASE.length)); if (OPEN.has(p) || p === 'm.bin' || p.startsWith('d/')) return; e.respondWith(serve(e.request, p)); });
