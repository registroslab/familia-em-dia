// Prévia local do aplicativo novo (app/), com a família fictícia. Uso: npm run previa:app
// A API daqui é o Código.gs rodando no simulador: o que você alterar some ao reiniciar.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { criarServidor, RAIZ } from '../testes/simulador.mjs';

const PORTA = Number(process.env.PORTA || 8124);
const PASTA_APP = path.join(RAIZ, 'app');
const servidor = criarServidor({ dono: false });
const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
// Na primeira visita, já entra com o código de edição. /?leitura entra como quem só consulta e
// /?edicao volta a alterar. Depois de "Sair", aparece a primeira tela do aplicativo.
const LIGAR = `const p = new URLSearchParams(location.search), forcar = p.has('leitura') || p.has('edicao');
if (forcar || !localStorage.getItem('previa-app')) {
  const dados = { api: location.origin + '/api', codigo: p.has('leitura') ? 'codigo-de-leitura' : 'codigo-de-edicao', eu: 'P00001' };
  for (const k in dados) localStorage.setItem('familia-em-dia:' + k, dados[k]);
  localStorage.setItem('previa-app', 'sim');
  if (forcar) history.replaceState(null, '', '/');
}`;

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://local');
  if (req.method === 'POST' && url.pathname === '/api') {
    let corpo = '';
    req.setEncoding('utf8');
    req.on('data', d => { corpo += d; }).on('end', () => {
      res.setHeader('content-type', 'application/json; charset=utf-8').end(JSON.stringify(servidor.api(corpo)));
    });
    return;
  }
  if (url.pathname === '/previa.js') { res.setHeader('content-type', 'text/javascript; charset=utf-8').end(LIGAR); return; }
  const arquivo = path.join(PASTA_APP, url.pathname === '/' ? 'index.html' : url.pathname);
  const tipo = TIPOS[path.extname(arquivo)];
  if (!tipo || !arquivo.startsWith(PASTA_APP + path.sep) || !fs.existsSync(arquivo)) { res.statusCode = 404; res.end(); return; }
  let conteudo = fs.readFileSync(arquivo);
  if (url.pathname === '/') conteudo = String(conteudo).replace('<script type="module"', '<script src="previa.js"></script>$&');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('content-type', tipo + (/^(image\/png|font)/.test(tipo) ? '' : '; charset=utf-8')).end(conteudo);
}).listen(PORTA, '127.0.0.1', () => console.log(`Aplicativo em http://127.0.0.1:${PORTA}\nPara testar a primeira tela: endereço http://127.0.0.1:${PORTA}/api, código codigo-de-edicao ou codigo-de-leitura`));
