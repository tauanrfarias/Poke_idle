# Passagem de Bastão Atual (HANDOFF)

> **Instrução:** Este arquivo representa **sempre o estado atual**. Ao encerrar uma sessão, sobrescreva o conteúdo abaixo com o estado mais recente para a próxima IA assumir sem perder contexto.

---

## Status da Troca de Turno

- **Última IA a atuar:** `ChatGPT`
- **Próxima IA a assumir:** Antigravity ou ChatGPT para recompilação e validação ao vivo.
- **Data/Hora:** `2026-12-26`
- **Branch atual:** `feat/pvp-triage-v2`
- **Último commit do deck:** `c5afa0e` publicado em `tauanrfarias/Poke_idle`.
- **Mudanças não commitadas previstas após o commit de passagem:** nenhuma.

## Sessão #012 — GitHub confirmado

O usuário confirmou o origin da ADR-012. Publicação via Git do WSL na branch de trabalho, sem alterar main. O SSH do Windows recusou a chave. O workspace Ubuntu-26.04 em `/home/tauan/projetos/poke_idle` aponta para a mesma pasta do Windows. A suíte `node --test tests/*.test.js` passou 96/96. Build e validação ao vivo pendentes.

## Contexto técnico preservado (Sessão #010 — Consolidado)

1. **Precificador Modular de Mercado (`extensions/rmt-auto/src/pricer.js` — ADR-010):**
   - Motor autossuficiente somente-leitura (`market.listar` em `gold` + `orb` via `buscarMercado`, nunca `market.comprar`/`market.criar`) + colheita passiva em `hook.on('market')` em cache indexado por espécie com TTL (`180s`) e limites estritos (`CACHE_MAX_ANUNCIOS = 1500`, `CACHE_MAX_CONSULTAS = 128`).
   - Deduplicação *in-flight* de consultas concorrentes, tolerância a falhas parciais e respeito total ao cooldown compartilhado de `5.000ms` com `engine.js`.
   - Similaridade multi-atributo na mesma espécie com isolamento de variantes (`shiny`, `mega`, `lendario`, `outland`): **`qualidade`** (`0.28`), **`potencia`** (`0.26` com curva oficial `BONUS_POTENCIA`), **`ivs`** (`0.26`, por stat + total) e **`xp`/nível** (`0.20`, via `xpEfetivo`).
   - **3 faixas cumulativas × 2 moedas (6 médias)**: `faixa85` (`≥85%`), `faixa50` (`≥50%`) e `faixa20` (`≥20%`) independentes em **Gemas (`orb`)** e **Ouro (`gold`)**, com filtro IQR/mediana contra outliers (inclusive `IQR === 0`), média ponderada, média simples, mediana, min/máx e nível de confiança.
2. **Menu Lateral Esquerdo + Pílula Flutuante Esquerda `Precificador` (`extensions/rmt-auto/src/ui.js` — ADR-010):**
   - Painel `RMT · Auto` em 2 colunas (`.rmt-shell`, fallback 1 coluna em `@media (max-width:480px)`) com **menu lateral esquerdo vertical** (`#menu-lateral-rmt`: `Comprar`, `Listar`, e ação executável **`Precificador`** `#tab-precificar`), **pílula flutuante executável na borda esquerda** (`#abrir-precificador` em `left:8px; bottom:52%`, Dark Tático) e export `ns.abrirPrecificador(alvo, opcoes)`.
   - Clicar em **`Precificador`** abre diretamente a visão do Precificador, oculta ambas as pílulas enquanto o painel está aberto, auto-carrega o Pokémon ativo (`hook.activeId()`) ou 1º da Box se `#p-nome` estiver vazio e executa `executarPrecificacao(false)` imediatamente, mantendo 100% de aderência à ADR-005 e oferecendo handoff de **1 clique para `Listar`** (respeitando Shiny apenas em `orb`).
3. **Estimativa de Capturas até o Shiny (`PokeIdleMulti/shiny.js` — ADR-011):**
   - Exportados `estimarCapturasAteShiny` e `definirTaxaBaseShiny` (`taxa_base` `1/1000` configurável persistida por conta, modo `hibrido` Bayesiano para 1–2 shinies e `historico` para ≥3 shinies).
   - Exibe `faltamEstimadas`, `acimaDaMedia`, `progressoPct`, `probAcumuladaPct`, `faltamP50`/`faltamP90`, `capturasPorHora` e `etaSeg`, com barra de progresso estática (ADR-005, zero timers ociosos) e proteção `:host` no Modo Ultra Economia.
