// Janelas de incluir, editar e remover. "salvar(acao, dados)" grava e atualiza a árvore.
import { $, esc, lembrar, semSigla } from './util.js';
import { outro, parentescoEntre, procurar, resumo } from './calculos.js';
import { VERSAO } from './versao.js';

const CAMPOS = ['nome', 'nasc', 'falec', 'local', 'notas'];
const DATA = 'placeholder="dd/mm/aaaa ou só o ano" autocomplete="off"';
const entrada = (rotulo, nome, valor, mais = 'autocomplete="off"') => `<label>${rotulo}<input name="${nome}" value="${esc(valor)}" ${mais}></label>`;
const sugestoes = s => `<input type="hidden" name="existente${s}"><div class="lista" data-sug="${s}" hidden></div>`;
const ficha = (p, comSugestao) => entrada('Nome completo', 'nome', p.nome) + (comSugestao ? sugestoes('') : '')
  + entrada('Nascimento', 'nasc', p.nasc, DATA) + entrada('Falecimento', 'falec', p.falec, DATA) + entrada('Local de nascimento', 'local', p.local)
  + `<label>Observações<textarea name="notas" rows="2" maxlength="500">${esc(p.notas)}</textarea></label>`;
const pegar = (v, s = '') => Object.fromEntries(CAMPOS.map(c => [c, v[c + s]]));

export const linhaBusca = (arv, i) => `<button type="button" data-id="${esc(i)}">${esc(arv.P[i].nome)}<br><small>${esc(resumo(arv, i))}</small></button>`;

function abrir(arv, titulo, corpo, enviar, botao = 'Salvar', classe = 'forte') {
  const j = $('#janela');
  j.innerHTML = `<form><h2 id="janela-titulo">${esc(titulo)}</h2>${corpo}<p class="erro" role="alert" hidden></p>
    <div class="acoes"><button class="bt ${classe}">${botao}</button><button type="button" class="bt" data-fechar>Cancelar</button></div></form>`;
  const f = j.querySelector('form'), forte = f.querySelector('.acoes button'), erro = f.querySelector('.erro');
  // Quem já está na árvore entra como está: os outros campos não se aplicam
  const travar = (s, sim) => CAMPOS.slice(1).forEach(c => { const e = f.elements[c + s]; if (e) e.disabled = sim; });

  f.oninput = e => {
    const s = /^nome(2?)$/.exec(e.target.name || '')?.[1], sug = s !== undefined && f.querySelector(`[data-sug="${s}"]`);
    if (!sug) return;
    f.elements['existente' + s].value = '';
    travar(s, false);
    const l = procurar(arv, e.target.value, 6);
    sug.hidden = !l.length;
    sug.innerHTML = l.length ? '<p><small>Já está na árvore? Toque para usar:</small></p>' + l.map(i => linhaBusca(arv, i)).join('') : '';
  };
  f.onclick = e => {
    if (e.target.closest('[data-fechar]')) { j.close(); return; }
    const b = e.target.closest('[data-id]');
    if (!b) return;
    const sug = b.closest('[data-sug]'), s = sug.dataset.sug, id = b.dataset.id;
    f.elements['existente' + s].value = id;
    f.elements['nome' + s].value = arv.P[id].nome;
    travar(s, true);
    sug.innerHTML = `<p>Vai usar o cadastro existente. <small>${esc(resumo(arv, id))}</small></p>`;
  };
  let salvando = false;
  j.oncancel = e => { if (salvando) e.preventDefault(); };
  f.onsubmit = async e => {
    e.preventDefault();
    if (salvando) return;
    const v = Object.fromEntries(new FormData(f)), botoes = f.querySelectorAll('.acoes button');
    salvando = true;
    botoes.forEach(b => { b.disabled = true; });
    forte.textContent = 'Salvando…';
    erro.hidden = true;
    try {
      await enviar(v);
      j.close();
    } catch (x) {
      erro.textContent = semSigla(x);
      erro.hidden = false;
      botoes.forEach(b => { b.disabled = false; });
      forte.textContent = botao;
    }
    salvando = false;
  };
  if (!j.open) j.showModal();
}

export function formAdicionar(arv, id, tipo, salvar) {
  const nome = arv.P[id].nome;
  if (tipo === 'pais') {
    const curto = (s, r) => `<fieldset><legend>${r}</legend>${entrada('Nome completo', 'nome' + s, '')}${sugestoes(s)}${entrada('Nascimento', 'nasc' + s, '', DATA)}</fieldset>`;
    abrir(arv, 'Pais de ' + nome, curto('', 'Pai') + curto('2', 'Mãe'),
      v => salvar('adicionarParente', { tipo, id, nova: pegar(v), existente: v.existente, nova2: pegar(v, '2'), existente2: v.existente2 }));
    return;
  }
  const us = arv.unioesDe[id] || [];
  const comQuem = tipo !== 'filho' ? '' : `<label>Com quem<select name="uniao">${us.map(k => `<option value="${esc(k)}">${esc(arv.P[outro(arv.U[k], id)]?.nome || 'Outro genitor não informado')}</option>`).join('')}
    <option value="">${us.length ? 'Outra pessoa, não informada' : 'Não informado (cadastre o cônjuge antes, se quiser)'}</option></select></label>`;
  const casamento = tipo === 'conjuge' ? entrada('Data do casamento', 'data', '', DATA) : '';
  const titulo = { filho: 'Novo filho ou filha de ', conjuge: 'Cônjuge de ', irmao: 'Novo irmão ou irmã de ' }[tipo] + nome;
  abrir(arv, titulo, comQuem + ficha({}, true) + casamento,
    v => salvar('adicionarParente', { tipo, id, uniao: v.uniao, nova: pegar(v), existente: v.existente, data: v.data }));
}

