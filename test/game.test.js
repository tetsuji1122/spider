'use strict';

const test = require('node:test');
const assert = require('node:assert');
const S = require('../game.js');

// テスト用: card(5) は表向きの♠5
const card = (r, s = 0, up = true) => ({ r, s, up });
const down = (r, s = 0) => card(r, s, false);
const run = (from, to, s = 0) => Array.from({ length: from - to + 1 }, (_, i) => card(from - i, s));

// 指定しない列は、どこにも影響しないKで埋める(null で空き列)
function stateOf(columns, stock = []) {
  const tableau = Array.from({ length: 10 }, (_, i) => {
    if (columns[i] === null) return [];
    return columns[i] ? columns[i].map((c) => ({ ...c })) : [card(13, 3)];
  });
  return { tableau, stock: stock.slice(), completed: [] };
}

// 固定シードの乱数
function seeded(seed) {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

test('デッキは104枚で、スート数に応じた構成になる', () => {
  for (const suits of [1, 2, 4]) {
    const deck = S.createDeck(suits);
    assert.strictEqual(deck.length, 104);
    const counts = {};
    deck.forEach((c) => { counts[c] = (counts[c] || 0) + 1; });
    assert.strictEqual(Object.keys(counts).length, 13 * suits);
    assert.ok(Object.values(counts).every((n) => n === 8 / suits));
  }
  assert.throws(() => S.createDeck(3));
});

test('初期配置: 左4列6枚・右6列5枚、末尾だけ表、山札50枚', () => {
  const { state } = S.newGame(4, seeded(1));
  assert.deepStrictEqual(state.tableau.map((c) => c.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
  state.tableau.forEach((col) => {
    col.forEach((c, i) => assert.strictEqual(c.up, i === col.length - 1));
  });
  assert.strictEqual(state.stock.length, 50);
});

test('続きの判定: 表向き・同スート・降順のみ', () => {
  assert.ok(S.isMovableRun([card(7), card(6), card(5)], 0));
  assert.ok(S.isMovableRun([card(2, 1), card(9)], 1), '末尾1枚は常に動かせる');
  assert.ok(!S.isMovableRun([card(7), card(6, 1)], 0), 'スート違い');
  assert.ok(!S.isMovableRun([card(7), card(5)], 0), '数字が飛んでいる');
  assert.ok(!S.isMovableRun([card(5), card(6)], 0), '昇順');
  assert.ok(!S.isMovableRun([down(7), card(6)], 0), '裏向き');
  assert.ok(!S.isMovableRun([card(7)], 1));
  assert.ok(!S.isMovableRun([card(7)], -1));
});

test('移動可否: 1つ大きいカードの上にはスートを問わず置ける', () => {
  const state = stateOf([[card(5)], [card(6, 1)], [card(6)], [card(7)], [card(4)]]);
  assert.ok(S.canMove(state, 0, 0, 1));
  assert.ok(S.canMove(state, 0, 0, 2));
  assert.ok(!S.canMove(state, 0, 0, 3), '2つ大きい');
  assert.ok(!S.canMove(state, 0, 0, 4), '小さい');
  assert.ok(!S.canMove(state, 0, 0, 0), '同じ列');
  assert.ok(!S.canMove(state, 0, 0, 10), '存在しない列');
});

test('移動: 続きをまとめて動かし、裏向きの末尾は表になる', () => {
  const state = stateOf([[down(2), card(9), card(8)], [card(10, 1)]]);
  assert.ok(S.move(state, 0, 1, 1));
  assert.deepStrictEqual(state.tableau[1].map((c) => c.r), [10, 9, 8]);
  assert.deepStrictEqual(state.tableau[0], [card(2)]);
});

test('移動: 混スートの続きはまとめて動かせない', () => {
  const state = stateOf([[card(9), card(8, 1)], [card(10)]]);
  assert.ok(!S.move(state, 0, 0, 1));
  assert.strictEqual(state.tableau[0].length, 2);
});

test('空き列にはどのカード(続き)も置ける', () => {
  const state = stateOf([run(13, 10), [card(1, 2)], null]);
  assert.ok(S.canMove(state, 0, 0, 2));
  assert.ok(S.canMove(state, 0, 2, 2));
  assert.ok(S.canMove(state, 1, 0, 2));
});

test('完成判定: 同スートのK〜A 13枚のみ', () => {
  assert.ok(S.isCompleteRun(run(13, 1)));
  assert.ok(S.isCompleteRun([down(4), ...run(13, 1, 2)]));
  assert.ok(!S.isCompleteRun(run(12, 1)));
  assert.ok(!S.isCompleteRun([...run(13, 2), card(1, 1)]));
  assert.ok(!S.isCompleteRun([down(13), ...run(12, 1)]));
  assert.ok(!S.isCompleteRun([...run(13, 1), card(5)]), '末尾にない');
});

test('移動で完成すると取り除いて数え、下の裏札を表にする', () => {
  const state = stateOf([[down(4, 1), ...run(13, 2, 1)], [card(1, 1)]]);
  assert.ok(S.move(state, 1, 0, 0));
  assert.deepStrictEqual(state.tableau[0], [card(4, 1)]);
  assert.deepStrictEqual(state.completed, [1]);
});

test('山札配布で完成しても取り除く', () => {
  const state = stateOf([run(13, 2)], [0, 20, 20, 20, 20, 20, 20, 20, 20, 20]);
  assert.ok(S.deal(state));
  assert.strictEqual(state.tableau[0].length, 0);
  assert.deepStrictEqual(state.completed, [0]);
});

test('山札: 各列に1枚ずつ表向きで配り、5回まで', () => {
  const game = S.newGame(1, seeded(2));
  for (let i = 1; i <= 5; i++) {
    const before = game.state.tableau.map((c) => c.length);
    const next = game.state.stock.slice(0, 10);
    assert.ok(S.play(game, 'deal'));
    assert.strictEqual(game.state.stock.length, 50 - i * 10);
    game.state.tableau.forEach((col, c) => {
      assert.strictEqual(col.length, before[c] + 1);
      assert.deepStrictEqual(col[col.length - 1], card((next[c] % 13) + 1));
    });
  }
  assert.ok(!S.play(game, 'deal'));
  assert.strictEqual(game.log.length, 5);
});

test('空き列があるときは配れない', () => {
  const state = stateOf([null], Array(10).fill(0));
  assert.ok(!S.canDeal(state));
  assert.ok(!S.deal(state));
  assert.strictEqual(state.stock.length, 10);
});

test('8組完成でクリア', () => {
  const state = stateOf([run(13, 2), [card(1)]]);
  state.completed = Array(7).fill(0);
  assert.ok(!S.isWon(state));
  assert.ok(S.move(state, 1, 0, 0));
  assert.ok(S.isWon(state));
});

test('戻す: 何手でも最初まで戻り、自動で表にした札も戻る', () => {
  const game = S.newGame(1, seeded(3));
  const snapshots = [JSON.stringify(game.state)];
  for (let i = 0; i < 40; i++) {
    const [action] = S.findHints(game.state);
    if (!action) break;
    assert.ok(S.play(game, action));
    snapshots.push(JSON.stringify(game.state));
  }
  assert.ok(snapshots.length > 10);
  while (game.log.length) {
    snapshots.pop();
    assert.ok(S.undo(game));
    assert.strictEqual(JSON.stringify(game.state), snapshots[snapshots.length - 1]);
  }
  assert.ok(!S.undo(game));
});

test('やり直し: 同じ配りに戻る', () => {
  const game = S.newGame(2, seeded(4));
  const initial = JSON.stringify(game.state);
  S.play(game, 'deal');
  S.restart(game);
  assert.strictEqual(JSON.stringify(game.state), initial);
  assert.strictEqual(game.log.length, 0);
});

test('保存と復元', () => {
  const game = S.newGame(4, seeded(5));
  S.play(game, S.findHints(game.state)[0]);
  S.play(game, 'deal');
  assert.deepStrictEqual(S.deserialize(S.serialize(game)), game);
});

test('壊れた保存データは読み込まない', () => {
  const data = JSON.parse(S.serialize(S.newGame(1, seeded(6))));
  const bad = [
    'x', 'null', '{}',
    JSON.stringify({ ...data, deck: data.deck.slice(1) }),
    JSON.stringify({ ...data, suits: 2 }),
    JSON.stringify({ ...data, log: [[0, 0, 1]] }),
    JSON.stringify({ ...data, log: [null] }),
  ];
  bad.forEach((text) => assert.strictEqual(S.deserialize(text), null, text.slice(0, 40)));
});

test('自動移動: 同スート > 他スート > 空き列', () => {
  const state = stateOf([[card(5)], [card(6, 1)], [card(6)], null]);
  assert.deepStrictEqual(S.findAutoMove(state, 0, 0), [0, 0, 2]);
  state.tableau[2] = [card(13)];
  assert.deepStrictEqual(S.findAutoMove(state, 0, 0), [0, 0, 1]);
  state.tableau[1] = [card(13)];
  assert.strictEqual(S.findAutoMove(state, 0, 0), null, '列全体は空き列へ自動移動しない');
  state.tableau[0] = [card(9), card(5)];
  assert.deepStrictEqual(S.findAutoMove(state, 0, 1), [0, 1, 3]);
});

test('ヒント: 改善しない移動は出さず、同スートを優先する', () => {
  const same = stateOf([[card(6), card(5)], [card(6, 1)], [card(6)]]);
  assert.deepStrictEqual(S.findHints(same), []);
  const better = stateOf([[card(6, 1), card(5)], [card(6)]]);
  assert.deepStrictEqual(S.findHints(better), [[0, 1, 1]]);
});

test('ヒント: 空き列で配れないだけなら、空き列を埋める手を出す', () => {
  const state = stateOf([[card(6), card(5)], null], Array(10).fill(0));
  assert.deepStrictEqual(S.findHints(state), [[0, 1, 1]]);
});
