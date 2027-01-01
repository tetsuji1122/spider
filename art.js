// カードの絵柄をSVGで生成する(色はカードの文字色 currentColor を使う)
(function () {
  'use strict';

  // スートマーク。中心が原点、大きさは約100。順番は ♠ ♥ ♣ ♦
  const SHAPES = [
    '<path d="M0-46C8-30 46-10 46 14C46 30 34 38 23 38C15 38 8 34 4 28C5 36 8 42 14 46H-14C-8 42-5 36-4 28C-8 34-15 38-23 38C-34 38-46 30-46 14C-46-10-8-30 0-46Z"/>',
    '<path d="M0 42C-8 30-46 8-46-18C-46-34-34-44-22-44C-12-44-3-37 0-28C3-37 12-44 22-44C34-44 46-34 46-18C46 8 8 30 0 42Z"/>',
    '<circle cy="-24" r="21"/><circle cx="-24" cy="10" r="21"/><circle cx="24" cy="10" r="21"/>'
      + '<path d="M-6-8H6C4 22 8 36 16 46H-16C-8 36-4 22-6-8Z"/>',
    '<path d="M0-46C10-30 22-14 36 0C22 14 10 30 0 46C-10 30-22 14-36 0C-22-14-10-30 0-46Z"/>',
  ];

  // 下半分のマークは、実物のトランプと同じく上下を逆にする
  function mark(suit, x, y, size) {
    const flip = y > 50 ? ' rotate(180)' : '';
    return `<g class="mark" transform="translate(${x} ${y}) scale(${size / 100})${flip}">${SHAPES[suit]}</g>`;
  }

  const L = 27;
  const C = 50;
  const R = 73;
  const sides = (...ys) => ys.flatMap((y) => [[L, y], [R, y]]);

  // 数字札のマークの位置(100×100の中)
  const LAYOUTS = {
    2: [[C, 17], [C, 83]],
    3: [[C, 17], [C, 50], [C, 83]],
    4: sides(17, 83),
    5: [...sides(17, 83), [C, 50]],
    6: sides(17, 50, 83),
    7: [...sides(17, 50, 83), [C, 33.5]],
    8: [...sides(17, 50, 83), [C, 33.5], [C, 66.5]],
    9: [...sides(13, 37.7, 62.3, 87), [C, 50]],
    10: [...sides(13, 37.7, 62.3, 87), [C, 25.3], [C, 74.7]],
  };

  // J: 羽根つきの帽子 / Q: 丸い飾りの冠 / K: とがった大きな冠
  const HEADWEAR = {
    11: '<path d="M30 25Q32 9 50 9Q68 9 70 25Z"/><path d="M62 13Q74 1 90 4Q82 16 66 18Z"/>'
      + '<path d="M26 27H74" stroke="currentColor" stroke-width="3"/>',
    12: '<path d="M30 28L25 12L39 19L50 8L61 19L75 12L70 28Z"/>'
      + '<circle cx="25" cy="10" r="4"/><circle cx="50" cy="6" r="4"/><circle cx="75" cy="10" r="4"/>',
    13: '<path d="M26 28V8L38 18L50 3L62 18L74 8V28Z"/>'
      + '<path d="M32 23H68" stroke="#fff" stroke-width="3" stroke-dasharray="5 4"/>',
  };

  // 衣装の襟と帯の模様
  const ROBES = {
    11: '<path d="M10 96L28 76L46 96ZM54 96L72 76L90 96Z"/><path d="M40 76H60L50 96Z"/>',
    12: '<path d="M10 96Q20 72 30 96Q40 72 50 96Q60 72 70 96Q80 72 90 96Z"/>'
      + '<circle cx="30" cy="80" r="3"/><circle cx="50" cy="80" r="3"/><circle cx="70" cy="80" r="3"/>',
    13: '<path d="M10 96V76H90V96Z"/>'
      + '<path d="M20 79L27 86L20 93L13 86ZM40 79L47 86L40 93L33 86ZM60 79L67 86L60 93L53 86ZM80 79L87 86L80 93L73 86Z" fill="#fff"/>',
  };

  const LETTERS = { 11: 'J', 12: 'Q', 13: 'K' };

  function face(rank, suit) {
    return '<rect x="7" y="1" width="86" height="98" rx="5" fill="none" stroke="currentColor" stroke-width="2"/>'
      + HEADWEAR[rank]
      + `<text x="50" y="71" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif"`
      + ` font-size="50" font-weight="bold">${LETTERS[rank]}</text>`
      + mark(suit, 20, 48, 17) + mark(suit, 80, 48, 17)
      + ROBES[rank];
  }

  // suit: 0〜3、rank: 1(A)〜13(K)
  function cardSvg(suit, rank) {
    let body;
    if (rank === 1) body = mark(suit, 50, 50, 78);
    else if (rank <= 10) {
      const size = rank <= 3 ? 28 : rank <= 6 ? 26 : rank <= 8 ? 22 : 21;
      body = LAYOUTS[rank].map(([x, y]) => mark(suit, x, y, size)).join('');
    } else body = face(rank, suit);
    return `<svg class="art" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${body}</svg>`;
  }

  const api = { cardSvg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.CardArt = api;
})();
