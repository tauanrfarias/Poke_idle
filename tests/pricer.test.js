'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const pricer = require('../extensions/rmt-auto/src/pricer.js');

const PRICER_SRC = fs.readFileSync(
  path.join(__dirname, '../extensions/rmt-auto/src/pricer.js'),
  'utf8',
);

function makeListing(overrides = {}) {
  const { ficha: fichaOv, ...rest } = overrides;
  return {
    id: 'l_default',
    tipo: 'pokemon',
    moeda: 'gold',
    preco: 10000,
    estado: 'aberto',
    vendedorId: 999,
    compravelEm: 0,
    ...rest,
    ficha: {
      speciesId: 6,
      nome: 'Charizard',
      qualidade: 1.4,
      potencia: 4,
      ivs: { hp: 28, atk: 28, def: 28, spAtk: 28, spDef: 28, speed: 28 },
      level: 80,
      xp: 0,
      shiny: false,
      mega: false,
      lendario: false,
      outland: false,
      ...(fichaOv || {}),
    },
  };
}

function makeFakeHook({ conectado = true, euId = 777, vitrine = null } = {}) {
  const listeners = new Map();
  let isConnected = conectado;
  return {
    conectado: () => isConnected,
    setConectado: (v) => { isConnected = !!v; },
    eu: () => ({ id: euId, nick: 'Tester' }),
    cacheVitrine: () => vitrine,
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event)?.delete(fn);
    },
    emit(event, payload) {
      for (const fn of listeners.get(event) ?? []) fn(payload);
    },
  };
}

test('1. species matching: speciesId vs nome, leading zeros, accents, whitespace, mega forms, legendary by name', () => {
  const marketCharizard = makeListing({
    id: 'c1',
    ficha: { speciesId: 6, nome: 'Charizard' },
  });

  // Target with string speciesId or no speciesId matches numeric speciesId market listing
  assert.equal(pricer.mesmoPokemon({ nome: 'Charizard', speciesId: 'charizard' }, marketCharizard), true);
  assert.equal(pricer.mesmoPokemon({ nome: 'Charizard' }, marketCharizard), true);
  assert.equal(pricer.mesmoPokemon({ speciesId: 'charizard' }, marketCharizard), true);
  assert.equal(pricer.mesmoPokemon({ speciesId: '006', nome: 'Charizard' }, marketCharizard), true);
  assert.equal(pricer.mesmoPokemon({ speciesId: 6 }, marketCharizard), true);
  assert.equal(pricer.mesmoPokemon({ speciesId: 25, nome: 'Pikachu' }, marketCharizard), false);

  // Accents & whitespace normalization
  const marketFlabebe = makeListing({
    id: 'f1',
    ficha: { speciesId: 669, nome: 'Flabebe' },
  });
  assert.equal(pricer.mesmoPokemon({ nome: 'Flabébé' }, marketFlabebe), true);
  assert.equal(pricer.mesmoPokemon({ nome: '  FLABÉBÉ  ' }, marketFlabebe), true);

  // Mega form isolation & extra internal whitespace
  const marketMegaX = makeListing({
    id: 'mx1',
    ficha: { speciesId: 3006, nome: 'Mega Charizard X', mega: true },
  });
  assert.equal(pricer.mesmoPokemon({ nome: '  Mega   Charizard  X  ' }, marketMegaX), true);
  assert.equal(pricer.mesmoPokemon({ nome: 'Mega Charizard X' }, marketCharizard), false);
  assert.equal(pricer.mesmoPokemon({ nome: 'Charizard' }, marketMegaX), false);

  // Legendary queried by name-only (without speciesId) matches market listing with numeric legendary Dex ID
  const marketMewtwo = makeListing({
    id: 'm1',
    ficha: { speciesId: 150, nome: 'Mewtwo', lendario: undefined },
  });
  assert.equal(pricer.mesmoPokemon({ nome: 'Mewtwo' }, marketMewtwo), true);
  assert.equal(pricer.mesmoPokemon({ nome: 'Mewtwo', lendario: true }, marketMewtwo), true);
  // Explicit contradiction still rejected
  assert.equal(pricer.mesmoPokemon({ nome: 'Mewtwo', lendario: false }, marketMewtwo), false);
});

test('2. variant isolation (shiny, mega, lendario, outland) and respeitarVariante: false override', () => {
  const base = { nome: 'Charizard', speciesId: 6 };
  const shinyListing = makeListing({ id: 'v1', ficha: { speciesId: 6, nome: 'Charizard', shiny: true } });
  const megaFlagListing = makeListing({ id: 'v2', ficha: { speciesId: 6, nome: 'Charizard', mega: true } });
  const outlandListing = makeListing({ id: 'v3', ficha: { speciesId: 6, nome: 'Charizard', outland: true } });
  const outlandIdListing = makeListing({ id: 'v4', ficha: { speciesId: 2006, nome: 'Outland Charizard' } });

  assert.equal(pricer.mesmoPokemon(base, shinyListing), false);
  assert.equal(pricer.mesmoPokemon(base, megaFlagListing), false);
  assert.equal(pricer.mesmoPokemon(base, outlandListing), false);
  assert.equal(pricer.mesmoPokemon(base, outlandIdListing), false);

  // Matching same variant works
  assert.equal(pricer.mesmoPokemon({ ...base, shiny: true }, shinyListing), true);
  assert.equal(pricer.mesmoPokemon({ nome: 'Outland Charizard' }, outlandIdListing), true);

  // Explicit lendario flag mismatch isolated
  assert.equal(
    pricer.mesmoPokemon(
      { nome: 'CustomMon', lendario: true },
      makeListing({ id: 'v5', ficha: { speciesId: null, nome: 'CustomMon', lendario: false } }),
    ),
    false,
  );

  // respeitarVariante: false merges shiny/mega/outland when same species
  assert.equal(pricer.mesmoPokemon(base, shinyListing, { respeitarVariante: false }), true);
  assert.equal(pricer.mesmoPokemon(base, megaFlagListing, { respeitarVariante: false }), true);
  assert.equal(pricer.mesmoPokemon(base, outlandListing, { respeitarVariante: false }), true);
});

test('3. listing filters: excludes items, closed listings, zero/negative price, and own seller listings (meuId)', () => {
  const target = { nome: 'Charizard', speciesId: 6, qualidade: 1.4, potencia: 4, ivTotal: 168, level: 80 };
  const valid = makeListing({ id: 'ok1', vendedorId: 500, preco: 25000 });
  const itemListing = { id: 'it1', tipo: 'item', moeda: 'gold', preco: 500, estado: 'aberto', nome: 'Charizard' };
  const soldListing = makeListing({ id: 's1', estado: 'vendido', preco: 10000 });
  const zeroPrice = makeListing({ id: 'z1', preco: 0 });
  const negPrice = makeListing({ id: 'n1', preco: -500 });
  const myOwn = makeListing({ id: 'me1', vendedorId: 777, preco: 9999 });

  assert.equal(pricer.mesmoPokemon(target, valid, { meuId: 777 }), true);
  assert.equal(pricer.mesmoPokemon(target, itemListing, { meuId: 777 }), false);
  assert.equal(pricer.mesmoPokemon(target, soldListing, { meuId: 777 }), false);
  assert.equal(pricer.mesmoPokemon(target, zeroPrice, { meuId: 777 }), false);
  assert.equal(pricer.mesmoPokemon(target, negPrice, { meuId: 777 }), false);
  assert.equal(pricer.mesmoPokemon(target, myOwn, { meuId: 777 }), false);

  const report = pricer.precificarPokemon(
    target,
    [valid, itemListing, soldListing, zeroPrice, negPrice, myOwn],
    { meuId: 777 },
  );
  assert.equal(report.totalMesmoNome, 1);
  assert.equal(report.ouros.faixa20.amostra, 1);
  assert.equal(report.ouros.faixa20.media, 25000);
});

test('4. attribute normalization: qualidade (decimal, percent, comma string, clamping, invalid/null)', () => {
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: 1.45 }).qualidade, 1.45);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: 0.8 }).qualidade, 0.8);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: 1.8 }).qualidade, 1.8);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: 145 }).qualidade, 1.45);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: 80 }).qualidade, 0.8);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: 180 }).qualidade, 1.8);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: '1,45' }).qualidade, 1.45);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: '145%' }).qualidade, 1.45);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: '145,5%' }).qualidade, 1.455);
  // Clamping out-of-range valid numbers
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: 0.3 }).qualidade, 0.8);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', qualidade: 250 }).qualidade, 1.8);
  // Invalid / null / zero / negative
  for (const bad of [null, undefined, '', 'abc', 0, -1.2, NaN, Infinity, false]) {
    const n = pricer.normalizarAlvo({ nome: 'A', qualidade: bad });
    assert.equal(n.qualidade, null, `expected null for qualidade=${String(bad)}`);
    assert.equal(n.temQualidade, false, `expected temQualidade=false for qualidade=${String(bad)}`);
  }
});

test('5. attribute normalization: potencia (0, null, "P5", "p 3", 1..5, clamping, invalid)', () => {
  for (let p = 1; p <= 5; p++) {
    const n = pricer.normalizarAlvo({ nome: 'A', potencia: p });
    assert.equal(n.potencia, p);
    assert.equal(n.temPotencia, true);
  }
  assert.equal(pricer.normalizarAlvo({ nome: 'A', potencia: 'P5' }).potencia, 5);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', potencia: 'p3' }).potencia, 3);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', potencia: 'P 4' }).potencia, 4);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', potencia: 'P9' }).potencia, 5);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', pot: '2' }).potencia, 2);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', power: 7 }).potencia, 5);

  for (const bad of [0, '0', 'P0', -2, null, undefined, '', 'abc', 'Pabc', NaN]) {
    const n = pricer.normalizarAlvo({ nome: 'A', potencia: bad });
    assert.equal(n.potencia, null, `expected null for potencia=${String(bad)}`);
    assert.equal(n.temPotencia, false, `expected temPotencia=false for potencia=${String(bad)}`);
  }
});

