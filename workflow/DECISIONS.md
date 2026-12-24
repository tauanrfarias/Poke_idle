# Registro de Decisões Técnicas (DECISIONS)

Registre aqui decisões arquiteturais e convenções do deck de automação para que nenhuma IA desfaça acidentalmente o trabalho da outra.

---

## ADR-001 — Modelo de Colaboração em Sessões Alternadas
- **Data:** 2026-12-23
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Decisão:** Antigravity e ChatGPT atuam em sessões alternadas no mesmo repositório Git/local, usando `AGENTS.md` como protocolo comum e `workflow/HANDOFF.md` como passagem de bastão obrigatória.
- **Motivo:** Evitar conflitos de edição concorrente, perda de contexto entre ferramentas e retrabalho sobre mudanças locais recentes.

---

## ADR-002 — Repositório Unificado no GitHub (`tauanrfarias/pokeidle-deck`)
- **Data:** 2026-12-23
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** A pasta compartilhada continha um `.git` na raiz (sem commits) e um `.git` aninhado dentro de `PokeIdleMulti/` clonado de `https://github.com/artbruno35/PokeIdleMulti.git` (apenas 1 commit com `README.md`, sem commits locais), enquanto os arquivos novos do ChatGPT (`Demo.cs`, `ao2.js`, `historico.js`, `pvp.js`) estavam untracked ali dentro.
- **Decisão:** Remover o `.git` aninhado de `PokeIdleMulti/` e versionar toda a pasta em um único repositório privado (`git@github.com:tauanrfarias/pokeidle-deck.git`, branch padrão `main`), preservando todos os arquivos locais do ChatGPT e mantendo a referência de origem (`https://github.com/artbruno35/PokeIdleMulti.git`, tag `v2026.11.20`).
- **Consequências / Trade-offs:** Evita submódulos quebrados e permite histórico unificado de código + workflow entre ChatGPT e Antigravity.

---

<!-- Template para novas decisões:

## ADR-00X — Título curto da decisão
- **Data:** AAAA-MM-DD
- **Autor:** ChatGPT / Antigravity / Usuário
- **Status:** Proposta | Aceita | Substituída por ADR-00Y
- **Contexto:** Qual problema na estrutura do deck motivou esta decisão?
- **Decisão:** O que ficou definido (estrutura, formato, convenção, arquitetura).
- **Consequências / Trade-offs:** O que melhora e o que precisa ser respeitado daqui para frente.

-->
