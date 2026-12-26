# Passagem de bastão — Sessão #014

## Status da troca de turno

- **Última IA a atuar:** ChatGPT em 2026-12-26
- **Próxima IA:** Antigravity ou ChatGPT em turnos alternados.
- **Branch atual:** feat/pvp-triage-v2 em tauanrfarias/Poke_idle (WSL Ubuntu-26.04).
- **Último commit base:** 06ad3b0. Alterações desta sessão incluídas no commit de passagem.
- **Mudanças não commitadas previstas:** nenhuma.

## Contexto e arquivos

- PokeIdleMulti/shiny.js, extensions/rmt-auto/src/hook.js e testes shiny, rmt e deck. A taxa presumida saiu. O contador usa chanceShiny, isca ativa pelo tempo restante, ritmo da espécie e probabilidades futuras. Ver ADR-014.
- PokeIdleMulti/Demo3.cs reconhece a instalação da #013 e PokeIdle-Demo3.exe foi recompilado e instalado. Atualizados os quatro controles do workflow.

## Validação

Passaram node --test tests/*.test.js (100/100), node --check nos 10 JS, bash -n em scripts/build-demo3.sh e scripts/sync-rmt-extension.sh, bash scripts/build-demo3.sh (BUILD_AND_INSTALL_OK), cmp do hook.js e grep do contador instalado, git diff --check.

## Próximos passos e riscos

1. Reabrir a Demo 3. Validar em uma conta conectada se a origem indica Servidor e se a taxa corresponde à Pokédex. Testar com e sem isca, conferir a espécie e o ritmo de captura. Sessão autenticada ainda não testada. O modelo supõe ritmo estável e não inclui compensações especiais.
2. O padrão antigo 1000 não pode ser diferenciado de uma configuração manual idêntica na versão anterior. Pode ser informado novamente. Outras taxas manuais foram mantidas como alternativa.
3. Permanecem as validações da fase 3 do BOARD, incluindo o precificador da #013 na ficha, PvP, FPS e Ultra.
