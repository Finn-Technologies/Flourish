# Quiet Glass Referenz-Pass: Glas-Chrome, Tabs, Popover und Arc-Onboarding

Datum: 2026-12-25, Nachtrag 2026-12-26 · Branch `feat/flourish-quiet-glass` · Prototyp-Pfad (`ui/` + `bridge/`)

Die Designsprache heißt intern "Quiet Glass 2.0": eine Milchglas-Schicht mit feinem Korn, neutrale Flächen, ein Akzent, keine Glanzverläufe. Classic folgt der Elaris-Referenz, Sidebar der Zen-Referenz, das Tools-Menü der Zen-Glas-Popover-Referenz.

## Chrome allgemein (`ui/userChrome.css`)

- Override-Schicht ab etwa Zeile 1418 über den Basisregeln; die Basisregeln bleiben unverändert.
- Tokens hell: Milchglas `rgba(248, 249, 251, 0.58)`, starkes Glas `rgba(250, 251, 253, 0.93)`, Streifen-Tint `rgba(20, 24, 32, 0.09)`, URL-Feld im Classic-Layout `rgba(20, 24, 32, 0.08)`, Ambient sanft von `#eff0f3` nach `#e2e5ea`.
- Tokens dunkel: Milchglas `rgba(58, 61, 68, 0.64)`, starkes Glas `rgba(50, 53, 60, 0.92)`, Streifen-Tint `rgba(0, 0, 0, 0.36)`, URL-Feld `rgba(0, 0, 0, 0.32)`, Ambient flach von `#17191d` nach `#0c0d10`. Die dunklen Werte wurden nach Pixelvergleich mit der Elaris-Referenz angehoben (Sheet rund `#35383e` statt `#2d3034`).
- Glanzschicht `--fl-glass-sheen` komplett entfernt: Variable und alle Verwendungen in Toolbar, Sidebar, Pins, Sidebar-Tab, Popover und Menü-Kacheln. Übrig bleiben eine Glasfarbe, Korn und Blur.
- Ambient-Mesh mit mehreren Farbverläufen durch einen neutralen Zwei-Stufen-Verlauf ersetzt. In der Override-Schicht stehen nur noch dieser Hintergrund und die Schwarz-Weiß-Masken für das Tab-Loch.
- Lila ist raus: `:root:root:root` überschreibt den dunklen Akzent aus `tokens.css` mit Blau (`#0066db`). Die Bridge spiegelt den in den Einstellungen gewählten Akzent zusätzlich inline als `--fl-accent` und `--fl-accent-ink`. Pins, Links, Schilde und Akzentflächen im Popover sind damit blau statt violett.
- Neuer State `glass` (Default `true`) in `theme.js`, `settings.js`, `settings.html` ("Glass surfaces") und in der Bridge. `theme.js` setzt zusätzlich `data-fl-resolved` auf das tatsächlich wirksame Schema (`light`/`dark`), während `data-theme` die Nutzerwahl inklusive `system` behält.
- Glas aus (`data-fl-glass="off"`) und `prefers-reduced-transparency`: solide Flächen, kein Blur, kein Korn, flacher Hintergrund, Streifen-Tint als 7 Prozent der Textfarbe, damit der Streifen in hell und dunkel sichtbar bleibt. Die Token-Blöcke haben jetzt `:root:root:root`-Spezifität und gewinnen damit auch im dunklen Schema; vorher wurden sie dort vom Dark-Block überschrieben und das Glas blieb an.

## Classic: Elaris-Tabs

