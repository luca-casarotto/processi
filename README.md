# processi
Processi produttivi per il design

**Sito:** https://luca-casarotto.github.io/processi/

Sito statico in italiano con una scheda per ciascuna delle 73 tecnologie di produzione descritte in R. Thompson, *Manufacturing Processes for Design Professionals* (Thames & Hudson, London 2007), parti 1–4. È pensato per gli studenti del corso di laurea triennale in Design (L-4).

Ogni scheda contiene: titolo e sintesi; una vista 3D interattiva e uno schema 2D animato del ciclo; «Come funziona»; 8 caratteristiche; vincoli di progetto con mini-diagrammi «corretto / da evitare»; varianti; processi correlati; fonte e pagine del libro.

## Com'è organizzato il repository

| Dove | Cosa |
|---|---|
| radice (`index.html`, `*.html`, `assets/`) | il sito pubblicato da GitHub Pages |
| `sorgenti/dati/<slug>.json` | testi e dati di ciascuna tecnologia |
| `sorgenti/src/schemi/<slug>.js` | schema 2D animato e mini-diagrammi |
| `sorgenti/src/scene3d/<slug>.js` | scena della vista 3D |
| `sorgenti/src/` | template, stile, componenti condivisi, runtime 3D, Three.js (`vendor/`, licenza MIT) |
| `sorgenti/build.js` | genera il sito e ne controlla link, SVG, sezioni e campi |
| `sorgenti/catalogo.json` | elenco delle tecnologie e loro pagine nel libro |
| `sorgenti/relazioni/` | relazioni materiali–processi verificate e copia locale dei dati del sito Materiali |
| `sorgenti/src/confronto/` | comparatore (`confronto.html`), modulo comune ai due siti |
| `.github/workflows/controlli.yml` | controlli automatici a ogni push: build e confronto tra sorgenti e sito pubblicato (solo lettura) |

Il sito funziona anche aprendo `index.html` direttamente dal disco, senza server.

## Modificare e ripubblicare

Serve solo Node.js: lo script usa soltanto i moduli `fs` e `path`.

```bash
cd sorgenti
node build.js
```

Il comando crea `sorgenti/sito/`, che git ignora: serve per provare il sito senza toccare quello pubblicato. Per aggiornare il sito pubblicato, la build scrive direttamente nella radice del repository (non serve più copiare a mano):

```bash
node build.js --radice
```

La build segnala, senza cancellarle, eventuali pagine nella radice che non ha prodotto lei.

## Note sui contenuti

- I testi sono una rielaborazione in italiano del libro, non una traduzione letterale. Ogni dato riporta la pagina di origine.
- Quando un valore manca, o l'OCR del libro è illeggibile e la conversione delle unità non lo conferma, la scheda scrive «n.d.».
- Nessuna immagine è tratta dal libro: tutte le illustrazioni sono SVG e scene 3D disegnati da zero.
- Il sito funziona da 375 a 1440 px di larghezza e rispetta `prefers-reduced-motion`.

## Comparatore

`confronto.html` mette a confronto da 2 a 4 processi, solo in tabella: le caratteristiche del libro sono descrizioni con numeri eterogenei dentro le frasi, e trasformarle in grafici vorrebbe dire inventare una scala. La scelta resta nel browser (`localStorage`, chiave `processi-comparison`) e nell'indirizzo della pagina. Nessun dato esce dal browser.

## Accessibilità e prestazioni: che cosa è stato verificato

Verifiche del dicembre 2026, in locale con Chrome headless: axe-core 4.14.1 (regole WCAG 2.0–2.2 A e AA) a 375, 768, 1280 e 1440 px, Lighthouse 13.7.0 (mediana di 5 misure) su un campione di 6 pagine più il comparatore, prove a mano con la tastiera e stampa A4 in PDF. axe non trova violazioni nel campione, ma un test automatico non basta a dichiarare la conformità WCAG: non sono stati fatti test con lettori di schermo, e la vista 3D si usa con mouse o tocco (i suoi pulsanti e lo schema 2D equivalente sono accessibili da tastiera).