test('6. attribute normalization: ivs alternate keys, mixed casing, arrays, flat keys, and partial objects', () => {
  // Alternate keys (spa/sp_atk, spd/sp_def, spe/vel)
  const alt1 = pricer.normalizarAlvo({
    nome: 'A',
    ivs: { hp: 30, atk: 28, def: 26, spa: 31, spd: 29, spe: 32 },
  });
  assert.equal(alt1.temIvsDetalhados, true);
  assert.equal(alt1.ivTotal, 176);
  assert.deepEqual(alt1.ivs, { hp: 30, atk: 28, def: 26, spAtk: 31, spDef: 29, speed: 32 });

  const alt2 = pricer.normalizarAlvo({
    nome: 'A',
    ivs: { VIDA: 20, ataque: 21, defesa: 22, sp_atk: 23, sp_def: 24, vel: 25 },
  });
  assert.equal(alt2.temIvsDetalhados, true);
  assert.equal(alt2.ivTotal, 135);
  assert.deepEqual(alt2.ivs, { hp: 20, atk: 21, def: 22, spAtk: 23, spDef: 24, speed: 25 });

  // Array form + clamping (0 -> 1, 50 -> 32)
  const arrNorm = pricer.normalizarAlvo({ nome: 'A', ivs: [0, 50, 20, 20, 20, 20] });
  assert.equal(arrNorm.temIvsDetalhados, true);
  assert.deepEqual(arrNorm.ivs, { hp: 1, atk: 32, def: 20, spAtk: 20, spDef: 20, speed: 20 });
  assert.equal(arrNorm.ivTotal, 113);

  // Flat keys
  const flatNorm = pricer.normalizarAlvo({
    nome: 'A',
    ivHp: 10, ivAtk: 11, ivDef: 12, ivSpAtk: 13, ivSpDef: 14, ivSpeed: 15,
  });
  assert.equal(flatNorm.temIvsDetalhados, true);
  assert.equal(flatNorm.ivTotal, 75);

  // Partial stat object WITHOUT ivTotal must NOT fabricate a partial sum
  const partialOnly = pricer.normalizarAlvo({ nome: 'A', ivs: { hp: 30, atk: 30, def: 30 } });
  assert.equal(partialOnly.temIvsDetalhados, false);
  assert.equal(partialOnly.temIv, false);
  assert.equal(partialOnly.ivTotal, null);

  // Partial stat object WITH ivTotal falls back cleanly to ivTotal
  const partialWithTotal = pricer.normalizarAlvo({
    nome: 'A',
    ivs: { hp: 30, atk: 30 },
    ivTotal: 155,
  });
  assert.equal(partialWithTotal.temIvsDetalhados, false);
  assert.equal(partialWithTotal.temIv, true);
  assert.equal(partialWithTotal.ivTotal, 155);
});

test('7. XP normalization & impact: differentiates same-level XP AND cross-level XP', () => {
  // Same level (80) with different intra-level XP via xpAtual/xpProximo
  const lvl80Low = pricer.normalizarAlvo({ nome: 'A', level: 80, xpAtual: 500, xpProximo: 10000 });
  const lvl80Mid = pricer.normalizarAlvo({ nome: 'A', level: 80, xpAtual: 5000, xpProximo: 10000 });
  const lvl80High = pricer.normalizarAlvo({ nome: 'A', level: 80, xpAtual: 9500, xpProximo: 10000 });
  const lvl81Base = pricer.normalizarAlvo({ nome: 'A', level: 81, xp: 0 });

  assert.ok(lvl80Low.xpEfetivo < lvl80Mid.xpEfetivo, 'mid XP must exceed low XP at same level');
  assert.ok(lvl80Mid.xpEfetivo < lvl80High.xpEfetivo, 'high XP must exceed mid XP at same level');
  assert.ok(lvl80High.xpEfetivo < lvl81Base.xpEfetivo, 'intra-level XP must stay below next level base');

  // Similarity reflects intra-level XP closeness
  const simLowMid = pricer.calcularSimilaridade(lvl80Low, lvl80Mid).detalhes.xp;
  const simLowHigh = pricer.calcularSimilaridade(lvl80Low, lvl80High).detalhes.xp;
  assert.ok(simLowMid < 1, 'different XP at same level must yield simXp < 1');
  assert.ok(simLowMid > simLowHigh, 'closer intra-level XP must yield higher simXp');

  // xpPct edge cases: "1%" vs "50%" vs 0.5 vs 50
  const pct1Str = pricer.normalizarAlvo({ nome: 'A', level: 80, xpPct: '1%' });
  const pct50Str = pricer.normalizarAlvo({ nome: 'A', level: 80, xpPct: '50%' });
  const pct50Num = pricer.normalizarAlvo({ nome: 'A', level: 80, xpPct: 50 });
  const pctHalf = pricer.normalizarAlvo({ nome: 'A', level: 80, xpPct: 0.5 });
  assert.equal(pct50Str.xpEfetivo, pct50Num.xpEfetivo);
  assert.equal(pct50Num.xpEfetivo, pctHalf.xpEfetivo);
  assert.ok(pct1Str.xpEfetivo < pct50Str.xpEfetivo, '"1%" must mean 1%, not 100%');

  // xpTotal & exp aliases
  assert.equal(pricer.normalizarAlvo({ nome: 'A', xpTotal: 5500000 }).xpEfetivo, 5500000);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', exp: 42000 }).xpEfetivo, 42000);
  assert.equal(pricer.normalizarAlvo({ nome: 'A', xp: 0 }).temXp, false);

  // Cross-level XP differentiation
  const lvl50 = pricer.normalizarAlvo({ nome: 'A', level: 50 });
  const lvl55 = pricer.normalizarAlvo({ nome: 'A', level: 55 });
  const lvl100 = pricer.normalizarAlvo({ nome: 'A', level: 100 });
  const sim50_55 = pricer.calcularSimilaridade(lvl50, lvl55).detalhes.xp;
  const sim50_100 = pricer.calcularSimilaridade(lvl50, lvl100).detalhes.xp;
  assert.ok(sim50_55 > 0.7 && sim50_55 < 1);
  assert.ok(sim50_100 < 0.5 && sim50_100 < sim50_55);
});

test('8. similarity math: exact identity, symmetry, per-stat IV distribution, missing-field penalty, zero weights', () => {
  const pkA = {
    nome: 'Charizard',
    qualidade: 1.5,
    potencia: 4,
    ivs: { hp: 32, atk: 32, def: 32, spAtk: 8, spDef: 8, speed: 8 }, // sum 120
    level: 80,
    xp: 2000,
  };
  const pkB = {
    nome: 'Charizard',
    qualidade: 1.5,
    potencia: 4,
    ivs: { hp: 8, atk: 8, def: 8, spAtk: 32, spDef: 32, speed: 32 }, // same sum 120, opposite stats
    level: 80,
    xp: 2000,
  };
  const pkC = {
    nome: 'Charizard',
    qualidade: 1.1,
    potencia: 2,
    ivTotal: 120,
    level: 60,
  };

  // Exact self-similarity = 1
  const selfSim = pricer.calcularSimilaridade(pkA, pkA);
  assert.equal(selfSim.score, 1);
  assert.equal(selfSim.percentual, 100);

  // Symmetry
  assert.equal(
    pricer.calcularSimilaridade(pkA, pkC).score,
    pricer.calcularSimilaridade(pkC, pkA).score,
  );

  // Same ivTotal (120) with opposite stat distribution scores < 1 on ivs
  const distSim = pricer.calcularSimilaridade(pkA, pkB);
  assert.ok(distSim.detalhes.ivs < 0.7, `expected per-stat IV penalty, got ${distSim.detalhes.ivs}`);
  assert.ok(distSim.score < 1);

  // Detailed IVs vs total-only IVs gracefully uses ivTotal
  const mixedIv = pricer.calcularSimilaridade(pkA, pkC);
  assert.equal(mixedIv.detalhes.ivs, 1);

  // Missing attribute redistributes weights and applies 0.95^k penalty
  const missingPot = pricer.calcularSimilaridade(
    { nome: 'Charizard', qualidade: 1.5, ivTotal: 150, level: 80 },
    { nome: 'Charizard', qualidade: 1.5, ivTotal: 150, level: 80 },
  );
  assert.equal(missingPot.detalhes.potencia, null);
  assert.equal(missingPot.score, 0.95);

  // Zero comparable attributes / zero weights never yield NaN
  const emptySim = pricer.calcularSimilaridade({ nome: 'Charizard' }, { nome: 'Charizard' });
  assert.equal(emptySim.score, 0);
  const zeroWeight = pricer.calcularSimilaridade(pkA, pkA, {
    pesos: { qualidade: 0, potencia: 0, ivs: 0, xp: 0 },
  });
  assert.equal(zeroWeight.score, 0);
});

