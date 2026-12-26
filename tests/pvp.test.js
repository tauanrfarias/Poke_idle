'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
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

test('compressão de nível PvP segue a fórmula oficial (150 -> 150, 300 -> 205) e Showdown limita em 150', () => {
  assert.equal(pvp.nivelPvPDe(120), 120);
  assert.equal(pvp.nivelPvPDe(150), 150);
  assert.equal(pvp.nivelPvPDe(300), 205);

  const p300 = pvp.normalizarPeca(peca('lv300', { nivel: 300 }));
  const p120 = pvp.normalizarPeca(peca('lv120', { nivel: 120 }));
  const pSemNivel = pvp.normalizarPeca(peca('lv0', { nivel: 0 }));

  assert.equal(pvp.nivelEfetivoDe(p300, 'ranqueado'), 205);
  assert.equal(pvp.nivelEfetivoDe(p300, 'ginasio'), 205);
  assert.equal(pvp.nivelEfetivoDe(p300, 'showdown'), 150);
  assert.equal(pvp.nivelEfetivoDe(p120, 'showdown'), 120);
  assert.equal(pvp.nivelEfetivoDe(pSemNivel, 'showdown'), 150);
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

test('pvp.js mantém contrato de UI/remount, guarda deckHistorico.exportar e concatena limpo com ao2 + historico', () => {
  const ler = nome => fs.readFileSync(path.join(__dirname, '..', 'PokeIdleMulti', nome), 'utf8');
  const ao2Src = ler('ao2.js');
  const histSrc = ler('historico.js');
  const pvpSrc = ler('pvp.js');

  // 1. Concatenação igual ao Demo.cs (base/ao2 + historico + pvp) deve parsear sem erros
  const concatenado = ao2Src + '\r\n;' + histSrc + '\r\n;' + pvpSrc;
  assert.doesNotThrow(() => new vm.Script(concatenado, { filename: 'comparador-hunt.concat.js' }));

  // 2. Remount seguro rastreando hostAtual (e não editorAtual)
  assert.match(pvpSrc, /return host;\s*\}\s*\n\s*let hostAtual = null;/);
  assert.ok(pvpSrc.includes('if (hostAtual && hostAtual.isConnected) return;'));
  assert.ok(pvpSrc.includes('hostAtual = montar(editor);'));

  // 3. Exportação protegida contra ausência de window.deckHistorico
  assert.ok(pvpSrc.includes("if (!window.deckHistorico) throw Error('Histórico indisponível.');"));

  // 4. Exibição do nível efetivo respeita o modo atual (ex.: Showdown -> 150)
  assert.ok(pvpSrc.includes('const nvEf = nivelEfetivoDe(p, modoAtual);'));

  // 5. Z-index de #abrir abaixo de painéis abertos (2147483500 < 2147483645) e proteção de keyup
  assert.match(pvpSrc, /#abrir\{[^}]*z-index:2147483500/);
  assert.match(pvpSrc, /section\{[^}]*z-index:2147483646/);
  assert.ok(pvpSrc.includes("host.addEventListener('keyup'"));

  // 6. Ponte RMT estritamente somente leitura (nunca dispara market.comprar) e UI das Features A/B presentes
  assert.ok(!pvpSrc.includes('market.comprar'), 'pvp.js nunca deve disparar market.comprar');
  assert.ok(pvpSrc.includes('qtd-confrontos'), 'pvp.js deve expor campo de Confrontos (X)');
  assert.ok(pvpSrc.includes('btn-tab-rmt'), 'pvp.js deve expor aba Upgrades RMT');
  assert.ok(pvpSrc.includes('obterSaldo') && pvpSrc.includes('buscarMercado'), 'pvp.js deve consumir bridge RMT');
  assert.equal(globalThis.__pokeidlePvpTest.estimarGanhoPontos, pvp.estimarGanhoPontos);
  assert.equal(globalThis.__pokeidlePvpTest.encontrarUpgradesRmt, pvp.encontrarUpgradesRmt);
});

test('estimarGanhoPontos: zero delta, monotonicidade, escala linear com qtdTimes, clamping e pesos customizados', () => {
  // Zero delta -> 0 pts, 0 vitórias extras, WR inalterado
  const zero = pvp.estimarGanhoPontos({ poder: 50000, nota: 5.2 }, { poder: 50000, nota: 5.2 }, 10);
  assert.equal(zero.qtdTimes, 10);
  assert.equal(zero.deltaPoder, 0);
  assert.equal(zero.deltaNota, 0);
  assert.equal(zero.pAntes, 0.5);
  assert.equal(zero.pDepois, 0.5);
  assert.equal(zero.deltaWinRatePct, 0);
  assert.equal(zero.vitoriasExtras, 0);
  assert.equal(zero.pontosExtras, 0);

  // Monotonicidade para upgrades pequeno, médio e grande
  const base = { poder: 50000, nota: 5.0 };
  const peq = pvp.estimarGanhoPontos(base, { poder: 51500, nota: 5.15 }, 10);
  const med = pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.50 }, 10);
  const grd = pvp.estimarGanhoPontos(base, { poder: 60000, nota: 6.20 }, 10);
  const ext = pvp.estimarGanhoPontos(base, { poder: 95000, nota: 25.0 }, 10);

  assert.ok(peq.pontosExtras > 0 && peq.vitoriasExtras > 0 && peq.pDepois > 0.5);
  assert.ok(med.pontosExtras > peq.pontosExtras && med.pDepois > peq.pDepois);
  assert.ok(grd.pontosExtras > med.pontosExtras && grd.pDepois > med.pDepois);
  assert.ok(ext.pDepois <= 0.92, 'pDepois deve respeitar teto realista de 0.92');

  // Downgrade produz estimativa negativa e piso realista de 0.08
  const pior = pvp.estimarGanhoPontos({ poder: 55000, nota: 5.5 }, { poder: 48000, nota: 4.8 }, 10);
  assert.ok(pior.pontosExtras < 0 && pior.vitoriasExtras < 0 && pior.pDepois < 0.5 && pior.pDepois >= 0.08);

  // Escala linear com qtdTimes
  const x10 = pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.50 }, 10);
  const x20 = pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.50 }, 20);
  const x100 = pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.50 }, 100);
  assert.ok(Math.abs(x20.pontosExtras - x10.pontosExtras * 2) <= 1);
  assert.ok(Math.abs(x100.vitoriasExtras - x10.vitoriasExtras * 10) <= 0.05);

  // Clamping de qtdTimes em [1, 200]
  assert.equal(pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.5 }, 0).qtdTimes, 1);
  assert.equal(pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.5 }, -15).qtdTimes, 1);
  assert.equal(pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.5 }, 999).qtdTimes, 200);
  assert.equal(pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.5 }).qtdTimes, 10);

  // Pontos customizados de vitória/derrota
  const custom = pvp.estimarGanhoPontos(base, { poder: 54000, nota: 5.50 }, 10, { ganhoVitoria: 40, perdaDerrota: 20 });
  assert.equal(custom.ganhoVitoria, 40);
  assert.equal(custom.perdaDerrota, 20);
  assert.ok(custom.pontosExtras > x10.pontosExtras);

  // Integração direta com avaliarTime()
  const t1 = [
    peca('a1', { poder: 9000, tipos: ['NORMAL'], alc: 1 }),
    peca('a2', { poder: 9000, tipos: ['NORMAL'], alc: 2 }),
    peca('a3', { poder: 9000, tipos: ['NORMAL'], alc: 3 })
  ].map(pvp.normalizarPeca);
  const t2 = [
    peca('b1', { poder: 11000, tipos: ['STEEL'], pas: 'iron_defense', alc: 1 }),
    peca('b2', { poder: 11000, tipos: ['WATER'], pas: 'rain_dance', alc: 3, bst: 480 }),
    peca('b3', { poder: 11000, tipos: ['BUG'], pas: 'swarm', alc: 2, bst: 490 })
  ].map(pvp.normalizarPeca);
  const ctx = pvp.criarContexto([...t1, ...t2], { modo: 'ranqueado' });
  const ev1 = pvp.avaliarTime(t1, ctx);
  const ev2 = pvp.avaliarTime(t2, ctx);
  assert.equal(ev1.poder, 27000);
  assert.equal(ev2.poder, 33000);
  const est = pvp.estimarGanhoPontos(ev1, ev2, 15);
  assert.equal(est.deltaPoder, 6000);
  assert.ok(est.pontosExtras > 0 && est.resumo.includes('15 confrontos'));
});

