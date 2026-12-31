// Funções pequenas usadas por todas as telas.
const PREFIXO = 'familia-em-dia:';

export const $ = s => document.querySelector(s);

/** Todo texto vindo da planilha passa por aqui antes de ir para a tela. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Preferências deste aparelho. O navegador pode bloquear o armazenamento: aí nada fica guardado. */
export function lembrar(chave) {
  try { return localStorage.getItem(PREFIXO + chave) || ''; } catch { return ''; }
}
export function guardar(chave, valor) {
  try { localStorage.setItem(PREFIXO + chave, valor); } catch { /* segue sem guardar */ }
}

/** Tira a sigla que a API põe na frente do erro (CODIGO:, BLOQUEADO:). */
export const semSigla = e => e.message.replace(/^[A-Z]+: ./, m => m.at(-1).toUpperCase());

let relogio;
export function recado(texto) {
  const r = $('#recado');
  r.textContent = texto;
  r.classList.add('on');
  clearTimeout(relogio);
  relogio = setTimeout(() => r.classList.remove('on'), 3500);
}

/** Apaga só o que é deste aplicativo: o endereço é dividido com os outros. */
export function esquecerTudo() {
  Object.keys(localStorage).filter(k => k.startsWith(PREFIXO)).forEach(k => localStorage.removeItem(k));
}
