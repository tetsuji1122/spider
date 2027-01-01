// スパイダーソリティアのゲームロジック(DOM非依存)
(function () {
  'use strict';

  const COLUMNS = 10;
  const TOTAL_RUNS = 8;
  const SUIT_SETS = { 1: [0], 2: [0, 1], 4: [0, 1, 2, 3] }; // 0:♠ 1:♥ 2:♣ 3:♦

  // カードコード: スート * 13 + (数字 - 1)
  const rankOf = (code) => (code % 13) + 1;
  const suitOf = (code) => Math.floor(code / 13);
  const makeCard = (code, up) => ({ r: rankOf(code), s: suitOf(code), up });

  function createDeck(suits) {
    const set = SUIT_SETS[suits];
    if (!set) throw new Error('suits must be 1, 2 or 4');
    const deck = [];
    for (let i = 0; i < TOTAL_RUNS; i++) {
      const s = set[i % set.length];
      for (let r = 0; r < 13; r++) deck.push(s * 13 + r);
    }
    return deck;
  }

  function shuffle(array, rng = Math.random) {
    const a = array.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 先頭54枚を場札に、残り50枚を山札にする
  function buildState(deck) {
    const tableau = Array.from({ length: COLUMNS }, () => []);
    for (let i = 0; i < 54; i++) tableau[i % COLUMNS].push(makeCard(deck[i], false));
    tableau.forEach((col) => { col[col.length - 1].up = true; });
    return { tableau, stock: deck.slice(54), completed: [] };
  }

  function gameFromDeck(suits, deck) {
    return { suits, deck, log: [], state: buildState(deck) };
  }

  function newGame(suits, rng) {
    return gameFromDeck(suits, shuffle(createDeck(suits), rng));
  }

  // index から末尾までが「表向き・同スート・降順」なら、まとめて動かせる
  function isMovableRun(column, index) {
    if (!Number.isInteger(index) || index < 0 || index >= column.length) return false;
    if (!column[index].up) return false;
    for (let i = index + 1; i < column.length; i++) {
      const a = column[i - 1];
      const b = column[i];
      if (!b.up || b.s !== a.s || b.r !== a.r - 1) return false;
    }
    return true;
  }

  function canMove(state, from, index, to) {
    const src = state.tableau[from];
    const dst = state.tableau[to];
    if (!src || !dst || from === to || !isMovableRun(src, index)) return false;
    if (dst.length === 0) return true;
    const top = dst[dst.length - 1];
    return top.up && top.r === src[index].r + 1;
  }

  function flipLast(column) {
    if (column.length) column[column.length - 1].up = true;
  }

  // 末尾13枚が同スートのK〜Aか
  function isCompleteRun(column) {
    const start = column.length - 13;
    return start >= 0 && column[start].r === 13 && isMovableRun(column, start);
  }

  function removeCompleted(state) {
    for (const col of state.tableau) {
      while (isCompleteRun(col)) {
        const run = col.splice(col.length - 13, 13);
        state.completed.push(run[0].s);
        flipLast(col);
      }
    }
  }

  function move(state, from, index, to) {
    if (!canMove(state, from, index, to)) return false;
    state.tableau[to].push(...state.tableau[from].splice(index));
    flipLast(state.tableau[from]);
    removeCompleted(state);
    return true;
  }

  function canDeal(state) {
    return state.stock.length > 0 && state.tableau.every((col) => col.length > 0);
  }

  function deal(state) {
    if (!canDeal(state)) return false;
    state.stock.splice(0, COLUMNS).forEach((code, i) => state.tableau[i].push(makeCard(code, true)));
    removeCompleted(state);
    return true;
  }

  const isWon = (state) => state.completed.length === TOTAL_RUNS;

  // action: 'deal' または [from, index, to]
  function applyAction(state, action) {
    if (action === 'deal') return deal(state);
    return Array.isArray(action) && move(state, action[0], action[1], action[2]);
  }

  function play(game, action) {
    if (!applyAction(game.state, action)) return false;
    game.log.push(action);
    return true;
  }

  // 最初の配置から操作ログを1手少なく再生する(回数無制限)
  function undo(game) {
    if (!game.log.length) return false;
    game.log.pop();
    game.state = buildState(game.deck);
    game.log.forEach((action) => applyAction(game.state, action));
    return true;
  }

  function restart(game) {
    game.log = [];
    game.state = buildState(game.deck);
  }

  // 列の末尾に続く同スート降順の枚数
  function tailLength(column) {
    let n = 0;
    for (let i = column.length - 1; i >= 0 && isMovableRun(column, i); i--) n++;
    return n;
  }

  // ダブルタップ用: 同スート > 他スート > 空き列 の順で移動先を選ぶ
  function findAutoMove(state, from, index) {
    let best = null;
    let bestScore = -1;
    state.tableau.forEach((dst, to) => {
      if (!canMove(state, from, index, to)) return;
      const card = state.tableau[from][index];
      let score = 0;
      if (dst.length) {
        score = dst[dst.length - 1].s === card.s ? 100 + tailLength(dst) : 50;
      } else if (index === 0) {
        return; // 列全体を別の空き列へ移しても意味がない
      }
      if (score > bestScore) {
        best = [from, index, to];
        bestScore = score;
      }
    });
    return best;
  }

  // 意味のある手を良い順に返す。配れる場合は最後に 'deal' を含める
  function findHints(state) {
    const hints = [];
    const firstEmpty = state.tableau.findIndex((col) => col.length === 0);
    state.tableau.forEach((src, from) => {
      src.forEach((card, index) => {
        if (!isMovableRun(src, index)) return;
        const parent = src[index - 1];
        const linked = !!parent && parent.up && parent.r === card.r + 1;
        state.tableau.forEach((dst, to) => {
          if (!canMove(state, from, index, to)) return;
          // 空き列は1つだけ候補にする
          if (!dst.length && (to !== firstEmpty || index === 0 || linked)) return;
          const sameSuit = dst.length > 0 && dst[dst.length - 1].s === card.s;
          // 今の重なりより良くならない移動は除く
          if (linked && (parent.s === card.s || !sameSuit)) return;
          let score = sameSuit ? 100 + tailLength(dst) : dst.length ? 30 : 0;
          if (parent && !parent.up) score += 50;
          if (index === 0) score += 40;
          hints.push({ action: [from, index, to], score });
        });
      });
    });
    const result = hints.sort((a, b) => b.score - a.score).map((h) => h.action);
    if (canDeal(state)) result.push('deal');
    // 空き列のせいで配れず他に手がない場合は、空き列を埋める手を出す
    if (!result.length && state.stock.length && firstEmpty >= 0) {
      const from = state.tableau.findIndex((col) => col.length > 1);
      if (from >= 0) result.push([from, state.tableau[from].length - 1, firstEmpty]);
    }
    return result;
  }

  function serialize(game) {
    return JSON.stringify({ v: 1, suits: game.suits, deck: game.deck, log: game.log });
  }

  // 壊れたデータやルールに合わないログは null
  function deserialize(text) {
    try {
      const data = JSON.parse(text);
      if (data.v !== 1 || !Array.isArray(data.deck) || !Array.isArray(data.log)) return null;
      const sorted = (a) => a.slice().sort((x, y) => x - y).join();
      if (sorted(data.deck) !== sorted(createDeck(data.suits))) return null;
      const game = gameFromDeck(data.suits, data.deck);
      return data.log.every((action) => play(game, action)) ? game : null;
    } catch (e) {
      return null;
    }
  }

  const api = {
    COLUMNS, TOTAL_RUNS, createDeck, shuffle, buildState, newGame, gameFromDeck,
    isMovableRun, canMove, move, isCompleteRun, removeCompleted, canDeal, deal, isWon,
    play, undo, restart, findAutoMove, findHints, serialize, deserialize,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.Spider = api;
})();
