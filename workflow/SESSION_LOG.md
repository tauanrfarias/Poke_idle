# Histórico de Sessões (SESSION_LOG)

> **Regra:** Apenas acrescente novas entradas no topo (mais recente primeiro). Nunca apague sessões anteriores.

---

## Sessão #009 — 2026-12-24 — `[Antigravity]`
- **Branch / Commit:** `feat/pvp-triage-v2` (base `d7085dc`; working tree pronta para teste ao vivo e commit).
- **Objetivo:** Concluir o build & deploy pendente do Demo 3 (`scripts/build-demo3.sh`) e implementar **Auto-Listagem (venda automática) de Pokémon** no `PokeIdle RMT Auto` rodando **simultaneamente** com a Auto-Compra (inclusive sob Modo Ultra Economia).
- **Arquivos criados/alterados:**
  - `extensions/rmt-auto/src/{core,hook,engine,ui}.js` (Auto-Listagem baseada no protocolo real `market.criar` / `market.meus` de `pokeidle.io/app.js`; **Coleção sempre incluída** ao separar `automation.pokemonTravado` como `colecaoIds` de `Vitrine/Coroa` + seletor `Origem`; fórmula oficial de **Nota ≥ 3,5** de `shared/nota-pokemon.mjs` + bases lazy `/assets/creatures*.json` bloqueando comuns abaixo de 3,5 antes do envio; campo opcional `Nota mín.`; delta de `pokemons` e proteções de ativo/starter/XP Share/skin/time/casas/PvP/vitrine/coroa; Shiny apenas em `orb`; taxa diária vs `goldFloor`; loop único compartilhado Compra+Listagem sem interferir no cooldown de 5s de `market.listar`; abas `Comprar` | `Listar` com prévia ao vivo e chips rápidos `Nv 100`, `Nv 150`, `≥ 50`, `Qualquer`, respeitando ADR-005)
  - `tests/rmt.test.js` (+9 testes cobrindo Auto-Listagem, fórmula oficial de nota `>= 3,5`, Coleção vs Vitrine, filtro `local`, proteções, delta de box, payload `market.criar` e execução simultânea Compra+Listagem em Modo Ultra Economia -> RMT 33/33)
  - `PokeIdle-Demo3.exe` (recompilado com os 9 recursos atualizados, `330.240` bytes, `/instalar` + `/verificar` aplicados em `D:\PokeIdleMulti`)
  - `workflow/DECISIONS.md` (ADR-009), `workflow/BOARD.md`, `workflow/HANDOFF.md`
- **Validação:** `node --check` OK nos 9 arquivos JS; `node --test tests/pvp.test.js tests/deck.test.js tests/rmt.test.js tests/fps.test.js tests/shiny.test.js` passou **65/65** (`0` falhas, `~759ms`); `bash scripts/build-demo3.sh` passou com `BUILD_AND_INSTALL_OK` (`PokeIdle-Demo3.exe` `330.240` bytes + `node --check` no `comparador-hunt.js` implantado).
- **Passagem de bastão:** Reiniciar o Deck via `PokeIdle Demo 3.lnk`, validar ao vivo no `pokeidle.io` as 5 pílulas e a Auto-Listagem simultânea à Auto-Compra (incluindo sob `⚡ ULTRA`), e commitar/push na branch `feat/pvp-triage-v2`.

---

