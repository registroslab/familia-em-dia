// Contas sobre a árvore: parentesco, busca e resumos. Nada aqui mexe na tela.
import { semAcento } from './util.js';

const ACIMA = ['', 'pai ou mãe', 'avô ou avó', 'bisavô ou bisavó', 'trisavô ou trisavó', 'tetravô ou tetravó'];
const ABAIXO = ['', 'filho ou filha', 'neto ou neta', 'bisneto ou bisneta', 'trineto ou trineta', 'tetraneto ou tetraneta'];

const MIN_NOMES = 4; // nome curto se repete demais para servir de indício de cadastro repetido

export const outro = (u, id) => (u.a === id ? u.b : u.a);

export function paisDe(arv, id) {
  const u = arv.U[arv.P[id]?.pais];
  return u ? [u.a, u.b].filter(i => arv.P[i]) : [];
}

/** Distância até cada antepassado, pelo caminho mais curto. A própria pessoa conta como 0. */
export function subir(arv, id) {
  const d = Object.create(null), fila = [id];
  d[id] = 0;
  for (const x of fila) paisDe(arv, x).forEach(i => { if (d[i] === undefined) { d[i] = d[x] + 1; fila.push(i); } });
  return d;
}

export const saoCasados = (arv, x, y) => (arv.unioesDe[x] || []).some(k => outro(arv.U[k], x) === y);

/**
 * O que "para" é de "de", em uma frase. As famílias casaram entre si: quem é cônjuge e também
 * parente aparece com os dois laços.
 */
export function parentesco(arv, de, para) {
  if (!arv.P[de] || !arv.P[para] || de === para) return '';
  const nome = arv.P[para].nome.split(' ')[0], casados = saoCasados(arv, de, para), m = maisPerto(arv, de, para);
  if (!m) return casados ? `${nome} é seu cônjuge` : 'Sem parentesco encontrado com você nos dados atuais';
  const { a, b, comum } = m, comeco = casados ? `${nome} é seu cônjuge e também ` : `${nome} é `;
  if (!b) return comeco + 'seu antepassado: ' + (ACIMA[a] || a + ' gerações acima');
  if (!a) return (casados ? comeco : nome + ' ') + 'descende de você: ' + (ABAIXO[b] || b + ' gerações abaixo');
  if (a === 1 && b === 1) return comeco + 'seu irmão ou sua irmã';
  if (a === 1) return comeco + 'seu sobrinho ou sobrinha' + (b > 2 ? `, ${b - 1} gerações abaixo` : '');
  if (b === 1) return comeco + 'irmão ou irmã de seu ' + (ACIMA[a - 1] || 'antepassado');
  const dif = Math.abs(a - b);
  return (casados ? comeco + 'primo' : 'Primo') + ` ou prima de ${Math.min(a, b) - 1}º grau`
    + (dif ? `, com ${dif} ${dif > 1 ? 'gerações' : 'geração'} de diferença` : '')
    + ` (antepassado em comum: ${arv.P[comum].nome})`;
}

/** O mesmo laço, entre duas pessoas quaisquer: o que "para" é de "de", com os dois nomes por extenso. */
export function parentescoEntre(arv, de, para) {
  if (!arv.P[de] || !arv.P[para] || de === para) return '';
  const X = arv.P[para].nome, Y = arv.P[de].nome, casados = saoCasados(arv, de, para), m = maisPerto(arv, de, para);
  if (!m) return casados ? `${X} é cônjuge de ${Y}` : `Sem parentesco encontrado entre ${Y} e ${X} nos dados atuais`;
  const { a, b, comum } = m, longe = (n, lado) => `${n} gerações ${lado}`;
  let laco;
  if (!b) laco = ACIMA[a] || 'antepassado, ' + longe(a, 'acima') + ',';
  else if (!a) laco = ABAIXO[b] || 'descendente, ' + longe(b, 'abaixo') + ',';
  else if (a === 1 && b === 1) laco = 'irmão ou irmã';
  else if (a === 1) laco = 'sobrinho ou sobrinha' + (b > 2 ? ` (${longe(b - 1, 'abaixo')})` : '');
  else if (b === 1) laco = 'tio ou tia' + (a > 2 ? ` (${longe(a - 1, 'acima')})` : '');
  else {
    const dif = Math.abs(a - b);
    laco = `primo ou prima de ${Math.min(a, b) - 1}º grau` + (dif ? `, com ${dif} ${dif > 1 ? 'gerações' : 'geração'} de diferença,` : '');
  }
  return `${X} é ${casados ? 'cônjuge e também ' : ''}${laco} de ${Y}` + (a && b ? ` (antepassado em comum: ${arv.P[comum].nome})` : '');
}

