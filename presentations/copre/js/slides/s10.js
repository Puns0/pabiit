/* ==========================================================================
   Slide s10 — Variants (Optional slide)
   ========================================================================== */
(function () {
  var VARIANTS = ['async', 'sync', 'burst'];

  var CALLOUTS = {
    async: 'Data follows the address after the access time, with no clock.',
    sync: 'Everything happens on clock edges, and inputs are registered.',
    burst: 'One address in, four words out.'
  };

  var ANNOUNCE_MAP = {
    async: 'Showing the async timing picture',
    sync: 'Showing the sync timing picture',
    burst: 'Showing the burst timing picture'
  };

  var rootEl = null;
  var activeVariant = 'async';
  var previewVariant = null;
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
    var aside = el.querySelector('.s10-explain');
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

  function renderHighlight() {
    // Only single active tab or hovered card carries vermilion
    for (var i = 0; i < VARIANTS.length; i++) {
      var key = VARIANTS[i];
      var tab = dom.tabs[key];
      var card = dom.cards[key];
      var isHovering = previewVariant === key;
      var isCur = key === activeVariant;

      if (card) {
        card.classList.toggle('is-hover', isHovering);
        card.classList.toggle('is-selected', isCur);
      }
      if (tab) {
        tab.classList.toggle('is-preview', isHovering);
        // When hovering another card, keep vermilion on that previewed tab/card pair cleanly
        tab.classList.toggle('is-active', previewVariant ? isHovering : isCur);
        tab.setAttribute('aria-selected', isCur ? 'true' : 'false');
      }
    }
  }

  function setVariant(nextVar, shouldAnnounce) {
    if (VARIANTS.indexOf(nextVar) === -1) return;
    activeVariant = nextVar;

    for (var i = 0; i < VARIANTS.length; i++) {
      var key = VARIANTS[i];
      var pic = dom.pics[key];
      if (pic) {
        if (key === activeVariant) pic.removeAttribute('hidden');
        else pic.setAttribute('hidden', '');
      }
    }

    if (dom.callout) {
      dom.callout.textContent = CALLOUTS[activeVariant];
    }

    renderHighlight();

    if (shouldAnnounce) {
      announce(ANNOUNCE_MAP[activeVariant]);
    }
  }

  function cacheDom(el) {
    dom = {
      tabsWrap: el.querySelector('.s10-tabs'),
      tabs: {
        async: el.querySelector('#s10-tab-async'),
        sync: el.querySelector('#s10-tab-sync'),
        burst: el.querySelector('#s10-tab-burst')
      },
      cards: {
        async: el.querySelector('#s10-card-async'),
        sync: el.querySelector('#s10-card-sync'),
        burst: el.querySelector('#s10-card-burst')
      },
      pics: {
        async: el.querySelector('#s10-pic-async'),
        sync: el.querySelector('#s10-pic-sync'),
        burst: el.querySelector('#s10-pic-burst')
      },
      callout: el.querySelector('#s10-callout')
    };
  }

  function bindEvents() {
    VARIANTS.forEach(function (key) {
      var tab = dom.tabs[key];
      var card = dom.cards[key];

      addListener(tab, 'click', function () {
        previewVariant = null;
        setVariant(key, true);
      });

      if (card) {
        addListener(card, 'click', function () {
          previewVariant = null;
          setVariant(key, true);
        });
        addListener(card, 'keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            previewVariant = null;
            setVariant(key, true);
          }
        });
        addListener(card, 'mouseenter', function () {
          previewVariant = key;
          renderHighlight();
        });
        addListener(card, 'mouseleave', function () {
          if (previewVariant === key) previewVariant = null;
          renderHighlight();
        });
        addListener(card, 'focus', function () {
          previewVariant = key;
          renderHighlight();
        });
        addListener(card, 'blur', function () {
          if (previewVariant === key) previewVariant = null;
          renderHighlight();
        });
      }
    });

    // Left/Right arrow keys switch tabs ONLY while a tab button has focus
    addListener(dom.tabsWrap, 'keydown', function (e) {
      var idx = VARIANTS.indexOf(activeVariant);
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        var prev = VARIANTS[(idx + VARIANTS.length - 1) % VARIANTS.length];
        previewVariant = null;
        setVariant(prev, true);
        if (dom.tabs[prev]) dom.tabs[prev].focus();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        var next = VARIANTS[(idx + 1) % VARIANTS.length];
        previewVariant = null;
        setVariant(next, true);
        if (dom.tabs[next]) dom.tabs[next].focus();
      }
    });
  }

  window.Slides = window.Slides || {};
  window.Slides['s10'] = {
    init: function (el) {
      rootEl = el;
      clearListeners();
      activeVariant = 'async';
      previewVariant = null;

      cacheDom(el);
      renderExplainFromAttributes(el);
      bindEvents();
      setVariant('async', false);
    },
    pause: function () {
      previewVariant = null;
      renderHighlight();
    },
    resume: function () {
      setVariant(activeVariant, false);
    },
    destroy: function () {
      clearListeners();
      dom = {};
      rootEl = null;
    }
  };
})();
