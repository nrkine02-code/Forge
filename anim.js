/* FORGE — animations : silhouette articulée (cinématique directe + inverse), dessinée en SVG */
'use strict';

const L = { torso: 50, ua: 28, fa: 26, th: 42, sh: 40, ft: 13, neck: 6, head: 9 };
const GROUND = 190;
const rad = d => d * Math.PI / 180;
const dir = a => [Math.sin(rad(a)), Math.cos(rad(a))];
const ang = (dx, dy) => Math.atan2(dx, dy) * 180 / Math.PI;
const add = (p, a, l) => { const d = dir(a); return [p[0] + d[0] * l, p[1] + d[1] * l]; };

/* IK à deux segments : base → cible, bend = +1 / -1 */
function ik2(base, target, l1, l2, bend) {
  const dx = target[0] - base[0], dy = target[1] - base[1];
  let d = Math.hypot(dx, dy);
  d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.01, d));
  const th = ang(dx, dy);
  const al = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * 180 / Math.PI;
  const a1 = th + bend * al;
  const mid = add(base, a1, l1);
  const a2 = ang(target[0] - mid[0], target[1] - mid[1]);
  return [a1, a2];
}

/* Calcule les points du corps à partir d'une pose */
function solve(p) {
  let H = p.H ? p.H.slice() : [100, 102];
  let t = p.t ?? 180;
  if (p.line) { // corps gainé entre la cheville et l'épaule
    const [A, S] = p.line; const dx = S[0] - A[0], dy = S[1] - A[1], n = Math.hypot(dx, dy);
    const legL = L.th + L.sh - 0.5;
    H = [A[0] + dx / n * legL, A[1] + dy / n * legL];
    t = ang(S[0] - H[0], S[1] - H[1]);
    p = { ...p, A: p.A || A };
  }
  if (p.Sfix) { H = add(p.Sfix, t + 180, L.torso); }
  const S = add(H, t, L.torso + (p.sh || 0));
  const headC = add(H, t + (p.hd || 0) * 0, L.torso + L.neck + L.head);
  const hc = p.hd ? add(add(H, t, L.torso), t + p.hd, L.neck + L.head) : headC;
  const rel = p.rel ? t - 180 : 0;
  const leg = (A, h, k, bend) => {
    if (A) { const [a1, a2] = ik2(H, A, L.th, L.sh, bend ?? 1); h = a1; k = a2; }
    const K = add(H, h ?? 0, L.th), An = add(K, k ?? 0, L.sh);
    return { K, A: An };
  };
  const arm = (W, a, f, bend, scale) => {
    const s = scale ?? 1;
    if (W) { const [a1, a2] = ik2(S, W, L.ua * s, L.fa * s, bend ?? -1); a = a1; f = a2; }
    else { a = (a ?? 0) + rel; f = (f ?? 0) + rel; }
    const E = add(S, a, L.ua * s), Wp = add(E, f, L.fa * s);
    return { E, W: Wp };
  };
  const l1 = leg(p.A, p.h, p.k, p.kb), l2 = leg(p.A2 || p.A, p.h2 ?? p.h, p.k2 ?? p.k, p.kb2 ?? p.kb);
  const a1 = arm(p.W, p.a, p.f, p.eb, p.as), a2 = arm(p.W2 || p.W, p.a2 ?? p.a, p.f2 ?? p.f, p.eb2 ?? p.eb, p.as2 ?? p.as);
  const ft = p.ft ?? 90, ft2 = p.ft2 ?? ft;
  let pts = { H, S, hc, t, K: l1.K, A: l1.A, K2: l2.K, A2: l2.A, E: a1.E, W: a1.W, E2: a2.E, W2: a2.W,
    T: add(l1.A, ft, L.ft), T2: add(l2.A, ft2, L.ft) };
  // Ancrage : un point du corps fixé dans la scène
  if (p.anchor) {
    const [key, x, y] = p.anchor; const P = pts[key];
    const dx = x - P[0], dy = y - P[1];
    Object.keys(pts).forEach(k => { if (Array.isArray(pts[k])) pts[k] = [pts[k][0] + dx, pts[k][1] + dy]; });
  }
  return pts;
}

/* ---------- Poses (vue de profil, tourné vers la droite) ---------- */
const STAND = { H: [100, 102], t: 180, A: [100, 184], W: null, a: 0, f: 0 };
const st = (o) => ({ ...STAND, ...o });

