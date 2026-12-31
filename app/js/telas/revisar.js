// Tela Revisar: possíveis cadastros repetidos e dúvidas de leitura do livro.
import { esc } from '../util.js';
import { fonte, repetidos, resumo } from '../calculos.js';

export function telaRevisar(arv) {
  const pares = repetidos(arv), duvidas = arv.ordem.filter(i => arv.P[i].conferir);
  const pessoa = (i, texto) => `<div><button class="link" data-ir="${esc(i)}">${esc(arv.P[i].nome)}</button><br><small>${esc(texto)}</small></div>`;
  const nada = '<p class="aviso">Nada por aqui.</p>';
  return `<h2>Revisar</h2>
    <section class="familia"><h3>Podem ser a mesma pessoa (${pares.length})</h3><p class="aviso">Nome igual não basta: confira pais, cônjuge e páginas antes de juntar.</p>
    <div class="colunas">${pares.map(x => `<div class="item"><div class="par">${x.map(i => pessoa(i, resumo(arv, i))).join('')}</div>${arv.edita ? `<button class="bt" data-juntar="${esc(x.join('|'))}">É a mesma pessoa</button>` : ''}</div>`).join('') || nada}</div></section>
    <section class="familia"><h3>Leitura a conferir no livro (${duvidas.length})</h3>
    <div class="colunas">${duvidas.map(i => `<div class="item">${pessoa(i, [arv.P[i].conferir, fonte(arv, arv.P[i].paginas)].filter(Boolean).join(' · '))}</div>`).join('') || nada}</div></section>`;
}
