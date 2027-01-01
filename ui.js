// 描画と操作
(function () {
  'use strict';

  const S = window.Spider;
  const SAVE_KEY = 'spider-solitaire-v1';
  // U+FE0E で絵文字表示を防ぐ
  const SUITS = ['♠', '♥', '♣', '♦'].map((c) => c + '\uFE0E');
  const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUIT_FILES = ['spade', 'heart', 'club', 'diamond']; // SUITS と同じ順
  const DRAG_THRESHOLD = 8;
  const DOUBLE_TAP_MS = 400;

  const $ = (id) => document.getElementById(id);
  const board = $('board');

  let game = null;
  let elapsed = 0;       // ミリ秒
  let lastTick = Date.now();
  let selected = null;   // { col, idx }
  let hint = null;       // action
  let hintIndex = 0;
  let lastTap = null;    // { col, idx, time }
  let press = null;      // 押下中のポインタ
  let metrics = null;

  const isRed = (s) => s === 1 || s === 3;
  const formatTime = (ms) => {
    const t = Math.floor(ms / 1000);
    const h = Math.floor(t / 3600);
    const m = Math.floor(t / 60) % 60;
    const s = String(t % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  };

  // ---------- 保存 ----------
  function save() {
    if (!game) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ game: S.serialize(game), elapsed }));
    } catch (e) { /* 保存できない環境でも遊べるようにする */ }
  }

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY));
      const loaded = data && S.deserialize(data.game);
      if (!loaded) return false;
      game = loaded;
      elapsed = Number(data.elapsed) || 0;
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- タイマー ----------
  const dialogOpen = () => !!document.querySelector('.overlay:not([hidden])');

  // 最初の1手からクリアまで、ダイアログがない間だけ数える
  function addTime() {
    const now = Date.now();
    if (game && (game.log.length || elapsed) && !S.isWon(game.state) && !dialogOpen()) {
      elapsed += now - lastTick;
    }
    lastTick = now;
    $('time').textContent = formatTime(elapsed);
  }

  function tick() {
    if (!document.hidden) addTime();
  }

  // ---------- 描画 ----------
  function measure() {
    const W = board.clientWidth;
    const H = board.clientHeight;
    const gap = Math.max(3, Math.min(12, W * 0.008));
    const cw = Math.floor(Math.min((W - gap * 11) / S.COLUMNS, (H * 0.32) / 1.4));
    const ch = Math.round(cw * 1.4);
    const left = (W - cw * S.COLUMNS - gap * (S.COLUMNS - 1)) / 2;
    metrics = { cw, ch, gap, left, height: H - 16 };
    document.documentElement.style.setProperty('--cw', `${cw}px`);
    document.documentElement.style.setProperty('--ch', `${ch}px`);
  }

  // 列が画面に収まる重なり幅を返す。まず裏向き、足りなければ表向きを詰める
  function offsets(column) {
    const covered = column.slice(0, -1);
    const nDown = covered.filter((c) => !c.up).length;
    const nUp = covered.length - nDown;
    const room = metrics.height - metrics.ch;
    let down = metrics.ch * 0.11;
    let up = metrics.ch * 0.26;
    if (nDown * down + nUp * up > room) {
      down = Math.max(metrics.ch * 0.045, Math.min(down, (room - nUp * up) / (nDown || 1)));
      if (nUp) up = Math.min(up, (room - nDown * down) / nUp);
    }
    return { down, up };
  }

  // ---------- 絵柄 ----------
  // 読み込めた画像だけを使う。読み込み前・失敗時は文字とCSSの模様のまま
  const artPath = (name) => `img/cards/${name}.png`;
  const loadedArt = new Set();
  const artName = (card) => (card.up
    ? `card_${SUIT_FILES[card.s]}_${String(card.r).padStart(2, '0')}`
    : 'card_back');

  function addArt(el) {
    const img = document.createElement('img');
    img.src = artPath(el.dataset.art);
    img.alt = '';
    el.appendChild(img);
    el.classList.add('art');
  }

  function preloadArt() {
    const names = ['card_back'];
    SUIT_FILES.forEach((_, s) => {
      for (let r = 1; r <= 13; r++) names.push(artName({ s, r, up: true }));
    });
    names.forEach((name) => {
      const img = new Image();
      img.onload = () => {
        loadedArt.add(name);
        // すでに表示しているカードにも反映する
        document.querySelectorAll(`[data-art="${name}"]:not(.art)`).forEach((el) => {
          if (el.id === 'stock') el.classList.add('art');
          else addArt(el);
        });
      };
      img.src = artPath(name);
    });
  }

  function cardElement(card) {
    const el = document.createElement('div');
    el.dataset.art = artName(card);
    if (!card.up) {
      el.className = 'card down';
    } else {
      el.className = isRed(card.s) ? 'card red' : 'card';
      el.innerHTML = `<div class="corner"><span>${RANKS[card.r]}</span><span>${SUITS[card.s]}</span></div>`
        + `<div class="pip">${SUITS[card.s]}</div>`;
    }
    if (loadedArt.has(el.dataset.art)) addArt(el);
    return el;
  }

  function renderBoard() {
    const { cw, gap, left } = metrics;
    const fragment = document.createDocumentFragment();
    game.state.tableau.forEach((column, col) => {
      const colEl = document.createElement('div');
      colEl.className = 'column';
      colEl.dataset.col = col;
      colEl.style.left = `${left + col * (cw + gap)}px`;
      const off = offsets(column);
      let y = 0;
      column.forEach((card, idx) => {
        const el = cardElement(card);
        el.dataset.col = col;
        el.dataset.idx = idx;
        el.style.top = `${y}px`;
        const step = card.up ? off.up : off.down;
        // 重なりが狭いときは、見える範囲に収まるよう文字を小さくする
        if (card.up && idx < column.length - 1 && step < cw * 0.34) {
          el.firstChild.style.fontSize = `${Math.max(11, step * 0.95)}px`;
        }
        if (selected && selected.col === col && idx >= selected.idx) el.classList.add('selected');
        if (hint && hint !== 'deal') {
          if (hint[0] === col && idx >= hint[1]) el.classList.add('hint-from');
          if (hint[2] === col && idx === column.length - 1) el.classList.add('hint-to');
        }
        colEl.appendChild(el);
        y += step;
      });
      if (hint && hint[2] === col && !column.length) colEl.classList.add('hint-to');
      fragment.appendChild(colEl);
    });
    board.replaceChildren(fragment);
  }

  function renderHeader() {
    const { state, log } = game;
    $('moves').textContent = log.length;
    $('time').textContent = formatTime(elapsed);
    $('completed').textContent = `${state.completed.length}/${S.TOTAL_RUNS}`;
    $('btn-undo').disabled = !log.length || S.isWon(state);

    $('foundations').replaceChildren(...Array.from({ length: S.TOTAL_RUNS }, (_, i) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      const s = state.completed[i];
      if (s !== undefined) {
        slot.classList.add('done');
        if (isRed(s)) slot.classList.add('red');
        slot.textContent = SUITS[s];
      }
      return slot;
    }));

    const deals = state.stock.length / S.COLUMNS;
    const stock = $('stock');
    stock.textContent = deals ? `山札 残り${deals}` : '山札なし';
    stock.disabled = !deals;
    stock.dataset.art = 'card_back';
    stock.classList.toggle('art', loadedArt.has('card_back'));
    stock.classList.toggle('empty', !deals);
    stock.classList.toggle('hint-to', hint === 'deal');
  }

  function render() {
    if (!game) return;
    renderHeader();
    measure();
    renderBoard();
  }

  // ---------- 演出 ----------
  let toastTimer = 0;
  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  function showWin() {
    $('win-stats').textContent = `手数 ${game.log.length} ／ 時間 ${formatTime(elapsed)} ／ ${game.suits}スート`;
    $('confetti').replaceChildren(...Array.from({ length: 60 }, (_, i) => {
      const el = document.createElement('span');
      const s = i % 4;
      el.textContent = SUITS[s];
      if (isRed(s)) el.className = 'red';
      el.style.left = `${Math.random() * 100}%`;
      el.style.animationDuration = `${2.5 + Math.random() * 3}s`;
      el.style.animationDelay = `${-Math.random() * 5}s`;
      return el;
    }));
    $('win').hidden = false;
  }

  // ---------- 操作 ----------
  function clearMarks() {
    selected = null;
    hint = null;
    hintIndex = 0;
    lastTap = null;
  }

  function cancelPress() {
    if (press && press.layer) press.layer.remove();
    press = null;
  }

  function perform(action) {
    const before = game.state.completed.length;
    addTime();
    if (!S.play(game, action)) return false;
    clearMarks();
    save();
    render();
    if (S.isWon(game.state)) showWin();
    else if (game.state.completed.length > before) toast(`${game.state.completed.length}組目が完成！`);
    return true;
  }

  function tap(col, idx) {
    const now = Date.now();
    const column = game.state.tableau[col];
    hint = null;

    const isDouble = lastTap && idx !== null && lastTap.col === col && lastTap.idx === idx
      && now - lastTap.time < DOUBLE_TAP_MS;
    if (isDouble) {
      const action = S.findAutoMove(game.state, col, idx);
      selected = null;
      lastTap = null;
      if (!action || !perform(action)) render();
      return;
    }

    if (selected && selected.col !== col && perform([selected.col, selected.idx, col])) return;

    const again = selected && selected.col === col && selected.idx === idx;
    selected = !again && idx !== null && S.isMovableRun(column, idx) ? { col, idx } : null;
    lastTap = idx === null ? null : { col, idx, time: now };
    render();
  }

  function startDrag() {
    const { col, idx } = press;
    selected = null;
    hint = null;
    render();
    const cards = Array.from(board.children[col].children).slice(idx);
    const rect = cards[0].getBoundingClientRect();
    const layer = document.createElement('div');
    layer.id = 'drag';
    const top = parseFloat(cards[0].style.top);
    cards.forEach((card) => {
      const clone = card.cloneNode(true);
      clone.style.top = `${parseFloat(card.style.top) - top}px`;
      layer.appendChild(clone);
      card.classList.add('ghost');
    });
    document.body.appendChild(layer);
    press.layer = layer;
    press.dx = press.x - rect.left;
    press.dy = press.y - rect.top;
  }

  // ドラッグ中のカードに一番大きく重なる、置ける列を返す
  function dropTarget() {
    const r = press.layer.firstChild.getBoundingClientRect();
    if (r.bottom < board.getBoundingClientRect().top) return null;
    let best = null;
    let bestOverlap = 0;
    Array.from(board.children).forEach((colEl, to) => {
      const c = colEl.getBoundingClientRect();
      const overlap = Math.min(r.right, c.right) - Math.max(r.left, c.left);
      if (overlap > bestOverlap && S.canMove(game.state, press.col, press.idx, to)) {
        best = to;
        bestOverlap = overlap;
      }
    });
    return best;
  }

  board.addEventListener('pointerdown', (e) => {
    if (press || e.button !== 0) return;
    const target = e.target.closest('.card, .column');
    if (!target) return;
    const col = Number(target.dataset.col);
    const idx = target.dataset.idx === undefined ? null : Number(target.dataset.idx);
    press = { id: e.pointerId, col, idx, x: e.clientX, y: e.clientY, layer: null, moved: false };
    board.setPointerCapture(e.pointerId);
  });

  board.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_THRESHOLD) {
      press.moved = true;
      if (press.idx !== null && S.isMovableRun(game.state.tableau[press.col], press.idx)) startDrag();
    }
    if (press.layer) {
      press.layer.style.left = `${e.clientX - press.dx}px`;
      press.layer.style.top = `${e.clientY - press.dy}px`;
    }
  });

  board.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const { col, idx, moved, layer } = press;
    if (layer) {
      const to = dropTarget();
      cancelPress();
      lastTap = null;
      if (to === null || !perform([col, idx, to])) render();
    } else {
      cancelPress();
      if (!moved) tap(col, idx);
    }
  });

  board.addEventListener('pointercancel', (e) => {
    if (!press || e.pointerId !== press.id) return;
    cancelPress();
    render();
  });



  $('stock').addEventListener('click', () => {
    cancelPress();
    if (!perform('deal') && game.state.stock.length) toast('空き列があるときは配れません');
  });

  $('btn-undo').addEventListener('click', () => {
    cancelPress();
    addTime();
    if (!S.undo(game)) return;
    clearMarks();
    save();
    render();
  });

  $('btn-hint').addEventListener('click', () => {
    cancelPress();
    if (S.isWon(game.state)) return;
    const hints = S.findHints(game.state);
    selected = null;
    lastTap = null;
    // 押すたびに次の候補を表示する
    hint = hints.length ? hints[hintIndex++ % hints.length] : null;
    if (!hint) toast('動かせる手がありません。「戻す」か「やり直し」を試してください');
    else if (hint === 'deal') toast('山札から配りましょう');
    render();
  });

  function openDialog(id) {
    addTime();
    cancelPress();
    $(id).hidden = false;
  }

  function closeDialogs() {
    document.querySelectorAll('.overlay').forEach((el) => { el.hidden = true; });
    lastTick = Date.now();
  }

  function startGame(next) {
    game = next;
    elapsed = 0;
    clearMarks();
    closeDialogs();
    save();
    render();
  }

  function restartGame() {
    S.restart(game);
    startGame(game);
  }

  function openNewDialog() {
    // ゲームがまだない、またはクリア後はキャンセルできない
    $('new-dialog').querySelector('.cancel').hidden = !game || S.isWon(game.state);
    $('win').hidden = true;
    openDialog('new-dialog');
  }

  $('btn-new').addEventListener('click', openNewDialog);
  $('win-new').addEventListener('click', openNewDialog);
  $('btn-restart').addEventListener('click', () => openDialog('restart-dialog'));
  $('restart-ok').addEventListener('click', restartGame);
  $('win-restart').addEventListener('click', restartGame);
  document.querySelectorAll('.cancel').forEach((el) => el.addEventListener('click', closeDialogs));
  document.querySelectorAll('[data-suits]').forEach((el) => {
    el.addEventListener('click', () => startGame(S.newGame(Number(el.dataset.suits))));
  });

  window.addEventListener('resize', () => {
    cancelPress();
    render();
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      addTime(); // 非表示になる直前までを加算して保存
      save();
    } else {
      lastTick = Date.now();
    }
  });
  window.addEventListener('pagehide', save);
  setInterval(tick, 500);
  setInterval(save, 5000);

  preloadArt();
  if (load()) {
    render();
    if (S.isWon(game.state)) showWin();
  } else {
    openNewDialog();
  }
})();
