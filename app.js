/* FORGE — application */
'use strict';
{
/* ================= utilitaires ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => isoDate(new Date());
const fmtKg = n => (Math.round(n * 10) / 10).toLocaleString('fr-FR');
const fmtT = n => n >= 1000 ? (n / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' t' : Math.round(n) + ' kg';
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const restTxt = s => !s ? 'sans repos' : s < 60 ? s + ' s' : (s % 60 ? Math.floor(s / 60) + ' min ' + (s % 60) : s / 60 + ' min');
const dateFr = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d + (String(d).length === 10 ? 'T12:00' : '')).toLocaleDateString('fr-FR', o);
const repsTxt = it => it.time ? it.time + ' s' : it.reps ? (it.reps[0] === it.reps[1] ? it.reps[0] : it.reps[0] + '-' + it.reps[1]) : 'max';
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
let actx = null;
function beep(f = 880, d = 0.15, n = 1) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) {
      const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.connect(g); g.connect(actx.destination);
      const t = actx.currentTime + i * (d + 0.08); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.start(t); o.stop(t + d);
    }
  } catch (e) { /* son indisponible */ }
  try { navigator.vibrate && navigator.vibrate(n > 1 ? [200, 100, 200] : 150); } catch (e) { }
}

/* ================= appareil : écran allumé, installation, stockage durable ================= */
let wl = null, installEvt = null;
async function keepAwake(on) {
  try {
    if (on && !wl && 'wakeLock' in navigator) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
    else if (!on && wl) { const w = wl; wl = null; await w.release(); }
  } catch (e) { wl = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.getElementById('wo')) keepAwake(true); });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (view === 'profil' || !S.profile) render(); });
window.addEventListener('appinstalled', () => { installEvt = null; ui.installed = true; toast('Forge est installée sur ton appareil'); if (!S.profile) render(); });
const isInstalled = () => (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) || navigator.standalone === true;
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }

/* ================= état et stockage ================= */
const KEY = 'forge.v1';
const blank = () => ({ periods: [], lastBackup: 0, logsAtBackup: 0, v: 1, updated: 0, profile: null, overrides: {}, routines: [], logs: [], active: null, settings: { sound: true }, skipped: [], tune: null, deloadAt: [], suggestDeload: null });
let S = blank();
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) { }
let view = 'accueil', ui = { lib: { m: null, q: '', mine: true }, planWeek: null, prog: { ex: null }, ob: null };
let saveT = null;
function save(remote = true) {
  S.updated = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  if (remote) { clearTimeout(saveT); saveT = setTimeout(syncState, 1500); }
}

/* ---- synchronisation avec le compte Claude (db privée par personne) ---- */
const sync = { db: null, uid: null, status: 'local', busy: false, again: false };
async function initSync() {
  try {
    if (!window.claude || !window.claude.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    sync.db = db; sync.uid = id;
    const stRef = db.doc('data/users/' + id + '/state');
    const timer = setTimeout(() => { sync.status = 'offline'; }, 10000);
    const snap = await stRef.get();
    const logsSnap = await stRef.collection('logs').limit(1000).get();
    clearTimeout(timer);
    const remoteLogs = logsSnap.docs.map(d => d.data()).filter(Boolean);
    const known = new Set(S.logs.map(l => l.id));
    let changed = false;
    remoteLogs.forEach(l => { if (!known.has(l.id)) { S.logs.push(JSON.parse(JSON.stringify(l))); changed = true; } });
    S.logs.sort((a, b) => (a.start || 0) - (b.start || 0));
    if (snap.exists) {
      const r = snap.data();
      if ((r.updated || 0) > (S.updated || 0)) {
        ['profile', 'overrides', 'routines', 'settings', 'skipped', 'tune', 'deloadAt', 'suggestDeload', 'periods'].forEach(k => { if (r[k] !== undefined) S[k] = JSON.parse(JSON.stringify(r[k])); });
        changed = true;
      }
    }
    // envoie les séances locales absentes du compte
    const remoteIds = new Set(remoteLogs.map(l => l.id));
    for (const l of S.logs) if (!remoteIds.has(l.id)) { try { await stRef.collection('logs').doc(l.id).set(l); } catch (e) { } }
    sync.status = 'cloud';
    if (changed) { save(false); render(); }
    syncState();
  } catch (e) { sync.status = 'local'; }
}
async function syncState() {
  if (!sync.db) return;
  if (sync.busy) { sync.again = true; return; }
  sync.busy = true;
  try {
    await sync.db.doc('data/users/' + sync.uid + '/state').set({ updated: S.updated, profile: S.profile, overrides: S.overrides, routines: S.routines, settings: S.settings, skipped: S.skipped || [], tune: S.tune || null, deloadAt: S.deloadAt || [], suggestDeload: S.suggestDeload ?? null, periods: S.periods || [] });
    sync.status = 'cloud';
  } catch (e) { sync.status = e && e.code === 'quota_exceeded' ? 'full' : 'local'; }
  sync.busy = false;
  if (sync.again) { sync.again = false; syncState(); }
}
async function syncLog(log, del) {
  if (!sync.db) return;
  try { const ref = sync.db.doc('data/users/' + sync.uid + '/state').collection('logs').doc(log.id); del ? await ref.delete() : await ref.set(log); } catch (e) { }
}

/* ================= plan ================= */
let _plan = null, _pk = '';
function plan() {
  if (!S.profile) return null;
  const opts = { deloadAt: S.deloadAt || [], tune: S.tune || null };
  const k = JSON.stringify([S.profile, S.overrides, opts]);
  if (k !== _pk) { _plan = generatePlan(S.profile, S.overrides, opts); _pk = k; _sched = null; }
  return _plan;
}
const doneKeys = () => new Set(S.logs.filter(l => l.planKey).map(l => l.planKey));

/* ---------- Reprogrammation : le plan suit ce que tu as réellement fait ----------
   Les séances se font dans l'ordre. Une séance non faite dont la date est passée glisse
   au prochain jour disponible (jamais deux séances le même jour) ; les suivantes suivent. */
let _sched = null, _schedK = '';
const nextDay = d => isoDate(addDays(d + 'T12:00', 1));
function schedule() {
  const p = plan(); if (!p) return null;
  const k = _pk + '|' + S.logs.length + '|' + S.logs.map(l => l.planKey || '').join(',') + '|' + (S.skipped || []).join(',') + '|' + today();
  if (_sched && k === _schedK) return _sched;
  const doneAt = {};
  S.logs.forEach(l => { if (l.planKey && !doneAt[l.planKey]) doneAt[l.planKey] = l.date; });
  const skipped = new Set(S.skipped || []);
  const days = new Set(S.profile.days || []);
  const t = today();
  const map = {}, status = {};
  let prev = null, next = null, missed = 0;
  p.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => {
    if (doneAt[s.key]) { map[s.key] = doneAt[s.key]; status[s.key] = 'done'; if (!prev || doneAt[s.key] > prev) prev = doneAt[s.key]; return; }
    if (skipped.has(s.key)) { map[s.key] = s.date; status[s.key] = 'skipped'; return; }
    let lower = t; if (prev && nextDay(prev) > lower) lower = nextDay(prev);
    let d = s.date;
    if (d < lower) {
      if (s.date < t) missed++;
      d = lower; let guard = 0;
      while (!days.has((new Date(d + 'T12:00').getDay() + 6) % 7) && guard++ < 8) d = nextDay(d);
    }
    map[s.key] = d; status[s.key] = d !== s.date ? 'moved' : 'todo'; prev = d;
    if (!next) next = { w: wi, i: si, s, week: w, date: d };
  }));
  const shift = next ? Math.round((new Date(next.date + 'T12:00') - new Date(next.s.date + 'T12:00')) / 864e5) : 0;
  const all = Object.values(map).sort();
  _sched = { map, status, next, missed, shift, end: all[all.length - 1] };
  _schedK = k;
  return _sched;
}
const sDate = s => (schedule().map[s.key]) || s.date;
/* Semaine du plan en cours = celle de la prochaine séance à faire */
function curWeek() {
  const p = plan(); if (!p) return 0;
  const sc = schedule();
  if (sc.next) return sc.next.w;
  return p.weeks.length;
}
function nextSession() { const sc = schedule(); return sc && sc.next ? { w: sc.next.w, i: sc.next.i, s: sc.next.s, week: sc.next.week, date: sc.next.date } : null; }
function skipMissed() {
  const p = plan(), sc = schedule(), t = today();
  S.skipped = S.skipped || [];
  p.weeks.forEach(w => w.sessions.forEach(s => { if (sc.status[s.key] !== 'done' && !S.skipped.includes(s.key) && s.date < t) S.skipped.push(s.key); }));
  save(); _sched = null;
}

/* ---------- Ajustement du plan selon tes séances ----------
   2 séances de suite « trop dures » → −1 série par exercice jusqu'à la fin du bloc + semaine allégée proposée.
   3 séances de suite « trop faciles » → +1 série (dans la limite de +20 % de volume) jusqu'à la fin du bloc. */
function logFeel(l) {
  if (l.feel === 'dur') return 'hard';
  if (l.feel === 'facile') return 'easy';
  const v = l.exercises.map(e => e.verdict).filter(Boolean);
  if (!v.length) return l.feel === 'ok' ? 'ok' : null;
  const h = v.filter(x => x === 'hard').length / v.length, e = v.filter(x => x === 'easy').length / v.length;
  return h >= 0.5 ? 'hard' : e >= 0.6 ? 'easy' : 'ok';
}
function retune() {
  const p = plan(); if (!p) return null;
  const cw = curWeek(); const meso = Math.floor(Math.min(cw, p.weeks.length - 1) / 4);
  if (S.tune && S.tune.meso !== meso) S.tune = null; // nouveau bloc : on repart du plan d'origine
  const recent = S.logs.filter(l => l.planKey).slice(-3).map(logFeel);
  const last2 = recent.slice(-2), last3 = recent.slice(-3);
  let msg = null;
  if (last2.length === 2 && last2.every(x => x === 'hard')) {
    if (!S.tune || S.tune.vol >= 0) { S.tune = { meso, vol: -1, from: cw, why: 'fatigue' }; msg = 'Plan ajusté : −1 série par exercice jusqu’à la fin du bloc.'; }
    S.suggestDeload = cw;
  } else if (last3.length === 3 && last3.every(x => x === 'easy') && S.profile.level >= 2) {
    if (!S.tune || S.tune.vol <= 0) { S.tune = { meso, vol: 1, from: cw, why: 'facile' }; msg = 'Plan ajusté : +1 série par exercice jusqu’à la fin du bloc.'; }
  }
  save();
  return msg;
}
const PHASE = { charge: ['Charge', ''], deload: ['Semaine allégée', 'warn'], affutage: ['Affûtage', 'vio'], competition: ['Compétition', 'red'], test: ['Semaine test', 'acc'] };
const MESO_TXT = {
  hyper: ['Volume modéré, RPE 7 → 9 sur 3 semaines, apprentissage des mouvements.', '+1 série et +2 à 5 répétitions par exercice, supersets biceps / triceps.', 'Nouveaux exercices (rotation), retour à des charges plus lourdes.', 'Techniques d’intensification : dégressives, séries à l’échec.'],
  force: ['Charges de 70-85 %, technique et vitesse.', '+2,5 % par semaine, séances lourde / moyenne / vitesse.', 'Intensités hautes, volume réduit.', 'Pic de force puis semaine test (3RM).'],
  resist: ['Supersets 12-15 répétitions, 90 s de repos.', 'Répétitions 15-20, repos 75 s.', 'Repos 60 s, densité augmentée.', 'Repos 45 s, finishers.'],
  endu: ['Circuits 30 s d’effort, 15 s de récupération.', 'Effort +5 s par semaine.', '+1 tour par circuit.', 'Durée d’effort maximale.']
};

/* ================= rendu principal ================= */
const NAV = [['accueil', 'home', 'Accueil'], ['plan', 'plan', 'Mon plan'], ['exercices', 'library', 'Exercices'], ['seances', 'routines', 'Séances'], ['progres', 'progress', 'Progrès'], ['profil', 'user', 'Profil']];
function renderNav() {
  $('#nav').innerHTML = `<div class="brand">FORGE<i></i></div>` + NAV.map(([v, i, l]) => `<a href="#${v}" class="${view === v ? 'on' : ''}" data-act="go" data-v="${v}">${ic(i)}<span>${l}</span></a>`).join('') + '<div class="sp"></div>';
}
const welcomed = () => { try { return localStorage.getItem('forge-welcome') === '1'; } catch (e) { return true; } };
function viewWelcome() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const steps = ios
    ? ['Ouvre cette page dans <b>Safari</b>', 'Touche le bouton <b>Partager</b> (carré avec une flèche)', 'Choisis <b>« Sur l\u2019écran d\u2019accueil »</b>, puis <b>Ajouter</b>']
    : ['Ouvre cette page dans <b>Chrome</b>', 'Touche le menu <b>⋮</b> en haut à droite', 'Choisis <b>« Installer l\u2019application »</b> ou <b>« Ajouter à l\u2019écran d\u2019accueil »</b>'];
  return `<div class="ob welcome"><div class="brand" style="margin:0;flex-direction:row;gap:10px;font-size:34px">FORGE</div>
    <h1 class="h1" style="margin-top:26px">Bienvenue !</h1>
    <p class="mute" style="margin:8px 0 0;max-width:640px">Ton programme de musculation sur plusieurs mois, adapté à ton objectif, ton sport, ton matériel et ton temps. Comment veux-tu utiliser Forge ?</p>
    ${ui.installed ? `<div class="card" style="margin-top:22px;border-color:var(--ok)"><div class="row">${ic('check')}<div><b>Forge est installée</b><div class="mute small">Ouvre-la depuis l\u2019icône sur ton écran d\u2019accueil, ou continue ici.</div></div></div></div>` : ''}
    <div class="tiles" style="margin-top:22px">
      ${tile('welcome-install', '', false, ic('down'), 'Installer l\u2019application', 'Icône sur l\u2019écran d\u2019accueil, plein écran, fonctionne sans Internet. Recommandé.')}
      ${tile('welcome-web', '', false, ic('device'), 'Continuer sur le site web', 'Utiliser Forge directement dans le navigateur. Tu pourras l\u2019installer plus tard depuis ton profil.')}
    </div>
    ${ui.installHelp ? `<div class="card" style="margin-top:18px"><h3 class="h3">${ic('info')} Installer Forge ${ios ? 'sur iPhone / iPad' : 'sur Android'}</h3><ol class="cues" style="margin-top:10px">${steps.map(x => `<li>${x}</li>`).join('')}</ol><p class="mute small" style="margin-top:10px">Ensuite, ouvre Forge depuis la nouvelle icône pour répondre au questionnaire.</p></div>` : ''}
  </div>`;
}
function render() {
  if (!S.profile && !ui.ob && !welcomed() && !isInstalled()) { $('#nav').style.display = 'none'; $('#app').style.gridTemplateColumns = '1fr'; $('#main').innerHTML = viewWelcome(); $('#main').style.maxWidth = 'none'; $('#main').style.padding = '0'; return; }
  if (!S.profile || ui.ob) { $('#nav').style.display = 'none'; $('#app').style.gridTemplateColumns = '1fr'; $('#main').innerHTML = viewOnboarding(); $('#main').style.maxWidth = 'none'; $('#main').style.padding = '0'; afterRender(); return; }
  $('#nav').style.display = ''; $('#app').style.gridTemplateColumns = ''; $('#main').style.maxWidth = ''; $('#main').style.padding = '';
  renderNav();
  const V = { accueil: viewHome, plan: viewPlan, exercices: viewLibrary, seances: viewRoutines, progres: viewProgress, profil: viewProfile }[view] || viewHome;
  $('#main').innerHTML = V();
  afterRender();
  if (S.active && !$('#wo')) { /* séance réduite : bannière sur l'accueil */ }
}
function afterRender() {
  $$('[data-anim]').forEach(el => { const ex = EXERCISES[el.dataset.anim]; if (ex && !el.dataset.on) { el.dataset.on = 1; mountAnim(el, ex); } });
  $$('[data-chart]').forEach(drawChart);
}


