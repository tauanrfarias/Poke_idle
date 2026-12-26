'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pvp = require('../PokeIdleMulti/pvp.js');
const ao2 = require('../PokeIdleMulti/ao2.js');
const historico = require('../PokeIdleMulti/historico.js');
const shiny = require('../PokeIdleMulti/shiny.js');
const pricer = require('../extensions/rmt-auto/src/pricer.js');

const lerFonte = nome => fs.readFileSync(path.join(__dirname, '..', 'PokeIdleMulti', nome), 'utf8');
const lerRel = rel => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

test('pvp.assinaturaLista detecta mudanças sem JSON.stringify completo e escolher reutiliza _ctx sem regressão', () => {
  const base = [
    { id: '1', nome: 'A', especie: 'a', poder: 10000, nivel: 150, alc: 1, tipos: ['STEEL'], pas: 'iron_defense', posto: false },
    { id: '2', nome: 'B', especie: 'b', poder: 10500, nivel: 150, alc: 3, tipos: ['WATER'], pas: 'rain_dance', posto: true },
    { id: '3', nome: 'C', especie: 'c', poder: 9900, nivel: 150, alc: 2, tipos: ['BUG'], pas: 'swarm', posto: false }
  ].map(pvp.normalizarPeca);

  const sig1 = pvp.assinaturaLista(base);
  const alterado = base.map(p => p.id === '2' ? { ...p, poder: 10501 } : p);
  const sig2 = pvp.assinaturaLista(alterado);
  assert.notEqual(sig1, sig2);

  const ctx = pvp.criarContexto(base, { modo: 'ranqueado' });
  const rDireto = pvp.escolher(base, { modo: 'ranqueado' });
  const rReuso = pvp.escolher(base, { modo: 'ranqueado', _norm: true, _ctx: ctx });
  assert.deepEqual(rReuso.map(p => p.id), rDireto.map(p => p.id));
});

test('ao2.projetar e ao2.contar preservam cálculo de ganho e contagem de grupos', () => {
  const proj = ao2.projetar({ slug: 'cerulean', regiao: 'Kanto', onda: 4, kph: 360, ttk: 5 }, 0.5, false);
  assert.equal(proj.motivo, '');
  assert.ok(proj.ganho > 1.1 && proj.ganho < 1.2);

  const outland = ao2.projetar({ slug: 'outland-fire', regiao: 'Outland', onda: 4, kph: 360, ttk: 5 }, 0.5, false);
  assert.equal(outland.motivo, 'Outland');
  assert.equal(outland.ganho, 1);

  const sessao = { vivos: new Map(), total: 0, grupos: 0 };
  ao2.contar(sessao, { mobs: [{ s: 1, x: false }, { s: 2, x: false }] });
  ao2.contar(sessao, { mobs: [{ s: 1, x: true }, { s: 2, x: true }] });
  assert.equal(sessao.total, 2);
  assert.equal(sessao.grupos, 1);
});

test('historico.assinaturaPokemon detecta alterações de stats/nível e resumirMontagem resume formação', () => {
  const p1 = {
    id: 10, speciesId: 'scizor', level: 150, shiny: false, potencia: 98, slot: 1, bst: 500,
    stats: { hp: 100, atk: 130, def: 100, spAtk: 55, spDef: 80, speed: 65 }
  };
  const p2 = { ...p1, stats: { ...p1.stats, atk: 131 } };
  assert.notEqual(historico.assinaturaPokemon(p1), historico.assinaturaPokemon(p2));

  const ser = historico.serializarPokemon(p1);
  assert.equal(ser.especie, 'scizor');
  assert.equal(ser.stats.atk, 130);

  const resumo = historico.resumirMontagem({
    modo: 'ginasio',
    plano: [{ id: '1', especie: 'scizor', pas: 'swarm', alc: 1, casa: 2, poder: 12000 }]
  });
  assert.equal(resumo.modo, 'ginasio');
  assert.equal(resumo.poderTotal, 12000);
  assert.equal(resumo.pecas.length, 1);
});

