{
  const C = 7, R = 6, DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const lowest = (b, c) => { for (let r = R - 1; r >= 0; r--) if (!b[r * C + c]) return r; return -1; };
  const line = (b, r, c) => {
    const p = b[r * C + c];
    for (const [dr, dc] of DIRS) {
      const cells = [r * C + c];
      for (const s of [1, -1]) {
        let rr = r + dr * s, cc = c + dc * s;
        while (rr >= 0 && rr < R && cc >= 0 && cc < C && b[rr * C + cc] === p) { cells.push(rr * C + cc); rr += dr * s; cc += dc * s; }
      }
      if (cells.length >= 4) return cells;
    }
    return null;
  };

  GAMES.push({
    id: 'vier', name: 'Vier in einer Reihe', better: 'high', limit: 900, min: 2, spectate: true,
    fmt: v => String(v),
    tag: '2 Spieler, der Rest schaut zu',
    blurb: 'Zwei aus dem Raum spielen gegeneinander, alle anderen fiebern mit. Jede Runde sind zwei andere dran.',
    how: 'Klick auf eine Spalte (oder Taste 1 bis 7) wirft einen Stein ein. Wer zuerst vier Steine waagerecht, senkrecht oder diagonal in einer Reihe hat, gewinnt. Jede neue Partie sind zwei andere Leute aus dem Raum dran, alle anderen schauen live zu. Sieg 3 Punkte, Unentschieden 1.',
    // jede Runde zwei andere Spieler
    pick(players, round) {
      const n = players.length, i = round % n;
      return [players[i].id, players[(i + 1) % n].id];
    },
    points(ranked) {
      if (ranked.length === 2 && ranked[0].s === ranked[1].s) return { [ranked[0].id]: 1, [ranked[1].id]: 1 };
      return ranked.length ? { [ranked[0].id]: 3 } : {};
    },
    art: `<svg viewBox="0 0 200 120" aria-hidden="true"><rect x="40" y="12" width="120" height="100" rx="10" fill="#1d1129"/>${[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4, 5].map(c => { const k = '..........y.....ry....ryy..rry.r'.charAt(r * 6 + c); return `<circle cx="${54 + c * 18.5}" cy="${26 + r * 19}" r="7.5" fill="${k === 'y' ? '#ffcf3f' : k === 'r' ? '#ff5a4e' : '#3b2a52'}"/>`; }).join('')).join('')}</svg>`,
    mount(stage, ctx) {
      const [A, B] = ctx.players;
      const ids = [A.id, B.id];
      stage.innerHTML = `<div class="c4hud"><span class="pl p1"><i></i><b>${PR.esc(A.id === ctx.me.id ? 'Du' : A.name)}</b></span><b class="vs">gegen</b><span class="pl p2"><b>${PR.esc(B.id === ctx.me.id ? 'Du' : B.name)}</b><i></i></span></div>
        <div class="c4">${Array.from({ length: C }, (_, c) => `<button class="col" data-c="${c}" aria-label="Spalte ${c + 1}">${Array.from({ length: R }, (_, r) => `<i data-k="${r * C + c}"></i>`).join('')}</button>`).join('')}</div>
        <p class="c4msg"></p>`;
      const holes = [...stage.querySelectorAll('.c4 i')].sort((a, b) => a.dataset.k - b.dataset.k);
      const msg = stage.querySelector('.c4msg'), p1 = stage.querySelector('.p1'), p2 = stage.querySelector('.p2');
      const b = Array(C * R).fill(0), moves = [];
      let over = false, winCells = null;
      const turnId = () => ids[moves.length % 2];
      const mine = () => ctx.isPlayer && turnId() === ctx.me.id;
      const who = id => id === ctx.me.id ? 'Du' : ctx.name(id);
      const render = () => {
        holes.forEach((h, k) => { h.className = b[k] === 1 ? 'y' : b[k] === 2 ? 'r' : ''; if (winCells?.includes(k)) h.classList.add('w'); });
        p1.classList.toggle('on', !over && moves.length % 2 === 0); p2.classList.toggle('on', !over && moves.length % 2 === 1);
        stage.querySelector('.c4').classList.toggle('mine', !over && mine());
        if (!over) msg.textContent = mine() ? 'Du bist dran!' : `${who(turnId())} ist dran …`;
      };
      const apply = c => {
        const r = lowest(b, c); if (r < 0 || over) return false;
        const p = moves.length % 2 + 1;
        b[r * C + c] = p; moves.push(c);
        const w = line(b, r, c);
        if (w || b.every(Boolean)) {
          over = true; winCells = w;
          const winner = w ? ids[p - 1] : null;
          msg.textContent = winner ? `${who(winner)} ${winner === ctx.me.id ? 'gewinnst' : 'gewinnt'}!` : 'Unentschieden, das Brett ist voll.';
          if (ctx.isPlayer) {
            if (!winner) ctx.done(1, 'Unentschieden', null);
            else ctx.done(winner === ctx.me.id ? 2 : 0, winner === ctx.me.id ? 'Sieg' : 'Niederlage', null);
          }
        }
        render();
        return true;
      };
      const play = c => {
        if (!mine() || over) return;
        const n = moves.length;
        if (apply(c)) { ctx.send('mv', { c, n }); ctx.progress(`${moves.length} Züge`, { m: moves.slice() }); }
      };
      // Züge kommen live; falls einer verloren geht, holt "sync" den Stand nach
      const adopt = list => {
        if (!Array.isArray(list) || list.length <= moves.length) return;
        for (let k = 0; k < moves.length; k++) if (list[k] !== moves[k]) return;
        for (let k = moves.length; k < list.length; k++) { const c = list[k]; if (!Number.isInteger(c) || c < 0 || c >= C || !apply(c)) return; }
      };
      ctx.on('mv', (d, from) => { if (d && d.n === moves.length && from === turnId() && Number.isInteger(d.c) && d.c >= 0 && d.c < C) apply(d.c); });
      ctx.onProgress((id, x) => { if (ids.includes(id) && x) adopt(x.m); });
      let gone = 0;
      const iv = setInterval(() => {
        if (ctx.isPlayer && moves.length) ctx.progress(over ? 'fertig' : `${moves.length} Züge`, { m: moves.slice() });
        // Gegner weg? Dann gewinnt, wer noch da ist
        if (!over && ctx.isPlayer) {
          const other = ids.find(i => i !== ctx.me.id);
          if (!ctx.present(other)) { gone++; if (gone >= 4) { over = true; msg.textContent = `${ctx.name(other)} ist weg. Du gewinnst kampflos.`; ctx.done(2, 'Sieg (Gegner weg)', null); render(); } }
          else gone = 0;
        }
      }, 1500);
      stage.querySelector('.c4').addEventListener('click', e => { const col = e.target.closest('.col'); if (col) play(+col.dataset.c); });
      const key = e => { const n = +e.key; if (n >= 1 && n <= 7) play(n - 1); };
      addEventListener('keydown', key);
      if (!ctx.isPlayer) msg.textContent = 'Du schaust zu.';
      render();
      return () => { clearInterval(iv); removeEventListener('keydown', key); };
    }
  });
}
