'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pvp = require('../PokeIdleMulti/pvp.js');

function peca(id, overrides = {}) {
  return {
    id: String(id),
    nome: overrides.nome || `Poke${id}`,
    especie: overrides.especie || `sp_${id}`,
    poder: 10000,
    nivel: 150,
    alc: 1,
    tipos: ['NORMAL'],
    pas: '',
    vel: 100,
    stats: { hp: 100, atk: 100, def: 100, spAtk: 100, spDef: 100, speed: 100 },
    ...overrides
  };
}

test('cobre todas as 18 passivas oficiais e normalização PT/EN', () => {
  assert.equal(Object.keys(pvp.PASSIVAS).length, 18);
  assert.equal(pvp.normalizarPassiva('Rain Dance'), 'rain_dance');
  assert.equal(pvp.normalizarPassiva('Dança da Chuva'), 'rain_dance');
  assert.equal(pvp.normalizarPassiva('Capacete Rochoso'), 'rocky_helmet');
  assert.equal(pvp.normalizarPassiva('Encanto'), 'charm');
  assert.equal(pvp.normalizarTipo('Dragão'), 'DRAGON');
  assert.equal(pvp.normalizarTipo('Água'), 'WATER');
  assert.equal(pvp.normalizarTipo('Inseto'), 'BUG');
  assert.equal(pvp.normalizarTipo('Aço'), 'STEEL');
});

test('compressão de nível PvP segue a fórmula oficial (150 -> 150, 300 -> 205)', () => {
  assert.equal(pvp.nivelPvPDe(120), 120);
  assert.equal(pvp.nivelPvPDe(150), 150);
  assert.equal(pvp.nivelPvPDe(300), 205);
});

test('Intimidate exige Dragão único: ativo com 1 Dragão e anulado com 2 Dragões', () => {
  const timeUnico = [
    peca(1, { tipos: ['DRAGON'], pas: 'intimidate', alc: 1 }),
    peca(2, { tipos: ['STEEL'], pas: 'iron_defense', alc: 1 }),
    peca(3, { tipos: ['WATER'], pas: '', alc: 3 })
  ].map(pvp.normalizarPeca);

  const timeDois = [
    peca(1, { tipos: ['DRAGON'], pas: 'intimidate', alc: 1 }),
    peca(2, { tipos: ['DRAGON', 'FLYING'], pas: '', alc: 2 }),
    peca(3, { tipos: ['WATER'], pas: '', alc: 3 })
  ].map(pvp.normalizarPeca);

  const s1 = pvp.analisarSinergias(timeUnico);
  const s2 = pvp.analisarSinergias(timeDois);

  assert.ok(s1.sinergias.some(s => s.includes('Intimidate ativo')));
  assert.equal(s1.alertas.length, 0);
  assert.ok(s2.alertas.some(a => a.includes('Intimidate anulado')));
  assert.ok(s1.bonus > s2.bonus + 0.15);

  // Na escolha, evita parear 2º Dragão quando existe peça equivalente não-Dragão
  const lista = [
    peca('drud', { especie: 'druddigon', poder: 10000, tipos: ['DRAGON'], pas: 'intimidate', alc: 1 }),
    peca('drag2', { especie: 'dragonite', poder: 10050, tipos: ['DRAGON', 'FLYING'], pas: '', alc: 2 }),
    peca('nonDrag', { especie: 'gardevoir', poder: 10000, tipos: ['PSYCHIC', 'FAIRY'], pas: '', alc: 3 }),
    peca('tank', { especie: 'aggron', poder: 10000, tipos: ['STEEL'], pas: 'iron_defense', alc: 1 }),
    peca('sup', { especie: 'blissey', poder: 9800, tipos: ['NORMAL'], pas: 'recover', alc: 2 }),
    peca('rng', { especie: 'jolteon', poder: 9900, tipos: ['ELECTRIC'], pas: 'paralyze', alc: 3 })
  ];
  const escolhido = pvp.escolher(lista);
  const qtdDragoes = escolhido.filter(p => p.tipos.includes('DRAGON')).length;
  assert.ok(qtdDragoes <= 1, `Esperava no máximo 1 Dragão para preservar Intimidate, veio ${qtdDragoes}`);
});

