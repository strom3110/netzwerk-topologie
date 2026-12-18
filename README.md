# Netzwerk-Topologie für Home Assistant

Eine eigene Lovelace-Karte (`custom:net-topology-card`), die dein Heimnetz als übersichtlichen Baum zeigt: Internet, Router (z. B. FRITZ!Box), Switches, Unter-Switches und alle Geräte, **mit Switch-Port, Rack/Patchfeld-Port, IP-Adresse und Online-Status**.

Ziel ist eine **Verdrahtungs-Übersicht**: Du siehst auf einen Blick, welches Gerät an welchem Port welches Switches hängt und über welches Patchfeld das Kabel läuft. Alles lässt sich **direkt in der Karte per Maus einrichten**, ganz ohne YAML.

![Ansicht der Karte](images/ansicht.png)

---

## Inhalt

1. [Funktionen](#funktionen)
2. [Voraussetzungen](#voraussetzungen)
3. [Installation](#installation)
4. [Karte zum Dashboard hinzufügen](#karte-zum-dashboard-hinzufügen)
5. [Bearbeiten-Modus Schritt für Schritt](#bearbeiten-modus-schritt-für-schritt)
6. [Geräte anschließen (Switch, Port, Rack)](#geräte-anschließen-switch-port-rack)
7. [Gruppen](#gruppen)
8. [Geräte suchen (FRITZ!Box)](#geräte-suchen-fritzbox)
9. [Kästen verschieben (platzsparend anordnen)](#kästen-verschieben-platzsparend-anordnen)
10. [Handy und Tablet](#handy-und-tablet)
11. [Mehrere Netze (z. B. Gastnetz)](#mehrere-netze-z-b-gastnetz)
12. [Konfiguration (YAML-Referenz)](#konfiguration-yaml-referenz)
13. [Häufige Fragen](#häufige-fragen)
14. [Versionen](#versionen)

---

## Funktionen

- **Baumansicht wie im Heimnetz-Menü der FRITZ!Box**: Internet → Router → Switches → Unter-Switches → Geräte.
- **Router mit Port-Leiste**: LAN (bis 12), Telefon FON (bis 4, alte RJ11-Anschlüsse) und USB (bis 4, z. B. für NAS). Belegte Ports leuchten farbig, ein Tooltip zeigt das Gerät.
- **Switches mit Port-Leiste** (bis 48 Ports): Jeder Switch ist ein eigener Kasten, die Geräte darin sind nach Port sortiert.
- **Kaskadierte Switches**: Ein Switch an einem Switch bekommt einen eigenen Kasten darunter. Die Linie geht seitlich von seiner Zeile im Eltern-Switch ab.
- **Rack / Patchfeld**: Zu jedem Gerät, jeder Gruppe und jedem Switch kannst du einen Rack-Namen und einen Rack-Port eintragen, zum Beispiel „über Rack 1 Port 12“.
- **23 Gerätetypen mit passenden Symbolen**: TV, PC, Switch, FRITZ!Box / Router, Laptop, Repeater, Access Point, Kamera, Drucker, Smart Home, Bildschirm, Heizung, Wechselrichter, NAS / Speicher, USB-Festplatte, Server, Spielkonsole, Telefon, Fax, IP-Telefon, Mediaplayer, Wallbox und Sonstiges.
- **Online-Status** über `device_tracker`-Entitäten (grüner Punkt = online), dazu ein Zähler „x / y online“.
- **IP-Adressen anklickbar**: Ein Klick öffnet die Weboberfläche des Geräts.
- **Gerätesuche**: Findet alle Geräte, die die FRITZ!Box-Integration kennt, und übernimmt sie mit Name, IP und vermutetem Typ.
- **Gruppen**: Mehrere Geräte (z. B. „WLAN-Geräte“ oder „UV Garage“) in einem Kasten mit Online-Zähler zusammenfassen, auch an einem Switch-Port oder Rack. Siehe [Gruppen](#gruppen).
- **Frei verschiebbar**: Jeder Kasten lässt sich mit ◀ ▶ ▲ ▼ verschieben, die Linien laufen automatisch mit.
- **Passt sich dem Display an**: Auf dem Handy stehen alle Kästen untereinander, siehe [Handy und Tablet](#handy-und-tablet).
- **Linienfarben** wählbar: für die Hauptlinien, je Gruppe und je Gerät.
- **Mehrere Ansichten**: zum Beispiel Heimnetz und Gastnetz als eigene Dashboard-Reiter, jeweils mit eigenem IP-Bereich.
- **Speichern direkt im Dashboard**: Der Bearbeiten-Modus schreibt die Konfiguration selbst ins Dashboard. Er steht nur Administratoren zur Verfügung.

---

## Voraussetzungen

- Home Assistant mit einem Dashboard im **Speichermodus**, also im UI bearbeitbar (das ist der Standard).
- Optional, aber empfohlen: die **FRITZ!Box-Tools-Integration** (oder eine andere Integration, die `device_tracker`-Entitäten mit dem Attribut `ip` liefert). Daraus kommen der Online-Status und die Gerätesuche.
- Ein **Administrator-Konto** zum Bearbeiten. Normale Benutzer sehen nur die Ansicht.

---

## Installation

### Variante A: als Datei in `/config/www` (empfohlen)

1. Lade [`net-topology-card.js`](net-topology-card.js) herunter.
2. Kopiere die Datei nach `/config/www/net-topology-card.js`, zum Beispiel mit dem Add-on „File editor“ oder „Samba share“. Den Ordner `www` legst du an, falls es ihn noch nicht gibt. Nach dem ersten Anlegen von `www` startest du Home Assistant einmal neu.
3. Öffne in Home Assistant **Einstellungen → Dashboards → ⋮ (oben rechts) → Ressourcen**.
   Wird „Ressourcen“ nicht angezeigt, schalte zuerst unter **Profil → Erweiterter Modus** den erweiterten Modus ein.
4. Wähle **Ressource hinzufügen**:
   - URL: `/local/net-topology-card.js`
   - Typ: **JavaScript-Modul**
5. Lade den Browser mit **Strg + Umschalt + R** neu.

### Variante B: über den Marketplace (früher HACS)

Seit Home Assistant 2026.11 heißt HACS „Marketplace“. Die Schritte sind gleich:

1. Öffne **Einstellungen → Marketplace** (in älteren Versionen **HACS**) → **⋮ → Benutzerdefinierte Repositories**.
2. Trage `https://github.com/strom3110/netzwerk-topologie` ein und wähle den Typ **Dashboard** (früher „Lovelace“ oder „Plugin“).
3. Suche „Netzwerk-Topologie“, wähle **Herunterladen** und lade den Browser mit **Strg + Umschalt + R** neu.

Die Ressource `/local/community/netzwerk-topologie/net-topology-card.js` wird dabei automatisch eingetragen.

> Wichtig: Die Karte darf nur **einmal** als Ressource geladen werden. Hast du sie vorher schon per Variante A eingebunden, entferne diese Ressource.

### Update

Über den Marketplace: Bei „Netzwerk-Topologie“ auf **Aktualisieren** bzw. **Erneut herunterladen** tippen. Bei Variante A: die Datei `net-topology-card.js` durch die neue Version ersetzen. Danach den Browser mit **Strg + Umschalt + R** neu laden. Deine Konfiguration liegt im Dashboard und bleibt dabei erhalten.

---

## Karte zum Dashboard hinzufügen

Am einfachsten richtest du eine eigene Seite dafür ein:

1. **Einstellungen → Dashboards → Dashboard hinzufügen → Neues Dashboard von Grund auf**, Name z. B. „Netzwerk-Topologie“.
2. Öffne das Dashboard, **✏️ Bearbeiten → ⋮ → Ansicht bearbeiten** und stelle den Ansichtstyp auf **Panel (eine Karte)**, damit die Karte die ganze Breite bekommt.
3. **Karte hinzufügen → Manuell** und diesen Startcode einfügen:

```yaml
type: custom:net-topology-card
network: "192.168.188"        # dein IP-Bereich ohne letzte Stelle
router:
  name: FRITZ!Box 7590
  ip: fritz.box
groups: []
nodes: []
```

4. Speichern. Ab jetzt geht alles Weitere über den **Stift oben rechts in der Karte**.

### Optional: Internet-Status und Datenrate anzeigen

Wenn du die FRITZ!Box-Integration nutzt, kannst du deren Sensoren eintragen. Sie werden oben im Internet-Kasten und unter dem Router angezeigt. Die genauen Entitätsnamen findest du unter **Einstellungen → Geräte & Dienste → FRITZ!Box Tools → Entitäten**.

```yaml
router:
  name: FRITZ!Box 7590
  ip: fritz.box
  wan: binary_sensor.fritz_box_7590_verbindung     # online/offline (Internet-Symbol grün/rot)
  ext_ip: sensor.fritz_box_7590_externe_ip         # externe IP im Internet-Kasten
  down: sensor.fritz_box_7590_download_durchsatz   # ⬇ Download
  up: sensor.fritz_box_7590_upload_durchsatz       # ⬆ Upload
```

---

## Bearbeiten-Modus Schritt für Schritt

Tippe auf den **Stift oben rechts** in der Karte. Der Bearbeiten-Modus öffnet sich direkt in der Karte:

![Bearbeiten-Modus](images/bearbeiten.png)

Der Bildschirm hat diese Bereiche:

| Bereich | Wofür |
|---|---|
| **IP-Bereich dieser Ansicht** | Welches Netz diese Karte zeigt, z. B. `192.168.188`. „Automatisch ermitteln“ schlägt die Bereiche vor, die in deinen Geräten vorkommen. |
| **Oben: Router und Switches** | Der Router mit seinen Port-Leisten LAN, FON und USB. Darunter hat jeder Switch einen eigenen Rahmen mit seinen Ports. Unter-Switches stehen eingerückt im Rahmen ihres Eltern-Switches. |
| **Einzelne Geräte** | Liste aller Geräte mit Anschluss. Über die Knöpfe rechts verschiebst ◀ ▶ ▲ ▼, bearbeitest ✏️ oder löschst 🗑 du sie. |
| **Gruppen** | Kästen mit mehreren Geräten, z. B. alle Handys. Siehe [Gruppen](#gruppen). |
| **Geräte suchen** | Holt Geräte aus der FRITZ!Box-Integration, siehe unten. |
| **Speichern / Abbrechen** | Erst „Speichern“ schreibt alles ins Dashboard. |

### So baust du dein Netz auf

1. **Router einstellen**: Stift am Router-Rahmen. Dort stellst du Name, Adresse, die Anzahl der LAN-, FON- und USB-Anschlüsse sowie die Farbe der Hauptlinien ein.
2. **Ersten Switch anschließen**: In der LAN-Leiste des Routers auf einen freien Port **„+“** tippen. Als Gerätetyp **Switch** wählen, einen Namen vergeben (z. B. „Switch Keller“) und die **Ports** eintragen (z. B. 16). Mit OK bestätigen.
3. Der Switch bekommt jetzt einen **eigenen Rahmen mit Port-Leiste**. Tippe dort auf einen freien Port „+“, um das nächste Gerät anzuschließen, zum Beispiel einen TV an Port 1.
4. **Switch an Switch**: Schließt du an einem Switch-Port wieder einen Switch an, erscheint er eingerückt als eigener Rahmen, mit eigenen Ports.
5. **Telefon oder Fax**: In der FON-Leiste des Routers auf „+“ tippen. Der Typ Telefon ist schon vorausgewählt.
6. **NAS oder USB-Festplatte**: in der USB-Leiste des Routers auf „+“ tippen.
7. Ein **belegter Port** (farbig) öffnet beim Antippen das angeschlossene Gerät zum Bearbeiten.
8. Zum Schluss oben auf **Speichern** tippen.

---

## Geräte anschließen (Switch, Port, Rack)

Der Geräte-Dialog:

![Geräte-Dialog](images/geraet-dialog.png)

| Feld | Bedeutung |
|---|---|
| **Aus Gerätesuche übernehmen** | Wählt ein Gerät aus der FRITZ!Box-Integration. Name, IP und Typ werden ausgefüllt, und der Online-Status kommt von dort. |
| **Gerätetyp** | Bestimmt das Symbol. Bei „Switch“ oder „FRITZ!Box / Router“ erscheint zusätzlich das Feld **Ports**. |
| **Name** | Frei wählbar. |
| **Icon** | Wird vom Typ gesetzt, kann aber durch jedes `mdi:`-Symbol ersetzt werden. |
| **Linienfarbe** | Farbe des Kastens und seiner Verbindungslinie. |
| **Ports** | Nur bei Switches: Anzahl der Ports (bis 48). |
| **Info** | Freier Zusatztext, z. B. „Keller, Rack links“. |
| **IP** | Optional. Bietet eine Liste bekannter IP-Adressen an. Ein Klick auf die IP in der Ansicht öffnet `http://<IP>`. |
| **Angeschlossen an** | Bus bzw. erster Switch, FRITZ!Box LAN, FRITZ!Box FON, FRITZ!Box USB, oder jeder angelegte Switch. |
| **Port** | Port-Nummer am gewählten Gerät. |
| **Über Rack / Patchfeld** | Optional, Freitext, z. B. „Rack 1“. Einmal eingetragene Rack-Namen werden beim nächsten Gerät vorgeschlagen. |
| **Rack-Port** | Port am Patchfeld. Es gibt keine Obergrenze, also gehen auch 48 oder mehr. |
| **Zusätzlich mit Linie verbinden zu** | Optional: weitere Linien zu Gruppen. |

In der Ansicht steht der Anschluss dann z. B. als **„Port 1 · über Rack 1 Port 12“** am Gerät.

---

## Gruppen

Eine **Gruppe** fasst mehrere Geräte in **einem Kasten** zusammen. Das passt immer dann, wenn dich die einzelnen Ports nicht interessieren, sondern nur, *dass* die Geräte da sind und ob sie online sind. Typische Beispiele:

- **WLAN-Geräte**: Handys, Tablets und Laptops, die über einen Access Point oder Repeater kommen.
- **Unterverteilung / Raum**: alles in der Garage, im Gartenhaus oder im Büro, auch hinter einem kleinen, nicht verwalteten Switch.
- **Gerätefamilien**: alle Kameras, alle Smart-Home-Gateways, alle Fernseher.

![Gruppen in der Ansicht](images/gruppen-ansicht.png)

### Einzelnes Gerät oder Gruppe?

| | Einzelnes Gerät | Gruppe |
|---|---|---|
| Eigener Kasten | nur Switches | ja, immer |
| Eigener Switch-Port je Gerät | ja | nein, die Gruppe als Ganzes hängt an **einem** Port |
| Mehrere Geräte in einem Kasten | nein | ja, beliebig viele |
| Online-Zähler (z. B. „2/3“) | beim Switch-Kasten | ja, im Kopf der Gruppe |
| Mit ◀ ▶ ▲ ▼ verschiebbar | ja | nein, Gruppen stehen im Raster unten |
| Geräte ohne IP oder Entität | ja | ja („Eigenes Gerät“) |

Faustregel: Wenn du wissen willst, **an welchem Port** ein Gerät steckt, lege es als einzelnes Gerät an. Sonst reicht eine Gruppe.

### So sieht eine Gruppe aus

- **Kopf** mit Symbol, Name und Online-Zähler, zum Beispiel „2/3“ (2 von 3 Geräten online).
- Darunter der **Anschluss**, zum Beispiel „Switch Keller · Port 5“ oder „Switch Büro · Port 5 · über Rack 1 Port 30“, und die **Beschreibung**.
- Optional ein **eigener Switch** als Kasten in der Gruppe, z. B. „Switch Garage · 5 Port“. So zeigst du einen kleinen Switch, ohne ihn einzeln mit Ports zu pflegen.
- Die **Geräte** mit grünem (online) oder grauem (offline) Punkt, Name und IP. Ein Klick auf die IP öffnet die Weboberfläche des Geräts, ⓘ öffnet die Home-Assistant-Details der Entität.
- Die farbige **Linie** führt vom Switch oder Router zur Oberkante der Gruppe.

### Gruppe anlegen

1. Bearbeiten-Modus öffnen (Stift oben rechts).
2. Ganz unten auf **„+ Gruppe hinzufügen“** tippen.
3. Den Dialog ausfüllen:

![Gruppen-Dialog](images/gruppe-dialog.png)

| Feld | Bedeutung |
|---|---|
| **Name** | z. B. „WLAN-Geräte“ oder „UV Garage“. Muss eindeutig sein, weil Linien von einzelnen Geräten den Namen verwenden. |
| **Icon** | beliebiges `mdi:`-Symbol, z. B. `mdi:wifi`, `mdi:garage`, `mdi:cctv`, `mdi:home-automation`. Symbole findest du auf [pictogrammers.com](https://pictogrammers.com/library/mdi/). |
| **Farbe** | Farbe des Kastens: linker Rand im Editor, Kopfzeile in der Ansicht. |
| **Linienfarbe** | Farbe der Verbindungslinie zum Switch oder Router. |
| **Beschreibung** | Freitext unter dem Namen, z. B. „über Access Point EG“ oder „Unterverteilung“. |
| **Eigener Switch** / **Switch-Info** | optional: Name und Info eines Switches, der *in* der Gruppe steht, z. B. „Switch Garage“, „5 Port“. |
| **Angeschlossen an** / **Port** | wo die Gruppe hängt: ein Switch, die FRITZ!Box (LAN/FON/USB) oder der Bus, dazu die Port-Nummer. Der Port leuchtet dann in der Port-Leiste in der Linienfarbe. |
| **Über Rack / Patchfeld** / **Rack-Port** | optional, wie bei einzelnen Geräten. |

4. Mit **OK** bestätigen. Die Gruppe erscheint im Bereich „Gruppen“ und in der Ansicht.

### Geräte in eine Gruppe aufnehmen

Es gibt drei Wege:

1. **„+ Gerät hinzufügen“** in der Gruppe. Im Dialog wählst du:
   - **Gerät aus Home Assistant**: eine `device_tracker`-Entität suchen (Tippen filtert). Bereits eingetragene Geräte sind mit „(schon eingetragen)“ markiert. Der **Anzeigename** ist optional, leer lässt den Namen aus Home Assistant stehen. Online-Status und IP kommen automatisch.
   - **Eigenes Gerät ohne IP**: für Dinge ohne Entität, zum Beispiel einen nicht verwalteten Switch, ein Patchfeld oder einen Torantrieb. Name, Icon, Info und optional eine IP. Diese Geräte zählen nicht beim Online-Zähler mit.
   - Unter **Gruppe** kannst du das Gerät auch gleich in eine andere Gruppe stecken.
2. **Geräte suchen**: Bei jedem gefundenen Gerät wählst du die Zielgruppe aus der Liste und tippst auf **Hinzufügen**.
3. **YAML**, siehe die Referenz unten.

![Gruppen im Bearbeiten-Modus](images/gruppen-bearbeiten.png)

### Gruppen pflegen

- **↑ / ↓** im Kopf der Gruppe ändern die Reihenfolge. So ordnest du die Kästen in der Ansicht von links nach rechts.
- **✏️** am Kopf bearbeitet die Gruppe, **✏️** an einem Gerät öffnet den Geräte-Dialog. Dort kannst du das Gerät auch in eine andere Gruppe verschieben.
- **🗑** löscht die Gruppe oder ein Gerät aus der Gruppe. Das Gerät selbst bleibt in Home Assistant unverändert.
- Benennst du eine Gruppe um, werden Linien von einzelnen Geräten zu ihr automatisch mit umbenannt.
- Erst **Speichern** oben rechts schreibt die Änderungen ins Dashboard.

### Zusätzliche Linien von einzelnen Geräten zu Gruppen

Im Dialog eines einzelnen Geräts gibt es unten **„Zusätzlich mit Linie verbinden zu“**. Dort hakst du Gruppen an. Das Gerät bekommt dann eine zusätzliche Linie zu diesen Gruppen, zum Beispiel vom Access Point zur Gruppe „WLAN-Geräte“, um zu zeigen, dass die Handys darüber ins Netz gehen.

### Beispiel in YAML

```yaml
groups:
  - name: WLAN-Geräte
    icon: mdi:wifi
    color: "#3f51b5"
    line: "#ab47bc"
    subnet: über Access Point EG
    parent: "n:Switch Keller"
    port: 5
    devices:
      - entity: device_tracker.handy_anna
        name: Handy Anna
      - entity: device_tracker.tablet
  - name: UV Garage
    icon: mdi:garage
    color: "#ff9800"
    line: "#ff9800"
    subnet: Unterverteilung
    via:
      name: Switch Garage
      sub: 5 Port
    parent: "n:Switch Büro"
    port: 5
    rack: Rack 1
    rport: 30
    devices:
      - entity: device_tracker.kamera_einfahrt
        name: Kamera Einfahrt
      - manual: true
        name: Torantrieb
        icon: mdi:garage-variant
        ip: 192.168.188.61
```

---

## Geräte suchen (FRITZ!Box)

**Geräte suchen** listet alle `device_tracker`-Entitäten mit IP-Adresse, die noch nicht in der Karte stehen. Du wählst den IP-Bereich (z. B. Heimnetz oder Gastnetz) und übernimmst ein Gerät:

- als **einzelnes Gerät**: Es öffnet sich der Geräte-Dialog, und du wählst Switch und Port, oder
- in eine **Gruppe**.

Wichtig zu wissen:

- Die FRITZ!Box-Integration legt neue Geräte-Tracker **deaktiviert** an. Die Suche zeigt diese an und kann sie mit einem Klick **aktivieren**.
- Es ist **kein Ping- oder Port-Scan**. Ein Browser kann das Netz nicht selbst durchsuchen. Gefunden wird, was Home Assistant über Integrationen kennt. Für einen echten Netzscan gibt es die Integration „Nmap Tracker“.

---

## Kästen verschieben (platzsparend anordnen)

Im Bearbeiten-Modus hat jeder Switch-Rahmen und jede Zeile unter „Einzelne Geräte“ vier Pfeile:

- **◀ ▶** schieben den Kasten um je 60 px nach links oder rechts (bis zu 40 Schritte).
- **▲ ▼** schieben ihn um je 30 px nach oben oder unten.
- Die Zahl zwischen den Pfeilen zeigt die aktuelle Verschiebung. „·“ steht für die Grundposition.

Die Linien passen sich automatisch an:

- Die Linie zu einem **Unter-Switch** geht seitlich von seiner Zeile im Eltern-Switch ab und läuft waagerecht hinaus, dann senkrecht in die Oberkante des Kastens. Liegt der Kasten höher als die Zeile, führt die Linie durch die Lücke nach oben und von oben hinein.
- Schiebst du ein Gerät an der FRITZ!Box (z. B. NAS oder Telefon) **neben** die FRITZ!Box, geht die Linie waagerecht von ihrer Seite ab.
- Ein Switch nimmt beim Verschieben seinen ganzen Unterbaum mit.
- Am Kartenrand bleibt ein Kasten stehen, damit nichts abgeschnitten wird.

---

## Handy und Tablet

Die Karte passt sich automatisch an die Breite an, in der sie angezeigt wird:

| Kartenbreite | Darstellung |
|---|---|
| über 900 px (PC, Tablet quer) | Baum wie angeordnet, inklusive deiner Verschiebungen mit ◀ ▶ ▲ ▼ |
| bis 900 px (Handy quer, Tablet hochkant) | alle Kästen **untereinander**, Unter-Switches leicht eingerückt unter ihrem Switch. Verschiebungen werden ignoriert, damit nichts übereinander liegt. |
| bis 620 px (Handy hochkant) | zusätzlich stehen **Gruppen** in einer Spalte und nutzen die volle Breite |

Die Linien werden dabei neu berechnet. Linien zu weiter unten liegenden Gruppen laufen auf dem Handy am linken Rand entlang und führen seitlich in die Gruppe, statt quer durch andere Kästen.

Du musst dafür nichts einstellen. Deine Anordnung für den PC bleibt gespeichert und erscheint wieder, sobald die Karte breit genug ist.

<img src="images/handy.png" alt="Ansicht auf dem Handy" width="320">

---

## Mehrere Netze (z. B. Gastnetz)

Im Bearbeiten-Modus legt **„Neue Topologie-Ansicht“** einen weiteren Reiter im selben Dashboard an, zum Beispiel „Gastnetz“ mit dem IP-Bereich `192.168.179`. Jede Ansicht hat ihre eigene Karte mit eigenem Aufbau. Die Gerätesuche schlägt dort automatisch den passenden IP-Bereich vor.

---

## Konfiguration (YAML-Referenz)

Normalerweise musst du hier nichts von Hand ändern, weil der Bearbeiten-Modus alles schreibt. Zum Nachschlagen:

### Karte

| Option | Typ | Beschreibung |
|---|---|---|
| `type` | Text | `custom:net-topology-card` |
| `network` | Text | IP-Bereich dieser Ansicht, z. B. `192.168.188` |
| `line_color` | Farbe | Farbe der Hauptlinien (Standard `#03a9f4`) |
| `router` | Objekt | siehe unten |
| `chain` | Liste | ältere Form: Switches direkt unter dem Router (siehe unten) |
| `groups` | Liste | **Pflicht**, darf leer sein (`[]`) |
| `nodes` | Liste | einzelne Geräte und Switches |

### `router`

| Option | Beschreibung |
|---|---|
| `name`, `ip` | Anzeige im Router-Kasten |
| `ports` | Anzahl LAN-Ports (Standard 4, max. 12) |
| `fon` | Anzahl Telefon-Anschlüsse (Standard 2, max. 4) |
| `usb` | Anzahl USB-Anschlüsse (Standard 2, max. 4) |
| `wan` | Entität für den Internet-Status (`on` oder `Connected` = grün) |
| `ext_ip`, `down`, `up` | Sensoren für externe IP, Download und Upload |

### `nodes` (einzelne Geräte und Switches)

| Option | Beschreibung |
|---|---|
| `name` | Name, muss eindeutig sein, wenn andere Geräte daran hängen |
| `icon` | `mdi:`-Symbol, z. B. `mdi:switch`, `mdi:television`, `mdi:nas` |
| `color` | Farbe von Kasten und Linie |
| `ports` | Anzahl Ports, nur bei Switches |
| `entity` | `device_tracker.…` für den Online-Status |
| `ip`, `sub` | IP-Adresse und Infotext |
| `parent` | Anschluss: `""` (Bus bzw. erster Switch), `router` (LAN), `fon`, `usb`, `sw:N` (N-ter Switch aus `chain`), `n:<Name>` (an einem Switch aus `nodes`) |
| `port` | Port-Nummer am `parent` |
| `rack`, `rport` | Rack/Patchfeld und dessen Port |
| `shift`, `shiftY` | Verschiebung in Schritten (x: 60 px, y: 30 px) |
| `links` | Liste von Gruppennamen für zusätzliche Linien |

### `groups`

| Option | Beschreibung |
|---|---|
| `name`, `icon`, `color` | Kasten-Titel, Symbol und Farbe |
| `line` | Farbe der Verbindungslinie |
| `subnet` | Beschreibung unter dem Namen, z. B. „WLAN 5 GHz“ |
| `via` | optional: Switch in der Gruppe, `{name: "Switch Garage", sub: "5 Port"}` |
| `parent`, `port`, `rack`, `rport` | wie bei `nodes` |
| `devices` | Liste: `{entity: device_tracker.x, name: "…"}` oder ein Gerät ohne Entität: `{manual: true, name: "…", icon: "mdi:…", ip: "…"}` |

### Beispiel

```yaml
type: custom:net-topology-card
network: "192.168.188"
router:
  name: FRITZ!Box 7590
  ip: fritz.box
  ports: 4
groups: []
nodes:
  - name: Switch Keller
    icon: mdi:switch
    ports: 16
    parent: router
    port: 1
  - name: Smart-TV Wohnzimmer
    icon: mdi:television
    entity: device_tracker.smart_tv
    ip: 192.168.188.20
    parent: "n:Switch Keller"
    port: 1
    rack: Rack 1
    rport: 12
  - name: Switch Verteiler
    icon: mdi:switch
    ports: 8
    parent: "n:Switch Keller"
    port: 2
    shift: -4
  - name: NAS
    icon: mdi:nas
    ip: 192.168.188.40
    parent: router
    port: 3
    shift: 5
    shiftY: -5
```

---

## Häufige Fragen

**Ich sehe nach einem Update keine Änderung.**
Lade den Browser mit **Strg + Umschalt + R** neu. In der Home-Assistant-App: App schließen und neu öffnen, oder unter Einstellungen → Companion App → Fehlerbehebung den Frontend-Cache leeren.

**Der Stift oben rechts fehlt.**
Der Bearbeiten-Modus ist nur für Administratoren sichtbar.

**Die Gerätesuche findet ein Gerät nicht.**
Prüfe unter **Einstellungen → Geräte & Dienste → FRITZ!Box Tools → Entitäten**, ob der Tracker deaktiviert ist, oder aktiviere ihn direkt in der Suche. Geräte, die die FRITZ!Box nie gesehen hat, kennt auch Home Assistant nicht. Diese legst du von Hand an.

**Fehlermeldung „groups fehlt“.**
Die Karte braucht mindestens `groups: []` in der Konfiguration.

**Ein Kasten lässt sich nicht weiter schieben.**
Am Kartenrand ist Schluss, damit nichts abgeschnitten wird. Schalte die Ansicht auf „Panel (eine Karte)“, dann hat die Karte die volle Breite.

---

## Versionen

**1.1.0**
- Handy- und Tablet-Ansicht: Kästen stehen bei schmaler Karte automatisch untereinander, Gruppen auf dem Handy einspaltig.
- Linien zu Gruppen laufen auf schmalen Displays am Rand entlang statt durch andere Kästen.
- Die Versionsnummer steht in der Browser-Konsole („NETZWERK-TOPOLOGIE 1.1.0“).

**1.0.0**
- Erste Version: Router mit LAN/FON/USB, Switches und Unter-Switches mit Port-Leisten, Rack/Patchfeld, Gruppen, Gerätesuche, Verschieben, mehrere Ansichten, Bearbeiten-Modus.
