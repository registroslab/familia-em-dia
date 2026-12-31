// Tela Antepassados: uma faixa por geração.
import { esc } from '../util.js';
import { geracoes } from '../calculos.js';
import { cartao } from './familia.js';

const NOMES = ['Pais', 'Avós', 'Bisavós', 'Trisavós', 'Tetravós'];

export function telaAntepassados(arv, foco, eu) {
  const niveis = geracoes(arv, foco);
  return `<h2>Antepassados de ${esc(arv.P[foco].nome)}</h2>`
    + (niveis.map((l, n) => `<section class="familia"><h3>${NOMES[n] || n + 1 + ' gerações acima'}</h3><div class="grade">${l.map(x => cartao(arv, x.id, eu, x.caminhos > 1 ? `por ${x.caminhos} caminhos` : '')).join('')}</div></section>`).join('')
      || '<p class="aviso">Os pais desta pessoa ainda não estão na árvore.</p>');
}
