# CLAUDE.md — Ecossistema Davi Leles (CDV · Tica Promos/TSP · TeamRausch · pessoais)

> Contexto único, igual em todos os repositórios de `davileles`. Leia a seção **0** sempre; depois vá direto à seção do repositório em que está trabalhando (seção 4).
> Este arquivo fica em repositórios **públicos**: nunca coloque aqui token, senha, CPF, telefone ou e-mail de terceiros.

---

## 0. Regras de trabalho (valem para todo repo)

### Comunicação
- Responder **sempre em português (PT-BR)**. O Davi usa muito ditado por voz: interprete texto truncado em vez de pedir esclarecimento.
- Preferir **entregar a mudança pronta** a explicar. Aprovações vêm curtas ("sim", "pode fazer", "faça").
- Mudança significativa: apresentar o escopo antes; correções pequenas: aplicar direto.
- Sempre dizer **arquivo + repositório** de cada mudança.
- O Davi não tem terminal local: trabalha por interfaces web (GitHub web, Railway, Claude). Nunca pedir que ele rode comando local.

### Modelos: Fable analisa e define, Opus executa
- O modelo principal da sessão (**Fable**) faz a **análise, o diagnóstico e a definição** do que será feito: escopo, plano, arquivos envolvidos e critérios de validação.
- **Toda implementação** (editar arquivos, escrever código, rodar as validações) é delegada ao subagente **`executor`** (`.claude/agents/executor.md`, modelo **Opus**), com um plano completo e autocontido — o executor não vê a conversa.
- O executor **não faz commit nem push**. O principal **revisa o diff e as validações** e só então faz commit e push conforme as regras de Git abaixo.
- Se o subagente `executor` não estiver disponível na sessão, delegar a um subagente genérico com `model: opus`. Só implementar direto se não houver ferramenta de subagente — e avisar o Davi.

### Git / deploy
- Commit e push **direto na `main`**, sem branch e sem PR — inclusive em sessão na nuvem que sugira branch `claude/...`.
- O push **publica em produção na hora** (GitHub Pages em 1–10 min; Railway faz deploy automático a cada commit). **Nunca** pedir redeploy manual no Railway.
- Se o push for recusado: `git pull --rebase origin main` e enviar de novo. **Nunca `push --force`.**
- Existe concorrência real (outras sessões, GitHub Actions e o proxy escrevem nos mesmos repos): **sempre partir do estado atual** do arquivo antes de editar (lost update é o risco nº 1).
- Sem git (só API do GitHub):
  - Arquivo único: `GET contents` → SHA **fresco** → `PUT /repos/davileles/{repo}/contents/{arquivo}`. Nunca reutilizar SHA.
  - Vários arquivos atômicos: blobs → tree (`base_tree`) → commit → `PATCH ref`.
  - Arquivo > 1 MB: ler por `git/blobs/{sha}` (a Contents API devolve `encoding:none`). **Não** validar pelo `raw.githubusercontent.com` (cache CDN desatualizado).
  - Depois do push, reler o arquivo e conferir.
  - `painel-cdv/scripts/cdv_commit.py` já implementa isso (SHA fresco, blob > 1 MB, retry em 409, guardas, `--dry-run`).
- Token: sempre via variável de ambiente / credencial da sessão. **Nunca** hardcode de token em código ou em arquivo versionado.

### Validação obrigatória antes de commitar
- `node --check arquivo.js` (ESM: `node --input-type=module --check < arquivo.js`).
- HTML: extrair todos os `<script>` inline (só os que o navegador executa como JS), concatenar e rodar `node --check`.
- `node --check` **não pega** TDZ nem referência inexistente: conferir ordem de declarações e nomes usados.
- Patches por string (python): `assert c.count(OLD) == 1` antes de cada `replace`.
- Arquivos grandes (index.html/server.js de 300 KB a 1,1 MB): usar grep/python, nunca reescrever o arquivo inteiro a partir de saída de ferramenta (pode vir truncada).

### Guardas de CI (`.github/workflows/guardas.yml`)
Presentes em painel-cdv, baileys-server, gestor-cdv, concierge, tudo-sobre-promos e financas. Todos reutilizam `davileles/painel-cdv/.github/workflows/guardas-lib.yml@main` → `painel-cdv/scripts/guardas.mjs`:
1. **Sintaxe** — `node --check` em `.js/.mjs/.cjs` e nos `<script>` inline.
2. **Superfície** — `.github/superficie.json` = `{limiarRemocao:150, arquivos:{<arq>:{minLinhas, obrigatorio:[...]}}}`. Marcadores são strings literais (ex.: `app.get('/status'`, `function enviarWA(`). Se sumirem, o CI falha.
3. **Regressão** — remoção líquida > 150 linhas é barrada, salvo se a mensagem do commit contiver `refactor|refatora|remove|remocao|limpeza|cleanup|deprecat|delet|migra|rewrite|reescrit|split|extrai|extract|revert|[grande]`.
- Renomeou/removeu rota ou função listada? **Atualize `superficie.json` no mesmo commit.** Criou função exportada importante? Acrescente o marcador.

### Convenções de UI (todos os projetos)
- Todo seletor/dropdown com opções em **ordem alfabética**.
- 🛫 para data de ida, 🛬 para data de volta.
- Dois campos de data em sequência (de/até, ida/volta, check-in/check-out): o 2º abre no mês da 1ª data escolhida, não no mês corrente. Marcar o 2º com `data-data-de="id-do-1º"` (vários: `"a,b"`; classe: `".x"`) e incluir o bloco "Par de datas" (`window.__parDatas`) no fim do `<body>` — mesmo código em todos os projetos.
- Cards de revisão no Telegram: **sem blocos expansíveis/colapsáveis**.
- Painel do membro CDV: ícones **Phosphor** (sprite SVG `#i-*`) em vez de emoji de interface.
- Preferir soluções **sem novo serviço externo**.
- **Mesma função em mais de um sistema = mesmo código de comportamento** (decisão do Davi, 19/11/2026). Ex.: 🧾 Notas Fiscais do `tudo-sobre-promos` e 📄 Notas fiscais do `gestor-cdv`; vale também para Buscar voos, alertas, campanhas e o que mais existir nos dois lados. As duas telas têm **as mesmas opções de configuração, na mesma ordem, com os mesmos nomes**, e o servidor de cada uma trata essas opções do mesmo jeito. Diferença entre os sistemas só pode vir de **configuração** (valor escolhido na tela), nunca de comportamento fixo no código. Ao mexer num lado, aplicar no outro no mesmo pedido; o que só existe por natureza de um lado (ex.: fonte das vendas — Hubla × relatórios de afiliados) fica num cartão próprio no fim da tela, e a regra de como ele usa as opções comuns continua igual.
- Horário: sempre `America/Sao_Paulo` (`-03:00` fixo, sem horário de verão).

---

## 1. Mapa dos repositórios

| Repo | O que é | Hospedagem | Domínio / URL | Módulo |
|---|---|---|---|---|
| `painel-cdv` | Proxy central (`index.js`) + painel do membro CDV (`index.html`) + coletores (Actions) + JSONs públicos | Railway (proxy) + GitHub Pages | `cdv-proxy-production.up.railway.app` · `painel.clubedoviajante.com.br` · `ir.clubedoviajante.com.br` | **CommonJS** |
| `baileys-server` | WhatsApp (Baileys) + Telegram (GramJS) + radares de afiliados + filas de envio; `wa-envio/` (Go) | Railway (2 serviços) | `baileys-server-production-ebfe.up.railway.app` | **ESM** |
| `gestor-cdv` (ex-`gerador-cdv`) | Painel de Gestão CDV (ofertas, emissões, alertas, campanhas, reentrada, grupos, config) | GitHub Pages | `davileles.github.io/gestor-cdv` (o antigo `/gerador-cdv/` dá 404) | HTML único |
| `concierge` | Painel do Concierge Estratégico + portal do cliente + cadastro + DS-160 + `lembrete-voo.js` | GitHub Pages (`pages.yml`) | `concierge.clubedoviajante.com.br` | HTML único |
| `roteiros` | Páginas de roteiro publicadas (clientes do concierge e membros) | GitHub Pages | `roteiros.clubedoviajante.com.br` | estático |
| `dados` (**privado**) | Todos os dados sensíveis/persistentes (CDV, TSP, concierge) | — | — | JSON |
| `tudo-sobre-promos` | Painel de gestão Tica Promos/TSP + coletor de comissões | GitHub Pages | `gestao.ticapromos.com.br` | HTML único |
| `tica-grupos` (ex-`davileles-grupos`) | Landings de entrada nos grupos TSP (geral + nichos) | GitHub Pages | `grupos.ticapromos.com.br` | estático |
| `tica-site` | Site público de ofertas | GitHub Pages | `ticapromos.com.br` | estático |
| `tsp-site` | Site público antigo (mesmo conteúdo) | GitHub Pages | `www.tudosobrepromos.com` (domínio não será renovado; vence out/2026) | estático |
| `davileles-site` | Espelho "Promos do Davi" | GitHub Pages | `davileles.com` (guarda-chuva em aposentadoria) | estático |
| `teamrausch` | Sistema do estúdio (Wellhub, agenda, totem, TV, mensagens) — `app/` + `whatsapp/` | Railway (2 serviços) | `app.teamrausch.com.br` (via Cloudflare) · `appteamrausch-production.up.railway.app` | CommonJS |
| `financas` | App de finanças da família + proxy de IA próprio | GitHub Pages + Railway (`proxy/`) | `davileles.github.io/financas` | ESM (proxy) |
| `castanheiras` | Gestão de contas do condomínio Edifício Castanheiras | GitHub Pages + Railway (`api/`) | `davileles.github.io/castanheiras` · `castanheiras-production.up.railway.app` | CommonJS |
| `castanheiras-dados` (**privado**) | `dados.json` + comprovantes do condomínio | — | — | JSON |

Nomes antigos que ainda funcionam só por redirect (não depender deles): `gerador-cdv`→`gestor-cdv`, `davileles-grupos`→`tica-grupos`, `cdv-tsp-dados`→`dados`.

---

## 2. Arquitetura

```
Membro ── painel.clubedoviajante.com.br (painel-cdv/index.html)
                                   │
gestor-cdv · concierge · tudo-sobre-promos · roteiros · baileys-server
                                   │
                    PROXY CDV (painel-cdv/index.js, Railway)
                    ├─ GitHub API → painel-cdv (JSON públicos)
                    │             → davileles/dados (sensíveis, tsp/, concierge/, castanheiras/)
                    │             → concierge (reservas, viagens, cfg…) · roteiros (páginas)
                    ├─ encurtador ir.clubedoviajante.com.br / distribuidor ir.ticapromos.com.br
                    └─ BAILEYS_URL → baileys-server
                                   │
                    BAILEYS-SERVER (Railway)
                    ├─ WhatsApp: conta principal (Baileys) → leitura + DM + reserva
                    ├─ wa-envio (Go/whatsmeow, serviço separado) → envio em grupo de tico-02/03
                    ├─ Telegram: GramJS (fonte de cupons) + 3 bots (TSP, Passagens CDV, Ofertas CDV)
                    ├─ radares Amazon/ML/Shopee/Magalu/Awin
                    ├─ sync-github → davileles/dados/tsp/ · feed-publico → tica-site, tsp-site
                    └─ agenda-actions → dispara workflows (cron do Actions é só fallback)

TeamRausch, financas e castanheiras são ISOLADOS (serviços, tokens e dados próprios).
```

**Regra de impacto:** antes de alterar/remover rota do proxy (`painel-cdv/index.js`), verificar consumidores em `gestor-cdv`, `concierge`, `tudo-sobre-promos`, `baileys-server`, `roteiros` (páginas publicadas), `concierge/lembrete-voo.js` e `painel-cdv/index.html`. Rotas do `baileys-server` são consumidas por `gestor-cdv`, `concierge` e `tudo-sobre-promos`.

---

## 3. Dados e segurança

- **`painel-cdv` e `concierge` são repos públicos** (servem o Pages). Dado pessoal **nunca** vive no `painel-cdv`.
- O proxy decide o repo de cada arquivo (`repoDoArquivo`):
  - `tsp/*`, `castanheiras/*` → `GITHUB_REPO_TSP` (padrão `davileles/dados`)
  - `ARQUIVOS_SENSIVEIS` (`membros`, `perfis`, `cartoes`, `assinaturas`, `desejos`, `campanhas`, `roteiros-membros`, `hubla-webhooks-log`) → `GITHUB_REPO_DADOS`
  - resto → `GITHUB_REPO` (painel-cdv)
  - concierge: `concierge/clientes*.json`, `concierge/ds160.json` → `davileles/dados`; reservas/viagens/cfg/modelos/agendamentos/arquivos → repo `concierge`.
- **Dois "cartões":** `cartoes.json` = cartões **dos membros** (sensível, repo dados). `cartoes-catalogo.json` = catálogo público de cartões de crédito (rotas `/catalogo-cartoes`).
- **Modo dev:** `?env=dev` no front liga `IS_DEV` → header `x-cdv-env: dev` → o proxy lê/grava `X-dev.json` e prefixa commit com `[DEV]`.
- **Escrita concorrente:** `ofertas*.json` e `passagens.json` são escritos pelo proxy e pelo Actions ao mesmo tempo → usar `reconciliar-estado.js` ou Contents API com SHA fresco; nunca `pull --rebase` ingênuo em cima de dado.
- Trocar `CONCIERGE_SESSION_SECRET` ou `GITHUB_TOKEN` do proxy derruba todas as sessões do concierge.

