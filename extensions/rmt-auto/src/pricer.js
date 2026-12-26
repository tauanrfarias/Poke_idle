(() => {
  'use strict';

  const QUALIDADE_MIN = 0.8;
  const QUALIDADE_MAX = 1.8;
  const POTENCIA_MIN = 1;
  const POTENCIA_MAX = 5;
  const BONUS_POTENCIA = Object.freeze([0, 0.05, 0.1, 0.25, 1]);
  const IV_POR_STAT_MIN = 1;
  const IV_POR_STAT_MAX = 32;
  const IV_STATS = 6;
  const IV_MIN = IV_STATS * IV_POR_STAT_MIN;
  const IV_MAX = IV_STATS * IV_POR_STAT_MAX;
  const STAT_KEYS = Object.freeze(['hp', 'atk', 'def', 'spAtk', 'spDef', 'speed']);
  const STAT_ALIASES = Object.freeze({
    hp: ['hp', 'vida'],
    atk: ['atk', 'attack', 'ataque'],
    def: ['def', 'defense', 'defesa'],
    spAtk: ['spAtk', 'sp_atk', 'spa', 'spatk'],
    spDef: ['spDef', 'sp_def', 'spd', 'spdef'],
    speed: ['speed', 'spe', 'vel', 'velocidade'],
  });

  const PESOS_PADRAO = Object.freeze({
    qualidade: 0.28,
    potencia: 0.26,
    ivs: 0.26,
    xp: 0.20,
  });
  const FATOR_FALTANTE_PADRAO = 0.95;

  const FAIXAS_SIMILARIDADE = Object.freeze([
    Object.freeze({ id: 'faixa85', minSimilaridade: 0.85, minPct: 85, rotulo: 'Idêntico / ≥85%' }),
    Object.freeze({ id: 'faixa50', minSimilaridade: 0.50, minPct: 50, rotulo: 'Até 50% parecido' }),
    Object.freeze({ id: 'faixa20', minSimilaridade: 0.20, minPct: 20, rotulo: 'Até 20% parecido' }),
  ]);

  const CACHE_TTL_MS = 180000;
  const CACHE_MAX_ANUNCIOS = 1500;
  const CACHE_MAX_CONSULTAS = 128;
  const MAX_COMPARAVEIS = 20;
  const MAX_PAGINAS_LIMITE = 3;

  const SPAN_QUALIDADE = QUALIDADE_MAX - QUALIDADE_MIN;
  const SPAN_POTENCIA = POTENCIA_MAX - POTENCIA_MIN;
  const SPAN_IV_TOTAL = IV_MAX - IV_MIN;
  const SPAN_IV_STAT = IV_POR_STAT_MAX - IV_POR_STAT_MIN;
  const RE_NAO_ASCII = /[^\x00-\x7f]/;
  const RE_DIACRITICOS = /[\u0300-\u036f]/g;
  const RE_ESPACOS = /\s+/g;
  const RE_ESPACO_EXTRA = /[\t\n\r\f\v]|  /;
  const RE_DIGITOS = /^\d+$/;
  const EMPTY_F64 = new Float64Array(0);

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

  function normalizarTexto(valor) {
    if (valor == null) return '';
    let s = typeof valor === 'string' ? valor : String(valor);
    if (!s) return '';
    if (RE_NAO_ASCII.test(s)) {
      s = s.normalize('NFD').replace(RE_DIACRITICOS, '');
    }
    s = s.trim().toLowerCase();
    return RE_ESPACO_EXTRA.test(s) ? s.replace(RE_ESPACOS, ' ') : s;
  }

  function trimIdRapido(rawId) {
    if (typeof rawId === 'string') {
      const len = rawId.length;
      if (len === 0) return '';
      if (rawId.charCodeAt(0) > 32 && rawId.charCodeAt(len - 1) > 32) return rawId;
      return rawId.trim();
    }
    return String(rawId).trim();
  }

  function limitar(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function parseNumero(valor) {
    if (typeof valor === 'number') {
      return Number.isFinite(valor) ? valor : null;
    }
    if (valor == null || typeof valor === 'boolean') return null;
    let s = String(valor).trim();
    if (!s) return null;
    s = s.replace(/[\s_%]/g, '');
    if (!s) return null;
    const temVirgula = s.includes(',');
    const temPonto = s.includes('.');
    if (temVirgula && temPonto) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (temVirgula) {
      const partes = s.split(',');
      if (partes.length === 2 && partes[1].length <= 4) {
        s = partes[0] + '.' + partes[1];
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (temPonto) {
      const partes = s.split('.');
      if (partes.length > 2) {
        s = s.replace(/\./g, '');
      }
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function normalizarMoeda(valor) {
    if (valor === 'gold' || valor === 'orb') return valor;
    if (valor == null) return null;
    const t = normalizarTexto(valor);
    if (t === 'orb' || t === 'orbs' || t === 'gema' || t === 'gemas') return 'orb';
    if (t === 'gold' || t === 'ouro' || t === 'ouros') return 'gold';
    return null;
  }

  function parsePotencia(valor) {
    if (typeof valor === 'number') {
      return Number.isFinite(valor) ? valor : null;
    }
    if (valor == null || typeof valor === 'boolean') return null;
    const s = String(valor).trim();
    if (!s) return null;
    const m = /^p\s*(\d+)$/i.exec(s);
    if (m) return Number(m[1]);
    return parseNumero(s);
  }

  function ehPokemonOutlandCampos(flag, id, nome) {
    if (flag) return true;
    if (id != null && Number.isFinite(id) && (
      (id >= OUTLAND_POKE_MIN && id < OUTLAND_POKE_MAX)
      || (id >= OUTLAND_POKE_LEGADO_MIN && id < OUTLAND_POKE_LEGADO_MAX)
    )) {
      return true;
    }
    if (nome && nome.length >= 7) {
      const c0 = nome.charCodeAt(0);
      if (c0 === 79 || c0 === 111) return /^outland\b/i.test(nome);
    }
    return false;
  }

  function ehPokemonMegaCampos(flag, id, nome) {
    if (flag) return true;
    if (id != null && Number.isFinite(id) && ((id > MEGA_POKE_BASE && id < MEGA_POKE_MAX) || MEGA2_POKE_IDS.has(id))) {
      return true;
    }
    if (nome && nome.length >= 4) {
      const c0 = nome.charCodeAt(0);
      if (c0 === 77 || c0 === 109) return /^mega\b/i.test(nome);
    }
    return false;
  }

  function ehPokemonLendarioCampos(flag, id) {
    if (flag) return true;
    if (id == null || !Number.isInteger(id) || id <= 0) return false;
    let dex = id;
    if (MEGA2_POKE_IDS.has(id)) dex = id - MEGA2_POKE_BASE;
    else if (id > MEGA_POKE_BASE && id < MEGA_POKE_MAX) dex = id - MEGA_POKE_BASE;
    return DEX_LENDARIO_OU_MITICO.has(dex);
  }

  function ehPokemonOutland(pk) {
    if (!pk || typeof pk !== 'object') return false;
    return ehPokemonOutlandCampos(!!pk.outland, Number(pk.speciesId), String(pk.nome || ''));
  }

  function ehPokemonMega(pk) {
    if (!pk || typeof pk !== 'object') return false;
    return ehPokemonMegaCampos(!!pk.mega, Number(pk.speciesId), String(pk.nome || ''));
  }

  function ehPokemonLendario(pk) {
    if (!pk || typeof pk !== 'object') return false;
    return ehPokemonLendarioCampos(!!(pk.lendario || pk.mitico), Number(pk.speciesId));
  }

  function xpBaseNivel(level) {
    const lvl = Number(level);
    if (!Number.isFinite(lvl) || lvl <= 0) return 0;
    return Math.pow(lvl, 3) * 10;
  }

  function calcularXpEfetivoCampos(level, xp, xpTotal, xpProximo, xpPct, xpPctEhPorcento) {
    if (xpTotal != null && xpTotal > 0) {
      return Math.round(xpTotal);
    }

    const temNivel = level != null && level > 0;
    const xpVal = xp != null && xp >= 0 ? xp : null;

    if (temNivel) {
      const base = level * level * level * 10;
      const proxLvl = level + 1;
      const proxBase = proxLvl * proxLvl * proxLvl * 10;
      const delta = proxBase - base > 1 ? (proxBase - base) : 1;
      let intra = 0;

      if (xpProximo != null && xpProximo > 0 && xpVal != null && xpVal > 0) {
        const frac = limitar(xpVal / xpProximo, 0, 0.9999);
        intra = frac * delta;
      } else if (xpPct != null && xpPct > 0) {
        const frac = limitar((xpPctEhPorcento || xpPct > 1) ? xpPct / 100 : xpPct, 0, 0.9999);
        intra = frac * delta;
      } else if (xpVal != null && xpVal > 0) {
        const limiteLinear = delta * 0.8;
        if (xpVal <= limiteLinear) {
          intra = xpVal;
        } else {
          const excesso = xpVal - limiteLinear;
          intra = limiteLinear + (delta * 0.199) * (excesso / (excesso + delta));
        }
      }

      return Math.round(base + intra);
    }

    if (xpVal != null && xpVal > 0) {
      return Math.round(xpVal);
    }

    return null;
  }

  function calcularXpEfetivo({ level, xp, xpTotal, xpProximo, xpPct, xpPctEhPorcento }) {
    return calcularXpEfetivoCampos(level, xp, xpTotal, xpProximo, xpPct, xpPctEhPorcento);
  }

  function extrairIvsDetalhados(src) {
    const ivsBruto = src?.ivs && typeof src.ivs === 'object' ? src.ivs : null;

    if (ivsBruto && !Array.isArray(ivsBruto)) {
      // Caminho rápido para o formato padrão { hp, atk, def, spAtk, spDef, speed } numérico
      const hp = ivsBruto.hp;
      const atk = ivsBruto.atk;
      const def = ivsBruto.def;
      const spAtk = ivsBruto.spAtk;
      const spDef = ivsBruto.spDef;
      const speed = ivsBruto.speed;
      if (
        typeof hp === 'number' && Number.isFinite(hp) && hp >= 0
        && typeof atk === 'number' && Number.isFinite(atk) && atk >= 0
        && typeof def === 'number' && Number.isFinite(def) && def >= 0
        && typeof spAtk === 'number' && Number.isFinite(spAtk) && spAtk >= 0
        && typeof spDef === 'number' && Number.isFinite(spDef) && spDef >= 0
        && typeof speed === 'number' && Number.isFinite(speed) && speed >= 0
      ) {
        const cHp = limitar(Math.round(hp), IV_POR_STAT_MIN, IV_POR_STAT_MAX);
        const cAtk = limitar(Math.round(atk), IV_POR_STAT_MIN, IV_POR_STAT_MAX);
        const cDef = limitar(Math.round(def), IV_POR_STAT_MIN, IV_POR_STAT_MAX);
        const cSpAtk = limitar(Math.round(spAtk), IV_POR_STAT_MIN, IV_POR_STAT_MAX);
        const cSpDef = limitar(Math.round(spDef), IV_POR_STAT_MIN, IV_POR_STAT_MAX);
        const cSpeed = limitar(Math.round(speed), IV_POR_STAT_MIN, IV_POR_STAT_MAX);
        return {
          ivs: { hp: cHp, atk: cAtk, def: cDef, spAtk: cSpAtk, spDef: cSpDef, speed: cSpeed },
          ivTotal: cHp + cAtk + cDef + cSpAtk + cSpDef + cSpeed,
          temIvsDetalhados: true,
        };
      }
    }

    const resultado = {};
    let encontrados = 0;

    if (Array.isArray(ivsBruto) && ivsBruto.length === IV_STATS) {
      let soma = 0;
      for (let i = 0; i < IV_STATS; i++) {
        const n = parseNumero(ivsBruto[i]);
        if (n != null && n >= 0) {
          const val = limitar(Math.round(n), IV_POR_STAT_MIN, IV_POR_STAT_MAX);
          resultado[STAT_KEYS[i]] = val;
          soma += val;
          encontrados++;
        }
      }
      if (encontrados === IV_STATS) {
        return { ivs: resultado, ivTotal: soma, temIvsDetalhados: true };
      }
      return { ivs: null, ivTotal: null, temIvsDetalhados: false };
    }

    let ivsLowerMap = null;
    const obterLowerMap = () => {
      if (ivsLowerMap) return ivsLowerMap;
      ivsLowerMap = new Map();
      for (const [key, val] of Object.entries(ivsBruto)) {
        const kl = String(key).toLowerCase().trim();
        if (!ivsLowerMap.has(kl)) ivsLowerMap.set(kl, val);
      }
      return ivsLowerMap;
    };

    let soma = 0;
    for (let i = 0; i < IV_STATS; i++) {
      const k = STAT_KEYS[i];
      let valor = null;
      if (ivsBruto) {
        const aliases = STAT_ALIASES[k];
        for (let j = 0; j < aliases.length; j++) {
          const alias = aliases[j];
          const rawVal = ivsBruto[alias];
          if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
            const n = parseNumero(rawVal);
            if (n != null && n >= 0) {
              valor = n;
              break;
            }
          }
        }
        if (valor == null) {
          const lm = obterLowerMap();
          for (let j = 0; j < aliases.length; j++) {
            const rawVal = lm.get(aliases[j].toLowerCase());
            if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
              const n = parseNumero(rawVal);
              if (n != null && n >= 0) {
                valor = n;
                break;
              }
            }
          }
        }
      }
      if (valor == null) {
        const flatKey = 'iv' + k.charAt(0).toUpperCase() + k.slice(1);
        const flatVal = src?.[flatKey];
        if (flatVal !== undefined && flatVal !== null && flatVal !== '') {
          const n = parseNumero(flatVal);
          if (n != null && n >= 0) valor = n;
        }
      }
      if (valor != null) {
        const clamped = limitar(Math.round(valor), IV_POR_STAT_MIN, IV_POR_STAT_MAX);
        resultado[k] = clamped;
        soma += clamped;
        encontrados++;
      }
    }

    if (encontrados === IV_STATS) {
      return { ivs: resultado, ivTotal: soma, temIvsDetalhados: true };
    }
    return { ivs: null, ivTotal: null, temIvsDetalhados: false };
  }

  function normalizarAlvo(raw) {
    if (raw && raw.__normAlvo === true) return raw;
    const baseObj = raw && typeof raw === 'object' ? raw : {};
    const src = baseObj.ficha && typeof baseObj.ficha === 'object' ? baseObj.ficha : baseObj;

    // Espécie e nome
    const speciesRaw = src.speciesId ?? src.especieId ?? src.pokeId ?? src.species ?? null;
    let speciesId = null;
    let speciesIdNum = null;
    let speciesIdNorm = '';
    if (typeof speciesRaw === 'number') {
      if (Number.isInteger(speciesRaw) && speciesRaw > 0) {
        speciesId = speciesRaw;
        speciesIdNum = speciesRaw;
        speciesIdNorm = String(speciesRaw);
      } else if (Number.isFinite(speciesRaw)) {
        speciesId = String(speciesRaw);
        speciesIdNorm = speciesId;
      }
    } else if (speciesRaw != null) {
      const spStr = String(speciesRaw).trim();
      if (spStr !== '') {
        const spNum = Number(spStr);
        if (RE_DIGITOS.test(spStr) && Number.isInteger(spNum) && spNum > 0) {
          speciesId = spNum;
          speciesIdNum = spNum;
          speciesIdNorm = String(spNum);
        } else {
          speciesId = spStr;
          speciesIdNorm = normalizarTexto(spStr);
        }
      }
    }

    const nomeBruto = src.nome ?? src.name ?? (speciesIdNum == null && typeof speciesId === 'string' ? speciesId : '') ?? '';
    const apelido = src.apelido != null ? String(src.apelido).trim() : '';
    const nome = typeof nomeBruto === 'string' && nomeBruto
      ? nomeBruto.trim()
      : String(nomeBruto || apelido || '').trim();
    const nomeNorm = normalizarTexto(nome);

    // Qualidade (aceita decimal 0.8..1.8 ou percentual 80..180)
    const qualBruto = parseNumero(src.qualidade ?? src.quality ?? src.qual);
    let qualidade = null;
    let temQualidade = false;
    if (qualBruto != null && qualBruto > 0) {
      const qAjustada = qualBruto > 10 ? qualBruto / 100 : qualBruto;
      qualidade = Math.round(limitar(qAjustada, QUALIDADE_MIN, QUALIDADE_MAX) * 10000) / 10000;
      temQualidade = true;
    }

    // Potência (1..5; aceita também strings como "P5")
    const potBruto = parsePotencia(src.potencia ?? src.pot ?? src.power);
    let potencia = null;
    let temPotencia = false;
    if (potBruto != null && potBruto > 0) {
      potencia = limitar(Math.round(potBruto), POTENCIA_MIN, POTENCIA_MAX);
      temPotencia = true;
    }

    // IVs detalhados e/ou soma total
    const det = extrairIvsDetalhados(src);
    const ivs = det.ivs;
    let ivTotal = det.ivTotal;
    const temIvsDetalhados = det.temIvsDetalhados;
    let temIv = temIvsDetalhados;
    if (!temIv) {
      const ivBruto = parseNumero(src.ivTotal ?? src.iv ?? src.ivsTotal);
      if (ivBruto != null && ivBruto > 0) {
        ivTotal = limitar(Math.round(ivBruto), IV_MIN, IV_MAX);
        temIv = true;
      }
    }

    // Nível e XP contínuo
    const lvlBruto = parseNumero(src.level ?? src.nivel);
    const level = lvlBruto != null && lvlBruto > 0 ? Math.floor(lvlBruto) : 0;
    const xpBruto = parseNumero(src.xp ?? src.exp ?? src.xpAtual);
    const xp = xpBruto != null && xpBruto >= 0 ? Math.floor(xpBruto) : 0;
    const xpTotalBruto = src.xpTotal != null ? parseNumero(src.xpTotal) : null;
    const xpTotal = xpTotalBruto != null && xpTotalBruto > 0 ? Math.floor(xpTotalBruto) : null;
    const xpProxRaw = src.xpProximo ?? src.xpNext ?? src.xpMax;
    const xpProxBruto = xpProxRaw != null ? parseNumero(xpProxRaw) : null;
    const xpProximo = xpProxBruto != null && xpProxBruto > 0 ? Math.floor(xpProxBruto) : null;
    const xpPctBruto = src.xpPct != null ? parseNumero(src.xpPct) : null;
    const xpPct = xpPctBruto != null && xpPctBruto >= 0 ? xpPctBruto : null;
    const xpPctEhPorcento = typeof src.xpPct === 'string' && src.xpPct.includes('%');

    const xpEfetivo = calcularXpEfetivoCampos(
      level > 0 ? level : null,
      xpBruto != null && xpBruto >= 0 ? xp : null,
      xpTotal,
      xpProximo,
      xpPct,
      xpPctEhPorcento,
    );
    const temXp = xpEfetivo != null;

    // Variantes e metadados (sem alocação de cópia rasa)
    const shiny = !!src.shiny;
    const mega = ehPokemonMegaCampos(!!src.mega, speciesIdNum, nome);
    const lendario = ehPokemonLendarioCampos(!!(src.lendario || src.mitico), speciesIdNum);
    const lendarioExplicito = src.lendario !== undefined || src.mitico !== undefined;
    const outland = ehPokemonOutlandCampos(!!src.outland, speciesIdNum, nome);
    const tmAoe = !!(src.tmAoe || src.tm_aoe);
    const tmElemental = !!(src.tmElemental || src.tm_elemental);

    const notaBruta = src.nota != null ? parseNumero(src.nota) : null;
    const nota = notaBruta != null && notaBruta >= 0
      ? Math.round(limitar(notaBruta, 0, 10) * 1000) / 1000
      : null;

    return {
      __normAlvo: true,
      id: src.id ?? baseObj.pokemonId ?? null,
      speciesId,
      speciesIdNum,
      speciesIdNorm,
      nome,
      nomeNorm,
      apelido,
      level,
      xp,
      xpTotal,
      xpProximo,
      xpPct,
      xpEfetivo,
      temXp,
      qualidade,
      temQualidade,
      potencia,
      temPotencia,
      ivTotal,
      ivs,
      temIv,
      temIvsDetalhados,
      shiny,
      lendario,
      lendarioExplicito,
      mega,
      outland,
      tmAoe,
      tmElemental,
      nota,
      refino: src.refino ?? null,
    };
  }

  function normalizarAnuncio(anuncio, moedaPadrao = null) {
    if (!anuncio || typeof anuncio !== 'object') return null;
    if (anuncio.__normAnuncio === true) {
      if (anuncio.moeda != null || moedaPadrao == null) return anuncio;
      const mPad = normalizarMoeda(moedaPadrao);
      return mPad ? { ...anuncio, moeda: mPad } : anuncio;
    }

    const tipo = anuncio.tipo === 'pokemon' ? 'pokemon' : String(anuncio.tipo || 'item');
    const moeda = normalizarMoeda(anuncio.moeda) ?? normalizarMoeda(moedaPadrao);
    const precoBruto = parseNumero(anuncio.preco);
    const preco = precoBruto != null && precoBruto > 0 ? Math.round(precoBruto) : 0;
    const estadoBruto = anuncio.estado;
    const estado = estadoBruto === 'aberto'
      ? 'aberto'
      : (estadoBruto != null && String(estadoBruto).trim() !== '' ? String(estadoBruto).trim() : 'aberto');
    const vendedorNum = parseNumero(anuncio.vendedorId);
    const vendedorId = vendedorNum != null ? vendedorNum : null;
    const compravelEm = Math.max(0, Math.floor(Number(anuncio.compravelEm) || 0));
    const fichaBruta = anuncio.ficha && typeof anuncio.ficha === 'object' ? anuncio.ficha : anuncio;
    const ficha = tipo === 'pokemon' ? normalizarAlvo(fichaBruta) : null;

    return {
      __normAnuncio: true,
      id: anuncio.id ?? null,
      tipo,
      moeda,
      preco,
      estado,
      vendedorId,
      compravelEm,
      ficha,
      bruto: anuncio,
    };
  }

  function pareceAnuncio(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (obj.__normAnuncio === true) return true;
    return 'preco' in obj || 'tipo' in obj || (obj.ficha != null && typeof obj.ficha === 'object');
  }

  function mesmaEspecieEVariante(a, b, respeitarVariante = true) {
    if (!a || !b) return false;

    // Correspondência estrita de espécie / nome
    if (a.speciesIdNum != null && b.speciesIdNum != null) {
      if (a.speciesIdNum !== b.speciesIdNum) return false;
    } else if (a.nomeNorm && b.nomeNorm) {
      if (a.nomeNorm !== b.nomeNorm) return false;
    } else if (a.speciesIdNorm && b.speciesIdNorm) {
      if (a.speciesIdNorm !== b.speciesIdNorm) return false;
    } else if (a.nomeNorm && b.speciesIdNorm && b.speciesIdNum == null) {
      if (a.nomeNorm !== b.speciesIdNorm) return false;
    } else if (b.nomeNorm && a.speciesIdNorm && a.speciesIdNum == null) {
      if (b.nomeNorm !== a.speciesIdNorm) return false;
    } else {
      return false;
    }

    if (respeitarVariante) {
      if (a.shiny !== b.shiny) return false;
      if (a.mega !== b.mega) return false;
      if (a.outland !== b.outland) return false;
      if (a.lendario !== b.lendario) {
        const ambosComId = a.speciesIdNum != null && b.speciesIdNum != null;
        if (a.lendarioExplicito || b.lendarioExplicito || ambosComId) {
          return false;
        }
      }
    }

    return true;
  }

  function mesmoPokemon(alvo, candidato, opcoes = {}) {
    if (!alvo || !candidato) return false;
    const a = normalizarAlvo(alvo);
    let b = null;

    if (pareceAnuncio(candidato)) {
      const an = normalizarAnuncio(candidato);
      if (!an || an.tipo !== 'pokemon' || !(an.preco > 0)) return false;
      if (an.estado && an.estado !== 'aberto') return false;
      if (opcoes.meuId != null && an.vendedorId != null && Number(an.vendedorId) === Number(opcoes.meuId)) {
        return false;
      }
      b = an.ficha;
    } else {
      b = normalizarAlvo(candidato);
    }

    return mesmaEspecieEVariante(a, b, opcoes.respeitarVariante !== false);
  }

  function simQualidade(a, b) {
    if (!a.temQualidade || !b.temQualidade) return null;
    if (a.qualidade === b.qualidade) return 1;
    const span = QUALIDADE_MAX - QUALIDADE_MIN;
    return 1 - limitar(Math.abs(a.qualidade - b.qualidade) / span, 0, 1);
  }

  function simPotencia(a, b) {
    if (!a.temPotencia || !b.temPotencia) return null;
    if (a.potencia === b.potencia) return 1;
    const rankSim = 1 - limitar(Math.abs(a.potencia - b.potencia) / (POTENCIA_MAX - POTENCIA_MIN), 0, 1);
    const bonusA = BONUS_POTENCIA[a.potencia - 1] ?? 0;
    const bonusB = BONUS_POTENCIA[b.potencia - 1] ?? 0;
    const bonusSim = 1 - limitar(Math.abs(bonusA - bonusB) / 1.0, 0, 1);
    return 0.5 * rankSim + 0.5 * bonusSim;
  }

  function simIvs(a, b) {
    if (!a.temIv || !b.temIv) return null;
    const spanSoma = IV_MAX - IV_MIN;
    const simSoma = 1 - limitar(Math.abs(a.ivTotal - b.ivTotal) / spanSoma, 0, 1);

    if (a.temIvsDetalhados && b.temIvsDetalhados) {
      const spanStat = IV_POR_STAT_MAX - IV_POR_STAT_MIN;
      let somaDiff = 0;
      for (const k of STAT_KEYS) {
        somaDiff += Math.abs(a.ivs[k] - b.ivs[k]) / spanStat;
      }
      const simStats = 1 - limitar(somaDiff / IV_STATS, 0, 1);
      if (simStats === 1 && simSoma === 1) return 1;
      return 0.6 * simStats + 0.4 * simSoma;
    }

    return simSoma;
  }

  function simXp(a, b) {
    if (!a.temXp || !b.temXp) return null;
    if (a.xpEfetivo === b.xpEfetivo) return 1;
    const x1 = Math.max(0, a.xpEfetivo);
    const x2 = Math.max(0, b.xpEfetivo);
    const hi = Math.max(x1, x2);
    const lo = Math.min(x1, x2);
    const ratioSim = hi > 0 ? limitar(lo / hi, 0, 1) : 1;
    const log1 = Math.log10(x1 + 10);
    const log2 = Math.log10(x2 + 10);
    const logSim = 1 - limitar(Math.abs(log1 - log2) / 2.5, 0, 1);
    return 0.55 * ratioSim + 0.45 * logSim;
  }

  function resolverPesos(pesosCustom) {
    const p = pesosCustom && typeof pesosCustom === 'object' ? pesosCustom : {};
    const ler = (k) => {
      const n = Number(p[k]);
      return Number.isFinite(n) && n >= 0 ? n : PESOS_PADRAO[k];
    };
    return {
      qualidade: ler('qualidade'),
      potencia: ler('potencia'),
      ivs: ler('ivs'),
      xp: ler('xp'),
    };
  }

  function calcularSimilaridade(alvo, candidato, opcoes = {}) {
    const a = normalizarAlvo(alvo);
    const b = pareceAnuncio(candidato)
      ? normalizarAnuncio(candidato)?.ficha
      : normalizarAlvo(candidato);

    const pesosBase = resolverPesos(opcoes.pesos);
    const fatorFaltante = Number.isFinite(Number(opcoes.fatorFaltante))
      ? limitar(Number(opcoes.fatorFaltante), 0.5, 1)
      : FATOR_FALTANTE_PADRAO;

    const detalhes = {
      qualidade: b ? simQualidade(a, b) : null,
      potencia: b ? simPotencia(a, b) : null,
      ivs: b ? simIvs(a, b) : null,
      xp: b ? simXp(a, b) : null,
    };

    const chaves = ['qualidade', 'potencia', 'ivs', 'xp'];
    const camposComparados = [];
    let somaPesosAtivos = 0;
    let camposFaltantes = 0;

    for (const k of chaves) {
      if (!(pesosBase[k] > 0)) continue;
      if (detalhes[k] != null) {
        camposComparados.push(k);
        somaPesosAtivos += pesosBase[k];
      } else {
        camposFaltantes++;
      }
    }

    const pesosUsados = { qualidade: 0, potencia: 0, ivs: 0, xp: 0 };
    if (camposComparados.length === 0 || somaPesosAtivos <= 0) {
      return {
        score: 0,
        percentual: 0,
        detalhes,
        pesosUsados,
        camposComparados,
      };
    }

    let somaPonderada = 0;
    let todosExatos = true;
    for (const k of camposComparados) {
      const w = pesosBase[k] / somaPesosAtivos;
      pesosUsados[k] = Math.round(w * 1e6) / 1e6;
      somaPonderada += w * detalhes[k];
      if (detalhes[k] !== 1) todosExatos = false;
    }

    const penalidade = camposFaltantes > 0 ? Math.pow(fatorFaltante, camposFaltantes) : 1;
    let score = (todosExatos && camposFaltantes === 0)
      ? 1
      : limitar(somaPonderada * penalidade, 0, 1);
    score = Math.round(score * 1e6) / 1e6;

    const detalhesArredondados = {
      qualidade: detalhes.qualidade != null ? Math.round(detalhes.qualidade * 1e6) / 1e6 : null,
      potencia: detalhes.potencia != null ? Math.round(detalhes.potencia * 1e6) / 1e6 : null,
      ivs: detalhes.ivs != null ? Math.round(detalhes.ivs * 1e6) / 1e6 : null,
      xp: detalhes.xp != null ? Math.round(detalhes.xp * 1e6) / 1e6 : null,
    };

    return {
      score,
      percentual: Math.round(score * 1000) / 10,
      detalhes: detalhesArredondados,
      pesosUsados,
      camposComparados,
    };
  }

  function quantilOrdenado(arr, p) {
    const n = arr.length;
    if (n === 0) return null;
    if (n === 1) return arr[0];
    const pos = limitar(p, 0, 1) * (n - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    if (lo === hi) return arr[lo];
    const frac = pos - lo;
    return arr[lo] + frac * (arr[hi] - arr[lo]);
  }

  function calcularLimitesOutlierOrdenado(precosOrd) {
    const n = precosOrd.length;
    if (n < 4) return null;
    const q1 = quantilOrdenado(precosOrd, 0.25);
    const mediana = quantilOrdenado(precosOrd, 0.5);
    const q3 = quantilOrdenado(precosOrd, 0.75);
    const iqr = q3 - q1;

    let limiteInf;
    let limiteSup;
    if (iqr <= 0) {
      limiteInf = mediana > 0 ? mediana / 3.5 : 0;
      limiteSup = mediana > 0 ? mediana * 3.5 : Infinity;
    } else {
      limiteInf = Math.max(0, q1 - 1.5 * iqr);
      limiteSup = q3 + 1.5 * iqr;
      if (mediana > 0) {
        // Evita falsos positivos em variações pequenas ao redor da mediana (ex.: [10000,10000,10000,10500])
        limiteInf = Math.min(limiteInf, mediana * 0.8);
        limiteSup = Math.max(limiteSup, mediana * 1.25);
        // Se Q3 foi contaminado por outlier extremo superior, protege teto e piso
        if (q3 > mediana * 10) {
          limiteSup = Math.min(limiteSup, mediana * 10);
          limiteInf = Math.max(limiteInf, mediana / 10);
        }
      }
    }

    return { limiteInf, limiteSup, mediana };
  }

  function filtrarOutliers(itens) {
    const n = itens.length;
    if (n < 4) return itens;
    const precos = new Float64Array(n);
    for (let i = 0; i < n; i++) precos[i] = itens[i].preco;
    precos.sort();
    const limites = calcularLimitesOutlierOrdenado(precos);
    if (!limites) return itens;
    const { limiteInf, limiteSup, mediana } = limites;

    const filtrados = [];
    for (let i = 0; i < n; i++) {
      const it = itens[i];
      if (it.preco >= limiteInf && it.preco <= limiteSup) filtrados.push(it);
    }
    if (filtrados.length > 0) return filtrados;

    // Fallback seguro: nunca devolve lista vazia; retém os itens mais próximos da mediana
    let menorDist = Infinity;
    for (let i = 0; i < n; i++) {
      const dist = Math.abs(itens[i].preco - mediana);
      if (dist < menorDist) menorDist = dist;
    }
    const fallback = [];
    for (let i = 0; i < n; i++) {
      if (Math.abs(itens[i].preco - mediana) === menorDist) fallback.push(itens[i]);
    }
    return fallback;
  }

  function nivelConfianca(amostra) {
    if (amostra <= 0) return 'sem_dados';
    if (amostra <= 2) return 'baixa';
    if (amostra <= 5) return 'media';
    return 'alta';
  }

  function mergeSortedF64(a, b) {
    const na = a.length;
    const nb = b.length;
    if (na === 0) return b;
    if (nb === 0) return a;
    const out = new Float64Array(na + nb);
    let i = 0;
    let j = 0;
    let k = 0;
    while (i < na && j < nb) {
      if (a[i] <= b[j]) out[k++] = a[i++];
      else out[k++] = b[j++];
    }
    while (i < na) out[k++] = a[i++];
    while (j < nb) out[k++] = b[j++];
    return out;
  }

  function faixaVazia(faixa) {
    return {
      id: faixa.id,
      rotulo: faixa.rotulo,
      minSimilaridade: faixa.minSimilaridade,
      minPct: faixa.minPct,
      media: null,
      mediaSimples: null,
      mediaBruta: null,
      mediana: null,
      min: null,
      max: null,
      minBruto: null,
      maxBruto: null,
      amostra: 0,
      amostraFiltrada: 0,
      amostraExclusiva: 0,
      outliersRemovidos: 0,
      similaridadeMedia: null,
      confianca: 'sem_dados',
    };
  }

  function resumirFaixaBuckets(bucketsP, bucketsS, numBuckets, precosOrd, somaBruta, somaSim, faixa, amostraExclusiva, filtrarOutliersAtivo) {
    const n = precosOrd.length;
    if (n === 0) return faixaVazia(faixa);

    const mediaBruta = Math.round(somaBruta / n);
    const mediana = Math.round(quantilOrdenado(precosOrd, 0.5));
    const minBruto = precosOrd[0];
    const maxBruto = precosOrd[n - 1];

    const limites = filtrarOutliersAtivo ? calcularLimitesOutlierOrdenado(precosOrd) : null;
    const limiteInf = limites ? limites.limiteInf : -Infinity;
    const limiteSup = limites ? limites.limiteSup : Infinity;

    let somaPonderada = 0;
    let somaPesos = 0;
    let somaSimples = 0;
    let min = Infinity;
    let max = -Infinity;
    let amostraFiltrada = 0;

    for (let b = 0; b < numBuckets; b++) {
      const bp = bucketsP[b];
      const bs = bucketsS[b];
      for (let i = 0; i < bp.length; i++) {
        const p = bp[i];
        if (limites && (p < limiteInf || p > limiteSup)) continue;
        const s = bs[i];
        const peso = s > 0.05 ? s : 0.05;
        somaPonderada += p * peso;
        somaPesos += peso;
        somaSimples += p;
        if (p < min) min = p;
        if (p > max) max = p;
        amostraFiltrada++;
      }
    }

    // Fallback idêntico a filtrarOutliers: nunca devolve amostra filtrada vazia
    if (amostraFiltrada === 0 && limites) {
      const med = limites.mediana;
      let menorDist = Infinity;
      for (let b = 0; b < numBuckets; b++) {
        const bp = bucketsP[b];
        for (let i = 0; i < bp.length; i++) {
          const dist = Math.abs(bp[i] - med);
          if (dist < menorDist) menorDist = dist;
        }
      }
      for (let b = 0; b < numBuckets; b++) {
        const bp = bucketsP[b];
        const bs = bucketsS[b];
        for (let i = 0; i < bp.length; i++) {
          const p = bp[i];
          if (Math.abs(p - med) !== menorDist) continue;
          const s = bs[i];
          const peso = s > 0.05 ? s : 0.05;
          somaPonderada += p * peso;
          somaPesos += peso;
          somaSimples += p;
          if (p < min) min = p;
          if (p > max) max = p;
          amostraFiltrada++;
        }
      }
    }

    const outliersRemovidos = n - amostraFiltrada;
    const media = somaPesos > 0 ? Math.round(somaPonderada / somaPesos) : null;
    const mediaSimples = amostraFiltrada > 0 ? Math.round(somaSimples / amostraFiltrada) : null;
    const similaridadeMedia = Math.round((somaSim / n) * 1000) / 10;

    return {
      id: faixa.id,
      rotulo: faixa.rotulo,
      minSimilaridade: faixa.minSimilaridade,
      minPct: faixa.minPct,
      media,
      mediaSimples,
      mediaBruta,
      mediana,
      min: Number.isFinite(min) ? min : null,
      max: Number.isFinite(max) ? max : null,
      minBruto,
      maxBruto,
      amostra: n,
      amostraFiltrada,
      amostraExclusiva,
      outliersRemovidos,
      similaridadeMedia,
      confianca: nivelConfianca(amostraFiltrada),
    };
  }

  function classificarFaixaExclusiva(score) {
    if (score >= 0.85) return 'faixa85';
    if (score >= 0.50) return 'faixa50';
    if (score >= 0.20) return 'faixa20';
    return null;
  }

  function criarAcumuladorMoeda() {
    return {
      total: 0,
      p85: [],
      s85: [],
      somaBruta85: 0,
      somaSim85: 0,
      p50: [],
      s50: [],
      somaBruta50: 0,
      somaSim50: 0,
      p20: [],
      s20: [],
      somaBruta20: 0,
      somaSim20: 0,
      top: [],
    };
  }

  function criarContextoAlvo(alvoNorm, opcoes) {
    const pesosBase = resolverPesos(opcoes.pesos);
    const fatorFaltante = Number.isFinite(Number(opcoes.fatorFaltante))
      ? limitar(Number(opcoes.fatorFaltante), 0.5, 1)
      : FATOR_FALTANTE_PADRAO;
    const alvoXpPos = alvoNorm.temXp ? Math.max(0, alvoNorm.xpEfetivo) : 0;
    return {
      alvo: alvoNorm,
      pesos: pesosBase,
      pQual: pesosBase.qualidade,
      pPot: pesosBase.potencia,
      pIvs: pesosBase.ivs,
      pXp: pesosBase.xp,
      fatorFaltante,
      respeitarVariante: opcoes.respeitarVariante !== false,
      temMeuId: opcoes.meuId != null,
      meuIdNum: opcoes.meuId != null ? Number(opcoes.meuId) : NaN,
      filtrarOutliers: opcoes.filtrarOutliers !== false,
      alvoBonusPot: alvoNorm.temPotencia ? (BONUS_POTENCIA[alvoNorm.potencia - 1] ?? 0) : 0,
      alvoXpPos,
      alvoLogXp: alvoNorm.temXp ? Math.log10(alvoXpPos + 10) : 0,
    };
  }

  function calcularScoreRapido(ctx, b) {
    const a = ctx.alvo;
    let somaPesosAtivos = 0;
    let camposFaltantes = 0;

    let dQual = -1;
    let dPot = -1;
    let dIvs = -1;
    let dXp = -1;

    if (ctx.pQual > 0) {
      if (a.temQualidade && b.temQualidade) {
        dQual = a.qualidade === b.qualidade
          ? 1
          : 1 - limitar(Math.abs(a.qualidade - b.qualidade) / SPAN_QUALIDADE, 0, 1);
        somaPesosAtivos += ctx.pQual;
      } else {
        camposFaltantes++;
      }
    }

    if (ctx.pPot > 0) {
      if (a.temPotencia && b.temPotencia) {
        if (a.potencia === b.potencia) {
          dPot = 1;
        } else {
          const rankSim = 1 - limitar(Math.abs(a.potencia - b.potencia) / SPAN_POTENCIA, 0, 1);
          const bonusB = BONUS_POTENCIA[b.potencia - 1] ?? 0;
          const bonusSim = 1 - limitar(Math.abs(ctx.alvoBonusPot - bonusB), 0, 1);
          dPot = 0.5 * rankSim + 0.5 * bonusSim;
        }
        somaPesosAtivos += ctx.pPot;
      } else {
        camposFaltantes++;
      }
    }

    if (ctx.pIvs > 0) {
      if (a.temIv && b.temIv) {
        const simSoma = 1 - limitar(Math.abs(a.ivTotal - b.ivTotal) / SPAN_IV_TOTAL, 0, 1);
        if (a.temIvsDetalhados && b.temIvsDetalhados) {
          const aI = a.ivs;
          const bI = b.ivs;
          const somaDiff = (
            Math.abs(aI.hp - bI.hp)
            + Math.abs(aI.atk - bI.atk)
            + Math.abs(aI.def - bI.def)
            + Math.abs(aI.spAtk - bI.spAtk)
            + Math.abs(aI.spDef - bI.spDef)
            + Math.abs(aI.speed - bI.speed)
          ) / SPAN_IV_STAT;
          const simStats = 1 - limitar(somaDiff / IV_STATS, 0, 1);
          dIvs = (simStats === 1 && simSoma === 1) ? 1 : (0.6 * simStats + 0.4 * simSoma);
        } else {
          dIvs = simSoma;
        }
        somaPesosAtivos += ctx.pIvs;
      } else {
        camposFaltantes++;
      }
    }

    if (ctx.pXp > 0) {
      if (a.temXp && b.temXp) {
        if (a.xpEfetivo === b.xpEfetivo) {
          dXp = 1;
        } else {
          const x1 = ctx.alvoXpPos;
          const x2 = b.xpEfetivo > 0 ? b.xpEfetivo : 0;
          const hi = x1 > x2 ? x1 : x2;
          const lo = x1 < x2 ? x1 : x2;
          const ratioSim = hi > 0 ? limitar(lo / hi, 0, 1) : 1;
          const log2 = Math.log10(x2 + 10);
          const logSim = 1 - limitar(Math.abs(ctx.alvoLogXp - log2) / 2.5, 0, 1);
          dXp = 0.55 * ratioSim + 0.45 * logSim;
        }
        somaPesosAtivos += ctx.pXp;
      } else {
        camposFaltantes++;
      }
    }

    if (somaPesosAtivos <= 0) return 0;

    let somaPonderada = 0;
    let todosExatos = true;
    if (dQual >= 0) {
      somaPonderada += (ctx.pQual / somaPesosAtivos) * dQual;
      if (dQual !== 1) todosExatos = false;
    }
    if (dPot >= 0) {
      somaPonderada += (ctx.pPot / somaPesosAtivos) * dPot;
      if (dPot !== 1) todosExatos = false;
    }
    if (dIvs >= 0) {
      somaPonderada += (ctx.pIvs / somaPesosAtivos) * dIvs;
      if (dIvs !== 1) todosExatos = false;
    }
    if (dXp >= 0) {
      somaPonderada += (ctx.pXp / somaPesosAtivos) * dXp;
      if (dXp !== 1) todosExatos = false;
    }

    if (todosExatos && camposFaltantes === 0) return 1;
    const penalidade = camposFaltantes > 0 ? Math.pow(ctx.fatorFaltante, camposFaltantes) : 1;
    const score = limitar(somaPonderada * penalidade, 0, 1);
    return Math.round(score * 1e6) / 1e6;
  }

  function inserirTopComparavel(top, score, preco, norm) {
    const len = top.length;
    if (len >= MAX_COMPARAVEIS) {
      const ultimo = top[len - 1];
      if (score < ultimo.score) return;
      if (score === ultimo.score && preco > ultimo.preco) return;
      const idStr = norm.id != null ? String(norm.id) : '';
      if (score === ultimo.score && preco === ultimo.preco && idStr.localeCompare(ultimo.idStr) >= 0) return;
      let pos = len - 1;
      while (pos > 0) {
        const prev = top[pos - 1];
        const melhor = score > prev.score
          || (score === prev.score && (preco < prev.preco || (preco === prev.preco && idStr.localeCompare(prev.idStr) < 0)));
        if (!melhor) break;
        top[pos] = prev;
        pos--;
      }
      top[pos] = { score, preco, idStr, norm };
      return;
    }

    const idStr = norm.id != null ? String(norm.id) : '';
    let pos = len;
    while (pos > 0) {
      const prev = top[pos - 1];
      const melhor = score > prev.score
        || (score === prev.score && (preco < prev.preco || (preco === prev.preco && idStr.localeCompare(prev.idStr) < 0)));
      if (!melhor) break;
      top[pos] = prev;
      pos--;
    }
    top[pos] = { score, preco, idStr, norm };
  }

  function preRejeitarBruto(ctx, bruto) {
    if (bruto.tipo !== 'pokemon') return true;
    const moeda = (bruto.moeda === 'gold' || bruto.moeda === 'orb')
      ? bruto.moeda
      : normalizarMoeda(bruto.moeda);
    if (moeda !== 'orb' && moeda !== 'gold') return true;

    const est = bruto.estado;
    if (est != null && est !== 'aberto') {
      const estStr = String(est).trim();
      if (estStr !== '' && estStr !== 'aberto') return true;
    }

    const pBruto = bruto.preco;
    if (typeof pBruto === 'number') {
      if (!(pBruto > 0) || !Number.isFinite(pBruto)) return true;
    } else {
      const pNum = parseNumero(pBruto);
      if (!(pNum > 0)) return true;
    }

    if (ctx.temMeuId && bruto.vendedorId != null) {
      const vNum = typeof bruto.vendedorId === 'number'
        ? (Number.isFinite(bruto.vendedorId) ? bruto.vendedorId : null)
        : parseNumero(bruto.vendedorId);
      if (vNum != null && vNum === ctx.meuIdNum) return true;
    }

    const a = ctx.alvo;
    const ficha = bruto.ficha && typeof bruto.ficha === 'object' ? bruto.ficha : bruto;

    if (ctx.respeitarVariante) {
      if (!!ficha.shiny !== a.shiny) return true;
      if (ficha.mega && !a.mega) return true;
      if (ficha.outland && !a.outland) return true;
    }

    const spRaw = ficha.speciesId ?? ficha.especieId ?? ficha.pokeId ?? ficha.species ?? null;
    if (a.speciesIdNum != null) {
      if (typeof spRaw === 'number') {
        if (Number.isInteger(spRaw) && spRaw > 0 && spRaw !== a.speciesIdNum) return true;
      } else if (typeof spRaw === 'string') {
        const spTrim = spRaw.trim();
        if (spTrim && RE_DIGITOS.test(spTrim)) {
          const spN = Number(spTrim);
          if (Number.isInteger(spN) && spN > 0 && spN !== a.speciesIdNum) return true;
        }
      }
    } else if (a.nomeNorm && (spRaw == null || typeof spRaw === 'number')) {
      const nomeRaw = ficha.nome ?? ficha.name;
      if (typeof nomeRaw === 'string' && nomeRaw) {
        if (normalizarTexto(nomeRaw) !== a.nomeNorm) return true;
      }
    }

    return false;
  }

  function resumirMoedaBuckets(acc, moeda, rotuloMoeda, filtrarOutliersAtivo) {
    const n85 = acc.p85.length;
    const n50Excl = acc.p50.length;
    const n20Excl = acc.p20.length;

    let ord85 = EMPTY_F64;
    if (n85 > 0) {
      ord85 = new Float64Array(n85);
      for (let i = 0; i < n85; i++) ord85[i] = acc.p85[i];
      ord85.sort();
    }

    let ord50Excl = EMPTY_F64;
    if (n50Excl > 0) {
      ord50Excl = new Float64Array(n50Excl);
      for (let i = 0; i < n50Excl; i++) ord50Excl[i] = acc.p50[i];
      ord50Excl.sort();
    }

    let ord20Excl = EMPTY_F64;
    if (n20Excl > 0) {
      ord20Excl = new Float64Array(n20Excl);
      for (let i = 0; i < n20Excl; i++) ord20Excl[i] = acc.p20[i];
      ord20Excl.sort();
    }

    const ord50Cum = n50Excl === 0 ? ord85 : (n85 === 0 ? ord50Excl : mergeSortedF64(ord85, ord50Excl));
    const ord20Cum = n20Excl === 0 ? ord50Cum : (ord50Cum.length === 0 ? ord20Excl : mergeSortedF64(ord50Cum, ord20Excl));

    const bucketsP = [acc.p85, acc.p50, acc.p20];
    const bucketsS = [acc.s85, acc.s50, acc.s20];

    const somaBruta50 = acc.somaBruta85 + acc.somaBruta50;
    const somaSim50 = acc.somaSim85 + acc.somaSim50;
    const somaBruta20 = somaBruta50 + acc.somaBruta20;
    const somaSim20 = somaSim50 + acc.somaSim20;

    const faixa85 = resumirFaixaBuckets(
      bucketsP, bucketsS, 1, ord85, acc.somaBruta85, acc.somaSim85,
      FAIXAS_SIMILARIDADE[0], n85, filtrarOutliersAtivo,
    );
    const faixa50 = n50Excl === 0
      ? {
        ...faixa85,
        id: FAIXAS_SIMILARIDADE[1].id,
        rotulo: FAIXAS_SIMILARIDADE[1].rotulo,
        minSimilaridade: FAIXAS_SIMILARIDADE[1].minSimilaridade,
        minPct: FAIXAS_SIMILARIDADE[1].minPct,
        amostraExclusiva: 0,
      }
      : resumirFaixaBuckets(
        bucketsP, bucketsS, 2, ord50Cum, somaBruta50, somaSim50,
        FAIXAS_SIMILARIDADE[1], n50Excl, filtrarOutliersAtivo,
      );
    const faixa20 = n20Excl === 0
      ? {
        ...faixa50,
        id: FAIXAS_SIMILARIDADE[2].id,
        rotulo: FAIXAS_SIMILARIDADE[2].rotulo,
        minSimilaridade: FAIXAS_SIMILARIDADE[2].minSimilaridade,
        minPct: FAIXAS_SIMILARIDADE[2].minPct,
        amostraExclusiva: 0,
      }
      : resumirFaixaBuckets(
        bucketsP, bucketsS, 3, ord20Cum, somaBruta20, somaSim20,
        FAIXAS_SIMILARIDADE[2], n20Excl, filtrarOutliersAtivo,
      );

    return {
      moeda,
      rotuloMoeda,
      totalComparaveis: acc.total,
      faixa85,
      faixa50,
      faixa20,
    };
  }

  function precificarPokemon(alvo, anuncios, opcoes = {}) {
    const alvoNorm = normalizarAlvo(alvo);
    const ctx = criarContextoAlvo(alvoNorm, opcoes);
    const lista = Array.isArray(anuncios) ? anuncios : [];

    const vistosIds = new Set();
    const accOrb = criarAcumuladorMoeda();
    const accGold = criarAcumuladorMoeda();
    let totalAnalisados = 0;
    let totalMesmoNome = 0;

    for (let i = 0; i < lista.length; i++) {
      const bruto = lista[i];
      if (!bruto || typeof bruto !== 'object') continue;

      const rawId = bruto.id;
      if (rawId != null) {
        const chaveId = trimIdRapido(rawId);
        if (chaveId !== '') {
          if (vistosIds.has(chaveId)) continue;
          vistosIds.add(chaveId);
        }
      }
      totalAnalisados++;

      let norm;
      if (bruto.__normAnuncio === true) {
        norm = bruto;
        if (norm.tipo !== 'pokemon' || !(norm.preco > 0)) continue;
        if (norm.moeda !== 'orb' && norm.moeda !== 'gold') continue;
        if (norm.estado && norm.estado !== 'aberto') continue;
        if (ctx.temMeuId && norm.vendedorId != null && norm.vendedorId === ctx.meuIdNum) continue;
        if (!norm.ficha || !mesmaEspecieEVariante(alvoNorm, norm.ficha, ctx.respeitarVariante)) continue;
      } else {
        if (preRejeitarBruto(ctx, bruto)) continue;
        norm = normalizarAnuncio(bruto);
        if (!norm || norm.tipo !== 'pokemon' || !(norm.preco > 0)) continue;
        if (norm.moeda !== 'orb' && norm.moeda !== 'gold') continue;
        if (norm.estado && norm.estado !== 'aberto') continue;
        if (ctx.temMeuId && norm.vendedorId != null && norm.vendedorId === ctx.meuIdNum) continue;
        if (!norm.ficha || !mesmaEspecieEVariante(alvoNorm, norm.ficha, ctx.respeitarVariante)) continue;
      }

      totalMesmoNome++;
      const score = calcularScoreRapido(ctx, norm.ficha);
      const preco = norm.preco;
      const acc = norm.moeda === 'orb' ? accOrb : accGold;
      acc.total++;

      if (score >= 0.85) {
        acc.p85.push(preco);
        acc.s85.push(score);
        acc.somaBruta85 += preco;
        acc.somaSim85 += score;
      } else if (score >= 0.50) {
        acc.p50.push(preco);
        acc.s50.push(score);
        acc.somaBruta50 += preco;
        acc.somaSim50 += score;
      } else if (score >= 0.20) {
        acc.p20.push(preco);
        acc.s20.push(score);
        acc.somaBruta20 += preco;
        acc.somaSim20 += score;
      }

      inserirTopComparavel(acc.top, score, preco, norm);
    }

    const materializarTop = (top) => {
      const out = new Array(top.length);
      for (let i = 0; i < top.length; i++) {
        const norm = top[i].norm;
        const similaridade = calcularSimilaridade(alvoNorm, norm.ficha, opcoes);
        out[i] = {
          id: norm.id,
          moeda: norm.moeda,
          preco: norm.preco,
          vendedorId: norm.vendedorId,
          compravelEm: norm.compravelEm,
          ficha: norm.ficha,
          similaridade,
          faixaId: classificarFaixaExclusiva(similaridade.score),
        };
      }
      return out;
    };

    const gemas = resumirMoedaBuckets(accOrb, 'orb', 'Gemas', ctx.filtrarOutliers);
    const ouros = resumirMoedaBuckets(accGold, 'gold', 'Ouros', ctx.filtrarOutliers);

    return {
      alvo: alvoNorm,
      totalAnalisados,
      totalMesmoNome,
      gemas,
      ouros,
      comparaveis: {
        gemas: materializarTop(accOrb.top),
        ouros: materializarTop(accGold.top),
      },
      geradoEm: Date.now(),
    };
  }

  // --- Cache leve indexado em memória (zero timers, cap estrito de memória - ADR-005) ---

  const cachePorMoeda = {
    gold: new Map(),
    orb: new Map(),
  };
  const indiceEspecie = {
    gold: { porId: new Map(), porNome: new Map(), semIdPorNome: new Map() },
    orb: { porId: new Map(), porNome: new Map(), semIdPorNome: new Map() },
  };
  const consultasRecentes = new Map();
  const consultasEmVoo = new Map();
  const refIds = new WeakMap();
  let nextRefId = 1;
  let ouvintePassivoHook = null;

  function obterRefId(ref) {
    if (!ref || (typeof ref !== 'object' && typeof ref !== 'function')) return 'none';
    let id = refIds.get(ref);
    if (!id) {
      id = String(nextRefId++);
      refIds.set(ref, id);
    }
    return id;
  }

  function adicionarNoIndice(mapaIdx, chaveIdx, chaveAnuncio) {
    let set = mapaIdx.get(chaveIdx);
    if (!set) {
      set = new Set();
      mapaIdx.set(chaveIdx, set);
    }
    set.add(chaveAnuncio);
  }

  function removerDoIndice(mapaIdx, chaveIdx, chaveAnuncio) {
    const set = mapaIdx.get(chaveIdx);
    if (!set) return;
    set.delete(chaveAnuncio);
    if (set.size === 0) mapaIdx.delete(chaveIdx);
  }

  function removerDoCache(moeda, chave, entry) {
    const mapa = cachePorMoeda[moeda];
    const alvo = entry || mapa.get(chave);
    if (!alvo) return;
    mapa.delete(chave);
    const idx = indiceEspecie[moeda];
    if (alvo.idxId != null) {
      removerDoIndice(idx.porId, alvo.idxId, chave);
    } else {
      if (alvo.idxNome1) removerDoIndice(idx.semIdPorNome, alvo.idxNome1, chave);
      if (alvo.idxNome2) removerDoIndice(idx.semIdPorNome, alvo.idxNome2, chave);
    }
    if (alvo.idxNome1) removerDoIndice(idx.porNome, alvo.idxNome1, chave);
    if (alvo.idxNome2) removerDoIndice(idx.porNome, alvo.idxNome2, chave);
  }

  function inserirNoCache(moeda, chave, normAnuncio, agora) {
    const mapa = cachePorMoeda[moeda];
    const anterior = mapa.get(chave);
    if (anterior) removerDoCache(moeda, chave, anterior);

    const ficha = normAnuncio.ficha;
    const idxId = ficha?.speciesIdNum ?? null;
    const idxNome1 = ficha?.nomeNorm || '';
    const idxNome2 = (ficha && ficha.speciesIdNum == null && ficha.speciesIdNorm && ficha.speciesIdNorm !== idxNome1)
      ? ficha.speciesIdNorm
      : '';

    const entry = {
      anuncio: normAnuncio,
      atualizadoEm: agora,
      idxId,
      idxNome1,
      idxNome2,
    };
    mapa.set(chave, entry);

    const idx = indiceEspecie[moeda];
    if (idxId != null) {
      adicionarNoIndice(idx.porId, idxId, chave);
    } else {
      if (idxNome1) adicionarNoIndice(idx.semIdPorNome, idxNome1, chave);
      if (idxNome2) adicionarNoIndice(idx.semIdPorNome, idxNome2, chave);
    }
    if (idxNome1) adicionarNoIndice(idx.porNome, idxNome1, chave);
    if (idxNome2) adicionarNoIndice(idx.porNome, idxNome2, chave);
  }

  function limitarMapaCache(moeda) {
    const mapa = cachePorMoeda[moeda];
    while (mapa.size > CACHE_MAX_ANUNCIOS) {
      const primeiraChave = mapa.keys().next().value;
      if (primeiraChave === undefined) break;
      removerDoCache(moeda, primeiraChave);
    }
  }

  function registrarConsultaRecente(chaveConsulta, dados) {
    consultasRecentes.delete(chaveConsulta);
    consultasRecentes.set(chaveConsulta, dados);
    while (consultasRecentes.size > CACHE_MAX_CONSULTAS) {
      const maisAntiga = consultasRecentes.keys().next().value;
      if (maisAntiga === undefined) break;
      consultasRecentes.delete(maisAntiga);
    }
  }

  function registrarAnunciosPassivos(linhas, moedaPadrao = null, agora = Date.now()) {
    if (!Array.isArray(linhas) || linhas.length === 0) return 0;
    const moedaPadraoNorm = normalizarMoeda(moedaPadrao);
    let registrados = 0;
    let tocouGold = false;
    let tocouOrb = false;
    for (let i = 0; i < linhas.length; i++) {
      const item = linhas[i];
      if (!item || typeof item !== 'object') continue;
      if (item.tipo !== 'pokemon') continue;
      const moeda = (item.moeda === 'gold' || item.moeda === 'orb')
        ? item.moeda
        : (normalizarMoeda(item.moeda) ?? moedaPadraoNorm);
      if (moeda !== 'gold' && moeda !== 'orb') continue;
      if (item.id == null) continue;
      const chave = typeof item.id === 'string' ? item.id.trim() : String(item.id).trim();
      if (!chave) continue;
      if (item.estado && item.estado !== 'aberto') {
        const est = String(item.estado).trim();
        if (est !== '' && est !== 'aberto') continue;
      }
      const preco = typeof item.preco === 'number'
        ? (Number.isFinite(item.preco) ? item.preco : null)
        : parseNumero(item.preco);
      if (!(preco > 0)) continue;

      const norm = normalizarAnuncio(item, moeda);
      if (!norm || !norm.ficha) continue;
      inserirNoCache(moeda, chave, norm, agora);
      if (moeda === 'gold') tocouGold = true;
      else tocouOrb = true;
      registrados++;
    }
    if (tocouGold) limitarMapaCache('gold');
    if (tocouOrb) limitarMapaCache('orb');
    return registrados;
  }

  function limparCache() {
    cachePorMoeda.gold.clear();
    cachePorMoeda.orb.clear();
    indiceEspecie.gold.porId.clear();
    indiceEspecie.gold.porNome.clear();
    indiceEspecie.gold.semIdPorNome.clear();
    indiceEspecie.orb.porId.clear();
    indiceEspecie.orb.porNome.clear();
    indiceEspecie.orb.semIdPorNome.clear();
    consultasRecentes.clear();
    consultasEmVoo.clear();
  }

  function estatisticasCache() {
    return {
      gold: cachePorMoeda.gold.size,
      orb: cachePorMoeda.orb.size,
      consultas: consultasRecentes.size,
      emVoo: consultasEmVoo.size,
      indices: {
        goldIds: indiceEspecie.gold.porId.size,
        goldNomes: indiceEspecie.gold.porNome.size,
        orbIds: indiceEspecie.orb.porId.size,
        orbNomes: indiceEspecie.orb.porNome.size,
      },
    };
  }

  function obterCacheEspecie(alvo, opcoes = {}) {
    const alvoNorm = normalizarAlvo(alvo);
    const agora = Number(opcoes.agora ?? Date.now());
    const ttlMs = opcoes.ttlMs !== undefined ? Math.max(0, Number(opcoes.ttlMs) || 0) : CACHE_TTL_MS;
    const moedas = normalizarListaMoedas(opcoes.moedas);
    const respeitarVariante = opcoes.respeitarVariante !== false;
    const temMeuId = opcoes.meuId != null;
    const meuIdNum = temMeuId ? Number(opcoes.meuId) : NaN;
    const linhas = [];
    const porMoeda = { gold: [], orb: [] };
    let maisRecente = 0;

    for (let m = 0; m < moedas.length; m++) {
      const moeda = moedas[m];
      const mapa = cachePorMoeda[moeda];
      if (mapa.size === 0) continue;

      if (opcoes.todos === true) {
        for (const [chave, entry] of mapa.entries()) {
          if (ttlMs > 0 && (agora - entry.atualizadoEm) > ttlMs) {
            removerDoCache(moeda, chave, entry);
            continue;
          }
          linhas.push(entry.anuncio);
          porMoeda[moeda].push(entry.anuncio);
          if (entry.atualizadoEm > maisRecente) maisRecente = entry.atualizadoEm;
        }
        continue;
      }

      const idx = indiceEspecie[moeda];
      const processarChave = (chave) => {
        const entry = mapa.get(chave);
        if (!entry) return;
        if (ttlMs > 0 && (agora - entry.atualizadoEm) > ttlMs) {
          removerDoCache(moeda, chave, entry);
          return;
        }
        const an = entry.anuncio;
        if (temMeuId && an.vendedorId != null && an.vendedorId === meuIdNum) return;
        if (!an.ficha || !mesmaEspecieEVariante(alvoNorm, an.ficha, respeitarVariante)) return;
        linhas.push(an);
        porMoeda[moeda].push(an);
        if (entry.atualizadoEm > maisRecente) maisRecente = entry.atualizadoEm;
      };

      if (alvoNorm.speciesIdNum != null) {
        const sId = idx.porId.get(alvoNorm.speciesIdNum);
        if (sId) {
          for (const chave of sId) processarChave(chave);
        }
        if (alvoNorm.nomeNorm) {
          const sSemId = idx.semIdPorNome.get(alvoNorm.nomeNorm);
          if (sSemId) {
            for (const chave of sSemId) processarChave(chave);
          }
        }
      } else {
        const sNome = alvoNorm.nomeNorm ? idx.porNome.get(alvoNorm.nomeNorm) : null;
        const sSpNorm = (alvoNorm.speciesIdNorm && alvoNorm.speciesIdNorm !== alvoNorm.nomeNorm)
          ? idx.porNome.get(alvoNorm.speciesIdNorm)
          : null;
        if (sNome) {
          for (const chave of sNome) processarChave(chave);
        }
        if (sSpNorm) {
          for (const chave of sSpNorm) {
            if (sNome && sNome.has(chave)) continue;
            processarChave(chave);
          }
        }
      }
    }

    return {
      linhas,
      gold: porMoeda.gold,
      orb: porMoeda.orb,
      atualizadoEm: maisRecente || null,
    };
  }

  function normalizarListaMoedas(moedas) {
    if (!Array.isArray(moedas) || moedas.length === 0) return ['gold', 'orb'];
    const out = [];
    for (const m of moedas) {
      const norm = normalizarMoeda(m);
      if (norm && !out.includes(norm)) out.push(norm);
    }
    return out.length > 0 ? out : ['gold', 'orb'];
  }

  function instalarOuvintePassivo(hook) {
    if (!hook || typeof hook.on !== 'function') return false;
    if (ouvintePassivoHook === hook) return true;
    ouvintePassivoHook = hook;
    hook.on('market', (m) => {
      if (!m || m.aba !== 'vitrine' || !Array.isArray(m.linhas)) return;
      let moedaPadrao = m.moeda ?? null;
      if (moedaPadrao == null && typeof hook.cacheVitrine === 'function') {
        try {
          const vit = hook.cacheVitrine();
          const gTs = Number(vit?.gold?.recebidoEm) || 0;
          const oTs = Number(vit?.orb?.recebidoEm) || 0;
          const agora = Date.now();
          if (gTs >= oTs && gTs > 0 && agora - gTs <= 1000) moedaPadrao = 'gold';
          else if (oTs > gTs && oTs > 0 && agora - oTs <= 1000) moedaPadrao = 'orb';
        } catch { /* opcional */ }
      }
      registrarAnunciosPassivos(m.linhas, moedaPadrao);
    });
    return true;
  }

  function ingerirVitrineDoHook(hook) {
    if (!hook || typeof hook.cacheVitrine !== 'function') return;
    try {
      const vit = hook.cacheVitrine();
      if (!vit || typeof vit !== 'object') return;
      if (Array.isArray(vit.gold?.linhas)) {
        registrarAnunciosPassivos(vit.gold.linhas, 'gold', vit.gold.recebidoEm || Date.now());
      }
      if (Array.isArray(vit.orb?.linhas)) {
        registrarAnunciosPassivos(vit.orb.linhas, 'orb', vit.orb.recebidoEm || Date.now());
      }
    } catch { /* opcional */ }
  }

  async function precificarNoMercado(alvo, opcoes = {}) {
    const ns = typeof globalThis !== 'undefined' ? globalThis.__pokeidleRmtAuto : null;
    const hook = opcoes.hook !== undefined ? opcoes.hook : ns?.hook ?? null;
    const buscarMercado = opcoes.buscarMercado !== undefined
      ? opcoes.buscarMercado
      : (typeof ns?.buscarMercado === 'function' ? ns.buscarMercado : null);

    if (hook) {
      instalarOuvintePassivo(hook);
      ingerirVitrineDoHook(hook);
    }

    const alvoNorm = normalizarAlvo(alvo);
    const moedas = normalizarListaMoedas(opcoes.moedas);
    const maxPaginas = limitar(
      Math.floor(Number(opcoes.maxPaginasPorMoeda) || 1),
      1,
      MAX_PAGINAS_LIMITE,
    );
    const forcarAtualizacao = !!opcoes.forcarAtualizacao;
    const ttlMs = opcoes.ttlMs !== undefined ? Math.max(0, Number(opcoes.ttlMs) || 0) : CACHE_TTL_MS;
    const onProgresso = typeof opcoes.onProgresso === 'function' ? opcoes.onProgresso : null;
    const meuId = opcoes.meuId !== undefined ? opcoes.meuId : (hook?.eu?.()?.id ?? null);
    const respeitarVariante = opcoes.respeitarVariante !== false;

    const busca = alvoNorm.nome || (alvoNorm.speciesId != null ? String(alvoNorm.speciesId) : '');
    const chaveEspecie = alvoNorm.nomeNorm || alvoNorm.speciesIdNorm;
    const totalPassos = moedas.length * maxPaginas;

    if (!busca || !chaveEspecie) {
      const vazio = precificarPokemon(alvoNorm, [], { ...opcoes, meuId });
      return {
        ...vazio,
        fontes: { gold: null, orb: null },
        origemCache: true,
        erros: [{
          moeda: null,
          pagina: 0,
          origem: 'alvo_invalido',
          erro: 'Informe o nome ou a espécie do Pokémon para precificar.',
        }],
      };
    }

    const varChave = respeitarVariante
      ? `${alvoNorm.shiny ? 'S' : ''}${alvoNorm.mega ? 'M' : ''}${alvoNorm.lendario ? 'L' : ''}${alvoNorm.outland ? 'O' : ''}`
      : 'ALL';
    const chaveVoo = `${normalizarTexto(busca)}|${chaveEspecie}|${moedas.join(',')}|${maxPaginas}|${varChave}|${ttlMs}|${meuId ?? ''}|${obterRefId(buscarMercado)}|${obterRefId(hook)}`;

    const executarColeta = async (ouvintesProgresso) => {
      const notificar = (ev) => {
        for (const fn of ouvintesProgresso) {
          try { fn(ev); } catch { /* callback externo */ }
        }
      };

      const erros = [];
      const fontes = { gold: null, orb: null };
      const porId = new Map();
      const semId = [];
      const adicionarAnuncio = (item, moedaPadrao) => {
        if (!item || typeof item !== 'object') return;
        const moeda = (item.moeda === 'gold' || item.moeda === 'orb')
          ? item.moeda
          : (normalizarMoeda(item.moeda) ?? moedaPadrao);
        const copia = item.moeda === moeda ? item : { ...item, moeda };
        if (copia.id != null) {
          const chave = typeof copia.id === 'string' ? copia.id.trim() : String(copia.id).trim();
          if (chave !== '') {
            porId.set(chave, copia);
            return;
          }
        }
        semId.push(copia);
      };

      const cacheInicial = obterCacheEspecie(alvoNorm, {
        moedas,
        ttlMs,
        respeitarVariante,
        meuId,
      });
      for (let i = 0; i < cacheInicial.linhas.length; i++) {
        const item = cacheInicial.linhas[i];
        adicionarAnuncio(item, item.moeda);
      }

      let passo = 0;
      let usouBuscaAoVivo = false;
      const socketDesconectado = !!(hook && typeof hook.conectado === 'function' && !hook.conectado());

      for (const moeda of moedas) {
        const chaveConsulta = `${moeda}:${chaveEspecie}:${varChave}`;
        const recente = consultasRecentes.get(chaveConsulta);
        const paginasSuficientes = !!recente && (
          recente.paginas >= maxPaginas
          || (recente.total > 0 && recente.recebidos >= recente.total)
        );
        const cacheValido = !forcarAtualizacao
          && paginasSuficientes
          && (ttlMs === 0 || (Date.now() - recente.consultadoEm) < ttlMs);

        if (cacheValido) {
          // Atualiza posição LRU da consulta recente
          registrarConsultaRecente(chaveConsulta, recente);
          passo += maxPaginas;
          fontes[moeda] = {
            ok: true,
            origem: 'cache',
            paginasConsultadas: 0,
            totalServidor: recente.total,
            encontrados: cacheInicial[moeda].length,
            consultadoEm: recente.consultadoEm,
          };
          if (ouvintesProgresso.size > 0) {
            notificar({
              etapa: 'cache',
              moeda,
              pagina: 0,
              totalPaginas: maxPaginas,
              passo,
              totalPassos,
              origem: 'cache',
              encontrados: cacheInicial[moeda].length,
            });
          }
          continue;
        }

        if (!forcarAtualizacao && socketDesconectado && cacheInicial[moeda].length > 0) {
          passo += maxPaginas;
          fontes[moeda] = {
            ok: true,
            origem: 'cache_offline',
            paginasConsultadas: 0,
            totalServidor: cacheInicial[moeda].length,
            encontrados: cacheInicial[moeda].length,
            consultadoEm: cacheInicial.atualizadoEm,
          };
          if (ouvintesProgresso.size > 0) {
            notificar({
              etapa: 'cache',
              moeda,
              pagina: 0,
              totalPaginas: maxPaginas,
              passo,
              totalPassos,
              origem: 'cache_offline',
              encontrados: cacheInicial[moeda].length,
            });
          }
          continue;
        }

        if (typeof buscarMercado !== 'function') {
          passo += maxPaginas;
          fontes[moeda] = {
            ok: cacheInicial[moeda].length > 0,
            origem: 'cache_offline',
            paginasConsultadas: 0,
            totalServidor: cacheInicial[moeda].length,
            encontrados: cacheInicial[moeda].length,
          };
          if (cacheInicial[moeda].length === 0) {
            erros.push({
              moeda,
              pagina: 0,
              origem: 'indisponivel',
              erro: 'Função buscarMercado indisponível.',
            });
          }
          continue;
        }

        let paginasConsultadas = 0;
        let totalServidor = 0;
        let recebidosMoeda = 0;
        let falhou = false;
        let ultimoErro = null;

        for (let pagina = 0; pagina < maxPaginas; pagina++) {
          passo++;
          if (ouvintesProgresso.size > 0) {
            notificar({
              etapa: 'consultando',
              moeda,
              pagina,
              totalPaginas: maxPaginas,
              passo,
              totalPassos,
              origem: 'ws',
              encontrados: recebidosMoeda,
            });
          }

          const pedido = {
            busca,
            moeda,
            pagina,
            ordem: 'baratos',
            aguardarCooldown: true,
          };
          if (respeitarVariante) {
            if (alvoNorm.shiny) pedido.soShiny = true;
            if (alvoNorm.mega) pedido.soMega = true;
            if (alvoNorm.lendario) pedido.soLendario = true;
          }

          let res;
          try {
            res = await buscarMercado(pedido);
          } catch (err) {
            res = { ok: false, linhas: [], moeda, origem: 'excecao', erro: String(err?.message || err) };
          }

          if (!res || !res.ok) {
            falhou = true;
            ultimoErro = {
              moeda,
              pagina,
              origem: res?.origem || 'erro',
              erro: res?.erro || 'Falha ao consultar mercado.',
            };
            erros.push(ultimoErro);
            passo += (maxPaginas - 1 - pagina);
            break;
          }

          usouBuscaAoVivo = true;
          paginasConsultadas++;
          const linhas = Array.isArray(res.linhas) ? res.linhas : [];
          totalServidor = Math.max(totalServidor, Number(res.total ?? linhas.length ?? 0));
          recebidosMoeda += linhas.length;

          registrarAnunciosPassivos(linhas, moeda);
          for (let j = 0; j < linhas.length; j++) {
            const item = linhas[j];
            if (item && typeof item === 'object' && item.id != null) {
              const ch = typeof item.id === 'string' ? item.id.trim() : String(item.id).trim();
              const cached = ch ? cachePorMoeda[moeda].get(ch) : null;
              adicionarAnuncio(cached ? cached.anuncio : item, moeda);
            } else {
              adicionarAnuncio(item, moeda);
            }
          }

          if (linhas.length === 0 || (totalServidor > 0 && recebidosMoeda >= totalServidor)) {
            passo += (maxPaginas - 1 - pagina);
            break;
          }
        }

        if (!falhou) {
          const agoraConsulta = Date.now();
          registrarConsultaRecente(chaveConsulta, {
            consultadoEm: agoraConsulta,
            total: totalServidor,
            paginas: paginasConsultadas,
            recebidos: recebidosMoeda,
            origem: 'ws',
          });
          fontes[moeda] = {
            ok: true,
            origem: 'ws',
            paginasConsultadas,
            totalServidor,
            encontrados: recebidosMoeda,
            consultadoEm: agoraConsulta,
          };
        } else {
          const temCacheFallback = cacheInicial[moeda].length > 0;
          fontes[moeda] = {
            ok: paginasConsultadas > 0 || temCacheFallback,
            origem: ultimoErro?.origem || 'erro',
            paginasConsultadas,
            totalServidor: Math.max(totalServidor, cacheInicial[moeda].length),
            encontrados: Math.max(recebidosMoeda, cacheInicial[moeda].length),
            cacheFallback: temCacheFallback,
            erro: ultimoErro?.erro || 'Falha ao consultar mercado.',
          };
        }
      }

      return {
        anuncios: [...porId.values(), ...semId],
        fontes,
        erros,
        usouBuscaAoVivo,
      };
    };

    let coleta;
    let entradaVoo = !forcarAtualizacao ? consultasEmVoo.get(chaveVoo) : null;

    if (entradaVoo) {
      if (onProgresso) entradaVoo.ouvintesProgresso.add(onProgresso);
      try {
        coleta = await entradaVoo.promessa;
      } finally {
        if (onProgresso) entradaVoo.ouvintesProgresso.delete(onProgresso);
      }
    } else {
      const ouvintesProgresso = new Set();
      if (onProgresso) ouvintesProgresso.add(onProgresso);
      const promessa = executarColeta(ouvintesProgresso);
      if (!forcarAtualizacao) {
        entradaVoo = { promessa, ouvintesProgresso };
        consultasEmVoo.set(chaveVoo, entradaVoo);
        const limparVoo = () => {
          if (consultasEmVoo.get(chaveVoo) === entradaVoo) {
            consultasEmVoo.delete(chaveVoo);
          }
        };
        promessa.then(limparVoo, limparVoo);
        try {
          coleta = await promessa;
        } finally {
          limparVoo();
          if (onProgresso) ouvintesProgresso.delete(onProgresso);
        }
      } else {
        try {
          coleta = await promessa;
        } finally {
          if (onProgresso) ouvintesProgresso.delete(onProgresso);
        }
      }
    }

    let todosAnuncios = coleta.anuncios;
    if (Array.isArray(opcoes.anunciosExtras) && opcoes.anunciosExtras.length > 0) {
      todosAnuncios = [...coleta.anuncios, ...opcoes.anunciosExtras];
    }

    const relatorio = precificarPokemon(alvoNorm, todosAnuncios, {
      ...opcoes,
      meuId,
    });

    if (onProgresso) {
      onProgresso({
        etapa: 'concluido',
        moeda: null,
        pagina: maxPaginas,
        totalPaginas: maxPaginas,
        passo: totalPassos,
        totalPassos,
        origem: coleta.usouBuscaAoVivo ? 'ws' : 'cache',
        encontrados: relatorio.totalMesmoNome,
      });
    }

    const fontesClone = {
      gold: coleta.fontes.gold ? { ...coleta.fontes.gold } : null,
      orb: coleta.fontes.orb ? { ...coleta.fontes.orb } : null,
    };
    const errosClone = coleta.erros.map((e) => ({ ...e }));

    return {
      ...relatorio,
      fontes: fontesClone,
      origemCache: !coleta.usouBuscaAoVivo,
      erros: errosClone,
    };
  }

  const api = {
    QUALIDADE_MIN,
    QUALIDADE_MAX,
    POTENCIA_MIN,
    POTENCIA_MAX,
    BONUS_POTENCIA,
    IV_POR_STAT_MIN,
    IV_POR_STAT_MAX,
    IV_MIN,
    IV_MAX,
    STAT_KEYS,
    PESOS_PADRAO,
    FAIXAS_SIMILARIDADE,
    CACHE_TTL_MS,
    CACHE_MAX_ANUNCIOS,
    CACHE_MAX_CONSULTAS,
    normalizarTexto,
    xpBaseNivel,
    calcularXpEfetivo,
    normalizarAlvo,
    normalizarAnuncio,
    mesmoPokemon,
    calcularSimilaridade,
    filtrarOutliers,
    precificarPokemon,
    precificarNoMercado,
    registrarAnunciosPassivos,
    limparCache,
    estatisticasCache,
    obterCacheEspecie,
    instalarOuvintePassivo,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    const ns = (globalThis.__pokeidleRmtAuto ??= {});
    if (ns.pricer) return;
    ns.pricer = api;
    if (ns.hook && typeof ns.hook.on === 'function') {
      instalarOuvintePassivo(ns.hook);
    }
  }
})();