const ANIMS = {
  squat: { kf: [st({ rel: 1, a: -50, f: 160 }), { H: [78, 140], t: 140, A: [100, 184], rel: 1, a: -50, f: 160 }], eqAt: 'W', hl: ['quadriceps', 'fessiers'] },
  frontsquat: { kf: [st({ rel: 1, a: 30, f: 170 }), { H: [80, 142], t: 160, A: [100, 184], rel: 1, a: 30, f: 170 }], hl: ['quadriceps', 'fessiers'] },
  legpress: { kf: [{ H: [70, 140], t: 225, A: [135, 94], a: -10, f: 20 }, { H: [70, 140], t: 225, A: [118, 116], a: -10, f: 20 }], props: 'legpress', hl: ['quadriceps', 'fessiers'] },
  lunge: { kf: [{ H: [96, 104], t: 180, A: [122, 184], A2: [70, 178], ft2: 35 }, { H: [92, 146], t: 180, A: [122, 184], A2: [56, 176], ft2: 20 }], hl: ['quadriceps', 'fessiers'] },
  deadlift: { kf: [{ H: [66, 138], t: 116, A: [100, 184], a: 0, f: 0 }, st({})], eqAt: 'W', hl: ['ischios', 'fessiers', 'dos'] },
  rdl: { kf: [st({}), { H: [72, 108], t: 100, A: [100, 184], a: 0, f: 0 }], hl: ['ischios', 'fessiers'] },
  swing: { kf: [{ H: [76, 122], t: 122, A: [100, 184], a: -25, f: -30 }, st({ t: 184, a: 95, f: 95 })], hl: ['fessiers', 'ischios'] },
  hipthrust: { kf: [{ Sfix: [70, 146], t: 215, A: [160, 184], W: null, a: 120, f: 80 }, { Sfix: [70, 146], t: 268, A: [160, 184], a: 120, f: 80 }], props: 'benchLow', eqAt: 'H', hl: ['fessiers', 'ischios'] },
  bridge: { kf: [{ Sfix: [60, 182], t: 270, A: [150, 184], a: 268, f: 268 }, { Sfix: [60, 182], t: 300, A: [150, 184], a: 268, f: 268 }], hl: ['fessiers', 'ischios'] },
  legcurl: { kf: [{ H: [110, 142], t: 270, h: 90, k: 90, a: 270, f: 270, ft: 180 }, { H: [110, 142], t: 270, h: 90, k: 200, a: 270, f: 270, ft: 290 }], props: 'benchFlat', prone: true, hl: ['ischios'] },
  legext: { kf: [{ H: [90, 140], t: 186, h: 90, k: 0, a: -10, f: 30 }, { H: [90, 140], t: 186, h: 90, k: 85, a: -10, f: 30 }], props: 'seat', hl: ['quadriceps'] },
  nordic: { kf: [{ h: 0, k: -90, t: 180, a: 30, f: 60, anchor: ['K', 100, 182], ft: 0 }, { h: -55, k: -90, t: 125, a: 100, f: 110, anchor: ['K', 100, 182], ft: 0 }], hl: ['ischios'] },
  calf: { kf: [st({ ft: 90 }), { H: [100, 92], t: 180, A: [100, 176], a: 0, f: 0, ft: 52 }], props: 'step', hl: ['mollets'] },
  bench: { kf: [{ H: [122, 142], t: 270, A: [152, 184], W: [76, 90] }, { H: [122, 142], t: 270, A: [152, 184], W: [86, 124] }], props: 'benchFlat', eqAt: 'W', hl: ['pecs', 'triceps', 'epaules'] },
  incline: { kf: [{ H: [122, 150], t: 230, A: [152, 184], W: [95, 64] }, { H: [122, 150], t: 230, A: [152, 184], W: [100, 104] }], props: 'benchIncline', eqAt: 'W', hl: ['pecs', 'epaules'] },
  fly: { kf: [{ H: [122, 142], t: 270, A: [152, 184], a: 180, f: 172 }, { H: [122, 142], t: 270, A: [152, 184], a: 80, f: 95 }], props: 'benchFlat', eqAt: 'W', hl: ['pecs'] },
  crossover: { kf: [st({ t: 172, a: 112, f: 104 }), st({ t: 172, a: 40, f: 60 })], cable: [40, 40], hl: ['pecs'] },
  pushup: { kf: [{ line: [[21, 182], [142, 130]], W: [140, 184], eb: -1, ft: 50 }, { line: [[21, 182], [150, 172]], W: [140, 184], eb: -1, ft: 50 }], hl: ['pecs', 'triceps'] },
  pike: { kf: [{ H: [100, 112], t: 35, A: [55, 184], W: [150, 184], ft: 140 }, { H: [100, 108], t: 55, A: [55, 184], W: [150, 184], eb: -1, ft: 140 }], hl: ['epaules', 'triceps'] },
  dip: { kf: [{ H: [101.6, 117.8], t: 175, h: 20, k: -60, W: [110, 120], eb: -1 }, { H: [95.6, 145.8], t: 175, h: 20, k: -60, W: [110, 120], eb: -1 }], props: 'dipbar', hl: ['triceps', 'pecs'] },
  pullup: { front: true, kf: [{ grip: 36, dy: -8, lg: 3 }, { grip: 36, dy: -40, lg: 3 }], props: 'frontbar', hl: ['dos', 'biceps'] },
  pulldown: { kf: [{ H: [90, 150], t: 190, h: 90, k: -5, W: [92, 40] }, { H: [90, 150], t: 196, h: 90, k: -5, W: [96, 98], eb: -1 }], props: 'seatLow', cable: [95, -10], eqAt: 'W', hl: ['dos', 'biceps'] },
  row: { kf: [{ H: [80, 108], t: 105, A: [100, 184], W: [130, 150] }, { H: [80, 108], t: 105, A: [100, 184], W: [116, 110], eb: -1 }], eqAt: 'W', hl: ['dos', 'biceps'] },
  seatedrow: { kf: [{ H: [70, 150], t: 165, A: [135, 172], W: [124, 112] }, { H: [70, 150], t: 186, A: [135, 172], W: [88, 116], eb: -1 }], cable: [190, 160], props: 'floorSeat', hl: ['dos'] },
  invrow: { kf: [{ line: [[10, 182], [138, 152]], W: [150, 100], ft: 30 }, { line: [[10, 182], [124, 115]], W: [150, 100], eb: -1, ft: 50 }], props: 'lowbar', hl: ['dos', 'biceps'] },
  pullover: { kf: [{ H: [122, 142], t: 270, A: [152, 184], a: 175, f: 172 }, { H: [122, 142], t: 270, A: [152, 184], a: 285, f: 282 }], props: 'benchFlat', eqAt: 'W', hl: ['dos', 'pecs'] },
  shrug: { kf: [st({ sh: 0 }), st({ sh: 7 })], eqAt: 'W', hl: ['dos'] },
  superman: { kf: [{ H: [110, 180], t: 270, h: 90, k: 90, a: 270, f: 270, ft: 180 }, { H: [110, 180], t: 258, h: 100, k: 102, a: 255, f: 252, ft: 190 }], prone: true, hl: ['dos', 'fessiers'] },
  ohp: { kf: [st({ W: [113, 48], eb: -1 }), st({ W: [102, 0] })], eqAt: 'W', hl: ['epaules', 'triceps'] },
  frontraise: { kf: [st({ a: 5, f: 5 }), st({ a: 95, f: 95 })], eqAt: 'W', hl: ['epaules'] },
  reversefly: { kf: [{ H: [80, 108], t: 100, A: [100, 184], a: 0, f: 0 }, { H: [80, 108], t: 100, A: [100, 184], a: 0, f: 0, as: 0.2 }], eqAt: 'W', hl: ['epaules', 'dos'] },
  facepull: { kf: [st({ W: [150, 58] }), st({ W: [112, 44], eb: 1 })], cable: [185, 46], hl: ['epaules', 'dos'] },
  curl: { kf: [st({ a: 4, f: 4 }), st({ a: 8, f: 160 })], eqAt: 'W', hl: ['biceps'] },
  skullcrusher: { kf: [{ H: [122, 142], t: 270, A: [152, 184], a: 196, f: 196 }, { H: [122, 142], t: 270, A: [152, 184], a: 196, f: 282 }], props: 'benchFlat', eqAt: 'W', hl: ['triceps'] },
  ohtri: { kf: [st({ a: 172, f: 180 }), st({ a: 172, f: 325 })], eqAt: 'W', hl: ['triceps'] },
  pushdown: { kf: [st({ t: 174, a: 2, f: 100 }), st({ t: 174, a: 2, f: 4 })], cable: [135, -8], hl: ['triceps'] },
  kickback: { kf: [{ H: [80, 108], t: 110, A: [100, 184], a: -75, f: 0 }, { H: [80, 108], t: 110, A: [100, 184], a: -75, f: -75 }], eqAt: 'W', hl: ['triceps'] },
  crunch: { kf: [{ H: [110, 180], t: 270, A: [148, 184], rel: 1, a: 150, f: 30 }, { H: [110, 180], t: 238, A: [148, 184], rel: 1, a: 150, f: 30, hd: 20 }], hl: ['abdos'] },
  situp: { kf: [{ H: [110, 180], t: 270, A: [148, 184], rel: 1, a: 150, f: 30 }, { H: [110, 180], t: 172, A: [148, 184], rel: 1, a: 150, f: 30 }], hl: ['abdos'] },
  legraise: { kf: [{ H: [113, 132], t: 178, h: 2, k: 0, W: [120, 30] }, { H: [113, 132], t: 172, h: 98, k: 96, W: [120, 30] }], props: 'bar', hl: ['abdos'] },
  lyinglegraise: { kf: [{ H: [110, 180], t: 270, h: 88, k: 88, a: 275, f: 275, ft: 180 }, { H: [110, 180], t: 270, h: 178, k: 178, a: 275, f: 275, ft: 270 }], hl: ['abdos'] },
  plank: { kf: [{ line: [[21, 182], [150, 154]], a: 0, f: 90, ft: 160 }, { line: [[21, 182], [150, 152]], a: 0, f: 90, ft: 160 }], dur: 1600, hl: ['abdos'] },
  twist: { kf: [{ H: [100, 178], t: 215, A: [146, 172], a: 120, f: 120 }, { H: [100, 178], t: 215, A: [146, 172], a: 70, f: 60, as: 0.7 }], eqAt: 'W', hl: ['abdos'] },
  woodchop: { kf: [st({ t: 178, W: [150, 20] }), st({ t: 172, W: [138, 130] })], cable: [175, 10], hl: ['abdos', 'epaules'] },
  wallsit: { kf: [{ H: [78, 140], t: 180, A: [120, 184], a: 80, f: 80 }, { H: [78, 139], t: 180, A: [120, 184], a: 80, f: 80 }], dur: 1600, props: 'wall', hl: ['quadriceps'] },
  mountain: { seq: true, kf: [{ line: [[21, 182], [142, 130]], W: [140, 184], ft: 160, A: [100, 168], A2: [21, 182] }, { line: [[21, 182], [142, 130]], W: [140, 184], ft: 160, A: [21, 182], A2: [100, 168] }], dur: 380, hl: ['abdos'] },
  burpee: { seq: true, kf: [st({}), { H: [84, 150], t: 120, A: [100, 184], W: [124, 184] }, { line: [[21, 182], [142, 130]], W: [140, 184], ft: 160 }, { H: [84, 150], t: 120, A: [100, 184], W: [124, 184] }, st({ H: [100, 84], A: [100, 166], a: 175, f: 178 })], dur: 520, hl: ['pecs', 'quadriceps'] },
  jumpsquat: { seq: true, kf: [st({ a: -20, f: -20 }), { H: [80, 140], t: 145, A: [100, 184], a: -30, f: -30 }, st({ H: [100, 80], A: [100, 162], a: 160, f: 170 }), st({ a: -20, f: -20 })], dur: 420, hl: ['quadriceps', 'fessiers'] },
  boxjump: { seq: true, kf: [st({ H: [70, 102], A: [70, 184], a: 0, f: 0 }), { H: [52, 140], t: 140, A: [70, 184], a: -40, f: -40 }, { H: [110, 80], t: 170, A: [124, 120], a: 150, f: 160 }, { H: [142, 102], t: 155, A: [158, 144], a: 40, f: 60 }, st({ H: [158, 62], A: [158, 144], a: 0, f: 0 })], dur: 480, props: 'box', hl: ['quadriceps', 'fessiers'] },
  highknees: { seq: true, kf: [st({ A: [118, 150], A2: [100, 184], a: 40, f: 140, a2: -30, f2: 60 }), st({ A: [100, 184], A2: [118, 150], a: -30, f: 60, a2: 40, f2: 140 })], dur: 300, hl: ['quadriceps'] },
  hop: { seq: true, kf: [st({ a: 20, f: 60 }), st({ H: [100, 94], A: [100, 176], a: 20, f: 60 })], dur: 260, hl: ['mollets'] },
  shadow: { seq: true, kf: [st({ t: 176, A: [116, 184], A2: [84, 184], a: 30, f: 160, a2: 40, f2: 165 }), st({ t: 170, A: [116, 184], A2: [84, 184], a: 88, f: 90, a2: 40, f2: 165 }), st({ t: 176, A: [116, 184], A2: [84, 184], a: 30, f: 160, a2: 40, f2: 165 }), st({ t: 170, A: [116, 184], A2: [84, 184], a: 30, f: 160, a2: 88, f2: 90 })], dur: 300, hl: ['epaules'] },
  rower: { kf: [{ H: [80, 160], t: 160, A: [140, 168], W: [140, 140] }, { H: [52, 160], t: 196, A: [140, 168], W: [76, 126], eb: -1 }], props: 'rower', hl: ['dos', 'quadriceps'] },
  thruster: { seq: true, kf: [st({ W: [113, 48], eb: -1 }), { H: [80, 142], t: 160, A: [100, 184], W: [102, 106], eb: -1 }, st({ W: [102, 0] })], dur: 650, eqAt: 'W', hl: ['quadriceps', 'epaules'] },
  slam: { kf: [st({ H: [100, 98], A: [100, 180], a: 178, f: 180 }), { H: [80, 134], t: 120, A: [100, 184], a: 30, f: 20 }], dur: 520, eqAt: 'W', hl: ['abdos', 'dos'] },
  jj: { front: true, seq: false, kf: [{ ab: 12, lg: 4, dy: 0 }, { ab: 168, lg: 16, dy: -6 }], dur: 380, hl: ['epaules'] },
  deadbug: { kf: [{ H: [112, 178], t: 270, h: 180, k: 90, a: 180, f: 180, ft: 0 }, { H: [112, 178], t: 270, h: 180, k: 90, h2: 96, k2: 96, ft2: 180, a: 266, f: 266, a2: 180, f2: 180, ft: 0 }], hl: ['abdos'] },
  birddog: { kf: [{ H: [70, 140], t: 90, h: 0, k: -90, ft: -100, W: [121, 188], eb: 1 }, { H: [70, 140], t: 90, h: 0, k: -90, ft: -100, h2: -90, k2: -90, ft2: -90, a: 90, f: 90, W: null, W2: [121, 188] }], prone: true, hl: ['abdos', 'fessiers'] },
  hollow: { kf: [{ H: [105, 176], t: 262, h: 98, k: 98, a: 265, f: 265, ft: 180 }, { H: [105, 176], t: 259, h: 101, k: 101, a: 262, f: 262, ft: 182 }], dur: 1500, hl: ['abdos'] },
  pallof: { kf: [st({ W: [116, 72], eb: -1 }), st({ W: [152, 72] })], cable: [192, 72], hl: ['abdos'] },
  kickleg: { kf: [{ H: [100, 102], t: 168, h: 4, k: 0, A2: [100, 184], W: [132, 96] }, { H: [100, 102], t: 162, h: -42, k: -30, A2: [100, 184], W: [132, 96] }], hl: ['fessiers'] },
  donkey: { kf: [{ H: [70, 140], t: 90, h: 0, k: 270, ft: 260, h2: 0, k2: -90, ft2: -100, W: [121, 188], eb: 1 }, { H: [70, 138], t: 90, h: -95, k: 175, ft: 265, h2: 0, k2: -90, ft2: -100, W: [121, 188], eb: 1 }], prone: true, hl: ['fessiers'] },
  abduction: { front: true, kf: [{ ab: 14, lg: 3 }, { ab: 14, lgL: 3, lgR: 34 }], hl: ['fessiers'] },
  latraise: { front: true, kf: [{ ab: 10, lg: 4, eb: 8 }, { ab: 88, lg: 4, eb: 12 }], eqAt: 'W', hl: ['epaules'] }
};