---

## 4. Repositórios em detalhe

### 4.1 `painel-cdv`

**Arquivos**
- `index.js` — proxy Express (CommonJS; `express ^4.18`, `node-fetch ^2`), ~9,4k linhas.
- `index.html` — painel do membro (~10,8k linhas). `CNAME` = `painel.clubedoviajante.com.br`.
- `cdv-redesign.css/.js` — camada visual (tema claro padrão, barra inferior no celular, ⌘K, `window.CDV_DENSIDADE=false` desliga densidade).
- `iata.js` — base gerada de ~4.9k aeroportos (fora do guarda de regressão).
- `transferencia-deducao.js`, `passagens-datas.js`, `passagens-escopo.js` — módulos do proxy. **`transferencia-deducao.js` tem cópia espelhada em `gestor-cdv/index.html`: mudar um exige mudar o outro.**
- Coletores/scripts do Actions: `coletar.js`, `coletar-inter.js`, `coletar-meliuz.js`, `coletar-topcashback.js`, `coletar-radar.js`, `coletar-cartoes.js`, `catalogo-meliuz.js`, `resumo-diario.js`, `arquivar-passagens.js`, `reconciliar-estado.js`, `mensagem-radar.js` (kill switch `AUTO_PUBLICAR_VARIACOES=false`), `alerta-operador.js` (kill switch `ALERTAS_OPERADOR=false`).
- `scripts/guardas.mjs`, `scripts/cdv_commit.py`, `valida_catalogo.py`, `PIPELINE.md` (pesquisa de salas VIP), `diag.html`.
- JSONs públicos: `milhas.json`, `historico.json` (~6 MB), `ofertas*.json`, `alertas.json`, `variacoes-notificadas.json`, `historico-transferencias.json`, `validades-livelo.json`, `saude-coleta.json`, `passagens.json` (janela quente) + `passagens-historico-{ANO}-S{1|2}.json` + index, `links.json` (encurtador), `cliques.json`, `cartoes-catalogo.json` + `cartoes-alvos/fontes/fontes-manuais/captura-pendente.json`, `bandeiras.json`, `lounges-db.json` (274 salas / 113 aeroportos), `meliuz-lojas.json`, `topcashback-lojas.json`.

**Variáveis de ambiente (Railway, serviço proxy)**
`PORT`, `GITHUB_TOKEN` (inclui Actions:write para disparar `lembrete-voo.yml` no concierge), `GITHUB_REPO`, `GITHUB_REPO_DADOS`, `GITHUB_REPO_TSP`, `CONCIERGE_SESSION_SECRET`, `HUBLA_TOKEN`, `RESEND_API_KEY` (sem ela, OTP só no log `[OTP-DEV]`), `ANTHROPIC_API_KEY`, `BAILEYS_URL`, `TSP_TENANT_SECRET` (**igual** ao do baileys-server), `TSP_APPS_SCRIPT` (planilha TSP), `CAMPANHAS_KEY` (header `X-CDV-Op`; sem ela campanhas → 503), `GG_HOSTS`, `GG_HOME`, `GG_EMERGENCIA`, `RASTREIO_FALLBACK`, `MELIUZ_MZSYNC`, `MELIUZ_MZSYNC_R`.

**Autenticação**
- CORS `*`; headers aceitos: `Content-Type, X-TSP-Token, X-CDV-Env, X-CDV-Op, X-CDV-Auth, X-CDV-Servico`; body até 20 MB.
- Membros: OTP por e-mail (`/membros/enviar-codigo` → `/membros/verificar-codigo`, TTL 10 min, em memória); `/membros/verificar?email=` checa `status==='ativo'` em `membros.json`. Onboarding/saída via webhook Hubla (`/webhook/hubla-membros`).
- Admin: `/admin/enviar-codigo` + `/admin/verificar-codigo` com `app: tsp|concierge`; allowlists `ADMIN_EMAILS` / `ADMIN_EMAILS_APP`; operadores TSP em `tsp/tenants.json` (token 7 dias); concierge recebe token de 12 h.
- `/concierge/*`: exige `X-CDV-Auth` (sessão HMAC, revalida allowlist) ou `X-CDV-Servico` (chave de serviço usada pelo `lembrete-voo.js`). Rotas públicas: `POST cadastro`, `POST ds160`, `GET portal`, `GET portal/tema`, `GET alertas`, `POST alerta/disparar`.
- Castanheiras via proxy: allowlist dentro de `castanheiras/dados.json` (hoje o app usa a própria API — ver 4.12).

**Hosts tratados por `req.hostname`**
- `ir.clubedoviajante.com.br/<slug>` → redirect com UTM de `links.json` (13 slugs de programas); `?o=` origem; `?u=` deep link só em domínio do slug; bots de preview recebem página de prévia; slug desconhecido → fallback. Slugs reservados: `ir, ir-stats, g, gg, ping, health, fetch, parceiros, bandeiras, links`.
- `GG_HOSTS` (padrão `ir.ticapromos.com.br, grupo.ticapromos.com.br, grupo.tudosobrepromos.com, ir.tudosobrepromos.com`):
  - `/<slug>` → distribuidor de grupos (= `/g/<slug>`, rodízio de vagas, teto `GG_LIMITE_PADRAO=1010`, `GG_TETO_WA=1024`).
  - `/<loja>/<cod5>-<grupo>` → link rastreado TSP (cache → baileys `/links-rastreio/:codigo` → shard `tsp/links_rastreio_<dia>.json`; prefixo `z` = link fixo).
  - **A ordem de `GG_HOSTS` importa** (o 1º é o exibido) e **não se remove host antigo** (derruba anúncio no ar).
- Classificação de clique (`classificarTrafego`): `preview`, `meta` (faixas IP AS32934), `robo`, `humano` — nada é bloqueado, só não conta. `GET /links/vigia`.
- Clique **nunca** toca GitHub/Baileys na hora: vai para buffer e flush periódico.

**Rotas por domínio (resumo)**
- Infra: `/ping`, `/health`, `/fetch`, `/fetch-oferta` (whitelist de domínios).
- Encurtador/links: `/ir/:slug`, `/ir-stats`, `/links/vigia`, `/links-stats`, `/l/:loja/:cod-:g`, flushes.
- Distribuidor: `/g/:slug`, `/gg/{cliques,links,saude,vagas,grupos-ativos}`, `POST /gg/{links,links/excluir,convite,sync,validar,flush}` (`tsp/grupos-links.json`; guarda anti-destruição impede memória vazia sobrescrever remoto).
- Cashback: `/inter/gift-cards`, `/meliuz/*`, `/topcashback/cashback`.
- Alertas/ofertas: `/alerta`, `/alertas/operador`, `/ofertas/{pendentes,aprovar,aprovar-e-enviar,rejeitar,rejeitar-todas,enviar,publicar,mensagem/:id}`.
- Passagens: `/passagens/{registrar,excluir,listar,comportamento,panorama}`.
- Membros e dados do membro: `/membros/*`, `/perfis/*`, `/milhas/*`, `/cartoes/*`, `/assinaturas/*`, `/compras/desejos{,/aviso}`.
- IA: `/ia/{extrair-reserva,reclamacao,roteiro-chat,roteiro-extrair}` (modelo `claude-sonnet-4-6`).
- Concierge: `/concierge/{reservas,viagens,demandas,clientes,clientes-perfil,ds160,cfg,modelos,msgs-enviadas}` (GET/POST), `cadastro`, `ds160/status`, `pendentes{,/aprovar}`, `portal{,/tema}`, `alerta` (POST/DELETE), `alertas`, `alerta/disparar`, `lembretes/checar`, `agendamento` (POST/DELETE), `agendamentos{,/checar}`, `arquivo{,/:reservaId,/:reservaId/:idx}`.
- Roteiros: `/roteiros/{publicar,meus,dados,doc-upload,doc-meta}`.
- Parceiros/lounges/cartões: `/parceiros*`, `/lounges/{buscar,sala,aeroportos}`, `/catalogo-cartoes*`, `/bandeiras`.
- TSP/afiliados: `/tsp/planilha?sheet=` (Apps Script lido **pelo proxy** — direto dá 404 com Chrome multi-conta), `/afiliados/{comissoes,descobertas,rastreio}`.
- Campanhas: `/campanhas{,/ativa,/status,/excluir,/contato,/midia,/midia/:arquivo}`.
- Castanheiras: `/castanheiras/{login,dados,acessos}`.

**Workers internos do proxy (`setInterval`)**
flush de cliques (10 min), `ggSincronizar` + validação de convites (4 min / 6 h), flush gg (2 min), cliques de convite e de links (5 min, `tsp/cliques_*_<dia>.json`), `checarLembretes` (10 min), `checarAgendamentos` do concierge (5 min, retenção 7 d, até 5 tentativas), `dispararLembreteVoo` (30 min → `workflow_dispatch` do `concierge/lembrete-voo.yml`).

**Painel do membro (`index.html`)**
- Abas: `inicio, comparador, radar, passagens, mapa, milhas, lounges, calculadoras, reclamacoes, roteiros, cartoes`.
- **Gestão de Milhas liberada para todo membro logado** (FIFO de custo, assinaturas recorrentes, transferências).
- `DEV_EMAILS` + `devAcesso()` restringem **só** a sub-aba Admin do Comparador de Cartões (`ct-sub-admin`, `ctGerarAnalise`, `ctExtrairFila`) e abas de dev.
- Sessão em `localStorage['cdv_auth']` (7 dias). `_BASE` fixo no proxy de produção. Chart.js 4.4.1, Montserrat, Phosphor.
- `PROGRAMS[].cashback:true` exclui o programa da disputa de "melhor opção".

**Workflows**
| Workflow | Gatilho | Faz |
|---|---|---|
| `coletar-historico.yml` | cron 3/3h (fallback; disparo real de hora em hora pelo `agenda-actions.js` do baileys) | `coletar.js`, `coletar-inter.js`; Méliuz/TopCashback só nas janelas; commit com `reconciliar-estado.js` (até 5 tentativas) |
| `radar-ofertas.yml` | 3/3h | `coletar-radar.js` (RSS → IA → `ofertas-pendentes.json`) |
| `resumo-diario.yml` | seg–sex (fallback; real 18h05 SP pelo baileys) | agenda resumo 20h SP em `cdv_ofertas`/`cdv_emissao` |
| `arquivar-passagens.yml` | diário 04:00 UTC | arquiva em shards semestrais (grava o shard **antes** de reduzir `passagens.json`) |
| `catalogo-meliuz.yml` | seg | `meliuz-lojas.json` |
| `coletar-cartoes.yml` | seg + dispatch com parâmetros | catálogo de cartões + `valida_catalogo.py --corrigir` |
| `guardas.yml` / `guardas-lib.yml` | push/PR | guardas (seção 0) |
Cron do GitHub está degradado (atrasa 2–4 h): disparo real vem do Railway; crons são fallback e os jobs são idempotentes.

**Catálogo de cartões (`cartoes-catalogo.json`)**
- Campo factual sem URL oficial é zerado (`valida_catalogo.py`, espelhado no `coletar-cartoes.js`). Procedência por campo.
- Normalização de `emissor`: Banco Bradesco S.A.→Bradesco; BTG Pactual S.A.→BTG Pactual; BRB/BRBCARD→BRB; Caixa Econômica Federal→CAIXA; variantes Itaú→Itaú; Sicoob→Sicoob; variantes Unicred/null→Unicred; Banco Inter S.A.→Banco Inter; Santander→Santander; XP→XP; Banestes→Banestes.

**Salas VIP (`PIPELINE.md`)**: fontes autoritativas DragonPass, Priority Pass, LoungeKey (Visa Airport Companion = DragonPass); LoungePair/LoungeReview só enriquecem; nome limpo sem data/status; nunca listar DragonPass via Google.

---

### 4.2 `baileys-server`

**Base**
- `package.json`: `"type":"module"` (**ESM — `require()` é inválido**), node ≥20, `start: node --require ./suppress-noise.cjs server.js`. `@whiskeysockets/baileys` **7.0.0-rc14 fixo**, `telegram` (GramJS), express, cors, multer, pino 8, qrcode, sharp (import dinâmico).
- `railway.json`: `numReplicas: 1`, `overlapSeconds: 0` (duas instâncias = loop 440), `drainingSeconds: 25`, volume `/app/sessao`, **sem healthcheck de propósito**.
- `server.js` (~21,9k linhas, 1,1 MB): monólito. Tem `RUNBOOK.md` (operação/incidente).

**Módulos**: `radar-amazon.js` (Creators API + estado compartilhado do radar: trilhas, destinos, cupons, templates, vitrine, listas, escala de números `turnosTsp/contaDoTurno/numerosGrupo/contaDoGrupo`), `radar-ml.js` (OAuth, token em `sessao/ml_token.json`), `radar-shopee.js` (GraphQL SHA256), `radar-magalu.js` (só converte link; preço do texto → `precoDeReferencia:true`), `radar-awin.js` + `awin-feed.js` + `awin-ofertas.js`, `monitor-precos.js`, `preco-de.js`, `categorizador.js`, `config-tsp.js`, `config-cdv.js` (`PAPEIS_CDV=['config','aprovar','disparar','avisos']`), `sync-github.js`, `feed-publico.js`, `links-rastreio.js`, `bot-tsp.js`, `bot-cdv-passagens.js`, `bot-cdv-ofertas.js`, `telegram-core.js`, `telegram-faxina.js`, `agenda-actions.js`, `insercao-ml-auto.js`, `matching-desejos.js`, `tenants.js`, `grupos-gestao-ui.js`, `suppress-noise.cjs` (**precisa ser .cjs**).

