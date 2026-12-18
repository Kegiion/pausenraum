// Pausenraum: Verbindung zu Supabase.
// Werte findest du im Supabase-Dashboard unter Project Settings → API (bzw. "API Keys").
// supabaseKey ist der öffentliche "anon"- bzw. "publishable"-Schlüssel. Er landet sowieso im Browser.
// NIEMALS den "service_role"- oder "secret"-Schlüssel hier eintragen!
// Bleiben beide Felder leer, läuft die Seite im Demo-Modus: Räume funktionieren dann nur zwischen Tabs im selben Browser.
window.PAUSENRAUM_CONFIG = {
  supabaseUrl: 'https://ddsltpawyprfkvlpsdsw.supabase.co',
  supabaseKey: 'sb_publishable_gLu9C8XDsybpKE217AfjkA_l-xc9UzQ',
  // Optional für "Wo bin ich?": Mapillary Client Token (mapillary.com/dashboard/developers).
  // Mit Token gibt es Straßenbilder, ohne Token Satellitenbilder. Auch dieser Token ist öffentlich.
  mapillaryToken: 'MLY|29410630125273257|2fbc0fe7cc5533fb6f428bbfd9cafd4f',
  // Optional: CARTO-Basemaps-Schlüssel für die Weltkarte (carto.com). Ohne Schlüssel wird die freie Adresse genutzt. Auch dieser Schlüssel ist öffentlich.
  cartoKey: 'cb1_5s7y_1_28c04e0ea44e965975ec7ce8'
};
