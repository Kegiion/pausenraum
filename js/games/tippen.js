{
  const W = ('kaffee pause büro meeting drucker tastatur montag freitag kollege projekt termin kalender mittag kantine fenster stuhl tisch ' +
    'monitor maus kabel ordner akte notiz zettel stift papier telefon nachricht antwort frage idee plan ziel team runde spiel punkt ' +
    'sieg zeit uhr minute stunde woche morgen abend feierabend urlaub sonne regen wolke wind wasser tee keks kuchen brot apfel banane ' +
    'schnell langsam heute gestern immer manchmal vielleicht genau richtig falsch gut besser groß klein neu alt hell dunkel warm kalt ' +
    'leise laut ruhig bunt einfach schwer leicht schön super prima klar sicher bitte danke hallo ja nein und oder aber weil dann wenn ' +
    'noch schon auch nur sehr mehr viel wenig alles nichts etwas jeder hier dort oben unten links rechts vorne hinten zurück weiter ' +
    'tasse milch zucker becher küche treppe aufzug flur tür schlüssel jacke schirm fahrrad bahn auto bus straße stadt dorf haus').split(' ');
  const N = 28, LIMIT = 90;

  GAMES.push({
    id: 'tippen', name: 'Tipp-Rennen', better: 'high', limit: LIMIT + 5,
    fmt: v => Math.round(v) + ' WPM',
    tag: '1–20 Spieler · 1 Min.',
    blurb: 'Alle tippen denselben Text um die Wette. Wer zuerst durch ist, gewinnt.',
    how: 'Alle bekommen dieselben Wörter. Tippe das markierte Wort und drücke die Leertaste. Ein falsches Wort musst du korrigieren, bevor es weitergeht. Oben siehst du, wie weit die anderen sind. Gewertet werden Wörter pro Minute (fünf Zeichen sind ein Wort).',
    art: `<svg viewBox="0 0 200 120" aria-hidden="true"><rect x="20" y="40" width="160" height="66" rx="10" fill="#1d1129"/>${[0, 1, 2].map(r => [0, 1, 2, 3, 4, 5, 6, 7].map(c => `<rect x="${30 + c * 18 + r * 4}" y="${48 + r * 18}" width="14" height="14" rx="3" fill="${r === 1 && c === 3 ? '#ffcf3f' : '#4a3a5c'}"/>`).join('')).join('')}<rect x="66" y="96" width="70" height="6" rx="3" fill="#4a3a5c"/><rect x="22" y="10" width="156" height="6" rx="3" fill="#4a3a5c"/><circle cx="120" cy="13" r="6" fill="#ffcf3f"/><rect x="22" y="22" width="156" height="6" rx="3" fill="#4a3a5c"/><circle cx="84" cy="25" r="6" fill="#ff5a4e"/></svg>`,
    mount(stage, ctx) {
      const ws = Array.from({ length: N }, () => W[ctx.rng() * W.length | 0]);
      const total = ws.reduce((a, w) => a + w.length + 1, 0) - 1;
      stage.innerHTML = `<div class="ty"><div class="race">${ctx.players.map(p => `<div class="lane" data-id="${PR.esc(p.id)}"><span class="ln">${PR.esc(p.id === ctx.me.id ? 'Du' : p.name)}</span><span class="track"><i style="background:${p.color};left:0%"></i></span><span class="lw">0</span></div>`).join('')}</div>
        <div class="tyhud"><span><b class="tt">${LIMIT}</b> Sekunden</span><span><b class="tw">0</b> WPM</span></div>
        <div class="words">${ws.map(w => `<span>${w}</span>`).join(' ')}</div>
        <input id="ty-in" class="tin" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Hier tippen" aria-label="Eingabe"></div>`;
      const box = stage.querySelector('.words'), inp = stage.querySelector('.tin'), tt = stage.querySelector('.tt'), tw = stage.querySelector('.tw');
      let i = 0, chars = 0, finished = false;
      const t0 = performance.now();
      const lane = (id, p, wpm) => {
        const el = [...stage.querySelectorAll('.lane')].find(l => l.dataset.id === id);
        if (!el) return;
        el.querySelector('i').style.left = Math.min(100, p * 100) + '%';
        el.querySelector('.lw').textContent = p >= 1 ? 'Ziel' : wpm;
      };
      const wpmNow = () => Math.round(chars / 5 / (Math.max((performance.now() - t0) / 1000, 3) / 60));
      const cur = () => {
        const s = box.children[i];
        if (!s) return;
        s.classList.add('cur');
        const lh = parseFloat(getComputedStyle(box).lineHeight) || 40;
        const row = Math.floor((s.offsetTop - box.firstElementChild.offsetTop) / lh + 0.2);
        box.scrollTop = Math.max(0, row - 1) * lh;
      };
      const report = () => { const p = chars / total, w = wpmNow(); lane(ctx.me.id, p, w); ctx.progress(p >= 1 ? 'im Ziel' : Math.round(p * 100) + ' %', { p, w }); };
      const finish = (all) => {
        if (finished) return;
        finished = true; inp.disabled = true; clearInterval(tm);
        const el = (performance.now() - t0) / 1000;
        const wpm = Math.round(chars / 5 / (el / 60));
        tw.textContent = wpm;
        report();
        if (all) ctx.done(wpm, `${wpm} WPM`, wpm);
        else ctx.done(wpm, `${wpm} WPM · ${Math.round(chars / total * 100)} %`, null);
      };
      const tm = setInterval(() => {
        const el = (performance.now() - t0) / 1000;
        tt.textContent = Math.max(0, Math.ceil(LIMIT - el));
        tw.textContent = wpmNow();
        if (el >= LIMIT) finish(false);
      }, 200);
      inp.addEventListener('input', () => {
        if (finished) return;
        const s = box.children[i], target = ws[i];
        let v = inp.value;
        const last = i === N - 1;
        if (/\s$/.test(v) || (last && v === target)) {
          const w = v.trim();
          if (w === target) {
            chars += target.length + (last ? 0 : 1);
            s.className = 'ok'; i++; inp.value = '';
            report();
            if (i >= N) return finish(true);
            cur();
          } else { inp.value = v.replace(/\s+$/, ''); s.classList.add('err'); }
          return;
        }
        s.classList.toggle('err', !target.startsWith(v));
      });
      ctx.onProgress((id, x) => { if (x && typeof x.p === 'number') lane(id, Math.max(0, Math.min(1, x.p)), Math.round(+x.w || 0)); });
      cur(); inp.focus();
      return () => clearInterval(tm);
    }
  });
}
