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

## ADR-002 — Repositório Unificado no GitHub (`tauanrfarias/Poke_idle`)
- **Data:** 2026-12-23
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** A pasta compartilhada continha um `.git` na raiz (sem commits) e um `.git` aninhado dentro de `PokeIdleMulti/` clonado de `https://github.com/artbruno35/PokeIdleMulti.git` (apenas 1 commit com `README.md`, sem commits locais), enquanto os arquivos novos do ChatGPT (`Demo.cs`, `ao2.js`, `historico.js`, `pvp.js`) estavam untracked ali dentro.
- **Decisão:** Remover o `.git` aninhado de `PokeIdleMulti/` e versionar toda a pasta em um único repositório privado (`git@github.com:tauanrfarias/Poke_idle.git`, branch padrão `main`), preservando todos os arquivos locais do ChatGPT e mantendo a referência de origem (`https://github.com/artbruno35/PokeIdleMulti.git`, tag `v2026.11.20`).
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

## ADR-004 — Extensão Modular `PokeIdle RMT Auto` (Compra Automática no Mercado da Comunidade)
- **Data:** 2026-12-24
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** O usuário deseja automatizar compras no Mercado da Comunidade (RMT) de `pokeidle.io` (ex.: comprar Pokémon listados até 20.000 em Ouro, ou itens/Pokémon em Ouro ou Gemas) mantendo as regras salvas e executando continuamente sem quebrar a Demo 2 (`ao2.js` + `historico.js` + `pvp.js`). Conforme verificado no cliente oficial (`pokeidle.io/app.js` / `aviso.v4Termos`), automações no Mercado são permitidas pelos Termos de Uso, sujeitas ao cooldown de 5s (`ESPERA_ATUALIZAR_MERCADO_MS`), retenção de 2 min (`compravelEm`) e sorteio justo de 3s.
- **Decisão:**
  1. Estruturar a automação como uma **extensão MV3 independente** em `extensions/rmt-auto/` (`manifest.json`, `src/core.js`, `src/hook.js`, `src/engine.js`, `src/ui.js`), executando em `document_start` + `world: MAIN` para observar o WebSocket oficial do jogo sem conflitar com o Hunt Control nem alterar `Demo.cs`.
  2. Suportar regras persistentes por conta (`localStorage` no perfil WebView2 em `D:\PokeIdleMulti`) para **Pokémon** (preço máx, moeda `gold`/`orb`, espécie/busca, nível mín, potência mín, flags shiny/lendário/P5/mega/TM AoE) e **Itens** (seleção do catálogo `m.mercado.catalogo` por `itemId` ou nome, preço máx unitário, moeda `gold`/`orb`, quantidade máx por compra).
  3. Operar em **Compra Real direta** com travas obrigatórias:
     - Chave geral Ligado/Pausado (inicia desligada por padrão até o usuário ativar);
     - **Saldo mínimo protegido** por moeda (`goldFloor`, `orbFloor`);
     - **Limite de compras por regra** (`maxCompras`, pausando a regra automaticamente ao atingir o limite);
     - Bloqueio contra compra de anúncios próprios (`vendedorId === eu.id`) e deduplicação por `id` do anúncio;
     - Agendamento automático para o fim da retenção (`compravelEm` sincronizado com `desvioServidor`);
     - Pausa automática se o servidor exigir `captcha.pedir`, `tfaPedir` ou `kycPedir`.
  4. Isolar toda a lógica de avaliação, filtros, saldo e agendamento em `extensions/rmt-auto/src/core.js` com suíte de testes unitários em `tests/rmt.test.js` (`node:test`).
- **Consequências / Trade-offs:** Pode ser ligada/desligada individualmente por conta no botão 🧩 Extensões do Deck sem acoplar à Demo 2. Como gasta saldo real em jogo, toda alteração nas regras de compra exige cobertura em `tests/rmt.test.js`.

---