- `#TabsToolbar`: 36px hoch, transparent, Innenabstand links 86px, Tabs unten ausgerichtet.
- Streifen: `#TabsToolbar::before` trägt den Streifen-Tint und schneidet das aktive Tab als Loch aus. Die Maske setzt sich aus oberen Eckkreisen (9px Radius), unterem Band, Mittelspalte und zwei 3px-Flare-Ecken zusammen; das Loch ist 32px hoch, beginnt 4px unter der Oberkante und geht nahtlos in das Sheet der Toolbar über. Wichtig: `display: block !important` auf dem Pseudo-Element, sonst bleibt es `display: none`.
- Die Bridge setzt `TAB_W = 200` und veröffentlicht in `syncTabstrip` die Kanten des aktiven Tabs als `--fl-tab-left` und `--fl-tab-right`; ohne aktives Tab gelten die Off-Canvas-Defaults `-400px` und `-382px`. Streifenbreite ist `Tabs * 200 + 36` (Periphery für den Plus-Button), begrenzt durch den verfügbaren Platz.
- `#tabbrowser-tabs` und `#tabbrowser-arrowscrollbox` stehen auf `flex: 0 1 auto`, damit Tabs ihre 200px behalten und nicht auf die volle Breite wachsen. Scroll-Pfeile sind ausgeblendet.
- Tab: 36px hoch, 200px breit, inaktiv direkt auf dem Tint, Hover und aktives Tab teilen die Lochform (32px hoch, 9px obere Radien, transparent, kein Schatten). Label 13px, 500/600, Icon 16px, Schließen-Button 20px.
- Plus-Button: 30x30px, 6px Abstand nach dem letzten Tab, 26px Icon-Knopf mit 10px Glyph.
- Toolbar-Sheet `#nav-bar`: 36px hoch, transparent, 8px Außenabstand. URL-Feld 30px hoch, Radius 8px, Füllung `--fl-field-classic`, Hairline statt Sheen. Buttons 30x30px, Tools-Button 30x30px, PanelUI-Icon weiter als Maske.
- Seitenblatt `#tabbrowser-tabbox`: volle Breite direkt unter der Toolbar, Radius `0 0 12px 12px`, kein Schatten.

## Sidebar: Zen

- Struktur und Maße bleiben: Sidebar 228px, Pins 100x44px, Zeilen 40px mit 43px Pitch, URL-Pille 36px hoch mit Radius 12px, "New Tab" 42px, schwebendes Seitenblatt mit 8px Abstand und 16px Radius.
- Nur Material und Farben geändert: Milchglas plus Korn plus Blur, kein Sheen, blauer Ring am aktiven Pin statt Lila.
- Die native Aktionsleiste unten in der Sidebar (`sidebar-main` Shadow DOM, `.buttons-wrapper`) bleibt erhalten; die frühere eigene Dock-Leiste `#fl-sidebar-dock` ist entfernt.

## Popover `#fl-glass-menu`

- Starkes Glas mit Korn und Blur 36px, ohne Sheen. Quadratische Kacheln 36x36px mit Radius 10px, Extension-Kacheln 32x32px, Akzente und Links blau.
- Alle Knoten werden wegen des XHTML-Chrome-Dokuments per `createElementNS` gebaut (kein `innerHTML` für Button und SVG).

## Onboarding (`ui/onboarding.html`, `onboarding.css`, `onboarding.js`)

- Entschlankt und im Arc-Stil neu gebaut, ohne eigene "Hinweis"-Zeile und ohne Copy-Befehl: linke Spalte mit Schritt, Titel und Text, rechte Spalte mit Vorschau, unten Zurück als Kreis und Weiter als Pille. Kein horizontaler Overflow bei 420px und 860px.
- Sechs Schritte, alle im DOM, nur einer sichtbar (`hidden`): 01 Layout, 02 Farbe, 03 Erscheinungsbild und Glas, 04 Form und Dichte, 05 Feinschliff, 06 Zusammenfassung. Tiefenlinks über `#layout`, `#color`, `#mood`, `#shape`, `#touches`, `#done`.
- 01 Layout: Classic- und Sidebar-Karten (Klassen `.ob-card[data-layout]`, `.is-selected`, Pfeiltasten, `#ob-status`), laufende Browser-Vorschau, Layout-Name als Bildunterschrift.
- 02 Farbe: Farbfläche mit Ziehen, Sonne/Mond/Sparkle-Umschalter, Farbpunkte, drei lila-freie Paletten mit Pfeiltasten, Wellen-Slider für die Tint-Stärke und freies Farbrad. Die gewählte Stärke steuert die Glasvorschau über `#ob-mood[data-glass]` und `.ob-wave`.
- 03 Erscheinungsbild: Light/System/Dark und Frosted-Glass-Schalter mit Glasvorschau.
- 04 Form: Radius, Rahmenabstand, Dichte Compact/Comfortable/Spacious, live in der Vorschau.
- 05 Feinschliff: Suchmaschine, Smooth Motion, Uhr und Favoriten; die New-Tab-Vorschau reagiert.
- 06 Zusammenfassung aller Entscheidungen als `#ob-sum-*`-Zeilen; "Start browsing" speichert und wechselt zu `newtab.html`.
- Speicherung: jede Änderung landet sofort in `flourish.settings.v2` und wird über `FlourishTheme.applyTheme` angewandt; Layoutklicks senden zusätzlich `{op:"layout"}` an die Bridge, am Ende geht der komplette State per `{op:"state"}` an die Bridge. "Skip setup" speichert ebenfalls.
- UI-Texte ohne Gedankenstrich; die Paletten enthalten kein Violett.