test('9. tier semantics: cumulative 85/50/20, exclusive sum invariant, <20% excluded, 3 Gemas + 3 Ouros independent', () => {
  const target = {
    speciesId: 6,
    nome: 'Charizard',
    qualidade: 1.8,
    potencia: 5,
    ivTotal: 192,
    level: 100,
  };

  // Craft listings across every similarity tier for both gold and orb
  const listings = [
    // GOLD: 1 in >=85%, 1 in 50..85%, 1 in 20..50%, 1 in <20%
    makeListing({
      id: 'g85', moeda: 'gold', preco: 100000,
      ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.8, potencia: 5, ivTotal: 192, level: 100, ivs: null },
    }),
    makeListing({
      id: 'g50', moeda: 'gold', preco: 50000,
      ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 3, ivTotal: 140, level: 85, ivs: null },
    }),
    makeListing({
      id: 'g20', moeda: 'gold', preco: 20000,
      ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.0, potencia: 1, ivTotal: 80, level: 55, ivs: null },
    }),
    makeListing({
      id: 'g00', moeda: 'gold', preco: 5000,
      ficha: { speciesId: 6, nome: 'Charizard', qualidade: 0.8, potencia: 1, ivTotal: 6, level: 5, ivs: null },
    }),
    // ORB (Gemas): 2 in >=85%, 1 in 50..85%
    makeListing({
      id: 'o85a', moeda: 'orb', preco: 400,
      ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.8, potencia: 5, ivTotal: 192, level: 100, ivs: null },
    }),
    makeListing({
      id: 'o85b', moeda: 'orb', preco: 600,
      ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.75, potencia: 5, ivTotal: 188, level: 98, ivs: null },
    }),
    makeListing({
      id: 'o50', moeda: 'orb', preco: 200,
      ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.3, potencia: 3, ivTotal: 130, level: 80, ivs: null },
    }),
  ];

  const report = pricer.precificarPokemon(target, listings);

  // Check gold tier invariants
  const g = report.ouros;
  assert.equal(g.totalComparaveis, 4);
  assert.equal(g.faixa85.amostra, 1);
  assert.equal(g.faixa50.amostra, 2);
  assert.equal(g.faixa20.amostra, 3);
  assert.ok(g.faixa85.amostra <= g.faixa50.amostra && g.faixa50.amostra <= g.faixa20.amostra);
  assert.equal(
    g.faixa85.amostraExclusiva + g.faixa50.amostraExclusiva + g.faixa20.amostraExclusiva,
    g.faixa20.amostra,
  );
  assert.equal(g.faixa85.media, 100000);
  // <20% listing (g00) excluded from all 3 tiers
  const g00Comp = report.comparaveis.ouros.find((c) => c.id === 'g00');
  assert.ok(g00Comp && g00Comp.similaridade.score < 0.2);
  assert.equal(g00Comp.faixaId, null);

  // Check orb (Gemas) tier invariants & complete currency independence
  const o = report.gemas;
  assert.equal(o.totalComparaveis, 3);
  assert.equal(o.faixa85.amostra, 2);
  assert.equal(o.faixa50.amostra, 3);
  assert.equal(o.faixa20.amostra, 3);
  assert.equal(o.faixa85.amostraExclusiva, 2);
  assert.equal(o.faixa50.amostraExclusiva, 1);
  assert.equal(o.faixa20.amostraExclusiva, 0);
  assert.equal(
    o.faixa85.amostraExclusiva + o.faixa50.amostraExclusiva + o.faixa20.amostraExclusiva,
    o.faixa20.amostra,
  );
  // Orb averages stay in orb scale (~200-600), zero gold leakage (~100000)
  assert.ok(o.faixa85.media >= 400 && o.faixa85.media <= 600);
  assert.ok(o.faixa50.media >= 200 && o.faixa50.media <= 600);
  assert.ok(o.faixa20.media === o.faixa50.media);
});

test('10. outlier guard: IQR === 0 rejects extreme trolls while NEVER discarding identical legitimate prices', () => {
  const target = { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 4, ivTotal: 168, level: 80 };

  // 4 identical legitimate prices (IQR === 0) -> keep ALL 4
  const identical4 = [1, 2, 3, 4].map((i) => makeListing({ id: `id${i}`, preco: 10000 }));
  const repIdentical = pricer.precificarPokemon(target, identical4);
  assert.equal(repIdentical.ouros.faixa85.amostra, 4);
  assert.equal(repIdentical.ouros.faixa85.amostraFiltrada, 4);
  assert.equal(repIdentical.ouros.faixa85.outliersRemovidos, 0);
  assert.equal(repIdentical.ouros.faixa85.media, 10000);

  // 4 identical + 1 extreme upper troll (IQR === 0) -> reject troll
  const iqrZeroUpperTroll = [
    ...identical4,
    makeListing({ id: 'troll_hi', preco: 999999999 }),
  ];
  const repUpper = pricer.precificarPokemon(target, iqrZeroUpperTroll);
  assert.equal(repUpper.ouros.faixa85.amostra, 5);
  assert.equal(repUpper.ouros.faixa85.amostraFiltrada, 4);
  assert.equal(repUpper.ouros.faixa85.outliersRemovidos, 1);
  assert.equal(repUpper.ouros.faixa85.media, 10000);
  assert.ok(repUpper.ouros.faixa85.mediaBruta > 100000000);

  // 4 identical + 1 extreme lower troll (IQR === 0) -> reject troll
  const iqrZeroLowerTroll = [
    makeListing({ id: 'troll_lo', preco: 100 }),
    ...identical4,
  ];
  const repLower = pricer.precificarPokemon(target, iqrZeroLowerTroll);
  assert.equal(repLower.ouros.faixa85.amostraFiltrada, 4);
  assert.equal(repLower.ouros.faixa85.outliersRemovidos, 1);
  assert.equal(repLower.ouros.faixa85.media, 10000);

  // n = 4 with 3 identical + 1 extreme troll ([10000, 10000, 10000, 999999999]) -> reject troll
  const threePlusTroll = [
    makeListing({ id: 'a1', preco: 10000 }),
    makeListing({ id: 'a2', preco: 10000 }),
    makeListing({ id: 'a3', preco: 10000 }),
    makeListing({ id: 'a4', preco: 999999999 }),
  ];
  const rep3troll = pricer.precificarPokemon(target, threePlusTroll);
  assert.equal(rep3troll.ouros.faixa85.amostraFiltrada, 3);
  assert.equal(rep3troll.ouros.faixa85.outliersRemovidos, 1);
  assert.equal(rep3troll.ouros.faixa85.media, 10000);
});

test('11. outlier guard: dual-sided trolls, small benign spread, n<4, disable option, never empty', () => {
  const target = { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 4, ivTotal: 168, level: 80 };

  // Dual-sided trolls: [1, 10000, 10000, 999999999] -> rejects BOTH 1 and 999999999
  const dualTroll = [
    makeListing({ id: 'd1', preco: 1 }),
    makeListing({ id: 'd2', preco: 10000 }),
    makeListing({ id: 'd3', preco: 10000 }),
    makeListing({ id: 'd4', preco: 999999999 }),
  ];
  const repDual = pricer.precificarPokemon(target, dualTroll);
  assert.equal(repDual.ouros.faixa85.amostraFiltrada, 2);
  assert.equal(repDual.ouros.faixa85.outliersRemovidos, 2);
  assert.equal(repDual.ouros.faixa85.media, 10000);

  // Small benign spread [10000, 10000, 10000, 10500] -> keeps all 4 (no false positive)
  const benignSpread = [10000, 10000, 10000, 10500].map((preco, i) => makeListing({ id: `b${i}`, preco }));
  const repBenign = pricer.precificarPokemon(target, benignSpread);
  assert.equal(repBenign.ouros.faixa85.outliersRemovidos, 0);
  assert.equal(repBenign.ouros.faixa85.amostraFiltrada, 4);

  // n < 4 does not filter
  const small3 = [10000, 10000, 999999999].map((preco, i) => makeListing({ id: `s${i}`, preco }));
  const rep3 = pricer.precificarPokemon(target, small3);
  assert.equal(rep3.ouros.faixa85.outliersRemovidos, 0);
  assert.equal(rep3.ouros.faixa85.amostraFiltrada, 3);

  // filtrarOutliers: false disables filtering
  const repDisabled = pricer.precificarPokemon(target, dualTroll, { filtrarOutliers: false });
  assert.equal(repDisabled.ouros.faixa85.outliersRemovidos, 0);
  assert.equal(repDisabled.ouros.faixa85.amostraFiltrada, 4);

  // Direct stress check: filtrarOutliers never empties the list across pathological distributions
  const pathological = [
    [1, 1, 1, 1],
    [1, 2, 1000000, 1000001],
    [5, 5, 5, 5, 99999999],
    [1, 10, 100, 1000, 10000, 100000],
  ];
  for (const arr of pathological) {
    const wrapped = arr.map((preco, idx) => ({ id: idx, preco }));
    const res = pricer.filtrarOutliers(wrapped);
    assert.ok(Array.isArray(res) && res.length >= 1, `filtered list must not be empty for ${JSON.stringify(arr)}`);
  }
});

test('12. similarity-weighted average vs simple average and confidence levels', () => {
  const target = { speciesId: 6, nome: 'Charizard', qualidade: 1.8, potencia: 5, ivTotal: 192, level: 100 };

  const exact = makeListing({
    id: 'w1', preco: 100000,
    ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.8, potencia: 5, ivTotal: 192, level: 100, ivs: null },
  });
  const lowerSim = makeListing({
    id: 'w2', preco: 40000,
    ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.3, potencia: 3, ivTotal: 130, level: 80, ivs: null },
  });

  const rep = pricer.precificarPokemon(target, [exact, lowerSim]);
  const f50 = rep.ouros.faixa50;
  assert.equal(f50.mediaSimples, 70000);
  // Weighted average must pull toward the higher-similarity listing (100000)
  assert.ok(f50.media > f50.mediaSimples, `expected weighted media (${f50.media}) > mediaSimples (${f50.mediaSimples})`);
  assert.equal(f50.confianca, 'baixa');

  // Empty -> sem_dados, 3 -> media, 6 -> alta
  assert.equal(rep.gemas.faixa85.confianca, 'sem_dados');
  const sixItems = Array.from({ length: 6 }, (_, i) => makeListing({ id: `c${i}`, preco: 10000 + i * 100 }));
  const repSix = pricer.precificarPokemon(target, sixItems);
  assert.equal(repSix.ouros.faixa50.confianca, 'alta');
});

test('13. precificarNoMercado: empty / whitespace / null target returns clean error without firing WS queries', async () => {
  pricer.limparCache();
  let calls = 0;
  const buscarMercado = async () => {
    calls++;
    return { ok: true, linhas: [], total: 0 };
  };

  for (const badTarget of [{}, { nome: '' }, { nome: '   ' }, null, undefined]) {
    const res = await pricer.precificarNoMercado(badTarget, { buscarMercado });
    assert.equal(calls, 0, 'must not fire WS queries for invalid target');
    assert.equal(res.erros.length, 1);
    assert.equal(res.erros[0].origem, 'alvo_invalido');
    assert.equal(res.ouros.faixa85.media, null);
    assert.equal(res.gemas.faixa85.media, null);
    assert.equal(res.origemCache, true);
  }
});

