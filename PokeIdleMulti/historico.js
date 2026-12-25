(() => {
  'use strict';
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
  function assinaturaPokemon(p){
    const s = p.stats;
    return (p.speciesId ?? '') + '|' + (p.level ?? '') + '|' + (p.shiny ? 1 : 0) + '|' +
      (p.potencia ?? '') + '|' + (p.slot ?? '') + '|' + (typeof p.bst === 'number' ? p.bst : '') + '|' +
      (p.quality ?? p.qualidade ?? '') + '|' + (p.refino ?? p.refine ?? '') + '|' +
      ((p.zMove || p.zmove || p.hasZMove) ? 1 : 0) + '|' + ((p.tmAoe || p.aoe) ? 1 : 0) + '|' +
      (Number(s.hp) || 0) + ',' + (Number(s.atk) || 0) + ',' + (Number(s.def) || 0) + ',' +
      (Number(s.spAtk) || 0) + ',' + (Number(s.spDef) || 0) + ',' + (Number(s.speed) || 0);
  }
  function serializarPokemon(p){
    const s = p.stats;
    return {
      id: p.id, especie: p.speciesId, nivel: p.level, shiny: !!p.shiny, potencia: p.potencia, slot: p.slot,
      bst: typeof p.bst === 'number' ? p.bst : undefined,
      qualidade: p.quality ?? p.qualidade,
      refino: p.refino ?? p.refine,
      zMove: Boolean(p.zMove || p.zmove || p.hasZMove),
      tmAoe: Boolean(p.tmAoe || p.aoe),
      stats: {
        hp: Number(s.hp) || 0, atk: Number(s.atk) || 0, def: Number(s.def) || 0,
        spAtk: Number(s.spAtk) || 0, spDef: Number(s.spDef) || 0, speed: Number(s.speed) || 0
      }
    };
  }
  if (typeof document === 'undefined') {
    module.exports = { resumirMontagem, assinaturaPokemon, serializarPokemon };
    return;
  }
  if(window!==top || location.hostname!=='pokeidle.io' || window.deckHistorico) return;
  let db, conta='perfil', eu, ligado=false, erro='', ultimo='', ultimaMedida=0, ultimaMontagem=null;
  let hunt=null, timerCon=0, pecasRef=null, pecasMapa=new Map();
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
      const sig=assinaturaPokemon(p);
      atual.set(p.id,sig);
      if(indice.get(p.id)!==sig) mudancas.push(serializarPokemon(p));
    }
    if(atual.size){
      const removidos=[];
      for(const k of indice.keys()) if(!atual.has(k)) removidos.push(k);
      if(mudancas.length||removidos.length) registrar('colecao',{mudancas,removidos,completa:!indice.size});
      indice.clear();
      for(const [k,v] of atual) indice.set(k,v);
    }
    const ouro=eu.gold??eu.ouro;
    const infoSig=(eu.level??'')+'|'+(eu.activeId??'')+'|'+(eu.xp??'')+'|'+(ouro??'');
    if(infoSig!==ultimo){
      registrar('treinador',{nivel:eu.level,ativo:eu.activeId,xp:eu.xp,ouro});
      ultimo=infoSig;
    }
  }
  function medir(){
    if(!hunt || !hunt.abates) return;
    registrar('hunt',{mapa:hunt.mapa,ativo:hunt.ativo,abates:hunt.abates,duplos:hunt.duplos,segundos:Math.round((Date.now()-hunt.inicio)/1000)},hunt.inicio);
  }
  function conectar(){
    const p=window.__pokeidleHunt;
    if(ligado||!p?.on)return ligado;
    ligado=true;
    if(timerCon){clearInterval(timerCon);timerCon=0}
    p.on('estado',e=>{
      if(!e)return;
      const nova=String(e.id??e.nick??'perfil');
      if(conta!==nova){medir();hunt=null;conta=nova;indice.clear();resultados.clear();ultimo='';ultimaMedida=0;ultimaMontagem=null}
      if(hunt && hunt.ativo!==e.activeId){medir();hunt=null}
      eu=e;
      pecasRef=null;
      if(Date.now()-ultimaMedida>60000){ultimaMedida=Date.now();resumo()}
    });
    p.on('campo.init',m=>{
      medir();hunt=null;
      if(!m.slug||m.centro||m.pvp||m.casa!=null)return;
      hunt={mapa:m.slug,ativo:eu?.activeId,inicio:Date.now(),abates:0,duplos:0,vivos:new Map()};
      contar(m);
    });
    p.on('campo',contar);
    return true;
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
  function partidas(forcar=false){
    if(!forcar && document.hidden) return;
    if(!document.getElementsByClassName('pvp-hist-linha').length) return;
    for(const el of document.querySelectorAll('.pvp-hist-linha[data-partida]')){
      const id=el.dataset.partida;
      if(!id||resultados.has(id)||!el.matches('.venci,.perdi')) continue;
      resultados.add(id);
      registrar('partida',{id,vitoria:el.classList.contains('venci'),formacao:ultimaMontagem,resumo:el.textContent.trim().slice(0,160)},id);
    }
  }
  function pecas(){
    const lista=eu?.pokemons;
    if(lista!==pecasRef){
      pecasRef=lista;
      pecasMapa=new Map();
      if(lista) for(const p of lista) pecasMapa.set(String(p.id),p);
    }
    return pecasMapa;
  }
  async function exportar(){
    resumo();medir();partidas(true);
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
  window.deckHistorico={registrar,exportar,pecas,
    estado:()=>erro||(db?'Banco local · '+indice.size+' peças':'Abrindo banco…')};
  if(!conectar()) timerCon=setInterval(conectar,2000);
  setInterval(partidas,4000);
  setInterval(medir,30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) partidas()});
  addEventListener('pagehide',()=>{medir();resumo()});
})();
