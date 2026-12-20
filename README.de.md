<div align="center">

[English](README.md) · **Deutsch**

<img src="docs/icon.png" width="128" alt="Symbol von ScriptPlate: zwei brennende Klammern">

# ScriptPlate

**Deine Kalorienbilanz auf dem Home-Bildschirm. Eine Mahlzeit ist in Sekunden eingetragen.**

[**⬇︎ Script laden**](../../releases/latest/download/ScriptPlate.js) · [**⬇︎ Kurzbefehl laden**](../../releases/latest/download/ScriptPlate.shortcut) · [Was ist neu?](../../releases)

iPhone, iPad und Mac · läuft in der kostenlosen App Scriptable · Deutsch und Englisch

</div>

![Die App mit ihren drei Reitern Heute, Verlauf und Favoriten](docs/bilder/app-de.png)

<div align="center"><sub>Alle Bilder zeigen Beispielwerte.</sub></div>

## Was ist ScriptPlate?

Du beschreibst eine Mahlzeit, machst ein Foto oder scannst einen Barcode. ScriptPlate schätzt Kalorien und Makros, speichert sie in Apple Health und zeigt,
was heute noch übrig ist. Im Widget siehst du, ob du in den letzten 7 Tagen im Defizit warst.

Es besteht aus **einem Script und einem Kurzbefehl**. Das Script ist App und Widget zugleich und läuft in [Scriptable](https://scriptable.app)
([App Store](https://apps.apple.com/app/scriptable/id1405459188)). Der Kurzbefehl verbindet es mit Apple Health und Apple Intelligence, denn das kann nur die Kurzbefehle-App.
Es gibt kein Konto und keinen Server, deine Daten bleiben in deinem iCloud Drive.

Auf dem Mac läuft dasselbe Script in [**ScriptX**](https://github.com/DarthQuintus/ScriptX) und kann dort [einiges](#auf-dem-mac-mit-scriptx), was in Scriptable nicht geht.

## Was bringt es dir?

- 📝 **Viele Wege zum Eintragen.** Text, Foto, beides zusammen, Barcode, Favorit oder selbst eingegebene Werte ganz ohne KI.
- 🎯 **Was heute noch übrig ist.** Kalorien und Protein, berechnet aus deinem Energiebedarf und deinem Ziel.
- 🔥 **7-Tage-Bilanz.** Gegessen gegen verbraucht im Tagesschnitt, damit ein einzelner Tag nicht täuscht.
- 🌈 **Bewertete Makros.** Protein und Fett in g pro kg Körpergewicht auf einer Farbskala von Rot bis Grün.
- 💡 **Was soll ich noch essen?** Schlägt Favoriten und letzte Mahlzeiten vor, die in den Rest des Tages passen, oder fragt die KI.
- 📈 **30 Tage Verlauf.** Bilanz pro Tag, Gewichtstrend, Protein und dein eigener Energiebedarf im Vergleich zur Apple Watch.
- ⭐ **Favoriten.** Was du oft isst, trägst du mit einem Tipp wieder ein.
- 🧩 **Widgets in jeder Größe,** auch für den Sperrbildschirm.
- 📤 **Deine Daten gehören dir.** Alles lässt sich als CSV exportieren.

![Widgets: klein, mittel und Sperrbildschirm](docs/bilder/widgets-de.png)

## Installieren

Du brauchst ein iPhone oder iPad mit Scriptable 1.8.2 oder neuer. Für KI-Schätzungen ist außerdem **Apple Intelligence** nötig (zum Beispiel iPhone 15 Pro oder neuer, mit iOS 27). Ohne geht es mit Barcode,
Favoriten und selbst eingegebenen Werten.

**1. Scriptable installieren**, aus dem [App Store](https://apps.apple.com/app/scriptable/id1405459188), und einmal öffnen. Dabei entsteht der Ordner in iCloud Drive.

**2. Script hinzufügen.** [ScriptPlate.js](ScriptPlate.js) auf dem iPhone öffnen, auf den Download-Knopf tippen und die Datei in **iCloud Drive › Scriptable** sichern.
Dann **ScriptPlate** einmal in Scriptable starten. Der Name muss genau `ScriptPlate` lauten.

**3. Kurzbefehl hinzufügen.** [ScriptPlate.shortcut](shortcuts/ScriptPlate.shortcut) öffnen, auf den Download-Knopf tippen, die Datei öffnen und **Kurzbefehl hinzufügen** wählen. Auch hier den Namen **ScriptPlate** behalten.

**4. Zugriff auf Health erlauben.** Unter **Einstellungen › Apps › Kurzbefehle › Erweitert** das **Teilen großer Datenmengen** erlauben, auf jedem Gerät.
Der Kurzbefehl übergibt etwa 200 Tageswerte an Scriptable, was iOS sonst blockiert. Die Einstellung gilt für alle deine Kurzbefehle.
Danach den Kurzbefehl einmal starten, **Mit Apple Health abgleichen** wählen und die Nachfragen mit **Erlauben** bestätigen.

**5. Widget platzieren.** Lange auf den Home-Bildschirm drücken › **Bearbeiten** › **Widget hinzufügen** › **Scriptable**. Dann lange auf das neue Widget drücken › **Widget bearbeiten** und als Script
`ScriptPlate` wählen, bei **When Interacting** `Open App`.

**Tipp:** Leg den Kurzbefehl auf die Aktionstaste oder den Home-Bildschirm. Das geht auch mit der App: in Scriptable lange auf das Script drücken › **Add to Home Screen**.

<details>
<summary>Anderer Weg für das Script: kopieren und einfügen</summary>

[ScriptPlate.js](ScriptPlate.js) öffnen, auf **Raw** tippen, alles auswählen und kopieren. In Scriptable auf **+** tippen, den Text einfügen und das Script `ScriptPlate` nennen.
</details>

<details>
<summary>Du kommst von einer älteren Version</summary>

Ersetze immer beides: zuerst das Script (Schritt 2), dann den Kurzbefehl (alten löschen, Schritt 3). Deine Mahlzeiten, Favoriten und Ziele bleiben.
iOS fragt beim neuen Kurzbefehl noch einmal nach den Freigaben, wähle dort **Immer erlauben**.

Wähle in deinem Widget `ScriptPlate`. Danach kannst du die Kurzbefehle **Nutrition Tracking**, **Plate Sync**, **Plate Ideas** und **Kcal Deficit** löschen,
ebenso die Scripts `ScriptPlate-Store`, `ScriptPlate-Widget` und `Kcal-Widget` und die Datei `kcal.json`.
</details>

<details>
<summary>Du nutzt schon eine andere Ernährungs-App (z. B. Yazio, MyFitnessPal, Lose It)</summary>

Das klappt, wenn die App in Apple Health schreibt (**Health-App → dein Profil → Apps → deine Ernährungs-App**: Energie, Protein, Fett und Kohlenhydrate einschalten).
Den Abgleich startet dann eine Automation:

1. Kurzbefehle → **Automation** → **+** → **App**.
2. Deine Ernährungs-App wählen, dazu **Wird geschlossen** und **Sofort ausführen**.
3. Den Kurzbefehl **ScriptPlate** wählen, auf den Pfeil daneben tippen und als **Eingabe** `sync` eintragen.

Die 7-Tage-Bilanz enthält dann die Daten deiner App. Die Werte für **heute** enthalten nur Mahlzeiten, die du mit ScriptPlate einträgst.
Eine Automation nach Uhrzeit ist unzuverlässig, weil Health-Daten bei gesperrtem iPhone nicht lesbar sind.
</details>

## Mahlzeit eintragen

Tippe in der App auf **+ Mahlzeit** oder starte den Kurzbefehl direkt:

| Weg | Was passiert |
|---|---|
| **Text** | Du beschreibst die Mahlzeit, Apple Intelligence schätzt Kalorien, Makros und Bestandteile. |
| **Foto** oder **Text + Foto** | Dasselbe mit Bild. Eine kurze Beschreibung macht die Schätzung besser. |
| **Barcode** | Die Werte kommen von [Open Food Facts](https://world.openfoodfacts.org), du gibst nur die Gramm ein. |
| **Favorit oder zuletzt gegessen** | Deine Favoriten und die Mahlzeiten der letzten 7 Tage, ohne KI. |
| **Manuell** (Knopf in der App) | Du tippst die Werte selbst ein. |

Bevor etwas gespeichert wird, siehst du die Werte und kannst **× ½, × 1½ oder × 2** wählen, den Namen ändern oder die Mahlzeit als Favorit merken.
Die erste Mahlzeit des Tages dauert etwas länger, weil der Kurzbefehl danach auch die 7-Tage-Bilanz aktualisiert.

**Etwas vergessen?** Blättere in der App zum passenden Tag zurück. **+ Mahlzeit** und **Manuell** gelten dann für diesen Tag.

## Die App

![Mahlzeit bearbeiten, Was soll ich noch essen? und die Einstellungen](docs/bilder/sheets-de.png)

- **Heute:** Tippe auf eine Mahlzeit, um Name, Portion, Werte, Zeit oder Bestandteile zu ändern. Nach links wischen löscht sie, das lässt sich rückgängig machen. Ein grüner Punkt heißt, dass sie in Apple Health steht,
  bei einem orangen wartet sie noch auf die Übertragung. **±** zeigt, wie unsicher eine Schätzung ist.
- **Was soll ich noch essen?** Bis zu drei passende Mahlzeiten, sortiert danach, wie viel vom fehlenden Protein sie decken. **Apple Intelligence fragen** liefert neue Ideen.
- **Verlauf:** Zieh über die Balken, um einen einzelnen Tag zu sehen. Darunter stehen Gewicht, Protein und **Dein Energiebedarf**. Er wird aus deinem Gewichtstrend berechnet und zeigt, wie weit die Watch danebenliegt.
  Hier trägst du auch dein Gewicht ein und exportierst die CSV-Datei.
- **Favoriten:** **+** trägt sofort ein. Tippe auf die Mahlzeit selbst, um vorher eine Portion zu wählen.
- **Ziele:** über den Knopf mit den Schiebereglern oben rechts.

| Einstellung | Standard | Bedeutung |
|---|---|---|
| Defizit oder Überschuss | 500 kcal Defizit | pro Tag, 0 hält das Gewicht |
| Proteinziel | 2 g/kg | pro kg Körpergewicht |
| Zielgewicht | leer | wenn gesetzt, rechnen Proteinziel und Bewertungen damit statt mit deinem aktuellen Gewicht |
| Sprache | automatisch | Automatisch, Deutsch oder Englisch |
| Modell von Apple Intelligence | Kurzbefehl fragt | Cloud Pro braucht iCloud+ mit mindestens 200 GB, Cloud geht ohne Abo |

Die Ziele gelten auf allen deinen Geräten. Der Kurzbefehl nutzt immer die Sprache des Geräts.

## Auf dem Mac mit ScriptX

Scriptable gibt es auf dem Mac nicht. [**ScriptX**](https://github.com/DarthQuintus/ScriptX) führt dasselbe Script aus demselben iCloud-Ordner aus. Du musst also nichts kopieren und keinen Kurzbefehl installieren.
ScriptPlate merkt, wo es läuft, und schaltet Funktionen dazu, die es **nur in ScriptX** gibt:

![Auf dem Mac: Mahlzeit beschreiben, Schätzung von Claude prüfen, großes Widget mit Knöpfen](docs/bilder/mac-de.png)

- 🤖 **Schätzen mit Claude.** Beschreib die Mahlzeit, zieh bis zu drei Fotos hinein oder füge sie mit ⌘V ein. Stimmt etwas nicht, schreibst du eine Korrektur wie „Der Hummus war eher 100 g“, und Claude schätzt neu.
- 🧩 **Ein Schreibtisch-Widget mit Knöpfen.** Das große Widget trägt deine ersten drei Favoriten mit einem Klick ein, ohne dass du die App öffnest.
- 📊 **In der Menüleiste.** Bilanz und Rest sind immer zu sehen. Das Menü zeigt die Mahlzeiten von heute und trägt Favoriten ein:

  ```
  🔥 −392 · noch 670
  ─────────────────────────────────────
  Heute: 1.225 von 1.895 kcal
  83 g Protein fehlen
  ─────────────────────────────────────
  07:45  Haferflocken mit Skyr · 380 kcal
  12:30  Linsencurry mit Reis · 640 kcal
  16:10  Proteinriegel · 205 kcal
  ─────────────────────────────────────
  Eintragen                           ▸
  ScriptPlate öffnen
  ```

- 📬 **Wochenrückblick.** Eine Mitteilung mit deiner Bilanz, den Tagen mit genug Protein und ungewöhnlichen Tagen. Claude schreibt den Text, gerechnet wird im Script.
- 🛠️ **Werkzeuge für die Claude-App.** Frag in der Claude-App „Wie viel Protein hatte ich diese Woche?“ oder sag „Trag einen Cappuccino ein“. Solange ScriptPlate offen ist, kann sie deine Mahlzeiten und Durchschnitte lesen und Mahlzeiten eintragen. Jede neue Mahlzeit bestätigst du selbst.

**So richtest du es ein:**

1. [ScriptX installieren](https://github.com/DarthQuintus/ScriptX/blob/main/README.de.md#installieren) (0.8.0 oder neuer). Wenn deine Scripts in iCloud Drive liegen, erscheint **ScriptPlate** von selbst.
2. Für die KI unter **Einstellungen › KI** Claude einrichten. Dafür brauchst du ein Claude-Abo und Claude Code, aber keinen API-Schlüssel. Für die Claude-App dort auch **Werkzeuge für KI-Apps (MCP)** einrichten.
3. Rechtsklick auf die Kachel von ScriptPlate › **Automatisch ausführen …**: **In der Menüleiste zeigen** einschalten oder für den Wochenrückblick einen täglichen Zeitplan nur für sonntags anlegen.
4. Widget: Rechtsklick auf den Schreibtisch › **Widgets bearbeiten …** › **ScriptX**, dann `ScriptPlate` und die große Größe wählen.
5. Wenn du magst: [docs/icon.png](docs/icon.png) auf das Symbol des Scripts ziehen, damit es sein eigenes Icon bekommt.

Für Widget, Menüleiste und Zeitplan muss ScriptX laufen. Ohne Claude funktionieren weiterhin eigene Werte, Barcode-Nummern und Favoriten.

| | iPhone und iPad (Scriptable) | Mac (ScriptX) |
|---|---|---|
| Eintragen | mit dem Kurzbefehl | direkt in der App |
| KI | Apple Intelligence | Claude |
| Barcode | Kamera | Nummer eintippen |
| Apple Health | liest und schreibt | nicht vorhanden: iPhone oder iPad übertragen die Mahlzeiten beim nächsten Abgleich |
| Widget | Home- und Sperrbildschirm | Schreibtisch, das große mit Knöpfen |
| Menüleiste, Wochenrückblick, Werkzeuge für die Claude-App | – | ✓ |

## Gut zu wissen

- **Mahlzeiten ändern:** Scriptable kann nichts ändern, was schon in Apple Health steht. Wenn du so eine Mahlzeit korrigierst oder löschst, erinnert dich die App daran, es auch in der Health-App zu tun.
- **Schätzungen bleiben Schätzungen.** KI und Watch können deutlich danebenliegen. Am verlässlichsten ist dein Gewichtstrend über mehrere Wochen.
- **Widget aktualisieren:** Wann ein Widget neu gezeichnet wird, entscheidet iOS. Tippe darauf, um die neuesten Daten zu laden.
- **Keine medizinische Beratung:** ScriptPlate ist kein Medizinprodukt. Sprich mit ärztlichem Fachpersonal oder einer Ernährungsberatung, bevor du deine Ernährung umstellst, besonders bei Vorerkrankungen.

<details>
<summary><b>Etwas klappt nicht?</b></summary>

| Was du siehst | Lösung |
|---|---|
| „Noch keine Daten – App ScriptPlate öffnen und eine Mahlzeit eintragen.“ | Trag eine Mahlzeit ein oder starte den Kurzbefehl und wähle **Mit Apple Health abgleichen**. |
| „ScriptPlate hat nicht geantwortet.“ | Prüfe, ob Script und Kurzbefehl genau `ScriptPlate` heißen. |
| iOS meldet, dass das Teilen so vieler Health-Objekte nicht erlaubt ist | Das Teilen großer Datenmengen erlauben (Schritt 4). |
| Im Widget fehlt die Zeile „noch …“ | Öffne die App und prüfe deine Ziele. Meldet sie ein Problem mit `settings.json`, lösche diese Datei in iCloud Drive › Scriptable › ScriptPlate und stell die Ziele neu ein. |
| „Kein Gewicht – …“ | Trag dein Gewicht in Apple Health oder in der App unter **Verlauf** ein. |
| Aufnahme oder Makros zeigen 0 oder „–“ | In Apple Health stehen für die letzten 7 Tage keine Ernährungsdaten. Prüfe bei einer anderen Ernährungs-App, ob sie in Health schreiben darf. |
| „Stand“ ist orange | Die Daten sind alt. Trag eine Mahlzeit ein oder tippe in der App auf **Jetzt abgleichen**. |
| Eine Mahlzeit von einem anderen Gerät fehlt | iCloud braucht einen Moment, um das Log zu übertragen. |
| Eine Mahlzeit behält den orangen Punkt | Tippe am iPhone oder iPad auf **Jetzt abgleichen**. |
| „Dein Energiebedarf“ zeigt keinen Wert | Nötig sind mindestens 8 Gewichtswerte über 3 Wochen und Mahlzeiten an den meisten Tagen. |
| Eine Mahlzeit für einen früheren Tag landet bei heute | Dein Kurzbefehl ist älter als das Script. Lösche ihn und füge ihn neu hinzu (Schritt 3). |
| Die KI-Schätzung bricht mit einem Fehler ab | Ohne iCloud+ mit mindestens 200 GB geht Cloud Pro nicht. Wähle in den Einstellungen der App **Cloud**. |
| iOS fragt bei jeder Mahlzeit erneut nach Health, oder am Kurzbefehl steht „Use the new Run Script action“ | Dein Kurzbefehl ist veraltet. Lösche ihn und füge ihn neu hinzu (Schritt 3). |
| Auf dem Mac: „Claude ist nicht bereit“ | ScriptX › **Einstellungen › KI** zeigt, was fehlt. |

Etwas anderes? [Erstelle ein Issue](../../issues) und beschreib, was du siehst.
</details>

## Für Entwickler

Wie Script und Kurzbefehl zusammenspielen, die genaue Berechnung, die Bewertung der Makros mit Quellen und der Bau aus dem Quelltext: [docs/TECHNICAL.md](docs/TECHNICAL.md) (auf Englisch).
Wie ein Script in ScriptX KI, Menüleiste und Widget-Knöpfe nutzt, steht in der [Anleitung für Script-Autoren](https://github.com/DarthQuintus/ScriptX/blob/main/docs/scripting.de.md).

## Lizenz und Datenschutz

ScriptPlate steht unter der [MIT-Lizenz](LICENSE), © 2026 Anton Angierski. Es gibt keinen Server und kein Tracking. Mahlzeiten und Tageswerte liegen in kleinen Dateien in deinem iCloud Drive. Nur das hier verlässt sie:

- **Apple Intelligence** (iPhone und iPad): Beschreibungen, Fotos und Fragen werden in Apples Private Cloud Compute verarbeitet. Der Kurzbefehl fragt einmal, ob du iCloud+ mit 200 GB oder mehr hast: Dann nutzt er das Modell Cloud Pro, sonst Cloud. Ändern kannst du das in den Einstellungen der App.
- **Claude** (Mac, nur wenn du es einrichtest): Beschreibungen, Fotos und die nötigen Zahlen gehen an Anthropic, ebenso alles, was die Claude-App über die Werkzeuge liest.
- **Barcodes:** Die Nummer geht an [Open Food Facts](https://world.openfoodfacts.org), eine freie Lebensmittel-Datenbank (Daten unter der [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)).

---

<sub>ScriptPlate ist ein unabhängiges Projekt und nicht mit Apple, Anthropic oder dem Entwickler von Scriptable verbunden. Apple Health, Apple Intelligence, Apple Watch, iCloud und Kurzbefehle sind Marken der Apple Inc.</sub>
