/* ==========================================================================
   svgfit.js — Shared SVG Fit-to-Box, Overline Bar Notation, and Spacing Rules
   Loaded before slide scripts so all slides share consistent design constants.
   ========================================================================== */
(function () {
  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* Standard spacing in 1920x1080 design pixels */
  var SPACING = {
    GAP_TEXT: 6,      /* min clear space between labels and other text / edges */
    BOX_PADDING: 8,   /* min padding inside a labelled box */
    BOX_GAP: 12,      /* min gap between neighbouring boxes */
    HALO_WIDTH: 5     /* paper halo stroke width behind SVG labels */
  };

  function estimateTextWidth(text, fontSize, isMono) {
    var len = String(text || '').length;
    var factor = isMono === false ? 0.54 : 0.62;
    return len * factor * (fontSize || 16);
  }

  /* Populate SVG <text> with support for explicit <tspan class="bar"> overline segments.
     Syntax helper: either pass an array of strings / { bar: '...' } tokens,
     or a string containing `~TOKEN~` markers (e.g. "~BL~" -> <tspan class="bar">BL</tspan>). */
  function setBarText(textEl, value) {
    if (!textEl) return;
    while (textEl.firstChild) textEl.removeChild(textEl.firstChild);

    var tokens = [];
    if (Array.isArray(value)) {
      tokens = value;
    } else {
      var str = String(value == null ? '' : value);
      var re = /~([^~]+)~/g;
      var last = 0;
      var m;
      while ((m = re.exec(str)) !== null) {
        if (m.index > last) tokens.push(str.slice(last, m.index));
        tokens.push({ bar: m[1] });
        last = m.index + m[0].length;
      }
      if (last < str.length) tokens.push(str.slice(last));
    }

    tokens.forEach(function (tok) {
      if (tok && typeof tok === 'object' && tok.bar) {
        var span = document.createElementNS(SVG_NS, 'tspan');
        span.setAttribute('class', 'bar');
        span.setAttribute('text-decoration', 'overline');
        span.textContent = tok.bar;
        textEl.appendChild(span);
      } else if (tok !== '') {
        textEl.appendChild(document.createTextNode(String(tok)));
      }
    });
  }

  function appendLineContent(parent, lineStr) {
    var re = /~([^~]+)~/g;
    var last = 0;
    var m;
    while ((m = re.exec(lineStr)) !== null) {
      if (m.index > last) {
        parent.appendChild(document.createTextNode(lineStr.slice(last, m.index)));
      }
      var barSpan = document.createElementNS(SVG_NS, 'tspan');
      barSpan.setAttribute('class', 'bar');
      barSpan.setAttribute('text-decoration', 'overline');
      barSpan.textContent = m[1];
      parent.appendChild(barSpan);
      last = m.index + m[0].length;
    }
    if (last < lineStr.length) {
      parent.appendChild(document.createTextNode(lineStr.slice(last)));
    }
  }

  function measureBox(textEl, fallbackStr, fontSize, isMono) {
    try {
      var bb = textEl.getBBox();
      if (bb && bb.width > 0 && bb.height > 0) {
        return { width: bb.width, height: bb.height, x: bb.x, y: bb.y };
      }
    } catch (err) {}
    var lines = String(fallbackStr || '').split('\n');
    var maxW = 0;
    lines.forEach(function (ln) {
      var clean = ln.replace(/~/g, '');
      maxW = Math.max(maxW, estimateTextWidth(clean, fontSize, isMono));
    });
    var h = lines.length * fontSize * 1.15;
    return { width: maxW, height: h, x: 0, y: 0 };
  }

  function splitTwoLines(str) {
    var words = String(str || '').trim().split(/\s+/);
    if (words.length < 2) return null;
    var bestIdx = 1;
    var bestDiff = Infinity;
    for (var i = 1; i < words.length; i++) {
      var left = words.slice(0, i).join(' ').length;
      var right = words.slice(i).join(' ').length;
      var diff = Math.abs(left - right);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return [
      words.slice(0, bestIdx).join(' '),
      words.slice(bestIdx).join(' ')
    ];
  }

  function renderMultiLine(textEl, lines, xCoord) {
    while (textEl.firstChild) textEl.removeChild(textEl.firstChild);
    lines.forEach(function (ln, idx) {
      var tspan = document.createElementNS(SVG_NS, 'tspan');
      tspan.setAttribute('x', String(xCoord));
      tspan.setAttribute('dy', idx === 0 ? '0' : '1.15em');
      appendLineContent(tspan, ln);
      textEl.appendChild(tspan);
    });
  }

  /* Fit SVG <text> cleanly inside rectEl.
     Order: full text -> data-short (if present & needed) -> shrink to minSize ->
     2-line wrap (dy=1.15em) -> enlarge rectEl if still too wide/tall. */
  function fitLabel(textEl, rectEl, options) {
    if (!textEl || !rectEl) return null;
    var opts = options || {};
    var padding = typeof opts.padding === 'number' ? opts.padding : SPACING.BOX_PADDING;
    var minSize = typeof opts.minSize === 'number' ? opts.minSize : 16;
    var growRect = opts.growRect !== false;
    var centerInRect = opts.centerInRect !== false;
    var isMono = opts.isMono !== false;

    if (rectEl.id) {
      textEl.setAttribute('data-box', rectEl.id);
    }

    var fullRaw = textEl.getAttribute('data-full');
    if (!fullRaw) {
      fullRaw = textEl.textContent || '';
      textEl.setAttribute('data-full', fullRaw);
    }
    var shortRaw = textEl.getAttribute('data-short') || '';

    var rx = parseFloat(rectEl.getAttribute('x') || 0);
    var ry = parseFloat(rectEl.getAttribute('y') || 0);
    var rw = parseFloat(rectEl.getAttribute('width') || 0);
    var rh = parseFloat(rectEl.getAttribute('height') || 0);
    var centerX = rx + rw / 2;
    var centerY = ry + rh / 2;

    var initSize = parseFloat(
      textEl.getAttribute('data-init-size') ||
      textEl.getAttribute('font-size') ||
      window.getComputedStyle(textEl).fontSize ||
      18
    );
    if (!initSize || isNaN(initSize)) initSize = 18;
    textEl.setAttribute('data-init-size', String(initSize));

    var maxW = Math.max(0, rw - 2 * padding);
    var maxH = Math.max(0, rh - 2 * padding);

    function tryText(raw, size) {
      textEl.setAttribute('font-size', String(size));
      if (centerInRect) {
        textEl.setAttribute('text-anchor', 'middle');
        textEl.setAttribute('x', String(centerX));
        textEl.setAttribute('y', String(centerY));
        textEl.setAttribute('dominant-baseline', 'central');
      }
      setBarText(textEl, raw);
      return measureBox(textEl, raw, size, isMono);
    }

    /* 1. Try full label at initial size */
    var currentRaw = fullRaw;
    var m = tryText(currentRaw, initSize);

    /* 2. If overflows and data-short is available, try data-short */
    if ((m.width > maxW || m.height > maxH) && shortRaw) {
      var mShort = tryText(shortRaw, initSize);
      if (mShort.width <= maxW && mShort.height <= maxH) {
        currentRaw = shortRaw;
        m = mShort;
      } else {
        /* Keep shorter option if shrinking/wrapping next */
        currentRaw = shortRaw;
        m = mShort;
      }
    }

    /* 3. Shrink font size down to minSize */
    var size = initSize;
    while ((m.width > maxW || m.height > maxH) && size > minSize) {
      size = Math.max(minSize, size - 1);
      m = tryText(currentRaw, size);
      if (size === minSize) break;
    }

    /* 4. If still too wide, break into 2 lines with dy = 1.15em */
    var isTwoLine = false;
    if (m.width > maxW) {
      var twoLines = splitTwoLines(currentRaw);
      if (!twoLines && shortRaw && currentRaw !== shortRaw) {
        twoLines = splitTwoLines(shortRaw);
      }
      if (twoLines) {
        isTwoLine = true;
        var wrapSize = Math.max(minSize, size);
        textEl.setAttribute('font-size', String(wrapSize));
        textEl.setAttribute('text-anchor', 'middle');
        textEl.setAttribute('dominant-baseline', 'central');
        /* Position baseline symmetrically around rect center */
        var lineOffset = wrapSize * 0.575;
        textEl.setAttribute('x', String(centerX));
        textEl.setAttribute('y', String(centerY - lineOffset));
        renderMultiLine(textEl, twoLines, centerX);
        m = measureBox(textEl, twoLines.join('\n'), wrapSize, isMono);
        size = wrapSize;
      }
    }

    /* 5. Enlarge rect if still wider or taller than padded interior */
    if (growRect && (m.width > maxW || m.height > maxH)) {
      var needW = Math.max(rw, Math.ceil(m.width + 2 * padding));
      var needH = Math.max(rh, Math.ceil(m.height + 2 * padding));
      var newX = opts.anchorLeft ? rx : Math.round(centerX - needW / 2);
      var newY = Math.round(centerY - needH / 2);
      rectEl.setAttribute('x', String(newX));
      rectEl.setAttribute('y', String(newY));
      rectEl.setAttribute('width', String(needW));
      rectEl.setAttribute('height', String(needH));

      var updatedCx = newX + needW / 2;
      var updatedCy = newY + needH / 2;
      if (centerInRect) {
        textEl.setAttribute('x', String(updatedCx));
        if (isTwoLine) {
          textEl.setAttribute('y', String(updatedCy - size * 0.575));
          Array.prototype.forEach.call(textEl.querySelectorAll('tspan[x]'), function (sp) {
            sp.setAttribute('x', String(updatedCx));
          });
        } else {
          textEl.setAttribute('y', String(updatedCy));
        }
      }
    }

    return { width: m.width, height: m.height, fontSize: size, twoLine: isTwoLine };
  }

  window.SvgFit = {
    SPACING: SPACING,
    estimateTextWidth: estimateTextWidth,
    setBarText: setBarText,
    fitLabel: fitLabel,
    measureBox: measureBox
  };
})();