## Verifikation

- `python3 scripts/test-ui.py`: 26 Checks grün.
- `python3 scripts/test-bridge.py`: 48 Marionette-Checks grün (Firefox 162.0.2).
- `python3 scripts/test-tokens.py`: grün.
- `python3 scripts/test-overlay.py --clean /tmp/opencode/ffsrc`: grün.
- `bash scripts/check.sh`: 105 PASS, 0 FAIL, inklusive Em-Dash- und Branding-Check.
- Onboarding in Chromium headless per CDP: 20/20 Checks (Layoutwahl, Pfeiltasten, Next/Back synchron, sechs Schritte und Panels, Persistenz, Zusammenfassung, CTA, 420px und 860px ohne Overflow). Shots lokal unter `/tmp/opencode/ob-shots/`, nicht eingecheckt.
- Chrome-Shots in Firefox headless (1440x900), Classic und Sidebar je hell und dunkel, Menüs hell und dunkel, Glas aus je hell und dunkel: lokal unter `/tmp/opencode/polish/n-*.png`, nicht eingecheckt. Pixelprobe Classic dunkel: Streifen `#222427`/`#242629`, Sheet `#35383e`, URL-Feld `#242629`; Referenz Elaris: Streifen `#212528`, Sheet `#3c3e42`, URL-Feld `#25262a`.
- Geometrieprobe Classic per Marionette: Toolbox 1440x72 (Tabs 36, Nav 36), Tabs 3x 200x36, Plus-Button 30x30 an x692, URL-Feld x76, Breite 1258, Höhe 30, Radius 8; Tabbox Radius `0 0 12px 12px`.


## Zweiter Pass: Abgleich in der echten VM (2026-12-26)

Der erste Pass war nur headless geprüft. Im Compositor der VM (finnos, 1280x1040 Fenster, 1:1 Pixel) zeigte sich, dass Sidebar und Classic noch nicht wie die Referenzen aussahen. Gemessen wurde gegen `uploads/image-7.webp` (Zen), `image-8.webp` (Elaris) und `image-10.webp` (Popover), jeweils in CSS-Pixeln des 1280er Fensters.

### Sidebar / Zen

