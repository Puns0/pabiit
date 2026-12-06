/* ==========================================================================
   Self-Test Suite — runs when ?test=1 is present in URL
   ========================================================================== */
(function () {
  function runSelfTests() {
    var results = [];

    function check(name, cond, detail) {
      results.push({ name: name, pass: !!cond, detail: detail || '' });
      if (cond) {
        console.log('PASS:', name);
      } else {
        console.error('FAIL:', name, detail || '');
      }
    }

    var Cell6T = window.SramModel && window.SramModel.Cell6T;
    check('Cell6T exists on window.SramModel', typeof Cell6T === 'function');
    if (typeof Cell6T !== 'function') return results;

    // 1. wl=0 -> write fails, q unchanged
    var c1 = new Cell6T(0);
    var r1 = c1.write(0, 1, 0, 1.0);
    check(
      'write with wl=0 rejected and q unchanged',
      r1.ok === false && r1.reason === 'Word line is low: access transistors are off' && c1.q === 0,
      JSON.stringify(r1)
    );

    // 2. wl=1, bl !== blb, drive >= 0.5 -> writes q = bl
    var c2 = new Cell6T(0);
    var r2 = c2.write(1, 1, 0, 1.0);
    check(
      'write with wl=1, complementary BL/BLb, strong drive succeeds',
      r2.ok === true && c2.q === 1,
      JSON.stringify(r2)
    );

    // 3. wl=1, bl !== blb, drive < 0.5 -> weak drive fails, q unchanged
    var c3 = new Cell6T(1);
    var r3 = c3.write(1, 0, 1, 0.2);
    check(
      'write with weak drive (<0.5) rejected and q unchanged',
      r3.ok === false &&
        r3.reason === 'Access transistor too weak: it cannot overpower the pull-up on the node it is pulling low' &&
        c3.q === 1,
      JSON.stringify(r3)
    );

    // 4. wl=1, bl === blb -> non-complementary rejected, q unchanged
    var c4 = new Cell6T(0);
    var r4a = c4.write(1, 1, 1, 1.0);
    var r4b = c4.write(1, 0, 0, 1.0);
    check(
      'write with bl === blb rejected and q unchanged',
      r4a.ok === false &&
        r4a.reason === 'Bit lines not complementary: not a valid write' &&
        r4b.ok === false &&
        r4b.reason === 'Bit lines not complementary: not a valid write' &&
        c4.q === 0,
      JSON.stringify({ r4a: r4a, r4b: r4b })
    );

    // 5. read never changes q
    var c5 = new Cell6T(1);
    var rd1 = c5.read(1, true);
    var rd0 = new Cell6T(0).read(1, true);
    check(
      'read is non-destructive and returns {q, qb, blDelta, blbDelta}',
      rd1.q === 1 && rd1.qb === 0 && rd1.blDelta === 0 && rd1.blbDelta < 0 && c5.q === 1 &&
        rd0.q === 0 && rd0.qb === 1 && rd0.blDelta < 0 && rd0.blbDelta === 0,
      JSON.stringify({ rd1: rd1, rd0: rd0 })
    );

    // 6. powerOff / powerOn
    var c6 = new Cell6T(1);
    c6.powerOff();
    var offQ = c6.q;
    c6.powerOn();
    check(
      'powerOff sets q=null and powerOn sets pseudo-random 0/1 with unknown=true',
      offQ === null && (c6.q === 0 || c6.q === 1) && c6.unknown === true
    );

    var passed = results.filter(function (x) { return x.pass; }).length;
    console.log((passed === results.length ? 'PASS' : 'FAIL') + ' (' + passed + '/' + results.length + ' Cell6T tests)');

    // ------------------------------------------------------------------
    // Decoder & SramArray tests (5+ random cases each)
    // ------------------------------------------------------------------
    var Decoder = window.SramModel && window.SramModel.Decoder;
    var SramArray = window.SramModel && window.SramModel.SramArray;
    var arrResults = [];

    function checkArr(name, cond, detail) {
      var item = { name: name, pass: !!cond, detail: detail || '' };
      results.push(item);
      arrResults.push(item);
      if (cond) {
        console.log('PASS:', name);
      } else {
        console.error('FAIL:', name, detail || '');
      }
    }

    function randInt(max) {
      return Math.floor(Math.random() * max);
    }

    checkArr('Decoder and SramArray exist on window.SramModel', typeof Decoder === 'function' && typeof SramArray === 'function');
    if (typeof Decoder === 'function' && typeof SramArray === 'function') {
      // A. Exactly one word line true when cs=1 (6 random addresses + preload check)
      var dec = new Decoder(4);
      var chipA = new SramArray(4, 4);
      var oneHotOk = true;
      for (var i = 0; i < 6; i++) {
        var addrA = randInt(16);
        dec.enable = true;
        var lines = dec.outputs(addrA);
        var trueCount = lines.filter(Boolean).length;
        var decIdx = chipA.decode(addrA);
        var accRead = chipA.access({ addr: addrA, cs: 1, rw: 'R' });
        if (lines.length !== 16 || trueCount !== 1 || !lines[addrA] || decIdx !== addrA || accRead.selectedRow !== addrA) {
          oneHotOk = false;
        }
      }
      checkArr('cs=1 asserts exactly one word line (6 random cases)', oneHotOk);

      // B. No word line asserted when cs=0, dataOut === Z, wrote === false (6 random cases)
      var csZeroOk = true;
      for (var j = 0; j < 6; j++) {
        var addrB = randInt(16);
        dec.enable = false;
        var linesOff = dec.outputs(addrB);
        var anyTrue = linesOff.some(Boolean);
        var accOff = chipA.access({ addr: addrB, cs: 0, rw: 'R' });
        if (anyTrue || accOff.selectedRow !== null || accOff.dataOut !== 'Z' || accOff.wrote !== false) {
          csZeroOk = false;
        }
      }
      checkArr('cs=0 asserts zero word lines and outputs Z (6 random cases)', csZeroOk);

      // C. Read returns what was last written (6 random cases)
      var rwOk = true;
      var chipC = new SramArray(4, 4);
      chipC.resetPreload();
      for (var k = 0; k < 6; k++) {
        var addrC = randInt(16);
        var valC = randInt(16);
        var wrRes = chipC.access({ addr: addrC, data: valC, cs: 1, rw: 'W' });
        var rdRes = chipC.access({ addr: addrC, cs: 1, rw: 'R' });
        if (!wrRes.wrote || wrRes.dataOut !== 'Z' || rdRes.dataOut !== valC || chipC.getWord(addrC) !== valC) {
          rwOk = false;
        }
      }
      checkArr('read returns last written word (6 random cases)', rwOk);

      // D. Write with cs=0 changes nothing (6 random cases)
      var csWriteOk = true;
      var chipD = new SramArray(4, 4);
      chipD.resetPreload();
      for (var m = 0; m < 6; m++) {
        var addrD = randInt(16);
        var before = chipD.getWord(addrD);
        var newValD = (before + 1 + randInt(15)) & 0xF;
        var wrOff = chipD.access({ addr: addrD, data: newValD, cs: 0, rw: 'W' });
        var after = chipD.getWord(addrD);
        if (wrOff.wrote !== false || wrOff.selectedRow !== null || wrOff.dataOut !== 'Z' || after !== before) {
          csWriteOk = false;
        }
      }
      checkArr('write with cs=0 changes nothing (6 random cases)', csWriteOk);

      // E. Write then read at another address then back returns written value (6 random cases)
      var persistOk = true;
      var chipE = new SramArray(4, 4);
      chipE.resetPreload();
      for (var p = 0; p < 6; p++) {
        var addr1 = randInt(16);
        var addr2 = (addr1 + 1 + randInt(15)) & 0xF;
        var val1 = randInt(16);
        chipE.access({ addr: addr1, data: val1, cs: 1, rw: 'W' });
        chipE.access({ addr: addr2, cs: 1, rw: 'R' });
        var back = chipE.access({ addr: addr1, cs: 1, rw: 'R' });
        if (back.dataOut !== val1) {
          persistOk = false;
        }
      }
      checkArr('write persists across read at another address (6 random cases)', persistOk);

      // F. fold2D maps every address to unique (row, colGroup) & reading matches flat address
      var chipF = new SramArray(4, 4);
      chipF.resetPreload();
      var fold = chipF.fold2D(3, 1);
      var seen = {};
      var foldUnique = fold.length === 16;
      for (var a = 0; a < fold.length; a++) {
        var entry = fold[a];
        var key = entry.row + ':' + entry.colGroup;
        if (seen[key] || entry.row < 0 || entry.row >= 8 || entry.colGroup < 0 || entry.colGroup >= 2) {
          foldUnique = false;
        }
        seen[key] = true;
      }
      var foldMatch = true;
      for (var q = 0; q < 6; q++) {
        var addrF = randInt(16);
        var valF = randInt(16);
        chipF.access({ addr: addrF, data: valF, cs: 1, rw: 'W' });
        var pos = fold[addrF];
        var flatRead = chipF.access({ addr: addrF, cs: 1, rw: 'R' }).dataOut;
        var mappedAddr = (pos.row << 1) | pos.colGroup;
        var word2D = 0;
        for (var bit = 0; bit < chipF.wordBits; bit++) {
          if (chipF.rows[mappedAddr][bit].q === 1) word2D |= (1 << bit);
        }
        if (mappedAddr !== addrF || word2D !== flatRead) {
          foldMatch = false;
        }
      }
      checkArr('fold2D(3,1) is bijective and 2D read equals 1D read (6 random cases)', foldUnique && foldMatch);
    }

    var arrPassed = arrResults.filter(function (x) { return x.pass; }).length;
    console.log((arrPassed === arrResults.length ? 'PASS' : 'FAIL') + ' (' + arrPassed + '/' + arrResults.length + ' SramArray/Decoder tests)');

    // ------------------------------------------------------------------
    // buildExpansion tests (3 exact levels + invalid reject + 5+ random probes/level)
    // ------------------------------------------------------------------
    var buildExpansion = window.SramModel && window.SramModel.buildExpansion;
    var expResults = [];

    function checkExp(name, cond, detail) {
      var item = { name: name, pass: !!cond, detail: detail || '' };
      results.push(item);
      expResults.push(item);
      if (cond) {
        console.log('PASS:', name);
      } else {
        console.error('FAIL:', name, detail || '');
      }
    }

    checkExp('buildExpansion exists on window.SramModel', typeof buildExpansion === 'function');
    if (typeof buildExpansion === 'function' && typeof Decoder === 'function') {
      // 1. Level 3: 4096x8 from 1024x4
      var l3 = buildExpansion({ targetWords: 4096, targetBits: 8, chipWords: 1024, chipBits: 4 });
      var l3Ok = l3 && !l3.error &&
        l3.chips === 8 && l3.rows === 4 && l3.cols === 2 &&
        l3.addrLinesChip === 10 && l3.addrLinesTarget === 12 &&
        JSON.stringify(l3.decoderInputs) === JSON.stringify(['A11', 'A10']) &&
        JSON.stringify(l3.addressMap) === JSON.stringify([
          { chipRow: 0, start: 0x000, end: 0x3FF },
          { chipRow: 1, start: 0x400, end: 0x7FF },
          { chipRow: 2, start: 0x800, end: 0xBFF },
          { chipRow: 3, start: 0xC00, end: 0xFFF }
        ]);
      checkExp('buildExpansion 4096x8 from 1024x4 matches exact spec', l3Ok, JSON.stringify(l3));

      // 2. Level 1: 1024x8 from 1024x4
      var l1 = buildExpansion({ targetWords: 1024, targetBits: 8, chipWords: 1024, chipBits: 4 });
      var l1Ok = l1 && !l1.error &&
        l1.chips === 2 && l1.rows === 1 && l1.cols === 2 &&
        l1.addrLinesChip === 10 && l1.addrLinesTarget === 10 &&
        JSON.stringify(l1.decoderInputs) === JSON.stringify([]) &&
        JSON.stringify(l1.addressMap) === JSON.stringify([{ chipRow: 0, start: 0x000, end: 0x3FF }]);
      checkExp('buildExpansion 1024x8 from 1024x4 matches exact spec', l1Ok, JSON.stringify(l1));

      // 3. Level 2: 2048x4 from 1024x4
      var l2 = buildExpansion({ targetWords: 2048, targetBits: 4, chipWords: 1024, chipBits: 4 });
      var l2Ok = l2 && !l2.error &&
        l2.chips === 2 && l2.rows === 2 && l2.cols === 1 &&
        l2.addrLinesChip === 10 && l2.addrLinesTarget === 11 &&
        JSON.stringify(l2.decoderInputs) === JSON.stringify(['A10']) &&
        JSON.stringify(l2.addressMap) === JSON.stringify([
          { chipRow: 0, start: 0x000, end: 0x3FF },
          { chipRow: 1, start: 0x400, end: 0x7FF }
        ]);
      checkExp('buildExpansion 2048x4 from 1024x4 matches exact spec', l2Ok, JSON.stringify(l2));

      // 4. Reject invalid / non-power-of-two ratios
      var bad1 = buildExpansion({ targetWords: 3072, targetBits: 8, chipWords: 1024, chipBits: 4 });
      var bad2 = buildExpansion({ targetWords: 1024, targetBits: 6, chipWords: 1024, chipBits: 4 });
      checkExp('buildExpansion rejects non-power-of-two / non-integer ratios',
        typeof bad1.error === 'string' && typeof bad2.error === 'string',
        JSON.stringify({ bad1: bad1, bad2: bad2 }));

      // 5. Random addresses per level match map range, decoder output, and addr >> 10
      var levelsCheck = [
        { name: 'Level 1', exp: l1, maxAddr: 1024 },
        { name: 'Level 2', exp: l2, maxAddr: 2048 },
        { name: 'Level 3', exp: l3, maxAddr: 4096 }
      ];
      var randomProbeOk = true;
      for (var lv = 0; lv < levelsCheck.length; lv++) {
        var cfg = levelsCheck[lv];
        var decN = cfg.exp.decoderInputs.length;
        var lvDec = new Decoder(decN);
        for (var r = 0; r < 6; r++) {
          var randA = Math.floor(Math.random() * cfg.maxAddr);
          var expectedRow = randA >> 10;
          var matchingRows = cfg.exp.addressMap.filter(function (m) {
            return randA >= m.start && randA <= m.end;
          });
          var decOuts = lvDec.outputs(expectedRow);
          var trueOutputs = decOuts.filter(Boolean).length;
          if (
            matchingRows.length !== 1 ||
            matchingRows[0].chipRow !== expectedRow ||
            trueOutputs !== 1 ||
            !decOuts[expectedRow]
          ) {
            randomProbeOk = false;
          }
        }
      }
      checkExp('random addresses per level map uniquely to decoder output and addr >> 10 (6 per level)', randomProbeOk);
    }

    var expPassed = expResults.filter(function (x) { return x.pass; }).length;
    console.log((expPassed === expResults.length ? 'PASS' : 'FAIL') + ' (' + expPassed + '/' + expResults.length + ' buildExpansion tests)');
    return results;
  }

  window.runSelfTests = runSelfTests;

  try {
    if (new URLSearchParams(window.location.search).get('test') === '1') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runSelfTests);
      } else {
        runSelfTests();
      }
    }
  } catch (e) {}
})();
