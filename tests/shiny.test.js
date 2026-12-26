'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const shiny = require('../PokeIdleMulti/shiny.js');

test('dias por espécie sobrevivem a outro shiny, ajuste, reinício e recarga', () => {
  const st = shiny.criarEstadoInicial('a', 0);
  st.alvoShiny = 'Flabébé';
  for (let em = 0; em < 10; em++) shiny.processarCaptura(st, { speciesId: 1, nome: 'Flabebe', em });
  shiny.processarCaptura(st, { nome: 'Outro', shiny: true, em: 20 });
  shiny.ajustarContador(st, 5000, 30);
  shiny.resetarSeca(st, 40);
  const salvo = shiny.normalizarEstado(JSON.parse(JSON.stringify(st)), 'a');
  const e = shiny.estimarDiasShiny(salvo, 86400000);
  assert.equal(e.qtd, 10);
  assert.equal(e.mediaDias, 100);
  assert.equal(e.dias50, 69.3);
  assert.equal(e.dias90, 230.2);
  assert.equal(shiny.estimarDiasShiny(salvo, 7 * 86400000).mediaDias, null);
  assert.equal(shiny.estimarDiasShiny(shiny.criarEstadoInicial('b')), null);
});

test('ritmo manual independe da seca e o automático exige amostra suficiente', () => {
  const st = shiny.normalizarEstado({ capturasDesdeShiny: 2000, taxaBaseShiny: 500 });
  st.alvoShiny = 'X';
  for (let em = 0; em < 3; em++) shiny.processarCaptura(st, { nome: 'X', speciesId: 'x', em });
  assert.equal(shiny.estimarDiasShiny(st, 1000).mediaDias, null);
  assert.equal(shiny.estimarDiasShiny(st, 3600000).ritmo, 72);
  st.ritmoManual = 100;
  assert.equal(shiny.estimarDiasShiny(st, 1000).mediaDias, 5);
  for (let i = 1; i <= 10; i++) shiny.processarCaptura(st, { nome: 'X', em: 86400000 * i });
  assert.equal(st.diasCaptura.length, 7);
});

const lerPokeIdle = (nome) => fs.readFileSync(path.join(__dirname, '..', 'PokeIdleMulti', nome), 'utf8');

test('seed inicial da coleção não conta Pokémon existentes, novas capturas incrementam e evoluções com mesmo id não duplicam', () => {
  const estado = shiny.criarEstadoInicial('conta1', 1000);
  const ctrl = shiny.criarEstadoControle('conta1');

  // Snapshot vazio não inicializa o seed
  const vazio = shiny.detectarCapturasPorColecao(ctrl, [], { conta: 'conta1', mapa: 'viridian', agora: 1500 });
  assert.equal(vazio.inicializado, false);
  assert.equal(vazio.novasCapturas.length, 0);

  // Primeiro snapshot não-vazio apenas semeia idsConhecidos (0 capturas contadas)
  const boxInicial = [
    { id: 101, speciesId: 'charmander', nome: 'Charmander', level: 12, shiny: false },
    { id: 102, speciesId: 'pidgey', nome: 'Pidgey', level: 8, shiny: false }
  ];
  const seed = shiny.detectarCapturasPorColecao(ctrl, boxInicial, { conta: 'conta1', mapa: 'viridian', agora: 2000 });
  assert.equal(seed.inicializado, true);
  assert.equal(seed.seed, true);
  assert.equal(seed.novasCapturas.length, 0);
  assert.equal(estado.capturasDesdeShiny, 0);
  assert.equal(estado.totalCapturados, 0);

  // Evolução mantém o mesmo id (101 -> Charmeleon): não deve contar como nova captura
  // Enquanto novo id 103 (Pikachu) e 104 (Caterpie) devem contar
  const boxDepois = [
    { id: 101, speciesId: 'charmeleon', nome: 'Charmeleon', level: 16, shiny: false },
    { id: 102, speciesId: 'pidgey', nome: 'Pidgey', level: 9, shiny: false },
    { id: 103, speciesId: 'pikachu', nome: 'Pikachu', level: 10, shiny: false },
    { id: 104, speciesId: 'caterpie', nome: 'Caterpie', level: 6, shiny: false }
  ];
  const det = shiny.detectarCapturasPorColecao(ctrl, boxDepois, { conta: 'conta1', mapa: 'viridian-forest', agora: 5000 });
  assert.equal(det.seed, false);
  assert.equal(det.novasCapturas.length, 2);
  assert.deepEqual(det.novasCapturas.map((c) => c.id), ['103', '104']);

  for (const cap of det.novasCapturas) {
    const res = shiny.processarCaptura(estado, cap);
    assert.equal(res.ehShiny, false);
  }

  assert.equal(estado.capturasDesdeShiny, 2);
  assert.equal(estado.totalCapturados, 2);
  assert.equal(estado.ultimoMapa, 'viridian-forest');
  assert.equal(estado.porEspecieAtual.Pikachu, 1);
  assert.equal(estado.porEspecieAtual.Caterpie, 1);

  // Evolução posterior do Pikachu (mesmo id 103 -> Raichu) também não duplica
  const boxEvolucao = [
    ...boxDepois.filter((p) => p.id !== 103),
    { id: 103, speciesId: 'raichu', nome: 'Raichu', level: 30, shiny: false }
  ];
  const detEvo = shiny.detectarCapturasPorColecao(ctrl, boxEvolucao, { conta: 'conta1', mapa: 'viridian-forest', agora: 8000 });
  assert.equal(detEvo.novasCapturas.length, 0);
  assert.equal(estado.capturasDesdeShiny, 2);
  assert.equal(estado.totalCapturados, 2);
});