test('Rain Dance + aliados BST <= 500 e combo Rain Dance + Swarm são descobertos pela busca com sementes', () => {
  const lista = [
    // Gigantes sem passiva levemente mais fortes individualmente
    peca('g1', { poder: 10500, tipos: ['NORMAL'], pas: '', alc: 1, bst: 600 }),
    peca('g2', { poder: 10500, tipos: ['FIRE'], pas: '', alc: 2, bst: 600 }),
    peca('g3', { poder: 10450, tipos: ['GROUND'], pas: '', alc: 1, bst: 600 }),
    peca('g4', { poder: 10400, tipos: ['PSYCHIC'], pas: '', alc: 3, bst: 600 }),
    peca('g5', { poder: 10350, tipos: ['ROCK'], pas: '', alc: 2, bst: 600 }),
    // Núcleo Rain Dance + Swarm + BST <= 500 (poder individual ~9600-9800)
    peca('rd', { poder: 9700, tipos: ['WATER'], pas: 'rain_dance', alc: 3, bst: 480 }),
    peca('sw', { poder: 9800, tipos: ['BUG'], pas: 'swarm', alc: 2, bst: 490 }),
    peca('b2', { poder: 9650, tipos: ['BUG', 'POISON'], pas: 'poison', alc: 2, bst: 480 }),
    peca('dk', { poder: 9750, tipos: ['DARK'], pas: 'assurance', alc: 1, bst: 495 }),
    peca('st', { poder: 9700, tipos: ['STEEL'], pas: 'iron_defense', alc: 1, bst: 490 })
  ];

  const escolhido = pvp.escolher(lista);
  const ids = new Set(escolhido.map(p => p.id));
  assert.ok(ids.has('rd'), 'Deveria escolher o âncora Rain Dance');
  assert.ok(ids.has('sw'), 'Deveria escolher Swarm junto com Rain Dance');

  const sin = pvp.analisarSinergias(escolhido);
  assert.ok(sin.sinergias.some(s => s.includes('Rain Dance + Swarm (+55% dano)')));
});

test('Swarm escala com até 4 Insetos e Charm/Whirlwind/Freeze/Rock Smash são pontuados', () => {
  const bugs4 = [
    peca(1, { tipos: ['BUG'], pas: 'swarm', alc: 2 }),
    peca(2, { tipos: ['BUG', 'FLYING'], pas: 'whirlwind', alc: 3 }),
    peca(3, { tipos: ['BUG', 'FIRE'], pas: 'burn', alc: 3 }),
    peca(4, { tipos: ['BUG', 'FIGHTING'], pas: 'rock_smash', alc: 1 }),
    peca(5, { tipos: ['FAIRY'], pas: 'charm', alc: 3 })
  ].map(pvp.normalizarPeca);

  const sin = pvp.analisarSinergias(bugs4);
  assert.ok(sin.sinergias.some(s => s.includes('Swarm + 4 Insetos (+50% dano)')));
  assert.ok(sin.sinergias.some(s => s.includes('Rock Smash')));
  assert.ok(sin.sinergias.some(s => s.includes('Charm puxa retaguarda')));
});

