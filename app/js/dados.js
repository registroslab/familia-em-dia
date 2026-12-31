// Conversa com a API e organização da árvore. O formato está em docs/dados.md.
import { semAcento } from './util.js';

/** Transforma a resposta da API em pessoas e uniões ligadas entre si. */
export function montarArvore(d) {
  const novo = () => Object.create(null);
  const P = novo(), U = novo(), filhosDe = novo(), unioesDe = novo(), ordem = [];
  d.p.forEach(([id, nome, titulo, nasc, falec, local, notas, pais, origem, conferir, paginas]) => {
    P[id] = { id, nome, titulo, nasc, falec, local, notas, pais, origem, conferir, paginas, busca: semAcento(nome) };
    ordem.push(id);
    if (pais) (filhosDe[pais] ??= []).push(id);
  });
  d.u.forEach(([id, a, b, ordemUniao, data, lugar]) => {
    U[id] = { id, a, b, ordem: ordemUniao, data, lugar };
    [a, b].forEach(i => { if (i) (unioesDe[i] ??= []).push(id); });
  });
  Object.values(unioesDe).forEach(l => l.sort((x, y) => (U[x].ordem || '9').localeCompare(U[y].ordem || '9')));
  return { P, U, filhosDe, unioesDe, ordem, edita: d.edita === true, livros: d.livros || [], versao: d.versao };
}

/**
 * Cria a conexão com a API.
 * Se a internet cair no meio de uma gravação, não dá para saber se ela foi feita. Ao repetir a
 * mesma alteração, vai o mesmo número de pedido, e o servidor não grava duas vezes.
 */
export function criarApi({ endereco, codigo, quem = () => '', buscar = (...a) => fetch(...a) }) {
  let semResposta = null;
  return async function pedir(acao, dados = {}) {
    const conteudo = JSON.stringify([acao, dados]);
    const pedido = semResposta?.conteudo === conteudo ? semResposta.pedido : crypto.randomUUID();
    let r;
    try {
      const resposta = await buscar(endereco, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ acao, codigo, pedido, quem: quem(), dados })
      });
      r = await resposta.json();
    } catch {
      if (acao !== 'dados' && acao !== 'versao') semResposta = { conteudo, pedido };
      throw Object.assign(new Error('Não consegui falar com a árvore. Confira a internet e tente de novo.'), { semRede: true });
    }
    if (semResposta?.pedido === pedido) semResposta = null;
    if (!r.ok) throw new Error(r.erro || 'A árvore não respondeu como esperado.');
    return r.valor;
  };
}