## Sessão #008 — 2026-12-24 — `[Antigravity]`
- **Branch / Commit:** `feat/pvp-triage-v2` (base `d7085dc`; working tree sem commit aguardando apenas execução de `bash scripts/build-demo3.sh`, validação ao vivo e commit).
- **Objetivo:** Tornar o `PokeIdle RMT Auto` resiliente ao **Modo Ultra Economia** (`⚡ ULTRA`) do Deck, implementar o **Contador de Capturas até o Shiny** (`PokeIdleMulti/shiny.js`) e integrar tudo no launcher unificado Demo 3 (`PokeIdleMulti/Demo3.cs` + `scripts/build-demo3.sh`).
- **Arquivos criados/alterados:**
  - `extensions/rmt-auto/src/{hook,engine,ui}.js` (captura de timers nativos em `document_start`, heartbeat WS throttled 500ms com zero custo ocioso, disparo de retenções vencidas via WS sem double-buy, fallback Blob Web Worker sob demanda, proteção `:host` sobre `#ultra` e badge `#ultra-badge`)
  - `scripts/inspect-ultra-eco.py` (inspetor somente-leitura do bundle `.NET v6.0` `PokeIdleMulti.dll`)
  - `PokeIdleMulti/shiny.js` (HUD leve `window.deckShiny`, ADR-005, pílula `bottom:86%`, zero timers ociosos, seed inicial, deduplicação por `id`/evoluções, supressão de compras RMT, histórico dos últimos 50 Shinies, estatísticas e export JSON)
  - `PokeIdleMulti/Demo3.cs` (`Demo3FpsHash` = `536C7A453471F8D5ABF00DE6512A400E6BAC91DEE6547605E7B0947CB43A9D6E`, concatenação de `shiny.js` após `fps.js`, texto do `MessageBox` atualizado, UTF-8 BOM preservado)
  - `scripts/build-demo3.sh` (adicionado `'/resource:PokeIdleMulti\shiny.js,shiny.js'` -> 9 recursos embutidos)
  - `tests/rmt.test.js` (+4 testes Ultra Economia -> 24/24) e `tests/shiny.test.js` (6/6)
  - `workflow/DECISIONS.md` (ADR-008), `workflow/BOARD.md`, `workflow/HANDOFF.md`
- **Validação:** `Demo3.cs` UTF-8 BOM `true`; `bash -n scripts/build-demo3.sh` OK; `node --check` OK nos 9 arquivos JS; `node --test tests/pvp.test.js tests/deck.test.js tests/rmt.test.js tests/fps.test.js tests/shiny.test.js` passou **56/56** (`0` falhas, `~704ms`). `bash scripts/build-demo3.sh` expirou no prompt de permissão unsandboxed após 60s e ficou registrado como pendente para execução direta.
- **Passagem de bastão:** Rodar `bash scripts/build-demo3.sh` (compila `PokeIdle-Demo3.exe` com 9 recursos + `/instalar` + `/verificar`), validar ao vivo no `pokeidle.io` as 5 pílulas (`PvP`, `AO2`, `RMT`, `FPS`, `✦ Shiny`) + RMT sob `⚡ ULTRA` e commitar em `feat/pvp-triage-v2`.

---

## Sessão #007 — 2026-12-24 — `[Antigravity]`
- **Branch / Commit:** `feat/pvp-triage-v2` (base `d7085dc`; working tree sem commit pronta para recompilação Windows + validação ao vivo + commit).
- **Objetivo:** Diagnosticar e corrigir indisponibilidade do `PokeIdle RMT Auto` no Deck, expor ponte read-only de mercado, implementar estimativa de pontos em X confrontos + aba `Upgrades RMT` personalizável no PvP, e entregar monitor de FPS ao vivo + benchmark antes-vs-depois.
- **Arquivos criados/alterados:**
  - `PokeIdleMulti/Demo3.cs` (injeção zero-clique de `rmt/{core,hook,engine,ui}.js` + `content_scripts` em `run_at: "document_start"` / `world: "MAIN"` no `Extensao_20261116215535\manifest.json` com backup `.pre-demo3.bak`, remoção de entrada órfã em `extensions.json`, `Demo3PrevHash` e concatenação de `fps.js` -> 8 recursos embutidos)
  - `extensions/rmt-auto/src/{core,hook,engine}.js` (ponte read-only `globalThis.__pokeidleRmtAuto.{obterSaldo, buscarMercado, cacheVitrine}`, `construirPedidoConsultaMercado` e cooldown bidirecional compartilhado de `5.000ms` com `engine.js`)
  - `PokeIdleMulti/pvp.js` (`estimarGanhoPontos`, `normalizarAnuncioRmtParaPeca`, `encontrarUpgradesRmt`, input `Confrontos (X)` e aba `Upgrades RMT` com filtro estrito de orçamento/anúncios próprios e simulação real via `avaliarTime()`, ADR-005)
  - `PokeIdleMulti/fps.js`, `scripts/bench-perf.js`, `tests/fps.test.js` (monitor FPS/1% Low/P95/P99/Jank/Heap ao vivo `window.deckFps` em `bottom:72%` e benchmark A/B vs `d7085dc`)
  - `tests/rmt.test.js`, `tests/pvp.test.js` (cobertura expandida para **46/46** testes passando)
  - `workflow/DECISIONS.md` (ADR-007), `workflow/BOARD.md`, `workflow/HANDOFF.md`
