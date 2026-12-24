# Protocolo de Colaboração Multi-IA — PokéIdle Automation Deck

Este repositório é editado em **sessões alternadas** por duas IAs — **ChatGPT (Codex/Local)** e **Antigravity** — sob direção do usuário.
O objetivo atual é **melhorar a estrutura prévia do deck usado para automatizar o PokéIdle**.

> **Regra de ouro:** Apenas **uma IA trabalha por vez**. Nunca inicie mudanças sem ler a passagem de bastão atual, e nunca encerre uma sessão sem atualizar o estado para a próxima IA.

---

## 1. Arquivos de Controle

| Arquivo | Função | Regra de atualização |
| :--- | :--- | :--- |
| `workflow/HANDOFF.md` | **Passagem de bastão atual** (fonte única da verdade do momento) | **Sobrescrever** ao fim de cada sessão |
| `workflow/BOARD.md` | Quadro de tarefas do aprimoramento do deck | **Atualizar** ao pegar/concluir tarefas |
| `workflow/DECISIONS.md` | Decisões técnicas/arquiteturais já fechadas | **Acrescentar** quando houver decisão relevante |
| `workflow/SESSION_LOG.md` | Histórico cronológico das sessões | **Acrescentar** 1 bloco ao fim de cada sessão |
| `workflow/PROMPTS.md` | Prompts prontos para o usuário acionar início/fim de turno | Somente se o fluxo mudar |

---

## 2. Checklist de Início de Sessão (Obrigatório)

Antes de editar qualquer código ou arquivo do deck:

1. **Ler o estado atual:**
   - Leia `workflow/HANDOFF.md` por completo.
   - Leia `workflow/BOARD.md` e `workflow/DECISIONS.md`.
2. **Inspecionar o Git (não assumir estado limpo):**
   - Rode `git status`, `git branch --show-current` e `git log -n 5 --oneline`.
   - Se houver mudanças não commitadas da sessão anterior, rode `git diff` para entendê-las **antes** de alterar qualquer arquivo.
   - **Nunca** execute `git reset --hard`, `git checkout -- .` ou descarte alterações da outra IA sem permissão explícita do usuário.
3. **Confirmar escopo:**
   - Pegue a próxima tarefa definida em `workflow/HANDOFF.md` (ou a instrução direta do usuário).
   - Marque a tarefa como `Em Progresso` em `workflow/BOARD.md` com o nome da IA (`[Antigravity]` ou `[ChatGPT]`).

---

## 3. Regras Durante a Sessão

- **Respeite decisões registradas:** Não reverta padrões documentados em `workflow/DECISIONS.md`. Se achar que uma decisão precisa mudar, proponha ao usuário antes de refatorar.
- **Mudanças focadas no deck:** Prefira refatorações incrementais, mantendo o deck de automação executável/validável a cada etapa.
- **Evite "limpezas silenciosas":** Não reformate arquivos inteiros fora do escopo da tarefa (isso polui o `git diff` e dificulta a revisão pela próxima IA).
- **Validação real:** Sempre rode os testes, lint, typecheck ou dry-run disponíveis para a automação do deck e registre exatamente o que foi rodado (e o resultado).

---

## 4. Convenção de Git (Sessões Alternadas)

- **Branch principal de trabalho:** use uma branch dedicada para a evolução do deck (ex.: `feat/deck-structure-v2`), evitando misturar experimentos direto na `main` sem revisão.
- **Commits de passagem de bastão:** ao terminar um bloco estável, faça commit claro com prefixo do agente:
  - `[chatgpt] refactor(deck): ...`
  - `[antigravity] feat(deck): ...`
- Se o trabalho ficar parcialmente pronto (WIP) ao fim da sessão, **deixe isso explícito em `workflow/HANDOFF.md`** (se está commitado como `WIP` ou solto na working tree).

---

## 5. Checklist de Fim de Sessão — Passagem de Bastão (Obrigatório)

Antes de encerrar seu turno:

1. **Valide o que mudou:** rode os checks/testes pertinentes e verifique `git status` + `git diff --stat`.
2. **Atualize `workflow/BOARD.md`:** mova a tarefa concluída (ou atualize o progresso) e destaque bloqueios.
3. **Registre decisões em `workflow/DECISIONS.md`:** caso tenha definido novo schema, estrutura de pastas, fluxo de automação ou convenção.
4. **Atualize `workflow/HANDOFF.md`:** preencha todos os campos com o estado exato de agora e o **próximo passo claro** para a outra IA.
5. **Acrescente entrada em `workflow/SESSION_LOG.md`:** adicione um resumo curto da sessão no topo ou fim da lista (mantendo a ordem do arquivo).
