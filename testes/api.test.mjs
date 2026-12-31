import test from 'node:test';
import assert from 'node:assert/strict';
import { criarServidor } from './simulador.mjs';

const LER = 'codigo-de-leitura', EDITAR = 'codigo-de-edicao';
const pessoa = (r, id) => r.valor.p.find(x => x[0] === id);
const historico = s => (s.abas.Historico ? s.abas.Historico.v.slice(1) : []);
const falha = (r, erro) => { assert.equal(r.ok, false); assert.match(r.erro, erro); assert.equal(r.valor, undefined); };

// ===== Acesso =====
test('API: sem código certo não sai nada, nem para o dono', () => {
  for (const dono of [true, false]) for (const acao of ['versao', 'dados', 'salvarPessoa', 'adicionarParente', 'mesclarPessoas', 'removerPessoa']) {
    const s = criarServidor({ dono });
    for (const codigo of [undefined, '', null, 'errado', {}, []]) falha(s.api({ acao, codigo, dados: { id: 'P00011' } }), /CODIGO/);
    assert.deepEqual(s.gravou, []);
  }
});

test('API: código de leitura consulta e não altera', () => {
  const s = criarServidor({ dono: false });
  const r = s.api({ acao: 'dados', codigo: LER });
  assert.equal(r.valor.p.length, 12);
  assert.equal(r.valor.edita, false);
  assert.equal(r.valor.eu, '');
  for (const acao of ['salvarPessoa', 'adicionarParente', 'mesclarPessoas', 'removerPessoa']) falha(s.api({ acao, codigo: LER, dados: { id: 'P00011' } }), /consultar/);
  assert.deepEqual(s.gravou, []);
});

test('API: só as ações da lista existem', () => {
  const s = criarServidor();
  for (const acao of [undefined, '', 'gerarCodigos', 'importarFotos', 'definirEu', 'constructor', 'toString', '__proto__', ['dados', 'x']]) falha(s.api({ acao, codigo: EDITAR }), /desconhecida/);
});

test('API: pedido malformado ou grande demais é recusado', () => {
  const s = criarServidor();
  for (const p of ['', 'isto não é json', 'null', '1', JSON.stringify({ acao: 'dados', codigo: EDITAR, dados: { x: 'a'.repeat(30000) } })]) falha(s.api(p), /inválido/);
  assert.equal(JSON.parse(s.chamar('doPost').texto).ok, false);
});

test('códigos errados demais bloqueiam até o certo, na API e na página', () => {
  const s = criarServidor({ dono: false });
  for (let i = 0; i < 20; i++) falha(s.api({ acao: 'versao', codigo: 'chute' + i }), /CODIGO/);
  falha(s.api({ acao: 'versao', codigo: 'chute' }), /BLOQUEADO/);
  falha(s.api({ acao: 'dados', codigo: LER }), /BLOQUEADO/);
  assert.throws(() => s.chamar('obterDados', LER), /BLOQUEADO/);
});

test('abrir sem código não conta como tentativa', () => {
  const s = criarServidor({ dono: false });
  for (let i = 0; i < 50; i++) s.api({ acao: 'versao', codigo: '' });
  assert.equal(s.api({ acao: 'versao', codigo: LER }).ok, true);
});

test('depois da API, a página volta a reconhecer o dono', () => {
  const s = criarServidor();
  s.api({ acao: 'dados', codigo: 'errado' });
  assert.equal(JSON.parse(s.chamar('obterDados', '')).dono, true);
});

test('gerarCodigos: só o dono, códigos fortes e fora do log', () => {
  assert.throws(() => criarServidor({ dono: false }).chamar('gerarCodigos'), /só para o dono/);
  const s = criarServidor();
  s.chamar('gerarCodigos');
  const { CODIGO_LEITURA: a, CODIGO_EDICAO: b } = s.props;
  for (const c of [a, b]) { assert.match(c, /^([a-z2-9]{5}-){3}[a-z2-9]{5}$/); assert.ok(!s.registros.join().includes(c)); }
  assert.notEqual(a, b);
  falha(s.api({ acao: 'dados', codigo: LER }), /CODIGO/);
  assert.equal(s.api({ acao: 'dados', codigo: b }).valor.edita, true);
});

// ===== Ações =====
test('versao muda ao salvar e ao editar direto na planilha, e só então', () => {
  const s = criarServidor();
  const versao = () => s.api({ acao: 'versao', codigo: LER }).valor;
  const v1 = versao();
  assert.equal(versao(), v1);
  assert.equal(s.api({ acao: 'dados', codigo: LER }).valor.versao, v1);
  const salvo = s.api({ acao: 'salvarPessoa', codigo: EDITAR, dados: { id: 'P00001', nome: 'Ana Nova' } });
  const v2 = versao();
  assert.notEqual(v2, v1);
  assert.equal(salvo.valor.versao, v2);
  s.relogio.alterada += 5000;
  assert.notEqual(versao(), v2);
});

