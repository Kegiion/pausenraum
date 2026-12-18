# Pausenraum

Kleine Live-Spiele für die Kaffeepause. Einer erstellt einen Raum, alle anderen kommen per Link oder Code dazu, und dann wird gegeneinander gespielt. Ohne Konto und ohne Installation.

**Spiele:** Reaktion, Tipp-Rennen, Kabelsalat, Papierflieger, Minenfeld, Wo bin ich? (alle gleichzeitig mit derselben Aufgabe) und Vier in einer Reihe (zwei spielen, der Rest schaut zu). Bei „Wo bin ich?“ stellt der Host ein, ob weltweit, auf einem Kontinent oder in einem Land gespielt wird und wie viel Zeit es pro Runde gibt; mit Mapillary-Token kann man sich im Straßenbild bewegen. In die ewige Bestenliste kommen nur Runden mit „Ganze Welt“. Über die ganze Pause läuft ein Punktestand mit, dazu gibt es eine ewige Bestenliste.

## Aufbau

- Reine statische Seite (HTML, CSS, JavaScript ohne Build-Schritt), gehostet mit **GitHub Pages**.
- **Supabase Realtime** verbindet die Spieler eines Raums (Broadcast für Spielzüge, Presence für die Spielerliste).
- **Supabase-Tabelle `scores`** speichert die ewige Bestenliste.
- Der erste Spieler im Raum ist Host: Er wählt die Spiele, startet die Runden und verteilt Ergebnisse und Punkte. Geht er, übernimmt automatisch der Nächste.
- Ohne Supabase-Konfiguration läuft die Seite im **Demo-Modus**: Räume funktionieren dann nur zwischen Tabs im selben Browser.

```
index.html          Startseite und Raum
config.js           Supabase-Adresse, öffentlicher Schlüssel, Mapillary-Token
css/style.css
js/lib.js           Helfer (Zufallszahlen mit gemeinsamem Startwert, Canvas …)
js/net.js           Verbindung: Supabase oder Demo-Modus
js/app.js           Räume, Host, Runden, Punkte, Bestenliste
js/games/*.js       ein Spiel pro Datei
vendor/             Supabase, Leaflet und Mapillary (lokal, damit kein CDN nötig ist)
supabase/setup.sql  Tabelle und Rechte für die Bestenliste
supabase/002-geo.sql Nachtrag für „Wo bin ich?“, falls setup.sql schon lief
```

## Einrichten

1. Kostenloses Projekt auf [supabase.com](https://supabase.com) anlegen.
2. Im Dashboard unter **SQL Editor** den Inhalt von `supabase/setup.sql` ausführen.
3. Unter **Project Settings → API** die **Project URL** und den **anon/publishable key** in `config.js` eintragen. Niemals den `service_role`- oder `secret`-Schlüssel verwenden, der Schlüssel in `config.js` ist öffentlich sichtbar.
4. Wurde `setup.sql` schon vor „Wo bin ich?“ ausgeführt: zusätzlich `supabase/002-geo.sql` ausführen.
5. Optional für Straßenbilder in „Wo bin ich?“: unter [mapillary.com/dashboard/developers](https://www.mapillary.com/dashboard/developers) eine App anlegen und den **Client Token** (beginnt mit `MLY|`) als `mapillaryToken` in `config.js` eintragen. Nur den Client Token, nie das Client Secret. Ohne Token zeigt das Spiel Satellitenbilder.
6. Optional: einen CARTO-Basemaps-Schlüssel als `cartoKey` in `config.js` eintragen (für die Weltkarte; ohne Schlüssel wird die freie Kachel-Adresse genutzt).
7. Auf GitHub unter **Settings → Pages** als Quelle den Branch `main` und den Ordner `/ (root)` wählen.

## Lokal testen

```bash
python3 -m http.server 8000
```

Dann `http://localhost:8000` in mehreren Tabs öffnen.

## Ein neues Spiel hinzufügen

Eine Datei in `js/games/` anlegen, die `GAMES.push({...})` aufruft, und sie in `index.html` vor `js/app.js` einbinden. Ein Spiel bekommt in `mount(stage, ctx)` unter anderem:

- `ctx.rng()`: Zufallszahlen, für alle im Raum gleich
- `ctx.progress(label, daten)`: eigenen Zwischenstand an alle senden
- `ctx.onProgress(fn)`: Zwischenstände der anderen empfangen
- `ctx.send(typ, daten)` / `ctx.on(typ, fn)`: eigene Spielnachrichten
- `ctx.done(wert, label, rekord)`: eigenes Endergebnis melden
- `ctx.opts`: Einstellungen, die der Host in der Lobby gewählt hat (definiert über `options: [{ id, label, def, choices: [{ v, l, g? }] }]`)

## Grenzen

- Ergebnisse werden von den Browsern selbst gemeldet. Wer schummeln will, kann das. Für die Kaffeepause reicht das.
- Sehr strenge Firmennetze können die Live-Verbindung (WebSocket) blockieren.
- Der kostenlose Supabase-Tarif hat Grenzen bei gleichzeitigen Verbindungen und Nachrichten pro Monat. Für ein Büro reicht er normalerweise. Inaktive kostenlose Projekte pausiert Supabase nach einer Woche ohne Nutzung, dann muss man sie im Dashboard wieder aufwecken.
