# Quadro de Trabalho — Melhoria do Deck de Automação (PokéIdle)

Legenda de dono: `[ChatGPT]` | `[Antigravity]` | `[Usuário]`

---

## Em Progresso

- [ ] **[Usuário / Antigravity]** Recompilar e implantar `PokeIdle-Demo3.exe` no Windows/WSL com os **10 recursos atualizados** (`pricer.js`, `ui.js` com menu lateral esquerdo + pílula esquerda, `shiny.js` com estimador e `pvp.js` com varredura completa RMT + 1-clique `Precificar`): executar `./PokeIdle-Demo3.exe /restaurar` (se estiver atualizando de uma build anterior com `shiny.js`/`pvp.js` antigos) seguido de `bash scripts/build-demo3.sh` (comando único pronto em `workflow/HANDOFF.md`), reiniciar o Deck pelo atalho `PokeIdle Demo 3.lnk` e validar ao vivo no `pokeidle.io`: **6 pílulas** (`PvP` 12%, `AO2` 32%, `RMT` 52%, `FPS` 72%, `✦ Shiny` 86% à direita + `Precificador` 52% à esquerda), menu lateral esquerdo do `RMT · Auto`, estimativa de capturas até o Shiny, varredura multi-página/multi-área em `Upgrades RMT` + botão `Parar` + botão 1-clique `Precificar` e Auto-Compra + Auto-Listagem simultâneas sob `⚡ ULTRA`.

---

## Aguardando Revisão / Handoff

