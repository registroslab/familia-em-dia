// Tela Família: a pessoa, os pais, os casamentos com os filhos e os irmãos.
import { esc } from '../util.js';
import { fonte, nomeCompleto, outro, parentesco, vida } from '../calculos.js';

export function cartao(arv, id, eu, extra) {
  const p = arv.P[id];
  return `<button class="p${id === eu ? ' eu' : ''}" data-ir="${esc(id)}"><b>${esc(nomeCompleto(p))}</b><small>${esc([extra, vida(p)].filter(Boolean).join(' · '))}</small></button>`;
}

export function telaFamilia(arv, foco, eu) {
  const uPais = arv.U[arv.P[foco].pais];
  const irmaos = uPais ? (arv.filhosDe[uPais.id] || []).filter(i => i !== foco) : [];
  const familia = (arv.unioesDe[foco] || []).map(k => casamento(arv, k, foco, eu)).join('')
    + (irmaos.length ? `<section class="familia"><h3>Irmãos</h3><div class="grade">${irmaos.map(i => cartao(arv, i, eu)).join('')}</div></section>` : '');
  return `<div class="painel"><div>${pais(arv, uPais, eu)}${pessoa(arv, foco, eu, uPais)}</div>
    <div>${familia || '<section class="familia"><p class="aviso">Nenhum cônjuge, filho ou irmão na árvore ainda.</p></section>'}</div></div>`;
}

function pais(arv, uPais, eu) {
  const l = uPais ? [uPais.a, uPais.b].filter(i => arv.P[i]) : [];
  if (l.length) return `<div class="casal${l.length < 2 ? ' unica' : ''}">${l.map(i => cartao(arv, i, eu, 'pai ou mãe')).join('')}</div>`;
  return !uPais && arv.edita ? '<div class="casal unica"><button class="p vaga" data-add="pais">Adicionar os pais</button></div>' : '';
}

function pessoa(arv, id, eu, temPais) {
  const p = arv.P[id], laco = id === eu ? 'Você' : parentesco(arv, eu, id);
  const linha = [vida(p), p.local].filter(Boolean).join(' · ');
  const botoes = [
    arv.edita && '<button class="bt forte" data-add="filho">Adicionar filho</button><button class="bt" data-add="conjuge">Adicionar cônjuge</button>',
    arv.edita && temPais && '<button class="bt" data-add="irmao">Adicionar irmão</button>',
    arv.edita && '<button class="bt" data-editar>Editar</button>',
    '<button class="bt" data-parentesco>Parentesco com…</button>',
    id !== eu && '<button class="bt" data-eu>Este sou eu</button>',
    arv.edita && p.origem !== 'Livro' && '<button class="bt perigo" data-remover>Remover</button>'
  ].filter(Boolean).join('');
  return `<section class="foco"><h2>${esc(nomeCompleto(p))}</h2>
    ${linha ? `<small>${esc(linha)}</small>` : ''}
    ${laco ? `<p class="laco">${esc(laco)}</p>` : ''}
    ${p.notas ? `<p>${esc(p.notas)}</p>` : ''}
    <p><small>${p.paginas ? 'Fonte: ' + esc(fonte(arv, p.paginas)) : 'Incluído pela família'}</small></p>
    ${p.conferir ? `<p><small>A conferir: ${esc(p.conferir)}</small></p>` : ''}
    ${botoes ? `<div class="acoes">${botoes}</div>` : ''}</section>`;
}

function casamento(arv, k, foco, eu) {
  const u = arv.U[k], c = outro(u, foco), filhos = arv.filhosDe[k] || [];
  const titulo = (c ? 'Casamento' : 'Filhos') + (u.ordem ? ` (${u.ordem}º)` : '') + (u.data ? ` em ${u.data}` : '') + (u.lugar ? `, ${u.lugar}` : '');
  return `<section class="familia"><h3>${esc(titulo)}</h3>
    ${arv.P[c] ? `<div class="casal unica">${cartao(arv, c, eu, 'cônjuge')}</div>` : ''}
    ${filhos.length ? `<div class="grade">${filhos.map(i => cartao(arv, i, eu, 'filho ou filha')).join('')}</div>` : ''}</section>`;
}
