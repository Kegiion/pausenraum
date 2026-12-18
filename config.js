// Pausenraum: Verbindung zu Supabase.
// Werte findest du im Supabase-Dashboard unter Project Settings → API (bzw. "API Keys").
// supabaseKey ist der öffentliche "anon"- bzw. "publishable"-Schlüssel. Er landet sowieso im Browser.
// NIEMALS den "service_role"- oder "secret"-Schlüssel hier eintragen!
// Bleiben beide Felder leer, läuft die Seite im Demo-Modus: Räume funktionieren dann nur zwischen Tabs im selben Browser.
window.PAUSENRAUM_CONFIG = {
  supabaseUrl: 'https://ddsltpawyprfkvlpsdsw.supabase.co',
  supabaseKey: 'sb_publishable_gLu9C8XDsybpKE217AfjkA_l-xc9UzQ'
};
