// =============================================================================
//  FAMÍLIA EM DIA — planilha + página da web
//  Projeto pessoal
//  Versão: 1.7 | Dezembro 2026
//  + Cópia de segurança da planilha toda semana: ativarCopiaSemanal()
//  + Os nomes dos livros saíram do código: ficam na propriedade LIVROS
//  + A página passa a se chamar Família em Dia
//  + API para o aplicativo (doPost), com lista fechada de ações e sempre com código
//  + Grava só as células alteradas e registra quem, quando e o quê na aba Historico
//  + Limite de tentativas com código errado e gerarCodigos(), que cria códigos fortes
//  + Pedido repetido pela API (queda de internet, por exemplo) não grava duas vezes
//  + O id de quem foi removido ou juntado não é mais reaproveitado
//  + Não deixa juntar duas pessoas casadas entre si
//  + Leitura de fotos: confere se o gatilho existe de verdade (antes, quem abria a
//    página podia se passar por ele e gastar a cota do Google)
//  + Retirada a montagem automática da árvore ("Montar a árvore"): a planilha já foi
//    corrigida à mão e montar outra vez recriaria cadastros repetidos
//  + Leitor.gs saiu do projeto, porque só servia à montagem
//  + Funciona também em projeto avulso (criado em script.google.com): PLANILHA_ID
//  + Segundo livro (coluna "livro" na aba Textos)
// =============================================================================
//
//  INSTRUÇÕES DE CONFIGURAÇÃO
//  1. Abra a planilha da árvore no Google Planilhas
//     (Arquivo > Salvar como Planilhas Google) e vá em Extensões > Apps Script.
//  2. Crie os arquivos: Código.gs, Index.html, Stylesheet.html,
//     JavaScript.html e Organograma.html. Cole cada conteúdo inteiro.
//  3. Configurações do projeto > marque "Mostrar o arquivo de manifesto" e cole
//     o appsscript.json (ele já liga o serviço avançado Drive).
//  4. Configurações do projeto > Propriedades do script:
//        PASTA_FOTOS_ID = ID da pasta com as fotos das páginas
//        LIVROS         = nomes dos dois livros, separados por |, o das fotos primeiro
//        PLANILHA_ID    = ID da planilha (só se o projeto não foi criado dentro dela)
//  5. Execute diagnosticar() e autorize.
//  6. Implantar > Nova implantação > App da Web. Executar como: "Eu".
//     Quem pode acessar: "Qualquer pessoa". O aplicativo precisa disso; quem protege
//     a árvore é o código. Execute gerarCodigos() antes de passar o endereço a alguém.
//
//  CÓDIGOS DE ACESSO
//     gerarCodigos() preenche duas propriedades do script:
//        CODIGO_LEITURA  -> quem tem este código só consulta
//        CODIGO_EDICAO   -> quem tem este código também completa a árvore
//     Executar de novo troca os dois, e os antigos deixam de valer.
//     Sem um código certo, a página não mostra nenhum nome.
//
//  USO: menu "Árvore" na planilha
//     Ler fotos novas -> OCR das fotos para a aba Textos. Não altera Pessoas nem
//     Unioes: as pessoas entram pela página ou direto na planilha.
// =============================================================================

