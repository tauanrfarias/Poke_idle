# Quadro de Trabalho — Melhoria do Deck de Automação (PokéIdle)

Legenda de dono: `[ChatGPT]` | `[Antigravity]` | `[Usuário]`

---

## Em Progresso

- [ ] **[Usuário]** Reiniciar o Deck via `PokeIdle Demo 3.lnk` e validar ao vivo no `pokeidle.io` as **5 pílulas** (`PvP` 12%, `AO2` 32%, `RMT` 52%, `FPS` 72%, `✦ Shiny` 86%), RMT Auto (**Auto-Compra + Auto-Listagem simultâneas**) sob Modo Ultra Economia (`⚡ ULTRA`) e contagem de capturas até o Shiny.
- [ ] **[Usuário / Antigravity]** Revisar e commitar as alterações da working tree na branch `feat/pvp-triage-v2` e realizar push para o repositório privado `tauanrfarias/pokeidle-deck` no GitHub.

---

## Aguardando Revisão / Handoff

- [x] **[Antigravity]** **Build & Deploy Demo 3 concluído (`scripts/build-demo3.sh` -> `PokeIdle-Demo3.exe`):** recompilado com sucesso (`330.240` bytes, 9 recursos embutidos incluindo Auto-Listagem RMT + filtro oficial de Nota ≥ 3,5 + leitura da Coleção), aplicado `/instalar` + `/verificar` e validado `node --check` no `comparador-hunt.js` implantado (`BUILD_AND_INSTALL_OK`).
- [x] **[Antigravity]** **Auto-Listagem de Pokémon Simultânea no RMT Auto (`extensions/rmt-auto/src/{core,hook,engine,ui}.js`, `tests/rmt.test.js`)**: baseada no protocolo real `market.criar` / `market.meus` de `pokeidle.io/app.js`; **sempre olha Coleção + Depot** (`automation.pokemonTravado` mapeado como `colecaoIds`, separado de `Vitrine/Coroa`, com seletor opcional `Origem`), aplica trava oficial de **Nota ≥ 3,5** (`shared/nota-pokemon.mjs` + bases lazy `/assets/creatures*.json`), suporta filtros por nível exato (`Nv 100`) / faixa / espécie / potência / `Nota mín.` / flags / `manterCopias`, prévia ao vivo da box com notas (ADR-005) e execução simultânea com Auto-Compra sob Modo Ultra Economia (**33/33** testes RMT passando).
- [x] **[Antigravity]** **RMT Auto Resiliente ao Modo Ultra Economia (`extensions/rmt-auto/src/{hook,engine,ui}.js`, `scripts/inspect-ultra-eco.py`, `tests/rmt.test.js`)**: inspeção de `PokeIdleMulti.dll` + cliente `pokeidle.io` comprovou manutenção do WS em `html.modo-ultra`; implementados captura de timers nativos em `document_start`, heartbeat WS throttled (500ms) com zero custo ocioso, disparo de retenções via WS sem double-buy, fallback Blob Worker sob demanda, proteção `:host` sobre `#ultra` e `#ultra-badge`.
- [x] **[Antigravity]** **Contador de Capturas até o Shiny (`PokeIdleMulti/shiny.js`, `tests/shiny.test.js`, `PokeIdleMulti/Demo3.cs`, `scripts/build-demo3.sh`)**: HUD leve `window.deckShiny` (ADR-005, pílula `bottom:86%`, zero timers ociosos, seed inicial, imune a evoluções, supressão de compras RMT, persistência por conta e histórico dos últimos 50 Shinies) integrado em `Demo3.cs` e `scripts/build-demo3.sh` (**6/6** testes Shiny passando).
- [x] **[Antigravity]** **Suíte completa validada:** **65/65 testes passando** (`tests/pvp.test.js` 16 + `tests/deck.test.js` 5 + `tests/rmt.test.js` 33 + `tests/fps.test.js` 5 + `tests/shiny.test.js` 6) + `node --check` limpo nos 9 arquivos JS + `BUILD_AND_INSTALL_OK`.

---

## Próximos Passos (Backlog Priorizado)

### Fase 1 — Diagnóstico da Base Atual
- [x] **[Antigravity]** Auditar a estrutura prévia do deck + mudanças locais recentes do ChatGPT (`PokeIdleMulti/Demo.cs`, `ao2.js`, `historico.js`, `pvp.js`, `PokeIdle-Demo2.exe`).
- [x] **[Antigravity]** Mapear regras reais do PvP do PokeIdle (18 passivas, compressão de nível >150, HP 1,5×, alcance, Speed/recarga, modos Ranqueado/Showdown/Ginásio) e gargalos da triagem atual.
- [x] **[Antigravity]** Registrar contrato e regras da nova triagem PvP em `workflow/DECISIONS.md` (ADR-003).

### Fase 2 — Reestruturação do Deck, RMT Auto, PvP Upgrades, FPS e Demo 3 Unificada
- [x] **[Antigravity]** Evoluir motor de triagem e posicionamento em `PokeIdleMulti/pvp.js` e enriquecer telemetria em `PokeIdleMulti/historico.js` (`tests/pvp.test.js`).
- [x] **[Antigravity]** Implementar extensão modular `PokeIdle RMT Auto` em `extensions/rmt-auto/` (`tests/rmt.test.js`).
- [x] **[Antigravity]** Aplicar reforma visual "Dark Tático Compacto", otimizações de leveza multi-conta e endurecimento de runtime (`tests/deck.test.js`, `tests/rmt.test.js`, `tests/pvp.test.js`).
- [x] **[Antigravity]** Diagnosticar indisponibilidade do RMT no Deck (`PokeIdleMulti.dll`), corrigir entrega zero-clique em `Demo3.cs`, expor ponte read-only de mercado, adicionar estimativa de pontos + upgrades RMT no PvP e criar monitor FPS + benchmark (`tests/fps.test.js`, `scripts/bench-perf.js`).

### Fase 3 — Build Final Windows, Validação ao Vivo e Documentação
- [x] **[Antigravity]** Recompilar `PokeIdle-Demo3.exe` (9 recursos embutidos) e rodar `/instalar` + `/verificar` + `node --check` via `bash scripts/build-demo3.sh` (`BUILD_AND_INSTALL_OK`, `330.240` bytes).
- [ ] Validar ao vivo no `pokeidle.io`: **5 pílulas** `PvP` (`12%`), `AO2` (`32%`), `RMT` (`52%`), `FPS` (`72%`), `✦ Shiny` (`86%`) nas 4 contas, RMT Auto rodando em Modo Ultra Economia (`⚡ ULTRA`), contagem de capturas até o Shiny, consulta de `Upgrades RMT` respeitando saldo, estimativa de pontos em X confrontos e métricas reais de FPS/1% Low.
- [ ] Validar slugs exatos de `data-pas`, campos extras de `eu.pokemons` e calibrar pesos com export `deck-*.json`.
- [ ] Documentar como criar, ajustar e testar novas regras/pesos na estrutura do deck.

---

## Concluído

- [x] **[Antigravity]** Criar workflow de gerência multi-IA (`AGENTS.md` + pasta `workflow/`) para sessões alternadas.