- Firefox rendert die Sidebar ohne `sidebar-main[expanded]` und `#tabbrowser-tabs[expanded]` als Icon-Leiste (Labels 0x0). Die Bridge setzt beide Attribute jetzt in `syncSidebarRail`, zusammen mit `customWidth`; ein `ResizeObserver` und ein `MutationObserver` halten sie synchron.
- Die Fußzeile liegt in `sidebar-main`s Shadow DOM und war per `userChrome.css` nicht erreichbar. Die Bridge injiziert dort `<style id="fl-rail-style">`: `.buttons-wrapper` als eine Reihe, `.tools-and-extensions` volle Breite ohne Umbruch. Ergebnis: vier Buttons in einer Reihe, 8px über der Unterkante, letzter Button rechtsbündig, kein Dock-Hintergrund.
- Kopfzeile: Tools-Button (Sliders) steht jetzt rechts vor Zurück, Voraus, Neu laden; Sidebar-Umschalter ausgeblendet. Tools oeffnet das Glas-Popover wie in Zen.
- Tokens: Sidebar 209px, Innenbreite 195px, Kachel-Radius 16px, URL-Pille 36px hoch, Radius 14px.
- Pins: `#pinned-tabs-container` ist eine `arrowscrollbox`. Sie wird per CSS zum Zwei-Spalten-Grid (94px + 7px + 94px). Der Tab-Hintergrund wird um 4px je Seite verbreitert (`calc(100% + 8px)`, `margin: 0 -4px`), weil Firefox intern 4px Rand lässt. Aktiv: `color-mix` aus Akzent und Aktiv-Token plus 2px Akzentring; inaktiv: sichtbare helle Kachel.
- Tabs: Label 15px, 450/500, Favicon 18px mit voller Deckkraft, aktive Zeile als dezente helle Kachel (`--fl-tab-active`), "+ New Tab" 14px mit Hairline.
- URL-Pille: 15px, Gewicht 450, volle Textfarbe (`opacity: 1` auf Eingabe und Eingabebox), Schloss-Symbol 16px.

### Classic / Elaris

- Der 40px breite `.titlebar-spacer` in `#TabsToolbar` schob die Tabs auf x=126. Er ist im Classic-Layout ausgeblendet, die Tabs beginnen bei x=86 (Referenz 84,5).
- `syncTabstrip` zählte nur Tabs in `#tabbrowser-arrowscrollbox`, nicht die angepinnten. Jetzt werden alle Tabs im Streifen gezählt (angepinnte mit 34px, normale mit 195px). Das aktive Tab ist 195px breit (x 86..281), der Plus-Button folgt bei x 287.
- Labelgewicht des aktiven Tabs 500 statt 600.
- Linke Werkzeugleiste: Sidebar-Umschalter aus, nur Zurück, Voraus, Neu laden mit 34px-Raster (x-Mitten 17, 51, 85; Referenz 18,5 / 52 / 86). URL-Feld x 108..1112.
- Rechte Werkzeuggruppe: Downloads, Erweiterungen, Konto und der Tools-Button als drei Punkte in dieser Reihenfolge (Referenz: Downloads, Puzzle, Konto, Drei Punkte). Dafür werden `#downloads-button` und `#fxa-toolbar-menu-button` im Classic-Layout sichtbar gemacht, `#PanelUI-button` ausgeblendet und `#fl-tools-button` bekommt per Maske das Drei-Punkte-Symbol. Der Browser-Menü-Knopf bleibt über den Fuß des Popovers erreichbar.
- Ampelpunkte: 12px, x-Mitten 21, 43, 65, Mitte y 17 (Referenz 21, 44, 66 / 16).

### Popover

- Panel 196px breit, 14px Radius, 8px Innenabstand. Die vier Schnellaktionen sind gleich breite, flache Kacheln (ca. 41x27px, Radius 8px) über die volle Breite; Extensions-Kacheln 40x27px ohne gestrichelten Rahmen; "Manage" als gefüllte Pille statt Link.
- Abschnittsüberschriften in Textfarbe, Schild-Kreis 28px in Akzentfarbe mit weißem Symbol, Trennlinie über der Fußzeile, "Secure" und "..." als 25px hohe Pillen, "..." rund.
- Die Bridge setzt die Menübreite auf 196px.

### Verifikation nach dem zweiten Pass

