// カードの絵柄(cards/game/ のSVG。tools/make-cards.js で生成する)
(function () {
  'use strict';

  const NAMES = ['spade', 'heart', 'club', 'diamond']; // ♠ ♥ ♣ ♦

  // suit: 0〜3、rank: 1(A)〜13(K)
  function cardSvg(suit, rank) {
    const file = `cards/game/${NAMES[suit]}-${String(rank).padStart(2, '0')}.svg`;
    return `<img class="art" src="${file}" alt="">`;
  }

  window.CardArt = { cardSvg };
})();