**`wa-envio/` (Go + whatsmeow)**
- Motor **só de transporte** para envio em grupo das contas secundárias (resolve "Aguardando mensagem" redistribuindo sender key). Serviço Railway separado: Root `wa-envio`, Watch Paths `/wa-envio/**`, volume `/data`.
- Env: `WA_ENVIO_TOKEN`, `PORT=8080`, `WA_LOG_NIVEL`, `QUARENTENA_H` (24 h após pareamento novo; 0 desliga), `LEITURA_URL`, `LEITURA_CONTAS`, `LOG_RETRY_GRUPOS`, `DATA_DIR`.
- No server.js: `WA_ENVIO_URL=http://wa-envio.railway.internal:8080`, `WA_ENVIO_TOKEN`, `WA_ENVIO_CONTAS` (CSV liga o motor por conta), `WA_ENVIO_GRUPOS`. O server.js só enfileira; timeout 115 s.
- Erro traz `fase`: `validacao|conexao|quarentena|preparo|upload|envio`. Antes do envio → cai no Baileys do mesmo número. **`fase: envio` (ambíguo) nunca é reenviado por outro número → outbox.**
- Leitura em sombra via `/interno/wa-leitura/{grupos,mensagens,participantes,comparacao}`.
- `POST /contas/{id}/apagar {jid,id}`: apaga para todos uma mensagem que a própria conta enviou (`BuildRevoke` com sender vazio).

**Contas WhatsApp (decisão de 17/09/2026)**
- `principal`: lê as passagens do CDV e as fontes do TSP (WhatsApp/Telegram), faz as funções base (DM, Hubla, campanhas, resolver JID) e é **reserva** quando outro número falha.
- `tico-02` e `tico-03`: **exclusivos para disparo em grupos** (via wa-envio). tico-02 não está nos grupos monitorados do CDV.
- Shield (remoção de golpistas) em modo PROTECT sai de tico-02/03, **nunca da principal** (`permitirPrincipal` desligado).
- `paulo`: conta do heartbeat. Contas de tenant: `t-<tenant>-<apelido>`. Credenciais em `sessao/contas/<id>/`.
- Quem dispara: `contaDoGrupo` → `contaDoTurno` → `principal`; se cair, `enviarPorContaSubstituta`. CDV: `contaEnvioCdv()`.
- 16/09/2026 a principal foi bloqueada após usar a aba Reentrada (adicionar ex-aluno em grupos) — tratar ações em massa de grupo com cautela.

**Grupos**
- `GRUPOS` (getters): `tsp_cupons`, `cdv_ofertas`, `cdv_emissao`, `cdv_executiva`, `operador`.
- `ehGrupoTsp(jid)` é **allowlist** (operador, cupons, `radarDestinos()`, destinos das trilhas) — na dúvida não marca. Controla marca d'água e links rastreados. `ehGrupoCdv()` bloqueia marca por redundância.
- Grupo do operador (`GRUPOS.operador`): **só alertas graves** (avisos de entrega suspeita e de lista concluída foram retirados).
- Toda emissão em **executiva** publicada no grupo Emissões CDV deve ser **replicada** no grupo "Emissões em executiva - CDV".

**Saída (camadas, não quebrar)**
1. `saidaSerializada()` — nunca dois `sendMessage` simultâneos; `_saidasEmVoo` adia reconexão (teto 2 min).
2. Portão de publicação global (`comPortaoDePublicacao`) — uma publicação por vez, intervalo aleatório 45–75 s; só `opcoes.semPortao` escapa.
   - **Prioridade máxima** (desde 30/10/2026): o portão tem duas faixas. Publicação prioritária (`prioridade:true` na lista salva/`POST /listas`, no `POST /listas/disparo-unico`, no `POST /enviar` com `quando:'janela'` e, desde 08/11/2026, no `POST /painel/aprovar` — caixa ⚡ em cada card de cupom/oferta da aba Aprovar — e no bot @ticopromosbot: botão **⚡ Prioridade máxima** em Criar cupom, Criar oferta e nos cards de revisão; mensagem livre do bot e o modo "Agora" do painel já saem na hora, fora do portão. Regra do Davi: a opção de prioridade tem de existir igual no site, na extensão e no bot; herdada por `prioridadeEnvioCtx`, AsyncLocalStorage) passa na frente de tudo — só espera a que já está saindo e 15 s de folga. Enquanto houver **lista prioritária andando** (`listasPrioritariasAtivas`: não pausada, dentro da janela, próximo item perto, iniciada há < 12 h), as publicações normais (capturas dos grupos-fonte, Telegram, monitor, outras listas) ficam **seguradas** no portão e voltam a andar quando ela termina — nada se perde. Na lista prioritária a cadência conta do **início** de cada item (3 min = 16:45, 16:48…) e um `setTimeout` (`agendarTickLista`) acorda no segundo exato, sem esperar o tick de 15 s. `GET /listas` devolve `portao` (`estadoPortao()`). Motivo: em 29/10 a lista OUTLETPRIME de 3 min saiu de 10 em 10 min atrás das capturas dos grupos-fonte. Fila do CDV (`filaEnvio`) e envio manual imediato não passam pelo portão e não são segurados.
3. `msEntreGrupos` entre destinos.
4. Outbox `sessao/outbox_falhas.json` (backoff 1–30 min, TTL 6 h, 12 tentativas).
5. Janela 8h–21h SP no worker da fila; listas passam pelo portão.

**Variáveis de ambiente principais**
- Núcleo: `PORT`, `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `GITHUB_REPO_DADOS` (padrão no código ainda `davileles/cdv-tsp-dados` → funciona por redirect; ideal `davileles/dados`), `GITHUB_PASTA_DADOS` (`tsp`), `GITHUB_REPO_PUBLICO` (`davileles/tsp-site,davileles/tica-site`), `HUBLA_TOKEN`, `RESEND_API_KEY`, `ALERTA_EMAIL`, `CAMPANHAS_KEY`, `TSP_TENANT_SECRET`.
- Telegram: `TG_API_ID`, `TG_API_HASH`, `TG_GRUPO` (canais-fonte de cupom, ex. `@juaocupons`, `@fadadoscupons`), `TG_CANAIS_IGNORADOS`, `TG_FAXINA_DIARIA`, `TELEGRAM_BOT_{TOKEN,SECRET,ADMINS}`, `TELEGRAM_BOT_PASSAGENS_*`, `TELEGRAM_BOT_OFERTAS_*`, `OFERTAS_POLL_MIN`, `BOT_TSP_URL`.
- Flags (padrão): `AUTO_ENVIO_CUPOM` (sombra: off|sombra|on), `AUTO_ENVIO_OFERTA` (off), `AUTO_ENVIO_ALERTA` (on), `GATE_ASSIMETRICO`, `PISO_AUTO_ALERTA`; config do painel `autoEnvio.*` tem precedência.
- ML: `ML_SO_API=1` (o Railway não lê página pública do ML; só API oficial; sonda diária `ML_SONDA_PAGINA_H=24`), `ML_PAGINA_{EXTENSAO,TETO,JANELA,ESPERA_MS,TESTE_MIN}` (leitura de página pelo Chrome do operador, `paginas-ml.js`), `ML_SOCIAL`, `CUPONS_ML_PAUSADO` (sync antigo pelo Railway, segue pausado), `CUPONS_ML_LEITURA` (1; leitura de validade pela extensão), `CUPONS_ML_LEITURA_{MIN,JANELA}` (120 · 8-23), `CUPONS_ML_INSERCAO_AUTO`, `CUPONS_ML_EXTENSAO_TOKEN`, `CUPONS_ML_AUTO_{AGRUPAR_MIN,TETO,JANELA,ESPERA_MAX_MIN,SELETORES}` (as antigas `TETO_DIA/ATRASO_MIN/LOTE/PAUSA_MIN/FOLGA_PCT` são ignoradas).
- Amazon `AMZ_*`, Awin `AWIN_*` (`AWIN_OFERTAS` off|fila|on), `MAGALU_PRECO_TTL_H`.
- `MARCA_DAGUA` (1; `@TICAPROMOS` em imagens só de grupos TSP — é path vetorial, trocar texto = gerar novo path), `RASTREIO_LINKS`, `RASTREIO_BASE` (`https://ir.ticapromos.com.br`), `MATCH_DESEJOS`, `AGENDA_ACTIONS`, `SURDEZ_EXIT`, `PUBLICACAO_SILENCIO_MIN`, `HEARTBEAT_*`, `RESUMO_MANHA_HM` (07:55), `RESUMO_DIARIO_HORA`, `OUTBOX_TTL_H`, `LISTA_JANELAS`, `MEMBROS_TETO`, `RODIZIO_VAGAS_MIN`, `TRAFEGO_*`, `FAXINA_*`, `ENVIADAS_MAX_MB`.
- Credenciais editáveis no painel (`config_tsp.json` → `aplicarCredenciais()` injeta em `process.env`, **prioridade sobre a env do Railway**): `AWIN_*`, `SHOPEE_*`, `ML_*`, `AMZ_*`, `MAGALU_LOJA`, `ANTHROPIC_API_KEY`, `TG_API_*`, `GITHUB_TOKEN`, `GITHUB_REPO_DADOS`. `estadoCredenciais` nunca devolve o valor.

**Rotas (252; 193 obrigatórias em `superficie.json`)** — tenant por token (`X-TSP-Token`/`?tsp_token=`); sem token = `tsp`; **token inválido = 401, nunca cai na raiz**.
- Saúde/sessão: `/`, `/status`, `/health`, `/painel`, `/painel-json`, `/qr`, `/pair`, `/sessao/diagnostico`, `POST /reconectar|reset-sessao|reset-sessao-completo|reset-sender-keys|renovar-identidade|curar-conflito`, `/manutencao/*`.
- Envio: `POST /enviar|enviar-imagem|enviar-arquivo|enviar-audio`. `POST /enviar` aceita `quando:'janela'` (gerador TSP, abas Criar cupom/Criar oferta/Mensagem → "🕐 Na janela", padrão): cupom usa a janela dos cupons (`janelaCupom`, respeita "só dias úteis"); oferta/mensagem usam a janela de publicação do monitor (`publicacao.janelas`, fallback `LISTA_JANELAS`); dentro dela publica pelo portão de publicação em segundo plano, fora vira agendamento para a próxima abertura. `GET /janela-disparos?tipo=cupom|oferta` informa a janela ao painel.
- Contas: `/contas*`. Grupos: `/grupos*`, `/grupos/censo*`, `/grupos/membros/{eventos,hoje,ltv,permanencia,resumo,retencao,trafego}`, `/grupos-gestao/*`, `/gg/*`, `/monitor*`.
- Fila/aprovação: `/fila-envio*`, `/painel/*`, `/operacao/*`.
- Cupons: `/cupons/*`. Marketplace: `/mkt/*`, `/vitrine*`, `/listas*`, `/templates*`, `/tsp/*`, `/ml/*`, `/shopee/*`, `/magalu/*`, `/awin/*`.
- Monitor de preços: `/monitor-precos{,/config,/produtos,/curadoria,/dinheiro-na-mesa,/vereditos,/fila/:asin{,/publicar,/recusar},…}`.
- Reenvio/links: `/reenvio/candidatos`, `/links/repasse`, `/links-rastreio/*`, `/rastreio/*`.
- Shield: `/shield`, `/shield/config`, `/shield/grupo/:jid`, `/shield/falso-positivo/:id`.
- Alertas: `/alertas*`, `/alertas/travas` (trava só some quando a correção está no ar). Financeiro: `/financeiro/mensal`.
- CDV: `/cdv/*`, `/config-cdv*`, `/radar/*`, `/historico-seats*`, `/backfill-passagens`.
- Config/tenants/sync: `/config-tsp*`, `/tenants*`, `/sync*`, `/publico/{estado,publicar}`.
- Telegram: `/tg-auth*`, `/tg/*`, `/bots/diag`, webhooks `/bot-tsp/webhook/<SECRET>` etc.
- Hubla `POST /webhook/hubla`; campanhas `/campanha/*`; `/agendamentos*`; `/agenda-actions*`; `POST /api/claude` (proxy IA usado pelo gestor-cdv).

**Integrações**
- Proxy CDV fixo em `CDV_PROXY_URL` (server.js e `matching-desejos.js`): `/passagens/registrar`, `/ofertas/pendentes`, `/fetch-oferta`, `/gg/*`, `/links-stats`, `/afiliados/comissoes`, `/tsp/planilha?sheet=trafego`, `/campanhas/*`, `/compras/desejos*`.
- **Espelhos:** `PROGRAMAS_SLUG` e `IR_BASE` (`https://ir.clubedoviajante.com.br/`) devem ser iguais aos de `gestor-cdv/index.html`.
- `sync-github.js`: baixa no boot e faz push com debounce de 10 s para `dados/tsp/` (`cupons_base.json`, `vitrine.json`, `templates.json`, `listas.json`, `radar_config.json`, `config_tsp.json`, `config_cdv.json`, `awin_config.json`, `tenants.json`, `grupos_*`, `rastreio.json`, `categorias.json`…).
- `feed-publico.js`: publica `dados/feed.json` e `dados/cupons.json` em tica-site e tsp-site (debounce 10 min, varredura 30 min). Operação: `GET /publico/estado`, `POST /publico/publicar`.
- Disco `./sessao` (volume), sempre `escreverAtomico` (tmp + rename).

