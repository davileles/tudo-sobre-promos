// ── Captura Tica: chamada ao servidor com o token da extensão ─────────────────
// Usado pela janela de disparo (disparo.html) e pelo background.js. Token e
// endereço vêm da mesma configuração dos cupons do ML (mlAuto em chrome.storage,
// salva no popup). O servidor recusa chamada sem credencial.

const SERVIDOR = 'https://baileys-server-production-ebfe.up.railway.app';

// Erro de credencial leva .credencial = true: quem mostra na tela usa a mensagem
// sozinha, sem prefixo de erro genérico.
function erroCredencial(msg) { return Object.assign(new Error(msg), { credencial: true }); }

async function chamarServidor(caminho, opcoes = {}) {
  const { mlAuto } = await chrome.storage.local.get({ mlAuto: null });
  const cfg = Object.assign({ token: '', servidor: SERVIDOR }, mlAuto || {});
  if (!cfg.token) throw erroCredencial('Informe o token da extensão nas opções');
  const r = await fetch(String(cfg.servidor || SERVIDOR).replace(/\/$/, '') + caminho, {
    ...opcoes,
    headers: { ...(opcoes.headers || {}), 'X-Extensao-Token': cfg.token },
  });
  if (r.status === 401) throw erroCredencial('token da extensão recusado pelo servidor');
  return r;
}
