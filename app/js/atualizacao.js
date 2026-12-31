// Instala o sw.js e avisa quando há versão nova. Mesma lógica do Séries em Dia (app/js/versao.js).
import { $ } from './util.js';

/** Só recarrega quando a pessoa toca em Atualizar. */
function avisar(trocar) {
  const faixa = $('#versao-nova');
  if (!faixa.hidden) return;
  const texto = faixa.querySelector('span'), botao = faixa.querySelector('button');
  faixa.hidden = false;
  botao.onclick = () => {
    botao.disabled = true;
    botao.textContent = 'Atualizando…';
    setTimeout(() => { texto.textContent = 'Não deu para atualizar agora. Feche o app e abra de novo.'; botao.remove(); }, 10000);
    trocar();
  };
}

export async function cuidarDaVersao() {
  if (!('serviceWorker' in navigator)) return;
  const trabalhador = navigator.serviceWorker;
  let trocando = false;
  trabalhador.addEventListener('controllerchange', () => { if (trocando) location.reload(); });
  let registro;
  try { registro = await trabalhador.register('sw.js', { updateViaCache: 'none' }); } catch { return; } // sem isso, só não abre sem internet

  // Pedir a troca com a tela ainda carregando deixa a versão nova presa: espera 1 s depois de carregar
  const carregada = new Promise(pronto => {
    if (document.readyState === 'complete') pronto(); else addEventListener('load', pronto, { once: true });
  }).then(() => new Promise(pronto => setTimeout(pronto, 1000)));
  const trocar = async () => {
    await carregada;
    trocando = true;
    if (registro.waiting) registro.waiting.postMessage('trocar');
    else location.reload(); // outra janela já fez a troca
  };
  if (registro.waiting && trabalhador.controller) avisar(trocar); // ficou pronta da última vez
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
