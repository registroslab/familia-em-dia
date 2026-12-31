// Primeira tela: endereço da API e código. Ficam só neste aparelho.
import { $, esc, lembrar, semSigla } from '../util.js';

/** Só aceita o Apps Script do Google, para o código não ir parar em outro lugar. */
export function enderecoValido(texto, pagina = location) {
  let u;
  try { u = new URL(texto); } catch { return false; }
  const previa = ['localhost', '127.0.0.1'].includes(pagina.hostname) && u.origin === pagina.origin; // npm run previa:app
  return previa || (u.origin === 'https://script.google.com' && /^\/macros\/s\/[\w-]+\/exec$/.test(u.pathname) && !u.search);
}

export function telaConectar(entrar, erroInicial = '') {
  $('#tela').innerHTML = `<form class="entrada"><div class="marca"><img src="icones/icone.svg" alt=""><h2>Família em Dia</h2></div>
    <p class="aviso">Informe os dois dados que você recebeu da família. Eles ficam guardados só neste aparelho.</p>
    <label>Endereço da API<input name="api" type="url" required value="${esc(lembrar('api'))}" placeholder="https://script.google.com/…/exec" autocomplete="off"></label>
    <label>Código de acesso<input name="codigo" type="password" required autocomplete="off" autocapitalize="none" spellcheck="false"></label>
    <button type="button" class="texto" data-mostrar>Mostrar código</button>
    <label>Seu nome (opcional)<input name="quem" maxlength="60" value="${esc(lembrar('quem'))}" autocomplete="off"></label>
    <p class="aviso"><small>O nome aparece no histórico quando você altera a árvore.</small></p>
    <p class="erro" role="alert"${erroInicial ? '' : ' hidden'}>${esc(erroInicial)}</p>
    <div class="acoes"><button class="bt forte">Entrar</button></div></form>`;
  const f = $('#tela form'), erro = f.querySelector('.erro'), botao = f.querySelector('.forte'), mostrar = f.querySelector('[data-mostrar]');
  mostrar.onclick = () => {
    const esconder = f.elements.codigo.type === 'text';
    f.elements.codigo.type = esconder ? 'password' : 'text';
    mostrar.textContent = esconder ? 'Mostrar código' : 'Esconder código';
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, x.trim()]));
    erro.hidden = true;
    botao.disabled = true;
    botao.textContent = 'Entrando…';
    try {
      if (!enderecoValido(v.api)) throw new Error('Confira o endereço: ele começa com https://script.google.com/macros/s/ e termina com /exec.');
      await entrar(v);
    } catch (x) {
      erro.textContent = semSigla(x);
      erro.hidden = false;
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  };
}
