// rodar-coleta.js — TSP
//
// Ponto de entrada do workflow coletar-comissoes.yml. Primeiro carrega as
// sessões de afiliado enviadas pela extensão Captura Tica
// (dados/tsp/sessoes_afiliados.json, ver sessoes-afiliados.js) para
// process.env; só DEPOIS carrega coletar-comissoes.js, porque ele e
// desempenho.js leem os cookies de process.env no carregamento do módulo.
// Precedência: arquivo > secret. Falha ao ler o arquivo = segue com os secrets.

require('./sessoes-afiliados.js').carregarSessoes().finally(() => require('./coletar-comissoes.js'));
