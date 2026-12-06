/* ==========================================================================
   Slide s05 — Read and write operations
   Strict 12-col layout, self-contained STEP_DATA for READ (6) and WRITE (5)
   ========================================================================== */
(function () {
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var PLAY_INTERVAL_MS = 1200;

  var rootEl = null;
  var mode = 'read';   // 'read' | 'write'
  var bit = 1;         // stored bit in read mode, new bit in write mode (0 | 1)
  var stepIndex = 0;   // 0-based index into current steps array
  var playTimer = null;
  var pausedMidPlay = false;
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

  function renderExplainFromAttributes(el) {
    var aside = el.querySelector('.s05-explain');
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

  /**
   * Build self-contained step data for READ (6 steps) and WRITE (5 steps).
   * Electrical facts follow F4, F6, F7:
   * - READ preserves Q; 0-side pulls its bit line slightly (~100 mV); sense amp outputs DOUT.
   * - WRITE starts with opposite Q (1 - newBit); access transistor overpowers pull-up on the 1-side.
   */
  function getSteps(opMode, targetBit) {
    if (opMode === 'read') {
      var qVal = targetBit;
      var qbVal = 1 - targetBit;
      var blDroop = qVal === 0 ? 'DROOP' : 'H';
      var blbDroop = qbVal === 0 ? 'DROOP' : 'H';
      var pdFlow = qVal === 0 ? 's05-flow-pd-left' : 's05-flow-pd-right';
      var zeroNode = qVal === 0 ? 'Q' : 'Q-bar';
      var droopLine = qVal === 0 ? 'BL' : 'BL-bar';
      var outLevel = qVal === 1 ? 'H' : 'L';
      var pullDownTx = qVal === 0 ? ['a1', 'n1'] : ['a2', 'n2'];

      return [
        {
          chip: 'IDLE',
          caption: 'The cell is isolated.',
          wl: 'L', bl: 'Z', blb: 'Z', senseEn: 'L', dout: 'Z',
          q: qVal, qb: qbVal,
          qLevel: qVal === 1 ? 'H' : 'L', qbLevel: qbVal === 1 ? 'H' : 'L',
          litBlocks: [],
          litTx: [],
          flows: [],
          splitGap: false,
          tug: null,
          flipped: false
        },
        {
          chip: 'PRECHARGE',
          caption: 'Both bit lines start at the same high level.',
          wl: 'L', bl: 'H', blb: 'H', senseEn: 'L', dout: 'Z',
          q: qVal, qb: qbVal,
          qLevel: qVal === 1 ? 'H' : 'L', qbLevel: qbVal === 1 ? 'H' : 'L',
          litBlocks: ['pre'],
          litTx: [],
          flows: ['s05-flow-pre-bl', 's05-flow-pre-blb'],
          splitGap: false,
          tug: null,
          flipped: false
        },
        {
          chip: 'WL HIGH',
          caption: 'The word line connects the cell to the bit lines.',
          wl: 'H', bl: 'H', blb: 'H', senseEn: 'L', dout: 'Z',
          q: qVal, qb: qbVal,
          qLevel: qVal === 1 ? 'H' : 'L', qbLevel: qbVal === 1 ? 'H' : 'L',
          litBlocks: [],
          litTx: ['a1', 'a2'].concat(pullDownTx),
          flows: [pdFlow],
          splitGap: false,
          tug: null,
          flipped: false
        },
        {
          chip: 'SPLIT',
          caption: 'Only a small difference appears (' + zeroNode + ' = 0 nudges ' + droopLine + '). The cell is tiny and the bit line is long.',
          wl: 'H', bl: blDroop, blb: blbDroop, senseEn: 'L', dout: 'Z',
          q: qVal, qb: qbVal,
          qLevel: qVal === 1 ? 'H' : 'L', qbLevel: qbVal === 1 ? 'H' : 'L',
          litBlocks: [],
          litTx: pullDownTx,
          flows: [pdFlow],
          splitGap: true,
          tug: null,
          flipped: false
        },
        {
          chip: 'SENSE',
          caption: 'The sense amplifier makes the small difference big.',
          wl: 'H', bl: blDroop, blb: blbDroop, senseEn: 'H', dout: outLevel,
          q: qVal, qb: qbVal,
          qLevel: qVal === 1 ? 'H' : 'L', qbLevel: qbVal === 1 ? 'H' : 'L',
          litBlocks: ['sense'],
          litTx: ['a1', 'a2'],
          flows: ['s05-flow-sense-l', 's05-flow-sense-r'],
          splitGap: true,
          tug: null,
          flipped: false
        },
        {
          chip: 'DONE',
          caption: 'The cell kept its value. Reading does not destroy it.',
          wl: 'L', bl: 'H', blb: 'H', senseEn: 'L', dout: outLevel,
          q: qVal, qb: qbVal,
          qLevel: qVal === 1 ? 'H' : 'L', qbLevel: qbVal === 1 ? 'H' : 'L',
          litBlocks: ['pre'],
          litTx: [],
          flows: ['s05-flow-pre-bl', 's05-flow-pre-blb'],
          splitGap: false,
          tug: null,
          flipped: false
        }
      ];
    }

    // WRITE mode: previously stored bit is ALWAYS the opposite of targetBit
    var initQ = 1 - targetBit;
    var initQb = targetBit;
    var blDrive = targetBit === 1 ? 'H' : 'L';
    var blbDrive = targetBit === 1 ? 'L' : 'H';
    var tugPair = targetBit === 0 ? 'A1 vs P1:' : 'A2 vs P2:';
    var winTx = targetBit === 0 ? 'a1' : 'a2';
    var loseTx = targetBit === 0 ? 'p1' : 'p2';
    var wrFlow = targetBit === 0 ? 's05-flow-wr-bl' : 's05-flow-wr-blb';
    var flipFlow = targetBit === 0 ? 's05-flow-flip-q' : 's05-flow-flip-qb';

    return [
      {
        chip: 'IDLE',
        caption: 'Cell initially holds Q = ' + initQ + ' and is isolated from the bit lines.',
        wl: 'L', bl: 'Z', blb: 'Z', senseEn: 'L', dout: 'Z',
        q: initQ, qb: initQb,
        qLevel: initQ === 1 ? 'H' : 'L', qbLevel: initQb === 1 ? 'H' : 'L',
        litBlocks: [],
        litTx: [],
        flows: [],
        splitGap: false,
        tug: null,
        flipped: false
      },
      {
        chip: 'DRIVE',
        caption: 'The write driver forces the bit lines to the new value.',
        wl: 'L', bl: blDrive, blb: blbDrive, senseEn: 'L', dout: 'Z',
        q: initQ, qb: initQb,
        qLevel: initQ === 1 ? 'H' : 'L', qbLevel: initQb === 1 ? 'H' : 'L',
        litBlocks: ['write'],
        litTx: [],
        flows: ['s05-flow-wr-bl', 's05-flow-wr-blb'],
        splitGap: false,
        tug: null,
        flipped: false
      },
      {
        chip: 'WL HIGH',
        caption: targetBit === 0
          ? 'A1 fights pull-up P1 and pulls Q down toward the threshold.'
          : 'A2 fights pull-up P2 and pulls Q-bar down toward the threshold.',
        wl: 'H', bl: blDrive, blb: blbDrive, senseEn: 'L', dout: 'Z',
        q: initQ, qb: initQb,
        qLevel: initQ === 1 ? 'FALL_START' : 'RISE_START',
        qbLevel: initQb === 1 ? 'FALL_START' : 'RISE_START',
        litBlocks: ['write'],
        litTx: ['a1', 'a2'],
        winTx: winTx,
        loseTx: loseTx,
        flows: [wrFlow],
        splitGap: false,
        tug: tugPair,
        flipped: false
      },
      {
        chip: 'FLIP',
        caption: 'Once the pulled node crosses the other inverter\'s threshold, the latch flips.',
        wl: 'H', bl: blDrive, blb: blbDrive, senseEn: 'L', dout: 'Z',
        q: targetBit, qb: 1 - targetBit,
        qLevel: targetBit === 1 ? 'H' : 'L', qbLevel: targetBit === 1 ? 'L' : 'H',
        litBlocks: ['write'],
        litTx: ['a1', 'a2', 'p1', 'p2', 'n1', 'n2'],
        flows: [flipFlow],
        splitGap: false,
        tug: null,
        flipped: true
      },
      {
        chip: 'WL LOW',
        caption: 'Written. It now holds by itself.',
        wl: 'L', bl: 'Z', blb: 'Z', senseEn: 'L', dout: 'Z',
        q: targetBit, qb: 1 - targetBit,
        qLevel: targetBit === 1 ? 'H' : 'L', qbLevel: targetBit === 1 ? 'L' : 'H',
        litBlocks: [],
        litTx: [],
        flows: [],
        splitGap: false,
        tug: null,
        flipped: true
      }
    ];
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

  function setBitLineClass(lineEl, state) {
    if (!lineEl) return;
    lineEl.classList.remove('is-high', 'is-low', 'is-float', 'is-droop');
    if (state === 'H') lineEl.classList.add('is-high');
    else if (state === 'L') lineEl.classList.add('is-low');
    else if (state === 'DROOP') lineEl.classList.add('is-droop');
    else lineEl.classList.add('is-float');
  }

  function formatBitReadout(state) {
    if (state === 'H') return '1';
    if (state === 'L') return '0';
    if (state === 'DROOP') return '1-';
    if (state === 'FALL_START') return '1\u2193';
    if (state === 'RISE_START') return '0\u2191';
    return 'Z';
  }

  function renderChips(steps) {
    var container = dom.chips;
    if (!container) return;
    container.textContent = '';
    for (var i = 0; i < steps.length; i++) {
      (function (idx, step) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'stepper-chip' + (idx === stepIndex ? ' is-active' : '');
        btn.setAttribute('aria-current', idx === stepIndex ? 'step' : 'false');
        btn.textContent = (idx + 1) + ' ' + step.chip;
        btn.addEventListener('click', function () {
          stopPlay();
          stepIndex = idx;
          render();
          announceStep();
        });
        container.appendChild(btn);
      })(i, steps[i]);
    }
  }

  function renderSchematic(step) {
    // 1. Bit lines & WL
    setBitLineClass(dom.blLine, step.bl);
    setBitLineClass(dom.blbLine, step.blb);
    setBitLineClass(dom.botBl, step.bl);
    setBitLineClass(dom.botBlb, step.blb);

    var wlHigh = step.wl === 'H';
    if (dom.wlWire) dom.wlWire.classList.toggle('is-high', wlHigh);
    if (dom.wlDrop) dom.wlDrop.classList.toggle('is-high', wlHigh);

    if (dom.preWire) dom.preWire.classList.toggle('is-high', step.litBlocks.indexOf('pre') !== -1);
    if (dom.senseEnWire) dom.senseEnWire.classList.toggle('is-high', step.senseEn === 'H');
    if (dom.doutWire) dom.doutWire.classList.toggle('is-high', step.dout === 'H');
    if (dom.doutLbl) dom.doutLbl.textContent = 'DOUT: ' + formatBitReadout(step.dout);

    // 2. Blocks (PRE, SENSE, WRITE)
    var blockMap = { pre: dom.devPre, sense: dom.devSense, write: dom.devWrite };
    for (var bKey in blockMap) {
      if (blockMap[bKey]) {
        blockMap[bKey].classList.toggle('is-lit', step.litBlocks.indexOf(bKey) !== -1);
      }
    }

    // 3. Cell transistors
    var txIds = ['a1', 'a2', 'p1', 'p2', 'n1', 'n2'];
    for (var t = 0; t < txIds.length; t++) {
      var id = txIds[t];
      var txEl = dom.tx[id];
      if (!txEl) continue;
      txEl.classList.toggle('is-lit', step.litTx.indexOf(id) !== -1);
      txEl.classList.toggle('is-win', step.winTx === id);
      txEl.classList.toggle('is-lose', step.loseTx === id);
    }

    // 4. Q / Q-bar nodes & cross-wires
    var qHigh = step.q === 1;
    var qbHigh = step.qb === 1;
    if (dom.qDot) dom.qDot.classList.toggle('is-high', qHigh);
    if (dom.qbDot) dom.qbDot.classList.toggle('is-high', qbHigh);
    if (dom.qWire) dom.qWire.classList.toggle('is-high', qHigh);
    if (dom.qbWire) dom.qbWire.classList.toggle('is-high', qbHigh);
    if (dom.qBadge) dom.qBadge.classList.toggle('is-high', qHigh);
    if (dom.qbBadge) dom.qbBadge.classList.toggle('is-high', qbHigh);
    if (dom.qText) {
      dom.qText.textContent = 'Q:' + step.q;
      if (window.SvgFit && dom.qBadge) {
        window.SvgFit.fitLabel(dom.qText, dom.qBadge.querySelector('rect'), { padding: 4, minSize: 15, growRect: false });
      }
    }
    if (dom.qbText) {
      if (window.SvgFit) {
        window.SvgFit.setBarText(dom.qbText, [{ bar: 'Q' }, ':' + step.qb]);
        if (dom.qbBadge) {
          window.SvgFit.fitLabel(dom.qbText, dom.qbBadge.querySelector('rect'), { padding: 4, minSize: 15, growRect: false });
        }
      } else {
        dom.qbText.textContent = '/Q:' + step.qb;
      }
    }

    if (dom.stateBadge) {
      var prefix = mode === 'read' ? 'STORED ' : (step.flipped ? 'WRITTEN ' : 'INITIAL ');
      dom.stateBadge.innerHTML = prefix + 'Q = ' + step.q + ' \u00B7 <span class="bar">Q</span> = ' + step.qb;
      dom.stateBadge.classList.toggle('is-flipped', mode === 'write' && step.flipped);
    }

    // 5. Tug-of-war box (WRITE step 3 only)
    if (dom.tugBox) {
      if (step.tug) {
        dom.tugBox.setAttribute('visibility', 'visible');
        if (dom.tugPair) dom.tugPair.textContent = step.tug;
      } else {
        dom.tugBox.setAttribute('visibility', 'hidden');
      }
    }

    // 6. Animated flow paths
    for (var f = 0; f < dom.flowEls.length; f++) {
      var fEl = dom.flowEls[f];
      fEl.classList.toggle('is-flowing', step.flows.indexOf(fEl.id) !== -1);
    }
  }

  function levelToY(state, yHigh, yLow) {
    var yMid = (yHigh + yLow) / 2;
    if (state === 'H') return yHigh;
    if (state === 'L') return yLow;
    if (state === 'DROOP') return yHigh + 7;
    if (state === 'FALL_START') return yHigh + 5;
    if (state === 'RISE_START') return yLow - 5;
    return yMid;
  }

  function segmentClass(state) {
    if (state === 'H' || state === 'DROOP' || state === 'FALL_START') return 's05-wf-seg-high';
    if (state === 'L' || state === 'RISE_START') return 's05-wf-seg-low';
    return 's05-wf-seg-float';
  }

  function renderWaveforms(steps) {
    var svg = dom.waveSvg;
    if (!svg) return;
    svg.textContent = '';

    var isWrite = mode === 'write';
    var traces = [
      { key: 'wl', tokens: ['WL'] },
      { key: 'bl', tokens: ['BL'] },
      { key: 'blb', tokens: [{ bar: 'BL' }] },
      { key: 'senseEn', tokens: ['SENSE EN'] },
      { key: 'dout', tokens: ['DOUT'] }
    ];
    if (isWrite) {
      /* Combine Q and Q-bar into one clear differential row so >=28px row height + 8px gap fits comfortably */
      traces.push({ key: 'qCombined', tokens: ['Q/', { bar: 'Q' }] });
    }

    var nSteps = steps.length;
    var labelColW = 104;
    var xStart = labelColW + 10;
    var xEnd = 740;
    var dx = (xEnd - xStart) / nSteps;
    var rowH = 28;
    var rowGap = 10;
    var rowStep = rowH + rowGap;
    var yTopPad = 10;
    var bandH = 22;
    var footerPad = isWrite ? 10 : 32;
    var vbHeight = yTopPad + traces.length * rowStep + footerPad;
    svg.setAttribute('viewBox', '0 0 800 ' + vbHeight);

    var gridBottom = yTopPad + traces.length * rowStep - rowGap + 4;

    // Step grid lines (marked decorative so split note doesn't trigger wire collision)
    for (var g = 0; g <= nSteps; g++) {
      var gx = xStart + g * dx;
      svg.appendChild(svgEl('line', {
        x1: gx, y1: 4, x2: gx, y2: gridBottom,
        'class': 's05-wf-grid',
        'data-decor': 'true'
      }));
    }

    // Current step vertical cursor line
    var cursorX = xStart + (stepIndex + 0.5) * dx;
    svg.appendChild(svgEl('line', {
      x1: cursorX, y1: 2, x2: cursorX, y2: gridBottom + 2,
      'class': 's05-wf-cursor',
      'data-decor': 'true'
    }));

    // Render each trace from step 0..stepIndex using SVG polylines
    var splitLabelAdded = false;
    for (var r = 0; r < traces.length; r++) {
      var tr = traces[r];
      var yHigh = yTopPad + r * rowStep;
      var yLow = yHigh + bandH;

      var lblEl = svgEl('text', {
        x: 6, y: yHigh + bandH * 0.78,
        'class': 's05-wf-label'
      });
      if (window.SvgFit) window.SvgFit.setBarText(lblEl, tr.tokens);
      else lblEl.textContent = tr.key.toUpperCase();
      svg.appendChild(lblEl);

      if (tr.key === 'qCombined') {
        // Draw Q (solid high/low) and Q-bar (dashed complementary) in one combined row
        for (var s = 0; s <= stepIndex; s++) {
          var qSt = steps[s].qLevel;
          var qbSt = steps[s].qbLevel;
          var x1 = xStart + s * dx;
          var x2 = xStart + (s + 1) * dx;
          var yQ = levelToY(qSt, yHigh, yLow);
          var yQb = levelToY(qbSt, yHigh, yLow);

          var qPts = (s > 0 ? x1 + ',' + levelToY(steps[s - 1].qLevel, yHigh, yLow) + ' ' : '') +
            x1 + ',' + yQ + ' ' + x2 + ',' + yQ;
          svg.appendChild(svgEl('polyline', {
            points: qPts,
            'class': segmentClass(qSt)
          }));

          var qbPts = (s > 0 ? x1 + ',' + levelToY(steps[s - 1].qbLevel, yHigh, yLow) + ' ' : '') +
            x1 + ',' + yQb + ' ' + x2 + ',' + yQb;
          svg.appendChild(svgEl('polyline', {
            points: qbPts,
            'class': 's05-wf-seg-float'
          }));
        }
        var curQ = steps[stepIndex].q;
        var curQb = steps[stepIndex].qb;
        svg.appendChild(svgEl('text', {
          x: 794, y: yHigh + bandH * 0.78,
          'text-anchor': 'end',
          'class': 's05-wf-val' + (curQ === 1 ? ' is-high' : '')
        }, curQ + '/' + curQb));
        continue;
      }

      // Single-signal trace
      var activeState = steps[stepIndex][tr.key];
      for (var s = 0; s <= stepIndex; s++) {
        var st = steps[s][tr.key];
        var x1 = xStart + s * dx;
        var x2 = xStart + (s + 1) * dx;
        var yCurr = levelToY(st, yHigh, yLow);
        var cls = segmentClass(st);

        if (s > 0) {
          var prevSt = steps[s - 1][tr.key];
          var yPrev = levelToY(prevSt, yHigh, yLow);
          var segPts = yPrev !== yCurr
            ? (x1 + ',' + yPrev + ' ' + x1 + ',' + yCurr + ' ' + x2 + ',' + yCurr)
            : (x1 + ',' + yCurr + ' ' + x2 + ',' + yCurr);
          svg.appendChild(svgEl('polyline', { points: segPts, 'class': cls }));
        } else {
          svg.appendChild(svgEl('polyline', { points: x1 + ',' + yCurr + ' ' + x2 + ',' + yCurr, 'class': cls }));
        }

        // Annotate ~100 mV split gap cleanly in bottom footer gutter below traces & grid
        if (!splitLabelAdded && mode === 'read' && s === 3 && steps[s].splitGap && tr.key === 'blb') {
          splitLabelAdded = true;
          svg.appendChild(svgEl('text', {
            x: (xStart + xEnd) / 2,
            y: vbHeight - 8,
            'text-anchor': 'middle',
            'class': 's05-wf-split-note'
          }, 'about 100 mV split (illustrative)'));
        }
      }

      var valText = formatBitReadout(activeState);
      var valCls = 's05-wf-val';
      if (activeState === 'H' || activeState === 'DROOP' || activeState === 'FALL_START') valCls += ' is-high';
      else if (activeState === 'Z') valCls += ' is-float';

      svg.appendChild(svgEl('text', {
        x: 794, y: yHigh + bandH * 0.78,
        'text-anchor': 'end',
        'class': valCls
      }, valText));
    }
  }

  function renderControls(steps) {
    var isRead = mode === 'read';
    if (dom.modeRead) {
      dom.modeRead.classList.toggle('is-selected', isRead);
      dom.modeRead.setAttribute('aria-pressed', isRead ? 'true' : 'false');
    }
    if (dom.modeWrite) {
      dom.modeWrite.classList.toggle('is-selected', !isRead);
      dom.modeWrite.setAttribute('aria-pressed', !isRead ? 'true' : 'false');
    }
    if (dom.bitLabel) {
      dom.bitLabel.textContent = isRead ? 'STORED BIT' : 'NEW BIT';
    }
    if (dom.bit0) {
      dom.bit0.classList.toggle('is-selected', bit === 0);
      dom.bit0.setAttribute('aria-pressed', bit === 0 ? 'true' : 'false');
    }
    if (dom.bit1) {
      dom.bit1.classList.toggle('is-selected', bit === 1);
      dom.bit1.setAttribute('aria-pressed', bit === 1 ? 'true' : 'false');
    }

    if (dom.prevBtn) dom.prevBtn.disabled = stepIndex <= 0;
    if (dom.nextBtn) dom.nextBtn.disabled = stepIndex >= steps.length - 1;

    if (dom.playBtn) {
      var playing = playTimer !== null;
      dom.playBtn.textContent = playing ? 'PAUSE' : 'PLAY';
      dom.playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }

    renderChips(steps);
  }

  function render() {
    var steps = getSteps(mode, bit);
    if (stepIndex < 0) stepIndex = 0;
    if (stepIndex >= steps.length) stepIndex = steps.length - 1;

    var current = steps[stepIndex];
    renderControls(steps);
    renderSchematic(current);
    renderWaveforms(steps);

    if (dom.stepTag) {
      dom.stepTag.textContent = 'STEP ' + (stepIndex + 1) + '/' + steps.length + ' \u00B7 ' + current.chip;
    }
    if (dom.stepCaption) {
      dom.stepCaption.textContent = current.caption;
    }
  }

  function announceStep() {
    var steps = getSteps(mode, bit);
    var s = steps[stepIndex];
    var bitDesc = (mode === 'read' ? 'stored bit ' : 'new bit ') + bit;
    announce(mode.toUpperCase() + ' mode, ' + bitDesc + ', step ' + (stepIndex + 1) + ' of ' + steps.length + ': ' + s.chip + '. ' + s.caption);
  }

  function stopPlay(keepButtonUpdate) {
    if (playTimer !== null) {
      clearTimeout(playTimer);
      playTimer = null;
    }
    if (keepButtonUpdate !== false && dom.playBtn) {
      dom.playBtn.textContent = 'PLAY';
      dom.playBtn.setAttribute('aria-pressed', 'false');
    }
  }

  function scheduleNextTick() {
    stopPlay(false);
    playTimer = setTimeout(function () {
      playTimer = null;
      var steps = getSteps(mode, bit);
      if (stepIndex < steps.length - 1) {
        stepIndex += 1;
        render();
        announceStep();
        if (stepIndex < steps.length - 1) {
          scheduleNextTick();
        } else {
          renderControls(steps);
        }
      } else {
        renderControls(steps);
      }
    }, PLAY_INTERVAL_MS);
  }

  function startPlay() {
    var steps = getSteps(mode, bit);
    if (stepIndex >= steps.length - 1) {
      stepIndex = 0;
      render();
      announceStep();
    }
    scheduleNextTick();
    renderControls(steps);
  }

  function togglePlay() {
    if (playTimer !== null) {
      pausedMidPlay = false;
      stopPlay();
    } else {
      pausedMidPlay = false;
      startPlay();
    }
  }

  function setMode(nextMode) {
    if (mode === nextMode) return;
    pausedMidPlay = false;
    stopPlay();
    mode = nextMode;
    stepIndex = 0;
    render();
    announceStep();
  }

  function setBit(nextBit) {
    if (bit === nextBit) return;
    pausedMidPlay = false;
    stopPlay();
    bit = nextBit;
    stepIndex = 0;
    render();
    announceStep();
  }

  function stepBy(delta) {
    var steps = getSteps(mode, bit);
    var next = stepIndex + delta;
    if (next < 0 || next >= steps.length) return;
    pausedMidPlay = false;
    stopPlay();
    stepIndex = next;
    render();
    announceStep();
  }

  function resetAll() {
    pausedMidPlay = false;
    stopPlay();
    stepIndex = 0;
    render();
    announceStep();
  }

  function cacheDom(el) {
    dom = {
      body: el.querySelector('.s05-body'),
      modeRead: el.querySelector('#s05-mode-read'),
      modeWrite: el.querySelector('#s05-mode-write'),
      bitLabel: el.querySelector('#s05-bit-label'),
      bit0: el.querySelector('#s05-bit-0'),
      bit1: el.querySelector('#s05-bit-1'),
      prevBtn: el.querySelector('#s05-prev-btn'),
      nextBtn: el.querySelector('#s05-next-btn'),
      playBtn: el.querySelector('#s05-play-btn'),
      resetBtn: el.querySelector('#s05-reset-btn'),
      chips: el.querySelector('#s05-chips'),
      stateBadge: el.querySelector('#s05-state-badge'),
      tugBox: el.querySelector('#s05-tug-box'),
      tugPair: el.querySelector('#s05-tug-pair'),
      blLine: el.querySelector('#s05-bl-line'),
      blbLine: el.querySelector('#s05-blb-line'),
      botBl: el.querySelector('#s05-bot-bl'),
      botBlb: el.querySelector('#s05-bot-blb'),
      wlWire: el.querySelector('#s05-wl-wire'),
      wlDrop: el.querySelector('#s05-wl-drop'),
      preWire: el.querySelector('#s05-pre-wire'),
      senseEnWire: el.querySelector('#s05-sense-en-wire'),
      doutWire: el.querySelector('#s05-dout-wire'),
      doutLbl: el.querySelector('#s05-dout-lbl'),
      devPre: el.querySelector('#s05-dev-pre'),
      devSense: el.querySelector('#s05-dev-sense'),
      devWrite: el.querySelector('#s05-dev-write'),
      tx: {
        a1: el.querySelector('#s05-dev-a1'),
        a2: el.querySelector('#s05-dev-a2'),
        p1: el.querySelector('#s05-dev-p1'),
        p2: el.querySelector('#s05-dev-p2'),
        n1: el.querySelector('#s05-dev-n1'),
        n2: el.querySelector('#s05-dev-n2')
      },
      qDot: el.querySelector('#s05-q-dot'),
      qbDot: el.querySelector('#s05-qb-dot'),
      qWire: el.querySelector('#s05-q-wire'),
      qbWire: el.querySelector('#s05-qb-wire'),
      qBadge: el.querySelector('#s05-q-badge'),
      qbBadge: el.querySelector('#s05-qb-badge'),
      qText: el.querySelector('#s05-q-text'),
      qbText: el.querySelector('#s05-qb-text'),
      flowEls: el.querySelectorAll('.s05-flow'),
      waveSvg: el.querySelector('#s05-wave-svg'),
      stepTag: el.querySelector('#s05-step-tag'),
      stepCaption: el.querySelector('#s05-step-caption')
    };
  }

  function bindEvents() {
    addListener(dom.modeRead, 'click', function () { setMode('read'); });
    addListener(dom.modeWrite, 'click', function () { setMode('write'); });
    addListener(dom.bit0, 'click', function () { setBit(0); });
    addListener(dom.bit1, 'click', function () { setBit(1); });
    addListener(dom.prevBtn, 'click', function () { stepBy(-1); });
    addListener(dom.nextBtn, 'click', function () { stepBy(1); });
    addListener(dom.playBtn, 'click', function () { togglePlay(); });
    addListener(dom.resetBtn, 'click', function () { resetAll(); });

    // Left / Right arrows step ONLY when focus is inside s05 controls
    addListener(dom.body, 'keydown', function (e) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        stepBy(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        stepBy(1);
      }
    });
  }

  window.Slides = window.Slides || {};
  window.Slides['s05'] = {
    init: function (el) {
      rootEl = el;
      clearListeners();
      stopPlay(false);
      mode = 'read';
      bit = 1;
      stepIndex = 0;
      pausedMidPlay = false;

      cacheDom(el);
      renderExplainFromAttributes(el);
      bindEvents();
      render();
    },
    pause: function () {
      if (playTimer !== null) {
        pausedMidPlay = true;
        stopPlay();
      }
    },
    resume: function () {
      if (pausedMidPlay) {
        pausedMidPlay = false;
        scheduleNextTick();
        renderControls(getSteps(mode, bit));
      }
    },
    destroy: function () {
      pausedMidPlay = false;
      stopPlay(false);
      clearListeners();
      dom = {};
      rootEl = null;
    }
  };
})();
