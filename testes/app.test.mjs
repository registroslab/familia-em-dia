// Aplicativo novo (app/): contas, conexão com a API e tela Família.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { criarServidor, RAIZ } from './simulador.mjs';
import { criarApi, montarArvore } from '../app/js/dados.js';
import { contarDescendentes, fonte, geracoes, parentesco, parentescoEntre, procurar, repetidos, subir } from '../app/js/calculos.js';
import { telaFamilia } from '../app/js/telas/familia.js';
import { telaAntepassados } from '../app/js/telas/antepassados.js';
import { telaDescendentes } from '../app/js/telas/descendentes.js';
import { telaRevisar } from '../app/js/telas/revisar.js';
import { desenharLeque } from '../app/js/telas/organograma.js';
import { enderecoValido } from '../app/js/telas/conectar.js';

const EDITAR = 'codigo-de-edicao';
const ligar = (s, codigo = EDITAR, falhar = () => false) => criarApi({
  endereco: 'x', codigo,
  buscar: async (_, o) => { const r = s.api(o.body); if (falhar()) throw new TypeError('sem internet'); return { json: async () => r }; }
});
const arvore = async (codigo, s = criarServidor({ dono: false })) => montarArvore(await ligar(s, codigo)('dados'));
/** Inclui parentes na família fictícia: [tipo, id, nome, uniao] */
async function crescer(...novos) {
  const pedir = ligar(criarServidor({ dono: false }));
  let d;
  for (const [tipo, id, nome, uniao] of novos) d = await pedir('adicionarParente', { tipo, id, uniao, nova: { nome } });
  return montarArvore(d);
}

