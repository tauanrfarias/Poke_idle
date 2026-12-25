'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pvp = require('../PokeIdleMulti/pvp.js');
const ao2 = require('../PokeIdleMulti/ao2.js');
const historico = require('../PokeIdleMulti/historico.js');

const lerFonte = nome => fs.readFileSync(path.join(__dirname, '..', 'PokeIdleMulti', nome), 'utf8');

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
    ['extensions/rmt-auto/src/ui.js', fs.readFileSync(path.join(__dirname, '..', 'extensions', 'rmt-auto', 'src', 'ui.js'), 'utf8')]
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
