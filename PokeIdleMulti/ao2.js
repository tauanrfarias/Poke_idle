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
  *{box-sizing:border-box}button,input,select{font:inherit;color:inherit;background:#202f45;border:1px solid #41516a;padding:6px 9px;border-radius:7px}
  button,select{cursor:pointer}button:hover{background:#34526c}
  #abrir,section{position:fixed;z-index:2147483500;font:13px/1.45 system-ui;color:#edf5ff}
  #abrir{right:8px;bottom:32%;font-weight:750;color:#71f4cd;border-color:#368f80}
  section{right:6px;top:5vh;width:min(640px,calc(100vw - 12px));max-height:90vh;overflow:auto;padding:14px;background:#101928;border:1px solid #41516a;border-radius:14px;box-shadow:0 12px 50px #0009}
  header,nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header{justify-content:space-between;font-size:16px}
  p{color:#aabbd3;margin:9px 0;font-size:12px}output{display:block;color:#71f4cd;margin:10px 0}
  input[type=search]{width:130px}input[type=range]{width:110px;vertical-align:middle;accent-color:#71f4cd}
  table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
  th,td{text-align:right;border-bottom:1px solid #28374d;padding:7px 4px;white-space:nowrap}
  th:first-child,td:first-child{text-align:left;white-space:normal}th,small{color:#aabbd3}small{display:block}
  td:nth-child(3){color:#71f4cd;font-weight:bold}article{overflow:auto;max-height:44vh}th{position:sticky;top:0;background:#18253a}
  </style><button id="abrir">AO2</button><section hidden>
  <header><strong>Hunts · Simulador AO2</strong><button id="fechar" aria-label="Fechar">×</button></header>
  <p>Para o inicial com 150.000 abates. Confira o desbloqueio na ficha. Simulação para o Pokémon ativo, sem validar o desbloqueio.</p>
  <nav><select aria-label="Ordenar por"><option value="xpPokemonH">XP Pokémon/h</option><option value="xpTreinadorH">XP treinador/h</option><option value="ouroH">Ouro/h</option><option value="kph">Abates/h</option></select>
  <input type="search" placeholder="Filtrar hunt" aria-label="Filtrar hunt"><button id="atualizar">Atualizar</button></nav>
  <p><label>Pares aproveitados <input type="range" min="0" max="100" step="5" value="50"> <b></b></label><br>
  Hipótese ajustável. Cada par de selvagens vizinhos aproveitado poupa o combate de um alvo. Deslocamento e espera ficam iguais. Sem tempo de combate, o ganho estimado é zero.</p>
  <strong id="ativo"></strong><output></output>
  <article><table><thead><tr><th>Hunt</th><th>Base/h</th><th>Com AO2/h</th><th>Ganho</th></tr></thead><tbody></tbody></table></article>
  <p>Base do /hunt nas áreas liberadas. AO2 não acumula com AoE nesta simulação. Abates no mesmo evento não comprovam um golpe duplo.</p>
  <a style="color:#71f4cd" href="https://pokeidleguide.io/#guias" target="_blank" rel="noopener">Guia</a></section>`;
  const $ = q => ui.querySelector(q);
  const painel = $('section'), fmt = n => Math.round(n).toLocaleString('pt-BR');
  let dados, sessao, ativo, motor, seq=0;
  function conectar(){
    const p = window.__pokeidleHunt;
    if(!p?.on || motor === p) return;
    motor=p;
    p.on('estado', e=>{
      if(ativo !== undefined && e.activeId !== ativo){
        sessao=null;
        if(!painel.hidden) atualizar();
      }
      ativo=e.activeId;
    });
    p.on('campo.init', m=>{
      sessao=null;
      if(!m.slug || m.centro || m.pvp || m.casa != null) return;
      sessao={slug:m.slug,inicio:Date.now(),vivos:new Map(),total:0,grupos:0};
      contar(sessao,m);
    });
    p.on('campo', m=>{if(sessao) contar(sessao,m)});
  }
  function medir(){
    const s=sessao;
    if(!s) { $('output').textContent='Entre numa hunt para iniciar a medição.'; return; }
    const seg=Math.floor((Date.now()-s.inicio)/1000);
    $('output').textContent=s.slug+' · '+seg+' s · '+s.total+' abates · '+s.grupos+' eventos com 2+ abates · '+(seg>=60 ? fmt(s.total*3600/seg)+' abates/h observados' : 'ritmo após 1 min');
  }
  function desenhar(){
    const taxa=Number($('[type=range]').value)/100;
    $('b').textContent=Math.round(taxa*100)+'%';
    const body=$('tbody'), chave=$('select').value, busca=$('[type=search]').value.trim().toLowerCase();
    body.replaceChildren();
    if(!dados) return;
    const linhas=dados.linhas.filter(l=>l.liberada!==false && !l.inviavel && l.kph>0 && Number.isFinite(l[chave]) && (l.nome+' '+l.slug).toLowerCase().includes(busca))
      .map(l=>projetar(l,taxa,dados.aoe || dados.pokemon.tmAoe || l.aoe))
      .sort((a,b)=>b[chave]*b.ganho-a[chave]*a.ganho);
    if(!linhas.length) body.insertRow().insertCell().textContent='Nenhuma hunt encontrada.';
    for(const l of linhas){
      const tr=body.insertRow(), nome=tr.insertCell();
      nome.textContent=l.nome || l.slug;
      const detalhe=document.createElement('small');
      detalhe.textContent=l.motivo || 'Nv. '+l.nivel;
      nome.append(detalhe);
      for(const v of [fmt(l[chave]),fmt(l[chave]*l.ganho),'+'+((l.ganho-1)*100).toFixed(1).replace('.',',')+'%']) tr.insertCell().textContent=v;
    }
  }
  async function atualizar(){
    const id=++seq;
    dados=null; desenhar(); medir();
    $('#ativo').textContent='Calculando…';
    try {
      conectar();
      const c=motor?.calculo;
      let r;
      if(c?.pronto()){
        const jogo=await motor.carregarJogo(), pk=c.pkAtivo();
        r=motor.engine.analisar(pk,c.contexto(jogo,pk),{...c.opcoes(),soLiberadas:true});
      } else r=await motor?.analisarAtivo?.({soLiberadas:true});
      if(id!==seq) return;
      if(!r?.pokemon) throw Error('Ative /hunt ou Auto Hunt e entre no jogo. Depois clique em Atualizar.');
      dados=r;
      $('#ativo').textContent=(r.especie?.nome || r.especie?.name || r.pokemon.nome || 'Ativo')+' · Nv. '+r.pokemon.level;
      desenhar();
    } catch(e){if(id===seq) $('#ativo').textContent=e.message}
  }
  $('#abrir').onclick=()=>{painel.hidden=false; atualizar()};
  $('#fechar').onclick=()=>{painel.hidden=true};
  $('#atualizar').onclick=atualizar;
  ui.addEventListener('input',desenhar);
  ui.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape') painel.hidden=true});
  conectar();
  setInterval(()=>{if(!motor) conectar(); if(!painel.hidden) medir()},1000);
})();
