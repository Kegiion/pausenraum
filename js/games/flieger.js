{
  const W = 480, H = 320, G = H - 26, P = PR.pal, PX = 110, CW = 56, LIMIT = 180;

  GAMES.push({
    id: 'flieger', name: 'Papierflieger', better: 'high', limit: LIMIT + 5,
    fmt: v => v + (v === 1 ? ' Schrank' : ' Schränke'),
    tag: '1–20 Spieler · 1–3 Min.',
    blurb: 'Alle fliegen gleichzeitig durch denselben Aktenschrank-Parcours. Wer hält am längsten durch?',
    how: 'Leertaste, Klick oder Tippen gibt dem Flieger Auftrieb. Alle fliegen durch dieselben Lücken, die anderen siehst du als bunte Flieger. Berühre weder Decke, Boden noch Schrank. Es wird mit der Zeit schneller und enger. Wer die meisten Schränke schafft, gewinnt.',
    art: `<svg viewBox="0 0 200 120" aria-hidden="true"><rect x="40" y="0" width="34" height="38" fill="#8ea2bd"/><rect x="40" y="82" width="34" height="38" fill="#8ea2bd"/><rect x="140" y="0" width="34" height="58" fill="#8ea2bd"/><rect x="140" y="100" width="34" height="20" fill="#8ea2bd"/>${[14, 30, 96, 110].map(y => `<rect x="52" y="${y}" width="10" height="3" rx="1" fill="#5f708a"/>`).join('')}${[16, 36, 108].map(y => `<rect x="152" y="${y}" width="10" height="3" rx="1" fill="#5f708a"/>`).join('')}<g transform="translate(106 60) rotate(-12)"><path d="M26 0 L-20 -14 L-8 0 L-20 13 Z" fill="#fff8e6"/><path d="M26 0 L-8 0" stroke="#bfb0cc" stroke-width="2"/></g><g transform="translate(96 84) rotate(10) scale(.7)" opacity=".7"><path d="M26 0 L-20 -14 L-8 0 L-20 13 Z" fill="#ff5a4e"/></g></svg>`,
    mount(stage, ctx) {
      const { ctx: g, wrap } = PR.canvas(stage, W, H);
      const ov = PR.overlay(wrap);
      const ghosts = new Map();
      let y = H / 2 - 20, vy = -265, pipes = [], score = 0, alive = true, raf, t = 0, dist = 0, nextAt = 120;
      let last = performance.now(), sent = 0;
      const send = () => ctx.progress(alive ? `${score} ${score === 1 ? 'Schrank' : 'Schränke'}` : `abgestürzt bei ${score}`, { y: Math.round(y), d: alive ? 0 : 1 });
      const end = (why) => {
        alive = false;
        ov.show(score === 1 ? '1 Schrank' : score + ' Schränke', why === 'time' ? 'Zeit ist um!' : 'Bruchlandung! Du schaust jetzt den anderen zu.');
        send();
        ctx.done(score, `${score} ${score === 1 ? 'Schrank' : 'Schränke'}`, score > 0 ? score : null);
      };
      const flap = () => { if (alive) vy = -265; };
      const loop = now => {
        const dt = Math.min(0.033, (now - last) / 1000); last = now; t += dt;
        // Tempo und Lücke hängen nur von der Zeit ab, damit alle denselben Parcours fliegen
        const speed = Math.min(235, 145 + t * 1.6);
        dist += speed * dt;
        while (dist >= nextAt) {
          const gap = Math.max(94, 132 - t * 0.8);
          pipes.push({ x: W + 10 - (dist - nextAt), gy: 64 + ctx.rng() * (G - 128), gap, passed: false });
          nextAt += 205;
        }
        for (const p of pipes) p.x -= speed * dt;
        pipes = pipes.filter(p => p.x > -CW - 10);
        if (alive) {
          vy += 900 * dt; y += vy * dt;
          for (const p of pipes) {
            if (!p.passed && p.x + CW < PX - 12) { p.passed = true; score++; send(); }
            if (p.x < PX + 12 && p.x + CW > PX - 14 && (y - 7 < p.gy - p.gap / 2 || y + 7 > p.gy + p.gap / 2)) { end('crash'); break; }
          }
          if (alive && (y < 6 || y > G - 6)) end('crash');
          if (alive && t > LIMIT) end('time');
          if (alive && now - sent > 160) { sent = now; send(); }
        }
        draw();
        raf = requestAnimationFrame(loop);
      };
      const cabinet = (x, top, h) => {
        g.fillStyle = P.steel; g.fillRect(x, top, CW, h);
        g.fillStyle = P.steelD;
        g.fillRect(x, top, 4, h); g.fillRect(x + CW - 4, top, 4, h);
        for (let d = 0; d < h; d += 36) { const yy = top + d; g.fillRect(x, yy, CW, 3); g.fillRect(x + CW / 2 - 9, yy + 15, 18, 4); }
      };
      const plane = (x, yy, rot, color, alpha, r) => {
        g.save(); g.globalAlpha = alpha; g.translate(x, yy); g.rotate(rot); g.scale(r, r);
        g.fillStyle = color;
        g.beginPath(); g.moveTo(16, 0); g.lineTo(-13, -9); g.lineTo(-6, 0); g.lineTo(-13, 8); g.closePath(); g.fill();
        g.restore(); g.globalAlpha = 1;
      };
      const draw = () => {
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#3a2551'); gr.addColorStop(1, P.deep);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(255,207,63,.08)';
        const off = (dist * 0.15) % 120;
        for (let x = -off; x < W; x += 120) { g.fillRect(x + 20, 40, 70, 90); g.fillRect(x + 20, 150, 70, 90); }
        for (const p of pipes) { cabinet(p.x, 0, p.gy - p.gap / 2); cabinet(p.x, p.gy + p.gap / 2, G - (p.gy + p.gap / 2)); }
        g.fillStyle = '#3b2a52'; g.fillRect(0, G, W, H - G);
        g.fillStyle = P.sun; g.fillRect(0, G, W, 3);
        // Geister: weiche Bewegung zum zuletzt gemeldeten Wert
        for (const [id, gh] of ghosts) {
          gh.y += (gh.ty - gh.y) * 0.25;
          if (!gh.d) plane(PX - 6, gh.y, 0, ctx.color(id), 0.55, 0.85);
        }
        if (alive || true) plane(PX, y, Math.max(-0.5, Math.min(0.9, vy / 500)), alive ? P.paper : P.coral, 1, 1);
        g.fillStyle = P.paper; g.font = '800 34px Rubik, sans-serif'; g.textAlign = 'center';
        g.fillText(score, W / 2, 48);
      };
      ctx.onProgress((id, x) => {
        if (!x || typeof x.y !== 'number') return;
        const gh = ghosts.get(id) || { y: x.y };
        gh.ty = Math.max(0, Math.min(H, x.y)); gh.d = !!x.d;
        ghosts.set(id, gh);
      });
      const key = e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (!e.repeat) flap(); } };
      addEventListener('keydown', key);
      wrap.addEventListener('pointerdown', e => { e.preventDefault(); flap(); });
      ov.hide(); send();
      raf = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(raf); removeEventListener('keydown', key); };
    }
  });
}