// Edite apenas esta seção
const CONFIG = {
  TITULO: 'Família em Dia', // + NOVO
  // Nomes das chaves nas Propriedades do script (os valores nunca ficam no código)
  PROP_PASTA: 'PASTA_FOTOS_ID',
  PROP_PLANILHA: 'PLANILHA_ID',         // só para projeto avulso
  PROP_LEITURA: 'CODIGO_LEITURA',
  PROP_EDICAO: 'CODIGO_EDICAO',
  PROP_LIVROS: 'LIVROS',                // nomes dos livros: das fotos|segundo // + NOVO
  PROP_EU: 'EU_ID',                     // quem é "você" na árvore
  PROP_VERSAO: 'VERSAO_DADOS',          // contador de gravações, preenchido sozinho // + NOVO
  PROP_PEDIDOS: 'PEDIDOS_FEITOS',       // últimos pedidos da API já gravados, preenchido sozinho // + NOVO
  PROP_ULTIMO: 'ULTIMO_ID_',            // + P ou U: maior id já usado, preenchido sozinho // + NOVO
  PROP_COPIAS: 'COPIAS_IDS',            // cópias feitas pela rotina semanal, preenchido sozinho // + NOVO
  PROP_PASTA_COPIAS: 'COPIAS_PASTA_ID', // pasta das cópias, preenchido sozinho // + NOVO
  PASTA_COPIAS: 'Família em Dia: cópias da planilha', // + NOVO
  COPIAS_GUARDADAS: 8,                  // cerca de dois meses // + NOVO
  ABAS: { PESSOAS: 'Pessoas', UNIOES: 'Unioes', TEXTOS: 'Textos', HISTORICO: 'Historico' }, // + NOVO
  // As fotos precisam se chamar "Páginas 302-303.jpg" ou "Página 937.jpg"
  NOME_FOTO: /^P[aá]ginas?\s*(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?/i,
  LIMITE_MS: 4.5 * 60 * 1000,           // para antes do limite de 6 min do Google
  MAX_ERROS: 20,                        // códigos errados aceitos por janela, somando todo mundo // + NOVO
  JANELA_ERROS_S: 600,                  // tamanho da janela, em segundos // + NOVO
  PEDIDOS_GUARDADOS: 50,                // quantos pedidos lembrar, para reconhecer repetição // + NOVO
  MAX_PEDIDO: 20000,                    // tamanho máximo de um pedido à API, em caracteres // + NOVO
  // Usado só se a biblioteca MonitorLog for adicionada ao projeto
  MONITOR_NOME: 'Árvore da Família'
};

const COL_P_ = ['id', 'nome', 'titulo', 'nasc', 'falec', 'local', 'notas', 'pais', 'origem', 'editado', 'conferir', 'paginas', 'chaves'];
const COL_U_ = ['id', 'a', 'b', 'ordem', 'data', 'lugar', 'origem', 'editado', 'paginas'];
const COL_T_ = ['arquivo', 'ini', 'fim', 'texto', 'lido_em', 'livro'];
const COL_H_ = ['quando', 'quem', 'acao', 'id', 'nome', 'campo', 'antes', 'depois']; // + NOVO

// =============================================================================
//  PÁGINA DA WEB
// =============================================================================
function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle(CONFIG.TITULO)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(nome) { return HtmlService.createHtmlOutputFromFile(nome).getContent(); }

/** Tudo de que a página precisa, em texto JSON (mais leve que objetos). */
function obterDados(codigo) {
  const nivel = nivel_(codigo);
  const versao = pelaApi_ ? versao_() : ''; // antes da leitura: se mudar no meio, o aplicativo baixa de novo // + NOVO
  const p = lerAba_(CONFIG.ABAS.PESSOAS, COL_P_).map(x => [x.id, x.nome, x.titulo, x.nasc, x.falec, x.local, x.notas, x.pais, x.origem, x.conferir, x.paginas]);
  const u = lerAba_(CONFIG.ABAS.UNIOES, COL_U_).map(x => [x.id, x.a, x.b, x.ordem, x.data, x.lugar]);
  return JSON.stringify({ p: p, u: u, eu: ehDono_() ? prop_(CONFIG.PROP_EU) : '', edita: nivel === 'editar', dono: ehDono_(), versao: versao, livros: livros_() }); // + NOVO
}

/** Nomes dos livros, na ordem da propriedade LIVROS. */ // + NOVO
function livros_() { return prop_(CONFIG.PROP_LIVROS).split('|').map(x => x.trim()).filter(String); } // + NOVO

function definirEu(id) {
  if (ehDono_()) PropertiesService.getScriptProperties().setProperty(CONFIG.PROP_EU, String(id));
  return true;
}

/** Quem publicou o app entra sem código; os demais precisam de um código válido. */
function nivel_(codigo) {
  if (ehDono_()) return 'editar';
  const c = String(codigo || '').trim();
  if (!c) throw new Error('CODIGO: informe o código da família.'); // + NOVO
  const cache = CacheService.getScriptCache(); // + NOVO
  const chave = 'erros:' + Math.floor(Date.now() / 1000 / CONFIG.JANELA_ERROS_S); // + NOVO
  const erros = Number(cache.get(chave)) || 0; // + NOVO
  if (erros >= CONFIG.MAX_ERROS) throw new Error('BLOQUEADO: muitas tentativas com código errado. Tente de novo em 10 minutos.'); // + NOVO
  if (c === prop_(CONFIG.PROP_EDICAO)) return 'editar'; // + NOVO
  if (c === prop_(CONFIG.PROP_LEITURA)) return 'ler'; // + NOVO
  cache.put(chave, String(erros + 1), CONFIG.JANELA_ERROS_S); // + NOVO
  Utilities.sleep(1500); // dificulta tentar códigos em sequência
  throw new Error('CODIGO: código não reconhecido.'); // + NOVO
}
function ehDono_() {
  if (pelaApi_) return false; // + NOVO
  const ativo = Session.getActiveUser().getEmail();
  return !!ativo && ativo === Session.getEffectiveUser().getEmail();
}
function exigirDono_() { if (!ehDono_()) throw new Error('Função disponível só para o dono da planilha.'); }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }

/** A planilha da árvore: a que contém este script ou, em projeto avulso, a de PLANILHA_ID. */
let planilhaAberta_ = null;
function planilha_() {
  if (planilhaAberta_) return planilhaAberta_;
  planilhaAberta_ = SpreadsheetApp.getActiveSpreadsheet();
  if (!planilhaAberta_) {
    const id = prop_(CONFIG.PROP_PLANILHA).trim();
    if (!id) throw new Error('Este projeto não está dentro da planilha. Cadastre PLANILHA_ID nas Propriedades do script.');
    try {
      planilhaAberta_ = SpreadsheetApp.openById(id);
    } catch (e) {
      throw new Error('Não consegui abrir a planilha de PLANILHA_ID. Confira o ID e se ela foi salva como Planilhas Google (não .xlsx). ' + e.message);
    }
  }
  return planilhaAberta_;
}

// =============================================================================
//  API DO APLICATIVO — recebe {acao, codigo, pedido, quem, dados} e responde JSON // + NOVO
// =============================================================================
// Durante um pedido da API, nem o dono entra sem código: outro site aberto no
// navegador dele poderia mandar pedidos em seu nome. // + NOVO
let pelaApi_ = false; // + NOVO
let quemPediu_ = ''; // + NOVO
let numeroPedido_ = ''; // + NOVO

// Lista fechada: só estas ações existem para o aplicativo // + NOVO
const ACOES_ = {
  versao: codigo => { nivel_(codigo); return versao_(); },
  dados: codigo => JSON.parse(obterDados(codigo)),
  salvarPessoa: (codigo, d) => JSON.parse(salvarPessoa(codigo, d)),
  adicionarParente: (codigo, d) => JSON.parse(adicionarParente(codigo, d)),
  mesclarPessoas: (codigo, d) => JSON.parse(mesclarPessoas(codigo, d.fica, d.sai)),
  removerPessoa: (codigo, d) => JSON.parse(removerPessoa(codigo, d.id))
};

