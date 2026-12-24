(() => {
  'use strict';
  const controle=new Set(['fear','paralyze','freeze','confusion']);
  const defesa=new Set(['iron_defense','rocky_helmet','recover','leech_seed']);
  function combinacoes(time){
    const tem=id=>time.some(p=>p.pas===id);
    const dados=[];
    if(tem('swarm') && time.filter(p=>p.tipos.includes('BUG')).length>1)dados.push('Swarm + insetos');
    if(time.some(p=>controle.has(p.pas)) && time.some(p=>p.alc>=3))dados.push('controle + longo alcance');
    if(time.some(p=>defesa.has(p.pas)&&p.alc===1) && time.some(p=>p.alc>1))dados.push('defesa na frente + retaguarda');
    if(tem('assurance') && (tem('poison')||tem('burn')))dados.push('dano contínuo + finalização');
    if(tem('rock_smash') && time.length>=3)dados.push('redução de defesa + ataques do grupo');
    if(tem('intimidate') && time.some(p=>defesa.has(p.pas)))dados.push('redução de dano + resistência');
    return dados;
  }
  function escolher(lista) {
    const n=Math.min(5,lista.length);
    const max=k=>lista.reduce((m,p)=>Math.max(m,p[k]||0),1);
    const poder=max('poder'),nivel=max('nivelPvP'),vel=max('vel');
    const base=p=>p.poder/poder+0.045*p.nivelPvP/nivel+0.025*p.vel/vel+(p.pas?0.025:0);
    const ordenada=[...lista].sort((a,b)=>base(b)-base(a));
    const vistos=new Set(), candidatos=ordenada.filter((p,i)=>{
      const k=[p.alc,p.pas,p.tipos.join('/')].join(':');
      const novo=!vistos.has(k);vistos.add(k);return i<25||novo;
    }).slice(0,90);
    function nota(t){
      const f=t.filter(p=>p.alc===1).length;
      return t.reduce((s,p)=>s+base(p),0)+0.09*combinacoes(t).length+
        0.03*new Set(t.flatMap(p=>p.tipos)).size+0.035*new Set(t.map(p=>p.alc)).size
        -0.16*Math.abs(f-Math.round(t.length*.4))-0.05*(t.length-new Set(t.map(p=>p.especie)).size);
    }
    let melhores=[{t:[],i:0}];
    for(let j=0;j<n;j++){
      const proximos=[];
      for(const item of melhores)for(let i=item.i;i<=candidatos.length-(n-j);i++){
        const t=item.t.concat(candidatos[i]);proximos.push({t,i:i+1,nota:nota(t)});
      }
      melhores=proximos.sort((a,b)=>b.nota-a.nota).slice(0,60);
    }
    return melhores[0].t;
  }
  function posicionar(time) {
    const ordem=[...time].sort((a,b)=>a.alc-b.alc || (b.resistencia-a.resistencia) || b.poder-a.poder);
    const filas=[[2,3,1,4,0,5],[9,12,7,10,8,11,6,13],[16,19,15,20,17,18,14,21],[23,24,22,25],[27,28,26,29]];
    const semFrente=ordem[0]?.alc>1;
    return ordem.map((p,i)=>{
      let linha=semFrente && i===0 ? 0 : p.alc-1;
      if(!filas[linha].length) linha++;
      return {...p,casa:filas[linha].shift(),linha};
    });
  }
  if(typeof document==='undefined'){ module.exports={escolher,posicionar}; return; }
  if(window!==top || location.hostname!=='pokeidle.io') return;
  const formato=n=>n.toLocaleString('pt-BR');
  const soma=time=>time.reduce((s,p)=>s+p.poder,0);
  function montar(editor) {
    const host=document.createElement('div');
    host.id='deck-pvp';
    host.style.cssText='position:fixed;right:8px;bottom:12%;z-index:2147483646;pointer-events:auto';
    editor.append(host);
    const ui=host.attachShadow({mode:'open'});
    ui.innerHTML=`<style>
    *{box-sizing:border-box}button,select{font:600 12px system-ui;background:#20344a;color:#f1f6ff;border:1px solid #50718d;border-radius:8px;padding:8px;cursor:pointer}
    button:hover{background:#315676}button:disabled{opacity:.5;cursor:default}
    #abrir,#aplicar{background:#87efd2;color:#083c37;border:0}
    section{color:#eff5ff;background:#101c2b;border:1px solid #43617e;border-radius:14px;box-shadow:0 10px 42px #0009;padding:13px;width:min(370px,calc(100vw - 16px));max-height:82vh;overflow:auto;text-align:left;font:13px/1.45 system-ui}
    header,nav,footer{display:flex;align-items:center;gap:6px;justify-content:space-between}
    header{font-size:15px}nav,footer{margin:9px 0}select{flex:1;min-width:0}
    p,small{color:#b9c9df;font-size:12px;margin:6px 0}output{display:block;color:#8cf0d4}
    article{display:grid;gap:3px;margin:8px 0}article div{display:flex;justify-content:center;gap:3px}
    i{display:grid;place-items:center;width:10%;height:18px;background:#203348;border-radius:4px;font:700 12px system-ui}
    .ocupada{background:#87efd2;color:#083c37}ol{margin:6px 0;padding-left:22px}li{padding:3px 0;border-bottom:1px solid #293a51}li::marker{color:#87efd2}
    </style><button id="abrir">PvP · Analisar</button>
    <section hidden><header><strong>PvP · Demo 2</strong><button id="fechar" aria-label="Fechar">×</button></header>
    <nav><select aria-label="Modo"><option value="melhor">Recomendar time</option><option value="atual">Reposicionar meu time</option></select><button id="ler">Recalcular</button></nav>
    <output></output><p id="resumo"></p><article></article><ol></ol>
    <p id="motivo"></p><small>Estimativa com até 90 candidatos dos filtros atuais. Considera poder, nível ajustado, tipos, espécie e passivas. Sem simulação do adversário.</small>
    <footer><button id="aplicar" disabled>Montar no tabuleiro</button><button id="exportar">Exportar dados</button></footer><p id="banco"></p>
    <small>Substitui a formação em edição. Confira e salve pelo jogo.</small></section>`;
    const $=s=>ui.querySelector(s), q=s=>editor.querySelector(s), todos=s=>[...editor.querySelectorAll(s)];
    const casa=n=>q('button.tbu-casa[data-lado="0"][data-casa="'+n+'"]');
    let plano=[], assinatura='';
    function catalogo(){
      let anterior;
      while(q('.tbu-mais')){
        const mais=q('.tbu-mais');
        if(mais===anterior) throw Error('Carregue mais peças no editor e recalcule.');
        anterior=mais;
        mais.click();
      }
      const pecas=window.deckHistorico?.pecas()??new Map(); const lista=todos('.tbu-card[data-id]:not(.bloqueado)').map(el=>({
        id:el.dataset.id,nome:el.querySelector('.tbu-card-nome')?.textContent.trim(),
        poder:Number(el.querySelector('.tbu-card-poder')?.textContent.replace(/\D/g,'')),
        alc:Number(el.querySelector('[data-alc]')?.dataset.alc),posto:el.classList.contains('posto')
      }));
      if(!lista.length || lista.some(p=>!p.nome || !p.id || !(p.poder>0) || ![1,2,3,4].includes(p.alc)) || new Set(lista.map(p=>p.id)).size!==lista.length)
        throw Error('Não consegui ler as peças. Limpe os filtros e recalcule.');
      for(const p of lista){
        const el=editor.querySelector('.tbu-card[data-id="'+CSS.escape(p.id)+'"]');
        const pk=pecas.get(p.id);
        p.especie=pk?.speciesId??p.nome.replace('✨','').trim();
        p.nivel=Number(pk?.level)||Number(el.querySelector('.tbu-card-sub')?.textContent.split('·')[0].replace(/\D/g,''))||0;
        p.nivelPvP=p.nivel<=150?p.nivel:Math.round(150*(p.nivel/150)**0.45);
        p.tipos=[...el.querySelectorAll('.tbu-card-tipos .tipo')].map(t=>t.textContent.trim().toUpperCase());
        p.pas=el.querySelector('[data-pas]')?.dataset.pas??'';
        const st=pk?.stats;
        p.vel=Number(st?.speed)||0;
        p.resistencia=(Number(st?.hp)||1)*((Number(st?.def)||1)+(Number(st?.spDef)||1))*(defesa.has(p.pas)?1.2:1);
      }
      return lista;
    }
    function calcular(){
      $('#aplicar').disabled=true;
      for(const s of ['article','ol','#resumo','#motivo']) $(s).replaceChildren();
      try{
        const lista=catalogo(), atual=lista.filter(p=>p.posto);
        const parcial=atual.length!==todos('button.tbu-casa.cheia[data-lado="0"]').length;
        const manter=$('select').value==='atual';
        if(manter && parcial) throw Error('Limpe os filtros para mostrar todo o time atual.');
        if(manter && !atual.length) throw Error('Coloque as peças no tabuleiro primeiro.');
        plano=posicionar(manter ? atual : escolher(lista));
        assinatura=JSON.stringify(lista);
        const dif=soma(plano)-soma(atual);
        $('output').textContent=lista.length+' opções · '+formato(soma(plano))+' de poder'+(parcial?'': ' ('+(dif>0?'+':'')+formato(dif)+' vs. atual)');
        $('#resumo').textContent='Adversário ↑';
        let n=0;
        for(const largura of [6,8,8,4,4]){
          const linha=document.createElement('div');
          for(let i=0;i<largura;i++){
            const tile=document.createElement('i'), idx=plano.findIndex(p=>p.casa===n);
            if(idx>=0){tile.textContent=idx+1;tile.className='ocupada';tile.title=plano[idx].nome}
            linha.append(tile); n++;
          }
          $('article').append(linha);
        }
        for(const p of plano){
          const li=document.createElement('li');
          li.textContent=p.nome+' · Nv. '+(p.nivel||'?')+' → '+(p.nivelPvP||'?')+' · '+p.tipos.join('/')+' · '+(p.pas.replaceAll('_',' ')||'sem passiva')+' · '+formato(p.poder)+' · alcance '+p.alc+' · fila '+(p.linha+1);
          $('ol').append(li);
        }
        const frente=plano.filter(p=>p.alc===1).length;
        $('#motivo').textContent=frente ? frente+' corpo a corpo na frente e '+(plano.length-frente)+' à distância. Os de maior alcance ficam atrás.' : 'Sem corpo a corpo. A peça mais forte entre as de menor alcance fica na frente.';
        const combos=combinacoes(plano);
        $('#motivo').textContent+=' '+(combos.length?'Sinergias estimadas · '+combos.join(' · '):'Sem combinação especial identificada.');
        $('#banco').textContent=window.deckHistorico?.estado()??'Sem histórico';
        window.deckHistorico?.registrar('analise',{plano,lista});
        $('#aplicar').disabled=false;
      }catch(e){$('output').textContent=e.message}
    }
    function aplicar(){
      $('#aplicar').disabled=true;
      try{
        if(JSON.stringify(catalogo())!==assinatura) throw Error('A lista mudou. Recalcule antes de montar.');
        const limpar=q('.tbu-bt-limpar');
        if(!limpar || todos('button.tbu-casa[data-lado="0"]').length!==30 || plano.some(p=>!casa(p.casa) || casa(p.casa).disabled))
          throw Error('Tabuleiro indisponível. Aguarde e recalcule.');
        if(!limpar.disabled) limpar.click();
        if(q('button.tbu-casa.cheia[data-lado="0"]')) throw Error('O editor está ocupado. Tente novamente.');
        for(const p of plano){
          const card=todos('.tbu-card[data-id]').find(el=>el.dataset.id===p.id);
          if(!card || card.classList.contains('bloqueado')) throw Error('Peça indisponível. Reabra o editor.');
          if(!card.classList.contains('na-mao')) card.click();
          if(!card.classList.contains('na-mao')) throw Error('Seleção interrompida. Reabra o editor.');
          casa(p.casa).click();
          if(!casa(p.casa).classList.contains('cheia') || !card.classList.contains('posto'))
            throw Error('Posição recusada. Reabra o editor.');
        }
        window.deckHistorico?.registrar('montagem',plano);
        $('output').textContent='Formação montada. Confira e clique em Salvar no jogo.';
      }catch(e){$('output').textContent=e.message+' Nenhuma formação foi salva.'}
    }
    $('#abrir').onclick=()=>{$('section').hidden=false;$('#abrir').hidden=true;calcular()};
    $('#fechar').onclick=()=>{$('section').hidden=true;$('#abrir').hidden=false};
    $('#ler').onclick=calcular;
    $('select').onchange=calcular;
    $('#aplicar').onclick=aplicar;
    $('#exportar').onclick=async()=>{
      try { $('#banco').textContent=await window.deckHistorico.exportar()+' registros enviados para download.' }
      catch(e){$('#banco').textContent='Falha ao exportar. '+e.message}
    };
    host.addEventListener('keydown',e=>e.stopPropagation());
  }
  setInterval(()=>{
    const editor=document.querySelector('.tbu:not(.duplo)');
    if(editor && !editor.querySelector('#deck-pvp') && editor.querySelector('.tbu-bt-salvar') && editor.querySelector('.tbu-grade')) montar(editor);
  },750);
})();