test('salvarPessoa grava só a célula alterada e guarda o antes e o depois', () => {
  const s = criarServidor();
  const antes = JSON.stringify(s.abas.Unioes.v);
  const r = s.api({ acao: 'salvarPessoa', codigo: EDITAR, quem: 'Tia Exemplo', dados: { id: 'P00004', nome: 'Davi Exemplo', falec: '2011' } });
  assert.equal(pessoa(r, 'P00004')[4], '2011');
  assert.deepEqual(s.gravou.filter(x => x.startsWith('Pessoas')), ['Pessoas celula 5 5', 'Pessoas celula 5 10']);
  assert.equal(JSON.stringify(s.abas.Unioes.v), antes);
  assert.deepEqual(historico(s)[0], ['01/01/2026 10:00:00', 'código de edição: Tia Exemplo', 'salvarPessoa', 'P00004', 'Davi Exemplo', 'falec', '2010', '2011']);
});

test('campo que não veio no pedido não é apagado', () => {
  const s = criarServidor();
  const r = s.api({ acao: 'salvarPessoa', codigo: EDITAR, dados: { id: 'P00004', nome: 'Davi Exemplo' } });
  assert.deepEqual(pessoa(r, 'P00004').slice(3, 5), ['1940', '2010']);
});

test('adicionarParente acrescenta no fim, sem tocar no resto', () => {
  const s = criarServidor();
  const r = s.api({ acao: 'adicionarParente', codigo: EDITAR, dados: { tipo: 'conjuge', id: 'P00011', nova: { nome: 'Zélia Exemplo', nasc: '1905' } } });
  assert.equal(pessoa(r, 'P00013')[1], 'Zélia Exemplo');
  assert.deepEqual(r.valor.u.at(-1).slice(0, 3), ['U00005', 'P00011', 'P00013']);
  assert.deepEqual(s.gravou.filter(x => !x.startsWith('Historico')), ['Pessoas linha 14', 'Unioes linha 6']);
  assert.deepEqual(historico(s).map(l => [l[3], l[5]]), [['U00005', '(novo)'], ['P00013', '(novo)']]);
});

test('mesclarPessoas troca as ligações, retira o repetido e o histórico permite refazer', () => {
  const s = criarServidor();
  s.abas.Unioes.v.push(['U00005', 'P00012', 'P00011', '', '', '', 'Livro', '', '55']);
  const r = s.api({ acao: 'mesclarPessoas', codigo: EDITAR, dados: { fica: 'P00008', sai: 'P00012' } });
  assert.equal(pessoa(r, 'P00012'), undefined);
  assert.equal(r.valor.u.find(x => x[0] === 'U00005')[1], 'P00008');
  assert.equal(s.gravou.at(-1), 'Pessoas apagar 13');
  const saiu = historico(s).find(l => l[5] === '(retirado)');
  assert.equal(JSON.parse(saiu[6]).nome, 'Heitor Exemplo Antigo');
});

test('removerPessoa apaga só a linha da pessoa e a da união sem filhos', () => {
  const s = criarServidor();
  s.api({ acao: 'adicionarParente', codigo: EDITAR, dados: { tipo: 'conjuge', id: 'P00011', nova: { nome: 'Zélia Exemplo' } } });
  const r = s.api({ acao: 'removerPessoa', codigo: EDITAR, dados: { id: 'P00011' } });
  assert.equal(r.valor.p.length, 12);
  assert.equal(r.valor.u.length, 4);
  assert.deepEqual(s.gravou.slice(-2), ['Unioes apagar 6', 'Pessoas apagar 12']);
  assert.equal(pessoa(r, 'P00012')[1], 'Heitor Exemplo Antigo');
});

// ===== Gravação =====
test('pedido recusado não grava nada, nem no histórico', () => {
  const s = criarServidor(), v = s.api({ acao: 'versao', codigo: LER }).valor;
  falha(s.api({ acao: 'salvarPessoa', codigo: EDITAR, dados: { id: 'P00001', nome: 'Ana', nasc: '31-12-2000' } }), /data/);
  falha(s.api({ acao: 'removerPessoa', codigo: EDITAR, dados: { id: 'P00004' } }), /livro/);
  falha(s.api({ acao: 'salvarPessoa', codigo: EDITAR, dados: { id: 'P99999', nome: 'X' } }), /não encontrado/);
  assert.deepEqual(s.gravou, []);
  assert.equal(s.api({ acao: 'versao', codigo: LER }).valor, v);
});

