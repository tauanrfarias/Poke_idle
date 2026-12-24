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

## ADR-003 — Motor de Triagem PvP v2 (18 Passivas, Matriz de Tipos, Perfis e Posicionamento por Papel)
- **Data:** 2026-12-24
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** A versão inicial de `PokeIdleMulti/pvp.js` reconhecia apenas 12 das 18 passivas oficiais do PvP do PokeIdle, não verificava a restrição de Dragão único do `Intimidate`, ignorava `Rain Dance` (aura de +20% dano / -10% recarga para aliados BST ≤ 500), não avaliava fraquezas compartilhadas de tipo, descartava peças-chave no corte cego de 90 candidatos e posicionava apenas por `alc - 1`.
- **Decisão:**
  1. Modelar todas as **18 passivas oficiais** com gatilho (`reforco`, `reativo`, `rotacao`), papel tático e normalização resiliente PT/EN.
  2. Aplicar regras reais de sinergia e anti-sinergia: `Intimidate` só pontua com ≤ 1 Dragão (e alerta/penaliza com ≥ 2 Dragões); `Rain Dance` escala por aliados BST ≤ 500 e acumula com `Swarm` (+55% dano); `Swarm` escala até 4 Insetos (+50%); `Assurance` combina com dano `%HP`/DoT; `Charm`, `Whirlwind`, `Freeze`, `Rock Smash`, `Recover` e `Dig` entram na pontuação; passivas não empilháveis sofrem retorno decrescente.
  3. Integrar matriz completa de efetividade dos 18 tipos (penalizando fraquezas compartilhadas em 3+ peças com mitigação por resistências e bonificando cobertura ofensiva).
  4. Usar pré-triagem estratificada (top geral + top 2 por passiva + frentes + longo alcance + núcleos `Swarm`/`Rain Dance`, até 96 peças) + busca em feixe com sementes de arquétipo (`rain_dance`, `swarm`, `intimidate`, `charm`), sem mutar os objetos de entrada (preservando a verificação de assinatura em `aplicar()`).
  5. Suportar 3 perfis de triagem (`ranqueado`, `showdown` Nv. 150, `ginasio` espécies únicas) + `atual` (reposicionar).
  6. Posicionar por papel: tanques (`rocky_helmet`, `iron_defense`, `dig`) no centro da linha de frente; auras/suportes à distância (`recover`, `rain_dance`, `intimidate`) 1 fileira mais protegidos; fallback seguro contra overflow de casas.
  7. Manter `PokeIdleMulti/pvp.js` e `PokeIdleMulti/historico.js` como IIFEs autossuficientes compatíveis com `Demo.cs`, validados por suíte Node.js sem dependências externas (`tests/pvp.test.js`).
- **Consequências / Trade-offs:** Maior precisão tática e explicabilidade (sinergias + alertas na UI) com execução ~160ms para 500 peças. Slugs exatos de `data-pas` para as 4 passivas recém-mapeadas (`rain_dance`, `whirlwind`, `charm`, `dig`) e calibração fina dos pesos ainda devem ser confirmados com export real `deck-*.json` do jogo.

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
