{
  const N = 9, M = 10, LIMIT = 240;
  const sec = v => v.toFixed(1).replace('.', ',') + ' s';

  GAMES.push({
    id: 'minen', name: 'Minenfeld', better: 'low', limit: LIMIT + 5,
    fmt: sec,
    tag: '1–20 Spieler · 1–3 Min.',
    blurb: 'Alle räumen dasselbe Minenfeld. Wer zuerst fertig ist, gewinnt. Wer eine Mine trifft, ist raus.',
    how: 'Alle bekommen dasselbe Feld, ein sicherer Bereich ist schon aufgedeckt. Klick deckt auf, Rechtsklick (oder lange drücken, oder Flaggen-Modus) setzt eine Flagge. Eine Zahl zeigt, wie viele Minen in den acht Nachbarfeldern liegen. Klick auf eine Zahl mit genug Flaggen deckt die restlichen Nachbarn auf. Wer eine Mine trifft, ist raus und wird nach Fortschritt gewertet.',
    art: `<svg viewBox="0 0 200 120" aria-hidden="true">${[0, 1, 2, 3].map(r => [0, 1, 2, 3, 4, 5].map(c => { const o = (r + c) % 3 !== 0 || r === 3; return `<rect x="${34 + c * 23}" y="${14 + r * 23}" width="21" height="21" rx="4" fill="${o ? '#56437a' : '#fff8e6'}"/>`; }).join('')).join('')}<text x="44" y="30" font-family="Rubik,sans-serif" font-size="14" font-weight="800" fill="#2b1a3d" text-anchor="middle">1</text><text x="113" y="53" font-family="Rubik,sans-serif" font-size="14" font-weight="800" fill="#ff5a4e" text-anchor="middle">3</text><path d="M137 80 v-16 l11 5 -11 5" fill="#ff5a4e" stroke="#fff8e6" stroke-width="2" stroke-linejoin="round"/><circle cx="160" cy="104" r="8" fill="#1d1129"/><path d="M160 92v24M148 104h24" stroke="#1d1129" stroke-width="3"/></svg>`,
    mount(stage, ctx) {
      stage.innerHTML = `<div class="mhud"><span><b class="ml">${M}</b> Minen übrig</span><span><b class="mt">0,0</b> s</span>
        <button class="btn flag" aria-pressed="false">Flaggen-Modus</button></div>
        <div class="mf" style="--n:${N}">${Array.from({ length: N * N }, (_, i) => `<button data-i="${i}" aria-label="Feld ${i % N + 1}, ${(i / N | 0) + 1}"></button>`).join('')}</div>
        <p class="mmsg">Der sichere Startbereich ist schon aufgedeckt. Los!</p>`;
      const cells = [...stage.querySelectorAll('.mf button')], ml = stage.querySelector('.ml'), mt = stage.querySelector('.mt'), msg = stage.querySelector('.mmsg'), flagBtn = stage.querySelector('.flag');
      const nb = i => {
        const x = i % N, y = i / N | 0, r = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < N && ny < N) r.push(ny * N + nx);
        }
        return r;
      };
      // Gemeinsames Feld aus dem Startwert, plus ein gemeinsames sicheres Startfeld
      let mine, adj, start;
      for (;;) {
        mine = Array(N * N).fill(false);
        let n = 0;
        while (n < M) { const i = ctx.rng() * N * N | 0; if (!mine[i]) { mine[i] = true; n++; } }
        adj = mine.map((_, i) => nb(i).filter(j => mine[j]).length);
        const zeros = adj.map((a, i) => (!mine[i] && !a ? i : -1)).filter(i => i >= 0);
        if (zeros.length) { start = zeros[ctx.rng() * zeros.length | 0]; break; }
      }
      const open = Array(N * N).fill(false), flag = Array(N * N).fill(false);
      let over = false, flagMode = false, lp = 0, skipClick = false;
      const t0 = performance.now();
      const safeTotal = N * N - M;
      const pct = () => Math.round(open.filter((o, i) => o && !mine[i]).length / safeTotal * 100);
      const tm = setInterval(() => {
        const el = (performance.now() - t0) / 1000;
        if (!over) mt.textContent = el.toFixed(1).replace('.', ',');
        if (!over && el > LIMIT) { over = true; msg.textContent = 'Zeit ist um!'; ctx.done(1000 + (100 - pct()), `${pct()} % geschafft`, null); }
      }, 100);
      const reveal = i => {
        if (open[i] || flag[i]) return;
        if (mine[i]) return lose(i);
        const st = [i];
        while (st.length) {
          const k = st.pop();
          if (open[k] || flag[k]) continue;
          open[k] = true;
          if (!adj[k]) nb(k).forEach(j => { if (!open[j] && !mine[j]) st.push(j); });
        }
      };
      const lose = i => {
        if (over) return;
        over = true; clearInterval(tm);
        const p = pct();
        cells[i].classList.add('boom');
        mine.forEach((m, k) => { if (m) open[k] = true; });
        msg.textContent = `Bumm! Mine bei ${p} %. Du schaust jetzt zu.`;
        ctx.progress(`Mine bei ${p} %`, { p, boom: 1 });
        ctx.done(1000 + (100 - p), `Mine bei ${p} %`, null);
      };
      const checkWin = () => {
        if (over || open.filter(Boolean).length !== safeTotal) return;
        over = true; clearInterval(tm);
        const s = Math.round((performance.now() - t0) / 100) / 10;
        mt.textContent = s.toFixed(1).replace('.', ',');
        mine.forEach((m, k) => { if (m) flag[k] = true; });
        msg.textContent = `Geschafft in ${sec(s)}!`;
        ctx.progress(`fertig: ${sec(s)}`, { p: 100 });
        ctx.done(s, sec(s), s);
      };
      const act = (i, asFlag) => {
        if (over) return;
        if (asFlag) { if (!open[i]) flag[i] = !flag[i]; render(); return; }
        if (open[i] && adj[i]) {
          const ns = nb(i);
          if (ns.filter(j => flag[j]).length === adj[i]) ns.forEach(reveal);
        } else reveal(i);
        checkWin(); render();
        if (!over) ctx.progress(pct() + ' %', { p: pct() });
      };
      const NUM = ['', '#5ab0ff', '#3ddc84', '#ff5a4e', '#c58bff', '#ff9f43', '#4dd6c9', '#fff8e6', '#bfb0cc'];
      const render = () => {
        cells.forEach((c, i) => {
          const o = open[i];
          c.classList.toggle('o', o);
          c.classList.toggle('f', !o && flag[i]);
          c.classList.toggle('m', o && mine[i]);
          c.textContent = o && !mine[i] && adj[i] ? adj[i] : '';
          c.style.color = o ? NUM[adj[i]] : '';
        });
        ml.textContent = M - flag.filter(Boolean).length;
      };
      const field = stage.querySelector('.mf');
      field.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (skipClick) { skipClick = false; return; }
        act(+b.dataset.i, flagMode);
      });
      field.addEventListener('contextmenu', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); act(+b.dataset.i, true); });
      field.addEventListener('pointerdown', e => {
        const b = e.target.closest('button'); if (!b || e.pointerType === 'mouse') return;
        clearTimeout(lp);
        lp = setTimeout(() => { skipClick = true; act(+b.dataset.i, true); navigator.vibrate?.(20); }, 380);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => field.addEventListener(t, () => clearTimeout(lp)));
      flagBtn.addEventListener('click', () => { flagMode = !flagMode; flagBtn.setAttribute('aria-pressed', flagMode); flagBtn.classList.toggle('on', flagMode); });
      reveal(start); render();
      ctx.progress(pct() + ' %', { p: pct() });
      return () => { clearInterval(tm); clearTimeout(lp); };
    }
  });
}
