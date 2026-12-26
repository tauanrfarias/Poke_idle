'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const core = require('../extensions/rmt-auto/src/core.js');

const CORE_SRC = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/core.js'), 'utf8');
const HOOK_SRC = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/hook.js'), 'utf8');
const ENGINE_SRC = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/engine.js'), 'utf8');

function criarFakeTimers() {
  let nextId = 1;
  const timeouts = new Map();
  const intervals = new Map();

  return {
    timeouts,
    intervals,
    setTimeout(fn, ms = 0) {
      const id = nextId++;
      timeouts.set(id, { id, fn, ms });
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
    dispararProximoTimeout() {
      const first = timeouts.values().next().value;
      if (!first) return false;
      timeouts.delete(first.id);
      first.fn();
      return true;
    },
  };
}

function criarContextoHook() {
  const timers = criarFakeTimers();

  class FakeWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    static CUSTOM_FLAG = 'ok';

    constructor(url, protocols) {
      this.url = url;
      this.protocols = protocols;
      this.readyState = FakeWebSocket.OPEN;
      this.sent = [];
      this._listeners = new Map();
    }

    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }

    dispatch(type, ev = {}) {
      for (const fn of this._listeners.get(type) ?? []) fn(ev);
    }

    send(data) {
      this.sent.push(data);
    }
  }

  const sandbox = {
    location: { hostname: 'pokeidle.io', host: 'pokeidle.io', href: 'https://pokeidle.io/' },
    URL,
    WebSocket: FakeWebSocket,
    console,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    setInterval: timers.setInterval,
    clearInterval: timers.clearInterval,
  };
  sandbox.window = sandbox;
  sandbox.top = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(HOOK_SRC, ctx, { filename: 'hook.js' });

  return { sandbox, ctx, timers, FakeWebSocket, hook: sandbox.__pokeidleRmtAuto.hook };
}

function criarContextoEngine({ storageInicial = {}, agoraServidor = 100000, euInicial = { id: 1, nick: 'Tester', gold: 500000, orbs: 100 } } = {}) {
  const timers = criarFakeTimers();
  const store = new Map(Object.entries(storageInicial));
  const ouvintes = new Map();
  const enviadas = [];
  let tempoServidor = agoraServidor;
  let conectado = true;
  let gates = [];
  const eu = { ...euInicial };

  const hookMock = {
    on(tipo, fn) {
      if (!ouvintes.has(tipo)) ouvintes.set(tipo, new Set());
      ouvintes.get(tipo).add(fn);
      return () => ouvintes.get(tipo)?.delete(fn);
    },
    emit(tipo, dado) {
      for (const fn of ouvintes.get(tipo) ?? []) fn(dado);
    },
    enviar(msg) {
      enviadas.push(msg);
      return true;
    },
    conectado: () => conectado,
    agoraServidor: () => tempoServidor,
    setAgoraServidor: (v) => { tempoServidor = v; },
    eu: () => ({ ...eu }),
    catalogo: () => [],
    resumoItens: () => null,
    gates: () => [...gates],
    limparGate: (g) => { gates = gates.filter((x) => x !== g); },
  };

  const sandbox = {
    location: { hostname: 'pokeidle.io', host: 'pokeidle.io', href: 'https://pokeidle.io/' },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    console,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    setInterval: timers.setInterval,
    clearInterval: timers.clearInterval,
    __pokeidleRmtAuto: {
      core,
      hook: hookMock,
    },
  };
  sandbox.window = sandbox;
  sandbox.top = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(ENGINE_SRC, ctx, { filename: 'engine.js' });

  return {
    sandbox,
    timers,
    store,
    hookMock,
    enviadas,
    engine: sandbox.__pokeidleRmtAuto.engine,
  };
}

test('normalizarConfig impõe intervalo mínimo de 5000ms e inicia pausado por segurança', () => {
  const cfg = core.normalizarConfig({ intervaloMs: 1200, goldFloor: '50000', orbFloor: -10 });
  assert.equal(cfg.ativo, false);
  assert.equal(cfg.intervaloMs, 5000);
  assert.equal(cfg.goldFloor, 50000);
  assert.equal(cfg.orbFloor, 0);
  assert.deepEqual(cfg.regras, []);
});

test('regra de Pokémon até 20.000 ouro casa corretamente e respeita moeda e preço máximo', () => {
  const regra = core.normalizarRegra({
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    maxCompras: 3,
  });

  const barato = {
    id: 101,
    tipo: 'pokemon',
    moeda: 'gold',
    preco: 18500,
    qtd: 1,
    vendedorId: 99,
    ficha: { nome: 'Pikachu', speciesId: 'pikachu', level: 42, potencia: 2 },
  };
  const caro = { ...barato, id: 102, preco: 20001 };
  const emGemas = { ...barato, id: 103, moeda: 'orb', preco: 10 };
  const meuProprio = { ...barato, id: 104, vendedorId: 7 };

  const ctx = { meuId: 7, gold: 100000, orbs: 50, goldFloor: 10000, orbFloor: 0, agoraServidor: 1000 };

  assert.equal(core.anuncioCasaRegra(barato, regra, ctx), true);
  assert.equal(core.anuncioCasaRegra(caro, regra, ctx), false);
  assert.equal(core.anuncioCasaRegra(emGemas, regra, ctx), false);
  assert.equal(core.anuncioCasaRegra(meuProprio, regra, ctx), false);

  const compra = core.calcularCompra(barato, regra, ctx);
  assert.equal(compra.ok, true);
  assert.equal(compra.emRetencao, false);
  assert.equal(compra.qtd, 1);
  assert.equal(compra.custo, 18500);
  assert.deepEqual(compra.msg, {
    t: 'market.comprar',
    id: 101,
    qtd: 1,
    preco: 18500,
    moeda: 'gold',
    sorteioUi: 1,
  });
});

test('filtros avançados de Pokémon (espécie com acento/case, shiny, nível, potência, P5, TM AoE)', () => {
  const regra = core.normalizarRegra({
    tipo: 'pokemon',
    moeda: 'orb',
    precoMax: 150,
    busca: 'chari',
    nivelMin: 100,
    potenciaMin: 4,
    soShiny: true,
    soTmAoe: true,
    semOutland: true,
    maxCompras: 1,
  });

  const ok = {
    id: 201,
    tipo: 'pokemon',
    moeda: 'orb',
    preco: 120,
    qtd: 1,
    vendedorId: 50,
    ficha: { nome: 'Charizard', level: 150, potencia: 5, shiny: true, tmAoe: true, outland: false },
  };
  const naoShiny = { ...ok, id: 202, ficha: { ...ok.ficha, shiny: false } };
  const outland = { ...ok, id: 203, ficha: { ...ok.ficha, outland: true } };
  const nivelBaixo = { ...ok, id: 204, ficha: { ...ok.ficha, level: 90 } };

  const ctx = { meuId: 1, gold: 0, orbs: 500, goldFloor: 0, orbFloor: 100, agoraServidor: 5000 };

  assert.equal(core.anuncioCasaRegra(ok, regra, ctx), true);
  assert.equal(core.anuncioCasaRegra(naoShiny, regra, ctx), false);
  assert.equal(core.anuncioCasaRegra(outland, regra, ctx), false);
  assert.equal(core.anuncioCasaRegra(nivelBaixo, regra, ctx), false);
});

test('trava de saldo mínimo (goldFloor / orbFloor) impede gasto abaixo do piso', () => {
  const regra = core.normalizarRegra({
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    maxCompras: 5,
  });
  const anuncio = {
    id: 301,
    tipo: 'pokemon',
    moeda: 'gold',
    preco: 15000,
    qtd: 1,
    vendedorId: 2,
    ficha: { nome: 'Eevee', level: 30 },
  };

  // Saldo 105.000 com piso 100.000 -> só 5.000 disponível -> bloqueia compra de 15.000
  const bloqueado = core.calcularCompra(anuncio, regra, {
    meuId: 1,
    gold: 105000,
    orbs: 0,
    goldFloor: 100000,
    orbFloor: 0,
    agoraServidor: 1000,
  });
  assert.equal(bloqueado.ok, false);
  assert.equal(bloqueado.motivo, 'saldo_insuficiente');
  assert.equal(bloqueado.disponivel, 5000);

  // Saldo 115.000 com piso 100.000 -> 15.000 disponível -> libera exatamente
  const liberado = core.calcularCompra(anuncio, regra, {
    meuId: 1,
    gold: 115000,
    orbs: 0,
    goldFloor: 100000,
    orbFloor: 0,
    agoraServidor: 1000,
  });
  assert.equal(liberado.ok, true);
  assert.equal(liberado.custo, 15000);
});

test('anúncio em retenção de 2 min agenda compra com buffer após compravelEm', () => {
  const regra = core.normalizarRegra({ tipo: 'pokemon', moeda: 'gold', precoMax: 20000, maxCompras: 2 });
  const anuncio = {
    id: 401,
    tipo: 'pokemon',
    moeda: 'gold',
    preco: 10000,
    qtd: 1,
    vendedorId: 8,
    compravelEm: 100000 + 45000,
    ficha: { nome: 'Gengar', level: 80 },
  };
  const res = core.calcularCompra(anuncio, regra, {
    meuId: 1,
    gold: 50000,
    orbs: 0,
    goldFloor: 0,
    orbFloor: 0,
    agoraServidor: 100000,
  });
  assert.equal(res.ok, true);
  assert.equal(res.emRetencao, true);
  assert.equal(res.esperarMs, 45000 + core.RETENCAO_BUFFER_MS);
});

