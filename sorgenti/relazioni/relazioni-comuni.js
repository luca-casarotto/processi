// relazioni-comuni.js – modulo condiviso per copia: deve restare IDENTICO in
//   materiali-design/sorgenti/relazioni/relazioni-comuni.js
//   processi-design/sorgenti/relazioni/relazioni-comuni.js
// (lo script di sincronizzazione confronta le due copie e segnala se divergono).
// Nessuna dipendenza: solo Node.
'use strict';

const VERSIONE_SCHEMA = 1;

// Livelli di compatibilità. Il testo e il simbolo vanno sempre mostrati insieme al colore.
const LIVELLI = {
  'tipica': { etichetta: 'Tipica', simbolo: '●', ordine: 1,
    regola: 'la fonte la indica come uso prevalente («soprattutto», «i più comuni», «i più usati», «processo principale») oppure due fonti indipendenti la riportano' },
  'in-certe-condizioni': { etichetta: 'In certe condizioni', simbolo: '◐', ordine: 2,
    regola: 'la fonte pone una condizione: un grado o una lega, una variante del processo, un trattamento preliminare, un abbinamento obbligato' },
  'specialistica': { etichetta: 'Specialistica', simbolo: '◇', ordine: 3,
    regola: 'la fonte la limita a usi speciali, tecniche speciali o la dice in sviluppo' },
  'da-assegnare': { etichetta: 'Documentata, livello da assegnare', simbolo: '○', ordine: 4,
    regola: 'la fonte la riporta senza qualificarla: il livello lo assegna l’autore' },
  'non-verificata': { etichetta: 'Non verificata', simbolo: '?', ordine: 5,
    regola: 'relazione proposta e non ancora approvata: non va presentata come accertata' }
};

// Qualifica che la singola fonte dà alla relazione (è un fatto testuale, non un giudizio).
const QUALIFICHE = ['nessuna', 'prevalente', 'condizionata', 'speciale'];

// Ruolo del materiale nel processo.
const RUOLI = {
  'pezzo': 'materiale del pezzo lavorato',
  'substrato': 'materiale di base che riceve un rivestimento o una finitura',
  'deposito': 'materiale depositato come rivestimento',
  'componente': 'materiale di una parte del prodotto finito (anima, rivestimento tessile…)'
};

const STATI = ['verificata', 'proposta', 'dubbia'];
const LIBRI = { lefteri: 'Lefteri 2014', delcurto: 'Del Curto et al. 2015', thompson: 'Thompson 2007' };

const chiave = r => `${r.materiale}--${r.processo}`;

// Livello di una coppia a partire dalle sole voci verificate delle due fonti.
// livelloManuale (scelto dall'autore) prevale; le condizioni prevalgono sulla prevalenza.
function livelloDi(voci) {
  const manuale = voci.find(v => v.livelloManuale);
  if (manuale) return manuale.livelloManuale;
  const ver = voci.filter(v => v.verifica && v.verifica.stato === 'verificata');
  if (!ver.length) return 'non-verificata';
  const q = new Set(ver.map(v => v.qualifica));
  if (q.has('speciale')) return 'specialistica';
  if (q.has('condizionata')) return 'in-certe-condizioni';
  const libri = new Set(ver.map(v => v.fonte.libro));
  if (q.has('prevalente') || libri.size >= 2) return 'tipica';
  return 'da-assegnare';
}

// Unisce le relazioni proprie e quelle della copia locale del sito gemello.
// Restituisce una voce per coppia materiale–processo, con tutte le fonti.
function unisci(...elenchi) {
  const coppie = new Map();
  for (const el of elenchi) for (const r of (el && el.relazioni) || []) {
    const k = chiave(r);
    if (!coppie.has(k)) coppie.set(k, { materiale: r.materiale, processo: r.processo, voci: [] });
    coppie.get(k).voci.push(r);
  }
  for (const c of coppie.values()) {
    c.livello = livelloDi(c.voci);
    c.ruoli = [...new Set(c.voci.map(v => v.ruolo))];
    c.condizioni = c.voci.filter(v => v.condizioni).map(v => ({ testo: v.condizioni, fonte: v.fonte }));
    c.mostrabile = c.voci.some(v => v.verifica.stato === 'verificata');
  }
  return [...coppie.values()];
}

