// Procedural canvas textures exported by export.mjs (coins, bills, tags, and crisp in-world signs).
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
function signTex(w, h, bg, border, lines, sub = '') {
  return () => makeCanvas(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const step = sub ? (h * 0.56) / lines.length : (h * 0.72) / lines.length;
    const startY = sub ? h * 0.36 - ((lines.length - 1) * step) / 2 : h * 0.5 - ((lines.length - 1) * step) / 2;
    lines.forEach(([txt, col, sz, bold = true], i) => {
      g.font = `${bold ? '900' : '700'} ${sz}px Arial, sans-serif`;
      g.fillStyle = '#1b1410'; g.fillText(txt, w / 2 + 3, startY + i * step + 3);
      g.fillStyle = col; g.fillText(txt, w / 2, startY + i * step);
    });
    if (sub) {
      g.font = '700 34px Arial, sans-serif';
      g.fillStyle = border;
      g.fillText(sub, w / 2, h * 0.8);
    }
  });
}
export const TEXTURES = {
  coin: () => makeCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#f2c14e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#9e6f18'; g.lineWidth = 18; g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#7c530c'; g.font = '900 130px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 128, 134);
  }),
  bill: () => makeCanvas(256, 128, (g, w, h) => {
    g.fillStyle = '#7ec468'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2d5a27'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#2d5a27'; g.beginPath(); g.arc(128, 64, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d9f2cc'; g.font = '900 44px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 128, 66);
  }),
  tag: () => makeCanvas(256, 112, (g, w, h) => {
    g.fillStyle = '#fff3cf'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2b1f1c'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#b83232'; g.font = '900 46px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LEGAL!', 128, 58);
  }),
  sign_math: signTex(1024, 512, '#1f3b32', '#c89b4b', [['6 OF 44', '#fff5cf', 110], ['= 7,059,052 COMBOS', '#ffd45a', 68]], 'COST $7M  •  JACKPOT $27M'),
  sign_fund: signTex(1024, 384, '#f5ebd1', '#b83232', [["INT'L LOTTO FUND", '#1f2b40', 84], ['2,500 INVESTORS • 30 PRINTERS', '#b83232', 46]]),
  sign_store: signTex(1024, 384, '#fff2c2', '#d9433a', [['LUCKY STOP', '#d9433a', 110], ['VA LOTTERY: $27,036,142', '#1d3c78', 54]]),
  sign_limit: signTex(768, 320, '#ffd43b', '#1c181a', [['TICKET LIMIT:', '#1c181a', 58], ['NONE!!', '#c92a2a', 122]]),
  sign_law: signTex(1024, 512, '#f7f1e3', '#222c44', [['CASE FILE: MANDEL', '#222c44', 72], ['CRIMES FOUND: 0', '#2e7d6f', 82]], 'NEW LAW: BULK BUYING BANNED'),
  sign_check: signTex(1024, 420, '#e8f5e9', '#1b5e20', [['VIRGINIA LOTTERY', '#1b5e20', 54], ['$27,036,142', '#11181c', 118]], 'PAY TO: STEFAN MANDEL'),
};
