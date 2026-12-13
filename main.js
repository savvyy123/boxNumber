// 12桁ロゴシステム：数字を打つと、その場でロゴの箱が出る。
//
// ルール（Figma と同じ数値）
//   12桁を左から3桁ずつ4列に分け、各列の3桁を上から1〜3行目に置く。
//   1桁 = 線だけの箱。箱の幅 = 数字 × 40 − 3、高さ 32、線 4（内側）。0 は箱を置かない（空きマス）。
//   列の中は左揃え。行の間隔 45（箱の上端から次の箱の上端まで）。
//   1列目の左端 = ロゴの左端。2列目以降の左端 = 前の列でいちばん長い箱の右端 ＋ 63。

const UNIT = 40;        // 数字1あたりの幅
const BOX_H = 32;       // 箱の高さ
const ROW = 45;         // 行の間隔
const GAP = 63;         // 列と列の間
const STROKE = 4;       // 線の太さ（箱の内側に引く）
const DIGITS = 12;      // 桁数
const PER_COL = 3;      // 1列の桁数
const LOGO_MAX_W = 1440 - 72 - 40;   // ロゴを置ける幅（左端 72、右の余白 40）。これより広いロゴだけ縮める

const board = document.getElementById('board');
const input = document.getElementById('digits-input');
const digitsText = document.getElementById('digits');
const logo = document.getElementById('logo');
const cursor = document.getElementById('cursor');

// 箱の幅（0 は箱なし）
function boxWidth(d) {
  return d === 0 ? 0 : d * UNIT - 3;
}

// 数字の列から、ロゴの箱（x, y, w）とロゴ全体の幅を求める
function layout(digits) {
  const cols = [];
  for (let i = 0; i < digits.length; i += PER_COL) cols.push(digits.slice(i, i + PER_COL));

  const boxes = [];
  let startX = 0;
  let width = 0;
  cols.forEach((col, c) => {
    const colW = Math.max(...col.map(boxWidth));
    col.forEach((d, r) => {
      if (d !== 0) boxes.push({ x: startX, y: r * ROW, w: boxWidth(d) });
    });
    width = startX + colW;
    if (c < cols.length - 1) startX += colW + GAP;
  });
  return { boxes, width, height: cols.length ? (Math.max(...cols.map(col => col.length)) - 1) * ROW + BOX_H : 0 };
}

// ロゴを SVG で描く
function drawLogo(digits) {
  const { boxes, width, height } = layout(digits);
  const ns = 'http://www.w3.org/2000/svg';
  logo.replaceChildren(...boxes.map(b => {
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', b.x + STROKE / 2);
    rect.setAttribute('y', b.y + STROKE / 2);
    rect.setAttribute('width', b.w - STROKE);
    rect.setAttribute('height', BOX_H - STROKE);   // 線の色と太さは style.css の .logo rect
    return rect;
  }));

  // 3行そろっていない間も、高さは3行分にしておく
  const h = 2 * ROW + BOX_H;
  const scale = width > LOGO_MAX_W ? LOGO_MAX_W / width : 1;
  logo.setAttribute('viewBox', `0 0 ${Math.max(width, 1)} ${h}`);
  logo.setAttribute('width', width * scale);
  logo.setAttribute('height', height ? h * scale : 0);
}

// 入力の文字を、12桁までの半角数字にする（全角数字も受け付ける）
function clean(value) {
  return value
    .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\D/g, '')
    .slice(0, DIGITS);
}

function update() {
  const value = clean(input.value);
  if (input.value !== value) input.value = value;
  input.setSelectionRange(value.length, value.length);   // カーソルはいつも最後

  // 3桁ごとにカンマ（083,668,131,698）
  digitsText.textContent = (value.match(/.{1,3}/g) || []).join(',');
  board.style.setProperty('--cursor-x', `${digitsText.getBoundingClientRect().width / currentScale()}px`);

  drawLogo([...value].map(Number));
}

// 打つたびに点滅をはじめからにする（打っている間はカーソルが出たまま）
function restartBlink() {
  cursor.style.animation = 'none';
  void cursor.offsetWidth;
  cursor.style.animation = '';
}

// 入力欄が選ばれている間だけカーソルを出す（ウィンドウが前面かどうかには関係なく）
function syncFocus() {
  board.classList.toggle('is-focused', document.activeElement === input);
}

// 画面の大きさに合わせて、1440×1024 を拡大縮小する
function currentScale() {
  return parseFloat(getComputedStyle(board).getPropertyValue('--scale')) || 1;
}

function fit() {
  const s = Math.min(window.innerWidth / 1440, window.innerHeight / 1024);
  board.style.setProperty('--scale', s);
  update();
}

input.addEventListener('input', () => {
  update();
  restartBlink();
});
input.addEventListener('focus', syncFocus);
input.addEventListener('blur', syncFocus);
// 矢印キーなどでカーソルを途中に動かさない。キーを押している間も点滅をはじめからにする
input.addEventListener('keydown', restartBlink);
input.addEventListener('keyup', () => input.setSelectionRange(input.value.length, input.value.length));
// 画面のどこを押しても入力できるようにする
document.addEventListener('pointerdown', e => {
  if (e.target !== input) {
    e.preventDefault();
    input.focus();
  }
});
window.addEventListener('resize', fit);

// フォントが読み込まれてから、文字の幅を測ってカーソルを置く
document.fonts.ready.then(fit);
fit();
input.focus();
syncFocus();