4. **Varredura Completa de Áreas/Páginas do RMT no PvP + Handoff 1-Clique `Precificar` (`PokeIdleMulti/pvp.js` — ADR-011):**
   - Exportada `varrerMercadoRmt(buscarMercado, opcoes)` com paginação completa até `total` do servidor (escopo `completo` ou `rapido`), cobertura multi-área opcional (`soP5`, `soMega`, `soLendario`, `soShiny` em gemas `orb`, `fortes`), deduplicação `moeda:id`, emissão incremental por página (`onPagina`), botão **`Parar`** (`deveCancelar`) e alimentação passiva do cache de `pricer.js`.
   - Adicionado botão de 1 clique **`Precificar`** em cada card de upgrade no PvP, chamando `globalThis.__pokeidleRmtAuto.abrirPrecificador(u.alvoPrecificador, { executar: true })` e recolhendo o painel PvP automaticamente.
5. **Empacotamento Demo 3 & Suíte Completa (`manifest.json`, `PokeIdleMulti/Demo3.cs`, `scripts/build-demo3.sh`, `tests/*.test.js`):**
   - Ordem travada em lockstep `core.js -> hook.js -> engine.js -> pricer.js -> ui.js` (**10 recursos embutidos** no `PokeIdle-Demo3.exe`).
   - Cobertura ampliada para **96/96 testes passando** (`pvp 20 + deck 6 + rmt 33 + fps 5 + shiny 8 + pricer 24`).

---

## Arquivos Tocados Recentemente

| Arquivo | Tipo de mudança | Observação |
| :--- | :--- | :--- |
| `extensions/rmt-auto/src/pricer.js` | `criado` | Motor de precificação modular: busca read-only `gold`+`orb`, cache passivo TTL/LRU, dedup in-flight, similaridade 4 atributos, 3×2 faixas com filtro IQR |
| `extensions/rmt-auto/src/ui.js` | `modificado` | Menu lateral esquerdo `#menu-lateral-rmt` + pílula esquerda `#abrir-precificador` + export `ns.abrirPrecificador` (ADR-005, Box lazy, 6 médias, comparáveis e handoff 1-clique para `Listar`) |
| `extensions/rmt-auto/manifest.json` | `modificado` | Registrado `src/pricer.js` entre `src/engine.js` e `src/ui.js` |
| `PokeIdleMulti/shiny.js` | `modificado` | `estimarCapturasAteShiny` + `definirTaxaBaseShiny` (`taxa_base` `1/1000`, `hibrido`/`historico`, P50/P90, prob. acumulada, ETA, barra estática ADR-005 e proteção `:host`) |
| `PokeIdleMulti/pvp.js` | `modificado` | `varrerMercadoRmt` (paginação completa até `total`, multi-área `P5`/`Mega`/`Lendário`/`Shiny`/`fortes`, dedup `moeda:id`, streaming por página, botão `Parar`) + botão 1-clique `Precificar` em cada card |
| `PokeIdleMulti/Demo3.cs` | `modificado` | Adicionado recurso embutido `rmt-pricer.js` -> `rmt/pricer.js` no `manifest.json` da extensão injetada (10 recursos, UTF-8 BOM preservado) |
| `scripts/build-demo3.sh` | `modificado` | Adicionado `'/resource:extensions\rmt-auto\src\pricer.js,rmt-pricer.js'` (10 recursos embutidos) |
| `tests/pricer.test.js` | `criado` | **24** testes: matemática, variantes, 3×2 faixas, IQR, cache/TTL, in-flight dedup, benchmark 5.000 anúncios, E2E VM, lockstep e sidebar/pílula `Precificador` |
| `tests/pvp.test.js` | `modificado` | Expandido para **20** testes cobrindo `varrerMercadoRmt`, paginação, multi-área, deduplicação, cancelamento e handoff 1-clique `Precificar` |
| `tests/shiny.test.js` | `modificado` | Expandido para **8** testes cobrindo `estimarCapturasAteShiny`, `definirTaxaBaseShiny`, modos `taxa_base`/`hibrido`/`historico`, P50/P90 e ETA |
| `tests/deck.test.js` | `modificado` | Expandido para **6** testes validando ADR-005 e leveza na integração `ui.js` / `pvp.js` / `shiny.js` |
| `workflow/{DECISIONS,BOARD,HANDOFF,SESSION_LOG}.md` | `modificado` | Adicionada ADR-011 (e ADR-010 consolidada), atualizado BOARD (96/96), HANDOFF e Sessão #010 |

