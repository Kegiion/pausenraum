// Verbindungsschicht. Mit Supabase-Konfiguration: Supabase Realtime (Broadcast + Presence)
// und eine Tabelle "scores" für die ewige Bestenliste. Ohne: Demo-Modus über BroadcastChannel,
// d.h. Räume zwischen Tabs im selben Browser, Bestenliste im localStorage.
{
  const cfg = window.PAUSENRAUM_CONFIG || {};
  const live = !!(cfg.supabaseUrl && cfg.supabaseKey && window.supabase && window.supabase.createClient);
  let client = null;
  const sb = () => client || (client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  }));

  // cb: { msg(type, data), peers(list), conn(ok, why) }; jeder Peer: { id, ...presence }
  const supaRoom = (code, me, cb) => {
    let state = { ...me.state };
    const ch = sb().channel('pausenraum-' + code, { config: { broadcast: { self: false }, presence: { key: me.id } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => { if (payload && typeof payload.t === 'string') cb.msg(payload.t, payload.d); });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState();
      const list = Object.entries(st).map(([id, metas]) => ({ ...(metas[metas.length - 1] || {}), id }));
      if (!list.some(p => p.id === me.id)) list.push({ ...state, id: me.id });
      cb.peers(list);
    });
    let busy = false, again = false, closed = false;
    const track = async () => {
      if (closed) return;
      if (busy) { again = true; return; }
      busy = true;
      try { await ch.track(state); } catch (e) { console.warn('presence', e); }
      busy = false;
      if (again) { again = false; track(); }
    };
    ch.subscribe(status => {
      if (status === 'SUBSCRIBED') { cb.conn(true); track(); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') cb.conn(false, status);
    });
    return {
      send(t, d) { ch.send({ type: 'broadcast', event: 'm', payload: { t, d } }).catch(() => {}); },
      set(patch) { state = { ...state, ...patch }; track(); },
      close() { closed = true; try { ch.untrack(); } catch (e) { /* egal */ } sb().removeChannel(ch); }
    };
  };

  const localRoom = (code, me, cb) => {
    const bc = new BroadcastChannel('pausenraum-' + code);
    let state = { ...me.state };
    const others = new Map();
    const emit = () => cb.peers([{ ...state, id: me.id }, ...[...others].map(([id, o]) => ({ ...o.st, id }))]);
    const hb = () => bc.postMessage({ k: 'p', id: me.id, st: state });
    bc.onmessage = ({ data: m }) => {
      if (!m) return;
      if (m.k === 'm') cb.msg(m.t, m.d);
      else if (m.k === 'p') {
        const prev = others.get(m.id);
        others.set(m.id, { st: m.st, seen: Date.now() });
        if (!prev) { hb(); emit(); }
        else if (JSON.stringify(prev.st) !== JSON.stringify(m.st)) emit();
      } else if (m.k === 'bye') { others.delete(m.id); emit(); }
    };
    const iv = setInterval(() => {
      hb();
      let ch = false;
      for (const [id, o] of others) if (Date.now() - o.seen > 3500) { others.delete(id); ch = true; }
      if (ch) emit();
    }, 1000);
    setTimeout(() => { cb.conn(true); hb(); emit(); }, 30);
    return {
      send(t, d) { bc.postMessage({ k: 'm', t, d }); },
      set(p) { state = { ...state, ...p }; hb(); emit(); },
      close() { bc.postMessage({ k: 'bye', id: me.id }); clearInterval(iv); bc.close(); }
    };
  };

  // Bestenliste: pro Name nur der beste Eintrag, Top 10
  const LS = 'pausenraum.scores.v2';
  const loadLocal = () => { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch (e) { return []; } };
  const best = (rows, better) => {
    const seen = new Set(), out = [];
    rows
      .filter(r => r && typeof r.name === 'string' && typeof r.value === 'number' && Number.isFinite(r.value))
      .sort((a, b) => better === 'low' ? a.value - b.value : b.value - a.value)
      .forEach(r => { const k = r.name.trim().toLowerCase(); if (!seen.has(k) && out.length < 10) { seen.add(k); out.push(r); } });
    return out;
  };
  const scores = {
    async top(game, better) {
      if (!live) return best(loadLocal().filter(r => r.game === game), better);
      const { data, error } = await sb().from('scores').select('name,value').eq('game', game)
        .order('value', { ascending: better === 'low' }).limit(300);
      if (error) throw error;
      return best(data || [], better);
    },
    async add(game, name, value) {
      if (!live) { const all = loadLocal(); all.push({ game, name, value, at: Date.now() }); try { localStorage.setItem(LS, JSON.stringify(all.slice(-500))); } catch (e) { /* egal */ } return; }
      const { error } = await sb().from('scores').insert({ game, name, value });
      if (error) throw error;
    }
  };

  window.Net = { live, join: (code, me, cb) => (live ? supaRoom : localRoom)(code, me, cb), scores };
}
