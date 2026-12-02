/* FORGE — moteur : génération du programme (macro / méso / microcycles), paramètres, charges conseillées */
'use strict';

const DAY_NAMES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const DAY_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function hasEquip(ex, eqSet) {
  return ex.eq.every(req => req.split('|').some(r => r === 'pdc' || eqSet.has(r)));
}
function equipSet(profile) {
  const s = new Set(profile.eq || []);
  s.add('pdc');
  if (s.has('salle')) ['barre', 'halteres', 'banc', 'traction', 'elastique', 'kb'].forEach(x => s.add(x));
  return s;
}

/* Ordre de préférence du matériel pour les exercices polyarticulaires */
const EQ_RANK = { barre: 0, halteres: 1, salle: 2, kb: 3, traction: 1, elastique: 5, banc: 2 };
function exRank(ex) {
  if (!ex.eq.length) return 6;
  return Math.min(...ex.eq.map(e => Math.min(...e.split('|').map(x => EQ_RANK[x] ?? 4))));
}

function candidates(pattern, profile, eqSet, opts = {}) {
  const lvl = profile.level || 1;
  let list = EX_LIST.filter(e => e.p === pattern && e.l <= Math.max(lvl, 1) + (opts.relax ? 1 : 0) && hasEquip(e, eqSet));
  if (!list.length && !opts.relax) return candidates(pattern, profile, eqSet, { ...opts, relax: true });
  list = list.slice().sort((a, b) => {
    let sa = exRank(a), sb = exRank(b);
    if (opts.tag === 'incl') { sa -= a.id.includes('incl') ? 10 : 0; sb -= b.id.includes('incl') ? 10 : 0; }
    if (profile.goal === 'endu' || profile.goal === 'resist') { // circuits : préférer le simple et le poids du corps
      if (profile.goal === 'endu') { sa = a.eq.length ? sa : -1; sb = b.eq.length ? sb : -1; }
    }
    return sa - sb;
  });
  return list;
}

/* Choix déterministe d'un exercice pour un emplacement, avec rotation tous les 2 mésocycles */
function pickExercise(slot, profile, eqSet, used, rot, dayIdx, slotIdx, overrides) {
  const key = rot + '-' + dayIdx + '-' + slotIdx;
  if (overrides && overrides[key] && EXERCISES[overrides[key]]) return EXERCISES[overrides[key]];
  const [pattern, tag] = slot.split(':');
  const list = candidates(pattern, profile, eqSet, { tag });
  const free = list.filter(e => !used.has(e.id));
  const pool = free.length ? free : list;
  if (!pool.length) return null;
  let use = pool;
  // Force : exercices principaux stables et chargés
  if (profile.goal === 'force' && slotIdx < 2) {
    const loaded = pool.filter(e => e.eq.length);
    if (loaded.length) use = loaded;
    return use[(tag === '2' ? 1 : 0) % use.length];
  }
  if (pattern === 'deepcore' || pattern === 'abduct') return use[(rot + dayIdx) % use.length]; // variété du gainage profond
  const top = Math.min(use.length, 3);
  const off = (tag === '2' ? 1 : 0) + rot;
  return use[off % top];
}

/* ---------- Paramètres selon objectif, niveau, bloc, semaine ---------- */
function round(x, step) { return Math.round(x / step) * step; }

function hyperParams(ex, lvl, meso, wk, phase, isMain) {
  const poly = ex.k === 'poly';
  const base = [0, 2, 3, 3, 4][lvl];
  let sets = Math.min(5, base + (meso % 2 === 1 ? 1 : 0) - (poly ? 0 : (lvl === 1 ? 0 : 0)));
  const evenPair = meso % 2 === 0;
  let reps = poly ? (evenPair ? [6, 10] : [8, 12]) : (evenPair ? [10, 15] : [12, 20]);
  if (!ex.eq.length && poly) reps = evenPair ? [10, 20] : [15, 25]; // poids du corps : proche de l'échec
  if (ex.tm) reps = null;
  let rpe = [7, 8, 9][Math.min(wk, 2)];
  if (lvl === 1) rpe = Math.min(rpe, 8);
  let tech = null;
  if (phase === 'deload') { sets = Math.max(1, Math.ceil(sets / 2)); rpe = 6; }
  else if (!poly && lvl >= 3 && meso >= 1 && meso % 2 === 1) tech = 'Dégressive sur la dernière série (−20 à 25 %, 1 à 2 paliers)';
  else if (!poly && lvl >= 2 && meso >= 3) tech = 'Dernière série jusqu’à l’échec';
  if (phase === 'affutage') { sets = Math.max(1, Math.ceil(sets / 2)); rpe = Math.min(rpe, 8); tech = null; }
  return { sets, reps, rpe, rest: poly ? 120 : 75, tempo: poly ? '3-0-1-0' : '2-1-1-1', tech, time: ex.tm ? 30 + 10 * Math.min(wk, 2) : null };
}

