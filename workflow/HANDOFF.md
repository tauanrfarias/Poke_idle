# Passagem de Bastão Atual (HANDOFF)

> **Instrução:** Este arquivo representa **sempre o estado atual**. Ao encerrar uma sessão, sobrescreva o conteúdo abaixo com o estado mais recente para a próxima IA assumir sem perder contexto.

---

## Status da Troca de Turno

- **Última IA a atuar:** `Antigravity`
- **Próxima IA a assumir:** `ChatGPT` (ou `Antigravity` após teste em jogo / export `deck-*.json`)
- **Data/Hora:** `2026-12-24`
- **Branch atual:** `main` (alterações prontas na working tree; criação de branch/commit bloqueada pelo sandbox de `.git`)
- **Último commit:** `31784e7 [antigravity] chore(repo): initialize unified pokeidle-deck repo with workflow and baseline files`
- **Mudanças não commitadas na working tree?** `[x] Sim — Triagem PvP v2 + telemetria + testes validados (prontos para commit na branch feat/pvp-triage-v2)`

---

## Contexto da Última Sessão

- **Levantamento das regras reais do PvP do PokeIdle (`pokeidle.io` / `pokeidle.blog.br`):**
  - Mapeadas todas as **18 passivas oficiais** (gatilhos de Reforço no t=0, Reativo e Rotação escalando com Speed, restrição de BST ≤ 500, regra de Dragão único no `Intimidate`, bônus de `Rain Dance` para aliados BST ≤ 500 + acúmulo com `Swarm`, HP 1,5× no PvP, compressão de nível `150*(nv/150)^0.45`, modos Ranqueado / Showdown Nv. 150 / Ginásio).
- **O que foi alterado:**
  - `PokeIdleMulti/pvp.js`: motor de triagem v2 mantendo 100% de compatibilidade com DOM/Shadow UI e `Demo.cs`:
    - Catálogo completo das 18 passivas + normalização PT/EN de tipos e passivas.
    - Sinergias e anti-sinergias reais (`Intimidate` exige ≤ 1 Dragão; `Rain Dance` + BST ≤ 500; `Rain Dance + Swarm`; `Swarm` até 4 Insetos; `Assurance` + `%HP`/DoT; `Rock Smash`; `Freeze`; `Charm`; `Whirlwind`; `Recover`; `Dig`; retorno decrescente para auras/debuffs duplicados).
    - Matriz completa de efetividade dos 18 tipos (penaliza fraquezas compartilhadas em 3+ peças com mitigação por resistências e exibe alertas na UI; bonifica cobertura ofensiva).
    - 3 modos de recomendação (`ranqueado`, `showdown`, `ginasio` com espécies únicas obrigatórias) + `atual`.
    - Pré-triagem estratificada (até 96 peças preservando passivas raras, frentes, longo alcance e núcleos `Swarm`/`Rain Dance`) + beam search com sementes de arquétipo, sem mutar os objetos de entrada.
    - Posicionamento tático por papel (tanques `rocky_helmet`/`iron_defense`/`dig` no centro da fila 1; auras à distância 1 fileira atrás; fallback seguro contra overflow).
  - `PokeIdleMulti/historico.js`: agora vincula o resumo da `ultimaMontagem` às partidas registradas em `.pvp-hist-linha[data-partida]` e captura campos opcionais extras de `eu.pokemons` (`bst`, `qualidade`, `refino`, `zMove`, `tmAoe`).
  - `tests/pvp.test.js`: suíte automatizada em Node.js (`node:test`) cobrindo 10 cenários críticos.
- **O que já está funcionando:**
  - `node --check` limpo em `pvp.js`, `historico.js` e `ao2.js`.
  - 10/10 testes passando em `tests/pvp.test.js` (~160ms para coleção de 500 peças).
- **O que ainda precisa de validação no jogo real (`pokeidle.io`):**
  - Recompilar `PokeIdle-Demo2.exe` no Windows (o executável atual na raiz ainda embute a versão anterior).
  - Confirmar no DOM do editor os slugs exatos de `data-pas` para `rain_dance`, `whirlwind`, `charm` e `dig`, e verificar se `.tbu-card-poder` já reflete `nivelPvP` ou nível bruto.

---

## Arquivos Tocados Recentemente

| Arquivo | Tipo de mudança | Observação |
| :--- | :--- | :--- |
| `PokeIdleMulti/pvp.js` | `modificado` | Motor de Triagem PvP v2 (18 passivas, matriz de tipos, modos, sementes, posicionamento por papel e alertas na UI) |
| `PokeIdleMulti/historico.js` | `modificado` | Vincula última formação montada às partidas registradas e coleta atributos extras se disponíveis |
| `tests/pvp.test.js` | `criado` | Suíte de 10 testes automatizados (Node.js built-in `node:test`) |
| `workflow/DECISIONS.md` | `modificado` | Adicionada ADR-003 (Triagem PvP v2) |
| `workflow/BOARD.md` | `modificado` | Atualizado progresso da Fase 1 e Fase 2 |
| `workflow/SESSION_LOG.md` | `modificado` | Registrada Sessão #003 |

---

## Validações Executadas

- Comando(s) rodado(s):
  - `node --check PokeIdleMulti/pvp.js && node --check PokeIdleMulti/historico.js && node --check PokeIdleMulti/ao2.js`
  - `node --test tests/pvp.test.js`
- Resultado: **PASSOU** (10/10 testes, 0 falhas, 380ms total; 500 peças triadas em ~160ms).

---

## Próximo Passo Exato para a Próxima IA (`ChatGPT` / `Antigravity`)

1. Criar a branch `feat/pvp-triage-v2` (fora do sandbox restrito de `.git`) e commitar as alterações com `[antigravity] feat(pvp): upgrade PvP triage v2 with 18 passives, type matrix, modes and tests`.
2. No Windows, recompilar o empacotador (`Demo.cs` → `PokeIdle-Demo2.exe`) embutindo os novos `historico.js` e `pvp.js`, ou testar diretamente no editor PvP do `pokeidle.io`.
3. Exportar um `deck-*.json` pelo botão **Exportar dados** (e checar `data-pas` / `.tbu-card-poder` no jogo) para calibrar os pesos reais da triagem com taxa de vitória observada.

---

## Atenções / Riscos / Bloqueios

- `PokeIdle-Demo2.exe` ainda não foi recompilado (Linux sem compilador WinForms/.NET Desktop no sandbox) — precisa ser recompilado no Windows para refletir as mudanças de `pvp.js` e `historico.js` no executável.
- O repositório remoto `tauanrfarias/pokeidle-deck` no GitHub ainda aguarda criação para o primeiro `git push -u origin main`.
