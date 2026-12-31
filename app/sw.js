// Guarda os arquivos do aplicativo, para ele abrir sem internet. Só o que está nesta lista:
// as respostas da API, que têm os dados da família, nunca passam por aqui.
// A publicação troca 'local' pelo número do commit: é assim que o navegador percebe a versão nova.
const VERSAO = 'local';
const PREFIXO = 'familia-em-dia:', CAIXA = PREFIXO + 'app-' + VERSAO;
const ARQUIVOS = [
  './', 'estilo.css', 'manifest.webmanifest',
  'js/principal.js', 'js/util.js', 'js/dados.js', 'js/aparelho.js', 'js/calculos.js', 'js/atualizacao.js', 'js/formularios.js', 'js/versao.js',
  'js/telas/conectar.js', 'js/telas/familia.js', 'js/telas/organograma.js', 'js/telas/antepassados.js', 'js/telas/descendentes.js', 'js/telas/revisar.js',
  'fontes/figtree.woff2', 'fontes/young-serif.woff2',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-maskable-512.png', 'icones/apple-touch-icon.png'
];
const ENDERECOS = new Set(ARQUIVOS.map(a => new URL(a, self.registration.scope).href));

self.addEventListener('install', e => {
  e.waitUntil(guardarVersao());
});
// A versão nova espera a pessoa tocar em "Atualizar" (ou a próxima abertura do aplicativo)
self.addEventListener('message', e => { if (e.data === 'trocar') self.skipWaiting(); });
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

/** Ou guarda todos os arquivos, ou falha e a versão anterior continua valendo. */
async function guardarVersao() {
  const respostas = await Promise.all(ARQUIVOS.map(async a => {
    const r = await fetch(a + '?v=' + VERSAO, { cache: 'no-store' }); // a versão no endereço evita receber cópia velha
    if (!r.ok) throw new Error(a + ': ' + r.status);
    return new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') } });
  }));
  const caixa = await caches.open(CAIXA);
  await Promise.all(respostas.map((r, i) => caixa.put(ARQUIVOS[i], r)));
  // A versão até 31/12/2026 não sabe pedir a troca: nesse caso, entra sozinha
  if ((await caches.keys()).includes(PREFIXO + 'app-1')) self.skipWaiting();
}

/** Abre a versão guardada, que só muda inteira. Na prévia local, vale sempre o arquivo do disco. */
async function responder(e, endereco) {
  const caixa = await caches.open(CAIXA);
  if (VERSAO === 'local') {
    try { return await fetch(e.request.url, { cache: 'no-cache' }); } catch { return (await caixa.match(endereco)) || Response.error(); }
  }
  return (await caixa.match(endereco)) || fetch(e.request);
}