/** O Apps Script não escolhe o status HTTP: o erro vai no corpo, em {ok: false, erro}. */ // + NOVO
function doPost(e) { // + NOVO
  let r;
  try {
    pelaApi_ = true;
    r = { ok: true, valor: atender_(e && e.postData && e.postData.contents) };
  } catch (erro) {
    r = { ok: false, erro: erro.message };
  } finally {
    pelaApi_ = false;
    quemPediu_ = '';
    numeroPedido_ = '';
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function atender_(texto) { // + NOVO
  let pedido = null;
  if (texto && texto.length <= CONFIG.MAX_PEDIDO) {
    try { pedido = JSON.parse(texto); } catch (e) { /* tratado abaixo */ }
  }
  if (!pedido || typeof pedido !== 'object') throw new Error('Pedido inválido.');
  if (!Object.prototype.hasOwnProperty.call(ACOES_, pedido.acao)) throw new Error('Ação desconhecida.');
  const d = pedido.dados && typeof pedido.dados === 'object' ? pedido.dados : {};
  quemPediu_ = limpo_(pedido.quem).substring(0, 60);
  numeroPedido_ = typeof pedido.pedido === 'string' ? pedido.pedido : '';
  return ACOES_[pedido.acao](pedido.codigo, d);
}

/**
 * Texto que muda a cada alteração, para o aplicativo só baixar a árvore quando precisar.
 * O contador muda na hora; a data do arquivo cobre o que for editado direto na planilha.
 */ // + NOVO
function versao_() { // + NOVO
  return (prop_(CONFIG.PROP_VERSAO) || '0') + '.' + DriveApp.getFileById(planilha_().getId()).getLastUpdated().getTime() + '.' + livros_().join('|'); // trocar o nome de um livro também conta // + NOVO
}

/** Cria códigos novos de leitura e edição. Os antigos deixam de valer. Rode pelo editor. */ // + NOVO
function gerarCodigos() { // + NOVO
  exigirDono_();
  const letras = 'abcdefghijkmnpqrstuvwxyz23456789'; // 32 sinais, sem l, o, 0 e 1
  const novo = () => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid())
    .slice(0, 20).map(b => letras[(b + 256) % 32]).join('').replace(/(.{5})(?=.)/g, '$1-');
  const codigos = {};
  codigos[CONFIG.PROP_LEITURA] = novo();
  codigos[CONFIG.PROP_EDICAO] = novo();
  PropertiesService.getScriptProperties().setProperties(codigos);
  Logger.log('[OK] Códigos trocados. Veja em Configurações do projeto > Propriedades do script.');
}

// =============================================================================
//  EDIÇÃO PELA PÁGINA — cada função devolve os dados atualizados
// =============================================================================
function salvarPessoa(codigo, d) {
  return alterar_(codigo, 'salvarPessoa', base => { // + NOVO
    const p = achar_(base.p, d.id);
    if (!limpo_(d.nome)) throw new Error('Informe o nome.');
    ['nome', 'nasc', 'falec', 'local', 'notas'].forEach(c => { if (d[c] !== undefined) p[c] = limpo_(d[c]); }); // campo que não veio fica como está // + NOVO
    validarData_(p.nasc);
    validarData_(p.falec);
    p.editado = 'sim';
    p.conferir = '';
  });
}

/**
 * tipo: 'conjuge' | 'filho' | 'irmao' | 'pais'
 * d.id = pessoa de referência; d.uniao = união escolhida (para filho)
 * d.nova = {nome, nasc, falec, local, notas} ou d.existente = id
 * Para 'pais': d.nova e d.nova2 (pai e mãe) ou d.existente e d.existente2
 */
function adicionarParente(codigo, d) {
  return alterar_(codigo, 'adicionarParente', base => { // + NOVO
    const ref = achar_(base.p, d.id);
    const x = pessoaDe_(base, d.nova, d.existente);
    if (d.tipo === 'conjuge') {
      if (!x) throw new Error('Informe o nome do cônjuge.');
      if (x.id === ref.id) throw new Error('A pessoa não pode ser cônjuge de si mesma.');
      if (!base.u.some(u => mesmoPar_(u, ref.id, x.id))) novaUniao_(base, ref.id, x.id, d.data);
    } else if (d.tipo === 'filho') {
      if (!x) throw new Error('Informe o nome do filho ou da filha.');
      const u = d.uniao ? achar_(base.u, d.uniao) : novaUniao_(base, ref.id, '', '');
      ligarPais_(base, x, u);
    } else if (d.tipo === 'irmao') {
      if (!ref.pais) throw new Error('Cadastre primeiro os pais desta pessoa.');
      if (!x) throw new Error('Informe o nome do irmão ou da irmã.');
      ligarPais_(base, x, achar_(base.u, ref.pais));
    } else if (d.tipo === 'pais') {
      const y = pessoaDe_(base, d.nova2, d.existente2);
      if (!x && !y) throw new Error('Informe ao menos o pai ou a mãe.');
      if (ref.pais) throw new Error('Esta pessoa já tem pais cadastrados.');
      const a = x || y, b = x && y ? y : null;
      const u = base.u.find(k => b && mesmoPar_(k, a.id, b.id)) || novaUniao_(base, a.id, b ? b.id : '', '');
      ligarPais_(base, ref, u);
    } else {
      throw new Error('Tipo de parente desconhecido.');
    }
  });
}

/** Junta dois cadastros da mesma pessoa. Fica o primeiro; o segundo é removido. */
function mesclarPessoas(codigo, ficaId, saiId) {
  return alterar_(codigo, 'mesclarPessoas', base => { // + NOVO
    if (ficaId === saiId) throw new Error('Escolha duas pessoas diferentes.');
    const f = achar_(base.p, ficaId), s = achar_(base.p, saiId);
    if (ancestrais_(base, f.id)[s.id] || ancestrais_(base, s.id)[f.id]) throw new Error('Uma é ancestral da outra: não podem ser a mesma pessoa.');
    if (base.u.some(u => mesmoPar_(u, f.id, s.id))) throw new Error('As duas são casadas entre si: não podem ser a mesma pessoa.'); // + NOVO
    ['titulo', 'nasc', 'falec', 'local', 'notas', 'pais'].forEach(c => { if (!f[c]) f[c] = s[c]; });
    f.chaves = juntarLista_(f.chaves, s.chaves, ' ; ');
    f.paginas = juntarLista_(f.paginas, s.paginas, ', ');
    if (s.origem === 'Livro') f.origem = 'Livro';
    f.editado = 'sim';
    f.conferir = '';
    base.p = base.p.filter(p => p.id !== s.id);
    trocarId_(base, s.id, f.id);
  });
}

/** Só remove quem foi incluído pela família e não tem filhos cadastrados. */
function removerPessoa(codigo, id) {
  return alterar_(codigo, 'removerPessoa', base => { // + NOVO
    const p = achar_(base.p, id);
    if (p.origem === 'Livro') throw new Error('Pessoas do livro não são removidas. Se estiver repetida, use "É a mesma pessoa".');
    const us = base.u.filter(u => u.a === id || u.b === id).map(u => u.id);
    if (base.p.some(k => us.indexOf(k.pais) >= 0)) throw new Error('Esta pessoa tem filhos cadastrados.');
    base.u = base.u.filter(u => us.indexOf(u.id) < 0);
    base.p = base.p.filter(k => k.id !== id);
  });
}

function alterar_(codigo, acao, fn) { // + NOVO
  if (nivel_(codigo) !== 'editar') throw new Error('Seu código permite só consultar.');
  if (pelaApi_ && !/^[\w-]{8,64}$/.test(numeroPedido_)) throw new Error('Falta o número do pedido.'); // + NOVO
  const trava = (LockService.getDocumentLock() || LockService.getScriptLock());
  if (!trava.tryLock(20000)) throw new Error('Outra pessoa está salvando agora. Tente de novo em instantes.');
  try {
    const feitos = prop_(CONFIG.PROP_PEDIDOS).split(' ').filter(String); // + NOVO
    if (numeroPedido_ && feitos.indexOf(numeroPedido_) >= 0) return obterDados(codigo); // já foi gravado: só devolve a árvore // + NOVO
    const u = lerComLinhas_(CONFIG.ABAS.UNIOES, COL_U_), p = lerComLinhas_(CONFIG.ABAS.PESSOAS, COL_P_); // + NOVO
    const base = { p: p.registros.slice(), u: u.registros.slice(), ultimo: {} }; // + NOVO
    base.ultimo.P = Math.max(maiorId_(base.p), Number(prop_(CONFIG.PROP_ULTIMO + 'P')) || 0); // + NOVO
    base.ultimo.U = Math.max(maiorId_(base.u), Number(prop_(CONFIG.PROP_ULTIMO + 'U')) || 0); // + NOVO
    fn(base);
    const quem = (ehDono_() ? 'dono' : 'código de edição') + (quemPediu_ ? ': ' + quemPediu_ : ''); // + NOVO
    if (gravarMudancas_(acao, quem, mudancas_(u, base.u), mudancas_(p, base.p))) { // + NOVO
      SpreadsheetApp.flush();
      const guardar = {}; // + NOVO
      guardar[CONFIG.PROP_VERSAO] = String((Number(prop_(CONFIG.PROP_VERSAO)) || 0) + 1); // + NOVO
      guardar[CONFIG.PROP_ULTIMO + 'P'] = String(base.ultimo.P); // + NOVO
      guardar[CONFIG.PROP_ULTIMO + 'U'] = String(base.ultimo.U); // + NOVO
      if (numeroPedido_) guardar[CONFIG.PROP_PEDIDOS] = feitos.concat(numeroPedido_).slice(-CONFIG.PEDIDOS_GUARDADOS).join(' '); // + NOVO
      PropertiesService.getScriptProperties().setProperties(guardar); // + NOVO
    }
  } finally {
    trava.releaseLock();
  }
  return obterDados(codigo);
}

function pessoaDe_(base, nova, existenteId) {
  if (existenteId) return achar_(base.p, existenteId);
  if (!nova || !limpo_(nova.nome)) return null;
  validarData_(limpo_(nova.nasc));
  validarData_(limpo_(nova.falec));
  const p = { id: novoId_(base, 'P'), nome: limpo_(nova.nome), titulo: '', nasc: limpo_(nova.nasc), falec: limpo_(nova.falec), local: limpo_(nova.local), notas: limpo_(nova.notas), pais: '', origem: 'Família', editado: 'sim', conferir: '', paginas: '', chaves: '' };
  base.p.push(p);
  return p;
}

function novaUniao_(base, a, b, data) {
  validarData_(limpo_(data));
  const u = { id: novoId_(base, 'U'), a: a, b: b, ordem: '', data: limpo_(data), lugar: '', origem: 'Família', editado: 'sim', paginas: '' };
  base.u.push(u);
  return u;
}

function ligarPais_(base, pessoa, u) {
  if (pessoa.pais && pessoa.pais !== u.id) throw new Error(pessoa.nome + ' já tem outros pais cadastrados.');
  const acima = [u.a, u.b].filter(String);
  if (acima.some(i => i === pessoa.id || ancestrais_(base, i)[pessoa.id])) throw new Error('Essa ligação faria a pessoa ser ancestral de si mesma.');
  pessoa.pais = u.id;
  pessoa.editado = 'sim';
}

function ancestrais_(base, id) {
  const P = {}, U = {}, v = {};
  base.p.forEach(p => { P[p.id] = p; });
  base.u.forEach(u => { U[u.id] = u; });
  const fila = [id];
  while (fila.length) {
    const p = P[fila.pop()];
    const u = p && U[p.pais];
    if (!u) continue;
    [u.a, u.b].forEach(i => { if (i && !v[i]) { v[i] = true; fila.push(i); } });
  }
  return v;
}

function achar_(lista, id) {
  const x = lista.find(k => k.id === id);
  if (!x) throw new Error('Registro não encontrado. Atualize a página.');
  return x;
}
function mesmoPar_(u, a, b) { return (u.a === a && u.b === b) || (u.a === b && u.b === a); }
function limpo_(v) {
  if (v !== null && typeof v === 'object') throw new Error('Texto inválido.'); // + NOVO
  return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().substring(0, 500);
}
function validarData_(d) {
  if (d && !/^(\d{2}\/\d{2}\/)?\d{4}$/.test(d)) throw new Error('Use a data como dd/mm/aaaa ou só o ano.');
}
function juntarLista_(a, b, sep) {
  const s = sep.trim();
  const l = String(a || '').split(s).concat(String(b || '').split(s)).map(x => x.trim()).filter(String);
  return l.filter((x, i) => l.indexOf(x) === i).join(sep);
}
function maiorId_(lista) { return lista.reduce((m, x) => Math.max(m, Number(String(x.id).substring(1)) || 0), 0); } // + NOVO
function novoId_(base, letra) { // + NOVO
  const n = ++base.ultimo[letra]; // + NOVO
  return letra + ('0000' + n).slice(-Math.max(5, String(n).length)); // + NOVO
}

/** Troca um ID por outro e junta uniões que ficaram repetidas. */
function trocarId_(base, de, para) {
  base.u.forEach(u => { if (u.a === de) u.a = para; if (u.b === de) u.b = para; });
  base.u = base.u.filter((u, i) => {
    if (!u.b) return true;
    const j = base.u.findIndex(k => mesmoPar_(k, u.a, u.b));
    if (j === i) return true;
    base.p.forEach(p => { if (p.pais === u.id) p.pais = base.u[j].id; });
    return false;
  });
}

// =============================================================================
//  MENU E LEITURA DAS FOTOS
// =============================================================================
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Árvore')
    .addItem('Ler fotos novas', 'importarFotos') // + NOVO
    .addSeparator()
    .addItem('Diagnóstico', 'diagnosticar')
    .addToUi();
}