test('normalizarAnuncioRmtParaPeca: normaliza formato real do servidor, formato plano, catálogo e estima poder quando ausente', () => {
  const real = {
    id: 901,
    tipo: 'pokemon',
    moeda: 'gold',
    preco: 18500,
    vendedorId: 77,
    compravelEm: 1700000000000,
    estado: 'aberto',
    ficha: {
      nome: 'Politoed',
      speciesId: 'politoed',
      level: 165,
      poder: 12400,
      tipos: ['Água'],
      passiva: 'Dança da Chuva',
      bst: 500,
      alcance: 3,
      shiny: true,
      lendario: false,
      stats: { hp: 90, atk: 75, def: 75, spAtk: 90, spDef: 100, speed: 70 }
    }
  };
  const pReal = pvp.normalizarAnuncioRmtParaPeca(real);
  assert.equal(pReal.uid, '901');
  assert.equal(pReal.especie, 'politoed');
  assert.equal(pReal.nivel, 165);
  assert.equal(pReal.poder, 12400);
  assert.equal(pReal.poderEstimado, false);
  assert.deepEqual(pReal.tipos, ['WATER']);
  assert.equal(pReal.pas, 'rain_dance');
  assert.equal(pReal.passiva, 'rain_dance');
  assert.equal(pReal.alc, 3);
  assert.equal(pReal.shiny, true);
  assert.equal(pReal._rmt.preco, 18500);
  assert.equal(pReal._rmt.moeda, 'gold');

  // Sem poder explícito -> estima com base em bst/stats + nível e marca poderEstimado: true
  const semPoder = {
    id: 902,
    tipo: 'pokemon',
    moeda: 'orb',
    preco: 15,
    ficha: {
      nome: 'Scizor',
      speciesId: 'scizor',
      level: 150,
      tipos: ['Inseto', 'Aço'],
      passive: 'Swarm',
      bst: 500,
      alc: 1
    }
  };
  const pEst = pvp.normalizarAnuncioRmtParaPeca(semPoder);
  assert.equal(pEst.poderEstimado, true);
  assert.ok(pEst.poder > 5000, `Poder estimado deveria ser realista (>5000), veio ${pEst.poder}`);
  assert.deepEqual(pEst.tipos, ['BUG', 'STEEL']);
  assert.equal(pEst.pas, 'swarm');

  // Enriquecimento a partir do catálogo quando tipos/alc/pas faltam no anúncio
  const cat = [peca('cat1', { especie: 'clefable', tipos: ['FAIRY'], pas: 'charm', alc: 3, bst: 483 })];
  const minimo = { id: 903, tipo: 'pokemon', moeda: 'gold', preco: 9000, ficha: { speciesId: 'clefable', level: 150, poder: 11000 } };
  const pEnriq = pvp.normalizarAnuncioRmtParaPeca(minimo, cat);
  assert.deepEqual(pEnriq.tipos, ['FAIRY']);
  assert.equal(pEnriq.pas, 'charm');
  assert.equal(pEnriq.alc, 3);
  assert.equal(pEnriq.bst, 483);
});