const FORCE_DAY = {
  H: { label: 'Lourd', sets: 5, reps: 3, pct: 0.85, rpe: 8.5, rest: 240 },
  M: { label: 'Moyen', sets: 4, reps: 5, pct: 0.80, rpe: 8, rest: 180 },
  L: { label: 'Vitesse / volume', sets: 3, reps: 8, pct: 0.70, rpe: 7, rest: 150 }
};
function forceParams(ex, lvl, meso, wk, phase, isMain, dayType) {
  if (!isMain || ex.tm) {
    let sets = 3, rpe = [7, 8, 8][Math.min(wk, 2)];
    if (phase === 'deload' || phase === 'affutage') { sets = 2; rpe = 6; }
    return { sets, reps: ex.tm ? null : [6, 10], rpe, rest: 120, tempo: '2-0-1-0', tech: null, time: ex.tm ? 30 : null };
  }
  const prog = 0.025 * Math.min(wk, 2) + 0.025 * meso;
  if (lvl === 1) { // linéaire
    let sets = 3, reps = 5, pct = Math.min(0.85, 0.70 + prog), rpe = 7 + Math.min(wk, 2) * 0.5;
    if (phase === 'deload') { pct = 0.6; sets = 2; rpe = 6; }
    if (phase === 'affutage') { pct = Math.min(pct, 0.8); sets = 2; }
    return { sets, reps: [reps, reps], pct, rpe, rest: 180, tempo: '2-0-X-0', tech: null, dayLabel: 'Progression linéaire' };
  }
  const d = FORCE_DAY[dayType || 'M'];
  let sets = d.sets + (lvl === 4 && dayType === 'H' ? 1 : 0), pct = Math.min(0.95, d.pct + prog), rpe = d.rpe + Math.min(wk, 2) * 0.5;
  let tech = dayType === 'L' ? 'Intention de vitesse maximale sur chaque répétition' : null;
  if (phase === 'deload') { sets = Math.max(2, sets - 2); pct = d.pct - 0.15; rpe = 6; tech = null; }
  if (phase === 'affutage') { sets = Math.max(2, sets - 2); rpe = Math.min(rpe, 8); }
  if (phase === 'test') return { sets: 1, reps: [3, 3], pct: null, rpe: 10, rest: 300, tempo: '2-0-X-0', tech: 'Test : monte par paliers jusqu’à ton 3RM du jour', dayLabel: 'Test' };
  return { sets, reps: [d.reps, d.reps], pct, rpe: Math.min(rpe, 9.5), rest: d.rest, tempo: '2-0-X-0', tech, dayLabel: d.label };
}

function resistParams(ex, lvl, meso, wk, phase) {
  let sets = [0, 3, 3, 4, 4][lvl];
  const reps = meso === 0 ? [12, 15] : [15, 20];
  let rpe = [7, 8, 9][Math.min(wk, 2)];
  const rest = Math.max(45, 90 - meso * 15);
  if (phase === 'deload' || phase === 'affutage') { sets = Math.max(2, sets - 1); rpe = 6; }
  return { sets, reps: ex.tm ? null : reps, rpe, rest, tempo: '2-0-1-0', tech: null, time: ex.tm ? 30 + 5 * Math.min(wk, 2) : null };
}

function enduParams(ex, lvl, meso, wk, phase) {
  let work = Math.min(60, 30 + 5 * Math.min(wk, 2) + 5 * meso);
  let rounds = [0, 3, 3, 4, 5][lvl] + (meso >= 2 ? 1 : 0);
  if (phase === 'deload' || phase === 'affutage') { work = 30; rounds = Math.max(2, rounds - 1); }
  return { work, rounds, rest: 15, roundRest: 90 };
}

/* ---------- Génération du plan ---------- */
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function isoDate(d) { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
function mondayOf(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); }

function mesoName(goal, i, total) {
  const N = {
    force: ['Bases techniques', 'Force', 'Intensification', 'Pic de force'],
    hyper: ['Accumulation', 'Volume +', 'Nouveaux exercices', 'Intensification'],
    resist: ['Mise en route', 'Densité', 'Repos courts', 'Densité max'],
    endu: ['Capacité', 'Volume', 'Puissance-endurance', 'Endurance max']
  }[goal];
  if (i === total - 1 && total > 1) return N[3];
  return N[Math.min(i, 2)] + (i > 2 ? ' ' + (i - 1) : '');
}