- VM-Screenshots (Compositor, 2560x1440, Fenster 1:1): Sidebar hell und dunkel mit Popover, Classic hell und dunkel mit Popover. Geprüft wurden Kopfform, Tab-Loch, Pins, Fußzeile, URL-Pille und die rechte Werkzeuggruppe.
- Geometrie per Marionette in der VM: Classic-Tab [86, 0, 195, 36], Loch 86..281, Plus-Button [287, 3, 30, 30], Werkzeuggruppe bei x 1124, 1162, 1200, 1238; Sidebar-Fußzeile vier Buttons 34x34 in einer Reihe.
- `python3 scripts/test-ui.py`: 26 Checks grün.
- `scripts/test-bridge.py --profile-root /mnt/hostshare/tbtest` in der VM: 48 Checks grün.
- `python3 scripts/test-tokens.py`: grün.
- `sh scripts/check.sh`: 104 PASS, 1 FAIL (`test-overlay.py` bricht ab, weil der saubere Firefox-Export `/tmp/opencode/ffsrc` nach dem Leeren von `/tmp` fehlt; die fünf Overlay-Prüfungen davor sind grün).
- Kein Em-Dash in UI-Dateien (`grep -c '—'` je 0), `git diff --check` sauber.

## Dritter Pass: Feinschliff nach Nutzerfeedback (2026-12-26)

### Einheitlicher Radius

- Skala 10/8/6 statt stark abgerundeter Formen: 10px für Sheets, Panels, Popover, App-Menü, Karten und Settings-Gruppen; 8px für URL-Felder, Tabs, Pins, Kacheln, Buttons, Menü-Items und Controls; 6px für kleine Glyph-Knöpfe (Tab-Schließen, Plus-Symbol, Fensterknöpfe, Brand-Icon). Runde Status-Elemente bleiben Kreise. Tokens: `--fl-radius-sheet`, `--fl-radius-pill`, `--fl-radius-ctl` (Settings: `--st-r-sheet`, `--st-r-ctl`).
- Die obere Leiste, die Seitenleiste, das Popover, das App-Menü und die Einstellungen nutzen dieselbe Skala.

### Fensterknöpfe

- Statt oben links jetzt in beiden Layouts oben rechts (`position: fixed; top: 4px; right: 8px`), mit den nativen FinnUI-Glyphen.
- Standardmäßig oberhalb der Kante geparkt (`translateY`, `opacity: 0`), fahren bei Maus-Nähe an die obere rechte Ecke innerhalb von 220ms herunter. Die Bridge hält sie offen, solange der Zeiger in der Ecke bleibt, und schließt sie 240ms nach dem Verlassen; Fensterfokus-Verlust schließt ebenfalls.

### Classic-Leiste (Elaris)

- `#TabsToolbar` und `#nav-bar` sind eigenständig neu aufgebaut: 32px Tab-Reihe mit `--fl-strip-tint`, 36px Navigationsband durchgehend in `--fl-band` (vorher 102px-Split mit Verlauf), aktiver Tab als 8px-Radius-Chip mit 2px Abstand oben, der nahtlos in das Band übergeht.
- URL-Feld als dunkleres Inset mit 8px Radius auf dem Band; Schutzschild, Identitätsbox und Suchmodus-Chip im Feld ausgeblendet, Innenabstand `12px 4px`.
- Tab-Breite 192px pro Tab, Leiste wächst mit der Tab-Zahl bis zum verfügbaren Platz. Die Bridge hört jetzt auf die Tab-Events von `#tabbrowser-tabs` (nicht mehr auf `gBrowser`), damit Öffnen, Schließen, Verschieben und Anpinnen die Breite sofort nachziehen.
- Rechte Werkzeuggruppe (Downloads, Erweiterungen, Konto, Tools-Punkte) sitzt direkt auf dem Band.

### Sidebar (Zen)

- Marionette-Symbol (`#remote-control-box`) global ausgeblendet, in Classic zusätzlich der Schild im URL-Feld.
- URL-Feld, Tab-Zeile, Favoriten-Kacheln und "New Tab" folgen einem 7px-Rhythmus; die Tab-Zeile beginnt direkt unter dem URL-Feld.
- Angepinnte Favoriten liegen als Zweispalten-Raster (91x44px, Radius 8, 7px Gutter waagrecht und senkrecht) mit Akzentring für den aktiven Pin. Firefox rendert die Pins in einem Grid-Slot (`::part(items-wrapper)`), der von außen nicht per `::part` erreichbar ist; deshalb steuert das Stylesheet Firefox' eigene Variablen (`--tab-pinned-min-width`, `--tab-container-margin-inline-pinned-expanded`, `--tab-height-with-margin-padding`), und der Kachel-Hintergrund zieht sich um den halben Gutter ein. Der leere Pin-Container bleibt ausgeblendet.