/** Lê as fotos ainda não lidas. Se o tempo acabar, agenda a continuação sozinha. */
function importarFotos(e) {
  if (!gatilhoReal_(e, 'importarFotos')) exigirDono_(); // + NOVO
  return comLog_(importarFotos_);
}

function importarFotos_() {
  const inicio = Date.now();
  apagarGatilhos_('importarFotos');
  const pasta = pastaFotos_(), livro = livros_()[0]; // + NOVO
  if (!livro) throw new Error('Cadastre LIVROS nas Propriedades do script, com o nome do livro das fotos primeiro.'); // sem o nome, leria tudo de novo // + NOVO
  const aba = abaTextos_();
  const lidos = {};
  lerAba_(CONFIG.ABAS.TEXTOS, COL_T_).filter(t => !t.livro || t.livro === livro).forEach(t => { lidos[t.ini + '-' + t.fim] = true; }); // + NOVO
  const it = pasta.getFiles(); // + NOVO
  const fila = [];
  let semNome = 0;
  while (it.hasNext()) {
    const f = it.next();
    const m = f.getName().match(CONFIG.NOME_FOTO);
    const tipo = f.getMimeType();
    if (!m || (tipo !== 'image/jpeg' && tipo !== 'image/png')) { semNome++; continue; }
    const ini = Number(m[1]), fim = Number(m[2] || m[1]);
    if (!lidos[ini + '-' + fim]) { fila.push({ f: f, ini: ini, fim: fim }); lidos[ini + '-' + fim] = true; }
  }
  fila.sort((a, b) => a.ini - b.ini);
  let feitas = 0;
  const falhas = [];
  for (let i = 0; i < fila.length; i++) {
    if (Date.now() - inicio > CONFIG.LIMITE_MS) break;
    const x = fila[i];
    try {
      const texto = ocr_(x.f.getBlob(), x.f.getName());
      aba.appendRow([x.f.getName(), String(x.ini), String(x.fim), texto.substring(0, 49000), Utilities.formatDate(new Date(), 'America/Fortaleza', 'dd/MM/yyyy HH:mm'), livro]); // + NOVO
      feitas++;
    } catch (e) {
      falhas.push(x.f.getName());
      Logger.log(`[ERRO] ${x.f.getName()}: ${e.message}`);
    }
  }
  const restam = fila.length - feitas - falhas.length;
  if (restam > 0) ScriptApp.newTrigger('importarFotos').timeBased().after(60 * 1000).create();
  let msg = `${feitas} foto(s) lida(s).`;
  if (restam > 0) msg += ` Faltam ${restam}: a leitura continua sozinha em 1 minuto.`;
  if (falhas.length) msg += ` Falharam: ${falhas.join(', ')}.`;
  if (semNome) msg += ` ${semNome} arquivo(s) ignorado(s): renomeie para "Páginas 302-303.jpg".`;
  if (restam <= 0 && feitas) msg += ' O texto está na aba Textos.'; // + NOVO
  avisar_(msg);
  return { itens: feitas, mensagem: `${feitas} foto(s) lida(s), ${falhas.length} falha(s), ${Math.max(restam, 0)} pendente(s).` };
}

