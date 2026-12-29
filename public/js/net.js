// Main online. Dua jalur: ruang bersama artifact Claude, atau server WebSocket sendiri (server.js).
export const net = { peers: new Map(), on: false, mode: '', id: null, cb: () => {}, room: null };
let ws, room, last = 0, retry = 0; const TOP = ['chat', 'teman', 'kirim', 'emot'];
export async function connect(cb) {
  net.cb = cb;
  if (globalThis.claude?.use) { try { room = await globalThis.claude.use('room'); } catch { room = null; }
    if (room) { net.mode = 'room'; room.onConnection((c) => { net.on = c; }, () => { net.on = false; }); room.onPeers(({ peers }) => { const seen = new Set(); for (const p of peers) { if (p.sameTab) { net.id = p.peer; continue; } if (p.kind !== 'viewer' || !p.presence?.n) continue; seen.add(p.peer); const o = net.peers.get(p.peer); if (!o || o.raw !== p.presence) net.peers.set(p.peer, { ...(o || {}), raw: p.presence, s: p.presence }); } for (const k of net.peers.keys()) if (!seen.has(k)) { net.cb('keluar', net.peers.get(k).s, k); net.peers.delete(k); } }, () => { net.on = false; }); for (const t of TOP) room.on(t, (m) => { if (!m.sameTab && m.data && (!m.data.to || m.data.to === net.id)) net.cb(t, m.data, m.peer); }, () => {}); return; }
    return; }
  if (location.protocol.startsWith('http')) sock();
}
function sock() {
  const q = new URLSearchParams(location.search).get('server') || globalThis.TANGSEL_SERVER; const url = q || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
  try { ws = new WebSocket(url); } catch { return; } net.mode = 'ws';
  ws.onopen = () => { net.on = true; retry = 0; }; ws.onclose = () => { const was = net.on; net.on = false; net.peers.clear(); if (was || retry < 3) setTimeout(sock, 2000 * ++retry); };
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'id') net.id = m.id; else if (m.t === 's') { for (const [id, s] of m.l) if (id !== net.id && s) net.peers.set(id, { ...(net.peers.get(id) || {}), s }); } else if (m.t === 'x') { const p = net.peers.get(m.id); if (p) { net.cb('keluar', p.s, m.id); net.peers.delete(m.id); } } else if (m.t === 'e') net.cb(m.k, m.d, m.id); };
}
export function pushState(s, now) { if (now - last < 100) return; last = now; if (room) room.presence({ ...s }).catch(() => {}); else if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 's', s })); }
export function emit(k, d) { if (room) room.emit(k, d).catch(() => {}); else if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'e', k, d })); }
