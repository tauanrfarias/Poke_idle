(() => {
  'use strict';

  const MIN_INTERVALO_MS = 5000;
  const DEFAULT_INTERVALO_MS = 6500;
  const MIN_INTERVALO_VENDA_MS = 2000;
  const DEFAULT_INTERVALO_VENDA_MS = 3000;
  const DEFAULT_DIAS_ANUNCIO = 1;
  const MIN_DIAS_ANUNCIO = 1;
  const MAX_DIAS_ANUNCIO = 30;
  const PRECO_MIN_GOLD = 2;
  const PRECO_MIN_ORB = 2;
  const MERCADO_POKEMON_MIN_LEVEL = 50;
  const MERCADO_POKEMON_MIN_NOTA = 3.5;
  const IV_POR_STAT_MIN = 1;
  const IV_POR_STAT_MAX = 32;
  const IV_STATS = 6;
  const IV_MIN = IV_STATS * IV_POR_STAT_MIN;
  const IV_MAX = IV_STATS * IV_POR_STAT_MAX;
  const QUALIDADE_MIN = 0.8;
  const QUALIDADE_MAX = 1.8;
  const POTENCIA_MIN = 1;
  const POTENCIA_MAX = 5;
  const STAT_KEYS = ['hp', 'atk', 'def', 'spAtk', 'spDef', 'speed'];
  const STATS_REFINAVEIS = ['hp', 'atk', 'def', 'spAtk', 'spDef'];
  const EXPO_QUALIDADE = { hp: 0.95, atk: 0.8, def: 0.8, spAtk: 0.8, spDef: 0.8, speed: 0.95 };
  const BONUS_POTENCIA = [0, 0.05, 0.1, 0.25, 1];
  const MULT_SHINY_STATS = 3;
  const MULT_LENDARIO_STATS = 4;
  const REF_BASE = { hp: 80, atk: 80, def: 80, spAtk: 80, spDef: 80, speed: 80 };
  const GANHO_MIN_EVOLUCAO = 0.1;
  const XP_SHARE_HELD_ID = 70050;
  const OUTLAND_POKE_MIN = 2001;
  const OUTLAND_POKE_MAX = 2059;
  const OUTLAND_POKE_LEGADO_MIN = 10501;
  const OUTLAND_POKE_LEGADO_MAX = 10548;
  const MEGA_POKE_BASE = 3000;
  const MEGA_POKE_MAX = 4000;
  const MEGA2_POKE_BASE = 9000;
  const MEGA2_POKE_IDS = new Set([9006, 9026, 9150, 9359, 9445, 9448]);
  const DEX_LENDARIO_OU_MITICO = new Set([
    144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251,
    377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
    480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493, 494,
    638, 639, 640, 641, 642, 643, 644, 645, 646, 647, 648, 649,
    716, 717, 718, 719, 720, 721, 772, 773,
    785, 786, 787, 788, 789, 790, 791, 792, 793, 794, 795, 796, 797, 798, 799, 800,
    801, 802, 803, 804, 805, 806, 807, 808, 809,
    888, 889, 890, 891, 892, 893, 894, 895, 896, 897, 898, 905,
    1001, 1002, 1003, 1004, 1007, 1008, 1009, 1010,
    1014, 1015, 1016, 1017, 1020, 1021, 1022, 1023, 1024, 1025,
  ]);
  const RETENCAO_BUFFER_MS = 200;
  const DEDUPE_TTL_MS = 20000;

  function normalizarTexto(valor) {
    return String(valor ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function inteiroNaoNegativo(valor, padrao = 0) {
    const n = Number(String(valor ?? '').replace(/[^\d.-]/g, ''));
    if (!Number.isFinite(n) || n < 0) return padrao;
    return Math.floor(n);
  }

  function decimalNaoNegativo(valor, padrao = 0, max = Infinity) {
    const bruto = String(valor ?? '').trim().replace(',', '.').replace(/[^\d.-]/g, '');
    if (!bruto) return padrao;
    const n = Number(bruto);
    if (!Number.isFinite(n) || n < 0) return padrao;
    const limitado = Math.min(max, n);
    return Math.round(limitado * 1000) / 1000;
  }

  function gerarId(prefixo = 'r_') {
    return prefixo + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function normalizarRegraVenda(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const moeda = r.moeda === 'orb' ? 'orb' : 'gold';
    const local = r.local === 'colecao' || r.local === 'depot' ? r.local : 'todos';
    const preco = inteiroNaoNegativo(r.preco, 0);
    const diasBruto = inteiroNaoNegativo(r.dias, DEFAULT_DIAS_ANUNCIO) || DEFAULT_DIAS_ANUNCIO;
    const dias = Math.min(MAX_DIAS_ANUNCIO, Math.max(MIN_DIAS_ANUNCIO, diasBruto));
    return {
      id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : gerarId('v_'),
      ativa: r.ativa !== false,
      local,
      moeda,
      preco,
      dias,
      dm: r.dm !== false,
      maxListagens: inteiroNaoNegativo(r.maxListagens, 0),
      listados: inteiroNaoNegativo(r.listados, 0),
      busca: String(r.busca ?? '').trim().slice(0, 60),
      nivelMin: inteiroNaoNegativo(r.nivelMin, 0),
      nivelMax: inteiroNaoNegativo(r.nivelMax, 0),
      potenciaMin: inteiroNaoNegativo(r.potenciaMin, 0),
      potenciaMax: inteiroNaoNegativo(r.potenciaMax, 0),
      notaMin: decimalNaoNegativo(r.notaMin, 0, 10),
      manterCopias: inteiroNaoNegativo(r.manterCopias, 0),
      soShiny: !!r.soShiny,
      soLendario: !!r.soLendario,
      soP5: !!r.soP5,
      soMega: !!r.soMega,
      soTmAoe: !!r.soTmAoe,
      soTmElemental: !!r.soTmElemental,
      semOutland: !!r.semOutland,
    };
  }

  function normalizarRegra(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const tipo = r.tipo === 'item' ? 'item' : 'pokemon';
    const moeda = r.moeda === 'orb' ? 'orb' : 'gold';
    const precoMax = inteiroNaoNegativo(r.precoMax, 0);
    const maxCompras = inteiroNaoNegativo(r.maxCompras, 1);
    const comprados = inteiroNaoNegativo(r.comprados, 0);
    return {
      id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : gerarId(),
      ativa: r.ativa !== false,
      tipo,
      moeda,
      precoMax,
      maxCompras,
      comprados,
      busca: String(r.busca ?? '').trim().slice(0, 60),
      nivelMin: tipo === 'pokemon' ? inteiroNaoNegativo(r.nivelMin, 0) : 0,
      potenciaMin: tipo === 'pokemon' ? inteiroNaoNegativo(r.potenciaMin, 0) : 0,
      soShiny: tipo === 'pokemon' && !!r.soShiny,
      soLendario: tipo === 'pokemon' && !!r.soLendario,
      soP5: tipo === 'pokemon' && !!r.soP5,
      soMega: tipo === 'pokemon' && !!r.soMega,
      soTmAoe: tipo === 'pokemon' && !!r.soTmAoe,
      soTmElemental: tipo === 'pokemon' && !!r.soTmElemental,
      semOutland: tipo === 'pokemon' && !!r.semOutland,
      itemId: tipo === 'item' ? inteiroNaoNegativo(r.itemId, 0) : 0,
      itemNome: tipo === 'item' ? String(r.itemNome ?? '').trim().slice(0, 80) : '',
      qtdMaxPorCompra: tipo === 'item' ? inteiroNaoNegativo(r.qtdMaxPorCompra, 0) : 0,
    };
  }

  function normalizarConfig(raw) {
    const c = raw && typeof raw === 'object' ? raw : {};
    const intervaloBruto = inteiroNaoNegativo(c.intervaloMs, DEFAULT_INTERVALO_MS);
    const intervaloVendaBruto = inteiroNaoNegativo(c.intervaloVendaMs, DEFAULT_INTERVALO_VENDA_MS);
    return {
      versao: 1,
      ativo: !!c.ativo,
      intervaloMs: Math.max(MIN_INTERVALO_MS, intervaloBruto || DEFAULT_INTERVALO_MS),
      goldFloor: inteiroNaoNegativo(c.goldFloor, 0),
      orbFloor: inteiroNaoNegativo(c.orbFloor, 0),
      regras: Array.isArray(c.regras) ? c.regras.map(normalizarRegra) : [],
      vendaAtiva: !!c.vendaAtiva,
      intervaloVendaMs: Math.max(MIN_INTERVALO_VENDA_MS, intervaloVendaBruto || DEFAULT_INTERVALO_VENDA_MS),
      protegerTime: c.protegerTime !== false,
      protegerPvp: c.protegerPvp !== false,
      protegerFavoritos: c.protegerFavoritos !== false,
      protegerShiny: c.protegerShiny !== false,
      protegerLendario: c.protegerLendario !== false,
      regrasVenda: Array.isArray(c.regrasVenda) ? c.regrasVenda.map(normalizarRegraVenda) : [],
    };
  }

  function regraDisponivel(regra) {
    if (!regra || !regra.ativa) return false;
    if (!(Number(regra.precoMax) > 0)) return false;
    if (regra.maxCompras > 0 && regra.comprados >= regra.maxCompras) return false;
    return true;
  }

  function nomeDoAnuncio(anuncio, catalogo = []) {
    if (!anuncio) return 'Anúncio';
    if (anuncio.tipo === 'pokemon') {
      return String(anuncio.ficha?.nome || anuncio.ficha?.speciesId || 'Pokémon');
    }
    const fichaNome = anuncio.ficha?.nome;
    if (fichaNome) return String(fichaNome);
    if (anuncio.itemId != null && Array.isArray(catalogo)) {
      const item = catalogo.find((i) => Number(i.id) === Number(anuncio.itemId));
      if (item?.nome) return String(item.nome);
    }
    return anuncio.itemId != null ? `Item #${anuncio.itemId}` : 'Item';
  }

  function construirPedidoListarPokemon(regra) {
    const r = normalizarRegra(regra);
    return {
      t: 'market.listar',
      tipo: 'pokemon',
      moeda: r.moeda,
      busca: r.busca,
      ordem: 'baratos',
      criterios: [],
      elementos: [],
      tiposUnidos: true,
      categoria: '',
      soShiny: r.soShiny,
      soP5: r.soP5,
      soMega: r.soMega,
      soLendario: r.soLendario,
      soTmElemental: r.soTmElemental,
      soTmAoe: r.soTmAoe,
      semOutland: r.semOutland,
      nivelMin: r.nivelMin > 0 ? String(r.nivelMin) : '',
      nivelMax: '',
      potenciaMin: r.potenciaMin > 0 ? String(r.potenciaMin) : '',
      potenciaMax: '',
      qualidadeMin: '',
      qualidadeMax: '',
      notaMin: '',
      notaMax: '',
      bstMin: '',
      bstMax: '',
      precoMin: '',
      precoMax: String(r.precoMax),
      pagina: 0,
      especieId: 0,
    };
  }

  function construirPedidoConsultaMercado(opcoes = {}) {
    const o = opcoes && typeof opcoes === 'object' ? opcoes : {};
    const moeda = o.moeda === 'orb' ? 'orb' : 'gold';
    const precoMax = inteiroNaoNegativo(o.precoMax, 0);
    const nivelMin = inteiroNaoNegativo(o.nivelMin, 0);
    const potenciaMin = inteiroNaoNegativo(o.potenciaMin, 0);
    const bstMax = inteiroNaoNegativo(o.bstMax, 0);
    const pagina = inteiroNaoNegativo(o.pagina, 0);
    const busca = String(o.busca ?? '').trim().slice(0, 60);
    const ordem = typeof o.ordem === 'string' && o.ordem.trim() ? o.ordem.trim() : 'baratos';
    const elementos = Array.isArray(o.elementos)
      ? o.elementos.map((e) => String(e ?? '').trim()).filter(Boolean)
      : [];
    return {
      t: 'market.listar',
      tipo: 'pokemon',
      moeda,
      busca,
      ordem,
      criterios: [],
      elementos,
      tiposUnidos: true,
      categoria: '',
      soShiny: !!o.soShiny,
      soP5: !!o.soP5,
      soMega: !!o.soMega,
      soLendario: !!o.soLendario,
      soTmElemental: !!o.soTmElemental,
      soTmAoe: !!o.soTmAoe,
      semOutland: !!o.semOutland,
      nivelMin: nivelMin > 0 ? String(nivelMin) : '',
      nivelMax: '',
      potenciaMin: potenciaMin > 0 ? String(potenciaMin) : '',
      potenciaMax: '',
      qualidadeMin: '',
      qualidadeMax: '',
      notaMin: '',
      notaMax: '',
      bstMin: '',
      bstMax: bstMax > 0 ? String(bstMax) : '',
      precoMin: '',
      precoMax: precoMax > 0 ? String(precoMax) : '',
      pagina,
      especieId: 0,
    };
  }

  function construirPedidoListarItem(itemId, moeda) {
    return {
      t: 'market.item',
      itemId: Number(itemId),
      moeda: moeda === 'orb' ? 'orb' : 'gold',
    };
  }

  function construirPedidoResumoItens() {
    return {
      t: 'market.itens',
      elementos: [],
      categoria: '',
    };
  }

  function apartirDe(resumo, moeda) {
    if (!resumo) return null;
    const v = moeda === 'orb' ? resumo.minOrb : resumo.minGold;
    return v == null ? null : Number(v);
  }

  function resolverItensDaRegra(regra, catalogo = [], resumoItens = null) {
    const r = normalizarRegra(regra);
    if (r.tipo !== 'item' || !regraDisponivel(r)) return [];
    const passaResumo = (id) => {
      if (!resumoItens) return true;
      const res = resumoItens[id] ?? resumoItens[String(id)];
      if (!res || !res.anuncios) return false;
      const min = apartirDe(res, r.moeda);
      return min != null && min <= r.precoMax;
    };
    if (r.itemId > 0) {
      return passaResumo(r.itemId) ? [r.itemId] : [];
    }
    const termo = normalizarTexto(r.itemNome || r.busca);
    if (!termo || !Array.isArray(catalogo)) return [];
    const ids = [];
    for (const item of catalogo) {
      const id = Number(item?.id);
      if (!(id > 0)) continue;
      if (normalizarTexto(item.nome).includes(termo) && passaResumo(id)) {
        ids.push(id);
      }
    }
    return ids;
  }

  function anuncioCasaRegra(anuncio, regra, contexto = {}) {
    if (!anuncio || !regraDisponivel(regra)) return false;
    if (anuncio.id == null || anuncio.tipo === 'diamante') return false;
    if (anuncio.estado && anuncio.estado !== 'aberto') return false;

    const meuId = contexto.meuId;
    if (meuId != null && anuncio.vendedorId != null && Number(anuncio.vendedorId) === Number(meuId)) {
      return false;
    }

    const tipoAnuncio = anuncio.tipo === 'pokemon' ? 'pokemon' : 'item';
    if (tipoAnuncio !== regra.tipo) return false;
    if (anuncio.moeda !== regra.moeda) return false;

    const preco = Number(anuncio.preco);
    if (!Number.isFinite(preco) || preco <= 0 || preco > regra.precoMax) return false;

    const ficha = anuncio.ficha && typeof anuncio.ficha === 'object' ? anuncio.ficha : {};

    if (regra.tipo === 'pokemon') {
      if (regra.busca) {
        const alvo = normalizarTexto(regra.busca);
        const campos = [ficha.nome, ficha.speciesId, ficha.apelido].map(normalizarTexto);
        if (!campos.some((c) => c.includes(alvo))) return false;
      }
      if (regra.nivelMin > 0 && (Number(ficha.level) || 0) < regra.nivelMin) return false;
      if (regra.potenciaMin > 0 && (Number(ficha.potencia) || 0) < regra.potenciaMin) return false;
      if (regra.soShiny && !ficha.shiny) return false;
      if (regra.soLendario && !ficha.lendario) return false;
      if (regra.soP5 && (Number(ficha.potencia) || 0) < 5) return false;
      if (regra.soMega && !ficha.mega) return false;
      if (regra.soTmAoe && !ficha.tmAoe) return false;
      if (regra.soTmElemental && !ficha.tmElemental) return false;
      if (regra.semOutland && ficha.outland) return false;
      return true;
    }

    // Item
    if (regra.itemId > 0) {
      return Number(anuncio.itemId) === Number(regra.itemId);
    }
    const termo = normalizarTexto(regra.itemNome || regra.busca);
    if (!termo) return false;
    const nome = normalizarTexto(nomeDoAnuncio(anuncio, contexto.catalogo));
    return nome.includes(termo);
  }

  function calcularCompra(anuncio, regra, contexto = {}) {
    if (!anuncioCasaRegra(anuncio, regra, contexto)) {
      return { ok: false, motivo: 'nao_casa' };
    }
    const moeda = regra.moeda;
    const saldo = Number(moeda === 'orb' ? contexto.orbs : contexto.gold) || 0;
    const floor = Math.max(0, Number(moeda === 'orb' ? contexto.orbFloor : contexto.goldFloor) || 0);
    const disponivel = Math.max(0, Math.floor(saldo) - Math.floor(floor));
    const preco = Number(anuncio.preco);
    const ficha = anuncio.ficha && typeof anuncio.ficha === 'object' ? anuncio.ficha : {};
    const unica = anuncio.tipo === 'pokemon' || !!(ficha.caixaId || ficha.casaId || ficha.bicicletaId);
    const qtdAnuncio = unica ? 1 : Math.max(1, Math.floor(Number(anuncio.qtd) || 1));

    const restanteRegra = regra.maxCompras > 0 ? Math.max(0, regra.maxCompras - regra.comprados) : Infinity;
    if (restanteRegra < 1) {
      return { ok: false, motivo: 'limite_atingido', disponivel, custoMin: preco };
    }

    const maxPorSaldo = Math.floor(disponivel / preco);
    if (maxPorSaldo < 1) {
      return { ok: false, motivo: 'saldo_insuficiente', disponivel, custoMin: preco };
    }

    const maxPorLote = !unica && regra.qtdMaxPorCompra > 0 ? regra.qtdMaxPorCompra : Infinity;
    const qtd = unica ? 1 : Math.min(qtdAnuncio, maxPorSaldo, restanteRegra, maxPorLote);
    if (qtd < 1) {
      return { ok: false, motivo: 'saldo_insuficiente', disponivel, custoMin: preco };
    }

    const agoraServidor = Number(contexto.agoraServidor ?? Date.now());
    const compravelEm = Number(anuncio.compravelEm) || 0;
    const emRetencao = compravelEm > agoraServidor;
    const esperarMs = emRetencao ? Math.max(50, compravelEm - agoraServidor + RETENCAO_BUFFER_MS) : 0;

    return {
      ok: true,
      emRetencao,
      esperarMs,
      compravelEm,
      qtd,
      custo: qtd * preco,
      regraId: regra.id,
      anuncioId: anuncio.id,
      nome: nomeDoAnuncio(anuncio, contexto.catalogo),
      msg: {
        t: 'market.comprar',
        id: anuncio.id,
        qtd,
        preco,
        moeda,
        sorteioUi: 1,
      },
    };
  }

  function escolherCandidatos(linhas, regras, contexto = {}) {
    const prontos = [];
    const retidos = [];
    const bloqueados = [];
    if (!Array.isArray(linhas) || !Array.isArray(regras)) {
      return { prontos, retidos, bloqueados };
    }

    const ordenadas = [...linhas]
      .filter((a) => a && a.id != null)
      .sort((a, b) => (Number(a.preco) || 0) - (Number(b.preco) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0));

    const saldoVirtual = {
      gold: Number(contexto.gold) || 0,
      orb: Number(contexto.orbs) || 0,
    };
    const compradosVirtuais = new Map(regras.map((r) => [r.id, Number(r.comprados) || 0]));
    const ignorar = contexto.ignorarIds instanceof Set ? contexto.ignorarIds : new Set();

    for (const anuncio of ordenadas) {
      if (ignorar.has(anuncio.id)) continue;

      let melhorBloqueio = null;
      for (const regra of regras) {
        const regraVirtual = { ...regra, comprados: compradosVirtuais.get(regra.id) ?? regra.comprados };
        if (!anuncioCasaRegra(anuncio, regraVirtual, contexto)) continue;

        const res = calcularCompra(anuncio, regraVirtual, {
          ...contexto,
          gold: saldoVirtual.gold,
          orbs: saldoVirtual.orb,
        });

        if (res.ok) {
          if (res.emRetencao) {
            retidos.push({ ...res, anuncio, regra });
          } else {
            prontos.push({ ...res, anuncio, regra });
            saldoVirtual[regra.moeda] -= res.custo;
            compradosVirtuais.set(regra.id, regraVirtual.comprados + res.qtd);
          }
          melhorBloqueio = null;
          break;
        } else if (!melhorBloqueio) {
          melhorBloqueio = { ...res, anuncio, regra, nome: nomeDoAnuncio(anuncio, contexto.catalogo) };
        }
      }

      if (melhorBloqueio) bloqueados.push(melhorBloqueio);
    }

    return { prontos, retidos, bloqueados };
  }

  function resumoRegra(regra) {
    const r = normalizarRegra(regra);
    const moedaTxt = r.moeda === 'orb' ? 'gemas' : 'ouro';
    const precoTxt = r.precoMax.toLocaleString('pt-BR') + ' ' + moedaTxt;
    if (r.tipo === 'item') {
      const nome = r.itemNome || r.busca || (r.itemId ? `Item #${r.itemId}` : 'Item');
      const lote = r.qtdMaxPorCompra > 0 ? ` · máx ${r.qtdMaxPorCompra}/compra` : '';
      return `Item: ${nome} ≤ ${precoTxt}${lote}`;
    }
    const partes = [r.busca || 'Qualquer Pokémon'];
    if (r.local === 'colecao') partes.push('Só Coleção');
    else if (r.local === 'depot') partes.push('Só Depot');
    if (r.nivelMin > 0) partes.push(`Nv≥${r.nivelMin}`);
    if (r.potenciaMin > 0) partes.push(`P≥${r.potenciaMin}`);
    if (r.soShiny) partes.push('Shiny');
    if (r.soLendario) partes.push('Lendário');
    if (r.soP5) partes.push('P5');
    if (r.soMega) partes.push('Mega');
    if (r.soTmAoe) partes.push('TM AoE');
    if (r.soTmElemental) partes.push('TM Elem.');
    if (r.semOutland) partes.push('Sem Outland');
    return `${partes.join(' · ')} ≤ ${precoTxt}`;
  }

  function setContemId(colecao, id) {
    if (!colecao || id == null) return false;
    const strId = String(id);
    const numId = Number(id);
    const temNum = Number.isFinite(numId) && String(numId) === strId;
    if (colecao instanceof Set) {
      return colecao.has(id) || colecao.has(strId) || (temNum && colecao.has(numId));
    }
    if (Array.isArray(colecao)) {
      for (const item of colecao) {
        if (item == null) continue;
        if (item === id || String(item) === strId) return true;
      }
    }
    return false;
  }

  function ehPokemonOutland(pk) {
    if (!pk || typeof pk !== 'object') return false;
    if (pk.outland) return true;
    const id = Number(pk.speciesId);
    if (!Number.isFinite(id)) return false;
    return (id >= OUTLAND_POKE_MIN && id < OUTLAND_POKE_MAX)
      || (id >= OUTLAND_POKE_LEGADO_MIN && id < OUTLAND_POKE_LEGADO_MAX);
  }

  function ehPokemonMega(pk) {
    if (!pk || typeof pk !== 'object') return false;
    if (pk.mega) return true;
    const id = Number(pk.speciesId);
    if (Number.isFinite(id) && ((id > MEGA_POKE_BASE && id < MEGA_POKE_MAX) || MEGA2_POKE_IDS.has(id))) {
      return true;
    }
    return /^mega\b/i.test(String(pk.nome || ''));
  }

  function ehPokemonLendario(pk) {
    if (!pk || typeof pk !== 'object') return false;
    if (pk.lendario || pk.mitico) return true;
    const id = Number(pk.speciesId);
    if (!Number.isInteger(id) || id <= 0) return false;
    let dex = id;
    if (MEGA2_POKE_IDS.has(id)) dex = id - MEGA2_POKE_BASE;
    else if (id > MEGA_POKE_BASE && id < MEGA_POKE_MAX) dex = id - MEGA_POKE_BASE;
    return DEX_LENDARIO_OU_MITICO.has(dex);
  }

  function limitar(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function ivsDeSoma(soma) {
    const s = limitar(Math.round(Number(soma) || IV_MIN), IV_MIN, IV_MAX);
    const med = Math.floor(s / IV_STATS);
    const rest = s - med * IV_STATS;
    const ivs = {};
    for (const k of STAT_KEYS) ivs[k] = med;
    for (let i = 0; i < rest; i++) ivs[STAT_KEYS[i % IV_STATS]]++;
    return ivs;
  }

  function basesDe(bases) {
    const b = bases ?? REF_BASE;
    return {
      hp: b.hp ?? b.baseHp ?? REF_BASE.hp,
      atk: b.atk ?? b.baseAtk ?? REF_BASE.atk,
      def: b.def ?? b.baseDef ?? REF_BASE.def,
      spAtk: b.spAtk ?? b.baseSpAtk ?? REF_BASE.spAtk,
      spDef: b.spDef ?? b.baseSpDef ?? REF_BASE.spDef,
      speed: b.speed ?? b.baseSpeed ?? REF_BASE.speed,
    };
  }

  function basesComRefino(esp, bonus) {
    let cru = bonus;
    if (typeof cru === 'string') {
      try { cru = JSON.parse(cru); } catch { cru = null; }
    }
    const ref = {};
    for (const k of STATS_REFINAVEIS) {
      const n = Math.floor(Number(cru?.[k]) || 0);
      ref[k] = n > 0 ? Math.min(9999, n) : 0;
    }
    return {
      hp: (esp?.baseHp ?? esp?.hp ?? REF_BASE.hp) + ref.hp,
      atk: (esp?.baseAtk ?? esp?.atk ?? REF_BASE.atk) + ref.atk,
      def: (esp?.baseDef ?? esp?.def ?? REF_BASE.def) + ref.def,
      spAtk: (esp?.baseSpAtk ?? esp?.spAtk ?? REF_BASE.spAtk) + ref.spAtk,
      spDef: (esp?.baseSpDef ?? esp?.spDef ?? REF_BASE.spDef) + ref.spDef,
      speed: esp?.baseSpeed ?? esp?.speed ?? REF_BASE.speed,
    };
  }

  function somaStatsNascimento({ iv, ivs: ivsRaw, qualidade, potencia, shiny = false, lendario = false, bases }) {
    const b = basesDe(bases);
    const ivs = ivsRaw ?? ivsDeSoma(iv);
    const q = limitar(Number(qualidade) || 1, QUALIDADE_MIN, QUALIDADE_MAX);
    const p = limitar(Math.round(Number(potencia) || POTENCIA_MIN), POTENCIA_MIN, POTENCIA_MAX);
    const mult = (1 + (BONUS_POTENCIA[p - 1] ?? 0)) * (shiny ? MULT_SHINY_STATS : 1) * (lendario ? MULT_LENDARIO_STATS : 1);
    let soma = 0;
    for (const k of STAT_KEYS) {
      soma += Math.round((b[k] + 2 * (Number(ivs[k]) || IV_POR_STAT_MIN)) * (q ** EXPO_QUALIDADE[k]) * mult);
    }
    return soma;
  }

  function limitesForca(bases) {
    const min = somaStatsNascimento({ iv: IV_MIN, qualidade: QUALIDADE_MIN, potencia: POTENCIA_MIN, shiny: false, bases });
    const max = somaStatsNascimento({ iv: IV_MAX, qualidade: QUALIDADE_MAX, potencia: POTENCIA_MAX, shiny: true, bases });
    return { min: Math.max(1, min), max: Math.max(min + 1, max) };
  }

  const LIMITES_FORCA_REF = limitesForca(REF_BASE);

  function scoreForcaRef(params) {
    const soma = somaStatsNascimento(params);
    const { min, max } = LIMITES_FORCA_REF;
    const s = limitar(Number(soma) || min, min, max);
    if (max <= min) return 0;
    const lo = Math.log(min);
    const hi = Math.log(max);
    const bruta = 10 * (Math.log(Math.max(1, s)) - lo) / (hi - lo);
    return limitar(Math.round(limitar(bruta, 0, 10) * 1000) / 10000, 0, 1);
  }

  function limitesScoreEspecie(bases) {
    const b = bases ?? REF_BASE;
    const min = scoreForcaRef({ iv: IV_MIN, qualidade: QUALIDADE_MIN, potencia: POTENCIA_MIN, shiny: false, bases: b });
    const max = scoreForcaRef({ iv: IV_MAX, qualidade: QUALIDADE_MAX, potencia: POTENCIA_MAX, shiny: true, bases: b });
    return { min, max: Math.max(min, max) };
  }

  function notaDeScore(score, limites) {
    const { min, max } = limites;
    const s = limitar(Number(score) || min, min, max);
    if (max <= min) return 0;
    return Math.round(10 * (s - min) / (max - min) * 1000) / 1000;
  }

  function calcularNotaPokemon(pk, esp = null) {
    if (!pk || typeof pk !== 'object') return null;
    if (pk.nota != null && pk.nota !== '' && Number.isFinite(Number(pk.nota))) {
      return Math.round(limitar(Number(pk.nota), 0, 10) * 1000) / 1000;
    }
    const ivBruto = pk.iv ?? pk.ivTotal ?? (
      pk.ivs && typeof pk.ivs === 'object'
        ? Object.values(pk.ivs).reduce((s, v) => s + (Number(v) || 0), 0)
        : null
    );
    if (ivBruto == null || !Number.isFinite(Number(ivBruto))) return null;
    const iv = Math.round(Number(ivBruto));
    const qualidade = Number(pk.quality ?? pk.qualidade) || 1;
    const potencia = limitar(Math.round(Number(pk.potencia) || POTENCIA_MIN), POTENCIA_MIN, POTENCIA_MAX);
    const shiny = !!pk.shiny;
    const basesLimites = esp ? basesDe(esp) : (pk.bases ? basesDe(pk.bases) : REF_BASE);
    const bases = esp ? basesComRefino(esp, pk.refino) : (pk.bases && pk.refino ? basesComRefino(pk.bases, pk.refino) : basesLimites);
    const limitesScore = limitesScoreEspecie(basesLimites);
    const score = scoreForcaRef({ iv, ivs: pk.ivs, qualidade, potencia, shiny, bases });
    let nota = notaDeScore(score, limitesScore);
    if (Array.isArray(esp?.notaAncestrais)) {
      for (const anc of esp.notaAncestrais) {
        if (!anc?.bases) continue;
        const scoreAnc = scoreForcaRef({ iv, ivs: pk.ivs, qualidade, potencia, shiny, bases: anc.bases });
        const notaAnc = notaDeScore(scoreAnc, limitesScoreEspecie(anc.bases));
        const piso = Math.min(10, notaAnc + (Number(anc.passos) || 1) * GANHO_MIN_EVOLUCAO);
        if (piso > nota) nota = piso;
      }
    }
    return Math.round(nota * 1000) / 1000;
  }

  function notaDoPokemon(pk, especiesMap = null) {
    if (!pk || typeof pk !== 'object') return null;
    let esp = null;
    if (especiesMap && typeof especiesMap.get === 'function' && pk.speciesId != null) {
      esp = especiesMap.get(pk.speciesId) ?? especiesMap.get(Number(pk.speciesId)) ?? null;
    }
    return calcularNotaPokemon(pk, esp);
  }

  function nomeDoPokemon(pk) {
    if (!pk || typeof pk !== 'object') return 'Pokémon';
    return String(pk.nome || pk.apelido || pk.speciesId || 'Pokémon');
  }

  function localDoPokemon(pk, colecaoIds = null) {
    if (!pk || typeof pk !== 'object') return 'depot';
    if (pk.slot != null || pk.noTime) return 'equipe';
    if (pk.naColecao || setContemId(colecaoIds, pk.id)) return 'colecao';
    return 'depot';
  }

  function chaveEspeciePokemon(pk) {
    if (!pk || typeof pk !== 'object') return '';
    if (pk.speciesId != null && String(pk.speciesId).trim() !== '') {
      return 'sp:' + normalizarTexto(pk.speciesId);
    }
    return 'nm:' + normalizarTexto(pk.nome || pk.apelido || '');
  }

  function precoMinimoVenda(moeda, contexto = {}) {
    const padrao = moeda === 'orb' ? PRECO_MIN_ORB : PRECO_MIN_GOLD;
    const srv = moeda === 'orb' ? contexto.precoMinOrb : contexto.precoMinGold;
    const n = Number(srv);
    return Number.isFinite(n) && n > 0 ? Math.max(padrao, Math.floor(n)) : padrao;
  }

  function regraVendaDisponivel(regra, contexto = {}) {
    if (!regra || !regra.ativa) return false;
    const moeda = regra.moeda === 'orb' ? 'orb' : 'gold';
    const minPreco = precoMinimoVenda(moeda, contexto);
    if (!(Number(regra.preco) >= minPreco)) return false;
    if (regra.soShiny && moeda !== 'orb') return false;
    if (regra.nivelMax > 0 && regra.nivelMin > 0 && regra.nivelMax < regra.nivelMin) return false;
    if (regra.potenciaMax > 0 && regra.potenciaMin > 0 && regra.potenciaMax < regra.potenciaMin) return false;
    if (regra.maxListagens > 0 && regra.listados >= regra.maxListagens) return false;
    return true;
  }

  function motivoBloqueioPokemonVenda(pk, contexto = {}) {
    if (!pk || typeof pk !== 'object' || pk.id == null) return 'invalido';
    if (contexto.activeId != null && String(pk.id) === String(contexto.activeId)) return 'ativo';
    if (pk.starter) return 'starter';
    if (Number(pk.heldItemId) === XP_SHARE_HELD_ID) return 'xpshare';
    if (pk.skin) return 'skin';
    if (pk.anunciado || setContemId(contexto.anunciadosIds, pk.id)) return 'anunciado';
    if (setContemId(contexto.ignorarPokemonIds, pk.id)) return 'ignorado';

    if (contexto.protegerTime !== false) {
      if (pk.slot != null || pk.noTime || setContemId(contexto.timeIds, pk.id) || setContemId(contexto.casaPostosIds, pk.id)) {
        return 'time';
      }
    }
    if (contexto.protegerPvp !== false) {
      if (pk.pvp || setContemId(contexto.pvpIds, pk.id)) {
        return 'pvp';
      }
    }
    if (contexto.protegerFavoritos !== false) {
      if (
        pk.favorito || pk.locked || pk.coroa
        || setContemId(contexto.favoritosIds, pk.id)
        || setContemId(contexto.vitrineIds, pk.id)
      ) {
        return 'favorito';
      }
    }

    const isentoMinMercado = !!pk.shiny || Number(pk.potencia) === POTENCIA_MAX || ehPokemonLendario(pk);
    if (!isentoMinMercado) {
      const minLevelMercado = contexto.pokemonMinLevel !== undefined
        ? (Number(contexto.pokemonMinLevel) || 0)
        : MERCADO_POKEMON_MIN_LEVEL;
      if (minLevelMercado > 0 && (Number(pk.level) || 0) < minLevelMercado) {
        return 'nivel_min_mercado';
      }
      const minNotaMercado = contexto.pokemonMinNota !== undefined
        ? (Number(contexto.pokemonMinNota) || 0)
        : MERCADO_POKEMON_MIN_NOTA;
      if (minNotaMercado > 0) {
        const nota = notaDoPokemon(pk, contexto.especiesMap);
        if (nota == null || nota < minNotaMercado - 1e-9) {
          return 'nota_min_mercado';
        }
      }
    }

    return null;
  }

  function pokemonCasaRegraVenda(pk, regra, contexto = {}) {
    if (!regraVendaDisponivel(regra, contexto)) return false;
    if (motivoBloqueioPokemonVenda(pk, contexto) !== null) return false;

    const ehShiny = !!pk.shiny;
    const ehLendario = ehPokemonLendario(pk);

    // Filtro de origem (padrão 'todos' olha Coleção + Depot sempre)
    if (regra.local === 'colecao' || regra.local === 'depot') {
      const localAtual = localDoPokemon(pk, contexto.colecaoIds);
      if (localAtual !== regra.local) return false;
    }

    // No protocolo real do pokeidle.io, Pokémon Shiny só pode ser listado em Gemas (orb)
    if (ehShiny && regra.moeda !== 'orb') return false;

    // Proteções globais de Shiny/Lendário bloqueiam regras genéricas; marcar soShiny/soLendario libera explicitamente
    if (ehShiny && contexto.protegerShiny !== false && !regra.soShiny) return false;
    if (ehLendario && contexto.protegerLendario !== false && !regra.soLendario) return false;

    if (regra.busca) {
      const alvo = normalizarTexto(regra.busca);
      const campos = [pk.nome, pk.speciesId, pk.apelido].map(normalizarTexto);
      if (!campos.some((c) => c.includes(alvo))) return false;
    }

    const level = Number(pk.level) || 0;
    const potencia = Number(pk.potencia) || 0;
    if (regra.nivelMin > 0 && level < regra.nivelMin) return false;
    if (regra.nivelMax > 0 && level > regra.nivelMax) return false;
    if (regra.potenciaMin > 0 && potencia < regra.potenciaMin) return false;
    if (regra.potenciaMax > 0 && potencia > regra.potenciaMax) return false;
    if (regra.notaMin > 0) {
      const nota = notaDoPokemon(pk, contexto.especiesMap);
      if (nota == null || nota < regra.notaMin - 1e-9) return false;
    }

    if (regra.soShiny && !ehShiny) return false;
    if (regra.soLendario && !ehLendario) return false;
    if (regra.soP5 && potencia < 5) return false;
    if (regra.soMega && !ehPokemonMega(pk)) return false;
    if (regra.soTmAoe && !(pk.tmAoe || pk.tm_aoe)) return false;
    if (regra.soTmElemental && !(pk.tmElemental || pk.tm_elemental)) return false;
    if (regra.semOutland && ehPokemonOutland(pk)) return false;

    return true;
  }

  function construirPedidoAnunciarPokemon(pk, regra, opcoes = {}) {
    const r = normalizarRegraVenda(regra);
    const dMin = Math.max(MIN_DIAS_ANUNCIO, inteiroNaoNegativo(opcoes.diasMin, MIN_DIAS_ANUNCIO) || MIN_DIAS_ANUNCIO);
    const dMax = Math.max(dMin, inteiroNaoNegativo(opcoes.diasMax, MAX_DIAS_ANUNCIO) || MAX_DIAS_ANUNCIO);
    const dias = Math.min(dMax, Math.max(dMin, r.dias));
    return {
      t: 'market.criar',
      tipo: 'pokemon',
      pokemonId: pk.id,
      casaId: null,
      bicicletaId: null,
      qtd: 1,
      preco: r.preco,
      moeda: r.moeda,
      dias,
      dm: r.dm !== false,
    };
  }

  function pontuacaoReservaPokemon(pk) {
    const pot = Number(pk?.potencia) || 0;
    const iv = Number(pk?.iv ?? pk?.ivTotal ?? 0) || 0;
    const qual = Number(pk?.quality ?? pk?.qualidade ?? 0) || 0;
    const lvl = Number(pk?.level) || 0;
    return pot * 1e6 + iv * 1e3 + qual * 100 + lvl;
  }

  function escolherPokemonsParaListar(pokemons, regrasVenda, contexto = {}) {
    const candidatos = [];
    const bloqueados = [];
    if (!Array.isArray(pokemons) || !Array.isArray(regrasVenda) || !regrasVenda.length) {
      return { candidatos, bloqueados };
    }

    const copiasRestantes = new Map();
    for (const pk of pokemons) {
      if (!pk || pk.id == null) continue;
      const chave = chaveEspeciePokemon(pk);
      if (!chave) continue;
      copiasRestantes.set(chave, (copiasRestantes.get(chave) || 0) + 1);
    }

    // Lista primeiro cópias mais fracas (preservando os melhores quando manterCopias ou maxListagens estiver ativo)
    const ordenados = [...pokemons]
      .filter((pk) => pk && pk.id != null)
      .sort((a, b) => (
        pontuacaoReservaPokemon(a) - pontuacaoReservaPokemon(b)
        || (Number(a.level) || 0) - (Number(b.level) || 0)
        || String(a.id).localeCompare(String(b.id))
      ));

    const listadosVirtuais = new Map(regrasVenda.map((r) => [r.id, Number(r.listados) || 0]));
    const usados = new Set();

    const taxaDiaria = Math.max(0, Number(contexto.taxaDiaria) || 0);
    const goldFloor = Math.max(0, Number(contexto.goldFloor) || 0);
    let goldDisponivel = contexto.gold != null
      ? Math.max(0, Math.floor(Number(contexto.gold) || 0) - Math.floor(goldFloor))
      : Infinity;

    const maxAnuncios = Math.max(0, Math.floor(Number(contexto.maxAnunciosPokemon) || 0));
    let anunciosAtivos = Math.max(0, Math.floor(Number(contexto.anunciosAtivos) || 0));

    for (const pk of ordenados) {
      const idStr = String(pk.id);
      if (usados.has(idStr)) continue;
      const chaveEsp = chaveEspeciePokemon(pk);

      let melhorBloqueio = null;
      for (const regra of regrasVenda) {
        const regraVirtual = { ...regra, listados: listadosVirtuais.get(regra.id) ?? regra.listados };
        if (!pokemonCasaRegraVenda(pk, regraVirtual, contexto)) continue;

        if (regraVirtual.manterCopias > 0 && chaveEsp) {
          const rest = copiasRestantes.get(chaveEsp) || 0;
          if (rest <= regraVirtual.manterCopias) {
            if (!melhorBloqueio) {
              melhorBloqueio = { motivo: 'manter_copias', pokemonId: pk.id, nome: nomeDoPokemon(pk), regraId: regra.id };
            }
            continue;
          }
        }

        if (maxAnuncios > 0 && anunciosAtivos >= maxAnuncios) {
          if (!melhorBloqueio) {
            melhorBloqueio = {
              motivo: 'limite_anuncios',
              pokemonId: pk.id,
              nome: nomeDoPokemon(pk),
              regraId: regra.id,
              maxAnuncios,
            };
          }
          continue;
        }

        const msg = construirPedidoAnunciarPokemon(pk, regraVirtual, {
          diasMin: contexto.diasMin,
          diasMax: contexto.diasMax,
        });
        const taxaGold = taxaDiaria * msg.dias;
        if (taxaGold > 0 && goldDisponivel < taxaGold) {
          if (!melhorBloqueio) {
            melhorBloqueio = {
              motivo: 'saldo_taxa',
              pokemonId: pk.id,
              nome: nomeDoPokemon(pk),
              regraId: regra.id,
              taxaGold,
              disponivel: goldDisponivel,
            };
          }
          continue;
        }

        usados.add(idStr);
        listadosVirtuais.set(regra.id, regraVirtual.listados + 1);
        if (chaveEsp) copiasRestantes.set(chaveEsp, Math.max(0, (copiasRestantes.get(chaveEsp) || 1) - 1));
        if (maxAnuncios > 0) anunciosAtivos++;
        if (taxaGold > 0 && Number.isFinite(goldDisponivel)) goldDisponivel -= taxaGold;

        candidatos.push({
          pokemonId: pk.id,
          nome: nomeDoPokemon(pk),
          level: Number(pk.level) || 0,
          nota: notaDoPokemon(pk, contexto.especiesMap),
          local: localDoPokemon(pk, contexto.colecaoIds),
          moeda: msg.moeda,
          preco: msg.preco,
          dias: msg.dias,
          taxaGold,
          regraId: regra.id,
          pokemon: pk,
          regra: regraVirtual,
          msg,
        });
        melhorBloqueio = null;
        break;
      }

      if (melhorBloqueio) bloqueados.push(melhorBloqueio);
    }

    return { candidatos, bloqueados };
  }

  function resumoRegraVenda(regra) {
    const r = normalizarRegraVenda(regra);
    const moedaTxt = r.moeda === 'orb' ? 'gemas' : 'ouro';
    const precoTxt = r.preco.toLocaleString('pt-BR') + ' ' + moedaTxt;
    const partes = [r.busca || 'Qualquer Pokémon'];
    if (r.local === 'colecao') partes.push('Só Coleção');
    else if (r.local === 'depot') partes.push('Só Depot');
    if (r.nivelMin > 0 && r.nivelMax > 0 && r.nivelMin === r.nivelMax) {
      partes.push(`Nv ${r.nivelMin}`);
    } else if (r.nivelMin > 0 && r.nivelMax > 0) {
      partes.push(`Nv ${r.nivelMin}–${r.nivelMax}`);
    } else if (r.nivelMin > 0) {
      partes.push(`Nv≥${r.nivelMin}`);
    } else if (r.nivelMax > 0) {
      partes.push(`Nv≤${r.nivelMax}`);
    }
    if (r.potenciaMin > 0 && r.potenciaMax > 0 && r.potenciaMin === r.potenciaMax) {
      partes.push(`P${r.potenciaMin}`);
    } else if (r.potenciaMin > 0 && r.potenciaMax > 0) {
      partes.push(`P${r.potenciaMin}–${r.potenciaMax}`);
    } else if (r.potenciaMin > 0) {
      partes.push(`P≥${r.potenciaMin}`);
    } else if (r.potenciaMax > 0) {
      partes.push(`P≤${r.potenciaMax}`);
    }
    if (r.notaMin > 0) partes.push(`Nota≥${String(r.notaMin).replace('.', ',')}`);
    if (r.soShiny) partes.push('Só Shiny');
    if (r.soLendario) partes.push('Só Lendário');
    if (r.soP5) partes.push('P5');
    if (r.soMega) partes.push('Mega');
    if (r.soTmAoe) partes.push('TM AoE');
    if (r.soTmElemental) partes.push('TM Elem.');
    if (r.semOutland) partes.push('Sem Outland');
    if (r.manterCopias > 0) partes.push(`manter ${r.manterCopias}`);
    return `${partes.join(' · ')} → ${precoTxt} (${r.dias}d)`;
  }

  const api = {
    MIN_INTERVALO_MS,
    DEFAULT_INTERVALO_MS,
    MIN_INTERVALO_VENDA_MS,
    DEFAULT_INTERVALO_VENDA_MS,
    DEFAULT_DIAS_ANUNCIO,
    MIN_DIAS_ANUNCIO,
    MAX_DIAS_ANUNCIO,
    PRECO_MIN_GOLD,
    PRECO_MIN_ORB,
    MERCADO_POKEMON_MIN_LEVEL,
    MERCADO_POKEMON_MIN_NOTA,
    XP_SHARE_HELD_ID,
    RETENCAO_BUFFER_MS,
    DEDUPE_TTL_MS,
    normalizarTexto,
    inteiroNaoNegativo,
    decimalNaoNegativo,
    normalizarRegra,
    normalizarRegraVenda,
    normalizarConfig,
    regraDisponivel,
    regraVendaDisponivel,
    precoMinimoVenda,
    ehPokemonOutland,
    ehPokemonMega,
    ehPokemonLendario,
    calcularNotaPokemon,
    notaDoPokemon,
    localDoPokemon,
    nomeDoPokemon,
    nomeDoAnuncio,
    construirPedidoListarPokemon,
    construirPedidoConsultaMercado,
    construirPedidoListarItem,
    construirPedidoResumoItens,
    construirPedidoAnunciarPokemon,
    apartirDe,
    resolverItensDaRegra,
    anuncioCasaRegra,
    calcularCompra,
    escolherCandidatos,
    motivoBloqueioPokemonVenda,
    pokemonCasaRegraVenda,
    escolherPokemonsParaListar,
    resumoRegra,
    resumoRegraVenda,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    const ns = (globalThis.__pokeidleRmtAuto ??= {});
    ns.core = api;
  }
})();