/** OCR do próprio Google Drive: cria um documento temporário, lê e apaga. */
function ocr_(blob, nome) {
  const doc = 'application/vnd.google-apps.document';
  const tmp = Drive.Files.create
    ? Drive.Files.create({ name: 'OCR ' + nome, mimeType: doc }, blob, { ocrLanguage: 'pt' })
    : Drive.Files.insert({ title: 'OCR ' + nome, mimeType: doc }, blob, { ocr: true, ocrLanguage: 'pt' });
  try {
    return DocumentApp.openById(tmp.id).getBody().getText();
  } finally {
    DriveApp.getFileById(tmp.id).setTrashed(true);
  }
}

// =============================================================================
//  PLANILHA
// =============================================================================
function lerAba_(nome, colunas) {
  const aba = planilha_().getSheetByName(nome);
  if (!aba || aba.getLastRow() < 2) return [];
  const v = aba.getRange(1, 1, aba.getLastRow(), aba.getLastColumn()).getDisplayValues();
  const pos = colunas.map(c => {
    const i = v[0].indexOf(c);
    if (i < 0 && c !== 'livro') throw new Error(`A coluna "${c}" não existe na aba ${nome}.`);
    return i;
  });
  return v.slice(1).filter(l => l.some(String)).map(l => {
    const o = {};
    colunas.forEach((c, i) => { o[c] = pos[i] < 0 ? '' : l[pos[i]]; });
    return o;
  });
}

