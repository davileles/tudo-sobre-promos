// ── Captura Tica — sessões de afiliado para o coletor de comissões ───────────
// O coletor de comissões (GitHub Actions, coletar-comissoes.yml) lê os painéis
// de afiliado da Amazon, do Mercado Livre e da Shopee com o cookie de sessão.
// Antes (até 15/12/2026) esses cookies eram copiados à mão pelo DevTools para
// os secrets AMAZON_COOKIE / ML_COOKIE / SHOPEE_COOKIE sempre que venciam.
// Agora quem copia é esta extensão: lê os cookies deste Chrome (já logado),
// testa cada sessão contra o mesmo endpoint que o coletor usa e manda as que
// funcionam para o baileys-server (POST /afiliados/sessoes), que guarda em
// dados/tsp/sessoes_afiliados.json. O coletor lê esse arquivo antes de rodar
// (o secret fica como reserva).
//
// Envio:
//   - botão "Enviar sessões" no popup: testa e envia todas as válidas;
//   - automático a cada 12 h (alarme SA_ALARME), só com a config da extensão
//     ligada e com token, e só a loja cujo cookie mudou desde o último envio
//     (compara o hash). Nada mudou = nenhuma chamada ao servidor.
//
// Usa a mesma configuração dos cupons (mlAuto: ligado, token, servidor).
// Carregado pelo background.js via importScripts().
// Estado em chrome.storage.local.sessoesAfiliados:
//   { em, auto, erro, resultado: { loja: { ok, motivo, enviado } },
//     hashEnviado: { loja: hash }, enviadoEm: { loja: ms } }
// NUNCA guarda o cookie no storage — só um hash curto dele.

const SA_ALARME = 'sessoes-afiliados';
const SA_PERIODO_MIN = 12 * 60;
const SA_TESTE_MS = 15000;

// URLs exatas que o coletor chama (coletar-comissoes.js). O cookie é montado
// com chrome.cookies.getAll({ url }) de cada uma.
const SA_LOJAS = {
  amazon: {
    nome: 'Amazon',
    url: 'https://associados.amazon.com.br/p/reporting/earnings',
    login: 'associados.amazon.com.br',
  },
  ml: {
    nome: 'Mercado Livre',
    url: 'https://www.mercadolivre.com.br/affiliate-program/api/dashboard/general',
    login: 'mercadolivre.com.br/afiliados',
  },
  shopee: {
    nome: 'Shopee',
    url: 'https://affiliate.shopee.com.br/api/v1/click_report/list',
    login: 'affiliate.shopee.com.br',
  },
};

let saRodando = null;   // Promise da rodada em curso (botão e alarme não se atropelam)

async function saEstado() {
  const { sessoesAfiliados } = await chrome.storage.local.get({ sessoesAfiliados: null });
  return sessoesAfiliados || {};
}

// Cookies que mudam a toda hora sem a sessão mudar (métrica/analytics). O
// hash ignora esses e ordena por nome, senão o automático de 12 h reenviaria
// sempre. Só o hash usa a versão normalizada: o cookie enviado vai completo.
// Como o formato do hash mudou (2.16.1), o 1º automático depois da
// atualização reenvia uma vez.
const SA_VOLATEIS = /^(csm-hit|cwr_u|cwr_s|session-id-time|_ga|_gid|_gat|_gcl|_fbp|_uetsid|_uetvid|_dd_s|_hjSession)/;

function saNormalizar(cookie) {
  return String(cookie || '').split(';')
    .map(p => p.trim()).filter(Boolean)
    .filter(p => !SA_VOLATEIS.test(p.split('=')[0].trim()))
    .sort((x, y) => {
      const nx = x.split('=')[0], ny = y.split('=')[0];
      return nx < ny ? -1 : nx > ny ? 1 : (x < y ? -1 : x > y ? 1 : 0);
    })
    .join('; ');
}

