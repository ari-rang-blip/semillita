/* ===== Semillita de Hábitos v2 — economía de agua y decoraciones ===== */
(() => {
  'use strict';

  const KEY_V2 = 'semillita_habitos_v2';
  const KEY_V1 = 'semillita_habitos_v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Reglas del juego ---------- */
  const STAGES = [
    { n: 1, name: 'Semilla', min: 0 },
    { n: 2, name: 'Brote', min: 100 },
    { n: 3, name: 'Plantita con hojas', min: 250 },
    { n: 4, name: 'Floración', min: 500 }
  ];

  // Los hábitos dan monedas (1 moneda por cada 10 puntos de hábito de la v1).
  const HABITS = {
    gym:   { label: 'Fuiste al gym',            coins: 5, legacyExp: 50 },
    read:  { label: 'Leíste',                   pagesPerCoin: 5 },
    water: { label: 'Tomaste un vaso de agua',  coins: 1, legacyExp: 10 },
    sleep: { label: 'Dormiste temprano',        coins: 3, legacyExp: 30 }
  };

  // El agua de la tienda se convierte en EXP al regar: 1 gota = 1 EXP.
  const PACKS = {
    gotita:   { name: 'Gotita',   cost: 4,  drops: 10,  art: 'art-gotita',   desc: 'Un chorrito para empezar.' },
    regadera: { name: 'Regadera', cost: 15, drops: 45,  art: 'art-regadera', desc: 'Riego para varios días.' },
    lluvia:   { name: 'Lluvia',   cost: 40, drops: 140, art: 'art-lluvia',   desc: 'Un aguacero para crecer rápido.' }
  };

  const DECOS = {
    hongo:     { name: 'Honguito',         cost: 12, art: 'art-hongo',     desc: 'Dos hongos de cartulina junto a la maceta.' },
    mariquita: { name: 'Mariquita',        cost: 18, art: 'art-mariquita', desc: 'Pasea por el borde de la maceta.' },
    luces:     { name: 'Lucecitas',        cost: 25, art: 'art-luces',     desc: 'Una guirnalda que titila suavemente.' },
    maceta:    { name: 'Maceta decorada',  cost: 30, art: 'art-maceta',    desc: 'Festón de papel y florecitas.' }
  };

  const MAX_PAGES = 2000;
  const MAX_LOG = 20000;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  /* ---------- Utilidades ---------- */
  const $ = (id) => document.getElementById(id);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const rand = (a, b) => a + Math.random() * (b - a);
  const plural = (n, one, many) => (n === 1 ? one : many);

  function dayKey(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function prevDay(key) {
    const [y, m, d] = key.split('-').map(Number);
    return dayKey(new Date(y, m - 1, d - 1).getTime());
  }

  function stageFor(exp) {
    let s = STAGES[0];
    for (const st of STAGES) if (exp >= st.min) s = st;
    return s;
  }

  /* ---------- Estado, saneamiento y migración ---------- */
  // Forma del estado v2: { version: 2, baseExp, placed: [ids], log: [entradas] }
  // Cada entrada guarda sus cambios: coins (monedas), drops (gotas) y exp (EXP de la planta).
  // Todo lo demás (saldos, decoraciones compradas, etapa) se calcula a partir del historial.

  function cleanBase(it) {
    const ts = typeof it.ts === 'number' && Number.isFinite(it.ts) ? it.ts : Date.now();
    const day = typeof it.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.day) ? it.day : dayKey(ts);
    const id = typeof it.id === 'string' && it.id ? it.id.slice(0, 40) : uid();
    return { id, ts, day };
  }

  function sanitize(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.log)) return null;
    const list = raw.log.slice(0, MAX_LOG);
    const out = { version: 2, baseExp: 0, placed: [], log: [] };

    // --- Migración de la v1: el EXP que ya tenía la planta pasa a ser su base ---
    if (!(Number(raw.version) >= 2)) {
      let legacyExp = 0;
      for (const it of list) {
        if (!it || typeof it !== 'object' || typeof it.type !== 'string' || !has(HABITS, it.type)) continue;
        const e = { ...cleanBase(it), type: it.type, coins: 0, drops: 0, exp: 0, legacy: true };
        if (it.type === 'read') {
          const pages = Math.floor(Number(it.pages));
          if (!(pages >= 1 && pages <= 100000)) continue;
          e.pages = pages;
          legacyExp += pages * 2;
        } else {
          legacyExp += HABITS[it.type].legacyExp;
        }
        out.log.push(e);
      }
      out.baseExp = legacyExp;
      return out;
    }

    // --- v2: se vuelve a reproducir el historial para validar la economía ---
    out.baseExp = Math.max(0, Math.min(10000000, Math.floor(Number(raw.baseExp)) || 0));
    let coins = 0, drops = 0, pagesTotal = 0;
    const owned = new Set();

    for (const it of list) {
      if (!it || typeof it !== 'object' || typeof it.type !== 'string') continue;
      const t = it.type;
      const e = { ...cleanBase(it), type: t, coins: 0, drops: 0, exp: 0 };

      if (has(HABITS, t)) {
        if (t === 'read') {
          const pages = Math.floor(Number(it.pages));
          if (!(pages >= 1 && pages <= 100000)) continue;
          e.pages = pages;
        }
        if (it.legacy === true) {
          e.legacy = true;
        } else if (t === 'read') {
          const per = HABITS.read.pagesPerCoin;
          e.coins = Math.floor((pagesTotal + e.pages) / per) - Math.floor(pagesTotal / per);
          pagesTotal += e.pages;
        } else {
          e.coins = HABITS[t].coins;
        }
      } else if (t === 'pack') {
        if (typeof it.pack !== 'string' || !has(PACKS, it.pack)) continue;
        const p = PACKS[it.pack];
        if (coins < p.cost) continue;
        e.pack = it.pack; e.coins = -p.cost; e.drops = p.drops;
      } else if (t === 'deco') {
        if (typeof it.deco !== 'string' || !has(DECOS, it.deco) || owned.has(it.deco)) continue;
        const d = DECOS[it.deco];
        if (coins < d.cost) continue;
        owned.add(it.deco);
        e.deco = it.deco; e.coins = -d.cost;
      } else if (t === 'irrigate') {
        const n = Math.floor(Number(it.amount));
        if (!(n >= 1 && n <= 100000) || n > drops) continue;
        e.amount = n; e.drops = -n; e.exp = n;
      } else {
        continue;
      }
      coins += e.coins;
      drops += e.drops;
      out.log.push(e);
    }

    const placed = Array.isArray(raw.placed) ? raw.placed : [...owned];
    out.placed = [...new Set(placed.filter((id) => typeof id === 'string' && owned.has(id)))];
    return out;
  }

  function parseStored(key) {
    try {
      const txt = localStorage.getItem(key);
      return txt ? sanitize(JSON.parse(txt)) : null;
    } catch (e) { return null; }
  }

  let migratedFromV1 = false;
  function loadState() {
    let s = parseStored(KEY_V2);
    if (s) return s;
    s = parseStored(KEY_V1);          // migración automática (la clave v1 se conserva como copia)
    if (s) { migratedFromV1 = s.baseExp > 0 || s.log.length > 0; return s; }
    return { version: 2, baseExp: 0, placed: [], log: [] };
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(KEY_V2, JSON.stringify(state));
      return true;
    } catch (e) {
      toast('No se pudo guardar en este dispositivo. Exporta un respaldo por si acaso.');
      return false;
    }
  }

  /* ---------- Cálculos derivados ---------- */
  function totalsOf(s) {
    let coins = 0, drops = 0, exp = s.baseExp;
    for (const e of s.log) { coins += e.coins; drops += e.drops; exp += e.exp; }
    return { coins, drops, exp };
  }
  const totals = () => totalsOf(state);
  const ownedSet = () => new Set(state.log.filter((e) => e.type === 'deco').map((e) => e.deco));
  const pagesTotal = () => state.log.reduce((s, e) => s + (e.type === 'read' && !e.legacy ? e.pages : 0), 0);
  const lastEntry = () => state.log[state.log.length - 1];
  const canUndo = () => { const e = lastEntry(); return !!e && !e.legacy; };

  /* ---------- Referencias DOM ---------- */
  const el = {
    coinChip: $('coinChip'), coinTotal: $('coinTotal'), dropChip: $('dropChip'), dropTotal: $('dropTotal'),
    expChip: $('expChip'), expTotal: $('expTotal'),
    stageName: $('stageName'), bar: $('bar'), barFill: $('barFill'), nextText: $('nextText'), steps: $('steps'),
    layerPlant: $('layerPlant'), stageWrap: $('stageWrap'), floaties: $('floaties'), banner: $('banner'),
    fx: $('fx'), ambient: $('ambient'),
    gSeed: $('g-seed'), gSprout: $('g-sprout'), gPlant: $('g-plant'), gFlowers: $('g-flowers'),
    todaySummary: $('todaySummary'), lastTag: $('lastTag'), lastText: $('lastText'), lastMeta: $('lastMeta'), repeatBtn: $('repeatBtn'),
    todayGym: $('todayGym'), todayPages: $('todayPages'), todayWater: $('todayWater'), todaySleep: $('todaySleep'),
    glasses: $('glasses'), pagesInput: $('pagesInput'), pagesPreview: $('pagesPreview'), pagesHint: $('pagesHint'),
    dropsCount: $('dropsCount'), amountChips: $('amountChips'), waterBtn: $('waterBtn'), decoToggles: $('decoToggles'),
    stExp: $('stExp'), stStage: $('stStage'), stCoins: $('stCoins'), stDrops: $('stDrops'), stDecos: $('stDecos'),
    stStreak: $('stStreak'), legacyNote: $('legacyNote'),
    logList: $('logList'), undoBtn: $('undoBtn'),
    exportBtn: $('exportBtn'), importBtn: $('importBtn'), importFile: $('importFile'),
    shop: $('shop'), shopCoins: $('shopCoins'), shopWater: $('shopWater'), shopDecor: $('shopDecor'), shopClose: $('shopClose'),
    toast: $('toast')
  };

  const ui = { tab: 'habits', amount: '10', shopTab: 'water', shopOpen: false, busy: false };

  /* ---------- Textos ---------- */
  function describe(e) {
    switch (e.type) {
      case 'read': return `Leíste ${e.pages} ${plural(e.pages, 'página', 'páginas')}`;
      case 'pack': return `Compraste ${PACKS[e.pack].name}`;
      case 'deco': return `Compraste ${DECOS[e.deco].name}`;
      case 'irrigate': return `Regaste con ${e.amount} ${plural(e.amount, 'gota', 'gotas')}`;
      default: return HABITS[e.type].label;
    }
  }
  function amountLabel(e) {
    if (e.legacy) return 'Progreso previo';
    const parts = [];
    if (e.coins) parts.push(`${e.coins > 0 ? '+' : '−'}${Math.abs(e.coins)} mon.`);
    if (e.type === 'pack') parts.push(`+${e.drops} gotas`);
    if (e.type === 'irrigate') parts.push(`+${e.exp} EXP`);
    return parts.join(' · ') || '+0 mon.';
  }
  const timeLabel = (ts) => new Date(ts).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  /* ---------- Render ---------- */
  let shownExp = 0;
  let tweenId = 0;

  function tweenNumber(to) {
    cancelAnimationFrame(tweenId);
    const from = shownExp;
    if (reduceMotion || from === to) { shownExp = to; el.expTotal.textContent = to; return; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 600);
      shownExp = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      el.expTotal.textContent = shownExp;
      if (t < 1) tweenId = requestAnimationFrame(step);
    };
    tweenId = requestAnimationFrame(step);
  }

  function todayStats() {
    const today = dayKey();
    const s = { gym: 0, sleep: 0, water: 0, pages: 0, coins: 0 };
    for (const e of state.log) {
      if (e.day !== today || !has(HABITS, e.type)) continue;
      if (e.type === 'read') s.pages += e.pages; else s[e.type] += 1;
      s.coins += e.coins;
    }
    return s;
  }

  function buildGlasses() {
    for (let i = 0; i < 8; i++) {
      const g = document.createElement('span');
      g.className = 'glass';
      el.glasses.appendChild(g);
    }
    const more = document.createElement('span');
    more.className = 'more';
    more.hidden = true;
    el.glasses.appendChild(more);
  }

  function renderHeader() {
    const T = totals();
    el.coinTotal.textContent = T.coins;
    el.dropTotal.textContent = T.drops;
  }

  function renderPlant() {
    const exp = totals().exp;
    const stage = stageFor(exp);
    const next = STAGES[stage.n];

    tweenNumber(exp);
    el.stageName.textContent = `Etapa ${stage.n}: ${stage.name}`;

    let pct = 100;
    if (next) {
      pct = ((exp - stage.min) / (next.min - stage.min)) * 100;
      el.nextText.textContent = `Faltan ${next.min - exp} EXP para ${next.name} (${exp - stage.min} de ${next.min - stage.min})`;
    } else {
      el.nextText.textContent = '¡Floración completa! Sigue regando para mantenerla radiante.';
    }
    pct = Math.max(0, Math.min(100, pct));
    el.barFill.style.width = Math.max(pct, 3) + '%';
    el.bar.setAttribute('aria-valuenow', String(Math.round(pct)));

    el.steps.querySelectorAll('li').forEach((li) => {
      const n = Number(li.dataset.n);
      li.classList.toggle('done', n < stage.n);
      li.classList.toggle('current', n === stage.n);
      if (n === stage.n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });

    el.gSeed.classList.toggle('on', stage.n === 1);
    el.gSprout.classList.toggle('on', stage.n === 2);
    el.gPlant.classList.toggle('on', stage.n >= 3);
    el.gFlowers.classList.toggle('on', stage.n === 4);
  }

  function amountToUse() {
    const drops = totals().drops;
    return ui.amount === 'all' ? drops : Math.min(Number(ui.amount), drops);
  }

  function renderWater() {
    const drops = totals().drops;
    el.dropsCount.textContent = drops;
    el.amountChips.querySelectorAll('.amt').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.amt === ui.amount)));
    el.waterBtn.textContent = drops > 0 ? `Regar con ${amountToUse()} ${plural(amountToUse(), 'gota', 'gotas')}` : 'Sin gotas: ir a la Tiendita';
  }

  function renderDecor() {
    const owned = ownedSet();
    const placed = new Set(state.placed);
    Object.keys(DECOS).forEach((id) => {
      const g = $('g-deco-' + id);
      if (g) g.classList.toggle('on', owned.has(id) && placed.has(id));
    });

    el.decoToggles.textContent = '';
    const mine = Object.keys(DECOS).filter((id) => owned.has(id));
    if (!mine.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Aún no tienes decoraciones. Pásate por la Tiendita.';
      el.decoToggles.appendChild(li);
      return;
    }
    for (const id of mine) {
      const on = placed.has(id);
      const li = document.createElement('li');
      li.innerHTML = `<svg class="deco-art" aria-hidden="true"><use href="#${DECOS[id].art}"/></svg>
        <span class="name">${DECOS[id].name}<span class="state">${on ? 'Colocada en el invernadero' : 'Guardada'}</span></span>`;
      const sw = document.createElement('button');
      sw.className = 'switch';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', String(on));
      sw.setAttribute('aria-label', `Mostrar ${DECOS[id].name}`);
      sw.dataset.deco = id;
      li.appendChild(sw);
      el.decoToggles.appendChild(li);
    }
  }

  function renderHabits() {
    const t = todayStats();
    el.todayGym.textContent = `Hoy: ${t.gym}`;
    el.todaySleep.textContent = `Hoy: ${t.sleep}`;
    el.todayPages.textContent = `Hoy: ${t.pages} págs.`;
    el.todayWater.textContent = `Hoy: ${t.water} ${plural(t.water, 'vaso', 'vasos')}`;
    el.glasses.querySelectorAll('.glass').forEach((g, i) => g.classList.toggle('full', i < t.water));
    const more = el.glasses.querySelector('.more');
    more.hidden = t.water <= 8;
    more.textContent = `+${Math.max(0, t.water - 8)}`;

    el.todaySummary.textContent = t.coins > 0
      ? `Hoy sumaste ${t.coins} ${plural(t.coins, 'moneda', 'monedas')}.`
      : 'Aún no has ganado monedas hoy.';

    const last = lastEntry();
    if (!last) {
      el.lastTag.className = 'tag';
      el.lastText.textContent = 'Todavía no hay registros';
      el.lastMeta.textContent = 'Marca un hábito para empezar.';
      el.repeatBtn.disabled = true;
    } else {
      el.lastTag.className = `tag ${last.legacy ? 'legacy' : last.type}`;
      el.lastText.textContent = describe(last);
      el.lastMeta.textContent = `${timeLabel(last.ts)} · ${amountLabel(last)}`;
      el.repeatBtn.disabled = !(has(HABITS, last.type) && !last.legacy);
    }
    updatePagesPreview();
  }

  function streakInfo() {
    const days = new Set(state.log.filter((e) => has(HABITS, e.type)).map((e) => e.day));
    let streak = 0;
    let d = dayKey();
    if (!days.has(d)) d = prevDay(d);
    while (days.has(d)) { streak++; d = prevDay(d); }
    return { days: days.size, streak };
  }

  function renderProfile() {
    const T = totals();
    const stage = stageFor(T.exp);
    el.stExp.textContent = T.exp;
    el.stStage.textContent = stage.name;
    el.stCoins.textContent = T.coins;
    el.stDrops.textContent = T.drops;
    el.stDecos.textContent = `${ownedSet().size}/${Object.keys(DECOS).length}`;
    const { streak } = streakInfo();
    el.stStreak.textContent = `${streak} ${plural(streak, 'día', 'días')}`;
    if (state.baseExp > 0) {
      el.legacyNote.hidden = false;
      el.legacyNote.textContent = `Tu planta conserva ${state.baseExp} EXP de la versión anterior.`;
    } else {
      el.legacyNote.hidden = true;
    }

    el.logList.textContent = '';
    const last = state.log.slice(-8).reverse();
    if (!last.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Aún no hay registros. Marca tu primer hábito.';
      el.logList.appendChild(li);
    } else {
      for (const e of last) {
        const li = document.createElement('li');
        const tag = document.createElement('span');
        tag.className = `tag ${e.legacy ? 'legacy' : e.type}`;
        const txt = document.createElement('div');
        txt.className = 'txt';
        const main = document.createElement('span');
        main.textContent = describe(e);
        const time = document.createElement('time');
        time.textContent = timeLabel(e.ts);
        txt.append(main, time);
        const amt = document.createElement('span');
        amt.className = 'h-exp';
        amt.textContent = amountLabel(e);
        li.append(tag, txt, amt);
        el.logList.appendChild(li);
      }
    }
    el.undoBtn.disabled = !canUndo();
  }

  function render(opts = {}) {
    renderHeader();
    if (!opts.skipPlant) renderPlant();
    renderWater();
    renderDecor();
    renderHabits();
    renderProfile();
    if (ui.shopOpen) renderShop();
  }

  /* ---------- Pestañas ---------- */
  function setTab(name) {
    ui.tab = name;
    document.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    document.querySelectorAll('.view').forEach((v) => {
      const show = v.id === 'view-' + name;
      v.hidden = !show;
      if (show && !reduceMotion) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
    });
    window.scrollTo(0, 0);
  }

  /* ---------- Avisos ---------- */
  let toastTimer = 0;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2800);
  }

  /* ---------- Efectos ---------- */
  function restartClass(node, cls) {
    node.classList.remove(cls);
    void node.getBoundingClientRect();
    node.classList.add(cls);
  }
  function svgEl(name, attrs) {
    const n = document.createElementNS(SVG_NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function floatAt(anchor, text) {
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'float-pop';
    f.textContent = text;
    f.style.left = (r.left + r.width / 2) + 'px';
    f.style.top = (r.top + 4) + 'px';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  }
  function popChip(chip) {
    if (!reduceMotion) restartClass(chip, 'pop');
  }

  const STAR = 'M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4Z';
  const SPARK_COLORS = ['#f6d27a', '#fff8ea', '#f4b9c1', '#cdbbe8', '#c5d6bf'];

  function spawnSpark(x, y, dx, dy, opts = {}) {
    const g = svgEl('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
    const kind = opts.petal
      ? svgEl('ellipse', { rx: 3.2, ry: 6, fill: opts.color })
      : opts.dot
        ? svgEl('circle', { r: rand(1.6, 2.8), fill: opts.color })
        : svgEl('path', { d: STAR, fill: opts.color });
    kind.setAttribute('class', 'spark');
    kind.style.setProperty('--dx', dx.toFixed(1) + 'px');
    kind.style.setProperty('--dy', dy.toFixed(1) + 'px');
    kind.style.setProperty('--s', (opts.scale || 1).toFixed(2));
    kind.style.setProperty('--r', rand(-180, 180).toFixed(0) + 'deg');
    kind.style.setProperty('--dur', (opts.dur || 1).toFixed(2) + 's');
    g.appendChild(kind);
    el.fx.appendChild(g);
    setTimeout(() => g.remove(), (opts.dur || 1) * 1000 + 150);
  }

  function plantCenter() {
    const n = stageFor(totals().exp).n;
    return { x: 160, y: n === 1 ? 222 : n === 2 ? 180 : n === 3 ? 150 : 120 };
  }

  function bump() {
    if (reduceMotion) return;
    restartClass(el.layerPlant, 'bounce');
    restartClass(el.expChip, 'pop');
  }

  // Destellos y "+EXP" al regar
  function gainFx(amount) {
    bump();
    if (reduceMotion) return;
    const c = plantCenter();
    const n = Math.min(10, 4 + Math.floor(amount / 15));
    for (let i = 0; i < n; i++) {
      spawnSpark(c.x + rand(-26, 26), c.y + rand(-12, 16), rand(-34, 34), rand(-70, -30), {
        color: SPARK_COLORS[(Math.random() * SPARK_COLORS.length) | 0],
        dot: i % 2 === 0, scale: rand(.6, 1), dur: rand(.8, 1.3)
      });
    }
    const f = document.createElement('div');
    f.className = 'floaty';
    f.textContent = `+${amount} EXP`;
    f.style.setProperty('--x', rand(-24, 24).toFixed(0) + 'px');
    el.floaties.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  }

  // Gotitas que caen sobre la maceta
  function rainFx(amount) {
    if (reduceMotion) return;
    const n = Math.min(16, 5 + Math.floor(amount / 6));
    for (let i = 0; i < n; i++) {
      const x = rand(120, 200);
      const g = svgEl('g', { transform: `translate(${x.toFixed(1)} 30)` });
      const d = svgEl('path', { d: 'M0 -7 C0 -7 -5 0 -5 3.5 A5 5 0 0 0 5 3.5 C5 0 0 -7 0 -7Z', fill: i % 3 ? '#7fb3cf' : '#a9d0e4', class: 'rain' });
      d.style.setProperty('--dl', (i * 0.045).toFixed(2) + 's');
      d.style.setProperty('--fall', (rand(170, 195)).toFixed(0) + 'px');
      g.appendChild(d);
      el.fx.appendChild(g);
      setTimeout(() => g.remove(), 1500);
    }
  }

  // Destellos al subir de etapa
  function levelUpFx(stage) {
    el.banner.textContent = `¡Etapa ${stage.n}: ${stage.name}!`;
    el.banner.classList.remove('show');
    void el.banner.offsetWidth;
    el.banner.classList.add('show');
    setTimeout(() => el.banner.classList.remove('show'), 2700);
    if (reduceMotion) return;

    const c = plantCenter();
    const ring = svgEl('circle', { cx: c.x, cy: c.y, r: 22, class: 'ring' });
    el.fx.appendChild(ring);
    setTimeout(() => ring.remove(), 1100);
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24 + rand(-.15, .15);
      const d = rand(60, 120);
      spawnSpark(c.x, c.y, Math.cos(a) * d, Math.sin(a) * d, {
        color: SPARK_COLORS[(Math.random() * SPARK_COLORS.length) | 0], scale: rand(.9, 1.6), dur: rand(1, 1.6)
      });
    }
    for (let i = 0; i < 10; i++) {
      spawnSpark(c.x + rand(-30, 30), c.y + rand(-20, 10), rand(-60, 60), rand(20, 90), {
        color: i % 2 ? '#f4b9c1' : '#cdbbe8', petal: true, scale: 1, dur: rand(1.4, 2.2)
      });
    }
  }

  function buildAmbient() {
    if (reduceMotion) return;
    const colors = ['#f4b9c1', '#cdbbe8', '#f9d9a0', '#fff8ea'];
    for (let i = 0; i < 7; i++) {
      const p = svgEl('ellipse', {
        cx: rand(20, 300).toFixed(0), cy: -10, rx: 2.6, ry: 4.6, fill: colors[i % colors.length], class: 'amb'
      });
      p.style.setProperty('--t', rand(14, 24).toFixed(1) + 's');
      p.style.setProperty('--dl', (-rand(0, 20)).toFixed(1) + 's');
      p.style.setProperty('--dx', rand(-60, 60).toFixed(0) + 'px');
      el.ambient.appendChild(p);
    }
  }

  /* ---------- Acciones: hábitos ---------- */
  function addHabit(type, pages, anchor) {
    const ts = Date.now();
    const entry = { id: uid(), type, day: dayKey(ts), ts, coins: 0, drops: 0, exp: 0 };
    if (type === 'read') {
      const per = HABITS.read.pagesPerCoin;
      const before = pagesTotal();
      entry.pages = pages;
      entry.coins = Math.floor((before + pages) / per) - Math.floor(before / per);
    } else {
      entry.coins = HABITS[type].coins;
    }
    state.log.push(entry);
    saveState();
    render();
    popChip(el.coinChip);
    if (entry.coins > 0) {
      floatAt(anchor, `+${entry.coins} ${plural(entry.coins, 'moneda', 'monedas')}`);
    } else {
      const left = HABITS.read.pagesPerCoin - (pagesTotal() % HABITS.read.pagesPerCoin);
      toast(`Lectura registrada. Te ${plural(left, 'falta', 'faltan')} ${left} ${plural(left, 'página', 'páginas')} para la siguiente moneda.`);
    }
  }

  function registerReading(anchor) {
    const pages = Math.floor(Number(el.pagesInput.value));
    if (!Number.isFinite(pages) || pages < 1 || pages > MAX_PAGES) {
      toast(`Escribe cuántas páginas leíste (de 1 a ${MAX_PAGES}).`);
      el.pagesInput.focus();
      return;
    }
    addHabit('read', pages, anchor);
    el.pagesInput.value = '';
    updatePagesPreview();
  }

  function updatePagesPreview() {
    const per = HABITS.read.pagesPerCoin;
    const P = pagesTotal();
    const v = Math.floor(Number(el.pagesInput.value));
    const valid = v > 0 && v <= MAX_PAGES;
    const gain = valid ? Math.floor((P + v) / per) - Math.floor(P / per) : 0;
    el.pagesPreview.textContent = `+${gain} ${plural(gain, 'moneda', 'monedas')}`;
    const rest = valid ? (P + v) % per : P % per;
    el.pagesHint.textContent = valid && rest === 0
      ? '¡Con esas páginas completas una moneda!'
      : `Llevas ${rest} de ${per} páginas para la siguiente moneda.`;
  }

  function repeatLast() {
    const last = lastEntry();
    if (!last || last.legacy || !has(HABITS, last.type)) return;
    addHabit(last.type, last.pages, el.repeatBtn);
  }

  /* ---------- Acciones: riego y tienda ---------- */
  function irrigate() {
    if (ui.busy) return;
    const T = totals();
    if (T.drops < 1) {
      toast('No tienes gotas. Compra agua en la Tiendita.');
      openShop('water');
      return;
    }
    const amount = amountToUse();
    const before = stageFor(T.exp);
    const ts = Date.now();
    state.log.push({ id: uid(), type: 'irrigate', day: dayKey(ts), ts, amount, coins: 0, drops: -amount, exp: amount });
    saveState();
    ui.busy = true;
    el.waterBtn.disabled = true;
    render({ skipPlant: true });
    popChip(el.dropChip);
    rainFx(amount);

    setTimeout(() => {
      ui.busy = false;
      el.waterBtn.disabled = false;
      renderPlant();
      gainFx(amount);
      const after = stageFor(totals().exp);
      if (after.n > before.n) levelUpFx(after);
    }, reduceMotion ? 0 : 750);
  }

  function buyPack(id) {
    if (!has(PACKS, id)) return;
    const p = PACKS[id];
    if (totals().coins < p.cost) { toast('Te faltan monedas para ese pack.'); return; }
    const ts = Date.now();
    state.log.push({ id: uid(), type: 'pack', pack: id, day: dayKey(ts), ts, coins: -p.cost, drops: p.drops, exp: 0 });
    saveState();
    render();
    popChip(el.dropChip);
    popChip(el.coinChip);
    toast(`${p.name}: +${p.drops} gotas para regar.`);
  }

  function buyDeco(id) {
    if (!has(DECOS, id)) return;
    const d = DECOS[id];
    if (ownedSet().has(id)) return;
    if (totals().coins < d.cost) { toast('Te faltan monedas para esa decoración.'); return; }
    const ts = Date.now();
    state.log.push({ id: uid(), type: 'deco', deco: id, day: dayKey(ts), ts, coins: -d.cost, drops: 0, exp: 0 });
    if (!state.placed.includes(id)) state.placed.push(id);
    saveState();
    render();
    popChip(el.coinChip);
    toast(`${d.name} ya está en tu invernadero.`);
  }

  function togglePlaced(id) {
    if (!ownedSet().has(id)) return;
    const i = state.placed.indexOf(id);
    if (i >= 0) state.placed.splice(i, 1); else state.placed.push(id);
    saveState();
    renderDecor();
  }

  /* ---------- Tiendita ---------- */
  function renderShop() {
    const T = totals();
    const owned = ownedSet();
    el.shopCoins.textContent = T.coins;

    el.shopWater.innerHTML = Object.entries(PACKS).map(([id, p]) => {
      const ok = T.coins >= p.cost;
      return `<article class="item">
        <svg class="item-art" aria-hidden="true"><use href="#${p.art}"/></svg>
        <div><h3>${p.name}</h3><p>${p.desc}</p><p><b>+${p.drops} gotas</b> (${p.drops} EXP)</p></div>
        <div class="item-buy">
          <span class="price"><svg aria-hidden="true"><use href="#ico-coin"/></svg>${p.cost}</span>
          <button class="btn blue" data-buy-pack="${id}" ${ok ? '' : 'disabled'}>${ok ? 'Comprar' : `Faltan ${p.cost - T.coins}`}</button>
        </div>
      </article>`;
    }).join('');

    el.shopDecor.innerHTML = Object.entries(DECOS).map(([id, d]) => {
      const has_ = owned.has(id);
      const ok = T.coins >= d.cost;
      const label = has_ ? 'Ya la tienes' : ok ? 'Comprar' : `Faltan ${d.cost - T.coins}`;
      return `<article class="item">
        <svg class="item-art" aria-hidden="true"><use href="#${d.art}"/></svg>
        <div><h3>${d.name}</h3><p>${d.desc}</p></div>
        <div class="item-buy">
          <span class="price"><svg aria-hidden="true"><use href="#ico-coin"/></svg>${d.cost}</span>
          <button class="btn lilac" data-buy-deco="${id}" ${has_ || !ok ? 'disabled' : ''}>${label}</button>
        </div>
      </article>`;
    }).join('');
  }

  function setShopTab(name) {
    ui.shopTab = name;
    document.querySelectorAll('[data-shoptab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.shoptab === name)));
    el.shopWater.hidden = name !== 'water';
    el.shopDecor.hidden = name !== 'decor';
  }

  let lastFocus = null;
  function openShop(tab) {
    lastFocus = document.activeElement;
    ui.shopOpen = true;
    setShopTab(tab === 'decor' ? 'decor' : 'water');
    renderShop();
    el.shop.hidden = false;
    document.body.classList.add('modal-open');
    el.shopClose.focus();
  }
  function closeShop() {
    ui.shopOpen = false;
    el.shop.hidden = true;
    document.body.classList.remove('modal-open');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  /* ---------- Deshacer ---------- */
  function undoLast() {
    if (!canUndo()) return;
    const before = stageFor(totals().exp).n;
    const removed = state.log.pop();
    const owned = ownedSet();
    state.placed = state.placed.filter((id) => owned.has(id));
    saveState();
    render();
    if (stageFor(totals().exp).n !== before) bump();
    toast(`Deshecho: ${describe(removed)}`);
  }

  /* ---------- Respaldo ---------- */
  function exportBackup() {
    const T = totals();
    const payload = {
      app: 'semillita_habitos',
      storageKey: KEY_V2,
      version: 2,
      exportedAt: new Date().toISOString(),
      summary: { exp: T.exp, coins: T.coins, drops: T.drops },
      baseExp: state.baseExp,
      placed: state.placed,
      log: state.log
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `semillita-respaldo-${dayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Respaldo exportado.');
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => toast('No se pudo leer el archivo.');
    reader.onload = () => {
      let raw = null, parsed = null;
      try { raw = JSON.parse(String(reader.result)); parsed = sanitize(raw); } catch (e) { parsed = null; }
      if (!parsed) { toast('Ese archivo no es un respaldo válido de Semillita.'); return; }
      const wasV1 = !(Number(raw.version) >= 2);
      const cur = totals();
      const inc = totalsOf(parsed);
      const ok = window.confirm(
        `Se reemplazarán tus datos actuales (${state.log.length} registros, ${cur.exp} EXP, ${cur.coins} monedas) ` +
        `por los del respaldo (${parsed.log.length} registros, ${inc.exp} EXP, ${inc.coins} monedas).` +
        (wasV1 ? '\n\nEs un respaldo de la versión anterior: se convertirá automáticamente y su EXP quedará en tu planta.' : '') +
        '\n\n¿Continuar?'
      );
      if (!ok) return;
      state = parsed;
      saveState();
      render();
      toast(wasV1 ? 'Respaldo antiguo restaurado y convertido.' : 'Respaldo restaurado.');
    };
    reader.readAsText(file);
  }

  /* ---------- Eventos ---------- */
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

  document.querySelectorAll('[data-habit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.habit;
      if (type === 'read') registerReading(btn); else addHabit(type, undefined, btn);
    });
  });
  el.repeatBtn.addEventListener('click', repeatLast);
  el.pagesInput.addEventListener('input', updatePagesPreview);
  el.pagesInput.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); registerReading(el.pagesInput); }
  });

  el.amountChips.addEventListener('click', (ev) => {
    const b = ev.target.closest('.amt');
    if (!b) return;
    ui.amount = b.dataset.amt;
    renderWater();
  });
  el.waterBtn.addEventListener('click', irrigate);
  el.decoToggles.addEventListener('click', (ev) => {
    const sw = ev.target.closest('.switch');
    if (sw) togglePlaced(sw.dataset.deco);
  });

  document.querySelectorAll('[data-open-shop]').forEach((b) => b.addEventListener('click', () => openShop(b.dataset.openShop)));
  el.shop.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-close]')) { closeShop(); return; }
    const tab = ev.target.closest('[data-shoptab]');
    if (tab) { setShopTab(tab.dataset.shoptab); return; }
    const bp = ev.target.closest('[data-buy-pack]');
    if (bp) { buyPack(bp.dataset.buyPack); return; }
    const bd = ev.target.closest('[data-buy-deco]');
    if (bd) buyDeco(bd.dataset.buyDeco);
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ui.shopOpen) closeShop(); });

  el.undoBtn.addEventListener('click', undoLast);
  el.exportBtn.addEventListener('click', exportBackup);
  el.importBtn.addEventListener('click', () => el.importFile.click());
  el.importFile.addEventListener('change', () => {
    importBackup(el.importFile.files[0]);
    el.importFile.value = '';
  });

  /* ---------- Inicio ---------- */
  buildGlasses();
  buildAmbient();
  setTab('habits');
  render();
  saveState();
  if (migratedFromV1) {
    toast(`Tu progreso anterior se migró: ${state.baseExp} EXP ya están en tu planta.`);
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