/** Lê uma aba guardando a linha de cada registro e como ele estava. */ // + NOVO
function lerComLinhas_(nome, colunas) { // + NOVO
  const aba = planilha_().getSheetByName(nome);
  const r = { nome: nome, colunas: colunas, aba: aba, largura: colunas.length, pos: colunas.map((c, i) => i), registros: [], antes: [], linhas: [] };
  if (!aba || aba.getLastRow() < 1) { r.aba = null; return r; }
  const v = aba.getRange(1, 1, aba.getLastRow(), aba.getLastColumn()).getDisplayValues();
  r.largura = v[0].length;
  r.pos = colunas.map(c => {
    const i = v[0].indexOf(c);
    if (i < 0) throw new Error(`A coluna "${c}" não existe na aba ${nome}.`);
    return i;
  });
  for (let n = 1; n < v.length; n++) {
    if (!v[n].some(String)) continue;
    const o = {};
    colunas.forEach((c, i) => { o[c] = v[n][r.pos[i]]; });
    r.registros.push(o);
    r.antes.push(Object.assign({}, o));
    r.linhas.push(n + 1);
  }
  return r;
}

/** Compara o que foi lido com o que ficou: registros novos, células trocadas e registros retirados. */ // + NOVO
function mudancas_(lida, atuais) { // + NOVO
  const ficou = new Set(atuais), havia = new Set(lida.registros);
  const m = { lida: lida, novos: atuais.filter(x => !havia.has(x)), celulas: [], fora: [] };
  lida.registros.forEach((x, i) => {
    const antes = lida.antes[i], linha = lida.linhas[i];
    if (!ficou.has(x)) { m.fora.push({ linha: linha, antes: antes }); return; }
    lida.colunas.forEach((c, k) => {
      if (String(x[c]) !== antes[c]) m.celulas.push({ linha: linha, col: lida.pos[k] + 1, campo: c, id: antes.id, nome: antes.nome || '', antes: antes[c], depois: String(x[c]) });
    });
  });
  return m;
}

/**
 * Grava só o que mudou. Devolve false se não havia nada a gravar.
 * A ordem importa: se parar em qualquer ponto, nenhuma ligação aponta para o vazio.
 */ // + NOVO
function gravarMudancas_(acao, quem, unioes, pessoas) { // + NOVO
  const lista = [unioes, pessoas];
  if (!lista.some(m => m.novos.length || m.celulas.length || m.fora.length)) return false;
  lista.forEach(conferirLinhas_);
  registrarHistorico_(acao, quem, lista);
  const trocar = (m, linha, col, valor) => m.lida.aba.getRange(linha, col).setNumberFormat('@').setValue(valor);
  const tirar = m => m.fora.map(x => x.linha).sort((a, b) => b - a).forEach(n => m.lida.aba.deleteRow(n));
  const uniaoNova = new Set(unioes.novos.map(u => u.id)), colPais = pessoas.lida.pos[pessoas.lida.colunas.indexOf('pais')] + 1;
  // 1. pessoas novas, ainda sem os pais quando a união deles também é nova; 2. uniões novas; 3. a ligação que faltou
  const ini = acrescentar_(pessoas.lida.nome, pessoas.lida.colunas, pessoas.lida, pessoas.novos.map(p => uniaoNova.has(p.pais) ? Object.assign({}, p, { pais: '' }) : p));
  acrescentar_(unioes.lida.nome, unioes.lida.colunas, unioes.lida, unioes.novos);
  pessoas.novos.forEach((p, i) => { if (uniaoNova.has(p.pais)) trocar(pessoas, ini + i, colPais, p.pais); });
  // 4. o que mudou em quem já existia; 5. saem as uniões; 6. saem as pessoas
  lista.forEach(m => m.celulas.forEach(x => trocar(m, x.linha, x.col, x.depois)));
  tirar(unioes);
  tirar(pessoas);
  return true;
}

