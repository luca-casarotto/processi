// Sezione «Compatibilità» delle schede: identica nei due repository (cambia solo config.json).
// Legge solo i file di questo repository: relazioni.json (voci proprie) e gemello/ (copia versionata
// delle voci e dell'indice dell'altro sito). Non legge mai l'altro repository durante la build.
// Regole:
//  - si mostrano solo le coppie con almeno una voce «verificata»; il livello viene da livelloDi();
//  - delle voci si mostrano solo quelle verificate (fonte, pagina, ruolo, condizioni);
//  - il livello è sempre scritto per esteso, il simbolo è solo un aiuto visivo (aria-hidden);
//  - l'assenza di una coppia non significa incompatibilità: lo dice il testo della sezione.
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('./relazioni-comuni');

const DIR = __dirname;
const leggi = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ORDINE = ['tipica', 'in-certe-condizioni', 'specialistica', 'da-assegnare'];
const ETICHETTA_RUOLO = { pezzo: '', substrato: 'come superficie trattata', deposito: 'come materiale depositato', componente: 'come componente' };

function carica() {
  const config = leggi('config.json');
  const proprie = leggi('relazioni.json');
  const gem = fs.existsSync(path.join(DIR, 'gemello', 'relazioni.json')) ? leggi('gemello/relazioni.json') : { relazioni: [] };
  const indiceGemello = fs.existsSync(path.join(DIR, 'gemello', 'indice.json')) ? new Map(leggi('gemello/indice.json').voci.map(v => [v.slug, v])) : new Map();
  return { config, coppie: C.unisci(proprie, gem), indiceGemello };
}

// Coppie mostrabili per una scheda di questo sito, ordinate per livello e nome.
function coppieDi(stato, slug) {
  const lato = stato.config.sito === 'materiali' ? 'materiale' : 'processo';
  const altro = lato === 'materiale' ? 'processo' : 'materiale';
  return stato.coppie
    .filter(c => c[lato] === slug && c.mostrabile && c.livello !== 'non-verificata')
    .map(c => ({ c, slugAltro: c[altro], voce: stato.indiceGemello.get(c[altro]) }))
    .sort((a, b) => ORDINE.indexOf(a.c.livello) - ORDINE.indexOf(b.c.livello) || String(a.voce && a.voce.nome).localeCompare(String(b.voce && b.voce.nome), 'it'));
}

function fonteBreve(f) { return `${C.LIBRI[f.libro]}, ${/[-–,]/.test(String(f.pagina)) ? 'pp.' : 'p.'} ${String(f.pagina).replace(/-/g, '–')}`; }

// Restituisce { html, numero, errori }.
function sezione(stato, slug, { numero, idSezione = 'compatibilita', idTitolo = 't-compat' }) {
  const errori = [];
  const materiali = stato.config.sito === 'materiali';
  const titolo = materiali ? 'Processi produttivi compatibili' : 'Materiali compatibili';
  const elenco = coppieDi(stato, slug);
  const righe = elenco.map(({ c, slugAltro, voce }) => {
    if (!voce) { errori.push(`compatibilità: «${slugAltro}» non è nell'indice del sito gemello (relazioni/gemello/indice.json)`); return ''; }
    const L = C.LIVELLI[c.livello];
    const verificate = c.voci.filter(v => v.verifica.stato === 'verificata');
    if (!verificate.length) errori.push(`compatibilità: ${c.materiale}--${c.processo} senza voci verificate`);
    const ruoli = [...new Set(verificate.map(v => ETICHETTA_RUOLO[v.ruolo]).filter(Boolean))];
    const cond = verificate.filter(v => v.condizioni).map(v => esc(v.condizioni));
    const fonti = verificate.map(v => `${esc(fonteBreve(v.fonte))}: «${esc(v.fonte.testo)}»`);
    return `<li class="compat-voce" data-livello="${c.livello}">
<span class="compat-livello"><span class="compat-simbolo" aria-hidden="true">${L.simbolo}</span> ${esc(L.etichetta)}</span>
<a class="compat-nome" href="${esc(voce.url)}">${esc(voce.nome)}${voce.sigla ? ` <span class="compat-sigla">${esc(voce.sigla)}</span>` : ''}</a>${ruoli.length ? ` <span class="compat-ruolo">${ruoli.join('; ')}</span>` : ''}
${cond.length ? `<span class="compat-condizioni">Condizioni: ${cond.join('; ')}</span>` : ''}
<span class="compat-fonti">${fonti.join(' · ')}</span>
</li>`;
  });
  const sitoAltro = materiali ? 'Processi produttivi per il design' : 'Materiali per il design';
  const nota = `<p class="compat-nota">Sono elencate solo le relazioni documentate nelle fonti e già verificate; il livello è dato dalla fonte o assegnato dall’autore. L’assenza di ${materiali ? 'un processo' : 'un materiale'} da questo elenco non significa che sia incompatibile: può non essere citato dalle fonti o essere ancora in verifica. I collegamenti portano al sito «${sitoAltro}».</p>`;
  const corpo = elenco.length
    ? `${nota}\n<ul class="compat-elenco">${righe.join('\n')}</ul>`
    : `<p class="compat-nota">Per questa scheda non ci sono ancora relazioni verificate con ${materiali ? 'i processi' : 'i materiali'}: quelle citate dalle fonti sono in corso di verifica. L’assenza di relazioni non significa incompatibilità.</p>`;
  const html = `<section class="sezione" id="${idSezione}" aria-labelledby="${idTitolo}"><h2 id="${idTitolo}"><span class="num">${numero}</span>${materiali ? ' ' : ''}${titolo}</h2>
${corpo}
</section>`;
  return { html, numero: elenco.length, errori };
}

// Controllo sull'HTML generato: nessuna coppia non verificata deve comparire nella sezione.
function controllaHtml(stato, slug, html) {
  const m = html.match(/<section class="sezione" id="compatibilita"[\s\S]*?<\/section>/);
  if (!m) return [];
  const ammessi = new Set(coppieDi(stato, slug).map(x => x.voce && x.voce.url));
  return [...m[0].matchAll(/href="([^"]+)"/g)].map(x => x[1]).filter(u => !ammessi.has(u)).map(u => `compatibilità: collegamento non ammesso ${u}`);
}

module.exports = { carica, coppieDi, sezione, controllaHtml };