test('compra de Itens respeita estoque, saldo disponível, limite da regra e qtdMaxPorCompra', () => {
  const catalogo = [
    { id: 12, nome: 'Fire Stone', categoria: 'stone' },
    { id: 13, nome: 'Water Stone', categoria: 'stone' },
  ];
  const regra = core.normalizarRegra({
    tipo: 'item',
    moeda: 'gold',
    itemId: 12,
    itemNome: 'Fire Stone',
    precoMax: 5000,
    maxCompras: 4,
    comprados: 1,
    qtdMaxPorCompra: 5,
  });

  const anuncio = {
    id: 501,
    tipo: 'item',
    itemId: 12,
    moeda: 'gold',
    preco: 4000,
    qtd: 10,
    vendedorId: 44,
    ficha: { nome: 'Fire Stone' },
  };

  // Restam 3 na regra (max 4 - 1 comprado), mas saldo livre = 9000 -> só cabem 2 unidades (8000)
  const resSaldo = core.calcularCompra(anuncio, regra, {
    meuId: 1,
    gold: 19000,
    goldFloor: 10000,
    orbs: 0,
    orbFloor: 0,
    catalogo,
    agoraServidor: 1000,
  });
  assert.equal(resSaldo.ok, true);
  assert.equal(resSaldo.qtd, 2);
  assert.equal(resSaldo.custo, 8000);

  // Com saldo sobrando -> limitado pelo restante da regra (3 unidades)
  const resRegra = core.calcularCompra(anuncio, regra, {
    meuId: 1,
    gold: 100000,
    goldFloor: 10000,
    orbs: 0,
    orbFloor: 0,
    catalogo,
    agoraServidor: 1000,
  });
  assert.equal(resRegra.ok, true);
  assert.equal(resRegra.qtd, 3);
  assert.equal(resRegra.custo, 12000);
});

test('resolverItensDaRegra filtra catálogo pelo resumo de preços mínimos', () => {
  const catalogo = [
    { id: 12, nome: 'Fire Stone' },
    { id: 13, nome: 'Water Stone' },
    { id: 14, nome: 'Thunder Stone' },
  ];
  const resumo = {
    12: { anuncios: 3, minGold: 4500, minOrb: 2 },
    13: { anuncios: 2, minGold: 9000, minOrb: 5 },
    14: { anuncios: 0, minGold: null, minOrb: null },
  };
  const regraNome = core.normalizarRegra({
    tipo: 'item',
    moeda: 'gold',
    itemNome: 'stone',
    precoMax: 5000,
    maxCompras: 2,
  });
  assert.deepEqual(core.resolverItensDaRegra(regraNome, catalogo, resumo), [12]);
});

test('escolherCandidatos prioriza mais baratos e não ultrapassa saldo nem limite no mesmo lote', () => {
  const regra = core.normalizarRegra({
    id: 'r1',
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    maxCompras: 2,
  });
  const linhas = [
    { id: 1, tipo: 'pokemon', moeda: 'gold', preco: 19000, qtd: 1, vendedorId: 2, ficha: { nome: 'A' } },
    { id: 2, tipo: 'pokemon', moeda: 'gold', preco: 10000, qtd: 1, vendedorId: 3, ficha: { nome: 'B' } },
    { id: 3, tipo: 'pokemon', moeda: 'gold', preco: 12000, qtd: 1, vendedorId: 4, ficha: { nome: 'C' } },
    { id: 4, tipo: 'pokemon', moeda: 'gold', preco: 8000, qtd: 1, vendedorId: 5, compravelEm: 999999, ficha: { nome: 'D' } },
  ];

  // Saldo livre = 25.000 (35.000 - 10.000 floor), limite = 2 compras:
  // #4 (8.000) está em retenção -> vai para retidos
  // #2 (10.000) e #3 (12.000) somam 22.000 <= 25.000 e batem limite 2 -> prontos
  // #1 (19.000) fica de fora porque o limite virtual de 2 já foi atingido
  const { prontos, retidos } = core.escolherCandidatos(linhas, [regra], {
    meuId: 1,
    gold: 35000,
    goldFloor: 10000,
    orbs: 0,
    orbFloor: 0,
    agoraServidor: 1000,
  });

  assert.deepEqual(retidos.map((x) => x.anuncioId), [4]);
  assert.deepEqual(prontos.map((x) => x.anuncioId), [2, 3]);
});

test('construirPedidoListarPokemon gera payload compatível com market.listar do pokeidle.io', () => {
  const regra = core.normalizarRegra({
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    busca: 'Ditto',
    nivelMin: 50,
    soShiny: true,
  });
  const msg = core.construirPedidoListarPokemon(regra);
  assert.equal(msg.t, 'market.listar');
  assert.equal(msg.tipo, 'pokemon');
  assert.equal(msg.moeda, 'gold');
  assert.equal(msg.ordem, 'baratos');
  assert.equal(msg.precoMax, '20000');
  assert.equal(msg.nivelMin, '50');
  assert.equal(msg.busca, 'Ditto');
  assert.equal(msg.soShiny, true);
  assert.equal(msg.pagina, 0);
});

test('hook WebSocket Proxy preserva instanceof, constantes estáticas, subclasse e intercepta frames sem duplicar', () => {
  const { sandbox, ctx, FakeWebSocket, hook } = criarContextoHook();

  assert.equal(sandbox.WebSocket.CONNECTING, 0);
  assert.equal(sandbox.WebSocket.OPEN, 1);
  assert.equal(sandbox.WebSocket.CLOSING, 2);
  assert.equal(sandbox.WebSocket.CLOSED, 3);
  assert.equal(sandbox.WebSocket.CUSTOM_FLAG, 'ok');
  assert.equal(sandbox.WebSocket.__pokeIdleRmtWsHooked, true);

  // Subclassing via `class SubWS extends WebSocket`
  const SubWS = vm.runInContext(`
    class SubWS extends WebSocket {
      constructor(url, protocols) {
        super(url, protocols);
        this.subMarcador = 'sub-ok';
      }
      pingSub() { return this.subMarcador; }
    }
    SubWS;
  `, ctx);

  assert.equal(SubWS.OPEN, 1);
  assert.equal(SubWS.CLOSED, 3);
  assert.equal(SubWS.CUSTOM_FLAG, 'ok');

  const eventosMarket = [];
  hook.on('market', (m) => eventosMarket.push(m));

  const sub = new SubWS('wss://pokeidle.io/ws', ['v1']);
  assert.equal(sub instanceof SubWS, true);
  assert.equal(sub instanceof sandbox.WebSocket, true);
  assert.equal(sub instanceof FakeWebSocket, true);
  assert.equal(sub.pingSub(), 'sub-ok');
  assert.equal(hook.conectado(), true);

  assert.equal(hook.dadosShiny(), null);
  sub.dispatch('message', { data: JSON.stringify({ t: 'welcome', chanceShiny: 0.000025, shinyLooks: { 25: 123 },
    estado: { id: 7, nick: 'Ash', gold: 12345, orbs: 9, loja: { boosts: { shiny: 123456 } } } }) });
  assert.deepEqual({ ...hook.dadosShiny() }, { conta: '7', chance: 0.000025, iscaAte: 123456 });
  assert.equal(hook.temFormaShiny('7', 25), true);
  assert.equal(hook.temFormaShiny('7', 26), false);
  assert.equal(hook.temFormaShiny('7', 2001), null);
  assert.equal(hook.temFormaShiny('8', 25), null);
  sub.dispatch('message', { data: JSON.stringify({ t: 'estado', estado: { loja: {
    boosts: { shiny: 123456 }, boostsPausados: { shiny: 800 }
  } } }) });
  assert.equal(hook.dadosShiny().iscaAte, 0);
  assert.deepEqual({ ...hook.eu() }, { id: 7, nick: 'Ash', gold: 12345, orbs: 9 });

  sub.dispatch('message', { data: JSON.stringify({ t: 'market', aba: 'vitrine', linhas: [{ id: 1 }] }) });
  assert.equal(eventosMarket.length, 1);
  assert.equal(eventosMarket[0].aba, 'vitrine');

  // URL externa não substitui o socket principal nem intercepta frames
  const externo = new sandbox.WebSocket('wss://outro.exemplo/ws');
  assert.equal(externo instanceof sandbox.WebSocket, true);
  assert.equal(externo instanceof FakeWebSocket, true);
  externo.dispatch('message', { data: JSON.stringify({ t: 'market', aba: 'vitrine', linhas: [{ id: 2 }] }) });
  assert.equal(eventosMarket.length, 1);

  // Idempotência: mesmo reinjetando com flag do namespace limpa, não envelopa duas vezes
  const wsAntes = sandbox.WebSocket;
  sandbox.__pokeidleRmtAuto.hookInstalado = false;
  vm.runInContext(HOOK_SRC, ctx, { filename: 'hook.js' });
  assert.equal(sandbox.WebSocket, wsAntes);
});

test('agendarRetencao revalida emRetencao antes de enviarCompra e só compra após liberar', () => {
  const { engine, hookMock, timers, enviadas } = criarContextoEngine({ agoraServidor: 100000 });

  engine.adicionarRegra({
    id: 'r-ret',
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    maxCompras: 1,
  });
  engine.setAtivo(true);
  enviadas.length = 0;

  // Anúncio retido até 105000 (agoraServidor = 100000)
  hookMock.emit('market', {
    aba: 'vitrine',
    linhas: [{
      id: 401,
      tipo: 'pokemon',
      moeda: 'gold',
      preco: 10000,
      qtd: 1,
      vendedorId: 99,
      compravelEm: 105000,
      ficha: { nome: 'Gengar', level: 80 },
    }],
  });

  assert.equal(enviadas.length, 0);
  assert.equal(timers.timeouts.size, 1);
  assert.equal(engine.estado().filaRetencao.length, 1);

  // Timer dispara antes da hora (clock drift): servidor ainda em 104500 (< 105000)
  hookMock.setAgoraServidor(104500);
  assert.equal(timers.dispararProximoTimeout(), true);

  // NÃO pode comprar ainda; precisa reagendar
  assert.equal(enviadas.length, 0);
  assert.equal(timers.timeouts.size, 1);
  assert.equal(engine.estado().filaRetencao.length, 1);

  // Agora servidor passou de compravelEm (105200) -> dispara timer reagendado e compra
  hookMock.setAgoraServidor(105200);
  assert.equal(timers.dispararProximoTimeout(), true);

  assert.equal(enviadas.length, 1);
  assert.equal(enviadas[0].t, 'market.comprar');
  assert.equal(enviadas[0].id, 401);
  assert.equal(timers.timeouts.size, 0);
  assert.equal(engine.estado().filaRetencao.length, 0);

  // Pausar enquanto há retenção pendente limpa timeout e evita compra
  engine.adicionarRegra({
    id: 'r-ret-2',
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    maxCompras: 1,
  });
  hookMock.emit('market', {
    aba: 'vitrine',
    linhas: [{
      id: 402,
      tipo: 'pokemon',
      moeda: 'gold',
      preco: 9000,
      qtd: 1,
      vendedorId: 99,
      compravelEm: 200000,
      ficha: { nome: 'Haunter', level: 50 },
    }],
  });
  assert.equal(timers.timeouts.size, 1);
  engine.setAtivo(false);
  assert.equal(timers.timeouts.size, 0);
  assert.equal(engine.estado().filaRetencao.length, 0);
});

