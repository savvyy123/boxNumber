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

// 打った数字の表示：Haas Grot Disp R Trial 65 Medium 24px の字形を1文字ずつ SVG にしたもの（assets/type/）。
// 字の幅とカーニング（前の字との詰め）は、フォントの値をそのまま写したもの（px）
const GLYPH_PAD = 4;    // 1文字の SVG の左右の余白
const ADVANCE = {
  '0': 15.168, '1': 9.408, '2': 13.128, '3': 13.608, '4': 14.28, '5': 13.872,
  '6': 14.256, '7': 12.72, '8': 14.328, '9': 14.328, ',': 5.232,
};
const KERN = {
  '01': -0.24, '02': -0.12, '05': -0.12, '07': -0.6, '08': -0.12, '09': -0.12, '0,': -0.48, '21': 0.12, '22': 0.12,
  '24': -0.36, '29': 0.12, '37': -0.36, '41': -0.6, '42': -0.12, '44': 0.12, '47': -0.36, '48': 0.12, '51': -0.48,
  '52': -0.12, '57': -0.24, '59': -0.12, '62': -0.24, '67': -0.24, '69': -0.12, '6,': -0.12, '70': -0.36, '72': -0.12,
  '73': -0.24, '74': -1.44, '75': -0.48, '76': -0.36, '77': 0.36, '78': -0.12, '79': -0.12, '7,': -1.56, '80': -0.12,
  '81': -0.24, '82': -0.12, '84': 0.12, '86': -0.12, '87': -0.24, '88': 0.12, '89': -0.12, '92': -0.24, '97': -0.36,
  '9,': -0.24, ',0': -0.48, ',1': -2.16, ',4': -0.36, ',6': -0.6, ',7': -0.6, ',9': -0.36,
};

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

// 打った数字を、1文字ずつの SVG で並べる。並べた幅（＝カーソルの位置）を返す
function drawDigits(text) {
  let x = 0;
  const imgs = [...text].map((ch, i) => {
    if (i > 0) x += ADVANCE[text[i - 1]] + (KERN[text[i - 1] + ch] || 0);
    const img = document.createElement('img');
    img.src = `assets/type/${ch === ',' ? 'comma' : `digit-${ch}`}.svg`;
    img.alt = '';
    img.style.left = `${x - GLYPH_PAD}px`;
    return img;
  });
  digitsText.replaceChildren(...imgs);
  const width = text ? x + ADVANCE[text[text.length - 1]] : 0;
  digitsText.style.width = `${width}px`;
  return width;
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
  const width = drawDigits((value.match(/.{1,3}/g) || []).join(','));
  board.style.setProperty('--cursor-x', `${width}px`);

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
function fit() {
  const s = Math.min(window.innerWidth / 1440, window.innerHeight / 1024);
  board.style.setProperty('--scale', s);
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

fit();
update();
input.focus();
syncFocus();
