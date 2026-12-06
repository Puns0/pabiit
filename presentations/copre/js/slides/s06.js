/* ==========================================================================
   Slide s06 — Array organisation (Centrepiece)
   Uses window.SramModel.{Decoder, SramArray, Cell6T}.
   ========================================================================== */
(function () {
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var rootEl = null;
  var chip = null;
  var addr = 6;        // default 0110b = 6h
  var cs = true;       // chip select active
  var rw = 'R';        // 'R' | 'W'
  var dataIn = 0;      // DI3..DI0 (0..15)
  var activeTab = 1;   // 1 | 2 | 3

  var hoverRow = -1;
  var hoverCol = -1;   // bit index 0..3 (-1 = none)
  var hoverAddrBit = -1; // 0..3 (-1 = none)

  var flashRow = -1;
  var flashTimer = null;
  var shakeTimer = null;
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

  function clearTimers() {
    if (flashTimer !== null) {
      clearTimeout(flashTimer);
      flashTimer = null;
    }
    if (shakeTimer !== null) {
      clearTimeout(shakeTimer);
      shakeTimer = null;
    }
    flashRow = -1;
  }

  function isReducedMotion() {
    if (document.documentElement.classList.contains('reduce-motion')) return true;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function announce(msg) {
    if (window.Deck && typeof window.Deck.announce === 'function') {
      window.Deck.announce(msg);
    }
  }

  function toBin4(val) {
    var s = (val & 0xF).toString(2);
    while (s.length < 4) s = '0' + s;
    return s;
  }

  function toHex1(val) {
    return (val & 0xF).toString(16).toUpperCase();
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

  function renderExplainFromAttributes(el) {
    var aside = el.querySelector('.s06-explain');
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
          li.appendChild(document.createTextNode(' — ' + parts[i].slice(eqIdx + 1).trim()));
        } else {
          li.textContent = parts[i];
        }
        ul.appendChild(li);
      }
      aside.appendChild(ul);
    }
  }

  /* Address bit weight tooltip derived in code */
  function getAddrBitTooltip(bitIdx) {
    var totalWords = 1 << chip.addrBits;
    var halfSpan = 1 << bitIdx;
    if (bitIdx === 3) {
      return 'A3 selects between words 0-7 and 8-' + (totalWords - 1);
    }
    if (bitIdx === 2) {
      return 'A2 selects between words 0-3 and 4-7 inside each half';
    }
    if (bitIdx === 1) {
      return 'A1 selects between 2-word pairs (stride ' + halfSpan + ')';
    }
    return 'A0 picks even or odd words';
  }

  /* Tooltip positioning inside .s06-chip-panel (never covers target) */
  function showTooltip(targetEl, text) {
    var tip = dom.tooltip;
    var panel = dom.chipPanel;
    if (!tip || !panel || !targetEl) return;

    tip.textContent = text;
    tip.classList.remove('is-below');
    tip.setAttribute('aria-hidden', 'false');
    tip.classList.add('is-open');

    var pRect = panel.getBoundingClientRect();
    var tRect = targetEl.getBoundingClientRect();
    var tipRect = tip.getBoundingClientRect();

    var centerX = tRect.left - pRect.left + tRect.width / 2;
    var halfW = tipRect.width / 2;
    var minX = halfW + 8;
    var maxX = Math.max(minX, pRect.width - halfW - 8);
    var clampedX = Math.max(minX, Math.min(maxX, centerX));

    var topAbove = tRect.top - pRect.top - 10;
    var placeBelow = topAbove - tipRect.height < 6;
    var finalTop = placeBelow ? (tRect.bottom - pRect.top + 10) : topAbove;

    tip.classList.toggle('is-below', placeBelow);
    tip.style.left = clampedX + 'px';
    tip.style.top = finalTop + 'px';
  }

  function hideTooltip() {
    if (!dom.tooltip) return;
    dom.tooltip.classList.remove('is-open');
    dom.tooltip.setAttribute('aria-hidden', 'true');
  }

  /* Compute ASCII string from words 0..7 as nibble pairs (high nibble first) */
  function computeAsciiView() {
    var chars = [];
    for (var i = 0; i < 4; i++) {
      var hi = chip.getWord(i * 2) & 0xF;
      var lo = chip.getWord(i * 2 + 1) & 0xF;
      var code = (hi << 4) | lo;
      if (code >= 0x20 && code <= 0x7E) {
        chars.push(String.fromCharCode(code));
      } else {
        chars.push('\u00B7');
      }
    }
    return chars.join(' ');
  }

  /* Grid column & routing coordinates in 1000x752 design pixel viewBox */
  var COL_XS = { 3: 492, 2: 566, 1: 640, 0: 714 };
  var PIN_YS = { 3: 158, 2: 260, 1: 362, 0: 464 };
  var BUS_YS = { 3: 730, 2: 716, 1: 702, 0: 688 };
  var TURN_XS = { 3: 780, 2: 794, 1: 808, 0: 822 };

  function rowYCenter(r) {
    return 52 + r * 34;
  }

  /* Build interactive SVG chip elements once, then update efficiently in renderChip() */
  function buildChipSvg() {
    var gAddr = dom.svgAddr;
    var gDec = dom.svgDec;
    var gGridBg = dom.svgGridBg;
    var gGrid = dom.svgGrid;
    var gBot = dom.svgBot;
    var gPins = dom.svgPins;
    var gFlows = dom.svgFlows;

    gAddr.textContent = '';
    gDec.textContent = '';
    if (gGridBg) gGridBg.textContent = '';
    gGrid.textContent = '';
    gBot.textContent = '';
    gPins.textContent = '';
    gFlows.textContent = '';

    // 1. Address DIP switches A3..A0 + dedicated readout chip slot ABOVE switches (never crossing bus wires)
    gAddr.appendChild(svgEl('text', { x: 94, y: 28, 'text-anchor': 'middle', 'class': 's06-svg-title' }, 'ADDRESS'));
    gAddr.appendChild(svgEl('rect', {
      id: 's06-addr-ro-box', x: 14, y: 36, width: 162, height: 38, rx: 4,
      fill: 'var(--paper)', stroke: 'var(--ink)', 'stroke-width': 1.8
    }));
    dom.addrReadoutSvg = svgEl('text', {
      x: 95, y: 61, 'text-anchor': 'middle', 'data-box': 's06-addr-ro-box',
      'class': 's06-svg-mono no-halo', id: 's06-svg-addr-readout'
    }, '0110b = 6h');
    gAddr.appendChild(dom.addrReadoutSvg);

    dom.addrSwitches = {};
    dom.addrBusWires = {};
    var swXs = { 3: 20, 2: 59, 1: 98, 0: 137 };
    var decInYs = { 3: 320, 2: 356, 1: 392, 0: 428 };

    for (var b = 3; b >= 0; b--) {
      (function (bitIdx) {
        var sx = swXs[bitIdx];
        var cx = sx + 16;
        var sy = 114;

        // Bus wire drops cleanly from switch bottom (y=186) to decoder left edge (x=196)
        var wireD = 'M ' + cx + ' ' + (sy + 72) + ' L ' + cx + ' ' + decInYs[bitIdx] + ' L 196 ' + decInYs[bitIdx];
        var wireEl = svgEl('path', { d: wireD, 'class': 's06-bus-wire', id: 's06-bus-wire-' + bitIdx });
        gAddr.appendChild(wireEl);
        dom.addrBusWires[bitIdx] = wireEl;

        gAddr.appendChild(svgEl('text', {
          x: cx, y: sy - 10, 'text-anchor': 'middle', 'class': 's06-svg-mono'
        }, 'A' + bitIdx));

        var swG = svgEl('g', {
          'class': 's06-addr-sw',
          id: 's06-sw-A' + bitIdx,
          'data-bit': bitIdx,
          role: 'switch',
          tabindex: '0',
          'aria-checked': 'false',
          'aria-label': 'Address bit A' + bitIdx
        });

        swG.appendChild(svgEl('rect', { x: sx - 3, y: sy - 3, width: 38, height: 78, rx: 4, 'class': 's06-sw-focus' }));
        swG.appendChild(svgEl('rect', { x: sx, y: sy, width: 32, height: 72, rx: 3, 'class': 's06-dip-housing' }));
        var rocker = svgEl('rect', { x: sx + 2, y: sy + 38, width: 28, height: 30, rx: 2, 'class': 's06-dip-rocker' });
        var numTxt = svgEl('text', { x: cx, y: sy + 59, 'text-anchor': 'middle', 'class': 's06-dip-num no-halo' }, '0');
        swG.appendChild(rocker);
        swG.appendChild(numTxt);
        gAddr.appendChild(swG);

        dom.addrSwitches[bitIdx] = { group: swG, rocker: rocker, numTxt: numTxt, baseY: sy, cx: cx };

        addListener(swG, 'click', function () {
          toggleAddrBit(bitIdx);
        });
        addListener(swG, 'keydown', function (e) {
          if (e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            toggleAddrBit(bitIdx);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            triggerPulse();
          }
        });
        addListener(swG, 'mouseenter', function () {
          hoverAddrBit = bitIdx;
          updateHoverClasses();
          showTooltip(swG, getAddrBitTooltip(bitIdx));
        });
        addListener(swG, 'mouseleave', function () {
          hoverAddrBit = -1;
          updateHoverClasses();
          hideTooltip();
        });
        addListener(swG, 'focus', function () {
          hoverAddrBit = bitIdx;
          updateHoverClasses();
          showTooltip(swG, getAddrBitTooltip(bitIdx));
        });
        addListener(swG, 'blur', function () {
          hoverAddrBit = -1;
          updateHoverClasses();
          hideTooltip();
        });
      })(b);
    }

    // 2. 4-to-16 Decoder (wide enough for 2 lines + padding) + dedicated Word Line label gutter (WL0..WL15 + hex)
    dom.decGroup = svgEl('g', { 'class': 's06-dec-group', id: 's06-dec-group' });
    dom.decGroup.appendChild(svgEl('rect', { id: 's06-dec-box-rect', x: 196, y: 36, width: 132, height: 546, rx: 4, 'class': 's06-dec-box' }));
    dom.decGroup.appendChild(svgEl('text', {
      x: 262, y: 282, 'text-anchor': 'middle', 'data-box': 's06-dec-box-rect', 'class': 's06-svg-mono no-halo'
    }, '4-to-16'));
    dom.decGroup.appendChild(svgEl('text', {
      x: 262, y: 308, 'text-anchor': 'middle', 'data-box': 's06-dec-box-rect', 'class': 's06-svg-mono no-halo'
    }, 'DECODER'));
    dom.decDisabledTxt = svgEl('text', {
      x: 262, y: 346, 'text-anchor': 'middle', 'data-box': 's06-dec-box-rect',
      'class': 's06-dec-disabled-tag no-halo', visibility: 'hidden'
    }, 'DISABLED');
    dom.decGroup.appendChild(dom.decDisabledTxt);
    gDec.appendChild(dom.decGroup);

    // Label gutter holding WL0..WL15 and hex address 0..F (wires terminate at gutter edges x=344 and x=432..454)
    var gGutter = svgEl('g', { 'data-label-gutter': 'true', id: 's06-wl-gutter' });
    gDec.appendChild(gGutter);

    dom.wlRows = [];
    for (var r = 0; r < 16; r++) {
      (function (rowIdx) {
        var yc = rowYCenter(rowIdx);
        var rowG = svgEl('g', { 'class': 's06-wl-row', 'data-row': rowIdx });
        rowG.appendChild(svgEl('rect', { x: 328, y: yc - 14, width: 126, height: 28, 'class': 's06-wl-hit' }));
        // Wire segment 1: decoder right edge (328) -> gutter start (344)
        rowG.appendChild(svgEl('line', { x1: 328, y1: yc, x2: 344, y2: yc, 'class': 's06-wl-wire' }));
        // Label WLn inside gutter (x=348..396)
        rowG.appendChild(svgEl('text', { x: 348, y: yc + 6, 'text-anchor': 'start', 'class': 's06-wl-lbl' }, 'WL' + rowIdx));
        // Wire segment 2: gutter end (428) -> cell grid left border (456)
        rowG.appendChild(svgEl('line', { x1: 428, y1: yc, x2: 456, y2: yc, 'class': 's06-wl-wire' }));
        gGutter.appendChild(rowG);
        dom.wlRows.push(rowG);

        addListener(rowG, 'mouseenter', function () {
          hoverRow = rowIdx;
          updateHoverClasses();
          showTooltip(rowG, 'WL' + rowIdx + ' (' + toHex1(rowIdx) + 'h)');
        });
        addListener(rowG, 'mouseleave', function () {
          hoverRow = -1;
          updateHoverClasses();
          hideTooltip();
        });
      })(r);
    }

    // 3. 16 x 4 Grid (column headers + row/col background highlights + hex labels in gutter + 64 opaque cells ON TOP of flow dashes)
    dom.colBgs = {};
    for (var cb = 3; cb >= 0; cb--) {
      var cx = COL_XS[cb];
      gGrid.appendChild(svgEl('text', { x: cx, y: 24, 'text-anchor': 'middle', 'class': 's06-svg-title' }, 'D' + cb));
      var colBg = svgEl('rect', { x: cx - 33, y: 36, width: 66, height: 546, rx: 4, 'class': 's06-col-bg' });
      (gGridBg || gGrid).appendChild(colBg);
      dom.colBgs[cb] = colBg;
    }

    dom.rowBgs = [];
    dom.hexLbls = [];
    dom.cells = [];
    for (var gr = 0; gr < 16; gr++) {
      var gyc = rowYCenter(gr);
      var rBg = svgEl('rect', { x: 456, y: gyc - 16.5, width: 294, height: 33, rx: 3, 'class': 's06-row-bg' });
      (gGridBg || gGrid).appendChild(rBg);
      dom.rowBgs.push(rBg);

      var hexL = svgEl('text', { x: 422, y: gyc + 6, 'text-anchor': 'end', 'class': 's06-hex-lbl' }, toHex1(gr));
      gGutter.appendChild(hexL);
      dom.hexLbls.push(hexL);

      var rowCells = {};
      for (var gb = 3; gb >= 0; gb--) {
        (function (rowIdx, bitIdx) {
          var cellX = COL_XS[bitIdx];
          var cellG = svgEl('g', { 'class': 's06-cell', 'data-word': rowIdx, 'data-bit': bitIdx });
          var cellRectId = 's06-cell-r' + rowIdx + '-b' + bitIdx;
          var rect = svgEl('rect', {
            id: cellRectId, x: cellX - 27, y: gyc - 16, width: 54, height: 32, rx: 3, 'class': 's06-cell-rect'
          });
          var txt = svgEl('text', {
            x: cellX, y: gyc + 5.5, 'text-anchor': 'middle', 'data-box': cellRectId, 'class': 's06-svg-cell-txt no-halo'
          }, '0');
          cellG.appendChild(rect);
          cellG.appendChild(txt);
          gGrid.appendChild(cellG);
          rowCells[bitIdx] = { group: cellG, rect: rect, txt: txt };

          addListener(cellG, 'mouseenter', function () {
            showTooltip(cellG, 'word ' + toHex1(rowIdx) + 'h, bit ' + bitIdx);
          });
          addListener(cellG, 'mouseleave', hideTooltip);
        })(gr, gb);
      }
      dom.cells.push(rowCells);
    }

    // 4. Bottom Bit-Line Pairs + SA/WD blocks (sized for 2 lines + 8px padding) + Bus routing to Output Pins
    dom.blPairs = {};
    dom.saBoxes = {};
    for (var bb = 3; bb >= 0; bb--) {
      var bx = COL_XS[bb];
      var blG = svgEl('g', { 'class': 's06-bl-pair', id: 's06-bl-pair-' + bb });
      blG.appendChild(svgEl('line', { x1: bx - 5, y1: 582, x2: bx - 5, y2: 606 }));
      blG.appendChild(svgEl('line', { x1: bx + 5, y1: 582, x2: bx + 5, y2: 606 }));
      (gGridBg || gBot).appendChild(blG);
      dom.blPairs[bb] = blG;

      // Bus track placed on bottom background layer BEFORE SA/WD box fill
      var busD = 'M ' + bx + ' 666 L ' + bx + ' ' + BUS_YS[bb] + ' L ' + TURN_XS[bb] + ' ' + BUS_YS[bb] +
        ' L ' + TURN_XS[bb] + ' ' + PIN_YS[bb] + ' L 840 ' + PIN_YS[bb];
      (gGridBg || gBot).appendChild(svgEl('path', { d: busD, 'class': 's06-bus-wire' }));

      var saBoxId = 's06-sa-box-' + bb;
      var saBox = svgEl('rect', { id: saBoxId, x: bx - 32, y: 606, width: 64, height: 60, rx: 4, 'class': 's06-sa-box' });
      gBot.appendChild(saBox);
      gBot.appendChild(svgEl('text', {
        x: bx, y: 630, 'text-anchor': 'middle', 'data-box': saBoxId, 'class': 's06-svg-label'
      }, 'SA'));
      gBot.appendChild(svgEl('text', {
        x: bx, y: 654, 'text-anchor': 'middle', 'data-box': saBoxId, 'class': 's06-svg-label'
      }, 'WD'));
      dom.saBoxes[bb] = saBox;
    }

    // 5. Output Pins D3..D0 with tri-state buffers
    dom.pins = {};
    for (var pb = 3; pb >= 0; pb--) {
      (function (bitIdx) {
        var py = PIN_YS[bitIdx];
        var pinG = svgEl('g', {
          'class': 's06-pin-group',
          id: 's06-pin-' + bitIdx,
          tabindex: '0',
          'aria-label': 'Output pin D' + bitIdx
        });

        var tri = svgEl('polygon', {
          points: '840,' + (py - 16) + ' 840,' + (py + 16) + ' 874,' + py,
          'class': 's06-pin-tri'
        });
        pinG.appendChild(tri);
        pinG.appendChild(svgEl('line', { x1: 857, y1: py - 26, x2: 857, y2: py - 8, 'class': 's06-bus-wire' }));
        pinG.appendChild(svgEl('line', { x1: 874, y1: py, x2: 892, y2: py, 'class': 's06-bus-wire' }));

        var pinBoxId = 's06-pin-box-' + bitIdx;
        var box = svgEl('rect', { id: pinBoxId, x: 892, y: py - 20, width: 54, height: 40, rx: 4, 'class': 's06-pin-box' });
        var txt = svgEl('text', {
          x: 919, y: py + 7, 'text-anchor': 'middle', 'data-box': pinBoxId, 'class': 's06-pin-txt no-halo'
        }, '0');
        var lbl = svgEl('text', { x: 958, y: py + 7, 'text-anchor': 'start', 'class': 's06-svg-mono' }, 'D' + bitIdx);
        pinG.appendChild(box);
        pinG.appendChild(txt);
        pinG.appendChild(lbl);
        gPins.appendChild(pinG);

        dom.pins[bitIdx] = { group: pinG, tri: tri, box: box, txt: txt };

        addListener(pinG, 'mouseenter', function () {
          hoverCol = bitIdx;
          updateHoverClasses();
          showTooltip(pinG, 'D' + bitIdx + ' column (bit ' + bitIdx + ')');
        });
        addListener(pinG, 'mouseleave', function () {
          hoverCol = -1;
          updateHoverClasses();
          hideTooltip();
        });
        addListener(pinG, 'focus', function () {
          hoverCol = bitIdx;
          updateHoverClasses();
          showTooltip(pinG, 'D' + bitIdx + ' column (bit ' + bitIdx + ')');
        });
        addListener(pinG, 'blur', function () {
          hoverCol = -1;
          updateHoverClasses();
          hideTooltip();
        });
      })(pb);
    }

    // 6. Flow dash paths (placed BELOW grid & bottom blocks so dashes travel on wires, never over digits!)
    dom.flowPaths = {};
    for (var fb = 3; fb >= 0; fb--) {
      var fp = svgEl('path', { 'class': 'flow-dash s06-flow', id: 's06-flow-' + fb });
      gFlows.appendChild(fp);
      dom.flowPaths[fb] = fp;
    }
  }

  function updateHoverClasses() {
    for (var b = 0; b < 4; b++) {
      if (dom.addrBusWires && dom.addrBusWires[b]) {
        dom.addrBusWires[b].classList.toggle('is-hover', hoverAddrBit === b);
      }
    }
    for (var r = 0; r < 16; r++) {
      if (dom.wlRows && dom.wlRows[r]) {
        dom.wlRows[r].classList.toggle('is-hover', hoverRow === r);
      }
      if (dom.rowBgs && dom.rowBgs[r]) {
        dom.rowBgs[r].classList.toggle('is-hover', hoverRow === r);
      }
    }
    for (var cb = 0; cb < 4; cb++) {
      if (dom.colBgs && dom.colBgs[cb]) {
        dom.colBgs[cb].classList.toggle('is-hover', hoverCol === cb);
      }
      if (dom.blPairs && dom.blPairs[cb]) {
        dom.blPairs[cb].classList.toggle('is-hover', hoverCol === cb);
      }
    }
  }

  function renderChipTab() {
    if (!chip) return;
    // Perform live read through SramArray when in READ mode & CS=1, otherwise disabled / Z
    var accessRes = chip.access({ addr: addr, cs: cs ? 1 : 0, rw: rw === 'R' ? 'R' : 'R' });
    // Note: in WRITE mode, do NOT mutate array until PULSE; output is tri-state 'Z'
    var selectedRow = cs ? chip.decode(addr) : null;
    var busVal = (cs && rw === 'R') ? accessRes.dataOut : 'Z';

    // 1. Address DIP switches + readout
    for (var b = 0; b < 4; b++) {
      var bitOn = ((addr >> b) & 1) === 1;
      var sw = dom.addrSwitches[b];
      if (sw) {
        sw.group.classList.toggle('is-on', bitOn);
        sw.group.setAttribute('aria-checked', bitOn ? 'true' : 'false');
        sw.rocker.setAttribute('y', String(bitOn ? sw.baseY + 4 : sw.baseY + 38));
        sw.numTxt.setAttribute('y', String(bitOn ? sw.baseY + 25 : sw.baseY + 59));
        sw.numTxt.textContent = bitOn ? '1' : '0';
      }
      if (dom.addrBusWires[b]) {
        dom.addrBusWires[b].classList.toggle('is-high', bitOn);
      }
    }
    if (dom.addrReadoutSvg) {
      dom.addrReadoutSvg.textContent = toBin4(addr) + 'b = ' + toHex1(addr) + 'h';
    }

    // 2. Decoder & Word Lines
    if (dom.decGroup) {
      dom.decGroup.classList.toggle('is-disabled', !cs);
    }
    if (dom.decDisabledTxt) {
      dom.decDisabledTxt.setAttribute('visibility', cs ? 'hidden' : 'visible');
    }

    var decLines = null;
    chip.decoder.enable = cs;
    decLines = chip.decoder.outputs(addr);

    for (var r = 0; r < 16; r++) {
      var isSel = !!decLines[r];
      var isFlashing = (flashRow === r);
      if (dom.wlRows[r]) dom.wlRows[r].classList.toggle('is-selected', isSel);
      if (dom.rowBgs[r]) {
        dom.rowBgs[r].classList.toggle('is-selected', isSel);
        dom.rowBgs[r].classList.toggle('is-flash', isFlashing);
      }
      if (dom.hexLbls[r]) dom.hexLbls[r].classList.toggle('is-selected', isSel);

      for (var cb = 0; cb < 4; cb++) {
        var qVal = chip.rows[r][cb].q === 1 ? 1 : 0;
        var cell = dom.cells[r][cb];
        cell.group.classList.toggle('is-high', qVal === 1);
        cell.group.classList.toggle('is-flash', isFlashing);
        cell.txt.classList.toggle('is-high', qVal === 1);
        cell.txt.textContent = String(qVal);
      }
    }

    // 3. Sense Amp / Write Driver + Tri-state Output Pins + Flow Dashes
    var flowActive = cs && rw === 'R' && selectedRow !== null;
    for (var pb = 0; pb < 4; pb++) {
      if (dom.saBoxes[pb]) {
        dom.saBoxes[pb].classList.toggle('is-active', cs);
      }
      var pin = dom.pins[pb];
      if (pin) {
        var pinOut = busVal === 'Z' ? 'Z' : String((busVal >> pb) & 1);
        pin.tri.classList.toggle('is-enabled', busVal !== 'Z');
        pin.box.classList.toggle('is-z', pinOut === 'Z');
        pin.box.classList.toggle('is-high', pinOut === '1');
        pin.txt.classList.toggle('is-high', pinOut === '1');
        pin.txt.textContent = pinOut;
      }

      var fp = dom.flowPaths[pb];
      if (fp) {
        if (flowActive) {
          var sx = COL_XS[pb];
          var d = 'M ' + sx + ' 666 L ' + sx + ' ' + BUS_YS[pb] +
            ' L ' + TURN_XS[pb] + ' ' + BUS_YS[pb] + ' L ' + TURN_XS[pb] + ' ' + PIN_YS[pb] +
            ' L 840 ' + PIN_YS[pb];
          fp.setAttribute('d', d);
          fp.classList.add('is-flowing');
        } else {
          fp.classList.remove('is-flowing');
        }
      }
    }

    // 4. Right Controls + Readout Card + ASCII view
    if (dom.csSwitch) {
      dom.csSwitch.setAttribute('aria-checked', cs ? 'true' : 'false');
      dom.csVal.textContent = cs ? '1 (ON)' : '0 (OFF)';
    }
    if (dom.rwSwitch) {
      dom.rwSwitch.setAttribute('aria-checked', rw === 'W' ? 'true' : 'false');
      dom.rwVal.textContent = rw === 'W' ? 'WRITE' : 'READ';
      dom.rwHint.textContent = rw === 'W' ? 'PULSE writes DI3..DI0' : 'reads output on D3..D0';
    }
    for (var db = 0; db < 4; db++) {
      var diOn = ((dataIn >> db) & 1) === 1;
      var btn = dom.diBtns[db];
      if (btn) {
        btn.setAttribute('aria-checked', diOn ? 'true' : 'false');
        btn.querySelector('.s06-dip-bit').textContent = diOn ? '1' : '0';
      }
    }
    if (dom.diHex) {
      dom.diHex.textContent = toHex1(dataIn) + 'h';
    }

    if (dom.roWl) {
      dom.roWl.textContent = cs && selectedRow !== null ? 'WL' + selectedRow : 'none';
      dom.roWl.classList.toggle('is-high', cs && selectedRow !== null);
    }
    if (dom.roOp) {
      dom.roOp.textContent = !cs ? 'DISABLED' : (rw === 'W' ? 'WRITE' : 'READ');
      dom.roOp.classList.toggle('is-high', cs);
    }
    if (dom.roBus) {
      dom.roBus.textContent = busVal === 'Z' ? 'Z' : (toBin4(busVal) + 'b = ' + toHex1(busVal) + 'h');
      dom.roBus.classList.toggle('is-high', busVal !== 'Z');
    }
    if (dom.asciiVal) {
      dom.asciiVal.textContent = computeAsciiView();
    }
  }

  /* TAB 2: REAL LAYOUT (static 16x4 vs 8x8 from SramArray.fold2D(3, 1)) */
  function renderLayoutTab() {
    var svg = dom.layoutSvg;
    if (!svg || !chip) return;
    svg.textContent = '';

    var exampleAddr = addr;
    var foldMap = chip.fold2D(3, 1);
    var pos = foldMap[exampleAddr];
    var exampleHex = toHex1(exampleAddr) + 'h';

    // Left figure: FIG 6.2a: 16 x 4 (one long column) inside 1160x440 viewBox
    svg.appendChild(svgEl('text', { x: 255, y: 24, 'text-anchor': 'middle', 'class': 's06-l2-title' }, 'FIG 6.2a: 16 x 4 (one long column)'));
    svg.appendChild(svgEl('text', { x: 34, y: 204, 'text-anchor': 'middle', 'class': 's06-l2-soft' }, 'A3..A0'));
    svg.appendChild(svgEl('line', { x1: 72, y1: 198, x2: 92, y2: 198, stroke: '#1C1A16', 'stroke-width': 2.2 }));
    svg.appendChild(svgEl('rect', { id: 's06-l2-dec1', x: 92, y: 46, width: 92, height: 344, rx: 4, fill: '#F2EBDC', stroke: '#1C1A16', 'stroke-width': 2 }));
    svg.appendChild(svgEl('text', { x: 138, y: 208, 'data-box': 's06-l2-dec1', 'text-anchor': 'middle', 'class': 's06-l2-mono' }, '4-to-16'));
    svg.appendChild(svgEl('text', { x: 138, y: 234, 'data-box': 's06-l2-dec1', 'text-anchor': 'middle', 'class': 's06-l2-soft' }, 'row dec'));

    var gL2Gutter = svgEl('g', { 'data-label-gutter': 'true' });
    svg.appendChild(gL2Gutter);

    for (var r1 = 0; r1 < 16; r1++) {
      var y1 = 44 + r1 * 23.5;
      var isEx1 = r1 === exampleAddr;
      svg.appendChild(svgEl('line', {
        x1: 184, y1: y1 + 9.5, x2: 196, y2: y1 + 9.5,
        stroke: isEx1 ? '#E23D1B' : '#5B5648',
        'stroke-width': isEx1 ? 3 : 1.5
      }));
      gL2Gutter.appendChild(svgEl('text', {
        x: 214, y: y1 + 14.5, 'text-anchor': 'end',
        'class': isEx1 ? 's06-l2-hi' : 's06-l2-soft'
      }, toHex1(r1)));
      svg.appendChild(svgEl('line', {
        x1: 218, y1: y1 + 9.5, x2: 228, y2: y1 + 9.5,
        stroke: isEx1 ? '#E23D1B' : '#5B5648',
        'stroke-width': isEx1 ? 3 : 1.5
      }));

      if (isEx1) {
        svg.appendChild(svgEl('rect', {
          x: 226, y: y1 - 1, width: 154, height: 21, rx: 3,
          fill: '#F6C9BC', stroke: '#E23D1B', 'stroke-width': 2.2
        }));
      }
      for (var b1 = 3; b1 >= 0; b1--) {
        var cx1 = 232 + (3 - b1) * 36;
        var bit1 = chip.rows[r1][b1].q === 1 ? 1 : 0;
        svg.appendChild(svgEl('rect', {
          x: cx1, y: y1, width: 30, height: 19, rx: 2,
          fill: bit1 ? '#E23D1B' : '#F2EBDC',
          stroke: isEx1 ? '#E23D1B' : '#1C1A16',
          'stroke-width': isEx1 ? 1.8 : 1.2
        }));
        svg.appendChild(svgEl('text', {
          x: cx1 + 15, y: y1 + 14.5, 'text-anchor': 'middle',
          'font-family': 'IBM Plex Mono, monospace', 'font-size': 16, 'font-weight': 500,
          'class': 'no-halo',
          fill: bit1 ? '#F2EBDC' : '#1C1A16'
        }, String(bit1)));
      }
      if (isEx1) {
        svg.appendChild(svgEl('text', { x: 388, y: y1 + 14.5, 'class': 's06-l2-hi' }, '\u2190 word ' + exampleHex));
      }
    }
    svg.appendChild(svgEl('text', { x: 298, y: 452, 'text-anchor': 'middle', 'class': 's06-l2-soft' }, 'tall column = long bit lines'));

    // Divider
    svg.appendChild(svgEl('line', { x1: 520, y1: 30, x2: 520, y2: 452, stroke: '#B8B09E', 'stroke-width': 1.5, 'stroke-dasharray': '5 5', 'data-decor': 'true' }));

    // Right figure: FIG 6.2b: 8 x 8 (roughly square)
    svg.appendChild(svgEl('text', { x: 840, y: 24, 'text-anchor': 'middle', 'class': 's06-l2-title' }, 'FIG 6.2b: 8 x 8 (roughly square)'));
    svg.appendChild(svgEl('text', { x: 568, y: 158, 'text-anchor': 'middle', 'class': 's06-l2-soft' }, 'A3 A2 A1'));
    svg.appendChild(svgEl('line', { x1: 616, y1: 152, x2: 632, y2: 152, stroke: '#1C1A16', 'stroke-width': 2.2 }));
    svg.appendChild(svgEl('rect', { id: 's06-l2-dec2', x: 632, y: 60, width: 90, height: 204, rx: 4, fill: '#F2EBDC', stroke: '#1C1A16', 'stroke-width': 2 }));
    svg.appendChild(svgEl('text', { x: 677, y: 154, 'data-box': 's06-l2-dec2', 'text-anchor': 'middle', 'class': 's06-l2-mono' }, '3-to-8'));
    svg.appendChild(svgEl('text', { x: 677, y: 180, 'data-box': 's06-l2-dec2', 'text-anchor': 'middle', 'class': 's06-l2-soft' }, 'row dec'));

    svg.appendChild(svgEl('text', { x: 856, y: 50, 'text-anchor': 'middle', 'class': 's06-l2-soft' }, 'Group 0 (A0=0)'));
    svg.appendChild(svgEl('text', { x: 1034, y: 50, 'text-anchor': 'middle', 'class': 's06-l2-soft' }, 'Group 1 (A0=1)'));

    for (var r2 = 0; r2 < 8; r2++) {
      var y2 = 64 + r2 * 26;
      var isRowEx = r2 === pos.row;
      svg.appendChild(svgEl('line', {
        x1: 722, y1: y2 + 11, x2: 734, y2: y2 + 11,
        stroke: isRowEx ? '#E23D1B' : '#5B5648',
        'stroke-width': isRowEx ? 3 : 1.6
      }));
      gL2Gutter.appendChild(svgEl('text', {
        x: 762, y: y2 + 17, 'text-anchor': 'end',
        'class': isRowEx ? 's06-l2-hi' : 's06-l2-soft'
      }, 'R' + r2));
      svg.appendChild(svgEl('line', {
        x1: 766, y1: y2 + 11, x2: 778, y2: y2 + 11,
        stroke: isRowEx ? '#E23D1B' : '#5B5648',
        'stroke-width': isRowEx ? 3 : 1.6
      }));

      for (var grp = 0; grp < 2; grp++) {
        var flatAddr = (r2 << 1) | grp;
        var gStartX = grp === 0 ? 780 : 958;
        var isTargetGrp = isRowEx && grp === pos.colGroup;

        svg.appendChild(svgEl('rect', {
          x: gStartX - 3, y: y2 - 1, width: 154, height: 24, rx: 3,
          fill: isTargetGrp ? '#F6C9BC' : (grp === 1 ? '#DDD2B8' : '#F2EBDC'),
          stroke: isTargetGrp ? '#E23D1B' : 'transparent',
          'stroke-width': isTargetGrp ? 2.4 : 0
        }));

        for (var b2 = 3; b2 >= 0; b2--) {
          var cx2 = gStartX + (3 - b2) * 37;
          var bit2 = chip.rows[flatAddr][b2].q === 1 ? 1 : 0;
          svg.appendChild(svgEl('rect', {
            x: cx2, y: y2 + 1, width: 32, height: 20, rx: 2,
            fill: bit2 ? '#E23D1B' : '#F2EBDC',
            stroke: isTargetGrp ? '#E23D1B' : '#1C1A16',
            'stroke-width': isTargetGrp ? 1.8 : 1.2
          }));
          svg.appendChild(svgEl('text', {
            x: cx2 + 16, y: y2 + 16.5, 'text-anchor': 'middle',
            'font-family': 'IBM Plex Mono, monospace', 'font-size': 16, 'font-weight': 500,
            'class': 'no-halo',
            fill: bit2 ? '#F2EBDC' : '#1C1A16'
          }, String(bit2)));
        }
      }
    }

    // Column Multiplexer below 8x8 grid driven by A0
    svg.appendChild(svgEl('line', { x1: 856, y1: 272, x2: 856, y2: 304, stroke: pos.colGroup === 0 ? '#E23D1B' : '#5B5648', 'stroke-width': pos.colGroup === 0 ? 3 : 1.8 }));
    svg.appendChild(svgEl('line', { x1: 1034, y1: 272, x2: 1034, y2: 304, stroke: pos.colGroup === 1 ? '#E23D1B' : '#5B5648', 'stroke-width': pos.colGroup === 1 ? 3 : 1.8 }));

    svg.appendChild(svgEl('polygon', {
      points: '754,304 1136,304 1094,366 796,366',
      fill: '#F2EBDC', stroke: '#1C1A16', 'stroke-width': 2.2
    }));
    svg.appendChild(svgEl('text', { x: 945, y: 341, 'text-anchor': 'middle', 'class': 's06-l2-mono' }, 'COLUMN MUX (picks group ' + pos.colGroup + ')'));
    svg.appendChild(svgEl('line', { x1: 734, y1: 332, x2: 773, y2: 332, stroke: '#E23D1B', 'stroke-width': 2.4 }));
    svg.appendChild(svgEl('text', { x: 726, y: 338, 'text-anchor': 'end', 'class': 's06-l2-hi' }, 'A0'));

    svg.appendChild(svgEl('line', { x1: 945, y1: 366, x2: 945, y2: 404, stroke: '#E23D1B', 'stroke-width': 2.6 }));
    svg.appendChild(svgEl('text', { x: 945, y: 436, 'text-anchor': 'middle', 'class': 's06-l2-hi' },
      exampleHex + ' \u2192 row ' + pos.row + ', col group ' + pos.colGroup + ' (4 bits out)'));
  }

  /* TAB 3: CAPACITY (static datasheet table computed in JS) */
  function renderCapacityTab() {
    var tbody = dom.capTbody;
    var notes = dom.capNotes;
    if (!tbody || !notes) return;
    tbody.textContent = '';
    notes.textContent = '';

    var wordBits = 4;
    for (var n = 2; n <= 6; n++) {
      var words = Math.pow(2, n);
      var totalBits = words * wordBits;
      var tr = document.createElement('tr');
      if (n === 4) {
        tr.className = 'is-this-chip';
      }

      var tdN = document.createElement('th');
      tdN.scope = 'row';
      tdN.textContent = String(n);
      tr.appendChild(tdN);

      var tdWords = document.createElement('td');
      tdWords.textContent = words + ' words';
      tr.appendChild(tdWords);

      var tdFormula = document.createElement('td');
      tdFormula.innerHTML = '2<sup>' + n + '</sup> words &times; ' + wordBits + ' bits';
      tr.appendChild(tdFormula);

      var tdTotal = document.createElement('td');
      tdTotal.textContent = totalBits + ' bits';
      tr.appendChild(tdTotal);

      var tdNote = document.createElement('td');
      if (n === 4) {
        var badge = document.createElement('span');
        badge.className = 's06-this-chip-badge';
        badge.textContent = 'this chip';
        tdNote.appendChild(badge);
      } else {
        tdNote.textContent = n === 2 ? 'baseline' : '2\u00D7 previous';
      }
      tr.appendChild(tdNote);

      tbody.appendChild(tr);
    }

    var exRow = document.createElement('div');
    exRow.className = 's06-cap-ex-row';

    var ex10 = document.createElement('span');
    ex10.textContent = 'n = 10: ' + Math.pow(2, 10) + ' words = 1K';
    var ex20 = document.createElement('span');
    ex20.textContent = 'n = 20: ' + Math.pow(2, 20).toLocaleString('en-US') + ' words = 1M';
    exRow.appendChild(ex10);
    exRow.appendChild(ex20);

    var lead = document.createElement('p');
    lead.className = 's06-cap-lead';
    lead.textContent = 'Every extra address line doubles the capacity.';

    notes.appendChild(exRow);
    notes.appendChild(lead);
  }

  /* Interactions */
  function toggleAddrBit(bitIdx) {
    addr = addr ^ (1 << bitIdx);
    renderChipTab();
    if (activeTab === 2) renderLayoutTab();
    var bitVal = (addr >> bitIdx) & 1;
    announce('Address bit A' + bitIdx + ' set to ' + bitVal + '. Address ' + toBin4(addr) + ' binary, ' + toHex1(addr) + ' hex.');
  }

  function toggleDataInBit(bitIdx) {
    dataIn = dataIn ^ (1 << bitIdx);
    renderChipTab();
    announce('Data in DI' + bitIdx + ' set to ' + ((dataIn >> bitIdx) & 1) + ', value ' + toHex1(dataIn) + ' hex.');
  }

  function toggleCs() {
    cs = !cs;
    if (dom.actionMsg) {
      dom.actionMsg.textContent = cs ? 'CS enabled.' : 'CS disabled: bus is tri-state (Z).';
      dom.actionMsg.classList.remove('is-warn', 'is-ok');
    }
    renderChipTab();
    announce(cs ? 'Chip select enabled.' : 'Chip select off. Outputs at high impedance Z.');
  }

  function toggleRw() {
    rw = rw === 'R' ? 'W' : 'R';
    if (dom.actionMsg) {
      dom.actionMsg.textContent = rw === 'W' ? 'WRITE mode armed. Click PULSE to write.' : 'READ mode active.';
      dom.actionMsg.classList.remove('is-warn', 'is-ok');
    }
    renderChipTab();
    announce('Operation mode switched to ' + (rw === 'W' ? 'WRITE' : 'READ') + '.');
  }

  function triggerPulse() {
    if (!cs) {
      if (dom.actionMsg) {
        dom.actionMsg.textContent = 'Chip not selected: nothing happens';
        dom.actionMsg.classList.remove('is-ok');
        dom.actionMsg.classList.add('is-warn');
      }
      if (!isReducedMotion() && dom.ctrlPanel) {
        dom.ctrlPanel.classList.remove('is-shaking');
        void dom.ctrlPanel.offsetWidth;
        dom.ctrlPanel.classList.add('is-shaking');
        if (shakeTimer !== null) clearTimeout(shakeTimer);
        shakeTimer = setTimeout(function () {
          shakeTimer = null;
          if (dom.ctrlPanel) dom.ctrlPanel.classList.remove('is-shaking');
        }, 280);
      }
      announce('Chip not selected: nothing happens.');
      return;
    }

    if (rw === 'W') {
      var wr = chip.access({ addr: addr, data: dataIn, cs: 1, rw: 'W' });
      flashRow = wr.selectedRow;
      if (flashTimer !== null) clearTimeout(flashTimer);
      flashTimer = setTimeout(function () {
        flashTimer = null;
        flashRow = -1;
        renderChipTab();
      }, 600);

      if (dom.actionMsg) {
        dom.actionMsg.textContent = 'Wrote ' + toBin4(dataIn) + 'b (' + toHex1(dataIn) + 'h) to WL' + wr.selectedRow + '.';
        dom.actionMsg.classList.remove('is-warn');
        dom.actionMsg.classList.add('is-ok');
      }
      renderChipTab();
      announce('Wrote ' + toHex1(dataIn) + ' hex into word ' + toHex1(addr) + ' hex.');
    } else {
      var rd = chip.access({ addr: addr, cs: 1, rw: 'R' });
      if (dom.actionMsg) {
        dom.actionMsg.textContent = 'Read ' + toBin4(rd.dataOut) + 'b (' + toHex1(rd.dataOut) + 'h) from WL' + rd.selectedRow + '.';
        dom.actionMsg.classList.remove('is-warn');
        dom.actionMsg.classList.add('is-ok');
      }
      renderChipTab();
      announce('Read ' + toHex1(rd.dataOut) + ' hex from word ' + toHex1(addr) + ' hex.');
    }
  }

  function resetMemory() {
    clearTimers();
    chip.resetPreload();
    if (dom.actionMsg) {
      dom.actionMsg.textContent = 'Memory reset to "SRAM" preload.';
      dom.actionMsg.classList.remove('is-warn');
      dom.actionMsg.classList.add('is-ok');
    }
    renderChipTab();
    if (activeTab === 2) renderLayoutTab();
    announce('Memory reset to S R A M preload.');
  }

  function setTab(nextTab) {
    if (nextTab < 1 || nextTab > 3) return;
    activeTab = nextTab;
    hideTooltip();

    for (var i = 1; i <= 3; i++) {
      var tabBtn = dom.tabs[i];
      var panel = dom.views[i];
      var isCur = i === activeTab;
      if (tabBtn) {
        tabBtn.classList.toggle('is-active', isCur);
        tabBtn.setAttribute('aria-selected', isCur ? 'true' : 'false');
      }
      if (panel) {
        if (isCur) panel.removeAttribute('hidden');
        else panel.setAttribute('hidden', '');
      }
    }

    if (activeTab === 1) renderChipTab();
    else if (activeTab === 2) renderLayoutTab();
    else if (activeTab === 3) renderCapacityTab();

    announce('Tab ' + activeTab + ' selected.');
  }

  function cacheDom(el) {
    dom = {
      tabsWrap: el.querySelector('.s06-tabs'),
      tabs: {
        1: el.querySelector('#s06-tab-1'),
        2: el.querySelector('#s06-tab-2'),
        3: el.querySelector('#s06-tab-3')
      },
      views: {
        1: el.querySelector('#s06-view-1'),
        2: el.querySelector('#s06-view-2'),
        3: el.querySelector('#s06-view-3')
      },
      chipPanel: el.querySelector('.s06-chip-panel'),
      chipSvg: el.querySelector('#s06-chip-svg'),
      svgAddr: el.querySelector('#s06-svg-addr'),
      svgDec: el.querySelector('#s06-svg-dec'),
      svgGridBg: el.querySelector('#s06-svg-grid-bg'),
      svgGrid: el.querySelector('#s06-svg-grid'),
      svgBot: el.querySelector('#s06-svg-bottom'),
      svgPins: el.querySelector('#s06-svg-pins'),
      svgFlows: el.querySelector('#s06-svg-flows'),
      tooltip: el.querySelector('#s06-tooltip'),
      ctrlPanel: el.querySelector('#s06-ctrl-panel'),
      csSwitch: el.querySelector('#s06-cs-switch'),
      csVal: el.querySelector('#s06-cs-val'),
      rwSwitch: el.querySelector('#s06-rw-switch'),
      rwVal: el.querySelector('#s06-rw-val'),
      rwHint: el.querySelector('#s06-rw-hint'),
      diBtns: {
        3: el.querySelector('#s06-di-3'),
        2: el.querySelector('#s06-di-2'),
        1: el.querySelector('#s06-di-1'),
        0: el.querySelector('#s06-di-0')
      },
      diHex: el.querySelector('#s06-di-hex'),
      pulseBtn: el.querySelector('#s06-pulse-btn'),
      resetBtn: el.querySelector('#s06-reset-btn'),
      actionMsg: el.querySelector('#s06-action-msg'),
      roWl: el.querySelector('#s06-ro-wl'),
      roOp: el.querySelector('#s06-ro-op'),
      roBus: el.querySelector('#s06-ro-bus'),
      asciiVal: el.querySelector('#s06-ascii-val'),
      layoutSvg: el.querySelector('#s06-layout-svg'),
      capTbody: el.querySelector('#s06-cap-tbody'),
      capNotes: el.querySelector('#s06-cap-notes')
    };
  }

  function bindEvents() {
    [1, 2, 3].forEach(function (tIdx) {
      addListener(dom.tabs[tIdx], 'click', function () {
        setTab(tIdx);
      });
    });

    // Left / Right arrow keys switch tabs ONLY while a tab button has focus
    addListener(dom.tabsWrap, 'keydown', function (e) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        var prev = activeTab > 1 ? activeTab - 1 : 3;
        setTab(prev);
        if (dom.tabs[prev]) dom.tabs[prev].focus();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        var next = activeTab < 3 ? activeTab + 1 : 1;
        setTab(next);
        if (dom.tabs[next]) dom.tabs[next].focus();
      }
    });

    addListener(dom.csSwitch, 'click', toggleCs);
    addListener(dom.rwSwitch, 'click', toggleRw);

    [3, 2, 1, 0].forEach(function (b) {
      addListener(dom.diBtns[b], 'click', function () {
        toggleDataInBit(b);
      });
    });

    addListener(dom.pulseBtn, 'click', triggerPulse);
    addListener(dom.resetBtn, 'click', resetMemory);

    // Enter triggers PULSE when focus is on a switch or on the control panel (buttons keep native action)
    addListener(dom.ctrlPanel, 'keydown', function (e) {
      if (e.key === 'Enter') {
        var target = e.target;
        var tag = target && target.tagName;
        var role = target && target.getAttribute && target.getAttribute('role');
        if (role === 'switch' || target === dom.ctrlPanel || tag !== 'BUTTON') {
          e.preventDefault();
          e.stopPropagation();
          triggerPulse();
        }
      }
    });
  }

  window.Slides = window.Slides || {};
  window.Slides['s06'] = {
    init: function (el) {
      rootEl = el;
      clearListeners();
      clearTimers();

      try {
        if (!window.SramModel || typeof window.SramModel.SramArray !== 'function') {
          throw new Error('SramModel.SramArray unavailable');
        }
        chip = new window.SramModel.SramArray(4, 4);
        chip.resetPreload();
        addr = 6;
        cs = true;
        rw = 'R';
        dataIn = 0;
        activeTab = 1;

        cacheDom(el);
        if (!dom.chipSvg) throw new Error('Chip SVG missing');
        renderExplainFromAttributes(el);
        buildChipSvg();
        bindEvents();
        renderCapacityTab();
        setTab(1);
      } catch (err) {
        if (window.Deck && typeof window.Deck.renderSimFallback === 'function') {
          window.Deck.renderSimFallback(el.querySelector('.s06-stage'), 'Sim unavailable \u2014 see static figure (' + err.message + ')');
        }
      }
    },
    pause: function () {
      clearTimers();
      if (dom.ctrlPanel) dom.ctrlPanel.classList.remove('is-shaking');
      if (dom.flowPaths) {
        for (var b = 0; b < 4; b++) {
          if (dom.flowPaths[b]) dom.flowPaths[b].classList.remove('is-flowing');
        }
      }
    },
    resume: function () {
      if (activeTab === 1) renderChipTab();
      else if (activeTab === 2) renderLayoutTab();
    },
    destroy: function () {
      clearTimers();
      clearListeners();
      dom = {};
      chip = null;
      rootEl = null;
    }
  };
})();
