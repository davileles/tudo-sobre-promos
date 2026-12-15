const PAINEL = 'https://gestao.ticapromos.com.br/';

// Versao a vista: a extensao e carregada sem compactacao, entao a unica forma de
// saber se a pasta no disco e a mesma do repositorio e comparar aqui. Quando o
// dominio do painel mudou, o build antigo continuou marcado 2.0.1 e nao havia
// como perceber que o content script nao casava mais com a URL do painel.
const VERSAO = chrome.runtime.getManifest().version;

function pedir(msg) {
  return new Promise(r => chrome.runtime.sendMessage(msg, resp => r(chrome.runtime.lastError ? null : resp)));
}

function loja(linha) {
  const m = linha.match(/https?:\/\/([^\/\s]+)/);
  return m ? m[1].replace(/^www\./, '') : '';
}

async function pintar() {
  const fila = (await pedir({ tipo: 'fila' })) || [];
  const lista = document.getElementById('lista');
  const sub = document.getElementById('sub');
  lista.innerHTML = '';

  if (!fila.length) {
    sub.textContent = 'Fila vazia';
    lista.innerHTML = '<li><div class="vazio">Botão direito num produto (ou no link dele) '
      + 'para guardar aqui. Depois abra o painel e clique em <b>Inserir capturados</b> '
      + 'abaixo do campo Links.</div></li>';
    return;
  }

  sub.textContent = fila.length + ' produto' + (fila.length > 1 ? 's' : '') + ' aguardando';
  for (const item of fila) {
    const li = document.createElement('li');
    const div = document.createElement('div');
    div.className = 'nome';
    div.textContent = item.titulo || item.chave;
    const sm = document.createElement('div');
    sm.className = 'loja';
    sm.textContent = loja(item.linha);
    div.appendChild(sm);
    const x = document.createElement('button');
    x.className = 'x';
    x.textContent = '✕';
    x.title = 'Remover da fila';
    x.addEventListener('click', async () => { await pedir({ tipo: 'remover', chave: item.chave }); pintar(); });
    li.appendChild(div);
    li.appendChild(x);
    lista.appendChild(li);
  }
}

document.getElementById('abrir').addEventListener('click', async () => {
  const abas = await chrome.tabs.query({ url: PAINEL + '*' });
  if (abas.length) await chrome.tabs.update(abas[0].id, { active: true });
  else await chrome.tabs.create({ url: PAINEL });
  window.close();
});

document.getElementById('limpar').addEventListener('click', async () => {
  await pedir({ tipo: 'limpar' });
  pintar();
});

document.getElementById('versao').textContent = VERSAO;
document.getElementById('dominio').textContent = new URL(PAINEL).hostname;

pintar();


// ── Cupons do Mercado Livre (inserção pela extensão) ─────────────────────────
const mlEl = id => document.getElementById(id);

