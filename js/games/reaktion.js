{
  const R = 5, GO = 1500, SHOW = 1300;

  GAMES.push({
    id: 'reaktion', name: 'Reaktion', better: 'low', limit: 60,
    fmt: v => Math.round(v) + ' ms',
    tag: '1–20 Spieler · 30 Sek.',
    blurb: 'Alle warten gleichzeitig auf Grün. Wer im Schnitt am schnellsten drückt, gewinnt.',
    how: 'Fünf Runden, für alle gleichzeitig. Wird das Feld grün, sofort klicken, tippen oder die Leertaste drücken. Zu früh gedrückt oder verpasst kostet 1000 ms. Am Ende zählt dein Schnitt.',
    art: `<svg viewBox="0 0 200 120" aria-hidden="true"><rect x="58" y="14" width="40" height="92" rx="12" fill="#1d1129"/><circle cx="78" cy="38" r="12" fill="#ff5a4e"/><circle cx="78" cy="68" r="12" fill="#4a3a5c"/><circle cx="78" cy="94" r="9" fill="#3ddc84" opacity=".35"/><circle cx="140" cy="66" r="34" fill="#fff8e6"/><circle cx="140" cy="66" r="27" fill="none" stroke="#2b1a3d" stroke-width="3"/><rect x="134" y="22" width="12" height="9" rx="2" fill="#fff8e6"/><path d="M140 66 L140 46 M140 66 L154 74" stroke="#ff5a4e" stroke-width="4" stroke-linecap="round"/><circle cx="140" cy="66" r="4" fill="#2b1a3d"/><path d="M28 40l10 8-12 4 12 10" fill="none" stroke="#ffcf3f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    mount(stage, ctx) {
      const delays = Array.from({ length: R }, () => 1300 + ctx.rng() * 2700);
      stage.innerHTML = `<div class="rx"><button class="pad idle"><b>Gleich geht's los</b><span>Runde 1 von ${R}</span></button><div class="dots"></div><p class="rxbest"></p></div>`;
      const pad = stage.querySelector('.pad'), b = pad.querySelector('b'), s = pad.querySelector('span'), dots = stage.querySelector('.dots'), bestEl = stage.querySelector('.rxbest');
      const show = (cls, big, small) => { pad.className = 'pad ' + cls; b.textContent = big; s.textContent = small; };
      const res = [], fastest = [];
      let r = -1, st = 'pre', t0 = 0, timers = [];
      const at = (ms, fn) => timers.push(setTimeout(fn, ms));
      const drawDots = () => {
        dots.innerHTML = Array.from({ length: R }, (_, i) => `<i class="${res[i] != null ? 'f' : ''}">${res[i] != null ? (res[i] >= 1000 ? '+1000' : res[i] + ' ms') : 'Runde ' + (i + 1)}</i>`).join('');
      };
      const record = (ms, why) => {
        res[r] = ms; drawDots();
        ctx.progress(`Runde ${r + 1}: ${why || ms + ' ms'}`, { r, ms });
        noteFast(ctx.me.id, r, ms);
      };
      const noteFast = (id, rr, ms) => {
        if (ms >= 1000) return;
        if (!fastest[rr] || ms < fastest[rr].ms) fastest[rr] = { id, ms };
        const f = fastest[rr];
        bestEl.textContent = `Schnellste Hand in Runde ${rr + 1}: ${f.id === ctx.me.id ? 'du' : ctx.name(f.id)} mit ${f.ms} ms`;
      };
      // Feste Zeitleiste: Grün kommt für alle im Raum im selben Moment.
      let T = 900;
      delays.forEach((d, i) => {
        at(T, () => { r = i; st = 'wait'; show('wait', 'Warten …', `Runde ${i + 1} von ${R}`); });
        at(T + d, () => {
          if (st === 'early') return;
          st = 'go'; t0 = 0; show('go', 'JETZT!', '');
          requestAnimationFrame(() => { t0 = performance.now(); });
        });
        at(T + d + GO, () => {
          if (st === 'go') { st = 'shown'; show('early', 'Verpasst!', '+1000 ms'); record(1000, 'verpasst'); }
        });
        T += d + GO + SHOW;
      });
      at(T, () => {
        st = 'done';
        const avg = Math.round(res.reduce((a, c) => a + c, 0) / R);
        show('done', `Schnitt: ${avg} ms`, 'Warte auf die anderen …');
        ctx.done(avg, avg + ' ms', res.every(x => x < 1000) ? avg : null);
      });
      const hit = () => {
        if (st === 'wait') { st = 'early'; show('early', 'Zu früh!', '+1000 ms Strafe'); record(1000, 'zu früh'); }
        else if (st === 'go' && t0) { const ms = Math.round(performance.now() - t0); st = 'shown'; show('idle', ms + ' ms', r + 1 < R ? 'Gleich kommt die nächste Runde' : 'Das war die letzte Runde'); record(ms); }
      };
      pad.addEventListener('pointerdown', e => { e.preventDefault(); hit(); });
      pad.addEventListener('click', e => e.preventDefault());
      const key = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) hit(); } };
      addEventListener('keydown', key);
      ctx.onProgress((id, x) => { if (x && Number.isInteger(x.r) && typeof x.ms === 'number') noteFast(id, x.r, Math.round(x.ms)); });
      drawDots();
      return () => { timers.forEach(clearTimeout); removeEventListener('keydown', key); };
    }
  });
}
