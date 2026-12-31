// Tela Descendentes: ramos que abrem aos poucos, para não montar milhares de linhas de uma vez.
import { esc } from '../util.js';
import { contarDescendentes, filhosDaPessoa, outro } from '../calculos.js';

export function telaDescendentes(arv, foco) {
  const n = contarDescendentes(arv, foco);
  return `<h2>Descendentes de ${esc(arv.P[foco].nome)}</h2>
    <p class="aviso">${n > 1 ? n + ' descendentes. Toque na seta para abrir cada ramo.' : n ? '1 descendente.' : 'Nenhum descendente na árvore ainda.'}</p>${n ? ramo(arv, foco, true) : ''}`;
}

function ramo(arv, id, aberto) {
  const p = arv.P[id], filhos = filhosDaPessoa(arv, id);
  const conjuges = (arv.unioesDe[id] || []).map(k => arv.P[outro(arv.U[k], id)]).filter(Boolean).map(c => c.nome).join(', ');
  const linha = `<button class="link" data-ir="${esc(id)}">${esc(p.nome)}</button> <small>${esc([p.nasc, conjuges && 'com ' + conjuges].filter(Boolean).join(' · '))}</small>`;
  if (!filhos.length) return `<div class="folha">${linha}</div>`;
  return `<details data-ramo="${esc(id)}"${aberto ? ' open data-ok' : ''}><summary>${linha} <small>(${filhos.length})</small></summary>${aberto ? filhos.map(f => ramo(arv, f)).join('') : ''}</details>`;
}

/** Monta os filhos de um ramo na primeira vez em que ele é aberto. */
export function abrirRamo(arv, d) {
  if (!d.dataset?.ramo || 'ok' in d.dataset || !d.open) return;
  d.dataset.ok = '';
  d.insertAdjacentHTML('beforeend', filhosDaPessoa(arv, d.dataset.ramo).map(f => ramo(arv, f)).join(''));
}