async function saHash(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(texto)));
  return [...new Uint8Array(buf)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function saCookie(url) {
  const lista = await chrome.cookies.getAll({ url });
  return (lista || []).filter(c => c && c.name).map(c => c.name + '=' + c.value).join('; ');
}

// Datas no fuso de São Paulo (-03:00 fixo, como no coletor).
function saDiaSp(deslocDias) {
  const d = new Date(Date.now() - 3 * 3600 * 1000 + (deslocDias || 0) * 86400000);
  return d.toISOString().slice(0, 10);
}

// ── Testes (mesmo critério de "sessão válida" do coletor) ───────────────────
// Amazon: a página de earnings com redirect manual não pode redirecionar
// (302 = sessão expirada) e não pode ser a página de login.
async function saTestarAmazon() {
  const r = await fetch(SA_LOJAS.amazon.url, {
    credentials: 'include',
    redirect: 'manual',
    headers: { 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9' },
    signal: AbortSignal.timeout(SA_TESTE_MS),
  });
  if (r.type === 'opaqueredirect' || (r.status >= 300 && r.status < 400)) return { ok: false, motivo: 'sessão expirada (redireciona para o login)' };
  if (r.status !== 200) return { ok: false, motivo: 'status ' + r.status };
  const html = await r.text();
  if (/\/ap\/signin|id="ap_email"|name="signIn"/i.test(html)) return { ok: false, motivo: 'abriu a página de login' };
  return { ok: true, motivo: '' };
}

// ML: a API do painel devolve JSON (não HTML de login) e não 401/403.
async function saTestarMl() {
  const ontem = saDiaSp(-1), hoje = saDiaSp(0);
  const range = ontem + 'T00:00:00.000-03:00--' + hoje + 'T00:00:00.000-03:00';
  const url = SA_LOJAS.ml.url + '?filter_time_range=' + encodeURIComponent(range) + '&metric_tab=general&type=GENERAL&page=1';
  const r = await fetch(url, {
    credentials: 'include',
    headers: { 'Accept': 'application/json' },
    signal: AbortSignal.timeout(SA_TESTE_MS),
  });
  if (r.status === 401 || r.status === 403) return { ok: false, motivo: 'sessão expirada (status ' + r.status + ')' };
  if (!r.ok) return { ok: false, motivo: 'status ' + r.status };
  const texto = await r.text();
  let j = null;
  try { j = JSON.parse(texto); } catch (_) {}
  if (!j || typeof j !== 'object') return { ok: false, motivo: 'resposta não é JSON (provável página de login)' };
  return { ok: true, motivo: '' };
}

// Shopee: o relatório de cliques responde JSON com code === 0.
async function saTestarShopee() {
  const s = Math.floor(new Date(saDiaSp(-1) + 'T00:00:00-03:00').getTime() / 1000);
  const e = Math.floor(new Date(saDiaSp(-1) + 'T23:59:59-03:00').getTime() / 1000);
  const url = SA_LOJAS.shopee.url + '?click_time_s=' + s + '&click_time_e=' + e + '&page_num=1&page_size=1';
  const r = await fetch(url, {
    credentials: 'include',
    headers: { 'Accept': '*/*' },
    signal: AbortSignal.timeout(SA_TESTE_MS),
  });
  if (!r.ok) return { ok: false, motivo: 'status ' + r.status };
  let j = null;
  try { j = await r.json(); } catch (_) {}
  if (!j || j.code !== 0) return { ok: false, motivo: 'sessão expirada' + (j && j.code != null ? ' (code ' + j.code + ')' : '') };
  return { ok: true, motivo: '' };
}

const SA_TESTES = { amazon: saTestarAmazon, ml: saTestarMl, shopee: saTestarShopee };

// Lê o cookie e testa uma loja. Devolve { ok, motivo, cookie? }.
async function saVerificar(loja) {
  const info = SA_LOJAS[loja];
  let cookie = '';
  try { cookie = await saCookie(info.url); }
  catch (e) { return { ok: false, motivo: 'não deu para ler os cookies (' + e.message + ') — faça login em ' + info.login }; }
  if (!cookie) return { ok: false, motivo: 'sem sessão neste Chrome — faça login em ' + info.login };
  let t;
  try { t = await SA_TESTES[loja](); }
  catch (e) { t = { ok: false, motivo: 'teste falhou (' + (e.name === 'TimeoutError' ? 'sem resposta em 15 s' : e.message) + ')' }; }
  if (!t.ok) return { ok: false, motivo: t.motivo + ' — faça login em ' + info.login };
  return { ok: true, motivo: '', cookie };
}

// ── Rodada ───────────────────────────────────────────────────────────────────
// auto=true: só envia a loja cujo cookie mudou desde o último envio.
async function saRodar(auto) {
  const cfg = await mlCfg();
  const anterior = await saEstado();
  const hashEnviado = Object.assign({}, anterior.hashEnviado || {});
  const enviadoEm = Object.assign({}, anterior.enviadoEm || {});
  const resultado = {};
  const sessoes = {};
  const testes = {};
  const hashes = {};

  for (const loja of Object.keys(SA_LOJAS)) {
    const v = await saVerificar(loja);
    testes[loja] = { ok: v.ok, motivo: v.motivo };
    resultado[loja] = { ok: v.ok, motivo: v.motivo, enviado: false };
    if (!v.ok) continue;
    const h = await saHash(saNormalizar(v.cookie));
    hashes[loja] = h;
    if (auto && hashEnviado[loja] === h) { resultado[loja].semMudanca = true; continue; }
    sessoes[loja] = v.cookie;
  }

  let erro = '';
  if (Object.keys(sessoes).length) {
    if (!cfg.token) erro = 'token da extensão não configurado';
    else {
      try {
        const base = String(cfg.servidor || SERVIDOR).replace(/\/$/, '');
        const r = await fetch(base + '/afiliados/sessoes', {
          method: 'POST',
          headers: { 'X-Extensao-Token': cfg.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ versao: chrome.runtime.getManifest().version, sessoes, testes }),
          signal: AbortSignal.timeout(20000),
        });
        const d = await r.json().catch(() => ({}));
        if (r.status === 404) erro = 'servidor ainda sem a rota /afiliados/sessoes';
        else if (!r.ok || !d.ok) erro = 'servidor: ' + (d.erro || ('status ' + r.status));
        const gravadas = Array.isArray(d.gravadas) ? d.gravadas : [];
        for (const loja of gravadas) {
          if (!resultado[loja] || !hashes[loja]) continue;
          resultado[loja].enviado = true;
          hashEnviado[loja] = hashes[loja];
          enviadoEm[loja] = Date.now();
        }
        for (const loja of Object.keys(sessoes)) {
          if (!resultado[loja].enviado) resultado[loja].motivo = erro || 'o servidor não gravou esta sessão';
        }
      } catch (e) {
        erro = 'servidor: ' + (e.name === 'TimeoutError' ? 'sem resposta' : e.message);
      }
    }
    if (erro) for (const loja of Object.keys(sessoes)) if (!resultado[loja].enviado) resultado[loja].motivo = erro;
  }

  const estado = { em: Date.now(), auto: !!auto, erro, resultado, hashEnviado, enviadoEm };
  await chrome.storage.local.set({ sessoesAfiliados: estado });
  return estado;
}

function saExecutar(auto) {
  if (saRodando) return saRodando;
  saRodando = saRodar(auto).finally(() => { saRodando = null; });
  return saRodando;
}

// ── Alarme de 12 h ───────────────────────────────────────────────────────────
async function saArmarAlarme() {
  const cfg = await mlCfg();
  const atual = await chrome.alarms.get(SA_ALARME);
  if (cfg.ligado && cfg.token) {
    if (!atual) await chrome.alarms.create(SA_ALARME, { delayInMinutes: 2, periodInMinutes: SA_PERIODO_MIN });
  } else if (atual) {
    await chrome.alarms.clear(SA_ALARME);
  }
}
chrome.alarms.onAlarm.addListener(a => {
  if (a.name !== SA_ALARME) return;
  (async () => {
    const cfg = await mlCfg();
    if (!cfg.ligado || !cfg.token) return;
    await saExecutar(true);
  })().catch(e => chrome.storage.local.get({ sessoesAfiliados: null }).then(s =>
    chrome.storage.local.set({ sessoesAfiliados: Object.assign({}, s.sessoesAfiliados || {}, { em: Date.now(), erro: 'Erro: ' + e.message }) })));
});
chrome.runtime.onInstalled.addListener(() => { saArmarAlarme(); });
chrome.runtime.onStartup.addListener(() => { saArmarAlarme(); });
chrome.storage.onChanged.addListener((mud, area) => { if (area === 'local' && mud.mlAuto) saArmarAlarme(); });

// Mensagens do popup (tratadas no listener do background.js).
async function saMensagemEnviar() {
  try { return { ok: true, ...(await saExecutar(false)) }; }
  catch (e) { return { ok: false, erro: e.message }; }
}
async function saMensagemEstado() {
  return { ok: true, ...(await saEstado()) };
}
