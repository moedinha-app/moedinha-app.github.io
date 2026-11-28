// Moedinha: guarda os arquivos do app para abrir rápido e funcionar sem internet.
// Ao mudar qualquer arquivo do app, aumente a versão abaixo para os celulares baixarem a nova.
const VERSAO = "moedinha-v3";
const ARQUIVOS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Página: tenta a rede primeiro (pega atualizações), cai para a cópia guardada sem internet.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => { const copia = res.clone(); caches.open(VERSAO).then((c) => c.put("./index.html", copia)); return res; })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Fontes do Google, bibliotecas do Firebase e arquivos do app: usa a cópia guardada e atualiza em segundo plano.
  // (Login e banco de dados do Firebase passam direto, sem cache.)
  const ehFonte = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  const ehLib = url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
  if (url.origin === self.location.origin || ehFonte || ehLib) {
    e.respondWith(
      caches.open(VERSAO).then((c) =>
        c.match(req).then((guardado) => {
          const rede = fetch(req)
            .then((res) => { if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone()); return res; })
            .catch(() => guardado);
          return guardado || rede;
        })
      )
    );
  }
});