test('pendentes reconcilia anuncioId entre string e number sem confundir compras simultâneas', () => {
  const { engine, hookMock, enviadas } = criarContextoEngine({ agoraServidor: 100000 });

  engine.adicionarRegra({ id: 'r-a', tipo: 'pokemon', moeda: 'gold', precoMax: 20000, busca: 'Pikachu', maxCompras: 2 });
  engine.adicionarRegra({ id: 'r-b', tipo: 'pokemon', moeda: 'gold', precoMax: 20000, busca: 'Eevee', maxCompras: 2 });
  engine.setAtivo(true);
  enviadas.length = 0;

  // Caso 1: anúncio com id numérico (101 e 202), confirmação chega com id string ("202")
  hookMock.emit('market', {
    aba: 'vitrine',
    linhas: [
      { id: 101, tipo: 'pokemon', moeda: 'gold', preco: 10000, qtd: 1, vendedorId: 2, ficha: { nome: 'Pikachu' } },
      { id: 202, tipo: 'pokemon', moeda: 'gold', preco: 11000, qtd: 1, vendedorId: 3, ficha: { nome: 'Eevee' } },
    ],
  });
  assert.equal(enviadas.length, 2);

  hookMock.emit('evento', { k: 'marketComprado', id: '202', descricao: 'Eevee' });
  let regras = engine.estado().config.regras;
  assert.equal(regras.find((r) => r.id === 'r-a').comprados, 0);
  assert.equal(regras.find((r) => r.id === 'r-b').comprados, 1);

  // Caso 2: anúncio com id string ("303" e "404"), confirmação chega com id numérico (404)
  hookMock.emit('market', {
    aba: 'vitrine',
    linhas: [
      { id: '303', tipo: 'pokemon', moeda: 'gold', preco: 10000, qtd: 1, vendedorId: 4, ficha: { nome: 'Pikachu' } },
      { id: '404', tipo: 'pokemon', moeda: 'gold', preco: 11000, qtd: 1, vendedorId: 5, ficha: { nome: 'Eevee' } },
    ],
  });

  hookMock.emit('evento', { k: 'marketComprado', id: 404, descricao: 'Eevee' });
  regras = engine.estado().config.regras;
  assert.equal(regras.find((r) => r.id === 'r-a').comprados, 0);
  assert.equal(regras.find((r) => r.id === 'r-b').comprados, 2);

  // Caso 3: mktSorteio perdido com tipo oposto (numérico 303 para chave string "303") limpa pendente
  hookMock.emit('evento', { k: 'mktSorteio', id: 303, fase: 'perdeu' });
  hookMock.emit('evento', { k: 'marketComprado', id: '101', descricao: 'Pikachu' });
  regras = engine.estado().config.regras;
  assert.equal(regras.find((r) => r.id === 'r-a').comprados, 1);
});

test('timerLoop não inicia quando ativo=false e liga/desliga corretamente no toggle e troca de conta', () => {
  const { engine, hookMock, timers } = criarContextoEngine({
    storageInicial: {
      'pokeidle_rmt_auto_v1:42': JSON.stringify({ ativo: false, intervaloMs: 6500, regras: [] }),
      'pokeidle_rmt_auto_v1:99': JSON.stringify({ ativo: true, intervaloMs: 6500, regras: [] }),
    },
  });

  // Padrão inicia pausado -> zero intervalos ativos
  assert.equal(engine.estado().config.ativo, false);
  assert.equal(timers.intervals.size, 0);

  // Ligar cria exatamente 1 timerLoop (1000ms); chamar de novo não duplica
  engine.setAtivo(true);
  assert.equal(timers.intervals.size, 1);
  const [intervalo] = [...timers.intervals.values()];
  assert.equal(intervalo.ms, 1000);

  engine.setAtivo(true);
  assert.equal(timers.intervals.size, 1);

  // Pausar limpa timerLoop completamente
  engine.setAtivo(false);
  assert.equal(timers.intervals.size, 0);

  // Troca de conta (welcome) para conta ativa liga timerLoop automaticamente
  hookMock.emit('welcome', { eu: { id: 99, nick: 'ContaAtiva', gold: 1000, orbs: 0 } });
  assert.equal(engine.estado().config.ativo, true);
  assert.equal(timers.intervals.size, 1);

  // Troca de conta (welcome) para conta pausada para timerLoop automaticamente
  hookMock.emit('welcome', { eu: { id: 42, nick: 'ContaPausada', gold: 1000, orbs: 0 } });
  assert.equal(engine.estado().config.ativo, false);
  assert.equal(timers.intervals.size, 0);
});

function criarContextoIntegrado({ tempoInicial = 100000, carregarEngine = true, modoUltra = false, extraSandbox = {} } = {}) {
  let agora = tempoInicial;
  let nextId = 1;
  const timeouts = new Map();
  const intervals = new Map();
  const store = new Map();
  if (modoUltra) store.set('cfg-ultra', '1');

  class FakeDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [agora]));
    }
    static now() {
      return agora;
    }
  }

  class FakeWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;

    constructor(url, protocols) {
      this.url = url;
      this.protocols = protocols;
      this.readyState = FakeWebSocket.OPEN;
      this.sent = [];
      this._listeners = new Map();
    }

    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }

    dispatch(type, ev = {}) {
      for (const fn of this._listeners.get(type) ?? []) fn(ev);
    }

    send(data) {
      this.sent.push({ em: agora, data, parsed: JSON.parse(data) });
    }
  }

  const ultraClasses = new Set(modoUltra ? ['modo-ultra'] : []);
  const sandbox = {
    location: { hostname: 'pokeidle.io', host: 'pokeidle.io', href: 'https://pokeidle.io/' },
    document: {
      documentElement: {
        classList: {
          contains: (c) => ultraClasses.has(c),
          add: (c) => ultraClasses.add(c),
          remove: (c) => ultraClasses.delete(c),
        },
      },
    },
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
    ...extraSandbox,
  };
  sandbox.window = sandbox;
  sandbox.top = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(CORE_SRC, ctx, { filename: 'core.js' });
  vm.runInContext(HOOK_SRC, ctx, { filename: 'hook.js' });
  if (carregarEngine) {
    vm.runInContext(ENGINE_SRC, ctx, { filename: 'engine.js' });
  }

  // Limpa o polling de 30s do conectarHuntControl para isolar timers dos testes
  const timersBoot = [...timeouts.keys()];
  for (const id of timersBoot) timeouts.delete(id);
  const intervalsBoot = [...intervals.keys()];
  for (const id of intervalsBoot) intervals.delete(id);

  async function flushMicrotasks(n = 5) {
    for (let i = 0; i < n; i++) await Promise.resolve();
  }

  async function avancarTempo(ms) {
    agora += ms;
    await flushMicrotasks();
    const vencidos = [...timeouts.values()]
      .filter((t) => t.dispararEm <= agora)
      .sort((a, b) => a.dispararEm - b.dispararEm);
    for (const t of vencidos) {
      if (!timeouts.has(t.id)) continue;
      timeouts.delete(t.id);
      t.fn();
      await flushMicrotasks();
    }
  }

  function dispararIntervals() {
    for (const i of [...intervals.values()]) i.fn();
  }

  return {
    sandbox,
    ctx,
    ns: sandbox.__pokeidleRmtAuto,
    FakeWebSocket,
    timeouts,
    intervals,
    agora: () => agora,
    setAgora: (v) => { agora = v; },
    avancarTempo,
    dispararIntervals,
    flushMicrotasks,
  };
}

test('construirPedidoConsultaMercado gera payload estritamente somente-leitura com todos os filtros', () => {
  const padrao = core.construirPedidoConsultaMercado();
  assert.equal(padrao.t, 'market.listar');
  assert.equal(padrao.tipo, 'pokemon');
  assert.equal(padrao.moeda, 'gold');
  assert.equal(padrao.ordem, 'baratos');
  assert.equal(padrao.pagina, 0);
  assert.equal(padrao.precoMax, '');
  assert.equal(padrao.nivelMin, '');
  assert.equal(padrao.potenciaMin, '');
  assert.equal(padrao.bstMax, '');
  assert.deepEqual(padrao.elementos, []);
  assert.equal(padrao.soShiny, false);
  assert.equal(padrao.soLendario, false);

  const completo = core.construirPedidoConsultaMercado({
    moeda: 'orb',
    precoMax: 250,
    busca: '  Scizor  ',
    nivelMin: 120,
    potenciaMin: 4,
    bstMax: 500,
    elementos: ['BUG', 'STEEL', ''],
    soShiny: true,
    soLendario: true,
    ordem: 'nivel',
    pagina: 2,
  });
  assert.equal(completo.t, 'market.listar');
  assert.equal(completo.moeda, 'orb');
  assert.equal(completo.precoMax, '250');
  assert.equal(completo.busca, 'Scizor');
  assert.equal(completo.nivelMin, '120');
  assert.equal(completo.potenciaMin, '4');
  assert.equal(completo.bstMax, '500');
  assert.deepEqual(completo.elementos, ['BUG', 'STEEL']);
  assert.equal(completo.soShiny, true);
  assert.equal(completo.soLendario, true);
  assert.equal(completo.ordem, 'nivel');
  assert.equal(completo.pagina, 2);

  // Valores inválidos/negativos não geram strings quebradas
  const invalido = core.construirPedidoConsultaMercado({
    precoMax: -100,
    nivelMin: 0,
    potenciaMin: 'abc',
    bstMax: -5,
    pagina: -3,
  });
  assert.equal(invalido.t, 'market.listar');
  assert.equal(invalido.precoMax, '');
  assert.equal(invalido.nivelMin, '');
  assert.equal(invalido.potenciaMin, '');
  assert.equal(invalido.bstMax, '');
  assert.equal(invalido.pagina, 0);
});

