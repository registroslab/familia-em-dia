// Tela Organograma: os antepassados em leque, um anel por geração.
import { $, esc } from '../util.js';
import { parentesco, resumo } from '../calculos.js';

const R = [0, 88, 172, 256, 350, 490, 630, 760]; // raio de cada anel
const G = 6, CX = 770, CY = 770;                 // gerações desenhadas e centro do leque
const LARGURA = 2 * CX, ALTURA = CY + 10;
const CORES = [[], ['#1f6b4c', '#b5701a'], ['#2d8a63', '#5b9a3c', '#d08a1f', '#c25a3a']];
const CLAREAR = [0, 0, .08, .42, .62, .74, .84];

const claro = (h, f) => '#' + [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16); return Math.round(c + (255 - c) * f).toString(16).padStart(2, '0'); }).join('');
const ponto = (r, a) => [CX - r * Math.cos(a), CY - r * Math.sin(a)];

function partir(nome, max, linhas) {
  const l = [''];
  nome.split(' ').forEach(w => { const u = l.at(-1); if (u && (u + ' ' + w).length > max) l.push(w); else l[l.length - 1] = u ? u + ' ' + w : w; });
  if (l.length > linhas) { l.length = linhas; l[linhas - 1] = l[linhas - 1].slice(0, max - 1) + '…'; }
  return l;
}

export function telaOrganograma() {
  return `<p class="aviso guia">Antepassados em anéis, um por geração. Arraste para mover; toque para ver mais.</p>
    <div id="quadro"><div id="folha"></div><div class="lupa"><button data-lupa="1.3" aria-label="Aproximar">+</button><button data-lupa="0.77" aria-label="Afastar">−</button><button data-lupa="0" aria-label="Ver tudo">⤢</button></div></div>`;
}

export function desenharLeque(arv, foco, eu) {
  let s = '', defs = '', k = 0;
  const fatia = (id, g, i) => {
    const n = 2 ** g, a0 = Math.PI * i / n, a1 = Math.PI * (i + 1) / n, r0 = R[g], r1 = R[g + 1], meio = (r0 + r1) / 2;
    const d = `M${ponto(r0, a0)}L${ponto(r1, a0)}A${r1} ${r1} 0 0 1 ${ponto(r1, a1)}L${ponto(r0, a1)}A${r0} ${r0} 0 0 0 ${ponto(r0, a0)}Z`;
    if (!id) { s += `<path d="${d}" fill="#f6f8f4" stroke="#fff" stroke-width="2"></path>`; return; }
    const p = arv.P[id], cor = claro(g === 1 ? CORES[1][i] : CORES[2][Math.floor(i / 2 ** (g - 2))], CLAREAR[g]), tinta = g <= 2 ? '#fff' : '#12301f';
    const anos = [p.nasc, p.falec].filter(Boolean).map(x => x.slice(-4)).join('–');
    let texto;
    if (g <= 3) { // anéis de dentro: o nome acompanha a curva
      const tm = [0, 17, 15, 13][g], l = partir(p.nome, Math.floor((meio * (a1 - a0) - 14) / (tm * .56)), 3).concat(anos || []);
      texto = l.map((t, j) => {
        const r = meio + ((l.length - 1) / 2 - j) * (tm + 3) - tm * .35, nid = 'arco' + k++;
        defs += `<path id="${nid}" d="M${ponto(r, a0)}A${r} ${r} 0 0 1 ${ponto(r, a1)}"></path>`;
        return `<text font-size="${tm}" font-weight="600" fill="${tinta}" text-anchor="middle"><textPath href="#${nid}" startOffset="50%">${esc(t)}</textPath></text>`;
      }).join('');
    } else { // anéis de fora: o nome vai do centro para fora
      const tm = g === 6 ? 10 : 13, l = partir(p.nome, g === 6 ? 24 : 19, [3, 2, 1][g - 4]).concat(g < 6 && anos ? anos : []);
      const am = (a0 + a1) / 2, graus = am * 180 / Math.PI;
      texto = `<g transform="translate(${ponto(meio, am)}) rotate(${graus <= 90 ? graus : graus - 180})">${l.map((t, j) => `<text font-size="${tm}" font-weight="600" fill="${tinta}" text-anchor="middle" y="${(j - (l.length - 1) / 2) * (tm + 2) + tm * .35}">${esc(t)}</text>`).join('')}</g>`;
    }
    s += `<g class="fatia" role="button" tabindex="0" aria-label="${esc(p.nome)}" data-no="${esc(id)}"><path d="${d}" fill="${cor}" stroke="#fff" stroke-width="2"></path>${texto}</g>`;
  };
  const subir = (id, g, i) => {
    if (g) fatia(id, g, i);
    if (g === G) return;
    const u = id && arv.U[arv.P[id].pais];
    subir(u && arv.P[u.a] ? u.a : '', g + 1, i * 2);
    subir(u && arv.P[u.b] ? u.b : '', g + 1, i * 2 + 1);
  };
  subir(foco, 0, 0);
  const l = partir(arv.P[foco].nome, 15, 4), souEu = foco === eu;
  s += `<g class="fatia" role="button" tabindex="0" aria-label="${esc(arv.P[foco].nome)}" data-no="${esc(foco)}"><path d="M${CX - R[1]} ${CY}A${R[1]} ${R[1]} 0 0 1 ${CX + R[1]} ${CY}Z" fill="${souEu ? '#f5b83d' : '#12402f'}"></path>${l.map((t, j) => `<text x="${CX}" y="${CY - 14 - (l.length - 1 - j) * 18}" font-size="15" font-weight="700" text-anchor="middle" fill="${souEu ? '#12301f' : '#fff'}">${esc(t)}</text>`).join('')}</g>`;
  return `<svg width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}"><defs>${defs}</defs>${s}</svg>`;
}

