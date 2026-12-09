/* Pulsante «Aggiungi al confronto» nelle schede: identico nei due siti. Legge e scrive la stessa memoria
   locale del comparatore (chiave nel data-attributo), al massimo 4 schede. Il blocco è visibile fin dal primo
   disegno (nessuno spostamento della pagina); senza JavaScript lo nasconde una regola in <noscript>. */
(function () {
  'use strict';
  var MAX = 4;
  var box = document.querySelector('[data-confronta]');
  if (!box) return;
  var slug = box.getAttribute('data-confronta'), chiave = box.getAttribute('data-chiave');
  var nome = box.getAttribute('data-nome');
  var btn = box.querySelector('button'), stato = box.querySelector('.conf-pulsante-stato'), apri = box.querySelector('a');
  var valido = /^[a-z0-9-]+$/;

  function leggi() {
    try {
      var v = JSON.parse(localStorage.getItem(chiave) || '[]');
      return Array.isArray(v) ? v.filter(function (s, i) { return typeof s === 'string' && valido.test(s) && v.indexOf(s) === i; }).slice(0, MAX) : [];
    } catch (e) { return []; }
  }
  function scrivi(v) { try { localStorage.setItem(chiave, JSON.stringify(v)); return true; } catch (e) { return false; } }

  function aggiorna(annuncia) {
    var v = leggi(), dentro = v.indexOf(slug) >= 0;
    btn.setAttribute('aria-pressed', dentro ? 'true' : 'false');
    btn.textContent = dentro ? 'Nel confronto (togli)' : 'Aggiungi al confronto';
    var pieno = !dentro && v.length >= MAX;
    btn.disabled = pieno;
    stato.textContent = pieno ? 'Il confronto ha già ' + MAX + ' schede: togline una per aggiungere questa.'
      : v.length ? 'Schede nel confronto: ' + v.length + ' di ' + MAX + (v.length < 2 ? ' (ne servono almeno 2).' : '.') : '';
    apri.hidden = !v.length;
    apri.href = 'confronto.html' + (v.length ? '?schede=' + v.join(',') : '');
    if (annuncia) stato.setAttribute('aria-live', 'polite');
  }

  btn.addEventListener('click', function () {
    var v = leggi(), i = v.indexOf(slug);
    if (i >= 0) v.splice(i, 1); else if (v.length < MAX) v.push(slug);
    if (!scrivi(v)) { stato.textContent = 'Questo browser non permette di salvare la scelta.'; return; }
    aggiorna(true);
    stato.textContent = (i >= 0 ? 'Tolto: ' : 'Aggiunto: ') + nome + '. ' + stato.textContent;
  });
  // un'altra scheda aperta in un'altra finestra può cambiare la scelta
  window.addEventListener('storage', function (e) { if (e.key === chiave) aggiorna(false); });
  aggiorna(false);
})();