function generatePlan(profile, overrides = {}, opts = {}) {
  const deloadAt = opts.deloadAt || [];
  const tune = opts.tune || null;
  const eqSet = equipSet(profile);
  const lvl = profile.level || 1;
  const goal = profile.goal;
  const sport = mergeSports(sportIds(profile));
  const budget = profile.duration || 60;
  const start = mondayOf(profile.start || new Date());
  const nWeeks = profile.weeks || 12;
  let days = (profile.days || [0, 2, 4]).slice().sort((a, b) => a - b);
  const notes = [];

  // Compétition
  let compWeek = -1;
  if (profile.comp && profile.compDate) {
    const cw = Math.floor((mondayOf(profile.compDate) - start) / (7 * 864e5));
    if (cw >= 0 && cw < nWeeks + 1) compWeek = cw;
  }
  // Entraînement concurrent (Manuel ultime) : sport d'endurance en compétition → 2 séances max
  let maxSessions = 7;
  if (sport.endurance && profile.comp) {
    maxSessions = 2;
    if (days.length > 2) notes.push('Sport d’endurance en compétition : 2 séances de musculation par semaine (1 dans les 3 semaines avant la compétition), en faible volume.');
  }

  const nMeso = Math.ceil(nWeeks / 4);
  const mesos = [];
  for (let i = 0; i < nMeso; i++) {
    mesos.push({ i, name: 'Bloc ' + (i + 1) + ' · ' + mesoName(goal, i, nMeso), color: MESO_COLORS[i % MESO_COLORS.length], from: i * 4, to: Math.min(nWeeks, i * 4 + 4) - 1 });
  }

  const weeks = [];
  for (let w = 0; w < nWeeks; w++) {
    const meso = Math.floor(w / 4), wk = w % 4;
    let phase = 'charge';
    const lastOfMeso = wk === 3 || w === nWeeks - 1;
    if (wk === 3) phase = (lvl === 1 && meso % 2 === 0 && nWeeks > 4) ? 'charge' : 'deload';
    // semaine allégée anticipée (fatigue détectée) : remplace celle prévue en fin de bloc
    const early = deloadAt.find(x => Math.floor(x / 4) === meso);
    if (early !== undefined) { if (w === early) phase = 'deload'; else if (wk === 3 && phase === 'deload') phase = 'charge'; }
    if (goal === 'force' && w === nWeeks - 1 && nWeeks >= 8) phase = 'test';
    if (compWeek >= 0) {
      if (w === compWeek) phase = 'competition';
      else if (w === compWeek - 1) phase = 'affutage';
    }
    let wDays = days.slice(0, maxSessions);
    if (maxSessions === 2 && compWeek >= 0 && w >= compWeek - 3 && w <= compWeek) wDays = days.slice(0, 1);
    if (phase === 'competition') wDays = days.filter(d => d < 3).slice(0, 1);
    const week = { n: w, meso, wk, phase, date: isoDate(addDays(start, w * 7)), sessions: [] };
    const wkEff = phase === 'charge' ? wk : wk; // intensité selon la semaine du bloc
    const zones = profile.zones || [];
    const lowerFocus = zones.some(z => ZONES[z] && ZONES[z].lower) && !zones.some(z => ZONES[z] && ZONES[z].lower === false);
    const nD = Math.max(1, Math.min(7, wDays.length));
    const split = (lowerFocus && LOWER_SPLITS[nD]) || SPLITS[nD] || SPLITS[3];
    const rot = Math.floor(meso / 2);

    wDays.forEach((d, si) => {
      let sess;
      if (goal === 'endu') sess = buildEndurance(profile, sport, eqSet, w, meso, wkEff, phase, si, wDays.length, rot, overrides);
      else sess = buildStrength(profile, sport, eqSet, split[si % split.length], w, meso, wkEff, phase, si, wDays.length, rot, overrides, lvl);
      fitSession(sess, budget, goal);
      sess.day = d;
      sess.date = isoDate(addDays(start, w * 7 + d));
      sess.key = 'w' + w + '-s' + si;
      if (tune && tune.vol && tune.meso === meso && w >= (tune.from || 0) && phase === 'charge') {
        sess.tuned = tune.vol;
        sess.blocks.forEach(b => {
          if (b.type === 'circuit') { if (!b.tabata) { b.rounds = Math.max(2, Math.min(6, (b.rounds || 3) + tune.vol)); b.items.forEach(it => { it.sets = b.rounds; }); } }
          else b.items.forEach(it => { it.sets = Math.max(1, Math.min(6, (it.sets || 3) + tune.vol)); });
        });
      }
      sess.est = estSession(sess);
      week.sessions.push(sess);
    });
    weeks.push(week);
  }
  sport.notes.slice().reverse().forEach(n => notes.unshift(n));
  if (budget <= 45) notes.push('Séances de ' + budget + ' min : moins d\u2019exercices et de séries, l\u2019essentiel est gardé (mouvements principaux et zones prioritaires).');
  return { weeks, mesos, notes, start: isoDate(start), compWeek };
}

