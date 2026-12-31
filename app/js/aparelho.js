// A árvore guardada neste aparelho (IndexedDB), para consultar sem internet.
// Se o navegador não deixar guardar, o aplicativo continua funcionando só com internet.
const BANCO = 'familia-em-dia', CAIXA = 'arvore', CHAVE = 'atual';

function usar(modo, fazer) {
  return new Promise((ok, falha) => {
    const abrir = indexedDB.open(BANCO, 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore(CAIXA);
    abrir.onerror = () => falha(abrir.error);
    abrir.onsuccess = () => {
      const banco = abrir.result, t = banco.transaction(CAIXA, modo), pedido = fazer(t.objectStore(CAIXA));
      t.oncomplete = () => { banco.close(); ok(pedido.result); };
      t.onerror = t.onabort = () => { banco.close(); falha(t.error); };
    };
  });
}

/** { valor, em }: a resposta da API e quando ela chegou. */
export const lerGuardada = () => usar('readonly', c => c.get(CHAVE)).catch(() => undefined);
export const guardarArvore = valor => usar('readwrite', c => c.put({ valor, em: Date.now() }, CHAVE)).catch(() => { });
/** Aqui a falha aparece: quem pediu para apagar precisa saber se não apagou. */
export const apagarArvore = () => usar('readwrite', c => c.clear());
