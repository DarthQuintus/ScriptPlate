# Plan für Schritt 6: Mac mit ScriptX

**Umgesetzt am 18.12.2026.** Offen ist nur noch die Veröffentlichung, siehe „Danach“.

Stand 18.12.2026. Grundlage: [Konzept](konzept-v2.html) und die ScriptX-Anleitung `docs/scripting.md`, Version 0.8.2.

**Fertig, wenn** die App in ScriptX ohne Kurzbefehl auskommt.

## Ausgangslage

- `ScriptPlate.js` läuft schon in ScriptX: App, Widget, Favoriten, Gewicht, Bearbeiten.
- „+ Mahlzeit“ startet auch auf dem Mac den Kurzbefehl. Das ersetzt Teil 2.
- Einträge vom Mac warten im Log. iPhone oder iPad übertragen sie beim nächsten Abgleich nach Health.
- „Was soll ich noch essen?“ zeigt auf dem Mac nur eigene Mahlzeiten, der KI-Knopf ist dort ausgeblendet (`canAsk`).

## Voraussetzungen

- ScriptX ab 0.8.0, besser 0.8.2. Installiert ist am 18.12.2026 noch 0.7.0.
- In ScriptX unter Einstellungen › KI ist Claude eingerichtet.

## Reihenfolge

Jeder Teil ist für sich nutzbar und bekommt einen eigenen Commit.

### 1. Startarten (`src/main.js`)

Heute gilt jeder Start außerhalb der App, der kein Widget ist, als Aufruf aus einem Kurzbefehl. ScriptX kennt zwei weitere Startarten, die vorher abgefragt werden müssen: `config.runsInMenuBar` und `config.runsOnSchedule`. Neue Datei `src/mac.js` für alles, was es nur auf dem Mac gibt.

### 2. Eintragen-Dialog (`src/app.js`)

- Text eingeben, Foto hineinziehen, einfügen oder auswählen. Barcode als Nummer, über `store.product`.
- `new AI("claude")`, `ai.ask(prompt, images)`. Rückfragen („Der Hummus war eher 100 g“) laufen in derselben Unterhaltung.
- Prompt und Felder wie im Kurzbefehl: name, calories, calories_min, calories_max, protein, fat, carbs, parts. `cleanFields` im Store liest sie schon.
- Antwort als JSON prüfen, auch wenn sie in einem Codeblock steht. Vor dem Speichern sind alle Werte änderbar.
- Fotos in der Seite auf etwa 1.600 px verkleinern und als Base64 über `App.poll()` holen. Testen, ob die Größe dort Probleme macht.
- Fehler mit verständlichem Text: `login_required`, `limit_reached`, `refused`, `cancelled`.
- Quelle im Log: `ai:claude`.
- „Was soll ich noch essen?“ fragt auf dem Mac ebenfalls Claude.

### 3. Desktop-Widget (`src/widget.js`)

- Bis zu drei Favoriten als Knöpfe (`addButton`), Aktion in `args.widgetAction`.
- Nur in ScriptX und nur in einer Größe, in der Platz ist. In Scriptable bleibt das Widget, wie es ist.
- Schutz vor Doppelklicks: dieselbe Mahlzeit nicht zweimal innerhalb weniger Sekunden.

### 4. Menüleiste (`src/mac.js`)

- Titel „−312 · noch 660“, darunter die Mahlzeiten von heute und Favoriten zum Eintragen (`ScriptX.setMenuBar`, `args.menuBarAction`).
- Ein Eintrag öffnet die App.

### 5. Werkzeuge für die Claude-App (`src/mac.js`)

- `AITools` mit `list_meals`, `stats` und `add_meal`. `add_meal` fragt vorher mit einem `Alert` nach.
- Die Werkzeuge gibt es nur, solange das Script läuft. Vorschlag: anbieten, solange das App-Fenster offen ist.

### 6. Wochenrückblick (`src/mac.js`)

- Zeitplan in ScriptX: täglich, nur sonntags, abends. Drei Sätze zu Bilanz, Proteintagen und Ausreißern als Mitteilung.
- Die Zahlen rechnet der Store, Claude formuliert nur. Ohne KI kommt eine Mitteilung mit den Zahlen.

## Testen

- Store: `scriptx run tests/ScriptPlate-Test --root . --no-ui`
- App, Widget und Menüleiste: in einer Kopie mit Beispieldaten, nicht im echten Ordner.
- Nach jedem Teil prüfen, dass App, Widget und Kurzbefehl auf dem iPhone weiter laufen. Alles, was es nur in ScriptX gibt, hinter `typeof ScriptX !== "undefined"`.

## Danach

- Erledigt: README um den Mac ergänzt, Bildschirmfotos der App (`docs/app-*.png`, mit Beispieldaten), Ziele in der App einstellbar, eigenes Icon „Brennende Klammern“ (`docs/icon.png`, gezeichnet von `docs/icon.js`).
- Offen: alles auf GitHub veröffentlichen.
