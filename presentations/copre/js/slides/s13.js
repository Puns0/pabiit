/* ==========================================================================
   Slide s13 — Conclusion (24x7 pixel matrix motif + goTo section links)
   ========================================================================== */
(function () {
  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* 5x5 bitmap glyphs rendered into rows 1..5 of the 24x7 matrix (from s00 spec) */
  var FONT_5X5 = {
    S: [
      '11111',
      '10000',
      '11111',
      '00001',
      '11111'
    ],
    R: [
      '11110',
      '10001',
      '11110',
      '10010',
      '10001'
    ],
    A: [
      '01110',
      '10001',
      '11111',
      '10001',
      '10001'
    ],
    M: [
      '10001',
      '11011',
      '10101',
      '10001',
      '10001'
    ]
  };

  var LETTERS = ['S', 'R', 'A', 'M'];
  var MATRIX_COLS = 24;
  var MATRIX_ROWS = 7;

  var rootEl = null;
  var cleanupFns = [];

  function isSlideHiddenInLite(slideEl) {
    if (!slideEl) return true;
    if (slideEl.hidden) return true;
    if (document.body.classList.contains('lite-mode') && slideEl.hasAttribute('data-optional')) {
      return true;
    }
    if (window.getComputedStyle(slideEl).display === 'none') {
      return true;
    }
    return false;
  }

  function jumpToTarget(targetId) {
    if (!window.Deck || typeof window.Deck.goTo !== 'function') return;

    var allSlides = Array.prototype.slice.call(
      document.querySelectorAll('main#deck > section.slide')
    );
    var visibleSlides = allSlides.filter(function (s) {
      return !isSlideHiddenInLite(s);
    });
    if (!visibleSlides.length) return;

    var visIdx = visibleSlides.findIndex(function (s) {
      return s.id === targetId;
    });

    /* If target is an optional slide hidden in lite mode, jump to nearest visible slide */
    if (visIdx < 0) {
      var allIdx = allSlides.findIndex(function (s) {
        return s.id === targetId;
      });
      if (allIdx >= 0) {
        var nearest = null;
        for (var offset = 1; offset < allSlides.length; offset++) {
          var after = allSlides[allIdx + offset];
          if (after && !isSlideHiddenInLite(after)) {
            nearest = after;
            break;
          }
          var before = allSlides[allIdx - offset];
          if (before && !isSlideHiddenInLite(before)) {
            nearest = before;
            break;
          }
        }
        if (nearest) {
          visIdx = visibleSlides.indexOf(nearest);
        }
      }
    }

    if (visIdx < 0) visIdx = 0;

    var chosen = visibleSlides[visIdx];
    window.Deck.goTo(visIdx);
    if (chosen && typeof window.Deck.announce === 'function') {
      var title = chosen.dataset.title || chosen.id;
      window.Deck.announce('Jumped to ' + title);
    }
  }

  function renderMatrix(svgEl) {
    if (!svgEl) return;
    while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);

    /* Build 24x7 boolean bitmap with 1 blank margin row top/bottom and 1-col spacing */
    var grid = [];
    for (var r = 0; r < MATRIX_ROWS; r++) {
      grid.push(new Array(MATRIX_COLS).fill(false));
    }

    LETTERS.forEach(function (ch, idx) {
      var glyph = FONT_5X5[ch];
      var colStart = 1 + idx * 6; /* col 0 blank, cols 1..5, gap 6, 7..11, 13..17, 19..23 */
      for (var gr = 0; gr < 5; gr++) {
        for (var gc = 0; gc < 5; gc++) {
          if (glyph[gr].charAt(gc) === '1' && colStart + gc < MATRIX_COLS) {
            grid[gr + 1][colStart + gc] = true;
          }
        }
      }
    });

    var step = 10;
    var inset = 1.5;
    var size = step - inset * 2;

    for (var row = 0; row < MATRIX_ROWS; row++) {
      for (var col = 0; col < MATRIX_COLS; col++) {
        var active = grid[row][col];
        var rect = document.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', String(col * step + inset));
        rect.setAttribute('y', String(row * step + inset));
        rect.setAttribute('width', String(size));
        rect.setAttribute('height', String(size));
        rect.setAttribute('rx', '1');
        if (active) {
          rect.setAttribute('fill', 'var(--vermilion)');
          rect.setAttribute('stroke', 'var(--vermilion)');
          rect.setAttribute('stroke-width', '0.6');
        } else {
          rect.setAttribute('fill', 'var(--paper)');
          rect.setAttribute('stroke', 'var(--rule-faint)');
          rect.setAttribute('stroke-width', '0.6');
        }
        svgEl.appendChild(rect);
      }
    }
  }

  function clearHoverAndFocus(blurFocus) {
    if (!rootEl) return;
    rootEl.querySelectorAll('.s13-row.is-hovered').forEach(function (r) {
      r.classList.remove('is-hovered');
    });
    if (blurFocus) {
      var active = document.activeElement;
      if (active && rootEl.contains(active) && typeof active.blur === 'function') {
        active.blur();
      }
    }
  }

  function bindRows() {
    if (!rootEl) return;
    var rows = Array.prototype.slice.call(rootEl.querySelectorAll('.s13-row'));

    rows.forEach(function (row, idx) {
      function onClick(e) {
        e.preventDefault();
        var target = row.getAttribute('data-target');
        if (target) jumpToTarget(target);
      }

      function onMouseEnter() {
        row.classList.add('is-hovered');
      }

      function onMouseLeave() {
        row.classList.remove('is-hovered');
      }

      function onKeyDown(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          var target = row.getAttribute('data-target');
          if (target) jumpToTarget(target);
          return;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          /* Block slide paging while a row has focus (Esc blurs back to deck navigation) */
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          var next = rows[(idx + 1) % rows.length];
          if (next) next.focus();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          var prev = rows[(idx - 1 + rows.length) % rows.length];
          if (prev) prev.focus();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          row.blur();
        }
      }

      row.addEventListener('click', onClick);
      row.addEventListener('mouseenter', onMouseEnter);
      row.addEventListener('mouseleave', onMouseLeave);
      row.addEventListener('keydown', onKeyDown);
      cleanupFns.push(function () {
        row.removeEventListener('click', onClick);
        row.removeEventListener('mouseenter', onMouseEnter);
        row.removeEventListener('mouseleave', onMouseLeave);
        row.removeEventListener('keydown', onKeyDown);
      });
    });
  }

  window.Slides = window.Slides || {};
  window.Slides['s13'] = {
    init: function (el) {
      rootEl = el || document.getElementById('s13');
      if (!rootEl) return;
      renderMatrix(rootEl.querySelector('#s13-matrix-svg'));
      bindRows();
    },
    pause: function () {
      clearHoverAndFocus(true);
    },
    resume: function () {
      clearHoverAndFocus(false);
    },
    destroy: function () {
      clearHoverAndFocus(true);
      cleanupFns.forEach(function (fn) { fn(); });
      cleanupFns = [];
      rootEl = null;
    }
  };
})();
