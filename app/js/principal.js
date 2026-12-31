// Ponto de partida: carrega a árvore, troca de tela e atende os toques.
import { $, esc, esquecerTudo, guardar, lembrar, recado, semSigla } from './util.js';
import { criarApi, montarArvore } from './dados.js';
import { apagarArvore, guardarArvore, lerGuardada } from './aparelho.js';
import { procurar } from './calculos.js';
import { formAdicionar, formAparelho, formEditar, formJuntar, formParentesco, formRemover, formSair, linhaBusca } from './formularios.js';
import { telaConectar } from './telas/conectar.js';
import { telaFamilia } from './telas/familia.js';
import { desmontarOrganograma, montarOrganograma, telaOrganograma } from './telas/organograma.js';
import { telaAntepassados } from './telas/antepassados.js';
import { abrirRamo, telaDescendentes } from './telas/descendentes.js';
import { telaRevisar } from './telas/revisar.js';

const TELAS = { familia: telaFamilia, organograma: telaOrganograma, acima: telaAntepassados, abaixo: telaDescendentes, revisar: telaRevisar };
const ESPERA_MS = 5 * 60 * 1000; // ao voltar para o aplicativo, confere se a árvore mudou no máximo a cada 5 min
let arv = null, foco = '', eu = '', aba = 'familia', pedir = null, atualizadaEm = 0, conferidaEm = 0;
let vez = 0; // cada leitura ou gravação nova invalida a resposta de uma leitura mais antiga

const ligar = (endereco, codigo) => criarApi({ endereco, codigo, quem: () => lembrar('quem') });

// ===== Carregar e gravar =====
async function iniciar() {
  if (!lembrar('api') || !lembrar('codigo')) { desligado(); return; }
  pedir = ligar(lembrar('api'), lembrar('codigo'));
  $('#tela').innerHTML = '<p class="aviso">Carregando a árvore…</p>';
  const guardada = await lerGuardada();
  if (guardada) {
    try { receber(guardada.valor, guardada.em); lerEndereco(); } catch { arv = null; /* guardada com defeito: baixa de novo */ }
  }
  await atualizar();
}

/** Baixa a árvore só se ela mudou. Sem internet, fica a que está guardada. */
async function atualizar() {
  const minha = ++vez;
  try {
    const igual = arv?.versao && await pedir('versao') === arv.versao;
    if (minha !== vez) return;
    if (!igual) {
      const valor = await pedir('dados');
      if (minha !== vez) return;
      const primeira = !arv;
      receber(valor);
      guardarArvore(valor);
      if (primeira) lerEndereco(); else redesenhar();
    }
    conferidaEm = Date.now();
    situar('');
  } catch (e) {
    if (minha !== vez) return;
    if (e.message.startsWith('CODIGO:')) { // o código foi trocado: este aparelho não pode mais ver a árvore
      await apagarArvore().catch(() => { });
      desligado(semSigla(e));
    } else if (arv) situar(`${e.semRede ? 'Sem conexão com a árvore.' : semSigla(e)} Mostrando a que foi guardada em ${quando()}.`);
    else $('#tela').innerHTML = `<p class="erro">${esc(semSigla(e))}</p><div class="acoes"><button class="bt forte" data-recarregar>Tentar de novo</button></div>`;
  }
}

function desligado(erro) {
  vez++;
  arv = null;
  situar('');
  $('#janela').close();
  desmontarOrganograma();
  document.body.classList.add('desligado');
  telaConectar(async v => {
    const api = ligar(v.api, v.codigo);
    guardar('quem', v.quem);
    const valor = await api('dados');
    guardar('api', v.api);
    guardar('codigo', v.codigo);
    pedir = api;
    vez++;
    receber(valor);
    guardarArvore(valor);
    conferidaEm = Date.now();
    lerEndereco();
  }, erro);
}

function receber(valor, em = Date.now()) {
  arv = montarArvore(valor);
  atualizadaEm = em;
  eu = arv.P[lembrar('eu')] ? lembrar('eu') : '';
  document.body.classList.remove('desligado');
}

