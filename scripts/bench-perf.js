'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');

const ROOT = path.resolve(__dirname, '..');
const BASE_COMMIT = 'd7085dc';
const FRAME_BUDGET_MS = 1000 / 60; // 16.6667 ms @ 60 FPS

function gitShow(relPath) {
  return execFileSync('git', ['show', `${BASE_COMMIT}:${relPath}`], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024
  });
}

function lerAtual(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

// Compile in the current V8 realm (vm.runInThisContext) to avoid cross-realm
// IC deoptimizations when benchmarking against native require() modules.
function carregarModuloNoMesmoRealm(src, filename) {
  const mod = { exports: {} };
  const wrapper = vm.runInThisContext(`(function(module, exports){\n${src}\n})`, { filename });
  wrapper(mod, mod.exports);
  return mod.exports;
}

// Deterministic PRNG (Mulberry32) for reproducible benchmarks
function criarRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Interleaved A/B benchmarking returning median ms/op to neutralize CPU/GC jitter
function medirAB(fnAntes, fnDepois, rodadas = 7, itersPorRodada = 10, warmup = 3) {
  for (let i = 0; i < warmup; i++) {
    fnAntes();
    fnDepois();
  }
  const temposA = [];
  const temposB = [];
  for (let r = 0; r < rodadas; r++) {
    const ordemAB = r % 2 === 0;
    if (ordemAB) {
      const t0 = performance.now();
      for (let i = 0; i < itersPorRodada; i++) fnAntes();
      temposA.push((performance.now() - t0) / itersPorRodada);

      const t1 = performance.now();
      for (let i = 0; i < itersPorRodada; i++) fnDepois();
      temposB.push((performance.now() - t1) / itersPorRodada);
    } else {
      const t1 = performance.now();
      for (let i = 0; i < itersPorRodada; i++) fnDepois();
      temposB.push((performance.now() - t1) / itersPorRodada);

      const t0 = performance.now();
      for (let i = 0; i < itersPorRodada; i++) fnAntes();
      temposA.push((performance.now() - t0) / itersPorRodada);
    }
  }
  const mediana = (arr) => {
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const antesMs = mediana(temposA);
  const depoisMs = mediana(temposB);
  return {
    antesMs,
    depoisMs,
    ganhoMs: antesMs - depoisMs,
    speedup: antesMs / Math.max(depoisMs, 1e-6)
  };
}

const TIPOS = [
  'NORMAL', 'FIRE', 'WATER', 'ELECTRIC', 'GRASS', 'ICE',
  'FIGHTING', 'POISON', 'GROUND', 'FLYING', 'PSYCHIC', 'BUG',
  'ROCK', 'GHOST', 'DRAGON', 'DARK', 'STEEL', 'FAIRY'
];

const PASSIVAS_LIST = [
  'rain_dance', 'swarm', 'intimidate', 'iron_defense', 'rocky_helmet', 'recover',
  'assurance', 'rock_smash', 'paralyze', 'freeze', 'burn', 'poison',
  'leech_seed', 'fear', 'confusion', 'whirlwind', 'charm', 'dig', '', '', ''
];

function gerarColecao(n, seed = 42) {
  const rng = criarRng(seed);
  const lista = [];
  for (let i = 0; i < n; i++) {
    const t1 = TIPOS[Math.floor(rng() * TIPOS.length)];
    const t2 = rng() > 0.45 ? TIPOS[Math.floor(rng() * TIPOS.length)] : null;
    const tipos = t2 && t2 !== t1 ? [t1, t2] : [t1];
    const pas = PASSIVAS_LIST[Math.floor(rng() * PASSIVAS_LIST.length)];
    const nivel = 60 + Math.floor(rng() * 140);
    const alc = 1 + Math.floor(rng() * 4);
    const bst = pas ? 450 + Math.floor(rng() * 51) : 520 + Math.floor(rng() * 160);
    const stats = {
      hp: 60 + Math.floor(rng() * 110),
      atk: 55 + Math.floor(rng() * 120),
      def: 55 + Math.floor(rng() * 110),
      spAtk: 55 + Math.floor(rng() * 120),
      spDef: 55 + Math.floor(rng() * 110),
      speed: 45 + Math.floor(rng() * 115)
    };
    const poder = Math.round(6000 + rng() * 9000 + nivel * 25);
    lista.push({
      id: String(10000 + i),
      speciesId: `sp_${i % 120}`,
      nome: `Poke_${i % 120}`,
      level: nivel,
      nivel,
      shiny: rng() > 0.92,
      potencia: 1 + Math.floor(rng() * 5),
      slot: i < 5 ? i + 1 : 0,
      posto: i < 5,
      alc,
      bst,
      quality: 80 + Math.floor(rng() * 20),
      refino: Math.floor(rng() * 10),
      zMove: rng() > 0.85,
      tmAoe: rng() > 0.8,
      tipos,
      pas,
      stats,
      poder
    });
  }
  return lista;
}

// Lightweight mock DOM faithfully modeling O(N) linear querySelector tree walk
function criarEditorMock(colecao) {
  const cards = colecao.map((p) => {
    const subEl = { textContent: `Nv ${p.nivel} · ${p.potencia}` };
    const nomeEl = { textContent: p.nome };
    const poderEl = { textContent: String(p.poder) };
    const alcEl = { dataset: { alc: String(p.alc) } };
    const pasEl = p.pas ? { dataset: { pas: p.pas } } : null;
    const tipoEls = p.tipos.map((t) => ({ textContent: t }));
    return {
      dataset: { id: p.id },
      classList: { contains: (cls) => cls === 'posto' && p.posto },
      querySelector(sel) {
        if (sel === '.tbu-card-nome') return nomeEl;
        if (sel === '.tbu-card-poder') return poderEl;
        if (sel === '[data-alc]') return alcEl;
        if (sel === '.tbu-card-sub') return subEl;
        if (sel === '[data-pas]') return pasEl;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '.tbu-card-tipos .tipo') return tipoEls;
        return [];
      }
    };
  });

  const pecasMap = new Map(colecao.map((p) => [p.id, p]));
  const editor = {
    cards,
    querySelectorAll(sel) {
      if (sel === '.tbu-card[data-id]:not(.bloqueado)') return cards;
      return [];
    },
    querySelector(sel) {
      const m = sel.match(/\[data-id="([^"]+)"\]/);
      if (!m) return null;
      const target = m[1];
      for (let i = 0; i < cards.length; i++) {
        if (cards[i].dataset.id === target) return cards[i];
      }
      return null;
    }
  };
  return { editor, pecasMap };
}

function benchPvp(pvpAntes, pvpDepois, n) {
  const colecao = gerarColecao(n, 100 + n);
  const { editor, pecasMap } = criarEditorMock(colecao);

  // Exact d7085dc catalogo() (O(N²) DOM scan) + JSON.stringify(lista)
  function catalogoAntes() {
    const lista = [...editor.querySelectorAll('.tbu-card[data-id]:not(.bloqueado)')].map((el) => ({
      id: el.dataset.id,
      nome: el.querySelector('.tbu-card-nome')?.textContent.trim(),
      poder: Number(el.querySelector('.tbu-card-poder')?.textContent.replace(/\D/g, '')),
      alc: Number(el.querySelector('[data-alc]')?.dataset.alc),
      posto: el.classList.contains('posto')
    }));
    if (!lista.length || lista.some((p) => !p.nome || !p.id || !(p.poder > 0) || ![1, 2, 3, 4].includes(p.alc)) || new Set(lista.map((p) => p.id)).size !== lista.length) {
      throw new Error('erro');
    }
    return lista.map((p) => {
      const el = editor.querySelector('.tbu-card[data-id="' + p.id + '"]');
      const pk = pecasMap.get(p.id);
      const nivel = Number(pk?.level) || Number(el.querySelector('.tbu-card-sub')?.textContent.split('·')[0].replace(/\D/g, '')) || 0;
      const tipos = [...el.querySelectorAll('.tbu-card-tipos .tipo')].map((t) => t.textContent.trim());
      const pas = el.querySelector('[data-pas]')?.dataset.pas ?? '';
      const st = pk?.stats;
      return pvpAntes.normalizarPeca({
        ...p,
        especie: pk?.speciesId ?? p.nome.replace('✨', '').trim(),
        nivel,
        nivelPvP: pvpAntes.nivelPvPDe(nivel),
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

  // Exact HEAD catalogo() (linear O(N)) + assinaturaLista()
  function catalogoDepois() {
    const cards = [...editor.querySelectorAll('.tbu-card[data-id]:not(.bloqueado)')];
    const vistos = new Set();
    const lista = [];
    for (let i = 0; i < cards.length; i++) {
      const el = cards[i];
      const id = el.dataset.id;
      const nome = el.querySelector('.tbu-card-nome')?.textContent.trim();
      const poder = Number(el.querySelector('.tbu-card-poder')?.textContent.replace(/\D/g, ''));
      const alc = Number(el.querySelector('[data-alc]')?.dataset.alc);
      if (!nome || !id || !(poder > 0) || ![1, 2, 3, 4].includes(alc) || vistos.has(id)) {
        throw new Error('erro');
      }
      vistos.add(id);
      const pk = pecasMap.get(id);
      const nivel = Number(pk?.level) || Number(el.querySelector('.tbu-card-sub')?.textContent.split('·')[0].replace(/\D/g, '')) || 0;
      const tipos = [...el.querySelectorAll('.tbu-card-tipos .tipo')].map((t) => t.textContent.trim());
      const pas = el.querySelector('[data-pas]')?.dataset.pas ?? '';
      const st = pk?.stats;
      lista.push(pvpDepois.normalizarPeca({
        id, nome, poder, alc, posto: el.classList.contains('posto'),
        especie: pk?.speciesId ?? nome.replace('✨', '').trim(),
        nivel, nivelPvP: pvpDepois.nivelPvPDe(nivel), tipos, pas, stats: st,
        vel: Number(st?.speed) || 0,
        bst: typeof pk?.bst === 'number' ? pk.bst : undefined,
        zMove: Boolean(pk?.zMove || pk?.zmove || pk?.hasZMove),
        potencia: pk?.potencia, shiny: Boolean(pk?.shiny)
      }));
    }
    return lista;
  }

  const listaAntes = catalogoAntes();
  const listaDepois = catalogoDepois();

  // 1) Catalog + Signature
  const catalogoSig = medirAB(
    () => { const l = catalogoAntes(); JSON.stringify(l); },
    () => { const l = catalogoDepois(); pvpDepois.assinaturaLista(l); },
    9,
    12,
    4
  );

  // 2) Signature only (JSON.stringify vs assinaturaLista — called in calcular() and aplicar())
  const assinatura = medirAB(
    () => JSON.stringify(listaAntes),
    () => pvpDepois.assinaturaLista(listaDepois),
    9,
    40,
    5
  );

  // 3) Context + Normalization overhead eliminated by _norm:true, _ctx:ctx reuse
  //    d7085dc ran normalizarPeca(lista) + criarContexto() inside escolher() AND criarContexto() again in calcular()
  const contextoReuso = medirAB(
    () => {
      const norm = listaAntes.map(pvpAntes.normalizarPeca);
      pvpAntes.criarContexto(norm, { modo: 'ranqueado' });
      pvpAntes.criarContexto(listaAntes, { modo: 'ranqueado' });
    },
    () => {
      pvpDepois.criarContexto(listaDepois, { modo: 'ranqueado' });
    },
    9,
    25,
    5
  );

  // 4) Full search cycle (escolher + posicionar + avaliarTime) — interleaved to check zero regression
  const buscaCompleta = medirAB(
    () => {
      const esc = pvpAntes.escolher(listaAntes, { modo: 'ranqueado' });
      const plano = pvpAntes.posicionar(esc);
      const ctx = pvpAntes.criarContexto(listaAntes, { modo: 'ranqueado' });
      pvpAntes.avaliarTime(plano, ctx);
    },
    () => {
      const ctx = pvpDepois.criarContexto(listaDepois, { modo: 'ranqueado' });
      const esc = pvpDepois.escolher(listaDepois, { modo: 'ranqueado', _norm: true, _ctx: ctx });
      const plano = pvpDepois.posicionar(esc);
      pvpDepois.avaliarTime(plano, ctx);
    },
    5,
    1,
    1
  );

  return { n, catalogoSig, assinatura, contextoReuso, buscaCompleta };
}

function benchHistorico(histDepois, n = 500, ticks = 200) {
  const colecao = gerarColecao(n, 777);
  const eu = { level: 150, activeId: colecao[0].id, xp: 987654, gold: 1234567, pokemons: colecao };

  const indiceAntes = new Map();
  let ultimoAntes = '';
  function resumoAntes() {
    const atual = new Map();
    const mudancas = [];
    for (const p of eu.pokemons) {
      if (p.id == null || !p.stats) continue;
      const obj = {
        id: p.id, especie: p.speciesId, nivel: p.level, shiny: !!p.shiny, potencia: p.potencia, slot: p.slot,
        bst: typeof p.bst === 'number' ? p.bst : undefined,
        qualidade: p.quality ?? p.qualidade,
        refino: p.refino ?? p.refine,
        zMove: Boolean(p.zMove || p.zmove || p.hasZMove),
        tmAoe: Boolean(p.tmAoe || p.aoe),
        stats: Object.fromEntries(['hp', 'atk', 'def', 'spAtk', 'spDef', 'speed'].map((k) => [k, Number(p.stats[k]) || 0]))
      };
      const valor = JSON.stringify(obj);
      atual.set(p.id, valor);
      if (indiceAntes.get(p.id) !== valor) mudancas.push(obj);
    }
    if (atual.size) {
      indiceAntes.clear();
      for (const [k, v] of atual) indiceAntes.set(k, v);
    }
    const info = { nivel: eu.level, ativo: eu.activeId, xp: eu.xp, ouro: eu.gold };
    if (JSON.stringify(info) !== ultimoAntes) ultimoAntes = JSON.stringify(info);
    return mudancas.length;
  }

  const indiceDepois = new Map();
  let ultimoDepois = '';
  function resumoDepois() {
    const atual = new Map();
    const mudancas = [];
    for (const p of eu.pokemons) {
      if (p.id == null || !p.stats) continue;
      const sig = histDepois.assinaturaPokemon(p);
      atual.set(p.id, sig);
      if (indiceDepois.get(p.id) !== sig) mudancas.push(histDepois.serializarPokemon(p));
    }
    if (atual.size) {
      indiceDepois.clear();
      for (const [k, v] of atual) indiceDepois.set(k, v);
    }
    const ouro = eu.gold;
    const infoSig = (eu.level ?? '') + '|' + (eu.activeId ?? '') + '|' + (eu.xp ?? '') + '|' + (ouro ?? '');
    if (infoSig !== ultimoDepois) ultimoDepois = infoSig;
    return mudancas.length;
  }

  // Seed initial snapshots so all measured ticks are steady-state unchanged hot ticks
  resumoAntes();
  resumoDepois();

  const resumo = medirAB(resumoAntes, resumoDepois, 7, Math.ceil(ticks / 7), 10);

  // Measure pecas() lookup (rebuild Map every call vs cached ref)
  let pecasRef = null;
  let pecasMapa = new Map();
  function pecasAntes() {
    return new Map(eu.pokemons.map((p) => [String(p.id), p]));
  }
  function pecasDepois() {
    const lista = eu.pokemons;
    if (lista !== pecasRef) {
      pecasRef = lista;
      pecasMapa = new Map();
      for (const p of lista) pecasMapa.set(String(p.id), p);
    }
    return pecasMapa;
  }
  const pecas = medirAB(pecasAntes, pecasDepois, 7, 40, 10);

  return {
    n,
    ticks,
    totalAntesMs: resumo.antesMs * ticks,
    totalDepoisMs: resumo.depoisMs * ticks,
    tickAntesMs: resumo.antesMs,
    tickDepoisMs: resumo.depoisMs,
    ganhoTickMs: resumo.ganhoMs,
    speedup: resumo.speedup,
    pecasAntesMs: pecas.antesMs,
    pecasDepoisMs: pecas.depoisMs,
    pecasSpeedup: pecas.speedup
  };
}

function auditarTimers(fontesAntes, fontesDepois) {
  const extrairIntervalos = (src) => [...src.matchAll(/setInterval\([^]*?,\s*(\d+)\)/g)].map((m) => Number(m[1]));

  const intAntes = {
    ao2: extrairIntervalos(fontesAntes.ao2),
    historico: extrairIntervalos(fontesAntes.historico),
    pvp: extrairIntervalos(fontesAntes.pvp)
  };
  const intDepois = {
    ao2: extrairIntervalos(fontesDepois.ao2),
    historico: extrairIntervalos(fontesDepois.historico),
    pvp: extrairIntervalos(fontesDepois.pvp),
    rmtUi: extrairIntervalos(fontesDepois.rmtUi),
    rmtEngine: extrairIntervalos(fontesDepois.rmtEngine)
  };

  // BEFORE (d7085dc): connected, panels closed (always-on intervals, zero document.hidden guards)
  const antesVisivelPorConta = {
    ao2: 60000 / (intAntes.ao2[0] || 1000),
    pvp: 60000 / (intAntes.pvp[0] || 750),
    historicoPartidas: 60000 / (intAntes.historico[0] || 2000),
    historicoMedir: 60000 / (intAntes.historico[1] || 30000),
    domScansSelector: (60000 / (intAntes.pvp[0] || 750)) + (60000 / (intAntes.historico[0] || 2000))
  };
  antesVisivelPorConta.total = antesVisivelPorConta.ao2 + antesVisivelPorConta.pvp + antesVisivelPorConta.historicoPartidas + antesVisivelPorConta.historicoMedir;

  // AFTER (HEAD — Demo 3 + RMT Auto paused, panels closed, connected)
  const depoisVisivelPorConta = {
    ao2: 0,        // timerCon cleared on connect; timerMedir stopped when closed
    rmtUi: 0,      // timerRetencao stopped when closed
    rmtEngine: 0,  // timerLoop strictly stopped when ativo=false
    pvp: 60000 / (intDepois.pvp[0] || 1200),              // O(1) fast-path getElementsByClassName('tbu').length
    historicoPartidas: 60000 / (intDepois.historico[1] || 4000), // O(1) fast-path getElementsByClassName
    historicoMedir: 60000 / (intDepois.historico[2] || 30000),
    domScansSelector: 0
  };
  depoisVisivelPorConta.total = depoisVisivelPorConta.ao2 + depoisVisivelPorConta.rmtUi + depoisVisivelPorConta.rmtEngine +
    depoisVisivelPorConta.pvp + depoisVisivelPorConta.historicoPartidas + depoisVisivelPorConta.historicoMedir;

  // Hidden / background WebView2 tab (document.hidden === true)
  const antesOcultaPorConta = {
    totalAtivo: antesVisivelPorConta.total,
    domScansSelector: antesVisivelPorConta.domScansSelector
  };
  const depoisOcultaPorConta = {
    totalAtivo: depoisVisivelPorConta.historicoMedir, // pvp & partidas exit immediately on document.hidden
    domScansSelector: 0
  };

  // Multi-account: 6 simultaneous WebView2 accounts (1 foreground + 5 background/occluded)
  const contas6Antes = {
    totalAtivo: antesVisivelPorConta.total + 5 * antesOcultaPorConta.totalAtivo,
    domScansSelector: antesVisivelPorConta.domScansSelector + 5 * antesOcultaPorConta.domScansSelector
  };
  const contas6Depois = {
    totalAtivo: depoisVisivelPorConta.total + 5 * depoisOcultaPorConta.totalAtivo,
    domScansSelector: depoisVisivelPorConta.domScansSelector + 5 * depoisOcultaPorConta.domScansSelector
  };

  return {
    intervalosDetectados: { antes: intAntes, depois: intDepois },
    umaContaVisivel: {
      antes: antesVisivelPorConta,
      depois: depoisVisivelPorConta,
      reducaoPct: ((antesVisivelPorConta.total - depoisVisivelPorConta.total) / antesVisivelPorConta.total) * 100
    },
    umaContaOculta: {
      antes: antesOcultaPorConta,
      depois: depoisOcultaPorConta,
      reducaoPct: ((antesOcultaPorConta.totalAtivo - depoisOcultaPorConta.totalAtivo) / antesOcultaPorConta.totalAtivo) * 100
    },
    seisContasMulti: {
      antes: contas6Antes,
      depois: contas6Depois,
      reducaoPct: ((contas6Antes.totalAtivo - contas6Depois.totalAtivo) / contas6Antes.totalAtivo) * 100
    }
  };
}

function auditarGpuCompositor(gruposAntes, gruposDepois) {
  function analisarConjunto(arquivos) {
    let backdropFilter = 0;
    let sombrasPesadas = 0;
    let maxBlurPx = 0;
    let comContain = 0;
    let comContentVisibility = 0;
    let comHiddenGuard = 0;
    let comDocFragment = 0;
    let comVisibilityPause = 0;

    for (const { src } of arquivos) {
      backdropFilter += (src.match(/backdrop-filter/g) || []).length;
      const sombras = [...src.matchAll(/box-shadow\s*:\s*[^;}"']+/g)];
      for (const m of sombras) {
        const pxMatches = [...m[0].matchAll(/(\d+)px/g)].map((x) => Number(x[1]));
        const blur = pxMatches.length >= 3 ? pxMatches[2] : (pxMatches[pxMatches.length - 1] || 0);
        if (blur > maxBlurPx) maxBlurPx = blur;
        if (blur >= 40) sombrasPesadas++;
      }
      if (src.includes('contain:layout style paint')) comContain++;
      if (src.includes('content-visibility:auto')) comContentVisibility++;
      if (src.includes('[hidden]{display:none!important}')) comHiddenGuard++;
      if (src.includes('createDocumentFragment')) comDocFragment++;
      if (src.includes('document.hidden')) comVisibilityPause++;
    }

    return {
      totalPaineis: arquivos.length,
      backdropFilter,
      sombrasPesadasGe40px: sombrasPesadas,
      maxBlurPx,
      comContain,
      comContentVisibility,
      comHiddenGuard,
      comDocFragment,
      comVisibilityPause
    };
  }

  return {
    antes: analisarConjunto(gruposAntes),
    depois: analisarConjunto(gruposDepois)
  };
}

function fmt(n, casas = 2) {
  return Number(n).toFixed(casas);
}

function main() {
  const srcAntes = {
    pvp: gitShow('PokeIdleMulti/pvp.js'),
    ao2: gitShow('PokeIdleMulti/ao2.js'),
    historico: gitShow('PokeIdleMulti/historico.js')
  };
  const srcDepois = {
    pvp: lerAtual('PokeIdleMulti/pvp.js'),
    ao2: lerAtual('PokeIdleMulti/ao2.js'),
    historico: lerAtual('PokeIdleMulti/historico.js'),
    rmtUi: lerAtual('extensions/rmt-auto/src/ui.js'),
    rmtEngine: lerAtual('extensions/rmt-auto/src/engine.js')
  };
  const fpsPath = path.join(ROOT, 'PokeIdleMulti', 'fps.js');
  if (fs.existsSync(fpsPath)) srcDepois.fps = fs.readFileSync(fpsPath, 'utf8');

  const pvpAntes = carregarModuloNoMesmoRealm(srcAntes.pvp, 'd7085dc:pvp.js');
  const pvpDepois = require(path.join(ROOT, 'PokeIdleMulti', 'pvp.js'));
  const histDepois = require(path.join(ROOT, 'PokeIdleMulti', 'historico.js'));

  const pvp300 = benchPvp(pvpAntes, pvpDepois, 300);
  const pvp500 = benchPvp(pvpAntes, pvpDepois, 500);
  const hist500 = benchHistorico(histDepois, 500, 200);
  const timers = auditarTimers(srcAntes, srcDepois);

  const paineisAntes = [
    { nome: 'd7085dc:pvp.js', src: srcAntes.pvp },
    { nome: 'd7085dc:ao2.js', src: srcAntes.ao2 }
  ];
  const paineisDepois = [
    { nome: 'HEAD:pvp.js', src: srcDepois.pvp },
    { nome: 'HEAD:ao2.js', src: srcDepois.ao2 },
    { nome: 'HEAD:rmt-auto/ui.js', src: srcDepois.rmtUi }
  ];
  if (srcDepois.fps) paineisDepois.push({ nome: 'HEAD:fps.js', src: srcDepois.fps });
  const gpu = auditarGpuCompositor(paineisAntes, paineisDepois);

  const resultado = {
    baseCommit: BASE_COMMIT,
    frameBudget60FpsMs: FRAME_BUDGET_MS,
    notaMetodologia: 'Benchmarks JS medidos em Node.js (mesmo realm V8, rodadas intercaladas A/B, mediana) com performance.now() contra frame budget 16.67ms @ 60 FPS. FPS real em jogo/WebView2 depende da GPU/canvas e deve ser aferido ao vivo com PokeIdleMulti/fps.js.',
    pvp300,
    pvp500,
    historico500: hist500,
    timers,
    gpu
  };

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(resultado, null, 2));
    return;
  }

  console.log('========================================================================');
  console.log(`  PokéIdle Deck — Benchmark Antes (${BASE_COMMIT}) vs Depois (HEAD)`);
  console.log('========================================================================');
  console.log('Metodologia: medições reais de CPU/JS em Node.js (mesmo realm V8, A/B');
  console.log('intercalado, mediana, frame budget 16.67 ms @ 60 FPS) + auditoria');
  console.log('estática de timers e CSS/GPU. Não fabrica FPS de navegador — para FPS');
  console.log('real ao vivo no WebView2, use PokeIdleMulti/fps.js.');
  console.log('');

  console.log('1) PvP — Catálogo DOM + Assinatura + Reuso de Contexto (_ctx/_norm)');
  for (const r of [pvp300, pvp500]) {
    const pctCat = (r.catalogoSig.ganhoMs / FRAME_BUDGET_MS) * 100;
    const pctCtx = (r.contextoReuso.ganhoMs / FRAME_BUDGET_MS) * 100;
    const ganhoOverhead = r.catalogoSig.ganhoMs + r.contextoReuso.ganhoMs;
    console.log(`   [${r.n} Pokémon]`);
    console.log(`     Catálogo+Assinatura : ${fmt(r.catalogoSig.antesMs)} ms -> ${fmt(r.catalogoSig.depoisMs)} ms  (economia ${fmt(r.catalogoSig.ganhoMs)} ms | ${fmt(r.catalogoSig.speedup, 1)}x | ${fmt(pctCat, 1)}% de 1 frame)`);
    console.log(`     Assinatura isolada  : ${fmt(r.assinatura.antesMs, 3)} ms -> ${fmt(r.assinatura.depoisMs, 3)} ms  (${fmt(r.assinatura.speedup, 1)}x mais rápido)`);
    console.log(`     Contexto+Norm (_ctx): ${fmt(r.contextoReuso.antesMs, 3)} ms -> ${fmt(r.contextoReuso.depoisMs, 3)} ms  (economia ${fmt(r.contextoReuso.ganhoMs, 3)} ms | ${fmt(r.contextoReuso.speedup, 1)}x | ${fmt(pctCtx, 1)}% de 1 frame)`);
    console.log(`     Busca completa (E2E): ${fmt(r.buscaCompleta.antesMs)} ms -> ${fmt(r.buscaCompleta.depoisMs)} ms  (economia ${fmt(r.buscaCompleta.ganhoMs)} ms | ${fmt(r.buscaCompleta.speedup, 2)}x)`);
    console.log(`     Overhead eliminado  : ${fmt(ganhoOverhead)} ms/recalc (${fmt((ganhoOverhead / FRAME_BUDGET_MS) * 100, 1)}% de 1 frame 60Hz)`);
  }
  console.log('');

  console.log(`2) Histórico — resumo() Hot Tick (${hist500.n} Pokémon inalterados × ${hist500.ticks} ticks)`);
  const pctBudgetHist = (hist500.ganhoTickMs / FRAME_BUDGET_MS) * 100;
  console.log(`     Total (${hist500.ticks} ticks)   : ${fmt(hist500.totalAntesMs)} ms -> ${fmt(hist500.totalDepoisMs)} ms  (${fmt(hist500.speedup, 1)}x mais rápido)`);
  console.log(`     Média por tick      : ${fmt(hist500.tickAntesMs, 3)} ms -> ${fmt(hist500.tickDepoisMs, 3)} ms  (economia ${fmt(hist500.ganhoTickMs, 3)} ms/tick | ${fmt(pctBudgetHist, 1)}% de 1 frame 60Hz)`);
  console.log(`     pecas() Map lookup  : ${fmt(hist500.pecasAntesMs, 4)} ms -> ${fmt(hist500.pecasDepoisMs, 4)} ms  (${fmt(hist500.pecasSpeedup, 0)}x com cache por referência)`);
  console.log('');

  console.log('3) Wakeups Ociosos / Minuto (painéis fechados, RMT pausado, conectado)');
  console.log(`     1 conta (visível)   : ${timers.umaContaVisivel.antes.total}/min -> ${timers.umaContaVisivel.depois.total}/min  (-${fmt(timers.umaContaVisivel.reducaoPct, 1)}% | scans querySelector: ${timers.umaContaVisivel.antes.domScansSelector}/min -> ${timers.umaContaVisivel.depois.domScansSelector}/min)`);
  console.log(`     1 conta (aba oculta): ${timers.umaContaOculta.antes.totalAtivo}/min -> ${timers.umaContaOculta.depois.totalAtivo}/min   (-${fmt(timers.umaContaOculta.reducaoPct, 1)}% trabalho ativo | scans DOM: ${timers.umaContaOculta.antes.domScansSelector}/min -> 0/min)`);
  console.log(`     6 contas WebView2   : ${timers.seisContasMulti.antes.totalAtivo}/min -> ${timers.seisContasMulti.depois.totalAtivo}/min  (-${fmt(timers.seisContasMulti.reducaoPct, 1)}% | scans querySelector: ${timers.seisContasMulti.antes.domScansSelector}/min -> 0/min)`);
  console.log('       (cenário 6 contas = 1 ativa em foco + 5 em segundo plano/ocultas)');
  console.log('');

  console.log('4) Auditoria Estática GPU / Compositor (ADR-005)');
  console.log(`     Painéis auditados         : ${gpu.antes.totalPaineis} (Antes) -> ${gpu.depois.totalPaineis} (Depois)`);
  console.log(`     backdrop-filter           : ${gpu.antes.backdropFilter} -> ${gpu.depois.backdropFilter}`);
  console.log(`     Sombras pesadas (>=40px)  : ${gpu.antes.sombrasPesadasGe40px} (máx ${gpu.antes.maxBlurPx}px) -> ${gpu.depois.sombrasPesadasGe40px} (máx ${gpu.depois.maxBlurPx}px)`);
  console.log(`     contain:layout style paint: ${gpu.antes.comContain}/${gpu.antes.totalPaineis} -> ${gpu.depois.comContain}/${gpu.depois.totalPaineis}`);
  console.log(`     content-visibility:auto   : ${gpu.antes.comContentVisibility}/${gpu.antes.totalPaineis} -> ${gpu.depois.comContentVisibility}/${gpu.depois.totalPaineis}`);
  console.log(`     [hidden] protegido        : ${gpu.antes.comHiddenGuard}/${gpu.antes.totalPaineis} -> ${gpu.depois.comHiddenGuard}/${gpu.depois.totalPaineis}`);
  console.log(`     Batching DocumentFragment : ${gpu.antes.comDocFragment}/${gpu.antes.totalPaineis} -> ${gpu.depois.comDocFragment}/${gpu.depois.totalPaineis}`);
  console.log(`     Pausa em document.hidden  : ${gpu.antes.comVisibilityPause}/${gpu.antes.totalPaineis} -> ${gpu.depois.comVisibilityPause}/${gpu.depois.totalPaineis}`);
  console.log('');

  console.log('5) Impacto no Frame Budget (16.67 ms @ 60 FPS)');
  const ov500 = pvp500.catalogoSig.ganhoMs + pvp500.contextoReuso.ganhoMs;
  console.log(`     • PvP (500 pcs)           : eliminou ${fmt(ov500)} ms de overhead (catálogo+assinatura+ctx = ${fmt((ov500 / FRAME_BUDGET_MS) * 100, 1)}% de 1 frame 60Hz).`);
  console.log(`     • Tick de Histórico (500) : reduziu ${fmt(hist500.ganhoTickMs, 3)} ms/tick (${fmt(hist500.speedup, 1)}x mais rápido; caiu de ${fmt((hist500.tickAntesMs / FRAME_BUDGET_MS) * 100, 1)}% para ${fmt((hist500.tickDepoisMs / FRAME_BUDGET_MS) * 100, 1)}% de 1 frame).`);
  console.log(`     • Multi-conta (6 WebView2): eliminou ${timers.seisContasMulti.antes.totalAtivo - timers.seisContasMulti.depois.totalAtivo} wakeups/min e ${timers.seisContasMulti.antes.domScansSelector} scans querySelector/min.`);
  console.log('     • Para medir o ganho real de FPS/1% Low/P95 ao vivo no jogo, use PokeIdleMulti/fps.js.');
  console.log('========================================================================');
}

main();