**Nunca faça (sessão WhatsApp)**
- **Nunca apagar `pre-key-*`, `creds.json`, `app-state-sync-*`** (Bad MAC permanente até novo QR). Só `session-*` e `sender-key-*` podem ser apagados — e `sender-key-<grupo>` anda junto com `sender-key-memory-<grupo>`.
- Erro 500 de stream nunca apaga sessão: só reconecta com backoff.
- Flush da sessão antes de qualquer `process.exit`.
- Nunca montar JID concatenando `@s.whatsapp.net` → usar `resolverJidWhatsApp`.
- `/reset-sessao-completo` só como último recurso. Nunca mudar `numReplicas`/`overlapSeconds`/healthcheck.
- Preservar os blocos de integração Telegram do server.js em qualquer edição.

---

### 4.3 `gestor-cdv` (Painel de Gestão CDV; ex-`gerador-cdv`)
- `index.html` (~6,1k linhas) é o painel inteiro. `index.js` é **servidor Express legado** não usado em produção, mas protegido pelo `superficie.json` (≥360 linhas, 11 rotas): se for remover, remover junto do marcador e com `limpeza` na mensagem.
- Abas: ✈️ **Oferta** (Link/Texto/Arquivo → IA monta mensagem), 🎟️ **Emissão** (`tab-milhas`; IA extrai JSON de emissões), 🔔 **Alertas** (fila do painel Baileys: aprovar/rejeitar/reformatar/reprocessar/mesclar/limpar), ✅ **Enviadas hoje**, 📡 **Aprovar Ofertas**, 📣 **Campanha** (blocos texto/imagem, público, ritmo, CSV, variáveis), 👥 **Reentrada**, 🛡️ **Grupos** (carrega `SERVER/grupos-gestao/ui.js`), ⚙️ **Config** (contas, QR, admins, entrada em grupos, fila).
- Constantes: `CDV_PROXY` (proxy) e `SERVER` (baileys). IA via baileys `/api/claude`. Links via `IR_BASE` + `afiliarLink()/afiliarTexto()`.
- **Sem login** (organiza, não tranca). Só a aba Campanha exige chave de operador (`X-CDV-Op`, guardada em `sessionStorage['cdv_camp_key']`). `localStorage` só para `cdv_gerador_tema`.
- Regras dos prompts de IA: **nunca** citar a fonte/blog nem usar link do blog; "programa" = programa de fidelidade, não a companhia aérea.

**Regras de negócio CDV (alertas/emissões)**
- Alertas de passagem vêm de grupos WhatsApp monitorados → extração IA → fila pendente → aprovação.
- Auto-envio de emissão aprovada quando pontos ≤ média histórica ± tolerância.
- **Alaska Atmos é proibido de envio automático** — sempre aprovação manual.
- Comparador: abas de compras bonificadas e transferências bonificadas; parceiros Tier 1 recebem mensagens individuais; projeções de frequência/próximo aumento.
- Coleta de passagens do seats.aero é feita por automação de navegador (API bloqueada para o Brasil) e entra por `/passagens/registrar`.

---

### 4.4 `concierge` (Concierge Estratégico)
- Arquivos: `index.html` (~10,5k linhas, painel), `portal.html` (portal do cliente), `cadastro.html` (formulário público com ViaCEP), `ds160.html` (formulário público do visto americano), `iata.js`, `lembrete-voo.js`, `tc.html` (página empacotada avulsa, sem ligação). Deploy por `.github/workflows/pages.yml`.
- Dados versionados **no próprio repo** (escritos pelo proxy): `reservas.json`, `viagens.json`, `demandas.json`, `modelos.json`, `agendamentos.json`, `cfg.json`, `msgs-enviadas.json`, `debug-log.json`, `alertas-concierge.json`, `arquivos/RES-<ts>_<n>.json` (anexos base64). Clientes ficam em `davileles/dados/concierge/`.
- Abas: Reservas, Nova Reserva (anexos → `/ia/extrair-reserva` por tipo: voo/hotel/carro/passeio/seguro; HTML vai como texto, PDF/imagem como documento; `normalizarAnoDatas()` completa ano), Demandas, Viagens, Clientes (inclui pendentes de aprovação), Mensagens (modelos + envio em massa `_massa*`), Gerar Roteiro, Config.
- **Autenticação:** OTP por e-mail (`/admin/*-codigo` com `app:'concierge'`) → token no cookie `cdv_conc_sess` (12 h). Wrapper global de `fetch` injeta `X-CDV-Auth` em `/concierge/*`; 401 → apaga cookie e recarrega.
- **Zero localStorage/sessionStorage** para estado. Único resto: `localStorage['concierge_cfg']` como migração/fallback legado — não expandir.
- Config (`/concierge/cfg` → `cfg.json`): grupo de alertas, URL do Baileys, conta de envio, tema, `valoresPontos`. `saveCfg` com debounce de 700 ms (POSTs concorrentes brigavam pelo SHA).
- Variáveis de modelo (`rv()`): `{{nome}}`, `{{primeiro_nome}}`, `{{pnr}}`, `{{link_roteiro}}` (`https://roteiros.clubedoviajante.com.br/<slugRoteiro>/`), `{{nome_viagem}}`, `{{economia}}`, voo (`{{cia}}`, `{{origem}}`, `{{destino}}`, `{{data_ida}}`, `{{hora_partida}}`, `{{nvoo_ida}}`…), prefixos `seguro_*`, `trem_*`, `ferry_*`, `loc_*`, `hotel_*`, `status_*`, `disp_*`, `acumulo_*`.
- Modelo: `{id, nome, texto, modo: manual|programado, gatilho, antecedencia:{valor,unidade}, horaRef}`. Agendamentos → `agendamentos.json`, worker do proxy a cada 5 min.
- **`lembrete-voo.yml`**: de hora em hora + dispatch pelo proxy; Node 20, 3 tentativas. Secrets `CDV_CONCIERGE_TOKEN` (→ `CDV_GITHUB_TOKEN`) e `CDV_SERVICO_CONCIERGE` (→ `X-CDV-Servico`). Gatilhos: `voo_ida_dt`, `voo_ida_d`, `voo_volta_dt`, `voo_volta_d`, `checkin`, `seguro_inicio`, `seguro_fim`, `viagem`, `primeiro_voo_viagem`. Alerta interno de check-in 26 h antes de cada trecho. Fuso pelo aeroporto de partida (`IATA_TZ`).
- **O painel NUNCA escreve `msgs-enviadas.json`** (só o job; chaves `"MOD-x|RES-y"`).
- DS-160: `ds160.html` → `POST /concierge/ds160`; painel acompanha `/concierge/ds160/status`.
- Portal (`portal.html`): tema escuro premium, `font-weight:300`, branco sobre `#0a0c12`, sem partículas/efeitos.
- Modelo do serviço (contexto): contrato de 12 meses (contratante, cônjuge e filhos), pagamento único por link, assinatura via ZapSign, atendimento dias úteis 8h–18h; após assinar, cliente preenche cadastro (dados, beneficiários, logins de fidelidade); aprovações de emissão acontecem na conversa.
- Planejado: extensão Chrome do concierge que preenche cadastros em sites (cias, hotéis) com dados do cliente — primeiro fechar autenticação das rotas `/concierge/*`, depois usar o mesmo login OTP.

### 4.5 `roteiros`
- Raiz: `CNAME`, `README.md`, `CLAUDE.md`, `system-prompt-final.md` (assistente de roteiros: 11 perguntas uma a uma, entrega em blocos de 2 dias), `template/index.html`, `assets/images/`. **Sem `index.html` na raiz.**
- Cada roteiro = pasta `<slug>/` com `index.html` autocontido, `capa.jpg` (Open Graph), `docs/*.pdf`, `docs-meta.json`.
- Publicação só pelo proxy (`POST /roteiros/publicar {slug, html}`), que injeta OG, sobe a capa e comita com o token do servidor.
  - Concierge: com `viagemId`, grava `slugRoteiro`, `urlRoteiro`, `roteiroPubEm` em `viagens.json` (origem do `{{link_roteiro}}`).
  - Membros: pastas `membro-<cidade>-<id5>`, registro em `roteiros-membros.json` (repo dados).
- Pages leva até ~10 min para atualizar. Visual: Barlow Condensed + Plus Jakarta Sans no tema escuro CDV.

### 4.6 `tudo-sobre-promos` (painel Tica Promos/TSP — `gestao.ticapromos.com.br`)
- `index.html` (~14,7k linhas) é o painel; `gestao.html` e `painel.html` só redirecionam para `./` (manter por links antigos).
- Navegação por `SECOES` (aba nova → incluir em `SECOES` **e** `ROTULO_ABA`): Hoje (`hoje`, `alertas`) · Publicar (`aprov`, `filaenvio`, `agend`, `enviadas` — apagar para todos o que saiu nos grupos nas últimas 48 h, `divulg`, `cupom`, `oferta`, `disparos`, `livre`) · Catálogo (`vitrine`, `cupons`, `monprecos`, `avisos`, `descobertas`) · Resultados (`comissao`, `cliques`, `rastreio`, `trafego`+LTV) · Grupos (`grupos` Trilhas, `dist`, `admgrupos`, `saude`) · Ajustes (`config` Negócio/Técnica, `templates`, `conexao`).
- **Não remover os botões de `#tabs-legado`** (fora da tela): os badges (`#aprov-badge`…) são filhos deles.
- Login OTP (`app:'tsp'`) → `localStorage.tsp_auth` (24 h). `fetch` interceptado envia `X-TSP-Token` ao baileys e ao proxy; abas próprias usam `?tsp_token=` (`urlComToken()`). Operador (tenant ≠ `tsp`) não vê Comissão/Tráfego/LTV/Resultados (`html.visao-operador`, `localStorage['tsp-visao']`).
- Os endpoints novos do roadmap (fases 1–5 no baileys) **ainda não são consumidos** por este front.
- **Nota das ofertas** (18/11/2026, aba Grupos → 🏅 Nota das ofertas, `notaof`, funções `nof*`): lê `GET /mkt/notas?dias=1|3|7` do baileys-server (resumo, distribuição das notas, tabela por trilha com quantas passariam em cada corte 30–70 e com a mínima atual, exemplos barrados e perto do corte) e grava `POST /mkt/notas/config` (modo off/sombra/ativo — ligar o ativo pede confirmação —, mínimas geral, de produto de nicho nos gerais, padrão de nicho e por nicho, janela de outras fontes). Só leitura e ajuste: nada dispara daqui. Regra da nota em `baileys-server/CLAUDE.md` (4.9).
- **Divulgações** (aba `divulg`, funções `dv*`, 24/11/2026): filtro de período (De/Até + atalhos Hoje, Ontem, 7 dias, 30 dias, Este mês, Mês passado; máx. 93 dias, um shard de `GET /operacao/historico-envios?mes=` por mês do período) e **Agrupar por Nicho | Plataforma**. Nicho do envio = grupos de nicho que receberam (`gruposNicho` do histórico; registro antigo cai nos grupos de `/operacao/divulgacoes-grupos`) traduzidos pelas trilhas com `categoria` (`/mkt/config`). Gráfico empilhado usa balde único (um nicho, Vários nichos, Só gerais, Sem registro de grupo) para somar o total; a tabela Por nicho conta alcance (soma pode passar do total). Um dia só → gráfico hora a hora; clicar numa barra de dia abre aquele dia. Cartão **Nicho × plataforma** (`dvTabelaNichoPlat`, 02/12/2026): linhas = nichos (alcance, como "Por nicho") + Só gerais, colunas = Amazon/Mercado Livre/Shopee (Magalu/Outras só se houver), rodapé = itens do período por plataforma.
- **Coletor de comissões** (`coletar-comissoes.yml`, 01:30 e 20:00 SP, D-1; `concurrency` sem cancelamento): secrets `AMAZON_COOKIE`, `AMAZON_COOKIE_TS`, `ML_COOKIE`, `SHOPEE_COOKIE`, `SHOPEE_APP_ID`, `SHOPEE_SECRET`, `GH_TOKEN_DADOS`, `AWIN_TOKEN`, `AWIN_PUBLISHER_ID`. `REPO_DADOS: davileles/dados` **fixado no YAML de propósito** (não remover). Grava em `dados/tsp/`: `comissoes-afiliados.json`, `desempenho-produtos.json`, `vendas-descobertas.json`, `categorias-amazon.json`, `epc-produtos.json`.
  - Amazon: JSON embutido em `/p/reporting/earnings` — **não migrar para XHR `/reporting/*`** (401).
  - `desempenho.js` em try/catch — **nunca pode derrubar a coleta principal**.
  - `cliques/vendas/comissao` = foto (gravada uma vez); `vendasRev/comissaoRev` = revisão dentro de `JANELA_REV`. O painel usa a foto.