## ADR-005 — Padrão Visual Unificado ("Dark Tático Compacto") e Regras de Leveza Multi-Conta
- **Data:** 2026-12-24
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** Os painéis injetados no jogo (`PokeIdleMulti/pvp.js`, `PokeIdleMulti/ao2.js` e `extensions/rmt-auto/src/ui.js`) tinham estilos divergentes, sombras de blur pesado (`42px–50px`), polling contínuo mesmo com painéis fechados ou abas ocultas e reconstruções de DOM/objetos pesadas em segundo plano — prejudicando RAM/GPU/CPU quando o Deck roda múltiplas contas WebView2 simultâneas.
- **Decisão:**
  1. Adotar o tema unificado **Dark Tático Compacto** em todos os painéis Shadow DOM (`--bg:#0c121b`, `--bg2:#121b28`, `--bg3:#182436`, `--bd:#243347`, `--bd2:#344a66`, `--tx:#e6eef8`, `--tx2:#8fa4be`, `--ac:#5eead4`, tipografia `system-ui` tabular, pílulas flutuantes compactas na borda direita em `12%` PvP, `32%` AO2, `52%` RMT).
  2. Restrições obrigatórias de leveza (validadas por `tests/deck.test.js`):
     - Proibido `backdrop-filter`, fontes externas, animações contínuas ou `box-shadow` de blur gigante (`>= 42px`);
     - Isolar layout/paint com `contain: layout style paint` nos elementos fixos (`#abrir` e `section`, nunca em `host` pai de `position: fixed`), usar `content-visibility: auto` em linhas/cards repetitivos e sempre declarar `[hidden]{display:none!important}`;
     - Renderizar listas/tabelas em lote com `DocumentFragment` (e `requestAnimationFrame` para inputs contínuos);
     - **Zero trabalho ocioso em painel fechado / aba oculta:** pausar timers (`setInterval`) ao fechar painéis, encerrar timers de conexão assim que conectados, ignorar ticks com `document.hidden` e evitar reconstrução de DOM enquanto o painel está oculto (`rmt-auto/src/ui.js`);
     - Evitar `JSON.stringify` de coleções inteiras e scans O(N²) no DOM (`pvp.js` usa leitura linear O(N) + `assinaturaLista` + reuso de contexto `_ctx`; `historico.js` usa `assinaturaPokemon` plana e cache de `pecas()` invalidado em `estado`).
- **Consequências / Trade-offs:** Visual coeso, mais legível e visivelmente mais leve rodando várias contas no WebView2. Qualquer novo painel ou extensão do Deck deve seguir estes tokens e passar pelos checks de leveza em `tests/deck.test.js`.

---

## ADR-006 — Launcher Unificado Demo 3 (`PokeIdle-Demo3.exe`) e Endurecimento de UI/Runtime
- **Data:** 2026-12-24
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** Com a evolução simultânea do tema Dark Tático Compacto (`ao2.js`, `pvp.js`, `rmt-auto/src/ui.js`), endurecimento do motor RMT (`hook.js`, `engine.js`) e melhorias do PvP v2 + telemetria (`pvp.js`, `historico.js`), manter deploys separados entre `PokeIdle-Demo2.exe` e `PokeIdle-RMT.exe` aumentava o risco de drift entre `comparador-hunt.js` e `PokeIdleRmtAuto`. Além disso, a Demo 2 e o RMT standalone precisavam permanecer intactos como fallback seguro.
- **Decisão:**
  1. Criar o launcher unificado autossuficiente `PokeIdleMulti/Demo3.cs`, compilado em `PokeIdle-Demo3.exe` (single-file `.exe` com 8 recursos embutidos via `csc.exe /resource:`: `ao2.js`, `historico.js`, `pvp.js`, `rmt-manifest.json`, `rmt-core.js`, `rmt-hook.js`, `rmt-engine.js` e `rmt-ui.js`), acompanhado do atalho dedicado `PokeIdle Demo 3.lnk` na Área de Trabalho.
  2. Montar `comparador-hunt.js` (UTF-8 sem BOM) a partir da base verificada `comparador-hunt.js.pre-ao2.bak` (SHA-256 `316A8505EBE8C9B5A06FF59BF8C7D5F256297DD3A366FB9EF3F0E00CEA448FA8`) concatenada com `ao2.js` + `historico.js` + `pvp.js`, validando hashes conhecidos (`hashDemo3`, `anterior`, `demo2Hash`, `prePvpHash`, `baseAo2Hash`), mantendo backup `.pre-demo2.bak` e escrita atômica via arquivo temporário + `File.Replace`.
  3. Extrair atomicamente os 5 arquivos da extensão `PokeIdle RMT Auto` em `%LOCALAPPDATA%\PokeIdleMulti\extensions\PokeIdleRmtAuto\`, calcular o `extId` Chromium/WebView2 (`SHA256` UTF-16LE da pasta normalizada mapeado para `a–p`) e atualizar/registrar `extensions.json` via `System.Web.Extensions` (`JavaScriptSerializer`, tolerando BOM/arquivo vazio, criando `.pre-rmt.bak` uma única vez, evitando duplicatas e escrevendo atomicamente).
  4. Suportar modos CLI (`/verificar`, `/instalar`, `/restaurar` preservando `localStorage` do usuário) e modo interativo (`MessageBox` com instrução `"clique em PvP"` alinhada à pílula compacta `#abrir`, e busca do `PokeIdleDeck-v2026.11.20.exe` com fallback `PokeIdleDeck-*.exe` em `Downloads` ou pasta base).
  5. **Não sobrescrever** `PokeIdle-Demo2.exe`, `PokeIdle Demo 2.lnk`, `PokeIdle-RMT.exe` nem `PokeIdle RMT Auto.lnk`.
  6. Padronizar convenções de runtime/UI consolidadas na Demo 3: camadas `z-index` sem clipping em `#abrir`/`section`, respeito estrito a `document.hidden` / `visibilitychange` em abas de segundo plano, remount seguro (`hostAtual`) e exibição de nível efetivo no Showdown (`nivelEfetivoDe`) em `pvp.js`, exportação protegida `window.deckHistorico.exportar()`, `keyup` com `stopPropagation`, `Proxy` de WebSocket preservando `instanceof`/subclasses e reconciliação de `anuncioId` (string/number) + revalidação de retenção + loop estritamente parado quando `ativo=false` no RMT Auto.
