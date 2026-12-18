{
  // Echte, zusammenhängende Texte. Alle im Raum tippen denselben.
  const TEXTE = [
    'Die Kaffeemaschine im dritten Stock ist das wahre Herz der Firma. Hier werden Projekte gerettet, Gerüchte geboren und Entscheidungen getroffen, die in keinem Meeting jemals zur Sprache kommen.',
    'Wer zuletzt den Drucker benutzt hat, muss das Papier nachfüllen. So steht es auf dem Zettel an der Wand, und trotzdem blinkt das kleine rote Licht schon wieder seit Montag.',
    'Ein Meeting ohne Tagesordnung ist wie eine Reise ohne Ziel. Man sitzt lange zusammen, redet über vieles und geht am Ende mit dem Gefühl, dass eine kurze Mail gereicht hätte.',
    'Der Aufzug hält in jedem Stockwerk, obwohl niemand ein- oder aussteigt. Die Kollegen aus der Buchhaltung nehmen deshalb seit Jahren die Treppe und sind erstaunlich gut in Form.',
    'Freitagnachmittag ist die ruhigste Zeit der Woche. Die Postfächer sind leer, die Kalender auch, und irgendwo im Großraumbüro duftet es nach frischem Kuchen aus der Kantine.',
    'Honig verdirbt nicht. In alten Gräbern in Ägypten hat man Töpfe mit Honig gefunden, der nach Tausenden von Jahren noch genießbar war. Das schafft kein Joghurt aus unserem Kühlschrank.',
    'Ein Oktopus hat drei Herzen und blaues Blut. Zwei Herzen pumpen das Blut durch die Kiemen, das dritte versorgt den restlichen Körper. Beim Schwimmen setzt dieses dritte Herz kurz aus.',
    'Der kürzeste Krieg der Geschichte dauerte nur etwa vierzig Minuten. Im Jahr 1896 ergab sich Sansibar nach einem kurzen Beschuss durch britische Schiffe. Danach war wieder Ruhe.',
    'Bananen sind botanisch gesehen Beeren, Erdbeeren dagegen nicht. Die Natur hält sich eben nicht an unsere Vorstellung davon, wie eine Beere auszusehen hat und wo sie wachsen sollte.',
    'Auf der Venus dauert ein Tag länger als ein ganzes Jahr. Der Planet dreht sich so langsam um sich selbst, dass er die Sonne schneller umrundet als sich einmal um die eigene Achse.',
    'Wer die Mittagspause am Schreibtisch verbringt, kommt nicht schneller voran. Ein kurzer Spaziergang an der frischen Luft macht den Kopf frei und spart am Nachmittag oft eine Stunde Grübelei.',
    'Das Passwort braucht zwölf Zeichen, eine Zahl und ein Sonderzeichen und darf keinem der letzten zehn ähneln. Am Ende steht es dann doch wieder auf einem Zettel unter der Tastatur.',
    'Die Pflanze auf der Fensterbank hat drei Umzüge, zwei Chefs und eine Urlaubsvertretung überlebt. Niemand weiß genau, wer sie gießt, aber sie wächst jedes Jahr ein Stück weiter.',
    'In der Teeküche stehen vierzehn Tassen, aber nur zwei davon sind wirklich beliebt. Wer morgens zu spät kommt, trinkt aus dem Becher mit dem verblassten Logo der Weihnachtsfeier.',
    'Der Eiffelturm ist im Sommer etwa fünfzehn Zentimeter höher als im Winter. Das Metall dehnt sich bei Wärme aus und zieht sich bei Kälte wieder zusammen. Paris wächst also jeden Sommer.',
    'Videokonferenzen beginnen immer mit derselben Frage: Hört ihr mich? Danach folgen ein kurzes Schweigen, ein Echo und die Erkenntnis, dass das Mikrofon die ganze Zeit stumm war.',
    'Katzen verbringen etwa zwei Drittel ihres Lebens mit Schlafen. Eine neun Jahre alte Katze war also nur rund drei Jahre wach. Ein Lebensstil, um den man sie manchmal beneidet.',
    'Die Tastatur sammelt mehr Krümel, als man glauben möchte. Wer sie einmal umdreht und kräftig schüttelt, findet Reste von Keksen, Brötchen und dem Geburtstagskuchen vom letzten Herbst.',
    'Die Chinesische Mauer ist aus dem Weltall mit bloßem Auge nicht zu sehen. Sie ist zwar sehr lang, aber viel zu schmal. Gut zu erkennen sind dagegen nachts die hell erleuchteten Städte.',
    'Faultiere können ihren Atem länger anhalten als Delfine. Sie verlangsamen dabei ihren Herzschlag und bleiben bis zu vierzig Minuten unter Wasser. Eile kennen sie in keiner Lebenslage.'
  ];
  const LIMIT = 100, READY = 3000;

  GAMES.push({
    id: 'tippen', name: 'Tipp-Rennen', better: 'high', limit: LIMIT + 8, ownCountdown: true,
    fmt: v => Math.round(v) + ' WPM',
    tag: '1–20 Spieler · 1 Min.',
    blurb: 'Alle tippen denselben Text um die Wette. Oben siehst du live, wer vorne liegt.',
    how: 'Lies den Text schon während des Countdowns. Bei „Los!“ tippst du Wort für Wort, jeweils mit Leertaste danach. Ein Tippfehler wird rot, dann erst korrigieren. Oben fahren alle als Strahl um die Wette, wer zuerst im Ziel ist, gewinnt. Gewertet wird in Wörtern pro Minute.',
    art: `<svg viewBox="0 0 200 120" aria-hidden="true"><rect x="16" y="16" width="168" height="12" rx="6" fill="#3b2a52"/><rect x="16" y="16" width="120" height="12" rx="6" fill="#ffcf3f"/><circle cx="136" cy="22" r="9" fill="#fff8e6" stroke="#1d1129" stroke-width="3"/><rect x="16" y="36" width="168" height="12" rx="6" fill="#3b2a52"/><rect x="16" y="36" width="84" height="12" rx="6" fill="#ff5a4e"/><circle cx="100" cy="42" r="9" fill="#fff8e6" stroke="#1d1129" stroke-width="3"/><rect x="24" y="62" width="152" height="46" rx="8" fill="#1d1129"/><rect x="34" y="72" width="44" height="8" rx="4" fill="#3ddc84"/><rect x="84" y="72" width="30" height="8" rx="4" fill="#fff8e6"/><rect x="120" y="72" width="44" height="8" rx="4" fill="#6d5a85"/><rect x="34" y="88" width="60" height="8" rx="4" fill="#6d5a85"/><rect x="100" y="88" width="40" height="8" rx="4" fill="#6d5a85"/><path d="M178 12v40" stroke="#fff8e6" stroke-width="3"/><path d="M178 12h12v10h-12" fill="#fff8e6"/></svg>`,
    mount(stage, ctx) {
      const text = TEXTE[Math.floor(ctx.rng() * TEXTE.length)];
      const ws = text.split(' ');
      const total = text.length;
      const others = ctx.players.filter(p => p.id !== ctx.me.id);
      const lanes = [ctx.players.find(p => p.id === ctx.me.id) || ctx.me, ...others];
      stage.innerHTML = `<div class="ty">
        <div class="track">${lanes.map(p => `<div class="lane${p.id === ctx.me.id ? ' me' : ''}" data-id="${PR.esc(p.id)}" style="--c:${p.color}">
          <span class="beam"><span class="tip"><b>${PR.esc(p.id === ctx.me.id ? 'Du' : p.name)}</b><em>0</em></span></span></div>`).join('')}
          <span class="finish" aria-hidden="true"></span></div>
        <div class="tyhud"><span><b class="tt">${LIMIT}</b> s</span><span><b class="tw">0</b> WPM</span><span class="tpl"></span></div>
        <div class="tybox"><p class="words">${ws.map(w => `<span>${PR.esc(w)}</span>`).join(' ')}</p><div class="tycd"><b>3</b></div></div>
        <input id="ty-in" class="tin" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Gleich geht's los …" aria-label="Eingabe" disabled></div>`;
      const $ = s => stage.querySelector(s);
      const box = $('.words'), inp = $('.tin'), tt = $('.tt'), tw = $('.tw'), cd = $('.tycd'), place = $('.tpl');
      const spans = [...box.children];
      const finishers = [];
      let i = 0, chars = 0, finished = false, t0 = 0, tm = 0, cdT = 0;

      const setLane = (id, p, wpm) => {
        const el = [...stage.querySelectorAll('.lane')].find(l => l.dataset.id === id);
        if (!el) return;
        el.style.setProperty('--p', Math.max(0, Math.min(1, p)));
        el.querySelector('em').textContent = p >= 1 ? 'Ziel' : wpm + ' WPM';
        el.classList.toggle('done', p >= 1);
        if (p >= 1 && !finishers.includes(id)) { finishers.push(id); el.dataset.rank = finishers.length; }
      };
      const wpmNow = () => Math.round(chars / 5 / (Math.max((performance.now() - t0) / 1000, 2) / 60));
      const mark = () => {
        spans.forEach((s, k) => { s.className = k < i ? 'ok' : k === i ? 'cur' : ''; });
        const s = spans[i];
        if (s) {
          const v = inp.value, w = ws[i];
          // Buchstabe für Buchstabe einfärben
          s.innerHTML = [...w].map((c, k) => `<i class="${k < v.length ? (v[k] === c ? 'g' : 'b') : ''}">${PR.esc(c)}</i>`).join('') + (v.length > w.length ? '<i class="b">…</i>' : '');
          s.classList.toggle('err', !w.startsWith(v));
        }
        spans.forEach((x, k) => { if (k !== i && x.firstElementChild) x.textContent = ws[k]; });
      };
      const report = () => {
        const p = chars / total, w = wpmNow();
        setLane(ctx.me.id, p, w);
        ctx.progress(p >= 1 ? 'im Ziel' : Math.round(p * 100) + ' %', { p, w });
      };
      const finish = all => {
        if (finished) return;
        finished = true; inp.disabled = true; clearInterval(tm);
        const el = Math.max((performance.now() - t0) / 1000, 1);
        const wpm = Math.round(chars / 5 / (el / 60));
        tw.textContent = wpm;
        report();
        if (all) {
          const rank = finishers.indexOf(ctx.me.id) + 1;
          place.textContent = rank ? `Platz ${rank} im Ziel!` : 'Im Ziel!';
          place.classList.add('pop');
          ctx.done(wpm, `${wpm} WPM`, wpm);
        } else {
          place.textContent = 'Zeit ist um!';
          ctx.done(wpm, `${wpm} WPM · ${Math.round(chars / total * 100)} %`, null);
        }
      };
      const go = () => {
        cd.querySelector('b').textContent = 'Los!';
        cd.classList.add('go');
        setTimeout(() => { cd.hidden = true; }, 700);
        inp.disabled = false; inp.placeholder = 'Tippen!'; inp.focus();
        t0 = performance.now();
        tm = setInterval(() => {
          const el = (performance.now() - t0) / 1000;
          tt.textContent = Math.max(0, Math.ceil(LIMIT - el));
          tw.textContent = wpmNow();
          if (el >= LIMIT) finish(false);
        }, 200);
      };
      // Eigener Countdown: Text ist schon lesbar, Tippen geht erst ab "Los!"
      const startAt = ctx.startAt || performance.now() + READY;
      const count = () => {
        const left = Math.ceil((startAt - performance.now()) / 1000);
        if (left <= 0) return go();
        const b = cd.querySelector('b');
        if (b.textContent !== String(left)) { b.textContent = left; cd.classList.remove('tick'); void cd.offsetWidth; cd.classList.add('tick'); }
        cdT = setTimeout(count, 50);
      };
      count();

      inp.addEventListener('input', () => {
        if (finished || !t0) return;
        const v = inp.value, target = ws[i], last = i === ws.length - 1;
        if (/\s$/.test(v) || (last && v === target)) {
          if (v.trim() === target) {
            chars += target.length + (last ? 0 : 1);
            i++; inp.value = '';
            mark(); report();
            if (i >= ws.length) finish(true);
          } else { inp.value = v.replace(/\s+$/, ''); mark(); inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); }
          return;
        }
        mark();
      });
      ctx.onProgress((id, x) => { if (x && typeof x.p === 'number') setLane(id, x.p, Math.round(+x.w || 0)); });
      mark();
      lanes.forEach(p => setLane(p.id, 0, 0));
      return () => { clearInterval(tm); clearTimeout(cdT); };
    }
  });
}