let anterior;
/** Liga o desenho e os gestos ao quadro que acabou de entrar na tela. */
export function montarOrganograma(arv, foco, eu) {
  anterior?.abort();
  anterior = new AbortController();
  const sinal = { signal: anterior.signal }, q = $('#quadro'), folha = $('#folha'), dedos = new Map();
  let t = { x: 0, y: 0, k: 1 }, andou = 0, base = null, inteiro = false;
  folha.innerHTML = desenharLeque(arv, foco, eu);

  const aplicar = () => { folha.style.transform = `translate(${t.x}px,${t.y}px) scale(${t.k})`; };
  const enquadrar = tudo => {
    const l = q.clientWidth, a = q.clientHeight, cabe = Math.min((l - 24) / LARGURA, (a - 24) / ALTURA);
    const k = Math.min(1, !tudo && l < 600 ? Math.max(cabe, a * .8 / ALTURA) : cabe);
    inteiro = tudo;
    t = { k, x: (l - LARGURA * k) / 2, y: (a - ALTURA * k) / 2 };
    aplicar();
  };
  const zoom = (f, px, py) => {
    const k = Math.max(.05, Math.min(3, t.k * f)), r = k / t.k;
    t = { k, x: px - (px - t.x) * r, y: py - (py - t.y) * r };
    aplicar();
  };
  const lugar = e => { const r = q.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const fecharFicha = () => $('#ficha')?.remove();
  const abrirFicha = id => {
    fecharFicha();
    const laco = id === eu ? 'Você' : parentesco(arv, eu, id);
    q.insertAdjacentHTML('beforeend', `<div id="ficha"><b>${esc(arv.P[id].nome)}</b><br><small>${esc(resumo(arv, id))}</small>${laco ? `<br><small><b>${esc(laco)}</b></small>` : ''}
      <div class="acoes">${id !== foco ? `<button class="bt forte" data-ir="${esc(id)}">Centralizar aqui</button>` : ''}<button class="bt" data-familia="${esc(id)}">Ver família</button><button class="bt" data-fechar>Fechar</button></div></div>`);
  };

  q.addEventListener('pointerdown', e => {
    if (e.target.closest('#ficha, .lupa')) return;
    if (!dedos.size) andou = 0;
    dedos.set(e.pointerId, lugar(e));
    base = null;
  }, sinal);
  document.addEventListener('pointermove', e => {
    const a = dedos.get(e.pointerId);
    if (!a) return;
    const b = lugar(e);
    andou += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    dedos.set(e.pointerId, b);
    if (dedos.size === 1) {
      t.x += b[0] - a[0]; t.y += b[1] - a[1];
      if (andou > 6) q.classList.add('arrasta');
      aplicar();
      return;
    }
    const [p, o] = [...dedos.values()], d = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, m = [(p[0] + o[0]) / 2, (p[1] + o[1]) / 2];
    if (base) { t.x += m[0] - base.m[0]; t.y += m[1] - base.m[1]; zoom(d / base.d, m[0], m[1]); }
    base = { d, m };
  }, sinal);
  const soltar = e => { dedos.delete(e.pointerId); base = null; q.classList.remove('arrasta'); };
  document.addEventListener('pointerup', soltar, sinal);
  document.addEventListener('pointercancel', soltar, sinal);
  q.addEventListener('wheel', e => {
    if (e.target.closest('#ficha')) return;
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * .0015), ...lugar(e));
  }, { passive: false, ...sinal });
  q.addEventListener('click', e => {
    const lupa = e.target.closest('[data-lupa]');
    if (lupa) { const f = Number(lupa.dataset.lupa); if (f) zoom(f, q.clientWidth / 2, q.clientHeight / 2); else enquadrar(true); return; }
    if (e.target.closest('[data-fechar]')) { fecharFicha(); return; }
    if (andou > 8 || e.target.closest('#ficha')) return;
    const no = e.target.closest('[data-no]');
    if (no) abrirFicha(no.dataset.no); else fecharFicha();
  }, sinal);
  q.addEventListener('keydown', e => {
    if (e.key === 'Escape') fecharFicha();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.no) { e.preventDefault(); abrirFicha(e.target.dataset.no); }
  }, sinal);
  addEventListener('resize', () => enquadrar(inteiro), sinal);
  enquadrar(false);
}

export function desmontarOrganograma() { anterior?.abort(); }