// Controlli di integrità. indici = { materiali: Set(slug), processi: Set(slug) }.
// Restituisce { errori: [], avvisi: [] }.
function verifica(file, indici, nome) {
  const errori = [], avvisi = [];
  const dove = (i, r) => `${nome} relazioni[${i}] ${r && r.materiale}--${r && r.processo}`;
  if (!file || file.schema !== VERSIONE_SCHEMA) errori.push(`${nome}: versione dello schema diversa da ${VERSIONE_SCHEMA}`);
  const viste = new Set();
  (file.relazioni || []).forEach((r, i) => {
    const d = dove(i, r);
    if (!indici.materiali.has(r.materiale)) errori.push(`${d}: materiale inesistente`);
    if (!indici.processi.has(r.processo)) errori.push(`${d}: processo inesistente`);
    if (r.id !== chiave(r) + '--' + (r.fonte && r.fonte.libro)) errori.push(`${d}: id atteso ${chiave(r)}--${r.fonte && r.fonte.libro}`);
    if (viste.has(r.id)) errori.push(`${d}: voce doppia`);
    viste.add(r.id);
    if (!RUOLI[r.ruolo]) errori.push(`${d}: ruolo non valido «${r.ruolo}»`);
    if (!QUALIFICHE.includes(r.qualifica)) errori.push(`${d}: qualifica non valida «${r.qualifica}»`);
    if (r.qualifica === 'condizionata' && !r.condizioni) errori.push(`${d}: qualifica condizionata senza condizioni`);
    if (!r.fonte || !LIBRI[r.fonte.libro] || !r.fonte.pagina) errori.push(`${d}: fonte o pagina mancante`);
    if (!r.fonte || !r.fonte.testo) errori.push(`${d}: manca il testo della fonte`);
    if (!r.verifica || !STATI.includes(r.verifica.stato)) errori.push(`${d}: stato di verifica non valido`);
    if (r.livelloManuale && !LIVELLI[r.livelloManuale]) errori.push(`${d}: livello manuale non valido`);
    if (r.verifica && r.verifica.stato !== 'verificata' && r.livelloManuale) avvisi.push(`${d}: livello manuale su voce non verificata`);
  });
  for (const [i, e] of (file.esclusioni || []).entries()) {
    if (!indici.materiali.has(e.materiale) || !indici.processi.has(e.processo)) errori.push(`${nome} esclusioni[${i}]: slug inesistente`);
    if (!e.fonte || !e.fonte.pagina || !e.fonte.testo) errori.push(`${nome} esclusioni[${i}]: fonte mancante`);
    if ((file.relazioni || []).some(r => r.materiale === e.materiale && r.processo === e.processo && r.verifica.stato === 'verificata'))
      errori.push(`${nome} esclusioni[${i}]: ${e.materiale}--${e.processo} è anche una relazione verificata`);
  }
  return { errori, avvisi };
}

// ---- indici dei due siti, letti dai rispettivi sorgenti (radice = cartella sorgenti/) ----
const fs = require('fs');
const path = require('path');
const leggiJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));

function indiceMateriali(radice, url) {
  const man = leggiJSON(path.join(radice, 'dati', 'manifest.json'));
  return man.filter(p => p.tipo === 'scheda').map(p => {
    const d = leggiJSON(path.join(radice, 'dati', p.slug + '.json'));
    return { slug: p.slug, nome: d.nome, sigla: d.sigla || '', nomeOriginale: d.nomeOriginale || p.originale || '',
      sottocategoria: p.sottocategoria, sezione: (man.find(x => x.slug === p.sottocategoria) || {}).sezione || '',
      url: url + p.slug + '.html' };
  });
}

function indiceProcessi(radice, url) {
  return leggiJSON(path.join(radice, 'catalogo.json')).map(c => ({
    slug: c.slug, nome: c.titolo, nomeOriginale: c.titoloOriginale, parte: c.parte, categoria: c.categoria,
    n: c.n, url: url + c.slug + '.html' }));
}

const INDICI = { materiali: indiceMateriali, processi: indiceProcessi };

module.exports = { VERSIONE_SCHEMA, INDICI, LIVELLI, QUALIFICHE, RUOLI, STATI, LIBRI, chiave, livelloDi, unisci, verifica };
