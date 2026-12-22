// The monitor's picture: a 104 x 78 pixel canvas drawn from scratch every tick.
export const W = 104, H = 78;
export const BUTTON = { x: 7, y: 24, w: 90, h: 28 };

const FONT = {
  A:'01110 10001 10001 11111 10001 10001 10001', B:'11110 10001 10001 11110 10001 10001 11110',
  C:'01111 10000 10000 10000 10000 10000 01111', D:'11110 10001 10001 10001 10001 10001 11110',
  E:'11111 10000 10000 11110 10000 10000 11111', F:'11111 10000 10000 11110 10000 10000 10000',
  G:'01111 10000 10000 10011 10001 10001 01111', H:'10001 10001 10001 11111 10001 10001 10001',
  I:'11111 00100 00100 00100 00100 00100 11111', J:'00111 00010 00010 00010 00010 10010 01100',
  K:'10001 10010 10100 11000 10100 10010 10001', L:'10000 10000 10000 10000 10000 10000 11111',
  M:'10001 11011 10101 10101 10001 10001 10001', N:'10001 11001 10101 10101 10011 10001 10001',
  O:'01110 10001 10001 10001 10001 10001 01110', P:'11110 10001 10001 11110 10000 10000 10000',
  Q:'01110 10001 10001 10001 10101 10010 01101', R:'11110 10001 10001 11110 10100 10010 10001',
  S:'01111 10000 10000 01110 00001 00001 11110', T:'11111 00100 00100 00100 00100 00100 00100',
  U:'10001 10001 10001 10001 10001 10001 01110', V:'10001 10001 10001 10001 10001 01010 00100',
  W:'10001 10001 10001 10101 10101 11011 10001', X:'10001 10001 01010 00100 01010 10001 10001',
  Y:'10001 10001 01010 00100 00100 00100 00100', Z:'11111 00001 00010 00100 01000 10000 11111',
  0:'01110 10001 10011 10101 11001 10001 01110', 1:'00100 01100 00100 00100 00100 00100 01110',
  2:'01110 10001 00001 00110 01000 10000 11111', 3:'11110 00001 00001 01110 00001 00001 11110',
  4:'10010 10010 10010 11111 00010 00010 00010', 5:'11111 10000 11110 00001 00001 10001 01110',
  6:'01110 10000 11110 10001 10001 10001 01110', 7:'11111 00001 00010 00100 01000 01000 01000',
  8:'01110 10001 10001 01110 10001 10001 01110', 9:'01110 10001 10001 01111 00001 00001 01110',
  '.':'00000 00000 00000 00000 00000 01100 01100', '-':'00000 00000 00000 11111 00000 00000 00000',
  '>':'01000 00100 00010 00001 00010 00100 01000', '_':'00000 00000 00000 00000 00000 00000 11111',
  '!':'00100 00100 00100 00100 00100 00000 00100', ' ':'0 0 0 0 0 0 0',
};
const GLYPH = Object.fromEntries(Object.entries(FONT).map(([k, v]) => [k, v.split(' ')]));

const ARROW = [
  'X.........', 'XX........', 'XoX.......', 'XooX......', 'XoooX.....', 'XooooX....',
  'XoooooX...', 'XooooooX..', 'XoooXXXX..', 'XoXooX....', 'XX.XooX...', '....XX....',
];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const C = {
  bg: '#0d182c', dot: '#122138', teal: '#2ec4b6', tealDim: '#1d4a58', ink: '#082230', text: '#78ecd6', dim: '#1f4f5c',
  gold: '#ffc43c', white: '#f0f0dc', red: '#ff5c3c',
  on:      { face: '#ffa81c', hi: '#ffe282', lo: '#c4520e', text: '#421406' },
  hover:   { face: '#ffbe4a', hi: '#fff0ae', lo: '#e0660f', text: '#421406' },
  off:     { face: '#321c16', hi: '#68381a', lo: '#221210', text: '#be6624' },
  pressed: { face: '#ff5c28', hi: '#962814', lo: '#ff9650', text: '#fff0c8' },
};

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < 5; i++) rnd();
// Stars only sit in the empty bands, never behind the button or the caption.
const BANDS = [[15, 6], [54, 4], [67, 2], [71, 3]];
const STARS = Array.from({ length: 30 }, (_, i) => {
  const [top, tall] = BANDS[i % 4];
  return { x: 6 + (rnd() * 92 | 0), y: top + (rnd() * tall | 0), p: rnd() * 6.28, s: 0.6 + rnd() * 1.4 };
});

