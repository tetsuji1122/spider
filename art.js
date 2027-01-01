// カードの絵柄(cards/ のSVG。tools/make-cards.js で生成する)
(function () {
  'use strict';

  const NAMES = ['spade', 'heart', 'club', 'diamond']; // ♠ ♥ ♣ ♦

  const SYMBOLS = ['♠', '♥', '♣', '♦'];
  const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  // suit: 0〜3、rank: 1(A)〜13(K)。alt は画像が読み込めないときに表示される
  function cardSvg(suit, rank) {
    const file = `cards/${NAMES[suit]}-${String(rank).padStart(2, '0')}.svg`;
    return `<img class="art" src="${file}" alt="${SYMBOLS[suit]}${RANKS[rank]}">`;
  }

  window.CardArt = { cardSvg };
})();
