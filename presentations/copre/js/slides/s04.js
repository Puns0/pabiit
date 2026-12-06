/* ==========================================================================
   Slide s04 — "From latch to 6T cell"
   Uses window.SramModel.Cell6T for the Stage 4 Playground.
   ========================================================================== */
(function () {
  window.Slides = window.Slides || {};

  var PULSE_MS = 800;

  var STAGE_META = {
    1: { name: 'SR latch', caption: 'Feedback = memory. The output feeds back to hold itself.' },
    2: { name: 'Gated D latch', caption: 'EN is the \u201cwrite\u201d switch.' },
    3: { name: 'Two cross-coupled inverters', caption: 'Two stable states = one bit. No clock, no refresh.' },
    4: { name: '6T cell', caption: 'Naming of transistors varies between textbooks.' }
  };

  var DEV_TOOLTIPS = {
    P1: 'P1: PMOS pull-up. Pulls Q high to VDD when Q\u0304 is low.',
    P2: 'P2: PMOS pull-up. Pulls Q\u0304 high to VDD when Q is low.',
    N1: 'N1: NMOS pull-down. Pulls Q low to GND when Q\u0304 is high.',
    N2: 'N2: NMOS pull-down. Pulls Q\u0304 low to GND when Q is high.',
    A1: 'A1: NMOS access transistor. Connects Q to BL when WL is high.',
    A2: 'A2: NMOS access transistor. Connects Q\u0304 to BL\u0304 when WL is high.'
  };

  var DEV_ORDER = ['P1', 'N1', 'P2', 'N2', 'A1', 'A2'];

  var state = {
    el: null,
    stepper: null,
    prevBtn: null,
    nextBtn: null,
    skipBtn: null,
    chips: [],
    stageGroups: [],
    stageInfos: [],
    stageCard: null,
    playground: null,
    stage4Bar: null,
    viewToggleBtn: null,
    transGroup: null,
    gatesGroup: null,
    devEls: [],
    devTooltip: null,
    figPanel: null,
    msgStrip: null,
    swWl: null,
    swBl: null,
    swBlb: null,
    stWl: null,
    stBl: null,
    stBlb: null,
    btnStrong: null,
    btnWeak: null,
    pulseBtn: null,
    readBtn: null,
    nodeQ: null,
    nodeQb: null,
    wlWires: [],
    flowPaths: [],
    readArrows: null,
    readArrowBl: null,
    readArrowBlb: null,
    cell: null,
    currentStage: 1,
    showGates: false,
    wl: 0,
    bl: 1,
    blb: 0,
    drive: 1.0,
    isPulsing: false,
    hasLitOnce: false,
    lastMsg: '',
    lastMsgKind: '',
    pulseTimer: null,
    readTimer: null,
    lightTimers: [],
    cleanupFns: []
  };

  function isReducedMotion() {
    return (
      document.documentElement.classList.contains('reduce-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  function clearTimers() {
    if (state.pulseTimer) {
      window.clearTimeout(state.pulseTimer);
      state.pulseTimer = null;
    }
    if (state.readTimer) {
      window.clearTimeout(state.readTimer);
      state.readTimer = null;
    }
    state.lightTimers.forEach(function (id) {
      window.clearTimeout(id);
    });
    state.lightTimers = [];
  }

  function renderExplainFromAttributes(el) {
    var box = el.querySelector('.s04-explain');
    if (!box) return;
    var explainText = (el.dataset.explain || '').trim();
    var termsRaw = (el.dataset.terms || '').trim();

    box.innerHTML = '';
    var head = document.createElement('div');
    head.className = 'explain-head';
    var tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = 'IN PLAIN WORDS';
    head.appendChild(tag);
    box.appendChild(head);

    if (explainText) {
      var p = document.createElement('p');
      p.className = 'explain-body';
      p.textContent = explainText;
      box.appendChild(p);
    }

    if (termsRaw) {
      var ul = document.createElement('ul');
      ul.className = 'terms';
      termsRaw.split('|').forEach(function (item) {
        var trimmed = item.trim();
        if (!trimmed) return;
        var li = document.createElement('li');
        var eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          var key = document.createElement('span');
          key.className = 'terms-key';
          key.textContent = trimmed.slice(0, eqIdx).trim();
          li.appendChild(key);
          li.appendChild(document.createTextNode(' \u2014 ' + trimmed.slice(eqIdx + 1).trim()));
        } else {
          li.textContent = trimmed;
        }
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }
  }

  function setMsg(text, kind) {
    state.lastMsg = text;
    state.lastMsgKind = kind || '';
    if (!state.msgStrip) return;
    state.msgStrip.textContent = text;
    state.msgStrip.classList.remove('is-ok', 'is-err');
    if (kind === 'ok') state.msgStrip.classList.add('is-ok');
    if (kind === 'err') state.msgStrip.classList.add('is-err');
  }

  function updateCellVisuals() {
    if (!state.cell) return;
    var q = state.cell.q === 1 ? 1 : 0;
    var qb = q === 1 ? 0 : 1;

    if (state.nodeQ) {
      state.nodeQ.classList.toggle('is-high', q === 1);
      var qTxt = state.nodeQ.querySelector('.s04-node-val');
      if (qTxt) qTxt.textContent = String(q);
    }
    if (state.nodeQb) {
      state.nodeQb.classList.toggle('is-high', qb === 1);
      var qbTxt = state.nodeQb.querySelector('.s04-node-val');
      if (qbTxt) qbTxt.textContent = String(qb);
    }
  }

  function updatePlaygroundUI() {
    if (state.swWl) {
      state.swWl.setAttribute('aria-checked', state.wl ? 'true' : 'false');
    }
    if (state.stWl) state.stWl.textContent = String(state.wl);

    if (state.swBl) {
      state.swBl.setAttribute('aria-checked', state.bl ? 'true' : 'false');
    }
    if (state.stBl) state.stBl.textContent = String(state.bl);

    if (state.swBlb) {
      state.swBlb.setAttribute('aria-checked', state.blb ? 'true' : 'false');
    }
    if (state.stBlb) state.stBlb.textContent = String(state.blb);

    if (state.btnStrong && state.btnWeak) {
      var isStrong = state.drive >= 0.5;
      state.btnStrong.classList.toggle('is-selected', isStrong);
      state.btnStrong.setAttribute('aria-pressed', isStrong ? 'true' : 'false');
      state.btnWeak.classList.toggle('is-selected', !isStrong);
      state.btnWeak.setAttribute('aria-pressed', !isStrong ? 'true' : 'false');
    }

    if (state.pulseBtn) state.pulseBtn.disabled = state.isPulsing;
    if (state.readBtn) state.readBtn.disabled = state.isPulsing;

    state.wlWires.forEach(function (w) {
      w.classList.toggle('is-high', state.wl === 1);
    });

    state.flowPaths.forEach(function (fp) {
      fp.classList.toggle('is-flowing', state.isPulsing && state.wl === 1 && !isReducedMotion());
    });
  }

  function updateViewToggle() {
    if (state.transGroup) state.transGroup.style.display = state.showGates ? 'none' : '';
    if (state.gatesGroup) state.gatesGroup.style.display = state.showGates ? '' : 'none';
    if (state.gatesGroup && state.showGates) state.gatesGroup.removeAttribute('hidden');
    if (state.viewToggleBtn) {
      state.viewToggleBtn.textContent = state.showGates ? 'SHOW TRANSISTORS' : 'SHOW GATES';
      state.viewToggleBtn.setAttribute('aria-pressed', state.showGates ? 'true' : 'false');
    }
    hideDevTooltip();
  }

  function runDeviceLightingOnce() {
    if (state.hasLitOnce) return;
    state.hasLitOnce = true;

    if (isReducedMotion()) {
      state.devEls.forEach(function (d) { d.classList.add('is-lit'); });
      return;
    }

    DEV_ORDER.forEach(function (devName, idx) {
      var id = window.setTimeout(function () {
        var dev = state.el.querySelector('.s04-dev[data-dev="' + devName + '"]');
        if (dev) dev.classList.add('is-lit');
      }, idx * 140);
      state.lightTimers.push(id);
    });
    var clearId = window.setTimeout(function () {
      state.devEls.forEach(function (d) { d.classList.remove('is-lit'); });
    }, DEV_ORDER.length * 140 + 500);
    state.lightTimers.push(clearId);
  }

  function setStage(stageNum, focusChip) {
    var clamped = Math.max(1, Math.min(4, stageNum));
    state.currentStage = clamped;
    hideDevTooltip();

    state.chips.forEach(function (chip) {
      var num = parseInt(chip.dataset.stageBtn, 10);
      if (num === clamped) {
        chip.setAttribute('aria-current', 'step');
        if (focusChip) chip.focus();
      } else {
        chip.removeAttribute('aria-current');
      }
    });

    if (state.prevBtn) state.prevBtn.disabled = clamped === 1;
    if (state.nextBtn) state.nextBtn.disabled = clamped === 4;

    state.stageGroups.forEach(function (g) {
      g.classList.toggle('is-active', parseInt(g.dataset.stage, 10) === clamped);
    });

    var isStage4 = clamped === 4;
    if (state.stageCard) state.stageCard.hidden = isStage4;
    if (state.playground) state.playground.hidden = !isStage4;
    if (state.stage4Bar) state.stage4Bar.hidden = !isStage4;

    state.stageInfos.forEach(function (info) {
      info.hidden = parseInt(info.dataset.stageInfo, 10) !== clamped;
    });

    if (isStage4) {
      updateCellVisuals();
      updatePlaygroundUI();
      updateViewToggle();
      runDeviceLightingOnce();
      if (state.lastMsg) {
        setMsg(state.lastMsg, state.lastMsgKind);
      } else {
        setMsg('Initial state: Q=0, Q-bar=1. Set WL, BL, BL-bar, then PULSE.', '');
      }
    } else {
      setMsg(STAGE_META[clamped].caption, '');
    }

    if (window.Deck && typeof window.Deck.announce === 'function') {
      window.Deck.announce('Stage ' + clamped + ' of 4: ' + STAGE_META[clamped].name);
    }
  }

  function showDevTooltip(devEl) {
    if (!state.devTooltip || !state.figPanel || !devEl) return;
    var name = devEl.dataset.dev;
    var text = DEV_TOOLTIPS[name];
    if (!text) return;

    state.devTooltip.textContent = text;
    var panelRect = state.figPanel.getBoundingClientRect();
    var devRect = devEl.getBoundingClientRect();
    var left = devRect.left - panelRect.left + devRect.width / 2 - 120;
    left = Math.max(8, Math.min(panelRect.width - 288, left));
    var top = devRect.top - panelRect.top - 54;
    if (top < 8) {
      top = devRect.bottom - panelRect.top + 8;
    }

    state.devTooltip.style.left = Math.round(left) + 'px';
    state.devTooltip.style.top = Math.round(top) + 'px';
    state.devTooltip.classList.add('is-open');
  }

  function hideDevTooltip() {
    if (state.devTooltip) {
      state.devTooltip.classList.remove('is-open');
    }
  }

  function handlePulse() {
    if (state.isPulsing || !state.cell) return;
    clearTimers();

    var res = state.cell.write(state.wl, state.bl, state.blb, state.drive);

    var finishPulse = function () {
      state.isPulsing = false;
      updateCellVisuals();
      updatePlaygroundUI();
      if (res.ok) {
        var msg = 'ok: wrote ' + state.cell.q;
        setMsg(msg, 'ok');
        if (window.Deck) window.Deck.announce(msg);
      } else {
        setMsg(res.reason, 'err');
        if (window.Deck) window.Deck.announce(res.reason);
      }
    };

    if (isReducedMotion()) {
      finishPulse();
      return;
    }

    state.isPulsing = true;
    updatePlaygroundUI();
    state.pulseTimer = window.setTimeout(function () {
      state.pulseTimer = null;
      finishPulse();
    }, PULSE_MS);
  }

  function handleRead() {
    if (state.isPulsing || !state.cell) return;
    if (state.readTimer) {
      window.clearTimeout(state.readTimer);
      state.readTimer = null;
    }

    var rd = state.cell.read(1, true);
    updateCellVisuals();

    if (state.readArrows && state.readArrowBl && state.readArrowBlb) {
      state.readArrowBl.classList.toggle('is-drop', rd.blDelta < 0);
      state.readArrowBlb.classList.toggle('is-drop', rd.blbDelta < 0);
      state.readArrows.classList.add('is-visible');

      if (!isReducedMotion()) {
        state.readTimer = window.setTimeout(function () {
          state.readTimer = null;
          if (state.readArrows) state.readArrows.classList.remove('is-visible');
        }, 1100);
      }
    }

    var msg = 'Read does not change the stored value. (Q=' + rd.q + ', Q\u0304=' + rd.qb + ')';
    setMsg(msg, 'ok');
    if (window.Deck) window.Deck.announce(msg);
  }

  function bindEvents() {
    state.chips.forEach(function (chip) {
      var onClick = function () {
        setStage(parseInt(chip.dataset.stageBtn, 10), false);
      };
      chip.addEventListener('click', onClick);
      state.cleanupFns.push(function () { chip.removeEventListener('click', onClick); });
    });

    if (state.prevBtn) {
      var onPrev = function () { setStage(state.currentStage - 1, false); };
      state.prevBtn.addEventListener('click', onPrev);
      state.cleanupFns.push(function () { state.prevBtn.removeEventListener('click', onPrev); });
    }
    if (state.nextBtn) {
      var onNext = function () { setStage(state.currentStage + 1, false); };
      state.nextBtn.addEventListener('click', onNext);
      state.cleanupFns.push(function () { state.nextBtn.removeEventListener('click', onNext); });
    }
    if (state.skipBtn) {
      var onSkip = function () { setStage(4, false); };
      state.skipBtn.addEventListener('click', onSkip);
      state.cleanupFns.push(function () { state.skipBtn.removeEventListener('click', onSkip); });
    }

    if (state.stepper) {
      var onStepperKey = function (e) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          setStage(state.currentStage + 1, true);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          setStage(state.currentStage - 1, true);
        }
      };
      state.stepper.addEventListener('keydown', onStepperKey);
      state.cleanupFns.push(function () { state.stepper.removeEventListener('keydown', onStepperKey); });
    }

    if (state.viewToggleBtn) {
      var onToggleView = function () {
        state.showGates = !state.showGates;
        updateViewToggle();
      };
      state.viewToggleBtn.addEventListener('click', onToggleView);
      state.cleanupFns.push(function () { state.viewToggleBtn.removeEventListener('click', onToggleView); });
    }

    state.devEls.forEach(function (dev) {
      var onEnter = function () { showDevTooltip(dev); };
      var onLeave = function () { hideDevTooltip(); };
      dev.addEventListener('mouseenter', onEnter);
      dev.addEventListener('focus', onEnter);
      dev.addEventListener('mouseleave', onLeave);
      dev.addEventListener('blur', onLeave);
      state.cleanupFns.push(function () {
        dev.removeEventListener('mouseenter', onEnter);
        dev.removeEventListener('focus', onEnter);
        dev.removeEventListener('mouseleave', onLeave);
        dev.removeEventListener('blur', onLeave);
      });
    });

    function bindSwitch(btn, prop) {
      if (!btn) return;
      var onClick = function () {
        if (state.isPulsing) return;
        state[prop] = state[prop] ? 0 : 1;
        updatePlaygroundUI();
      };
      btn.addEventListener('click', onClick);
      state.cleanupFns.push(function () { btn.removeEventListener('click', onClick); });
    }
    bindSwitch(state.swWl, 'wl');
    bindSwitch(state.swBl, 'bl');
    bindSwitch(state.swBlb, 'blb');

    if (state.btnStrong) {
      var onStrong = function () { state.drive = 1.0; updatePlaygroundUI(); };
      state.btnStrong.addEventListener('click', onStrong);
      state.cleanupFns.push(function () { state.btnStrong.removeEventListener('click', onStrong); });
    }
    if (state.btnWeak) {
      var onWeak = function () { state.drive = 0.2; updatePlaygroundUI(); };
      state.btnWeak.addEventListener('click', onWeak);
      state.cleanupFns.push(function () { state.btnWeak.removeEventListener('click', onWeak); });
    }
    if (state.pulseBtn) {
      state.pulseBtn.addEventListener('click', handlePulse);
      state.cleanupFns.push(function () { state.pulseBtn.removeEventListener('click', handlePulse); });
    }
    if (state.readBtn) {
      state.readBtn.addEventListener('click', handleRead);
      state.cleanupFns.push(function () { state.readBtn.removeEventListener('click', handleRead); });
    }
  }

  window.Slides['s04'] = {
    init: function (el) {
      if (!el) return;
      state.el = el;
      state.stepper = el.querySelector('#s04-stepper');
      state.prevBtn = el.querySelector('#s04-prev-btn');
      state.nextBtn = el.querySelector('#s04-next-btn');
      state.skipBtn = el.querySelector('#s04-skip-btn');
      state.chips = Array.prototype.slice.call(el.querySelectorAll('.stepper-chip[data-stage-btn]'));
      state.stageGroups = Array.prototype.slice.call(el.querySelectorAll('.s04-stage-group'));
      state.stageInfos = Array.prototype.slice.call(el.querySelectorAll('.s04-stage-info'));
      state.stageCard = el.querySelector('#s04-stage-card');
      state.playground = el.querySelector('#s04-playground');
      state.stage4Bar = el.querySelector('#s04-stage4-bar');
      state.viewToggleBtn = el.querySelector('#s04-view-toggle');
      state.transGroup = el.querySelector('#s04-6t-transistors');
      state.gatesGroup = el.querySelector('#s04-6t-gates');
      state.devEls = Array.prototype.slice.call(el.querySelectorAll('.s04-dev'));
      state.devTooltip = el.querySelector('#s04-dev-tooltip');
      state.figPanel = el.querySelector('#s04-fig-panel');
      state.msgStrip = el.querySelector('#s04-msg-strip');
      state.swWl = el.querySelector('#s04-sw-wl');
      state.swBl = el.querySelector('#s04-sw-bl');
      state.swBlb = el.querySelector('#s04-sw-blb');
      state.stWl = el.querySelector('#s04-st-wl');
      state.stBl = el.querySelector('#s04-st-bl');
      state.stBlb = el.querySelector('#s04-st-blb');
      state.btnStrong = el.querySelector('#s04-drive-strong');
      state.btnWeak = el.querySelector('#s04-drive-weak');
      state.pulseBtn = el.querySelector('#s04-pulse-btn');
      state.readBtn = el.querySelector('#s04-read-btn');
      state.nodeQ = el.querySelector('#s04-node-q');
      state.nodeQb = el.querySelector('#s04-node-qb');
      state.wlWires = Array.prototype.slice.call(el.querySelectorAll('.s04-wl-wire'));
      state.flowPaths = Array.prototype.slice.call(el.querySelectorAll('.s04-flow-path'));
      state.readArrows = el.querySelector('#s04-read-arrows');
      state.readArrowBl = el.querySelector('.s04-read-arrow-bl');
      state.readArrowBlb = el.querySelector('.s04-read-arrow-blb');

      var Cell6T = window.SramModel && window.SramModel.Cell6T;
      state.cell = Cell6T ? new Cell6T(0) : null;

      renderExplainFromAttributes(el);
      bindEvents();
      setStage(1, false);
    },

    pause: function () {
      clearTimers();
      state.isPulsing = false;
      state.devEls.forEach(function (d) { d.classList.remove('is-lit'); });
      if (state.readArrows) state.readArrows.classList.remove('is-visible');
      updatePlaygroundUI();
    },

    resume: function () {
      setStage(state.currentStage, false);
      updateCellVisuals();
      updatePlaygroundUI();
    },

    destroy: function () {
      clearTimers();
      state.cleanupFns.forEach(function (fn) { fn(); });
      state.cleanupFns = [];
      state.isPulsing = false;
    }
  };
})();