- **Consequências / Trade-offs:** Um único executável portátil atualiza e verifica de forma atômica toda a pilha (AO2 + Histórico + PvP v2 + RMT Auto) sem quebrar o fallback da Demo 2. Qualquer alteração em um dos 8 arquivos exige recompilar `PokeIdle-Demo3.exe` com todos os `/resource:` atualizados.

---

## ADR-007 — RMT Zero-Clique via `Extensao_20261116215535`, Ponte Read-Only de Mercado, PvP Upgrades/Pontos e Monitor FPS
- **Data:** 2026-12-24
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** No teste ao vivo da Demo 3, `PokeIdle RMT Auto` não ficou disponível no Deck. A engenharia reversa do `PokeIdleMulti.dll` (`PokeIdleDeck-v2026.11.20.exe`) e a auditoria de `WV2Profile_conta1..4/Secure Preferences` comprovaram que o Deck nunca carrega nem instala extensões a partir de `extensions.json` (apenas cache de metadados; a lista real vem de `CoreWebView2Profile.GetBrowserExtensionsAsync()` / `Secure Preferences` com HMAC, e `ExtensionStore::CleanupAsync` apaga pastas órfãs). Em paralelo, o usuário solicitou: (1) estimativa de pontos ganhos em X confrontos no PvP, (2) sugestões personalizáveis de upgrades no RMT respeitando estritamente o saldo disponível, e (3) benchmark antes-vs-depois + medidor de FPS ao vivo.
- **Decisão:**
  1. **Entrega zero-clique do RMT Auto em todas as contas (`PokeIdleMulti/Demo3.cs`):** instalar os 4 scripts (`core.js`, `hook.js`, `engine.js`, `ui.js`) atomicamente em `Extensao_20261116215535\rmt\` (extensão já instalada e ativa no WebView2 nas 4 contas com `scriptable_host: ["https://pokeidle.io/*"]`) e registrar no `Extensao_20261116215535\manifest.json` (com backup one-time `manifest.json.pre-demo3.bak`) um segundo bloco `content_scripts` com `run_at: "document_start"` e `world: "MAIN"` (essencial para `hook.js` interceptar o `WebSocket` inicial antes do `load`). Remover a entrada órfã `llkflnffomnnikcakpljeokliangcbld` / `PokeIdleRmtAuto` de `extensions.json` para blindar contra `CleanupAsync`, preservando `extensions/rmt-auto/` no repositório para instalação manual standalone opcional. Incluir `Demo3PrevHash` (`038E7F73...`) em `hashConhecido` para upgrade direto.
  2. **Ponte somente-leitura do Mercado (`globalThis.__pokeidleRmtAuto`):** expor `obterSaldo()` (`{ gold, orb, orbs, userId, nick, conectado }`) e `buscarMercado(opcoes)` em `extensions/rmt-auto/src/hook.js` + `construirPedidoConsultaMercado()` em `core.js`, operando exclusivamente com `market.listar` (nunca `market.comprar`), fila serializada de consultas, cache de vitrine (`cacheVitrine`), timeout com limpeza e cooldown compartilhado bidirecional de `5.000ms` com `engine.js`.
  3. **Estimativa de Pontos PvP & Upgrades RMT (`PokeIdleMulti/pvp.js`):**
     - Exportar `estimarGanhoPontos(atualEval, novoEval, qtdTimes, opts)` (curva logística calibrada sobre Δ Nota Tática com escala padrão `+25/-18` e clamping `qtdTimes ∈ [1, 200]`) + input `Confrontos (X)` no painel PvP.
     - Exportar `normalizarAnuncioRmtParaPeca()` e `encontrarUpgradesRmt(timeBase, anuncios, opcoes)` com aba compacta `Upgrades RMT` (ADR-005, somente-leitura, zero novos timers): filtro personalizável por moeda (`Ouro`/`Gemas`/`Ambos`), teto opcional, papel, passiva, tipo, nível mínimo, `Shiny`, `Lendário`, `BST ≤ 500` e ordenação (`ganho` vs `custo_beneficio`). Imposição estrita de orçamento (`preco <= Math.min(saldo, teto)` por moeda, bloqueio de saldo zero e exclusão de anúncios próprios `vendedorId === meuId`), simulando trocas reais via `avaliarTime()` e respeitando espécies únicas no modo `ginasio`.
  4. **Benchmark & Monitor FPS ao Vivo (`PokeIdleMulti/fps.js` + `scripts/bench-perf.js`):** adicionar IIFE leve (`window.deckFps`, pílula em `bottom:72%`, único `rAF` pausado em `document.hidden`, `Float64Array(3600)` zero-GC, update DOM ≤ 1 Hz, histórico comparativo em `localStorage`) concatenada em `comparador-hunt.js` (`ao2.js + historico.js + pvp.js + fps.js`, 8 recursos embutidos no `Demo3.cs`) e benchmark A/B reproduzível vs `d7085dc` (`scripts/bench-perf.js`).
- **Consequências / Trade-offs:** RMT Auto passa a carregar automaticamente em todas as contas sem intervenção manual em `🧩 Extensões`, mantendo `document_start` + `MAIN` e compatibilidade com `/verificar` e `/restaurar`. Qualquer atualização em `ao2.js`, `historico.js`, `pvp.js`, `fps.js` ou `extensions/rmt-auto/src/{core,hook,engine,ui}.js` exige recompilar `PokeIdle-Demo3.exe` com os 8 recursos embutidos e rodar `/instalar` + `/verificar`.

---

## ADR-008 — Resiliência do RMT Auto no Modo Ultra Economia e Contador de Capturas até o Shiny (`shiny.js`)
- **Data:** 2026-12-24
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** O usuário relatou preocupação sobre o `PokeIdle RMT Auto` parar de varrer/comprar com o **Modo Ultra Economia** (`⚡ ULTRA`) ativado no Deck, e solicitou um contador leve de Pokémon capturados até sair um Shiny (compatível com múltiplas contas e com o padrão ADR-005).
- **Decisão:**
  1. **Diagnóstico e resiliência ao Modo Ultra Economia (`extensions/rmt-auto/src/{hook,engine,ui}.js`, `scripts/inspect-ultra-eco.py`):**
     - A inspeção de `PokeIdleMulti.dll` (`PokeIdleDeck-v2026.11.20.exe`) comprovou que o Deck não chama `TrySuspendAsync` nem desativa extensões e inicia o WebView2 com `--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --autoplay-policy=no-user-gesture-required --process-per-site`. O botão `⚡ ULTRA` ativa o modo nativo do jogo (`#cfg-ultra` / `localStorage['cfg-ultra'] = '1'` / `html.modo-ultra`), enquanto o submenu injeta `FrameLimitScript` (`rAF` -> 15 FPS), `SpriteLimitScript` (`setInterval` de `220ms` -> `660ms`) e `prefers-reduced-motion: reduce`.
     - No `pokeidle.io`, `html.modo-ultra` oculta o HUD normal via `html.modo-ultra body > :not(#ultra, ...) { display: none !important; }`, exibe `#ultra` (`z-index: 40`), envia `{ t: 'cliente.economia', ativo: true }` (suprimindo frames `campo`) e pula `pintarEstado()`, mantendo o WebSocket ativo para `estado`, `batalha`, `captcha.*`, `erro` e `market`.
     - `hook.js` passa a capturar os timers nativos em `document_start`, emitir heartbeat `'tick'` throttled (500ms) em frames WebSocket (custo zero sem ouvintes), prover `aguardarMs()` resiliente e `modoUltraAtivo()`.
     - `engine.js` usa os timers nativos capturados, assina `'tick'` WS apenas quando `config.ativo === true`, dispara retenções vencidas (`verificarRetencaoVencida` / `dispararRetencao`) via WS com trava estrita contra compra duplicada mesmo se `setTimeout` congelar, e conta com fallback sob demanda de Blob Web Worker (ativado apenas se o timer travar >3500ms e encerrado/revogado em `pararLoop()`).
     - `ui.js` protege `:host` em `document.documentElement` acima de `#ultra` (`z-index: 40`) com `display:block!important` e exibe badge compacto `#ultra-badge` (`⚡ ULTRA` / `⚡ ULTRA · WS` / `⚡ ULTRA · BG`) apenas quando o painel está aberto.
  2. **Contador de Capturas até o Shiny (`PokeIdleMulti/shiny.js`):**
     - IIFE autossuficiente `'use strict'` (`window.deckShiny`), montada em `document.documentElement` (imune a `html.modo-ultra`), seguindo ADR-005 (Dark Tático Compacto) com pílula dedicada em `bottom: 86%` (`✦ N`), sem colisão com `PvP` (`12%`), `AO2` (`32%`), `RMT` (`52%`) e `FPS` (`72%`).
     - Zero timers ociosos (apenas retry auto-cancelável de conexão com teto de 30s); monitora passivamente `__pokeidleHunt` (`estado`, `campo.init`, `batalha`) e `__pokeidleRmtAuto.hook` (`marketComprado`).
     - Faz seed inicial da coleção (0 falsos positivos no carregamento), deduplica por `id` entre `batalha` e `estado` (evoluções com mesmo `id` não duplicam), suprime compras RMT (por `pokemonId`, `origem: 'market'` e janela de 8s sem afetar compras de item), persiste por conta em `localStorage` com histórico dos últimos 50 Shinies, estatísticas da seca/média/recordes, ajuste manual e exportação JSON.
  3. **Integração no Launcher Demo 3 (`PokeIdleMulti/Demo3.cs` + `scripts/build-demo3.sh`):**
     - Registrar `Demo3FpsHash` (`536C7A453471F8D5ABF00DE6512A400E6BAC91DEE6547605E7B0947CB43A9D6E`) em `hashConhecido` para upgrade direto a partir da build anterior com `fps.js`.
     - Concatenar `shiny.js` após `fps.js` em `comparador-hunt.js` e adicionar `'/resource:PokeIdleMulti\shiny.js,shiny.js'` no `csc.exe` (total de **9 recursos embutidos**).