function maisPerto(arv, de, para) {
  const A = subir(arv, de), B = subir(arv, para);
  let m = null;
  for (const i in A) if (B[i] !== undefined && (!m || A[i] + B[i] < m.a + m.b)) m = { a: A[i], b: B[i], comum: i };
  return m;
}

export function procurar(arv, texto, max) {
  if (texto.trim().length < 2) return [];
  const partes = semAcento(texto).split(/\s+/).filter(Boolean), achados = [];
  for (const i of arv.ordem) {
    if (partes.every(x => arv.P[i].busca.includes(x))) achados.push(i);
    if (achados.length === max) break;
  }
  return achados;
}

export const vida = p => [p.nasc && 'n. ' + p.nasc, p.falec && 'f. ' + p.falec].filter(Boolean).join(' · ');
export const nomeCompleto = p => (p.titulo ? p.titulo + ' ' : '') + p.nome;

/** Páginas dos livros. "N" na frente é o segundo livro. */
export function fonte(arv, paginas) {
  const l = String(paginas || '').split(',').map(x => x.trim()).filter(Boolean);
  const n = l.filter(x => x[0] === 'N').map(x => x.slice(1)), p = l.filter(x => x[0] !== 'N');
  return [p.length && (arv.livros[0] || 'Livro 1') + ', p. ' + p.join(', '), n.length && (arv.livros[1] || 'Livro 2') + ', p. ' + n.join(', ')].filter(Boolean).join(' · ');
}

/** Linha que ajuda a separar pessoas de mesmo nome. */
export function resumo(arv, id) {
  const p = arv.P[id], pais = paisDe(arv, id).map(i => arv.P[i].nome).join(' e ');
  const conjuges = (arv.unioesDe[id] || []).map(k => arv.P[outro(arv.U[k], id)]).filter(Boolean).map(x => x.nome).join(', ');
  return [vida(p), pais && 'filho(a) de ' + pais, conjuges && 'cônjuge: ' + conjuges, fonte(arv, p.paginas)].filter(Boolean).join(' · ');
}

/** Uma lista por geração acima: [{ id, caminhos }]. O mesmo antepassado pode vir por vários caminhos. */
export function geracoes(arv, id, max = 15) {
  const niveis = [];
  let nivel = new Map([[id, 1]]);
  while (niveis.length < max) {
    const acima = new Map();
    nivel.forEach((n, x) => paisDe(arv, x).forEach(i => acima.set(i, (acima.get(i) || 0) + n)));
    if (!acima.size) break;
    niveis.push([...acima].map(([i, caminhos]) => ({ id: i, caminhos })));
    nivel = acima;
  }
  return niveis;
}

export const filhosDaPessoa = (arv, id) => (arv.unioesDe[id] || []).flatMap(k => arv.filhosDe[k] || []);

/** Quantos descendentes, contando cada pessoa uma vez só. */
export function contarDescendentes(arv, id) {
  const vistos = new Set(), fila = [id];
  while (fila.length) filhosDaPessoa(arv, fila.pop()).forEach(f => { if (!vistos.has(f)) { vistos.add(f); fila.push(f); } });
  return vistos.size;
}

/** Pares que podem ser a mesma pessoa: nome igual, mesmo com grafia antiga, e nada que os separe. */
export function repetidos(arv) {
  const grupos = new Map(), pares = [];
  arv.ordem.forEach(i => {
    const n = arv.P[i].busca.replace(/\b(de|da|do|dos|das|e)\b/g, '').replace(/th/g, 't').replace(/ph/g, 'f').replace(/y/g, 'i')
      .replace(/([a-z])\1/g, '$1').replace(/z/g, 's').replace(/\s+/g, ' ').trim();
    if (n.split(' ').length < MIN_NOMES) return;
    if (grupos.has(n)) grupos.get(n).push(i); else grupos.set(n, [i]);
  });
  grupos.forEach(l => l.forEach((x, i) => l.slice(i + 1).forEach(y => {
    const a = arv.P[x], b = arv.P[y];
    if (a.pais && b.pais) return;
    if (a.nasc && b.nasc && a.nasc.slice(-4) !== b.nasc.slice(-4)) return;
    pares.push([x, y]);
  })));
  return pares;
}