function prevBlocks(sport, when, eqSet) {
  const out = [];
  (sport.prev || []).forEach(k => {
    const p = PREVENTION[k];
    if (!p || p.when !== when) return;
    const items = p.items.map(([id, dose]) => {
      let ex = id && EXERCISES[id];
      if (id === 'leg_curl_any') ex = ['leg_curl', 'leg_curl_elast', 'nordic'].map(x => EXERCISES[x]).find(e => hasEquip(e, eqSet));
      if (ex && !hasEquip(ex, eqSet)) ex = null;
      return ex ? { ex: ex.id, text: dose } : { ex: null, text: id ? (EXERCISES[id] ? EXERCISES[id].n + ' : ' + dose : dose) : dose };
    });
    out.push({ name: p.name, dose: p.dose, items });
  });
  return out;
}

function buildStrength(profile, sport, eqSet, tplKey, w, meso, wk, phase, si, nDays, rot, overrides, lvl) {
  const goal = profile.goal;
  let tpl = TEMPLATES[tplKey];
  let slots = tpl.slots.slice();
  // Priorités du sport
  if (sport.emph === 'bas' && /haut|push|pull/.test(tplKey)) slots = slots.slice(0, 5).concat(['lunge']);
  if (sport.rot && !slots.includes('corerot')) slots.splice(Math.min(slots.length, 5), 0, 'corerot');
  if (sport.prev && sport.prev.includes('ischios') && /bas|jambes|full/.test(tplKey) && !slots.includes('hamiso')) slots.splice(3, 0, 'hamiso');
  // Nombre d'exercices selon niveau et objectif (tableau UKSCA)
  let nEx = { 1: 6, 2: 7, 3: 7, 4: 7 }[lvl];
  if (goal === 'force') nEx = 5;
  if (goal === 'resist') nEx = 6;
  if (sport.endurance && profile.comp) nEx = Math.min(nEx, 5);
  nEx = Math.max(3, nEx + ({ 30: -2, 45: -1, 60: 0, 75: 1, 90: 1 }[profile.duration || 60] || 0));
  // Zones prioritaires (silhouette) : séance moins chargée ailleurs, exercices ciblés ajoutés en début de séance
  const zones = profile.zones || [];
  const isLowerDay = /bas|jambes|full/.test(tplKey), isUpperDay = /haut|push|pull|full/.test(tplKey);
  const lowerFocus = zones.some(z => ZONES[z] && ZONES[z].lower) && !zones.some(z => ZONES[z] && ZONES[z].lower === false);
  if (lowerFocus && /haut|push|pull/.test(tplKey)) nEx -= 1;
  if (lowerFocus && /full/.test(tplKey)) slots = slots.map(x => x === 'hinge' ? 'hinge:2' : x === 'squat' ? 'squat:2' : x);
  slots = slots.slice(0, nEx);
  const extra = [];
  const base = sl => sl.split(':')[0];
  zones.forEach(z => {
    const Z = ZONES[z]; if (!Z || Z.core) return;
    if ((Z.lower && !isLowerDay) || (!Z.lower && !isUpperDay)) return;
    const pick = Z.slots.find(sl => !slots.some(x => base(x) === base(sl)) && !extra.some(x => base(x) === base(sl)));
    if (pick) extra.push(pick);
  });
  const maxExtra = lvl === 1 ? 1 : 2;
  const insertAt = goal === 'force' ? 2 : 1;
  const added = extra.slice(0, maxExtra);
  slots.splice(Math.min(insertAt, slots.length), 0, ...added);
  if (zones.includes('abdos')) { // gainage profond à chaque séance (fin de séance), alterné avec l'anti-rotation
    slots = slots.filter(x => !['core', 'corerot'].includes(base(x)));
    slots.push('deepcore');
    if (si % 2 === 1 && lvl >= 2) slots.push('corerot');
  }
  // plafond : on retire d'abord les isolations non prioritaires en fin de séance
  const cap = nEx + (zones.includes('abdos') ? 1 : 0);
  const keep = new Set([...added, 'deepcore', 'corerot']);
  for (let k = slots.length - 1; slots.length > cap && k > 1; k--) if (!keep.has(slots[k]) && !(zones.includes('abdos') && base(slots[k]) === 'deepcore')) slots.splice(k, 1);

  const used = new Set();
  const items = [];
  slots.forEach((slot, idx) => {
    const ex = pickExercise(slot, profile, eqSet, used, rot, si, idx, overrides);
    if (!ex) return;
    used.add(ex.id);
    items.push({ ex: ex.id, slot: idx, slotName: slot, prio: keep.has(slot) || undefined });
  });

  // Jour de force (ondulatoire) : lourd / moyen / léger selon la position dans la semaine
  const dayTypes = nDays >= 3 ? ['H', 'L', 'M', 'H', 'L', 'M', 'H'] : ['H', 'M'];
  const dayType = dayTypes[si % dayTypes.length];

  const mainCount = goal === 'force' ? 2 : 0;
  const lowVol = sport.endurance && profile.comp;
  const params = (ex, i) => {
    const isMain = i < mainCount && ex.k === 'poly';
    let r;
    if (goal === 'force') r = forceParams(ex, lvl, meso, wk, phase, isMain, dayType);
    else if (goal === 'resist') r = resistParams(ex, lvl, meso, wk, phase);
    else r = hyperParams(ex, lvl, meso, wk, phase, isMain);
    if (lowVol) r.sets = Math.max(2, r.sets - 1);
    if (isMain) r.main = true;
    return r;
  };

  const blocks = [];
  if (goal === 'resist') {
    // Supersets par paires (modèle Super 7) : A1/A2, B1/B2…
    for (let i = 0; i < items.length; i += 2) {
      const pair = items.slice(i, i + 2).map((it, j) => ({ ...it, ...params(EXERCISES[it.ex], i + j) }));
      const rest = pair[0].rest;
      pair.forEach(p => { p.rest = 0; });
      blocks.push({ type: pair.length > 1 ? 'superset' : 'single', rest, items: pair });
    }
  } else {
    let i = 0;
    while (i < items.length) {
      const it = items[i], ex = EXERCISES[it.ex];
      const p = { ...it, ...params(ex, i) };
      const next = items[i + 1];
      // Hypertrophie : biceps / triceps en superset à partir du bloc 2 (modèle Fitmass, blocs rouges)
      if (goal === 'hyper' && next && meso >= 1 && ['bic', 'tri'].includes(ex.p) && ['bic', 'tri'].includes(EXERCISES[next.ex].p) && EXERCISES[next.ex].p !== ex.p) {
        const q = { ...next, ...params(EXERCISES[next.ex], i + 1) };
        const rest = Math.max(p.rest, q.rest); p.rest = 0; q.rest = 0;
        blocks.push({ type: 'superset', rest, items: [p, q] });
        i += 2; continue;
      }
      blocks.push({ type: 'single', rest: p.rest, items: [p] });
      i++;
    }
  }

  const sess = {
    kind: 'strength', tpl: tplKey, name: tpl.name, focus: tpl.focus,
    dayLabel: goal === 'force' && lvl >= 2 && phase !== 'test' ? FORCE_DAY[dayType].label : (goal === 'force' && phase === 'test' ? 'Test' : null),
    blocks, warmup: warmup(goal, sport, eqSet, tplKey), cooldown: prevBlocks(sport, 'fin', eqSet), prevStart: prevBlocks(sport, 'début', eqSet)
  };
  if (goal === 'resist' && phase !== 'deload') sess.finisher = pickFinisher(eqSet, w + si, lvl);
  if (goal === 'hyper' && lvl >= 3 && meso >= 2 && si === 0 && phase === 'charge') sess.finisher = pickFinisher(eqSet, w, lvl);
  return sess;
}