### App-Menü

- Das echte `#appMenu-popup` nutzt `--fl-panel-bg` (hell `rgba(251,252,254,0.975)`, dunkel `rgba(50,53,60,0.975)`, ohne Glas `--fl-toolbar-solid`) statt 0.93-Deckkraft, weil sonst der Seiteninhalt als Geistertext durch das Menü schien. Blur 40px, Sättigung 1.12, kein Aufhellungsfilter mehr.
- Menü-Items 34px hoch, Radius 8, Shortcuts rechts (z. B. "Ctrl+T") in der Sekundärfarbe; die Shortcut-Zeile wird beim Öffnen über `PanelUI._ensureShortcutsShown` gefüllt. In Classic rechtsbündig unter den Tools-Punkten, in der Sidebar linksbündig.

### Settings und New Tab

- `.st-ic` Deckkraft von 0.72/0.78 auf 0.88 erhöht, damit Nav- und Zeilen-Icons auch in hell sicher über 3:1 liegen.
- New Tab: Eine geleerte Favoritenliste bleibt jetzt nach dem Neuladen leer und zeigt den Empty-State, statt die Standard-Favoriten zurückzuholen.

### Verifikation nach dem dritten Pass

- Kontrastproben aus den berechneten Farben in der VM (Text >= 4.5:1, Icons >= 3:1):
  - Sidebar hell/dunkel: aktives Tab-Label 17.2 / 13.4, "New Tab" 6.8 / 8.4, URL-Text 16.3 / 17.6, Fensterknöpfe 6.5 / 10.3, Toolbar-Icons 16.3 / 17.6. Deaktivierte Zurück/Voraus-Pfeile liegen bei 0.4 Deckkraft (2.5 hell, 3.6 dunkel) und sind damit bewusst zurückgenommen.
  - Classic hell/dunkel: Tab-Label 13.4, URL-Text 17.6, Toolbar-Icons 16.3 / 17.6, Shortcut-Text im App-Menü 7+ in beiden Themes.
  - Settings hell/dunkel: Überschrift 17.9 / 18.1, Untertitel 5.1 / 7.1, Nav-Einträge 7.2 / 9.9, Zeilenbeschreibung 5.2 / 6.5.
- Geometrie per Marionette: Classic 2 Tabs je 192px, Leiste 420px, Plus-Button bei x 400; Sidebar-Pins [11,82,91,44] und [108,82,91,44], dritter Pin [11,133,91,44], Tab-Zeile darunter bei y 198; Fensterknöpfe [1190,4,82,26] bei geöffnetem Zustand; App-Menü 335x654, Classic rechtsbündig bei x 939, Sidebar linksbündig bei x 3.
- `python3 scripts/test-ui.py` in der VM: 26 Checks grün.
- `scripts/test-bridge.py --profile-root /mnt/hostshare/tbtest` in der VM: 48 Checks grün.
- `python3 scripts/test-tokens.py`: grün.
- Kein Em-Dash in UI-Dateien (`grep -c` je 0), `git diff --check` sauber.
- `scripts/check.sh` wurde in diesem Pass nicht erneut ausgeführt; aus dem zweiten Pass stehen 104 PASS und 1 Umgebungs-FAIL (`test-overlay.py`, fehlender Firefox-Export).
- Screenshots: `screenshots/quiet-glass-2026-12-26/pass3/` (Sidebar hell/dunkel, Pins hell/dunkel, Popover dunkel, App-Menü Sidebar/Classic hell/dunkel, Classic hell/dunkel, Fensterknopf-Reveal, Settings hell/dunkel, New Tab hell/dunkel/leer/Formular).

## Vierter Pass: native Innen-Seiten, Menüs und Privatfenster (2026-12-26)

