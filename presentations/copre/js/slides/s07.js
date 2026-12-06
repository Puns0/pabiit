/* ==========================================================================
   Slide s07 — Timing: access vs cycle time (Optional slide)
   ========================================================================== */
(function () {
  var rootEl = null;
  var activeTab = 'read'; // 'read' | 'write'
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
    var aside = el.querySelector('.s07-explain');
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
   * Convert cycle time in nanoseconds to human-readable operations per second.
   * Examples: 1 ns -> "1 billion", 5 ns -> "200 million", 10 ns -> "100 million",
   * 20 ns -> "50 million", 100 ns -> "10 million".
   */
  function formatOpsPerSecond(ns) {
    var ops = 1e9 / ns;
    function cleanNum(v) {
      return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(2)));
    }
    if (ops >= 1e9) return cleanNum(ops / 1e9) + ' billion';
    if (ops >= 1e6) return cleanNum(ops / 1e6) + ' million';
    if (ops >= 1e3) return cleanNum(ops / 1e3) + ' thousand';
    return String(Math.round(ops));
  }

  function renderOpsTable() {
    var tbody = dom.opsTbody;
    if (!tbody) return;
    tbody.textContent = '';

    var cycles = [5, 10, 20];
    for (var i = 0; i < cycles.length; i++) {
      var ns = cycles[i];
      var isExample = ns === 10;
      var tr = document.createElement('tr');
      if (isExample) {
        tr.className = 'is-highlight';
      }

      var tdNs = document.createElement('td');
      tdNs.textContent = ns + ' ns';
      if (isExample) {
        var badge = document.createElement('span');
        badge.className = 's07-ex-tag';
        badge.textContent = 'the example from the notes';
        tdNs.appendChild(badge);
      }
      tr.appendChild(tdNs);

      var tdOps = document.createElement('td');
      tdOps.textContent = formatOpsPerSecond(ns) + ' operations per second';
      tr.appendChild(tdOps);

      tbody.appendChild(tr);
    }
  }

  function clearBracketState() {
    if (dom.brackets) {
      for (var i = 0; i < dom.brackets.length; i++) {
        dom.brackets[i].classList.remove('is-lit');
      }
    }
    if (dom.cardA) dom.cardA.classList.remove('is-lit');
    if (dom.cardB) dom.cardB.classList.remove('is-lit');
    if (dom.tooltip) {
      dom.tooltip.classList.remove('is-open');
      dom.tooltip.setAttribute('aria-hidden', 'true');
    }
  }

  function activateBracket(bracketEl) {
    clearBracketState();
    if (!bracketEl) return;

    bracketEl.classList.add('is-lit');
    var card = bracketEl.getAttribute('data-card');
    if (card === 'a' && dom.cardA) dom.cardA.classList.add('is-lit');
    if (card === 'b' && dom.cardB) dom.cardB.classList.add('is-lit');

    var tipText = bracketEl.getAttribute('data-tip');
    var tip = dom.tooltip;
    var panel = dom.diagPanel;
    if (!tip || !panel || !tipText) return;

    tip.textContent = tipText;
    tip.classList.remove('is-below');
    tip.setAttribute('aria-hidden', 'false');
    tip.classList.add('is-open');

    var pRect = panel.getBoundingClientRect();
    var bRect = bracketEl.getBoundingClientRect();
    var tipRect = tip.getBoundingClientRect();

    var centerX = bRect.left - pRect.left + bRect.width / 2;
    var halfW = tipRect.width / 2;
    var minX = halfW + 8;
    var maxX = Math.max(minX, pRect.width - halfW - 8);
    var clampedX = Math.max(minX, Math.min(maxX, centerX));

    var topAbove = bRect.top - pRect.top - 8;
    var placeBelow = topAbove - tipRect.height < 6;
    var finalTop = placeBelow ? (bRect.bottom - pRect.top + 8) : topAbove;

    tip.classList.toggle('is-below', placeBelow);
    tip.style.left = clampedX + 'px';
    tip.style.top = finalTop + 'px';
  }

  function setTab(nextTab, shouldAnnounce) {
    activeTab = nextTab === 'write' ? 'write' : 'read';
    clearBracketState();

    var isRead = activeTab === 'read';
    if (dom.tabRead) {
      dom.tabRead.classList.toggle('is-active', isRead);
      dom.tabRead.setAttribute('aria-selected', isRead ? 'true' : 'false');
    }
    if (dom.tabWrite) {
      dom.tabWrite.classList.toggle('is-active', !isRead);
      dom.tabWrite.setAttribute('aria-selected', !isRead ? 'true' : 'false');
    }

    if (dom.readWrap) {
      if (isRead) dom.readWrap.removeAttribute('hidden');
      else dom.readWrap.setAttribute('hidden', '');
    }
    if (dom.writeWrap) {
      if (!isRead) dom.writeWrap.removeAttribute('hidden');
      else dom.writeWrap.setAttribute('hidden', '');
    }

    if (shouldAnnounce) {
      announce(isRead ? 'Showing the read timing diagram' : 'Showing the write timing diagram');
    }
  }

  function cacheDom(el) {
    dom = {
      cardA: el.querySelector('#s07-card-a'),
      cardB: el.querySelector('#s07-card-b'),
      tabsWrap: el.querySelector('.s07-tabs'),
      tabRead: el.querySelector('#s07-tab-read'),
      tabWrite: el.querySelector('#s07-tab-write'),
      diagPanel: el.querySelector('#s07-diag-panel'),
      readWrap: el.querySelector('#s07-read-wrap'),
      writeWrap: el.querySelector('#s07-write-wrap'),
      tooltip: el.querySelector('#s07-tooltip'),
      brackets: el.querySelectorAll('.s07-bracket'),
      opsTbody: el.querySelector('#s07-ops-tbody')
    };
  }

  function bindEvents() {
    addListener(dom.tabRead, 'click', function () { setTab('read', true); });
    addListener(dom.tabWrite, 'click', function () { setTab('write', true); });

    // Left / Right arrow keys switch tabs ONLY while a tab button has focus
    addListener(dom.tabsWrap, 'keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        var next = activeTab === 'read' ? 'write' : 'read';
        setTab(next, true);
        var focusTarget = next === 'read' ? dom.tabRead : dom.tabWrite;
        if (focusTarget) focusTarget.focus();
      }
    });

    for (var i = 0; i < dom.brackets.length; i++) {
      (function (br) {
        addListener(br, 'mouseenter', function () { activateBracket(br); });
        addListener(br, 'mouseleave', clearBracketState);
        addListener(br, 'focus', function () { activateBracket(br); });
        addListener(br, 'blur', clearBracketState);
      })(dom.brackets[i]);
    }
  }

  window.Slides = window.Slides || {};
  window.Slides['s07'] = {
    init: function (el) {
      rootEl = el;
      clearListeners();
      activeTab = 'read';

      cacheDom(el);
      renderExplainFromAttributes(el);
      renderOpsTable();
      bindEvents();
      setTab('read', false);
    },
    pause: function () {
      clearBracketState();
    },
    resume: function () {
      setTab(activeTab, false);
    },
    destroy: function () {
      clearBracketState();
      clearListeners();
      dom = {};
      rootEl = null;
    }
  };
})();