async function mlPintar() {
  const cfg = await pedir({ tipo: 'ml-cfg' });
  if (!cfg) return;
  mlEl('ml-ligado').checked = !!cfg.ligado;
  mlEl('ml-modo').value = cfg.modo || 'auto';
  mlEl('ml-token').value = cfg.token || '';
  const st = mlEl('ml-status');
  if (!cfg.token) { st.innerHTML = 'Cole aqui o mesmo valor de <b>CUPONS_ML_EXTENSAO_TOKEN</b> do Railway e salve.'; return; }
  if (!cfg.ligado) { st.textContent = 'Desligada. Ligue no interruptor para a fila andar.'; return; }
  st.textContent = 'Consultando o servidor…';
  const e = await pedir({ tipo: 'ml-estado' });
  if (!e) { st.textContent = 'Sem resposta da extensão.'; return; }
  const s = e.servidor || {};
  const partes = [];
  if (!s.ok) partes.push('<span class="ruim">Servidor: ' + (s.erro || 'sem resposta') + '</span>');
  else {
    if (!s.ligada) partes.push('<span class="ruim">Servidor com a fila desligada (CUPONS_ML_INSERCAO_AUTO)</span>');
    else if (s.disjuntor) partes.push('<span class="ruim">Disjuntor: ' + (s.disjuntor.motivo || '') + '</span>');
    else if (s.verificacao) partes.push('<span class="ruim">Em pausa: ML pediu verificação.</span> Abra mercadolivre.com.br/cupons neste Chrome e resolva — a inserção volta sozinha.');
    else partes.push('<span class="ok">Ligada</span> · hoje <b>' + s.feitasHoje + '/' + s.tetoDia + '</b>' + (s.folgaHoje ? ' · dia de folga' : '')
      + (s.dentroDaJanela ? '' : ' · fora do horário'));
    partes.push('Na fila: <b>' + (s.naFila || []).length + '</b>' + ((s.naFila || []).length ? ' — ' + s.naFila.slice(0, 6).join(', ') : '')
      + ((s.emVisita || []).length ? '<br>Inserindo agora: ' + s.emVisita.join(', ') : '')
      + (s.proximaEm && s.proximaEm > Date.now() ? '<br>Próxima visita: ~' + s.proximaHora : ''));
  }
  if (s.ok && s.leitura) {
    const l = s.leitura, u = l.ultimo;
    const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
    if (!l.ligada) partes.push('Validade: leitura desligada no servidor (CUPONS_ML_LEITURA)');
    else if (u && u.ok) partes.push('Validade lida às <b>' + hora(u.em) + '</b> · ' + u.naPagina + ' cupons na conta');
    else if (u) partes.push('<span class="ruim">Validade: ' + String(u.erro || 'falhou').replace(/</g, '&lt;') + '</span>');
    else partes.push('Validade: ainda não lida');
  }
  if (e.ultimo) partes.push('Último: ' + e.ultimo.texto.replace(/</g, '&lt;'));
  // Leitura de páginas de produto do ML (2.9.0): fetch sem aba, pedido pelo servidor.
  const pg = await pedir({ tipo: 'ml-paginas' });
  if (pg) {
    const ps = pg.servidor || {};
    if (!ps.ok) partes.push('Páginas do ML: <span class="ruim">' + (ps.erro || 'servidor sem resposta') + '</span>');
    else partes.push('Páginas do ML: ' + (pg.rodando ? '<span class="ok">ouvindo o servidor</span>' : '<span class="ruim">parada</span>')
      + ' · hoje <b>' + (ps.hoje || 0) + '/' + (ps.teto || '?') + '</b>'
      + (ps.motivo && ps.motivo !== 'extensao_offline' && ps.motivo !== 'aguardando_verificacao' ? ' · ' + ps.motivo.replace(/_/g, ' ') : '')
      + (ps.verificacao ? '<br><span class="ruim">ML pediu verificação.</span> Abra o link do aviso no WhatsApp neste Chrome, resolva e clique em <b>Já resolvi</b>.'
          + ' Teste automático às ' + new Date(ps.verificacao.proximoTesteEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '')
      + (pg.ultimo ? '<br>Última página: ' + String(pg.ultimo.texto).replace(/</g, '&lt;') : ''));
  }
  // Leitura de páginas da Amazon (2.15.0): fetch sem aba, pedido pelo servidor quando ele não consegue.
  const az = await pedir({ tipo: 'amazon-paginas' });
  if (az) {
    const as = az.servidor || {};
    partes.push('Páginas da Amazon: ' + (as.semRota ? 'aguardando o servidor ligar a leitura'
      : !as.ok ? '<span class="ruim">' + String(as.erro || 'servidor sem resposta').replace(/</g, '&lt;') + '</span>'
      : (az.rodando ? '<span class="ok">ouvindo o servidor</span>' : 'em espera') + ' · hoje <b>' + (as.hoje || 0) + '</b>')
      + (az.ultimo && az.ultimo.texto ? '<br>Última página: ' + String(az.ultimo.texto).replace(/</g, '&lt;') : ''));
  }
  // Relatório mensal da Shopee para as Notas Shopee (2.14.0).
  const rs = await pedir({ tipo: 'relatorio-shopee' });
  if (rs) partes.push('Relatório Shopee (notas): ' + (rs.rodando ? '<span class="ok">lendo agora</span>' : 'consulta a cada 30 min')
    + (rs.ultimo ? '<br>Último: ' + String(rs.ultimo.texto).replace(/</g, '&lt;') : ''));
  const bt = mlEl('ml-resolvi');
  if (bt) bt.style.display = (pg && pg.servidor && pg.servidor.verificacao) ? '' : 'none';
  st.innerHTML = partes.join('<br>');
}

mlEl('ml-salvar').addEventListener('click', async () => {
  await pedir({ tipo: 'ml-salvar', cfg: { ligado: mlEl('ml-ligado').checked, modo: mlEl('ml-modo').value, token: mlEl('ml-token').value } });
  mlPintar();
});
mlEl('ml-ligado').addEventListener('change', async () => {
  await pedir({ tipo: 'ml-salvar', cfg: { ligado: mlEl('ml-ligado').checked } });
  mlPintar();
});
mlEl('ml-agora').addEventListener('click', async () => {
  mlEl('ml-status').textContent = 'Verificando…';
  await pedir({ tipo: 'ml-agora' });
  mlPintar();
});
mlEl('ml-resolvi').addEventListener('click', async () => {
  mlEl('ml-status').textContent = 'Testando a página no ML…';
  const r = await pedir({ tipo: 'ml-paginas-testar' });
  await mlPintar();
  if (r && r.ok && r.liberada === false) mlEl('ml-status').insertAdjacentHTML('afterbegin', '<span class="ruim">O ML ainda pede verificação. Abra o link, resolva e tente de novo.</span><br>');
  else if (r && !r.ok) mlEl('ml-status').insertAdjacentHTML('afterbegin', '<span class="ruim">Não deu para testar: ' + String(r.erro || r.motivo || 'sem resposta').replace(/</g, '&lt;') + '</span><br>');
});

mlPintar();


// ── Sessões de afiliado (2.16.0) ─────────────────────────────────────────────
// Cookies da Amazon, do ML e da Shopee para o coletor de comissões. A extensão
// testa cada sessão neste Chrome e manda as válidas ao servidor; automático a
// cada 12 h (só o que mudou) ou agora, pelo botão.
const SA_NOMES = [['amazon', 'Amazon'], ['ml', 'Mercado Livre'], ['shopee', 'Shopee']];
const saEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const saData = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).replace(',', '');