test('capturar Shiny registra capturasAteShiny exato no histórico, atualiza estatísticas e reseta a seca para 0', () => {
  const t0 = 1_700_000_000_000;
  const estado = shiny.criarEstadoInicial('conta-shiny', t0);

  // 4 capturas comuns + 1 Shiny na 5ª captura
  for (let i = 1; i <= 4; i++) {
    const r = shiny.processarCaptura(estado, {
      id: `n-${i}`,
      speciesId: 'magikarp',
      nome: 'Magikarp',
      level: 15,
      shiny: false,
      mapa: 'cerulean-lake',
      em: t0 + i * 10_000
    });
    assert.equal(r.ehShiny, false);
  }

  const s1 = shiny.processarCaptura(estado, {
    id: 's-1',
    speciesId: 'magikarp',
    nome: 'Magikarp',
    level: 20,
    shiny: true,
    mapa: 'cerulean-lake',
    em: t0 + 120_000
  });
  assert.equal(s1.ehShiny, true);
  assert.equal(s1.registro.capturasAteShiny, 5);
  assert.equal(s1.registro.duracaoSeg, 120);
  assert.equal(s1.registro.mapa, 'cerulean-lake');
  assert.equal(estado.capturasDesdeShiny, 0);
  assert.deepEqual(estado.porEspecieAtual, {});
  assert.equal(estado.totalShinies, 1);
  assert.equal(estado.totalCapturados, 5);
  assert.equal(estado.menorSeca, 5);
  assert.equal(estado.maiorSeca, 5);

  // Segunda seca: 14 comuns + 1 Shiny na 15ª captura
  for (let i = 1; i <= 14; i++) {
    shiny.processarCaptura(estado, {
      id: `m-${i}`,
      speciesId: 'zubat',
      nome: 'Zubat',
      level: 22,
      shiny: false,
      mapa: 'mt-moon',
      em: t0 + 120_000 + i * 5_000
    });
  }
  const s2 = shiny.processarCaptura(estado, {
    id: 's-2',
    speciesId: 'clefairy',
    nome: 'Clefairy',
    level: 25,
    shiny: true,
    mapa: 'mt-moon',
    em: t0 + 220_000
  });
  assert.equal(s2.ehShiny, true);
  assert.equal(s2.registro.capturasAteShiny, 15);
  assert.equal(estado.capturasDesdeShiny, 0);
  assert.equal(estado.historicoShinies.length, 2);
  assert.equal(estado.historicoShinies[0].nome, 'Clefairy');
  assert.equal(estado.historicoShinies[1].nome, 'Magikarp');

  // Mais 2 capturas comuns na nova seca
  shiny.processarCaptura(estado, { id: 'p-1', speciesId: 'eevee', nome: 'Eevee', level: 10, shiny: false, mapa: 'celadon', em: t0 + 230_000 });
  shiny.processarCaptura(estado, { id: 'p-2', speciesId: 'eevee', nome: 'Eevee', level: 11, shiny: false, mapa: 'celadon', em: t0 + 235_000 });

  const resumo = shiny.resumirEstatisticas(estado);
  assert.equal(resumo.capturasDesdeShiny, 2);
  assert.equal(resumo.totalCapturados, 22);
  assert.equal(resumo.totalShinies, 2);
  assert.equal(resumo.mediaAteShiny, 10);
  assert.equal(resumo.menorSeca, 5);
  assert.equal(resumo.maiorSeca, 15);
  assert.equal(resumo.maiorSecaConcluida, 15);
  assert.equal(resumo.ultimoShiny.id, 's-2');
  assert.deepEqual(resumo.topEspeciesAtual, [{ nome: 'Eevee', qtd: 2 }]);
  assert.ok(resumo.taxaShinyPct > 9 && resumo.taxaShinyPct < 9.2);

  // Limite de 50 entradas no historicoShinies
  for (let i = 3; i <= 55; i++) {
    shiny.processarCaptura(estado, { id: `cap-${i}`, speciesId: 'pidgey', nome: `Shiny${i}`, level: 5, shiny: true, em: t0 + 300_000 + i * 1000 });
  }
  assert.equal(estado.historicoShinies.length, shiny.MAX_HISTORICO);
  assert.equal(estado.historicoShinies[0].nome, 'Shiny55');
});

