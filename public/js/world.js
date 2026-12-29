// Peta Ciater–Buaran–Puspitek (skala dipadatkan). Utara = -z, timur = +x, 1 unit = 1 meter.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { U, M, Builder, Collider, textSign, enhance, NOISE, rnd, clamp, lerp } from './core.js';

const V = (x, z) => new THREE.Vector3(x, 0, z);
export const ROADS = [
  { id: 'puspitek', name: 'Jl. Raya Puspitek', w: 6.5, pts: [[-180, -296], [-176, -230], [-165, -170], [-150, -60], [-132, 40], [-112, 130], [-62, 222], [20, 246], [120, 256], [240, 262], [350, 262], [480, 272]] },
  { id: 'ciater', name: 'Jl. Ciater Raya', w: 6.5, pts: [[172, -296], [184, -230], [196, -130], [220, -20], [215, 60], [215, 130], [224, 200], [240, 262]] },
  { id: 'stasiun', name: 'Jl. Raya Rawa Buntu', w: 5, pts: [[-180, -296], [-90, -288], [0, -292], [90, -290], [172, -296]] },
  { id: 'barat', name: 'Jl. Ciater Barat', w: 4.2, pts: [[-150, -60], [-60, -48], [40, -36], [130, -28], [220, -20]] },
  { id: 'cisauk', name: 'Jl. Raya Cisauk', w: 4.5, pts: [[-165, -170], [-250, -178], [-340, -190], [-480, -205]] },
  { id: 'puspa', name: 'Kawasan Puspitek', w: 4, pts: [[-62, 222], [-58, 270], [-52, 340], [-50, 440]] },
  { id: 'tandon', name: 'Jl. Tandon Ciater', w: 3.5, pts: [[196, -130], [230, -128], [268, -128]] },
  { id: 'gang', name: 'Gang Buaran', w: 2.4, pts: [[120, 256], [122, 232], [150, 222], [196, 222], [226, 212]] },
  { id: 'cl0', name: 'Griya Ciater Asri', w: 3.6, pave: 1, pts: [[215, 115], [192, 115], [80, 115]] },
  { id: 'cl1', name: 'Griya Ciater Asri', w: 3, pave: 1, pts: [[192, 115], [192, 75], [80, 75], [80, 115]], sharp: 1 },
  { id: 'cl2', name: 'Griya Ciater Asri', w: 3, pave: 1, pts: [[192, 115], [192, 155], [80, 155], [80, 115]], sharp: 1 },
];
for (const r of ROADS) {
  const c = r.sharp ? new THREE.CatmullRomCurve3(r.pts.flatMap((p, i) => { const o = []; const n = r.pts[i + 1]; o.push(V(...p)); if (n) for (let k = 1; k < 5; k++) o.push(V(lerp(p[0], n[0], k / 5), lerp(p[1], n[1], k / 5))); return o; }), false, 'catmullrom', 0)
    : new THREE.CatmullRomCurve3(r.pts.map(p => V(...p)), false, 'centripetal');
  r.len = c.getLength(); r.s = c.getSpacedPoints(Math.round(r.len / 4)); r.curve = c;
}
export const road = (id) => ROADS.find(r => r.id === id);
export const riverX = (z) => -330 + 24 * Math.sin(z / 95) + 10 * Math.sin(z / 41);
const LAKE = { x: 330, z: -128, a: 58, b: 44 };
const N = 1000, H = N / 2;
export const mask = new Uint8Array(N * N); // 0 kosong, 1 jalan, 2 trotoar/tepi, 3 dipakai bangunan
const mi = (x, z) => { const i = Math.floor(x + H), j = Math.floor(z + H); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
export const maskAt = (x, z) => { const i = mi(x, z); return i < 0 ? 0 : mask[i]; };
const stamp = (x, z, r, v) => { for (let i = -Math.ceil(r); i <= r; i++) for (let j = -Math.ceil(r); j <= r; j++) if (i * i + j * j <= r * r + 1) { const k = mi(x + i, z + j); if (k >= 0 && (mask[k] === 0 || v < mask[k])) mask[k] = v; } };
for (const r of ROADS) for (const p of r.s) stamp(p.x, p.z, r.w + (r.pave || r.w < 3 ? .6 : 2.6), 2);
for (const r of ROADS) for (let i = 0; i < r.s.length * 4; i++) { const p = r.curve.getPointAt(i / (r.s.length * 4 - 1)); stamp(p.x, p.z, r.w, 1); }
const rectPts = (f, x0, x1, z0, z1, cb, st = 1) => { for (let x = x0; x <= x1; x += st) for (let z = z0; z <= z1; z += st) { const [a, b] = f.w(x, z); if (cb(a, b) === false) return false; } return true; };
const reserve = (f, x0, x1, z0, z1) => rectPts(f, x0, x1, z0, z1, (a, b) => { const k = mi(a, b); if (k >= 0 && mask[k] !== 1) mask[k] = 3; }, .7);
const free = (f, x0, x1, z0, z1) => rectPts(f, x0, x1, z0, z1, (a, b) => { if (Math.abs(a) > 495 || Math.abs(b) > 495) return false; const m = maskAt(a, b); return m === 0 && wet(a, b) < 0 && b > -300; }, 1.5);
function wet(x, z) { const d = 1 - Math.abs(x - riverX(z)) / 24, l = 1 - Math.hypot((x - LAKE.x) / LAKE.a, (z - LAKE.z) / LAKE.b); return Math.max(d, l * 2.2); }
export function terrainH(x, z) { const w = wet(x, z); if (w <= 0) return 0; const s = clamp(w * 1.7, 0, 1); return -4.2 * s * s * (3 - 2 * s); }
export const groundH = (x, z) => (Math.abs(x) > 500 || maskAt(x, z) === 1 || maskAt(x, z) === 2) ? 0 : terrainH(x, z);

// ---------- area interior (ditempatkan jauh dari peta) ----------
export const AREA = { home: { x: 2000, y: 0, z: 0 }, mart: { x: 2200, y: 0, z: 0 }, office: { x: 3300, y: 60, z: 0 }, train: { x: 2700, y: 0, z: 0 } };
export const PLACES = {}; // id → {x,z,name,type}
const place = (id, x, z, name, type = 'poi') => (PLACES[id] = { id, x, z, name, type });
export const INTERACT = []; // titik interaksi
const act = (id, x, y, z, label, r = 1.9, area = 'out') => INTERACT.push({ id, x, y, z, label, r, area });
export const LAMPS = []; const NIGHTL = [];
const signs = { hijau: ['#0f5132', '#fff'], biru: ['#114b8c', '#fff'], kuning: ['#f3b61f', '#1c1c1c'], merah: ['#b3261e', '#fff'], putih: ['#f4f1e8', '#20201f'] };
const S = (t, k = 'hijau', a = 4, o) => textSign(t, signs[k][0], signs[k][1], a, o);

const B = new Builder();
const R = rnd(7);
const pick = (a, r = R) => a[Math.floor(r() * a.length)];
const WALL = ['#e9e1d0', '#d9d4c7', '#e8d9b8', '#cfd8d6', '#e3c9b0', '#bfcdbf', '#dfe3e6', '#d7b99a', '#c9b7a5'];
const ROOF = ['#9c4a2f', '#8a3b28', '#74392c', '#5a4a45', '#a65a38', '#4d5257'];

// ---------- komponen bangunan ----------
function window_(f, x, y, z, w, h, ry = 0, frame = '#f1efe9') {
  const g = f.sub(x, y, z, ry); g.box('plain', frame, 0, -.08, 0, w + .18, h + .16, .1); g.quad('win', '#33454d', 0, h / 2, .062, w, h); g.box('plain', frame, 0, 0, .06, .05, h, .04);
  g.box('concrete', '#c8c3b8', 0, -.16, .06, w + .3, .08, .22);
}
function door(f, x, y, z, w = .95, h = 2.1, c = '#6b4226', ry = 0) { const g = f.sub(x, y, z, ry); g.box('plain', '#e8e4da', 0, 0, 0, w + .16, h + .1, .1); g.box('wood', c, 0, 0, .04, w, h, .08); g.sph('metal', '#c9b37a', w * .36, 1, .11, .04); }
function ac(f, x, y, z, ry = 0) { const g = f.sub(x, y, z, ry); g.box('plain', '#e9ecec', 0, 0, .18, .8, .55, .32); g.cyl('plain', '#5a6062', 0, .27, .35, .2, .02, 14); g.geo('plain', '#6b7275', new THREE.CylinderGeometry(.2, .2, .02, 14), -.08, .28, .345, 1, 1, 1, Math.PI / 2); }
function toren(f, x, y, z) { for (const [a, b] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) f.cyl('metal', '#7a7f82', x + a, y, z + b, .05, 1.2, 6); f.box('concrete', '#aaa', x, y + 1.2, z, 1.3, .08, 1.3); f.cyl('plain', '#e58b2b', x, y + 1.28, z, .55, 1.2, 14); f.cyl('plain', '#d67a1c', x, y + 2.48, z, .55, .22, 14, .35); }
function lampPost(x, z, ry, h = 6.5) { const f = B.frame(x, 0, z, ry); f.cyl('metal', '#6d7478', 0, 0, 0, .09, h, 8, .7); f.rod('metal', '#6d7478', [0, h, 0], [0, h + .35, 1.6], .05); f.box('metal', '#4b5053', 0, h + .27, 1.8, .24, .1, .6); f.box('emis', '#ffd9a0', 0, h + .24, 1.8, .18, .04, .5); const [a, b] = f.w(0, 1.8); LAMPS.push({ x: a, y: h, z: b }); f.col(0, 0, .2, .2, h); }

export const HOUSES = [];
function house(f, o) { // muka ke +z, garis depan lahan di z=0, luas w×d
  const { w = 10, d = 14, floors = 1, wall = '#e9e1d0', roof = '#9c4a2f', accent = '#5b6b66', set = 4.6, kampung = false, r = R } = o; const hw = w - .5, z1 = -set, dep = d - set - 1.2, zc = z1 - dep / 2, H1 = 3.2 * floors + .15;
  f.box('concrete', '#b9b4a9', 0, 0, -d / 2, w, .06, d);
  f.box('concrete', '#8e8a82', 0, .02, zc, hw + .2, .14, dep + .3);
  f.cbox('plaster', wall, 0, .1, zc, hw, H1, dep);
  if (floors === 2) { f.box('concrete', '#d8d3c8', 0, 3.2, z1 + .45, hw + .1, .18, 1.1); f.box('plaster', accent, -hw * .26, 3.35, z1 + .06, hw * .44, 2.9, .22); }
  // atap
  const ov = .7; if (kampung || r() < .55) f.gable(roof, 0, H1 + .08, zc, hw + ov * 2, 2.1, dep + ov * 2); else f.hip(roof, 0, H1 + .08, zc, hw + ov * 2, 2.2, dep + ov * 2);
  f.box('wood', '#5b4030', 0, H1 - .02, zc, hw + ov * 2, .14, dep + ov * 2);
  // depan
  const dx = hw * .18; door(f, dx, .12, z1 + .03, .95, 2.15, pick(['#6b4226', '#4a2f20', '#7b5a3a', '#2f4a42'], r)); window_(f, dx + 1.75 > hw / 2 - .7 ? dx - 1.7 : dx + 1.7, 1, z1 + .03, 1.3, 1.25); window_(f, -hw * .3, 1, z1 + .03, 1.5, 1.3);
  if (floors === 2) { window_(f, -hw * .26, 4.2, z1 + .2, 1.8, 1.4); window_(f, hw * .25, 4.2, z1 + .03, 1.3, 1.4); ac(f, hw * .43, 4.4, z1); for (let i = 0; i < 9; i++) f.cyl('metal', '#3c4346', hw * .02 + i * .45, 3.38, z1 + .92, .02, .8, 5); f.box('metal', '#3c4346', hw * .02 + 1.8, 4.16, z1 + .92, 3.8, .05, .05); }
  for (const sd of [-1, 1]) for (let k = 0; k < floors; k++) window_(f, sd * hw / 2, 1 + k * 3.2, zc - 1, 1, 1.1, sd * Math.PI / 2);
  if (r() < .55) toren(f, -hw / 2 + 1, H1 + (kampung ? .2 : 1.1), zc - dep * .28);
  // carport
  f.box('metal', '#55606a', -hw * .27, 2.65, -set / 2 + .1, hw * .46, .08, set - .4); f.cyl('metal', '#4a5258', -hw * .48, 0, -.5, .05, 2.65, 6); f.cyl('metal', '#4a5258', -hw * .06, 0, -.5, .05, 2.65, 6);
  f.box('emis', '#ffe2b0', dx + .7, 2.35, z1 + .1, .14, .2, .14);
  // pagar
  const fc = pick(['#2f3437', '#3f2f28', '#5a6064', '#2c4a3f'], r); f.cbox('plaster', accent, hw / 2 - .1, 0, -.1, .35, 1.6, .35); f.cbox('plaster', accent, -hw / 2 + .1, 0, -.1, .35, 1.6, .35);
  if (!o.open) { f.cbox('plaster', wall, dx + 1.7, 0, -.1, hw / 2 - dx - 1.6, .7, .16); for (let x = dx + .2; x < hw / 2 - .2; x += .22) f.box('metal', fc, x, .7, -.1, .03, .75, .03); f.box('metal', fc, hw * .33, 1.4, -.1, hw * .34, .05, .05); }
  // tanaman pot
  for (let i = 0; i < 3; i++) { const px = hw * .2 + i * .75, pz = -.75; f.cyl('plain', pick(['#a5512f', '#e8e4da', '#39434a'], r), px, .05, pz, .2, .34, 10, 1.25); f.sph('grass', '#3f7a2e', px, .65, pz, .3, .36, .3); }
  // got & tempat sampah
  f.cyl('plain', pick(['#2c6e49', '#b3261e', '#2b5f9e'], r), -hw * .46, 0, .45, .24, .6, 10, 1.15);
  reserve(f, -w / 2, w / 2, -d, 0);
}
function ruko(f, o) { // ruko menghadap +z
  const { w = 5, d = 12, floors = 2, wall = '#dfe3e6', name, k = 'biru', r = R, open = true } = o; const H1 = 3.6 * floors;
  f.box('concrete', '#a9a59b', 0, 0, 2.2, w, .12, 4.4); f.cbox('plaster', wall, 0, 0, -d / 2, w, H1, d); f.box('concrete', '#c9c5bb', 0, H1, -d / 2, w + .1, .35, d + .1);
  if (open) { f.quad('win', '#2c3a40', 0, 1.5, .03, w - .8, 2.7); f.box('metal', '#8d979c', 0, 2.85, .1, w - .5, .42, .3); f.box('emis', '#fff0d0', 0, 2.8, .3, w - 1.2, .06, .1); }
  else { for (let y = .1; y < 2.8; y += .14) f.box('metal', pick(['#7d8f98', '#8a9aa2']), 0, y, .05, w - .7, .11, .06); }
  for (let i = 1; i < floors; i++) { window_(f, -w * .24, i * 3.6 + .9, .02, 1.3, 1.5); window_(f, w * .24, i * 3.6 + .9, .02, 1.3, 1.5); } ac(f, w * .4, 3.75, .02);
  f.geo('plain', pick(['#b3261e', '#1d5fa8', '#1f7a4a', '#d9822b'], r), new THREE.BoxGeometry(1, 1, 1), 0, 3.2, .95, w, .05, 1.9, .28);
  if (name) { f.box('plain', '#333', 0, 3.6, .1, w - .3, .95, .14); f.sign(S(name, k, (w - .4) / .85, { stripe: k === 'putih' ? '#b3261e' : null }), 0, 4.07, .18, w - .4, .85); }
  reserve(f, -w / 2, w / 2, -d, 4);
}
function warung(f, name, k = 'kuning', o = {}) { // warung kelontong terbuka
  const w = 5.4; f.box('concrete', '#b0aa9d', 0, 0, .8, w, .14, 6.6); f.cbox('plaster', o.wall || '#7fb7a4', 0, 0, -2.3, w, 2.9, .15); f.cbox('plaster', o.wall || '#7fb7a4', -w / 2, 0, -.9, .15, 2.9, 2.9); f.cbox('plaster', o.wall || '#7fb7a4', w / 2, 0, -.9, .15, 2.9, 2.9);
  f.geo('metal', '#8a5b45', new THREE.BoxGeometry(1, 1, 1), 0, 3.15, .3, w + .8, .07, 6.2, .1); f.cyl('wood', '#6b4d35', -w / 2 + .1, 0, 3, .07, 3, 8); f.cyl('wood', '#6b4d35', w / 2 - .1, 0, 3, .07, 3, 8);
  f.cbox('wood', '#8a6240', 0, 0, .75, w - .4, .95, .6); f.box('glass', '#bfe0e0', -1.1, .95, .75, 1.8, .55, .5);
  const cs = ['#d93d2b', '#f1b51c', '#2b7bd1', '#2f9e4f', '#e86fa0', '#f07b22', '#6a3fb5', '#fff']; for (let y = 0; y < 5; y++) { f.box('wood', '#a47c52', 0, .35 + y * .5, -2, w - .3, .04, .4); for (let x = -2.4; x < 2.45; x += .24) f.box('plain', pick(cs), x, .39 + y * .5, -2 + (R() - .5) * .1, .17, .2 + R() * .2, .18); }
  for (let x = -2.3; x < 2.4; x += .28) for (let j = 0; j < 3; j++) f.box('plain', pick(cs), x, 2.55 - j * .24, 2.6, .17, .21, .03); // renceng sachet
  for (let i = 0; i < 3; i++) { f.cyl('plain', '#7cc7e8', 1.3 + i * .42, .14, 1.7, .17, .42, 12); f.cyl('plain', '#7cc7e8', 1.3 + i * .42, .56, 1.7, .08, .1, 10); } // galon
  for (let i = 0; i < 3; i++) { f.cyl('plain', '#4caf50', -2.2 + i * .4, .14, 1.7, .16, .36, 12); f.sph('plain', '#4caf50', -2.2 + i * .4, .5, 1.7, .16, .08, .16); }
  f.box('emis', '#e8f3ff', 0, 2.75, 1.4, 1.2, .06, .08); f.sign(S(name, k, 5), 0, 3.35, 3.3, 4.6, .92); f.box('plain', '#333', 0, 2.88, 3.25, 4.7, .95, .06);
  f.cbox('wood', '#7a5638', -1.6, .14, 2.6, 1.7, .42, .35); reserve(f, -3.2, 3.2, -3, 4);
  return f.w(0, 1.75);
}
function mart(f) { // minimarket "Betamart"
  const w = 13; f.box('concrete', '#8f8d88', 0, .0, 5, w + 3, .05, 10); f.cbox('plaster', '#f2f2ee', 0, 0, -6, w, 4.6, 12);
  f.box('plain', '#d3202a', 0, 3.3, .25, w + .1, .35, .5); f.box('plain', '#f3c31c', 0, 3.65, .25, w + .1, .3, .5); f.box('plain', '#1f5fb0', 0, 3.95, .25, w + .1, .75, .5);
  f.sign(S('BETAMART', 'biru', 7), 0, 4.32, .51, 4.9, .7); f.quad('win', '#5c7680', -3.2, 1.6, .04, 5.6, 2.8); f.quad('win', '#5c7680', 4, 1.6, .04, 4, 2.8); f.box('metal', '#c9d0d3', .9, 0, .05, 2.2, 2.9, .12); f.quad('win', '#8fb0ba', .35, 1.4, .13, .95, 2.6); f.quad('win', '#8fb0ba', 1.45, 1.4, .13, .95, 2.6);
  f.box('emis', '#f4f8ff', 0, 3.2, 1, w - 2, .05, .15); f.sign(S(['BUKA', '06.00-23.00'], 'merah', 1.6), 5.1, 2.1, .1, 1.1, .7);
  for (let i = 0; i < 4; i++) f.box('mark', '#eee', -5 + i * 3.3, .06, 5, .12, .01, 5);
  f.cbox('plain', '#e8edf0', -5.6, 0, 1, 1.2, 1.1, .8); f.sign(S('ES KRIM', 'biru', 2.2), -5.6, .6, 1.42, 1, .45); f.cyl('metal', '#c9d0d3', 7.2, 0, 8, .12, 6, 8); f.box('plain', '#1f5fb0', 7.2, 5, 8, 2.2, 1.5, .2); f.sign(S(['BETAMART', '24 jam ATM'], 'biru', 1.6), 7.2, 5.75, 8.12, 2.1, 1.35); f.sign(S(['BETAMART', '24 jam ATM'], 'biru', 1.6), 7.2, 5.75, 7.88, 2.1, 1.35, Math.PI);
  reserve(f, -8, 8, -13, 10.5); return f.w(.9, 1.2);
}

// ---------- pohon ----------
const TREES = []; // {x,z,k,s,r}
const tree = (x, z, k, s = 1) => { TREES.push({ x, z, k, s, r: R() * 6.28 }); };
function leafTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = rnd(kind + 3);
  if (kind === 1 || kind === 2) { // pelepah (kelapa / pisang)
    g.fillStyle = '#fff'; g.beginPath(); if (kind === 2) { g.ellipse(128, 128, 122, 44, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 16; i++) { g.beginPath(); const x = 20 + i * 14; const s = i % 2 ? 1 : -1; g.moveTo(x, 128 + s * 50); g.lineTo(x + 5, 128 + s * (14 + r() * 18)); g.lineTo(x + 9, 128 + s * 50); g.fill(); } g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#ddd'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 128); g.lineTo(250, 128); g.stroke(); }
    else { g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 128); g.lineTo(250, 128); g.stroke(); g.lineWidth = 5; for (let i = 0; i < 38; i++) { const x = 8 + i * 6.4, l = 78 * Math.sin(Math.min(1, (i + 6) / 24) * 1.57) * (1 - Math.max(0, i - 26) / 18); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 26, 128 + s * l); g.stroke(); } } }
  } else for (let i = 0; i < 150; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 9 + r() * 9; g.save(); g.translate(x, y); g.rotate(r() * 6.28); const v = 170 + r() * 85 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, s, s * .45, 0, 0, 7); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function cards(list) { // [{p,q(lookdir normal),s,w}]
  const p = [], n = [], u = [], c = [], id = []; const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const k of list) { m.compose(k.p, q.setFromEuler(k.e), v.set(k.s, k.h || k.s, 1)); const b = p.length / 3; for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { v.set(x + (k.ox || 0), y, 0).applyMatrix4(m); p.push(v.x, v.y, v.z); const N0 = v.clone().sub(k.c).normalize(); N0.y += .35; N0.normalize(); n.push(N0.x, N0.y, N0.z); u.push(x + .5, y + .5); const sh = k.sh ?? 1; c.push(sh, sh, sh); } id.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(id); return g;
}
const merge = (gs) => { const o = { p: [], n: [], i: [] }; for (const g of gs) { const b = o.p.length / 3; o.p.push(...g.attributes.position.array); o.n.push(...g.attributes.normal.array); if (g.index) for (const i of g.index.array) o.i.push(b + i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.p.map(() => 1), 3)); g.setIndex(o.i); return g; };
function treeKinds() {
  const E = (x, y, z) => new THREE.Euler(x, y, z, 'YXZ'), r = rnd(99); const out = [];
  const tubeTo = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const crown = (blobs, n, sz) => { const l = []; for (const [bx, by, bz, br, bh] of blobs) for (let i = 0; i < n; i++) { const a = r() * 6.28, u = r() * 2 - 1, q = Math.sqrt(1 - u * u), d = .55 + .45 * Math.sqrt(r()); l.push({ p: P(bx + Math.cos(a) * q * br * d, by + u * bh * d, bz + Math.sin(a) * q * br * d), e: E(r() * 6.28, r() * 6.28, r() * 6.28), s: sz * (.75 + r() * .6), c: P(bx, by - bh * .3, bz), sh: .45 + .55 * clamp((u * d + 1) / 1.7, 0, 1) }); } return cards(l); };
  out.push({ tex: 0, col: '#4f8a2b', trunk: merge([tubeTo(P(0, -.2, 0), P(.1, 2.6, 0), .26, .18), tubeTo(P(.1, 2.6, 0), P(1.2, 4.4, .4), .14, .06), tubeTo(P(.1, 2.6, 0), P(-1, 4.6, -.5), .14, .06), tubeTo(P(.1, 2.6, 0), P(.1, 5, -.6), .13, .05)]), leaf: crown([[0, 5, 0, 2.1, 1.6], [1.3, 4.4, .5, 1.5, 1.1], [-1.2, 4.6, -.6, 1.6, 1.1]], 34, 1.55) }); // mangga
  out.push({ tex: 0, col: '#5b9434', trunk: merge([tubeTo(P(0, -.2, 0), P(0, 4, 0), .42, .3), tubeTo(P(0, 4, 0), P(3.4, 7, 1), .22, .08), tubeTo(P(0, 4, 0), P(-3, 7.2, 1.6), .22, .08), tubeTo(P(0, 4, 0), P(.4, 7.4, -3.4), .22, .08), tubeTo(P(0, 4, 0), P(-1.5, 7, -2), .18, .07)]), leaf: crown([[0, 7.8, 0, 3.4, 1.1], [3.3, 7.3, 1, 2.4, .9], [-3, 7.5, 1.6, 2.4, .9], [.4, 7.7, -3.3, 2.5, .9]], 40, 1.9) }); // trembesi
  const palm = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + r() * .3, t = -.15 - r() * .75; palm.push({ p: P(0, 7.6, 0), e: E(0, a, t), s: 3.6, h: 1.5, ox: .5, c: P(0, 5, 0), sh: .9 }); palm.push({ p: P(0, 7.6, 0), e: new THREE.Euler(1.2, a, t, 'YZX'), s: 3.6, h: 1.5, ox: .5, c: P(0, 5, 0), sh: .75 }); }
  out.push({ tex: 1, col: '#5f9430', trunk: merge([tubeTo(P(0, -.2, 0), P(.35, 2.6, 0), .2, .15), tubeTo(P(.35, 2.6, 0), P(.3, 5.2, 0), .15, .13), tubeTo(P(.3, 5.2, 0), P(0, 7.7, 0), .13, .11), ...[0, 2, 4].map(a => new THREE.SphereGeometry(.17, 7, 6).translate(Math.cos(a) * .22, 7.4, Math.sin(a) * .22))]), leaf: cards(palm) }); // kelapa
  const ban = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 * 1.6, t = .9 - i * .13; ban.push({ p: P(0, 2.1, 0), e: new THREE.Euler(1.25, a, t, 'YZX'), s: 2.4, h: 1.05, ox: .5, c: P(0, 1, 0), sh: 1 }); }
  out.push({ tex: 2, col: '#6fae35', trunk: merge([tubeTo(P(0, -.1, 0), P(0, 2.2, 0), .16, .1)]), leaf: cards(ban), tc: '#7f8a4a' }); // pisang
  out.push({ tex: 0, col: '#437a2a', trunk: merge([tubeTo(P(0, -.1, 0), P(0, .4, 0), .06, .05)]), leaf: crown([[0, .6, 0, .75, .55]], 22, .75) }); // semak
  return out;
}
export const leafMats = [];
function plantTrees(scene, low) {
  const tex = [leafTex(0), leafTex(1), leafTex(2)], bark = enhance(new THREE.MeshStandardMaterial({ color: '#6d5a45', roughness: .95, vertexColors: true }), 'bark', { bump: 0 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const sway = `float swy=sin(uTime*1.3+position.x*2.+position.z*1.7)*.05*clamp(position.y*.3,0.,1.);transformed.x+=swy;transformed.z+=swy*.6;transformed.y+=sin(uTime*2.1+position.x*5.)*.015;`;
  treeKinds().forEach((k, ki) => {
    const cells = new Map(); for (const t of TREES) if (t.k === ki) { const c = Math.floor(t.x / 160) + '_' + Math.floor(t.z / 160); (cells.get(c) || cells.set(c, []).get(c)).push(t); }
    const lm = enhance(new THREE.MeshStandardMaterial({ map: tex[k.tex], color: k.col, alphaTest: .42, side: THREE.DoubleSide, roughness: .72, vertexColors: true }), 'leaf', { bump: 0, sss: 1.1, rim: .06, vert: sway }); leafMats.push(lm);
    const tm = k.tc ? enhance(new THREE.MeshStandardMaterial({ color: k.tc, roughness: .9, vertexColors: true }), 'bark', { bump: 0 }) : bark; const c = new THREE.Color();
    for (const l of cells.values()) {
      const a = new THREE.InstancedMesh(k.trunk, tm, l.length), b = new THREE.InstancedMesh(k.leaf, lm, l.length);
      l.forEach((t, i) => { m4.compose(new THREE.Vector3(t.x, terrainH(t.x, t.z), t.z), q.setFromAxisAngle(up, t.r), new THREE.Vector3(t.s, t.s, t.s)); a.setMatrixAt(i, m4); b.setMatrixAt(i, m4); b.setColorAt(i, c.setHSL(.24 + Math.sin(t.x) * .03, .1, .82 + Math.cos(t.z) * .13)); });
      a.castShadow = b.castShadow = true; a.receiveShadow = b.receiveShadow = true; b.userData.noAO = true; a.computeBoundingSphere(); b.computeBoundingSphere(); scene.add(a, b);
    }
  });
}

// ---------- kereta ----------
const TZ = -324; // sumbu rel
function stationBuild(x, name) {
  const f = B.frame(x, 0, TZ, 0); for (const z of [6.2, -9.6]) { f.box('concrete', '#a7a39a', 0, 0, z, 130, 1, 5); f.box('mark', '#f1c232', 0, 1, z + (z > 0 ? -2.2 : 2.2), 130, .02, .35); f.col(0, z, 130, 5, 1.0);
    for (let i = -56; i <= 56; i += 14) { f.cyl('metal', '#5b6a70', i, 1, z, .13, 3.4, 8); f.box('emis', '#f0f6ff', i + 7, 4.15, z, 3, .06, .16); f.cbox('metal', '#48666f', i + 4, 1, z + (z > 0 ? 1.5 : -1.5), 2.2, .45, .4); }
    f.box('metal', '#b8c4c8', 0, 4.4, z, 122, .16, 6); f.sign(S(name, 'biru', 6), -20, 3.4, z + .1, 6, 1); f.sign(S(name, 'biru', 6), -20, 3.4, z - .1, 6, 1, Math.PI); f.sign(S(name, 'biru', 6), 25, 3.4, z + .1, 6, 1); f.sign(S(name, 'biru', 6), 25, 3.4, z - .1, 6, 1, Math.PI); }
  // bangunan stasiun + tangga
  f.box('concrete', '#c2beb4', 0, 0, 13, 40, .3, 9); f.box('concrete', '#b2aea4', 0, .3, 9.4, 40, .35, 1.4); f.box('concrete', '#b2aea4', 0, .3, 8.7, 40, .7, .6);
  f.cbox('plaster', '#e9ecec', -13, .3, 13.5, 13, 5, 6); f.cbox('plaster', '#e9ecec', 13, .3, 13.5, 13, 5, 6); f.gable('#7c4632', 0, 5.6, 13.2, 44, 2.6, 11, 0); f.box('metal', '#dfe6e8', 0, 5.3, 13.2, 42, .3, 9.6); f.sign(S(['STASIUN ' + name, 'KRL Commuter Line'], 'putih', 6, { stripe: '#2f9e4f' }), 0, 6.6, 18.7, 10, 1.7); f.box('plain', '#ddd', 0, 5.75, 18.6, 10.2, 1.75, .15);
  for (const dx of [-13, 13]) { window_(f, dx - 3, 1.5, 16.52, 2.2, 1.8); window_(f, dx + 3, 1.5, 16.52, 2.2, 1.8); }
  for (let i = -3; i <= 3; i++) { f.box('metal', '#c4ccd0', i * 1.7 + .85, .3, 12, .35, 1.05, 1.3); f.box('emis', '#5fe08a', i * 1.7 + .85, 1.36, 12, .2, .03, .5); } f.cbox('plain', '#2f9e4f', 5.4, .3, 15, .9, 1.7, .6); f.sign(S(['KARTU', 'TAP DI SINI'], 'hijau', 1.2), 5.4, 1.3, 15.31, .8, .6);
  reserve(f, -26, 26, 7, 21);
}
export const TRAIN = { z: TZ - 1.7, x: -600, v: 0, dir: 1, wait: 0, cars: [] };
function trainMesh() {
  const g = new THREE.Group(), b = new Builder(); const f = b.frame(0, 0, 0, 0);
  f.box('metal', '#d9dfe2', 0, 1.05, 0, 19.6, 2.75, 2.9); f.box('metal', '#aeb7bb', 0, 3.8, 0, 19.2, .3, 2.4); for (const x of [-5, 5]) f.box('metal', '#8b9498', x, 4.1, 0, 3.4, .3, 1.8); f.box('plain', '#2f3437', 0, .55, 0, 17, .5, 2.3);
  for (const s of [-1, 1]) { f.box('plain', '#2f9e4f', 0, 1.45, s * 1.456, 19.6, .22, .02); f.box('plain', '#e2b11c', 0, 1.7, s * 1.456, 19.6, .08, .02); for (const x of [-7.4, -2.5, 2.5, 7.4]) { f.box('metal', '#eef2f3', x, 1.1, s * 1.46, 1.5, 2.2, .03); f.quad('win', '#26343a', x - .36, 2.45, s * 1.482, .5, 1, s > 0 ? 0 : Math.PI); f.quad('win', '#26343a', x + .36, 2.45, s * 1.482, .5, 1, s > 0 ? 0 : Math.PI); } for (const x of [-4.95, 0, 4.95]) f.quad('win', '#26343a', x, 2.5, s * 1.47, 2.6, 1, s > 0 ? 0 : Math.PI); }
  for (const x of [-7, 7]) for (const s of [-.7, .7]) for (const k of [-.9, .9]) f.geo('metal', '#4a4f52', new THREE.CylinderGeometry(.42, .42, .12, 14), x + k, .42, s, 1, 1, 1, Math.PI / 2);
  for (const s of [-1, 1]) f.quad('win', '#26343a', s * 9.82, 2.55, 0, 2.1, 1.2, s * Math.PI / 2);
  b.build(g); return g;
}

// ---------- susun dunia ----------
export let homeDoor, colliders; export const CARSPOT = {}; export const water = []; export const TRASH = [];
export function buildWorld(scene, q) {
  const low = q === 0;
  // tanah
  const seg = 200, g = new THREE.PlaneGeometry(N, N, seg, seg).rotateX(-Math.PI / 2), P = g.attributes.position, C = new Float32Array(P.count * 3), c1 = new THREE.Color('#5d7d33'), c2 = new THREE.Color('#7a6a3f'), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), h = terrainH(x, z); P.setY(i, h - .05); c.copy(c1).lerp(c2, clamp(-h * .5, 0, 1)); C.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, M.grass); ground.receiveShadow = true; scene.add(ground);
  const ring = new THREE.Mesh((() => { const s = new THREE.Shape([[-4500, -4500], [4500, -4500], [4500, 4500], [-4500, 4500]].map(p => new THREE.Vector2(...p))); s.holes.push(new THREE.Path([[-499, -499], [-499, 499], [499, 499], [499, -499]].map(p => new THREE.Vector2(...p)))); const G = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); const cc = new Float32Array(G.attributes.position.count * 3); for (let i = 0; i < cc.length; i += 3) cc.set([c1.r, c1.g, c1.b], i); G.setAttribute('color', new THREE.BufferAttribute(cc, 3)); return G; })(), M.grass); ring.position.y = -.05; scene.add(ring);
  // jalan
  for (const r of ROADS) {
    const n = r.s.length, mk = (w0, w1, y, mat, color, cut) => { const p = [], id = []; const oth = ROADS.filter(o => o !== r); for (let i = 0; i < n; i++) { const a = r.s[Math.max(0, i - 1)], b = r.s[Math.min(n - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L; p.push(r.s[i].x + nx * w0, y, r.s[i].z + nz * w0, r.s[i].x + nx * w1, y, r.s[i].z + nz * w1); const wm = (w0 + w1) / 2, X = r.s[i].x + nx * wm, Z = r.s[i].z + nz * wm; if (i < n - 1 && !(cut && oth.some(o => o.s.some(q => Math.hypot(q.x - X, q.z - Z) < o.w + (cut > 1 ? .6 : 2))))) { const k = i * 2; id.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } if (w1 > w0) for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]];
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setIndex(id); if (id.length) { const [a, b, c] = id, X = (i) => p[i * 3], Z = (i) => p[i * 3 + 2]; if ((Z(b) - Z(a)) * (X(c) - X(a)) - (X(b) - X(a)) * (Z(c) - Z(a)) < 0) { for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]]; G.setIndex(id); } } G.computeVertexNormals(); if (0) { for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]]; G.setIndex(id); G.computeVertexNormals(); }
      const cc = new THREE.Color(color), ca = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) ca.set([cc.r, cc.g, cc.b], i); G.setAttribute('color', new THREE.BufferAttribute(ca, 3)); const m = new THREE.Mesh(G, M[mat]); m.receiveShadow = true; scene.add(m); };
    const oy = ROADS.indexOf(r) * .002;
    if (!r.pave && r.w > 3) { mk(r.w - .1, r.w + 2.2, .006, 'paving', '#a89f92', 1); mk(-r.w - 2.2, -r.w + .1, .006, 'paving', '#a89f92', 1); }
    mk(-r.w, r.w, .012 + oy, r.pave ? 'paving' : 'asphalt', r.pave ? '#9b9287' : r.w < 3 ? '#8a857b' : '#55585c');
    if (r.w >= 4) { mk(r.w - .35, r.w - .22, .035, 'mark', '#d9d9d2', 2); mk(-r.w + .22, -r.w + .35, .035, 'mark', '#d9d9d2', 2); for (let i = 1; i < n - 1; i += 2) { if (ROADS.some(o => o !== r && o.s.some(q => q.distanceTo(r.s[i]) < o.w + 1.5))) continue; const p = r.s[i], a = r.s[i - 1], b = r.s[i + 1]; B.frame(p.x, .03, p.z, Math.atan2(b.x - a.x, b.z - a.z)).box('mark', '#e6e4da', 0, 0, 0, .13, .01, 2.4); } }
  }
  // jembatan Cisadane
  { const z = -189, rx = riverX(z), f = B.frame(rx, 0, z, .1); for (const s of [-1, 1]) { f.cbox('concrete', '#b9b5ab', 0, 0, s * 5.3, 56, .9, .3); f.box('metal', '#2b6e4b', 0, 1.1, s * 5.3, 56, .08, .08); } f.box('concrete', '#8f8b83', 0, -1.1, 0, 56, 1.08, 10.4); for (const x of [-14, 14]) f.box('concrete', '#8f8b83', x, -5, 0, 1.6, 4, 9); f.sign(S(['KALI CISADANE', 'Dilarang buang sampah'], 'hijau', 3), 30, 2, 7, 3, 1, Math.PI / 2); }
  // rel KRL
  { const f = B.frame(0, 0, TZ, 0); for (let x = -1200; x < 1200; x += 100) { f.sub(x + 50, 0, 0).box('concrete', '#7c776e', 0, 0, -1.7, 100, .16, 10); } for (const t of [-1.7 - 3.2, -1.7]) for (const s of [-.53, .53]) for (let x = -1200; x < 1200; x += 100) f.sub(x + 50, 0, t + s).box('metal', '#8d7f74', 0, .2, 0, 100, .14, .08); for (let x = -480; x < 480; x += 1.2) f.box('concrete', '#99938a', x, .14, -3.3, .24, .08, 6.2);
    for (let x = -480; x <= 480; x += 48) { for (const z of [2.2, -8.6]) f.cyl('metal', '#7d888d', x, 0, z, .12, 7, 6); f.box('metal', '#7d888d', x, 6.6, -3.2, .12, .12, 10.8); } for (const t of [-4.9, -1.7]) for (let x = -480; x < 480; x += 48) f.rod('metal', '#333', [x, 5.8, t], [x + 48, 5.8, t], .02);
    const rx = riverX(TZ); f.box('concrete', '#8f8b83', rx, -1.2, -3, 60, 1.2, 11); }
  stationBuild(-180, 'SERPONG'); stationBuild(172, 'RAWA BUNTU');
  place('stSerpong', -180, -305, 'Stasiun Serpong', 'krl'); place('stRabun', 172, -305, 'Stasiun Rawa Buntu', 'krl'); act('krl', -180, 1.3, -312, 'Tap masuk KRL', 4); act('krl', 172, 1.3, -312, 'Tap masuk KRL', 4);
  // ---- cluster ----
  { const wall = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), f = B.frame((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0)); f.cbox('plaster', '#cfc5b2', 0, 0, 0, L, 2.6, .2); f.box('concrete', '#8d877b', 0, 2.6, 0, L, .12, .34); };
    wall(70, 53, 203, 53); wall(70, 177, 203, 177); wall(70, 53, 70, 177); wall(203, 53, 203, 109.5); wall(203, 120.5, 203, 177);
    const f = B.frame(203, 0, 115, Math.PI / 2); // gerbang menghadap timur
    for (const s of [-1, 1]) { f.cbox('plaster', '#6e5a48', s * 6.2, 0, 0, 1.6, 6, 1.6); f.box('concrete', '#e2dccd', s * 6.2, 6, 0, 2, .3, 2); } f.box('plaster', '#6e5a48', 0, 5, 0, 12, 1.5, .8); f.gable('#74392c', 0, 6.5, 0, 14, 1.4, 2.6); f.sign(S('GRIYA CIATER ASRI', 'putih', 8), 0, 5.75, .42, 9, 1.1); f.sign(S('Hati-hati di jalan', 'putih', 8), 0, 5.75, -.42, 9, 1.1, Math.PI);
    f.cbox('plaster', '#e8dfca', -3.4, 0, -4.2, 0.01, .01, .01); const p = f.sub(5.6, 0, -5.4); p.cbox('plaster', '#e8dfca', 0, 0, 0, 2.4, 2.7, 2.4); p.hip('#9c4a2f', 0, 2.7, 0, 3.4, 1.1, 3.4); p.quad('win', '#3b4a50', -1.21, 1.5, 0, 1.6, 1, -Math.PI / 2); p.sign(S('SATPAM', 'biru', 3), 0, 2.4, 1.23, 1.5, .5); p.box('emis', '#fff0cf', -1.3, 2.4, 0, .1, .1, .6);
    f.rod('plain', '#e33', [5, 1, 1.4], [5.02, 6, 2.2], .05); // portal terbuka
    place('gate', 203, 115, 'Gerbang Griya Ciater Asri');
    const rows = [[70, 0], [80, Math.PI], [110, 0], [120, Math.PI], [150, 0], [160, Math.PI]]; let no = 0;
    rows.forEach(([z, ry], ri) => { for (let i = 0; i < 9; i++) { const x = 92 + i * 11; no++; if (ri === 3 && i > 2 && i < 6) continue; const f = B.frame(x, 0, z, ry); const mine = ri === 2 && i === 4, r = rnd(no * 77); house(f, { w: 10.6, d: 14, floors: mine || r() < .6 ? 2 : 1, wall: mine ? '#f0ebe0' : pick(WALL, r), roof: mine ? '#5a4a45' : pick(ROOF, r), accent: mine ? '#3f6f5f' : pick(['#6d6256', '#4f5b60', '#8b5a3c', '#5b6b66'], r), r, open: mine });
      f.sign(S('A' + no, 'putih', 1.4), 4.9, 1.2, .1, .4, .28);
      if (mine) { const [a, b] = f.w(1.85, -3.6); homeDoor = { x: a, z: b, ry }; place('home', a, z, 'Rumah kamu', 'home'); act('door:home', a, 0, b, 'Masuk rumah', 2.2); const [cx, cz] = f.w(-2.6, -2.2); CARSPOT.mobil = { x: cx, z: cz, h: ry }; const [mx, mz] = f.w(3.6, -2); CARSPOT.motor = { x: mx, z: mz, h: ry }; act('siram', ...((a) => [a[0], 0, a[1]])(f.w(2.6, -1.4)), 'Siram tanaman', 1.4); }
      else HOUSES.push({ x: f.w(1.9, .8)[0], z: f.w(1.9, .8)[1], ry }); if (i % 3 === 1 && ri % 2 === 0) lampPost(x + 5.5, z + .7, ry, 4.6); } });
    // taman bermain
    const t = B.frame(136, 0, 127, 0); t.box('grass', '#6d9a3a', 0, 0, 0, 32, .05, 13); t.cbox('metal', '#d9822b', -9, 0, 0, .12, 2.2, .12); t.cbox('metal', '#d9822b', -6, 0, 0, .12, 2.2, .12); t.rod('metal', '#d9822b', [-9, 2.2, 0], [-6, 2.2, 0], .06); for (const x of [-8.3, -6.8]) { t.rod('metal', '#777', [x, 2.2, 0], [x, .6, 0], .015); t.box('plain', '#2b7bd1', x, .55, 0, .5, .05, .25); }
    t.geo('plain', '#f1b51c', new THREE.BoxGeometry(.7, .06, 3), 0, .9, 0, 1, 1, 1, .5); t.cbox('metal', '#b3261e', 0, 0, -1.7, .8, 1.6, .8); t.col(0, .2, .8, 2.6, 1); for (const [x, z] of [[7, -2], [10, 2], [-13, 3]]) { t.cbox('wood', '#7a5638', x, .3, z, 1.8, .12, .5); t.box('concrete', '#777', x, 0, z, 1.4, .3, .3); } place('taman', 136, 127, 'Taman Cluster'); act('main', 128.5, 0, 127, 'Main ayunan bareng anak', 2.5); reserve(t, -16, 16, -7, 7); tree(124, 130, 0, 1); tree(148, 130, 1, .7); tree(151, 123, 0, .9);
  }
  // ---- sekolah ----
  { const f = B.frame(40, 0, -27, Math.PI); // muka ke utara (jalan)
    f.box('concrete', '#a9a294', 0, 0, -18, 46, .05, 36); for (const [x, z, w, ry] of [[-19, -20, 26, Math.PI / 2], [0, -31, 28, 0]]) { const g2 = f.sub(x, 0, z, ry); g2.cbox('plaster', '#f2e3c0', 0, 0, 0, w, 3.6, 7); g2.box('plaster', '#b3261e', 0, 0, 3.52, w, 1, .06); g2.gable('#9c4a2f', 0, 3.7, .6, w + 1.4, 2.2, 10); for (let i = -w / 2 + 2; i < w / 2 - 1; i += 4) { window_(g2, i, 1.2, 3.53, 1.6, 1.4); g2.cyl('plain', '#fff', i, 0, 5.2, .1, 3.6, 8); if (i + 2 < w / 2 - .6) door(g2, i + 2, .05, 3.53, .9, 2.2, '#2b5f9e'); } g2.box('concrete', '#c9c0ae', 0, 0, 4.6, w, .15, 2); }
    f.cyl('metal', '#ddd', 4, 0, -12, .06, 9, 8); f.box('plain', '#d3202a', 4.75, 8.3, -12, 1.4, .45, .02); f.box('plain', '#fff', 4.75, 7.85, -12, 1.4, .45, .02); f.cyl('concrete', '#ccc', 4, 0, -12, 1, .3, 8);
    for (const x of [-13.5, 13.5]) f.cbox('plaster', '#f2e3c0', x, 0, -.2, 18, 1.4, .2); for (const x of [-4.4, 4.4]) f.cbox('plaster', '#b3261e', x, 0, -.2, .7, 3.4, .7); f.box('plain', '#114b8c', 0, 3.3, -.2, 9.6, 1.3, .3); f.sign(S(['SDN CIATER CERIA', 'Kota Tangerang Selatan'], 'biru', 7), 0, 3.95, -.04, 9.2, 1.2);
    f.box('mark', '#fff', 6, .06, -20, 14, .01, .1); f.box('mark', '#fff', 6, .06, -10, 14, .01, .1); reserve(f, -23, 23, -36, 2); const [a, b] = f.w(0, 2.5); place('sd', a, b, 'SDN Ciater Ceria', 'school'); act('sekolah', a, 0, b, 'Gerbang sekolah', 4); tree(...f.w(18, -8), 0, 1.1); tree(...f.w(18, -20), 1, .8); }
  // ---- masjid ----
  { const f = B.frame(158, 0, -14, Math.PI + .08); f.box('tile', '#e8e4d8', 0, 0, -13, 26, .2, 26); f.cbox('plaster', '#f4f2ea', 0, .2, -14, 16, 5.4, 15); f.box('concrete', '#d9d5c8', 0, 5.6, -14, 17, .4, 16); f.cyl('plaster', '#f4f2ea', 0, 6, -14, 3.6, 1.4, 20); f.sph('metal', '#2f8f6b', 0, 7.6, -14, 3.7, 3.6, 3.7); f.cyl('metal', '#d9b13b', 0, 11, -14, .08, 1.6, 6); f.sph('metal', '#d9b13b', 0, 12.6, -14, .25);
    for (const x of [-6, -3, 0, 3, 6]) { f.cyl('plaster', '#fff', x + 1.5, .2, -4, .22, 4.2, 10); f.quad('win', '#3a6f5a', x, 2.3, -6.47, 1.7, 3.2); f.geo('win', '#3a6f5a', new THREE.CircleGeometry(.85, 16, 0, Math.PI), x, 3.9, -6.47, 1, 1, 1); } f.box('concrete', '#e2ddcf', 0, 4.4, -5, 17, .3, 3.6);
    f.cyl('plaster', '#f4f2ea', 10, 0, -4, 1, 15, 12, .85); f.cyl('plaster', '#d9d5c8', 10, 11, -4, 1.5, .4, 12); f.sph('metal', '#2f8f6b', 10, 15.4, -4, 1, 1.5, 1); f.sign(S('MASJID AL-IKHLAS', 'hijau', 8), 0, 5.1, -3.1, 8, 1); f.box('emis', '#c8ffe0', 0, 4.35, -3.3, 8, .06, .06); const [a, b] = f.w(0, -1.5); place('masjid', a, b, 'Masjid Al-Ikhlas'); act('masjid', a, .2, b, 'Masuk masjid', 3); reserve(f, -13, 13, -26, 1); }
  // ---- warung & toko dekat cluster ----
  { let p = warung(B.frame(225, 0, 92, -Math.PI / 2), 'WARUNG BU TINI'); place('warung', ...p, 'Warung Bu Tini', 'shop'); act('shop:warung', p[0], 0, p[1], 'Belanja di warung', 2.6);
    p = mart(B.frame(233, 0, 140, -Math.PI / 2)); place('mart', ...p, 'Betamart', 'shop'); act('door:mart', p[0], 0, p[1], 'Masuk Betamart', 2.2);
    let f = B.frame(226, 0, 72, -Math.PI / 2); ruko(f, { name: 'KOPI TETANGGA', k: 'putih', w: 7 }); for (const x of [-2, 2]) { f.cbox('wood', '#7a5638', x, .7, 2.8, .9, .06, .9); f.cyl('metal', '#333', x, .1, 2.8, .05, .6, 6); for (const s of [-.8, .8]) f.cyl('plain', '#d9822b', x + s, .12, 2.8, .2, .42, 10); } p = f.w(0, 1.6); place('kopi', ...p, 'Kopi Tetangga', 'shop'); act('shop:kopi', p[0], 0, p[1], 'Pesan kopi', 2.4);
    f = B.frame(204.5, 0, 30, Math.PI / 2 + .02); ruko(f, { name: 'KLINIK CIATER SEHAT', k: 'hijau', w: 9 }); p = f.w(0, 1.6); place('klinik', ...p, 'Klinik Ciater Sehat', 'shop'); act('klinik', p[0], 0, p[1], 'Periksa di klinik', 2.4);
    // Buaran
    f = B.frame(168, 0, 270, 0); f = B.frame(168, 0, 249.5, 0); ruko(f, { name: 'BENGKEL MAS BRO', k: 'merah', w: 9, d: 9 }); p = f.w(0, 2.4); place('bengkel', ...p, 'Bengkel Mas Bro', 'shop'); act('bengkel', p[0], 0, p[1], 'Servis kendaraan', 3); for (let i = 0; i < 4; i++) f.geo('plain', '#222', new THREE.TorusGeometry(.28, .09, 8, 16), -3.8 + i * .2, .4, 3 - i * .1, 1, 1, 1, 0, 1.2);
    p = warung(B.frame(196, 0, 270.5, Math.PI), 'WARUNG MADURA 24 JAM', 'merah', { wall: '#d9a441' }); place('madura', ...p, 'Warung Madura 24 Jam', 'shop'); act('shop:madura', p[0], 0, p[1], 'Belanja di warung', 2.6);
    f = B.frame(80, 0, 243.5, 0); f.cbox('wood', '#8a6240', 0, 0, 0, 3.4, 1, .7); f.box('plain', '#2b7bd1', 0, 2.5, 1, 5, .06, 5.4); for (const [x, z] of [[-2.4, -1.4], [2.4, -1.4], [-2.4, 3.4], [2.4, 3.4]]) f.cyl('metal', '#888', x, 0, z, .04, 2.5, 6); f.sign(S(['PECEL LELE', 'Lele - Ayam - Tahu Tempe'], 'putih', 5, { stripe: '#b3261e' }), 0, 1.9, 3.7, 4.8, .96); f.box('emis', '#fff3d0', 0, 2.3, 1, .8, .1, .1); f.cbox('wood', '#7a5638', 0, .7, 2, 4, .06, .7); reserve(f, -4, 4, -3, 4); p = f.w(0, 2.9); place('lele', ...p, 'Pecel Lele Buaran', 'shop'); act('shop:lele', p[0], 0, p[1], 'Makan pecel lele', 2.4);
    // SPBU
    f = B.frame(335, 0, 252, 0); f.box('concrete', '#9a978f', 0, .0, -12, 34, .04, 24); f.box('plain', '#d3202a', 0, 5, -11, 20, .9, 11); f.box('plain', '#fff', 0, 4.95, -11, 19.4, .06, 10.4); for (const x of [-7, 7]) { f.cbox('metal', '#d7dcde', x, 0, -11, .6, 5, .6); for (const z of [-14, -8]) { f.cbox('plain', '#e8edf0', x, .15, z, .8, 1.7, .5); f.box('emis', '#9fe0ff', x + .42, 1.3, z, .02, .3, .3); } f.box('concrete', '#c5c1b6', x, 0, -11, 1.4, .15, 9); } for (const x of [-4, 4]) f.box('emis', '#f3f8ff', x, 4.9, -11, 3, .05, .6); f.cbox('plaster', '#e9ecec', 0, 0, -21, 14, 3.6, 5); f.sign(S(['POM BENSIN BUARAN', 'Pas! Mulai dari 0 ya kak'], 'merah', 7), 0, 5.5, -5.45, 7, .95); reserve(f, -17, 17, -24, 2); p = f.w(0, -11); place('spbu', ...p, 'Pom Bensin Buaran', 'fuel'); act('spbu', p[0], 0, p[1], 'Isi bensin', 7);
    // dealer
    f = B.frame(290, 0, 251, 0); f.box('tile', '#d8dcdd', 0, 0, -7, 20, .08, 14); f.cbox('plaster', '#dfe3e6', 0, 0, -16, 20, 6, 5); f.box('metal', '#41525c', 0, 5, -8, 20, .4, 12); for (const x of [-9.6, 9.6]) f.cyl('metal', '#c9d0d3', x, 0, -2.3, .15, 5, 8); f.sign(S('SUMBER REJEKI MOTOR', 'biru', 8), 0, 5.9, -1.9, 9, 1.1); f.box('plain', '#114b8c', 0, 5.3, -2, 9.2, 1.2, .15); f.box('emis', '#fff', 0, 4.95, -8, 12, .05, .3); reserve(f, -10, 10, -19, 3); p = f.w(0, 0); place('dealer', ...p, 'Sumber Rejeki Motor', 'shop'); act('dealer', p[0], 0, p[1], 'Lihat kendaraan', 4);
    // pasar
    f = B.frame(-120, 0, -278, 0); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const g2 = f.sub(-14 + i * 5.6, 0, 4 + j * 9); const cc = pick(['#d3202a', '#2b7bd1', '#e2a11c', '#2f9e4f']); g2.geo('plain', cc, new THREE.BoxGeometry(4.6, .05, 4), 0, 2.6, 0, 1, 1, 1, .12); for (const [x, z] of [[-2, -1.7], [2, -1.7], [-2, 1.7], [2, 1.7]]) g2.cyl('wood', '#7a5b3c', x, 0, z, .05, 2.6, 6); g2.cbox('wood', '#96704a', 0, 0, .6, 4, .8, 1.3); for (let k = 0; k < 26; k++) g2.sph('plain', pick(['#d9412b', '#e88a1a', '#5a9a35', '#f0c534', '#7b3f98', '#e9e2c8']), -1.8 + R() * 3.6, .86 + R() * .1, .1 + R(), .1 + R() * .06); } f.sign(S('PASAR CIATER', 'hijau', 6), 0, 4, -.4, 7, 1.2); f.box('metal', '#777', 0, 0, -.5, .12, 4.4, .12); reserve(f, -18, 18, -2, 18); p = f.w(0, 8.6); place('pasar', ...p, 'Pasar Ciater', 'shop'); act('shop:pasar', p[0], 0, p[1], 'Belanja sayur', 6); }
  // ---- kawasan Puspitek ----
  { const f = B.frame(-59, 0, 252, Math.PI); for (const s of [-1, 1]) { f.cbox('plaster', '#d8dcdc', s * 6.4, 0, 0, 1.6, 6.5, 1.8); } f.box('concrete', '#e8e8e2', 0, 6.3, 0, 15, 1.5, 1.4); f.sign(S(['KAWASAN PUSPITEK', 'Sains dan Teknologi'], 'biru', 7), 0, 7.05, .72, 9.5, 1.3); place('puspitek', -57, 262, 'Kawasan Puspitek'); const [gx, gz] = [-66, 262]; B.frame(gx, 0, gz, Math.PI / 2).cbox('plaster', '#e8dfca', 0, 0, 0, 2.6, 2.8, 2.6);
    [[-84, 300, 0], [-24, 306, 1], [-82, 350, 1], [-22, 358, 0], [-80, 402, 0], [-20, 410, 1]].forEach(([x, z, k], i) => { const g2 = B.frame(x, 0, z, x < -50 ? Math.PI / 2 : -Math.PI / 2); const fl = 3 + k; g2.cbox('plaster', '#dfe3e0', 0, 0, -6, 30, fl * 3.6, 13); for (let y = 0; y < fl; y++) { g2.box('concrete', '#a7aba8', 0, y * 3.6 + 2.9, .55, 30.2, .5, .3); for (let u = -13.5; u <= 13.5; u += 3) if (!(y === 0 && Math.abs(u) < 2)) g2.quad('win', '#3d5561', u, y * 3.6 + 1.85, .54, 2.5, 1.7); } g2.box('plain', '#41525c', 0, 0, 1.6, 6, .2, 3); g2.box('concrete', '#c9cdc9', 0, 3, 1.8, 6.4, .3, 3.4); g2.quad('win', '#5c7680', 0, 1.6, .56, 3.4, 2.8); g2.sign(S(['LAB MATERIAL', 'LAB ENERGI', 'PUSAT DATA', 'INKUBATOR TEKNOLOGI', 'LAB KIMIA', 'AUDITORIUM'][i], 'biru', 7), 0, fl * 3.6 - .75, .75, 7, 1); if (i === 2) { const [a, b] = g2.w(0, 3.6); place('datacenter', a, b, 'Pusat Data Puspitek'); act('datacenter', a, 0, b, 'Pusat Data', 3); } if (i === 5) { const [a, b] = g2.w(0, 3.6); place('auditorium', a, b, 'Auditorium Puspitek'); act('auditorium', a, 0, b, 'Auditorium', 3); } reserve(g2, -16, 16, -14, 5); }); }
  // ---- Tandon Ciater ----
  { place('tandon', 268, -128, 'Tandon Ciater'); const f = B.frame(268, 0, -120, -Math.PI / 2); f.sign(S(['TANDON CIATER', 'Ruang terbuka publik'], 'hijau', 5), 0, 2.4, 0, 5, 1); f.cbox('concrete', '#8b8f8a', 0, 0, -.15, 5.4, 1.9, .2); f.box('concrete', '#8b8f8a', 0, 1.9, -.15, 5.4, 1, .1);
    for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283, x = LAKE.x + Math.cos(a) * (LAKE.a + 5), z = LAKE.z + Math.sin(a) * (LAKE.b + 5), b = Math.atan2(-Math.sin(a) * (LAKE.a + 5), Math.cos(a) * (LAKE.b + 5)); B.frame(x, .0, z, b).box('paving', '#b06a4a', 0, 0, 0, 2.6, .03, 4.6); stamp(x, z, 2, 2); if (i % 9 === 0) { lampPost(x + Math.cos(a) * 1.8, z + Math.sin(a) * 1.8, b - Math.PI / 2, 4); } if (i % 6 === 3) tree(x + Math.cos(a) * 6, z + Math.sin(a) * 6, pick([0, 1, 2]), .8 + R() * .4); if (i % 11 === 4) { const g2 = B.frame(x + Math.cos(a) * 2.2, 0, z + Math.sin(a) * 2.2, b + Math.PI / 2 + Math.PI); g2.cbox('wood', '#7a5638', 0, .35, 0, 1.8, .1, .5); g2.box('concrete', '#777', 0, 0, 0, 1.4, .35, .3); } }
    act('mancing', LAKE.x - LAKE.a - 3, 0, LAKE.z - 6, 'Mancing', 3.4); act('piknik', LAKE.x - LAKE.a - 8, 0, LAKE.z + 14, 'Gelar tikar', 4); }

  // ---- bangunan sepanjang jalan ----
  const RUKO = ['TOKO BANGUNAN JAYA', 'PANGKAS RAPI', 'LAUNDRY KILOAN', 'SERVIS LAPTOP & HP', 'APOTEK WARGA', 'FOTOKOPI & ATK', 'SOTO BETAWI BANG ALI', 'AYAM GEPREK LEVEL 5', 'BAKSO MAS KUMIS', 'SATE PADANG UNI', 'MARTABAK BANGKA', 'NASI UDUK BU ELI', 'TOKO SEMBAKO', 'OPTIK TERANG', 'WARUNG TEGAL BAHARI', 'CUCI MOTOR KINCLONG', 'PET SHOP MEONG', 'TOKO LISTRIK ABADI', 'RUMAH MAKAN SUNDA', 'BIMBEL PINTAR', 'KUE BASAH BU RT', 'JAHIT & PERMAK', 'AIR ISI ULANG', 'MIE AYAM WONOGIRI']; let rn = 0;
  for (const r of ROADS) { if (r.pave || r.id === 'tandon' || r.id === 'puspa') continue;
    for (const side of [-1, 1]) { let d = 14; while (d < r.len - 14) {
      const p = r.curve.getPointAt(d / r.len), t = r.curve.getTangentAt(d / r.len), off = r.w + (r.w < 3 ? 1.2 : 3.2), ry = Math.atan2(-side * -t.z, -side * t.x); // muka ke jalan
      const nx = -t.z * side, nz = t.x * side, x = p.x + nx * off, z = p.z + nz * off, f = B.frame(x, 0, z, Math.atan2(-nx, -nz)); const u = R();
      const kampung = r.w < 3 || u < .42; if (kampung) { const w = 8 + R() * 3, dd = 11 + R() * 3; if (free(f, -w / 2, w / 2, -dd, 0)) { house(f, { w, d: dd, floors: R() < .25 ? 2 : 1, wall: pick(WALL), roof: pick(ROOF), kampung: true, set: 3.4 + R() }); HOUSES.push({ x: f.w(1, .8)[0], z: f.w(1, .8)[1], ry: f.ry }); d += w + 1.5 + R() * 3; continue; } }
      else if (u < .8) { const n = 2 + Math.floor(R() * 3), w = 5; const g2 = f.sub((n - 1) * 0, 0, -4); if (free(f, -n * w / 2, n * w / 2, -15, 0)) { const wall = pick(WALL), fl = 2 + (R() < .3); for (let i = 0; i < n; i++) ruko(g2.sub((i - (n - 1) / 2) * w, 0, 0), { w, d: 11, floors: fl, wall, name: RUKO[rn++ % RUKO.length], k: pick(Object.keys(signs)), open: R() < .8 }); d += n * w + 3; continue; } }
      else if (free(f, -4, 4, -8, 0)) { tree(...f.w(0, -4), pick([0, 1, 2, 3]), .8 + R() * .5); tree(...f.w(3, -7), 3, .9); }
      d += 6; } }
    // tiang listrik + kabel (ciri khas)
    if (r.w >= 4) { let prev = null; for (let d = 10; d < r.len; d += 32) { const p = r.curve.getPointAt(d / r.len), t = r.curve.getTangentAt(d / r.len), x = p.x + t.z * (r.w + 1.9), z = p.z - t.x * (r.w + 1.9); if (maskAt(x, z) === 1 || wet(x, z) > .1) { prev = null; continue; } if (INTERACT.some(a => a.area === 'out' && Math.hypot(a.x - x, a.z - z) < 7)) { continue; } const f = B.frame(x, 0, z, Math.atan2(t.x, t.z)); f.cyl('concrete', '#8f8c85', 0, 0, 0, .15, 8.6, 8, .7); f.col(0, 0, .3, .3, 8); f.box('metal', '#555', 0, 7.9, 0, 1.6, .1, .1); if (R() < .3) { f.cyl('metal', '#7a8388', .45, 6, 0, .3, .9, 10); } const pts = [[-.7, 8.05], [0, 8.05], [.7, 8.05], [.1, 6.6], [.14, 6.45], [.1, 6.3]].map(([a, y]) => { const [u, v] = f.w(a, 0); return [u, y, v]; });
        if (prev) pts.forEach((q2, i) => { const a = prev[i], sag = i > 2 ? .9 : .55; let l = a; for (let k = 1; k <= 4; k++) { const e = k / 4, n2 = [lerp(a[0], q2[0], e), lerp(a[1], q2[1], e) - sag * 4 * e * (1 - e), lerp(a[2], q2[2], e)]; B.frame(0, 0, 0).rod('plain', '#15171a', l, n2, i > 2 ? .025 : .014); l = n2; } }); prev = pts; if (!low || d % 64 < 32) { const gx = p.x - t.z * (r.w + 1.6), gz = p.z + t.x * (r.w + 1.6); if (maskAt(gx, gz) !== 1 && !INTERACT.some(a => a.area === 'out' && Math.hypot(a.x - gx, a.z - gz) < 5)) lampPost(gx, gz, Math.atan2(t.z, -t.x)); } } } }
  // gapura gang, spanduk
  { const f = B.frame(120.5, 0, 247, 0); for (const s of [-1, 1]) f.cbox('plaster', '#d3202a', s * 3.1, 0, 0, .7, 4, .7); f.box('plaster', '#f4f1e8', 0, 4, 0, 7.4, .9, .5); f.sign(S('GANG BUARAN - RT 04/02', 'merah', 7), 0, 4.45, .27, 5.6, .8); place('gang', 122, 236, 'Gang Buaran');
    const h = B.frame(0, 0, 0); h.rod('plain', '#ddd', [208, 5.6, 180], [230, 5.6, 178], .015); const sp = B.frame(219, 0, 179, 0); sp.sign(S(['AWAS BANYAK ANAK KECIL', 'Pelan-pelan, Bos!'], 'kuning', 6), 0, 5.1, 0, 5.4, .9); sp.sign(S(['AWAS BANYAK ANAK KECIL', 'Pelan-pelan, Bos!'], 'kuning', 6), 0, 5.1, -.03, 5.4, .9, Math.PI);
    for (const [x, z, t, ry] of [[-172, -200, ['SERPONG ^', '< CISAUK', 'PUSPITEK v'], 0], [209, 236, ['CIATER ^', '< PUSPITEK', 'PAMULANG >'], 0], [-139, -72, ['CIATER >', 'PUSPITEK v'], 0]]) { const f2 = B.frame(x + 8, 0, z, ry); f2.cyl('metal', '#777', 0, 0, 0, .1, 5.6, 8); f2.box('plain', '#0f5132', 0, 4, .1, 3.4, 1.9, .08); f2.sign(S(t, 'hijau', 1.8, { h: 256, border: 1 }), 0, 4.95, .15, 3.3, 1.8); f2.col(0, 0, .3, .3); } }
  // pepohonan liar
  const nT = low ? 420 : 900; for (let i = 0, n = 0; i < 9000 && n < nT; i++) { const x = (R() - .5) * 980, z = (R() - .5) * 980; const w = wet(x, z); if (maskAt(x, z) || w > .15 || z < -300 || maskAt(x + 3, z) === 3 || maskAt(x - 3, z) === 3 || maskAt(x, z + 3) === 3 || maskAt(x, z - 3) === 3 || maskAt(x + 3, z) === 1 || maskAt(x - 3, z) === 1) continue; const k = w > -.8 ? pick([1, 2, 2, 3, 3, 0]) : pick([0, 0, 1, 2, 3, 4, 4]); tree(x, z, k, .75 + R() * .6); n++; }
  for (let i = 0; i < 260; i++) { const z = (R() - .5) * 980, s = R() < .5 ? -1 : 1, x = riverX(z) + s * (23 + R() * 9); if (maskAt(x, z) || z < -300 || Math.abs(z + 189) < 9) continue; tree(x, z, pick([1, 2, 3, 4, 0]), .8 + R() * .6); }
  for (const t of TREES) if (t.k !== 4) B.cols.push({ x: t.x, z: t.z, hx: .22, hz: .22, c: 1, s: 0, y0: 0, y1: 4 });
  // kota jauh: skyline BSD (utara) dan siluet Gunung Salak (selatan)
  for (let i = 0; i < 70; i++) { const x = -900 + R() * 1900, z = -620 - R() * 500, h = 18 + R() * R() * 120, f = B.frame(x, 0, z, 0), w = 14 + R() * 20; f.box('plaster', pick(['#c9d0d2', '#b5bdc0', '#d8d2c6']), 0, 0, 0, w, h, w * .8); for (let y = 4; y < h - 3; y += 4.5) f.box('win', '#3d5561', 0, y, 0, w + .3, 2.2, w * .8 + .3); }
  for (let i = 0; i < 160; i++) { const a = R() * 6.28, d = 540 + R() * 260, x = Math.cos(a) * d, z = Math.sin(a) * d; if (z < -300 || Math.max(Math.abs(x), Math.abs(z)) < 515) continue; const f = B.frame(x, 0, z, R() * 3); f.box('plaster', pick(WALL), 0, 0, 0, 9, 3.5, 8); f.gable(pick(ROOF), 0, 3.5, 0, 10, 2, 9); }
  { const p = [], id = []; const n = 90; for (let i = 0; i <= n; i++) { const x = -3600 + i * 80, e = Math.exp(-((x - 300) ** 2) / 5e5) * 520 + Math.exp(-((x - 900) ** 2) / 2.2e5) * 330 + Math.exp(-((x + 1500) ** 2) / 6e5) * 400 + 60 * Math.sin(x * .004) + 26 * Math.sin(x * .017); p.push(x, -10, 3300, x, Math.max(16, e * .62), 3300); if (i < n) { const k = i * 2; id.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setIndex(id); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ color: '#8fa3b5', fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); water.mount = m; }
  // sampah untuk misi kerja bakti
  for (const [x, z] of [[100, 77], [118, 73], [140, 77], [165, 74], [190, 92], [188, 132], [160, 156], [120, 153], [96, 157], [82, 130]]) TRASH.push({ x, z });
  interiors(); plantTrees(scene, low); B.build(scene); colliders = new Collider(B.cols);
  // kereta
  for (let i = 0; i < 6; i++) { const t = trainMesh(); scene.add(t); TRAIN.cars.push(t); }
  // air: planar reflection
  const wsh = { name: 'Air', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uT: U.uTime, uSun: U.uSun, uSunCol: U.uSunCol, uSky: U.uSky, fogC: { value: new THREE.Color() }, fogD: { value: .002 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 w;void main(){vUv=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 color,uSun,uSunCol,uSky,fogC;uniform float uT,fogD;uniform sampler2D tDiffuse;varying vec4 vUv;varying vec3 w;${NOISE}
    void main(){vec3 p=vec3(w.xz*.55,uT*.35);float e=.12;float n0=fbm(p+vec3(uT*.15,0.,0.)),nx=fbm(p+vec3(e+uT*.15,0.,0.)),ny=fbm(p+vec3(uT*.15,e,0.));float L=length(cameraPosition-w);vec2 d=vec2(nx-n0,ny-n0)/e/(1.+L*.05);
    vec3 N=normalize(vec3(-d.x*.16,1.,-d.y*.16)),Vv=(cameraPosition-w)/L;vec4 q=vUv;q.xy+=d*.05*q.w;vec3 rf=texture2DProj(tDiffuse,q).rgb;
    float f=.06+.94*pow(1.-max(dot(N,Vv),0.),4.);vec3 deep=color*(.35+.8*uSunCol);vec3 c=mix(deep,rf,clamp(f+.18,0.,.92));c+=uSunCol*pow(max(dot(reflect(-Vv,N),uSun),0.),220.)*3.;
    c=mix(c,fogC,1.-exp(-fogD*fogD*L*L));gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` };
  const mkW = (geo, x, z, col) => { const r = new Reflector(geo, { shader: wsh, color: col, textureWidth: low ? 256 : 512, textureHeight: low ? 256 : 512, clipBias: .003, multisample: 0 }); Object.assign(r.material.uniforms, { uT: U.uTime, uSun: U.uSun, uSunCol: U.uSunCol, uSky: U.uSky }); r.rotation.x = -Math.PI / 2; r.position.set(x, -1.5, z); r.userData.noAO = true; scene.add(r); water.push(r); return r; };
  const sh = new THREE.Shape(); for (let z = -500; z <= 500; z += 10) sh[z === -500 ? 'moveTo' : 'lineTo'](riverX(z) - 22, -z); for (let z = 500; z >= -500; z -= 10) sh.lineTo(riverX(z) + 22, -z);
  const riv = mkW(new THREE.ShapeGeometry(sh), 0, 0, '#4a4a2c'); riv.userData.near = (c) => Math.abs(c.x - riverX(c.z)) < 260 && Math.abs(c.z) < 620;
  const lk = new THREE.Shape(); lk.absellipse(0, 0, LAKE.a - 1, LAKE.b - 1, 0, Math.PI * 2); const la = mkW(new THREE.ShapeGeometry(lk, 40), LAKE.x, LAKE.z, '#2b4a3c'); la.userData.near = (c) => Math.hypot(c.x - LAKE.x, c.z - LAKE.z) < 260;
  // rumput
  if (!low) grass(scene, q > 1 ? 26000 : 12000);
}
export let grassMesh = null;
function grass(scene, n) {
  const g = new THREE.InstancedBufferGeometry(); const p = [], nn = [], u = []; for (const a of [0, 2.1]) { const c = Math.cos(a), s = Math.sin(a); for (const [x, y] of [[-.028, 0], [.028, 0], [0, 1]]) { p.push(x * c + y * .16 * s, y * .24, x * s); nn.push(0, 1, 0); u.push(x, y); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('gy', new THREE.Float32BufferAttribute(u, 2)); const o = new Float32Array(n * 3), S = 64; for (let i = 0; i < n; i++) o.set([R() * S, R() * S, R()], i * 3); g.setAttribute('ofs', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = n;
  const t = new THREE.DataTexture(new Uint8Array(mask.map((v, i) => { const x = i % N - H, z = (i / N | 0) - H; return v || wet(x, z) > -.05 ? 0 : 255; })), N, N, THREE.RedFormat); t.needsUpdate = true;
  const m = enhance(new THREE.MeshStandardMaterial({ color: '#8db84a', side: THREE.DoubleSide, roughness: .8 }), 'leaf', { bump: 0, sss: .5, rim: 0, vhead: 'attribute vec3 ofs;attribute vec2 gy;uniform sampler2D uMask;uniform vec3 uCam;varying float vG;\n', vert: `float S=64.;vec2 wxz=mod(ofs.xy-uCam.xz,S)-S*.5+uCam.xz;float ok=step(.5,texture2D(uMask,(wxz+500.)/1000.).r)*step(max(abs(wxz.x),abs(wxz.y)),498.);float dd=length(wxz-uCam.xz);float sc=ok*(.45+ofs.z*.9)*smoothstep(32.,22.,dd);float ca=cos(ofs.z*40.),sa=sin(ofs.z*40.);transformed.xz=mat2(ca,sa,-sa,ca)*transformed.xz;transformed*=sc;transformed.x+=gy.y*gy.y*sc*.12*sin(uTime*1.8+wxz.x*.4+wxz.y*.3);transformed.xz+=wxz;transformed.y-=.05+(1.-ok)*3.;` });
  const base = m.onBeforeCompile; m.onBeforeCompile = (s) => { base(s); s.uniforms.uMask = { value: t }; s.uniforms.uCam = grassMesh.userData.cam; }; m.customProgramCacheKey = () => 'rumput';
  grassMesh = new THREE.Mesh(g, m); grassMesh.frustumCulled = false; grassMesh.receiveShadow = true; grassMesh.userData = { noAO: true, cam: { value: new THREE.Vector3() } }; scene.add(grassMesh);
}

// ---------- interior ----------
export const LIGHTS = { home: [], mart: [], office: [], train: [] };
function room(f, w, d, h, wall, floor, fmat = 'tile', win = []) {
  f.box(fmat, floor, 0, -.1, 0, w, .1, d); f.box('plaster', '#f3f1ea', 0, h, 0, w + .4, .15, d + .4);
  for (const [x, z, sx, sz, id] of [[0, -d / 2, w, .2, 'n'], [0, d / 2, w, .2, 's'], [-w / 2, 0, .2, d, 'w'], [w / 2, 0, .2, d, 'e']]) { if (win.includes(id)) { const L = Math.max(sx, sz), al = sx > sz; f.box('plaster', wall, x, 0, z, sx, .9, sz); f.box('plaster', wall, x, h - .5, z, sx, .5, sz); for (let k = 0; k <= Math.round(L / 3); k++) { const o = -L / 2 + k * L / Math.round(L / 3); f.box('plain', '#dfe3e2', al ? o : x, .9, al ? z : o, al ? .12 : .16, h - 1.4, al ? .16 : .12); } f.col(x, z, sx, sz, h); } else f.cbox('plaster', wall, x, 0, z, sx, h, sz); }
}
function monitor(f, x, y, z, ry = 0) { const g = f.sub(x, y, z, ry); g.box('plain', '#1b1e20', 0, .18, 0, .62, .37, .03); g.box('plain', '#1b1e20', 0, 0, -.04, .05, .2, .03); g.box('plain', '#1b1e20', 0, 0, -.02, .24, .015, .16); g.quad('glow', '#1a2b3a', 0, .365, .017, .59, .34); for (let i = 0; i < 9; i++) g.quad('glow', pick(['#5ec9a0', '#e0b34e', '#7aa8f0', '#c8d0d8', '#e06f6f']), -.27 + (.06 + (i * 7 % 5) * .045) + (i % 3) * .02, .51 - i * .034, .018, .08 + (i * 5 % 7) * .045, .013); }
function chair(f, x, z, ry, c = '#2f3b45') { const g = f.sub(x, 0, z, ry); g.box('fabric' in M ? 'fabric' : 'plain', c, 0, .44, 0, .48, .08, .46); g.box('plain', c, 0, .55, -.23, .46, .55, .06); g.cyl('metal', '#555', 0, .08, 0, .03, .38, 6); g.box('metal', '#444', 0, .04, 0, .5, .04, .06); g.box('metal', '#444', 0, .04, 0, .06, .04, .5); }
function interiors() {
  // RUMAH: 13 x 10
  { const A = AREA.home, f = B.frame(A.x, A.y, A.z); room(f, 13, 10, 3.1, '#efe6d6', '#e6e0d4', 'tile', ['s']); LIGHTS.home.push([A.x - 3, 2.8, A.z + 1.5], [A.x + 3.6, 2.8, A.z + 1], [A.x - 3.5, 2.8, A.z - 3], [A.x + 3.5, 2.8, A.z - 3.2]);
    f.box('plaster', '#e7dcc8', 0, 0, -1.3, .01, .01, .01); f.cbox('plaster', '#e7dcc8', -4.6, 0, -1.4, 3.8, 3.1, .15); f.cbox('plaster', '#e7dcc8', -.6, 0, -1.4, 1.6, 3.1, .15); f.cbox('plaster', '#e7dcc8', .2, 0, -3.2, .15, 3.1, 3.6); f.cbox('plaster', '#d5e3dc', 1.6, 0, -1.4, 1.2, 3.1, .15); f.cbox('plaster', '#d5e3dc', 5.3, 0, -1.4, 2.4, 3.1, .15); f.box('plaster', '#e7dcc8', -2, 2.3, -1.4, 1.5, .8, .15); f.box('plaster', '#d5e3dc', 3.1, 2.3, -1.4, 2, .8, .15);
    // ruang tamu
    f.box('fabric' in M ? 'fabric' : 'plain', '#8a5a44', -4.4, .02, 2, 3, .015, 2.2); f.cbox('plain', '#4f6b62', -5.9, 0, 2, .9, .42, 2.4); f.box('plain', '#4f6b62', -6.25, .42, 2, .25, .5, 2.4); f.box('plain', '#3f5a52', -5.9, .42, .9, .9, .22, .2); f.box('plain', '#3f5a52', -5.9, .42, 3.1, .9, .22, .2); f.cbox('wood', '#8b6340', -4.4, 0, 2, .7, .4, 1.2); f.cbox('wood', '#6e4b30', -2.2, 0, 4.6, 2, .5, .45); f.box('plain', '#111', -2.2, .55, 4.65, 1.5, .85, .06); f.quad('glow', '#27506e', -2.2, .98, 4.61, 1.42, .78, Math.PI); f.quad('glow', '#e0a24a', -2.4, .9, 4.605, .5, .4, Math.PI);
    f.box('wood', '#5a3b26', -6.38, 1.6, 2, .04, .7, 1.1); f.box('plain', '#d9c9a0', -6.35, 1.66, 2, .03, .58, .98); f.box('plain', '#e7b04a', -6.33, 1.8, 2.1, .02, .2, .3); f.box('plain', '#5e9a5a', -6.33, 1.68, 1.8, .02, .24, .34);
    // meja makan + dapur
    f.cbox('wood', '#9a6d45', 2.4, .7, 1.7, 1.5, .06, .9); for (const [a, b] of [[-.65, -.35], [.65, -.35], [-.65, .35], [.65, .35]]) f.cyl('wood', '#7b5534', 2.4 + a, 0, 1.7 + b, .035, .7, 6); chair(f, 2, 2.5, Math.PI, '#a4744c'); chair(f, 2.8, 2.5, Math.PI, '#a4744c'); chair(f, 2, .9, 0, '#a4744c'); chair(f, 2.8, .9, 0, '#a4744c'); f.cyl('plain', '#f4f4ef', 2.1, .76, 1.7, .16, .03, 14, 1.2); f.cyl('plain', '#f4f4ef', 2.8, .76, 1.8, .16, .03, 14, 1.2); f.sph('plain', '#f0dfae', 2.1, .8, 1.7, .11, .06, .11); f.cyl('plain', '#d9822b', 2.45, .76, 1.5, .09, .16, 12);
    f.cbox('tile', '#cfcac0', 6, 0, 2.6, .7, .9, 3.6); f.box('plain', '#31383b', 6, .9, 2, .55, .04, .7); f.cyl('metal', '#9aa3a7', 6, .94, 1.8, .13, .12, 12); f.cyl('metal', '#444', 6, .94, 2.2, .15, .06, 12, 1.15); f.box('wood', '#b98d5f', 6.2, 1.7, 2.6, .35, .7, 3.4); f.cbox('metal', '#c4ccd0', 6, 0, .1, .75, 1.8, .75); f.cyl('plain', '#e8edf0', 5.9, 0, 4.7, .16, .9, 10); f.cyl('plain', '#7cc7e8', 5.9, .9, 4.7, .15, .42, 12);
    // kamar tidur + meja kerja
    f.cbox('wood', '#7a5434', -4.8, 0, -3.9, 2, .35, 2); f.box('plain', '#f2efe6', -4.8, .35, -3.9, 1.9, .2, 1.95); f.box('plain', '#6f8fae', -4.8, .5, -3.6, 1.95, .1, 1.4); f.box('plain', '#fff', -5.25, .55, -4.6, .7, .14, .4); f.box('plain', '#fff', -4.35, .55, -4.6, .7, .14, .4); f.box('wood', '#5e3f28', -4.8, .3, -4.86, 2.1, .9, .1);
    f.cbox('wood', '#a57a4e', -1.2, .7, -4.45, 1.9, .05, .75); for (const a of [-.88, .88]) f.box('metal', '#333', -1.2 + a, 0, -4.45, .05, .7, .6); monitor(f, -1.55, .75, -4.6, .12); monitor(f, -.88, .75, -4.6, -.12); f.box('plain', '#22282b', -1.2, .75, -4.2, .42, .02, .14); f.box('plain', '#111', -.8, .75, -4.2, .06, .025, .1); f.cyl('plain', '#b3261e', -.45, .75, -4.3, .04, .1, 10); chair(f, -1.2, -3.7, Math.PI); f.sign(S(['git push', 'jangan lupa makan'], 'putih', 1.5), -1.2, 1.9, -4.88, .9, .6);
    // kamar anak
    f.cbox('wood', '#d9b27c', 5.4, 0, -3.7, 1.1, .35, 2.2); f.box('plain', '#e9684a', 5.4, .35, -3.7, 1.05, .2, 2.1); f.box('plain', '#fff', 5.4, .52, -4.5, .7, .13, .4); f.cbox('wood', '#d9b27c', 2, 0, -4.5, 1.2, .6, .55); f.box('plain', '#fff', 1.9, .61, -4.45, .3, .02, .4); f.sph('plain', '#fff', 3.6, .16, -2.4, .16); f.cbox('plain', '#3b7dd8', 3.5, 0, -4.7, .9, 1.2, .35); for (let i = 0; i < 8; i++) f.box('plain', pick(['#d93d2b', '#f1b51c', '#2f9e4f', '#e86fa0']), 3.15 + i * .1, 1.2, -4.7, .07, .25, .2); f.sign(S(['JUARA', 'BINTANG KELAS'], 'kuning', 1.4), 4, 1.9, -4.88, .8, .57);
    f.box('wood', '#6b4226', .4, 0, 4.88, 1, 2.2, .08); for (const [x, z] of [[-3, 1.5], [3.6, 1], [-3.5, -3], [3.5, -3.2]]) f.cyl('glow', '#fff1d6', x, 3.02, z, .2, .06, 14);
    act('door:out', A.x + .4, 0, A.z + 4.4, 'Keluar rumah', 1.5, 'home'); act('kerja', A.x - 1.2, 0, A.z - 3.6, 'Buka laptop kerja', 1.5, 'home'); act('tidur', A.x - 3.6, 0, A.z - 3.6, 'Tidur', 1.4, 'home'); act('makan', A.x + 2.4, 0, A.z + 2.6, 'Meja makan', 1.4, 'home'); act('masak', A.x + 5.3, 0, A.z + 2.1, 'Masak', 1.3, 'home'); act('tv', A.x - 2.2, 0, A.z + 3.7, 'Nonton TV', 1.4, 'home'); act('sapu', A.x - .2, 0, A.z + .6, 'Beberes rumah', 1.1, 'home'); }
  // MINIMARKET
  { const A = AREA.mart, f = B.frame(A.x, A.y, A.z); room(f, 13, 12, 3.2, '#f4f4f0', '#eceae4'); LIGHTS.mart.push([A.x - 3, 3, A.z], [A.x + 3, 3, A.z], [A.x, 3, A.z - 4], [A.x, 3, A.z + 4]); f.box('plain', '#d3202a', 0, 2.5, -5.88, 13, .3, .05); f.box('plain', '#f3c31c', 0, 2.35, -5.88, 13, .15, .05); f.box('plain', '#1f5fb0', 0, 2.8, -5.88, 13, .4, .05);
    const cs = ['#d93d2b', '#f1b51c', '#2b7bd1', '#2f9e4f', '#e86fa0', '#f07b22', '#6a3fb5', '#f5f5f0', '#7a4a28', '#13a5a0']; for (const x of [-3.6, -.8, 2]) { f.cbox('metal', '#e8ebec', x, 0, -.8, .9, .1, 6); f.box('metal', '#dfe3e5', x, 0, -.8, .06, 1.6, 6); f.col(x, -.8, .9, 6, 1.6); for (const s of [-1, 1]) for (let y = 0; y < 4; y++) { f.box('metal', '#e8ebec', x + s * .24, .12 + y * .38, -.8, .42, .03, 6); let z = -3.7; while (z < 2.1) { const c = pick(cs), w = .1 + R() * .12, h = .16 + R() * .14; for (let k = 0; k < 3 && z < 2.1; k++) { f.box('plain', c, x + s * .28, .15 + y * .38, z, .26, h, w); z += w + .015; } } } }
    for (let i = 0; i < 4; i++) { f.cbox('plain', '#d9e2e6', -5.2 + i * 1.5, 0, -5.4, 1.45, 2.2, .8); f.quad('glow', '#cfe8f2', -5.2 + i * 1.5, 1.2, -4.99, 1.3, 1.8); for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) f.cyl('plain', pick(cs), -5.77 + i * 1.5 + x * .14, .42 + y * .44, -4.93, .045, .24, 8); }
    f.cbox('plain', '#1f5fb0', 4.6, 0, 3.6, .8, 1, 2.8); f.box('plain', '#f3c31c', 4.6, 1, 3.6, .9, .05, 2.9); f.box('plain', '#1b1e20', 4.6, 1.05, 3.2, .3, .3, .35); f.box('metal', '#e8ebec', 6.2, .4, 3.6, .3, 1.7, 3); for (let y = 0; y < 4; y++) for (let z = 0; z < 14; z++) f.box('plain', pick(cs), 6.1, .5 + y * .4, 2.2 + z * .2, .12, .24, .13); f.sign(S(['KASIR', 'Ada kartu member, Kak?'], 'biru', 3.4), 6.36, 2.6, 3.6, 2, .6, -Math.PI / 2); for (const x of [-3, 0, 3]) for (const z of [-3, 1]) f.box('glow', '#f6f9ff', x, 3.12, z, 1.4, .05, .3);
    f.quad('glow', '#a9c7d2', -1, 1.4, 5.88, 2.2, 2.6, Math.PI); act('door:outmart', A.x - 1, 0, A.z + 5.2, 'Keluar', 1.5, 'mart'); act('shop:mart', A.x + 3.5, 0, A.z + 3.6, 'Ambil barang & bayar di kasir', 1.7, 'mart'); act('shop:mart', A.x - 2.2, 0, A.z - .6, 'Lihat rak', 1.5, 'mart'); act('shop:mart', A.x - 3, 0, A.z - 4.2, 'Buka kulkas minuman', 1.6, 'mart'); act('shop:mart', A.x + .6, 0, A.z - .6, 'Lihat rak', 1.4, 'mart'); }
  // KANTOR JAKARTA (lantai atas)
  { const A = AREA.office, f = B.frame(A.x, A.y, A.z); room(f, 24, 16, 3.4, '#e6e9e8', '#7b8790', 'plain', ['n', 'e', 's']); LIGHTS.office.push([A.x - 6, A.y + 3.1, A.z - 2], [A.x + 6, A.y + 3.1, A.z - 2], [A.x, A.y + 3.1, A.z + 5], [A.x - 9, A.y + 3.1, A.z + 4]);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const x = -3 + i * 3.4, z = -4 + r * 4; f.cbox('wood', '#d6c4a4', x, .7, z, 3, .05, .8); f.cbox('wood', '#d6c4a4', x, .7, z + .82, 3, .05, .8); f.box('fabric' in M ? 'fabric' : 'plain', '#3f6f5f', x, .75, z + .41, 3, .35, .04); for (const a of [-1.4, 1.4]) f.box('metal', '#555', x + a, 0, z + .4, .05, .7, 1.5); for (const a of [-.75, .75]) { monitor(f, x + a, .75, z + .2, Math.PI); monitor(f, x + a, .75, z + .62, 0); chair(f, x + a, z - .75, 0); chair(f, x + a, z + 1.6, Math.PI); } }
    f.cbox('glass', '#a8c6cc', -5.6, 0, 4.2, .08, 3.4, 7.4); f.cbox('glass', '#a8c6cc', -10.6, 0, .5, 2.6, 3.4, .08); f.cbox('glass', '#a8c6cc', -6.5, 0, .5, 1.8, 3.4, .08); f.cbox('wood', '#8b6340', -8.8, .7, 4.4, 1.5, .06, 4); f.box('metal', '#444', -8.8, 0, 4.4, .6, .7, 2.6); for (let i = 0; i < 4; i++) { chair(f, -10, 3 + i, Math.PI / 2); chair(f, -7.6, 3 + i, -Math.PI / 2); } f.box('plain', '#111', -8.8, 1.2, 7.8, 2.4, 1.35, .08); f.quad('glow', '#274b63', -8.8, 1.88, 7.75, 2.3, 1.26, Math.PI); f.quad('glow', '#5ec9a0', -8.4, 1.7, 7.74, .3, .7, Math.PI); f.quad('glow', '#e0b34e', -8.8, 1.6, 7.74, .3, .5, Math.PI); f.quad('glow', '#7aa8f0', -9.2, 1.8, 7.74, .3, .9, Math.PI);
    f.cbox('wood', '#c9a878', -10.6, 0, -6.9, 2.4, .95, .7); f.box('plain', '#1b1e20', -11, .95, -6.9, .4, .45, .4); f.cyl('plain', '#e8edf0', -9.4, 0, -7.3, .18, .95, 12); f.cyl('plain', '#7cc7e8', -9.4, .95, -7.3, .16, .4, 12); f.sign(S(['NUSA DIGITAL', 'ship it, santuy'], 'hijau', 3), -11.88, 2.1, -4, 3, 1, Math.PI / 2); for (const [x, z] of [[11, -7], [11, 7], [-5, -7]]) { f.cyl('plain', '#e8e4da', x, 0, z, .28, .5, 12, 1.2); for (let k = 0; k < 7; k++) f.geo('grass', '#3f7a2e', new THREE.SphereGeometry(1, 8, 6), x + Math.cos(k) * .28, 1 + (k % 3) * .25, z + Math.sin(k) * .28, .1, .5, .25, Math.cos(k) * .5, k, 0); }
    for (let x = -9; x <= 9; x += 4.5) for (const z of [-4, 2]) f.box('glow', '#f4f8ff', x, 3.32, z, 1.8, .05, .3); f.box('metal', '#9aa3a7', -11.85, 0, -1.4, .1, 2.4, 1.8); f.sign(S('LIFT', 'biru', 2), -11.78, 2.6, -1.4, .7, .35, Math.PI / 2);
    // gedung tetangga
    for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = 45 + R() * 180, h = 45 + R() * 130, w = 16 + R() * 18, g2 = B.frame(A.x + Math.cos(a) * d, 0, A.z + Math.sin(a) * d, R()); g2.box('plaster', pick(['#c9d0d2', '#aeb8bd', '#d8d2c6', '#8fa0a8']), 0, 0, 0, w, h, w); for (let y = 4; y < h - 3; y += 4) g2.box('win', '#4a6878', 0, y, 0, w + .3, 2.5, w + .3); } B.frame(A.x, 0, A.z).box('plaster', '#c9d0d2', 0, 0, 0, 24, 59.7, 16);
    act('kerjaKantor', A.x + .75 * 1 - 3, A.y, A.z - 4.8, 'Duduk di meja kerja', 1.7, 'office'); act('rapat', A.x - 8.8, A.y, A.z + 1.6, 'Ruang meeting', 1.8, 'office'); act('kopiKantor', A.x - 10.6, A.y, A.z - 6, 'Bikin kopi', 1.6, 'office'); act('door:pulang', A.x - 11, A.y, A.z - 1.4, 'Lift: pulang ke stasiun', 1.6, 'office'); }
  // GERBONG KRL
  { const A = AREA.train, f = B.frame(A.x, A.y, A.z), L = 19; f.box('plain', '#8d979a', 0, -.1, 0, L, .1, 2.8); f.box('plain', '#eef0ee', 0, 2.35, 0, L, .1, 2.8); LIGHTS.train.push([A.x - 6, 2.1, A.z], [A.x, 2.1, A.z], [A.x + 6, 2.1, A.z]);
    for (const s of [-1, 1]) { f.col(0, s * 1.4, L, .1, 2.4); f.box('plain', '#e9ecea', 0, 0, s * 1.4, L, .85, .08); f.box('plain', '#e9ecea', 0, 1.85, s * 1.4, L, .5, .08); for (const x of [-9.4, -6.6, -4.9, -3.3, -1.7, 1.7, 3.3, 4.9, 6.6, 9.4]) f.box('plain', '#e9ecea', x, .8, s * 1.4, .28, 1.1, .08); for (const x of [-5.75, -2.5, 2.5, 5.75].filter((_, i) => i === 1 || i === 2)) { f.box('metal', '#c9d0d3', x, 0, s * 1.37, 1.3, 1.95, .05); f.quad('win', '#5c7680', x - .3, 1.4, s * 1.33, .4, .7, s > 0 ? Math.PI : 0); f.quad('win', '#5c7680', x + .3, 1.4, s * 1.33, .4, .7, s > 0 ? Math.PI : 0); }
      for (const [x, w] of [[-6.4, 5.6], [0, 3], [6.4, 5.6]]) { f.cbox('plain', '#2f8f5b', x, .4, s * 1.1, w, .1, .5); f.box('plain', '#2f8f5b', x, .55, s * 1.32, w, .5, .08); } f.box('plain', '#1f5fb0', 0, 2.05, s * 1.35, 3, .24, .03); f.sign(S('Serpong - Rawa Buntu - Sudimara - Jurang Mangu - Pondok Ranji - Kebayoran - Palmerah - Tanah Abang', 'putih', 14, { h: 90 }), 0, 2.17, s * 1.33, 3.2, .23, s > 0 ? Math.PI : 0); f.rod('metal', '#ccd3d6', [-9, 2, s * .75], [9, 2, s * .75], .015); for (let x = -8.5; x < 9; x += .55) { f.rod('plain', '#f1b51c', [x, 2, s * .75], [x, 1.78, s * .75], .012); f.geo('plain', '#f4f4ef', new THREE.TorusGeometry(.06, .012, 6, 12), x, 1.72, s * .75, 1, 1, 1); } }
    f.cbox('plain', '#e9ecea', -9.5, 0, 0, .1, 2.4, 2.8); f.cbox('plain', '#e9ecea', 9.5, 0, 0, .1, 2.4, 2.8); for (const x of [-3.4, 3.4]) for (const s of [-.8, .8]) f.rod('metal', '#ccd3d6', [x, 0, s], [x, 2.35, s], .02); for (let x = -8; x <= 8; x += 3.2) f.box('glow', '#f6faff', x, 2.31, 0, 2.2, .04, .22);
  }
}
export function scenery(scene) { // pemandangan berjalan dari jendela KRL
  const g = new THREE.Group(), b = new Builder(), r = rnd(5); for (let i = 0; i < 70; i++) { const s = r() < .5 ? -1 : 1, f = b.frame(-150 + i * 4.3, -1.4, s * (9 + r() * 22), 0); if (r() < .7) { f.box('plaster', pick(WALL, r), 0, 0, 0, 6 + r() * 5, 3 + r() * 4, 6); f.gable(pick(ROOF, r), 0, 5, 0, 8, 1.8, 7); } else f.sph('grass', '#3f6f2a', 0, 3, 0, 2.4, 3, 2.4); } b.build(g); const f2 = b.frame(0, -1.5, 0); f2.box('grass', '#6d8a3f', 0, 0, 0, 420, .05, 90); for (let x = -150; x < 150; x += 25) for (const s of [-1, 1]) f2.box('metal', '#778', x, 0, s * 3.4, .2, 7, .2); b.build(g);
  g.position.set(AREA.train.x, 0, AREA.train.z); g.traverse(o => { o.matrixAutoUpdate = true; o.frustumCulled = false; }); const h = g.clone(); scene.add(g, h); return (off) => { const L = 300; g.position.x = AREA.train.x - (off % L); h.position.x = g.position.x + L; };
}

// ---------- jalur & navigasi ----------
const near = (r, x, z) => { let b = 0, m = 1e9; r.s.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; b = i; } }); return b; };
const seg = (id, a, b) => { const r = road(id); let i = a ? near(r, ...a) : 0, j = b ? near(r, ...b) : r.s.length - 1; const o = []; if (i <= j) for (let k = i; k <= j; k++) o.push(r.s[k]); else for (let k = i; k >= j; k--) o.push(r.s[k]); return o; };
const W = { ss: [-180, -296], rb: [172, -296], mid: [-150, -60], cb: [220, -20], j: [240, 262], pg: [-62, 222], cs: [-165, -170], e: [470, 271], w: [-470, -204] };
export function lanes() {
  const L = [[...seg('puspitek', W.ss, W.j), ...seg('ciater', W.j, W.rb), ...seg('stasiun', W.rb, W.ss)], [...seg('puspitek', W.ss, W.mid), ...seg('barat', W.mid, W.cb), ...seg('ciater', W.cb, W.rb), ...seg('stasiun', W.rb, W.ss)], [...seg('barat', W.mid, W.cb), ...seg('ciater', W.cb, W.j), ...seg('puspitek', W.j, W.mid)]];
  const out = L.flatMap(l => [l, [...l].reverse()]); for (const [id, a, b] of [['puspitek', W.j, W.e], ['cisauk', W.cs, W.w]]) { const s = seg(id, a, b); out.push([...s, ...[...s].reverse()]); }
  return out.map(l => l.filter((p, i) => !i || p.distanceTo(l[i - 1]) > .6));
}
export function lanePath(line, off) { // geser ke kiri (Indonesia: lajur kiri)
  const n = line.length, p = []; for (let i = 0; i < n; i++) { const a = line[(i - 1 + n) % n], b = line[(i + 1) % n]; let x = b.x - a.x, z = b.z - a.z, L = Math.hypot(x, z); if (L < .5) { const c = line[i]; x = c.x - a.x; z = c.z - a.z; L = Math.hypot(x, z) || 1; } p.push([line[i].x + z / L * off, line[i].z - x / L * off]); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = p[(i - 1 + n) % n], b = p[(i + 1) % n]; p[i] = [(a[0] + b[0] + p[i][0] * 2) / 4, (a[1] + b[1] + p[i][1] * 2) / 4]; }
  const d = [0]; for (let i = 1; i <= n; i++) { const a = p[i - 1], b = p[i % n]; d.push(d[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const len = d[n];
  return { len, at(s, o) { s = ((s % len) + len) % len; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m] <= s) lo = m; else hi = m; } const a = p[lo], b = p[(lo + 1) % n], t = (s - d[lo]) / ((d[lo + 1] - d[lo]) || 1); o.x = lerp(a[0], b[0], t); o.z = lerp(a[1], b[1], t); o.h = Math.atan2(b[0] - a[0], b[1] - a[1]); return o; } };
}
const nodes = [], adj = []; for (const r of ROADS) { let pv = -1; for (let i = 0; i < r.s.length; i += 2) { const k = nodes.push(r.s[i]) - 1; adj.push([]); if (pv >= 0) { adj[k].push(pv); adj[pv].push(k); } pv = k; } }
for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (!adj[i].includes(j) && nodes[i].distanceTo(nodes[j]) < 9.5) { adj[i].push(j); adj[j].push(i); }
export function route(x, z, tx, tz) { const nn = (a, b) => { let m = 1e9, k = 0; nodes.forEach((p, i) => { const d = (p.x - a) ** 2 + (p.z - b) ** 2; if (d < m) { m = d; k = i; } }); return k; }; const s = nn(x, z), e = nn(tx, tz), D = new Float32Array(nodes.length).fill(1e9), pr = new Int32Array(nodes.length).fill(-1), op = new Set([s]); D[s] = 0; while (op.size) { let u = -1, b = 1e9; for (const i of op) if (D[i] < b) { b = D[i]; u = i; } op.delete(u); if (u === e) break; for (const v of adj[u]) { const nd = D[u] + nodes[u].distanceTo(nodes[v]); if (nd < D[v]) { D[v] = nd; pr[v] = u; op.add(v); } } } const o = [[tx, tz]]; for (let k = e; k >= 0; k = pr[k]) o.push([nodes[k].x, nodes[k].z]); return o.reverse(); }
export function roadName(x, z) { let m = 14, n = ''; for (const r of ROADS) for (let i = 0; i < r.s.length; i += 2) { const d = Math.hypot(r.s[i].x - x, r.s[i].z - z); if (d < m) { m = d; n = r.name; } } if (!n) { let b = 60; for (const p of Object.values(PLACES)) { const d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; n = 'Dekat ' + p.name; } } } return n || (x < -280 ? 'Tepi Kali Cisadane' : z > 300 ? 'Setu' : 'Ciater, Tangerang Selatan'); }
export function mapImage() { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#24382c'; g.fillRect(0, 0, N, N); g.translate(H, H); g.fillStyle = '#3f7f97'; g.beginPath(); for (let z = -500; z <= 500; z += 10) g.lineTo(riverX(z) - 20, z); for (let z = 500; z >= -500; z -= 10) g.lineTo(riverX(z) + 20, z); g.fill(); g.beginPath(); g.ellipse(LAKE.x, LAKE.z, LAKE.a, LAKE.b, 0, 0, 7); g.fill(); g.fillStyle = '#4c5f52'; for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) if (mask[j * N + i] === 3) g.fillRect(i - H, j - H, 2, 2); g.strokeStyle = '#a9b4ad'; g.lineWidth = 3; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(-500, TZ); g.lineTo(500, TZ); g.stroke(); g.setLineDash([]); g.lineCap = 'round'; for (const [e, cl] of [[3, '#17251d'], [0, 0]]) for (const r of ROADS) { g.strokeStyle = cl || (r.pave || r.w < 3 ? '#c9cfc4' : '#f3f1e4'); g.lineWidth = r.w * 2 + e; g.beginPath(); r.s.forEach(p => g.lineTo(p.x, p.z)); g.stroke(); } return c; }