- **Validação:** `Demo3.cs` UTF-8 BOM `true`; `node --check` OK nos 9 arquivos JS; `node --test tests/pvp.test.js tests/deck.test.js tests/rmt.test.js tests/fps.test.js` passou **46/46** (`902ms`); `node scripts/bench-perf.js` executado com sucesso (`-92.5%` wakeups/min em 6 contas, `2.2×` no Histórico, `3.3×` no catálogo+assinatura PvP 500 peças). Recompilação `csc.exe` de `PokeIdle-Demo3.exe` expirou no prompt de permissão (60s) e ficou pronta com comando exato em `workflow/HANDOFF.md`.
- **Passagem de bastão:** Rodar `csc.exe` para recompilar `PokeIdle-Demo3.exe` (8 recursos), executar `.\PokeIdle-Demo3.exe /instalar` + `/verificar`, validar ao vivo no `pokeidle.io` (4 pílulas: `PvP`, `AO2`, `RMT`, `FPS`) e commitar em `feat/pvp-triage-v2`.

---

## Sessão #006 — 2026-12-24 — `[Antigravity]`
- **Branch / Commit:** `feat/pvp-triage-v2` (base `d7085dc`; working tree sem commit pronta para revisão).
- **Objetivo:** Consolidar Entregáveis #1 (UI Dark/leveza/visibilidade), #2 (endurecimento RMT hook/engine) e #3 (PvP v2 remount/Showdown/histórico) em um launcher unificado **Demo 3** (`PokeIdleMulti/Demo3.cs` -> `PokeIdle-Demo3.exe`) + atalho Desktop `PokeIdle Demo 3.lnk`, preservando Demo 2 e RMT standalone.
- **Arquivos criados/alterados:**
  - `PokeIdleMulti/Demo3.cs` (launcher standalone UTF-8 c/ BOM embutindo 8 recursos: `ao2.js`, `historico.js`, `pvp.js` e 5 arquivos de `extensions/rmt-auto`; monta `comparador-hunt.js` a partir de `.pre-ao2.bak`, sincroniza `PokeIdleRmtAuto`, gerencia `extensions.json` via `JavaScriptSerializer` com `.pre-rmt.bak` e escrita atômica; modos `/verificar`, `/instalar`, `/restaurar` e interativo)
  - `PokeIdle-Demo3.exe` (compilado com `csc.exe`, `137.216` bytes, 8 recursos embutidos verificados)
  - Atalho externo `C:\Users\tauan\OneDrive\Desktop\PokeIdle Demo 3.lnk` criado (`PokeIdle Demo 2.lnk`, `PokeIdle-Demo2.exe`, `PokeIdle RMT Auto.lnk` e `PokeIdle-RMT.exe` preservados intactos)
  - Entregáveis #1–#3 consolidados em `extensions/rmt-auto/src/{hook,engine,ui}.js`, `PokeIdleMulti/{ao2,historico,pvp}.js` e `tests/{deck,rmt,pvp}.test.js`
  - `workflow/DECISIONS.md` (ADR-006), `workflow/BOARD.md`, `workflow/HANDOFF.md`
