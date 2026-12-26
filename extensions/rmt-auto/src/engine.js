(() => {
  'use strict';

  if (typeof window === 'undefined' || window !== top || location.hostname !== 'pokeidle.io') return;

  const ns = globalThis.__pokeidleRmtAuto;
  if (!ns?.core || !ns?.hook || ns.engine) return;

  const { core, hook } = ns;
  const STORAGE_PREFIX = 'pokeidle_rmt_auto_v1:';
  const MAX_LOGS = 50;
  const MAX_RETENCAO_REAGENDAMENTOS = 10;
  const TIMER_STALL_MS = 3500;
  const PENDENTE_VENDA_TTL_MS = 15000;
  const PAUSA_LIMITE_VENDA_MS = 60000;

  const _setTimeout = typeof hook.setTimeout === 'function' ? hook.setTimeout : setTimeout;
  const _clearTimeout = typeof hook.clearTimeout === 'function' ? hook.clearTimeout : clearTimeout;
  const _setInterval = typeof hook.setInterval === 'function' ? hook.setInterval : setInterval;
  const _clearInterval = typeof hook.clearInterval === 'function' ? hook.clearInterval : clearInterval;

  let contaChave = 'default';
  let config = core.normalizarConfig(null);
  let logs = [];
  let cursor = 0;
  let ultimoEnvioConsulta = 0;
  let ultimoResumoItens = 0;
  let proximoScanEm = 0;
  let ultimoEnvioListagem = 0;
  let proximoVendaEm = 0;
  let pausaLimiteVendaAte = 0;
  let ultimoLogBloqueioVenda = 0;
  let timerLoop = null;
  let offTickWs = null;
  let workerLoop = null;
  let workerUrl = null;
  let workerFalhou = false;
  let ultimoTickTimer = 0;
  let modoTick = 'parado';
  let itemSubCursor = new Map();

  const tentados = new Map();             // String(anuncioId) -> timestamp ultimo envio
  const pendentes = new Map();            // String(anuncioId) -> { regraId, qtd, custo, moeda, nome, em }
  const contabilizados = new Set();       // String(anuncioId) já contabilizado
  const filaRetencao = new Map();         // String(anuncioId) -> { timer, compravelEm, regraId, anuncio, qtd, custo, nome }
  const tentadosVenda = new Map();        // String(pokemonId) -> timestamp ultimo envio
  const pendentesVenda = new Map();       // String(pokemonId) -> { regraId, pokemonId, nome, level, preco, moeda, dias, em }
  const contabilizadosVenda = new Set();  // String(pokemonId) já contabilizado
  const recusadosVenda = new Set();       // String(pokemonId) recusado permanentemente pelo servidor nesta sessão
  const assinantes = new Set();

  function algumAtivo() {
    return !!(config.ativo || config.vendaAtiva);
  }

  function chaveAnuncio(id) {
    return id == null ? null : String(id);
  }

  function notificar() {
    const snap = estado();
    for (const fn of assinantes) {
      try { fn(snap); } catch (err) { console.error('[rmt-auto]', err); }
    }
  }

  function registrarLog(nivel, texto) {
    logs.unshift({ em: Date.now(), nivel, texto });
    if (logs.length > MAX_LOGS) logs.length = MAX_LOGS;
    notificar();
  }

  function chaveStorage(contaId) {
    return STORAGE_PREFIX + (contaId != null ? String(contaId) : 'default');
  }

  function carregarConfig(contaId) {
    const novaChave = chaveStorage(contaId);
    let raw = localStorage.getItem(novaChave);
    // Se ainda não existe config específica da conta, herda a default (se tiver regras)
    if (!raw && contaId != null) {
      const def = localStorage.getItem(STORAGE_PREFIX + 'default');
      if (def) raw = def;
    }
    contaChave = novaChave;
    try {
      config = core.normalizarConfig(raw ? JSON.parse(raw) : null);
    } catch {
      config = core.normalizarConfig(null);
    }
    limparFilaRetencao();
    pendentesVenda.clear();
    recusadosVenda.clear();
    pausaLimiteVendaAte = 0;
    sincronizarLoop();
    notificar();
  }

  function salvarConfig() {
    try {
      localStorage.setItem(contaChave, JSON.stringify(config));
    } catch (err) {
      console.warn('[rmt-auto] falha ao salvar config:', err);
    }
    notificar();
  }

  function modoUltraAtivo() {
    if (typeof hook.modoUltraAtivo === 'function') {
      try { return !!hook.modoUltraAtivo(); } catch { /* ignora */ }
    }
    try {
      if (typeof document !== 'undefined' && document.documentElement?.classList?.contains('modo-ultra')) return true;
    } catch { /* ignora */ }
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('cfg-ultra') === '1') return true;
    } catch { /* ignora */ }
    return false;
  }

  function limparFilaRetencao() {
    for (const item of filaRetencao.values()) _clearTimeout(item.timer);
    filaRetencao.clear();
  }

  function limparTentadosExpirados() {
    const agora = Date.now();
    for (const [id, em] of tentados) {
      if (agora - em > core.DEDUPE_TTL_MS) tentados.delete(id);
    }
    for (const [id, p] of pendentes) {
      if (agora - p.em > 30000) pendentes.delete(id);
    }
    for (const [id, em] of tentadosVenda) {
      if (agora - em > core.DEDUPE_TTL_MS) tentadosVenda.delete(id);
    }
    for (const [id, p] of pendentesVenda) {
      if (agora - p.em > PENDENTE_VENDA_TTL_MS) pendentesVenda.delete(id);
    }
  }

  function idsIgnoradosVenda() {
    limparTentadosExpirados();
    const set = new Set();
    const adicionar = (id) => {
      set.add(id);
      if (typeof id === 'string' && id !== '') {
        const n = Number(id);
        if (Number.isFinite(n) && String(n) === id) set.add(n);
      }
    };
    for (const id of tentadosVenda.keys()) adicionar(id);
    for (const id of pendentesVenda.keys()) adicionar(id);
    for (const id of contabilizadosVenda) adicionar(id);
    for (const id of recusadosVenda) adicionar(id);
    return set;
  }

  function obterMercadoConfig() {
    if (typeof hook.mercadoConfig === 'function') {
      try { return hook.mercadoConfig() || {}; } catch { /* ignora */ }
    }
    return {};
  }

  function obterPokemonsConta() {
    if (typeof hook.pokemons === 'function') {
      try { return hook.pokemons() || []; } catch { /* ignora */ }
    }
    return [];
  }

  function obterMeusAnuncios() {
    if (typeof hook.meusAnuncios === 'function') {
      try { return hook.meusAnuncios() || []; } catch { /* ignora */ }
    }
    return [];
  }

  function obterEspeciesMap() {
    if (typeof hook.especies === 'function') {
      try { return hook.especies() || null; } catch { /* ignora */ }
    }
    return null;
  }

  function garantirEspeciesCarregadas() {
    if (typeof hook.garantirEspecies === 'function') {
      try { hook.garantirEspecies(); } catch { /* ignora */ }
    }
  }

  function montarContextoVenda({ incluirIgnorados = true } = {}) {
    const eu = hook.eu();
    const mkt = obterMercadoConfig();
    const prot = typeof hook.protecoesConta === 'function'
      ? hook.protecoesConta()
      : { activeId: typeof hook.activeId === 'function' ? hook.activeId() : null };
    const meus = obterMeusAnuncios();
    const anunciosPokemonAtivos = meus.filter((a) => a && (!a.estado || a.estado === 'aberto') && (!a.tipo || a.tipo === 'pokemon')).length;
    return {
      activeId: prot.activeId ?? null,
      colecaoIds: prot.colecaoIds,
      favoritosIds: prot.favoritosIds,
      vitrineIds: prot.vitrineIds,
      casaPostosIds: prot.casaPostosIds,
      pvpIds: prot.pvpIds,
      anunciadosIds: prot.anunciadosIds,
      ignorarPokemonIds: incluirIgnorados ? idsIgnoradosVenda() : new Set(),
      protegerTime: config.protegerTime,
      protegerPvp: config.protegerPvp,
      protegerFavoritos: config.protegerFavoritos,
      protegerShiny: config.protegerShiny,
      protegerLendario: config.protegerLendario,
      gold: eu.gold,
      goldFloor: config.goldFloor,
      taxaDiaria: mkt.recebido ? (Number(mkt.taxaDiaria) || 0) : 0,
      diasMin: mkt.diasMin ?? core.MIN_DIAS_ANUNCIO,
      diasMax: mkt.diasMax ?? core.MAX_DIAS_ANUNCIO,
      maxAnunciosPokemon: Number(mkt.maxAnunciosPokemon) || 0,
      anunciosAtivos: anunciosPokemonAtivos + pendentesVenda.size,
      precoMinGold: mkt.precoMinGold ?? core.PRECO_MIN_GOLD,
      precoMinOrb: mkt.precoMinOrb ?? core.PRECO_MIN_ORB,
      pokemonMinLevel: mkt.pokemonMin?.level ?? core.MERCADO_POKEMON_MIN_LEVEL,
      pokemonMinNota: mkt.pokemonMin?.nota ?? core.MERCADO_POKEMON_MIN_NOTA,
      especiesMap: obterEspeciesMap(),
    };
  }

  function contabilizarListagemConfirmada(pokemonId, descricao) {
    const idNorm = chaveAnuncio(pokemonId);
    let chave = idNorm != null && pendentesVenda.has(idNorm) ? idNorm : null;
    if (chave == null && pendentesVenda.size > 0) {
      const agora = Date.now();
      for (const [id, p] of pendentesVenda) {
        if (agora - p.em <= PENDENTE_VENDA_TTL_MS) { chave = id; break; }
      }
    }
    if (chave == null) return;
    if (contabilizadosVenda.has(chave)) return;
    const p = pendentesVenda.get(chave);
    pendentesVenda.delete(chave);
    contabilizadosVenda.add(chave);

    const regra = config.regrasVenda.find((r) => r.id === p.regraId);
    const rotulo = descricao || `${p.nome} Nv ${p.level}`;
    if (regra) {
      regra.listados += 1;
      if (regra.maxListagens > 0 && regra.listados >= regra.maxListagens) {
        regra.ativa = false;
        registrarLog('ok', `Anúncio confirmado (${rotulo}) · limite ${regra.listados}/${regra.maxListagens} atingido — regra pausada.`);
      } else {
        const lim = regra.maxListagens > 0 ? `${regra.listados}/${regra.maxListagens}` : `${regra.listados}`;
        registrarLog('ok', `Anúncio confirmado: ${rotulo} (${lim})`);
      }
      salvarConfig();
    } else {
      registrarLog('ok', `Anúncio confirmado: ${rotulo}`);
    }
  }

  function enviarListagem(cand) {
    if (!config.vendaAtiva) return false;
    const gates = gatesBloqueando();
    if (gates.length) {
      registrarLog('warn', `Listagem bloqueada (${gates.join(', ')} ativo).`);
      return false;
    }
    const idChave = chaveAnuncio(cand.pokemonId);
    if (idChave == null) return false;
    if (tentadosVenda.has(idChave) || pendentesVenda.has(idChave) || contabilizadosVenda.has(idChave)) {
      return false;
    }
    const ok = hook.enviar(cand.msg);
    if (!ok) {
      registrarLog('warn', `Socket indisponível ao anunciar ${cand.nome} (Nv ${cand.level}).`);
      return false;
    }
    const agora = Date.now();
    tentadosVenda.set(idChave, agora);
    pendentesVenda.set(idChave, {
      regraId: cand.regraId,
      pokemonId: cand.pokemonId,
      nome: cand.nome,
      level: cand.level,
      preco: cand.preco,
      moeda: cand.moeda,
      dias: cand.dias,
      em: agora,
    });
    ultimoEnvioListagem = agora;
    proximoVendaEm = agora + config.intervaloVendaMs;
    const moedaTxt = cand.moeda === 'orb' ? 'gemas' : 'ouro';
    const notaTxt = cand.nota != null ? ` · N ${cand.nota.toFixed(1).replace('.', ',')}` : '';
    registrarLog('sell', `Anúncio enviado: ${cand.nome} Nv ${cand.level}${notaTxt} por ${cand.preco.toLocaleString('pt-BR')} ${moedaTxt} (${cand.dias}d)`);
    return true;
  }

  function proximoPassoListagem() {
    if (!config.vendaAtiva || !hook.conectado()) return;
    if (gatesBloqueando().length) return;
    limparTentadosExpirados();

    const agora = Date.now();
    if (pausaLimiteVendaAte > agora) return;
    if (pendentesVenda.size > 0) return;
    if (ultimoEnvioListagem > 0 && agora - ultimoEnvioListagem < config.intervaloVendaMs) return;

    const ctx = montarContextoVenda({ incluirIgnorados: true });
    const ativas = config.regrasVenda.filter((r) => core.regraVendaDisponivel(r, ctx));
    if (!ativas.length) return;

    const pokemons = obterPokemonsConta();
    if (!pokemons.length) return;

    const { candidatos, bloqueados } = core.escolherPokemonsParaListar(pokemons, ativas, ctx);
    if (candidatos.length) {
      enviarListagem(candidatos[0]);
      return;
    }
    if (bloqueados.length && agora - ultimoLogBloqueioVenda > 15000) {
      const b = bloqueados[0];
      if (b.motivo === 'saldo_taxa') {
        ultimoLogBloqueioVenda = agora;
        registrarLog('warn', `Taxa diária bloqueou anúncio de ${b.nome} (${b.taxaGold.toLocaleString('pt-BR')} ouro > ${b.disponivel.toLocaleString('pt-BR')} livre).`);
      } else if (b.motivo === 'limite_anuncios') {
        ultimoLogBloqueioVenda = agora;
        pausaLimiteVendaAte = agora + PAUSA_LIMITE_VENDA_MS;
        registrarLog('warn', `Limite de anúncios simultâneos atingido (${b.maxAnuncios}). Aguardando vaga.`);
      }
    }
  }

  function idsIgnorados() {
    limparTentadosExpirados();
    const set = new Set();
    const adicionar = (id) => {
      set.add(id);
      if (typeof id === 'string' && id !== '') {
        const n = Number(id);
        if (Number.isFinite(n) && String(n) === id) set.add(n);
      }
    };
    for (const id of tentados.keys()) adicionar(id);
    for (const id of pendentes.keys()) adicionar(id);
    for (const id of contabilizados) adicionar(id);
    return set;
  }

  function gatesBloqueando() {
    return hook.gates();
  }

  function enviarCompra(item) {
    if (!config.ativo) return false;
    const gates = gatesBloqueando();
    if (gates.length) {
      registrarLog('warn', `Compra bloqueada (${gates.join(', ')} ativo).`);
      return false;
    }
    const idChave = chaveAnuncio(item.anuncioId);
    if (idChave == null) return false;
    if (tentados.has(idChave) || pendentes.has(idChave) || contabilizados.has(idChave)) {
      return false;
    }
    const ok = hook.enviar(item.msg);
    if (!ok) {
      registrarLog('warn', `Socket indisponível ao comprar ${item.nome} (#${item.anuncioId}).`);
      return false;
    }
    const agora = Date.now();
    tentados.set(idChave, agora);
    pendentes.set(idChave, {
      regraId: item.regraId,
      qtd: item.qtd,
      custo: item.custo,
      moeda: item.msg.moeda,
      nome: item.nome,
      em: agora,
    });
    const moedaTxt = item.msg.moeda === 'orb' ? 'gemas' : 'ouro';
    registrarLog('buy', `Compra enviada: ${item.qtd}× ${item.nome} por ${item.custo.toLocaleString('pt-BR')} ${moedaTxt} (#${item.anuncioId})`);
    return true;
  }

  function dispararRetencao(idChave, item, tentativa = 0) {
    if (filaRetencao.get(idChave) !== item) return false;
    _clearTimeout(item.timer);
    filaRetencao.delete(idChave);
    if (!config.ativo) return false;
    const regraAtual = config.regras.find((r) => r.id === item.regraId);
    if (!regraAtual || !core.regraDisponivel(regraAtual)) return false;
    const eu = hook.eu();
    const recheck = core.calcularCompra(item.anuncio, regraAtual, {
      meuId: eu.id,
      gold: eu.gold,
      orbs: eu.orbs,
      goldFloor: config.goldFloor,
      orbFloor: config.orbFloor,
      agoraServidor: hook.agoraServidor(),
      catalogo: hook.catalogo(),
    });
    if (!recheck.ok) {
      registrarLog('warn', `Retenção liberada mas pulada (${recheck.motivo}): ${item.nome}`);
      return false;
    }
    if (recheck.emRetencao) {
      if (tentativa >= MAX_RETENCAO_REAGENDAMENTOS) {
        registrarLog('warn', `Retenção expirada após reagendamentos: ${item.nome} (#${item.anuncioId})`);
        return false;
      }
      agendarRetencao({ ...recheck, anuncio: item.anuncio }, tentativa + 1);
      return false;
    }
    return enviarCompra(recheck);
  }

  function verificarRetencaoVencida() {
    if (!config.ativo || filaRetencao.size === 0) return 0;
    if (gatesBloqueando().length) return 0;
    const agoraSrv = hook.agoraServidor();
    let disparados = 0;
    for (const [idChave, item] of [...filaRetencao.entries()]) {
      if (agoraSrv >= item.compravelEm) {
        if (dispararRetencao(idChave, item, item.tentativa)) {
          disparados++;
        }
      }
    }
    return disparados;
  }

  function agendarRetencao(item, tentativa = 0) {
    const idChave = chaveAnuncio(item.anuncioId);
    if (idChave == null || filaRetencao.has(idChave)) return;
    if (filaRetencao.size >= 25) return;
    const espera = Math.min(Math.max(100, item.esperarMs), 10 * 60 * 1000);
    const entrada = {
      timer: null,
      compravelEm: item.compravelEm,
      regraId: item.regraId,
      anuncio: item.anuncio,
      anuncioId: item.anuncioId,
      qtd: item.qtd,
      custo: item.custo,
      nome: item.nome,
      tentativa,
    };
    entrada.timer = _setTimeout(() => dispararRetencao(idChave, entrada, tentativa), espera);
    filaRetencao.set(idChave, entrada);
    const seg = Math.ceil(espera / 1000);
    registrarLog('info', `Em retenção: ${item.nome} (#${item.anuncioId}) — compra agendada em ${seg}s`);
  }

  function processarLinhas(linhas, tipoImplicito = null, itemIdImplicito = null, moedaImplicita = null) {
    if (!config.ativo || !Array.isArray(linhas) || !linhas.length) return;
    const gates = gatesBloqueando();
    if (gates.length) return;

    const normalizadas = linhas.map((a) => {
      if (!a || typeof a !== 'object') return a;
      return {
        ...a,
        tipo: a.tipo ?? tipoImplicito ?? 'pokemon',
        itemId: a.itemId ?? itemIdImplicito ?? null,
        moeda: a.moeda ?? moedaImplicita ?? 'gold',
      };
    });

    const eu = hook.eu();
    const resultado = core.escolherCandidatos(normalizadas, config.regras, {
      meuId: eu.id,
      gold: eu.gold,
      orbs: eu.orbs,
      goldFloor: config.goldFloor,
      orbFloor: config.orbFloor,
      agoraServidor: hook.agoraServidor(),
      catalogo: hook.catalogo(),
      ignorarIds: idsIgnorados(),
    });

    for (const item of resultado.prontos) {
      enviarCompra(item);
    }
    for (const item of resultado.retidos) {
      agendarRetencao(item);
    }
    if (resultado.bloqueados.length) {
      const b = resultado.bloqueados[0];
      if (b.motivo === 'saldo_insuficiente') {
        const moedaTxt = b.regra.moeda === 'orb' ? 'gemas' : 'ouro';
        registrarLog('warn', `Trava de saldo segurou ${b.nome} (${b.custoMin.toLocaleString('pt-BR')} ${moedaTxt} > ${b.disponivel.toLocaleString('pt-BR')} livre)`);
      }
    }
  }

  function contabilizarCompraConfirmada(anuncioId, descricao) {
    const idNorm = chaveAnuncio(anuncioId);
    let chave = idNorm != null && pendentes.has(idNorm) ? idNorm : null;
    if (chave == null && pendentes.size > 0) {
      // Fallback: pega a compra pendente mais recente (< 15s) se o servidor não enviar e.id
      const agora = Date.now();
      for (const [id, p] of pendentes) {
        if (agora - p.em <= 15000) { chave = id; break; }
      }
    }
    if (chave == null) return;
    if (contabilizados.has(chave)) return;
    const p = pendentes.get(chave);
    pendentes.delete(chave);
    contabilizados.add(chave);

    const regra = config.regras.find((r) => r.id === p.regraId);
    if (regra) {
      regra.comprados += p.qtd;
      if (regra.maxCompras > 0 && regra.comprados >= regra.maxCompras) {
        regra.ativa = false;
        registrarLog('ok', `Compra confirmada (${descricao || p.nome}) · limite ${regra.comprados}/${regra.maxCompras} atingido — regra pausada.`);
      } else {
        const lim = regra.maxCompras > 0 ? `${regra.comprados}/${regra.maxCompras}` : `${regra.comprados}`;
        registrarLog('ok', `Compra confirmada: ${descricao || p.nome} (${lim})`);
      }
      salvarConfig();
    } else {
      registrarLog('ok', `Compra confirmada: ${descricao || p.nome}`);
    }
  }

  function proximoPassoVarredura() {
    if (!config.ativo || !hook.conectado()) return;
    if (gatesBloqueando().length) return;
    verificarRetencaoVencida();
    if (typeof hook.consultaMercadoEmAndamento === 'function' && hook.consultaMercadoEmAndamento()) return;

    const ativas = config.regras.filter(core.regraDisponivel);
    if (!ativas.length) return;

    const agora = Date.now();
    const restanteCooldown = typeof hook.cooldownMercadoRestanteMs === 'function'
      ? hook.cooldownMercadoRestanteMs(agora, core.MIN_INTERVALO_MS)
      : 0;
    if (restanteCooldown > 0) {
      proximoScanEm = Math.max(proximoScanEm, agora + restanteCooldown);
      return;
    }
    if (agora - ultimoEnvioConsulta < config.intervaloMs) return;

    const temRegraItem = ativas.some((r) => r.tipo === 'item');
    if (temRegraItem && (!hook.resumoItens() || agora - ultimoResumoItens > 30000)) {
      if (hook.enviar(core.construirPedidoResumoItens())) {
        if (typeof hook.registrarConsultaMercado === 'function') hook.registrarConsultaMercado(agora);
        ultimoEnvioConsulta = agora;
        ultimoResumoItens = agora;
        proximoScanEm = agora + config.intervaloMs;
        notificar();
      }
      return;
    }

    const regra = ativas[cursor % ativas.length];
    cursor = (cursor + 1) % ativas.length;

    let msg = null;
    if (regra.tipo === 'pokemon') {
      msg = core.construirPedidoListarPokemon(regra);
    } else {
      const ids = core.resolverItensDaRegra(regra, hook.catalogo(), hook.resumoItens());
      if (ids.length) {
        const subIdx = itemSubCursor.get(regra.id) ?? 0;
        const itemId = ids[subIdx % ids.length];
        itemSubCursor.set(regra.id, (subIdx + 1) % ids.length);
        msg = core.construirPedidoListarItem(itemId, regra.moeda);
      } else if (agora - ultimoResumoItens > config.intervaloMs) {
        msg = core.construirPedidoResumoItens();
        ultimoResumoItens = agora;
      }
    }

    if (msg && hook.enviar(msg)) {
      if (typeof hook.registrarConsultaMercado === 'function') hook.registrarConsultaMercado(agora);
      ultimoEnvioConsulta = agora;
      proximoScanEm = agora + config.intervaloMs;
      notificar();
    }
  }

  function pararWorkerReserva() {
    if (workerLoop) {
      try { workerLoop.terminate(); } catch { /* ignora */ }
      workerLoop = null;
    }
    if (workerUrl) {
      try { URL.revokeObjectURL(workerUrl); } catch { /* ignora */ }
      workerUrl = null;
    }
  }

  function garantirWorkerReserva() {
    if (!algumAtivo() || workerLoop || workerFalhou) return;
    if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function') return;
    try {
      const blob = new Blob(['setInterval(function(){postMessage(1);},1000);'], { type: 'application/javascript' });
      workerUrl = URL.createObjectURL(blob);
      workerLoop = new Worker(workerUrl);
      workerLoop.onmessage = () => {
        if (!algumAtivo()) { pararWorkerReserva(); return; }
        modoTick = 'worker';
        if (config.ativo) {
          verificarRetencaoVencida();
          proximoPassoVarredura();
        }
        if (config.vendaAtiva) {
          proximoPassoListagem();
        }
      };
      workerLoop.onerror = () => {
        workerFalhou = true;
        pararWorkerReserva();
      };
    } catch {
      workerFalhou = true;
      pararWorkerReserva();
    }
  }

  function aoTickTimer() {
    ultimoTickTimer = Date.now();
    modoTick = 'timer';
    if (workerLoop) pararWorkerReserva();
    if (config.ativo) proximoPassoVarredura();
    if (config.vendaAtiva) proximoPassoListagem();
  }

  function aoTickWs() {
    if (!algumAtivo()) return;
    const agora = Date.now();
    if (ultimoTickTimer > 0 && agora - ultimoTickTimer > TIMER_STALL_MS) {
      modoTick = 'ws';
      garantirWorkerReserva();
    } else if (modoTick === 'parado') {
      modoTick = 'ws';
    }
    if (config.ativo) proximoPassoVarredura();
    if (config.vendaAtiva) proximoPassoListagem();
  }

  function iniciarLoop() {
    if (!algumAtivo()) return;
    if (!timerLoop) {
      ultimoTickTimer = Date.now();
      modoTick = 'timer';
      timerLoop = _setInterval(aoTickTimer, 1000);
    }
    if (!offTickWs && typeof hook.on === 'function') {
      offTickWs = hook.on('tick', aoTickWs);
    }
  }

  function pararLoop() {
    if (timerLoop) {
      _clearInterval(timerLoop);
      timerLoop = null;
    }
    if (offTickWs) {
      offTickWs();
      offTickWs = null;
    }
    pararWorkerReserva();
    ultimoTickTimer = 0;
    modoTick = 'parado';
    proximoScanEm = 0;
    proximoVendaEm = 0;
  }

  function sincronizarLoop() {
    if (config.vendaAtiva) garantirEspeciesCarregadas();
    if (algumAtivo()) iniciarLoop();
    else pararLoop();
  }

  hook.on('welcome', ({ eu }) => {
    carregarConfig(eu.id);
    if (config.ativo && config.vendaAtiva) {
      registrarLog('info', 'Conectado ao servidor. Auto-Compra e Auto-Listagem ativas.');
    } else if (config.ativo) {
      registrarLog('info', 'Conectado ao servidor. Varredura RMT ativa.');
    } else if (config.vendaAtiva) {
      registrarLog('info', 'Conectado ao servidor. Auto-Listagem RMT ativa.');
    }
  });

  hook.on('estado', (eu) => {
    if (eu.id != null && contaChave === STORAGE_PREFIX + 'default') {
      carregarConfig(eu.id);
    } else {
      if (config.ativo && filaRetencao.size > 0) verificarRetencaoVencida();
      if (config.vendaAtiva) proximoPassoListagem();
      notificar();
    }
  });

  hook.on('market', (m) => {
    if (m.aba === 'vitrine' && Array.isArray(m.linhas)) {
      processarLinhas(m.linhas);
    } else if (m.aba === 'item' && Array.isArray(m.linhas)) {
      processarLinhas(m.linhas, 'item', m.itemId, m.moeda);
    } else if (m.aba === 'criado') {
      contabilizarListagemConfirmada(m.pokemonId ?? m.id, m.descricao);
    } else if (m.aba === 'meus') {
      const mkt = obterMercadoConfig();
      const abertos = Array.isArray(m.linhas)
        ? m.linhas.filter((a) => a && (!a.estado || a.estado === 'aberto') && (!a.tipo || a.tipo === 'pokemon')).length
        : 0;
      if (!mkt.maxAnunciosPokemon || abertos < mkt.maxAnunciosPokemon) {
        pausaLimiteVendaAte = 0;
      }
      notificar();
    }
  });

  hook.on('evento', (e) => {
    if (e.k === 'marketComprado') {
      if (hook.gates().includes('2fa')) hook.limparGate('2fa');
      contabilizarCompraConfirmada(e.id, e.descricao);
    } else if (e.k === 'marketCriado') {
      if (hook.gates().includes('2fa')) hook.limparGate('2fa');
      contabilizarListagemConfirmada(e.pokemonId ?? e.id, e.descricao);
    } else if (e.k === 'marketLimitePokemon') {
      for (const id of [...pendentesVenda.keys()]) {
        pendentesVenda.delete(id);
        tentadosVenda.delete(id);
      }
      pausaLimiteVendaAte = Date.now() + PAUSA_LIMITE_VENDA_MS;
      const maxTxt = e.max != null ? ` (${e.max})` : '';
      registrarLog('warn', `Limite de anúncios simultâneos atingido${maxTxt}. Aguardando venda ou vaga.`);
    } else if (
      e.k === 'marketVendido'
      || e.k === 'marketCancelado'
      || e.k === 'marketExpirou'
      || e.k === 'marketDevolvido'
    ) {
      pausaLimiteVendaAte = 0;
      if (e.k === 'marketVendido') {
        const moedaTxt = e.moeda === 'orb' ? 'gemas' : 'ouro';
        const valorTxt = e.valor != null ? ` por ${Number(e.valor).toLocaleString('pt-BR')} ${moedaTxt}` : '';
        registrarLog('ok', `Venda concluída no mercado${valorTxt}.`);
      }
    } else if (e.k === 'mktSorteio') {
      const tipo = e.fase || e.status || e.resultado || '';
      if (tipo === 'perdeu' || e.venceu === false) {
        const idChave = chaveAnuncio(e.id);
        if (idChave != null) pendentes.delete(idChave);
        registrarLog('info', `Sorteio perdido (#${e.id ?? '?'}) — sem custo.`);
      } else if (tipo === 'entrou') {
        registrarLog('info', `Entrou no sorteio justo de 3s (#${e.id ?? '?'}).`);
      }
    } else if (e.k === 'tfaPedir' || e.k === 'kycPedir') {
      registrarLog('warn', `Automação pausada aguardando verificação (${e.k}).`);
    }
  });

  hook.on('gate', (gates) => {
    if (gates.length) {
      limparFilaRetencao();
      registrarLog('warn', `Pausa automática de segurança: ${gates.join(', ')}.`);
    } else {
      registrarLog('info', 'Verificação concluída. Retomando monitoramento.');
    }
  });

  hook.on('erro', (m) => {
    const chave = String(m.chave || m.msg || '');
    const low = chave.toLowerCase();
    const temCompra = pendentes.size > 0;
    const temVenda = pendentesVenda.size > 0;
    const pareceVenda = /anunc|cria|limite|taxa|diaria|nota|starter|skin|xpshare|gema|shiny/.test(low);
    const pareceCompra = /compra|sorteio|retenc/.test(low);

    if (temVenda && (!temCompra || (pareceVenda && !pareceCompra))) {
      const primeiro = pendentesVenda.keys().next().value;
      pendentesVenda.delete(primeiro);
      if (/nota|nivel|starter|skin|xpshare|elegiv|anunciav|gema|shiny/.test(low)) {
        recusadosVenda.add(primeiro);
      }
      registrarLog('warn', `Servidor recusou anúncio: ${chave}`);
      return;
    }
    if (low.includes('market') || low.includes('compra') || temCompra) {
      if (temCompra) {
        const primeiro = pendentes.keys().next().value;
        pendentes.delete(primeiro);
      }
      registrarLog('warn', `Servidor recusou: ${chave}`);
    }
  });

  hook.on('socket', () => notificar());

  function setAtivo(v) {
    config.ativo = !!v;
    if (!config.ativo) {
      limparFilaRetencao();
      sincronizarLoop();
      registrarLog('info', 'Auto-Compra RMT PAUSADA.');
    } else {
      ultimoEnvioConsulta = 0;
      sincronizarLoop();
      registrarLog('info', 'Auto-Compra RMT LIGADA.');
      proximoPassoVarredura();
    }
    salvarConfig();
  }

  function setVendaAtiva(v) {
    config.vendaAtiva = !!v;
    if (!config.vendaAtiva) {
      pendentesVenda.clear();
      pausaLimiteVendaAte = 0;
      sincronizarLoop();
      registrarLog('info', 'Auto-Listagem RMT PAUSADA.');
    } else {
      ultimoEnvioListagem = 0;
      pausaLimiteVendaAte = 0;
      recusadosVenda.clear();
      garantirEspeciesCarregadas();
      sincronizarLoop();
      registrarLog('info', 'Auto-Listagem RMT LIGADA.');
      proximoPassoListagem();
    }
    salvarConfig();
  }

  function atualizarProtecoes({ goldFloor, orbFloor, intervaloMs }) {
    if (goldFloor !== undefined) config.goldFloor = core.inteiroNaoNegativo(goldFloor, 0);
    if (orbFloor !== undefined) config.orbFloor = core.inteiroNaoNegativo(orbFloor, 0);
    if (intervaloMs !== undefined) {
      config.intervaloMs = Math.max(core.MIN_INTERVALO_MS, core.inteiroNaoNegativo(intervaloMs, core.DEFAULT_INTERVALO_MS));
    }
    salvarConfig();
  }

  function atualizarProtecoesVenda({
    intervaloVendaMs,
    protegerTime,
    protegerPvp,
    protegerFavoritos,
    protegerShiny,
    protegerLendario,
  } = {}) {
    if (intervaloVendaMs !== undefined) {
      config.intervaloVendaMs = Math.max(
        core.MIN_INTERVALO_VENDA_MS,
        core.inteiroNaoNegativo(intervaloVendaMs, core.DEFAULT_INTERVALO_VENDA_MS),
      );
    }
    if (protegerTime !== undefined) config.protegerTime = !!protegerTime;
    if (protegerPvp !== undefined) config.protegerPvp = !!protegerPvp;
    if (protegerFavoritos !== undefined) config.protegerFavoritos = !!protegerFavoritos;
    if (protegerShiny !== undefined) config.protegerShiny = !!protegerShiny;
    if (protegerLendario !== undefined) config.protegerLendario = !!protegerLendario;
    salvarConfig();
  }

  function validarRegraVenda(r) {
    const mkt = obterMercadoConfig();
    const minPreco = core.precoMinimoVenda(r.moeda, {
      precoMinGold: mkt.precoMinGold,
      precoMinOrb: mkt.precoMinOrb,
    });
    if (!(r.preco >= minPreco)) {
      return `Informe um preço de pelo menos ${minPreco} ${r.moeda === 'orb' ? 'gemas' : 'ouro'}.`;
    }
    if (r.soShiny && r.moeda !== 'orb') {
      return 'Pokémon Shiny só pode ser anunciado em Gemas (orb) no PokéIdle.';
    }
    if (r.nivelMax > 0 && r.nivelMin > 0 && r.nivelMax < r.nivelMin) {
      return 'Nível máximo não pode ser menor que o nível mínimo.';
    }
    if (r.potenciaMax > 0 && r.potenciaMin > 0 && r.potenciaMax < r.potenciaMin) {
      return 'Potência máxima não pode ser menor que a potência mínima.';
    }
    return null;
  }

  function adicionarRegraVenda(raw) {
    const r = core.normalizarRegraVenda(raw);
    const erro = validarRegraVenda(r);
    if (erro) throw new Error(erro);
    config.regrasVenda.push(r);
    salvarConfig();
    registrarLog('info', `Regra de listagem salva: ${core.resumoRegraVenda(r)}`);
    if (config.vendaAtiva) proximoPassoListagem();
    return r;
  }

  function alternarRegraVenda(id) {
    const r = config.regrasVenda.find((x) => x.id === id);
    if (!r) return;
    r.ativa = !r.ativa;
    salvarConfig();
  }

  function resetarContadorRegraVenda(id) {
    const r = config.regrasVenda.find((x) => x.id === id);
    if (!r) return;
    r.listados = 0;
    r.ativa = true;
    salvarConfig();
  }

  function removerRegraVenda(id) {
    config.regrasVenda = config.regrasVenda.filter((x) => x.id !== id);
    salvarConfig();
  }

  function previewRegraVenda(raw) {
    garantirEspeciesCarregadas();
    const rBruta = core.normalizarRegraVenda(raw);
    const mkt = obterMercadoConfig();
    const minPreco = core.precoMinimoVenda(rBruta.moeda, {
      precoMinGold: mkt.precoMinGold,
      precoMinOrb: mkt.precoMinOrb,
    });
    const rParaValidar = {
      ...rBruta,
      ativa: true,
      listados: 0,
      maxListagens: 0,
      preco: rBruta.preco >= minPreco ? rBruta.preco : minPreco,
    };
    const motivoInvalido = validarRegraVenda(rParaValidar);
    if (motivoInvalido) {
      return { total: 0, exemplos: [], bloqueados: 0, motivoInvalido };
    }
    const ctx = montarContextoVenda({ incluirIgnorados: false });
    // Para prévia do filtro, não limitar pelo saldo de taxa/limite de anúncios para mostrar quantos casam na box
    const { candidatos, bloqueados } = core.escolherPokemonsParaListar(obterPokemonsConta(), [rParaValidar], {
      ...ctx,
      taxaDiaria: 0,
      maxAnunciosPokemon: 0,
    });
    return {
      total: candidatos.length,
      exemplos: candidatos.slice(0, 4).map((c) => `${c.nome} Nv ${c.level}${c.nota != null ? ` (N ${c.nota.toFixed(1).replace('.', ',')})` : ''}`),
      bloqueados: bloqueados.length,
      motivoInvalido: null,
    };
  }

  function adicionarRegra(raw) {
    const r = core.normalizarRegra(raw);
    if (!(r.precoMax > 0)) throw new Error('Informe um preço máximo maior que zero.');
    if (r.tipo === 'item' && !(r.itemId > 0) && !r.itemNome && !r.busca) {
      throw new Error('Escolha um item ou informe o nome do item.');
    }
    config.regras.push(r);
    salvarConfig();
    registrarLog('info', `Regra salva: ${core.resumoRegra(r)}`);
    return r;
  }

  function alternarRegra(id) {
    const r = config.regras.find((x) => x.id === id);
    if (!r) return;
    r.ativa = !r.ativa;
    salvarConfig();
  }

  function resetarContadorRegra(id) {
    const r = config.regras.find((x) => x.id === id);
    if (!r) return;
    r.comprados = 0;
    r.ativa = true;
    salvarConfig();
  }

  function removerRegra(id) {
    config.regras = config.regras.filter((x) => x.id !== id);
    for (const [anuncioId, item] of filaRetencao) {
      if (item.regraId === id) {
        _clearTimeout(item.timer);
        filaRetencao.delete(anuncioId);
      }
    }
    salvarConfig();
  }

  function limparLogs() {
    logs = [];
    notificar();
  }

  function estado() {
    const mkt = obterMercadoConfig();
    const prot = typeof hook.protecoesConta === 'function' ? hook.protecoesConta() : null;
    return {
      config: {
        ...config,
        regras: config.regras.map((r) => ({ ...r })),
        regrasVenda: config.regrasVenda.map((r) => ({ ...r })),
      },
      eu: hook.eu(),
      conectado: hook.conectado(),
      catalogo: hook.catalogo(),
      gates: hook.gates(),
      pokemonsTotal: obterPokemonsConta().length,
      colecaoTotal: prot?.colecaoIds instanceof Set ? prot.colecaoIds.size : 0,
      meusAnunciosTotal: obterMeusAnuncios().filter((a) => a && (!a.estado || a.estado === 'aberto') && (!a.tipo || a.tipo === 'pokemon')).length,
      mercadoConfig: mkt,
      filaRetencao: [...filaRetencao.entries()].map(([id, item]) => ({
        id: item.anuncio?.id ?? id,
        nome: item.nome,
        qtd: item.qtd,
        custo: item.custo,
        faltaSeg: Math.max(0, Math.ceil((item.compravelEm - hook.agoraServidor()) / 1000)),
      })),
      proximoScanSeg: Math.max(0, Math.ceil((proximoScanEm - Date.now()) / 1000)),
      proximoVendaSeg: Math.max(0, Math.ceil((proximoVendaEm - Date.now()) / 1000)),
      pausaLimiteVendaSeg: Math.max(0, Math.ceil((pausaLimiteVendaAte - Date.now()) / 1000)),
      modoUltra: modoUltraAtivo(),
      modoTick,
      logs: [...logs],
    };
  }

  carregarConfig(hook.eu().id);

  ns.engine = {
    estado,
    assinar: (fn) => { assinantes.add(fn); fn(estado()); return () => assinantes.delete(fn); },
    setAtivo,
    setVendaAtiva,
    atualizarProtecoes,
    atualizarProtecoesVenda,
    adicionarRegra,
    alternarRegra,
    resetarContadorRegra,
    removerRegra,
    adicionarRegraVenda,
    alternarRegraVenda,
    resetarContadorRegraVenda,
    removerRegraVenda,
    previewRegraVenda,
    limparLogs,
    limparGate: (g) => hook.limparGate(g),
  };
})();