- **Notas Shopee** (18/11/2026, aba Resultados → 🧾 Notas Shopee, oculta na visão de operador): NFS-e das **comissões extras que vendedores da Shopee pagam ao Tica Promos**, emitidas **direto no Emissor Nacional** (Sefin Nacional), sem eNotas — empresa do Davi é Simples Nacional em Belo Horizonte, já obrigada ao Emissor Nacional. Servidor: `baileys-server/notas-shopee.js`. Fluxo mensal: do dia `diaInicio` (padrão 5, folga para o relatório assentar) em diante o servidor pede o relatório do **mês anterior** à extensão Captura Tica (`GET /notas-shopee/tarefa`, token da extensão); a extensão (`extensao/relatorio-shopee.js`, 2.14.0, a cada 30 min) abre `affiliate.shopee.com.br/report/monthly_report` numa janela minimizada, troca para 100 por página, passa as páginas pela tela e **só escuta** as respostas `queryAffiliateMonthlyReport` que a própria página recebe (chamar a API por fora cai em captcha — a página assina cada chamada); devolve em `POST /notas-shopee/relatorio`. Comissão vem em 1/100.000 (1175976 = R$ 11,76), conferida contra a tela. Mês atrasado ou extensão fora do ar: no painel, **📂 Importar CSV do mês** (o CSV do Exportar da Shopee, convertido no navegador e enviado a `POST /notas-shopee/mes/:mes/importar`, mesmo caminho da extensão) ou 🛒 Buscar relatório (pede à extensão qualquer mês); depois 📤 Emitir. Competência (`dCompet`) configurável: **data da emissão** (padrão — não mexe em mês do Simples já apurado) ou último dia do mês da comissão. Conversão: uma nota por CNPJ/CPF (soma lojas), estrangeiros/sem documento fora. Emissão: DPS montada pelo módulo (série própria `70`; o eNotas usa a série 1), assinada XMLDSig RSA-SHA1 + C14N com o **certificado A1** (validado contra a assinatura de uma nota real aceita), enviada em mTLS a `POST /SefinNacional/nfse` (`dpsXmlGZipB64`); número da DPS gravado antes do envio e resposta perdida confere `GET /dps/{id}` antes de reenviar (nunca duplica). Tomador com endereço só se o CEP resolve o IBGE (ViaCEP). Serviço padrão: cTribNac **170601** (propaganda/promoção de vendas), municipal BH **001**, NBS **114061900** (escolha do Davi em 18/11/2026). Travas: produção só com certificado válido, emitente completo, **códigos confirmados** e **emissão automática ligada**; o automático só emite o mês anterior (outros meses só pelo botão). Certificado .pfx e senha (cifrada AES-GCM com chave de `TSP_TENANT_SECRET`) ficam **só no volume** (`sessao/nfse/`), fora do sync. Estado em `sessao/nfse_shopee.json`. Rotas (raiz logada): `GET /notas-shopee`, `POST /notas-shopee/{config,certificado,importar-xml}`, `POST /notas-shopee/mes/:mes/{buscar,emitir,teste}`, `POST /notas-shopee/mes/:mes/nota/:chave/{ignorar,reativar,emitida-fora}`, `GET /notas-shopee/mes/:mes/previa/:chave` (XML assinado), `GET /notas-shopee/danfse/:chave` (PDF do ADN). `teste` emite na produção restrita (homologação). Painel: certificado, emitente (preenchível com o XML de uma NFS-e já emitida), códigos, meses com status por nota, PDF, ignorar/já emiti por fora. Falha vai como alerta crítico ao grupo do operador; sucesso só no registro (info). **Cancelamento pelo painel** (19/11/2026, mesma regra do Gestão CDV — `painel-cdv/nfse.js` `cancelar`): botão "✕ cancelar nota" em nota emitida (dos meses e avulsa; "✕ cancelar teste" na de homologação) pede motivo (1 erro na emissão · 2 serviço não prestado · 9 outros) e justificativa (15–255 caracteres) e manda o evento e101101 (`pedRegEvento` assinado com o A1, versão 1.01 com recuo para 1.00) a `POST /SefinNacional/nfse/{chave}/eventos` — `cancelarNota` em `notas-shopee.js`, rota `POST /notas-shopee/cancelar {mes|'avulsa', chave, teste, motivo, justificativa}`. Aceita ou "já cancelada" → status `cancelada` (`canceladaEm`, `motivo`, XML do evento em `eventoXmlGz`); recusa fica em `cancelamentoErros` e a nota segue emitida. Nota emitida por fora ou sem chave: "já cancelei no portal" (`POST /notas-shopee/mes/:mes/nota/:chave/cancelada-fora {motivo}`). Nota cancelada nunca volta a pendente quando o relatório é reimportado. **Emitir de novo** (19/11/2026, igual nos dois painéis): nota cancelada ganha o botão "↻ emitir de novo" — mesmos dados (tomador, itens/lojas, produto fiscal), com **competência** (vazio = regra do produto; não pode ser depois de hoje) e **valor** ajustáveis; sai na hora com número de DPS novo. A nova assume o lugar da cancelada (CDV: mesmo `ref` da fatura, então reembolso e fila da Hubla apontam para ela; Tica: mesma `chave` do mês, então reimportar o relatório não a apaga) e a cancelada fica no histórico com `ref`/`chave` renomeado e `substituidaPor`; a nova traz `reemissaoDe`. Só uma vez por nota. Rotas: CDV `POST /notas/reemitir {id, competencia?, valor?}` (`reemitirUma` em `notas-fiscais.js`; fora do modo Produção a nota fica pendente na fila); Tica `POST /notas-shopee/reemitir {mes|'avulsa', chave, competencia?, valor?}` (`reemitirNota` em `notas-shopee.js`). Mudou um, muda o outro. O conversor CSV → importação do eNotas (`nfs*`, 100% no navegador) segue na aba como alternativa manual. **Desde 19/11/2026 a aba chama 🧾 Notas Fiscais** e tem Empresa emissora (cadastro único com o Gestão CDV, via proxy `/notas/empresa`), Certificado, **Produtos fiscais** (vários; códigos confirmados por produto; editar código desmarca a confirmação) com **Programas de afiliados → produto fiscal** (hoje só Shopee), Emissão e os meses da Shopee. Funções `ns2Produtos*`, `ns2NovoProduto`, `ns2RemoverProduto`. Detalhe no `baileys-server/CLAUDE.md`. **Mesma ordem e mesmos cartões do Gestão CDV** (19/11/2026, decisão do Davi): 1. Empresa emissora · 2. Certificado · 3. Produtos fiscais (cartões abertos; código com o significado embaixo, `ns2DescCodigo` + `NS2_ITENS_LC116`/`NS2_NBS`, espelho de `NF_ITENS_LC116`/`NF_NBS` do gestor) · 4. Emissão (Série da DPS e Competência primeiro; série 70 aqui × 900 no gestor) · 5. Programas de afiliados → produto fiscal · um só 💾 Salvar configuração; depois o que é só da Shopee (meses, buscar relatório, importar CSV, registro, conversor do eNotas). Mudou um, muda o outro. **Opções iguais nos dois painéis (19/11/2026):** produto fiscal = Nome, Tributação nacional, Código municipal, NBS, Alíquota do Simples (%), Tributação do ISS, ISS retido?, PIS/COFINS (CST), Competência (A padrão da Emissão · Data de emissão · Data do pagamento · Último dia do mês do pagamento), Descrição, Informação complementar, Códigos confirmados com o contador (sem isso o produto não sai em produção; editar código desmarca), Ativo; Emissão = Série, Competência padrão, Modo (Desligado = nada roda sozinho · Homologação = monta a fila, só teste · Produção = notas válidas), Emitir automaticamente (só em Produção), Valor mínimo (abaixo = fora); Certificado enviado pela tela (.pfx + senha; no CDV fica cifrado no `notas-fiscais.json` e vale mais que `NFSE_CERT_PFX`). No relatório mensal de afiliados, "pagamento" = último dia do mês da comissão. O que é só de um lado fica no cartão 5 (CDV: emitir a partir de, dias de espera, notas por rodada, cancelar no reembolso, ofertas da Hubla; Tica: buscar relatório no dia, uma nota por CNPJ, programas). Migração: produtos antigos do CDV herdaram a alíquota da empresa e códigos confirmados, `emitirAuto` ligado; no Tica `ativo` virou modo Produção + `emitirAuto`. **Nota avulsa nos dois painéis** (19/11/2026): tomador digitado (CPF/CNPJ, nome, e-mail, telefone), valor, produto fiscal (padrão = produto padrão), competência (vazio = data de emissão) e descrição (vazio = do produto); "🧪 Emitir teste" vai para homologação e "📄 Emitir nota válida" pede confirmação e só sai no modo Produção, com os códigos do produto confirmados. CDV: `POST /notas/teste` e `/notas/avulsa` (proxy). Tica: `POST /notas-shopee/avulsa {tomador, valor, produtoFiscalId, competencia, descricao, teste, confirmar}` (`emitirAvulsa` em `notas-shopee.js`, guardadas em `E.avulsas`, lista e PDF no cartão 📄 Nota avulsa da aba 🧾 Notas Fiscais) — para comissões de afiliados (Amazon, Mercado Livre, Shopee) que não vêm de relatório. **Tomadores cadastrados na nota avulsa** (02/12/2026): seletor "Tomador cadastrado" no cartão 📄 Nota avulsa — escolher preenche CPF/CNPJ, nome, e-mail, telefone, endereço (CEP, logradouro, número, complemento, bairro; só vai na nota com CEP + logradouro), produto fiscal (vazio = padrão) e descrição ({mes} vira o mês anterior, ex. nov/2026); falta só o valor. 💾 Salvar tomador / 🗑 Remover. Lista em `E.tomadores` (`sessao/nfse_shopee.json`, fora do config), rota `POST /notas-shopee/tomadores {tomadores}` (lista inteira substitui; `salvarTomadores` em `notas-shopee.js`), devolvida em `GET /notas-shopee` (`tomadores`). A Shopee (SHPS TECNOLOGIA E SERVICOS LTDA., CNPJ 35.635.824/0001-12) vem cadastrada de início (`TOMADORES_INICIAIS`, dados da NFS-e nº 467). `emitirAvulsa` agora aceita o endereço do tomador. Só no Tica (o Gestão CDV não tem).
- **Notas Shopee — agenda do mês** (08/12/2026, pedido do Davi; `notas-shopee.js`): busca do relatório do mês anterior e emissão automática a partir do **dia 2** (`diaInicio` 2 por calibragem única no boot, `calibragemDiaInicio`; depois vale o painel). Relatório que a extensão devolve **vazio** para o mês anterior = a Shopee ainda não publicou: não vira relatório, fica em `semDados`/`proximaBuscaEm` e a busca é refeita **1× por dia** (dia 3, 4…) até vir (`temRelatorio`); na 6ª tentativa vazia sai um alerta de atenção. Emissão do mês concluída sem pendência = **mensagem no grupo do operador** (`avisarConclusao`, uma vez por mês, `avisoConcluidoEm`; só marca quando a mensagem foi entregue) — exceção pedida pelo Davi à regra de só alertas graves; usa `destino:'operador'` do `registrarAlerta`. Nota rejeitada pela Sefin (`erro`) continua pedindo ação no painel e segura o aviso de conclusão.
- Planilha TSP (Apps Script, via proxy `/tsp/planilha`): hoje serve **só para custos de tráfego** (aba *tráfego*, cabeçalho linha 7); a aba *comissionamento* está aposentada/zerada — receita vem de `/afiliados/comissoes`.
- Design: Montserrat; paleta Tico — navy `#2E3348`, coral `#FA5150` (`#C22F2F` no tema claro), `#D93636`, slate `#767D93`, cinza `#D4D7E2`, fundo `#12141C`. **Sem quarta cor de marca**; laranja `#ffa500` antigo não é mais usado. Cores de loja só para dados.

### 4.7 `tica-grupos` (landings — `grupos.ticapromos.com.br`)
- `index.html` (geral) + nichos em subpastas (`bebidas/` com confirmação 18+ em `sessionStorage['tsp-18']`, `babykids/`, `ferramentas/`) + `links/index.html` (agregador de bio/stories; `?o=` origem, `?d=<slug>` destaque; slugs `geral, cupons, bebidas, babykids, ferramentas` precisam existir em `dados/tsp/grupos-links.json`).
- **CTAs sempre** `https://ir.ticapromos.com.br/<slug>?o=<origem>` — **nunca** convite fixo do WhatsApp (distribuidor faz rodízio, censo e atribuição). Origem: `?o=` → `utm_source` → padrão; máx 40 chars.
- GTM `GTM-WSXGHM5P` (o gestor de tráfego coloca rastreadores); evento `entrar_grupo {nicho, local, origem}`.
- `ferramentas/`: texto "Como o Tico escolhe" segue `curadoriaNicho` em `dados/tsp/categorias.json` — mudou lá, mude aqui.
- README ainda fala do roteamento por `?g=` (removido). Fontes Nunito + Bebas Neue; `--orange` é nome legado para coral.

### 4.8 `tica-site`, `tsp-site`, `davileles-site`
- `tica-site` (`ticapromos.com.br`, ativo) e `tsp-site` (`www.tudosobrepromos.com`) têm o mesmo `index.html`; `dados/feed.json` e `dados/cupons.json` são publicados pelo `feed-publico.js` — **ninguém edita `dados/` à mão**.
- `tsp-site` fica no ar enquanto houver anúncio apontando para ele; depois vira redirect.
- `davileles-site` (`davileles.com`) lê dados por HTTP do tsp-site (o fallback `gestao.tudosobrepromos.com/dados/` dá 404). **Quando o tsp-site sair, apontar `BASES_DADOS` para `ticapromos.com.br/dados/`.**

