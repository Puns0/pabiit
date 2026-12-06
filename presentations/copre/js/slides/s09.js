/* ==========================================================================
   Slide s09 — Memory expansion (Guided diagram + buildExpansion model)
   ========================================================================== */
(function () {
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var LEVELS = {
    1: {
      id: 1,
      name: 'WORD-SIZE EXPANSION',
      targetLabel: '1K',
      chipLabel: '1K',
      targetWords: 1024,
      targetBits: 8,
      chipWords: 1024,
      chipBits: 4
    },
    2: {
      id: 2,
      name: 'CAPACITY EXPANSION',
      targetLabel: '2K',
      chipLabel: '1K',
      targetWords: 2048,
      targetBits: 4,
      chipWords: 1024,
      chipBits: 4
    },
    3: {
      id: 3,
      name: 'COMBINED EXPANSION',
      targetLabel: '4K',
      chipLabel: '1K',
      targetWords: 4096,
      targetBits: 8,
      chipWords: 1024,
      chipBits: 4
    }
  };

  var STEP_NAMES = [
    'chips',
    'low address lines',
    'decoder and chip selects',
    'data lines'
  ];

  var rootEl = null;
  var activeLevel = 3;
  var currentStep = 1; // 1..4
  var probeSuppressed = false;
  var listeners = [];
  var dom = {};

  function addListener(target, type, handler, opts) {
    if (!target) return;
    target.addEventListener(type, handler, opts || false);
    listeners.push({ target: target, type: type, handler: handler, opts: opts || false });
  }

  function clearListeners() {
    for (var i = 0; i < listeners.length; i++) {
      var l = listeners[i];
      l.target.removeEventListener(l.type, l.handler, l.opts);
    }
    listeners = [];
  }

  function announce(msg) {
    if (window.Deck && typeof window.Deck.announce === 'function') {
      window.Deck.announce(msg);
    }
  }

  function svgEl(tag, attrs, textContent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          node.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (textContent !== undefined) {
      node.textContent = textContent;
    }
    return node;
  }

  function toHex3(val) {
    var s = val.toString(16).toUpperCase();
    while (s.length < 3) s = '0' + s;
    return s;
  }

  function toHex1(val) {
    return (val & 0xF).toString(16).toUpperCase();
  }

  function renderExplainFromAttributes(el) {
    var aside = el.querySelector('.s09-explain');
    if (!aside) return;
    var text = el.getAttribute('data-explain') || '';
    var termsRaw = el.getAttribute('data-terms') || '';
    aside.textContent = '';

    var head = document.createElement('div');
    head.className = 'explain-head';
    var tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = 'IN PLAIN WORDS';
    head.appendChild(tag);
    aside.appendChild(head);

    var p = document.createElement('p');
    p.className = 'explain-body';
    p.textContent = text;
    aside.appendChild(p);

    var parts = termsRaw.split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    if (parts.length) {
      var ul = document.createElement('ul');
      ul.className = 'terms';
      for (var i = 0; i < parts.length; i++) {
        var li = document.createElement('li');
        var eqIdx = parts[i].indexOf('=');
        if (eqIdx !== -1) {
          var key = document.createElement('span');
          key.className = 'terms-key';
          key.textContent = parts[i].slice(0, eqIdx).trim();
          li.appendChild(key);
          li.appendChild(document.createTextNode(' \u2014 ' + parts[i].slice(eqIdx + 1).trim()));
        } else {
          li.textContent = parts[i];
        }
        ul.appendChild(li);
      }
      aside.appendChild(ul);
    }
  }

  function getExpansion() {
    var lv = LEVELS[activeLevel];
    return {
      lv: lv,
      exp: window.SramModel.buildExpansion({
        targetWords: lv.targetWords,
        targetBits: lv.targetBits,
        chipWords: lv.chipWords,
        chipBits: lv.chipBits
      })
    };
  }

  function parseProbe(rawText, exp) {
    var clean = String(rawText || '').trim();
    if (!clean) return { state: 'empty' };
    if (/^0x/i.test(clean)) clean = clean.slice(2);
    if (/h$/i.test(clean)) clean = clean.slice(0, -1);
    if (!/^[0-9a-fA-F]+$/.test(clean)) return { state: 'invalid' };

    var val = parseInt(clean, 16);
    var maxAddr = exp.rows * LEVELS[activeLevel].chipWords;
    if (isNaN(val) || val < 0 || val >= maxAddr) {
      return { state: 'invalid' };
    }

    // Locate row from addressMap + verify via Decoder
    var activeRow = val >> exp.addrLinesChip;
    if (exp.decoderInputs.length > 0) {
      var dec = new window.SramModel.Decoder(exp.decoderInputs.length);
      var outs = dec.outputs(activeRow);
      for (var i = 0; i < outs.length; i++) {
        if (outs[i]) {
          activeRow = i;
          break;
        }
      }
    }

    var nibbles = [];
    for (var col = 0; col < exp.cols; col++) {
      nibbles.push(window.SramModel.demoNibble(val, activeRow, col));
    }

    return {
      state: 'valid',
      addr: val,
      row: activeRow,
      nibbles: nibbles
    };
  }

  function getArithmeticString(lv, exp) {
    return '(' + lv.targetLabel + '/' + lv.chipLabel + ') \u00D7 (' + lv.targetBits + '/' + lv.chipBits + ') = ' +
      exp.rows + ' \u00D7 ' + exp.cols + ' = ' + exp.chips + ' chips';
  }

  function getStepCaption(lv, exp, step) {
    if (step === 1) {
      return 'The chips are placed: (target words / chip words) \u00D7 (target bits / chip bits) = ' + getArithmeticString(lv, exp) + '.';
    }
    if (step === 2) {
      return 'Low address lines A0 to A' + (exp.addrLinesChip - 1) + ' go to every chip.';
    }
    if (step === 3) {
      if (exp.rows === 1) {
        return 'No decoder needed: both chips share the same CS.';
      }
      return 'High address lines go to the decoder. Each decoder output is the chip select (CS) of one row.';
    }
    // step 4
    if (exp.cols === 2) {
      return 'Left column carries D0 to D3, right column carries D4 to D7.';
    }
    return 'All rows share the same data lines D0 to D3.';
  }

  /* Build SVG wiring diagram strictly from buildExpansion result inside 740x450 viewBox */
  function renderDiagram(lv, exp, probeRes) {
    var svg = dom.wireSvg;
    if (!svg) return;
    svg.textContent = '';

    var hasProbe = !probeSuppressed && probeRes.state === 'valid';
    var probedRow = hasProbe ? probeRes.row : -1;

    var rows = exp.rows;
    var cols = exp.cols;
    var rowStep = rows === 4 ? 82 : (rows === 2 ? 128 : 150);
    var startY = rows === 4 ? 30 : (rows === 2 ? 78 : 118);
    var chipH = rows === 4 ? 56 : 70;
    var chipW = 148;
    var colGap = 72;
    var gridStartX = cols === 2 ? 298 : 390;

    function chipX(c) {
      return gridStartX + c * (chipW + colGap);
    }
    function rowY(r) {
      return startY + r * rowStep;
    }

    // Step 1: Chips (with "1K x 4" label & pin-1 dot; R0..R3 sit cleanly to left of tapX & below CS line)
    var g1 = svgEl('g', {
      id: 's09-g-step1',
      'class': 's09-step-group' + (!hasProbe && currentStep === 1 ? ' is-newest' : '')
    });
    for (var r = 0; r < rows; r++) {
      var ry = rowY(r);
      // Place row label R0..R3 clear of CS (ry+14) and clear of tapX (gridStartX-16)
      g1.appendChild(svgEl('text', {
        x: gridStartX - 24, y: ry + chipH - 12,
        'text-anchor': 'end',
        'class': 's09-svg-soft' + (hasProbe && r === probedRow ? ' is-probed-txt' : '')
      }, 'R' + r));

      for (var c = 0; c < cols; c++) {
        var cx = chipX(c);
        var isHitChip = hasProbe && r === probedRow;
        var chipRectId = 's09-chip-r' + r + '-c' + c;
        var chipRectEl = svgEl('rect', {
          id: chipRectId, x: cx, y: ry, width: chipW, height: chipH, rx: 4,
          'class': 's09-chip-box' + (isHitChip ? ' is-probed-item' : '')
        });
        g1.appendChild(chipRectEl);
        // Pin-1 dot
        g1.appendChild(svgEl('circle', {
          cx: cx + 11, cy: ry + 11, r: 4,
          'class': 's09-pin-dot'
        }));
        var chipTxtEl = svgEl('text', {
          x: cx + chipW / 2, y: ry + chipH * 0.62,
          'text-anchor': 'middle',
          'data-box': chipRectId,
          'class': 's09-svg-mono no-halo' + (isHitChip ? ' is-probed-txt' : '')
        }, lv.chipLabel + ' \u00D7 ' + lv.chipBits);
        g1.appendChild(chipTxtEl);
        if (window.SvgFit) window.SvgFit.fitLabel(chipTxtEl, chipRectEl, { padding: 6, growRect: false });
      }
    }
    svg.appendChild(g1);

    // Step 2: Low address lines A0..A(addrLinesChip - 1) to every chip
    if (currentStep >= 2) {
      var g2 = svgEl('g', {
        id: 's09-g-step2',
        'class': 's09-step-group' + (!hasProbe && currentStep === 2 ? ' is-newest' : '')
      });
      var busBottomY = rowY(rows - 1) + chipH + 38;
      var lowLabel = 'A0\u2013A' + (exp.addrLinesChip - 1);
      g2.appendChild(svgEl('text', { x: 14, y: busBottomY + 7, 'class': 's09-svg-mono' }, lowLabel));
      var maxTrunkX = chipX(cols - 1) + 22;
      g2.appendChild(svgEl('path', {
        d: 'M 106 ' + busBottomY + ' L ' + maxTrunkX + ' ' + busBottomY,
        'class': 's09-wire-bus'
      }));
      for (var c2 = 0; c2 < cols; c2++) {
        var tapX = chipX(c2) - 14;
        var topTapY = rowY(0) + chipH * 0.72;
        g2.appendChild(svgEl('line', {
          x1: tapX, y1: busBottomY, x2: tapX, y2: topTapY,
          'class': 's09-wire'
        }));
        for (var r2 = 0; r2 < rows; r2++) {
          var cy2 = rowY(r2) + chipH * 0.72;
          g2.appendChild(svgEl('line', {
            x1: tapX, y1: cy2, x2: chipX(c2), y2: cy2,
            'class': 's09-wire'
          }));
        }
      }
      svg.appendChild(g2);
    }

    // Step 3: Decoder + Chip Selects (or global CS for 1 row)
    if (currentStep >= 3) {
      var g3 = svgEl('g', {
        id: 's09-g-step3',
        'class': 's09-step-group' + (!hasProbe && currentStep === 3 ? ' is-newest' : '')
      });

      if (exp.rows === 1) {
        var csY = rowY(0) + 16;
        g3.appendChild(svgEl('text', {
          x: 14, y: csY + 6,
          'class': 's09-svg-mono' + (hasProbe ? ' is-probed-txt' : '')
        }, 'GLOBAL CS'));
        var endX = chipX(cols - 1);
        g3.appendChild(svgEl('path', {
          d: 'M 134 ' + csY + ' L ' + endX + ' ' + csY,
          'class': 's09-wire' + (hasProbe ? ' is-probed-item' : '')
        }));
      } else {
        var decX = 96;
        var decW = 114;
        var decTop = rowY(0) - 8;
        var decBot = rowY(rows - 1) + chipH + 8;
        var decH = decBot - decTop;
        var decTitle = exp.decoderInputs.length + '-to-' + exp.rows;
        var decBoxId = 's09-dec-box-id';

        var decRectEl = svgEl('rect', {
          id: decBoxId, x: decX, y: decTop, width: decW, height: decH, rx: 4,
          'class': 's09-dec-box'
        });
        g3.appendChild(decRectEl);
        var decTitleEl = svgEl('text', {
          x: decX + decW / 2, y: decTop + decH / 2 - 12,
          'text-anchor': 'middle', 'data-box': decBoxId, 'class': 's09-svg-mono no-halo'
        }, decTitle);
        g3.appendChild(decTitleEl);
        if (window.SvgFit) window.SvgFit.fitLabel(decTitleEl, decRectEl, { padding: 6, growRect: false, centerInRect: false });
        g3.appendChild(svgEl('text', {
          x: decX + decW / 2, y: decTop + decH / 2 + 16,
          'text-anchor': 'middle', 'data-box': decBoxId, 'class': 's09-svg-soft no-halo'
        }, 'DEC'));

        for (var di = 0; di < exp.decoderInputs.length; di++) {
          var iy = decTop + (decH * (di + 1)) / (exp.decoderInputs.length + 1);
          g3.appendChild(svgEl('text', {
            x: 12, y: iy + 6,
            'class': 's09-svg-mono' + (hasProbe ? ' is-probed-txt' : '')
          }, exp.decoderInputs[di]));
          g3.appendChild(svgEl('line', {
            x1: 58, y1: iy, x2: decX, y2: iy,
            'class': 's09-wire' + (hasProbe ? ' is-probed-item' : '')
          }));
        }

        // Decoder output Y0..Y(rows-1) routed to each row's CS pins cleanly above R0..R3 labels
        for (var r3 = 0; r3 < rows; r3++) {
          var csLineY = rowY(r3) + 14;
          var isProbedCs = hasProbe && r3 === probedRow;
          g3.appendChild(svgEl('text', {
            x: decX + decW + 10, y: csLineY - 5,
            'class': 's09-svg-soft' + (isProbedCs ? ' is-probed-txt' : '')
          }, 'Y' + r3));
          var targetEndX = chipX(cols - 1);
          g3.appendChild(svgEl('line', {
            x1: decX + decW, y1: csLineY, x2: chipX(0), y2: csLineY,
            'class': 's09-wire' + (isProbedCs ? ' is-probed-item' : '')
          }));
          if (cols === 2) {
            var bridgeY = rowY(r3) - 10;
            g3.appendChild(svgEl('path', {
              d: 'M ' + (chipX(0) - 8) + ' ' + csLineY + ' L ' + (chipX(0) - 8) + ' ' + bridgeY +
                 ' L ' + (chipX(1) - 8) + ' ' + bridgeY + ' L ' + (chipX(1) - 8) + ' ' + csLineY +
                 ' L ' + targetEndX + ' ' + csLineY,
              'class': 's09-wire' + (isProbedCs ? ' is-probed-item' : '')
            }));
          }
        }
      }
      svg.appendChild(g3);
    }

    // Step 4: Data lines D0-D3 (col 0) and D4-D7 (col 1 if cols=2)
    if (currentStep >= 4) {
      var g4 = svgEl('g', {
        id: 's09-g-step4',
        'class': 's09-step-group' + (!hasProbe && currentStep === 4 ? ' is-newest' : '')
      });
      var dataBotY = rowY(rows - 1) + chipH + 72;
      for (var c4 = 0; c4 < cols; c4++) {
        var dBusX = chipX(c4) + chipW + 20;
        var dLabel = c4 === 0 ? 'D0\u2013D3' : 'D4\u2013D7';
        var topTapD = rowY(0) + chipH * 0.5;
        g4.appendChild(svgEl('line', {
          x1: dBusX, y1: topTapD, x2: dBusX, y2: dataBotY - 18,
          'class': 's09-wire-bus' + (hasProbe ? ' is-probed-item' : '')
        }));
        for (var r4 = 0; r4 < rows; r4++) {
          var cy4 = rowY(r4) + chipH * 0.5;
          var isProbedD = hasProbe && r4 === probedRow;
          g4.appendChild(svgEl('line', {
            x1: chipX(c4) + chipW, y1: cy4, x2: dBusX, y2: cy4,
            'class': 's09-wire' + (isProbedD ? ' is-probed-item' : '')
          }));
        }
        g4.appendChild(svgEl('text', {
          x: dBusX, y: dataBotY + 4, 'text-anchor': 'middle',
          'class': 's09-svg-mono' + (hasProbe ? ' is-probed-txt' : '')
        }, dLabel));
      }
      svg.appendChild(g4);
    }
  }

  function renderAddressMap(exp, probedRow) {
    var tbody = dom.mapTbody;
    if (!tbody) return;
    tbody.textContent = '';

    for (var i = 0; i < exp.addressMap.length; i++) {
      var m = exp.addressMap[i];
      var tr = document.createElement('tr');
      if (probedRow === m.chipRow) {
        tr.className = 'is-probed';
      }

      var tdRange = document.createElement('td');
      tdRange.textContent = toHex3(m.start) + 'h\u2013' + toHex3(m.end) + 'h';
      tr.appendChild(tdRange);

      var tdInputs = document.createElement('td');
      if (exp.decoderInputs.length === 0) {
        tdInputs.textContent = '\u2014';
      } else {
        var bits = [];
        for (var k = exp.decoderInputs.length - 1; k >= 0; k--) {
          bits.push(String((m.chipRow >> k) & 1));
        }
        tdInputs.textContent = exp.decoderInputs.join(' ') + ' = ' + bits.join(' ');
      }
      tr.appendChild(tdInputs);

      var tdOut = document.createElement('td');
      tdOut.textContent = exp.rows === 1 ? 'CS tied to the global CS' : ('Y' + m.chipRow);
      tr.appendChild(tdOut);

      var tdRow = document.createElement('td');
      tdRow.textContent = 'row ' + m.chipRow + (exp.cols > 1 ? ' (' + exp.cols + ' chips)' : '');
      tr.appendChild(tdRow);

      tbody.appendChild(tr);
    }
  }

  function renderAll(shouldAnnounceStep) {
    var data = getExpansion();
    var lv = data.lv;
    var exp = data.exp;

    // Level tabs & task subtitle
    [1, 2, 3].forEach(function (id) {
      var btn = dom.levelTabs[id];
      var isCur = id === activeLevel;
      if (btn) {
        btn.classList.toggle('is-active', isCur);
        btn.setAttribute('aria-selected', isCur ? 'true' : 'false');
      }
    });

    if (dom.taskLine) {
      dom.taskLine.textContent =
        'TARGET ' + lv.targetLabel + ' \u00D7 ' + lv.targetBits +
        ' \u00B7 CHIP ' + lv.chipLabel + ' \u00D7 ' + lv.chipBits +
        ' \u00B7 ' + lv.name;
    }
    if (dom.diagTag) {
      dom.diagTag.textContent =
        'WIRING DIAGRAM \u00B7 ' + lv.targetLabel + ' \u00D7 ' + lv.targetBits + ' FROM ' + lv.chipLabel + ' \u00D7 ' + lv.chipBits;
    }
    if (dom.diagNote) {
      dom.diagNote.textContent = 'step ' + currentStep + ' of 4';
    }

    // Step buttons & chips
    if (dom.backBtn) dom.backBtn.disabled = currentStep <= 1;
    if (dom.nextBtn) dom.nextBtn.disabled = currentStep >= 4;
    for (var s = 1; s <= 4; s++) {
      var stBtn = dom.stepChips[s];
      if (stBtn) {
        stBtn.classList.toggle('is-active', s === currentStep);
        stBtn.setAttribute('aria-current', s === currentStep ? 'step' : 'false');
      }
    }
    if (dom.stepCaption) {
      dom.stepCaption.textContent = getStepCaption(lv, exp, currentStep);
    }

    // Inspector
    if (dom.inspArith) {
      dom.inspArith.textContent = getArithmeticString(lv, exp);
    }
    if (dom.inspLines) {
      dom.inspLines.textContent =
        'address lines: ' + exp.addrLinesChip + ' on each chip, ' + exp.addrLinesTarget + ' in total';
    }
    if (dom.verified) {
      if (currentStep === 4) dom.verified.removeAttribute('hidden');
      else dom.verified.setAttribute('hidden', '');
    }

    // Probe
    var maxAddr = exp.rows * lv.chipWords - 1;
    if (dom.probeHint) {
      dom.probeHint.textContent = '000\u2013' + toHex3(maxAddr);
    }
    var probeRes = parseProbe(dom.probeInput ? dom.probeInput.value : '', exp);
    var activeProbeRow = (!probeSuppressed && probeRes.state === 'valid') ? probeRes.row : -1;

    if (dom.probeOut) {
      dom.probeOut.classList.remove('is-err');
      if (probeRes.state === 'invalid') {
        dom.probeOut.textContent = 'Address out of range for this level';
        dom.probeOut.classList.add('is-err');
      } else if (!probeSuppressed && probeRes.state === 'valid') {
        var dataStr = exp.cols === 2
          ? ('D0\u2013D3 = ' + toHex1(probeRes.nibbles[0]) + 'h, D4\u2013D7 = ' + toHex1(probeRes.nibbles[1]) + 'h (demo data)')
          : ('D0\u2013D3 = ' + toHex1(probeRes.nibbles[0]) + 'h (demo data)');
        var headStr = exp.rows === 1
          ? ('Global CS active \u00B7 chip row 0 \u00B7 ' + dataStr)
          : ('Y' + probeRes.row + ' active \u00B7 chip row ' + probeRes.row + ' \u00B7 ' + dataStr);
        if (currentStep < 4) {
          headStr += ' \u2014 go to step 4 to see the full path';
        }
        dom.probeOut.textContent = headStr;
      } else {
        dom.probeOut.textContent = 'Type a hex address (000\u2013' + toHex3(maxAddr) + ') to trace active path (demo data).';
      }
    }

    renderDiagram(lv, exp, probeRes);
    renderAddressMap(exp, activeProbeRow);

    if (shouldAnnounceStep) {
      announce('Level ' + activeLevel + ', step ' + currentStep + ' of 4: ' + STEP_NAMES[currentStep - 1]);
    }
  }

  function setLevel(nextLv) {
    if (!LEVELS[nextLv] || nextLv === activeLevel) return;
    activeLevel = nextLv;
    currentStep = 1;
    probeSuppressed = true; // clear probe highlight on level change

    var exp = getExpansion().exp;
    if (dom.probeInput) {
      var testRes = parseProbe(dom.probeInput.value, exp);
      if (testRes.state === 'invalid') {
        dom.probeInput.value = '';
      }
    }

    renderAll(true);
  }

  function setStep(nextStep) {
    if (nextStep < 1 || nextStep > 4) return;
    currentStep = nextStep;
    renderAll(true);
  }

  function cacheDom(el) {
    dom = {
      levelsWrap: el.querySelector('.s09-levels'),
      levelTabs: {
        1: el.querySelector('#s09-lv-1'),
        2: el.querySelector('#s09-lv-2'),
        3: el.querySelector('#s09-lv-3')
      },
      taskLine: el.querySelector('#s09-task-line'),
      diagTag: el.querySelector('#s09-diag-tag'),
      diagNote: el.querySelector('#s09-diag-note'),
      wireSvg: el.querySelector('#s09-wire-svg'),
      backBtn: el.querySelector('#s09-back-btn'),
      nextBtn: el.querySelector('#s09-next-btn'),
      stepChips: {
        1: el.querySelector('#s09-st-1'),
        2: el.querySelector('#s09-st-2'),
        3: el.querySelector('#s09-st-3'),
        4: el.querySelector('#s09-st-4')
      },
      stepCaption: el.querySelector('#s09-step-caption'),
      inspArith: el.querySelector('#s09-insp-arith'),
      inspLines: el.querySelector('#s09-insp-lines'),
      verified: el.querySelector('#s09-verified'),
      mapTbody: el.querySelector('#s09-map-tbody'),
      probeInput: el.querySelector('#s09-probe-input'),
      probeHint: el.querySelector('#s09-probe-hint'),
      probeOut: el.querySelector('#s09-probe-out')
    };
  }

  function bindEvents() {
    [1, 2, 3].forEach(function (id) {
      addListener(dom.levelTabs[id], 'click', function () {
        setLevel(id);
      });
    });

    // Left/Right arrows switch levels ONLY while a level tab has focus
    addListener(dom.levelsWrap, 'keydown', function (e) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        var prev = activeLevel > 1 ? activeLevel - 1 : 3;
        setLevel(prev);
        if (dom.levelTabs[prev]) dom.levelTabs[prev].focus();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        var next = activeLevel < 3 ? activeLevel + 1 : 1;
        setLevel(next);
        if (dom.levelTabs[next]) dom.levelTabs[next].focus();
      }
    });

    addListener(dom.backBtn, 'click', function () { setStep(currentStep - 1); });
    addListener(dom.nextBtn, 'click', function () { setStep(currentStep + 1); });

    [1, 2, 3, 4].forEach(function (s) {
      addListener(dom.stepChips[s], 'click', function () {
        setStep(s);
      });
    });

    addListener(dom.probeInput, 'input', function () {
      probeSuppressed = false;
      renderAll(false);
    });

    addListener(dom.probeInput, 'keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        probeSuppressed = false;
        renderAll(false);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.stopPropagation();
      }
    });
  }

  window.Slides = window.Slides || {};
  window.Slides['s09'] = {
    init: function (el) {
      rootEl = el;
      clearListeners();
      activeLevel = 3;
      currentStep = 1;
      probeSuppressed = false;

      cacheDom(el);
      renderExplainFromAttributes(el);
      bindEvents();
      renderAll(false);
    },
    pause: function () {
      // CSS #s09:not(.is-active) automatically pauses flow dashes
    },
    resume: function () {
      renderAll(false);
    },
    destroy: function () {
      clearListeners();
      dom = {};
      rootEl = null;
    }
  };
})();