test('obterSaldo retorna saldo ao vivo com gold, orb, orbs, userId, nick e conectado', () => {
  const { sandbox, ns } = criarContextoIntegrado();

  assert.deepEqual({ ...ns.obterSaldo() }, {
    gold: 0,
    orb: 0,
    orbs: 0,
    userId: null,
    nick: null,
    conectado: false,
  });

  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      estado: { id: 77, nick: 'Red', gold: 250000, orbs: 45 },
    }),
  });

  assert.deepEqual({ ...ns.obterSaldo() }, {
    gold: 250000,
    orb: 45,
    orbs: 45,
    userId: 77,
    nick: 'Red',
    conectado: true,
  });

  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'estado',
      estado: { gold: 310000, orbs: 60 },
    }),
  });

  assert.deepEqual({ ...ns.obterSaldo() }, {
    gold: 310000,
    orb: 60,
    orbs: 60,
    userId: 77,
    nick: 'Red',
    conectado: true,
  });

  ws.readyState = sandbox.WebSocket.CLOSED;
  ws.dispatch('close', {});
  assert.equal(ns.obterSaldo().conectado, false);
});

test('buscarMercado envia somente market.listar, resolve em t:"market" aba:"vitrine", popula cacheVitrine e nunca envia market.comprar', async () => {
  const { sandbox, ns, flushMicrotasks } = criarContextoIntegrado();
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  const prom = ns.buscarMercado({
    moeda: 'orb',
    precoMax: 100,
    bstMax: 500,
    elementos: ['WATER'],
    nivelMin: 100,
    pagina: 1,
    timeoutMs: 8000,
  });

  await flushMicrotasks();
  assert.equal(ws.sent.length, 1);
  assert.equal(ws.sent[0].parsed.t, 'market.listar');
  assert.equal(ws.sent[0].parsed.moeda, 'orb');
  assert.equal(ws.sent[0].parsed.precoMax, '100');
  assert.equal(ws.sent[0].parsed.bstMax, '500');
  assert.deepEqual(ws.sent[0].parsed.elementos, ['WATER']);
  assert.equal(ws.sent[0].parsed.nivelMin, '100');
  assert.equal(ws.sent[0].parsed.pagina, 1);

  // Ignora respostas de outras abas
  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'itens', resumo: { 1: { anuncios: 2 } } }),
  });
  await flushMicrotasks();
  assert.equal(ns.hook.consultaMercadoEmAndamento(), true);

  // Resposta da vitrine resolve a Promise e popula cacheVitrine
  const linhas = [
    { id: 901, tipo: 'pokemon', moeda: 'orb', preco: 80, ficha: { nome: 'Politoed', bst: 500, level: 150 } },
  ];
  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'vitrine', moeda: 'orb', total: 14, pagina: 1, linhas }),
  });

  const res = await prom;
  assert.equal(res.ok, true);
  assert.equal(res.origem, 'ws');
  assert.equal(res.moeda, 'orb');
  assert.equal(res.total, 14);
  assert.equal(res.pagina, 1);
  assert.equal(res.linhas.length, 1);
  assert.equal(res.linhas[0].id, 901);
  assert.equal(typeof res.recebidoEm, 'number');

  const cacheOrb = ns.cacheVitrine('orb');
  assert.ok(cacheOrb);
  assert.equal(cacheOrb.moeda, 'orb');
  assert.equal(cacheOrb.total, 14);
  assert.equal(cacheOrb.linhas.length, 1);
  assert.equal(ns.cacheVitrine('gold'), null);

  // Garante estritamente somente-leitura (nenhum market.comprar)
  assert.equal(ws.sent.some((m) => m.parsed.t === 'market.comprar'), false);
});

test('buscarMercado retorna fallback desconectado imediatamente quando WebSocket não está aberto', async () => {
  const { ns } = criarContextoIntegrado();
  const res = await ns.buscarMercado({ moeda: 'gold' });
  assert.equal(res.ok, false);
  assert.deepEqual([...res.linhas], []);
  assert.equal(res.moeda, 'gold');
  assert.equal(res.origem, 'desconectado');
  assert.equal(res.erro, 'WebSocket do jogo ainda não conectado.');
});

test('buscarMercado limpa listener e timer corretamente ao atingir timeoutMs', async () => {
  const { sandbox, ns, timeouts, avancarTempo, flushMicrotasks } = criarContextoIntegrado();
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  const prom = ns.buscarMercado({ moeda: 'gold', timeoutMs: 2500 });
  await flushMicrotasks();
  assert.equal(ws.sent.length, 1);
  assert.equal(timeouts.size, 1);
  assert.equal(ns.hook.consultaMercadoEmAndamento(), true);

  await avancarTempo(2500);
  const res = await prom;
  assert.equal(res.ok, false);
  assert.deepEqual([...res.linhas], []);
  assert.equal(res.moeda, 'gold');
  assert.equal(res.origem, 'timeout');
  assert.equal(timeouts.size, 0);
  assert.equal(ns.hook.consultaMercadoEmAndamento(), false);

  // Frame tardio após timeout não quebra nada
  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'vitrine', linhas: [{ id: 1 }] }),
  });
  assert.equal(ns.cacheVitrine('gold').linhas.length, 1);
});

test('buscarMercado respeita cooldown de 5000ms (aguardarCooldown false/true) e serializa chamadas concorrentes', async () => {
  const { sandbox, ns, avancarTempo, flushMicrotasks } = criarContextoIntegrado({ tempoInicial: 100000 });
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  // 1ª consulta em t=100000
  const p1 = ns.buscarMercado({ moeda: 'gold' });
  await flushMicrotasks();
  assert.equal(ws.sent.length, 1);
  assert.equal(ws.sent[0].em, 100000);
  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'vitrine', moeda: 'gold', linhas: [{ id: 1 }] }),
  });
  const r1 = await p1;
  assert.equal(r1.ok, true);

  // Avança 2s (t=102000): restam 3000ms de cooldown
  await avancarTempo(2000);
  const rCooldown = await ns.buscarMercado({ moeda: 'orb', aguardarCooldown: false });
  assert.equal(rCooldown.ok, false);
  assert.equal(rCooldown.origem, 'cooldown');
  assert.equal(rCooldown.moeda, 'orb');
  assert.equal(rCooldown.esperarMs, 3000);
  assert.equal(ws.sent.length, 1);

  // Duas consultas simultâneas com aguardarCooldown=true são serializadas sem atropelar respostas
  const p2 = ns.buscarMercado({ moeda: 'gold', busca: 'Scizor' });
  const p3 = ns.buscarMercado({ moeda: 'orb', busca: 'Politoed' });
  await flushMicrotasks();
  // Nenhuma enviada ainda (aguardando 3000ms de cooldown)
  assert.equal(ws.sent.length, 1);

  // Avança 3000ms (t=105000): p2 envia, p3 continua na fila
  await avancarTempo(3000);
  assert.equal(ws.sent.length, 2);
  assert.equal(ws.sent[1].em, 105000);
  assert.equal(ws.sent[1].parsed.busca, 'Scizor');

  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'vitrine', moeda: 'gold', linhas: [{ id: 2 }] }),
  });
  const r2 = await p2;
  assert.equal(r2.ok, true);
  assert.equal(r2.linhas[0].id, 2);

  // p3 aguarda mais 5000ms (até t=110000) antes de enviar
  await avancarTempo(4999);
  assert.equal(ws.sent.length, 2);
  await avancarTempo(1);
  assert.equal(ws.sent.length, 3);
  assert.equal(ws.sent[2].em, 110000);
  assert.equal(ws.sent[2].parsed.busca, 'Politoed');

  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'vitrine', moeda: 'orb', linhas: [{ id: 3 }] }),
  });
  const r3 = await p3;
  assert.equal(r3.ok, true);
  assert.equal(r3.linhas[0].id, 3);

  // Intervalo entre envios consecutivos sempre >= 5000ms e zero market.comprar
  assert.ok(ws.sent[1].em - ws.sent[0].em >= 5000);
  assert.ok(ws.sent[2].em - ws.sent[1].em >= 5000);
  assert.equal(ws.sent.some((m) => m.parsed.t === 'market.comprar'), false);
});

test('buscarMercado compartilha cooldown de 5000ms com engine.js nos dois sentidos', async () => {
  const { sandbox, ns, avancarTempo, dispararIntervals, flushMicrotasks } = criarContextoIntegrado({ tempoInicial: 100000 });
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  ns.engine.adicionarRegra({
    id: 'r-shared',
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    maxCompras: 1,
  });

  // 1) buscarMercado envia em t=100000
  const p1 = ns.buscarMercado({ moeda: 'gold' });
  await flushMicrotasks();
  assert.equal(ws.sent.length, 1);
  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'vitrine', moeda: 'gold', linhas: [] }),
  });
  await p1;

  // 2) Em t=102000, engine é ativado — NÃO pode enviar pois faltam 3000ms do cooldown compartilhado
  await avancarTempo(2000);
  ns.engine.setAtivo(true);
  assert.equal(ws.sent.length, 1);

  await avancarTempo(2000); // t=104000 (ainda faltam 1000ms)
  dispararIntervals();
  assert.equal(ws.sent.length, 1);

  // 3) Em t=105000, cooldown expirou -> engine pode enviar
  await avancarTempo(1000);
  dispararIntervals();
  assert.equal(ws.sent.length, 2);
  assert.equal(ws.sent[1].em, 105000);
  assert.equal(ws.sent[1].parsed.t, 'market.listar');

  // 4) Em t=107000, buscarMercado vê cooldown registrado pelo engine (restam 3000ms)
  await avancarTempo(2000);
  const bloqueado = await ns.buscarMercado({ moeda: 'gold', aguardarCooldown: false });
  assert.equal(bloqueado.ok, false);
  assert.equal(bloqueado.origem, 'cooldown');
  assert.equal(bloqueado.esperarMs, 3000);

  // 5) Enquanto buscarMercado está em andamento (t=112000), engine não envia consulta concorrente
  await avancarTempo(5000); // t=112000 (> 7s desde último envio do engine)
  const pInFlight = ns.buscarMercado({ moeda: 'orb' });
  await flushMicrotasks();
  assert.equal(ws.sent.length, 3);
  assert.equal(ws.sent[2].parsed.moeda, 'orb');

  dispararIntervals();
  assert.equal(ws.sent.length, 3);

  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'vitrine', moeda: 'orb', linhas: [] }),
  });
  const rInFlight = await pInFlight;
  assert.equal(rInFlight.ok, true);
  assert.equal(ws.sent.some((m) => m.parsed.t === 'market.comprar'), false);
});