test('14. precificarNoMercado: partial failure (gold succeeds, orb times out / throws) still prices ouros and records erros', async () => {
  pricer.limparCache();
  const progressEvents = [];
  const target = { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 4, ivTotal: 168, level: 80 };

  const buscarMercado = async (pedido) => {
    if (pedido.moeda === 'gold') {
      return {
        ok: true,
        moeda: 'gold',
        total: 2,
        linhas: [
          makeListing({ id: 'pg1', moeda: 'gold', preco: 40000 }),
          makeListing({ id: 'pg2', moeda: 'gold', preco: 60000 }),
        ],
      };
    }
    return {
      ok: false,
      moeda: 'orb',
      linhas: [],
      origem: 'timeout',
      erro: 'Tempo esgotado aguardando resposta do mercado.',
    };
  };

  const res = await pricer.precificarNoMercado(target, {
    buscarMercado,
    onProgresso: (ev) => progressEvents.push(ev),
  });

  assert.equal(res.fontes.gold.ok, true);
  assert.equal(res.fontes.gold.origem, 'ws');
  assert.equal(res.fontes.orb.ok, false);
  assert.equal(res.fontes.orb.origem, 'timeout');
  assert.equal(res.erros.length, 1);
  assert.equal(res.erros[0].moeda, 'orb');
  assert.equal(res.ouros.faixa85.amostra, 2);
  assert.equal(res.ouros.faixa85.media, 50000);
  assert.equal(res.gemas.faixa85.media, null);
  assert.equal(res.origemCache, false);
  assert.equal(progressEvents[progressEvents.length - 1].etapa, 'concluido');

  // Also test thrown exception in orb
  pricer.limparCache();
  const resThrow = await pricer.precificarNoMercado(target, {
    buscarMercado: async (pedido) => {
      if (pedido.moeda === 'orb') throw new Error('boom');
      return { ok: true, moeda: 'gold', total: 1, linhas: [makeListing({ id: 'pg3', moeda: 'gold', preco: 30000 })] };
    },
  });
  assert.equal(resThrow.ouros.faixa85.media, 30000);
  assert.equal(resThrow.erros.length, 1);
  assert.equal(resThrow.erros[0].origem, 'excecao');
});

test('15. precificarNoMercado: disconnected socket with warm cache prices cleanly when forcarAtualizacao: false', async () => {
  pricer.limparCache();
  const target = { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 4, ivTotal: 168, level: 80 };

  // (a) Warm cache via hook.cacheVitrine() while socket is disconnected
  const hook = makeFakeHook({
    conectado: false,
    vitrine: {
      gold: {
        recebidoEm: Date.now(),
        linhas: [
          makeListing({ id: 'warm_g1', moeda: 'gold', preco: 20000 }),
          makeListing({ id: 'warm_g2', moeda: 'gold', preco: 30000 }),
        ],
      },
      orb: {
        recebidoEm: Date.now(),
        linhas: [
          makeListing({ id: 'warm_o1', moeda: 'orb', preco: 250 }),
        ],
      },
    },
  });

  let wsCalls = 0;
  const buscarMercado = async (pedido) => {
    wsCalls++;
    return { ok: false, moeda: pedido.moeda, linhas: [], origem: 'desconectado', erro: 'Desconectado' };
  };

  const resOffline = await pricer.precificarNoMercado(target, {
    hook,
    buscarMercado,
    forcarAtualizacao: false,
  });

  assert.equal(wsCalls, 0, 'disconnected socket with warm cache must not fire failing WS calls');
  assert.equal(resOffline.origemCache, true);
  assert.equal(resOffline.erros.length, 0);
  assert.equal(resOffline.fontes.gold.ok, true);
  assert.equal(resOffline.fontes.gold.origem, 'cache_offline');
  assert.equal(resOffline.fontes.orb.ok, true);
  assert.equal(resOffline.fontes.orb.origem, 'cache_offline');
  assert.equal(resOffline.ouros.faixa85.media, 25000);
  assert.equal(resOffline.gemas.faixa85.media, 250);

  // (b) Warm consultasRecentes from prior live fetch, then socket disconnects
  pricer.limparCache();
  let liveCalls = 0;
  const hookLive = makeFakeHook({ conectado: true });
  const buscarLiveThenDown = async (pedido) => {
    liveCalls++;
    if (!hookLive.conectado()) {
      return { ok: false, moeda: pedido.moeda, linhas: [], origem: 'desconectado', erro: 'Desconectado' };
    }
    if (pedido.moeda === 'gold') {
      return { ok: true, moeda: 'gold', total: 1, linhas: [makeListing({ id: 'live_g1', moeda: 'gold', preco: 45000 })] };
    }
    return { ok: true, moeda: 'orb', total: 1, linhas: [makeListing({ id: 'live_o1', moeda: 'orb', preco: 300 })] };
  };

  const first = await pricer.precificarNoMercado(target, { hook: hookLive, buscarMercado: buscarLiveThenDown });
  assert.equal(liveCalls, 2);
  assert.equal(first.origemCache, false);

  hookLive.setConectado(false);
  const second = await pricer.precificarNoMercado(target, {
    hook: hookLive,
    buscarMercado: buscarLiveThenDown,
    forcarAtualizacao: false,
  });
  assert.equal(liveCalls, 2, 'second call should use warm consultasRecentes cache');
  assert.equal(second.origemCache, true);
  assert.equal(second.erros.length, 0);
  assert.equal(second.fontes.gold.origem, 'cache');
  assert.equal(second.ouros.faixa85.media, 45000);
  assert.equal(second.gemas.faixa85.media, 300);
});

test('16. precificarNoMercado: deduplication across cache + fresh page + multiple pages + empty IDs', async () => {
  pricer.limparCache();
  const target = { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 4, ivTotal: 168, level: 80 };

  // Seed cache with stale price for dup_1 (10000) and unique cached_only (20000)
  pricer.registrarAnunciosPassivos([
    makeListing({ id: 'dup_1', moeda: 'gold', preco: 10000 }),
    makeListing({ id: 'cached_only', moeda: 'gold', preco: 20000 }),
  ], 'gold');

  const buscarMercado = async (pedido) => {
    if (pedido.moeda !== 'gold') return { ok: true, moeda: 'orb', total: 0, linhas: [] };
    if (pedido.pagina === 0) {
      return {
        ok: true,
        moeda: 'gold',
        total: 4,
        linhas: [
          makeListing({ id: 'dup_1', moeda: 'gold', preco: 12000 }), // updated price replaces cache
          makeListing({ id: 'p0_only', moeda: 'gold', preco: 30000 }),
        ],
      };
    }
    return {
      ok: true,
      moeda: 'gold',
      total: 4,
      linhas: [
        makeListing({ id: 'dup_1', moeda: 'gold', preco: 12000 }), // repeated on page 1 due to shift
        makeListing({ id: 'p1_only', moeda: 'gold', preco: 40000 }),
      ],
    };
  };

  const res = await pricer.precificarNoMercado(target, {
    buscarMercado,
    maxPaginasPorMoeda: 2,
    anunciosExtras: [
      makeListing({ id: '', moeda: 'gold', preco: 50000 }),
      makeListing({ id: '', moeda: 'gold', preco: 60000 }),
    ],
  });

  // Expected unique gold listings: dup_1 (12000), cached_only (20000), p0_only (30000), p1_only (40000), 2x empty-id (50000, 60000) = 6
  assert.equal(res.ouros.totalComparaveis, 6);
  const dupComp = res.comparaveis.ouros.filter((c) => c.id === 'dup_1');
  assert.equal(dupComp.length, 1);
  assert.equal(dupComp[0].preco, 12000);
});

test('17. passive hook listener, TTL expiration, variant cache isolation, and CACHE_MAX_ANUNCIOS cap', () => {
  pricer.limparCache();
  const hook = makeFakeHook();
  assert.equal(pricer.instalarOuvintePassivo(hook), true);
  // Idempotent install on same hook
  assert.equal(pricer.instalarOuvintePassivo(hook), true);

  hook.emit('market', {
    aba: 'vitrine',
    moeda: 'gold',
    linhas: [
      makeListing({ id: 'hk1', moeda: 'gold', preco: 15000 }),
      makeListing({ id: 'hk2', moeda: 'gold', preco: 90000, ficha: { shiny: true } }),
      { id: 'hk_item', tipo: 'item', moeda: 'gold', preco: 500 },
    ],
  });
  // Non-vitrine tab ignored
  hook.emit('market', {
    aba: 'meus',
    moeda: 'gold',
    linhas: [makeListing({ id: 'hk_meus', moeda: 'gold', preco: 11111 })],
  });

  const regularCache = pricer.obterCacheEspecie({ speciesId: 6, nome: 'Charizard' });
  assert.equal(regularCache.gold.length, 1);
  assert.equal(regularCache.gold[0].id, 'hk1');

  const shinyCache = pricer.obterCacheEspecie({ speciesId: 6, nome: 'Charizard', shiny: true });
  assert.equal(shinyCache.gold.length, 1);
  assert.equal(shinyCache.gold[0].id, 'hk2');

  // TTL expiration removes stale entries
  const expired = pricer.obterCacheEspecie(
    { speciesId: 6, nome: 'Charizard' },
    { agora: Date.now() + pricer.CACHE_TTL_MS + 5000 },
  );
  assert.equal(expired.linhas.length, 0);

  // Memory cap respected
  pricer.limparCache();
  const bulk = Array.from({ length: pricer.CACHE_MAX_ANUNCIOS + 50 }, (_, i) => (
    makeListing({ id: `cap_${i}`, moeda: 'gold', preco: 10000 + i })
  ));
  pricer.registrarAnunciosPassivos(bulk, 'gold');
  const allCached = pricer.obterCacheEspecie({ speciesId: 6, nome: 'Charizard' }, { todos: true });
  assert.equal(allCached.gold.length, pricer.CACHE_MAX_ANUNCIOS);
  pricer.limparCache();
});