/* Sens de la face « avant » de chaque segment : n = dir(a - 90). torso +1 = face avant ; membres +1 = face arrière */
const HL = {
  pecs: [['torso', 1, 0.55, 0.95]], abdos: [['torso', 1, 0.05, 0.5]], dos: [['torso', -1, 0.35, 0.95]],
  quadriceps: [['th', -1, 0.1, 0.9]], ischios: [['th', 1, 0.1, 0.9]], mollets: [['sh', 1, 0.15, 0.6]],
  biceps: [['ua', -1, 0.15, 0.9]], triceps: [['ua', 1, 0.15, 0.9]], epaules: [['delt']], fessiers: [['glute']]
};

const C = { near: '#d9e0e7', far: '#6b7681', hl: '#ff7a45', eq: '#aab4be', plate: '#2b3238', prop: '#3a434c', prop2: '#56616c', cable: '#7d8893' };

function seg(a, b, w, col, cls = '') { return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"${cls}/>`; }

function hlSeg(a, b, w, side, f0, f1, flip) {
  const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
  const aa = ang(dx, dy); const nn = dir(aa - 90); const s = side * (flip ? -1 : 1);
  const off = s * w * 0.28;
  const p0 = [a[0] + dx * f0 + nn[0] * off, a[1] + dy * f0 + nn[1] * off], p1 = [a[0] + dx * f1 + nn[0] * off, a[1] + dy * f1 + nn[1] * off];
  return seg(p0, p1, w * 0.5, C.hl);
}

function equip(kind, P, at) {
  const p = P[at || 'W'];
  if (!kind || !p) return '';
  if (kind === 'bb') return `<circle cx="${p[0]}" cy="${p[1]}" r="13" fill="${C.plate}" stroke="${C.eq}" stroke-width="3"/><circle cx="${p[0]}" cy="${p[1]}" r="2.5" fill="${C.eq}"/>`;
  if (kind === 'db') return `<rect x="${p[0] - 8}" y="${p[1] - 4}" width="16" height="8" rx="3" fill="${C.eq}"/><rect x="${p[0] - 10}" y="${p[1] - 6}" width="5" height="12" rx="2" fill="${C.plate}" stroke="${C.eq}" stroke-width="1.5"/><rect x="${p[0] + 5}" y="${p[1] - 6}" width="5" height="12" rx="2" fill="${C.plate}" stroke="${C.eq}" stroke-width="1.5"/>`;
  if (kind === 'kb') return `<circle cx="${p[0]}" cy="${p[1] + 9}" r="8" fill="${C.plate}" stroke="${C.eq}" stroke-width="2.5"/><path d="M${p[0] - 4} ${p[1] + 3}q4-8 8 0" fill="none" stroke="${C.eq}" stroke-width="2.5"/>`;
  if (kind === 'mb') return `<circle cx="${p[0]}" cy="${p[1] + 2}" r="10" fill="#4b3b2e" stroke="#c9a27c" stroke-width="2"/>`;
  if (kind === 'h') return `<line x1="${p[0] - 6}" y1="${p[1]}" x2="${p[0] + 6}" y2="${p[1]}" stroke="${C.eq}" stroke-width="3.5" stroke-linecap="round"/>`;
  return '';
}

function propsSvg(kind, P) {
  const r = (x, y, w, h, c = C.prop) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/>`;
  switch (kind) {
    case 'benchFlat': return r(55, 148, 95, 8) + r(70, 156, 6, 34, C.prop2) + r(130, 156, 6, 34, C.prop2);
    case 'benchLow': return r(20, 146, 54, 8) + r(30, 154, 6, 36, C.prop2) + r(58, 154, 6, 36, C.prop2);
    case 'benchIncline': return `<line x1="120" y1="156" x2="70" y2="112" stroke="${C.prop}" stroke-width="9" stroke-linecap="round"/>` + r(110, 152, 30, 8) + r(118, 160, 6, 30, C.prop2) + r(80, 140, 6, 50, C.prop2);
    case 'seat': return r(62, 146, 46, 9) + `<line x1="66" y1="146" x2="66" y2="92" stroke="${C.prop}" stroke-width="8" stroke-linecap="round"/>` + r(80, 155, 6, 35, C.prop2);
    case 'seatLow': return r(62, 154, 46, 8) + r(80, 162, 6, 28, C.prop2) + r(118, 136, 18, 8, C.prop2);
    case 'floorSeat': return r(50, 154, 44, 8);
    case 'legpress': {
      const A = P.A; const d = dir(35);
      return `<line x1="76" y1="154" x2="30" y2="108" stroke="${C.prop}" stroke-width="9" stroke-linecap="round"/>` + r(62, 148, 30, 8) + r(72, 156, 6, 34, C.prop2) +
        `<line x1="${A[0] - d[0] * 26}" y1="${A[1] - d[1] * 26}" x2="${A[0] + d[0] * 26}" y2="${A[1] + d[1] * 26}" stroke="${C.prop2}" stroke-width="7" stroke-linecap="round"/>` +
        `<line x1="110" y1="150" x2="175" y2="60" stroke="${C.prop}" stroke-width="3" stroke-dasharray="4 4"/>`;
    }
    case 'step': return r(80, 186, 46, 8, C.prop2);
    case 'bar': return `<line x1="70" y1="30" x2="170" y2="30" stroke="${C.eq}" stroke-width="4" stroke-linecap="round"/><line x1="72" y1="30" x2="72" y2="190" stroke="${C.prop}" stroke-width="5"/><line x1="168" y1="30" x2="168" y2="190" stroke="${C.prop}" stroke-width="5"/>`;
    case 'lowbar': return `<line x1="130" y1="100" x2="175" y2="100" stroke="${C.eq}" stroke-width="4" stroke-linecap="round"/><line x1="170" y1="100" x2="170" y2="190" stroke="${C.prop}" stroke-width="5"/>`;
    case 'dipbar': return `<line x1="90" y1="120" x2="140" y2="120" stroke="${C.eq}" stroke-width="5" stroke-linecap="round"/><line x1="135" y1="120" x2="135" y2="190" stroke="${C.prop}" stroke-width="5"/>`;
    case 'box': return r(140, 148, 40, 42, C.prop);
    case 'wall': return r(60, 40, 8, 150, C.prop);
    case 'rower': return r(30, 168, 150, 8, C.prop) + r(140, 150, 16, 22, C.prop2) + r(160, 126, 18, 30, C.prop2);
  }
  return '';
}

function drawSide(P, def, eqKind, muscles) {
  const flip = !!def.prone;
  const parts = [];
  parts.push(`<line x1="0" y1="${GROUND}" x2="200" y2="${GROUND}" stroke="${C.prop}" stroke-width="2"/>`);
  if (def.props) parts.push(propsSvg(def.props, P));
  if (def.cable) parts.push(seg(P.W, def.cable, 1.6, C.cable) + `<circle cx="${def.cable[0]}" cy="${def.cable[1]}" r="5" fill="${C.prop2}"/>`);
  // membres éloignés
  parts.push(seg(P.H, P.K2, 11, C.far), seg(P.K2, P.A2, 9, C.far), seg(P.A2, P.T2, 6, C.far));
  parts.push(seg(P.S, P.E2, 8, C.far), seg(P.E2, P.W2, 7, C.far));
  // tronc + tête
  parts.push(seg(P.H, P.S, 15, C.near));
  parts.push(`<circle cx="${P.hc[0].toFixed(1)}" cy="${P.hc[1].toFixed(1)}" r="${L.head}" fill="${C.near}"/>`);
  // jambe proche
  parts.push(seg(P.H, P.K, 12, C.near), seg(P.K, P.A, 10, C.near), seg(P.A, P.T, 7, C.near));
  // surlignage des muscles
  const hls = [];
  (muscles || def.hl || []).forEach((m, i) => {
    (HL[m] || []).forEach(h => {
      if (h[0] === 'torso') hls.push(hlSeg(P.H, P.S, 15, h[1], h[2], h[3], flip));
      else if (h[0] === 'th') hls.push(hlSeg(P.H, P.K, 12, h[1], h[2], h[3], flip));
      else if (h[0] === 'sh') hls.push(hlSeg(P.K, P.A, 10, h[1], h[2], h[3], flip));
      else if (h[0] === 'ua') hls.push('__ARM__' + h[1] + '|' + h[2] + '|' + h[3]);
      else if (h[0] === 'delt') hls.push('__DELT__');
      else if (h[0] === 'glute') { const n = dir(P.t - 90); const g = [P.H[0] - n[0] * 5 * (flip ? -1 : 1), P.H[1] - n[1] * 5 * (flip ? -1 : 1)]; hls.push(`<circle cx="${g[0].toFixed(1)}" cy="${g[1].toFixed(1)}" r="6" fill="${C.hl}"/>`); }
    });
  });
  parts.push(hls.filter(h => !h.startsWith('__')).join(''));
  // bras proche
  parts.push(seg(P.S, P.E, 9, C.near), seg(P.E, P.W, 8, C.near));
  hls.filter(h => h.startsWith('__ARM__')).forEach(h => { const [s, a, b] = h.slice(7).split('|').map(Number); parts.push(hlSeg(P.S, P.E, 9, s, a, b, flip)); });
  if (hls.includes('__DELT__')) parts.push(`<circle cx="${P.S[0].toFixed(1)}" cy="${P.S[1].toFixed(1)}" r="6.5" fill="${C.hl}"/>`);
  parts.push(equip(eqKind, P, def.eqAt === 'H' ? 'H' : 'W'));
  if (eqKind && def.eqAt !== 'H' && P.W2 && (eqKind === 'db')) { /* l'haltère éloigné est caché derrière */ }
  return parts.join('');
}

function drawFront(p, def, eqKind) {
  const dy = p.dy || 0, cx = 100;
  const sh = 52 + dy, hip = 104 + dy;
  const out = [`<line x1="0" y1="${GROUND}" x2="200" y2="${GROUND}" stroke="${C.prop}" stroke-width="2"/>`];
  if (def.props === 'frontbar') out.push(`<line x1="40" y1="0" x2="40" y2="190" stroke="${C.prop}" stroke-width="5"/><line x1="160" y1="0" x2="160" y2="190" stroke="${C.prop}" stroke-width="5"/>`);
  const Ls = [cx - 15, sh], Rs = [cx + 15, sh], Lh = [cx - 8, hip], Rh = [cx + 8, hip];
  const lgL = p.lgL ?? p.lg ?? 4, lgR = p.lgR ?? p.lg ?? 4;
  const legL = add(Lh, -lgL, 82), legR = add(Rh, lgR, 82);
  out.push(seg(Lh, legL, 11, C.near), seg(Rh, legR, 11, C.near));
  out.push(seg(legL, [legL[0] - 8, legL[1]], 6, C.near), seg(legR, [legR[0] + 8, legR[1]], 6, C.near));
  out.push(`<path d="M${cx - 17} ${sh - 2} L${cx + 17} ${sh - 2} L${cx + 10} ${hip} L${cx - 10} ${hip} Z" fill="${C.near}" stroke="${C.near}" stroke-width="6" stroke-linejoin="round"/>`);
  out.push(`<circle cx="${cx}" cy="${sh - 16}" r="${L.head}" fill="${C.near}"/>`);
  const eb = p.eb || 0;
  let LE, LW, RE, RW;
  if (p.grip) { // mains fixées sur la barre, coudes vers l'extérieur
    LW = [cx - p.grip, 0]; RW = [cx + p.grip, 0];
    const out2 = (S, W, side) => { const c = [1, -1].map(b => { const [a1] = ik2(S, W, L.ua, L.fa, b); return add(S, a1, L.ua); }); return side < 0 ? (c[0][0] < c[1][0] ? c[0] : c[1]) : (c[0][0] > c[1][0] ? c[0] : c[1]); };
    LE = out2(Ls, LW, -1); RE = out2(Rs, RW, 1);
  } else { LE = add(Ls, -p.ab, L.ua); LW = add(LE, -p.ab - eb, L.fa); RE = add(Rs, p.ab, L.ua); RW = add(RE, p.ab + eb, L.fa); }
  out.push(seg(Ls, LE, 9, C.near), seg(LE, LW, 8, C.near), seg(Rs, RE, 9, C.near), seg(RE, RW, 8, C.near));
  if ((def.hl || []).includes('fessiers')) out.push(`<circle cx="${cx + 14}" cy="${hip + 2}" r="6.5" fill="${C.hl}"/><circle cx="${cx - 14}" cy="${hip + 2}" r="6.5" fill="${C.hl}"/>`);
  if ((def.hl || []).includes('epaules')) out.push(`<circle cx="${Ls[0]}" cy="${Ls[1]}" r="6.5" fill="${C.hl}"/><circle cx="${Rs[0]}" cy="${Rs[1]}" r="6.5" fill="${C.hl}"/>`);
  if (eqKind === 'db') out.push(equip('db', { W: LW }), equip('db', { W: RW }));
  if (eqKind === 'h') out.push(equip('h', { W: LW }), equip('h', { W: RW }));
  if (def.props === 'frontbar') out.push(`<line x1="34" y1="0" x2="166" y2="0" stroke="${C.eq}" stroke-width="4" stroke-linecap="round"/>`);
  if ((def.hl || []).includes('dos')) out.push(`<path d="M${cx - 15} ${sh + 4} L${cx - 9} ${hip - 14}" stroke="${C.hl}" stroke-width="7" stroke-linecap="round"/><path d="M${cx + 15} ${sh + 4} L${cx + 9} ${hip - 14}" stroke="${C.hl}" stroke-width="7" stroke-linecap="round"/>`);
  return out.join('');
}

const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
function lerpPose(a, b, u) {
  const o = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  keys.forEach(k => {
    const va = a[k], vb = b[k];
    if (typeof va === 'number' && typeof vb === 'number') o[k] = va + (vb - va) * u;
    else if (Array.isArray(va) && Array.isArray(vb) && typeof va[0] === 'number') o[k] = va.map((x, i) => x + (vb[i] - x) * u);
    else if (Array.isArray(va) && Array.isArray(vb) && Array.isArray(va[0])) o[k] = va.map((p, i) => p.map((x, j) => x + (vb[i][j] - x) * u));
    else o[k] = u < 0.5 ? (va ?? vb) : (vb ?? va);
  });
  return o;
}

function animFrame(def, tms) {
  const kf = def.kf;
  const dur = def.dur || 1100;
  if (def.seq) {
    const n = kf.length, total = n * dur;
    const x = (tms % total) / dur; const i = Math.floor(x); const u = ease(x - i);
    return lerpPose(kf[i], kf[(i + 1) % n], u);
  }
  // aller-retour avec petites pauses
  const cyc = (tms % (dur * 2 + 400)) ;
  let u;
  if (cyc < dur) u = ease(cyc / dur); else if (cyc < dur + 200) u = 1; else if (cyc < dur * 2 + 200) u = 1 - ease((cyc - dur - 200) / dur); else u = 0;
  return lerpPose(kf[0], kf[kf.length - 1], u);
}

function renderPose(def, pose, eqKind, muscles) {
  if (def.front) return drawFront(pose, def, eqKind);
  return drawSide(solve(pose), def, eqKind, muscles);
}

function exerciseDef(ex) { return ANIMS[ex.a] || ANIMS.squat; }

/* Figure statique (vignette) */
function figureSvg(ex, cls = '') {
  const def = exerciseDef(ex);
  const pose = def.seq ? def.kf[Math.min(1, def.kf.length - 1)] : lerpPose(def.kf[0], def.kf[def.kf.length - 1], 0.85);
  const muscles = [ex.m].concat(ex.s.slice(0, 1)).filter(m => HL[m]);
  return `<svg class="fig ${cls}" viewBox="0 -14 200 210" aria-hidden="true">${renderPose(def, pose, ex.d, muscles.length ? muscles : def.hl)}</svg>`;
}

/* Animation en boucle dans un conteneur */
const _anims = new Set();
let _raf = null;
function mountAnim(el, ex, speed = 1) {
  const def = exerciseDef(ex);
  const muscles = [ex.m].concat(ex.s.slice(0, 1)).filter(m => HL[m]);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 -14 200 210'); svg.setAttribute('class', 'fig anim');
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Animation : ' + ex.n);
  el.innerHTML = ''; el.appendChild(svg);
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const item = { el, svg, def, ex, muscles: muscles.length ? muscles : def.hl, t0: performance.now(), speed, reduce };
  _anims.add(item);
  if (!_raf) _raf = requestAnimationFrame(tick);
  if (reduce) svg.innerHTML = renderPose(def, def.kf[def.kf.length - 1], ex.d, item.muscles);
  return item;
}
function tick(now) {
  _anims.forEach(a => {
    if (!a.el.isConnected) { _anims.delete(a); return; }
    if (a.reduce) return;
    const pose = animFrame(a.def, (now - a.t0) * a.speed);
    a.svg.innerHTML = renderPose(a.def, pose, a.ex.d, a.muscles);
  });
  _raf = _anims.size ? requestAnimationFrame(tick) : null;
}
