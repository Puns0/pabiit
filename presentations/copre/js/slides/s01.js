/* ==========================================================================
   Slide s01 — "Where is it, right now?"
   ========================================================================== */
(function () {
  window.Slides = window.Slides || {};

  var PAUSE_MS = 600;
  var TRAVEL_MS = 420;

  var STOPS = [
    { name: 'STORAGE', label: 'The app sits here, saved like a file.' },
    { name: 'RAM', label: 'Tapping it copies what it needs here.' },
    { name: 'CACHE', label: 'What the CPU is using right now gets copied here.' },
    { name: 'CPU', label: 'Chef cooks.' }
  ];

  var MINI_SVG =
    '<div class="s01-mini-journey" aria-hidden="true">' +
      '<svg viewBox="0 0 280 54">' +
        '<line x1="28" y1="18" x2="250" y2="18" stroke="#1C1A16" stroke-width="1.5"/>' +
        '<circle cx="28" cy="18" r="6" fill="#F2EBDC" stroke="#1C1A16" stroke-width="1.5"/>' +
        '<circle cx="102" cy="18" r="6" fill="#F2EBDC" stroke="#1C1A16" stroke-width="1.5"/>' +
        '<circle cx="176" cy="18" r="6" fill="#F2EBDC" stroke="#E23D1B" stroke-width="1.5"/>' +
        '<circle cx="250" cy="18" r="6" fill="#F2EBDC" stroke="#1C1A16" stroke-width="1.5"/>' +
        '<circle class="s01-mini-dot" cx="28" cy="18" r="5" fill="#E23D1B"/>' +
        '<text x="28" y="38" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#1C1A16">Storage</text>' +
        '<text x="102" y="38" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#1C1A16">RAM</text>' +
        '<text x="176" y="38" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#E23D1B">Cache</text>' +
        '<text x="250" y="38" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#1C1A16">CPU</text>' +
        '<text x="28" y="50" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="#5B5648">Supermarket</text>' +
        '<text x="102" y="50" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="#5B5648">Pantry</text>' +
        '<text x="176" y="50" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="#5B5648">Board</text>' +
        '<text x="250" y="50" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="#5B5648">Chef</text>' +
      '</svg>' +
    '</div>';

  var N1_DATA = {
    id: 'N1',
    slide: 's01',
    label: 'BEHIND THE SCREEN · 01/06',
    question: 'You tap Instagram. Where is the app\u2026 right now?',
    answer:
      'Before you tapped it, it was sitting in your phone\u2019s storage, saved like a file. ' +
      'Tapping copies the parts it needs into RAM. The CPU then keeps the pieces it is using ' +
      'this second in an even faster memory called cache. Storage \u2192 RAM \u2192 cache \u2192 CPU. ' +
      'Think of a kitchen: supermarket \u2192 pantry \u2192 cutting board \u2192 chef\u2019s hands.',
    svgHtml: MINI_SVG
  };

  if (window.StickyNotes && typeof window.StickyNotes.register === 'function') {
    window.StickyNotes.register({ N1: N1_DATA });
  }

  var state = {
    el: null,
    phoneSvg: null,
    trackArea: null,
    dotEl: null,
    followBtn: null,
    stickySlot: null,
    stations: [],
    stopLabels: [],
    kitchenItems: [],
    isRunning: false,
    wasPausedMidJourney: false,
    hasCompletedOnce: false,
    currentStop: -1,
    stepTimer: null,
    landedTimer: null,
    rafId: null,
    mutationObs: null,
    cleanupFns: []
  };

  function isReducedMotion() {
    return (
      document.documentElement.classList.contains('reduce-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  function easeOut(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    var inv = 1 - p;
    return 1 - inv * inv * inv;
  }

  function clearTimers() {
    if (state.stepTimer) {
      window.clearTimeout(state.stepTimer);
      state.stepTimer = null;
    }
    if (state.rafId !== null) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function getStationCenterX(idx) {
    var btn = state.stations[idx];
    var wrap = btn ? btn.parentElement : null;
    if (!btn || !wrap || !state.trackArea) return 0;
    return wrap.offsetLeft + btn.offsetLeft + btn.offsetWidth / 2;
  }

  function setDotPosition(centerX) {
    if (!state.dotEl) return;
    var x = centerX - 9; // 18px wide dot
    state.dotEl.style.transform = 'translate3d(' + x.toFixed(1) + 'px, -50%, 0)';
  }

  function resetVisuals() {
    state.currentStop = -1;
    state.stations.forEach(function (btn) {
      btn.classList.remove('is-visited', 'is-current');
    });
    state.stopLabels.forEach(function (lbl) {
      lbl.classList.remove('is-visible');
    });
    state.kitchenItems.forEach(function (item) {
      item.classList.remove('is-visible');
    });
    if (state.dotEl) {
      state.dotEl.classList.remove('is-visible');
    }
    if (state.phoneSvg) {
      state.phoneSvg.classList.remove('is-awake');
    }
  }

  function applyStopState(stopIdx) {
    state.currentStop = stopIdx;

    state.stations.forEach(function (btn, i) {
      btn.classList.toggle('is-visited', i <= stopIdx);
      btn.classList.toggle('is-current', i === stopIdx);
    });

    state.stopLabels.forEach(function (lbl, i) {
      lbl.classList.toggle('is-visible', i <= stopIdx);
    });

    state.kitchenItems.forEach(function (item, i) {
      item.classList.toggle('is-visible', i <= stopIdx);
    });

    if (state.phoneSvg) {
      state.phoneSvg.classList.toggle('is-awake', stopIdx === 3);
    }

    if (state.dotEl) {
      setDotPosition(getStationCenterX(stopIdx));
      state.dotEl.classList.add('is-visible');
    }

    if (window.Deck && typeof window.Deck.announce === 'function') {
      var stop = STOPS[stopIdx];
      window.Deck.announce('Stop ' + (stopIdx + 1) + ' of 4: ' + stop.name + '. ' + stop.label);
    }
  }

  function finishJourney() {
    state.isRunning = false;
    state.wasPausedMidJourney = false;
    state.hasCompletedOnce = true;
    if (state.followBtn) {
      state.followBtn.textContent = 'REPLAY JOURNEY';
    }
  }

  function travelToNextStop(fromIdx, toIdx) {
    if (!state.isRunning) return;

    if (isReducedMotion()) {
      applyStopState(toIdx);
      scheduleNextFromStop(toIdx);
      return;
    }

    var startX = getStationCenterX(fromIdx);
    var endX = getStationCenterX(toIdx);
    var startTime = performance.now();

    function frame(now) {
      if (!state.isRunning) return;
      var p = Math.min(1, Math.max(0, (now - startTime) / TRAVEL_MS));
      var curX = startX + (endX - startX) * easeOut(p);
      setDotPosition(curX);

      if (p < 1) {
        state.rafId = window.requestAnimationFrame(frame);
      } else {
        state.rafId = null;
        applyStopState(toIdx);
        scheduleNextFromStop(toIdx);
      }
    }

    state.rafId = window.requestAnimationFrame(frame);
  }

  function scheduleNextFromStop(idx) {
    if (!state.isRunning) return;
    if (idx >= STOPS.length - 1) {
      finishJourney();
      return;
    }
    state.stepTimer = window.setTimeout(function () {
      state.stepTimer = null;
      travelToNextStop(idx, idx + 1);
    }, PAUSE_MS);
  }

  function startJourney() {
    if (state.isRunning) return;
    clearTimers();
    resetVisuals();
    state.isRunning = true;
    state.wasPausedMidJourney = false;

    applyStopState(0);
    scheduleNextFromStop(0);
  }

  function jumpToStation(stopIdx) {
    clearTimers();
    state.isRunning = false;
    state.wasPausedMidJourney = false;
    applyStopState(stopIdx);
    if (!state.hasCompletedOnce && state.followBtn) {
      state.followBtn.textContent = 'REPLAY JOURNEY';
      state.hasCompletedOnce = true;
    }
  }

  function markStickyLanded() {
    if (!state.stickySlot) return;
    var sticky = state.stickySlot.querySelector('.sticky');
    if (sticky) {
      sticky.classList.add('s01-sticky-landed');
    }
  }

  function bindEvents() {
    if (state.followBtn) {
      var onFollow = function () {
        startJourney();
      };
      state.followBtn.addEventListener('click', onFollow);
      state.cleanupFns.push(function () {
        state.followBtn.removeEventListener('click', onFollow);
      });
    }

    state.stations.forEach(function (btn, idx) {
      var onClick = function () {
        jumpToStation(idx);
      };
      btn.addEventListener('click', onClick);
      state.cleanupFns.push(function () {
        btn.removeEventListener('click', onClick);
      });
    });

    var onResize = function () {
      if (state.currentStop >= 0 && state.dotEl && state.dotEl.classList.contains('is-visible')) {
        setDotPosition(getStationCenterX(state.currentStop));
      }
    };
    window.addEventListener('resize', onResize);
    state.cleanupFns.push(function () {
      window.removeEventListener('resize', onResize);
    });

    if (state.stickySlot && 'MutationObserver' in window) {
      state.mutationObs = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          if (m.attributeName === 'data-state') {
            var target = m.target;
            if (target.dataset && target.dataset.state === 'answer') {
              markStickyLanded();
              if (!state.isRunning) {
                startJourney();
              }
            }
          }
        }
      });
      state.mutationObs.observe(state.stickySlot, {
        attributes: true,
        subtree: true,
        attributeFilter: ['data-state']
      });
    }
  }

  window.Slides['s01'] = {
    init: function (el) {
      if (!el) return;
      state.el = el;
      state.phoneSvg = el.querySelector('#s01-phone-svg');
      state.trackArea = el.querySelector('#s01-track-area');
      state.dotEl = el.querySelector('#s01-dot');
      state.followBtn = el.querySelector('#s01-follow-btn');
      state.stickySlot = el.querySelector('.sticky-slot');
      state.stations = Array.prototype.slice.call(el.querySelectorAll('.s01-station'));
      state.stopLabels = Array.prototype.slice.call(el.querySelectorAll('.s01-stop-label'));
      state.kitchenItems = Array.prototype.slice.call(el.querySelectorAll('.s01-kitchen-item'));

      // Ensure sticky N1 is mounted with N1_DATA
      if (state.stickySlot && window.StickyNotes && typeof window.StickyNotes.mount === 'function') {
        if (!state.stickySlot.querySelector('.sticky') || state.stickySlot.dataset.note !== 'N1') {
          window.StickyNotes.mount(state.stickySlot, N1_DATA, 0);
        }
      }

      resetVisuals();
      bindEvents();

      state.landedTimer = window.setTimeout(function () {
        state.landedTimer = null;
        markStickyLanded();
      }, 1550);
    },

    pause: function () {
      if (state.isRunning) {
        state.wasPausedMidJourney = true;
        state.isRunning = false;
      }
      clearTimers();
    },

    resume: function () {
      if (state.currentStop >= 0 && state.dotEl && state.dotEl.classList.contains('is-visible')) {
        setDotPosition(getStationCenterX(state.currentStop));
      }
      if (state.wasPausedMidJourney) {
        state.wasPausedMidJourney = false;
        var resumeFrom = Math.max(0, state.currentStop);
        state.isRunning = true;
        applyStopState(resumeFrom);
        scheduleNextFromStop(resumeFrom);
      }
    },

    destroy: function () {
      clearTimers();
      if (state.landedTimer) {
        window.clearTimeout(state.landedTimer);
        state.landedTimer = null;
      }
      if (state.mutationObs) {
        state.mutationObs.disconnect();
        state.mutationObs = null;
      }
      state.cleanupFns.forEach(function (fn) { fn(); });
      state.cleanupFns = [];
      state.isRunning = false;
      state.wasPausedMidJourney = false;
    }
  };
})();
