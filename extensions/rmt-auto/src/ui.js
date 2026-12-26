(() => {
  'use strict';

  if (typeof document === 'undefined' || window !== top || location.hostname !== 'pokeidle.io') return;

  const ns = globalThis.__pokeidleRmtAuto;
  if (!ns?.core || !ns?.engine || ns.uiMontada) return;
  ns.uiMontada = true;

  const { core, engine } = ns;
  const fmt = (n) => Math.floor(Number(n) || 0).toLocaleString('pt-BR');
  const hora = (ts) => new Date(ts).toLocaleTimeString('pt-BR', { hour12: false });

  function montar() {
    if (document.getElementById('deck-rmt-auto')) return;
    const host = document.createElement('div');
    host.id = 'deck-rmt-auto';
    document.documentElement.append(host);

    const ui = host.attachShadow({ mode: 'open' });
    ui.innerHTML = `<style>
      :host{display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;--bg:#0c121b;--bg2:#121b28;--bg3:#182436;--bd:#243347;--bd2:#344a66;--tx:#e6eef8;--tx2:#8fa4be;--ac:#5eead4;--acbg:#112e2e;--actx:#072623;--ok:#4ade80;--warn:#fbbf24;--err:#f87171;--sell:#c084fc}
      *{box-sizing:border-box}[hidden]{display:none!important}
      button,input,select{font:600 12px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg2);color:var(--tx);border:1px solid var(--bd);border-radius:6px;padding:6px 8px}
      input[type=text],input[type=number]{font-weight:400;background:#090f18;width:100%;min-width:0}
      select{width:100%;min-width:0}
      button,select{cursor:pointer}
      button:hover,select:hover{background:var(--bg3);border-color:var(--bd2)}
      button:disabled{opacity:.45;cursor:default}
      #abrir{position:fixed;right:8px;bottom:52%;z-index:2147483500;display:inline-flex;align-items:center;gap:6px;background:var(--bg);color:var(--tx);border:1px solid #2b4a4b;border-radius:999px;padding:7px 12px;box-shadow:0 3px 10px #0008;contain:layout style paint}
      #abrir:hover{background:var(--bg2);border-color:var(--ac)}
      #abrir-precificador{position:fixed;left:8px;bottom:52%;z-index:2147483500;display:inline-flex;align-items:center;gap:6px;background:var(--bg);color:var(--tx);border:1px solid #2b4a4b;border-radius:999px;padding:7px 12px;box-shadow:0 3px 10px #0008;contain:layout style paint}
      #abrir-precificador:hover{background:var(--bg2);border-color:var(--ac)}
      .dot{width:7px;height:7px;border-radius:50%;background:#5c728f;flex:none;display:inline-block}
      .dot.on{background:var(--ok)}
      .dot.warn{background:var(--warn)}
      section{position:fixed;right:8px;top:5vh;z-index:2147483645;color:var(--tx);background:var(--bg);border:1px solid var(--bd2);border-radius:10px;box-shadow:0 4px 14px #0008;padding:11px;width:min(540px,calc(100vw - 16px));max-height:88vh;overflow:auto;text-align:left;font:12px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;contain:layout style paint;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
      header{display:flex;align-items:center;justify-content:space-between;gap:6px;padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid var(--bd)}
      header strong{font-size:13px;display:flex;align-items:center;gap:6px;white-space:nowrap}
      #fechar{padding:3px 7px;line-height:1;font-size:14px;color:var(--tx2);background:transparent;border-color:transparent}
      #fechar:hover{color:var(--tx);background:var(--bg2);border-color:var(--bd)}
      .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
      .grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}
      .grid4{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:6px}
      .rmt-shell{display:grid;grid-template-columns:118px minmax(0,1fr);gap:9px;align-items:start}
      .rmt-sidebar{background:var(--bg2);border:1px solid var(--bd);border-radius:7px;padding:6px;display:flex;flex-direction:column;gap:5px;position:sticky;top:0}
      .rmt-sidebar-hdr{font-size:10px;font-weight:700;color:var(--tx2);text-transform:uppercase;letter-spacing:.05em;padding:2px 4px;border-bottom:1px solid var(--bd)}
      .rmt-nav{display:flex;flex-direction:column;gap:5px}
      .rmt-main{min-width:0}
      .tab{display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%;background:#090f18;color:var(--tx2);border:1px solid var(--bd);padding:6px 7px;border-radius:6px;font-weight:700;font-size:11.5px;text-align:left}
      .tab.ativa{background:var(--acbg);color:var(--ac);border-color:#2b4a4b}
      .tab-badge{font-size:10px;font-weight:700;padding:1px 5px;border-radius:999px;background:var(--bg2);border:1px solid var(--bd);color:var(--tx2);flex:none}
      .tab.ativa .tab-badge{background:#090f18;border-color:#2b4a4b;color:var(--ac)}
      .tab-exec{border-color:#234045}
      .tab-run{font-size:9.5px;color:var(--ac);flex:none;line-height:1}
      @media (max-width:480px){.rmt-shell{grid-template-columns:1fr}.rmt-sidebar{position:static}.rmt-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}}
      .card{background:var(--bg2);border:1px solid var(--bd);border-radius:7px;padding:8px;margin-bottom:7px}
      .card h4{margin:0 0 6px;font-size:10.5px;color:var(--tx2);text-transform:uppercase;letter-spacing:.04em}
      label{display:flex;flex-direction:column;gap:3px;font-size:10.5px;color:var(--tx2);min-width:0}
      label.chk{flex-direction:row;align-items:center;gap:5px;color:var(--tx);cursor:pointer;font-size:11px}
      label.chk input{margin:0;padding:0;width:13px;height:13px;accent-color:var(--ac)}
      .pill{background:#090f18;border:1px solid var(--bd);border-radius:5px;padding:3px 7px;font-size:11px;color:var(--tx)}
      .pill-ultra{background:var(--acbg);border-color:#2b4a4b;color:var(--ac);font-weight:700}
      .btn-prim{background:var(--ac);color:var(--actx);border:1px solid var(--ac);font-weight:700}
      .btn-prim:hover{background:#7df3df;border-color:#7df3df}
      .btn-on{background:#113322;border-color:#26734d;color:var(--ok);padding:4px 8px;font-size:11px}
      .btn-off{background:#2d151b;border-color:#6b2937;color:var(--err);padding:4px 8px;font-size:11px}
      .btn-mini{padding:3px 6px;font-size:11px}
      .chip{padding:3px 7px;font-size:10.5px;border-radius:999px;background:#090f18;border:1px solid var(--bd);color:var(--tx2)}
      .chip:hover{color:var(--tx);border-color:var(--ac)}
      .preview{background:#090f18;border:1px solid var(--bd);border-radius:6px;padding:6px 8px;margin-bottom:6px;font-size:11px;color:var(--tx)}
      .preview.alerta{border-color:#6b2937;color:var(--warn)}
      .regra{display:flex;flex-direction:column;gap:4px;padding:6px 7px;background:#090f18;border:1px solid var(--bd);border-radius:6px;margin-bottom:5px;content-visibility:auto;contain-intrinsic-size:auto 46px}
      .regra:last-child{margin-bottom:0}
      .regra.off{opacity:.55}
      .regra-top{display:flex;justify-content:space-between;align-items:flex-start;gap:6px}
      .regra-desc{font-weight:600;color:var(--tx);font-size:11.5px}
      .meta{font-size:10.5px;color:var(--tx2)}
      .erro{color:var(--err);font-size:11px;margin:4px 0 0}
      .logs{max-height:124px;overflow:auto;font:11px/1.35 ui-monospace,Consolas,monospace;background:#080d14;border:1px solid var(--bd);border-radius:6px;padding:6px;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
      .log-buy{color:#7dd3fc}.log-sell{color:var(--sell)}.log-ok{color:var(--ok)}.log-warn{color:var(--warn)}.log-info{color:var(--tx2)}
      .vazio{color:var(--tx2);font-size:11px;margin:4px 0}
      .hidden{display:none!important}
      .p-col{display:flex;flex-direction:column;gap:5px;min-width:0}
      .p-col-hdr{display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:700;padding:4px 6px;border-radius:5px;background:#090f18;border:1px solid var(--bd)}
      .p-col-hdr.orb{color:#7dd3fc;border-color:#1e3a5f}
      .p-col-hdr.gold{color:var(--warn);border-color:#4d3b15}
      .p-tier{display:flex;flex-direction:column;gap:3px;padding:6px;background:#090f18;border:1px solid var(--bd);border-radius:6px;min-width:0}
      .p-tier-top{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10px;color:var(--tx2)}
      .p-tier-mid{display:flex;align-items:center;justify-content:space-between;gap:4px}
      .p-val{font-size:12.5px;font-weight:700;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .p-val.vazio{font-size:11px;font-weight:400;color:var(--tx2);margin:0}
      .p-conf{font-size:9.5px;font-weight:700;padding:1px 5px;border-radius:999px;border:1px solid var(--bd);text-transform:uppercase;flex:none}
      .p-conf.alta{color:var(--ok);border-color:#26734d;background:#113322}
      .p-conf.media{color:var(--warn);border-color:#664d16;background:#2b210b}
      .p-conf.baixa{color:#fb923c;border-color:#6b3617;background:#2b170b}
      .p-conf.sem_dados{color:var(--tx2);background:var(--bg2)}
      .p-status{margin-top:6px;font-size:11px;color:var(--tx2)}
      .p-status.ok{color:var(--ok)}.p-status.warn{color:var(--warn)}.p-status.err{color:var(--err)}
      .p-comp-list{max-height:130px;overflow:auto;display:flex;flex-direction:column;gap:4px;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
      .p-comp-item{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;background:#090f18;border:1px solid var(--bd);border-radius:5px;font-size:10.5px;content-visibility:auto;contain-intrinsic-size:auto 26px}
      .p-sim{font-weight:700;padding:1px 5px;border-radius:4px;background:var(--bg2);border:1px solid var(--bd);flex:none}
      .p-sim.s85{color:var(--ok);border-color:#26734d}.p-sim.s50{color:var(--warn);border-color:#664d16}.p-sim.s20{color:var(--tx2)}
      .p-comp-attr{color:var(--tx2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}
      .p-comp-preco{font-weight:700;color:var(--tx);white-space:nowrap;flex:none}
    </style>
    <button id="abrir" title="Automação de compras e listagens do RMT"><span class="dot" id="dot-btn"></span><span id="lbl-btn">RMT</span></button>
    <button id="abrir-precificador" title="Abrir e executar Precificador de Mercado"><span class="dot" id="dot-prec"></span><span>Precificador</span></button>
    <section hidden>
      <header>
        <strong><span class="dot" id="dot-hdr"></span>RMT · Auto</strong>
        <div class="row">
          <button id="toggle-master" class="btn-off" title="Ligar/pausar Auto-Compra">Comprar: OFF</button>
          <button id="toggle-venda" class="btn-off" title="Ligar/pausar Auto-Listagem">Listar: OFF</button>
          <button id="fechar" aria-label="Fechar">×</button>
        </div>
      </header>

      <div class="rmt-shell">
        <aside id="menu-lateral-rmt" class="rmt-sidebar" aria-label="Menu RMT">
          <div class="rmt-sidebar-hdr">Menu</div>
          <nav class="rmt-nav">
            <button type="button" id="tab-comprar" class="tab ativa"><span>Comprar</span><span class="tab-badge" id="tab-n-comprar">0</span></button>
            <button type="button" id="tab-listar" class="tab"><span>Listar</span><span class="tab-badge" id="tab-n-listar">0</span></button>
            <button type="button" id="tab-precificar" class="tab tab-exec" title="Abrir e executar Precificador de Mercado"><span>Precificador</span><span class="tab-run" aria-hidden="true">▶</span></button>
          </nav>
        </aside>

        <div class="rmt-main">
          <div class="card">
            <div class="row" style="justify-content:space-between">
              <span class="pill" id="saldo-gold">Ouro: —</span>
              <span class="pill" id="saldo-orb">Gemas: —</span>
              <span class="pill" id="status-ws">Aguardando…</span>
              <span class="pill pill-ultra hidden" id="ultra-badge" title="Modo Ultra Economia ativo — RMT continua operando via WebSocket">⚡ ULTRA</span>
            </div>
            <div id="gate-box" class="erro hidden"></div>
            <div id="retencao-box" class="meta" style="margin-top:5px"></div>
          </div>

      <div id="painel-comprar">
        <div class="card">
          <h4>Travas de Segurança</h4>
          <div class="grid3">
            <label>Saldo mín. Ouro<input id="cfg-gold-floor" type="number" min="0" step="1000" value="0"></label>
            <label>Saldo mín. Gemas<input id="cfg-orb-floor" type="number" min="0" step="1" value="0"></label>
            <label>Intervalo (seg)<input id="cfg-intervalo" type="number" min="5" step="1" value="7"></label>
          </div>
        </div>

        <div class="card">
          <h4>Nova Regra de Compra</h4>
          <form id="form-regra">
            <div class="grid2" style="margin-bottom:6px">
              <label>Alvo
                <select id="f-tipo">
                  <option value="pokemon">Pokémon</option>
                  <option value="item">Item</option>
                </select>
              </label>
              <label>Moeda
                <select id="f-moeda">
                  <option value="gold">Ouro (Coins)</option>
                  <option value="orb">Gemas (Orbs)</option>
                </select>
              </label>
            </div>
            <div class="grid2" style="margin-bottom:6px">
              <label>Preço máx. unitário<input id="f-preco" type="number" min="1" required placeholder="Ex: 20000"></label>
              <label>Limite compras (0=∞)<input id="f-max" type="number" min="0" value="1"></label>
            </div>

            <div id="bloco-pokemon">
              <div class="grid3" style="margin-bottom:6px">
                <label>Espécie (opcional)<input id="f-busca" type="text" placeholder="Vazio = qualquer"></label>
                <label>Nível mín.<input id="f-nivel" type="number" min="0" value="0"></label>
                <label>Potência mín.<input id="f-pot" type="number" min="0" max="5" value="0"></label>
              </div>
              <div class="row" style="margin-bottom:6px">
                <label class="chk"><input type="checkbox" id="f-shiny">Shiny</label>
                <label class="chk"><input type="checkbox" id="f-lendario">Lendário</label>
                <label class="chk"><input type="checkbox" id="f-p5">P5</label>
                <label class="chk"><input type="checkbox" id="f-mega">Mega</label>
                <label class="chk"><input type="checkbox" id="f-tmaoe">TM AoE</label>
                <label class="chk"><input type="checkbox" id="f-semout">Sem Outland</label>
              </div>
            </div>

            <div id="bloco-item" class="hidden">
              <div class="grid2" style="margin-bottom:6px">
                <label>Item (nome ou #ID)<input id="f-item" type="text" list="rmt-itens-list" placeholder="Ex: Fire Stone"></label>
                <label>Máx. un/compra (0=tudo)<input id="f-qtd-lote" type="number" min="0" value="0"></label>
              </div>
              <datalist id="rmt-itens-list"></datalist>
            </div>

            <button type="submit" class="btn-prim" style="width:100%">Salvar regra</button>
            <p id="form-erro" class="erro hidden"></p>
          </form>
        </div>

        <div class="card">
          <div class="row" style="justify-content:space-between;margin-bottom:4px">
            <h4 style="margin:0">Regras de Compra (<span id="n-regras">0</span>)</h4>
            <span class="meta" id="scan-info"></span>
          </div>
          <div id="lista-regras"></div>
        </div>
      </div>

      <div id="painel-listar" hidden>
        <div class="card">
          <div class="row" style="justify-content:space-between;margin-bottom:6px">
            <h4 style="margin:0">Proteções de Listagem</h4>
            <span class="meta" id="box-info">Box: 0</span>
          </div>
          <div class="row" style="margin-bottom:6px">
            <label class="chk"><input type="checkbox" id="v-prot-time" checked>Time/Casas</label>
            <label class="chk"><input type="checkbox" id="v-prot-pvp" checked>PvP</label>
            <label class="chk"><input type="checkbox" id="v-prot-fav" checked>Vitrine/Coroa</label>
            <label class="chk"><input type="checkbox" id="v-prot-shiny" checked>Shiny</label>
            <label class="chk"><input type="checkbox" id="v-prot-lend" checked>Lendário</label>
          </div>
          <div class="grid2" style="align-items:end">
            <label>Intervalo listagem (seg)<input id="cfg-intervalo-venda" type="number" min="2" step="1" value="3"></label>
            <div class="meta">Olha Coleção + Depot. Comuns exigem Nv≥50 e Nota≥3,5. Ativo, Starter, Skin e XP Share nunca são listados.</div>
          </div>
        </div>

        <div class="card">
          <h4>Nova Regra de Listagem</h4>
          <form id="form-venda">
            <div class="row" style="margin-bottom:6px;justify-content:space-between">
              <div class="row">
                <span class="meta">Atalho nível:</span>
                <button type="button" class="chip" data-nv-preset="100">Nv 100</button>
                <button type="button" class="chip" data-nv-preset="150">Nv 150</button>
                <button type="button" class="chip" data-nv-min="50">≥ 50</button>
                <button type="button" class="chip" data-nv-preset="0">Qualquer</button>
              </div>
              <label style="flex-direction:row;align-items:center;gap:4px">Exato
                <input id="v-nivel-exato" type="number" min="0" placeholder="100" style="width:58px;padding:3px 6px">
              </label>
            </div>

            <div class="grid4" style="margin-bottom:6px">
              <label>Origem
                <select id="v-local">
                  <option value="todos">Coleção + Depot</option>
                  <option value="colecao">Só Coleção</option>
                  <option value="depot">Só Depot</option>
                </select>
              </label>
              <label>Espécie (opcional)<input id="v-busca" type="text" placeholder="Qualquer"></label>
              <label>Nível mín.<input id="v-nivel-min" type="number" min="0" value="0"></label>
              <label>Nível máx.<input id="v-nivel-max" type="number" min="0" value="0"></label>
            </div>

            <div class="grid4" style="margin-bottom:6px">
              <label>Pot. mín.<input id="v-pot-min" type="number" min="0" max="5" value="0"></label>
              <label>Pot. máx.<input id="v-pot-max" type="number" min="0" max="5" value="0"></label>
              <label>Nota mín.<input id="v-nota-min" type="number" min="0" max="10" step="0.1" placeholder="3.5"></label>
              <label>Manter<input id="v-manter" type="number" min="0" value="0"></label>
            </div>

            <div class="grid4" style="margin-bottom:6px">
              <label>Moeda
                <select id="v-moeda">
                  <option value="gold">Ouro</option>
                  <option value="orb">Gemas</option>
                </select>
              </label>
              <label>Preço<input id="v-preco" type="number" min="2" required placeholder="50000"></label>
              <label>Dias<input id="v-dias" type="number" min="1" max="30" value="1"></label>
              <label>Limite (0=∞)<input id="v-max" type="number" min="0" value="0"></label>
            </div>

            <div class="row" style="margin-bottom:6px">
              <label class="chk"><input type="checkbox" id="v-shiny">Só Shiny</label>
              <label class="chk"><input type="checkbox" id="v-lendario">Só Lendário</label>
              <label class="chk"><input type="checkbox" id="v-p5">P5</label>
              <label class="chk"><input type="checkbox" id="v-mega">Mega</label>
              <label class="chk"><input type="checkbox" id="v-tmaoe">TM AoE</label>
              <label class="chk"><input type="checkbox" id="v-tmelem">TM Elem.</label>
              <label class="chk"><input type="checkbox" id="v-semout">Sem Outland</label>
              <label class="chk"><input type="checkbox" id="v-dm" checked>DM</label>
            </div>

            <div id="venda-preview" class="preview">0 Pokémon na box correspondem agora.</div>

            <button type="submit" class="btn-prim" style="width:100%">Salvar regra de listagem</button>
            <p id="form-venda-erro" class="erro hidden"></p>
          </form>
        </div>

        <div class="card">
          <div class="row" style="justify-content:space-between;margin-bottom:4px">
            <h4 style="margin:0">Regras de Listagem (<span id="n-regras-venda">0</span>)</h4>
            <span class="meta" id="venda-info"></span>
          </div>
          <div id="lista-regras-venda"></div>
        </div>
      </div>

      <div id="painel-precificar" hidden>
        <div class="card">
          <div class="row" style="justify-content:space-between;margin-bottom:6px">
            <h4 style="margin:0">Precificador de Mercado</h4>
            <span class="meta" id="p-box-count">Box: 0</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:7px">
            <input id="p-box-filtro" type="text" placeholder="Filtrar Pokémon da sua Box/Coleção…">
            <select id="p-box-select">
              <option value="">— Selecionar da Box ou digitar abaixo —</option>
            </select>
          </div>

          <form id="form-precificar">
            <div class="grid3" style="margin-bottom:6px">
              <label>Nome / Espécie<input id="p-nome" type="text" required placeholder="Ex: Charizard"></label>
              <label>Qualidade<input id="p-qualidade" type="text" inputmode="decimal" placeholder="0.8–1.8"></label>
              <label>Potência
                <select id="p-potencia">
                  <option value="">—</option>
                  <option value="1">P1</option>
                  <option value="2">P2</option>
                  <option value="3">P3</option>
                  <option value="4">P4</option>
                  <option value="5">P5</option>
                </select>
              </label>
            </div>

            <div class="grid3" style="margin-bottom:6px">
              <label>IV Total<input id="p-iv" type="number" min="6" max="192" placeholder="6–192"></label>
              <label>Nível<input id="p-nivel" type="number" min="1" max="300" placeholder="1–300"></label>
              <label>XP<input id="p-xp" type="number" min="0" placeholder="Opcional"></label>
            </div>

            <div id="p-ivs-detalhe" class="meta hidden" style="margin-bottom:5px"></div>

            <div class="row" style="margin-bottom:7px">
              <label class="chk"><input type="checkbox" id="p-shiny">Shiny</label>
              <label class="chk"><input type="checkbox" id="p-lendario">Lendário</label>
              <label class="chk"><input type="checkbox" id="p-mega">Mega</label>
              <label class="chk"><input type="checkbox" id="p-outland">Outland</label>
              <label class="chk" title="Compara apenas anúncios com o mesmo estado Shiny/Mega/Outland/Lendário"><input type="checkbox" id="p-variante" checked>Mesma variante</label>
            </div>

            <div class="row">
              <button type="submit" id="p-btn-buscar" class="btn-prim" style="flex:1">Precificar (Ouro + Gemas)</button>
              <button type="button" id="p-btn-forcar" title="Ignora cache e consulta o mercado ao vivo via WebSocket">Atualizar</button>
            </div>
            <div id="p-status" class="p-status">Informe um Pokémon ou escolha da Box para calcular as 6 médias.</div>
          </form>
        </div>

        <div class="card">
          <h4>Médias de Mercado (Gemas · Ouro)</h4>
          <div class="grid2">
            <div class="p-col">
              <div class="p-col-hdr orb"><span>Gemas (Orbs)</span><span class="meta" id="p-orb-total">0</span></div>
              <div id="p-faixas-orb" class="p-col"></div>
            </div>
            <div class="p-col">
              <div class="p-col-hdr gold"><span>Ouro (Coins)</span><span class="meta" id="p-gold-total">0</span></div>
              <div id="p-faixas-gold" class="p-col"></div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="row" style="justify-content:space-between;margin-bottom:4px">
            <h4 style="margin:0">Comparáveis (<span id="p-n-comp">0</span>)</h4>
            <span class="meta" id="p-comp-info"></span>
          </div>
          <div id="p-comparaveis" class="p-comp-list">
            <div class="vazio">Nenhum comparável carregado ainda.</div>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:0">
        <div class="row" style="justify-content:space-between;margin-bottom:4px">
          <h4 style="margin:0">Atividade Recente</h4>
          <button id="limpar-log" class="btn-mini">Limpar</button>
        </div>
        <div id="logs" class="logs"></div>
      </div>
        </div>
      </div>
    </section>`;

    const $ = (s) => ui.querySelector(s);
    const sec = $('section'), btnAbrir = $('#abrir'), btnAbrirPrec = $('#abrir-precificador'), dotBtn = $('#dot-btn'), dotPrec = $('#dot-prec'), dotHdr = $('#dot-hdr'), lblBtn = $('#lbl-btn');
    let abaAtiva = 'comprar';
    let catalogoAtual = [];
    let catalogoCarregado = 0;
    let timerRetencao = 0;
    let rafBoxFiltro = 0;
    let ultimoEstado = null;
    let boxSigAtual = '';
    let boxBaseSigAtual = '';
    let boxItensOrdenados = [];
    let boxPorId = new Map();
    let alvoBox = { id: null, speciesId: null, ivs: null, xpTotal: null, xpProximo: null, xpPct: null };
    let consultandoPrecificador = false;
    let consultaPrecificadorSeq = 0;
    let ultimoRelatorioPricer = null;
    let pricerInicializado = false;

    const FAIXAS_UI = [
      { key: 'faixa85', label: '≥85% · Idêntico' },
      { key: 'faixa50', label: '≥50% · Similar' },
      { key: 'faixa20', label: '≥20% · Amplo' },
    ];
    const CONF_LABEL = { alta: 'alta', media: 'média', baixa: 'baixa', sem_dados: '—' };

    function lerRascunhoVenda() {
      return {
        local: $('#v-local').value,
        busca: $('#v-busca').value,
        nivelMin: $('#v-nivel-min').value,
        nivelMax: $('#v-nivel-max').value,
        potenciaMin: $('#v-pot-min').value,
        potenciaMax: $('#v-pot-max').value,
        notaMin: $('#v-nota-min').value,
        manterCopias: $('#v-manter').value,
        moeda: $('#v-moeda').value,
        preco: $('#v-preco').value,
        dias: $('#v-dias').value,
        maxListagens: $('#v-max').value,
        soShiny: $('#v-shiny').checked,
        soLendario: $('#v-lendario').checked,
        soP5: $('#v-p5').checked,
        soMega: $('#v-mega').checked,
        soTmAoe: $('#v-tmaoe').checked,
        soTmElemental: $('#v-tmelem').checked,
        semOutland: $('#v-semout').checked,
        dm: $('#v-dm').checked,
      };
    }

    function atualizarPreviewVenda(st = ultimoEstado) {
      if (sec.hidden || document.hidden || abaAtiva !== 'listar') return;
      const box = $('#venda-preview');
      const rascunho = lerRascunhoVenda();
      const prev = engine.previewRegraVenda(rascunho);
      if (prev.motivoInvalido) {
        box.className = 'preview alerta';
        box.textContent = prev.motivoInvalido;
        return;
      }
      box.className = 'preview';
      const dias = Math.max(1, Number(rascunho.dias) || 1);
      const taxaDiaria = Number(st?.mercadoConfig?.taxaDiaria) || 0;
      const taxaTxt = taxaDiaria > 0 ? ` · Taxa: ${fmt(taxaDiaria * dias)} ouro/anúncio` : '';
      const exTxt = prev.exemplos.length ? ` (${prev.exemplos.join(', ')}${prev.total > prev.exemplos.length ? '…' : ''})` : '';
      box.textContent = `${prev.total} Pokémon na sua box correspondem agora${exTxt}${taxaTxt}`;
    }

    function cancelarRafBoxFiltro() {
      if (rafBoxFiltro) {
        cancelAnimationFrame(rafBoxFiltro);
        rafBoxFiltro = 0;
      }
    }

    function agendarFiltroBox() {
      if (rafBoxFiltro || sec.hidden || document.hidden || abaAtiva !== 'precificar') return;
      rafBoxFiltro = requestAnimationFrame(() => {
        rafBoxFiltro = 0;
        atualizarSeletorBox(true);
      });
    }

    function trocarAba(nova) {
      abaAtiva = nova === 'listar' ? 'listar' : nova === 'precificar' ? 'precificar' : 'comprar';
      if (abaAtiva !== 'precificar') cancelarRafBoxFiltro();
      $('#tab-comprar').classList.toggle('ativa', abaAtiva === 'comprar');
      $('#tab-listar').classList.toggle('ativa', abaAtiva === 'listar');
      $('#tab-precificar').classList.toggle('ativa', abaAtiva === 'precificar');
      $('#painel-comprar').hidden = abaAtiva !== 'comprar';
      $('#painel-listar').hidden = abaAtiva !== 'listar';
      $('#painel-precificar').hidden = abaAtiva !== 'precificar';
      if (abaAtiva === 'precificar') {
        if (!pricerInicializado) {
          pricerInicializado = true;
          pintarResultadoPrecificador(ultimoRelatorioPricer);
        }
        atualizarSeletorBox();
      } else if (!sec.hidden && !document.hidden && ultimoEstado) {
        pintar(ultimoEstado);
      } else if (abaAtiva === 'listar') {
        atualizarPreviewVenda();
      }
    }

    function extrairResumoBoxPk(pk) {
      const pricer = ns.pricer;
      if (pricer && typeof pricer.normalizarAlvo === 'function') {
        return pricer.normalizarAlvo(pk);
      }
      const nome = String(pk?.nome || pk?.name || pk?.speciesId || '').trim();
      const qRaw = Number(pk?.qualidade ?? pk?.quality ?? pk?.qual);
      const qualidade = Number.isFinite(qRaw) && qRaw > 0 ? (qRaw > 10 ? qRaw / 100 : qRaw) : null;
      const pRaw = Number(pk?.potencia ?? pk?.pot ?? pk?.power);
      const potencia = Number.isFinite(pRaw) && pRaw > 0 ? Math.round(pRaw) : null;
      const ivRaw = Number(pk?.ivTotal ?? pk?.iv ?? pk?.ivsTotal);
      const ivTotal = Number.isFinite(ivRaw) && ivRaw > 0 ? Math.round(ivRaw) : null;
      const level = Math.max(0, Math.floor(Number(pk?.level ?? pk?.nivel) || 0));
      const xp = Math.max(0, Math.floor(Number(pk?.xp ?? pk?.exp ?? pk?.xpAtual) || 0));
      return {
        id: pk?.id ?? null,
        speciesId: pk?.speciesId ?? null,
        nome,
        nomeNorm: core.normalizarTexto(nome),
        level,
        xp,
        xpTotal: Number(pk?.xpTotal) > 0 ? Math.floor(Number(pk.xpTotal)) : null,
        xpProximo: Number(pk?.xpProximo ?? pk?.xpNext ?? pk?.xpMax) > 0 ? Math.floor(Number(pk.xpProximo ?? pk.xpNext ?? pk.xpMax)) : null,
        xpPct: Number(pk?.xpPct) >= 0 ? Number(pk.xpPct) : null,
        qualidade,
        temQualidade: qualidade != null,
        potencia,
        temPotencia: potencia != null,
        ivTotal,
        ivs: null,
        temIv: ivTotal != null,
        temIvsDetalhados: false,
        shiny: !!pk?.shiny,
        lendario: !!(pk?.lendario || pk?.mitico || core.ehPokemonLendario?.(pk)),
        mega: !!(pk?.mega || core.ehPokemonMega?.(pk)),
        outland: !!(pk?.outland || core.ehPokemonOutland?.(pk)),
      };
    }

    function atualizarSeletorBox(forcar = false) {
      if (sec.hidden || document.hidden || abaAtiva !== 'precificar') return;
      const pks = typeof ns.hook?.pokemons === 'function' ? ns.hook.pokemons() : [];
      const prot = typeof ns.hook?.protecoesConta === 'function' ? ns.hook.protecoesConta() : null;
      const colIds = prot?.colecaoIds;
      const activeId = prot?.activeId != null ? String(prot.activeId) : '';
      const filtro = core.normalizarTexto($('#p-box-filtro').value);

      let somaNv = 0;
      let somaPot = 0;
      let primeiroId = '';
      let ultimoId = '';
      for (let i = 0; i < pks.length; i++) {
        const p = pks[i];
        if (!p) continue;
        if (!primeiroId) primeiroId = String(p.id ?? '');
        ultimoId = String(p.id ?? '');
        somaNv += Number(p.level) || 0;
        somaPot += Number(p.potencia) || 0;
      }
      const baseSig = `${pks.length}|${colIds?.size || 0}|${activeId}|${primeiroId}|${ultimoId}|${somaNv}|${somaPot}`;
      const sig = `${baseSig}|${filtro}`;
      if (!forcar && sig === boxSigAtual) return;
      boxSigAtual = sig;

      if (baseSig !== boxBaseSigAtual) {
        boxBaseSigAtual = baseSig;
        $('#p-box-count').textContent = `Box: ${pks.length}`;
        const todos = [];
        boxPorId = new Map();

        for (let i = 0; i < pks.length; i++) {
          const pk = pks[i];
          if (!pk || pk.id == null) continue;
          const norm = extrairResumoBoxPk(pk);
          const rotuloNome = norm.nome || (norm.speciesId != null ? `#${norm.speciesId}` : '');
          if (!rotuloNome) continue;
          const idStr = String(pk.id);
          const ehEq = (pk.slot != null && Number(pk.slot) >= 0) || (activeId && idStr === activeId);
          const ehCol = !ehEq && !!colIds?.has(idStr);
          const tag = ehEq ? 'Eq' : ehCol ? 'Col' : 'Box';
          const alvoBusca = `${norm.nomeNorm || core.normalizarTexto(rotuloNome)} ${tag.toLowerCase()} p${norm.potencia || ''} nv${norm.level} ${norm.shiny ? 'shiny' : ''}`;
          const partes = [`${norm.shiny ? '★ ' : ''}${rotuloNome}`];
          if (norm.level > 0) partes.push(`Nv ${norm.level}`);
          if (norm.temPotencia) partes.push(`P${norm.potencia}`);
          if (norm.temQualidade) partes.push(`Q ${norm.qualidade.toFixed(2)}`);
          if (norm.temIv) partes.push(`IV ${norm.ivTotal}`);
          const textoOpcao = `${partes.join(' · ')} [${tag}]`;
          boxPorId.set(idStr, { pk, norm });
          todos.push({ idStr, norm, rotuloNome, alvoBusca, textoOpcao });
        }

        todos.sort((a, b) => (
          (a.norm.nomeNorm || a.rotuloNome).localeCompare(b.norm.nomeNorm || b.rotuloNome)
          || (b.norm.level - a.norm.level)
          || ((b.norm.potencia || 0) - (a.norm.potencia || 0))
          || ((b.norm.ivTotal || 0) - (a.norm.ivTotal || 0))
          || ((b.norm.qualidade || 0) - (a.norm.qualidade || 0))
        ));
        boxItensOrdenados = todos;
      }

      const sel = $('#p-box-select');
      const valorAntes = sel.value;
      const itens = filtro
        ? boxItensOrdenados.filter((it) => it.alvoBusca.includes(filtro))
        : boxItensOrdenados;

      const frag = document.createDocumentFragment();
      const optVazia = document.createElement('option');
      optVazia.value = '';
      optVazia.textContent = itens.length
        ? `— Selecionar da Box (${itens.length}) ou digitar abaixo —`
        : (pks.length ? '— Nenhum Pokémon encontrado para o filtro —' : '— Box vazia · preencha manualmente —');
      frag.append(optVazia);

      for (let i = 0; i < itens.length; i++) {
        const it = itens[i];
        const opt = document.createElement('option');
        opt.value = it.idStr;
        opt.textContent = it.textoOpcao;
        frag.append(opt);
      }
      sel.replaceChildren(frag);
      if (valorAntes && boxPorId.has(valorAntes)) sel.value = valorAntes;
    }

    function preencherFormComNorm(norm) {
      const detEl = $('#p-ivs-detalhe');
      alvoBox = {
        id: norm.id ?? null,
        speciesId: norm.speciesId ?? null,
        ivs: norm.temIvsDetalhados ? { ...norm.ivs } : null,
        xpTotal: norm.xpTotal ?? null,
        xpProximo: norm.xpProximo ?? null,
        xpPct: norm.xpPct ?? null,
      };
      $('#p-nome').value = norm.nome || (norm.speciesId != null ? String(norm.speciesId) : '');
      $('#p-qualidade').value = norm.temQualidade ? String(norm.qualidade) : '';
      $('#p-potencia').value = norm.temPotencia ? String(norm.potencia) : '';
      $('#p-iv').value = norm.temIv ? String(norm.ivTotal) : '';
      $('#p-nivel').value = norm.level > 0 ? String(norm.level) : '';
      $('#p-xp').value = norm.xpTotal > 0 ? String(norm.xpTotal) : (norm.xp > 0 ? String(norm.xp) : '');
      $('#p-shiny').checked = !!norm.shiny;
      $('#p-lendario').checked = !!norm.lendario;
      $('#p-mega').checked = !!norm.mega;
      $('#p-outland').checked = !!norm.outland;
      if (norm.temIvsDetalhados && norm.ivs) {
        const v = norm.ivs;
        detEl.textContent = `IVs 6-stat: HP ${v.hp} · Atk ${v.atk} · Def ${v.def} · SpA ${v.spAtk} · SpD ${v.spDef} · Spe ${v.speed}`;
        detEl.classList.remove('hidden');
      } else {
        detEl.classList.add('hidden');
        detEl.textContent = '';
      }
    }

    function aplicarPokemonDaBox(idStr) {
      const entry = boxPorId.get(idStr);
      const detEl = $('#p-ivs-detalhe');
      if (!entry) {
        alvoBox = { id: null, speciesId: null, ivs: null, xpTotal: null, xpProximo: null, xpPct: null };
        detEl.classList.add('hidden');
        detEl.textContent = '';
        return;
      }
      preencherFormComNorm(entry.norm);
    }

    function autoSelecionarPokemonPrecificador() {
      if ($('#p-nome').value.trim()) return true;
      atualizarSeletorBox();
      const activeRaw = typeof ns.hook?.activeId === 'function'
        ? ns.hook.activeId()
        : (typeof ns.hook?.protecoesConta === 'function' ? ns.hook.protecoesConta()?.activeId : null);
      const activeStr = activeRaw != null && activeRaw !== '' ? String(activeRaw) : '';
      if (activeStr && boxPorId.has(activeStr)) {
        $('#p-box-select').value = activeStr;
        aplicarPokemonDaBox(activeStr);
        return Boolean($('#p-nome').value.trim());
      }
      const pks = typeof ns.hook?.pokemons === 'function' ? ns.hook.pokemons() : [];
      if (Array.isArray(pks) && pks.length) {
        const ativoPk = activeStr ? pks.find((p) => p && String(p.id) === activeStr) : null;
        const escolhido = ativoPk || pks.find((p) => p && (p.nome || p.name || p.speciesId != null));
        if (escolhido) {
          const idStr = escolhido.id != null ? String(escolhido.id) : '';
          if (idStr && boxPorId.has(idStr)) {
            $('#p-box-select').value = idStr;
            aplicarPokemonDaBox(idStr);
            return Boolean($('#p-nome').value.trim());
          }
          const norm = extrairResumoBoxPk(escolhido);
          if (norm.nome || norm.speciesId != null) {
            preencherFormComNorm(norm);
            return Boolean($('#p-nome').value.trim());
          }
        }
      }
      if (boxItensOrdenados.length) {
        const primeiroId = boxItensOrdenados[0].idStr;
        $('#p-box-select').value = primeiroId;
        aplicarPokemonDaBox(primeiroId);
        return Boolean($('#p-nome').value.trim());
      }
      return false;
    }

    function acionarPrecificadorMenu(opcoes = {}) {
      const { executar = true, forcar = false, alvo = null } = opcoes && typeof opcoes === 'object' ? opcoes : {};
      trocarAba('precificar');
      if (alvo != null) {
        if (typeof alvo === 'string' || typeof alvo === 'number') {
          const idStr = String(alvo);
          if (boxPorId.has(idStr)) {
            $('#p-box-select').value = idStr;
            aplicarPokemonDaBox(idStr);
          } else {
            $('#p-box-select').value = '';
            preencherFormComNorm(extrairResumoBoxPk({ nome: idStr }));
          }
        } else if (typeof alvo === 'object') {
          const idStr = alvo.id != null ? String(alvo.id) : '';
          if (idStr && boxPorId.has(idStr)) {
            $('#p-box-select').value = idStr;
            aplicarPokemonDaBox(idStr);
          } else {
            $('#p-box-select').value = '';
            preencherFormComNorm(extrairResumoBoxPk(alvo));
          }
        }
      } else {
        autoSelecionarPokemonPrecificador();
      }
      if (executar && $('#p-nome').value.trim() && ns.pricer && typeof ns.pricer.precificarNoMercado === 'function' && !consultandoPrecificador) {
        return executarPrecificacao(Boolean(forcar));
      }
      if (!$('#p-nome').value.trim()) $('#p-nome').focus();
      return null;
    }

    function lerAlvoPrecificador() {
      const nome = $('#p-nome').value.trim();
      const qualidade = $('#p-qualidade').value.trim();
      const potencia = $('#p-potencia').value.trim();
      const ivRaw = $('#p-iv').value.trim();
      const nivelRaw = $('#p-nivel').value.trim();
      const xpRaw = $('#p-xp').value.trim();

      const alvo = {
        nome,
        shiny: $('#p-shiny').checked,
        lendario: $('#p-lendario').checked,
        mega: $('#p-mega').checked,
        outland: $('#p-outland').checked,
      };
      if (alvoBox.speciesId != null) alvo.speciesId = alvoBox.speciesId;
      if (qualidade !== '') alvo.qualidade = qualidade;
      if (potencia !== '') alvo.potencia = Number(potencia);
      if (alvoBox.ivs) {
        alvo.ivs = { ...alvoBox.ivs };
      } else if (ivRaw !== '') {
        alvo.ivTotal = Number(ivRaw);
      }
      if (nivelRaw !== '') alvo.level = Number(nivelRaw);
      if (alvoBox.xpTotal != null && xpRaw === String(alvoBox.xpTotal)) {
        alvo.xpTotal = alvoBox.xpTotal;
      } else if (xpRaw !== '') {
        alvo.xp = Number(xpRaw);
      }
      if (alvoBox.xpProximo != null) alvo.xpProximo = alvoBox.xpProximo;
      if (alvoBox.xpPct != null) alvo.xpPct = alvoBox.xpPct;
      return alvo;
    }

    function preencherListarComFaixa(moeda, preco, alvoRef) {
      const norm = alvoRef || (ns.pricer?.normalizarAlvo ? ns.pricer.normalizarAlvo(lerAlvoPrecificador()) : null);
      const nomeAlvo = norm?.nome || $('#p-nome').value.trim();
      const nivelAlvo = Math.max(0, Math.floor(Number(norm?.level) || 0));
      const potAlvo = norm?.temPotencia ? Math.max(0, Math.min(5, Math.floor(Number(norm.potencia) || 0))) : 0;
      const moedaFinal = moeda === 'orb' ? 'orb' : 'gold';
      const ehShiny = !!norm?.shiny;

      trocarAba('listar');
      $('#v-busca').value = nomeAlvo;
      $('#v-moeda').value = moedaFinal;
      $('#v-preco').value = String(Math.max(2, Math.round(Number(preco) || 2)));
      $('#v-nivel-exato').value = '';
      $('#v-nivel-min').value = String(nivelAlvo);
      $('#v-nivel-max').value = '0';
      $('#v-pot-min').value = String(potAlvo);
      const potMaxAtual = Number($('#v-pot-max').value) || 0;
      if (potMaxAtual > 0 && potMaxAtual < potAlvo) $('#v-pot-max').value = '0';
      $('#v-shiny').checked = ehShiny;
      $('#v-lendario').checked = !!norm?.lendario;
      $('#v-mega').checked = !!norm?.mega;
      if (potAlvo < 5) $('#v-p5').checked = false;
      if (norm?.outland) $('#v-semout').checked = false;

      const errEl = $('#form-venda-erro');
      if (ehShiny && moedaFinal !== 'orb') {
        errEl.textContent = 'Pokémon Shiny só pode ser anunciado em Gemas (orb) no PokéIdle. Use uma faixa de Gemas ou desmarque "Só Shiny".';
        errEl.classList.remove('hidden');
      } else {
        errEl.textContent = '';
        errEl.classList.add('hidden');
      }
      atualizarPreviewVenda();
    }

    function pintarFaixasMoeda(container, blocoMoeda, moeda, alvoRef) {
      const icone = moeda === 'orb' ? '💎' : '🪙';
      const frag = document.createDocumentFragment();

      for (const def of FAIXAS_UI) {
        const f = blocoMoeda?.[def.key] || null;
        const conf = f?.confianca || 'sem_dados';
        const temMedia = !!(f && Number(f.media) > 0);

        const card = document.createElement('div');
        card.className = 'p-tier';

        const top = document.createElement('div');
        top.className = 'p-tier-top';
        const lbl = document.createElement('span');
        lbl.textContent = def.label;
        const badge = document.createElement('span');
        badge.className = `p-conf ${conf}`;
        badge.textContent = CONF_LABEL[conf] || '—';
        top.append(lbl, badge);

        const mid = document.createElement('div');
        mid.className = 'p-tier-mid';
        const val = document.createElement('span');
        val.className = temMedia ? 'p-val' : 'p-val vazio';
        val.textContent = temMedia ? `${fmt(f.media)} ${icone}` : 'Sem dados';
        mid.append(val);

        if (temMedia) {
          const bt = document.createElement('button');
          bt.type = 'button';
          bt.className = 'btn-mini';
          bt.textContent = 'Listar';
          bt.title = alvoRef?.shiny && moeda !== 'orb'
            ? `Preencher aba Listar com ${fmt(f.media)} ouro (aviso: Shiny só pode ser listado em Gemas)`
            : `Preencher aba Listar com ${fmt(f.media)} ${moeda === 'orb' ? 'gemas' : 'ouro'}`;
          bt.onclick = () => preencherListarComFaixa(moeda, f.media, alvoRef);
          mid.append(bt);
        }

        const meta = document.createElement('div');
        meta.className = 'meta';
        if (f && f.amostra > 0) {
          const faixaMinMax = f.min != null && f.max != null ? ` · ${fmt(f.min)}–${fmt(f.max)}` : '';
          const outTxt = f.outliersRemovidos > 0 ? ` · -${f.outliersRemovidos} out` : '';
          meta.textContent = `n=${f.amostra}${faixaMinMax}${outTxt}`;
          if (f.outliersRemovidos > 0) {
            meta.title = `${f.outliersRemovidos} outlier(s) filtrado(s) antes da média`;
          }
        } else {
          meta.textContent = 'n=0';
        }

        card.append(top, mid, meta);
        frag.append(card);
      }

      container.replaceChildren(frag);
    }

    function pintarResultadoPrecificador(rel) {
      ultimoRelatorioPricer = rel;
      $('#p-orb-total').textContent = String(rel?.gemas?.totalComparaveis || 0);
      $('#p-gold-total').textContent = String(rel?.ouros?.totalComparaveis || 0);
      pintarFaixasMoeda($('#p-faixas-orb'), rel?.gemas, 'orb', rel?.alvo);
      pintarFaixasMoeda($('#p-faixas-gold'), rel?.ouros, 'gold', rel?.alvo);

      const listaComp = $('#p-comparaveis');
      const unidos = [
        ...(Array.isArray(rel?.comparaveis?.gemas) ? rel.comparaveis.gemas : []),
        ...(Array.isArray(rel?.comparaveis?.ouros) ? rel.comparaveis.ouros : []),
      ].sort((a, b) => (
        (b.similaridade?.score || 0) - (a.similaridade?.score || 0)
        || (a.preco || 0) - (b.preco || 0)
      ));

      $('#p-n-comp').textContent = String(unidos.length);
      $('#p-comp-info').textContent = rel
        ? `${rel.totalMesmoNome || 0} mesma espécie · ${rel.totalAnalisados || 0} analisados`
        : '';

      const frag = document.createDocumentFragment();
      if (!unidos.length) {
        const d = document.createElement('div');
        d.className = 'vazio';
        d.textContent = rel ? 'Nenhum anúncio compatível encontrado no mercado.' : 'Nenhum comparável carregado ainda.';
        frag.append(d);
      } else {
        for (const item of unidos) {
          const el = document.createElement('div');
          el.className = 'p-comp-item';
          const pct = Math.round(item.similaridade?.percentual ?? ((item.similaridade?.score || 0) * 100));
          const simSpan = document.createElement('span');
          simSpan.className = `p-sim ${pct >= 85 ? 's85' : pct >= 50 ? 's50' : 's20'}`;
          simSpan.textContent = `${pct}%`;

          const f = item.ficha || {};
          const attrs = [];
          if (f.temQualidade && f.qualidade != null) attrs.push(`Q ${Number(f.qualidade).toFixed(2)}`);
          if (f.temPotencia && f.potencia != null) attrs.push(`P${f.potencia}`);
          if (f.temIv && f.ivTotal != null) attrs.push(`IV ${f.ivTotal}`);
          if (f.level > 0) attrs.push(`Nv ${f.level}`);
          if (f.xp > 0) attrs.push(`XP ${fmt(f.xp)}`);
          else if (!(f.level > 0) && f.xpEfetivo > 0) attrs.push(`XP ${fmt(f.xpEfetivo)}`);

          const attrSpan = document.createElement('span');
          attrSpan.className = 'p-comp-attr';
          attrSpan.textContent = attrs.join(' · ') || f.nome || '—';
          attrSpan.title = `${f.nome || ''} · ${attrs.join(' · ')}`;

          const precoSpan = document.createElement('span');
          precoSpan.className = 'p-comp-preco';
          precoSpan.textContent = `${fmt(item.preco)} ${item.moeda === 'orb' ? '💎' : '🪙'}`;

          el.append(simSpan, attrSpan, precoSpan);
          frag.append(el);
        }
      }
      listaComp.replaceChildren(frag);
    }

    function setStatusPrecificador(texto, nivel = '') {
      const el = $('#p-status');
      el.className = nivel ? `p-status ${nivel}` : 'p-status';
      el.textContent = texto;
    }

    async function executarPrecificacao(forcarAtualizacao = false) {
      const pricer = ns.pricer;
      if (!pricer || typeof pricer.precificarNoMercado !== 'function') {
        setStatusPrecificador('Módulo Precificador indisponível nesta sessão.', 'err');
        return;
      }
      const alvo = lerAlvoPrecificador();
      if (!alvo.nome && alvo.speciesId == null) {
        setStatusPrecificador('Informe o Nome / Espécie do Pokémon para precificar.', 'warn');
        $('#p-nome').focus();
        return;
      }
      if (consultandoPrecificador) return;
      consultandoPrecificador = true;
      const seq = ++consultaPrecificadorSeq;
      const btBuscar = $('#p-btn-buscar');
      const btForcar = $('#p-btn-forcar');
      btBuscar.disabled = true;
      btForcar.disabled = true;
      setStatusPrecificador(forcarAtualizacao ? 'Consultando mercado ao vivo…' : 'Verificando cache e mercado…');

      try {
        const rel = await pricer.precificarNoMercado(alvo, {
          forcarAtualizacao,
          respeitarVariante: $('#p-variante').checked,
          onProgresso: (p) => {
            if (seq !== consultaPrecificadorSeq || sec.hidden || document.hidden) return;
            const mTxt = p.moeda === 'orb' ? 'Gemas' : p.moeda === 'gold' ? 'Ouro' : 'Mercado';
            if (p.etapa === 'cache') {
              setStatusPrecificador(`Cache (${mTxt}): ${p.encontrados} anúncios…`);
            } else if (p.etapa === 'consultando') {
              setStatusPrecificador(`Consultando ${mTxt} (pág. ${p.pagina + 1}/${p.totalPaginas})… [${p.passo}/${p.totalPassos}]`);
            }
          },
        });
        if (seq !== consultaPrecificadorSeq) return;
        pintarResultadoPrecificador(rel);

        const origemTxt = rel.origemCache
          ? 'Cache'
          : (rel.fontes?.gold?.origem === 'cache' || rel.fontes?.orb?.origem === 'cache')
            ? 'Parcial (WS + cache)'
            : 'Ao vivo (WS)';
        const resumo = `${origemTxt} · ${rel.totalMesmoNome} compatíveis (${rel.totalAnalisados} analisados) · ${hora(rel.geradoEm)}`;
        if (Array.isArray(rel.erros) && rel.erros.length) {
          const msgErro = rel.erros.map((e) => e.erro).filter(Boolean).join('; ');
          setStatusPrecificador(`${resumo} · Aviso: ${msgErro}`, rel.totalMesmoNome > 0 ? 'warn' : 'err');
        } else {
          setStatusPrecificador(resumo, rel.totalMesmoNome > 0 ? 'ok' : 'warn');
        }
      } catch (err) {
        if (seq !== consultaPrecificadorSeq) return;
        setStatusPrecificador(`Erro ao precificar: ${err?.message || err}`, 'err');
      } finally {
        if (seq === consultaPrecificadorSeq) {
          consultandoPrecificador = false;
          btBuscar.disabled = false;
          btForcar.disabled = false;
        }
      }
    }

    function sincronizarInputsProtecao(cfg) {
      if (ui.activeElement !== $('#cfg-gold-floor')) $('#cfg-gold-floor').value = String(cfg.goldFloor);
      if (ui.activeElement !== $('#cfg-orb-floor')) $('#cfg-orb-floor').value = String(cfg.orbFloor);
      if (ui.activeElement !== $('#cfg-intervalo')) $('#cfg-intervalo').value = String(Math.round(cfg.intervaloMs / 1000));
      if (ui.activeElement !== $('#cfg-intervalo-venda')) $('#cfg-intervalo-venda').value = String(Math.round(cfg.intervaloVendaMs / 1000));
      $('#v-prot-time').checked = cfg.protegerTime !== false;
      $('#v-prot-pvp').checked = cfg.protegerPvp !== false;
      $('#v-prot-fav').checked = cfg.protegerFavoritos !== false;
      $('#v-prot-shiny').checked = cfg.protegerShiny !== false;
      $('#v-prot-lend').checked = cfg.protegerLendario !== false;
    }

    function atualizarDatalist(catalogo) {
      if (!Array.isArray(catalogo) || catalogo.length === catalogoCarregado) return;
      catalogoAtual = catalogo;
      catalogoCarregado = catalogo.length;
      const dl = $('#rmt-itens-list');
      const frag = document.createDocumentFragment();
      for (const item of catalogo) {
        const opt = document.createElement('option');
        opt.value = `${item.nome} (#${item.id})`;
        frag.append(opt);
      }
      dl.replaceChildren(frag);
    }

    function pintar(st) {
      ultimoEstado = st;
      const { config, eu, conectado, gates, filaRetencao, logs } = st;
      const algumOn = !!(config.ativo || config.vendaAtiva);
      const dotClasse = gates.length ? 'dot warn' : algumOn ? 'dot on' : 'dot';
      if (dotBtn.className !== dotClasse) dotBtn.className = dotClasse;
      const dotPrecClasse = gates.length ? 'dot warn' : conectado ? 'dot on' : 'dot';
      if (dotPrec.className !== dotPrecClasse) dotPrec.className = dotPrecClasse;
      const rotuloBtn = config.ativo && config.vendaAtiva
        ? 'RMT · C+V'
        : config.ativo
          ? 'RMT · C'
          : config.vendaAtiva
            ? 'RMT · V'
            : 'RMT';
      if (lblBtn.textContent !== rotuloBtn) lblBtn.textContent = rotuloBtn;
      if (sec.hidden || document.hidden) return;

      atualizarDatalist(st.catalogo);
      sincronizarInputsProtecao(config);
      dotHdr.className = dotClasse;

      const btnMaster = $('#toggle-master');
      btnMaster.textContent = config.ativo ? 'Comprar: ON' : 'Comprar: OFF';
      btnMaster.className = config.ativo ? 'btn-on' : 'btn-off';

      const btnVenda = $('#toggle-venda');
      btnVenda.textContent = config.vendaAtiva ? 'Listar: ON' : 'Listar: OFF';
      btnVenda.className = config.vendaAtiva ? 'btn-on' : 'btn-off';

      $('#saldo-gold').textContent = `Ouro: ${fmt(eu.gold)}`;
      $('#saldo-orb').textContent = `Gemas: ${fmt(eu.orbs)}`;
      $('#status-ws').textContent = conectado ? (eu.nick ? `Online · ${eu.nick}` : 'Online') : 'Desconectado';

      const ultraBadge = $('#ultra-badge');
      if (st.modoUltra) {
        ultraBadge.classList.remove('hidden');
        ultraBadge.textContent = st.modoTick === 'ws' ? '⚡ ULTRA · WS' : st.modoTick === 'worker' ? '⚡ ULTRA · BG' : '⚡ ULTRA';
      } else if (algumOn && (st.modoTick === 'ws' || st.modoTick === 'worker')) {
        ultraBadge.classList.remove('hidden');
        ultraBadge.textContent = st.modoTick === 'worker' ? '⚡ BG' : '⚡ WS';
      } else {
        ultraBadge.classList.add('hidden');
      }

      const gateBox = $('#gate-box');
      if (gates.length) {
        gateBox.classList.remove('hidden');
        gateBox.textContent = `Pausado por verificação ativa (${gates.join(', ')}). Resolva no jogo; se já concluiu 2FA, clique aqui para liberar.`;
        gateBox.style.cursor = 'pointer';
      } else {
        gateBox.classList.add('hidden');
        gateBox.style.cursor = 'default';
      }

      $('#retencao-box').textContent = filaRetencao.length
        ? `Fila de retenção (${filaRetencao.length}): ` + filaRetencao.map((f) => `${f.nome} (${f.faltaSeg}s)`).join(' · ')
        : '';

      const regrasVenda = Array.isArray(config.regrasVenda) ? config.regrasVenda : [];
      $('#tab-n-comprar').textContent = String(config.regras.length);
      $('#tab-n-listar').textContent = String(regrasVenda.length);
      $('#n-regras').textContent = String(config.regras.length);
      $('#n-regras-venda').textContent = String(regrasVenda.length);

      const sufixoScan = st.modoUltra ? ' · ULTRA' : (st.modoTick === 'ws' ? ' · WS' : st.modoTick === 'worker' ? ' · BG' : '');
      $('#scan-info').textContent = config.ativo ? `Varredura a cada ${Math.round(config.intervaloMs / 1000)}s${sufixoScan}` : 'Parado';

      const maxAnunc = Number(st.mercadoConfig?.maxAnunciosPokemon) || 0;
      const colTxt = ` · Col: ${st.colecaoTotal || 0}`;
      const anuncTxt = maxAnunc > 0 ? ` · Anúncios: ${st.meusAnunciosTotal || 0}/${maxAnunc}` : '';
      $('#box-info').textContent = `Box: ${st.pokemonsTotal || 0}${colTxt}${anuncTxt}`;
      $('#venda-info').textContent = !config.vendaAtiva
        ? 'Parado'
        : st.pausaLimiteVendaSeg > 0
          ? `Limite cheio (${st.pausaLimiteVendaSeg}s)`
          : `Listando a cada ${Math.round(config.intervaloVendaMs / 1000)}s${sufixoScan}`;

      if (abaAtiva === 'comprar') {
        const lista = $('#lista-regras');
        const fragRegras = document.createDocumentFragment();
        if (!config.regras.length) {
          const p = document.createElement('p');
          p.className = 'vazio';
          p.textContent = 'Nenhuma regra criada. Ex.: Pokémon ≤ 20.000 ouro.';
          fragRegras.append(p);
        } else {
          for (const r of config.regras) {
            const el = document.createElement('div');
            el.className = 'regra' + (r.ativa ? '' : ' off');
            const limTxt = r.maxCompras > 0 ? `${r.comprados}/${r.maxCompras}` : `${r.comprados}/∞`;
            el.innerHTML = `
              <div class="regra-top">
                <div>
                  <div class="regra-desc"></div>
                  <div class="meta">Comprados: ${limTxt} · ${r.ativa ? 'Ativa' : 'Pausada'}</div>
                </div>
                <div class="row">
                  <button class="btn-mini bt-tog">${r.ativa ? 'Pausar' : 'Ativar'}</button>
                  <button class="btn-mini bt-rst" title="Zerar contador">Zerar</button>
                  <button class="btn-mini bt-del">×</button>
                </div>
              </div>`;
            el.querySelector('.regra-desc').textContent = core.resumoRegra(r);
            el.querySelector('.bt-tog').onclick = () => engine.alternarRegra(r.id);
            el.querySelector('.bt-rst').onclick = () => engine.resetarContadorRegra(r.id);
            el.querySelector('.bt-del').onclick = () => engine.removerRegra(r.id);
            fragRegras.append(el);
          }
        }
        lista.replaceChildren(fragRegras);
      } else if (abaAtiva === 'listar') {
        const listaVenda = $('#lista-regras-venda');
        const fragVenda = document.createDocumentFragment();
        if (!regrasVenda.length) {
          const p = document.createElement('p');
          p.className = 'vazio';
          p.textContent = 'Nenhuma regra de listagem. Ex.: Todos Nv 100 por 50.000 ouro.';
          fragVenda.append(p);
        } else {
          for (const r of regrasVenda) {
            const el = document.createElement('div');
            el.className = 'regra' + (r.ativa ? '' : ' off');
            const limTxt = r.maxListagens > 0 ? `${r.listados}/${r.maxListagens}` : `${r.listados}/∞`;
            el.innerHTML = `
              <div class="regra-top">
                <div>
                  <div class="regra-desc"></div>
                  <div class="meta">Listados: ${limTxt} · ${r.ativa ? 'Ativa' : 'Pausada'}</div>
                </div>
                <div class="row">
                  <button class="btn-mini bt-tog">${r.ativa ? 'Pausar' : 'Ativar'}</button>
                  <button class="btn-mini bt-rst" title="Zerar contador">Zerar</button>
                  <button class="btn-mini bt-del">×</button>
                </div>
              </div>`;
            el.querySelector('.regra-desc').textContent = core.resumoRegraVenda(r);
            el.querySelector('.bt-tog').onclick = () => engine.alternarRegraVenda(r.id);
            el.querySelector('.bt-rst').onclick = () => engine.resetarContadorRegraVenda(r.id);
            el.querySelector('.bt-del').onclick = () => engine.removerRegraVenda(r.id);
            fragVenda.append(el);
          }
        }
        listaVenda.replaceChildren(fragVenda);
        atualizarPreviewVenda(st);
      } else if (abaAtiva === 'precificar') {
        atualizarSeletorBox();
      }

      const logBox = $('#logs');
      const fragLogs = document.createDocumentFragment();
      if (!logs.length) {
        const d = document.createElement('div');
        d.className = 'vazio';
        d.textContent = 'Sem eventos ainda.';
        fragLogs.append(d);
      } else {
        for (const l of logs) {
          const d = document.createElement('div');
          d.className = 'log-' + (l.nivel || 'info');
          d.textContent = `[${hora(l.em)}] ${l.texto}`;
          fragLogs.append(d);
        }
      }
      logBox.replaceChildren(fragLogs);
    }

    function abrirPainel() {
      sec.hidden = false;
      btnAbrir.hidden = true;
      btnAbrirPrec.hidden = true;
      pintar(engine.estado());
      if (!timerRetencao) {
        timerRetencao = setInterval(() => {
          if (sec.hidden || document.hidden) return;
          const st = engine.estado();
          if (st.filaRetencao.length || st.pausaLimiteVendaSeg > 0) pintar(st);
        }, 1000);
      }
    }

    function fecharPainel() {
      sec.hidden = true;
      btnAbrir.hidden = false;
      btnAbrirPrec.hidden = false;
      cancelarRafBoxFiltro();
      if (timerRetencao) { clearInterval(timerRetencao); timerRetencao = 0; }
    }

    function abrirPrecificador(alvo = null, opcoes = {}) {
      const opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
      if (sec.hidden) {
        abaAtiva = 'precificar';
        abrirPainel();
      }
      return acionarPrecificadorMenu({
        alvo,
        executar: opts.executar !== false,
        forcar: Boolean(opts.forcar),
      });
    }

    ns.abrirPrecificador = abrirPrecificador;

    function lerPokemonFicha(corpo) {
      const info = corpo.querySelector('.fi-heroi-info');
      if (!info?.querySelector('.fi-nivel-chip') || !info.querySelector('.pk-selo-pot')) return null;
      const id = Array.from(corpo.querySelectorAll('.fi-placa .txt-num'), el => el.textContent.trim())
        .find(s => /^#\d+$/.test(s))?.slice(1);
      const proprio = id && ns.hook?.pokemons?.().find(pk => String(pk.id) === id);
      if (proprio?.nome) return proprio;

      // Fichas públicas ou ainda ausentes da coleção local.
      const texto = sel => info.querySelector(sel)?.textContent.trim() || '';
      const numero = sel => Number(texto(sel).replace(/[^\d]/g, '')) || undefined;
      const rotulo = info.querySelector('.fi-nome');
      const nome = texto('.fi-apelido').replace(/^.*?:\s*/, '') ||
        Array.from(rotulo?.childNodes || []).filter(n => n.nodeType === 3)
          .map(n => n.textContent).join('').replace(/^\s*✨\s*\S+\s*/, '').trim();
      if (!nome || nome === '—') return null;
      const ivs = Array.from(corpo.querySelectorAll('.fi-stats .fi-iv'), el =>
        Number(el.textContent.replace(/\D/g, ''))).slice(0, 6);
      return {
        id, nome, level: numero('.fi-nivel-chip'), potencia: numero('.pk-selo-pot b'),
        qualidade: Number(texto('.pk-selo-q b').replace(',', '.')) || undefined,
        ivTotal: numero('.pk-selo-iv b'),
        ivs: ivs.length === 6 ? Object.fromEntries(['hp','atk','def','spAtk','spDef','speed'].map((k,i) => [k,ivs[i]])) : undefined,
        shiny: !!info.querySelector('.cm-selo-shiny') || texto('.fi-nome').includes('✨'),
        lendario: !!corpo.querySelector('.fi-nota-lendaria'),
        mega: /^mega\s/i.test(nome), outland: /^outland\s/i.test(nome),
      };
    }

    function observarFicha() {
      const ficha = document.getElementById('ficha');
      const corpo = document.getElementById('ficha-corpo');
      if (!ficha || !corpo || typeof MutationObserver === 'undefined') return;
      let atual = null;
      function atualizarFicha() {
        if (ficha.classList.contains('hidden')) {
          atual?.remove();
          atual = null;
          return;
        }
        if (document.hidden || atual?.isConnected) return;
        const alvo = lerPokemonFicha(corpo);
        if (!alvo) return;
        const caixa = document.createElement('div');
        atual = caixa;
        caixa.id = 'deck-preco-ficha';
        caixa.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:5px 12px;background:#0c1925;color:#e6eef8;border:1px solid #284959;border-radius:8px;padding:8px 10px;margin-bottom:8px;font:600 12px/1.4 system-ui';
        const resumo = document.createElement('span');
        resumo.setAttribute('aria-live', 'polite');
        const detalhes = document.createElement('button');
        detalhes.type = 'button';
        detalhes.style.cssText = 'margin-left:auto;background:#153535;color:#5eead4;border:0;border-radius:5px;cursor:pointer;padding:5px 8px;font:inherit';
        detalhes.textContent = 'Precificador';
        detalhes.onclick = () => abrirPrecificador(alvo);
        caixa.append(resumo, detalhes);
        corpo.querySelector('.fi-heroi').before(caixa);
        resumo.textContent = 'Consultando gemas e ouro…';

        function valor(rel, bloco, moeda) {
          for (const corte of [85, 50, 20]) {
            const faixa = bloco?.['faixa' + corte];
            if (faixa?.media > 0) return `≈ ${fmt(faixa.media)} (${faixa.amostra} · ≥${corte}%)`;
          }
          return rel.fontes?.[moeda]?.ok === false ? 'indisponível' : 'sem comparáveis';
        }
        async function consultar() {
          try {
            const rel = await ns.pricer.precificarNoMercado(alvo, { moedas: ['orb', 'gold'], respeitarVariante: true });
            if (caixa !== atual || !caixa.isConnected) return;
            const ouro = alvo.shiny ? 'só gemas' : valor(rel, rel.ouros, 'gold');
            resumo.textContent = `💎 Gemas ${valor(rel, rel.gemas, 'orb')}  ·  🪙 Ouro ${ouro}`;
            resumo.title = 'Média dos anúncios mais semelhantes disponíveis (quantidade · similaridade mínima). Veja as faixas no Precificador.';
          } catch {
            if (caixa === atual) resumo.textContent = 'Mercado indisponível. Tente novamente no Precificador.';
          }
        }
        consultar();
      }
      const observer = new MutationObserver(atualizarFicha);
      observer.observe(corpo, { childList: true });
      observer.observe(ficha, { attributes: true, attributeFilter: ['class'] });
      document.addEventListener('visibilitychange', atualizarFicha);
      atualizarFicha();
    }
    observarFicha();

    btnAbrir.onclick = abrirPainel;
    btnAbrirPrec.onclick = () => abrirPrecificador(null, { executar: true });
    $('#fechar').onclick = fecharPainel;
    $('#toggle-master').onclick = () => engine.setAtivo(!engine.estado().config.ativo);
    $('#toggle-venda').onclick = () => engine.setVendaAtiva(!engine.estado().config.vendaAtiva);
    $('#tab-comprar').onclick = () => trocarAba('comprar');
    $('#tab-listar').onclick = () => trocarAba('listar');
    $('#tab-precificar').onclick = () => acionarPrecificadorMenu({ executar: true });
    $('#p-box-filtro').oninput = agendarFiltroBox;
    $('#p-box-select').onchange = () => aplicarPokemonDaBox($('#p-box-select').value);
    $('#p-nome').oninput = () => { alvoBox.speciesId = null; };
    $('#p-iv').oninput = () => {
      alvoBox.ivs = null;
      $('#p-ivs-detalhe').classList.add('hidden');
      $('#p-ivs-detalhe').textContent = '';
    };
    $('#p-nivel').oninput = () => { alvoBox.xpTotal = null; alvoBox.xpProximo = null; alvoBox.xpPct = null; };
    $('#p-xp').oninput = () => { alvoBox.xpTotal = null; alvoBox.xpProximo = null; alvoBox.xpPct = null; };
    $('#form-precificar').onsubmit = (ev) => { ev.preventDefault(); executarPrecificacao(false); };
    $('#p-btn-forcar').onclick = () => executarPrecificacao(true);
    $('#limpar-log').onclick = () => engine.limparLogs();
    $('#gate-box').onclick = () => {
      for (const g of engine.estado().gates) engine.limparGate(g);
    };

    const salvarProtecoes = () => {
      engine.atualizarProtecoes({
        goldFloor: $('#cfg-gold-floor').value,
        orbFloor: $('#cfg-orb-floor').value,
        intervaloMs: Math.max(5, Number($('#cfg-intervalo').value) || 7) * 1000,
      });
    };
    $('#cfg-gold-floor').onchange = salvarProtecoes;
    $('#cfg-orb-floor').onchange = salvarProtecoes;
    $('#cfg-intervalo').onchange = salvarProtecoes;

    const salvarProtecoesVenda = () => {
      engine.atualizarProtecoesVenda({
        intervaloVendaMs: Math.max(2, Number($('#cfg-intervalo-venda').value) || 3) * 1000,
        protegerTime: $('#v-prot-time').checked,
        protegerPvp: $('#v-prot-pvp').checked,
        protegerFavoritos: $('#v-prot-fav').checked,
        protegerShiny: $('#v-prot-shiny').checked,
        protegerLendario: $('#v-prot-lend').checked,
      });
    };
    $('#cfg-intervalo-venda').onchange = salvarProtecoesVenda;
    $('#v-prot-time').onchange = salvarProtecoesVenda;
    $('#v-prot-pvp').onchange = salvarProtecoesVenda;
    $('#v-prot-fav').onchange = salvarProtecoesVenda;
    $('#v-prot-shiny').onchange = salvarProtecoesVenda;
    $('#v-prot-lend').onchange = salvarProtecoesVenda;

    $('#f-tipo').onchange = () => {
      const ehItem = $('#f-tipo').value === 'item';
      $('#bloco-pokemon').classList.toggle('hidden', ehItem);
      $('#bloco-item').classList.toggle('hidden', !ehItem);
    };

    $('#form-regra').onsubmit = (ev) => {
      ev.preventDefault();
      const errEl = $('#form-erro');
      errEl.classList.add('hidden');
      try {
        const tipo = $('#f-tipo').value;
        const payload = {
          tipo,
          moeda: $('#f-moeda').value,
          precoMax: $('#f-preco').value,
          maxCompras: $('#f-max').value,
        };
        if (tipo === 'pokemon') {
          payload.busca = $('#f-busca').value;
          payload.nivelMin = $('#f-nivel').value;
          payload.potenciaMin = $('#f-pot').value;
          payload.soShiny = $('#f-shiny').checked;
          payload.soLendario = $('#f-lendario').checked;
          payload.soP5 = $('#f-p5').checked;
          payload.soMega = $('#f-mega').checked;
          payload.soTmAoe = $('#f-tmaoe').checked;
          payload.semOutland = $('#f-semout').checked;
        } else {
          const bruto = $('#f-item').value.trim();
          const mId = bruto.match(/#(\d+)\)?$/);
          if (mId) {
            payload.itemId = Number(mId[1]);
            payload.itemNome = bruto.replace(/\s*\(?#\d+\)?$/, '').trim();
          } else if (/^\d+$/.test(bruto)) {
            payload.itemId = Number(bruto);
            const achado = catalogoAtual.find((i) => Number(i.id) === payload.itemId);
            payload.itemNome = achado?.nome || `Item #${payload.itemId}`;
          } else {
            const norm = core.normalizarTexto(bruto);
            const exato = catalogoAtual.find((i) => core.normalizarTexto(i.nome) === norm);
            if (exato) {
              payload.itemId = Number(exato.id);
              payload.itemNome = exato.nome;
            } else {
              payload.itemNome = bruto;
            }
          }
          payload.qtdMaxPorCompra = $('#f-qtd-lote').value;
        }
        engine.adicionarRegra(payload);
        $('#f-preco').value = '';
        $('#f-busca').value = '';
        $('#f-item').value = '';
      } catch (e) {
        errEl.textContent = e.message;
        errEl.classList.remove('hidden');
      }
    };

    $('#v-nivel-exato').oninput = () => {
      const v = $('#v-nivel-exato').value.trim();
      const n = v === '' ? 0 : core.inteiroNaoNegativo(v, 0);
      $('#v-nivel-min').value = String(n);
      $('#v-nivel-max').value = String(n);
      atualizarPreviewVenda();
    };

    for (const chip of ui.querySelectorAll('[data-nv-preset],[data-nv-min]')) {
      chip.onclick = () => {
        if (chip.dataset.nvPreset != null) {
          const n = core.inteiroNaoNegativo(chip.dataset.nvPreset, 0);
          $('#v-nivel-exato').value = n > 0 ? String(n) : '';
          $('#v-nivel-min').value = String(n);
          $('#v-nivel-max').value = String(n);
        } else if (chip.dataset.nvMin != null) {
          const n = core.inteiroNaoNegativo(chip.dataset.nvMin, 0);
          $('#v-nivel-exato').value = '';
          $('#v-nivel-min').value = String(n);
          $('#v-nivel-max').value = '0';
        }
        atualizarPreviewVenda();
      };
    }

    $('#v-shiny').onchange = () => {
      if ($('#v-shiny').checked) $('#v-moeda').value = 'orb';
      $('#form-venda-erro').classList.add('hidden');
      atualizarPreviewVenda();
    };

    $('#form-venda').oninput = () => atualizarPreviewVenda();
    $('#form-venda').onchange = () => atualizarPreviewVenda();

    $('#form-venda').onsubmit = (ev) => {
      ev.preventDefault();
      const errEl = $('#form-venda-erro');
      errEl.classList.add('hidden');
      try {
        engine.adicionarRegraVenda(lerRascunhoVenda());
        $('#v-preco').value = '';
        $('#v-busca').value = '';
        atualizarPreviewVenda();
      } catch (e) {
        errEl.textContent = e.message;
        errEl.classList.remove('hidden');
      }
    };

    host.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' && !sec.hidden) fecharPainel(); });
    host.addEventListener('keyup', (e) => e.stopPropagation());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelarRafBoxFiltro();
      else if (!sec.hidden) pintar(engine.estado());
    });
    engine.assinar(pintar);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montar, { once: true });
  } else {
    montar();
  }
})();