async function salvar(acao, dados) {
  vez++;
  const valor = await pedir(acao, dados);
  vez++;
  if (acao === 'mesclarPessoas' && eu === dados.sai) guardar('eu', dados.fica);
  receber(valor);
  guardarArvore(valor);
  situar('');
  redesenhar();
  recado('Salvo.');
}

async function sair() {
  vez++;
  await apagarArvore();
  esquecerTudo();
  location.replace(location.pathname);
}

const quando = () => new Date(atualizadaEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
function situar(texto) {
  $('#situacao').hidden = !texto;
  $('#situacao span').textContent = texto;
}

// ===== Navegação: cada passo entra no histórico, e o "voltar" do celular funciona =====
function redesenhar() {
  const [, a, id] = location.hash.split('/');
  aba = Object.hasOwn(TELAS, a) ? a : 'familia';
  foco = arv.P[id] ? id : arv.P[foco] ? foco : eu || arv.ordem[0] || '';
  history.replaceState(null, '', `#/${aba}/${foco}`); // a primeira tela também precisa de endereço, para o "voltar" chegar nela
  desenhar();
}
function lerEndereco() {
  if (!arv) return;
  redesenhar();
  scrollTo(0, 0);
}
function ir(id, tela = aba === 'revisar' ? 'familia' : aba) { location.hash = `#/${tela}/${id}`; }

function desenhar() {
  document.querySelectorAll('nav button').forEach(b => {
    b.classList.toggle('ativa', b.dataset.aba === aba);
    if (b.dataset.aba === aba) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  desmontarOrganograma();
  $('#tela').innerHTML = foco ? TELAS[aba](arv, foco, eu) : '<p class="aviso">A árvore ainda está vazia.</p>';
  if (foco && aba === 'organograma') montarOrganograma(arv, foco, eu);
}

// ===== Busca =====
const fecharBusca = () => { $('#achados').hidden = true; };
$('#busca').oninput = e => {
  const curta = e.target.value.trim().length < 2;
  $('#achados').hidden = curta || !arv;
  if (curta || !arv) return;
  $('#achados').innerHTML = procurar(arv, e.target.value, 40).map(i => linhaBusca(arv, i)).join('') || '<p>Ninguém com esse nome.</p>';
};
$('#busca').onfocus = e => e.target.oninput(e);
$('.busca').onkeydown = e => { if (e.key === 'Escape') fecharBusca(); };
$('#achados').onclick = e => {
  const b = e.target.closest('[data-id]');
  if (!b) return;
  fecharBusca();
  $('#busca').value = '';
  ir(b.dataset.id);
};

// ===== Toques =====
document.addEventListener('click', e => {
  if (!e.target.closest('.busca')) fecharBusca();
  const d = e.target.closest('nav button, main button, #aparelho, #situacao button, dialog [data-sair]')?.dataset;
  if (!d) return;
  if ('recarregar' in d) { if (arv) atualizar(); else iniciar(); }
  if (!arv) return;
  if (d.aba) ir(foco, d.aba);
  else if (d.ir) { e.preventDefault(); ir(d.ir); }
  else if (d.familia) ir(d.familia, 'familia');
  else if (d.add) formAdicionar(arv, foco, d.add, salvar);
  else if ('editar' in d) formEditar(arv, foco, salvar);
  else if ('remover' in d) formRemover(arv, foco, salvar);
  else if (d.juntar) formJuntar(arv, ...d.juntar.split('|'), salvar);
  else if ('parentesco' in d) formParentesco(arv, foco);
  else if ('eu' in d) { eu = foco; guardar('eu', eu); desenhar(); recado('Pronto: agora a árvore mostra o parentesco com você.'); }
  else if ('aparelho' in d) formAparelho(arv, quando(), async v => { guardar('quem', v.quem.trim()); recado('Salvo.'); });
  else if ('sair' in d) formSair(arv, sair);
});
document.addEventListener('toggle', e => { if (arv) abrirRamo(arv, e.target); }, true);
addEventListener('hashchange', lerEndereco);
addEventListener('online', () => { if (arv) atualizar(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && arv && Date.now() - conferidaEm > ESPERA_MS) atualizar(); });
// Saiu em outra janela: esta também não pode continuar mostrando a árvore
addEventListener('storage', e => { if (arv && !lembrar('codigo')) location.reload(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
iniciar();
