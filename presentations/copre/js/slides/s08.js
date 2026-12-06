/* ==========================================================================
   Slide s08 — SRAM vs DRAM (Compare, Decay Race, The Cost + Sticky N4)
   ========================================================================== */
(function () {
  var SIM_RATIO = 10; // 1 simulated ms = 100 real ms -> 10 sim ms per real second
  var REFRESH_PERIOD_MS = 64;
  var LEVEL_AT_64_MS = 55; // falls linearly from 100% to 55% at t=64ms (~71.1ms at 50%)
  var DRAIN_PER_SIM_MS = (100 - LEVEL_AT_64_MS) / REFRESH_PERIOD_MS; // 45/64 % per sim ms
  var THRESHOLD_PCT = 50;
  var MAX_UNREFRESHED_MS = 100;

  var N4_DATA = {
    id: 'N4',
    slide: 's08',
    label: 'BEHIND THE SCREEN \u00B7 04/06',
    question: "SRAM is faster. So why isn't all your RAM SRAM?",
    answer:
      'Because of the transistor bill. 1 GB is about 8.6 billion bits. At 6 transistors per bit that is ' +
      'about 51.5 billion transistors, just for the storage cells. A flagship phone chip has about 19 billion in total.'
  };

  if (window.StickyNotes && typeof window.StickyNotes.register === 'function') {
    window.StickyNotes.register({ N4: N4_DATA });
  }

  var rootEl = null;
  var activeTab = 1; // 1 | 2 | 3

  // Tab 2 Decay Race state (single rAF loop)
  var raceRunning = false;
  var refreshEnabled = true;
  var totalSimMs = 0;
  var cycleSimMs = 0; // time elapsed since start or last refresh
  var dramLevel = 100;
  var refreshCount = 0;
  var dataLost = false;
  var rafId = null;
  var lastFrameTs = null;
  var pumpTimer = null;

  // Tab 3 Cost state (computed in JS)
  var costTimers = [];
  var stickyObserver = null;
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

  function renderExplainFromAttributes(el) {
    var aside = el.querySelector('.s08-explain');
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

  /* ========================================================================
     TAB 1: Row hover/focus highlighting on cell SVG
     ======================================================================== */
  function setCompareHighlight(part, activeTr) {
    if (dom.cmpRows) {
      for (var i = 0; i < dom.cmpRows.length; i++) {
        dom.cmpRows[i].classList.toggle('is-lit', dom.cmpRows[i] === activeTr);
      }
    }
    if (dom.cellsSvg) {
      dom.cellsSvg.classList.remove('lit-cell', 'lit-holds', 'lit-area');
      if (part === 'cell' || part === 'holds' || part === 'area') {
        dom.cellsSvg.classList.add('lit-' + part);
      }
    }
  }

  /* ========================================================================
     TAB 2: Decay Race simulation (single rAF loop)
     ======================================================================== */
  function stopRaceLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastFrameTs = null;
    if (dom.raceSvg) dom.raceSvg.classList.remove('is-running');
  }

  function clearPumpTimer() {
    if (pumpTimer !== null) {
      clearTimeout(pumpTimer);
      pumpTimer = null;
    }
    if (dom.pump) dom.pump.setAttribute('visibility', 'hidden');
  }

  function showRefreshPulse() {
    clearPumpTimer();
    if (!dom.pump) return;
    dom.pump.setAttribute('visibility', 'visible');
    pumpTimer = setTimeout(function () {
      pumpTimer = null;
      if (dom.pump) dom.pump.setAttribute('visibility', 'hidden');
    }, isReducedMotion() ? 350 : 650);
  }

  function renderRace() {
    // Tank height: y=60..174 -> max height 114
    var clampedPct = Math.max(0, Math.min(100, dramLevel));
    var h = (clampedPct / 100) * 114;
    var y = 60 + (114 - h);
    if (dom.tankFill) {
      dom.tankFill.setAttribute('y', y.toFixed(1));
      dom.tankFill.setAttribute('height', h.toFixed(1));
    }

    if (dom.dramBitBox && dom.dramBitTxt && dom.lostBadge && dom.dramBitSub) {
      dom.dramBitBox.classList.toggle('is-high', !dataLost);
      dom.dramBitBox.classList.toggle('is-lost', dataLost);
      dom.dramBitTxt.classList.toggle('is-high', !dataLost);
      dom.dramBitTxt.textContent = dataLost ? '0' : '1';
      dom.lostBadge.setAttribute('visibility', dataLost ? 'visible' : 'hidden');
      dom.dramBitSub.setAttribute('visibility', dataLost ? 'hidden' : 'visible');
    }

    if (dom.refreshCnt) {
      dom.refreshCnt.textContent = 'REFRESHES: ' + refreshCount;
    }

    if (dom.refreshSw && dom.refreshLbl) {
      dom.refreshSw.setAttribute('aria-checked', refreshEnabled ? 'true' : 'false');
      dom.refreshLbl.textContent = refreshEnabled ? 'REFRESH ON' : 'REFRESH OFF';
    }

    // Time bar (0..64 ms scale clamped nicely at 100% bar width for 64ms)
    var dispMs = Math.round(totalSimMs);
    var cycleProgress = Math.min(1, cycleSimMs / REFRESH_PERIOD_MS);
    if (dom.timeTxt) {
      dom.timeTxt.textContent = 't = ' + (dispMs < 10 ? '0' + dispMs : String(dispMs)) + ' ms';
    }
    if (dom.tbarFill) {
      dom.tbarFill.setAttribute('width', (490 * cycleProgress).toFixed(1));
    }

    if (dom.startBtn) {
      dom.startBtn.disabled = raceRunning || dataLost;
    }

    if (dom.raceStatus) {
      if (dataLost) {
        dom.raceStatus.textContent = 'DRAM dropped below 50% and lost the bit (t \u2248 ' + Math.round(cycleSimMs) + ' ms). SRAM still holds 1.';
      } else if (refreshEnabled) {
        dom.raceStatus.textContent = 'DRAM keeps rewriting itself. SRAM just holds.';
      } else {
        dom.raceStatus.textContent = 'Refresh is OFF: capacitor charge drains steadily past 50%.';
      }
    }
  }

  function stepRace(ts) {
    if (!raceRunning) {
      rafId = null;
      return;
    }
    if (lastFrameTs === null) {
      lastFrameTs = ts;
    }
    var dtRealMs = Math.min(100, Math.max(0, ts - lastFrameTs));
    lastFrameTs = ts;

    // 1 simulated ms = 100 real ms -> dtSim = dtRealSec * 10
    var dtSim = (dtRealMs / 1000) * SIM_RATIO;
    if (isReducedMotion()) {
      // Discrete coarse updates under reduced motion (accumulate until >= 4ms step)
      if (dtSim < 4 && dtRealMs < 90) {
        rafId = requestAnimationFrame(stepRace);
        return;
      }
    }

    totalSimMs += dtSim;
    cycleSimMs += dtSim;

    if (refreshEnabled && cycleSimMs >= REFRESH_PERIOD_MS) {
      // Refresh occurs at 64 ms mark
      cycleSimMs = cycleSimMs % REFRESH_PERIOD_MS;
      dramLevel = 100 - cycleSimMs * DRAIN_PER_SIM_MS;
      refreshCount += 1;
      showRefreshPulse();
      announce('Refresh at 64 milliseconds. Refresh count ' + refreshCount + '.');
    } else {
      dramLevel = Math.max(0, 100 - cycleSimMs * DRAIN_PER_SIM_MS);
    }

    if (!refreshEnabled && (dramLevel < THRESHOLD_PCT || cycleSimMs >= MAX_UNREFRESHED_MS)) {
      dataLost = true;
      raceRunning = false;
      stopRaceLoop();
      renderRace();
      announce('DRAM lost the bit at about 71 milliseconds. SRAM still holds 1.');
      return;
    }

    renderRace();
    rafId = requestAnimationFrame(stepRace);
  }

  function startRace() {
    if (raceRunning || dataLost) return;
    raceRunning = true;
    lastFrameTs = null;
    if (dom.raceSvg) dom.raceSvg.classList.add('is-running');
    renderRace();
    rafId = requestAnimationFrame(stepRace);
  }

  function resetRace() {
    raceRunning = false;
    stopRaceLoop();
    clearPumpTimer();
    totalSimMs = 0;
    cycleSimMs = 0;
    dramLevel = 100;
    refreshCount = 0;
    dataLost = false;
    renderRace();
    announce('Decay race reset.');
  }

  function toggleRefresh() {
    refreshEnabled = !refreshEnabled;
    renderRace();
    announce(refreshEnabled ? 'DRAM automatic refresh ON.' : 'DRAM automatic refresh OFF.');
  }

  /* ========================================================================
     TAB 3: THE COST (computed in JS from 2^30 * 8 * 6)
     ======================================================================== */
  function clearCostTimers() {
    for (var i = 0; i < costTimers.length; i++) {
      clearTimeout(costTimers[i]);
    }
    costTimers = [];
  }

  function computeCostData() {
    var bitsPerGB = Math.pow(2, 30) * 8;
    var transistorsPerBit = 6;
    var totalTransistors = bitsPerGB * transistorsPerBit;
    console.assert(bitsPerGB === 8589934592, 'Expected 1 GB = 8,589,934,592 bits, got ' + bitsPerGB);
    console.assert(totalTransistors === 51539607552, 'Expected 51,539,607,552 transistors, got ' + totalTransistors);
    return {
      bitsPerGB: bitsPerGB,
      transistorsPerBit: transistorsPerBit,
      totalTransistors: totalTransistors,
      sramBillions: totalTransistors / 1e9
    };
  }

  function renderCostTab(animateSequential) {
    clearCostTimers();
    var c = computeCostData();

    if (dom.cl1) dom.cl1.textContent = '1 GB = ' + c.bitsPerGB.toLocaleString('en-US') + ' bits';
    if (dom.cl2) dom.cl2.textContent = '\u00D7 ' + c.transistorsPerBit + ' transistors per bit';
    if (dom.cl3) {
      dom.cl3.textContent =
        '= ' + c.totalTransistors.toLocaleString('en-US') + ' \u2248 ' + c.sramBillions.toFixed(1) + ' billion transistors';
    }

    // Build 3-bar shared-axis horizontal chart (max axis = 80 B)
    var maxB = 80;
    var bars = [
      { label: '1 GB of SRAM cells (storage cells only)', valB: c.sramBillions, valText: c.sramBillions.toFixed(1) + ' B', isSram: true },
      { label: 'Apple A17 Pro (whole chip, approximate)', valB: 19, valText: '19 B', isSram: false },
      { label: 'NVIDIA H100 (whole chip, approximate)', valB: 80, valText: '80 B', isSram: false }
    ];

    if (dom.chartWrap) {
      dom.chartWrap.textContent = '';
      var fillEls = [];

      for (var i = 0; i < bars.length; i++) {
        var b = bars[i];
        var row = document.createElement('div');
        row.className = 's08-bar-row';

        var lbl = document.createElement('span');
        lbl.className = 's08-bar-lbl';
        lbl.textContent = b.label;
        row.appendChild(lbl);

        var track = document.createElement('div');
        track.className = 's08-bar-track';

        var pct = (b.valB / maxB) * 100;
        var fill = document.createElement('div');
        fill.className = 's08-bar-fill' + (b.isSram ? ' is-sram' : '');
        fill.style.width = (animateSequential && !isReducedMotion()) ? '0%' : pct.toFixed(2) + '%';
        fill.dataset.targetWidth = pct.toFixed(2) + '%';
        track.appendChild(fill);
        fillEls.push(fill);

        var valSpan = document.createElement('span');
        valSpan.className = 's08-bar-val';
        valSpan.textContent = b.valText;

        row.appendChild(track);
        row.appendChild(valSpan);
        dom.chartWrap.appendChild(row);
      }

      // Shared axis ticks row
      var axisRow = document.createElement('div');
      axisRow.className = 's08-axis-row';
      var ticks = document.createElement('div');
      ticks.className = 's08-axis-ticks';
      ['0', '20 B', '40 B', '60 B', '80 B'].forEach(function (t) {
        var sp = document.createElement('span');
        sp.textContent = t;
        ticks.appendChild(sp);
      });
      axisRow.appendChild(ticks);
      dom.chartWrap.appendChild(axisRow);

      var lineEls = [dom.cl1, dom.cl2, dom.cl3];
      if (animateSequential && !isReducedMotion()) {
        lineEls.forEach(function (el) { if (el) el.classList.remove('is-visible'); });
        costTimers.push(setTimeout(function () { if (dom.cl1) dom.cl1.classList.add('is-visible'); }, 60));
        costTimers.push(setTimeout(function () { if (dom.cl2) dom.cl2.classList.add('is-visible'); }, 420));
        costTimers.push(setTimeout(function () {
          if (dom.cl3) dom.cl3.classList.add('is-visible');
          for (var f = 0; f < fillEls.length; f++) {
            fillEls[f].style.width = fillEls[f].dataset.targetWidth;
          }
          announce('1 GB of SRAM cells needs about ' + c.sramBillions.toFixed(1) + ' billion transistors.');
        }, 780));
      } else {
        lineEls.forEach(function (el) { if (el) el.classList.add('is-visible'); });
        for (var f2 = 0; f2 < fillEls.length; f2++) {
          fillEls[f2].style.width = fillEls[f2].dataset.targetWidth;
        }
      }
    }
  }

  /* ========================================================================
     Tab switching & Sticky N4 integration
     ======================================================================== */
  function setTab(nextTab, opts) {
    var cfg = opts || {};
    if (nextTab < 1 || nextTab > 3) return;
    activeTab = nextTab;

    for (var i = 1; i <= 3; i++) {
      var btn = dom.tabs[i];
      var panel = dom.views[i];
      var isCur = i === activeTab;
      if (btn) {
        btn.classList.toggle('is-active', isCur);
        btn.setAttribute('aria-selected', isCur ? 'true' : 'false');
      }
      if (panel) {
        if (isCur) panel.removeAttribute('hidden');
        else panel.setAttribute('hidden', '');
      }
    }

    if (activeTab === 2) {
      renderRace();
    } else if (activeTab === 3) {
      renderCostTab(!!cfg.animateCost);
    }

    if (cfg.announceTab !== false) {
      var names = {
        1: 'Tab 1: Compare SRAM and DRAM',
        2: 'Tab 2: Decay race',
        3: 'Tab 3: The cost'
      };
      announce(names[activeTab]);
    }
  }

  function observeStickyN4(el) {
    if (stickyObserver) {
      stickyObserver.disconnect();
      stickyObserver = null;
    }
    var slot = el.querySelector('.sticky-slot');
    if (!slot || typeof MutationObserver !== 'function') return;

    var prevState = 'question';
    var existing = slot.querySelector('.sticky');
    if (existing) prevState = existing.dataset.state || 'question';

    stickyObserver = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'attributes' && m.attributeName === 'data-state') {
          var nextState = m.target.dataset ? m.target.dataset.state : 'question';
          if (nextState === 'answer' && prevState !== 'answer') {
            setTab(3, { animateCost: true, announceTab: true });
          }
          prevState = nextState;
        }
      }
    });

    stickyObserver.observe(slot, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state']
    });
  }

  function cacheDom(el) {
    dom = {
      tabsWrap: el.querySelector('.s08-tabs'),
      tabs: {
        1: el.querySelector('#s08-tab-1'),
        2: el.querySelector('#s08-tab-2'),
        3: el.querySelector('#s08-tab-3')
      },
      views: {
        1: el.querySelector('#s08-view-1'),
        2: el.querySelector('#s08-view-2'),
        3: el.querySelector('#s08-view-3')
      },
      cmpRows: el.querySelectorAll('.s08-cmp-table tbody tr'),
      cellsSvg: el.querySelector('#s08-cells-svg'),
      startBtn: el.querySelector('#s08-start-btn'),
      refreshSw: el.querySelector('#s08-refresh-sw'),
      refreshLbl: el.querySelector('#s08-refresh-lbl'),
      resetBtn: el.querySelector('#s08-reset-btn'),
      refreshCnt: el.querySelector('#s08-refresh-cnt'),
      raceSvg: el.querySelector('#s08-race-svg'),
      tankFill: el.querySelector('#s08-tank-fill'),
      pump: el.querySelector('#s08-pump'),
      dramBitBox: el.querySelector('#s08-dram-bit-box'),
      dramBitTxt: el.querySelector('#s08-dram-bit-txt'),
      dramBitSub: el.querySelector('#s08-dram-bit-sub'),
      lostBadge: el.querySelector('#s08-lost-badge'),
      timeTxt: el.querySelector('#s08-time-txt'),
      tbarFill: el.querySelector('#s08-tbar-fill'),
      raceStatus: el.querySelector('#s08-race-status'),
      cl1: el.querySelector('#s08-cl-1'),
      cl2: el.querySelector('#s08-cl-2'),
      cl3: el.querySelector('#s08-cl-3'),
      chartWrap: el.querySelector('#s08-chart-wrap')
    };
  }

  function bindEvents() {
    [1, 2, 3].forEach(function (tIdx) {
      addListener(dom.tabs[tIdx], 'click', function () {
        setTab(tIdx, { animateCost: false, announceTab: true });
      });
    });

    // Left / Right arrows switch tabs ONLY while a tab button has focus
    addListener(dom.tabsWrap, 'keydown', function (e) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        var prev = activeTab > 1 ? activeTab - 1 : 3;
        setTab(prev, { animateCost: false, announceTab: true });
        if (dom.tabs[prev]) dom.tabs[prev].focus();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        var next = activeTab < 3 ? activeTab + 1 : 1;
        setTab(next, { animateCost: false, announceTab: true });
        if (dom.tabs[next]) dom.tabs[next].focus();
      }
    });

    // Tab 1 table row hover/focus highlighting
    for (var i = 0; i < dom.cmpRows.length; i++) {
      (function (tr) {
        var part = tr.getAttribute('data-part') || 'none';
        addListener(tr, 'mouseenter', function () { setCompareHighlight(part, tr); });
        addListener(tr, 'mouseleave', function () { setCompareHighlight('none', null); });
        addListener(tr, 'focus', function () { setCompareHighlight(part, tr); });
        addListener(tr, 'blur', function () { setCompareHighlight('none', null); });
      })(dom.cmpRows[i]);
    }

    // Tab 2 controls
    addListener(dom.startBtn, 'click', startRace);
    addListener(dom.refreshSw, 'click', toggleRefresh);
    addListener(dom.resetBtn, 'click', resetRace);
  }

  window.Slides = window.Slides || {};
  window.Slides['s08'] = {
    init: function (el) {
      rootEl = el;
      clearListeners();
      stopRaceLoop();
      clearPumpTimer();
      clearCostTimers();

      activeTab = 1;
      raceRunning = false;
      refreshEnabled = true;
      totalSimMs = 0;
      cycleSimMs = 0;
      dramLevel = 100;
      refreshCount = 0;
      dataLost = false;

      cacheDom(el);
      renderExplainFromAttributes(el);
      computeCostData();
      bindEvents();
      observeStickyN4(el);
      renderRace();
      renderCostTab(false);
      setTab(1, { animateCost: false, announceTab: false });
    },
    pause: function () {
      // Stop race loop & count-up timers; keep race state and time, do NOT auto-resume race
      raceRunning = false;
      stopRaceLoop();
      clearPumpTimer();
      clearCostTimers();
      renderRace();
    },
    resume: function () {
      if (activeTab === 2) renderRace();
      else if (activeTab === 3) renderCostTab(false);
    },
    destroy: function () {
      raceRunning = false;
      stopRaceLoop();
      clearPumpTimer();
      clearCostTimers();
      if (stickyObserver) {
        stickyObserver.disconnect();
        stickyObserver = null;
      }
      clearListeners();
      dom = {};
      rootEl = null;
    }
  };
})();
