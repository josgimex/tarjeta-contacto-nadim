/**
 * Generador de códigos QR (ISO/IEC 18004) sin dependencias.
 * Modo Byte, corrección de errores nivel L, versiones 1–15 (hasta 520 bytes aprox.).
 * Incluye zona silenciosa (quiet zone) de 4 módulos.
 *
 * Uso: renderQRCodeCanvas('texto', { size: 624, darkColor: '#222F38', lightColor: '#FFFFFF' })
 */
(function (root) {
  'use strict';

  // [versión, bytes de datos, ECC por bloque, bloques G1, datos G1, bloques G2, datos G2, centros de alineación]
  var VERSIONS = [
    null,
    [1, 19, 7, 1, 19, 0, 0, []],
    [2, 34, 10, 1, 34, 0, 0, [6, 18]],
    [3, 55, 15, 1, 55, 0, 0, [6, 22]],
    [4, 80, 20, 1, 80, 0, 0, [6, 26]],
    [5, 108, 26, 1, 108, 0, 0, [6, 30]],
    [6, 136, 18, 2, 68, 0, 0, [6, 34]],
    [7, 156, 20, 2, 78, 0, 0, [6, 22, 38]],
    [8, 194, 24, 2, 97, 0, 0, [6, 24, 42]],
    [9, 232, 30, 2, 116, 0, 0, [6, 26, 46]],
    [10, 274, 18, 2, 68, 2, 69, [6, 28, 50]],
    [11, 324, 20, 4, 81, 0, 0, [6, 30, 54]],
    [12, 370, 24, 2, 92, 2, 93, [6, 32, 58]],
    [13, 428, 26, 4, 107, 0, 0, [6, 34, 62]],
    [14, 461, 30, 3, 115, 1, 116, [6, 26, 46, 66]],
    [15, 523, 22, 5, 87, 1, 88, [6, 26, 48, 70]]
  ];

  /** Devuelve la matriz de módulos (array de Uint8Array, 1 = oscuro) y su tamaño. */
  function buildMatrix(text) {
    var bytes = Array.from(new TextEncoder().encode(text));
    var spec = null;
    for (var v = 1; v < VERSIONS.length; v++) {
      var countBits = v <= 9 ? 8 : 16;
      if (4 + countBits + bytes.length * 8 <= VERSIONS[v][1] * 8) { spec = VERSIONS[v]; break; }
    }
    if (!spec) throw new Error('Texto demasiado largo para QR');

    var version = spec[0], totalDataBytes = spec[1], eccPerBlock = spec[2];
    var g1Blocks = spec[3], g1Data = spec[4], g2Blocks = spec[5], g2Data = spec[6], alignCenters = spec[7];
    var size = version * 4 + 17;

    // 1. Codificación en modo Byte
    var bits = [];
    function pushBits(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    pushBits(4, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    bytes.forEach(function (b) { pushBits(b, 8); });
    pushBits(0, Math.min(4, totalDataBytes * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    var dataCodewords = [];
    for (var i = 0; i < bits.length; i += 8) {
      var byte = 0;
      for (var j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      dataCodewords.push(byte);
    }
    for (var p = 0; dataCodewords.length < totalDataBytes; p++) dataCodewords.push(p & 1 ? 0x11 : 0xEC);

    // 2. GF(256) + Reed-Solomon
    var EXP = new Uint8Array(512), LOG = new Uint8Array(256), x = 1;
    for (var e = 0; e < 255; e++) { EXP[e] = x; LOG[x] = e; x = (x << 1) ^ (x & 0x80 ? 0x11D : 0); }
    for (var e2 = 255; e2 < 512; e2++) EXP[e2] = EXP[e2 - 255];
    var gfMul = function (a, b) { return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]; };

    var gen = [1];
    for (var g = 0; g < eccPerBlock; g++) {
      var next = new Array(gen.length + 1).fill(0);
      for (var k = 0; k < gen.length; k++) { next[k] ^= gen[k]; next[k + 1] ^= gfMul(gen[k], EXP[g]); }
      gen = next;
    }
    function computeECC(block) {
      var msg = block.concat(new Array(eccPerBlock).fill(0));
      for (var a = 0; a < block.length; a++) {
        var f = msg[a];
        if (f !== 0) for (var b = 0; b < gen.length; b++) msg[a + b] ^= gfMul(gen[b], f);
      }
      return msg.slice(block.length);
    }

    var dataBlocks = [], eccBlocks = [], offset = 0;
    function addBlocks(count, len) {
      for (var b = 0; b < count; b++) {
        var blk = dataCodewords.slice(offset, offset + len);
        offset += len;
        dataBlocks.push(blk);
        eccBlocks.push(computeECC(blk));
      }
    }
    addBlocks(g1Blocks, g1Data);
    addBlocks(g2Blocks, g2Data);

    var finalCodewords = [], maxDataLen = Math.max(g1Data, g2Data);
    for (var d = 0; d < maxDataLen; d++)
      for (var bl = 0; bl < dataBlocks.length; bl++) if (d < dataBlocks[bl].length) finalCodewords.push(dataBlocks[bl][d]);
    for (var ec = 0; ec < eccPerBlock; ec++)
      for (var bk = 0; bk < eccBlocks.length; bk++) finalCodewords.push(eccBlocks[bk][ec]);

    // 3. Patrones funcionales
    var modules = Array.from({ length: size }, function () { return new Uint8Array(size); });
    var isFunction = Array.from({ length: size }, function () { return new Uint8Array(size); });
    function setFunc(r, c, val) {
      if (r >= 0 && r < size && c >= 0 && c < size) { modules[r][c] = val ? 1 : 0; isFunction[r][c] = 1; }
    }
    function drawFinder(row, col) {
      for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) {
        var inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        var inBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        var inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(row + dr, col + dc, inOuter && (inBorder || inCore));
      }
    }
    drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);

    alignCenters.forEach(function (r) {
      alignCenters.forEach(function (c) {
        if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 8) || (r >= size - 8 && c <= 8)) return;
        for (var dr = -2; dr <= 2; dr++) for (var dc = -2; dc <= 2; dc++)
          setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      });
    });
    for (var t = 8; t < size - 8; t++) { setFunc(6, t, t % 2 === 0); setFunc(t, 6, t % 2 === 0); }
    setFunc(size - 8, 8, 1); // módulo oscuro fijo

    for (var f = 0; f < 9; f++) if (f !== 6) { isFunction[8][f] = 1; isFunction[f][8] = 1; }
    for (var f2 = 0; f2 < 8; f2++) { isFunction[8][size - 1 - f2] = 1; isFunction[size - 1 - f2][8] = 1; }

    if (version >= 7) {
      var vBits = version << 12;
      for (var vi = 5; vi >= 0; vi--) if ((vBits >>> (vi + 12)) & 1) vBits ^= 0x1F25 << vi;
      var vInfo = (version << 12) | vBits;
      for (var n = 0; n < 18; n++) {
        var bit = (vInfo >>> n) & 1, ra = Math.floor(n / 3), rb = size - 11 + (n % 3);
        setFunc(ra, rb, bit); setFunc(rb, ra, bit);
      }
    }

    // 4. Colocación en zigzag
    var stream = [];
    finalCodewords.forEach(function (cw) { for (var s = 7; s >= 0; s--) stream.push((cw >>> s) & 1); });
    var bitIdx = 0, upward = true;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var step = 0; step < size; step++) {
        var r = upward ? size - 1 - step : step;
        for (var dx = 0; dx < 2; dx++) {
          var c = right - dx;
          if (!isFunction[r][c]) modules[r][c] = bitIdx < stream.length ? stream[bitIdx++] : 0;
        }
      }
      upward = !upward;
    }

    // 5. Máscaras
    var maskFns = [
      function (r, c) { return (r + c) % 2 === 0; },
      function (r) { return r % 2 === 0; },
      function (r, c) { return c % 3 === 0; },
      function (r, c) { return (r + c) % 3 === 0; },
      function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; },
      function (r, c) { return ((r * c) % 2) + ((r * c) % 3) === 0; },
      function (r, c) { return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; },
      function (r, c) { return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; }
    ];

    function applyFormat(grid, maskId) {
      var data = (1 << 3) | maskId; // nivel L = 01
      var rem = data << 10;
      for (var i = 4; i >= 0; i--) if ((rem >>> (i + 10)) & 1) rem ^= 0x537 << i;
      var fmt = ((data << 10) | rem) ^ 0x5412;
      var c1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
      var c2 = [[size-1,8],[size-2,8],[size-3,8],[size-4,8],[size-5,8],[size-6,8],[size-7,8],
                [8,size-8],[8,size-7],[8,size-6],[8,size-5],[8,size-4],[8,size-3],[8,size-2],[8,size-1]];
      for (var k = 0; k < 15; k++) {
        var b = (fmt >>> (14 - k)) & 1;
        grid[c1[k][0]][c1[k][1]] = b;
        grid[c2[k][0]][c2[k][1]] = b;
      }
    }

    var P1 = [1,0,1,1,1,0,1,0,0,0,0], P2 = [0,0,0,0,1,0,1,1,1,0,1];
    function finderLike(line) {
      var hits = 0;
      for (var i = 0; i + 11 <= line.length; i++) {
        var a = true, b = true;
        for (var j = 0; j < 11; j++) { if (line[i + j] !== P1[j]) a = false; if (line[i + j] !== P2[j]) b = false; }
        if (a) hits++;
        if (b) hits++;
      }
      return hits;
    }
    function score(grid) {
      var penalty = 0, dark = 0, r, c;
      for (r = 0; r < size; r++) {
        var rc = grid[r][0], rl = 1;
        for (c = 0; c < size; c++) {
          if (grid[r][c]) dark++;
          if (c > 0) {
            if (grid[r][c] === rc) { rl++; if (rl === 5) penalty += 3; else if (rl > 5) penalty += 1; }
            else { rc = grid[r][c]; rl = 1; }
          }
          if (r < size - 1 && c < size - 1) {
            var v = grid[r][c];
            if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) penalty += 3;
          }
        }
        penalty += finderLike(Array.from(grid[r])) * 40;
      }
      for (c = 0; c < size; c++) {
        var cc = grid[0][c], cl = 1, col = [];
        for (r = 0; r < size; r++) {
          col.push(grid[r][c]);
          if (r > 0) {
            if (grid[r][c] === cc) { cl++; if (cl === 5) penalty += 3; else if (cl > 5) penalty += 1; }
            else { cc = grid[r][c]; cl = 1; }
          }
        }
        penalty += finderLike(col) * 40;
      }
      penalty += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
      return penalty;
    }

    var best = null, bestScore = Infinity;
    for (var m = 0; m < 8; m++) {
      var cand = modules.map(function (row, rr) {
        var copy = new Uint8Array(row);
        for (var cx = 0; cx < size; cx++) if (!isFunction[rr][cx] && maskFns[m](rr, cx)) copy[cx] ^= 1;
        return copy;
      });
      applyFormat(cand, m);
      var s = score(cand);
      if (s < bestScore) { bestScore = s; best = cand; }
    }
    return { grid: best, size: size, version: version };
  }

  /** Dibuja el QR en un <canvas> con escala entera y zona silenciosa de 4 módulos. */
  function renderQRCodeCanvas(text, opts) {
    opts = opts || {};
    var pxSize = opts.size || 624;
    var dark = opts.darkColor || '#222F38';
    var light = opts.lightColor || '#FFFFFF';
    var qr = buildMatrix(text);
    var quiet = 4, total = qr.size + quiet * 2;
    var scale = Math.max(4, Math.floor(pxSize / total));
    var px = total * scale;

    var canvas = document.createElement('canvas');
    canvas.width = px; canvas.height = px;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = light; ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = dark;
    for (var r = 0; r < qr.size; r++)
      for (var c = 0; c < qr.size; c++)
        if (qr.grid[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
    return canvas;
  }

  var api = { buildMatrix: buildMatrix, renderQRCodeCanvas: renderQRCodeCanvas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GimexQR = api;
})(typeof window !== 'undefined' ? window : globalThis);
