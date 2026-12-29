# Lebenskompass einrichten

## Teil 1: App online stellen (GitHub Pages)
1. Auf github.com ein neues **öffentliches** Repository anlegen, z. B. `innehalten`.
2. "uploading an existing file" wählen und den **Inhalt** des entpackten Ordners hineinziehen (am Mac). `index.html` muss ganz oben liegen. Dann "Commit changes".
3. Settings → Pages → Source: "Deploy from a branch", Branch `main`, Ordner `/ (root)` → Save.
4. Nach ein bis zwei Minuten läuft die App unter `https://DEINNAME.github.io/innehalten/`.
5. iPhone: Adresse in Safari öffnen → Teilen → "Zum Home-Bildschirm". Mac: in Safari Ablage → "Zum Dock hinzufügen".

Die App ist jetzt voll nutzbar, nur noch ohne Push. Am iPhone immer über das Symbol öffnen, denn Safari und die installierte App speichern getrennt.

## Teil 2: Push-Erinnerungen (Supabase)
Ist im Projekt "Lebenskompass" eingerichtet (siehe Ordner `supabase/`).
Auf jedem Gerät: App zweimal neu öffnen → Mehr → Erinnerungen aktivieren → "Testnachricht senden".

## Gut zu wissen
- iPhone: Push geht ab iOS 16.4 und nur aus der App vom Home-Bildschirm.
- Erinnerungen gelten je Gerät. iPhone und Mac werden einzeln aktiviert.
- Gratis-Projekte bei Supabase können bei geringer Nutzung pausiert werden. Kommen keine Nachrichten mehr, im Dashboard nachsehen.
- Daten zwischen Geräten: Mehr → Sichern, auf dem anderen Gerät Wiederherstellen (ersetzt dort alles).

## Synchronisation (iPhone und Mac)

1. Auf jedem Gerät vorher **Mehr → Sichern**.
2. Auf dem Gerät mit den meisten Einträgen: **Mehr → Erstmals registrieren** (E-Mail des Supabase-Kontos, eigenes Passwort).
3. Den Link in der E-Mail antippen. Eine Fehlerseite danach ist in Ordnung.
4. **Mehr → Anmelden**, danach auf dem zweiten Gerät ebenfalls anmelden.

Das Passwort kann nicht zurückgesetzt werden. Die Einträge auf den Geräten und die JSON-Sicherung bleiben davon unberührt.