function saPintarEstado(e) {
  const st = mlEl('sa-status');
  if (!e || e.ok === false && !e.resultado) { st.innerHTML = '<span class="ruim">' + saEsc((e && e.erro) || 'Sem resposta da extensão.') + '</span>'; return; }
  const res = e.resultado || {}, quando = e.enviadoEm || {};
  if (!e.em) { st.textContent = 'Ainda não verificadas. Clique em Enviar sessões (ou espere o envio automático de 12 h).'; return; }
  const linhas = SA_NOMES.map(([loja, nome]) => {
    const r = res[loja];
    if (!r) return nome + ': —';
    if (!r.ok) return nome + ': <span class="ruim">✗ ' + saEsc(r.motivo || 'falhou') + '</span>';
    if (r.enviado) return nome + ': <span class="ok">✓ enviada em ' + saData(quando[loja]) + '</span>';
    if (r.semMudanca && quando[loja]) return nome + ': <span class="ok">✓ enviada em ' + saData(quando[loja]) + '</span> (sem mudança)';
    return nome + ': <span class="ruim">✗ ' + saEsc(r.motivo || 'não enviada') + '</span>';
  });
  linhas.push('Verificadas em ' + saData(e.em) + (e.auto ? ' (automático)' : ''));
  st.innerHTML = linhas.join('<br>');
}

async function saPintar() { saPintarEstado(await pedir({ tipo: 'sessoes-estado' })); }

mlEl('sa-enviar').addEventListener('click', async () => {
  const bt = mlEl('sa-enviar');
  bt.disabled = true;
  mlEl('sa-status').textContent = 'Testando as sessões e enviando…';
  try { saPintarEstado(await pedir({ tipo: 'sessoes-enviar' })); }
  finally { bt.disabled = false; }
});

saPintar();