test('coluna extra, colunas fora de ordem e linha vazia no meio são respeitadas', () => {
  const s = criarServidor(), P = s.abas.Pessoas;
  P.v = P.v.map((l, i) => [i ? 'obs' + i : 'minha coluna', ...l.slice().reverse()]);
  P.v.splice(3, 0, new Array(14).fill(''));
  const r = s.api({ acao: 'salvarPessoa', codigo: EDITAR, dados: { id: 'P00005', nome: 'Elisa Editada' } });
  assert.equal(pessoa(r, 'P00005')[1], 'Elisa Editada');
  assert.equal(P.v[6][12], 'Elisa Editada');
  assert.equal(P.v[6][0], 'obs5');
  s.api({ acao: 'adicionarParente', codigo: EDITAR, dados: { tipo: 'filho', id: 'P00002', uniao: 'U00001', nova: { nome: 'Lia Exemplo' } } });
  assert.deepEqual([P.v.at(-1)[0], P.v.at(-1)[12], P.v.at(-1)[13]], ['', 'Lia Exemplo', 'P00013']);
});

test('se alguém mexer nas linhas durante a gravação, nada é gravado no lugar errado', () => {
  const s = criarServidor(), P = s.abas.Pessoas;
  const original = P.getRange.bind(P);
  let leituras = 0;
  P.getRange = (...a) => { if (++leituras === 2) P.v.splice(1, 0, ['P00099', 'Linha Inserida', ...new Array(11).fill('')]); return original(...a); };
  falha(s.api({ acao: 'salvarPessoa', codigo: EDITAR, dados: { id: 'P00004', nome: 'Outro Nome' } }), /alterada enquanto/);
  assert.deepEqual(s.gravou, []);
});

test('pela página, o histórico registra o dono', () => {
  const s = criarServidor();
  s.chamar('salvarPessoa', '', { id: 'P00001', nome: 'Ana Editada' });
  assert.equal(historico(s)[0][1], 'dono');
});

test('id de quem saiu nunca volta, nem o de pessoa nem o de união', () => {
  const s = criarServidor();
  const pedir = (acao, dados) => s.api({ acao, codigo: EDITAR, dados }).valor;
  const incluir = () => pedir('adicionarParente', { tipo: 'conjuge', id: 'P00011', nova: { nome: 'Zélia Exemplo' } });
  // P00012 é o maior id da família fictícia e sai numa junção, sem nunca ter sido criado por aqui
  pedir('mesclarPessoas', { fica: 'P00008', sai: 'P00012' });
  let r = incluir();
  assert.deepEqual([r.p.at(-1)[0], r.u.at(-1)[0]], ['P00013', 'U00005']);
  pedir('removerPessoa', { id: 'P00013' });
  r = incluir();
  assert.deepEqual([r.p.at(-1)[0], r.u.at(-1)[0]], ['P00014', 'U00006']);
});

test('marido e mulher não podem ser juntados, em nenhuma ordem', () => {
  const s = criarServidor();
  for (const [fica, sai] of [['P00002', 'P00003'], ['P00003', 'P00002']]) falha(s.api({ acao: 'mesclarPessoas', codigo: EDITAR, dados: { fica, sai } }), /casadas entre si/);
  assert.deepEqual(s.gravou, []);
});

// ===== Quedas no meio do caminho =====
const FILHA = { tipo: 'filho', id: 'P00002', uniao: 'U00001', nova: { nome: 'Lia Exemplo' } };
const quantas = (s, nome) => s.abas.Pessoas.v.filter(l => l[1] === nome).length;

test('pedido repetido depois de um erro não grava duas vezes', () => {
  const s = criarServidor(), pedido = { acao: 'adicionarParente', codigo: EDITAR, pedido: 'pedido-de-teste-1', dados: FILHA };
  s.falhas.semDrive = true;
  falha(s.api(pedido), /Drive/);
  assert.equal(quantas(s, 'Lia Exemplo'), 1);
  s.falhas.semDrive = false;
  const r = s.api(pedido);
  assert.equal(r.ok, true);
  assert.equal(r.valor.p.filter(x => x[1] === 'Lia Exemplo').length, 1);
  assert.equal(quantas(s, 'Lia Exemplo'), 1);
  assert.equal(s.api({ ...pedido, pedido: 'pedido-de-teste-2' }).ok, true);
  assert.equal(quantas(s, 'Lia Exemplo'), 2);
});

test('pedido recusado pode ser refeito com o mesmo número', () => {
  const s = criarServidor(), pedido = { acao: 'salvarPessoa', codigo: EDITAR, pedido: 'pedido-de-teste-1', dados: { id: 'P00001', nome: 'Ana', nasc: 'ontem' } };
  falha(s.api(pedido), /data/);
  assert.equal(pessoa(s.api({ ...pedido, dados: { id: 'P00001', nome: 'Ana', nasc: '2001' } }), 'P00001')[3], '2001');
});

