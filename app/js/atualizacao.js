// Instala o sw.js e avisa quando há versão nova. Mesma lógica do Séries em Dia (app/js/versao.js).
import { $ } from './util.js';

/** Só recarrega quando a pessoa toca em Atualizar. */
function avisar(trocar) {
  const faixa = $('#versao-nova');
  faixa.hidden = false;
  faixa.querySelector('button').onclick = trocar;
}

export async function cuidarDaVersao() {
  if (!('serviceWorker' in navigator)) return;
  const trabalhador = navigator.serviceWorker;
  let trocando = false;
  trabalhador.addEventListener('controllerchange', () => { if (trocando) location.reload(); });
  let registro;
  try { registro = await trabalhador.register('sw.js', { updateViaCache: 'none' }); } catch { return; } // sem isso, só não abre sem internet

  const trocar = () => {
    trocando = true;
    if (registro.waiting) registro.waiting.postMessage('trocar');
    else location.reload(); // outra janela já fez a troca
  };
  // Ficou pronta na última vez que o app foi usado: troca já, antes de a pessoa começar a mexer
  if (registro.waiting && trabalhador.controller) { trocar(); return; }
  const acompanhar = novo => novo?.addEventListener('statechange', () => {
    if (novo.state === 'installed' && trabalhador.controller) avisar(trocar); // sem controlador é a primeira instalação
  });
  acompanhar(registro.installing);
  registro.addEventListener('updatefound', () => acompanhar(registro.installing));
  // Instalado no celular, o app fica dias aberto sem recarregar: confere ao voltar para ele
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (registro.waiting) avisar(trocar); else registro.update().catch(() => { });
  });
}
