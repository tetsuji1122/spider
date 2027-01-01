// トランプの部品(スート・数字の字形・マークの配置)
'use strict';

const RED = '#c4122f';
const BLACK = '#161616';
const colorOf = (suit) => (suit === 1 || suit === 3 ? RED : BLACK);

// 中心が原点、高さ100。順番は ♠ ♥ ♣ ♦
const SUITS = [
  '<path d="M0-50C6-36 18-27 30-16C41-6 47 4 47 16C47 30 37 39 25 39C16 39 9 35 4 27C5 38 9 45 17 50H-17C-9 45-5 38-4 27C-9 35-16 39-25 39C-37 39-47 30-47 16C-47 4-41-6-30-16C-18-27-6-36 0-50Z"/>',
  '<path d="M0-30C4-42 13-48 25-48C39-48 48-37 48-23C48-8 38 3 27 15C16 27 6 37 0 50C-6 37-16 27-27 15C-38 3-48-8-48-23C-48-37-39-48-25-48C-13-48-4-42 0-30Z"/>',
  '<circle cy="-26" r="22"/><circle cx="-24" cy="10" r="22"/><circle cx="24" cy="10" r="22"/>'
    + '<path d="M-5-10H5Q4 3 14 6V14Q5 13 4 22Q5 39 17 50H-17Q-5 39-4 22Q-5 13-14 14V6Q-4 3-5-10Z"/>',
  '<path d="M0-50C10-33 24-15 39 0C24 15 10 33 0 50C-10 33-24 15-39 0C-24-15-10-33 0-50Z"/>',
];

function pip(suit, x, y, size, flip = false, fill = colorOf(suit)) {
  return `<g fill="${fill}" stroke="none" transform="translate(${x} ${y}) scale(${size / 100})${flip ? ' rotate(180)' : ''}">${SUITS[suit]}</g>`;
}

const SIX = 'M23 3C12 8 4 19 4 30C4 38 9 42 15 42C22 42 26 37 26 30C26 23 21 19 15 19C9 19 5 24 4 30';
// 数字の字形(幅約30・高さ44の線画)
const GLYPHS = [
  'M4 42L15 2L26 42M9 29H21M0 42H9M21 42H30',
  'M4 12C4 5 9 2 15 2C22 2 26 6 26 12C26 20 18 25 4 42H28V36',
  'M4 8C7 4 10 2 15 2C22 2 25 6 25 11C25 18 20 21 12 21C21 21 27 25 27 32C27 39 22 42 15 42C9 42 6 40 3 36',
  'M21 43V2L2 31H29M16 43H27',
  'M25 3H7L5 21C8 19 11 18 15 18C23 18 27 23 27 30C27 38 22 42 14 42C9 42 6 40 3 37',
  SIX,
  'M2 10V3H27C19 16 13 28 12 43',
  'M15 2C8 2 5 6 5 11.5S9 21 15 21S25 17 25 11.5S22 2 15 2ZM15 21C8 21 3 25 3 31.5S8 42 15 42S27 38 27 31.5S22 21 15 21Z',
  SIX,
  'M1 8L7 3V42M23 3C18 3 15.5 10 15.5 22.5S18 42 23 42S30.5 35 30.5 22.5S28 3 23 3Z',
  'M10 3H29M22 3V32C22 39 18 42 13 42S4 39 4 33',
  'M15 2C7 2 3 10 3 21S7 40 15 40S27 32 27 21S23 2 15 2ZM17 29L28 44',
  'M6 2V43M26 2L7 25M14 17L26 43M1 2H11M1 43H11M21 2H31M21 43H31',
];

// 左上と右下の表示
function index(suit, rank) {
  const color = colorOf(suit);
  const flip = rank === 9 ? ' rotate(180 15 22.5)' : '';
  const one = `<g transform="translate(11 13)"><path d="${GLYPHS[rank - 1]}" transform="${flip.trim()}" fill="none" stroke="${color}" stroke-width="5.2" stroke-linejoin="miter"/></g>`
    + pip(suit, 26, 75, 27);
  return `${one}<g transform="rotate(180 125 175)">${one}</g>`;
}

const L = 80;
const C = 125;
const R = 170;
const pairs = (...ys) => ys.flatMap((y) => [[L, y], [R, y]]);
const FOUR = [66, 138.7, 211.3, 284];
const LAYOUTS = {
  2: [[C, 66], [C, 284]],
  3: [[C, 66], [C, 175], [C, 284]],
  4: pairs(66, 284),
  5: [...pairs(66, 284), [C, 175]],
  6: pairs(66, 175, 284),
  7: [...pairs(66, 175, 284), [C, 120.5]],
  8: [...pairs(66, 175, 284), [C, 120.5], [C, 229.5]],
  9: [...pairs(...FOUR), [C, 175]],
  10: [...pairs(...FOUR), [C, 102], [C, 248]],
};

const pips = (suit, rank) => LAYOUTS[rank].map(([x, y]) => pip(suit, x, y, 44, y > 175)).join('');

module.exports = { RED, BLACK, colorOf, pip, index, pips };