/** A trava não segura quem edita direto na planilha: confere se cada id continua na mesma linha. */ // + NOVO
function conferirLinhas_(m) { // + NOVO
  const alvo = m.celulas.map(x => [x.linha, x.id]).concat(m.fora.map(x => [x.linha, x.antes.id]));
  if (!alvo.length) return;
  const ids = m.lida.aba.getRange(1, m.lida.pos[m.lida.colunas.indexOf('id')] + 1, m.lida.aba.getLastRow(), 1).getDisplayValues();
  if (alvo.some(x => !ids[x[0] - 1] || ids[x[0] - 1][0] !== x[1])) throw new Error('A planilha foi alterada enquanto você salvava. Tente de novo.');
}

/** Acrescenta registros no fim da aba, como texto puro, na ordem das colunas dela. Devolve a primeira linha usada. */ // + NOVO
function acrescentar_(nome, colunas, lida, registros) { // + NOVO
  if (!registros.length) return 0;
  if (!lida.aba) { gravarAba_(nome, colunas, []); lida.aba = planilha_().getSheetByName(nome); }
  const v = registros.map(x => {
    const l = new Array(lida.largura).fill('');
    colunas.forEach((c, i) => { l[lida.pos[i]] = String(x[c] === undefined || x[c] === null ? '' : x[c]).substring(0, 49000); });
    return l;
  });
  const ini = lida.aba.getLastRow() + 1, falta = ini + v.length - 1 - lida.aba.getMaxRows();
  if (falta > 0) lida.aba.insertRowsAfter(lida.aba.getMaxRows(), falta);
  lida.aba.getRange(ini, 1, v.length, lida.largura).setNumberFormat('@').setValues(v);
  return ini;
}

/** Uma linha por campo alterado; cadastro novo ou retirado vai inteiro, para poder ser refeito. */ // + NOVO
function registrarHistorico_(acao, quem, lista) { // + NOVO
  const quando = Utilities.formatDate(new Date(), 'America/Fortaleza', 'dd/MM/yyyy HH:mm:ss');
  const inteiro = x => JSON.stringify(Object.keys(x).reduce((o, c) => { if (x[c]) o[c] = x[c]; return o; }, {}));
  const h = [];
  const anotar = (id, nome, campo, antes, depois) => h.push({ quando: quando, quem: quem, acao: acao, id: id, nome: nome || '', campo: campo, antes: antes, depois: depois });
  lista.forEach(m => {
    m.novos.forEach(x => anotar(x.id, x.nome, '(novo)', '', inteiro(x)));
    m.celulas.forEach(x => anotar(x.id, x.nome, x.campo, x.antes, x.depois));
    m.fora.forEach(x => anotar(x.antes.id, x.antes.nome, '(retirado)', inteiro(x.antes), ''));
  });
  const aba = planilha_().getSheetByName(CONFIG.ABAS.HISTORICO);
  acrescentar_(CONFIG.ABAS.HISTORICO, COL_H_, { aba: aba, largura: COL_H_.length, pos: COL_H_.map((c, i) => i) }, h);
}

/** Grava a aba inteira como texto puro: datas não mudam de formato e nada vira fórmula. */
function gravarAba_(nome, colunas, linhas) {
  const ss = planilha_();
  const aba = ss.getSheetByName(nome) || ss.insertSheet(nome);
  const v = [colunas].concat(linhas.map(l => colunas.map(c => String(l[c] === undefined || l[c] === null ? '' : l[c]).substring(0, 49000))));
  if (aba.getMaxRows() < v.length) aba.insertRowsAfter(aba.getMaxRows(), v.length - aba.getMaxRows());
  if (aba.getMaxColumns() < colunas.length) aba.insertColumnsAfter(aba.getMaxColumns(), colunas.length - aba.getMaxColumns());
  aba.getRange(1, 1, v.length, colunas.length).setNumberFormat('@').setValues(v);
  const sobra = aba.getLastRow() - v.length;
  if (sobra > 0) aba.getRange(v.length + 1, 1, sobra, aba.getLastColumn()).clearContent();
  aba.setFrozenRows(1);
}

function abaTextos_() {
  const ss = planilha_();
  let aba = ss.getSheetByName(CONFIG.ABAS.TEXTOS);
  if (!aba) {
    gravarAba_(CONFIG.ABAS.TEXTOS, COL_T_, []);
    aba = ss.getSheetByName(CONFIG.ABAS.TEXTOS);
  }
  return aba;
}

function pastaFotos_() {
  const id = prop_(CONFIG.PROP_PASTA);
  if (!id) throw new Error(`Cadastre ${CONFIG.PROP_PASTA} em Configurações do projeto > Propriedades do script.`);
  return DriveApp.getFolderById(id);
}

