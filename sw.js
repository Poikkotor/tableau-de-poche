// Garde l'application dans le téléphone : elle s'ouvre sans réseau. Le tableau, lui, n'est jamais ici.
const VERSION = "tableau-549bf6e290a3", FICHIERS = ["./", "demarrage.js", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png", "index.html", "manifeste.webmanifest", "page.js", "polices/NotoSans-Bold.woff2", "polices/NotoSans-Regular.woff2", "polices/NotoSansMono-CondensedSemiBold.woff2", "polices/Poppins-Regular.woff2", "polices/Poppins-SemiBold.woff2", "style.css"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(v => Promise.all(v.filter(n => n.startsWith("tableau-") && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
