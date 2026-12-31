import test from 'node:test';
import assert from 'node:assert/strict';
import { criarServidor } from './simulador.mjs';

const ler = s => JSON.parse(s);
const pessoa = (d, id) => d.p.find(x => x[0] === id);

test('sem código, ninguém além do dono vê a árvore', () => {
  const s = criarServidor({ dono: false });
  assert.throws(() => s.chamar('obterDados', ''), /CODIGO/);
  assert.throws(() => s.chamar('obterDados', 'errado'), /CODIGO/);
});

test('sem códigos cadastrados, um código vazio não abre a árvore', () => {
  const s = criarServidor({ dono: false, props: { CODIGO_LEITURA: '', CODIGO_EDICAO: '' } });
  assert.throws(() => s.chamar('obterDados', ''), /CODIGO/);
});

test('código de leitura consulta, mas não altera', () => {
  const s = criarServidor({ dono: false });
  assert.equal(ler(s.chamar('obterDados', 'codigo-de-leitura')).edita, false);
  assert.throws(() => s.chamar('salvarPessoa', 'codigo-de-leitura', { id: 'P00001', nome: 'X' }), /consultar/);
});

test('código de edição altera', () => {
  const s = criarServidor({ dono: false });
  const d = ler(s.chamar('salvarPessoa', 'codigo-de-edicao', { id: 'P00001', nome: 'Ana Editada', nasc: '01/02/2000' }));
  assert.equal(pessoa(d, 'P00001')[1], 'Ana Editada');
});

test('datas só como dd/mm/aaaa ou aaaa', () => {
  const s = criarServidor();
  assert.throws(() => s.chamar('salvarPessoa', '', { id: 'P00001', nome: 'Ana', nasc: '2000-01-01' }), /data/);
});

test('filho novo entra na união escolhida, com id seguinte', () => {
  const s = criarServidor();
  const d = ler(s.chamar('adicionarParente', '', { tipo: 'filho', id: 'P00002', uniao: 'U00001', nova: { nome: 'Lia Exemplo' } }));
  assert.equal(pessoa(d, 'P00013')[7], 'U00001');
});

test('ninguém vira ancestral de si mesmo', () => {
  const s = criarServidor();
  assert.throws(() => s.chamar('adicionarParente', '', { tipo: 'pais', id: 'P00008', existente: 'P00001' }), /ancestral/);
});

test('pessoas do livro e pessoas com filhos não são removidas', () => {
  const s = criarServidor();
  assert.throws(() => s.chamar('removerPessoa', '', 'P00004'), /livro/);
  assert.throws(() => s.chamar('removerPessoa', '', 'P00002'), /filhos/);
  assert.equal(pessoa(ler(s.chamar('removerPessoa', '', 'P00011')), 'P00011'), undefined);
});

test('juntar repetidos mantém o primeiro e soma as páginas', () => {
  const s = criarServidor();
  const d = ler(s.chamar('mesclarPessoas', '', 'P00008', 'P00012'));
  assert.equal(pessoa(d, 'P00012'), undefined);
  assert.equal(pessoa(d, 'P00008')[10], '10, 55');
});

test('leitura de fotos: só o dono ou um gatilho de verdade', () => {
  const s = criarServidor({ dono: false, gatilhos: [{ id: '111', funcao: 'importarFotos' }, { id: '222', funcao: 'outra' }] });
  [undefined, {}, { triggerUid: 'inventado' }, { triggerUid: true }, { triggerUid: ['111'] }, { triggerUid: '222' }]
    .forEach(e => assert.throws(() => s.chamar('importarFotos', e), /só para o dono/));
  // Passou pela conferência: para adiante, porque a família fictícia não tem pasta de fotos
  assert.throws(() => s.chamar('importarFotos', { triggerUid: '111' }), /PASTA_FOTOS_ID/);
  assert.throws(() => criarServidor().chamar('importarFotos'), /PASTA_FOTOS_ID/);
});

test('cópia semanal: guarda as 8 últimas, não mexe em outro arquivo e não repete o gatilho', () => {
  const s = criarServidor();
  s.chamar('ativarCopiaSemanal');
  s.chamar('ativarCopiaSemanal');
  assert.deepEqual(s.gatilhos.map(g => g.funcao), ['copiarPlanilhaSemanal']);
  for (let i = 0; i < 9; i++) s.chamar('copiarPlanilhaSemanal');
  const copias = Object.values(s.arquivos).filter(a => a.pasta);
  assert.deepEqual(copias.map(c => c.lixo), [true, true, true, ...Array(8).fill(false)]);
  assert.equal(s.arquivos.planilha.lixo, false);
  Object.values(s.arquivos).find(a => a.ehPasta).lixo = true; // pasta apagada: cria outra
  s.chamar('copiarPlanilhaSemanal');
  assert.equal(Object.values(s.arquivos).filter(a => a.ehPasta).length, 2);
  assert.equal(JSON.parse(s.props.COPIAS_IDS).length, 8);
});

test('cópia semanal: só o dono ou o gatilho de verdade', () => {
  const s = criarServidor({ dono: false, gatilhos: [{ id: '111', funcao: 'copiarPlanilhaSemanal' }] });
  for (const f of ['ativarCopiaSemanal', 'desativarCopiaSemanal', 'copiarPlanilhaSemanal']) assert.throws(() => s.chamar(f, { triggerUid: 'inventado' }), /só para o dono/);
  assert.throws(() => s.chamar('copiarPlanilhaSemanal'), /só para o dono/);
  assert.equal(Object.keys(s.arquivos).length, 1);
  s.chamar('copiarPlanilhaSemanal', { triggerUid: '111' });
  assert.equal(Object.values(s.arquivos).filter(a => a.pasta).length, 1);
  assert.equal(s.api({ acao: 'copiarPlanilhaSemanal', codigo: 'codigo-de-edicao' }).ok, false);
});