/* ================= silhouette (zones prioritaires) ================= */
function bodyMap(sel, act) {
  const z = (k, el) => el.replace('<X', `<g class="bz ${sel.includes(k) ? 'on' : ''}" data-act="${act}" data-v="${k}" role="button" aria-label="${ZONES[k].name}" aria-pressed="${sel.includes(k)}"><X`).replace(/\/>$/, '/></g>');
  const P = (k, d) => `<g class="bz ${sel.includes(k) ? 'on' : ''}" data-act="${act}" data-v="${k}" role="button" aria-label="${ZONES[k].name}" aria-pressed="${sel.includes(k)}">${d}</g>`;
  const N = d => `<g class="bn">${d}</g>`;
  const front = (cx) => [
    N(`<circle cx="${cx}" cy="34" r="19"/><rect x="${cx - 8}" y="50" width="16" height="16" rx="4"/>`),
    P('epaules', `<ellipse cx="${cx - 40}" cy="86" rx="15" ry="14"/><ellipse cx="${cx + 40}" cy="86" rx="15" ry="14"/>`),
    P('pecs', `<path d="M${cx - 2} 74 Q${cx - 26} 70 ${cx - 30} 84 L${cx - 28} 112 Q${cx - 14} 120 ${cx - 2} 114 Z"/><path d="M${cx + 2} 74 Q${cx + 26} 70 ${cx + 30} 84 L${cx + 28} 112 Q${cx + 14} 120 ${cx + 2} 114 Z"/>`),
    P('abdos', `<path d="M${cx - 22} 120 Q${cx} 126 ${cx + 22} 120 L${cx + 24} 182 Q${cx} 192 ${cx - 24} 182 Z"/><path d="M${cx - 30} 118 L${cx - 25} 118 L${cx - 27} 178 L${cx - 32} 166 Z"/><path d="M${cx + 30} 118 L${cx + 25} 118 L${cx + 27} 178 L${cx + 32} 166 Z"/>`),
    P('bras', `<rect x="${cx - 60}" y="98" width="17" height="54" rx="8" transform="rotate(8 ${cx - 52} 125)"/><rect x="${cx + 43}" y="98" width="17" height="54" rx="8" transform="rotate(-8 ${cx + 52} 125)"/>`),
    N(`<rect x="${cx - 68}" y="154" width="14" height="52" rx="7" transform="rotate(8 ${cx - 61} 180)"/><rect x="${cx + 54}" y="154" width="14" height="52" rx="7" transform="rotate(-8 ${cx + 61} 180)"/><path d="M${cx - 26} 190 Q${cx} 200 ${cx + 26} 190 L${cx + 30} 214 L${cx - 30} 214 Z"/>`),
    P('quadriceps', `<path d="M${cx - 30} 216 L${cx - 3} 216 L${cx - 6} 300 Q${cx - 18} 306 ${cx - 26} 300 Z"/><path d="M${cx + 30} 216 L${cx + 3} 216 L${cx + 6} 300 Q${cx + 18} 306 ${cx + 26} 300 Z"/>`),
    N(`<rect x="${cx - 25}" y="306" width="17" height="80" rx="8"/><rect x="${cx + 8}" y="306" width="17" height="80" rx="8"/><ellipse cx="${cx - 18}" cy="392" rx="12" ry="5"/><ellipse cx="${cx + 18}" cy="392" rx="12" ry="5"/>`)
  ].join('');
  const back = (cx) => [
    N(`<circle cx="${cx}" cy="34" r="19"/><rect x="${cx - 8}" y="50" width="16" height="16" rx="4"/>`),
    P('epaules', `<ellipse cx="${cx - 40}" cy="86" rx="15" ry="14"/><ellipse cx="${cx + 40}" cy="86" rx="15" ry="14"/>`),
    P('dos', `<path d="M${cx} 66 L${cx - 26} 76 Q${cx - 36} 110 ${cx - 24} 160 L${cx} 176 L${cx + 24} 160 Q${cx + 36} 110 ${cx + 26} 76 Z"/><path d="M${cx - 22} 164 L${cx} 180 L${cx + 22} 164 L${cx + 24} 190 L${cx - 24} 190 Z"/>`),
    P('bras', `<rect x="${cx - 60}" y="98" width="17" height="54" rx="8" transform="rotate(8 ${cx - 52} 125)"/><rect x="${cx + 43}" y="98" width="17" height="54" rx="8" transform="rotate(-8 ${cx + 52} 125)"/>`),
    N(`<rect x="${cx - 68}" y="154" width="14" height="52" rx="7" transform="rotate(8 ${cx - 61} 180)"/><rect x="${cx + 54}" y="154" width="14" height="52" rx="7" transform="rotate(-8 ${cx + 61} 180)"/>`),
    P('fessiers', `<ellipse cx="${cx - 15}" cy="210" rx="16" ry="19"/><ellipse cx="${cx + 15}" cy="210" rx="16" ry="19"/>`),
    P('ischios', `<path d="M${cx - 30} 232 L${cx - 3} 232 L${cx - 6} 300 Q${cx - 18} 306 ${cx - 26} 300 Z"/><path d="M${cx + 30} 232 L${cx + 3} 232 L${cx + 6} 300 Q${cx + 18} 306 ${cx + 26} 300 Z"/>`),
    P('mollets', `<ellipse cx="${cx - 17}" cy="334" rx="10" ry="24"/><ellipse cx="${cx + 17}" cy="334" rx="10" ry="24"/>`),
    N(`<rect x="${cx - 23}" y="358" width="12" height="30" rx="6"/><rect x="${cx + 11}" y="358" width="12" height="30" rx="6"/><ellipse cx="${cx - 18}" cy="392" rx="12" ry="5"/><ellipse cx="${cx + 18}" cy="392" rx="12" ry="5"/>`)
  ].join('');
  return `<svg viewBox="0 0 440 420" role="group" aria-label="Silhouette : touche les zones à travailler en priorité">${front(110)}${back(330)}
    <text x="110" y="414" text-anchor="middle" class="bl">Face</text><text x="330" y="414" text-anchor="middle" class="bl">Dos</text></svg>`;
}

/* ================= cycle menstruel ================= */
const CYCLE_TXT = { naturel: 'Cycle naturel suivi', contra: 'Contraception hormonale · check-in de forme', irreg: 'Cycle irrégulier · check-in de forme', meno: 'Ménopause · check-in de forme', off: 'Non suivi' };
const dDiff = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const cyc = () => S.profile && S.profile.sex === 'f' && S.profile.cycle && S.profile.cycle.mode ? S.profile.cycle : null;
const checkinOn = () => { const c = cyc(); return !!c && c.mode !== 'off'; };
function cycleLen() {
  const p = (S.periods || []).slice().sort(), iv = [];
  for (let i = 1; i < p.length; i++) { const d = dDiff(p[i - 1], p[i]); if (d >= 21 && d <= 45) iv.push(d); }
  return iv.length ? Math.round(iv.reduce((a, b) => a + b, 0) / iv.length) : (+(cyc() || {}).len || 28);
}
function cyclePhase(day, len) {
  const ov = len - 14;
  if (day <= 5) return { k: 'regles', n: 'Règles', c: '#e5484d' };
  if (day < ov - 1) return { k: 'foll', n: 'Phase folliculaire', c: '#22c3a6' };
  if (day <= ov + 1) return { k: 'ovu', n: 'Ovulation (estimée)', c: '#f5a524' };
  if (day > len - 5) return { k: 'pre', n: 'Prémenstruelle', c: '#a46bff' };
  return { k: 'lut', n: 'Phase lutéale', c: '#3d8bff' };
}
function cycleInfo(date) {
  const c = cyc(); if (!c || c.mode !== 'naturel') return null;
  const ps = (S.periods || []).filter(x => x <= date).sort(); if (!ps.length) return null;
  const last = ps[ps.length - 1], len = cycleLen(), diff = dDiff(last, date);
  const day = (diff % len) + 1;
  return { day, len, phase: cyclePhase(day, len), predicted: diff >= len, late: diff >= len + 5 ? diff - len + 1 : 0, last };
}
function cycleBin(day, len) { if (day <= 2) return 'J1-J2'; if (day <= 5) return 'J3-J5'; if (day < len - 15) return 'phase folliculaire'; if (day <= len - 5) return 'phase lutéale'; return 'jours prémenstruels'; }
/* Tendances personnelles : après 2 cycles, jours où les séances sont souvent difficiles */
function tendencies() {
  const c = cyc(); if (!c || c.mode !== 'naturel' || (S.periods || []).length < 2) return [];
  const len = cycleLen(), g = {};
  S.logs.forEach(l => { if (typeof l.cday !== 'number') return; const b = cycleBin(l.cday, len); g[b] = g[b] || [0, 0]; g[b][0]++; if ((l.checkin && l.checkin !== 'forme') || logFeel(l) === 'hard') g[b][1]++; });
  return Object.entries(g).filter(([, v]) => v[0] >= 3 && v[1] / v[0] >= 0.6).map(([b]) => b);
}
function cycleCard() {
  const c = cyc(); if (!c) return '';
  if (c.mode !== 'naturel') return '';
  const info = cycleInfo(today());
  const tend = tendencies();
  if (!info) return `<div class="sec card row wrap between"><div><b>Suivi du cycle</b><div class="mute small">Indique le premier jour de tes prochaines règles pour activer le suivi.</div></div><button class="btn sm" data-act="period-start">Mes règles ont commencé</button></div>`;
  const len = info.len, segs = [];
  for (let dd = 1; dd <= len; dd++) segs.push(`<i style="background:${cyclePhase(dd, len).c};opacity:${dd === info.day ? 1 : 0.35}"></i>`);
  return `<div class="sec card"><div class="row between wrap"><div><div class="mute small">Cycle${info.predicted ? ' (prévision)' : ''} · ${len} jours</div><div class="h2"><span style="color:${info.phase.c}">J${info.day}</span> · ${info.phase.n}</div></div>
      <div class="row wrap"><input type="date" class="inp" style="width:auto;min-height:40px" id="periodDate" max="${today()}" value="${today()}" aria-label="Date des règles"><button class="btn sm" data-act="period-start">${ic('calendar')} Mes règles ont commencé</button></div></div>
    <div class="cybar" aria-hidden="true">${segs.join('')}</div>
    <p class="mute small" style="margin:8px 0 0">${info.late ? `Règles en retard de ${info.late} jour${info.late > 1 ? 's' : ''} selon la prévision : indique la date dès qu’elles arrivent. ` : ''}Avant chaque séance, un check-in d’un geste adapte la séance à ta forme du jour.</p>
    ${tend.length ? `<div class="note" style="border-left:4px solid var(--warn)"><b>Ta tendance :</b> tes séances sont souvent difficiles ${tend.map(t => (t.startsWith('J') ? 'à ' : 'en ') + t).join(' et ')}. La version légère te sera proposée en premier ces jours-là.</div>` : (S.periods || []).length < 2 ? '<p class="dim tiny" style="margin-top:6px">Après 2 cycles, Forge te montrera tes propres tendances.</p>' : ''}</div>`;
}
/* Version légère : −1 série, RPE −1, mouvements lourds sur la colonne remplacés, pas de finisher */
function lightSession(s) {
  const L = JSON.parse(JSON.stringify(s)); const eqs = equipSet(S.profile);
  L.finisher = null;
  L.blocks.forEach(b => {
    if (b.type === 'circuit' && !b.tabata) b.rounds = Math.max(2, (b.rounds || 3) - 1);
    b.items.forEach(it => {
      it.sets = b.type === 'circuit' ? (b.rounds || it.sets) : Math.max(1, (it.sets || 3) - 1);
      if (it.rpe) it.rpe = Math.max(5, it.rpe - 1);
      if (it.pct) it.pct = Math.max(0.5, it.pct - 0.1);
      const alt = (LIGHT_SWAP[it.ex] || []).find(id => EXERCISES[id] && hasEquip(EXERCISES[id], eqs));
      if (alt) { it.ex = alt; it.tech = 'Remplacé pour la version légère'; }
    });
  });
  return L;
}
function checkinSheet(w, i) {
  const info = cycleInfo(today()), tend = tendencies();
  const tToday = info ? tend.includes(cycleBin(info.day, info.len)) : false;
  openSheet(`<div class="shd"><div class="grow"><div class="mute small">${info ? 'J' + info.day + ' · ' + info.phase.n : 'Check-in'}</div><h2 class="h1">Comment te sens-tu aujourd’hui ?</h2></div><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div>
    ${tToday ? `<div class="note" style="border-left:4px solid var(--warn)">D’après tes cycles précédents, cette période est souvent difficile pour toi.</div>` : ''}
    <div class="tiles">${[['forme', 'bolt', 'En forme', 'Séance normale'], ['fatigue', 'timer', 'Fatiguée', 'Énergie basse, mal dormi'], ['douleur', 'heart', 'Douleurs ou règles difficiles', 'Crampes, maux de dos, ventre']].map(([k, ico, t, st]) => `<button class="tile" data-act="ci" data-v="${k}" data-w="${w}" data-i="${i}"><span class="ti">${ic(ico)}</span><b>${t}</b><span>${st}</span></button>`).join('')}</div>`);
}
function lightChoiceSheet(w, i, ci) {
  const s = plan().weeks[w].sessions[i], L = lightSession(s);
  const swaps = []; s.blocks.forEach((b, bi) => b.items.forEach((it, ii) => { const n = L.blocks[bi].items[ii]; if (n.ex !== it.ex) swaps.push(EXERCISES[it.ex].n + ' → ' + EXERCISES[n.ex].n); }));
  openSheet(`<div class="shd"><div class="grow"><h2 class="h1">On adapte la séance ?</h2></div><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div>
    <div class="tiles"><button class="tile on" data-act="ci-go" data-v="light" data-c="${ci}" data-w="${w}" data-i="${i}"><span class="ti">${ic('heart')}</span><b>Version légère (recommandée)</b><span>1 série de moins par exercice, RPE −1, pas de finisher${swaps.length ? '<br>' + swaps.map(esc).join('<br>') : ''}</span></button>
    <button class="tile" data-act="ci-go" data-v="normal" data-c="${ci}" data-w="${w}" data-i="${i}"><span class="ti">${ic('bolt')}</span><b>Séance normale</b><span>Je garde le plan prévu</span></button></div>
    <p class="dim tiny" style="margin-top:10px">S’entraîner pendant les règles n’est pas déconseillé : écoute tes sensations. La séance reste comptée dans ton plan.</p>`);
}
function startPlanSession(w, i, ci, light) {
  const p = plan(), s0 = p.weeks[w].sessions[i], s = light ? lightSession(s0) : s0;
  const wo = woFromSession(s, s0.key);
  const info = cycleInfo(today());
  wo.checkin = ci || null; wo.light = !!light; wo.cday = info ? info.day : null;
  if (light) wo.name += ' · version légère';
  closeSheet(); startWorkout(wo);
}