test('Modo Ultra Economia: RMT varre e compra via heartbeat de frames WS mesmo com setInterval congelado', async () => {
  const { sandbox, ns, setAgora } = criarContextoIntegrado({ tempoInicial: 100000, modoUltra: true });
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      estado: { id: 10, nick: 'UltraTester', gold: 200000, orbs: 20, servidorAgora: 100000 },
    }),
  });

  ns.engine.adicionarRegra({
    id: 'r-ultra',
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    maxCompras: 1,
  });

  // Liga o RMT (dispara 1ª varredura imediata em t=100000)
  ns.engine.setAtivo(true);
  assert.equal(ns.engine.estado().modoUltra, true);
  assert.equal(ws.sent.length, 1);
  assert.equal(ws.sent[0].parsed.t, 'market.listar');

  // Testa throttle de 500ms no evento 'tick' do hook
  let ticks = 0;
  const off = ns.hook.on('tick', () => { ticks++; });
  setAgora(100600);
  ws.dispatch('message', { data: JSON.stringify({ t: 'campo', x: 1 }) });
  setAgora(100800); // apenas +200ms (< 500ms) -> deve ignorar
  ws.dispatch('message', { data: JSON.stringify({ t: 'campo', x: 2 }) });
  setAgora(101100); // +500ms desde último tick -> deve emitir
  ws.dispatch('message', { data: JSON.stringify({ t: 'ping' }) });
  off();
  assert.equal(ticks, 2);

  // Avança 7s (t=107000) SEM chamar dispararIntervals() (simula setInterval totalmente congelado!)
  setAgora(107000);
  ws.dispatch('message', { data: JSON.stringify({ t: 'batalha', ev: [] }) });

  // O heartbeat WS deve ter assumido (modoTick='ws') e disparado o 2º market.listar!
  assert.equal(ns.engine.estado().modoTick, 'ws');
  assert.equal(ws.sent.length, 2);
  assert.equal(ws.sent[1].parsed.t, 'market.listar');

  // Resposta da vitrine com Pokémon elegível -> compra real dispara normalmente
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'market',
      aba: 'vitrine',
      moeda: 'gold',
      linhas: [{
        id: 801,
        tipo: 'pokemon',
        moeda: 'gold',
        preco: 15000,
        qtd: 1,
        vendedorId: 999,
        ficha: { nome: 'Snorlax', level: 80 },
      }],
    }),
  });

  assert.equal(ws.sent.length, 3);
  assert.equal(ws.sent[2].parsed.t, 'market.comprar');
  assert.equal(ws.sent[2].parsed.id, 801);
});

test('Modo Ultra Economia: filaRetencao dispara via heartbeat WS quando setTimeout congela, sem compra duplicada', () => {
  const { sandbox, ns, timeouts, setAgora } = criarContextoIntegrado({ tempoInicial: 100000, modoUltra: true });
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      estado: { id: 10, nick: 'UltraTester', gold: 200000, orbs: 20, servidorAgora: 100000 },
    }),
  });

  ns.engine.adicionarRegra({
    id: 'r-ultra-ret',
    tipo: 'pokemon',
    moeda: 'gold',
    precoMax: 20000,
    maxCompras: 2,
  });
  ns.engine.setAtivo(true);
  ws.sent.length = 0;

  // Recebe anúncio em retenção até compravelEm = 105000
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'market',
      aba: 'vitrine',
      moeda: 'gold',
      linhas: [{
        id: 850,
        tipo: 'pokemon',
        moeda: 'gold',
        preco: 12000,
        qtd: 1,
        vendedorId: 777,
        compravelEm: 105000,
        ficha: { nome: 'Dragonite', level: 100 },
      }],
    }),
  });

  assert.equal(ws.sent.length, 0);
  assert.equal(timeouts.size, 1);
  assert.equal(ns.engine.estado().filaRetencao.length, 1);

  // Guarda referência da callback original do setTimeout para testar disparo tardio depois
  const callbackTardia = [...timeouts.values()][0].fn;

  // Antes de compravelEm (t=104500): frame WS chega, NÃO pode comprar ainda
  setAgora(104500);
  ws.dispatch('message', { data: JSON.stringify({ t: 'batalha', ev: [] }) });
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.comprar').length, 0);
  assert.equal(ns.engine.estado().filaRetencao.length, 1);

  // Passou de compravelEm (t=105000) com setTimeout congelado: frame WS dispara compra imediata!
  setAgora(105000);
  ws.dispatch('message', { data: JSON.stringify({ t: 'batalha', ev: [] }) });

  const compras = ws.sent.filter((m) => m.parsed.t === 'market.comprar');
  assert.equal(compras.length, 1);
  assert.equal(compras[0].parsed.id, 850);
  assert.equal(ns.engine.estado().filaRetencao.length, 0);
  assert.equal(timeouts.size, 0); // clearTimeout limpou o timer atrasado

  // Mesmo que um setTimeout atrasado dispare tardiamente, NUNCA compra duas vezes
  callbackTardia();
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.comprar').length, 1);
});

test('Captura de timers nativos resiste a override tardio, worker reserva encerra em pararLoop e zero ociosidade com ativo=false', () => {
  const workers = [];
  const revoked = [];
  class FakeWorker {
    constructor(url) {
      this.url = url;
      this.terminated = false;
      this.onmessage = null;
      this.onerror = null;
      workers.push(this);
    }
    terminate() {
      this.terminated = true;
    }
  }
  class FakeBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.opts = opts;
    }
  }
  const FakeURL = Object.assign(function (u, b) { return new URL(u, b); }, {
    createObjectURL: () => 'blob:rmt-worker-1',
    revokeObjectURL: (u) => revoked.push(u),
  });

  const { sandbox, ctx, ns, intervals, timeouts, setAgora } = criarContextoIntegrado({
    tempoInicial: 100000,
    carregarEngine: false,
    modoUltra: true,
    extraSandbox: { Worker: FakeWorker, Blob: FakeBlob, URL: FakeURL },
  });

  // Simula script tardio da página/Deck sobrescrevendo setInterval/setTimeout após document_start
  sandbox.setInterval = () => { throw new Error('setInterval sobrescrito!'); };
  sandbox.setTimeout = () => { throw new Error('setTimeout sobrescrito!'); };

  // Carrega engine.js DEPOIS do override — deve usar os timers nativos capturados por hook.js
  vm.runInContext(ENGINE_SRC, ctx, { filename: 'engine.js' });

  // Com ativo=false: zero intervalos, zero timeouts, zero workers
  assert.equal(ns.engine.estado().config.ativo, false);
  assert.equal(intervals.size, 0);
  assert.equal(timeouts.size, 0);
  assert.equal(workers.length, 0);

  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      estado: { id: 11, nick: 'NativeTimer', gold: 100000, orbs: 10, servidorAgora: 100000 },
    }),
  });
  ns.engine.adicionarRegra({ id: 'r-nat', tipo: 'pokemon', moeda: 'gold', precoMax: 15000, maxCompras: 1 });

  // Ligar não lança erro apesar do override de window.setInterval!
  ns.engine.setAtivo(true);
  assert.equal(intervals.size, 1);
  assert.equal(workers.length, 0); // Worker só nasce se timer travar (>3500ms)

  // Simula travamento do timer (>3500ms) -> frame WS ativa worker reserva
  setAgora(107000);
  ws.dispatch('message', { data: JSON.stringify({ t: 'ping' }) });
  assert.equal(workers.length, 1);
  assert.equal(workers[0].terminated, false);

  // Worker dispara tick -> modoTick='worker' e varredura continua mesmo sem WS
  setAgora(114000);
  workers[0].onmessage({ data: 1 });
  assert.equal(ns.engine.estado().modoTick, 'worker');
  assert.ok(ws.sent.filter((m) => m.parsed.t === 'market.listar').length >= 3);

  // Pausar limpa timer, encerra worker e revoga URL (zero ociosidade!)
  ns.engine.setAtivo(false);
  assert.equal(intervals.size, 0);
  assert.equal(workers[0].terminated, true);
  assert.deepEqual(revoked, ['blob:rmt-worker-1']);
  assert.equal(ns.engine.estado().modoTick, 'parado');
});

test('ui.js protege #deck-rmt-auto contra CSS do Modo Ultra Economia e exibe indicador #ultra-badge', () => {
  const uiSrc = fs.readFileSync(path.join(__dirname, '../extensions/rmt-auto/src/ui.js'), 'utf8');
  assert.ok(uiSrc.includes('document.documentElement.append(host)'), 'host deve ficar em documentElement (fora de body > :not(#ultra))');
  assert.ok(uiSrc.includes('display:block!important;visibility:visible!important'), ':host deve proteger visibilidade no Modo Ultra');
  assert.ok(uiSrc.includes('id="ultra-badge"'), 'ui.js deve incluir badge compacto #ultra-badge');
  assert.ok(uiSrc.includes('st.modoUltra'), 'ui.js deve refletir st.modoUltra quando aberto');
  assert.ok(uiSrc.includes('id="tab-comprar"') && uiSrc.includes('id="tab-listar"'), 'ui.js deve ter abas Comprar e Listar');
  assert.ok(uiSrc.includes('id="toggle-master"') && uiSrc.includes('id="toggle-venda"'), 'ui.js deve ter toggles independentes de compra e listagem');
  assert.ok(uiSrc.includes('id="v-nivel-exato"') && uiSrc.includes('id="venda-preview"'), 'ui.js deve oferecer atalho de nível exato e prévia ao vivo');
  assert.ok(uiSrc.includes('id="v-nota-min"') && uiSrc.includes('Nota≥3,5'), 'ui.js deve expor filtro de nota mínima e regra oficial de Nota≥3,5');
  assert.ok(uiSrc.includes('.log-sell'), 'ui.js deve diferenciar logs de listagem (.log-sell)');
});

// ======================== AUTO-LISTAGEM (VENDA AUTOMÁTICA) ========================

test('normalizarConfig preserva retrocompatibilidade e inicializa Auto-Listagem desligada com proteções ligadas', () => {
  const legado = core.normalizarConfig({
    ativo: true,
    intervaloMs: 7000,
    goldFloor: 50000,
    orbFloor: 10,
    regras: [{ tipo: 'pokemon', moeda: 'gold', precoMax: 15000, maxCompras: 2 }],
  });
  assert.equal(legado.ativo, true);
  assert.equal(legado.intervaloMs, 7000);
  assert.equal(legado.goldFloor, 50000);
  assert.equal(legado.orbFloor, 10);
  assert.equal(legado.regras.length, 1);
  // Campos novos de auto-listagem com padrões seguros
  assert.equal(legado.vendaAtiva, false);
  assert.equal(legado.intervaloVendaMs, core.DEFAULT_INTERVALO_VENDA_MS);
  assert.equal(legado.protegerTime, true);
  assert.equal(legado.protegerPvp, true);
  assert.equal(legado.protegerFavoritos, true);
  assert.equal(legado.protegerShiny, true);
  assert.equal(legado.protegerLendario, true);
  assert.deepEqual(legado.regrasVenda, []);

  // Impõe intervalo mínimo seguro de venda
  const curto = core.normalizarConfig({ intervaloVendaMs: 300, vendaAtiva: true });
  assert.equal(curto.vendaAtiva, true);
  assert.equal(curto.intervaloVendaMs, core.MIN_INTERVALO_VENDA_MS);
});

