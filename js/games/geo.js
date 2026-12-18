{
  const ROUNDS = 5, REVEAL = 10;
  const cfg = window.PAUSENRAUM_CONFIG || {};
  const TILE_MAP = cfg.cartoKey
    ? 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=' + encodeURIComponent(cfg.cartoKey)
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
  const ATTR_MAP = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
  const TILE_SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const ATTR_SAT = 'Bilder &copy; Esri, Maxar, Earthstar Geographics';

  const rad = x => x * Math.PI / 180;
  const km = (a, b) => {
    const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  };
  // 5000 Punkte bei Volltreffer. Der Maßstab richtet sich nach der Größe des Gebiets:
  // weltweit sind nach 1500 km noch gut ein Drittel übrig, in einem Land entsprechend weniger Kilometer.
  const points = (d, scale) => Math.round(5000 * Math.exp(-d / scale));

  // Regionen: ganze Welt, Kontinente und Länder mit genug Orten
  const LAND = window.GEO_LAENDER, ORTE = window.GEO_ORTE;
  const contOf = o => LAND[o[3]][1];
  const KONT = ['Europa', 'Asien', 'Afrika', 'Nordamerika', 'Südamerika', 'Ozeanien'];
  const count = {};
  ORTE.forEach(o => { count[o[3]] = (count[o[3]] || 0) + 1; });
  const REGIONS = [{ v: 'welt', l: 'Ganze Welt' }]
    .concat(KONT.map(k => ({ v: 'k:' + k, l: k, g: 'Kontinent' })))
    .concat(Object.keys(count).filter(cc => count[cc] >= 5).sort((a, b) => LAND[a][0].localeCompare(LAND[b][0], 'de')).map(cc => ({ v: 'l:' + cc, l: LAND[cc][0], g: 'Land' })));
  const poolFor = region => region.startsWith('l:') ? ORTE.filter(o => o[3] === region.slice(2))
    : region.startsWith('k:') ? ORTE.filter(o => contOf(o) === region.slice(2)) : ORTE;
  // Fünf Orte ziehen: weltweit erst Kontinent, dann Land, dann Stadt, damit es abwechslungsreich bleibt
  const pickSpots = (rng, region) => {
    const pool = poolFor(region);
    const used = new Set(), usedCc = new Set(), out = [];
    const weighted = (items, w) => { const ws = items.map(w), t = ws.reduce((a, b) => a + b, 0); let x = rng() * t; for (let i = 0; i < items.length; i++) { x -= ws[i]; if (x <= 0) return items[i]; } return items[items.length - 1]; };
    for (let i = 0; i < ROUNDS; i++) {
      for (let tries = 0; tries < 60; tries++) {
        let cand = pool;
        if (region === 'welt') { const k = KONT[Math.floor(rng() * KONT.length)]; cand = cand.filter(o => contOf(o) === k); }
        if (!region.startsWith('l:')) {
          const ccs = [...new Set(cand.map(o => o[3]))];
          const fresh = ccs.filter(c => !usedCc.has(c));
          const cc = weighted(fresh.length && tries < 30 ? fresh : ccs, c => Math.sqrt(count[c]));
          cand = cand.filter(o => o[3] === cc);
        }
        const o = cand[Math.floor(rng() * cand.length)];
        if (o && !used.has(o)) { used.add(o); usedCc.add(o[3]); out.push(o); break; }
      }
    }
    return out;
  };
  // Größte Entfernung im Gebiet bestimmt den Punkte-Maßstab
  const scaleFor = region => {
    if (region === 'welt') return 1500;
    const pool = poolFor(region);
    let D = 0;
    for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) D = Math.max(D, km(pool[i], pool[j]));
    return Math.max(15, D / 10);
  };
  const fmtKm = d => d < 1 ? Math.round(d * 1000) + ' m' : d < 100 ? d.toFixed(1).replace('.', ',') + ' km' : Math.round(d).toLocaleString('de-DE') + ' km';
  const fmtP = n => Math.round(n).toLocaleString('de-DE');
  const WHY = {
    token: 'Kein Mapillary-Token geladen. Seite mit Strg+F5 neu laden.',
    net: 'Mapillary ist bei {c} nicht erreichbar (Firmennetz oder Werbeblocker sperrt graph.mapillary.com).',
    none: 'Hier gibt es keine Straßenbilder.',
    wait: 'Keine Straßenbild-Daten von {c} bekommen.',
    lib: 'Der Straßenbild-Viewer konnte nicht geladen werden.',
    gl: 'Dein Browser kann das Straßenbild nicht anzeigen (WebGL ist aus, z. B. Hardwarebeschleunigung deaktiviert oder Remote-Desktop).',
    img: 'Das Bild lädt nicht (Firmennetz oder Werbeblocker sperrt den Bildserver fbcdn.net).'
  };
  const okLL = g => Array.isArray(g) && g.length === 2 && g.every(v => typeof v === 'number' && Number.isFinite(v)) && Math.abs(g[0]) <= 90 && Math.abs(g[1]) <= 540;

  // Mapillary nur laden, wenn ein Schlüssel eingetragen ist
  let mlyLoad = null;
  const loadMapillary = () => mlyLoad || (mlyLoad = new Promise((res, rej) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/mapillary/mapillary.css'; document.head.append(css);
    const s = document.createElement('script'); s.src = 'vendor/mapillary/mapillary.js';
    s.onload = () => (window.mapillary ? res(window.mapillary) : rej(new Error('mapillary fehlt')));
    s.onerror = rej; document.head.append(s);
  }));
  // Ein Straßenbild in der Nähe eines Ortes suchen (erst eng, dann weiter)
  const findImage = async (lat, lng, pick) => {
    for (const d of [0.004, 0.012, 0.03]) {
      const bbox = [lng - d, lat - d, lng + d, lat + d].map(v => v.toFixed(5)).join(',');
      const url = `https://graph.mapillary.com/images?access_token=${encodeURIComponent(cfg.mapillaryToken)}&fields=id,computed_geometry,is_pano&bbox=${bbox}&limit=100`;
      const r = await fetch(url);
      if (!r.ok) throw new Error('Mapillary ' + r.status);
      const j = await r.json();
      const list = (j.data || []).filter(x => x && x.id && x.computed_geometry && Array.isArray(x.computed_geometry.coordinates));
      if (list.length) {
        // Nah am bekannten Platz bleiben, 360°-Bilder bevorzugen
        const dist = x => { const [lo, la] = x.computed_geometry.coordinates; return (la - lat) ** 2 + ((lo - lng) * Math.cos(rad(lat))) ** 2; };
        const near = list.sort((a, b) => dist(a) - dist(b)).slice(0, 15);
        const pano = near.filter(x => x.is_pano);
        const from = pano.length ? pano : near;
        const x = from[Math.floor(pick * from.length)];
        const [lo, la] = x.computed_geometry.coordinates;
        return { id: String(x.id), lat: la, lng: lo };
      }
    }
    return null;
  };

  GAMES.push({
    id: 'geo', name: 'Wo bin ich?', better: 'high', limit: o => ROUNDS * (+o.zeit + REVEAL) + 30,
    options: [
      { id: 'region', label: 'Region', def: 'welt', choices: REGIONS },
      { id: 'zeit', label: 'Zeit pro Runde', def: '60', choices: [{ v: '30', l: '30 Sekunden' }, { v: '60', l: '1 Minute' }, { v: '90', l: '1,5 Minuten' }, { v: '120', l: '2 Minuten' }] }
    ],
    fmt: v => fmtP(v) + ' Punkte',
    tag: '1–20 Spieler · 5 Min.',
    blurb: 'Ihr landet alle in derselben Stadt, weltweit, auf einem Kontinent oder in einem Land. Wer seine Nadel am nächsten setzt, gewinnt.',
    how: cfg.mapillaryToken
      ? 'Fünf Runden, immer mitten in einer bekannten Stadt. Schau dich im Straßenbild um (ziehen zum Drehen, mit den Pfeilen im Bild oder den Pfeiltasten läufst du die Straße entlang), dann setz deine Nadel auf der Weltkarte unten rechts und gib deinen Tipp ab. Je näher dran, desto mehr Punkte (bis zu 5000 pro Runde). Nach jeder Runde siehst du, wo alle getippt haben.'
      : 'Fünf Runden, immer mitten in einer bekannten Stadt. Schau dir das Satellitenbild an (zoomen und verschieben geht), dann setz deine Nadel auf der Weltkarte unten rechts und gib deinen Tipp ab. Je näher dran, desto mehr Punkte (bis zu 5000 pro Runde). Nach jeder Runde siehst du, wo alle getippt haben.',
    art: `<svg viewBox="0 0 200 120" aria-hidden="true"><rect x="0" y="0" width="200" height="120" fill="#2b4a6b"/><path d="M14 40c14-12 34-16 48-8s12 22 26 22 18-20 34-22 30 8 40 20v12c-12 8-24 4-34 10s-12 22-30 22-26-14-40-12-26 14-40 8-12-20-4-28z" fill="#3ddc84" opacity=".55"/><path d="M70 50 L120 78" stroke="#fff8e6" stroke-width="3" stroke-dasharray="6 5"/><circle cx="120" cy="78" r="9" fill="#fff8e6" stroke="#1d1129" stroke-width="3"/><path d="M70 50c0-10 14-10 14 0 0 7-7 12-7 18 0-6-7-11-7-18z" transform="translate(-7 -18)" fill="#ff5a4e" stroke="#1d1129" stroke-width="2.5"/><path d="M150 30c0-10 14-10 14 0 0 7-7 12-7 18 0-6-7-11-7-18z" transform="translate(-7 -18)" fill="#ffcf3f" stroke="#1d1129" stroke-width="2.5"/></svg>`,
    mount(stage, ctx) {
      if (!window.L) { stage.innerHTML = '<p class="gwait">Die Kartenbibliothek konnte nicht geladen werden.</p>'; ctx.done(null, 'Karte fehlt', null); return; }
      const L = window.L;
      const me = ctx.me.id;
      // Gemeinsame Orte aus dem Startwert, leicht verschoben, damit es nicht immer derselbe Platz ist
      const opt = ctx.opts || {};
      const region = REGIONS.some(x => x.v === opt.region) ? opt.region : 'welt';
      const GUESS = [30, 60, 90, 120].includes(+opt.zeit) ? +opt.zeit : 60;
      const scale = scaleFor(region);
      const spots = pickSpots(ctx.rng, region).map(([lat, lng, name, cc]) => ({ lat: lat + (ctx.rng() - 0.5) * 0.003, lng: lng + (ctx.rng() - 0.5) * 0.004, name: region.startsWith('l:') ? name : `${name}, ${LAND[cc][0]}`, pick: ctx.rng() }));
      const street = !!cfg.mapillaryToken;
      const chooser = ctx.players[0].id;
      const imgs = [];          // Straßenbild je Runde, für alle gleich: { id, lat, lng } oder { sat: 1, why }
      const localSat = [];      // nur bei mir Satellit (Grund), das Ziel bleibt trotzdem das gemeinsame
      const guesses = {};       // Spieler-ID -> [[lat, lng] | 0 je Runde]
      let r = -1, phase = 'guess', mine = null, submitted = false, tEnd = 0, viewer = null, viewMode = '';
      const timers = [];

      stage.innerHTML = `<div class="geo">
        <div class="geohud"><span class="gr"></span><span class="gt"></span><span class="gs">0 Punkte</span></div>
        <p class="gnote" hidden></p>
        <div class="geobox">
          <div class="geoview"><div class="gsat"></div><div class="gmly" hidden></div><p class="gload" hidden>Bild lädt …</p></div>
          <div class="geomap"><div class="gm"></div>
            <div class="gbar"><button class="btn gsub" disabled>Nadel setzen</button><button class="btn ghost gbig" aria-pressed="false">Karte groß</button></div></div>
          <div class="georev" hidden><div class="grm"></div><div class="grs"><h3 class="grh"></h3><ol class="grl"></ol></div></div>
        </div></div>`;
      const $ = s => stage.querySelector(s);
      const satEl = $('.gsat'), mlyEl = $('.gmly'), loadEl = $('.gload'), mapBox = $('.geomap'), sub = $('.gsub'), big = $('.gbig');

      // Karte zum Tippen
      const gmap = L.map($('.gm'), { worldCopyJump: true, minZoom: 1, zoomControl: true }).setView([30, 10], 1);
      L.tileLayer(TILE_MAP, { attribution: ATTR_MAP, subdomains: 'abcd', maxZoom: 18 }).addTo(gmap);
      const home = region === 'welt' ? null : L.latLngBounds(poolFor(region).map(o => [o[0], o[1]])).pad(0.2);
      const homeMap = () => (home ? gmap.fitBounds(home, { animate: false }) : gmap.setView([30, 10], 1, { animate: false }));
      homeMap();
      let myPin = null;
      gmap.on('click', e => {
        if (phase !== 'guess' || submitted) return;
        mine = e.latlng.wrap();
        if (!myPin) myPin = L.circleMarker(e.latlng, { radius: 9, color: '#1d1129', weight: 3, fillColor: ctx.color(me), fillOpacity: 1 }).addTo(gmap);
        else myPin.setLatLng(e.latlng);
        sub.disabled = false; sub.textContent = 'Tipp abgeben';
      });
      const resizeMap = () => setTimeout(() => gmap.invalidateSize(), 260);
      big.addEventListener('click', () => { const on = !mapBox.classList.contains('big'); mapBox.classList.toggle('big', on); big.setAttribute('aria-pressed', on); big.textContent = on ? 'Karte klein' : 'Karte groß'; resizeMap(); });
      mapBox.addEventListener('mouseenter', resizeMap);
      mapBox.addEventListener('mouseleave', resizeMap);

      // Satellitenbild
      const smap = L.map(satEl, { zoomControl: true, minZoom: 14, maxZoom: 18, attributionControl: true }).setView([0, 0], 16);
      L.tileLayer(TILE_SAT, { attribution: ATTR_SAT, maxZoom: 18 }).addTo(smap);

      // Auflösungskarte
      const rmap = L.map($('.grm'), { worldCopyJump: false, zoomControl: true }).setView([30, 10], 1);
      L.tileLayer(TILE_MAP, { attribution: ATTR_MAP, subdomains: 'abcd', maxZoom: 18 }).addTo(rmap);
      const rlayer = L.layerGroup().addTo(rmap);

      const answer = i => (imgs[i] && !imgs[i].sat ? [imgs[i].lat, imgs[i].lng] : [spots[i].lat, spots[i].lng]);
      const scoreOf = id => {
        let s = 0;
        for (let i = 0; i <= r && i < ROUNDS; i++) {
          if (i === r && phase === 'guess') break;
          const g = guesses[id]?.[i];
          if (okLL(g)) s += points(km(g, answer(i)), scale);
        }
        return s;
      };
      const label = () => phase === 'done' ? `${fmtP(scoreOf(me))} Punkte` : phase === 'reveal' ? `${fmtP(scoreOf(me))} Punkte nach Runde ${r + 1}` : `Runde ${r + 1}: ${submitted ? 'getippt' : 'sucht …'}`;
      const send = () => ctx.progress(label(), { g: guesses[me] || [], img: ctx.me.id === chooser ? imgs : undefined });

      // Wer die Bilder aussucht, sucht alle fünf vorab
      if (street && me === chooser) {
        spots.forEach((s, i) => {
          findImage(s.lat, s.lng, s.pick)
            .then(x => { imgs[i] = x || { sat: 1, why: 'none' }; })
            .catch(e => { console.warn('Mapillary-Suche fehlgeschlagen', e); imgs[i] = { sat: 1, why: 'net' }; })
            .then(() => { send(); if (i === r) showView(); });
        });
      }

      const note = i => {
        const n = $('.gnote');
        const why = !street ? 'token' : localSat[i] || (imgs[i] && imgs[i].sat ? imgs[i].why || 'none' : '');
        n.hidden = !why;
        if (why) { n.textContent = 'Satellitenbild statt Straßenbild: ' + (WHY[why] || WHY.none).replace('{c}', chooser === me ? 'dir' : ctx.name(chooser)); console.info('Wo bin ich?', why, n.textContent); }
      };
      const satFallback = (i, why) => { localSat[i] = why; if (i === r && phase === 'guess') { showSat(i); } };
      const showSat = i => {
        viewMode = 'sat';
        note(i);
        mlyEl.hidden = true; satEl.hidden = false; loadEl.hidden = true;
        const s = answer(i);
        smap.setMaxBounds(null);
        smap.invalidateSize();
        smap.setView(s, 16, { animate: false });
        smap.setMaxBounds(L.latLngBounds([s[0] - 0.03, s[1] - 0.045], [s[0] + 0.03, s[1] + 0.045]));
      };
      const showView = async () => {
        if (phase !== 'guess') return;
        const i = r;
        if (!street) return showSat(i);
        const im = imgs[i];
        if (!im && !localSat[i]) { satEl.hidden = true; mlyEl.hidden = true; loadEl.hidden = false; loadEl.textContent = 'Suche Straßenbild …'; return; }
        if (!im || im.sat || localSat[i]) return showSat(i);
        if (viewMode === 'mly' + i) return;
        viewMode = 'mly' + i;
        satEl.hidden = true; mlyEl.hidden = false; loadEl.hidden = false; loadEl.textContent = 'Straßenbild lädt …'; note(i);
        let mly;
        try { mly = await loadMapillary(); } catch (e) { console.warn(e); return satFallback(i, 'lib'); }
        if (r !== i) return;
        if (mly.isSupported && !mly.isSupported()) return satFallback(i, 'gl');
        try {
          // Mapillarys CSS setzt position: relative, dann hätte der Viewer keine Höhe. Direkt am Element erzwingen.
          mlyEl.style.cssText = 'position:absolute;top:0;right:0;bottom:0;left:0';
          if (!viewer) viewer = new mly.Viewer({ accessToken: cfg.mapillaryToken, container: mlyEl, component: { cover: false } });
          else viewer.resize();
          // Lädt das Bild nicht (z. B. Bildserver gesperrt), nach 10 Sekunden aufs Satellitenbild
          await Promise.race([viewer.moveTo(im.id), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung')), 10000))]);
          if (r === i && viewMode === 'mly' + i) loadEl.hidden = true;
        } catch (e) {
          console.warn('Straßenbild lädt nicht', e);
          if (r === i && viewMode === 'mly' + i) satFallback(i, /webgl/i.test(String(e)) ? 'gl' : 'img');
        }
      };

      const hud = () => {
        $('.gr').textContent = `Runde ${Math.min(r + 1, ROUNDS)} von ${ROUNDS}`;
        $('.gs').textContent = fmtP(scoreOf(me)) + ' Punkte';
      };
      const tick = () => {
        if (phase !== 'guess') return;
        const left = Math.max(0, Math.ceil((tEnd - performance.now()) / 1000));
        $('.gt').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
        // Ohne Straßenbild nach 8 Sekunden aufs Satellitenbild ausweichen
        if (street && !imgs[r] && !localSat[r] && performance.now() > tEnd - (GUESS - 8) * 1000) satFallback(r, 'wait');
        if (left <= 0) { submit(); reveal(); }
        else check();
      };
      const iv = setInterval(tick, 250);

      const startRound = i => {
        r = i; phase = 'guess'; mine = null; submitted = false;
        if (myPin) { gmap.removeLayer(myPin); myPin = null; }
        $('.georev').hidden = true; $('.geoview').hidden = false; mapBox.hidden = false; $('.gnote').hidden = true;
        sub.disabled = true; sub.textContent = 'Nadel setzen';
        homeMap(); timers.push(setTimeout(() => { gmap.invalidateSize(); if (!mine) homeMap(); }, 60)); resizeMap();
        tEnd = performance.now() + GUESS * 1000;
        hud(); tick(); showView(); send();
      };
      const submit = () => {
        if (submitted || phase !== 'guess') return;
        submitted = true;
        (guesses[me] = guesses[me] || [])[r] = mine ? [mine.lat, mine.lng] : 0;
        sub.disabled = true; sub.textContent = mine ? 'Abgegeben, warte auf die anderen …' : 'Kein Tipp';
        send(); check();
      };
      sub.addEventListener('click', submit);
      const check = () => {
        if (phase !== 'guess') return;
        const waiting = ctx.players.filter(p => ctx.present(p.id) && (guesses[p.id] || [])[r] === undefined);
        if (!waiting.length) reveal();
      };

      const revealList = () => {
        const ans = answer(r);
        const rows = ctx.players.map(p => {
          const g = guesses[p.id]?.[r];
          const d = okLL(g) ? km(g, ans) : null;
          return { p, d, pts: d == null ? 0 : points(d, scale), tot: scoreOf(p.id) };
        });
        const final = phase === 'done';
        rows.sort((a, b) => final ? b.tot - a.tot : b.pts - a.pts);
        $('.grh').textContent = final ? 'Endstand' : `Runde ${r + 1}: ${spots[r].name}`;
        $('.grl').innerHTML = rows.map(x => `<li class="${x.p.id === me ? 'me' : ''}"><i style="background:${x.p.color}"></i><span class="nm">${PR.esc(x.p.id === me ? 'Du' : x.p.name)}</span>`
          + (final ? `<b>${fmtP(x.tot)}</b>` : `<span class="dist">${x.d == null ? 'kein Tipp' : fmtKm(x.d)}</span><b>+${fmtP(x.pts)}</b>`) + '</li>').join('');
        rlayer.clearLayers();
        const ansIcon = L.circleMarker(ans, { radius: 11, color: '#1d1129', weight: 4, fillColor: '#fff8e6', fillOpacity: 1 }).bindTooltip(spots[r].name, { permanent: true, direction: 'top', offset: [0, -10] });
        rlayer.addLayer(ansIcon);
        const pts = [ans];
        for (const x of rows) {
          const g = guesses[x.p.id]?.[r];
          if (!okLL(g)) continue;
          pts.push(g);
          rlayer.addLayer(L.polyline([g, ans], { color: x.p.color, weight: 3, dashArray: '6 6' }));
          rlayer.addLayer(L.circleMarker(g, { radius: 8, color: '#1d1129', weight: 2, fillColor: x.p.color, fillOpacity: 1 }));
        }
        return pts;
      };
      const reveal = () => {
        if (phase !== 'guess') return;
        phase = 'reveal';
        $('.gnote').hidden = true;
        $('.geoview').hidden = true; mapBox.hidden = true; $('.georev').hidden = false;
        $('.gt').textContent = r + 1 < ROUNDS ? 'Auflösung' : 'Ende';
        hud(); send();
        rmap.invalidateSize();
        const pts = revealList();
        if (pts.length > 1) rmap.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 12 });
        else rmap.setView(pts[0], 5);
        timers.push(setTimeout(() => (r + 1 < ROUNDS ? startRound(r + 1) : finish()), REVEAL * 1000));
      };
      const finish = () => {
        phase = 'done';
        revealList(); hud(); send();
        const total = scoreOf(me);
        ctx.done(total, `${fmtP(total)} Punkte`, total > 0 && region === 'welt' ? total : null);
      };

      ctx.onProgress((id, x) => {
        if (!x) return;
        if (Array.isArray(x.g) && ctx.players.some(p => p.id === id)) guesses[id] = x.g.slice(0, ROUNDS).map(g => (okLL(g) ? g : g === 0 ? 0 : undefined));
        if (id === chooser && Array.isArray(x.img)) {
          x.img.slice(0, ROUNDS).forEach((im, i) => {
            if (imgs[i] || !im) return;
            if (im.sat) imgs[i] = { sat: 1, why: im.why === 'net' ? 'net' : 'none' };
            else if (typeof im.id === 'string' && /^\d{1,30}$/.test(im.id) && okLL([im.lat, im.lng])) imgs[i] = { id: im.id, lat: im.lat, lng: im.lng };
            if (localSat[i] === 'wait') localSat[i] = '';
            if (i === r) showView();
          });
        }
        if (phase === 'guess') check(); else if (phase === 'reveal' || phase === 'done') revealList();
      });
      // Zwischenstand regelmäßig wiederholen, falls eine Nachricht verloren geht
      const rep = setInterval(send, 2000);
      const key = e => { if (e.key === 'Enter' && phase === 'guess' && mine && !submitted) submit(); };
      addEventListener('keydown', key);
      startRound(0);
      return () => {
        clearInterval(iv); clearInterval(rep); timers.forEach(clearTimeout); removeEventListener('keydown', key);
        try { viewer?.remove(); } catch (e) { /* egal */ } gmap.remove(); smap.remove(); rmap.remove();
      };
    }
  });
}
