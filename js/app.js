{
  const $ = s => document.querySelector(s);
  const esc = PR.esc;
  const GAMES = window.GAMES;
  const byId = Object.fromEntries(GAMES.map(g => [g.id, g]));
  const COLORS = ['#ffcf3f', '#ff5a4e', '#3ddc84', '#5ab0ff', '#c58bff', '#ff9f43', '#4dd6c9', '#ff7ab6', '#b8e05a', '#f6eefc'];
  const COUNTDOWN = 3000;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } }
  };
  const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => CODE_CHARS[b % 32]).join('');
  const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const cleanText = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '').trim().slice(0, n);
  const cleanName = s => cleanText(s, 20);

  // Pro Tab eine feste ID, damit man nach dem Neuladen derselbe Spieler bleibt
  let myId = null;
  try { myId = sessionStorage.getItem('pausenraum.id'); } catch (e) { /* egal */ }
  if (!myId) { myId = rid(10); try { sessionStorage.setItem('pausenraum.id', myId); } catch (e) { /* egal */ } }
  const me = { id: myId, name: cleanName(store.get('pausenraum.name', '')), color: store.get('pausenraum.color', COLORS[Math.random() * COLORS.length | 0]) };
  if (!COLORS.includes(me.color)) me.color = COLORS[0];

  // ---------- Raumzustand ----------
  let conn = null, code = null, peers = [], connected = false, joinedAt = 0;
  let S = null;                 // gemeinsamer Zustand, vom Host verteilt
  let live = {};                // Fortschritt dieser Runde: id -> { l: label }
  let got = {};                 // Ergebnisse dieser Runde: id -> { s, l }
  let names = {};               // bekannte Namen, auch von Leuten, die schon weg sind
  let hostTimers = [], game = null, beat = 0;

  const fresh = () => ({ v: 0, phase: 'lobby', game: 'reaktion', seed: 0, round: 0, parts: [], results: {}, gained: {}, totals: {}, opts: {}, by: me.id });
  // Einstellungen eines Spiels (vom Host in der Lobby gewählt), mit Standardwerten aufgefüllt
  const optsOf = (g, st = S) => Object.fromEntries((g?.options || []).map(o => [o.id, st?.opts?.[g.id]?.[o.id] ?? o.def]));
  const limitOf = g => (typeof g?.limit === 'function' ? g.limit(optsOf(g)) : g?.limit) || 120;
  const sorted = () => [...peers].sort((a, b) => (a.j - b.j) || (a.id < b.id ? -1 : 1));
  const hostId = () => sorted()[0]?.id || me.id;
  const isHost = () => hostId() === me.id;
  const present = id => peers.some(p => p.id === id);
  const peer = id => peers.find(p => p.id === id);
  const nameOf = id => id === me.id ? me.name : (cleanName(peer(id)?.n) || names[id] || S?.totals?.[id]?.n || 'Jemand');
  const colorOf = id => { const c = id === me.id ? me.color : peer(id)?.c || S?.totals?.[id]?.c; return COLORS.includes(c) ? c : '#bfb0cc'; };

  const send = (t, d) => conn?.send(t, d);

  // ---------- Host-Logik ----------
  const setS = patch => {
    const next = { ...S, ...patch, v: S.v + 1, by: me.id };
    send('state', next);
    apply(next, true);
  };
  const clearHostTimers = () => { hostTimers.forEach(clearTimeout); hostTimers = []; };
  const hostSchedule = () => {
    clearHostTimers();
    if (!isHost() || !S) return;
    const g = byId[S.game];
    if (S.phase === 'countdown') hostTimers.push(setTimeout(() => { if (S.phase === 'countdown') setS({ phase: 'play' }); }, COUNTDOWN));
    if (S.phase === 'countdown' || S.phase === 'play') hostTimers.push(setTimeout(() => endRound(), COUNTDOWN + limitOf(g) * 1000 + 3000));
  };
  const startRound = gid => {
    const g = byId[gid];
    const ps = sorted().map(p => ({ id: p.id }));
    if (!g || ps.length < (g.min || 1)) return;
    const round = S.round + 1;
    const parts = g.pick ? g.pick(ps, round) : ps.map(p => p.id);
    setS({ phase: 'countdown', game: gid, round, seed: crypto.getRandomValues(new Uint32Array(1))[0], parts, results: {}, gained: {} });
    hostSchedule();
  };
  const maybeEnd = () => {
    if (!isHost() || !S || (S.phase !== 'play' && S.phase !== 'countdown')) return;
    const waiting = S.parts.filter(id => present(id) && !got[id]);
    if (!waiting.length) endRound();
  };
  const endRound = () => {
    if (!isHost() || !S || (S.phase !== 'play' && S.phase !== 'countdown')) return;
    const g = byId[S.game];
    const results = {};
    for (const id of S.parts) if (got[id]) results[id] = got[id];
    const ranked = Object.entries(results).filter(([, r]) => typeof r.s === 'number').map(([id, r]) => ({ id, s: r.s }))
      .sort((a, b) => g.better === 'low' ? a.s - b.s : b.s - a.s);
    let gained = {};
    if (g.points) gained = g.points(ranked);
    else {
      // Platz 1: 3 Punkte, Platz 2: 2, Platz 3: 1; Gleichstand teilt sich den Platz
      let rank = 0;
      ranked.forEach((r, i) => {
        if (i && r.s !== ranked[i - 1].s) rank = i;
        const pts = [3, 2, 1][rank] || 0;
        // 0 Bohnen oder 0 Schränke geben keine Punkte
        if (pts && !(g.better === 'high' && r.s <= 0)) gained[r.id] = pts;
      });
    }
    const totals = { ...S.totals };
    for (const id of S.parts) {
      const t = totals[id] || { n: nameOf(id), c: colorOf(id), p: 0 };
      totals[id] = { n: nameOf(id), c: colorOf(id), p: t.p + (gained[id] || 0) };
    }
    clearHostTimers();
    setS({ phase: 'results', results, gained, totals });
  };

  // ---------- Nachrichten ----------
  const onMsg = (t, d) => {
    if (!d || typeof d !== 'object') return;
    if (t === 'state') {
      if (typeof d.v !== 'number' || !d.phase || !byId[d.game]) return;
      // Nur vom aktuellen Host übernehmen (oder wenn wir noch nichts haben)
      if (S) {
        const h = hostId();
        if (d.by !== h || h === me.id) return;
        if (d.v < S.v && S.by === h) return;
      }
      apply(sanitizeState(d), false);
    } else if (t === 'res') {
      if (!S || d.r !== S.round || typeof d.from !== 'string') return;
      if (!S.parts.includes(d.from) || got[d.from]) return;
      if (d.from !== me.id && d.from !== undefined && !present(d.from)) return;
      got[d.from] = { s: typeof d.s === 'number' && Number.isFinite(d.s) ? d.s : null, l: cleanText(d.l, 40) || '—' };
      live[d.from] = { l: got[d.from].l, done: true };
      renderSide(); maybeEnd();
    } else if (t === 'pg') {
      if (!S || d.r !== S.round || typeof d.from !== 'string' || d.from === me.id) return;
      live[d.from] = { ...live[d.from], l: cleanText(d.l, 40) };
      game?.prog?.(d.from, d.x);
      queueSide();
    } else if (t === 'g') {
      if (!S || d.r !== S.round || typeof d.from !== 'string' || d.from === me.id) return;
      game?.handlers?.[d.t]?.(d.d, d.from);
    } else if (t === 'hello' && isHost() && S) {
      send('state', S);
    }
  };
  const sanitizeState = d => {
    const ids = a => Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 40) : [];
    const totals = {};
    if (d.totals && typeof d.totals === 'object') for (const [id, t] of Object.entries(d.totals).slice(0, 60)) {
      if (t && typeof t.p === 'number') totals[id] = { n: cleanName(t.n) || 'Jemand', c: COLORS.includes(t.c) ? t.c : '#bfb0cc', p: t.p };
    }
    const results = {};
    if (d.results && typeof d.results === 'object') for (const [id, r] of Object.entries(d.results).slice(0, 40)) {
      if (r) results[id] = { s: typeof r.s === 'number' ? r.s : null, l: cleanText(r.l, 40) || '—' };
    }
    const gained = {};
    if (d.gained && typeof d.gained === 'object') for (const [id, p] of Object.entries(d.gained)) if (typeof p === 'number') gained[id] = p;
    const opts = {};
    if (d.opts && typeof d.opts === 'object') for (const g of GAMES) {
      const o = d.opts[g.id];
      if (!g.options || !o || typeof o !== 'object') continue;
      opts[g.id] = {};
      for (const op of g.options) if (op.choices.some(c => c.v === o[op.id])) opts[g.id][op.id] = o[op.id];
    }
    return {
      v: d.v, phase: ['lobby', 'countdown', 'play', 'results'].includes(d.phase) ? d.phase : 'lobby', game: d.game,
      seed: d.seed >>> 0, round: d.round | 0, parts: ids(d.parts), results, gained, totals, opts, by: String(d.by || '')
    };
  };

  // Neuen Zustand anwenden (vom Host oder selbst gesetzt)
  const apply = (ns, own) => {
    const prev = S;
    S = ns;
    const newRound = !prev || prev.round !== S.round;
    if (newRound) { got = {}; live = {}; }
    if (S.phase === 'countdown' || S.phase === 'play') {
      if (newRound || !game || game.round !== S.round) beginRound(S.phase === 'countdown');
    } else stopGame();
    if (!own) hostSchedule();
    render();
  };

  // ---------- Eine Runde spielen ----------
  const stopGame = () => {
    if (!game) return;
    clearTimeout(game.cd);
    try { game.cleanup?.(); } catch (e) { console.warn(e); }
    game = null;
  };
  const beginRound = withCountdown => {
    stopGame();
    const g = byId[S.game];
    const round = S.round;
    const isPlayer = S.parts.includes(me.id);
    game = { round, handlers: {}, prog: null, cleanup: null, done: false, isPlayer };
    // Mitten in eine laufende Runde geraten (z.B. neu geladen): aussteigen statt hängen
    if (isPlayer && !withCountdown && !got[me.id]) {
      const res = { r: round, from: me.id, s: null, l: 'ausgestiegen' };
      send('res', res); onMsg('res', res);
      game.isPlayer = false;
    }
    renderMain();
    if (!game.isPlayer && !g.spectate) return;
    const startAt = performance.now() + (withCountdown ? COUNTDOWN : 0);
    const startGame = () => {
      if (!game || game.round !== round) return;
      const stage = $('#stage');
      if (!stage) return;
      stage.innerHTML = '';
      stage.dataset.game = g.id;
      $('#cd').hidden = true;
      let pgTimer = 0, pgLast = 0, pgPending = null;
      const flushPg = () => { pgTimer = 0; pgLast = performance.now(); if (pgPending) { send('pg', pgPending); pgPending = null; } };
      const ctx = {
        seed: S.seed, rng: PR.rng(S.seed), round, isPlayer: game.isPlayer, startAt, opts: optsOf(g),
        me: { id: me.id, name: me.name, color: me.color },
        players: S.parts.map(id => ({ id, name: nameOf(id), color: colorOf(id) })),
        name: nameOf, color: colorOf, present,
        send: (t, d) => send('g', { r: round, from: me.id, t, d }),
        on: (t, fn) => { game.handlers[t] = fn; },
        onProgress: fn => { game.prog = fn; },
        progress: (label, x) => {
          if (!game || game.round !== round || !game.isPlayer) return;
          live[me.id] = { ...live[me.id], l: label };
          queueSide();
          pgPending = { r: round, from: me.id, l: label, x };
          const wait = 160 - (performance.now() - pgLast);
          if (wait <= 0) flushPg(); else if (!pgTimer) pgTimer = setTimeout(flushPg, wait);
        },
        done: (score, label, record) => {
          if (!game || game.round !== round || game.done || !game.isPlayer) return;
          game.done = true;
          if (pgTimer) { clearTimeout(pgTimer); flushPg(); }
          const res = { r: round, from: me.id, s: score, l: label };
          send('res', res); onMsg('res', res);
          if (record != null && g.better) Net.scores.add(g.id, me.name, record).catch(e => console.warn('Bestenliste', e));
        }
      };
      try { game.cleanup = g.mount(stage, ctx) || null; } catch (e) { console.error(e); }
      if (innerWidth < 700) stage.scrollIntoView({ block: 'start' });
    };
    if (withCountdown && !g.ownCountdown) {
      const cd = $('#cd');
      const t0 = performance.now();
      const tickCd = () => {
        if (!game || game.round !== round) return;
        const left = Math.ceil((COUNTDOWN - (performance.now() - t0)) / 1000);
        if (left <= 0) return startGame();
        cd.hidden = false;
        const b = cd.querySelector('b');
        if (b.textContent !== String(left)) { b.textContent = left; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); }
        game.cd = setTimeout(tickCd, 100);
      };
      tickCd();
    } else startGame();
  };

  // ---------- Darstellung ----------
  const view = v => { $('#landing').hidden = v !== 'landing'; $('#room').hidden = v !== 'room'; };
  const playerRows = () => {
    const list = sorted();
    const ids = new Set(list.map(p => p.id));
    // Wer schon Punkte hat und gegangen ist, bleibt in der Tabelle (ausgegraut)
    const gone = S ? Object.keys(S.totals).filter(id => !ids.has(id)) : [];
    const pts = id => S?.totals?.[id]?.p || 0;
    const rows = [...list.map(p => p.id), ...gone].sort((a, b) => pts(b) - pts(a));
    const h = hostId();
    const playing = S && (S.phase === 'countdown' || S.phase === 'play');
    const out = rows.map(id => {
      const away = !ids.has(id);
      const cls = (seenRows.has(id) ? '' : ' new') + (seenPts[id] !== undefined && seenPts[id] !== pts(id) ? ' bump' : '');
      const status = playing && S.parts.includes(id) ? (live[id]?.l || (got[id] ? got[id].l : 'spielt …')) : playing ? 'schaut zu' : '';
      return `<li class="${id === me.id ? 'me' : ''}${away ? ' away' : ''}"><i style="background:${colorOf(id)}"></i><span class="nm">${esc(nameOf(id))}${id === me.id ? ' (du)' : ''}${id === h ? ' <em>Host</em>' : ''}${away ? ' <em>weg</em>' : ''}</span><b class="${cls.includes('bump') ? 'bump' : ''}">${pts(id)}</b>${status ? `<small>${esc(status)}</small>` : ''}</li>`.replace('<li class="', `<li class="${cls.includes('new') ? 'new ' : ''}`);
    }).join('');
    rows.forEach(id => { seenRows.add(id); seenPts[id] = pts(id); });
    return out;
  };
  const seenRows = new Set(), seenPts = {};
  let animKey = '';
  const firstTime = k => { const f = animKey !== k; animKey = k; return f; };
  const confetti = () => {
    const c = ['#ffcf3f', '#ff5a4e', '#3ddc84', '#5ab0ff', '#c58bff', '#ff7ab6'];
    return `<div class="confetti" aria-hidden="true">${Array.from({ length: 46 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${c[Math.floor(Math.random() * c.length)]};--dx:${Math.round(Math.random() * 160 - 80)}px;--spin:${Math.round(Math.random() * 900 - 450)}deg;--t:${(1.8 + Math.random() * 1.6).toFixed(2)}s;--d:${(Math.random() * .6).toFixed(2)}s"></i>`).join('')}</div>`;
  };
  let sideQueued = false;
  const queueSide = () => { if (!sideQueued) { sideQueued = true; requestAnimationFrame(() => { sideQueued = false; renderSide(); }); } };
  const renderSide = () => {
    if ($('#room').hidden) return;
    $('#plist').innerHTML = playerRows();
    $('#pcount').textContent = peers.length === 1 ? 'nur du' : peers.length + ' im Raum';
  };
  const render = () => {
    if (!code) return;
    $('#rcode').textContent = code;
    $('#conn').textContent = connected ? '' : 'Verbinde …';
    renderSide();
    renderMain();
  };
  let mainKey = '';
  const renderMain = () => {
    if (!S) { $('#main').innerHTML = `<div class="wait"><p>Verbinde mit dem Raum …</p></div>`; mainKey = ''; return; }
    const g = byId[S.game];
    const host = isHost();
    const inGame = S.phase === 'countdown' || S.phase === 'play';
    const key = inGame ? ['game', S.round, S.game, game?.isPlayer].join('|') : [S.phase, S.round, S.game, host, peers.length, S.v].join('|');
    if (inGame) {
      if (mainKey === key && $('#stage')) return;
      mainKey = key;
      const playing = game && (game.isPlayer || g.spectate);
      $('#main').innerHTML = `<div class="gamehead"><h2>${esc(g.name)}</h2><p>${esc(g.how)}</p></div>
        ${playing ? '' : `<div class="wait"><p><b>Runde läuft.</b> ${S.parts.includes(me.id) ? 'Du bist ausgestiegen.' : 'Du bist in der nächsten Runde dabei.'} Rechts siehst du live, wie es steht.</p></div>`}
        <div class="stagebox"><div id="stage" class="stage"></div><div id="cd" class="cd" hidden><b>3</b><span>Gleich geht's los</span></div></div>`;
      return;
    }
    mainKey = key;
    if (S.phase === 'results') {
      const ranked = S.parts.map(id => ({ id, r: S.results[id] }))
        .sort((a, b) => {
          const as = a.r && typeof a.r.s === 'number', bs = b.r && typeof b.r.s === 'number';
          if (as !== bs) return as ? -1 : 1;
          if (!as) return 0;
          return g.better === 'low' ? a.r.s - b.r.s : b.r.s - a.r.s;
        });
      const won = ranked[0]?.id === me.id && S.gained[me.id] > 0 && firstTime('res|' + S.round);
      $('#main').innerHTML = `<div class="results">${won ? confetti() : ''}<h2>${esc(g.name)}: Ergebnis</h2>
        <ol class="podium">${ranked.map((x, i) => `<li class="${x.id === me.id ? 'me' : ''}" style="--i:${i}"><span class="rk">${i + 1}</span><i style="background:${colorOf(x.id)}"></i><span class="nm">${esc(nameOf(x.id))}</span><span class="lb">${esc(x.r?.l || 'kein Ergebnis')}</span><b>${S.gained[x.id] ? '+' + S.gained[x.id] : ''}</b></li>`).join('')}</ol>
        ${host ? `<div class="actions"><button class="btn big" data-again="${g.id}">Nochmal ${esc(g.name)}</button><button class="btn ghost" data-lobby>Anderes Spiel</button></div>`
          : `<p class="hint">${esc(nameOf(hostId()))} entscheidet, was als Nächstes gespielt wird.</p>`}</div>`;
      return;
    }
    // Lobby
    const n = peers.length;
    const anim = firstTime('lobby|' + S.round);
    $('#main').innerHTML = `<div class="lobby${anim ? ' anim' : ''}"><h2>${host ? 'Wähle ein Spiel' : `${esc(nameOf(hostId()))} wählt das Spiel`}</h2>
      <div class="pick">${GAMES.map((x, i) => `<button style="--i:${i}" class="pcard${x.id === S.game ? ' sel' : ''}" data-game="${x.id}" ${host ? '' : 'disabled'}><span class="art">${x.art}</span><span class="pt"><b>${esc(x.name)}</b><small>${esc(x.tag)}</small><span>${esc(x.blurb)}</span></span></button>`).join('')}</div>
      <div class="startbar">${optionsBar(g, host)}${host
        ? (n < (g.min || 1) ? `<p>${esc(g.name)} braucht mindestens ${g.min} Leute. Teile den Raum-Link!</p>`
          : `<button class="btn big" data-start>${esc(g.name)} starten</button><p>${n === 1 ? 'Du bist noch allein. Teile den Link, oder spiel schon mal eine Runde.' : g.pick ? 'Zwei aus dem Raum spielen, der Rest schaut zu.' : `Alle ${n} spielen mit.`}</p>`)
        : `<p>Warte auf den Start …</p>`}</div></div>`;
  };

  const optionsBar = (g, host) => {
    if (!g.options) return '';
    const cur = optsOf(g);
    return `<div class="opts">${g.options.map(o => {
      const c = o.choices.find(x => x.v === cur[o.id]);
      if (!host) return `<span class="opt"><small>${esc(o.label)}</small><em>${esc(c ? c.l : '')}</em></span>`;
      const groups = [];
      for (const x of o.choices) { const gname = x.g || ''; let grp = groups.find(q => q.n === gname); if (!grp) groups.push(grp = { n: gname, l: [] }); grp.l.push(x); }
      const optHtml = x => `<option value="${esc(x.v)}"${x.v === cur[o.id] ? ' selected' : ''}>${esc(x.l)}</option>`;
      return `<label class="opt"><small>${esc(o.label)}</small><select data-opt="${esc(o.id)}">${groups.map(q => q.n ? `<optgroup label="${esc(q.n)}">${q.l.map(optHtml).join('')}</optgroup>` : q.l.map(optHtml).join('')).join('')}</select></label>`;
    }).join('')}</div>`;
  };
  $('#main').addEventListener('change', e => {
    const sel = e.target.closest('select[data-opt]');
    if (!sel || !isHost() || !S || S.phase !== 'lobby') return;
    const g = byId[S.game];
    const op = g?.options?.find(o => o.id === sel.dataset.opt);
    if (!op || !op.choices.some(c => c.v === sel.value)) return;
    setS({ opts: { ...S.opts, [g.id]: { ...optsOf(g), [op.id]: sel.value } } });
  });
  $('#main').addEventListener('click', e => {
    if (!isHost() || !S) return;
    const pc = e.target.closest('[data-game]');
    if (pc && (S.phase === 'lobby')) { if (pc.dataset.game !== S.game) setS({ game: pc.dataset.game }); return; }
    if (e.target.closest('[data-start]') && S.phase === 'lobby') return startRound(S.game);
    const again = e.target.closest('[data-again]');
    if (again && S.phase === 'results') return startRound(again.dataset.again);
    if (e.target.closest('[data-lobby]') && S.phase === 'results') setS({ phase: 'lobby' });
  });

  // ---------- Raum betreten / verlassen ----------
  const join = c => {
    leave(true);
    code = c; S = null; peers = []; got = {}; live = {}; connected = false; joinedAt = Date.now();
    const url = new URL(location.href); url.searchParams.set('raum', code); history.replaceState(null, '', url);
    view('room'); render();
    conn = Net.join(code, { id: me.id, state: { n: me.name, c: me.color, j: joinedAt } }, {
      msg: onMsg,
      conn: (ok) => {
        connected = ok; render();
        if (ok) send('hello', { from: me.id });
      },
      peers: list => {
        const was = isHost();
        peers = list.filter(p => p && typeof p.id === 'string').map(p => ({ id: p.id, n: cleanName(p.n), c: p.c, j: typeof p.j === 'number' ? p.j : Date.now() }));
        for (const p of peers) if (p.n) names[p.id] = p.n;
        if (!S && isHost() && Date.now() - joinedAt > 1500) { S = fresh(); render(); }
        if (isHost()) {
          if (!was && S) { hostSchedule(); maybeEnd(); }
          if (S) { clearTimeout(beat); beat = setTimeout(() => send('state', S), 150); }
        }
        if (S) maybeEnd();
        render();
      }
    });
    // Ist nach kurzer Zeit kein Host-Zustand da, übernimmt der Host selbst
    setTimeout(() => { if (code === c && !S && isHost()) { S = fresh(); send('state', S); render(); } }, 1800);
  };
  const leave = (silent) => {
    stopGame(); clearHostTimers();
    if (conn) { try { conn.close(); } catch (e) { /* egal */ } }
    conn = null; code = null; S = null; peers = [];
    if (!silent) {
      const url = new URL(location.href); url.searchParams.delete('raum'); history.replaceState(null, '', url);
      view('landing'); renderBoards();
    }
  };
  // Für Tests und Fehlersuche: Zustand in der Konsole ansehen
  window.pausenraumDebug = () => ({ S, got, live, peers, host: hostId(), me: me.id, game: game && { round: game.round, isPlayer: game.isPlayer, done: game.done } });
  // Host schickt regelmäßig den Zustand, falls Nachrichten verloren gehen
  setInterval(() => { if (conn && S && isHost()) send('state', S); }, 4000);
  addEventListener('pagehide', () => { if (conn) conn.close(); });

  $('#leave').addEventListener('click', () => leave(false));
  $('#copy').addEventListener('click', async () => {
    const url = new URL(location.href); url.searchParams.set('raum', code);
    try { await navigator.clipboard.writeText(url.href); $('#copy').textContent = 'Link kopiert!'; }
    catch (e) { $('#copy').textContent = url.href; }
    setTimeout(() => { $('#copy').textContent = 'Link kopieren'; }, 2500);
  });

  // ---------- Startseite ----------
  const nameIn = $('#name'), codeIn = $('#code');
  nameIn.value = me.name;
  const needName = () => {
    const n = cleanName(nameIn.value);
    if (!n) { $('#err').textContent = 'Wie heißt du? Gib zuerst einen Namen ein.'; nameIn.focus(); return false; }
    me.name = n; store.set('pausenraum.name', n); $('#err').textContent = '';
    return true;
  };
  $('#colors').innerHTML = COLORS.map(c => `<button type="button" class="sw${c === me.color ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="Farbe ${c}"></button>`).join('');
  $('#colors').addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    me.color = b.dataset.c; store.set('pausenraum.color', me.color);
    document.querySelectorAll('#colors .sw').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#create').addEventListener('click', () => { if (needName()) join(newCode()); });
  $('#joinform').addEventListener('submit', e => {
    e.preventDefault();
    const c = cleanCode(codeIn.value);
    if (c.length < 4) { $('#err').textContent = 'Der Raum-Code hat vier Zeichen, zum Beispiel K7QM.'; codeIn.focus(); return; }
    if (needName()) join(c);
  });
  codeIn.addEventListener('input', () => { codeIn.value = cleanCode(codeIn.value); });

  $('#showcase').innerHTML = GAMES.map((g, i) => `<article class="card" style="--i:${i}"><div class="art">${g.art}</div><div class="txt"><h3>${esc(g.name)}</h3><p class="tag">${esc(g.tag)}</p><p>${esc(g.blurb)}</p></div></article>`).join('');
  $('#mode').textContent = Net.live ? '' : 'Demo-Modus: Supabase ist noch nicht eingerichtet. Räume funktionieren nur zwischen Tabs in diesem Browser.';
  $('#mode').hidden = Net.live;

  const renderBoards = async () => {
    const ranked = GAMES.filter(g => g.better && g.id !== 'vier');
    $('#boards').innerHTML = ranked.map(g => `<div class="bcard"><h3>${esc(g.name)}<small>${g.better === 'low' ? 'weniger ist besser' : 'mehr ist besser'}</small></h3><ol class="top" data-b="${g.id}"><li class="empty">Lädt …</li></ol></div>`).join('');
    for (const g of ranked) {
      const el = document.querySelector(`[data-b="${g.id}"]`);
      try {
        const rows = await Net.scores.top(g.id, g.better);
        el.innerHTML = rows.length ? rows.map((r, i) => `<li><span class="rk">${i + 1}</span><span class="nm">${esc(cleanName(r.name))}</span><b>${esc(g.fmt(r.value))}</b></li>`).join('') : `<li class="empty">Noch kein Rekord.</li>`;
      } catch (e) { el.innerHTML = `<li class="empty">Bestenliste gerade nicht erreichbar.</li>`; }
    }
  };

  // Einladungslink: ?raum=CODE
  const fromUrl = cleanCode(new URL(location.href).searchParams.get('raum'));
  if (fromUrl) {
    codeIn.value = fromUrl;
    if (me.name) join(fromUrl);
    else { view('landing'); $('#invite').hidden = false; $('#invite').textContent = `Du wurdest in Raum ${fromUrl} eingeladen. Gib deinen Namen ein und klick auf Beitreten.`; nameIn.focus(); renderBoards(); }
  } else { view('landing'); renderBoards(); }
}