/* ================= questionnaire ================= */
const sportsTxt = p => sportIds(p).map(id => SPORTS.find(x => x.id === id).name).join(' + ');
const durTxt = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) : '') : m + ' min';
const obSteps = d => ['goal', 'sex', ...(d.sex === 'f' ? ['cycle'] : []), 'level', 'sport', 'comp', 'eq', 'zones', 'days', 'duration', 'weeks', 'recap'];
function obDraft() {
  if (!ui.ob) ui.ob = { step: 0, d: S.profile ? JSON.parse(JSON.stringify(S.profile)) : { goal: null, sex: null, cycle: { mode: null, last: '', len: 28 }, zones: [], zonesTouched: false, level: null, sport: null, sports: [], duration: 60, comp: false, compDate: '', eq: [], days: [], weeks: 12, when: 'now' } };
  const d = ui.ob.d; d.zones = d.zones || []; if (!Array.isArray(d.sports)) d.sports = d.sport ? [d.sport] : []; d.duration = d.duration || 60; d.cycle = d.cycle || { mode: null, last: '', len: 28 };
  return ui.ob;
}
function tile(act, v, on, icon, title, sub, extra = '') {
  return `<button class="tile ${on ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}"><span class="tick">${ic('check')}</span><span class="ti">${icon}</span><b>${title}</b><span>${sub}</span>${extra}</button>`;
}
function viewOnboarding() {
  const o = obDraft(), d = o.d, STEPS = obSteps(d); o.step = Math.min(o.step, STEPS.length - 1); const step = STEPS[o.step];
  const pct = Math.round((o.step + 1) / STEPS.length * 100);
  let h = '', title = '', sub = '', canNext = true;
  if (step === 'goal') {
    title = 'Quel est ton objectif ?'; sub = 'Il fixe les répétitions, les charges et les repos de tout ton programme.';
    h = `<div class="tiles">${GOALS.map(g => tile('ob-set', 'goal:' + g.id, d.goal === g.id, ic(g.icon), g.name, g.sub + '<br><span class="dim tiny">' + g.desc + '</span>')).join('')}</div>`;
    canNext = !!d.goal;
  } else if (step === 'sex') {
    title = 'Tu es…'; sub = 'Pour les femmes, le programme met l\u2019accent sur les jambes, les fessiers et le gainage profond (modifiable), et peut suivre le cycle menstruel.';
    h = `<div class="tiles">${tile('ob-set', 'sex:f', d.sex === 'f', ic('user'), 'Une femme', 'Programme orienté bas du corps et gainage, suivi du cycle possible')}${tile('ob-set', 'sex:m', d.sex === 'm', ic('user'), 'Un homme', '&nbsp;')}${tile('ob-set', 'sex:x', d.sex === 'x', ic('dots'), 'Je préfère ne pas répondre', 'Programme standard')}</div>`;
    canNext = !!d.sex;
  } else if (step === 'cycle') {
    title = 'Ton cycle menstruel'; sub = 'La recherche montre peu d\u2019effet de la phase du cycle sur la force et le muscle, mais de grandes différences d\u2019une femme à l\u2019autre. Forge adapte donc chaque séance à ton ressenti du jour et apprend tes tendances.';
    const C = d.cycle;
    h = `<div class="tiles">${[['naturel', 'heart', 'Cycle naturel', 'Je n\u2019ai pas de contraception hormonale'], ['contra', 'layers', 'Contraception hormonale', 'Pilule, implant, stérilet hormonal…'], ['irreg', 'repeat', 'Cycle irrégulier ou absent', ''], ['meno', 'calendar', 'Ménopause', ''], ['off', 'x', 'Je ne veux pas le suivre', 'Aucune donnée de cycle enregistrée']].map(([k, i, t, st]) => tile('ob-cyc', k, C.mode === k, ic(i), t, st || '&nbsp;')).join('')}</div>
      ${C.mode === 'naturel' ? `<div class="row wrap" style="margin-top:20px;gap:16px;align-items:flex-end"><div class="field" style="max-width:260px"><label for="cyLast">Premier jour de tes dernières règles</label><input id="cyLast" class="inp" type="date" max="${today()}" value="${esc(C.last)}" data-in="ob-cylast"></div>
        <div class="field" style="max-width:220px"><label for="cyLen">Durée moyenne du cycle</label><select id="cyLen" class="inp" data-in="ob-cylen">${Array.from({ length: 20 }, (_, k) => 21 + k).map(n => `<option value="${n}" ${+C.len === n ? 'selected' : ''}>${n} jours</option>`).join('')}</select></div></div>` : ''}
      ${C.mode === 'irreg' ? '<p class="note">Un cycle absent ou très irrégulier (hors contraception, grossesse, allaitement ou ménopause) peut venir d\u2019un manque d\u2019énergie lié à l\u2019entraînement : à signaler à un médecin. Forge proposera seulement le check-in de forme avant chaque séance.</p>' : ''}
      <p class="dim tiny" style="margin-top:14px">Tes données de cycle restent sur cet appareil (ou dans ton compte Claude privé si tu utilises la version Claude). Tu peux les effacer à tout moment dans ton profil.</p>`;
    canNext = !!C.mode && (C.mode !== 'naturel' || !!C.last);
  } else if (step === 'zones') {
    title = 'Quelles zones veux-tu travailler en priorité ?'; sub = 'Touche la silhouette. Les zones choisies passent en début de séance et reçoivent des exercices en plus. Laisse vide pour un programme équilibré.';
    h = `<div class="bodymap">${bodyMap(d.zones, 'ob-zone')}</div>
      <div class="chips wrap" style="margin-top:14px;flex-wrap:wrap">${Object.entries(ZONES).map(([k, z]) => `<button class="chip ${d.zones.includes(k) ? 'on' : ''}" data-act="ob-zone" data-v="${k}">${z.name}</button>`).join('')}<button class="chip ${!d.zones.length ? 'on' : ''}" data-act="ob-zone" data-v="">Équilibré</button></div>
      ${d.zones.length > 4 ? '<p class="note">Plus de 4 zones prioritaires, c\u2019est revenir à un programme équilibré : choisis-en 2 à 4 pour un vrai effet.</p>' : ''}`;
  } else if (step === 'level') {
    title = 'Quel est ton niveau ?'; sub = 'D’après le tableau UKSCA du Manuel ultime de musculation.';
    h = `<div class="tiles">${LEVELS.map(l => tile('ob-set', 'level:' + l.id, d.level === l.id, `<span class="num" style="font-size:26px">${l.id}</span>`, l.name, l.sub + '<br><span class="dim tiny">' + l.desc + '</span>')).join('')}</div>`;
    canNext = !!d.level;
  } else if (step === 'sport') {
    title = 'Quels sports pratiques-tu ?'; sub = 'Tu peux en choisir jusqu\u2019à 3. Le programme renforce les muscles clés de chacun et réunit leurs préventions.';
    h = `<div class="tiles">${SPORTS.map(s => tile('ob-sport', s.id, d.sports.includes(s.id), ic(s.icon), s.name, s.sub || '&nbsp;')).join('')}</div>
      ${d.sports.length > 1 ? `<p class="mute" style="margin-top:14px">${d.sports.length} sports : ${d.sports.map(id => SPORTS.find(x => x.id === id).name).join(' + ')}</p>` : ''}`;
    canNext = d.sports.length > 0;
  } else if (step === 'comp') {
    title = 'Loisir ou compétition ?'; sub = 'En compétition, le plan prévoit un affûtage la semaine avant ta date.';
    h = `<div class="tiles">${tile('ob-set', 'comp:0', !d.comp, ic('heart'), 'Loisir', 'Progresser à mon rythme')}${tile('ob-set', 'comp:1', d.comp, ic('trophy'), 'Compétition', 'J’ai une date à préparer')}</div>
      ${d.comp ? `<div class="field" style="margin-top:20px;max-width:320px"><label for="compDate">Date de ta prochaine compétition</label><input id="compDate" class="inp" type="date" value="${esc(d.compDate)}" data-in="ob-comp"></div>` : ''}`;
  } else if (step === 'eq') {
    title = 'Quel matériel as-tu ?'; sub = 'Touche tout ce qui est disponible. Les exercices impossibles seront remplacés automatiquement.';
    h = `<div class="tiles">${EQUIP.map(e => tile('ob-eq', e.id, e.always || d.eq.includes(e.id), ic(e.icon), e.name, e.sub || '&nbsp;')).join('')}</div>`;
  } else if (step === 'days') {
    const rec = { 1: '2 à 3', 2: '3 à 4', 3: '4 à 5', 4: '4 à 6' }[d.level] || '3 à 4';
    title = 'Quels jours es-tu disponible ?'; sub = `Recommandé pour ton niveau : ${rec} jours, avec au moins 48 h entre deux séances du même muscle.`;
    h = `<div class="days">${DAY_NAMES.map((n, i) => `<button class="day ${d.days.includes(i) ? 'on' : ''}" data-act="ob-day" data-v="${i}" aria-pressed="${d.days.includes(i)}"><b>${n.slice(0, 2)}</b><span>${n}</span></button>`).join('')}</div>
      <p class="mute" style="margin-top:16px">${d.days.length ? d.days.length + ' séance' + (d.days.length > 1 ? 's' : '') + ' par semaine · répartition : ' + ((d.zones.some(z => ZONES[z].lower) && !d.zones.some(z => ZONES[z].lower === false) && LOWER_SPLITS[d.days.length]) || SPLITS[d.days.length] || []).map(k => TEMPLATES[k].name).join(' / ') : 'Choisis au moins un jour.'}</p>`;
    canNext = d.days.length > 0;
  } else if (step === 'duration') {
    title = 'Combien de temps par séance ?'; sub = 'Échauffement compris. Le nombre d\u2019exercices, de séries et les temps de repos sont ajustés pour tenir dans ce temps.';
    const D = [[30, '30 min', 'L\u2019essentiel : 3-4 exercices'], [45, '45 min', 'Séance courte et dense'], [60, '1 h', 'Séance complète'], [75, '1 h 15', 'Un exercice en plus'], [90, '1 h 30', 'Plus de volume']];
    h = `<div class="tiles">${D.map(([m, t, st]) => tile('ob-set', 'duration:' + m, d.duration === m, `<span class="num" style="font-size:22px">${m}</span>`, t, st)).join('')}</div>
      ${d.goal === 'force' && d.duration <= 30 ? '<p class="note">En force, les repos sont longs (3-4 min) : en 30 min, il restera 2 à 3 exercices.</p>' : ''}`;
  } else if (step === 'weeks') {
    title = 'Sur combien de temps ?'; sub = 'Le programme (macrocycle) est découpé en blocs de 4 semaines (mésocycles) : 3 semaines de charge, 1 semaine allégée.';
    h = `<div class="tiles">${[8, 12, 16, 24].map(w => tile('ob-set', 'weeks:' + w, d.weeks === w, `<span class="num" style="font-size:24px">${w}</span>`, w + ' semaines', Math.ceil(w / 4) + ' blocs · environ ' + Math.round(w / 4.3) + ' mois')).join('')}</div>
      <div class="row wrap" style="margin-top:22px;gap:12px"><span class="mute">Début :</span><div class="seg"><button class="${d.when !== 'next' ? 'on' : ''}" data-act="ob-set" data-v="when:now">Cette semaine</button><button class="${d.when === 'next' ? 'on' : ''}" data-act="ob-set" data-v="when:next">Lundi prochain</button></div></div>`;
  } else {
    const g = GOALS.find(x => x.id === d.goal), l = LEVELS.find(x => x.id === d.level), s = { name: sportsTxt(d) };
    title = 'Ton programme est prêt à être créé'; sub = 'Vérifie tes réponses. Tu pourras tout modifier plus tard dans ton profil.';
    h = `<div class="card" style="margin-top:22px"><dl class="kv">
      <dt>Objectif</dt><dd>${g ? g.name : '—'}</dd><dt>Niveau</dt><dd>${l ? l.name : '—'}</dd><dt>Sport</dt><dd>${s ? s.name : '—'}${d.comp ? ' · compétition le ' + (d.compDate ? dateFr(d.compDate, { day: 'numeric', month: 'long', year: 'numeric' }) : '(date non renseignée)') : ' · loisir'}</dd>
      <dt>Matériel</dt><dd>${['pdc', ...d.eq].map(id => EQUIP.find(e => e.id === id).name).join(', ')}</dd>
      <dt>Zones prioritaires</dt><dd>${d.zones.length ? d.zones.map(z => ZONES[z].name).join(', ') : 'Programme équilibré'}</dd>${d.sex === 'f' ? `<dt>Cycle</dt><dd>${CYCLE_TXT[d.cycle.mode] || '—'}</dd>` : ''}
      <dt>Jours</dt><dd>${d.days.slice().sort().map(i => DAY_NAMES[i]).join(', ')}</dd><dt>Temps par séance</dt><dd>${durTxt(d.duration)}</dd><dt>Durée</dt><dd>${d.weeks} semaines (${Math.ceil(d.weeks / 4)} blocs)</dd></dl></div>`;
  }
  const last = o.step === STEPS.length - 1;
  return `<div class="ob"><div class="row between"><div class="brand" style="margin:0;flex-direction:row;gap:10px">FORGE <span class="mute small" style="font-family:Barlow;font-weight:600;letter-spacing:0">Étape ${o.step + 1} / ${STEPS.length}</span></div>${S.profile ? `<button class="btn sm ghost" data-act="ob-cancel">${ic('x')} Annuler</button>` : ''}</div>
    <div class="obbar"><i style="width:${pct}%"></i></div>
    <h1 class="h1">${title}</h1><p class="mute" style="margin:8px 0 0;max-width:640px">${sub}</p>${h}
    <div class="obnav"><button class="btn" data-act="ob-prev" ${o.step === 0 ? 'disabled style="visibility:hidden"' : ''}>${ic('back')} Retour</button>
    <button class="btn pri" data-act="${last ? 'ob-finish' : 'ob-next'}" ${canNext ? '' : 'disabled style="opacity:.45"'}>${last ? 'Générer mon programme' : 'Suivant'} ${ic(last ? 'bolt' : 'chev')}</button></div></div>`;
}