### 4.9 Regras de negócio TSP / Tica Promos
- Fontes: grupos WhatsApp + canais Telegram (GramJS). **O TSP não dispara no Telegram** (Telegram é só fonte).
- Radares: Amazon (Creators API, rodízio de tags), Mercado Livre (OAuth2, links de perfil social, cupons), Shopee, Magalu, Awin (feed + API, cotas, roteamento por nicho).
- **Cupom só entra numa oferta** quando citado explicitamente na oferta monitorada ou sugerido pelo usuário (bot/site) — o sistema **nunca** escolhe sozinho um cupom da base.
- Cupons vão também para os **grupos de nicho** (não só gerais/cupons).
- Disparo de lista/envio único (painel TSP, 05/10/2026): se **todos** os produtos têm nicho curado (≠ `geral`), o Destino já vem em **só o grupo do nicho** (`lstAutoRoteamento` em `index.html`); basta um item sem nicho para voltar ao padrão (`geral`, ou `nicho_e_geral` no fluxo de cadastro com nicho). Escolha manual do Destino e lista salva editada não são reescritas.
- Gate de cupom (`AUTO_ENVIO_CUPOM`): valida loja, código, tipo, valor, mínimo, regra sem teto para %, cruzamento com o texto-fonte; worker de espaçamento.
- Gate de oferta (`AUTO_ENVIO_OFERTA`): desconto e preço verificado (`precoDeReferencia` bloqueia auto-envio); grava `gruposNicho`/`categoria`. Oferta com preço "por" trocado pelo do post **nunca** auto-envia. Backlog antigo do Telegram **nunca** sai sozinho. Envio interrompido volta para aprovação manual.
- Filtro de disparo pela série de preços (`filtroDisparo` em `/monitor-precos/config`): aprovado, **em modo sombra** medindo o corte — vetar falso desconto; produto com série madura só sai com queda real; produto novo segue critério atual. Captura da Amazon nos grupos alimenta a série.
- Awin: loja com preço de sócio/clube (ex. Clube Wine) → usar **sempre o preço de sócio** como "Por".
- **Lista salva com "Seleção do dia"** (14/10/2026, `selecaoDia {ativo, maxItens, descontoMin, excluirPiores}` em `listas.json`): a cada execução (agenda ou `POST /listas/:id/disparar`) o `baileys-server` roda `selecionarProdutosDoDia` — mesmo comparativo do painel (`_comparativoItem`, o mesmo de `/vitrine/comparativo`): tira indisponível, mais caro que no último envio e abaixo do desconto mínimo; ordena por maior desconto (vs último envio ou mediana 30d; faixas de 2 pontos) e, no empate, o enviado há mais tempo; corta em `maxItens`. A lista guarda todos os produtos; a fila do dia vai em `execucao.fila` (`filaDaExecucao`) e o laudo em `execucao.selecao` (último laudo também em memória para o card). Nada atrativo → nada sai, `disparar` devolve `vazia:true`. Usado para campanhas de bônus por marca.
- **Linhas de preço na montagem do Catálogo** (24/11/2026, pedido do Davi): ao carregar os itens selecionados (envio único ou lista), o painel pede `POST /vitrine/comparativo` com `historico:true` — o `baileys-server` consulta o Keepa (Amazon) e o Descontinho (Shopee) dos produtos sem histórico (prazo de 8 s; o que faltar o painel relê ~25 s depois) e devolve `linhas` por item. Cada item ganha uma linha embaixo do comparativo: 🔥 Imperdível · ✅ Boa oferta · ➖ Preço comum · ❌ Falso desconto · ⚪ Sem histórico suficiente, com "% abaixo do preço normal", o preço normal e a base (30 dias, 90 dias, 12 meses do Keepa ou tabela) e o patamar de promoção (`lstSeloLinhas`). O resumo mostra a contagem "Contra o histórico de preço" e o botão **Remover comuns e falsas** (`lstRemoverFracosLinhas`, pede confirmação; não mexe em indisponível nem em "sem histórico"). Nada é barrado no envio: listas da Shopee e envio único seguem fora do filtro automático (decisão de 21/11/2026).
- **Etiqueta de produto** (14/10/2026): campo livre `etiqueta` no item da vitrine (campanha/marca, até 60 caracteres) — no cadastro (`POST /vitrine {etiqueta}`) e em lote (`POST /vitrine/etiqueta {asins, etiqueta}`; vazio limpa). Painel: filtro "Todas as etiquetas" na base e botão "🔖 Etiqueta dos selecionados". Não muda envio nenhum.
- Nicho **Bebidas**: aceita acessórios de quem bebe (ex. kit de copos); shampoo/brinquedo não. **ML não comissiona bebidas** → produto de bebida do ML não entra no nicho.
- Mercado Livre: `ML_SO_API=1` (só API oficial). Inserção de cupons na conta ML: **pela extensão Captura Tica, no Chrome do operador** (decisão de 27/09/2026 — o Railway nunca mais toca o `input-code`: IP de datacenter + TLS do Node era a assinatura de robô). O `baileys-server` só orquestra (`insercao-ml-auto.js`) em **modo enxuto** (decisão de 28/09/2026): o cupom entra na fila, espera no máximo `CUPONS_ML_AUTO_AGRUPAR_MIN` (10 min) para juntar um pacote e a **fila inteira** é inserida em sequência (~15 s por cupom); sem lote sorteado, pausa longa, teto sorteado nem folga — só janela 8h–23h, trava diária alta (`CUPONS_ML_AUTO_TETO`, 150 desde 26/11/2026; antes 100) e disjuntor. A extensão (2.4.0+) consulta a cada 1 min, tem prazo por cupom e retoma a visita se o Chrome derrubar o service worker. Rotas `GET /cupons/auto/{estado,proximo}`, `POST /cupons/auto/{resultado,visita/fim}` com header `X-Extensao-Token` = `CUPONS_ML_EXTENSAO_TOKEN`. Prioridade é ter todos os cupons inseridos na própria conta; o que a fila não aceita vai para o `/inserir` do bot. **Consulta de validade** (decisão de 30/09/2026): também pela extensão — o servidor diz quando está devida (`GET /cupons/auto/leitura`, a cada `CUPONS_ML_LEITURA_MIN`=120 min na janela 8h–23h, e 15 min depois de uma visita que inseriu cupom); a extensão abre as 4 páginas de "Meus cupons" numa aba em segundo plano, rola até o fim e manda o conteúdo em `POST /cupons/auto/leitura`; o servidor aplica com `aplicarLeituraCuponsMl` (validade, mínimo, teto, cupom novo na conta). **Nada é desativado por ausência na página**; cupom vencido/esgotado sai pelo veredito da inserção. O `/cupons/sync-ml` (leitura + input-code pelo Railway) continua pausado.
- **Leitura de página de produto do ML pelo Chrome do operador** (27/10/2026, `baileys-server/paginas-ml.js` + `tudo-sobre-promos/extensao/paginas-ml.js`, extensão 2.9.0): desde 11/10/2026 a página pública de produto responde ao IP do Railway com a tela `/captcha/wall` (bloqueio por reputação de IP de datacenter; perfil social, `/cupons` e linkbuilder seguem abrindo do mesmo IP). O que só a página dá — preço de **anúncio clássico** (`/items/{id}` responde 403), **cupom declarado no anúncio** (`cuponsPagina`, que `resolverCupomPaginaMl` já casava com a base e tem prioridade sobre o cupom citado no post) e o "De" — volta pela extensão: ela fica em long-poll em `GET /ml/pagina/proximo?espera=25` (header `X-Extensao-Token`, o mesmo dos cupons; interruptor e token `mlAuto` da extensão valem para as duas coisas), **abre a página numa janela própria minimizada** (navegação real no Chrome do operador, reaproveitada e fechada após 5 min ociosa; desde 05/11/2026, extensão 2.11.0 — o `fetch()` do service worker, com ou sem cookie, passou a receber a tela de verificação enquanto a mesma página abria normal numa aba) e devolve o HTML em `POST /ml/pagina/resultado`; quem interpreta é o `radar-ml.js` (`interpretarPaginaProdutoMl`, `paginaMlBloqueadaHtml`). Em `buscarDadosProdutoMl` sob `ML_SO_API` a página é pedida **em paralelo** com a API: catálogo continua com preço pela API (regra de oferta suspeita) e ganha `cuponsPagina` + "De"; anúncio clássico é lido inteiro da página. Extensão offline (sem long-poll há 90 s), freio ativo ou sem resposta em `ML_PAGINA_ESPERA_MS` (20 s) = `null`, e o pipeline segue como antes (API + card do perfil social) — nada regride. Freios: janela `ML_PAGINA_JANELA` (8-23), teto `ML_PAGINA_TETO` (200/dia, contador em `sessao/ml_paginas_dia.json`), uma página por vez com 4–8 s entre elas (extensão), na **1ª tela de verificação** a leitura para (estado persistido) e o grupo do operador recebe o link para resolver no Chrome; a página é testada a cada `ML_PAGINA_TESTE_MIN` (15) ou pelo botão **Já resolvi a verificação** do popup (`POST /ml/pagina/testar`); `ML_PAGINA_EXTENSAO=0` desliga. **Teto só do monitor** (06/11/2026, decisão do Davi): o monitor de preços relia de hora em hora, pela página, cada anúncio clássico e `/up/` da vitrine (~500 que a API não cobre) e queimava as 200 páginas do dia antes das 9h, deixando sem página o que ia ser divulgado. Agora cada pedido leva um motivo (`monitor`, `leitura` = captura dos grupos-fonte/montagem de disparo, `catalogo`, `avisos`, `sonda`, `manual`, `teste`) e **o teto (`ML_PAGINA_TETO_MONITOR`, padrão = `ML_PAGINA_TETO`, 200/dia) vale só para o monitor**; o resto sempre passa pela extensão quando precisa (seguem valendo janela, extensão online e parada na verificação). Na fila, ordem: clique manual > o que vai ser divulgado > monitor (só anda quando não há mais nada esperando). `GET /ml/pagina/estado` mostra `porMotivo` (páginas do dia por finalidade) e `recusasDesdeBoot`. A **sonda diária** vai pela extensão quando ela está online (e só muda o diagnóstico de antibot do Railway quando sonda pelo Railway); `GET /ml/pagina/estado` e `paginas` em `/ml/status` mostram o estado. Monitor de preços segue só na API (até 23/11/2026 — ver o item abaixo).
- **API de ofertas do catálogo do ML fechada** (desde 23/11/2026, disjuntor em 25/11/2026): `/products/{id}/items` responde **403 PolicyAgent** (`PA_UNAUTHORIZED_RESULT_FROM_POLICIES`) ao nosso app — token válido, reconectar em `/ml/conectar` (feito em 25/11) não resolve; `/products/{id}`, categorias e highlights seguem 200, mas nenhum deles traz preço. Com isso **todo preço do ML** (monitor, alertas de preço, captura, releitura no envio) vem da página pela extensão. `apiMl` (`radar-ml.js`) fecha a rota por `ML_ITEMS_BLOQUEIO_H` (6 h) no primeiro 403 da política e quem chama recebe `e.bloqueioItems` e segue para a página sem log por item; passado o prazo, a 1ª chamada real testa de novo. Estado em `/ml/status` → `apiOfertasCatalogo`. Teto de páginas do monitor (`ML_PAGINA_TETO_MONITOR`) subiu para **400/dia** por padrão (decisão do Davi). Fila da extensão: manual > o que vai ser divulgado > **alertas de preço** (espera até `ML_PAGINA_ESPERA_AVISOS_MS`, 75 s) > busca > monitor. Alertas de preço: "sem oferta na loja" só quando a loja mostra indisponível (ou Shopee fora do catálogo de afiliados); quando a leitura falha o motivo diz "não consegui ler o preço agora … mantido o último preço lido", a falha não conta como leitura e o produto é tentado de novo em 1 h (`falhaEm`). **Uma visita por produto** (25/11/2026): `paginas-ml.js` guarda a página boa por `ML_PAGINA_REUSO_MIN` (30) min (até 25) e os pedidos em segundo plano (`avisos`, `catalogo`, `monitor`) usam a guardada — a leitura de preço do alerta já confere o cupom com a mesma página; `leitura`/`manual` sempre pedem página nova; `GET /ml/pagina/estado` → `reuso`. Cupom novo do ML na base reconfere cada produto com alerta no máximo 1× a cada `AVISOS_CUPOM_NOVO_MIN_H` (3) h (na Black Friday entravam cupons ~15×/dia e os ~20 produtos do ML gastaram 224 páginas num dia).
- **Cupons do anúncio da Amazon** (18/11/2026, `extrairCuponsPaginaAmazon` / `lerCuponsPaginaAmazon` / `cupomDaPaginaAmazon` em `radar-amazon.js` + `baileys-server/paginas-amazon.js` + `tudo-sobre-promos/extensao/paginas-amazon.js`, extensão 2.15.0): a página do produto traz os cupons vigentes no bloco `promoPriceBlockMessage_feature_div` — um item por cupom, selo `label id="greenBadge<k>"` ("Só no app: 50%", "Salve o cupom R$20", "Promoção") + mensagem `span id="promoMessageCXCW<k>"` ("Insira o código REFORMA50 na finalização da compra", ": BF40"). Na captura dos grupos-fonte (`processarTextoAmazon`), sem cupom da base: (1) post cita o código e a página tem → oferta sai com o preço com cupom e o código na linha CUPOM; (2) post cita código que a página não tem → `cupomPaginaAusente`, não auto-envia (card "post cita o cupom X e a página do produto não tem mais"); (3) post não dá o código → entra o melhor cupom da página (a loja declarando, mesmo critério do cupom da página do ML). Ficam de fora primeira compra, Exclusivo Prime e promoção sem código. "Só no app" vira a linha IMPORTANTE "Válido só no app da Amazon — insira o código na finalização da compra"; "Salve o cupom" vira "Salve o cupom na página do produto antes de finalizar". O cupom viaja em `dadosExtraidos.cupom {codigo, desconto, pagina:true, soApp, salvar, tipo, valor}` e a remontagem recalcula o desconto. A página lida é `/dp/ASIN` **sem vendedor fixo** (a que o nosso link abre): em 18/11 o GearWrench B00UM68IQU abria no vendedor Amazon Global, sem o REFORMA50 que o post (link com `?m=` da Amazon.com.br) prometia. Leitura: a mesma visita do preço à vista (`baixarPaginaProduto` agora lê até passar o bloco de cupons; página guardada 2 min em `_pdpRecente`), cache de 15 min por ASIN; Railway barrado (página intermediária de ~4 KB) → **extensão Captura Tica**: long-poll em `GET /amazon/pagina/proximo`, `fetch()` do service worker com os cookies do Chrome, **sem aba**, devolve só título, preço e bloco de cupons (~80 KB) em `POST /amazon/pagina/resultado` (mesmo `X-Extensao-Token` do ML). Extensão offline/fora da janela `AMZ_PAGINA_JANELA` (7-23)/teto `AMZ_PAGINA_TETO` (300/dia)/sem resposta em `AMZ_PAGINA_ESPERA_MS` (12 s) = segue sem cupom da página. `AMZ_PAGINA_EXTENSAO=0` desliga a extensão; `cfg.lerCuponsPaginaAmazon=false` desliga a leitura. Extensão com servidor antigo (404 na rota) pergunta de novo a cada 10 min, sem erro. Diagnóstico: `GET /amazon/pagina/estado`, `GET /amazon/cupons-pagina/:asin`. O leitor de código citado no post (`codigosCitadosNoPost`, usado também por `cupomCitadoDesconhecido`) passou a entender "código: `X`", "cód. X" e código entre crases — antes só "cupom X", e o "Utilize o código: `REFORMA50`" da Loucos por Promos passava sem aviso.
- **Cupom da página do ML na montagem de lista do Catálogo** (02/11/2026, `cupomDaPaginaParaCatalogoMl` em `radar-ml.js` + `POST /vitrine/cupons-pagina-ml {asins}` em `server.js`): para cada item do ML da lista, lê a página pela fila da extensão (`pedirPaginaMl`, motivo `catalogo`, uma por vez, em segundo plano) e resolve o cupom com `resolverCupomPaginaMl`. Só devolve `estado:'ok'` + `codigo` quando o cupom está **na página e vigente na base** (nada de cupom ambíguo, sem código ou com mínimo não atingido); demais estados: `lendo`, `sem_cupom`, `fora_da_base`, `indisponivel`. Cache em memória 4 h por ASIN (`indisponivel` só 10 min). O painel (`tudo-sobre-promos/index.html`, `lstCarregarCupomPagina`) aplica o código no seletor de cupom da linha quando o item não tem escolha manual, marcando "🎟️ da página".
- Monitor de preços — **leitura que falha** (01/11/2026, `registrarFalhaLeitura` + `leituraNaoConfirmada` em `monitor-precos.js`): antes, erro de leitura de um item (Shopee fora do catálogo de afiliados, ML `/up/` sem oferta na API, ASIN nunca lido que some do lote) só contava falha e o último preço bom seguia como "agora" para sempre — a montagem de disparo mostrava "🆕 inédito · agora R$ 389,91 (lido 17/10)" para produto morto. Agora: Shopee que responde sem o produto = **sem oferta** (`registrarSemOferta`, se já teve leitura); demais falhas do item (exceto credencial/configuração) anotam `ult.falhaEm/falhaDesde/falhasSeguidas/falhaMotivo`, preservando preço e `em`, e a próxima leitura boa limpa. Com **2+ falhas seguidas e última leitura boa há mais de 2 dias**, `/vitrine/comparativo` devolve `atual.semLeitura` + veredito `sem_leitura`; o painel mostra "⚠️ sem leitura confirmada na loja" (último preço, falhas, motivo), manda para o fim da prioridade e inclui no botão "Remover os ⛔/⚠️"; a **Seleção do dia** tira o item ("sem leitura confirmada na loja desde DD/MM"). A falha também vale como carimbo da camada fria (item morto é retentado a cada `friaCadaDias`, não toda hora). ML catálogo: o monitor guarda `ult.itemId` (oferta de onde saiu o preço) e o "↗" da montagem abre `/p/{catalogo}?pdp_filters=item_id:{item}`, como a mensagem enviada — sem isso o catálogo sem vendedor ganhador abre em "ver opções de compra". Produto esgotado na Shopee segue sem detecção (a API de afiliados não informa estoque).
- **Avisos de preço no privado** (03/11/2026, `baileys-server/avisos-preco.js` + página `tica-site/avisos/` + aba Catálogo → **Avisos de preço** no `tudo-sobre-promos`): o cliente cola o link (Amazon, Mercado Livre ou Shopee), escolhe um preço desejado (a página sugere um valor realista — menor preço recente ou 10% abaixo — e avisa quando o alvo passa de 30% abaixo do atual), informa nome e WhatsApp e ativa mandando a mensagem pronta `Oi, Tico! … (pedido NNNN)` por link `wa.me` para o **número dos avisos** (config `conta`, apelido **`aviso-*`**, que entra na regra de `ehContaCampanha` e fica fora de toda escolha automática de disparo em grupo). **Ninguém recebe mensagem antes de falar primeiro**: o pedido nasce `aguardando` e só vira `ativo` com a mensagem (casada pelo código ou pelo telefone); número já ativado ativa pedido novo direto. `SAIR` cancela tudo da pessoa. Leitura de preço por `lerPrecoProduto` do monitor (sem gravar na série dele) a cada 3 h (Amazon, Shopee) e 4 h (ML), das 7h às 23h — intervalo por loja (`intervaloHoras`) e horário (`leituraIni`/`leituraFim`) editáveis na aba Avisos de preço → bloco **Leitura de preços** (desde 06/11/2026); aviso quando chega no alvo, queda parcial de 10% com alvo ainda longe, ou queda de 10% sem alvo; próximo aviso **do mesmo alerta** só com mais 3% de queda (mesmo no dia); **o limite é por alerta, não por pessoa** (desde 06/11/2026; antes era 1 aviso por pessoa por dia somando todos os alertas — `avisosPorDia` ficou sem uso), janela 9h–21h, mensagens espaçadas 25–50 s; preço reconfirmado na montagem do link de afiliado (`montarOfertas*Vitrine`). Limite 5 produtos por cliente; pedido não ativado expira em 7 dias (só conta com número no ar), ativo encerra em 90. Rotas públicas `GET /avisos-preco/info`, `POST /avisos-preco/{previa,pedido}` (limite por IP + honeypot); painel (raiz logada) `GET /avisos-preco`, `POST /avisos-preco/{config,varrer,pedido/:id/:acao}`. Dados (nome/telefone) em `sessao/avisos_preco.json` → `davileles/dados/tsp/` (privado). Pedido **pelo nome** (03/11/2026): sem link, ou com link que não deu para ler, a pessoa escreve o nome (`produtoTexto`); o pedido entra com `porNome:true` e `linkInformado`, ativa igual, mas **não é monitorado** até alguém vincular o produto certo no painel (botão 🔗 Vincular link → `POST /avisos-preco/pedido/:id/vincular {url}`; filtro "Pedidos pelo nome (avaliar)"). Links curtos `link.amazon`, `amzn.to`, `amzn.eu` e `a.co` são aceitos. O antigo `matching-desejos.js` (desejos do CDV, `MATCH_DESEJOS`) segue separado e desligado. **Outras lojas e cupom do ML** (05/11/2026, bloco `OUTRAS LOJAS E CUPOM DO ML` em `avisos-preco.js`): em segundo plano, nunca na conversa (`trabalhoOutrasLojas`, a cada 15 min, 8h–23h), o servidor procura o mesmo produto nas outras lojas — Amazon (`buscarAmazonPorTermo`, Creators API `/catalog/v1/searchItems`) e Shopee (`buscarShopeePorTermo`, `productOfferV2(keyword:)`); o ML não deixa buscar, então só entra à mão — 2 produtos por rodada, rebusca a cada 7 dias. A IA (Sonnet) compara os títulos; entra só com confiança ≥ 85, preço entre 0,5× e 2× e 1 por loja (`produtos[k].equivalentes`, `origem auto|manual`; removido no painel fica marcado e não volta). Os equivalentes são lidos **junto com o produto pedido, na cadência da loja dele** (`devidosParaLeitura`, desde 06/11/2026: ML pedido a cada 4 h → Amazon/Shopee vinculadas também a cada 4 h; os 7 dias valem só para procurar equivalentes novos) e o aviso sai pelo **menor preço entre as lojas** (`melhorOferta`), com o link da mais barata ("Achei mais barato!" + loja). **Cupom do ML**: para produto do ML vigiado, `cupomDaPaginaParaCatalogoMl` (página pela extensão, até 4 por rodada) a cada 12 h, quando o preço muda > 5% ou quando entra cupom novo do ML na base (`cuponsMlVistos`); só cupom **da página e vigente na base**, como no Catálogo. O preço com cupom conta para o alvo e o aviso diz o código. **Conferência de cupom refeita** (06/11/2026, pedido 6281): a restrição `MIN_PURCHASE` só descreve a regra — o cupom sai só se a página marca mínimo não atingido ou se o mínimo declarado passa do preço do anúncio (antes todo cupom com compra mínima era descartado e a resposta era "sem cupom"); todos os cupons da página são avaliados, não só o maior; nos avisos (`aceitarSemCodigo:true`), cupom **sem código** de resgate na página (ex. "ITENS PARA CASA" 20%) também vale e **conta para o preço-alvo** (decisão do Davi) — circula como `pagina:<rótulo>`, a montagem do link recebe `'pagina'` (`montarOfertasMlVitrine`: só o cupom do anúncio, nunca um da base) e o aviso diz "cupom X do anúncio (sem código: é só resgatar na página)"; o melhor cupom com código vai junto em `cupomMl.alternativa`. O Catálogo segue só com cupom de código. Painel: cada pedido mostra menor preço, a loja pedida (cupom), os links das outras lojas (preço, % de confiança, motivo) com ✏️ Trocar link / ✖ Não é o mesmo / ➕ Link de outra loja / 🔍 Procurar de novo / conferir cupom, e o botão "🏪 Procurar outras lojas e cupons agora" — rotas `POST /avisos-preco/equivalente {produto, acao, chave?, url?}` e `POST /avisos-preco/outras-lojas` (raiz). `GET /avisos-preco` traz `produtos` e `buscaOutrasLojas`. **Card para os grupos** (05/11/2026, decisão do Davi): link de afiliado só no privado, com poucos cliques, arrisca a comissão — então todo aviso que chega no **alvo** ou é **queda sem alvo** (a queda parcial fica de fora) vira também um **card de revisão no @ticopromosbot** e na fila do painel (`criarCardAvisoPreco` no `server.js`, `origem:'avisos-preco'`, marcado "🔔 ALERTA DE PREÇO DE CLIENTE" no topo e 🔔 na lista), montado pela loja mais barata com o cupom da página; nada sai sozinho. Um card por produto a cada 24 h (salvo nova queda de 3%), nenhum se o produto saiu nos grupos em 15 dias a preço igual ou menor, validade de 3 h. Config `cardGrupos` (caixa na aba Avisos de preço). **Comprou ou não** (06/11/2026): o rodapé do aviso diz "Comprou? Responda *COMPREI*"; `COMPREI` (sem número = o alerta avisado por último em 3 dias, ou o único aberto) e `COMPREI n` encerram o alerta com status **`comprado`** (final, como `cancelado`) e tiram da fila o aviso pendente dele. `perguntaCompraHoras` (8) depois de um aviso sem resposta, a varredura (`perguntasDeCompra`, só na janela e com a conta conectada) manda "Conseguiu comprar…? SIM / NÃO" — **uma pergunta por aviso**, no máximo **uma por pessoa por dia**, nunca com atendimento humano ativo, e só até 48 h depois do aviso; sem resposta, o alerta segue ativo e nada insiste. SIM/NÃO só valem com pergunta pendente (48 h); frase solta ("acabei comprando na loja") vai à IA, que ganhou as ações `comprou` e `nao_comprou`. Gravado em `pedido.respostaCompra {em, resposta, via: comando|pergunta|ia|painel, precoUltimoAviso}` e `pedido.perguntaCompra {em, avisoEm, respondidaEm}`. Painel: status 🛒 comprou, filtro Compraram, KPIs "compraram (% dos avisados)" e perguntas (`resumo.compra`), botão 🛒 Comprou (`POST /avisos-preco/pedido/:id/comprado`) e caixa **Perguntar se comprou** com as horas (`perguntaCompra`, `perguntaCompraHoras`). A loja não informa quem comprou: a taxa é de compras **declaradas**.
- **Paridade de envio site × extensão × bot** (08/11/2026, regra do Davi: "a funcionalidade precisa ser igual independente da plataforma"). Criar cupom/oferta/mensagem no site e no @ticopromosbot têm as mesmas opções: **Quando** 🕐 Na janela (padrão; dentro = portão de publicação, fora = agendamento) · ⚡ Agora (sem portão) · 📅 Agendar; **⚡ Prioridade máxima** (só na janela); **🧭 Destino** = 🤖 Automático (padrão; `trilhas:null`/ausente → `destinosAutomaticos` no `baileys-server`: cupom = gerais + só-cupons + nichos de `rotaNichoDoCupom`; oferta = gerais + trilhas do nicho reconhecido, `nicho` devolvido por `/mkt/montar` e pré-marcado no site; livre = gerais) ou trilhas escolhidas. Bot envia por `enviarDoBot` (server.js); oferta no bot ganhou Gatilho, Nome, De, Por e cupom digitado com tipo/valor (`/mkt/montar` aceita `titulo`, `preco`, `precoDe`, `cupomManual`); cupom no bot ganhou Link de resgate e Importante. Site Criar cupom ganhou 🎯 só produtos específicos, 🗂 Só cadastrar na base e registra o cupom na base antes do envio com aviso de duplicata (`POST /cupons/registrar-criado`), como o bot. Card de aprovação: site ganhou Por/De/Cupom/Título/Topo/Importante (`/mkt/remontar`), bot ganhou ✏️ Texto inteiro (`POST /mkt/texto/:id`). Extensão (par da aba Disparos) ganhou **Destino** (`roteamento`, mesma regra da aba: nicho curado → só o nicho, senão gerais). Mudou uma opção numa plataforma, mude nas outras.
- Links rastreados: todo envio TSP sai como `ir.ticapromos.com.br/<loja>/<codigo>-<grupo>` (grupo = número, ex. `-15`) para contar cliques e decidir reenvio.
- Marca d'água `@TICAPROMOS` só em grupos TSP (`ehGrupoTsp`), nunca em CDV.
- Mascote **Tico** (andorinha-do-ártico), verbo "ticar", Instagram `@ticapromos`; também cobre avatares de grupos do CDV (comunidade, balcão, Superpromos). Bíblia do Tico em `davileles/dados`.
- Extensão Chrome "Captura Tica" (`tudo-sobre-promos/extensao/`): lê a página do produto, cadastra na vitrine, oferece disparo automático e, desde 27/09/2026, **insere os cupons do ML na conta TSP** e, desde 30/09/2026 (2.6.0), **lê a validade deles em "Meus cupons"** (`cupons-ml.js`, fila servida pelo baileys-server em `/cupons/auto/*`; modos "perguntar antes" e "automático"; token em `CUPONS_ML_EXTENSAO_TOKEN`). Desde 06/10/2026 (2.7.0) o disparo direto mostra a **prévia da mensagem** no formato do WhatsApp (`POST /listas/disparo-unico/previa`) com nome e texto editáveis; a edição vai em `edicoesItem` do `/listas/disparo-unico` e o servidor (`aplicarEdicaoDisparo`) troca só os links pelos do momento do envio — se preço final ou cupom mudarem até lá, sai o texto novo com o nome editado. Seletores de cupom agrupados por loja e em ordem alfabética. Desde 30/10/2026 (2.9.2) a janela de disparo tem a caixa **⚡ Prioridade máxima** (`prioridade` no `/listas/disparo-unico`; painel: caixa no formulário de Disparos e em Criar cupom/Criar oferta/Mensagem na janela). Desde 09/10/2026 (2.8.0) a janela de disparo tem os **mesmos campos da aba "Criar oferta"** (gatilho, nome, De, Por sem cupom, cupom da base ou **digitado à mão** com código/tipo/valor, IMPORTANTE); só o que o operador muda vai como `ajustes` (prévia) / `ajustesItem` (lista) e o servidor aplica em `varsDoProduto` via `ajustesOfertaCtx` (AsyncLocalStorage em `radar-amazon.js`), valendo para todas as lojas na prévia e na montagem da hora do envio; cupom à mão → servidor monta com `cupomModo:'nenhum'` e escreve o código digitado.
- Domínio: migração tudosobrepromos → **ticapromos**; chaves `tsp-*` continuam por compatibilidade.
- Roadmap "aprendizados do Cupons do Oda": **fases 1–5 concluídas** (quarentena, travas, resumo da manhã, ledger de membros, defesa do encurtador, custo por entrada, LTV÷CAC, vereditos do monitor, candidatos a reenvio, dinheiro na mesa, Shield em OBSERVE, trava de porta fechada, financeiro mensal, repasse de links, curadoria que aprende). 5.5 (atendimento de pedidos) descartado.

