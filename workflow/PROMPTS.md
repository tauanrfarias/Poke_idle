# Prompts Prontos para Troca de Turno

Use estes prompts curtos para manter a passagem de bastão consistente entre **ChatGPT** e **Antigravity**.

---

## 1. Prompt de Transição Inicial (cole no ChatGPT AGORA)

Use na sessão do ChatGPT onde estão as mudanças locais atuais para gerar o primeiro handoff limpo:

```text
Vou continuar este repositório junto com outra IA (Antigravity) em sessões alternadas.
Rode `git status`, `git branch --show-current`, `git log -n 5 --oneline` e `git diff --stat` (e analise o diff das mudanças locais que você fez no deck de automação).
Em seguida, gere um resumo pronto para eu colar em `workflow/HANDOFF.md` contendo:
1. Branch, último commit e se há mudanças não commitadas.
2. Tudo o que você alterou na estrutura prévia do deck e o porquê.
3. O que já está funcionando e o que ficou incompleto/pendente.
4. Quais testes ou validações foram rodados.
5. Os próximos passos exatos que você recomenda para a próxima IA continuar a partir do seu trabalho.
Se possível, organize as mudanças atuais em um commit claro (ou me avise se prefere deixar em WIP) sem descartar nada.
```

---

## 2. Prompt de Início de Sessão (para Antigravity OU ChatGPT)

```text
Leia `AGENTS.md`, `workflow/HANDOFF.md`, `workflow/BOARD.md` e `workflow/DECISIONS.md`.
Verifique `git status`, `git log -n 5 --oneline` e `git diff` (se houver mudanças locais).
Assuma o bastão a partir do estado atual e execute o próximo passo planejado (ou me proponha o plano curto se houver dúvida antes de editar).
```

---

## 3. Prompt de Fim de Sessão — Passar o Bastão (para Antigravity OU ChatGPT)

```text
Vamos encerrar seu turno agora. Siga o checklist de fim de sessão do `AGENTS.md`:
1. Rode as validações/testes cabíveis e cheque `git status` / `git diff --stat`.
2. Atualize `workflow/BOARD.md`, `workflow/DECISIONS.md` (se houve decisão técnica), `workflow/HANDOFF.md` (sobrescrevendo com o estado atual e próximo passo claro) e adicione o resumo no topo do `workflow/SESSION_LOG.md`.
3. Me diga se as mudanças estão commitadas ou em WIP para a próxima IA assumir sem atrito.
```