test('deduplicação entre evento batalha e snapshot estado + supressão de compras RMT no mercado', () => {
  const estado = shiny.criarEstadoInicial('conta-rmt', 10_000);
  const ctrl = shiny.criarEstadoControle('conta-rmt');

  const base = [{ id: 1, speciesId: 'bulbasaur', nome: 'Bulbasaur', level: 10, shiny: false }];
  shiny.detectarCapturasPorColecao(ctrl, base, { conta: 'conta-rmt', mapa: 'route-1', agora: 10_000 });

  // 1) Evento direto de batalha reporta captura do id 200
  const capsBatalha = shiny.extrairCapturasDeBatalha(ctrl, {
    t: 'batalha',
    ev: [
      { k: 'captura', pokemon: { id: 200, speciesId: 'abra', nome: 'Abra', level: 18, shiny: false } },
      // Evento duplicado no mesmo pacote deve ser ignorado
      { k: 'capturado', pokemon: { id: 200, speciesId: 'abra', nome: 'Abra', level: 18, shiny: false } }
    ]
  }, { mapa: 'route-24', agora: 11_000 });
  assert.equal(capsBatalha.length, 1);
  assert.equal(capsBatalha[0].id, '200');
  shiny.processarCaptura(estado, capsBatalha[0]);

  // Snapshot estado chega logo em seguida contendo o mesmo id 200 -> NÃO pode duplicar!
  const detPosBatalha = shiny.detectarCapturasPorColecao(ctrl, [
    ...base,
    { id: 200, speciesId: 'abra', nome: 'Abra', level: 18, shiny: false }
  ], { conta: 'conta-rmt', mapa: 'route-24', agora: 11_500 });
  assert.equal(detPosBatalha.novasCapturas.length, 0);
  assert.equal(estado.capturasDesdeShiny, 1);

  // 2) Compra no mercado via RMT (sem pokemonId explícito -> abre janela de 8s para 1 Pokémon)
  shiny.registrarCompraMercado(ctrl, { k: 'marketComprado', anuncioId: 901 }, { agora: 20_000 });
  const detCompraJanela = shiny.detectarCapturasPorColecao(ctrl, [
    ...base,
    { id: 200, speciesId: 'abra', nome: 'Abra', level: 18, shiny: false },
    { id: 301, speciesId: 'dragonite', nome: 'Dragonite', level: 150, shiny: true }
  ], { conta: 'conta-rmt', mapa: 'route-24', agora: 23_000 });
  assert.equal(detCompraJanela.novasCapturas.length, 0);
  assert.equal(detCompraJanela.ignorados.length, 1);
  assert.equal(detCompraJanela.ignorados[0].motivo, 'mercado');
  assert.equal(estado.capturasDesdeShiny, 1);
  assert.equal(estado.totalShinies, 0);

  // 3) Compra no mercado com pokemonId explícito (não deve bloquear captura selvagem concorrente)
  shiny.registrarCompraMercado(ctrl, { k: 'marketComprado', pokemonId: 302 }, { agora: 30_000 });
  const detMisto = shiny.detectarCapturasPorColecao(ctrl, [
    ...base,
    { id: 200, speciesId: 'abra', nome: 'Abra', level: 18, shiny: false },
    { id: 301, speciesId: 'dragonite', nome: 'Dragonite', level: 150, shiny: true },
    { id: 303, speciesId: 'rattata', nome: 'Rattata', level: 5, shiny: false }, // selvagem
    { id: 302, speciesId: 'gengar', nome: 'Gengar', level: 120, shiny: false }, // comprado por ID
    { id: 304, speciesId: 'snorlax', nome: 'Snorlax', level: 100, shiny: false, origem: 'market' } // flag origem
  ], { conta: 'conta-rmt', mapa: 'route-24', agora: 31_000 });
  assert.deepEqual(detMisto.novasCapturas.map((c) => c.id), ['303']);
  assert.equal(detMisto.ignorados.length, 2);
  shiny.processarCaptura(estado, detMisto.novasCapturas[0]);
  assert.equal(estado.capturasDesdeShiny, 2);

  // 4) Compra de item não ativa supressão de Pokémon
  const resItem = shiny.registrarCompraMercado(ctrl, { k: 'marketComprado', tipo: 'item', itemId: 'pokeball' }, { agora: 40_000 });
  assert.equal(resItem.ignorado, false);
  const detPosItem = shiny.detectarCapturasPorColecao(ctrl, [
    ...base,
    { id: 200, speciesId: 'abra', nome: 'Abra', level: 18, shiny: false },
    { id: 301, speciesId: 'dragonite', nome: 'Dragonite', level: 150, shiny: true },
    { id: 303, speciesId: 'rattata', nome: 'Rattata', level: 5, shiny: false },
    { id: 302, speciesId: 'gengar', nome: 'Gengar', level: 120, shiny: false },
    { id: 304, speciesId: 'snorlax', nome: 'Snorlax', level: 100, shiny: false, origem: 'market' },
    { id: 305, speciesId: 'oddish', nome: 'Oddish', level: 12, shiny: false }
  ], { conta: 'conta-rmt', mapa: 'route-24', agora: 41_000 });
  assert.deepEqual(detPosItem.novasCapturas.map((c) => c.id), ['305']);

  // 5) Janela de 8s expirada volta a contar capturas selvagens normalmente
  shiny.registrarCompraMercado(ctrl, { k: 'marketComprado', anuncioId: 999 }, { agora: 50_000 });
  const detExpirado = shiny.detectarCapturasPorColecao(ctrl, [
    ...base,
    { id: 200, speciesId: 'abra', nome: 'Abra', level: 18, shiny: false },
    { id: 301, speciesId: 'dragonite', nome: 'Dragonite', level: 150, shiny: true },
    { id: 303, speciesId: 'rattata', nome: 'Rattata', level: 5, shiny: false },
    { id: 302, speciesId: 'gengar', nome: 'Gengar', level: 120, shiny: false },
    { id: 304, speciesId: 'snorlax', nome: 'Snorlax', level: 100, shiny: false, origem: 'market' },
    { id: 305, speciesId: 'oddish', nome: 'Oddish', level: 12, shiny: false },
    { id: 306, speciesId: 'psyduck', nome: 'Psyduck', level: 19, shiny: false }
  ], { conta: 'conta-rmt', mapa: 'route-24', agora: 50_000 + shiny.JANELA_SUPRESSAO_MERCADO_MS + 1 });
  assert.deepEqual(detExpirado.novasCapturas.map((c) => c.id), ['306']);
  assert.equal(ctrl.supressaoMercadoRestante, 0);
});

