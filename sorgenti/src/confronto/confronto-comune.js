/* Comparatore: modulo comune, identico nei due siti (Materiali e Processi). Nessuna dipendenza.
   Il sito fornisce i dati (assets/confronto-dati.json) e una funzione che disegna una cella.
   Regole: da 2 a 4 schede dello stesso sito; nessun ordinamento per valore, nessun «migliore/peggiore»;
   le differenze si segnalano con testo e simbolo, non solo con il colore. Tutto il DOM è costruito con
   textContent: nessun testo dei dati o dell'indirizzo finisce in innerHTML. */
(function () {
  'use strict';
  var MIN = 2, MAX = 4;

  function el(tag, attr, figli) {
    var e = document.createElement(tag);
    if (attr) Object.keys(attr).forEach(function (k) {
      if (k === 'testo') e.textContent = attr[k];
      else if (k === 'classe') e.className = attr[k];
      else if (attr[k] !== false && attr[k] != null) e.setAttribute(k, attr[k] === true ? '' : attr[k]);
    });
    (figli || []).forEach(function (f) { if (f) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }

  function avvia(opz) {
    var dati = opz.dati, radice = opz.radice;
    var perSlug = {};
    dati.schede.forEach(function (s) { perSlug[s.slug] = s; });
    var scelte = leggiScelte();
    var stato = { comuni: false, nascondiVuote: true, differenze: true };

    // ---- selezione: indirizzo (?schede=a,b) > memoria locale ----
    function valide(arr) {
      var visti = {};
      return arr.filter(function (s) { if (!perSlug[s] || visti[s]) return false; visti[s] = 1; return true; }).slice(0, MAX);
    }
    function leggiScelte() {
      var q = new URLSearchParams(location.search).get('schede');
      if (q) return valide(q.split(','));
      try { return valide(JSON.parse(localStorage.getItem(dati.chiaveMemoria) || '[]')); } catch (e) { return []; }
    }
    function salva() {
      try { localStorage.setItem(dati.chiaveMemoria, JSON.stringify(scelte)); } catch (e) { /* memoria non disponibile */ }
      // gli slug sono solo lettere minuscole, cifre e trattini: la virgola resta leggibile nell'indirizzo
      var u = new URL(location.href);
      u.searchParams.delete('schede');
      var q = u.searchParams.toString();
      if (scelte.length) q = (q ? q + '&' : '') + 'schede=' + scelte.join(',');
      history.replaceState(null, '', u.pathname + (q ? '?' + q : '') + u.hash);
    }

    // ---- interfaccia di selezione per gruppi ----
    var annuncio = el('p', { classe: 'sr-only', 'aria-live': 'polite' });
    var conteggio = el('p', { classe: 'conf-conteggio' });
    var filtro = el('input', { type: 'search', id: 'conf-filtro', autocomplete: 'off', placeholder: dati.testi.segnapostoFiltro });
    var gruppi = el('div', { classe: 'conf-gruppi' });
    var caselle = {};
    dati.gruppi.forEach(function (g) {
      var lista = el('ul', { classe: 'conf-voci' });
      g.voci.forEach(function (slug) {
        var s = perSlug[slug], id = 'conf-' + slug;
        var c = el('input', { type: 'checkbox', id: id, value: slug });
        caselle[slug] = c;
        c.addEventListener('change', function () {
          if (c.checked && scelte.indexOf(slug) < 0) scelte.push(slug);
          if (!c.checked) scelte = scelte.filter(function (x) { return x !== slug; });
          aggiorna(true);
          annuncio.textContent = (c.checked ? 'Aggiunto: ' : 'Tolto: ') + s.nome + '. ' + conteggio.textContent;
        });
        lista.appendChild(el('li', { 'data-cerca': (s.nome + ' ' + (s.sigla || '') + ' ' + (s.altriNomi || '')).toLowerCase() }, [c, el('label', { 'for': id, testo: s.nome + (s.sigla ? ' (' + s.sigla + ')' : '') })]));
      });
      gruppi.appendChild(el('details', { classe: 'conf-gruppo' }, [el('summary', { testo: g.titolo + ' (' + g.voci.length + ')' }), lista]));
    });
    filtro.addEventListener('input', function () {
      var q = filtro.value.trim().toLowerCase();
      gruppi.querySelectorAll('.conf-gruppo').forEach(function (d) {
        var n = 0;
        d.querySelectorAll('li').forEach(function (li) { var ok = !q || li.getAttribute('data-cerca').indexOf(q) >= 0; li.hidden = !ok; if (ok) n++; });
        d.hidden = !n; if (q && n) d.open = true;
      });
    });
    var svuota = el('button', { type: 'button', testo: 'Togli tutte' });
    svuota.addEventListener('click', function () { scelte = []; aggiorna(true); annuncio.textContent = 'Selezione vuota.'; });

    // ---- opzioni della tabella ----
    function opzione(chiave, etichetta) {
      var id = 'conf-opz-' + chiave, c = el('input', { type: 'checkbox', id: id });
      c.checked = stato[chiave];
      c.addEventListener('change', function () { stato[chiave] = c.checked; disegnaTabella(); });
      return el('li', null, [c, el('label', { 'for': id, testo: etichetta })]);
    }
    var opzioni = el('ul', { classe: 'conf-opzioni' }, [
      opzione('nascondiVuote', 'Nascondi le righe senza dati'),
      opzione('comuni', 'Solo le proprietà con dati per tutte le schede'),
      opzione('differenze', 'Evidenzia le righe con valori diversi')]);
    var csv = el('button', { type: 'button', testo: 'Esporta CSV' });
    var stampa = el('button', { type: 'button', testo: 'Stampa (A4)' });
    var copia = el('button', { type: 'button', testo: 'Copia l’indirizzo del confronto' });
    csv.addEventListener('click', esportaCSV);
    stampa.addEventListener('click', function () { window.print(); });
    copia.addEventListener('click', function () {
      var fatto = function () { annuncio.textContent = 'Indirizzo copiato.'; copia.textContent = 'Indirizzo copiato'; setTimeout(function () { copia.textContent = 'Copia l’indirizzo del confronto'; }, 2500); };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(fatto, function () { prompt('Indirizzo del confronto:', location.href); });
      else prompt('Indirizzo del confronto:', location.href);
    });

    var scelta = el('section', { classe: 'conf-scelta', 'aria-labelledby': 'conf-t-scelta' }, [
      el('h2', { id: 'conf-t-scelta', testo: dati.testi.titoloScelta }),
      el('p', { testo: dati.testi.istruzioni }),
      el('label', { 'for': 'conf-filtro', testo: dati.testi.etichettaFiltro }), filtro, gruppi, conteggio, svuota, annuncio]);
    var urlStampa = el('p', { classe: 'conf-url-stampa' });
    var avvisi = el('div', { classe: 'conf-avvisi' });
    var titoloTabella = el('h2', { id: 'conf-t-tabella', tabindex: '-1', testo: 'Tabella di confronto' });
    var regione = el('div', { classe: 'conf-tabella-scorri', tabindex: '0', role: 'region', 'aria-labelledby': 'conf-t-tabella' });
    var risultato = el('section', { classe: 'conf-risultato', 'aria-labelledby': 'conf-t-tabella' }, [
      titoloTabella, urlStampa,
      el('div', { classe: 'conf-azioni' }, [opzioni, el('p', { classe: 'conf-bottoni' }, [csv, ' ', stampa, ' ', copia])]),
      avvisi, regione]);
    radice.appendChild(scelta);
    radice.appendChild(risultato);
    var grafico = opz.grafico ? opz.grafico.crea(radice) : null;

    // ---- tabella ----
    function righeVisibili() {
      return dati.righe.map(function (r) {
        var celle = scelte.map(function (s) { return dati.valori[s][r.id] || { stato: 'non-prevista' }; });
        var conDati = celle.filter(function (c) { return c.celle && c.celle.some(function (x) { return x.classe !== 'nd'; }); }).length;
        var testi = celle.map(function (c) { return c.celle ? c.celle.filter(function (x) { return x.classe !== 'nd'; }).map(function (x) { return x.confronto; }).sort().join(' | ') : ''; });
        var diverse = conDati >= 2 && new Set(testi.filter(Boolean)).size > 1;
        return { r: r, celle: celle, conDati: conDati, diverse: diverse, avvisi: opz.avvisiRiga ? opz.avvisiRiga(r, celle, scelte) : [] };
      }).filter(function (x) {
        if (stato.comuni) return x.conDati === scelte.length;
        if (stato.nascondiVuote) return x.conDati > 0;
        return true;
      });
    }

    function disegnaTabella() {
      regione.textContent = ''; avvisi.textContent = '';
      urlStampa.textContent = 'Indirizzo del confronto: ' + location.href;
      if (scelte.length < MIN) {
        regione.appendChild(el('p', { classe: 'conf-vuoto', testo: dati.testi.selezionaAlmeno }));
        regione.removeAttribute('tabindex');
        csv.disabled = stampa.disabled = copia.disabled = true;
        return;
      }
      regione.setAttribute('tabindex', '0');
      csv.disabled = stampa.disabled = copia.disabled = false;
      avvisi.appendChild(el('p', { classe: 'conf-avvertenza', testo: dati.testi.avvertenza }));
      var righe = righeVisibili();
      var t = el('table', { classe: 'conf-tabella' });
      t.appendChild(el('caption', { classe: 'sr-only', testo: 'Confronto fra ' + scelte.map(function (s) { return perSlug[s].nome; }).join(', ') }));
      var testa = el('tr', null, [el('th', { scope: 'col', testo: dati.testi.intestazioneRighe })]);
      scelte.forEach(function (s) {
        var a = el('a', { href: perSlug[s].url, testo: perSlug[s].nome });
        var togli = el('button', { type: 'button', classe: 'conf-togli', 'aria-label': 'Togli ' + perSlug[s].nome + ' dal confronto', testo: '×' });
        togli.addEventListener('click', function () {
          var i = scelte.indexOf(s);
          scelte = scelte.filter(function (x) { return x !== s; }); aggiorna(true); annuncio.textContent = 'Tolto: ' + perSlug[s].nome + '.';
          // il pulsante non esiste più: il focus va sul «×» che ne ha preso il posto, o sul titolo della tabella
          var resti = regione.querySelectorAll('.conf-togli');
          (resti[Math.min(i, resti.length - 1)] || titoloTabella).focus();
        });
        testa.appendChild(el('th', { scope: 'col' }, [a, perSlug[s].sigla ? el('span', { classe: 'conf-sigla', testo: ' ' + perSlug[s].sigla }) : null, perSlug[s].sottotitolo ? el('span', { classe: 'conf-sottotitolo', testo: perSlug[s].sottotitolo }) : null, togli]));
      });
      t.appendChild(el('thead', null, [testa]));
      var corpo = el('tbody');
      if (!righe.length) corpo.appendChild(el('tr', null, [el('td', { colspan: String(scelte.length + 1), testo: dati.testi.nessunaRiga })]));
      righe.forEach(function (x) {
        var th = el('th', { scope: 'row' }, [x.r.nome]);
        if (x.r.unita) th.appendChild(el('span', { classe: 'conf-unita', testo: x.r.unita }));
        if (stato.differenze && x.diverse) th.appendChild(el('span', { classe: 'conf-diverse', testo: '≠ ' + (dati.testi.diverse || 'valori diversi') }));
        x.avvisi.forEach(function (a) { th.appendChild(el('span', { classe: 'conf-metodo', testo: '⚠ ' + a })); });
        var tr = el('tr', { classe: stato.differenze && x.diverse ? 'conf-riga-diversa' : null }, [th]);
        x.celle.forEach(function (c) { tr.appendChild(el('td', null, [opz.cella(c, x.r)])); });
        corpo.appendChild(tr);
      });
      t.appendChild(corpo);
      regione.appendChild(t);
      regione.appendChild(el('p', { classe: 'conf-nota-righe', testo: righe.length + ' righe mostrate su ' + dati.righe.length + '.' }));
    }

    function aggiorna(salvare) {
      Object.keys(caselle).forEach(function (s) {
        caselle[s].checked = scelte.indexOf(s) >= 0;
        caselle[s].disabled = !caselle[s].checked && scelte.length >= MAX;
      });
      conteggio.textContent = 'Schede scelte: ' + scelte.length + ' di ' + MAX + (scelte.length >= MAX ? ' (massimo raggiunto)' : scelte.length < MIN ? ' (ne servono almeno ' + MIN + ')' : '') + '.';
      if (salvare) salva();
      disegnaTabella();
      if (grafico) grafico.aggiorna(scelte.length >= MIN ? scelte : []);
    }

    // ---- CSV: una riga per valore, con unità, classe e fonte ----
    function esportaCSV() {
      var q = function (v) { v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var righe = [dati.csv.intestazione];
      righeVisibili().forEach(function (x) {
        scelte.forEach(function (s, i) { opz.righeCSV(perSlug[s], x.r, x.celle[i]).forEach(function (r) { righe.push(r); }); });
      });
      righe.push([]);
      righe.push(['Confronto', location.href]);
      righe.push(['Fonti', dati.csv.fonti]);
      var testo = '﻿' + righe.map(function (r) { return r.map(q).join(';'); }).join('\r\n') + '\r\n';
      var a = el('a', { href: URL.createObjectURL(new Blob([testo], { type: 'text/csv;charset=utf-8' })), download: dati.csv.nomeFile.replace('{schede}', scelte.join('_')) });
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      annuncio.textContent = 'File CSV creato.';
    }

    window.addEventListener('beforeprint', function () { urlStampa.textContent = 'Indirizzo del confronto: ' + location.href; });
    aggiorna(false);
    if (scelte.length) salva();
  }

  window.Confronto = { avvia: avvia, el: el };
})();