export function createScreen() {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: false });
  const px = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };

  function text(str, x, y, color, scale = 1) {
    g.fillStyle = color;
    for (const ch of str) {
      const rows = GLYPH[ch] || GLYPH[' '];
      rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '1') g.fillRect(x + i * scale, y + j * scale, scale, scale); });
      x += 6 * scale;
    }
  }
  const centred = (s, y, c) => text(s, Math.round((W - (s.length * 6 - 1)) / 2), y, c);

  function glow(strength) {
    const { x, y, w, h } = BUTTON, R = 4;
    for (let j = y - R; j < y + h + R; j++) for (let i = x - R; i < x + w + R; i++) {
      const dx = Math.max(x - i, 0, i - (x + w - 1)), dy = Math.max(y - j, 0, j - (y + h - 1));
      const d = Math.max(dx, dy);
      if (!d || i < 4 || i > 99) continue;
      const v = (1 - d / (R + 0.6)) * strength;
      if (v > (BAYER[(i & 3) + (j & 3) * 4] + 0.5) / 16) px(d < 2 ? '#c86818' : d < 3 ? '#82421c' : '#542c22', i, j);
    }
  }

  function button(state) {
    const c = C[state], { x, y, w } = BUTTON, h = BUTTON.h, down = state === 'pressed' ? 1 : 0;
    if (state !== 'off') glow(state === 'hover' ? 1 : 0.82);
    if (!down) px('#060a14', x + 2, y + h, w - 2, 2);
    const yy = y + down;
    px(c.face, x, yy, w, h);
    px(c.hi, x, yy, w, 2); px(c.hi, x, yy, 2, h);
    px(c.lo, x + 1, yy + h - 2, w - 1, 2); px(c.lo, x + w - 2, yy + 1, 2, h - 1);
    text('READ ME', x + 4, yy + 7, c.text, 2);
  }

  /** s: { t, power 0..1, mode:'idle'|'loading'|'typing', button, cursor:{x,y}|null, load 0..1, typed, blinkText } */
  function draw(s) {
    px('#01030b', 0, 0, W, H);
    if (s.power <= 0) return;
    if (s.power < 1) {
      // CRT switch-on: a line that opens into a picture
      const h = Math.max(1, Math.round(H * Math.pow(s.power, 3)));
      const w = Math.round(W * Math.min(1, s.power * 2.5));
      px('#bff8ee', (W - w) / 2, (H - h) / 2, w, h);
      return;
    }
    px(C.bg, 0, 0, W, H);
    g.fillStyle = C.dot;
    for (let j = 0; j < H; j++) for (let i = (j + 1) & 1; i < W; i += 2) g.fillRect(i, j, 1, 1);
    for (const p of STARS) {
      const v = Math.sin(s.t * p.s + p.p);
      if (v > -0.1) px(v > 0.55 ? '#78ecd6' : '#2a5a68', p.x, p.y);
    }
    // window frame and title bar
    px(C.teal, 3, 3, 98, 11);
    px(C.teal, 3, 3, 1, 72); px(C.teal, 100, 3, 1, 72); px(C.teal, 3, 74, 98, 1);
    text('README.TXT', 7, 5, C.ink);
    [[81, C.gold], [88, C.white], [95, C.red]].forEach(([x, c]) => { px(C.ink, x - 1, 6, 5, 5); px(c, x, 7, 3, 3); });

    button(s.button);

    if (s.mode === 'loading') {
      centred('LOADING', 59, C.text);
      px(C.tealDim, 31, 69, 42, 1);
      px(C.gold, 31, 69, Math.round(42 * s.load), 1);
    } else if (s.typed) {
      const str = '>' + s.typed.slice(-13) + (Math.floor(s.t * 2.5) % 2 ? '_' : ' ');
      text(str, 9, 59, C.text);
    } else {
      centred('CLICK TO OPEN', 59, s.dimText ? C.dim : C.text);
    }
    if (s.cursor) {
      const cx = Math.round(s.cursor.x), cy = Math.round(s.cursor.y);
      ARROW.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') px(r[i] === 'X' ? '#1a0a10' : '#f4f1ea', cx + i, cy + j); });
    }
  }
  return { canvas, draw };
}
export const overButton = (c) => c && c.x >= BUTTON.x && c.x < BUTTON.x + BUTTON.w && c.y >= BUTTON.y && c.y < BUTTON.y + BUTTON.h;
