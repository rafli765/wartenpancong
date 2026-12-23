"use strict";

/**
 * Generator QR Code mandiri (ISO/IEC 18004, Byte mode, ECC Level M)
 * untuk merender payload QRIS menjadi <canvas> yang rapi dan dapat dipindai.
 */
(function (global) {
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Array(data.length + ecCount).fill(0);
    for (let i = 0; i < data.length; i++) res[i] = data[i];
    for (let i = 0; i < data.length; i++) {
      const factor = res[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return res.slice(data.length);
  }

  // Tabel kapasitas & blok ECC Level M (versi 1..12)
  const VERSIONS_M = [
    null,
    { total: 26, ecPerBlock: 10, blocks: [[1, 16]] },
    { total: 44, ecPerBlock: 16, blocks: [[1, 28]] },
    { total: 70, ecPerBlock: 26, blocks: [[1, 44]] },
    { total: 100, ecPerBlock: 18, blocks: [[2, 32]] },
    { total: 134, ecPerBlock: 24, blocks: [[2, 43]] },
    { total: 172, ecPerBlock: 16, blocks: [[4, 27]] },
    { total: 196, ecPerBlock: 18, blocks: [[4, 31]] },
    { total: 242, ecPerBlock: 22, blocks: [[2, 38], [2, 39]] },
    { total: 292, ecPerBlock: 22, blocks: [[3, 36], [2, 37]] },
    { total: 346, ecPerBlock: 26, blocks: [[4, 43], [1, 44]] },
    { total: 404, ecPerBlock: 30, blocks: [[1, 50], [4, 51]] },
    { total: 466, ecPerBlock: 22, blocks: [[6, 36], [2, 37]] },
  ];

  const ALIGNMENT_POSITIONS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
    11: [6, 30, 54],
    12: [6, 32, 58],
  };

  function encodeBytes(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let version = 1;
    while (version < VERSIONS_M.length) {
      const spec = VERSIONS_M[version];
      const dataCap = spec.blocks.reduce((s, [c, k]) => s + c * k, 0);
      const countBits = version >= 10 ? 16 : 8;
      const neededBits = 4 + countBits + bytes.length * 8;
      if (neededBits <= dataCap * 8) break;
      version++;
    }
    if (version >= VERSIONS_M.length) {
      throw new Error("Data QRIS terlalu panjang.");
    }

    const spec = VERSIONS_M[version];
    const dataCap = spec.blocks.reduce((s, [c, k]) => s + c * k, 0);
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    pushBits(0b0100, 4); // Mode Byte
    pushBits(bytes.length, version >= 10 ? 16 : 8);
    bytes.forEach((b) => pushBits(b, 8));

    const maxBits = dataCap * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx++;
    }

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }

    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    spec.blocks.forEach(([count, len]) => {
      for (let b = 0; b < count; b++) {
        const slice = codewords.slice(offset, offset + len);
        offset += len;
        dataBlocks.push(slice);
        ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
      }
    });

    const interleaved = [];
    const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      dataBlocks.forEach((b) => {
        if (i < b.length) interleaved.push(b[i]);
      });
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
      ecBlocks.forEach((b) => interleaved.push(b[i]));
    }

    return { version, codewords: interleaved };
  }

  function createMatrix(version, codewords) {
    const size = version * 4 + 17;
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const reserved = Array.from({ length: size }, () => new Uint8Array(size));

    function setModule(r, c, val, isFunc = true) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      grid[r][c] = val ? 1 : 0;
      if (isFunc) reserved[r][c] = 1;
    }

    function placeFinder(r0, c0) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r;
          const cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const on =
            r >= 0 &&
            r <= 6 &&
            c >= 0 &&
            c <= 6 &&
            (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setModule(rr, cc, on, true);
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setModule(6, i, i % 2 === 0, true);
      setModule(i, 6, i % 2 === 0, true);
    }

    // Alignment patterns
    const pos = ALIGNMENT_POSITIONS[version] || [];
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const rCenter = pos[i];
        const cCenter = pos[j];
        if (
          (rCenter === 6 && cCenter === 6) ||
          (rCenter === 6 && cCenter === size - 7) ||
          (rCenter === size - 7 && cCenter === 6)
        ) {
          continue;
        }
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const on =
              Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
            setModule(rCenter + r, cCenter + c, on, true);
          }
        }
      }
    }

    // Reserve format info + dark module
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        reserved[8][i] = 1;
        reserved[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      reserved[8][size - 1 - i] = 1;
      reserved[size - 1 - i][8] = 1;
    }
    setModule(size - 8, 8, 1, true);

    // Reserve version info (>= 7)
    if (version >= 7) {
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 3; j++) {
          reserved[i][size - 11 + j] = 1;
          reserved[size - 11 + j][i] = 1;
        }
      }
    }

    // Place data bits
    const bitStream = [];
    codewords.forEach((b) => {
      for (let i = 7; i >= 0; i--) bitStream.push((b >> i) & 1);
    });

    let bitIdx = 0;
    let dir = -1;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const row = dir === -1 ? size - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!reserved[row][c]) {
            const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
            grid[row][c] = bit;
          }
        }
      }
      dir *= -1;
    }

    // Apply mask 0 ((r + c) % 2 === 0) & format info for ECC M (00), mask 0 (000) => 101010000010010
    const maskId = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r][c] && (r + c) % 2 === 0) {
          grid[r][c] ^= 1;
        }
      }
    }

    const formatBits = formatInfoBits(0, maskId); // ECC M = 0
    for (let i = 0; i < 6; i++) setModule(8, i, (formatBits >> (14 - i)) & 1, true);
    setModule(8, 7, (formatBits >> 8) & 1, true);
    setModule(8, 8, (formatBits >> 7) & 1, true);
    setModule(7, 8, (formatBits >> 6) & 1, true);
    for (let i = 0; i < 6; i++) setModule(5 - i, 8, (formatBits >> (5 - i)) & 1, true);

    for (let i = 0; i < 8; i++) setModule(8, size - 1 - i, (formatBits >> i) & 1, true);
    for (let i = 0; i < 7; i++) setModule(size - 7 + i, 8, (formatBits >> (14 - i)) & 1, true);

    if (version >= 7) {
      const verBits = versionInfoBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = (verBits >> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setModule(r, c, bit, true);
        setModule(c, r, bit, true);
      }
    }

    return grid;
  }

  function formatInfoBits(ecLevelM, mask) {
    const data = (ecLevelM << 3) | mask;
    let d = data << 10;
    const gen = 0b10100110111;
    for (let i = 14; i >= 10; i--) {
      if ((d >> i) & 1) d ^= gen << (i - 10);
    }
    return ((data << 10) | d) ^ 0b101010000010010;
  }

  function versionInfoBits(version) {
    let d = version << 12;
    const gen = 0b1111100100101;
    for (let i = 17; i >= 12; i--) {
      if ((d >> i) & 1) d ^= gen << (i - 12);
    }
    return (version << 12) | d;
  }

  function renderToCanvas(canvas, text, options = {}) {
    if (!canvas) return;
    const { version, codewords } = encodeBytes(text);
    const grid = createMatrix(version, codewords);
    const size = grid.length;
    const quiet = 3;
    const targetSize = options.size || 220;
    const scale = Math.max(3, Math.floor(targetSize / (size + quiet * 2)));
    const canvasSize = (size + quiet * 2) * scale;

    canvas.width = canvasSize;
    canvas.height = canvasSize;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    ctx.fillStyle = options.color || "#111c14";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 1) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
  }

  global.PancongQR = { renderToCanvas };
})(window);