test('encontrarUpgradesRmt: impõe orçamento estrito por moeda/teto, exclui próprios/fechados/itens e retorna vazio sem saldo', () => {
  const timeBase = [
    peca('t1', { especie: 'steelix', poder: 9000, tipos: ['STEEL', 'GROUND'], pas: 'iron_defense', alc: 1, bst: 510 }),
    peca('t2', { especie: 'blastoise', poder: 9000, tipos: ['WATER'], pas: '', alc: 2, bst: 530 }),
    peca('t3', { especie: 'jolteon', poder: 9000, tipos: ['ELECTRIC'], pas: 'paralyze', alc: 3, bst: 525 }),
    peca('t4', { especie: 'alakazam', poder: 9000, tipos: ['PSYCHIC'], pas: '', alc: 3, bst: 500 }),
    peca('t5', { especie: 'rattata', poder: 6000, tipos: ['NORMAL'], pas: '', alc: 1, bst: 253 })
  ];

  const anuncios = [
    { id: 1, tipo: 'pokemon', moeda: 'gold', preco: 20000, vendedorId: 2, estado: 'aberto',
      ficha: { nome: 'Scizor OK', speciesId: 'scizor', level: 160, poder: 13500, tipos: ['BUG', 'STEEL'], passiva: 'swarm', bst: 500, alc: 1 } },
    { id: 2, tipo: 'pokemon', moeda: 'gold', preco: 20001, vendedorId: 3, estado: 'aberto',
      ficha: { nome: 'Caro Demais', speciesId: 'metagross', level: 180, poder: 18000, tipos: ['STEEL', 'PSYCHIC'], passiva: '', bst: 600, alc: 1 } },
    { id: 3, tipo: 'pokemon', moeda: 'gold', preco: 5000, vendedorId: 99, estado: 'aberto',
      ficha: { nome: 'Meu Proprio', speciesId: 'gengar', level: 180, poder: 19000, tipos: ['GHOST', 'POISON'], passiva: 'fear', bst: 500, alc: 3 } },
    { id: 4, tipo: 'item', moeda: 'gold', preco: 1000, vendedorId: 4, estado: 'aberto',
      ficha: { nome: 'Master Ball', poder: 99999 } },
    { id: 5, tipo: 'pokemon', moeda: 'gold', preco: 4000, vendedorId: 5, estado: 'vendido',
      ficha: { nome: 'Ja Vendido', speciesId: 'lucario', level: 170, poder: 17000, tipos: ['FIGHTING', 'STEEL'], passiva: 'rock_smash', bst: 525, alc: 1 } },
    { id: 6, tipo: 'pokemon', moeda: 'orb', preco: 25, vendedorId: 6, estado: 'aberto',
      ficha: { nome: 'Politoed Gemas', speciesId: 'politoed', level: 160, poder: 13000, tipos: ['WATER'], passiva: 'rain_dance', bst: 500, alc: 3 } },
    { id: 7, tipo: 'pokemon', moeda: 'orb', preco: 26, vendedorId: 7, estado: 'aberto',
      ficha: { nome: 'Orb Acima Saldo', speciesId: 'zapdos', level: 180, poder: 17500, tipos: ['ELECTRIC', 'FLYING'], passiva: '', bst: 580, alc: 3, lendario: true } }
  ];

  // 1. Saldo 0 -> estritamente vazio
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { moeda: 'gold', saldoGold: 0, meuId: 99 }), []);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { moeda: 'orb', saldoOrb: 0, meuId: 99 }), []);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { moeda: 'ambos', saldoGold: 0, saldoOrb: 0, meuId: 99 }), []);

  // 2. Moeda gold com saldo 20000: aceita #1 (20000), bloqueia #2 (20001), #3 (meuId 99), #4 (item), #5 (vendido), #6/#7 (orb)
  const soGold = pvp.encontrarUpgradesRmt(timeBase, anuncios, { moeda: 'gold', saldoGold: 20000, saldoOrb: 100, meuId: 99 });
  assert.deepEqual(soGold.map(u => u.anuncioId), [1]);

  // 3. Teto do usuário abaixo do saldo bloqueia anúncio acima do teto
  const comTeto = pvp.encontrarUpgradesRmt(timeBase, anuncios, { moeda: 'gold', saldoGold: 50000, tetoGold: 15000, meuId: 99 });
  assert.deepEqual(comTeto, []);

  // 4. Teto maior que saldo NUNCA ultrapassa o saldo real
  const tetoMaiorQueSaldo = pvp.encontrarUpgradesRmt(timeBase, anuncios, { moeda: 'gold', saldoGold: 19999, tetoGold: 999999, meuId: 99 });
  assert.deepEqual(tetoMaiorQueSaldo, []);

  // 5. Moeda orb com saldo 25: aceita #6 (25), bloqueia #7 (26)
  const soOrb = pvp.encontrarUpgradesRmt(timeBase, anuncios, { moeda: 'orb', saldoGold: 99999, saldoOrb: 25, meuId: 99 });
  assert.deepEqual(soOrb.map(u => u.anuncioId), [6]);

  // 6. Moeda ambos: respeita orçamento e teto independentes para cada moeda
  const ambos = pvp.encontrarUpgradesRmt(timeBase, anuncios, {
    moeda: 'ambos', saldoGold: 20000, saldoOrb: 25, tetoGold: 20000, tetoOrb: 25, meuId: 99
  });
  assert.deepEqual(ambos.map(u => u.anuncioId).sort((a, b) => a - b), [1, 6]);
  assert.ok(ambos.every(u => (u.moeda === 'gold' && u.preco <= 20000) || (u.moeda === 'orb' && u.preco <= 25)));
});

