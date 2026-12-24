# Quadro de Trabalho — Melhoria do Deck de Automação (PokéIdle)

Legenda de dono: `[ChatGPT]` | `[Antigravity]` | `[Usuário]`

---

## Em Progresso

- [ ] **[Usuário / Antigravity]** Criar repositório privado `tauanrfarias/pokeidle-deck` no GitHub e realizar o primeiro `git push -u origin main`.

---

## Aguardando Revisão / Handoff

- *(vazio)*

---

## Próximos Passos (Backlog Priorizado)

### Fase 1 — Diagnóstico da Base Atual
- [ ] **[Antigravity]** Auditar a estrutura prévia do deck + mudanças locais recentes do ChatGPT (`PokeIdleMulti/Demo.cs`, `ao2.js`, `historico.js`, `pvp.js`, `PokeIdle-Demo2.exe`).
- [ ] **[Antigravity]** Mapear fluxo atual da automação do deck (leitura de estado do jogo, seleção/prioridade de cartas/ações, execução, tratamento de erros/recovery).
- [ ] **[Antigravity]** Listar gargalos estruturais (acoplamento, duplicação, configuração hardcoded, falta de validação/testes).

### Fase 2 — Reestruturação do Deck
- [ ] Definir contrato/schema claro do deck e registrar em `workflow/DECISIONS.md`.
- [ ] Separar responsabilidades (ex.: dados/definição do deck vs. lógica de decisão vs. camada de automação/execução).
- [ ] Refatorar módulos críticos preservando compatibilidade com o fluxo funcional atual.

### Fase 3 — Confiabilidade e Evolução
- [ ] Adicionar validação básica / testes ou dry-run para mudanças de deck sem quebrar a automação.
- [ ] Documentar como criar, ajustar e testar novos decks na nova estrutura.

---

## Concluído

- [x] **[Antigravity]** Criar workflow de gerência multi-IA (`AGENTS.md` + pasta `workflow/`) para sessões alternadas.
