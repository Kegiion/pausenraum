// Gemeinsame Helfer für alle Spiele
window.GAMES = [];
window.PR = {
  pal: { plum: '#2b1a3d', deep: '#1d1129', sun: '#ffcf3f', coral: '#ff5a4e', mint: '#3ddc84', paper: '#fff8e6', steel: '#8ea2bd', steelD: '#5f708a' },
  // Zufallszahlen aus einem gemeinsamen Startwert: alle im Raum bekommen dieselben Wörter, Minen, Schränke …
  rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
  esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  // Canvas mit fester logischer Größe, scharf auf Retina
  canvas(parent, w, h) {
    const wrap = document.createElement('div');
    wrap.className = 'cvwrap';
    const cv = document.createElement('canvas');
    const d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * d; cv.height = h * d;
    cv.style.aspectRatio = w + ' / ' + h;
    const ctx = cv.getContext('2d');
    ctx.scale(d, d);
    wrap.append(cv);
    parent.append(wrap);
    return { cv, ctx, wrap };
  },
  overlay(parent) {
    const o = document.createElement('div');
    o.className = 'ov';
    o.innerHTML = '<b></b><span></span>';
    parent.append(o);
    return {
      show(a, b) { o.hidden = false; o.firstChild.textContent = a; o.lastChild.textContent = b; },
      hide() { o.hidden = true; }
    };
  },
  // Wischgesten auf einem Element erkennen
  swipe(el, fn) {
    let sx = 0, sy = 0, on = false;
    const down = e => { on = true; sx = e.clientX; sy = e.clientY; };
    const up = e => {
      if (!on) return; on = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) fn(Math.sign(dx), 0); else fn(0, Math.sign(dy));
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); };
  }
};