Commits `380a062` bis `4b70ce5`. Ziel: alle verbliebenen Firefox-Flächen (Menüs, about:addons, about:logins, Settings-Unterseiten, Onboarding, Privatfenster) auf Quiet Glass ziehen und echtes Blur auch über farbigem Seiteninhalt belegen.

### about:addons (Add-ons-Manager)

- Eigener Quiet-Glass-Block in `ui/userContent.css` (Tokens `--flg-*`, Karten, Hairlines, Radius 10/8). Akzent und Primary-Text der AMO-Karten werden überschrieben, damit kein oranges Firefox-Theme durchscheint.
- Mozilla-/AMO-Inhalte sind ausgeblendet: der Discover-Eintrag (`#category-discover`), der Support-Knopf der Seitenleiste, das AMO-Suchfeld (`#page-header .main-search`, `search-addons`), `recommended-extensions-section`, die Promo `#empty-addons-promo` und der Privacy-Policy-Link.
- Empty-State für Extensions: Statt der Firefox-Illustration mit AMO-Werbekarte erscheint eine eigene gestrichelte Karte: "No extensions installed yet" und darunter "Extensions you add will show up here." Der Link in der Meldung führt zu AMO und ist ausgeblendet; sobald Extensions vorhanden sind, verschwindet die Karte (`section:not(:empty) ~ #empty-addons-message`). Inhalte werden weiterhin über das Zahnrad und die Einstellungen der Seite verwaltet, nicht über AMO.

### about:logins und weitere interne Seiten

- about:logins (Passwort-Manager) im Quiet-Glass-Block; Revamped-Sidebar-Seiten (Bookmarks, History) mit eigenen `--fl-sb-*`-Tokens, weil sie als eigenes Dokument mit Shadow-Karten laufen.
- Tab-Gruppen-Editor, Lesezeichen- und Verlaufs-Seitenleisten, Zoom-Chip im URL-Feld, Lesezeichen-Panel, Speichern-Hinweis (an den Stern verankert) und Privat-Indikator umgestellt.

### Settings (about:preferences)

- Eigener Quiet-Glass-Block am Ende von `ui/userContent.css`; Mozilla-Promos (u. a. Firefox-Konto, Mobile, VPN, Studium) und das Mozilla-Schild auf der Privacy-Karte (`security-privacy-card::after`, Shadow-Root nicht erreichbar) sind verdeckt, die Navigations-Schiene ist umgebaut.
- `setting-control#setting-control-downloadDictionaries` ausgeblendet: Die Zeile im Sprachen-Pane führte auf addons.mozilla.org und war der letzte Weg aus den Settings zu einer Firefox-Seite.

### Settings-Subdialoge

- Dialoge wie Standort-Berechtigungen laden als `chrome://browser/content/preferences/dialogs/sitePermissions.xhtml` in einem `browser.dialogFrame` innerhalb der about:preferences-Seite. `userChrome.css` greift dort nicht, `userContent.css` schon; der Dialogblock liegt deshalb am Ende von `userContent.css` (`url-prefix("chrome://browser/content/preferences/dialogs/")`): Paper, Hairlines, Radius 8, Fixel Display, Soft-Fields, Ghost-Buttons, Primary blau mit weißer Schrift. Dunkel und hell geprüft (`dialog-permissions-dark.png`, `dialog-permissions-light.png`).

### Marken-Texte (brandings.ftl)

- `68cb495`: Toolkit-Markentexte (Flourish Home, Flourish View, Flourish Labs, Smart Window u. a.) über `patches/0002-flourish-branding.patch` ersetzt und in der Runtime-Locale aktiv. In Settings steht jetzt "Flourish Home (Default)". Der Patch-Hunk nutzt leere Kontextzeilen, damit `git diff --check` sauber bleibt und `git apply` ohne `--unidiff-zero` funktioniert; Rebase-Ziele um `toolkit/locales/en-US/toolkit/branding/brandings.ftl` ergänzt.

### Native Menüs mit echtem Blur