test('encontrarUpgradesRmt: filtros customizados (papel, passiva, tipo, nivelMin, shiny, lendario, bstMax500)', () => {
  const timeBase = [
    peca('t1', { especie: 'p1', poder: 8000, tipos: ['NORMAL'], alc: 1, bst: 450 }),
    peca('t2', { especie: 'p2', poder: 8000, tipos: ['NORMAL'], alc: 2, bst: 450 }),
    peca('t3', { especie: 'p3', poder: 8000, tipos: ['NORMAL'], alc: 2, bst: 450 }),
    peca('t4', { especie: 'p4', poder: 8000, tipos: ['NORMAL'], alc: 3, bst: 450 }),
    peca('t5', { especie: 'p5', poder: 8000, tipos: ['NORMAL'], alc: 3, bst: 450 })
  ];

  const anuncios = [
    { id: 10, tipo: 'pokemon', moeda: 'gold', preco: 5000, vendedorId: 2,
      ficha: { nome: 'Politoed', speciesId: 'politoed', level: 160, poder: 13000, tipos: ['WATER'], passiva: 'rain_dance', bst: 500, alc: 3, shiny: true, lendario: false } },
    { id: 11, tipo: 'pokemon', moeda: 'gold', preco: 5000, vendedorId: 2,
      ficha: { nome: 'Aggron', speciesId: 'aggron', level: 140, poder: 13000, tipos: ['STEEL', 'ROCK'], passiva: 'iron_defense', bst: 530, alc: 1, shiny: false, lendario: false } },
    { id: 12, tipo: 'pokemon', moeda: 'gold', preco: 5000, vendedorId: 2,
      ficha: { nome: 'Zapdos', speciesId: 'zapdos', level: 180, poder: 14500, tipos: ['ELECTRIC', 'FLYING'], passiva: '', bst: 580, alc: 4, shiny: false, lendario: true } },
    { id: 13, tipo: 'pokemon', moeda: 'gold', preco: 5000, vendedorId: 2,
      ficha: { nome: 'SemBST', speciesId: 'misterio', level: 170, poder: 13500, tipos: ['WATER'], passiva: '', alc: 3, shiny: false, lendario: false } }
  ];

  const baseOpt = { moeda: 'gold', saldoGold: 50000, meuId: 1 };

  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, papel: 'aura' }).map(u => u.anuncioId), [10]);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, papel: 'frente' }).map(u => u.anuncioId), [11]);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, papel: 'distancia' }).map(u => u.anuncioId).sort((a, b) => a - b), [10, 12, 13]);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, passiva: 'Dança da Chuva' }).map(u => u.anuncioId), [10]);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, tipo: 'Aço' }).map(u => u.anuncioId), [11]);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, nivelMin: 165 }).map(u => u.anuncioId).sort((a, b) => a - b), [12, 13]);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, soShiny: true }).map(u => u.anuncioId), [10]);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, soLendario: true }).map(u => u.anuncioId), [12]);
  assert.deepEqual(pvp.encontrarUpgradesRmt(timeBase, anuncios, { ...baseOpt, bstMax500: true }).map(u => u.anuncioId), [10]);
});

