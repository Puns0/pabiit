/* ==========================================================================
   Shared SRAM Model — Section 6
   Classic script (no ES modules) exposed as window.SramModel.
   ========================================================================== */
(function () {
  function Cell6T(initialQ) {
    if (initialQ === 0 || initialQ === 1) {
      this.q = initialQ;
      this.unknown = false;
    } else {
      this.q = null;
      this.unknown = true;
    }
  }

  Cell6T.prototype.read = function (wl, blPrecharged) {
    var wordHigh = wl === 1 || wl === true;
    var precharged = blPrecharged === undefined ? true : !!blPrecharged;

    if (this.q === null) {
      return { q: null, qb: null, blDelta: 0, blbDelta: 0 };
    }

    var qb = this.q === 1 ? 0 : 1;
    var blDelta = 0;
    var blbDelta = 0;

    if (wordHigh && precharged) {
      // Side holding 0 discharges its precharged bit line slightly (~100 mV)
      if (this.q === 0) blDelta = -0.1;
      if (qb === 0) blbDelta = -0.1;
    }

    return {
      q: this.q,
      qb: qb,
      blDelta: blDelta,
      blbDelta: blbDelta
    };
  };

  Cell6T.prototype.write = function (wl, bl, blb, drive) {
    var wordHigh = wl === 1 || wl === true;
    var blBit = bl ? 1 : 0;
    var blbBit = blb ? 1 : 0;
    var strength = typeof drive === 'number' ? drive : 1;

    if (!wordHigh) {
      return {
        ok: false,
        reason: 'Word line is low: access transistors are off'
      };
    }

    if (blBit === blbBit) {
      return {
        ok: false,
        reason: 'Bit lines not complementary: not a valid write'
      };
    }

    if (strength < 0.5) {
      return {
        ok: false,
        reason: 'Access transistor too weak: it cannot overpower the pull-up on the node it is pulling low'
      };
    }

    this.q = blBit;
    this.unknown = false;
    return {
      ok: true,
      reason: ''
    };
  };

  Cell6T.prototype.powerOff = function () {
    this.q = null;
    this.unknown = true;
  };

  Cell6T.prototype.powerOn = function () {
    this.q = Math.random() < 0.5 ? 0 : 1;
    this.unknown = true;
  };

  /* Decoder(n): turns n address bits into 2^n one-hot outputs when enabled */
  function Decoder(n) {
    this.n = typeof n === 'number' && n >= 0 ? Math.floor(n) : 0;
    this.size = 1 << this.n;
    this.enable = true;
  }

  Decoder.prototype.outputs = function (addr) {
    var out = new Array(this.size);
    for (var i = 0; i < this.size; i++) {
      out[i] = false;
    }
    if (!this.enable || this.size <= 0) {
      return out;
    }
    var idx = (Number(addr) | 0) & (this.size - 1);
    out[idx] = true;
    return out;
  };

  /* SramArray(addrBits, wordBits): 2^addrBits words of wordBits Cell6T cells */
  var SRAM_PRELOAD_16X4 = [0x5, 0x3, 0x5, 0x2, 0x4, 0x1, 0x4, 0xD, 0, 0, 0, 0, 0, 0, 0, 0];

  function SramArray(addrBits, wordBits) {
    this.addrBits = typeof addrBits === 'number' && addrBits >= 0 ? Math.floor(addrBits) : 4;
    this.wordBits = typeof wordBits === 'number' && wordBits >= 1 ? Math.floor(wordBits) : 4;
    this.numWords = 1 << this.addrBits;
    this.decoder = new Decoder(this.addrBits);
    this.rows = [];
    for (var r = 0; r < this.numWords; r++) {
      var row = [];
      for (var b = 0; b < this.wordBits; b++) {
        row.push(new Cell6T(0));
      }
      this.rows.push(row);
    }
  }

  SramArray.PRELOAD_16X4 = SRAM_PRELOAD_16X4.slice();

  SramArray.prototype.decode = function (addr) {
    this.decoder.enable = true;
    var lines = this.decoder.outputs(addr);
    for (var i = 0; i < lines.length; i++) {
      if (lines[i]) return i;
    }
    return -1;
  };

  SramArray.prototype.getWord = function (addr) {
    var idx = (Number(addr) | 0) & (this.numWords - 1);
    var row = this.rows[idx];
    var val = 0;
    for (var b = 0; b < this.wordBits; b++) {
      var bit = row[b].q === 1 ? 1 : 0;
      val |= (bit << b);
    }
    return val;
  };

  SramArray.prototype.loadWords = function (words) {
    if (!Array.isArray(words)) return;
    var count = Math.min(this.numWords, words.length);
    for (var r = 0; r < count; r++) {
      var val = Number(words[r]) | 0;
      var row = this.rows[r];
      for (var b = 0; b < this.wordBits; b++) {
        var bit = (val >> b) & 1;
        row[b].write(1, bit, bit ? 0 : 1, 1);
      }
    }
  };

  SramArray.prototype.resetPreload = function () {
    var words = new Array(this.numWords);
    for (var i = 0; i < this.numWords; i++) {
      words[i] = i < SRAM_PRELOAD_16X4.length ? SRAM_PRELOAD_16X4[i] : 0;
    }
    this.loadWords(words);
  };

  SramArray.prototype.access = function (opts) {
    var cfg = opts || {};
    var enabled = cfg.cs === 1 || cfg.cs === true;
    this.decoder.enable = enabled;
    if (!enabled) {
      return {
        selectedRow: null,
        dataOut: 'Z',
        wrote: false
      };
    }

    var lines = this.decoder.outputs(cfg.addr);
    var selectedRow = -1;
    for (var i = 0; i < lines.length; i++) {
      if (lines[i]) {
        selectedRow = i;
        break;
      }
    }
    if (selectedRow < 0) {
      return { selectedRow: null, dataOut: 'Z', wrote: false };
    }

    var rw = String(cfg.rw || 'R').toUpperCase();
    var row = this.rows[selectedRow];

    if (rw === 'W') {
      var dataIsArr = Array.isArray(cfg.data);
      var dataNum = dataIsArr ? 0 : (Number(cfg.data) | 0);
      for (var b = 0; b < this.wordBits; b++) {
        var bitVal = dataIsArr
          ? (cfg.data[b] ? 1 : 0)
          : ((dataNum >> b) & 1);
        row[b].write(1, bitVal, bitVal ? 0 : 1, 1);
      }
      return {
        selectedRow: selectedRow,
        dataOut: 'Z',
        wrote: true
      };
    }

    // Read (non-destructive)
    var outVal = 0;
    for (var rb = 0; rb < this.wordBits; rb++) {
      var rd = row[rb].read(1, true);
      if (rd.q === 1) {
        outVal |= (1 << rb);
      }
    }
    return {
      selectedRow: selectedRow,
      dataOut: outVal,
      wrote: false
    };
  };

  SramArray.prototype.fold2D = function (rowBits, colBits) {
    var rBits = typeof rowBits === 'number' ? Math.floor(rowBits) : 0;
    var cBits = typeof colBits === 'number' ? Math.floor(colBits) : 0;
    if (rBits + cBits !== this.addrBits) {
      throw new Error('fold2D: rowBits + colBits must equal addrBits');
    }
    var colMask = (1 << cBits) - 1;
    var mapping = new Array(this.numWords);
    for (var addr = 0; addr < this.numWords; addr++) {
      mapping[addr] = {
        addr: addr,
        row: addr >> cBits,
        colGroup: addr & colMask
      };
    }
    return mapping;
  };

  function isPositiveInt(v) {
    return typeof v === 'number' && Number.isInteger(v) && v > 0;
  }

  function isPowerOfTwo(n) {
    return isPositiveInt(n) && (n & (n - 1)) === 0;
  }

  function log2Exact(n) {
    var k = 0;
    while ((1 << k) < n) k++;
    return k;
  }

  /* buildExpansion({targetWords, targetBits, chipWords, chipBits}) */
  function buildExpansion(cfg) {
    var opts = cfg || {};
    var targetWords = opts.targetWords;
    var targetBits = opts.targetBits;
    var chipWords = opts.chipWords;
    var chipBits = opts.chipBits;

    if (!isPowerOfTwo(targetWords) || !isPowerOfTwo(chipWords) || !isPositiveInt(targetBits) || !isPositiveInt(chipBits)) {
      return { error: 'All word and bit sizes must be positive integers (word counts must be powers of two).' };
    }

    var rows = targetWords / chipWords;
    var cols = targetBits / chipBits;

    if (!isPowerOfTwo(rows) || !Number.isInteger(cols) || cols < 1 || !isPowerOfTwo(cols)) {
      return { error: 'Target-to-chip word and bit ratios must be positive powers of two.' };
    }

    var chips = rows * cols;
    var addrLinesChip = log2Exact(chipWords);
    var addrLinesTarget = log2Exact(targetWords);
    var decoderInputs = [];
    for (var line = addrLinesTarget - 1; line >= addrLinesChip; line--) {
      decoderInputs.push('A' + line);
    }

    var addressMap = [];
    for (var r = 0; r < rows; r++) {
      var start = r * chipWords;
      var end = start + chipWords - 1;
      addressMap.push({
        chipRow: r,
        start: start,
        end: end
      });
    }

    return {
      chips: chips,
      rows: rows,
      cols: cols,
      addrLinesChip: addrLinesChip,
      addrLinesTarget: addrLinesTarget,
      decoderInputs: decoderInputs,
      addressMap: addressMap
    };
  }

  function demoNibble(addr, chipRow, chipCol) {
    return ((addr & 0xF) ^ (chipRow * 4 + chipCol * 5)) & 0xF;
  }

  window.SramModel = {
    Cell6T: Cell6T,
    SramArray: SramArray,
    Decoder: Decoder,
    buildExpansion: buildExpansion,
    demoNibble: demoNibble
  };
})();