export function formEditar(arv, id, salvar) {
  const p = arv.P[id];
  abrir(arv, 'Editar', ficha(p), async v => {
    // Só vai o que mudou, para não desfazer o que outra pessoa alterou nesse meio-tempo
    const mudou = CAMPOS.filter(c => v[c].trim() !== p[c].trim());
    if (mudou.length) await salvar('salvarPessoa', { id, nome: v.nome, ...Object.fromEntries(mudou.map(c => [c, v[c]])) });
  });
}

export function formRemover(arv, id, salvar) {
  abrir(arv, 'Remover ' + arv.P[id].nome, '<p>O cadastro sai da árvore. Isso não pode ser desfeito pelo aplicativo.</p>',
    () => salvar('removerPessoa', { id }), 'Remover', 'perigo');
}

/** O servidor mantém o primeiro cadastro e completa com o segundo só o que estiver vazio. */
export function formJuntar(arv, fica, sai, salvar) {
  const linha = (rotulo, i) => `<p><b>${rotulo}:</b> ${esc(arv.P[i].nome)}<br><small>${esc(resumo(arv, i))}</small></p>`;
  abrir(arv, 'Juntar os dois cadastros?', linha('Fica', fica) + linha('Sai', sai)
    + '<p>Os casamentos e filhos dos dois ficam em um só. O que só o segundo tiver passa para o primeiro; quando os dois tiverem o mesmo campo preenchido, vale o do primeiro. Isso não pode ser desfeito pelo aplicativo.</p>',
  () => salvar('mesclarPessoas', { fica, sai }), 'Juntar');
}

/** Só consulta: escolhe outra pessoa e mostra o que ela é de quem está em foco. */
export function formParentesco(arv, id) {
  const j = $('#janela');
  j.innerHTML = `<form><h2 id="janela-titulo">Parentesco com ${esc(arv.P[id].nome)}</h2>
    ${entrada('Outra pessoa', 'outra', '', 'type="search" placeholder="Nome de quem está na árvore" autocomplete="off"')}
    <div class="lista" hidden></div><p class="laco" role="status"></p>
    <div class="acoes"><button type="button" class="bt" data-fechar>Fechar</button></div></form>`;
  const f = j.querySelector('form'), lista = f.querySelector('.lista'), laco = f.querySelector('.laco');
  f.onsubmit = e => e.preventDefault();
  f.oninput = e => {
    const texto = e.target.value, l = procurar(arv, texto, 9).filter(i => i !== id).slice(0, 8);
    laco.textContent = '';
    lista.hidden = texto.trim().length < 2;
    lista.innerHTML = l.map(i => linhaBusca(arv, i)).join('') || '<p>Ninguém com esse nome.</p>';
  };
  f.onclick = e => {
    if (e.target.closest('[data-fechar]')) { j.close(); return; }
    const b = e.target.closest('[data-id]');
    if (!b) return;
    lista.hidden = true;
    f.elements.outra.value = arv.P[b.dataset.id].nome;
    laco.textContent = parentescoEntre(arv, id, b.dataset.id) + '.';
  };
  j.oncancel = null;
  if (!j.open) j.showModal();
}

export function formAparelho(arv, atualizada, enviar) {
  abrir(arv, 'Ajustes', `<dl><div><dt>Seu código</dt><dd>${arv.edita ? 'Consulta e altera' : 'Só consulta'}</dd></div>
    <div><dt>Árvore guardada</dt><dd>${esc(atualizada)}</dd></div><div><dt>Pessoas</dt><dd>${arv.ordem.length}</dd></div></dl>
    ${entrada('Seu nome (opcional)', 'quem', lembrar('quem'), 'maxlength="60" autocomplete="off"')}<p><small>Aparece no histórico quando você altera a árvore.</small></p>
    <dl><div><dt>Versão</dt><dd>${esc(VERSAO)}</dd></div></dl>
    <button type="button" class="bt perigo sair" data-sair>Sair deste aparelho</button>`, enviar);
}

export function formSair(arv, sair) {
  abrir(arv, 'Sair deste aparelho?', '<p>A árvore, o endereço e o código de acesso são apagados deste aparelho. A planilha não muda. Para entrar de novo, você vai precisar do endereço e do código.</p>', sair, 'Sair', 'perigo');
}