test('encontrarUpgradesRmt: rejeita downgrades, escolhe troca ótima, respeita modo Ginásio e ordena por ganho vs custo-benefício', () => {
  const timeBase = [
    peca('s0', { nome: 'Druddigon', especie: 'druddigon', poder: 11000, nivel: 150, tipos: ['DRAGON'], pas: 'intimidate', alc: 1, bst: 485 }),
    peca('s1', { nome: 'Aggron', especie: 'aggron', poder: 11000, nivel: 150, tipos: ['STEEL'], pas: 'iron_defense', alc: 1, bst: 530 }),
    peca('s2', { nome: 'Blissey', especie: 'blissey', poder: 11000, nivel: 150, tipos: ['NORMAL'], pas: 'recover', alc: 2, bst: 540 }),
    peca('s3', { nome: 'Jolteon', especie: 'jolteon', poder: 11000, nivel: 150, tipos: ['ELECTRIC'], pas: 'paralyze', alc: 3, bst: 525 }),
    peca('s4', { nome: 'Pidgeot Fraco', especie: 'pidgeot', poder: 7000, nivel: 120, tipos: ['NORMAL', 'FLYING'], pas: '', alc: 3, bst: 479 })
  ];

  const anuncios = [
    // Downgrade claro (poder muito menor que todos os slots)
    { id: 20, tipo: 'pokemon', moeda: 'gold', preco: 1000, vendedorId: 2,
      ficha: { nome: 'Caterpie', speciesId: 'caterpie', level: 50, poder: 3000, tipos: ['BUG'], passiva: '', bst: 195, alc: 1 } },
    // Upgrade forte mas caro (ótimo ganho bruto)
    { id: 21, tipo: 'pokemon', moeda: 'gold', preco: 40000, vendedorId: 2,
      ficha: { nome: 'Gardevoir Forte', speciesId: 'gardevoir', level: 180, poder: 15000, tipos: ['PSYCHIC', 'FAIRY'], passiva: 'charm', bst: 518, alc: 3 } },
    // Upgrade bom e super barato (melhor custo-benefício)
    { id: 22, tipo: 'pokemon', moeda: 'gold', preco: 4000, vendedorId: 2,
      ficha: { nome: 'Clefable Barata', speciesId: 'clefable', level: 160, poder: 12500, tipos: ['FAIRY'], passiva: 'charm', bst: 483, alc: 3 } },
    // Espécie duplicada no time (Aggron mais fraco que o Aggron existente, mas mais forte que Pidgeot Fraco)
    { id: 23, tipo: 'pokemon', moeda: 'gold', preco: 5000, vendedorId: 2,
      ficha: { nome: 'Aggron Duplicado', speciesId: 'aggron', level: 150, poder: 10000, tipos: ['STEEL'], passiva: 'iron_defense', bst: 530, alc: 1 } }
  ];

  const porGanho = pvp.encontrarUpgradesRmt(timeBase, anuncios, {
    modo: 'ranqueado', moeda: 'gold', saldoGold: 50000, meuId: 1, ordenar: 'ganho', qtdTimes: 20
  });

  // Downgrade #20 jamais aparece
  assert.ok(!porGanho.some(u => u.anuncioId === 20), 'Downgrade nunca deve ser sugerido');
  // #21 tem maior ganho bruto e substitui exatamente o slot fraco (Pidgeot Fraco, slotIdx 4)
  assert.equal(porGanho[0].anuncioId, 21);
  assert.equal(porGanho[0].substitui.slotIdx, 4);
  assert.equal(porGanho[0].substitui.nome, 'Pidgeot Fraco');
  assert.ok(porGanho[0].deltaNota > 0 && porGanho[0].deltaPoder === 8000 && porGanho[0].pontosExtras > 0);

  // Ordenação por custo-benefício coloca #22 (4.000 gold) na frente de #21 (40.000 gold)
  const porCb = pvp.encontrarUpgradesRmt(timeBase, anuncios, {
    modo: 'ranqueado', moeda: 'gold', saldoGold: 50000, meuId: 1, ordenar: 'custo_beneficio', qtdTimes: 20
  });
  assert.equal(porCb[0].anuncioId, 22);
  assert.ok(porCb[0].custoBeneficio > porCb[1].custoBeneficio);

  // Modo Ginásio: Aggron Duplicado (#23, poder 10000) NÃO pode substituir Pidgeot (duplicaria espécie 'aggron'),
  // e substituindo o próprio Aggron (poder 11000) é downgrade -> logo #23 é bloqueado no modo Ginásio!
  const ginasio = pvp.encontrarUpgradesRmt(timeBase, anuncios, {
    modo: 'ginasio', moeda: 'gold', saldoGold: 50000, meuId: 1
  });
  assert.ok(!ginasio.some(u => u.anuncioId === 23), 'Ginásio não deve permitir duplicar espécie em outro slot');

  // Time incompleto (< 5 peças) pode preencher vaga livre (substitui === null)
  const time3 = timeBase.slice(0, 3);
  const vagaLivre = pvp.encontrarUpgradesRmt(time3, [anuncios[2]], {
    modo: 'ranqueado', moeda: 'gold', saldoGold: 50000, meuId: 1
  });
  assert.equal(vagaLivre.length, 1);
  assert.equal(vagaLivre[0].substitui, null);
  assert.ok(vagaLivre[0].deltaNota > 0 && vagaLivre[0].deltaPoder === 12500);
});

