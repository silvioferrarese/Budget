

  /* ===== Sicurezza di base ===== */
  if (window.top !== window.self) { document.documentElement.innerHTML = ''; throw new Error('Incorniciata: bloccata'); }

  /* ===== Collegamento al foglio (Apps Script) ===== */
  // L'indirizzo del motore e il codice personale arrivano SOLO dal link di attivazione
  var K_CHIAVE = 'budget_chiave', K_API = 'budget_api', K_DATI = 'budget_dati', K_CODA = 'budget_coda';
  var API_VALIDA = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;

  (function leggiAttivazione() {
    if (!location.hash) return;
    var p = new URLSearchParams(location.hash.slice(1));
    var api = p.get('api'), k = p.get('chiave');
    history.replaceState(null, '', location.pathname + location.search);   // il codice sparisce dalla barra e dalla cronologia
    if (api && k && API_VALIDA.test(api) && /^[a-f0-9]{40}$/.test(k)) {
      localStorage.setItem(K_API, api); localStorage.setItem(K_CHIAVE, k);
      localStorage.removeItem(K_DATI);
    }
  })();
  function chiave() { return localStorage.getItem(K_CHIAVE); }
  function apiUrl() { var a = localStorage.getItem(K_API); return a && API_VALIDA.test(a) ? a : null; }
  function nuovoId() { var c = 'abcdefghijklmnopqrstuvwxyz0123456789', s = ''; var a = new Uint8Array(8); crypto.getRandomValues(a); for (var i = 0; i < 8; i++) s += c[a[i] % c.length]; return s; }

  function chiama(azione, dati) {
    var api = apiUrl(), k = chiave();
    if (!api || !k) return Promise.reject(Object.assign(new Error('App non attivata.'), { server: true }));
    return fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: k, azione: azione, dati: dati || {} }), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
      .catch(function () { throw new Error('Connessione assente o lenta: riprova.'); })
      .then(function (r) { if (!r.ok) throw new Error('Connessione assente o lenta: riprova.'); return r.json(); })
      .then(function (j) {
        if (!j.ok) { var e = new Error(j.errore || 'Errore'); e.server = true; if (/Codice di accesso/.test(e.message)) disattiva(true); throw e; }
        if (j.dati) localStorage.setItem(K_DATI, JSON.stringify(j.dati));
        return j;
      });
  }
  function disattiva(rifiutato) {
    [K_CHIAVE, K_API, K_DATI, K_CODA].forEach(function (k) { localStorage.removeItem(k); });
    if (window.caches) caches.keys().then(function (n) { n.forEach(function (x) { caches.delete(x); }); });
    document.querySelector('nav.basso').hidden = true; vai('attiva'); creaIcone();
    if (rifiutato) toast('Codice non più valido: chiedi un nuovo link di attivazione', false);
  }
  function coda() { try { return JSON.parse(localStorage.getItem(K_CODA) || '[]'); } catch (e) { return []; } }
  function salvaCoda(c) { localStorage.setItem(K_CODA, JSON.stringify(c)); mostraStato(); }
  function mostraStato() {
    var n = coda().length, s = $('stato');
    s.hidden = n === 0 && navigator.onLine;
    $('stato-t').textContent = n > 0 ? (n === 1 ? '1 spesa in attesa di invio' : n + ' spese in attesa di invio') : 'Sei offline';
  }
  var invioInCorso = false;
  function svuotaCoda() {
    var c = coda(); if (!c.length || invioInCorso || !navigator.onLine) { mostraStato(); return; }
    invioInCorso = true;
    chiama('salva', c[0].dati).then(function (r) {
      invioInCorso = false; c.shift(); salvaCoda(c); disegna(r.dati);
      if (c.length) svuotaCoda(); else toast('Spese inviate al foglio', false);
    }).catch(function (e) {
      invioInCorso = false;
      if (e.server) { c.shift(); salvaCoda(c); toast('Spesa non inviata: ' + e.message, false); }
      mostraStato();
    });
  }
  window.addEventListener('online', svuotaCoda);
  window.addEventListener('offline', mostraStato);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

  /* ===== Installazione come app (Android / Chrome) ===== */
  var invitoInstalla = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); invitoInstalla = e; var b = document.getElementById('btn-installa'); if (b) b.hidden = false; });
  window.addEventListener('appinstalled', function () { invitoInstalla = null; var b = document.getElementById('btn-installa'); if (b) b.hidden = true; });
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('btn-installa');
    if (b) b.addEventListener('click', function () { if (!invitoInstalla) return; invitoInstalla.prompt(); invitoInstalla.userChoice.then(function () { invitoInstalla = null; b.hidden = true; }); });
  });
  function festeggia() {
    var f = document.getElementById('fatto'); if (!f) return;
    f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} }
  }

  var D = null, cat = null, catManuale = false, dataSel = null, inModifica = null, ultimoId = null, met = 'ING principale';
  var NOMI_MET = { 'ING principale': 'Bancomat', 'Contanti': 'Contanti', 'Carta di credito': 'Carta di credito' };
  var ICO_MET = { 'ING principale': 'credit-card', 'Contanti': 'banknote', 'Carta di credito': 'calendar-clock' };
  var ICONE = {
    'Spesa': 'shopping-cart', 'Svago e ristoranti': 'utensils', 'Benzina': 'fuel', 'Shopping': 'shopping-bag',
    'Salute + Assicurazione': 'heart-pulse', 'Cani': 'dog', 'Chiara': 'backpack', 'Varie': 'shapes',
    'Casa e manutenzione': 'hammer', 'Palestra / piscina': 'dumbbell', 'Vacanze': 'plane', 'Spese straordinarie': 'alert-triangle',
    'Affitto': 'home', 'Finanziamento': 'landmark', 'Auto': 'car', 'Assicurazione': 'shield-check', 'Contribuzioni': 'hand-heart',
    'Gas': 'flame', 'Luce': 'lightbulb', 'Acqua': 'droplets', 'Immondizie': 'trash-2', 'Legna': 'trees',
    'Internet e abbonamenti': 'wifi', 'Telefono Marty': 'smartphone'
  };
  var TINTE = [['#E6F4F1', '#0F8075'], ['#FFF1E6', '#B4540A'], ['#EAF0FF', '#2F55C4'], ['#FDEBF3', '#B0306A'], ['#EEF7E6', '#3F7A1F'], ['#F2EDFF', '#6A43C2'], ['#FFF7D6', '#8A6A00'], ['#E8F6FB', '#1A7493']];
  var euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
  var euro0 = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function icone() { if (window.creaIcone) creaIcone(); }
  function icona(nome) { var i = el('i'); i.setAttribute('data-lucide', nome); i.setAttribute('aria-hidden', 'true'); return i; }
  var TINTE_SCURE = [['#123630', '#5FD1C1'], ['#3A2614', '#F2A65A'], ['#1B2747', '#8FB0FF'], ['#3A1A2B', '#F08BB8'], ['#1E3318', '#9BD37A'], ['#2A2047', '#B9A2F5'], ['#38300F', '#E8C75A'], ['#14303B', '#7FCDE8']];
  var scuro = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function tinta(nomeCat) { var i = D ? D.categorie.map(function (c) { return c.nome; }).indexOf(nomeCat) : 0; var t = (scuro && scuro.matches) ? TINTE_SCURE : TINTE; return t[(i < 0 ? 0 : i) % t.length]; }
  if (scuro && scuro.addEventListener) scuro.addEventListener('change', function () { if (D) disegna(D); });
  function tondo(nomeCat) { var t = tinta(nomeCat), d = el('span', 'tondo'); d.style.background = t[0]; d.style.color = t[1]; d.appendChild(icona(ICONE[nomeCat] || 'circle')); return d; }
  function iso(d) { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function oggi() { return iso(new Date()); }
  function ieri() { var d = new Date(); d.setDate(d.getDate() - 1); return iso(d); }
  function leggiImporto(t) {
    t = String(t || '').trim().replace(/\s|€/g, '');
    if (t.indexOf(',') > -1) t = t.replace(/\./g, '').replace(',', '.');
    var n = Number(t); return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }
  function carica(on) { $('carica').classList.toggle('on', on); }
  function toast(msg, conUndo) {
    var t = $('toast'); $('toast-t').textContent = msg; $('toast-undo').hidden = !conUndo;
    t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('on'); }, conUndo ? 6000 : 3500);
  }
  function errore(e) { carica(false); $('btn-salva').disabled = false; $('errore').textContent = (e && e.message) || String(e); }

  function vai(v) {
    document.querySelectorAll('.vista').forEach(function (s) { s.classList.remove('attiva'); });
    $('v-' + v).classList.add('attiva');
    document.querySelectorAll('nav.basso button').forEach(function (b) { b.setAttribute('aria-current', b.dataset.v === v ? 'page' : 'false'); });
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('nav.basso button').forEach(function (b) {
    b.addEventListener('click', function () { if (b.dataset.v === 'spesa' && inModifica) nuovo(); vai(b.dataset.v); });
  });

  /* ----- Metodo e data ----- */
  function impostaMetodo(m) { met = m; document.querySelectorAll('.met').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.m === m ? 'true' : 'false'); }); }
  document.querySelectorAll('.met').forEach(function (b) { b.addEventListener('click', function () { impostaMetodo(b.dataset.m); }); });
  function impostaData(v) {
    dataSel = v; $('f-data').value = v;
    $('g-oggi').setAttribute('aria-pressed', v === oggi() ? 'true' : 'false');
    $('g-ieri').setAttribute('aria-pressed', v === ieri() ? 'true' : 'false');
    var altra = v !== oggi() && v !== ieri();
    $('g-altra').classList.toggle('on', altra);
    $('g-altra-t').textContent = altra ? v.split('-').reverse().join('/') : 'Altra data';
  }
  $('g-oggi').addEventListener('click', function () { impostaData(oggi()); });
  $('g-ieri').addEventListener('click', function () { impostaData(ieri()); });
  $('f-data').addEventListener('change', function () { if (this.value) impostaData(this.value); });
  $('g-altra').addEventListener('click', function () { var i = $('f-data'); if (i.showPicker) { try { i.showPicker(); } catch (e) {} } });

  /* ----- Descrizione con categoria suggerita ----- */
  $('f-desc').addEventListener('input', function () {
    if (!D || catManuale) return;
    var t = this.value.trim().toLowerCase(), s = null;
    D.suggerimenti.some(function (x) { if (x.d.toLowerCase() === t) { s = x; return true; } return false; });
    if (s && D.categorie.some(function (c) { return c.nome === s.c; })) {
      cat = s.c; $('suggerita').textContent = 'Categoria suggerita: ' + s.c;
      var altra = D.categorie.some(function (c) { return c.nome === s.c && c.famiglia !== 'Variabile'; });
      if (altra) mostraAltre(true);
      disegnaCategorie();
    } else if ($('suggerita').textContent) { cat = null; $('suggerita').textContent = ''; disegnaCategorie(); }
  });

  /* ----- Categorie ----- */
  function tiles(idCont, elenco) {
    var c = $(idCont); c.innerHTML = '';
    elenco.forEach(function (x) {
      var b = el('button', 'tile'); b.type = 'button';
      b.setAttribute('aria-pressed', cat === x.nome ? 'true' : 'false');
      b.appendChild(tondo(x.nome));
      b.appendChild(el('span', 'n', x.nome));
      if (x.budget > 0) {
        var r = el('span', 'r num' + (x.resta < 0 ? ' over' : ''), x.resta < 0 ? 'oltre ' + euro0.format(-x.resta) : 'restano ' + euro0.format(x.resta));
        b.appendChild(r);
      }
      b.addEventListener('click', function () { cat = x.nome; catManuale = true; $('suggerita').textContent = ''; disegnaCategorie(); });
      c.appendChild(b);
    });
  }
  function disegnaCategorie() {
    if (!D) return;
    tiles('cat-var', D.categorie.filter(function (x) { return x.famiglia === 'Variabile'; }));
    tiles('cat-altre', D.categorie.filter(function (x) { return x.famiglia !== 'Variabile'; }));
    icone();
  }
  function mostraAltre(on) { $('cat-altre').hidden = !on; $('btn-altre-t').textContent = on ? 'Nascondi spese fisse e utenze' : 'Spese fisse e utenze'; }
  $('btn-altre').addEventListener('click', function () { mostraAltre($('cat-altre').hidden); });

  /* ----- Modulo ----- */
  var modo = 'spesa', voceEnt = null, idEnt = null;
  var VOCI_ENT = [['Stipendio', 'landmark'], ['Assegno unico', 'hand-heart'], ['Contributo contanti', 'banknote'], ['Altra entrata', 'plus-circle'], ['13ª / 14ª', 'shield-check']];
  function disegnaVoci() {
    var g = $('voci-ent'); g.innerHTML = '';
    VOCI_ENT.forEach(function (v) {
      var b = el('button', 'tile'); b.type = 'button'; b.setAttribute('aria-pressed', voceEnt === v[0] ? 'true' : 'false');
      var t = el('span', 'tondo'); t.style.background = 'var(--accent-soft)'; t.style.color = 'var(--accent)'; t.appendChild(icona(v[1])); b.appendChild(t);
      b.appendChild(el('span', 'n', v[0]));
      b.addEventListener('click', function () { voceEnt = v[0]; idEnt = null; disegnaVoci(); });
      g.appendChild(b);
    });
    icone();
  }
  function impostaTipo(t) {
    if (inModifica && t === 'entrata') return;
    modo = t;
    document.querySelectorAll('.tp').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.t === t ? 'true' : 'false'); });
    document.querySelectorAll('.solo-spesa').forEach(function (e) { e.hidden = t !== 'spesa'; });
    if (t !== 'spesa') $('cat-altre').hidden = true;
    $('blocco-entrata').hidden = t !== 'entrata';
    $('titolo-spesa').textContent = t === 'entrata' ? 'Nuova entrata' : (inModifica ? 'Modifica spesa' : 'Nuova spesa');
    $('f-desc').placeholder = t === 'entrata' ? 'Nota (facoltativa)' : 'Dove? (es. Emisfero)';
    if (t === 'entrata') disegnaVoci();
  }
  document.querySelectorAll('.tp').forEach(function (b) { b.addEventListener('click', function () { impostaTipo(b.dataset.t); }); });
  $('f-importo').addEventListener('input', function () { idEnt = null; });
  function nuovo() {
    inModifica = null; cat = null; catManuale = false; voceEnt = null; idEnt = null;
    $('titolo-spesa').textContent = 'Nuova spesa';
    $('f-importo').value = ''; $('f-desc').value = ''; $('suggerita').textContent = ''; $('errore').textContent = '';
    $('btn-salva-t').textContent = 'Salva'; $('btn-elimina').hidden = true; $('btn-annulla-mod').hidden = true;
    mostraAltre(false); impostaMetodo('ING principale'); impostaData(oggi()); disegnaCategorie(); impostaTipo(modo);
  }
  function modifica(m) {
    impostaTipo('spesa');
    inModifica = m.id; cat = m.categoria; catManuale = true;
    $('titolo-spesa').textContent = 'Modifica spesa';
    $('f-importo').value = String(m.importo).replace('.', ',');
    $('f-desc').value = m.descrizione; $('suggerita').textContent = ''; $('errore').textContent = '';
    $('btn-salva-t').textContent = 'Salva modifiche'; $('btn-elimina').hidden = false; $('btn-annulla-mod').hidden = false;
    mostraAltre(D.categorie.some(function (c) { return c.nome === m.categoria && c.famiglia !== 'Variabile'; }));
    impostaMetodo(m.metodo); impostaData(m.dataIso); disegnaCategorie(); vai('spesa');
  }
  $('btn-annulla-mod').addEventListener('click', function () { nuovo(); vai('mov'); });

  $('modulo').addEventListener('submit', function (ev) {
    ev.preventDefault();
    if ($('btn-salva').disabled) return;   // evita il doppio invio con due tocchi rapidi
    var imp = leggiImporto($('f-importo').value);
    if (!(imp > 0)) { $('errore').textContent = 'Scrivi l’importo.'; $('f-importo').focus(); return; }
    if (modo === 'entrata') {
      if (!voceEnt) { $('errore').textContent = 'Scegli che entrata è.'; return; }
      if (!navigator.onLine) { $('errore').textContent = 'Per registrare un’entrata serve la connessione.'; return; }
      $('btn-salva').disabled = true; $('errore').textContent = ''; carica(true);
      if (!idEnt) idEnt = nuovoId(); // stesso codice se si riprova dopo un errore: niente doppioni
      chiama('entrata', { id: idEnt, voce: voceEnt, importo: String(imp), data: dataSel, nota: $('f-desc').value })
        .then(function (r) { carica(false); $('btn-salva').disabled = false; disegna(r.dati); modo = 'spesa'; nuovo(); festeggia(); toast(r.messaggio, false); })
        .catch(errore);
      return;
    }
    if (!cat) { $('errore').textContent = 'Scegli una categoria.'; return; }
    var s = { id: inModifica, importo: String(imp), categoria: cat, data: dataSel, metodo: met, descrizione: $('f-desc').value };
    $('btn-salva').disabled = true; $('errore').textContent = '';
    if (inModifica) {
      if (!navigator.onLine) { $('btn-salva').disabled = false; $('errore').textContent = 'Per modificare serve la connessione.'; return; }
      carica(true);
      chiama('modifica', s).then(function (r) { carica(false); $('btn-salva').disabled = false; disegna(r.dati); nuovo(); vai('mov'); toast(r.messaggio, false); }).catch(errore);
    } else {
      s.id = nuovoId();
      var inCoda = function () { var c = coda(); c.push({ dati: s }); salvaCoda(c); $('btn-salva').disabled = false; nuovo(); toast('Salvata sul telefono: la invio appena c’è rete', false); };
      if (!navigator.onLine) { inCoda(); return; }
      carica(true);
      chiama('salva', s).then(function (r) { carica(false); $('btn-salva').disabled = false; ultimoId = r.id; disegna(r.dati); nuovo(); festeggia(); toast(r.messaggio, true); })
        .catch(function (e) { carica(false); if (e.server) errore(e); else inCoda(); });
    }
  });

  $('btn-elimina').addEventListener('click', function () {
    if (!inModifica || !confirm('Eliminare questa spesa?')) return;
    if (!navigator.onLine) { $('errore').textContent = 'Per eliminare serve la connessione.'; return; }
    carica(true);
    chiama('elimina', { id: inModifica }).then(function (r) { carica(false); disegna(r.dati); nuovo(); vai('mov'); toast(r.messaggio, false); }).catch(errore);
  });
  $('toast-undo').addEventListener('click', function () {
    if (!ultimoId) return;
    var id = ultimoId; ultimoId = null; $('toast').classList.remove('on'); carica(true);
    chiama('elimina', { id: id }).then(function (r) { carica(false); disegna(r.dati); toast('Spesa annullata', false); }).catch(errore);
  });

  /* ----- Riassunto e movimenti ----- */
  function vuoto(a, b) { var v = el('div', 'vuoto'); v.appendChild(el('strong', null, a)); v.appendChild(el('span', null, b)); return v; }
  function disegna(d) {
    D = d;
    $('mese').textContent = d.mese; $('chi').textContent = 'Ciao ' + d.chi; $('chi-spesa').textContent = 'Ciao ' + d.chi;
    var t = d.totale, ent = d.entrate, disp = (d.disponibile === null || d.disponibile === undefined) ? null : d.disponibile;
    if (disp !== null && ent) {
      $('hero-et').textContent = 'Puoi ancora spendere';
      $('resta').textContent = euro0.format(disp);
      $('hero').classList.toggle('sforato', disp < 0);
      var q = ent.previste > 0 ? Math.min(1, Math.max(0, disp / ent.previste)) : 0;
      $('anello-v').style.strokeDashoffset = String(326.73 * (1 - q));
      $('spesi').textContent = 'Entrate arrivate ' + euro0.format(ent.arrivate) + ' su ' + euro0.format(ent.previste);
    } else {
      $('hero-et').textContent = 'Ti restano';
      $('resta').textContent = euro0.format(t.resta);
      $('hero').classList.toggle('sforato', t.resta < 0);
      var quota = t.budget > 0 ? Math.min(1, Math.max(0, t.resta / t.budget)) : 0;
      $('anello-v').style.strokeDashoffset = String(326.73 * (1 - quota));
      $('spesi').textContent = 'Spesi ' + euro0.format(t.speso) + ' su ' + euro0.format(t.budget);
    }
    var le = $('lista-ent'); le.innerHTML = '';
    $('sez-entrate').hidden = !ent;
    if (ent) {
      ent.righe.forEach(function (x) {
        if (!(x.importo > 0) && /^registrate/.test(x.origine)) return;
        var r = el('div', 'ent'), sx = el('div', 'tx');
        sx.appendChild(el('div', 'd1', x.voce));
        var stima = /^stima/.test(x.origine), att = /ATTENZIONE/.test(x.origine);
        sx.appendChild(el('div', 'd2' + (stima ? ' stima' : '') + (att ? ' att' : ''), stima ? 'stima, non ancora arrivato' : x.origine));
        r.appendChild(sx); r.appendChild(el('div', 'im num' + (stima ? ' stima' : ''), euro.format(x.importo)));
        le.appendChild(r);
      });
      (ent.registrate || []).forEach(function (x) {
        var r = el('div', 'ent reg'), sx = el('div', 'tx');
        sx.appendChild(el('div', 'd1', x.voce + ' · ' + euro.format(x.importo)));
        sx.appendChild(el('div', 'd2', 'registrata il ' + x.data + ' da ' + x.chi));
        var b = el('button', 'x'); b.type = 'button'; b.setAttribute('aria-label', 'Elimina entrata'); b.appendChild(icona('trash-2'));
        b.addEventListener('click', function () {
          if (!confirm('Eliminare questa entrata?')) return;
          if (!navigator.onLine) { toast('Per eliminare serve la connessione', false); return; }
          carica(true);
          chiama('eliminaEntrata', { id: x.id }).then(function (rr) { carica(false); disegna(rr.dati); toast(rr.messaggio, false); }).catch(function (e) { carica(false); toast(e.message, false); });
        });
        r.appendChild(sx); r.appendChild(b); le.appendChild(r);
      });
    }
    $('giorni').textContent = d.giorniAllaFine === 0 ? 'ultimo giorno' : 'mancano ' + d.giorniAllaFine + ' giorni';
    $('impegno').hidden = !(t.impegnato > 0);
    $('impegno-t').textContent = 'Con la carta di credito hai già impegnato ' + euro.format(t.impegnato) + ' sul mese prossimo.';

    var tr = d.tentativiRifiutati || 0;
    $('sicurezza').hidden = tr === 0;
    $('sicurezza-t').textContent = tr + (tr === 1 ? ' tentativo di accesso rifiutato' : ' tentativi di accesso rifiutati') + ' negli ultimi 7 giorni. Se non sei stato tu, revoca i codici.';

    var dl = $('lista-sugg'); dl.innerHTML = '';
    d.suggerimenti.forEach(function (x) { var o = el('option'); o.value = x.d; dl.appendChild(o); });

    var n = d.daFare.length, av = $('avviso'), ld = $('lista-df');
    av.className = 'avviso' + (n === 0 ? ' ok' : '');
    $('avviso-t').textContent = n === 0 ? 'Tutto a posto: niente da controllare' : (n === 1 ? '1 cosa da controllare' : n + ' cose da controllare');
    var ic = $('avviso-ic'); ic.innerHTML = ''; var ni = icona(n === 0 ? 'check-circle' : 'alert-circle'); ni.setAttribute('class', 'ico'); ic.appendChild(ni);
    av.setAttribute('aria-expanded', 'false'); ld.hidden = true;
    av.onclick = n === 0 ? null : function () { ld.hidden = !ld.hidden; av.setAttribute('aria-expanded', ld.hidden ? 'false' : 'true'); };
    var badge = $('badge'); badge.textContent = n; badge.style.display = n > 0 ? 'flex' : 'none';
    var lc0 = $('controlli'); lc0.innerHTML = '';
    var ctr = d.controlli || [];
    if (ctr.length) {
      lc0.appendChild(el('div', 'titolo-sez', ctr.length === 1 ? '1 spesa da controllare' : ctr.length + ' spese da controllare'));
      ctr.forEach(function (x) {
        var c = el('div', 'ctrl' + (x.stato === 'no' ? ' no' : ''));
        c.appendChild(el('div', 't', x.nota));
        var mv = null; d.movimenti.some(function (m) { if (m.id === x.id) { mv = m; return true; } return false; });
        if (mv) {
          var bt = el('button', 'corr'); bt.type = 'button'; bt.appendChild(icona('pencil')); bt.appendChild(el('span', null, 'Correggi'));
          bt.addEventListener('click', function () { modifica(mv); });
          c.appendChild(bt);
        }
        lc0.appendChild(c);
      });
    }
    ld.innerHTML = '';
    d.daFare.forEach(function (x) {
      var c = el('div', 'df'); c.appendChild(el('div', 'p', x.problema));
      var info = [x.descrizione, x.importo, x.data].filter(function (s) { return s; }).join(' · ');
      if (info) c.appendChild(el('div', 'info num', info));
      c.appendChild(el('div', 'az', x.azione)); ld.appendChild(c);
    });

    var lc = $('lista-cat'); lc.innerHTML = '';
    function rigaCat(nome, budget, speso, fissa) {
      var resta = budget - speso;
      var r = el('div', 'cat'), corpo = el('div', 'corpo'), riga = el('div', 'riga');
      var col = resta < 0 ? 'var(--over)' : (budget > 0 && speso / budget > 0.8 ? 'var(--warn)' : 'var(--accent)');
      riga.appendChild(el('span', 'nome', nome));
      var v = el('span', 'val num', resta < 0 ? '\u2212 ' + euro.format(-resta) : euro.format(resta)); v.style.color = col; riga.appendChild(v);
      corpo.appendChild(riga);
      var det = budget <= 0 ? 'non prevista: spesi ' + euro.format(speso)
        : (resta < 0 ? 'oltre il previsto di ' + euro.format(budget)
        : (fissa && speso === 0 ? 'prevista ' + euro.format(budget) + ' \u00b7 già tolta da “Puoi ancora spendere”'
        : 'restano su ' + euro.format(budget) + ' \u00b7 spesi ' + euro.format(speso)));
      corpo.appendChild(el('div', 'det num', det));
      var bar = el('div', 'bar'), f = el('div'); f.style.width = (budget > 0 ? Math.min(100, speso / budget * 100) : 100) + '%'; f.style.background = col; bar.appendChild(f); corpo.appendChild(bar);
      r.appendChild(tondo(nome)); r.appendChild(corpo); lc.appendChild(r);
    }
    [['Variabile', 'Spese variabili'], ['Fissa', 'Spese fisse'], ['Utenze', 'Utenze']].forEach(function (gr) {
      var el2 = d.categorie.filter(function (c) { return c.famiglia === gr[0] && (c.budget > 0 || c.speso > 0); });
      if (!el2.length) return;
      var b = 0, s = 0; el2.forEach(function (c) { b += c.budget; s += c.speso; });
      var tit = el('div', 'sotto-sez num', gr[1] + ' \u00b7 restano ' + euro0.format(b - s));
      if (b - s < 0) tit.classList.add('over');
      lc.appendChild(tit);
      el2.forEach(function (c) { rigaCat(c.nome, c.budget, c.speso, gr[0] !== 'Variabile'); });
    });
    if (d.daCategorizzare > 0) { lc.appendChild(el('div', 'sotto-sez', 'Da sistemare')); rigaCat('Da categorizzare', 0, d.daCategorizzare); }

    var lm = $('lista-mov'); lm.innerHTML = '';
    if (d.movimenti.length === 0) lm.appendChild(vuoto('Nessuna spesa', 'Le spese che registri compaiono qui.'));
    var g = '', sch = null;
    d.movimenti.forEach(function (m) {
      if (m.data !== g) { g = m.data; lm.appendChild(el('div', 'giorno', m.data)); sch = el('div', 'scheda'); lm.appendChild(sch); }
      var b = el('button', 'mov'); b.type = 'button';
      var tx = el('div', 'tx');
      tx.appendChild(el('div', 'd1', m.descrizione || m.categoria));
      var d2 = el('div', 'd2'); if (m.stato && m.stato !== 'cash') { var pt = el('i', 'dot ' + m.stato); pt.setAttribute('aria-label', { ok: 'confermata', dub: 'dubbia', no: 'non trovata', attesa: 'in attesa estratto' }[m.stato] || ''); d2.appendChild(pt); } d2.appendChild(icona(ICO_MET[m.metodo] || 'wallet'));
      d2.appendChild(el('span', null, (m.descrizione ? m.categoria + ' · ' : '') + (NOMI_MET[m.metodo] || m.metodo) + ' · ' + m.chi));
      tx.appendChild(d2);
      var im = el('div', 'im num', euro.format(m.importo));
      if (m.metodo === 'Carta di credito') im.appendChild(el('span', 'tag', 'mese dopo'));
      b.appendChild(tondo(m.categoria)); b.appendChild(tx); b.appendChild(im);
      b.addEventListener('click', function () { modifica(m); });
      sch.appendChild(b);
    });
    disegnaCategorie();
  }

  /* ----- Caricamento dati con errore ben visibile ----- */
  function caricaDati() {
    $('errore-carico').hidden = true;
    if (!D) carica(true);
    chiama('dati').then(function (r) { carica(false); disegna(r.dati); svuotaCoda(); })
      .catch(function (e) {
        carica(false); mostraStato();
        if (!chiave()) return;
        $('errore-carico-t').textContent = (D ? 'Dati non aggiornati: ' : 'Non riesco a leggere il foglio: ') + e.message;
        $('errore-carico').hidden = false;
      });
  }
  $('btn-riprova').addEventListener('click', caricaDati);

  /* ----- Avvio ----- */
  $('btn-disattiva').addEventListener('click', function () {
    if (confirm('Disattivare l’app su questo telefono? Per riattivarla servirà di nuovo il link di attivazione.')) disattiva(false);
  });
  icone(); impostaMetodo('ING principale'); impostaData(oggi());
  var vistaIniziale = new URLSearchParams(location.search).get('vista');
  if (vistaIniziale === 'riass' || vistaIniziale === 'mov') vai(vistaIniziale);
  if (!chiave() || !apiUrl()) {
    document.querySelector('nav.basso').hidden = true; vai('attiva'); icone();
  } else {
    try { var cache = JSON.parse(localStorage.getItem(K_DATI) || 'null'); if (cache) disegna(cache); } catch (e) {}
    mostraStato();
    if (navigator.onLine) {
      caricaDati();
    }
    setTimeout(function () { $('f-importo').focus(); }, 300);
  }
