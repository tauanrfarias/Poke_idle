# Quadro de Trabalho — Melhoria do Deck de Automação (PokéIdle)

Legenda de dono: `[ChatGPT]` | `[Antigravity]` | `[Usuário]`

---

## Em Progresso

- [ ] **[Usuário / Antigravity]** Criar repositório privado `tauanrfarias/pokeidle-deck` no GitHub e realizar o primeiro `git push -u origin main`.

---

## Aguardando Revisão / Handoff

- [x] **[Antigravity]** Motor de Triagem PvP v2 (`PokeIdleMulti/pvp.js`), telemetria de partidas (`PokeIdleMulti/historico.js`) e suíte de testes (`tests/pvp.test.js`) prontos na working tree para revisão/commit (e posterior build do `PokeIdle-Demo2.exe` no Windows).

---

## Próximos Passos (Backlog Priorizado)

### Fase 1 — Diagnóstico da Base Atual
- [x] **[Antigravity]** Auditar a estrutura prévia do deck + mudanças locais recentes do ChatGPT (`PokeIdleMulti/Demo.cs`, `ao2.js`, `historico.js`, `pvp.js`, `PokeIdle-Demo2.exe`).
- [x] **[Antigravity]** Mapear regras reais do PvP do PokeIdle (18 passivas, compressão de nível >150, HP 1,5×, alcance, Speed/recarga, modos Ranqueado/Showdown/Ginásio) e gargalos da triagem atual.
- [x] **[Antigravity]** Registrar contrato e regras da nova triagem PvP em `workflow/DECISIONS.md` (ADR-003).

### Fase 2 — Reestruturação do Deck e Triagem PvP
- [x] **[Antigravity]** Evoluir motor de triagem e posicionamento em `PokeIdleMulti/pvp.js` (18 passivas, anti-sinergias, matriz de tipos, modos Ranqueado/Showdown/Ginásio, pré-triagem estratificada + busca com âncoras e posicionamento por papel).
- [x] **[Antigravity]** Enriquecer telemetria em `PokeIdleMulti/historico.js` vinculando formação montada às partidas registradas.
- [x] **[Antigravity]** Criar suíte de testes automatizados em Node.js (`tests/pvp.test.js`) para validar triagem, sinergias, anti-sinergias, modos, posicionamento e desempenho.
- [ ] **[Usuário / ChatGPT]** Criar branch `feat/pvp-triage-v2` (ou commitar) e recompilar `PokeIdle-Demo2.exe` no Windows para testar no jogo real.

### Fase 3 — Confiabilidade e Evolução
- [ ] Validar em jogo real (`pokeidle.io`) os slugs exatos de `data-pas`, se `.tbu-card-poder` usa nível bruto ou comprimido, campos extras de `eu.pokemons` e calibrar pesos com export `deck-*.json`.
- [ ] Documentar como criar, ajustar e testar novas regras/pesos na estrutura do deck.

---

## Concluído

- [x] **[Antigravity]** Criar workflow de gerência multi-IA (`AGENTS.md` + pasta `workflow/`) para sessões alternadas.
