(() => {
  'use strict';

  const STORAGE_KEY = 'pokeidle_deck_fps_v1';
  const MAX_AMOSTRAS = 3600;
  const MAX_HIST_SEG = 30;
  const MAX_DT_MS = 1000;

  function arredondar(n, casas = 1) {
    if (!Number.isFinite(n)) return 0;
    const f = 10 ** casas;
    return Math.round(n * f) / f;
  }

  function calcularPercentil(valores, p) {
    if (!Array.isArray(valores) && !ArrayBuffer.isView(valores)) return 0;
    const limpos = [];
    for (let i = 0; i < valores.length; i++) {
      const v = Number(valores[i]);
      if (Number.isFinite(v) && v > 0) limpos.push(v);
    }
    const n = limpos.length;
    if (!n) return 0;
    limpos.sort((a, b) => a - b);
    const pct = Math.min(100, Math.max(0, Number(p) || 0));
    if (n === 1 || pct <= 0) return limpos[0];
    if (pct >= 100) return limpos[n - 1];
    const pos = (pct / 100) * (n - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    if (lo === hi) return limpos[lo];
    return limpos[lo] + (limpos[hi] - limpos[lo]) * (pos - lo);
  }

  function resumirAmostras(deltasMs) {
    const validos = [];
    let soma = 0;
    let jank33Count = 0;
    let jank50Count = 0;

    if (deltasMs && typeof deltasMs.length === 'number') {
      for (let i = 0; i < deltasMs.length; i++) {
        const dt = Number(deltasMs[i]);
        if (!Number.isFinite(dt) || dt <= 0) continue;
        validos.push(dt);
        soma += dt;
        if (dt > 33) jank33Count++;
        if (dt > 50) jank50Count++;
      }
    }

    const amostras = validos.length;
    if (!amostras) {
      return {
        amostras: 0,
        fpsMedio: 0,
        fps1Low: 0,
        frameMedioMs: 0,
        p95Ms: 0,
        p99Ms: 0,
        jank33Count: 0,
        jank33Pct: 0,
        jank50Count: 0,
        jank50Pct: 0
      };
    }

    validos.sort((a, b) => a - b);
    const frameMedioMs = soma / amostras;
    const fpsMedio = 1000 / frameMedioMs;

    const qtdPior1 = Math.max(1, Math.ceil(amostras * 0.01));
    let somaPior1 = 0;
    for (let i = amostras - qtdPior1; i < amostras; i++) somaPior1 += validos[i];
    const mediaPior1Ms = somaPior1 / qtdPior1;
    const fps1Low = 1000 / mediaPior1Ms;

    const p95Ms = calcularPercentil(validos, 95);
    const p99Ms = calcularPercentil(validos, 99);

    return {
      amostras,
      fpsMedio: arredondar(fpsMedio, 1),
      fps1Low: arredondar(fps1Low, 1),
      frameMedioMs: arredondar(frameMedioMs, 2),
      p95Ms: arredondar(p95Ms, 2),
      p99Ms: arredondar(p99Ms, 2),
      jank33Count,
      jank33Pct: arredondar((jank33Count * 100) / amostras, 2),
      jank50Count,
      jank50Pct: arredondar((jank50Count * 100) / amostras, 2)
    };
  }

  function compararVersoes(atual, baseline) {
    if (!atual || !baseline || !(Number(atual.amostras) > 0) || !(Number(baseline.amostras) > 0)) {
      return {
        disponivel: false,
        versaoAtual: atual?.versao || '',
        versaoBase: baseline?.versao || '',
        deltaFps: 0,
        deltaFpsPct: 0,
        delta1Low: 0,
        delta1LowPct: 0,
        deltaFrameMs: 0,
        deltaP95Ms: 0,
        deltaJank33Pct: 0,
        deltaJank50Pct: 0,
        deltaHeapMb: null,
        melhorou: false
      };
    }

    const baseFps = Number(baseline.fpsMedio) || 0;
    const curFps = Number(atual.fpsMedio) || 0;
    const base1Low = Number(baseline.fps1Low) || 0;
    const cur1Low = Number(atual.fps1Low) || 0;

    const deltaFps = arredondar(curFps - baseFps, 1);
    const deltaFpsPct = baseFps > 0 ? arredondar(((curFps - baseFps) / baseFps) * 100, 1) : 0;
    const delta1Low = arredondar(cur1Low - base1Low, 1);
    const delta1LowPct = base1Low > 0 ? arredondar(((cur1Low - base1Low) / base1Low) * 100, 1) : 0;
    const deltaFrameMs = arredondar((Number(atual.frameMedioMs) || 0) - (Number(baseline.frameMedioMs) || 0), 2);
    const deltaP95Ms = arredondar((Number(atual.p95Ms) || 0) - (Number(baseline.p95Ms) || 0), 2);
    const deltaJank33Pct = arredondar((Number(atual.jank33Pct) || 0) - (Number(baseline.jank33Pct) || 0), 2);
    const deltaJank50Pct = arredondar((Number(atual.jank50Pct) || 0) - (Number(baseline.jank50Pct) || 0), 2);

    const heapCur = atual.heapMb;
    const heapBase = baseline.heapMb;
    const deltaHeapMb = (Number.isFinite(heapCur) && Number.isFinite(heapBase))
      ? arredondar(heapCur - heapBase, 1)
      : null;

    const melhorou = deltaFps > 0.5 || (Math.abs(deltaFps) <= 0.5 && deltaP95Ms < -0.5);

    return {
      disponivel: true,
      versaoAtual: atual.versao || '',
      versaoBase: baseline.versao || '',
      deltaFps,
      deltaFpsPct,
      delta1Low,
      delta1LowPct,
      deltaFrameMs,
      deltaP95Ms,
      deltaJank33Pct,
      deltaJank50Pct,
      deltaHeapMb,
      melhorou
    };
  }

  function nivelFps(fps) {
    if (fps >= 50) return 'ok';
    if (fps >= 30) return 'warn';
    return 'err';
  }

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') {
      module.exports = { resumirAmostras, compararVersoes, calcularPercentil, nivelFps, STORAGE_KEY };
    }
    return;
  }

  if (window !== top || location.hostname !== 'pokeidle.io' || document.getElementById('deck-fps') || window.deckFps) {
    return;
  }

  function detectarVersao() {
    if (window.__pokeidleDeckVersion) return String(window.__pokeidleDeckVersion);
    if (document.getElementById('deck-ao2') || window.deckHistorico || globalThis.__pokeidleRmtAuto) return 'demo3';
    return 'demo2';
  }

  function lerHeapMb() {
    const mem = performance?.memory;
    if (!mem || !Number.isFinite(mem.usedJSHeapSize)) return null;
    return arredondar(mem.usedJSHeapSize / (1024 * 1024), 1);
  }

  function carregarStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { versao: 1, baseline: '', snapshots: {} };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { versao: 1, baseline: '', snapshots: {} };
      return {
        versao: 1,
        baseline: typeof parsed.baseline === 'string' ? parsed.baseline : '',
        snapshots: parsed.snapshots && typeof parsed.snapshots === 'object' ? parsed.snapshots : {}
      };
    } catch {
      return { versao: 1, baseline: '', snapshots: {} };
    }
  }

  function salvarStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch { }
  }

  const fmtNum = (n, casas = 1) => Number(n || 0).toFixed(casas).replace('.', ',');
  const fmtSinal = (n, casas = 1) => (n > 0 ? '+' : '') + fmtNum(n, casas);

  const host = document.createElement('div');
  host.id = 'deck-fps';
  document.documentElement.append(host);

  const ui = host.attachShadow({ mode: 'open' });
  ui.innerHTML = `<style>
    :host{--bg:#0c121b;--bg2:#121b28;--bg3:#182436;--bd:#243347;--bd2:#344a66;--tx:#e6eef8;--tx2:#8fa4be;--ac:#5eead4;--acbg:#112e2e;--actx:#072623;--ok:#4ade80;--warn:#fbbf24;--err:#f87171}
    *{box-sizing:border-box}[hidden]{display:none!important}
    button,input,select{font:600 12px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg2);color:var(--tx);border:1px solid var(--bd);border-radius:6px;padding:5px 8px}
    input[type=text]{font-weight:400;background:#090f18;min-width:0}
    button,select{cursor:pointer}
    button:hover,select:hover{background:var(--bg3);border-color:var(--bd2)}
    #abrir{position:fixed;right:8px;bottom:72%;z-index:2147483500;display:inline-flex;align-items:center;gap:6px;background:var(--bg);color:var(--tx);border:1px solid #2b4a4b;border-radius:999px;padding:7px 11px;box-shadow:0 3px 10px #0008;font:700 11.5px/1 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;contain:layout style paint}
    #abrir:hover{background:var(--bg2);border-color:var(--ac)}
    .dot{width:7px;height:7px;border-radius:50%;background:#5c728f;flex:none;display:inline-block}
    .dot.ok{background:var(--ok)}.dot.warn{background:var(--warn)}.dot.err{background:var(--err)}
    section{position:fixed;right:8px;top:5vh;z-index:2147483645;width:min(372px,calc(100vw - 16px));max-height:88vh;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:11px;background:var(--bg);color:var(--tx);border:1px solid var(--bd2);border-radius:10px;box-shadow:0 4px 14px #0008;font:12px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;contain:layout style paint;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
    header,.row,footer{display:flex;align-items:center;gap:6px;justify-content:space-between}
    header{padding-bottom:7px;border-bottom:1px solid var(--bd)}
    .hd-l{display:flex;align-items:center;gap:6px;min-width:0}
    header strong{font-size:13px;white-space:nowrap}
    .tag{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;padding:2px 6px;border-radius:4px;background:var(--acbg);color:var(--ac);border:1px solid #1f4f4d}
    #fechar{padding:3px 7px;line-height:1;font-size:14px;color:var(--tx2);background:transparent;border-color:transparent}
    #fechar:hover{color:var(--tx);background:var(--bg2);border-color:var(--bd)}
    .kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
    .kpi{background:var(--bg2);border:1px solid var(--bd);border-radius:6px;padding:5px 7px}
    .kpi span{display:block;font-size:9.5px;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em}
    .kpi b{font-size:12.5px;font-weight:700;color:var(--tx)}
    .kpi small{display:block;font-size:10px;color:var(--tx2)}
    .card{background:var(--bg2);border:1px solid var(--bd);border-radius:7px;padding:7px 8px}
    .card-hd{display:flex;justify-content:space-between;align-items:center;font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em;margin-bottom:5px}
    .spark{display:grid;grid-template-columns:repeat(30,1fr);align-items:end;gap:2px;height:40px;padding:4px 4px 2px;background:#080d14;border:1px solid var(--bd);border-radius:5px}
    .spark i{display:block;min-height:2px;height:2px;border-radius:1px;background:#243347}
    .spark i[data-lv="ok"]{background:var(--ok)}
    .spark i[data-lv="warn"]{background:var(--warn)}
    .spark i[data-lv="err"]{background:var(--err)}
    .delta{font-size:11.5px;font-weight:600;padding:5px 7px;border-radius:5px;background:#080d14;border:1px solid var(--bd);color:var(--tx2);margin-bottom:6px}
    .delta.pos{color:var(--ok);border-color:#1f4d32;background:#102419}
    .delta.neg{color:var(--err);border-color:#5b262a;background:#231316}
    .ver-ctrl{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .ver-ctrl label{display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--tx2)}
    .tbl-wrap{max-height:120px;overflow:auto;border:1px solid var(--bd);border-radius:6px;background:#080d14;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
    table{width:100%;border-collapse:collapse;font-size:11px}
    th,td{padding:4px 6px;border-bottom:1px solid #182334;text-align:right;white-space:nowrap}
    th:first-child,td:first-child{text-align:left}
    th{position:sticky;top:0;background:var(--bg2);color:var(--tx2);font-size:9.5px;text-transform:uppercase}
    tbody tr{content-visibility:auto;contain-intrinsic-size:auto 24px}
    tbody tr:last-child td{border-bottom:0}
    .bt-del{padding:1px 5px;font-size:10.5px;color:var(--tx2);background:transparent;border-color:transparent}
    .bt-del:hover{color:var(--err);background:#231316;border-color:#5b262a}
    .btn-prim{background:var(--ac);color:var(--actx);border-color:var(--ac);font-weight:700}
    .btn-prim:hover{background:#7df3df;border-color:#7df3df}
    footer{flex-wrap:wrap}
    footer button{flex:1;white-space:nowrap}
    .meta{font-size:10px;color:var(--tx2);text-align:right}
  </style>
  <button id="abrir" title="Monitor de FPS e ganho entre versões"><span class="dot" id="dot-btn"></span><span id="pill-txt">-- FPS</span></button>
  <section hidden>
    <header>
      <div class="hd-l"><span class="dot" id="dot-hdr"></span><strong>FPS · Monitor</strong><span id="ver-tag" class="tag">demo3</span></div>
      <button id="fechar" aria-label="Fechar">×</button>
    </header>
    <div class="kpis">
      <div class="kpi"><span>FPS Atual</span><b id="k-fps">--</b><small id="k-avg">méd --</small></div>
      <div class="kpi"><span>1% Low</span><b id="k-low">--</b><small id="k-amostras">0 frames</small></div>
      <div class="kpi"><span>Frame (ms)</span><b id="k-ft">--</b><small id="k-p95">P95 --</small></div>
      <div class="kpi"><span>Jank &gt;33ms</span><b id="k-j33">--</b><small id="k-j50">&gt;50ms --</small></div>
      <div class="kpi"><span>JS Heap</span><b id="k-heap">N/D</b><small>memória</small></div>
      <div class="kpi"><span>Status</span><b id="k-st">Ativo</b><small id="k-hz">1 Hz UI</small></div>
    </div>
    <div class="card">
      <div class="card-hd"><span>Histórico 30s (FPS)</span><span id="spark-meta">0–60+</span></div>
      <div class="spark" id="spark"></div>
    </div>
    <div class="card">
      <div class="card-hd"><span>Comparativo de Versões</span><span id="cmp-base">sem baseline</span></div>
      <div class="delta" id="cmp-delta">Salve um baseline para comparar o ganho de FPS.</div>
      <div class="ver-ctrl">
        <label>Tag atual<input id="in-versao" type="text" maxlength="24"></label>
        <label>Baseline<select id="sel-base"><option value="">Automático</option></select></label>
      </div>
    </div>
    <div class="tbl-wrap">
      <table><thead><tr><th>Versão</th><th>Méd</th><th>1%Low</th><th>P95</th><th>Jank</th><th></th></tr></thead><tbody id="tb-snaps"></tbody></table>
    </div>
    <footer>
      <button id="btn-base" class="btn-prim">Salvar Baseline</button>
      <button id="btn-rst">Resetar</button>
      <button id="btn-exp">Exportar JSON</button>
    </footer>
    <div class="meta" id="msg-meta">Pausa automaticamente em abas ocultas.</div>
  </section>`;

  const $ = (s) => ui.querySelector(s);
  const sec = $('section');
  const btnAbrir = $('#abrir');
  const dotBtn = $('#dot-btn');
  const dotHdr = $('#dot-hdr');
  const pillTxt = $('#pill-txt');
  const sparkEl = $('#spark');
  const inVersao = $('#in-versao');
  const selBase = $('#sel-base');
  const tbSnaps = $('#tb-snaps');
  const msgMeta = $('#msg-meta');

  // Pre-build 30 sparkline bars once with DocumentFragment
  const barras = [];
  {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < MAX_HIST_SEG; i++) {
      const b = document.createElement('i');
      barras.push(b);
      frag.append(b);
    }
    sparkEl.replaceChildren(frag);
  }

  let versaoAtual = detectarVersao();
  inVersao.value = versaoAtual;
  $('#ver-tag').textContent = versaoAtual;

  let store = carregarStore();
  let buf = new Float64Array(MAX_AMOSTRAS);
  let bufIdx = 0;
  let bufLen = 0;
  let hist30s = [];
  let fpsAtual = 0;
  let framesSeg = 0;
  let tempoSeg = 0;
  let ultimoFrame = 0;
  let ultimoRender = 0;
  let rafId = 0;
  let destruido = false;

  function obterAmostras() {
    if (bufLen < MAX_AMOSTRAS) return buf.subarray(0, bufLen);
    return buf;
  }

  function resolverBaselineKey() {
    const keys = Object.keys(store.snapshots);
    if (!keys.length) return '';
    if (store.baseline && store.snapshots[store.baseline]) return store.baseline;
    const outras = keys.filter((k) => k !== versaoAtual);
    if (outras.length) {
      outras.sort((a, b) => (store.snapshots[b].salvoEm || 0) - (store.snapshots[a].salvoEm || 0));
      return outras[0];
    }
    return keys[0];
  }

  function snapshotAtual() {
    const resumo = resumirAmostras(obterAmostras());
    return {
      versao: versaoAtual,
      ...resumo,
      heapMb: lerHeapMb()
    };
  }

  function estado() {
    const atual = snapshotAtual();
    const baseKey = resolverBaselineKey();
    const baseline = baseKey ? store.snapshots[baseKey] : null;
    const comparacao = compararVersoes(atual, baseline);
    return {
      versao: versaoAtual,
      ativo: !destruido,
      pausado: document.hidden,
      fpsAtual: arredondar(fpsAtual, 1),
      resumo: atual,
      heapMb: atual.heapMb,
      hist30s: hist30s.slice(),
      baseline,
      comparacao,
      snapshots: { ...store.snapshots }
    };
  }

  function renderSnapshots() {
    const keys = Object.keys(store.snapshots);
    const baseKey = resolverBaselineKey();

    const fragSel = document.createDocumentFragment();
    const optAuto = document.createElement('option');
    optAuto.value = '';
    optAuto.textContent = 'Automático';
    fragSel.append(optAuto);
    for (const k of keys) {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = k;
      fragSel.append(o);
    }
    selBase.replaceChildren(fragSel);
    selBase.value = store.baseline && store.snapshots[store.baseline] ? store.baseline : '';

    const fragTb = document.createDocumentFragment();
    if (!keys.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.style.textAlign = 'center';
      td.style.color = '#8fa4be';
      td.textContent = 'Nenhum snapshot salvo.';
      tr.append(td);
      fragTb.append(tr);
    } else {
      for (const k of keys) {
        const s = store.snapshots[k];
        const tr = document.createElement('tr');
        const tdV = document.createElement('td');
        tdV.textContent = k + (k === baseKey ? ' ★' : '');
        const tdM = document.createElement('td');
        tdM.textContent = fmtNum(s.fpsMedio, 1);
        const tdL = document.createElement('td');
        tdL.textContent = fmtNum(s.fps1Low, 1);
        const tdP = document.createElement('td');
        tdP.textContent = fmtNum(s.p95Ms, 1) + 'ms';
        const tdJ = document.createElement('td');
        tdJ.textContent = fmtNum(s.jank33Pct, 1) + '%';
        const tdA = document.createElement('td');
        const bt = document.createElement('button');
        bt.className = 'bt-del';
        bt.textContent = '×';
        bt.title = 'Remover snapshot ' + k;
        bt.onclick = () => {
          delete store.snapshots[k];
          if (store.baseline === k) store.baseline = '';
          salvarStore(store);
          renderSnapshots();
          pintarPainel();
        };
        tdA.append(bt);
        tr.append(tdV, tdM, tdL, tdP, tdJ, tdA);
        fragTb.append(tr);
      }
    }
    tbSnaps.replaceChildren(fragTb);
  }

  function pintarPainel() {
    if (sec.hidden || document.hidden) return;
    const st = estado();
    const r = st.resumo;
    const lv = r.amostras ? nivelFps(st.fpsAtual || r.fpsMedio) : '';
    const dotCls = lv ? 'dot ' + lv : 'dot';
    if (dotHdr.className !== dotCls) dotHdr.className = dotCls;

    $('#ver-tag').textContent = versaoAtual;
    $('#k-fps').textContent = r.amostras ? fmtNum(st.fpsAtual, 1) : '--';
    $('#k-avg').textContent = 'méd ' + (r.amostras ? fmtNum(r.fpsMedio, 1) : '--');
    $('#k-low').textContent = r.amostras ? fmtNum(r.fps1Low, 1) : '--';
    $('#k-amostras').textContent = r.amostras + ' frames';
    $('#k-ft').textContent = r.amostras ? fmtNum(r.frameMedioMs, 2) : '--';
    $('#k-p95').textContent = 'P95 ' + (r.amostras ? fmtNum(r.p95Ms, 1) + 'ms' : '--');
    $('#k-j33').textContent = r.amostras ? fmtNum(r.jank33Pct, 1) + '%' : '--';
    $('#k-j50').textContent = '>50ms ' + (r.amostras ? fmtNum(r.jank50Pct, 1) + '%' : '--');
    $('#k-heap').textContent = st.heapMb != null ? fmtNum(st.heapMb, 1) + ' MB' : 'N/D';
    $('#k-st').textContent = st.pausado ? 'Pausado' : 'Ativo';

    // Update sparkline bars in-place (zero DOM creation)
    const maxEscala = Math.max(60, ...hist30s);
    const offset = MAX_HIST_SEG - hist30s.length;
    for (let i = 0; i < MAX_HIST_SEG; i++) {
      const bar = barras[i];
      if (i < offset) {
        bar.style.height = '2px';
        bar.dataset.lv = '';
      } else {
        const v = hist30s[i - offset];
        const pct = Math.max(6, Math.min(100, Math.round((v / maxEscala) * 100)));
        bar.style.height = pct + '%';
        bar.dataset.lv = nivelFps(v);
      }
    }
    $('#spark-meta').textContent = hist30s.length ? '0–' + Math.round(maxEscala) + ' FPS' : 'aguardando…';

    const cmp = st.comparacao;
    const cmpEl = $('#cmp-delta');
    if (cmp.disponivel) {
      $('#cmp-base').textContent = 'vs ' + cmp.versaoBase;
      const sinalFps = fmtSinal(cmp.deltaFps, 1);
      const sinalPct = fmtSinal(cmp.deltaFpsPct, 1);
      const sinalP95 = fmtSinal(cmp.deltaP95Ms, 1);
      const heapTxt = cmp.deltaHeapMb != null ? ' · ' + fmtSinal(cmp.deltaHeapMb, 1) + ' MB' : '';
      cmpEl.textContent = `${sinalFps} FPS (${sinalPct}%) · ${sinalP95} ms P95${heapTxt}`;
      cmpEl.className = 'delta ' + (cmp.deltaFps > 0.5 ? 'pos' : cmp.deltaFps < -0.5 ? 'neg' : '');
    } else {
      $('#cmp-base').textContent = st.baseline ? 'coletando…' : 'sem baseline';
      cmpEl.textContent = st.baseline
        ? 'Aguardando frames desta sessão para comparar com ' + st.baseline.versao + '.'
        : 'Salve um baseline para comparar o ganho de FPS entre versões.';
      cmpEl.className = 'delta';
    }
  }

  function atualizarPilula() {
    const txt = bufLen ? Math.round(fpsAtual) + ' FPS' : '-- FPS';
    if (pillTxt.textContent !== txt) pillTxt.textContent = txt;
    const cls = bufLen ? 'dot ' + nivelFps(fpsAtual) : 'dot';
    if (dotBtn.className !== cls) dotBtn.className = cls;
  }

  function onFrame(now) {
    rafId = 0;
    if (destruido || document.hidden) {
      ultimoFrame = 0;
      return;
    }

    if (ultimoFrame > 0) {
      const dt = now - ultimoFrame;
      if (dt > 0 && dt < MAX_DT_MS) {
        buf[bufIdx] = dt;
        bufIdx = (bufIdx + 1) % MAX_AMOSTRAS;
        if (bufLen < MAX_AMOSTRAS) bufLen++;
        framesSeg++;
        tempoSeg += dt;
      }
    }
    ultimoFrame = now;

    if (!ultimoRender) ultimoRender = now;
    if (now - ultimoRender >= 1000) {
      if (tempoSeg > 0 && framesSeg > 0) {
        fpsAtual = (framesSeg * 1000) / tempoSeg;
        hist30s.push(arredondar(fpsAtual, 1));
        if (hist30s.length > MAX_HIST_SEG) hist30s.shift();
      }
      framesSeg = 0;
      tempoSeg = 0;
      ultimoRender = now;
      atualizarPilula();
      if (!sec.hidden) pintarPainel();
    }

    rafId = requestAnimationFrame(onFrame);
  }

  function iniciarLoop() {
    if (destruido || document.hidden || rafId) return;
    ultimoFrame = 0;
    ultimoRender = 0;
    rafId = requestAnimationFrame(onFrame);
  }

  function pararLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    ultimoFrame = 0;
  }

  function resetar() {
    buf = new Float64Array(MAX_AMOSTRAS);
    bufIdx = 0;
    bufLen = 0;
    hist30s = [];
    fpsAtual = 0;
    framesSeg = 0;
    tempoSeg = 0;
    ultimoFrame = 0;
    ultimoRender = 0;
    atualizarPilula();
    pintarPainel();
    msgMeta.textContent = 'Amostras da sessão zeradas.';
  }

  function registrarVersao(tag, definirComoBaseline = true) {
    const chave = String(tag || versaoAtual || 'demo3').trim().slice(0, 24) || 'demo3';
    const snap = {
      ...snapshotAtual(),
      versao: chave,
      salvoEm: Date.now()
    };
    if (!snap.amostras) {
      msgMeta.textContent = 'Aguarde 1–2 segundos de frames antes de salvar.';
      return null;
    }
    store.snapshots[chave] = snap;
    if (definirComoBaseline) store.baseline = chave;
    salvarStore(store);
    renderSnapshots();
    pintarPainel();
    msgMeta.textContent = `Baseline "${chave}" salvo (${fmtNum(snap.fpsMedio, 1)} FPS méd · ${snap.amostras} frames).`;
    return snap;
  }

  function exportar() {
    const payload = {
      geradoEm: new Date().toISOString(),
      host: location.hostname,
      ...estado()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deck-fps-${versaoAtual}-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    msgMeta.textContent = 'Relatório JSON exportado.';
    return payload;
  }

  function onVisibilityChange() {
    if (document.hidden) {
      pararLoop();
    } else {
      iniciarLoop();
      if (!sec.hidden) pintarPainel();
    }
  }

  function abrir() {
    sec.hidden = false;
    btnAbrir.hidden = true;
    renderSnapshots();
    pintarPainel();
  }

  function fechar() {
    sec.hidden = true;
    btnAbrir.hidden = false;
  }

  function destruir() {
    destruido = true;
    pararLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    host.remove();
    if (window.deckFps) delete window.deckFps;
  }

  btnAbrir.onclick = abrir;
  $('#fechar').onclick = fechar;
  $('#btn-base').onclick = () => registrarVersao(inVersao.value || versaoAtual, true);
  $('#btn-rst').onclick = resetar;
  $('#btn-exp').onclick = exportar;
  inVersao.addEventListener('change', () => {
    const v = inVersao.value.trim().slice(0, 24);
    if (v) {
      versaoAtual = v;
      $('#ver-tag').textContent = versaoAtual;
      pintarPainel();
    }
  });
  selBase.addEventListener('change', () => {
    store.baseline = selBase.value;
    salvarStore(store);
    renderSnapshots();
    pintarPainel();
  });

  host.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape' && !sec.hidden) fechar();
  });
  host.addEventListener('keyup', (e) => e.stopPropagation());
  document.addEventListener('visibilitychange', onVisibilityChange);

  window.deckFps = { estado, resetar, registrarVersao, exportar, destruir };
  renderSnapshots();
  iniciarLoop();
})();