// =============================================================================
//  CÓPIA SEMANAL — planilha inteira, numa pasta particular do Drive // + NOVO
// =============================================================================
/** Liga a cópia no domingo de madrugada e já faz a primeira. Rodar de novo não duplica o gatilho. */ // + NOVO
function ativarCopiaSemanal() { // + NOVO
  exigirDono_();
  apagarGatilhos_('copiarPlanilhaSemanal');
  ScriptApp.newTrigger('copiarPlanilhaSemanal').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).create();
  copiarPlanilhaSemanal();
}

/** Desliga a cópia. As que já existem ficam no Drive. */ // + NOVO
function desativarCopiaSemanal() { // + NOVO
  exigirDono_();
  apagarGatilhos_('copiarPlanilhaSemanal');
}

/** Rotina do gatilho. Se falhar, o erro sobe e o Google avisa por e-mail. */ // + NOVO
function copiarPlanilhaSemanal(e) { // + NOVO
  if (!gatilhoReal_(e, 'copiarPlanilhaSemanal')) exigirDono_();
  return comLog_(copiarPlanilha_);
}

/** Só vão para a lixeira cópias que esta rotina criou: os IDs ficam nas Propriedades do script. */ // + NOVO
function copiarPlanilha_() { // + NOVO
  const props = PropertiesService.getScriptProperties();
  const nome = 'Família em Dia, cópia de ' + Utilities.formatDate(new Date(), 'America/Fortaleza', 'yyyy-MM-dd HH:mm');
  const copia = DriveApp.getFileById(planilha_().getId()).makeCopy(nome, pastaCopias_(props));
  const ids = JSON.parse(prop_(CONFIG.PROP_COPIAS) || '[]').concat(copia.getId());
  props.setProperty(CONFIG.PROP_COPIAS, JSON.stringify(ids)); // anota antes de limpar: se parar aqui, nada se perde
  const antigas = ids.slice(0, -CONFIG.COPIAS_GUARDADAS);
  antigas.forEach(id => {
    try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* já apagada à mão */ }
  });
  props.setProperty(CONFIG.PROP_COPIAS, JSON.stringify(ids.slice(-CONFIG.COPIAS_GUARDADAS)));
  const msg = `Cópia feita. Guardadas: ${Math.min(ids.length, CONFIG.COPIAS_GUARDADAS)}. Para a lixeira: ${antigas.length}.`;
  Logger.log('[OK] ' + msg);
  return { itens: 1, mensagem: msg };
}

/** Criada na primeira vez, ou se a anterior foi apagada. */ // + NOVO
function pastaCopias_(props) { // + NOVO
  const id = prop_(CONFIG.PROP_PASTA_COPIAS);
  try {
    const pasta = id && DriveApp.getFolderById(id);
    if (pasta && !pasta.isTrashed()) return pasta;
  } catch (e) { /* apagada de vez: cria outra */ }
  const nova = DriveApp.createFolder(CONFIG.PASTA_COPIAS);
  props.setProperty(CONFIG.PROP_PASTA_COPIAS, nova.getId());
  return nova;
}

// =============================================================================
//  APOIO
// =============================================================================
/** Se a biblioteca MonitorLog estiver no projeto, registra; se não, só executa. */
function comLog_(fn) {
  if (typeof MonitorLog === 'undefined') return fn();
  return MonitorLog.executar(CONFIG.MONITOR_NOME, fn);
}

function configurarMonitor() { // só se você adicionar a biblioteca MonitorLog
  exigirDono_();
  MonitorLog.configurar();
  MonitorLog.diagnostico();
}

function avisar_(msg) {
  Logger.log('[INFO] ' + msg);
  try { planilha_().toast(msg, 'Árvore', 15); } catch (e) { /* sem tela aberta */ }
}

/** O evento veio de um gatilho agendado neste projeto? O navegador pode inventar o evento. */ // + NOVO
function gatilhoReal_(e, funcao) { // + NOVO
  const uid = e && e.triggerUid; // + NOVO
  if (typeof uid !== 'string' || !uid) return false; // + NOVO
  return ScriptApp.getProjectTriggers().some(t => t.getUniqueId() === uid && t.getHandlerFunction() === funcao); // + NOVO
} // + NOVO

function apagarGatilhos_(funcao) {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === funcao) ScriptApp.deleteTrigger(t); });
}

/** Confere pasta, abas e serviço de OCR sem alterar nada. */
function diagnosticar() {
  exigirDono_();
  const linhas = [];
  Object.keys(CONFIG.ABAS).forEach(k => {
    const aba = planilha_().getSheetByName(CONFIG.ABAS[k]);
    linhas.push(aba ? `[OK] ${CONFIG.ABAS[k]}: ${Math.max(aba.getLastRow() - 1, 0)} linha(s)` : `[AVISO] aba ${CONFIG.ABAS[k]} não existe`);
  });
  try {
    const it = pastaFotos_().getFiles();
    let ok = 0, fora = 0;
    while (it.hasNext()) { if (CONFIG.NOME_FOTO.test(it.next().getName())) ok++; else fora++; }
    linhas.push(`[OK] pasta de fotos: ${ok} com nome certo, ${fora} fora do padrão`);
  } catch (e) { linhas.push('[ERRO] pasta de fotos: ' + e.message); }
  linhas.push(typeof Drive !== 'undefined' ? '[OK] serviço Drive ligado' : '[ERRO] ligue o serviço avançado Drive');
  const msg = linhas.join('\n');
  Logger.log(msg);
  try { SpreadsheetApp.getUi().alert('Diagnóstico', msg, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { /* executado pelo editor */ }
  return msg;
}
