'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const fps = require('../PokeIdleMulti/fps.js');

const lerPokeIdle = (nome) => fs.readFileSync(path.join(__dirname, '..', 'PokeIdleMulti', nome), 'utf8');

test('calcularPercentil calcula P50, P95 e P99 com precisão e ignora valores inválidos', () => {
  assert.equal(fps.calcularPercentil([], 95), 0);
  assert.equal(fps.calcularPercentil([NaN, -5, 0], 95), 0);
  assert.equal(fps.calcularPercentil([16.67], 95), 16.67);

  const amostras = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  assert.equal(fps.calcularPercentil(amostras, 50), 55);
  assert.equal(fps.calcularPercentil(amostras, 0), 10);
  assert.equal(fps.calcularPercentil(amostras, 100), 100);
  assert.ok(Math.abs(fps.calcularPercentil(amostras, 95) - 95.5) < 0.01);

  // Deve funcionar mesmo com entrada fora de ordem e TypedArray
  const desordenado = new Float64Array([50, 10, 40, 20, 30]);
  assert.equal(fps.calcularPercentil(desordenado, 50), 30);
});

test('resumirAmostras calcula FPS médio, 1% Low, P95 e percentuais de jank (>33ms e >50ms)', () => {
  const vazio = fps.resumirAmostras([]);
  assert.equal(vazio.amostras, 0);
  assert.equal(vazio.fpsMedio, 0);
  assert.equal(vazio.fps1Low, 0);

  // 100 frames: 96 estáveis a 16.67ms (60 FPS), 3 a 40ms (>33ms), 1 spike de 60ms (>50ms)
  const deltas = [];
  for (let i = 0; i < 96; i++) deltas.push(16.6667);
  deltas.push(40, 40, 40, 60);

  const r = fps.resumirAmostras(deltas);
  assert.equal(r.amostras, 100);
  assert.equal(r.jank33Count, 4);
  assert.equal(r.jank33Pct, 4);
  assert.equal(r.jank50Count, 1);
  assert.equal(r.jank50Pct, 1);
  // Média: (96*16.6667 + 120 + 60) / 100 = 17.80ms -> ~56.2 FPS
  assert.ok(r.frameMedioMs > 17.7 && r.frameMedioMs < 17.9, `frameMedioMs esperado ~17.8, obtido ${r.frameMedioMs}`);
  assert.ok(r.fpsMedio > 55.8 && r.fpsMedio < 56.5, `fpsMedio esperado ~56.2, obtido ${r.fpsMedio}`);
  // Pior 1% (1 frame de 100) = 60ms -> 16.7 FPS
  assert.ok(Math.abs(r.fps1Low - 16.7) <= 0.1, `fps1Low esperado ~16.7, obtido ${r.fps1Low}`);
  assert.ok(r.p95Ms >= 16.6 && r.p95Ms <= 40.1, `p95Ms inesperado: ${r.p95Ms}`);
  assert.ok(r.fps1Low <= r.fpsMedio);
});

test('compararVersoes calcula ganho positivo, regressão negativa e trata baseline ausente', () => {
  const semBase = fps.compararVersoes({ amostras: 100, fpsMedio: 60 }, null);
  assert.equal(semBase.disponivel, false);

  const semAmostras = fps.compararVersoes({ amostras: 0, fpsMedio: 0 }, { amostras: 100, fpsMedio: 45 });
  assert.equal(semAmostras.disponivel, false);

  const base = {
    versao: 'demo2',
    amostras: 600,
    fpsMedio: 40.0,
    fps1Low: 20.0,
    frameMedioMs: 25.0,
    p95Ms: 42.0,
    jank33Pct: 12.5,
    jank50Pct: 3.0,
    heapMb: 180.0
  };
  const demo3Melhor = {
    versao: 'demo3',
    amostras: 600,
    fpsMedio: 56.0,
    fps1Low: 38.0,
    frameMedioMs: 17.86,
    p95Ms: 24.5,
    jank33Pct: 2.0,
    jank50Pct: 0.2,
    heapMb: 145.5
  };

  const ganho = fps.compararVersoes(demo3Melhor, base);
  assert.equal(ganho.disponivel, true);
  assert.equal(ganho.versaoBase, 'demo2');
  assert.equal(ganho.versaoAtual, 'demo3');
  assert.equal(ganho.deltaFps, 16.0);
  assert.equal(ganho.deltaFpsPct, 40.0);
  assert.equal(ganho.delta1Low, 18.0);
  assert.equal(ganho.delta1LowPct, 90.0);
  assert.equal(ganho.deltaFrameMs, -7.14);
  assert.equal(ganho.deltaP95Ms, -17.5);
  assert.equal(ganho.deltaJank33Pct, -10.5);
  assert.equal(ganho.deltaHeapMb, -34.5);
  assert.equal(ganho.melhorou, true);

  const regressao = fps.compararVersoes(base, demo3Melhor);
  assert.equal(regressao.disponivel, true);
  assert.equal(regressao.deltaFps, -16.0);
  assert.ok(regressao.deltaFpsPct < -28 && regressao.deltaFpsPct > -29);
  assert.equal(regressao.deltaP95Ms, 17.5);
  assert.equal(regressao.melhorou, false);
});