- **Consequências / Trade-offs:** RMT Auto segue varrendo, disparando retenções e comprando mesmo sob Modo Ultra Economia ou aba oculta, e o Contador Shiny acompanha capturas selvagens com custo praticamente nulo. O build `PokeIdle-Demo3.exe` passa a embutir 9 recursos (`ao2`, `historico`, `pvp`, `fps`, `shiny`, `rmt-{core,hook,engine,ui}`).

---

## ADR-009 — Auto-Listagem (Venda Automática) de Pokémon Simultânea à Auto-Compra no RMT Auto
- **Data:** 2026-12-24
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** O usuário solicitou uma nova função na automação do RMT para listar automaticamente Pokémon da própria conta (ex.: "listar todos de nível 100", faixa de nível, espécie, potência, etc.) funcionando **simultaneamente** com a Auto-Compra (incluindo sob Modo Ultra Economia `⚡ ULTRA`).
- **Decisão:**
  1. **Protocolo real validado no cliente oficial (`pokeidle.io/app.js` + `shared/*.mjs`):**
     - Criação de anúncio via WebSocket: `{ t: 'market.criar', tipo: 'pokemon', pokemonId, casaId: null, bicicletaId: null, qtd: 1, preco, moeda, dias, dm: true }` e consulta de anúncios próprios via `t: 'market.meus'` (resposta `aba: 'meus'`).
     - Regras reais do servidor respeitadas no cliente: Shiny só pode ser listado em `orb` (`pokemonSoEmGemas`), preço mínimo `>= 2` em ambas moedas (`PRECO_MIN_GOLD`/`PRECO_MIN_ORB`), taxa diária de listagem (`welcome.mercado.taxaDiaria`, padrão `100.000` ouro/dia para Pokémon) respeitando `goldFloor`, mínimo `pokemonMin` (`level: 50` e `nota: 3.5` calculada localmente via fórmula oficial de `shared/nota-pokemon.mjs` + `shared/refino-stats.mjs` com bases carregadas sob demanda de `/assets/creatures*.json`, bloqueando comuns abaixo de 3,5 antes do envio; Shiny, P5 e Lendário mantêm a isenção oficial do servidor), campo opcional `notaMin` nas regras de venda, **Coleção sempre incluída** (no `pokeidle.io`, `automation.pokemonTravado` representa a **Coleção** onde os 3,5+ entram automaticamente; por isso `colecaoIds` é separado de `favoritosIds`/`vitrineIds` e o filtro `local` padrão `'todos'` olha **Coleção + Depot**, com opção de filtrar `'colecao'` ou `'depot'`), e bloqueio obrigatório de ativo (`activeId`), `starter`, XP Share (`heldItemId === 70050`), com `skin`, em slot de time (`slot != null`), em postos de casas (`casa.lista[].postos`), em formação PvP (`t: 'pvp'`), vitrine (`vitrine`) e coroa/medalha (`pkCoroa`/`pkMedalha`).
     - `market.criar` é escrita independente de `ESPERA_ATUALIZAR_MERCADO_MS` (`5.000ms`), portanto **não** consome nem atrasa o cooldown das leituras `market.listar`/`market.item`/`market.itens` nem da ponte read-only `buscarMercado()`.
  2. **Arquitetura simultânea (`extensions/rmt-auto/src/{core,hook,engine,ui}.js`):**
     - `core.js`: estende `normalizarConfig` com 100% de retrocompatibilidade (`vendaAtiva: false` por segurança, `intervaloVendaMs`, proteções globais `protegerTime`, `protegerPvp`, `protegerFavoritos`, `protegerShiny`, `protegerLendario` todas `true` por padrão, e `regrasVenda: []`); ordena cópias mais fracas primeiro para preservar os melhores com `manterCopias`/`maxListagens`.
     - `hook.js`: mescla deltas reais de `pokemons` (`cheio`/`pokemons`/`pkMud`/`pkParcial`/`pkFora`), rastreia proteções da conta (`activeId`, time, casas, PvP, travados, vitrine, coroa), `meusAnuncios` e `mercadoConfig`, liberando `'market.criar'` e `'market.meus'` fora de `TIPOS_CONSULTA_MERCADO` (mantendo `obterSaldo()` e `buscarMercado()` estritamente read-only).
     - `engine.js`: loop único compartilhado (`config.ativo || config.vendaAtiva`) com timers nativos, heartbeat WS `'tick'` e fallback Blob Worker (Modo Ultra Economia), pausa automática em `gates` (`captcha`/`2fa`/`kyc`), deduplicação por `pokemonId`, reconciliação entre `aba: 'criado'` e `marketCriado`, backoff de 60s em `marketLimitePokemon` (liberado em `marketVendido`/`marketCancelado`/`meus`) e bloqueio de retentativa em erros permanentes (`notaMinima`).
     - `ui.js`: abas `Comprar` | `Listar` (ADR-005 Dark Tático Compacto), toggles independentes `Comprar` e `Listar` rodando juntos, indicador compacto na pílula (`RMT · C`, `RMT · V`, `RMT · C+V`), atalho de **Nível exato** + chips rápidos (`Nv 100`, `Nv 150`, `≥ 50`, `Qualquer`), estimativa de taxa diária e **prévia ao vivo** da quantidade de Pokémon da box que casam com o filtro antes de salvar.