---

## Validações da sessão #011

Windows — `node --test tests/*.test.js` passou 96/96 e `node --check` passou nos 10 JS. Git Bash bloqueado pelo sandbox. No WSL, `bash -n` passou nos dois scripts. Sem build ou teste ao vivo.

## Validações anteriores da sessão #010

- **Sintaxe JS (`node --check`):** `PokeIdleMulti/{ao2,historico,pvp,fps,shiny}.js` + `extensions/rmt-auto/src/{core,hook,engine,pricer,ui}.js` — **OK (10/10)**.
- **Sintaxe Shell (`bash -n`):** `scripts/build-demo3.sh` e `scripts/sync-rmt-extension.sh` — **OK (2/2)**.
- **Suíte Node (`node --test tests/pvp.test.js tests/deck.test.js tests/rmt.test.js tests/fps.test.js tests/shiny.test.js tests/pricer.test.js`):** **PASSOU 96/96** (`0` falhas — `pvp 20 + deck 6 + rmt 33 + fps 5 + shiny 8 + pricer 24`).
- **Build Windows (`csc.exe` / `PokeIdle-Demo3.exe`):** `/mnt/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe` **ausente** neste ambiente Linux (sem `/mnt/c` montado). Estrutura de `PokeIdleMulti/Demo3.cs` validada estaticamente (UTF-8 BOM `true`, chaves balanceadas, `rmt-pricer.js` / `pricer.js` presentes, **10** flags `/resource:` em `scripts/build-demo3.sh`).

---

## Próximo Passo Exato para a Próxima IA (`ChatGPT` / `Antigravity`) ou Usuário

1. **Comando único — Recompilar e Implantar `PokeIdle-Demo3.exe` no WSL/Windows** (restaura a base `.pre-ao2.bak` caso já exista build anterior com `shiny.js`/`pvp.js` antigos e então compila + instala + verifica os **10 recursos**):
   ```bash
   ( [ ! -f ./PokeIdle-Demo3.exe ] || ./PokeIdle-Demo3.exe /restaurar ) && bash scripts/build-demo3.sh
   ```
2. **Validação ao vivo no `pokeidle.io`:** reiniciar o Deck via `PokeIdle Demo 3.lnk` e conferir:
   - **6 pílulas:** `PvP` (`12%`), `AO2` (`32%`), `RMT` (`52%`), `FPS` (`72%`), `✦ Shiny` (`86%`) na borda direita + `Precificador` (`52%`) na borda esquerda;
   - **Precificador:** clicar em `Precificador` (pílula esquerda ou menu lateral `#menu-lateral-rmt`), verificar pré-carregamento + execução automática das 6 médias (`3 Gemas + 3 Ouro`) e handoff 1-clique `Listar`;
   - **Shiny:** abrir `✦ Shiny` e confirmar barra de progresso estática, estimativa restante, P50/P90, probabilidade acumulada e taxa base editável;
   - **PvP -> Upgrades RMT -> Precificador:** rodar varredura completa multi-página/multi-área, testar botão `Parar` e clicar em `Precificar` em um card de upgrade (deve recolher o PvP e abrir/executar o Precificador preenchido);
   - **RMT Auto:** validar Auto-Compra + Auto-Listagem simultâneas sob `⚡ ULTRA`.

---

## Atenções / Riscos / Bloqueios

- **Recompilação Windows pendente:** `PokeIdle-Demo3.exe` no disco ainda corresponde à build anterior de 9 recursos (Sessão #009) porque o ambiente Linux desta sessão não possui `/mnt/c/.../csc.exe`. Como `shiny.js` e `pvp.js` mudaram, use o comando único acima com `/restaurar` + `bash scripts/build-demo3.sh` no WSL/Windows.
- **Segurança em produção:** tanto o Precificador quanto `varrerMercadoRmt` no PvP são **100% somente-leitura** (nunca chamam `market.comprar` nem `market.criar`); o botão `Listar` apenas pré-preenche a aba `Listar` para revisão do usuário. **Comprar** e **Listar** seguem iniciando **Pausados** por padrão.
- **Fallback preservado:** `PokeIdle-Demo2.exe`, `PokeIdle Demo 2.lnk`, `PokeIdle-RMT.exe` e `PokeIdle RMT Auto.lnk` permanecem intactos.