test('18. browser IIFE global attachment + forcarAtualizacao bypasses warm cache', async () => {
  // Browser VM context without module.exports
  const fakeHook = makeFakeHook();
  const sandbox = {
    console,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Promise,
    __pokeidleRmtAuto: { hook: fakeHook },
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(PRICER_SRC, ctx, { filename: 'pricer.js' });

  const browserPricer = sandbox.__pokeidleRmtAuto.pricer;
  assert.ok(browserPricer && typeof browserPricer.precificarNoMercado === 'function');

  // Passive hook was auto-installed on load
  fakeHook.emit('market', {
    aba: 'vitrine',
    moeda: 'orb',
    linhas: [makeListing({ id: 'vm_o1', moeda: 'orb', preco: 120 })],
  });
  const cached = browserPricer.obterCacheEspecie({ speciesId: 6, nome: 'Charizard' });
  assert.equal(cached.orb.length, 1);

  // forcarAtualizacao: true bypasses warm consultasRecentes
  pricer.limparCache();
  const target = { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 4, ivTotal: 168, level: 80 };
  let count = 0;
  const buscarMercado = async (pedido) => {
    count++;
    return {
      ok: true,
      moeda: pedido.moeda,
      total: 1,
      linhas: [makeListing({ id: `f_${pedido.moeda}_${count}`, moeda: pedido.moeda, preco: count * 1000 })],
    };
  };

  await pricer.precificarNoMercado(target, { buscarMercado });
  assert.equal(count, 2);
  await pricer.precificarNoMercado(target, { buscarMercado, forcarAtualizacao: false });
  assert.equal(count, 2, 'warm cache should skip live queries');
  await pricer.precificarNoMercado(target, { buscarMercado, forcarAtualizacao: true });
  assert.equal(count, 4, 'forcarAtualizacao: true must force live queries');
});

test('19. performance benchmark: 5,000 realistic mixed + same-species listings complete well under 80ms', () => {
  const target = {
    speciesId: 6,
    nome: 'Charizard',
    qualidade: 1.45,
    potencia: 4,
    ivs: { hp: 28, atk: 30, def: 26, spAtk: 31, spDef: 25, speed: 29 },
    level: 85,
    xp: 4000,
  };

  const speciesPool = [
    [25, 'Pikachu'], [94, 'Gengar'], [143, 'Snorlax'], [149, 'Dragonite'], [150, 'Mewtwo'],
    [133, 'Eevee'], [6, 'Charizard'], [9, 'Blastoise'], [3, 'Venusaur'], [130, 'Gyarados'],
  ];

  const mixed5k = new Array(5000);
  for (let i = 0; i < 5000; i++) {
    const sp = i % 4 === 0 ? [6, 'Charizard'] : speciesPool[i % speciesPool.length];
    mixed5k[i] = {
      id: `bench_${i}`,
      tipo: i % 20 === 0 ? 'item' : 'pokemon',
      moeda: i % 3 === 0 ? 'orb' : 'gold',
      preco: i % 97 === 0 ? 999999999 : (5000 + (i % 500) * 100),
      estado: i % 50 === 0 ? 'vendido' : 'aberto',
      vendedorId: 100 + (i % 900),
      ficha: {
        speciesId: sp[0],
        nome: sp[1],
        qualidade: 0.85 + ((i % 95) / 100),
        potencia: 1 + (i % 5),
        ivs: {
          hp: 10 + (i % 22),
          atk: 12 + (i % 20),
          def: 8 + (i % 24),
          spAtk: 15 + (i % 17),
          spDef: 11 + (i % 21),
          speed: 9 + (i % 23),
        },
        level: 40 + (i % 100),
        xp: (i * 137) % 50000,
        shiny: i % 17 === 0,
        mega: false,
        lendario: sp[0] === 150,
        outland: false,
      },
    };
  }

  // JIT warmup on a small slice so benchmark measures steady-state runtime
  const warmupSlice = mixed5k.slice(0, 400);
  pricer.precificarPokemon(target, warmupSlice, { meuId: 100 });
  pricer.precificarPokemon(target, warmupSlice, { meuId: 100 });

  let report;
  let elapsedMixedMs = Infinity;
  for (let run = 0; run < 3; run++) {
    const t0 = performance.now();
    report = pricer.precificarPokemon(target, mixed5k, { meuId: 100 });
    const dt = performance.now() - t0;
    if (dt < elapsedMixedMs) elapsedMixedMs = dt;
  }

  assert.equal(report.totalAnalisados, 5000);
  assert.ok(report.totalMesmoNome > 1000, `expected >1000 matching Charizard listings, got ${report.totalMesmoNome}`);
  assert.ok(report.ouros.faixa85.amostra <= report.ouros.faixa50.amostra);
  assert.ok(report.ouros.faixa50.amostra <= report.ouros.faixa20.amostra);
  assert.equal(
    report.ouros.faixa85.amostraExclusiva + report.ouros.faixa50.amostraExclusiva + report.ouros.faixa20.amostraExclusiva,
    report.ouros.faixa20.amostra,
  );
  assert.equal(
    report.gemas.faixa85.amostraExclusiva + report.gemas.faixa50.amostraExclusiva + report.gemas.faixa20.amostraExclusiva,
    report.gemas.faixa20.amostra,
  );
  assert.ok(report.ouros.faixa20.outliersRemovidos > 0, 'benchmark should exercise outlier guard');
  assert.ok(report.comparaveis.ouros.length <= 20 && report.comparaveis.gemas.length <= 20);
  for (let i = 1; i < report.comparaveis.ouros.length; i++) {
    assert.ok(report.comparaveis.ouros[i - 1].similaridade.score >= report.comparaveis.ouros[i].similaridade.score);
  }
  assert.ok(
    elapsedMixedMs < 80,
    `5,000 mixed listings took ${elapsedMixedMs.toFixed(2)}ms (expected < 80ms; target < 25ms)`,
  );

  // Also benchmark 5,000 pre-normalized same-species listings (hot cache scenario)
  const same5kNorm = new Array(5000);
  for (let i = 0; i < 5000; i++) {
    same5kNorm[i] = pricer.normalizarAnuncio(makeListing({
      id: `same_${i}`,
      moeda: i % 3 === 0 ? 'orb' : 'gold',
      preco: 10000 + (i % 400) * 50,
      ficha: {
        speciesId: 6,
        nome: 'Charizard',
        qualidade: 0.9 + ((i % 90) / 100),
        potencia: 1 + (i % 5),
        level: 40 + (i % 100),
        xp: (i * 97) % 30000,
      },
    }));
  }

  let sameRep;
  let elapsedSameMs = Infinity;
  for (let run = 0; run < 3; run++) {
    const ts0 = performance.now();
    sameRep = pricer.precificarPokemon(target, same5kNorm);
    const dt = performance.now() - ts0;
    if (dt < elapsedSameMs) elapsedSameMs = dt;
  }
  assert.equal(sameRep.totalMesmoNome, 5000);
  assert.ok(
    elapsedSameMs < 80,
    `5,000 pre-normalized same-species listings took ${elapsedSameMs.toFixed(2)}ms (expected < 80ms)`,
  );
});

test('20. in-flight deduplication: concurrent precificarNoMercado calls coalesce into 1 WS query/currency and clean up on settle/error', async () => {
  pricer.limparCache();
  const target = { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 4, ivTotal: 168, level: 80 };

  let wsCallsGold = 0;
  let wsCallsOrb = 0;
  let releaseFirst;
  const gate = new Promise((resolve) => { releaseFirst = resolve; });

  const buscarMercado = async (pedido) => {
    if (pedido.moeda === 'gold') wsCallsGold++;
    else if (pedido.moeda === 'orb') wsCallsOrb++;
    await gate;
    if (pedido.moeda === 'gold') {
      return {
        ok: true,
        moeda: 'gold',
        total: 2,
        linhas: [
          makeListing({ id: 'dedup_g1', moeda: 'gold', preco: 30000 }),
          makeListing({ id: 'dedup_g2', moeda: 'gold', preco: 50000 }),
        ],
      };
    }
    return {
      ok: true,
      moeda: 'orb',
      total: 1,
      linhas: [makeListing({ id: 'dedup_o1', moeda: 'orb', preco: 350 })],
    };
  };

  const p1 = pricer.precificarNoMercado(target, { buscarMercado, forcarAtualizacao: false });
  const p2 = pricer.precificarNoMercado(target, { buscarMercado, forcarAtualizacao: false });

  assert.equal(pricer.estatisticasCache().emVoo, 1, 'concurrent calls must share 1 in-flight entry');
  releaseFirst();

  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(wsCallsGold, 1, 'must fire only 1 WS call for gold');
  assert.equal(wsCallsOrb, 1, 'must fire only 1 WS call for orb');
  assert.equal(pricer.estatisticasCache().emVoo, 0, 'in-flight map must be cleaned up after resolution');

  assert.equal(r1.ouros.faixa85.media, 40000);
  assert.equal(r2.ouros.faixa85.media, 40000);
  assert.equal(r1.gemas.faixa85.media, 350);
  assert.equal(r2.gemas.faixa85.media, 350);
  assert.deepEqual(r1.ouros, r2.ouros);
  assert.deepEqual(r1.gemas, r2.gemas);
  assert.deepEqual(r1.comparaveis, r2.comparaveis);
  assert.equal(r1.origemCache, false);
  assert.equal(r2.origemCache, false);

  // Cleanup even when buscarMercado throws/rejects
  pricer.limparCache();
  let errCalls = 0;
  const buscarErro = async () => {
    errCalls++;
    await new Promise((r) => setTimeout(r, 5));
    throw new Error('ws_exploded');
  };
  const [e1, e2] = await Promise.all([
    pricer.precificarNoMercado(target, { buscarMercado: buscarErro }),
    pricer.precificarNoMercado(target, { buscarMercado: buscarErro }),
  ]);
  assert.equal(errCalls, 2, 'coalesced failing calls should only invoke 1 gold + 1 orb attempt');
  assert.equal(e1.erros.length, 2);
  assert.equal(e2.erros.length, 2);
  assert.equal(pricer.estatisticasCache().emVoo, 0, 'in-flight map must be empty after errors');
});

test('21. bounded cache, consultasRecentes cap, species index consistency, and UI rAF lightness guards', async () => {
  pricer.limparCache();

  // Seed oldest species (speciesId 1 = Bulbasaur) + name-only species (speciesId null = Missingno)
  pricer.registrarAnunciosPassivos([
    makeListing({ id: 'old_bulba', moeda: 'gold', preco: 5000, ficha: { speciesId: 1, nome: 'Bulbasaur' } }),
    makeListing({ id: 'old_nonum', moeda: 'gold', preco: 7000, ficha: { speciesId: null, nome: 'CustomMon' } }),
  ], 'gold');

  assert.equal(pricer.obterCacheEspecie({ speciesId: 1, nome: 'Bulbasaur' }).gold.length, 1);
  assert.equal(pricer.obterCacheEspecie({ nome: 'CustomMon' }).gold.length, 1);

  // Overflow cache beyond CACHE_MAX_ANUNCIOS with newer species (Pikachu = 25)
  const overflow = Array.from({ length: pricer.CACHE_MAX_ANUNCIOS + 120 }, (_, i) => makeListing({
    id: `pika_${i}`,
    moeda: 'gold',
    preco: 10000 + i,
    ficha: { speciesId: 25, nome: 'Pikachu' },
  }));
  pricer.registrarAnunciosPassivos(overflow, 'gold');

  const statsAfterOverflow = pricer.estatisticasCache();
  assert.equal(statsAfterOverflow.gold, pricer.CACHE_MAX_ANUNCIOS);
  // Evicted species must be cleanly removed from secondary indices (zero leaks!)
  assert.equal(pricer.obterCacheEspecie({ speciesId: 1, nome: 'Bulbasaur' }).gold.length, 0);
  assert.equal(pricer.obterCacheEspecie({ nome: 'CustomMon' }).gold.length, 0);
  assert.equal(statsAfterOverflow.indices.goldIds, 1, 'only Pikachu numeric speciesId should remain indexed');
  assert.equal(statsAfterOverflow.indices.goldNomes, 1, 'only Pikachu name should remain indexed');
  assert.equal(pricer.obterCacheEspecie({ speciesId: 25, nome: 'Pikachu' }).gold.length, pricer.CACHE_MAX_ANUNCIOS);

  // Verify consultasRecentes stays bounded at CACHE_MAX_CONSULTAS
  const fastMock = async (pedido) => ({ ok: true, moeda: pedido.moeda, total: 0, linhas: [] });
  for (let i = 0; i < pricer.CACHE_MAX_CONSULTAS + 25; i++) {
    await pricer.precificarNoMercado({ nome: `Specie_${i}` }, { moedas: ['gold'], buscarMercado: fastMock });
  }
  const statsConsultas = pricer.estatisticasCache();
  assert.equal(statsConsultas.consultas, pricer.CACHE_MAX_CONSULTAS, 'consultasRecentes must stay bounded');

  // Verify TTL expiration cleans secondary indices
  pricer.obterCacheEspecie(
    { speciesId: 25, nome: 'Pikachu' },
    { agora: Date.now() + pricer.CACHE_TTL_MS + 10000 },
  );
  const statsAfterTtl = pricer.estatisticasCache();
  assert.equal(statsAfterTtl.gold, 0);
  assert.equal(statsAfterTtl.indices.goldIds, 0);
  assert.equal(statsAfterTtl.indices.goldNomes, 0);

  // limparCache clears everything cleanly
  pricer.limparCache();
  assert.deepEqual(pricer.estatisticasCache(), {
    gold: 0,
    orb: 0,
    consultas: 0,
    emVoo: 0,
    indices: { goldIds: 0, goldNomes: 0, orbIds: 0, orbNomes: 0 },
  });

  // UI rendering lightness verification (ADR-005): rAF throttling + cancel on close/hide
  const uiSrc = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/ui.js'), 'utf8');
  assert.ok(uiSrc.includes('requestAnimationFrame'), 'ui.js must throttle #p-box-filtro via requestAnimationFrame');
  assert.ok(uiSrc.includes('cancelAnimationFrame(rafBoxFiltro)'), 'ui.js must cancel pending rafBoxFiltro on close/hide');
  assert.ok(uiSrc.includes("if (sec.hidden || document.hidden || abaAtiva !== 'precificar') return;"), 'ui.js must guard pricer box work');
});

test('22. E2E VM integration: core -> hook -> engine -> pricer load order, passive cache, live gold+orb, cooldown & read-only guarantee', async () => {
  const CORE_SRC = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/core.js'), 'utf8');
  const HOOK_SRC = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/hook.js'), 'utf8');
  const ENGINE_SRC = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/engine.js'), 'utf8');

  let agora = 200000;
  let nextId = 1;
  const timeouts = new Map();
  const intervals = new Map();
  const store = new Map();

  class FakeDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [agora]));
    }
    static now() {
      return agora;
    }
  }

  let activeSocket = null;
  class FakeWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;

    constructor(url) {
      this.url = url;
      this.readyState = FakeWebSocket.OPEN;
      this.sent = [];
      this._listeners = new Map();
      activeSocket = this;
    }

    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }

    dispatch(type, ev = {}) {
      for (const fn of this._listeners.get(type) ?? []) fn(ev);
    }

    send(data) {
      const parsed = JSON.parse(data);
      this.sent.push({ em: agora, parsed });
      if (parsed.t === 'market.listar') {
        const moeda = parsed.moeda;
        const linhas = moeda === 'gold'
          ? [
            makeListing({
              id: 'live_g85', moeda: 'gold', preco: 90000, vendedorId: 501,
              ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.8, potencia: 5, ivTotal: 190, level: 100, ivs: null },
            }),
            makeListing({
              id: 'live_g50', moeda: 'gold', preco: 45000, vendedorId: 502,
              ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.4, potencia: 3, ivTotal: 140, level: 85, ivs: null },
            }),
            makeListing({
              id: 'live_g20', moeda: 'gold', preco: 18000, vendedorId: 503,
              ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.0, potencia: 1, ivTotal: 80, level: 55, ivs: null },
            }),
            makeListing({
              id: 'live_g_own', moeda: 'gold', preco: 1000, vendedorId: 777,
              ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.8, potencia: 5, ivTotal: 192, level: 100, ivs: null },
            }),
          ]
          : [
            makeListing({
              id: 'live_o85', moeda: 'orb', preco: 400, vendedorId: 601,
              ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.8, potencia: 5, ivTotal: 192, level: 100, ivs: null },
            }),
            makeListing({
              id: 'live_o50', moeda: 'orb', preco: 200, vendedorId: 602,
              ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.35, potencia: 3, ivTotal: 135, level: 80, ivs: null },
            }),
            makeListing({
              id: 'live_o20', moeda: 'orb', preco: 90, vendedorId: 603,
              ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.0, potencia: 1, ivTotal: 80, level: 55, ivs: null },
            }),
          ];
        // Simula resposta assíncrona do servidor via WebSocket
        Promise.resolve().then(() => {
          this.dispatch('message', {
            data: JSON.stringify({
              t: 'market',
              aba: 'vitrine',
              moeda,
              pagina: parsed.pagina || 0,
              total: linhas.length,
              linhas,
            }),
          });
        });
      }
    }
  }

  const sandbox = {
    location: { hostname: 'pokeidle.io', host: 'pokeidle.io', href: 'https://pokeidle.io/' },
    document: { documentElement: { classList: { contains: () => false } } },
    URL,
    Date: FakeDate,
    WebSocket: FakeWebSocket,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    console,
    setTimeout(fn, ms = 0) {
      const id = nextId++;
      timeouts.set(id, { id, fn, ms, dispararEm: agora + ms });
      return id;
    },
    clearTimeout(id) {
      timeouts.delete(id);
    },
    setInterval(fn, ms = 0) {
      const id = nextId++;
      intervals.set(id, { id, fn, ms });
      return id;
    },
    clearInterval(id) {
      intervals.delete(id);
    },
  };
  sandbox.window = sandbox;
  sandbox.top = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  // Load in EXACT browser order: core -> hook -> engine -> pricer
  vm.runInContext(CORE_SRC, ctx, { filename: 'core.js' });
  vm.runInContext(HOOK_SRC, ctx, { filename: 'hook.js' });
  vm.runInContext(ENGINE_SRC, ctx, { filename: 'engine.js' });
  vm.runInContext(PRICER_SRC, ctx, { filename: 'pricer.js' });

  // Clean boot timers from hook.js conectarHuntControl
  timeouts.clear();
  intervals.clear();

  const ns = sandbox.__pokeidleRmtAuto;
  assert.ok(ns.core && ns.hook && ns.engine && ns.pricer, 'all 4 modules must attach to __pokeidleRmtAuto');
  const pricerRef = ns.pricer;

  // Idempotency: re-evaluating pricer.js must NOT overwrite ns.pricer or duplicate listener
  vm.runInContext(PRICER_SRC, ctx, { filename: 'pricer.js' });
  assert.equal(ns.pricer, pricerRef, 'pricer.js re-evaluation must be idempotent');

  // Open game WebSocket + simulate welcome
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');
  assert.equal(ws, activeSocket);
  ws.dispatch('open');
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      estado: { id: 777, nick: 'Integrator', gold: 500000, orbs: 200, servidorAgora: agora },
      mercado: { catalogo: [] },
    }),
  });

  // Simulate passive market vitrine frames (gold + orb) BEFORE calling precificarNoMercado
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'market',
      aba: 'vitrine',
      moeda: 'gold',
      linhas: [
        makeListing({
          id: 'passive_g85', moeda: 'gold', preco: 110000, vendedorId: 888,
          ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.8, potencia: 5, ivTotal: 192, level: 100, ivs: null },
        }),
      ],
    }),
  });
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'market',
      aba: 'vitrine',
      moeda: 'orb',
      linhas: [
        makeListing({
          id: 'passive_o85', moeda: 'orb', preco: 600, vendedorId: 889,
          ficha: { speciesId: 6, nome: 'Charizard', qualidade: 1.78, potencia: 5, ivTotal: 190, level: 100, ivs: null },
        }),
      ],
    }),
  });

  // Verify passive listener harvested both currencies automatically
  const preCache = ns.pricer.obterCacheEspecie({ speciesId: 6, nome: 'Charizard' });
  assert.equal(preCache.gold.length, 1);
  assert.equal(preCache.orb.length, 1);

  // Trigger live precificarNoMercado (gold + orb) through real hook.buscarMercado
  const target = {
    speciesId: 6,
    nome: 'Charizard',
    qualidade: 1.8,
    potencia: 5,
    ivTotal: 192,
    level: 100,
  };
  const promessa = ns.pricer.precificarNoMercado(target);

  // Flush microtasks so gold market.listar is sent and answered, then orb waits on 5000ms cooldown
  for (let i = 0; i < 8; i++) await Promise.resolve();
  assert.equal(ws.sent.length, 1, 'gold query should fire first while orb waits on 5000ms cooldown');
  assert.equal(ws.sent[0].parsed.t, 'market.listar');
  assert.equal(ws.sent[0].parsed.moeda, 'gold');
  assert.ok(ns.hook.cooldownMercadoRestanteMs() > 0, 'cooldown must be active right after gold query');

  // Advance virtual time by 5100ms to satisfy cooldown and fire orb query
  agora += 5100;
  for (const t of [...timeouts.values()].sort((a, b) => a.dispararEm - b.dispararEm)) {
    if (t.dispararEm <= agora) {
      timeouts.delete(t.id);
      t.fn();
    }
  }
  for (let i = 0; i < 8; i++) await Promise.resolve();

  const rel = await promessa;

  // Read-only guarantee: ONLY market.listar sent; ZERO market.comprar or market.criar
  assert.equal(ws.sent.length, 2, 'must send exactly 1 gold + 1 orb market.listar');
  assert.deepEqual(ws.sent.map((s) => s.parsed.t), ['market.listar', 'market.listar']);
  assert.deepEqual(ws.sent.map((s) => s.parsed.moeda), ['gold', 'orb']);
  assert.ok(ws.sent[1].em - ws.sent[0].em >= 5000, 'must respect >=5000ms cooldown between currencies');
  assert.equal(ws.sent.some((s) => s.parsed.t === 'market.comprar' || s.parsed.t === 'market.criar'), false);

  // Verify 3 Ouros tiers (passive_g85 + live_g85 + live_g50 + live_g20; live_g_own excluded!)
  assert.equal(rel.erros.length, 0);
  assert.equal(rel.origemCache, false);
  assert.equal(rel.ouros.faixa85.amostra, 2);
  assert.ok(rel.ouros.faixa85.media >= 90000 && rel.ouros.faixa85.media <= 110000);
  assert.equal(rel.ouros.faixa50.amostra, 3);
  assert.ok(rel.ouros.faixa50.media > 0);
  assert.equal(rel.ouros.faixa20.amostra, 4);
  assert.ok(rel.ouros.faixa20.media > 0);
  assert.equal(
    rel.ouros.faixa85.amostraExclusiva + rel.ouros.faixa50.amostraExclusiva + rel.ouros.faixa20.amostraExclusiva,
    rel.ouros.faixa20.amostra,
  );
  assert.equal(rel.comparaveis.ouros.some((c) => c.id === 'live_g_own'), false, 'own listing must be excluded');

  // Verify 3 Gemas tiers (passive_o85 + live_o85 + live_o50 + live_o20)
  assert.equal(rel.gemas.faixa85.amostra, 2);
  assert.ok(rel.gemas.faixa85.media >= 400 && rel.gemas.faixa85.media <= 600);
  assert.equal(rel.gemas.faixa50.amostra, 3);
  assert.ok(rel.gemas.faixa50.media > 0);
  assert.equal(rel.gemas.faixa20.amostra, 4);
  assert.ok(rel.gemas.faixa20.media > 0);
  assert.equal(
    rel.gemas.faixa85.amostraExclusiva + rel.gemas.faixa50.amostraExclusiva + rel.gemas.faixa20.amostraExclusiva,
    rel.gemas.faixa20.amostra,
  );
});