- **Consequências / Trade-offs:** Auto-Compra e Auto-Listagem operam em paralelo com segurança (desligadas por padrão e com travas rígidas contra venda acidental de peças importantes) sem degradar leveza multi-conta nem a ponte PvP read-only.

---

## ADR-010 — Precificador Modular de Mercado (`pricer.js` + Aba `Precificar` no RMT Auto)
- **Data:** 2026-12-25
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** O usuário precisava estimar o preço justo de qualquer Pokémon (da própria box ou digitado manualmente) usando dados reais do Mercado da Comunidade (`pokeidle.io`), comparando Pokémon da mesma espécie por múltiplos atributos (`qualidade`, `potencia`, `ivs`, `xp`/nível) e exibindo médias segmentadas por grau de similaridade tanto em **Gemas (`orb`)** quanto em **Ouro (`gold`)**, sem adicionar novas pílulas flutuantes nem degradar o desempenho multi-conta (ADR-005).
- **Decisão:**
  1. **Coleta de dados ao vivo & cache passivo (`extensions/rmt-auto/src/pricer.js`):**
     - Módulo autossuficiente (`globalThis.__pokeidleRmtAuto.pricer` / CommonJS para testes) que reutiliza exclusivamente a ponte read-only `buscarMercado` (`market.listar` em `gold` + `orb`, nunca `market.comprar`/`market.criar`), respeitando o cooldown compartilhado de `5.000ms` com `engine.js`.
     - Captura passivamente anúncios recebidos em `hook.on('market')` em um cache indexado por espécie com limite estrito (`CACHE_MAX_ANUNCIOS = 1500`, `CACHE_MAX_CONSULTAS = 128`, TTL `180.000ms` com eviction LRU/TTL), mantendo deduplicação de consultas *in-flight* (chamadas concorrentes coalescem em 1 consulta WS por moeda) e degradação graciosa (se uma moeda falhar/expirar ou o socket estiver desconectado, precifica com os dados disponíveis/cache quente e registra os erros sem abortar).
  2. **Fórmula de similaridade multi-atributo (mesma espécie + isolamento de variante):**
     - Normaliza espécie (`speciesId` / nome sem acento/zeros à esquerda) e isola variantes (`shiny`, `mega`, `lendario`, `outland`) por padrão (`respeitarVariante: true`), filtrando itens, anúncios encerrados, preços inválidos (`<= 0`) e anúncios do próprio jogador (`meuId`).
     - Combina 4 dimensões ponderadas (`PESOS_PADRAO`): **`qualidade`** (`0.28`, faixa `0.8–1.8`), **`potencia`** (`0.26`, P1..P5 usando a curva oficial `BONUS_POTENCIA = [0, 0.05, 0.1, 0.25, 1]`), **`ivs`** (`0.26`, distribuição por stat `hp/atk/def/spAtk/spDef/speed` + soma total `6..192`) e **`xp`/nível** (`0.20`, via `xpEfetivo` diferenciando XP intra-nível e entre níveis), com penalidade controlada para atributos ausentes (`FATOR_FALTANTE_PADRAO = 0.95`).
  3. **3 faixas cumulativas × 2 moedas (6 médias de mercado + proteção contra outliers):**
     - Calcula 3 faixas cumulativas independentes para **Gemas (`orb`)** e **Ouro (`gold`)**: **`faixa85`** (`≥ 85%`, Idêntico / ≥85%), **`faixa50`** (`≥ 50%`, Até 50% parecido) e **`faixa20`** (`≥ 20%`, Até 20% parecido), excluindo anúncios `< 20%`.
     - Proteção contra preços trolls via filtro IQR/mediana (incluindo caso `IQR === 0`, rejeitando extremos absurdos sem descartar preços legítimos idênticos, e nunca esvaziando a amostra), retornando média ponderada por similaridade, média simples, mediana, min/máx, contagem de comparáveis e nível de confiança.
  4. **Integração coesa na UI (`extensions/rmt-auto/src/ui.js`, ADR-005):**
     - Integrado ao painel `RMT · Auto` em layout de 2 colunas (`.rmt-shell` com fallback 1 coluna em `@media (max-width:480px)`) com **menu lateral esquerdo vertical** (`#menu-lateral-rmt`: `Comprar`, `Listar`, e ação executável **`Precificador`** `#tab-precificar`), além de **pílula flutuante executável dedicada na borda esquerda** (`#abrir-precificador` em `left:8px; bottom:52%; z-index:2147483500`, idêntica às demais pílulas Dark Tático) e helper exportado `ns.abrirPrecificador`.
     - Clicar em **`Precificador`** (na pílula esquerda ou no menu lateral) abre diretamente a visão do Precificador, oculta ambas as pílulas enquanto o painel está aberto, pré-carrega automaticamente o Pokémon ativo (`hook.activeId()`) ou primeiro da Box se `#p-nome` estiver vazio e **executa `executarPrecificacao(false)` automaticamente** (reexecutando ao clicar novamente).
     - Mantém 100% de conformidade com ADR-005 (`contain:layout style paint`, `DocumentFragment`, `rAF`, zero timers ociosos com painel fechado, zero `backdrop-filter`), exibindo os 6 cards (`3 Gemas + 3 Ouro`), lista de comparáveis e handoff de **1 clique para `Listar`** (aplicando a trava de Shiny apenas em `orb`).
  5. **Empacotamento & Validação (`manifest.json`, `PokeIdleMulti/Demo3.cs`, `scripts/build-demo3.sh`, `tests/pricer.test.js`):**
     - Ordem de carga travada em lockstep: `core.js` -> `hook.js` -> `engine.js` -> `pricer.js` -> `ui.js`, elevando o `PokeIdle-Demo3.exe` para **10 recursos embutidos** (`ao2`, `historico`, `pvp`, `fps`, `shiny`, `rmt-{core,hook,engine,pricer,ui}`).
     - Cobertura completa em `tests/pricer.test.js` (**24 testes**: matemática, normalização, variantes, faixas, IQR, cache/TTL, in-flight dedup, benchmark 5.000 anúncios < 80ms, E2E VM, lockstep de empacotamento e fluxo executável da sidebar esquerda + pílula `#abrir-precificador`).
