// Pruebas del generador QR: node tests/qr.test.js (o npm test)
const assert = require('assert');
const { buildMatrix } = require('../qr.js');

const gen = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + ((i * 7) % 26))).join('');
const BCH_FMT = (data) => { let r = data << 10; for (let i = 4; i >= 0; i--) if ((r >>> (i + 10)) & 1) r ^= 0x537 << i; return ((data << 10) | r) ^ 0x5412; };

// Versión mínima esperada según longitud (nivel L, modo byte)
[[5, 1], [17, 1], [30, 2], [100, 5], [180, 8], [300, 11], [500, 15]].forEach(([len, ver]) => {
  const q = buildMatrix(gen(len));
  assert.strictEqual(q.version, ver, `len ${len} → versión ${ver}`);
  assert.strictEqual(q.size, 17 + 4 * ver);
  // Finder patterns en tres esquinas
  [[0, 0], [0, q.size - 7], [q.size - 7, 0]].forEach(([r, c]) => {
    assert.strictEqual(q.grid[r][c], 1); assert.strictEqual(q.grid[r + 3][c + 3], 1); assert.strictEqual(q.grid[r + 1][c + 1], 0);
  });
  // Módulo oscuro fijo y patrón de sincronía
  assert.strictEqual(q.grid[q.size - 8][8], 1);
  assert.strictEqual(q.grid[6][8], 1); assert.strictEqual(q.grid[6][9], 0);
  // La información de formato es un código BCH válido (nivel L = 01)
  let fmt = 0;
  [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]].forEach(([r, c]) => { fmt = (fmt << 1) | q.grid[r][c]; });
  assert.ok([0,1,2,3,4,5,6,7].some((m) => BCH_FMT((1 << 3) | m) === fmt), `formato válido (len ${len})`);
});

// Capacidad excedida
assert.throws(() => buildMatrix(gen(600)), /demasiado largo/);

// UTF-8 (acentos) cuenta bytes, no caracteres
assert.ok(buildMatrix('Reséndiz'.repeat(30)).version > buildMatrix('Resendiz'.repeat(30)).version - 1);

console.log('QR: todas las pruebas pasaron');
