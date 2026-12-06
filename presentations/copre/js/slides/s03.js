/* ==========================================================================
   Slide s03 — "What 'static' means" (Power-Cut Sim + Sticky N3)
   ========================================================================== */
(function () {
  window.Slides = window.Slides || {};

  var ORIGINAL_BITS = [0, 1, 0, 0, 0, 0, 0, 1]; // 0x41 = ASCII 'A' (F22)
  var FADE_MS = 600;

  var N3_GRAPHIC =
    '<div class="s03-n3-graphic" aria-hidden="true">' +
      '<svg viewBox="0 0 260 54">' +
        '<rect x="6" y="10" width="76" height="36" rx="3" fill="#E9E0CC" stroke="#1C1A16" stroke-width="1.5"/>' +
        '<text x="44" y="26" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="500" fill="#1C1A16">RAM</text>' +
        '<text class="s03-n3-ram-data" x="44" y="40" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#E23D1B">01000001</text>' +
        '<g class="s03-n3-plug">' +
          '<rect x="114" y="20" width="18" height="14" rx="2" fill="#E23D1B" stroke="#1C1A16" stroke-width="1.5"/>' +
          '<line x1="106" y1="24" x2="114" y2="24" stroke="#1C1A16" stroke-width="2"/>' +
          '<line x1="106" y1="30" x2="114" y2="30" stroke="#1C1A16" stroke-width="2"/>' +
          '<line x1="132" y1="27" x2="152" y2="27" stroke="#1C1A16" stroke-width="2"/>' +
        '</g>' +
        '<rect x="176" y="10" width="78" height="36" rx="3" fill="#F2EBDC" stroke="#1C1A16" stroke-width="1.5"/>' +
        '<text x="215" y="26" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="500" fill="#1C1A16">FLASH</text>' +
        '<text x="215" y="40" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#4F7A52">01000001</text>' +
      '</svg>' +
    '</div>';

  var N3_DATA = {
    id: 'N3',
    slide: 's03',
    label: 'BEHIND THE SCREEN \u00b7 03/06',
    question: 'Why does unsaved work vanish when the power cuts, but your photos don\u2019t?',
    answer:
      'Work in progress lives in RAM, and RAM forgets without power. Photos are saved in flash storage, ' +
      'which remembers with no power. SRAM is the same: it holds data steadily while powered, but it is not permanent.',
    svgHtml: N3_GRAPHIC
  };

  if (window.StickyNotes && typeof window.StickyNotes.register === 'function') {
    window.StickyNotes.register({ N3: N3_DATA });
  }

  var state = {
    el: null,
    powerSwitch: null,
    powerStateText: null,
    ledEl: null,
    plugSvg: null,
    railLines: [],
    sramStrip: null,
    flashStrip: null,
    sramChar: null,
    sramCaption: null,
    flashChar: null,
    flashCaption: null,
    flashBadge: null,
    readoutEl: null,
    stickySlot: null,
    powerMode: 'ON_ORIGINAL', // 'ON_ORIGINAL' | 'OFF' | 'ON_RANDOM'
    sramBits: ORIGINAL_BITS.slice(),
    fadeTimer: null,
    mutationObs: null,
    cleanupFns: []
  };

  function isReducedMotion() {
    return (
      document.documentElement.classList.contains('reduce-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  function clearFadeTimer() {
    if (state.fadeTimer) {
      window.clearTimeout(state.fadeTimer);
      state.fadeTimer = null;
    }
    if (state.sramStrip) {
      state.sramStrip.classList.remove('is-fading');
    }
  }

  function renderExplainFromAttributes(el) {
    var box = el.querySelector('.s03-explain');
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

  function renderStrip(container, bits, mode, showQBadges) {
    if (!container) return;
    container.innerHTML = '';

    for (var i = 0; i < 8; i++) {
      var cell = document.createElement('span');
      if (mode === 'UNKNOWN') {
        cell.className = 's03-cell s03-cell--unknown';
        cell.textContent = '?';
      } else {
        var bit = bits[i];
        cell.className = 's03-cell ' + (bit ? 's03-cell--1' : 's03-cell--0');
        cell.textContent = bit ? '1' : '0';
        if (showQBadges) {
          var badge = document.createElement('span');
          badge.className = 's03-cell-qbadge';
          badge.textContent = '?';
          badge.setAttribute('aria-hidden', 'true');
          cell.appendChild(badge);
        }
      }
      container.appendChild(cell);
    }
  }

  function generateRandomByte() {
    var val = Math.floor(Math.random() * 256);
    var out = [];
    for (var b = 7; b >= 0; b--) {
      out.push((val >> b) & 1);
    }
    return out;
  }

  function renderPowerState(isFading) {
    var isOn = state.powerMode !== 'OFF';

    if (state.powerSwitch) {
      state.powerSwitch.setAttribute('aria-checked', isOn ? 'true' : 'false');
    }
    if (state.powerStateText) {
      state.powerStateText.textContent = isOn ? 'ON' : 'OFF';
    }
    if (state.ledEl) {
      state.ledEl.classList.toggle('is-lit', isOn);
    }
    state.railLines.forEach(function (line) {
      line.classList.toggle('is-on', isOn);
    });
    if (state.plugSvg) {
      state.plugSvg.classList.toggle('is-pulled', !isOn);
    }

    // Flash never loses its data
    renderStrip(state.flashStrip, ORIGINAL_BITS, 'DATA', false);
    if (state.flashChar) state.flashChar.textContent = 'A';
    if (state.flashCaption) state.flashCaption.textContent = "0x41 \u00b7 ASCII 'A'";
    if (state.flashBadge) state.flashBadge.hidden = state.powerMode === 'ON_ORIGINAL';

    if (state.powerMode === 'ON_ORIGINAL') {
      renderStrip(state.sramStrip, ORIGINAL_BITS, 'DATA', false);
      if (state.sramChar) state.sramChar.textContent = 'A';
      if (state.sramCaption) state.sramCaption.textContent = "0x41 \u00b7 ASCII 'A'";
      if (state.readoutEl) state.readoutEl.textContent = 'time without refresh: \u221e (SRAM needs none)';
    } else if (state.powerMode === 'OFF') {
      if (!isFading) {
        renderStrip(state.sramStrip, ORIGINAL_BITS, 'UNKNOWN', false);
      }
      if (state.sramChar) state.sramChar.textContent = '?';
      if (state.sramCaption) state.sramCaption.textContent = 'power removed: contents lost';
      if (state.readoutEl) state.readoutEl.textContent = 'no power: SRAM contents lost, flash contents kept';
    } else {
      // ON_RANDOM
      renderStrip(state.sramStrip, state.sramBits, 'DATA', true);
      if (state.sramChar) state.sramChar.textContent = '?';
      if (state.sramCaption) state.sramCaption.textContent = 'unpredictable at power-up, not the old data \u2014 random bits, not your data';
      if (state.readoutEl) state.readoutEl.textContent = 'powered up: SRAM state is unpredictable';
    }
  }

  function cutPower(fromStickyPull) {
    if (state.powerMode === 'OFF') {
      if (fromStickyPull && state.plugSvg) {
        state.plugSvg.classList.add('is-pulled');
      }
      return;
    }

    clearFadeTimer();
    state.powerMode = 'OFF';

    if (isReducedMotion()) {
      renderPowerState(false);
    } else {
      renderPowerState(true);
      if (state.sramStrip) {
        state.sramStrip.classList.add('is-fading');
      }
      state.fadeTimer = window.setTimeout(function () {
        state.fadeTimer = null;
        if (state.sramStrip) {
          state.sramStrip.classList.remove('is-fading');
        }
        if (state.powerMode === 'OFF') {
          renderStrip(state.sramStrip, ORIGINAL_BITS, 'UNKNOWN', false);
        }
      }, FADE_MS);
    }

    if (window.Deck && typeof window.Deck.announce === 'function') {
      window.Deck.announce('Power off. SRAM contents lost. Flash contents kept.');
    }
  }

  function restorePower() {
    clearFadeTimer();
    state.powerMode = 'ON_RANDOM';
    state.sramBits = generateRandomByte();
    renderPowerState(false);

    if (window.Deck && typeof window.Deck.announce === 'function') {
      window.Deck.announce('Power on. SRAM holds random bits.');
    }
  }

  function togglePower() {
    if (state.powerMode === 'OFF') {
      restorePower();
    } else {
      cutPower(false);
    }
  }

  function bindEvents() {
    if (state.powerSwitch) {
      var onSwitchClick = function () {
        togglePower();
      };
      state.powerSwitch.addEventListener('click', onSwitchClick);
      state.cleanupFns.push(function () {
        state.powerSwitch.removeEventListener('click', onSwitchClick);
      });
    }

    if (state.stickySlot && 'MutationObserver' in window) {
      state.mutationObs = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          if (m.attributeName === 'data-state' && m.target.dataset && m.target.dataset.state === 'answer') {
            cutPower(true);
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

  window.Slides['s03'] = {
    init: function (el) {
      if (!el) return;
      state.el = el;
      state.powerSwitch = el.querySelector('#s03-power-switch');
      state.powerStateText = el.querySelector('#s03-power-state');
      state.ledEl = el.querySelector('#s03-led');
      state.plugSvg = el.querySelector('#s03-plug-svg');
      state.railLines = Array.prototype.slice.call(el.querySelectorAll('.s03-rail-line'));
      state.sramStrip = el.querySelector('#s03-sram-strip');
      state.flashStrip = el.querySelector('#s03-flash-strip');
      state.sramChar = el.querySelector('#s03-sram-char');
      state.sramCaption = el.querySelector('#s03-sram-caption');
      state.flashChar = el.querySelector('#s03-flash-char');
      state.flashCaption = el.querySelector('#s03-flash-caption');
      state.flashBadge = el.querySelector('#s03-flash-badge');
      state.readoutEl = el.querySelector('#s03-readout');
      state.stickySlot = el.querySelector('.sticky-slot');

      renderExplainFromAttributes(el);

      if (state.stickySlot && window.StickyNotes && typeof window.StickyNotes.mount === 'function') {
        if (!state.stickySlot.querySelector('.sticky') || state.stickySlot.dataset.note !== 'N3') {
          window.StickyNotes.mount(state.stickySlot, N3_DATA, 2);
        }
      }

      state.powerMode = 'ON_ORIGINAL';
      state.sramBits = ORIGINAL_BITS.slice();
      renderPowerState(false);
      bindEvents();
    },

    pause: function () {
      clearFadeTimer();
    },

    resume: function () {
      clearFadeTimer();
      renderPowerState(false);
    },

    destroy: function () {
      clearFadeTimer();
      if (state.mutationObs) {
        state.mutationObs.disconnect();
        state.mutationObs = null;
      }
      state.cleanupFns.forEach(function (fn) { fn(); });
      state.cleanupFns = [];
    }
  };
})();