/* ================= accueil ================= */
function adjustBanners(where) {
  const sc = schedule(), out = [];
  if (sc.missed > 0 && sc.next && sc.shift > 0) {
    out.push(`<div class="card row wrap between" style="border-color:var(--warn)"><div class="row" style="align-items:flex-start">${ic('calendar')}<div><b>${sc.missed} séance${sc.missed > 1 ? 's' : ''} ratée${sc.missed > 1 ? 's' : ''} : ton plan a été décalé de ${sc.shift} jour${sc.shift > 1 ? 's' : ''}</b><div class="mute small">Les séances gardent leur ordre et glissent sur tes prochains jours disponibles. Fin du programme : ${dateFr(sc.end, { day: 'numeric', month: 'long' })}.</div></div></div>
      <button class="btn sm" data-act="skip-missed">Sauter les séances ratées</button></div>`);
  }
  if (S.tune && S.tune.vol) {
    const p = plan(), m = p.mesos[S.tune.meso];
    out.push(`<div class="card row wrap between" style="border-color:${S.tune.vol < 0 ? 'var(--red)' : 'var(--ok)'}"><div class="row" style="align-items:flex-start">${ic('bolt')}<div><b>Plan ajusté : ${S.tune.vol > 0 ? '+1' : '−1'} série par exercice jusqu’à la fin du ${m ? esc(m.name.split(' · ')[0].toLowerCase()) : 'bloc'}</b><div class="mute small">${S.tune.vol < 0 ? 'Tes 2 dernières séances ont été trop dures (répétitions manquées ou RPE élevé).' : 'Tes 3 dernières séances ont été trop faciles : on augmente le volume, dans la limite de +20 %.'} Les charges conseillées s’adaptent aussi exercice par exercice.</div></div></div>
      <button class="btn sm" data-act="untune">Annuler l’ajustement</button></div>`);
  }
  const p = plan(), cw = curWeek();
  if (S.suggestDeload === cw && cw < p.weeks.length && p.weeks[cw].phase === 'charge' && !(S.deloadAt || []).includes(cw)) {
    out.push(`<div class="card row wrap between" style="border-color:var(--warn)"><div class="row" style="align-items:flex-start">${ic('heart')}<div><b>Fatigue détectée : avancer la semaine allégée ?</b><div class="mute small">La semaine ${cw + 1} devient une semaine allégée (moitié des séries, RPE 6) et remplace celle prévue en fin de bloc.</div></div></div>
      <div class="row"><button class="btn sm" data-act="no-deload">Non merci</button><button class="btn sm pri" data-act="early-deload">Alléger cette semaine</button></div></div>`);
  }
  const since = S.logs.length - (S.logsAtBackup || 0);
  if (sync.status !== 'cloud' && since >= 8) out.push(`<div class="card row wrap between"><div class="row">${ic('device')}<div><b>${since} séances depuis ta dernière sauvegarde</b><div class="mute small">Tes données sont sur cette tablette : enregistre un fichier de sauvegarde par sécurité.</div></div></div><button class="btn sm" data-act="export">Sauvegarder</button></div>`);
  return out.length ? `<div class="sec col">${out.join('')}</div>` : '';
}
function viewHome() {
  const p = plan(), cw = curWeek(), ns = nextSession(), sc = schedule();
  const g = GOALS.find(x => x.id === S.profile.goal);
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  let hero = '';
  if (S.active) {
    hero = `<div class="card row wrap between" style="border-color:var(--acc)"><div><div class="pill acc">${ic('timer')} Séance en cours</div><div class="h2" style="margin-top:8px">${esc(S.active.name)}</div><div class="mute small">Commencée à ${new Date(S.active.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</div></div><button class="btn pri" data-act="wo-open">${ic('play')} Reprendre</button></div>`;
  } else if (ns) {
    const s = ns.s, first = s.blocks[0] && s.blocks[0].items[0];
    const isToday = ns.date === today();
    const ph = PHASE[ns.week.phase];
    hero = `<div class="card hero"><div class="hx">
      <div class="row wrap"><span class="pill acc">${isToday ? 'Aujourd’hui' : dateFr(ns.date)}</span>${sc.status[s.key] === 'moved' ? '<span class="pill warn">Reprogrammée</span>' : ''}${ph[1] ? `<span class="pill ${ph[1]}">${ph[0]}</span>` : ''}${s.dayLabel ? `<span class="pill">${s.dayLabel}</span>` : ''}${s.tuned ? `<span class="pill ${s.tuned < 0 ? 'red' : 'ok'}">${s.tuned > 0 ? '+1' : '−1'} série</span>` : ''}</div>
      <h2 class="h1" style="margin-top:10px">${esc(s.name)}</h2><div class="mute">${esc(s.focus)}${s.est ? ' · ≈ ' + s.est + ' min' : ''} · semaine ${ns.w + 1}</div>
      <ul class="exlist">${s.blocks.flatMap(b => b.items.map(it => `<li><span class="n">${EXERCISES[it.ex].n}</span><span class="mute small">${b.type === 'circuit' ? (b.rounds || it.sets) + ' tours × ' : it.sets + ' × '}${repsTxt(it)}</span></li>`)).slice(0, 8).join('')}</ul>
      <div class="row wrap" style="margin-top:16px"><button class="btn pri" data-act="start-plan" data-w="${ns.w}" data-i="${ns.i}">${ic('play')} Commencer</button><button class="btn" data-act="sess" data-w="${ns.w}" data-i="${ns.i}">Détails</button></div></div>
      <div class="hf">${first ? `<div data-anim="${first.ex}" style="width:min(100%,300px)"></div>` : ''}</div></div>`;
  } else {
    hero = `<div class="card"><div class="h2">Programme terminé</div><p class="mute">Bravo ! Tu peux générer un nouveau programme depuis ton profil, ou lancer une séance libre.</p><button class="btn pri" data-act="ob-edit">${ic('bolt')} Nouveau programme</button></div>`;
  }
  // semaine calendaire : séances placées selon le planning réel
  const mon = mondayOf(new Date());
  const byDate = {};
  p.weeks.forEach((w, wi) => w.sessions.forEach((s, si) => { const d = sc.map[s.key]; if (sc.status[s.key] !== 'skipped') (byDate[d] = byDate[d] || []).push({ s, wi, si }); }));
  let planned = 0;
  const strip = DAY_NAMES.map((n, i) => {
    const date = isoDate(addDays(mon, i));
    const e = (byDate[date] || [])[0];
    if (e) planned++;
    const isDone = e && sc.status[e.s.key] === 'done';
    const freeDone = S.logs.some(l => l.date === date);
    const moved = e && sc.status[e.s.key] === 'moved';
    const cls = (e ? 'has ' : '') + (isDone || (!e && freeDone) ? 'done ' : '') + (date === today() ? 'today' : '');
    const inner = isDone || (!e && freeDone) ? ic('check') : e ? ic(moved ? 'calendar' : 'dumbbell') : '';
    return `<button class="wd ${cls}" ${e ? `data-act="sess" data-w="${e.wi}" data-i="${e.si}"` : ''} aria-label="${n}${e ? ' : ' + esc(e.s.name) : ''}"><span class="d">${n.slice(0, 3)}</span><span class="n">${new Date(date + 'T12:00').getDate()}</span><span class="dot">${inner}</span></button>`;
  }).join('');
  const weekLogs = S.logs.filter(l => l.date >= isoDate(mon));
  const ton = weekLogs.reduce((a, l) => a + tonnage(l), 0);
  const meso = p.mesos[Math.max(0, Math.min(Math.floor(Math.min(cw, p.weeks.length - 1) / 4), p.mesos.length - 1))];
  const last = S.logs[S.logs.length - 1];
  const remaining = p.weeks.reduce((a, w) => a + w.sessions.filter(s => !['done', 'skipped'].includes(sc.status[s.key])).length, 0);
  return `<div class="row between wrap"><div><div class="mute">${hello}</div><h1 class="h1">${g.name} · semaine ${Math.min(cw + 1, p.weeks.length)} sur ${p.weeks.length}</h1></div>
      <button class="btn" data-act="free">${ic('plus')} Séance libre</button></div>
    ${adjustBanners()}
    <div class="sec">${hero}</div>
    ${cycleCard()}
    <div class="sec"><div class="row between"><h2 class="h2">Cette semaine</h2><span class="pill"><i style="width:10px;height:10px;border-radius:3px;background:${meso.color};display:inline-block"></i>${esc(meso.name)}</span></div><div class="weekstrip">${strip}</div></div>
    <div class="sec grid g4">
      <div class="stat"><div class="big">${weekLogs.length}<span class="mute" style="font-size:20px"> / ${Math.max(planned, weekLogs.length)}</span></div><div class="lab">séances cette semaine</div></div>
      <div class="stat"><div class="big">${fmtT(ton)}</div><div class="lab">tonnage de la semaine</div></div>
      <div class="stat"><div class="big">${S.logs.length}</div><div class="lab">séances au total</div></div>
      <div class="stat"><div class="big">${remaining}</div><div class="lab">séances restantes · fin le ${sc.end ? dateFr(sc.end, { day: 'numeric', month: 'short' }) : '—'}</div></div>
    </div>
    ${p.notes.length ? `<div class="sec card"><div class="row">${ic('info')}<h3 class="h3">Adapté à ton sport</h3></div><ul class="cues mute" style="margin-top:8px">${p.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
    ${last ? `<div class="sec"><h2 class="h2" style="margin-bottom:12px">Dernière séance</h2>${histRow(last)}</div>` : ''}`;
}
function histRow(l) {
  const sets = l.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
  return `<button class="hist" data-act="log" data-id="${l.id}"><span class="sess" style="padding:0;border:0;background:none;width:auto"><span class="dbox"><b>${new Date(l.date + 'T12:00').getDate()}</b><span>${new Date(l.date + 'T12:00').toLocaleDateString('fr-FR', { month: 'short' })}</span></span></span>
    <span class="grow"><b>${esc(l.name)}</b><br><span class="mute small">${Math.round((l.dur || 0) / 60)} min · ${l.exercises.length} exercices · ${sets} séries · ${fmtT(tonnage(l))}</span></span>${ic('chev')}</button>`;
}

/* ================= plan ================= */
function viewPlan() {
  const p = plan(), cw = curWeek(), sc = schedule(), done = new Set(Object.keys(sc.status).filter(k => sc.status[k] === 'done'));
  const sel = ui.planWeek ?? Math.max(0, Math.min(cw, p.weeks.length - 1));
  const maxVol = Math.max(...p.weeks.map(w => w.sessions.reduce((a, s) => a + s.blocks.reduce((b, bl) => b + bl.items.reduce((c, it) => c + (it.sets || 0) * (bl.type === 'circuit' ? 1 : 1), 0), 0), 0)), 1);
  const g = GOALS.find(x => x.id === S.profile.goal), lv = LEVELS.find(x => x.id === S.profile.level), sp = { ...(SPORTS.find(x => x.id === sportIds(S.profile)[0]) || SPORTS[0]), name: sportsTxt(S.profile) };
  const frise = p.weeks.map(w => {
    const vol = w.sessions.reduce((a, s) => a + s.blocks.reduce((b, bl) => b + bl.items.reduce((c, it) => c + (it.sets || 0), 0), 0), 0);
    const m = p.mesos[w.meso]; const ph = PHASE[w.phase];
    const nDone = w.sessions.filter(s => done.has(s.key)).length;
    return `<button class="wk ${w.n === cw ? 'cur' : ''} ${w.n === sel ? 'sel' : ''}" data-act="pweek" data-v="${w.n}" aria-label="Semaine ${w.n + 1}"><span class="ph">${w.phase !== 'charge' ? ph[0].replace('Semaine ', '') : ''}</span><span class="bar"><i style="height:${Math.max(12, vol / maxVol * 100)}%;background:${m.color};opacity:${w.phase === 'deload' || w.phase === 'affutage' ? 0.45 : 1}"></i></span><span class="wl">S${w.n + 1}${nDone ? ' · ' + nDone + '✓' : ''}</span></button>`;
  }).join('');
  const W = p.weeks[sel];
  const txt = MESO_TXT[S.profile.goal];
  const sessions = W.sessions.map((s, i) => {
    const st = sc.status[s.key], isDone = st === 'done', d = sc.map[s.key];
    const n = s.blocks.reduce((a, b) => a + b.items.length, 0);
    const wd = DAY_NAMES[(new Date(d + 'T12:00').getDay() + 6) % 7];
    return `<button class="sess ${isDone ? 'done' : ''}" data-act="sess" data-w="${W.n}" data-i="${i}" ${st === 'skipped' ? 'style="opacity:.5"' : ''}><span class="dbox"><b>${isDone ? ic('check') : new Date(d + 'T12:00').getDate()}</b><span>${wd.slice(0, 3)}</span></span><span class="grow"><b>${esc(s.name)}</b>${s.dayLabel ? ` <span class="pill">${s.dayLabel}</span>` : ''}${st === 'moved' ? ' <span class="pill warn">Reprogrammée</span>' : ''}${st === 'skipped' ? ' <span class="pill">Sautée</span>' : ''}${s.tuned ? ` <span class="pill ${s.tuned < 0 ? 'red' : 'ok'}">${s.tuned > 0 ? '+1' : '−1'} série</span>` : ''}<br><span class="mute small">${esc(s.focus)} · ${n} exercices${s.est ? ' · ≈ ' + s.est + ' min' : ''}${s.finisher ? ' · finisher' : ''}</span></span>${ic('chev')}</button>`;
  }).join('') || '<div class="empty">Pas de séance cette semaine.</div>';
  return `<div class="row between wrap"><div><div class="mute">Macrocycle de ${p.weeks.length} semaines · du ${dateFr(p.start, { day: 'numeric', month: 'long' })} au ${dateFr(sc.end || isoDate(addDays(p.start, p.weeks.length * 7 - 1)), { day: 'numeric', month: 'long', year: 'numeric' })}</div><h1 class="h1">Mon plan</h1></div>
      <div class="row wrap"><span class="pill acc">${ic(g.icon)} ${g.name}</span><span class="pill">${lv.name}</span><span class="pill">${ic(sp.icon)} ${sp.name}</span><span class="pill">${ic('timer')} ${durTxt(S.profile.duration || 60)}</span>${(S.profile.zones || []).length ? `<span class="pill" style="background:rgba(255,122,69,.16);color:#ffb08f">Priorité : ${S.profile.zones.map(z => ZONES[z].name.split(' ')[0]).join(', ')}</span>` : ''}</div></div>
    ${adjustBanners()}
    <div class="sec card"><div class="row between wrap"><h2 class="h2">Frise du programme</h2><span class="mute small">Hauteur = volume (séries) · contour blanc = semaine en cours</span></div><div class="frise" style="margin-top:14px">${frise}</div></div>
    <div class="sec"><h2 class="h2" style="margin-bottom:12px">Les blocs (mésocycles)</h2><div class="mesos">${p.mesos.map(m => `<div class="meso" style="--c:${m.color}"><b>${esc(m.name)}</b><div class="mute small">Semaines ${m.from + 1} à ${m.to + 1}</div><p class="small" style="margin:8px 0 0">${txt[Math.min(m.i, 3)]}</p></div>`).join('')}</div></div>
    <div class="sec"><div class="row between wrap"><h2 class="h2">Semaine ${sel + 1}${sel === cw ? ' (en cours)' : ''}</h2><div class="row"><span class="pill ${PHASE[W.phase][1]}">${PHASE[W.phase][0]}</span><button class="ibtn" data-act="pweek" data-v="${Math.max(0, sel - 1)}" aria-label="Semaine précédente">${ic('back')}</button><button class="ibtn" data-act="pweek" data-v="${Math.min(p.weeks.length - 1, sel + 1)}" aria-label="Semaine suivante">${ic('chev')}</button></div></div>
      ${W.phase === 'deload' ? '<p class="mute small">Semaine allégée : environ la moitié des séries, même nombre de séances, RPE 6. Elle permet d’éliminer la fatigue accumulée avant le bloc suivant.</p>' : ''}
      ${W.phase === 'affutage' ? '<p class="mute small">Affûtage : volume réduit de moitié, intensité conservée, pour arriver frais à la compétition.</p>' : ''}
      <div class="grid g2">${sessions}</div></div>`;
}

function sessionSheet(w, i) {
  const p = plan(), s = p.weeks[w].sessions[i], sc = schedule(), st = sc.status[s.key], done = st === 'done';
  const rot = Math.floor(p.weeks[w].meso / 2);
  const prev = arr => arr.map(pb => `<div class="note"><b>${esc(pb.name)}</b>${pb.dose ? ' · ' + esc(pb.dose) : ''}<ul class="cues">${pb.items.map(it => `<li>${it.ex ? EXERCISES[it.ex].n + ' : ' : ''}${esc(it.text)}</li>`).join('')}</ul></div>`).join('');
  const blocks = s.blocks.map((b, bi) => `<div class="block ${b.type}"><div class="bh">${b.type === 'superset' ? 'Superset · enchaîne sans repos, ' + restTxt(b.rest) + ' après le bloc' : b.type === 'circuit' ? (b.part ? esc(b.part) + ' · ' : '') + (b.rounds || b.items[0].sets) + ' tours · ' + restTxt(b.rest) + ' entre les tours' : 'Exercice · repos ' + restTxt(b.rest)}</div>
    ${b.items.map(it => { const ex = EXERCISES[it.ex]; return `<div class="wex"><div class="wexhd"><button class="anbox" data-act="ex" data-id="${ex.id}" aria-label="Voir ${esc(ex.n)}">${figureSvg(ex)}</button><div><b>${ex.n}</b><div class="target"><span class="pill acc">${b.type === 'circuit' ? '' : it.sets + ' × '}${repsTxt(it)}</span>${it.pct ? `<span class="pill">${Math.round(it.pct * 100)} % 1RM</span>` : ''}<span class="pill">RPE ${it.rpe}</span>${it.tempo ? `<span class="pill">tempo ${it.tempo}</span>` : ''}</div>${it.tech ? `<div class="small tech" style="margin-top:6px">${esc(it.tech)}</div>` : ''}</div>
      <div class="acts row">${it.slot !== undefined && !done ? `<button class="ibtn" data-act="swap-plan" data-w="${w}" data-i="${i}" data-slot="${it.slot}" data-ex="${ex.id}" data-rot="${rot}" aria-label="Remplacer">${ic('swap')}</button>` : ''}</div></div></div>`; }).join('')}</div>`).join('');
  openSheet(`<div class="shd"><div class="grow"><div class="mute small">${dateFr(sc.map[s.key])}${st === 'moved' ? ' (prévue le ' + dateFr(s.date, { day: 'numeric', month: 'long' }) + ')' : ''} · semaine ${w + 1}</div><h2 class="h1">${esc(s.name)}</h2><div class="row wrap" style="margin-top:6px"><span class="pill">${esc(s.focus)}</span>${s.est ? `<span class="pill">${ic('timer')} ≈ ${s.est} min</span>` : ''}${st === 'moved' ? '<span class="pill warn">Reprogrammée</span>' : ''}${st === 'skipped' ? '<span class="pill">Sautée</span>' : ''}${s.tuned ? `<span class="pill ${s.tuned < 0 ? 'red' : 'ok'}">Ajustée : ${s.tuned > 0 ? '+1' : '−1'} série</span>` : ''}${s.dayLabel ? `<span class="pill acc">${s.dayLabel}</span>` : ''}<span class="pill ${PHASE[p.weeks[w].phase][1]}">${PHASE[p.weeks[w].phase][0]}</span>${done ? '<span class="pill ok">Faite</span>' : ''}</div></div><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div>
    <div class="note"><b>Échauffement</b><ul class="cues">${s.warmup.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>${prev(s.prevStart || [])}
    ${blocks}
    ${s.finisher ? `<div class="note" style="margin-top:16px;border-left:4px solid var(--warn)"><b>Finisher</b> · ${esc(s.finisher.name)}<br>${s.finisher.ex.map(id => EXERCISES[id].n).join(' + ')}${s.finisher.reps ? ' (' + esc(s.finisher.reps) + ')' : ''}</div>` : ''}
    ${prev(s.cooldown || [])}
    <div class="row wrap" style="margin-top:20px"><button class="btn pri" data-act="start-plan" data-w="${w}" data-i="${i}">${ic('play')} ${done ? 'Refaire cette séance' : 'Commencer'}</button><button class="btn" data-act="save-routine-from" data-w="${w}" data-i="${i}">${ic('copy')} Copier dans mes séances</button>${!done ? `<button class="btn ghost" data-act="skip-one" data-k="${s.key}">${st === 'skipped' ? 'Remettre cette séance' : 'Sauter cette séance'}</button>` : ''}</div>
    <p class="dim tiny" style="margin-top:12px">Le bouton ${'⇄'} remplace un exercice pour toutes les semaines du même bloc d’exercices.</p>`);
}

/* ================= bibliothèque ================= */
function exAvailable(ex) { return hasEquip(ex, equipSet(S.profile)); }
function libFilter(f) {
  const q = f.q.trim().toLowerCase();
  return EX_LIST.filter(e => (!f.m || e.m === f.m || (f.m !== 'cardio' && e.s.includes(f.m) && false)) && (!f.mine || exAvailable(e)) && (!q || e.n.toLowerCase().includes(q)) && (!f.p || e.p === f.p));
}
function muscleChips(cur, act) {
  return `<div class="chips"><button class="chip ${!cur ? 'on' : ''}" data-act="${act}" data-v="">${ic('layers')} Tous</button>${Object.entries(MUSCLES).map(([k, n]) => `<button class="chip ${cur === k ? 'on' : ''}" data-act="${act}" data-v="${k}">${muscleIco(k)}${n}</button>`).join('')}</div>`;
}
function exCard(e, act = 'ex') {
  return `<button class="excard" data-act="${act}" data-id="${e.id}"><span class="fw">${figureSvg(e)}</span><span class="tx"><b>${e.n}</b><span>${MUSCLES[e.m]} · ${TENSION[e.t].toLowerCase()}</span></span></button>`;
}
function viewLibrary() {
  const f = ui.lib, list = libFilter(f);
  return `<div class="row between wrap"><div><div class="mute">${EX_LIST.length} exercices animés</div><h1 class="h1">Exercices</h1></div>
    <div class="seg"><button class="${f.mine ? 'on' : ''}" data-act="lib-mine" data-v="1">Mon matériel</button><button class="${!f.mine ? 'on' : ''}" data-act="lib-mine" data-v="0">Tout</button></div></div>
    <div class="sec search">${ic('search')}<input class="inp" type="search" placeholder="Rechercher un exercice" value="${esc(f.q)}" data-in="lib-q" aria-label="Rechercher"></div>
    <div style="margin-top:12px">${muscleChips(f.m, 'lib-m')}</div>
    <div class="sec grid g4" id="libgrid">${list.map(e => exCard(e)).join('') || '<div class="empty">Aucun exercice ne correspond.</div>'}</div>`;
}
function exSheet(id, opts = {}) {
  const ex = EXERCISES[id];
  const best = bestE1RM(S.logs, id), lp = lastPerf(S.logs, id);
  const variants = EX_LIST.filter(e => e.p === ex.p && e.id !== id).slice(0, 8);
  const eqTxt = ex.eq.length ? ex.eq.map(r => r.split('|').map(x => EQUIP.find(e => e.id === x).name).join(' ou ')).join(' + ') : 'Poids du corps';
  openSheet(`<div class="shd"><div class="grow"><div class="mute small">${PATTERN_NAMES[ex.p] || ''}</div><h2 class="h1">${ex.n}</h2></div><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div>
    <div class="grid g2"><div class="anbox" data-anim="${id}"></div>
    <div class="col"><div class="row wrap"><span class="pill acc">${muscleIco(ex.m)} ${MUSCLES[ex.m]}</span>${ex.s.map(m => `<span class="pill">${MUSCLES[m]}</span>`).join('')}</div>
      <div class="note" style="margin:0"><b>Tension : ${TENSION[ex.t].toLowerCase()}</b><br>${TENSION_DESC[ex.t]}</div>
      <div><b>Consignes</b><ul class="cues">${ex.c.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>
      <dl class="kv small"><dt>Matériel</dt><dd>${eqTxt}</dd><dt>Type</dt><dd>${ex.k === 'poly' ? 'Polyarticulaire' : 'Isolation'}</dd>${best ? `<dt>1RM estimé</dt><dd>${fmtKg(best)} kg</dd>` : ''}${lp ? `<dt>Dernière fois</dt><dd>${lp.sets.map(s => (s.w ? fmtKg(s.w) + ' kg × ' : '') + s.r).join(' · ')}</dd>` : ''}</dl>
      ${!exAvailable(ex) ? '<div class="pill warn">Matériel non coché dans ton profil</div>' : ''}
    </div></div>
    ${opts.pick ? `<button class="btn pri wide" style="margin-top:16px" data-act="pick-confirm" data-id="${id}">${ic('check')} Choisir cet exercice</button>` : `<div class="row wrap" style="margin-top:16px"><button class="btn pri" data-act="add-to-routine" data-id="${id}">${ic('plus')} Ajouter à une séance</button>${S.active ? `<button class="btn" data-act="add-to-active" data-id="${id}">${ic('play')} Ajouter à la séance en cours</button>` : ''}</div>`}
    ${variants.length && !opts.pick ? `<h3 class="h3" style="margin-top:22px">Variantes (${PATTERN_NAMES[ex.p]})</h3><div class="grid g4" style="margin-top:10px">${variants.map(e => exCard(e)).join('')}</div>` : ''}`);
}

/* Sélecteur d'exercice (remplacement, ajout) */
let pickCb = null;
function picker(title, pattern, cb) {
  pickCb = cb; ui.pick = { m: null, q: '', p: pattern || null, mine: true, title };
  renderPicker();
}
function renderPicker() {
  const f = ui.pick, title = f.title; const list = libFilter(f);
  openSheet(`<div class="shd"><div class="grow"><h2 class="h2">${esc(title || 'Choisir un exercice')}</h2>${f.p ? `<div class="mute small">Même mouvement : ${PATTERN_NAMES[f.p]} · <button class="small" style="color:var(--acc)" data-act="pick-all">voir tous les exercices</button></div>` : ''}</div><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div>
    <div class="search">${ic('search')}<input class="inp" type="search" placeholder="Rechercher" value="${esc(f.q)}" data-in="pick-q" aria-label="Rechercher"></div>
    ${f.p ? '' : `<div style="margin-top:10px">${muscleChips(f.m, 'pick-m')}</div>`}
    <div class="grid g4" style="margin-top:12px" id="pickgrid">${list.map(e => exCard(e, 'pick')).join('') || '<div class="empty">Aucun exercice.</div>'}</div>`);
}

/* ================= séances personnalisées ================= */
function viewRoutines() {
  const r = S.routines;
  return `<div class="row between wrap"><div><div class="mute">Crée tes séances en choisissant les exercices</div><h1 class="h1">Mes séances</h1></div>
    <div class="row wrap"><button class="btn" data-act="free">${ic('play')} Séance libre</button><button class="btn pri" data-act="routine-new">${ic('plus')} Nouvelle séance</button></div></div>
    <div class="sec grid g2">${r.map(x => `<div class="card"><div class="row between"><h3 class="h2">${esc(x.name)}</h3><div class="row"><button class="ibtn" data-act="routine-edit" data-id="${x.id}" aria-label="Modifier">${ic('edit')}</button><button class="ibtn" data-act="routine-del" data-id="${x.id}" aria-label="Supprimer">${ic('trash')}</button></div></div>
      <ul class="exlist">${x.items.map((it, k) => `<li>${it.link || (k > 0 && x.items[k - 1].link) ? '<span class="pill red" style="padding:2px 8px">SS</span>' : ''}<span class="n">${EXERCISES[it.ex] ? EXERCISES[it.ex].n : '?'}</span><span class="mute small">${it.sets} × ${it.reps}</span></li>`).join('')}</ul>
      <button class="btn pri" style="margin-top:14px" data-act="routine-start" data-id="${x.id}">${ic('play')} Commencer</button></div>`).join('') || '<div class="empty">Aucune séance personnalisée pour l’instant. Crée-en une, ou copie une séance de ton plan.</div>'}</div>`;
}
let editR = null;
function routineEditor(id) {
  const src = S.routines.find(r => r.id === id);
  editR = src ? JSON.parse(JSON.stringify(src)) : { id: uid(), name: 'Ma séance', items: [] };
  renderRoutineEditor();
}
function renderRoutineEditor() {
  const r = editR;
  openSheet(`<div class="shd"><div class="grow"><h2 class="h2">${S.routines.some(x => x.id === r.id) ? 'Modifier la séance' : 'Nouvelle séance'}</h2></div><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div>
    <div class="field"><label for="rname">Nom</label><input id="rname" class="inp" value="${esc(r.name)}" data-in="r-name" maxlength="60"></div>
    <div style="margin-top:14px">${r.items.map((it, k) => { const ex = EXERCISES[it.ex]; return `<div class="rt"><div class="nm row">${muscleIco(ex.m)}<b class="grow">${ex.n}</b></div>
      <label class="field"><span class="tiny mute">Séries</span><input class="inp" type="number" min="1" max="10" inputmode="numeric" value="${it.sets}" data-in="r-it" data-k="${k}" data-f="sets"></label>
      <label class="field"><span class="tiny mute">Répétitions</span><input class="inp" value="${esc(it.reps)}" data-in="r-it" data-k="${k}" data-f="reps"></label>
      <label class="field"><span class="tiny mute">Repos (s)</span><input class="inp" type="number" min="0" step="15" inputmode="numeric" value="${it.rest}" data-in="r-it" data-k="${k}" data-f="rest"></label>
      <div class="row"><button class="ibtn" data-act="r-up" data-k="${k}" aria-label="Monter">${ic('up')}</button><button class="ibtn" data-act="r-del" data-k="${k}" aria-label="Retirer">${ic('trash')}</button></div></div>
      ${k < r.items.length - 1 ? `<button class="link-ss ${it.link ? 'on' : ''}" data-act="r-link" data-k="${k}">${ic('link')} ${it.link ? 'En superset avec l’exercice suivant' : 'Lier au suivant (superset)'}</button>` : ''}`; }).join('') || '<div class="empty">Ajoute des exercices pour composer ta séance.</div>'}</div>
    <div class="row wrap" style="margin-top:16px"><button class="btn" data-act="r-add">${ic('plus')} Ajouter un exercice</button><button class="btn pri" data-act="r-save" ${r.items.length ? '' : 'disabled style="opacity:.5"'}>${ic('check')} Enregistrer</button></div>`);
}
function routineFromSession(s) {
  const items = [];
  s.blocks.forEach(b => b.items.forEach((it, k) => items.push({ ex: it.ex, sets: b.type === 'circuit' ? (b.rounds || it.sets) : it.sets, reps: String(repsTxt(it)), rest: b.type === 'single' ? b.rest : (k === b.items.length - 1 ? b.rest : 0), link: b.type !== 'single' && k < b.items.length - 1 })));
  return { id: uid(), name: s.name, items };
}

/* ================= séance en cours ================= */
function mkItem(it, b, sug = true) {
  const ex = EXERCISES[it.ex];
  const n = b.type === 'circuit' ? (b.rounds || it.sets || 3) : (it.sets || 3);
  const target = { sets: it.sets, reps: it.reps || null, rpe: it.rpe || null, pct: it.pct || null, rest: it.rest ?? b.rest, tempo: it.tempo || '', tech: it.tech || '', time: it.time || null };
  const w = sug ? suggestLoad({ ex: it.ex, reps: it.reps, rpe: it.rpe, pct: it.pct }, S.logs, S.profile) : null;
  return { ex: it.ex, target, sets: Array.from({ length: n }, () => ({ w: w ?? '', r: '', rpe: '', done: false })) };
}
function startWorkout(w) {
  S.active = w; save(); openWorkout();
}
function woFromSession(s, key) {
  return { id: uid(), name: s.name, planKey: key || null, start: Date.now(), warmup: s.warmup || [], prevStart: s.prevStart || [], cooldown: s.cooldown || [], finisher: s.finisher || null, finDone: false,
    blocks: s.blocks.map(b => ({ type: b.type, rest: b.rest, rounds: b.rounds, part: b.part || null, tabata: !!b.tabata, items: b.items.map(it => mkItem(it, b)) })) };
}
function woFromRoutine(r) {
  const blocks = []; let cur = null;
  r.items.forEach((it, k) => {
    const reps = String(it.reps).match(/\d+/g);
    const ri = { ex: it.ex, sets: +it.sets || 3, reps: reps ? [+reps[0], +(reps[1] || reps[0])] : null, rest: +it.rest || 0, rpe: 8, time: /s$/.test(String(it.reps).trim()) && reps ? +reps[0] : null };
    if (ri.time) ri.reps = null;
    if (!cur) { cur = { type: 'single', rest: ri.rest, items: [] }; blocks.push(cur); }
    cur.items.push(ri);
    if (it.link) cur.type = 'superset'; else { cur.rest = ri.rest; cur = null; }
  });
  return { id: uid(), name: r.name, routineId: r.id, start: Date.now(), warmup: [], prevStart: [], cooldown: [], blocks: blocks.map(b => ({ type: b.type, rest: b.rest, items: b.items.map(it => mkItem(it, b)) })) };
}
function openWorkout() {
  keepAwake(true);
  let el = $('#wo');
  if (!el) { el = document.createElement('div'); el.id = 'wo'; el.className = 'wo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Séance en cours'); document.body.appendChild(el); }
  renderWorkout();
}
function closeWorkoutView() { keepAwake(false); const el = $('#wo'); if (el) el.remove(); render(); }
function curExIndex(w) {
  for (let b = 0; b < w.blocks.length; b++) for (let i = 0; i < w.blocks[b].items.length; i++) if (w.blocks[b].items[i].sets.some(s => !s.done)) return b + ':' + i;
  return null;
}
function prevTxt(exId, k) {
  const lp = lastPerf(S.logs, exId); if (!lp) return '—';
  const s = lp.sets[Math.min(k, lp.sets.length - 1)];
  const ex = EXERCISES[exId];
  return s ? (s.w ? fmtKg(s.w) + '×' : '') + s.r + (ex && ex.tm ? ' s' : '') : '—';
}
function renderWorkout() {
  const w = S.active, el = $('#wo'); if (!w || !el) return;
  const sc = el.scrollTop;
  const cur = curExIndex(w);
  const prevB = arr => (arr || []).map(pb => `<details class="note"><summary><b>${esc(pb.name)}</b>${pb.dose ? ' · ' + esc(pb.dose) : ''}</summary><ul class="cues">${pb.items.map(it => `<li>${it.ex ? EXERCISES[it.ex].n + ' : ' : ''}${esc(it.text)}</li>`).join('')}</ul></details>`).join('');
  const blocks = w.blocks.map((b, bi) => {
    const head = b.type === 'superset' ? `Superset · enchaîne les exercices, puis ${restTxt(b.rest)} de repos` : b.type === 'circuit' ? `${b.part ? esc(b.part) + ' · ' : ''}${b.tabata ? 'Tabata · ' : 'Circuit · '}${b.items[0].sets.length} tours · ${restTxt(b.rest)} entre les tours` : `Repos ${restTxt(b.rest)}`;
    const runBtn = b.type === 'circuit' ? `<button class="btn sm pri" style="margin-left:auto" data-act="run" data-b="${bi}">${ic('play')} Lancer le chrono</button>` : '';
    return `<div class="block ${b.type}"><div class="bh">${b.type === 'superset' ? ic('link') : b.type === 'circuit' ? ic('repeat') : ic('timer')}<span>${head}</span>${runBtn}</div>
    ${b.items.map((it, ii) => {
      const ex = EXERCISES[it.ex], t = it.target, isCur = cur === bi + ':' + ii;
      const timed = !!t.time;
      const rows = it.sets.map((s, si) => `<tr class="${s.done ? 'done' : ''}"><td class="no">${b.type === 'circuit' ? 'T' + (si + 1) : si + 1}</td><td class="prev">${prevTxt(it.ex, si)}</td>
        <td><input class="cell" inputmode="decimal" placeholder="${ex.eq.length ? 'kg' : 'lest'}" value="${esc(s.w)}" data-in="set" data-b="${bi}" data-i="${ii}" data-s="${si}" data-f="w" aria-label="Charge série ${si + 1}"></td>
        <td>${timed ? `<button class="cell" style="font-size:18px" data-act="time-set" data-b="${bi}" data-i="${ii}" data-s="${si}">${s.done ? s.r + ' s' : '▶ ' + t.time + ' s'}</button>` : `<input class="cell" inputmode="numeric" placeholder="${t.reps ? (t.reps[0] === t.reps[1] ? t.reps[0] : t.reps[0] + '-' + t.reps[1]) : 'max'}" value="${esc(s.r)}" data-in="set" data-b="${bi}" data-i="${ii}" data-s="${si}" data-f="r" aria-label="Répétitions série ${si + 1}">`}</td>
        <td><input class="cell rpe" inputmode="decimal" placeholder="${t.rpe || '–'}" value="${esc(s.rpe)}" data-in="set" data-b="${bi}" data-i="${ii}" data-s="${si}" data-f="rpe" aria-label="RPE série ${si + 1}"></td>
        <td><button class="tick" data-act="set-done" data-b="${bi}" data-i="${ii}" data-s="${si}" aria-label="Valider la série ${si + 1}">${ic('check')}</button></td></tr>`).join('');
      const sug = suggestLoad({ ex: it.ex, reps: t.reps, rpe: t.rpe, pct: t.pct }, S.logs, S.profile);
      return `<div class="wex"><div class="wexhd"><button class="anbox" data-act="ex" data-id="${ex.id}" aria-label="Voir ${esc(ex.n)}" ${isCur ? `data-anim="${ex.id}"` : ''}>${isCur ? '' : figureSvg(ex)}</button>
        <div><b style="font-size:18px">${ex.n}</b><div class="target"><span class="pill acc">${b.type === 'circuit' ? '' : it.sets.length + ' × '}${t.time ? t.time + ' s' : t.reps ? (t.reps[0] === t.reps[1] ? t.reps[0] : t.reps[0] + '-' + t.reps[1]) : 'max'}</span>${t.rpe ? `<span class="pill">RPE ${t.rpe}</span>` : ''}${t.pct ? `<span class="pill">${Math.round(t.pct * 100)} %</span>` : ''}${t.tempo ? `<span class="pill">tempo ${esc(t.tempo)}</span>` : ''}${sug ? `<span class="pill ok">conseillé ${fmtKg(sug)} kg</span>` : ''}</div>
        ${t.tech ? `<div class="small tech" style="margin-top:6px">${esc(t.tech)}</div>` : ''}${isCur ? `<div class="small mute" style="margin-top:6px">${esc(ex.c[0])} · ${esc(ex.c[1] || '')}</div>` : ''}</div>
        <div class="acts row"><button class="ibtn" data-act="wo-swap" data-b="${bi}" data-i="${ii}" aria-label="Remplacer">${ic('swap')}</button><button class="ibtn" data-act="wo-rmex" data-b="${bi}" data-i="${ii}" aria-label="Retirer">${ic('trash')}</button></div></div>
        <table class="sets"><thead><tr><th>${b.type === 'circuit' ? 'Tour' : 'Série'}</th><th>Préc.</th><th>kg</th><th>${timed ? 'Durée' : 'Reps'}</th><th>RPE</th><th></th></tr></thead><tbody>${rows}</tbody></table>
        <button class="addset" data-act="add-set" data-b="${bi}" data-i="${ii}">+ Ajouter une série</button></div>`;
    }).join('')}</div>`;
  }).join('');
  const nDone = w.blocks.reduce((a, b) => a + b.items.reduce((c, it) => c + it.sets.filter(s => s.done).length, 0), 0);
  const nAll = w.blocks.reduce((a, b) => a + b.items.reduce((c, it) => c + it.sets.length, 0), 0);
  el.innerHTML = `<div class="wohd"><div class="row" style="max-width:1100px;margin:0 auto"><button class="ibtn" data-act="wo-min" aria-label="Réduire">${ic('down')}</button><div class="grow"><b style="font-size:18px">${esc(w.name)}</b><div class="mute small"><span id="woclock">${mmss((Date.now() - w.start) / 1000)}</span> · ${nDone} / ${nAll} séries</div></div><button class="btn ok" data-act="wo-finish">${ic('check')} Terminer</button></div></div>
    <div class="wobody">
      ${w.warmup.length ? `<details class="note" ${nDone ? '' : 'open'}><summary><b>Échauffement</b></summary><ul class="cues">${w.warmup.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}${prevB(w.prevStart)}
      ${blocks || '<div class="empty" style="margin-top:16px">Séance vide : ajoute un exercice.</div>'}
      ${w.finisher ? `<div class="block" style="--bc:var(--warn)"><div class="bh">${ic('flame')} Finisher</div><div class="wex row between wrap"><div><b>${esc(w.finisher.name)}</b><div class="mute small">${w.finisher.ex.map(id => EXERCISES[id].n).join(' + ')}${w.finisher.reps ? ' · ' + esc(w.finisher.reps) : ''}</div></div><button class="btn sm ${w.finDone ? 'ok' : ''}" data-act="fin-done">${ic('check')} ${w.finDone ? 'Fait' : 'Marquer fait'}</button></div></div>` : ''}
      ${prevB(w.cooldown)}
      <div class="row wrap" style="margin-top:18px"><button class="btn" data-act="wo-add">${ic('plus')} Ajouter un exercice</button><button class="btn danger" data-act="wo-cancel">${ic('trash')} Abandonner la séance</button></div>
    </div>`;
  el.scrollTop = sc;
  $$('[data-anim]', el).forEach(a => { const ex = EXERCISES[a.dataset.anim]; if (ex) mountAnim(a, ex); });
}
setInterval(() => { const c = $('#woclock'); if (c && S.active) c.textContent = mmss((Date.now() - S.active.start) / 1000); }, 1000);

/* ---- repos ---- */
let rest = null;
function startRest(sec, label) {
  if (!sec) { $('#restbar').hidden = true; rest = null; return; }
  rest = { end: Date.now() + sec * 1000, total: sec, label: label || '' };
  drawRest();
}
function drawRest() {
  const bar = $('#restbar');
  if (!rest) { bar.hidden = true; return; }
  const left = (rest.end - Date.now()) / 1000;
  if (left <= 0) { rest = null; bar.hidden = true; if (S.settings.sound !== false) beep(990, 0.18, 2); toast('Repos terminé : série suivante !'); return; }
  bar.hidden = false;
  bar.innerHTML = `<div class="big num">${mmss(left)}</div><div class="grow"><div class="lab">Repos</div><div class="small" style="font-weight:600">${esc(rest.label)}</div></div><button class="btn sm" data-act="rest-add" data-v="-15">−15</button><button class="btn sm" data-act="rest-add" data-v="15">+15</button><button class="btn sm pri" data-act="rest-skip">Passer</button><i class="prog" style="width:${Math.max(0, left / rest.total * 100)}%"></i>`;
}
setInterval(() => { if (rest) drawRest(); }, 250);

function setDone(bi, ii, si, force) {
  const w = S.active, b = w.blocks[bi], it = b.items[ii], s = it.sets[si];
  s.done = force ?? !s.done;
  if (s.done) {
    if (s.r === '' || s.r == null) s.r = it.target.time ? it.target.time : it.target.reps ? it.target.reps[0] : '';
    if ((s.w === '' || s.w == null) && si > 0 && it.sets[si - 1].w !== '') s.w = it.sets[si - 1].w;
    // repos : superset → enchaîner ; dernier exercice du bloc → repos du bloc
    const ex = EXERCISES[it.ex];
    if (b.type === 'single') startRest(it.target.rest || b.rest, 'Ensuite : ' + (si + 1 < it.sets.length ? 'série ' + (si + 2) + ' de ' + ex.n : nextName(bi, ii)));
    else if (ii < b.items.length - 1) { startRest(b.type === 'circuit' ? (it.target.rest || 0) : 0); toast('Enchaîne : ' + EXERCISES[b.items[ii + 1].ex].n); }
    else startRest(b.rest, 'Ensuite : ' + (si + 1 < it.sets.length ? (b.type === 'circuit' ? 'tour ' : 'série ') + (si + 2) : nextName(bi, ii)));
  }
  save(false); renderWorkout();
}
function nextName(bi, ii) {
  const w = S.active; const b = w.blocks[bi];
  if (ii + 1 < b.items.length) return EXERCISES[b.items[ii + 1].ex].n;
  const nb = w.blocks[bi + 1]; return nb ? EXERCISES[nb.items[0].ex].n : 'fin de séance';
}

/* ---- chrono circuit / exercice minuté ---- */
let run = null;
function runSteps(steps, title) {
  run = { steps, i: 0, title, paused: false, end: 0, left: 0 };
  startStep(); drawRun();
}
function startStep() {
  const st = run.steps[run.i]; if (!st) return endRun();
  run.end = st.secs ? Date.now() + st.secs * 1000 : 0; run.paused = false;
  if (S.settings.sound !== false) beep(st.type === 'work' ? 1040 : 620, 0.12, st.type === 'work' ? 2 : 1);
}
function drawRun() {
  let el = $('#runner');
  if (!run) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'runner'; document.body.appendChild(el); }
  const st = run.steps[run.i]; if (!st) return;
  const left = st.secs ? (run.paused ? run.left : (run.end - Date.now()) / 1000) : null;
  const ex = st.ex ? EXERCISES[st.ex] : null;
  const nx = run.steps.slice(run.i + 1).find(x => x.type === 'work');
  el.className = 'runner ' + (st.type === 'rest' ? 'rest' : '');
  const key = run.i + (run.paused ? 'p' : '');
  if (el.dataset.k !== key) {
    el.dataset.k = key;
    el.innerHTML = `<div class="mute">${esc(run.title)} · étape ${run.i + 1} / ${run.steps.length}</div>
      <div class="h2">${st.type === 'rest' ? 'Récupération' : esc(st.label)}</div>
      ${ex && st.type === 'work' ? `<div class="anbox" id="runanim"></div>` : ''}
      <div class="big num" id="runclock">${left != null ? Math.ceil(left) : (st.reps || '')}</div>
      ${left == null && st.type === 'work' ? '<div class="mute">répétitions</div>' : ''}
      <div class="mute">${nx ? 'Ensuite : ' + esc(nx.label) : 'Dernière étape'}</div>
      <div class="row wrap" style="justify-content:center;margin-top:10px">
        <button class="btn" data-act="run-stop">${ic('x')} Arrêter</button>
        ${st.secs ? `<button class="btn" data-act="run-pause">${ic(run.paused ? 'play' : 'pause')} ${run.paused ? 'Reprendre' : 'Pause'}</button>` : ''}
        <button class="btn pri" data-act="run-next">${st.secs ? ic('skip') + ' Passer' : ic('check') + ' Fait'}</button></div>`;
    const a = $('#runanim'); if (a && ex) mountAnim(a, ex, 1.15);
  } else if (left != null) { const c = $('#runclock'); if (c) c.textContent = Math.ceil(Math.max(0, left)); }
  if (left != null && !run.paused && left <= 0) nextStep();
}
function nextStep() {
  const st = run.steps[run.i];
  if (st && st.type === 'work' && st.ref) { const [bi, ii, si] = st.ref; const s = S.active.blocks[bi].items[ii].sets[si]; s.done = true; if (!s.r) s.r = st.secs || st.reps || ''; save(false); }
  run.i++;
  if (run.i >= run.steps.length) return endRun();
  startStep(); drawRun();
}
function endRun() { run = null; drawRun(); if (S.settings.sound !== false) beep(1200, 0.25, 3); toast('Bloc terminé !'); renderWorkout(); }
setInterval(() => { if (run) drawRun(); }, 200);
function circuitSteps(bi) {
  const b = S.active.blocks[bi], rounds = Math.max(...b.items.map(it => it.sets.length));
  const steps = [];
  for (let r = 0; r < rounds; r++) {
    b.items.forEach((it, ii) => {
      if (!it.sets[r] || it.sets[r].done) return;
      const ex = EXERCISES[it.ex];
      steps.push({ type: 'work', ex: it.ex, label: ex.n + (rounds > 1 ? ' · tour ' + (r + 1) : ''), secs: it.target.time || 0, reps: it.target.reps ? repsTxt(it.target) : null, ref: [bi, ii, r] });
      const rs = it.target.rest || 0;
      if (rs && !(ii === b.items.length - 1)) steps.push({ type: 'rest', secs: rs, label: 'Récupération' });
    });
    if (r < rounds - 1) steps.push({ type: 'rest', secs: b.tabata ? 10 : b.rest || 60, label: 'Récupération' });
  }
  return steps;
}

function finishWorkout() {
  const w = S.active;
  const exs = [];
  w.blocks.forEach(b => b.items.forEach(it => { const sets = it.sets.filter(s => s.done).map(s => ({ w: s.w === '' ? 0 : +String(s.w).replace(',', '.') || 0, r: +s.r || 0, rpe: s.rpe === '' ? null : +String(s.rpe).replace(',', '.') || null, done: true })); if (sets.length) exs.push({ ex: it.ex, sets, target: { reps: it.target.reps, rpe: it.target.rpe, time: it.target.time }, verdict: evalExercise(it.target, sets) }); }));
  if (!exs.length) { confirmBox('Aucune série validée. Abandonner cette séance sans l’enregistrer ?', () => { S.active = null; save(); closeWorkoutView(); }); return; }
  const prs = [];
  exs.forEach(e => { const before = bestE1RM(S.logs, e.ex); const now = Math.max(...e.sets.map(s => e1rm(s.w, s.r, s.rpe))); if (now > 0 && now > before + 0.01 && before > 0) prs.push({ ex: e.ex, v: now, before }); });
  const log = { id: w.id, date: today(), start: w.start, dur: Math.round((Date.now() - w.start) / 1000), name: w.name, planKey: w.planKey || null, routineId: w.routineId || null, exercises: exs, finisher: w.finisher ? !!w.finDone : null, checkin: w.checkin || null, light: !!w.light, cday: typeof w.cday === 'number' ? w.cday : null };
  S.logs.push(log); S.active = null; rest = null; drawRest(); save(); syncLog(log);
  const el = $('#wo'); if (el) el.remove(); keepAwake(false);
  render();
  const tuneMsg = w.planKey ? retune() : null;
  if (tuneMsg) render();
  summarySheet(log, prs, tuneMsg);
}
const VERDICT = { easy: ['Trop facile', 'ok', 'charge +2,5 % la prochaine fois'], ok: ['Bien dosé', 'acc', 'même charge, vise une répétition de plus'], hard: ['Trop dur', 'red', 'charge −5 % la prochaine fois'] };
function summarySheet(log, prs, tuneMsg) {
  const nSets = log.exercises.reduce((a, e) => a + e.sets.length, 0);
  const judged = log.exercises.filter(e => e.verdict);
  openSheet(`<div class="shd"><div class="grow"><div class="pill ok">${ic('check')} Séance enregistrée</div><h2 class="h1" style="margin-top:8px">${esc(log.name)}</h2></div><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div>
    <div class="grid g4"><div class="stat"><div class="big">${Math.round(log.dur / 60)}</div><div class="lab">minutes</div></div><div class="stat"><div class="big">${nSets}</div><div class="lab">séries</div></div><div class="stat"><div class="big">${fmtT(tonnage(log))}</div><div class="lab">tonnage</div></div><div class="stat"><div class="big">${prs.length}</div><div class="lab">records</div></div></div>
    ${prs.length ? `<h3 class="h3" style="margin-top:18px">${ic('trophy')} Nouveaux records (1RM estimé)</h3><ul class="exlist">${prs.map(p => `<li><span class="n">${EXERCISES[p.ex].n}</span><b>${fmtKg(p.v)} kg</b><span class="mute small">avant ${fmtKg(p.before)}</span></li>`).join('')}</ul>` : ''}
    ${judged.length ? `<h3 class="h3" style="margin-top:18px">Ajustement des charges</h3><ul class="exlist">${judged.map(e => { const v = VERDICT[e.verdict]; return `<li><span class="n">${EXERCISES[e.ex].n}</span><span class="pill ${v[1]}">${v[0]}</span><span class="mute small" style="max-width:40%">${v[2]}</span></li>`; }).join('')}</ul>` : ''}
    ${log.planKey ? `<h3 class="h3" style="margin-top:18px">Comment c’était dans l’ensemble ?</h3><div class="seg" style="margin-top:8px">${[['facile', 'Facile'], ['ok', 'Correct'], ['dur', 'Difficile']].map(([k, l]) => `<button class="${log.feel === k ? 'on' : ''}" data-act="feel" data-id="${log.id}" data-v="${k}">${l}</button>`).join('')}</div><p class="dim tiny" style="margin-top:6px">Ta réponse aide à ajuster le volume du bloc : 2 séances difficiles de suite retirent une série, 3 faciles en ajoutent une.</p>` : ''}
    ${tuneMsg ? `<div class="note" style="border-left:4px solid var(--acc)"><b>${esc(tuneMsg)}</b></div>` : ''}
    <button class="btn pri wide" style="margin-top:18px" data-act="close">Continuer</button>`);
}

/* ================= progrès ================= */
function viewProgress() {
  const logs = S.logs;
  if (!logs.length) return `<h1 class="h1">Progrès</h1><div class="sec empty">Termine ta première séance pour voir tes progrès ici : volume par muscle, tonnage, 1RM estimés et records.</div>`;
  const mon = isoDate(mondayOf(new Date()));
  const wLogs = logs.filter(l => l.date >= mon);
  const vol = musclesVolume(wLogs, true);
  const p = plan(); const cw = curWeek();
  const planned = p && cw >= 0 && cw < p.weeks.length ? musclesVolume(p.weeks[cw].sessions) : null;
  const exIds = [...new Set(logs.flatMap(l => l.exercises.filter(e => e.sets.some(s => s.w > 0)).map(e => e.ex)))];
  if (!ui.prog.ex || !exIds.includes(ui.prog.ex)) ui.prog.ex = exIds[0] || null;
  const records = exIds.map(id => ({ id, v: bestE1RM(logs, id) })).filter(r => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 8);
  const tot = logs.reduce((a, l) => a + tonnage(l), 0);
  return `<div><div class="mute">${logs.length} séances enregistrées</div><h1 class="h1">Progrès</h1></div>
    <div class="sec grid g4"><div class="stat"><div class="big">${wLogs.length}</div><div class="lab">séances cette semaine</div></div><div class="stat"><div class="big">${fmtT(wLogs.reduce((a, l) => a + tonnage(l), 0))}</div><div class="lab">tonnage cette semaine</div></div><div class="stat"><div class="big">${fmtT(tot)}</div><div class="lab">tonnage total</div></div><div class="stat"><div class="big">${Math.round(logs.reduce((a, l) => a + (l.dur || 0), 0) / 3600)} h</div><div class="lab">d’entraînement</div></div></div>
    <div class="sec grid g2">
      <div class="card"><h2 class="h2">Séries par muscle (semaine)</h2><p class="mute small" style="margin:4px 0 14px">Zone verte : 10 à 20 séries, le repère du Manuel ultime pour l’hypertrophie. Séries secondaires comptées pour moitié.${planned ? ' Le chiffre gris est le volume prévu par ton plan.' : ''}</p>
        <div class="bars">${Object.entries(MUSCLES).filter(([k]) => k !== 'cardio').map(([k, n]) => `<div class="mbar"><span class="row" style="gap:6px">${muscleIco(k)}<span>${n.split(' ')[0]}</span></span><span class="tr"><u style="left:${10 / 30 * 100}%;width:${10 / 30 * 100}%"></u><i style="width:${Math.min(100, vol[k] / 30 * 100)}%;background:${vol[k] > 30 ? 'var(--red)' : vol[k] >= 10 ? 'var(--ok)' : 'var(--acc)'}"></i></span><span class="v">${Math.round(vol[k] * 10) / 10}${planned ? `<span class="dim" style="font-size:13px"> /${Math.round(planned[k])}</span>` : ''}</span></div>`).join('')}</div></div>
      <div class="card"><h2 class="h2">Tonnage par semaine</h2><p class="mute small" style="margin:4px 0 10px">Charge × répétitions des séries validées, sur les 12 dernières semaines.</p><div class="chart" data-chart="ton"><svg></svg></div></div>
    </div>
    ${ui.prog.ex ? `<div class="sec card"><div class="row between wrap"><h2 class="h2">1RM estimé</h2><select class="inp" style="width:auto;min-width:240px" data-in="prog-ex" aria-label="Exercice">${exIds.map(id => `<option value="${id}" ${id === ui.prog.ex ? 'selected' : ''}>${EXERCISES[id].n}</option>`).join('')}</select></div><p class="mute small" style="margin:4px 0 10px">Formule d’Epley corrigée par le RPE : charge × (1 + (répétitions + répétitions en réserve) / 30).</p><div class="chart" data-chart="e1rm"><svg></svg></div></div>` : ''}
    ${records.length ? `<div class="sec card"><h2 class="h2">${ic('trophy')} Meilleurs 1RM estimés</h2><ul class="exlist">${records.map(r => `<li><span class="n">${EXERCISES[r.id].n}</span><b>${fmtKg(r.v)} kg</b></li>`).join('')}</ul></div>` : ''}
    <div class="sec"><h2 class="h2" style="margin-bottom:12px">Historique</h2><div class="col">${logs.slice().reverse().map(histRow).join('')}</div></div>`;
}
function drawChart(box) {
  const svg = box.querySelector('svg'); const kind = box.dataset.chart;
  const draw = () => {
    const W = box.clientWidth, H = box.clientHeight; if (!W) return;
    let pts = [];
    if (kind === 'ton') {
      const mon = mondayOf(new Date());
      for (let i = 11; i >= 0; i--) { const a = isoDate(addDays(mon, -7 * i)), b = isoDate(addDays(mon, -7 * i + 7)); pts.push({ x: new Date(a + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), y: S.logs.filter(l => l.date >= a && l.date < b).reduce((s, l) => s + tonnage(l), 0) }); }
    } else {
      const id = ui.prog.ex;
      S.logs.forEach(l => { const e = l.exercises.find(x => x.ex === id); if (e) { const v = Math.max(...e.sets.map(s => e1rm(s.w, s.r, s.rpe))); if (v > 0) pts.push({ x: new Date(l.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), y: v }); } });
    }
    const pl = 44, pr = 10, pt = 14, pb = 26, iw = W - pl - pr, ih = H - pt - pb;
    const max = Math.max(...pts.map(p => p.y), 1) * 1.1;
    const min = kind === 'e1rm' ? Math.max(0, Math.min(...pts.map(p => p.y)) * 0.85) : 0;
    const Y = v => pt + ih - (v - min) / (max - min || 1) * ih;
    const ticks = [0, 0.5, 1].map(f => min + (max - min) * f);
    let s = ticks.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2b3137"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" fill="#8d97a2" font-size="11">${kind === 'ton' ? (v >= 1000 ? Math.round(v / 100) / 10 + 't' : Math.round(v)) : Math.round(v)}</text>`).join('');
    if (kind === 'ton') {
      const bw = iw / pts.length;
      s += pts.map((p, i) => `<rect x="${pl + i * bw + bw * 0.18}" y="${Y(p.y)}" width="${bw * 0.64}" height="${Math.max(0, pt + ih - Y(p.y))}" rx="4" fill="${i === pts.length - 1 ? '#3d8bff' : '#2c4a75'}"/>` + (W > 520 || i % 3 === 2 ? `<text x="${pl + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle" fill="#8d97a2" font-size="10.5">${esc(p.x)}</text>` : '')).join('');
    } else if (pts.length) {
      const X = i => pl + (pts.length === 1 ? iw / 2 : i / (pts.length - 1) * iw);
      s += `<polyline fill="none" stroke="#3d8bff" stroke-width="2.5" points="${pts.map((p, i) => X(i) + ',' + Y(p.y)).join(' ')}"/>` + pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.y)}" r="4" fill="#3d8bff"/>`).join('');
      const step = Math.max(1, Math.ceil(pts.length / (W > 520 ? 8 : 4)));
      s += pts.map((p, i) => i % step === 0 || i === pts.length - 1 ? `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" fill="#8d97a2" font-size="10.5">${esc(p.x)}</text>` : '').join('');
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
  };
  draw();
  if (!box._ro) { box._ro = new ResizeObserver(draw); box._ro.observe(box); }
}
function logSheet(id) {
  const l = S.logs.find(x => x.id === id); if (!l) return;
  openSheet(`<div class="shd"><div class="grow"><div class="mute small">${dateFr(l.date)} · ${Math.round((l.dur || 0) / 60)} min · ${fmtT(tonnage(l))}</div><h2 class="h1">${esc(l.name)}</h2></div><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div>
    ${l.exercises.map(e => `<div class="card" style="margin-top:10px"><b>${EXERCISES[e.ex] ? EXERCISES[e.ex].n : e.ex}</b><div class="row wrap" style="margin-top:6px">${e.sets.map((s, k) => `<span class="pill">${k + 1}. ${s.w ? fmtKg(s.w) + ' kg × ' : ''}${s.r}${EXERCISES[e.ex] && EXERCISES[e.ex].tm ? ' s' : ''}${s.rpe ? ' @' + s.rpe : ''}</span>`).join('')}</div></div>`).join('')}
    <button class="btn danger" style="margin-top:18px" data-act="log-del" data-id="${l.id}">${ic('trash')} Supprimer cette séance</button>`);
}

/* ================= profil ================= */
function viewProfile() {
  const P = S.profile, g = GOALS.find(x => x.id === P.goal), l = LEVELS.find(x => x.id === P.level), sp = { name: sportsTxt(P) };
  const p = plan();
  const mains = [...new Set(p.weeks[0].sessions.flatMap(s => s.blocks.flatMap(b => b.items.map(it => it.ex))))].filter(id => { const e = EXERCISES[id]; return e.k === 'poly' && e.eq.length; }).slice(0, 8);
  const since = S.logs.length - (S.logsAtBackup || 0);
  const syncTxt = { cloud: [ic('cloud'), 'Synchronisé avec ton compte Claude : tes séances te suivent sur tous tes appareils.'], local: [ic('device'), 'Enregistré sur cette tablette. ' + (S.lastBackup ? 'Dernière sauvegarde le ' + new Date(S.lastBackup).toLocaleDateString('fr-FR') + (since > 0 ? ' (' + since + ' séance' + (since > 1 ? 's' : '') + ' depuis).' : '.') : 'Aucune sauvegarde pour l\u2019instant : enregistre un fichier de temps en temps.')], offline: [ic('device'), 'Compte injoignable pour le moment : enregistré sur cet appareil.'], full: [ic('device'), 'Espace du compte plein : enregistré sur cet appareil.'] }[sync.status];
  return `<div class="row between wrap"><div><div class="mute">Ton profil</div><h1 class="h1">Profil et réglages</h1></div><button class="btn pri" data-act="ob-edit">${ic('edit')} Modifier mes réponses</button></div>
    ${installEvt && !isInstalled() ? `<div class="sec card row wrap between" style="border-color:var(--acc)"><div class="row">${ic('device')}<div><b>Installer Forge sur cet appareil</b><div class="mute small">Icône sur l\u2019écran d\u2019accueil, plein écran, fonctionne sans Internet.</div></div></div><button class="btn pri" data-act="install">${ic('down')} Installer</button></div>` : ''}
    <div class="sec grid g2">
      <div class="card"><h2 class="h2">Mon programme</h2><dl class="kv" style="margin-top:12px"><dt>Objectif</dt><dd>${g.name}</dd><dt>Niveau</dt><dd>${l.name}</dd><dt>Sport</dt><dd>${sp.name}${P.comp ? ' · compétition ' + (P.compDate ? 'le ' + dateFr(P.compDate, { day: 'numeric', month: 'long' }) : '') : ' · loisir'}</dd><dt>Matériel</dt><dd>${['pdc', ...P.eq].map(id => EQUIP.find(e => e.id === id).name).join(', ')}</dd><dt>Zones prioritaires</dt><dd>${(P.zones || []).length ? P.zones.map(z => ZONES[z].name).join(', ') : 'Équilibré'}</dd>${P.sex === 'f' ? `<dt>Cycle</dt><dd>${CYCLE_TXT[(P.cycle || {}).mode] || 'Non suivi'}</dd>` : ''}<dt>Jours</dt><dd>${P.days.slice().sort().map(i => DAY_NAMES[i]).join(', ')}</dd><dt>Temps par séance</dt><dd>${durTxt(P.duration || 60)}</dd><dt>Durée</dt><dd>${P.weeks} semaines</dd></dl>
        <div class="field" style="margin-top:14px;max-width:260px"><label for="pstart">Début du programme (lundi)</label><input id="pstart" type="date" class="inp" value="${esc(p.start)}" data-in="p-start"></div>
        ${P.sex === 'f' && (P.cycle || {}).mode && P.cycle.mode !== 'off' ? `<button class="btn sm danger" style="margin-top:12px" data-act="cycle-erase">${ic('trash')} Effacer mes données de cycle</button>` : ''}
        ${Object.keys(S.overrides).length ? `<button class="btn sm" style="margin-top:12px" data-act="reset-ov">${ic('swap')} Annuler mes ${Object.keys(S.overrides).length} remplacements d’exercices</button>` : ''}</div>
      <div class="card"><h2 class="h2">Mes 1RM (facultatif)</h2><p class="mute small" style="margin:4px 0 10px">Si tu connais ta charge maximale sur 1 répétition, les charges en % (objectif force) seront calculées dessus. Sinon, l’appli estime ton 1RM à partir de tes séances.</p>
        ${mains.map(id => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><span class="grow">${EXERCISES[id].n}</span><input class="inp" style="width:110px;text-align:center" inputmode="decimal" placeholder="${bestE1RM(S.logs, id) ? fmtKg(bestE1RM(S.logs, id)) : 'kg'}" value="${esc((P.oneRM || {})[id] || '')}" data-in="p-1rm" data-id="${id}" aria-label="1RM ${esc(EXERCISES[id].n)}"><span class="mute small">kg</span></div>`).join('')}</div>
      <div class="card"><h2 class="h2">Sauvegarde</h2><div class="row" style="margin-top:10px;align-items:flex-start">${syncTxt[0]}<span class="small">${syncTxt[1]}</span></div>
        <div class="row wrap" style="margin-top:14px"><button class="btn sm" data-act="export">${ic('copy')} Exporter</button><button class="btn sm" data-act="import">Importer</button><button class="btn sm" data-act="snd">${S.settings.sound !== false ? 'Son et vibration : activés' : 'Son et vibration : coupés'}</button></div>
        <button class="btn sm danger" style="margin-top:12px" data-act="reset-all">${ic('trash')} Tout effacer</button></div>
      <div class="card"><h2 class="h2">Sur quoi repose l’appli</h2><ul class="cues small mute" style="margin-top:8px">
        <li>Manuel ultime de musculation (Pourcelot, Reiss, Caverne, Albignac) : tableau UKSCA, RPE / % 1RM, volumes, protocoles.</li>
        <li>Programmes Fitmass « Équilibre » 3, 4 et 5 séances et « Super 7 » : cycles de 4 semaines, supersets, tempo, finishers.</li>
        <li>F. Delavier : catalogue d’exercices, programmes par sport, circuits de prévention.</li>
        <li>Cross training « 5 × 9 » : séances de préparation physique des sports de combat.</li>
        <li>Bell et al. 2023 (consensus sur les semaines allégées) et méta-analyse 2022 sur la périodisation.</li></ul></div>
    </div>`;
}

/* ================= feuilles ================= */
function openSheet(html) {
  const o = $('#overlay');
  o.innerHTML = `<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  $$('[data-anim]', o).forEach(el => { const ex = EXERCISES[el.dataset.anim]; if (ex) mountAnim(el, ex); });
}
function closeSheet() { $('#overlay').innerHTML = ''; pickCb = null; }
function confirmBox(msg, yes, label = 'Confirmer') {
  openSheet(`<h2 class="h2">${esc(msg)}</h2><div class="row wrap" style="margin-top:20px"><button class="btn" data-act="close">Annuler</button><button class="btn pri" data-act="confirm-yes">${esc(label)}</button></div>`);
  confirmCb = yes;
}
let confirmCb = null;

