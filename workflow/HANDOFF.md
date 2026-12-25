# Passagem de Bastão Atual (HANDOFF)

> **Instrução:** Este arquivo representa **sempre o estado atual**. Ao encerrar uma sessão, sobrescreva o conteúdo abaixo com o estado mais recente para a próxima IA assumir sem perder contexto.

---

## Status da Troca de Turno

- **Última IA a atuar:** `Antigravity`
- **Próxima IA a assumir:** `ChatGPT` ou `Antigravity` (ou Usuário para testar ao vivo no `pokeidle.io` e commitar/push)
- **Data/Hora:** `2026-12-24 14:52`
- **Branch atual:** `feat/pvp-triage-v2`
- **Último commit base:** `d7085dc [antigravity] feat(pvp): upgrade PvP triage v2 with 18 passives, type matrix, modes and tests`
- **Mudanças não commitadas na working tree?** `[x] Sim` (Sessões #004–#009 acumuladas na working tree; **65/65 testes verdes** e `PokeIdle-Demo3.exe` compilado e instalado com `BUILD_AND_INSTALL_OK`)

---

## Contexto da Última Sessão (Sessão #009)

1. **Conclusão do Build & Deploy Demo 3 (`scripts/build-demo3.sh` -> `PokeIdle-Demo3.exe`):**
   - Executado `bash scripts/build-demo3.sh`, compilando `PokeIdle-Demo3.exe` (`330.240` bytes, 9 recursos embutidos atualizados), rodando `./PokeIdle-Demo3.exe /instalar`, `./PokeIdle-Demo3.exe /verificar` e `node --check /mnt/d/PokeIdleMulti/extensions/Extensao_20261116215535/comparador-hunt.js` (`BUILD_AND_INSTALL_OK`).
2. **Auto-Listagem (Venda Automática) de Pokémon Simultânea no RMT Auto + Filtro Oficial de Nota ≥ 3,5 + Leitura da Coleção (`extensions/rmt-auto/src/{core,hook,engine,ui}.js`, `tests/rmt.test.js`):**
   - Protocolo real validado diretamente no cliente oficial `pokeidle.io/app.js` + `shared/{nota-pokemon,refino-stats}.mjs`:
     - **Correção crítica da Coleção:** no `pokeidle.io`, `estado.eu.automation.pokemonTravado` representa a **Coleção** (para onde os Pokémon `3,5+` vão automaticamente via auto-coleção, ver `localDoPokemon` / `conjuntoColecaoCliente` em `app.js`). Antes, `hook.js` tratava `pokemonTravado` como `favoritosIds` bloqueado por `protegerFavoritos`, o que escondia todos os `3,5+` da Coleção e deixava só os `< 3,5` do Depot! Agora `colecaoIds` é separado de `favoritosIds`/`vitrineIds` (que protegem apenas **Vitrine/Coroa/Medalha**), a Auto-Listagem olha **Coleção + Depot por padrão** (`local: 'todos'`, com seletor opcional `Origem`: `Coleção + Depot`, `Só Coleção`, `Só Depot`), e o painel mostra `Box: N · Col: M`.
     - **Validação local exata de Nota ≥ 3,5 (`MERCADO_POKEMON_MIN = { level: 50, nota: 3.5 }`):** `core.js` porta a fórmula oficial `calcularNotaPokemon` / `notaDoPokemon` (com `basesComRefino`, `EXPO_QUALIDADE`, `BONUS_POTENCIA`, `limitesScoreEspecie` e `notaAncestrais`) e `hook.js` carrega sob demanda (`garantirEspecies()`) as bases das espécies de `/assets/creatures*.json`. Pokémon comuns com nota `< 3.5` (ou sem IV/nota) são bloqueados **antes** de enviar `market.criar` e não aparecem na prévia. Shiny, P5 e Lendário mantêm a isenção oficial do servidor (`pokemonForaDaFaixa`).
     - Também adicionado campo opcional **`Nota mín.`** (`notaMin`, ex.: `4,0`) na regra de listagem e na aba **Listar**, além de exibição da nota nos exemplos da prévia e nos logs de anúncio.
   - Demais travas e funcionamento simultâneo: Shiny só em `orb`, preço mínimo `>= 2`, taxa diária (`welcome.mercado.taxaDiaria`) vs `goldFloor`, bloqueio de ativo/starter/XP Share/skin/time/casas/PvP/vitrine/coroa, loop único compartilhado (`config.ativo || config.vendaAtiva`) operando Auto-Compra + Auto-Listagem simultaneamente inclusive em Modo Ultra Economia (`⚡ ULTRA`), sem consumir o cooldown de 5s de `market.listar`.

---

## Arquivos Tocados Recentemente

| Arquivo | Tipo de mudança | Observação |
| :--- | :--- | :--- |
| `extensions/rmt-auto/src/{core,hook,engine,ui}.js` | `modificado` | Auto-Listagem simultânea (`market.criar`/`market.meus`), **Coleção sempre incluída** (`colecaoIds` separado de `Vitrine/Coroa` + seletor `Origem`), fórmula oficial de **Nota ≥ 3,5** (`calcularNotaPokemon`/`notaDoPokemon` + bases lazy) e filtro `Nota mín.` |
| `tests/rmt.test.js` | `modificado` | +9 testes cobrindo Auto-Listagem, nota oficial `>= 3,5`, Coleção (`pokemonTravado`) elegível vs Vitrine protegida, filtro `local` e execução simultânea sob Modo Ultra Economia (RMT **33/33** -> suíte total **65/65**) |
| `PokeIdle-Demo3.exe` | `recompilado` | `330.240` bytes (9 recursos embutidos atualizados, instalado e verificado em `D:\PokeIdleMulti`) |
| `workflow/{DECISIONS,BOARD,HANDOFF,SESSION_LOG}.md` | `modificado` | Atualizada ADR-009 e Sessão #009 |

---

## Validações Executadas

- **Sintaxe JS (`node --check`):** `ao2.js`, `historico.js`, `pvp.js`, `fps.js`, `shiny.js`, `extensions/rmt-auto/src/{core,hook,engine,ui}.js` — **OK (9/9)**.
- **Suíte Node (`node --test tests/pvp.test.js tests/deck.test.js tests/rmt.test.js tests/fps.test.js tests/shiny.test.js`):** **PASSOU 65/65** (`0` falhas, `~759ms`).
- **Build + Deploy Windows (`bash scripts/build-demo3.sh`):** **PASSOU (`BUILD_AND_INSTALL_OK`)** — `PokeIdle-Demo3.exe` (`330.240` bytes), `/instalar`, `/verificar` e `node --check` no `comparador-hunt.js` implantado todos com exit code `0`.

---

## Próximo Passo Exato para a Próxima IA (`ChatGPT` / `Antigravity`) ou Usuário

1. **Testar ao vivo no `pokeidle.io`:** reiniciar o Deck pelo atalho `PokeIdle Demo 3.lnk` e validar na aba **Listar** do `RMT` que `Col: M` aparece preenchido, Pokémon `3,5+` da **Coleção** aparecem na prévia e são listados automaticamente, e Pokémon `< 3,5` do Depot não são mais tentados — simultaneamente à Auto-Compra (inclusive com `⚡ ULTRA`).
2. **Revisar e commitar** na branch `feat/pvp-triage-v2` e fazer push para o GitHub (`tauanrfarias/pokeidle-deck`).

---

## Atenções / Riscos / Bloqueios

- **Segurança em produção:** tanto **Comprar** quanto **Listar** iniciam **Pausados** por padrão e todas as proteções (`protegerTime`, `protegerPvp`, `protegerFavoritos` [Vitrine/Coroa], `protegerShiny`, `protegerLendario`) iniciam **Ligadas**.
- **Fallback preservado:** `PokeIdle-Demo2.exe`, `PokeIdle Demo 2.lnk`, `PokeIdle-RMT.exe` e `PokeIdle RMT Auto.lnk` não foram alterados. Para reverter a qualquer momento, basta abrir `PokeIdle Demo 3.lnk` e clicar em **NÃO**.
