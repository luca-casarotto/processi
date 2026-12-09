/* Comparatore del sito Processi: solo tabella. Le caratteristiche nel libro sono testi descrittivi,
   con numeri eterogenei dentro le frasi: non si traducono in scale («basso/moderato/alto» restano parole)
   e non si disegnano grafici né curve economiche teoriche. Ogni valore porta la pagina del libro. */
(function () {
  'use strict';
  var el = window.Confronto.el;

  function cella(c) {
    var box = el('div', { classe: 'conf-celle' });
    c.celle.forEach(function (x) {
      var d = el('div', { classe: 'conf-valore' });
      if (x.classe === 'nd') d.appendChild(el('span', { classe: 'nd', testo: 'n.d.' }));
      else d.appendChild(document.createTextNode(x.v));
      if (x.pag) { d.appendChild(document.createTextNode(' ')); d.appendChild(el('span', { classe: 'pag', testo: '(p. ' + x.pag + ')' })); }
      if (x.ocr) d.appendChild(el('span', { classe: 'nota-ocr', testo: x.ocr }));
      box.appendChild(d);
    });
    return box;
  }

  function righeCSV(s, r, c) {
    return c.celle.map(function (x) {
      return [s.nome, s.altriNomi, r.nome, x.classe === 'nd' ? 'n.d.' : x.v, x.ocr || '', x.pag ? 'Thompson, 2007, p. ' + x.pag : 'Thompson, 2007, pp. ' + s.pagine];
    });
  }

  fetch('assets/confronto-dati.json').then(function (r) { return r.json(); }).then(function (dati) {
    var radice = document.getElementById('confronto');
    radice.textContent = '';
    window.Confronto.avvia({ dati: dati, radice: radice, cella: cella, righeCSV: righeCSV });
  }).catch(function () {
    document.getElementById('confronto').textContent = 'Non è stato possibile caricare i dati del confronto.';
  });
})();