/* ================= événements ================= */
const A = {
  go: (el, e) => { e.preventDefault(); location.hash = el.dataset.v; },
  close: () => closeSheet(),
  scrim: (el, e) => { if (e.target === el) closeSheet(); },
  'confirm-yes': () => { const cb = confirmCb; confirmCb = null; closeSheet(); cb && cb(); },
  // questionnaire
  'ob-set': el => {
    const [k, v] = el.dataset.v.split(':'); const d = obDraft().d; d[k] = ['level', 'weeks', 'duration'].includes(k) ? +v : k === 'comp' ? v === '1' : v;
    if (k === 'sex' && !d.zonesTouched) d.zones = v === 'f' ? ZONES_FEMME.slice() : [];
    render();
  },
  'welcome-install': async () => {
    if (installEvt) { const e = installEvt; e.prompt(); let ok = false; try { ok = (await e.userChoice).outcome === 'accepted'; } catch (x) { } installEvt = null; if (ok) ui.installed = true; else ui.installHelp = true; render(); return; }
    ui.installHelp = true; render(); window.scrollTo(0, document.body.scrollHeight);
  },
  'welcome-web': () => { try { localStorage.setItem('forge-welcome', '1'); } catch (e) { } render(); window.scrollTo(0, 0); },
  'ob-sport': el => {
    const d = obDraft().d, v = el.dataset.v;
    if (v === 'aucun') d.sports = ['aucun'];
    else if (d.sports.includes(v)) d.sports = d.sports.filter(x => x !== v);
    else if (d.sports.filter(x => x !== 'aucun').length >= 3) { toast('3 sports maximum'); return; }
    else d.sports = [...d.sports.filter(x => x !== 'aucun'), v];
    d.sport = d.sports[0] || null; render();
  },
  'ob-cyc': el => { obDraft().d.cycle.mode = el.dataset.v; render(); },
  'ob-zone': el => { const d = obDraft().d, v = el.dataset.v; d.zonesTouched = true; d.zones = !v ? [] : d.zones.includes(v) ? d.zones.filter(x => x !== v) : [...d.zones, v]; render(); },
  'ob-eq': el => { const d = obDraft().d, v = el.dataset.v; if (v === 'pdc') return; d.eq = d.eq.includes(v) ? d.eq.filter(x => x !== v) : [...d.eq, v]; render(); },
  'ob-day': el => { const d = obDraft().d, v = +el.dataset.v; d.days = d.days.includes(v) ? d.days.filter(x => x !== v) : [...d.days, v].sort(); render(); },
  'ob-next': () => { obDraft().step++; render(); window.scrollTo(0, 0); },
  'ob-prev': () => { obDraft().step = Math.max(0, obDraft().step - 1); render(); },
  'ob-cancel': () => { ui.ob = null; render(); },
  'ob-edit': () => { ui.ob = null; obDraft(); render(); window.scrollTo(0, 0); },
  'ob-finish': () => {
    const d = obDraft().d;
    const start = d.when === 'next' ? addDays(mondayOf(new Date()), 7) : mondayOf(new Date());
    const changed = !S.profile || ['goal', 'level', 'sports', 'duration', 'days', 'eq', 'zones', 'sex'].some(k => JSON.stringify(S.profile[k]) !== JSON.stringify(d[k]));
    S.profile = { ...d, start: S.profile && !changed && S.profile.start ? S.profile.start : isoDate(start), oneRM: (S.profile && S.profile.oneRM) || {} };
    if (d.sex === 'f' && d.cycle && d.cycle.mode === 'naturel' && d.cycle.last) { S.periods = S.periods || []; if (!S.periods.includes(d.cycle.last)) { S.periods.push(d.cycle.last); S.periods.sort(); } }
    if (d.sex !== 'f' || !d.cycle || d.cycle.mode === 'off') S.periods = [];
    if (changed) { S.overrides = {}; S.skipped = []; S.tune = null; S.deloadAt = []; S.suggestDeload = null; }
    ui.ob = null; ui.planWeek = null; save(); location.hash = 'plan'; view = 'plan'; render(); toast('Programme généré !');
  },
  // plan
  pweek: el => { ui.planWeek = +el.dataset.v; render(); },
  sess: el => sessionSheet(+el.dataset.w, +el.dataset.i),
  'start-plan': el => {
    if (S.active) { toast('Une séance est déjà en cours'); closeSheet(); openWorkout(); return; }
    if (checkinOn()) { checkinSheet(+el.dataset.w, +el.dataset.i); return; }
    startPlanSession(+el.dataset.w, +el.dataset.i, null, false);
  },
  ci: el => { const { v, w, i } = el.dataset; if (v === 'forme') startPlanSession(+w, +i, v, false); else lightChoiceSheet(+w, +i, v); },
  'ci-go': el => startPlanSession(+el.dataset.w, +el.dataset.i, el.dataset.c, el.dataset.v === 'light'),
  'period-start': () => {
    const inp = $('#periodDate'); const d = inp && inp.value ? inp.value : today();
    if (!cyc() || cyc().mode !== 'naturel') return;
    S.periods = S.periods || []; if (!S.periods.includes(d)) { S.periods.push(d); S.periods.sort(); }
    save(); render(); toast('Noté : J1 le ' + dateFr(d, { day: 'numeric', month: 'long' }));
  },
  'cycle-erase': () => confirmBox('Effacer toutes tes données de cycle et arrêter le suivi ?', () => { S.periods = []; S.logs.forEach(l => { delete l.cday; delete l.checkin; }); if (S.profile.cycle) S.profile.cycle = { mode: 'off', last: '', len: 28 }; save(); render(); toast('Données de cycle effacées'); }, 'Effacer'),
  'swap-plan': el => {
    const { w, i, slot, ex, rot } = el.dataset; const cur = EXERCISES[ex];
    picker('Remplacer ' + cur.n, cur.p, id => {
      S.overrides[rot + '-' + i + '-' + slot] = id; save();
      const p = plan(); const weeks = p.weeks.filter(x => Math.floor(x.meso / 2) === +rot);
      toast('Remplacé des semaines ' + (weeks[0].n + 1) + ' à ' + (weeks[weeks.length - 1].n + 1));
      sessionSheet(+w, +i); render();
    });
  },
  'save-routine-from': el => { const s = plan().weeks[+el.dataset.w].sessions[+el.dataset.i]; const r = routineFromSession(s); S.routines.push(r); save(); closeSheet(); toast('Copiée dans « Mes séances »'); if (view === 'seances') render(); },
  'skip-missed': () => confirmBox('Sauter les séances ratées ? Le plan reprend aux dates prévues, sans elles.', () => { skipMissed(); render(); toast('Séances ratées sautées'); }, 'Sauter'),
  'skip-one': el => { const k = el.dataset.k; S.skipped = S.skipped || []; if (S.skipped.includes(k)) S.skipped = S.skipped.filter(x => x !== k); else S.skipped.push(k); save(); _sched = null; closeSheet(); render(); },
  untune: () => { S.tune = { ...(S.tune || {}), vol: 0 }; save(); render(); toast('Ajustement annulé'); },
  'early-deload': () => { S.deloadAt = [...(S.deloadAt || []), curWeek()]; S.suggestDeload = null; S.tune = null; save(); render(); toast('Semaine allégée avancée'); },
  'no-deload': () => { S.suggestDeload = null; save(); render(); },
  feel: el => { const l = S.logs.find(x => x.id === el.dataset.id); if (!l) return; l.feel = el.dataset.v; save(); syncLog(l); const msg = retune(); render(); $$('[data-act=feel]').forEach(b => b.classList.toggle('on', b.dataset.v === l.feel)); if (msg) toast(msg); },
  // bibliothèque
  'lib-m': el => { ui.lib.m = el.dataset.v || null; render(); },
  'lib-mine': el => { ui.lib.mine = el.dataset.v === '1'; render(); },
  ex: el => exSheet(el.dataset.id, { pick: false }),
  pick: el => { const cb = pickCb; if (cb) { closeSheet(); cb(el.dataset.id); } },
  'pick-m': el => { ui.pick.m = el.dataset.v || null; renderPicker(); },
  'pick-all': () => { ui.pick.p = null; renderPicker(); },
  'add-to-routine': el => {
    const id = el.dataset.id;
    openSheet(`<div class="shd"><h2 class="h2 grow">Ajouter ${EXERCISES[id].n} à…</h2><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div><div class="col">${S.routines.map(r => `<button class="hist" data-act="add-r" data-r="${r.id}" data-id="${id}"><b class="grow">${esc(r.name)}</b>${ic('plus')}</button>`).join('')}<button class="btn pri" data-act="add-r" data-r="new" data-id="${id}">${ic('plus')} Nouvelle séance</button></div>`);
  },
  'add-r': el => {
    const id = el.dataset.id, ex = EXERCISES[id];
    const item = { ex: id, sets: 3, reps: ex.tm ? '30 s' : ex.k === 'poly' ? '8-12' : '12-15', rest: ex.k === 'poly' ? 120 : 75, link: false };
    if (el.dataset.r === 'new') { editR = { id: uid(), name: 'Ma séance', items: [item] }; renderRoutineEditor(); return; }
    const r = S.routines.find(x => x.id === el.dataset.r); r.items.push(item); save(); closeSheet(); toast('Ajouté à « ' + r.name + ' »');
  },
  'add-to-active': el => { const id = el.dataset.id; const b = { type: 'single', rest: 90, items: [] }; b.items.push(mkItem({ ex: id, sets: 3, reps: [8, 12], rpe: 8, rest: 90, time: EXERCISES[id].tm ? 30 : null }, b)); S.active.blocks.push(b); save(false); closeSheet(); openWorkout(); },
  // séances perso
  'routine-new': () => routineEditor(null),
  'routine-edit': el => routineEditor(el.dataset.id),
  'routine-del': el => confirmBox('Supprimer cette séance ?', () => { S.routines = S.routines.filter(r => r.id !== el.dataset.id); save(); render(); }, 'Supprimer'),
  'routine-start': el => { if (S.active) { toast('Une séance est déjà en cours'); openWorkout(); return; } startWorkout(woFromRoutine(S.routines.find(r => r.id === el.dataset.id))); },
  'r-add': () => picker('Ajouter un exercice', null, id => { const ex = EXERCISES[id]; editR.items.push({ ex: id, sets: 3, reps: ex.tm ? '30 s' : ex.k === 'poly' ? '8-12' : '12-15', rest: ex.k === 'poly' ? 120 : 75, link: false }); renderRoutineEditor(); }),
  'r-del': el => { editR.items.splice(+el.dataset.k, 1); renderRoutineEditor(); },
  'r-up': el => { const k = +el.dataset.k; if (k > 0) { const a = editR.items; [a[k - 1], a[k]] = [a[k], a[k - 1]]; } renderRoutineEditor(); },
  'r-link': el => { const it = editR.items[+el.dataset.k]; it.link = !it.link; renderRoutineEditor(); },
  'r-save': () => { const i = S.routines.findIndex(r => r.id === editR.id); if (i >= 0) S.routines[i] = editR; else S.routines.push(editR); save(); closeSheet(); toast('Séance enregistrée'); location.hash = 'seances'; view = 'seances'; render(); },
  free: () => { if (S.active) { openWorkout(); return; } startWorkout({ id: uid(), name: 'Séance libre', start: Date.now(), warmup: [], prevStart: [], cooldown: [], blocks: [] }); },
  // séance en cours
  'wo-open': () => openWorkout(),
  'wo-min': () => closeWorkoutView(),
  'set-done': el => setDone(+el.dataset.b, +el.dataset.i, +el.dataset.s),
  'add-set': el => { const it = S.active.blocks[+el.dataset.b].items[+el.dataset.i]; const last = it.sets[it.sets.length - 1]; it.sets.push({ w: last ? last.w : '', r: '', rpe: '', done: false }); save(false); renderWorkout(); },
  'time-set': el => {
    const [bi, ii, si] = [+el.dataset.b, +el.dataset.i, +el.dataset.s]; const it = S.active.blocks[bi].items[ii];
    if (it.sets[si].done) { setDone(bi, ii, si, false); return; }
    runSteps([{ type: 'work', ex: it.ex, label: EXERCISES[it.ex].n, secs: it.target.time, ref: [bi, ii, si] }], EXERCISES[it.ex].n);
  },
  run: el => { const bi = +el.dataset.b; const steps = circuitSteps(bi); if (!steps.length) { toast('Ce bloc est déjà terminé'); return; } runSteps(steps, S.active.blocks[bi].part || 'Circuit'); },
  'run-stop': () => { run = null; drawRun(); renderWorkout(); },
  'run-pause': () => { if (run.paused) { run.end = Date.now() + run.left * 1000; run.paused = false; } else { run.left = (run.end - Date.now()) / 1000; run.paused = true; } $('#runner').dataset.k = ''; drawRun(); },
  'run-next': () => nextStep(),
  'rest-add': el => { if (rest) { rest.end += +el.dataset.v * 1000; rest.total = Math.max(rest.total, (rest.end - Date.now()) / 1000); drawRest(); } },
  'rest-skip': () => { rest = null; drawRest(); },
  'wo-swap': el => { const bi = +el.dataset.b, ii = +el.dataset.i; const it = S.active.blocks[bi].items[ii]; picker('Remplacer ' + EXERCISES[it.ex].n, EXERCISES[it.ex].p, id => { const n = mkItem({ ex: id, ...it.target, sets: it.sets.length }, S.active.blocks[bi]); n.sets = n.sets.map((s, k) => ({ ...s, done: it.sets[k] ? false : false })); S.active.blocks[bi].items[ii] = n; save(false); renderWorkout(); }); },
  'wo-rmex': el => { const bi = +el.dataset.b, ii = +el.dataset.i; const b = S.active.blocks[bi]; b.items.splice(ii, 1); if (!b.items.length) S.active.blocks.splice(bi, 1); else if (b.items.length === 1 && b.type === 'superset') b.type = 'single'; save(false); renderWorkout(); },
  'wo-add': () => picker('Ajouter un exercice', null, id => { A['add-to-active']({ dataset: { id } }); }),
  'fin-done': () => { S.active.finDone = !S.active.finDone; save(false); renderWorkout(); },
  'wo-finish': () => finishWorkout(),
  'wo-cancel': () => confirmBox('Abandonner la séance ? Les séries ne seront pas enregistrées.', () => { S.active = null; rest = null; drawRest(); save(); closeWorkoutView(); }, 'Abandonner'),
  // progrès / historique
  log: el => logSheet(el.dataset.id),
  'log-del': el => confirmBox('Supprimer cette séance de l’historique ?', () => { const l = S.logs.find(x => x.id === el.dataset.id); S.logs = S.logs.filter(x => x.id !== el.dataset.id); save(); if (l) syncLog(l, true); render(); }, 'Supprimer'),
  // profil
  'reset-ov': () => { S.overrides = {}; save(); render(); toast('Exercices d’origine rétablis'); },
  snd: () => { S.settings.sound = S.settings.sound === false; save(); render(); if (S.settings.sound) beep(); },
  export: () => {
    const data = JSON.stringify({ app: 'forge', v: 1, profile: S.profile, overrides: S.overrides, routines: S.routines, logs: S.logs, skipped: S.skipped, tune: S.tune, deloadAt: S.deloadAt, periods: S.periods || [] });
    openSheet(`<div class="shd"><h2 class="h2 grow">Exporter mes données</h2><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div><p class="mute small">Copie ce texte et garde-le dans une note : il contient ton profil, tes séances et ton historique.</p><textarea class="inp" id="exp" readonly>${esc(data)}</textarea><div class="row wrap" style="margin-top:12px"><button class="btn pri" data-act="save-file">${ic('down')} Enregistrer un fichier</button><button class="btn" data-act="copy-exp">${ic('copy')} Copier le texte</button></div><p class="dim tiny" style="margin-top:8px">Le fichier va dans « Téléchargements ». Garde-le dans Google Drive pour ne rien perdre si tu changes de tablette.</p>`);
  },
  'save-file': () => {
    try {
      const blob = new Blob([$('#exp').value], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'forge-sauvegarde-' + today() + '.json';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      S.lastBackup = Date.now(); S.logsAtBackup = S.logs.length; save(); toast('Sauvegarde enregistrée');
    } catch (e) { toast('Enregistrement impossible ici : utilise « Copier le texte »'); }
  },
  install: async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { } installEvt = null; render(); },
  'copy-exp': async () => { try { await navigator.clipboard.writeText($('#exp').value); toast('Copié !'); } catch (e) { $('#exp').select(); toast('Sélectionné : copie-le manuellement'); } },
  import: () => openSheet(`<div class="shd"><h2 class="h2 grow">Importer une sauvegarde</h2><button class="ibtn" data-act="close" aria-label="Fermer">${ic('x')}</button></div><p class="mute small">Choisis ton fichier de sauvegarde, ou colle le texte exporté. Tes données actuelles seront remplacées.</p><label class="btn filebtn" style="margin-bottom:10px">${ic('up')} Choisir un fichier<input type="file" accept=".json,application/json" data-in="imp-file"></label><textarea class="inp" id="imp"></textarea><button class="btn pri" style="margin-top:12px" data-act="do-import">Importer</button>`),
  'do-import': () => {
    try { const d = JSON.parse($('#imp').value); if (d.app !== 'forge' || !d.profile) throw 0; Object.assign(S, { profile: d.profile, overrides: d.overrides || {}, routines: d.routines || [], logs: d.logs || [], skipped: d.skipped || [], tune: d.tune || null, deloadAt: d.deloadAt || [], periods: d.periods || [] }); save(); (d.logs || []).forEach(l => syncLog(l)); closeSheet(); render(); toast('Sauvegarde importée'); }
    catch (e) { toast('Texte invalide : vérifie la copie'); }
  },
  'reset-all': () => confirmBox('Effacer le profil, le programme et tout l’historique ?', () => { const old = S.logs; S = blank(); save(); old.forEach(l => syncLog(l, true)); ui.ob = null; render(); }, 'Tout effacer')
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const f = A[el.dataset.act]; if (!f) return;
  if (el.disabled) return;
  if (el.dataset.act === 'pick' && el.closest('.sheet') && ui.pickDetail) { }
  f(el, e);
});
document.addEventListener('input', e => {
  const el = e.target, k = el.dataset && el.dataset.in; if (!k) return;
  if (k === 'set') { const s = S.active.blocks[+el.dataset.b].items[+el.dataset.i].sets[+el.dataset.s]; s[el.dataset.f] = el.value.replace(',', '.'); save(false); return; }
  if (k === 'lib-q') { ui.lib.q = el.value; $('#libgrid').innerHTML = libFilter(ui.lib).map(x => exCard(x)).join('') || '<div class="empty">Aucun exercice ne correspond.</div>'; return; }
  if (k === 'pick-q') { ui.pick.q = el.value; $('#pickgrid').innerHTML = libFilter(ui.pick).map(x => exCard(x, 'pick')).join('') || '<div class="empty">Aucun exercice.</div>'; return; }
  if (k === 'r-name') { editR.name = el.value; return; }
  if (k === 'r-it') { const it = editR.items[+el.dataset.k]; it[el.dataset.f] = el.dataset.f === 'reps' ? el.value : +el.value; return; }
  if (k === 'ob-comp') { obDraft().d.compDate = el.value; return; }
  if (k === 'ob-cylast') { obDraft().d.cycle.last = el.value; const b = $('[data-act=ob-next]'); if (b && el.value) { b.disabled = false; b.style.opacity = ''; } return; }
  if (k === 'ob-cylen') { obDraft().d.cycle.len = +el.value; return; }
});
document.addEventListener('change', e => {
  const el = e.target, k = el.dataset && el.dataset.in; if (!k) return;
  if (k === 'prog-ex') { ui.prog.ex = el.value; render(); }
  if (k === 'imp-file' && el.files && el.files[0]) { el.files[0].text().then(t => { $('#imp').value = t; A['do-import'](); }).catch(() => toast('Fichier illisible')); }
  if (k === 'p-start' && el.value) { S.profile.start = isoDate(mondayOf(el.value)); save(); render(); toast('Date de début mise à jour'); }
  if (k === 'p-1rm') { S.profile.oneRM = S.profile.oneRM || {}; const v = parseFloat(el.value.replace(',', '.')); if (v > 0) S.profile.oneRM[el.dataset.id] = v; else delete S.profile.oneRM[el.dataset.id]; save(); }
  if (k === 'set') save();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (run) A['run-stop'](); else closeSheet(); } });

function route() {
  const h = (location.hash || '').slice(1);
  view = NAV.some(n => n[0] === h) ? h : 'accueil';
  const wo = $('#wo'); if (wo) wo.remove();
  closeSheet(); render(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();
if (S.active) openWorkout();
initSync();
}