test('painéis seguem restrições de leveza (sem backdrop-filter, sem blur gigante, com contain e [hidden])', () => {
  const paineis = [
    ['PokeIdleMulti/pvp.js', lerFonte('pvp.js')],
    ['PokeIdleMulti/ao2.js', lerFonte('ao2.js')],
    ['PokeIdleMulti/fps.js', lerFonte('fps.js')],
    ['PokeIdleMulti/shiny.js', lerFonte('shiny.js')],
    ['extensions/rmt-auto/src/ui.js', lerRel('extensions/rmt-auto/src/ui.js')]
  ];
  for (const [arquivo, src] of paineis) {
    assert.ok(!src.includes('backdrop-filter'), `${arquivo} não deve usar backdrop-filter`);
    assert.ok(!/box-shadow:[^;]*(42px|44px|50px)/.test(src), `${arquivo} não deve usar box-shadow gigante`);
    assert.ok(src.includes('contain:layout style paint'), `${arquivo} deve isolar paint/layout com contain`);
    assert.ok(src.includes('[hidden]{display:none!important}'), `${arquivo} deve proteger [hidden]`);
    assert.ok(src.includes('createDocumentFragment'), `${arquivo} deve renderizar em lote com DocumentFragment`);
    assert.ok(src.includes('document.hidden'), `${arquivo} deve pausar trabalho com aba oculta`);
  }
  const hist = lerFonte('historico.js');
  assert.ok(hist.includes('document.hidden'), 'historico.js deve evitar DOM polling com aba oculta');
  assert.ok(hist.includes('clearInterval(timerCon)'), 'historico.js deve encerrar retry de conexão ao conectar');
});

test('rmt-auto/ui.js e ao2.js posicionam #abrir e section sem clipping e respeitam visibilidade da aba', () => {
  const rmtUi = fs.readFileSync(path.join(__dirname, '..', 'extensions', 'rmt-auto', 'src', 'ui.js'), 'utf8');
  assert.ok(!rmtUi.includes('host.style.cssText'), 'rmt-auto/ui.js não deve fixar host com cssText');
  assert.ok(!/host\.style\.[^;\n]*bottom\s*:\s*52%/.test(rmtUi), 'rmt-auto/ui.js não deve posicionar host em bottom:52%');
  assert.ok(/#abrir\{[^}]*position:fixed;[^}]*right:8px;[^}]*bottom:52%;[^}]*z-index:2147483500/.test(rmtUi), 'rmt-auto/ui.js deve posicionar #abrir em bottom:52% com z-index 2147483500');
  assert.ok(/section\{[^}]*position:fixed;[^}]*right:8px;[^}]*top:5vh;[^}]*z-index:2147483645/.test(rmtUi), 'rmt-auto/ui.js deve posicionar section em top:5vh com z-index 2147483645');
  assert.ok(/section\{[^}]*max-height:88vh/.test(rmtUi), 'rmt-auto/ui.js deve limitar section a max-height:88vh');
  assert.ok(rmtUi.includes('if (dotBtn.className !== dotClasse) dotBtn.className = dotClasse;'), 'rmt-auto/ui.js deve evitar escrita redundante em dotBtn.className');
  assert.ok(rmtUi.includes('if (sec.hidden || document.hidden) return;'), 'rmt-auto/ui.js deve pular pintura com painel fechado ou aba oculta');
  assert.ok(rmtUi.includes("addEventListener('visibilitychange'"), 'rmt-auto/ui.js deve repintar ao voltar para aba visível');

  const ao2Src = lerFonte('ao2.js');
  assert.ok(/#abrir\{[^}]*z-index:2147483500/.test(ao2Src), 'ao2.js deve manter #abrir em z-index 2147483500');
  assert.ok(/section\{[^}]*z-index:2147483645/.test(ao2Src), 'ao2.js deve manter section aberta em z-index 2147483645');
  assert.ok(ao2Src.includes('cancelAnimationFrame(rafId)'), 'ao2.js deve cancelar rafId pendente ao fechar');
  assert.ok(ao2Src.includes("e.key === 'Escape' && !painel.hidden"), 'ao2.js deve guardar Escape com !painel.hidden');
  assert.ok(ao2Src.includes("addEventListener('keyup'"), 'ao2.js deve conter propagação de keyup');
});

