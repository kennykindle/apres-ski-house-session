/* Après-Ski House-Session
   Die Werte für den Ticketshop stehen oben in index.html. */
(function () {
  'use strict';

  var html = document.documentElement;
  var alle = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var vorlage = function (id) { return document.getElementById(id).content; };
  var text = function (id) { return vorlage(id).textContent.trim(); };

  var live = html.dataset.tickets === 'live';
  var shop = html.dataset.shop;               // "embed", "link" oder leer
  var ticketLink = text('TICKET_LINK');

  /* ---------- Links ---------- */
  if (text('TICKET_STATUS').toLowerCase() === 'live' && !live) {
    console.warn('TICKET_STATUS ist "live", aber TICKET_EMBED und TICKET_LINK sind leer oder TICKET_LINK beginnt nicht mit https://. Die Seite bleibt auf "bald".');
  }

  if (live) {
    if ('direktlink' in html.dataset) {
      alle('[data-shop-link]').forEach(function (a) { a.href = ticketLink; });
    } else {
      console.warn('TICKET_LINK fehlt: Der Direktlink unter dem Shop wird nicht angezeigt.');
    }
    alle('[data-ticket]').forEach(function (a) {
      if (shop === 'link') { a.href = ticketLink; a.target = '_blank'; a.rel = 'noopener'; }
      else a.href = '#tickets';
    });

    // Preis und Kauflink erst jetzt in die strukturierten Daten
    var daten = document.getElementById('event-daten');
    var event = JSON.parse(daten.textContent);
    event.offers = {
      '@type': 'Offer', price: '50.00', priceCurrency: 'CHF',
      availability: 'https://schema.org/InStock',
      url: 'direktlink' in html.dataset ? ticketLink : 'https://www.guw.li/#tickets'
    };
    daten.textContent = JSON.stringify(event);
  }

  /* ---------- Shop erst nach Klick laden ----------
     Klick auf einen Ticket-Button lädt den Shop gleich mit. Wer die Adresse mit
     #tickets direkt aufruft, sieht zuerst den Button «Ticketshop laden».        */
  var shopGeladen = false;
  var shopLaden = function () {
    if (shopGeladen || !live || shop !== 'embed') return;
    shopGeladen = true;
    var rahmen = document.getElementById('shop-rahmen');
    var inhalt = document.importNode(vorlage('TICKET_EMBED'), true);

    // Skripte des Anbieters einzeln und in ihrer Reihenfolge starten
    var skripte = Array.prototype.map.call(inhalt.querySelectorAll('script'), function (alt) {
      var platz = document.createComment('');
      alt.replaceWith(platz);
      return { alt: alt, platz: platz };
    });
    Array.prototype.forEach.call(inhalt.querySelectorAll('iframe'), function (f) {
      if (!f.title) f.title = 'Ticketshop Après-Ski House-Session';
      f.addEventListener('load', function () { rahmen.classList.remove('laedt'); });
    });
    rahmen.classList.add('geladen');
    if (inhalt.querySelector('iframe')) rahmen.classList.add('laedt');
    rahmen.replaceChildren(inhalt);

    // Ältere Anbieter nutzen document.write. Das würde die Seite leeren.
    document.write = document.writeln = function () {
      rahmen.insertAdjacentHTML('beforeend', Array.prototype.join.call(arguments, ''));
    };

    (function weiter() {
      var s = skripte.shift();
      if (!s) return;
      var neu = document.createElement('script');
      Array.prototype.forEach.call(s.alt.attributes, function (a) { neu.setAttribute(a.name, a.value); });
      neu.text = s.alt.text;
      var warten = neu.src && !s.alt.hasAttribute('async');
      if (warten) neu.onload = neu.onerror = weiter;
      s.platz.replaceWith(neu);
      if (!warten) weiter();
    })();
  };
  document.getElementById('shop-laden').addEventListener('click', function () {
    shopLaden();
    document.getElementById('shop-rahmen').focus({ preventScroll: true });
  });

  /* ---------- Karten-App ----------
     Der Link im HTML öffnet auf iPhone und Mac die App «Karten». Android öffnet mit «geo:»
     die dort eingestellte Karten-App. In-App-Browser wie Instagram kennen «geo:» oft nicht,
     dort führt der Button zu Google Maps. */
  if (/Android/i.test(navigator.userAgent)) {
    var app = document.getElementById('karten-app');
    if (/; wv\)|Instagram|FBA[NV]/.test(navigator.userAgent)) {
      app.href = document.getElementById('google-maps').href;
    } else {
      app.href = 'geo:47.10269,9.62033?q=47.10269,9.62033(Bergrestaurant%20Sareis)';
      app.removeAttribute('target');
      app.querySelector('.sr').remove();
    }
  }

  /* ---------- Detailansichten ----------
     Jede Ansicht hat eine eigene Adresse (#tickets, #lineup, #ablauf, #anfahrt).
     Die Zurück-Taste des Handys schliesst sie wieder.                          */
  html.classList.add('js');
  var seite = document.getElementById('seite');
  var details = document.getElementById('details');
  var leiste = document.getElementById('leiste');
  var offen = null, ausloeser = null;
  var heroVorbei = false, ticketsImBild = false;

  var stand = function () {
    leiste.classList.toggle('sichtbar', offen ? offen.id !== 'tickets' : heroVorbei && !ticketsImBild);
  };
  var ziel = function (hash) {
    var el = hash.length > 1 && document.getElementById(hash.slice(1));
    return el && details.contains(el) ? el : null;
  };
  var zeigen = function () {
    var el = ziel(location.hash);
    var neu = el && el.closest('.detail');
    if (neu !== offen) {
      if (offen) offen.classList.remove('offen');
      details.classList.toggle('offen', !!neu);
      html.classList.toggle('gesperrt', !!neu);
      seite.inert = !!neu;
      if (neu) {
        var titel = neu.querySelector('h2');
        neu.classList.add('offen');
        details.setAttribute('aria-labelledby', titel.id);
        details.scrollTop = 0;
        titel.focus({ preventScroll: true });
      } else if (ausloeser) {
        ausloeser.focus({ preventScroll: true });
        ausloeser = null;
      }
      offen = neu;
      stand();
    }
    if (el && el !== neu) el.scrollIntoView({ block: 'start' });
  };
  var schliessen = function () {
    if (history.state && history.state.detail) history.back();
    else { history.replaceState(null, '', location.pathname + location.search); zeigen(); }
  };

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (a.id === 'zurueck') { e.preventDefault(); schliessen(); return; }
    var hash = a.getAttribute('href');
    if (!ziel(hash)) return;
    e.preventDefault();
    if (offen) history.replaceState(history.state, '', hash);
    else { ausloeser = a; history.pushState({ detail: true }, '', hash); }
    zeigen();
    if (offen && offen.id === 'tickets') shopLaden();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && offen) schliessen(); });
  addEventListener('popstate', zeigen);
  zeigen();

  if (!('IntersectionObserver' in window)) return;

  /* ---------- Ticket-Leiste am Handy ---------- */
  new IntersectionObserver(function (e) {
    var x = e[e.length - 1];
    heroVorbei = !x.isIntersecting && x.boundingClientRect.top < 0; stand();
  }).observe(document.getElementById('zu-tickets'));
  new IntersectionObserver(function (e) {
    ticketsImBild = e[e.length - 1].isIntersecting; stand();
  }, { rootMargin: '0px 0px -25% 0px' }).observe(document.getElementById('box-tickets'));

  /* ---------- Einmaliges Einblenden beim Scrollen ---------- */
  if (!html.classList.contains('bewegt')) return;
  var bloecke = alle('[data-ein]');
  // Kam dieses Skript sehr spät, ist schon alles sichtbar. Dann so lassen.
  if (getComputedStyle(bloecke[0]).opacity > 0) { html.classList.remove('bewegt'); return; }
  html.classList.add('bereit');

  var start = scrollY < 10;                   // sichtbar beim Start: erst nach dem Titel
  var ein = new IntersectionObserver(function (eintraege) {
    eintraege.filter(function (x) { return x.isIntersecting; }).forEach(function (x, i) {
      x.target.style.setProperty('--warten', (start ? 900 : 0) + i * 90 + 'ms');
      x.target.classList.add('da');
      ein.unobserve(x.target);
    });
    start = false;
  }, { rootMargin: '0px 0px -8% 0px' });
  bloecke.forEach(function (el) { ein.observe(el); });
})();
