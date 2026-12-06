/* ==========================================================================
   Slide s11 — Applications: your device, opened up (Tabs + N5/N6 + Kitchen)
   ========================================================================== */
(function () {
  var HOTSPOTS = {
    cpu: {
      id: 'cpu',
      name: 'CPU DIE',
      sram: true,
      text: 'Cache (L1, L2, L3) is SRAM. The register file is fast on-chip storage close to the execution units.',
      extra: 'L1 tens of KB per core \u00B7 L2 hundreds of KB to a few MB \u00B7 L3 several to tens of MB',
      cap: 'typical values, vary by hardware'
    },
    ram: {
      id: 'ram',
      name: 'RAM STICK',
      sram: false,
      text: "This is DRAM (the 'RAM' everyone talks about). Slower than cache. GBs.",
      extra: '',
      cap: ''
    },
    ssd: {
      id: 'ssd',
      name: 'SSD',
      sram: false,
      text: 'Flash storage. Keeps data with no power. Slowest of the three.',
      extra: '',
      cap: ''
    },
    router: {
      id: 'router',
      name: 'ROUTER / NETWORK',
      sram: true,
      text: 'Routers and switches use fast memory for packet buffers and lookup tables.',
      extra: '',
      cap: ''
    },
    fpga: {
      id: 'fpga',
      name: 'FPGA',
      sram: true,
      text: 'Block RAM inside FPGAs is SRAM. In SRAM-based FPGAs the configuration is also kept in SRAM and must be reloaded at power-up.',
      extra: '',
      cap: ''
    },
    mcu: {
      id: 'mcu',
      name: 'MICROCONTROLLER',
      sram: true,
      text: 'Tiny chips like the ATmega328P on an Arduino Uno have 2 KB of SRAM, 32 KB of flash.',
      extra: '',
      cap: ''
    }
  };

  var N5_DATA = {
    id: 'N5',
    slide: 's11',
    label: 'BEHIND THE SCREEN \u00B7 05/06',
    question: 'Open up a laptop. Where is each kind of memory?',
    answer:
      'The tappable diagram on this slide answers it: SRAM inside the CPU (cache), DRAM sticks (RAM), and flash storage (SSD).'
  };

  var N6_GRAPHIC =
    '<div class="s11-n6-mini" aria-hidden="true">' +
      '<svg viewBox="0 0 220 34">' +
        '<rect x="4" y="6" width="38" height="22" rx="3" fill="#E9E0CC" stroke="#1C1A16" stroke-width="1.5"/>' +
        '<text x="23" y="21" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9" fill="#1C1A16">SRV</text>' +
        '<line x1="42" y1="17" x2="178" y2="17" stroke="#5B5648" stroke-width="1.5" stroke-dasharray="4 3"/>' +
        '<circle class="s11-n6-dot" cx="44" cy="17" r="4" fill="#E23D1B"/>' +
        '<rect x="178" y="6" width="38" height="22" rx="3" fill="#F2EBDC" stroke="#1C1A16" stroke-width="1.5"/>' +
        '<text x="197" y="21" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9" fill="#1C1A16">PHN</text>' +
      '</svg>' +
    '</div>';

  var N6_DATA = {
    id: 'N6',
    slide: 's11',
    label: 'BEHIND THE SCREEN \u00B7 06/06',
    question: 'You watch a video on mobile data. Where is the video actually stored?',
    answer:
      'On a server in a data centre, as a file. Data travels to you through fibre-optic cables, and over 95% of intercontinental ' +
      'traffic goes through undersea fibre. Your phone only keeps a few seconds of it in a buffer: a small fast memory between a slow source and a fast screen. That is exactly the cache idea.',
    svgHtml: N6_GRAPHIC
  };

  if (window.StickyNotes && typeof window.StickyNotes.register === 'function') {
    window.StickyNotes.register({ N5: N5_DATA, N6: N6_DATA });
  }

  var rootEl = null;
  var activeTab = 1; // 1 | 2
  var selectedId = 'cpu';
  var previewId = null;
  var showKitchen = false;
  var swapTimer = null;
  var seqTimers = [];
  var stickyObsN5 = null;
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
    if (swapTimer !== null) {
      clearTimeout(swapTimer);
      swapTimer = null;
    }
    for (var i = 0; i < seqTimers.length; i++) {
      clearTimeout(seqTimers[i]);
    }
    seqTimers = [];
    clearOutlineSequence();
  }

  function clearOutlineSequence() {
    Object.keys(dom.hotspots || {}).forEach(function (k) {
      dom.hotspots[k].classList.remove('is-pulse');
    });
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
    var aside = el.querySelector('.s11-explain');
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

  function applyDetailContent(info) {
    if (!dom.detailName || !dom.detailTag || !dom.detailText) return;
    dom.detailName.textContent = info.name;
    dom.detailTag.textContent = info.sram ? 'SRAM' : 'NOT SRAM';
    dom.detailTag.classList.toggle('tag--high', info.sram);
    dom.detailTag.classList.toggle('tag--ok', !info.sram);
    dom.detailText.textContent = info.text;
    dom.detailExtra.textContent = info.extra || '';
    dom.detailCap.textContent = info.cap || '';
  }

  function renderHotspotsAndDetail(animateFade) {
    var shownId = previewId || selectedId;
    var info = HOTSPOTS[shownId] || HOTSPOTS.cpu;

    Object.keys(dom.hotspots || {}).forEach(function (k) {
      var el = dom.hotspots[k];
      var isSel = k === selectedId;
      el.classList.toggle('is-selected', isSel);
      el.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    });

    applyDetailContent(info);

    if (animateFade && !isReducedMotion() && dom.detailInner) {
      dom.detailInner.classList.remove('is-swapping');
      void dom.detailInner.offsetWidth;
      dom.detailInner.classList.add('is-swapping');
    } else if (dom.detailInner) {
      dom.detailInner.classList.remove('is-swapping');
    }
  }

  function selectHotspot(id) {
    if (!HOTSPOTS[id]) return;
    selectedId = id;
    previewId = null;
    renderHotspotsAndDetail(true);
    var info = HOTSPOTS[id];
    announce(info.name + ', ' + (info.sram ? 'SRAM' : 'NOT SRAM') + '. ' + info.text);
  }

  function renderKitchenOverlay() {
    if (dom.kitchenBtn) {
      dom.kitchenBtn.setAttribute('aria-pressed', showKitchen ? 'true' : 'false');
      dom.kitchenBtn.textContent = showKitchen ? 'HIDE KITCHEN' : 'SHOW KITCHEN';
    }
    if (dom.kitchenLayers) {
      for (var i = 0; i < dom.kitchenLayers.length; i++) {
        dom.kitchenLayers[i].setAttribute('visibility', showKitchen ? 'visible' : 'hidden');
      }
    }
  }

  function toggleKitchen() {
    showKitchen = !showKitchen;
    renderKitchenOverlay();
    announce(showKitchen ? 'Kitchen analogy icons shown.' : 'Kitchen analogy icons hidden.');
  }

  /* Run brief outline sequence over CPU -> RAM -> SSD when N5 is revealed */
  function runN5OutlineSequence() {
    clearTimers();
    selectHotspot('cpu');
    if (isReducedMotion()) {
      return;
    }
    var order = ['cpu', 'ram', 'ssd'];
    order.forEach(function (id, idx) {
      seqTimers.push(setTimeout(function () {
        clearOutlineSequence();
        if (dom.hotspots[id]) dom.hotspots[id].classList.add('is-pulse');
      }, idx * 400));
    });
    seqTimers.push(setTimeout(function () {
      clearOutlineSequence();
    }, order.length * 400));
  }

  function observeStickyN5(el) {
    if (stickyObsN5) {
      stickyObsN5.disconnect();
      stickyObsN5 = null;
    }
    var slotN5 = el.querySelector('.s11-slot-n5');
    if (!slotN5 || typeof MutationObserver !== 'function') return;

    var prev = 'question';
    var existing = slotN5.querySelector('.sticky');
    if (existing) prev = existing.dataset.state || 'question';

    stickyObsN5 = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'attributes' && m.attributeName === 'data-state') {
          var next = m.target.dataset ? m.target.dataset.state : 'question';
          if (next === 'answer' && prev !== 'answer') {
            if (activeTab === 1) {
              runN5OutlineSequence();
            }
          }
          prev = next;
        }
      }
    });
    stickyObsN5.observe(slotN5, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
  }

  function setTab(nextTab, shouldAnnounce) {
    if (nextTab !== 1 && nextTab !== 2) return;
    activeTab = nextTab;

    [1, 2].forEach(function (idx) {
      var tabBtn = dom.tabs[idx];
      var viewEl = dom.views[idx];
      var isCur = idx === activeTab;
      if (tabBtn) {
        tabBtn.classList.toggle('is-active', isCur);
        tabBtn.setAttribute('aria-selected', isCur ? 'true' : 'false');
      }
      if (viewEl) {
        if (isCur) viewEl.removeAttribute('hidden');
        else viewEl.setAttribute('hidden', '');
      }
    });

    // Show ONLY the active tab's sticky note slot
    if (dom.slotN5) {
      if (activeTab === 1) dom.slotN5.removeAttribute('hidden');
      else dom.slotN5.setAttribute('hidden', '');
    }
    if (dom.slotN6) {
      if (activeTab === 2) dom.slotN6.removeAttribute('hidden');
      else dom.slotN6.setAttribute('hidden', '');
    }

    if (shouldAnnounce) {
      announce(activeTab === 1 ? 'Tab 1: Your device' : 'Tab 2: The video buffer');
    }
  }

  function cacheDom(el) {
    dom = {
      tabsWrap: el.querySelector('.s11-tabs'),
      tabs: {
        1: el.querySelector('#s11-tab-1'),
        2: el.querySelector('#s11-tab-2')
      },
      views: {
        1: el.querySelector('#s11-view-1'),
        2: el.querySelector('#s11-view-2')
      },
      slotN5: el.querySelector('.s11-slot-n5'),
      slotN6: el.querySelector('.s11-slot-n6'),
      kitchenBtn: el.querySelector('#s11-kitchen-btn'),
      kitchenLayers: el.querySelectorAll('.s11-kitchen-overlay'),
      hotspots: {
        cpu: el.querySelector('#s11-hs-cpu'),
        ram: el.querySelector('#s11-hs-ram'),
        ssd: el.querySelector('#s11-hs-ssd'),
        router: el.querySelector('#s11-hs-router'),
        fpga: el.querySelector('#s11-hs-fpga'),
        mcu: el.querySelector('#s11-hs-mcu')
      },
      detailInner: el.querySelector('#s11-detail-inner'),
      detailName: el.querySelector('#s11-detail-name'),
      detailTag: el.querySelector('#s11-detail-tag'),
      detailText: el.querySelector('#s11-detail-text'),
      detailExtra: el.querySelector('#s11-detail-extra'),
      detailCap: el.querySelector('#s11-detail-cap')
    };
  }

  function bindEvents() {
    [1, 2].forEach(function (idx) {
      addListener(dom.tabs[idx], 'click', function () {
        setTab(idx, true);
      });
    });

    // Left / Right arrows switch tabs ONLY while a tab button has focus
    addListener(dom.tabsWrap, 'keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        var next = activeTab === 1 ? 2 : 1;
        setTab(next, true);
        if (dom.tabs[next]) dom.tabs[next].focus();
      }
    });

    addListener(dom.kitchenBtn, 'click', toggleKitchen);

    Object.keys(dom.hotspots).forEach(function (id) {
      var hs = dom.hotspots[id];
      if (!hs) return;

      addListener(hs, 'click', function () {
        selectHotspot(id);
      });
      addListener(hs, 'mouseenter', function () {
        previewId = id;
        renderHotspotsAndDetail(false);
      });
      addListener(hs, 'mouseleave', function () {
        if (previewId === id) previewId = null;
        renderHotspotsAndDetail(false);
      });
      addListener(hs, 'focus', function () {
        previewId = id;
        renderHotspotsAndDetail(false);
      });
      addListener(hs, 'blur', function () {
        if (previewId === id) previewId = null;
        renderHotspotsAndDetail(false);
      });
      addListener(hs, 'keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          selectHotspot(id);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          // Do not page slides while a hotspot has focus
          e.stopPropagation();
        }
      });
    });

    // Intercept N key on #s11 in capture phase so N toggles the ACTIVE tab's sticky (N5 on tab 1, N6 on tab 2)
    addListener(document, 'keydown', function (e) {
      if ((e.key !== 'n' && e.key !== 'N') || e.ctrlKey || e.metaKey || e.altKey) return;
      var curId = window.Deck && typeof window.Deck.getCurrentSlideId === 'function'
        ? window.Deck.getCurrentSlideId()
        : '';
      if (curId !== 's11' && (!rootEl || !rootEl.classList.contains('is-current'))) return;
      var targetTag = e.target && e.target.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;

      e.preventDefault();
      e.stopPropagation();
      var slot = activeTab === 1 ? dom.slotN5 : dom.slotN6;
      var stickyEl = slot && slot.querySelector('.sticky');
      if (stickyEl && window.StickyNotes && typeof window.StickyNotes.toggleElement === 'function') {
        if (!stickyEl.classList.contains('is-dropped')) stickyEl.classList.add('is-dropped');
        window.StickyNotes.toggleElement(stickyEl);
      }
    }, true);
  }

  window.Slides = window.Slides || {};
  window.Slides['s11'] = {
    init: function (el) {
      rootEl = el;
      clearListeners();
      clearTimers();

      activeTab = 1;
      selectedId = 'cpu';
      previewId = null;
      showKitchen = false;

      cacheDom(el);
      renderExplainFromAttributes(el);
      bindEvents();
      observeStickyN5(el);
      renderHotspotsAndDetail(false);
      renderKitchenOverlay();
      setTab(1, false);
    },
    pause: function () {
      clearTimers();
      previewId = null;
      renderHotspotsAndDetail(false);
    },
    resume: function () {
      setTab(activeTab, false);
      renderHotspotsAndDetail(false);
      renderKitchenOverlay();
    },
    destroy: function () {
      clearTimers();
      if (stickyObsN5) {
        stickyObsN5.disconnect();
        stickyObsN5 = null;
      }
      clearListeners();
      dom = {};
      rootEl = null;
    }
  };
})();