test('troca de conta reseta idsConhecidos sem contar box da segunda conta + ajuste manual e resetarSeca', () => {
  const ctrl = shiny.criarEstadoControle('contaA');

  // Seed da conta A
  const sA = shiny.detectarCapturasPorColecao(ctrl, [
    { id: 1, speciesId: 'pikachu', nome: 'Pikachu', level: 20, shiny: false }
  ], { conta: 'contaA', agora: 1000 });
  assert.equal(sA.seed, true);
  assert.equal(sA.novasCapturas.length, 0);

  // Troca para conta B com box já cheio (IDs diferentes): deve fazer seed limpo sem contar como capturas!
  const sB = shiny.detectarCapturasPorColecao(ctrl, [
    { id: 9001, speciesId: 'mewtwo', nome: 'Mewtwo', level: 150, shiny: true },
    { id: 9002, speciesId: 'scyther', nome: 'Scyther', level: 90, shiny: false },
    { id: 9003, speciesId: 'alakazam', nome: 'Alakazam', level: 100, shiny: false }
  ], { conta: 'contaB', agora: 2000 });
  assert.equal(ctrl.conta, 'contaB');
  assert.equal(sB.seed, true);
  assert.equal(sB.novasCapturas.length, 0);
  assert.equal(ctrl.idsConhecidos.size, 3);
  assert.equal(ctrl.idsConhecidos.has('1'), false);

  // Próximo Pokémon novo na conta B conta normalmente
  const capB = shiny.detectarCapturasPorColecao(ctrl, [
    { id: 9001, speciesId: 'mewtwo', nome: 'Mewtwo', level: 150, shiny: true },
    { id: 9002, speciesId: 'scyther', nome: 'Scyther', level: 90, shiny: false },
    { id: 9003, speciesId: 'alakazam', nome: 'Alakazam', level: 100, shiny: false },
    { id: 9004, speciesId: 'gastly', nome: 'Gastly', level: 25, shiny: false }
  ], { conta: 'contaB', mapa: 'lavender-tower', agora: 3000 });
  assert.equal(capB.seed, false);
  assert.deepEqual(capB.novasCapturas.map((c) => c.id), ['9004']);

  // Ajuste manual e resetarSeca
  const estado = shiny.criarEstadoInicial('contaB', 3000);
  shiny.processarCaptura(estado, capB.novasCapturas[0]);
  assert.equal(estado.capturasDesdeShiny, 1);

  assert.equal(shiny.ajustarContador(estado, 42), 42);
  assert.equal(estado.capturasDesdeShiny, 42);
  assert.equal(shiny.ajustarContador(estado, -7), 0);
  assert.equal(estado.capturasDesdeShiny, 0);
  assert.deepEqual(estado.porEspecieAtual, {});

  shiny.processarCaptura(estado, { id: '9005', speciesId: 'haunter', nome: 'Haunter', level: 30, shiny: false, em: 4000 });
  assert.equal(estado.capturasDesdeShiny, 1);
  assert.equal(estado.porEspecieAtual.Haunter, 1);

  shiny.resetarSeca(estado, 5000);
  assert.equal(estado.capturasDesdeShiny, 0);
  assert.deepEqual(estado.porEspecieAtual, {});
  assert.equal(estado.inicioSecaEm, 5000);

  // Persistência corrompida/parcial é sanitizada sem falhar
  const norm = shiny.normalizarEstado({
    capturasDesdeShiny: -12,
    totalCapturados: '30',
    totalShinies: 1,
    maiorSeca: 25,
    menorSeca: 25,
    porEspecieAtual: { Magikarp: 4, Invalido: -3 },
    historicoShinies: [{ nome: 'Magikarp', capturasAteShiny: 25, em: 9999 }, null]
  }, 'contaB');
  assert.equal(norm.conta, 'contaB');
  assert.equal(norm.capturasDesdeShiny, 0);
  assert.equal(norm.totalCapturados, 30);
  assert.deepEqual(norm.porEspecieAtual, { Magikarp: 4 });
  assert.equal(norm.historicoShinies.length, 1);
});