test('normalizarRegraVenda e resumoRegraVenda suportam nível exato, faixa, potência, dias e manterCopias', () => {
  const exato = core.normalizarRegraVenda({
    moeda: 'gold',
    preco: 50000,
    nivelMin: 100,
    nivelMax: 100,
    dias: 0,
    manterCopias: 2,
  });
  assert.equal(exato.ativa, true);
  assert.equal(exato.moeda, 'gold');
  assert.equal(exato.preco, 50000);
  assert.equal(exato.dias, 1);
  assert.equal(exato.dm, true);
  assert.equal(exato.nivelMin, 100);
  assert.equal(exato.nivelMax, 100);
  assert.equal(exato.manterCopias, 2);
  assert.ok(core.resumoRegraVenda(exato).includes('Nv 100'));
  assert.ok(core.resumoRegraVenda(exato).includes('manter 2'));
  assert.ok(core.resumoRegraVenda(exato).includes('(1d)'));

  const faixa = core.normalizarRegraVenda({
    busca: 'Gengar',
    moeda: 'orb',
    preco: 25,
    nivelMin: 80,
    nivelMax: 120,
    potenciaMin: 3,
    potenciaMax: 4,
    dias: 99,
    soShiny: true,
  });
  assert.equal(faixa.dias, 30); // clamped a MAX_DIAS_ANUNCIO
  const txt = core.resumoRegraVenda(faixa);
  assert.ok(txt.includes('Gengar'));
  assert.ok(txt.includes('Nv 80–120'));
  assert.ok(txt.includes('P3–4'));
  assert.ok(txt.includes('Só Shiny'));
  assert.ok(txt.includes('25 gemas (30d)'));
});

test('filtros de Auto-Listagem: todos de nível 100, faixa, espécie, potência, Mega, Outland, Shiny/Lendário e manterCopias', () => {
  const regraNv100 = core.normalizarRegraVenda({
    id: 'v-100',
    moeda: 'gold',
    preco: 50000,
    nivelMin: 100,
    nivelMax: 100,
  });

  const pk99 = { id: 1, speciesId: 25, nome: 'Pikachu', level: 99, potencia: 2, nota: 4.2 };
  const pk100 = { id: 2, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 2, nota: 4.2 };
  const pk101 = { id: 3, speciesId: 25, nome: 'Pikachu', level: 101, potencia: 2, nota: 4.2 };
  const pk100Shiny = { id: 4, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 2, shiny: true, nota: 2.0 };
  const pk100Lend = { id: 5, speciesId: 150, nome: 'Mewtwo', level: 100, potencia: 3, nota: 2.0 };
  const pk100Outland = { id: 6, speciesId: 2010, nome: 'Outland Gengar', level: 100, potencia: 3, nota: 4.5 };
  const pk100Mega = { id: 7, speciesId: 3006, nome: 'Mega Charizard Y', level: 100, potencia: 4, nota: 5.0, tmAoe: true, tmElemental: true };

  const ctxPadrao = { protegerShiny: true, protegerLendario: true };
  assert.equal(core.pokemonCasaRegraVenda(pk99, regraNv100, ctxPadrao), false);
  assert.equal(core.pokemonCasaRegraVenda(pk100, regraNv100, ctxPadrao), true);
  assert.equal(core.pokemonCasaRegraVenda(pk101, regraNv100, ctxPadrao), false);
  // Proteções globais seguram Shiny e Lendário em regras genéricas
  assert.equal(core.pokemonCasaRegraVenda(pk100Shiny, regraNv100, ctxPadrao), false);
  assert.equal(core.pokemonCasaRegraVenda(pk100Lend, regraNv100, ctxPadrao), false);

  // Regra explícita soShiny: só em Gemas (orb) e libera mesmo com protegerShiny=true
  const regraShinyOuro = core.normalizarRegraVenda({ moeda: 'gold', preco: 50000, nivelMin: 100, nivelMax: 100, soShiny: true });
  const regraShinyOrb = core.normalizarRegraVenda({ moeda: 'orb', preco: 50, nivelMin: 100, nivelMax: 100, soShiny: true });
  assert.equal(core.pokemonCasaRegraVenda(pk100Shiny, regraShinyOuro, ctxPadrao), false);
  assert.equal(core.pokemonCasaRegraVenda(pk100Shiny, regraShinyOrb, ctxPadrao), true);
  assert.equal(core.pokemonCasaRegraVenda(pk100, regraShinyOrb, ctxPadrao), false);

  // Regra explícita soLendario libera lendário mesmo com protegerLendario=true
  const regraLend = core.normalizarRegraVenda({ moeda: 'gold', preco: 90000, soLendario: true });
  assert.equal(core.pokemonCasaRegraVenda(pk100Lend, regraLend, ctxPadrao), true);
  assert.equal(core.pokemonCasaRegraVenda(pk100, regraLend, ctxPadrao), false);

  // Filtros semOutland, soMega, soTmAoe, soTmElemental
  const regraMega = core.normalizarRegraVenda({
    moeda: 'gold',
    preco: 200000,
    soMega: true,
    soTmAoe: true,
    soTmElemental: true,
    semOutland: true,
  });
  assert.equal(core.pokemonCasaRegraVenda(pk100Mega, regraMega, ctxPadrao), true);
  assert.equal(core.pokemonCasaRegraVenda(pk100Outland, regraMega, ctxPadrao), false);

  // manterCopias preserva as cópias mais fortes e lista as mais fracas primeiro
  const box = [
    { id: 10, speciesId: 94, nome: 'Gengar', level: 100, potencia: 5, iv: 180, quality: 1.5 },
    { id: 11, speciesId: 94, nome: 'Gengar', level: 100, potencia: 2, iv: 150, quality: 1.4, nota: 3.6 },
    { id: 12, speciesId: 94, nome: 'Gengar', level: 100, potencia: 3, iv: 165, quality: 1.4, nota: 4.1 },
  ];
  const regraManter1 = core.normalizarRegraVenda({
    id: 'v-keep',
    busca: 'gengar',
    moeda: 'gold',
    preco: 40000,
    nivelMin: 100,
    nivelMax: 100,
    manterCopias: 1,
  });
  const { candidatos } = core.escolherPokemonsParaListar(box, [regraManter1], ctxPadrao);
  assert.deepEqual(candidatos.map((c) => c.pokemonId), [11, 12]); // preservou o #10 (P5 IV 180)!
});

test('proteções obrigatórias bloqueiam ativo, starter, XP Share, skin, time, casas, PvP, favoritos, anunciados e deduplicados', () => {
  const regra = core.normalizarRegraVenda({ id: 'v-all', moeda: 'gold', preco: 30000, nivelMin: 100, nivelMax: 100 });
  const base = { id: 500, speciesId: 6, nome: 'Charizard', level: 100, potencia: 3, nota: 4.0 };
  const ctx = {
    activeId: 501,
    casaPostosIds: new Set(['506']),
    pvpIds: new Set(['507']),
    favoritosIds: new Set(['508']),
    vitrineIds: new Set(['509']),
    anunciadosIds: new Set(['510']),
    ignorarPokemonIds: new Set(['511']),
    protegerTime: true,
    protegerPvp: true,
    protegerFavoritos: true,
    protegerShiny: true,
    protegerLendario: true,
  };

  assert.equal(core.pokemonCasaRegraVenda(base, regra, ctx), true);
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 501 }, ctx), 'ativo');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 502, starter: true }, ctx), 'starter');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 503, heldItemId: 70050 }, ctx), 'xpshare');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 504, skin: 'charizard_ender' }, ctx), 'skin');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 505, slot: 2 }, ctx), 'time');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 506 }, ctx), 'time');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 507 }, ctx), 'pvp');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 508 }, ctx), 'favorito');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 509 }, ctx), 'favorito');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 510 }, ctx), 'anunciado');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 511 }, ctx), 'ignorado');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 512, favorito: true }, ctx), 'favorito');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 513, coroa: true }, ctx), 'favorito');
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 514, pvp: true }, ctx), 'pvp');
  // Pokémon na Coleção (colecaoIds) NÃO é bloqueado por protegerFavoritos
  assert.equal(core.motivoBloqueioPokemonVenda({ ...base, id: 515 }, { ...ctx, colecaoIds: new Set(['515']) }), null);

  // Taxa diária respeita goldFloor e limite simultâneo
  const box = [
    { ...base, id: 601 },
    { ...base, id: 602 },
    { ...base, id: 603 },
  ];
  const resTaxa = core.escolherPokemonsParaListar(box, [regra], {
    ...ctx,
    gold: 250000,
    goldFloor: 100000,
    taxaDiaria: 100000, // livre = 150k -> cabe só 1 anúncio de 1d (100k)
  });
  assert.deepEqual(resTaxa.candidatos.map((c) => c.pokemonId), [601]);
  assert.equal(resTaxa.bloqueados[0].motivo, 'saldo_taxa');

  const resLim = core.escolherPokemonsParaListar(box, [regra], {
    ...ctx,
    maxAnunciosPokemon: 5,
    anunciosAtivos: 4, // só 1 vaga livre
  });
  assert.deepEqual(resLim.candidatos.map((c) => c.pokemonId), [601]);
  assert.equal(resLim.bloqueados[0].motivo, 'limite_anuncios');
});

test('construirPedidoAnunciarPokemon gera payload exato compatível com market.criar do pokeidle.io', () => {
  const pk = { id: 98765, speciesId: 6, nome: 'Charizard', level: 100 };
  const regra = core.normalizarRegraVenda({
    moeda: 'gold',
    preco: 75000,
    dias: 3,
    dm: true,
  });
  const msg = core.construirPedidoAnunciarPokemon(pk, regra, { diasMin: 1, diasMax: 30 });
  assert.deepEqual(msg, {
    t: 'market.criar',
    tipo: 'pokemon',
    pokemonId: 98765,
    casaId: null,
    bicicletaId: null,
    qtd: 1,
    preco: 75000,
    moeda: 'gold',
    dias: 3,
    dm: true,
  });
});