test('varrerMercadoRmt: paginação completa até total, deduplicação de IDs em movimento, cache inicial e upgrade em página profunda', async () => {
  const timeBase = [
    peca('b1', { especie: 'steelix', poder: 10000, tipos: ['STEEL', 'GROUND'], pas: 'iron_defense', alc: 1, bst: 510 }),
    peca('b2', { especie: 'blastoise', poder: 10000, tipos: ['WATER'], pas: '', alc: 2, bst: 530 }),
    peca('b3', { especie: 'jolteon', poder: 10000, tipos: ['ELECTRIC'], pas: 'paralyze', alc: 3, bst: 525 }),
    peca('b4', { especie: 'alakazam', poder: 10000, tipos: ['PSYCHIC'], pas: '', alc: 3, bst: 500 }),
    peca('b5', { especie: 'rattata', poder: 6000, tipos: ['NORMAL'], pas: '', alc: 1, bst: 253 })
  ];

  const paginasMock = {
    0: [
      { id: 101, tipo: 'pokemon', moeda: 'gold', preco: 3000, vendedorId: 2, ficha: { nome: 'Fraco0A', speciesId: 'pidgey', level: 80, poder: 4000, tipos: ['NORMAL', 'FLYING'], bst: 251, alc: 2 } },
      { id: 102, tipo: 'pokemon', moeda: 'gold', preco: 4000, vendedorId: 2, ficha: { nome: 'Fraco0B', speciesId: 'spearow', level: 85, poder: 4500, tipos: ['NORMAL', 'FLYING'], bst: 262, alc: 2 } }
    ],
    1: [
      // ID 102 repetido por deslocamento de página + item sem id (fallback chave composta)
      { id: 102, tipo: 'pokemon', moeda: 'gold', preco: 4000, vendedorId: 2, ficha: { nome: 'Fraco0B', speciesId: 'spearow', level: 85, poder: 4500, tipos: ['NORMAL', 'FLYING'], bst: 262, alc: 2 } },
      { tipo: 'pokemon', moeda: 'gold', preco: 5500, vendedorId: 3, ficha: { nome: 'SemIdComp', speciesId: 'eevee', level: 90, poder: 5000, tipos: ['NORMAL'], bst: 325, alc: 2 } }
    ],
    2: [
      // Upgrade real escondido somente na página 2 (índice 2)
      { id: 301, tipo: 'pokemon', moeda: 'gold', preco: 18000, vendedorId: 4, ficha: { nome: 'Scizor Profundo', speciesId: 'scizor', level: 175, poder: 15500, tipos: ['BUG', 'STEEL'], passiva: 'swarm', bst: 500, alc: 1 } },
      // Duplicata sem id igual à da pág 1 -> deve deduplicar por chave composta
      { tipo: 'pokemon', moeda: 'gold', preco: 5500, vendedorId: 3, ficha: { nome: 'SemIdComp', speciesId: 'eevee', level: 90, poder: 5000, tipos: ['NORMAL'], bst: 325, alc: 2 } }
    ]
  };

  const chamadas = [];
  const eventosPagina = [];
  const buscarMock = async (pedido) => {
    chamadas.push(pedido);
    const linhas = paginasMock[pedido.pagina] || [];
    return { ok: true, linhas, total: 6, pagina: pedido.pagina, moeda: pedido.moeda };
  };

  const anunciosIniciais = [
    { id: 90, tipo: 'pokemon', moeda: 'gold', preco: 2000, vendedorId: 9, ficha: { nome: 'CacheVitrine', speciesId: 'zubat', level: 70, poder: 3200, tipos: ['POISON', 'FLYING'], bst: 245, alc: 2 } },
    { id: 101, tipo: 'pokemon', moeda: 'gold', preco: 3500, vendedorId: 2, ficha: { nome: 'Fraco0A Desatualizado', speciesId: 'pidgey', level: 80, poder: 4000, tipos: ['NORMAL', 'FLYING'], bst: 251, alc: 2 } }
  ];

  const res = await pvp.varrerMercadoRmt(buscarMock, {
    moedas: [{ moeda: 'gold', max: 20000, label: 'Ouro' }],
    escopo: 'completo',
    anunciosIniciais,
    onPagina: (ev) => eventosPagina.push({ pagina: ev.pagina, totalPaginas: ev.totalPaginas, qtd: ev.todosAnuncios.length, area: ev.area })
  });

  // Consultou todas as 3 páginas (0, 1, 2) sem precisar de áreas extras pois não truncou
  assert.deepEqual(chamadas.map(c => c.pagina), [0, 1, 2]);
  assert.ok(chamadas.every(c => c.aguardarCooldown === true && c.moeda === 'gold' && c.precoMax === 20000));
  assert.equal(res.paginasConsultadas, 3);
  assert.equal(res.truncado, false);
  assert.equal(res.cancelado, false);
  assert.deepEqual(res.erros, []);
  assert.equal(res.totalServidorPorMoeda.gold, 6);
  assert.equal(eventosPagina.length, 3);
  assert.deepEqual(eventosPagina.map(e => e.totalPaginas), [3, 3, 3]);

  // Deduplicação: 90 (cache) + 101 (atualizado) + 102 + SemIdComp + 301 = 5 únicos
  assert.equal(res.anuncios.length, 5);
  const atualizado101 = res.anuncios.find(a => a.id === 101);
  assert.equal(atualizado101.preco, 3000, 'Anúncio ao vivo deve atualizar entrada antiga do cache');

  // Upgrade encontrado somente na página 2 aparece em encontrarUpgradesRmt
  const upgrades = pvp.encontrarUpgradesRmt(timeBase, res.anuncios, {
    modo: 'ranqueado', moeda: 'gold', saldoGold: 20000, meuId: 1
  });
  assert.equal(upgrades.length, 1);
  assert.equal(upgrades[0].anuncioId, 301);
  assert.equal(upgrades[0].nome, 'Scizor Profundo');
});