test('shiny.js segue todas as restrições ADR-005, posicionamento em bottom:86% e zero timers ociosos', () => {
  const src = lerPokeIdle('shiny.js');

  // Guardrails obrigatórios de leveza GPU/CPU
  assert.ok(!src.includes('backdrop-filter'), 'shiny.js não deve usar backdrop-filter');
  assert.ok(!/@font-face/i.test(src), 'shiny.js não deve carregar fontes externas');
  assert.ok(!/@keyframes/i.test(src), 'shiny.js não deve usar animações CSS contínuas');
  assert.ok(!/\banimation\s*:/i.test(src), 'shiny.js não deve usar propriedade animation');
  assert.ok(!/box-shadow:[^;]*(42px|44px|50px)/.test(src), 'shiny.js não deve usar box-shadow gigante (>=42px)');
  const sombras = [...src.matchAll(/box-shadow\s*:\s*[^;}"']+/g)];
  for (const m of sombras) {
    const px = [...m[0].matchAll(/(\d+)px/g)].map((x) => Number(x[1]));
    const blur = px.length >= 3 ? px[2] : (px[px.length - 1] || 0);
    assert.ok(blur < 42, `blur de box-shadow deve ser < 42px (encontrado ${blur}px)`);
  }

  assert.ok(src.includes('contain:layout style paint'), 'shiny.js deve isolar layout/paint com contain');
  assert.ok(src.includes('[hidden]{display:none!important}'), 'shiny.js deve proteger [hidden]');
  assert.ok(src.includes('content-visibility:auto'), 'shiny.js deve usar content-visibility:auto em linhas/chips');
  assert.ok(src.includes('createDocumentFragment'), 'shiny.js deve renderizar em lote com DocumentFragment');
  assert.ok(src.includes('if (sec.hidden || document.hidden || destruido) return;'), 'shiny.js deve pular pintura do painel quando oculto');
  assert.ok(src.includes("addEventListener('visibilitychange'"), 'shiny.js deve repintar ao voltar para aba visível');

  // Zero timers ociosos: único setInterval é o retry de conexão auto-cancelável + teto de 30s
  const intervalos = [...src.matchAll(/\bsetInterval\s*\(/g)];
  assert.equal(intervalos.length, 1, 'shiny.js deve ter apenas 1 setInterval (retry de conexão)');
  assert.ok(src.includes('clearInterval(timerCon)'), 'shiny.js deve limpar timerCon');
  assert.ok(src.includes('setTimeout(pararConexaoRetry, 30000)'), 'shiny.js deve encerrar retry de conexão em 30s');

  // Host não posicionado + pílula em bottom:86% + camadas z-index corretas
  assert.ok(!src.includes('host.style.cssText'), 'shiny.js não deve posicionar host com cssText');
  assert.ok(!/host\.style\.bottom/.test(src), 'shiny.js não deve posicionar host');
  assert.ok(/#abrir\{[^}]*position:fixed;[^}]*right:8px;[^}]*bottom:86%;[^}]*z-index:2147483500/.test(src), '#abrir deve ficar em bottom:86% com z-index 2147483500');
  assert.ok(/section\{[^}]*position:fixed;[^}]*right:8px;[^}]*top:5vh;[^}]*z-index:2147483645/.test(src), 'section deve ficar em top:5vh com z-index 2147483645');
  assert.ok(/section\{[^}]*max-height:88vh/.test(src), 'section deve limitar max-height:88vh');

  // Proteção de teclado e API pública
  assert.ok(src.includes("e.key === 'Escape' && !sec.hidden"), 'Escape deve respeitar !sec.hidden');
  assert.ok(src.includes("addEventListener('keyup'"), 'shiny.js deve isolar keyup');
  assert.ok(src.includes('window.deckShiny = {'), 'shiny.js deve expor window.deckShiny');

  // Elementos da estimativa de capturas até o Shiny na UI + API pública
  assert.ok(src.includes('id="est-box"'), 'UI deve conter card de estimativa (#est-box)');
  assert.ok(src.includes('id="k-faltam"'), 'UI deve conter manchete de capturas restantes (#k-faltam)');
  assert.ok(src.includes('id="k-est-origem"'), 'UI deve conter selo de origem da estimativa (#k-est-origem)');
  assert.ok(src.includes('id="est-bar"'), 'UI deve conter barra de progresso (#est-bar)');
  assert.ok(src.includes('id="est-fill"'), 'UI deve conter preenchimento estático da barra (#est-fill)');
  assert.ok(src.includes('id="k-est-det"'), 'UI deve conter linha de detalhes probabilísticos (#k-est-det)');
  assert.ok(src.includes('id="in-taxa"'), 'UI deve conter controle inline de taxa base (#in-taxa)');
  assert.ok(!/\btransition\s*:/i.test(src), 'shiny.js não deve usar transições CSS contínuas na barra/elementos');
  assert.ok(src.includes('DEFAULT_TAXA_SHINY'), 'shiny.js deve expor DEFAULT_TAXA_SHINY');
  assert.ok(src.includes('estimarCapturasAteShiny:'), 'window.deckShiny deve expor estimarCapturasAteShiny');
  assert.ok(src.includes('definirTaxaBaseShiny:'), 'window.deckShiny deve expor definirTaxaBaseShiny');
});

test('taxaBaseShiny: inicialização, normalização retrocompatível e clamping em definirTaxaBaseShiny', () => {
  assert.equal(shiny.DEFAULT_TAXA_SHINY, 1000);

  const estado = shiny.criarEstadoInicial('conta-taxa', 10_000);
  assert.equal(estado.taxaBaseShiny, 1000);

  // Retrocompatibilidade com estados salvos antigos sem taxaBaseShiny
  const legado = shiny.normalizarEstado({
    versao: 1,
    conta: 'legado',
    capturasDesdeShiny: 120,
    totalCapturados: 120,
    totalShinies: 0,
    maiorSeca: 0,
    menorSeca: null,
    porEspecieAtual: {},
    historicoShinies: []
  }, 'legado');
  assert.equal(legado.taxaBaseShiny, 1000);

  // Clamping na normalização
  assert.equal(shiny.normalizarEstado({ taxaBaseShiny: 500 }, 'c').taxaBaseShiny, 500);
  assert.equal(shiny.normalizarEstado({ taxaBaseShiny: 1 }, 'c').taxaBaseShiny, 2);
  assert.equal(shiny.normalizarEstado({ taxaBaseShiny: -50 }, 'c').taxaBaseShiny, 2);
  assert.equal(shiny.normalizarEstado({ taxaBaseShiny: 9_999_999 }, 'c').taxaBaseShiny, 1_000_000);
  assert.equal(shiny.normalizarEstado({ taxaBaseShiny: 'invalido' }, 'c').taxaBaseShiny, 1000);

  // definirTaxaBaseShiny
  assert.equal(shiny.definirTaxaBaseShiny(estado, 512), 512);
  assert.equal(estado.taxaBaseShiny, 512);
  assert.equal(shiny.definirTaxaBaseShiny(estado, 1), 2);
  assert.equal(estado.taxaBaseShiny, 2);
  assert.equal(shiny.definirTaxaBaseShiny(estado, 5_000_000), 1_000_000);
  assert.equal(estado.taxaBaseShiny, 1_000_000);
  assert.equal(shiny.definirTaxaBaseShiny(estado, Number.NaN), 1000);
  assert.equal(estado.taxaBaseShiny, 1000);
  assert.throws(() => shiny.definirTaxaBaseShiny(null, 500), TypeError);
});

test('estimarCapturasAteShiny: modos taxa_base, hibrido e historico + probabilidades P50/P90 e ETA', () => {
  const t0 = 1_700_000_000_000;
  const estado = shiny.criarEstadoInicial('conta-est', t0);

  // 1) Sem histórico (0 shinies): usa taxa_base padrão (1/1000)
  const e0 = shiny.estimarCapturasAteShiny(estado, { agora: t0 });
  assert.equal(e0.origem, 'taxa_base');
  assert.equal(e0.taxaBase, 1000);
  assert.equal(e0.alvoEsperado, 1000);
  assert.equal(e0.capturasDesdeShiny, 0);
  assert.equal(e0.faltamEstimadas, 1000);
  assert.equal(e0.acimaDaMedia, 0);
  assert.equal(e0.progressoPct, 0);
  assert.equal(e0.probAcumuladaPct, 0);
  assert.equal(e0.metaP50, 693);
  assert.equal(e0.metaP90, 2302);
  assert.equal(e0.faltamP50, 693);
  assert.equal(e0.faltamP90, 2302);
  assert.equal(e0.capturasPorHora, null);
  assert.equal(e0.etaSeg, null);

  // 2) 150 capturas em 600s (10 min): calcula progresso, probAcumuladaPct e ETA
  estado.capturasDesdeShiny = 150;
  estado.totalCapturados = 150;
  const e150 = shiny.estimarCapturasAteShiny(estado, { agora: t0 + 600_000 });
  assert.equal(e150.origem, 'taxa_base');
  assert.equal(e150.faltamEstimadas, 850);
  assert.equal(e150.acimaDaMedia, 0);
  assert.equal(e150.progressoPct, 15);
  assert.equal(e150.probAcumuladaPct, 13.9);
  assert.equal(e150.faltamP50, 543);
  assert.equal(e150.faltamP90, 2152);
  assert.equal(e150.capturasPorHora, 900);
  assert.equal(e150.etaSeg, 3400);

  // ETA fica null se < 30s ou < 3 capturas
  const eCurto = shiny.estimarCapturasAteShiny(estado, { agora: t0 + 29_000 });
  assert.equal(eCurto.etaSeg, null);
  assert.equal(eCurto.capturasPorHora, null);

  // Override via taxaBase da conta e via opcoes.taxaBase
  shiny.definirTaxaBaseShiny(estado, 500);
  const eConta = shiny.estimarCapturasAteShiny(estado, { agora: t0 + 600_000 });
  assert.equal(eConta.taxaBase, 500);
  assert.equal(eConta.alvoEsperado, 500);
  assert.equal(eConta.faltamEstimadas, 350);

  const eOverride = shiny.estimarCapturasAteShiny(estado, { agora: t0 + 600_000, taxaBase: 2000 });
  assert.equal(eOverride.taxaBase, 2000);
  assert.equal(eOverride.alvoEsperado, 2000);
  assert.equal(eOverride.faltamEstimadas, 1850);

  // 3) Modo híbrido (1 shiny -> peso 1/3; 2 shinies -> peso 1/2)
  shiny.definirTaxaBaseShiny(estado, 1000);
  estado.capturasDesdeShiny = 100;
  estado.totalShinies = 1;
  estado.historicoShinies = [{ nome: 'Pikachu', capturasAteShiny: 400, duracaoSeg: 100, em: t0 }];
  const eHib1 = shiny.estimarCapturasAteShiny(estado, { agora: t0 + 10_000 });
  assert.equal(eHib1.origem, 'hibrido');
  assert.equal(eHib1.alvoEsperado, 800); // 400*(1/3) + 1000*(2/3) = 800
  assert.equal(eHib1.faltamEstimadas, 700);

  estado.totalShinies = 2;
  estado.historicoShinies = [
    { nome: 'Eevee', capturasAteShiny: 400, duracaoSeg: 100, em: t0 },
    { nome: 'Pikachu', capturasAteShiny: 400, duracaoSeg: 100, em: t0 - 1000 }
  ];
  const eHib2 = shiny.estimarCapturasAteShiny(estado, { agora: t0 + 10_000 });
  assert.equal(eHib2.origem, 'hibrido');
  assert.equal(eHib2.alvoEsperado, 700); // 400*0.5 + 1000*0.5 = 700
  assert.equal(eHib2.faltamEstimadas, 600);

  // Forçar modo 'historico' com < 3 shinies
  const eForcaHist = shiny.estimarCapturasAteShiny(estado, { modo: 'historico', agora: t0 + 10_000 });
  assert.equal(eForcaHist.origem, 'historico');
  assert.equal(eForcaHist.alvoEsperado, 400);
  assert.equal(eForcaHist.faltamEstimadas, 300);

  // 4) >= 3 shinies no modo 'auto' usa 100% histórico
  estado.totalShinies = 3;
  estado.historicoShinies.push({ nome: 'Abra', capturasAteShiny: 1000, duracaoSeg: 100, em: t0 - 2000 });
  // Média: (400 + 400 + 1000) / 3 = 600
  const eHist = shiny.estimarCapturasAteShiny(estado, { agora: t0 + 10_000 });
  assert.equal(eHist.origem, 'historico');
  assert.equal(eHist.alvoEsperado, 600);
  assert.equal(eHist.faltamEstimadas, 500);

  // Forçar modo 'taxa' mesmo com >= 3 shinies
  const eForcaTaxa = shiny.estimarCapturasAteShiny(estado, { modo: 'taxa', agora: t0 + 10_000 });
  assert.equal(eForcaTaxa.origem, 'taxa_base');
  assert.equal(eForcaTaxa.alvoEsperado, 1000);
  assert.equal(eForcaTaxa.faltamEstimadas, 900);

  // 5) Seca acima da média esperada (acimaDaMedia > 0, faltamEstimadas = 0, progressoPct = 100, etaSeg = 0)
  estado.capturasDesdeShiny = 720;
  const eAcima = shiny.estimarCapturasAteShiny(estado, { agora: t0 + 120_000 });
  assert.equal(eAcima.origem, 'historico');
  assert.equal(eAcima.faltamEstimadas, 0);
  assert.equal(eAcima.acimaDaMedia, 120);
  assert.equal(eAcima.progressoPct, 100);
  assert.equal(eAcima.etaSeg, 0);
  assert.ok(eAcima.capturasPorHora > 0);

  // 6) Caso extremo p = 1 (média histórica = 1) não gera NaN/Infinity
  const estExtremo = shiny.criarEstadoInicial('extremo', t0);
  estExtremo.totalShinies = 3;
  estExtremo.historicoShinies = [
    { nome: 'A', capturasAteShiny: 1, duracaoSeg: 1, em: t0 },
    { nome: 'B', capturasAteShiny: 1, duracaoSeg: 1, em: t0 },
    { nome: 'C', capturasAteShiny: 1, duracaoSeg: 1, em: t0 }
  ];
  const eUm = shiny.estimarCapturasAteShiny(estExtremo, { agora: t0 });
  assert.equal(eUm.alvoEsperado, 1);
  assert.equal(eUm.metaP50, 1);
  assert.equal(eUm.metaP90, 1);
  assert.equal(eUm.faltamEstimadas, 1);

  // 7) resumirEstatisticas embute estimativa e taxaBaseShiny sem quebrar campos existentes
  const resumo = shiny.resumirEstatisticas(estado, { agora: t0 + 120_000 });
  assert.equal(resumo.taxaBaseShiny, 1000);
  assert.equal(resumo.estimativa.origem, 'historico');
  assert.equal(resumo.estimativa.acimaDaMedia, 120);
  assert.equal(resumo.mediaAteShiny, 600);
});

test('concatenação limpa ao2.js + historico.js + pvp.js + fps.js + shiny.js compila sem erro de sintaxe', () => {
  const combinado = [
    lerPokeIdle('ao2.js'),
    lerPokeIdle('historico.js'),
    lerPokeIdle('pvp.js'),
    lerPokeIdle('fps.js'),
    lerPokeIdle('shiny.js')
  ].join('\r\n;');

  assert.doesNotThrow(() => {
    new vm.Script(combinado, { filename: 'comparador-hunt-demo3-shiny.js' });
  });
});