test('hook.js acompanha delta de pokemons (welcome/pkMud/pkParcial/pkFora), PvP, travados e meusAnuncios sem quebrar buscarMercado', async () => {
  const { sandbox, ns, flushMicrotasks } = criarContextoIntegrado({ tempoInicial: 100000 });
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      mercado: { taxaDiaria: 100000, diasMin: 1, diasMax: 30, maxAnunciosPokemon: 10, pokemonMin: { level: 50, nota: 3.5 } },
      estado: {
        cheio: true,
        id: 7,
        nick: 'Ash',
        gold: 500000,
        orbs: 30,
        activeId: 10,
        pokemons: [
          { id: 10, speciesId: 25, nome: 'Pikachu', level: 100, slot: 0 },
          { id: 11, speciesId: 94, nome: 'Gengar', level: 99, potencia: 3 },
          { id: 12, speciesId: 130, nome: 'Gyarados', level: 100, potencia: 2 },
        ],
        automation: { pokemonTravado: [12] },
        vitrine: [],
        casa: { lista: [{ id: 1, postos: [13] }] },
      },
    }),
  });

  assert.equal(ns.hook.activeId(), 10);
  assert.equal(ns.hook.pokemons().length, 3);
  assert.equal(ns.hook.mercadoConfig().taxaDiaria, 100000);
  assert.equal(ns.hook.mercadoConfig().maxAnunciosPokemon, 10);
  // automation.pokemonTravado representa a Coleção do jogador (NÃO bloqueia venda!)
  assert.equal(ns.hook.protecoesConta().colecaoIds.has('12'), true);
  assert.equal(ns.hook.protecoesConta().favoritosIds.has('12'), false);
  assert.equal(ns.hook.protecoesConta().casaPostosIds.has('13'), true);

  // Delta pkParcial sobe Gengar para Nv 100, pkMud adiciona Snorlax, pkFora remove #12
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'estado',
      estado: {
        pkParcial: [{ id: 11, level: 100 }],
        pkMud: [{ id: 14, speciesId: 143, nome: 'Snorlax', level: 100, potencia: 2 }],
        pkFora: [12],
      },
    }),
  });
  const pks = ns.hook.pokemons();
  assert.equal(pks.length, 3);
  assert.equal(pks.find((p) => p.id === 11).level, 100);
  assert.ok(pks.find((p) => p.id === 14));
  assert.equal(pks.find((p) => p.id === 12), undefined);

  // Frame pvp popula pvpIds
  ws.dispatch('message', {
    data: JSON.stringify({ t: 'pvp', time: [14], formacoes: [{ time: [11] }] }),
  });
  assert.equal(ns.hook.protecoesConta().pvpIds.has('14'), true);
  assert.equal(ns.hook.protecoesConta().pvpIds.has('11'), true);

  // Frame market aba=meus popula meusAnuncios
  ws.dispatch('message', {
    data: JSON.stringify({ t: 'market', aba: 'meus', linhas: [{ id: 900, tipo: 'pokemon', pokemonId: 88, estado: 'aberto' }] }),
  });
  assert.equal(ns.hook.meusAnuncios().length, 1);
  assert.equal(ns.hook.protecoesConta().anunciadosIds.has('88'), true);

  // buscarMercado continua estritamente read-only e market.criar não bloqueia cooldown de market.listar
  assert.equal(ns.hook.enviar({ t: 'market.criar', tipo: 'pokemon', pokemonId: 999, casaId: null, bicicletaId: null, qtd: 1, preco: 50000, moeda: 'gold', dias: 1, dm: true }), true);
  assert.equal(ns.hook.cooldownMercadoRestanteMs(), 0);
  const prom = ns.buscarMercado({ moeda: 'gold', aguardarCooldown: false });
  await flushMicrotasks();
  const ultimo = ws.sent[ws.sent.length - 1].parsed;
  assert.equal(ultimo.t, 'market.listar');
  ws.dispatch('message', { data: JSON.stringify({ t: 'market', aba: 'vitrine', moeda: 'gold', linhas: [] }) });
  const res = await prom;
  assert.equal(res.ok, true);
});

test('Auto-Compra e Auto-Listagem funcionam SIMULTANEAMENTE (inclusive em Modo Ultra Economia ⚡ ULTRA) sem interferência de cooldown', () => {
  const { sandbox, ns, intervals, setAgora } = criarContextoIntegrado({ tempoInicial: 100000, modoUltra: true });
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      mercado: { taxaDiaria: 100000, diasMin: 1, diasMax: 30, maxAnunciosPokemon: 10, pokemonMin: { level: 50, nota: 3.5 } },
      estado: {
        cheio: true,
        id: 50,
        nick: 'DualMode',
        gold: 1000000,
        orbs: 100,
        activeId: 1,
        servidorAgora: 100000,
        pokemons: [
          { id: 1, speciesId: 6, nome: 'Charizard', level: 100, potencia: 4, nota: 5.0, slot: 0 }, // ativo + time (protegido!)
          { id: 2, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 2, nota: 3.8 },           // elegível (nota >= 3.5)!
          { id: 3, speciesId: 94, nome: 'Gengar', level: 100, potencia: 3, nota: 4.4 },            // elegível (nota >= 3.5)!
          { id: 4, speciesId: 133, nome: 'Eevee', level: 80, potencia: 2, nota: 4.0 },             // nível != 100
          { id: 5, speciesId: 19, nome: 'Rattata', level: 100, potencia: 1, iv: 60, quality: 1.0 }, // nota < 3.5 (bloqueado!)
        ],
      },
    }),
  });

  // Prévia ao vivo antes de salvar a regra "todos de nível 100"
  const preview = ns.engine.previewRegraVenda({ nivelMin: 100, nivelMax: 100, moeda: 'gold', preco: 60000 });
  assert.equal(preview.motivoInvalido, null);
  assert.equal(preview.total, 2); // só #2 e #3 (excluiu #1 ativo/time e #4 Nv 80)

  // Adiciona regra de compra E regra de listagem
  ns.engine.adicionarRegra({ id: 'buy-1', tipo: 'pokemon', moeda: 'gold', precoMax: 25000, maxCompras: 2 });
  ns.engine.adicionarRegraVenda({ id: 'sell-100', moeda: 'gold', preco: 60000, nivelMin: 100, nivelMax: 100, maxListagens: 2, dias: 1 });

  // Liga AMBAS simultaneamente
  ns.engine.setAtivo(true);
  ns.engine.setVendaAtiva(true);
  assert.equal(intervals.size, 1); // compartilha o mesmo loop sem duplicar timers!

  // Ambas já dispararam no mesmo instante: 1 market.listar (compra) e 1 market.criar (venda do #2)!
  const listares1 = ws.sent.filter((m) => m.parsed.t === 'market.listar');
  const criares1 = ws.sent.filter((m) => m.parsed.t === 'market.criar');
  assert.equal(listares1.length, 1);
  assert.equal(criares1.length, 1);
  assert.equal(criares1[0].parsed.pokemonId, 2);
  assert.equal(criares1[0].parsed.preco, 60000);
  assert.equal(criares1[0].parsed.moeda, 'gold');
  assert.equal(criares1[0].parsed.dias, 1);

  // Servidor confirma anúncio com aba='criado' E evento 'marketCriado' -> NÃO pode contar duas vezes!
  ws.dispatch('message', { data: JSON.stringify({ t: 'market', aba: 'criado' }) });
  ws.dispatch('message', { data: JSON.stringify({ t: 'batalha', ev: [{ k: 'marketCriado', descricao: 'Pikachu Nv 100' }] }) });
  ws.dispatch('message', { data: JSON.stringify({ t: 'estado', estado: { pkFora: [2], gold: 900000 } }) });
  assert.equal(ns.engine.estado().config.regrasVenda[0].listados, 1);
  assert.equal(ns.engine.estado().config.regrasVenda[0].ativa, true);

  // Enquanto isso, chega resposta da vitrine -> Auto-Compra compra normalmente!
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'market',
      aba: 'vitrine',
      moeda: 'gold',
      linhas: [{ id: 700, tipo: 'pokemon', moeda: 'gold', preco: 20000, qtd: 1, vendedorId: 99, ficha: { nome: 'Snorlax', level: 80 } }],
    }),
  });
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.comprar').length, 1);

  // Sob Modo Ultra Economia com setInterval congelado: avança +4s -> heartbeat WS dispara 2ª listagem (#3), sem esperar 6.5s da compra!
  setAgora(104000);
  ws.dispatch('message', { data: JSON.stringify({ t: 'batalha', ev: [] }) });
  const criares2 = ws.sent.filter((m) => m.parsed.t === 'market.criar');
  assert.equal(criares2.length, 2);
  assert.equal(criares2[1].parsed.pokemonId, 3);

  // Confirmação da 2ª listagem atinge maxListagens=2 -> pausa automaticamente a regra de venda
  ws.dispatch('message', { data: JSON.stringify({ t: 'batalha', ev: [{ k: 'marketCriado', descricao: 'Gengar Nv 100' }] }) });
  assert.equal(ns.engine.estado().config.regrasVenda[0].listados, 2);
  assert.equal(ns.engine.estado().config.regrasVenda[0].ativa, false);

  // Avança +3s (t=107000) -> Auto-Compra continua varrendo normalmente no Ultra via WS!
  setAgora(107000);
  ws.dispatch('message', { data: JSON.stringify({ t: 'batalha', ev: [] }) });
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.listar').length, 2);

  // Desligar só Auto-Compra mantém o loop vivo para Auto-Listagem
  ns.engine.setAtivo(false);
  assert.equal(intervals.size, 1);
  assert.equal(ns.engine.estado().config.vendaAtiva, true);

  // Desligar também Auto-Listagem zera todos os timers (zero ociosidade!)
  ns.engine.setVendaAtiva(false);
  assert.equal(intervals.size, 0);
  assert.equal(ns.engine.estado().modoTick, 'parado');
});