test('varrerMercadoRmt: varredura multi-área (soP5, soMega, soLendario, soShiny em orb e fortes) em truncamento e modo rápido', async () => {
  const timeBase = [
    peca('m1', { especie: 'steelix', poder: 10000, tipos: ['STEEL', 'GROUND'], pas: 'iron_defense', alc: 1, bst: 510 }),
    peca('m2', { especie: 'blastoise', poder: 10000, tipos: ['WATER'], pas: '', alc: 2, bst: 530 }),
    peca('m3', { especie: 'jolteon', poder: 10000, tipos: ['ELECTRIC'], pas: 'paralyze', alc: 3, bst: 525 }),
    peca('m4', { especie: 'alakazam', poder: 10000, tipos: ['PSYCHIC'], pas: '', alc: 3, bst: 500 }),
    peca('m5', { especie: 'rattata', poder: 6000, tipos: ['NORMAL'], pas: '', alc: 1, bst: 253 })
  ];

  const chamadas = [];
  const buscarMock = async (pedido) => {
    chamadas.push(pedido);
    if (pedido.ordem === 'fortes') {
      // Simula servidor sem suporte à ordenação 'fortes' -> não deve quebrar a varredura
      return { ok: false, linhas: [], erro: 'ordem fortes indisponivel', origem: 'erro' };
    }
    if (pedido.soP5) {
      return {
        ok: true, total: 1, pagina: 0, moeda: pedido.moeda,
        linhas: pedido.moeda === 'gold'
          ? [{ id: 501, tipo: 'pokemon', moeda: 'gold', preco: 19000, vendedorId: 2, ficha: { nome: 'Garchomp P5', speciesId: 'garchomp', level: 180, poder: 16500, potencia: 5, tipos: ['DRAGON', 'GROUND'], passiva: 'intimidate', bst: 600, alc: 1 } }]
          : []
      };
    }
    if (pedido.soMega) {
      return {
        ok: true, total: 1, pagina: 0, moeda: pedido.moeda,
        linhas: pedido.moeda === 'gold'
          ? [{ id: 502, tipo: 'pokemon', moeda: 'gold', preco: 19500, vendedorId: 3, ficha: { nome: 'Mega Gardevoir', speciesId: 'gardevoir', level: 175, poder: 16000, tipos: ['PSYCHIC', 'FAIRY'], passiva: 'charm', bst: 618, alc: 3 } }]
          : []
      };
    }
    if (pedido.soLendario) {
      return {
        ok: true, total: 1, pagina: 0, moeda: pedido.moeda,
        linhas: pedido.moeda === 'gold'
          ? [{ id: 503, tipo: 'pokemon', moeda: 'gold', preco: 20000, vendedorId: 4, ficha: { nome: 'Zapdos Lend', speciesId: 'zapdos', level: 180, poder: 17000, lendario: true, tipos: ['ELECTRIC', 'FLYING'], bst: 580, alc: 4 } }]
          : []
      };
    }
    if (pedido.soShiny) {
      return {
        ok: true, total: 1, pagina: 0, moeda: pedido.moeda,
        linhas: [{ id: 601, tipo: 'pokemon', moeda: 'orb', preco: 30, vendedorId: 5, ficha: { nome: 'Shiny Politoed', speciesId: 'politoed', level: 175, poder: 15800, shiny: true, tipos: ['WATER'], passiva: 'rain_dance', bst: 500, alc: 3 } }]
      };
    }
    // Vitrine geral truncada (total 100, mas maxPaginas=2 só mostra fracos)
    const baseId = (pedido.moeda === 'orb' ? 2000 : 1000) + pedido.pagina * 10;
    return {
      ok: true, total: 100, pagina: pedido.pagina, moeda: pedido.moeda,
      linhas: [
        { id: baseId + 1, tipo: 'pokemon', moeda: pedido.moeda, preco: 10, vendedorId: 8, ficha: { nome: 'Fraco' + baseId, speciesId: 'caterpie', level: 55, poder: 3000, tipos: ['BUG'], bst: 195, alc: 1 } },
        { id: baseId + 2, tipo: 'pokemon', moeda: pedido.moeda, preco: 12, vendedorId: 8, ficha: { nome: 'FracoB' + baseId, speciesId: 'weedle', level: 55, poder: 3100, tipos: ['BUG'], bst: 195, alc: 1 } }
      ]
    };
  };

  const res = await pvp.varrerMercadoRmt(buscarMock, {
    moedas: [
      { moeda: 'gold', max: 20000, label: 'Ouro' },
      { moeda: 'orb', max: 40, label: 'Gemas' }
    ],
    escopo: 'completo',
    maxPaginas: 2
  });

  assert.equal(res.truncado, true);
  assert.ok(res.areasConsultadas.includes('gold:vitrine'));
  assert.ok(res.areasConsultadas.includes('gold:soP5'));
  assert.ok(res.areasConsultadas.includes('gold:soMega'));
  assert.ok(res.areasConsultadas.includes('gold:soLendario'));
  assert.ok(!res.areasConsultadas.includes('gold:soShiny'), 'Ouro não deve varrer área soShiny');
  assert.ok(res.areasConsultadas.includes('orb:soShiny'), 'Gemas deve varrer área soShiny');
  // Falhas em 'fortes' registradas sem abortar nem perder resultados
  assert.equal(res.erros.length, 2);
  assert.ok(res.erros.every(e => e.area === 'fortes'));

  const upgrades = pvp.encontrarUpgradesRmt(timeBase, res.anuncios, {
    modo: 'ranqueado', moeda: 'ambos', saldoGold: 20000, saldoOrb: 40, meuId: 1
  });
  const ids = upgrades.map(u => u.anuncioId);
  assert.ok(ids.includes(501), 'Upgrade oculto em soP5 deve ser descoberto');
  assert.ok(ids.includes(502), 'Upgrade oculto em soMega deve ser descoberto');
  assert.ok(ids.includes(503), 'Upgrade oculto em soLendario deve ser descoberto');
  assert.ok(ids.includes(601), 'Upgrade oculto em soShiny (orb) deve ser descoberto');

  // Modo rápido: limita vitrine a 3 páginas padrão + áreas P5/Mega/Lendário
  const chamadasRapido = [];
  const resRapido = await pvp.varrerMercadoRmt(async (pedido) => {
    chamadasRapido.push(pedido);
    if (pedido.soP5 || pedido.soMega || pedido.soLendario) {
      return { ok: true, total: 1, pagina: 0, moeda: pedido.moeda, linhas: [] };
    }
    return {
      ok: true, total: 200, pagina: pedido.pagina, moeda: pedido.moeda,
      linhas: [{ id: 700 + pedido.pagina, tipo: 'pokemon', moeda: pedido.moeda, preco: 1000, vendedorId: 2, ficha: { nome: 'P' + pedido.pagina, speciesId: 'pidgey', level: 60, poder: 3000, tipos: ['NORMAL'], bst: 251, alc: 2 } }]
    };
  }, {
    moedas: [{ moeda: 'gold', max: 20000 }],
    escopo: 'rapido'
  });

  const paginasVitrineRapido = chamadasRapido.filter(c => !c.soP5 && !c.soMega && !c.soLendario).map(c => c.pagina);
  assert.deepEqual(paginasVitrineRapido, [0, 1, 2]);
  assert.ok(resRapido.areasConsultadas.includes('gold:soP5'));
  assert.ok(resRapido.areasConsultadas.includes('gold:soMega'));
  assert.ok(resRapido.areasConsultadas.includes('gold:soLendario'));
});

