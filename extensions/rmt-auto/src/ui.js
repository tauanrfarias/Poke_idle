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
      .dot{width:7px;height:7px;border-radius:50%;background:#5c728f;flex:none;display:inline-block}
      .dot.on{background:var(--ok)}
      .dot.warn{background:var(--warn)}
      section{position:fixed;right:8px;top:5vh;z-index:2147483645;color:var(--tx);background:var(--bg);border:1px solid var(--bd2);border-radius:10px;box-shadow:0 4px 14px #0008;padding:11px;width:min(416px,calc(100vw - 16px));max-height:88vh;overflow:auto;text-align:left;font:12px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;contain:layout style paint;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
      header{display:flex;align-items:center;justify-content:space-between;gap:6px;padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid var(--bd)}
      header strong{font-size:13px;display:flex;align-items:center;gap:6px;white-space:nowrap}
      #fechar{padding:3px 7px;line-height:1;font-size:14px;color:var(--tx2);background:transparent;border-color:transparent}
      #fechar:hover{color:var(--tx);background:var(--bg2);border-color:var(--bd)}
      .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
      .grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}
      .grid4{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:6px}
      .tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:7px}
      .tab{background:var(--bg2);color:var(--tx2);border:1px solid var(--bd);padding:6px 8px;border-radius:7px;font-weight:700;text-align:center}
      .tab.ativa{background:var(--acbg);color:var(--ac);border-color:#2b4a4b}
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
    </style>
    <button id="abrir" title="Automação de compras e listagens do RMT"><span class="dot" id="dot-btn"></span><span id="lbl-btn">RMT</span></button>
    <section hidden>
      <header>
        <strong><span class="dot" id="dot-hdr"></span>RMT · Auto</strong>
        <div class="row">
          <button id="toggle-master" class="btn-off" title="Ligar/pausar Auto-Compra">Comprar: OFF</button>
          <button id="toggle-venda" class="btn-off" title="Ligar/pausar Auto-Listagem">Listar: OFF</button>
          <button id="fechar" aria-label="Fechar">×</button>
        </div>
      </header>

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

      <div class="tabs">
        <button type="button" id="tab-comprar" class="tab ativa">Comprar (<span id="tab-n-comprar">0</span>)</button>
        <button type="button" id="tab-listar" class="tab">Listar (<span id="tab-n-listar">0</span>)</button>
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

      <div class="card" style="margin-bottom:0">
        <div class="row" style="justify-content:space-between;margin-bottom:4px">
          <h4 style="margin:0">Atividade Recente</h4>
          <button id="limpar-log" class="btn-mini">Limpar</button>
        </div>
        <div id="logs" class="logs"></div>
      </div>
    </section>`;

    const $ = (s) => ui.querySelector(s);
    const sec = $('section'), btnAbrir = $('#abrir'), dotBtn = $('#dot-btn'), dotHdr = $('#dot-hdr'), lblBtn = $('#lbl-btn');
    let abaAtiva = 'comprar';
    let catalogoAtual = [];
    let catalogoCarregado = 0;
    let timerRetencao = 0;
    let ultimoEstado = null;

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

    function trocarAba(nova) {
      abaAtiva = nova === 'listar' ? 'listar' : 'comprar';
      $('#tab-comprar').classList.toggle('ativa', abaAtiva === 'comprar');
      $('#tab-listar').classList.toggle('ativa', abaAtiva === 'listar');
      $('#painel-comprar').hidden = abaAtiva !== 'comprar';
      $('#painel-listar').hidden = abaAtiva !== 'listar';
      if (abaAtiva === 'listar') atualizarPreviewVenda();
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

      if (abaAtiva === 'listar') atualizarPreviewVenda(st);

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
      if (timerRetencao) { clearInterval(timerRetencao); timerRetencao = 0; }
    }

    btnAbrir.onclick = abrirPainel;
    $('#fechar').onclick = fecharPainel;
    $('#toggle-master').onclick = () => engine.setAtivo(!engine.estado().config.ativo);
    $('#toggle-venda').onclick = () => engine.setVendaAtiva(!engine.estado().config.vendaAtiva);
    $('#tab-comprar').onclick = () => trocarAba('comprar');
    $('#tab-listar').onclick = () => trocarAba('listar');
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
      if (!document.hidden && !sec.hidden) pintar(engine.estado());
    });
    engine.assinar(pintar);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montar, { once: true });
  } else {
    montar();
  }
})();