- `menupopup` nutzt ein eigenes transluzenteres Glas-Token `--fl-menu-bg` (hell 74 %, dunkel 76 %) statt der 97,5-%-Panel-Fläche; davor war der deklarierte 40px-Blur unsichtbar. `backdrop-filter: blur(40px) saturate(1.15)` liegt auf dem Popup selbst.
- Bei "Glas aus" und reduzierter Transparenz fallen Menüs auf `--fl-toolbar-solid` zurück, der Blur wird dort und in `prefers-reduced-transparency` abgeschaltet.
- Über scharfem Schachbrett-Content in dunkel und hell gesichtet (`blur3.png`, `blur4.png` plus Zoom-Ausschnitte): Farbkanten verschmieren sichtbar hinter dem Menü, Text bleibt kontrastreich.

### Onboarding und Privatfenster

- Onboarding über alle sechs Schritte in dunkel und hell gesichtet (`onb-dark1.png` bis `onb-dark6.png`, `onb1.png`): kein Firefox-Rest, Fixel Display, blaues Primary.
- Privatfenster nutzt `private.html` mit "Flourish [Private]", Tab-Titel "Private Window" und virtueller URL `flourish://private`. Dunkel in Classic, danach hell und im Sidebar-Layout geprüft (`priv1.png` bis `priv3.png`).

### Version und Tests

- `BRIDGE_VERSION` zurück auf `0.9.2`, passend zu `bridge/user.js`, `ui/settings.html`, dem Stylesheet-Marker, Doku und Bridge-Tests; der 0.9.3-Bump lag nur in Pass 4.
- `scripts/test-ui.py`: New-Tab-Check an den tatsächlichen Zustand angepasst (Titel "New Tab", Canvas, mindestens vier Kacheln, Placeholder "Search ", Empty-State-Knoten).
- `scripts/test-ui.py`: 27 PASS, Exit 0. `scripts/test-bridge.py`: 49 PASS, Exit 0. `scripts/test-branding.py` (mit `--launcher`): 7/7 PASS, Exit 0. `scripts/test-tokens.py`: PASS. `bash scripts/check.sh`: 101 PASS und 1 bekannter Umgebungs-FAIL (`test-overlay.py`, fehlender sauberer Firefox-Export).
- Kein Em-Dash in `ui/onboarding.*`, `ui/settings.*`, `ui/theme.js`, `ui/userContent.css` (je 0); `ui/userChrome.css` enthält noch 4 aus Altbestand. `git diff --check` sauber.
- Screenshots: `screenshots/quiet-glass-2026-12-26/pass4/` (about:addons dunkel/hell, Settings-Unterseiten, Subdialoge dunkel/hell, Onboarding hell/dunkel, Privatfenster dunkel/hell/Sidebar, Menü-Blur dunkel/hell mit Zoom, Sprachen-Pane).

## Offene Punkte

- Headless rendert kein `backdrop-filter`. Echtes Blur und der Durchschein-Effekt des Glases sind nur im Compositor-Fenster prüfbar; die Shots belegen Korn, Lichtkanten, Lochform und Farbwerte.
- Ein eigenständiges Onboarding-Fenster vor dem Browser ist im Prototyp-Pfad nicht verdrahtet; das Onboarding bleibt eine Seite, die im Browser geöffnet werden kann.
- Die Zen-Referenz zeigt zwischen Pins und Tab-Liste eine "Personal"-Überschrift und einen Trenner. Firefox' Datenmodell kennt keine Tab-Gruppen-Überschrift an dieser Stelle, deshalb fehlt die Zeile.
- Firefox blendet den Konto- und Download-Knopf standardmäßig aus; im Classic-Layout werden sie per CSS sichtbar gemacht. Meldet eine künftige Firefox-Version diese Knöpfe über andere Attribute aus, muss die Regel nachgezogen werden.
- Die Referenz ist dunkel (Elaris) beziehungsweise warm-dunkel (Zen). Die Umsetzung ist in beiden Schemata geprüft, die hellen Werte sind eigene Ableitungen.
- Settings und New Tab sind seit dem zweiten Pass in der Designsprache umgesetzt; New Tab behält zusätzlich den leeren Favoritenzustand, wenn der Nutzer alle Kacheln entfernt.