test('integração coesa: 6 pílulas sem colisão, proteção Ultra, handoff PvP->Precificador, Shiny e lockstep Demo3', () => {
  const pvpSrc = lerFonte('pvp.js');
  const ao2Src = lerFonte('ao2.js');
  const rmtUiSrc = lerRel('extensions/rmt-auto/src/ui.js');
  const fpsSrc = lerFonte('fps.js');
  const shinySrc = lerFonte('shiny.js');
  const demo3Src = lerFonte('Demo3.cs');
  const buildSh = lerRel('scripts/build-demo3.sh');

  // 1. Todas as 6 pílulas flutuantes têm posições fixas sem colisão (5 na direita + 1 na esquerda)
  const pilulasDireita = [
    ['PvP', pvpSrc, /#abrir\{[^}]*position:fixed;[^}]*right:8px;[^}]*bottom:(\d+)%;[^}]*z-index:2147483500/, 12],
    ['AO2', ao2Src, /#abrir\{[^}]*position:fixed;[^}]*right:8px;[^}]*bottom:(\d+)%;[^}]*z-index:2147483500/, 32],
    ['RMT', rmtUiSrc, /#abrir\{[^}]*position:fixed;[^}]*right:8px;[^}]*bottom:(\d+)%;[^}]*z-index:2147483500/, 52],
    ['FPS', fpsSrc, /#abrir\{[^}]*position:fixed;[^}]*right:8px;[^}]*bottom:(\d+)%;[^}]*z-index:2147483500/, 72],
    ['Shiny', shinySrc, /#abrir\{[^}]*position:fixed;[^}]*right:8px;[^}]*bottom:(\d+)%;[^}]*z-index:2147483500/, 86],
  ];
  const bottomsDireita = [];
  for (const [nome, src, re, esperado] of pilulasDireita) {
    const m = src.match(re);
    assert.ok(m, `Pílula ${nome} deve estar ancorada em right:8px com z-index 2147483500`);
    assert.equal(Number(m[1]), esperado, `Pílula ${nome} deve ficar em bottom:${esperado}%`);
    bottomsDireita.push(Number(m[1]));
  }
  const ordenados = [...bottomsDireita].sort((a, b) => a - b);
  for (let i = 1; i < ordenados.length; i++) {
    assert.ok(ordenados[i] - ordenados[i - 1] >= 14, `Pílulas na direita devem ter folga >= 14% (${ordenados.join(',')})`);
  }
  const mPrec = rmtUiSrc.match(/#abrir-precificador\{[^}]*position:fixed;[^}]*left:8px;[^}]*bottom:(\d+)%;[^}]*z-index:2147483500/);
  assert.ok(mPrec, 'Pílula Precificador deve estar ancorada em left:8px com z-index 2147483500');
  assert.equal(Number(mPrec[1]), 52, 'Pílula Precificador deve ficar em bottom:52% à esquerda');

  // 2. Proteção :host contra CSS do Modo Ultra Economia em ui.js e shiny.js
  for (const [arq, src] of [['extensions/rmt-auto/src/ui.js', rmtUiSrc], ['PokeIdleMulti/shiny.js', shinySrc]]) {
    assert.ok(
      /:host\{[^}]*display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important/.test(src),
      `${arq} deve proteger :host contra o Modo Ultra Economia`
    );
  }

  // 3. Handoff PvP Upgrades RMT -> Precificador (alvoPrecificador + .rmt-prec-btn + registrarAnunciosPassivos)
  assert.ok(pvpSrc.includes('rmt-prec-btn'), 'pvp.js deve renderizar botão .rmt-prec-btn nos cards de upgrade');
  assert.ok(pvpSrc.includes('abrirPrecificador'), 'pvp.js deve acionar __pokeidleRmtAuto.abrirPrecificador');
  assert.ok(
    pvpSrc.includes('pricer?.registrarAnunciosPassivos?.(ev.linhasPagina, ev.moeda)'),
    'pvp.js deve alimentar pricer.registrarAnunciosPassivos(linhas, moeda) durante a varredura'
  );
  assert.ok(rmtUiSrc.includes('ns.abrirPrecificador = abrirPrecificador;'), 'ui.js deve expor abrirPrecificador');

  const timeBase = [
    { id: '1', nome: 'Pidgey', especie: 'pidgey', poder: 4000, nivel: 80, alc: 2, tipos: ['NORMAL', 'FLYING'], pas: '' },
    { id: '2', nome: 'Rattata', especie: 'rattata', poder: 3800, nivel: 80, alc: 1, tipos: ['NORMAL'], pas: '' }
  ];
  const ivsDet = { hp: 31, atk: 30, def: 29, spAtk: 32, spDef: 30, speed: 31 };
  const anuncios = [
    {
      id: 9901,
      tipo: 'pokemon',
      moeda: 'gold',
      preco: 120000,
      estado: 'aberto',
      vendedorId: 777,
      ficha: {
        speciesId: 3006,
        nome: 'Mega Charizard',
        level: 150,
        poder: 18500,
        qualidade: 1.62,
        potencia: 5,
        ivs: ivsDet,
        ivTotal: 183,
        xp: 45000,
        xpTotal: 33800000,
        tipos: ['FIRE', 'FLYING'],
        passiva: 'burn',
        alc: 3,
        shiny: false,
        lendario: false,
        mega: true,
        outland: false
      }
    }
  ];

  const upgrades = pvp.encontrarUpgradesRmt(timeBase, anuncios, {
    modo: 'ranqueado',
    moeda: 'gold',
    saldoGold: 500000,
    meuId: 1
  });
  assert.equal(upgrades.length, 1, 'encontrarUpgradesRmt deve detectar o upgrade válido');
  const alvo = upgrades[0].alvoPrecificador;
  assert.ok(alvo && typeof alvo === 'object', 'upgrade deve expor alvoPrecificador');
  assert.equal(alvo.nome, 'Mega Charizard');
  assert.equal(alvo.speciesId, 3006);
  assert.equal(alvo.qualidade, 1.62);
  assert.equal(alvo.potencia, 5);
  assert.equal(alvo.iv, 183);
  assert.deepEqual(alvo.ivs, ivsDet);
  assert.equal(alvo.level, 150);
  assert.equal(alvo.xp, 45000);
  assert.equal(alvo.xpTotal, 33800000);
  assert.equal(alvo.mega, true);
  assert.equal(alvo.outland, false);
  assert.equal(alvo.shiny, false);
  assert.equal(alvo.lendario, false);

  pricer.limparCache();
  assert.equal(pricer.registrarAnunciosPassivos(anuncios, 'gold'), 1);
  const cacheHit = pricer.obterCacheEspecie(alvo, { moedas: ['gold'] });
  assert.equal(cacheHit.gold.length, 1, 'cache passivo alimentado pelo PvP deve casar exatamente com alvoPrecificador');
  const rel = pricer.precificarPokemon(alvo, cacheHit.linhas, { meuId: 1 });
  assert.equal(rel.ouros.faixa85.amostra, 1);
  assert.equal(rel.ouros.faixa85.media, 120000);
  pricer.limparCache();

  // 4. Shiny expõe estimarCapturasAteShiny funcional
  assert.equal(typeof shiny.estimarCapturasAteShiny, 'function');
  const est = shiny.estimarCapturasAteShiny({ capturasDesdeShiny: 250, totalCapturados: 250, totalShinies: 0, taxaBaseShiny: 1000 });
  assert.equal(est.alvoEsperado, 1000);
  assert.equal(est.faltamEstimadas, 750);
  assert.equal(est.progressoPct, 25);

  // 5. Lockstep de 10 recursos entre Demo3.cs e build-demo3.sh + MessageBox atualizado
  const recursos10 = [
    'ao2.js', 'historico.js', 'pvp.js', 'fps.js', 'shiny.js',
    'rmt-core.js', 'rmt-hook.js', 'rmt-engine.js', 'rmt-pricer.js', 'rmt-ui.js'
  ];
  for (const res of recursos10) {
    assert.ok(demo3Src.includes(`"${res}"`), `Demo3.cs deve referenciar recurso embutido ${res}`);
    assert.ok(buildSh.includes(`,${res}'`), `build-demo3.sh deve embutir recurso ${res}`);
  }
  assert.ok(demo3Src.includes('Upgrades RMT completo'), 'Demo3.cs MessageBox deve mencionar Upgrades RMT completo');
  assert.ok(demo3Src.includes('Precificador na borda esquerda'), 'Demo3.cs MessageBox deve mencionar Precificador na borda esquerda');
  assert.ok(demo3Src.includes('Estimativa Shiny'), 'Demo3.cs MessageBox deve mencionar Estimativa Shiny');
});
