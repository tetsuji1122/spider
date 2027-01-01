'use strict';

const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file));
// 改行コードの違いで値が変わらないようにする
const text = (file) => read(file).toString('utf8').replace(/\r\n/g, '\n');

const sw = text('sw.js');
const assets = Array.from(vm.runInNewContext(`${sw}\n;ASSETS`, { self: { addEventListener() {} } }));
const VERSION_LINE = /^const VERSION = '([^']*)';$/m;

// 配信ファイル全部と sw.js 自身(VERSION の行を除く)の内容から決める
function expectedVersion() {
  const hash = crypto.createHash('sha256');
  hash.update(sw.replace(VERSION_LINE, ''));
  assets.filter((file) => file !== './').forEach((file) => {
    hash.update(`\0${file}\0`);
    hash.update(file.endsWith('.png') ? read(file) : text(file));
  });
  return hash.digest('hex').slice(0, 12);
}

test('sw.js の VERSION が配信ファイルの内容と一致する', () => {
  const match = sw.match(VERSION_LINE);
  assert.ok(match, "sw.js に const VERSION = '...'; の行が必要です");
  const expected = expectedVersion();
  assert.ok(
    match[1] === expected,
    `ファイルが変更されています。sw.js の VERSION を次の値にしてください:\n\n  const VERSION = '${expected}';\n`,
  );
});

test('画面が使うファイルはすべてキャッシュ対象になっている', () => {
  const linked = [...text('index.html').matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]);
  const icons = JSON.parse(text('manifest.webmanifest')).icons.map((icon) => icon.src);
  assert.ok(linked.length && icons.length);
  [...linked, ...icons, 'index.html', './'].forEach((file) => {
    assert.ok(assets.includes(file), `sw.js の ASSETS に ${file} を追加してください`);
  });
});

test('カードの絵柄はすべて存在し、キャッシュ対象になっている', () => {
  const art = fs.readdirSync(path.join(root, 'cards'))
    .filter((file) => /^(spade|heart|club|diamond)-/.test(file)).map((file) => `cards/${file}`);
  assert.strictEqual(art.length, 52);
  [...art, 'cards/back.svg'].forEach((file) => assert.ok(assets.includes(file), `sw.js の ASSETS に ${file} を追加してください`));
});
