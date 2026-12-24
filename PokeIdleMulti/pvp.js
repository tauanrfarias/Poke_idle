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

  function normalizarPeca(raw){
    const tipos = [...new Set((raw.tipos ?? []).map(normalizarTipo).filter(Boolean))];
    const pas = normalizarPassiva(raw.pas);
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
    const maxNivel = Math.max(1, max(p => modo === 'showdown' ? Math.min(150, p.nivel || 150) : p.nivelPvP));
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
    const nivelEfetivo = ctx.modo === 'showdown' ? Math.min(150, p.nivel || 150) : p.nivelPvP;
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

  function avaliarTime(time, ctx){
    let baseSoma = 0;
    for (let i = 0; i < time.length; i++) {
      const p = time[i];
      baseSoma += ctx.basePorId?.get(p.id) ?? pontuarPeca(p, ctx);
    }
    const sin = analisarSinergias(time);
    const tipos = analisarFraquezas(time, ctx.modo, ctx.perfilPorId);
    const frente = time.filter(p => p.alc === 1).length;
    const alcancesUnicos = new Set(time.map(p => p.alc)).size;
    const especiesUnicas = new Set(time.map(p => p.especie)).size;
    const repetidas = time.length - especiesUnicas;

    // Equilíbrio frente/retaguarda (~40% melee, ou 1-2 melees num time de 5)
    const penFrente = 0.14 * Math.abs(frente - Math.round(time.length * 0.4));
    const bonusAlcance = 0.032 * alcancesUnicos;
    const penRepetidas = ctx.modo === 'showdown' ? 0 : (ctx.modo === 'ginasio' ? 5 * repetidas : 0.05 * repetidas);

    const nota = baseSoma + sin.bonus + tipos.bonus + bonusAlcance - penFrente - penRepetidas;
    return {
      nota,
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
    const listaNorm = lista.map(normalizarPeca);
    const ctx = criarContexto(listaNorm, opcoes);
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

  if (typeof document === 'undefined') {
    module.exports = {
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
      PASSIVAS,
      EFETIVIDADE,
      MODOS
    };
    return;
  }

  if (window !== top || location.hostname !== 'pokeidle.io') return;
  const formato = n => n.toLocaleString('pt-BR');
  const soma = time => time.reduce((s, p) => s + p.poder, 0);

  function montar(editor) {
    const host = document.createElement('div');
    host.id = 'deck-pvp';
    host.style.cssText = 'position:fixed;right:8px;bottom:12%;z-index:2147483646;pointer-events:auto';
    editor.append(host);
    const ui = host.attachShadow({ mode: 'open' });
    ui.innerHTML = `<style>
    *{box-sizing:border-box}button,select{font:600 12px system-ui;background:#20344a;color:#f1f6ff;border:1px solid #50718d;border-radius:8px;padding:8px;cursor:pointer}
    button:hover{background:#315676}button:disabled{opacity:.5;cursor:default}
    #abrir,#aplicar{background:#87efd2;color:#083c37;border:0}
    section{color:#eff5ff;background:#101c2b;border:1px solid #43617e;border-radius:14px;box-shadow:0 10px 42px #0009;padding:13px;width:min(390px,calc(100vw - 16px));max-height:82vh;overflow:auto;text-align:left;font:13px/1.45 system-ui}
    header,nav,footer{display:flex;align-items:center;gap:6px;justify-content:space-between}
    header{font-size:15px}nav,footer{margin:9px 0}select{flex:1;min-width:0}
    p,small{color:#b9c9df;font-size:12px;margin:6px 0}output{display:block;color:#8cf0d4}
    #alertas{color:#ffd27d;font-size:12px;margin:4px 0}
    article{display:grid;gap:3px;margin:8px 0}article div{display:flex;justify-content:center;gap:3px}
    i{display:grid;place-items:center;width:10%;height:18px;background:#203348;border-radius:4px;font:700 12px system-ui}
    .ocupada{background:#87efd2;color:#083c37}ol{margin:6px 0;padding-left:22px}li{padding:3px 0;border-bottom:1px solid #293a51}li::marker{color:#87efd2}
    </style><button id="abrir">PvP · Analisar</button>
    <section hidden><header><strong>PvP · Triagem v2</strong><button id="fechar" aria-label="Fechar">×</button></header>
    <nav><select aria-label="Modo">
      <option value="melhor">Recomendar · Ranqueado</option>
      <option value="showdown">Recomendar · Showdown (Nv. 150)</option>
      <option value="ginasio">Recomendar · Ginásio (espécies únicas)</option>
      <option value="atual">Reposicionar meu time</option>
    </select><button id="ler">Recalcular</button></nav>
    <output></output><p id="resumo"></p><article></article><ol></ol>
    <p id="motivo"></p><p id="alertas"></p><small>Triagem com 18 passivas, sinergias, matriz de tipos e busca por arquétipos nos filtros atuais. Sem simulação do adversário.</small>
    <footer><button id="aplicar" disabled>Montar no tabuleiro</button><button id="exportar">Exportar dados</button></footer><p id="banco"></p>
    <small>Substitui a formação em edição. Confira e salve pelo jogo.</small></section>`;

    const $ = s => ui.querySelector(s), q = s => editor.querySelector(s), todos = s => [...editor.querySelectorAll(s)];
    const casa = n => q('button.tbu-casa[data-lado="0"][data-casa="' + n + '"]');
    let plano = [], assinatura = '', modoAtual = 'ranqueado';

    function catalogo(){
      let anterior;
      while (q('.tbu-mais')) {
        const mais = q('.tbu-mais');
        if (mais === anterior) throw Error('Carregue mais peças no editor e recalcule.');
        anterior = mais;
        mais.click();
      }
      const pecas = window.deckHistorico?.pecas() ?? new Map();
      const lista = todos('.tbu-card[data-id]:not(.bloqueado)').map(el => ({
        id: el.dataset.id,
        nome: el.querySelector('.tbu-card-nome')?.textContent.trim(),
        poder: Number(el.querySelector('.tbu-card-poder')?.textContent.replace(/\D/g,'')),
        alc: Number(el.querySelector('[data-alc]')?.dataset.alc),
        posto: el.classList.contains('posto')
      }));
      if (!lista.length || lista.some(p => !p.nome || !p.id || !(p.poder > 0) || ![1,2,3,4].includes(p.alc)) || new Set(lista.map(p => p.id)).size !== lista.length)
        throw Error('Não consegui ler as peças. Limpe os filtros e recalcule.');

      return lista.map(p => {
        const el = editor.querySelector('.tbu-card[data-id="' + CSS.escape(p.id) + '"]');
        const pk = pecas.get(p.id);
        const nivel = Number(pk?.level) || Number(el.querySelector('.tbu-card-sub')?.textContent.split('·')[0].replace(/\D/g,'')) || 0;
        const tipos = [...el.querySelectorAll('.tbu-card-tipos .tipo')].map(t => t.textContent.trim());
        const pas = el.querySelector('[data-pas]')?.dataset.pas ?? '';
        const st = pk?.stats;
        return normalizarPeca({
          ...p,
          especie: pk?.speciesId ?? p.nome.replace('✨','').trim(),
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
        });
      });
    }

    function calcular(){
      $('#aplicar').disabled = true;
      for (const s of ['article','ol','#resumo','#motivo','#alertas']) $(s).replaceChildren();
      try {
        const lista = catalogo(), atual = lista.filter(p => p.posto);
        assinatura = JSON.stringify(lista);
        const parcial = atual.length !== todos('button.tbu-casa.cheia[data-lado="0"]').length;
        const selecao = $('select').value;
        const manter = selecao === 'atual';
        modoAtual = selecao === 'showdown' ? 'showdown' : selecao === 'ginasio' ? 'ginasio' : 'ranqueado';
        if (manter && parcial) throw Error('Limpe os filtros para mostrar todo o time atual.');
        if (manter && !atual.length) throw Error('Coloque as peças no tabuleiro primeiro.');

        const escolhidos = manter ? atual : escolher(lista, { modo: modoAtual });
        plano = posicionar(escolhidos);
        const ctx = criarContexto(lista, { modo: modoAtual });
        const analise = avaliarTime(plano, ctx);
        const dif = soma(plano) - soma(atual);
        $('output').textContent = lista.length + ' opções · ' + formato(soma(plano)) + ' de poder' + (parcial ? '' : ' (' + (dif > 0 ? '+' : '') + formato(dif) + ' vs. atual)');
        $('#resumo').textContent = 'Adversário ↑ · Cobertura ofensiva ' + analise.coberturaOfensiva + '/18 tipos';

        let n = 0;
        for (const largura of [6,8,8,4,4]) {
          const linha = document.createElement('div');
          for (let i = 0; i < largura; i++) {
            const tile = document.createElement('i'), idx = plano.findIndex(p => p.casa === n);
            if (idx >= 0) { tile.textContent = idx + 1; tile.className = 'ocupada'; tile.title = plano[idx].nome; }
            linha.append(tile); n++;
          }
          $('article').append(linha);
        }
        for (const p of plano) {
          const li = document.createElement('li');
          const pasLabel = PASSIVAS[p.pas]?.label || (p.pas ? p.pas.replaceAll('_',' ') : 'sem passiva');
          li.textContent = p.nome + ' · Nv. ' + (p.nivel || '?') + ' → ' + (p.nivelPvP || '?') + ' · ' + p.tipos.join('/') + ' · ' + pasLabel + ' · ' + formato(p.poder) + ' · alc ' + p.alc + ' · fila ' + (p.linha + 1);
          $('ol').append(li);
        }
        const frente = plano.filter(p => p.alc === 1).length;
        $('#motivo').textContent = (frente
          ? frente + ' na linha de frente e ' + (plano.length - frente) + ' à distância.'
          : 'Sem corpo a corpo. Peça mais resistente entre as de menor alcance vai na frente.') +
          ' ' + (analise.sinergias.length ? 'Sinergias · ' + analise.sinergias.join(' · ') : 'Sem sinergia especial identificada.');
        if (analise.alertas.length) {
          $('#alertas').textContent = 'Atenção · ' + analise.alertas.join(' · ');
        }
        $('#banco').textContent = window.deckHistorico?.estado() ?? 'Sem histórico';
        window.deckHistorico?.registrar('analise', { modo: modoAtual, plano, analise: { nota: analise.nota, sinergias: analise.sinergias, alertas: analise.alertas }, lista });
        $('#aplicar').disabled = false;
      } catch (e) { $('output').textContent = e.message; }
    }

    function aplicar(){
      $('#aplicar').disabled = true;
      try {
        if (JSON.stringify(catalogo()) !== assinatura) throw Error('A lista mudou. Recalcule antes de montar.');
        const limpar = q('.tbu-bt-limpar');
        if (!limpar || todos('button.tbu-casa[data-lado="0"]').length !== 30 || plano.some(p => !casa(p.casa) || casa(p.casa).disabled))
          throw Error('Tabuleiro indisponível. Aguarde e recalcule.');
        if (!limpar.disabled) limpar.click();
        if (q('button.tbu-casa.cheia[data-lado="0"]')) throw Error('O editor está ocupado. Tente novamente.');
        for (const p of plano) {
          const card = todos('.tbu-card[data-id]').find(el => el.dataset.id === p.id);
          if (!card || card.classList.contains('bloqueado')) throw Error('Peça indisponível. Reabra o editor.');
          if (!card.classList.contains('na-mao')) card.click();
          if (!card.classList.contains('na-mao')) throw Error('Seleção interrompida. Reabra o editor.');
          casa(p.casa).click();
          if (!casa(p.casa).classList.contains('cheia') || !card.classList.contains('posto'))
            throw Error('Posição recusada. Reabra o editor.');
        }
        window.deckHistorico?.registrar('montagem', { modo: modoAtual, plano });
        $('output').textContent = 'Formação montada. Confira e clique em Salvar no jogo.';
      } catch (e) { $('output').textContent = e.message + ' Nenhuma formação foi salva.'; }
    }

    $('#abrir').onclick = () => { $('section').hidden = false; $('#abrir').hidden = true; calcular(); };
    $('#fechar').onclick = () => { $('section').hidden = true; $('#abrir').hidden = false; };
    $('#ler').onclick = calcular;
    $('select').onchange = calcular;
    $('#aplicar').onclick = aplicar;
    $('#exportar').onclick = async () => {
      try { $('#banco').textContent = await window.deckHistorico.exportar() + ' registros enviados para download.'; }
      catch (e) { $('#banco').textContent = 'Falha ao exportar. ' + e.message; }
    };
    host.addEventListener('keydown', e => e.stopPropagation());
  }

  setInterval(() => {
    const editor = document.querySelector('.tbu:not(.duplo)');
    if (editor && !editor.querySelector('#deck-pvp') && editor.querySelector('.tbu-bt-salvar') && editor.querySelector('.tbu-grade')) montar(editor);
  }, 750);
})();
