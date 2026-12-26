(() => {
  'use strict';

  if (typeof window === 'undefined' || window !== top || location.hostname !== 'pokeidle.io') return;

  const ns = (globalThis.__pokeidleRmtAuto ??= {});
  if (ns.hookInstalado) return;
  ns.hookInstalado = true;

  // Captura timers nativos em document_start antes de scripts da página ou do Deck (Ultra/SpriteLimit)
  const nativeSetTimeout = typeof globalThis.setTimeout === 'function' ? globalThis.setTimeout.bind(globalThis) : setTimeout;
  const nativeClearTimeout = typeof globalThis.clearTimeout === 'function' ? globalThis.clearTimeout.bind(globalThis) : clearTimeout;
  const nativeSetInterval = typeof globalThis.setInterval === 'function' ? globalThis.setInterval.bind(globalThis) : setInterval;
  const nativeClearInterval = typeof globalThis.clearInterval === 'function' ? globalThis.clearInterval.bind(globalThis) : clearInterval;

  const TIPOS_ENVIO_PERMITIDOS = new Set([
    'market.listar',
    'market.itens',
    'market.item',
    'market.comprar',
    'market.criar',
    'market.meus',
  ]);
  const TIPOS_CONSULTA_MERCADO = new Set([
    'market.listar',
    'market.itens',
    'market.item',
    'market.meus',
  ]);
  const MIN_COOLDOWN_MERCADO_MS = Number(ns.core?.MIN_INTERVALO_MS) || 5000;
  const MAX_ESPERA_COOLDOWN_MS = 6000;
  const DEFAULT_TIMEOUT_CONSULTA_MS = 8000;
  const TICK_WS_THROTTLE_MS = 500;

  const ouvintes = new Map();
  let socket = null;
  let desvioServidor = 0;
  let shinySessao = null;
  let formasShiny = null;

  function registrarChanceShiny(m) {
    const p = Number(m.chanceShiny);
    formasShiny = m.shinyLooks && typeof m.shinyLooks === 'object' && Object.keys(m.shinyLooks).length
      ? m.shinyLooks : null;
    shinySessao = m.estado?.id != null && p > 0 && p <= 1
      ? { conta: String(m.estado.id), chance: p, iscaAte: 0 } : null;
  }
  let catalogo = [];
  let resumoItens = null;
  let ultimoEnvioMercado = 0;
  let ultimoTickWs = 0;
  let ultimaMoedaListada = 'gold';
  let consultaEmAndamento = false;
  let consultasPendentes = 0;
  let filaConsultas = Promise.resolve();
  const vitrineCache = { gold: null, orb: null };
  const gatesAtivos = new Set();
  const eu = { id: null, nick: null, gold: 0, orbs: 0 };
  let activeId = null;
  const pokemonsMap = new Map();
  let travadosIds = new Set();
  let vitrineIds = new Set();
  let casaPostosIds = new Set();
  let pvpIds = new Set();
  let coroaIds = new Set();
  let meusAnuncios = [];
  const especiesMap = new Map();
  let especiesPromise = null;
  const mercadoConfig = {
    recebido: false,
    taxaDiaria: 0,
    diasMin: 1,
    diasMax: 30,
    maxAnunciosPokemon: 0,
    precoMinGold: 2,
    precoMinOrb: 2,
    pokemonMin: { level: 50, nota: 3.5 },
  };

  function garantirEspecies() {
    if (especiesPromise) return especiesPromise;
    if (typeof fetch !== 'function') return Promise.resolve(especiesMap);
    const arquivos = [
      '/assets/creatures.json',
      '/assets/creatures-novos.json',
      '/assets/creatures-outland-novos.json',
      '/assets/creatures-formas.json',
    ];
    especiesPromise = (async () => {
      for (const url of arquivos) {
        try {
          const resp = await fetch(url);
          if (!resp?.ok) continue;
          const json = await resp.json();
          for (const c of json?.creatures ?? []) {
            if (!c || c.pokeId == null) continue;
            const id = Number(c.pokeId);
            if (!Number.isFinite(id)) continue;
            especiesMap.set(id, {
              pokeId: id,
              baseHp: Number(c.baseHp) || 80,
              baseAtk: Number(c.baseAtk) || 80,
              baseDef: Number(c.baseDef) || 80,
              baseSpAtk: Number(c.baseSpAtk) || 80,
              baseSpDef: Number(c.baseSpDef) || 80,
              baseSpeed: Number(c.baseSpeed) || 80,
            });
          }
        } catch { /* opcional */ }
      }
      try {
        const resp = await fetch('/assets/creatures-audit-overrides.json');
        if (resp?.ok) {
          const json = await resp.json();
          for (const o of json?.overrides ?? []) {
            const c = especiesMap.get(Number(o?.pokeId));
            if (!c) continue;
            for (const k of ['baseHp', 'baseAtk', 'baseDef', 'baseSpAtk', 'baseSpDef', 'baseSpeed']) {
              if (typeof o[k] === 'number') c[k] = o[k];
            }
          }
        }
      } catch { /* opcional */ }
      if (especiesMap.size > 0) emit('estado', { ...eu });
      return especiesMap;
    })();
    return especiesPromise;
  }

  function conectado() {
    return !!(socket && socket.readyState === 1);
  }

  function registrarConsultaMercado(ts = Date.now()) {
    const n = Number(ts);
    if (Number.isFinite(n) && n > ultimoEnvioMercado) {
      ultimoEnvioMercado = n;
    }
    return ultimoEnvioMercado;
  }

  function cooldownMercadoRestanteMs(agora = Date.now(), intervaloMs = MIN_COOLDOWN_MERCADO_MS) {
    if (!(ultimoEnvioMercado > 0)) return 0;
    const minMs = Math.max(MIN_COOLDOWN_MERCADO_MS, Number(intervaloMs) || MIN_COOLDOWN_MERCADO_MS);
    return Math.max(0, (ultimoEnvioMercado + minMs) - agora);
  }

  function clonarCacheVitrine(entry) {
    if (!entry) return null;
    return { ...entry, linhas: [...entry.linhas] };
  }

  function cacheVitrine(moeda) {
    if (moeda === 'gold' || moeda === 'orb') {
      return clonarCacheVitrine(vitrineCache[moeda]);
    }
    return {
      gold: clonarCacheVitrine(vitrineCache.gold),
      orb: clonarCacheVitrine(vitrineCache.orb),
    };
  }

  function atualizarCacheVitrine(m, moedaForcada = null) {
    const moeda = moedaForcada === 'orb' || moedaForcada === 'gold'
      ? moedaForcada
      : (m?.moeda === 'orb' ? 'orb' : (m?.moeda === 'gold' ? 'gold' : ultimaMoedaListada));
    const linhas = Array.isArray(m?.linhas) ? m.linhas : [];
    const total = Number(m?.total ?? linhas.length ?? 0);
    const pagina = Number(m?.pagina ?? 0);
    const recebidoEm = Date.now();
    vitrineCache[moeda] = {
      linhas: [...linhas],
      total,
      pagina,
      moeda,
      recebidoEm,
    };
    return vitrineCache[moeda];
  }

  function on(tipo, fn) {
    if (!ouvintes.has(tipo)) ouvintes.set(tipo, new Set());
    ouvintes.get(tipo).add(fn);
    return () => ouvintes.get(tipo)?.delete(fn);
  }

  function emit(tipo, dado) {
    for (const fn of ouvintes.get(tipo) ?? []) {
      try { fn(dado); } catch (err) { console.error('[rmt-auto]', err); }
    }
  }

  function extrairIdLista(arr, destino) {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (item == null) continue;
      if (typeof item === 'object') {
        if (item.id != null) destino.add(String(item.id));
        else if (item.pokemonId != null) destino.add(String(item.pokemonId));
      } else {
        destino.add(String(item));
      }
    }
  }

  function atualizarPvpIds(pvpObj) {
    if (!pvpObj || typeof pvpObj !== 'object') return false;
    const temDados = pvpObj.time !== undefined || pvpObj.formacoes !== undefined || pvpObj.equipe !== undefined;
    if (!temDados) return false;
    const novo = new Set();
    extrairIdLista(pvpObj.time, novo);
    extrairIdLista(pvpObj.equipe, novo);
    if (Array.isArray(pvpObj.formacoes)) {
      for (const f of pvpObj.formacoes) {
        if (!f || typeof f !== 'object') continue;
        extrairIdLista(f.time, novo);
        extrairIdLista(f.ids, novo);
        extrairIdLista(f.pecas, novo);
        extrairIdLista(f.pokemons, novo);
      }
    }
    pvpIds = novo;
    return true;
  }

  function atualizarMercadoConfig(mMercado) {
    if (!mMercado || typeof mMercado !== 'object') return;
    mercadoConfig.recebido = true;
    if (mMercado.taxaDiaria != null && Number.isFinite(Number(mMercado.taxaDiaria))) {
      mercadoConfig.taxaDiaria = Math.max(0, Math.floor(Number(mMercado.taxaDiaria)));
    }
    if (mMercado.diasMin != null && Number.isFinite(Number(mMercado.diasMin))) {
      mercadoConfig.diasMin = Math.max(1, Math.floor(Number(mMercado.diasMin)));
    }
    if (mMercado.diasMax != null && Number.isFinite(Number(mMercado.diasMax))) {
      mercadoConfig.diasMax = Math.max(mercadoConfig.diasMin, Math.floor(Number(mMercado.diasMax)));
    }
    if (mMercado.maxAnunciosPokemon != null && Number.isFinite(Number(mMercado.maxAnunciosPokemon))) {
      mercadoConfig.maxAnunciosPokemon = Math.max(0, Math.floor(Number(mMercado.maxAnunciosPokemon)));
    }
    if (mMercado.precoMinGold != null && Number.isFinite(Number(mMercado.precoMinGold))) {
      mercadoConfig.precoMinGold = Math.max(1, Math.floor(Number(mMercado.precoMinGold)));
    }
    if (mMercado.precoMinOrb != null && Number.isFinite(Number(mMercado.precoMinOrb))) {
      mercadoConfig.precoMinOrb = Math.max(1, Math.floor(Number(mMercado.precoMinOrb)));
    }
    if (mMercado.pokemonMin && typeof mMercado.pokemonMin === 'object') {
      mercadoConfig.pokemonMin = { ...mMercado.pokemonMin };
    }
  }

  function atualizarConta(parcial) {
    if (!parcial || typeof parcial !== 'object') return false;
    let mudouConta = false;

    if ('activeId' in parcial) {
      const novoAtivo = parcial.activeId ?? null;
      if (novoAtivo !== activeId) {
        activeId = novoAtivo;
        mudouConta = true;
      }
    }

    if (parcial.cheio === true) {
      pokemonsMap.clear();
      if (Array.isArray(parcial.pokemons)) {
        for (const k of parcial.pokemons) {
          if (k && k.id != null) pokemonsMap.set(String(k.id), { ...k });
        }
      }
      mudouConta = true;
    } else if (Array.isArray(parcial.pokemons)) {
      pokemonsMap.clear();
      for (const k of parcial.pokemons) {
        if (k && k.id != null) pokemonsMap.set(String(k.id), { ...k });
      }
      mudouConta = true;
    }

    if (Array.isArray(parcial.pkMud) && parcial.pkMud.length) {
      for (const k of parcial.pkMud) {
        if (k && k.id != null) pokemonsMap.set(String(k.id), { ...k });
      }
      mudouConta = true;
    }
    if (Array.isArray(parcial.pkParcial) && parcial.pkParcial.length) {
      for (const r of parcial.pkParcial) {
        if (!r || r.id == null) continue;
        const chave = String(r.id);
        const atual = pokemonsMap.get(chave);
        if (atual) pokemonsMap.set(chave, { ...atual, ...r });
      }
      mudouConta = true;
    }
    if (Array.isArray(parcial.pkFora) && parcial.pkFora.length) {
      for (const id of parcial.pkFora) {
        if (id != null) pokemonsMap.delete(String(id));
      }
      mudouConta = true;
    }

    if (parcial.automation && Array.isArray(parcial.automation.pokemonTravado)) {
      travadosIds = new Set(parcial.automation.pokemonTravado.filter((x) => x != null).map(String));
      mudouConta = true;
    }
    if (Array.isArray(parcial.vitrine)) {
      vitrineIds = new Set(parcial.vitrine.filter((x) => x != null).map(String));
      mudouConta = true;
    }
    if (parcial.casa && Array.isArray(parcial.casa.lista)) {
      const postos = new Set();
      for (const c of parcial.casa.lista) {
        if (Array.isArray(c?.postos)) {
          for (const id of c.postos) {
            if (id != null) postos.add(String(id));
          }
        }
      }
      casaPostosIds = postos;
      mudouConta = true;
    }
    if ('pkCoroa' in parcial || 'pkMedalha' in parcial) {
      const novoCoroa = new Set();
      if (parcial.pkCoroa != null) novoCoroa.add(String(parcial.pkCoroa));
      if (parcial.pkMedalha != null) novoCoroa.add(String(parcial.pkMedalha));
      coroaIds = novoCoroa;
      mudouConta = true;
    }
    if (parcial.pvp && atualizarPvpIds(parcial.pvp)) {
      mudouConta = true;
    }
    return mudouConta;
  }

  function atualizarEu(parcial) {
    if (!parcial || typeof parcial !== 'object') return;
    if (shinySessao && parcial.id != null && String(parcial.id) !== shinySessao.conta) shinySessao = null;
    if (shinySessao && parcial.loja) {
      const fim = Number(parcial.loja.boosts?.shiny);
      shinySessao.iscaAte = Number.isFinite(fim) && !Number(parcial.loja.boostsPausados?.shiny) ? fim : 0;
    }
    let mudou = false;
    if (parcial.id != null && Number(parcial.id) !== eu.id) { eu.id = Number(parcial.id); mudou = true; }
    if (typeof parcial.nick === 'string' && parcial.nick !== eu.nick) { eu.nick = parcial.nick; mudou = true; }
    if (parcial.gold != null && Number.isFinite(Number(parcial.gold))) {
      const g = Number(parcial.gold);
      if (g !== eu.gold) { eu.gold = g; mudou = true; }
    }
    if (parcial.orbs != null && Number.isFinite(Number(parcial.orbs))) {
      const o = Number(parcial.orbs);
      if (o !== eu.orbs) { eu.orbs = o; mudou = true; }
    }
    if (parcial.servidorAgora != null && Number.isFinite(Number(parcial.servidorAgora))) {
      desvioServidor = Date.now() - Number(parcial.servidorAgora);
    }
    const mudouConta = atualizarConta(parcial);
    if (mudou || mudouConta) emit('estado', { ...eu });
  }

  function extrairAnunciadosIds() {
    const ids = new Set();
    for (const a of meusAnuncios) {
      if (!a || typeof a !== 'object') continue;
      if (a.estado && a.estado !== 'aberto') continue;
      if (a.pokemonId != null) ids.add(String(a.pokemonId));
      else if (a.ficha?.id != null) ids.add(String(a.ficha.id));
    }
    return ids;
  }

  function protecoesConta() {
    return {
      activeId,
      colecaoIds: new Set(travadosIds),
      favoritosIds: new Set(coroaIds),
      vitrineIds: new Set(vitrineIds),
      casaPostosIds: new Set(casaPostosIds),
      pvpIds: new Set(pvpIds),
      anunciadosIds: extrairAnunciadosIds(),
    };
  }

  function setGate(nome, ativo) {
    const tinha = gatesAtivos.has(nome);
    if (ativo) gatesAtivos.add(nome);
    else gatesAtivos.delete(nome);
    if (tinha !== gatesAtivos.has(nome)) emit('gate', [...gatesAtivos]);
  }

  function modoUltraAtivo() {
    try {
      if (typeof document !== 'undefined' && document.documentElement?.classList?.contains('modo-ultra')) return true;
    } catch { /* ignora */ }
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('cfg-ultra') === '1') return true;
    } catch { /* ignora */ }
    return false;
  }

  function emitirTickWs() {
    const ouvTick = ouvintes.get('tick');
    if (!ouvTick || ouvTick.size === 0) return;
    const agoraTick = Date.now();
    if (agoraTick - ultimoTickWs >= TICK_WS_THROTTLE_MS) {
      ultimoTickWs = agoraTick;
      emit('tick', { agora: agoraTick, origem: 'ws' });
    }
  }

  function aoReceber(ev) {
    if (typeof ev.data !== 'string') return;
    const cab = ev.data.slice(0, 64);
    const relevante =
      cab.includes('"t":"welcome"') ||
      cab.includes('"t":"estado"') ||
      cab.includes('"t":"market"') ||
      cab.includes('"t":"batalha"') ||
      cab.includes('"t":"pvp"') ||
      cab.includes('"t":"erro"') ||
      cab.includes('"t":"captcha.');
    if (!relevante) {
      emitirTickWs();
      return;
    }

    let m;
    try { m = JSON.parse(ev.data); } catch { emitirTickWs(); return; }

    if (m.t === 'welcome') {
      registrarChanceShiny(m);
      meusAnuncios = [];
      pvpIds = new Set();
      if (Array.isArray(m.mercado?.catalogo)) catalogo = m.mercado.catalogo;
      if (m.mercado) atualizarMercadoConfig(m.mercado);
      if (m.estado) atualizarEu(m.estado);
      emit('welcome', { eu: { ...eu }, catalogo });
    } else if (m.t === 'estado') {
      if (m.estado) atualizarEu(m.estado);
    } else if (m.t === 'pvp') {
      if (atualizarPvpIds(m)) emit('estado', { ...eu });
    } else if (m.t === 'market') {
      if (m.aba === 'itens' && m.resumo && typeof m.resumo === 'object') {
        resumoItens = m.resumo;
      } else if (m.aba === 'vitrine') {
        atualizarCacheVitrine(m);
      } else if (m.aba === 'meus' && Array.isArray(m.linhas)) {
        meusAnuncios = [...m.linhas];
      }
      emit('market', m);
    } else if (m.t === 'batalha' && Array.isArray(m.ev)) {
      for (const e of m.ev) {
        if (!e || typeof e !== 'object') continue;
        if (e.k === 'tfaPedir') setGate('2fa', true);
        else if (e.k === 'kycPedir') setGate('kyc', true);
        else if (e.k === 'kycAprovado') setGate('kyc', false);
        else if (e.k === 'marketLimitePokemon') {
          if (Array.isArray(e.anuncios)) meusAnuncios = [...e.anuncios];
          if (e.max != null && Number.isFinite(Number(e.max))) {
            mercadoConfig.maxAnunciosPokemon = Math.max(0, Math.floor(Number(e.max)));
          }
        }
        if (
          e.k === 'marketComprado'
          || e.k === 'mktSorteio'
          || e.k === 'marketCriado'
          || e.k === 'marketLimitePokemon'
          || e.k === 'marketVendido'
          || e.k === 'marketCancelado'
          || e.k === 'marketExpirou'
          || e.k === 'marketDevolvido'
          || e.k === 'tfaPedir'
          || e.k === 'kycPedir'
        ) {
          emit('evento', e);
        }
      }
    } else if (m.t === 'captcha.pedir') {
      setGate('captcha', true);
    } else if (m.t === 'captcha.ok') {
      setGate('captcha', false);
    } else if (m.t === 'erro') {
      emit('erro', m);
    }
    emitirTickWs();
  }

  // Coopera com o Hunt Control se já estiver instalado e retiver estado completo
  function conectarHuntControl() {
    const pih = globalThis.__pokeidleHunt;
    if (!pih?.on) return false;
    pih.on('welcome', (m) => {
      if (m?.chanceShiny != null) registrarChanceShiny(m);
      if (Array.isArray(m?.mercado?.catalogo) && !catalogo.length) catalogo = m.mercado.catalogo;
      if (m?.mercado) atualizarMercadoConfig(m.mercado);
      if (m?.estado) atualizarEu(m.estado);
    });
    pih.on('estado', (e) => atualizarEu(e));
    return true;
  }

  const HOOK_FLAG = '__pokeIdleRmtWsHooked';
  const OriginalWS = globalThis.WebSocket;
  if (typeof OriginalWS === 'function' && !OriginalWS[HOOK_FLAG]) {
    globalThis.WebSocket = new Proxy(OriginalWS, {
      get(target, prop, receiver) {
        if (prop === HOOK_FLAG) return true;
        return Reflect.get(target, prop, receiver);
      },
      has(target, prop) {
        if (prop === HOOK_FLAG) return true;
        return Reflect.has(target, prop);
      },
      construct(target, args, newTarget) {
        const ws = Reflect.construct(target, args, newTarget);
        try {
          const alvo = new URL(String(args[0]), location.href);
          if (alvo.host === location.host) {
            socket = ws;
            ws.addEventListener('message', aoReceber);
            ws.addEventListener('open', () => emit('socket', { aberto: true }));
            ws.addEventListener('close', () => {
              if (socket === ws) { socket = null; shinySessao = null; }
              emit('socket', { aberto: false });
            });
          }
        } catch { /* URL externa: ignora */ }
        return ws;
      },
    });
  }

  function enviar(msg) {
    if (!msg || !TIPOS_ENVIO_PERMITIDOS.has(msg.t)) return false;
    if (!socket || socket.readyState !== 1) return false;
    try {
      socket.send(JSON.stringify(msg));
      if (TIPOS_CONSULTA_MERCADO.has(msg.t)) {
        registrarConsultaMercado(Date.now());
        if (msg.t === 'market.listar') {
          ultimaMoedaListada = msg.moeda === 'orb' ? 'orb' : 'gold';
        }
      }
      return true;
    } catch (err) {
      console.warn('[rmt-auto] envio recusado:', err);
      return false;
    }
  }

  function construirPedidoConsultaFallback(opcoes = {}) {
    const o = opcoes && typeof opcoes === 'object' ? opcoes : {};
    const posInt = (v) => {
      const n = Number(String(v ?? '').replace(/[^\d.-]/g, ''));
      return Number.isFinite(n) && n > 0 ? String(Math.floor(n)) : '';
    };
    const nonNegInt = (v) => {
      const n = Number(String(v ?? '').replace(/[^\d.-]/g, ''));
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    };
    return {
      t: 'market.listar',
      tipo: 'pokemon',
      moeda: o.moeda === 'orb' ? 'orb' : 'gold',
      busca: String(o.busca ?? '').trim().slice(0, 60),
      ordem: typeof o.ordem === 'string' && o.ordem.trim() ? o.ordem.trim() : 'baratos',
      criterios: [],
      elementos: Array.isArray(o.elementos) ? o.elementos.map((e) => String(e ?? '').trim()).filter(Boolean) : [],
      tiposUnidos: true,
      categoria: '',
      soShiny: !!o.soShiny,
      soP5: !!o.soP5,
      soMega: !!o.soMega,
      soLendario: !!o.soLendario,
      soTmElemental: !!o.soTmElemental,
      soTmAoe: !!o.soTmAoe,
      semOutland: !!o.semOutland,
      nivelMin: posInt(o.nivelMin),
      nivelMax: '',
      potenciaMin: posInt(o.potenciaMin),
      potenciaMax: '',
      qualidadeMin: '',
      qualidadeMax: '',
      notaMin: '',
      notaMax: '',
      bstMin: '',
      bstMax: posInt(o.bstMax),
      precoMin: '',
      precoMax: posInt(o.precoMax),
      pagina: nonNegInt(o.pagina),
      especieId: 0,
    };
  }

  function obterSaldo() {
    const atual = { ...eu };
    const gold = Number(atual.gold) || 0;
    const orbs = Number(atual.orbs) || 0;
    return {
      gold,
      orb: orbs,
      orbs,
      userId: atual.id != null ? Number(atual.id) : null,
      nick: typeof atual.nick === 'string' ? atual.nick : null,
      conectado: conectado(),
    };
  }

  function aguardarMs(ms) {
    const espera = Math.max(0, Number(ms) || 0);
    if (espera === 0) return Promise.resolve();
    const alvo = Date.now() + espera;
    return new Promise((resolve) => {
      let feito = false;
      let timer = null;
      let offTick = null;
      const concluir = () => {
        if (feito) return;
        feito = true;
        if (timer != null) nativeClearTimeout(timer);
        if (offTick) offTick();
        resolve();
      };
      timer = nativeSetTimeout(concluir, espera);
      offTick = on('tick', (ev) => {
        if ((ev?.agora ?? Date.now()) >= alvo) concluir();
      });
    });
  }

  async function executarConsultaMercado(opcoes) {
    const opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    const moeda = opts.moeda === 'orb' ? 'orb' : 'gold';
    const aguardarCooldown = opts.aguardarCooldown !== false;
    const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : DEFAULT_TIMEOUT_CONSULTA_MS;

    if (!conectado()) {
      return {
        ok: false,
        linhas: [],
        moeda,
        origem: 'desconectado',
        erro: 'WebSocket do jogo ainda não conectado.',
      };
    }

    const esperarMs = cooldownMercadoRestanteMs();
    if (esperarMs > 0) {
      if (!aguardarCooldown) {
        return {
          ok: false,
          linhas: [],
          moeda,
          origem: 'cooldown',
          erro: 'Aguarde o cooldown do mercado.',
          esperarMs,
        };
      }
      await aguardarMs(Math.min(esperarMs, MAX_ESPERA_COOLDOWN_MS));
      if (!conectado()) {
        return {
          ok: false,
          linhas: [],
          moeda,
          origem: 'desconectado',
          erro: 'WebSocket do jogo ainda não conectado.',
        };
      }
    }

    const construtor = typeof ns.core?.construirPedidoConsultaMercado === 'function'
      ? ns.core.construirPedidoConsultaMercado
      : construirPedidoConsultaFallback;
    const pedido = { ...construtor(opts), t: 'market.listar', moeda };

    consultaEmAndamento = true;
    return await new Promise((resolve) => {
      let concluido = false;
      let timer = null;
      let offMarket = null;
      let offSocket = null;

      const finalizar = (res) => {
        if (concluido) return;
        concluido = true;
        if (timer != null) nativeClearTimeout(timer);
        if (offMarket) offMarket();
        if (offSocket) offSocket();
        consultaEmAndamento = false;
        resolve(res);
      };

      offMarket = on('market', (m) => {
        if (!m || m.aba !== 'vitrine') return;
        if (m.moeda && m.moeda !== moeda) return;
        const linhas = Array.isArray(m.linhas) ? m.linhas : [];
        const total = Number(m.total ?? linhas.length ?? 0);
        const pagina = Number(m.pagina ?? pedido.pagina ?? 0);
        const recebidoEm = Date.now();
        vitrineCache[moeda] = {
          linhas: [...linhas],
          total,
          pagina,
          moeda,
          recebidoEm,
        };
        finalizar({
          ok: true,
          linhas,
          total,
          pagina,
          moeda,
          origem: 'ws',
          recebidoEm,
        });
      });

      offSocket = on('socket', (s) => {
        if (!s?.aberto) {
          finalizar({
            ok: false,
            linhas: [],
            moeda,
            origem: 'desconectado',
            erro: 'WebSocket do jogo ainda não conectado.',
          });
        }
      });

      timer = nativeSetTimeout(() => {
        finalizar({
          ok: false,
          linhas: [],
          moeda,
          origem: 'timeout',
          erro: 'Tempo esgotado aguardando resposta do mercado.',
        });
      }, timeoutMs);

      if (!enviar(pedido)) {
        finalizar({
          ok: false,
          linhas: [],
          moeda,
          origem: 'desconectado',
          erro: 'WebSocket do jogo ainda não conectado.',
        });
      }
    });
  }

  function buscarMercado(opcoes = {}) {
    const opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    const moeda = opts.moeda === 'orb' ? 'orb' : 'gold';

    if (!conectado()) {
      return Promise.resolve({
        ok: false,
        linhas: [],
        moeda,
        origem: 'desconectado',
        erro: 'WebSocket do jogo ainda não conectado.',
      });
    }

    if (opts.aguardarCooldown === false) {
      const esperarMs = cooldownMercadoRestanteMs();
      if (esperarMs > 0 || consultaEmAndamento || consultasPendentes > 0) {
        return Promise.resolve({
          ok: false,
          linhas: [],
          moeda,
          origem: 'cooldown',
          erro: 'Aguarde o cooldown do mercado.',
          esperarMs: esperarMs > 0 ? esperarMs : MIN_COOLDOWN_MERCADO_MS,
        });
      }
    }

    consultasPendentes++;
    const execucao = filaConsultas.then(async () => {
      try {
        return await executarConsultaMercado(opts);
      } finally {
        consultasPendentes = Math.max(0, consultasPendentes - 1);
      }
    });
    filaConsultas = execucao.catch(() => {});
    return execucao;
  }

  if (!conectarHuntControl()) {
    const t = nativeSetInterval(() => {
      if (conectarHuntControl()) nativeClearInterval(t);
    }, 1000);
    nativeSetTimeout(() => nativeClearInterval(t), 30000);
  }

  ns.hook = {
    on,
    enviar,
    conectado,
    agoraServidor: () => Date.now() - desvioServidor,
    dadosShiny: () => shinySessao && { ...shinySessao },
    temFormaShiny: (conta, id) => {
      if (!formasShiny || shinySessao?.conta !== conta || !Number.isInteger(id) || id < 1 || id > 1025) return null;
      return formasShiny[id] != null;
    },
    eu: () => ({ ...eu }),
    activeId: () => activeId,
    pokemons: () => [...pokemonsMap.values()],
    especies: () => especiesMap,
    garantirEspecies,
    meusAnuncios: () => [...meusAnuncios],
    protecoesConta,
    mercadoConfig: () => ({ ...mercadoConfig, pokemonMin: mercadoConfig.pokemonMin ? { ...mercadoConfig.pokemonMin } : null }),
    pedirMeusAnuncios: () => enviar({ t: 'market.meus' }),
    catalogo: () => catalogo,
    resumoItens: () => resumoItens,
    gates: () => [...gatesAtivos],
    limparGate: (nome) => setGate(nome, false),
    registrarConsultaMercado,
    cooldownMercadoRestanteMs,
    ultimoEnvioMercadoMs: () => ultimoEnvioMercado,
    consultaMercadoEmAndamento: () => consultaEmAndamento || consultasPendentes > 0,
    cacheVitrine,
    modoUltraAtivo,
    setTimeout: nativeSetTimeout,
    clearTimeout: nativeClearTimeout,
    setInterval: nativeSetInterval,
    clearInterval: nativeClearInterval,
  };
  ns.obterSaldo = obterSaldo;
  ns.buscarMercado = buscarMercado;
  ns.cacheVitrine = cacheVitrine;
})();