test('matriz de tipos detecta e penaliza fraqueza compartilhada grave', () => {
  const timeFracoTerra = [
    peca(1, { tipos: ['FIRE'], alc: 2 }),
    peca(2, { tipos: ['ELECTRIC'], alc: 3 }),
    peca(3, { tipos: ['ROCK'], alc: 1 }),
    peca(4, { tipos: ['STEEL'], alc: 1 }),
    peca(5, { tipos: ['POISON'], alc: 2 })
  ].map(pvp.normalizarPeca);

  const timeEquilibrado = [
    peca(1, { tipos: ['WATER'], alc: 2 }),
    peca(2, { tipos: ['FLYING'], alc: 3 }),
    peca(3, { tipos: ['GRASS'], alc: 2 }),
    peca(4, { tipos: ['STEEL'], alc: 1 }),
    peca(5, { tipos: ['DARK'], alc: 1 })
  ].map(pvp.normalizarPeca);

  const f1 = pvp.analisarFraquezas(timeFracoTerra);
  const f2 = pvp.analisarFraquezas(timeEquilibrado);

  assert.ok(f1.alertas.some(a => a.includes('GROUND')), 'Deve alertar vulnerabilidade a GROUND');
  assert.ok(f1.penalidadeDef > 0.1);
  assert.ok(f2.bonus > f1.bonus);
});

test('modo Ginásio bloqueia espécies repetidas; modo Showdown permite repetidas e iguala nível 150', () => {
  const lista = [
    peca('a1', { especie: 'charizard', poder: 15000, nivel: 300, tipos: ['FIRE', 'FLYING'], alc: 3 }),
    peca('a2', { especie: 'charizard', poder: 14900, nivel: 300, tipos: ['FIRE', 'FLYING'], alc: 3 }),
    peca('a3', { especie: 'charizard', poder: 14800, nivel: 300, tipos: ['FIRE', 'FLYING'], alc: 3 }),
    peca('b1', { especie: 'arcanine', poder: 11000, nivel: 150, tipos: ['FIRE'], alc: 1 }),
    peca('c1', { especie: 'typhlosion', poder: 10900, nivel: 150, tipos: ['FIRE'], alc: 2 }),
    peca('d1', { especie: 'torkoal', poder: 10800, nivel: 150, tipos: ['FIRE'], pas: 'burn', alc: 1 }),
    peca('e1', { especie: 'ninetales', poder: 10700, nivel: 150, tipos: ['FIRE'], pas: 'burn', alc: 3 })
  ];

  const ginasio = pvp.escolher(lista, { modo: 'ginasio' });
  assert.equal(ginasio.length, 5);
  assert.equal(new Set(ginasio.map(p => p.especie)).size, 5, 'Ginásio não pode repetir espécie');

  const showdown = pvp.escolher(lista, { modo: 'showdown' });
  const charsShowdown = showdown.filter(p => p.especie === 'charizard').length;
  assert.ok(charsShowdown >= 2, 'Showdown deve permitir repetir espécies muito mais fortes');
});

test('pré-triagem estratificada preserva passivas raras e roda rápido em coleção com 500 peças', () => {
  const lista = [];
  const tiposLista = ['NORMAL','FIRE','GRASS','ROCK','GROUND','PSYCHIC'];
  for (let i = 0; i < 495; i++) {
    lista.push(peca(`gen_${i}`, {
      especie: `gen_${i}`,
      poder: 10000 - i * 5,
      alc: (i % 4) + 1,
      tipos: [tiposLista[i % tiposLista.length]],
      pas: '',
      bst: 540
    }));
  }
  // Peça com Rain Dance lá no fundo por poder bruto (posição ~300), mas única com essa passiva
  lista.push(peca('rare_rd', { especie: 'politoed', poder: 8200, alc: 3, tipos: ['WATER'], pas: 'rain_dance', bst: 500 }));
  lista.push(peca('rare_ch', { especie: 'clefable', poder: 8100, alc: 3, tipos: ['FAIRY'], pas: 'charm', bst: 483 }));

  const t0 = Date.now();
  const ctx = pvp.criarContexto(lista.map(pvp.normalizarPeca));
  const cands = pvp.filtrarCandidatos(lista.map(pvp.normalizarPeca), ctx, 96);
  const res = pvp.escolher(lista);
  const ms = Date.now() - t0;

  assert.ok(cands.length <= 96);
  assert.ok(cands.some(p => p.id === 'rare_rd'), 'Rain Dance raro não pode ser cortado na pré-triagem');
  assert.ok(cands.some(p => p.id === 'rare_ch'), 'Charm raro não pode ser cortado na pré-triagem');
  assert.equal(res.length, 5);
  assert.ok(ms < 1000, `Triagem demorou ${ms}ms (esperado < 1000ms)`);
});