test('23. lockstep integration: manifest.json, Demo3.cs, build-demo3.sh, and ui.js register pricer.js in exact order', () => {
  const rootDir = path.join(__dirname, '..');

  // 1. manifest.json
  const manifest = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'extensions/rmt-auto/manifest.json'), 'utf8'),
  );
  assert.equal(manifest.content_scripts[0].run_at, 'document_start');
  assert.equal(manifest.content_scripts[0].world, 'MAIN');
  assert.deepEqual(manifest.content_scripts[0].js, [
    'src/core.js',
    'src/hook.js',
    'src/engine.js',
    'src/pricer.js',
    'src/ui.js',
  ]);
  assert.ok(/precificador/i.test(manifest.description), 'manifest description must mention Precificador');

  // 2. PokeIdleMulti/Demo3.cs
  const demo3 = fs.readFileSync(path.join(rootDir, 'PokeIdleMulti/Demo3.cs'), 'utf8');

  const rmtArquivosMatch = demo3.match(/RmtArquivos\s*=\s*new string\[\]\[\]\s*\{([\s\S]*?)\};/);
  assert.ok(rmtArquivosMatch, 'Demo3.cs must declare RmtArquivos');
  const rmtArquivosPairs = [...rmtArquivosMatch[1].matchAll(/new\[\]\s*\{\s*"([^"]+)"\s*,\s*@"([^"]+)"\s*\}/g)]
    .map((m) => [m[1], m[2]]);
  assert.deepEqual(rmtArquivosPairs, [
    ['rmt-core.js', 'rmt\\core.js'],
    ['rmt-hook.js', 'rmt\\hook.js'],
    ['rmt-engine.js', 'rmt\\engine.js'],
    ['rmt-pricer.js', 'rmt\\pricer.js'],
    ['rmt-ui.js', 'rmt\\ui.js'],
  ]);

  const rmtJsMatch = demo3.match(/RmtJsEsperados\s*=\s*new\[\]\s*\{([\s\S]*?)\};/);
  assert.ok(rmtJsMatch, 'Demo3.cs must declare RmtJsEsperados');
  const rmtJsEsperados = [...rmtJsMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(rmtJsEsperados, [
    'rmt/core.js',
    'rmt/hook.js',
    'rmt/engine.js',
    'rmt/pricer.js',
    'rmt/ui.js',
  ]);

  const criarCsMatch = demo3.match(/CriarEntradaContentScriptRmt\(\)[\s\S]*?entrada\["js"\]\s*=\s*new string\[\]\s*\{([\s\S]*?)\};/);
  assert.ok(criarCsMatch, 'Demo3.cs must populate js array in CriarEntradaContentScriptRmt()');
  const criarCsJs = [...criarCsMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(criarCsJs, [
    'rmt/core.js',
    'rmt/hook.js',
    'rmt/engine.js',
    'rmt/pricer.js',
    'rmt/ui.js',
  ]);
  assert.ok(demo3.includes('Precificar'), 'Demo3.cs interactive MessageBox must mention Precificar');

  // 3. scripts/build-demo3.sh (10 embedded resources in exact order)
  const buildSh = fs.readFileSync(path.join(rootDir, 'scripts/build-demo3.sh'), 'utf8');
  const resources = [...buildSh.matchAll(/'\/resource:([^,]+),([^']+)'/g)].map((m) => ({
    src: m[1].replace(/\\/g, '/'),
    name: m[2],
  }));
  assert.equal(resources.length, 10, 'build-demo3.sh must embed all 10 resources');
  assert.deepEqual(resources.map((r) => r.name), [
    'ao2.js',
    'historico.js',
    'pvp.js',
    'fps.js',
    'shiny.js',
    'rmt-core.js',
    'rmt-hook.js',
    'rmt-engine.js',
    'rmt-pricer.js',
    'rmt-ui.js',
  ]);
  for (const res of resources) {
    assert.ok(
      fs.existsSync(path.join(rootDir, res.src)),
      `embedded resource source must exist: ${res.src}`,
    );
  }

  // 4. ui.js 1-click "Listar" contract & Shiny-only-in-orb guard
  const uiSrc = fs.readFileSync(path.join(rootDir, 'extensions/rmt-auto/src/ui.js'), 'utf8');
  for (const sel of [
    '#v-nivel-exato', '#v-nivel-min', '#v-nivel-max', '#v-pot-min',
    '#v-shiny', '#v-lendario', '#v-mega', '#v-busca', '#v-moeda', '#v-preco',
  ]) {
    assert.ok(uiSrc.includes(`'${sel}'`), `ui.js must wire ${sel}`);
  }
  assert.ok(
    uiSrc.includes("if (ehShiny && moedaFinal !== 'orb')"),
    'ui.js 1-click Listar must warn cleanly when Shiny is filled with Gold price',
  );
});

