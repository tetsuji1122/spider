// 使い方: node tools/make-cards.js  → cards/ にSVGを書き出す
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { RED, BLACK, colorOf, pip, index, pips } = require('./card-parts');

const NAMES = ['spade', 'heart', 'club', 'diamond'];
const out = path.join(__dirname, '..', 'cards');

const svg = (body) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350" width="250" height="350">'
  + `<rect x="1" y="1" width="248" height="348" rx="14" fill="#fff" stroke="#9a9a9a" stroke-width="1.5"/>${body}</svg>\n`;

// ♠のエースは伝統にならって飾りを付ける
function ace(suit) {
  if (suit !== 0) return pip(suit, 125, 175, 120);
  const dots = Array.from({ length: 36 }, (_, i) => {
    const a = (i * Math.PI) / 18;
    return `<circle cx="${(125 + 82 * Math.cos(a)).toFixed(1)}" cy="${(172 + 100 * Math.sin(a)).toFixed(1)}" r="${i % 2 ? 1.6 : 3}" fill="${BLACK}"/>`;
  }).join('');
  return dots + pip(0, 125, 172, 150) + pip(0, 125, 176, 112, false, '#fff') + pip(0, 125, 178, 98)
    + '<g fill="none" stroke="#fff" stroke-width="2.2"><path d="M125 150C100 170 100 200 125 192C150 200 150 170 125 150ZM125 138V222M104 196Q125 212 146 196"/></g>'
    + `<path d="M62 262Q125 246 188 262L180 274L188 286Q125 270 62 286L70 274Z" fill="#fff" stroke="${BLACK}" stroke-width="2"/>`
    + `<text x="125" y="274" text-anchor="middle" font-family="Georgia, serif" font-size="15" letter-spacing="4" fill="${BLACK}">SPIDER</text>`;
}

// 絵札は CC0 の元データ(tools/court/)から、枠の内側だけを切り出して使う
function court(name) {
  const source = fs.readFileSync(path.join(__dirname, 'court', `${name}.svg`), 'utf8');
  const start = source.search(/<svg[\s>]/);
  const end = source.indexOf('>', start);
  // 名前空間の宣言は残し、大きさと切り出し範囲を差し替える
  const namespaces = (source.slice(start, end).match(/xmlns(:\w+)?="[^"]*"/g) || []).join(' ');
  const body = source.slice(end + 1).replace(/<metadata[\s\S]*?<\/metadata>/, '');
  return `<svg ${namespaces} x="43" y="44" width="164" height="262" viewBox="28 28 304 484" overflow="hidden">${body}`;
}

function joker(color) {
  const letters = [...'JOKER'].map((c, i) => `<text x="26" y="${36 + i * 25}" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="24" fill="${color}">${c}</text>`).join('');
  const other = color === RED ? '#1f4e9c' : '#777';
  const hat = `<g stroke="${BLACK}" stroke-width="2" stroke-linejoin="round">`
    + `<path d="M90 170Q54 150 58 106Q82 118 104 142Z" fill="${color}"/><path d="M160 170Q196 150 192 106Q168 118 146 142Z" fill="${other}"/>`
    + `<path d="M98 166Q96 106 125 70Q154 106 152 166Z" fill="#f4c430"/>`
    + '<circle cx="58" cy="106" r="8" fill="#f4c430"/><circle cx="192" cy="106" r="8" fill="#f4c430"/><circle cx="125" cy="70" r="8" fill="#fff"/>'
    + '<path d="M97 168Q125 156 153 168Q154 218 125 228Q96 218 97 168Z" fill="#fbe3c8"/>'
    + '<path d="M106 184q7-7 14 0M130 184q7-7 14 0" fill="none"/>'
    + `<path d="M105 199Q125 222 145 199Q125 210 105 199Z" fill="${RED}"/><circle cx="125" cy="194" r="6" fill="${RED}"/>`
    + `<path d="M76 262L96 226L110 246L125 224L140 246L154 226L174 262L146 252L125 276L104 252Z" fill="${color}"/></g>`;
  return `${letters}<g transform="rotate(180 125 175)">${letters}</g><g transform="translate(0 4)">${hat}</g>`;
}

function back() {
  return '<defs><pattern id="p" width="18" height="18" patternUnits="userSpaceOnUse">'
    + '<path d="M0 9L9 0L18 9L9 18Z" fill="none" stroke="#fff" stroke-width="1.2"/><circle cx="9" cy="9" r="2.2" fill="#fff"/></pattern></defs>'
    + `<rect x="12" y="12" width="226" height="326" rx="8" fill="${RED}"/><rect x="18" y="18" width="214" height="314" rx="5" fill="url(#p)" stroke="#fff" stroke-width="3"/>`
    + `<circle cx="125" cy="175" r="58" fill="${RED}" stroke="#fff" stroke-width="4"/>`
    // くもの巣の模様
    + '<g fill="none" stroke="#fff" stroke-width="1.6">'
    + Array.from({ length: 8 }, (_, i) => `<path d="M125 175V123" transform="rotate(${i * 45} 125 175)"/>`
      + [18, 33, 48].map((r) => `<path d="M125 ${175 - r}Q${125 + r * 0.25} ${175 - r * 0.65} ${(125 + r * 0.707).toFixed(1)} ${(175 - r * 0.707).toFixed(1)}" transform="rotate(${i * 45} 125 175)"/>`).join('')).join('')
    + '</g>';
}

fs.mkdirSync(path.join(out, 'game'), { recursive: true });
// ゲーム用: 上段の数字は画面側で大きく描くので、中央の絵だけにする
const writeArt = (name, body) => fs.writeFileSync(path.join(out, 'game', `${name}.svg`),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="39 44 172 262" width="172" height="262">${body}</svg>\n`);
const write = (name, body) => fs.writeFileSync(path.join(out, `${name}.svg`), svg(body));

NAMES.forEach((name, suit) => {
  for (let rank = 1; rank <= 13; rank++) {
    const body = rank === 1 ? ace(suit) : rank <= 10 ? pips(suit, rank) : court(`${name}-${rank}`);
    const file = `${name}-${String(rank).padStart(2, '0')}`;
    write(file, body + index(suit, rank));
    writeArt(file, body);
  }
});
write('joker-black', joker(colorOf(0)));
write('joker-red', joker(colorOf(1)));
write('back', back());
console.log(`${fs.readdirSync(out).length - 1} cards, ${fs.readdirSync(path.join(out, 'game')).length} game art`);
