/* ==========================================================================
   Slide s12 — Limitations (Area, Leakage, Cost, Soft Errors + SECDED)
   ========================================================================== */
(function () {
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var INITIAL_DATA = [0, 1, 0, 0, 0, 0, 0, 1]; // 0x41 ('A') -> 2 ones -> P = 0
  var INITIAL_WORD = [0, 1, 0, 0, 0, 0, 0, 1, 0];

  var rootEl = null;
  var bits = INITIAL_WORD.slice(); // 8 data bits + 1 even parity bit P
  var eccOn = false;
  var struckIndices = [];
  var correctedIdx = -1;
  var statusMode = 'ok'; // 'ok' | 'err' | 'undetected' | 'corrected' | 'ecc2' | 'eccReady'
  var showTeachLine = false;

  var strikeTimers = [];
  var pendingEccIdx = -1;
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

  function clearStrikeTimers() {
    for (var i = 0; i < strikeTimers.length; i++) {
      clearTimeout(strikeTimers[i]);
    }
    strikeTimers = [];
  }

  function isReducedMotion() {
    return (
      document.documentElement.classList.contains('reduce-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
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

  function renderExplainFromAttributes(el) {
    var aside = el.querySelector('.s12-explain');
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

  /* Card 3: Cost mini bar chart (computed in JS from 51.5 : 19 : 80) */
  function renderCostMiniChart() {
    var wrap = dom.costChart;
    if (!wrap) return;
    wrap.textContent = '';

    var sramB = (Math.pow(2, 30) * 8 * 6) / 1e9; // ~51.5396 B
    var maxB = 80;
    var items = [
      { label: '1 GB SRAM cells', val: sramB, txt: sramB.toFixed(1) + ' B', isSram: true },
      { label: 'A17 Pro', val: 19, txt: '19 B', isSram: false },
      { label: 'H100', val: 80, txt: '80 B', isSram: false }
    ];

    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var row = document.createElement('div');
      row.className = 's12-bar-row';

      var lbl = document.createElement('span');
      lbl.className = 's12-bar-lbl';
      lbl.textContent = it.label;
      row.appendChild(lbl);

      var track = document.createElement('div');
      track.className = 's12-bar-track';

      var fill = document.createElement('div');
      fill.className = 's12-bar-fill' + (it.isSram ? ' is-sram' : '');
      fill.style.width = ((it.val / maxB) * 100).toFixed(2) + '%';
      track.appendChild(fill);

      var val = document.createElement('span');
      val.className = 's12-bar-val';
      val.textContent = it.txt;

      row.appendChild(track);
      row.appendChild(val);
      wrap.appendChild(row);
    }

    var approx = document.createElement('div');
    approx.className = 's12-cost-approx';
    approx.textContent = 'approximate';
    wrap.appendChild(approx);
  }

  /* Card 4: Soft Errors word SVG + Parity / ECC logic */
  function isCleanWord(arr) {
    for (var i = 0; i < 9; i++) {
      if (arr[i] !== INITIAL_WORD[i]) return false;
    }
    return true;
  }

  function countOnes(arr) {
    var sum = 0;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] === 1) sum += 1;
    }
    return sum;
  }

  function evaluateParityStatus() {
    var odd = (countOnes(bits) % 2) === 1;
    if (odd) {
      statusMode = 'err';
      showTeachLine = false;
      return 'ERROR DETECTED';
    }
    if (isCleanWord(bits)) {
      statusMode = 'ok';
      showTeachLine = false;
      return 'PARITY OK';
    }
    statusMode = 'undetected';
    showTeachLine = true;
    return 'NOT DETECTED (two bits flipped: parity cannot see it)';
  }

  function renderSoftErrors(statusTextOverride) {
    var svg = dom.wordSvg;
    if (svg) {
      svg.textContent = '';
      // 9 cells across x=8..472 inside viewBox="0 0 480 82"
      for (var i = 0; i < 9; i++) {
        var isParity = i === 8;
        var x = isParity ? (10 + i * 48 + 16) : (10 + i * 48);
        var bitVal = bits[i];
        var isStruck = struckIndices.indexOf(i) !== -1;
        var isCorr = correctedIdx === i;

        var g = svgEl('g', {
          'class': 's12-w-cell' +
            (bitVal === 1 ? ' is-one' : '') +
            (isStruck ? ' is-flash' : '') +
            (isCorr ? ' is-corrected' : '')
        });

        var rectId = 's12-w-cell-' + i;
        g.appendChild(svgEl('rect', {
          id: rectId, x: x, y: 14, width: 42, height: 36, rx: 4,
          'class': 's12-w-cell-rect'
        }));
        g.appendChild(svgEl('text', {
          x: x + 21, y: 39, 'data-box': rectId, 'text-anchor': 'middle',
          'class': 's12-w-cell-txt no-halo'
        }, String(bitVal)));

        if (isParity) {
          g.appendChild(svgEl('text', {
            x: x + 21, y: 74, 'text-anchor': 'middle',
            'class': 's12-w-p-lbl'
          }, 'P'));
        }

        if (isStruck) {
          g.appendChild(svgEl('line', {
            x1: x + 10, y1: 1, x2: x + 21, y2: 14,
            'class': 's12-particle'
          }));
        }

        svg.appendChild(g);
      }
    }

    if (dom.eccSw && dom.eccLbl) {
      dom.eccSw.setAttribute('aria-checked', eccOn ? 'true' : 'false');
      dom.eccLbl.textContent = eccOn ? 'ECC ON' : 'ECC OFF';
    }

    if (dom.statusLine) {
      var msg = statusTextOverride || (eccOn ? 'SECDED (corrects 1, detects 2)' : 'PARITY OK');
      dom.statusLine.textContent = msg;
      dom.statusLine.classList.remove('is-err', 'is-corrected', 'is-undetected');
      if (statusMode === 'err' || statusMode === 'ecc2') {
        dom.statusLine.classList.add('is-err');
      } else if (statusMode === 'corrected') {
        dom.statusLine.classList.add('is-corrected');
      } else if (statusMode === 'undetected') {
        dom.statusLine.classList.add('is-undetected');
      }
    }

    if (dom.teachLine) {
      if (showTeachLine && !eccOn) dom.teachLine.removeAttribute('hidden');
      else dom.teachLine.setAttribute('hidden', '');
    }
  }

  function pickDistinctIndices(count) {
    var pool = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    var picked = [];
    for (var i = 0; i < count; i++) {
      var r = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(r, 1)[0]);
    }
    return picked;
  }

  function flushPendingEcc() {
    if (pendingEccIdx >= 0) {
      bits = INITIAL_WORD.slice();
      correctedIdx = pendingEccIdx;
      pendingEccIdx = -1;
      struckIndices = [];
      statusMode = 'corrected';
    }
  }

  function handleStrike(isDouble) {
    clearStrikeTimers();
    if (pendingEccIdx >= 0) {
      flushPendingEcc();
    }

    if (eccOn) {
      // ECC evaluated per strike action on a clean word
      bits = INITIAL_WORD.slice();
      correctedIdx = -1;
      showTeachLine = false;

      if (!isDouble) {
        var idx = pickDistinctIndices(1)[0];
        bits[idx] = bits[idx] ^ 1;
        struckIndices = [idx];
        pendingEccIdx = idx;
        statusMode = 'err';
        renderSoftErrors('SECDED (corrects 1, detects 2): particle hit detected...');

        var corrDelay = isReducedMotion() ? 60 : 420;
        strikeTimers.push(setTimeout(function () {
          bits = INITIAL_WORD.slice();
          correctedIdx = idx;
          pendingEccIdx = -1;
          struckIndices = [];
          statusMode = 'corrected';
          var doneMsg = 'SECDED (corrects 1, detects 2): 1-bit error corrected';
          renderSoftErrors(doneMsg);
          announce(doneMsg);

          strikeTimers.push(setTimeout(function () {
            correctedIdx = -1;
            renderSoftErrors(doneMsg);
          }, 600));
        }, corrDelay));
      } else {
        var pair = pickDistinctIndices(2);
        bits[pair[0]] = bits[pair[0]] ^ 1;
        bits[pair[1]] = bits[pair[1]] ^ 1;
        struckIndices = pair;
        statusMode = 'ecc2';
        var twoMsg = 'SECDED (corrects 1, detects 2): 2-bit error detected, not corrected';
        renderSoftErrors(twoMsg);
        announce(twoMsg);

        strikeTimers.push(setTimeout(function () {
          struckIndices = [];
          renderSoftErrors(twoMsg);
        }, 600));
      }
      return;
    }

    // ECC OFF: strikes accumulate on current word
    var targets = pickDistinctIndices(isDouble ? 2 : 1);
    for (var i = 0; i < targets.length; i++) {
      bits[targets[i]] = bits[targets[i]] ^ 1;
    }
    struckIndices = targets;
    correctedIdx = -1;
    var pMsg = evaluateParityStatus();
    renderSoftErrors(pMsg);
    announce(pMsg);

    strikeTimers.push(setTimeout(function () {
      struckIndices = [];
      renderSoftErrors(pMsg);
    }, 600));
  }

  function handleReset() {
    clearStrikeTimers();
    pendingEccIdx = -1;
    bits = INITIAL_WORD.slice();
    struckIndices = [];
    correctedIdx = -1;
    showTeachLine = false;
    statusMode = eccOn ? 'eccReady' : 'ok';
    var msg = eccOn ? 'SECDED (corrects 1, detects 2)' : 'PARITY OK';
    renderSoftErrors(msg);
    announce('Word reset. ' + msg);
  }

  function toggleEcc() {
    clearStrikeTimers();
    pendingEccIdx = -1;
    eccOn = !eccOn;
    bits = INITIAL_WORD.slice();
    struckIndices = [];
    correctedIdx = -1;
    showTeachLine = false;
    statusMode = eccOn ? 'eccReady' : 'ok';
    var msg = eccOn ? 'SECDED (corrects 1, detects 2)' : 'PARITY OK';
    renderSoftErrors(msg);
    announce(eccOn ? 'ECC enabled. SECDED corrects 1 bit, detects 2 bits.' : 'ECC disabled. Even parity active.');
  }

  function cacheDom(el) {
    dom = {
      costChart: el.querySelector('#s12-cost-chart'),
      jumpBtn: el.querySelector('#s12-jump-s08'),
      wordSvg: el.querySelector('#s12-word-svg'),
      strikeBtn: el.querySelector('#s12-strike-btn'),
      strike2Btn: el.querySelector('#s12-strike2-btn'),
      resetBtn: el.querySelector('#s12-reset-btn'),
      eccSw: el.querySelector('#s12-ecc-sw'),
      eccLbl: el.querySelector('#s12-ecc-lbl'),
      statusLine: el.querySelector('#s12-status-line'),
      teachLine: el.querySelector('#s12-teach-line')
    };
  }

  function bindEvents() {
    addListener(dom.jumpBtn, 'click', function () {
      if (window.Deck && typeof window.Deck.goToSlide === 'function') {
        window.Deck.goToSlide('s08');
      }
    });

    addListener(dom.strikeBtn, 'click', function () { handleStrike(false); });
    addListener(dom.strike2Btn, 'click', function () { handleStrike(true); });
    addListener(dom.resetBtn, 'click', handleReset);
    addListener(dom.eccSw, 'click', toggleEcc);
  }

  window.Slides = window.Slides || {};
  window.Slides['s12'] = {
    init: function (el) {
      rootEl = el;
      clearListeners();
      clearStrikeTimers();

      bits = INITIAL_WORD.slice();
      eccOn = false;
      struckIndices = [];
      correctedIdx = -1;
      pendingEccIdx = -1;
      statusMode = 'ok';
      showTeachLine = false;

      cacheDom(el);
      renderExplainFromAttributes(el);
      renderCostMiniChart();
      bindEvents();
      renderSoftErrors('PARITY OK');
    },
    pause: function () {
      clearStrikeTimers();
      flushPendingEcc();
      struckIndices = [];
      if (statusMode === 'corrected') {
        renderSoftErrors('SECDED (corrects 1, detects 2): 1-bit error corrected');
      } else {
        renderSoftErrors(dom.statusLine ? dom.statusLine.textContent : '');
      }
    },
    resume: function () {
      renderCostMiniChart();
      renderSoftErrors(dom.statusLine ? dom.statusLine.textContent : '');
    },
    destroy: function () {
      clearStrikeTimers();
      clearListeners();
      dom = {};
      rootEl = null;
    }
  };
})();