test('24. ui.js left sidebar menu (#menu-lateral-rmt), left floating pill (#abrir-precificador), and executable Precificador flow', async () => {
  const uiSrc = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/ui.js'), 'utf8');

  // 1. Structural & CSS placement invariants (ADR-005 compliant)
  assert.ok(uiSrc.includes('id="menu-lateral-rmt"'), 'ui.js must render left sidebar #menu-lateral-rmt');
  assert.ok(
    /<aside[^>]*id="menu-lateral-rmt"[\s\S]*id="tab-precificar"[^>]*>[\s\S]*Precificador[\s\S]*<\/button>/.test(uiSrc),
    'ui.js must label #tab-precificar as Precificador inside #menu-lateral-rmt',
  );
  assert.ok(
    uiSrc.includes('id="abrir-precificador"'),
    'ui.js must render left-edge floating pill #abrir-precificador',
  );
  assert.ok(
    /#abrir-precificador\{[^}]*position:fixed;[^}]*left:8px;[^}]*bottom:52%;[^}]*z-index:2147483500;[^}]*contain:layout style paint/.test(uiSrc),
    '#abrir-precificador must be anchored at left:8px, bottom:52%, z-index:2147483500 with contain:layout style paint',
  );
  assert.ok(
    /\.rmt-shell\{[^}]*display:grid;[^}]*grid-template-columns:118px minmax\(0,1fr\)/.test(uiSrc),
    'ui.js must use 2-column .rmt-shell layout with 118px left sidebar',
  );
  assert.ok(
    /@media \(max-width:480px\)\{[^}]*\.rmt-shell\{grid-template-columns:1fr\}/.test(uiSrc),
    'ui.js must include @media (max-width:480px) single-column fallback',
  );
  assert.ok(uiSrc.includes('ns.abrirPrecificador = abrirPrecificador;'), 'ui.js must expose ns.abrirPrecificador');

  // 2. Behavioral VM verification: clicking #abrir-precificador and #tab-precificar auto-loads active Pokémon and executes pricer
  function makeEl(tag = 'div') {
    const classes = new Set();
    return {
      tag,
      id: '',
      value: '',
      checked: false,
      hidden: false,
      disabled: false,
      textContent: '',
      className: '',
      title: '',
      style: {},
      dataset: {},
      children: [],
      focused: false,
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, force) {
          if (force === undefined) {
            if (classes.has(c)) classes.delete(c);
            else classes.add(c);
          } else if (force) classes.add(c);
          else classes.delete(c);
        },
        contains(c) { return classes.has(c); },
      },
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren(...nodes) { this.children = nodes; },
      focus() { this.focused = true; },
      addEventListener() {},
      querySelector() { return makeEl('span'); },
      querySelectorAll() { return []; },
    };
  }

  const els = new Map();
  const getEl = (sel) => {
    if (!els.has(sel)) {
      const el = makeEl(sel);
      if (sel === 'section' || sel === '#painel-listar' || sel === '#painel-precificar') el.hidden = true;
      if (sel === '#p-variante') el.checked = true;
      els.set(sel, el);
    }
    return els.get(sel);
  };

  let shadowRoot = null;
  const hostEl = makeEl('div');
  hostEl.attachShadow = () => {
    shadowRoot = {
      innerHTML: '',
      activeElement: null,
      querySelector: (s) => getEl(s),
      querySelectorAll: () => [],
    };
    return shadowRoot;
  };

  const pricerCalls = [];
  const fakeRel = {
    alvo: { nome: 'Charizard', level: 100, potencia: 5, shiny: false },
    gemas: {
      totalComparaveis: 1,
      faixa85: { media: 400, amostra: 1, min: 400, max: 400, confianca: 'baixa', outliersRemovidos: 0 },
      faixa50: { media: 400, amostra: 1, min: 400, max: 400, confianca: 'baixa', outliersRemovidos: 0 },
      faixa20: { media: 400, amostra: 1, min: 400, max: 400, confianca: 'baixa', outliersRemovidos: 0 },
    },
    ouros: {
      totalComparaveis: 1,
      faixa85: { media: 95000, amostra: 1, min: 95000, max: 95000, confianca: 'baixa', outliersRemovidos: 0 },
      faixa50: { media: 95000, amostra: 1, min: 95000, max: 95000, confianca: 'baixa', outliersRemovidos: 0 },
      faixa20: { media: 95000, amostra: 1, min: 95000, max: 95000, confianca: 'baixa', outliersRemovidos: 0 },
    },
    comparaveis: { gemas: [], ouros: [] },
    totalMesmoNome: 2,
    totalAnalisados: 2,
    origemCache: true,
    fontes: { gold: { origem: 'cache' }, orb: { origem: 'cache' } },
    erros: [],
    geradoEm: Date.now(),
  };

  const fakePokemons = [
    { id: 101, speciesId: 25, nome: 'Pikachu', level: 60, potencia: 2, qualidade: 1.1, ivTotal: 110, shiny: false },
    { id: 202, speciesId: 6, nome: 'Charizard', level: 100, potencia: 5, qualidade: 1.75, ivTotal: 186, shiny: false },
  ];

  const fakeState = {
    config: {
      ativo: false,
      vendaAtiva: false,
      goldFloor: 0,
      orbFloor: 0,
      intervaloMs: 7000,
      intervaloVendaMs: 3000,
      regras: [],
      regrasVenda: [],
      protegerTime: true,
      protegerPvp: true,
      protegerFavoritos: true,
      protegerShiny: true,
      protegerLendario: true,
    },
    eu: { gold: 120000, orbs: 50, nick: 'Tester' },
    conectado: true,
    gates: [],
    filaRetencao: [],
    logs: [],
    catalogo: [],
    pokemonsTotal: fakePokemons.length,
    colecaoTotal: 0,
    meusAnunciosTotal: 0,
    mercadoConfig: { maxAnunciosPokemon: 10, taxaDiaria: 100000 },
    modoUltra: false,
    modoTick: 'parado',
    pausaLimiteVendaSeg: 0,
  };

  const ficha = makeEl();
  ficha.classList.add('hidden');
  const corpo = makeEl();
  let atualizarFicha, caixa, idFicha = 101;
  corpo.querySelectorAll = () => [{ textContent: '#' + idFicha }];
  corpo.querySelector = sel => sel === '.fi-heroi' ? {
    before(el) { caixa = el; caixa.isConnected = true; },
  } : makeEl();
  const intervals = new Map();
  let nextTimerId = 1;
  const ns = {
    core: {
      normalizarTexto: (s) => String(s || '').trim().toLowerCase(),
      inteiroNaoNegativo: (v, d = 0) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? n : d; },
      resumoRegra: () => '',
      resumoRegraVenda: () => '',
    },
    hook: {
      activeId: () => 202,
      pokemons: () => fakePokemons,
      protecoesConta: () => ({ activeId: 202, colecaoIds: new Set() }),
    },
    engine: {
      estado: () => fakeState,
      assinar: (fn) => fn(fakeState),
      previewRegraVenda: () => ({ total: 0, exemplos: [] }),
    },
    pricer: {
      normalizarAlvo: pricer.normalizarAlvo,
      precificarNoMercado: async (alvo, opts) => {
        pricerCalls.push({ alvo, opts });
        return fakeRel;
      },
    },
  };

  const sandbox = {
    location: { hostname: 'pokeidle.io', host: 'pokeidle.io', href: 'https://pokeidle.io/' },
    document: {
      readyState: 'complete',
      hidden: false,
      documentElement: { append() {} },
      getElementById: id => ({ ficha, 'ficha-corpo': corpo })[id],
      createElement: (tag) => {
        if (tag === 'div' && !shadowRoot) return hostEl;
        return Object.assign(makeEl(tag), { setAttribute() {}, remove() { this.isConnected = false; } });
      },
      createDocumentFragment: () => makeEl('fragment'),
      addEventListener() {},
    },
    MutationObserver: class { constructor(fn) { atualizarFicha = fn; } observe() {} },
    __pokeidleRmtAuto: ns,
    setInterval(fn) {
      const id = nextTimerId++;
      intervals.set(id, fn);
      return id;
    },
    clearInterval(id) { intervals.delete(id); },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    Date,
    console,
  };
  sandbox.window = sandbox;
  sandbox.top = sandbox;
  sandbox.globalThis = sandbox;

  vm.runInContext(uiSrc, vm.createContext(sandbox), { filename: 'ui.js' });

  assert.equal(typeof ns.abrirPrecificador, 'function', 'ns.abrirPrecificador must be exported');
  const sec = getEl('section');
  const btnAbrir = getEl('#abrir');
  const btnAbrirPrec = getEl('#abrir-precificador');
  const tabPrec = getEl('#tab-precificar');
  const btnFechar = getEl('#fechar');

  // Initially closed: both floating pills visible, panel hidden, zero intervals
  assert.equal(sec.hidden, true);
  assert.equal(btnAbrir.hidden, false);
  assert.equal(btnAbrirPrec.hidden, false);
  assert.equal(intervals.size, 0);

  // Clicking left floating pill #abrir-precificador opens directly onto Precificador, hides both pills, auto-loads active Pokémon (Charizard #202), and executes pricer
  await btnAbrirPrec.onclick();
  assert.equal(sec.hidden, false);
  assert.equal(btnAbrir.hidden, true);
  assert.equal(btnAbrirPrec.hidden, true);
  assert.equal(getEl('#painel-precificar').hidden, false);
  assert.equal(getEl('#painel-comprar').hidden, true);
  assert.equal(tabPrec.classList.contains('ativa'), true);
  assert.equal(getEl('#p-nome').value, 'Charizard', 'must auto-select active Pokémon from hook.activeId()');
  assert.equal(getEl('#p-box-select').value, '202');
  assert.equal(pricerCalls.length, 1, 'must execute precificarNoMercado automatically on #abrir-precificador click');
  assert.equal(pricerCalls[0].alvo.nome, 'Charizard');
  assert.equal(pricerCalls[0].opts.forcarAtualizacao, false);

  // Clicking #tab-precificar inside the left sidebar while already on Precificador re-executes precificarNoMercado
  await tabPrec.onclick();
  assert.equal(pricerCalls.length, 2, 'clicking #tab-precificar must act as an executable menu action');

  // Closing the panel restores BOTH floating pills and clears interval
  btnFechar.onclick();
  assert.equal(sec.hidden, true);
  assert.equal(btnAbrir.hidden, false);
  assert.equal(btnAbrirPrec.hidden, false);
  assert.equal(intervals.size, 0);

  ficha.classList.remove('hidden');
  atualizarFicha();
  atualizarFicha();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(pricerCalls.length, 3);
  assert.equal(pricerCalls[2].alvo.id, 101);
  assert.match(caixa.children[0].textContent, /Gemas ≈ 400.*Ouro ≈ 95\.000/);
  assert.equal(sec.hidden, true);
  ficha.classList.add('hidden');
  atualizarFicha();
  idFicha = 202;
  ficha.classList.remove('hidden');
  ns.pricer.precificarNoMercado = async alvo => {
    assert.equal(alvo.id, 202);
    return { fontes: { gold: { ok: false } } };
  };
  atualizarFicha();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(caixa.children[0].textContent, /Gemas sem comparáveis.*Ouro indisponível/);
});
