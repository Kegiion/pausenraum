{
  const N = 20, S = 20, P = PR.pal, LIMIT = 150;

  GAMES.push({
    id: 'kabel', name: 'Kabelsalat', better: 'high', limit: LIMIT + 5,
    fmt: v => v + (v === 1 ? ' Bohne' : ' Bohnen'),
    tag: '1–20 Spieler · 2 Min.',
    blurb: 'Alle steuern ihr Ladekabel durch dieselben Kaffeebohnen. Die anderen siehst du als Geister.',
    how: 'Pfeiltasten oder WASD steuern, auf dem Handy wischen oder das Steuerkreuz nutzen. Alle bekommen dieselben Bohnen an denselben Stellen. Stoß nicht an den Rand oder dein eigenes Kabel. Die Kabel der anderen sind nur Geister, durch die fährst du durch. Die meisten Bohnen gewinnen.',
    art: `<svg viewBox="0 0 200 120" aria-hidden="true"><path d="M30 30 H90 V80 H130" fill="none" stroke="#ff5a4e" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/><path d="M24 96 H70 V58 H118 V30 H150" fill="none" stroke="#b8901f" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 96 H70 V58 H118 V30 H150" fill="none" stroke="#ffcf3f" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><rect x="148" y="21" width="18" height="18" rx="4" fill="#fff8e6"/><rect x="166" y="24" width="8" height="4" fill="#8ea2bd"/><rect x="166" y="32" width="8" height="4" fill="#8ea2bd"/><g transform="translate(160 86) rotate(30)"><ellipse rx="11" ry="8" fill="#a8643a"/><path d="M-8 0 Q0 -4 8 0" stroke="#5a2f17" stroke-width="2.5" fill="none"/></g></svg>`,
    mount(stage, ctx) {
      const { cv, ctx: g, wrap } = PR.canvas(stage, N * S, N * S);
      const ov = PR.overlay(wrap);
      stage.insertAdjacentHTML('beforeend', `<div class="dpad">${[['up', 0, -1, '↑'], ['left', -1, 0, '←'], ['down', 0, 1, '↓'], ['right', 1, 0, '→']].map(([n, x, y, a]) => `<button class="${n}" data-x="${x}" data-y="${y}" aria-label="${n}">${a}</button>`).join('')}</div>`);
      const beans = Array.from({ length: 600 }, () => ({ x: ctx.rng() * N | 0, y: ctx.rng() * N | 0 }));
      const ghosts = new Map();
      let snake = [{ x: 6, y: 10 }, { x: 5, y: 10 }, { x: 4, y: 10 }];
      let dir = { x: 1, y: 0 }, q = [], bi = 0, food, score = 0, alive = true, acc = 0, step = 140, raf, ticks = 0;
      let last = performance.now();
      const t0 = last;
      const place = () => { while (snake.some(s => s.x === beans[bi % beans.length].x && s.y === beans[bi % beans.length].y)) bi++; food = beans[bi % beans.length]; };
      place();
      const send = () => ctx.progress(alive ? `${score} ${score === 1 ? 'Bohne' : 'Bohnen'}` : `verknotet bei ${score}`, { b: snake.flatMap(s => [s.x, s.y]), d: alive ? 0 : 1 });
      const end = (why) => {
        alive = false;
        ov.show(score === 1 ? '1 Bohne' : score + ' Bohnen', why === 'time' ? 'Zeit ist um!' : 'Verknotet! Du schaust jetzt den anderen zu.');
        send();
        ctx.done(score, `${score} ${score === 1 ? 'Bohne' : 'Bohnen'}`, score > 0 ? score : null);
      };
      const turn = (x, y) => {
        if (!alive || (!x && !y)) return;
        const ld = q.length ? q[q.length - 1] : dir;
        if ((ld.x === -x && ld.y === -y) || (ld.x === x && ld.y === y)) return;
        if (q.length < 3) q.push({ x, y });
      };
      const tick = () => {
        if (q.length) dir = q.shift();
        const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        const eat = h.x === food.x && h.y === food.y;
        const body = eat ? snake : snake.slice(0, -1);
        if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= N || body.some(s => s.x === h.x && s.y === h.y)) return end('crash');
        snake.unshift(h);
        if (eat) { score++; bi++; step = Math.max(62, step - 4); place(); }
        else snake.pop();
        if (++ticks % 2 === 0 || eat) send();
      };
      const loop = t => {
        acc += t - last; last = t;
        if (alive) {
          while (acc >= step && alive) { acc -= step; tick(); }
          if (alive && t - t0 > LIMIT * 1000) end('time');
        }
        draw();
        raf = requestAnimationFrame(loop);
      };
      const line = (pts, color, w, alpha) => {
        if (pts.length < 2) return;
        g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w;
        g.beginPath(); pts.forEach((s, k) => g[k ? 'lineTo' : 'moveTo'](s.x * S + 10, s.y * S + 10)); g.stroke();
        g.globalAlpha = 1;
      };
      const draw = () => {
        g.fillStyle = P.deep; g.fillRect(0, 0, N * S, N * S);
        g.fillStyle = 'rgba(255,255,255,.07)';
        for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) g.fillRect(x * S + 9, y * S + 9, 2, 2);
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (const [id, gh] of ghosts) line(gh.pts, ctx.color(id), 6, gh.d ? 0.15 : 0.4);
        g.save(); g.translate(food.x * S + 10, food.y * S + 10); g.rotate(0.5);
        g.fillStyle = '#a8643a'; g.beginPath(); g.ellipse(0, 0, 8, 6, 0, 0, 7); g.fill();
        g.strokeStyle = '#5a2f17'; g.lineWidth = 2; g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(0, -3, 6, 0); g.stroke();
        g.restore();
        line(snake, '#b8901f', 13, 1);
        line(snake, ctx.color(ctx.me.id), 8, 1);
        const h = snake[0];
        g.save(); g.translate(h.x * S + 10, h.y * S + 10); g.rotate(Math.atan2(dir.y, dir.x));
        g.fillStyle = alive ? P.paper : P.coral; g.fillRect(-7, -7, 13, 14);
        g.fillStyle = P.steel; g.fillRect(6, -5, 5, 3); g.fillRect(6, 2, 5, 3);
        g.restore();
      };
      ctx.onProgress((id, x) => {
        if (!x || !Array.isArray(x.b)) return;
        const pts = [];
        for (let k = 0; k + 1 < x.b.length && pts.length < 400; k += 2) pts.push({ x: +x.b[k] || 0, y: +x.b[k + 1] || 0 });
        ghosts.set(id, { pts, d: !!x.d });
      });
      const key = e => {
        const m = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[e.code];
        if (m) { e.preventDefault(); turn(...m); }
      };
      addEventListener('keydown', key);
      const unswipe = PR.swipe(cv, turn);
      stage.querySelector('.dpad').addEventListener('pointerdown', e => {
        const b = e.target.closest('button'); if (!b) return;
        e.preventDefault(); turn(+b.dataset.x, +b.dataset.y);
      });
      ov.hide(); send();
      raf = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(raf); removeEventListener('keydown', key); unswipe(); };
    }
  });
}