- [x] **[Antigravity]** **Precificador de Mercado Modular (`extensions/rmt-auto/src/pricer.js` + `extensions/rmt-auto/src/ui.js` + `manifest.json` + `PokeIdleMulti/Demo3.cs` + `scripts/build-demo3.sh` + `tests/pricer.test.js`)**: coleta ao vivo somente-leitura (`market.listar` Ouro + Gemas) + cache passivo indexado TTL/LRU (`1500` anúncios / `128` consultas) e deduplicação *in-flight*; similaridade multi-atributo na mesma espécie com isolamento de variantes (`qualidade` 0.28, `potencia` 0.26, `ivs` 0.26, `xp`/nível 0.20) e 3 médias cumulativas em Gemas + 3 médias em Ouro (`≥85%`, `≥50%`, `≥20%`) com filtro IQR contra outliers (**24/24** testes em `tests/pricer.test.js`).
- [x] **[Antigravity]** **Menu Lateral Esquerdo (`#menu-lateral-rmt`) + Pílula Flutuante Esquerda Executável (`#abrir-precificador`) + `ns.abrirPrecificador` (`extensions/rmt-auto/src/ui.js`)**: reorganização do painel `RMT · Auto` em 2 colunas com menu vertical à esquerda (`Comprar`, `Listar`, `Precificador` executável), pílula flutuante dedicada na borda esquerda (`left:8px; bottom:52%`), auto-seleção do Pokémon ativo/Box e execução imediata ao clicar + handoff 1-clique para `Listar` (100% ADR-005).
- [x] **[Antigravity]** **Estimativa de Capturas até o Shiny (`PokeIdleMulti/shiny.js` + `tests/shiny.test.js` — ADR-011)**: `estimarCapturasAteShiny` / `definirTaxaBaseShiny` (`taxa_base` `1/1000` configurável, modo `hibrido` Bayesiano para 1–2 shinies, `historico` para ≥3 shinies), `faltamEstimadas`, `acimaDaMedia`, `progressoPct`, `probAcumuladaPct`, `faltamP50`/`faltamP90`, `etaSeg`, barra de progresso estática ADR-005 e proteção `:host` no Modo Ultra Economia (**8/8** testes em `tests/shiny.test.js`).
- [x] **[Antigravity]** **Varredura Completa de Áreas/Páginas do RMT no PvP + Handoff 1-Clique `Precificar` (`PokeIdleMulti/pvp.js` + `tests/pvp.test.js` + `tests/deck.test.js` — ADR-011)**: `varrerMercadoRmt` com paginação completa até `total`, cobertura multi-área (`P5`/`Mega`/`Lendário`/`Shiny` em gemas/`fortes`), deduplicação `moeda:id`, atualização incremental por página, botão `Parar`, alimentação passiva do cache de `pricer.js` e botão 1-clique **`Precificar`** em cada card de upgrade com recolhimento automático do painel PvP (**20/20** testes em `tests/pvp.test.js`, **6/6** em `tests/deck.test.js`).
- [x] **[Antigravity]** **Auto-Listagem Simultânea + Resiliência Ultra Economia + Build Demo 3 base (Sessões #008–#009)**: `extensions/rmt-auto/src/{core,hook,engine,ui}.js` (**33/33** testes em `tests/rmt.test.js`) e `PokeIdleMulti/fps.js` (**5/5** testes em `tests/fps.test.js`); pendente apenas recompilação Windows de `PokeIdle-Demo3.exe` para incorporar os 10 recursos atualizados da Sessão #010.
- [x] **[Antigravity]** **Suíte completa validada:** **96/96 testes passando** (`tests/pvp.test.js` 20 + `tests/deck.test.js` 6 + `tests/rmt.test.js` 33 + `tests/fps.test.js` 5 + `tests/shiny.test.js` 8 + `tests/pricer.test.js` 24) + `node --check` limpo nos **10/10** arquivos JS + `bash -n` nos **2/2** scripts `.sh` + verificação estrutural de `Demo3.cs` (UTF-8 BOM, chaves balanceadas, 10 recursos).

---

## Próximos Passos (Backlog Priorizado)

### Fase 1 — Diagnóstico da Base Atual
- [x] **[Antigravity]** Auditar a estrutura prévia do deck + mudanças locais recentes do ChatGPT (`PokeIdleMulti/Demo.cs`, `ao2.js`, `historico.js`, `pvp.js`, `PokeIdle-Demo2.exe`).
- [x] **[Antigravity]** Mapear regras reais do PvP do PokeIdle (18 passivas, compressão de nível >150, HP 1,5×, alcance, Speed/recarga, modos Ranqueado/Showdown/Ginásio) e gargalos da triagem atual.
- [x] **[Antigravity]** Registrar contrato e regras da nova triagem PvP em `workflow/DECISIONS.md` (ADR-003).

### Fase 2 — Reestruturação do Deck, RMT Auto, PvP Upgrades, FPS, Shiny e Precificador
- [x] **[Antigravity]** Evoluir motor de triagem e posicionamento em `PokeIdleMulti/pvp.js` e enriquecer telemetria em `PokeIdleMulti/historico.js` (`tests/pvp.test.js`).
- [x] **[Antigravity]** Implementar extensão modular `PokeIdle RMT Auto` em `extensions/rmt-auto/` (`tests/rmt.test.js`).
- [x] **[Antigravity]** Aplicar reforma visual "Dark Tático Compacto", otimizações de leveza multi-conta e endurecimento de runtime (`tests/deck.test.js`, `tests/rmt.test.js`, `tests/pvp.test.js`).
- [x] **[Antigravity]** Diagnosticar indisponibilidade do RMT no Deck (`PokeIdleMulti.dll`), corrigir entrega zero-clique em `Demo3.cs`, expor ponte read-only de mercado, adicionar estimativa de pontos + upgrades RMT no PvP e criar monitor FPS + benchmark (`tests/fps.test.js`, `scripts/bench-perf.js`).
- [x] **[Antigravity]** Consolidar Precificador Modular + Menu Lateral/Pílula Esquerda + Estimador de Capturas até o Shiny + Varredura Completa RMT no PvP + Handoff 1-Clique (`ADR-010`, `ADR-011`, **96/96** testes).

### Fase 3 — Build Final Windows, Validação ao Vivo e Documentação
- [ ] Recompilar e instalar `PokeIdle-Demo3.exe` (10 recursos embutidos) no Windows/WSL (`./PokeIdle-Demo3.exe /restaurar` se atualizar de build anterior + `bash scripts/build-demo3.sh`).
- [ ] Validar ao vivo no `pokeidle.io`: **6 pílulas** (`PvP` `12%`, `AO2` `32%`, `RMT` `52%`, `FPS` `72%`, `✦ Shiny` `86%` à direita + `Precificador` `52%` à esquerda) nas 4 contas, menu lateral esquerdo do `RMT · Auto`, Auto-Compra + Auto-Listagem sob `⚡ ULTRA`, estimativa de capturas até o Shiny, varredura completa de `Upgrades RMT` + `Parar` + 1-clique `Precificar`, estimativa de pontos em X confrontos e métricas reais de FPS/1% Low.
- [ ] Validar slugs exatos de `data-pas`, campos extras de `eu.pokemons` e calibrar pesos com export `deck-*.json`.
- [ ] Documentar como criar, ajustar e testar novas regras/pesos na estrutura do deck.

---

## Concluído

- [x] **[ChatGPT]** Sessão #012 publicou o código da #010 em `tauanrfarias/Poke_idle`, branch `feat/pvp-triage-v2` (c5afa0e).

- [x] **[ChatGPT]** Sessão #011 confirmou a mesma pasta física e o mesmo workflow no Windows e no WSL.

- [x] **[Antigravity]** Criar workflow de gerência multi-IA (`AGENTS.md` + pasta `workflow/`) para sessões alternadas.