function warmup(goal, sport, eqSet, tplKey) {
  const lines = ['5 min de cardio léger (corde, rameur, vélo ou montées de genoux)', 'Mobilité articulaire : épaules, hanches, chevilles', '2 à 3 séries de montée en charge sur le premier exercice'];
  if (sport.plyo && /bas|jambes|full|circ/.test(tplKey)) lines.push('Plyométrie : 3 × 5 squats sautés ou box jumps, récupération 1 min (avant la fatigue)');
  if (goal === 'force') lines[2] = 'Montée en charge sur l’exercice principal : 50 % × 5, 70 % × 3, 80 % × 1, puis séries de travail';
  return lines;
}

function pickFinisher(eqSet, seed, lvl) {
  const ok = FINISHERS.filter(f => f.ex.every(id => hasEquip(EXERCISES[id], eqSet)));
  if (!ok.length) return null;
  const f = ok[seed % ok.length];
  return { name: f.n, ex: f.ex, reps: f.reps || null };
}

function buildEndurance(profile, sport, eqSet, w, meso, wk, phase, si, nDays, rot, overrides) {
  const lvl = profile.level || 1;
  const par = enduParams(null, lvl, meso, wk, phase);
  // Rotation : circuit A, circuit B, puis HIIT (ou 5×9 pour les sports de combat)
  let kind = ['circ_a', 'circ_b', (sport.ids || [sport.id]).includes('combat') && (profile.duration || 60) >= 45 ? 'cinq9' : 'hiit'][si % 3];
  if (nDays <= 2) kind = ['circ_a', 'circ_b'][si % 2];
  const used = new Set();
  if (kind === 'circ_a' || kind === 'circ_b') {
    const c = CIRCUITS[kind];
    const items = [];
    c.slots.forEach((slot, idx) => {
      const ex = pickExercise(slot, profile, eqSet, used, rot, si, idx, overrides);
      if (!ex) return;
      used.add(ex.id);
      items.push({ ex: ex.id, slot: idx, slotName: slot, sets: par.rounds, reps: null, time: par.work, rest: par.rest, rpe: 8, tempo: 'dynamique', tech: null });
    });
    return {
      kind: 'circuit', tpl: kind, name: c.name, focus: par.rounds + ' tours · ' + par.work + ' s / ' + par.rest + ' s',
      blocks: [{ type: 'circuit', rounds: par.rounds, rest: par.roundRest, items }],
      warmup: warmup('endu', sport, eqSet, 'circ'), cooldown: prevBlocks(sport, 'fin', eqSet), prevStart: prevBlocks(sport, 'début', eqSet)
    };
  }
  if (kind === 'hiit') {
    const pool = ['burpees', 'jump_squat', 'mountain', 'jumping_jack', 'montees_genoux', 'thruster', 'kb_swing', 'fentes_sautees', 'pompes'].filter(id => hasEquip(EXERCISES[id], eqSet) && EXERCISES[id].l <= lvl + 1);
    const pick = [0, 1, 2].map(k => pool[(w + k * 2 + si) % pool.length]);
    const blocks = [...new Set(pick)].map(id => ({ type: 'circuit', rounds: 8, rest: 60, tabata: true, items: [{ ex: id, sets: 8, time: 20, rest: 10, rpe: 9, tempo: 'explosif' }] }));
    return { kind: 'hiit', tpl: 'hiit', name: 'HIIT / Tabata', focus: blocks.length + ' × Tabata (8 × 20 s / 10 s)', blocks,
      warmup: warmup('endu', sport, eqSet, 'circ'), cooldown: prevBlocks(sport, 'fin', eqSet), prevStart: [] };
  }
  // 5 × 9 (cross training combat) : échauffement, puissance, résistance, endurance, relaxation
  const g = id => hasEquip(EXERCISES[id], eqSet) ? id : 'burpees';
  const blocks = [
    { type: 'circuit', part: 'Puissance / explosivité (9 min)', rounds: 4, rest: 60, items: [
      { ex: 'jump_squat', sets: 4, reps: [5, 5], time: null, rest: 30, rpe: 9, tempo: 'explosif', tech: 'Vitesse maximale, 15 s max' },
      { ex: 'pompes', sets: 4, reps: [7, 10], time: null, rest: 45, rpe: 9, tempo: 'explosif', tech: 'Pompes rapides' }] },
    { type: 'circuit', part: 'Résistance (9 min)', rounds: 3, rest: 120, items: [
      { ex: g('burpees'), sets: 3, reps: null, time: 45, rest: 0, rpe: 10, tempo: 'max', tech: 'Intensité maximale 45 s à 1 min' }] },
    { type: 'circuit', part: 'Endurance (9 min)', rounds: 2, rest: 60, items: [
      { ex: 'corde', sets: 2, time: 60, rest: 0, rpe: 7 }, { ex: 'shadow', sets: 2, time: 50, rest: 0, rpe: 7 },
      { ex: 'fentes_pdc', sets: 2, time: 40, rest: 0, rpe: 7 }, { ex: 'pompes', sets: 2, time: 30, rest: 0, rpe: 7 }, { ex: 'planche', sets: 2, time: 20, rest: 0, rpe: 7 }] }
  ];
  return { kind: 'cinq9', tpl: 'cinq9', name: 'Séance 5 × 9', focus: '5 parties de 9 minutes', blocks,
    warmup: ['Échauffement (9 min) : mobilisations articulaires, gainage face et côtés, corde à sauter avec 3 accélérations de 5 s'],
    cooldown: [{ name: 'Relaxation active (9 min)', dose: '', items: [{ ex: null, text: 'Respiration en cohérence cardiaque 3 min' }, { ex: null, text: 'Automassages et étirements légers' }] }], prevStart: [] };
}

