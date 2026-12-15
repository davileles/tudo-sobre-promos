// sessoes-afiliados.js — TSP
//
// Carrega os cookies de sessão de afiliado (Amazon, Mercado Livre, Shopee) que
// a extensão Captura Tica (2.16.0+) envia ao baileys-server, que guarda em
// dados/tsp/sessoes_afiliados.json (repo PRIVADO). Roda ANTES de
// coletar-comissoes.js (ver rodar-coleta.js): as constantes de
// coletar-comissoes.js e desempenho.js leem process.env no carregamento do
// módulo, então o env precisa estar pronto antes do require.
//
// Precedência: o arquivo vence o secret. Loja ausente no arquivo, arquivo
// inexistente (404) ou qualquer erro de leitura = segue com o secret
// (AMAZON_COOKIE / ML_COOKIE / SHOPEE_COOKIE), que fica de reserva.
// O valor do cookie nunca é impresso: antes de usar, vai para ::add-mask::
// para o GitHub mascarar qualquer aparição acidental no log.

const REPO_DADOS = process.env.REPO_DADOS || 'davileles/dados';
const ARQUIVO = 'tsp/sessoes_afiliados.json';

const LOJAS = [
  ['amazon', 'AMAZON_COOKIE'],
  ['ml', 'ML_COOKIE'],
  ['shopee', 'SHOPEE_COOKIE'],
];

async function req(url, opts = {}, ms = 30000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ac.signal });
  } finally {
    clearTimeout(t);
  }
}

async function lerArquivoSessoes() {
  const token = process.env.GH_TOKEN_DADOS;
  if (!token) throw new Error('GH_TOKEN_DADOS ausente');
  const r = await req(`https://api.github.com/repos/${REPO_DADOS}/contents/${ARQUIVO}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
  }, 20000);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`leitura de ${ARQUIVO}: status ${r.status}`);
  const j = await r.json();
  return JSON.parse(Buffer.from(j.content || '', 'base64').toString('utf8'));
}

async function carregarSessoes() {
  let dados = null;
  try {
    dados = await lerArquivoSessoes();
    if (dados === null) console.log(`[sessoes] ${ARQUIVO} não existe — usando os secrets`);
  } catch (e) {
    console.warn(`[sessoes] aviso: não deu para ler ${ARQUIVO} (${e.message}) — usando os secrets`);
    dados = null;
  }
  for (const [loja, variavel] of LOJAS) {
    const s = dados && typeof dados === 'object' ? dados[loja] : null;
    const cookie = s && typeof s.cookie === 'string' ? s.cookie.trim() : '';
    if (cookie) {
      console.log(`::add-mask::${cookie}`);
      process.env[variavel] = cookie;
      console.log(`[sessoes] ${loja}: do arquivo (enviado em ${s.em || '?'})`);
    } else if (process.env[variavel]) {
      console.log(`[sessoes] ${loja}: do secret`);
    } else {
      console.log(`[sessoes] ${loja}: ausente`);
    }
  }
}

module.exports = { carregarSessoes };