test('alteração pela API exige o número do pedido; consulta não', () => {
  const s = criarServidor();
  for (const pedido of [undefined, null, '', 'curto', 123456789, ['pedido-de-teste-1'], 'x'.repeat(65), 'com espaço no meio']) falha(s.api({ acao: 'adicionarParente', codigo: EDITAR, pedido, dados: FILHA }), /número do pedido/);
  assert.deepEqual(s.gravou, []);
  assert.equal(s.api({ acao: 'versao', codigo: LER, pedido: undefined }).ok, true);
});

test('a lista de pedidos atendidos não cresce sem fim', () => {
  const s = criarServidor();
  for (let i = 0; i < 120; i++) s.api({ acao: 'salvarPessoa', codigo: EDITAR, pedido: 'p'.repeat(60) + String(i).padStart(4, '0'), dados: { id: 'P00001', nome: 'Ana ' + i } });
  assert.ok(s.props.PEDIDOS_FEITOS.length < 9000);
  assert.ok(s.props.PEDIDOS_FEITOS.includes('0119'));
});

test('gravação interrompida em qualquer ponto não deixa ligação para o vazio', () => {
  const casado = s => s.api({ acao: 'adicionarParente', codigo: EDITAR, dados: { tipo: 'conjuge', id: 'P00011', nova: { nome: 'Zélia Exemplo' } } });
  const casos = {
    conjuge: () => ['adicionarParente', { tipo: 'conjuge', id: 'P00011', nova: { nome: 'Zélia Exemplo' } }],
    'filho em união nova': () => ['adicionarParente', { tipo: 'filho', id: 'P00011', nova: { nome: 'Lia Exemplo' } }],
    'filho em união que existe': () => ['adicionarParente', FILHA],
    pais: () => ['adicionarParente', { tipo: 'pais', id: 'P00005', nova: { nome: 'Rui Exemplo' }, nova2: { nome: 'Zélia Exemplo' } }],
    juntar: s => {
      s.abas.Unioes.v.push(['U00005', 'P00012', 'P00009', '', '', '', '', '', '']);
      s.abas.Pessoas.v[11][7] = 'U00005';
      return ['mesclarPessoas', { fica: 'P00008', sai: 'P00012' }];
    },
    remover: s => { casado(s); return ['removerPessoa', { id: 'P00011' }]; }
  };
  for (const [nome, preparar] of Object.entries(casos)) {
    let ok = false;
    for (let n = 0; !ok; n++) {
      assert.ok(n < 30, nome + ' não terminou');
      const s = criarServidor(), [acao, dados] = preparar(s);
      s.falhas.pararApos = s.gravou.length + n;
      ok = s.api({ acao, codigo: EDITAR, dados }).ok;
      const P = s.abas.Pessoas.v.slice(1), U = s.abas.Unioes.v.slice(1), tem = (l, id) => !id || l.some(x => x[0] === id);
      P.forEach(l => assert.ok(tem(U, l[7]), `${nome}, parou após ${n}: ${l[0]} sem a união ${l[7]}`));
      U.forEach(l => assert.ok(tem(P, l[1]) && tem(P, l[2]), `${nome}, parou após ${n}: união ${l[0]} sem a pessoa`));
    }
  }
});

test('filho em união nova termina ligado aos pais', () => {
  const s = criarServidor();
  const r = s.api({ acao: 'adicionarParente', codigo: EDITAR, dados: { tipo: 'filho', id: 'P00011', nova: { nome: 'Lia Exemplo' } } });
  assert.equal(pessoa(r, 'P00013')[7], 'U00005');
  assert.equal(r.valor.u.at(-1)[1], 'P00011');
});

test('texto em formato inválido é recusado', () => {
  const s = criarServidor();
  for (const x of [{ a: 1 }, ['Ana'], {}]) {
    falha(s.api({ acao: 'salvarPessoa', codigo: EDITAR, dados: { id: 'P00001', nome: x } }), /Texto inválido/);
    falha(s.api({ acao: 'salvarPessoa', codigo: EDITAR, dados: { id: 'P00001', nome: 'Ana', notas: x } }), /Texto inválido/);
    falha(s.api({ acao: 'adicionarParente', codigo: EDITAR, dados: { ...FILHA, nova: { nome: x } } }), /Texto inválido/);
  }
  assert.deepEqual(s.gravou, []);
});

test('API: os nomes dos livros vêm da propriedade, e trocar um nome muda a versão', () => {
  const s = criarServidor({ dono: false }), pedir = acao => s.api({ acao, codigo: LER }).valor;
  const antes = pedir('versao');
  assert.deepEqual(pedir('dados').livros, ['Livro Azul', 'Livro Verde']);
  assert.equal(pedir('dados').versao, antes);
  s.props.LIVROS = 'Livro Novo|Livro Verde';
  assert.notEqual(pedir('versao'), antes);
  s.props.LIVROS = '';
  assert.deepEqual(pedir('dados').livros, []);
});
