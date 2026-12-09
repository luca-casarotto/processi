#!/usr/bin/env node
// verifica-relazioni.js – controlli di integrità delle relazioni materiali–processi.
// Identico nei due repository. Non legge il repository gemello: usa la copia in relazioni/gemello/,
// quindi funziona anche in locale senza l'altro sito e in GitHub Actions.
//
//   node relazioni/verifica-relazioni.js            controlli + riepilogo; esce con codice 1 se ci sono errori
//   node relazioni/verifica-relazioni.js --elenco   stampa anche l'elenco delle coppie con livello e fonti
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const C = require('./relazioni-comuni');

const QUI = __dirname;
const SORG = path.join(QUI, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(QUI, 'config.json'), 'utf8'));
const leggi = f => fs.readFileSync(path.join(QUI, f), 'utf8');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const errori = [], avvisi = [];

const proprie = JSON.parse(leggi('relazioni.json'));
const indiceP = C.INDICI[cfg.sito](SORG, cfg.url);
let gemello = { relazioni: [], esclusioni: [] }, indiceG = [], origine = null;
if (fs.existsSync(path.join(QUI, 'gemello', 'origine.json'))) {
  origine = JSON.parse(leggi('gemello/origine.json'));
  const tRel = leggi('gemello/relazioni.json'), tInd = leggi('gemello/indice.json');
  if (sha(tRel) !== origine.sha256['relazioni.json']) errori.push('gemello/relazioni.json non corrisponde allo sha256 registrato in origine.json (modificato a mano?)');
  if (sha(tInd) !== origine.sha256['indice.json']) errori.push('gemello/indice.json non corrisponde allo sha256 registrato in origine.json (modificato a mano?)');
  if (sha(leggi('relazioni-comuni.js')) !== origine.sha256['relazioni-comuni.js (gemello)'])
    avvisi.push('relazioni-comuni.js differisce dalla copia del gemello all’ultima sincronizzazione');
  gemello = JSON.parse(tRel); indiceG = JSON.parse(tInd).voci;
} else avvisi.push('nessuna copia del gemello in relazioni/gemello/: esegui sincronizza-gemello.js');

if (proprie.sito !== cfg.sito) errori.push(`relazioni.json dichiara il sito «${proprie.sito}», atteso «${cfg.sito}»`);
const slug = { [cfg.sito]: new Set(indiceP.map(x => x.slug)), [cfg.gemello.sito]: new Set(indiceG.map(x => x.slug)) };
const indici = { materiali: slug.materiali, processi: slug.processi };
if (!origine) indici[cfg.gemello.sito] = { has: () => true }; // senza copia non si possono controllare gli slug del gemello
for (const [file, nome] of [[proprie, 'relazioni.json'], ...(origine ? [[gemello, 'gemello/relazioni.json']] : [])]) {
  const r = C.verifica(file, indici, nome); errori.push(...r.errori); avvisi.push(...r.avvisi);
}

// le stesse voci non possono comparire in entrambi i file (ogni sito registra solo le proprie fonti)
const idP = new Set(proprie.relazioni.map(r => r.id));
for (const r of gemello.relazioni || []) if (idP.has(r.id)) errori.push(`voce ${r.id} presente in entrambi i siti`);

// Materiali: coerenza con il campo «Si lavora con…» delle schede in copertura
if (cfg.sito === 'materiali') {
  const cop = (proprie.copertura && proprie.copertura.materiali) || [];
  for (const s of cop) {
    const d = JSON.parse(fs.readFileSync(path.join(SORG, 'dati', s + '.json'), 'utf8'));
    const attese = new Set(d.siLavoraCon.processi.filter(p => p.gemello).map(p => p.gemello));
    const presenti = new Set(proprie.relazioni.filter(r => r.materiale === s && r.fonte.libro === 'lefteri').map(r => r.processo));
    for (const p of attese) if (!presenti.has(p)) errori.push(`${s}: «Si lavora con…» cita ${p}, ma manca in relazioni.json`);
    for (const p of presenti) if (!attese.has(p)) errori.push(`${s}: relazioni.json cita ${p} (Lefteri), ma non è in «Si lavora con…»`);
  }
}

// esclusioni documentate contro relazioni verificate dell'altro sito
const coppie = C.unisci(proprie, gemello);
for (const e of [...(proprie.esclusioni || []), ...(gemello.esclusioni || [])]) {
  const c = coppie.find(x => x.materiale === e.materiale && x.processo === e.processo && x.mostrabile);
  if (c) errori.push(`${e.materiale}--${e.processo}: esclusione documentata (${C.LIBRI[e.fonte.libro]} p. ${e.fonte.pagina}) ma relazione verificata nell’altra fonte: da esaminare`);
}

// riepilogo
const perLivello = {};
for (const c of coppie) perLivello[c.livello] = (perLivello[c.livello] || 0) + 1;
console.log(`Sito: ${cfg.sito}. Voci proprie: ${proprie.relazioni.length}; voci del gemello (copia${origine ? ' del ' + origine.sincronizzato.slice(0, 10) : ' assente'}): ${(gemello.relazioni || []).length}.`);
console.log(`Coppie materiale–processo: ${coppie.length}, di cui mostrabili (almeno una voce verificata): ${coppie.filter(c => c.mostrabile).length}.`);
console.log('Per livello: ' + Object.entries(perLivello).sort((a, b) => C.LIVELLI[a[0]].ordine - C.LIVELLI[b[0]].ordine)
  .map(([l, n]) => `${C.LIVELLI[l].simbolo} ${C.LIVELLI[l].etichetta}: ${n}`).join(' · '));
if (process.argv.includes('--elenco')) for (const c of coppie.sort((a, b) => (a.materiale + a.processo).localeCompare(b.materiale + b.processo)))
  console.log(`  ${C.LIVELLI[c.livello].simbolo} ${c.materiale} – ${c.processo}: ${c.voci.map(v => `${C.LIBRI[v.fonte.libro]} p. ${v.fonte.pagina} [${v.verifica.stato}]`).join('; ')}`);
for (const a of avvisi) console.warn('avviso: ' + a);
if (errori.length) { console.error(`${errori.length} errori:`); errori.forEach(e => console.error('  ' + e)); process.exit(1); }
console.log('Controlli superati: schema, slug, voci doppie, fonti e pagine, stati, coerenza con le schede, esclusioni, integrità della copia del gemello.');