- **Consequências / Trade-offs:** O usuário ganha precificação instantânea baseada em mercado real diretamente dentro do `RMT · Auto` sem custo ocioso em múltiplas contas. Por elevar para 10 recursos embutidos em `Demo3.cs` / `build-demo3.sh`, é obrigatório recompilar `PokeIdle-Demo3.exe` no Windows/WSL (`bash scripts/build-demo3.sh`) para que a aba `Precificar` entre em produção no Deck.

---

## ADR-011 — Estimativa de Capturas até o Shiny (`shiny.js`) e Varredura Completa de Áreas/Páginas do RMT no PvP (`pvp.js`)
- **Data:** 2026-12-25
- **Autor:** Antigravity + Usuário
- **Status:** Aceita
- **Contexto:** Após a entrega do Contador Shiny (ADR-008), do Painel de Upgrades RMT no PvP (ADR-007) e do Precificador Modular (ADR-010), surgiram duas lacunas operacionais: (1) o contador de capturas até o Shiny exibia apenas a seca atual sem estimar quantas capturas ainda faltavam (nem progresso/probabilidade/ETA); e (2) a busca de `Upgrades RMT` em `PokeIdleMulti/pvp.js` consultava apenas a 1ª página padrão de `market.listar`, deixando de fora páginas seguintes e fatias específicas do mercado (`P5`, `Mega`, `Lendários`, `Shinies`, `Mais fortes`), além de não oferecer integração direta de 1 clique com o Precificador.
- **Decisão:**
  1. **Estimativa de Capturas até o Shiny (`PokeIdleMulti/shiny.js`, `tests/shiny.test.js`):**
     - Exportar `estimarCapturasAteShiny(estado, opcoes)` e `definirTaxaBaseShiny(estado, novaTaxa)` (em `window.deckShiny` e no módulo CommonJS de testes), usando `taxa_base` configurável (padrão `1/1000`, persistida por conta em `localStorage`).
     - Seleção automática de origem (`modo: 'auto'`): `taxa_base` quando não há Shinies registrados, modo **`hibrido`** Bayesiano (`pesoHist = totalShinies / (totalShinies + 2)`) para **1–2 Shinies**, e modo **`historico`** para **≥ 3 Shinies**.
     - Calcular e exibir `faltamEstimadas`, `acimaDaMedia`, `progressoPct`, `probAcumuladaPct` (`1 - (1 - p)^n`), `faltamP50`, `faltamP90`, `capturasPorHora` e `etaSeg` (a partir de `≥ 3` capturas e `≥ 30s` na seca atual).
     - UI estática aderente à ADR-005 (barra de progresso linear sem animações contínuas nem timers ociosos; proteção `:host` em `document.documentElement` acima de `#ultra` no Modo Ultra Economia).
  2. **Varredura Completa de Áreas/Páginas do RMT + Handoff 1-Clique para o Precificador (`PokeIdleMulti/pvp.js`, `tests/pvp.test.js`, `tests/deck.test.js`):**
     - Implementar e exportar `varrerMercadoRmt(buscarMercado, opcoes)` suportando escopo `completo` (paginação completa até `total` do servidor) ou `rapido`, além de cobertura multi-área opcional (`soP5` / `Potência 5`, `soMega` / `Mega`, `soLendario` / `Lendários`, `soShiny` / `Shinies` em gemas `orb`, e ordenação `fortes` / `Mais fortes`).
     - Deduplicar anúncios entre páginas e áreas via chave canônica `moeda:id` (com fallback composto seguro), emitir resultados incrementais por página (`onPagina`) sem travar a UI, respeitar o cooldown compartilhado de `5.000ms` e disponibilizar botão **`Parar`** (`deveCancelar`) para cancelamento limpo em andamento.
     - Como todas as páginas são obtidas via `buscarMercado` (`market.listar` somente-leitura), cada resposta alimenta passivamente o cache de `extensions/rmt-auto/src/pricer.js` via `hook.on('market')` sem consultas extras.
     - Adicionar botão de 1 clique **`Precificar`** em cada card de upgrade em `pvp.js`, invocando `globalThis.__pokeidleRmtAuto.abrirPrecificador(u.alvoPrecificador, { executar: true })` com recolhimento automático do painel PvP (e aviso amigável caso a UI do RMT Auto não esteja carregada).