---

### 4.10 `teamrausch` (estúdio — isolado de tudo)
- Dois serviços Railway no mesmo repo (Root Directory diferente):
  - `app/` (`wellhub-checkin`, CommonJS, só `express`) — `app.teamrausch.com.br`.
  - `whatsapp/` (`teamrausch-whatsapp`, CommonJS, `baileys` **6.7.24 fixo**) — serviço Railway "teamrausch", sessão em `/data`. Rotas `GET /status|/health`; com Bearer `WHATSAPP_TOKEN`: `/qr`, `/qr.json`, `/grupos`, `/grupos/participantes`, `/contatos`, `POST /enviar`.
- **Envio do estúdio fica no Baileys próprio** — não migrar para whatsmeow/wa-envio; isolamento do baileys-server/Tica é essencial.
- `WHATSAPP_URL` correto: `http://teamrausch.railway.internal:8080/enviar` (host = nome do serviço, não a pasta). ECONNREFUSED = porta errada; ENOTFOUND = nome errado. Diagnóstico: `/wellhub/whatsapp/sondar`. `config.envio.url` (Configurações → Técnica) sobrepõe a env.
- Railway: `RAILWAY_DEPLOYMENT_OVERLAP_SECONDS=0`, uma réplica (garantia de sem overbooking).
- Auth: `PANEL_TOKEN` (`?token=` ou `X-Panel-Token`), `DEVICE_TOKEN` (totem/catraca), login do aluno por telefone com código de 6 dígitos no WhatsApp.
- Persistência: **volume `/data` é a fonte da verdade** (`agenda.json`, `config.json`, `matriculas.json`, `checkins.json`, `mensagens.json`, `historico-aulas.json`, `wellhub.json`…); GitHub é só backup (repo **privado**, debounce, SHA fresco).
- Env principais: `WELLHUB_*` (API oficial ainda não liberada), poller do portal `POLLER_PORTAL_*` + `WELLHUB_PORTAL_*` + Keycloak `WELLHUB_KC_*`, `FREQ_*`, `MSG_*`, `RELATORIO_*`, `ANIV_AVISO_*`, `PLANILHA_ALUNOS_*`, `RESEND_*`, `GITHUB_*`. A partir da config v2, a aba Configurações vale mais que a env. `config.avisos = {checkinConfirmado, emails[], telefones[], grupos[]}`. `PRESENCA_CONFIRMACAO_ATIVA` foi **removida**.
- Rotas: `/wellhub/*` (webhook, poller, frequência, aniversariantes, relatório…), `/api/*`, `/acesso`, `/agenda-api/*` (+ `/matriculas`, `/mensagens` — envio **um por chamada**, massa conduzida pelo navegador), `/totem-api/*`, `/tv-api/*`.
- Páginas: `app/public/index.html` (aluno+admin), `recepcao.html`, `totem.html` (tablet Android; botão "Ligar TV"), `tv.html` (mural + **receptor Chromecast CAF v3** "Mural Team Rausch" registrado no Google Cast Console → `app.teamrausch.com.br/tv.html`; sem emoji, área segura de overscan).
- Regras de negócio:
  - **Cobrança Wellhub só pelo check-in**, separada da presença do totem. Máximo 12 check-ins/mês por aluno Wellhub; quem passa disso paga à parte.
  - Conquistas contam check-in + dias de totem sem check-in **só depois** de batida a meta de check-ins do mês. Meta: 8 (2x/sem) ou 12 (3x/sem).
  - Aluno que deixa de ser experimental no meio do mês: meta Wellhub e comunicação de cobrança **proporcionais** ao período restante.
  - Experimental recebe **só** a mensagem de boas-vindas (agradecer, convidar a voltar), sem a conquista "Primeira aula".
  - Ciclos: manhã 5h–14h; tarde até 21h. Avisos ao grupo do operador de conquista/meta saem em **dois resumos diários (14h e 21h)**; check-in individual no funcional e aniversariantes continuam na hora.
  - Horários: planilha 05:00, aniversariantes 05:30, relatório 06:00, modelos 09:00, frequência 10:00, redes de segurança 20:30/20:45.
  - Pendências de UI de créditos: badge de saldo, aviso "custa 1 crédito" por horário, botão de fechamento do estúdio em lote, extrato de créditos no perfil.
