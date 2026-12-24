(() => {
  'use strict';
  if(window!==top || location.hostname!=='pokeidle.io' || window.deckHistorico) return;
  let db, conta='perfil', eu, ligado=false, hunt, erro='', ultimo='', ultimaMedida=0, ultimaMontagem=null;
  const indice=new Map(), fila=[], resultados=new Set();
  const abrir=indexedDB.open('DeckAnalise',1);
  abrir.onupgradeneeded=()=>abrir.result.createObjectStore('dados',{keyPath:'chave'});
  abrir.onerror=()=>erro='Banco indisponível';
  abrir.onsuccess=()=>{db=abrir.result; for(const linha of fila.splice(0)) gravar(linha)};
  function gravar(linha){
    if(!db){if(fila.length<100)fila.push(linha);return}
    try {
      const tx=db.transaction('dados','readwrite');
      tx.objectStore('dados').put(linha);
      tx.onabort=()=>erro='Falha na gravação';
    } catch {erro='Falha no banco'}
  }
  function resumirMontagem(dados){
    const lista = Array.isArray(dados) ? dados : dados?.plano;
    if (!Array.isArray(lista) || !lista.length) return null;
    return {
      modo: Array.isArray(dados) ? 'ranqueado' : (dados.modo || 'ranqueado'),
      data: Date.now(),
      poderTotal: lista.reduce((s, p) => s + (Number(p.poder) || 0), 0),
      pecas: lista.map(p => ({ id: p.id, especie: p.especie, pas: p.pas || '', alc: p.alc, casa: p.casa }))
    };
  }
  function registrar(tipo,dados,id){
    const data=Date.now();
    if(tipo==='montagem'){
      const r=resumirMontagem(dados);
      if(r) ultimaMontagem=r;
    }
    gravar({chave:[conta,tipo,id??data],conta,tipo,data,dados});
  }
  function resumo(){
    if(!eu) return;
    const atual=new Map(), mudancas=[];
    for(const p of eu.pokemons??[]){
      if(p.id==null || !p.stats) continue;
      const obj={id:p.id,especie:p.speciesId,nivel:p.level,shiny:!!p.shiny,potencia:p.potencia,slot:p.slot,
        bst:typeof p.bst==='number'?p.bst:undefined,
        qualidade:p.quality??p.qualidade,
        refino:p.refino??p.refine,
        zMove:Boolean(p.zMove||p.zmove||p.hasZMove),
        tmAoe:Boolean(p.tmAoe||p.aoe),
        stats:Object.fromEntries(['hp','atk','def','spAtk','spDef','speed'].map(k=>[k,Number(p.stats[k])||0]))};
      const valor=JSON.stringify(obj);
      atual.set(p.id,valor);
      if(indice.get(p.id)!==valor) mudancas.push(obj);
    }
    if(atual.size){
      const removidos=[...indice.keys()].filter(k=>!atual.has(k));
      if(mudancas.length||removidos.length) registrar('colecao',{mudancas,removidos,completa:!indice.size});
      indice.clear();for(const [k,v] of atual) indice.set(k,v);
    }
    const info={nivel:eu.level,ativo:eu.activeId,xp:eu.xp,ouro:eu.gold??eu.ouro};
    if(JSON.stringify(info)!==ultimo){registrar('treinador',info);ultimo=JSON.stringify(info)}
  }
  function medir(){
    if(!hunt || !hunt.abates) return;
    registrar('hunt',{mapa:hunt.mapa,ativo:hunt.ativo,abates:hunt.abates,duplos:hunt.duplos,segundos:Math.round((Date.now()-hunt.inicio)/1000)},hunt.inicio);
  }
  function conectar(){
    const p=window.__pokeidleHunt;
    if(ligado||!p?.on)return;
    ligado=true;
    p.on('estado',e=>{
      if(!e)return;
      const nova=String(e.id??e.nick??'perfil');
      if(conta!==nova){medir();hunt=null;conta=nova;indice.clear();resultados.clear();ultimo='';ultimaMedida=0;ultimaMontagem=null}
      if(hunt && hunt.ativo!==e.activeId){medir();hunt=null}
      eu=e;
      if(Date.now()-ultimaMedida>60000){ultimaMedida=Date.now();resumo()}
    });
    p.on('campo.init',m=>{
      medir();hunt=null;
      if(!m.slug||m.centro||m.pvp||m.casa!=null)return;
      hunt={mapa:m.slug,ativo:eu?.activeId,inicio:Date.now(),abates:0,duplos:0,vivos:new Map()};
      contar(m);
    });
    p.on('campo',contar);
  }
  function contar(m){
    if(!hunt)return;
    let n=0;
    for(const x of m.mobs??[]){
      if(x.s==null||x.bn||x.ti!==undefined||x.cura||x.tm||x.depot||x.tr)continue;
      if(x.x && hunt.vivos.get(x.s))n++;
      if(x.x||x.x===false||!hunt.vivos.has(x.s))hunt.vivos.set(x.s,!x.x);
    }
    for(const id of m.fora??[])hunt.vivos.delete(id);
    hunt.abates+=n;if(n>=2)hunt.duplos++;
  }
  function partidas(){
    for(const el of document.querySelectorAll('.pvp-hist-linha[data-partida]')){
      const id=el.dataset.partida;
      if(!id||resultados.has(id)||!el.matches('.venci,.perdi')) continue;
      resultados.add(id);
      registrar('partida',{id,vitoria:el.classList.contains('venci'),formacao:ultimaMontagem,resumo:el.textContent.trim().slice(0,160)},id);
    }
  }
  async function exportar(){
    resumo();medir();partidas();
    if(!db)throw Error('Banco indisponível');
    const dados=await new Promise((ok,falha)=>{
      const req=db.transaction('dados').objectStore('dados').getAll();
      req.onsuccess=()=>ok(req.result.filter(r=>r.conta===conta).sort((a,b)=>a.data-b.data));
      req.onerror=()=>falha(req.error);
    });
    const url=URL.createObjectURL(new Blob([JSON.stringify({versao:1,dados})],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='deck-'+Date.now()+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    return dados.length;
  }
  window.deckHistorico={registrar,exportar,pecas:()=>new Map((eu?.pokemons??[]).map(p=>[String(p.id),p])),
    estado:()=>erro||(db?'Banco local · '+indice.size+' peças com atributos':'Abrindo banco…')};
  conectar();setInterval(()=>{conectar();partidas()},2000);
  setInterval(medir,30000);addEventListener('pagehide',()=>{medir();resumo()});
})();