- **Consequências / Trade-offs:** O jogador acompanha o progresso estimado da seca Shiny com rigor estatístico sem custo de CPU/RAM e analisa o mercado RMT inteiro (todas as páginas e áreas estratégicas) diretamente do PvP, precificando candidatos em 1 clique. Ao atualizar `PokeIdleMulti/shiny.js` e `PokeIdleMulti/pvp.js` em uma instalação prévia do Demo 3 (Sessão #009), recomenda-se rodar `./PokeIdle-Demo3.exe /restaurar` antes de `bash scripts/build-demo3.sh` para restaurar a base verificada `.pre-ao2.bak` e reinstalar todos os 10 recursos limpos.

---

## ADR-012 — Destino oficial no GitHub
- **Data:** 2026-12-26
- **Autor:** Usuário + ChatGPT
- **Status:** Aceita
- **Decisão:** O usuário confirmou `git@github.com:tauanrfarias/Poke_idle.git` como origin para ambas as IAs. Nome corrigido na ADR-002. Manter o histórico das sessões anteriores.

---

## ADR-013 — Previsão por espécie e preços na ficha
- **Data:** 2026-12-26
- **Autor:** ChatGPT + Usuário
- **Status:** Aceita
- A previsão usa a taxa base configurada e capturas independentes. Por conta, persistir alvo, ritmo manual opcional e até sete blocos de 24 h de contagens por nome e ID da espécie. Incluir pausas. Exigir 3 capturas do alvo e 1 h de observação no modo automático. Não descontar a seca anterior.
- Observar a abertura e substituição do conteúdo de #ficha, associar o ID à coleção ou ler atributos públicos e reutilizar o precificador somente para consulta. Exibir a faixa mais próxima com dados por moeda (85%, 50%, 20%), respeitando a restrição de Shiny em gemas.

---

## ADR-014 — Chance de Shiny por sessão e projeção futura
- **Data:** 2026-12-26
- **Autor:** ChatGPT + Usuário
- **Status:** Aceita. Atualiza a estimativa das ADR-011 e ADR-013.
- Ler chanceShiny do welcome da própria conta. Considerar o dobro até loja.boosts.shiny pelo relógio do servidor, exceto quando pausado. Não persistir a taxa do servidor. No estado v2, ignorar o antigo valor padrão 1000 ao migrar. A taxa manual só vale na ausência da taxa de sessão. Sem ambas, não estimar.
- Usar capturas bem-sucedidas da espécie por dia, sem multiplicar pela chance de captura da bola novamente. Projetar tentativas independentes futuras com probabilidade por período (isca e base), sem descontar a seca. A barra exibe probabilidade para 24 h. Não modelar compensações especiais. A consulta a shinyLooks é limitada a IDs comuns de 1 a 1025. Informar quando a forma não puder ser confirmada.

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
