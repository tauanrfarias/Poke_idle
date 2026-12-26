(() => {
  'use strict';
  function projetar(l, taxa, aoe) {
    const onda = Number(l.onda ?? l.hunt?.totalSpawns);
    const fora = [l.regiao,l.hunt?.area,l.slug].some(s => /outland/i.test(s));
    const motivo = fora ? 'Outland' : aoe ? 'AoE equipado' : onda === 1 ? 'Alvo único' : '';
    // Um par útil economiza um ciclo de combate. Não encurtar caminhada ou respawn.
    const pares = onda > 0 ? Math.floor(onda/2)/onda : 0.5;
    const ciclo = 3600/l.kph;
    const combate = Math.min(ciclo,Math.max(0,l.ttk || 0));
    const ganho = motivo ? 1 : ciclo/(ciclo - combate*pares*taxa);
    return {...l, motivo, ganho};
  }
  function contar(s,m) {
    let mortes = 0;
    for (const x of m.mobs ?? []) {
      if(x.s == null || x.bn || x.ti !== undefined || x.cura || x.tm || x.depot || x.tr) continue;
      if(x.x && s.vivos.get(x.s)) mortes++;
      if(x.x || x.x === false || !s.vivos.has(x.s)) s.vivos.set(x.s,!x.x);
    }
    for(const id of m.fora ?? []) s.vivos.delete(id);
    s.total += mortes;
    if(mortes >= 2) s.grupos++;
  }
  if(typeof document === 'undefined') { module.exports = {projetar,contar}; return; }
  if(window !== top || location.hostname !== 'pokeidle.io' || document.getElementById('deck-ao2')) return;
  const host = document.createElement('div');
  host.id = 'deck-ao2';
  document.documentElement.append(host);
  const ui = host.attachShadow({mode:'open'});
  ui.innerHTML = `<style>
  :host{--bg:#0c121b;--bg2:#121b28;--bg3:#182436;--bd:#243347;--bd2:#344a66;--tx:#e6eef8;--tx2:#8fa4be;--ac:#5eead4;--acbg:#112e2e;--ok:#4ade80}
  *{box-sizing:border-box}[hidden]{display:none!important}
  button,input,select{font:600 12px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--tx);background:var(--bg2);border:1px solid var(--bd);padding:6px 8px;border-radius:6px}
  button,select{cursor:pointer}button:hover,select:hover{background:var(--bg3);border-color:var(--bd2)}
  input[type=search]{font-weight:400;min-width:110px;flex:1}
  input[type=search]::placeholder{color:#6d829d}
  #abrir{position:fixed;right:8px;bottom:32%;z-index:2147483500;display:inline-flex;align-items:center;gap:6px;background:var(--bg);color:var(--tx);border:1px solid #2b4a4b;border-radius:999px;padding:7px 12px;box-shadow:0 3px 10px #0008;contain:layout style paint}
  #abrir:hover{background:var(--bg2);border-color:var(--ac)}
  .dot{width:7px;height:7px;border-radius:50%;background:var(--ac);flex:none}
  section{position:fixed;right:8px;top:5vh;z-index:2147483645;width:min(580px,calc(100vw - 16px));max-height:88vh;display:flex;flex-direction:column;gap:8px;padding:11px;background:var(--bg);color:var(--tx);border:1px solid var(--bd2);border-radius:10px;box-shadow:0 4px 14px #0008;font:12px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;contain:layout style paint}
  header,nav,.ctrl,.foot{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  header{justify-content:space-between;padding-bottom:7px;border-bottom:1px solid var(--bd)}
  .hd-l{display:flex;align-items:center;gap:6px;min-width:0;flex:1}
  header strong{font-size:13px;white-space:nowrap}
  #ativo{font-size:11px;font-weight:600;padding:2px 7px;border-radius:4px;background:var(--bg2);border:1px solid var(--bd);color:var(--ac);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:260px}
  #ativo:empty{display:none}
  .hd-r{display:flex;align-items:center;gap:4px}
  .ic{padding:3px 7px;line-height:1;font-size:13px;color:var(--tx2);background:transparent;border-color:transparent}
  .ic:hover{color:var(--tx);background:var(--bg2);border-color:var(--bd)}
  .ajuda{padding:7px 9px;background:var(--bg2);border:1px solid var(--bd);border-radius:6px;color:var(--tx2);font-size:11px;line-height:1.45}
  .ajuda p{margin:0 0 4px}.ajuda p:last-child{margin:0}
  .ctrl{justify-content:space-between;padding:6px 8px;background:var(--bg2);border:1px solid var(--bd);border-radius:6px}
  .ctrl label{display:flex;align-items:center;gap:8px;flex:1;color:var(--tx2);font-size:11.5px}
  input[type=range]{flex:1;max-width:160px;accent-color:var(--ac);padding:0;border:0;background:transparent}
  .ctrl b{color:var(--ac);font-size:12px;min-width:34px;text-align:right}
  output{display:block;padding:6px 8px;background:#080d14;border:1px solid var(--bd);border-radius:6px;color:var(--ac);font-size:11.5px}
  output[data-idle="1"]{color:var(--tx2)}
  article{overflow:auto;max-height:46vh;border:1px solid var(--bd);border-radius:7px;background:#090f18;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
  table{width:100%;border-collapse:collapse}
  th,td{text-align:right;border-bottom:1px solid #182334;padding:6px 8px;white-space:nowrap}
  th:first-child,td:first-child{text-align:left;white-space:normal}
  th{position:sticky;top:0;background:var(--bg2);color:var(--tx2);font-size:10.5px;text-transform:uppercase;letter-spacing:.03em;z-index:1;border-bottom-color:var(--bd)}
  tbody tr{content-visibility:auto;contain-intrinsic-size:auto 34px}
  tbody tr:hover{background:var(--bg3)}
  tbody tr:last-child td{border-bottom:0}
  small{display:block;color:var(--tx2);font-size:10.5px}
  td:nth-child(3){color:var(--ac);font-weight:700}
  .gn{display:inline-block;padding:1px 5px;border-radius:4px;font-size:11px;font-weight:700;background:var(--acbg);color:var(--ok);border:1px solid #1d4a3a}
  .gn.zero{background:transparent;color:var(--tx2);border-color:transparent;font-weight:500}
  .foot{justify-content:space-between;font-size:10.5px;color:var(--tx2)}
  a{color:var(--ac);text-decoration:none;font-weight:600}a:hover{text-decoration:underline}
  </style><button id="abrir"><span class="dot"></span>AO2</button><section hidden>
  <header><div class="hd-l"><span class="dot"></span><strong>Hunts · AO2</strong><span id="ativo"></span></div>
  <div class="hd-r"><button id="btn-ajuda" class="ic" title="Como funciona" aria-label="Ajuda">?</button><button id="fechar" class="ic" aria-label="Fechar">×</button></div></header>
  <div id="ajuda" class="ajuda" hidden>
    <p>Simulação para o inicial com 150.000 abates (sem validar desbloqueio). Base do /hunt nas áreas liberadas; AO2 não acumula com AoE.</p>
    <p>Cada par de selvagens vizinhos aproveitado poupa o combate de um alvo; deslocamento e espera permanecem iguais.</p>
  </div>
  <nav><select aria-label="Ordenar por"><option value="xpPokemonH">XP Pokémon/h</option><option value="xpTreinadorH">XP treinador/h</option><option value="ouroH">Ouro/h</option><option value="kph">Abates/h</option></select>
  <input type="search" placeholder="Filtrar hunt…" aria-label="Filtrar hunt"><button id="atualizar">Atualizar</button></nav>
  <div class="ctrl"><label>Pares aproveitados <input type="range" min="0" max="100" step="5" value="50"></label><b>50%</b></div>
  <output data-idle="1">Entre numa hunt para iniciar a medição.</output>
  <article><table><thead><tr><th>Hunt</th><th>Base/h</th><th>Com AO2/h</th><th>Ganho</th></tr></thead><tbody></tbody></table></article>
  <div class="foot"><span>Abates no mesmo evento não comprovam golpe duplo.</span><a href="https://pokeidleguide.io/#guias" target="_blank" rel="noopener">Guia ↗</a></div></section>`;
  const $ = q => ui.querySelector(q);
  const painel = $('section'), btnAbrir = $('#abrir'), out = $('output'), body = $('tbody');
  const sel = $('select'), range = $('[type=range]'), search = $('[type=search]'), pct = $('.ctrl b'), ativoEl = $('#ativo');
  const fmt = n => Math.round(n).toLocaleString('pt-BR');
  let dados, sessao, ativo, motor, seq = 0, rafId = 0, timerMedir = 0, timerCon = 0;

  function conectar(){
    const p = window.__pokeidleHunt;
    if(!p?.on || motor === p) return Boolean(motor);
    motor = p;
    if(timerCon){ clearInterval(timerCon); timerCon = 0; }
    p.on('estado', e => {
      if(ativo !== undefined && e.activeId !== ativo){
        sessao = null;
        if(!painel.hidden) atualizar();
      }
      ativo = e.activeId;
    });
    p.on('campo.init', m => {
      sessao = null;
      if(!m.slug || m.centro || m.pvp || m.casa != null) return;
      sessao = {slug:m.slug,inicio:Date.now(),vivos:new Map(),total:0,grupos:0};
      contar(sessao,m);
    });
    p.on('campo', m => { if(sessao) contar(sessao,m); });
    return true;
  }

  function medir(){
    if(document.hidden) return;
    const s = sessao;
    if(!s) {
      out.dataset.idle = '1';
      out.textContent = 'Entre numa hunt para iniciar a medição.';
      return;
    }
    const seg = Math.floor((Date.now() - s.inicio) / 1000);
    out.dataset.idle = '0';
    out.textContent = s.slug + ' · ' + seg + 's · ' + s.total + ' abates · ' + s.grupos + ' duplos · ' + (seg >= 60 ? fmt(s.total * 3600 / seg) + '/h' : 'ritmo após 1 min');
  }

  function desenhar(){
    rafId = 0;
    const taxa = Number(range.value) / 100;
    pct.textContent = Math.round(taxa * 100) + '%';
    const chave = sel.value, busca = search.value.trim().toLowerCase();
    if(!dados) { body.replaceChildren(); return; }
    const aoeGlobal = dados.aoe || dados.pokemon.tmAoe;
    const linhas = dados.linhas
      .filter(l => l.liberada !== false && !l.inviavel && l.kph > 0 && Number.isFinite(l[chave]) && (!busca || (l.nome + ' ' + l.slug).toLowerCase().includes(busca)))
      .map(l => projetar(l, taxa, aoeGlobal || l.aoe))
      .sort((a, b) => b[chave] * b.ganho - a[chave] * a.ganho);

    const frag = document.createDocumentFragment();
    if(!linhas.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = 4;
      td.textContent = 'Nenhuma hunt encontrada.';
      tr.append(td);
      frag.append(tr);
    } else {
      for(const l of linhas){
        const tr = document.createElement('tr');
        const nome = document.createElement('td');
        nome.textContent = l.nome || l.slug;
        const detalhe = document.createElement('small');
        detalhe.textContent = l.motivo || 'Nv. ' + l.nivel;
        nome.append(detalhe);

        const cBase = document.createElement('td');
        cBase.textContent = fmt(l[chave]);
        const cAo2 = document.createElement('td');
        cAo2.textContent = fmt(l[chave] * l.ganho);
        const cGanho = document.createElement('td');
        const badge = document.createElement('span');
        const ganhoPct = (l.ganho - 1) * 100;
        badge.className = ganhoPct > 0.05 ? 'gn' : 'gn zero';
        badge.textContent = '+' + ganhoPct.toFixed(1).replace('.', ',') + '%';
        cGanho.append(badge);

        tr.append(nome, cBase, cAo2, cGanho);
        frag.append(tr);
      }
    }
    body.replaceChildren(frag);
  }

  function agendarDesenho(){
    if(!rafId) rafId = requestAnimationFrame(desenhar);
  }

  async function atualizar(){
    const id = ++seq;
    dados = null; desenhar(); medir();
    ativoEl.textContent = 'Calculando…';
    try {
      conectar();
      const c = motor?.calculo;
      let r;
      if(c?.pronto()){
        const jogo = await motor.carregarJogo(), pk = c.pkAtivo();
        r = motor.engine.analisar(pk, c.contexto(jogo, pk), {...c.opcoes(), soLiberadas:true});
      } else r = await motor?.analisarAtivo?.({soLiberadas:true});
      if(id !== seq) return;
      if(!r?.pokemon) throw Error('Ative /hunt ou Auto Hunt e clique em Atualizar.');
      dados = r;
      ativoEl.textContent = (r.especie?.nome || r.especie?.name || r.pokemon.nome || 'Ativo') + ' · Nv. ' + r.pokemon.level;
      desenhar();
    } catch(e){ if(id === seq) ativoEl.textContent = e.message; }
  }

  function abrir(){
    painel.hidden = false;
    btnAbrir.hidden = true;
    atualizar();
    if(!timerMedir) timerMedir = setInterval(medir, 1000);
  }

  function fechar(){
    painel.hidden = true;
    btnAbrir.hidden = false;
    if(rafId){ cancelAnimationFrame(rafId); rafId = 0; }
    if(timerMedir){ clearInterval(timerMedir); timerMedir = 0; }
  }

  btnAbrir.onclick = abrir;
  $('#fechar').onclick = fechar;
  $('#btn-ajuda').onclick = () => { const a = $('#ajuda'); a.hidden = !a.hidden; };
  $('#atualizar').onclick = atualizar;
  sel.addEventListener('change', desenhar);
  range.addEventListener('input', agendarDesenho);
  search.addEventListener('input', agendarDesenho);
  ui.addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Escape' && !painel.hidden) fechar(); });
  ui.addEventListener('keyup', e => e.stopPropagation());
  if(!conectar()) timerCon = setInterval(conectar, 2000);
})();