- Sem `.github/` nem guardas neste repo.

### 4.11 `financas`
- `index.html` (SPA, Pages) + `financas-dados.json` + `proxy/` (Express **ESM**, `financas-ai-proxy`, Railway Root `proxy`). Guardas presentes.
- Persistência: `localStorage` (`gff-data`, `gff-cfg`, `gff-prefs`) + sync **pelo navegador** na API do GitHub (token fine-grained configurado na aba Nuvem, só no navegador).
- Proxy de IA **próprio** (não é o do CDV): `POST /api/interpretar-fatura`; env `ANTHROPIC_API_KEY`, `PROXY_SHARED_SECRET` (`x-proxy-key`), `ALLOWED_ORIGINS`.
- Abas: Visão geral, Despesas, Receitas, Projeção (parcelas), Importar fatura (PDF via pdf.js + IA), Cadastros, Nuvem; modo "ocultar valores".

### 4.12 `castanheiras` (condomínio)
- `index.html` (Pages) + `api/index.js` + `api/inter.js` (Express CommonJS, Railway `castanheiras-production.up.railway.app`). Sem guardas.
- Dados no repo **privado `davileles/castanheiras-dados`** (`dados.json`, `comprovantes/<id>.*` até 6 MB). Só o servidor fala com o GitHub (token restrito a esse repo). Planilha Google Sheets foi **abandonada**.
- API em `/castanheiras/*` e na raiz (compatibilidade): `/login`, `/dados`, `/acessos`, `/inter/{status,saldo,extrato,transacoes}`, `/comprovantes`, `/health`.
- Acesso por e-mail (`acessos`/`admins` dentro do `dados.json`, nunca expostos). Não-admin recebe dados redigidos → **só admin grava** (senão o payload redigido apagaria dados). POST relê SHA e grava `atualizadoPor`.
- Banco Inter via mTLS (`INTER_CLIENT_ID`, `INTER_CLIENT_SECRET`, `INTER_CERT`, `INTER_KEY`, `INTER_CONTA`, `INTER_SCOPE=extrato.read`, `INTER_BASE`).
- Regras: 6 aptos (101, 102, 201, 202, 301, 302); cota R$ 610 (1º e 2º andar) e R$ 725 (3º). Importação de extrato (OFX/QFX/CSV/TXT ou API Inter): créditos → cotas, débitos → despesas. Pagador reconhecido por nome + **apelidos** (Pix do mesmo apto pode vir de nomes diferentes). CS Service (limpeza) tem categoria própria. Reembolsos fora dos lançamentos (regime de caixa). Previsão = média dos últimos 6 meses.

---

## 5. Identidade visual (referência rápida)
- **CDV painéis/gestor/concierge (escuro):** `--bg:#1e2535`, `--surface:#2a3246`, `--surface2:#323c54`, `--border:#3d4a66`, `--accent:#ff585e`, `--accent2:#e04449`, `--blue:#126eff`, `--text:#eeeeee`, `--muted:#8a9bbf`; Montserrat. Gestor tem tema claro (`--bg:#f2f5fa`, `--accent:#d9333a`).
- **CDV conteúdo/roteiros:** Barlow Condensed 900 + Plus Jakarta Sans; `#2a3246`, `#eeeeee`, `#ff585e`, `#126eff`.
- **Tico/Tica Promos:** navy `#2E3348`, coral `#FA5150`, slate `#767D93`, cinza `#D4D7E2`, branco; vermelho de avatar `#D93636`.
- **Green (outro negócio):** verde-lima `#9DC645`, esmeralda `#30B080`.

---

## 6. Riscos e pendências conhecidos (não resolvidos)
- `concierge` é **público** e guarda reservas, viagens, anexos e agendamentos com dados pessoais → candidato a migrar para `davileles/dados` (como já foi feito com clientes e `roteiros-membros.json`).
- `painel-cdv/alertas.json` ainda contém e-mail de membro (migração pendente; `coletar.js` grava via checkout).
- Portal do concierge abre só com e-mail (sem código).
- `concierge/index.html` → `rgChamarIA` chama `api.anthropic.com` direto sem chave — deveria passar pelo proxy (`/ia/*`).
- CORS do proxy lista `GET, POST, OPTIONS`, mas há rotas `DELETE`.
- Concierge: popular retroativamente `roteiros-membros.json` para roteiros publicados antes da associação por e-mail; `cli-31`/`cli-34` com CPF duplicado.
- Mensagens recorrentes/agendadas do TSP ainda não suportam anexo.
- Consolidação de domínios: aposentar `davileles.com`; tudo para `ticapromos.com.br` / `clubedoviajante.com.br`.
- `baileys-server`: padrão de `GITHUB_REPO_DADOS` no código ainda é o nome antigo `cdv-tsp-dados`.
- READMEs desatualizados: `tica-grupos` (`?g=`), `tsp-site`, `tudo-sobre-promos` ("Gerador de mensagens"); `gestor-cdv` ainda cita "gerador-cdv" num comentário.
