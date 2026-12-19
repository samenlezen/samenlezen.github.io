/* Samen lezen · sw.js · versie 8.5 · 20 december 2026
   Bewaart de pagina op de telefoon. Daardoor opent de site meteen (ook zonder internet).
   Op de achtergrond haalt hij de nieuwste versie op; die zie je de volgende keer.
   Alleen de pagina zelf; gegevens van de server (script.google.com) gaan hier NIET door.
   Noodknop: zet in dit bestand NOOD = true en push; dan ruimt hij zichzelf op. */
var NOOD = false;
var C = 'samen-lezen-pagina-v1';
var PAGE = new URL('./', self.location).href;

self.addEventListener('install', function (e) {
  self.skipWaiting();
  if (NOOD) return;
  e.waitUntil(caches.open(C).then(function (c) {
    return fetch(PAGE, { cache: 'no-cache' }).then(function (res) { if (res.ok) return c.put(PAGE, res); });
  }).catch(function () { /* lukt het niet, dan de volgende keer */ }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil((NOOD
    ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })
        .then(function () { return self.registration.unregister(); })
    : caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('samen-lezen-pagina-') === 0 && k !== C; }).map(function (k) { return caches.delete(k); })); })
  ).then(function () { return self.clients.claim(); }));
});

function isPage(u) {
  return u.origin === self.location.origin && (u.href.split(/[?#]/)[0] === PAGE || u.href.split(/[?#]/)[0] === PAGE + 'index.html');
}

// Vertel de pagina dat er een nieuwe versie is. De pagina kan nog aan het laden zijn: dan even wachten.
function tell(id, n) {
  return self.clients.matchAll({ type: 'window' }).then(function (cs) {
    var mine = cs.filter(function (cl) { return cl.id === id; });
    if (mine.length || n >= 30) { (mine.length ? mine : cs).forEach(function (cl) { cl.postMessage({ nieuw: 1 }); }); return; }
    return new Promise(function (ok) { setTimeout(ok, 300); }).then(function () { return tell(id, n + 1); });
  });
}

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (NOOD || r.method !== 'GET') return;
  var u = new URL(r.url);
  if (!isPage(u)) return;
  e.respondWith(caches.open(C).then(function (c) {
    return c.match(PAGE).then(function (hit) {
      var old = hit ? hit.clone() : null;   // kopie vooraf: 'hit' gaat zo naar de pagina
      var net = fetch(PAGE, { cache: 'no-cache' }).then(function (res) {
        if (!res || !res.ok || res.type !== 'basic') return res;
        var copy = res.clone();
        var done = Promise.all([old ? old.text() : Promise.resolve(null), res.clone().text()]).then(function (t) {
          return c.put(PAGE, copy).then(function () {
            if (t[0] !== null && t[0] !== t[1]) return tell(e.resultingClientId || e.clientId, 0);
          });
        });
        e.waitUntil(done.catch(function () { /* niets */ }));
        return res;
      });
      if (hit) { e.waitUntil(net.catch(function () { /* offline: niets */ })); return hit; }
      return net.catch(function () { return Response.error(); });
    });
  }));
});