/* ---------- Sports multiples ---------- */
function sportIds(profile) {
  let ids = Array.isArray(profile.sports) && profile.sports.length ? profile.sports : [profile.sport];
  ids = ids.filter(id => id && id !== 'aucun' && SPORTS.some(s => s.id === id));
  return ids.length ? ids : ['aucun'];
}
function mergeSports(ids) {
  const list = ids.map(id => SPORTS.find(s => s.id === id)).filter(Boolean);
  if (list.length === 1) return { ...list[0], ids, notes: list[0].note ? [list[0].name + ' : ' + list[0].note] : [] };
  const emphs = new Set(list.map(s => s.emph || 'full'));
  const emph = emphs.size === 1 ? [...emphs][0] : (emphs.has('bas') && !emphs.has('haut') ? 'bas' : emphs.has('haut') && !emphs.has('bas') ? 'haut' : 'full');
  const prev = [...new Set(list.flatMap(s => s.prev || []))];
  return { id: list[0].id, ids, name: list.map(s => s.name).join(' + '), icon: list[0].icon, emph, prev,
    plyo: list.some(s => s.plyo), rot: list.some(s => s.rot), endurance: list.some(s => s.endurance),
    notes: list.filter(s => s.note).map(s => s.name + ' : ' + s.note) };
}

