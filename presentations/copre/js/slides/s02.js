/* ==========================================================================
   Slide s02 — "The memory hierarchy"
   ========================================================================== */
(function () {
  window.Slides = window.Slides || {};

  var TIER_DETAILS = [
    {
      title: 'REGISTERS',
      tag: '',
      speed: '\u22480.3 ns',
      size: 'under 1 KB of architectural registers (typical CPU)',
      cost: 4,
      made: 'flip-flop / latch cells'
    },
    {
      title: 'CACHE (SRAM)',
      tag: 'THIS TALK',
      speed: 'L1 \u22481 ns \u00b7 L2 \u22484 ns \u00b7 L3 \u224810\u201320 ns',
      size: 'L1 tens of KB/core \u00b7 L2 hundreds of KB\u2013few MB \u00b7 L3 several\u2013tens of MB',
      cost: 3,
      made: 'SRAM'
    },
    {
      title: 'MAIN MEMORY (DRAM)',
      tag: '',
      speed: '\u2248100 ns',
      size: 'GBs',
      cost: 2,
      made: '1T1C DRAM cells'
    },
    {
      title: 'STORAGE (SSD / HDD)',
      tag: '',
      speed: 'SSD \u2248100 \u00b5s \u00b7 HDD \u224810 ms',
      size: 'hundreds of GB to TB',
      cost: 1,
      made: 'flash or magnetic'
    }
  ];

  // Single authoritative source of truth in nanoseconds (F13 / F14)
  var SPEED_DATA = [
    { id: 'l1',   label: 'L1 cache',                  ns: 1,         nsText: '1 ns',   isCache: true,  icon: 'assets/svg/kitchen-cuttingboard.svg', iconLabel: 'Cutting board' },
    { id: 'l2',   label: 'L2 cache',                  ns: 4,         nsText: '4 ns',   isCache: true,  icon: 'assets/svg/kitchen-cuttingboard.svg', iconLabel: 'Cutting board' },
    { id: 'l3',   label: 'L3 cache',                  ns: 15,        nsText: '15 ns',  isCache: true,  icon: 'assets/svg/kitchen-cuttingboard.svg', iconLabel: 'Cutting board' },
    { id: 'dram', label: 'RAM (DRAM)',                ns: 100,       nsText: '100 ns', isCache: false, icon: 'assets/svg/kitchen-pantry.svg',       iconLabel: 'Walk to the pantry' },
    { id: 'ssd',  label: 'SSD',                       ns: 100000,    nsText: '100 \u00b5s', isCache: false, icon: 'assets/svg/kitchen-supermarket.svg', iconLabel: 'Go to the shop' },
    { id: 'hdd',  label: 'HDD',                       ns: 10000000,  nsText: '10 ms',  isCache: false, icon: 'assets/svg/kitchen-supermarket.svg',  iconLabel: 'Go to the shop' },
    { id: 'net',  label: 'A server across the world', ns: 150000000, nsText: '150 ms', isCache: false, icon: 'assets/svg/kitchen-plane.svg',        iconLabel: 'Fly to another country' }
  ];

  var MAX_NS = SPEED_DATA[SPEED_DATA.length - 1].ns;
  var LOG_MAX_NS = Math.log10(MAX_NS);

  function formatHumanTime(seconds) {
    if (seconds < 60) {
      var s = Math.max(1, Math.round(seconds));
      return s === 1 ? '1 second' : s + ' seconds';
    }
    if (seconds < 3600) {
      var mins = Math.floor(seconds / 60);
      var remS = Math.round(seconds % 60);
      return 'about ' + mins + ' min ' + remS + ' s';
    }
    if (seconds < 86400 * 30) {
      var days = seconds / 86400;
      return 'about ' + days.toFixed(1) + ' days';
    }
    if (seconds < 86400 * 365.25) {
      var months = Math.round(seconds / (86400 * 30));
      return 'about ' + months + ' months';
    }
    var years = Math.round(seconds / (86400 * 365.25));
    return 'about ' + years + ' years';
  }

  function formatTooltipFormula(row) {
    var secVal = row.ns;
    var base = row.nsText + ' \u00d7 1,000,000,000 = ' + secVal.toLocaleString('en-US') + ' s';
    if (secVal < 60) return base;
    if (secVal < 3600) {
      var mins = Math.floor(secVal / 60);
      var rem = Math.round(secVal % 60);
      return base + ' \u2248 ' + mins + ' min ' + rem + ' s';
    }
    if (secVal < 86400 * 30) {
      return base + ' \u2248 ' + (secVal / 86400).toFixed(1) + ' days';
    }
    if (secVal < 86400 * 365.25) {
      return base + ' \u2248 ' + Math.round(secVal / (86400 * 30)) + ' months';
    }
    return base + ' \u2248 ' + (secVal / (86400 * 365.25)).toFixed(1) + ' years';
  }

  var N2_DATA = {
    id: 'N2',
    slide: 's02',
    label: 'BEHIND THE SCREEN \u00b7 02/06',
    question: 'Why does a minimized app come back instantly, but a swiped-away app takes a moment to start?',
    answer:
      'A minimized app usually stays in RAM, so it is right there in the pantry. Swiping it away usually ends it ' +
      'and frees that RAM, so the next launch has to fetch it from storage again. That is also why too many Chrome ' +
      'tabs slow a laptop: each tab holds a chunk of RAM, and when RAM is full the system has to shuffle things around.',
    liveTask: 'Try it now: minimize an app and restore it, then close it and reopen it.',
    svgHtml: '<span class="s02-accuracy-note">The RAM here is DRAM. The faster memory, SRAM, hides inside the CPU.</span>'
  };

  if (window.StickyNotes && typeof window.StickyNotes.register === 'function') {
    window.StickyNotes.register({ N2: N2_DATA });
  }

  var state = {
    el: null,
    headerNameEl: null,
    sceneA: null,
    sceneB: null,
    sceneC: null,
    tiers: [],
    pkItems: [],
    cardTitle: null,
    cardTag: null,
    cardSpeed: null,
    cardSize: null,
    cardCost: null,
    cardMade: null,
    rowsContainer: null,
    rowEls: [],
    rowTimeEls: [],
    clockValEl: null,
    endlineEl: null,
    stickySlot: null,
    isStacked: false,
    sceneABuilt: false,
    currentScene: 'A',
    revealedCount: 0,
    lastAnnouncedRow: -1,
    scrollRafPending: false,
    countRafId: null,
    buildTimers: [],
    pendingStickyRevealTimer: null,
    htmlClassObs: null,
    cleanupFns: []
  };

  function isReducedMotion() {
    return (
      document.documentElement.classList.contains('reduce-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  function shouldStackFallback() {
    return window.innerHeight < 600 || isReducedMotion();
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function clearBuildTimers() {
    state.buildTimers.forEach(function (id) {
      window.clearTimeout(id);
    });
    state.buildTimers = [];
  }

  function cancelCountAnim() {
    if (state.countRafId !== null) {
      window.cancelAnimationFrame(state.countRafId);
      state.countRafId = null;
    }
  }

  function selectTier(idx) {
    var d = TIER_DETAILS[idx];
    if (!d) return;

    state.tiers.forEach(function (g, i) {
      g.classList.toggle('is-selected', i === idx);
    });

    if (state.cardTitle) state.cardTitle.textContent = d.title;
    if (state.cardTag) {
      state.cardTag.textContent = d.tag;
      state.cardTag.hidden = !d.tag;
    }
    if (state.cardSpeed) state.cardSpeed.textContent = d.speed;
    if (state.cardSize) state.cardSize.textContent = d.size;
    if (state.cardMade) state.cardMade.textContent = d.made;
    if (state.cardCost) {
      state.cardCost.setAttribute('aria-label', d.cost + ' out of 4');
      var blocks = state.cardCost.querySelectorAll('.s02-cost-block');
      blocks.forEach(function (b, bi) {
        b.classList.toggle('is-filled', bi < d.cost);
      });
    }
  }

  function triggerSceneABuild() {
    if (state.sceneABuilt) return;
    state.sceneABuilt = true;
    clearBuildTimers();

    if (state.isStacked || isReducedMotion()) {
      state.tiers.forEach(function (t) { t.classList.add('is-built'); });
      state.pkItems.forEach(function (k) { k.classList.add('is-visible'); });
      return;
    }

    // Build upward from base: Storage (3) -> DRAM (2) -> Cache (1) -> Registers (0), 250ms stagger
    var order = [3, 2, 1, 0];
    order.forEach(function (tierIdx, step) {
      var id = window.setTimeout(function () {
        if (state.tiers[tierIdx]) {
          state.tiers[tierIdx].classList.add('is-built');
        }
      }, step * 250);
      state.buildTimers.push(id);
    });

    // After 1.5 s fade in kitchen icons beside each tier
    var kId = window.setTimeout(function () {
      state.pkItems.forEach(function (k) {
        k.classList.add('is-visible');
      });
    }, 1500);
    state.buildTimers.push(kId);
  }

  function buildSceneBRows() {
    if (!state.rowsContainer) return;
    state.rowsContainer.innerHTML = '';
    state.rowEls = [];
    state.rowTimeEls = [];

    SPEED_DATA.forEach(function (row, idx) {
      var rowEl = document.createElement('div');
      rowEl.className = 's02-b-row has-tooltip' + (row.isCache ? ' s02-b-row--cache' : '');
      rowEl.tabIndex = 0;
      rowEl.dataset.row = String(idx);

      var labelEl = document.createElement('span');
      labelEl.className = 's02-b-label';
      labelEl.textContent = row.label;

      var trackEl = document.createElement('div');
      trackEl.className = 's02-b-bar-track';
      var barEl = document.createElement('div');
      barEl.className = 's02-b-bar';
      var widthPct = 8 + 92 * (Math.log10(row.ns) / LOG_MAX_NS);
      barEl.style.width = widthPct.toFixed(2) + '%';
      trackEl.appendChild(barEl);

      var timeEl = document.createElement('span');
      timeEl.className = 's02-b-time';
      timeEl.textContent = formatHumanTime(row.ns);

      var kitchenEl = document.createElement('div');
      kitchenEl.className = 's02-b-kitchen';
      var imgEl = document.createElement('img');
      imgEl.className = 's02-b-icon';
      imgEl.src = row.icon;
      imgEl.alt = '';
      var kLabelEl = document.createElement('span');
      kLabelEl.className = 's02-b-klabel';
      kLabelEl.textContent = row.iconLabel;
      kitchenEl.appendChild(imgEl);
      kitchenEl.appendChild(kLabelEl);

      var tipEl = document.createElement('span');
      tipEl.className = 'tooltip';
      tipEl.setAttribute('role', 'tooltip');
      tipEl.textContent = formatTooltipFormula(row);

      rowEl.appendChild(labelEl);
      rowEl.appendChild(trackEl);
      rowEl.appendChild(timeEl);
      rowEl.appendChild(kitchenEl);
      rowEl.appendChild(tipEl);

      state.rowsContainer.appendChild(rowEl);
      state.rowEls.push(rowEl);
      state.rowTimeEls.push(timeEl);
    });
  }

  function animateRowCountUp(rowIdx) {
    var row = SPEED_DATA[rowIdx];
    var timeEl = state.rowTimeEls[rowIdx];
    if (!row || !timeEl) return;

    cancelCountAnim();
    var targetText = formatHumanTime(row.ns);

    if (state.isStacked || isReducedMotion()) {
      timeEl.textContent = targetText;
      if (state.clockValEl) state.clockValEl.textContent = targetText;
      return;
    }

    var startNs = rowIdx > 0 ? SPEED_DATA[rowIdx - 1].ns : 1;
    var endNs = row.ns;
    var startTime = performance.now();
    var dur = 450;

    function tick(now) {
      var p = clamp((now - startTime) / dur, 0, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var curNs = startNs + (endNs - startNs) * eased;
      var txt = p >= 1 ? targetText : formatHumanTime(curNs);
      timeEl.textContent = txt;
      if (state.clockValEl) state.clockValEl.textContent = txt;

      if (p < 1) {
        state.countRafId = window.requestAnimationFrame(tick);
      } else {
        state.countRafId = null;
      }
    }

    state.countRafId = window.requestAnimationFrame(tick);
  }

  function setSceneBRevealCount(count) {
    if (count === state.revealedCount) return;
    var prevCount = state.revealedCount;
    state.revealedCount = count;

    state.rowEls.forEach(function (el, i) {
      var show = i < count;
      el.classList.toggle('is-revealed', show);
      if (show && state.rowTimeEls[i]) {
        state.rowTimeEls[i].textContent = formatHumanTime(SPEED_DATA[i].ns);
      }
    });

    if (state.endlineEl) {
      state.endlineEl.classList.toggle('is-visible', count >= SPEED_DATA.length);
    }

    if (count > 0) {
      var latestIdx = count - 1;
      if (count > prevCount) {
        animateRowCountUp(latestIdx);
        if (latestIdx !== state.lastAnnouncedRow && state.currentScene === 'B') {
          state.lastAnnouncedRow = latestIdx;
          if (window.Deck && typeof window.Deck.announce === 'function') {
            window.Deck.announce(SPEED_DATA[latestIdx].label + ', ' + formatHumanTime(SPEED_DATA[latestIdx].ns));
          }
        }
      } else if (state.clockValEl) {
        state.clockValEl.textContent = formatHumanTime(SPEED_DATA[latestIdx].ns);
      }
    } else if (state.clockValEl) {
      state.clockValEl.textContent = formatHumanTime(SPEED_DATA[0].ns);
    }
  }

  function setStickyDropped(dropped) {
    if (!state.stickySlot) return;
    var sticky = state.stickySlot.querySelector('.sticky');
    if (sticky) {
      sticky.classList.toggle('is-dropped', !!dropped);
    }
  }

  function getScrollProgress() {
    if (!state.el) return 0;
    var range = Math.max(state.el.offsetHeight - window.innerHeight, 1);
    return clamp((window.scrollY - state.el.offsetTop) / range, 0, 1);
  }

  function applySceneTransforms(p) {
    var opA, yA, opB, yB, opC, yC;

    if (p <= 0.30) {
      opA = 1; yA = 0;
    } else if (p < 0.34) {
      var tAB = (p - 0.30) / 0.04;
      opA = 1 - tAB; yA = -24 * tAB;
    } else {
      opA = 0; yA = -24;
    }

    if (p < 0.30) {
      opB = 0; yB = 24;
    } else if (p < 0.34) {
      var tBIn = (p - 0.30) / 0.04;
      opB = tBIn; yB = 24 * (1 - tBIn);
    } else if (p <= 0.68) {
      opB = 1; yB = 0;
    } else if (p < 0.72) {
      var tBOut = (p - 0.68) / 0.04;
      opB = 1 - tBOut; yB = -24 * tBOut;
    } else {
      opB = 0; yB = -24;
    }

    if (p < 0.68) {
      opC = 0; yC = 24;
    } else if (p < 0.72) {
      var tCIn = (p - 0.68) / 0.04;
      opC = tCIn; yC = 24 * (1 - tCIn);
    } else {
      opC = 1; yC = 0;
    }

    if (isReducedMotion()) {
      yA = 0; yB = 0; yC = 0;
    }

    if (state.sceneA) {
      state.sceneA.style.opacity = opA.toFixed(3);
      state.sceneA.style.transform = 'translateY(' + yA.toFixed(1) + 'px)';
    }
    if (state.sceneB) {
      state.sceneB.style.opacity = opB.toFixed(3);
      state.sceneB.style.transform = 'translateY(' + yB.toFixed(1) + 'px)';
    }
    if (state.sceneC) {
      state.sceneC.style.opacity = opC.toFixed(3);
      state.sceneC.style.transform = 'translateY(' + yC.toFixed(1) + 'px)';
    }

    var nextScene = p < 0.32 ? 'A' : (p < 0.70 ? 'B' : 'C');
    var prevScene = state.currentScene;
    state.currentScene = nextScene;

    if (state.sceneA) state.sceneA.classList.toggle('is-scene-active', nextScene === 'A');
    if (state.sceneB) state.sceneB.classList.toggle('is-scene-active', nextScene === 'B');
    if (state.sceneC) state.sceneC.classList.toggle('is-scene-active', nextScene === 'C');

    if (nextScene === 'A') {
      triggerSceneABuild();
    }

    // Scene B internal progress rescaled 0..1 across p 0.34..0.68 (7 equal segments)
    if (p < 0.30) {
      setSceneBRevealCount(0);
    } else {
      var bProg = clamp((p - 0.34) / 0.34, 0, 1);
      var count = Math.min(SPEED_DATA.length, Math.floor(bProg * SPEED_DATA.length) + 1);
      setSceneBRevealCount(count);
    }

    // Drop sticky N2 when Scene C becomes >= 50% active
    if (opC >= 0.5) {
      setStickyDropped(true);
    }

    if (nextScene !== prevScene && window.Deck && typeof window.Deck.announce === 'function') {
      if (nextScene === 'A') window.Deck.announce('Scene 1 of 3: the memory hierarchy pyramid');
      if (nextScene === 'B') window.Deck.announce('Scene 2 of 3: speed in human time');
      if (nextScene === 'C') window.Deck.announce('Scene 3 of 3: try it live');
    }
  }

  function updateFromScroll() {
    if (!state.el) return;
    if (state.isStacked) {
      triggerSceneABuild();
      setSceneBRevealCount(SPEED_DATA.length);
      setStickyDropped(true);
      return;
    }
    var p = getScrollProgress();
    applySceneTransforms(p);
  }

  function syncFallbackMode() {
    if (!state.el) return;
    var stacked = shouldStackFallback();
    state.isStacked = stacked;
    state.el.classList.toggle('s02--stacked', stacked);

    if (stacked) {
      if (state.sceneA) { state.sceneA.style.opacity = ''; state.sceneA.style.transform = ''; }
      if (state.sceneB) { state.sceneB.style.opacity = ''; state.sceneB.style.transform = ''; }
      if (state.sceneC) { state.sceneC.style.opacity = ''; state.sceneC.style.transform = ''; }
      triggerSceneABuild();
      setSceneBRevealCount(SPEED_DATA.length);
      setStickyDropped(true);
    } else {
      updateFromScroll();
    }
  }

  function bindEvents() {
    // Tier hover / focus / click
    state.tiers.forEach(function (tierEl, idx) {
      var onSelect = function () { selectTier(idx); };
      var onKey = function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          selectTier(idx);
        }
      };
      tierEl.addEventListener('mouseenter', onSelect);
      tierEl.addEventListener('focus', onSelect);
      tierEl.addEventListener('click', onSelect);
      tierEl.addEventListener('keydown', onKey);
      state.cleanupFns.push(function () {
        tierEl.removeEventListener('mouseenter', onSelect);
        tierEl.removeEventListener('focus', onSelect);
        tierEl.removeEventListener('click', onSelect);
        tierEl.removeEventListener('keydown', onKey);
      });
    });

    // rAF-throttled scroll listener
    var onScroll = function () {
      if (state.isStacked) return;
      if (state.scrollRafPending) return;
      state.scrollRafPending = true;
      window.requestAnimationFrame(function () {
        state.scrollRafPending = false;
        updateFromScroll();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    state.cleanupFns.push(function () {
      window.removeEventListener('scroll', onScroll);
    });

    // Resize checks stacked fallback + recomputes p
    var onResize = function () {
      syncFallbackMode();
    };
    window.addEventListener('resize', onResize);
    state.cleanupFns.push(function () {
      window.removeEventListener('resize', onResize);
    });

    // Watch html.reduce-motion toggle from Help overlay
    if ('MutationObserver' in window) {
      state.htmlClassObs = new MutationObserver(function () {
        syncFallbackMode();
      });
      state.htmlClassObs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class']
      });
    }

    // N key works only while Scene C is active (if in A/B, scroll to Scene C first, then reveal)
    var onKeyCapture = function (e) {
      if ((e.key !== 'n' && e.key !== 'N') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!window.Deck || window.Deck.getCurrentSlideId() !== 's02') return;
      var helpOpen = document.getElementById('help-overlay') && !document.getElementById('help-overlay').hidden;
      var ovOpen = document.getElementById('overview-overlay') && !document.getElementById('overview-overlay').hidden;
      if (helpOpen || ovOpen) return;

      if (!state.isStacked && state.currentScene !== 'C') {
        e.preventDefault();
        e.stopImmediatePropagation();
        var range = Math.max(state.el.offsetHeight - window.innerHeight, 1);
        var targetY = state.el.offsetTop + Math.round(0.85 * range);
        window.Deck.scrollToY(targetY, false);
        if (state.pendingStickyRevealTimer) {
          window.clearTimeout(state.pendingStickyRevealTimer);
        }
        state.pendingStickyRevealTimer = window.setTimeout(function () {
          state.pendingStickyRevealTimer = null;
          updateFromScroll();
          var sticky = state.stickySlot ? state.stickySlot.querySelector('.sticky') : null;
          if (sticky && sticky.dataset.state !== 'answer' && window.StickyNotes) {
            window.StickyNotes.toggleOnSlide(state.el);
          }
        }, 680);
      }
    };
    window.addEventListener('keydown', onKeyCapture, true);
    state.cleanupFns.push(function () {
      window.removeEventListener('keydown', onKeyCapture, true);
    });
  }

  window.Slides['s02'] = {
    init: function (el) {
      if (!el) return;
      state.el = el;
      state.headerNameEl = el.querySelector('#s02-header-name');
      state.sceneA = el.querySelector('.s02-scene--a');
      state.sceneB = el.querySelector('.s02-scene--b');
      state.sceneC = el.querySelector('.s02-scene--c');
      state.tiers = Array.prototype.slice.call(el.querySelectorAll('.s02-tier'));
      state.pkItems = Array.prototype.slice.call(el.querySelectorAll('.s02-pk-item'));
      state.cardTitle = el.querySelector('#s02-card-title');
      state.cardTag = el.querySelector('#s02-card-tag');
      state.cardSpeed = el.querySelector('#s02-card-speed');
      state.cardSize = el.querySelector('#s02-card-size');
      state.cardCost = el.querySelector('#s02-card-cost');
      state.cardMade = el.querySelector('#s02-card-made');
      state.rowsContainer = el.querySelector('#s02-b-rows');
      state.clockValEl = el.querySelector('#s02-clock-val');
      state.endlineEl = el.querySelector('#s02-b-endline');
      state.stickySlot = el.querySelector('.s02-sticky-slot');

      buildSceneBRows();

      if (state.stickySlot && window.StickyNotes && typeof window.StickyNotes.mount === 'function') {
        if (!state.stickySlot.querySelector('.sticky') || state.stickySlot.dataset.note !== 'N2') {
          window.StickyNotes.mount(state.stickySlot, N2_DATA, 1);
        }
      }

      selectTier(1); // Default detail card = Cache (SRAM)
      bindEvents();
      syncFallbackMode();
    },

    // Optional core.js hook for ↓/↑ inside Scene B
    stepKey: function (direction) {
      if (!state.el || state.isStacked) return false;
      var p = getScrollProgress();
      if (p < 0.32 || p > 0.70) return false;

      var range = Math.max(state.el.offsetHeight - window.innerHeight, 1);
      var bProg = clamp((p - 0.34) / 0.34, 0, 1);
      var r = Math.min(SPEED_DATA.length - 1, Math.floor(bProg * SPEED_DATA.length));

      var targetP;
      if (direction > 0) {
        if (r < SPEED_DATA.length - 1) {
          targetP = 0.34 + ((r + 1.35) / SPEED_DATA.length) * 0.34;
        } else {
          targetP = 0.78; // Enter Scene C cleanly
        }
      } else {
        if (r > 0) {
          targetP = 0.34 + ((r - 0.65) / SPEED_DATA.length) * 0.34;
        } else {
          targetP = 0; // Step back to top of Scene A cleanly
        }
      }

      var targetY = state.el.offsetTop + Math.round(targetP * range);
      if (window.Deck && typeof window.Deck.scrollToY === 'function') {
        window.Deck.scrollToY(targetY, false);
        return true;
      }
      return false;
    },

    pause: function () {
      clearBuildTimers();
      cancelCountAnim();
      if (state.pendingStickyRevealTimer) {
        window.clearTimeout(state.pendingStickyRevealTimer);
        state.pendingStickyRevealTimer = null;
      }
      // Snap any revealed Scene B rows cleanly so nothing is left mid-count
      state.rowEls.forEach(function (el, i) {
        if (el.classList.contains('is-revealed') && state.rowTimeEls[i]) {
          state.rowTimeEls[i].textContent = formatHumanTime(SPEED_DATA[i].ns);
        }
      });
    },

    resume: function () {
      syncFallbackMode();
    },

    destroy: function () {
      clearBuildTimers();
      cancelCountAnim();
      if (state.pendingStickyRevealTimer) {
        window.clearTimeout(state.pendingStickyRevealTimer);
        state.pendingStickyRevealTimer = null;
      }
      if (state.htmlClassObs) {
        state.htmlClassObs.disconnect();
        state.htmlClassObs = null;
      }
      state.cleanupFns.forEach(function (fn) { fn(); });
      state.cleanupFns = [];
    }
  };
})();
