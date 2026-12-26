# Innehalten einrichten

## Teil 1: App online stellen (GitHub Pages)
1. Auf github.com ein neues **öffentliches** Repository anlegen, z. B. `innehalten`.
2. "uploading an existing file" wählen und den **Inhalt** des entpackten Ordners hineinziehen (am Mac). `index.html` muss ganz oben liegen. Dann "Commit changes".
3. Settings → Pages → Source: "Deploy from a branch", Branch `main`, Ordner `/ (root)` → Save.
4. Nach ein bis zwei Minuten läuft die App unter `https://DEINNAME.github.io/innehalten/`.
5. iPhone: Adresse in Safari öffnen → Teilen → "Zum Home-Bildschirm". Mac: in Safari Ablage → "Zum Dock hinzufügen".

Die App ist jetzt voll nutzbar, nur noch ohne Push. Am iPhone immer über das Symbol öffnen, denn Safari und die installierte App speichern getrennt.

## Teil 2: Push-Erinnerungen (Supabase)
1. Auf supabase.com ein Projekt anlegen (Region Frankfurt).
2. SQL Editor: Inhalt von `supabase/schema.sql` ausführen.
3. Am Mac im Terminal `npx web-push generate-vapid-keys` ausführen (Node.js nötig). Den privaten Schlüssel nie ins GitHub-Repository legen.
4. Edge Functions → Secrets anlegen:
   - `VAPID_PUBLIC_KEY` und `VAPID_PRIVATE_KEY` (aus Schritt 3)
   - `VAPID_SUBJECT`: `mailto:deine@mail.de`
   - `ALLOWED_ORIGIN`: `https://DEINNAME.github.io` (ohne Pfad und ohne / am Ende)
   - `CRON_SECRET`: eine lange zufällige Zeichenfolge
5. Edge Functions → neue Funktion `reminders`, Code aus `supabase/functions/reminders/index.ts` einfügen, **"Verify JWT" ausschalten**, bereitstellen.
6. In `supabase/cron.sql` Projektadresse und CRON_SECRET nur im SQL Editor einsetzen (nicht auf GitHub speichern) und ausführen.
7. Auf GitHub `config.js` bearbeiten: `const PUSH_URL = "https://DEINPROJEKT.supabase.co/functions/v1/reminders";`
8. Auf jedem Gerät: App zweimal neu öffnen → Mehr → Erinnerungen aktivieren → "Testnachricht senden".

## Gut zu wissen
- iPhone: Push geht ab iOS 16.4 und nur aus der App vom Home-Bildschirm.
- Erinnerungen gelten je Gerät. iPhone und Mac werden einzeln aktiviert.
- Gratis-Projekte bei Supabase können bei geringer Nutzung pausiert werden. Kommen keine Nachrichten mehr, im Dashboard nachsehen.
- Daten zwischen Geräten: Mehr → Sichern, auf dem anderen Gerät Wiederherstellen (ersetzt dort alles).