- **Validação:** `node --check` OK em todos os 7 arquivos JS; `node --test tests/pvp.test.js tests/deck.test.js tests/rmt.test.js` passou **29/29** (`842.5ms`); `csc.exe` compilou `PokeIdle-Demo3.exe` (exit `0`) com 8 recursos verificados. Etapa Windows `./PokeIdle-Demo3.exe /instalar` + `/verificar` + `node --check` do arquivo implantado expirou no prompt de permissão (60s) e ficou registrada como pendente.
- **Passagem de bastão:** Rodar `./PokeIdle-Demo3.exe /instalar` e `/verificar` (ou abrir `PokeIdle Demo 3.lnk`), validar visualmente no `pokeidle.io` e commitar em `feat/pvp-triage-v2`.

---

## Sessão #005 — 2026-12-24 — `[Antigravity]`
- **Branch / Commit:** `feat/pvp-triage-v2` (base `d7085dc`; working tree acumula alterações da Sessão #004 + #005 prontas para commit).
- **Objetivo:** Realizar reforma visual unificada ("Dark Tático Compacto") e otimizações de leveza (CPU/GPU/DOM) nos painéis do deck e telemetria para melhorar desempenho em múltiplas contas WebView2.
- **Arquivos criados/alterados:**
  - `PokeIdleMulti/pvp.js` (UI Dark Tático Compacto com KPIs, mini-tabuleiro com papéis e hover sincronizado, badges de tipo/passiva, chips de sinergia/alerta; leitura O(N) do catálogo, `assinaturaLista` leve, reuso de `_ctx`, `DocumentFragment` e polling pausado em `document.hidden`)
  - `PokeIdleMulti/ao2.js` (UI alinhada ao tema Dark Tático Compacto, ajuda colapsável `?`, badges de ganho, rAF + `DocumentFragment` e zero timers rodando com painel fechado)
  - `PokeIdleMulti/historico.js` (`assinaturaPokemon` plana sem alocações por Pokémon inalterado, cache de `pecas()`, encerramento do timer de conexão e `partidas()` pausado em `document.hidden`)
  - `extensions/rmt-auto/src/ui.js` (alinhado ao tema Dark Tático Compacto, skip de renderização completa com painel fechado, timer de retenção só quando aberto e atalho `Escape`)
  - `tests/deck.test.js` (4 testes cobrindo helpers de performance e guardrails de leveza nos 3 painéis + `historico.js`)
  - `workflow/DECISIONS.md` (ADR-005), `workflow/BOARD.md`, `workflow/HANDOFF.md`
- **Validação:** `node --check` limpo em `pvp.js`, `ao2.js`, `historico.js`, `extensions/rmt-auto/src/ui.js`; `node --test tests/pvp.test.js tests/deck.test.js tests/rmt.test.js` passou **23/23** (~518ms).
- **Passagem de bastão:** Rodar `bash scripts/sync-rmt-extension.sh`, recompilar `PokeIdle-Demo2.exe` no Windows para testar no jogo real e commitar na branch `feat/pvp-triage-v2`.

---

## Sessão #004 — 2026-12-24 — `[Antigravity]`
- **Branch / Commit:** `feat/pvp-triage-v2` (base `d7085dc`; novos arquivos de RMT Auto prontos na working tree).
- **Objetivo:** Integrar pasta de trabalho com `OneDrive\Documentos\ChatGPT\Pokeidle`, migrar `%LOCALAPPDATA%\PokeIdleMulti` para `D:\PokeIdleMulti` (NTFS Junction) e implementar extensão modular de compra automática no RMT (`PokeIdle RMT Auto`).
- **Arquivos criados/alterados:**
  - `extensions/rmt-auto/manifest.json`, `src/core.js`, `src/hook.js`, `src/engine.js`, `src/ui.js` (automação de compras RMT para Pokémon e Itens em Ouro/Gemas, compra real com trava de saldo mínimo, limite por regra, bloqueio de anúncios próprios, fila de retenção de 2 min e pausa automática em captcha/2FA/KYC)
  - `scripts/sync-rmt-extension.sh` (sincronização e registro em `D:\PokeIdleMulti\extensions\PokeIdleRmtAuto` + `extensions.json`)
  - `tests/rmt.test.js` (9 testes unitários em `node:test`)
  - `workflow/DECISIONS.md` (ADR-004), `workflow/BOARD.md`, `workflow/HANDOFF.md`
- **Validação:** `node --check` limpo em todos os módulos; `node --test tests/rmt.test.js tests/pvp.test.js` passou **19/19**; extensão instalada com ID `llkflnffomnnikcakpljeokliangcbld` em `D:\PokeIdleMulti\extensions\PokeIdleRmtAuto`.
- **Passagem de bastão:** Pronto para teste ao vivo no PokeIdle Deck (ativar em 🧩 Extensões, cadastrar regra e validar compras/retenção no jogo real) e commit da feature.

---

## Sessão #003 — 2026-12-24 — `[Antigravity]`
- **Branch / Commit:** `main` (working tree com alterações prontas para branch `feat/pvp-triage-v2`, base `31784e7`).
- **Objetivo:** Pesquisar as mecânicas reais do PvP do PokeIdle e implementar a Triagem PvP v2 com testes automatizados.
- **Arquivos criados/alterados:**
  - `PokeIdleMulti/pvp.js` (18 passivas, anti-sinergias como Dragão único no `Intimidate`, `Rain Dance` + BST ≤ 500, matriz de efetividade dos 18 tipos, modos Ranqueado/Showdown/Ginásio, pré-triagem estratificada + busca com sementes de arquétipo, posicionamento tático por papel e alertas na UI)
  - `PokeIdleMulti/historico.js` (vínculo da formação montada às partidas registradas e coleta de campos extras opcionais)
  - `tests/pvp.test.js` (10 testes automatizados com `node:test`)
  - `workflow/DECISIONS.md` (ADR-003), `workflow/BOARD.md`, `workflow/HANDOFF.md`
- **Validação:** `node --check` limpo em `pvp.js`, `historico.js`, `ao2.js`; `node --test tests/pvp.test.js` passou 10/10 (380ms total; ~160ms para 500 peças).
- **Passagem de bastão:** Pronto para criar branch/commit, recompilar `PokeIdle-Demo2.exe` no Windows e validar slugs/pesos em jogo real com export `deck-*.json`.

---

## Sessão #002 — 2026-12-23 — `[Antigravity]`
- **Branch / Commit:** `main` (commit inicial unificado pronto para push em `git@github.com:tauanrfarias/pokeidle-deck.git`).
- **Objetivo:** Unificar o repositório compartilhado com o ChatGPT e preparar publicação no GitHub (`tauanrfarias/pokeidle-deck`, privado).
- **Arquivos criados/alterados:**
  - `.gitignore`
  - `workflow/DECISIONS.md` (ADR-002)
  - `workflow/HANDOFF.md`, `workflow/BOARD.md`, `workflow/SESSION_LOG.md`
  - Removido `.git` aninhado em `PokeIdleMulti/` (sem commits locais) para unificar todos os arquivos no repo raiz.
- **Validação:** SSH validado com `tauanrfarias`; busca por segredos limpa; commit inicial concluído.
- **Passagem de bastão:** Aguardando apenas criação do repo vazio privado `pokeidle-deck` no GitHub para executar `git push -u origin main`.

---

## Sessão #001 — 2026-12-23 — `[Antigravity]`
- **Branch / Commit:** Repositório ainda sem Git / aguardando importação da pasta do ChatGPT.
- **Objetivo:** Estruturar workflow de gerência para colaboração alternada entre Antigravity e ChatGPT no aprimoramento do deck de automação do PokéIdle.
- **Arquivos criados:**
  - `AGENTS.md`
  - `workflow/HANDOFF.md`
  - `workflow/BOARD.md`
  - `workflow/DECISIONS.md`
  - `workflow/SESSION_LOG.md`
  - `workflow/PROMPTS.md`
- **Validação:** Revisão estrutural dos documentos (sem código do projeto na pasta ainda).
- **Passagem de bastão:** Aguardando sincronização do repositório com as mudanças locais do ChatGPT para iniciar a auditoria e melhoria do deck.