test('varrerMercadoRmt: cancelamento gracioso, parada por paginação estagnada e resiliência a erro parcial', async () => {
  // 1. Cancelamento após página 1 mantém resultados parciais
  let parar = false;
  const chamadasCancel = [];
  const resCancel = await pvp.varrerMercadoRmt(async (pedido) => {
    chamadasCancel.push(pedido.pagina);
    if (pedido.pagina === 1) parar = true;
    return {
      ok: true, total: 20, pagina: pedido.pagina, moeda: pedido.moeda,
      linhas: [{ id: 800 + pedido.pagina, tipo: 'pokemon', moeda: pedido.moeda, preco: 5000, vendedorId: 2, ficha: { nome: 'C' + pedido.pagina, speciesId: 'scizor', level: 160, poder: 14000, tipos: ['BUG', 'STEEL'], bst: 500, alc: 1 } }]
    };
  }, {
    moedas: [{ moeda: 'gold', max: 20000 }],
    escopo: 'completo',
    deveCancelar: () => parar
  });

  assert.equal(resCancel.cancelado, true);
  assert.deepEqual(chamadasCancel, [0, 1]);
  assert.deepEqual(resCancel.anuncios.map(a => a.id), [800, 801]);

  // 2. Paginação estagnada (pág 1 repete somente IDs já vistos na pág 0) para sem consultar pág 2
  const chamadasEstag = [];
  const resEstag = await pvp.varrerMercadoRmt(async (pedido) => {
    chamadasEstag.push(pedido.pagina);
    return {
      ok: true, total: 50, pagina: pedido.pagina, moeda: pedido.moeda,
      linhas: [
        { id: 901, tipo: 'pokemon', moeda: pedido.moeda, preco: 3000, vendedorId: 2, ficha: { nome: 'RepA', speciesId: 'eevee', level: 80, poder: 5000, tipos: ['NORMAL'], bst: 325, alc: 2 } },
        { id: 902, tipo: 'pokemon', moeda: pedido.moeda, preco: 3500, vendedorId: 2, ficha: { nome: 'RepB', speciesId: 'eevee', level: 82, poder: 5100, tipos: ['NORMAL'], bst: 325, alc: 2 } }
      ]
    };
  }, {
    moedas: [{ moeda: 'gold', max: 20000 }],
    escopo: 'completo'
  });

  assert.deepEqual(chamadasEstag, [0, 1], 'Deve parar imediatamente ao detectar página estagnada (>0 sem IDs novos)');
  assert.equal(resEstag.anuncios.length, 2);

  // 3. Erro parcial na página 2 mantém páginas 0 e 1 intactas e registra erro
  const resErro = await pvp.varrerMercadoRmt(async (pedido) => {
    if (pedido.pagina === 2) {
      return { ok: false, linhas: [], origem: 'timeout', erro: 'Tempo esgotado na pág 2' };
    }
    return {
      ok: true, total: 6, pagina: pedido.pagina, moeda: pedido.moeda,
      linhas: [
        { id: 950 + pedido.pagina * 2, tipo: 'pokemon', moeda: pedido.moeda, preco: 5000, vendedorId: 2, ficha: { nome: 'OkA' + pedido.pagina, speciesId: 'scizor', level: 160, poder: 14000, tipos: ['BUG', 'STEEL'], bst: 500, alc: 1 } },
        { id: 951 + pedido.pagina * 2, tipo: 'pokemon', moeda: pedido.moeda, preco: 6000, vendedorId: 2, ficha: { nome: 'OkB' + pedido.pagina, speciesId: 'clefable', level: 160, poder: 13500, tipos: ['FAIRY'], bst: 483, alc: 3 } }
      ]
    };
  }, {
    moedas: [{ moeda: 'gold', max: 20000 }],
    escopo: 'completo'
  });

  assert.equal(resErro.paginasConsultadas, 2);
  assert.equal(resErro.anuncios.length, 4);
  assert.equal(resErro.erros.length, 1);
  assert.equal(resErro.erros[0].pagina, 2);
  assert.match(resErro.erros[0].erro, /Tempo esgotado/);
});

test('contrato UI RMT (#rmt-escopo, #rmt-parar, read-only, cache pricer) e concatenação limpa com ao2 + historico + pvp + fps + shiny', () => {
  const baseDir = path.join(__dirname, '..', 'PokeIdleMulti');
  const pvpSrc = fs.readFileSync(path.join(baseDir, 'pvp.js'), 'utf8');

  assert.ok(pvpSrc.includes('id="rmt-escopo"'), 'UI deve expor seletor #rmt-escopo');
  assert.ok(pvpSrc.includes('value="completo"') && pvpSrc.includes('value="rapido"'), '#rmt-escopo deve oferecer modos completo e rapido');
  assert.ok(pvpSrc.includes('id="rmt-parar"'), 'UI deve expor botão #rmt-parar');
  assert.ok(pvpSrc.includes('registrarAnunciosPassivos?.'), 'Varredura deve alimentar cache passivo do pricer com optional chaining');
  assert.ok(!pvpSrc.includes('market.comprar'), 'pvp.js deve ser estritamente somente leitura (nunca chamar market.comprar)');
  assert.equal((pvpSrc.match(/setInterval\s*\(/g) || []).length, 1, 'pvp.js não deve introduzir novos timers de polling');

  const combinado = ['ao2.js', 'historico.js', 'pvp.js', 'fps.js', 'shiny.js']
    .map(f => fs.readFileSync(path.join(baseDir, f), 'utf8'))
    .join('\n;\n');
  assert.doesNotThrow(() => new vm.Script(combinado), 'Bundle concatenado ao2+historico+pvp+fps+shiny deve compilar sem erros de sintaxe');
});
