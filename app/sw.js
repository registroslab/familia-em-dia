// Guarda os arquivos do aplicativo, para ele abrir sem internet. Só o que está nesta lista:
// as respostas da API, que têm os dados da família, nunca passam por aqui.
const PREFIXO = 'familia-em-dia:', CAIXA = PREFIXO + 'app-1', ESPERA_MS = 4000;
const ARQUIVOS = [
  './', 'estilo.css', 'manifest.webmanifest',
  'js/principal.js', 'js/util.js', 'js/dados.js', 'js/aparelho.js', 'js/calculos.js', 'js/formularios.js', 'js/versao.js',
  'js/telas/conectar.js', 'js/telas/familia.js', 'js/telas/organograma.js', 'js/telas/antepassados.js', 'js/telas/descendentes.js', 'js/telas/revisar.js',
  'fontes/figtree.woff2', 'fontes/young-serif.woff2',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-maskable-512.png', 'icones/apple-touch-icon.png'
];
const ENDERECOS = new Set(ARQUIVOS.map(a => new URL(a, self.registration.scope).href));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CAIXA).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// O endereço é dividido com os outros aplicativos: só apaga o que é deste
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith(PREFIXO) && n !== CAIXA).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  url.search = '';
  url.hash = '';
  if (e.request.method === 'GET' && ENDERECOS.has(url.href)) e.respondWith(responder(e, url.href));
});

/** Com internet, sempre a versão nova. Sem ela, ou se demorar, a guardada. */
async function responder(e, endereco) {
  const caixa = await caches.open(CAIXA);
  const rede = fetch(e.request.url, { cache: 'no-cache' }).then(async r => {
    if (!r.ok) throw new Error('resposta ' + r.status);
    await caixa.put(endereco, r.clone());
    return r;
  });
  e.waitUntil(rede.catch(() => { }));
  const demora = new Promise((_, falha) => setTimeout(falha, ESPERA_MS));
  try {
    return await Promise.race([rede, demora]);
  } catch {
    return (await caixa.match(endereco)) || rede;
  }
}
