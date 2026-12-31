/* ===== Semillita de Hábitos v4.0.2 — nuevo hábito: Tomar medicina ===== */
(() => {
  'use strict';

  const KEY_V3 = 'semillita_habitos_v3';
  const KEY_V2 = 'semillita_habitos_v2';
  const KEY_V1 = 'semillita_habitos_v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  /* ---------- Reglas del juego ---------- */
  const STAGES = [
    { n: 1, name: 'Semilla', min: 0 },
    { n: 2, name: 'Brote', min: 100 },
    { n: 3, name: 'Plantita con hojas', min: 250 },
    { n: 4, name: 'Floración', min: 500 }
  ];

  // Hábitos de monedas fijas, y hábitos por acumulación (per = unidad por moneda).
  const HABITS = {
    gym:     { label: 'Fuiste al gym',              coins: 5, legacyExp: 50 },
    read:    { label: 'Leíste',                     per: 5,  unitSingular: 'página', unitPlural: 'páginas' },
    water:   { label: 'Tomaste un vaso de agua',    coins: 1, legacyExp: 10 },
    sleep:   { label: 'Dormiste temprano',          coins: 3, legacyExp: 30 },
    study:   { label: 'Estudiaste',                 per: 15, unitSingular: 'minuto', unitPlural: 'minutos' },
    nophone: { label: 'Desconectaste del teléfono', per: 20, unitSingular: 'minuto', unitPlural: 'minutos' },
    medicina: { label: 'Tomaste tu medicina',       coins: 4 }
  };

  const PACKS = {
    gotita:   { name: 'Gotita',   cost: 4,  drops: 10,  art: 'art-gotita',   desc: 'Un chorrito para empezar.' },
    regadera: { name: 'Regadera', cost: 15, drops: 45,  art: 'art-regadera', desc: 'Riego para varios días.' },
    lluvia:   { name: 'Lluvia',   cost: 40, drops: 140, art: 'art-lluvia',   desc: 'Un aguacero para crecer rápido.' }
  };

  const DECOS = {
    hongo:     { name: 'Honguito',        cost: 12, art: 'art-hongo',     desc: 'Dos hongos de cartulina junto a la maceta.' },
    mariquita: { name: 'Mariquita',       cost: 18, art: 'art-mariquita', desc: 'Pasea por el borde de la maceta.' },
    luces:     { name: 'Lucecitas',       cost: 25, art: 'art-luces',     desc: 'Una guirnalda que titila suavemente.' },
    maceta:    { name: 'Maceta decorada', cost: 30, art: 'art-maceta',    desc: 'Festón de papel y florecitas.' }
  };

  const ADOPT_COST = 25;
  const MAX_PLANTS = 4;

  // Especies adoptables en la Tiendita ("clasica" es la planta migrada y no se vende).
  const SPECIES_SHOP = {
    girasol:   { name: 'Girasol',   art: 'seed-girasol' },
    tulipan:   { name: 'Tulipán',   art: 'seed-tulipan' },
    suculenta: { name: 'Suculenta', art: 'seed-suculenta' },
    lavanda:   { name: 'Lavanda',   art: 'seed-lavanda' }
  };

  // Paleta de pétalos de la floración (etapa 4) por especie.
  const SPECIES_PALETTE = {
    clasica:   { floA: { p1: '#cdbbe8', p2: '#e6dcf5' }, floB: { p1: '#f9d9a0', p2: '#fcecc9' }, floHero: { p1: '#f4b9c1', p2: '#fbd9de' } },
    girasol:   { floA: { p1: '#f2c36b', p2: '#fbe8b8' }, floB: { p1: '#e7b44a', p2: '#f6d27a' }, floHero: { p1: '#f6d27a', p2: '#fcecc9' } },
    tulipan:   { floA: { p1: '#d65c4a', p2: '#f0a898' }, floB: { p1: '#c8714f', p2: '#e8a98a' }, floHero: { p1: '#e0677a', p2: '#f6c3cd' } },
    suculenta: { floA: { p1: '#7fa67f', p2: '#b9d3ae' }, floB: { p1: '#6f9272', p2: '#a9c8a0' }, floHero: { p1: '#9bb59a', p2: '#c5d6bf' } },
    lavanda:   { floA: { p1: '#cdbbe8', p2: '#e6dcf5' }, floB: { p1: '#8f78b8', p2: '#cdbbe8' }, floHero: { p1: '#b6a1d6', p2: '#e6dcf5' } }
  };

  // Guardianas del invernadero: 4 especies, cada una con su propia silueta.
  const GUARDIANS = {
    escarabajo: { label: 'Escarabajo',           sym: 'guardian-escarabajo' },
    polilla:    { label: 'Polilla',              sym: 'guardian-polilla' },
    musgo:      { label: 'Hada',     sym: 'guardian-musgo' },
    maceta:     { label: 'Monstruo', sym: 'guardian-maceta' }
  };
  const PAPER_COLORS = {
    terracota: { label: 'Terracota', a: '#d98a68', b: '#b8643f' },
    salvia:    { label: 'Salvia',    a: '#9bb59a', b: '#6f9272' },
    lavanda:   { label: 'Lavanda',   a: '#cdbbe8', b: '#8f78b8' },
    miel:      { label: 'Miel',      a: '#f6d27a', b: '#e0a63a' },
    cielo:     { label: 'Cielo',     a: '#a9d0e4', b: '#5d93b1' }
  };

  const MAX_PAGES = 2000;
  const MAX_LOG = 20000;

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

  /* ---------- Saneamiento, validación y migración ---------- */
  function cleanBase(it) {
    const ts = typeof it.ts === 'number' && Number.isFinite(it.ts) ? it.ts : Date.now();
    const day = typeof it.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.day) ? it.day : dayKey(ts);
    const id = typeof it.id === 'string' && it.id ? it.id.slice(0, 40) : uid();
    return { id, ts, day };
  }

  function cleanProfile(p) {
    if (!p || typeof p !== 'object') return null;
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, 24) : '';
    if (!name) return null;
    const gardenRaw = typeof p.garden === 'string' ? p.garden.trim().slice(0, 32) : '';
    const species = has(GUARDIANS, p.species) ? p.species : 'musgo';
    const color = has(PAPER_COLORS, p.color) ? p.color : 'salvia';
    return { name, garden: gardenRaw || `Invernadero de ${name}`, species, color };
  }

  function sanitize(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.log)) return null;
    const list = raw.log.slice(0, MAX_LOG);

    /* --- v1: todo pasa a ser progreso heredado, sin economía --- */
    if (!(Number(raw.version) >= 2)) {
      let legacyExp = 0;
      const outLog = [];
      for (const it of list) {
        if (!it || typeof it !== 'object' || typeof it.type !== 'string' || !has(HABITS, it.type)) continue;
        const e = { ...cleanBase(it), type: it.type, coins: 0, drops: 0, exp: 0, legacy: true };
        if (it.type === 'read') {
          const pages = Math.floor(Number(it.pages));
          if (!(pages >= 1 && pages <= 100000)) continue;
          e.pages = pages; e.amount = pages;
          legacyExp += pages * 2;
        } else {
          legacyExp += HABITS[it.type].legacyExp || 0;
        }
        outLog.push(e);
      }
      const starterId = 'p1';
      return {
        version: 3, profile: null, starterId,
        plantsMeta: { [starterId]: { name: 'Mi primera plantita', species: 'clasica' } },
        plantOrder: [starterId], activePlantId: starterId,
        baseExp: { [starterId]: legacyExp }, placed: [], shelf: [], log: outLog
      };
    }

    /* --- v2 y v3: se reproduce el historial completo para validar la economía --- */
    const starterId = (raw.plantsMeta && typeof raw.plantsMeta === 'object' &&
      Array.isArray(raw.plantOrder) && typeof raw.plantOrder[0] === 'string' && raw.plantOrder[0]) || 'p1';
    const starterRaw = raw.plantsMeta && raw.plantsMeta[starterId];
    const starterSpecies = (starterRaw && has(SPECIES_PALETTE, starterRaw.species)) ? starterRaw.species : 'clasica';
    const starterName = (starterRaw && typeof starterRaw.name === 'string' && starterRaw.name.trim())
      ? starterRaw.name.trim().slice(0, 24) : 'Mi primera plantita';

    const plantsMeta = { [starterId]: { name: starterName, species: starterSpecies } };
    const plantOrder = [starterId];

    const rb = raw.baseExp;
    const starterBase = Math.max(0, Math.min(10000000, Math.floor(
      typeof rb === 'number' ? rb : (rb && typeof rb === 'object' ? Number(rb[starterId]) : 0)
    ) || 0));
    const baseExp = { [starterId]: starterBase };
    const runningExp = { [starterId]: starterBase };

    let coins = 0, drops = 0, freeAdoptsUsed = 0;
    let pagesTotal = 0, studyTotal = 0, nophoneTotal = 0;
    const owned = new Set();
    const shelf = [];
    const outLog = [];

    for (const it of list) {
      if (!it || typeof it !== 'object' || typeof it.type !== 'string') continue;
      const t = it.type;
      const e = { ...cleanBase(it), type: t, coins: 0, drops: 0, exp: 0 };

      if (has(HABITS, t)) {
        const rule = HABITS[t];
        if (rule.per) {
          const amt = Math.floor(Number(it.amount ?? it.pages));
          if (!(amt >= 1 && amt <= 100000)) continue;
          e.amount = amt;
          if (t === 'read') e.pages = amt;
          if (it.legacy === true) {
            e.legacy = true;
          } else {
            const ref = t === 'read' ? pagesTotal : t === 'study' ? studyTotal : nophoneTotal;
            e.coins = Math.floor((ref + amt) / rule.per) - Math.floor(ref / rule.per);
            if (t === 'read') pagesTotal += amt; else if (t === 'study') studyTotal += amt; else nophoneTotal += amt;
          }
        } else if (it.legacy === true) {
          e.legacy = true;
        } else {
          e.coins = rule.coins;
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
        owned.add(it.deco); e.deco = it.deco; e.coins = -d.cost;
      } else if (t === 'irrigate') {
        const pid = (typeof it.plantId === 'string' && plantsMeta[it.plantId]) ? it.plantId : starterId;
        const n = Math.floor(Number(it.amount));
        if (!(n >= 1 && n <= 100000) || n > drops) continue;
        e.plantId = pid; e.amount = n; e.drops = -n; e.exp = n;
        runningExp[pid] = (runningExp[pid] || 0) + n;
      } else if (t === 'adopt') {
        if (plantOrder.length >= MAX_PLANTS) continue;
        if (typeof it.species !== 'string' || !has(SPECIES_SHOP, it.species)) continue;
        const floraciones = [...plantOrder, ...shelf].filter((id) => stageFor(runningExp[id] || 0).n === 4).length;
        const free = (floraciones - freeAdoptsUsed) > 0;
        const cost = free ? 0 : ADOPT_COST;
        if (cost > 0 && coins < cost) continue;
        const pid = (typeof it.plantId === 'string' && it.plantId && !plantsMeta[it.plantId]) ? it.plantId : uid();
        const name = (typeof it.name === 'string' && it.name.trim()) ? it.name.trim().slice(0, 24) : SPECIES_SHOP[it.species].name;
        if (free) freeAdoptsUsed++;
        e.plantId = pid; e.species = it.species; e.name = name; e.coins = -cost; e.free = free;
        plantsMeta[pid] = { name, species: it.species };
        plantOrder.push(pid);
        baseExp[pid] = 0;
        runningExp[pid] = 0;
      } else if (t === 'shelve') {
        const pid = typeof it.plantId === 'string' ? it.plantId : '';
        if (!pid || !plantsMeta[pid] || shelf.includes(pid) || !plantOrder.includes(pid)) continue;
        if (plantOrder.length <= 1) continue;
        if (stageFor(runningExp[pid] || 0).n !== 4) continue;
        const name = (typeof it.name === 'string' && it.name.trim()) ? it.name.trim().slice(0, 24) : plantsMeta[pid].name;
        e.plantId = pid; e.name = name;
        plantOrder.splice(plantOrder.indexOf(pid), 1);
        shelf.push(pid);
      } else {
        continue;
      }
      coins += e.coins; drops += e.drops;
      outLog.push(e);
    }

    const activePlantId = (typeof raw.activePlantId === 'string' && plantsMeta[raw.activePlantId] && plantOrder.includes(raw.activePlantId))
      ? raw.activePlantId : plantOrder[plantOrder.length - 1];
    const placedRaw = Array.isArray(raw.placed) ? raw.placed : [...owned];
    const placed = [...new Set(placedRaw.filter((id) => typeof id === 'string' && owned.has(id)))];

    return { version: 3, profile: cleanProfile(raw.profile), starterId, plantsMeta, plantOrder, activePlantId, baseExp, placed, shelf, log: outLog };
  }

  function parseStored(key) {
    try {
      const txt = localStorage.getItem(key);
      return txt ? sanitize(JSON.parse(txt)) : null;
    } catch (e) { return null; }
  }

  let migratedFrom = null;
  function loadState() {
    let s = parseStored(KEY_V3);
    if (s) return s;
    s = parseStored(KEY_V2);
    if (s) { migratedFrom = 'v2'; return s; }
    s = parseStored(KEY_V1);
    if (s) { migratedFrom = 'v1'; return s; }
    const id = 'p1';
    return {
      version: 3, profile: null, starterId: id,
      plantsMeta: { [id]: { name: 'Mi primera plantita', species: 'clasica' } },
      plantOrder: [id], activePlantId: id, baseExp: { [id]: 0 }, placed: [], shelf: [], log: []
    };
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(KEY_V3, JSON.stringify(state));
      return true;
    } catch (e) {
      toast('No se pudo guardar en este dispositivo. Exporta un respaldo por si acaso.');
      return false;
    }
  }

  /* ---------- Cálculos derivados ---------- */
  function totalsOf(s) {
    let coins = 0, drops = 0;
    for (const e of s.log) { coins += e.coins; drops += e.drops; }
    return { coins, drops };
  }
  const totals = () => totalsOf(state);
  const ownedSet = () => new Set(state.log.filter((e) => e.type === 'deco').map((e) => e.deco));
  const plantExp = (id) => (state.baseExp[id] || 0) + state.log.reduce((s, e) => s + (e.type === 'irrigate' && e.plantId === id ? e.exp : 0), 0);
  const accumTotal = (type) => state.log.reduce((s, e) => s + (e.type === type && !e.legacy ? (e.amount ?? e.pages ?? 0) : 0), 0);
  const lastEntry = () => state.log[state.log.length - 1];
  const canUndo = () => { const e = lastEntry(); return !!e && !e.legacy; };

  function adoptAvailability() {
    const floraciones = [...state.plantOrder, ...state.shelf].filter((id) => stageFor(plantExp(id)).n === 4).length;
    const freeUsed = state.log.filter((e) => e.type === 'adopt' && e.free).length;
    return { free: Math.max(0, floraciones - freeUsed), atMax: state.plantOrder.length >= MAX_PLANTS };
  }

  /* ---------- Referencias DOM ---------- */
  const el = {
    coinChip: $('coinChip'), coinTotal: $('coinTotal'), dropChip: $('dropChip'), dropTotal: $('dropTotal'),
    expChip: $('expChip'), expTotal: $('expTotal'),
    stageName: $('stageName'), bar: $('bar'), barFill: $('barFill'), nextText: $('nextText'), steps: $('steps'),
    layerPlant: $('layerPlant'), stageWrap: $('stageWrap'), floaties: $('floaties'), banner: $('banner'),
    fx: $('fx'), ambient: $('ambient'),
    gSeed: $('g-seed'), gSprout: $('g-sprout'), gPlant: $('g-plant'), gFlowers: $('g-flowers'),
    floA: $('floA'), floB: $('floB'), floHero: $('floHero'),
    potTabs: $('potTabs'), adoptBtn: $('adoptBtn'), plantNameInput: $('plantNameInput'), shelveBtn: $('shelveBtn'),
    invMacetas: $('invMacetas'), invEstante: $('invEstante'), shelfGrid: $('shelfGrid'),
    companionUse: $('companionUse'),
    todaySummary: $('todaySummary'), lastTag: $('lastTag'), lastText: $('lastText'), lastMeta: $('lastMeta'), repeatBtn: $('repeatBtn'),
    todayGym: $('todayGym'), todayPages: $('todayPages'), todayWater: $('todayWater'), todaySleep: $('todaySleep'),
    todayMedicina: $('todayMedicina'),
    todayStudy: $('todayStudy'), todayNophone: $('todayNophone'),
    glasses: $('glasses'), pagesInput: $('pagesInput'), pagesPreview: $('pagesPreview'), pagesHint: $('pagesHint'),
    studyInput: $('studyInput'), studyPreview: $('studyPreview'), studyHint: $('studyHint'),
    nophoneInput: $('nophoneInput'), nophonePreview: $('nophonePreview'), nophoneHint: $('nophoneHint'),
    dropsCount: $('dropsCount'), amountChips: $('amountChips'), waterBtn: $('waterBtn'), decoToggles: $('decoToggles'),
    stExp: $('stExp'), stStage: $('stStage'), stCoins: $('stCoins'), stDrops: $('stDrops'), stPlants: $('stPlants'),
    stShelf: $('stShelf'), stDecos: $('stDecos'), stStreak: $('stStreak'), legacyNote: $('legacyNote'),
    calPrev: $('calPrev'), calNext: $('calNext'), calMonthLabel: $('calMonthLabel'), calGrid: $('calGrid'),
    calMonthActive: $('calMonthActive'), calStreak: $('calStreak'), calBest: $('calBest'),
    logList: $('logList'), undoBtn: $('undoBtn'),
    exportBtn: $('exportBtn'), importBtn: $('importBtn'), importFile: $('importFile'),
    shop: $('shop'), shopCoins: $('shopCoins'), shopWater: $('shopWater'), shopSeeds: $('shopSeeds'), shopDecor: $('shopDecor'), shopClose: $('shopClose'),
    welcome: $('welcome'), welcomeAvatarUse: $('welcomeAvatarUse'), welcomeName: $('welcomeName'), welcomeGarden: $('welcomeGarden'),
    welcomeSpecies: $('welcomeSpecies'), welcomeColor: $('welcomeColor'), welcomeStart: $('welcomeStart'),
    profileAvatarUse: $('profileAvatarUse'), profileName: $('profileName'), profileGarden: $('profileGarden'),
    profileSpecies: $('profileSpecies'), profileColor: $('profileColor'), profileSave: $('profileSave'),
    toast: $('toast')
  };

  const ui = {
    tab: 'habits', amount: '10', shopTab: 'water', shopOpen: false, busy: false, invTab: 'macetas',
    welcome: { species: 'musgo', color: 'salvia' },
    profileEdit: { species: 'musgo', color: 'salvia' },
    cal: { y: new Date().getFullYear(), m: new Date().getMonth() }
  };

  /* ---------- Textos ---------- */
  function describe(e) {
    switch (e.type) {
      case 'read': return `Leíste ${e.amount} ${plural(e.amount, 'página', 'páginas')}`;
      case 'study': return `Estudiaste ${e.amount} ${plural(e.amount, 'minuto', 'minutos')}`;
      case 'nophone': return `Desconectaste ${e.amount} ${plural(e.amount, 'minuto', 'minutos')}`;
      case 'pack': return `Compraste ${PACKS[e.pack].name}`;
      case 'deco': return `Compraste ${DECOS[e.deco].name}`;
      case 'adopt': return `Adoptaste a ${e.name}`;
      case 'shelve': return `Moviste a ${e.name} al estante`;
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
    if (e.type === 'adopt' && e.free) parts.push('gratis');
    if (e.type === 'shelve') parts.push('maceta liberada');
    return parts.join(' · ') || '+0 mon.';
  }
  const timeLabel = (ts) => new Date(ts).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const speciesIcon = (species) => (species === 'clasica' ? 'ico-garden' : 'seed-' + species);

  /* ---------- Render: numerito con rebote ---------- */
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
    const s = { gym: 0, sleep: 0, water: 0, pages: 0, study: 0, nophone: 0, medicina: 0, coins: 0 };
    for (const e of state.log) {
      if (e.day !== today || !has(HABITS, e.type)) continue;
      if (e.type === 'read') s.pages += e.amount;
      else if (e.type === 'study') s.study += e.amount;
      else if (e.type === 'nophone') s.nophone += e.amount;
      else s[e.type] += 1;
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

  function applyAvatarTo(useEl, species, color) {
    if (!useEl) return;
    useEl.setAttribute('href', '#' + (GUARDIANS[species] ? GUARDIANS[species].sym : 'guardian-musgo'));
    const c = PAPER_COLORS[color] || PAPER_COLORS.salvia;
    const root = useEl.ownerSVGElement;
    if (root) { root.style.setProperty('--ga', c.a); root.style.setProperty('--gb', c.b); }
  }

  function renderCompanion() {
    if (state.profile) applyAvatarTo(el.companionUse, state.profile.species, state.profile.color);
  }

  function setVars(node, c) {
    if (!node || !c) return;
    node.style.setProperty('--p1', c.p1);
    node.style.setProperty('--p2', c.p2);
  }

  function renderPlant() {
    const meta = state.plantsMeta[state.activePlantId] || { name: '', species: 'clasica' };
    const pal = SPECIES_PALETTE[meta.species] || SPECIES_PALETTE.clasica;
    setVars(el.floA, pal.floA); setVars(el.floB, pal.floB); setVars(el.floHero, pal.floHero);

    const exp = plantExp(state.activePlantId);
    const stage = stageFor(exp);
    const next = STAGES[stage.n];

    tweenNumber(exp);
    el.stageName.textContent = `Etapa ${stage.n}: ${stage.name}`;
    if (document.activeElement !== el.plantNameInput) el.plantNameInput.value = meta.name;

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

    el.shelveBtn.hidden = stage.n !== 4;
    el.shelveBtn.disabled = stage.n === 4 && state.plantOrder.length <= 1;
  }

  function renderPotTabs() {
    el.potTabs.textContent = '';
    for (const id of state.plantOrder) {
      const meta = state.plantsMeta[id];
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pot'; b.setAttribute('role', 'tab'); b.dataset.plant = id;
      b.setAttribute('aria-selected', String(id === state.activePlantId));
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 60 60'); svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG_NS, 'use'); use.setAttribute('href', '#' + speciesIcon(meta.species));
      svg.appendChild(use);
      const span = document.createElement('span'); span.textContent = meta.name;
      b.append(svg, span);
      el.potTabs.appendChild(b);
    }
    const { free, atMax } = adoptAvailability();
    el.adoptBtn.disabled = atMax;
    el.adoptBtn.textContent = atMax ? 'Invernadero lleno (4/4)' : free > 0 ? 'Adoptar una plantita (¡gratis!)' : `Adoptar una plantita (${ADOPT_COST})`;
  }

  function setInvTab(name) {
    ui.invTab = name;
    document.querySelectorAll('[data-invtab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.invtab === name)));
    el.invMacetas.hidden = name !== 'macetas';
    el.invEstante.hidden = name !== 'estante';
    if (name === 'estante') renderShelf();
  }

  function renderShelf() {
    el.shelfGrid.textContent = '';
    if (!state.shelf.length) {
      const p = document.createElement('p');
      p.className = 'shelf-empty';
      p.textContent = 'Aún no hay plantitas en el estante. Cuando una llegue a Floración, podrás mudarla aquí.';
      el.shelfGrid.appendChild(p);
      return;
    }
    state.shelf.forEach((id, i) => {
      const meta = state.plantsMeta[id];
      const item = document.createElement('div');
      item.className = 'shelf-item';
      item.tabIndex = 0;
      item.setAttribute('role', 'button');
      item.setAttribute('aria-label', `Ver detalle de ${meta.name}`);
      item.dataset.shelfId = id;

      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'shelf-item-art'); svg.setAttribute('viewBox', '0 0 60 60'); svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG_NS, 'use'); use.setAttribute('href', '#' + speciesIcon(meta.species));
      svg.appendChild(use);

      const plank = document.createElement('div'); plank.className = 'shelf-plank';
      const name = document.createElement('span'); name.className = 'shelf-name'; name.textContent = meta.name;

      const arrows = document.createElement('div'); arrows.className = 'shelf-arrows';
      const left = document.createElement('button');
      left.type = 'button'; left.className = 'shelf-arrow'; left.textContent = '◀';
      left.dataset.shelfMove = 'left'; left.dataset.shelfId = id; left.disabled = i === 0;
      left.setAttribute('aria-label', `Mover ${meta.name} a la izquierda`);
      const right = document.createElement('button');
      right.type = 'button'; right.className = 'shelf-arrow'; right.textContent = '▶';
      right.dataset.shelfMove = 'right'; right.dataset.shelfId = id; right.disabled = i === state.shelf.length - 1;
      right.setAttribute('aria-label', `Mover ${meta.name} a la derecha`);
      arrows.append(left, right);

      item.append(svg, plank, name, arrows);
      el.shelfGrid.appendChild(item);
    });
  }

  function shelfInspect(id) {
    const meta = state.plantsMeta[id];
    if (!meta) return;
    const entry = state.log.find((e) => e.type === 'shelve' && e.plantId === id);
    const speciesName = SPECIES_SHOP[meta.species] ? SPECIES_SHOP[meta.species].name : 'Clásica';
    const when = entry ? timeLabel(entry.ts) : '';
    toast(`${meta.name} · ${speciesName}${when ? ' · en el estante desde ' + when : ''}`);
  }

  function moveShelfItem(id, dir) {
    const i = state.shelf.indexOf(id);
    if (i < 0) return;
    const j = dir === 'left' ? i - 1 : i + 1;
    if (j < 0 || j >= state.shelf.length) return;
    [state.shelf[i], state.shelf[j]] = [state.shelf[j], state.shelf[i]];
    saveState();
    renderShelf();
  }

  function shelveActivePlant() {
    const pid = state.activePlantId;
    if (state.plantOrder.length <= 1) { toast('Necesitas al menos una plantita activa en tus macetas.'); return; }
    if (stageFor(plantExp(pid)).n !== 4) return;
    const name = state.plantsMeta[pid].name;
    const ts = Date.now();
    state.log.push({ id: uid(), type: 'shelve', day: dayKey(ts), ts, plantId: pid, name, coins: 0, drops: 0, exp: 0 });
    state.plantOrder = state.plantOrder.filter((x) => x !== pid);
    state.shelf.push(pid);
    state.activePlantId = state.plantOrder[state.plantOrder.length - 1];
    saveState();
    render();
    toast(`${name} se mudó al estante. Ya puedes adoptar otra plantita en su lugar.`);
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
    el.todayMedicina.textContent = `Hoy: ${t.medicina}`;
    el.todayPages.textContent = `Hoy: ${t.pages} págs.`;
    el.todayWater.textContent = `Hoy: ${t.water} ${plural(t.water, 'vaso', 'vasos')}`;
    el.todayStudy.textContent = `Hoy: ${t.study} min`;
    el.todayNophone.textContent = `Hoy: ${t.nophone} min`;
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
    updateAccumPreview('read', el.pagesInput, el.pagesPreview, el.pagesHint);
    updateAccumPreview('study', el.studyInput, el.studyPreview, el.studyHint);
    updateAccumPreview('nophone', el.nophoneInput, el.nophonePreview, el.nophoneHint);
  }

  function activeDaySet() {
    return new Set(state.log.filter((e) => has(HABITS, e.type)).map((e) => e.day));
  }

  function bestStreakOf(daysSet) {
    if (!daysSet.size) return 0;
    const arr = [...daysSet].sort();
    let best = 1, run = 1;
    for (let i = 1; i < arr.length; i++) {
      const prev = new Date(arr[i - 1] + 'T00:00:00');
      const cur = new Date(arr[i] + 'T00:00:00');
      const diff = Math.round((cur - prev) / 86400000);
      run = diff === 1 ? run + 1 : 1;
      if (run > best) best = run;
    }
    return best;
  }

  function streakInfo() {
    const daysSet = activeDaySet();
    let streak = 0;
    let d = dayKey();
    if (!daysSet.has(d)) d = prevDay(d);
    while (daysSet.has(d)) { streak++; d = prevDay(d); }
    return { days: daysSet.size, streak, best: bestStreakOf(daysSet), daysSet };
  }

  const MONTH_NAMES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const mondayIndex = (jsDay) => (jsDay + 6) % 7;

  function renderCalendar() {
    try {
      const { daysSet, streak, best } = streakInfo();
      const { y, m } = ui.cal;
      el.calMonthLabel.textContent = `${MONTH_NAMES[m][0].toUpperCase()}${MONTH_NAMES[m].slice(1)} ${y}`;

      const todayKey = dayKey();
      const now = new Date();
      el.calNext.disabled = y === now.getFullYear() && m === now.getMonth();

      el.calGrid.textContent = '';
      const lead = mondayIndex(new Date(y, m, 1).getDay());
      for (let i = 0; i < lead; i++) {
        const span = document.createElement('span');
        span.className = 'cal-day empty';
        el.calGrid.appendChild(span);
      }
      let monthActive = 0;
      const total = daysInMonth(y, m);
      for (let day = 1; day <= total; day++) {
        const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const active = daysSet.has(key);
        if (active) monthActive++;
        const span = document.createElement('span');
        span.className = 'cal-day' + (active ? ' active' : '') + (key === todayKey ? ' today' : '');
        span.textContent = String(day);
        el.calGrid.appendChild(span);
      }
      el.calMonthActive.textContent = monthActive;
      el.calStreak.textContent = `${streak} ${plural(streak, 'día', 'días')}`;
      el.calBest.textContent = `${best} ${plural(best, 'día', 'días')}`;
    } catch (err) {
      // No dejamos el calendario a medio pintar: si algo falla, lo decimos
      // claramente en vez de mostrar números sueltos o estadísticas congeladas.
      console.error('renderCalendar:', err);
      el.calGrid.textContent = '';
      const msg = document.createElement('p');
      msg.className = 'shelf-empty';
      msg.textContent = 'No se pudo dibujar el calendario en este dispositivo.';
      el.calGrid.appendChild(msg);
    }
  }

  function renderProfile() {
    const T = totals();
    const exp = plantExp(state.activePlantId);
    const stage = stageFor(exp);
    el.stExp.textContent = exp;
    el.stStage.textContent = stage.name;
    el.stCoins.textContent = T.coins;
    el.stDrops.textContent = T.drops;
    el.stPlants.textContent = `${state.plantOrder.length}/${MAX_PLANTS}`;
    el.stShelf.textContent = state.shelf.length;
    el.stDecos.textContent = `${ownedSet().size}/${Object.keys(DECOS).length}`;
    const { streak } = streakInfo();
    el.stStreak.textContent = `${streak} ${plural(streak, 'día', 'días')}`;

    const starterId = state.starterId;
    const starterBase = state.baseExp[starterId] || 0;
    if (starterBase > 0) {
      el.legacyNote.hidden = false;
      el.legacyNote.textContent = `${state.plantsMeta[starterId].name} conserva ${starterBase} EXP de una versión anterior.`;
    } else {
      el.legacyNote.hidden = true;
    }

    if (state.profile) {
      if (document.activeElement !== el.profileName) el.profileName.value = state.profile.name;
      if (document.activeElement !== el.profileGarden) el.profileGarden.value = state.profile.garden;
      applyAvatarTo(el.profileAvatarUse, state.profile.species, state.profile.color);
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
    renderCompanion();
    if (!opts.skipPlant) renderPlant();
    renderPotTabs();
    renderWater();
    renderDecor();
    renderHabits();
    renderProfile();
    renderCalendar();
    if (ui.invTab === 'estante') renderShelf();
    if (ui.shopOpen) renderShopAll();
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
    if (name === 'profile' && state.profile) {
      ui.profileEdit.species = state.profile.species;
      ui.profileEdit.color = state.profile.color;
      el.profileName.value = state.profile.name;
      el.profileGarden.value = state.profile.garden;
      refreshProfileEditUI();
    }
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
  function popChip(chip) { if (!reduceMotion) restartClass(chip, 'pop'); }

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
    const n = stageFor(plantExp(state.activePlantId)).n;
    return { x: 160, y: n === 1 ? 222 : n === 2 ? 180 : n === 3 ? 150 : 120 };
  }

  function bump() {
    if (reduceMotion) return;
    restartClass(el.layerPlant, 'bounce');
    restartClass(el.expChip, 'pop');
  }

  function gainFx(amount) {
    bump();
    if (reduceMotion) return;
    const c = plantCenter();
    const n = Math.min(10, 4 + Math.floor(amount / 15));
    for (let i = 0; i < n; i++) {
      spawnSpark(c.x + rand(-26, 26), c.y + rand(-12, 16), rand(-34, 34), rand(-70, -30), {
        color: SPARK_COLORS[(Math.random() * SPARK_COLORS.length) | 0], dot: i % 2 === 0, scale: rand(.6, 1), dur: rand(.8, 1.3)
      });
    }
    const f = document.createElement('div');
    f.className = 'floaty';
    f.textContent = `+${amount} EXP`;
    f.style.setProperty('--x', rand(-24, 24).toFixed(0) + 'px');
    el.floaties.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  }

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
      const p = svgEl('ellipse', { cx: rand(20, 300).toFixed(0), cy: -10, rx: 2.6, ry: 4.6, fill: colors[i % colors.length], class: 'amb' });
      p.style.setProperty('--t', rand(14, 24).toFixed(1) + 's');
      p.style.setProperty('--dl', (-rand(0, 20)).toFixed(1) + 's');
      p.style.setProperty('--dx', rand(-60, 60).toFixed(0) + 'px');
      el.ambient.appendChild(p);
    }
  }

  /* ---------- Acciones: hábitos ---------- */
  function addHabit(type, amount, anchor) {
    const rule = HABITS[type];
    const ts = Date.now();
    const entry = { id: uid(), type, day: dayKey(ts), ts, coins: 0, drops: 0, exp: 0 };
    if (rule.per) {
      entry.amount = amount;
      if (type === 'read') entry.pages = amount;
      const before = accumTotal(type);
      entry.coins = Math.floor((before + amount) / rule.per) - Math.floor(before / rule.per);
    } else {
      entry.coins = rule.coins;
    }
    state.log.push(entry);
    saveState();
    render();
    popChip(el.coinChip);
    if (entry.coins > 0) {
      floatAt(anchor, `+${entry.coins} ${plural(entry.coins, 'moneda', 'monedas')}`);
    } else if (rule.per) {
      const left = rule.per - (accumTotal(type) % rule.per);
      toast(`Registrado. Te ${plural(left, 'falta', 'faltan')} ${left} ${plural(left, rule.unitSingular, rule.unitPlural)} para la siguiente moneda.`);
    }
  }

  function updateAccumPreview(type, inputEl, previewEl, hintEl) {
    const rule = HABITS[type];
    const before = accumTotal(type);
    const v = Math.floor(Number(inputEl.value));
    const valid = v > 0 && v <= MAX_PAGES;
    const gain = valid ? Math.floor((before + v) / rule.per) - Math.floor(before / rule.per) : 0;
    previewEl.textContent = `+${gain} ${plural(gain, 'moneda', 'monedas')}`;
    const rest = valid ? (before + v) % rule.per : before % rule.per;
    hintEl.textContent = valid && rest === 0
      ? '¡Con eso completas una moneda!'
      : `Llevas ${rest} de ${rule.per} ${rule.unitPlural} para la siguiente moneda.`;
  }

  function registerAccum(type, inputEl, anchor) {
    const v = Math.floor(Number(inputEl.value));
    const rule = HABITS[type];
    if (!Number.isFinite(v) || v < 1 || v > MAX_PAGES) {
      toast(`Escribe cuántos ${rule.unitPlural} registraste (de 1 a ${MAX_PAGES}).`);
      inputEl.focus();
      return;
    }
    addHabit(type, v, anchor);
    inputEl.value = '';
    const previewEl = type === 'read' ? el.pagesPreview : type === 'study' ? el.studyPreview : el.nophonePreview;
    const hintEl = type === 'read' ? el.pagesHint : type === 'study' ? el.studyHint : el.nophoneHint;
    updateAccumPreview(type, inputEl, previewEl, hintEl);
  }

  function repeatLast() {
    const last = lastEntry();
    if (!last || last.legacy || !has(HABITS, last.type)) return;
    addHabit(last.type, last.amount ?? last.pages, el.repeatBtn);
  }

  /* ---------- Acciones: riego, plantitas y tienda ---------- */
  function irrigate() {
    if (ui.busy) return;
    const T = totals();
    if (T.drops < 1) { toast('No tienes gotas. Compra agua en la Tiendita.'); openShop('water'); return; }
    const amount = amountToUse();
    const pid = state.activePlantId;
    const before = stageFor(plantExp(pid));
    const ts = Date.now();
    state.log.push({ id: uid(), type: 'irrigate', day: dayKey(ts), ts, plantId: pid, amount, coins: 0, drops: -amount, exp: amount });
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
      renderPotTabs();
      gainFx(amount);
      const after = stageFor(plantExp(pid));
      if (after.n > before.n) levelUpFx(after);
    }, reduceMotion ? 0 : 750);
  }

  function setActivePlant(id) {
    if (!state.plantsMeta[id] || id === state.activePlantId) return;
    state.activePlantId = id;
    saveState();
    renderPlant();
    renderPotTabs();
  }

  function renameActivePlant() {
    const meta = state.plantsMeta[state.activePlantId];
    const v = el.plantNameInput.value.trim().slice(0, 24);
    meta.name = v || meta.name;
    el.plantNameInput.value = meta.name;
    saveState();
    renderPotTabs();
  }

  function buyAdopt(speciesId) {
    const { free, atMax } = adoptAvailability();
    if (atMax) { toast('Ya tienes el máximo de 4 plantitas.'); return; }
    const cost = free > 0 ? 0 : ADOPT_COST;
    if (cost > 0 && totals().coins < cost) { toast('Te faltan monedas para adoptar otra plantita.'); return; }
    const pid = uid();
    const name = SPECIES_SHOP[speciesId].name;
    const ts = Date.now();
    state.plantsMeta[pid] = { name, species: speciesId };
    state.plantOrder.push(pid);
    state.baseExp[pid] = 0;
    state.log.push({ id: uid(), type: 'adopt', day: dayKey(ts), ts, plantId: pid, species: speciesId, name, coins: -cost, drops: 0, exp: 0, free: cost === 0 });
    state.activePlantId = pid;
    saveState();
    render();
    popChip(el.coinChip);
    closeShop();
    toast(`¡${name} se unió a tu invernadero!`);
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
  function renderShopAll() { renderShopWater(); renderShopSeeds(); renderShopDecor(); el.shopCoins.textContent = totals().coins; }

  function renderShopWater() {
    const T = totals();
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
  }

  function renderShopSeeds() {
    const T = totals();
    const { free, atMax } = adoptAvailability();
    el.shopSeeds.innerHTML = Object.entries(SPECIES_SHOP).map(([id, s]) => {
      const cost = free > 0 ? 0 : ADOPT_COST;
      const can = !atMax && (cost === 0 || T.coins >= cost);
      const label = atMax ? 'Invernadero lleno' : cost === 0 ? 'Adoptar gratis' : can ? `Adoptar (${cost})` : `Faltan ${cost - T.coins}`;
      const price = cost === 0 ? 'Gratis' : `<svg aria-hidden="true"><use href="#ico-coin"/></svg>${cost}`;
      return `<article class="item">
        <svg class="item-art" aria-hidden="true"><use href="#seed-${id}"/></svg>
        <div><h3>${s.name}</h3><p>Una nueva plantita para tu invernadero.</p></div>
        <div class="item-buy">
          <span class="price">${price}</span>
          <button class="btn sage" data-adopt="${id}" ${can ? '' : 'disabled'}>${label}</button>
        </div>
      </article>`;
    }).join('');
  }

  function renderShopDecor() {
    const T = totals();
    const owned = ownedSet();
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
    el.shopSeeds.hidden = name !== 'seeds';
    el.shopDecor.hidden = name !== 'decor';
  }

  let lastFocus = null;
  function openShop(tab) {
    lastFocus = document.activeElement;
    ui.shopOpen = true;
    setShopTab(tab === 'decor' ? 'decor' : tab === 'seeds' ? 'seeds' : 'water');
    renderShopAll();
    el.shop.hidden = false;
    document.body.classList.add('modal-open');
    el.shopClose.focus();
  }
  function closeShop() {
    ui.shopOpen = false;
    el.shop.hidden = true;
    if (state.profile) document.body.classList.remove('modal-open');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  /* ---------- Guardianas: construcción de selectores ---------- */
  function renderAvatarGrid(container, selected, onPick) {
    container.textContent = '';
    for (const id in GUARDIANS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'avatar-opt'; b.setAttribute('aria-pressed', String(id === selected));
      const svg = document.createElementNS(SVG_NS, 'svg'); svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG_NS, 'use'); use.setAttribute('href', '#' + GUARDIANS[id].sym);
      svg.appendChild(use);
      const span = document.createElement('span'); span.textContent = GUARDIANS[id].label;
      b.append(svg, span);
      b.addEventListener('click', () => onPick(id));
      container.appendChild(b);
    }
  }
  function renderColorGrid(container, selected, onPick) {
    container.textContent = '';
    for (const id in PAPER_COLORS) {
      const c = PAPER_COLORS[id];
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'color-opt'; b.setAttribute('aria-pressed', String(id === selected));
      const sw = document.createElement('span'); sw.className = 'color-swatch';
      sw.style.background = `linear-gradient(135deg, ${c.a}, ${c.b})`;
      const span = document.createElement('span'); span.textContent = c.label;
      b.append(sw, span);
      b.addEventListener('click', () => onPick(id));
      container.appendChild(b);
    }
  }
  function refreshWelcomeUI() {
    renderAvatarGrid(el.welcomeSpecies, ui.welcome.species, (id) => { ui.welcome.species = id; refreshWelcomeUI(); });
    renderColorGrid(el.welcomeColor, ui.welcome.color, (id) => { ui.welcome.color = id; refreshWelcomeUI(); });
    applyAvatarTo(el.welcomeAvatarUse, ui.welcome.species, ui.welcome.color);
  }
  function refreshProfileEditUI() {
    renderAvatarGrid(el.profileSpecies, ui.profileEdit.species, (id) => {
      ui.profileEdit.species = id; refreshProfileEditUI(); applyAvatarTo(el.profileAvatarUse, ui.profileEdit.species, ui.profileEdit.color);
    });
    renderColorGrid(el.profileColor, ui.profileEdit.color, (id) => {
      ui.profileEdit.color = id; refreshProfileEditUI(); applyAvatarTo(el.profileAvatarUse, ui.profileEdit.species, ui.profileEdit.color);
    });
  }

  function openWelcome() {
    ui.welcome.species = 'musgo'; ui.welcome.color = 'salvia';
    el.welcomeName.value = ''; el.welcomeGarden.value = '';
    refreshWelcomeUI();
    el.welcome.hidden = false;
    document.body.classList.add('modal-open');
    el.welcomeName.focus();
  }
  function startFromWelcome() {
    const name = el.welcomeName.value.trim().slice(0, 24);
    if (!name) { toast('Escribe cómo quieres que te llamemos.'); el.welcomeName.focus(); return; }
    const garden = el.welcomeGarden.value.trim().slice(0, 32) || `Invernadero de ${name}`;
    state.profile = { name, garden, species: ui.welcome.species, color: ui.welcome.color };
    saveState();
    el.welcome.hidden = true;
    if (!ui.shopOpen) document.body.classList.remove('modal-open');
    render();
    toast(`¡Bienvenida, ${name}!`);
  }
  function saveProfileEdit() {
    const name = el.profileName.value.trim().slice(0, 24);
    if (!name) { toast('Escribe un nombre.'); el.profileName.focus(); return; }
    const garden = el.profileGarden.value.trim().slice(0, 32) || `Invernadero de ${name}`;
    state.profile = { name, garden, species: ui.profileEdit.species, color: ui.profileEdit.color };
    saveState();
    renderCompanion();
    applyAvatarTo(el.profileAvatarUse, state.profile.species, state.profile.color);
    toast('Perfil actualizado.');
  }

  /* ---------- Deshacer ---------- */
  function undoLast() {
    if (!canUndo()) return;
    const beforeStage = stageFor(plantExp(state.activePlantId));
    const removed = state.log.pop();
    if (removed.type === 'adopt') {
      delete state.plantsMeta[removed.plantId];
      delete state.baseExp[removed.plantId];
      state.plantOrder = state.plantOrder.filter((id) => id !== removed.plantId);
      if (state.activePlantId === removed.plantId) state.activePlantId = state.plantOrder[state.plantOrder.length - 1];
    } else if (removed.type === 'shelve') {
      state.shelf = state.shelf.filter((id) => id !== removed.plantId);
      state.plantOrder.push(removed.plantId);
      state.activePlantId = removed.plantId;
    }
    const owned = ownedSet();
    state.placed = state.placed.filter((id) => owned.has(id));
    saveState();
    render();
    if (stageFor(plantExp(state.activePlantId)).n !== beforeStage.n) bump();
    toast(`Deshecho: ${describe(removed)}`);
  }

  /* ---------- Respaldo ---------- */
  function exportBackup() {
    const T = totals();
    const payload = {
      app: 'semillita_habitos',
      storageKey: KEY_V3,
      version: 4,
      exportedAt: new Date().toISOString(),
      summary: { coins: T.coins, drops: T.drops, plants: state.plantOrder.length, shelved: state.shelf.length },
      profile: state.profile,
      starterId: state.starterId,
      plantsMeta: state.plantsMeta,
      plantOrder: state.plantOrder,
      activePlantId: state.activePlantId,
      baseExp: state.baseExp,
      placed: state.placed,
      shelf: state.shelf,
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
      const oldVersion = Number(raw.version) || 1;
      const cur = totals();
      const inc = totalsOf(parsed);
      const ok = window.confirm(
        `Se reemplazarán tus datos actuales (${state.log.length} registros, ${cur.coins} monedas, ${cur.drops} gotas, ${state.plantOrder.length} plantitas activas, ${state.shelf.length} en el estante) ` +
        `por los del respaldo (${parsed.log.length} registros, ${inc.coins} monedas, ${inc.drops} gotas, ${parsed.plantOrder.length} plantitas activas, ${parsed.shelf.length} en el estante).` +
        (oldVersion < 3 ? '\n\nEs un respaldo de una versión anterior: se convertirá automáticamente.' : '') +
        '\n\n¿Continuar?'
      );
      if (!ok) return;
      state = parsed;
      saveState();
      render();
      toast(oldVersion < 3 ? 'Respaldo antiguo restaurado y convertido.' : 'Respaldo restaurado.');
      if (!state.profile) openWelcome();
    };
    reader.readAsText(file);
  }

  /* ---------- Eventos ---------- */
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

  document.querySelectorAll('[data-habit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.habit;
      if (type === 'read') registerAccum('read', el.pagesInput, btn);
      else if (type === 'study') registerAccum('study', el.studyInput, btn);
      else if (type === 'nophone') registerAccum('nophone', el.nophoneInput, btn);
      else addHabit(type, undefined, btn);
    });
  });
  el.repeatBtn.addEventListener('click', repeatLast);
  el.pagesInput.addEventListener('input', () => updateAccumPreview('read', el.pagesInput, el.pagesPreview, el.pagesHint));
  el.studyInput.addEventListener('input', () => updateAccumPreview('study', el.studyInput, el.studyPreview, el.studyHint));
  el.nophoneInput.addEventListener('input', () => updateAccumPreview('nophone', el.nophoneInput, el.nophonePreview, el.nophoneHint));
  el.pagesInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); registerAccum('read', el.pagesInput, el.pagesInput); } });
  el.studyInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); registerAccum('study', el.studyInput, el.studyInput); } });
  el.nophoneInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); registerAccum('nophone', el.nophoneInput, el.nophoneInput); } });
  document.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => addHabit('nophone', Number(b.dataset.quick), b)));

  el.amountChips.addEventListener('click', (ev) => {
    const b = ev.target.closest('.amt');
    if (!b) return;
    ui.amount = b.dataset.amt;
    renderWater();
  });
  el.waterBtn.addEventListener('click', irrigate);
  el.potTabs.addEventListener('click', (ev) => {
    const b = ev.target.closest('.pot');
    if (b) setActivePlant(b.dataset.plant);
  });
  el.adoptBtn.addEventListener('click', () => {
    const { atMax } = adoptAvailability();
    if (atMax) { toast('Ya tienes el máximo de 4 plantitas.'); return; }
    openShop('seeds');
  });
  el.plantNameInput.addEventListener('change', renameActivePlant);
  el.plantNameInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') el.plantNameInput.blur(); });
  el.shelveBtn.addEventListener('click', shelveActivePlant);

  document.querySelectorAll('[data-invtab]').forEach((b) => b.addEventListener('click', () => setInvTab(b.dataset.invtab)));
  el.shelfGrid.addEventListener('click', (ev) => {
    const arrow = ev.target.closest('[data-shelf-move]');
    if (arrow) { moveShelfItem(arrow.dataset.shelfId, arrow.dataset.shelfMove); return; }
    const item = ev.target.closest('.shelf-item');
    if (item) shelfInspect(item.dataset.shelfId);
  });
  el.shelfGrid.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList.contains('shelf-item')) {
      ev.preventDefault();
      shelfInspect(ev.target.dataset.shelfId);
    }
  });
  el.calPrev.addEventListener('click', () => {
    ui.cal.m--; if (ui.cal.m < 0) { ui.cal.m = 11; ui.cal.y--; }
    renderCalendar();
  });
  el.calNext.addEventListener('click', () => {
    if (el.calNext.disabled) return;
    ui.cal.m++; if (ui.cal.m > 11) { ui.cal.m = 0; ui.cal.y++; }
    renderCalendar();
  });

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
    if (bd) { buyDeco(bd.dataset.buyDeco); return; }
    const ba = ev.target.closest('[data-adopt]');
    if (ba) buyAdopt(ba.dataset.adopt);
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ui.shopOpen) closeShop(); });

  el.profileSave.addEventListener('click', saveProfileEdit);
  el.welcomeStart.addEventListener('click', startFromWelcome);
  el.welcomeName.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') startFromWelcome(); });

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

  if (!state.profile) {
    openWelcome();
  } else if (migratedFrom) {
    toast(migratedFrom === 'v1' ? 'Tu progreso anterior se migró a tu primera plantita.' : 'Tus datos de la versión anterior se migraron correctamente.');
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      // Si esta carga ya estaba controlada por un Service Worker, un "controllerchange"
      // más adelante significa que uno nuevo tomó el control (una actualización real).
      // En la primera instalación no hay controlador todavía, así que de ahí NO debemos
      // recargar: haríamos que la primera visita siempre se recargue sola a medio pintar.
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').catch(() => {});
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded || !hadController) return;
        reloaded = true;
        location.reload();
      });
    });
  }
})();