test('fps.js segue todas as restrições de leveza ADR-005 e posicionamento sem colisão', () => {
  const src = lerPokeIdle('fps.js');

  // Guardrails obrigatórios de leveza GPU/CPU
  assert.ok(!src.includes('backdrop-filter'), 'fps.js não deve usar backdrop-filter');
  assert.ok(!/box-shadow:[^;]*(42px|44px|50px)/.test(src), 'fps.js não deve usar box-shadow gigante (>=42px)');
  const sombras = [...src.matchAll(/box-shadow\s*:\s*[^;}"']+/g)];
  for (const m of sombras) {
    const px = [...m[0].matchAll(/(\d+)px/g)].map((x) => Number(x[1]));
    const blur = px.length >= 3 ? px[2] : (px[px.length - 1] || 0);
    assert.ok(blur < 42, `blur de box-shadow deve ser < 42px (encontrado ${blur}px)`);
  }

  assert.ok(src.includes('contain:layout style paint'), 'fps.js deve isolar layout/paint com contain');
  assert.ok(src.includes('[hidden]{display:none!important}'), 'fps.js deve proteger [hidden]');
  assert.ok(src.includes('content-visibility:auto'), 'fps.js deve usar content-visibility:auto em linhas de tabela');
  assert.ok(src.includes('createDocumentFragment'), 'fps.js deve usar DocumentFragment');
  assert.ok(src.includes('document.hidden'), 'fps.js deve pausar medição quando aba estiver oculta');
  assert.ok(src.includes("addEventListener('visibilitychange'"), 'fps.js deve ouvir visibilitychange');

  // Host não posicionado + pílula em bottom:72% + camadas z-index corretas
  assert.ok(!src.includes('host.style.cssText'), 'fps.js não deve posicionar host com cssText');
  assert.ok(!/host\.style\.bottom/.test(src), 'fps.js não deve posicionar host');
  assert.ok(/#abrir\{[^}]*position:fixed;[^}]*right:8px;[^}]*bottom:72%;[^}]*z-index:2147483500/.test(src), '#abrir deve ficar em bottom:72% com z-index 2147483500');
  assert.ok(/section\{[^}]*position:fixed;[^}]*right:8px;[^}]*top:5vh;[^}]*z-index:2147483645/.test(src), 'section deve ficar em top:5vh com z-index 2147483645');
  assert.ok(/section\{[^}]*max-height:88vh/.test(src), 'section deve limitar max-height:88vh');

  // Proteção de teclado e API pública
  assert.ok(src.includes("e.key === 'Escape' && !sec.hidden"), 'Escape deve respeitar !sec.hidden');
  assert.ok(src.includes("addEventListener('keyup'"), 'fps.js deve isolar keyup');
  assert.ok(src.includes('window.deckFps = { estado, resetar, registrarVersao, exportar, destruir }'), 'fps.js deve expor window.deckFps');
});

test('concatenação limpa ao2.js + historico.js + pvp.js + fps.js compila sem erro de sintaxe', () => {
  const combinado = [
    lerPokeIdle('ao2.js'),
    lerPokeIdle('historico.js'),
    lerPokeIdle('pvp.js'),
    lerPokeIdle('fps.js')
  ].join('\r\n;');

  assert.doesNotThrow(() => {
    new vm.Script(combinado, { filename: 'comparador-hunt-demo3-fps.js' });
  });
});