/* ---------- Durée des séances ---------- */
const workSec = it => it.time || 40;
function estSession(s) {
  let t = s.kind === 'cinq9' ? 540 : 420; // échauffement
  t += ((s.prevStart || []).length + (s.cooldown || []).length) * 240;
  (s.blocks || []).forEach(b => {
    if (b.type === 'circuit') { const r = b.rounds || 3; t += r * b.items.reduce((a, it) => a + workSec(it) + (it.rest || 0), 0) + (r - 1) * (b.rest || 0) + 60; }
    else { const n = Math.max(...b.items.map(it => it.sets || 3)); t += n * (b.items.reduce((a, it) => a + workSec(it), 0) + (b.rest || 0)) - (b.rest || 0) + 60 * b.items.length; }
  });
  if (s.finisher) t += 360;
  return Math.round(t / 60);
}
/* Adapte la séance au temps disponible : on retire d'abord l'accessoire, jamais les mouvements principaux ni les zones prioritaires */
function fitSession(s, budget, goal) {
  const over = () => estSession(s) > budget + 2;
  const singles = () => s.blocks.filter(b => b.type !== 'circuit');
  const acc = it => !it.main && !it.prio;
  if (s.kind === 'circuit') {
    const b = s.blocks[0];
    while (over() && b.rounds > 2) { b.rounds--; b.items.forEach(it => { it.sets = b.rounds; }); }
    while (estSession(s) + 6 <= budget && b.rounds < 6) { b.rounds++; b.items.forEach(it => { it.sets = b.rounds; }); }
    s.focus = b.rounds + ' tours · ' + s.focus.split(' · ').slice(1).join(' · ');
    return s;
  }
  if (s.kind === 'hiit') {
    while (over() && s.blocks.length > 1) s.blocks.pop();
    s.focus = s.blocks.length + ' × Tabata (8 × 20 s / 10 s)';
    return s;
  }
  if (s.kind !== 'strength') return s;
  if (over() && s.finisher) s.finisher = null;
  if (over() && s.prevStart.length + s.cooldown.length > 1) { while (over() && s.cooldown.length && s.prevStart.length + s.cooldown.length > 1) s.cooldown.pop(); while (over() && s.prevStart.length > 1) s.prevStart.pop(); }
  // repos plus courts sur les accessoires
  if (over()) singles().forEach(b => { if (b.items.every(acc) && b.rest > 90) b.rest = 90; });
  // une série de moins sur les accessoires, en partant de la fin
  for (let pass = 0; pass < 2 && over(); pass++) for (let k = s.blocks.length - 1; k >= 0 && over(); k--) { const b = s.blocks[k]; if (b.type === 'circuit') continue; b.items.forEach(it => { if (acc(it) && it.sets > 2) it.sets--; }); }
  // retirer des accessoires (minimum 3 exercices)
  const count = () => s.blocks.reduce((a, b) => a + b.items.length, 0);
  for (let k = s.blocks.length - 1; k >= 1 && over() && count() > 3; k--) { if (s.blocks[k].items.every(acc)) s.blocks.splice(k, 1); }
  // dernier recours : moins de séries sur les mouvements principaux, puis repos raccourcis
  while (over() && s.blocks.some(b => b.items.some(it => it.main && it.sets > 3))) s.blocks.forEach(b => b.items.forEach(it => { if (it.main && it.sets > 3) it.sets--; }));
  if (over()) singles().forEach(b => { if (b.rest > 150) b.rest = 150; });
  for (let k = s.blocks.length - 1; k >= 1 && over() && count() > 3; k--) { if (!s.blocks[k].items.some(it => it.main)) s.blocks.splice(k, 1); }
  // du temps en plus : +1 série sur les accessoires (max 4)
  if (budget >= 75) for (const b of singles()) { if (estSession(s) + 4 > budget) break; b.items.forEach(it => { if (acc(it) && it.sets < 4) it.sets++; }); }
  return s;
}