test('Auto-Listagem pausa em gates (captcha) e trata marketLimitePokemon retomando após marketVendido', () => {
  const { sandbox, ns, setAgora } = criarContextoIntegrado({ tempoInicial: 200000 });
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');

  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      mercado: { taxaDiaria: 0, diasMin: 1, diasMax: 30, maxAnunciosPokemon: 5 },
      estado: {
        cheio: true,
        id: 60,
        nick: 'Seller',
        gold: 500000,
        orbs: 10,
        activeId: 1,
        pokemons: [
          { id: 1, speciesId: 25, nome: 'Pikachu', level: 100, nota: 4.5, slot: 0 },
          { id: 2, speciesId: 94, nome: 'Gengar', level: 100, potencia: 2, nota: 3.9 },
          { id: 3, speciesId: 143, nome: 'Snorlax', level: 100, potencia: 2, nota: 4.1 },
        ],
      },
    }),
  });

  ns.engine.adicionarRegraVenda({ id: 'v-lim', moeda: 'gold', preco: 50000, nivelMin: 100, nivelMax: 100 });

  // Captcha ativo impede listagem
  ws.dispatch('message', { data: JSON.stringify({ t: 'captcha.pedir' }) });
  ns.engine.setVendaAtiva(true);
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.criar').length, 0);

  // Captcha resolvido -> libera listagem no próximo tick
  ws.dispatch('message', { data: JSON.stringify({ t: 'captcha.ok' }) });
  setAgora(201000);
  ws.dispatch('message', { data: JSON.stringify({ t: 'ping' }) });
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.criar').length, 1);

  // Servidor informa limite de anúncios atingido -> limpa pendente, ativa backoff e NÃO spamma
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'batalha',
      ev: [{ k: 'marketLimitePokemon', max: 5, anuncios: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }] }],
    }),
  });
  setAgora(210000);
  ws.dispatch('message', { data: JSON.stringify({ t: 'ping' }) });
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.criar').length, 1);

  // Um anúncio vende -> libera vaga e limpa backoff
  ws.dispatch('message', { data: JSON.stringify({ t: 'market', aba: 'meus', linhas: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] }) });
  ws.dispatch('message', { data: JSON.stringify({ t: 'batalha', ev: [{ k: 'marketVendido', valor: 50000, moeda: 'gold' }] }) });
  setAgora(215000);
  ws.dispatch('message', { data: JSON.stringify({ t: 'ping' }) });
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.criar').length, 2);

  // Rejeição permanente por nota baixa não entra em loop infinito e pula para o próximo Pokémon elegível
  const idRecusado = ws.sent.filter((m) => m.parsed.t === 'market.criar')[1].parsed.pokemonId;
  ws.dispatch('message', { data: JSON.stringify({ t: 'erro', chave: 'market.notaMinima' }) });
  setAgora(245000); // > DEDUPE_TTL_MS (20s)
  ws.dispatch('message', { data: JSON.stringify({ t: 'ping' }) });
  const enviosCriar = ws.sent.filter((m) => m.parsed.t === 'market.criar');
  assert.equal(enviosCriar.length, 3);
  assert.notEqual(enviosCriar[2].parsed.pokemonId, idRecusado);
});

test('Auto-Listagem exige nota >= 3,5 (fórmula oficial) para comuns, isenta Shiny/P5/Lendário e respeita notaMin da regra', () => {
  const espPikachu = { pokeId: 25, baseHp: 35, baseAtk: 55, baseDef: 40, baseSpAtk: 50, baseSpDef: 50, baseSpeed: 90 };
  const especiesMap = new Map([[25, espPikachu]]);

  // Pokémon comum capturado fraco (IV baixo, Q 1.0, P1) -> nota bem abaixo de 3.5
  const capturadoFraco = { id: 701, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 1, iv: 70, quality: 1.0 };
  const notaFraco = core.notaDoPokemon(capturadoFraco, especiesMap);
  assert.ok(notaFraco != null && notaFraco < 3.5, `esperava nota < 3.5, veio ${notaFraco}`);

  // Pokémon comum forte (IV alto, Q 1.5, P4) -> nota >= 3.5
  const capturadoForte = { id: 702, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 4, iv: 185, quality: 1.5 };
  const notaForte = core.notaDoPokemon(capturadoForte, especiesMap);
  assert.ok(notaForte != null && notaForte >= 3.5, `esperava nota >= 3.5, veio ${notaForte}`);

  // Pokémon sem iv/nota é bloqueado por segurança (igual atendeNotaMercado(null) === false)
  const semDadosNota = { id: 703, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 2 };

  // Limite exato 3.49 vs 3.50
  const quase = { id: 704, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 2, nota: 3.49 };
  const exato = { id: 705, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 2, nota: 3.5 };

  // Exceções oficiais do servidor: P5, Shiny (em gemas) e Lendário não são barrados pelo mínimo 3.5 do mercado
  const p5Fraco = { id: 706, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 5, iv: 40, quality: 0.9 };
  const shinyFraco = { id: 707, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 1, shiny: true, iv: 40, quality: 0.9 };

  const ctx = { especiesMap, protegerShiny: true, protegerLendario: true };
  const regra100 = core.normalizarRegraVenda({ moeda: 'gold', preco: 50000, nivelMin: 100, nivelMax: 100 });

  assert.equal(core.motivoBloqueioPokemonVenda(capturadoFraco, ctx), 'nota_min_mercado');
  assert.equal(core.motivoBloqueioPokemonVenda(semDadosNota, ctx), 'nota_min_mercado');
  assert.equal(core.motivoBloqueioPokemonVenda(quase, ctx), 'nota_min_mercado');
  assert.equal(core.motivoBloqueioPokemonVenda(capturadoForte, ctx), null);
  assert.equal(core.motivoBloqueioPokemonVenda(exato, ctx), null);
  assert.equal(core.motivoBloqueioPokemonVenda(p5Fraco, ctx), null);
  assert.equal(core.motivoBloqueioPokemonVenda(shinyFraco, ctx), null);

  assert.equal(core.pokemonCasaRegraVenda(capturadoFraco, regra100, ctx), false);
  assert.equal(core.pokemonCasaRegraVenda(quase, regra100, ctx), false);
  assert.equal(core.pokemonCasaRegraVenda(capturadoForte, regra100, ctx), true);
  assert.equal(core.pokemonCasaRegraVenda(exato, regra100, ctx), true);
  assert.equal(core.pokemonCasaRegraVenda(p5Fraco, regra100, ctx), true);

  // Regra com notaMin customizada (ex.: 4,5 com vírgula PT-BR) filtra acima de 3,5
  const regraNota45 = core.normalizarRegraVenda({ moeda: 'gold', preco: 80000, nivelMin: 100, nivelMax: 100, notaMin: '4,5' });
  assert.equal(regraNota45.notaMin, 4.5);
  assert.ok(core.resumoRegraVenda(regraNota45).includes('Nota≥4,5'));
  assert.equal(core.pokemonCasaRegraVenda(exato, regraNota45, ctx), false);
  assert.equal(core.pokemonCasaRegraVenda({ ...exato, id: 708, nota: 4.5 }, regraNota45, ctx), true);

  // Integração no engine: capturado com nota < 3.5 chegando por pkMud NÃO gera nenhum envio market.criar!
  const { sandbox, ns } = criarContextoIntegrado({ tempoInicial: 300000 });
  const ws = new sandbox.WebSocket('wss://pokeidle.io/ws');
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'welcome',
      mercado: { taxaDiaria: 0, diasMin: 1, diasMax: 30, maxAnunciosPokemon: 10, pokemonMin: { level: 50, nota: 3.5 } },
      estado: {
        cheio: true,
        id: 88,
        nick: 'Hunter',
        gold: 500000,
        orbs: 10,
        activeId: 1,
        pokemons: [
          { id: 709, speciesId: 25, nome: 'Pikachu', level: 100, potencia: 4, iv: 185, quality: 1.5 }, // na Vitrine (protegido)
        ],
        vitrine: [709],
        automation: { pokemonTravado: [] },
      },
    }),
  });
  ns.engine.adicionarRegraVenda({ moeda: 'gold', preco: 50000, nivelMin: 100, nivelMax: 100 });
  ns.engine.setVendaAtiva(true);

  // Capturas fracas (< 3.5) no Depot não são listadas
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'estado',
      estado: { pkMud: [capturadoFraco, quase] },
    }),
  });
  assert.equal(ws.sent.filter((m) => m.parsed.t === 'market.criar').length, 0);

  // Pokémon 3.5+ vai direto para a Coleção (automation.pokemonTravado) -> DEVE ser listado normalmente!
  ws.dispatch('message', {
    data: JSON.stringify({
      t: 'estado',
      estado: {
        pkMud: [capturadoForte],
        automation: { pokemonTravado: [702] },
      },
    }),
  });
  const envios = ws.sent.filter((m) => m.parsed.t === 'market.criar');
  assert.equal(envios.length, 1);
  assert.equal(envios[0].parsed.pokemonId, 702);
  assert.equal(ns.engine.estado().colecaoTotal, 1);

  // Filtro de origem (local: 'colecao' vs 'depot' vs 'todos')
  const pkCol = { id: 801, speciesId: 25, nome: 'Pikachu', level: 100, nota: 4.1 };
  const pkDep = { id: 802, speciesId: 25, nome: 'Pikachu', level: 100, nota: 4.1 };
  const ctxLoc = { colecaoIds: new Set(['801']) };
  const rTodos = core.normalizarRegraVenda({ moeda: 'gold', preco: 50000, nivelMin: 100, nivelMax: 100 });
  const rCol = core.normalizarRegraVenda({ local: 'colecao', moeda: 'gold', preco: 50000, nivelMin: 100, nivelMax: 100 });
  const rDep = core.normalizarRegraVenda({ local: 'depot', moeda: 'gold', preco: 50000, nivelMin: 100, nivelMax: 100 });
  assert.equal(core.pokemonCasaRegraVenda(pkCol, rTodos, ctxLoc), true);
  assert.equal(core.pokemonCasaRegraVenda(pkDep, rTodos, ctxLoc), true);
  assert.equal(core.pokemonCasaRegraVenda(pkCol, rCol, ctxLoc), true);
  assert.equal(core.pokemonCasaRegraVenda(pkDep, rCol, ctxLoc), false);
  assert.equal(core.pokemonCasaRegraVenda(pkCol, rDep, ctxLoc), false);
  assert.equal(core.pokemonCasaRegraVenda(pkDep, rDep, ctxLoc), true);
});
