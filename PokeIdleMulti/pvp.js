(() => {
  'use strict';

  const TIPOS_CANONICOS = [
    'NORMAL','FIRE','WATER','ELECTRIC','GRASS','ICE',
    'FIGHTING','POISON','GROUND','FLYING','PSYCHIC','BUG',
    'ROCK','GHOST','DRAGON','DARK','STEEL','FAIRY'
  ];

  const ALIAS_TIPO = {
    NORMAL:'NORMAL',
    FIRE:'FIRE', FOGO:'FIRE',
    WATER:'WATER', AGUA:'WATER',
    ELECTRIC:'ELECTRIC', ELETRICO:'ELECTRIC',
    GRASS:'GRASS', GRAMA:'GRASS', PLANTA:'GRASS',
    ICE:'ICE', GELO:'ICE',
    FIGHTING:'FIGHTING', LUTADOR:'FIGHTING',
    POISON:'POISON', VENENO:'POISON', VENENOSO:'POISON',
    GROUND:'GROUND', TERRA:'GROUND', SOLO:'GROUND',
    FLYING:'FLYING', VOADOR:'FLYING',
    PSYCHIC:'PSYCHIC', PSIQUICO:'PSYCHIC',
    BUG:'BUG', INSETO:'BUG',
    ROCK:'ROCK', PEDRA:'ROCK',
    GHOST:'GHOST', FANTASMA:'GHOST',
    DRAGON:'DRAGON', DRAGAO:'DRAGON',
    DARK:'DARK', NOTURNO:'DARK', SOMBRIO:'DARK',
    STEEL:'STEEL', ACO:'STEEL', METAL:'STEEL',
    FAIRY:'FAIRY', FADA:'FAIRY'
  };

  const ALIAS_PASSIVA = {
    danca_da_chuva:'rain_dance',
    enxame:'swarm',
    intimidacao:'intimidate',
    defesa_de_ferro:'iron_defense',
    capacete_rochoso:'rocky_helmet',
    recuperar:'recover',
    garantia:'assurance',
    quebra_rocha:'rock_smash',
    paralisia:'paralyze',
    congelamento:'freeze',
    queimadura:'burn',
    veneno:'poison',
    semente_sanguessuga:'leech_seed',
    medo:'fear',
    confusao:'confusion',
    redemoinho:'whirlwind',
    encanto:'charm',
    cavar:'dig'
  };

  // Tabela padrão de efetividade (18 tipos): ataque -> { alvo: multiplicador }
  const EFETIVIDADE = {
    NORMAL:   { ROCK:.5, STEEL:.5, GHOST:0 },
    FIRE:     { GRASS:2, ICE:2, BUG:2, STEEL:2, FIRE:.5, WATER:.5, ROCK:.5, DRAGON:.5 },
    WATER:    { FIRE:2, GROUND:2, ROCK:2, WATER:.5, GRASS:.5, DRAGON:.5 },
    ELECTRIC: { WATER:2, FLYING:2, ELECTRIC:.5, GRASS:.5, DRAGON:.5, GROUND:0 },
    GRASS:    { WATER:2, GROUND:2, ROCK:2, FIRE:.5, GRASS:.5, POISON:.5, FLYING:.5, BUG:.5, DRAGON:.5, STEEL:.5 },
    ICE:      { GRASS:2, GROUND:2, FLYING:2, DRAGON:2, FIRE:.5, WATER:.5, ICE:.5, STEEL:.5 },
    FIGHTING: { NORMAL:2, ICE:2, ROCK:2, DARK:2, STEEL:2, POISON:.5, FLYING:.5, PSYCHIC:.5, BUG:.5, FAIRY:.5, GHOST:0 },
    POISON:   { GRASS:2, FAIRY:2, POISON:.5, GROUND:.5, ROCK:.5, GHOST:.5, STEEL:0 },
    GROUND:   { FIRE:2, ELECTRIC:2, POISON:2, ROCK:2, STEEL:2, GRASS:.5, BUG:.5, FLYING:0 },
    FLYING:   { GRASS:2, FIGHTING:2, BUG:2, ELECTRIC:.5, ROCK:.5, STEEL:.5 },
    PSYCHIC:  { FIGHTING:2, POISON:2, PSYCHIC:.5, STEEL:.5, DARK:0 },
    BUG:      { GRASS:2, PSYCHIC:2, DARK:2, FIRE:.5, FIGHTING:.5, POISON:.5, FLYING:.5, GHOST:.5, STEEL:.5, FAIRY:.5 },
    ROCK:     { FIRE:2, ICE:2, FLYING:2, BUG:2, FIGHTING:.5, GROUND:.5, STEEL:.5 },
    GHOST:    { PSYCHIC:2, GHOST:2, DARK:.5, NORMAL:0 },
    DRAGON:   { DRAGON:2, STEEL:.5, FAIRY:0 },
    DARK:     { PSYCHIC:2, GHOST:2, FIGHTING:.5, DARK:.5, FAIRY:.5 },
    STEEL:    { ICE:2, ROCK:2, FAIRY:2, FIRE:.5, WATER:.5, ELECTRIC:.5, STEEL:.5 },
    FAIRY:    { FIGHTING:2, DRAGON:2, DARK:2, FIRE:.5, POISON:.5, STEEL:.5 }
  };

  // As 18 passivas oficiais do PvP do PokeIdle (espécies finais BST <= 500)
  const PASSIVAS = {
    rain_dance:   { tipo:'WATER',    gatilho:'reforco', papel:'aura',     valor:0.085, label:'Rain Dance' },
    swarm:        { tipo:'BUG',      gatilho:'reforco', papel:'dano',     valor:0.075, label:'Swarm' },
    intimidate:   { tipo:'DRAGON',   gatilho:'reforco', papel:'aura',     valor:0.065, label:'Intimidate' },
    iron_defense: { tipo:'STEEL',    gatilho:'reforco', papel:'tanque',   valor:0.060, label:'Iron Defense' },
    rocky_helmet: { tipo:'ROCK',     gatilho:'reforco', papel:'tanque',   valor:0.055, label:'Rocky Helmet' },
    recover:      { tipo:'NORMAL',   gatilho:'reativo', papel:'suporte',  valor:0.070, label:'Recover' },
    assurance:    { tipo:'DARK',     gatilho:'rotacao', papel:'executor', valor:0.085, label:'Assurance' },
    rock_smash:   { tipo:'FIGHTING', gatilho:'rotacao', papel:'debuff',   valor:0.075, label:'Rock Smash' },
    paralyze:     { tipo:'ELECTRIC', gatilho:'rotacao', papel:'controle', valor:0.080, label:'Paralyze' },
    freeze:       { tipo:'ICE',      gatilho:'rotacao', papel:'controle', valor:0.080, label:'Freeze' },
    burn:         { tipo:'FIRE',     gatilho:'rotacao', papel:'dot',      valor:0.065, label:'Burn' },
    poison:       { tipo:'POISON',   gatilho:'rotacao', papel:'dot',      valor:0.060, label:'Poison' },
    leech_seed:   { tipo:'GRASS',    gatilho:'rotacao', papel:'sustento', valor:0.060, label:'Leech Seed' },
    fear:         { tipo:'GHOST',    gatilho:'rotacao', papel:'controle', valor:0.065, label:'Fear' },
    confusion:    { tipo:'PSYCHIC',  gatilho:'rotacao', papel:'controle', valor:0.060, label:'Confusion' },
    whirlwind:    { tipo:'FLYING',   gatilho:'rotacao', papel:'peel',     valor:0.065, label:'Whirlwind' },
    charm:        { tipo:'FAIRY',    gatilho:'rotacao', papel:'puxar',    valor:0.075, label:'Charm' },
    dig:          { tipo:'GROUND',   gatilho:'rotacao', papel:'sobrev',   valor:0.055, label:'Dig' }
  };

  const CONTROLE = new Set(['paralyze','freeze','fear','confusion','whirlwind']);
  const DEFESA_FRENTE = new Set(['iron_defense','rocky_helmet','dig','leech_seed']);
  const AURA_SUPORTE = new Set(['rain_dance','intimidate','recover']);
  const DOT_PREP = new Set(['burn','poison','leech_seed','whirlwind','charm']);
  const NAO_EMPILHA = new Set(['rain_dance','intimidate','rock_smash','burn','poison','paralyze','freeze','leech_seed']);
  const MODOS = new Set(['ranqueado','showdown','ginasio']);

  function limparTexto(s){
    return String(s ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  }

  function normalizarTipo(raw){
    const chave = limparTexto(raw).toUpperCase().replace(/[^A-Z]/g,'');
    return ALIAS_TIPO[chave] || '';
  }

  function normalizarPassiva(raw){
    const chave = limparTexto(raw).toLowerCase().replace(/[\s-]+/g,'_').replace(/[^a-z0-9_]/g,'');
    return ALIAS_PASSIVA[chave] || chave;
  }

  function nivelPvPDe(nivel){
    const n = Number(nivel) || 0;
    return n <= 150 ? n : Math.round(150 * (n / 150) ** 0.45);
  }

  function nivelEfetivoDe(p, modo = 'ranqueado'){
    const nivel = Number(p?.nivel ?? p) || 0;
    if (modo === 'showdown') return Math.min(150, nivel || 150);
    return Number(p?.nivelPvP) || nivelPvPDe(nivel);
  }

  function normalizarPeca(raw){
    const tipos = [...new Set((raw.tipos ?? []).map(normalizarTipo).filter(Boolean))];
    const pas = normalizarPassiva(raw.pas ?? raw.passiva ?? raw.passive);
    const nivel = Number(raw.nivel) || 0;
    const nivelPvP = Number(raw.nivelPvP) || nivelPvPDe(nivel);
    const vel = Number(raw.vel) || 0;
    const bstAte500 = typeof raw.bst === 'number'
      ? raw.bst <= 500
      : (raw.bstAte500 !== undefined ? Boolean(raw.bstAte500) : Boolean(pas));
    let resistencia = Number(raw.resistencia) || 0;
    if (!resistencia && raw.stats) {
      const hp = Number(raw.stats.hp) || 1;
      const def = Number(raw.stats.def) || 1;
      const spDef = Number(raw.stats.spDef) || 1;
      const multDef = pas === 'iron_defense' ? 1.35 : pas === 'rocky_helmet' ? 1.15 : pas === 'dig' ? 1.12 : pas === 'leech_seed' ? 1.10 : 1;
      resistencia = (hp * 1.5) * (def + spDef) * multDef;
    }
    return {
      ...raw,
      tipos,
      pas,
      nivel,
      nivelPvP,
      vel,
      resistencia,
      bstAte500,
      zMove: Boolean(raw.zMove),
      especie: raw.especie ?? String(raw.nome ?? raw.id ?? '').replace('✨','').trim()
    };
  }

  function multiplicadorTipo(atkTipo, defTipos){
    const tabela = EFETIVIDADE[atkTipo];
    if (!tabela || !defTipos.length) return 1;
    let m = 1;
    for (const d of defTipos) {
      if (tabela[d] !== undefined) m *= tabela[d];
    }
    return m;
  }

  function perfilTiposPeca(tipos){
    const def = new Array(TIPOS_CANONICOS.length);
    let ofensaMask = 0;
    for (let i = 0; i < TIPOS_CANONICOS.length; i++) {
      const atk = TIPOS_CANONICOS[i];
      def[i] = multiplicadorTipo(atk, tipos);
      for (const t of tipos) {
        if (EFETIVIDADE[t]?.[atk] === 2) { ofensaMask |= (1 << i); break; }
      }
    }
    return { def, ofensaMask };
  }

  function analisarFraquezas(time, modo = 'ranqueado', perfilPorId = null){
    const alertas = [];
    let penalidadeDef = 0;
    const vulneraveis = [];

    if (time.length >= 3) {
      const fatorModo = modo === 'ginasio' ? 0.35 : 1;
      for (let i = 0; i < TIPOS_CANONICOS.length; i++) {
        let fracos = 0, pesoFraco = 0, resistentes = 0;
        for (let k = 0; k < time.length; k++) {
          const p = time[k];
          const perfil = perfilPorId?.get(p.id);
          const m = perfil ? perfil.def[i] : multiplicadorTipo(TIPOS_CANONICOS[i], p.tipos);
          if (m > 1) { fracos++; pesoFraco += m >= 4 ? 1.5 : 1; }
          else if (m < 1) resistentes++;
        }
        if (fracos >= 3 || pesoFraco >= 3.5) {
          const mitigacao = resistentes >= 2 ? 0.45 : resistentes === 1 ? 0.65 : 1;
          const pen = 0.055 * Math.max(0.5, pesoFraco - 2) * mitigacao * fatorModo;
          penalidadeDef += pen;
          vulneraveis.push({ tipo: TIPOS_CANONICOS[i], fracos, resistentes, pen });
        }
      }
      if (vulneraveis.length > 1) vulneraveis.sort((a,b) => b.pen - a.pen || b.fracos - a.fracos);
      for (let i = 0; i < Math.min(2, vulneraveis.length); i++) {
        const v = vulneraveis[i];
        alertas.push('Vulnerável a ' + v.tipo + ' (' + v.fracos + ' peças)');
      }
    }

    let ofensaMask = 0;
    let todosComPerfil = Boolean(perfilPorId);
    const tiposTime = new Set();
    for (let k = 0; k < time.length; k++) {
      const p = time[k];
      const perfil = perfilPorId?.get(p.id);
      if (perfil) ofensaMask |= perfil.ofensaMask;
      else todosComPerfil = false;
      for (const t of p.tipos) tiposTime.add(t);
    }
    let coberturaOfensiva = 0;
    if (todosComPerfil) {
      let m = ofensaMask;
      while (m) { m &= m - 1; coberturaOfensiva++; }
    } else {
      for (const alvo of TIPOS_CANONICOS) {
        for (const t of tiposTime) {
          if (EFETIVIDADE[t]?.[alvo] === 2) { coberturaOfensiva++; break; }
        }
      }
    }

    const bonusOfensivo = 0.08 * (coberturaOfensiva / TIPOS_CANONICOS.length) + 0.018 * tiposTime.size;
    return {
      bonus: bonusOfensivo - penalidadeDef,
      penalidadeDef,
      coberturaOfensiva,
      tiposUnicos: tiposTime.size,
      vulneraveis,
      alertas
    };
  }

  function analisarSinergias(time){
    const contagemPas = new Map();
    for (const p of time) {
      if (p.pas) contagemPas.set(p.pas, (contagemPas.get(p.pas) || 0) + 1);
    }
    const tem = id => contagemPas.has(id);
    const qtd = id => contagemPas.get(id) || 0;

    const sinergias = [];
    const alertas = [];
    let bonus = 0;

    // 1. Rain Dance (+20% dano e -10% recarga para si e aliados BST <= 500)
    if (tem('rain_dance')) {
      const elegiveis = time.filter(p => p.bstAte500).length;
      if (elegiveis >= 2) {
        bonus += 0.055 * (elegiveis - 1);
        sinergias.push('Rain Dance (' + elegiveis + ' peças BST≤500: +20% dano/-10% recarga)');
      }
      if (tem('swarm')) {
        bonus += 0.06;
        sinergias.push('Rain Dance + Swarm (+55% dano)');
      }
    }

    // 2. Swarm (+35% dano, +5% por outro inseto até +50% = 4 insetos)
    if (tem('swarm')) {
      const insetos = time.filter(p => p.tipos.includes('BUG')).length;
      if (insetos >= 2) {
        const extras = Math.min(3, insetos - 1);
        bonus += 0.045 * extras;
        sinergias.push('Swarm + ' + insetos + ' Insetos (+' + (35 + 5 * extras) + '% dano)');
      }
    }

    // 3. Intimidate (-10% dano no time SOMENTE se for o único Dragão da equipe)
    if (tem('intimidate')) {
      const dragoes = time.filter(p => p.tipos.includes('DRAGON')).length;
      if (dragoes <= 1) {
        bonus += 0.09;
        sinergias.push('Intimidate ativo (único Dragão: -10% dano no time)');
        if (time.some(p => DEFESA_FRENTE.has(p.pas) || p.pas === 'recover')) {
          bonus += 0.045;
          sinergias.push('Intimidate + resistência/cura');
        }
      } else {
        bonus -= 0.12;
        alertas.push('Intimidate anulado (' + dragoes + ' Dragões no time)');
      }
    }

    // 4. Assurance (25% HP máx + 25% HP faltante) + preparo por %HP / DoT
    if (tem('assurance') && time.some(p => DOT_PREP.has(p.pas))) {
      bonus += 0.085;
      sinergias.push('Assurance + dano %HP/DoT');
    }

    // 5. Rock Smash (-20% DEF/SP.DEF por 15s) + foco de equipe
    if (tem('rock_smash') && time.length >= 3) {
      bonus += 0.075;
      sinergias.push('Rock Smash (-20% defesas) + foco do grupo');
    }

    // 6. Freeze (2,5s stun + 20% dano recebido) + burst
    if (tem('freeze') && time.length >= 3) {
      bonus += 0.065;
      sinergias.push('Freeze (+20% dano recebido) + burst');
    }

    // 7. Charm (puxa o inimigo mais distante) + abate na frente
    if (tem('charm') && time.some(p => p.alc === 1 || p.pas === 'rock_smash' || p.pas === 'assurance')) {
      bonus += 0.075;
      sinergias.push('Charm puxa retaguarda + abate de frente');
    }

    // 8. Controle/Peel + longo alcance (alc >= 3)
    if (time.some(p => CONTROLE.has(p.pas)) && time.some(p => p.alc >= 3)) {
      bonus += 0.065;
      sinergias.push('controle/peel + longo alcance');
    }

    // 9. Frente resistente + retaguarda
    if (time.some(p => DEFESA_FRENTE.has(p.pas) && p.alc <= 2) && time.some(p => p.alc > 1)) {
      bonus += 0.065;
      sinergias.push('frente resistente + retaguarda');
    }

    // 10. Recover (cura 20% do aliado mais ferido aos 50% HP) + durabilidade
    if (tem('recover') && time.some(p => DEFESA_FRENTE.has(p.pas) || (p.pas === 'intimidate' && time.filter(x => x.tipos.includes('DRAGON')).length <= 1))) {
      bonus += 0.06;
      sinergias.push('Recover + durabilidade de equipe');
    }

    // 11. Penalidade leve por passivas de aura/debuff duplicadas que não escalam
    for (const [pas, c] of contagemPas) {
      if (c > 1 && NAO_EMPILHA.has(pas)) {
        bonus -= 0.035 * (c - 1);
        if (pas === 'rain_dance') alertas.push('Rain Dance duplicado (aura já ativa)');
      }
    }

    return { bonus, sinergias, alertas };
  }

  function combinacoes(time){
    return analisarSinergias(time.map(normalizarPeca)).sinergias;
  }

  function criarContexto(listaNorm, opcoes = {}){
    const modo = MODOS.has(opcoes.modo) ? opcoes.modo : 'ranqueado';
    const max = fn => listaNorm.reduce((m, p) => Math.max(m, fn(p) || 0), 0);
    const maxPoder = Math.max(1, max(p => p.poder));
    const maxNivel = Math.max(1, max(p => nivelEfetivoDe(p, modo)));
    const maxVel = max(p => p.vel);
    const maxRes = max(p => p.resistencia);
    const ctx = { modo, maxPoder, maxNivel, maxVel, maxRes, basePorId: new Map(), perfilPorId: new Map() };
    for (const p of listaNorm) {
      ctx.perfilPorId.set(p.id, perfilTiposPeca(p.tipos));
      ctx.basePorId.set(p.id, pontuarPeca(p, ctx));
    }
    return ctx;
  }

  function pontuarPeca(p, ctx){
    const poderRel = (p.poder || 0) / ctx.maxPoder;
    const nivelEfetivo = nivelEfetivoDe(p, ctx.modo);
    const nivelRel = ctx.maxNivel > 0 ? nivelEfetivo / ctx.maxNivel : 0;
    const velRel = ctx.maxVel > 0 ? p.vel / ctx.maxVel : 0;
    const resRel = ctx.maxRes > 0 ? Math.log1p(p.resistencia) / Math.log1p(ctx.maxRes) : 0;
    const pasInfo = PASSIVAS[p.pas];
    const pasScore = pasInfo ? pasInfo.valor : 0;
    const rotVel = pasInfo?.gatilho === 'rotacao' ? 0.025 * velRel : 0;
    const frontBulk = p.alc === 1 ? 0.03 * resRel : 0;
    const zMove = p.zMove ? 0.04 : 0;
    const pesoNivel = ctx.modo === 'showdown' ? 0.015 : 0.045;
    return poderRel + pesoNivel * nivelRel + 0.04 * velRel + pasScore + rotVel + frontBulk + zMove;
  }

  function avaliarTime(time, ctxOrModo){
    const lista = Array.isArray(time) ? time : [];
    let ctx = ctxOrModo;
    let pecas = lista;
    if (!ctx || typeof ctx === 'string' || !('maxPoder' in ctx)) {
      pecas = lista.map(normalizarPeca);
      const modo = typeof ctxOrModo === 'string' ? ctxOrModo : ctxOrModo?.modo;
      ctx = criarContexto(pecas, { modo });
    }
    let baseSoma = 0;
    let poder = 0;
    for (let i = 0; i < pecas.length; i++) {
      const p = pecas[i];
      poder += Number(p.poder) || 0;
      baseSoma += ctx.basePorId?.get(p.id) ?? pontuarPeca(p, ctx);
    }
    const sin = analisarSinergias(pecas);
    const tipos = analisarFraquezas(pecas, ctx.modo, ctx.perfilPorId);
    const frente = pecas.filter(p => p.alc === 1).length;
    const alcancesUnicos = new Set(pecas.map(p => p.alc)).size;
    const especiesUnicas = new Set(pecas.map(p => p.especie)).size;
    const repetidas = pecas.length - especiesUnicas;

    // Equilíbrio frente/retaguarda (~40% melee, ou 1-2 melees num time de 5)
    const penFrente = 0.14 * Math.abs(frente - Math.round(pecas.length * 0.4));
    const bonusAlcance = 0.032 * alcancesUnicos;
    const penRepetidas = ctx.modo === 'showdown' ? 0 : (ctx.modo === 'ginasio' ? 5 * repetidas : 0.05 * repetidas);

    const nota = baseSoma + sin.bonus + tipos.bonus + bonusAlcance - penFrente - penRepetidas;
    return {
      nota,
      poder,
      baseSoma,
      sinergias: sin.sinergias,
      alertas: [...sin.alertas, ...tipos.alertas],
      coberturaOfensiva: tipos.coberturaOfensiva,
      tiposUnicos: tipos.tiposUnicos,
      vulneraveis: tipos.vulneraveis
    };
  }

  function filtrarCandidatos(listaNorm, ctx, limite = 96){
    const pontuados = listaNorm
      .map(p => ({ p, base: pontuarPeca(p, ctx) }))
      .sort((a, b) => b.base - a.base);

    const selecionados = new Map();
    const adicionar = item => {
      if (selecionados.size < limite && !selecionados.has(item.p.id)) {
        selecionados.set(item.p.id, item);
      }
    };

    // 1. Top 30 por força individual geral
    for (const item of pontuados.slice(0, 30)) adicionar(item);

    // 2. Top 2 por cada passiva presente na coleção (nenhuma passiva morre no corte)
    const porPas = new Map();
    for (const item of pontuados) {
      if (!item.p.pas) continue;
      const c = porPas.get(item.p.pas) || 0;
      if (c < 2) {
        porPas.set(item.p.pas, c + 1);
        adicionar(item);
      }
    }

    // 3. Top 8 linha de frente (alc 1) considerando resistência + base
    const frentes = pontuados
      .filter(x => x.p.alc === 1)
      .sort((a, b) => {
        const ra = ctx.maxRes > 0 ? Math.log1p(a.p.resistencia) / Math.log1p(ctx.maxRes) : 0;
        const rb = ctx.maxRes > 0 ? Math.log1p(b.p.resistencia) / Math.log1p(ctx.maxRes) : 0;
        return (b.base + 0.08 * rb) - (a.base + 0.08 * ra);
      });
    for (const item of frentes.slice(0, 8)) adicionar(item);

    // 4. Top 8 longo alcance (alc >= 3)
    for (const item of pontuados.filter(x => x.p.alc >= 3).slice(0, 8)) adicionar(item);

    // 5. Núcleos específicos (Swarm + Insetos, Rain Dance + BST <= 500)
    if (pontuados.some(x => x.p.pas === 'swarm')) {
      for (const item of pontuados.filter(x => x.p.tipos.includes('BUG')).slice(0, 5)) adicionar(item);
    }
    if (pontuados.some(x => x.p.pas === 'rain_dance')) {
      for (const item of pontuados.filter(x => x.p.bstAte500).slice(0, 12)) adicionar(item);
    }

    // 6. Completar até o limite priorizando combinações únicas (alc, pas, tipos)
    const vistos = new Set();
    for (const item of pontuados) {
      if (selecionados.size >= limite) break;
      const k = [item.p.alc, item.p.pas, item.p.tipos.join('/')].join(':');
      if (!vistos.has(k)) {
        vistos.add(k);
        adicionar(item);
      }
    }
    for (const item of pontuados) {
      if (selecionados.size >= limite) break;
      adicionar(item);
    }

    return [...selecionados.values()]
      .sort((a, b) => b.base - a.base)
      .map(x => x.p);
  }

  function executarBeam(candidatos, n, ctx, semente = [], largura = 70){
    const unicosEspecie = ctx.modo === 'ginasio';
    const idsSemente = new Set(semente.map(p => p.id));
    const especiesSemente = new Set(semente.map(p => p.especie));
    const pool = candidatos.filter(p => !idsSemente.has(p.id) && (!unicosEspecie || !especiesSemente.has(p.especie)));
    const faltam = n - semente.length;
    if (faltam <= 0) {
      const t = semente.slice(0, n);
      return { t, nota: avaliarTime(t, ctx).nota };
    }
    if (pool.length < faltam) return null;

    let melhores = [{ t: semente, i: 0, nota: semente.length ? avaliarTime(semente, ctx).nota : 0 }];
    for (let j = 0; j < faltam; j++) {
      const proximos = [];
      for (const item of melhores) {
        for (let i = item.i; i <= pool.length - (faltam - j); i++) {
          const cand = pool[i];
          if (unicosEspecie && item.t.some(x => x.especie === cand.especie)) continue;
          const t = item.t.concat(cand);
          proximos.push({ t, i: i + 1, nota: avaliarTime(t, ctx).nota });
        }
      }
      if (!proximos.length) return null;
      melhores = proximos.sort((a, b) => b.nota - a.nota).slice(0, largura);
    }
    return melhores[0];
  }

  function escolher(lista, opcoes = {}) {
    if (!lista?.length) return [];
    const listaNorm = opcoes._norm ? lista : lista.map(normalizarPeca);
    const ctx = opcoes._ctx || criarContexto(listaNorm, opcoes);
    const maxUnicas = ctx.modo === 'ginasio' ? new Set(listaNorm.map(p => p.especie)).size : listaNorm.length;
    const n = Math.min(5, maxUnicas);
    if (n <= 0) return [];

    const candidatos = filtrarCandidatos(listaNorm, ctx, 96);

    // Busca principal + buscas com sementes de arquétipos que só fecham com 3-5 peças
    const sementes = [[]];
    const melhorComPas = pas => candidatos.find(p => p.pas === pas);
    const rd = melhorComPas('rain_dance');
    if (rd && candidatos.filter(p => p.bstAte500).length >= 2) sementes.push([rd]);
    const sw = melhorComPas('swarm');
    if (sw && candidatos.filter(p => p.tipos.includes('BUG')).length >= 2) sementes.push([sw]);
    const intm = melhorComPas('intimidate');
    if (intm) sementes.push([intm]);
    const ch = melhorComPas('charm');
    if (ch) sementes.push([ch]);

    let campeao = null;
    for (const semente of sementes) {
      const res = executarBeam(candidatos, n, ctx, semente, semente.length ? 45 : 70);
      if (res && (!campeao || res.nota > campeao.nota)) campeao = res;
    }
    return campeao ? campeao.t : candidatos.slice(0, n);
  }

  function assinaturaLista(lista){
    return lista.map(p => p.id + ':' + p.poder + ':' + p.alc + ':' + (p.posto ? 1 : 0) + ':' + p.pas + ':' + p.nivel).join('|');
  }

  function prioridadeFrente(p){
    const tanque = p.pas === 'rocky_helmet' ? 3 : p.pas === 'iron_defense' ? 2.8 : p.pas === 'dig' ? 2.4 : p.pas === 'leech_seed' ? 1.8 : 0;
    const protegerAura = AURA_SUPORTE.has(p.pas) ? -1.2 : 0;
    return tanque + protegerAura;
  }

  function posicionar(time) {
    if (!time?.length) return [];
    const pecas = time.map(normalizarPeca);
    const filas = [
      [2,3,1,4,0,5],
      [9,12,7,10,8,11,6,13],
      [16,19,15,20,17,18,14,21],
      [23,24,22,25],
      [27,28,26,29]
    ];

    const temMelee = pecas.some(p => p.alc === 1);
    const minAlc = Math.min(...pecas.map(p => p.alc || 1));

    // Escolher quem vai em cada fileira desejada
    let tanqueImprovisadoId = null;
    if (!temMelee) {
      const candidatoFrente = pecas
        .filter(p => p.alc === minAlc)
        .sort((a, b) =>
          (prioridadeFrente(b) - prioridadeFrente(a)) ||
          (b.resistencia - a.resistencia) ||
          (b.poder - a.poder)
        )[0];
      tanqueImprovisadoId = candidatoFrente?.id ?? null;
    }

    const alvoLinha = p => {
      if (p.alc === 1 || (tanqueImprovisadoId !== null && p.id === tanqueImprovisadoId)) return 0;
      const baseLinha = Math.max(1, Math.min(4, (p.alc || 2) - 1));
      // Suportes globais/auras à distância ficam uma fileira mais protegidos
      if (AURA_SUPORTE.has(p.pas) && baseLinha < 4) return baseLinha + 1;
      return baseLinha;
    };

    const ordem = [...pecas].sort((a, b) => {
      const la = alvoLinha(a), lb = alvoLinha(b);
      if (la !== lb) return la - lb;
      if (la === 0) {
        return (prioridadeFrente(b) - prioridadeFrente(a)) ||
               (b.resistencia - a.resistencia) ||
               (b.poder - a.poder);
      }
      // Na retaguarda, maiores carregadores/executores pegam casas mais protegidas no centro
      const carryA = (a.pas === 'swarm' || a.pas === 'assurance' || a.pas === 'charm' ? 1 : 0);
      const carryB = (b.pas === 'swarm' || b.pas === 'assurance' || b.pas === 'charm' ? 1 : 0);
      return (carryB - carryA) || (b.poder - a.poder) || (b.vel - a.vel);
    });

    const pegarCasa = desejada => {
      const offsets = [0, 1, -1, 2, -2, 3, -3, 4, -4];
      for (const off of offsets) {
        const l = desejada + off;
        if (l >= 0 && l < filas.length && filas[l].length) {
          return { linha: l, casa: filas[l].shift() };
        }
      }
      return { linha: 0, casa: 0 };
    };

    return ordem.map(p => {
      const { linha, casa } = pegarCasa(alvoLinha(p));
      return { ...p, casa, linha };
    });
  }

  function estimarGanhoPontos(atualEval, novoEval, qtdTimes = 10, opts = {}) {
    const a = atualEval && typeof atualEval === 'object' ? atualEval : {};
    const b = novoEval && typeof novoEval === 'object' ? novoEval : {};
    const qtdNum = (qtdTimes === undefined || qtdTimes === null || qtdTimes === '') ? 10 : Number(qtdTimes);
    const nTimes = Number.isFinite(qtdNum) ? Math.max(1, Math.min(200, Math.round(qtdNum))) : 10;

    const gvRaw = opts?.ganhoVitoria;
    const pdRaw = opts?.perdaDerrota;
    const escRaw = opts?.escalaTatica;
    const wrRaw = opts?.baseWinRate;

    const ganhoVitoria = (gvRaw !== undefined && gvRaw !== null && gvRaw !== '' && Number.isFinite(Number(gvRaw)) && Number(gvRaw) > 0)
      ? Number(gvRaw) : 25;
    const perdaDerrota = (pdRaw !== undefined && pdRaw !== null && pdRaw !== '' && Number.isFinite(Number(pdRaw)) && Number(pdRaw) >= 0)
      ? Number(pdRaw) : 18;
    const escalaTatica = (escRaw !== undefined && escRaw !== null && escRaw !== '' && Number.isFinite(Number(escRaw)) && Number(escRaw) > 0)
      ? Number(escRaw) : 120;
    const baseWinRate = (wrRaw !== undefined && wrRaw !== null && wrRaw !== '' && Number.isFinite(Number(wrRaw)))
      ? Math.max(0.08, Math.min(0.92, Number(wrRaw))) : 0.50;

    const poderAntes = Number(a.poder) || 0;
    const poderDepois = Number(b.poder) || 0;
    const notaAntes = Number(a.nota) || 0;
    const notaDepois = Number(b.nota) || 0;

    const deltaPoder = Math.round(poderDepois - poderAntes);
    const rawDeltaNota = notaDepois - notaAntes;
    const deltaNota = Number(rawDeltaNota.toFixed(2));

    const pAntes = baseWinRate;
    let pDepois = pAntes;

    if (Math.abs(rawDeltaNota) > 1e-9) {
      const refNota = Math.max(0.5, Math.abs(notaAntes) || Math.abs(notaDepois) || 1);
      const vantagemRel = rawDeltaNota / refNota;
      const sensibilidade = 4.0 * (120 / escalaTatica);
      const logitBase = Math.log(pAntes / (1 - pAntes));
      const x = logitBase + sensibilidade * vantagemRel;
      const sig = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, x))));
      pDepois = Math.max(0.08, Math.min(0.92, sig));
    } else if (notaAntes === 0 && notaDepois === 0 && deltaPoder !== 0) {
      const refPoder = Math.max(1, poderAntes || poderDepois);
      const vantagemRel = deltaPoder / refPoder;
      const sensibilidade = 4.0 * (120 / escalaTatica);
      const logitBase = Math.log(pAntes / (1 - pAntes));
      const x = logitBase + sensibilidade * vantagemRel;
      const sig = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, x))));
      pDepois = Math.max(0.08, Math.min(0.92, sig));
    }

    const deltaP = pDepois - pAntes;
    const vitoriasExtras = nTimes * deltaP;
    const ptsPorPartida = p => p * ganhoVitoria - (1 - p) * perdaDerrota;
    const pontosExtras = Math.round(nTimes * (ptsPorPartida(pDepois) - ptsPorPartida(pAntes)));
    const deltaWinRatePct = Number((deltaP * 100).toFixed(1));
    const vitoriasArred = Number(vitoriasExtras.toFixed(2));
    const sinalPts = pontosExtras > 0 ? '+' : '';
    const sinalWr = deltaWinRatePct > 0 ? '+' : '';
    const sinalVit = vitoriasArred > 0 ? '+' : '';
    const resumo = pontosExtras === 0 && deltaWinRatePct === 0
      ? '0 pts est. em ' + nTimes + ' confrontos'
      : sinalPts + pontosExtras + ' pts est. em ' + nTimes + ' confrontos (' + sinalWr + deltaWinRatePct + '% WR, ' + sinalVit + vitoriasArred + ' vit.)';

    return {
      qtdTimes: nTimes,
      deltaPoder,
      deltaNota,
      pAntes: Number(pAntes.toFixed(4)),
      pDepois: Number(pDepois.toFixed(4)),
      deltaWinRatePct,
      vitoriasExtras: vitoriasArred,
      pontosExtras,
      ganhoVitoria,
      perdaDerrota,
      resumo
    };
  }

  function indexarCatalogoEspecie(catalogo) {
    const mapa = new Map();
    if (!catalogo) return mapa;
    const iter = catalogo instanceof Map ? catalogo.values() : (Array.isArray(catalogo) ? catalogo : []);
    for (const item of iter) {
      if (!item || typeof item !== 'object') continue;
      const esp = limparTexto(item.especie ?? item.speciesId ?? item.nome ?? '').toLowerCase();
      if (!esp) continue;
      if (!mapa.has(esp)) mapa.set(esp, item);
    }
    return mapa;
  }

  function extrairTiposLista(valor) {
    if (!valor) return [];
    if (Array.isArray(valor)) return [...new Set(valor.map(normalizarTipo).filter(Boolean))];
    if (typeof valor === 'string') {
      return [...new Set(valor.split(/[/,|;\s]+/).map(normalizarTipo).filter(Boolean))];
    }
    return [];
  }

  function normalizarAnuncioRmtParaPeca(anuncio, catalogo = null) {
    if (!anuncio || typeof anuncio !== 'object') return null;
    const ficha = (anuncio.ficha && typeof anuncio.ficha === 'object') ? anuncio.ficha : {};
    const anuncioId = anuncio.id ?? anuncio.anuncioId ?? ficha.id ?? null;
    const moedaRaw = String(anuncio.moeda ?? ficha.moeda ?? 'gold').toLowerCase();
    const moeda = (moedaRaw === 'orb' || moedaRaw === 'orbs' || moedaRaw === 'gema' || moedaRaw === 'gemas') ? 'orb' : 'gold';
    const preco = Number(anuncio.preco) || 0;

    const especieBruta = ficha.speciesId ?? ficha.especie ?? ficha.specie ?? anuncio.speciesId ?? anuncio.especie ?? anuncio.specie ?? ficha.nome ?? anuncio.nome ?? '';
    const especie = String(especieBruta).replace('✨', '').trim();
    const nome = String(ficha.nome ?? anuncio.nome ?? especie ?? (anuncioId != null ? 'Pokémon #' + anuncioId : 'Pokémon')).trim();

    const refCat = catalogo instanceof Map
      ? catalogo.get(limparTexto(especie).toLowerCase())
      : indexarCatalogoEspecie(catalogo).get(limparTexto(especie).toLowerCase());

    const nivel = Number(ficha.level ?? ficha.nivel ?? anuncio.level ?? anuncio.nivel) || 0;

    let tipos = extrairTiposLista(ficha.tipos ?? ficha.elementos ?? ficha.tipo);
    if (!tipos.length) tipos = extrairTiposLista(anuncio.tipos ?? anuncio.elementos ?? anuncio.tipo);
    if (!tipos.length && refCat) tipos = extrairTiposLista(refCat.tipos);

    let passiva = normalizarPassiva(ficha.passiva ?? ficha.passive ?? ficha.pas ?? anuncio.passiva ?? anuncio.passive ?? anuncio.pas ?? '');
    if (!passiva && refCat) passiva = normalizarPassiva(refCat.pas ?? refCat.passiva ?? '');

    const stBruto = (ficha.stats && typeof ficha.stats === 'object') ? ficha.stats
      : ((anuncio.stats && typeof anuncio.stats === 'object') ? anuncio.stats : null);
    const stats = stBruto ? {
      hp: Number(stBruto.hp) || 0,
      atk: Number(stBruto.atk ?? stBruto.attack) || 0,
      def: Number(stBruto.def ?? stBruto.defense) || 0,
      spAtk: Number(stBruto.spAtk ?? stBruto.spa ?? stBruto.specialAttack) || 0,
      spDef: Number(stBruto.spDef ?? stBruto.spd ?? stBruto.specialDefense) || 0,
      speed: Number(stBruto.speed ?? stBruto.vel ?? stBruto.spe) || 0
    } : undefined;
    const statSum = stats ? (stats.hp + stats.atk + stats.def + stats.spAtk + stats.spDef + stats.speed) : 0;

    const bstNum = Number(ficha.bst ?? anuncio.bst ?? refCat?.bst);
    let bst = (Number.isFinite(bstNum) && bstNum > 0) ? Math.round(bstNum) : undefined;
    if (bst === undefined && statSum > 0 && statSum <= 800) {
      bst = Math.round(statSum);
    }

    const alcRaw = Number(ficha.alc ?? ficha.alcance ?? anuncio.alc ?? anuncio.alcance ?? refCat?.alc);
    const alc = [1, 2, 3, 4].includes(alcRaw)
      ? alcRaw
      : (DEFESA_FRENTE.has(passiva) ? 1 : 2);

    const shiny = Boolean(ficha.shiny ?? anuncio.shiny);
    const lendario = Boolean(ficha.lendario ?? ficha.legendary ?? anuncio.lendario ?? anuncio.legendary);
    const mega = Boolean(ficha.mega ?? anuncio.mega);
    const outland = Boolean(ficha.outland ?? anuncio.outland);
    const speciesIdRaw = ficha.speciesId ?? ficha.especieId ?? ficha.pokeId ?? anuncio.speciesId ?? anuncio.especieId ?? anuncio.pokeId ?? null;
    const qualidadeRaw = ficha.qualidade ?? ficha.quality ?? ficha.qual ?? anuncio.qualidade ?? anuncio.quality ?? anuncio.qual ?? null;
    const potenciaBruta = ficha.potencia ?? ficha.pot ?? anuncio.potencia ?? anuncio.pot ?? null;
    const potenciaMatch = typeof potenciaBruta === 'string' ? /^p\s*(\d+)$/i.exec(potenciaBruta.trim()) : null;
    const potencia = potenciaMatch ? Number(potenciaMatch[1]) : (Number(potenciaBruta) || 0);
    const ivRaw = ficha.ivTotal ?? ficha.iv ?? ficha.ivsTotal ?? anuncio.ivTotal ?? anuncio.iv ?? anuncio.ivsTotal ?? null;
    const ivsSrc = (ficha.ivs && typeof ficha.ivs === 'object') ? ficha.ivs
      : ((anuncio.ivs && typeof anuncio.ivs === 'object') ? anuncio.ivs : null);
    const ivs = ivsSrc ? (Array.isArray(ivsSrc) ? ivsSrc.slice() : { ...ivsSrc }) : null;
    const xpRaw = ficha.xp ?? ficha.exp ?? ficha.xpAtual ?? anuncio.xp ?? anuncio.exp ?? anuncio.xpAtual ?? null;
    const xpTotalRaw = ficha.xpTotal ?? anuncio.xpTotal ?? null;
    const xpProximoRaw = ficha.xpProximo ?? ficha.xpNext ?? ficha.xpMax ?? anuncio.xpProximo ?? anuncio.xpNext ?? anuncio.xpMax ?? null;
    const xpPctRaw = ficha.xpPct ?? anuncio.xpPct ?? null;
    const zMove = Boolean(ficha.zMove ?? ficha.zmove ?? ficha.hasZMove ?? anuncio.zMove ?? anuncio.zmove ?? anuncio.hasZMove);

    const poderExplicito = Number(ficha.poder ?? anuncio.poder ?? ficha.power ?? anuncio.power ?? ficha.cp ?? anuncio.cp);
    let poder;
    let poderEstimado = false;
    if (Number.isFinite(poderExplicito) && poderExplicito > 0) {
      poder = Math.round(poderExplicito);
    } else {
      poderEstimado = true;
      const multPot = potencia > 0 && potencia <= 10 ? (1 + potencia * 0.04)
        : (potencia > 10 && potencia <= 100 ? (1 + potencia * 0.002) : 1);
      const multShiny = shiny ? 1.05 : 1;
      const nvEf = Math.max(1, nivelPvPDe(nivel || 100));
      if (statSum > 800) {
        poder = Math.round(statSum * 2.5 * multPot * multShiny);
      } else if ((bst && bst > 0) || statSum > 0) {
        const baseBst = (bst && bst > 0) ? bst : statSum;
        poder = Math.round(baseBst * (nvEf / 10) * 1.4 * multPot * multShiny);
      } else if (nivel > 0) {
        poder = Math.round(nvEf * 65 * multPot * multShiny);
      } else {
        poder = 1000;
      }
    }

    const vel = Number(stats?.speed ?? ficha.vel ?? anuncio.vel ?? refCat?.vel) || 0;
    const uid = anuncioId != null ? String(anuncioId) : '';

    return normalizarPeca({
      id: 'rmt_' + (uid || Math.random().toString(36).slice(2, 8)),
      uid,
      nome,
      specie: especie || nome,
      especie: especie || nome,
      nivel,
      nivelPvP: nivelPvPDe(nivel),
      poder,
      poderEstimado,
      potencia,
      tipos,
      pas: passiva,
      passiva,
      bst,
      stats,
      vel,
      alc,
      shiny,
      lendario,
      zMove,
      _rmt: {
        anuncioId,
        preco,
        moeda,
        vendedorId: anuncio.vendedorId ?? null,
        compravelEm: anuncio.compravelEm ?? null,
        estado: anuncio.estado ?? 'aberto',
        speciesId: speciesIdRaw,
        qualidade: qualidadeRaw,
        potencia: potencia > 0 ? potencia : null,
        iv: ivRaw,
        ivs,
        xp: xpRaw,
        xpTotal: xpTotalRaw,
        xpProximo: xpProximoRaw,
        xpPct: xpPctRaw,
        mega,
        outland
      }
    });
  }

  function casaPapelRmt(peca, papel) {
    if (!papel) return true;
    if (papel === 'frente') return peca.alc <= 2 || DEFESA_FRENTE.has(peca.pas);
    if (papel === 'aura') return AURA_SUPORTE.has(peca.pas);
    if (papel === 'distancia') return peca.alc >= 3;
    return true;
  }

  function encontrarUpgradesRmt(timeBase, anuncios, opcoes = {}) {
    if (!Array.isArray(anuncios) || !anuncios.length) return [];

    const modo = MODOS.has(opcoes.modo) ? opcoes.modo : 'ranqueado';
    const moedaFiltro = (opcoes.moeda === 'orb' || opcoes.moeda === 'ambos') ? opcoes.moeda : 'gold';
    const saldoGold = Math.max(0, Number(opcoes.saldoGold) || 0);
    const saldoOrb = Math.max(0, Number(opcoes.saldoOrb) || 0);
    const tetoGoldRaw = Number(opcoes.tetoGold);
    const tetoOrbRaw = Number(opcoes.tetoOrb);
    const orcamentoGold = (Number.isFinite(tetoGoldRaw) && tetoGoldRaw > 0)
      ? Math.min(saldoGold, tetoGoldRaw)
      : saldoGold;
    const orcamentoOrb = (Number.isFinite(tetoOrbRaw) && tetoOrbRaw > 0)
      ? Math.min(saldoOrb, tetoOrbRaw)
      : saldoOrb;

    if (moedaFiltro === 'gold' && !(orcamentoGold > 0)) return [];
    if (moedaFiltro === 'orb' && !(orcamentoOrb > 0)) return [];
    if (moedaFiltro === 'ambos' && !(orcamentoGold > 0) && !(orcamentoOrb > 0)) return [];

    const meuId = opcoes.meuId;
    const papelFiltro = String(opcoes.papel ?? '').toLowerCase().trim();
    const passivaFiltro = opcoes.passiva ? normalizarPassiva(opcoes.passiva) : '';
    const tipoFiltro = opcoes.tipo ? normalizarTipo(opcoes.tipo) : '';
    const nivelMin = Math.max(0, Number(opcoes.nivelMin) || 0);
    const soShiny = Boolean(opcoes.soShiny);
    const soLendario = Boolean(opcoes.soLendario);
    const bstMax500 = Boolean(opcoes.bstMax500);
    const ordenar = opcoes.ordenar === 'custo_beneficio' ? 'custo_beneficio' : 'ganho';
    const qtdTimes = opcoes.qtdTimes ?? 10;
    const limite = Math.max(1, Math.min(100, Number(opcoes.limite) || 12));
    const maxSlots = Math.max(1, Math.min(6, Number(opcoes.maxSlots) || 5));

    const catalogoIdx = indexarCatalogoEspecie(opcoes.catalogo);
    const vistosAnuncio = new Set();
    const candidatos = [];

    for (let i = 0; i < anuncios.length; i++) {
      const raw = anuncios[i];
      if (!raw || typeof raw !== 'object') continue;
      if (raw.tipo && raw.tipo !== 'pokemon') continue;
      if (raw.estado && raw.estado !== 'aberto') continue;

      if (meuId != null && raw.vendedorId != null && String(raw.vendedorId).trim() !== '') {
        if (String(raw.vendedorId) === String(meuId) || Number(raw.vendedorId) === Number(meuId)) continue;
      }

      const moedaRaw = String(raw.moeda ?? 'gold').toLowerCase();
      const moedaAnuncio = (moedaRaw === 'orb' || moedaRaw === 'orbs' || moedaRaw === 'gema' || moedaRaw === 'gemas') ? 'orb' : 'gold';
      if (moedaFiltro !== 'ambos' && moedaAnuncio !== moedaFiltro) continue;

      const preco = Number(raw.preco);
      if (!Number.isFinite(preco) || preco <= 0) continue;

      const orcamento = moedaAnuncio === 'orb' ? orcamentoOrb : orcamentoGold;
      if (!(orcamento > 0) || preco > orcamento) continue;

      const anuncioKey = raw.id ?? raw.anuncioId;
      if (anuncioKey != null) {
        const k = moedaAnuncio + ':' + String(anuncioKey);
        if (vistosAnuncio.has(k)) continue;
        vistosAnuncio.add(k);
      }

      const peca = normalizarAnuncioRmtParaPeca(raw, catalogoIdx);
      if (!peca) continue;

      if (papelFiltro && !casaPapelRmt(peca, papelFiltro)) continue;
      if (passivaFiltro && peca.pas !== passivaFiltro) continue;
      if (tipoFiltro && !peca.tipos.includes(tipoFiltro)) continue;
      if (nivelMin > 0 && peca.nivel < nivelMin) continue;
      if (soShiny && !peca.shiny) continue;
      if (soLendario && !peca.lendario) continue;
      if (bstMax500 && !(typeof peca.bst === 'number' && peca.bst > 0 && peca.bst <= 500)) continue;

      candidatos.push(peca);
    }

    if (!candidatos.length) return [];

    const baseNorm = (Array.isArray(timeBase) ? timeBase : []).map(normalizarPeca);
    const ctx = criarContexto(baseNorm.length ? baseNorm : candidatos, { modo });
    for (const c of candidatos) {
      if (!ctx.perfilPorId.has(c.id)) ctx.perfilPorId.set(c.id, perfilTiposPeca(c.tipos));
    }

    const baseEval = baseNorm.length
      ? avaliarTime(baseNorm, ctx)
      : { nota: 0, poder: 0, baseSoma: 0, sinergias: [], alertas: [], coberturaOfensiva: 0, tiposUnicos: 0, vulneraveis: [] };

    const sinBase = new Set(baseEval.sinergias || []);
    const altBase = new Set(baseEval.alertas || []);
    const chaveEspecie = p => limparTexto(p.especie || p.nome).toLowerCase();
    const semDuplicataEspecie = team => {
      const s = new Set();
      for (const p of team) {
        const k = chaveEspecie(p);
        if (s.has(k)) return false;
        s.add(k);
      }
      return true;
    };

    const upgrades = [];

    for (const cand of candidatos) {
      let melhorEval = null;
      let melhorSlot = -1; // -1 = adiciona em vaga livre

      for (let slotIdx = 0; slotIdx < baseNorm.length; slotIdx++) {
        const sim = baseNorm.slice();
        sim[slotIdx] = cand;
        if (modo === 'ginasio' && !semDuplicataEspecie(sim)) continue;
        const ev = avaliarTime(sim, ctx);
        if (!melhorEval || ev.nota > melhorEval.nota || (ev.nota === melhorEval.nota && ev.poder > melhorEval.poder)) {
          melhorEval = ev;
          melhorSlot = slotIdx;
        }
      }

      if (baseNorm.length < maxSlots) {
        const sim = baseNorm.concat(cand);
        if (modo !== 'ginasio' || semDuplicataEspecie(sim)) {
          const ev = avaliarTime(sim, ctx);
          if (!melhorEval || ev.nota > melhorEval.nota || (ev.nota === melhorEval.nota && ev.poder > melhorEval.poder)) {
            melhorEval = ev;
            melhorSlot = -1;
          }
        }
      }

      if (!melhorEval) continue;

      const rawDeltaNota = melhorEval.nota - baseEval.nota;
      const deltaPoder = Math.round((melhorEval.poder || 0) - (baseEval.poder || 0));
      const ehUpgrade = rawDeltaNota > 0.05 || (rawDeltaNota >= 0 && deltaPoder > 0);
      if (!ehUpgrade) continue;

      const ganhoPts = estimarGanhoPontos(baseEval, melhorEval, qtdTimes);
      const preco = cand._rmt.preco;
      const ganhoRef = rawDeltaNota > 0 ? rawDeltaNota : (deltaPoder / Math.max(1, ctx.maxPoder));
      const custoBeneficio = Number((ganhoRef / Math.max(1, preco)).toPrecision(6));
      const sinergiasNovas = (melhorEval.sinergias || []).filter(s => !sinBase.has(s));
      const alertasNovos = (melhorEval.alertas || []).filter(a => !altBase.has(a));
      const rmtMeta = cand._rmt || {};
      const nomeLimpo = String(cand.nome || cand.especie || '').replace(/✨/g, '').trim();
      const alvoPrecificador = {
        nome: nomeLimpo || cand.especie,
        shiny: Boolean(cand.shiny),
        lendario: Boolean(cand.lendario),
        mega: Boolean(rmtMeta.mega),
        outland: Boolean(rmtMeta.outland)
      };
      if (rmtMeta.speciesId != null && String(rmtMeta.speciesId).trim() !== '') alvoPrecificador.speciesId = rmtMeta.speciesId;
      if (rmtMeta.qualidade != null && rmtMeta.qualidade !== '') alvoPrecificador.qualidade = rmtMeta.qualidade;
      if (rmtMeta.potencia != null && Number(rmtMeta.potencia) > 0) alvoPrecificador.potencia = Number(rmtMeta.potencia);
      else if (cand.potencia > 0) alvoPrecificador.potencia = cand.potencia;
      if (rmtMeta.ivs) alvoPrecificador.ivs = Array.isArray(rmtMeta.ivs) ? rmtMeta.ivs.slice() : { ...rmtMeta.ivs };
      if (rmtMeta.iv != null && rmtMeta.iv !== '' && Number(rmtMeta.iv) > 0) alvoPrecificador.iv = Number(rmtMeta.iv);
      if (cand.nivel > 0) alvoPrecificador.level = cand.nivel;
      if (rmtMeta.xp != null && rmtMeta.xp !== '' && Number(rmtMeta.xp) >= 0) alvoPrecificador.xp = Number(rmtMeta.xp);
      if (rmtMeta.xpTotal != null && rmtMeta.xpTotal !== '' && Number(rmtMeta.xpTotal) > 0) alvoPrecificador.xpTotal = Number(rmtMeta.xpTotal);
      if (rmtMeta.xpProximo != null && rmtMeta.xpProximo !== '' && Number(rmtMeta.xpProximo) > 0) alvoPrecificador.xpProximo = Number(rmtMeta.xpProximo);
      if (rmtMeta.xpPct != null && rmtMeta.xpPct !== '') alvoPrecificador.xpPct = rmtMeta.xpPct;

      upgrades.push({
        anuncioId: cand._rmt.anuncioId,
        nome: cand.nome,
        especie: cand.especie,
        nivel: cand.nivel,
        poder: cand.poder,
        poderEstimado: Boolean(cand.poderEstimado),
        tipos: cand.tipos,
        passiva: cand.pas,
        alc: cand.alc,
        bst: typeof cand.bst === 'number' ? cand.bst : null,
        shiny: Boolean(cand.shiny),
        lendario: Boolean(cand.lendario),
        preco,
        moeda: cand._rmt.moeda,
        alvoPrecificador,
        substitui: melhorSlot >= 0 ? {
          nome: baseNorm[melhorSlot].nome,
          especie: baseNorm[melhorSlot].especie,
          nivel: baseNorm[melhorSlot].nivel,
          poder: baseNorm[melhorSlot].poder,
          slotIdx: melhorSlot
        } : null,
        deltaNota: Number(rawDeltaNota.toFixed(3)),
        deltaPoder,
        notaAntes: Number(baseEval.nota.toFixed(4)),
        notaDepois: Number(melhorEval.nota.toFixed(4)),
        poderAntes: baseEval.poder,
        poderDepois: melhorEval.poder,
        pontosExtras: ganhoPts.pontosExtras,
        vitoriasExtras: ganhoPts.vitoriasExtras,
        deltaWinRatePct: ganhoPts.deltaWinRatePct,
        custoBeneficio,
        sinergiasNovas,
        alertasNovos
      });
    }

    upgrades.sort((a, b) => {
      if (ordenar === 'custo_beneficio') {
        return (b.custoBeneficio - a.custoBeneficio) || (b.deltaNota - a.deltaNota) || (b.deltaPoder - a.deltaPoder);
      }
      return (b.deltaNota - a.deltaNota) || (b.deltaPoder - a.deltaPoder) || (a.preco - b.preco);
    });

    return upgrades.slice(0, limite);
  }

  function chaveAnuncioRmt(anuncio, moedaFallback = 'gold') {
    const moedaRaw = String(anuncio?.moeda ?? anuncio?.ficha?.moeda ?? moedaFallback ?? 'gold').toLowerCase();
    const moeda = (moedaRaw === 'orb' || moedaRaw === 'orbs' || moedaRaw === 'gema' || moedaRaw === 'gemas') ? 'orb' : 'gold';
    const id = anuncio?.id ?? anuncio?.anuncioId;
    if (id != null && String(id).trim() !== '') {
      return moeda + ':' + String(id).trim();
    }
    const f = (anuncio?.ficha && typeof anuncio.ficha === 'object') ? anuncio.ficha : {};
    const sp = String(f.speciesId ?? f.especie ?? f.specie ?? f.nome ?? anuncio?.nome ?? '').trim().toLowerCase();
    const lv = Number(f.level ?? f.nivel ?? anuncio?.level ?? anuncio?.nivel) || 0;
    const pr = Number(anuncio?.preco) || 0;
    const vend = anuncio?.vendedorId != null ? String(anuncio.vendedorId) : '';
    const pot = Number(f.potencia ?? anuncio?.potencia) || 0;
    const sh = (f.shiny ?? anuncio?.shiny) ? '1' : '0';
    return moeda + ':cmp:' + sp + ':' + lv + ':' + pr + ':' + vend + ':' + pot + ':' + sh;
  }

  function montarAreasExtrasRmt(moeda, baseFiltros, escopo) {
    const extras = [];
    if (!baseFiltros.soP5) {
      extras.push({ id: 'soP5', label: 'Potência 5', filtros: { soP5: true, ordem: 'baratos' } });
    }
    if (!baseFiltros.soMega) {
      extras.push({ id: 'soMega', label: 'Mega', filtros: { soMega: true, ordem: 'baratos' } });
    }
    if (!baseFiltros.soLendario) {
      extras.push({ id: 'soLendario', label: 'Lendários', filtros: { soLendario: true, ordem: 'baratos' } });
    }
    if (escopo === 'completo') {
      if (moeda === 'orb' && !baseFiltros.soShiny) {
        extras.push({ id: 'soShiny', label: 'Shinies', filtros: { soShiny: true, ordem: 'baratos' } });
      }
      extras.push({ id: 'fortes', label: 'Mais fortes', filtros: { ordem: 'fortes' } });
    }
    return extras;
  }

  async function varrerMercadoRmt(buscarMercado, opcoes = {}) {
    const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
    const escopo = opts.escopo === 'rapido' ? 'rapido' : 'completo';
    const maxPaginasPadrao = escopo === 'rapido' ? 3 : 40;
    const maxPaginasNum = Number(opts.maxPaginas);
    const maxPaginas = (Number.isFinite(maxPaginasNum) && maxPaginasNum >= 1)
      ? Math.floor(maxPaginasNum)
      : maxPaginasPadrao;
    const maxPaginasAreaNum = Number(opts.maxPaginasArea);
    const maxPaginasArea = (Number.isFinite(maxPaginasAreaNum) && maxPaginasAreaNum >= 1)
      ? Math.floor(maxPaginasAreaNum)
      : (escopo === 'rapido' ? Math.min(maxPaginas, 2) : Math.min(maxPaginas, 10));

    const aguardarCooldown = opts.aguardarCooldown !== false;
    const varrerAreasExtras = Boolean(opts.varrerAreasExtras);
    const deveCancelar = typeof opts.deveCancelar === 'function' ? opts.deveCancelar : null;
    const onPagina = typeof opts.onPagina === 'function' ? opts.onPagina : null;
    const checarCancelar = () => {
      if (!deveCancelar) return false;
      try { return Boolean(deveCancelar()); } catch { return false; }
    };

    const moedasLista = [];
    if (Array.isArray(opts.moedas)) {
      for (const item of opts.moedas) {
        if (!item || typeof item !== 'object') continue;
        const mRaw = String(item.moeda ?? '').toLowerCase();
        const moeda = (mRaw === 'orb' || mRaw === 'orbs' || mRaw === 'gema' || mRaw === 'gemas')
          ? 'orb'
          : ((mRaw === 'gold' || mRaw === 'ouro') ? 'gold' : '');
        if (!moeda) continue;
        const temMax = item.max != null && item.max !== '';
        const maxNum = temMax ? Number(item.max) : null;
        if (temMax && (!Number.isFinite(maxNum) || maxNum <= 0)) continue;
        moedasLista.push({
          moeda,
          max: maxNum,
          label: item.label || (moeda === 'orb' ? 'Gemas' : 'Ouro')
        });
      }
    }

    const moedasPermitidas = new Set(moedasLista.map(m => m.moeda));
    const mapaAnuncios = new Map();
    if (Array.isArray(opts.anunciosIniciais)) {
      for (let i = 0; i < opts.anunciosIniciais.length; i++) {
        const raw = opts.anunciosIniciais[i];
        if (!raw || typeof raw !== 'object') continue;
        const mRaw = String(raw.moeda ?? raw.ficha?.moeda ?? 'gold').toLowerCase();
        const mNorm = (mRaw === 'orb' || mRaw === 'orbs' || mRaw === 'gema' || mRaw === 'gemas') ? 'orb' : 'gold';
        if (moedasPermitidas.size > 0 && !moedasPermitidas.has(mNorm)) continue;
        const norm = raw.moeda === mNorm ? raw : { ...raw, moeda: mNorm };
        mapaAnuncios.set(chaveAnuncioRmt(norm, mNorm), norm);
      }
    }

    const erros = [];
    const areasConsultadas = [];
    const areasSet = new Set();
    const totalServidorPorMoeda = {};
    let paginasConsultadas = 0;
    let truncado = false;
    let cancelado = false;

    if (typeof buscarMercado !== 'function') {
      erros.push({ moeda: null, area: null, pagina: 0, origem: 'bridge', erro: 'Função buscarMercado indisponível.' });
      return {
        anuncios: [...mapaAnuncios.values()],
        paginasConsultadas,
        areasConsultadas,
        totalServidorPorMoeda,
        truncado,
        cancelado,
        erros
      };
    }

    const nivelMin = Math.max(0, Number(opts.nivelMin) || 0);
    const bstMaxRaw = Number(opts.bstMax);
    const bstMax = (Number.isFinite(bstMaxRaw) && bstMaxRaw > 0)
      ? Math.floor(bstMaxRaw)
      : (opts.bstMax500 ? 500 : 0);
    const elementosBase = Array.isArray(opts.elementos)
      ? opts.elementos.map(e => String(e ?? '').trim()).filter(Boolean)
      : (opts.tipo ? [String(opts.tipo).trim()] : []);
    const buscaBase = opts.busca ? String(opts.busca).trim() : '';
    const ordemBase = (typeof opts.ordem === 'string' && opts.ordem.trim()) ? opts.ordem.trim() : 'baratos';
    const timeoutMs = (Number.isFinite(Number(opts.timeoutMs)) && Number(opts.timeoutMs) > 0)
      ? Number(opts.timeoutMs)
      : undefined;

    const baseFiltros = {
      soShiny: Boolean(opts.soShiny),
      soLendario: Boolean(opts.soLendario),
      soP5: Boolean(opts.soP5),
      soMega: Boolean(opts.soMega)
    };

    const executarArea = async (item, area, limitePaginas) => {
      let porPagina = 0;
      let totalPaginasServidor = 1;
      let totalServidorArea = 0;
      let areaTruncada = false;
      const vistosNaArea = new Set();
      const chaveArea = item.moeda + ':' + area.id;

      for (let pagina = 0; pagina < limitePaginas; pagina++) {
        if (checarCancelar()) {
          cancelado = true;
          break;
        }

        const pedido = {
          moeda: item.moeda,
          precoMax: (item.max != null && item.max > 0) ? item.max : undefined,
          nivelMin: nivelMin > 0 ? nivelMin : undefined,
          bstMax: bstMax > 0 ? bstMax : undefined,
          elementos: elementosBase,
          busca: buscaBase || undefined,
          soShiny: Boolean(baseFiltros.soShiny || area.filtros.soShiny),
          soLendario: Boolean(baseFiltros.soLendario || area.filtros.soLendario),
          soP5: Boolean(baseFiltros.soP5 || area.filtros.soP5),
          soMega: Boolean(baseFiltros.soMega || area.filtros.soMega),
          ordem: area.filtros.ordem || ordemBase,
          pagina,
          aguardarCooldown
        };
        if (timeoutMs !== undefined) pedido.timeoutMs = timeoutMs;

        let resp;
        try {
          resp = await buscarMercado(pedido);
        } catch (err) {
          erros.push({
            moeda: item.moeda,
            area: area.id,
            pagina,
            origem: 'excecao',
            erro: err?.message || ('Erro ao consultar ' + area.label + ' em ' + item.label + '.')
          });
          break;
        }

        if (!resp || !resp.ok) {
          erros.push({
            moeda: item.moeda,
            area: area.id,
            pagina,
            origem: resp?.origem || 'erro',
            erro: resp?.erro || ('Falha ao consultar ' + area.label + ' em ' + item.label + '.')
          });
          break;
        }

        paginasConsultadas++;
        if (!areasSet.has(chaveArea)) {
          areasSet.add(chaveArea);
          areasConsultadas.push(chaveArea);
        }

        const linhasRaw = Array.isArray(resp.linhas) ? resp.linhas : [];
        const linhasPagina = [];
        let novosNaArea = 0;

        for (let k = 0; k < linhasRaw.length; k++) {
          const l = linhasRaw[k];
          if (!l || typeof l !== 'object') continue;
          const mRaw = String(l.moeda ?? item.moeda).toLowerCase();
          const mNorm = (mRaw === 'orb' || mRaw === 'orbs' || mRaw === 'gema' || mRaw === 'gemas') ? 'orb' : 'gold';
          const norm = l.moeda === mNorm ? l : { ...l, moeda: mNorm };
          linhasPagina.push(norm);
          const chave = chaveAnuncioRmt(norm, mNorm);
          if (!vistosNaArea.has(chave)) {
            vistosNaArea.add(chave);
            novosNaArea++;
          }
          mapaAnuncios.set(chave, norm);
        }

        const totalResp = Number(resp.total);
        if (Number.isFinite(totalResp) && totalResp >= 0) {
          totalServidorArea = totalResp;
          if (area.id === 'vitrine') {
            totalServidorPorMoeda[item.moeda] = Math.max(totalServidorPorMoeda[item.moeda] || 0, totalResp);
          }
        }

        if (porPagina === 0 && linhasPagina.length > 0) {
          porPagina = Math.max(1, linhasPagina.length);
        }
        if (totalServidorArea > 0 && porPagina > 0) {
          totalPaginasServidor = Math.max(1, Math.ceil(totalServidorArea / porPagina));
        } else if (linhasPagina.length === 0) {
          totalPaginasServidor = Math.max(1, pagina + 1);
        }

        const totalPaginasAlvo = Math.min(limitePaginas, totalPaginasServidor);
        const canceladoAgora = checarCancelar();
        if (canceladoAgora) cancelado = true;

        if (onPagina) {
          try {
            onPagina({
              moeda: item.moeda,
              moedaLabel: item.label,
              area: area.id,
              areaLabel: area.label,
              pagina,
              totalPaginas: totalPaginasAlvo,
              totalPaginasServidor,
              linhasPagina,
              todosAnuncios: [...mapaAnuncios.values()],
              totalServidor: totalServidorArea,
              cancelado: canceladoAgora
            });
          } catch { /* callback externo */ }
        }

        if (cancelado) break;
        if (linhasPagina.length === 0) break;
        if (pagina > 0 && novosNaArea === 0) break;
        if (pagina + 1 >= totalPaginasServidor) break;

        if (pagina + 1 >= limitePaginas && pagina + 1 < totalPaginasServidor) {
          areaTruncada = true;
          truncado = true;
        }
      }

      return { areaTruncada };
    };

    for (let i = 0; i < moedasLista.length; i++) {
      if (cancelado || checarCancelar()) {
        cancelado = true;
        break;
      }
      const item = moedasLista[i];
      if (totalServidorPorMoeda[item.moeda] === undefined) {
        totalServidorPorMoeda[item.moeda] = 0;
      }

      const geral = await executarArea(item, { id: 'vitrine', label: 'Vitrine', filtros: { ordem: ordemBase } }, maxPaginas);
      if (cancelado) break;

      const deveVarrerExtras = escopo === 'rapido' || geral.areaTruncada || varrerAreasExtras;
      if (deveVarrerExtras) {
        const extras = montarAreasExtrasRmt(item.moeda, baseFiltros, escopo);
        for (let e = 0; e < extras.length; e++) {
          if (cancelado || checarCancelar()) {
            cancelado = true;
            break;
          }
          await executarArea(item, extras[e], maxPaginasArea);
        }
      }
    }

    return {
      anuncios: [...mapaAnuncios.values()],
      paginasConsultadas,
      areasConsultadas,
      totalServidorPorMoeda,
      truncado,
      cancelado,
      erros
    };
  }

  const PVP_API = {
    escolher,
    posicionar,
    combinacoes,
    analisarSinergias,
    analisarFraquezas,
    avaliarTime,
    criarContexto,
    filtrarCandidatos,
    pontuarPeca,
    normalizarTipo,
    normalizarPassiva,
    normalizarPeca,
    nivelPvPDe,
    nivelEfetivoDe,
    assinaturaLista,
    estimarGanhoPontos,
    normalizarAnuncioRmtParaPeca,
    encontrarUpgradesRmt,
    varrerMercadoRmt,
    PASSIVAS,
    EFETIVIDADE,
    TIPOS_CANONICOS,
    MODOS
  };

  if (typeof globalThis !== 'undefined') globalThis.__pokeidlePvpTest = PVP_API;

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = PVP_API;
    return;
  }

  if (window !== top || location.hostname !== 'pokeidle.io') return;
  const formato = n => Math.round(Number(n) || 0).toLocaleString('pt-BR');
  const soma = time => time.reduce((s, p) => s + p.poder, 0);
  const MODO_LABEL = { ranqueado: 'Ranqueado', showdown: 'Showdown', ginasio: 'Ginásio', atual: 'Atual' };
  const STORAGE_CONFRONTOS = 'pokeidle_pvp_confrontos_v1';

  const fallbackEstado = { gold: 0, orb: 0, userId: null, nick: null, conectado: false };
  try {
    if (window.__pokeidleHunt?.on) {
      window.__pokeidleHunt.on('estado', e => {
        if (!e || typeof e !== 'object') return;
        if (e.id != null) fallbackEstado.userId = e.id;
        if (typeof e.nick === 'string') fallbackEstado.nick = e.nick;
        const g = Number(e.gold ?? e.ouro);
        if (Number.isFinite(g)) fallbackEstado.gold = g;
        const o = Number(e.orbs ?? e.orb ?? e.gemas);
        if (Number.isFinite(o)) fallbackEstado.orb = o;
        fallbackEstado.conectado = true;
      });
    }
  } catch { /* fallback silencioso */ }

  function lerSaldoVivo() {
    const bridge = globalThis.__pokeidleRmtAuto;
    if (bridge?.obterSaldo) {
      try {
        const s = bridge.obterSaldo();
        if (s && typeof s === 'object') {
          return {
            gold: Math.max(0, Number(s.gold) || 0),
            orb: Math.max(0, Number(s.orb ?? s.orbs) || 0),
            userId: s.userId ?? s.id ?? fallbackEstado.userId,
            nick: s.nick ?? fallbackEstado.nick,
            conectado: Boolean(s.conectado)
          };
        }
      } catch { /* segue fallback */ }
    }
    if (bridge?.hook?.eu) {
      try {
        const eu = bridge.hook.eu();
        return {
          gold: Math.max(0, Number(eu?.gold) || 0),
          orb: Math.max(0, Number(eu?.orbs ?? eu?.orb) || 0),
          userId: eu?.id ?? fallbackEstado.userId,
          nick: eu?.nick ?? fallbackEstado.nick,
          conectado: Boolean(bridge.hook.conectado?.())
        };
      } catch { /* segue fallback */ }
    }
    return { ...fallbackEstado };
  }

  function carregarQtdConfrontos() {
    try {
      const v = Number(localStorage.getItem(STORAGE_CONFRONTOS));
      if (Number.isFinite(v) && v >= 1 && v <= 200) return Math.round(v);
    } catch { /* ignore */ }
    return 10;
  }

  function salvarQtdConfrontos(n) {
    try { localStorage.setItem(STORAGE_CONFRONTOS, String(n)); } catch { /* ignore */ }
  }

  function papelVisual(p){
    if (p.linha === 0) return 'frente';
    if (AURA_SUPORTE.has(p.pas)) return 'aura';
    return 'fundo';
  }

  function montar(editor) {
    const host = document.createElement('div');
    host.id = 'deck-pvp';
    editor.append(host);
    const ui = host.attachShadow({ mode: 'open' });
    const opcoesPassiva = Object.entries(PASSIVAS)
      .map(([k, info]) => '<option value="' + k + '">' + info.label + ' (' + info.tipo + ')</option>')
      .join('');
    const opcoesTipo = TIPOS_CANONICOS
      .map(t => '<option value="' + t + '">' + t + '</option>')
      .join('');
    const qtdInicial = carregarQtdConfrontos();

    ui.innerHTML = `<style>
    :host{--bg:#0c121b;--bg2:#121b28;--bg3:#182436;--bd:#243347;--bd2:#344a66;--tx:#e6eef8;--tx2:#8fa4be;--ac:#5eead4;--acbg:#112e2e;--actx:#072623;--ok:#4ade80;--warn:#fbbf24;--wbg:#29200f;--wbd:#564018;--err:#f87171}
    *{box-sizing:border-box}[hidden]{display:none!important}
    button,select,input{font:600 12px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg2);color:var(--tx);border:1px solid var(--bd);border-radius:6px;padding:6px 8px}
    button,select{cursor:pointer}
    button:hover,select:hover{background:var(--bg3);border-color:var(--bd2)}
    button:disabled{opacity:.45;cursor:default;pointer-events:none}
    input[type="number"]{font-weight:600;font-variant-numeric:tabular-nums;min-width:0}
    input[type="number"]::placeholder{color:#6d829d;font-weight:400}
    #abrir{position:fixed;right:8px;bottom:12%;z-index:2147483500;pointer-events:auto;display:inline-flex;align-items:center;gap:6px;background:var(--bg);color:var(--tx);border:1px solid #2b4a4b;border-radius:999px;padding:7px 12px;box-shadow:0 3px 10px #0008;contain:layout style paint}
    #abrir:hover{background:var(--bg2);border-color:var(--ac)}
    .dot{width:7px;height:7px;border-radius:50%;background:var(--ac);flex:none}
    section{position:fixed;right:8px;top:5vh;z-index:2147483646;pointer-events:auto;color:var(--tx);background:var(--bg);border:1px solid var(--bd2);border-radius:10px;box-shadow:0 4px 14px #0008;padding:11px;width:min(404px,calc(100vw - 16px));max-height:88vh;overflow:auto;text-align:left;font:12px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;contain:layout style paint;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
    header,nav,footer{display:flex;align-items:center;gap:6px;justify-content:space-between}
    header{padding-bottom:7px;border-bottom:1px solid var(--bd)}
    .hd-l{display:flex;align-items:center;gap:6px;min-width:0}
    header strong{font-size:13px;letter-spacing:.01em}
    .tag-modo{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;padding:2px 6px;border-radius:4px;background:var(--acbg);color:var(--ac);border:1px solid #1f4f4d}
    #fechar{padding:3px 7px;line-height:1;font-size:14px;color:var(--tx2);background:transparent;border-color:transparent}
    #fechar:hover{color:var(--tx);background:var(--bg2);border-color:var(--bd)}
    .bar-top{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:7px 0}
    .tabs{display:inline-flex;gap:4px;background:#080d14;border:1px solid var(--bd);border-radius:7px;padding:2px}
    .tab{padding:4px 9px;font-size:11px;border:1px solid transparent;background:transparent;color:var(--tx2);border-radius:5px}
    .tab:hover{color:var(--tx);background:var(--bg2);border-color:transparent}
    .tab.on{background:var(--acbg);color:var(--ac);border-color:#1f4f4d}
    .conf-box{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;color:var(--tx2)}
    .conf-box input{width:54px;padding:4px 6px;font-size:11.5px;text-align:center}
    nav{margin:6px 0 8px}nav select{flex:1;min-width:0;padding:6px 8px}
    output{display:block;padding:6px 8px;margin:0 0 8px;border-radius:6px;font-size:11.5px;background:var(--bg2);border:1px solid var(--bd);color:var(--ac)}
    output[data-st="err"]{color:var(--err);border-color:#5b262a;background:#231316}
    output[data-st="ok"]{color:var(--ok);border-color:#1f4d32;background:#102419}
    .kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:0 0 7px}
    .kpi{background:var(--bg2);border:1px solid var(--bd);border-radius:6px;padding:5px 7px}
    .kpi span{display:block;font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em}
    .kpi b{font-size:12.5px;font-weight:700;color:var(--tx)}
    .kpi em{font-style:normal;font-size:10.5px;font-weight:600;margin-left:3px}
    .pos{color:var(--ok)}.neg{color:var(--err)}.neu{color:var(--tx2)}
    .proj-pts{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:5px 8px;padding:6px 8px;margin:0 0 8px;background:#0e1c22;border:1px solid #1f4f4d;border-radius:6px;font-size:11px}
    .proj-meta{display:flex;flex-wrap:wrap;gap:6px;color:var(--tx2)}
    .proj-meta b{color:var(--tx);font-weight:700}
    .proj-badge{font-size:11px;font-weight:700;padding:2px 7px;border-radius:4px;background:var(--acbg);color:var(--ok);border:1px solid #1f4f4d;white-space:nowrap}
    .proj-badge.neg{background:#231316;color:var(--err);border-color:#5b262a}
    .proj-badge.neu{background:var(--bg2);color:var(--tx2);border-color:var(--bd)}
    .board-box{background:#080d14;border:1px solid var(--bd);border-radius:7px;padding:7px 7px 6px;margin:0 0 8px}
    .board-hd{display:flex;justify-content:space-between;align-items:center;font-size:10px;color:var(--tx2);margin-bottom:5px;letter-spacing:.02em}
    .leg{display:flex;gap:7px}.leg s{text-decoration:none;display:inline-flex;align-items:center;gap:3px}
    .leg u{display:inline-block;width:6px;height:6px;border-radius:2px}
    .u-frente{background:#5eead4}.u-aura{background:#38bdf8}.u-fundo{background:#86efac}
    article{display:grid;gap:3px}
    article .row{display:flex;align-items:center;justify-content:center;gap:3px}
    article .rl{width:16px;font-size:9.5px;color:#5c728f;text-align:right;margin-right:2px;flex:none}
    article .slots{display:flex;justify-content:center;gap:3px;flex:1}
    article i{display:grid;place-items:center;width:10.5%;height:18px;background:#152030;border:1px solid #1e2d42;border-radius:4px;font:700 11px/1 system-ui;color:transparent;user-select:none}
    article i.ocupada{border-color:transparent;cursor:default}
    article i.p-frente{background:#5eead4;color:#072623}
    article i.p-aura{background:#38bdf8;color:#082032}
    article i.p-fundo{background:#86efac;color:#072a18}
    article i.ativo{outline:2px solid #fff;outline-offset:-1px}
    ol{list-style:none;margin:0 0 8px;padding:0;display:grid;gap:4px}
    ol li{display:grid;grid-template-columns:20px 1fr auto;gap:2px 7px;align-items:center;padding:5px 7px;background:var(--bg2);border:1px solid var(--bd);border-radius:6px;content-visibility:auto;contain-intrinsic-size:auto 42px}
    ol li.ativo{border-color:var(--ac);background:var(--bg3)}
    .idx{grid-row:span 2;width:20px;height:20px;border-radius:5px;display:grid;place-items:center;font:700 11px/1 system-ui}
    .idx.p-frente{background:#5eead4;color:#072623}
    .idx.p-aura{background:#38bdf8;color:#082032}
    .idx.p-fundo{background:#86efac;color:#072a18}
    .nm{font-weight:600;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pw{font-weight:700;color:var(--ac);font-size:12px}
    .sub{grid-column:2 / 4;display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-size:10.5px;color:var(--tx2)}
    .tp{padding:0 5px;border-radius:3px;font-size:9.5px;font-weight:700;letter-spacing:.02em;background:#1a2738;color:#cbd8e8;border:1px solid #2b3d55}
    .tp[data-t="FIRE"]{color:#fca5a5;border-color:#5c2828;background:#261416}
    .tp[data-t="WATER"]{color:#7dd3fc;border-color:#204c68;background:#102230}
    .tp[data-t="GRASS"]{color:#86efac;border-color:#214f34;background:#102419}
    .tp[data-t="ELECTRIC"]{color:#fde047;border-color:#594c19;background:#26210d}
    .tp[data-t="ICE"]{color:#a5f3fc;border-color:#235461;background:#10252b}
    .tp[data-t="FIGHTING"]{color:#fdba74;border-color:#5e371b;background:#26190f}
    .tp[data-t="POISON"]{color:#d8b4fe;border-color:#4b2b66;background:#20142b}
    .tp[data-t="GROUND"]{color:#fcd34d;border-color:#5b451c;background:#261e0f}
    .tp[data-t="FLYING"]{color:#bae6fd;border-color:#2c4d66;background:#13212e}
    .tp[data-t="PSYCHIC"]{color:#f9a8d4;border-color:#5e2948;background:#261320}
    .tp[data-t="BUG"]{color:#bef264;border-color:#3d531a;background:#1a240e}
    .tp[data-t="ROCK"]{color:#d6d3d1;border-color:#4f493e;background:#221f1a}
    .tp[data-t="GHOST"]{color:#c4b5fd;border-color:#41316b;background:#1b152d}
    .tp[data-t="DRAGON"]{color:#93c5fd;border-color:#264275;background:#111c33}
    .tp[data-t="DARK"]{color:#cbd5e1;border-color:#3f4959;background:#181e27}
    .tp[data-t="STEEL"]{color:#cbd5e1;border-color:#42556b;background:#17212b}
    .tp[data-t="FAIRY"]{color:#fbcfe8;border-color:#5c2d4a;background:#261520}
    .pas{padding:0 5px;border-radius:3px;font-size:10px;font-weight:600;background:#142838;color:#93c5fd;border:1px solid #23425c}
    .chips{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 6px}
    .chip{font-size:10.5px;padding:2px 6px;border-radius:4px;background:var(--acbg);color:#99f6e4;border:1px solid #1e4b49}
    .chip.warn{background:var(--wbg);color:var(--warn);border-color:var(--wbd)}
    #aplicar,#rmt-buscar{flex:1;background:var(--ac);color:var(--actx);border:1px solid var(--ac);font-weight:700}
    #aplicar:hover,#rmt-buscar:hover{background:#7df3df;border-color:#7df3df}
    footer{margin:8px 0 6px}
    .foot-meta{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10.5px;color:var(--tx2)}
    .foot-meta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .rmt-saldo{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;margin:0 0 7px;background:var(--bg2);border:1px solid var(--bd);border-radius:6px;font-size:11px}
    .rmt-saldo b{color:var(--tx)}
    .rmt-saldo .s-gold{color:#fde047}.rmt-saldo .s-orb{color:#7dd3fc}
    .rmt-saldo .s-warn{color:var(--warn);font-size:10.5px}
    .rmt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin:0 0 6px}
    .rmt-f{display:flex;flex-direction:column;gap:2px;min-width:0}
    .rmt-f.span2{grid-column:1 / -1}
    .rmt-f span{font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em}
    .rmt-f select,.rmt-f input{width:100%;padding:5px 7px;font-size:11.5px}
    .rmt-checks{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 7px;font-size:11px;color:var(--tx2)}
    .rmt-checks label{display:inline-flex;align-items:center;gap:4px;cursor:pointer}
    .rmt-checks input{margin:0;padding:0;accent-color:var(--ac)}
    .rmt-act{display:flex;gap:6px;margin:0 0 7px}
    #rmt-parar{background:#231316;color:var(--err);border:1px solid #5b262a;font-weight:700;flex:none;padding:6px 10px}
    #rmt-parar:hover{background:#341a1f;border-color:#7f3339}
    .rmt-st{padding:6px 8px;margin:0 0 7px;border-radius:6px;font-size:11px;background:var(--bg2);border:1px solid var(--bd);color:var(--ac)}
    .rmt-st[data-st="err"]{color:var(--err);border-color:#5b262a;background:#231316}
    .rmt-st[data-st="warn"]{color:var(--warn);border-color:var(--wbd);background:var(--wbg)}
    .rmt-st[data-st="ok"]{color:var(--ok);border-color:#1f4d32;background:#102419}
    .rmt-list{list-style:none;margin:0;padding:0;display:grid;gap:5px}
    .rmt-card{display:flex;flex-direction:column;gap:4px;padding:7px 8px;background:var(--bg2);border:1px solid var(--bd);border-radius:6px;content-visibility:auto;contain-intrinsic-size:auto 76px}
    .rmt-card:hover{border-color:var(--bd2);background:var(--bg3)}
    .rmt-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .rmt-nm{font-weight:700;color:var(--tx);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .rmt-pr{font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;white-space:nowrap}
    .rmt-pr.gold{background:#28210e;color:#fde047;border:1px solid #594a1a}
    .rmt-pr.orb{background:#102332;color:#7dd3fc;border:1px solid #234c69}
    .rmt-tags{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-size:10px;color:var(--tx2)}
    .rmt-badge{padding:0 5px;border-radius:3px;font-size:9.5px;font-weight:700;background:#2a2010;color:#fde047;border:1px solid #594418}
    .rmt-badge.lend{background:#231430;color:#d8b4fe;border-color:#4c2b6b}
    .rmt-swap{font-size:10.5px;color:var(--tx2)}
    .rmt-swap b{color:var(--tx)}
    .rmt-gains{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px;padding-top:3px;border-top:1px solid #1b283a;font-size:10.5px}
    .rmt-gains .g-pts{font-weight:700;color:var(--ok)}
    .rmt-gains-r{display:inline-flex;align-items:center;gap:5px}
    .rmt-prec-btn{padding:2px 7px;font-size:10px;font-weight:700;background:var(--acbg);color:var(--ac);border:1px solid #1f4f4d;border-radius:4px;white-space:nowrap}
    .rmt-prec-btn:hover{background:#173d3d;border-color:var(--ac)}
    .rmt-sin{font-size:10px;color:#99f6e4}
    </style><button id="abrir"><span class="dot"></span>PvP</button>
    <section hidden><header><div class="hd-l"><span class="dot"></span><strong>PvP · Triagem v2</strong><span id="modo-tag" class="tag-modo">Ranqueado</span></div><button id="fechar" aria-label="Fechar">×</button></header>
    <div class="bar-top">
      <div class="tabs" role="tablist">
        <button id="btn-tab-triagem" class="tab on" type="button" data-tab="triagem">Triagem</button>
        <button id="btn-tab-rmt" class="tab" type="button" data-tab="rmt">Upgrades RMT</button>
      </div>
      <label class="conf-box" title="Quantidade de confrontos (X) para projetar pontos extras estimados">Confrontos <input id="qtd-confrontos" type="number" min="1" max="200" step="1" value="${qtdInicial}" aria-label="Confrontos (X)"></label>
    </div>
    <div id="pane-triagem">
      <nav><select id="modo-sel" aria-label="Modo">
        <option value="melhor">Ranqueado</option>
        <option value="showdown">Showdown (Nv. 150)</option>
        <option value="ginasio">Ginásio (espécies únicas)</option>
        <option value="atual">Reposicionar meu time</option>
      </select><button id="ler">Recalcular</button></nav>
      <output hidden></output>
      <div id="kpis" class="kpis" hidden>
        <div class="kpi"><span>Poder</span><b id="k-poder">-</b><em id="k-dif"></em></div>
        <div class="kpi"><span>Cobertura</span><b id="k-cob">-</b></div>
        <div class="kpi"><span>Formação</span><b id="k-form">-</b></div>
      </div>
      <div id="proj-pts" class="proj-pts" hidden title="Curva logística sobre Δ Nota Tática (+25 vitória / -18 derrota · WR base 50%)">
        <div class="proj-meta" id="proj-meta"></div>
        <span class="proj-badge" id="proj-badge"></span>
      </div>
      <div id="board-box" class="board-box" hidden>
        <div class="board-hd"><span>▲ Adversário</span><span class="leg"><s><u class="u-frente"></u>Frente</s><s><u class="u-aura"></u>Aura</s><s><u class="u-fundo"></u>Dist.</s></span></div>
        <article></article>
      </div>
      <ol></ol>
      <div id="sinergias" class="chips" hidden></div>
      <div id="alertas" class="chips" hidden></div>
      <footer><button id="aplicar" disabled>Montar no tabuleiro</button><button id="exportar">Exportar</button></footer>
      <div class="foot-meta"><span id="banco"></span><span>Salve pelo jogo</span></div>
    </div>
    <div id="pane-rmt" hidden>
      <div id="rmt-saldo" class="rmt-saldo"><span>Ouro: <b class="s-gold">0</b> · Gemas: <b class="s-orb">0</b></span><span id="rmt-con" class="s-warn"></span></div>
      <div class="rmt-grid">
        <label class="rmt-f"><span>Moeda</span><select id="rmt-moeda"><option value="gold">Ouro</option><option value="orb">Gemas</option><option value="ambos">Ambos</option></select></label>
        <label id="wrap-teto-gold" class="rmt-f"><span>Teto Ouro</span><input id="rmt-teto-gold" type="number" min="0" placeholder="Auto (até saldo)"></label>
        <label id="wrap-teto-orb" class="rmt-f" hidden><span>Teto Gemas</span><input id="rmt-teto-orb" type="number" min="0" placeholder="Auto (até saldo)"></label>
        <label class="rmt-f"><span>Papel</span><select id="rmt-papel"><option value="">Qualquer</option><option value="frente">Frente/Tanque</option><option value="aura">Aura/Suporte</option><option value="distancia">Distância/DPS</option></select></label>
        <label class="rmt-f"><span>Passiva</span><select id="rmt-passiva"><option value="">Qualquer</option>${opcoesPassiva}</select></label>
        <label class="rmt-f"><span>Tipo</span><select id="rmt-tipo"><option value="">Qualquer</option>${opcoesTipo}</select></label>
        <label class="rmt-f"><span>Nível mín.</span><input id="rmt-nv" type="number" min="0" max="999" placeholder="0"></label>
        <label class="rmt-f"><span>Ordenar</span><select id="rmt-ordem"><option value="ganho">Maior ganho PvP</option><option value="custo_beneficio">Melhor custo-benefício</option></select></label>
        <label class="rmt-f span2"><span>Alcance RMT</span><select id="rmt-escopo"><option value="completo">Todas as áreas e páginas (completo)</option><option value="rapido">Rápido (3 págs + P5/Mega/Lend.)</option></select></label>
      </div>
      <div class="rmt-checks">
        <label><input id="rmt-shiny" type="checkbox"> Shiny</label>
        <label><input id="rmt-lend" type="checkbox"> Lendário</label>
        <label><input id="rmt-bst500" type="checkbox"> BST ≤ 500</label>
      </div>
      <div class="rmt-act"><button id="rmt-buscar" type="button">Buscar Upgrades no RMT</button><button id="rmt-parar" type="button" hidden>Parar</button></div>
      <div id="rmt-status" class="rmt-st" hidden></div>
      <ul id="rmt-lista" class="rmt-list"></ul>
    </div></section>`;

    const $ = s => ui.querySelector(s), q = s => editor.querySelector(s), todos = s => [...editor.querySelectorAll(s)];
    const casa = n => q('button.tbu-casa[data-lado="0"][data-casa="' + n + '"]');
    const sec = $('section'), out = $('output'), board = $('article'), ol = $('ol');
    const inputConfrontos = $('#qtd-confrontos'), rmtLista = $('#rmt-lista'), rmtStatus = $('#rmt-status');
    let plano = [], ultimaLista = [], assinatura = '', modoAtual = 'ranqueado', idxAtivo = -1;
    let qtdConfrontos = qtdInicial;
    let ultimaComparacao = null;
    let ultimosUpgradesRmt = [];
    let buscandoRmt = false;
    let cancelarBuscaRmt = false;

    function lerQtdConfrontosUI(normalizarCampo = false) {
      const n = Number(inputConfrontos.value);
      const clamped = Number.isFinite(n) ? Math.max(1, Math.min(200, Math.round(n))) : 10;
      qtdConfrontos = clamped;
      if (normalizarCampo) inputConfrontos.value = String(clamped);
      salvarQtdConfrontos(clamped);
      return clamped;
    }

    function renderizarProjecaoPontos() {
      const box = $('#proj-pts');
      if (!ultimaComparacao) { box.hidden = true; return; }
      const est = estimarGanhoPontos(ultimaComparacao.atualEval, ultimaComparacao.novoEval, qtdConfrontos);
      const sinal = v => v > 0 ? '+' : '';
      const meta = $('#proj-meta');
      meta.textContent = '';
      const frag = document.createDocumentFragment();
      const itens = [
        ['Δ Poder', sinal(est.deltaPoder) + formato(est.deltaPoder)],
        ['Δ Nota', sinal(est.deltaNota) + est.deltaNota.toFixed(2)],
        ['Δ WR', sinal(est.deltaWinRatePct) + est.deltaWinRatePct.toFixed(1) + '%'],
        ['Vit.', sinal(est.vitoriasExtras) + est.vitoriasExtras.toFixed(2)]
      ];
      for (const [rot, val] of itens) {
        const sp = document.createElement('span');
        sp.textContent = rot + ' ';
        const b = document.createElement('b');
        b.textContent = val;
        sp.append(b);
        frag.append(sp);
      }
      meta.append(frag);
      const badge = $('#proj-badge');
      badge.textContent = sinal(est.pontosExtras) + formato(est.pontosExtras) + ' pts est. em ' + est.qtdTimes + ' conf.';
      badge.className = 'proj-badge ' + (est.pontosExtras > 0 ? '' : est.pontosExtras < 0 ? 'neg' : 'neu');
      box.hidden = false;
    }

    function atualizarSaldoRmtUI() {
      const s = lerSaldoVivo();
      const el = $('#rmt-saldo');
      const gEl = el.querySelector('.s-gold');
      const oEl = el.querySelector('.s-orb');
      if (gEl) gEl.textContent = formato(s.gold);
      if (oEl) oEl.textContent = formato(s.orb);
      const conEl = $('#rmt-con');
      const temBridge = Boolean(globalThis.__pokeidleRmtAuto?.buscarMercado);
      if (!temBridge) {
        conEl.textContent = 'Ponte RMT offline';
      } else if (!s.conectado) {
        conEl.textContent = 'Aguardando WS';
      } else if (s.gold <= 0 && s.orb <= 0) {
        conEl.textContent = 'Saldo zerado';
      } else {
        conEl.textContent = 'Somente leitura';
      }
      return s;
    }

    function sincronizarTetosMoeda() {
      const m = $('#rmt-moeda').value;
      $('#wrap-teto-gold').hidden = (m === 'orb');
      $('#wrap-teto-orb').hidden = (m === 'gold');
    }

    function mostrarStatusRmt(msg, tipo = '') {
      rmtStatus.textContent = msg;
      rmtStatus.dataset.st = tipo;
      rmtStatus.hidden = !msg;
    }

    function renderizarUpgradesRmt() {
      const frag = document.createDocumentFragment();
      for (let i = 0; i < ultimosUpgradesRmt.length; i++) {
        const u = ultimosUpgradesRmt[i];
        const est = estimarGanhoPontos(
          { nota: u.notaAntes, poder: u.poderAntes },
          { nota: u.notaDepois, poder: u.poderDepois },
          qtdConfrontos
        );
        const li = document.createElement('li');
        li.className = 'rmt-card';

        const top = document.createElement('div');
        top.className = 'rmt-top';
        const nm = document.createElement('span');
        nm.className = 'rmt-nm';
        nm.textContent = (u.shiny ? '✨ ' : '') + u.nome + (u.nivel ? ' · Nv. ' + u.nivel : '');
        const pr = document.createElement('span');
        pr.className = 'rmt-pr ' + (u.moeda === 'orb' ? 'orb' : 'gold');
        pr.textContent = formato(u.preco) + (u.moeda === 'orb' ? ' Gemas' : ' Ouro');
        top.append(nm, pr);

        const tags = document.createElement('div');
        tags.className = 'rmt-tags';
        for (const t of u.tipos) {
          const tp = document.createElement('span');
          tp.className = 'tp';
          tp.dataset.t = t;
          tp.textContent = t;
          tags.append(tp);
        }
        if (u.passiva) {
          const ps = document.createElement('span');
          ps.className = 'pas';
          ps.textContent = PASSIVAS[u.passiva]?.label || u.passiva.replaceAll('_', ' ');
          tags.append(ps);
        }
        if (u.shiny) {
          const sh = document.createElement('span');
          sh.className = 'rmt-badge';
          sh.textContent = 'Shiny';
          tags.append(sh);
        }
        if (u.lendario) {
          const ld = document.createElement('span');
          ld.className = 'rmt-badge lend';
          ld.textContent = 'Lendário';
          tags.append(ld);
        }
        const meta = document.createElement('span');
        meta.textContent = 'Poder ' + formato(u.poder) + (u.poderEstimado ? '~' : '') + (u.bst ? ' · BST ' + u.bst : '');
        tags.append(meta);

        const swap = document.createElement('div');
        swap.className = 'rmt-swap';
        if (u.substitui) {
          swap.textContent = 'Substitui: ';
          const sb = document.createElement('b');
          sb.textContent = u.substitui.nome + (u.substitui.nivel ? ' (Nv. ' + u.substitui.nivel + ')' : '');
          swap.append(sb);
        } else {
          swap.textContent = 'Preenche vaga livre no time';
        }

        const gains = document.createElement('div');
        gains.className = 'rmt-gains';
        const gNum = document.createElement('span');
        gNum.textContent = '+' + u.deltaNota.toFixed(2) + ' Nota · ' + (u.deltaPoder >= 0 ? '+' : '') + formato(u.deltaPoder) + ' Poder';
        const gRight = document.createElement('span');
        gRight.className = 'rmt-gains-r';
        const gPts = document.createElement('span');
        gPts.className = 'g-pts';
        gPts.dataset.rmtPts = String(i);
        gPts.textContent = (est.pontosExtras > 0 ? '+' : '') + formato(est.pontosExtras) + ' pts est. (' + est.qtdTimes + ' conf.)';
        const precBtn = document.createElement('button');
        precBtn.type = 'button';
        precBtn.className = 'rmt-prec-btn';
        precBtn.textContent = 'Precificar';
        precBtn.title = 'Abrir no Precificador de Mercado (Ouro + Gemas)';
        precBtn.onclick = () => {
          const abrirPrec = globalThis.__pokeidleRmtAuto?.abrirPrecificador;
          if (typeof abrirPrec !== 'function') {
            mostrarStatusRmt('Precificador indisponível: carregue a UI do RMT Auto para precificar este Pokémon.', 'warn');
            return;
          }
          abrirPrec(u.alvoPrecificador, { executar: true });
          sec.hidden = true;
          $('#abrir').hidden = false;
          destacar(-1);
        };
        gRight.append(gPts, precBtn);
        gains.append(gNum, gRight);

        li.append(top, tags, swap, gains);
        if (u.sinergiasNovas && u.sinergiasNovas.length) {
          const sn = document.createElement('div');
          sn.className = 'rmt-sin';
          sn.textContent = '+ ' + u.sinergiasNovas.slice(0, 2).join(' · ');
          li.append(sn);
        }
        frag.append(li);
      }
      rmtLista.replaceChildren(frag);
    }

    function atualizarPontosUpgradesRmt() {
      if (!ultimosUpgradesRmt.length) return;
      const els = rmtLista.querySelectorAll('[data-rmt-pts]');
      for (const el of els) {
        const idx = Number(el.dataset.rmtPts);
        const u = ultimosUpgradesRmt[idx];
        if (!u) continue;
        const est = estimarGanhoPontos(
          { nota: u.notaAntes, poder: u.poderAntes },
          { nota: u.notaDepois, poder: u.poderDepois },
          qtdConfrontos
        );
        el.textContent = (est.pontosExtras > 0 ? '+' : '') + formato(est.pontosExtras) + ' pts est. (' + est.qtdTimes + ' conf.)';
      }
    }

    async function buscarUpgradesRmtUI() {
      if (buscandoRmt) return;
      const btn = $('#rmt-buscar');
      const btnParar = $('#rmt-parar');
      const saldo = atualizarSaldoRmtUI();
      const bridge = globalThis.__pokeidleRmtAuto;
      if (!bridge?.buscarMercado) {
        mostrarStatusRmt('Ponte RMT indisponível. Ative a extensão PokeIdle RMT Auto para consultar a vitrine.', 'err');
        return;
      }

      const moeda = $('#rmt-moeda').value;
      const tetoGold = Math.max(0, Number($('#rmt-teto-gold').value) || 0);
      const tetoOrb = Math.max(0, Number($('#rmt-teto-orb').value) || 0);
      const orcGold = tetoGold > 0 ? Math.min(saldo.gold, tetoGold) : saldo.gold;
      const orcOrb = tetoOrb > 0 ? Math.min(saldo.orb, tetoOrb) : saldo.orb;

      if (moeda === 'gold' && !(orcGold > 0)) {
        ultimosUpgradesRmt = [];
        rmtLista.replaceChildren();
        mostrarStatusRmt('Saldo de Ouro insuficiente (Ouro: ' + formato(saldo.gold) + '). Apenas upgrades compráveis são exibidos.', 'warn');
        return;
      }
      if (moeda === 'orb' && !(orcOrb > 0)) {
        ultimosUpgradesRmt = [];
        rmtLista.replaceChildren();
        mostrarStatusRmt('Saldo de Gemas insuficiente (Gemas: ' + formato(saldo.orb) + '). Apenas upgrades compráveis são exibidos.', 'warn');
        return;
      }
      if (moeda === 'ambos' && !(orcGold > 0) && !(orcOrb > 0)) {
        ultimosUpgradesRmt = [];
        rmtLista.replaceChildren();
        mostrarStatusRmt('Saldo insuficiente em Ouro e Gemas. Apenas upgrades compráveis são exibidos.', 'warn');
        return;
      }

      let timeBase = plano;
      let catBase = ultimaLista;
      if (!timeBase.length) {
        try {
          catBase = catalogo();
          ultimaLista = catBase;
          const atual = catBase.filter(p => p.posto);
          timeBase = atual.length ? atual : escolher(catBase, { modo: modoAtual });
        } catch (err) {
          mostrarStatusRmt('Não foi possível ler seu time base no editor: ' + err.message, 'err');
          return;
        }
      }

      const papel = $('#rmt-papel').value;
      const passiva = $('#rmt-passiva').value;
      const tipo = $('#rmt-tipo').value;
      const nivelMin = Math.max(0, Number($('#rmt-nv').value) || 0);
      const ordenar = $('#rmt-ordem').value;
      const escopo = $('#rmt-escopo')?.value === 'rapido' ? 'rapido' : 'completo';
      const soShiny = $('#rmt-shiny').checked;
      const soLendario = $('#rmt-lend').checked;
      const bstMax500 = $('#rmt-bst500').checked;

      const moedasConsulta = [];
      if ((moeda === 'gold' || moeda === 'ambos') && orcGold > 0) moedasConsulta.push({ moeda: 'gold', max: orcGold, label: 'Ouro' });
      if ((moeda === 'orb' || moeda === 'ambos') && orcOrb > 0) moedasConsulta.push({ moeda: 'orb', max: orcOrb, label: 'Gemas' });

      const anunciosIniciais = [];
      try {
        const vit = bridge.cacheVitrine?.() ?? bridge.hook?.cacheVitrine?.();
        if (vit && typeof vit === 'object') {
          for (const item of moedasConsulta) {
            const entry = vit[item.moeda];
            if (Array.isArray(entry?.linhas)) {
              for (const l of entry.linhas) {
                if (l && typeof l === 'object') anunciosIniciais.push(l.moeda ? l : { ...l, moeda: item.moeda });
              }
            }
          }
        }
      } catch { /* cache opcional */ }

      const opcoesUpgrade = {
        modo: modoAtual,
        moeda,
        saldoGold: saldo.gold,
        saldoOrb: saldo.orb,
        tetoGold: tetoGold > 0 ? tetoGold : null,
        tetoOrb: tetoOrb > 0 ? tetoOrb : null,
        meuId: saldo.userId,
        papel,
        passiva,
        tipo,
        nivelMin,
        soShiny,
        soLendario,
        bstMax500,
        ordenar,
        qtdTimes: qtdConfrontos,
        catalogo: catBase,
        limite: 12
      };

      buscandoRmt = true;
      cancelarBuscaRmt = false;
      btn.disabled = true;
      if (btnParar) {
        btnParar.hidden = false;
        btnParar.disabled = false;
        btnParar.textContent = 'Parar';
      }
      rmtLista.replaceChildren();
      ultimosUpgradesRmt = [];

      if (anunciosIniciais.length) {
        ultimosUpgradesRmt = encontrarUpgradesRmt(timeBase, anunciosIniciais, opcoesUpgrade);
        renderizarUpgradesRmt();
      }

      const primeira = moedasConsulta[0];
      mostrarStatusRmt(
        'Varrendo ' + primeira.label + ' (' + (escopo === 'rapido' ? 'rápido' : 'completo') + ', até ' + formato(primeira.max) + ')'
        + (ultimosUpgradesRmt.length ? ' · ' + ultimosUpgradesRmt.length + ' do cache' : '') + '...'
      );

      try {
        const res = await varrerMercadoRmt(bridge.buscarMercado, {
          moedas: moedasConsulta,
          escopo,
          nivelMin,
          bstMax500,
          elementos: tipo ? [tipo] : [],
          soShiny,
          soLendario,
          aguardarCooldown: true,
          anunciosIniciais,
          deveCancelar: () => cancelarBuscaRmt || !host.isConnected,
          onPagina: (ev) => {
            try {
              globalThis.__pokeidleRmtAuto?.pricer?.registrarAnunciosPassivos?.(ev.linhasPagina, ev.moeda);
            } catch { /* opcional */ }

            ultimosUpgradesRmt = encontrarUpgradesRmt(timeBase, ev.todosAnuncios, opcoesUpgrade);
            renderizarUpgradesRmt();

            const pagAtual = ev.pagina + 1;
            const totPags = Math.max(pagAtual, ev.totalPaginas || 1);
            const qtdUp = ultimosUpgradesRmt.length;
            const sufixo = ev.cancelado ? ' · parando...' : ' (cooldown 5s)';
            mostrarStatusRmt(
              ev.moedaLabel + ' · ' + ev.areaLabel + ' pág. ' + pagAtual + '/' + totPags
              + ' · ' + formato(ev.todosAnuncios.length) + ' anúncios · '
              + qtdUp + ' upgrade' + (qtdUp === 1 ? '' : 's') + sufixo
            );
          }
        });

        ultimosUpgradesRmt = encontrarUpgradesRmt(timeBase, res.anuncios, opcoesUpgrade);
        renderizarUpgradesRmt();

        const qtdUp = ultimosUpgradesRmt.length;
        const resumoVarredura = formato(res.anuncios.length) + ' anúncios em ' + res.paginasConsultadas + ' pág' + (res.paginasConsultadas === 1 ? '' : 's')
          + (res.areasConsultadas.length > 1 ? ' (' + res.areasConsultadas.length + ' áreas)' : '');
        const avisoErro = res.erros.length ? ' · ' + res.erros.length + ' aviso' + (res.erros.length === 1 ? '' : 's') : '';

        if (!res.anuncios.length && res.erros.length) {
          mostrarStatusRmt(res.erros[0].erro || 'Erro ao consultar vitrine RMT.', 'err');
        } else if (res.cancelado) {
          mostrarStatusRmt(
            'Busca parada · ' + qtdUp + ' upgrade' + (qtdUp === 1 ? '' : 's') + ' mantido' + (qtdUp === 1 ? '' : 's')
            + ' (' + resumoVarredura + ')' + avisoErro,
            qtdUp ? 'ok' : 'warn'
          );
        } else if (!qtdUp) {
          mostrarStatusRmt(
            'Nenhum upgrade real encontrado dentro do seu orçamento (' + resumoVarredura + ')' + avisoErro + '.',
            'warn'
          );
        } else {
          mostrarStatusRmt(
            qtdUp + ' upgrade' + (qtdUp === 1 ? '' : 's') + ' rea' + (qtdUp === 1 ? 'l' : 'is')
            + ' · ' + resumoVarredura + ' · ' + MODO_LABEL[modoAtual] + avisoErro + ' (somente leitura)',
            'ok'
          );
        }
      } catch (err) {
        mostrarStatusRmt(err.message || 'Erro ao consultar vitrine RMT.', 'err');
      } finally {
        buscandoRmt = false;
        cancelarBuscaRmt = false;
        btn.disabled = false;
        if (btnParar) {
          btnParar.hidden = true;
          btnParar.disabled = false;
          btnParar.textContent = 'Parar';
        }
      }
    }

    function trocarAba(aba) {
      const ehRmt = aba === 'rmt';
      $('#pane-triagem').hidden = ehRmt;
      $('#pane-rmt').hidden = !ehRmt;
      $('#btn-tab-triagem').classList.toggle('on', !ehRmt);
      $('#btn-tab-rmt').classList.toggle('on', ehRmt);
      if (ehRmt) {
        atualizarSaldoRmtUI();
        sincronizarTetosMoeda();
      }
    }

    function mostrarStatus(msg, tipo = ''){
      out.textContent = msg;
      out.dataset.st = tipo;
      out.hidden = !msg;
    }

    function destacar(idx){
      if (idxAtivo === idx) return;
      if (idxAtivo >= 0) {
        board.querySelector('[data-idx="' + idxAtivo + '"]')?.classList.remove('ativo');
        ol.querySelector('[data-idx="' + idxAtivo + '"]')?.classList.remove('ativo');
      }
      idxAtivo = idx;
      if (idx >= 0) {
        board.querySelector('[data-idx="' + idx + '"]')?.classList.add('ativo');
        ol.querySelector('[data-idx="' + idx + '"]')?.classList.add('ativo');
      }
    }

    function catalogo(){
      let anterior;
      while (q('.tbu-mais')) {
        const mais = q('.tbu-mais');
        if (mais === anterior) throw Error('Carregue mais peças no editor e recalcule.');
        anterior = mais;
        mais.click();
      }
      const pecas = window.deckHistorico?.pecas() ?? new Map();
      const cards = todos('.tbu-card[data-id]:not(.bloqueado)');
      const vistos = new Set();
      const lista = [];
      for (let i = 0; i < cards.length; i++) {
        const el = cards[i];
        const id = el.dataset.id;
        const nome = el.querySelector('.tbu-card-nome')?.textContent.trim();
        const poder = Number(el.querySelector('.tbu-card-poder')?.textContent.replace(/\D/g, ''));
        const alc = Number(el.querySelector('[data-alc]')?.dataset.alc);
        if (!nome || !id || !(poder > 0) || ![1,2,3,4].includes(alc) || vistos.has(id))
          throw Error('Não consegui ler as peças. Limpe os filtros e recalcule.');
        vistos.add(id);
        const pk = pecas.get(id);
        const nivel = Number(pk?.level) || Number(el.querySelector('.tbu-card-sub')?.textContent.split('·')[0].replace(/\D/g, '')) || 0;
        const tipos = [...el.querySelectorAll('.tbu-card-tipos .tipo')].map(t => t.textContent.trim());
        const pas = el.querySelector('[data-pas]')?.dataset.pas ?? '';
        const st = pk?.stats;
        lista.push(normalizarPeca({
          id,
          nome,
          poder,
          alc,
          posto: el.classList.contains('posto'),
          especie: pk?.speciesId ?? nome.replace('✨','').trim(),
          nivel,
          nivelPvP: nivelPvPDe(nivel),
          tipos,
          pas,
          stats: st,
          vel: Number(st?.speed) || 0,
          bst: typeof pk?.bst === 'number' ? pk.bst : undefined,
          zMove: Boolean(pk?.zMove || pk?.zmove || pk?.hasZMove),
          potencia: pk?.potencia,
          shiny: Boolean(pk?.shiny)
        }));
      }
      if (!lista.length) throw Error('Não consegui ler as peças. Limpe os filtros e recalcule.');
      return lista;
    }

    function calcular(){
      $('#aplicar').disabled = true;
      destacar(-1);
      mostrarStatus('');
      $('#kpis').hidden = true;
      $('#proj-pts').hidden = true;
      $('#board-box').hidden = true;
      $('#sinergias').hidden = true;
      $('#alertas').hidden = true;
      ultimaComparacao = null;
      board.replaceChildren();
      ol.replaceChildren();
      try {
        const lista = catalogo(), atual = lista.filter(p => p.posto);
        ultimaLista = lista;
        assinatura = assinaturaLista(lista);
        const parcial = atual.length !== todos('button.tbu-casa.cheia[data-lado="0"]').length;
        const selecao = $('#modo-sel').value;
        const manter = selecao === 'atual';
        modoAtual = selecao === 'showdown' ? 'showdown' : selecao === 'ginasio' ? 'ginasio' : 'ranqueado';
        $('#modo-tag').textContent = MODO_LABEL[manter ? 'atual' : modoAtual];
        if (manter && parcial) throw Error('Limpe os filtros para mostrar todo o time atual.');
        if (manter && !atual.length) throw Error('Coloque as peças no tabuleiro primeiro.');

        const ctx = criarContexto(lista, { modo: modoAtual });
        const escolhidos = manter ? atual : escolher(lista, { modo: modoAtual, _norm: true, _ctx: ctx });
        plano = posicionar(escolhidos);
        const analise = avaliarTime(plano, ctx);
        const dif = soma(plano) - soma(atual);
        const frente = plano.filter(p => p.alc === 1).length;

        $('#k-poder').textContent = formato(soma(plano));
        const difEl = $('#k-dif');
        if (parcial) {
          difEl.textContent = '';
          difEl.className = 'neu';
        } else {
          difEl.textContent = (dif > 0 ? '+' : '') + formato(dif);
          difEl.className = dif > 0 ? 'pos' : dif < 0 ? 'neg' : 'neu';
        }
        $('#k-cob').textContent = analise.coberturaOfensiva + '/18 tipos';
        $('#k-form').textContent = frente + 'F · ' + (plano.length - frente) + 'D (' + lista.length + ')';
        $('#kpis').hidden = false;

        if (!manter && !parcial && atual.length > 0) {
          ultimaComparacao = { atualEval: avaliarTime(atual, ctx), novoEval: analise };
          renderizarProjecaoPontos();
        }

        const mapaCasa = new Map(plano.map((p, idx) => [p.casa, idx]));
        const fragBoard = document.createDocumentFragment();
        let n = 0, filaNum = 1;
        for (const largura of [6,8,8,4,4]) {
          const row = document.createElement('div');
          row.className = 'row';
          const rl = document.createElement('span');
          rl.className = 'rl';
          rl.textContent = 'F' + filaNum++;
          const slots = document.createElement('div');
          slots.className = 'slots';
          for (let i = 0; i < largura; i++) {
            const tile = document.createElement('i');
            const idx = mapaCasa.get(n);
            if (idx !== undefined) {
              const p = plano[idx];
              const pasLabel = PASSIVAS[p.pas]?.label || (p.pas ? p.pas.replaceAll('_',' ') : 'sem passiva');
              tile.textContent = idx + 1;
              tile.className = 'ocupada p-' + papelVisual(p);
              tile.dataset.idx = idx;
              tile.title = p.nome + ' · ' + pasLabel + ' · Fila ' + (p.linha + 1);
            }
            slots.append(tile);
            n++;
          }
          row.append(rl, slots);
          fragBoard.append(row);
        }
        board.replaceChildren(fragBoard);
        $('#board-box').hidden = false;

        const fragOl = document.createDocumentFragment();
        for (let idx = 0; idx < plano.length; idx++) {
          const p = plano[idx];
          const papel = papelVisual(p);
          const pasLabel = PASSIVAS[p.pas]?.label || (p.pas ? p.pas.replaceAll('_',' ') : '');
          const li = document.createElement('li');
          li.dataset.idx = idx;

          const badge = document.createElement('span');
          badge.className = 'idx p-' + papel;
          badge.textContent = idx + 1;

          const nm = document.createElement('span');
          nm.className = 'nm';
          nm.textContent = p.nome;

          const pw = document.createElement('span');
          pw.className = 'pw';
          pw.textContent = formato(p.poder);

          const sub = document.createElement('div');
          sub.className = 'sub';
          for (const t of p.tipos) {
            const tp = document.createElement('span');
            tp.className = 'tp';
            tp.dataset.t = t;
            tp.textContent = t;
            sub.append(tp);
          }
          if (pasLabel) {
            const ps = document.createElement('span');
            ps.className = 'pas';
            ps.textContent = pasLabel;
            sub.append(ps);
          }
          const meta = document.createElement('span');
          const nvEf = nivelEfetivoDe(p, modoAtual);
          const nvTxt = p.nivel && p.nivel !== nvEf ? 'Nv ' + p.nivel + '→' + nvEf : 'Nv ' + (p.nivel || '?');
          meta.textContent = nvTxt + ' · Alc ' + p.alc + ' · F' + (p.linha + 1);
          sub.append(meta);

          li.append(badge, nm, pw, sub);
          fragOl.append(li);
        }
        ol.replaceChildren(fragOl);

        const sinBox = $('#sinergias');
        if (analise.sinergias.length) {
          const fSin = document.createDocumentFragment();
          for (const s of analise.sinergias) {
            const c = document.createElement('span');
            c.className = 'chip';
            c.textContent = '+ ' + s;
            fSin.append(c);
          }
          sinBox.replaceChildren(fSin);
          sinBox.hidden = false;
        }

        const altBox = $('#alertas');
        if (analise.alertas.length) {
          const fAlt = document.createDocumentFragment();
          for (const a of analise.alertas) {
            const c = document.createElement('span');
            c.className = 'chip warn';
            c.textContent = '! ' + a;
            fAlt.append(c);
          }
          altBox.replaceChildren(fAlt);
          altBox.hidden = false;
        }

        $('#banco').textContent = window.deckHistorico?.estado() ?? 'Sem histórico';
        window.deckHistorico?.registrar('analise', { modo: modoAtual, plano, analise: { nota: analise.nota, sinergias: analise.sinergias, alertas: analise.alertas }, lista });
        $('#aplicar').disabled = false;
      } catch (e) { mostrarStatus(e.message, 'err'); }
    }

    function aplicar(){
      $('#aplicar').disabled = true;
      try {
        if (assinaturaLista(catalogo()) !== assinatura) throw Error('A lista mudou. Recalcule antes de montar.');
        const limpar = q('.tbu-bt-limpar');
        if (!limpar || todos('button.tbu-casa[data-lado="0"]').length !== 30 || plano.some(p => !casa(p.casa) || casa(p.casa).disabled))
          throw Error('Tabuleiro indisponível. Aguarde e recalcule.');
        if (!limpar.disabled) limpar.click();
        if (q('button.tbu-casa.cheia[data-lado="0"]')) throw Error('O editor está ocupado. Tente novamente.');
        const cardPorId = new Map(todos('.tbu-card[data-id]').map(el => [el.dataset.id, el]));
        for (const p of plano) {
          const card = cardPorId.get(p.id);
          if (!card || card.classList.contains('bloqueado')) throw Error('Peça indisponível. Reabra o editor.');
          if (!card.classList.contains('na-mao')) card.click();
          if (!card.classList.contains('na-mao')) throw Error('Seleção interrompida. Reabra o editor.');
          const alvo = casa(p.casa);
          alvo.click();
          if (!alvo.classList.contains('cheia') || !card.classList.contains('posto'))
            throw Error('Posição recusada. Reabra o editor.');
        }
        window.deckHistorico?.registrar('montagem', { modo: modoAtual, plano });
        mostrarStatus('Formação montada. Confira e clique em Salvar no jogo.', 'ok');
      } catch (e) { mostrarStatus(e.message + ' Nenhuma formação foi salva.', 'err'); }
    }

    const onHover = e => {
      const alvo = e.target.closest('[data-idx]');
      destacar(alvo ? Number(alvo.dataset.idx) : -1);
    };
    board.addEventListener('mouseover', onHover);
    board.addEventListener('mouseleave', () => destacar(-1));
    ol.addEventListener('mouseover', onHover);
    ol.addEventListener('mouseleave', () => destacar(-1));

    $('#abrir').onclick = () => { sec.hidden = false; $('#abrir').hidden = true; calcular(); };
    $('#fechar').onclick = () => { sec.hidden = true; $('#abrir').hidden = false; destacar(-1); };
    $('#btn-tab-triagem').onclick = () => trocarAba('triagem');
    $('#btn-tab-rmt').onclick = () => trocarAba('rmt');
    $('#rmt-moeda').onchange = sincronizarTetosMoeda;
    $('#rmt-buscar').onclick = buscarUpgradesRmtUI;
    $('#rmt-parar').onclick = () => {
      if (!buscandoRmt) return;
      cancelarBuscaRmt = true;
      const btnParar = $('#rmt-parar');
      if (btnParar) {
        btnParar.disabled = true;
        btnParar.textContent = 'Parando...';
      }
      mostrarStatusRmt('Parando busca e mantendo upgrades já encontrados...', 'warn');
    };
    inputConfrontos.addEventListener('input', () => {
      lerQtdConfrontosUI(false);
      renderizarProjecaoPontos();
      atualizarPontosUpgradesRmt();
    });
    inputConfrontos.addEventListener('change', () => {
      lerQtdConfrontosUI(true);
      renderizarProjecaoPontos();
      atualizarPontosUpgradesRmt();
    });
    $('#ler').onclick = calcular;
    $('#modo-sel').onchange = calcular;
    $('#aplicar').onclick = aplicar;
    $('#exportar').onclick = async () => {
      try {
        if (!window.deckHistorico) throw Error('Histórico indisponível.');
        $('#banco').textContent = await window.deckHistorico.exportar() + ' registros exportados.';
      } catch (e) { $('#banco').textContent = 'Falha ao exportar: ' + e.message; }
    };
    host.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape' && !sec.hidden) { sec.hidden = true; $('#abrir').hidden = false; destacar(-1); }
    });
    host.addEventListener('keyup', e => e.stopPropagation());
    return host;
  }

  let hostAtual = null;
  function checarEditor(){
    if (document.hidden) return;
    if (hostAtual && hostAtual.isConnected) return;
    hostAtual = null;
    if (!document.getElementsByClassName('tbu').length) return;
    const editor = document.querySelector('.tbu:not(.duplo)');
    if (editor && !editor.querySelector('#deck-pvp') && editor.querySelector('.tbu-bt-salvar') && editor.querySelector('.tbu-grade')) {
      hostAtual = montar(editor);
    }
  }
  checarEditor();
  setInterval(checarEditor, 1200);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checarEditor(); });
})();