// ===== Parentesco. Bento e Clara são casados e também primos: os pais deles são irmãos =====
test('primos que casaram entre si aparecem com os dois laços', async () => {
  const a = await arvore();
  for (const [x, y] of [['P00002', 'P00003'], ['P00003', 'P00002']]) assert.match(parentesco(a, x, y), /cônjuge e também primo ou prima de 1º grau \(antepassado em comum: Heitor/);
});

test('filha de primos: cada antepassado conta uma vez, pelo caminho mais curto', async () => {
  const a = await arvore(), d = subir(a, 'P00001');
  assert.equal(d.P00008, 3);
  assert.equal(Object.keys(d).length, 9);
  assert.equal(parentesco(a, 'P00001', 'P00008'), 'Heitor é seu antepassado: bisavô ou bisavó');
  assert.equal(parentesco(a, 'P00008', 'P00001'), 'Ana descende de você: bisneto ou bisneta');
  // Joana também é prima da Ana por outro caminho: vale o laço mais próximo
  assert.equal(parentesco(a, 'P00001', 'P00010'), 'Joana é seu irmão ou sua irmã');
  assert.equal(parentesco(a, 'P00001', 'P00006'), 'Fábio é seu antepassado: avô ou avó');
});

test('tios, sobrinhos, primos, cônjuge e quem não é parente', async () => {
  const a = await crescer(['filho', 'P00004', 'Tia Exemplo', 'U00002'], ['filho', 'P00013', 'Primo Exemplo'], ['filho', 'P00014', 'Filho do Primo Exemplo']);
  assert.equal(parentesco(a, 'P00001', 'P00013'), 'Tia é irmão ou irmã de seu pai ou mãe');
  assert.equal(parentesco(a, 'P00013', 'P00001'), 'Ana é seu sobrinho ou sobrinha');
  assert.match(parentesco(a, 'P00001', 'P00014'), /^Primo ou prima de 1º grau \(/);
  assert.match(parentesco(a, 'P00001', 'P00015'), /^Primo ou prima de 1º grau, com 1 geração de diferença/);
  assert.equal(parentesco(a, 'P00004', 'P00005'), 'Elisa é seu cônjuge');
  assert.match(parentesco(a, 'P00001', 'P00011'), /^Sem parentesco/);
  assert.equal(parentesco(a, 'P00001', 'P00001'), '');
  assert.equal(parentesco(a, '', 'P00001'), '');
});

test('parentesco entre duas pessoas quaisquer, com os dois nomes', async () => {
  const a = await crescer(['filho', 'P00004', 'Tia Exemplo', 'U00002'], ['filho', 'P00013', 'Primo Exemplo'], ['filho', 'P00014', 'Filho do Primo Exemplo']);
  const n = i => a.P[i].nome, ver = (de, para) => parentescoEntre(a, de, para);
  assert.equal(ver('P00001', 'P00008'), `${n('P00008')} é bisavô ou bisavó de ${n('P00001')}`);
  assert.equal(ver('P00008', 'P00001'), `${n('P00001')} é bisneto ou bisneta de ${n('P00008')}`);
  assert.ok(ver('P00001', 'P00010').startsWith(`${n('P00010')} é irmão ou irmã de ${n('P00001')} (antepassado em comum: `));
  assert.ok(ver('P00001', 'P00013').startsWith(`Tia Exemplo é tio ou tia de ${n('P00001')}`));
  assert.ok(ver('P00013', 'P00001').startsWith(`${n('P00001')} é sobrinho ou sobrinha de Tia Exemplo`));
  assert.ok(ver('P00001', 'P00014').startsWith(`Primo Exemplo é primo ou prima de 1º grau de ${n('P00001')}`));
  assert.ok(ver('P00001', 'P00015').includes('1º grau, com 1 geração de diferença, de '));
  assert.match(ver('P00002', 'P00003'), /é cônjuge e também primo ou prima de 1º grau de /);
  assert.equal(ver('P00004', 'P00005'), `${n('P00005')} é cônjuge de ${n('P00004')}`);
  assert.match(ver('P00001', 'P00011'), /^Sem parentesco encontrado entre /);
  assert.equal(ver('P00001', 'P00001'), '');
});

// ===== Busca e fonte =====
test('busca ignora acento e a ordem dos nomes', async () => {
  const a = await arvore();
  assert.deepEqual(procurar(a, 'ficticia INES', 9), ['P00009']);
  assert.deepEqual(procurar(a, 'a', 9), []);
  assert.equal(procurar(a, 'exemplo', 2).length, 2);
});

test('fonte separa os dois livros, com os nomes que vêm do servidor', async () => {
  assert.equal(fonte(await arvore(), '10, N55, 12'), 'Livro Azul, p. 10, 12 · Livro Verde, p. 55');
  assert.equal(fonte({ livros: [] }, '10, N55'), 'Livro 1, p. 10 · Livro 2, p. 55');
});

// ===== Conexão =====
test('repetir depois de cair a internet não grava duas vezes', async () => {
  const s = criarServidor({ dono: false });
  let cair = true;
  const pedir = ligar(s, EDITAR, () => cair), novo = { tipo: 'filho', id: 'P00002', uniao: 'U00001', nova: { nome: 'Lia Exemplo' } };
  await assert.rejects(pedir('adicionarParente', novo), /internet/);
  cair = false;
  const lias = d => d.p.filter(x => x[1] === 'Lia Exemplo').length;
  assert.equal(lias(await pedir('adicionarParente', novo)), 1);
  // Confirmado o primeiro, incluir de novo é outro pedido
  assert.equal(lias(await pedir('adicionarParente', novo)), 2);
});

test('mudar o formulário depois da queda vira outro pedido', async () => {
  const s = criarServidor({ dono: false });
  let cair = true;
  const pedir = ligar(s, EDITAR, () => cair);
  await assert.rejects(pedir('salvarPessoa', { id: 'P00001', nome: 'Ana Um' }), /internet/);
  cair = false;
  assert.equal(montarArvore(await pedir('salvarPessoa', { id: 'P00001', nome: 'Ana Dois' })).P.P00001.nome, 'Ana Dois');
});

test('erro da API chega com a mensagem do servidor', async () => {
  await assert.rejects(arvore('errado'), /CODIGO/);
});

// ===== Tela Família =====
test('mostra pais, casamento, filhos e irmãos', async () => {
  const a = await arvore(), h = telaFamilia(a, 'P00002', 'P00001');
  for (const t of ['Davi Exemplo', 'Elisa da Silva Fictícia', 'Casamento em 10/05/1998', 'Clara Modelo Teste', 'Joana Exemplo Modelo']) assert.ok(h.includes(t), t);
  assert.ok(telaFamilia(a, 'P00001', 'P00001').includes('Irmãos'));
});

test('quem só consulta não vê botão de alterar', async () => {
  const a = await arvore('codigo-de-leitura');
  for (const id of a.ordem) assert.doesNotMatch(telaFamilia(a, id, 'P00001'), /data-(add|editar|remover)/);
});

test('texto da planilha não vira código na página', async () => {
  const mau = '<img src=x onerror="alert(1)">\'', s = criarServidor({ dono: false });
  const pessoas = s.abas.Pessoas.v;
  for (const i of [1, 2, 3, 10]) for (const c of [1, 2, 3, 4, 5, 6, 10, 11]) pessoas[i][c] = mau;
  for (const c of [3, 4, 5]) s.abas.Unioes.v[1][c] = mau;
  const a = await arvore(EDITAR, s);
  for (const id of ['P00001', 'P00002']) for (const tela of [telaFamilia, telaAntepassados, telaDescendentes, telaRevisar, desenharLeque]) assert.doesNotMatch(tela(a, id, 'P00001'), /<img/);
});

// ===== Outras telas =====
test('antepassados: quem vem por dois caminhos aparece uma vez, com a conta', async () => {
  const g = geracoes(await arvore(), 'P00001');
  assert.deepEqual(g.map(l => l.length), [2, 4, 2]);
  assert.deepEqual(g[2], [{ id: 'P00008', caminhos: 2 }, { id: 'P00009', caminhos: 2 }]);
});

test('descendentes: filhos de primos contam uma vez só', async () => {
  assert.equal(contarDescendentes(await arvore(), 'P00008'), 6);
});

test('repetidos: mesmo nome sem nada que separe; ano ou pais diferentes separam', async () => {
  const s = criarServidor({ dono: false }), v = s.abas.Pessoas.v;
  v[8][1] = 'Heitor Exemplo Antigo Souza';
  v[12][1] = 'Heitor de Exemplo Antigo Sousa';
  assert.deepEqual(repetidos(await arvore(EDITAR, s)), [['P00008', 'P00012']]);
  assert.match(telaRevisar(await arvore(EDITAR, s)), /data-juntar="P00008\|P00012"/);
  assert.doesNotMatch(telaRevisar(await arvore('codigo-de-leitura', s)), /data-juntar/);
  v[12][3] = '1920';
  assert.deepEqual(repetidos(await arvore(EDITAR, s)), []);
});

test('leque desenha a pessoa e os antepassados', async () => {
  const h = desenharLeque(await arvore(), 'P00001', 'P00001');
  assert.equal(h.match(/data-no=/g).length, 11); // Heitor e Inês aparecem dos dois lados
  assert.doesNotMatch(h, /NaN|undefined/);
});

// ===== Aparelho =====
test('o código só vai para o Apps Script', () => {
  const site = { hostname: 'exemplo.github.io', origin: 'https://exemplo.github.io' };
  assert.ok(enderecoValido('https://script.google.com/macros/s/abc-1_2/exec', site));
  for (const x of ['', 'abc', 'http://script.google.com/macros/s/abc/exec', 'https://script.google.com.exemplo.com/macros/s/abc/exec', 'https://script.google.com@exemplo.com/macros/s/abc/exec', 'https://exemplo.github.io/api', 'http://localhost/api', 'https://script.google.com/macros/s/abc/dev']) assert.ok(!enderecoValido(x, site), x);
});

test('a publicação encontra onde gravar a versão nos dois arquivos', () => {
  for (const f of ['app/js/versao.js', 'app/sw.js']) assert.equal(fs.readFileSync(path.join(RAIZ, f), 'utf8').split("VERSAO = 'local'").length, 2, f);
});

test('todo arquivo do aplicativo está na lista do service worker', () => {
  const pasta = path.join(RAIZ, 'app'), sw = fs.readFileSync(path.join(pasta, 'sw.js'), 'utf8');
  const lista = [...sw.match(/ARQUIVOS = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).sort();
  const reais = fs.readdirSync(pasta, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
    .map(f => path.relative(pasta, path.join(f.parentPath ?? f.path, f.name)).replaceAll('\\', '/')).filter(f => f !== 'sw.js' && !f.startsWith('fontes/licenca-')).map(f => (f === 'index.html' ? './' : f)).sort();
  assert.deepEqual(lista, reais);
});
