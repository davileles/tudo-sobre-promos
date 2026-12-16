// shopee-status.js
// Status do pedido na Open API da Shopee (conversionReport). Desde 16/12/2026
// o coletor nao soma item cancelado nem marcado como fraude: antes um pedido
// cancelado entrava igual a um concluido (ex.: 15/12/2026, 58 pedidos de um
// vendedor suspeito, ~R$ 18 mil de comissao que nao vai ser paga).
//
// A introspecao (__schema/__type) nao responde nessa API e pedir um campo
// inexistente derruba a consulta inteira — por isso os campos de status sao
// descobertos por sondagem (limit:1, um campo por vez). Sem nenhum campo
// aceito, tudo continua sendo somado como antes (e o log avisa).
//
// Os valores exatos nao sao conhecidos com certeza (PENDING/COMPLETED/
// CANCELLED/UNPAID; fraudStatus UNVERIFIED/VERIFIED/FRAUD...): a
// classificacao e por regex tolerante e o log mostra os valores reais.

const CANDIDATOS = {
  no: ['conversionStatus'],
  pedido: ['orderStatus'],
  item: ['fraudStatus', 'displayItemStatus'],
};

let _campos = null;   // resultado em cache (uma sondagem por processo)
let _promessa = null; // chamadas concorrentes esperam a mesma sondagem

function montarSelecao(nivel, campo) {
  if (nivel === 'no') return campo;
  if (nivel === 'pedido') return `orders { ${campo} }`;
  return `orders { items { ${campo} } }`;
}

async function sondar(gql) {
  const fim = Math.floor(Date.now() / 1000), ini = fim - 7 * 86400;
  const campos = { no: [], pedido: [], item: [] };
  let primeira = true;
  for (const nivel of ['no', 'pedido', 'item']) {
    for (const cand of CANDIDATOS[nivel]) {
      if (!primeira) await new Promise((res) => setTimeout(res, 250));
      primeira = false;
      try {
        await gql(`{ conversionReport(purchaseTimeStart:${ini}, purchaseTimeEnd:${fim}, limit:1)`
          + `{ nodes { ${montarSelecao(nivel, cand)} } } }`);
        campos[nivel].push(cand);
      } catch (e) { /* campo recusado: fica de fora */ }
    }
  }
  const aceitos = [...campos.no, ...campos.pedido, ...campos.item];
  if (aceitos.length) {
    console.log('[shopee-status] campos de status aceitos: ' + aceitos.join(', '));
  } else {
    console.warn('[shopee-status] AVISO: nenhum campo de status aceito pela API — '
      + 'pedidos cancelados/fraude NAO estao sendo descontados');
  }
  return campos;
}

// Nunca lanca: falha de sondagem = campo nao aceito.
async function descobrirCamposStatus(gql) {
  if (_campos) return _campos;
  if (!_promessa) {
    _promessa = sondar(gql)
      .catch(() => ({ no: [], pedido: [], item: [] }))
      .then((c) => { _campos = c; return c; });
  }
  return _promessa;
}

function selecaoStatus(campos) {
  const c = campos || {};
  return {
    no: (c.no || []).join(' '),
    pedido: (c.pedido || []).join(' '),
    item: (c.item || []).join(' '),
  };
}

const RE_CANCELADO = /cancel|invalid/i;
const RE_FRAUDE = /^fraud/i;

function casa(re, v) {
  return v !== undefined && v !== null && re.test(String(v));
}

function ehFraude(item) {
  return casa(RE_FRAUDE, item && item.fraudStatus);
}

// Pedido nao pago/pendente continua contando: so cancelado/invalido/fraude sai.
function itemCancelado(item, pedido, no) {
  if (casa(RE_CANCELADO, no && no.conversionStatus)) return true;
  if (casa(RE_CANCELADO, pedido && pedido.orderStatus)) return true;
  if (casa(RE_CANCELADO, item && item.displayItemStatus)) return true;
  return ehFraude(item);
}

function rotuloStatus(item, pedido, no) {
  if (ehFraude(item)) return 'fraude';
  if (itemCancelado(item, pedido, no)) return 'cancelado';
  const st = (pedido && pedido.orderStatus) || (no && no.conversionStatus);
  return st ? String(st).toUpperCase() : '(sem status)';
}

function r2(v) { return Math.round((Number(v) || 0) * 100) / 100; }

function resumirConversao(no) {
  const n = no || {};
  const comissaoNo = parseFloat(n.totalCommission || 0) || 0;
  let vendas = 0, vendasCanceladas = 0, comissaoItensCanc = 0;
  let itens = 0, cancelados = 0;
  const porStatus = {};
  for (const o of n.orders || []) {
    for (const it of (o && o.items) || []) {
      itens += 1;
      const valor = parseFloat(it.actualAmount || 0) || 0;
      const comItem = parseFloat(it.itemTotalCommission || 0) || 0;
      const canc = itemCancelado(it, o, n);
      if (canc) {
        cancelados += 1;
        vendasCanceladas += valor;
        comissaoItensCanc += comItem;
      } else {
        vendas += valor;
      }
      const rot = rotuloStatus(it, o, n);
      const s = porStatus[rot] || (porStatus[rot] = { itens: 0, vendas: 0, comissao: 0 });
      s.itens += 1;
      s.vendas += valor;
      s.comissao += comItem;
    }
  }

  let comissao, comissaoCancelada, valida;
  if (!itens) {
    // Sem itens: decide so pelo status do no.
    const canc = casa(RE_CANCELADO, n.conversionStatus);
    valida = !canc;
    comissao = canc ? 0 : comissaoNo;
    comissaoCancelada = canc ? comissaoNo : 0;
  } else if (!cancelados) {
    valida = true;
    comissao = comissaoNo;
    comissaoCancelada = 0;
  } else if (cancelados === itens) {
    valida = false;
    comissao = 0;
    comissaoCancelada = comissaoNo;
  } else {
    valida = true;
    comissaoCancelada = Math.min(comissaoNo, comissaoItensCanc);
    comissao = comissaoNo - comissaoCancelada;
  }

  for (const s of Object.values(porStatus)) { s.vendas = r2(s.vendas); s.comissao = r2(s.comissao); }
  return {
    valida,
    vendas: r2(vendas),
    comissao: r2(comissao),
    vendasCanceladas: r2(vendasCanceladas),
    comissaoCancelada: r2(comissaoCancelada),
    porStatus,
  };
}

function somarPorStatus(acc, porStatus) {
  const out = acc || {};
  for (const [rot, s] of Object.entries(porStatus || {})) {
    const a = out[rot] || (out[rot] = { itens: 0, vendas: 0, comissao: 0 });
    a.itens += Number(s.itens) || 0;
    a.vendas = r2(a.vendas + (Number(s.vendas) || 0));
    a.comissao = r2(a.comissao + (Number(s.comissao) || 0));
  }
  return out;
}

function logPorStatus(prefixo, data, acc) {
  const ent = Object.entries(acc || {}).filter(([, s]) => (s.itens || 0) > 0);
  if (!ent.length) return;
  ent.sort((a, b) => b[1].itens - a[1].itens);
  const partes = ent.map(([rot, s]) => `${rot} ${s.itens} itens R$ ${r2(s.vendas).toFixed(2)} `
    + `comissao R$ ${r2(s.comissao).toFixed(2)}`);
  console.log(`${prefixo} [shopee-status] ${data}: ${partes.join(' | ')}`);
}

module.exports = {
  descobrirCamposStatus, selecaoStatus, itemCancelado, rotuloStatus,
  resumirConversao, somarPorStatus, logPorStatus,
};
