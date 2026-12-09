#!/usr/bin/env node
// sincronizza-gemello.js – aggiorna la copia locale dei dati del sito gemello.
// Identico nei due repository; il sito e il percorso del gemello sono in config.json.
//
//   node relazioni/sincronizza-gemello.js                 mostra che cosa cambierebbe (non scrive)
//   node relazioni/sincronizza-gemello.js --scrivi        aggiorna relazioni/gemello/
//   node relazioni/sincronizza-gemello.js --da <cartella> legge i sorgenti del gemello da un'altra cartella
//   node relazioni/sincronizza-gemello.js --anche-non-salvati  accetta modifiche non ancora salvate nel gemello (solo per prove)
//
// Legge il repository gemello SOLO IN LETTURA. Prima di scrivere controlla l'integrità
// (slug esistenti, schema, voci doppie, fonti); se trova errori si ferma senza scrivere.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const C = require('./relazioni-comuni');

const QUI = __dirname;
const cfg = JSON.parse(fs.readFileSync(path.join(QUI, 'config.json'), 'utf8'));
const iDa = process.argv.indexOf('--da');
const SORG_G = path.resolve(QUI, iDa > 0 ? process.argv[iDa + 1] : cfg.gemello.percorsoSorgenti);
const scrivi = process.argv.includes('--scrivi');
const DEST = path.join(QUI, 'gemello');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const esci = msg => { console.error('ERRORE: ' + msg); process.exit(1); };

if (!fs.existsSync(path.join(SORG_G, 'relazioni', 'relazioni.json'))) esci(`non trovo ${path.join(SORG_G, 'relazioni', 'relazioni.json')}`);

// commit del gemello, letto da .git senza eseguire comandi
function commitDi(repo) {
  try {
    const head = fs.readFileSync(path.join(repo, '.git', 'HEAD'), 'utf8').trim();
    if (!head.startsWith('ref:')) return { ramo: '(staccato)', commit: head };
    const ref = head.slice(5).trim();
    const f = path.join(repo, '.git', ref);
    if (fs.existsSync(f)) return { ramo: ref.replace('refs/heads/', ''), commit: fs.readFileSync(f, 'utf8').trim() };
    const packed = fs.readFileSync(path.join(repo, '.git', 'packed-refs'), 'utf8').split('\n').find(l => l.endsWith(' ' + ref));
    return { ramo: ref.replace('refs/heads/', ''), commit: packed ? packed.split(' ')[0] : 'sconosciuto' };
  } catch (e) { return { ramo: 'sconosciuto', commit: 'sconosciuto' }; }
}

// la copia deve corrispondere a un commit del gemello: niente modifiche non salvate nei file letti
// (salvo --anche-non-salvati, per le prove). Se git non è disponibile, solo un avviso.
try {
  const { execFileSync } = require('child_process');
  const sporchi = execFileSync('git', ['-C', path.resolve(SORG_G, '..'), 'status', '--porcelain', '--',
    'sorgenti/relazioni/relazioni.json', 'sorgenti/relazioni/relazioni-comuni.js', 'sorgenti/catalogo.json', 'sorgenti/dati'], { encoding: 'utf8' }).trim();
  if (sporchi && !process.argv.includes('--anche-non-salvati'))
    esci(`il repository gemello ha modifiche non salvate nei file da copiare:\n${sporchi}\nFai prima il commit nel gemello (oppure usa --anche-non-salvati per una prova).`);
} catch (e) { if (e.status === undefined) console.warn('avviso: git non disponibile, non posso controllare le modifiche non salvate del gemello'); else throw e; }

const testoRel = fs.readFileSync(path.join(SORG_G, 'relazioni', 'relazioni.json'), 'utf8');
const relG = JSON.parse(testoRel);
if (relG.sito !== cfg.gemello.sito) esci(`il file letto è del sito «${relG.sito}», atteso «${cfg.gemello.sito}»`);
const indiceG = C.INDICI[cfg.gemello.sito](SORG_G, cfg.gemello.url);
const indiceP = C.INDICI[cfg.sito](path.join(QUI, '..'), cfg.url);
const testoIndice = JSON.stringify({ sito: cfg.gemello.sito, voci: indiceG }, null, 1) + '\n';
const testoModuloG = fs.readFileSync(path.join(SORG_G, 'relazioni', 'relazioni-comuni.js'), 'utf8');
const testoModuloP = fs.readFileSync(path.join(QUI, 'relazioni-comuni.js'), 'utf8');

// controlli prima di scrivere
const slug = { [cfg.sito]: new Set(indiceP.map(x => x.slug)), [cfg.gemello.sito]: new Set(indiceG.map(x => x.slug)) };
const r = C.verifica(relG, { materiali: slug.materiali, processi: slug.processi }, `${cfg.gemello.sito}/relazioni.json`);
for (const a of r.avvisi) console.warn('avviso: ' + a);
if (r.errori.length) { r.errori.forEach(e => console.error('  ' + e)); esci(`${r.errori.length} errori nei dati del gemello: non scrivo nulla`); }
const avvisoModulo = sha(testoModuloG) !== sha(testoModuloP);
if (avvisoModulo) console.warn('avviso: relazioni-comuni.js è diverso nei due repository: allinea le due copie');

const g = path.resolve(SORG_G, '..');
const origine = {
  nota: 'Copia locale dei dati del sito gemello, scritta da sincronizza-gemello.js. Non modificare a mano: il gemello è la fonte autorevole.',
  sito: cfg.gemello.sito, url: cfg.gemello.url, sincronizzato: new Date().toISOString(),
  repository: commitDi(g),
  sha256: { 'relazioni.json': sha(testoRel), 'indice.json': sha(testoIndice), 'relazioni-comuni.js (gemello)': sha(testoModuloG) },
  conteggi: { voci: indiceG.length, relazioni: (relG.relazioni || []).length, esclusioni: (relG.esclusioni || []).length }
};

// differenze rispetto alla copia attuale
const vecchio = f => { try { return fs.readFileSync(path.join(DEST, f), 'utf8'); } catch (e) { return null; } };
const cambia = [['relazioni.json', testoRel], ['indice.json', testoIndice]].filter(([f, t]) => vecchio(f) !== t).map(([f]) => f);
console.log(`Gemello: ${cfg.gemello.sito} (${origine.repository.ramo} @ ${origine.repository.commit.slice(0, 7)}), ${indiceG.length} schede, ${origine.conteggi.relazioni} relazioni.`);
console.log(cambia.length ? `Da aggiornare: ${cambia.join(', ')}` : 'La copia locale è già aggiornata.');
if (!scrivi) { console.log('Prova a vuoto: aggiungi --scrivi per aggiornare relazioni/gemello/.'); process.exit(0); }
fs.mkdirSync(DEST, { recursive: true });
fs.writeFileSync(path.join(DEST, 'relazioni.json'), testoRel);
fs.writeFileSync(path.join(DEST, 'indice.json'), testoIndice);
fs.writeFileSync(path.join(DEST, 'origine.json'), JSON.stringify(origine, null, 1) + '\n');
console.log('Scritto in ' + path.relative(path.join(QUI, '..'), DEST) + '/. Ora esegui: node relazioni/verifica-relazioni.js');
