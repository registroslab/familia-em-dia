// Prévia local da página atual, com a família fictícia. Uso: npm run previa
// Nada aqui toca na planilha de verdade: o que você alterar some ao reiniciar.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { criarServidor, PASTA_GAS } from '../testes/simulador.mjs';

const PORTA = Number(process.env.PORTA || 8123);
const servidor = criarServidor();
const PERMITIDAS = ['obterDados', 'definirEu', 'salvarPessoa', 'adicionarParente', 'mesclarPessoas', 'removerPessoa'];
const arquivo = n => fs.readFileSync(path.join(PASTA_GAS, n + '.html'), 'utf8');
const ponte = `<script>
window.google = { script: { get run() {
  let ok = () => { }, no = () => { };
  const p = new Proxy({}, { get: (_, k) => k === 'withSuccessHandler' ? f => (ok = f, p) : k === 'withFailureHandler' ? f => (no = f, p)
    : (...args) => { fetch('/rpc', { method: 'POST', body: JSON.stringify({ fn: k, args }) }).then(r => r.json()).then(r => r.erro ? no(new Error(r.erro)) : ok(r.valor)); } });
  return p;
} } };
</script>`;

function pagina() {
  return arquivo('Index')
    .replace('<base target="_top">', '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Prévia local</title>')
    .replace(/<\?!= include\('(\w+)'\); \?>/g, (_, n) => (n === 'JavaScript' ? ponte : '') + arquivo(n));
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/rpc') {
    let corpo = '';
    req.on('data', d => { corpo += d; }).on('end', () => {
      let r;
      try {
        const { fn, args } = JSON.parse(corpo);
        if (!PERMITIDAS.includes(fn)) throw new Error('Função não permitida: ' + fn);
        r = { valor: servidor.chamar(fn, ...args) };
      } catch (e) { r = { erro: e.message }; }
      res.setHeader('content-type', 'application/json; charset=utf-8').end(JSON.stringify(r));
    });
    return;
  }
  if (req.url !== '/') { res.statusCode = 404; res.end(); return; }
  res.setHeader('content-type', 'text/html; charset=utf-8').end(pagina());
}).listen(PORTA, '127.0.0.1', () => console.log('Prévia em http://127.0.0.1:' + PORTA));
