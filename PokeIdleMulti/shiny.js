(() => {
  'use strict';

  const STORAGE_PREFIX = 'pokeidle_deck_shiny_v1:';
  const MAX_HISTORICO = 50;
  const JANELA_SUPRESSAO_MERCADO_MS = 8000;
  const DEFAULT_TAXA_SHINY = 1000;
  const MIN_TAXA_SHINY = 2;
  const MAX_TAXA_SHINY = 1000000;
  const RE_EVENTO_CAPTURA = /^(captura|capturado|catch|pegou|poke_?captur|wild_?catch)/i;

  function arredondar(n, casas = 1) {
    if (!Number.isFinite(n)) return 0;
    const f = 10 ** casas;
    return Math.round(n * f) / f;
  }

  function clampTaxaBase(valor, fallback = DEFAULT_TAXA_SHINY) {
    if (valor == null || valor === '') return fallback;
    const n = Number(valor);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(MAX_TAXA_SHINY, Math.max(MIN_TAXA_SHINY, Math.round(n)));
  }

  function limparConta(conta) {
    const s = String(conta ?? '').trim();
    return s || 'default';
  }

  function criarEstadoInicial(conta = 'default', agora = Date.now()) {
    const ts = Number.isFinite(Number(agora)) ? Number(agora) : Date.now();
    return {
      versao: 1,
      conta: limparConta(conta),
      capturasDesdeShiny: 0,
      inicioSecaEm: ts,
      totalCapturados: 0,
      totalShinies: 0,
      maiorSeca: 0,
      menorSeca: null,
      taxaBaseShiny: DEFAULT_TAXA_SHINY,
      alvoShiny: '',
      ritmoManual: 0,
      diasCaptura: [],
      ultimoMapa: '',
      porEspecieAtual: {},
      historicoShinies: []
    };
  }

  function normalizarEstado(raw, conta = 'default') {
    const base = criarEstadoInicial(conta);
    if (!raw || typeof raw !== 'object') return base;
    const nonNeg = (v, fb = 0) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fb;
    };
    const porEsp = {};
    if (raw.porEspecieAtual && typeof raw.porEspecieAtual === 'object' && !Array.isArray(raw.porEspecieAtual)) {
      for (const [k, v] of Object.entries(raw.porEspecieAtual)) {
        const qtd = nonNeg(v, 0);
        if (k && qtd > 0) porEsp[String(k)] = qtd;
      }
    }
    const hist = [];
    if (Array.isArray(raw.historicoShinies)) {
      for (const item of raw.historicoShinies.slice(0, MAX_HISTORICO)) {
        if (!item || typeof item !== 'object') continue;
        hist.push({
          id: item.id != null ? String(item.id) : '',
          speciesId: item.speciesId != null ? String(item.speciesId) : '',
          nome: String(item.nome || item.speciesId || 'Desconhecido'),
          nivel: nonNeg(item.nivel, 0),
          mapa: String(item.mapa || ''),
          capturasAteShiny: nonNeg(item.capturasAteShiny, 1),
          duracaoSeg: nonNeg(item.duracaoSeg, 0),
          em: Number.isFinite(Number(item.em)) ? Number(item.em) : Date.now()
        });
      }
    }
    const menor = raw.menorSeca == null ? null : nonNeg(raw.menorSeca, null);
    return {
      versao: 1,
      conta: limparConta(raw.conta || conta),
      capturasDesdeShiny: nonNeg(raw.capturasDesdeShiny, 0),
      inicioSecaEm: Number.isFinite(Number(raw.inicioSecaEm)) ? Number(raw.inicioSecaEm) : base.inicioSecaEm,
      totalCapturados: nonNeg(raw.totalCapturados, 0),
      totalShinies: nonNeg(raw.totalShinies, 0),
      maiorSeca: nonNeg(raw.maiorSeca, 0),
      menorSeca: menor,
      taxaBaseShiny: clampTaxaBase(raw.taxaBaseShiny, DEFAULT_TAXA_SHINY),
      alvoShiny: String(raw.alvoShiny || '').trim().slice(0, 64),
      ritmoManual: ritmoValido(raw.ritmoManual),
      diasCaptura: Array.isArray(raw.diasCaptura) ? raw.diasCaptura.filter(d =>
        Number.isFinite(d?.inicio) && d.contagens && typeof d.contagens === 'object'
      ).slice(-7) : [],
      ultimoMapa: typeof raw.ultimoMapa === 'string' ? raw.ultimoMapa : '',
      porEspecieAtual: porEsp,
      historicoShinies: hist
    };
  }

  function normalizarCaptura(captura, fallback = {}) {
    const c = captura && typeof captura === 'object' ? captura : {};
    const fb = fallback && typeof fallback === 'object' ? fallback : {};
    const rawId = c.id ?? c.pokemonId ?? c.pokeId ?? null;
    const speciesId = String(c.speciesId ?? c.especieId ?? c.especie ?? c.species ?? '').trim();
    const nomeBruto = c.nome ?? c.name ?? c.speciesName ?? c.especieNome ?? speciesId ?? 'Desconhecido';
    const nome = String(nomeBruto || 'Desconhecido').trim() || 'Desconhecido';
    const nivelNum = Number(c.nivel ?? c.level ?? 0);
    const nivel = Number.isFinite(nivelNum) && nivelNum >= 0 ? Math.floor(nivelNum) : 0;
    const shiny = Boolean(c.shiny ?? c.isShiny ?? c.ehShiny);
    const mapa = String(c.mapa ?? c.map ?? fb.mapa ?? '').trim();
    const emRaw = c.em ?? c.ts ?? c.timestamp ?? fb.em;
    const em = Number.isFinite(Number(emRaw)) ? Number(emRaw) : Date.now();
    return {
      id: rawId != null ? String(rawId) : '',
      speciesId,
      nome,
      nivel,
      shiny,
      mapa,
      em
    };
  }

  const DIA_MS = 86400000;
  const chaveAlvo = nome => String(nome || '').trim().toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/^shiny\s+/i, '');
  const ritmoValido = n => Number.isFinite(+n) && +n >= 0.01 && +n <= 1000000 ? +n : 0;

  // Blocos de 24h desde a primeira captura. O tempo offline entra no ritmo diário.
  function registrarDia(st, cap) {
    const dias = st.diasCaptura || (st.diasCaptura = []);
    let dia = dias[dias.length - 1];
    if (!dia || cap.em >= dia.inicio + DIA_MS) {
      const inicio = dia && cap.em - dia.inicio < 7 * DIA_MS
        ? dia.inicio + Math.floor((cap.em - dia.inicio) / DIA_MS) * DIA_MS : cap.em;
      while (dias.length && dias[0].inicio <= inicio - 7 * DIA_MS) dias.shift();
      dia = { inicio, contagens: {} };
      dias.push(dia);
    }
    // O mesmo Pokémon pode chegar com nome de exibição e ID diferentes.
    for (const chave of new Set([chaveAlvo(cap.nome), chaveAlvo(cap.speciesId)])) {
      if (chave) dia.contagens['#' + chave] = (dia.contagens['#' + chave] || 0) + 1;
    }
  }

  function estimarDiasShiny(st, agora = Date.now()) {
    const alvo = chaveAlvo(st.alvoShiny);
    if (!alvo) return null;
    const dias = (st.diasCaptura || []).filter(d => agora >= d.inicio && agora - d.inicio < 7 * DIA_MS);
    const horas = dias.length ? (agora - dias[0].inicio) / 3600000 : 0;
    const qtd = dias.reduce((total, d) => total + (Number(d.contagens['#' + alvo]) || 0), 0);
    const manual = ritmoValido(st.ritmoManual);
    const ritmo = manual || (qtd >= 3 && horas >= 1 ? qtd * 24 / horas : 0);
    const taxa = clampTaxaBase(st.taxaBaseShiny);
    // Tentativas independentes a partir de agora, sem descontar a seca anterior.
    const prazo = p => ritmo ? Math.ceil(Math.log1p(-p) / Math.log1p(-1 / taxa)) / ritmo : null;
    return { qtd, horas, ritmo, taxa, manual: !!manual, mediaDias: ritmo ? taxa / ritmo : null,
      dias50: prazo(0.5), dias90: prazo(0.9) };
  }

  function processarCaptura(estado, captura) {
    if (!estado || typeof estado !== 'object') {
      throw new TypeError('estado inválido');
    }
    if (!estado.porEspecieAtual || typeof estado.porEspecieAtual !== 'object') {
      estado.porEspecieAtual = {};
    }
    if (!Array.isArray(estado.historicoShinies)) {
      estado.historicoShinies = [];
    }

    const cap = normalizarCaptura(captura, { mapa: estado.ultimoMapa });
    registrarDia(estado, cap);
    if (cap.mapa) estado.ultimoMapa = cap.mapa;

    estado.totalCapturados = (Number(estado.totalCapturados) || 0) + 1;
    estado.capturasDesdeShiny = (Number(estado.capturasDesdeShiny) || 0) + 1;

    const chaveEspecie = cap.nome || cap.speciesId || 'Desconhecido';
    estado.porEspecieAtual[chaveEspecie] = (Number(estado.porEspecieAtual[chaveEspecie]) || 0) + 1;

    if (cap.shiny) {
      const capturasAteShiny = estado.capturasDesdeShiny;
      const inicio = Number.isFinite(Number(estado.inicioSecaEm)) ? Number(estado.inicioSecaEm) : cap.em;
      const duracaoSeg = Math.max(0, Math.round((cap.em - inicio) / 1000));
      const registro = {
        id: cap.id,
        speciesId: cap.speciesId,
        nome: cap.nome,
        nivel: cap.nivel,
        mapa: cap.mapa,
        capturasAteShiny,
        duracaoSeg,
        em: cap.em
      };
      estado.historicoShinies.unshift(registro);
      if (estado.historicoShinies.length > MAX_HISTORICO) {
        estado.historicoShinies.length = MAX_HISTORICO;
      }
      estado.totalShinies = (Number(estado.totalShinies) || 0) + 1;
      estado.maiorSeca = Math.max(Number(estado.maiorSeca) || 0, capturasAteShiny);
      estado.menorSeca = estado.menorSeca == null
        ? capturasAteShiny
        : Math.min(Number(estado.menorSeca), capturasAteShiny);
      estado.capturasDesdeShiny = 0;
      estado.porEspecieAtual = {};
      estado.inicioSecaEm = cap.em;
      return { ehShiny: true, registro };
    }

    return { ehShiny: false, registro: cap };
  }

  function criarEstadoControle(conta = 'default') {
    return {
      conta: limparConta(conta),
      inicializado: false,
      idsConhecidos: new Set(),
      jaContados: new Set(),
      ignorarIds: new Set(),
      supressaoMercadoAte: 0,
      supressaoMercadoRestante: 0,
      mapaAtual: ''
    };
  }

  function garantirControle(ctrl, contaFallback = 'default') {
    if (!ctrl || typeof ctrl !== 'object') return criarEstadoControle(contaFallback);
    if (typeof ctrl.conta !== 'string' || !ctrl.conta) ctrl.conta = limparConta(contaFallback);
    if (typeof ctrl.inicializado !== 'boolean') ctrl.inicializado = false;
    if (!(ctrl.idsConhecidos instanceof Set)) ctrl.idsConhecidos = new Set(ctrl.idsConhecidos || []);
    if (!(ctrl.jaContados instanceof Set)) ctrl.jaContados = new Set(ctrl.jaContados || []);
    if (!(ctrl.ignorarIds instanceof Set)) ctrl.ignorarIds = new Set(ctrl.ignorarIds || []);
    if (!Number.isFinite(Number(ctrl.supressaoMercadoAte))) ctrl.supressaoMercadoAte = 0;
    if (!Number.isFinite(Number(ctrl.supressaoMercadoRestante))) ctrl.supressaoMercadoRestante = 0;
    if (typeof ctrl.mapaAtual !== 'string') ctrl.mapaAtual = '';
    return ctrl;
  }

  function resetarControleConta(ctrl, novaConta) {
    const c = garantirControle(ctrl, novaConta);
    c.conta = limparConta(novaConta);
    c.inicializado = false;
    c.idsConhecidos.clear();
    c.jaContados.clear();
    c.ignorarIds.clear();
    c.supressaoMercadoAte = 0;
    c.supressaoMercadoRestante = 0;
    return c;
  }

  function registrarCompraMercado(estadoControle, eventoMercado = {}, opcoes = {}) {
    const ctrl = garantirControle(estadoControle);
    const ev = eventoMercado && typeof eventoMercado === 'object' ? eventoMercado : {};
    const agora = Number.isFinite(Number(opcoes.agora)) ? Number(opcoes.agora) : Date.now();
    const janelaMs = Number(opcoes.janelaMs) > 0 ? Number(opcoes.janelaMs) : JANELA_SUPRESSAO_MERCADO_MS;

    const ehItem = String(ev.tipo || ev.kind || '').toLowerCase() === 'item' ||
      (ev.itemId != null && ev.pokemonId == null && ev.pokeId == null && !ev.pokemon && !ev.speciesId);
    if (ehItem) return { ignorado: false, motivo: 'item' };

    const pid = ev.pokemonId ?? ev.pokeId ?? ev.pokemon?.id ?? ev.p?.id ?? null;
    if (pid != null) {
      ctrl.ignorarIds.add(String(pid));
      return {
        ignorado: true,
        modo: 'id',
        pokemonId: String(pid),
        ate: ctrl.supressaoMercadoAte,
        restante: ctrl.supressaoMercadoRestante
      };
    }
    ctrl.supressaoMercadoAte = Math.max(ctrl.supressaoMercadoAte || 0, agora + janelaMs);
    ctrl.supressaoMercadoRestante = (ctrl.supressaoMercadoRestante || 0) + 1;
    return {
      ignorado: true,
      modo: 'janela',
      pokemonId: '',
      ate: ctrl.supressaoMercadoAte,
      restante: ctrl.supressaoMercadoRestante
    };
  }

  function detectarCapturasPorColecao(estadoControle, pokemons, opcoes = {}) {
    const ctrl = garantirControle(estadoControle, opcoes?.conta);
    const opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    const agora = Number.isFinite(Number(opts.agora)) ? Number(opts.agora) : Date.now();

    if (opts.conta != null) {
      const novaConta = limparConta(opts.conta);
      if (novaConta !== ctrl.conta) {
        resetarControleConta(ctrl, novaConta);
      }
    }

    if (typeof opts.mapa === 'string' && opts.mapa.trim()) {
      ctrl.mapaAtual = opts.mapa.trim();
    }

    if (!Array.isArray(pokemons)) {
      return { inicializado: ctrl.inicializado, seed: false, novasCapturas: [], ignorados: [] };
    }

    if (!ctrl.inicializado) {
      if (!pokemons.length) {
        return { inicializado: false, seed: false, novasCapturas: [], ignorados: [] };
      }
      for (const p of pokemons) {
        if (!p || p.id == null) continue;
        ctrl.idsConhecidos.add(String(p.id));
      }
      ctrl.inicializado = true;
      return { inicializado: true, seed: true, novasCapturas: [], ignorados: [] };
    }

    if (ctrl.supressaoMercadoAte > 0 && agora > ctrl.supressaoMercadoAte) {
      ctrl.supressaoMercadoAte = 0;
      ctrl.supressaoMercadoRestante = 0;
    }

    let ignorarOpt = null;
    if (opts.ignorarIds) {
      ignorarOpt = new Set();
      for (const id of opts.ignorarIds) ignorarOpt.add(String(id));
    }

    const novasCapturas = [];
    const ignorados = [];

    for (const p of pokemons) {
      if (!p || p.id == null) continue;
      const id = String(p.id);
      if (ctrl.idsConhecidos.has(id)) continue;

      ctrl.idsConhecidos.add(id);

      if (ctrl.jaContados.has(id)) {
        ignorados.push({ id, motivo: 'duplicado' });
        continue;
      }

      const origem = String(p.origem ?? p.origin ?? p.fonte ?? p.source ?? '').toLowerCase();
      const marcadoMercado = origem === 'market' || origem === 'mercado' || p.compradoMercado === true;
      const ignoradoExplicito = ctrl.ignorarIds.has(id) || (ignorarOpt ? ignorarOpt.has(id) : false);
      const janelaMercadoAtiva = ctrl.supressaoMercadoRestante > 0 && agora <= ctrl.supressaoMercadoAte;

      if (marcadoMercado || ignoradoExplicito || opts.suprimirMercado === true || janelaMercadoAtiva) {
        if (ctrl.ignorarIds.has(id)) ctrl.ignorarIds.delete(id);
        if (janelaMercadoAtiva && (marcadoMercado || ignoradoExplicito || opts.suprimirMercado !== false)) {
          ctrl.supressaoMercadoRestante = Math.max(0, ctrl.supressaoMercadoRestante - 1);
          if (ctrl.supressaoMercadoRestante === 0) ctrl.supressaoMercadoAte = 0;
        }
        ignorados.push({ id, motivo: marcadoMercado || janelaMercadoAtiva ? 'mercado' : 'ignorado' });
        continue;
      }

      ctrl.jaContados.add(id);
      novasCapturas.push(normalizarCaptura(p, { mapa: opts.mapa ?? ctrl.mapaAtual, em: agora }));
    }

    return { inicializado: true, seed: false, novasCapturas, ignorados };
  }

  function extrairCapturasDeBatalha(estadoControle, payloadBatalha, opcoes = {}) {
    const ctrl = garantirControle(estadoControle);
    const opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    const agora = Number.isFinite(Number(opts.agora)) ? Number(opts.agora) : Date.now();
    const mapa = typeof opts.mapa === 'string' && opts.mapa.trim() ? opts.mapa.trim() : ctrl.mapaAtual;

    let lista = [];
    if (Array.isArray(payloadBatalha)) lista = payloadBatalha;
    else if (payloadBatalha && Array.isArray(payloadBatalha.ev)) lista = payloadBatalha.ev;
    else if (payloadBatalha && typeof payloadBatalha === 'object') lista = [payloadBatalha];

    const capturas = [];
    for (const ev of lista) {
      if (!ev || typeof ev !== 'object') continue;
      const k = String(ev.k ?? ev.tipo ?? ev.event ?? '').trim();
      if (k === 'marketComprado') {
        registrarCompraMercado(ctrl, ev, { agora });
        continue;
      }
      if (!RE_EVENTO_CAPTURA.test(k)) continue;
      if (ev.ok === false || ev.sucesso === false || ev.falhou === true) continue;

      const pk = (ev.pokemon && typeof ev.pokemon === 'object') ? ev.pokemon
        : (ev.poke && typeof ev.poke === 'object') ? ev.poke
          : (ev.p && typeof ev.p === 'object') ? ev.p
            : (ev.capturado && typeof ev.capturado === 'object') ? ev.capturado
              : ev;

      const rawId = pk.id ?? ev.pokemonId ?? ev.pokeId ?? (pk !== ev ? ev.id : null);
      if (rawId == null) continue;
      const id = String(rawId);

      if (ctrl.jaContados.has(id) || ctrl.idsConhecidos.has(id) || ctrl.ignorarIds.has(id)) {
        continue;
      }

      ctrl.jaContados.add(id);
      ctrl.idsConhecidos.add(id);
      capturas.push(normalizarCaptura({
        ...pk,
        id,
        mapa: pk.mapa ?? ev.mapa ?? mapa,
        em: pk.em ?? ev.em ?? agora
      }, { mapa, em: agora }));
    }
    return capturas;
  }

  function calcularMediaAteShiny(st, capturasDesdeShiny, totalCapturados, totalShinies) {
    const hist = Array.isArray(st.historicoShinies) ? st.historicoShinies : [];
    if (hist.length > 0) {
      let soma = 0;
      for (const h of hist) soma += Math.max(0, Number(h?.capturasAteShiny) || 0);
      return arredondar(soma / hist.length, 1);
    }
    if (totalShinies > 0) {
      return arredondar(Math.max(0, totalCapturados - capturasDesdeShiny) / totalShinies, 1);
    }
    return null;
  }

  function definirTaxaBaseShiny(estado, novaTaxa) {
    if (!estado || typeof estado !== 'object') throw new TypeError('estado inválido');
    estado.taxaBaseShiny = clampTaxaBase(novaTaxa, DEFAULT_TAXA_SHINY);
    return estado.taxaBaseShiny;
  }

  function estimarCapturasAteShiny(estado, opcoes = {}) {
    const st = estado && typeof estado === 'object' ? estado : criarEstadoInicial();
    const opts = opcoes && typeof opcoes === 'object' ? opcoes : {};
    const capturasDesdeShiny = Math.max(0, Math.floor(Number(st.capturasDesdeShiny) || 0));
    const totalCapturados = Math.max(0, Math.floor(Number(st.totalCapturados) || 0));
    const totalShinies = Math.max(0, Math.floor(Number(st.totalShinies) || 0));
    const mediaAteShiny = calcularMediaAteShiny(st, capturasDesdeShiny, totalCapturados, totalShinies);

    const modoRaw = String(opts.modo || 'auto').toLowerCase();
    const modo = (modoRaw === 'historico' || modoRaw === 'taxa') ? modoRaw : 'auto';
    const temTaxaOpt = opts.taxaBase != null && opts.taxaBase !== '' && Number.isFinite(Number(opts.taxaBase));
    const taxaBaseEfetiva = temTaxaOpt
      ? clampTaxaBase(opts.taxaBase, DEFAULT_TAXA_SHINY)
      : clampTaxaBase(st.taxaBaseShiny, DEFAULT_TAXA_SHINY);

    let alvoEsperado;
    let origem;
    if (modo === 'taxa' || totalShinies === 0 || !(mediaAteShiny > 0)) {
      alvoEsperado = taxaBaseEfetiva;
      origem = 'taxa_base';
    } else if (modo === 'historico' || totalShinies >= 3) {
      alvoEsperado = Math.max(1, mediaAteShiny);
      origem = 'historico';
    } else {
      const pesoHist = totalShinies / (totalShinies + 2);
      alvoEsperado = arredondar(mediaAteShiny * pesoHist + taxaBaseEfetiva * (1 - pesoHist), 1);
      origem = 'hibrido';
    }

    const faltamEstimadas = Math.max(0, Math.round(alvoEsperado - capturasDesdeShiny));
    const acimaDaMedia = Math.max(0, Math.round(capturasDesdeShiny - alvoEsperado));
    const progressoPct = alvoEsperado > 0
      ? Math.min(100, arredondar((capturasDesdeShiny / alvoEsperado) * 100, 1))
      : 0;

    const p = Math.min(1, Math.max(1e-7, 1 / Math.max(1, alvoEsperado)));
    const probAcumuladaPct = capturasDesdeShiny > 0
      ? arredondar((1 - Math.pow(1 - p, capturasDesdeShiny)) * 100, 1)
      : 0;
    const metaP50 = p >= 1 ? 1 : Math.ceil(Math.log(0.5) / Math.log(1 - p));
    const metaP90 = p >= 1 ? 1 : Math.ceil(Math.log(0.1) / Math.log(1 - p));
    const faltamP50 = Math.max(0, metaP50 - capturasDesdeShiny);
    const faltamP90 = Math.max(0, metaP90 - capturasDesdeShiny);

    const agora = Number.isFinite(Number(opts.agora)) ? Number(opts.agora) : Date.now();
    const inicioSecaEm = Number.isFinite(Number(st.inicioSecaEm)) ? Number(st.inicioSecaEm) : agora;
    const duracaoSeg = Math.max(0, Math.round((agora - inicioSecaEm) / 1000));

    let capturasPorHora = null;
    let etaSeg = null;
    if (capturasDesdeShiny >= 3 && duracaoSeg >= 30) {
      capturasPorHora = arredondar((capturasDesdeShiny * 3600) / duracaoSeg, 1);
      etaSeg = faltamEstimadas > 0
        ? Math.round((faltamEstimadas * duracaoSeg) / capturasDesdeShiny)
        : 0;
    }

    return {
      origem,
      modo,
      taxaBase: taxaBaseEfetiva,
      alvoEsperado,
      capturasDesdeShiny,
      faltamEstimadas,
      acimaDaMedia,
      progressoPct,
      probAcumuladaPct,
      metaP50,
      metaP90,
      faltamP50,
      faltamP90,
      capturasPorHora,
      etaSeg
    };
  }

  function resumirEstatisticas(estado, opcoes) {
    const st = estado && typeof estado === 'object' ? estado : criarEstadoInicial();
    const capturasDesdeShiny = Math.max(0, Math.floor(Number(st.capturasDesdeShiny) || 0));
    const totalCapturados = Math.max(0, Math.floor(Number(st.totalCapturados) || 0));
    const totalShinies = Math.max(0, Math.floor(Number(st.totalShinies) || 0));
    const hist = Array.isArray(st.historicoShinies) ? st.historicoShinies : [];
    const maiorSecaConcluida = Math.max(0, Math.floor(Number(st.maiorSeca) || 0));
    const recordeSeca = Math.max(maiorSecaConcluida, capturasDesdeShiny);
    const menorSeca = st.menorSeca == null ? null : Math.max(0, Math.floor(Number(st.menorSeca) || 0));
    const mediaAteShiny = calcularMediaAteShiny(st, capturasDesdeShiny, totalCapturados, totalShinies);

    const taxaShinyPct = totalCapturados > 0
      ? arredondar((totalShinies * 100) / totalCapturados, 3)
      : 0;

    const topEspeciesAtual = [];
    if (st.porEspecieAtual && typeof st.porEspecieAtual === 'object') {
      for (const [nome, qtd] of Object.entries(st.porEspecieAtual)) {
        const n = Math.floor(Number(qtd) || 0);
        if (nome && n > 0) topEspeciesAtual.push({ nome, qtd: n });
      }
      topEspeciesAtual.sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome));
    }

    return {
      capturasDesdeShiny,
      totalCapturados,
      totalShinies,
      mediaAteShiny,
      menorSeca,
      maiorSeca: recordeSeca,
      maiorSecaConcluida,
      recordeSeca,
      taxaShinyPct,
      taxaBaseShiny: clampTaxaBase(st.taxaBaseShiny, DEFAULT_TAXA_SHINY),
      estimativa: estimarCapturasAteShiny(st, opcoes),
      topEspeciesAtual,
      ultimoShiny: hist[0] || null
    };
  }

  function ajustarContador(estado, novoValor, agora = Date.now()) {
    if (!estado || typeof estado !== 'object') throw new TypeError('estado inválido');
    const v = Math.max(0, Math.floor(Number(novoValor) || 0));
    estado.capturasDesdeShiny = v;
    if (v === 0) {
      estado.porEspecieAtual = {};
      estado.inicioSecaEm = Number.isFinite(Number(agora)) ? Number(agora) : Date.now();
    }
    return estado.capturasDesdeShiny;
  }

  function resetarSeca(estado, agora = Date.now()) {
    if (!estado || typeof estado !== 'object') throw new TypeError('estado inválido');
    estado.capturasDesdeShiny = 0;
    estado.porEspecieAtual = {};
    estado.inicioSecaEm = Number.isFinite(Number(agora)) ? Number(agora) : Date.now();
    return estado;
  }

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') {
      module.exports = {
        STORAGE_PREFIX,
        MAX_HISTORICO,
        JANELA_SUPRESSAO_MERCADO_MS,
        DEFAULT_TAXA_SHINY,
        criarEstadoInicial,
        normalizarEstado,
        normalizarCaptura,
        processarCaptura,
        criarEstadoControle,
        resetarControleConta,
        registrarCompraMercado,
        detectarCapturasPorColecao,
        extrairCapturasDeBatalha,
        definirTaxaBaseShiny,
        estimarCapturasAteShiny,
        estimarDiasShiny,
        resumirEstatisticas,
        ajustarContador,
        resetarSeca
      };
    }
    return;
  }

  if (window !== top || location.hostname !== 'pokeidle.io' || document.getElementById('deck-shiny') || window.deckShiny) {
    return;
  }

  function storageKey(conta) {
    return STORAGE_PREFIX + limparConta(conta).replace(/[^\w.-]+/g, '_');
  }

  function carregarEstado(conta) {
    try {
      const raw = localStorage.getItem(storageKey(conta));
      if (!raw) return criarEstadoInicial(conta);
      return normalizarEstado(JSON.parse(raw), conta);
    } catch {
      return criarEstadoInicial(conta);
    }
  }

  function salvarEstado(st) {
    try {
      localStorage.setItem(storageKey(st.conta), JSON.stringify(st));
    } catch { }
  }

  function fmtDuracao(seg) {
    const s = Math.max(0, Math.floor(Number(seg) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    if (m > 0) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
    return `${s}s`;
  }

  function fmtHora(ts) {
    try {
      const d = new Date(ts);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      return `${dd}/${mm} ${hh}:${mi}`;
    } catch {
      return '--';
    }
  }

  const fmtInt = (n) => Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('pt-BR');
  const fmtDec = (n, casas = 1) => Number(n || 0).toFixed(casas).replace('.', ',');

  const host = document.createElement('div');
  host.id = 'deck-shiny';
  document.documentElement.append(host);

  const ui = host.attachShadow({ mode: 'open' });
  ui.innerHTML = `<style>
    :host{display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;--bg:#0c121b;--bg2:#121b28;--bg3:#182436;--bd:#243347;--bd2:#344a66;--tx:#e6eef8;--tx2:#8fa4be;--ac:#5eead4;--acbg:#112e2e;--actx:#072623;--ok:#4ade80;--warn:#fbbf24;--gold:#facc15;--goldbg:#2a220c;--err:#f87171}
    *{box-sizing:border-box}[hidden]{display:none!important}
    button,input{font:600 12px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;background:var(--bg2);color:var(--tx);border:1px solid var(--bd);border-radius:6px;padding:5px 8px}
    input[type=number]{font-weight:600;background:#090f18;min-width:0;width:72px;text-align:right;font-variant-numeric:tabular-nums}
    button{cursor:pointer}
    button:hover{background:var(--bg3);border-color:var(--bd2)}
    #abrir{position:fixed;right:8px;bottom:86%;z-index:2147483500;display:inline-flex;align-items:center;gap:6px;background:var(--bg);color:var(--tx);border:1px solid #2b4a4b;border-radius:999px;padding:7px 11px;box-shadow:0 3px 10px #0008;font:700 11.5px/1 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;contain:layout style paint}
    #abrir:hover{background:var(--bg2);border-color:var(--ac)}
    #abrir.shiny-hit{border-color:var(--gold);background:var(--goldbg);color:var(--gold)}
    .dot{width:7px;height:7px;border-radius:50%;background:var(--ac);flex:none;display:inline-block}
    .dot.gold{background:var(--gold)}
    .dot.idle{background:#5c728f}
    section{position:fixed;right:8px;top:5vh;z-index:2147483645;width:min(368px,calc(100vw - 16px));max-height:88vh;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:11px;background:var(--bg);color:var(--tx);border:1px solid var(--bd2);border-radius:10px;box-shadow:0 4px 14px #0008;font:12px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;contain:layout style paint;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
    header,.row,footer{display:flex;align-items:center;gap:6px;justify-content:space-between}
    header{padding-bottom:7px;border-bottom:1px solid var(--bd)}
    .hd-l{display:flex;align-items:center;gap:6px;min-width:0}
    header strong{font-size:13px;white-space:nowrap}
    .tag{font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;background:var(--acbg);color:var(--ac);border:1px solid #1f4f4d;max-width:128px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #fechar{padding:3px 7px;line-height:1;font-size:14px;color:var(--tx2);background:transparent;border-color:transparent}
    #fechar:hover{color:var(--tx);background:var(--bg2);border-color:var(--bd)}
    .hero{background:var(--bg2);border:1px solid var(--bd);border-radius:8px;padding:9px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px}
    .hero.gold{border-color:#665218;background:var(--goldbg)}
    .hero-l span{display:block;font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.04em}
    .hero-num{font-size:28px;line-height:1.1;font-weight:800;color:var(--tx);letter-spacing:-.02em}
    .hero.gold .hero-num{color:var(--gold)}
    .hero-r{text-align:right;font-size:10.5px;color:var(--tx2);min-width:0}
    .hero-r b{display:block;color:var(--ac);font-size:11px;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .est{background:var(--bg2);border:1px solid var(--bd);border-radius:7px;padding:7px 8px;display:flex;flex-direction:column;gap:5px}
    .est.over{border-color:#665218;background:var(--goldbg)}
    .est-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .est-main{font-size:12.5px;font-weight:700;color:var(--tx)}
    .est.over .est-main{color:var(--gold)}
    .est-badge{font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;background:var(--acbg);color:var(--ac);border:1px solid #1f4f4d;white-space:nowrap}
    .est.over .est-badge{background:#382c0e;color:var(--warn);border-color:#665218}
    .est-bar{height:6px;border-radius:999px;background:#080d14;border:1px solid var(--bd);overflow:hidden}
    .est-fill{height:100%;width:0%;background:var(--ac)}
    .est.over .est-fill{background:var(--gold)}
    .est-det{font-size:10.5px;color:var(--tx2)}
    .est-taxa{display:flex;align-items:center;gap:5px;padding-top:4px;border-top:1px solid #1b283b;font-size:10.5px;color:var(--tx2)}
    .est-taxa label{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
    .est-taxa input{width:78px;padding:3px 6px;font-size:11px}
    .est-taxa button{padding:3px 7px;font-size:10.5px;margin-left:auto}
    .kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
    .kpi{background:var(--bg2);border:1px solid var(--bd);border-radius:6px;padding:5px 7px}
    .kpi span{display:block;font-size:9.5px;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em}
    .kpi b{font-size:13px;font-weight:700;color:var(--tx)}
    .kpi small{display:block;font-size:10px;color:var(--tx2)}
    .card{background:var(--bg2);border:1px solid var(--bd);border-radius:7px;padding:7px 8px}
    .card-hd{display:flex;justify-content:space-between;align-items:center;font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em;margin-bottom:5px}
    .chips{display:flex;flex-wrap:wrap;gap:4px;max-height:66px;overflow:auto}
    .chip{display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:2px 6px;border-radius:4px;background:#080d14;border:1px solid var(--bd);color:var(--tx);content-visibility:auto;contain-intrinsic-size:auto 22px}
    .chip b{color:var(--ac)}
    .vazio{font-size:11px;color:var(--tx2)}
    .tbl-wrap{max-height:154px;overflow:auto;border:1px solid var(--bd);border-radius:6px;background:#080d14;scrollbar-width:thin;scrollbar-color:var(--bd2) transparent}
    table{width:100%;border-collapse:collapse;font-size:11px}
    th,td{padding:4px 6px;border-bottom:1px solid #182334;text-align:right;white-space:nowrap}
    th:first-child,td:first-child{text-align:left;white-space:normal}
    th{position:sticky;top:0;background:var(--bg2);color:var(--tx2);font-size:9.5px;text-transform:uppercase}
    tbody tr{content-visibility:auto;contain-intrinsic-size:auto 28px}
    tbody tr:last-child td{border-bottom:0}
    td small{display:block;font-size:10px;color:var(--tx2)}
    .qtd-s{color:var(--gold);font-weight:700}
    .ctrl{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
    .ctrl .grow{flex:1}
    .btn-prim{background:var(--ac);color:var(--actx);border-color:var(--ac);font-weight:700}
    .btn-prim:hover{background:#7df3df;border-color:#7df3df}
    .btn-warn{color:var(--warn);border-color:#4b3d17}
    .btn-warn:hover{background:#231d0d;border-color:var(--warn)}
    footer button{flex:1;white-space:nowrap}
    .meta{font-size:10px;color:var(--tx2);text-align:right}
  </style>
  <button id="abrir" title="Contador de Pokémon capturados até o Shiny"><span class="dot idle" id="dot-btn"></span><span id="pill-txt">✦ 0</span></button>
  <section hidden>
    <header>
      <div class="hd-l"><span class="dot idle" id="dot-hdr"></span><strong>✦ Shiny · Contador</strong><span id="conta-tag" class="tag">default</span></div>
      <button id="fechar" aria-label="Fechar">×</button>
    </header>
    <div class="hero" id="hero-box">
      <div class="hero-l">
        <span>Capturados até o Shiny</span>
        <div class="hero-num" id="k-seca">0</div>
      </div>
      <div class="hero-r">
        <b id="k-mapa">Sem mapa</b>
        <span id="k-duracao">seca 0s</span>
      </div>
    </div>
    <div class="est" style="flex:none">
      <div class="est-top"><strong>✦ Shiny por espécie</strong><span class="est-badge" id="ritmo-alvo"></span></div>
      <div class="row">
        <input id="alvo-shiny" maxlength="64" placeholder="Nome da espécie" aria-label="Espécie desejada" style="flex:1;min-width:0">
        <label><input type="number" id="por-dia" min="0.01" max="1000000" step="any" placeholder="Auto" aria-label="Capturas desta espécie por dia"> /dia</label>
        <button id="prever">Calcular</button>
      </div>
      <strong class="est-main" id="prazo-alvo" aria-live="polite" style="overflow-wrap:anywhere"></strong>
      <div class="est-det" id="chance-alvo"></div>
    </div>
    <div class="est" id="est-box">
      <div class="est-top">
        <span class="est-main" id="k-faltam">Faltam ~1.000 capturas</span>
        <span class="est-badge" id="k-est-origem">Base 1/1.000</span>
      </div>
      <div class="est-bar" id="est-bar"><div class="est-fill" id="est-fill"></div></div>
      <div class="est-det" id="k-est-det">Chance acum.: 0,0% · 90% em ~2.302</div>
      <div class="est-taxa">
        <label for="in-taxa">Taxa base 1/<input id="in-taxa" type="number" min="2" max="1000000" step="10" value="1000" aria-label="Taxa base Shiny"></label>
        <button id="btn-taxa" title="Salvar taxa base Shiny">Aplicar</button>
      </div>
    </div>
    <div class="kpis">
      <div class="kpi"><span>Total Shinies</span><b id="k-shinies">0</b><small id="k-taxa">0,000%</small></div>
      <div class="kpi"><span>Média / Shiny</span><b id="k-media">--</b><small id="k-total">0 cap.</small></div>
      <div class="kpi"><span>Recorde Seca</span><b id="k-max">0</b><small id="k-min">mín --</small></div>
    </div>
    <div class="card">
      <div class="card-hd"><span>Espécies na seca atual</span><span id="esp-total">0 espécies</span></div>
      <div class="chips" id="lista-esp"></div>
    </div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Shiny</th><th>Capturas</th><th>Quando</th></tr></thead>
        <tbody id="tb-hist"></tbody>
      </table>
    </div>
    <div class="ctrl">
      <button id="btn-dec" title="Diminuir 1">−1</button>
      <button id="btn-inc" title="Aumentar 1">+1</button>
      <input id="in-val" type="number" min="0" step="1" value="0" aria-label="Definir contador">
      <button id="btn-set" class="btn-prim grow">Definir</button>
    </div>
    <footer>
      <button id="btn-rst" class="btn-warn">Zerar seca</button>
      <button id="btn-exp">Exportar JSON</button>
    </footer>
    <div class="meta" id="msg-meta">Aguardando conexão com o jogo…</div>
  </section>`;

  const $ = (s) => ui.querySelector(s);
  const sec = $('section');
  const btnAbrir = $('#abrir');
  const dotBtn = $('#dot-btn');
  const dotHdr = $('#dot-hdr');
  const pillTxt = $('#pill-txt');
  const heroBox = $('#hero-box');
  const estBox = $('#est-box');
  const estFill = $('#est-fill');
  const inTaxa = $('#in-taxa');
  const listaEsp = $('#lista-esp');
  const tbHist = $('#tb-hist');
  const inVal = $('#in-val');
  const msgMeta = $('#msg-meta');

  const controle = criarEstadoControle('default');
  let st = carregarEstado('default');
  let conectadoHunt = false;
  let conectadoRmt = false;
  let alertaShiny = false;
  let ultimoStatus = 'Aguardando conexão com o jogo…';
  let timerCon = 0;
  let timerConMax = 0;
  let unsubs = [];
  let destruido = false;

  function formatarOrigemEstimativa(est) {
    if (est.origem === 'taxa_base') return `Base 1/${fmtInt(est.taxaBase)}`;
    const alvoFmt = fmtInt(Math.round(est.alvoEsperado));
    if (est.origem === 'hibrido') return `Híbrido · 1/${alvoFmt}`;
    return `Histórico · 1/${alvoFmt}`;
  }

  function atualizarPilula() {
    if (document.hidden || destruido) return;
    const est = estimarCapturasAteShiny(st);
    const txt = est.faltamEstimadas > 0
      ? `✦ ${fmtInt(st.capturasDesdeShiny)} · ~${fmtInt(est.faltamEstimadas)}`
      : (est.acimaDaMedia > 0
        ? `✦ ${fmtInt(st.capturasDesdeShiny)} (+${fmtInt(est.acimaDaMedia)})`
        : `✦ ${fmtInt(st.capturasDesdeShiny)}`);
    if (pillTxt.textContent !== txt) pillTxt.textContent = txt;
    const titulo = est.faltamEstimadas > 0
      ? `Contador Shiny: ${fmtInt(st.capturasDesdeShiny)} capturas · Faltam ~${fmtInt(est.faltamEstimadas)} até o Shiny (meta ~${fmtInt(Math.round(est.alvoEsperado))})`
      : (est.acimaDaMedia > 0
        ? `Contador Shiny: ${fmtInt(st.capturasDesdeShiny)} capturas · Acima da média (+${fmtInt(est.acimaDaMedia)}, meta ~${fmtInt(Math.round(est.alvoEsperado))})`
        : `Contador Shiny: ${fmtInt(st.capturasDesdeShiny)} capturas · Na média esperada (~${fmtInt(Math.round(est.alvoEsperado))})`);
    if (btnAbrir.title !== titulo) btnAbrir.title = titulo;
    const clsBtn = alertaShiny ? 'shiny-hit' : '';
    if (btnAbrir.className !== clsBtn) btnAbrir.className = clsBtn;
    const clsDot = alertaShiny ? 'dot gold' : (conectadoHunt ? 'dot' : 'dot idle');
    if (dotBtn.className !== clsDot) dotBtn.className = clsDot;
  }

  const campoAlvo = $('#alvo-shiny');
  const campoRitmo = $('#por-dia');
  let contaFormulario;
  function pintarPrevisao(agora) {
    if (contaFormulario !== st.conta) {
      contaFormulario = st.conta;
      campoAlvo.value = st.alvoShiny;
      campoRitmo.value = st.ritmoManual || '';
    }
    const e = estimarDiasShiny(st, agora);
    const dias = n => n < 0.01 ? '< 0,01 dia' : n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + (n === 1 ? ' dia' : ' dias');
    $('#ritmo-alvo').textContent = !e?.ritmo ? '' :
      (e.manual ? 'Manual' : e.horas < 24 ? 'Parcial' : 'Auto') + ' · ' + e.ritmo.toLocaleString('pt-BR', {maximumFractionDigits: 2}) + '/dia';
    $('#prazo-alvo').textContent = !e ? 'Escolha uma espécie abaixo ou digite o nome.' :
      st.alvoShiny + (e.ritmo ? ' · média de ' + dias(e.mediaDias) : ' · aguardando capturas');
    $('#chance-alvo').textContent = !e ? 'Deixe /dia vazio para usar o histórico desta espécie.' :
      e.ritmo ? `50% em ${dias(e.dias50)} · 90% em ${dias(e.dias90)} · taxa 1/${fmtInt(e.taxa)}. Estimativa a partir de agora, sem garantia.` :
      `${e.qtd} capturas. O modo automático precisa de 3 capturas da espécie e 1 h de histórico. Você também pode informar a quantidade diária.`;
  }

  function salvarPrevisao() {
    if (!campoRitmo.reportValidity()) return;
    st.alvoShiny = campoAlvo.value.trim();
    st.ritmoManual = st.alvoShiny ? ritmoValido(campoRitmo.value) : 0;
    contaFormulario = null;
    salvarEstado(st);
    pintarPainel();
  }
  $('#prever').onclick = salvarPrevisao;
  for (const campo of [campoAlvo, campoRitmo]) {
    campo.onkeydown = e => { if (e.key === 'Enter') salvarPrevisao(); };
  }
  campoAlvo.oninput = () => { campoRitmo.value = ''; };

  function pintarPainel() {
    if (sec.hidden || document.hidden || destruido) return;
    const agora = Date.now();
    const r = resumirEstatisticas(st, { agora });
    pintarPrevisao(agora);
    const est = r.estimativa;
    const clsDot = alertaShiny ? 'dot gold' : (conectadoHunt ? 'dot' : 'dot idle');
    if (dotHdr.className !== clsDot) dotHdr.className = clsDot;
    const heroCls = alertaShiny ? 'hero gold' : 'hero';
    if (heroBox.className !== heroCls) heroBox.className = heroCls;

    $('#conta-tag').textContent = st.conta;
    $('#k-seca').textContent = fmtInt(r.capturasDesdeShiny);
    $('#k-mapa').textContent = controle.mapaAtual || st.ultimoMapa || 'Sem mapa';
    const durSeg = Math.max(0, Math.round((agora - (st.inicioSecaEm || agora)) / 1000));
    $('#k-duracao').textContent = 'seca ' + fmtDuracao(durSeg);

    const passouMedia = est.acimaDaMedia > 0 || (est.capturasDesdeShiny > 0 && est.capturasDesdeShiny >= est.alvoEsperado);
    const estCls = passouMedia ? 'est over' : 'est';
    if (estBox.className !== estCls) estBox.className = estCls;
    const txtFaltam = est.acimaDaMedia > 0
      ? `Acima da média (+${fmtInt(est.acimaDaMedia)})`
      : (est.faltamEstimadas > 0
        ? `Faltam ~${fmtInt(est.faltamEstimadas)} ${est.faltamEstimadas === 1 ? 'captura' : 'capturas'}`
        : `Na média esperada (~${fmtInt(Math.round(est.alvoEsperado))})`);
    $('#k-faltam').textContent = txtFaltam;
    $('#k-est-origem').textContent = formatarOrigemEstimativa(est);
    const larguraBar = `${Math.max(0, Math.min(100, est.progressoPct))}%`;
    if (estFill.style.width !== larguraBar) estFill.style.width = larguraBar;
    const detPartes = [
      `Chance acum.: ${fmtDec(est.probAcumuladaPct, 1)}%`,
      est.faltamP90 > 0 ? `90% em ~${fmtInt(est.faltamP90)}` : '90% atingido'
    ];
    if (est.etaSeg != null && est.etaSeg > 0) {
      detPartes.push(`~${fmtDuracao(est.etaSeg)}`);
    } else if (est.etaSeg === 0 && est.capturasPorHora != null) {
      detPartes.push(`${fmtInt(Math.round(est.capturasPorHora))} cap/h`);
    }
    $('#k-est-det').textContent = detPartes.join(' · ');
    if (document.activeElement !== inTaxa && ui.activeElement !== inTaxa) {
      inTaxa.value = String(st.taxaBaseShiny || DEFAULT_TAXA_SHINY);
    }

    $('#k-shinies').textContent = fmtInt(r.totalShinies);
    $('#k-taxa').textContent = fmtDec(r.taxaShinyPct, 3) + '%';
    $('#k-media').textContent = r.mediaAteShiny != null ? fmtDec(r.mediaAteShiny, 1) : '--';
    $('#k-total').textContent = fmtInt(r.totalCapturados) + ' cap.';
    $('#k-max').textContent = fmtInt(r.maiorSeca);
    $('#k-min').textContent = 'mín ' + (r.menorSeca != null ? fmtInt(r.menorSeca) : '--');

    if (document.activeElement !== inVal && ui.activeElement !== inVal) {
      inVal.value = String(r.capturasDesdeShiny);
    }

    const top = r.topEspeciesAtual;
    $('#esp-total').textContent = top.length === 1 ? '1 espécie' : `${top.length} espécies`;
    const fragEsp = document.createDocumentFragment();
    if (!top.length) {
      const sp = document.createElement('span');
      sp.className = 'vazio';
      sp.textContent = 'Nenhuma captura nesta seca ainda.';
      fragEsp.append(sp);
    } else {
      for (const item of top.slice(0, 18)) {
        const chip = document.createElement('button');
        chip.title = 'Estimar dias até o Shiny desta espécie';
        chip.onclick = () => {
          campoAlvo.value = item.nome;
          campoRitmo.value = '';
          salvarPrevisao();
        };
        chip.className = 'chip';
        chip.append(document.createTextNode(item.nome + ' '));
        const b = document.createElement('b');
        b.textContent = '×' + item.qtd;
        chip.append(b);
        fragEsp.append(chip);
      }
    }
    listaEsp.replaceChildren(fragEsp);

    const fragHist = document.createDocumentFragment();
    if (!st.historicoShinies.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 3;
      td.style.textAlign = 'center';
      td.style.color = '#8fa4be';
      td.textContent = 'Nenhum Shiny registrado ainda.';
      tr.append(td);
      fragHist.append(tr);
    } else {
      for (const h of st.historicoShinies) {
        const tr = document.createElement('tr');
        const tdNome = document.createElement('td');
        tdNome.textContent = '✦ ' + h.nome + (h.nivel > 0 ? ' Nv.' + h.nivel : '');
        if (h.mapa) {
          const sm = document.createElement('small');
          sm.textContent = h.mapa;
          tdNome.append(sm);
        }
        const tdQtd = document.createElement('td');
        tdQtd.className = 'qtd-s';
        tdQtd.textContent = 'em ' + fmtInt(h.capturasAteShiny);
        if (h.duracaoSeg > 0) {
          const sm = document.createElement('small');
          sm.textContent = fmtDuracao(h.duracaoSeg);
          tdQtd.append(sm);
        }
        const tdEm = document.createElement('td');
        tdEm.textContent = fmtHora(h.em);
        tr.append(tdNome, tdQtd, tdEm);
        fragHist.append(tr);
      }
    }
    tbHist.replaceChildren(fragHist);
    msgMeta.textContent = ultimoStatus;
  }

  function trocarContaSeNecessario(novaContaBruta) {
    const nova = limparConta(novaContaBruta);
    if (nova === controle.conta && nova === st.conta) return;
    if (controle.inicializado) salvarEstado(st);
    resetarControleConta(controle, nova);
    st = carregarEstado(nova);
    alertaShiny = false;
    ultimoStatus = `Conta ativa: ${nova}`;
    atualizarPilula();
    pintarPainel();
  }

  function aplicarCapturas(capturas) {
    if (!Array.isArray(capturas) || !capturas.length) return [];
    const resultados = [];
    for (const cap of capturas) {
      const res = processarCaptura(st, cap);
      resultados.push(res);
      if (res.ehShiny) {
        alertaShiny = true;
        ultimoStatus = `✦ Shiny ${res.registro.nome} em ${fmtInt(res.registro.capturasAteShiny)} capturas!`;
      } else {
        ultimoStatus = `Última captura: ${res.registro.nome} (#${fmtInt(st.capturasDesdeShiny)})`;
      }
    }
    salvarEstado(st);
    atualizarPilula();
    pintarPainel();
    return resultados;
  }

  function tentarConectar() {
    if (destruido) return true;
    const hunt = window.__pokeidleHunt;
    if (!conectadoHunt && hunt?.on) {
      conectadoHunt = true;
      ultimoStatus = 'Conectado · monitorando capturas em tempo real.';
      const u1 = hunt.on('estado', (e) => {
        if (!e || destruido) return;
        const contaId = e.id ?? e.nick ?? 'default';
        trocarContaSeNecessario(contaId);
        const det = detectarCapturasPorColecao(controle, e.pokemons, {
          conta: contaId,
          mapa: controle.mapaAtual
        });
        if (det.seed) {
          ultimoStatus = `Coleção base sincronizada (${controle.idsConhecidos.size} Pokémon).`;
          atualizarPilula();
          pintarPainel();
        } else if (det.novasCapturas.length) {
          aplicarCapturas(det.novasCapturas);
        }
      });
      const u2 = hunt.on('campo.init', (m) => {
        if (!m || destruido) return;
        if (!m.slug || m.centro || m.pvp || m.casa != null) return;
        controle.mapaAtual = String(m.slug);
        st.ultimoMapa = controle.mapaAtual;
        if (!sec.hidden && !document.hidden) pintarPainel();
      });
      const u3 = hunt.on('batalha', (m) => {
        if (!m || destruido) return;
        const caps = extrairCapturasDeBatalha(controle, m, { mapa: controle.mapaAtual });
        if (caps.length) aplicarCapturas(caps);
      });
      if (typeof u1 === 'function') unsubs.push(u1);
      if (typeof u2 === 'function') unsubs.push(u2);
      if (typeof u3 === 'function') unsubs.push(u3);
      atualizarPilula();
      pintarPainel();
    }

    const rmtHook = globalThis.__pokeidleRmtAuto?.hook;
    if (!conectadoRmt && rmtHook?.on) {
      conectadoRmt = true;
      const u4 = rmtHook.on('evento', (e) => {
        if (!e || destruido) return;
        if (e.k === 'marketComprado') {
          registrarCompraMercado(controle, e);
        }
      });
      if (typeof u4 === 'function') unsubs.push(u4);
    }

    if (conectadoHunt && conectadoRmt) {
      pararConexaoRetry();
      return true;
    }
    return false;
  }

  function pararConexaoRetry() {
    if (timerCon) {
      clearInterval(timerCon);
      timerCon = 0;
    }
    if (timerConMax) {
      clearTimeout(timerConMax);
      timerConMax = 0;
    }
  }

  function exportar() {
    const payload = {
      geradoEm: new Date().toISOString(),
      host: location.hostname,
      estado: st,
      resumo: resumirEstatisticas(st)
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `deck-shiny-${st.conta}-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    ultimoStatus = 'Histórico Shiny exportado em JSON.';
    pintarPainel();
    return payload;
  }

  function abrir() {
    alertaShiny = false;
    sec.hidden = false;
    btnAbrir.hidden = true;
    atualizarPilula();
    pintarPainel();
  }

  function fechar() {
    sec.hidden = true;
    btnAbrir.hidden = false;
    atualizarPilula();
  }

  function onVisibilityChange() {
    if (!document.hidden) {
      atualizarPilula();
      if (!sec.hidden) pintarPainel();
    }
  }

  function destruir() {
    destruido = true;
    pararConexaoRetry();
    for (const u of unsubs.splice(0)) {
      try { u(); } catch { }
    }
    document.removeEventListener('visibilitychange', onVisibilityChange);
    host.remove();
    if (window.deckShiny) delete window.deckShiny;
  }

  function aplicarTaxaBase() {
    const taxa = definirTaxaBaseShiny(st, inTaxa.value);
    inTaxa.value = String(taxa);
    salvarEstado(st);
    ultimoStatus = `Taxa base Shiny definida para 1/${fmtInt(taxa)}.`;
    atualizarPilula();
    pintarPainel();
  }

  btnAbrir.onclick = abrir;
  $('#fechar').onclick = fechar;
  $('#btn-taxa').onclick = aplicarTaxaBase;
  inTaxa.onchange = aplicarTaxaBase;
  inTaxa.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      aplicarTaxaBase();
    }
  });
  $('#btn-dec').onclick = () => {
    ajustarContador(st, Math.max(0, st.capturasDesdeShiny - 1));
    salvarEstado(st);
    ultimoStatus = 'Contador ajustado (−1).';
    atualizarPilula();
    pintarPainel();
  };
  $('#btn-inc').onclick = () => {
    ajustarContador(st, st.capturasDesdeShiny + 1);
    salvarEstado(st);
    ultimoStatus = 'Contador ajustado (+1).';
    atualizarPilula();
    pintarPainel();
  };
  $('#btn-set').onclick = () => {
    const val = Math.max(0, Math.floor(Number(inVal.value) || 0));
    ajustarContador(st, val);
    salvarEstado(st);
    ultimoStatus = `Contador definido para ${fmtInt(val)}.`;
    atualizarPilula();
    pintarPainel();
  };
  $('#btn-rst').onclick = () => {
    resetarSeca(st);
    alertaShiny = false;
    salvarEstado(st);
    ultimoStatus = 'Seca atual zerada.';
    atualizarPilula();
    pintarPainel();
  };
  $('#btn-exp').onclick = exportar;

  host.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape' && !sec.hidden) fechar();
  });
  host.addEventListener('keyup', (e) => e.stopPropagation());
  document.addEventListener('visibilitychange', onVisibilityChange);

  window.deckShiny = {
    DEFAULT_TAXA_SHINY,
    estado: () => ({ ...st, diasCaptura: st.diasCaptura.map(d => ({ ...d, contagens: { ...d.contagens } })), porEspecieAtual: { ...st.porEspecieAtual }, historicoShinies: st.historicoShinies.slice() }),
    estimarDiasShiny: () => estimarDiasShiny(st),
    resumo: () => resumirEstatisticas(st),
    estimarCapturasAteShiny: (estadoAlvo, opcoes) => {
      if (estadoAlvo && typeof estadoAlvo === 'object' && ('capturasDesdeShiny' in estadoAlvo || 'totalShinies' in estadoAlvo || 'taxaBaseShiny' in estadoAlvo || 'historicoShinies' in estadoAlvo)) {
        return estimarCapturasAteShiny(estadoAlvo, opcoes);
      }
      return estimarCapturasAteShiny(st, estadoAlvo || opcoes);
    },
    definirTaxaBaseShiny: (a, b) => {
      if (a && typeof a === 'object') return definirTaxaBaseShiny(a, b);
      const taxa = definirTaxaBaseShiny(st, a);
      salvarEstado(st);
      ultimoStatus = `Taxa base Shiny definida para 1/${fmtInt(taxa)}.`;
      atualizarPilula();
      pintarPainel();
      return taxa;
    },
    registrarCaptura: (cap) => aplicarCapturas([cap])[0] || null,
    ajustar: (n) => {
      const v = ajustarContador(st, n);
      salvarEstado(st);
      atualizarPilula();
      pintarPainel();
      return v;
    },
    resetarSeca: () => {
      resetarSeca(st);
      alertaShiny = false;
      salvarEstado(st);
      atualizarPilula();
      pintarPainel();
      return st;
    },
    exportar,
    abrir,
    fechar,
    destruir
  };

  atualizarPilula();
  if (!tentarConectar()) {
    timerCon = setInterval(tentarConectar, 1500);
    timerConMax = setTimeout(pararConexaoRetry, 30000);
  }
})();