/* ---------- Calculs ---------- */
function e1rm(w, r, rpe) {
  if (!w || !r) return 0;
  const rir = rpe ? Math.max(0, 10 - rpe) : 0;
  return w * (1 + (r + rir) / 30);
}
function bestE1RM(logs, exId) {
  let best = 0;
  logs.forEach(l => l.exercises.forEach(e => { if (e.ex === exId) e.sets.forEach(s => { if (s.done) best = Math.max(best, e1rm(+s.w, +s.r, +s.rpe || null)); }); }));
  return best;
}
function lastPerf(logs, exId) {
  for (let i = logs.length - 1; i >= 0; i--) {
    const e = logs[i].exercises.find(x => x.ex === exId);
    if (e) { const done = e.sets.filter(s => s.done); if (done.length) return { date: logs[i].date, sets: done }; }
  }
  return null;
}
/* Charge conseillée : à partir du 1RM estimé (Epley + RIR) ou du % si 1RM connu (tableau RPE de Helms) */
/* 1RM estimé récent : meilleure série de la dernière séance où l'exercice a été fait */
function recentE1RM(logs, exId) {
  for (let i = logs.length - 1; i >= 0; i--) {
    const e = logs[i].exercises.find(x => x.ex === exId);
    if (e) { const v = Math.max(0, ...e.sets.filter(s => s.done).map(s => e1rm(+s.w, +s.r, +s.rpe || null))); if (v > 0) return { v, verdict: e.verdict || null }; }
  }
  return null;
}
/* Charge conseillée : 1RM saisi, sinon 1RM estimé sur la DERNIÈRE séance (autorégulation),
   corrigé selon le verdict : trop facile +2,5 %, trop dur −5 % (tableau RPE de Helms pour le passage reps/RPE → charge) */
function suggestLoad(item, logs, profile) {
  const ex = EXERCISES[item.ex];
  if (!ex || ex.tm || !ex.eq.length) return null;
  const fixed = profile.oneRM && +profile.oneRM[item.ex];
  const rec = recentE1RM(logs, item.ex);
  let base = fixed || (rec && rec.v) || 0;
  if (!base) return null;
  const reps = item.reps ? item.reps[1] : 10;
  const rpe = item.rpe || 8;
  let w = item.pct && fixed ? base * item.pct : base / (1 + (reps + (10 - rpe)) / 30);
  if (rec && rec.verdict === 'easy') w *= 1.025;
  if (rec && rec.verdict === 'hard') w *= 0.95;
  const step = ex.eq.some(e => e.includes('halteres') || e.includes('kb')) ? 1 : 2.5;
  w = round(w, step);
  return w > 0 ? w : null;
}
/* Verdict d'un exercice : comparaison réalisé / objectif (double progression + RPE) */
function evalExercise(target, sets) {
  if (!target || !target.reps || target.time) return null;
  const done = sets.filter(s => s.done && +s.r > 0);
  if (!done.length) return null;
  const [lo, hi] = target.reps, tr = target.rpe || 8;
  const rp = done.map(s => +s.rpe).filter(x => x > 0);
  const rpe = rp.length ? rp.reduce((a, b) => a + b, 0) / rp.length : null;
  const under = done.filter(s => +s.r < lo).length >= Math.ceil(done.length / 2);
  const top = done.every(s => +s.r >= hi);
  if (under || (rpe !== null && rpe >= tr + 1.5)) return 'hard';
  if ((top && (rpe === null || rpe <= tr)) || (rpe !== null && rpe <= tr - 1.5)) return 'easy';
  return 'ok';
}
function musclesVolume(sessionsOrLogs, fromLogs) {
  const v = {};
  Object.keys(MUSCLES).forEach(m => { v[m] = 0; });
  sessionsOrLogs.forEach(s => {
    if (fromLogs) s.exercises.forEach(e => { const ex = EXERCISES[e.ex]; if (!ex) return; const n = e.sets.filter(x => x.done).length; v[ex.m] += n; ex.s.forEach(m => { v[m] += n * 0.5; }); });
    else s.blocks.forEach(b => b.items.forEach(it => { const ex = EXERCISES[it.ex]; if (!ex) return; v[ex.m] += it.sets || 0; ex.s.forEach(m => { v[m] += (it.sets || 0) * 0.5; }); }));
  });
  return v;
}
function tonnage(log) {
  let t = 0;
  log.exercises.forEach(e => e.sets.forEach(s => { if (s.done) t += (+s.w || 0) * (+s.r || 0); }));
  return t;
}

if (typeof module !== 'undefined') module.exports = { generatePlan, suggestLoad, evalExercise, e1rm, musclesVolume, equipSet, hasEquip };