test('posicionamento tático prioriza tanques no centro da frente, protege auras atrás e suporta overflow', () => {
  const time = [
    peca('glass', { poder: 12000, alc: 1, tipos: ['FIGHTING'], pas: 'rock_smash', stats: { hp: 70, def: 60, spDef: 60, speed: 120 } }),
    peca('tank',  { poder: 9500,  alc: 1, tipos: ['ROCK'],     pas: 'rocky_helmet', stats: { hp: 130, def: 150, spDef: 100, speed: 50 } }),
    peca('rec',   { poder: 9000,  alc: 2, tipos: ['NORMAL'],   pas: 'recover', stats: { hp: 160, def: 80, spDef: 120, speed: 70 } }),
    peca('rd',    { poder: 9200,  alc: 3, tipos: ['WATER'],    pas: 'rain_dance', stats: { hp: 90, def: 80, spDef: 100, speed: 90 } }),
    peca('snip',  { poder: 11500, alc: 4, tipos: ['BUG'],      pas: 'swarm', stats: { hp: 75, def: 70, spDef: 80, speed: 110 } })
  ];

  const pos = pvp.posicionar(time);
  const byId = Object.fromEntries(pos.map(p => [p.id, p]));

  assert.equal(byId.tank.linha, 0);
  assert.equal(byId.tank.casa, 2, 'Tanque com Rocky Helmet deve pegar o centro da fila 1 (casa 2)');
  assert.equal(byId.glass.linha, 0);
  assert.equal(byId.glass.casa, 3);
  assert.equal(byId.rec.linha, 2, 'Recover alcance 2 deve recuar 1 fila para proteção');
  assert.equal(byId.rd.linha, 3, 'Rain Dance alcance 3 deve recuar 1 fila para proteção');

  // Overflow: 5 peças todas com alcance 4 (fila 3 só tem 4 casas)
  const cincoAlc4 = [1,2,3,4,5].map(i => peca(`r${i}`, { alc: 4, pas: i === 1 ? 'rain_dance' : '' }));
  const posOverflow = pvp.posicionar(cincoAlc4);
  assert.equal(posOverflow.length, 5);
  assert.equal(new Set(posOverflow.map(p => p.casa)).size, 5, 'Todas as 5 casas devem ser únicas');
  assert.ok(posOverflow.every(p => p.casa >= 0 && p.casa <= 29 && p.linha >= 0 && p.linha <= 4));
});

test('criarContexto e escolher não mutam os objetos de entrada (preserva assinatura do DOM)', () => {
  const lista = [
    peca('m1', { tipos: ['WATER'], pas: 'rain_dance', alc: 3 }),
    peca('m2', { tipos: ['STEEL'], pas: 'iron_defense', alc: 1 }),
    peca('m3', { tipos: ['DARK'], pas: 'assurance', alc: 2 })
  ].map(pvp.normalizarPeca);

  const antes = JSON.stringify(lista);
  const ctx = pvp.criarContexto(lista);
  const escolhido = pvp.escolher(lista);
  const pos = pvp.posicionar(escolhido);
  const depois = JSON.stringify(lista);

  assert.equal(depois, antes, 'lista de entrada não pode ser mutada (quebraria verificação de assinatura em aplicar())');
  assert.ok(ctx.perfilPorId.size === 3);
  assert.ok(pos.every(p => !('_perfilTipos' in p)));
});

